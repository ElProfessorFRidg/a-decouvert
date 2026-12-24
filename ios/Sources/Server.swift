import Foundation
import Security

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
        guard let key = try? access.identity.publicKey().base64EncodedString(),
            let body = try? JSONEncoder().encode(["key": key]),
            let answer = try? await post(
                "/pair", body, to: access, code: code.trimmingCharacters(in: .whitespacesAndNewlines),
                timeout: 20, by: send)
        else { return "Serveur injoignable" }
        return answer.status == 200 ? nil : refusal(answer.status, answer.data)
    }

    /// Sans attendre : l'iPhone oublie sa clé, que le serveur ait répondu ou non.
    static func unpair(_ access: Access, by send: @escaping Send) {
        Task { _ = try? await post("/unpair", Data("{}".utf8), to: access, timeout: 20, by: send) }
    }

    private static func refusal(_ status: Int, _ data: Data) -> String {
        guard status == 401 else { return "Le serveur a répondu \(status)" }
        return String(decoding: data, as: UTF8.self).contains("clock")
            ? "L'heure de l'iPhone est fausse" : "Code refusé"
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
}
