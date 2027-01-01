import CoreLocation
import MapKit
import UIKit

/// Où un paiement a eu lieu, et les commerces autour selon Plans. Rien n'est relevé en dehors d'un
/// paiement. Choisir le bon commerce revient à la page.
@MainActor
final class Place: NSObject, CLLocationManagerDelegate {
    struct Shop: Codable {
        let name: String
        let kind: String
        let meters: Int
    }

    struct Spot: Codable {
        let lat: Double
        let lon: Double
        /// Rayon d'erreur en mètres : plusieurs kilomètres si la position exacte est refusée.
        let r: Int
        var city = ""
        var country = ""
        var street = ""
        var shops: [Shop] = []
        /// Le commerce de `shops` où le paiement a sans doute eu lieu, quand son nom ne le dit pas.
        var pick: Int?
    }

    static let shared = Place()
    private static let key = "place"
    private let manager = CLLocationManager()
    private var best: CLLocation?

    override private init() {
        super.init()
        manager.delegate = self
        manager.desiredAccuracy = kCLLocationAccuracyNearestTenMeters
    }

    /// `toujours`, `ouverte` (app à l'écran seulement) ou `non`.
    var allowed: String {
        switch manager.authorizationStatus {
        case .authorizedAlways: return "toujours"
        case .authorizedWhenInUse: return "ouverte"
        default: return "non"
        }
    }

    var ready: Bool { UserDefaults.standard.bool(forKey: Self.key) && allowed != "non" }

    func set(on: Bool, ask: Bool) async -> String {
        UserDefaults.standard.set(on, forKey: Self.key)
        guard on, ask else { return allowed }
        if manager.authorizationStatus == .notDetermined {
            manager.requestWhenInUseAuthorization()
            await answered()
        }
        // iOS ne propose « Toujours » qu'après un premier oui
        if manager.authorizationStatus == .authorizedWhenInUse {
            manager.requestAlwaysAuthorization()
            await answered()
        }
        return allowed
    }

    /// iOS ne prévient pas quand la réponse ne change rien : on attend que sa fenêtre se ferme.
    private func answered() async {
        try? await Task.sleep(nanoseconds: 800_000_000)
        while UIApplication.shared.applicationState != .active {
            try? await Task.sleep(nanoseconds: 200_000_000)
        }
        try? await Task.sleep(nanoseconds: 200_000_000)
    }

    /// Une quinzaine de secondes au pire : Raccourcis coupe une action trop longue.
    func here() async -> Spot? {
        guard ready, let found = await locate() else { return nil }
        var spot = Spot(
            lat: (found.coordinate.latitude * 1e5).rounded() / 1e5,
            lon: (found.coordinate.longitude * 1e5).rounded() / 1e5,
            r: Int(min(max(found.horizontalAccuracy, 0), 100_000)))
        var mark: CLPlacemark?
        var shops: [Shop]?
        Task {
            mark = try? await CLGeocoder().reverseGeocodeLocation(
                found, preferredLocale: Locale(identifier: "fr_FR")
            ).first
        }
        Task { shops = await Self.around(found) }
        await wait(5) { mark != nil && shops != nil }
        spot.city = mark?.locality ?? ""
        spot.country = mark?.country ?? ""
        spot.street = [mark?.subThoroughfare, mark?.thoroughfare].compactMap { $0 }
            .joined(separator: " ")
        spot.shops = shops ?? []
        return spot
    }

    private static func around(_ here: CLLocation) async -> [Shop] {
        let request = MKLocalPointsOfInterestRequest(center: here.coordinate, radius: 120)
        let items = (try? await MKLocalSearch(request: request).start())?.mapItems ?? []
        return items.compactMap { item -> Shop? in
            guard let name = item.name, let spot = item.placemark.location else { return nil }
            return Shop(
                name: String(name.prefix(80)), kind: item.pointOfInterestCategory?.rawValue ?? "",
                meters: Int(spot.distance(from: here)))
        }
        .sorted { $0.meters < $1.meters }.prefix(20).map { $0 }
    }

    struct Ask: Decodable {
        let name: String
        let lat: Double
        let lon: Double
        let meters: Double
    }

    struct Found: Codable {
        let name: String
        let kind: String
        let street: String
        let city: String
        let lat: Double
        let lon: Double
    }

    /// Les commerces de ce nom dans cette zone. `nil` quand Plans n'a pas pu répondre : ce n'est pas
    /// la même chose que « aucun ».
    static func find(_ ask: Ask) async -> [Found]? {
        let center = CLLocationCoordinate2D(latitude: ask.lat, longitude: ask.lon)
        guard CLLocationCoordinate2DIsValid(center), (100...100_000).contains(ask.meters),
            !ask.name.isEmpty
        else { return nil }
        let request = MKLocalSearch.Request()
        request.naturalLanguageQuery = String(ask.name.prefix(80))
        request.region = MKCoordinateRegion(
            center: center, latitudinalMeters: ask.meters, longitudinalMeters: ask.meters)
        request.resultTypes = .pointOfInterest
        do {
            return try await MKLocalSearch(request: request).start().mapItems.prefix(25).compactMap {
                guard let name = $0.name else { return nil }
                let mark = $0.placemark
                return Found(
                    name: String(name.prefix(80)), kind: $0.pointOfInterestCategory?.rawValue ?? "",
                    street: [mark.subThoroughfare, mark.thoroughfare].compactMap { $0 }
                        .joined(separator: " "),
                    city: mark.locality ?? "",
                    lat: (mark.coordinate.latitude * 1e5).rounded() / 1e5,
                    lon: (mark.coordinate.longitude * 1e5).rounded() / 1e5)
            }
        } catch let error as MKError where error.code == .placemarkNotFound {
            return []
        } catch {
            return nil
        }
    }

    private func locate() async -> CLLocation? {
        let good = { (spot: CLLocation?) in
            spot.map { $0.horizontalAccuracy <= 35 && $0.timestamp.timeIntervalSinceNow > -20 }
                ?? false
        }
        if good(manager.location) { return manager.location }
        best = nil
        manager.allowsBackgroundLocationUpdates = manager.authorizationStatus == .authorizedAlways
        manager.startUpdatingLocation()
        await wait(8) { good(best) }
        manager.stopUpdatingLocation()
        return best
    }

    private func wait(_ seconds: Double, until done: () -> Bool) async {
        let end = Date().addingTimeInterval(seconds)
        while !done(), Date() < end { try? await Task.sleep(nanoseconds: 100_000_000) }
    }

    nonisolated func locationManager(
        _ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]
    ) {
        Task { @MainActor in
            for spot in locations
            where spot.horizontalAccuracy >= 0 && spot.timestamp.timeIntervalSinceNow > -60 {
                if best.map({ spot.horizontalAccuracy <= $0.horizontalAccuracy }) ?? true {
                    best = spot
                }
            }
        }
    }

    nonisolated func locationManager(
        _ manager: CLLocationManager, didFailWithError error: Error
    ) {}
}
