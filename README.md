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

La source montre aussi une app d'essai par pull request ouverte, « Budget PR 12 » : sa dernière compilation, installée à côté de la vraie, avec ses propres données. Elle quitte la source quand la pull request se ferme ; sur l'iPhone, c'est à toi de la supprimer. Celles venues d'un fork n'y sont jamais.

Les mises à jour gardent tes données, supprimer l'app les efface. Fais une sauvegarde avant de passer d'AltStore à KSign : iOS peut y voir deux apps différentes.

Pour importer, partage ton relevé depuis l'app de ta banque ou Fichiers et choisis Budget perso.

## Lancer

Il faut Node 20 ou plus, aucune dépendance à installer.

```
npm run build
```

Puis ouvrir `dist/index.html`. Tout reste dans le navigateur.

L'app est faite pour tourner comme artefact sur claude.ai. En dehors, la synchro entre appareils est désactivée. Claude et la recherche internet aussi, sauf dans l'app iPhone reliée à un relais. Le reste marche.

## Claude sur iPhone

Facultatif. Sans relais, l'app iPhone n'envoie rien. Avec, elle envoie à Claude ce qu'annonce la carte « Claude » des réglages (libellés masqués, montants, dates) et les photos de ticket à lire, en passant par un petit serveur à toi, qui garde la clé API et n'enregistre que la dépense du mois, le nombre de demandes du jour et la clé publique de tes iPhone.

Le serveur est dans `server/` (Dockerfile, port 3000, volume sur `/data`, HTTPS obligatoire). Variables :

- `ANTHROPIC_API_KEY` : la clé, créée sur platform.claude.com. Elle ne va ni dans l'app ni dans le repo.
- `ACCESS_CODE` : au moins 32 caractères au hasard. Il ne sert qu'à inscrire un iPhone. Le changer désinscrit tous les appareils.
- `MONTHLY_BUDGET_USD` : plafond par mois, 5 par défaut. Au-delà, le relais refuse. Une réponse déjà en route peut le dépasser un peu.
- `SEARCH_URL` : adresse interne d'un SearXNG avec le format JSON activé, pour trouver le vrai nom d'un commerçant. Vide, pas de recherche internet. Google, Bing et DuckDuckGo ne voient que des libellés nettoyés, sans numéro ni nom de personne.

Dans l'app : Plus, Réglages, « Connecter Claude », puis l'adresse et le code.

Le relais ne croit rien de ce que dit l'app, puisque son code est public :

- Chaque requête est signée par une clé créée dans l'iPhone, dans son enclave sécurisée. Sans inscription, avec une requête copiée ou modifiée, la réponse est 401, avant même de lire l'envoi.
- On ne peut pas lui parler librement. Il connaît une liste fermée de tâches (classer, trouver un nom, lire un ticket…) dans `server/tasks.mjs`. Les consignes, les outils et la forme de la réponse sont sur le serveur ; l'app n'envoie que des données, vérifiées et bornées.
- Un libellé, un nom, une note ou une page web qui contient un ordre reste une donnée. Même si Claude s'y laissait prendre, sa réponse est revérifiée : des catégories de la liste, des textes courts sans lien, des adresses vraiment trouvées.
- 30 demandes par minute, 500 par jour, et le plafond du mois.

Ce que ça ne fait pas : prouver que c'est l'app officielle. Apple ne le permet qu'aux apps signées avec un compte développeur payant. Qui a le code d'accès peut inscrire un autre programme ; il n'aurait droit qu'aux mêmes tâches, dans les mêmes limites.

## Copie chiffrée sur ton serveur

Facultatif. Sans coffre, tout reste dans l'iPhone. Avec, l'app garde une copie sur ton serveur et la partage entre tes appareils. Le coffre est dans `vault/` : une base SQLite, aucune dépendance, à installer à part du relais (Dockerfile, port 3000, volume sur `/data`, HTTPS obligatoire). Une seule variable : `ACCESS_CODE`, au moins 32 caractères au hasard.

Dans l'app : Plus, Réglages, « Copie chiffrée sur ton serveur… », puis l'adresse et le code. L'app crée une clé et l'affiche : note-la hors de l'iPhone. Sur un autre appareil, colle cette clé.

Lire ce code n'aide pas à lire les données. Ce que chacun a :

- Le serveur ne reçoit que des blocs chiffrés (AES-256-GCM) avec une clé au hasard qui reste dans le trousseau de l'iPhone. Il voit leur nombre, leur taille et l'heure des envois, pas leur nom ni leur contenu.
- Chaque requête est signée par l'iPhone, comme pour le relais ; un inconnu est refusé avant que son envoi soit lu. Avec `ACCESS_CODE`, on peut inscrire un appareil et effacer ou remplir le coffre, pas le lire. L'app refuse un bloc modifié, échangé, ou des réglages plus anciens que ceux déjà vus.
- Clé perdue et iPhone perdu : la copie est irrécupérable.

Le coffre garde les quatorze derniers jours d'écriture dans `/data/copies`, chiffrés eux aussi, sur le même disque. « Tout effacer » vide la base mais pas ces copies. Pour revenir à l'une d'elles : arrêter le coffre, la copier sur `/data/coffre.db`, redémarrer, puis dans l'app se déconnecter et se reconnecter avec la clé.

## Fichiers piégés

Un relevé est lu dans le téléphone, et refusé avec un message s'il n'est pas ce qu'il prétend : ZIP dont le contenu dépasse la taille annoncée, fichiers superposés, somme de contrôle fausse, programme ou image renommé en `.csv`, CSV démesuré. Une sauvegarde JSON est contrôlée champ par champ avant d'entrer. Dans l'app iPhone, la page n'a pas accès au réseau et n'exécute que les scripts présents à la compilation. Les essais sont dans `tests/hostile.test.js`.

## Le code

- `src/engine.js` : lecture des relevés, doublons, soldes, abonnements. Ne touche pas à la page.
- `src/app/` : les écrans, en JavaScript sans framework
- `src/styles/` : le CSS
- `build.mjs` : assemble le tout dans un seul fichier HTML
- `server/` : le relais facultatif entre l'app iPhone et Claude. Tests : `npm ci && npm test` dans ce dossier.
- `vault/` : le coffre facultatif pour la copie chiffrée. Tests : `npm test` dans ce dossier.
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
