// Récap (année et mois). Une base commune : les données, les pages (textes, listes, chiffres)
// et le lecteur.
// Une édition par année : un moteur de fond, une police, des couleurs. Le fond reste toujours
// derrière les infos.
// Éditions : 2026 Billet, 2025 Lumière, 2024 Rubans, 2023 Affiche (fichiers edAA.js, qui
// remplissent EDS).
// Une année sans édition prend la plus récente. Moteur : {show, resize, point, stats, stop} et
// png(page).
let wrapT = null,
  wrapY = new Date().getFullYear(),
  WE = null;
const MN = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];
const WDAYS = {
  '01-01': "Jour de l'an",
  '02-14': 'Saint-Valentin',
  '05-01': 'Fête du travail',
  '05-08': '8 mai',
  '06-21': 'Fête de la musique',
  '07-14': 'Fête nationale',
  '08-15': '15 août',
  '10-31': 'Halloween',
  '11-01': 'Toussaint',
  '11-11': '11 novembre',
  '12-24': 'Réveillon de Noël',
  '12-25': 'Noël',
  '12-31': 'Réveillon du Nouvel An',
};
const wDayTag = d => {
  const k = d.slice(5, 10);
  if (WDAYS[k]) return WDAYS[k];
  const wd = E.pYMD(d).getDay();
  return [
    'un dimanche',
    'un lundi',
    'un mardi',
    'un mercredi',
    'un jeudi',
    'un vendredi',
    'un samedi',
  ][wd];
};
const wNb = s => String(s).replace(/\u202f/g, '\u00a0'),
  wE = v => wNb(f0(v)),
  wJour = d => `${+d.slice(8, 10) === 1 ? '1er' : +d.slice(8, 10)} ${MN[+d.slice(5, 7) - 1]}`;
const wPl = (n, m) => `${wNb(n.toLocaleString('fr-FR'))} ${m}${n > 1 ? 's' : ''}`;

