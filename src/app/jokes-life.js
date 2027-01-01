// Phrases du haut sur ta vraie vie : ton niveau de revenu face à ton train de vie.
// Claude reçoit des faits en mots, des totaux par thème et quelques achats : ni revenu exact, ni
// solde, ni commerçant. Il écrit [BAR] ou [L1], et l'app met le vrai nom ici.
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
const lastPay = rev =>
  TX.filter(
    t =>
      t.amt >= Math.max(20000, rev * 0.4) &&
      !isTr(t.cat) &&
      t.cat !== 'rev_remb' &&
      E.effDate(t) >= dkey(addD(new Date(), -60)),
  ).sort((a, b) => E.effDate(b).localeCompare(E.effDate(a)))[0];
/** Nombre de jours avant que la moitié d'une paie soit partie, ou 0. */
function halfOf(pay) {
  const d0 = E.effDate(pay);
  let s = 0;
  const half = inR(d0, dkey(new Date()) + 'T99')
    .filter(t => t.amt < 0 && !isTr(t.cat))
    .sort((a, b) => E.effDate(a).localeCompare(E.effDate(b)))
    .find(t => (s -= t.amt) >= pay.amt / 2);
  return half ? E.dayDiff(E.effDate(half), d0) + 1 : 0;
}
function vanLife(H = vanHab()) {
  const td = dkey(new Date()),
    from = dkey(addD(new Date(), -29)),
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
  const pay = lastPay(rev);
  if (rev && pay) {
    const j = halfOf(pay);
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
const LIFE_NON =
  /\bados?\b|adolescent|mineure?s?\b|coll[ée]gien|lyc[ée]en|en chaleur|sexe|sexuel|porno|\bbais(e|es|ez|er)\b|\bbite|couilles|\bputes?\b|\bviols?\b|viol(er|é)/i;
/** Une phrase de Claude prête à afficher, ou '' : chiffre inventé, repère inconnu, trop longue. */
function lifeText(t, F) {
  t = vanCheck(t, F.facts);
  const tags = t.match(/\[[^\]]*\]/g) || [];
  if (!t || tags.some(x => !F.names[x.slice(1, -1)])) return '';
  // Vu à l'essai : l'exagération peut déraper, la consigne ne suffit pas
  if (LIFE_NON.test(t)) return '';
  // Elle peut ressortir dans deux jours
  if (/\b(hier|aujourd.hui|demain|ce soir|ce matin|cette nuit)\b/i.test(t)) return '';
  // Un relevé lu à voix haute ne fait rire personne : un chiffre au plus, ni date, ni pourcentage
  if (
    (t.match(/\d+(?:[ \u00a0\u202f,]\d+)*/g) || []).length > 1 ||
    /%|\bpar an\b|\d+ ?jours\b/.test(t)
  )
    return '';
  t = namePut(t, k => F.names[k] && [F.names[k]]);
  return t.length <= 110 ? t : '';
}
// À augmenter quand la consigne change de ton : les phrases gardées ne ressortent plus
const LIFE_V = 3,
  LIFE_LOW = 8,
  LIFE_GAP = 10 * 60e3,
  LIFE_MAX = 4;
let lifeTry = 0;
/** Ce que Claude reçoit : des totaux et des faits où chaque commerce est un repère. */
function lifeData() {
  const H = vanHab(),
    F = vanLife(H);
  if (F.facts.length < 5) return F;
  // Un tirage différent à chaque fournée : les mêmes faits redonneraient les mêmes vannes. Peu de
  // faits : devant une longue liste, il la récite au lieu de blaguer
  const own = tuForAI(vanFacts(), H, F.names);
  while (own.length && F.facts.length < 22)
    F.facts.push(own.splice(Math.floor(Math.random() * own.length), 1)[0]);
  return F;
}
/** Une fournée quand il ne reste presque plus de phrases pas encore vues, quatre par jour au plus. */
async function lifeAsk() {
  const now = Date.now(),
    lv = VAN(),
    td = dkey(new Date());
  if (!vanAI() || document.hidden || now - lifeTry < LIFE_GAP) return;
  const seen = new Set(S.vq || []),
    used = S.vIPn?.d === td ? S.vIPn.n : 0;
  if (
    used >= LIFE_MAX ||
    lifePool().filter(x => !seen.has(x[0]) && (!frontOn() || vanTwo(x[1]))).length >= LIFE_LOW
  )
    return;
  const F = lifeData();
  if (F.facts.length < 5) return;
  lifeTry = now;
  const ton = vanTon(),
    old = S.vIP?.lv === lv && S.vIP.v === LIFE_V ? S.vIP.L : [];
  const r = await ask(
    `${LIFE_ASK}
Ton : ${VAN_TON[ton]}.
Faits : ${JSON.stringify(F.facts)}
Relis-toi avant de répondre et réécris ce qui est plat. Réponds UNIQUEMENT en JSON : {"phrases":["…"]}`,
    { cache: false },
    'accueil',
    () => ['accueil', { ton, faits: F.facts, deja: old.slice(-20).map(x => x.k) }],
  );
  S.vIPn = { d: td, n: used + 1 };
  if (VAN() !== lv) return;
  const L = (Array.isArray(r?.phrases) ? r.phrases : [])
    .map(k => ({ k: String(k), t: lifeText(k, F), at: now }))
    .filter(x => x.t);
  if (!L.length) return;
  S.vIP = { lv, v: LIFE_V, L: [...old, ...L].slice(-80) };
  save();
}
// Ce que tu viens de payer, pendant que c'est chaud. Quelques phrases à part : elles se mêlent aux
// autres sans les remplacer, et se jettent au bout de cinq heures.
const MOM_MAX = 2,
  MOM_TTL = 5 * 36e5,
  MOM_GAP = 2 * 36e5;
let momTry = 0;
/** Les achats depuis hier soir, l'heure en clair, chaque commerce remplacé par un repère. */
function momFacts(now = new Date()) {
  const td = dkey(now),
    eve = dkey(addD(now, -1)),
    F = { facts: [], names: {}, sig: '' },
    sum = { nuit: 0, jour: 0 };
  inR(eve, td + 'T99')
    .filter(t => t.amt < 0 && !isTr(t.cat) && VANG.has(grp(t.cat)))
    .map(t => {
      const d = E.effDate(t),
        h = t.noTime ? null : +t.d.slice(11, 13);
      if (d === eve) return h >= 19 ? { t, h, w: 'nuit' } : null;
      return { t, h, w: h != null && h < 6 ? 'nuit' : 'jour' };
    })
    .filter(Boolean)
    .sort((a, b) => b.t.d.localeCompare(a.t.d))
    .slice(0, 8)
    .forEach(({ t, h, w }, i) => {
      const nm = recatName(t),
        what = (CAT[t.cat]?.n || GROUPS[grp(t.cat)][0]).slice(0, 40);
      if (nm) F.names['L' + (i + 1)] = nm;
      sum[w] -= t.amt;
      F.sig += t.id + ' ';
      F.facts.push(
        `${w === 'nuit' ? 'Cette nuit' : "Aujourd'hui"}${h == null ? '' : ` à ${h} h`} : ${nm ? `[L${i + 1}], ` : ''}${what}, ${f0(-t.amt)}`,
      );
    });
  if (F.facts.length > 1)
    for (const [k, n] of [
      ['nuit', 'Cette nuit'],
      ['jour', "Aujourd'hui"],
    ])
      if (sum[k]) F.facts.push(`${n} en tout : ${f0(sum[k])}`);
  return F;
}
function momText(t, F, hour) {
  t = vanCheck(t, [...F.facts, hour]);
  const tags = t.match(/\[[^\]]*\]/g) || [];
  if (!t || tags.some(x => !F.names[x.slice(1, -1)]) || LIFE_NON.test(t)) return '';
  if (/\b(hier|demain|ce soir)\b/i.test(t)) return '';
  t = namePut(t, k => F.names[k] && [F.names[k]]);
  return t.length <= 130 ? t : '';
}
async function momAsk() {
  const now = Date.now(),
    lv = VAN(),
    d = new Date(now),
    td = dkey(d);
  // La tâche n'existe que sur le relais
  if (!vanAI() || !sample.task || document.hidden || now - momTry < LIFE_GAP) return;
  const used = S.vMn?.d === td ? S.vMn.n : 0,
    F = momFacts(d);
  if (used >= MOM_MAX || !F.facts.length || S.vM?.sig === F.sig || now - (S.vM?.at || 0) < MOM_GAP)
    return;
  momTry = now;
  const r = await ask('', { cache: false }, 'accueil', () => [
    'moment',
    {
      ton: vanTon(),
      date: td,
      heure: d.getHours(),
      faits: F.facts,
      deja: (S.vM?.L || []).map(x => x.k.slice(0, 160)),
    },
  ]);
  S.vMn = { d: td, n: used + 1 };
  if (VAN() !== lv) return;
  const L = (Array.isArray(r?.phrases) ? r.phrases : [])
    .map(k => ({ k: String(k), t: momText(k, F, d.getHours()) }))
    .filter(x => x.t);
  S.vM = { lv, at: now, sig: F.sig, L };
  save();
}
const momPool = () =>
  S.vM?.lv === VAN() && Date.now() - S.vM.at < MOM_TTL
    ? S.vM.L.map(x => ['im' + S.vM.at.toString(36) + x.t.slice(0, 40), x.t]).filter(
        x => !(S.vq || []).includes(x[0]),
      )
    : [];
