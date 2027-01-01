import CryptoKit
import UIKit
import WebKit

final class PageController: UIViewController {
    /// Les données sont rangées sous cette adresse : la changer les ferait disparaître.
    /// `.invalid` est réservé, personne ne pourra jamais y mettre un vrai site.
    static let address = URL(string: "https://budgetperso.invalid/")!

    private(set) var webView: WKWebView!
    let relay = Relay()
    let vault = Vault()
    var updates = Updates()
    let native = Native()
    var openExternally: (URL) -> Void = { UIApplication.shared.open($0) }

    /// Pour les tests, qui surveillent les erreurs de la page.
    var extraScripts: [String] = []

    private var pending: [URL] = []
    private var target: String?
    private var delivering = false
    private var loaded = false
    private var needsReload = false
    /// Numéro du chargement en cours, et s'il a affiché quelque chose.
    private var loads = 0
    private var shown = false
    /// Entre-temps, l'ancienne page parle encore : elle ne doit pas répondre pour la nouvelle.
    private var committed = false
    private static let patience = 20
    private var downloads: [ObjectIdentifier: URL] = [:]
    private var backgroundObservation: NSKeyValueObservation?
    private var statusBar = UIStatusBarStyle.default

    override var preferredStatusBarStyle: UIStatusBarStyle { statusBar }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(named: "Fond")

        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.limitsNavigationsToAppBoundDomains = true
        config.userContentController.add(WeakHandler(self), name: "vibrate")
        config.userContentController.addScriptMessageHandler(
            WeakHandler(self), contentWorld: .page, name: "claude")
        config.userContentController.addScriptMessageHandler(
            WeakHandler(self), contentWorld: .page, name: "vault")
        config.userContentController.addScriptMessageHandler(
            WeakHandler(self), contentWorld: .page, name: "app")

        webView = WKWebView(frame: view.bounds, configuration: config)
        webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.isOpaque = false
        webView.backgroundColor = .clear
        webView.scrollView.backgroundColor = .clear
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.bounces = false
        webView.allowsLinkPreview = false
        view.addSubview(webView)
        native.attach(to: self)

