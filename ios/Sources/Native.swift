import SwiftUI
import UIKit
import UserNotifications
import WidgetKit

/// Ce que l'iPhone sait faire et pas une page web. La page dit tout ce qui s'affiche : ce fichier
/// n'a ni texte ni choix à lui, pour que tout change sans nouvel IPA.
@MainActor
final class Native: NSObject, UITabBarDelegate {
    /// Donné à la page, qui n'utilise que ce que cet IPA connaît.
    static let abilities = [
        "bar", "menu", "widgets", "reminders", "shortcuts", "badge", "owner", "live", "night", "go",
        "place", "roast", "roast2", "map", "find",
    ]

    struct Bar: Decodable {
        struct Item: Decodable {
            let id: String
            let title: String?
            let symbol: String?
            /// Une image PNG en base64, quand aucun symbole d'Apple ne convient.
            let image: String?
            let badge: String?
            /// Ne reste pas sélectionné : c'est un bouton, pas un écran.
            let action: Bool?
        }
        let items: [Item]
        let selected: String?
        let hidden: Bool?
        let color: String?
        let dark: Bool?
    }

    private struct Menu: Decodable {
        struct Item: Decodable {
            let id: String
            let title: String
            let danger: Bool?
        }
        let title: String?
        let text: String?
        let items: [Item]
        let cancel: String?
    }

    private struct Reminders: Decodable {
        struct Item: Decodable {
            let id: String
            let title: String
            let text: String?
            let at: Double
            let open: String?
            let silent: Bool?
        }
        /// Demande l'autorisation si elle n'a jamais été donnée.
        let ask: Bool?
        let items: [Item]
    }

    private struct Shortcut: Decodable {
        let open: String
        let title: String
        let text: String?
        let symbol: String?
    }

    let bar = UITabBar()
    private weak var page: PageController?
    private var shown: Bar?

    func attach(to page: PageController) {
        self.page = page
        bar.delegate = self
        bar.isHidden = true
        page.view.addSubview(bar)
    }

    func layout() {
        guard let box = page?.view else { return }
        let height = max(bar.sizeThatFits(box.bounds.size).height, 49 + box.safeAreaInsets.bottom)
        bar.frame = CGRect(x: 0, y: box.bounds.maxY - height, width: box.bounds.width, height: height)
    }

    /// La page est rechargée : elle redira ce qu'elle veut.
    func reset() {
        bar.isHidden = true
    }

    /// Rien si l'action est inconnue ou ses données fausses.
    func perform(_ action: String, _ json: String) async -> [String: Any]? {
        let data = Data(json.utf8)
        func read<T: Decodable>(_ type: T.Type) -> T? { try? JSONDecoder().decode(type, from: data) }
        switch action {
        case "bar":
            guard let value = read(Bar.self) else { return nil }
            show(value)
            return ["height": Double(bar.frame.height)]
        case "menu":
            guard let value = read(Menu.self) else { return nil }
            return ["chosen": await choose(value)]
        case "widgets":
            let saved = WidgetStore.write(json == "null" ? nil : data)
            WidgetCenter.shared.reloadAllTimelines()
            return ["saved": saved]
        case "reminders":
            guard let value = read(Reminders.self) else { return nil }
            return ["allowed": await remind(value)]
        case "shortcuts":
            guard let value = read([Shortcut].self) else { return nil }
            UIApplication.shared.shortcutItems = value.prefix(4).map {
                UIApplicationShortcutItem(
                    type: $0.open, localizedTitle: $0.title, localizedSubtitle: $0.text,
                    icon: $0.symbol.map { UIApplicationShortcutIcon(systemImageName: $0) })
            }
            return [:]
        case "badge":
            guard let value = read(Int.self) else { return nil }
            try? await UNUserNotificationCenter.current().setBadgeCount(max(0, value))
            return [:]
        case "live": return ["saved": Live.keep(json == "null" ? nil : data)]
        case "arrivals":
            let items = try? JSONSerialization.jsonObject(with: JSONEncoder().encode(Live.waiting))
            return ["items": items ?? []]
        case "arrived":
            guard let ids = read([String].self) else { return nil }
            Live.forget(ids)
            return [:]
        case "roast":
            await Live.sample()
            return [:]
        case "place":
            guard let value = read([String: Bool].self) else { return nil }
            return [
                "allowed": await Place.shared.set(
                    on: value["on"] ?? false, ask: value["ask"] ?? false)
            ]
        case "map":
            guard let value = read(MapPicture.Ask.self) else { return nil }
            return await MapPicture.take(value)
        case "find":
            guard let value = read(Place.Ask.self), let shops = await Place.find(value) else {
                return nil
            }
            let items = try? JSONSerialization.jsonObject(with: JSONEncoder().encode(shops))
            return ["shops": items ?? []]
        case "night":
            guard #available(iOS 16.2, *) else { return ["on": false] }
            return ["on": await Night.show(read(Night.Plan.self))]
        case "go":
            // Raccourcis, Plans et ses propres réglages : la page ne doit pouvoir lancer rien d'autre.
            guard let text = read(String.self), let url = URL(string: text),
                url.scheme == "shortcuts" || text == UIApplication.openSettingsURLString
                    || (url.scheme == "https" && url.host == "maps.apple.com")
            else { return nil }
            return ["opened": await UIApplication.shared.open(url)]
        case "owner":
            guard let reason = read(String.self), !reason.isEmpty else { return nil }
            return ["confirmed": await Owner.confirm(reason)]
        default: return nil
        }
    }

