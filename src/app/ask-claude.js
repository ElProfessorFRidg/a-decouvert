// Une question libre : Claude choisit des calculs dans une liste fermée, l'app les fait, il répond
// avec les résultats. Il ne reçoit ni relevé ni libellé, et ne calcule rien lui-même.
const QTOURS = 3;
const canQ = () => !!sample?.task && !!S.ia && !demo && TX.length > 0;
const famKey = n => Object.keys(GROUPS).find(g => GROUPS[g][0] === n);
const qDay = d =>
  E.pYMD(d.slice(0, 10))
    .toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
    .replace(/^1 /, '1er ');
// Jamais le nom d'une personne : un virement reste « un virement ».
const _qn = new Map();
function qName(t) {
  if (!t || isTr(t.cat) || /^\s*(vir|virement)\b/i.test(t.lbl || '')) return '';
  const n = recatName(t);
  if (!n) return '';
  if (!_qn.has(n)) {
    if (_qn.size > 5000) _qn.clear();
    _qn.set(n, /\[(PERSONNE|IBAN)\]/.test(aiMask(n)) ? '' : n.replace(/\d{5,}/g, '#').slice(0, 50));
  }
  return _qn.get(n);
}
const qSub = s => qName(BYID.get(s.ids?.[0])) || (CAT[s.cat]?.n || 'un prélèvement').toLowerCase();
const qWho = t => qName(t) || (t?.amt > 0 ? 'un virement reçu' : 'un paiement sans nom');
const PARN = {
  commerce: 'par commerçant',
  famille: 'par famille',
  categorie: 'par catégorie',
  jour: 'par jour',
  semaine: 'par semaine',
  mois: 'par mois',
  jour_semaine: 'par jour de la semaine',
  heure: 'par heure',
};
function qShops() {
  const n = {};
  TX.forEach(t => {
    if (t.amt >= 0 || isTr(t.cat)) return;
    const k = qName(t);
    if (k) n[k] = (n[k] || 0) + 1;
  });
  return Object.entries(n)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 200)
    .map(x => x[0]);
}
// Un nom mal recopié trouve quand même son commerce ; sinon la réponse dit qu'il n'existe pas.
function qShop(n) {
  const p = plain(n),
    L = merNames();
  return (
    L.find(x => x === n) ||
    L.find(x => plain(x) === p) ||
    (p.length > 3 && L.find(x => plain(x).includes(p)))
  );
}
// Sans aucune opération, la première date n'existe pas
const qFirst = () => (TX.length ? firstDate().slice(0, 10) : mToday());
const qCov = (a, b) =>
  TX.length ? coverage(a, ymd(addD(E.pYMD(b), 1))) : { from: a, days: 1, partial: false };
const qSpan = c => {
  const first = qFirst(),
    a = c.du || first,
    b = c.au || mToday();
  return a <= b ? [a, b] : [b, a];
};
const qWhen = (a, b) => (a === b ? `le ${qDay(a)}` : `du ${qDay(a)} au ${qDay(b)}`);
function qWhat(c) {
  const bits = [
    ...(c.familles || []),
    ...(c.categories || []).map(x => CAT[x]?.n || ''),
    ...(c.commerces || []),
    c.mot ? `« ${c.mot} »` : '',
  ].filter(Boolean);
  return (
    (bits.join(', ') || (c.sens === 'entrees' ? "Entrées d'argent" : 'Toutes tes dépenses')) +
    (c.jours === 'weekend' ? ', le week-end' : c.jours === 'semaine' ? ', en semaine' : '') +
    (c.min ? `, dès ${f0(c.min * 100)}` : '') +
    (c.max ? `, jusqu'à ${f0(c.max * 100)}` : '')
  );
}
function qPick(c, a, b) {
  const inn = c.sens === 'entrees',
    fam = new Set((c.familles || []).map(famKey)),
    ids = new Set((c.categories || []).filter(x => CAT[x])),
    some = fam.size || ids.size,
    shops = (c.commerces || []).map(qShop),
    w = c.mot ? plain(c.mot).split(' ').filter(Boolean) : [];
  return inR(a, ymd(addD(E.pYMD(b), 1))).flatMap(t => {
    if (isTr(t.cat) || t.demo || (inn ? t.amt <= 0 : t.amt >= 0)) return [];
    if (shops.length && !shops.includes(disp(t))) return [];
    if (w.length && !w.every(x => hay(t).includes(x))) return [];
    const wd = E.pYMD(t.d.slice(0, 10)).getDay();
    if (c.jours === 'weekend' ? wd % 6 : c.jours === 'semaine' && !(wd % 6)) return [];
    const hit = p => !some || ids.has(p.c) || fam.has(grp(p.c)),
      v = inn
        ? hit({ c: t.cat })
          ? income([t])
          : 0
        : parts(t).reduce((x, p) => x - (hit(p) ? p.v : 0), 0);
    if (v <= 0 || (c.min && v < c.min * 100) || (c.max && v > c.max * 100)) return [];
    return [{ t, v }];
  });
}
const qSum = L => L.reduce((x, y) => x + y.v, 0);
const QDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const monY = k => E.pYMD(k).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
const monS = k =>
  E.pYMD(k).toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '').slice(0, 5);
