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
        var roast: Roast?

        var fresh: Bool { until.map { $0 / 1000 > Date().timeIntervalSince1970 } ?? true }

        func say(_ name: String, cents: Int? = nil, merchant: String = "") -> String? {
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
    private static var lastFull: Arrival?
    private static let emptyID = "sans-montant"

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
        if value.roast?.ask != nil { Relay().readableLocked() }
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
        // Ou la lance sans rien lui passer, à côté du vrai paiement
        let empty = { (text: String) in !text.contains(where: \.isNumber) }
        let near = { (item: Arrival) in
            item.kind == "pay" && now - item.at < 60_000
                && (clean.isEmpty || item.merchant.isEmpty || item.merchant == clean)
        }
        if empty(amount) {
            let full = { (item: Arrival) in near(item) && !empty(item.amount) }
            guard !waiting.contains(where: full), lastFull.map(full) != true else { return on }
        } else {
            waiting.removeAll { near($0) && empty($0.amount) }
            UNUserNotificationCenter.current().removePendingNotificationRequests(
                withIdentifiers: [emptyID])
        }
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
        if !empty(amount) { lastFull = item }
        var scene = Roast.Scene(merchant: clean, cents: cents ?? 0)
        let known = book?.fresh == true ? book?.roast?.shops[Roast.key(clean)] : nil
        let queued = waiting.filter { $0.kind == "pay" }
        let here = queued.filter { !clean.isEmpty && $0.merchant == clean }
        scene.times = 1 + (known?.n ?? 0) + here.count
        scene.total = scene.cents + (known?.v ?? 0)
            + here.compactMap { Self.cents($0.amount) }.reduce(0, +)
        if let since = Roast.evening().map({ $0.timeIntervalSince1970 * 1000 }) {
            let kept = (book?.roast?.recent ?? []).filter { $0.count == 2 && $0[0] >= since }
            let fresh = queued.filter { $0.at >= since }.compactMap { Self.cents($0.amount) }
            scene.evening = 1 + kept.count + fresh.count
            scene.eveningCents = scene.cents + fresh.reduce(0, +)
                + kept.reduce(0) { $0 + Int($1[1]) }
        }
        add(item)
        guard on else { return false }
        await spend(cents ?? 0)
        var spot: Place.Spot?
        var located = false
        var pick: Int?
        Task {
            spot = await Place.shared.here()
            located = true
        }
        if cents == nil {
            // Le vrai paiement suit parfois de quelques secondes : il annule celle-ci
            if empty(amount) {
                await notify("inconnu", nil, clean, id: emptyID, after: 10)
            } else {
                await notify("inconnu", nil, clean)
            }
        } else {
            pick = await tell(scene) { limit in
                await wait(limit) { located }
                return spot
            }
        }
        await wait(15) { located }
        spot?.pick = pick
        if let spot { attach(spot, to: item.id) }
        return true
    }

    /// Un exemple, demandé depuis les réglages.
    static func sample() async {
        await tell(Roast.Scene(merchant: "Le Comptoir", cents: 1800), theme: "bar") { _ in nil }
    }

    /// Rend le numéro du commerce deviné, si le nom du terminal ne disait rien. La notification
    /// attend au plus treize secondes, dix-sept s'il faut chercher le lieu. Elle est déjà
    /// confiée à iOS avec une phrase d'ici : si l'app est coupée entre-temps, elle part quand même.
    @discardableResult
    private static func tell(
        _ first: Roast.Scene, theme known: String? = nil,
        spot: @MainActor (Double) async -> Place.Spot?
    ) async -> Int? {
        let start = Date()
        var scene = first
        guard let roast = book?.roast else {
            await notify("paye", scene.cents, scene.merchant)
            return nil
        }
        let seen = UserDefaults.standard.stringArray(forKey: seenKey) ?? []
        var theme = known ?? roast.theme(scene.merchant, hour: scene.hour)
        var line = roast.pick(theme, scene, seen: seen)
        let relay = Relay()
        let ask = relay.isLinked ? roast.ask : nil
        let id = UUID().uuidString
        var merchant = roast.shops[Roast.key(scene.merchant)]?.m ?? scene.merchant
        scene.merchant = merchant
        func send(_ joke: String?, after: Double? = nil) async {
            await notify("paye", scene.cents, merchant, joke: joke, id: id, after: after)
        }
        func remember(_ text: String) {
            UserDefaults.standard.set(Array((seen + [text]).suffix(60)), forKey: seenKey)
        }
        guard theme != "", ask != nil || Place.shared.ready else {
            if let line { remember(line.text) }
            await send(line.map { Roast.fill($0, scene) })
            return nil
        }
        let limit: Double = theme == nil ? 17 : 13
        await send(line.map { Roast.fill($0, scene) }, after: limit)
        // App fermée, le GPS part de zéro : on lui laisse tout le temps que la question ne prend pas
        let place = await spot(theme != nil ? (ask == nil ? 8 : 2) : ask == nil ? 14 : 10)
        scene.see(place)
        var pick: Int? = theme != nil
            ? nil : place.flatMap { Roast.like(first.merchant, $0.shops, city: $0.city) }
        let shop = pick.flatMap { place?.shops[$0] }
            ?? place.flatMap { Roast.shop(first.merchant, $0.shops, city: $0.city) }
        if pick != nil, let shop { merchant = shop.name }
        let around = theme == nil && shop == nil ? place?.shops ?? [] : []
        if theme == nil, let kind = shop?.kind { theme = roast.theme(kind: kind, hour: scene.hour) }
        scene.merchant = merchant
        line = roast.pick(theme, scene, seen: seen)
        var mood = theme
        var joke = line.map { Roast.fill($0, scene) }
        var told = line?.text
        var answered = false
        if theme != "", let ask,
            let body = Roast.question(
                // Le nom du terminal, pas celui que la personne a donné : lui reste ici
                ask, first, shop: shop, kind: theme == "rien" ? "" : theme ?? "",
                city: place?.city ?? "", seen: seen, around: around)
        {
            let left = max(3, limit - 1.5 - Date().timeIntervalSince(start))
            switch Roast.read(await relay.ask(body, timeout: left)) {
            case .line(let text, let index):
                if let index, around.indices.contains(index) {
                    pick = index
                    merchant = around[index].name
                    scene.merchant = merchant
                    mood = roast.theme(kind: around[index].kind, hour: scene.hour)
                    line = roast.pick(mood, scene, seen: seen)
                    (joke, told) = (line.map { Roast.fill($0, scene) }, line?.text)
                }
                if !text.isEmpty { (joke, told, answered) = (text, text, true) }
            case .hush: (joke, told, answered) = (nil, nil, true)
            case .nothing: break
            }
        }
        if theme == nil, shop == nil, pick == nil, let place, let index = Roast.alone(place) {
            pick = index
            merchant = place.shops[index].name
            scene.merchant = merchant
            if !answered {
                mood = roast.theme(kind: place.shops[index].kind, hour: scene.hour)
                line = roast.pick(mood, scene, seen: seen)
                (joke, told) = (line.map { Roast.fill($0, scene) }, line?.text)
            }
        }
        // La rue a pu arriver pendant que Claude cherchait, sans rien trouver
        if !answered, mood != "", place == nil, let late = await spot(0.1) {
            scene.see(late)
            if let better = roast.pick(mood, scene, seen: seen) {
                (joke, told) = (Roast.fill(better, scene), better.text)
            }
        }
        // Trop tard : celle d'iOS est partie ou part, une deuxième ferait doublon
        guard Date().timeIntervalSince(start) < limit - 0.5 else { return pick }
        if let told { remember(told) }
        await send(joke)
        return pick
    }

    private static let seenKey = "vannes"

    private static func wait(_ seconds: Double, until done: () -> Bool) async {
        let end = Date().addingTimeInterval(seconds)
        while !done(), Date() < end { try? await Task.sleep(nanoseconds: 100_000_000) }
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

    private static func notify(
        _ name: String, _ cents: Int?, _ merchant: String, joke: String? = nil,
        id: String = UUID().uuidString, after: Double? = nil
    ) async {
        let name = merchant.isEmpty ? name + ".nu" : name
        guard let book, let title = book.say(name, cents: cents, merchant: merchant) else { return }
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = [joke, book.say(name + ".suite", cents: cents, merchant: merchant)]
            .compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: "\n")
        content.sound = .default
        content.userInfo = ["open": book.open ?? ""]
        try? await UNUserNotificationCenter.current().add(
            UNNotificationRequest(
                identifier: id, content: content,
                trigger: after.map {
                    UNTimeIntervalNotificationTrigger(timeInterval: $0, repeats: false)
                }))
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
