import CryptoKit
import Foundation

/// Copie des données sur le coffre. La page chiffre déjà avec le code de l'utilisateur, mais six
/// chiffres se devinent vite pour qui aurait volé la base : tout est rechiffré ici avec une clé au
/// hasard de 256 bits, que le serveur ne reçoit jamais.
@MainActor
final class Vault {
    struct Failure: Error {
        let code: String
    }

    private struct Link: Codable {
        let access: Access
        let key: Data
    }

    private struct Sealed: Codable {
        let id: String
        let data: String
    }

    private struct Answer: Decodable {
        var docs: [Sealed]?
        var doc: Sealed?
        var ok: Bool?
        var coffre: Int?
        var rev: Int?
        var invite: String?
        var devices: [Device]?
    }

    private struct Question: Encodable {
        var id: String?
        var data: String?
        var rev: Int?
        var device: String?
    }

    private struct Device: Codable {
        let id: String
        let name: String
        let since: Double
        let at: Double
        let me: Bool
    }

    private struct Plain: Codable {
        let id: String
        let json: String
    }

    /// Version la plus récente déjà vue des réglages : un serveur piraté ne peut pas faire revenir
    /// l'app en arrière.
    private static let seenKey = "coffre-vu"

    var send = Server.send
    var confirm = { await Owner.confirm("Montrer la clé de tes données") }

    /// Version du coffre à la dernière lecture complète. Le coffre refuse une écriture faite sur
    /// une version dépassée : un autre appareil a écrit entre-temps, il faut relire et fusionner.
    private var rev = 0
    private var confirmedAt = Date.distantPast

    private let keychain = Keychain<Link>(service: "coffre")
    private lazy var current = keychain.read()

    var isLinked: Bool { current != nil }
    var address: String? { current?.access.address }
    var key: String? { current.map { Identity.hex($0.key) } }

    /// Clé vide : on en crée une, sur un coffre encore vide seulement.
    func link(address: String, code: String, key: String) async -> String? {
        guard let access = Access(address: address, audience: "coffre") else {
            return "L'adresse doit commencer par https://"
        }
        let typed = key.filter { !$0.isWhitespace && $0 != "-" }
        let fresh = SymmetricKey(size: .bits256).withUnsafeBytes { Data($0) }
        guard let bytes = typed.isEmpty ? fresh : Self.bytes(typed) else {
            return "La clé fait 64 caractères, de 0 à 9 et de a à f"
        }
        if let error = await Server.pair(access, code: code, by: send) { return error }
        let candidate = Link(access: access, key: bytes)
        if let error = await verify(candidate, isNew: typed.isEmpty) {
            Server.unpair(access, by: send)
            return error
        }
        guard keychain.write(candidate) else { return "Le trousseau de l'iPhone a refusé la clé" }
        if let current { Server.unpair(current.access, by: send) }
        UserDefaults.standard.removeObject(forKey: Self.seenKey)
        current = candidate
        return nil
    }

    private func verify(_ candidate: Link, isNew: Bool) async -> String? {
        do {
            guard try await ask("/check", Question(), candidate).coffre == 1 else {
                return "Ce serveur n'est pas un coffre"
            }
            let docs = try await ask("/list", Question(), candidate).docs ?? []
            if isNew, !docs.isEmpty { return "Ce coffre a déjà des données : colle sa clé" }
            guard docs.allSatisfy({ (try? Self.open($0, candidate.key)) != nil }) else {
                return "Cette clé n'ouvre pas ce coffre"
            }
        } catch let failure as Failure {
            return "Le serveur a répondu : \(failure.code)"
        } catch {
            return "Serveur injoignable"
        }
        return nil
    }

    func unlink() {
        if let current { Server.unpair(current.access, by: send) }
        keychain.delete()
        UserDefaults.standard.removeObject(forKey: Self.seenKey)
        current = nil
    }

    /// `list`, `get`, `set` et `delete`, comme la base de claude.ai. Répond en JSON pour la page.
    func perform(_ request: [String: String]) async -> String {
        do {
            guard let link = current else { throw Failure(code: "coffre non relié") }
            if let action = request["action"] { return try await act(action, request, link) }
            let id = request["id"] ?? ""
            let name = Self.name(id, link.key)
            switch request["op"] {
            case "list":
                let answer = try await ask("/list", Question(), link)
                let plain = try (answer.docs ?? []).map { try Self.open($0, link.key) }
                for doc in plain { try check(doc) }
                rev = answer.rev ?? 0
                return try Self.json(["docs": plain])
            case "get":
                guard let doc = try await ask("/get", Question(id: name), link).doc else {
                    return #"{"docs":[]}"#
                }
                let plain = try Self.open(doc, link.key)
                guard plain.id == id else { throw Failure(code: "coffre altéré") }
                try check(plain)
                return try Self.json(["docs": [plain]])
            case "set":
                let plain = Plain(id: id, json: request["json"] ?? "null")
                let sealed = try Self.seal(plain, link.key)
                rev = try await ask(
                    "/put", Question(id: sealed.id, data: sealed.data, rev: rev), link).rev ?? 0
                remember(plain)
            case "delete":
                rev = try await ask("/delete", Question(id: name, rev: rev), link).rev ?? 0
            default:
                throw Failure(code: "action inconnue")
            }
            return #"{"docs":[]}"#
        } catch {
            let reason = (error as? Failure)?.code ?? "serveur injoignable"
            return (try? Self.json(["error": reason])) ?? #"{"error":"?"}"#
        }
    }

