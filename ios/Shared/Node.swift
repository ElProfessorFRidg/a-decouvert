import SwiftUI
import UIKit

/// Un élément de widget décrit par la page. Un champ faux ou inconnu est ignoré : une page plus
/// récente que cet IPA s'affiche quand même, sans ce qu'il ne connaît pas.
struct Node: Decodable {
    /// Le même, tel que la page l'a écrit.
    typealias Raw = JSONValue

    var type = ""
    var items: [Node] = []
    var text = ""
    var size: Double?
    var weight: String?
    var design: String?
    var color: String?
    var align: String?
    var gap: Double?
    var lines: Int?
    var value: Double?
    var values: [Double] = []
    var colors: [String] = []
    var width: Double?
    var height: Double?
    /// Prend toute la largeur, ou toute la hauteur.
    var grow = false
    var tall = false
    var rotate: Double?
    var shift: [Double] = []
    /// `path` : des points de 0 à 1 dans son cadre, courbes par quatre ou six nombres.
    var points: [[Double]] = []
    /// Fin d'une période qui commence à `date` : la barre ou l'anneau avance tout seul.
    var until: Double?
    var strike = false
    var pad: [Double] = []
    var fill: [String] = []
    var radius: Double?
    var opacity: Double?
    /// Ce que l'app ouvre au toucher.
    var open: String?
    /// Le volet que montre le widget au toucher, sans ouvrir l'app.
    var flip: String?
    /// N'apparaît que sur ce volet.
    var when: String?
    var date: Double?
    var style: String?
    var secret = false
    /// `value` vaut alors ce compteur sur `full`, et suit chaque dépense.
    var count: String?
    var full: Double?
    /// Une dépense notée au toucher, sans ouvrir l'app, et ses centimes.
    var add: String?
    var cents: Int?

    private enum Key: String, CodingKey {
        case type, items, text, size, weight, design, color, align, gap, lines, value, values, colors
        case tall, rotate, shift, points, until, strike
        case width, height, grow, pad, fill, radius, opacity, open, flip, when, date, style, secret
        case count, full, add, cents
    }

    init() {}

    init(from decoder: Decoder) throws {
        let box = try decoder.container(keyedBy: Key.self)
        func get<T: Decodable>(_ key: Key) -> T? { try? box.decode(T.self, forKey: key) }
        type = get(.type) ?? ""
        items = get(.items) ?? []
        text = get(.text) ?? ""
        size = get(.size)
        weight = get(.weight)
        design = get(.design)
        color = get(.color)
        align = get(.align)
        gap = get(.gap)
        lines = get(.lines)
        value = get(.value)
        values = get(.values) ?? []
        colors = get(.colors) ?? []
        width = get(.width)
        height = get(.height)
        grow = get(.grow) ?? false
        tall = get(.tall) ?? false
        rotate = get(.rotate)
        shift = get(.shift) ?? []
        points = get(.points) ?? []
        until = get(.until)
        strike = get(.strike) ?? false
        pad = get(.pad) ?? []
        fill = get(.fill) ?? []
        radius = get(.radius)
        opacity = get(.opacity)
        open = get(.open)
        flip = get(.flip)
        when = get(.when)
        date = get(.date)
        style = get(.style)
        secret = get(.secret) ?? false
        count = get(.count)
        full = get(.full)
        add = get(.add)
        cents = get(.cents)
    }
}

/// Du JSON gardé tel quel, pour repartir vers l'extension.
enum JSONValue: Codable {
    case object([String: JSONValue]), array([JSONValue]), text(String), flag(Bool), number(Double)
    case nothing

    init(from decoder: Decoder) throws {
        let box = try decoder.singleValueContainer()
        if let value = try? box.decode(Bool.self) {
            self = .flag(value)
        } else if let value = try? box.decode(Double.self) {
            self = .number(value)
        } else if let value = try? box.decode(String.self) {
            self = .text(value)
        } else if let value = try? box.decode([JSONValue].self) {
            self = .array(value)
        } else if let value = try? box.decode([String: JSONValue].self) {
            self = .object(value)
        } else {
            self = .nothing
        }
    }

    func encode(to encoder: Encoder) throws {
        var box = encoder.singleValueContainer()
        switch self {
        case .object(let value): try box.encode(value)
        case .array(let value): try box.encode(value)
        case .text(let value): try box.encode(value)
        case .flag(let value): try box.encode(value)
        case .number(let value): try box.encode(value)
        case .nothing: try box.encodeNil()
        }
    }
}

struct WidgetBook: Decodable {
    struct Entry: Decodable {
        /// Millisecondes depuis 1970, comme dans la page.
        let at: Double
        /// Un dessin par format, `small` quand le sien manque.
        let views: [String: Node]
    }
    struct Item: Decodable {
        let id: String
        let name: String
        let entries: [Entry]
    }
    var widgets: [Item] = []
    var counters: [String: Int]?

    static func load() -> WidgetBook {
        WidgetStore.read().flatMap { try? JSONDecoder().decode(WidgetBook.self, from: $0) }
            ?? WidgetBook()
    }

