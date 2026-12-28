// Période : mois à partir d'un jour (1 = mois civil), ou 30 jours glissants jusqu'à
// aujourd'hui
const mLen = (y, m) => new Date(y, m + 1, 0).getDate();
function addM(d, k) {
  const y = d.getFullYear(),
    m = d.getMonth() + k;
  return new Date(y, m, Math.min(d.getDate(), mLen(y, m)));
}
function period(off = 0) {
  const n = new Date();
  if (S.pmode === 'glissant') {
    const t = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1),
      b = addM(t, off),
      a = addM(t, off - 1);
    return { a, b, as: dkey(a), bs: dkey(b), roll: true };
  }
  const sd = Math.min(31, Math.max(1, S.startDay || 1)),
    st = (y, m) => {
      const x = new Date(y, m, 1);
      return new Date(
        x.getFullYear(),
        x.getMonth(),
        Math.min(sd, mLen(x.getFullYear(), x.getMonth())),
      );
    };
  let y = n.getFullYear(),
    m = n.getMonth();
  if (n < st(y, m)) m--;
  m += off;
  const a = st(y, m),
    b = st(y, m + 1);
  return { a, b, as: dkey(a), bs: dkey(b) };
}
function periodName(p) {
  const e = addD(p.b, -1),
    f = d => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  if (p.roll) return 'Mois glissant';
  if (p.a.getDate() === 1) {
    const s = p.a.toLocaleDateString('fr-FR', { month: 'long' });
    return p.a.getFullYear() === new Date().getFullYear() ? s : s + ' ' + p.a.getFullYear();
  }
  const sd = Math.min(31, Math.max(1, S.startDay || 1));
  return `Du ${sd} au ${sd}`;
}
const firstDate = () => TX.reduce((m, t) => (t.d < m ? t.d : m), '9999');
function coverage(aS, bS) {
  const f = firstDate().slice(0, 10);
  const a = aS < f ? f : aS;
  const days = Math.max(0, Math.round((E.pYMD(bS) - E.pYMD(a)) / DAY));
  return { from: a, days, partial: aS < f };
}
const excSet = () => once('exc', excFind);
function excFind() {
  const by = {};
  TX.forEach(t => {
    if (t.amt < 0) (by[t.cat] = by[t.cat] || []).push(-t.amt);
  });
  const med = {};
  for (const k in by) {
    const a = by[k].sort((x, y) => x - y);
    if (a.length >= 4) med[k] = a[a.length >> 1];
  }
  const s = new Set();
  TX.forEach(t => {
    if (t.exc === true || (t.exc !== false && t.amt < 0 && med[t.cat] && -t.amt > 3 * med[t.cat]))
      s.add(t.id);
  });
  return s;
}
const nightKey = d => {
  const x = E.pYMD(d.slice(0, 10));
  if (+d.slice(11, 13) < S.bascule) x.setDate(x.getDate() - 1);
  return ymd(x);
};

// Abonnements : détection prudente, statut confirmé par toi
const FREQ = [
  [5, 9, 'hebdomadaire', 52 / 12, 7],
  [12, 17, 'toutes les 2 semaines', 26 / 12, 14],
  [25, 35, 'mensuel', 1, 0],
  [55, 66, 'tous les 2 mois', 0.5, 61],
  [84, 98, 'trimestriel', 1 / 3, 91],
  [175, 190, 'semestriel', 1 / 6, 182],
  [350, 380, 'annuel', 1 / 12, 365],
];
// Fin des données connues : un abonnement ou un revenu qui ne tombe plus alors que les relevés
// vont plus loin est considéré comme arrêté
const dataEnd = () => once('end', endFind);
function endFind() {
  let m = '';
  TX.forEach(t => {
    if (!t.demo && t.d > m) m = t.d;
  });
  return m.slice(0, 10);
}
const lapsed = (nx, step, hz) =>
  !!hz && ymd(addD(nx, Math.max(10, Math.round((step || 30) * 0.5)))) < hz;
