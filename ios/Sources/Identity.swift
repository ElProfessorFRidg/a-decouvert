import CryptoKit
import Foundation

/// La clé de cet iPhone, qui signe chaque requête vers ses serveurs. Dans l'enclave sécurisée quand
/// elle existe (pas sur tous les simulateurs) : même l'app ne peut pas l'en sortir.
struct Identity: Codable {
    private let enclave: Bool
    private let stored: Data

    init() {
        if let key = try? SecureEnclave.P256.Signing.PrivateKey() {
            enclave = true
            stored = key.dataRepresentation
        } else {
            enclave = false
            stored = P256.Signing.PrivateKey().rawRepresentation
        }
    }

    func publicKey() throws -> Data {
        enclave
            ? try SecureEnclave.P256.Signing.PrivateKey(dataRepresentation: stored)
                .publicKey.x963Representation
            : try P256.Signing.PrivateKey(rawRepresentation: stored).publicKey.x963Representation
    }

    /// Les en-têtes que vérifie `auth.mjs` : l'heure et le numéro unique empêchent de rejouer une
    /// requête copiée.
    func headers(audience: String, path: String, body: Data) throws -> [String: String] {
        let time = String(Int(Date().timeIntervalSince1970 * 1000))
        let nonce = Self.hex(SymmetricKey(size: .bits128).withUnsafeBytes { Data($0) })
        let hash = Self.hex(Data(SHA256.hash(data: body)))
        let message = ["budget-perso", audience, "POST", path, time, nonce, hash]
            .joined(separator: "\n")
        return [
            "X-Device": String(Self.hex(Data(SHA256.hash(data: try publicKey()))).prefix(32)),
            "X-Time": time,
            "X-Nonce": nonce,
            "X-Body": hash,
            "X-Signature": try sign(Data(message.utf8)).base64EncodedString(),
        ]
    }

    private func sign(_ data: Data) throws -> Data {
        enclave
            ? try SecureEnclave.P256.Signing.PrivateKey(dataRepresentation: stored)
                .signature(for: data).rawRepresentation
            : try P256.Signing.PrivateKey(rawRepresentation: stored)
                .signature(for: data).rawRepresentation
    }

    static func hex(_ data: Data) -> String {
        data.map { String(format: "%02x", $0) }.joined()
    }
}
