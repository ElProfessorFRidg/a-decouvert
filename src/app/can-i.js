// « Je peux ? » : un prix, et ce qu'il change vraiment.
function goalRate(g) {
  const from = dkey(addD(new Date(), -90)),
    // Le premier versement est l'argent déjà là à la création, sauf si on sait qu'il n'y en avait pas
    H = g.h || [],
    h = (g.s0 === 0 ? H : H.slice(1)).filter(x => x.d >= from && x.v > 0),
    real = h.reduce((x, y) => x + y.v, 0) / 3;
  return (
    real || Math.round(saveAmt(stats(0).rev) / Math.max(1, S.goals.filter(x => x.s < x.t).length))
  );
}
// Mois où l'objectif sera atteint à ce rythme, null s'il n'avance pas.
function goalEta(g, more = 0, less = 0) {
  const left = g.t - g.s + less,
    r = goalRate(g) + more;
  if (left <= 0) return { m: 0, at: new Date() };
  if (r <= 0) return null;
  const m = left / r;
  return m > 240 ? null : { m, at: addD(new Date(), Math.ceil(m * 30.44)) };
}
// L'achat prévu dont on parle, s'il existe : il ne doit pas compter deux fois.
const planFor = (v, name) =>
  (S.plans || []).find(
    p => !p.done && p.amt === v && plain(p.name).slice(0, 40).trim() === plain(name || '').trim(),
  );
function canBuy(v, name) {
  const f = forecast(62, { skip: planFor(v, name)?.id }),
    s = stats(0),
    up = untilPay(f),
    pace = f.pace?.v || 0,
    end = up ? up.days : s.roll ? 30 : s.dl || 30,
    // Le budget compte déjà les espèces, le solde du compte non
    W = S.bal?.acct === 'cash' ? 0 : Math.max(0, wallet().bal),
    left = f.known && up ? up.left + W : s.rav,
    before = left / end,
    after = (left - v) / end,
    // Sans rentrée d'argent connue, tout solde finit à zéro : on ne juge que jusqu'à la fin du mois
    n = up ? f.V.length : Math.min(f.V.length, end + 1),
    V = f.V.slice(0, n),
    // Les billets peuvent payer à la place de la carte, s'il en reste de quoi renflouer le compte
    min0 = f.known ? Math.min(...V) : null,
    fill = f.known ? Math.max(0, f.floor - min0) : 0,
    byCash = f.known && v > 0 && min0 - v < f.floor && W - v >= fill,
    low = f.known ? min0 - (byCash ? 0 : v) : null,
    lowAt = f.K[V.indexOf(Math.min(...V))],
    under = f.known ? V.findIndex(x => x < f.floor) : -1,
    base = under >= 0;
  // Premier jour où l'achat ne fait plus passer sous le minimum, même plus tard
  let ok = -1;
  if (f.known) {
    let min = Infinity;
    for (let i = n - 1; i >= 0; i--) {
      min = Math.min(min, V[i]);
      if (min - v >= f.floor) ok = i;
      else break;
    }
  }
  const g = S.goals.filter(x => x.s < x.t).sort((a, b) => a.d.localeCompare(b.d))[0],
    rate = g ? goalRate(g) : 0,
    k =
      left - v < 0 || (low != null && low < f.floor && !byCash)
        ? 'non'
        : after < Math.min(pace * 0.6, before * 0.6)
          ? 'serre'
          : 'oui';
  return {
    k,
    v,
    known: f.known,
    before: Math.max(0, before),
    byCash,
    fill,
    cash: W,
    // Le seuil entre « oui » et « serré », et les jours jugés
    tight: Math.min(pace * 0.6, before * 0.6),
    n,
    after,
    end,
    pay: up?.pay || null,
    left: left - v,
    low,
    lowAt,
    floor: f.floor,
    base,
    under: base ? f.K[under] : null,
    short: Math.max(0, v - left, low == null || byCash ? 0 : f.floor - low),
    when: k === 'non' && ok > 0 ? f.K[ok] : null,
    hours: S.taux > 0 ? v / S.taux : null,
    goal: g && rate > 0 ? { n: g.n, days: Math.round((v / rate) * 30.44) } : null,
    V: f.V,
    W: f.V.map(x => x - (byCash ? 0 : v)),
    K: f.K,
  };
}
/** L'accueil classique parle de budget : quand il est plus court que le compte, c'est lui qui limite. */
function budgetCaps(c0) {
  const s = stats(0),
    F = mtFace(s),
    c = monthCaps(c0, s);
  if (!F?.nm) return c;
  const face = { n: F.nm, was: F.left, now: F.left - c.v };
  return c.k === 'non' || face.now >= 0
    ? { ...c, face }
    : { ...c, face, k: 'serre', over: c.v - Math.max(0, F.left), spent: F.left < 0, of: F.of };
}
function monthCaps(c, s) {
  if (!c.known || !c.pay || !(s.dispo > 0) || s.rav >= c.left + c.v) return c;
  const end = s.roll ? 30 : s.dl || 1,
    before = Math.max(0, s.rav) / end,
    after = (s.rav - c.v) / end,
    out = { ...c, before, after };
  if (c.k === 'non') return out;
  return {
    ...out,
    k: after < 0 || after < Math.min(c.tight, before * 0.6) ? 'serre' : 'oui',
    left: s.rav - c.v,
    over: Math.max(0, c.v - Math.max(0, s.rav)),
    spent: s.rav < 0,
    pay: { ...c.pay, k: dkey(addD(s.b, -1)) },
  };
}
