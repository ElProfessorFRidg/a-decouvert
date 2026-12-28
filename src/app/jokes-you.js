// Phrases sur des faits précis : cet endroit, cette heure, cette journée, cette paie. Même écriture
// que `MIX` : les constats, « = », puis des chutes qui marchent après chacun. Chaque chute doit faire
// rire : un constat sec du genre « Relis le chiffre. » n'a pas sa place ici.
const TU = {
  der: `{m}, {v}, {q}.
{Q}, {v} : {m}.
=
Ta carte a même pas eu le temps de dire non.
C'était bien, au moins ? Ton compte, lui, a pas kiffé.
Je dis rien. Je garde ça pour le procès.
!T'as mis plus de temps à choisir ta dernière série.
!Et là t'ouvres l'app comme si c'était quelqu'un d'autre.
!Au moment du bip, ton banquier a senti un courant d'air.
!Le terminal a affiché « accepté ». Il aurait dû appeler quelqu'un.
!T'as résisté à fond. Pendant au moins une seconde.
#T'as la volonté d'un flan, putain.
#Un poulpe avec une carte aurait réfléchi plus longtemps, abruti.
#T'avais UN truc à faire : rien. Et même ça, tu le foires, bordel.
#Ton cerveau était en pause clope, ta carte a pris les commandes. Quel duo de merde.`,
  fid: `{m}, {n} fois en 30 jours.
{n} fois {m} en 30 jours, {v}.
=
Y'a des couples qui se voient moins que ça.
À ce stade, t'es sur la photo de groupe du personnel.
Demande un double des clés, ce sera plus simple.
!T'es plus un client, t'es du mobilier.
!C'est ta relation la plus sérieuse, et y'a un terminal au milieu.
!Quand tu pars en vacances, ils font un plan social.
!C'est plus un endroit, c'est ta garde alternée.
!Le jour où tu viens pas, ils baissent le rideau en signe de deuil.
!Le patron a mis ta photo dans son bureau. À côté de son bateau.
#Y'a des employés qui y vont moins que toi, putain. Et eux, on les paye.
#Prends un badge, abruti, tu fais déjà les horaires.
#Ils t'aiment pas. Ils aiment ta carte, espèce de pigeon.
#Même un boomerang revient moins souvent, bordel.`,
  rythme: `{m} : {v} en 30 jours. À ce rythme, {x} par an.
=
Eux, ils ont un business plan. C'est toi.
T'as pas acheté des trucs, t'as adopté une entreprise.
!Et tu te demandes qui a payé leur nouvelle enseigne.
!T'aurais pu partir au soleil. T'as envoyé le patron à ta place.
!T'es pas client, t'es actionnaire. Mais sans les actions.
#À ce prix-là ils te doivent une statue, putain. Avec le pigeon dessus.
#Et t'oses dire que t'as pas les moyens de partir, bordel.
#T'es leur retraite complémentaire, abruti.`,
  paie: `La moitié de ta dernière paie est partie en {n} jours.
{n} jours. C'est ce qu'a tenu la moitié de ta paie.
=
Un yaourt ouvert tient plus longtemps.
Elle avait même pas fini de défaire ses valises.
!Même un braquage s'étale un peu plus.
!T'as pas une paie, t'as une avance sur tes conneries.
!Elle est pas passée sur ton compte, elle a fait une escale.
!Ton patron croit te payer. En vrai, il finance tout le quartier.
#Doucement, bordel, c'est pas un concours.
#T'as reçu un salaire et t'as cru que c'était un défi, abruti.
#Y'a des glaçons en plein mois d'août qui se défendent mieux, putain.`,
  apres: `Ta paie est arrivée {q}. Le même jour : {m}, {v}.
=
T'as laissé le virement atterrir, au moins ?
Elle avait encore son manteau sur le dos.
!T'attendais derrière la porte avec un filet, ou quoi ?
!La banque a pas eu le temps de dire « bonjour ».
!Un labrador attend plus longtemps devant sa gamelle.
#T'es parti au bip comme un lévrier, abruti.
#Zéro préliminaire, putain. Direct à la caisse.`,
  heures: `{v} {x} en 30 jours, c'est {h} de boulot.
=
Repenses-y demain, quand ton réveil sonnera.
En gros, t'es bénévole.
!T'as pointé pour ça. Badge, pause café, et tout.
!T'aurais pu rester au lit et arriver au même solde.
!Ton patron te paye, et toi tu fais juste passer.
!T'as supporté tes collègues tout ce temps pour finir comme ça.
#T'as fait des heures sup pour tes propres conneries, abruti.
#T'as vendu tes matinées au kilo, putain. Et t'as demandé un sac.`,
  jour: `Ton jour le plus cher, c'est le {d} : {v} en moyenne, hors factures.
Le {d}, tu claques {v} en moyenne. C'est ton pire jour.
=
Les six autres essaient de rembourser.
Ta carte a posé un jour de repos. Refusé.
!Ce jour-là, les commerçants mettent une chemise propre.
!Six jours d'humain, un jour de sultan.
!Faudrait l'interdire. Le jour, ou toi.
#Reste couché, putain. Ça coûtera moins cher à tout le monde.
#Ton cerveau a un jour de repos par semaine. On vient de trouver lequel, abruti.`,
  heure: `{n} paiements entre {h} et {x} en 30 jours.
=
Mets une alarme. Pour dire non.
À cette heure-là, ta volonté est partie chercher du pain.
!Un coucou suisse, mais qui perd de l'argent.
!Les commerçants règlent leur montre sur toi.
!Y'a les heures creuses, les heures pleines, et l'heure du pigeon.
#T'es programmé comme une machine à laver, abruti. Et tu sors essoré.
#La même connerie à la même heure, putain. Même les trains t'envient.`,
  hausse: `{X} : {v} en 30 jours, {n} % de plus que les 30 d'avant.
=
Si c'était un placement, tu serais un génie.
Enfin une courbe qui monte. Dommage que ce soit celle-là.
!T'as vu la limite, et t'as pris de l'élan.
!T'avais dit « je me calme ». T'as pas précisé quand.
!Belle progression. Dans le sens du mur.
#T'as vu le mur et t'as klaxonné, putain.
#T'apprends rien, abruti. Mais t'apprends de plus en plus cher.`,
  baisse: `{X} : {v} en 30 jours, {n} % de moins que les 30 d'avant.
=
Tu te sens bien ? Assieds-toi, on arrive.
Rien à dire. Et crois-moi, j'ai cherché.
!T'es qui, et qu'est-ce que t'as fait de l'autre ?
!J'avais une vanne prête. Tu me casses mon métier.
!Ton banquier a imprimé la page. Il l'a encadrée.
#Putain, t'as écouté. Je sais plus quoi faire de mes mains.
#Bien joué, enfoiré. Ça me coûte de le dire.`,
  gros: `Ton plus gros achat shopping en 30 jours : {m}, {v}.
=
Dans six mois il sera sur Vinted, « jamais servi ».
Il te rend heureux, ou il attend dans son carton ?
!T'as dit « allez ». On sait que t'as dit « allez ».
!Tu vas raconter que c'était en promo. À tout le monde. Longtemps.
!T'as appelé ça un investissement. Les vrais investisseurs ont pleuré.
#Et ton doigt a même pas tremblé, putain.
#J'espère que ça fait le café et le ménage, bordel.`,
  record: `{D} : {n} paiements, {v} en une seule journée.
=
Il s'est passé quoi, t'avais une liste ?
Les autres appellent ça un déménagement. Toi, un {x}.
!Cette journée mérite son documentaire. Avec une voix grave.
!Dès que t'avais une main libre, t'as payé un truc.
!Ta carte a fini la journée avec un claquage.
#T'avais perdu un pari, ou quoi, bordel ?
#La banque a cru à un vol de carte. Le voleur aurait eu honte, putain.`,
  mini: `{m}, {v}. Par carte.
=
Grand seigneur.
T'as gardé le ticket pour les impôts ?
!T'as réveillé une banque entière pour ça.
!Quelque part, un serveur a chauffé pour {v}.
!Et t'as hésité à le faire en trois fois sans frais.
#T'as pas une pièce, bordel ? Une seule ? Fouille le canapé.
#Le bip a coûté plus cher que le truc, abruti.`,
  suite: `{n} jours d'affilée avec au moins une dépense.
=
Ta carte a pas eu un seul jour de repos. Elle a appelé un syndicat.
Tes applis de sport rêvent d'une série pareille.
!C'est le seul truc que t'as réussi à tenir aussi longtemps.
!Même les machines à sous font des pauses.
!Si t'avais mis ça dans la guitare, tu remplirais des stades.
#T'es infatigable, putain. Dommage que ce soit dans la connerie.
#Pas un jour d'absence. À l'école, on t'a jamais vu comme ça, abruti.`,
  zero: `{n} jours sans lâcher un centime sur les 30 derniers.
=
T'étais dans une grotte ?
Ta carte a cru que tu l'avais quittée. Elle avait déjà refait sa vie.
!T'avais perdu ta carte, ou t'as grandi ?
!Les commerçants ont organisé une battue pour te retrouver.
#Putain, bravo. Je suis presque ému.
#J'ai rien à te reprocher là-dessus, et ça me fait chier.`,
  part: `{n} % de ton argent part en {x}.
=
Le reste se bat pour les miettes.
Au moins, on sait qui commande.
!C'est plus un budget, c'est une religion.
!Dessine-le en camembert : y'a plus de camembert.
!Ton argent a pas des postes de dépense, il a une obsession.
#Tous tes œufs dans le même panier, et tu t'es assis dessus, abruti.
#C'est plus un poste de dépense, c'est une putain de prise d'otage.`,
  duel: `En 30 jours : {v} {a}, {w} {b}.
{v} {a}. {w} {b}. En 30 jours.
=
Match terminé. L'arbitre a pleuré.
Les priorités sont en tongs.
!Tu vois le problème, ou je fais un dessin ?
!Un adulte aurait inversé les deux. On en cherche un.
!C'est pas un match, c'est une agression.
#Relis les deux chiffres et va prendre l'air, abruti.
#C'est le monde à l'envers, et c'est toi qui l'as retourné, putain.`,
  prel: `{m} : {v} par mois, donc {x} par an.
=
T'as oublié qu'il existait. Lui, jamais.
Il a une meilleure situation que toi.
!Il bosse la nuit, le dimanche, et pendant que tu lis ça.
!C'est ton coloc le plus discret. Il paye rien non plus.
!Tu vas résilier demain. Comme demain dernier.
#Il se sert dans ta poche à date fixe, putain, et toi tu lui tiens la porte.
#Tu le nourris mieux que ton frigo, abruti.`,
  tard: `{D}, {h} : {m}, {v}.
=
Le toi du matin demande des explications.
À cette heure-là, même les réverbères te jugeaient.
!Aucune bonne histoire commence comme ça. Aucune finit bien non plus.
!Personne t'a obligé. Personne t'a retenu non plus.
!Le mec du terminal a hésité à te border.
#Qui t'a laissé sortir avec ta carte, bordel ?
#T'étais frais, hein. Frais comme un poisson de mardi, putain.`,
  double: `{m}, {n} fois dans la même journée, {q}.
=
T'avais oublié un truc ? Ta dignité, peut-être.
Ils avaient même pas eu le temps de parler de toi.
!La première fois, c'est un besoin. La deuxième, c'est un appel à l'aide.
!Ils ont baissé les yeux à ta place.
!T'es revenu tellement vite que ta chaise était encore chaude.
#T'es revenu, putain. T'es vraiment revenu.
#Même un pigeon change de trottoir entre deux miettes, abruti.`,
  rafale: `{D}, {n} paiements entre {h} et {x}.
=
Belle soirée. Relevé moins beau.
On dirait un électrocardiogramme.
!C'est pas une soirée, c'est une reconstitution judiciaire.
!Le dernier paiement a été fait par quelqu'un qui te ressemble vaguement.
!Chaque bip, t'as dit « c'est moi qui régale ». Personne a lutté.
#T'as mitraillé le terminal comme un forcené, bordel.
#Ton ange gardien a posé sa dém à la moitié, putain.`,
  annee: `{v} {x} depuis janvier.
=
Par petits bouts, ça faisait moins peur, hein.
Garde ce chiffre pour toi. Vraiment.
!Y'a des scooters qui coûtent moins cher. Et eux, ils avancent.
!L'an prochain, tu rediras « je vais faire attention ». On filmera.
!Mis en pièces d'un euro, ça t'écrase un pied.
#Voilà où elles sont passées, tes vacances, abruti.
#T'as pas eu une année, t'as eu une fuite d'eau, putain.`,
  serre: `Il te reste {v} pour {n} jours. Ça fait {x} par jour.
=
Les coquillettes s'échauffent en coulisses.
C'est jouable. Avec quelqu'un d'autre.
!Bienvenue à Koh-Lanta, version studio.
!Ça fait un sandwich par jour. Un petit. Sans rien dedans.
!C'est le moment de te rappeler que t'as des amis qui cuisinent.
#Une connerie de plus et tu manges du vent, putain.
#À ce prix-là, t'as le droit de respirer, abruti. Par le nez.`,
  large: `Il te reste {v} pour {n} jours. Ça fait {x} par jour.
=
Tout va bien. C'est là que ça devient inquiétant.
T'es dans les temps. Fais pas le malin.
!T'as de la marge. C'est là que t'es le plus dangereux.
!Je te connais : dans ta tête, c'est déjà dépensé.
#Pas mal. Je te laisse deux jours pour tout niquer.
#Touche à rien, bordel. Pose les mains sur la table.`,
};
// Les mêmes faits, avec des chutes qui ne marchent que pour ce genre d'endroit. `une` : après un
// passage, `fois` : après plusieurs.
const TU_LIEU = {
  alcool: {
    une: `« Un verre et je rentre. » Le verre avait des amis.
!T'as payé pour crier dans l'oreille de quelqu'un qui entendait rien.
!T'as refait le monde. Il est revenu à la normale à la fermeture.
!T'as expliqué la vie à un inconnu. Il cherchait juste les toilettes.
#T'as dansé comme une imprimante qui bourre, putain.
#T'as chanté faux et payé juste, abruti.`,
    fois: `Le barman connaît la fin de toutes tes histoires.
!Ton tabouret a pris la forme. Toi aussi.
!Le barman sert dès qu'il entend tes pas.
!T'as une ardoise, une chaise et un surnom. T'aimeras pas le surnom.
#Le barman te demande plus « comme d'hab », il soupire, putain.
#Ils te font la fermeture ET l'inventaire, abruti.`,
  },
  gras: {
    une: `T'avais des pâtes chez toi. Elles l'ont appris par le relevé.
!« Vous voulez la grande frite ? » T'as pas laissé finir la phrase.
!Le menu était pour une personne. T'as pris ça comme une insulte.
!T'as demandé un Coca light, pour l'équilibre.
#T'as léché le papier du burger, putain. On le sait tous.
#Dix nuggets, zéro honte, abruti.`,
    fois: `Ton frigo a vu quelqu'un d'autre. Il comprend.
!La borne te propose plus le menu, elle te demande si ça va.
!T'as plus de sauces dans ton tiroir que de couverts.
!Ils ont gardé le jouet du menu enfant. Ils savent.
#Même la friteuse prend des vacances, bordel. Pas toi.
#T'es à un menu de passer employé du mois, abruti.`,
  },
  livraison: {
    une: `T'as payé quelqu'un pour monter des frites froides. Chaud.
!T'as mis un pantalon pour ouvrir. C'était ton effort du jour.
!« Laissez devant la porte. » Pour pas qu'il voie dans quel état t'es.
#Il a pédalé sous la pluie pendant que t'étais couché en caleçon, pacha de merde.`,
    fois: `Le livreur a ta sonnette dans les doigts.
!Le livreur t'a mis dans ses contacts. À « loyer ».
!Ta cuisine est neuve. À revendre, c'est un argument.
!Il monte, tu grossis ses pourboires, il achète un scooter. Belle histoire.
#Le mec connaît mieux ton palier que toi, putain.
#Tes casseroles ont porté disparu leur propriétaire, abruti.`,
  },
  sapes: {
    une: `Tu l'as essayé une fois. Devant le miroir. C'était son grand jour.
!Demain, t'auras toujours « rien à te mettre ».
!Sur le mannequin, c'était bien. Le mannequin avait pas ta démarche.
#Et tu vas le porter pour aller chercher un kebab, putain.`,
    fois: `Ton placard ferme plus. Ton compte, bientôt.
!Le vigile te suit plus. Il te salue.
!T'as une tenue pour chaque occasion. Il te manque les occasions.
#Ta chaise porte plus de fringues que toi, bordel.`,
  },
  vtc: {
    une: `Dix minutes à pied. T'as regardé tes jambes, elles ont dit non.
!Le chauffeur a mis la radio pour plus t'entendre.
!T'as claqué la portière comme une star. Devant personne.
#Tes baskets de course ont tout vu depuis le placard, abruti.`,
    fois: `Tes jambes ont demandé à quoi elles servaient.
!T'as plus de chauffeurs qu'un président. Et moins de rendez-vous.
!Le bus a demandé de tes nouvelles.
#Marche, putain. Un pied, puis l'autre. Les bébés y arrivent.`,
  },
  cafe: {
    une: `C'est de l'eau chaude avec un prénom mal écrit dessus.
!T'as pris la grande taille pour une toute petite journée.
#T'as payé la mousse, bordel. De l'air. T'as acheté de l'air.`,
    fois: `T'as pas une carte de fidélité, t'as un contrat.
!La machine à café a une photo de toi. Elle prie devant.
!Tu bois ton loyer en gobelets.
#Achète une cafetière, abruti. Elle, au moins, elle te supporterait gratos.`,
  },
  boul: {
    une: `Une baguette, t'avais dit. La vitrine a pas survécu.
!« Et avec ceci ? » Cette phrase te ruine.
#T'as fini le croissant avant la porte, putain. Y'a des miettes, on a suivi.`,
    fois: `La boulangère prépare le sachet dès que tu tournes au coin.
!La boulangère a refait sa cuisine. Y'a un carreau à ton nom.
#T'es à un éclair de faire partie de la fournée, abruti.`,
  },
  jeux: {
    une: `T'en as vingt pas finis. Bienvenue au vingt et unième.
!Trois heures de téléchargement, dix minutes de jeu. Classique.
#Ton perso est riche, beau et fort. L'un de vous deux s'est fait avoir, abruti.`,
    fois: `Ton perso a un meilleur niveau de vie que toi.
!T'es pas joueur, t'es la monnaie du jeu.
#T'as fini aucun jeu, mais t'as mis ton compte KO, putain.`,
  },
};
// Thème : [avec « de », seul]. Les familles à part, pour la part du total.
const TU_NOM = {
    alcool: ["d'alcool", 'Alcool'],
    gras: ['de fast-food', 'Fast-food'],
    livraison: ['de livraison', 'Livraison'],
    resto: ['de resto', 'Resto'],
    sapes: ['de fringues', 'Fringues'],
    vtc: ['de VTC', 'VTC'],
    cafe: ['de café', 'Café'],
    boul: ['de boulangerie', 'Boulangerie'],
    grignote: ['de snacks', 'Snacks'],
    jeux: ['de jeux', 'Jeux'],
    tech: ['de tech', 'Tech'],
    activites: ['de sorties', 'Sorties'],
    sport: ['de sport', 'Sport'],
    livres: ['de livres', 'Livres'],
    courses: ['de courses', 'Courses'],
  },
  TU_PART = {
    bouffe: 'bouffe',
    soiree: 'soirées',
    transport: 'transports',
    shopping: 'shopping',
    loisirs: 'loisirs',
  },
  TU_DUEL = [
    ['alcool', 'courses'],
    ['gras', 'courses'],
    ['livraison', 'courses'],
    ['alcool', 'sport'],
    ['gras', 'sport'],
    ['sapes', 'livres'],
    ['jeux', 'sport'],
  ],
  // Remplir son frigo, prendre le train, courir ou lire : rien à se reprocher
  TU_SAGE = new Set(['courses', 'trajets', 'route', 'sport', 'livres', 'maison', 'animaux']),
  TU_OK = c => c === 'en_ligne' || c === 'shop_autre' || !!HAB_CAT[c]?.some(h => !TU_SAGE.has(h));
