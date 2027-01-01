// La vanne qui arrive avec un paiement, app fermée. L'iPhone choisit parmi ces phrases d'après
// l'endroit, l'heure, la somme et le nombre de passages du mois.
// « 17-5 » : entre 17 h et 5 h. « >30 », « <6 » : euros. « x3 » : au moins le 3e passage du mois.
// Une petite scène drôle d'abord, l'insulte par-dessus. Les vrais chiffres sont vrais, la scène est
// inventée et ça se voit.
const PAYJ = {
  bar: `Ton lit t'attendait. Il a fini par s'endormir sans toi.
!Le patron a ta photo derrière le comptoir. Encadrée. Avec une bougie.
!Ton banquier a reçu l'alerte. Il l'a lue à voix haute à toute l'agence.
!« Je reste pas longtemps. » Signé : quelqu'un qui est resté longtemps.
!Le barman a appelé sa banque : « C'est bon pour la véranda. »
!17-5 Ce soir tu refais le monde. Demain tu refais tes comptes.
!0-5 {heure}. L'heure où ton meilleur pote, c'est un mec rencontré il y a dix minutes.
!7-16 {heure}. Les chaises étaient encore sur les tables.
!>30 « C'est ma tournée ! » À des gens dont tu connais pas le prénom.
!x3 {n} fois ce mois-ci. Bientôt ils te laissent les clés et le chien.
#« Allez, un dernier. » Même le tabouret a rigolé, putain.
#Le patron s'achète une piscine. T'as payé le petit bain, connard. T'es même pas invité.
#Un mec au comptoir a dit « lui, il est bon ». Il parlait de pigeon, abruti.
#T'expliquais la vie à un inconnu. Le terminal a fait bip pour t'arrêter, bouffon.
#Ton compte en banque a mis son téléphone en mode avion. Il veut plus te parler, enfoiré.
#Le barman t'a dit « à demain ». C'était pas une question, abruti.
#17-23 « Juste un, vite fait. » Meilleure fiction de l'année, haut la main, bouffon.
#0-5 Demain tu vas ouvrir ton appli de banque d'un seul œil, comme un pirate de merde.
#0-5 {heure}. Même le videur t'a demandé si ça allait à la maison, putain.
#7-16 {heure}, au bar. Le livreur de fûts t'a pris pour un collègue, abruti.
#>30 {montant}. T'as rincé toute la salle. Ils t'appellent « machin », pigeon.
#>50 {montant}. Le patron a appelé sa femme : « Fais les valises, j'ai trouvé un con. »
#x3 {n} fois ce mois-ci. La plante verte bouge plus que toi, bordel.
#x5 {n} passages. À la prochaine élection, t'es domicilié ici, abruti.`,
  alcool: `Le caviste t'a parlé de tanins. T'as hoché la tête très longtemps.
!« C'est pour offrir. » À qui ? Donne un nom. Prends ton temps.
!T'as choisi celle avec le château dessus. Comme un connaisseur.
!Le vendeur a dit « notes de sous-bois ». T'as dit « ah oui ». Menteur.
#Le caviste t'a demandé « avec quel plat ? ». T'as paniqué. T'as dit « des chips », abruti.
#T'as senti le bouchon pour faire genre. C'était une capsule, bouffon.
#T'as visé la deuxième moins chère pour pas avoir l'air radin. Il a vu, putain. Ils voient toujours.`,
  fastfood: `Ta cuisine a vu le sachet. Elle a rien dit. C'est pire.
!Chez toi, un paquet de pâtes vient de fêter ses deux ans. Seul.
!« Je commence lundi. » Il a pas précisé l'année.
!Ta poêle a ouvert un compte sur une appli de rencontre.
!La borne t'a demandé « autre chose ? ». C'est la question la plus chère de ta vie.
!22-5 {heure}. Rien de ce qu'on mange à cette heure-là n'a de nom dans le dictionnaire.
!14-18 {heure}. Trop tard pour midi, trop tôt pour ce soir, pile à l'heure pour craquer.
!>18 {montant}. La borne a demandé « c'est pour combien de personnes ? ». Silence.
!x4 {n} fois ce mois-ci. La borne te propose ton prénom avant le menu.
#T'as dit « sans oignons » comme si c'était ça, le problème, abruti.
#T'as hésité dix minutes devant la borne pour prendre la même chose, bouffon.
#Ta poêle a demandé le divorce. Elle garde la spatule, connard.
#« Avec un soda light, s'il vous plaît. » Sauvé. T'es un génie, putain.
#Un pigeon t'a regardé manger. Il a eu de la peine. Un pigeon, abruti.
#T'as pris « à emporter » pour que personne voie. Moi j'ai vu, enfoiré.
#22-5 {heure}. Le mec de la caisse t'a dit « courage ». Il a une friteuse et c'est toi qu'il plaint.
#22-5 « Demain je cuisine. » Tu dis ça la bouche pleine à {heure}, bouffon.
#>18 {montant}. Ils ont mis quatre pailles dans le sachet. T'as pas osé dire que t'étais seul, abruti.
#x4 {n} fois ce mois-ci. Tes plaques croient que t'as déménagé, enfoiré.
#x7 {n} fois. La prochaine, ils te filent une casquette et la fermeture, espèce de clown.`,
  resto: `T'as dit « je prends juste une entrée ». La carte s'en souvient encore.
!Le serveur a dit « excellent choix ». Il le dit à tout le monde.
!T'as regardé les desserts « juste par curiosité ». On connaît la fin.
!« On divise ? » Le silence le plus long de ta semaine.
!>40 {montant}. T'as posé la carte sans regarder. Le terminal, lui, a regardé.
!>40 {montant}. Le chef est sorti de cuisine. Pas pour saluer. Pour voir.
!11-15 Ton tupperware est resté au frigo. Il a tout compris.
#T'as goûté, t'as fermé les yeux, t'as dit « on sent le thym ». C'était du persil, bouffon.
#« Un café ? L'addition ? » T'as dit oui aux deux, t'as fait semblant de lire. Abruti.
#Le serveur a dit « prenez votre temps ». Il parlait du remboursement, connard.
#T'as pris une photo du plat. Le plat est parti. La photo est floue. T'es ruiné, bouffon.
#T'as demandé « c'est quoi, le plat du jour ? » pour finir sur des frites, putain.
#>40 {montant}. Ton banquier se paie une montre. Il l'a appelée comme toi, connard.
#>40 {montant}. Le serveur t'a rappelé « monsieur ». T'avais oublié ta dignité sur la chaise.
#>70 {montant}. À ce prix-là tu repars avec la chaise, abruti. Retournes-y. Prends la chaise.
#11-15 {heure}, au resto comme un PDG. Ton tupperware pleure dans le noir, enfoiré.
#x3 {n} fois ici ce mois-ci. Le serveur t'a présenté à ses parents, bouffon.`,
  livraison: `Quelqu'un a traversé la ville pour toi. T'as pas mis de chaussettes.
!Ton canapé a gardé ta place. Il avait confiance.
!T'as suivi le petit scooter sur la carte comme un match de finale.
!22-5 {heure}. Le livreur t'a vu en pyjama. Il le racontera.
#Tu connais le prénom du livreur. Tu connais pas celui de ton voisin, abruti.
#Frais de service, frais de livraison, frais d'être toi. C'est marqué, bouffon.
#T'as dit « bon appétit » au livreur. Il mange pas avec toi, abruti. Il a juste fui.
#Le mec a monté les étages. T'as fait trois mètres, et t'as soufflé, putain.`,
  boulangerie: `T'es entré pour une baguette. L'histoire commence toujours comme ça.
!« Et avec ceci ? » Deux secondes de silence. Et t'as craqué.
!Le quignon n'arrivera pas vivant à la maison.
!>8 {montant}. La boulangère a sorti le grand sachet. Celui des grandes familles.
!14-18 {heure}. « C'est pour les enfants. » Quels enfants ?
#« Et avec ceci ? » T'aurais pu dire non. T'as pointé la vitrine comme un bébé, abruti.
#T'as dit « une tradition pas trop cuite » avec un sérieux de neurochirurgien, bouffon.
#La boulangère prépare ton truc quand tu traverses la rue. T'es dressé, connard.
#>8 {montant}. T'as dit « et ça aussi » quatre fois. On a compté, putain. Toute la file a compté.
#14-18 {heure}. T'as des miettes sur le pull et tu vas nier, gros bébé.
#x5 {n} fois ce mois-ci. Le levain, c'est ton colocataire maintenant, abruti.`,
  cafe: `Ta cafetière t'a vu passer avec le gobelet. Elle sait.
!Ils ont écrit ton prénom sur le gobelet. Enfin, un prénom.
!>5 {montant}. Y'avait un supplément « mousse ». La mousse, c'est de l'air.
!7-11 {heure}. T'as pas encore dit bonjour, mais t'as déjà payé.
#T'as dit « un allongé ». Comme ton compte en banque, abruti.
#Tu fais « mmh » à la première gorgée. C'est de l'eau chaude, bouffon. Personne regarde.
#7-19 T'as posé l'ordi à côté pour faire genre tu bosses. T'as ouvert une vidéo de loutres, enfoiré.
#>5 {montant}. T'as payé de l'air avec du lait autour, pigeon. Et t'as dit merci.
#7-11 {heure}. T'as les yeux fermés et la carte ouverte, putain.
#x5 {n} fois ce mois-ci. Avec ça t'achetais la machine et George Clooney, abruti.`,
  courses: `Rendez-vous ce soir devant le frigo ouvert : « y'a rien à manger ».
!T'es venu pour du lait. T'as tout sauf du lait.
!T'as pris un panier « parce que j'ai presque rien ». Il a craqué.
!La salade t'a regardé dans les yeux. Elle sait comment ça finit.
!T'as fait les courses le ventre vide. Ton ventre a géré le budget.
!« Vous avez la carte de fidélité ? » Non. Depuis six ans. Non.
!T'as changé de caisse. L'autre file a avancé. Évidemment.
!20-5 {heure}. Il restait toi, le vigile et un poireau.
!>60 {montant}. Le tapis roulant a demandé une pause.
!<6 T'as traversé tout le magasin pour ça. La caissière a rien dit. Elle a pensé.
#La salade que t'as prise a déjà écrit son testament, assassin.
#T'es venu pour du lait. T'as oublié le lait. Retourne chercher le lait, abruti.
#T'as goûté une seule fois au « fait maison ». Les pompiers ont été très gentils, bouffon.
#Le vigile t'a suivi. Pas pour le vol. Il voulait voir jusqu'où t'irais, putain.
#T'as mis un légume sur le dessus pour la caissière. Elle a soulevé le légume, connard.
#T'as dit « pas besoin de sac ». T'es rentré en jonglant, espèce de clown.
#« Article inconnu dans la zone d'emballage. » Même la machine parle de toi, abruti.
#T'as comparé le prix au kilo de deux trucs pour finir par prendre le troisième, génie.
#20-5 {heure}. T'as mangé la moitié sur le parking, dans le noir, comme un blaireau. Le vrai.
#20-5 Le magasin fermait. T'as dit « j'en ai pour deux secondes ». Ils ont ta tête en photo, enfoiré.
#>60 {montant}, et ce soir tu vas manger des céréales debout, connard.
#>60 {montant}. Le ticket est plus long que ton CV, abruti.
#<6 {montant}. T'as attendu derrière un caddie plein pour ça. T'as même pas osé demander à passer, lâche.
#<6 {montant}. Un braquage aurait été plus rapide et moins gênant, bouffon.
#x4 {n} fois ce mois-ci. Le vigile te dit « bonne nuit » maintenant, putain.
#x6 {n} fois ce mois-ci. T'es à deux passages de remplir les rayons, abruti.`,
  tabac: `Le buraliste a levé la main vers l'étagère avant que tu parles.
!« Comme d'habitude ? » Les trois mots les plus chers du quartier.
!Quelque part, un ministre vient de sourire.
#L'État t'a envoyé un petit cœur. Il en envoie pas souvent, abruti.
#Un ministre a dit « on le perd pas, celui-là ». Il parlait de toi, connard.
#Cette fois c'est la dernière. Comme les quarante autres dernières, bouffon.
#x4 {n} fois ce mois-ci. T'as financé un rond-point. Il portera ton nom, putain.`,
  vtc: `T'as dit « ça va, et vous, grosse journée ? ». Comme à chaque fois.
!Le bus t'a vu monter. Il a mis son clignotant plus lentement.
!Tes jambes ont demandé si c'était quelque chose qu'elles avaient dit.
!0-6 {heure}. Le chauffeur a monté le son pour pas entendre ta théorie.
!>25 {montant}. À ce prix-là, t'as le droit de choisir la musique.
#T'as attendu huit minutes pour éviter d'en marcher dix. Mathématicien, va.
#T'as googlé « c'est loin à pied ? ». T'as pas aimé la réponse, abruti.
#T'avais des baskets de sport. DE SPORT, bouffon.
#0-6 {heure}. T'as raconté ta vie au chauffeur. Il a mis une étoile. À ta vie, connard.
#>25 {montant}. Le chauffeur a fait le tour du rond-point une deuxième fois, par amour, pigeon.`,
  essence: `T'as essayé de t'arrêter pile. T'as dépassé d'un centime.
!T'as serré la pompe trois fois « pour les gouttes ». Elles sont à toi.
!>70 {montant}. T'as regardé les chiffres défiler comme un film d'horreur.
#T'as tapoté le pistolet pour la dernière goutte, comme si elle allait te sauver, abruti.
#T'as roulé trois jours sur la réserve en baissant la clim, espèce de cascadeur de merde.
#>70 {montant}. Le prix montait, tu regardais ailleurs, comme si ça allait arrêter, bouffon.`,
  parking: `Ta voiture a un studio en centre-ville. Et toi ?
!T'as tourné vingt minutes pour économiser ça. Bravo quand même.
!Dans deux heures, tu chercheras quel étage. Rendez-vous là-bas.
#T'as pas pris l'étage en photo. Tu vas errer avec ta clé en l'air comme un sorcier, abruti.
#Ta caisse dort au chaud pour ce prix-là. Laisse-lui un mot, change de place, bouffon.`,
  train: `« Suite à un incident… » Tu connais la suite par cœur.
!T'as payé pour respirer dans le cou d'un inconnu.
!T'as couru pour l'avoir. Il est resté à quai huit minutes.
#T'as couru comme dans un film. La porte s'est fermée. Tout le wagon a vu, bouffon.
#T'as payé ton billet, donc aucun contrôleur. Karma de merde, abruti.
#T'as fait semblant de dormir pour garder ta place. T'as ronflé pour de vrai, putain.`,
  sapes: `Dans le miroir de la cabine, c'était mieux. C'est toujours mieux.
!« Je le mettrai pour une occasion. » L'occasion a déménagé.
!T'as gardé l'étiquette « au cas où ». Trois ans après, elle y est encore.
!La chaise de ta chambre vient d'accueillir un nouveau membre.
!>60 {montant}. Le portique a sonné. C'était ton compte.
#La vendeuse a dit « ça vous change ». Elle a pas dit en quoi, abruti.
#T'as fait une petite pose dans la cabine. Le rideau était ouvert, bouffon.
#T'as douze pulls et tu mets le gris. Tu vas mourir dans le gris, connard.
#Ton armoire ferme plus. Tu t'es assis dessus. T'as pas eu honte, putain.
#>60 {montant}. « C'est un investissement. » Non, abruti. C'est un pull.`,
  tech: `Un de plus pour le tiroir à câbles. Il t'attendait.
!Le vendeur a dit « extension de garantie ». T'as failli.
!T'as gardé le carton. Tu gardes toujours le carton.
!>100 {montant}. T'as regardé onze vidéos de gens qui ouvrent la boîte.
#T'as tout un tiroir de chargeurs et jamais le bon. T'es le conservateur du musée, abruti.
#T'as dit « c'est pour le boulot ». Ta souris a des lumières de boîte de nuit, bouffon.
#>100 {montant}. Dix cœurs de calcul pour regarder un mec manger des nouilles, putain.`,
  jeux: `Installation : 94 %. Envie d'y jouer : 6 %.
!Il était en promo. T'as économisé en dépensant. Magistral.
!T'as 60 jeux. Ce soir tu relances le même qu'en 2019.
#« Allez, une dernière partie. » Le soleil s'est levé, il t'a vu, il est redescendu, abruti.
#Un gosse de neuf ans va t'insulter en ligne. T'as payé pour ça, bouffon.`,
  sortie: `Le mec de devant fait deux mètres. C'est la règle.
!T'as chuchoté « c'est qui, lui ? » pendant tout le truc.
!>30 {montant}. T'as pris « placement libre ». Libre derrière un poteau.
#T'as dit « c'était très fort » en sortant. T'as rien compris, abruti. Personne a rien compris.
#T'as filmé quarante minutes. On entend que toi qui chantes, putain. Et mal.`,
  coiffeur: `Il a mis le miroir derrière. T'as dit « parfait ». T'as rien vu.
!« On fait quoi aujourd'hui ? » Et là, t'as paniqué.
!« Pas trop court. » Ses derniers mots.
#T'as dit « c'est super, merci ». T'as pleuré dans la voiture. On a tous vu, champion.
#T'as montré une photo d'acteur. Il a posé les ciseaux et il t'a regardé longtemps, abruti.`,
  sport: `Janvier a appelé. Il veut savoir si c'est sérieux cette fois.
!T'as pris la tenue. Le canapé la trouve très confortable.
!T'as posté « nouveau départ ». L'arrivée était au même endroit.
#Ton tapis de yoga fait très bien étagère. On va pas se mentir, bouffon.
#Le mec de l'accueil t'a dit « bienvenue ». Tu viens depuis deux ans, abruti. Sur le papier.`,
  shopping: `« Je regarde juste. » Dernières paroles connues.
!T'es entré parce qu'il pleuvait. T'en ressors avec un sac.
!Le vendeur a dit « il m'en reste qu'un ». Il lui en reste quarante.
!Chez toi, un tiroir vient de soupirer.
!>50 {montant}. « Je vous fais un paquet cadeau ? » T'as dit oui. C'est pour toi.
#« C'était en promo. » Le vendeur l'encadre, ta phrase. Il la montre aux nouveaux, abruti.
#Le vendeur a dit « je vous laisse réfléchir ». T'as pas su faire, bouffon.
#Tu l'as vu, tu l'as voulu, tu l'as déjà perdu. On fait plus rapide, connard ?
#>50 {montant}. T'as dit « c'est moi qui me l'offre ». T'as même fait semblant d'être surpris, putain.`,
  rien: `Ta carte a fait bip. En langage de carte, ça veut dire « encore ? ».
Quelque part, un petit cochon en céramique vient de tousser.
!Ton banquier a posé son café. Lentement.
!Ta carte a demandé à être payée en heures sup.
!Ton solde a regardé par la fenêtre, sans répondre.
!Le terminal t'a dit « merci ». C'est le seul qui t'écoute.
!0-5 {heure}. Même les distributeurs dorment debout, à cette heure-là.
!>80 {montant}. Ton banquier essaie une montre devant la glace. Il tourne le poignet. Il hésite.
!<3 {montant}. L'électricité du terminal a coûté plus cher.
!x4 {n} fois ici ce mois-ci. Ils t'ont mis dans le groupe WhatsApp de l'équipe.
#Ton banquier a montré ton relevé à sa femme. Ils rigolaient plus depuis des mois, abruti.
#T'as payé sans regarder, comme un milliardaire. Sauf la partie milliardaire, bouffon.
#Une loutre avec Apple Pay ferait moins de dégâts. Et elle serait mignonne, elle, connard.
#Ta carte s'est inscrite à un groupe de parole. Elle a dit ton prénom, enfoiré.
#Le terminal a affiché « accepté ». Il a hésité, putain. On l'a tous vu hésiter.
#Ton appli a ouvert ta dépense, elle a soupiré, et elle a écrit cette phrase. Je suis fatigué, abruti.
#Ton livret A t'a vu passer. Il a changé de trottoir, connard.
#0-5 {heure}. Rien de légal ni d'intelligent ne s'achète à cette heure-là, abruti.
#>80 {montant}. Ton banquier a ouvert une bouteille. Il a porté un toast : « Au con. »
#>150 {montant}. J'ai cru à un piratage. J'ai espéré un piratage, putain.
#<3 {montant}. T'as sorti la reconnaissance faciale pour ça. La NASA pleure, bouffon.
#x4 {n} fois ici ce mois-ci. Ils ont fait un double des clés, abruti.`,
};
// Celles qui savent où et combien : elles demandent un iPhone qui remplit ces repères, et ne sortent
// que s'il les a. « s3 » : au moins le 3e paiement de la soirée. « * » : partout où l'on vanne.
const PAYJ_HERE = {
  '*': `{lieu}, {rue}. Ta carte connaît le chemin.
!{rue}. Le réverbère t'a vu passer. Il a clignoté, par pitié.
!x2 {lieu} : {total} ce mois-ci. Demande au moins ton nom sur une chaise.
!s3 {soir}e paiement de la soirée. Ta carte est en sueur.
#{rue}. Ils vont poser une plaque : « Ici, un abruti a payé. »
#{lieu}. J'ai la rue, l'heure et le montant. Dis encore que c'était pas toi, bouffon.
#x2 {lieu} : {total} ce mois-ci. À ce prix-là t'es plus client, t'es mécène, abruti.
#s2 Déjà {soirv} ce soir. Et t'avais dit « je dépense rien », bouffon.
#s3 {soir}e paiement de la soirée. Ta carte chauffe plus que la salle, abruti.
#s4 {soir} paiements ce soir, {soirv}. Ta carte a demandé l'asile, connard.`,
  bar: `!17-6 {lieu}, {heure}. Le patron a vu ta tête. Il a réservé ses vacances.
!{rue}. Les voisins te reconnaissent à ta façon de dire « allez, dernier ».
#17-6 {lieu}, {heure}. Même l'enseigne a clignoté pour te dire de rentrer, bouffon.
#{rue}. Y'a onze numéros dans la rue et t'as visé direct celui avec une tireuse, abruti.
#0-6 {rue}, {heure}. Le seul truc qui va droit ici, c'est le trottoir, bouffon.
#x2 {lieu}, {n} fois ce mois-ci. Le tabouret a pris la forme de ton cul, putain.
#s2 {soir}e passage au terminal ce soir. Le barman te le tend avant le bonjour, abruti.`,
  resto: `!{lieu}. T'as dit « je connais une adresse ». Elle était écrite sur la façade.
#{lieu}. T'as dit « je connais le patron ». Le patron a demandé c'est qui, bouffon.`,
  rien: `!22-6 {lieu}, {heure}. Aucune bonne histoire commence comme ça.
#22-6 {lieu}, {heure}. Ton lit a signalé une disparition, abruti.
#0-6 {rue}, {heure}. Y'a toi, un chat et le terminal. Le chat te juge, bouffon.`,
};
const PAY_THEME = {
  bar: 'bar',
  boite: 'bar',
  alcool_mag: 'alcool',
  fastfood: 'fastfood',
  resto: 'resto',
  livraison: 'livraison',
  boulangerie: 'boulangerie',
  cafe: 'cafe',
  courses: 'courses',
  epicerie: 'courses',
  nightshop: 'courses',
  tabac: 'tabac',
  vtc: 'vtc',
  carburant: 'essence',
  parking: 'parking',
  tc: 'train',
  train: 'train',
  tech: 'tech',
  jeux_achat: 'jeux',
  cine: 'sortie',
  concert: 'sortie',
  sorties: 'sortie',
  activites: 'sortie',
  coiffeur: 'coiffeur',
  sport_mat: 'sport',
  sport_abo: 'sport',
};
const PAY_GROUP = { shopping: 'shopping', bouffe: 'rien', loisirs: 'rien', transport: 'rien' };
/** Vide : on se tait. Santé, logement, école, dettes et tout ce qui n'est pas de la dépense. */
function payTheme(cat) {
  if (['vetements', 'chaussures', 'chaussettes', 'accessoires'].includes(cat)) return 'sapes';
  return PAY_THEME[cat] || PAY_GROUP[grp(cat)] || '';
}
const payKey = s =>
  E.stripAcc(String(s || ''))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
