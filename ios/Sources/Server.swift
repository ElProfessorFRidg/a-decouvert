import Foundation
import LocalAuthentication
import Security
import UIKit

/// Un serveur à soi, et la clé que cet iPhone y a inscrite. Tout reste dans le trousseau : ni dans
/// la page, ni dans les sauvegardes, ni dans le code source. Le code d'accès n'est pas gardé.
struct Access: Codable {
    let address: String
    let audience: String
    let identity: Identity

    init?(address: String, audience: String) {
        let address = address.trimmingCharacters(in: CharacterSet(charactersIn: "/ \n"))
        guard let url = URL(string: address), url.scheme == "https", url.host != nil else {
            return nil
        }
        self.address = address
        self.audience = audience
        identity = Identity()
    }
}

typealias Send = (URLRequest) async throws -> (Data, URLResponse)

enum Server {
    static let send: Send = { try await URLSession(configuration: .ephemeral).data(for: $0) }

    static func post(
        _ path: String, _ body: Data, to access: Access, code: String? = nil,
        timeout: TimeInterval, by send: Send
    ) async throws -> (status: Int, data: Data) {
        var request = URLRequest(url: URL(string: access.address + path)!, timeoutInterval: timeout)
        request.httpMethod = "POST"
        request.httpBody = body
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        let signed = try access.identity.headers(audience: access.audience, path: path, body: body)
        for (name, value) in signed { request.setValue(value, forHTTPHeaderField: name) }
        if let code { request.setValue("Bearer \(code)", forHTTPHeaderField: "Authorization") }
        let (data, response) = try await send(request)
        return ((response as? HTTPURLResponse)?.statusCode ?? 0, data)
    }

    /// Inscrit la clé de cet iPhone, le seul moment où le code d'accès sert. Renvoie un message
    /// d'erreur, ou nil si c'est fait.
    static func pair(_ access: Access, code: String, by send: Send) async -> String? {
        let name = await deviceName()
        guard let key = try? access.identity.publicKey().base64EncodedString(),
            let body = try? JSONEncoder().encode(["key": key, "name": name]),
            let answer = try? await post(
                "/pair", body, to: access, code: code.trimmingCharacters(in: .whitespacesAndNewlines),
                timeout: 20, by: send)
        else { return "Serveur injoignable" }
        if answer.status == 200 { return nil }
        if answer.status == 401, let other = await kind(access.address, by: send),
            other != access.audience
        {
            return "C'est l'adresse du \(other), pas du \(access.audience)"
        }
        return refusal(answer.status, answer.data)
    }

    /// Sans attendre : l'iPhone oublie sa clé, que le serveur ait répondu ou non.
    static func unpair(_ access: Access, by send: @escaping Send) {
        Task { _ = try? await post("/unpair", Data("{}".utf8), to: access, timeout: 20, by: send) }
    }

    @MainActor
    private static func deviceName() -> String {
        "\(UIDevice.current.name), iOS \(UIDevice.current.systemVersion)"
    }

    /// `relais` ou `coffre`, ce que le serveur dit être.
    private static func kind(_ address: String, by send: Send) async -> String? {
        struct Health: Decodable { let name: String? }
        let request = URLRequest(url: URL(string: address + "/health")!, timeoutInterval: 10)
        guard let (data, _) = try? await send(request) else { return nil }
        return (try? JSONDecoder().decode(Health.self, from: data))?.name
    }

    private static func refusal(_ status: Int, _ data: Data) -> String {
        guard status == 401 else { return "Le serveur a répondu \(status)" }
        return String(decoding: data, as: UTF8.self).contains("clock")
            ? "L'heure de l'iPhone est fausse" : "Code refusé"
    }
}

/// Face ID, Touch ID ou le code de l'iPhone. Sans code sur l'iPhone, il n'y a rien à demander.
enum Owner {
    static func confirm(_ reason: String) async -> Bool {
        let context = LAContext()
        guard context.canEvaluatePolicy(.deviceOwnerAuthentication, error: nil) else { return true }
        return (try? await context.evaluatePolicy(
            .deviceOwnerAuthentication, localizedReason: reason)) ?? false
    }
}

/// Une valeur du trousseau, jamais copiée sur un autre appareil ni dans une sauvegarde.
struct Keychain<Value: Codable> {
    let service: String

    private var query: [CFString: Any] {
        [
            kSecClass: kSecClassGenericPassword,
            kSecAttrService: service,
            kSecAttrAccount: "acces",
        ]
    }

    func read() -> Value? {
        var item: CFTypeRef?
        let search = query.merging([kSecReturnData: true]) { $1 }
        guard SecItemCopyMatching(search as CFDictionary, &item) == errSecSuccess,
            let data = item as? Data
        else { return nil }
        return try? JSONDecoder().decode(Value.self, from: data)
    }

    func write(_ value: Value) -> Bool {
        delete()
        guard let data = try? JSONEncoder().encode(value) else { return false }
        let item = query.merging([
            kSecValueData: data,
            kSecAttrAccessible: kSecAttrAccessibleWhenUnlockedThisDeviceOnly,
        ]) { $1 }
        return SecItemAdd(item as CFDictionary, nil) == errSecSuccess
    }

    func delete() { SecItemDelete(query as CFDictionary) }

    /// Lisible aussi écran verrouillé, une fois l'iPhone déverrouillé depuis son démarrage.
    func readableLocked() {
        SecItemUpdate(
            query as CFDictionary,
            [kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly] as CFDictionary)
    }
}
