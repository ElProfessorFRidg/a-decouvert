import CryptoKit
import SwiftUI
import UniformTypeIdentifiers
import UserNotifications
import WebKit
import MapKit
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
        // Une page remplacée pendant l'appel peut ne jamais répondre.
        let web = page.webView!
        return try await withCheckedThrowingContinuation { (done: CheckedContinuation<Any?, Error>) in
            var waiting = true
            func finish(_ result: Result<Any?, Error>) {
                guard waiting else { return }
                waiting = false
                done.resume(with: result)
            }
            Task { @MainActor in
                do {
                    finish(.success(try await web.callAsyncJavaScript(code, contentWorld: .page)))
                } catch {
                    finish(.failure(error))
                }
            }
            Task { @MainActor in
                try? await Task.sleep(nanoseconds: 20_000_000_000)
                finish(.failure(CancellationError()))
            }
        }
    }

    /// Les variables de l'app ne se lisent pas du dehors, son écran si.
    private func shows(_ view: String) async throws -> Bool {
        try await js("return !document.getElementById('v-\(view)').hidden") as? Bool == true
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
            // Pendant un rechargement, l'ancienne page répond encore.
            guard !page.webView.isLoading else { return false }
            return try await js("await nativeUsable(); return true") as? Bool == true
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
        page.loadPage()
        try await wait("rechargement") { try await js("return !!window.errors") as? Bool == true }
        try await usable()
        for tab in ["operations", "analyse", "plus", "calendrier", "reglages", "accueil"] {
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

    func testNativeBarFollowsThePage() async throws {
        let bar = page.native.bar
        try await wait("barre") { !bar.isHidden && bar.items?.count == 5 }
        XCTAssertEqual(bar.frame.maxY, page.view.bounds.maxY)
        XCTAssertTrue(bar.items?.allSatisfy { $0.image != nil } == true)
        page.native.tabBar(bar, didSelect: try XCTUnwrap(bar.items?[3]))
        try await wait("analyse") { try await shows("analyse") }
        try await wait("onglet choisi") { bar.selectedItem === bar.items?[3] }
        page.native.tabBar(bar, didSelect: try XCTUnwrap(bar.items?[2]))
        XCTAssertTrue(bar.selectedItem === bar.items?[3], "un bouton ne reste pas choisi")
        try await wait("cachée sous le menu") { bar.isHidden }
        _ = try await js("document.querySelector('#sheet [data-close]').click()")
        try await wait("revenue") { !bar.isHidden }
        page.open("accueil")
        try await wait("accueil") { try await shows("accueil") }

        // Une page plus récente ajoute un onglet et en retire deux, sans nouvel IPA.
        _ = try await js(
            """
            await nativeApp.tell('bar', { selected: 'b', items: [
              { id: 'a', title: 'Un', symbol: 'star' }, { id: 'b', title: 'Deux', symbol: 'inconnu' },
              { id: 'c', title: 'Trois', symbol: 'gear', badge: '7' } ] })
            """)
        XCTAssertEqual(bar.items?.map(\.title), ["Un", "Deux", "Trois"])
        XCTAssertEqual(bar.items?[2].badgeValue, "7")
        XCTAssertTrue(bar.selectedItem === bar.items?[1])
        page.loadPage()
        try await usable()
        try await wait("barre d'origine") { !bar.isHidden && bar.items?.count == 5 }
    }

    func testAnyWidgetComesFromThePage() async throws {
        addTeardownBlock { _ = WidgetStore.write(nil) }
        // Le jeu d'essai s'écrit dans la page : ses variables ne se touchent pas du dehors.
        let fill = """

            window.essai = async () => {
              const day = n => dkey(addD(new Date(), n)), tx = [];
              const op = (n, lbl, amt, cat) => tx.push({ id: 'w' + tx.length, src: 'import', lbl, amt,
                d: day(n) + 'T12:00', bd: day(n), acct: 'A', cat, conf: 1 });
              for (let i = 0; i < 30; i++)
                op(-i, 'CAFE DES TILLEULS ' + i, -500 - (i * 733) % 4000, ['courses', 'fastfood', 'abo_video'][i % 3]);
              demo = false; onbShown = true; TX = tx; S.rev = 150000; S.revSet = true; reindex();
              const book = phoneWidgets();
              return (await nativeApp.tell('widgets', book)).saved && book.widgets.map(w => w.id).join();
            };
            phoneStart();

            """
        let real = page.updates
        page.updates = try makeUpdates(online: OnlineUpdates()) {
            $0.replacingOccurrences(of: "\nphoneStart();\n", with: fill)
        }
        page.loadPage()
        try await wait("jeu d'essai") { try await js("return !!window.essai") as? Bool == true }
        try await usable()
        let made = try await js("return await essai()") as? String
        page.updates = real
        let widgets = WidgetBook.load().widgets
        XCTAssertEqual(widgets.map(\.id).joined(separator: ","), made)
        XCTAssertGreaterThan(widgets.count, 15)
        let sizes = [
            "small": CGSize(width: 162, height: 162), "medium": CGSize(width: 342, height: 162),
            "large": CGSize(width: 342, height: 358), "circular": CGSize(width: 72, height: 72),
            "rectangular": CGSize(width: 162, height: 72),
        ]
        for widget in widgets {
            for (name, size) in sizes {
                guard let node = widget.entries[0].views[name] else { continue }
                try draw(node, size, "widget_\(widget.id)_\(name)")
            }
        }

        // Des éléments d'une page plus récente, ou faux, ne cassent rien.
        let odd = """
            {"type":"column","gap":"large","items":[{"type":"hologramme"},{"type":"text","text":"ok"},
            {"type":"path","points":[[0,1],[0.5,0,1,1],[]],"color":"#ff0000","width":40,"height":40},
            {"type":"path","points":[[0],[1,2,3]]},{"type":"live","date":5,"until":1},
            {"type":"ring","value":9},{"type":"symbol","text":"star.fill","rotate":20,"shift":[3]}]}
            """
        let node = try JSONDecoder().decode(Node.self, from: Data(odd.utf8))
        XCTAssertEqual(node.items.count, 7)
        try draw(node, CGSize(width: 162, height: 162), "widget_libre")

        _ = try await js("await nativeApp.tell('widgets', null)")
        XCTAssertNil(WidgetStore.read(), "éteints, il n'en reste rien")
        page.loadPage()
        try await usable()
    }

    private func draw(_ node: Node, _ size: CGSize, _ name: String) throws {
        let view = NodeView(node: node, page: "0") { _, content in content }
            .frame(width: size.width, height: size.height)
            .background { if node.fill.isEmpty { Color(uiColor: .systemBackground) } else { Fill(colors: node.fill) } }
        let renderer = ImageRenderer(content: view)
        renderer.scale = 2
        let image = try XCTUnwrap(renderer.uiImage, name)
        XCTAssertEqual(image.size, size, name)
        guard let folder = ProcessInfo.processInfo.environment["CAPTURES"] else { return }
        try image.pngData()?.write(to: URL(fileURLWithPath: "\(folder)/\(name).png"))
    }

    func testPaymentsArriveWithoutThePage() async throws {
        for (text, cents) in [
            ("12,50 €", 1250), ("€12.50", 1250), ("1 234,50 €", 123_450), ("1.234,5", 123_450),
            ("8 EUR", 800), ("1,234", 123_400), ("$8.20", nil), ("12 CHF", nil), ("", nil),
        ] as [(String, Int?)] {
            XCTAssertEqual(Live.cents(text), cents, text)
        }
        XCTAssertEqual(
            Counters.fill("{reste/2} et {-soir}, {rien}.", ["reste": 8100, "soir": -500])
                .replacingOccurrences(of: "\u{00a0}", with: " ")
                .replacingOccurrences(of: "\u{202f}", with: " "), "41 € et 5 €, .")

        let off = await Live.pay(amount: "5,00 €", merchant: "Trop tôt", card: "")
        XCTAssertFalse(off, "l'utilisateur doit savoir que c'est éteint")
        XCTAssertEqual(Live.waiting.map(\.merchant), ["Trop tôt"], "un paiement ne se perd pas")
        _ = Live.keep(nil)
        XCTAssertEqual(Live.waiting.count, 1, "une page éteinte ne l'efface pas")

        _ = await Live.pay(amount: "", merchant: "", card: "")
        XCTAssertEqual(Live.waiting.count, 1, "une relance vide à côté d'un vrai paiement")
        _ = await Live.pay(amount: "", merchant: "Vide d'abord", card: "")
        XCTAssertEqual(Live.waiting.count, 2, "un autre commerçant : on garde")
        _ = await Live.pay(amount: "3,00 €", merchant: "Vide d'abord", card: "")
        XCTAssertEqual(Live.waiting.map(\.amount), ["5,00 €", "3,00 €"], "le vrai remplace le vide")
        Live.forget([Live.waiting[1].id])

        let spot = Place.Spot(lat: 50.63, lon: 3.06, r: 10, city: "Lille")
        Live.attach(spot, to: Live.waiting[0].id)
        XCTAssertEqual(Live.waiting.map(\.spot?.city), ["Lille"], "le lieu rejoint son paiement")
        Live.attach(spot, to: "parti")
        XCTAssertEqual(Live.waiting.count, 1, "éteint : aucun lieu gardé seul")

        let kept = try await js("return JSON.stringify(localStorage)") as? String ?? "{}"
        _ = try await js("localStorage.setItem('budget-perso-iphone', '{\"live\":true}')")
        page.loadPage()
        try await usable()
        try await wait("livre envoyé") { Live.answer("note") == "C'est noté." }
        // Ensemble, comme quand Raccourcis lance deux fois la même automatisation : l'un après
        // l'autre sur un simulateur lent, ce seraient deux vrais paiements.
        let start = Date()
        async let first = Live.pay(amount: "12,50 €", merchant: "Le Comptoir", card: "Carte")
        async let second = Live.pay(amount: "12,50 €", merchant: "Le Comptoir", card: "Carte")
        let both = await [first, second]
        XCTAssertEqual(both, [true, true])
        let spent = Int(Date().timeIntervalSince(start))
        await Live.note("+850|Kebab du coin|fastfood", cents: 850)
        try await wait("rangés par la page") { Live.waiting.isEmpty }
        page.open("operations")
        let list = "document.getElementById('v-operations').textContent"
        try await wait("dans le relevé") {
            try await js("return \(list).includes('Kebab du coin')") as? Bool == true
        }
        let seen = try await js(
            "return [location.hash, document.hidden, \(list).replace(/\\s+/g, ' ')].join(' | ')")
            as? String ?? "rien"
        XCTAssertTrue(seen.contains("Trop tôt"), "reçu avant l'activation : \(seen.prefix(600))")
        XCTAssertEqual(
            seen.components(separatedBy: "Le Comptoir").count, 2,
            "paiements en \(spent) s, écran : \(seen.prefix(600))")
        try await check(
            """
            typeof (await nativeApp.tell('night', { id: 'n1', until: Date.now() + 36e5,
              counters: { soir: 4000 }, views: { lock: { type: 'text', text: '{soir}' } } })).on === 'boolean'
            """)
        _ = try await js(
            """
            localStorage.clear();
            Object.entries(\(kept)).forEach(([key, value]) => localStorage.setItem(key, value));
            """)
        // L'ancienne page a encore un envoi en attente : effacer avant de la quitter serait défait.
        page.loadPage()
        try await usable()
        _ = try await js(
            "await nativeApp.tell('night', null); await nativeApp.tell('live', null); return true")
        XCTAssertEqual(Live.answer("reste"), "Ouvre l'app et active les paiements en direct.")
    }

    func testRoast() async throws {
        let json = try await js("return JSON.stringify(window.nativeRoast('hard'))") as? String
        let roast = try JSONDecoder().decode(Roast.self, from: Data(try XCTUnwrap(json).utf8))
        XCTAssertGreaterThan(roast.lines.count, 150)
        for word in roast.words {
            XCTAssertNoThrow(try NSRegularExpression(pattern: word[0]), word[0])
        }
        XCTAssertEqual(roast.theme("CARREFOUR CITY"), "courses")
        XCTAssertEqual(roast.theme("Pharmacie du Port"), "", "santé : rien à dire")
        XCTAssertNil(roast.theme("Zzyx"))
        XCTAssertEqual(Roast.key("L'Étoile & Cie"), "l etoile cie")
        let shops = [
            Place.Shop(name: "Chez Zoé", kind: "MKPOICategoryRestaurant", meters: 3),
            Place.Shop(name: "Zorbak", kind: "MKPOICategoryBakery", meters: 20),
        ]
        XCTAssertEqual(Roast.shop("ZORBAK SARL", shops)?.name, "Zorbak")
        XCTAssertNil(Roast.shop("Inconnu", shops))
        let street = [
            Place.Shop(name: "Opéra Corner", kind: "MKPOICategoryRestaurant", meters: 40),
            Place.Shop(name: "Banque du Port", kind: "MKPOICategoryBank", meters: 4),
            Place.Shop(name: "Le Petit Four", kind: "MKPOICategoryBakery", meters: 12),
        ]
        XCTAssertEqual(Roast.like("OPERACORN 75", street), 0, "nom coupé et collé")
        XCTAssertEqual(Roast.like("LPF", street), 2, "initiales")
        XCTAssertNil(Roast.like("AM CARD", street))
        XCTAssertNil(Roast.like("", street))
        XCTAssertNil(Roast.like("LILLE", [
            Place.Shop(name: "Office de Lille", kind: "", meters: 2)
        ], city: "Lille"))
        var here = Place.Spot(lat: 0, lon: 0, r: 10)
        here.shops = street
        XCTAssertEqual(Roast.alone(here), 2, "seul à côté, la banque ne compte pas")
        here.shops[0] = Place.Shop(name: "Opéra Corner", kind: "", meters: 20)
        XCTAssertNil(Roast.alone(here), "deux voisins : on ne sait pas")
        here.shops = street
        let vague = Place.Spot(lat: 0, lon: 0, r: 60, shops: street)
        XCTAssertNil(Roast.alone(vague), "position trop vague")

        for hour in 0..<24 {
            for cents in [90, 700, 2500, 9000] {
                let scene = Roast.Scene(merchant: "x", cents: cents, hour: hour, times: 1)
                for theme in Set(roast.lines.map(\.c)) {
                    let line = try XCTUnwrap(roast.pick(theme, scene, seen: []), "\(theme) \(hour)")
                    XCTAssertNil(line.n)
                    XCTAssertFalse(Roast.fill(line, scene).contains("{"))
                    for mark in ["{rue}", "{total}", "{soir}", "{soirv}"] {
                        XCTAssertFalse(line.text.contains(mark), "\(mark) inconnu : \(line.text)")
                    }
                }
            }
        }
        let late = Roast.Scene(merchant: "x", cents: 1800, hour: 23, times: 4)
        for _ in 0..<5 {
            let line = roast.pick("bar", late, seen: [])
            print("VANNE \(line.map { Roast.fill($0, late) } ?? "rien")")
        }
        XCTAssertNil(roast.pick("", late, seen: []))
        // Un bar que Plans range en café : pas de vanne d'ordi portable à 22 h
        XCTAssertEqual(roast.theme(kind: "MKPOICategoryCafe", hour: 22), "bar")
        XCTAssertEqual(roast.theme(kind: "MKPOICategoryCafe", hour: 10), "cafe")
        XCTAssertNil(roast.theme(kind: "MKPOICategoryRestaurant", hour: 1))
        XCTAssertEqual(
            Roast.shop("LE ZORBA", [
                Place.Shop(name: "Zorba Coiffure", kind: "", meters: 2),
                Place.Shop(name: "Le Zorba", kind: "MKPOICategoryNightlife", meters: 30),
            ])?.name, "Le Zorba", "le nom exact avant le plus proche")
        var night = Roast.Scene(merchant: "Le Zorba", cents: 2000, hour: 22)
        night.see(Place.Spot(lat: 0, lon: 0, r: 10, street: "12 bis Rue du Port"))
        night.total = 6000
        night.evening = 3
        night.eveningCents = 4500
        XCTAssertEqual(night.street, "Rue du Port")
        let told = (0..<60).compactMap { _ in
            roast.pick("bar", night, seen: []).map { Roast.fill($0, night) }
        }
        XCTAssertFalse(told.contains { $0.contains("{") })
        let own = told.filter {
            $0.contains("Le Zorba") || $0.contains("Rue du Port") || $0.contains("soir")
        }
        XCTAssertGreaterThan(own.count, 20, "la plupart parlent de l'endroit")
        print("VANNES ICI \(Set(own))")
        XCTAssertEqual(
            Roast.read(#"{"text":"{\"phrase\":\"Bien joué.\",\"muet\":false}"}"#), .line("Bien joué.", nil))
        XCTAssertEqual(
            Roast.read(#"{"text":"{\"phrase\":\"\",\"muet\":false,\"lieu\":1}"}"#), .line("", 1))
        let asked = try XCTUnwrap(
            Roast.question(
                Roast.Ask(ton: "cru", tier: "default"), Roast.Scene(merchant: "AM CARD", cents: 500),
                shop: nil, kind: "", city: "Lille", seen: [], around: shops))
        XCTAssertTrue(asked.contains("Zorbak") && asked.contains("Bakery"), asked)
        XCTAssertNil(Roast.shop("CARD LILLE", [
            Place.Shop(name: "Office de Lille", kind: "", meters: 2)
        ], city: "Lille"))
        XCTAssertEqual(Roast.read(#"{"text":"{\"phrase\":\"\",\"muet\":true}"}"#), .hush)
        XCTAssertEqual(Roast.read(#"{"code":"upstream"}"#), .nothing)
        XCTAssertEqual(Roast.merchant("SumUp *Jean Dupont"), "", "un nom de personne ne part pas")
        XCTAssertEqual(Roast.merchant("Le Comptoir"), "Le Comptoir")
    }

    func testPlace() async throws {
        // La page lit ces noms
        XCTAssertEqual(MKPointOfInterestCategory.bakery.rawValue, "MKPOICategoryBakery")
        XCTAssertEqual(MKPointOfInterestCategory.foodMarket.rawValue, "MKPOICategoryFoodMarket")
        let off = await Place.shared.here()
        XCTAssertNil(off, "éteint : aucune position")
        try await check("await nativeApp.tell('go', 'https://example.com/').then(() => false, () => true)")
        let allowed = await Place.shared.set(on: true, ask: false)
        defer { UserDefaults.standard.removeObject(forKey: "place") }
        try XCTSkipIf(allowed == "non", "position non accordée au simulateur")
        let found = await Place.shared.here()
        let spot = try XCTUnwrap(found)
        print("LIEU \(allowed) \(spot)")
        XCTAssertEqual(spot.lat, 50.6366, accuracy: 0.01)
    }

    func testFindShop() async throws {
        let zone = "lat: 50.6366, lon: 3.0635, meters: 12000"
        try await check("await nativeApp.tell('find', { name: '', \(zone) }).then(() => false, () => true)")
        let answer = try await js("return nativeApp.tell('find', { name: 'Zara', \(zone) }).catch(() => null)")
        guard let shops = (answer as? [String: Any])?["shops"] as? [[String: Any]] else {
            throw XCTSkip("Plans ne répond pas")
        }
        print("COMMERCES \(shops)")
        let shop = try XCTUnwrap(shops.first)
        XCTAssertFalse((shop["name"] as? String ?? "").isEmpty)
        XCTAssertEqual(try XCTUnwrap(shop["lat"] as? Double), 50.6366, accuracy: 0.3)
    }

    func testMapPicture() async throws {
        // Lille, dans la projection de la page
        let zone = "x: 0.508, y: 0.3375, w: 0.001, h: 0.001, width: 300, height: 300, dark: false"
        let wrong = zone.replacingOccurrences(of: "0.508", with: "7")
        try await check("await nativeApp.tell('map', { \(wrong) }).then(() => false, () => true)")
        let answer = try await js("return nativeApp.tell('map', { \(zone) }).catch(() => null)")
        guard let shot = answer as? [String: Any] else { throw XCTSkip("Plans ne répond pas") }
        let data = try XCTUnwrap(Data(base64Encoded: shot["image"] as? String ?? ""))
        XCTAssertEqual(UIImage(data: data)?.size.width, 300 * UIScreen.main.scale)
        XCTAssertEqual(try XCTUnwrap(shot["x"] as? Double), 0.508, accuracy: 0.0005)
        XCTAssertEqual(try XCTUnwrap(shot["w"] as? Double), 0.001, accuracy: 0.0005)
    }

    func testMenuShortcutsAndRefusals() async throws {
        _ = try await js(
            "window.pick = nativeApp.tell('menu', { title: 'Choix', items: [{ id: 'x', title: 'X' }] }); return true")
        try await wait("menu") { page.presentedViewController is UIAlertController }
        page.dismiss(animated: false)
        try await wait("raccourcis") { UIApplication.shared.shortcutItems?.count == 3 }
        try await check("await nativeApp.tell('teleporter', {}).then(() => false, () => true)")
        try await check("await nativeApp.tell('bar', { items: 'faux' }).then(() => false, () => true)")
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

    func testEveryBankFormatCanBeSharedToTheApp() throws {
        let documents = Bundle.main.object(forInfoDictionaryKey: "CFBundleDocumentTypes")
            as? [[String: Any]]
        let accepted = try XCTUnwrap(documents?.first?["LSItemContentTypes"] as? [String])
        for name in ["csv", "tsv", "zip", "ofx", "qfx", "qif", "xlsx", "xls"] {
            let type = try XCTUnwrap(UTType(filenameExtension: name))
            XCTAssertTrue(accepted.contains(type.identifier), "\(name) : \(type.identifier)")
        }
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
        page.loadPage()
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
        page.loadPage()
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
            page.loadPage()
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
        page.loadPage()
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
            page.vault.confirm = { await Owner.confirm("Essai") }
            page.vault.unlink()
            page.loadPage()
        }
        let address = "https://coffre.test"
        let insecure = await page.vault.link(address: "http://coffre.test", code: "c", key: "")
        XCTAssertNotNil(insecure, "une adresse sans https est refusée")
        let first = await page.vault.link(address: address, code: "c", key: "")
        XCTAssertNil(first)
        let key = try XCTUnwrap(page.vault.key)
        XCTAssertEqual(key.count, 64)
        page.loadPage()
        try await wait("coffre relié") {
            try await js("return !!(window.claude && await claude.use('db'))") as? Bool == true
        }
        try await usable()
        try await check("await claude.use('sample') === null")

        let mine = "const c = (await claude.use('db')).collection('data/users/moi');"
        let read = try await js(
            """
            \(mine)
            await c.get();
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

        page.vault.confirm = { false }
        let hidden = try await js("return nativeVault.key().catch(e => e.message)") as? String
        XCTAssertEqual(hidden, "refusé", "la clé ne se montre pas sans l'accord du propriétaire")
        page.vault.confirm = { true }
        try await check("await nativeVault.key() === '\(key)'")
        try await check("await nativeVault.invite() === 'abcd'")
        try await check("(await nativeVault.devices())[0].me")

        server.rev += 1
        let late = try await js(
            "\(mine) try { await c.doc('tx').set({ x: 'z' }) } catch (e) { return e.message }")
        XCTAssertEqual(late as? String, "conflit", "un autre appareil a écrit entre-temps")
        _ = try await js("\(mine) await c.get()")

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

    // MARK: Mises à jour

    private let folder = FileManager.default.temporaryDirectory
        .appendingPathComponent("ota-essai", isDirectory: true)

    /// Un vrai jeu d'essai : même chemin que l'app, avec une clé faite ici.
    private func makeUpdates(
        online: OnlineUpdates, embedded: Int = 5, edit: (String) -> String = { $0 }
    ) throws -> Updates {
        let memory = try XCTUnwrap(UserDefaults(suiteName: "ota-essai"))
        let mine = Updates.Setup.app
        let updates = Updates(
            Updates.Setup(
                channel: "essai", address: "https://ota.test/", native: 1,
                key: online.key.publicKey.pemRepresentation,
                embedded: Updates.Page(
                    html: edit(mine.embedded.html), bridge: mine.embedded.bridge, version: "1.0.0",
                    build: embedded, updated: false)),
            folder: folder, memory: memory)
        updates.send = online.answer
        return updates
    }

    private func forgetUpdates() {
        try? FileManager.default.removeItem(at: folder)
        UserDefaults.standard.removePersistentDomain(forName: "ota-essai")
    }

    func testOnlyTakesSignedNewerUpdates() async throws {
        forgetUpdates()
        defer { forgetUpdates() }
        let online = OnlineUpdates()
        let updates = try makeUpdates(online: online)

        var error = await updates.check(now: true)
        XCTAssertNil(error, "rien en ligne n'est pas une erreur")

        try online.publish(build: 6, html: "<head>six", by: P256.Signing.PrivateKey())
        error = await updates.check(now: true)
        XCTAssertNotNil(error, "signée par une autre clé")
        try online.publish(build: 6, html: "<head>six", channel: "public")
        error = await updates.check(now: true)
        XCTAssertNotNil(error, "faite pour une autre app")
        try online.publish(build: 6, html: "<head>six")
        online.files["essai-6.html"] = Data("<head>autre".utf8)
        error = await updates.check(now: true)
        XCTAssertNotNil(error, "page remplacée")
        try online.publish(build: 5, html: "<head>cinq")
        error = await updates.check(now: true)
        XCTAssertNil(error)
        XCTAssertFalse(updates.isPending, "pas plus récente")
        try online.publish(build: 6, html: "<head>six", native: 2)
        _ = await updates.check(now: true)
        XCTAssertTrue(updates.needsIPA)
        XCTAssertFalse(updates.isPending, "demande un Swift plus récent")
        XCTAssertEqual(updates.next().build, 5)

        try online.publish(build: 6, html: "<head>six")
        error = await updates.check(now: true)
        XCTAssertNil(error)
        XCTAssertTrue(updates.isPending)
        XCTAssertEqual(updates.next().html, "<head>six")
        updates.prove()
        try online.publish(build: 7, html: "<head>sept")
        _ = await updates.check(now: true)

        // Relancée : la page 7 attend, puis est abandonnée si elle ne marche jamais.
        let relaunched = try makeUpdates(online: online)
        for _ in 0..<5 { XCTAssertEqual(relaunched.next().build, 7) }
        XCTAssertEqual(relaunched.next().build, 5)
        _ = await relaunched.check(now: true)
        XCTAssertFalse(relaunched.isPending, "abandonnée pour de bon")

        // Un IPA plus récent passe devant, et un fichier modifié sur l'iPhone est ignoré.
        try online.publish(build: 8, html: "<head>huit")
        _ = await relaunched.check(now: true)
        XCTAssertEqual(try makeUpdates(online: online, embedded: 9).next().build, 9)
        _ = await relaunched.check(now: true)
        XCTAssertEqual(relaunched.next().build, 8)
        try Data("<head>pirate".utf8).write(to: folder.appendingPathComponent("8.html"))
        XCTAssertEqual(relaunched.next().build, 5)
    }

    func testUpdatedPageRunsAndKeepsTheData() async throws {
        forgetUpdates()
        let real = page.updates
        defer {
            page.updates = real
            page.loadPage()
            forgetUpdates()
        }
        let online = OnlineUpdates()
        page.updates = try makeUpdates(online: online)
        page.loadPage()
        try await usable()
        _ = try await js("localStorage.setItem('essai', 'gardé')")

        let html = Updates.Setup.app.embedded.html
            .replacingOccurrences(of: "<title>Budget perso", with: "<title>Budget neuf")
        try online.publish(build: 6, html: html)
        try await check("(await nativeApp.check(true)).pending")
        // Sans attendre : la page qui répondrait disparaît avec le redémarrage.
        _ = try await js("setTimeout(() => nativeApp.restart(), 0)")
        try await wait("nouvelle page") {
            try await js("return document.title === 'Budget neuf'") as? Bool == true
        }
        try await usable()
        try await check("localStorage.getItem('essai') === 'gardé'")
        try await check("nativeApp.build === '6' && nativeApp.updated")
        try await wait("page retenue") { !page.updates.isUnproven }

        // Une page qui n'affiche rien rend la main toute seule, même si l'ancienne dit encore
        // « prête » pendant que la nouvelle se charge.
        _ = try await js(
            "setInterval(() => webkit.messageHandlers.app.postMessage({ action: 'ready' }), 1); return 1")
        try online.publish(build: 7, html: "<html><head><title>vide</title></head></html>")
        _ = await page.updates.check(now: true)
        page.loadPage()
        XCTAssertEqual(page.updates.running.build, 7)
        try await Task.sleep(nanoseconds: 18_000_000_000)
        try await wait("retour à la page de l'IPA") { page.updates.running.build == 5 }
        try await usable()
        try await check("localStorage.getItem('essai') === 'gardé'")
        _ = try await js("localStorage.removeItem('essai')")
    }
}

private final class OnlineUpdates {
    let key = P256.Signing.PrivateKey()
    var files: [String: Data] = [:]

    func publish(
        build: Int, html: String, channel: String = "essai", native: Int = 1,
        by other: P256.Signing.PrivateKey? = nil
    ) throws {
        let page = Data(html.utf8)
        let manifest = String(
            decoding: try JSONEncoder().encode(
                Updates.Manifest(
                    channel: channel, build: build, version: "1.0.\(build)", native: native,
                    sha256: Identity.hex(Data(SHA256.hash(data: page))),
                    bridge: Updates.Setup.app.embedded.bridge)),
            as: UTF8.self)
        let signature = try (other ?? key).signature(for: Data(manifest.utf8))
        files["essai.json"] = try JSONEncoder().encode([
            "manifest": manifest,
            "signature": signature.derRepresentation.base64EncodedString(),
        ])
        files["essai-\(build).html"] = page
    }

    func answer(_ request: URLRequest) async throws -> (Data, URLResponse) {
        let file = files[request.url!.lastPathComponent]
        let response = HTTPURLResponse(
            url: request.url!, statusCode: file == nil ? 404 : 200, httpVersion: nil,
            headerFields: nil)!
        return (file ?? Data(), response)
    }
}

private final class FakeVault {
    var docs: [String: String] = [:]
    var received = ""
    var rev = 0

    func answer(_ request: URLRequest) async throws -> (Data, URLResponse) {
        let body = request.httpBody ?? Data()
        received += String(decoding: body, as: UTF8.self)
        struct Input: Decodable { var id, data: String?; var rev: Int? }
        let input = try JSONDecoder().decode(Input.self, from: body)
        let id = input.id ?? ""
        let writes = ["/put", "/delete"].contains(request.url!.path)
        let status = writes && input.rev != rev ? 409 : 200
        if writes, status == 200 { rev += 1 }
        var reply: [String: Any] = ["ok": true]
        switch request.url!.path {
        case "/health": reply["name"] = "coffre"
        case "/pair", "/unpair": break
        case "/invite": reply["invite"] = "abcd"
        case "/devices":
            reply["devices"] = [["id": "f", "name": "iPhone", "since": 1, "at": 2, "me": true]]
        case _ where status != 200: break
        case "/check": reply["coffre"] = 1
        case "/list": reply["docs"] = docs.map { ["id": $0.key, "data": $0.value] }
        case "/get": reply["doc"] = docs[id].map { ["id": id, "data": $0] as Any } ?? NSNull()
        case "/put": docs[id] = input.data
        default: docs[id] = nil
        }
        let response = HTTPURLResponse(
            url: request.url!, statusCode: status, httpVersion: nil, headerFields: nil)!
        reply["rev"] = rev
        return (try JSONSerialization.data(withJSONObject: reply), response)
    }
}
