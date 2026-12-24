import Foundation
import Security

/// Un serveur à soi, joint avec une adresse et un code rangés dans le trousseau de cet iPhone :
/// ni dans la page, ni dans les sauvegardes, ni dans le code source.
struct Access: Codable, Equatable {
    let address: String
    let code: String

    init?(address: String, code: String) {
        let address = address.trimmingCharacters(in: CharacterSet(charactersIn: "/ \n"))
        guard let url = URL(string: address), url.scheme == "https", url.host != nil else {
            return nil
        }
        self.address = address
        self.code = code.trimmingCharacters(in: .whitespacesAndNewlines)
    }
}

typealias Send = (URLRequest) async throws -> (Data, URLResponse)

enum Server {
    static let send: Send = { try await URLSession(configuration: .ephemeral).data(for: $0) }

    static func post(
        _ path: String, _ body: Data, to access: Access, timeout: TimeInterval, by send: Send
    ) async throws -> (status: Int, data: Data) {
        var request = URLRequest(url: URL(string: access.address + path)!, timeoutInterval: timeout)
        request.httpMethod = "POST"
        request.httpBody = body
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("Bearer \(access.code)", forHTTPHeaderField: "Authorization")
        let (data, response) = try await send(request)
        return ((response as? HTTPURLResponse)?.statusCode ?? 0, data)
    }

    static func refusal(_ status: Int) -> String {
        status == 401 ? "Code refusé" : "Le serveur a répondu \(status)"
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
