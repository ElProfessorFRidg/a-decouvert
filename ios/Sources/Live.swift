import ActivityKit
import Foundation
import UserNotifications
import WidgetKit

/// Ce qui arrive sans que l'app soit ouverte : un paiement Apple Pay signalé par Raccourcis, une
/// dépense dictée ou ajoutée d'un appui. La page reprend tout à son réveil. Comme les widgets, ces
/// chiffres sortent du chiffrement : ils n'existent que si l'utilisateur l'a activé. Un paiement,
/// lui, attend toujours : avoir créé l'automatisation, c'est l'avoir demandé.
@MainActor
enum Live {
    static let arrived = Notification.Name("arrived")

    struct Arrival: Codable {
        var id = UUID().uuidString
        var at = (Date().timeIntervalSince1970 * 1000).rounded()
        /// `pay`, `note`, ou `spot` : le lieu, dans `spot`, du paiement dont `text` est l'id.
        let kind: String
        var amount = ""
        var merchant = ""
        var card = ""
        var text = ""
        /// Reçu sans réglage actif : éteindre, que la page redit à chaque départ, ne l'efface pas.
        var early: Bool?
        var spot: Place.Spot?
    }

    /// Une phrase de la page, valable quand son compteur est entre ses bornes. La première gagne.
    struct Line: Codable {
        var when: String?
        var min: Int?
        var max: Int?
        let text: String
    }

    struct Book: Codable {
        var counters: [String: Int]
        /// Au-delà (nouveau mois, trop vieux), seules les phrases sans compteur restent vraies.
        let until: Double?
        let lines: [String: [Line]]
        let open: String?

        func say(_ name: String, cents: Int? = nil, merchant: String = "") -> String? {
            let fresh = until.map { $0 / 1000 > Date().timeIntervalSince1970 } ?? true
            var known = fresh ? counters : [:]
            known["montant"] = cents
            if let cents, let free = known["libre"] { known["apres"] = free - cents }
            let line = lines[name]?.first {
                guard let when = $0.when else { return true }
                guard let value = known[when] else { return false }
                return value >= $0.min ?? .min && value <= $0.max ?? .max
            }
            var words = ["commerce": merchant]
            words["montant"] = cents.map { Counters.euros($0, exact: true) }
            return line.map { Counters.fill($0.text, known, words) }
        }
    }

    static private(set) var waiting: [Arrival] = load("arrivees.json") ?? []
    private static var book: Book? = load("direct.json")
    private static var lastPay: Arrival?

    // MARK: Côté page

    /// Vide, tout est effacé.
    static func keep(_ data: Data?) -> Bool {
        guard let data else {
            book = nil
            waiting.removeAll { $0.early != true }
            try? FileManager.default.removeItem(at: file("direct.json"))
            if waiting.isEmpty {
                try? FileManager.default.removeItem(at: file("arrivees.json"))
            } else {
                _ = save(waiting, "arrivees.json")
            }
            return true
        }
        guard let value = try? JSONDecoder().decode(Book.self, from: data) else { return false }
        book = value
        return save(value, "direct.json")
    }

    /// La page les a rangés chez elle.
    static func forget(_ ids: [String]) {
        waiting.removeAll { ids.contains($0.id) }
        _ = save(waiting, "arrivees.json")
    }

    // MARK: Côté iPhone

    /// Faux si les paiements en direct sont éteints : le paiement attend quand même.
    static func pay(amount: String, merchant: String, card: String) async -> Bool {
        // La première lecture a pu tomber avant que l'iPhone soit déverrouillé
        if book == nil { book = load("direct.json") }
        let on = book != nil
        let clean = merchant.trimmingCharacters(in: .whitespacesAndNewlines)
        // Raccourcis lance parfois deux fois la même automatisation. Le premier paiement a pu être
        // rangé entre-temps par la page : l'attente ne suffit pas à reconnaître le second.
        let now = Date().timeIntervalSince1970 * 1000
        let same = { (item: Arrival) in
            item.kind == "pay" && item.amount == amount && item.merchant == clean
                && now - item.at < 10_000
        }
        guard !waiting.contains(where: same), lastPay.map(same) != true else { return on }
        let cents = Self.cents(amount)
        var item = Arrival(
            kind: "pay", amount: String(amount.prefix(60)), merchant: String(clean.prefix(80)),
            card: String(card.prefix(60)))
        item.early = on ? nil : true
        lastPay = item
        add(item)
        guard on else { return false }
        await spend(cents ?? 0)
        await notify(cents == nil ? "inconnu" : "paye", cents, clean)
        // En dernier : ni le paiement ni sa notification n'attendent la position.
        if let spot = await Place.shared.here() { attach(spot, to: item.id) }
        return true
    }

    static func attach(_ spot: Place.Spot, to id: String) {
        guard let index = waiting.firstIndex(where: { $0.id == id }) else {
            // Éteint entre-temps : la page n'en veut plus.
            if book != nil { add(Arrival(kind: "spot", text: id, spot: spot)) }
            return
        }
        waiting[index].spot = spot
        _ = save(waiting, "arrivees.json")
    }

