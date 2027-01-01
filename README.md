# Budget perso

Une app de budget pour téléphone. Tu importes ton relevé bancaire, elle trie tes dépenses et te chambre dessus.

![Accueil, opérations, analyse et jeu](docs/screens.png)

## Ce qu'elle fait

- Import CSV, Excel, OFX, QIF ou ZIP, sans doublon même si les périodes se chevauchent ou si le même mois arrive dans deux formats
- Contrôle au centime avec le solde de chaque jour quand la banque le donne
- Remboursements liés aux achats, abonnements détectés, essais gratuits, paiements en plusieurs fois, budgets au choix (par mois, à la semaine, par jour, par sortie), comptes, espèces, voyages
- « Devine tes dépenses », un jeu sur tes propres chiffres
- Cartes à partager au format story, faites avec tes chiffres, montants et noms masquables
- Un bilan animé par année
- Paiements en direct : un paiement Apple Pay arrive dans l'app à la seconde, et la ligne du relevé le rejoint plus tard
- Chiffrement AES-256 sur l'appareil quand un code est créé

Une autre interface, « Billet », est au choix dans Réglages, Apparence. Mêmes données, avec en plus le compte prévu jour par jour, « Je peux ? », les heures de travail, les dettes et les sorties.

Testée surtout avec de vrais relevés BoursoBank. Pour les autres banques, les essais reprennent les colonnes publiées de leurs exports, avec des opérations inventées. Monabanq et le CSV de Hello bank! manquent : leurs colonnes ne sont publiées nulle part, l'app essaie de les reconnaître. Nickel et BforBank ne donnent que des PDF, que l'app ne lit pas.

## Installer sur iPhone

iOS 16 ou plus, avec AltStore ou KSign. L'app n'est pas signée : c'est l'un des deux qui s'en charge.

Adresse de la source :

```
https://raw.githubusercontent.com/ElProfessorFRidg/a-decouvert/main/altstore.json
```