    private func act(_ action: String, _ request: [String: String], _ link: Link) async throws
        -> String
    {
        switch action {
        case "key":
            try await owner()
            return try Self.json(["key": Identity.hex(link.key)])
        case "invite":
            try await owner()
            return try Self.json(["invite": try await ask("/invite", Question(), link).invite ?? ""])
        case "devices":
            return try Self.json(["devices": try await ask("/devices", Question(), link).devices ?? []])
        case "revoke":
            _ = try await ask("/revoke", Question(device: request["device"]), link)
            return "{}"
        default:
            throw Failure(code: "action inconnue")
        }
    }

    private func owner() async throws {
        if Date().timeIntervalSince(confirmedAt) < 60 { return }
        guard await confirm() else { throw Failure(code: "refusé") }
        confirmedAt = Date()
    }

    private func ask(_ path: String, _ body: Question, _ link: Link) async throws -> Answer {
        let (status, data) = try await Server.post(
            path, JSONEncoder().encode(body), to: link.access, timeout: 20, by: send)
        if status == 409 { throw Failure(code: "conflit") }
        if status == 401 { throw Failure(code: "cet appareil n'est plus inscrit") }
        guard status == 200 else { throw Failure(code: "erreur \(status)") }
        return try JSONDecoder().decode(Answer.self, from: data)
    }

    // MARK: Retour en arrière

    private func version(_ doc: Plain) -> Double? {
        guard doc.id == "settings",
            let value = try? JSONSerialization.jsonObject(with: Data(doc.json.utf8)),
            let at = (value as? [String: Any])?["at"] as? NSNumber
        else { return nil }
        return at.doubleValue
    }

    private func check(_ doc: Plain) throws {
        guard let at = version(doc) else { return }
        if at < UserDefaults.standard.double(forKey: Self.seenKey) {
            throw Failure(code: "le coffre a rendu une ancienne version")
        }
        remember(doc)
    }

    private func remember(_ doc: Plain) {
        if let at = version(doc) { UserDefaults.standard.set(at, forKey: Self.seenKey) }
    }

    // MARK: Chiffrement

    private static func derive(_ key: Data, _ use: String) -> SymmetricKey {
        HKDF<SHA256>.deriveKey(
            inputKeyMaterial: SymmetricKey(data: key), info: Data("budget-perso/\(use)".utf8),
            outputByteCount: 32)
    }

    private static func name(_ id: String, _ key: Data) -> String {
        Identity.hex(Data(HMAC<SHA256>.authenticationCode(for: Data(id.utf8), using: derive(key, "noms"))))
    }

    private static func seal(_ doc: Plain, _ key: Data) throws -> Sealed {
        let name = Self.name(doc.id, key)
        // Le nom est scellé avec le contenu : le serveur ne peut pas échanger deux documents.
        let box = try AES.GCM.seal(
            JSONEncoder().encode(doc), using: derive(key, "contenu"),
            authenticating: Data(name.utf8))
        return Sealed(id: name, data: box.combined!.base64EncodedString())
    }

    private static func open(_ doc: Sealed, _ key: Data) throws -> Plain {
        guard let data = Data(base64Encoded: doc.data),
            let box = try? AES.GCM.SealedBox(combined: data),
            let plain = try? AES.GCM.open(
                box, using: derive(key, "contenu"), authenticating: Data(doc.id.utf8))
        else { throw Failure(code: "coffre altéré ou mauvaise clé") }
        return try JSONDecoder().decode(Plain.self, from: plain)
    }

    private static func json<T: Encodable>(_ value: T) throws -> String {
        String(decoding: try JSONEncoder().encode(value), as: UTF8.self)
    }

    private static func bytes(_ text: String) -> Data? {
        let digits = text.compactMap(\.hexDigitValue)
        guard digits.count == 64, text.count == 64 else { return nil }
        return Data(stride(from: 0, to: 64, by: 2).map { UInt8(digits[$0] * 16 + digits[$0 + 1]) })
    }
}
