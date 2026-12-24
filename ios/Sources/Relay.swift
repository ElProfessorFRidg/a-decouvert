import Foundation
import Security

/// Accès au relais qui parle à Claude. L'adresse et le code sont dans le trousseau de cet iPhone :
/// ni dans la page, ni dans les sauvegardes, ni dans le code source.
@MainActor
final class Relay {
    private struct Access: Codable {
        let address: String
        let code: String
    }

    var send: (URLRequest) async throws -> (Data, URLResponse) = {
        let session = URLSession(configuration: .ephemeral)
        return try await session.data(for: $0)
    }

    private var access: Access? = Relay.read()

    var isLinked: Bool { access != nil }
    var address: String? { access?.address }

    /// Renvoie un message d'erreur, ou nil si c'est relié.
    func link(address: String, code: String) async -> String? {
        let address = address.trimmingCharacters(in: CharacterSet(charactersIn: "/ \n"))
        let code = code.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let url = URL(string: address), url.scheme == "https", url.host != nil else {
            return "L'adresse doit commencer par https://"
        }
        let candidate = Access(address: address, code: code)
        guard let (status, _) = try? await post("/check", "{}", candidate) else {
            return "Serveur injoignable"
        }
        guard status == 200 else {
            return status == 401 ? "Code refusé" : "Le serveur a répondu \(status)"
        }
        guard Self.write(candidate) else { return "Le trousseau de l'iPhone a refusé le code" }
        access = candidate
        return nil
    }

    func unlink() {
        SecItemDelete(Self.query as CFDictionary)
        access = nil
    }

    /// Réponse du relais telle quelle, ou `{"code": …}`.
    func ask(_ path: String, _ body: String) async -> String {
        guard let access else { return #"{"code":"not_granted"}"# }
        guard let (_, answer) = try? await post(path, body, access), answer.hasPrefix("{")
        else { return #"{"code":"upstream"}"# }
        return answer
    }

    private func post(_ path: String, _ body: String, _ access: Access) async throws -> (Int, String) {
        var request = URLRequest(url: URL(string: access.address + path)!, timeoutInterval: 220)
        request.httpMethod = "POST"
        request.httpBody = Data(body.utf8)
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("Bearer \(access.code)", forHTTPHeaderField: "Authorization")
        let (data, response) = try await send(request)
        return ((response as? HTTPURLResponse)?.statusCode ?? 0, String(decoding: data, as: UTF8.self))
    }

    private static let query: [CFString: Any] = [
        kSecClass: kSecClassGenericPassword,
        kSecAttrService: "relais-claude",
        kSecAttrAccount: "acces",
    ]

    private static func read() -> Access? {
        var item: CFTypeRef?
        let search = query.merging([kSecReturnData: true]) { $1 }
        guard SecItemCopyMatching(search as CFDictionary, &item) == errSecSuccess,
            let data = item as? Data
        else { return nil }
        return try? JSONDecoder().decode(Access.self, from: data)
    }

    private static func write(_ access: Access) -> Bool {
        SecItemDelete(query as CFDictionary)
        guard let data = try? JSONEncoder().encode(access) else { return false }
        let item = query.merging([
            kSecValueData: data,
            kSecAttrAccessible: kSecAttrAccessibleWhenUnlockedThisDeviceOnly,
        ]) { $1 }
        return SecItemAdd(item as CFDictionary, nil) == errSecSuccess
    }
}
