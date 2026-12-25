import XCTest

/// Parcours lancés un par un par `ios/test.sh`, qui remplace l'app entre deux.
final class JourneyTests: XCTestCase {
    private let app = XCUIApplication(bundleIdentifier: "com.elprofessorfridg.budgetperso")
    private var web: XCUIElement { app.webViews.firstMatch }

    override func setUp() {
        continueAfterFailure = false
    }

    override func record(_ issue: XCTIssue) {
        capture("echec_\(name.filter(\.isNumber))")
        print(app.debugDescription)
        super.record(issue)
    }

    // MARK: Parcours

    func test1ImportFromFilesSurvivesRelaunch() {
        // Le sélecteur d'Apple reste parfois ouvert sans plus répondre, même après un redémarrage :
        // le relevé passe alors par la feuille de partage, et le journal le dit.
        var picked = false
        for _ in 0..<2 where !picked {
            app.launch()
            tap(button("Importer"), opens: button("Choisir des fichiers"))
            tap(button("Choisir des fichiers"))
            picked = pickFile("riche")
            if !picked { app.terminate() }
        }
        if !picked {
            print("SÉLECTEUR FIGÉ : import par la feuille de partage")
            app.launch()
            share("riche")
        }
        tap(button("Importer 1132"))
        closeSheets()
        app.terminate()

        app.launch()
        capture("relance")
        closeSheets()
        capture("accueil")
        XCTAssert(balance.waitForExistence(timeout: 20), "la page ne s'ouvre pas")
        XCTAssertFalse(text("Exemple, rien").exists, "les données ont disparu")
        let place = balance.frame
        web.pinch(withScale: 3, velocity: 2)
        sleep(1)
        XCTAssertEqual(balance.frame, place, "la page a zoomé")
        openOperations()
        capture("operations")
        tap(tab("Toi"))
        tap(app.buttons.matching(NSPredicate(format: "label CONTAINS 'Devine tes'")).firstMatch)
        let quiz = app.descendants(matching: .any)
            .matching(NSPredicate(format: "label CONTAINS 'Devine tes dépenses, web dialog'")).firstMatch
        XCTAssert(quiz.waitForExistence(timeout: 10), app.debugDescription)
        sleep(2)
        capture("devine")
    }

    func test2CreateCode() {
        app.launch()
        closeSheets()
        // Sur l'exemple, l'app n'a rien à protéger et ne demande jamais le code.
        XCTAssertFalse(text("Exemple, rien").exists, "aucun relevé importé")
        tap(tab("Toi"))
        tap(app.links.matching(NSPredicate(format: "label BEGINSWITH 'Réglages'")).firstMatch)
        tap(app.links.matching(NSPredicate(format: "label BEGINSWITH 'Chiffrement'")).firstMatch)
        let enable = button("Activer")
        for _ in 0..<12 where !enable.isHittable { app.swipeUp() }
        tap(enable)
        type("246810")
        tap(button("Suivant"))
        XCTAssert(text("Confirme ton code").waitForExistence(timeout: 10))
        doNotRemember()
        type("246810")
        XCTAssert(text("Données chiffrées").waitForExistence(timeout: 20))
        sleep(1)
    }

    func test3CodeStillOpensTheData() {
        app.launch()
        XCTAssert(text("Entre ton code").waitForExistence(timeout: 20))
        XCTAssertFalse(balance.exists, "des montants se lisent sans le code")
        doNotRemember()
        capture("verrou")
        type("111111")
        XCTAssert(text("Code incorrect").waitForExistence(timeout: 15))
        sleep(1)
        type("246810")
        closeSheets()
        openOperations()
    }

    func test4ShareFromFiles() {
        share("mini")
        if text("Entre ton code").waitForExistence(timeout: 10) {
            doNotRemember()
            type("246810")
        }
        XCTAssert(button("Importer 12 nouvelles").waitForExistence(timeout: 20), app.debugDescription)
    }

    // MARK: Gestes

    private func openOperations() {
        tap(tab("Relevé"))
        XCTAssert(text("1132").waitForExistence(timeout: 15), app.debugDescription)
    }

    private func type(_ code: String) {
        // Ailleurs dans la page, « Transferts 4 » contient aussi un bouton « 4 ».
        let pad = app.otherElements["Pavé numérique"]
        for digit in code { tap(pad.buttons[String(digit)]) }
    }

    /// Coché par défaut : sans ça, le code n'est plus demandé au lancement suivant.
    private func doNotRemember() {
        tap(app.switches.matching(NSPredicate(format: "label CONTAINS 'Se souvenir'")).firstMatch)
    }

    /// Ferme les feuilles qui s'ouvrent seules : rapport d'import, première configuration.
    private func closeSheets() {
        let close = app.buttons["Fermer"]
        var quiet = 0
        while quiet < 2 {
            if close.waitForExistence(timeout: 3), close.isHittable {
                close.tap()
                quiet = 0
                sleep(1)
            } else {
                quiet += 1
            }
        }
    }

