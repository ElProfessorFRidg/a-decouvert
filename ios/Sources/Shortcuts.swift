import AppIntents

/// Ce que l'app offre à Raccourcis et à Siri. Leurs noms sont figés dans l'IPA, leurs réponses
/// viennent de la page.
struct AddPayment: AppIntent {
    static var title: LocalizedStringResource = "Ajouter un paiement"
    static var description = IntentDescription(
        "À mettre dans l'automatisation Transaction : chaque paiement Apple Pay arrive dans l'app.")
    /// Du texte : iOS envoie « 12,50 € », parfois rien, et un nombre obligatoire bloquerait tout.
    @Parameter(title: "Montant") var amount: String?
    @Parameter(title: "Commerçant") var merchant: String?
    @Parameter(title: "Carte") var card: String?

    static var parameterSummary: some ParameterSummary {
        Summary("Ajouter \(\.$amount) chez \(\.$merchant)") { \.$card }
    }

    @MainActor
    func perform() async throws -> some IntentResult {
        guard await Live.pay(amount: amount ?? "", merchant: merchant ?? "", card: card ?? "")
        else { throw Off.off }
        return .result()
    }
}

enum Off: Error, CustomLocalizedStringResourceConvertible {
    case off
    var localizedStringResource: LocalizedStringResource {
        "Paiement gardé. Pour le voir, active Paiements en direct dans l'app : Réglages, Widgets et rappels."
    }
}

struct AddNote: AppIntent {
    static var title: LocalizedStringResource = "Noter une dépense"
    static var description = IntentDescription("« 8,50 kebab », sans ouvrir l'app.")
    @Parameter(title: "Dépense", requestValueDialog: "Combien, et où ?") var text: String

    static var parameterSummary: some ParameterSummary { Summary("Noter \(\.$text)") }

    @MainActor
    func perform() async throws -> some IntentResult & ProvidesDialog {
        await Live.note(text)
        return .result(dialog: "\(Live.answer("note"))")
    }
}

struct AskLeft: AppIntent {
    static var title: LocalizedStringResource = "Combien il me reste"
    static var description = IntentDescription("Le budget qui reste ce mois-ci.")
    static var authenticationPolicy: IntentAuthenticationPolicy = .requiresAuthentication

    @MainActor
    func perform() async throws -> some IntentResult & ProvidesDialog {
        .result(dialog: "\(Live.answer("reste"))")
    }
}

struct AskBuy: AppIntent {
    static var title: LocalizedStringResource = "Je peux me l'acheter ?"
    static var description = IntentDescription("Oui, serré ou non, avec ton budget du moment.")
    static var authenticationPolicy: IntentAuthenticationPolicy = .requiresAuthentication
    @Parameter(title: "Prix", requestValueDialog: "Ça coûte combien ?") var price: Double

    static var parameterSummary: some ParameterSummary { Summary("Je peux mettre \(\.$price) ?") }

    @MainActor
    func perform() async throws -> some IntentResult & ProvidesDialog {
        let cents = Int((min(max(price, 0), 1_000_000) * 100).rounded())
        return .result(dialog: "\(Live.answer("achat", cents: cents))")
    }
}

struct BudgetShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: AskLeft(),
            phrases: [
                "Combien il me reste dans \(.applicationName)",
                "Il me reste combien dans \(.applicationName)",
                "Mon reste \(.applicationName)",
            ], shortTitle: "Combien il reste", systemImageName: "eurosign.circle")
        AppShortcut(
            intent: AddNote(),
            phrases: [
                "Note une dépense dans \(.applicationName)",
                "Ajoute une dépense dans \(.applicationName)",
            ], shortTitle: "Noter une dépense", systemImageName: "square.and.pencil")
        AppShortcut(
            intent: AskBuy(),
            phrases: [
                "Je peux me l'acheter \(.applicationName)",
                "Demande à \(.applicationName) si je peux acheter",
            ], shortTitle: "Je peux ?", systemImageName: "questionmark.circle")
    }
}
