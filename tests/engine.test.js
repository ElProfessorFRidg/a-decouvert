/* Tests déterministes du moteur, données 100 % synthétiques. npm test */
const E = require('../src/engine.js');
let pass = 0,
  fail = 0;
const R = [];
const ok = (name, cond, info = '') => {
  if (cond) {
    pass++;
    R.push(['OK', name]);
  } else {
    fail++;
    R.push(['ÉCHEC', name, info]);
  }
};
let n = 0;
const newId = () => 'x' + ++n;
const csv = (rows, h = 'Date opération;Libellé;Montant') =>
  h + '\n' + rows.map(r => r.join(';')).join('\n');
const parse = (txt, name = 'f.csv', o = {}) => E.parseText(name, txt, 'UTF-8', o);
function imp(H, texts, { decide, imports = [], now } = {}) {
  const files = texts.map((t, i) => (typeof t === 'string' ? parse(t, 'f' + i + '.csv') : t));
  const p = E.plan(H, files);
  if (decide) p.items.forEach(decide);
  const r = E.commit(H, p, { imports, newId, now: now || 1e12 + ++n });
  if (r.noop) return { H, p, r };
  imports.push(r.record);
  return { H: r.history, p, r, imports };
}
const cnt = (p, s) => p.items.filter(i => i.status === s).length;

const A = csv([
  ['2026-11-02', 'CARTE 01/11/26 LIDL', '-12,40'],
  ['2026-11-03', 'KFC LILLE', '-9,25'],
  ['2026-11-04', 'VIR ARGENT DE POCHE', '150,00'],
]);
const B = csv([
  ['2026-11-04', 'VIR ARGENT DE POCHE', '150,00'],
  ['2026-11-06', 'CARREFOUR CITY', '-2,35'],
  ['2026-11-07', 'UBER BV', '-14,20'],
]);

