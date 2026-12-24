import CryptoKit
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
        page.extraScripts = [
            """
            window.errors = [];
            addEventListener('error', e => errors.push(e.message || String(e.target?.src)), true);
            addEventListener('unhandledrejection', e => errors.push(String(e.reason)));
            """
        ]
        defer { page.extraScripts = [] }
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

    func testThePageRunsNothingElseAndReachesNothing() async throws {
        _ = try await js(
            """
            window.ran = [];
            window.blocked = [];
            addEventListener('securitypolicyviolation', e => blocked.push(e.effectiveDirective));
            const box = document.createElement('div');
            box.innerHTML = '<img src=x onerror="ran.push(1)"><button onclick="ran.push(2)">x</button>';
            document.body.append(box);
            box.querySelector('button').click();
            const script = document.createElement('script');
            script.textContent = 'ran.push(3)';
            document.body.append(script);
            fetch('https://example.com/').then(() => ran.push(4), () => {});
            new Image().src = 'https://example.com/x.png';
            """)
        let expected = ["connect-src", "img-src", "script-src-attr", "script-src-elem"]
        for _ in 0..<20 {
            let seen = try await js("return [...new Set(blocked)]") as? [String] ?? []
            if Set(expected).isSubset(of: seen) { break }
            try await Task.sleep(nanoseconds: 250_000_000)
        }
        let seen = try await js("return [...new Set(blocked)].sort()") as? [String]
        XCTAssertEqual(seen, expected)
        let ran = try await js("return ran.join()") as? String
        XCTAssertEqual(ran, "")
    }

    func testClaudeGoesThroughTheRelay() async throws {
        page.relay.unlink()
        page.load()
        try await usable()
        try await check("!window.claude && nativeClaude.linked === false")

        var requests: [URLRequest] = []
        var answer = (200, #"{"ok":true,"ready":true}"#)
        let network = page.relay.send
        page.relay.send = { request in
            requests.append(request)
            let response = HTTPURLResponse(
                url: request.url!, statusCode: answer.0, httpVersion: nil, headerFields: nil)!
            return (Data(answer.1.utf8), response)
        }
        defer {
            page.relay.send = network
            page.relay.unlink()
            page.load()
        }
        let refused = await page.relay.link(address: "http://relais.test", code: "abc")
        XCTAssertNotNil(refused, "une adresse sans https est refusée")
        answer = (401, #"{"code":"clock"}"#)
        let late = await page.relay.link(address: "https://relais.test/", code: "abc")
        XCTAssertEqual(late, "L'heure de l'iPhone est fausse")
        answer = (200, #"{"ok":true}"#)
        let error = await page.relay.link(address: "https://relais.test/", code: "abc")
        XCTAssertNil(error)
        let pairing = try XCTUnwrap(requests.last)
        XCTAssertEqual(pairing.url?.path, "/pair")
        XCTAssertEqual(pairing.value(forHTTPHeaderField: "Authorization"), "Bearer abc")
        let sent = try JSONDecoder().decode([String: String].self, from: pairing.httpBody!)
        let raw = try XCTUnwrap(Data(base64Encoded: sent["key"]!))
        XCTAssertEqual(raw.count, 65)
        let key = try P256.Signing.PublicKey(x963Representation: raw)
        try assertSigned(pairing, by: key)
        page.load()
        try await wait("Claude relié") { try await js("return !!window.claude") as? Bool == true }
        try await usable()

        answer = (
            200,
            #"{"text":"bonjour","queries":["kfc"],"pages":[{"title":"KFC","url":"https://kfc.fr","text":"c"}]}"#
        )
        let text = try await js(
            """
            let seen = '';
            const found = (queries, pages) => (seen = queries[0] + pages[0].title);
            const sample = await claude.use('sample');
            const r = await sample.task('essai', {}, { modelTier: 'quick', tools: [{ found }] });
            return r.text + seen;
            """)
        XCTAssertEqual(text as? String, "bonjourkfcKFC")
        let task = try XCTUnwrap(requests.last)
        XCTAssertEqual(task.url?.absoluteString, "https://relais.test/task")
        XCTAssertNil(task.value(forHTTPHeaderField: "Authorization"), "le code n'est pas gardé")
        try assertSigned(task, by: key)
        XCTAssertNotEqual(
            task.value(forHTTPHeaderField: "X-Nonce"), pairing.value(forHTTPHeaderField: "X-Nonce"))

        let count = requests.count
        let free = try await js(
            "try { await (await claude.use('sample'))('écris un poème') } catch (e) { return e.code }")
        XCTAssertEqual(free as? String, "not_granted")
        XCTAssertEqual(requests.count, count, "une question libre ne quitte pas l'iPhone")

        answer = (429, #"{"code":"rate_limited"}"#)
        let code = try await js(
            """
            try { await (await claude.use('sample')).task('essai', {}, {}) } catch (e) { return e.code }
            """)
        XCTAssertEqual(code as? String, "rate_limited")
        try await check("await claude.use('db') === null")
    }

    private func assertSigned(
        _ request: URLRequest, by key: P256.Signing.PublicKey, line: UInt = #line
    ) throws {
        let header = { try XCTUnwrap(request.value(forHTTPHeaderField: $0), $0) }
        let hash = SHA256.hash(data: request.httpBody!).map { String(format: "%02x", $0) }.joined()
        XCTAssertEqual(try header("X-Body"), hash, line: line)
        let message = [
            "budget-perso", "relais", "POST", request.url!.path, try header("X-Time"),
            try header("X-Nonce"), hash,
        ].joined(separator: "\n")
        let data = try XCTUnwrap(Data(base64Encoded: try header("X-Signature")))
        let signature = try P256.Signing.ECDSASignature(rawRepresentation: data)
        XCTAssertTrue(key.isValidSignature(signature, for: Data(message.utf8)), line: line)
    }

    func testVaultOnlySendsSealedBlocks() async throws {
        let server = FakeVault()
        let network = page.vault.send
        page.vault.unlink()
        page.vault.send = server.answer
        defer {
            page.vault.send = network
            page.vault.unlink()
            page.load()
        }
        let address = "https://coffre.test"
        let insecure = await page.vault.link(address: "http://coffre.test", code: "c", key: "")
        XCTAssertNotNil(insecure, "une adresse sans https est refusée")
        let first = await page.vault.link(address: address, code: "c", key: "")
        XCTAssertNil(first)
        let key = try XCTUnwrap(page.vault.key)
        XCTAssertEqual(key.count, 64)
        page.load()
        try await wait("coffre relié") {
            try await js("return !!(window.claude && await claude.use('db'))") as? Bool == true
        }
        try await usable()
        try await check("await claude.use('sample') === null")

        let mine = "const c = (await claude.use('db')).collection('data/users/moi');"
        let read = try await js(
            """
            \(mine)
            await c.doc('settings').set({ x: 'Carrefour été', at: 20 });
            await c.doc('tx').set({ x: 'b' });
            await c.doc('tx').delete();
            const one = await c.doc('settings').get(), none = await c.doc('tx').get();
            const all = await c.get();
            return [one.data().x, one.data().at, none.exists, all.docs.length, all.docs[0].id].join()
            """) as? String
        XCTAssertEqual(read, "Carrefour été,20,false,1,settings")
        XCTAssertFalse(server.received.contains("settings"))
        XCTAssertFalse(server.received.contains("Carrefour"))
        XCTAssertFalse(server.received.contains(key))

        let reuse = await page.vault.link(address: address, code: "c", key: "")
        XCTAssertNotNil(reuse, "une clé neuve rendrait les données illisibles")
        let wrong = await page.vault.link(
            address: address, code: "c", key: String(repeating: "0", count: 64))
        XCTAssertNotNil(wrong)
        XCTAssertEqual(page.vault.key, key)

        let list = "\(mine) try { return (await c.get()).docs.length } catch (e) { return e.message }"
        let old = server.docs
        _ = try await js("\(mine) await c.doc('settings').set({ x: 'c', at: 30 })")
        let recent = server.docs
        server.docs = old
        let rollback = try await js(list) as? String
        XCTAssertEqual(rollback, "le coffre a rendu une ancienne version")
        server.docs = [String(repeating: "a", count: 64): recent.values.first!]
        let swapped = try await js(list) as? String
        XCTAssertEqual(swapped, "coffre altéré ou mauvaise clé")

        server.docs = recent
        page.vault.unlink()
        let again = await page.vault.link(address: address, code: "c", key: key.uppercased())
        XCTAssertNil(again, "la clé notée rouvre le coffre")
    }
}

private final class FakeVault {
    var docs: [String: String] = [:]
    var received = ""

    func answer(_ request: URLRequest) async throws -> (Data, URLResponse) {
        let body = request.httpBody ?? Data()
        received += String(decoding: body, as: UTF8.self)
        let input = try JSONDecoder().decode([String: String].self, from: body)
        let id = input["id"] ?? ""
        var reply: [String: Any] = ["ok": true]
        switch request.url!.path {
        case "/pair", "/unpair": break
        case "/check": reply["coffre"] = 1
        case "/list": reply["docs"] = docs.map { ["id": $0.key, "data": $0.value] }
        case "/get": reply["doc"] = docs[id].map { ["id": id, "data": $0] as Any } ?? NSNull()
        case "/put": docs[id] = input["data"]
        default: docs[id] = nil
        }
        let response = HTTPURLResponse(
            url: request.url!, statusCode: 200, httpVersion: nil, headerFields: nil)!
        return (try JSONSerialization.data(withJSONObject: reply), response)
    }
}
