// Des morceaux qui s'emboîtent : un constat vrai, puis une chute. Chaque chute doit marcher après
// chaque constat de son thème. Avant le « = », les constats ; après, les chutes.
// « ! » : trash, « # » : sans pitié. {v} : le montant, {n} : le nombre de fois, {p} : la période.
const MIX = {
  alcool: `{v} d'alcool {p}.
{v} de verres {p}.
{n} fois à payer à boire {p}.
Rayon alcool {p} : {v}.
=
Et personne se souvient de ce que t'as raconté. Tant mieux.
Le barman a commencé à faire des projets.
T'as offert plus de verres que de cadeaux.
« Allez, le dernier. » Y'en a eu un avant. Et six après.
!T'as pas passé des soirées, t'as passé des commandes.
!Le seul truc que t'as retenu, c'est ton code.
!T'es entré pour un verre, t'es sorti avec le fonds de commerce.
!À ce prix-là, tu devrais avoir ton nom sur une banquette.
!Ils ont refait les toilettes. Y'a une plaque avec ton nom.
!T'as payé une tournée à des gens dont t'as pas le prénom.
!Ta dignité est restée au vestiaire. Elle avait pas de ticket.
!T'as dansé. Y'a des témoins. Ils ont porté plainte.
#T'as payé pour devenir plus con, et ça a marché, putain.
#T'as raconté ta vie à un poteau, et le poteau s'est barré, bordel.
#Et t'as encore dit « je t'aime » à un videur, abruti.
#Le videur t'a porté, le barman t'a facturé. Belle soirée de merde.
#Même le karaoké a demandé que t'arrêtes, espèce de catastrophe.`,
  gras: `{v} de fast-food {p}.
{n} passages au fast-food {p}.
Rayon gras {p} : {v}.
=
La borne de commande t'appelle par ton prénom.
Et « sans oignons », parce qu'il faut savoir se respecter.
T'as pris le menu maxi. Ton budget, lui, est mini.
T'as gardé les sauces. C'est ton seul placement.
!T'as plus de sachets de sauce que d'économies.
!T'as pris un supplément fromage. Le supplément dignité existait pas.
!Ta poêle est encore sous garantie. Et sous plastique.
!« Sur place ou à emporter ? » À emporter, avec la honte dans un petit sachet.
!Même la poubelle du resto te fait un signe de tête.
!T'as dit « c'est exceptionnel » à la même caissière que mardi.
#T'as commandé « comme d'habitude ». T'as une habitude au fast-food, abruti.
#Une patate coûte vingt centimes, bordel. Vingt. Centimes.
#T'as bouffé debout sur un trottoir comme un pigeon de luxe, merde.
#Le mec de la friteuse part en vacances avec ton fric, putain. Aucune carte postale.`,
  livraison: `{v} de livraison {p}.
{n} livraisons {p}.
{v} de repas livrés {p}.
{v} pour qu'on te monte à manger {p}.
=
Ta gazinière croit que t'as déménagé.
Les frais de service, c'est le prix pour pas te lever.
« Il arrive dans dix minutes. » Les pâtes aussi.
Le livreur a retenu ton code d'immeuble. C'est ton ami le plus régulier.
!T'as payé un vélo à quelqu'un, une frite à la fois.
!T'as suivi un petit point sur une carte. C'était ta soirée.
!Le livreur t'a vu en pyjama plus souvent que n'importe qui.
!Le resto est à trois cents mètres. T'as regardé les mètres, t'as dit non.
!T'as mis cinq étoiles au livreur. Lui, il t'en aurait mis deux.
#T'as la motivation d'une moquette, putain.
#Tu payes quelqu'un pour marcher, bordel. Marcher.
#Froid, écrasé, en retard, et t'as dit « nickel ». Pigeon de compétition.`,
  resto: `{v} de restaurant {p}.
{n} restos {p}.
{v} à table {p}, mais jamais la tienne.
=
« On divise ? » Et c'est toi qui avais pris une salade.
T'as photographié le plat. Fallait photographier l'addition.
La carafe d'eau, c'était ta seule bonne décision.
!« Juste une entrée. » Y'a eu un dessert. Et un café. Et du fromage.
!Dix-huit balles le burger, parce qu'il est posé sur une ardoise.
!T'as dit « c'est pour moi ». Personne a insisté. Personne.
!T'as payé un tiramisu dans un bocal. Dans un bocal.
!Tu mets des notes aux restos. Ton compte t'en a mis une aussi.
#Trois feuilles de roquette et t'as dit « ah ouais, quand même ». Quel con.
#Tu sais pas cuire du riz, mais t'as un avis sur la cuisson du poulpe, bordel.
#« Le vin, je vous laisse choisir. » T'es un danger public, putain.`,
  sapes: `{v} de fringues {p}.
{v} de sapes {p}.
Rayon sapes {p} : {v}.
{v} de vêtements {p}.
=
Et demain, tu remettras le même sweat.
Y'a encore l'étiquette sur celui d'avant.
La chaise de ta chambre n'en peut plus.
« C'est une pièce forte. » C'est un pull.
« Ça va avec tout. » Tu l'as mis avec rien, nulle part.
!T'as un look de millionnaire et le solde d'un parcmètre.
!T'es en tenue de tapis rouge. Tu vas chercher du pain.
!Ton style, c'est « soldes, dernier jour, panique ».
!T'as renouvelé ta garde-robe. Ta personnalité attend son tour.
!Ton placard est blindé. Ton compte est à poil.
#T'as acheté du blanc, putain. Du blanc. Toi.
#Tu t'habilles comme si t'allais quelque part. Tu vas nulle part, bordel.
#Ton placard déborde et t'oses dire « j'ai rien ». Mets un sac, abruti.`,
  vtc: `{v} de VTC {p}.
{n} trajets en VTC {p}.
{v} à l'arrière d'une berline {p}.
=
Le chauffeur connaît ta vie. Il avait rien demandé.
Le bus est passé. Il t'a vu monter. Il a rien dit.
La petite bouteille d'eau était offerte. C'est le seul truc.
!T'as payé pour regarder un bouchon de plus près.
!T'as dit qu'il pleuvait. Il pleuvait pas.
!Tu te déplaces comme une star. Personne attend à l'arrivée.
!T'as mis cinq étoiles au chauffeur. Lui, il a hésité.
#« Laissez-moi là, je finis à pied. » T'as jamais dit ça de ta vie, putain.
#De nuit, sous la pluie, tarif doublé. T'es un jackpot ambulant, bordel.`,
  abo: `{v} d'abonnements par mois.
{n} abonnements en même temps.
=
T'en regardes un. Les autres te regardent.
Le mois d'essai était gratuit. C'était il y a longtemps.
Tu payes pour avoir le choix, tu scrolles une heure et tu dors.
!T'as plus d'abonnements que d'abonnés.
!Ils comptent sur le fait que t'oublies. C'est tout leur plan, et c'est toi.
!Tu dis que tu vas résilier. Tu le dis très bien, d'ailleurs.
!Eux, au moins, ils sont payés tous les mois.
#T'engraisses des boîtes américaines en ronflant, putain.
#Résilier prend deux minutes. T'as jamais eu deux minutes, branleur.
#T'as refilé ton mot de passe à tout le monde, et c'est toi le pigeon qui paye.`,
  nuit: `{n} paiements après minuit {p}.
=
Le toi de minuit devrait plus avoir accès à la carte.
À cette heure-là, même les distributeurs ont honte.
!Rien de tout ça tiendrait devant un tribunal.
!Ton toi du matin a découvert les faits au réveil, comme un inspecteur.
!Après minuit, t'es plus un client, t'es une proie.
#T'as payé avec un œil fermé et le mauvais doigt, bordel.
#Ton cerveau était déjà au lit. Ta carte, non, putain.`,
  cafe: `{n} cafés {p}.
{v} de café {p}.
=
T'as ton prénom sur un gobelet. C'est déjà une carrière.
T'as payé la mousse plus cher que le fond.
!Ton prénom est mal écrit sur chaque gobelet. Même eux, ils s'en foutent.
!T'es pas plus réveillé. T'es juste fauché plus tôt.
!« Un petit café ? » C'est jamais petit, et c'est jamais un.
#De l'eau chaude et des grains, putain. T'as payé de l'eau chaude.`,
  boul: `{n} passages à la boulangerie {p}.
{v} de boulangerie {p}.
=
« Et avec ceci ? » Avec ceci, tout.
T'es venu pour une baguette. T'es reparti avec la vitrine.
Le quignon a jamais vu ta cuisine.
!La boulangerie a une enseigne neuve. De rien.
!« Ce sera tout ? » C'est jamais tout, avec toi.
#Pain au chocolat ou chocolatine, on s'en fout : t'as pris les deux, putain.`,
  grignote: `{n} petits trucs à grignoter {p}.
{v} de snacks et de canettes {p}.
=
Le distributeur t'a gardé la dernière rangée.
« J'ai pas faim. » Le ticket dit autre chose.
!Deux balles par-ci, deux balles par-là : t'as financé la machine.
!Ton repas équilibré, c'est une main sucrée, une main salée.
#Le distributeur a rien lâché, et t'as remis une pièce. Champion, putain.`,
  jeux: `{v} de jeux {p}.
Rayon jeux {p} : {v}.
=
Et tu rejoues toujours au même.
Ta bibliothèque est immense. Ton temps, non.
!Tes jeux en promo prennent la poussière en haute définition.
!Ton perso a une armure légendaire. Toi, t'as un jogging.
!« Gratuit, avec achats intégrés. » L'achat intégré, c'est toi.
#Un gamin t'a insulté en ligne, et t'as payé pour ça, bordel.
#T'as acheté une épée qui existe pas, putain. Avec du fric qui existe plus.`,
  tech: `{v} de matos {p}.
{v} de tech {p}.
=
L'ancien est dans un tiroir, avec tous les autres.
T'as lu quarante avis pour prendre le premier.
!« C'est un investissement. » Tu regardes des vidéos de chats dessus.
!C'est le dernier modèle. Jusqu'à jeudi.
!Un demi-millimètre plus fin. Comme ton compte.
#Une blinde pour recevoir les mêmes notifs, mais plus vite, abruti.`,
  sport: `{v} de sport {p}.
Rayon sport {p} : {v}.
=
La tenue est impeccable. Forcément, elle a jamais transpiré.
La salle te remercie de pas venir. Ça use moins les machines.
!T'as couru une fois. Derrière un bus.
!T'as signé pour un an. T'as tenu jusqu'au parking.
#Ta seule série, tu la regardes sur le canapé, putain.`,
  activites: `{v} de sorties {p}.
{n} activités {p}.
=
Au moins, t'as des photos. Floues, mais des photos.
Le pop-corn coûtait plus cher que le film. Comme toujours.
!T'as vécu. Ton compte, lui, a survécu.
!T'as tout filmé. Tu regarderas jamais.
#Huit balles la bouteille d'eau, et t'as dit « ça va encore ». Non, bordel.`,
  voyage: `{v} de voyage {p}.
=
T'es parti te vider la tête. Ton compte a suivi.
T'as ramené un magnet. Un très, très cher magnet.
!T'es parti te retrouver. T'as trouvé un buffet à volonté.
!« C'était pas cher, sur place. » On a le relevé, sur place.
#Une fortune pour scroller le même téléphone, mais au soleil, putain.`,
  trajets: `{v} de trajets {p}.
{v} de billets {p}.
=
Toi, t'as eu du retard. Le prélèvement, non.
!T'as payé un siège. T'as eu l'accoudoir de quelqu'un d'autre.
#Réservé la veille, payé triple. T'es un putain de visionnaire.`,
  route: `{v} de plein et de parking {p}.
=
Ta voiture mange mieux que toi.
Le parking coûtait plus cher que ce que t'allais faire.
!Tu roules sur la réserve. Dans tous les sens du terme.
#T'as tourné vingt minutes pour payer l'horodateur quand même, bordel.`,
  maison: `{v} pour la maison {p}.
=
T'es venu pour une ampoule. T'es reparti avec une plante.
!Encore un coussin. Plus personne peut s'asseoir.
#Trois heures sur un meuble, une vis en trop, et il penche. Bravo, putain.`,
  animaux: `{v} pour ton animal {p}.
=
On a vérifié : il compte pas rembourser.
!Il dort dans ton lit, il mange ta paie, et il te regarde de haut.
#T'as pris le panier de luxe et il dort dans le carton, bordel.`,
  livres: `{v} de livres {p}.
=
T'as lu toutes les quatrièmes de couverture. C'est un début.
!Tu les poses bien en vue. C'est déjà de la culture.
#T'es page 12 depuis des mois, putain. Assume.`,
  courses: `{v} de courses {p}.
{n} passages en caisse {p}.
=
T'es venu pour des œufs. T'es reparti sans œufs.
Tu fais les courses le ventre vide, ça se lit sur le ticket.
!« J'ai pris que l'essentiel. » Trois sortes de chips, donc.
#T'as oublié le seul truc que t'étais venu chercher, abruti.`,
  sage: `Tu dépenses moins que tu gagnes.
Il te reste de l'argent.
T'es dans les clous.
=
Ton banquier a affiché ton relevé dans son bureau. En bien.
C'est tellement propre que j'ai cru à un bug.
Continue, on va finir par te demander des conseils.
!J'avais une vanne prête. Elle est partie pleurer.
!T'es la raison pour laquelle mes blagues sont au chômage.
!C'est chiant, mais c'est solvable.
#Putain, un adulte. Y'en a un. Personne bouge.
#T'es d'un sérieux, bordel. J'ai plus de métier.
#Je t'insulte par principe : espèce de gestionnaire.`,
};
// Phrases à trous : une ligne au hasard dans chaque liste, toutes les combinaisons se tiennent.
// [niveau, modèle, listes]
const GABARITS = [
  [
    1,
    "T'as la discipline {a}, la carte bleue {b} et le solde {c}.",
    `d'un pigeon en terrasse
d'un gosse sous sucre
d'un chat sur un clavier
d'un hamster dans sa roue
d'un raton laveur dans une benne
d'un trampoline
d'un stagiaire un vendredi à 17 h
d'un groupe de discussion à 400
d'une girouette
d'un labrador en vacances`,
    `d'un émir
d'un héritier
d'un ministre
d'un footballeur
d'une rockstar
d'un casino
d'une star de la télé
d'un armateur grec`,
    `d'un parcmètre
d'une tirelire cassée
d'une cabine téléphonique
d'un ticket à gratter perdant
d'un chariot sans jeton
d'une fontaine à sec
d'un distributeur vandalisé
d'un Monopoly sans billets`,
  ],
  [
    0,
    'Toi : « {a} » Ta carte : « {b} »',
    `Cette semaine, je fais gaffe.
C'était en réduction.
J'en avais besoin.
Je le mérite.
C'est la dernière fois.
Je regarde juste.
C'est pas si cher.
On n'a qu'une vie.`,
    `Bip.
Et voilà, ça recommence.
Mort de rire.
Appelle-moi un avocat.
Tu dis ça à chaque fois.
Je note, pour le procès.
Tiens-moi la main.
Je démissionne.`,
  ],
  [
    1,
    'Ton argent a laissé un mot : « {a} » {b}',
    `Ne me cherche pas.
J'ai rencontré quelqu'un.
Je mérite mieux.
C'est pas moi, c'est toi.
Je suis chez le voisin. Lui, il me plie.
On voulait pas les mêmes choses.
J'ai pris le chargeur.`,
    `Signé : ta paie.
L'encre était encore fraîche.
Il a même pas claqué la porte.
Trois jours de vie commune.`,
  ],
  [
    2,
    "Félicitations, {a}. T'as {b}, et {c}.",
    `espèce de génie
champion
grand stratège
l'artiste
capitaine
mon salaud
professeur`,
    `vidé ton compte sans même t'en souvenir
battu ton record de conneries
transformé une paie en anecdote
payé plein pot avec le sourire
réussi à t'arnaquer toi-même`,
    `personne t'a aidé, bordel
t'as même pas honte, putain
tu vas recommencer demain, abruti
t'appelles ça un plan, merde
le pire, c'est que t'es à jeun, putain`,
  ],
  [
    2,
    '{a}, va. {b}',
    `Espèce de tirelire sans fond
Tête de découvert
Moule à crédit
Distributeur sur pattes
Pigeon homologué
Ministre du gaspillage
Crevard de luxe
Sac à promos
Porte-monnaie troué
Touriste du compte en banque
Soldeur de l'extrême`,
    `Et je reste poli, bordel.
Je le dis avec affection, putain.
Et encore, c'est le mot gentil.
Tu l'as pas volé. Enfin si, à toi-même.
Fallait pas me demander d'être honnête, merde.`,
  ],
];
// Courtes, sans chiffre, faites pour finir en story
const AFFICHES = `« Je gère. » Extrait du film catastrophe.
T'as un bon fond. Dommage que ce soit celui de ton compte.
Le 2 du mois : roi du monde. Le 20 : expert en coquillettes.
T'as pas de problème avec l'argent. C'est lui qui a un problème avec toi.
Ta banque t'envoie des notifs. C'est pas de l'amour, c'est de l'inquiétude.
L'argent part, les souvenirs restent. Sauf que t'as pas de souvenirs non plus.
T'as investi en toi-même. Le marché a réagi. Il a eu peur.
T'es pas dépensier. T'es généreux avec des inconnus qui ont un terminal.
Ta tirelire sonne creux. Toi aussi, quand on te demande pourquoi.
Tu lis tes comptes comme un horoscope : tu gardes que ce qui t'arrange.
On a cherché tes économies. On a retrouvé un jeton de caddie.
!La banque a cru à un vol de carte. Non, c'est juste ta personnalité.
!On a montré ton relevé à une IA. Elle veut redevenir une calculatrice.
!Quelqu'un utilise ta carte sans réfléchir. On a vérifié, c'est toi.
!T'as réussi un truc rare : être à la fois le voleur et la victime.
!Ton budget est mort comme il a vécu : ignoré.
!Si t'étais une entreprise, tu ferais la une. Page faillites.
!T'as tellement de petits plaisirs que ça fait un gros problème.
!Tu veux un placement sans risque ? Place ta carte dans un tiroir.
!Tu mets de côté, oui : les problèmes, les mails et la réalité.
!Les pickpockets te laissent un mot d'encouragement.
!Ton livret a signalé ta disparition.
!Personne t'a forcé. C'est ça, le plus beau.
!T'es l'ami préféré de tout le monde le 1er du mois. Juste le 1er.
!Ton banquier lit ton relevé à ses collègues le vendredi. C'est leur série.
!T'as pas jeté l'argent par les fenêtres. T'as ouvert, il est parti tout seul.
!Relation toxique : tu payes, il fait bip, et tu reviens.
!Ton épargne, c'est comme les ovnis. Des témoignages, aucune preuve.
!T'as appris la valeur de l'argent. En le regardant partir.
#T'as le sens des affaires d'une moule. Et encore, la moule, elle ferme.
#Même le Monopoly t'aurait foutu dehors, putain.
#T'es pas dans le rouge, t'es dans le n'importe quoi, bordel.
#J'ai vu des incendies mieux gérés que ton mois.
#T'as un don. Rends-le.
#Si t'avais un euro par connerie, t'aurais enfin une épargne, putain.
#Ton relevé devrait être interdit aux moins de 18 ans.
#Lâche cette carte, bordel. Elle a rien fait.
#La preuve vivante qu'on peut échouer en plusieurs fois sans frais.
#À ta place, j'aurais honte. Mais t'es à ta place, et visiblement non.
#Un hamster avec une carte aurait au moins acheté des graines, merde.
#C'est pas « se faire plaisir », c'est se faire avoir en boucle, champion.
#Ton avenir financier a laissé un vocal. C'est juste quelqu'un qui pleure.
#On t'a filé un cerveau et une carte. T'utilises la carte.
#T'as touché le fond, et t'as demandé s'il y avait un sous-sol, bordel.
#Ton budget a tenu moins longtemps qu'un yaourt ouvert. Putain de yaourt.
#Y'a des fuites d'eau qui gèrent mieux que toi.
#J'ai demandé de l'aide à un autre algorithme. Il a ri, ce connard.
#T'as payé. T'as pas réfléchi. T'as repayé. Quel poète.
#Respire un coup. Non, pas avec la carte à la main, bordel.
#Tu me demandes d'être méchant et tu me mâches le boulot, abruti.
#Bravo. Vraiment. C'est de la merde, mais bravo.
#T'es une œuvre de charité, sauf que t'aides que des multinationales, putain.
#T'as la lucidité d'un parpaing et la carte bleue d'un prince. Quel mélange de merde.
#Tes finances, c'est un accident au ralenti, et t'as pris du pop-corn, abruti.
#Personne t'a jeté un sort. C'est juste toi, tous les jours, putain.
#T'as pas de plan, t'as pas de marge, mais t'as des points de fidélité. Merde alors.`;