- AltStore : ouvrir `altstore://source?url=https://raw.githubusercontent.com/ElProfessorFRidg/a-decouvert/main/altstore.json` dans Safari, ou coller l'adresse dans Sources, bouton +
- KSign : coller l'adresse dans les sources, ou importer l'IPA de la [dernière release](https://github.com/ElProfessorFRidg/a-decouvert/releases/latest)

La source montre aussi une app d'essai par pull request ouverte, « Budget PR 12 » : sa dernière compilation, installée à côté de la vraie, avec ses propres données. Elle quitte la source quand la pull request se ferme ; sur l'iPhone, c'est à toi de la supprimer. Celles venues d'un fork n'y sont jamais.

L'app se met aussi à jour sans réinstaller. À l'ouverture, elle regarde sur GitHub si une page plus récente existe, la télécharge et propose de redémarrer ; elle n'envoie rien. Seule une nouveauté qui touche au Swift demande un nouvel IPA.

Les mises à jour gardent tes données, supprimer l'app les efface. Fais une sauvegarde avant de passer d'AltStore à KSign : iOS peut y voir deux apps différentes.

Pour importer, partage ton relevé depuis l'app de ta banque ou Fichiers et choisis Budget perso.

## Paiements en direct

Facultatif, iOS 17 ou plus. Dans Réglages, iPhone, « Paiements en direct », l'app montre les étapes : une automatisation de l'app Raccourcis se déclenche à chaque paiement Apple Pay et passe le montant et le commerçant à l'action « Ajouter un paiement ». Le paiement ne sort pas du téléphone. L'app répond par une notification, même fermée : une vanne, ou ce qu'il te reste si « Vannes » est sur « Aucune ».

Ce qu'Apple impose : seulement les paiements sans contact en magasin, pas ceux sur internet, et le montant ou le nom manquent parfois. L'app demande alors de compléter, elle n'invente jamais une somme. À l'import, la ligne du relevé rejoint le paiement reçu : même montant, même jour d'achat. Un paiement que la banque ne montre jamais est signalé au bout de six jours.

« Lieu des paiements », éteint au départ, note où tu as payé. L'iPhone relève sa position au moment d'un paiement, jamais entre deux, et Plans donne l'adresse et les commerces autour : Apple reçoit donc l'endroit. L'app en tire la catégorie, un nom quand il manque ou ne dit rien (« AM CARD »), et les voyages. Si ton relais Claude est connecté, il reçoit alors la ville, le type du lieu et les noms des commerces autour, avec leur distance, et choisit le plus probable, sans jamais voir ta position ni l'adresse. Il faut autoriser la position sur « Toujours », puisque l'app est fermée quand tu paies.

La notification te chambre selon l'endroit, la rue, l'heure, la somme, le nombre de passages et les paiements de la soirée, au niveau réglé dans « Vannes ». Les phrases sont dans l'app et marchent sans réseau. Si ton relais Claude est connecté, il en écrit une sur mesure : il reçoit le nom et le type du commerce, la ville, la somme, le jour et l'heure. Rien sur la santé.

En haut de l'accueil, Claude peut aussi blaguer sur ce que tu viens de payer. Deux fois par jour au plus, il reçoit la date, l'heure et tes achats depuis hier soir : le type, la somme et l'heure, jamais le nom du commerce.

Siri et Raccourcis ont aussi « Noter une dépense », « Combien il me reste » et « Je peux me l'acheter ? ». Sur iOS 18, « Écrire » et « Je peux ? » vont dans le Centre de contrôle.

Pour répondre app fermée, le budget restant est gardé hors du chiffrement, comme pour les widgets. Avec les vannes, les noms des commerces que tu as rangés ou où tu reviens le sont aussi, avec leur type, jamais le nom d'une personne. Éteindre le réglage l'efface.

## Carte

« Carte » montre où part l'argent : un paiement reçu en direct est posé à l'endroit exact, une ligne du relevé là où l'iPhone t'a déjà vu payer chez ce commerce, sinon à la ville écrite dedans, en pointillé. Sur iPhone le fond vient de Plans : Apple reçoit la zone regardée, jamais les paiements. « Trouver les adresses », éteint au départ, demande à Plans l'adresse de chaque commerce du relevé : Apple reçoit alors son nom et la ville, jamais la somme ni la date. L'app le place seule quand il est unique dans la ville, sinon elle te fait choisir. Ailleurs, ou sans réseau, l'app dessine elle-même les pays et les villes, d'après [Natural Earth](https://www.naturalearthdata.com) et [GeoNames](https://www.geonames.org) (CC BY 4.0).

## Boulot et dettes

Ces écrans sont ceux de l'interface « Billet ».

Une heure posée vaut le prix net de l'heure, avec les majorations du dimanche, des jours fériés et de la nuit (21 h à 6 h) si tu les règles. L'app les additionne sur la période de paie et reconnaît le virement. Elle ne connaît ni les cotisations exactes ni les primes : si ta paie est normale malgré l'écart, « C'est normal » recale le prix de l'heure. Le passage du brut au net est une moyenne (78 %).

La photo d'un planning part au relais Claude si tu l'as connecté, avec le nom que tu choisis dessus. Rien n'est posé sans ton accord. Les dettes et les noms de tes proches restent sur l'appareil.

## Lancer

Il faut Node 20 ou plus, aucune dépendance à installer.

```
npm run build
```

Puis ouvrir `dist/index.html`. Tout reste dans le navigateur.

L'app est faite pour tourner comme artefact sur claude.ai. En dehors, la synchro entre appareils est désactivée. Claude et la recherche internet aussi, sauf dans l'app iPhone reliée à un relais. Le reste marche.

## Claude sur iPhone

Facultatif. Sans relais, l'app iPhone n'envoie rien. Avec, elle envoie à Claude ce qu'annonce la carte « Claude » des réglages (libellés masqués, montants, dates) et les photos de ticket à lire. Une question posée à Claude envoie la question, le résultat des calculs faits par l'app et le nom des commerçants, jamais le nom d'une personne. « Faire mon budget avec Claude » envoie ce que tu touches, ce que tu mets de côté et tes totaux par famille, sans aucune opération. Tout passe par un petit serveur à toi, qui garde la clé API et n'enregistre que la dépense du mois, le nombre de demandes du jour et la clé publique de tes iPhone. Une réponse reste une heure dans sa mémoire vive, jamais sur le disque : l'iPhone la reprend si la veille ou un redémarrage a coupé la connexion.

Le serveur est dans `server/` (Dockerfile, port 3000, volume sur `/data`, HTTPS obligatoire). Variables :

- `ANTHROPIC_API_KEY` : la clé, créée sur platform.claude.com. Elle ne va ni dans l'app ni dans le repo.
- `ACCESS_CODE` : au moins 32 caractères au hasard. Il ne sert qu'à inscrire un iPhone. Le changer désinscrit tous les appareils.
- `MONTHLY_BUDGET_USD` : plafond par mois, 5 par défaut. Au-delà, le relais refuse. Une réponse déjà en route peut le dépasser un peu.
- `SEARCH_URL` : adresse interne d'un SearXNG avec le format JSON activé, pour trouver le vrai nom d'un commerçant. Vide, pas de recherche internet. Google, Bing et DuckDuckGo ne voient que des libellés nettoyés, sans numéro ni nom de personne.

Dans l'app : Plus, Réglages, « Connecter Claude », puis l'adresse et le code. Un appareil ajouté par un code de liaison (voir plus bas) reçoit aussi Claude.

Le relais ne croit rien de ce que dit l'app, puisque son code est public :

- Chaque requête est signée par une clé créée dans l'iPhone, dans son enclave sécurisée. Sans inscription, avec une requête copiée ou modifiée, la réponse est 401, avant même de lire l'envoi.
- On ne peut pas lui parler librement. Il connaît une liste fermée de tâches (classer, trouver un nom, lire un ticket…) dans `server/tasks.mjs`. Les consignes, les outils et la forme de la réponse sont sur le serveur ; l'app n'envoie que des données, vérifiées et bornées.
- Un libellé, un nom, une note ou une page web qui contient un ordre reste une donnée. Même si Claude s'y laissait prendre, sa réponse est revérifiée : des catégories de la liste, des textes courts sans lien, des adresses vraiment trouvées.
- 30 demandes par minute, 500 par jour, et le plafond du mois.

Ce que ça ne fait pas : prouver que c'est l'app officielle. Apple ne le permet qu'aux apps signées avec un compte développeur payant. Qui a le code d'accès peut inscrire un autre programme ; il n'aurait droit qu'aux mêmes tâches, dans les mêmes limites.

## Synchro entre tes appareils

Facultatif. Sans coffre, tout reste dans l'iPhone. Avec, l'app garde une copie sur ton serveur et la partage entre tes appareils. Le coffre est dans `vault/` : une base SQLite, aucune dépendance, à installer à part du relais (Dockerfile, port 3000, volume sur `/data`, HTTPS obligatoire). Une seule variable : `ACCESS_CODE`, au moins 32 caractères au hasard.

Dans l'app : Plus, Réglages, Synchro, « Activer », « Premier appareil », puis l'adresse et le code. L'app crée une clé et l'affiche : note-la hors de l'iPhone. Pour un autre appareil, « Ajouter un appareil » copie un code de liaison à coller là-bas. Il contient la clé, sert une fois et expire en dix minutes.

L'app relit le coffre à l'ouverture, au retour et chaque minute. Si deux appareils écrivent en même temps, le coffre refuse le second, qui relit, fusionne et renvoie. Les réglages listent les appareils inscrits et permettent d'en retirer un ; il garde ce qu'il a déjà reçu, y compris la clé.

Lire ce code n'aide pas à lire les données. Ce que chacun a :

- Le serveur ne reçoit que des blocs chiffrés (AES-256-GCM) avec une clé au hasard qui reste dans le trousseau de l'iPhone. Il voit leur nombre, leur taille et l'heure des envois, pas leur nom ni leur contenu.
- Chaque requête est signée par l'iPhone, comme pour le relais ; un inconnu est refusé avant que son envoi soit lu. Avec `ACCESS_CODE`, on peut inscrire un appareil et effacer ou remplir le coffre, pas le lire. L'app refuse un bloc modifié, échangé, ou des réglages plus anciens que ceux déjà vus.
- Clé perdue et iPhone perdu : la copie est irrécupérable.

Le coffre garde les quatorze derniers jours d'écriture dans `/data/copies`, chiffrés eux aussi, sur le même disque. « Tout effacer » vide la base mais pas ces copies. Pour revenir à l'une d'elles : arrêter le coffre, la copier sur `/data/coffre.db`, redémarrer, puis dans l'app se déconnecter et se reconnecter avec la clé.

## Fichiers piégés

Un relevé est lu dans le téléphone, et refusé avec un message s'il n'est pas ce qu'il prétend : ZIP dont le contenu dépasse la taille annoncée, fichiers superposés, somme de contrôle fausse, programme ou image renommé en `.csv`, CSV démesuré. Une sauvegarde JSON est contrôlée champ par champ avant d'entrer. Dans l'app iPhone, la page n'a pas accès au réseau et n'exécute que les scripts présents à la compilation. Les essais sont dans `tests/hostile.test.js` et `tests/formats.test.js`, tous sur des relevés inventés.

## Le code

- `src/engine.js` : lecture des relevés, doublons, soldes, abonnements. Ne touche pas à la page.
- `src/app/` : les écrans, en JavaScript sans framework
- `src/styles/` : le CSS
- `build.mjs` : assemble le tout dans un seul fichier HTML
- `server/` : le relais facultatif entre l'app iPhone et Claude. Tests : `npm ci && npm test` dans ce dossier.
- `vault/` : le coffre facultatif pour la copie chiffrée. Tests : `npm test` dans ce dossier.
- `ota/` : le serveur qui signe et donne les mises à jour de l'app iPhone. Tests : `npm test` dans ce dossier.
- `src/app/iphone.js` : ce qui n'existe que dans l'app iPhone : connexions, synchro, mises à jour
- `src/app/iphone-native.js` : barre du bas, widgets, rappels et raccourcis de l'iPhone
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

L'app iPhone se teste sur un Mac avec `npm run build && ios/test.sh`. Pour publier une version, ajouter ses nouveautés en tête de `src/notes.json`, mettre la même `version` dans `package.json` puis pousser un tag annoté `v1.2.3` : son message devient les notes de version. Un tag `v1.2.3-beta.1` fait une pré-release, sans toucher à la source AltStore.

## Mises à jour sans IPA

| Modification | Livraison |
|---|---|
| Écrans, textes, calculs, style, `ios/Sources/bridge.js` | mise à jour, dès que `main` est testée |
| Onglets de la barre du bas, widgets, rappels, raccourcis de l'icône : `src/app/iphone-native.js` | mise à jour, dès que `main` est testée |
| Consignes et modèles de Claude, recherche | déploiement du relais |
| Swift, icône de l'app, autorisations iOS, nouveau genre d'élément de widget, `ios/ota.pem` | nouvel IPA |

GitHub Actions range la page sur la branche `ota`, un canal pour la version publique et un par pull request. Le serveur de `ota/` relit cette branche toutes les minutes, signe chaque page avec sa variable `OTA_SIGNING_KEY` et la donne aux iPhone. GitHub n'a aucun secret. Si ce serveur s'arrête, l'app garde sa page. L'app n'accepte qu'une page signée par la clé de `ios/ota.pem`, faite pour son canal et plus récente que la sienne. Si elle ne s'affiche pas en vingt secondes, ou n'arrive jamais jusqu'aux données en cinq ouvertures, l'app revient à celle de l'IPA.

La barre du bas, les widgets, les menus, les rappels et les raccourcis sont ceux d'iOS, mais l'app n'en contient aucun : `ios/Sources/Native.swift` et `ios/Widgets/` dessinent ce que la page leur décrit. Un widget est un arbre d'éléments (`column`, `row`, `text`, `chart`, `ring`, `path`…, liste dans `ios/Shared/Node.swift`), avec un dessin par format et par date. Un élément inconnu est ignoré. Ce qu'iOS impose : cinq onglets au plus, pas de HTML ni de code dans un widget, et ses chiffres ne changent que quand l'app a été ouverte. Seule exception, les compteurs : la page écrit « {reste} » dans un texte, et Swift baisse ce nombre à chaque paiement reçu en direct.

Les widgets sont éteints au départ : leurs montants sortent du chiffrement de l'app pour qu'iOS puisse les afficher. Les éteindre efface ce fichier. Ils demandent iOS 17 et un certificat qui autorise un groupe d'apps.

Qui peut pousser sur ce repo peut donc changer l'app installée, sans que tu aies à accepter un IPA. Protège ton compte GitHub en conséquence.

- Revenir en arrière : annuler le commit sur `main`, ce qui publie l'ancien code comme une nouveauté.
- Page qui a besoin d'un nouveau Swift : augmenter `OtaNative` dans `ios/project.yml`. Les anciens IPA la refusent et annoncent une version à installer.
- Changer de clé : `openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out cle.pem`, puis `openssl pkey -in cle.pem -pubout -out ios/ota.pem`, le contenu de `cle.pem` dans la variable du serveur, et un nouvel IPA.

Toutes les données de test sont inventées.

## Licences tierces

Icônes [Lucide](https://lucide.dev) (ISC), polices Inter, Mona Sans et Archivo (OFL). Textes dans `licenses/`.