const tuParts = Object.fromEntries(
  Object.entries(TU).map(([k, t]) => {
    const [a, b] = t.split('\n=\n');
    return [k, [a.split('\n'), b.split('\n').map(mixLv)]];
  }),
);
const lieuParts = Object.fromEntries(
  Object.entries(TU_LIEU).map(([k, o]) => [
    k,
    Object.fromEntries(Object.entries(o).map(([w, t]) => [w, t.split('\n').map(mixLv)])),
  ]),
);
// Un caviste n'a pas de barman et une pizzeria pas de nuggets : seulement les endroits où tout colle
const TU_OU = {
  bar: 'alcool',
  boite: 'alcool',
  fastfood: 'gras',
  livraison: 'livraison',
  vetements: 'sapes',
  vtc: 'vtc',
  cafe: 'cafe',
  boulangerie: 'boul',
  jeux_achat: 'jeux',
};
const TU_QUAND = { der: 'une', tard: 'une', fid: 'fois', double: 'fois' };
const tuHour = h => `${h % 24} h`;
/** [genre, clé, valeurs] de chaque fait vrai là, tout de suite. `ia` : à dire encore vrai dans trois jours. */
function tuFacts(F, H, ia = false) {
  const L = [],
    A = (k, id, o) => L.push([k, id, o]),
    now = new Date(),
    td = dkey(now),
    back = n => dkey(addD(now, -n)),
    name = t => {
      const n = TU_OK(t.cat) && recatName(t);
      return n && n.length <= 26 ? n : '';
    },
    // Manger le midi en semaine, c'est se nourrir
    lunch = t => grp(t.cat) === 'bouffe' && isMidi(t),
    fun = t => t.amt < 0 && !t.demo && VANG.has(grp(t.cat)),
    day = t => E.effDate(t),
    at = t => (t.noTime ? '' : `${+t.d.slice(11, 13)} h ${t.d.slice(14, 16)}`),
    when = d => {
      const n = E.dayDiff(td, d);
      if (n > (ia ? 3 : 6)) return `le ${dShort(d)}`;
      if (!ia && n <= 1) return n < 1 ? "aujourd'hui" : 'hier';
      return dLong(d).split(' ')[0];
    },
    X = TX.filter(t => t.amt < 0 && !t.demo && !isTr(t.cat) && day(t) >= back(29) && day(t) <= td),
    M = X.filter(fun),
    P = TX.filter(t => fun(t) && day(t) >= back(59) && day(t) < back(29)),
    sum = L => L.reduce((a, t) => a - t.amt, 0),
    of = (L, k) => sum(L.filter(t => HAB[k][0].includes(t.cat)));
  if (!M.length) return L;
  M.sort((a, b) => (a.d < b.d ? 1 : -1));

  M.filter(t => name(t) && !lunch(t) && E.dayDiff(td, day(t)) <= 3 && -t.amt >= 300)
    .slice(0, 3)
    .forEach(t => {
      const q = when(day(t)) + (at(t) ? ` à ${at(t)}` : '');
      A('der', t.id, { c: t.cat, m: name(t), v: fm(-t.amt), q, Q: cap(q) });
    });

  const by = {},
    days = {};
  X.forEach(t => (days[day(t)] = days[day(t)] || []).push(t));
  M.forEach(t => {
    const n = name(t);
    if (n && !lunch(t)) (by[n] = by[n] || []).push(t);
  });
  // Les repas du midi ne font pas une habitude, mais le nombre affiché reste le vrai
  const top = Object.entries(by)
    .filter(([, l]) => l.length >= 3)
    .map(([m, l]) => [m, X.filter(t => recatName(t) === m), l.length])
    .sort((a, b) => b[1].length - a[1].length);
  top
    .filter(x => x[2] >= 4)
    .slice(0, 4)
    .forEach(([m, l]) => A('fid', m, { c: l[0].cat, m, n: l.length, v: f0(sum(l)) }));
  // Un an de projection n'a de sens que pour ce qui revient vraiment
  top
    .filter(([, l]) => sum(l) >= 2500)
    .sort((a, b) => sum(b[1]) - sum(a[1]))
    .slice(0, 2)
    .forEach(([m, l]) => A('rythme', m, { m, v: f0(sum(l)), x: f0(sum(l) * 12.17) }));
  Object.entries(by)
    .flatMap(([m, l]) => {
      const c = {};
      l.forEach(t => (c[day(t)] = (c[day(t)] || 0) + 1));
      return Object.entries(c).map(([d, n]) => ({ m, d, n, c: l[0].cat }));
    })
    .filter(x => x.n >= 2)
    .sort((a, b) => b.n - a.n || (a.d < b.d ? 1 : -1))
    .slice(0, 2)
    .forEach(x => A('double', x.m + x.d, { c: x.c, m: x.m, n: x.n, q: when(x.d) }));

  // Un loyer ou un médecin ce jour-là, et la journée ne nous regarde plus
  const big = Object.entries(days)
    .filter(([, l]) => l.every(fun))
    .sort((a, b) => sum(b[1]) - sum(a[1]))[0];
  if (big && big[1].length >= 5)
    A('record', big[0], {
      D: cap(dLong(big[0])),
      n: big[1].length,
      v: f0(sum(big[1])),
      x: dLong(big[0]).split(' ')[0],
    });
  let run = 0;
  while (run < 30 && (days[back(run + 1)] || (run === 0 && days[td]))) run++;
  if (run >= 7) A('suite', '', { n: run });
  const late = TX.reduce((a, t) => (!t.demo && day(t) > a && day(t) <= td ? day(t) : a), ''),
    empty = Array.from({ length: 30 }, (x, i) => back(i)).filter(d => d <= late && !days[d]);
  if (empty.length >= 8 && E.dayDiff(td, late) <= 2) A('zero', '', { n: empty.length });

  const obj = M.filter(t => grp(t.cat) === 'shopping').sort((a, b) => a.amt - b.amt)[0];
  if (obj && name(obj) && obj.cat !== 'cadeaux' && -obj.amt >= 4000)
    A('gros', obj.id, { c: obj.cat, m: name(obj), v: fm(-obj.amt) });
  const low = M.filter(t => name(t) && -t.amt < 200).sort((a, b) => b.amt - a.amt)[0];
  if (low) A('mini', low.id, { c: low.cat, m: name(low), v: fm(-low.amt) });

  const nt = X.filter(t => !t.noTime);
  nt.filter(t => fun(t) && name(t) && +t.d.slice(11, 13) < 5)
    .slice(0, 3)
    .forEach(t =>
      A('tard', t.id, {
        c: t.cat,
        D: cap(when(t.d.slice(0, 10))),
        h: at(t),
        m: name(t),
        v: fm(-t.amt),
      }),
    );
  // Une soirée va de 20 h à 5 h du matin
  const nights = {};
  nt.forEach(t => {
    const h = +t.d.slice(11, 13);
    if (h >= 5 && h < 20) return;
    const d = t.d.slice(0, 10),
      k = h < 5 ? dkey(addD(E.pYMD(d), -1)) : d;
    (nights[k] = nights[k] || []).push(t.d);
  });
  const wild = Object.entries(nights).sort((a, b) => b[1].length - a[1].length)[0];
  if (wild && wild[1].length >= 4) {
    const s = wild[1].sort(),
      a = +s[0].slice(11, 13),
      b = +s.at(-1).slice(11, 13);
    if (a !== b)
      A('rafale', wild[0], {
        D: cap(when(wild[0])),
        n: s.length,
        h: tuHour(a),
        x: tuHour(b + 1),
      });
  }
  const hours = {};
  nt.filter(t => !lunch(t)).forEach(t => {
    const h = +t.d.slice(11, 13);
    hours[h] = (hours[h] || 0) + 1;
  });
  const hot = Object.entries(hours).sort((a, b) => b[1] - a[1])[0];
  if (hot && hot[1] >= 6 && hot[1] >= nt.length * 0.15)
    A('heure', hot[0], { n: hot[1], h: tuHour(+hot[0]), x: tuHour(+hot[0] + 1) });

  // Deux mois pour un jour type : sur quatre semaines, un seul gros samedi suffirait à mentir
  const all = [...M, ...P],
    span =
      E.dayDiff(
        td,
        all.reduce((a, t) => (day(t) < a ? day(t) : a), td),
      ) + 1;
  if (span >= 42) {
    const wd = Array(7).fill(0);
    all.forEach(t => (wd[E.pYMD(day(t)).getDay()] -= t.amt));
    const avg = sum(all) / 7,
      i = wd.indexOf(Math.max(...wd)),
      d = Array.from({ length: 7 }, (x, k) => back(k)).find(d => E.pYMD(d).getDay() === i);
    if (wd[i] >= avg * 1.6 && wd[i] / (span / 7) >= 1500)
      A('jour', i, { d: dLong(d).split(' ')[0], v: f0(wd[i] / (span / 7)) });
  }
  const T = {};
  for (const k in TU_NOM) T[k] = [of(M, k), span >= 55 ? of(P, k) : 0];
  Object.entries(T).forEach(([k, [a, b]]) => {
    if (TU_SAGE.has(k)) return;
    const X = TU_NOM[k][1],
      n = b && Math.round((a / b - 1) * 100);
    if (b >= 1500 && a >= 3000 && H.on[k] && n >= 25 && n <= 400)
      A('hausse', k, { X, v: f0(a), n });
    if (b >= 4000 && a >= 500 && n <= -25) A('baisse', k, { X, v: f0(a), n: -n });
  });
  if (S.taux > 0)
    Object.keys(T)
      .filter(k => H.on[k] && !TU_SAGE.has(k) && T[k][0] >= Math.max(5000, S.taux * 2))
      .sort((a, b) => T[b][0] - T[a][0])
      .slice(0, 2)
      .forEach(k =>
        A('heures', k, {
          v: f0(T[k][0]),
          x: TU_NOM[k][0],
          h: `${Math.round(T[k][0] / S.taux)} h`,
        }),
      );
  TU_DUEL.filter(([a, b]) => H.on[a] && T[a][0] >= 3000 && T[a][0] > T[b][0] * 1.3)
    .slice(0, 3)
    .forEach(([a, b]) =>
      A('duel', a + b, {
        v: f0(T[a][0]),
        a: TU_NOM[a][0],
        w: T[b][0] ? f0(T[b][0]) : 'zéro',
        b: TU_NOM[b][0],
      }),
    );
  const tot = sum(X),
    g = spendBy(M).m,
    first = Object.entries(g)
      .filter(([k]) => TU_PART[k])
      .sort((a, b) => b[1] - a[1])[0];
  if (first && first[1] >= tot * 0.35 && first[1] >= 5000)
    A('part', first[0], { n: Math.round((first[1] / tot) * 100), x: TU_PART[first[0]] });

  const y = td.slice(0, 4),
    Y = TX.filter(t => fun(t) && day(t) >= y && day(t) <= td);
  if (Y.length && Y.some(t => day(t) < `${y}-03`) && E.dayDiff(td, `${y}-01-01`) >= 120)
    Object.keys(TU_NOM)
      .filter(k => H.on[k] && !TU_SAGE.has(k))
      .map(k => [k, of(Y, k)])
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .forEach(([k, v]) => v >= 15000 && A('annee', k, { v: f0(v), x: TU_NOM[k][0] }));

  F.ab.slice(0, 3).forEach(s => {
    if (s.name.length <= 26 && s.cat !== 'abo_rencontre' && s.mon >= 400)
      A('prel', s.k, { c: s.cat, m: s.name, v: fm(s.mon), x: f0(s.yr) });
  });

  const rev = lifeRev(),
    pay = rev && lastPay(rev);
  if (pay) {
    const d0 = day(pay),
      n = halfOf(pay);
    if (n >= 2 && n <= 14) A('paie', d0, { n });
    const t = M.filter(t => day(t) === d0 && t.d > pay.d && name(t) && !lunch(t)).at(-1);
    if (t) A('apres', t.id, { c: t.cat, q: when(d0), m: name(t), v: fm(-t.amt) });
  }
  const s = F.s;
  if (s.dispo > 0 && !s.roll && s.rav > 0 && s.dl >= 3) {
    const x = s.rav / s.dl;
    if (x < 1000 || x >= 2000)
      A(x < 1000 ? 'serre' : 'large', '', { v: f0(s.rav), n: s.dl, x: x < 1000 ? fm(x) : f0(x) });
  }
  return L;
}
// « le 16 déc. » en fin de phrase apporte déjà son point
const tuFill = (t, o) =>
  t.replace(/\{(\w)\}/g, (x, c) => o[c] ?? x).replace(/\.{2,}/g, x => (x.length > 2 ? x : '.'));
