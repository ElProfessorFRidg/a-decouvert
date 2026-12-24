import UIKit

/// Les fenêtres où l'on relie l'app à ses propres serveurs.
extension PageController {
    func askForRelay(error: String? = nil, address: String? = nil) {
        let alert = UIAlertController(
            title: "Connecter Claude", message: error, preferredStyle: .alert)
        addAddress(to: alert, address ?? relay.address)
        addSecret(to: alert, "Code d'accès")
        alert.addAction(UIAlertAction(title: "Annuler", style: .cancel))
        if relay.isLinked {
            alert.addAction(
                UIAlertAction(title: "Déconnecter", style: .destructive) { [weak self] _ in
                    self?.relay.unlink()
                    self?.load()
                })
        }
        alert.addAction(
            UIAlertAction(title: "Connecter", style: .default) { [weak self, weak alert] _ in
                let fields = alert?.textFields?.map { $0.text ?? "" } ?? ["", ""]
                Task { @MainActor in
                    guard let self else { return }
                    if let error = await self.relay.link(address: fields[0], code: fields[1]) {
                        self.askForRelay(error: error, address: fields[0])
                    } else {
                        self.load()
                    }
                }
            })
        present(alert, animated: true)
    }

    func showVault() {
        guard vault.isLinked else { return askForVault() }
        let alert = UIAlertController(
            title: "Copie sur ton serveur", message: vault.address, preferredStyle: .alert)
        alert.addAction(
            UIAlertAction(title: "Voir la clé", style: .default) { [weak self] _ in
                self?.showVaultKey()
            })
        alert.addAction(
            UIAlertAction(title: "Déconnecter", style: .destructive) { [weak self] _ in
                self?.vault.unlink()
                self?.load()
            })
        alert.addAction(UIAlertAction(title: "Fermer", style: .cancel))
        present(alert, animated: true)
    }

    private func askForVault(error: String? = nil, address: String? = nil) {
        let alert = UIAlertController(
            title: "Copie sur ton serveur", message: error, preferredStyle: .alert)
        addAddress(to: alert, address)
        addSecret(to: alert, "Code d'accès")
        addSecret(to: alert, "Clé (vide la première fois)")
        alert.addAction(UIAlertAction(title: "Annuler", style: .cancel))
        alert.addAction(
            UIAlertAction(title: "Connecter", style: .default) { [weak self, weak alert] _ in
                let fields = alert?.textFields?.map { $0.text ?? "" } ?? ["", "", ""]
                Task { @MainActor in
                    guard let self else { return }
                    if let error = await self.vault.link(
                        address: fields[0], code: fields[1], key: fields[2])
                    {
                        return self.askForVault(error: error, address: fields[0])
                    }
                    self.load()
                    if fields[2].isEmpty { self.showVaultKey() }
                }
            })
        present(alert, animated: true)
    }

    private func showVaultKey() {
        guard let key = vault.key else { return }
        let alert = UIAlertController(
            title: "Clé du coffre",
            message: "\(key)\n\nGarde-la hors de cet iPhone. Sans elle, la copie est illisible, "
                + "même pour toi.",
            preferredStyle: .alert)
        alert.addAction(
            UIAlertAction(title: "Copier", style: .default) { _ in
                // Pas vers les autres appareils, et effacée du presse-papiers après deux minutes.
                UIPasteboard.general.setItems(
                    [["public.utf8-plain-text": key]],
                    options: [.localOnly: true, .expirationDate: Date(timeIntervalSinceNow: 120)])
            })
        alert.addAction(UIAlertAction(title: "C'est noté", style: .cancel))
        present(alert, animated: true)
    }

    private func addAddress(to alert: UIAlertController, _ address: String?) {
        alert.addTextField {
            $0.placeholder = "https://…"
            $0.keyboardType = .URL
            $0.autocapitalizationType = .none
            $0.autocorrectionType = .no
            $0.text = address
        }
    }

    private func addSecret(to alert: UIAlertController, _ name: String) {
        alert.addTextField {
            $0.placeholder = name
            $0.isSecureTextEntry = true
        }
    }
}
