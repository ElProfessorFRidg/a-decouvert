import ActivityKit
import AppIntents
import SwiftUI
import WidgetKit

/// Un seul widget vide : la page décide de la liste, des noms et de tout ce qui s'affiche.
@main
struct Widgets: WidgetBundle {
    var body: some Widget {
        PageWidget()
        NightWidget()
        if #available(iOS 18.0, *) {
            WriteControl()
            BuyControl()
        }
    }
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
    var counters: [String: Int] = [:]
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
        let book = WidgetBook.load()
        let widgets = book.widgets
        guard let item = widgets.first(where: { $0.id == choice.widget?.id }) ?? widgets.first
        else { return [] }
        let page = UserDefaults.standard.string(forKey: "volet-\(item.id)") ?? "0"
        return item.entries
            .map {
                Entry(
                    date: Date(timeIntervalSince1970: $0.at / 1000), id: item.id, page: page,
                    views: $0.views, counters: book.counters ?? [:])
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
                NodeView(node: node, page: entry.page, counters: entry.counters) { node, content in
                    if let flip = node.flip {
                        AnyView(
                            Button(intent: Flip(widget: entry.id, page: flip)) { content }
                                .buttonStyle(.plain))
                    } else {
                        AnyView(AddButton(node: node, content: content))
                    }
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

struct AddButton: View {
    let node: Node
    let content: AnyView

    var body: some View {
        Button(intent: QuickAdd(text: node.add ?? "", cents: node.cents ?? 0)) { content }
            .buttonStyle(.plain)
    }
}

/// Ce qui se passe en ce moment : une sortie, un service. La page dessine chaque place, y compris
/// dans la Dynamic Island, et dit quel écran s'ouvre.
struct NightWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: NightAttributes.self) { context in
            NightPart(state: context.state, name: "lock")
                .activityBackgroundTint(NightPart.tint(context.state))
                .widgetURL(NightPart.link(context.state))
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) { NightPart(state: context.state, name: "left") }
                DynamicIslandExpandedRegion(.trailing) {
                    NightPart(state: context.state, name: "right")
                }
                DynamicIslandExpandedRegion(.bottom) {
                    NightPart(state: context.state, name: "bottom")
                }
            } compactLeading: {
                NightPart(state: context.state, name: "start")
            } compactTrailing: {
                NightPart(state: context.state, name: "end")
            } minimal: {
                NightPart(state: context.state, name: "dot")
            }
            .widgetURL(NightPart.link(context.state))
        }
    }
}

struct NightPart: View {
    let state: NightAttributes.ContentState
    let name: String

    var body: some View {
        if let node = Self.views(state)[name] {
            NodeView(node: node, page: "0", counters: state.counters) { node, content in
                AnyView(AddButton(node: node, content: content))
            }
        }
    }

    static func views(_ state: NightAttributes.ContentState) -> [String: Node] {
        (try? JSONDecoder().decode([String: Node].self, from: Data(state.views.utf8))) ?? [:]
    }

    static func link(_ state: NightAttributes.ContentState) -> URL? {
        WidgetBook.link(views(state)["lock"]?.open ?? "sortie")
    }

    static func tint(_ state: NightAttributes.ContentState) -> Color? {
        views(state)["lock"]?.fill.first.map { Color(page: $0) }
    }
}

@available(iOS 18.0, *)
struct WriteControl: ControlWidget {
    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "ecrire") {
            ControlWidgetButton(action: OpenPage("ecrire")) {
                Label("Noter une dépense", systemImage: "square.and.pencil")
            }
        }
        .displayName("Noter une dépense")
    }
}

@available(iOS 18.0, *)
struct BuyControl: ControlWidget {
    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "jepeux") {
            ControlWidgetButton(action: OpenPage("jepeux")) {
                Label("Je peux ?", systemImage: "questionmark.circle")
            }
        }
        .displayName("Je peux ?")
    }
}