    static func link(_ target: String) -> URL? {
        var parts = URLComponents()
        parts.scheme = "budgetperso"
        parts.host = "ouvrir"
        parts.queryItems = [URLQueryItem(name: "vers", value: target)]
        return parts.url
    }

    static func target(of url: URL) -> String? {
        guard url.scheme == "budgetperso" else { return nil }
        return URLComponents(url: url, resolvingAgainstBaseURL: false)?
            .queryItems?.first { $0.name == "vers" }?.value
    }
}

/// « #2f5bff », « clair|sombre », ou un nom : primary, secondary, white, clear.
extension Color {
    init(page text: String) {
        let both = text.split(separator: "|").map(String.init)
        if both.count == 2 {
            let (light, dark) = (UIColor(Color(page: both[0])), UIColor(Color(page: both[1])))
            self.init(uiColor: UIColor { $0.userInterfaceStyle == .dark ? dark : light })
            return
        }
        switch text {
        case "primary": self = .primary
        case "secondary": self = .secondary
        case "white": self = .white
        case "clear": self = .clear
        default:
            var digits = text.hasPrefix("#") ? String(text.dropFirst()) : ""
            if digits.count == 6 { digits += "ff" }
            guard digits.count == 8, let value = UInt32(digits, radix: 16) else {
                self = .primary
                return
            }
            func part(_ shift: UInt32) -> Double { Double((value >> shift) & 255) / 255 }
            self.init(.sRGB, red: part(24), green: part(16), blue: part(8), opacity: part(0))
        }
    }
}

struct Fill: View {
    let colors: [String]

    var body: some View {
        LinearGradient(
            colors: colors.map { Color(page: $0) }, startPoint: .topLeading,
            endPoint: .bottomTrailing)
    }
}

/// `tap` habille ce qui agit au toucher sans ouvrir l'app : seule l'extension sait le faire.
struct NodeView: View {
    let node: Node
    let page: String
    var counters: [String: Int] = [:]
    let tap: (Node, AnyView) -> AnyView
    var depth = 0

    var body: some View {
        if depth < 14, node.when == nil || node.when == page {
            wrapped
        }
    }

    @ViewBuilder private var wrapped: some View {
        if node.flip != nil || node.add != nil {
            tap(node, AnyView(styled))
        } else if let open = node.open, depth > 0, let url = WidgetBook.link(open) {
            Link(destination: url) { styled }
        } else {
            styled
        }
    }

    private var styled: some View {
        content
            .padding(insets)
            .frame(width: node.width.map { CGFloat($0) }, height: node.height.map { CGFloat($0) })
            .frame(
                maxWidth: node.grow ? .infinity : nil, maxHeight: node.tall ? .infinity : nil,
                alignment: Alignment(horizontal: side, vertical: .center))
            .background {
                // Le fond du widget entier est à iOS, qui l'enlève sur un écran d'accueil teinté.
                if depth > 0, !node.fill.isEmpty { Fill(colors: node.fill) }
            }
            .clipShape(RoundedRectangle(cornerRadius: points(node.radius, 0), style: .continuous))
            .rotationEffect(.degrees(node.rotate ?? 0))
            .offset(
                x: points(node.shift.first, 0), y: points(node.shift.dropFirst().first, 0))
            .opacity(node.opacity ?? 1)
            .privacySensitive(node.secret)
    }

    private var children: some View {
        ForEach(Array(node.items.prefix(40).enumerated()), id: \.offset) { _, item in
            NodeView(node: item, page: page, counters: counters, tap: tap, depth: depth + 1)
        }
    }

    @ViewBuilder private var content: some View {
        switch node.type {
        case "column":
            VStack(alignment: side, spacing: points(node.gap, 4)) { children }
        case "row":
            HStack(alignment: node.align == "top" ? .top : .center, spacing: points(node.gap, 6)) {
                children
            }
        case "layers": ZStack { children }
        case "space": Spacer(minLength: points(node.size, 0))
        case "text": lettering(Text(Counters.fill(node.text, counters)))
        case "date":
            lettering(moment)
        case "symbol":
            Image(systemName: node.text).font(font).foregroundStyle(tint)
        case "image":
            if let data = Data(base64Encoded: node.text), let image = UIImage(data: data) {
                Image(uiImage: image).resizable().scaledToFit()
            }
        case "circle": Circle().fill(tint)
        case "box": RoundedRectangle(cornerRadius: points(node.radius, 0), style: .continuous).fill(tint)
        case "path":
            if let size = node.size {
                Drawn(points: node.points).stroke(
                    tint, style: StrokeStyle(lineWidth: size, lineCap: .round, lineJoin: .round))
            } else {
                Drawn(points: node.points).fill(tint)
            }
        case "live":
            if let from = node.date, let until = node.until, until > from {
                ProgressView(
                    timerInterval: Date(timeIntervalSince1970: from / 1000)...Date(
                        timeIntervalSince1970: until / 1000),
                    countsDown: false, label: { EmptyView() }, currentValueLabel: { EmptyView() }
                ).tint(tint)
            }
        case "ring": ring
        case "bar": bar
        case "chart": chart
        case "line":
            Trace(values: node.values)
                .stroke(tint, style: StrokeStyle(lineWidth: points(node.size, 2), lineCap: .round, lineJoin: .round))
        default: EmptyView()
        }
    }

