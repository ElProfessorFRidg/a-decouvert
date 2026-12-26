// Les heures de boulot. Un créneau posé sur la semaine vaut des euros, la paie s'en déduit, puis se
// vérifie avec le virement reçu. Montants nets en centimes, heures en minutes depuis minuit.

// Du brut au net pour un salarié ordinaire. La première paie reçue remplace cette approximation.
const NETOF = 0.78;
const jobsOf = () => S.jobs || [];
const shiftsOf = () => S.shifts || [];
const jobBy = id => jobsOf().find(j => j.id === id) || jobsOf()[0];
const shiftBy = id => shiftsOf().find(s => s.id === id);
const hAt = m => `${Math.floor(m / 60) % 24} h${m % 60 ? ' ' + p2(m % 60) : ''}`;
const hSpan = s => `${hAt(s.a)} – ${hAt(s.b)}`;
const hDur = m => (m > 0 ? hrs(m / 60) : '0 h');
const shiftMin = s => Math.max(0, s.b - s.a - (s.p || 0));
const HOLY = {};
function holiday(k) {
  const y = +k.slice(0, 4);
  if (!HOLY[y]) {
    const e = easterOf(y);
    HOLY[y] = new Set([
      ...['01-01', '05-01', '05-08', '07-14', '08-15', '11-01', '11-11', '12-25'].map(
        x => `${y}-${x}`,
      ),
      ...[1, 39, 50].map(n => ymd(addD(e, n))),
    ]);
  }
  return HOLY[y].has(k);
}
const SHV = new Map();
/** Ce que vaut un créneau, dimanche, jour férié et nuit compris. La pause pèse partout pareil. */
function shiftCents(s) {
  const j = jobBy(s.j);
  if (!j || s.b <= s.a) return 0;
  const r = s.r ?? j.r,
    key = [s.d, s.a, s.b, s.p || 0, r, j.sun || 0, j.hol || 0, j.nt || 0].join();
  if (SHV.has(key)) return SHV.get(key);
  const up = k =>
      Math.max(E.pYMD(k).getDay() === 0 ? j.sun || 0 : 0, holiday(k) ? j.hol || 0 : 0) / 100,
    U = [up(s.d), up(ymd(addD(E.pYMD(s.d), 1)))];
  let v = 0;
  for (let m = s.a; m < s.b;) {
    const end = Math.min(s.b, m - (m % 15) + 15),
      h = Math.floor(m / 60) % 24;
    v += (end - m) * (1 + U[m >= 1440 ? 1 : 0] + (h >= 21 || h < 6 ? (j.nt || 0) / 100 : 0));
    m = end;
  }
  v = Math.round(((v / 60) * r * shiftMin(s)) / (s.b - s.a));
  if (SHV.size > 3000) SHV.clear();
  SHV.set(key, v);
  return v;
}
const shiftTime = (s, m) => {
  const d = E.pYMD(s.d);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, m).getTime();
};
const workNow = (now = Date.now()) =>
  shiftsOf().find(s => shiftTime(s, s.a) <= now && now < shiftTime(s, s.b)) || null;
const workNext = (now = Date.now()) =>
  shiftsOf()
    .filter(s => shiftTime(s, s.a) > now)
    .sort((a, b) => shiftTime(a, a.a) - shiftTime(b, b.a))[0] || null;
/** Déjà gagné sur un créneau, en centimes avec leurs fractions : le compteur tourne à la seconde. */
function earned(s, now = Date.now()) {
  const a = shiftTime(s, s.a),
    b = shiftTime(s, s.b);
  return now >= b ? shiftCents(s) : now <= a ? 0 : (shiftCents(s) * (now - a)) / (b - a);
}