// Données
// « Paiement KFC » → « KFC » : le mot de la banque n'apporte rien ici
const wName = n => {
  const r = String(n).replace(/^(paiements?|achats?|pr[ée]l[eè]vements?|carte|cb)\s+(?=\S)/i, '');
  return r.charAt(0).toUpperCase() + r.slice(1);
};
// Une boule par achat : montant à ta charge, jour, groupe, commerçant
function wDots(L) {
  const out = [];
  L.forEach(t => {
    if (t.amt >= 0 || isTr(t.cat)) return;
    const P = parts(t).filter(p => !isTr(p.c)),
      v = -P.reduce((a, p) => a + p.v, 0);
    if (v <= 0) return;
    const top = P.slice().sort((a, b) => a.v - b.v)[0];
    out.push({
      id: t.id,
      v,
      d: E.effDate(t),
      g: grp(top.c),
      k: mkey(t),
      name: wName(disp(t)),
      h: t.noTime ? null : +t.d.slice(11, 13),
    });
  });
  return out.sort((a, b) => a.d.localeCompare(b.d) || a.id.localeCompare(b.id));
}
function wData(L, from, to) {
  const dots = wDots(L),
    sp = spendBy(L),
    days = {},
    merch = {},
    months = Array(12).fill(0),
    ids = new Set(dots.map(x => x.id));
  dots.forEach(x => {
    days[x.d] = (days[x.d] || 0) + x.v;
    const m = merch[x.k] || (merch[x.k] = { k: x.k, n: 0, v: 0, name: x.name });
    m.n++;
    m.v += x.v;
    months[+x.d.slice(5, 7) - 1] += x.v;
  });
  const ds = L.map(t => E.effDate(t)).sort(),
    ns = nights(from, to),
    sb = subs()
      .filter(s => s.status === 'confirmé' || s.status === 'arrêté')
      .map(s => {
        const q = s.ids.filter(i => ids.has(i));
        return {
          name: wName(s.name),
          ids: q,
          v: dots.filter(x => q.includes(x.id)).reduce((a, x) => a + x.v, 0),
        };
      })
      .filter(s => s.v > 0)
      .sort((a, b) => b.v - a.v);
  // Heures : seulement les achats dont la banque ou toi avez donné l'heure ; ni abonnements ni
  // banque, prélevés tout seuls
  const hours = Array(24).fill(0),
    pass = dots.filter(x => x.g !== 'abo' && x.g !== 'banque'),
    timed = pass.filter(x => x.h != null);
  timed.forEach(x => hours[x.h]++);
  // Duo : les deux commerçants qui tombent le plus souvent le même jour
  const top = new Set(
      Object.values(merch)
        .sort((a, b) => b.n - a.n)
        .slice(0, 40)
        .map(m => m.k),
    ),
    pd = {},
    pc = {};
  pass.forEach(x => {
    if (top.has(x.k)) (pd[x.d] || (pd[x.d] = new Set())).add(x.k);
  });
  Object.values(pd).forEach(S => {
    const a = [...S].sort();
    for (let i = 0; i < a.length; i++)
      for (let j = i + 1; j < a.length; j++) {
        const k = a[i] + '\u0001' + a[j];
        pc[k] = (pc[k] || 0) + 1;
      }
  });
  const bp = Object.entries(pc).sort((a, b) => b[1] - a[1])[0],
    duo =
      bp && bp[1] >= 3
        ? { a: merch[bp[0].split('\u0001')[0]], b: merch[bp[0].split('\u0001')[1]], n: bp[1] }
        : null;
  // Plus longue suite de jours sans un achat, entre le premier et le dernier jour connus
  const dk = Object.keys(days).sort();
  let calm = null;
  for (let i = 1; i < dk.length; i++) {
    const n = E.dayDiff(dk[i], dk[i - 1]) - 1;
    if (n >= 2 && (!calm || n > calm.n)) {
      const p = k => {
        const d = E.pYMD(dk[i - 1]);
        d.setDate(d.getDate() + k);
        return E.ymd(d);
      };
      calm = { n, from: p(1), to: p(n) };
    }
  }
  // Semaine type : moyenne par lundi, mardi… sur la période couverte
  const wk = Array(7).fill(0),
    wn = Array(7).fill(0);
  if (dk.length) {
    for (const d = E.pYMD(dk[0]), z = E.pYMD(dk[dk.length - 1]); d <= z; d.setDate(d.getDate() + 1))
      wn[(d.getDay() + 6) % 7]++;
    Object.entries(days).forEach(([d, v]) => (wk[(E.pYMD(d).getDay() + 6) % 7] += v));
  }
  const week = wk.map((v, i) => (wn[i] ? v / wn[i] : 0));
  return {
    days,
    hours,
    timed: timed.length,
    passN: pass.length,
    duo,
    calm,
    week,
    n: dots.length,
    dots,
    tot: sp.tot,
    inc: income(L),
    refd: refunds(L),
    cats: Object.entries(sp.m)
      .filter(c => c[1] > 0)
      .sort((a, b) => b[1] - a[1]),
    topDay: Object.entries(days).sort((a, b) => b[1] - a[1])[0],
    topMs: Object.values(merch).sort((a, b) => b.v - a.v),
    months,
    ns,
    nightTot: ns.reduce((a, x) => a + x.tot, 0),
    subs: sb,
    subsY: sb.reduce((a, s) => a + s.v, 0),
    span: ds.length ? E.dayDiff(ds[ds.length - 1], ds[0]) + 1 : 1,
    from,
    to,
  };
}
function yearData(y) {
  const L = TX.filter(t => !t.demo && E.effDate(t).startsWith(String(y))),
    D = wData(L, y + '-01-01', y + 1 + '-01-01'),
    now = new Date(),
    fin = i => D.months[i] > 0 && !(y === now.getFullYear() && i >= now.getMonth());
  const act = D.months
    .map((v, i) => ({ v, i }))
    .filter(x => fin(x.i))
    .sort((a, b) => b.v - a.v);
  return Object.assign(D, {
    y,
    hi: act[0],
    lo: act.length > 1 ? act[act.length - 1] : null,
    vs: yearVs(y, L),
    hab: habits()
      .filter(h => h.svY >= 500)
      .reduce((a, h) => a + h.svY, 0),
    nb: 12,
  });
}
// Comparé à l'année d'avant sur les mêmes dates, seulement si elle est couverte dès le départ
function yearVs(y, L) {
  const ds = L.map(t => E.effDate(t)).sort(),
    P = TX.filter(t => !t.demo && E.effDate(t).startsWith(String(y - 1)));
  if (ds.length < 20 || P.length < 20) return null;
  const f = ds[0].slice(5),
    l = ds[ds.length - 1].slice(5),
    pf = P.map(t => E.effDate(t))
      .sort()[0]
      .slice(5);
  if (pf > f && E.dayDiff(y + '-' + pf, y + '-' + f) > 10) return null;
  const pv = spendBy(
      P.filter(t => {
        const d = E.effDate(t).slice(5);
        return d >= f && d <= l;
      }),
    ).tot,
    cv = spendBy(L).tot;
  if (pv <= 0) return null;
  const p = Math.round(((cv - pv) / pv) * 100);
  return Math.abs(p) <= 300 ? p : null;
}
function monthData(off) {
  const p = period(off),
    D = wData(inR(p.as, p.bs), p.as, p.bs);
  return Object.assign(D, {
    p,
    mon: periodName(p),
    yr: p.as.slice(0, 4),
    name: /\d/.test(periodName(p)) ? periodName(p) : periodName(p) + ' ' + p.as.slice(0, 4),
    prev: spendBy(inR(period(off - 1).as, period(off - 1).bs)).tot,
    hab: habits()
      .filter(h => h.svM >= 100)
      .reduce((a, h) => a + h.svM, 0),
  });
}
function wrapYears() {
  const c = {};
  TX.forEach(t => {
    if (t.demo || t.amt >= 0 || isTr(t.cat)) return;
    const y = +E.effDate(t).slice(0, 4);
    c[y] = (c[y] || 0) + 1;
  });
  return Object.keys(c)
    .map(Number)
    .filter(y => c[y] >= 10)
    .sort();
}

