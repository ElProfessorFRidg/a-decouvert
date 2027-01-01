import ActivityKit
import AppIntents
import Foundation

/// Des sommes en centimes, nommées par la page (« reste », « soir »). Elles baissent à chaque
/// dépense, dans ses phrases comme dans ses dessins, sans qu'elle soit ouverte.
enum Counters {
    private static let token = try! NSRegularExpression(pattern: #"\{(-?)([a-z]+)(?:/(\d+))?\}"#)

    /// `{reste}` devient « 81 € », `{reste/6}` sa part pour un jour, `{-reste}` ce qui dépasse.
    static func fill(
        _ text: String, _ counters: [String: Int], _ words: [String: String] = [:]
    ) -> String {
        guard text.contains("{") else { return text }
        let source = text as NSString
        var result = text
        for match in token.matches(in: text, range: NSRange(location: 0, length: source.length))
            .reversed()
        {
            func part(_ index: Int) -> String {
                let range = match.range(at: index)
                return range.location == NSNotFound ? "" : source.substring(with: range)
            }
            guard let range = Range(match.range, in: result) else { continue }
            let value: String
            if let word = words[part(2)] {
                value = word
            } else if let cents = counters[part(2)] {
                let share = max(1, Int(part(3)) ?? 1)
                value = euros((part(1).isEmpty ? cents : -cents) / share)
            } else {
                value = ""
            }
            result.replaceSubrange(range, with: value)
        }
        return result
    }

    /// Des euros ronds, comme dans l'app. `exact` garde les centimes s'il y en a.
    static func euros(_ cents: Int, exact: Bool = false) -> String {
        let format = NumberFormatter()
        format.locale = Locale(identifier: "fr_FR")
        format.numberStyle = .currency
        format.currencyCode = "EUR"
        format.roundingMode = .halfUp
        format.maximumFractionDigits = exact && cents % 100 != 0 ? 2 : 0
        format.minimumFractionDigits = format.maximumFractionDigits
        return format.string(from: NSNumber(value: Double(cents) / 100)) ?? ""
    }
}

/// Une sortie sur l'écran verrouillé et la Dynamic Island. Tout tient dans 4 Ko, limite d'iOS.
@available(iOS 16.2, *)
struct NightAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        /// Les dessins de la page, en JSON : `lock`, `left`, `right`, `bottom`, `start`, `end`, `dot`.
        var views: String
        var counters: [String: Int]
    }
    var id: String
}

/// Un écran demandé avant que la page existe l'attend ici.
@MainActor
enum Door {
    static let knock = Notification.Name("door")
    private static var waiting: String?

    static func open(_ target: String) {
        waiting = target
        NotificationCenter.default.post(name: knock, object: nil)
    }

    static func take() -> String {
        defer { waiting = nil }
        return waiting ?? ""
    }
}

struct OpenPage: AppIntent {
    static var title: LocalizedStringResource = "Ouvrir un écran"
    static var openAppWhenRun = true
    static var isDiscoverable = false
    @Parameter(title: "Écran") var target: String

    init() {}
    init(_ target: String) { self.target = target }

    @MainActor
    func perform() async throws -> some IntentResult {
        Door.open(target)
        return .result()
    }
}

/// Une dépense habituelle ajoutée d'un appui sur un widget ou l'écran verrouillé. iOS l'exécute
/// dans l'app, sans l'ouvrir.
@available(iOS 17.0, *)
struct QuickAdd: LiveActivityIntent {
    static var title: LocalizedStringResource = "Ajouter d'un appui"
    static var isDiscoverable = false
    @Parameter(title: "Texte") var text: String
    @Parameter(title: "Centimes") var cents: Int

    init() {}
    init(text: String, cents: Int) {
        self.text = text
        self.cents = cents
    }

    @MainActor
    func perform() async throws -> some IntentResult {
        #if !EXTENSION
            await Live.note(text, cents: cents)
        #endif
        return .result()
    }
}
