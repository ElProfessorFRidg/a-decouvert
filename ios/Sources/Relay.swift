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
        guard let candidate = Access(address: address, audience: "relais") else {
            return "L'adresse doit commencer par https://"
        }
        if let error = await Server.pair(candidate, code: code, by: send) { return error }
        guard keychain.write(candidate) else { return "Le trousseau de l'iPhone a refusé la clé" }
        if let access { Server.unpair(access, by: send) }
        access = candidate
        return nil
    }

    /// Un paiement arrive souvent écran verrouillé.
    func readableLocked() { keychain.readableLocked() }

    func unlink() {
        if let access { Server.unpair(access, by: send) }
        keychain.delete()
        access = nil
    }

    /// De quoi inscrire un autre appareil, une fois, sans lui donner le code d'accès.
    func invite() async -> String {
        guard let access,
            let (status, data) = try? await Server.post(
                "/invite", Data("{}".utf8), to: access, timeout: 20, by: send), status == 200
        else { return #"{"error":"relais injoignable"}"# }
        return String(decoding: data, as: UTF8.self)
    }

    /// Réponse du relais telle quelle, ou `{"code": …}`.
    func ask(_ body: String, timeout: TimeInterval = 220) async -> String {
        guard let access else { return #"{"code":"not_granted"}"# }
        guard
            let (_, data) = try? await Server.post(
                "/task", Data(body.utf8), to: access, timeout: timeout, by: send),
            data.first == UInt8(ascii: "{")
        else { return #"{"code":"upstream"}"# }
        return String(decoding: data, as: UTF8.self)
    }
}