// Les mêmes faits pour Claude. Un endroit devient [L1], [L2]… avec son genre : son nom reste ici.
const TU_IA = {
  der: 'Achat récent : {m}, {v}, {q}',
  fid: '{m} : {n} fois en 30 jours, {v}',
  apres: 'Paie arrivée {q}. Le même jour : {m}, {v}',
  jour: 'Jour le plus cher : le {d}, {v} en moyenne hors factures',
  heure: '{n} paiements entre {h} et {x} en 30 jours',
  hausse: '{X} : {n} % de plus que les 30 jours d’avant',
  baisse: '{X} : {n} % de moins que les 30 jours d’avant',
  gros: 'Plus gros achat shopping en 30 jours : {m}, {v}',
  record: 'Journée record : {D}, {n} paiements, {v}',
  mini: 'Paiement minuscule par carte : {m}, {v}',
  suite: '{n} jours d’affilée avec au moins une dépense',
  zero: '{n} jours sans aucune dépense sur 30',
  heures: '{v} {x} = {h} de travail pour lui',
  duel: '{v} {a} contre {w} {b} en 30 jours',
  prel: 'Abonnement {m} : {v} par mois',
  tard: '{D}, {h} : {m}, {v}',
  double: '{m}, {n} fois dans la même journée, {q}',
  rafale: '{D}, {n} paiements entre {h} et {x}',
  annee: '{v} {x} depuis janvier',
};
function tuForAI(F, H, names) {
  const tag = new Map(Object.entries(names).map(([k, m]) => [m, k]));
  return tuFacts(F, H, true)
    .filter(([k]) => TU_IA[k])
    .map(([k, , o]) => {
      if (!o.m) return tuFill(TU_IA[k], o);
      if (!tag.has(o.m)) {
        tag.set(o.m, 'L' + (tag.size + 1));
        names[tag.get(o.m)] = o.m;
      }
      const c = CAT[o.c]?.n.toLowerCase();
      return tuFill(TU_IA[k], { ...o, m: `[${tag.get(o.m)}]${c ? ` (${c})` : ''}` });
    })
    .filter(t => t.length <= 120);
}
const YOU_MAX = 130;
/** Un constat au hasard parmi ceux qui laissent la phrase tenir en entier, ou ''. */
const tuJoin = (L, t) => {
  const ok = L.map(x => `${x} ${t}`).filter(x => x.length <= YOU_MAX);
  return ok.length ? rnd(ok) : '';
};
function tuLines(F, H) {
  return tuFacts(F, H).flatMap(([k, id, o]) => {
    const L = tuParts[k][0].map(x => tuFill(x, o));
    const l = TU_QUAND[k] && TU_OU[o.c],
      own = (l && lieuParts[l][TU_QUAND[k]]) || [],
      // Le même endroit, le même genre de fait : les chutes qui lui vont le mieux sortent plus
      line =
        (w, c) =>
        ([lv, t], i) => [
          `t${k}${id}.${c ? 50 + i : i}`,
          tuJoin(L, tuFill(t, o)),
          lv,
          w,
          k,
          c + k + i,
        ];
    return [...tuParts[k][1].map(line(3, '')), ...own.map(line(6, l))];
  });
}
