// Défis suivis tout seuls depuis les opérations. Rien n'est gagné avant que le relevé ne le confirme.
const DODGE = [
  'livraison',
  'fastfood',
  'cafe',
  'bar',
  'tabac',
  'resto',
  'vtc',
  'vetements',
  'en_ligne',
  'jeux_achat',
  'boulangerie',
];
const defiHit = (d, t) =>
  t.amt < 0 &&
  !t.demo &&
  !isTr(t.cat) &&
  (!d.c || parts(t).some(p => p.c === d.c || 'g:' + grp(p.c) === d.c));
function defiState(d, now = new Date()) {
  const today = dkey(now),
    end = ymd(addD(E.pYMD(d.a), d.n)),
    L = inR(d.a, end).filter(t => defiHit(d, t)),
    spent = L.reduce(
      (x, t) =>
        x -
        parts(t).reduce(
          (y, p) => y + (!d.c || p.c === d.c || 'g:' + grp(p.c) === d.c ? p.v : 0),
          0,
        ),
      0,
    ),
    day = Math.min(d.n, Math.max(0, E.dayDiff(today, d.a) + 1)),
    data = bankEnd() || dataEnd(),
    lost = d.max ? spent > d.max : L.length > 0,
    over = today >= end,
    sure = data && ymd(addD(E.pYMD(data), 1)) >= end;
  return {
    k: lost ? 'raté' : over ? (sure ? 'gagné' : 'attente') : 'cours',
    day,
    left: Math.max(0, d.n - day),
    L,
    spent,
    end,
    by: lost
      ? L.slice()
          .sort((x, y) => x.d.localeCompare(y.d))
          .at(d.max ? -1 : 0)
      : null,
  };
}
const defiName = d => {
  const who = d.c ? (d.c.startsWith('g:') ? GROUPS[d.c.slice(2)]?.[0] : CAT[d.c]?.n) || '' : '';
  return d.max
    ? `${d.c ? who : 'Toutes tes dépenses'} sous ${f0(d.max)} pendant ${d.n} jours`
    : d.c
      ? `${d.n} jours sans ${who.charAt(0).toLowerCase() + who.slice(1)}`
      : `${d.n} jours sans rien dépenser`;
};
// Ce qui revient assez souvent pour que s'en passer compte, avec ce que ça ferait gagner.
function defiIdeas() {
  const now = new Date(),
    from = dkey(addD(now, -56)),
    cov = Math.max(7, coverage(from, dkey(now)).days),
    by = {};
  inR(from, dkey(now) + 'T99').forEach(
    t =>
      t.amt < 0 &&
      parts(t).forEach(p => {
        if (!DODGE.includes(p.c)) return;
        const x = (by[p.c] = by[p.c] || { c: p.c, v: 0, n: 0 });
        x.v -= p.v;
        x.n++;
      }),
  );
  const busy = new Set(
      (S.defis || []).filter(d => !d.end && defiState(d).k === 'cours').map(d => d.c),
    ),
    out = Object.values(by)
      .filter(x => x.n >= 3 && !busy.has(x.c))
      .map(x => ({ c: x.c, week: Math.round((x.v / cov) * 7), freq: (x.n / cov) * 7 }))
      .sort((a, b) => b.week - a.week)
      .slice(0, 3)
      .map(x => ({ c: x.c, n: x.freq >= 2 ? 7 : 14, gain: x.freq >= 2 ? x.week : x.week * 2 }));
  const pace = dailyPace();
  if (pace?.v > 300)
    out.push({
      c: '',
      n: 7,
      max: Math.max(500, Math.round((pace.v * 7 * 0.8) / 500) * 500),
      gain: Math.round(pace.v * 7 * 0.2),
    });
  return out;
}

// La semaine, du lundi au dimanche, face à tes semaines d'avant.
function weekData(off = 0, now = new Date()) {
  const mon = addD(E.pYMD(dkey(now)), -((now.getDay() + 6) % 7) + 7 * off),
    span = o => [ymd(addD(mon, 7 * o)), ymd(addD(mon, 7 * o + 7))],
    [a, b] = span(0),
    L = inR(a, b).filter(t => t.amt < 0 && !isTr(t.cat)),
    first = firstDate().slice(0, 10),
    days = Array.from({ length: 7 }, (_, i) => {
      const k = ymd(addD(mon, i));
      return { k, v: spendBy(L.filter(t => t.d.slice(0, 10) === k)).tot };
    }),
    past = [];
  for (let o = -1; o >= -8; o--) {
    const [x, y] = span(o);
    if (x >= first) past.push(spendBy(inR(x, y)).tot);
  }
  const sp = spendBy(L),
    prev = past[0] ?? null,
    by = {},
    was = past.length ? spendBy(inR(...span(-1))).m : {};
  L.forEach(t => {
    const k = disp(t),
      x = (by[k] = by[k] || { name: k, v: 0, n: 0, cat: t.cat });
    x.v += spendBy([t]).tot;
    x.n++;
  });
  return {
    a,
    b,
    L,
    tot: sp.tot,
    m: sp.m,
    days,
    prev,
    avg: past.length ? Math.round(past.reduce((x, y) => x + y, 0) / past.length) : null,
    weeks: past.length,
    free: days.filter(d => !d.v && d.k <= dataEnd()).length,
    top: Object.values(by).sort((x, y) => y.v - x.v),
    big: L.slice().sort((x, y) => x.amt - y.amt)[0] || null,
    move: Object.keys({ ...sp.m, ...was })
      .map(g => ({ g, d: (sp.m[g] || 0) - (was[g] || 0) }))
      .sort((x, y) => Math.abs(y.d) - Math.abs(x.d))[0],
    sort: L.filter(t => toCheck(t) && !t.userCat).length,
  };
}