    /// Partage un relevé depuis Fichiers jusqu'à l'app.
    private func share(_ name: String) {
        let files = XCUIApplication(bundleIdentifier: "com.apple.DocumentsApp")
        files.activate()
        let file = fileCell(name, in: files)
        let share = any(files.buttons, ["Partager", "Share", "Partager…", "Share…"])
        let target = files.descendants(matching: .any)
            .matching(NSPredicate(format: "label CONTAINS 'Budget perso'")).firstMatch
        // Sur un simulateur lent, l'appui long passe parfois pour un appui simple, qui ouvre le fichier,
        // et la feuille de partage d'Apple peut ne jamais s'ouvrir : on reprend alors tout le geste.
        for _ in 0..<3 {
            browseLocalFiles(in: files)
            XCTAssert(file.waitForExistence(timeout: 15), files.debugDescription)
            file.press(forDuration: 2)
            if share.waitForExistence(timeout: 10) {
                share.tap()
                if target.waitForExistence(timeout: 40) { break }
                print("FEUILLE DE PARTAGE ABSENTE")
            }
            files.terminate()
            files.activate()
        }
        XCTAssert(target.waitForExistence(timeout: 10), files.debugDescription)
        capture("partager")
        target.tap()
        XCTAssert(app.wait(for: .runningForeground, timeout: 20))
    }

    private func pickFile(_ name: String) -> Bool {
        let file = fileCell(name, in: app)
        if !file.waitForExistence(timeout: 10) { browseLocalFiles(in: app) }
        XCTAssert(file.waitForExistence(timeout: 15), app.debugDescription)
        file.tap()
        let open = any(app.buttons, ["Ouvrir", "Open"])
        XCTAssert(open.waitForExistence(timeout: 15), app.debugDescription)
        // Le sélecteur ignore parfois l'appui sur le bouton : le suivant vise sa place à l'écran.
        // Il met aussi du temps à se fermer, et chercher un bouton disparu ferait échouer l'essai.
        for attempt in 0..<2 {
            if attempt == 0 {
                open.tap()
            } else {
                open.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
            }
            if open.waitForNonExistence(timeout: 12) { return true }
        }
        return false
    }

    private func browseLocalFiles(in host: XCUIApplication) {
        let browse = any(host.buttons, ["Explorer", "Parcourir", "Browse"])
        if browse.waitForExistence(timeout: 10) { browse.tap() }
        let local = host.descendants(matching: .any).matching(
            NSPredicate(format: "label IN {'Sur mon iPhone', 'On My iPhone'}")).firstMatch
        if local.waitForExistence(timeout: 8), local.isHittable { local.tap() }
    }

    private func fileCell(_ name: String, in host: XCUIApplication) -> XCUIElement {
        host.cells.matching(NSPredicate(format: "label BEGINSWITH %@ OR identifier BEGINSWITH %@", name, name))
            .firstMatch
    }

    private func any(_ query: XCUIElementQuery, _ labels: [String]) -> XCUIElement {
        query.matching(NSPredicate(format: "label IN %@", labels)).firstMatch
    }

    private func button(_ label: String) -> XCUIElement { starting(app.buttons, label) }
    private func tab(_ label: String) -> XCUIElement { starting(app.tabBars.buttons, label) }

    private func starting(_ query: XCUIElementQuery, _ label: String) -> XCUIElement {
        query.matching(NSPredicate(format: "label BEGINSWITH %@", label)).firstMatch
    }

    /// En haut du mois : « Solde 215 € », ou « Mon solde » tant qu'il n'est pas connu.
    private var balance: XCUIElement {
        app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Solde' OR label BEGINSWITH 'Mon solde'"))
            .firstMatch
    }

    private func text(_ part: String) -> XCUIElement {
        app.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", part)).firstMatch
    }

    private func tap(_ element: XCUIElement, line: UInt = #line) {
        // Le premier accès au contenu web est très lent sur un simulateur froid.
        XCTAssert(
            element.waitForExistence(timeout: 45), "introuvable : \(element)\n\(app.debugDescription)",
            line: line)
        element.tap()
    }

    /// Juste après l'ouverture, la page s'affiche avant de répondre aux appuis.
    private func tap(_ element: XCUIElement, opens next: XCUIElement) {
        for _ in 0..<4 {
            tap(element)
            if next.waitForExistence(timeout: 8) { return }
        }
    }

    private func capture(_ name: String) {
        let shot = XCUIScreen.main.screenshot()
        let folder = ProcessInfo.processInfo.environment["CAPTURES"] ?? NSTemporaryDirectory()
        try? shot.pngRepresentation.write(to: URL(fileURLWithPath: "\(folder)/\(name).png"))
    }
}