/* A : même fichier deux fois */
{
  let x = imp([], [A]);
  const y = imp(x.H, [A]);
  ok(
    'A. même fichier importé deux fois : 0 nouvelle',
    cnt(y.p, 'new') === 0 && y.H.length === 3 && cnt(y.p, 'present') === 3,
    `${cnt(y.p, 'new')} nouvelles`,
  );
}
/* B : chevauchement partiel */
{
  let x = imp([], [A]);
  const y = imp(x.H, [B]);
  ok('B. A puis B chevauchants : seules 2 nouvelles', cnt(y.p, 'new') === 2 && y.H.length === 5);
}
/* C : ordre inverse, même ensemble */
{
  const ab = imp(imp([], [A]).H, [B]).H,
    ba = imp(imp([], [B]).H, [A]).H;
  const k = H =>
    H.map(t => t.bd + t.amt + t.lbl)
      .sort()
      .join();
  ok('C. B puis A donne le même ensemble', k(ab) === k(ba) && ab.length === 5);
}
/* D : deux exports chevauchants dans un même lot */
{
  const x = imp([], [A, B]);
  ok(
    'D. A et B dans le même lot : 5 opérations, 1 reconnue dans le lot',
    x.H.length === 5 && x.p.items.some(i => i.reason === 'KEY_EXACT_BATCH'),
  );
}
/* E : deux achats identiques le même jour */
{
  const F = csv([
    ['2026-11-10', 'CARREFOUR CITY', '-2,35'],
    ['2026-11-10', 'CARREFOUR CITY', '-2,35'],
  ]);
  let x = imp([], [F]);
  const y = imp(x.H, [F]);
  const G = csv([
    ['2026-11-10', 'CARREFOUR CITY', '-2,35'],
    ['2026-11-10', 'CARREFOUR CITY', '-2,35'],
    ['2026-11-10', 'CARREFOUR CITY', '-2,35'],
  ]);
  const z = imp(y.H, [G]);
  ok(
    'E. multiplicité conservée (2), réimport stable (2), 3e achat ajouté (3)',
    x.H.length === 2 && y.H.length === 2 && z.H.length === 3 && cnt(z.p, 'new') === 1,
  );
}
/* F : même montant et date, commerçants différents */
{
  const F = csv([['2026-11-10', 'KFC LILLE', '-9,25']]),
    G = csv([['2026-11-10', 'MCDONALDS ROUBAIX', '-9,25']]);
  const y = imp(imp([], [F]).H, [G]);
  ok('F. commerçants différents : pas de fusion', y.H.length === 2 && cnt(y.p, 'new') === 1);
}
/* G : comptes différents */
{
  const h = 'Date opération;Libellé;Montant;Numéro Compte',
    F = csv([['2026-11-10', 'NETFLIX', '-13,49', '111']], h),
    G = csv([['2026-11-10', 'NETFLIX', '-13,49', '222']], h);
  const y = imp(imp([], [F]).H, [G]);
  ok(
    'G. même opération sur deux comptes : gardées séparément',
    y.H.length === 2 && y.H[0].acct !== y.H[1].acct,
  );
}
/* H : libellé modifié avec référence stable */
{
  const h = 'Date opération;Libellé;Montant;Référence',
    F = csv([['2026-11-10', 'PAYPAL *STEAM', '-19,99', 'R-1']], h),
    G = csv([['2026-11-10', 'PAYPAL EUROPE STEAM GAMES', '-19,99', 'R-1']], h);
  const y = imp(imp([], [F]).H, [G]);
  ok(
    'H. référence stable, libellé changé : modification signalée, pas de doublon',
    y.H.length === 1 && cnt(y.p, 'modified') === 1 && y.r.held.length === 1,
  );
}
/* I : pas d'identifiant, libellé proche : revue manuelle */
{
  const F = csv([['2026-11-10', 'CARTE 09/11 SUPERETTE TOURCOING', '-4,10']]),
    G = csv([['2026-11-11', 'SUPERETTE TOURCOING 4', '-4,10']]);
  const y = imp(imp([], [F]).H, [G]);
  ok(
    'I. candidat plausible sans identifiant : à vérifier, rien fusionné',
    cnt(y.p, 'ambiguous') === 1 && y.H.length === 1 && y.r.held.length === 1,
  );
}
/* J : saisie manuelle même montant, autre commerçant */
{
  const H = [
    {
      id: 'm1',
      src: 'manuel',
      lbl: 'Kebab du Nord',
      amt: -850,
      ud: '2026-11-10T20:00',
      cat: 'fastfood',
      note: 'avec Paul',
    },
  ];
  const y = imp(H, [csv([['2026-11-10', 'CINEMA UGC', '-8,50']])]);
  ok(
    'J. saisie manuelle, autre commerçant : aucune fusion',
    y.H.length === 2 && cnt(y.p, 'manual') === 0 && !y.H[0].linked,
  );
}
/* K : saisie manuelle confirmée puis relevé */
{
  const H = [
    {
      id: 'm1',
      src: 'manuel',
      lbl: 'Kebab du Nord',
      amt: -850,
      ud: '2026-11-10T20:00',
      cat: 'fastfood',
      userCat: true,
      note: 'avec Paul',
      part: 425,
      splits: [{ c: 'cafe', v: 150 }],
    },
  ];
  const y = imp(H, [csv([['2026-11-11', 'CARTE 10/11/26 KEBAB DU NORD', '-8,50']])]);
  const t = y.H.find(t => t.id === 'm1');
  ok(
    'K. saisie puis relevé : rattachée, note/catégorie/part/ventilation intactes',
    y.H.length === 1 &&
      t.linked &&
      t.note === 'avec Paul' &&
      t.part === 425 &&
      t.cat === 'fastfood' &&
      t.splits.length === 1 &&
      t.bd === '2026-11-11' &&
      t.mer === 'Kebab du Nord',
  );
}
/* Paiements reçus en direct : la ligne du relevé les rejoint, même sous un autre nom */
{
  const live = (id, lbl, amt, ud) => ({
    id,
    src: 'manuel',
    lbl,
    amt,
    ud,
    cat: 'bar',
    live: { at: 1 },
  });
  let y = imp(
    [live('d1', 'Le Comptoir', -1250, '2026-11-10T22:40')],
    [csv([['2026-11-12', 'CARTE 10/11/26 SARL JMB LILLE', '-12,50']])],
  );
  ok(
    'direct : même montant et même jour, nom différent, rattaché seul',
    y.H.length === 1 && y.H[0].linked && y.H[0].mer === 'Le Comptoir' && y.H[0].bd === '2026-11-12',
  );
  {
    const geo = { lat: 50.64, lon: 3.06, r: 8, city: 'Lille' },
      z = imp(
        [{ ...live('d1', 'Le Comptoir', -1250, '2026-11-10T22:40'), geo }],
        [csv([['2026-11-12', 'CARTE 10/11/26 SARL JMB LILLE', '-12,50']])],
      ).H;
    ok(
      "direct : le lieu et l'heure restent après le relevé",
      z.length === 1 && z[0].geo?.lat === 50.64 && z[0].ud === '2026-11-10T22:40',
      JSON.stringify(z),
    );
  }
  y = imp(
    [live('d1', 'Le Comptoir', -1250, '2026-11-10T22:40')],
    [
      csv([
        ['2026-11-12', 'CARTE 10/11/26 BILLETTERIE GARE', '-12,50'],
        ['2026-11-12', 'CARTE 10/11/26 LE COMPTOIR LILLE', '-12,50'],
      ]),
    ],
  );
  ok(
    'direct : deux lignes au même prix, chacun la sienne',
    y.H.length === 2 &&
      /COMPTOIR/.test(y.H.find(t => t.id === 'd1').bankLbl || y.H.find(t => t.id === 'd1').lbl),
  );
  y = imp(
    [
      live('d1', 'Le Comptoir', -200, '2026-11-10T22:40'),
      live('d2', 'Le Comptoir', -200, '2026-11-10T23:10'),
    ],
    [
      csv([
        ['2026-11-12', 'CARTE 10/11/26 LE COMPTOIR', '-2,00'],
        ['2026-11-12', 'CARTE 10/11/26 LE COMPTOIR', '-2,00'],
      ]),
    ],
  );
  ok(
    'direct : deux verres au même prix, deux lignes',
    y.H.length === 2 && y.H.every(t => t.linked),
  );
  y = imp(
    [live('d1', 'Le Comptoir', -1250, '2026-11-10T22:40')],
    [csv([['2026-11-13', 'SARL JMB LILLE', '-12,50']])],
  );
  ok(
    "direct : sans date d'achat et sous un autre nom, la question est posée",
    cnt(y.p, 'manual') === 1 && y.p.items[0].decision === 'pending' && !y.H[0].linked,
  );
  y = imp(
    [live('d1', 'Le Comptoir', -1250, '2026-11-02T22:40')],
    [csv([['2026-11-12', 'CARTE 10/11/26 LE COMPTOIR', '-12,50']])],
  );
  ok(
    'direct : une autre fois au même endroit reste une autre opération',
    y.H.length === 2 && !y.H[0].linked,
  );
}
/* L : correction puis réimport */
{
  let x = imp([], [A]);
  const t = x.H.find(t => t.lbl.includes('KFC'));
  t.cat = 'resto';
  t.userCat = true;
  t.note = 'midi';
  t.mer = 'KFC Gare';
  const y = imp(x.H, [A]);
  const u = y.H.find(t => t.lbl.includes('KFC'));
  ok(
    'L. corrections intactes après réimport',
    u.cat === 'resto' &&
      u.note === 'midi' &&
      u.mer === 'KFC Gare' &&
      y.H.length === 3 &&
      u.prov.length === 2,
  );
}
/* M : export partiel ancien */
{
  let x = imp([], [A, B]);
  const y = imp(x.H, [csv([['2026-11-02', 'CARTE 01/11/26 LIDL', '-12,40']])]);
  ok('M. export partiel : aucune suppression', y.H.length === 5);
}
/* N : annuler puis réimporter ; import partagé ; modification après import */
{
  let x = imp([], [A]);
  const r1 = x.r.record;
  let y = imp(x.H, [B]);
  const r2 = y.r.record;
  const u1 = E.undo(y.H, r2.id, r2);
  const shared = u1.history.find(t => t.lbl === 'VIR ARGENT DE POCHE');
  const ok1 = u1.history.length === 3 && shared && shared.prov.length === 1;
  const z = imp(u1.history, [B], { imports: [r1, { ...r2, status: 'annulé' }] });
  const ok2 = z.H.length === 5;
  const w = imp([], [A]);
  const t = w.H[1];
  t.note = 'modifiée';
  t.edited = w.r.record.at + 10;
  const u2 = E.undo(w.H, w.r.record.id, w.r.record);
  ok(
    'N. annulation : partagée gardée, réimport cohérent, modif après import protégée',
    ok1 &&
      ok2 &&
      u2.preview.conflicts.length === 1 &&
      u2.history.length === 1 &&
      u2.trash.length === 2,
  );
}
/* O : double validation du même plan */
{
  const files = [parse(A)];
  const p = E.plan([], files);
  const imports = [];
  const r = E.commit([], p, { imports, newId });
  imports.push(r.record);
  const r2 = E.commit(r.history, p, { imports, newId });
  ok(
    'O. double clic sur Importer : second commit ignoré',
    r2.noop === true && r.history.length === 3,
  );
}
/* P : formats et erreurs */
{
  const f = parse(
    '﻿' +
      csv(
        [
          ['31/02/2026', 'X', '-1,00'],
          ['30/11/2026', '"A ; B"', '1 234,56'],
          ['15/11/26', 'Y', 'abc'],
          ['16/11/2026', 'Z', ''],
          ['', 'Solde au 30/11', ''],
          ['01/12/2026', 'W', '(12.50)'],
        ],
        'Date;Libellé;Montant',
      ),
  );
  const L = f.lines;
  ok(
    'P1. date impossible 31/02 refusée',
    L[0].status === 'invalid' && /Date invalide/.test(L[0].reason),
  );
  ok('P2. montant français 1 234,56 et guillemets', L[1].amt === 123456 && L[1].lbl === 'A ; B');
  ok(
    'P3. montant illisible et vide distingués',
    /illisible/.test(L[2].reason) && L[3].reason === 'Montant vide',
  );
  ok('P4. ligne de synthèse exclue', L[4].status === 'excluded');
  ok('P5. (12.50) négatif', L[5].amt === -1250);
  const dc = parse(
    csv(
      [
        ['2026-11-01', 'A', '12,00', ''],
        ['2026-11-02', 'B', '', '30,00'],
      ],
      'Date;Libellé;Débit;Crédit',
    ),
  );
  ok('P6. débit/crédit séparés', dc.lines[0].amt === -1200 && dc.lines[1].amt === 3000);
  const so = parse(csv([['2026-11-01', 'A', '120,00']], 'Date;Libellé;Solde'));
  ok(
    'P7. colonne Solde seule : jamais prise pour un montant sans validation',
    !so.map.ok && so.map.amt === -1,
  );
  const bo = parse(
    '"Date Opération";"Date Valeur";Libellé;"Libellé Suggéré";Catégorie;"Catégorie Parente";Solde;Commentaire;"Numéro Compte";"Libellé Compte";Solde;Pointage\n2026-11-30;2026-11-30;"CARTE 28/11/26 CARREFOUR CITY CB*7211";"Carrefour City";Alimentation;"Vie quotidienne";-2,35;;00012345;BoursoBank;3.15;Non',
  );
  ok(
    "P8. profil BoursoBank : 1re colonne Solde = montant, 2e ignorée, date d'achat lue",
    bo.map.ok &&
      bo.lines[0].amt === -235 &&
      bo.lines[0].pdate === '2026-11-28' &&
      bo.lines[0].acct === 'n:00012345',
  );
  ok(
    'P9. pNum 1.234 = 1 234,00 et 0,5',
    E.pNum('1.234') === 123400 &&
      E.pNum('0,5') === 50 &&
      E.pNum('12.50') === 1250 &&
      E.pNum('1,234.50') === 123450,
  );
  ok('P10. 29/02 bissextile seulement', !!E.pDate('29/02/2028') && !E.pDate('29/02/2027'));
  let zerr = '';
  E.unzip(new Uint8Array([80, 75, 1, 2, 3]).buffer)
    .catch(e => (zerr = e.message))
    .finally(() => {
      ok('P11. ZIP corrompu : erreur claire', /ZIP/.test(zerr), zerr);
      done();
    });
}
/* Q : devise différente, sens opposé */
{
  const h = 'Date;Libellé;Montant;Devise';
  const F = csv([['2026-11-10', 'AMAZON', '-20,00', 'EUR']], h),
    G = csv(
      [
        ['2026-11-10', 'AMAZON', '-20,00', 'USD'],
        ['2026-11-10', 'AMAZON', '20,00', 'EUR'],
      ],
      h,
    );
  const y = imp(imp([], [F]).H, [G]);
  ok(
    'Q. autre devise et remboursement (sens opposé) : pas de doublon, pas de conversion',
    y.H.length === 3 && y.H.some(t => t.cur === 'USD' && t.amt === -2000),
  );
}
/* R : ambiguïtés en attente, lignes sûres enregistrées, rapport réconcilié */
{
  const F = csv([['2026-11-10', 'CARTE 09/11 SUPERETTE TOURCOING', '-4,10']]);
  const x = imp([], [F]);
  const G = csv([
    ['2026-11-11', 'SUPERETTE TOURCOING 4', '-4,10'],
    ['2026-11-12', 'LIDL', '-30,00'],
    ['xx', 'BAD', '1'],
  ]);
  const y = imp(x.H, [G]);
  const s = E.summarize(y.p);
  ok(
    'R. ambiguë en attente, sûre ajoutée, total réconcilié',
    y.H.length === 2 && y.r.held.length === 1 && s.check && s.total === 3 && s.invalid.n === 1,
  );
}
/* T : migration v1 */
{
  const S1 = {
    startDay: 1,
    imports: [{ id: 'i1', at: 1, name: 'old.csv', n: 2 }],
    rules: [{ m: 'kfc', c: 'fastfood' }],
  };
  const TX1 = [
    {
      id: 'a',
      d: '2026-11-28T12:00',
      bd: '2026-11-30',
      noTime: true,
      lbl: 'CARTE 28/11/26 CARREFOUR',
      amt: -235,
      cat: 'courses',
      src: 'corrigé',
      imp: 'i1',
      mer: 'Carrefour City',
    },
    {
      id: 'b',
      d: '2026-11-10T20:00',
      lbl: 'Kebab',
      amt: -850,
      cat: 'fastfood',
      src: 'manuel',
      note: 'x',
    },
    {
      id: 'c',
      d: '2026-10-02T12:00',
      noTime: true,
      lbl: 'OLD LINE',
      amt: -100,
      cat: 'courses',
      src: 'dico',
      imp: 'i1',
    },
  ];
  const m = E.migrate(S1, TX1);
  const a = m.TX[0],
    b = m.TX[1],
    c = m.TX[2];
  ok(
    'T1. migration : ids, notes, catégories, dates conservés, pas de fausse référence',
    m.S.v === 2 &&
      a.id === 'a' &&
      a.pdate === '2026-11-28' &&
      a.bd === '2026-11-30' &&
      !a.ref &&
      a.prov[0].row === null &&
      a.userCat &&
      b.note === 'x' &&
      b.src === 'manuel' &&
      c.legacyDate === '2026-10-02' &&
      m.S.rules.length === 1,
  );
  const y = imp(m.TX, [
    csv([
      ['2026-10-02', 'OLD LINE', '-1,00'],
      ['2026-11-30', 'CARTE 28/11/26 CARREFOUR', '-2,35'],
    ]),
  ]);
  ok('T2. réimport après migration : aucun doublon', y.H.length === 3, `${y.H.length}`);
}
/* U : ventilation et invariants */
{
  const x = imp([], [A]);
  const before = x.H.reduce((s, t) => s + t.amt, 0);
  const u = E.undo(x.H, x.r.record.id, x.r.record);
  ok(
    'U. annulation complète : solde des lignes revient à 0, corbeille récupérable',
    before === 12835 && u.history.length === 0 && u.trash.length === 3,
  );
}
/* S : recherche */
{
  const t = { amt: -1250, d: '2026-11-10T12:00' },
    f = E.searchFn('12,50'),
    g = E.searchFn('12.50'),
    h = E.searchFn('cafe'),
    k = E.searchFn('>10');
  ok(
    'S. recherche 12,50 / 12.50 / accents / montant mini',
    f(t, 'x') && g(t, 'x') && h(t, E.normSearch('Café Noir')) && k(t, ''),
  );
}
/* V : pensé pour durer (dates relatives à aujourd'hui, modèles futurs) */
{
  const now = new Date(),
    d = k => {
      const x = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k);
      return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
    };
  const F = csv([
    [d(-3), 'CARTE KFC LILLE', '-9,25'],
    [d(-1), 'VIR ARGENT DE POCHE', '150,00'],
    [d(0), 'NETFLIX', '-13,49'],
  ]);
  const x = imp([], [F]),
    y = imp(x.H, [F]);
  ok(
    "V1. relevé daté d'aujourd'hui (quelle que soit l'année) : importé, réimport sans doublon",
    x.H.length === 3 && y.H.length === 3,
  );
  const fr = k => d(k).split('-').reverse().join('/');
  ok(
    'V2. dates futures proches acceptées, années absurdes refusées',
    !!E.pDate(fr(365)) &&
      !!E.pDate(fr(365 * 20)) &&
      !E.pDate('01/01/1960') &&
      !E.pDate('01/01/' + (now.getFullYear() + 80)),
  );
  ok(
    'V3. versions de modèles futures comprises',
    E.modelNext('claude-opus-9-2').join() === 'claude-opus-9-3,claude-opus-10,claude-opus-10-1' &&
      E.newestByFamily([
        'claude-haiku-7',
        'claude-haiku-12-1',
        'claude-haiku-12',
        'claude-sonnet-10-0',
        'bidon',
      ]).haiku === 'claude-haiku-12-1' &&
      ['claude-opus-5-5', 'claude-opus-11', 'claude-opus-6'].sort(E.cmpModel)[0] ===
        'claude-opus-11',
  );
}
/* W : solde du compte lu dans l'export, jamais comme montant */
{
  const h =
    '"Date Opération";"Date Valeur";Libellé;"Libellé Suggéré";Catégorie;"Catégorie Parente";Solde;Commentaire;"Numéro Compte";"Libellé Compte";Solde;Pointage';
  const t =
    h +
    '\n2026-12-08;2026-12-08;"CARTE 07/12/26 KFC";"KFC";"";"";-9,25;;000123;Bourso;245,10;0\n2026-12-07;2026-12-07;"VIR X";"";"";"";20,00;;000123;Bourso;245,10;0\n';
  const f = E.parseText('export-operations-10-12-2026_22-34-09.CSV', t, 'utf-8');
  ok(
    'W1. solde du compte lu (245,10 € au 10/12), montants intacts',
    f.balance &&
      f.balance.amt === 24510 &&
      f.balance.at === '2026-12-10' &&
      f.lines[0].amt === -925 &&
      f.lines[1].amt === 2000,
  );
  const g = E.parseText(
    'x.csv',
    t.replace('245,10;0\n2026', '245,10;0\n2026').replace(/;245,10;0\n$/, ';100,00;0\n'),
    'utf-8',
  );
  ok('W2. soldes différents par ligne : pas de solde inventé', g.balance === null);
}
/* export : une cellule qui commence par = + - @ ne peut pas devenir une formule dans Excel ou Sheets ; les montants restent des nombres */
ok(
  'X. export protégé contre les formules (=, +, @, -texte), montants intacts',
  E.csvCell('=SUM(A1)') === "'=SUM(A1)" &&
    E.csvCell('+33612345678') === "'+33612345678" &&
    E.csvCell('@cmd') === "'@cmd" &&
    E.csvCell('-HYPERLINK(1)') === "'-HYPERLINK(1)" &&
    E.csvCell('-12,40') === '-12,40' &&
    E.csvCell('a;b') === '"a;b"',
);
/* espèces : la banque ne voit pas un achat en liquide, mais elle voit le retrait noté à la main */
{
  const man = o =>
      E.derive({ src: 'manuel', ud: '2026-12-04T12:00', created: 1, cat: 'divers', conf: 1, ...o }),
    H = [
      man({ id: 'esp', lbl: 'Kebab', amt: -850, cat: 'fastfood', acct: 'cash' }),
      man({ id: 'ret', lbl: 'Retrait', amt: -4000, cat: 'retrait' }),
    ],
    r = imp(H, [
      csv([
        ['2026-12-05', 'CARTE 04/12 KEBAB CB*1234', '-8,50'],
        ['2026-12-05', 'RETRAIT DAB 04/12 LILLE CB*1234', '-40,00'],
      ]),
    ]);
  ok(
    'Y. achat en espèces : jamais confondu avec une ligne de banque du même montant',
    r.H.filter(t => t.amt === -850).length === 2,
  );
  ok(
    'Y2. retrait noté à la main : rattaché à la ligne du distributeur, compté une fois',
    r.H.filter(t => t.amt === -4000).length === 1,
  );
}
/* perf */
{
  const rows = [];
  for (let i = 0; i < 10000; i++)
    rows.push([
      `2026-${String(1 + (i % 12)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`,
      'MARCHAND ' + (i % 400),
      '-' + (1 + (i % 50)) + ',00',
    ]);
  const T = csv(rows);
  let t0 = Date.now();
  const x = imp([], [T]);
  const t1 = Date.now() - t0;
  t0 = Date.now();
  const y = imp(x.H, [T]);
  const t2 = Date.now() - t0;
  ok(
    `PERF. 10 000 lignes : import ${t1} ms, réimport sur 10 000 existantes ${t2} ms`,
    x.H.length === 10000 && y.H.length === 10000 && t2 < 5000,
  );
}
let waiting = 1;
function done() {
  if (--waiting) return;
  R.forEach(r => console.log(r.join(' | ')));
  console.log(`\n${pass} réussis, ${fail} échoués`);
  process.exitCode = fail ? 1 : 0;
}
