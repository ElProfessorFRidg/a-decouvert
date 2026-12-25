// Phrases du haut sur ta vraie vie : ton niveau de revenu face à ton train de vie.
// Claude reçoit des faits en mots et des totaux par thème : ni revenu exact, ni solde, ni
// commerçant. Il écrit [BAR] ou [GRAS], et l'app met le vrai nom ici.
const LIFE_REV = [
  [15000, "presque rien, de l'argent de poche"],
  [50000, 'quelques heures de baby-sitting'],
  [90000, 'un petit job étudiant'],
  [135000, 'un mi-temps'],
  [185000, 'le SMIC'],
  [280000, 'un salaire normal'],
  [1 / 0, 'un bon salaire'],
];
// Catégorie : [nom envoyé à Claude, habitude qui le rend intéressant]
const LIFE_CAT = {
    fastfood: ['fast-food', 'gras'],
    livraison: ['livraison de repas', 'livraison'],
    vtc: ['VTC', 'vtc'],
    vetements: ['vêtements', 'sapes'],
    courses: ['courses au supermarché', 'courses'],
  },
  LIFE_REST = {
    bouffe: 'autres repas et petites faims',
    soiree: 'sorties sans alcool',
    transport: 'transports',
    shopping: 'shopping',
  },
  LIFE_HAB = {
    alcool: 'alcool',
    ...Object.fromEntries(Object.values(LIFE_CAT)),
  };
