// Les phrases du haut ne parlent que de ce que la personne fait vraiment. Un kebab par mois ne fait
// pas un client du livreur, et manger le midi en semaine, c'est se nourrir, pas se faire plaisir.
const isMidi = t => {
  const wd = E.pYMD(E.effDate(t)).getDay(),
    h = +t.d.slice(11, 13);
  if (wd % 6 === 0) return false;
  // Sans heure sur le relevé, une petite somme en semaine a toutes les chances d'être un déjeuner
  return t.noTime ? -t.amt <= 1500 : h >= 11 && h < 15;
};
// Thème : [catégories, centimes par mois, fois par mois, repas du midi écartés]
const HAB = {
  alcool: [['bar', 'boite', 'alcool_mag'], 3000, 2],
  sorties: [['bar', 'boite', 'entree_soiree', 'orga_soiree', 'gala', 'billard'], 3000, 2],
  livraison: [['livraison'], 2500, 2],
  gras: [['fastfood', 'pizza'], 3000, 3, true],
  resto: [['resto', 'sushi'], 4000, 2, true],
  cafe: [['cafe', 'bubbletea'], 800, 5],
  boul: [['boulangerie'], 1000, 6, true],
  grignote: [['energy', 'sodas', 'snacks', 'distrib', 'glace', 'bubbletea', 'nightshop'], 1500, 5],
  courses: [['courses', 'epicerie', 'marche', 'bio', 'boucherie'], 8000, 4],
  vtc: [['vtc'], 2500, 2],
  trajets: [['train', 'covoit', 'avion', 'ferry'], 4000, 1],
  route: [['carburant', 'recharge', 'parking'], 4000, 2],
  sapes: [['vetements', 'chaussures', 'accessoires', 'chaussettes', 'sacs', 'occasion'], 4000, 1],
  jeux: [['jeux_achat', 'abo_jeux', 'console'], 1500, 1],
  tech: [['tech', 'pc', 'telephone', 'audio', 'photo_video'], 5000, 1],
  sport: [['sport_abo', 'sport_mat', 'sport_club'], 2000, 1],
  activites: [['cine', 'concert', 'sorties', 'activites', 'musee', 'sport_event'], 2500, 2],
  voyage: [['voyage', 'hotel'], 8000, 1],
  maison: [['maison', 'meubles', 'electromenager', 'jardin'], 5000, 1],
  animaux: [['animaux'], 2000, 1],
  livres: [['livres'], 2000, 1],
};
const HAB_CAT = {};
Object.entries(HAB).forEach(([k, [cs]]) =>
  cs.forEach(c => (HAB_CAT[c] = HAB_CAT[c] || []).push(k)),
);
/** Ce que la personne fait d'habitude, ramené à un mois. */
function vanHab(F = vanFacts()) {
  const td = dkey(new Date()),
    H = { c: {}, g: {}, tot: 0, night: 0, on: {}, ab: F.ab.length, big: () => false },
    v = {},
    n = {};
  let first = '',
    last = '',
    we = 0;
  for (const t of TX) {
    const d = E.effDate(t);
    if (t.demo || d > td) continue;
    if (!first || d < first) first = d;
    if (d > last) last = d;
  }
  if (!last) return H;
  // Deux mois avant la dernière opération connue : un relevé importé en retard compte autant
  const from = dkey(addD(E.pYMD(last), -59)),
    k = 30 / Math.max(20, Math.min(60, E.dayDiff(last, first) + 1));
  for (const t of TX) {
    const d = E.effDate(t);
    if (t.demo || t.amt >= 0 || isTr(t.cat) || d < from || d > td) continue;
    const a = -t.amt * k,
      g = grp(t.cat);
    H.tot += a;
    H.c[t.cat] = (H.c[t.cat] || 0) + a;
    H.g[g] = (H.g[g] || 0) + a;
    if (E.pYMD(d).getDay() % 6 === 0) we += a;
    if (!t.noTime && +t.d.slice(11, 13) < 5) H.night += k;
    for (const h of HAB_CAT[t.cat] || []) {
      if (HAB[h][3] && isMidi(t)) continue;
      v[h] = (v[h] || 0) + a;
      n[h] = (n[h] || 0) + k;
    }
  }
  // Trente euros ne veulent pas dire la même chose sur 300 et sur 3 000 dépensés
  const big = m => Math.max(m, m >= 2000 ? H.tot * 0.03 : 0),
    on = H.on;
  Object.entries(HAB).forEach(([h, [, m, f]]) => (on[h] = v[h] >= big(m) && n[h] >= f - 0.1));
  on.abo = F.ab.length >= 2 && F.abo >= big(1500);
  on.nuit = H.night >= 2;
  on.we = we > H.tot * 0.38;
  on.achats = H.g.shopping >= big(4000);
  on.dehors = on.gras || on.livraison || on.resto;
  const s = F.s,
    rev = lifeRev();
  on.sage =
    rev > 0 &&
    H.tot < rev * 0.7 &&
    !(s.dispo > 0 && s.rav < 0) &&
    !(F.bal != null && F.bal < rev * 0.1);
  on.claque = !on.sage;
  H.big = x => x >= big(2000);
  return H;
}
// Ce dont parle une phrase, la nôtre ou celle de Claude. Un thème pas concerné et elle saute.
const HAB_TALK = [
  ['livraison', /livreu|livrais|\blivr(er|é)|command(er|es?\b)|deliveroo|uber ?eats/i],
  ['gras', /fast.?food|kebab|burger|frite|friteuse|nugget|tacos|sauce|gras(se)?\b|\[gras\]/i],
  ['dehors', /frigo|cuisin|casserole|poêle/i],
  [
    'alcool',
    /alcool|\bbars?\b|barman|\bverres?\b|bière|picol|bourré|gueule de bois|ton foie|cuite|apéro|fêtard|\bsoif\b|\bbu\b|\bboi[srt]|tournée|\[bar\]/i,
  ],
  ['sorties', /soirées?\b|boîte de nuit|vestiaire/i],
  ['vtc', /\bvtc\b|taxi|chauffeur|\buber\b(?! ?eats)/i],
  [
    'sapes',
    /fringue|\bsapes?\b|t-shirt|dressing|rien à te mettre|\btenue\b|vêtement|armoire|baskets|vinted/i,
  ],
  ['achats', /panier|promo\b|promotion|en ligne|frais de port|livraison offerte|colis/i],
  ['cafe', /\bcafés?\b/i],
  ['boul', /croissant|boulang/i],
  ['jeux', /applis? de jeux|jeux? vidéo|manette|console/i],
  ['sport', /salle de sport|muscu/i],
  ['abo', /abonnement|abonné/i],
  ['nuit', /après minuit|\bh du mat|\btes nuits/i],
  ['we', /week-end|\bsamedi/i],
  [
    'claque',
    /fauché|cramé|claqu|découvert|à sec\b|percé|gaspill|moyens\b|scène de crime|incapable|se vide|discipline|comme une merde|dans la merde|foutre en l'air|chié dessus|train de vie/i,
  ],
];
const vanFits = (t, H) => HAB_TALK.every(([k, r]) => H.on[k] || !r.test(t));
// {v} : le montant, {n} : le nombre de fois, {p} : la période. « ! » : trash, « # » : sans pitié
const HAB_LINES = {
  resto: `{v} de restaurant {p}. Ta vaisselle s'ennuie.
!{n} restos {p}. Tu payes quelqu'un pour saler tes pâtes.
#{n} restos {p}. T'as une cuisine, bordel, elle mord pas.`,
  livraison: `{v} de livraison {p}. Le livreur connaît ton palier mieux que toi.
!{n} livraisons {p}. Lui il monte les étages, toi tu montes les frais.
#{v} de livraison {p}. T'as des jambes et une cuisine, espèce de pacha à la con.`,
  grignote: `{n} petits trucs à grignoter {p}. Un par un, c'est rien. Ensemble, c'est {v}.
!{v} de canettes et de bonbons {p}. T'as pas un budget, t'as un goûter.`,
  trajets: `{v} de billets {p}. Ton argent prend la fenêtre, toi le couloir.
!{v} de trajets {p}. Tu fuis quoi, exactement ?`,
  route: `{v} de plein et de parking {p}. À ce prix-là, elle devrait te faire la conversation.
!{v} de route {p}. T'as pas une voiture, t'as un coloc qui paye jamais.`,
  jeux: `{v} de jeux vidéo {p}. Au moins, là-dedans, t'as des pièces d'or.
!{v} de jeux {p}. Ton personnage est mieux habillé que toi.
#{v} de jeux {p}. Ton perso est blindé, et c'est toi qui as payé, abruti.`,
  tech: `{v} de matos {p}. L'ancien marchait très bien, il tient à te le dire.
!{v} de tech {p}. Pour regarder les mêmes vidéos, mais plus vite.`,
  sport: `{v} de sport {p}. Le plus lourd à soulever, c'était la facture.
!{v} de sport {p}. T'as surtout musclé le terminal de paiement.`,
  activites: `{v} de sorties {p}. Là, au moins, il te reste des souvenirs.
!{n} activités {p}. C'est si nul que ça, chez toi ?`,
  voyage: `{v} de voyage {p}. Le retour le plus dur, c'est celui du relevé.
!{v} pour dormir ailleurs {p}. T'as un lit, pourtant.`,
  maison: `{v} pour la maison {p}. Elle est plus belle. Elle dit pas merci.
!{v} pour chez toi {p}. Et la chaise à vêtements a survécu.`,
  animaux: `{v} pour ton animal {p}. C'est lui le patron, toi t'es la carte.
!{v} pour ton animal {p}. Il mange mieux que toi et il bosse pas.`,
  livres: `{v} de livres {p}. La pile à lire te remercie. Elle attend depuis un moment.
!{v} de bouquins {p}. Tu les achètes vite. Tu les lis quand ?`,
  courses: `{v} de courses {p}. Quelqu'un sait se servir d'une cuisine, ici.
!{n} passages en caisse {p}. À force, ils vont te donner un badge.`,
  sage: `Tu dépenses moins que tu gagnes. T'as une notice, ou c'est inné ?
Il te reste de l'argent. On n'a presque rien à se dire, c'est bien.
Rien à signaler. C'est louche, mais c'est beau.
!Tu gères. C'est pénible, j'avais préparé des trucs.
!Il te reste du fric. Raconte ça en société, tu verras si on te parle.
#T'as encore du fric, putain. Je sers à quoi, moi ?
#J'ai cherché une connerie à te reprocher, bordel. J'ai vraiment cherché.
#Raisonnable à ce point, c'est chiant à mourir. Continue.`,
};
/** Phrases sur les vraies habitudes, avec les chiffres de la période affichée. */
function habLines(F, H) {
  return Object.entries(HAB_LINES).flatMap(([k, txt]) => {
    if (!H.on[k] || (k === 'courses' && H.on.dehors)) return [];
    const [v, n] = F.hab[k] || [0, 0];
    // En début de mois, l'habitude est là mais le chiffre ne dit encore rien
    if (k !== 'sage' && (v < 1500 || (/\{n\}/.test(txt) && n < 1))) return [];
    return txt.split('\n').flatMap((x, i) => {
      if (/\{n\}/.test(x) && n < 3) return [];
      const lv = { '!': 1, '#': 2 }[x[0]] || 0;
      return [
        [
          'T' + k + i,
          (lv ? x.slice(1) : x).replace('{v}', fcap(v)).replace('{n}', n).replace('{p}', F.per),
          lv,
          3,
        ],
      ];
    });
  });
}