/** Le virement d'un employeur se reconnaît à la clé des revenus, comparée à son nom. */
const JKEY = new Map();
function jobKey(j) {
  const at = j.n + '|' + TX.length + '|' + (TX.at(-1)?.id || '');
  if (JKEY.get(j.id)?.at === at) return JKEY.get(j.id).k;
  const k = jobKey0(j);
  JKEY.set(j.id, { at, k });
  return k;
}
function jobKey0(j) {
  const W = E.normSearch(j.n || '')
    .split(' ')
    .filter(x => x.length >= 4);
  if (!W.length) return null;
  const t = TX.findLast(x => {
    if (x.amt <= 0 || (x.demo && !demo) || isTr(x.cat)) return false;
    const l = E.normSearch(x.lbl);
    return W.some(w => l.includes(w));
  });
  return t ? ikey(t) : null;
}
const shiftFrom = () => shiftsOf().reduce((x, s) => (s.d < x ? s.d : x), mToday());
const ymOf = (n, from = new Date()) =>
  ymd(new Date(from.getFullYear(), from.getMonth() + n, 1)).slice(0, 7);
/** La paie d'un mois : ses créneaux, sa date, ce qu'elle devrait faire, le virement s'il est là. */
function payOf(j, ym) {
  const [y, m] = ym.split('-').map(Number),
    c = j.cut || 0,
    from = ymd(c ? new Date(y, m - 2, c + 1) : new Date(y, m - 1, 1)),
    to = ymd(c ? new Date(y, m - 1, c) : new Date(y, m, 0)),
    pm = m - 1 + (j.nx ? 1 : 0),
    at = ymd(new Date(y, pm, Math.min(j.pd || 5, new Date(y, pm + 1, 0).getDate()))),
    L = shiftsOf().filter(s => s.d >= from && s.d <= to && jobBy(s.j) === j),
    k = jobKey(j);
  let real = null;
  if (k) {
    const lo = ymd(addD(E.pYMD(at), -10)),
      hi = ymd(addD(E.pYMD(at), 13)),
      far = t => Math.abs(E.dayDiff(t.d, at));
    TX.forEach(t => {
      if (t.amt <= 0 || t.d < lo || t.d >= hi || (t.demo && !demo) || isTr(t.cat)) return;
      if (ikey(t) === k && (!real || far(t) < far(real))) real = t;
    });
  }
  return {
    j,
    ym,
    from,
    to,
    at,
    L,
    // Heures commencées en cours de route : le total posé ne peut pas dire si la paie est juste
    part: Math.max(0, E.dayDiff(shiftFrom(), from)),
    min: L.reduce((x, s) => x + shiftMin(s), 0),
    v: L.reduce((x, s) => x + shiftCents(s), 0),
    real,
  };
}
/** Les jours pas encore planifiés comptent au rythme d'avant : une semaine posée n'est pas un mois. */
function payEst(p, usual = 0) {
  const last = p.L.reduce((x, s) => (s.d > x ? s.d : x), ''),
    from = last > mToday() ? last : mToday(),
    open = E.dayDiff(p.to, from),
    len = E.dayDiff(p.to, p.from) + 1;
  return (
    p.v +
    (usual ? Math.round((usual * ((open > 5 ? open : 0) + (p.part > 7 ? p.part : 0))) / len) : 0)
  );
}
/** La prochaine paie attendue, si des heures la disent. */
function payNext(j, usual = 0) {
  const today = mToday();
  for (let n = -2; n <= 1; n++) {
    const p = payOf(j, ymOf(n));
    if (p.real || E.dayDiff(today, p.at) > 10) continue;
    return p.L.length ? { ...p, est: payEst(p, usual) } : null;
  }
  return null;
}
/** Corrige les revenus réguliers avec les heures posées, plus sûres que la moyenne des paies. */
function workIncomes(out) {
  jobsOf().forEach(j => {
    const k = jobKey(j),
      s = k && out.find(x => x.k === k && x.step === 0 && x.next),
      p = s && payNext(j, s.exp);
    if (!p) return;
    s.usual = s.exp;
    s.exp = p.est;
    s.next = E.pYMD(p.at);
    s.dom = j.pd;
  });
  return out;
}
/** Mêmes heures dans la prévision jour par jour. Un employeur jamais vu au relevé y entre aussi. */
function workEvents(ev, ri, from, to) {
  const today = E.pYMD(mToday());
  jobsOf().forEach(j => {
    const k = jobKey(j),
      s = k && ri.find(x => x.k === k),
      own = new Set();
    for (let n = -2; n <= 3; n++) {
      const p = payOf(j, ymOf(n)),
        d = E.pYMD(p.at);
      if (!p.L.length || p.real || E.dayDiff(mToday(), p.at) > 10 || d < from || d >= to) continue;
      const v = payEst(p, s?.usual || 0),
        e = s && ev.find(x => x.name === s.name && Math.abs(E.dayDiff(ymd(x.d), p.at)) <= 12);
      if (e) {
        e.v = v;
        own.add(e);
      } else if (!s || s.vary) ev.push({ d: d < today ? today : d, v, name: j.n, cat: 'rev_job' });
    }
    // Les mois sans créneau reviennent à la paie habituelle, pas à celle du mois posé
    if (s?.usual)
      ev.forEach(e => {
        if (e.name === s.name && !own.has(e)) e.v = s.usual;
      });
  });
}
// Moins de 3 € ou de 2 % : un arrondi de fiche de paie, pas une erreur.
const payGap = p => {
  const d = p.real ? p.real.amt - p.v : 0;
  return p.L.length && p.part < 8 && Math.abs(d) > Math.max(300, p.v * 0.02) ? d : 0;
};
const payLate = p =>
  !!p.L.length && !p.real && E.dayDiff(mToday(), p.at) > 3 && (bankEnd() || '') > p.at;