/** Revenu mensuel sûr, ou 0 : une vanne sur un salaire inventé tomberait à plat. */
function lifeRev() {
  const auto = regIncomes().reduce((a, s) => a + s.mon, 0);
  return auto || (S.revSet ? S.rev : 0) || 0;
}
function vanLife(H = vanHab()) {
  const td = dkey(new Date()),
    from = dkey(addD(new Date(), -30)),
    L = inR(from, td + 'T99').filter(t => t.amt < 0 && !isTr(t.cat)),
    rev = lifeRev(),
    F = { rev, tot: 0, facts: [], names: {} },
    g = {},
    n = {},
    B = {},
    R = {};
  let night = 0,
    we = 0;
  L.forEach(t => {
    const v = -t.amt,
      wd = E.pYMD(E.effDate(t)).getDay(),
      nm = recatName(t);
    F.tot += v;
    if (wd % 6 === 0) we += v;
    if (!t.noTime && +t.d.slice(11, 13) < 5) night++;
    const k = ALCO.has(t.cat)
      ? 'alcool'
      : LIFE_CAT[t.cat]?.[0] ||
        (VANG.has(grp(t.cat)) ? LIFE_REST[grp(t.cat)] || GROUPS[grp(t.cat)][0].toLowerCase() : '');
    if (k) {
      g[k] = (g[k] || 0) + v;
      n[k] = (n[k] || 0) + 1;
    }
    if (nm && t.cat === 'bar') B[nm] = (B[nm] || 0) + 1;
    if (nm && t.cat === 'fastfood') R[nm] = (R[nm] || 0) + 1;
  });
  F.g = g;
  F.n = n;
  if (L.length < 8) return F;
  const A = t => F.facts.push(t),
    times = (n, one = 'fois') => `${n} ${one}`,
    top = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0];
  if (rev) {
    A('Revenu : ' + LIFE_REV.find(x => rev < x[0])[1]);
    const x = F.tot / rev;
    A(
      x > 1.15
        ? 'Il dépense bien plus que ce qu’il gagne'
        : x > 0.9
          ? 'Il dépense tout ce qu’il gagne'
          : x > 0.6
            ? 'Il dépense la plus grosse partie de ce qu’il gagne'
            : 'Il dépense beaucoup moins que ce qu’il gagne',
    );
  }
  // Claude ne parle que de ce qu'on lui donne : une habitude absente ou minuscule reste ici
  Object.entries(g)
    .filter(([k, v]) => (k in LIFE_HAB ? H.on[LIFE_HAB[k]] : H.big(v)))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 7)
    .forEach(([k, v]) => A(`${cap(k)} : ${f0(v)} en 30 jours, ${times(n[k])}`));
  const gras = (H.on.gras && g['fast-food']) || 0,
    co = g['courses au supermarché'] || 0;
  if (gras > co) A('Il met plus dans le fast-food que dans les courses');
  if (H.on.alcool && (g.alcool || 0) > co) A("Il met plus dans l'alcool que dans les courses");
  if (H.on.nuit && night >= 2) A(`${times(night, 'paiements')} entre minuit et 5 h`);
  if (we > F.tot * 0.45) A('Presque la moitié de son argent part le week-end');
  if (H.ab >= 3) A(`${H.ab} abonnements en même temps`);
  const pay = TX.filter(
    t =>
      t.amt >= Math.max(20000, rev * 0.4) &&
      !isTr(t.cat) &&
      t.cat !== 'rev_remb' &&
      E.effDate(t) >= dkey(addD(new Date(), -60)),
  ).sort((a, b) => E.effDate(b).localeCompare(E.effDate(a)))[0];
  if (rev && pay) {
    const d0 = E.effDate(pay);
    let s = 0;
    const half = inR(d0, td + 'T99')
      .filter(t => t.amt < 0 && !isTr(t.cat))
      .sort((a, b) => E.effDate(a).localeCompare(E.effDate(b)))
      .find(t => (s -= t.amt) >= pay.amt / 2);
    const j = half ? E.dayDiff(E.effDate(half), d0) + 1 : 0;
    if (j && j <= 10) A(`La moitié de sa dernière paie est partie en ${j} jour${j > 1 ? 's' : ''}`);
  }
  const b = top(B),
    r = top(R);
  if (H.on.alcool && b && b[1] >= 2) {
    F.names.BAR = b[0];
    A(`[BAR] est son bar préféré, ${times(b[1])} en 30 jours`);
  }
  if (H.on.gras && r && r[1] >= 2) {
    F.names.GRAS = r[0];
    A(`[GRAS] est son fast-food préféré, ${times(r[1])} en 30 jours`);
  }
  vanBias()
    .filter(x => H.big((x.k[0] === 'g' ? H.g : H.c)[x.k.slice(2)] || 0))
    .slice(0, 2)
    .forEach(x => A(`${x.n} : il croit dépenser bien ${x.up ? 'moins' : 'plus'} qu'en vrai`));
  return F;
}
/** Une phrase de Claude prête à afficher, ou '' : chiffre inventé, repère inconnu, trop longue. */
function lifeText(t, F) {
  t = vanCheck(t, F.facts);
  const tags = t.match(/\[[^\]]*\]/g) || [];
  if (!t || tags.some(x => !F.names[x.slice(1, -1)])) return '';
  return t.replace(/\[(BAR|GRAS)\]/g, (x, k) => F.names[k]);
}
const LIFE_DAY = 20 * 3600e3;
let lifeTry = 0;
/** Une fournée par jour au plus, seulement quand l'accueil est regardé. */
async function lifeAsk() {
  const now = Date.now(),
    P = S.vIP;
  if (!vanAI() || document.hidden || now - lifeTry < 3600e3) return;
  if (P && P.lv === VAN() && now - P.at < LIFE_DAY) return;
  const F = vanLife();
  if (F.facts.length < 5) return;
  lifeTry = now;
  const lv = VAN(),
    ton = { hard: 'cru', trash: 'trash' }[lv] || 'gentil',
    old = P?.lv === lv ? P.L : [];
  const r = await ask(
    `${LIFE_ASK}
Ton : ${VAN_TON[ton]}.
Faits : ${JSON.stringify(F.facts)}
Relis-toi avant de répondre et réécris ce qui est plat. Réponds UNIQUEMENT en JSON : {"phrases":["…"]}`,
    { cache: false },
    'accueil',
    () => ['accueil', { ton, faits: F.facts, deja: old.slice(-20).map(x => x.k) }],
  );
  if (VAN() !== lv) return;
  const L = (Array.isArray(r?.phrases) ? r.phrases : [])
    .map(k => ({ k: String(k), t: lifeText(k, F), at: now }))
    .filter(x => x.t);
  if (!L.length) return;
  S.vIP = { at: now, lv, L: [...old, ...L].slice(-40) };
  save();
}
const LIFE_ASK = `Écris 12 phrases d'accueil pour le propriétaire d'une app de budget, un jeune en France qui a demandé à se faire démonter sur sa façon de dépenser. Tutoiement, français parlé.
Ne parle que de ce qui est dans les faits : pas de livreur, de fast-food, de bar ou de VTC s'ils n'y sont pas. Croise les faits entre eux : ce qu'il gagne contre comment il vit, ce qu'il mange contre ce qu'il boit, ses nuits, ses week-ends. Varie : au moins 3 sur le modèle « T'as le salaire d'un X, tu vis comme un Y ».
120 caractères max. Aucun chiffre qui ne soit pas dans les faits. Garde [BAR] et [GRAS] tels quels. Moque-toi de ses choix et de son train de vie, jamais de son physique, sa santé, sa famille, ses origines ou sa sexualité. N'encourage jamais à boire. Pas d'emoji, pas de tiret long, pas de conseil.`;
function lifeTake(P) {
  const x = rnd(P);
  S.vq = [...(S.vq || []), x[0]].slice(-150);
  return x[1];
}
/** Les chiffres vieillissent vite : une phrase qui en cite ne sert que trois jours. */
const lifePool = () =>
  S.vIP?.lv === VAN()
    ? S.vIP.L.filter(x => Date.now() - x.at < (/\d/.test(x.k) ? 3 : 14) * DAY).map(x => [
        'ip' + x.t.slice(0, 40),
        x.t,
      ])
    : [];
