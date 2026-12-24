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
    var openExternally: (URL) -> Void = { UIApplication.shared.open($0) }

    /// Pour les tests, qui surveillent les erreurs de la page.
    var extraScripts: [String] = []

    private var pending: [URL] = []
    private var delivering = false
    private var loaded = false
    private var needsReload = false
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

        // Le thème choisi dans l'app peut contredire celui de l'iPhone : l'heure reste lisible.
        backgroundObservation = webView.observe(\.underPageBackgroundColor) { [weak self] _, _ in
            DispatchQueue.main.async { self?.matchStatusBar() }
        }
        load()
    }

    func load() {
        loaded = false
        needsReload = false
        let scripts = webView.configuration.userContentController
        scripts.removeAllUserScripts()
        let bridge = Self.resource("bridge", "js")
            .replacingOccurrences(of: "CLAUDE_LINKED", with: String(relay.isLinked))
            .replacingOccurrences(of: "VAULT_LINKED", with: String(vault.isLinked))
        for source in [bridge] + extraScripts {
            scripts.addUserScript(
                WKUserScript(
                    source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        webView.loadSimulatedRequest(
            URLRequest(url: Self.address), responseHTML: Self.page)
    }

    /// iOS a pu tuer la page pendant que l'app dormait.
    func reviveIfNeeded() {
        if needsReload { load() }
    }

    func receive(_ files: [URL]) {
        pending += files.filter(\.isFileURL)
        deliver()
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

    /// La page fermée au réseau, et à tout script qui n'était pas dedans à la compilation : un
    /// libellé ou une sauvegarde piégés ne peuvent rien lancer ni rien envoyer.
    private static let page: String = {
        let html = resource("index", "html")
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
        guard let start = html.range(of: head) else { return html }
        return html.replacingCharacters(
            in: start,
            with: "\(head)<meta http-equiv=\"Content-Security-Policy\" content=\"\(policy)\">")
    }()

    private static func resource(_ name: String, _ ext: String) -> String {
        let url = Bundle.main.url(forResource: name, withExtension: ext)!
        return try! String(contentsOf: url, encoding: .utf8)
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
                return load()
            }
            return decisionHandler(.allow)
        }
        if url.scheme == "https" || url.scheme == "http" { openExternally(url) }
        decisionHandler(.cancel)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        loaded = true
        deliver()
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        loaded = false
        if UIApplication.shared.applicationState == .background {
            needsReload = true
        } else {
            load()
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
        if request["action"] == "connect" {
            replyHandler(nil, nil)
            return message.name == "vault" ? showVault() : askForRelay()
        }
        Task { @MainActor in
            if message.name == "vault" { return replyHandler(await vault.perform(request), nil) }
            replyHandler(await relay.ask(request["body"] ?? ""), nil)
        }
    }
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