/** Une heure change de prix : ce qui est déjà fait garde l'ancien. */
function rateSet(j, r, from) {
  shiftsOf().forEach(s => {
    if (s.r == null && s.d < from && jobBy(s.j) === j) s.r = j.r;
  });
  j.r = r;
  S.taux = r;
}
const shiftId = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
/** Pose des créneaux. Un doublon exact, ou un qui en recouvre un autre, est laissé de côté. */
function shiftAdd(L) {
  const j = jobsOf()[0],
    add = [];
  L.forEach(x => {
    if (
      x.b > x.a &&
      ![...shiftsOf(), ...add].some(
        s => shiftTime(s, s.a) < shiftTime(x, x.b) && shiftTime(x, x.a) < shiftTime(s, s.b),
      )
    )
      add.push({ id: shiftId(), j: x.j || j?.id, d: x.d, a: x.a, b: x.b, p: x.p || 0 });
  });
  S.shifts = [...shiftsOf(), ...add];
  _ba = null;
  return add;
}
const shiftDrop = ids => {
  S.shifts = shiftsOf().filter(s => !ids.includes(s.id));
  _ba = null;
};
/** Où sont passées les heures du mois : chaque famille en heures de travail. */
function hoursSpent() {
  const j = jobsOf()[0],
    s = stats(0),
    now = Date.now(),
    L = shiftsOf().filter(x => x.d >= s.as && x.d < s.bs && shiftTime(x, x.b) <= now),
    min = L.reduce((x, y) => x + shiftMin(y), 0);
  if (!j?.r || !min) return null;
  const v = L.reduce((x, y) => x + shiftCents(y), 0),
    per = v / min,
    rows = Object.entries(s.sp.m)
      .filter(([, c]) => c > 0)
      .map(([g, c]) => ({ g, c, h: c / per / 60 }))
      .sort((a, b) => b.c - a.c);
  return { min, rows, spent: rows.reduce((x, r) => x + r.h, 0) };
}