// Les tranches vides comptent : un mois à zéro est une information.
function qSplit(L, par, a, b) {
  const M = new Map(),
    put = (k, x, n, s = n) => {
      const r = M.get(k) || M.set(k, { n, s, v: 0, c: 0 }).get(k);
      if (x) {
        r.v += x.v;
        r.c++;
        r.t = r.t || x.t;
      }
      return r;
    },
    monday = d => ymd(addD(E.pYMD(d), -((E.pYMD(d).getDay() + 6) % 7)));
  if (par === 'mois')
    for (let d = a.slice(0, 7); d <= b.slice(0, 7) && M.size < 36;) {
      put(d, null, monY(d + '-01'), monS(d + '-01'));
      d = ymd(addM(E.pYMD(d + '-01'), 1)).slice(0, 7);
    }
  if (par === 'jour_semaine')
    [1, 2, 3, 4, 5, 6, 0].forEach(d => put(d, null, QDAYS[d], QDAYS[d].slice(0, 3)));
  L.forEach(x => {
    const d = x.t.d.slice(0, 10);
    if (par === 'mois') put(d.slice(0, 7), x, monY(d), monS(d));
    else if (par === 'jour') put(d, x, qDay(d), String(+d.slice(8)));
    else if (par === 'semaine')
      put(monday(d), x, `semaine du ${qDay(monday(d))}`, dShort(monday(d)));
    else if (par === 'jour_semaine') put(E.pYMD(d).getDay(), x, '');
    else if (par === 'heure') {
      if (!x.t.noTime) put(x.t.d.slice(11, 13), x, `${+x.t.d.slice(11, 13)} h`);
    } else if (par === 'commerce') put(disp(x.t), x, qWho(x.t)).page = pageOf('fiche', disp(x.t));
    else {
      const c = x.t.cat,
        k = par === 'famille' ? grp(c) : c;
      put(k, x, par === 'famille' ? GROUPS[k][0] : CAT[k].n).page = pageOf(
        'part',
        par === 'famille' ? k : 'c:' + k,
      );
    }
  });
  const R = [...M];
  return ['mois', 'jour', 'semaine', 'heure'].includes(par)
    ? R.sort((x, y) => (x[0] < y[0] ? -1 : 1)).map(x => x[1])
    : par === 'jour_semaine'
      ? R.map(x => x[1])
      : R.map(x => x[1]).sort((x, y) => y.v - x.v);
}
const COLS = ['mois', 'jour', 'semaine', 'heure', 'jour_semaine'];
const qRow = r => ({
  n: COLS.includes(r.par) ? r.s : r.n,
  v: Math.round(r.v),
  ...(r.page && { p: r.page }),
});
const qPct = (x, y) => (y ? `${Math.round((100 * x) / y)} %` : '');
const signed = v => (v > 0 ? '+' : v < 0 ? '−' : '') + f0(Math.abs(v));

