// Phrases sur des faits précis : cet endroit, cette heure, cette journée, cette paie. Même écriture
// que `MIX` : les constats, « = », puis des chutes qui marchent après chacun. Trois registres se
// mélangent exprès, la vanne, le sérieux et l'insulte : à force de toucher, une seule recette lasse.
const TU = {
  der: `{m}, {v}, {q}.
{Q}, {v} : {m}.
=
On en parle, ou on fait comme d'habitude ?
T'en avais besoin ? Réponds pas trop vite.
Je dis rien. Je note.
C'était bien, au moins ?
!T'as même pas hésité. J'ai vu.
!Et là t'ouvres l'app, l'air de rien.
!T'as cru que ça se verrait pas ?
!C'est tout frais. Comme tes regrets.
#J'étais là, putain. J'ai tout vu.
#Assume, abruti. C'est écrit.
#T'avais UN truc à faire : rien. Bordel.
#Tu pouvais dire non. C'est trois lettres, merde.`,
  fid: `{m}, {n} fois en 30 jours.
{n} fois {m} en 30 jours, {v}.
=
Y'a des couples qui se voient moins que ça.
Demande au moins un double des clés.
À ce stade, t'es sur la photo de groupe du personnel.
Ils ont leurs habitudes avec toi. Pas l'inverse.
!T'es plus un client, t'es du mobilier.
!C'est ta relation la plus sérieuse, et y'a un terminal au milieu.
!Si t'arrêtes, ils ferment.
!Tes potes, tu les as vus combien de fois ?
!C'est plus un endroit, c'est ta garde alternée.
#Y'a des employés qui y vont moins que toi, putain.
#Prends un badge, abruti, ça ira plus vite.
#T'as pas une habitude, t'as une laisse, bordel.
#Ils t'aiment pas. Ils aiment ta carte, espèce de pigeon.`,
  rythme: `{m} : {v} en 30 jours. À ce rythme, {x} par an.
=
Relis le deuxième chiffre.
C'est pas une vanne, c'est une multiplication.
Voilà. C'est tout. Bonne journée.
!C'est le prix de « c'est rien, c'est juste cette fois ».
!T'aurais pu partir en voyage. T'as préféré la fidélité.
#Prends ton temps pour digérer, putain.
#Et t'oses dire que t'as pas les moyens de partir, bordel.`,
  paie: `La moitié de ta dernière paie est partie en {n} jours.
{n} jours. C'est ce qu'a tenu la moitié de ta paie.
=
Le reste du mois, tu comptais faire comment ?
Un yaourt tient plus longtemps.
Elle avait à peine défait ses valises.
!Même un braquage s'étale un peu plus.
!T'as pas une paie, t'as une avance sur tes conneries.
!Tout le monde a été payé, sauf toi.
#Doucement, bordel, c'est pas un concours.
#T'as reçu un salaire et t'as cru que c'était un défi, abruti.
#Putain. Y'a des feux d'artifice qui durent plus longtemps.`,
  apres: `Ta paie est arrivée {q}. Le même jour : {m}, {v}.
=
T'as laissé le virement atterrir, au moins ?
Rapide. Efficace. Inquiétant.
!Elle a même pas eu le temps de s'asseoir.
!T'attendais derrière la porte, ou quoi ?
#Zéro patience, putain. Zéro.
#T'es parti au bip comme un lévrier, abruti.`,
  heures: `{v} {x} en 30 jours, c'est {h} de boulot.
=
Tu referais l'échange ?
Repense à ça la prochaine fois que ton réveil sonne.
Le temps passé à bosser, lui, il revient pas.
!T'as pointé pour ça.
!T'aurais pu rester au lit et arriver au même solde.
!Ton patron te paye, et toi tu fais passer.
#Relis, abruti. C'est des heures de ta vie.
#T'as vendu tes matinées pour ça, putain. Au détail.`,
  jour: `Ton jour le plus cher, c'est le {d} : {v} en moyenne, hors factures.
Le {d}, tu claques {v} en moyenne. C'est ton pire jour.
=
Le reste de la semaine essaie de rattraper.
Laisse ta carte à la maison ce jour-là. Juste pour voir.
!Ce jour-là, t'es plus toi. Ou alors, t'es trop toi.
!Faudrait l'interdire. Le jour, ou toi.
!Six jours raisonnables, et un jour où tout le monde te laisse faire.
#Reste couché, putain. Ça coûtera moins cher.
#Un jour par semaine, ton cerveau est de repos. On a trouvé lequel, abruti.`,
  heure: `{n} paiements entre {h} et {x} en 30 jours.
=
C'est ton heure de faiblesse. Maintenant, tu sais.
Mets une alarme. Pour dire non.
!À cette heure-là, ta volonté est en pause.
!Réglé comme une horloge. Une horloge qui perd de l'argent.
#On peut te programmer comme une machine à laver, abruti.
#Tous les jours la même connerie, à la même heure, putain. C'est beau.`,
  hausse: `{X} : {v} en 30 jours, {n} % de plus que les 30 d'avant.
=
Une explication, ou on passe ?
Ça grimpe, et toi tu regardes.
Ça se décide pas tout seul, ces trucs-là.
!C'est pas une courbe, c'est une fuite en avant.
!Bel effort. Dans le mauvais sens.
!T'as vu la limite, et t'as pris de l'élan.
#T'as vu le problème et t'as appuyé plus fort, putain.
#T'apprends rien, abruti. Mais t'apprends de plus en plus cher.`,
  baisse: `{X} : {v} en 30 jours, {n} % de moins que les 30 d'avant.
=
Là, rien à dire. C'est bien.
Continue. Je le répéterai pas.
Ça se voit. Vraiment.
!T'es qui, et qu'est-ce que t'as fait de l'autre ?
!J'avais une vanne prête. Tu me casses mon métier.
#Putain, t'as écouté. Je sais plus quoi faire de mes mains.
#Bien joué, enfoiré. Je suis sincère.`,
  gros: `Ton plus gros achat shopping en 30 jours : {m}, {v}.
=
Tu t'en sers ?
Tu le reprendrais, à ce prix-là ?
Il te rend heureux, ou il prend la poussière ?
!T'as dit « allez ». On sait que t'as dit « allez ».
!T'as raconté à quelqu'un que c'était en promo. On sait.
#Et ton doigt a même pas tremblé, putain.
#J'espère que ça fait aussi le café, bordel.`,
  record: `{D} : {n} paiements, {v} en une seule journée.
=
Il s'est passé quoi, ce jour-là ?
Les autres appellent ça un marathon. Toi, un {x}.
!Cette journée mérite son documentaire.
!Dès que t'avais une main libre, t'as payé un truc.
#T'avais perdu un pari, ou quoi, bordel ?
#Même un touriste en fin de séjour se calme avant ça, putain.`,
  mini: `{m}, {v}. Par carte.
=
Fallait marquer le coup.
Aucun montant n'est trop petit pour ton historique.
!T'as réveillé une banque entière pour ça.
!Quelque part, un serveur a chauffé pour {v}.
#T'as pas une pièce, bordel ? Une seule ?`,
  suite: `{n} jours d'affilée avec au moins une dépense.
=
Essaie une journée à zéro. Juste une. Pour voir ce que ça fait.
Ta carte a pas eu un seul jour de repos.
!C'est le seul truc que t'as réussi à tenir aussi longtemps.
!Même les machines à sous font des pauses.
#T'es infatigable, putain. Dommage que ce soit dans la connerie.
#T'as pas sauté un jour, abruti. Fais pareil avec un truc utile.`,
  zero: `{n} jours sans lâcher un centime sur les 30 derniers.
=
C'est plus que la plupart des gens. Sans blague.
Garde la recette.
!T'avais perdu ta carte, ou t'as grandi ?
#Putain, bravo. Je suis presque ému.
#J'ai rien à te reprocher là-dessus, et ça me fait chier.`,
  part: `{n} % de ton argent part en {x}.
=
Le reste se partage les miettes.
C'est un choix. C'en est un, hein ?
!C'est plus un budget, c'est une passion.
!Au moins, on sait qui commande.
#Tous tes œufs dans le même panier, et t'as cassé le panier, abruti.`,
  duel: `En 30 jours : {v} {a}, {w} {b}.
{v} {a}. {w} {b}. En 30 jours.
=
Je pose ça là.
Les priorités sont claires.
Y'a pas de piège. C'est juste les chiffres.
!Tu vois le problème, ou je fais un dessin ?
!Un adulte aurait inversé les deux.
#Relis les deux chiffres et va prendre l'air, abruti.
#C'est le monde à l'envers, et c'est toi qui l'as retourné, putain.`,
  prel: `{m} : {v} par mois, donc {x} par an.
=
Tu t'en es servi quand, la dernière fois ?
On te le proposerait aujourd'hui, à ce prix-là, tu dirais oui ?
!T'as oublié qu'il existait. Lui, jamais.
!Il bosse la nuit, le dimanche, et pendant que tu lis ça.
#Il se sert dans ta poche à date fixe, putain, et toi tu dis merci.`,
  tard: `{D}, {h} : {m}, {v}.
=
Explique.
Personne a essayé de t'arrêter ?
!Aucune bonne histoire commence comme ça. Aucune finit bien non plus.
!Même ton téléphone te jugeait.
#Qui t'a laissé sortir avec ta carte, bordel ?
#T'étais frais, hein. T'étais frais, putain.`,
  double: `{m}, {n} fois dans la même journée, {q}.
=
T'avais oublié un truc ?
!La première fois, c'est un besoin. La deuxième, c'est un trait de caractère.
!La deuxième fois, ils ont baissé les yeux à ta place.
#T'es revenu, putain. T'es vraiment revenu.`,
  rafale: `{D}, {n} paiements entre {h} et {x}.
=
Belle soirée. Relevé moins beau.
!Chaque paiement raconte une histoire. Celle-là finit mal.
!On dirait un électrocardiogramme.
#T'as mitraillé le terminal comme un forcené, bordel.`,
  annee: `{v} {x} depuis janvier.
=
Dit comme ça, hein.
Par petits bouts, ça faisait moins peur.
Garde ce chiffre pour toi.
!T'aurais pu t'offrir un vrai truc. T'as préféré ça.
!L'an prochain, tu rediras « je vais faire attention ».
#Voilà où elles sont passées, tes vacances, abruti.
#Assieds-toi, putain. Relis.`,
  serre: `Il te reste {v} pour {n} jours. Ça fait {x} par jour.
=
C'est jouable. Avec toi, j'ai un doute.
Range la carte jusqu'à la fin. Je te dirai.
!Bienvenue dans la saison des coquillettes.
!Ça fait un sandwich par jour. Un petit.
#Une connerie de plus et tu manges du vent, putain.`,
  large: `Il te reste {v} pour {n} jours. Ça fait {x} par jour.
=
T'es dans les temps. Restes-y.
Alors pourquoi je m'inquiète ?
!T'as de la marge. C'est là que t'es le plus dangereux.
#Pas mal. Je te laisse deux jours pour tout niquer.`,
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
    return tuParts[k][1].map(([lv, t], i) => [
      `t${k}${id}.${i}`,
      tuJoin(L, tuFill(t, o)),
      lv,
      3,
      k,
      k + i,
    ]);
  });
}
