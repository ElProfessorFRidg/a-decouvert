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
            tap(button("Importer un relevé"), opens: button("Choisir des fichiers"))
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
        XCTAssert(spent.waitForExistence(timeout: 20), "les données ont disparu")
        let place = spent.frame
        web.pinch(withScale: 3, velocity: 2)
        sleep(1)
        XCTAssertEqual(spent.frame, place, "la page a zoomé")
        openOperations()
        capture("operations")
        tap(tab("Plus"))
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
        tap(tab("Plus"))
        tap(button("Réglages"))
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
        XCTAssertFalse(spent.exists, "des montants se lisent sans le code")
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

    /// Le pouce part du milieu et dévie : iOS prenait ces gestes pour un défilement et les coupait.
    func test5SwipesFromTheMiddle() {
        app.launch()
        closeSheets()
        tap(tab("Accueil"))
        for drift in [0.0, 0.05, -0.05, 0.1, -0.1] {
            drag(from: 0.75, to: 0.2, drift: drift)
            on("Opérations", "vers la gauche, dérive \(drift)")
            drag(from: 0.3, to: 0.85, drift: drift)
            on("Accueil", "vers la droite, dérive \(drift)")
        }
        let next = button("Mois suivant")
        XCTAssertFalse(next.isEnabled)
        drag(from: 0.3, to: 0.85, drift: 0.06)
        XCTAssert(next.isEnabled, "le mois d'avant")
        drag(from: 0.75, to: 0.2, drift: 0.06)
        XCTAssertFalse(next.isEnabled, "le mois en cours")
        drag(from: 0.6, to: 0.4, drift: 0.02, velocity: .fast)
        on("Opérations", "coup de doigt court")

        // Doigt immobile : un geste coupé par iOS reviendrait en arrière au lieu d'aboutir.
        for (tabbed, from, to) in [("Accueil", 0.3, 0.75), ("Opérations", 0.75, 0.3)] {
            drag(from: from, to: to, drift: 0.03, hold: 4)
            on(tabbed, "doigt tenu quatre secondes")
        }

        tap(tab("Plus"))
        tap(button("Réglages"))
        let settings = app.links.matching(NSPredicate(format: "label BEGINSWITH 'Chiffrement'")).firstMatch
        XCTAssert(settings.waitForExistence(timeout: 10))
        sleep(1)
        drag(from: 0.3, to: 0.9, drift: 0.06)
        XCTAssertFalse(settings.isHittable, "revenu en arrière depuis le milieu")

        tap(tab("Accueil"))
        sleep(1)
        let month = button("Mois précédent")
        let before = month.frame.minY
        web.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.7)).press(
            forDuration: 0.05,
            thenDragTo: web.coordinate(withNormalizedOffset: CGVector(dx: 0.56, dy: 0.45)))
        sleep(1)
        XCTAssertLessThan(month.frame.minY, before - 40, "la page défile toujours")
        on("Accueil", "un défilement ne change pas d'écran")
    }

    // MARK: Gestes

    /// Garde le doigt posé un instant à la fin d'un geste lent : `ios/test.sh` photographie l'écran.
    private func drag(from: Double, to: Double, drift: Double, velocity: XCUIGestureVelocity = 420, hold: Double = 0.3) {
        let start = web.coordinate(withNormalizedOffset: CGVector(dx: from, dy: 0.55))
        let end = web.coordinate(withNormalizedOffset: CGVector(dx: to, dy: 0.55 + drift))
        start.press(
            forDuration: 0.02, thenDragTo: end, withVelocity: velocity,
            thenHoldForDuration: velocity == .fast ? 0 : hold)
        sleep(1)
    }

    private func on(_ name: String, _ why: String, line: UInt = #line) {
        XCTAssert(tab(name).isSelected, why, line: line)
    }

    private func openOperations() {
        tap(tab("Opérations"))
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
            // Présent ne veut pas dire touchable : l'écran d'avant le recouvre encore un instant
            let end = Date().addingTimeInterval(10)
            while !file.isHittable, Date() < end { usleep(200_000) }
            if file.isHittable { file.press(forDuration: 2) }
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

    /// Le gros chiffre de l'accueil est un bouton : son montant est dans son nom.
    private var spent: XCUIElement {
        app.buttons.matching(NSPredicate(format: "label CONTAINS 'voir le calcul'")).firstMatch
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
