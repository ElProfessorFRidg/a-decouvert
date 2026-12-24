import UIKit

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
        let window = UIWindow(windowScene: scene)
        window.rootViewController = page
        window.makeKeyAndVisible()
        self.window = window
        page.receive(shared)
    }

    func scene(_ scene: UIScene, openURLContexts contexts: Set<UIOpenURLContext>) {
        page.receive(contexts.map(\.url))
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