const LIFE_ASK = `Écris 20 phrases d'accueil pour le propriétaire d'une app de budget, un jeune en France qui a demandé à se faire démonter sur sa façon de dépenser. Il touche la phrase pour voir la suivante et envoie les meilleures à ses potes. Tutoiement, français parlé.
Des punchlines courtes, qui font rire un inconnu qui n'a pas vu le compte. Les faits disent de quoi parler, pas quoi réciter : choisis le sujet, oublie le relevé, fais la blague. Un thème absent des faits ne le concerne pas. 16 phrases sans aucun chiffre ni nom d'endroit ; 4 au plus en citent un, en trois mots, avant la chute. Jamais de date, d'heure, de pourcentage ni de moyenne. Une image absurde et concrète, le mot drôle à la fin.
Entre 30 et 90 caractères. Aucun chiffre qui ne soit pas dans les faits. Les repères entre crochets ([L1], [BAR]…) sont des noms propres : garde-les tels quels, sans article ni « au » devant. Jamais « hier », « aujourd'hui » ou « ce soir ». Moque-toi de ses choix et de son train de vie, jamais de son physique, sa santé, sa famille, ses origines ou sa sexualité. Rien de sexuel, aucune image avec un mineur. N'encourage jamais à boire. Pas d'emoji, pas de tiret long, pas de conseil.`;
/** Une phrase qui cite un chiffre ou un jour vieillit vite : elle ne sert que trois jours. */
const lifePool = () =>
  S.vIP?.lv === VAN() && S.vIP.v === LIFE_V
    ? S.vIP.L.filter(
        x => Date.now() - x.at < (/\d|\b\w+di\b|dimanche/i.test(x.t) ? 3 : 14) * DAY,
      ).map(x => ['ip' + x.t.slice(0, 40), x.t])
    : [];
// La suite de « T'as le salaire d'un stagiaire, »
const LIFE_TRAIN = `tu vis comme si t'avais vendu une start-up.
tu flambes comme un héritier sans testament.
et le train de vie d'un dictateur en exil.
tu vis comme le cousin d'un prince.
tu dépenses comme si t'avais gagné au Loto et qu'il restait une heure.
et les exigences d'une diva en fin de carrière.
tu vis comme un rappeur en procès.
tu payes comme un oligarque en cavale.
et des goûts de femme de président.
tu gères comme un roi juste avant la Révolution.
et tu poses ta carte comme un ministre.
et l'assurance d'un mec qui possède l'immeuble.
#et t'agis comme si la banque t'appartenait, abruti.
#tu dépenses comme si c'était celui d'un autre, putain.
#et t'as déjà bouffé celui de l'an prochain, bordel.
#et la gestion d'un gosse lâché dans un Lidl, putain.`;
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
      LIFE_TRAIN.split('\n').forEach((x, i) => {
        const [lv, t] = mixLv(x);
        A(`ls.${i}`, `T'as le salaire ${job}, ${t}`, lv || 1);
      });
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
