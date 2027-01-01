import Foundation

/// Relevés reçus par le menu Partager. iOS les copie dans `Documents/Inbox`, à nous de les effacer.
enum SharedFiles {
    static let inbox = FileManager.default
        .urls(for: .documentDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("Inbox", isDirectory: true)

    /// Un octet de plus que la limite de la page (`FILE_MAX` dans `engine.js`) : elle refuse
    /// elle-même un fichier trop gros, sans qu'on le charge en entier.
    private static let limit = 25 * 1024 * 1024 + 1

    static func read(_ url: URL) -> [String: String]? {
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        guard let handle = try? FileHandle(forReadingFrom: url) else { return nil }
        defer { try? handle.close() }
        let data = (try? handle.read(upToCount: limit)) ?? Data()
        return ["name": url.lastPathComponent, "data": data.base64EncodedString()]
    }

    static func remove(_ url: URL) {
        guard isOurs(url) else { return }
        try? FileManager.default.removeItem(at: url)
    }

    /// Un relevé resté là après un arrêt brutal ne doit pas traîner en clair.
    static func purge(except kept: [URL]) {
        let names = Set(kept.map(\.lastPathComponent))
        let files = try? FileManager.default.contentsOfDirectory(
            at: inbox, includingPropertiesForKeys: nil)
        for file in files ?? [] where !names.contains(file.lastPathComponent) { remove(file) }
    }

    private static func isOurs(_ url: URL) -> Bool {
        url.resolvingSymlinksInPath().path
            .hasPrefix(inbox.resolvingSymlinksInPath().path + "/")
    }
}