const QRUN = {
  compter(c) {
    const [a, b] = qSpan(c),
      lost = (c.commerces || []).filter(x => !qShop(x));
    if (lost.length)
      return { lignes: [`Aucun commerçant appelé ${lost.join(', ')} dans les relevés`] };
    const L = qPick(c, a, b),
      tot = qSum(L),
      cov = qCov(a, b),
      days = Math.max(1, cov.days),
      all = c.sens === 'entrees' ? tot : qSum(qPick({}, a, b)),
      big = L.reduce((x, y) => (y.v > (x?.v || 0) ? y : x), null),
      lignes = [
        `total : ${f0(tot)}, ${L.length} opération${L.length > 1 ? 's' : ''}`,
        ...(L.length
          ? [
              `en moyenne ${fm(Math.round(tot / L.length))} par fois`,
              `rythme : ${f0((tot / days) * 7)} par semaine${days >= 28 ? `, ${f0((tot / days) * 30.44)} par mois` : ''}`,
              `la plus grosse : ${fm(big.v)}, ${qWho(big.t)}, le ${qDay(big.t.d)}`,
              `la dernière : le ${qDay(L.reduce((x, y) => (y.t.d > x ? y.t.d : x), ''))}`,
            ]
          : []),
        ...(all > tot ? [`part des dépenses de la période : ${qPct(tot, all)}`] : []),
        ...(S.taux > 0 && c.sens !== 'entrees' && tot >= S.taux
          ? [`en heures de travail : ${Math.round(tot / S.taux)} h`]
          : []),
        ...(cov.partial && TX.length ? [`les relevés ne commencent que le ${qDay(cov.from)}`] : []),
      ],
      par = c.par && c.par !== 'rien' ? c.par : '';
    if (!par) {
      const R =
        E.dayDiff(b, a) > 62
          ? qSplit(L, 'mois', cov.from, b).slice(-12)
          : qSplit(L, 'commerce', a, b).slice(0, 6);
      return {
        lignes,
        vue: R.length > 1 && {
          k: E.dayDiff(b, a) > 62 ? 'cols' : 'rows',
          rows: R.map(r => qRow({ ...r, par: E.dayDiff(b, a) > 62 ? 'mois' : '' })),
        },
      };
    }
    const R = qSplit(L, par, cov.from, b),
      col = COLS.includes(par),
      top = col ? R.slice(-(par === 'heure' ? 24 : 31)) : R.slice(0, 15);
    return {
      lignes: [
        ...lignes,
        ...top.map(
          r => `${r.n} : ${f0(r.v)}, ${r.c} fois${col || !tot ? '' : `, ${qPct(r.v, tot)}`}`,
        ),
        ...(R.length > top.length && !col ? [`et ${R.length - top.length} autres`] : []),
      ],
      vue: top.length > 1 && {
        k: col ? 'cols' : 'rows',
        rows: top.slice(col ? -14 : 0, col ? undefined : 8).map(r => qRow({ ...r, par })),
      },
    };
  },
  comparer(c) {
    const [a, b] = qSpan(c),
      [a2, b2] = qSpan({ du: c.du2, au: c.au2 }),
      A = qPick(c, a, b),
      B = qPick(c, a2, b2),
      [x, y] = [qSum(A), qSum(B)],
      n = (p, q) => E.dayDiff(q, p) + 1,
      moved = (par, max) => {
        const by = L => new Map(qSplit(L, par, a, b).map(r => [r.page, r])),
          [P, Q] = [by(A), by(B)];
        return [...new Set([...P.keys(), ...Q.keys()])]
          .map(k => ({ n: (P.get(k) || Q.get(k)).n, d: (P.get(k)?.v || 0) - (Q.get(k)?.v || 0) }))
          .filter(r => Math.abs(r.d) >= 100)
          .sort((p, q) => Math.abs(q.d) - Math.abs(p.d))
          .slice(0, max);
      },
      D = ['famille', 'categorie', 'commerce'].includes(c.par)
        ? moved(c.par, 8)
        : [...moved('famille', 4), ...moved('commerce', 5)],
      // Un mois entamé face à un mois entier dirait toujours « tu dépenses moins »
      open =
        b >= mToday() &&
        a.slice(8) === '01' &&
        a2.slice(8) === '01' &&
        a.slice(0, 7) === mToday().slice(0, 7) &&
        b2.slice(8) > mToday().slice(8),
      z = open ? qSum(B.filter(o => o.t.d.slice(8, 10) <= mToday().slice(8))) : 0,
      name = (p, q) =>
        p.slice(8) === '01' &&
        p.slice(0, 7) === q.slice(0, 7) &&
        (q >= mToday() || ymd(addD(E.pYMD(q), 1)).slice(8) === '01')
          ? monY(p)
          : qWhen(p, q),
      same = n(a, b) === n(a2, b2) || (a.slice(8) === '01' && a2.slice(8) === '01');
    return {
      lignes: [
        `${name(a, b)} : ${f0(x)}, ${A.length} fois`,
        `${name(a2, b2)} : ${f0(y)}, ${B.length} fois`,
        `écart : ${signed(x - y)}${y ? `, soit ${x >= y ? '+' : '−'}${qPct(Math.abs(x - y), y)}` : ''}`,
        ...(same
          ? []
          : [`durées différentes : ${f0(x / n(a, b))} par jour contre ${f0(y / n(a2, b2))}`]),
        ...(open
          ? [
              'la première période est encore en cours',
              `${monY(a2)} aux mêmes dates : ${f0(z)}, écart ${signed(x - z)}`,
            ]
          : []),
        ...D.map(r => `${r.n} : ${signed(r.d)}`),
      ],
      vue: {
        k: 'cols',
        rows: [
          { n: monS(a2) + (a2.slice(0, 4) === a.slice(0, 4) ? '' : ' ' + a2.slice(2, 4)), v: y },
          { n: monS(a) + (a2.slice(0, 4) === a.slice(0, 4) ? '' : ' ' + a.slice(2, 4)), v: x },
        ],
      },
    };
  },
  lister(c) {
    const [a, b] = qSpan(c),
      L = qPick(c, a, b).sort((x, y) => y.v - x.v);
    return {
      lignes: [
        `${L.length} opération${L.length > 1 ? 's' : ''}, ${f0(qSum(L))} en tout`,
        ...L.slice(0, 12).map(x => `${qDay(x.t.d)}, ${qWho(x.t)} : ${fm(x.v)}`),
      ],
      vue: L.length > 0 && {
        k: 'ops',
        rows: L.slice(0, 6).map(x => ({ n: disp(x.t), v: x.v, id: x.t.id, d: x.t.d.slice(0, 10) })),
      },
    };
  },
  budget() {
    const p = budPlan(),
      s = p.s,
      R = [...p.fix, ...p.env];
    return {
      lignes: [
        `budget du mois : ${f0(s.dispo)}`,
        `déjà dépensé : ${f0(s.sp.tot)}`,
        s.rav >= 0 ? `il reste : ${f0(s.rav)}` : `dépassé de : ${f0(-s.rav)}`,
        ...(s.dl ? [`encore ${s.dl} jours, soit ${f0(Math.max(0, s.perDay || 0))} par jour`] : []),
        ...R.map(
          r =>
            `${GROUPS[r.g][0]} : ${f0(r.x)} sur ${f0(r.b)}, ${r.over ? `dépassé de ${f0(r.over)}` : `reste ${f0(r.left)}`}${r.up ? `, dont ${f0(r.up)} encore à payer` : ''}`,
        ),
      ].slice(0, 30),
      vue: R.length > 1 && {
        k: 'rows',
        rows: R.slice(0, 8).map(r => ({
          n: GROUPS[r.g][0],
          v: r.x,
          of: r.b,
          p: pageOf('part', r.g),
        })),
      },
    };
  },
  solde(c) {
    const n = Math.max(7, Math.min(370, c.au ? E.dayDiff(c.au, mToday()) : 31)),
      f = forecast(n),
      up = untilPay(n >= 62 ? f : undefined);
    const N = new Map(subs().map(s => [s.name, qSub(s)]));
    if (!f.known) return { lignes: ["solde inconnu : il n'a pas encore été saisi dans l'app"] };
    return {
      lignes: [
        `solde aujourd'hui : ${f0(f.now)}`,
        `solde estimé le ${qDay(f.K.at(-1))} : ${f0(f.V.at(-1))}`,
        `au plus bas : ${f0(f.V[f.low])} le ${qDay(f.K[f.low])}`,
        f.under >= 0
          ? `passe sous ${f0(f.floor)} le ${qDay(f.K[f.under])}`
          : `ne passe jamais sous ${f0(f.floor)} d'ici là`,
        `dépenses courantes estimées : ${f0(f.day)} par jour`,
        ...(up
          ? [
              `prochaine rentrée : ${f0(up.pay.v)} le ${qDay(up.pay.k)}, dans ${up.days} jours`,
              up.left >= 0
                ? `libre d'ici là : ${f0(up.left)}, soit ${f0(up.per)} par jour`
                : `il manque ${f0(-up.left)} d'ici là`,
            ]
          : ["aucune rentrée d'argent régulière connue"]),
        ...f.ev
          .filter(e => e.v < 0)
          .slice(0, 8)
          .map(
            e =>
              `à payer le ${qDay(e.k)} : ${e.plan ? 'achat prévu' : N.get(e.name) || 'un prélèvement'}, ${f0(-e.v)}`,
          ),
      ],
      vue: { k: 'line', V: f.V, K0: f.K[0], floor: f.floor },
    };
  },
  simuler(c) {
    const today = mToday(),
      sb = subs(),
      x = { red: {}, cut: [], stop: {}, buy: 0, buyIn: 0, more: 0 },
      lost = [];
    (c.baisses || []).forEach(o => famKey(o.famille) && (x.red[famKey(o.famille)] = o.pct));
    (c.arrets || []).forEach(n => {
      const s = sb.find(o => plain(o.name) === plain(n) || plain(o.name).includes(plain(n))),
        m = !s && qShop(n) && merchantData(qShop(n));
      if (s) x.cut.push(s.k);
      else if (m) x.stop[m.name] = Math.round(m.year / Math.max(1, Math.min(12, m.months.length)));
      else lost.push(n);
    });
    x.buy = Math.round((c.achat || 0) * 100);
    x.buyIn = c.le && c.le > today ? E.dayDiff(c.le, today) : 0;
    x.more = Math.round((c.gain || 0) * 100);
    const n = Math.max(31, x.buyIn + 1, Math.min(370, c.au ? E.dayDiff(c.au, today) : 90)),
      r = simRun(x, Math.min(370, n)),
      { a, b } = r,
      eta = o => (o ? (o.m ? monY(ymd(o.at)) : 'déjà atteint') : 'jamais à ce rythme'),
      can = x.buy && !x.buyIn ? canBuy(x.buy) : null;
    return {
      lignes: [
        ...lost.map(l => `« ${l} » n'est ni un commerçant ni un abonnement connu`),
        ...(r.gain ? [`gain : ${f0(r.gain)} par mois, ${f0(r.gain * 12)} par an`] : []),
        ...(x.buy ? [`achat : ${f0(x.buy)} le ${qDay(ymd(addD(E.pYMD(today), x.buyIn)))}`] : []),
        ...(can
          ? [
              `verdict de l'app pour aujourd'hui : ${{ oui: 'oui', serre: 'serré', non: 'non' }[can.k]}`,
              ...(can.when ? [`possible à partir du ${qDay(can.when)}`] : []),
            ]
          : []),
        ...(a.known
          ? [
              `solde le ${qDay(a.K.at(-1))} : ${f0(b.V.at(-1))} avec ces changements, ${f0(a.V.at(-1))} sans`,
              `au plus bas : ${f0(b.V[b.low])} le ${qDay(b.K[b.low])} avec, ${f0(a.V[a.low])} sans`,
              b.under >= 0
                ? `avec, passe sous ${f0(b.floor)} le ${qDay(b.K[b.under])}`
                : `avec, ne passe jamais sous ${f0(b.floor)}`,
            ]
          : ['solde inconnu : seul le gain par mois est sûr']),
        ...r.goals.map(o => `objectif ${o.g.n} : ${eta(o.now)} au lieu de ${eta(o.was)}`),
      ],
      vue: a.known && { k: 'line', V: b.V, W: a.V, K0: a.K[0], floor: a.floor },
      sim: x,
    };
  },
  abonnements() {
    const L = subs().filter(s => s.status === 'confirmé' || s.status === 'potentiel'),
      ok = L.filter(aboPaid),
      m = ok.reduce((x, s) => x + s.mon, 0);
    return {
      lignes: [
        `total : ${f0(m)} par mois, ${f0(m * 12)} par an, ${ok.length} abonnement${ok.length > 1 ? 's' : ''}`,
        ...L.map(
          s =>
            `${qSub(s)} : ${fm(s.amt)} ${s.freq || ''}${s.trial ? ', essai gratuit, pas encore payant' : s.status === 'confirmé' ? '' : ', à confirmer'}${s.rise ? ', prix en hausse' : ''}`,
        ),
      ].slice(0, 40),
      vue: L.length > 1 && {
        k: 'rows',
        rows: L.sort((x, y) => y.mon - x.mon)
          .slice(0, 8)
          .map(s => ({ n: s.name, v: s.mon, p: 'abonnements' })),
      },
    };
  },
  revenus(c) {
    const [a, b] = qSpan(c),
      L = qPick({ sens: 'entrees' }, a, b),
      R = regIncomes().filter(s => !S.revOff?.[s.k]),
      M = qSplit(L, 'mois', qCov(a, b).from, b);
    return {
      lignes: [
        `reçu ${qWhen(a, b)} : ${f0(qSum(L))}, ${L.length} fois`,
        ...R.map(
          s =>
            `régulier : ${qName(BYID.get(s.ids?.[0])) || CAT[s.cat]?.n || 'un revenu'}, ${f0(s.exp ?? s.amt)}${s.next ? `, prochain le ${qDay(ymd(s.next))}` : ''}`,
        ),
        ...M.slice(-12).map(r => `${r.n} : ${f0(r.v)}`),
      ],
      vue: M.length > 1 && {
        k: 'cols',
        rows: M.slice(-12).map(r => qRow({ ...r, par: 'mois' })),
      },
    };
  },
  objectifs() {
    const eta = g => goalEta(g);
    return {
      lignes: [
        ...S.goals.map(g => {
          const o = eta(g);
          return `objectif ${g.n} : ${f0(g.s)} sur ${f0(g.t)}, voulu pour le ${qDay(g.d)}, ${o ? (o.m ? `atteint vers ${monY(ymd(o.at))} à ce rythme` : 'atteint') : 'jamais atteint à ce rythme'}`;
        }),
        ...(S.plans || [])
          .filter(p => !p.done)
          .map(
            p =>
              `achat prévu : ${p.name}, ${f0(p.amt)}${p.when ? `, vers le ${qDay(p.when)}` : ''}`,
          ),
        ...(S.defis || [])
          .filter(d => !d.end)
          .map(d => `défi : ${defiName(d)}, ${defiState(d).k}, depuis le ${qDay(d.a)}`),
      ].slice(0, 30),
      vue: null,
    };
  },
};
function qRun(c) {
  const run = Object.hasOwn(QRUN, c.quoi) && QRUN[c.quoi],
    [a, b] = qSpan(c),
    label = {
      compter: () => `${qWhat(c)}, ${qWhen(a, b)}${PARN[c.par] ? `, ${PARN[c.par]}` : ''}`,
      comparer: () =>
        `${qWhat(c)}, deux périodes comparées${PARN[c.par] ? `, ${PARN[c.par]}` : ''}`,
      lister: () => `${qWhat(c)}, une par une, ${qWhen(a, b)}`,
      budget: () => 'Budget du mois',
      solde: () => `Solde${c.au ? ` jusqu'au ${qDay(c.au)}` : ' à venir'}`,
      simuler: () => 'Simulation',
      abonnements: () => 'Abonnements',
      revenus: () => `Revenus, ${qWhen(a, b)}`,
      objectifs: () => 'Objectifs et achats prévus',
    }[c.quoi];
  if (!run) return null;
  const r = run(c);
  return {
    d: label().slice(0, 200),
    l: (r.lignes.length ? r.lignes : ['rien']).map(x => x.slice(0, 200)).slice(0, 40),
    vue: r.vue || null,
    sim: r.sim,
  };
}
// Les heures et les dettes, sans un seul nom de personne : Claude n'a pas à savoir qui doit quoi.
function qIn() {
  const j = jobsOf()[0],
    p = j && payNext(j),
    B = dueBook(),
    due = s => B.reduce((x, y) => x + Math.max(0, s * y.net), 0);
  return [
    ...(p ? [`prochaine paie : ${f0(p.v)} le ${qDay(p.at)} pour ${hDur(p.min)} de travail`] : []),
    ...(due(1) ? [`des proches lui doivent ${f0(due(1))}`] : []),
    ...(due(-1) ? [`doit ${f0(due(-1))} à des proches`] : []),
  ];
}
function qFacts() {
  const s = stats(0),
    n = balNow(),
    first = qFirst();
  return [
    `relevés du ${qDay(first)} au ${qDay(bankEnd() || dataEnd() || first)}`,
    `budget du mois : ${f0(s.dispo)}, ${s.rav >= 0 ? `reste ${f0(s.rav)}` : `dépassé de ${f0(-s.rav)}`}`,
    `mois compté du ${qDay(s.as)} au ${qDay(dkey(addD(s.b, -1)))}`,
    n ? `solde estimé : ${f0(n.v)}` : 'solde inconnu',
    ...(S.taux > 0 ? [`gagne ${fm(S.taux)} de l'heure`] : []),
    ...qIn(),
    ...S.goals.slice(0, 5).map(g => `objectif ${g.n} : ${f0(g.s)} sur ${f0(g.t)}`),
  ].map(x => x.slice(0, 200));
}
// Un nombre de la réponse doit exister dans ce que l'app a donné. Les petits comptes (« deux
// fois », « 3 jours ») ne sont pas des montants.
const qNums = s =>
  [...String(s).matchAll(/(\d{1,3}(?:[\s\u00a0\u202f]\d{3})+|\d+)(?:,(\d+))?\s*(€|%)?/g)].map(
    m => ({
      s: m[0].trim(),
      v: +(m[1].replace(/\D/g, '') + (m[2] ? '.' + m[2] : '')),
      u: m[3] || '',
    }),
  );
