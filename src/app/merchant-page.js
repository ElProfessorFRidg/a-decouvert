// Tout ce qu'on sait d'un commerçant.
function merchantData(name) {
  const L = TX.filter(t => t.amt < 0 && !isTr(t.cat) && disp(t) === name).sort((a, b) =>
    a.d.localeCompare(b.d),
  );
  if (!L.length) return null;
  const now = new Date(),
    val = t => spendBy([t]).tot,
    tot = L.reduce((x, t) => x + val(t), 0),
    first = L[0],
    last = L.at(-1),
    gaps = L.slice(1).map((t, i) => E.dayDiff(t.d, L[i].d)),
    med = l => l.slice().sort((x, y) => x - y)[l.length >> 1],
    mid = t => L.filter(t).map(t => -t.amt),
    months = [];
  for (let i = 11; i >= 0; i--) {
    const a = ymd(new Date(now.getFullYear(), now.getMonth() - i, 1)),
      b = ymd(new Date(now.getFullYear(), now.getMonth() - i + 1, 1));
    if (b > firstDate().slice(0, 10))
      months.push({ k: a, v: L.filter(t => t.d >= a && t.d < b).reduce((x, t) => x + val(t), 0) });
  }
  const dows = Array(7).fill(0);
  L.forEach(t => dows[(E.pYMD(t.d.slice(0, 10)).getDay() + 6) % 7]++);
  const top = Math.max(...dows),
    y = ymd(new Date(now.getFullYear() - 1, now.getMonth(), now.getDate())),
    year = L.filter(t => t.d >= y),
    rank = {};
  inR(y, dkey(now) + 'T99').forEach(t => {
    if (t.amt < 0 && !isTr(t.cat)) rank[disp(t)] = (rank[disp(t)] || 0) + val(t);
  });
  const half = L.length >> 1,
    p0 = L.length >= 6 ? med(mid((t, i) => L.indexOf(t) < half)) : null,
    p1 = L.length >= 6 ? med(mid(t => L.indexOf(t) >= half)) : null;
  return {
    name,
    L,
    n: L.length,
    tot,
    cat: last.cat,
    first: first.d,
    last: last.d,
    avg: Math.round(tot / L.length),
    min: Math.min(...L.map(t => -t.amt)),
    max: Math.max(...L.map(t => -t.amt)),
    every: gaps.length ? med(gaps) : null,
    since: E.dayDiff(dkey(now), last.d),
    dow: L.length >= 4 && top / L.length >= 0.4 ? dows.indexOf(top) : null,
    months,
    year: year.reduce((x, t) => x + val(t), 0),
    rank:
      Object.entries(rank)
        .sort((a, b) => b[1] - a[1])
        .findIndex(x => x[0] === name) + 1,
    price: p0 && Math.abs(p1 - p0) >= Math.max(20, p0 * 0.04) ? { from: p0, to: p1 } : null,
    sub: subs().find(s => s.ids.includes(last.id)) || null,
  };
}
