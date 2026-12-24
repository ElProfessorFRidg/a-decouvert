/* Détection d'abonnements, données synthétiques. */
const E = require('../src/engine.js');
let pass = 0,
  fail = 0;
const F = [
  [5, 9, 'hebdomadaire', 52 / 12, 7],
  [12, 17, 'toutes les 2 semaines', 26 / 12, 14],
  [25, 35, 'mensuel', 1, 0],
  [55, 66, 'tous les 2 mois', 0.5, 61],
  [84, 98, 'trimestriel', 1 / 3, 91],
  [175, 190, 'semestriel', 1 / 6, 182],
  [350, 380, 'annuel', 1 / 12, 365],
];
const ok = (n, c, i = '') => {
  c ? pass++ : fail++;
  console.log(c ? 'OK   ' : 'ÉCHEC', n, c ? '' : JSON.stringify(i));
};
const mon = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const L = (arr, lbl = 'X') => arr.map(([d, a], i) => ({ i, d, a, lbl }));
const R = (arr, o = {}) =>
  E.recur(L(arr, o.lbl), { F, abo: o.abo !== false, amb: !!o.amb, hz: o.hz || '2026-12-10' });
{
  const a = [];
  for (let m = 1; m <= 11; m++) a.push([mon(2026, m, 8), 11.12]);
  const s = R(a);
  ok(
    '1. mensuel stable',
    s.length === 1 && s[0].f[2] === 'mensuel' && s[0].n === 11 && !s[0].change,
    s,
  );
}
{
  const a = [];
  for (let m = 1; m <= 6; m++) a.push([mon(2026, m, 5), 13.49]);
  for (let m = 7; m <= 11; m++) a.push([mon(2026, m, 5), 19.99]);
  const s = R(a);
  ok(
    '2. changement de formule fusionné',
    s.length === 1 &&
      s[0].n === 11 &&
      s[0].change &&
      s[0].change.to === 19.99 &&
      s[0].first === 13.49,
    s,
  );
}
{
  const a = [];
  for (let m = 1; m <= 10; m++) a.push([mon(2026, m, 5), 13.49]);
  a.push([mon(2026, 11, 5), 19.99]);
  const s = R(a);
  ok(
    '3. nouvelle formule payée une seule fois',
    s.length === 1 && s[0].n === 11 && s[0].amt === 19.99,
    s,
  );
}
{
  const a = [
    [mon(2025, 3, 14), 69.99],
    [mon(2026, 3, 14), 69.99],
  ];
  const s = R(a);
  ok('4. annuel sur 2 ans', s.length === 1 && s[0].f[2] === 'annuel', s);
}
{
  const s = R([[mon(2026, 3, 14), 69.99]], { lbl: 'DISNEY PLUS ABONNEMENT ANNUEL' });
  ok('5. annuel nommé, un seul paiement', s.length === 1 && s[0].f[2] === 'annuel', s);
}
{
  const a = [];
  for (let m = 1; m <= 11; m++) a.push([mon(2026, m, 2), 0.99]);
  a.push(
    [mon(2026, 2, 17), 4.99],
    [mon(2026, 5, 3), 15],
    [mon(2026, 9, 21), 15],
    [mon(2026, 10, 1), 1.99],
  );
  a.sort((x, y) => x[0].localeCompare(y[0]));
  const s = R(a, { amb: true });
  ok(
    '6. Apple : iCloud repéré, achats ponctuels ignorés',
    s.length === 1 && s[0].amt === 0.99 && s[0].n === 11,
    s,
  );
}
{
  const s = R(
    [
      [mon(2026, 4, 2), 15],
      [mon(2026, 5, 2), 15],
    ],
    { amb: true, lbl: 'APPLE.COM/BILL CARTE CADEAU' },
  );
  ok('7. carte cadeau jamais un abo', s.length === 0, s);
}
{
  const s = R(
    [
      [mon(2026, 2, 10), 25],
      [mon(2026, 9, 3), 25],
    ],
    { amb: true },
  );
  ok('8. deux achats au hasard : rien', s.length === 0, s);
}
{
  const a = [];
  for (let m = 1; m <= 11; m++) if (m !== 6) a.push([mon(2026, m, 8), 9.99]);
  const s = R(a);
  ok('9. un mois sauté toléré', s.length === 1 && s[0].n === 10, s);
}
{
  const s = R([[mon(2026, 12, 2), 8.99]]);
  ok('10. nouvel abo récent à confirmer', s.length === 1 && s[0].kind === 'new', s);
}
{
  const s = R([[mon(2026, 1, 2), 8.99]], { amb: true });
  ok('11. achat unique Apple : rien', s.length === 0, s);
}
{
  const a = [];
  for (let m = 1; m <= 11; m++)
    a.push([
      mon(2026, m, [3, 17, 9, 28, 12, 1, 22, 14, 6, 30, 19][m - 1]),
      [12, 30, 8, 55, 21, 9, 40, 17, 26, 11, 33][m - 1],
    ]);
  const s = R(a, { abo: false });
  ok('12. courses irrégulières : rien', s.length === 0, s);
}
{
  const a = [];
  for (let m = 1; m <= 5; m++) a.push([mon(2026, m, 5), 0.99]);
  for (let m = 6; m <= 11; m++) a.push([mon(2026, m, 5), 2.99]);
  const s = R(a, { amb: true });
  ok('13. iCloud 50 Go → 200 Go fusionné', s.length === 1 && s[0].n === 11 && s[0].change, s);
}
{
  const a = [];
  for (let m = 1; m <= 11; m++) a.push([mon(2026, m, 8), 11.12], [mon(2026, m, 20), 5.99]);
  const s = R(a, { amb: true });
  ok('14. deux abos au même endroit séparés', s.length === 2 && s.every(x => x.n === 11), s);
}
{
  const a = [
    [mon(2026, 1, 4), 0.99],
    [mon(2026, 2, 4), 9.99],
    [mon(2026, 3, 4), 9.99],
    [mon(2026, 4, 4), 9.99],
  ];
  const s = R(a);
  ok("15. mois d'essai à prix réduit", s.length === 1 && s[0].n === 4, s);
}
{
  const a = [];
  for (let m = 1; m <= 11; m++)
    a.push([mon(2026, m, 5), [61.2, 58.4, 55, 49.9, 44.1, 40.3, 38, 39.5, 45, 52.6, 60.1][m - 1]]);
  const s = R(a);
  ok('16. facture variable (énergie) mensuelle', s.length === 1, s);
}
{
  const a = [
    [mon(2026, 1, 3), 20],
    [mon(2026, 1, 4), 20],
    [mon(2026, 1, 20), 20],
    [mon(2026, 3, 1), 20],
  ];
  const s = R(a, { abo: false });
  ok('17. montant rond irrégulier : rien', s.length === 0, s);
}
console.log(`\n${pass} réussis, ${fail} échoués`);
process.exit(fail ? 1 : 0);
