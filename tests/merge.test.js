/* fusion entre appareils : rien ne se perd, rien ne ressuscite */
const E = require('../src/engine.js');
let f = 0;
const ok = (n, c, i) => {
  console.log((c ? 'OK ' : 'ÉCHEC ') + n, c ? '' : JSON.stringify(i));
  if (!c) f++;
};
const T = (id, o = {}) => ({
  id,
  src: 'import',
  bd: '2026-12-01',
  amt: -500,
  lbl: 'KFC ' + id,
  cat: 'fastfood',
  created: 1,
  ...o,
});
const st = (S, TX) => ({ S: { updatedAt: 1, trash: [], rules: [], mem: {}, ...S }, TX }),
  by = (m, id) => m.TX.find(t => t.id === id);
let b = st({ rev: 100, bud: { a: 1 } }, [T('1'), T('2'), T('3')]);
let m = E.mergeState(
  b,
  st({ updatedAt: 5, rev: 200, bud: { a: 1, b: 2 } }, [
    T('1', { note: 'moi', edited: 5 }),
    T('2'),
    T('3'),
    T('A', { src: 'manuel' }),
  ]),
  st({ updatedAt: 9, rev: 100, bud: { a: 7 }, ton: 'cash' }, [
    T('1'),
    T('2', { cat: 'bar', edited: 8 }),
    T('B', { src: 'manuel' }),
  ]),
);
ok(
  'chaque côté garde ses changements',
  by(m, '1').note === 'moi' && by(m, '2').cat === 'bar' && by(m, 'A') && by(m, 'B'),
  m.TX,
);
ok('supprimée ailleurs et pas touchée ici : supprimée', !by(m, '3'));
ok(
  'réglages fusionnés clé par clé',
  m.S.rev === 200 && m.S.ton === 'cash' && m.S.bud.a === 7 && m.S.bud.b === 2,
  m.S,
);
m = E.mergeState(
  b,
  st({}, [T('1', { note: 'x', edited: 5 }), T('2'), T('3')]),
  st({ trash: [T('1', { trashedAt: 9 })] }, [T('2'), T('3')]),
);
ok(
  'modifiée ici, supprimée ailleurs : gardée et sortie de la corbeille',
  by(m, '1') && !m.S.trash.length,
  m,
);
m = E.mergeState(
  b,
  st({}, [T('1', { note: 'x', edited: 5 }), T('2'), T('3')]),
  st({}, [T('1', { note: 'y', edited: 6 }), T('2'), T('3')]),
);
ok('modifiée des deux côtés : la plus récente', by(m, '1').note === 'y');
m = E.mergeState(
  null,
  st({ updatedAt: 9, mem: { a: 'x' } }, [T('1')]),
  st({ updatedAt: 5, mem: { b: 'y' }, trash: [T('1', { trashedAt: 99 })] }, [T('2')]),
);
ok(
  'sans base : union, mais une suppression plus récente tient',
  !by(m, '1') && by(m, '2') && m.S.mem.a === 'x' && m.S.mem.b === 'y',
  m,
);
m = E.mergeState(
  st({}, []),
  st({}, [T('i1', { lbl: 'KFC' }), T('i2', { lbl: 'KFC' })]),
  st({}, [T('j1', { lbl: 'KFC' }), T('j2', { lbl: 'KFC' }), T('j3', { lbl: 'KFC' })]),
);
ok(
  'même relevé importé sur 2 appareils : 3 achats identiques restent 3',
  m.TX.length === 3,
  m.TX.map(t => t.id),
);
m = E.mergeState(
  b,
  st({ rules: [{ m: 'kfc', c: 'x' }], goals: [{ id: 'g', s: 5 }] }, b.TX),
  st(
    {
      rules: [{ m: 'bar', c: 'y' }],
      goals: [
        { id: 'g', s: 5 },
        { id: 'h', s: 1 },
      ],
    },
    b.TX,
  ),
);
ok('règles et objectifs des deux côtés', m.S.rules.length === 2 && m.S.goals.length === 2, m.S);
ok(
  'identiques : rien ne change',
  JSON.stringify(E.mergeState(null, b, b).TX) === JSON.stringify(b.TX),
);
{
  const L = (p, n) => Array.from({ length: n }, (_, i) => T(p + i));
  const t = Date.now();
  E.mergeState(st({}, L('x', 5000)), st({}, L('x', 5000)), st({}, L('x', 5000).concat(L('y', 50))));
  ok('5 000 opérations fusionnées en ' + (Date.now() - t) + ' ms', Date.now() - t < 800);
}
console.log(f + ' échec');
process.exit(f ? 1 : 0);
