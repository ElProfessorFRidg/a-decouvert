// La vanne qui arrive avec un paiement, app fermée. L'iPhone choisit parmi ces phrases d'après
// l'endroit, l'heure, la somme et le nombre de passages du mois.
// « 17-5 » : entre 17 h et 5 h. « >30 », « <6 » : euros. « x3 » : au moins le 3e passage du mois.
// Une phrase n'affirme rien que l'iPhone ne sache pas : ni ce qui a été acheté, ni avec qui.
const PAYJ = {
  bar: `{montant} au bar. Ton foie demande le droit de grève.
!{montant}. Le barman vient de changer de montre. Dis-lui bravo, elle est à toi.
!Ton frigo est vide, le leur est plein. T'as choisi ton camp.
!T'es pas un habitué, t'es un investisseur. Sans parts.
!Même ton verre trouve que tu parles trop.
!17-5 {heure}. Demain matin, y'a quelqu'un qui va te détester. Dans ton miroir.
!0-5 {heure}. Rien de bon n'a jamais commencé par un paiement à {heure}.
!7-16 {heure}, au bar. Le soleil est venu voir, il est reparti choqué.
!>30 {montant}. T'as payé ta tournée ou les travaux ?
!x3 {n} fois ce mois-ci. Ils vont te demander de faire la fermeture.
#{montant} au bar. T'as pas soif, t'as un problème avec l'argent, abruti.
#Ta carte bleue tient mieux la soirée que toi, espèce d'épave.
#T'as pas de personnalité, t'as une ardoise, bouffon.
#Le patron te sourit comme on sourit à un distributeur, gros pigeon.
#Bravo champion. Encore un effort et t'auras financé sa piscine, putain.
#17-23 {heure}, déjà en train de raquer. T'as la volonté d'une chips molle.
#0-5 {heure} et tu paies encore ? Rentre chez toi, espèce de lampadaire.
#0-5 Tout le monde dort, sauf toi et ton putain de sans contact.
#7-16 Au bar à {heure}. Même les piliers du comptoir te jugent, enfoiré.
#>30 {montant}. À ce prix-là t'aurais pu acheter de la dignité, connard. En solde.
#>50 {montant}. Le patron vient d'appeler sa femme : « Fais les valises, j'ai trouvé un con. »
#x3 {n} fois ce mois-ci. T'es plus un client, t'es un meuble qui paie, abruti.
#x5 {n} passages. Le jour où t'arrêtes, ils mettent la clé sous la porte, putain.`,
  alcool: `La bouteille est rentrée avec toi. Ton budget, non.
!{montant} chez le caviste. T'as dit « c'est pour offrir ». Menteur.
!Le vendeur a dit « bon choix ». Il parlait de sa commission.
#{montant}. T'as pas de cave, t'as un placard et de l'ambition, bouffon.
#T'y connais que dalle, t'as pris l'étiquette la plus jolie, abruti.
#Ta carte bleue a déjà la gueule de bois, et t'as encore rien ouvert, putain.`,
  fastfood: `{montant}. Ton frigo te regarde partir sans rien dire.
Ta cuisine appelle ça une rupture par sachet en papier.
!{montant} de gras. Tes casseroles ont demandé un avocat.
!Y'a des pâtes chez toi. Elles ont vu le ticket. Elles pleurent.
!22-5 {heure}. Même la friteuse voulait rentrer chez elle.
!14-18 {heure}. C'est ni le midi ni le soir. C'est juste toi.
!>18 {montant} au fast-food. T'as pris le menu ou le fonds de commerce ?
!x4 {n} fois ce mois-ci. Le plateau a gardé la forme de tes mains.
#{montant}. T'as des mains, une plaque et des pâtes, et t'as quand même perdu, abruti.
#Ta poêle a de la poussière et toi t'as un code promo, espèce de grosse flemme.
#Félicitations, t'as échangé {montant} contre une sieste et des regrets, bouffon.
#Même tes doigts sont gras, et c'est toujours eux qui tiennent la carte, putain.
#Un gosse de huit ans avec un micro-ondes mange mieux que toi, connard.
#22-5 {heure}. T'avais pas faim, t'avais un téléphone et zéro volonté, abruti.
#22-5 À {heure}, le mec derrière la caisse a eu pitié. C'est lui qui bosse, bordel.
#>18 {montant} pour bouffer dans du carton. T'es un raton laveur avec une carte bleue.
#x4 {n} fois ce mois-ci. Ta cuisine te croit mort, enfoiré.
#x7 {n} fois. À ce stade ils te doivent un uniforme, espèce de clown.`,
  resto: `{montant}. La cuisine était à dix mètres de ton canapé.
!T'as dit « c'est pour moi » ou t'as juste perdu ?
!T'as lu la carte de gauche à droite. Fallait commencer par la droite.
!>40 {montant}. Ton banquier regarde des montres. Il hésite entre deux.
!>40 {montant}. Même le serveur a relu le ticket.
!11-15 {montant} un midi. Y'a des gens qui ont inventé le tupperware pour toi.
#{montant}. T'as mangé comme un ministre, avec le salaire du mec qui débarrasse, bouffon.
#Le chef t'a pris pour un critique. Le terminal, pour un pigeon. Il avait raison.
#Tu sais pas cuire un œuf, mais tu commentes la cuisson, espèce de clown.
#T'as dit « c'était très bien ». Ta gueule, t'as rien goûté, t'as vu l'addition.
#>40 {montant}. À ce prix-là, l'assiette aurait dû te faire un bisou sur le front, abruti.
#>40 {montant}. Ton banquier vient de se commander une montre. Avec tes initiales, connard.
#>70 {montant}. Tu l'as mangé ou tu l'as adopté, putain ?
#x3 {n} fois ici ce mois-ci. T'as une cuisine, abruti. C'est la pièce avec l'évier.`,
  livraison: `La flemme a un prix. {montant}, exactement.
!T'as payé un mec pour marcher à ta place. Respect. Enfin, non.
!22-5 {heure}. Le livreur aussi t'a jugé, mais lui il avait un casque.
#{montant} pour pas te lever. T'es un coussin avec une carte bleue, abruti.
#Même ton canapé trouve que t'exagères, espèce de limace.
#Ton burger a plus marché que toi aujourd'hui, putain.`,
  boulangerie: `{montant} à la boulangerie. T'es entré pour un truc, t'es ressorti avec un problème.
!« Et avec ceci ? » T'as dit oui. T'as toujours dit oui.
!>8 {montant}. T'as pris le pain ou le four ?
!14-18 {heure}. L'heure du goûter. T'as quel âge, exactement ?
#« Et avec ceci ? » Et t'as craqué, comme une merde. En trois mots.
#La boulangère te mène par le bout du nez avec une vitrine, abruti.
#>8 {montant} à la boulangerie. T'as ouvert une cantine, bouffon ?
#14-18 {heure}, monsieur prend son goûter. Il te faut une compote aussi, gros bébé ?
#x5 {n} fois ce mois-ci. T'es à deux croissants de devenir le levain, putain.`,
  cafe: `{montant} de café. Ta cafetière a pris ça personnellement.
!>5 {montant}. Le gobelet était en or ou c'est toi le couillon ?
!7-11 {heure}. T'es même pas réveillé que t'es déjà moins riche.
!18-23 Un café à {heure}. À cette nuit, au plafond.
#{montant} pour rester éveillé, et tu fais quand même de la merde.
#>5 {montant} pour de l'eau chaude avec ton prénom mal écrit, pigeon.
#7-11 {heure}. T'as pas encore ouvert les deux yeux, et t'as déjà raqué, abruti.
#x5 {n} fois ce mois-ci. Achète la machine, bordel. Ou le barista.`,
  courses: `{montant} de courses. Et ce soir : « y'a rien à manger ».
!T'es entré sans liste. T'es ressorti sans argent.
!T'as rempli le frigo. On prend une photo, ça durera pas.
!20-5 Les courses à {heure}. Un vrai plan, de A à zut.
!>60 {montant}. T'attends un siège ?
!<6 {montant}. T'as fait la queue vingt minutes pour ça.
#T'as pas fait des courses, t'as fait un caprice avec un panier, abruti.
#Tu vas laisser crever cette salade dans le bac, comme toutes les autres, assassin.
#Tu fais tes courses comme un raton laveur en panique, putain.
#Enfin de la bouffe chez toi. Le frigo a cru à un cambriolage à l'envers, bouffon.
#20-5 {heure}. Les adultes ont fini depuis longtemps, espèce d'improvisation.
#>60 {montant}, et tu vas quand même commander ce soir. On se connaît, connard.
#<6 {montant}. Tout ça pour ça. T'as l'ambition d'un ticket de caisse, abruti.
#x6 {n} fois ce mois-ci. Fais une liste, bordel. C'est un papier. Avec des mots.`,
  tabac: `{montant} au tabac. Le buraliste te salue bien bas.
!{montant}. L'État te remercie pour ton engagement.
!Le buraliste connaît ta tête, ton code et ton prochain passage.
#{montant}. T'es le mécène le plus con de ce pays, et l'État t'embrasse.
#Tu viens de payer pour sentir le cendrier ou pour gratter ta honte, abruti.
#x4 {n} fois ce mois-ci. À ce rythme, on te met en photo sur la porte, putain.`,
  vtc: `{montant}. Tes jambes demandent à quoi elles servent.
!Le bus passait. Il passe toujours. T'as juste regardé ailleurs.
!0-6 {heure}. Le chauffeur a baissé la musique pour réfléchir à ta vie.
!>25 {montant}. T'as payé la course ou une roue ?
#{montant} pour rester assis. T'es un colis, abruti. Même pas suivi.
#T'as deux jambes et une excuse. Devine laquelle marche, bouffon.
#0-6 {heure}. Même ton chauffeur a verrouillé les portes, espèce d'épave.
#>25 {montant}. À ce prix-là il aurait dû te border, connard.`,
  essence: `{montant} de plein. La voiture va bien. Toi, moins.
!{montant}. La pompe a tourné plus vite que tes neurones.
!>70 {montant}. T'as rempli le réservoir ou la citerne ?
#Ta caisse bouffe mieux que toi, abruti.
#{montant} pour aller tourner en rond et dire « y'avait du monde », putain.
#>70 {montant}. Le pompiste vient de réserver aux Maldives, pigeon.`,
  parking: `{montant} pour rien faire. Au même endroit.
!T'as loué dix mètres carrés à ta voiture. Elle vit mieux que toi.
#{montant} pour abandonner ta bagnole. T'as tourné vingt minutes pour finir par raquer, génie.
#Ta caisse a un loyer. Toi t'as juste l'air con.`,
  train: `{montant}. Et il aura du retard quand même.
!T'as payé pour regarder les gens tousser.
#{montant} pour voyager debout contre l'aisselle d'un inconnu. Magnifique, putain.
#T'as payé ton trajet. Le contrôleur est presque ému, bouffon.`,
  sapes: `Ton armoire vient d'appeler des renforts.
!Encore du tissu. T'as un seul corps, on a vérifié.
!Ça ira très bien avec ce que tu mettras jamais.
!>60 {montant}. Le mannequin en plastique avait l'air plus malin.
#{montant}, et demain tu remets le même pull, abruti.
#C'est pas la fringue le problème, champion. C'est le mec qui la paie.
#La vendeuse a dit « ça vous va super bien ». Elle est payée pour ça, gros naïf.
#T'as pas du style, t'as des tickets de caisse, bouffon.
#>60 {montant}. À ce prix-là, ça devrait s'enfiler tout seul et aller bosser à ta place, putain.`,
  tech: `Ton tiroir à câbles prépare un discours de bienvenue.
!T'en avais besoin. Comme du précédent.
!>100 {montant}. Dans deux ans, ce sera un presse-papier.
#{montant} pour avoir les mêmes notifications en plus net, abruti.
#T'as lu douze comparatifs pour acheter le plus cher. Quel génie, putain.
#>100 {montant}. L'appareil est intelligent. Fallait bien que quelqu'un équilibre.`,
  jeux: `Il ira rejoindre les autres. Ceux que t'as pas finis.
!Ta bibliothèque de jeux est un cimetière. T'as repris une concession.
#{montant}. Le seul boss que tu bats jamais, c'est ton budget, abruti.
#Tu vas y jouer deux heures et chialer sur les graphismes, bouffon.`,
  sortie: `{montant} de culture. On verra si ça prend.
!T'as payé pour t'asseoir dans le noir et regarder ton téléphone.
!>30 {montant}. T'as acheté la place ou le bâtiment ?
#{montant}. Et tu vas raconter la fin à tout le monde, enfoiré.
#Tu vas filmer tout le truc et jamais regarder la vidéo, abruti.`,
  coiffeur: `{montant}. Fais voir. Non, garde la capuche.
!T'as dit « juste les pointes ». Il a entendu « fais-toi plaisir ».
!T'as dit « c'est parfait » dans le miroir. T'as menti jusqu'au parking.
#{montant} pour hocher la tête et haïr en silence, comme un lâche.
#T'as montré une photo. Il a vu l'ampleur du chantier, champion.`,
  sport: `{montant} de sport. Le plus dur est fait : payer.
!T'as acheté la motivation. Elle est pas livrée avec.
#{montant}. T'as fait bosser que ton index, abruti.
#Le sac de sport va prendre racine dans l'entrée, comme le dernier, bouffon.`,
  shopping: `T'es entré « juste pour regarder ». On a vu.
!T'en avais pas besoin il y a dix minutes.
!Dans trois mois, t'en feras une annonce. « Jamais servi. »
!>50 {montant}. Le vendeur a fermé la caisse avec un petit sourire.
#{montant} pour un truc qui finira dans un tiroir avec sa pile morte, abruti.
#Le vendeur t'a vu entrer, il a dit « regarde, notre loyer » au stagiaire, putain.
#>50 {montant}. T'as la résistance d'un sac en papier sous la pluie, bouffon.`,
  rien: `{montant}. Ta carte n'a même pas eu le temps de dire non.
Bip. C'était {montant}. Au revoir, {montant}.
!T'as posé ton téléphone, et hop, plus pauvre. Magie.
!{montant}. Ton banquier vient de sourire sans savoir pourquoi.
!Ta carte bleue a demandé un numéro vert.
!0-5 {heure}. À cette heure-ci, même ton portefeuille devrait dormir.
!>80 {montant}. Ton banquier essaie une montre. Elle lui va super bien.
!<3 {montant}. T'as sorti le téléphone pour ça.
!x4 {n} fois ici ce mois-ci. Prends un casier, ça ira plus vite.
#{montant}. T'as réfléchi combien de temps ? Trois secondes ? Menteur.
#Bip, putain. T'as le sans contact plus rapide que le cerveau.
#Une loutre avec Apple Pay ferait moins de dégâts que toi, abruti.
#Ils ont dit « sans contact ». Ton cerveau l'a pris au mot, bouffon.
#Encore un paiement. T'es une fuite d'eau avec des baskets, bordel.
#Y'a des fontaines qui retiennent mieux l'argent que toi, connard.
#0-5 {heure}. Qu'est-ce que tu fous encore debout avec une carte bleue, abruti ?
#>80 {montant}. Ton banquier vient de verser l'acompte de sa montre. Merci qui ? Merci le con.
#>150 {montant}. J'ai cru à un piratage. Non, c'est juste toi, putain.
#<3 {montant}. Même tes conneries manquent d'ambition.
#x4 {n} fois ici ce mois-ci. Vends tes meubles et installe-toi, enfoiré.`,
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
  for (const [c, text] of Object.entries(PAYJ))
    for (const row of text.split('\n')) {
      const m = row.match(/^([!#]?)(?:(\d+)-(\d+) |>(\d+) |<(\d+) |x(\d+) )?(.+)$/),
        k = { '!': 1, '#': 2 }[m[1]] || 0;
      // Chaque niveau garde celui d'en dessous, jamais les phrases gentilles en Sans pitié
      if (k > lv || k < lv - 1) continue;
      L.push({
        c,
        text: m[7],
        ...(m[2] && { from: +m[2], to: +m[3] }),
        ...(m[4] && { min: +m[4] * 100 }),
        ...(m[5] && { max: +m[5] * 100 }),
        ...(m[6] && { n: +m[6] }),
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
    m = mToday().slice(0, 7);
  for (const t of liveList().slice(0, 300)) {
    const n = payKey(t.lbl);
    if (!n || unnamed(t)) continue;
    const s = (shops[n] ||= { n: 0 });
    if (t.d.slice(0, 7) === m) s.n++;
    if (s.c == null && !toCheck(t)) s.c = payTheme(t.cat);
  }
  return {
    ...payV,
    shops,
    ...(sample && S.ia !== false && { ask: { ton: vanTon(), tier: 'default' } }),
  };
}
