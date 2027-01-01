import CryptoKit
import Foundation

/// Les mises à jour de la page sans nouvel IPA. Une page n'est prise que signée par la clé de
/// `ota.pem`, faite pour cette app, plus récente que celle en place, et à la portée de ce Swift.
@MainActor
final class Updates {
    struct Manifest: Codable {
        let channel: String
        let build: Int
        let version: String
        let native: Int
        let sha256: String
        let bridge: String
    }

    private struct Signed: Codable {
        let manifest: String
        let signature: String
    }

    struct Page {
        let html: String
        let bridge: String
        let version: String
        let build: Int
        let updated: Bool
    }

    struct Setup {
        let channel: String
        let address: String
        let native: Int
        let key: String
        let embedded: Page

        static let app: Setup = {
            let info = Bundle.main.infoDictionary ?? [:]
            func text(_ name: String) -> String { info[name] as? String ?? "" }
            return Setup(
                channel: text("OtaChannel"), address: text("OtaAddress"),
                native: Int(text("OtaNative")) ?? 0, key: resource("ota", "pem"),
                embedded: Page(
                    html: resource("index", "html"), bridge: resource("bridge", "js"),
                    version: text("CFBundleShortVersionString"),
                    build: Int(text("CFBundleVersion")) ?? 0, updated: false))
        }()

        private static func resource(_ name: String, _ ext: String) -> String {
            let url = Bundle.main.url(forResource: name, withExtension: ext)!
            return try! String(contentsOf: url, encoding: .utf8)
        }
    }

    /// Une page qui n'a jamais laissé l'utilisateur arriver à ses données est abandonnée après
    /// ce nombre d'essais.
    private static let tries = 5
    private static let limit = 12_000_000

    var send = Server.send
    private(set) var running: Page
    private(set) var needsIPA = false

    private let setup: Setup
    private let folder: URL
    private let memory: UserDefaults
    private var checkedAt = Date.distantPast
    private var checking = false

    init(
        _ setup: Setup = .app,
        folder: URL = FileManager.default
            .urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("ota", isDirectory: true),
        memory: UserDefaults = .standard
    ) {
        self.setup = setup
        self.folder = folder
        self.memory = memory
        running = setup.embedded
    }

    /// Une page est arrivée et attend le prochain chargement.
    var isPending: Bool { (newest() ?? 0) > running.build }

    /// Celle en place n'a encore jamais marché ici.
    var isUnproven: Bool { running.updated && memory.integer(forKey: "ota-prouvee") != running.build }

    /// La page à charger maintenant.
    func next() -> Page {
        running = setup.embedded
        while let build = newest() {
            if memory.integer(forKey: "ota-prouvee") != build {
                let count = memory.integer(forKey: "ota-essais") + 1
                guard count <= Self.tries else {
                    refuse(build)
                    continue
                }
                memory.set(count, forKey: "ota-essais")
            }
            guard let page = open(build) else {
                refuse(build)
                continue
            }
            running = page
            break
        }
        clean()
        return running
    }

    func prove() {
        guard isUnproven else { return }
        memory.set(running.build, forKey: "ota-prouvee")
        memory.removeObject(forKey: "ota-essais")
    }

    func refuseRunning() {
        if running.updated { refuse(running.build) }
    }

    /// Renvoie un message d'erreur, ou nil. Sans `now`, au plus une fois tous les quarts d'heure.
    func check(now: Bool) async -> String? {
        guard !setup.address.isEmpty, !setup.channel.isEmpty, !checking,
            now || Date().timeIntervalSince(checkedAt) > 900
        else { return nil }
        checking = true
        defer { checking = false }
        do {
            guard let data = try await fetch("\(setup.channel).json") else {
                checkedAt = Date()
                return nil
            }
            guard let manifest = read(data) else { return "Mise à jour refusée : signature fausse" }
            checkedAt = Date()
            let known = max(running.build, newest() ?? 0, memory.integer(forKey: "ota-refusee"))
            guard manifest.build > known else { return nil }
            needsIPA = manifest.native > setup.native
            if needsIPA { return nil }
            guard let html = try await fetch("\(setup.channel)-\(manifest.build).html"),
                Self.hash(html) == manifest.sha256
            else { return "Mise à jour incomplète, réessaie" }
            try save(manifest.build, data, html)
            return nil
        } catch {
            return "Pas de réseau"
        }
    }

    private func fetch(_ name: String) async throws -> Data? {
        let request = URLRequest(
            url: URL(string: setup.address + name)!,
            cachePolicy: .reloadIgnoringLocalAndRemoteCacheData, timeoutInterval: 30)
        let (data, response) = try await send(request)
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        if status == 404 { return nil }
        guard status == 200, data.count < Self.limit else { throw URLError(.badServerResponse) }
        return data
    }

    // MARK: Rangement

    /// La page d'abord : tant que son manifeste manque, elle n'existe pas.
    private func save(_ build: Int, _ manifest: Data, _ html: Data) throws {
        var folder = folder
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try? folder.setResourceValues(values)
        try html.write(to: file(build, "html"), options: .atomic)
        memory.removeObject(forKey: "ota-essais")
        try manifest.write(to: file(build, "json"), options: .atomic)
    }

    private func open(_ build: Int) -> Page? {
        guard let data = try? Data(contentsOf: file(build, "json")), let manifest = read(data),
            manifest.build == build, manifest.native <= setup.native,
            let html = try? Data(contentsOf: file(build, "html")),
            Self.hash(html) == manifest.sha256
        else { return nil }
        return Page(
            html: String(decoding: html, as: UTF8.self), bridge: manifest.bridge,
            version: manifest.version, build: build, updated: true)
    }

    private func newest() -> Int? {
        let least = max(setup.embedded.build, memory.integer(forKey: "ota-refusee"))
        return files().filter { $0.pathExtension == "json" }
            .compactMap { Int($0.deletingPathExtension().lastPathComponent) }
            .filter { $0 > least }.max()
    }

    private func refuse(_ build: Int) {
        memory.set(build, forKey: "ota-refusee")
        memory.removeObject(forKey: "ota-essais")
    }

    private func clean() {
        for file in files()
        where file.deletingPathExtension().lastPathComponent != String(running.build) {
            try? FileManager.default.removeItem(at: file)
        }
    }

    private func files() -> [URL] {
        (try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil))
            ?? []
    }

    private func file(_ build: Int, _ ext: String) -> URL {
        folder.appendingPathComponent("\(build).\(ext)")
    }

    // MARK: Signature

    private func read(_ data: Data) -> Manifest? {
        guard let signed = try? JSONDecoder().decode(Signed.self, from: data),
            let bytes = Data(base64Encoded: signed.signature),
            let signature = try? P256.Signing.ECDSASignature(derRepresentation: bytes),
            let key = try? P256.Signing.PublicKey(pemRepresentation: setup.key),
            key.isValidSignature(signature, for: Data(signed.manifest.utf8)),
            let manifest = try? JSONDecoder().decode(
                Manifest.self, from: Data(signed.manifest.utf8)),
            manifest.channel == setup.channel
        else { return nil }
        return manifest
    }

    private static func hash(_ data: Data) -> String {
        Identity.hex(Data(SHA256.hash(data: data)))
    }
}
