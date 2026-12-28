// Décale d'un nombre de jours de calendrier, pas de 24 h (changement d'heure)
function addD(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
const DEF = {
  v: 2,
  startDay: 1,
  bascule: 5,
  rev: 52000,
  epargne: 5000,
  taux: 1100,
  repasMaison: 10,
  coutMaison: '',
  barPct: 90,
  boitePct: 70,
  ton: 'neutre',
  livret: 2,
  maxDehors: 2,
  ia: true,
  theme: 'system',
  start: 'transactions',
  density: 'confort',
  rules: [],
  mem: {},
  bud: {},
  goals: [],
  subs: {},
  imports: [],
  held: [],
  trash: [],
  accounts: [],
  profiles: {},
  wiped: false,
  updatedAt: 0,
};
let S = JSON.parse(JSON.stringify(DEF)),
  TX = [],
  BYID = new Map(),
  demo = false,
  sample = null,
  canImg = false,
  downloads = null;
// Un écran repose dix fois la même question (abonnements, habitudes) : une seule réponse le temps de
// l'afficher, oubliée ensuite, donc jamais périmée.
let _once = null;
const once = (k, f) => {
  if (!_once) return f();
  if (!_once.has(k)) _once.set(k, f());
  return _once.get(k);
};
function drawOnce(f) {
  if (_once) return f();
  _once = new Map();
  try {
    return f();
  } finally {
    _once = null;
  }
}
function reindex() {
  BYID = new Map(TX.map(t => [t.id, t]));
  TX.forEach(E.derive);
}
function parts(t) {
  if (t.amt >= 0) return [{ c: t.cat, v: t.amt }];
  const tot = -t.amt;
  let out = [],
    rest = tot;
  (t.splits || []).forEach(s => {
    if (s.v > 0 && CAT[s.c]) {
      out.push({ c: s.c, v: s.v });
      rest -= s.v;
    }
  });
  if (rest > 0) out.push({ c: t.cat, v: rest });
  // « Ma part » vaut avant que les autres paient ; s'ils rendent plus, c'est ce qui reste qui compte
  const ref = refundShare(t),
    part = t.part != null ? Math.min(t.part, tot - ref) : ref > 0 ? tot - ref : null;
  if (part != null && part >= 0 && part < tot) {
    /* Ma part (ou ce qui reste après remboursement) répartie au prorata, reste du centime sur la plus grosse part */ const k =
      part / tot;
    let s = 0;
    out = out.map(p => {
      const v = Math.floor(p.v * k);
      s += v;
      return { c: p.c, v };
    });
    if (out.length) out.sort((a, b) => b.v - a.v)[0].v += part - s;
  }
  return out.map(p => ({ c: p.c, v: -p.v }));
}
