// Les widgets de l'iPhone, décrits élément par élément : `ios/Shared/Node.swift` les dessine sans
// rien savoir du budget. Un nouveau widget arrive donc sans nouvel IPA.
const w$ = (type, props, ...items) => ({ type, ...props, items: items.filter(Boolean) });
const wText = (text, size, props) => ({ type: 'text', text, size, ...props });
const W_BLUE = ['#1d3fc4', '#0b1c5e'],
  W_GREEN = ['#0f7a56', '#06392b'],
  W_FIRE = ['#d9480f', '#8f1d14'],
  W_PLUM = ['#7b3fb5', '#371558'],
  W_SOFT = '#ffffffb3';
const wRow = (left, right, color) =>
  w$(
    'row',
    { gap: 8 },
    { type: 'circle', color, width: 8, height: 8 },
    wText(left, 13, { weight: 'medium' }),
    { type: 'space' },
    wText(right, 13, { weight: 'semibold', secret: true }),
  );
const wHead = (title, right) =>
  w$(
    'row',
    {},
    wText(title, 13, { weight: 'semibold', color: 'secondary' }),
    { type: 'space' },
    right && wText(right, 15, { weight: 'bold', secret: true }),
  );
const wCard = (open, ...items) =>
  w$('column', { open, gap: 8, pad: [16], grow: true, tall: true }, ...items);

const W_ACC = '#2f5bff|#5b93ff',
  W_POS = '#12805c|#3ecf98',
  W_NEG = '#d1384b|#ff7b88',
  W_MUTE = 'secondary';
const wPlural = (n, a) => `${n} ${a}${n > 1 ? 's' : ''}`;
const wPad = { gap: 8, pad: [16], grow: true, tall: true };
const wFull = (fill, open, ...items) => w$('column', { ...wPad, open, fill, gap: 6 }, ...items);
const wMarks = (i, color) =>
  w$(
    'row',
    { gap: 4 },
    ...[0, 1].map(k => ({
      type: 'circle',
      color,
      width: 5,
      height: 5,
      opacity: k === i ? 1 : 0.3,
    })),
  );
// Deux volets, jamais plus ni un nombre qui change : iOS retient le dernier touché, et un volet
// disparu laisserait le widget vide.
const wFlip = (open, draw, color = W_MUTE) =>
  w$(
    'layers',
    { open, grow: true, tall: true },
    ...[0, 1].map(i => ({
      ...draw(i, wMarks(i, color)),
      when: String(i),
      flip: String(1 - i),
      open: undefined,
    })),
  );
const wLabel = (title, right) =>
  w$('row', {}, wText(title, 13, { weight: 'semibold', color: W_MUTE }), { type: 'space' }, right);
const wEmpty = (open, title, text) => {
  const card = size =>
    wCard(
      open,
      wText(title, size, { weight: 'bold' }),
      wText(text, 13, { lines: 3, color: W_MUTE }),
    );
  return {
    small: card(16),
    medium: card(17),
    rectangular: w$(
      'column',
      { open, gap: 2, grow: true },
      wText(title, 13, { weight: 'semibold' }),
      wText(text, 12, { lines: 2 }),
    ),
    circular: w$('column', { open, align: 'center' }, wText('–', 20, { weight: 'bold' })),
    inline: wText(title, 13),
  };
};
const wLock = (open, title, value, text) =>
  w$(
    'column',
    { open, gap: 2, grow: true },
    wText(title, 13, { weight: 'semibold' }),
    wText(value, 20, { weight: 'bold', secret: true }),
    text && wText(text, 12, { secret: true }),
  );
const wDial = (open, value, text) =>
  w$(
    'ring',
    { open, value: Math.min(1, Math.max(0, value || 0)), size: 5, secret: true },
    wText(text, 13, { weight: 'bold', secret: true }),
  );
// Le format moyen, gardé à sa hauteur au milieu du grand
const wTall = ({ open, fill, tall, ...node }) =>
  w$('column', { open, fill, grow: true, tall: true }, { ...node, height: 162 });
const wLocked = (name, symbol, open) => ({
  circular: w$(
    'column',
    { open, align: 'center' },
    { type: 'symbol', text: symbol, size: 24, weight: 'semibold' },
  ),
  rectangular: w$(
    'row',
    { open, gap: 8, grow: true },
    { type: 'symbol', text: symbol, size: 22 },
    wText(name, 14, { weight: 'semibold', lines: 2 }),
  ),
  inline: wText(name, 13),
});
const wLine = (left, right, sub, color) =>
  w$(
    'row',
    { gap: 8 },
    w$(
      'column',
      { gap: 1 },
      wText(left, 13, { weight: 'semibold', secret: true }),
      sub && wText(sub, 11, { color: W_MUTE }),
    ),
    { type: 'space' },
    wText(right, 13, { weight: 'semibold', secret: true, color }),
  );
// Dépenses de chaque jour, lues en un seul passage
function wDaily(from, n) {
  const by = {},
    d = [...Array(n)].map((_, i) => dkey(addD(from, i)));
  inR(d[0], dkey(addD(from, n))).forEach(t => {
    const k = t.d.slice(0, 10);
    (by[k] = by[k] || []).push(t);
  });
  return d.map(k => (by[k] ? Math.max(0, spendBy(by[k]).tot) : 0));
}

// Un paiement reçu app fermée baisse ce compteur : le widget suit sans attendre la page.
let wLive = false,
  wUnits = {};