const mbase = t => (t.amt > 0 ? '+' : '-') + kcore(clean(sameName(t)) || ctext(t));
const NOSUB = ['bouffe', 'soiree', 'transport', 'shopping', 'loisirs', 'a_classer'];
const subs = () => once('subs', subFind).slice();
function subFind() {
  const by = {},
    fx = foisTx(),
    hz = dataEnd();
  TX.forEach(t => {
    if (t.amt < 0 && !isTr(t.cat) && !fx.has(t.id)) (by[mbase(t)] ||= []).push(t);
  });
  const out = [];
  for (const base in by) {
    const L = by[base].sort((a, b) => a.d.localeCompare(b.d)),
      agg = L.some(isAgg),
      gs = L.map(t => grp(t.cat)),
      aboL = gs.some(g => g === 'abo' || g === 'banque') || L.some(t => t.cat === 'tc');
    const segs = E.recur(
      L.map((t, i) => ({ i, d: t.d.slice(0, 10), a: -t.amt, lbl: ctext(t) })),
      { F: FREQ, abo: aboL, amb: agg || L.some(t => t.cat === 'abo_store'), hz },
    );
    const seen = new Set();
    segs.forEach((sg, si) => {
      const k = agg || si ? base + '#' + sg.first : base;
      const l = sg.idx.map(i => L[i]),
        last = l[l.length - 1],
        g = grp(last.cat);
      const ov = S.subs[k] || (agg ? {} : S.subs[base + '#' + sg.amt]) || {};
      if (ov.status === 'ignoré') return;
      const amb = agg || last.cat === 'abo_store',
        aboS = g === 'abo' || g === 'banque' || last.cat === 'tc';
      const longR = sg.kind === 'single' || (sg.exact && sg.n >= 2 && sg.f[4] >= 84);
      if (!aboS && ov.status !== 'confirmé' && L.length - sg.n >= Math.max(6, 2 * sg.n)) return;
      if (
        !aboS &&
        ov.status !== 'confirmé' &&
        !longR &&
        !(sg.exact && sg.n >= 3 && sg.f[2] === 'mensuel' && !NOSUB.includes(g))
      )
        return;
      seen.add(k);
      let f = sg.f;
      if (ov.freq) f = FREQ.find(x => x[2] === ov.freq) || f;
      const amt = ov.amt || sg.amt,
        ld = E.pYMD(last.d.slice(0, 10));
      const dom = ov.next ? E.pYMD(ov.next).getDate() : domOf(l);
      const nx = ov.next ? E.pYMD(ov.next) : stepD(ld, f[4], dom);
      const stop = lapsed(nx, f[4], hz);
      const auto =
        sg.kind !== 'rec' || (!aboS && longR)
          ? 'à confirmer'
          : amb
            ? sg.n >= 3
              ? 'potentiel'
              : 'à confirmer'
            : aboS
              ? sg.n >= 2
                ? 'confirmé'
                : 'à confirmer'
              : 'potentiel';
      const ch = sg.change && !ov.amt ? sg.change : null;
      out.push({
        k,
        stop,
        lastD: last.d,
        agg,
        name: ov.name || (agg ? disp(last) + ' · ' + fm(sg.amt) : disp(last)),
        cat: last.cat,
        freq: f[2],
        fac: f[3],
        step: f[4],
        amt,
        mon: Math.round(amt * f[3]),
        yr: Math.round(amt * f[3] * 12),
        next: nx,
        dom,
        n: l.length,
        cum: l.reduce((x, t) => x - t.amt, 0),
        change: ch,
        rise: ch && ch.to > ch.from ? ch.to - ch.from : 0,
        status: stop ? 'arrêté' : ov.status || auto,
        note: ov.note || '',
        use: ov.use,
        ids: l.map(t => t.id),
      });
    });
    // Confirmé par toi mais plus détecté : on le garde
    Object.keys(S.subs).forEach(k => {
      if (
        seen.has(k) ||
        S.subs[k].status !== 'confirmé' ||
        (k !== base && !k.startsWith(base + '#'))
      )
        return;
      const ov = S.subs[k],
        am = k.includes('#') ? +k.split('#').pop() : null;
      const l = L.filter(t => am == null || Math.abs(-t.amt - am) <= Math.max(0.05, am * 0.03));
      if (!l.length) return;
      const last = l[l.length - 1],
        f = FREQ.find(x => x[2] === (ov.freq || 'mensuel')) || FREQ[2],
        amt = ov.amt || -last.amt,
        ld = E.pYMD(last.d.slice(0, 10));
      const dom = ov.next ? E.pYMD(ov.next).getDate() : domOf(l);
      const nx = ov.next ? E.pYMD(ov.next) : stepD(ld, f[4], dom);
      const stop = lapsed(nx, f[4], hz);
      out.push({
        k,
        stop,
        lastD: last.d,
        agg,
        name: ov.name || disp(last),
        cat: last.cat,
        freq: f[2],
        fac: f[3],
        step: f[4],
        amt,
        mon: Math.round(amt * f[3]),
        yr: Math.round(amt * f[3] * 12),
        next: nx,
        dom,
        n: l.length,
        cum: l.reduce((x, t) => x - t.amt, 0),
        change: null,
        rise: 0,
        status: stop ? 'arrêté' : 'confirmé',
        note: ov.note || '',
        use: ov.use,
        ids: l.map(t => t.id),
      });
    });
  }
  (S.manualSubs || []).forEach(m => {
    const f = FREQ.find(x => x[2] === m.freq) || FREQ[2];
    out.push({
      k: 'm:' + m.id,
      manual: true,
      name: m.name,
      cat: 'abo_autre',
      freq: f[2],
      fac: f[3],
      step: f[4],
      amt: m.amt,
      mon: Math.round(m.amt * f[3]),
      yr: Math.round(m.amt * f[3] * 12),
      next: E.pYMD(m.next),
      n: 0,
      cum: 0,
      rise: 0,
      status: 'confirmé',
      note: m.note || '',
      use: m.use,
      ids: [],
      trial: !!m.trial && m.next >= dkey(new Date()),
    });
  });
  return out.sort((a, b) => b.mon - a.mon);
}
// Ce qui se paie vraiment : un essai gratuit ne compte dans aucun total avant son premier paiement
const aboPaid = s => s.status === 'confirmé' && !s.trial;
// Prochaine échéance : par mois entiers dès que le rythme est mensuel ou plus, au jour « dom »
// du mois (ramené à la fin des mois courts)
const STEPM = { 0: 1, 61: 2, 91: 3, 182: 6, 365: 12 };
function stepD(d, step, dom) {
  const m = STEPM[step || 0];
  if (!m) return addD(d, step);
  const x = new Date(d.getFullYear(), d.getMonth() + m, 1);
  return new Date(
    x.getFullYear(),
    x.getMonth(),
    Math.min(dom || d.getDate(), mLen(x.getFullYear(), x.getMonth())),
  );
}
// Jour du mois visé : si le dernier paiement tombe en fin de mois court, on prend le jour des
// paiements d'avant
const domOf = L => {
  const D = L.slice(-4).map(t => E.pYMD(t.d.slice(0, 10))),
    l = D[D.length - 1];
  return l.getDate() === mLen(l.getFullYear(), l.getMonth())
    ? Math.max(...D.filter(x => x.getDate() >= l.getDate()).map(x => x.getDate()))
    : l.getDate();
};
// Une saisie rattachée à sa ligne compte comme la ligne elle-même.
const fromBank = t => t.src === 'import' || !!t.linked;
// Dernier jour couvert par un relevé : un prélèvement prévu après cette date mais avant
// aujourd'hui est sans doute passé, il compte encore
function bankEnd() {
  let m = '';
  TX.forEach(t => {
    if (!t.demo && fromBank(t) && (t.bd || '') > m) m = t.bd;
  });
  return m;
}
function dueFrom(today) {
  const b = bankEnd();
  return addD(E.pYMD(b && b < today ? b : today), 1);
}
// Un solde lu par la personne contient déjà tout ce qui est passé avant lui, relevé ou pas.
function dueFromBal(today) {
  const d = dueFrom(today),
    b = S.bal?.src === 'toi' ? addD(E.pYMD(S.bal.at), 1) : d;
  return b > d ? b : d;
}
// Le relevé couvre le jour prévu et rien n'est passé : un week-end ou un férié l'a retardé, il reste
// à venir. Au-delà, c'est qu'il ne viendra pas.
const LATE = 6;
function lateYet(s, from) {
  const k = ymd(s.next);
  return k <= bankEnd() && E.dayDiff(ymd(from), k) <= (s.step ? Math.min(LATE, s.step / 3) : LATE);
}
function occurrences(s, from, to, late) {
  const r = [];
  let d = new Date(s.next),
    g = 0;
  const dom = s.dom || d.getDate();
  if (late && s.next < from && lateYet(s, from) && !(s.until && s.next > s.until))
    r.push(new Date(from));
  while (d < from && g++ < 500) d = stepD(d, s.step, dom);
  while (d < to && (!s.until || d <= s.until) && g++ < 1500) {
    r.push(new Date(d));
    d = stepD(d, s.step, dom);
  }
  return r;
}
// Revenu d'une période, source par source. Un versement déjà reçu remplace sa prévision ; un salaire
// tombé deux fois (le 1er puis le 31) ne compte qu'une fois, le mois d'après en serait privé ; ce qui
// arrive tous les deux mois ou plus est étalé ; un cadeau ou une prime s'ajoute au reste.
function incPlan(p, cur, ri, inL, live) {
  const got = cur.filter(t => incomeOf(t) > 0),
    sum = income,
    all = sum(got),
    off = S.revOff || {};
  if (S.revSet)
    return { kind: 'set', rev: Math.max(S.rev, all), plan: S.rev, all, rows: [], more: [] };
  if (!ri.length) {
    const L = [-1, -2, -3]
        .map(o => period(p.off + o))
        .filter(x => x.as >= firstDate().slice(0, 10))
        .map(x => wages(inR(x.as, x.bs)))
        .filter(Boolean),
      avg = L.length ? Math.round(L.reduce((x, y) => x + y, 0) / L.length) : 0,
      plan = avg || (all && S.rev === DEF.rev ? all : S.rev);
    return {
      kind: avg ? 'avg' : plan === all ? 'got' : 'def',
      rev: Math.max(plan, all),
      plan,
      all,
      n: L.length,
      rows: [],
      more: [],
    };
  }
  const seen = new Set();
  const rows = ri.map(s => {
    const ids = new Set(s.ids),
      l = got.filter(t => ids.has(t.id)).sort((a, b) => a.d.localeCompare(b.d)),
      fut = inL.filter(o => o.s === s);
    l.forEach(t => seen.add(t.id));
    const x = { s, l, got: sum(l), wait: 0, dup: 0, slow: s.step >= 60, late: false };
    if (x.slow) x.v = s.mon;
    else if (s.vary) x.v = live ? Math.max(s.mon, x.got) : x.got;
    else {
      if (s.step === 0 && l.length > 1) x.dup = sum(l.filter(t => E.dayDiff(t.d, l[0].d) >= 25));
      if (!(s.step === 0 && l.length))
        x.wait = (s.step ? fut.length : Math.min(1, fut.length)) * (s.exp ?? s.amt);
      x.v = x.got - x.dup + x.wait;
      if (!x.v) {
        x.v = s.mon;
        x.late = true;
      }
    }
    if (s.ids.every(id => (BYID.get(id)?.d || '') >= p.bs)) x.v = 0;
    x.off = !!off[s.k];
    if (x.off) x.v = 0;
    return x;
  });
  const more = got.filter(t => !seen.has(t.id));
  return {
    kind: 'auto',
    rev: rows.reduce((x, r) => x + r.v, 0) + sum(more),
    plan: rows.reduce((x, r) => x + (r.off ? 0 : r.s.mon), 0),
    all,
    rows,
    more,
  };
}
function stats(off = 0) {
  const { a, b, as, bs } = period(off),
    now = new Date(),
    today = dkey(now),
    cur = inR(as, bs),
    pv = period(off - 1);
  const elapsed = Math.max(
      1,
      Math.min(
        Math.round((E.pYMD(off < 0 ? bs : today) - a) / DAY) + (off < 0 ? 0 : 1),
        Math.round((b - a) / DAY),
      ),
    ),
    same = dkey(addD(pv.a, elapsed));
  const prev = inR(pv.as, same < pv.bs ? same : pv.bs),
    sp = spendBy(cur),
    psp = spendBy(prev),
    inc = income(cur),
    refd = refunds(cur);
  const live = off === 0,
    dl = live ? Math.max(1, Math.round((b - E.pYMD(today)) / DAY)) : 0;
  const sb = subs().filter(s => s.status === 'confirmé' || s.status === 'potentiel');
  const due = live ? (x => (x < a ? a : x))(dueFrom(today)) : null,
    upL = live
      ? sb.concat(foisRuns()).flatMap(s => occurrences(s, due, b, true).map(d => ({ s, d })))
      : [];
  const up = upL.reduce((x, o) => x + o.s.amt, 0);
  const ri = regIncomes(),
    revAuto = ri.reduce((x, s) => x + s.mon, 0);
  const inL = live
      ? ri.filter(s => s.next).flatMap(s => occurrences(s, due, b, true).map(d => ({ s, d })))
      : [],
    expIn = inL.reduce((x, o) => x + (o.s.exp ?? o.s.amt), 0);
  let gross = 0,
    rb = 0;
  cur.forEach(t => {
    if (t.amt < 0 && !isTr(t.cat)) {
      gross -= t.amt;
      rb += refundShare(t);
    }
  });
  const plan = incPlan({ off, as, bs }, cur, ri, inL, live),
    rev = plan.rev,
    revPlan = plan.plan,
    dispo = budTotal(rev, { a, b, as, cur, upL, sp, rev, plan }),
    rav = dispo - sp.tot - up;
  const pace = dailyPace(30),
    avg = pace ? pace.v : null;
  const roll = !!period(off).roll;
  return {
    gross,
    rb,
    a,
    b,
    as,
    bs,
    off,
    live,
    roll,
    cur,
    prev,
    sp,
    psp,
    inc,
    refd,
    ri,
    revAuto,
    revPlan,
    inL,
    expIn,
    dl,
    elapsed,
    up,
    upL,
    rav,
    dispo,
    perDay: live && !roll ? Math.round(rav / dl) : null,
    proj: avg != null && live && !roll ? Math.round(sp.tot + avg * dl + up) : null,
    avg,
    pace,
    rev,
    plan,
    sb,
    pvSame: same,
  };
}
function food(fromS, toS) {
  const l = inR(fromS, toS),
    by = spendBy(l, c => c).m,
    days = Math.max(1, Math.round((E.pYMD(toS.slice(0, 10)) - E.pYMD(fromS)) / DAY));
  const courses = by.courses || 0,
    meals = (S.repasMaison * days) / 7;
  const manual = S.coutMaison !== '' && +String(S.coutMaison).replace(',', '.') > 0;
  let cm = manual
    ? Math.round(+String(S.coutMaison).replace(',', '.') * 100)
    : Math.round(meals ? courses / meals : 0);
  if (!manual && cm < 100)
    cm = 0; /* Moins d'1 € le repas : pas assez de courses enregistrées pour estimer */
  const out = l.filter(t => t.amt < 0 && ['fastfood', 'resto', 'livraison'].includes(t.cat));
  const tot = out.reduce((s, t) => s - parts(t).reduce((x, p) => x + p.v, 0), 0),
    n = out.length,
    pw = n / (days / 7),
    tk = n ? Math.round(tot / n) : 0;
  const small = l.filter(t => t.cat === 'courses' && t.amt > -1500);
  return {
    by,
    courses,
    cm,
    manual,
    n,
    tot,
    pw,
    tk,
    sur: tot - n * cm,
    small: small.length,
    smallTot: small.reduce((s, t) => s - t.amt, 0),
    days,
  };
}
let nAll = false;
// Une soirée = une ligne dépliable : jour, heures, lieux, total ; dedans chaque achat (touche
// = détail) et « Pas une sortie »
function nightHTML(n) {
  const L = n.ids
      .map(id => BYID.get(id))
      .filter(Boolean)
      .sort((a, b) => a.d.localeCompare(b.d)),
    gid = 'n:' + n.k,
    open = gOpen.has(gid);
  const hm = L.filter(t => !t.noTime).map(t => t.d.slice(11, 16)),
    names = [...new Set(L.map(disp))];
  const day = cap(
    E.pYMD(n.k)
      .toLocaleDateString('fr-FR', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: n.k.slice(0, 4) !== String(new Date().getFullYear()) ? 'numeric' : undefined,
      })
      .replace(/ 1 /, ' 1er '),
  );
  const when =
    hm.length > 1 && hm[0] !== hm[hm.length - 1]
      ? hm[0] + ' → ' + hm[hm.length - 1]
      : hm.length
        ? 'à ' + hm[0]
        : '';
  return `<div class="txg${open ? ' open' : ''}" role="listitem"><div class="tx gh" data-gid="${esc(gid)}" tabindex="0" aria-expanded="${open}" aria-label="${esc(day + ', ' + fm(n.tot) + ', ' + names.join(', '))}">${icon('soiree')}<div><div class="s1">${esc(day)}</div><div class="s2">${esc([when, names.join(', ')].filter(Boolean).join(' · '))}</div></div><div class="a">${esc(fms(-n.tot))}${L.length > 1 ? `<small>${L.length} achats</small>` : ''}</div><svg class="i gch" aria-hidden="true"><use href="#i-r"/></svg></div><div class="gsub"><div>${L.map(t => rowHTML(t)).join('')}<div class="ngf"><button class="ghost" data-nn='${esc(JSON.stringify(n.ids))}'>Pas une sortie</button></div></div></div></div>`;
}
function nights(fromS, toS) {
  const l = inR(fromS, toS),
    m = {};
  // L'alcool acheté en magasin n'est pas une sortie à lui seul : il compte seulement s'il y a
  // une sortie ce soir-là
  l.forEach(t => {
    if (t.amt >= 0 || S.notNight?.[t.id]) return;
    parts(t).forEach(p => {
      if (grp(p.c) === 'soiree' && p.c !== 'alcool_mag') {
        const k = t.noTime ? t.d.slice(0, 10) : nightKey(t.d);
        m[k] = m[k] || { k, tot: 0, alc: 0, ids: [] };
        m[k].tot -= p.v;
        m[k].alc -= Math.round(
          (p.v * (p.c === 'bar' ? S.barPct : p.c === 'boite' ? S.boitePct : 100)) / 100,
        );
        if (!m[k].ids.includes(t.id)) m[k].ids.push(t.id);
      }
    });
  });
  l.forEach(t => {
    if (t.amt >= 0 || S.notNight?.[t.id]) return;
    const al = parts(t).filter(p => p.c === 'alcool_mag');
    if (!al.length) return;
    const k = t.noTime ? t.d.slice(0, 10) : nightKey(t.d);
    if (!m[k]) return;
    al.forEach(p => {
      m[k].tot -= p.v;
      m[k].alc -= p.v;
    });
    if (!m[k].ids.includes(t.id)) m[k].ids.push(t.id);
  });
  l.forEach(t => {
    if (t.amt >= 0 || t.noTime || !['vtc', 'fastfood'].includes(t.cat) || S.notNight?.[t.id])
      return;
    const h = +t.d.slice(11, 13);
    if (h >= 20 || h < S.bascule) {
      const k = nightKey(t.d);
      if (m[k]) {
        m[k].tot -= t.amt;
        m[k].ids.push(t.id);
      }
    }
  });
  return Object.values(m).sort((a, b) => b.k.localeCompare(a.k));
}