    // MARK: Barre

    private func show(_ value: Bar) {
        shown = value
        let items = value.items.prefix(5).enumerated().map { index, item in
            let image =
                item.image.flatMap { Data(base64Encoded: $0) }
                .flatMap { UIImage(data: $0, scale: 3)?.withRenderingMode(.alwaysTemplate) }
                ?? item.symbol.flatMap { UIImage(systemName: $0) } ?? UIImage(systemName: "circle")
            // Les mêmes objets d'un envoi à l'autre : iOS anime alors la sélection.
            let old = bar.items ?? []
            let tab = index < old.count ? old[index] : UITabBarItem()
            tab.title = item.title
            tab.image = image
            tab.badgeValue = item.badge.flatMap { $0.isEmpty ? nil : $0 }
            tab.tag = index
            return tab
        }
        if bar.items?.count != items.count { bar.setItems(Array(items), animated: false) }
        select()
        bar.tintColor = value.color.map { UIColor(Color(page: $0)) }
        bar.overrideUserInterfaceStyle = value.dark.map { $0 ? .dark : .light } ?? .unspecified
        bar.isHidden = value.hidden ?? false
        layout()
    }

    private func select() {
        let index = shown?.items.firstIndex { $0.id == shown?.selected }
        bar.selectedItem = index.flatMap { at in bar.items.flatMap { at < $0.count ? $0[at] : nil } }
    }

    func tabBar(_ tabBar: UITabBar, didSelect item: UITabBarItem) {
        guard let items = shown?.items, item.tag < items.count else { return }
        if items[item.tag].action == true { select() }
        page?.call("nativeTap", with: items[item.tag].id)
    }

    // MARK: Menu

    private func choose(_ menu: Menu) async -> String {
        guard let page, page.presentedViewController == nil else { return "" }
        return await withCheckedContinuation { done in
            let sheet = UIAlertController(
                title: menu.title, message: menu.text, preferredStyle: .actionSheet)
            for item in menu.items {
                sheet.addAction(
                    UIAlertAction(title: item.title, style: item.danger == true ? .destructive : .default)
                    { _ in done.resume(returning: item.id) })
            }
            sheet.addAction(
                UIAlertAction(title: menu.cancel ?? "Annuler", style: .cancel) { _ in
                    done.resume(returning: "")
                })
            page.present(sheet, animated: true)
        }
    }

    // MARK: Rappels

    /// La liste remplace la précédente : la page n'a rien à annuler elle-même.
    private func remind(_ value: Reminders) async -> Bool {
        let center = UNUserNotificationCenter.current()
        center.removeAllPendingNotificationRequests()
        if value.ask == true {
            _ = try? await center.requestAuthorization(options: [.alert, .sound, .badge])
        }
        guard await center.notificationSettings().authorizationStatus == .authorized else {
            return false
        }
        // iOS n'en garde que 64.
        for item in value.items.prefix(60) {
            let wait = item.at / 1000 - Date().timeIntervalSince1970
            guard wait > 0 else { continue }
            let content = UNMutableNotificationContent()
            content.title = item.title
            content.body = item.text ?? ""
            content.sound = item.silent == true ? nil : .default
            content.userInfo = ["open": item.open ?? ""]
            try? await center.add(
                UNNotificationRequest(
                    identifier: item.id, content: content,
                    trigger: UNTimeIntervalNotificationTrigger(timeInterval: wait, repeats: false)))
        }
        return true
    }
}

extension PageController: UNUserNotificationCenterDelegate {
    nonisolated func userNotificationCenter(
        _ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse
    ) async {
        let target = response.notification.request.content.userInfo["open"] as? String ?? ""
        await open(target)
    }

    nonisolated func userNotificationCenter(
        _ center: UNUserNotificationCenter, willPresent notification: UNNotification
    ) async -> UNNotificationPresentationOptions { [.banner, .sound] }
}