    private func lettering(_ text: Text) -> some View {
        text.font(font).strikethrough(node.strike).monospacedDigit().foregroundStyle(tint).lineLimit(node.lines ?? 1).minimumScaleFactor(0.6)
            .multilineTextAlignment(
                node.align == "right" ? .trailing : node.align == "center" ? .center : .leading)
    }

    private var moment: Text {
        let date = Date(timeIntervalSince1970: (node.date ?? 0) / 1000)
        switch node.style {
        case "relative": return Text(date, style: .relative)
        case "timer": return Text(date, style: .timer)
        case "time": return Text(date, style: .time)
        default: return Text(date, style: .date)
        }
    }

    private func points(_ value: Double?, _ usual: Double) -> CGFloat { CGFloat(value ?? usual) }

    private var part: Double {
        var value = node.value ?? 0
        if let name = node.count, let full = node.full, full > 0 {
            value = Double(counters[name] ?? 0) / full
        }
        return min(1, max(0, value))
    }

    private var ring: some View {
        let width = points(node.size, 6)
        return ZStack {
            Circle().stroke(tint.opacity(0.2), lineWidth: width)
            Circle().trim(from: 0, to: part)
                .stroke(tint, style: StrokeStyle(lineWidth: width, lineCap: .round))
                .rotationEffect(.degrees(-90))
            children
        }
        .padding(width / 2)
    }

    private var bar: some View {
        GeometryReader { box in
            ZStack(alignment: .leading) {
                Capsule().fill(tint.opacity(0.2))
                Capsule().fill(tint).frame(width: box.size.width * part)
            }
        }
        .frame(height: points(node.size, 6))
    }

    private var chart: some View {
        let top = max(node.values.max() ?? 0, 0.0001)
        return GeometryReader { box in
            HStack(alignment: .bottom, spacing: points(node.gap, 3)) {
                ForEach(Array(node.values.prefix(60).enumerated()), id: \.offset) { index, value in
                    RoundedRectangle(cornerRadius: 2, style: .continuous)
                        .fill(index < node.colors.count ? Color(page: node.colors[index]) : tint)
                        .frame(height: max(2, box.size.height * max(0, value) / top))
                }
            }
            .frame(maxHeight: .infinity, alignment: .bottom)
        }
    }

    private var tint: Color { Color(page: node.color ?? "primary") }

    private var side: HorizontalAlignment {
        node.align == "right" ? .trailing : node.align == "center" ? .center : .leading
    }

    private var insets: EdgeInsets {
        let pad = node.pad
        switch pad.count {
        case 1: return EdgeInsets(top: pad[0], leading: pad[0], bottom: pad[0], trailing: pad[0])
        case 2: return EdgeInsets(top: pad[0], leading: pad[1], bottom: pad[0], trailing: pad[1])
        case 4: return EdgeInsets(top: pad[0], leading: pad[3], bottom: pad[2], trailing: pad[1])
        default: return EdgeInsets()
        }
    }

    private var font: Font {
        let weights: [String: Font.Weight] = [
            "medium": .medium, "semibold": .semibold, "bold": .bold, "heavy": .heavy,
        ]
        let designs: [String: Font.Design] = ["rounded": .rounded, "mono": .monospaced, "serif": .serif]
        return .system(
            size: points(node.size, 13), weight: weights[node.weight ?? ""] ?? .regular,
            design: designs[node.design ?? ""] ?? .default)
    }
}

private struct Drawn: Shape {
    let points: [[Double]]

    func path(in box: CGRect) -> Path {
        Path { path in
            for step in points.prefix(200) {
                func at(_ index: Int) -> CGPoint {
                    CGPoint(
                        x: box.minX + box.width * step[index], y: box.minY + box.height * step[index + 1])
                }
                if path.isEmpty, step.count >= 2 {
                    path.move(to: at(0))
                    continue
                }
                switch step.count {
                case 2: path.addLine(to: at(0))
                case 4: path.addQuadCurve(to: at(2), control: at(0))
                case 6: path.addCurve(to: at(4), control1: at(0), control2: at(2))
                default: path.closeSubpath()
                }
            }
        }
    }
}

private struct Trace: Shape {
    let values: [Double]

    func path(in box: CGRect) -> Path {
        guard values.count > 1, let low = values.min(), let high = values.max() else { return Path() }
        let points = values.enumerated().map { index, value in
            CGPoint(
                x: box.minX + box.width * CGFloat(index) / CGFloat(values.count - 1),
                y: box.maxY - box.height * CGFloat((value - low) / max(high - low, 0.0001)))
        }
        return Path { $0.addLines(points) }
    }
}