// Le même chiffre que l'accueil : quand l'argent manque avant le budget, c'est lui qui compte.
function wReal(s) {
  const f = frontOn() && s.live && !s.roll && !mtFace(s) ? frontFace(s) : null;
  return f?.byCash && s.rav >= 0 ? f : null;
}
function wLeft(s, i, ups) {
  const F = mtFace(s, i),
    c0 = wReal(s),
    // Après la paie, l'argent du compte ne dit plus rien : on revient au budget
    C = c0 && i < c0.days ? c0 : null,
    rest = C ? C.v : s.rav,
    days = F?.days || (C ? C.days : s.dl) - i,
    over = F ? F.over : s.rav < 0,
    bare = F && F.r == null,
    part = bare ? 0 : (F?.r ?? s.sp.tot / Math.max(1, s.dispo)),
    // Un compteur par jour : demain la cagnotte est plus haute, la semaine d'après ne baisse pas
    unit = F && wLive && !over && i < 26 && F.seg === (wLeft.seg = i ? wLeft.seg : F.seg);
  if (unit) wUnits['u' + String.fromCharCode(97 + i)] = F.left;
  const each = F
      ? F.each
      : over || s.roll
        ? `${f0(s.sp.tot)} dépensés`
        : !dayTight(rest, days)
          ? C?.pay
            ? `jusqu'à la paie`
            : `jusqu'au ${dSay(dkey(addD(s.b, -1)))}`
          : wLive && !!C === !!c0
            ? `{reste/${Math.max(1, days)}} par jour`
            : `${f0(Math.round(rest / Math.max(1, days)))} par jour`,
    left = days > 1 ? `encore ${days} jours` : 'dernier jour',
    title = F ? F.w : over ? 'Au-dessus du budget' : 'Il te reste',
    value = unit
      ? `{u${String.fromCharCode(97 + i)}}`
      : F
        ? f0(Math.abs(F.left))
        : wLive && !over && !!C === !!c0
          ? '{reste}'
          : f0(Math.abs(rest));
  const face = size => [
    wText(title, 13, { weight: 'semibold', color: W_SOFT }),
    wText(value, size, { weight: 'heavy', color: 'white', secret: true }),
    bare
      ? null
      : { type: 'bar', value: part, size: 6, color: over ? '#ff8a80' : 'white', secret: true },
    wText(each, 13, { weight: 'semibold', color: 'white', secret: true }),
  ];
  const box = { open: 'accueil', fill: W_BLUE, pad: [16], grow: true, tall: true, gap: 6 };
  const next = ups
    .slice(0, 3)
    .map(o =>
      w$(
        'row',
        {},
        wText(o.s.name, 12, { color: 'white' }),
        { type: 'space' },
        wText(f0(o.s.amt), 12, { weight: 'semibold', color: 'white', secret: true }),
      ),
    );
  return {
    small: w$('column', box, ...face(34), !s.roll && wText(left, 12, { color: W_SOFT })),
    medium: w$(
      'row',
      { ...box, gap: 18 },
      w$('column', { grow: true, gap: 6 }, ...face(34)),
      w$(
        'column',
        { grow: true, gap: 7 },
        wText(next.length ? 'À venir' : left, 13, { weight: 'semibold', color: W_SOFT }),
        ...next,
      ),
    ),
    circular: w$(
      'ring',
      { open: 'accueil', value: over ? 1 : 1 - part, size: 5, secret: true },
      wText(value, 13, { weight: 'bold', secret: true }),
    ),
    rectangular: w$(
      'column',
      { open: 'accueil', gap: 2, grow: true },
      wText(title, 13, { weight: 'semibold' }),
      wText(value, 20, { weight: 'bold', secret: true }),
      wText(each, 12, { secret: true }),
    ),
    inline: wText(`${title} ${value}`, 13, { secret: true }),
  };
}
function wSpent(now) {
  const page = (n, id, other, label) => {
    const days = wDaily(addD(now, 1 - n), n),
      sum = days.reduce((a, b) => a + b, 0);
    return w$(
      'column',
      { when: id, flip: other, gap: 8, pad: [16], grow: true, tall: true },
      wText(label, 13, { weight: 'semibold', color: 'secondary' }),
      wText(f0(sum), 28, { weight: 'heavy', secret: true }),
      wText("jusqu'au " + dShort(dkey(now)), 11, { color: 'secondary' }),
      {
        type: 'chart',
        values: days,
        gap: n > 7 ? 2 : 6,
        color: '#2f5bff|#5b93ff',
        tall: true,
        secret: true,
      },
    );
  };
  const both = w$(
    'layers',
    { open: 'analyse' },
    page(7, '0', '1', 'Dépensé en 7 jours'),
    page(30, '1', '0', 'Dépensé en 30 jours'),
  );
  return { small: both, medium: both, large: both };
}
function wNext(ups, now) {
  const list = (n, amt = fm) =>
    ups.length
      ? ups.slice(0, n).map(o => {
          const d = Math.round((E.pYMD(ymd(o.d)) - E.pYMD(dkey(now))) / DAY);
          return w$(
            'row',
            { gap: 8 },
            w$(
              'column',
              { gap: 1 },
              wText(o.s.name, 13, { weight: 'semibold' }),
              wText(d < 1 ? "aujourd'hui" : d === 1 ? 'demain' : dShort(ymd(o.d)), 11, {
                color: 'secondary',
              }),
            ),
            { type: 'space' },
            wText(amt(o.s.amt), 13, { weight: 'semibold', secret: true }),
          );
        })
      : [wText('Rien de prévu', 13, { color: 'secondary' })];
  const sum = f0(ups.reduce((a, o) => a + o.s.amt, 0));
  const card = (n, total) =>
    wCard(
      'abonnements',
      wHead('À venir', total && ups.length ? sum : ''),
      ...list(n, total ? fm : f0),
      {
        type: 'space',
      },
    );
  return {
    small: card(2),
    medium: card(3, true),
    large: card(8, true),
    rectangular: w$('column', { open: 'abonnements', gap: 2, grow: true }, ...list(1)),
  };
}
function wCats(s) {
  const list = Object.entries(s.sp.m)
      .filter(c => c[1] > 0)
      .sort((a, b) => b[1] - a[1]),
    rows = n =>
      list.length
        ? list
            .slice(0, n)
            .map(([g, v]) => wRow(GROUPS[g]?.[0] || g, f0(v), GROUPS[g]?.[1] || '#888888'))
        : [wText('Aucune dépense', 13, { color: 'secondary' })];
  const card = (n, total) =>
    wCard('analyse', wHead('Où ça part', total ? f0(s.sp.tot) : ''), ...rows(n), {
      type: 'space',
    });
  return { small: card(4), medium: card(4, true), large: card(10, true) };
}
function wBalance(s) {
  const n = balNow();
  if (!n) return wEmpty('accueil', 'Solde', "Ajoute ton solde dans l'app");
  const end = s.roll ? null : balProj(s),
    last = dShort(dkey(addD(s.b, -1))),
    list = [
      ['Solde estimé', n.v, 'relevé du ' + dShort(n.at)],
      end != null && ['Solde prévu', end, 'le ' + last],
    ].filter(Boolean),
    big = (L, size) => [
      wText(L[1] < 0 ? '−' + f0(-L[1]) : f0(L[1]), size, {
        weight: 'heavy',
        color: 'white',
        secret: true,
      }),
      wText(L[2], 12, { color: W_SOFT }),
    ];
  const side = L =>
    w$(
      'column',
      { grow: true, gap: 6 },
      wText(L[0], 13, { weight: 'semibold', color: W_SOFT }),
      ...big(L, 28),
    );
  const page = (i, dots) =>
    wFull(
      W_GREEN,
      '',
      w$(
        'row',
        {},
        wText(list[i][0], 13, { weight: 'semibold', color: W_SOFT }),
        { type: 'space' },
        dots,
      ),
      { type: 'space' },
      ...big(list[i], 32),
    );
  return {
    // Le fond n'est rendu à iOS que s'il est sur l'élément du haut
    small: list[1] ? { ...wFlip('accueil', page, 'white'), fill: W_GREEN } : page(0),
    medium: w$('row', { ...wPad, open: 'accueil', fill: W_GREEN, gap: 18 }, ...list.map(side)),
    rectangular: wLock('accueil', list[0][0], f0(n.v), list[1] && `${f0(end)} le ${last}`),
    inline: wText('Solde ' + f0(n.v), 13, { secret: true }),
  };
}
// Dépense cumulée face à la période d'avant, à la même échelle
function wPace(s) {
  const len = Math.round((s.b - s.a) / DAY),
    pv = period(-1),
    sum = L => {
      let x = 0;
      return L.map(v => (x += v));
    },
    cur = sum(wDaily(s.a, Math.min(len, s.elapsed))),
    old = sum(wDaily(pv.a, Math.round((pv.b - pv.a) / DAY))),
    top = Math.max(1, ...cur, ...old),
    r3 = v => Math.round(v * 1000) / 1000,
    line = (L, n, props) => ({
      type: 'path',
      points: [
        [0, 1],
        ...L.map((v, i) => [r3((i + 1) / Math.max(n, 1)), r3(0.98 - (v / top) * 0.94)]),
      ],
      ...props,
    });
  const left = s.proj == null ? null : s.dispo - s.proj,
    title = left == null ? 'Dépensé' : left < 0 ? 'Il te manquera' : 'Il te restera',
    value = f0(left == null ? s.sp.tot : Math.abs(left)),
    note = left == null ? (s.roll ? 'sur 30 jours' : 'ce mois-ci') : 'à ce rythme',
    color = left == null ? 'primary' : left < 0 ? W_NEG : W_POS;
  const text = size => [
    wText(title, 13, { weight: 'semibold', color: W_MUTE }),
    wText(value, size, { weight: 'heavy', color, secret: true }),
    wText(note, 12, { color: W_MUTE }),
  ];
  const graph = w$(
    'layers',
    { grow: true, tall: true, secret: true },
    old.at(-1) > 0 && line(old, old.length, { color: '#8a93a580', size: 2 }),
    line(cur, len, { color: W_ACC, size: 3 }),
  );
  const key = w$(
    'row',
    { gap: 6 },
    { type: 'circle', color: W_ACC, width: 7, height: 7 },
    wText('ce mois', 11, { color: W_MUTE }),
    { type: 'circle', color: '#8a93a580', width: 7, height: 7 },
    wText('le précédent', 11, { color: W_MUTE }),
  );
  return {
    small: wCard('analyse', ...text(26), graph),
    medium: w$(
      'row',
      { ...wPad, open: 'analyse', gap: 16 },
      w$('column', { gap: 5, width: 112 }, ...text(26)),
      w$('column', { gap: 8, grow: true, tall: true }, graph, key),
    ),
    large: wCard('analyse', ...text(34), graph, key),
    rectangular: wLock('analyse', title, value, note),
    inline: wText(`${title} ${value}`, 13, { secret: true }),
  };
}
function wCompare(s) {
  if (!s.prev.some(t => t.amt < 0))
    return wEmpty('analyse', 'Mois dernier', 'Il faut deux mois de relevés pour comparer');
  const diff = s.sp.tot - s.psp.tot,
    col = v => (v > 0 ? W_NEG : W_POS),
    sign = v => (v > 0 ? '+' : v < 0 ? '−' : '') + f0(Math.abs(v)),
    word = diff > 0 ? 'de plus' : 'de moins',
    rows = expG()
      .map(g => [g, (s.sp.m[g] || 0) - (s.psp.m[g] || 0)])
      .filter(x => Math.abs(x[1]) >= 100)
      .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])),
    list = n =>
      rows
        .slice(0, n)
        .map(([g, v]) =>
          w$(
            'row',
            { gap: 8 },
            { type: 'circle', color: GROUPS[g][1], width: 8, height: 8 },
            wText(GROUPS[g][0], 13, { weight: 'medium' }),
            { type: 'space' },
            wText(sign(v), 13, { weight: 'semibold', color: col(v), secret: true }),
          ),
        );
  const big = [
      wText(f0(Math.abs(diff)), 30, { weight: 'heavy', color: col(diff), secret: true }),
      wText(
        word + (s.roll ? " que les 30 jours d'avant" : ' que le mois dernier, à la même date'),
        12,
        { lines: 2, color: W_MUTE },
      ),
    ],
    page = (i, dots) =>
      wCard(
        '',
        wLabel(i ? 'Ce qui bouge' : 'Dépensé', dots),
        ...(i ? list(4) : big),
        i && { type: 'space' },
      );
  return {
    small: rows.length ? wFlip('analyse', page) : page(0),
    medium: w$(
      'row',
      { ...wPad, open: 'analyse', gap: 16 },
      w$(
        'column',
        { gap: 6, width: 116 },
        wText('Dépensé', 13, { weight: 'semibold', color: W_MUTE }),
        ...big,
      ),
      w$('column', { gap: 8, grow: true }, ...list(4)),
    ),
    large: wCard('analyse', wLabel('Dépensé'), ...big, ...list(8), {
      type: 'space',
    }),
    rectangular: wLock('analyse', 'Face au mois dernier', sign(diff), 'à la même date'),
    inline: wText(`${sign(diff)} face au mois dernier`, 13, { secret: true }),
  };
}
function wBudgets(s) {
  const L = (
    mtK() === 'fois'
      ? mtLeft(s).map(r => ({
          n: `${mtOne(r.c)}, encore ${r.left}`,
          col: GROUPS[r.c === 'sortie' ? 'soiree' : grp(r.c)][1],
          b: r.v * r.n,
          v: r.x,
        }))
      : expG().map(g => ({ n: GROUPS[g][0], col: GROUPS[g][1], b: envOf(g), v: s.sp.m[g] || 0 }))
  )
    .filter(x => x.b)
    .sort((a, b) => b.v / b.b - a.v / a.b);
  if (!L.length) return wEmpty('budgets', 'Budgets', "Fixe tes enveloppes dans l'app");
  const one = ({ n, col, b, v }) =>
    w$(
      'column',
      { gap: 4 },
      w$(
        'row',
        { gap: 6 },
        wText(n, 12, { weight: 'medium' }),
        { type: 'space' },
        wText(v > b ? '+' + f0(v - b) : f0(b - v), 12, {
          weight: 'semibold',
          color: v > b ? W_NEG : 'primary',
          secret: true,
        }),
      ),
      {
        type: 'bar',
        value: Math.min(1, v / b),
        size: 6,
        color: v > b ? W_NEG : col,
        secret: true,
      },
    );
  const half = L.slice(0, 6),
    n = Math.ceil(half.length / 2),
    x = L[0],
    note = x.v > x.b ? `dépassé de ${f0(x.v - x.b)}` : `reste ${f0(x.b - x.v)}`;
  return {
    small: wCard('budgets', wLabel('Budgets'), ...L.slice(0, 3).map(one), { type: 'space' }),
    medium: wCard(
      'budgets',
      wLabel("Ce qu'il reste par budget"),
      w$(
        'row',
        { gap: 18, align: 'top' },
        w$('column', { gap: 9, grow: true }, ...half.slice(0, n).map(one)),
        half.length > 1 && w$('column', { gap: 9, grow: true }, ...half.slice(n).map(one)),
      ),
      { type: 'space' },
    ),
    large: w$(
      'column',
      { ...wPad, open: 'budgets', gap: 12 },
      wLabel("Ce qu'il reste par budget"),
      ...L.slice(0, 9).map(one),
      { type: 'space' },
    ),
    circular: wDial('budgets', x.v / x.b, pct(x.v, x.b) + ' %'),
    rectangular: wLock('budgets', x.n, pct(x.v, x.b) + ' %', note),
    inline: wText(`${x.n} ${pct(x.v, x.b)} %`, 13, { secret: true }),
  };
}
function wRecent() {
  const L = TX.filter(t => !t.demo && !isTr(t.cat))
    .sort((a, b) => b.d.localeCompare(a.d))
    .slice(0, 6);
  const rows = (n, sub) =>
    L.slice(0, n).map(t =>
      wLine(disp(t), fms(t.amt), sub && dShort(E.effDate(t)), t.amt > 0 ? W_POS : undefined),
    );
  const small = L.slice(0, 2).map(t =>
    w$(
      'column',
      { gap: 1 },
      wText(disp(t), 13, { weight: 'medium', secret: true }),
      wText(fms(t.amt), 15, {
        weight: 'bold',
        secret: true,
        color: t.amt > 0 ? W_POS : undefined,
      }),
    ),
  );
  return {
    small: wCard('operations', wLabel('Dernières'), ...small, { type: 'space' }),
    medium: { ...wCard('operations', wLabel('Dernières opérations'), ...rows(3, true)), gap: 5 },
    large: w$(
      'column',
      { ...wPad, open: 'operations', gap: 13 },
      wLabel('Dernières opérations'),
      ...rows(6, true),
      { type: 'space' },
    ),
    rectangular: L[0]
      ? wLock('operations', disp(L[0]), fms(L[0].amt), dShort(E.effDate(L[0])))
      : wText('Aucune opération', 13),
  };
}
function wBiggest(s) {
  const top = l =>
      l
        .filter(t => t.amt < 0 && !isTr(t.cat))
        .map(t => ({ t, v: -parts(t).reduce((a, p) => a + p.v, 0) }))
        .sort((a, b) => b.v - a.v),
    pv = period(-1),
    both = [top(s.cur), top(inR(pv.as, pv.bs))],
    names = s.roll ? ['30 jours', "Les 30 d'avant"] : ['Ce mois-ci', 'Mois dernier'];
  const page = n => (i, dots) => ({
    ...wCard(
      '',
      wLabel(n < 3 ? names[i] : 'Plus gros achats · ' + names[i].toLowerCase(), dots),
      ...(both[i].length
        ? both[i]
            .slice(0, n)
            .map(({ t, v }) =>
              n < 3
                ? w$(
                    'column',
                    { gap: 1 },
                    wText(disp(t), 13, { weight: 'medium', secret: true }),
                    wText(f0(v), 17, { weight: 'bold', secret: true }),
                  )
                : wLine(disp(t), f0(v), dShort(E.effDate(t))),
            )
        : [wText('Aucun achat', 13, { color: W_MUTE })]),
      n !== 3 && { type: 'space' },
    ),
    ...(n === 3 ? { gap: 5 } : {}),
  });
  return {
    small: wFlip('operations', page(2)),
    medium: wFlip('operations', page(3)),
    large: wFlip('operations', page(6)),
  };
}
function wCalendar(s, calm) {
  const n = Math.round((s.b - s.a) / DAY),
    V = wDaily(s.a, n),
    max = Math.max(1, ...V),
    shift = (s.a.getDay() + 6) % 7,
    known = calm ? E.dayDiff(calm.end, s.as) : -1,
    cells = [...Array(Math.ceil((n + shift) / 7) * 7)].map((_, k) => k - shift);
  const cell = nums => i => {
    if (i < 0 || i >= n) return { type: 'box', color: 'clear' };
    const v = V[i],
      box = {
        type: 'box',
        radius: nums ? 8 : 4,
        color: v > 0 ? '#2f5bff' : '#8a93a5',
        opacity:
          v > 0 ? Math.round((0.3 + 0.7 * Math.sqrt(v / max)) * 100) / 100 : i > known ? 0.1 : 0.25,
        secret: true,
      };
    return nums
      ? w$(
          'layers',
          {},
          box,
          wText(String(addD(s.a, i).getDate()), 12, {
            weight: 'semibold',
            color: v / max > 0.5 ? 'white' : 'primary',
          }),
        )
      : box;
  };
  const grid = (nums, gap) =>
    w$(
      'column',
      { gap, grow: true, tall: true },
      nums &&
        w$(
          'row',
          { gap },
          ...[...'LMMJVSD'].map(d =>
            w$('column', { grow: true, align: 'center' }, wText(d, 11, { color: W_MUTE })),
          ),
        ),
      ...[...Array(cells.length / 7)].map((_, r) =>
        w$('row', { gap }, ...cells.slice(r * 7, r * 7 + 7).map(cell(nums))),
      ),
    );
  const at = V.indexOf(Math.max(...V)),
    name = s.roll ? '30 jours' : cap(periodName(period(0)));
  return {
    small: wCard('analyse', wLabel(name), grid(false, 4)),
    medium: w$(
      'row',
      { ...wPad, open: 'analyse', gap: 16 },
      w$(
        'column',
        { gap: 5, width: 116 },
        wText(name, 13, { weight: 'semibold', color: W_MUTE }),
        wText(f0(s.sp.tot), 26, { weight: 'heavy', secret: true }),
        V[at] > 0 && wText('Plus gros jour', 11, { color: W_MUTE }),
        V[at] > 0 &&
          wText(`${dShort(dkey(addD(s.a, at)))} · ${f0(V[at])}`, 12, {
            weight: 'semibold',
            secret: true,
          }),
      ),
      grid(false, 4),
    ),
    large: wCard('analyse', wHead(name, f0(s.sp.tot)), grid(true, 5)),
  };
}
function wCalm(o, s) {
  if (!o) return wEmpty('accueil', 'Sans dépense', 'Importe un relevé pour compter tes jours');
  const run = o.streak > 0,
    days = run ? wPlural(o.streak, 'jour') : wPlural(o.month, 'jour'),
    per = s.roll ? 'sur 30 jours' : 'ce mois',
    note = run ? 'sans dépense' : 'sans dépense ' + per;
  const face = [
    { type: 'symbol', text: 'flame.fill', size: 22, color: 'white' },
    { type: 'space' },
    wText(days, 28, { weight: 'heavy', color: 'white' }),
    wText(note, 13, { weight: 'semibold', color: 'white', lines: 2 }),
    wText('au ' + dShort(o.end), 11, { color: '#ffffffd0' }),
  ];
  const stat = (a, b) =>
    w$(
      'column',
      { gap: 1 },
      wText(String(a), 24, { weight: 'heavy', color: 'white' }),
      wText(b, 12, { color: '#ffffffd0' }),
    );
  return {
    small: wFull(W_FIRE, 'accueil', ...face),
    medium: w$(
      'row',
      { ...wPad, open: 'accueil', fill: W_FIRE, gap: 18 },
      w$('column', { grow: true, tall: true, gap: 4 }, ...face),
      w$(
        'column',
        { grow: true, gap: 12 },
        stat(o.month, 'jours calmes ' + per),
        stat(o.best, "d'affilée au mieux"),
      ),
    ),
    circular: w$(
      'column',
      { open: 'accueil', gap: 0, align: 'center' },
      { type: 'symbol', text: 'flame.fill', size: 16 },
      wText(String(run ? o.streak : o.month), 20, { weight: 'bold' }),
    ),
    rectangular: w$(
      'column',
      { open: 'accueil', gap: 2, grow: true },
      wText('Sans dépense', 13, { weight: 'semibold' }),
      wText(days, 20, { weight: 'bold' }),
      wText(run ? `${o.month} ${per}` : per, 12),
    ),
    inline: wText(`${days} ${note}`, 13),
  };
}
function wPayday(pays, now) {
  const L = pays.filter(o => o.d >= now),
    o = L[0];
  if (!o) return wEmpty('analyse', 'Prochaine paie', 'Pas encore de revenu régulier repéré');
  const d = Math.round((E.pYMD(ymd(o.d)) - now) / DAY),
    when = d < 1 ? "Aujourd'hui" : d === 1 ? 'Demain' : `Dans ${d} jours`,
    amt = f0(o.s.exp ?? o.s.amt),
    date = dShort(ymd(o.d));
  const face = [
    wText(o.s.name, 13, { weight: 'semibold', color: W_SOFT, secret: true }),
    { type: 'space' },
    wText(when, 22, { weight: 'heavy', color: 'white' }),
    wText(amt, 17, { weight: 'bold', color: 'white', secret: true }),
    wText(date, 12, { color: W_SOFT }),
  ];
  const next = L.slice(1, 4).map(x =>
    w$(
      'row',
      {},
      wText(dShort(ymd(x.d)), 12, { color: 'white' }),
      { type: 'space' },
      wText(f0(x.s.exp ?? x.s.amt), 12, { weight: 'semibold', color: 'white', secret: true }),
    ),
  );
  return {
    small: wFull(W_GREEN, 'analyse', ...face),
    medium: next.length
      ? w$(
          'row',
          { ...wPad, open: 'analyse', fill: W_GREEN, gap: 18 },
          w$('column', { grow: true, tall: true, gap: 4 }, ...face),
          w$(
            'column',
            { grow: true, gap: 8 },
            wText('Ensuite', 13, { weight: 'semibold', color: W_SOFT }),
            ...next,
          ),
        )
      : wFull(W_GREEN, 'analyse', ...face),
    circular: wDial('analyse', 1 - Math.min(30, d) / 30, d < 1 ? 'auj.' : d + ' j'),
    rectangular: wLock('analyse', o.s.name, when, `${amt} le ${date}`),
    inline: wText(`${o.s.name} ${when.toLowerCase()}`, 13, { secret: true }),
  };
}
// Le prochain service. Pendant, le compteur et la barre avancent sans l'app.
function wWork(now, all, pays) {
  const on = workNow(now),
    L = all.filter(s => shiftTime(s, s.a) > now),
    s = on || L[0];
  if (!s) return wEmpty('boulot', 'Boulot', 'Pose tes heures');
  const p = pays.get(jobBy(s.j)),
    v = f0(shiftCents(s)),
    n = Math.round((E.pYMD(s.d) - E.pYMD(dkey(new Date(now)))) / DAY),
    day = n < 1 ? "Aujourd'hui" : n === 1 ? 'Demain' : cap(dNear(s.d)),
    from = shiftTime(s, s.a),
    until = shiftTime(s, s.b),
    clock = size => ({
      type: 'date',
      date: from,
      style: 'timer',
      size,
      weight: 'heavy',
      color: 'white',
      lines: 1,
    }),
    bar = { type: 'live', date: from, until, color: '#ffd479' },
    face = on
      ? [
          wText('Au boulot', 13, { weight: 'semibold', color: W_SOFT }),
          { type: 'space' },
          clock(26),
          wText(`${v} à ${hAt(s.b)}`, 13, { weight: 'semibold', color: 'white', secret: true }),
          bar,
        ]
      : [
          wText(day, 13, { weight: 'semibold', color: W_SOFT }),
          { type: 'space' },
          wText(hAt(s.a), 28, { weight: 'heavy', color: 'white' }),
          wText(`jusqu'à ${hAt(s.b)}`, 13, { color: W_SOFT }),
          wText(v, 17, { weight: 'bold', color: '#ffd479', secret: true }),
        ],
    line = (a, b) =>
      w$(
        'row',
        {},
        wText(a, 12, { color: 'white', lines: 1 }),
        { type: 'space' },
        wText(b, 12, { weight: 'semibold', color: 'white', secret: true }),
      ),
    side = [
      ...L.filter(x => x !== s)
        .slice(0, 3)
        .map(x => line(`${dShort(x.d)}, ${hAt(x.a)}`, f0(shiftCents(x)))),
      p && line(`Paie du ${dShort(p.at)}`, f0(p.v)),
    ].filter(Boolean),
    fill = ['#1f4a5f', '#0d2430'];
  return {
    small: wFull(fill, 'boulot', ...face),
    medium: side.length
      ? w$(
          'row',
          { ...wPad, open: 'boulot', fill, gap: 18 },
          w$('column', { grow: true, tall: true, gap: 4 }, ...face),
          w$('column', { grow: true, gap: 8 }, ...side),
        )
      : wFull(fill, 'boulot', ...face),
    rectangular: on
      ? w$(
          'column',
          { open: 'boulot', gap: 3, grow: true },
          wText('Au boulot', 13, { weight: 'semibold' }),
          wText(`${v} à ${hAt(s.b)}`, 15, { weight: 'bold', secret: true }),
          { type: 'live', date: from, until },
        )
      : wLock('boulot', day, hSpan(s), v),
    inline: wText(
      on ? `Au boulot jusqu'à ${hAt(s.b)}` : `Boulot ${day.toLowerCase()} ${hAt(s.a)}`,
      13,
    ),
  };
}
// Une image par changement : chaque minuit, chaque prise de service, chaque fin.
function wWorkTimes() {
  const now = Date.now(),
    end = now + 14 * DAY,
    T = shiftsOf().flatMap(s => [shiftTime(s, s.a), shiftTime(s, s.b)]),
    N = [...Array(14)].map((_, i) => addD(E.pYMD(dkey(new Date())), i).getTime());
  return [N[0], now, ...[...T, ...N.slice(1)].filter(t => t > now && t < end)]
    .sort((a, b) => a - b)
    .filter((t, i, L) => t !== L[i - 1])
    .slice(0, 40);
}
function wGoals() {
  const L = (S.goals || []).filter(g => g.t > 0);
  if (!L.length) return wEmpty('budgets', 'Objectifs', 'Ajoute un objectif dans Budgets');
  const part = g => Math.min(1, g.s / g.t),
    page = (i, dots) => {
      const g = L[i];
      return w$(
        'column',
        { ...wPad, align: 'center' },
        w$(
          'ring',
          { value: part(g), size: 9, color: W_POS, tall: true, secret: true },
          wText(pct(g.s, g.t) + ' %', 18, { weight: 'heavy', secret: true }),
        ),
        wText(g.n, 13, { weight: 'semibold' }),
        L.length > 1 && dots,
      );
    };
  const row = g =>
    w$(
      'column',
      { gap: 5 },
      w$(
        'row',
        {},
        wText(g.n, 13, { weight: 'semibold' }),
        { type: 'space' },
        wText(`${f0(g.s)} / ${f0(g.t)}`, 12, { weight: 'medium', secret: true }),
      ),
      { type: 'bar', value: part(g), size: 7, color: W_POS, secret: true },
    );
  return {
    small: L.length > 1 ? wFlip('budgets', page) : { ...page(0), open: 'budgets' },
    medium: w$(
      'column',
      { ...wPad, open: 'budgets', gap: 11 },
      wLabel('Objectifs'),
      ...L.slice(0, 3).map(row),
      {
        type: 'space',
      },
    ),
    ...(L.length > 3
      ? {
          large: w$(
            'column',
            { ...wPad, open: 'budgets', gap: 14 },
            wLabel('Objectifs'),
            ...L.slice(0, 7).map(row),
            {
              type: 'space',
            },
          ),
        }
      : {}),
    circular: wDial('budgets', part(L[0]), pct(L[0].s, L[0].t) + ' %'),
    rectangular: wLock(
      'budgets',
      L[0].n,
      pct(L[0].s, L[0].t) + ' %',
      `${f0(L[0].s)} sur ${f0(L[0].t)}`,
    ),
    inline: wText(`${L[0].n} ${pct(L[0].s, L[0].t)} %`, 13, { secret: true }),
  };
}
// Un petit format n'ouvre qu'un seul endroit : les quatre boutons attendent le moyen.
function wButtons() {
  const tile = (open, symbol, title, color) =>
    w$(
      'column',
      {
        open,
        fill: [color, color],
        radius: 16,
        gap: 6,
        pad: [10, 4],
        grow: true,
        tall: true,
        align: 'center',
      },
      { type: 'symbol', text: symbol, size: 22, weight: 'semibold', color: 'white' },
      wText(title, 12, { weight: 'semibold', color: 'white', align: 'center' }),
    );
  const tiles = [
    tile('act:add', 'plus', 'Ajouter', '#2f5bff'),
    tile('act:import', 'square.and.arrow.down', 'Importer', '#12805c'),
    tile('act:cash', 'banknote', 'Espèces', '#a8570c'),
    tile('act:quiz', 'questionmark', 'Devine', '#7b3fb5'),
  ];
  return {
    small: wFull(
      W_BLUE,
      'act:add',
      { type: 'symbol', text: 'plus.circle.fill', size: 40, color: 'white' },
      { type: 'space' },
      wText('Ajouter', 20, { weight: 'heavy', color: 'white' }),
      wText('une dépense', 13, { color: W_SOFT }),
    ),
    medium: w$('row', { gap: 8, pad: [14], grow: true, tall: true, open: 'act:add' }, ...tiles),
    large: w$(
      'column',
      { gap: 10, pad: [16], grow: true, tall: true, open: 'act:add' },
      w$('row', { gap: 10, tall: true }, ...tiles.slice(0, 2)),
      w$('row', { gap: 10, tall: true }, ...tiles.slice(2)),
    ),
    circular: w$(
      'column',
      { open: 'act:add', align: 'center' },
      { type: 'symbol', text: 'plus', size: 26, weight: 'bold' },
    ),
    rectangular: w$(
      'row',
      { open: 'act:add', gap: 8, grow: true },
      { type: 'symbol', text: 'plus.circle.fill', size: 24 },
      wText('Ajouter une dépense', 14, { weight: 'semibold', lines: 2 }),
    ),
    inline: wText('Ajouter une dépense', 13),
  };
}
function wToSort() {
  const L = TX.filter(t => !t.demo && toCheck(t) && !t.userCat).sort((a, b) =>
      b.d.localeCompare(a.d),
    ),
    n = L.length,
    text = n ? (n > 1 ? 'opérations à trier' : 'opération à trier') : 'Tout est trié',
    top = n
      ? wText(String(n), 40, { weight: 'heavy', color: W_ACC })
      : { type: 'symbol', text: 'checkmark.circle.fill', size: 36, color: W_POS },
    face = [top, wText(text, 13, { weight: 'semibold', lines: 2 })];
  return {
    small: wCard('trier', ...face),
    large: n
      ? w$(
          'column',
          { ...wPad, open: 'trier', gap: 12 },
          wHead(wPlural(n, 'opération') + ' à trier', ''),
          ...L.slice(0, 7).map(t => wLine(disp(t), f0(Math.abs(t.amt)), dShort(E.effDate(t)))),
          { type: 'space' },
        )
      : null,
    medium: n
      ? w$(
          'row',
          { ...wPad, open: 'trier', gap: 16 },
          w$('column', { gap: 4, width: 100 }, ...face),
          w$(
            'column',
            { gap: 9, grow: true },
            ...L.slice(0, 4).map(t => wLine(disp(t), f0(Math.abs(t.amt)))),
          ),
        )
      : wCard('trier', ...face),
    circular: w$(
      'column',
      { open: 'trier', gap: 0, align: 'center' },
      n
        ? wText(n > 99 ? '99+' : String(n), 22, { weight: 'bold' })
        : { type: 'symbol', text: 'checkmark', size: 22, weight: 'bold' },
      n && wText('à trier', 10),
    ),
    inline: wText(n ? `${n} à trier` : 'Tout est trié', 13),
  };
}
function wSubs(s) {
  const L = s.sb.filter(aboPaid),
    sum = [L.reduce((a, x) => a + x.mon, 0), L.reduce((a, x) => a + x.yr, 0)];
  if (!L.length) return wEmpty('abonnements', 'Abonnements', 'Aucun abonnement repéré');
  const val = (x, i) => f0(i ? x.yr : x.mon),
    page = n => (i, dots) =>
      wCard(
        '',
        wLabel(i ? 'Abonnements par an' : 'Abonnements par mois', dots),
        wText(f0(sum[i]), n < 4 ? 28 : 32, { weight: 'heavy', secret: true }),
        ...(n
          ? L.slice(0, n).map(x => wRow(x.name, val(x, i), GROUPS[grp(x.cat)][1]))
          : [wText(wPlural(L.length, 'abonnement'), 13, { color: W_MUTE })]),
        { type: 'space' },
      );
  const small = (i, dots) =>
    wCard(
      '',
      wLabel(i ? 'Par an' : 'Par mois', dots),
      { type: 'space' },
      wText(f0(sum[i]), 30, { weight: 'heavy', secret: true }),
      wText(wPlural(L.length, 'abonnement'), 13, { color: W_MUTE }),
    );
  return {
    small: wFlip('abonnements', small),
    medium: wFlip('abonnements', page(2)),
    ...(L.length > 2 ? { large: wFlip('abonnements', page(8)) } : {}),
    rectangular: wLock('abonnements', 'Abonnements', f0(sum[0]), 'par mois'),
    inline: wText(`Abonnements ${f0(sum[0])} par mois`, 13, { secret: true }),
  };
}
function wCard30() {
  const c = cardRoll();
  if (!c.cap) return wEmpty('accueil', 'Plafond carte', "Indique ton plafond dans l'app");
  const over = c.left < 0,
    title = over ? 'Plafond dépassé' : 'Reste sur ta carte',
    value = f0(Math.abs(c.left)),
    f = c.free[0],
    color = over ? W_NEG : c.r >= 0.8 ? '#a8570c|#ffb066' : W_ACC,
    face = [
      wText(title, 13, { weight: 'semibold', color: W_MUTE }),
      wText(value, 30, { weight: 'heavy', secret: true }),
      { type: 'bar', value: Math.min(1, c.r), size: 8, color, secret: true },
      wText(`${f0(c.used)} sur ${f0(c.cap)}`, 12, { color: W_MUTE, secret: true }),
    ];
  return {
    small: wCard('accueil', ...face),
    medium: wCard(
      'accueil',
      ...face,
      f &&
        wText(`+${f0(f.v)} le ${dShort(f.on)}`, 12, {
          weight: 'semibold',
          color: W_POS,
          secret: true,
        }),
    ),
    circular: wDial('accueil', c.r, pct(c.used, c.cap) + ' %'),
    rectangular: wLock('accueil', title, value, 'sur 30 jours'),
    inline: wText(`Carte : ${over ? 'dépassé de' : 'reste'} ${value}`, 13, { secret: true }),
  };
}
function wCash() {
  const o = wallet();
  if (!o.on) return wEmpty('act:cash', 'Espèces', "Compte tes espèces dans l'app");
  const face = [
    { type: 'symbol', text: 'banknote', size: 22, color: '#a8570c|#ffb066' },
    { type: 'space' },
    wText((o.bal < 0 ? '−' : '') + f0(Math.abs(o.bal)), 30, { weight: 'heavy', secret: true }),
    wText('en espèces', 13, { color: W_MUTE }),
  ];
  const rows = n =>
    o.L.slice(0, n).map(t => {
      const v = isCash(t) ? t.amt : -t.amt;
      return wLine(isCash(t) ? disp(t) : 'Retrait', fms(v), dShort(t.d), v > 0 ? W_POS : undefined);
    });
  return {
    small: wCard('act:cash', ...face),
    large: w$(
      'column',
      { ...wPad, open: 'act:cash', gap: 12 },
      wHead('Espèces', f0(o.bal)),
      ...rows(7),
      { type: 'space' },
    ),
    medium: w$(
      'row',
      { ...wPad, open: 'act:cash', gap: 16 },
      w$('column', { gap: 4, width: 100, tall: true }, ...face),
      w$('column', { gap: 8, grow: true }, ...rows(3)),
    ),
    rectangular: wLock('act:cash', 'Espèces', f0(o.bal), o.last && 'retrait du ' + dShort(o.last)),
    inline: wText('Espèces ' + f0(o.bal), 13, { secret: true }),
  };
}
function wSaved(s) {
  const v = Math.max(0, savedIn(s).net),
    want = Math.max(0, epEff() || 0);
  if (!v && !want) return wEmpty('budgets', 'Mis de côté', 'Fixe ton épargne dans Budgets');
  const note = want ? `sur ${f0(want)} prévus` : 'vers tes livrets',
    part = want ? v / want : 1,
    per = s.roll ? '30 jours' : 'ce mois-ci',
    face = [
      wText('Mis de côté', 13, { weight: 'semibold', color: W_MUTE }),
      wText(f0(v), 30, {
        weight: 'heavy',
        color: v && part >= 1 ? W_POS : 'primary',
        secret: true,
      }),
      wText(note, 12, { color: W_MUTE, secret: true }),
    ];
  return {
    small: wCard(
      'budgets',
      ...face,
      want && { type: 'bar', value: Math.min(1, part), size: 8, color: W_POS, secret: true },
    ),
    medium: w$(
      'row',
      { ...wPad, open: 'budgets', gap: 18 },
      w$('column', { gap: 6, grow: true }, ...face, wText(per, 12, { color: W_MUTE })),
      want &&
        w$(
          'ring',
          {
            value: Math.min(1, part),
            size: 11,
            color: W_POS,
            width: 112,
            height: 112,
            secret: true,
          },
          wText(pct(v, want) + ' %', 20, { weight: 'heavy', secret: true }),
        ),
    ),
    ...(want ? { circular: wDial('budgets', part, pct(v, want) + ' %') } : {}),
    rectangular: wLock('budgets', 'Mis de côté', f0(v), note),
    inline: wText('Mis de côté ' + f0(v), 13, { secret: true }),
  };
}
function wOwed() {
  const L = owedList().filter(o => !o.done),
    sum = L.reduce((a, o) => a + o.left, 0);
  if (!L.length) return wEmpty('dettes', 'On te doit', 'Personne ne te doit rien');
  const face = [
    wText('On te doit', 13, { weight: 'semibold', color: W_MUTE }),
    wText(f0(sum), 30, { weight: 'heavy', color: W_POS, secret: true }),
    wText([...new Set(L.map(o => o.who))].slice(0, 3).join(', '), 13, { lines: 2, secret: true }),
  ];
  return {
    small: wCard('dettes', ...face),
    medium: w$(
      'row',
      { ...wPad, open: 'dettes', gap: 16 },
      w$('column', { gap: 5, width: 108 }, ...face.slice(0, 2)),
      w$(
        'column',
        { gap: 8, grow: true },
        ...L.slice(0, 3).map(o => wLine(o.who, fm(o.left), dShort(o.at))),
      ),
    ),
    rectangular: wLock('dettes', 'On te doit', f0(sum), L[0].who),
  };
}
function wQuiz() {
  const H = (S.quiz || []).slice(-12),
    n = H.length;
  const last = n ? H[n - 1].s : 0,
    best = Math.max(0, ...H.map(x => x.s)),
    face = [
      { type: 'symbol', text: 'questionmark.circle.fill', size: 26, color: 'white' },
      { type: 'space' },
      wText(n ? last + ' %' : 'Devine', 28, { weight: 'heavy', color: 'white' }),
      wText(n ? 'Ta dernière partie' : 'Tu sais où part ton argent ?', 12, {
        lines: 2,
        color: W_SOFT,
      }),
    ];
  return {
    small: wFull(W_PLUM, 'act:quiz', ...face),
    medium:
      n > 1
        ? w$(
            'row',
            { ...wPad, open: 'act:quiz', fill: W_PLUM, gap: 18 },
            w$('column', { gap: 4, grow: true, tall: true }, ...face),
            w$(
              'column',
              { gap: 6, grow: true, tall: true },
              { type: 'chart', values: H.map(x => x.s), color: 'white', gap: 4, tall: true },
              wText(`Record ${best} %`, 12, { weight: 'semibold', color: 'white' }),
            ),
          )
        : wFull(W_PLUM, 'act:quiz', ...face),
    circular: wDial('act:quiz', last / 100, n ? last + ' %' : '?'),
  };
}
// La même vanne que sur l'accueil : en tirer une autre renverrait les widgets à chaque fois.
function wJoke() {
  if (!vanOn()) return null;
  if (!_van) {
    _van = vanHome();
    _vanLv = VAN();
    _vanAt = Date.now();
  }
  if (!_van) return null;
  const face = (size, lines) =>
    w$(
      'column',
      { ...wPad, open: 'accueil', fill: W_PLUM },
      { type: 'symbol', text: 'quote.opening', size: 16, color: W_SOFT },
      wText(_van, size, { weight: 'semibold', color: 'white', lines, secret: true }),
    );
  return {
    small: face(14, 6),
    medium: face(17, 4),
    rectangular: w$(
      'column',
      { open: 'accueil', grow: true },
      wText(_van, 12, { lines: 4, secret: true }),
    ),
  };
}
// Le symbole de l'écran verrouillé et l'écran ouvert, quand le widget n'y a rien de mieux à dire
const W_LOCK = {
  reste: ['eurosign.circle', 'accueil'],
  depense: ['chart.bar.fill', 'analyse'],
  avenir: ['calendar', 'abonnements'],
  categories: ['chart.pie.fill', 'analyse'],
  boutons: ['plus', 'act:add'],
  solde: ['banknote', 'accueil'],
  rythme: ['chart.line.uptrend.xyaxis', 'analyse'],
  compare: ['arrow.up.arrow.down', 'analyse'],
  budgets: ['chart.pie.fill', 'budgets'],
  calendrier: ['calendar', 'analyse'],
  recentes: ['list.bullet', 'operations'],
  gros: ['cart.fill', 'operations'],
  abos: ['repeat', 'abonnements'],
  paie: ['calendar', 'analyse'],
  epargne: ['banknote', 'budgets'],
  objectifs: ['target', 'budgets'],
  calme: ['flame.fill', 'accueil'],
  boulot: ['briefcase.fill', 'boulot'],
  trier: ['tray.full.fill', 'trier'],
  carte: ['creditcard.fill', 'accueil'],
  especes: ['banknote', 'act:cash'],
  du: ['person.2.fill', 'dettes'],
  devine: ['questionmark', 'act:quiz'],
  vanne: ['quote.opening', 'accueil'],
};
// Dessinés d'avance pour chaque jour qui vient : un widget ne calcule rien, et l'app peut rester
// fermée jusqu'à la fin de la période.
const phoneWidgets = () => drawOnce(widgetsDraw);
function widgetsDraw() {
  if (demo || !TX.some(t => !t.demo)) return null;
  const s = stats(0),
    today = E.pYMD(dkey(new Date())),
    days = s.roll ? 1 : Math.min(31, Math.max(1, s.dl)),
    calm = noSpend();
  const ups = s.upL.slice().sort((a, b) => a.d - b.d),
    upAt = now => ups.filter(o => o.d >= now),
    pays = s.ri
      .filter(x => x.next)
      .flatMap(x => occurrences(x, today, addD(today, 75)).map(d => ({ s: x, d })))
      .sort((a, b) => a.d - b.d);
  const daily = (n, draw) =>
    [...Array(n)].map((_, i) => {
      const now = addD(today, i);
      return { at: now.getTime(), views: draw(now, i) };
    });
  // Une vue absente est remplacée par la petite, illisible sur l'écran verrouillé et perdue dans
  // un grand format : on donne donc toujours les six.
  const full = (item, symbol, open) => ({
    ...item,
    entries: item.entries.map(e => ({
      at: e.at,
      views: { ...wLocked(item.name, symbol, open), ...e.views },
    })),
  });
  const once = draw =>
      daily(1, (now, i) => {
        const v = draw(now, i);
        return v.large ? v : { ...v, large: wTall(v.medium) };
      }),
    fresh = wEmpty('act:import', 'Nouveau mois', 'Importe ton relevé'),
    end = s.roll ? [] : [{ at: s.b.getTime(), views: fresh }],
    joke = wJoke(),
    shifts = shiftsOf()
      .filter(x => shiftTime(x, x.b) > Date.now())
      .sort((a, b) => shiftTime(a, a.a) - shiftTime(b, b.a)),
    paid = new Map(jobsOf().map(j => [j, payNext(j)]));
  wLive = liveOn() && s.dispo > 0;
  wUnits = {};
  const left = daily(days, (now, i) => wLeft(s, i, upAt(now)));
  return {
    ...(wLive && { counters: { reste: Math.round(wReal(s)?.v ?? s.rav), ...wUnits } }),
    widgets: [
      {
        id: 'reste',
        name: 'Il te reste',
        entries: [...left, ...end],
      },
      { id: 'depense', name: 'Dépensé', entries: once(wSpent) },
      {
        id: 'avenir',
        name: 'Prélèvements à venir',
        entries: daily(days, now => wNext(upAt(now), now)),
      },
      { id: 'categories', name: 'Où ça part', entries: [...once(() => wCats(s)), ...end] },
      { id: 'boutons', name: 'Ajouter, importer', entries: once(wButtons) },
      { id: 'solde', name: 'Solde', entries: once(() => wBalance(s)) },
      { id: 'rythme', name: 'Rythme du mois', entries: [...once(() => wPace(s)), ...end] },
      {
        id: 'compare',
        name: 'Face au mois dernier',
        entries: [...once(() => wCompare(s)), ...end],
      },
      { id: 'budgets', name: 'Budgets', entries: [...once(() => wBudgets(s)), ...end] },
      {
        id: 'calendrier',
        name: 'Calendrier',
        entries: [...once(() => wCalendar(s, calm)), ...end],
      },
      { id: 'recentes', name: 'Dernières opérations', entries: once(wRecent) },
      { id: 'gros', name: 'Plus gros achats', entries: once(() => wBiggest(s)) },
      { id: 'abos', name: 'Abonnements', entries: once(() => wSubs(s)) },
      {
        id: 'paie',
        name: 'Prochaine paie',
        entries: daily(pays.length ? 31 : 1, now => wPayday(pays, now)),
      },
      {
        id: 'boulot',
        name: 'Boulot',
        entries: wWorkTimes().map(at => {
          const v = wWork(at, shifts, paid);
          return { at, views: { ...v, large: wTall(v.medium) } };
        }),
      },
      { id: 'epargne', name: 'Mis de côté', entries: [...once(() => wSaved(s)), ...end] },
      { id: 'objectifs', name: 'Objectifs', entries: once(wGoals) },
      { id: 'calme', name: 'Jours sans dépense', entries: once(() => wCalm(calm, s)) },
      { id: 'trier', name: 'À trier', entries: once(wToSort) },
      { id: 'carte', name: 'Plafond carte', entries: once(wCard30) },
      { id: 'especes', name: 'Espèces', entries: once(wCash) },
      { id: 'du', name: 'On te doit', entries: once(wOwed) },
      { id: 'devine', name: 'Devine', entries: once(wQuiz) },
      joke && { id: 'vanne', name: 'Vanne', entries: once(() => joke) },
    ]
      .filter(Boolean)
      .map(x => full(x, ...W_LOCK[x.id])),
  };
}
