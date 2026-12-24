import AppIntents
import SwiftUI
import WidgetKit

/// Un seul widget vide : la page décide de la liste, des noms et de tout ce qui s'affiche.
@main
struct Widgets: WidgetBundle {
    var body: some Widget { PageWidget() }
}

struct PageWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "page", intent: Choose.self, provider: Provider()) {
            EntryView(entry: $0)
        }
        .configurationDisplayName("Budget")
        .description("Garde le doigt dessus pour choisir ce qu'il montre.")
        .supportedFamilies([
            .systemSmall, .systemMedium, .systemLarge, .accessoryCircular, .accessoryRectangular,
            .accessoryInline,
        ])
        .contentMarginsDisabled()
    }
}

struct Choice: AppEntity {
    let id: String
    let name: String

    static var typeDisplayRepresentation: TypeDisplayRepresentation { "Widget" }
    static var defaultQuery = ChoiceQuery()
    var displayRepresentation: DisplayRepresentation { DisplayRepresentation(title: "\(name)") }
}

struct ChoiceQuery: EntityQuery {
    /// Un widget retiré de la page garde son choix : il revient si la page le redonne.
    func entities(for ids: [String]) async throws -> [Choice] {
        let known = all()
        return ids.map { id in known.first { $0.id == id } ?? Choice(id: id, name: id) }
    }
    func suggestedEntities() async throws -> [Choice] { all() }
    func defaultResult() async -> Choice? { all().first }

    private func all() -> [Choice] {
        WidgetBook.load().widgets.map { Choice(id: $0.id, name: $0.name) }
    }
}

struct Choose: WidgetConfigurationIntent {
    static var title: LocalizedStringResource = "Choisir"
    @Parameter(title: "Widget") var widget: Choice?
}

/// Change de volet sur place. iOS redessine le widget juste après.
struct Flip: AppIntent {
    static var title: LocalizedStringResource = "Changer de volet"
    static var isDiscoverable = false
    @Parameter(title: "Widget") var widget: String
    @Parameter(title: "Volet") var page: String

    init() {}
    init(widget: String, page: String) {
        self.widget = widget
        self.page = page
    }

    func perform() async throws -> some IntentResult {
        UserDefaults.standard.set(page, forKey: "volet-\(widget)")
        return .result()
    }
}

struct Entry: TimelineEntry {
    let date: Date
    var id = ""
    var page = "0"
    var views: [String: Node] = [:]
}

struct Provider: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> Entry { Entry(date: Date()) }

    func snapshot(for choice: Choose, in context: Context) async -> Entry {
        entries(choice).last { $0.date <= Date() } ?? Entry(date: Date())
    }

    func timeline(for choice: Choose, in context: Context) async -> Timeline<Entry> {
        let all = entries(choice)
        let current = all.last { $0.date <= Date() } ?? Entry(date: Date())
        return Timeline(
            entries: [current] + all.filter { $0.date > Date() }.prefix(40),
            policy: .after(Date(timeIntervalSinceNow: 6 * 3600)))
    }

    private func entries(_ choice: Choose) -> [Entry] {
        let widgets = WidgetBook.load().widgets
        guard let item = widgets.first(where: { $0.id == choice.widget?.id }) ?? widgets.first
        else { return [] }
        let page = UserDefaults.standard.string(forKey: "volet-\(item.id)") ?? "0"
        return item.entries
            .map {
                Entry(
                    date: Date(timeIntervalSince1970: $0.at / 1000), id: item.id, page: page,
                    views: $0.views)
            }
            .sorted { $0.date < $1.date }
    }
}

struct EntryView: View {
    let entry: Entry
    @Environment(\.widgetFamily) private var family

    private var node: Node? {
        let names: [WidgetFamily: String] = [
            .systemSmall: "small", .systemMedium: "medium", .systemLarge: "large",
            .accessoryCircular: "circular", .accessoryRectangular: "rectangular",
            .accessoryInline: "inline",
        ]
        return entry.views[names[family] ?? ""] ?? entry.views["small"]
    }

    var body: some View {
        Group {
            if let node {
                NodeView(node: node, page: entry.page) { page, content in
                    AnyView(
                        Button(intent: Flip(widget: entry.id, page: page)) { content }
                            .buttonStyle(.plain))
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .widgetURL(WidgetBook.link(node.open ?? ""))
            } else {
                Text(family == .accessoryInline ? "Budget" : "Active les widgets dans les réglages de l'app")
                    .font(.system(size: 12, weight: .medium))
                    .multilineTextAlignment(.center)
                    .padding(10)
            }
        }
        .containerBackground(for: .widget) {
            if let fill = node?.fill, !fill.isEmpty {
                Fill(colors: fill)
            } else {
                Color(uiColor: .systemBackground)
            }
        }
    }
}