    /// `cents` est connu quand la page a écrit elle-même la dépense.
    static func note(_ text: String, cents: Int = 0) async {
        guard book != nil else { return }
        add(Arrival(kind: "note", text: String(text.prefix(200))))
        await spend(cents)
    }

    /// Ce que Siri répond.
    static func answer(_ name: String, cents: Int? = nil) -> String {
        book?.say(name, cents: cents) ?? "Ouvre l'app et active les paiements en direct."
    }

    /// « 12,50 € », « €12.50 », « 1 234,50 ». Une autre monnaie n'est pas convertie : la page
    /// demandera la somme.
    static func cents(_ text: String) -> Int? {
        let euro = text.replacingOccurrences(of: "EUR", with: "", options: .caseInsensitive)
        guard !euro.contains(where: { $0.isLetter || ($0.isCurrencySymbol && $0 != "€") }) else {
            return nil
        }
        let kept = euro.filter { $0.isASCII && $0.isNumber || $0 == "," || $0 == "." }
        let mark = kept.lastIndex { $0 == "," || $0 == "." }
        let tail = mark.map { kept[kept.index(after: $0)...] } ?? ""
        let decimal = mark != nil && (1...2).contains(tail.count)
        let whole = (decimal ? kept[..<mark!] : kept[...]).filter(\.isNumber)
        guard let units = Int(whole.isEmpty ? "0" : String(whole)), units < 1_000_000 else {
            return nil
        }
        let rest = decimal ? (Int(tail) ?? 0) * (tail.count == 1 ? 10 : 1) : 0
        let total = units * 100 + rest
        return total > 0 ? total : nil
    }

    private static func add(_ item: Arrival) {
        waiting = waiting.suffix(499) + [item]
        _ = save(waiting, "arrivees.json")
        NotificationCenter.default.post(name: arrived, object: nil)
    }

    private static func spend(_ cents: Int) async {
        guard cents > 0, var value = book else { return }
        value.counters = value.counters.mapValues { $0 - cents }
        book = value
        _ = save(value, "direct.json")
        if let data = WidgetStore.read(),
            var root = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
            let old = root["counters"] as? [String: Int]
        {
            root["counters"] = old.mapValues { $0 - cents }
            _ = WidgetStore.write(try? JSONSerialization.data(withJSONObject: root))
            WidgetCenter.shared.reloadAllTimelines()
        }
        if #available(iOS 16.2, *) { await Night.spend(cents) }
    }

    private static func notify(_ name: String, _ cents: Int?, _ merchant: String) async {
        let name = merchant.isEmpty ? name + ".nu" : name
        guard let book, let title = book.say(name, cents: cents, merchant: merchant) else { return }
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = book.say(name + ".suite", cents: cents, merchant: merchant) ?? ""
        content.sound = .default
        content.userInfo = ["open": book.open ?? ""]
        try? await UNUserNotificationCenter.current().add(
            UNNotificationRequest(
                identifier: UUID().uuidString, content: content, trigger: nil))
    }

    // MARK: Fichiers

    private static func file(_ name: String) -> URL {
        FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent(name)
    }

    private static func load<T: Decodable>(_ name: String) -> T? {
        (try? Data(contentsOf: file(name))).flatMap { try? JSONDecoder().decode(T.self, from: $0) }
    }

    /// Lisible téléphone verrouillé : un paiement arrive souvent avant le premier regard.
    private static func save(_ value: some Encodable, _ name: String) -> Bool {
        let url = file(name)
        try? FileManager.default.createDirectory(
            at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        return
            (try? JSONEncoder().encode(value).write(
                to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication]))
            != nil
    }
}

@available(iOS 16.2, *)
@MainActor
enum Night {
    struct Plan: Decodable {
        let id: String
        let views: [String: Node.Raw]
        let counters: [String: Int]
        let until: Double
    }

    /// Commence, met à jour, ou termine s'il n'y a plus de sortie.
    static func show(_ plan: Plan?) async -> Bool {
        let running = Activity<NightAttributes>.activities
        for activity in running where activity.attributes.id != plan?.id {
            await activity.end(nil, dismissalPolicy: .immediate)
        }
        guard let plan, let data = try? JSONEncoder().encode(plan.views) else { return false }
        let content = ActivityContent(
            state: NightAttributes.ContentState(
                views: String(decoding: data, as: UTF8.self), counters: plan.counters),
            staleDate: Date(timeIntervalSince1970: plan.until / 1000))
        if let activity = running.first(where: { $0.attributes.id == plan.id }) {
            await activity.update(content)
            return true
        }
        return (try? Activity.request(
            attributes: NightAttributes(id: plan.id), content: content)) != nil
    }

    static func spend(_ cents: Int) async {
        for activity in Activity<NightAttributes>.activities {
            var state = activity.content.state
            state.counters = state.counters.mapValues { $0 - cents }
            await activity.update(
                ActivityContent(state: state, staleDate: activity.content.staleDate))
        }
    }
}
