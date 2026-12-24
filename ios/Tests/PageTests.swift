import WebKit
import XCTest

@testable import BudgetPerso

@MainActor
final class PageTests: XCTestCase {
    private var page: PageController!

    override func setUp() async throws {
        let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first
        page = scene?.windows.compactMap { $0.rootViewController as? PageController }.first
        try XCTUnwrap(page)
        page.dismiss(animated: false)
        page.openExternally = { _ in XCTFail("lien ouvert sans raison") }
        try await usable()
    }

    private func js(_ code: String) async throws -> Any? {
        try await page.webView.callAsyncJavaScript(code, contentWorld: .page)
    }

    private func check(_ expression: String, line: UInt = #line) async throws {
        let value = try await js("return !!(\(expression))") as? Bool
        XCTAssertEqual(value, true, expression, line: line)
    }

    private func wait(_ what: String, _ condition: () async throws -> Bool) async throws {
        for _ in 0..<100 {
            if (try? await condition()) == true { return }
            try await Task.sleep(nanoseconds: 200_000_000)
        }
        XCTFail("délai dépassé : \(what)")
    }

    private func usable() async throws {
        try await wait("page prête") {
            try await js("await nativeUsable(); return true") as? Bool == true
        }
    }

    func testSecureContextAndStorage() async throws {
        try await check("isSecureContext")
        try await check("crypto.subtle")
        try await check("location.href.startsWith('https://budgetperso.invalid/')")
        try await check(
            "(localStorage.setItem('essai', '1'), localStorage.getItem('essai') === '1')")
        _ = try await js("localStorage.removeItem('essai')")
        XCTAssertTrue(page.webView.configuration.websiteDataStore.isPersistent)
    }

    func testLoadsWithoutErrorNorNetwork() async throws {
        let spy = WKUserScript(
            source: """
                window.errors = [];
                addEventListener('error', e => errors.push(e.message || String(e.target?.src)), true);
                addEventListener('unhandledrejection', e => errors.push(String(e.reason)));
                """, injectionTime: .atDocumentStart, forMainFrameOnly: true)
        page.webView.configuration.userContentController.addUserScript(spy)
        page.load()
        try await wait("rechargement") { try await js("return !!window.errors") as? Bool == true }
        try await usable()
        for tab in ["operations", "analyse", "plus", "reglages", "accueil"] {
            _ = try await js("location.hash = '#\(tab)'")
            try await Task.sleep(nanoseconds: 600_000_000)
        }
        let errors = try await js("return errors.join(' | ')") as? String
        XCTAssertEqual(errors, "")
        let remote = try await js(
            """
            return performance.getEntriesByType('resource').map(r => r.name)
              .filter(n => !/^(data|blob):/.test(n)).join(' | ')
            """) as? String
        XCTAssertEqual(remote, "")
        try await check("[...document.fonts].some(f => /Inter/.test(f.family) && f.status === 'loaded')")
    }

    func testFillsTheScreen() async throws {
        XCTAssertEqual(page.webView.frame, page.view.bounds)
        XCTAssertEqual(page.view.bounds, page.view.window?.bounds)
        XCTAssertEqual(page.webView.scrollView.adjustedContentInset, .zero)
        XCTAssertFalse(page.webView.scrollView.bounces)
        try await check(
            "document.querySelector('meta[name=viewport]').content.includes('user-scalable=no')")
        try await check("innerHeight === \(Int(page.view.bounds.height))")
    }

    func testVibrate() async throws {
        try await check("navigator.vibrate(8) && navigator.vibrate([30, 40, 30])")
    }

    func testBlobDownloadOpensShareSheet() async throws {
        _ = try await js(
            """
            const a = document.createElement('a');
            a.href = URL.createObjectURL(new Blob(['bonjour']));
            a.download = 'essai.txt';
            a.click();
            """)
        try await wait("feuille de partage") {
            page.presentedViewController is UIActivityViewController
        }
    }

    func testNativeShareOfAFile() async throws {
        try await check("navigator.canShare({ files: [new File(['x'], 'x.png', { type: 'image/png' })] })")
        // evaluateJavaScript compte comme un geste de l'utilisateur, comme le bouton du récap.
        _ = try await page.webView.evaluateJavaScript(
            """
            navigator.share({ files: [new File(['x'], 'x.png', { type: 'image/png' })] })
              .catch(e => (window.shareError = e.name)); true
            """)
        try await wait("feuille de partage") { page.presentedViewController != nil }
        try await check("!window.shareError")
    }

    func testBlankLinkLeavesTheApp() async throws {
        var opened: URL?
        page.openExternally = { opened = $0 }
        _ = try await page.webView.evaluateJavaScript(
            """
            (() => { const a = document.createElement('a');
            a.href = 'https://www.google.com/search?q=kfc'; a.target = '_blank'; a.rel = 'noopener';
            document.body.append(a); a.click(); a.remove(); return true })()
            """)
        try await wait("ouverture dans Safari") { opened != nil }
        XCTAssertEqual(opened?.host, "www.google.com")
        try await check("location.host === 'budgetperso.invalid'")
    }

    func testReloadComesBackToTheEmbeddedPage() async throws {
        _ = try await js("window.before = true; location.reload()")
        try await wait("rechargement") { try await js("return !window.before") as? Bool == true }
        try await usable()
        try await check("document.title === 'Budget perso' && isSecureContext")
    }

    func testComesBackWhenThePageIsKilled() async throws {
        _ = try await js("window.before = true")
        page.webView.perform(NSSelectorFromString("_killWebContentProcess"))
        try await wait("nouvelle page") { try await js("return !window.before") as? Bool == true }
        try await usable()
        try await check("document.getElementById('dash').textContent.length > 50")
    }

    func testSharedFileWaitsForUnlockThenIsDeleted() async throws {
        try FileManager.default.createDirectory(
            at: SharedFiles.inbox, withIntermediateDirectories: true)
        let file = SharedFiles.inbox.appendingPathComponent("releve.csv")
        try "Date opération;Libellé;Montant\n2026-01-02 09:00;PAIEMENT KFC LILLE;-9,90\n"
            .write(to: file, atomically: true, encoding: .utf8)
        _ = try await js(
            "const l = document.createElement('div'); l.id = 'lock'; document.body.append(l)")
        page.receive([file])
        try await Task.sleep(nanoseconds: 1_500_000_000)
        try await check("!document.getElementById('sheet').textContent.includes('releve.csv')")
        XCTAssertTrue(FileManager.default.fileExists(atPath: file.path))

        _ = try await js("document.getElementById('lock').remove()")
        try await wait("vérification de l'import") {
            try await js("return document.getElementById('sheet').textContent.includes('releve.csv')")
                as? Bool == true
        }
        try await check("document.getElementById('commit').textContent.includes('Importer 1')")
        XCTAssertFalse(FileManager.default.fileExists(atPath: file.path))
        page.load()
    }
}