const DAYW = 'dimanche lundi mardi mercredi jeudi vendredi samedi'.split(' ');
/** « boulot samedi 14h-20h30 », « je bosse demain de 9h à 13h ». */
function readShift(n, now = new Date()) {
  const m = n.match(
    /^(?:boulot|taf|taff|travail|service|je (?:bosse|taffe|travaille)|j'ai (?:bosse|taffe|travaille))\b(.*?)\b(\d{1,2}) ?(?:h|:) ?(\d{2})? ?(?:-|–|a|jusqu'a|et) ?(\d{1,2}) ?(?:h|:)? ?(\d{2})?\s*$/,
  );
  if (!m) return null;
  const a = +m[2] * 60 + +(m[3] || 0);
  let b = +m[4] * 60 + +(m[5] || 0);
  if (+m[2] > 24 || +m[4] > 24 || +(m[3] || 0) > 59 || +(m[5] || 0) > 59) return null;
  if (b <= a) b += 1440;
  if (b - a > 16 * 60) return null;
  const said = m[1],
    past = /^j'ai\b/.test(n),
    w = DAYW.findIndex(x => said.includes(x)),
    dm = said.match(/\b(\d{1,2})(?:\/(\d{1,2}))?\b/);
  let d = E.pYMD(ymd(now));
  if (/\bavant[- ]hier\b/.test(said)) d = addD(d, -2);
  else if (/\bhier\b/.test(said)) d = addD(d, -1);
  else if (/\bapres[- ]demain\b/.test(said)) d = addD(d, 2);
  else if (/\bdemain\b/.test(said)) d = addD(d, 1);
  else if (w >= 0) {
    const gap = (w - d.getDay() + 7) % 7;
    d = addD(d, past ? gap - (gap ? 7 : 0) : gap);
  } else if (dm) {
    const x = new Date(d.getFullYear(), dm[2] ? +dm[2] - 1 : d.getMonth(), +dm[1]);
    if (x.getDate() !== +dm[1]) return null;
    d = x;
  }
  return { d: ymd(d), a, b, p: 0 };
}

// Le créneau en cours sur l'écran verrouillé : une barre qu'iOS fait avancer seul.
function workViews(s) {
  const white = '#ffffff',
    soft = '#ffffffb8',
    from = shiftTime(s, s.a),
    until = shiftTime(s, s.b),
    v = f0(shiftCents(s)),
    bar = { type: 'live', date: from, until, color: '#ffd479' },
    clock = size => ({
      type: 'date',
      date: from,
      style: 'timer',
      size,
      weight: 'heavy',
      design: 'rounded',
      color: white,
      lines: 1,
    });
  return {
    lock: w$(
      'column',
      { pad: [14, 16], gap: 10, fill: ['#14303f'], open: 'boulot' },
      w$(
        'row',
        {},
        w$(
          'column',
          { gap: 0 },
          wText('Au boulot', 13, { weight: 'semibold', color: soft }),
          clock(34),
        ),
        { type: 'space' },
        w$(
          'column',
          { gap: 0, align: 'right' },
          wText(v, 24, { weight: 'heavy', design: 'rounded', color: '#ffd479' }),
          wText(`à ${hAt(s.b)}`, 13, { color: soft }),
        ),
      ),
      bar,
    ),
    left: w$('column', { gap: 0, pad: [0, 6] }, wText('Au boulot', 12, { color: soft }), clock(22)),
    right: w$(
      'column',
      { gap: 0, pad: [0, 6], align: 'right' },
      wText(v, 20, { weight: 'heavy', design: 'rounded', color: '#ffd479' }),
      wText(`à ${hAt(s.b)}`, 12, { color: soft }),
    ),
    bottom: bar,
    start: { type: 'symbol', text: 'briefcase.fill', size: 13, color: '#ffd479' },
    end: wText(v, 14, { weight: 'bold', color: '#ffd479' }),
    dot: { type: 'symbol', text: 'briefcase.fill', size: 12, color: '#ffd479' },
  };
}
const workPlan = s =>
  s && { id: s.id, until: shiftTime(s, s.b), counters: {}, views: workViews(s) };
function payReminders() {
  return jobsOf().flatMap(j => {
    const p = payNext(j);
    if (!p) return [];
    const at = E.pYMD(p.at);
    at.setHours(9, 0, 0, 0);
    return [
      {
        id: `paie-${j.id}-${p.ym}`,
        title: `Paie de ${j.n} aujourd'hui`,
        text: `${f0(p.v)} attendus pour ${hDur(p.min)}`,
        at: at.getTime(),
        open: 'boulot',
      },
    ].filter(r => r.at > Date.now());
  });
}
