// Phrases sans chiffre, fêtes et surprises. Une ligne qui commence par « ! » est du niveau trash.
const JOKES_ANY = `Tu regardes tes comptes. C'est déjà plus courageux que d'ouvrir l'app de ta banque.
Ton argent est parti acheter des clopes. Il a dit qu'il revenait.
Ton compte et toi, faut qu'on parle.
On ne dit pas « fauché ». On dit « minimaliste ».
L'argent ne fait pas le bonheur. T'as l'air de vouloir vérifier.
Bonne nouvelle : cette app est gratuite. Tout le reste, non.
Le sans contact, c'est pratique. Tu sens rien passer.
Un café par-ci, un café par-là, et voilà comment on perd un Japon.
Ta carte bleue a demandé une journée de télétravail.
T'as pas un problème d'argent. T'as un problème de panier.
« Livraison offerte dès 50 €. » Et t'as rajouté un truc à 23.
Le prochain achat, laisse-le dormir une nuit. Toi aussi, d'ailleurs.
Ton relevé, c'est un journal intime avec des virgules.
Si tes dépenses étaient une série, on en serait à la saison 9.
Regarder son budget brûle zéro calorie. Mais ça fait transpirer.
Ton épargne et la licorne ont un point commun.
« C'était en promo. » D'accord, mais t'en avais pas besoin.
Tu peux scroller, les chiffres changeront pas.
Ta tirelire a fait une demande de mutation.
Le distributeur t'a reconnu. Il a baissé les yeux.
Un budget, c'est comme un régime : ça commence lundi.
T'as pensé à vendre un truc ? Genre, tout ?
Le Wi-Fi des autres, le seul placement sans risque.
Ton argent voyage plus que toi.
Tes économies jouent à cache-cache. Elles sont très fortes.
Être riche, c'est dans la tête. Pour l'instant, que dans la tête.
Tu consultes tes comptes comme on ouvre le frigo : au cas où.
On a rien trouvé de drôle à dire. Ton relevé s'en charge.
Un jour t'auras un majordome. En attendant, range tes tickets.
Plaie d'argent n'est pas mortelle. Mais elle gratte.
Ton panier en ligne te regarde avec des yeux de chiot.
Les pâtes au beurre croient encore en toi.
Tu fermes l'app, le problème reste. Mais avec moins de lumière.
Respire. C'est que des chiffres. Enfin, les tiens.
« Satisfait ou remboursé. » Dommage que ça marche pas sur les soirées.
Ton futur toi vient de t'envoyer un regard noir.
Le code promo t'a fait économiser cinq balles et dépenser le reste.
T'as une carte de fidélité partout, sauf à ton épargne.
Petit rappel : « ajouter au panier » n'est pas un loisir.
Ta calculatrice a demandé à changer de propriétaire.
!T'as le train de vie d'un ministre et le compte d'un stagiaire.
!Ton budget, c'est de la science-fiction. Enfin, surtout la fiction.
!Même ton code PIN a honte.
!T'as géré ça comme un raton laveur dans un supermarché.
!Ta carte passe encore. Personne sait pourquoi.
!Si gaspiller était un sport, t'aurais un sponsor.
!T'es pas panier percé, t'es juste percé.
!On t'a pas appris à compter ou t'as arrêté exprès ?
!Ton compte en banque fait du yoga : il se vide.
!Tu veux un conseil financier ? Pose ce téléphone.
!Tes choix ont été analysés. L'analyste a démissionné.
!Le seul truc que t'as mis de côté, c'est le problème.
!T'investis beaucoup. Dans les autres.
!Ton argent te fuit. Franchement, on le comprend.
!T'es le client préféré de tout le monde, sauf de ta banque.
!Tu gères ton fric comme une story : vingt-quatre heures et y'a plus rien.`;
const JOKES_DAY = {
  0: `Dimanche. Même ton argent fait la grasse mat'.
Dimanche soir : le blues, les pâtes, et ce relevé.
!Dimanche, jour du Seigneur et de la gueule de bois comptable.`,
  1: `Lundi. Ton compte a vu ton week-end. Il veut pas en parler.
Lundi, nouvelle semaine. Mêmes tentations, même carte.
!Lundi. Promis, cette semaine tu fais gaffe. On y croit fort.`,
  2: `Mardi. Personne fait de folies un mardi. Prouve-nous le contraire.
Mardi, le jour le moins cher de la semaine. En théorie.`,
  3: `Mercredi. À mi-chemin du week-end, et ton budget le sait.
Mercredi, jour des enfants. Donc lâche cette appli de jeux.`,
  4: `Jeudi, c'est presque vendredi. Ta carte s'échauffe.
!Jeudi soir, « juste un verre ». On a déjà vu ce film.`,
  6: `Samedi. Ta carte met ses chaussures.
Samedi : le jour où « on va juste regarder » coûte le plus cher.
!Samedi. Demain, tu découvriras ce que t'as fait ce soir.`,
};
const JOKES_HOUR = [
  [
    6,
    9,
    `Déjà debout ? Ton argent aussi, il est en train de partir.
Le matin, tout le monde est raisonnable. Profites-en.`,
  ],
  [
    12,
    14,
    `C'est l'heure de manger. Il reste des trucs chez toi, pour info.
Midi. La gamelle te regarde, le kebab aussi. Choisis bien.`,
  ],
  [
    16,
    18,
    `L'heure du goûter. Oui, ça compte dans le budget.
Fin d'aprèm : la zone la plus dangereuse pour les achats en ligne.`,
  ],
  [
    21,
    24,
    `Le soir, les paniers en ligne se remplissent tout seuls. Pose ça.
Il est tard. Rien d'urgent s'achète à cette heure-ci.`,
  ],
];
// [clé, effet, phrases] ; l'effet passe une fois par jour, à la première ouverture
const JOKES_FEST = {
  avent: [
    'neige',
    `Noël approche. Ton compte a déjà ouvert toutes les cases.
« Cette année, on fait des petits cadeaux. » Tout le monde ment.
Encore quelques jours avant Noël. La livraison express se frotte les mains.
T'as pensé aux cadeaux ? Ta carte, elle, y pense en tremblant.
Un plaid. Offre un plaid. Tout le monde aime les plaids.
!T'es sur la liste des sages. Pas celle de ton banquier.`,
  ],
  reveillon: [
    'neige',
    `C'est le réveillon. Ce soir, la seule bûche, c'est pas ton budget.
Le Père Noël passe cette nuit. Laisse-lui un lait, pas ta carte.
24 décembre et t'as pas tous les cadeaux ? La station-service est ouverte.
Ce soir, c'est foie gras. Demain, c'est foie tout court.
!Le Père Noël a vu ton relevé. Il a demandé à parler à un adulte.`,
  ],
  noel: [
    'neige',
    `Joyeux Noël. Aujourd'hui, on juge pas. Demain, on reprend.
Joyeux Noël. Les magasins sont fermés : ton plus beau cadeau.
Un pull moche, une bûche, zéro dépense. C'est ça, la magie de Noël.
« Fallait pas. » Non, vraiment, regarde ton solde, fallait pas.
Joyeux Noël. Ton compte a demandé la même chose que l'an dernier : du repos.
Souris au cadeau. Vinted est ouvert demain.
!Joyeux Noël. Même les rennes gèrent mieux leur foin que toi ton fric.
!Le Père Noël bosse un jour par an et il est moins à sec que toi.`,
  ],
  entre: [
    'neige',
    `Entre Noël et le nouvel an, personne sait quel jour on est. Ton compte non plus.
Il reste des chocolats. Donc il reste à manger. Donc pas de livraison.
Les échanges de cadeaux sont ouverts. Le remords, c'est gratuit.
Dernière ligne droite de l'année. Essaie de pas te vautrer à la fin.
!Tu manges des restes depuis trois jours. Enfin une bonne gestion.`,
  ],
  sylvestre: [
    'feu',
    `31 décembre. À minuit, tous tes excès deviennent « l'an dernier ».
Ce soir, tout est permis. Demain, tout est débité.
Bonne résolution numéro un : retrouver ta carte demain matin.
Dernier jour de l'année pour faire n'importe quoi. Pas une obligation.
!Ce soir tu vas embrasser l'année et le découvert en même temps.`,
  ],
  nouvelan: [
    'feu',
    `Bonne année ! Compteurs à zéro. Comme ton envie de te lever.
Bonne année, bonne santé, et surtout bon courage à ta carte.
1er janvier. Pour l'instant, t'as tenu toutes tes résolutions. Bouge plus.
Nouvelle année, nouveau toi. Même carte bleue, par contre.
!Bonne année. T'as commencé 2 h après minuit, avec un kebab. On t'a vu.`,
  ],
  janvier: [
    '',
    `Tes bonnes résolutions tiennent encore ? Demande pour un ami. Ton compte.
Janvier, le mois le plus long de l'année. Surtout vers la fin.
Une salle de sport en janvier : un an payé, trois séances.
Bonne année ! Oui, on a le droit de le dire tout le mois.
!Janvier sec. On parle du compte, pas de l'alcool.`,
  ],
  epiphanie: [
    'confettis',
    `T'as eu la fève ? Garde la couronne, c'est ton seul patrimoine.
Galette : la seule tarte où on paye pour se casser une dent.
Vive le roi. Même sans royaume. Même sans budget.
!T'es le roi. De quoi, on cherche encore.`,
  ],
  chandeleur: [
    '',
    `Chandeleur. Farine, œufs, lait : enfin un repas dans tes moyens.
Fais sauter une crêpe avec une pièce dans la main. Si t'en as une.
Des crêpes ce soir. La seule chose que t'as le droit de retourner.`,
  ],
  valentin: [
    'coeurs',
    `Saint-Valentin. L'amour n'a pas de prix. Le resto, si.
Célibataire ? Félicitations, tu viens d'économiser un menu à 45 €.
Les roses doublent aujourd'hui. L'amour peut attendre demain, le fleuriste aussi.
!Ta relation la plus stable, c'est avec le livreur. Offre-lui des fleurs.`,
  ],
  bissextile: [
    'confettis',
    `29 février. Un jour de plus pour dépenser. Tous les quatre ans, merci bien.
29 février : aujourd'hui, ça compte pas vraiment. Si, en fait.
Un 29 février. Prochaine vanne identique dans quatre ans.`,
  ],
  pi: [
    '',
    `14 mars, jour de pi. Comme tes dépenses : ça s'arrête jamais.
Journée de pi. 3,14 et des décimales sans fin. On dirait ton panier.
3,14. Enfin un chiffre que t'as pas dépensé.`,
  ],
  patrick: [
    'trefles',
    `Saint-Patrick. Tout est vert, sauf ton solde.
Saint-Patrick. Cherche l'or au pied de l'arc-en-ciel, ça urge.
!Saint-Patrick. T'es pas irlandais. Personne te dira rien, mais quand même.`,
  ],
  avril: [
    'poissons',
    `Ton solde a été multiplié par dix. Poisson d'avril.
Ta banque offre un an de fast-food. Poisson d'avril, évidemment.
On a trouvé une dépense raisonnable. Poisson d'avril.
Cette app devient payante demain. Respire, on est le 1er avril.
!T'as bien géré ton argent ce mois-ci. Poisson d'avril.`,
  ],
  paques: [
    'oeufs',
    `Joyeuses Pâques. Mets pas tous tes œufs dans le même panier en ligne.
Les cloches sont passées. Elles ont pris ta monnaie.
Chasse aux œufs aujourd'hui. Chasse aux économies demain.
Un lapin qui livre des œufs. Et c'est toi qui gères mal ta logistique.
Le chocolat sera à moitié prix mardi. Voilà, un vrai conseil financier.
!Même les cloches trouvent que t'en tiens une bonne.`,
  ],
  mai: [
    '',
    `1er mai, fête du travail. Ton argent, lui, ne bosse jamais.
Un brin de muguet, et t'as un porte-bonheur. T'en auras besoin.
1er mai : tout est fermé. Ton budget te remercie.`,
  ],
  starwars: [
    'etoiles',
    `Que la force soit avec toi. Ton budget en a besoin.
4 mai. Ton découvert, je suis ton père.
Fais-le ou ne le fais pas. Il n'y a pas d'essai. Gratuit, en plus.`,
  ],
  musique: [
    '',
    `Fête de la musique. Les concerts sont gratuits, profites-en pour une fois.
Ce soir, un voisin va jouer Wonderwall. C'est gratuit, et c'est cher payé.
Fête de la musique. Ta carte connaît déjà la chanson.`,
  ],
  juillet: [
    'feu',
    `14 juillet. Le seul truc qui doit partir en fumée ce soir, c'est le feu d'artifice.
Liberté, égalité, relevé de compte.
Feu d'artifice gratuit. Regarde bien : c'est ton budget, en plus joli.
!T'as pris la Bastille ? Non, juste un taxi à 3 h du mat'.`,
  ],
  ete: [
    '',
    `C'est l'été. Une glace, c'est rien. Deux par jour, c'est un crédit.
Un parasol, une serviette, et cette app. T'es un vrai fêtard.
Le soleil est gratuit. La paillote à côté, non.
!Bronzer, c'est offert. C'est tout le reste qui te crame.`,
  ],
  rentree: [
    '',
    `C'est la rentrée. Un cahier neuf, et t'y crois pour toute l'année.
La rentrée : quatre stylos dont trois perdus vendredi.
Nouvelle année scolaire, même niveau en gestion.`,
  ],
  halloween: [
    'citrouilles',
    `Halloween. Tu veux avoir peur ? Descends voir tes abonnements.
Un bonbon ou un prélèvement ?
Déguise-toi en épargne : personne te reconnaîtra.
Y'a un truc qui rôde dans ton relevé. C'est toi, à 2 h du mat'.
!T'as pas besoin de déguisement. Montre ton solde, ça suffit.`,
  ],
  black: [
    '',
    `Black Friday. Moins 100 % sur tout ce que t'achètes pas.
« Il était à moins 40 %. » Et toi t'es à moins 60 balles.
Black Friday : le jour où on dépense pour économiser. Relis bien.
!Black Friday. Noir comme l'avenir de ton compte.`,
  ],
  v13: [
    '',
    `Vendredi 13. Évite les échelles, les chats noirs et les boutiques.
Vendredi 13. Tente ta chance, mais avec les sous de quelqu'un d'autre.
!Vendredi 13. Ton compte, lui, a peur tous les vendredis.`,
  ],
};
function easterOf(y) {
  const a = y % 19,
    c = Math.floor(y / 100),
    h = (c - Math.floor(c / 4) - Math.floor((8 * c + 13) / 25) + 19 * a + 15) % 30,
    i = h - Math.floor(h / 28) * (1 - Math.floor(29 / (h + 1)) * Math.floor((21 - a) / 11)),
    j = (y + Math.floor(y / 4) + i + 2 - c + Math.floor(c / 4)) % 7;
  return new Date(y, 2, 28 + i - j);
}
/** La fête du jour, la plus précise d'abord, ou ''. */
function festOf(now = new Date()) {
  const m = now.getMonth() + 1,
    d = now.getDate(),
    one = {
      '12-24': 'reveillon',
      '12-25': 'noel',
      '12-31': 'sylvestre',
      '1-1': 'nouvelan',
      '1-6': 'epiphanie',
      '2-2': 'chandeleur',
      '2-14': 'valentin',
      '2-29': 'bissextile',
      '3-14': 'pi',
      '3-17': 'patrick',
      '4-1': 'avril',
    }[`${m}-${d}`];
  if (one) return one;
  // Du Vendredi saint au lundi de Pâques
  const e = E.dayDiff(dkey(now), dkey(easterOf(now.getFullYear())));
  if (e >= -2 && e <= 1) return 'paques';
  const late = {
    '5-1': 'mai',
    '5-4': 'starwars',
    '6-21': 'musique',
    '7-14': 'juillet',
    '10-31': 'halloween',
  }[`${m}-${d}`];
  if (late) return late;
  if (d === 13 && now.getDay() === 5) return 'v13';
  // Le lendemain du quatrième jeudi de novembre, jusqu'au lundi
  const th = 22 + ((11 - new Date(now.getFullYear(), 10, 1).getDay()) % 7),
    b = E.dayDiff(dkey(now), dkey(new Date(now.getFullYear(), 10, th + 1)));
  if (b >= 0 && b <= 3) return 'black';
  if (m === 12) return d < 10 ? '' : d < 24 ? 'avent' : 'entre';
  if (m === 1 && d <= 15) return 'janvier';
  if (m === 7 || m === 8) return 'ete';
  if (m === 9 && d <= 10) return 'rentree';
  return '';
}
const jokeLines = (k, txt, w) =>
  txt.split('\n').map((x, i) => (x[0] === '!' ? [k + i, x.slice(1), 1, w] : [k + i, x, 0, w]));
