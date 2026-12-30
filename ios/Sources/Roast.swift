import Foundation

/// La vanne d'un paiement. Les phrases, les mots qui trahissent un commerce et le ton viennent de la
/// page ; ici on reconnaît l'endroit et on tire au sort. Un thème vide veut dire : se taire.
struct Roast: Codable {
    struct Line: Codable {
        let c: String
        let text: String
        /// Heures : `from` compris, `to` exclu, à cheval sur minuit si besoin.
        var from: Int?
        var to: Int?
        var min: Int?
        var max: Int?
        var n: Int?
        var w: Int?
    }

    struct Shop: Codable {
        var c: String?
        /// Le vrai nom, quand la page le connaît déjà sous celui du terminal.
        var m: String?
        /// Paiements déjà rangés ce mois-ci.
        var n: Int
    }

    struct Ask: Codable {
        let ton: String
        let tier: String
    }

    struct Scene {
        var merchant = ""
        var cents = 0
        var hour = Calendar.current.component(.hour, from: Date())
        var times = 1
    }

    let lines: [Line]
    let words: [[String]]
    let kinds: [String: String]
    let shops: [String: Shop]
    let ask: Ask?

    static func key(_ name: String) -> String {
        name.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: Locale(identifier: "fr_FR"))
            .lowercased().split { !($0.isASCII && ($0.isLetter || $0.isNumber)) }
            .joined(separator: " ")
    }

    /// Rien si le nom ne dit pas ce que c'est.
    func theme(_ merchant: String) -> String? {
        let key = Self.key(merchant)
        guard !key.isEmpty else { return nil }
        if let known = shops[key]?.c { return known }
        return words.first {
            $0.count == 2 && key.range(of: $0[0], options: .regularExpression) != nil
        }?[1]
    }

    /// Le commerce de Plans qui porte un des mots du nom, sinon rien : le plus proche n'est pas
    /// forcément le bon.
    static func shop(_ merchant: String, _ shops: [Place.Shop], city: String = "") -> Place.Shop? {
        let town = Set(key(city).split(separator: " "))
        let said = Set(key(merchant).split(separator: " ").filter { $0.count > 3 })
            .subtracting(town).subtracting(["card", "carte", "sarl", "paris", "france"])
        return shops.first { !said.isDisjoint(with: key($0.name).split(separator: " ")) }
    }

    private static let filler: Set<String> = [
        "sarl", "sasu", "societe", "etablissement", "etablissements", "magasin", "boutique",
        "restaurant", "paris", "france", "centre", "ville", "card", "carte", "paiement", "apple",
    ]

    /// Le même jugement que `placeLike` dans la page : « OPERACORN 75 » est « Opéra Corner ». Le
    /// terminal coupe, colle ou réduit le nom à ses initiales. Rien si deux commerces conviennent.
    static func like(_ merchant: String, _ shops: [Place.Shop], city: String = "") -> Int? {
        let words = { (text: String) -> [String] in key(text).split(separator: " ").map(String.init) }
        let town = Set(words(city))
        let said = words(merchant).filter {
            !filler.contains($0) && !town.contains($0) && !$0.allSatisfy(\.isNumber)
        }
        let glued = said.joined()
        let hits = shops.indices.filter { index in
            let parts = words(shops[index].name)
            let whole = parts.joined()
            let initials = parts.map { String($0.prefix(1)) }.joined()
            if whole.count >= 5, glued.contains(whole) { return true }
            return said.contains { word in
                (word.count >= 5 && whole.contains(word)) || (word.count >= 3 && word == initials)
            }
        }
        return hits.count == 1 ? hits[0] : nil
    }

    private static let unpaid: Set<String> = [
        "ATM", "Bank", "Beach", "FireStation", "Library", "Marina", "NationalPark", "Park", "Police",
        "PublicTransport", "Restroom", "School", "University",
    ]

    /// Le nom ne dit rien, mais un seul commerce est vraiment à côté. Dans une rue serrée, on se tait.
    static func alone(_ spot: Place.Spot) -> Int? {
        guard spot.r <= 25 else { return nil }
        let near = spot.shops.indices
            .filter {
                !unpaid.contains(
                    spot.shops[$0].kind.replacingOccurrences(of: "MKPOICategory", with: ""))
            }
            .sorted { spot.shops[$0].meters < spot.shops[$1].meters }
        guard let first = near.first, spot.shops[first].meters <= 30 else { return nil }
        guard near.count > 1 else { return first }
        return spot.shops[near[1]].meters >= spot.shops[first].meters + 25 ? first : nil
    }

    func pick(_ theme: String?, _ scene: Scene, seen: [String]) -> Line? {
        let theme = theme ?? "rien"
        let fits = lines.filter { line in
            guard line.c == theme, scene.cents > line.min ?? -1, scene.cents < line.max ?? .max,
                scene.times >= line.n ?? 1
            else { return false }
            guard let from = line.from, let to = line.to else { return true }
            return from < to
                ? (from..<to).contains(scene.hour) : scene.hour >= from || scene.hour < to
        }
        let fresh = fits.filter { !seen.contains($0.text) }
        // Une phrase qui colle à l'heure, à la somme ou à l'habitude passe devant les autres
        let bag = (fresh.isEmpty ? fits : fresh).flatMap { line in
            Array(
                repeating: line,
                count: Swift.max(1, line.w ?? 1)
                    * (line.from ?? line.min ?? line.max ?? line.n == nil ? 1 : 3))
        }
        return bag.randomElement()
    }

    static func fill(_ line: Line, _ scene: Scene) -> String {
        Counters.fill(
            line.text, [:],
            [
                "montant": Counters.euros(scene.cents, exact: true),
                "heure": scene.hour == 0 ? "minuit" : "\(scene.hour) h", "n": "\(scene.times)",
            ])
    }

    enum Answer: Equatable {
        case line(String, Int?)
        case hush
        case nothing
    }

    static func read(_ reply: String) -> Answer {
        struct Reply: Decodable { let text: String }
        struct Said: Decodable {
            let phrase: String
            let muet: Bool
            let lieu: Int?
        }
        guard let reply = try? JSONDecoder().decode(Reply.self, from: Data(reply.utf8)),
            let said = try? JSONDecoder().decode(Said.self, from: Data(reply.text.utf8))
        else { return .nothing }
        if said.muet { return .hush }
        return said.phrase.isEmpty && said.lieu == nil
            ? .nothing : .line(String(said.phrase.prefix(180)), said.lieu)
    }

    /// Le relais ne reçoit ni adresse, ni position, ni carte, ni solde. `around` : les commerces
    /// proches, seulement quand le nom du terminal ne dit rien.
    static func question(
        _ ask: Ask, _ scene: Scene, shop: Place.Shop?, kind: String, city: String, seen: [String],
        around: [Place.Shop] = []
    ) -> String? {
        let days = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"]
        var data: [String: Any] = [
            "ton": ask.ton, "commerce": shop?.name ?? merchant(scene.merchant),
            "genre": kind, "ville": city, "montant": Double(scene.cents) / 100,
            "heure": scene.hour,
            "jour": days[Calendar.current.component(.weekday, from: Date()) - 1],
            "fois": Swift.min(scene.times, 400), "deja": seen.suffix(8).map { String($0.prefix(160)) },
        ]
        // Un relais pas encore mis à jour refuserait un champ de trop
        if !around.isEmpty {
            data["autour"] = around.prefix(12).map {
                [
                    "nom": $0.name,
                    "genre": $0.kind.replacingOccurrences(of: "MKPOICategory", with: ""),
                    "metres": $0.meters,
                ] as [String: Any]
            }
        }
        let body: [String: Any] = ["task": "paiement", "modelTier": ask.tier, "data": data]
        return (try? JSONSerialization.data(withJSONObject: body)).map {
            String(decoding: $0, as: UTF8.self)
        }
    }

    /// Derrière un terminal de poche, le nom est souvent celui d'une personne : il ne part pas.
    static func merchant(_ name: String) -> String {
        let small = "sumup|zettle|izettle|smile ?pay|stancer|lydia|paypal|square|\\bsq\\b|\\b(mr|mme|m|dr)\\b"
        return key(name).range(of: small, options: .regularExpression) == nil
            ? String(name.prefix(80)) : ""
    }
}
