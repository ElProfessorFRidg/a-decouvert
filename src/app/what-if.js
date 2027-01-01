// « Et si » : des leviers, et le futur qui bouge. L'essai est gardé jusqu'à ce qu'on l'efface.
const simNow = () => ({ red: {}, cut: [], stop: {}, buy: 0, buyIn: 0, more: 0, ...S.sim });
const stopGrp = name => grp(merchantData(name)?.cat || 'a_classer');
const simOn = x =>
  Object.values(x.red).some(Boolean) ||
  x.cut.length > 0 ||
  Object.keys(x.stop).length > 0 ||
  x.more > 0 ||
  x.buy > 0;
// Ce que « Garder » sait garder : des parts plus petites et des abonnements à couper.
function simKeep(x = simNow(), pace = dailyPace()) {
  const by = {};
  Object.entries(x.red).forEach(([g, p]) => {
    if (p && pace?.m[g] > 0) by[g] = pace.m[g] * 30.44 * (1 - p / 100);
  });
  Object.entries(x.stop).forEach(([n, m]) => {
    const g = stopGrp(n),
      was = by[g] ?? (pace?.m[g] || 0) * 30.44;
    if (was > 0) by[g] = Math.max(0, was - m * (1 - (x.red[g] || 0) / 100));
  });
  return {
    // Une part à 0 € se lirait « pas de part »
    env: Object.fromEntries(
      Object.entries(by).map(([g, v]) => [g, Math.max(500, Math.round(v / 500) * 500)]),
    ),
    cut: subs().filter(s => x.cut.includes(s.k)),
  };
}
function simRun(x = simNow(), days = 90) {
  const pace = dailyPace(),
    // Un commerçant arrêté dans un groupe déjà baissé ne fait gagner que ce qui restait
    stop = Object.entries(x.stop).reduce(
      (v, [n, m]) => v + (m / 30.44) * (1 - (x.red[stopGrp(n)] || 0) / 100),
      0,
    ),
    save = Object.entries(x.red).reduce((v, [g, p]) => v + ((pace?.m[g] || 0) * p) / 100, 0) + stop,
    cut = new Set(x.cut),
    off = subs().filter(s => cut.has(s.k)),
    mod = { save, cut, buy: x.buy, buyIn: x.buyIn, more: x.more },
    gain = Math.round(save * 30.44) + off.reduce((v, s) => v + s.mon, 0) + x.more,
    a = forecast(days),
    b = forecast(days, mod);
  return {
    x,
    pace,
    gain,
    a,
    b,
    goals: S.goals
      .filter(g => g.s < g.t)
      .map((g, i) => ({ g, was: goalEta(g), now: goalEta(g, i ? 0 : gain, i ? 0 : x.buy) })),
  };
}