function jokesFest(now = new Date()) {
  const f = festOf(now);
  return f ? jokeLines('F' + f, JOKES_FEST[f][1], 1) : [];
}
function jokesAny(now = new Date()) {
  const h = now.getHours(),
    hm = `${h}:${String(now.getMinutes()).padStart(2, '0')}`,
    // Une minute précise de la journée
    egg = {
      '11:11': '11 h 11. Fais un vœu. Pas un achat, un vœu.',
      '13:37': '13 h 37. Les vrais savent. Les autres dépensent.',
      '16:20': "16 h 20. On n'a rien dit.",
      '20:02': '20 h 02. Un horaire qui se lit dans les deux sens, comme ton relevé.',
      '22:22': "22 h 22. Quelqu'un pense à toi. Ta banque, sûrement.",
      '0:00': 'Minuit pile. Ta carte se transforme en citrouille.',
      '4:04': '4 h 04. Sommeil introuvable.',
    }[hm];
  return [
    ...jokeLines('G', JOKES_ANY, 0.5),
    ...jokeLines('D' + now.getDay(), JOKES_DAY[now.getDay()] || '', 1.5).filter(x => x[1]),
    ...JOKES_HOUR.filter(([a, b]) => h >= a && h < b).flatMap(([a, , t]) =>
      jokeLines('H' + a, t, 1.5),
    ),
    ...(egg ? [['E' + hm, egg, 0, 60]] : []),
    ...(now.getDate() === 1
      ? [['M1', 'Le 1er du mois. Budget tout neuf. Touche à rien, il est trop beau.', 0, 8]]
      : []),
  ];
}
// À force de toucher la phrase
const JOKES_TAP = {
  7: "Tu tapotes au lieu d'épargner. C'est moins cher, continue.",
  15: "Quinze fois. T'as rien à réviser ?",
  25: "Vingt-cinq. Même ta carte bleue a besoin d'une pause.",
  40: "Quarante. C'est plus une app, c'est une relation.",
  60: "Soixante. T'as gagné. Il n'y a rien à gagner, mais t'as gagné.",
  100: 'Cent. Personne viendra jamais aussi loin. Montre ça à tes petits-enfants.',
};
let _tapN = 0,
  _tapAt = 0;