function payLines(level) {
  const lv = { hard: 2, trash: 1 }[level] || 0,
    L = [];
  const all = Object.entries(PAYJ);
  // Pas « roast2 » : cette version-là envoyait parfois la phrase sans la rue
  if (phoneCan('here'))
    for (const [c, text] of Object.entries(PAYJ_HERE))
      for (const to of c === '*' ? Object.keys(PAYJ) : [c]) all.push([to, text]);
  for (const [c, text] of all)
    for (const row of text.split('\n')) {
      const m = row.match(/^([!#]?)(?:(\d+)-(\d+) |>(\d+) |<(\d+) |x(\d+) |s(\d+) )?(.+)$/),
        k = { '!': 1, '#': 2 }[m[1]] || 0;
      // Chaque niveau garde celui d'en dessous, jamais les phrases gentilles en Sans pitié
      if (k > lv || k < lv - 1) continue;
      L.push({
        c,
        text: m[8],
        ...(m[2] && { from: +m[2], to: +m[3] }),
        ...(m[4] && { min: +m[4] * 100 }),
        ...(m[5] && { max: +m[5] * 100 }),
        ...(m[6] && { n: +m[6] }),
        ...(m[7] && { s: +m[7] }),
        ...(lv === 2 && k === 2 && { w: 4 }),
      });
    }
  return L;
}
const payParts = level => ({
  lines: payLines(level),
  words: DICT.map(([re, c]) => [re.source, payTheme(c)]),
  kinds: Object.fromEntries(
    Object.entries(PLACE_CAT).map(([x, [c]]) => ['MKPOICategory' + x, payTheme(c)]),
  ),
});
let payK = '',
  payV = null;
// Gardé jusqu'au prochain réglage : le livre se refait à chaque écran
function payBook() {
  if (!phoneCan('roast') || !vanOn() || demo) return null;
  const k = VAN();
  if (payK !== k) {
    payK = k;
    payV = payParts(k);
  }
  const shops = {},
    names = {},
    m = mToday().slice(0, 7);
  const live = liveList().slice(0, 300),
    // « Café » d'après Plans peut être un bar : l'iPhone tranchera avec l'heure
    sure = t => !toCheck(t) && !(t.csrc === 'lieu' && t.geo?.k === 'Cafe');
  for (const t of live) {
    const n = payKey(t.lbl);
    if (!n || unnamed(t)) continue;
    const s = (shops[n] ||= { n: 0, v: 0 });
    if (t.d.slice(0, 7) === m) {
      s.n++;
      s.v -= Math.round(t.amt);
    }
    if (s.c == null && sure(t)) s.c = payTheme(t.cat);
    if (t.mer && !t.geo?.guess) (names[n] ||= []).push(t.mer);
  }
  // Le relevé connaît des commerces que le direct n'a pas su ranger, ou jamais vus. Un nouveau ne
  // part que s'il est bien connu : rangé par toi, ou revenu trois fois.
  const own = new Set(Object.keys(shops)),
    old = new Map(),
    from = dkey(addD(new Date(), -365));
  for (const t of TX) {
    if (t.amt >= 0 || t.d < from || isTr(t.cat) || t.cat === 'vir_pote' || !sure(t)) continue;
    const n = payKey(disp(t));
    if (n.length < 3) continue;
    const o = old.get(n) || { k: 0, d: '' };
    o.k += t.userCat ? 3 : 1;
    if (t.d > o.d) Object.assign(o, { d: t.d, t });
    old.set(n, o);
  }
  for (const [n, { t }] of [...old]
    .filter(([n, o]) => own.has(n) || o.k >= 3)
    .sort((a, b) => b[1].d.localeCompare(a[1].d))
    .slice(0, 300)) {
    if (own.has(n)) shops[n].c ??= payTheme(t.cat);
    else if (!/\[(PERSONNE|IBAN)\]/.test(aiLabel(t))) shops[n] = { n: 0, v: 0, c: payTheme(t.cat) };
  }
  // Un nom obscur (« AM CARD ») peut servir à plusieurs terminaux : il faut deux fois le même
  for (const n in names) {
    const [x] = names[n];
    if (
      payKey(x) !== n &&
      names[n].every(y => y === x) &&
      (names[n].length > 1 || E.sim(x, n) >= 0.5)
    )
      shops[n].m = x.slice(0, 80);
  }
  return {
    ...payV,
    shops,
    // Ce que la page a déjà rangé de la soirée : l'iPhone n'en garde rien
    recent: live
      .filter(t => t.live.at > Date.now() - 13 * 36e5 && t.amt < 0)
      .map(t => [t.live.at, -t.amt]),
    ...(sample && S.ia !== false && { ask: { ton: vanTon(), tier: 'default' } }),
  };
}
