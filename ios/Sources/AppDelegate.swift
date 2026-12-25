import UIKit
import UserNotifications

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private let page = PageController()

    func scene(
        _ scene: UIScene, willConnectTo session: UISceneSession,
        options: UIScene.ConnectionOptions
    ) {
        guard let scene = scene as? UIWindowScene else { return }
        let shared = options.urlContexts.map(\.url)
        SharedFiles.purge(except: shared)
        UNUserNotificationCenter.current().delegate = page
        let window = UIWindow(windowScene: scene)
        window.rootViewController = page
        window.makeKeyAndVisible()
        self.window = window
        receive(shared)
        page.open(options.shortcutItem?.type ?? "")
        page.open(Door.take())
    }

    private func receive(_ urls: [URL]) {
        page.receive(urls)
        urls.compactMap(WidgetBook.target).forEach(page.open)
    }

    func windowScene(
        _ windowScene: UIWindowScene, performActionFor shortcut: UIApplicationShortcutItem
    ) async -> Bool {
        page.open(shortcut.type)
        return true
    }

    func scene(_ scene: UIScene, openURLContexts contexts: Set<UIOpenURLContext>) {
        receive(contexts.map(\.url))
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        page.lookForUpdate()
    }

    // La page enregistre en passant en arrière-plan, et le chiffrement prend un instant.
    func sceneDidEnterBackground(_ scene: UIScene) {
        let app = UIApplication.shared
        var task = UIBackgroundTaskIdentifier.invalid
        let end = {
            app.endBackgroundTask(task)
            task = .invalid
        }
        task = app.beginBackgroundTask(expirationHandler: end)
        DispatchQueue.main.asyncAfter(deadline: .now() + 3, execute: end)
    }

    func sceneWillEnterForeground(_ scene: UIScene) {
        page.reviveIfNeeded()
    }
}