function jokeTap() {
  const now = Date.now();
  _tapN = now - _tapAt < 5000 ? _tapN + 1 : 1;
  _tapAt = now;
  const t = JOKES_TAP[_tapN];
  // Un jour de fête, toucher la phrase relance la fête
  const fest = JOKES_FEST[festOf()]?.[0];
  if (t || fest) festRain(fest || 'pieces');
  return t;
}
/** Un feu d'artifice dessiné devant la page : des fusées montent, éclatent et retombent. */
function festFire(box) {
  const c = document.createElement('canvas'),
    x = c.getContext('2d'),
    w = innerWidth,
    h = innerHeight,
    q = Math.min(2, devicePixelRatio || 1),
    C = ['#ff5b6e', '#ffb020', '#2fbf71', '#a66bff', '#7fb4ff'],
    r = Math.random,
    P = [];
  c.width = w * q;
  c.height = h * q;
  box.appendChild(c);
  x.scale(q, q);
  const R = Array.from({ length: 9 }, (_, i) => ({
    at: i * 420,
    x: w * (0.15 + 0.7 * r()),
    y: h * (0.14 + 0.38 * r()),
    c: C[i % C.length],
  }));
  let t0 = 0,
    last = 0;
  requestAnimationFrame(function f(now) {
    if (!box.isConnected) return;
    t0 ||= now;
    const dt = Math.min(0.04, (now - (last || now)) / 1000);
    last = now;
    x.clearRect(0, 0, w, h);
    for (const o of R) {
      const k = (now - t0 - o.at) / 650;
      if (k < 0 || o.done) continue;
      if (k < 1) {
        const y = h - (h - o.y) * (1 - (1 - k) ** 2);
        x.globalAlpha = 1;
        x.fillStyle = o.c;
        x.fillRect(o.x - 1.5, y, 3, 14 * (1 - k) + 4);
        continue;
      }
      o.done = true;
      for (let i = 0; i < 72; i++) {
        const a = r() * 6.283,
          v = (60 + 170 * Math.sqrt(r())) * (w < 500 ? 0.9 : 1.2);
        P.push({
          x: o.x,
          y: o.y,
          a: Math.cos(a) * v,
          b: Math.sin(a) * v,
          l: 0.9 + r() * 0.7,
          n: 0,
          c: i % 6 ? o.c : '#fff3c4',
        });
      }
    }
    for (const p of P) {
      p.n += dt;
      if (p.n > p.l) continue;
      const s = Math.exp(-1.7 * dt);
      p.a *= s;
      p.b = p.b * s + 75 * dt;
      p.x += p.a * dt;
      p.y += p.b * dt;
      x.globalAlpha = 1 - (p.n / p.l) ** 2;
      x.fillStyle = p.c;
      x.beginPath();
      x.arc(p.x, p.y, 3, 0, 6.283);
      x.fill();
    }
    requestAnimationFrame(f);
  });
}
/** Quelques formes qui tombent devant la page, sans jamais gêner un appui. */
function festRain(kind) {
  if (!kind || RM() || document.querySelector('.fest')) return;
  const box = document.createElement('div');
  box.className = 'fest ' + kind;
  box.setAttribute('aria-hidden', 'true');
  if (kind === 'feu') festFire(box);
  else
    for (let i = 0; i < 26; i++) {
      const s = document.createElement('i'),
        r = Math.random;
      s.style.cssText = `left:${(r() * 100).toFixed(1)}%;--s:${(0.6 + r() * 0.8).toFixed(2)};--x:${Math.round(r() * 80 - 40)}px;--r:${Math.round(r() * 540 - 270)}deg;--h:${i % 5};animation-delay:${(r() * 1.4).toFixed(2)}s;animation-duration:${(2.2 + r() * 1.6).toFixed(2)}s`;
      s.className = 'h' + (i % 5);
      box.appendChild(s);
    }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 5600);
}
function festDay() {
  const kind = JOKES_FEST[festOf()]?.[0],
    day = `${dkey(new Date())} ${kind}`;
  try {
    if (!kind || localStorage.getItem('budget-perso-fete') === day) return;
    localStorage.setItem('budget-perso-fete', day);
  } catch {
    return;
  }
  festRain(kind);
}
// Mots cachés dans la recherche des opérations
const JOKES_SEARCH = {
  riche: 'Aucun résultat. On a cherché longtemps.',
  million: 'Cherche encore. Mais ailleurs.',
  economies: 'Elles étaient là hier.',
  'pere noel': 'Il paye en liquide. Aucune trace.',
  noel: 'Ho ho ho. Ton relevé est sur la liste.',
  'bonne annee': 'Bonne année. Ta carte, elle, redoute déjà la suite.',
  42: 'La réponse à tout. Sauf à « où est passé mon argent ».',
  regrets: 'Trop de résultats pour tout afficher.',
  bonheur: "Ça s'achète pas. T'as pourtant essayé.",
  ex: 'Laisse tomber. Vraiment.',
  matrix: "Il n'y a pas de solde.",
  raison: 'Aucune dépense raisonnable trouvée.',
};
let _seaT = null;
document.addEventListener('input', e => {
  if (e.target.id !== 'q') return;
  clearTimeout(_seaT);
  const q = E.normSearch(e.target.value.trim()),
    t = JOKES_SEARCH[q];
  if (!t || !vanOn()) return;
  _seaT = setTimeout(() => {
    toast(t);
    festRain({ noel: 'neige', 'pere noel': 'neige', 'bonne annee': 'feu' }[q]);
  }, 700);
});