const mixLv = x => (x[0] === '!' ? [1, x.slice(1)] : x[0] === '#' ? [2, x.slice(1)] : [0, x]);
const mixSplit = Object.fromEntries(
  Object.entries(MIX).map(([k, t]) => {
    const [a, b] = t.split('\n=\n');
    return [k, [a.split('\n'), b.split('\n').map(mixLv)]];
  }),
);
/** [centimes, nombre de fois] d'un thème sur la période affichée. */
const mixNums = (k, F) =>
  k === 'abo' ? [F.abo, F.ab.length] : k === 'nuit' ? [0, F.nuit] : F.hab[k] || [0, 0];
/** Les constats vrais d'un thème, avec leurs chiffres. */
function mixFacts(k, F) {
  const [v, n] = mixNums(k, F);
  return mixSplit[k][0]
    .filter(x => (!/\{v\}/.test(x) || v >= 1500) && (!/\{n\}/.test(x) || n >= 3))
    .map(x => x.replace('{v}', fcap(v)).replace('{n}', n).replace('{p}', F.per));
}
/** Un constat au hasard devant chaque chute des thèmes qui concernent la personne. */
function mixLines(F, H) {
  return Object.keys(MIX).flatMap(k => {
    if (!H.on[k] || (k === 'courses' && H.on.dehors)) return [];
    const L = mixFacts(k, F);
    return L.length ? mixSplit[k][1].map(([lv, t], i) => ['m' + k + i, tuJoin(L, t), lv, 2]) : [];
  });
}
/** Les phrases à trous et les affiches : elles supposent toutes qu'on dépense trop. */
function mixAny(H) {
  if (!H.on.claque) return [];
  return [
    ...AFFICHES.split('\n').map((x, i) => {
      const [lv, t] = mixLv(x);
      return ['A' + i, t, lv, 1];
    }),
    ...GABARITS.flatMap(([lv, t, ...lists], g) => {
      const L = lists.map(x => x.split('\n'));
      // Deux tirages par modèle, repérés par leur premier morceau : il ne revient pas de sitôt
      return [0, 1].map(() => {
        const i = Math.floor(Math.random() * L[0].length),
          w = [L[0][i], ...L.slice(1).map(rnd)];
        return ['g' + g + '.' + i, t.replace(/\{(\w)\}/g, (x, c) => w['abc'.indexOf(c)]), lv, 1.5];
      });
    }),
  ];
}
