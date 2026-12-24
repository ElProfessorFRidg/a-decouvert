# Budget perso

Une app de budget pour téléphone. Tu importes ton relevé bancaire, elle trie tes dépenses et te chambre dessus.

![Accueil, opérations, analyse et jeu](docs/screens.png)

## Ce qu'elle fait

- Import CSV ou ZIP, sans doublon même si les périodes se chevauchent
- Contrôle au centime avec le solde de chaque jour quand la banque le donne
- Remboursements liés aux achats, abonnements détectés, budgets, espèces, voyages
- « Devine tes dépenses », un jeu sur tes propres chiffres
- Un bilan animé par année
- Chiffrement AES-256 sur l'appareil quand un code est créé

Testée surtout avec des relevés BoursoBank. Les autres banques passent par la détection des colonnes.

## Installer sur iPhone

iOS 16 ou plus, avec AltStore ou KSign. L'app n'est pas signée : c'est l'un des deux qui s'en charge.

Adresse de la source :

```
https://raw.githubusercontent.com/ElProfessorFRidg/a-decouvert/main/altstore.json
```

- AltStore : ouvrir `altstore://source?url=https://raw.githubusercontent.com/ElProfessorFRidg/a-decouvert/main/altstore.json` dans Safari, ou coller l'adresse dans Sources, bouton +
- KSign : coller l'adresse dans les sources, ou importer l'IPA de la [dernière release](https://github.com/ElProfessorFRidg/a-decouvert/releases/latest)

Les mises à jour gardent tes données, supprimer l'app les efface. Fais une sauvegarde avant de passer d'AltStore à KSign : iOS peut y voir deux apps différentes.

Pour importer, partage ton relevé depuis l'app de ta banque ou Fichiers et choisis Budget perso.

## Lancer

Il faut Node 20 ou plus, aucune dépendance à installer.

```
npm run build
```

Puis ouvrir `dist/index.html`. Tout reste dans le navigateur.

L'app est faite pour tourner comme artefact sur claude.ai. En dehors, le classement par Claude, la recherche internet et la synchro entre appareils sont désactivés, le reste marche.

## Le code

- `src/engine.js` : lecture des relevés, doublons, soldes, abonnements. Ne touche pas à la page.
- `src/app/` : les écrans, en JavaScript sans framework
- `src/styles/` : le CSS
- `build.mjs` : assemble le tout dans un seul fichier HTML
- `ios/` : l'app iPhone, une vue web autour de ce fichier. Compilée et testée par GitHub Actions, aucun Mac nécessaire.

Les fichiers de `src/app` ne sont pas des modules : ils partagent la même portée et sont mis bout à bout dans l'ordre donné par `build.mjs`.

## Tests

```
npm test
```

Les tests navigateur demandent Python :

```
pip install playwright && playwright install chromium
npm run test:e2e
```

L'app iPhone se teste sur un Mac avec `npm run build && ios/test.sh`. Pour publier une version, changer `version` dans `package.json` puis pousser un tag annoté `v1.2.3` : son message devient les notes de version. Un tag `v1.2.3-beta.1` fait une pré-release, sans toucher à la source AltStore.

Toutes les données de test sont inventées.

## Licences tierces

Icônes [Lucide](https://lucide.dev) (ISC), polices Inter, Mona Sans et Archivo (OFL). Textes dans `licenses/`.