        // Le thème choisi dans l'app peut contredire celui de l'iPhone : l'heure reste lisible.
        backgroundObservation = webView.observe(\.underPageBackgroundColor) { [weak self] _, _ in
            DispatchQueue.main.async { self?.matchStatusBar() }
        }
        for (name, act) in [
            (Live.arrived, { (page: PageController) in page.call("nativeArrival", with: "") }),
            (Door.knock, { (page: PageController) in page.open(Door.take()) }),
        ] {
            NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) {
                [weak self] _ in
                MainActor.assumeIsolated { if let self { act(self) } }
            }
        }
        loadPage()
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        native.layout()
    }

    func loadPage() {
        native.reset()
        loaded = false
        needsReload = false
        shown = false
        committed = false
        loads += 1
        let page = updates.next()
        let scripts = webView.configuration.userContentController
        scripts.removeAllUserScripts()
        let bridge = page.bridge.replacingOccurrences(of: "NATIVE_STATE", with: state())
        for source in [bridge] + extraScripts {
            scripts.addUserScript(
                WKUserScript(
                    source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        webView.loadSimulatedRequest(
            URLRequest(url: Self.address), responseHTML: Self.closed(page.html))
        watch()
    }

    /// iOS a pu tuer la page pendant que l'app dormait.
    func reviveIfNeeded() {
        if needsReload { loadPage() }
    }

    func receive(_ files: [URL]) {
        pending += files.filter(\.isFileURL)
        deliver()
    }

    /// Un widget, un rappel ou un raccourci touché : la page sait où aller.
    func open(_ target: String) {
        guard !target.isEmpty else { return }
        self.target = String(target.prefix(200))
        arrive()
    }

    private func arrive() {
        guard loaded, let target else { return }
        self.target = nil
        Task { @MainActor in
            do {
                _ = try await webView.callAsyncJavaScript(
                    "await nativeUsable(); window.nativeOpen?.(target); return true",
                    arguments: ["target": target], contentWorld: .page)
            } catch {
                // Rechargée pendant l'attente : `didFinish` recommence.
                if self.target == nil { self.target = target }
            }
        }
    }

    func call(_ function: String, with value: String) {
        Task { @MainActor in
            _ = try? await webView.callAsyncJavaScript(
                "window[name]?.(value); return true", arguments: ["name": function, "value": value],
                contentWorld: .page)
        }
    }

    /// Si la page est rechargée pendant l'attente, l'appel échoue et `didFinish` recommence.
    private func deliver() {
        guard loaded, !delivering, !pending.isEmpty else { return }
        delivering = true
        Task { @MainActor in
            do {
                _ = try await webView.callAsyncJavaScript(
                    "await nativeUsable(); return true", contentWorld: .page)
                let batch = pending
                _ = try await webView.callAsyncJavaScript(
                    "nativeImport(files); return true",
                    arguments: ["files": batch.compactMap(SharedFiles.read)], contentWorld: .page)
                batch.forEach(SharedFiles.remove)
                pending.removeAll(where: batch.contains)
                delivering = false
                deliver()
            } catch {
                delivering = false
                if loaded {
                    try? await Task.sleep(nanoseconds: 500_000_000)
                    deliver()
                }
            }
        }
    }

    private func matchStatusBar() {
        var white: CGFloat = 0
        var alpha: CGFloat = 0
        guard let color = webView.underPageBackgroundColor,
            color.getWhite(&white, alpha: &alpha), alpha > 0.5
        else { return }
        statusBar = white < 0.5 ? .lightContent : .darkContent
        setNeedsStatusBarAppearanceUpdate()
    }

    /// Au lancement et au retour dans l'app. La page est prévenue s'il y a du nouveau.
    func lookForUpdate() {
        Task { @MainActor in
            let before = [updates.isPending, updates.needsIPA]
            _ = await updates.check(now: false)
            guard [updates.isPending, updates.needsIPA] != before else { return }
            _ = try? await webView.evaluateJavaScript("window.nativeUpdate?.(); true")
        }
    }

    /// Une mise à jour restée sur un écran vide rend la main à la page de l'IPA.
    private func watch() {
        guard updates.isUnproven else { return }
        let current = loads
        Task { @MainActor [weak self] in
            for _ in 0..<Self.patience {
                try? await Task.sleep(nanoseconds: 1_000_000_000)
                guard let self, self.loads == current, !self.shown else { return }
                // En arrière-plan, la page est figée : ce temps-là ne compte pas.
                while UIApplication.shared.applicationState != .active {
                    try? await Task.sleep(nanoseconds: 1_000_000_000)
                }
            }
            guard let self, self.loads == current, !self.shown else { return }
            self.updates.refuseRunning()
            self.loadPage()
        }
    }

    private func state() -> String {
        func link(_ linked: Bool, _ address: String?) -> [String: Any] {
            ["linked": linked, "address": address ?? ""]
        }
        let page = updates.running
        return Self.json([
            "claude": link(relay.isLinked, relay.address),
            "coffre": link(vault.isLinked, vault.address),
            "version": [
                "version": page.version, "build": String(page.build), "updated": page.updated,
                "system": UIDevice.current.systemVersion,
            ],
            "can": Native.abilities,
        ])
    }

    private static func json(_ value: [String: Any]) -> String {
        String(decoding: try! JSONSerialization.data(withJSONObject: value), as: UTF8.self)
    }

    /// La page fermée au réseau, et à tout script qui n'y était pas à la compilation : un libellé
    /// ou une sauvegarde piégés ne peuvent rien lancer ni rien envoyer.
    private static func closed(_ html: String) -> String {
        let scripts = html.components(separatedBy: "<script>").dropFirst().map {
            let code = Data($0.components(separatedBy: "</script>")[0].utf8)
            return "'sha256-\(Data(SHA256.hash(data: code)).base64EncodedString())'"
        }
        let policy = """
            default-src 'none'; script-src \(scripts.joined(separator: " ")); \
            style-src 'unsafe-inline'; img-src data: blob:; font-src data:; \
            base-uri 'none'; form-action 'none'
            """
        let head = "<head>"
        guard let start = html.range(of: head) else { return "" }
        return html.replacingCharacters(
            in: start,
            with: "\(head)<meta http-equiv=\"Content-Security-Policy\" content=\"\(policy)\">")
    }
}

extension PageController: WKNavigationDelegate, WKUIDelegate {
    func webView(
        _ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        guard let url = action.request.url else { return decisionHandler(.cancel) }
        if action.shouldPerformDownload { return decisionHandler(.download) }
        if url.host == Self.address.host, action.targetFrame != nil {
            // location.reload() irait chercher l'adresse sur internet.
            if action.navigationType == .reload {
                decisionHandler(.cancel)
                return loadPage()
            }
            return decisionHandler(.allow)
        }
        if url.scheme == "https" || url.scheme == "http" { openExternally(url) }
        decisionHandler(.cancel)
    }

    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        committed = true
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        loaded = true
        deliver()
        arrive()
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        loaded = false
        if UIApplication.shared.applicationState == .background {
            needsReload = true
        } else {
            loadPage()
        }
    }

    func webView(
        _ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload
    ) {
        download.delegate = self
    }
}

extension PageController: WKDownloadDelegate {
    func download(
        _ download: WKDownload, decideDestinationUsing response: URLResponse,
        suggestedFilename: String, completionHandler: @escaping (URL?) -> Void
    ) {
        let folder = FileManager.default.temporaryDirectory
            .appendingPathComponent(UUID().uuidString, isDirectory: true)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let file = folder.appendingPathComponent(suggestedFilename)
        downloads[ObjectIdentifier(download)] = file
        completionHandler(file)
    }

    func downloadDidFinish(_ download: WKDownload) {
        guard let file = downloads.removeValue(forKey: ObjectIdentifier(download)) else { return }
        let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        sheet.completionWithItemsHandler = { _, _, _, _ in
            try? FileManager.default.removeItem(at: file.deletingLastPathComponent())
        }
        present(sheet, animated: true)
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        guard let file = downloads.removeValue(forKey: ObjectIdentifier(download)) else { return }
        try? FileManager.default.removeItem(at: file.deletingLastPathComponent())
    }
}

extension PageController: WKScriptMessageHandler {
    func userContentController(
        _ controller: WKUserContentController, didReceive message: WKScriptMessage
    ) {
        if let pattern = message.body as? [Double] { Haptics.play(pattern) }
    }
}

extension PageController: WKScriptMessageHandlerWithReply {
    func userContentController(
        _ controller: WKUserContentController, didReceive message: WKScriptMessage,
        replyHandler: @escaping (Any?, String?) -> Void
    ) {
        guard let request = message.body as? [String: String] else { return replyHandler(nil, "?") }
        let load = committed ? loads : 0
        Task { @MainActor in
            switch message.name {
            case "vault": replyHandler(await askVault(request), nil)
            case "claude": replyHandler(await askRelay(request), nil)
            default: replyHandler(await askApp(request, from: load), nil)
            }
        }
    }

    private func askRelay(_ request: [String: String]) async -> String {
        switch request["action"] {
        case "link":
            return Self.result(
                await relay.link(address: request["address"] ?? "", code: request["code"] ?? ""))
        case "unlink": relay.unlink()
        case "invite": return await relay.invite()
        default: return await relay.ask(request["body"] ?? "")
        }
        return "{}"
    }

    private func askVault(_ request: [String: String]) async -> String {
        switch request["action"] {
        case "link":
            return Self.result(
                await vault.link(
                    address: request["address"] ?? "", code: request["code"] ?? "",
                    key: request["key"] ?? ""))
        case "unlink": vault.unlink()
        default: return await vault.perform(request)
        }
        return "{}"
    }

    private func askApp(_ request: [String: String], from load: Int) async -> String {
        var error: String?
        switch request["action"] {
        case "restart": loadPage()
        case "shown", "ready":
            guard load == loads else { break }
            shown = true
            if request["action"] == "ready" { updates.prove() }
        case "copy": Self.copy(request["text"] ?? "", briefly: request["short"] == "true")
        case "check": error = await updates.check(now: true)
        case "state": break
        default:
            let done = await native.perform(request["action"] ?? "", request["json"] ?? "")
            return Self.json(done ?? ["error": "inconnu"])
        }
        return Self.json([
            "pending": updates.isPending, "needsIPA": updates.needsIPA, "error": error ?? "",
        ])
    }

    /// Brièvement : pas vers les autres appareils, et effacé du presse-papiers après deux minutes.
    private static func copy(_ text: String, briefly: Bool) {
        UIPasteboard.general.setItems(
            [["public.utf8-plain-text": text]],
            options: [
                .localOnly: briefly, .expirationDate: Date(timeIntervalSinceNow: briefly ? 120 : 600),
            ])
    }

    private static func result(_ error: String?) -> String { json(["error": error ?? ""]) }
}

/// `WKUserContentController` garde ses destinataires en vie : on passe par une référence faible.
private final class WeakHandler: NSObject, WKScriptMessageHandler, WKScriptMessageHandlerWithReply {
    private weak var target: PageController?

    init(_ target: PageController) { self.target = target }

    func userContentController(
        _ controller: WKUserContentController, didReceive message: WKScriptMessage
    ) {
        target?.userContentController(controller, didReceive: message)
    }

    func userContentController(
        _ controller: WKUserContentController, didReceive message: WKScriptMessage,
        replyHandler: @escaping (Any?, String?) -> Void
    ) {
        guard let target else { return replyHandler(nil, "?") }
        target.userContentController(controller, didReceive: message, replyHandler: replyHandler)
    }
}
