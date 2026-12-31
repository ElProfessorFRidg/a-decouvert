import MapKit
import UIKit

/// Une photo de Plans pour le fond de la carte des dépenses. La page choisit la zone et pose ses
/// épingles dessus : Apple reçoit la zone regardée, jamais les paiements.
@MainActor
enum MapPicture {
    /// Tout est en parts du monde, de 0 à 1, dans la projection de Plans.
    struct Ask: Decodable {
        let x: Double
        let y: Double
        let w: Double
        let h: Double
        let width: Double
        let height: Double
        let dark: Bool
    }

    static func take(_ ask: Ask) async -> [String: Any]? {
        guard (0...1).contains(ask.x), (0...1).contains(ask.y), ask.w > 0, ask.w <= 1, ask.h > 0,
            ask.h <= 1, (50...2000).contains(ask.width), (50...2000).contains(ask.height)
        else { return nil }
        let world = MKMapSize.world
        let zone = MKMapRect(
            x: ask.x * world.width, y: ask.y * world.height, width: ask.w * world.width,
            height: ask.h * world.height)
        let options = MKMapSnapshotter.Options()
        options.mapRect = zone
        options.size = CGSize(width: ask.width, height: ask.height)
        options.traitCollection = UITraitCollection(traitsFrom: [
            UITraitCollection(userInterfaceStyle: ask.dark ? .dark : .light),
            UITraitCollection(displayScale: 2),
        ])
        guard let shot = try? await MKMapSnapshotter(options: options).start(),
            let data = shot.image.jpegData(compressionQuality: 0.8)
        else { return nil }
        // Plans élargit parfois la zone : la page doit savoir ce que la photo montre vraiment.
        let first = shot.point(for: MKMapPoint(x: zone.minX, y: zone.minY).coordinate)
        let last = shot.point(for: MKMapPoint(x: zone.maxX, y: zone.maxY).coordinate)
        guard last.x > first.x, last.y > first.y else { return nil }
        let unitX = ask.w / (last.x - first.x)
        let unitY = ask.h / (last.y - first.y)
        return [
            "image": data.base64EncodedString(), "x": ask.x - first.x * unitX,
            "y": ask.y - first.y * unitY, "w": ask.width * unitX, "h": ask.height * unitY,
        ]
    }
}