function qFalse(r, known) {
  const K = new Set(known.flatMap(x => qNums(x).flatMap(n => [n.v, Math.round(n.v)])));
  return qNums(`${r.titre} ; ${r.texte}`).find(n => !K.has(n.v) && (n.u || n.v > 12))?.s || '';
}
let qBusy = null;
const threadOf = id => (S.asks || []).find(x => x.id === id);
function qThread(id) {
  let th = threadOf(id);
  if (!th) {
    th = { id: 'q' + Date.now().toString(36), at: Date.now(), L: [] };
    S.asks = [...(S.asks || []), th].slice(-15);
  }
  return th;
}
async function qAsk(text, id) {
  const q = String(text || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300);
  if (!q || qBusy || !canQ()) return null;
  const th = qThread(id),
    x = { q, at: Date.now(), C: [] },
    ctl = new AbortController();
  th.L = [...th.L, x].slice(-8);
  th.at = x.at;
  qBusy = { th, x, ctl };
  save();
  qDo(th, x, ctl);
  return th;
}
async function qDo(th, x, ctl) {
  const run = Date.now().toString(36) + Math.random().toString(36).slice(2),
    prev = th.L.slice(0, th.L.indexOf(x)).filter(o => o.r),
    base = {
      question: x.q,
      ton: S.ton === 'cash' ? 'cash' : 'neutre',
      aujourdhui: mToday(),
      jour: QDAYS[new Date().getDay()],
      situation: qFacts(),
      categories: taskCats(),
      commerces: qShops(),
      echanges: prev.slice(-4).map(o => ({
        question: o.q,
        reponse: `${o.r.titre}. ${o.r.texte}`.slice(0, 700),
      })),
      chiffre_faux: '',
    },
    paint = () => view === 'demande' && subView === th.id && renderAsk();
  delete x.err;
  x.C = [];
  let sim = null,
    stuck = false;
  try {
    for (let i = 0; ; i++) {
      const last = i >= QTOURS || stuck || !!base.chiffre_faux,
        r = await ask('', { cache: false, run: run + i, signal: ctl.signal }, 'demande', () => [
          'repondre',
          {
            ...base,
            calculs: x.C.slice(-12).map(c => ({ demande: c.d, lignes: c.l })),
            dernier_tour: last,
          },
        ]);
      if (ctl.signal.aborted) return;
      if (r.calculs?.length && !last) {
        // Redemander un calcul déjà fait ne mène nulle part : au tour suivant, il répond
        stuck = true;
        for (const c of r.calculs) {
          const o = qRun(c);
          if (!o || x.C.length >= 12 || x.C.some(k => k.d === o.d && k.l.join() === o.l.join()))
            continue;
          stuck = false;
          if (o.sim) sim = o.sim;
          x.C.push({ d: o.d, l: o.l, ...(o.vue && { vue: o.vue }) });
          paint();
        }
        continue;
      }
      const bad = qFalse(r, [
        x.q,
        ...base.situation,
        ...base.echanges.map(o => o.reponse),
        ...x.C.flatMap(c => [c.d, ...c.l]),
      ]);
      if (bad && !base.chiffre_faux) {
        base.chiffre_faux = bad.slice(0, 40);
        continue;
      }
      // Deux fois un chiffre inventé : ses phrases sont jetées, les calculs de l'app restent.
      const pic = x.C[Math.round(r.dessin)]?.vue ? Math.round(r.dessin) : -1;
      x.r = bad
        ? { titre: '', texte: '', suites: [], dessin: x.C.findIndex(c => c.vue), geste: null }
        : { titre: r.titre, texte: r.texte, suites: r.suites || [], dessin: pic, geste: r.geste };
      if (sim && x.r.geste?.quoi === 'essai') x.sim = sim;
      // Seul le dessin montré est gardé : les autres ne servent plus
      x.C.forEach((c, j) => j !== x.r.dessin && delete c.vue);
      break;
    }
  } catch (e) {
    if (ctl.signal.aborted) return;
    x.err =
      e?.code === 'rate_limited'
        ? 'Claude est occupé. Réessaie dans une minute.'
        : e?.code === 'sampling_disabled'
          ? "Claude n'est plus disponible ce mois-ci."
          : "Claude n'a pas pu répondre.";
  } finally {
    if (qBusy?.x === x) qBusy = null;
    save();
    if (view === 'demande' && subView === th.id) renderAsk();
    else if (x.r)
      toast('Claude a répondu', { label: 'Voir', fn: () => goTo(pageOf('demande', th.id)) });
  }
}
const qStop = () => {
  const b = qBusy;
  if (!b) return;
  b.ctl.abort();
  qBusy = null;
  b.x.err = 'Arrêté.';
  save();
  renderAsk();
};
// Une question se reconnaît à sa forme. Le reste garde la réponse immédiate de l'app.
const QWORD =
  /\?|^(?:pourquoi|comment|est[- ]ce|si |et si|que |qu'|quel|quand|combien|ou |qui |a quoi|c'est quoi|dis|explique|aide|compare|j'aimerais|je veux|je voudrais|trouve|donne)\b|\b(?:pourquoi|est[- ]ce que|devrais|conseil|economiser|gratter|trop|normal|mieux)\b/;
function qFit(text, c) {
  if (!canQ()) return '';
  const n = plain(text),
    w = n.split(' ').length;
  if (w < 3 || !c) return '';
  if (c.k === 'add' || c.k === 'open' || c.k === 'goal' || c.k === 'budget')
    return QWORD.test(n) || w > 6 ? 'aussi' : '';
  if (c.k === 'search') return 'claude';
  if (c.k === 'ask') return c.word ? 'claude' : 'aussi';
  return 'aussi';
}