// Sans Claude : le même genre de phrases, choisies par l'app
function lifeFacts(H = vanHab()) {
  const F = vanLife(H),
    on = H.on,
    L = [],
    A = (k, t, lv = 2) => L.push([k, t, lv, 5]),
    { g, n, rev, tot } = F,
    gras = (on.gras && g['fast-food']) || 0,
    co = g['courses au supermarché'] || 0,
    N = k => n[k] || 0;
  if (rev && rev < 185000) {
    const job = rev < 50000 ? "d'un baby-sitter" : rev < 135000 ? "d'un stagiaire" : "d'un smicard";
    if (tot > rev * 0.9) {
      A('lr1', `T'as le salaire ${job}, tu vis comme un footballeur en fin de contrat.`, 1);
      if (on.dehors)
        A('lr2', `Le salaire ${job}, le train de vie d'un émir, le frigo d'un prisonnier.`, 1);
      A('lr3', `Tu gagnes comme un gosse, tu claques comme un divorcé à Ibiza. Putain, choisis.`);
      A('lr4', `Ta paie est pas petite. Enfin si. Mais c'est surtout toi qui es con.`);
    }
    if (on.vtc && N('VTC') >= 3)
      A('lr5', `Le salaire ${job} et un chauffeur privé. Louis XIV avait au moins le château.`, 1);
    if (on.livraison && N('livraison de repas') >= 3)
      A(
        'lr6',
        `Le salaire ${job}, et ça se fait monter un burger tiède au troisième. Monseigneur.`,
        1,
      );
    if (on.sapes && N('vêtements') >= 3)
      A('lr7', `Le salaire ${job}, le dressing d'une influenceuse, et zéro endroit où aller.`, 1);
    if (on.alcool && N('alcool') >= 4)
      A('lr8', `T'as le salaire ${job} et la note de bar d'un ministre. En moins utile, bordel.`);
  } else if (rev && tot > rev * 0.9) {
    A('lr9', `Un vrai salaire d'adulte, géré par un gamin de six ans sous sucre.`, 1);
    A('lr10', `Tu gagnes bien ta vie, et tu la perds au même rythme. Quel putain de talent.`);
  }
  if (rev && tot > rev * 1.15)
    A('lt1', `Tu dépenses plus que tu gagnes. Même l'État te trouve irresponsable.`, 1);
  if (gras > co && gras > 2000)
    A('lt2', `Plus de fast-food que de courses. T'as pas un frigo, t'as une lampe de merde.`);
  return L;
}
