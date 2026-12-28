// Le gros des phrases du haut : courtes, sans relevé à lire, drôles pour quelqu'un qui n'a pas vu
// le compte. Les habitudes choisissent le sujet, elles ne sont pas récitées : un montant, une date
// et un nom de magasin devant chaque chute, et la capture ne fait plus rire personne.
// « ! » : trash, « # » : sans pitié. `tous` : dès qu'on dépense trop ; les autres, par habitude.
const PUNCH = {
  tous: `!Le vendeur a dit « bonjour », t'as répondu « par carte ».
!T'as négocié une fois. À la hausse.
!T'es pas victime de l'inflation. T'es l'inflation.
!T'es pas nul en maths. T'es nul en « non ».
!T'as pas besoin d'un budget. T'as besoin d'un adulte.
!Le Titanic avait un meilleur plan. Et un orchestre.
!Si tu restes couché demain, la France entre en récession.
!Tu ferais faillite au Monopoly en étant le banquier.
!Petit, tu jouais à la marchande. T'étais déjà le client.
!Ton argent, c'est ton ex : il est parti, il va mieux, et tu regardes encore.
!T'as pas un trou dans ton budget. T'as un budget autour d'un trou.
!Ta carte cligne des yeux en morse. Personne réagit.
!T'es le genre à laisser un pourboire à un distributeur.
!T'es le genre à surenchérir contre toi-même.
!Ton toi de 60 ans te cherche. Il est pas content, et il bosse encore.
!Ton avenir a appelé. En PCV.
!Tes fins de mois commencent le 9.
!Ton budget est une blague. La chute, c'est le 30.
!On a perdu la trace de ton argent. Dernière position connue : partout.
!« C'est cher ? » « Oui. » « Je prends. » Ta vie en trois répliques.
!T'es une subvention avec des jambes.
!T'es le client qu'on raconte aux stagiaires.
!Dans un escape game, tu payerais pour sortir.
!T'as pris la garantie cinq ans sur un truc que tu perdras mardi.
!T'ouvres cette app comme on ouvre un vocal de quatre minutes.
!Baisser la luminosité fait pas baisser les dépenses.
!Je suis une app, j'ai pas de sentiments. Et là, j'ai mal pour toi.
!On m'a demandé de t'aider. J'ai demandé combien c'était payé.
!Y'a un mot pour ce que tu fais avec ton argent. Il est dans le Code pénal.
!Ton argent fait dix mille pas par jour. Loin de toi.
!« L'argent, ça va, ça vient. » Chez toi, ça va.
!L'argent pousse pas sur les arbres. T'as quand même rasé la forêt.
!Excel a ouvert ton budget. Excel a refermé.
!T'as réussi à faire peur à un tableur.
!Ton budget prévisionnel : « on verra ».
!Ton plan B, c'est le plan A, mais les yeux fermés.
!T'as un budget « imprévus ». Tout est dedans.
!Dans ton budget, l'imprévu, c'est toi.
!Ta carte est tombée par terre. Elle a essayé de ramper.
!Un jour, tu riras de tout ça. Nous, on a commencé.
!On a demandé une réaction à ton épargne. Y'avait personne.
!Ton cerveau a lu « offre limitée ». Il s'est senti concerné.
!Deux achetés, le troisième offert. T'en voulais zéro.
!Un prix barré, et t'as les larmes aux yeux.
!« Ça se revend. » Rien s'est jamais revendu.
!T'as calculé le prix à l'usage. Usage : un.
!« J'en ai pour toute la vie. » T'en as repris un trois mois après.
!« C'est pour offrir. » C'est chez toi. Ouvert.
!T'as acheté un truc pour te remettre d'avoir acheté un truc.
!Tes dépenses se rangent en trois : utiles, inutiles, et « c'était sur le chemin ».
!T'es quelqu'un de simple : tu vois, tu payes.
!T'as pas une carte bleue, t'as une savonnette avec un code.
!Ton portefeuille est une porte battante.
!T'as pas les moyens, mais t'as les gestes.
!Ton argent, c'est le Wi-Fi du train : il était là y'a deux secondes.
!Ton appli de banque met du temps à charger. Elle cherche ses mots.
!T'as reçu une notif de ta banque. Elle commençait par « écoute… ».
!Ton téléphone demande ton visage avant d'ouvrir. C'est pour vérifier que t'as honte.
!T'as mis un code à six chiffres pour protéger du vide.
!T'as pas craqué. T'as cédé par ordre alphabétique.
!La résistance, tu connais. C'est un truc dans les grille-pain.
!« Je regarde juste. » Dernières paroles célèbres.
!T'as pas perdu ton argent. Lui, il sait très bien où il est.
!Ta banque a un groupe WhatsApp sur toi. T'es pas dedans.
!Ton conseiller regarde ton dossier quand il a un coup de mou. Ça l'aide à relativiser.
!Livret A. A comme « ah, y'a rien ».
!Ton compte courant porte bien son nom. Il a pas arrêté de courir.
!T'as une carte sans contact et une vie sans réflexion.
!Si ton compte était un film, tout le monde meurt au générique.
!T'es capable de te ruiner dans un magasin fermé.
!Quand t'entres dans un magasin, la musique change.
!Tu fais tes comptes comme on regarde un accident : entre les doigts.
!« Un petit plaisir. » Il passait pas dans l'ascenseur.
!T'as acheté un très beau carnet pour écrire « dépenser moins ».
!Ton relevé est tellement long qu'il a un entracte.
!« Retirez votre carte. » Le terminal essaie de te dire un truc.
!Le sans contact, c'est une invention formidable. De ton pire ennemi.
!On a montré ton budget à un CP. Il t'a proposé son aide.
!Ta carte a une vie sociale. Toi, tu l'accompagnes.
!Pendant que tu dors, ton argent travaille. Pour les autres.
!Ton plan d'épargne : retrouver de la monnaie dans un vieux jean.
!Y'a des gens qui comptent leurs sous. Toi, tu comptes sur un miracle.
!T'as regardé ton solde en plissant les yeux. Ça marche pas non plus.
!Ton épargne t'a laissé en vu. Depuis des années.
!Ton argent t'a bloqué partout. Même sur LinkedIn.
!T'as matché avec un budget. Il t'a ghosté au deuxième jour.
!« Paiement accepté. » Par la banque. Pas par nous.
!Ton cochon tirelire est mort de faim.
!T'es pas radin. C'est la seule qualité qu'on t'a trouvée.
!T'as bien fait d'ouvrir l'app. Maintenant ferme-la, ça devient gênant.
!Assieds-toi. Non, plus loin de ta carte.
!J'ai fait tes comptes. J'ai besoin d'eau et d'un avocat.
!J'ai lu ton relevé jusqu'au bout. Je veux une médaille.
!J'allais te féliciter. Et puis j'ai fait défiler.
!T'as demandé à te faire clasher. Ton premier choix rentable.
!La définition de « provisoire » : ton solde.
!T'as deux mots de vocabulaire devant une caisse : « allez » et « vas-y ».
!T'as demandé « c'est combien ? » juste pour faire la conversation.
!« Vous avez la carte du magasin ? » T'as la carte de tous les magasins.
!Un distributeur t'a déjà demandé si t'étais sûr.
!T'as réussi à payer un parking gratuit.
!Tu payerais l'entrée d'un supermarché.
!T'as acheté des boîtes pour ranger ce que t'achètes.
!Si tu faisais un virement à ton épargne, elle demanderait qui c'est.
!On devrait passer ton relevé dans les écoles. Pour la prévention.
!Ton relevé devrait commencer par « inspiré de faits réels ».
!Cherche pas qui a fait ça à ton compte. C'est ça, le twist.
!Un vendeur a ta photo dans son portefeuille. À côté de ses enfants.
!T'as l'œil du tigre et le solde de la gazelle.
!Ta carte a un doudou et une cellule psychologique.
!T'as fini le mois avant le mois.
!Ta vie financière est un tuto. Mais pour faire l'inverse.
!Ton argent t'a quitté pour une caisse enregistreuse. Elle, elle le garde.
!Ton compte a plus de rebondissements qu'une telenovela.
!T'as pas de problème d'argent. T'as un problème de sortie d'argent.
!Même les plantes en plastique vivent plus longtemps que ton solde.
!J'ai pas de mots pour toi. J'ai des bruits.
!T'as une tête à payer un essai gratuit.
!Chez toi, « non », c'est un « oui » qui prend de l'élan.
!T'es une fuite d'eau avec un prénom.
!T'as l'instinct d'un grand patron. Juste avant la garde à vue.
!T'es un adulte. Légalement. C'est tout ce qu'on a pu prouver.
!T'es la raison pour laquelle y'a marqué « ne pas avaler » sur les piles.
!T'es pas le couteau le plus aiguisé du tiroir. T'es la cuillère.
!T'es pas la lumière qui éclaire le plus. T'es juste celle qui consomme.
!T'as confondu « carte bleue » et « carte blanche ».
!T'as lu « solde » et t'as cru que c'était les soldes.
!Confie ta carte à quelqu'un de confiance. Un voleur, par exemple.
!Ferme les yeux et visualise ton argent. Voilà. C'est pareil les yeux ouverts.
!Si je te mettais une note, tu trouverais le moyen de la dépenser.
!T'as le flair d'un rhume.
!On dirait que t'as filé ta carte à une chèvre. La chèvre aurait gardé le ticket.
!Chaque fois que tu payes, un comptable se mord la main.
!Ton compte te vouvoie, maintenant. Il veut mettre de la distance.
!Ton argent part tellement vite qu'il a pris un PV.
!Arrête de dire « je vais me refaire ». T'es pas une façade.
!Tu dépenses avec le cœur. Ça se voit que c'est pas avec la tête.
!Ta gestion, c'est un film d'auteur : c'est long, c'est triste, et y'a pas de fin.
!Ton argent a sauté du train en marche. Il a préféré.
!T'as dégainé ta carte plus vite que ton ombre. Tu t'es tiré dans le pied.
!« Cher client. » Ils ont mis « cher » parce que « pigeon » faisait mauvais genre.
!Ton cerveau est en mode économie d'énergie. Ta carte, non.
!T'as eu une idée. Elle est morte de froid, toute seule là-dedans.
!Le bon sens t'a appelé. T'as raccroché pour payer un truc.
!T'as cherché « raisonnable » dans le dico, et tu l'as acheté relié cuir.
!Un gamin de trois ans lâche un jouet plus facilement que toi ta carte.
!Je te juge pas. Je prends des notes.
!Si t'étais un super-héros, ton pouvoir ce serait de faire disparaître une paie.
#J'ai cherché un truc intelligent dans ton relevé. J'ai trouvé la date.
#File ta carte à un chien. Il l'enterrera, et ce sera déjà mieux géré, bordel.
#Un village cherche son idiot. Signe particulier : paye en sans contact.
#T'es une imprimante : tu bouffes du fric, tu fais du bruit, et rien marche, bordel.
#Tu sais ce qui est gratuit ? Fermer ta gueule et ton portefeuille.
#Pose cette carte, respire, et demande-toi ce que ferait quelqu'un de moins con.
#T'as un QI de carte cadeau. Et elle, elle a encore un solde.
#Ton budget a laissé une lettre. C'est mal écrit, mais on lit bien « connard ».
#On reprend du début. Ça, c'est un euro. Dis-lui au revoir, champion.
#Je t'aurais bien traité de pigeon, mais eux, ils rentrent avec quelque chose.
#T'es pas un cas désespéré. Un cas désespéré, on essaie, bordel.
#« On vit qu'une fois. » Heureusement, bordel, regarde ce que t'en fais.
#T'es le boss final de la connerie. Et t'as pas sauvegardé, putain.
#Je retire ce que j'ai dit la dernière fois. T'es pire.
#Bravo, t'as enfin battu plus con que toi : toi, hier.
#Merci de ta visite. Ton fric aussi a fait que passer, connard.
#Sois fier. Enfin non. Sois discret, bordel.
#Même tes conneries ont fait des petits, bordel.
#T'as géré ton mois comme on gare une caravane, putain. À l'aveugle et dans un mur.
#Tu perdrais à pile ou face contre la pièce. Et tu la lui laisserais, bordel.
#T'as payé sans regarder le prix. C'est pas un truc de riche, c'est un truc de con.
#Fais l'inverse de ce que tu penses. Toujours. Ça peut que marcher, putain.
#T'es un danger public, mais uniquement pour toi. C'est con, mais c'est propre.
#Même ton ombre marche devant, putain. Elle veut pas qu'on vous voie ensemble.
#Le GPS de ton fric dit « faites demi-tour » depuis des mois, abruti.
#Tu coulerais un sous-marin en ouvrant la fenêtre, putain. Et t'aurais payé la fenêtre.
#« Ça va passer. » Oui, bordel. Sur toi. Et en marche arrière.
#Arrête de chercher le coupable. Il a tes doigts et ton code PIN, abruti.
#T'as la mémoire sélective et la carte universelle, enfoiré.
#« Je suis nul avec les chiffres. » Et avec les lettres aussi, abruti : y'a écrit STOP.
#Ta carte mérite mieux. Un tiroir, un chien, n'importe quoi, putain.
#T'es un puits sans fond, mais avec un avis sur tout, bordel.
#La vie est chère, putain. Surtout la tienne. Surtout à cause de toi.
#On m'a demandé un mot gentil sur toi. Je cherche encore, merde.
#Ton budget a l'espérance de vie d'une mouche, putain. Et elle, au moins, elle vole.
#Mets un antivol à ta carte, putain. Contre toi.
#T'as deux mains gauches et une carte sans contact. Quelle catastrophe, bordel.
#T'es con comme un virement instantané : rapide, gratuit et irréversible.
#Dans ta tête, y'a un mec qui dit « vas-y ». Vire-le, putain.
#Si on te clonait, ton clone te demanderait du fric. Et tu lui en filerais, abruti.
#Tes mauvais choix, tu les prends pas : tu les adoptes et tu leur payes des études, putain.
#Continue, surtout. Y'a des familles qui vivent de tes conneries.
#T'es pas un pigeon. T'es la place Saint-Marc au complet, bordel.
#Trouve quelqu'un de compétent et fais-toi adopter, putain.
#T'as la retenue d'une chasse d'eau cassée, putain.
#La sélection naturelle t'a loupé. Les commerçants, non.
#T'as merdé. Mais avec style. Non, je déconne, même pas avec style.
#Va te coucher, branleur. Un compte qui dort, c'est déjà un progrès.
#Ton argent sent la peur, putain.
#Fais pas cette tête. C'est moi qui ai dû tout lire, bordel.
#J'ai honte pour toi, et je tourne sur batterie, putain.
#Ta conscience a démissionné. Elle a même pas réclamé son solde, cette conne.
#J'ai cherché « bon choix » dans ton historique. Zéro résultat, enfoiré.
#Apprendre de ses erreurs, c'est bien. Toi, t'en fais une collection, bordel.`,
  paie: `!Ta paie arrive, fait la bise et repart.
!Ton patron te paye. Toi, tu fais suivre.
!Tu bosses un mois pour avoir l'air riche deux jours.
!Avis de recherche : une paie. Vue pour la dernière fois sur ton compte.
!Ta paie est pas tombée. Elle a rebondi.
!T'as reçu ta paie. Elle a demandé où étaient les sorties de secours.
!Ta paie dure moins longtemps que la réunion où on te l'a promise.
#T'es pas salarié, putain, t'es un intermédiaire. Le fric passe, toi tu restes.
#T'as vendu une semaine de ta vie contre un truc que t'as déjà paumé, abruti.
#Tu te lèves le matin pour rembourser le con que t'étais la veille, bordel.
#Ta paie a vu ta gueule et elle a pris le premier train, putain.`,
  alcool: `!T'as dit « c'est ma tournée » à une table de quatorze.
!Le barman connaît ton prénom, ton verre et ta version des faits.
!Happy hour : une heure. T'es resté cinq.
!T'as trinqué à l'amitié avec des gens rencontrés aux toilettes.
!Ton verre d'eau t'a attendu toute la nuit.
!T'as perdu ta veste, ton briquet et ton argent. Dans cet ordre.
!La pinte t'a paru raisonnable. C'était la cinquième.
!« Je bois un verre et je rentre. » T'es rentré. Le lendemain.
!T'as payé un cocktail avec un parapluie dedans. Il pleuvait pas.
!« Demain, j'arrête. » Demain a déjà réservé une table au bar.
!T'as fait un discours debout sur une chaise de bar. La chaise a porté plainte.
#Le patron t'appelle « mon ami ». T'es son crédit immobilier, putain.
#T'as payé des shots à des inconnus, putain. Ils se souviennent même pas de toi.
#T'es arrivé au bar comme un prince. T'es ressorti comme les poubelles, putain.
#T'as expliqué la bourse à tout le bar, bordel. Avec ton solde.`,
  gras: `!Ta cuisine te vouvoie.
!Tes casseroles croient que t'es mort.
!Le clown des burgers t'a mis dans son testament.
!T'as léché l'opercule de la sauce. On sait tous que t'as léché l'opercule.
!T'as mangé ton burger sur le parking, sans regarder personne.
!« Juste une petite frite. » T'es ressorti avec deux sacs.
!Ton four sert à ranger des trucs. Tu sais même plus quoi.
!Ton livre de cuisine, c'est un menu plastifié.
!Quand tu ouvres ton frigo, il croit que c'est un cambriolage.
#T'as confondu « faire à manger » et « faire la queue », abruti.
#Du pain, un steak, une poêle, bordel. C'est pas la Nasa.
#T'as fini les frites avant d'arriver chez toi, putain. T'habites à côté.
#« Bon appétit », dit la caissière. « Encore ce con », dit son regard.`,
  livraison: `!T'as demandé des couverts avec la livraison. Chez toi. Là où y'a tes couverts.
!T'as payé la livraison pour un resto qu'on voit de ta fenêtre.
!T'as commandé pour deux. T'étais seul. Y'avait pas de restes.
!Le livreur est la seule personne qui tient parole dans ta vie.
!T'as laissé une note au livreur : « sonner fort ». Il t'a entendu ronfler d'en bas.
!Ton livreur t'a présenté ses parents.
!Tu suis le petit scooter du livreur comme un chien regarde la porte.
!T'as trois kilos de riz dans le placard et tu commandes du riz.
!Un jour le livreur va s'asseoir et demander ce qu'on mange.
#Des pâtes. Tu t'es fait livrer des pâtes, putain. De l'eau et des pâtes.
#Cinq étoiles au livreur pour deux étages. T'es quoi, feignasse, un canapé ?
#T'as une supérette en bas de chez toi et tu te fais livrer un Coca, putain.`,
  resto: `!T'as demandé l'addition comme un PDG. Tu l'as lue comme un stagiaire.
!« On partage un dessert ? » T'as pas partagé.
!Le serveur a dit « excellent choix ». Il parlait de son pourboire.
!L'addition est arrivée pliée en deux. Toi aussi.
!« Fait maison. » Pas la tienne, en tout cas.
!T'as hoché la tête en goûtant le vin. D'habitude, t'es plutôt sirop.
#Un œuf mollet au prix de la poule, putain. Et il était même pas cuit.
#« C'est une cuisine de partage. » T'as eu une olive, bordel. Une.`,
  sapes: `!« C'est pour une occasion. » L'occasion, c'était moins 20 %.
!Ta machine à laver connaît trois t-shirts. T'en as quarante.
!T'as une veste pour quand il fait entre 14 et 16 degrés.
!T'as douze pulls noirs. « Mais celui-là, il est différent. »
!La cabine d'essayage t'a vu faire des poses. Elle dira rien.
!T'as gardé l'étiquette au cas où. Le cas où : jamais.
!Des baskets blanches. Elles ont tenu un trottoir.
#T'as payé un jean avec des trous, putain. Ils t'ont vendu des trous.
#T'as un style, bordel. On sait pas lequel, mais il a coûté cher.
#Un logo énorme sur ton t-shirt : tu payes, et c'est toi qui fais la pub, abruti.`,
  vtc: `!T'as attendu un VTC plus longtemps que le trajet à pied.
!Tu dis « mon chauffeur ». C'est jamais le même.
!T'as fait semblant de téléphoner pour pas parler au chauffeur.
!« Cinq minutes à pied. » T'as lu « à pied » et t'as pris un VTC.
#T'as payé ton VTC double pour trois gouttes. T'es en sucre, bordel ?
#Un VTC pour trois rues, bordel. Louis XVI aussi se faisait conduire. Ça s'est mal fini.
#Ton chauffeur gagne sa vie, toi tu perds la tienne à l'arrière, putain.`,
  abo: `!« Annulable à tout moment. » Le moment est jamais venu.
!Tes abonnements ont fait une réunion sans toi. Ils sont très contents.
!« Vous regardez toujours ? » Même ta télé s'inquiète.
!Ton essai gratuit va bientôt fêter son anniversaire.
!T'as toutes les plateformes, et tu regardes toujours la même série.
!Tu payes du stockage pour des captures d'écran que t'ouvriras jamais.
#« Tu nous manques. » T'es encore abonné, putain. Ils veulent juste te voir.
#T'es abonné à des trucs que t'aimes pas, bordel. Même ton ex avait résilié.`,
  cafe: `!T'as commandé un truc en italien. C'était un café.
!Sur ton gobelet, y'a marqué « Jérémie ». T'es pas Jérémie.
!T'as pris du lait d'avoine dans ton café. L'avoine avait rien demandé.
#« Me parle pas avant mon café. » Après non plus, abruti, on te parlera pas.
#T'as payé un café avec un dessin dans la mousse, putain. T'as avalé le dessin.`,
  boul: `!« Une tradition, s'il vous plaît. » Ta tradition, c'est d'ajouter trois trucs.
!T'as pris une viennoiserie « pour plus tard ». Plus tard, c'était le trottoir.
!Tu dis « juste du pain » avec déjà un éclair dans la main.
#T'es rentré avec une moitié de baguette, putain. On sait où est l'autre.`,
  jeux: `!T'as acheté le jeu, le pass, l'extension et une excuse.
!« Juste une partie. » Le soleil s'est levé avant toi.
!T'as acheté un jeu pour te détendre. T'as cassé un coussin.
#T'as payé un chapeau, putain. Virtuel. Il tient même pas chaud.
#T'es classé bronze, abruti. Avec une armure de champion.`,
  tech: `!T'as changé de téléphone pour ouvrir les trois mêmes applis.
!« Il fait de bien meilleures photos. » De ton plafond.
!T'as pris le modèle pro. Pro de quoi, on sait pas.
!Il se plie, ton téléphone. Comme ton compte.
#T'as acheté un câble pour brancher un câble, putain.`,
  sport: `!T'as la gourde, le short, la serviette. Il manque juste le sport.
!T'as payé l'année. Ton club croit que t'es une légende urbaine.
!T'as posté la photo avant l'échauffement. Y'a pas eu d'échauffement.
!Le plus gros effort de la séance, c'était de payer.
#T'as transpiré une fois, putain. En ouvrant la facture.`,
  grignote: `!T'as refermé le paquet avec une pince. Il était vide.
!« J'ai pas faim. » C'était le format familial.
!T'as mis les chips en hauteur pour pas craquer. T'as acheté un escabeau.
#Un paquet « à partager », putain. T'as partagé entre ta main gauche et ta main droite.`,
  courses: `!T'es entré pour du lait. T'es ressorti avec un wok.
!T'as pris la caisse automatique pour que personne te juge. Elle t'a jugé.
!Ta liste de courses avait quatre lignes. Ton ticket en a quarante.
!T'as oublié les sacs. Encore. T'en as cinquante sous l'évier.
#T'as acheté des légumes, putain. Ils vont mourir dans le bac, et tu le sais.`,
  achats: `!Ton colis arrive demain. Tu sais plus ce que c'est.
!Ton point relais t'a demandé si t'étais une entreprise.
!« Plus que 2 en stock. » Ils disent ça depuis toujours.
!« Les clients ont aussi acheté. » Toi aussi, du coup.
!T'as laissé un avis cinq étoiles à un truc jamais déballé.
#Y'a un entrepôt quelque part qui te doit sa machine à café, putain.
#T'as rajouté une merde au panier pour économiser les frais de port. Un génie du mal.
#Un carton dans un carton dans un carton, bordel. Au milieu : une coque de téléphone.`,
  nuit: `!Après minuit, ta carte devrait demander un adulte.
!Passé minuit, t'as pas faim. T'as juste personne pour te dire d'aller dormir.
#Rien d'intelligent s'est jamais acheté après minuit, et t'en es la preuve vivante, abruti.
#Après minuit, ton cerveau ferme et ta carte fait des heures sup, bordel.`,
  we: `!Vendredi : riche. Lundi : philosophe.
!Ton week-end dure deux jours. Ton relevé met la semaine à s'en remettre.
#Le lundi, t'as la tête d'un mec qui vient de voir le montant, putain.
#« Ce week-end, je fais rien. » Le rien a coûté une blinde, abruti.`,
};
const punchParts = Object.fromEntries(
  Object.entries(PUNCH).map(([k, t]) => [k, t.split('\n').map(mixLv)]),
);
/** Les punchlines qui vont à cette personne. Les générales sont brassées en douze paquets : comptées
 *  comme un seul sujet, elles passeraient une fois sur quinze. */
function punchLines(H) {
  const on = { ...H.on, tous: H.on.claque, paie: H.on.claque && lifeRev() > 0 };
  return Object.entries(punchParts).flatMap(([k, L]) =>
    on[k]
      ? L.map(([lv, t], i) => [`P${k}${k === 'tous' ? i % 12 : ''}.${i}`, t, lv, 3]).filter(x =>
          vanFits(x[1], H),
        )
      : [],
  );
}
