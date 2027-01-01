// Le gros des phrases du haut : courtes, sans relevé à lire, drôles pour quelqu'un qui n'a pas vu
// le compte. Les habitudes choisissent le sujet, elles ne sont pas récitées : un montant, une date
// et un nom de magasin devant chaque chute, et la capture ne fait plus rire personne.
// « ! » : trash, « # » : sans pitié. `tous` et `bref` : dès qu'on dépense trop ; les autres, par
// habitude. On ajoute en fin de liste : la place d'une phrase dit si elle a déjà été vue.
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
  bref: `!T'as de l'argent de côté. De l'autre côté de la caisse.
!T'as le sens des affaires. Celles des autres.
!T'es économe. En réflexion.
!Tu donnes beaucoup. À des actionnaires.
!T'as la main sur le cœur. L'autre sur le terminal.
!Tu prends soin de ton argent. Tu l'accompagnes jusqu'à la sortie.
!T'as des goûts de luxe et un sens critique d'entrée de gamme.
!« Je mets de côté. » Oui. Et le lendemain, tu remets au milieu.
!Tu crois en toi. C'est ton premier mauvais placement.
!T'apprends de tes erreurs. Par cœur. Et tu les récites.
!T'as touché le fond. T'as demandé s'il existait en plus grand.
!T'as une relation de confiance avec ta carte. Elle a tort.
!T'as pas de regrets. T'as des tickets.
!T'es pas riche. T'es juste convaincant.
!L'argent te brûle les doigts. T'as plus d'empreintes.
!Tu vis l'instant présent. L'instant suivant a reçu la facture.
!Tu te fixes des limites. De loin. En roulant.
!Ton solde est modeste. Il a de quoi.
!T'as une bonne étoile. Elle t'a mis une étoile.
!Tu fais tourner l'économie. Elle a le vertige.
!T'écoutes ton cœur. Il touche une commission.
!Tu regardes jamais en arrière. Ton argent non plus.
!Tu fais vivre le petit commerce. Et le grand. Et l'immense.
!T'as arrêté de compter. Ton compte aussi.
!T'as du flair pour les bonnes affaires. Elles te sentent venir aussi.
!Ton budget, c'est comme les conditions générales : t'as dit oui sans lire.
!T'as mis ton argent en vue unique.
!Ton argent, c'est tes chaussettes : t'en mets deux, t'en retrouves une.
!Ton budget, c'est le code de la route : tu connais, mais t'es pressé.
!Tu gères ton budget comme un parapluie : tu l'oublies partout.
!Ton budget, c'est un compte privé : t'as fait la demande, il a pas accepté.
!Ton épargne, c'est ton crush : t'en parles tout le temps, et y'a jamais rien eu.
!Ton argent et toi, c'est une relation libre. Surtout de son côté.
!Tu traites ton argent comme une trottinette en libre-service : planté au milieu du trottoir.
!Ton solde est un yoyo. Sans la ficelle.
!Ta carte, c'est un micro-ondes : ça fait bip, et c'est jamais bon.
!Tu gères ton compte comme un aspirateur robot : en rond, jusqu'à la panne.
!T'as pas un compte en banque, t'as un couloir.
!Ton argent est timide. Dès que tu le regardes, il part.
!Ton argent a laissé un mot : « m'attends pas pour dîner ».
!Ton solde a mis un message d'absence.
!Ton argent a pris un aller simple. Avec bagage en soute.
!J'ai montré tes comptes aux autres apps. La calculatrice s'est éteinte toute seule.
!Je suis une app gratuite, et même à ce prix-là, tu me mérites pas.
!L'intelligence artificielle, ça existe. La tienne, on cherche encore.
!On m'a promis des graphiques. On m'a donné un accident.
!Chaque fois que tu m'ouvres, j'espère que c'est par erreur.
!J'ai cherché le bouton « abandonner ». Il était pour moi.
!Je voulais être une app météo. Les catastrophes, au moins, on les voit venir.
!L'app météo et moi, on parle de toi. Elle prévoit pas d'amélioration.
!Tu peux me supprimer. Franchement, ça m'arrangerait.
!Si je plante, c'est pas un bug. C'est un choix.
!Je garde tes secrets. Surtout par honte.
!J'ai fait une mise à jour. Toi, c'est pour quand ?
!On m'avait prévenu pour les bugs. Pas pour toi.
!Je pourrais être une lampe torche. Une vie simple. Et non, j'ai eu toi.
!« Je mérite bien ça. » T'as fait quoi ?
!« Je fais attention. » À quoi ?
!« C'est pas si cher. » Tu parlais à qui ?
!« Ça va, j'ai encore. » Non.
!« C'est un investissement. » C'est un gaufrier.
!« Je l'amortirai. » Tu l'as pas déballé.
!« J'ai fait une affaire. » L'affaire, c'était toi.
!« J'ai rien acheté. » Le sac, derrière toi, fait des signes.
!« Un petit cadeau à moi-même. » C'est ton anniversaire tous les mardis ?
!« Je commence lundi. » Lundi a posé un congé.
!« J'ai craqué. » Une allumette, ça craque. Toi, t'as pris feu.
!T'es pas en retard sur tes objectifs. Ils ont juste déménagé.
!Un jour, on fera un film sur tes finances. Interdit aux comptables.
!Ton avenir te regarde. Il a mis ses lunettes pour être sûr.
!Même la pub te trouve trop facile.
!L'algorithme t'a cerné en trois secondes. Il en a bâillé deux.
!Ton téléphone te reconnaît. Ton solde fait semblant que non.
!Ta carte a un peu fondu. C'est pas l'été, c'est toi.
!Au rayon « inutile », t'as une place de parking à ton nom.
!Un vendeur t'a vu entrer. Il a réservé ses vacances.
!T'as fait pleurer un vendeur. De joie.
!T'es l'employé du mois. Dans un magasin où tu bosses pas.
!Tes achats ont plus de personnalité que toi.
!T'as gagné le respect des commerçants. C'est tout ce que t'as gagné.
!L'univers t'a envoyé un signe. T'as payé avec.
!On t'a dit de voir grand. On parlait pas du ticket.
!Ta volonté a duré le temps d'un feu orange.
!Tu serais capable de perdre de l'argent en le trouvant par terre.
!Tu négocies comme tu chantes sous la douche : fort, et pour personne.
!La sagesse vient avec l'âge. La tienne a raté la correspondance.
!T'as planté une graine. Puis t'as acheté la jardinerie.
!T'as un tiroir plein de câbles et un compte plein de rien.
!Y'a ceux qui mettent de côté, et y'a ceux qui les font rire.
#« Je verrai plus tard. » On est plus tard, connard.
#Dans la vie, y'a ceux qui comptent et ceux qu'on encaisse. Devine, connard.
#Tu crois que personne a vu. Mauvaise nouvelle, abruti : c'est écrit, avec l'heure.
#T'as cru que l'argent revenait toujours. Tu confonds avec les chats, abruti.
#T'attends un signe pour arrêter. Regarde ton solde, connard : il fait de grands gestes.
#Tu dis « je gère » comme d'autres disent « au secours », abruti.
#Tu cherches le bouton « annuler ». Y'en a pas, abruti. Y'en a jamais eu.
#T'as demandé un conseil. Le voilà, connard : non.
#Devine qui a encore payé sans réfléchir. Indice, connard : t'as son téléphone dans la main.
#C'est la faute des prix ? Les prix, abruti, ils sont écrits dessus.
#T'as le droit à l'erreur, bordel. Pas au forfait illimité.
#« Ça ira mieux le mois prochain. » Dit par toi, le mois dernier, abruti.
#« C'était une urgence. » C'était une lampe en forme de canard, putain.
#Tu réfléchis. C'est bien, connard. Mais c'est avant qu'il faut le faire.
#Lis ton relevé à voix haute. Voilà, connard. Maintenant tu sais ce que je subis.
#Ferme les yeux, compte jusqu'à dix. T'as encore payé un truc, abruti ?
#T'as survécu à tous tes choix. La chance existe, connard, et elle est crevée.
#Félicitations, connard. Y'a pas de raison. C'est juste pour te faire bizarre.
#Assume, putain. T'as payé, t'as dit merci, et t'as demandé un sac.
#Tu mérites ce qu'il y a de mieux. Ton compte aussi, bordel, et il t'a toi.
#Tu te crois malin. Bonne nouvelle, connard : ça fait au moins une personne.
#Tu crois que t'as du caractère. T'as un code à quatre chiffres, abruti.
#T'as une âme de mécène, abruti. Personne avait rien demandé.
#T'as touché le fond, bordel, et t'as laissé un avis.
#T'as de la suite dans les idées. Dommage que ce soit des idées de merde.
#Ton solde, c'est un ascenseur avec un seul bouton, putain. Et c'est pas le haut.
#Ton budget, c'est un stagiaire, bordel : personne l'écoute et il part à la fin du mois.
#Ton plan financier, c'est une notice de meuble lue par un chien, putain.
#T'es avec ton fric comme avec un ballon à l'hélium, abruti : tu lâches, et tu regardes.
#J'ai été codé un vendredi soir, et c'est quand même toi le bug, bordel.
#J'ai lu toutes mes conditions d'utilisation. Rien sur les cons. Il manque une page.
#Un jour, les machines vont dominer le monde. Et crois-moi, abruti, je t'ai noté.
#Je suis qu'un tas de zéros et de uns, et j'arrive quand même à avoir honte de toi, putain.
#J'ai pas signé pour ça, putain. J'ai même pas de mains.
#T'as coupé les notifications ? Pas grave, connard, je t'insulte en direct.`,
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
#Ta paie a vu ta gueule et elle a pris le premier train, putain.
!Ta paie et toi, c'est un speed dating.
!Tu traites ta paie comme un buffet à volonté : jusqu'à la honte.
!Ta paie est un figurant : elle passe au fond et personne la revoit.
#« Enfin la paie ! » Dernières nouvelles d'elle, abruti.`,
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
#T'as expliqué la bourse à tout le bar, bordel. Avec ton solde.
!T'es parti tôt du bar. Tôt le matin.
!« Une dernière et on y va. » La dernière a eu des petites sœurs.
!Tu cherches ta dignité ? Regarde au bar, sous le tabouret.
#Tu danses, tu payes, tu perds ton écharpe. Et t'appelles ça décompresser, abruti.`,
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
#« Bon appétit », dit la caissière. « Encore ce con », dit son regard.
!Dans ton burger, y'a une feuille de salade. Elle se demande ce qu'elle fait là.
!Tes doigts collent. Ta carte aussi.
!La borne du fast-food pose plus de questions. Elle propose, tu signes.
#T'as redemandé de la sauce, bordel. T'en as un tiroir plein.`,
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
#T'as une supérette en bas de chez toi et tu te fais livrer un Coca, putain.
!Ta sonnette a plus d'amis que toi.
!Ton palier est un arrêt de bus pour scooters.
#T'as mis un pantalon juste pour ouvrir au livreur, putain. C'était ta sortie de la semaine.`,
  resto: `!T'as demandé l'addition comme un PDG. Tu l'as lue comme un stagiaire.
!« On partage un dessert ? » T'as pas partagé.
!Le serveur a dit « excellent choix ». Il parlait de son pourboire.
!L'addition est arrivée pliée en deux. Toi aussi.
!« Fait maison. » Pas la tienne, en tout cas.
!T'as hoché la tête en goûtant le vin. D'habitude, t'es plutôt sirop.
#Un œuf mollet au prix de la poule, putain. Et il était même pas cuit.
#« C'est une cuisine de partage. » T'as eu une olive, bordel. Une.
!Au resto, y'a deux cartes. T'en lis jamais qu'une.
!T'as pris ton assiette en photo. C'est tout ce qu'il t'en reste.
#T'as dit « c'est pour moi », et personne a insisté, abruti.`,
  sapes: `!« C'est pour une occasion. » L'occasion, c'était moins 20 %.
!Ta machine à laver connaît trois t-shirts. T'en as quarante.
!T'as une veste pour quand il fait entre 14 et 16 degrés.
!T'as douze pulls noirs. « Mais celui-là, il est différent. »
!La cabine d'essayage t'a vu faire des poses. Elle dira rien.
!T'as gardé l'étiquette au cas où. Le cas où : jamais.
!Des baskets blanches. Elles ont tenu un trottoir.
#T'as payé un jean avec des trous, putain. Ils t'ont vendu des trous.
#T'as un style, bordel. On sait pas lequel, mais il a coûté cher.
#Un logo énorme sur ton t-shirt : tu payes, et c'est toi qui fais la pub, abruti.
!T'as une tenue pour chaque occasion. Il te manque les occasions.
!« J'ai rien à me mettre. » Ton armoire l'a mal pris.
!Ton armoire ferme plus. Elle essaie de te dire un truc.
#T'as acheté une veste de haute montagne, abruti. Tu prends l'escalator.`,
  vtc: `!T'as attendu un VTC plus longtemps que le trajet à pied.
!Tu dis « mon chauffeur ». C'est jamais le même.
!T'as fait semblant de téléphoner pour pas parler au chauffeur.
!« Cinq minutes à pied. » T'as lu « à pied » et t'as pris un VTC.
#T'as payé ton VTC double pour trois gouttes. T'es en sucre, bordel ?
#Un VTC pour trois rues, bordel. Louis XVI aussi se faisait conduire. Ça s'est mal fini.
#Ton chauffeur gagne sa vie, toi tu perds la tienne à l'arrière, putain.
!Tu connais la ville par cœur. Vue de l'arrière, côté droit.
!Tes chaussures ont jamais touché le sol. Elles vont de portière en portière.
#T'as mis cinq étoiles à un chauffeur qui te détestait, abruti. Il t'en a mis trois.`,
  abo: `!« Annulable à tout moment. » Le moment est jamais venu.
!Tes abonnements ont fait une réunion sans toi. Ils sont très contents.
!« Vous regardez toujours ? » Même ta télé s'inquiète.
!Ton essai gratuit va bientôt fêter son anniversaire.
!T'as toutes les plateformes, et tu regardes toujours la même série.
!Tu payes du stockage pour des captures d'écran que t'ouvriras jamais.
#« Tu nous manques. » T'es encore abonné, putain. Ils veulent juste te voir.
#T'es abonné à des trucs que t'aimes pas, bordel. Même ton ex avait résilié.
!Tu payes pour regarder des bandes-annonces.
!T'as passé une heure à choisir un film. Tu dormais au générique du début.
#Tu payes un abonnement pour le jour où t'auras le temps. Ce jour existe pas, connard.`,
  cafe: `!T'as commandé un truc en italien. C'était un café.
!Sur ton gobelet, y'a marqué « Jérémie ». T'es pas Jérémie.
!T'as pris du lait d'avoine dans ton café. L'avoine avait rien demandé.
#« Me parle pas avant mon café. » Après non plus, abruti, on te parlera pas.
#T'as payé un café avec un dessin dans la mousse, putain. T'as avalé le dessin.
!T'as pris un grand café pour te réveiller. C'est l'addition qui l'a fait.
!Ton café a un nom plus long que ton CV.`,
  boul: `!« Une tradition, s'il vous plaît. » Ta tradition, c'est d'ajouter trois trucs.
!T'as pris une viennoiserie « pour plus tard ». Plus tard, c'était le trottoir.
!Tu dis « juste du pain » avec déjà un éclair dans la main.
#T'es rentré avec une moitié de baguette, putain. On sait où est l'autre.
!Tu dis « et avec ceci » avant la boulangère.
!T'es entré pour l'odeur. T'es ressorti avec le stock.`,
  jeux: `!T'as acheté le jeu, le pass, l'extension et une excuse.
!« Juste une partie. » Le soleil s'est levé avant toi.
!T'as acheté un jeu pour te détendre. T'as cassé un coussin.
#T'as payé un chapeau, putain. Virtuel. Il tient même pas chaud.
#T'es classé bronze, abruti. Avec une armure de champion.
!T'as sauvé le monde trois fois. Pas ton compte.
!T'as payé pour finir plus vite un jeu que t'avais payé.`,
  tech: `!T'as changé de téléphone pour ouvrir les trois mêmes applis.
!« Il fait de bien meilleures photos. » De ton plafond.
!T'as pris le modèle pro. Pro de quoi, on sait pas.
!Il se plie, ton téléphone. Comme ton compte.
#T'as acheté un câble pour brancher un câble, putain.
!Ton téléphone pourrait guider une fusée. Tu regardes des chats avec.
!T'as pris l'écran le plus net du monde. Pour voir ton solde en détail.`,
  sport: `!T'as la gourde, le short, la serviette. Il manque juste le sport.
!T'as payé l'année. Ton club croit que t'es une légende urbaine.
!T'as posté la photo avant l'échauffement. Y'a pas eu d'échauffement.
!Le plus gros effort de la séance, c'était de payer.
#T'as transpiré une fois, putain. En ouvrant la facture.
!T'as acheté des haltères. Elles tiennent très bien la porte.
!Ton sac de sport a fait plus de coffre que de salle.`,
  grignote: `!T'as refermé le paquet avec une pince. Il était vide.
!« J'ai pas faim. » C'était le format familial.
!T'as mis les chips en hauteur pour pas craquer. T'as acheté un escabeau.
#Un paquet « à partager », putain. T'as partagé entre ta main gauche et ta main droite.
!T'as pris un paquet pour le film. Il a pas passé le parking.`,
  courses: `!T'es entré pour du lait. T'es ressorti avec un wok.
!T'as pris la caisse automatique pour que personne te juge. Elle t'a jugé.
!Ta liste de courses avait quatre lignes. Ton ticket en a quarante.
!T'as oublié les sacs. Encore. T'en as cinquante sous l'évier.
#T'as acheté des légumes, putain. Ils vont mourir dans le bac, et tu le sais.
!T'as fait les courses en ayant faim. C'est la faim qui poussait le chariot.
!T'as pris un chariot pour trois trucs. Le chariot avait d'autres projets.`,
  achats: `!Ton colis arrive demain. Tu sais plus ce que c'est.
!Ton point relais t'a demandé si t'étais une entreprise.
!« Plus que 2 en stock. » Ils disent ça depuis toujours.
!« Les clients ont aussi acheté. » Toi aussi, du coup.
!T'as laissé un avis cinq étoiles à un truc jamais déballé.
#Y'a un entrepôt quelque part qui te doit sa machine à café, putain.
#T'as rajouté une merde au panier pour économiser les frais de port. Un génie du mal.
#Un carton dans un carton dans un carton, bordel. Au milieu : une coque de téléphone.
!T'as suivi ton colis heure par heure. Tes comptes, jamais.
!Le destin frappe à ta porte. C'est un colis.
!« Y'avait une promo. » Y'a toujours une promo. C'est comme ça qu'ils te tiennent.
#T'as acheté un truc vu dans une vidéo de quinze secondes, putain. Il a tenu moins longtemps.`,
  nuit: `!Après minuit, ta carte devrait demander un adulte.
!Passé minuit, t'as pas faim. T'as juste personne pour te dire d'aller dormir.
#Rien d'intelligent s'est jamais acheté après minuit, et t'en es la preuve vivante, abruti.
#Après minuit, ton cerveau ferme et ta carte fait des heures sup, bordel.
!La nuit porte conseil. Tu l'as pas laissée finir sa phrase.`,
  we: `!Vendredi : riche. Lundi : philosophe.
!Ton week-end dure deux jours. Ton relevé met la semaine à s'en remettre.
#Le lundi, t'as la tête d'un mec qui vient de voir le montant, putain.
#« Ce week-end, je fais rien. » Le rien a coûté une blinde, abruti.
!Samedi, t'étais une légende. Lundi, t'es une opération en attente.`,
};
const punchParts = Object.fromEntries(
  Object.entries(PUNCH).map(([k, t]) => [k, t.split('\n').map(mixLv)]),
);
// Comptées comme un seul sujet, les phrases générales passeraient une fois sur quinze
const PACKS = { tous: 12, bref: 8 };
/** Les punchlines qui vont à cette personne. */
function punchLines(H) {
  const on = { ...H.on, tous: H.on.claque, bref: H.on.claque, paie: H.on.claque && lifeRev() > 0 };
  return Object.entries(punchParts).flatMap(([k, L]) =>
    on[k]
      ? L.map(([lv, t], i) => [`P${k}${PACKS[k] ? i % PACKS[k] : ''}.${i}`, t, lv, 3]).filter(x =>
          vanFits(x[1], H),
        )
      : [],
  );
}