const wRnd = s => {
  let a = s >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const EDS = {},
  edFor = y => EDS[y] || EDS[Math.max(...Object.keys(EDS).map(Number))];
const clamp01 = x => (x < 0 ? 0 : x > 1 ? 1 : x),
  mixN = (a, b, t) => a + (b - a) * t,
  eOut = x => (x >= 1 ? 1 : 1 - Math.pow(1 - clamp01(x), 4)),
  eIO = x => {
    x = clamp01(x);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  };
const wRGB = h => {
  const n = parseInt(h.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};

// Pages
// t : bloc du haut, b : bloc du bas ; l'espace entre les deux appartient au dessin. v :
// données du dessin
const WJN = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'],
  wHr = h => `${h}\u00a0h`;
const wH = t => `<h2><span>${t}</span></h2>`,
  wN = (v, c = '') => `<div class="big ${c}" data-to="${v}"><span>${wE(v)}</span></div>`;
const wList = (L, o = {}) =>
  `<ol class="wl${o.nr ? ' nr' : ''}">${L.map((r, i) => `<li style="--i:${i}">${o.nr ? '' : `<i data-l="${esc(cap(String(r[0])).charAt(0))}">${i + 1}</i>`}<div><b>${esc(r[0])}</b>${r[1] ? `<small>${r[1]}</small>` : ''}</div><em>${r[2]}</em></li>`).join('')}</ol>`;
const wPeak = D => D.hours.indexOf(Math.max(...D.hours)),
  wHasH = D => D.timed >= 20 && D.timed >= D.passN * 0.5;
function wPages(D, plus) {
  const y = D.y,
    m0 = D.name ? cap(D.name) : null,
    C = D.cats.slice(0, 5),
    M = D.topMs.slice(0, 5),
    P = [],
    add = (id, t, b, v = {}) => P.push({ id, t, b, v });
  const rate = Math.round(D.tot / Math.max(1, D.span));
  add('open', null, null);
  add(
    'total',
    `<p class="wk">Tu as dépensé</p>${wN(D.tot)}`,
    `<p>Ça fait <b>${wE(rate)} par jour</b>${D.inc ? `, et <b>${wE(D.inc)}</b> sont rentrés` : ''}.${D.vs ? ` ${D.vs > 0 ? '+' : '−'}${Math.abs(D.vs)} % par rapport à ${y - 1}, aux mêmes dates.` : D.dv != null ? ` ${D.dv > 0 ? '+' : '−'}${Math.abs(D.dv)} % par rapport à la période d'avant.` : ''}</p>`,
    { day: D.days },
  );
  if (C.length)
    add(
      'cats',
      wH(`${pct(C[0][1], D.tot)} % part en ${esc(GROUPS[C[0][0]][0].toLowerCase())}`),
      wList(C.map(c => [GROUPS[c[0]][0], `${pct(c[1], D.tot)} %`, wE(c[1])])),
      { L: C.map(c => c[1]), n: C.map(c => GROUPS[c[0]][0]) },
    );
  if (plus.quiz && M.length > 2) {
    const r = wRnd(D.n * 7 + 3),
      A = M.slice(0, 3)
        .map((m, i) => [r(), i, m.name])
        .sort((a, b) => a[0] - b[0]);
    add(
      'devine',
      wH("Où as-tu laissé le plus d'argent ?"),
      `<div class="wq">${A.map(a => `<button data-wq="${a[1]}">${esc(a[2])}</button>`).join('')}</div>`,
    );
  }
  if (M.length)
    add(
      'qg',
      wH(`${esc(M[0].name)}, encore toi`),
      wList(M.map(m => [m.name, wPl(m.n, 'passage'), wE(m.v)])),
      { L: M.map(m => m.v), N: M.map(m => m.n), n: M.map(m => m.name) },
    );
  if (D.hi && D.lo)
    add(
      'mois',
      wH(`${cap(MN[D.hi.i])} t'a coûté ${wE(D.hi.v)}`),
      `<div class="wm12">${MN.map((m, i) => `<i${i === D.hi.i ? ' class="on"' : ''}>${m[0].toUpperCase()}</i>`).join('')}</div><p>Le plus calme : <b>${MN[D.lo.i]}</b>, ${wE(D.lo.v)}.</p>`,
      { S: D.months },
    );
  if (plus.duo && D.duo)
    add(
      'duo',
      wH(`${esc(D.duo.a.name)} et ${esc(D.duo.b.name)}, le même jour`),
      `${`<div class="big sm"><span>${D.duo.n} fois</span></div>`}<p>C'est ton duo de l'année.</p>`,
      { N: [D.duo.a.n, D.duo.b.n, D.duo.n], n: [D.duo.a.name, D.duo.b.name] },
    );
  if (plus.sem && Math.max(...D.week) > 0) {
    const h = D.week.indexOf(Math.max(...D.week)),
      l = D.week.indexOf(Math.min(...D.week));
    add(
      'semaine',
      wH(`Tu craques le ${WJN[h]}`),
      `<div class="wm12 w7">${WJN.map((m, i) => `<i${i === h ? ' class="on"' : ''}>${m.slice(0, 3)}</i>`).join('')}</div><p><b>${wE(D.week[h])}</b> en moyenne, contre ${wE(D.week[l])} le ${WJN[l]}.</p>`,
      { S: D.week },
    );
  }
  if (plus.heure && wHasH(D)) {
    const h = wPeak(D);
    add(
      'heure',
      wH(`${wHr(h)}, ton heure de pointe`),
      `<p><b>${pct(D.hours[h], D.timed)} %</b> de tes achats tombent entre ${wHr(h)} et ${wHr((h + 1) % 24)}.</p>`,
      { S: D.hours, h },
    );
  }
  if (D.topDay) {
    const d = D.topDay[0],
      L = D.dots.filter(x => x.d === d).sort((a, b) => b.v - a.v);
    add(
      'jour',
      wH(`${wE(D.topDay[1])} en un seul jour`),
      `<p class="wk">${cap(wDayTag(d).replace(/^un /, ''))} ${wJour(d)}</p>${wList(
        L.slice(0, 4).map(x => [x.name, '', wE(x.v)]),
        { nr: 1 },
      )}${L.length > 4 ? `<p class="wsm">et ${wPl(L.length - 4, 'autre')} achat${L.length > 5 ? 's' : ''}</p>` : ''}`,
      { n: L.length, d: +d.slice(8, 10), L: L.map(x => x.v) },
    );
  }
  if (plus.calme && D.calm)
    add(
      'calme',
      wH(`${wPl(D.calm.n, 'jour')} sans rien dépenser`),
      `<p>D'affilée, du <b>${wJour(D.calm.from)}</b> au <b>${wJour(D.calm.to)}</b>. Ton record de l'année.</p>`,
      { n: D.calm.n },
    );
  if (D.ns.length) {
    const ids = new Set(D.ns.flatMap(n => n.ids)),
      o = {};
    D.dots.forEach(x => {
      if (ids.has(x.id)) {
        const q = o[x.k] || (o[x.k] = { n: 0, v: 0, name: x.name });
        q.n++;
        q.v += x.v;
      }
    });
    const L = Object.values(o)
      .sort((a, b) => b.v - a.v)
      .slice(0, 3);
    add(
      'nuits',
      wH(`${wPl(D.ns.length, 'soirée')}, ${wE(D.nightTot)}`),
      `<p class="wk">${wE(Math.round(D.nightTot / D.ns.length))} la soirée en moyenne</p>${wList(
        L.map(x => [x.name, '', wE(x.v)]),
        { nr: 1 },
      )}`,
      { n: D.ns.length },
    );
  }
  if (D.subs.length)
    add(
      'abos',
      wH(`${wE(D.subsY)} d'abonnements`),
      wList(
        D.subs.slice(0, 5).map(s => [s.name, wPl(s.ids.length, 'paiement'), wE(s.v)]),
        { nr: 1 },
      ),
      { L: D.subs.slice(0, 5).map(s => s.v), N: D.subs.slice(0, 5).map(s => s.ids.length) },
    );
  const sol = D.inc - D.tot;
  add('fin', null, null);
  const F = P[P.length - 1];
  F.last = 1;
  F.rows = [
    D.topMs[0] && ['QG', D.topMs[0].name],
    D.hi && y && ['Mois le plus cher', cap(MN[D.hi.i])],
    D.topDay && ['Jour le plus cher', wJour(D.topDay[0])],
    D.cats[0] && ['Top catégorie', GROUPS[D.cats[0][0]][0]],
    D.ns.length && ['Soirées', String(D.ns.length)],
    ['Solde', (sol >= 0 ? '+' : '−') + wE(Math.abs(sol)), 1],
  ];
  P.D = D;
  P.name = m0 || String(y);
  return P;
}
const wPick = (F, n = 4) => F.rows.filter(r => r && (!F.hide || !r[2])).slice(0, n);
const wFacts = (F, n) =>
  `<dl class="wf">${wPick(F, n)
    .map(r => `<div><dt>${esc(r[0])}</dt><dd>${esc(wNb(r[1]))}</dd></div>`)
    .join('')}</dl>`;
// Barre du dernier écran
const wAct = lab =>
  `<div class="wact"><button class="pri" data-wsv>${lab}</button><button data-whd aria-pressed="false" aria-label="Masquer les montants"><svg class="i"><use href="#i-eye"/></svg></button><button data-wre aria-label="Revoir"><svg class="i" viewBox="0 0 24 24"><path d="M3.5 12a8.5 8.5 0 1 0 2.8-6.3L3.5 8.2M3.5 3.5v4.7h4.7"/></svg></button></div>`;

// L'année en grand : seule pour l'année, sous le mois pour un mois
const wLines = P =>
    P.D.y ? [String(P.D.y)] : P.D.name === P.D.mon ? [cap(P.D.name)] : [cap(P.D.mon), P.D.yr],
  wTitle = (P, f) =>
    wLines(P)
      .map(t => `<div class="big wyr" data-f="${f}"><span>${esc(t)}</span></div>`)
      .join('');
const wEndTxt = (F, P) =>
  `<div class="big wendn"><span>${F.hide ? wPl(P.D.n, 'achat') : wE(P.D.tot)}</span></div><p class="wendy">${P.D.y ? "dépensés sur l'année" : 'dépensés sur le mois'}</p>${wFacts(F)}`;
const wEndHide = (F, se, P) => {
  se.querySelector('.wendn>span').textContent = F.hide ? wPl(P.D.n, 'achat') : wE(P.D.tot);
  se.querySelector('.wendy').textContent =
    (F.hide ? '' : 'dépensés ') + (P.D.y ? "sur l'année" : 'sur le mois');
  se.querySelector('.wf').outerHTML = wFacts(F);
};
// Textes de l'image 1080 × 1920
function wPosterText(c, F, P, ink, ff, fb = ff) {
  c.fillStyle = ink;
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  const t = F.hide ? wPl(P.D.n, 'achat') : wE(P.D.tot);
  let z = 200;
  if ('letterSpacing' in c) c.letterSpacing = '-8px';
  do {
    c.font = ff(z);
    z -= 4;
  } while (c.measureText(t).width > 920 && z > 60);
  c.fillText(t, 80, 1390);
  if ('letterSpacing' in c) c.letterSpacing = '-1px';
  c.font = fb(46, 600);
  c.fillText((F.hide ? '' : 'dépensés ') + (P.D.y ? "sur l'année" : 'sur le mois'), 84, 1462);
  if ('letterSpacing' in c) c.letterSpacing = '-8px';
  wLines(P).forEach((l, i) => {
    let q = 230;
    do {
      c.font = ff(q);
      q -= 4;
    } while (c.measureText(l).width > 920 && q > 60);
    c.fillText(l, 72, 290 + i * 200);
  });
  if ('letterSpacing' in c) c.letterSpacing = '-1px';
  wPick(F).forEach(([k, v], i) => {
    const x = 84 + (i % 2) * 470,
      y = 1590 + (i >> 1) * 150;
    c.globalAlpha = 0.78;
    c.font = fb(34, 540);
    c.fillText(k, x, y);
    c.globalAlpha = 1;
    let q = wNb(v);
    c.font = fb(52, 740);
    while (c.measureText(q).width > 440 && q.length > 4) q = q.slice(0, -2).trim() + '…';
    c.fillText(q, x, y + 60);
  });
}

// Mise au format
// Les gros chiffres remplissent la largeur, les titres se règlent sur la hauteur disponible
function wFitAll(sec, ED) {
  const st = sec.closest('.wstage'),
    W = st.clientWidth,
    H = st.clientHeight,
    u = Math.min(W, H * 0.54);
  sec.style.setProperty('--u', u / 100 + 'px');
  sec.querySelectorAll('.big>span').forEach(e => {
    const p = e.parentNode,
      keep = e.textContent,
      to = p.dataset.to;
    /* Le compteur passe par des chiffres plus larges que ceux d'arrivée : on mesure le pire */ if (
      to != null
    )
      e.textContent = wE(+to).replace(/\d/g, (d, i) => (i ? '0' : d));
    const mx = u * +(p.dataset.f || (p.classList.contains('sm') ? 0.17 : ED.big || 0.22));
    e.style.fontSize = '100px';
    const w = e.offsetWidth,
      s = Math.min(mx, (100 * p.clientWidth) / w);
    e.style.fontSize = s.toFixed(1) + 'px';
    e.textContent = keep;
  });
}
const wZone = (sec, W, H) => {
  const a = sec.querySelector('.pt'),
    b = sec.querySelector('.pb'),
    u = Math.min(W, H * 0.54);
  return [
    a && a.offsetHeight ? a.offsetTop + a.offsetHeight + u * 0.05 : +sec.dataset.t,
    b && b.offsetHeight ? b.offsetTop - u * 0.05 : H,
  ];
};
function wCount(sec, red, ms = 1500, d = 260) {
  const p = sec.querySelector('.big[data-to]');
  if (!p) return () => 1;
  const e = p.firstElementChild,
    to = +p.dataset.to;
  let last = '',
    done = false;
  return el => {
    if (done) return;
    const f = red ? 1 : eOut((el - d) / ms),
      t = wE(f >= 0.9999 ? to : Math.round((to * f) / 100) * 100);
    if (t !== last) e.textContent = last = t;
    if (f >= 0.9999) done = true;
  };
}
// Boucle d'un canevas : taille, densité, page cachée, arrêt net ; baisse la densité si
// l'appareil peine
// Un seul contexte WebGL par édition, gardé d'une ouverture à l'autre : Safari limite leur
// nombre et ne rend pas ceux qu'on ferme
const wGLS = {};
function wKeep(cv, id, mk) {
  const K = wGLS[id];
  if (K && !K.gl.isContextLost()) {
    if (K.cv !== cv) {
      K.cv.className = cv.className;
      cv.replaceWith(K.cv);
    }
    return K;
  }
  const G = mk(cv);
  if (G) {
    G.cv = cv;
    G.rest = () => {
      cv.width = cv.height = 1;
    };
    wGLS[id] = G;
  }
  return G;
}
function wLoop(cv, draw, mx = 2) {
  let ac = 0,
    an = 0,
    lt = 0;
  const o = { W: 0, H: 0, k: 1, alive: true, raf: 0 };
  o.size = () => {
    const w = cv.clientWidth,
      h = cv.clientHeight,
      k = Math.min(mx, devicePixelRatio || 1),
      W = Math.round(w * k),
      H = Math.round(h * k);
    if (cv.width !== W || cv.height !== H) {
      cv.width = W;
      cv.height = H;
    }
    const ch = w !== o.W || h !== o.H;
    o.W = w;
    o.H = h;
    o.k = k;
    return ch;
  };
  o.f = n => {
    o.raf = 0;
    if (!o.alive) return;
    if (!cv.isConnected) {
      o.alive = false;
      return;
    }
    if (!document.hidden) {
      draw(n);
      const d = lt ? n - lt : 16;
      lt = n;
      if (d < 200) {
        ac += d;
        if (++an === 50) {
          if (ac / 50 > 24 && mx > 1.3) {
            mx -= 0.4;
            o.size();
          }
          an = 0;
          ac = 0;
        }
      }
    }
    if (o.alive) o.raf = requestAnimationFrame(o.f);
  };
  o.go = () => {
    if (!o.raf && o.alive) o.raf = requestAnimationFrame(o.f);
  };
  o.stop = () => {
    o.alive = false;
    cancelAnimationFrame(o.raf);
  };
  return o;
}

// Lecteur : toucher à droite ou à gauche, glisser, maintenir (pause), flèches et espace
async function storiesOpen(P, ED, top) {
  clearTimeout(wrapT);
  WE?.stop();
  WE = null;
  document.body.style.overflow = 'hidden';
  const D = P.D;
  let el = $('wrap');
  if (!el) {
    el = document.createElement('div');
    el.id = 'wrap';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Récap');
    document.body.appendChild(el);
  }
  // La police d'abord : les mots de l'affiche se mesurent avec
  const my = (el._run = (el._run || 0) + 1);
  el.hidden = true;
  await Promise.race([
    Promise.all((ED.fonts || []).map(f => document.fonts?.load(f))),
    new Promise(r => setTimeout(r, 1500)),
  ]).catch(() => {});
  if (el._run !== my) return;
  P.forEach((s, i) => {
    s.p = ED.pal(s, i);
    s.i = i;
    ED.page?.(s, P);
  });
  const red = RM(),
    DUR = 7000,
    ico = (n, l, id, c = '') =>
      `<button class="ib ${c}" id="${id}" aria-label="${l}"><svg class="i"><use href="#i-${n}"/></svg></button>`;
  el.className = ED.cls;
  el.innerHTML = `<button class="wside l" aria-label="Précédent"><svg><use href="#i-l"/></svg></button><div class="wstage"><canvas class="wcv" aria-hidden="true"></canvas><div class="wbars" aria-hidden="true">${P.map(() => '<i><b></b></i>').join('')}</div><div class="wtop">${top}<span>${ico('pause', 'Pause', 'wrP', 'wpz')}${ico('x', 'Fermer', 'wrX')}</span></div>${P.map(s => `<section class="ws s-${s.id}" aria-hidden="true">${s.m || ''}<div class="pt">${s.t || ''}</div><div class="pb">${s.b || ''}</div></section>`).join('')}<button class="wnav l" aria-label="Précédent"></button><button class="wnav r" aria-label="Suivant"></button></div><button class="wside r" aria-label="Suivant"><svg><use href="#i-r"/></svg></button>`;
  el.hidden = false;
  document.body.style.overflow = 'hidden';
  const stage = el.querySelector('.wstage'),
    secs = [...el.querySelectorAll('.ws')],
    q = s => el.querySelector(s);
  stage.style.background = P[0].p.bg;
  stage.style.setProperty('--ink', P[0].p.ink);
  $('wrX').onclick = wrapClose;
  const eng = (WE = ED.eng(el, q('.wcv'), P, red)),
    pz = $('wrP');
  let I = -1,
    t0 = 0,
    left = 0,
    paused = false,
    held = false;
  const arm = ms => {
    clearTimeout(wrapT);
    left = ms;
    t0 = performance.now();
    if (ms > 0 && !paused) wrapT = setTimeout(() => (document.hidden ? arm(1500) : go(I + 1)), ms);
  };
  const pause = on => {
    if (on === paused) return;
    paused = on;
    el.classList.toggle('paused', on);
    pz.innerHTML = `<svg class="i"><use href="#i-${on ? 'play' : 'pause'}"/></svg>`;
    pz.setAttribute('aria-label', on ? 'Lecture' : 'Pause');
    if (on) {
      clearTimeout(wrapT);
      left = Math.max(0, left - (performance.now() - t0));
    } else if (left > 0) arm(left);
  };
  const go = i => {
    if (el.hidden || WE !== eng) return;
    if (i < 0) i = 0;
    if (i >= P.length) {
      wrapClose();
      return;
    }
    const s = P[i],
      n = secs[i],
      prev = I,
      dir = i < prev ? -1 : 1;
    I = i;
    [stage, n].forEach(x => {
      x.style.setProperty('--ink', s.p.ink);
      x.style.setProperty('--bg', s.p.bg);
    });
    const qz = n.querySelector('.wq');
    if (qz?.dataset.ok) {
      delete qz.dataset.ok;
      qz.querySelectorAll('button').forEach(b => (b.className = ''));
    }
    secs.forEach((x, j) => {
      x.classList.toggle('out', j === prev && j !== i);
      if (j !== i) x.classList.remove('on');
      x.setAttribute('aria-hidden', j !== i);
    });
    n.classList.remove('on', 'out');
    n.dataset.t = q('.wtop').offsetTop + q('.wtop').offsetHeight + stage.clientWidth * 0.04;
    wFitAll(n, ED);
    void n.offsetWidth;
    n.classList.add('on');
    eng.show(i, dir, n);
    const dur = s.last ? 0 : s.id === 'devine' ? 14000 : DUR;
    el.querySelectorAll('.wbars i').forEach((b, j) => {
      b.className = j < i || (j === i && !dur) ? 'done' : '';
      b.style.setProperty('--dur', dur + 'ms');
    });
    if (dur) {
      const b = el.querySelectorAll('.wbars i')[i];
      void b.offsetWidth;
      b.className = 'on';
    }
    q('.wside.l').disabled = i === 0;
    q('.wside.r').disabled = !!s.last;
    const ae = document.activeElement;
    if (!ae || !el.contains(ae) || ae.closest('.ws')) el.focus({ preventScroll: true });
    if (paused) pause(false);
    arm(dur);
  };
  const nxt = () => {
      if (!P[I].last) go(I + 1);
    },
    prv = () => go(I - 1);
  el.querySelectorAll('.wnav.l,.wside.l').forEach(b => (b.onclick = () => held || prv()));
  el.querySelectorAll('.wnav.r,.wside.r').forEach(b => (b.onclick = () => held || nxt()));
  pz.onclick = () => pause(!paused);
  el.onclick = e => {
    const h = s => e.target.closest(s),
      g = h('[data-wq]');
    if (g) {
      const box = g.parentNode;
      if (box.dataset.ok) return;
      box.dataset.ok = 1;
      box
        .querySelectorAll('button')
        .forEach(b => b.classList.add(b.dataset.wq === '0' ? 'ok' : b === g ? 'ko' : 'no'));
      const at = I;
      arm(0);
      setTimeout(() => {
        if (I === at && WE === eng) nxt();
      }, 1300);
    } else if (h('[data-wre]')) wAgain(el, ED, D, () => go(0));
    else if (h('[data-wsv]')) wSave(ED, P, h('[data-wsv]'));
    else if (h('[data-whd]')) {
      const s = P[I],
        b = h('[data-whd]');
      s.hide = !s.hide;
      b.setAttribute('aria-pressed', s.hide);
      b.setAttribute('aria-label', s.hide ? 'Afficher les montants' : 'Masquer les montants');
      b.innerHTML = `<svg class="i"><use href="#i-${s.hide ? 'eyeoff' : 'eye'}"/></svg>`;
      ED.hide?.(s, secs[I], P);
    }
  };
  el.onkeydown = e => {
    if (e.key === 'Escape') wrapClose();
    else if (e.key === 'ArrowRight') {
      e.preventDefault();
      nxt();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      prv();
    } else if (e.key === ' ' && !e.target.closest('button,select')) {
      e.preventDefault();
      pause(!paused);
    }
  };
  el.tabIndex = -1;
  el.focus();
  let px = null,
    py = 0,
    ht = null,
    td0 = 0,
    mv = false;
  const fine = matchMedia('(hover:hover) and (pointer:fine)').matches,
    no = '.wtop,.wact,.wside,.wq,.wag',
    pt = e => {
      if (!e || red) return eng.point?.(null);
      const r = stage.getBoundingClientRect();
      const z = r.width / stage.clientWidth;
      eng.point?.({ x: (e.clientX - r.left) / z, y: (e.clientY - r.top) / z });
    };
  el.onpointerdown = e => {
    if (e.target.closest(no)) return;
    px = e.clientX;
    py = e.clientY;
    td0 = e.timeStamp;
    mv = false;
    held = false;
    clearTimeout(ht);
    ht = setTimeout(() => {
      held = true;
      pause(true);
      pt(e);
    }, 220);
  };
  el.onpointermove = e => {
    /* Le doigt part : c'est un glissé, même lent, pas un appui long */ if (
      px != null &&
      !held &&
      Math.hypot(e.clientX - px, e.clientY - py) > 12
    )
      clearTimeout(ht);
    /* Téléphone qui rame : l'appui long est parti trop tôt, on le reprend */ if (
      px != null &&
      held &&
      !mv
    ) {
      mv = true;
      if (e.timeStamp - td0 < 400 && Math.hypot(e.clientX - px, e.clientY - py) > 6) {
        held = false;
        pause(false);
        eng.point?.(null);
      }
    }
    if (held && px != null) pt(e);
    else if (fine && e.pointerType === 'mouse')
      pt(e.target.closest('.wstage') && !e.target.closest(no) ? e : null);
  };
  el.onpointerup = el.onpointercancel = e => {
    clearTimeout(ht);
    pt(null);
    if (px == null) return;
    const dx = e.clientX - px,
      dy = e.clientY - py,
      was = held;
    px = null;
    if (!was) {
      if (dy > 110 && Math.abs(dy) > Math.abs(dx) * 1.5) {
        wrapClose();
        return;
      }
      if (Math.abs(dx) > 50) {
        held = true;
        dx < 0 ? nxt() : prv();
      }
    }
    if (held) {
      pause(false);
      setTimeout(() => (held = false), 0);
    }
  };
  el._rs && removeEventListener('resize', el._rs);
  const zoom = () => el.style.setProperty('--z', ((innerHeight * 0.96) / 780).toFixed(4));
  zoom();
  el._rs = () => {
    zoom();
    if (WE === eng && I >= 0) {
      wFitAll(secs[I], ED);
      eng.resize(secs[I]);
    }
  };
  addEventListener('resize', el._rs);
  $('wrY')?.addEventListener('change', e => wrapOpen(+e.target.value));
  el._go = go;
  go(0);
}
function wrapClose() {
  clearTimeout(wrapT);
  WE?.stop();
  WE = null;
  const el = $('wrap');
  if (el) {
    el._run = (el._run || 0) + 1;
    if (el._rs) removeEventListener('resize', el._rs);
    el.hidden = true;
    el.innerHTML = '';
  }
  document.body.style.overflow = '';
}

const wBlob = cv =>
  new Promise((r, j) => cv.toBlob(b => (b ? r(b) : j(new Error('image'))), 'image/png'));
/** Partage une image, ou l'enregistre là où le partage n'existe pas. */
async function imgSave(make, name, b) {
  if (b.disabled) return;
  const t = b.textContent;
  b.disabled = true;
  b.textContent = 'Création…';
  let ok = false,
    why = '';
  try {
    const blob = await wBlob(await make());
    if (downloads) {
      try {
        await downloads.save({ filename: name, data: blob });
        ok = true;
      } catch (e) {
        why = e?.code || e?.name || 'x';
      }
    }
    if (!ok && !downloads) {
      const f = new File([blob], name, { type: 'image/png' });
      if (navigator.canShare?.({ files: [f] })) {
        try {
          await navigator.share({ files: [f] });
          ok = true;
        } catch (e) {
          why = e?.name || 'x';
        }
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4e3);
        ok = true;
      }
    }
  } catch (e) {
    why = 'x';
  }
  if (!b.isConnected) return;
  b.textContent = ok
    ? 'Enregistré'
    : /abort|declin|cancel|denied/i.test(why)
      ? t
      : 'Impossible ici, fais une capture';
  setTimeout(() => {
    if (b.isConnected) {
      b.disabled = false;
      b.textContent = t;
    }
  }, 2200);
}
const wSave = (ED, P, b) => imgSave(() => ED.png(P[P.length - 1], P), `mon-recap-${P.file}.png`, b);
// La même année dans l'édition de son choix
function wAgain(el, ED, D, again) {
  const L = Object.values(EDS).sort((a, b) => b.y - a.y);
  if (D.y == null || L.length < 2) {
    again();
    return;
  }
  const st = el.querySelector('.wstage');
  st.querySelector('.wag')?.remove();
  const b = document.createElement('div');
  b.className = 'wag';
  b.innerHTML = `<button class="wagb" aria-label="Fermer"></button><div class="wags" role="group" aria-label="Revoir"><b>Revoir ${D.y}</b><div>${L.map(e => `<button class="wc${e.y}" data-ed="${e.y}"${e === ED ? ' aria-current="true"' : ''}><i aria-hidden="true"></i><span><b>${e.name}</b><small>édition ${e.y}</small></span></button>`).join('')}</div></div>`;
  b.onclick = e => {
    e.stopPropagation();
    const k = e.target.closest('[data-ed]');
    if (k) {
      const y = +k.dataset.ed;
      b.remove();
      EDS[y] === ED ? again() : wrapOpen(D.y, y);
    } else if (e.target.closest('.wagb')) {
      b.classList.add('x');
      setTimeout(() => b.remove(), 220);
    }
  };
  b.onpointerdown = e => e.stopPropagation();
  st.append(b);
  b.querySelector('[data-ed]').focus({ preventScroll: true });
}

// Les deux récaps
function wrapOpen(y, ed) {
  const years = wrapYears();
  if (!years.length) {
    toast('Pas encore assez de dépenses');
    return;
  }
  wrapY = y || wrapY;
  if (!years.includes(wrapY)) wrapY = years[years.length - 1];
  const D = yearData(wrapY),
    ED = EDS[ed] || edFor(wrapY),
    P = wPages(D, ED.plus);
  P.file = String(wrapY);
  storiesOpen(
    P,
    ED,
    years.length > 1
      ? `<select id="wrY" aria-label="Année">${years.map(x => `<option ${x === wrapY ? 'selected' : ''}>${x}</option>`).join('')}</select>`
      : `<b>${wrapY}</b>`,
  );
}
function monthOpen(off = -1) {
  const D = monthData(off);
  if (!D.n) {
    toast('Rien sur cette période');
    return;
  }
  const dv = D.prev ? Math.round(((D.tot - D.prev) / D.prev) * 100) : null;
  D.dv = dv && Math.abs(dv) <= 300 ? dv : null;
  const P = wPages(D, {});
  P.file = D.p.as.slice(0, 7);
  storiesOpen(P, edFor(+D.p.as.slice(0, 4)), `<b>${esc(cap(D.name))}</b>`);
}
