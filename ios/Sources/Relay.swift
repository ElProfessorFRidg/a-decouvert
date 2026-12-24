import Foundation

/// Accès au relais qui parle à Claude.
@MainActor
final class Relay {
    var send = Server.send

    private let keychain = Keychain<Access>(service: "relais-claude")
    private lazy var access = keychain.read()

    var isLinked: Bool { access != nil }
    var address: String? { access?.address }

    /// Renvoie un message d'erreur, ou nil si c'est relié.
    func link(address: String, code: String) async -> String? {
        guard let candidate = Access(address: address, code: code) else {
            return "L'adresse doit commencer par https://"
        }
        guard let answer = try? await post("/check", "{}", candidate) else {
            return "Serveur injoignable"
        }
        guard answer.status == 200 else { return Server.refusal(answer.status) }
        guard keychain.write(candidate) else { return "Le trousseau de l'iPhone a refusé le code" }
        access = candidate
        return nil
    }

    func unlink() {
        keychain.delete()
        access = nil
    }

    /// Réponse du relais telle quelle, ou `{"code": …}`.
    func ask(_ path: String, _ body: String) async -> String {
        guard let access else { return #"{"code":"not_granted"}"# }
        guard let (_, data) = try? await post(path, body, access), data.first == UInt8(ascii: "{")
        else { return #"{"code":"upstream"}"# }
        return String(decoding: data, as: UTF8.self)
    }

    private func post(
        _ path: String, _ body: String, _ access: Access
    ) async throws -> (status: Int, data: Data) {
        try await Server.post(path, Data(body.utf8), to: access, timeout: 220, by: send)
    }
}
