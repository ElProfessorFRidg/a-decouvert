import Foundation
import Security

/// Les widgets que la page a dessinés, écrits par l'app et lus par l'extension. Rien n'y est écrit
/// tant que l'utilisateur ne l'a pas demandé : ces chiffres sortent du chiffrement de l'app.
enum WidgetStore {
    private static let service = "widgets"

    /// AltStore et KSign renomment le groupe avec l'équipe du certificat : le vrai nom est dans ce
    /// qu'ils ajoutent à l'app.
    private static let folder: URL? = {
        let bundle = Bundle.main
        var names = bundle.infoDictionary?["ALTAppGroups"] as? [String] ?? []
        if let url = bundle.url(forResource: "embedded", withExtension: "mobileprovision"),
            let data = try? Data(contentsOf: url),
            let start = data.range(of: Data("<?xml".utf8)),
            let end = data.range(of: Data("</plist>".utf8), in: start.lowerBound..<data.endIndex),
            let profile = try? PropertyListSerialization.propertyList(
                from: data[start.lowerBound..<end.upperBound], format: nil) as? [String: Any],
            let rights = profile["Entitlements"] as? [String: Any]
        {
            names += (rights["com.apple.security.application-groups"] as? [String] ?? []).sorted()
        }
        names.append(bundle.infoDictionary?["AppGroup"] as? String ?? "")
        let ours = names.filter { $0.contains("budgetperso") } + names
        return ours.lazy.filter { !$0.isEmpty }.compactMap {
            FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: $0)
        }.first
    }()

    private static var file: URL? { folder?.appendingPathComponent("widgets.json") }

    static func read() -> Data? {
        if let file, let data = try? Data(contentsOf: file) { return data }
        var item: CFTypeRef?
        let search = query.merging([kSecReturnData: true]) { $1 }
        return SecItemCopyMatching(search as CFDictionary, &item) == errSecSuccess
            ? item as? Data : nil
    }

    /// Vide, tout est effacé. Sans groupe autorisé par le certificat, le trousseau prend le
    /// relais : la plupart des certificats de développement le partagent avec l'extension.
    static func write(_ data: Data?) -> Bool {
        SecItemDelete(query as CFDictionary)
        guard let data else {
            if let file { try? FileManager.default.removeItem(at: file) }
            return true
        }
        if let file,
            (try? data.write(
                to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication]))
                != nil
        {
            return true
        }
        let item = query.merging([
            kSecValueData: data,
            kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
        ]) { $1 }
        return SecItemAdd(item as CFDictionary, nil) == errSecSuccess
    }

    private static var query: [CFString: Any] {
        [
            kSecClass: kSecClassGenericPassword, kSecAttrService: service,
            kSecAttrAccount: "contenu",
        ]
    }
}
