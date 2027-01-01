// Cartes à partager : de vrais chiffres, dessinés au format story. L'image se voit en entier avant
// de partir, et les montants comme les noms se cachent d'un geste.
const CD_W = 1080,
  CD_H = 1920,
  // Les apps de stories posent leurs boutons au-dessus et au-dessous
  CD_TOP = 250,
  CD_BOT = 1600;
/** Safari ignore la largeur d'une police variable dans un canvas : on la fixe sous un autre nom. */
function fontAt(name, from, stretch) {
  for (const sheet of document.styleSheets) {
    let R = [];
    try {
      R = sheet.cssRules;
    } catch {
      // Feuille d'un autre site : illisible, et la police n'y est pas
    }
    for (const r of R)
      if (r.type === 5 && r.style.getPropertyValue('font-family').replace(/["']/g, '') === from)
        return document.fonts.add(
          new FontFace(name, r.style.getPropertyValue('src'), {
            weight: r.style.getPropertyValue('font-weight'),
            stretch,
          }),
        );
  }
}
fontAt('Archivo C', 'Archivo W', '62%');
fontAt('Mona X', 'Mona W', '112.5%');
const CD_F = {
  big: s => `850 ${s}px "Archivo C",Impact,system-ui,sans-serif`,
  wide: s => `850 ${s}px "Archivo W",system-ui,sans-serif`,
  ui: s => `600 ${s}px Inter,system-ui,sans-serif`,
  bold: s => `800 ${s}px Inter,system-ui,sans-serif`,
  serif: s => `700 ${s}px Georgia,"Times New Roman",serif`,
  text: s => `400 ${s}px Georgia,"Times New Roman",serif`,
  ital: s => `italic 400 ${s}px Georgia,"Times New Roman",serif`,
  hand: s => `italic 600 ${s}px "Snell Roundhand","Bradley Hand",Georgia,serif`,
  mono: s => `700 ${s}px Menlo,ui-monospace,"DejaVu Sans Mono",monospace`,
  monl: s => `400 ${s}px Menlo,ui-monospace,"DejaVu Sans Mono",monospace`,
};
// [fond, encre, second ton]
const CD_PAL = [
  ['#2436ff', '#ffffff', '#c8ff3d'],
  ['#ff4f1f', '#190a05', '#fff6ec'],
  ['#ffd91a', '#1a1400', '#c81e00'],
  ['#0d5b3c', '#f4ffe9', '#ffc2e2'],
  ['#ff9ed0', '#3b0219', '#9c0038'],
  ['#cdb8ff', '#1d0b4b', '#5b1fd6'],
  ['#7a1036', '#fff0e2', '#ffc83d'],
  ['#d9ff43', '#111111', '#4a2bff'],
];
// Un texte entre ces deux marques se dessine en barre noire
const CD_A = '\uE000',
  CD_B = '\uE001',
  cdBare = t => t.replace(/[\uE000\uE001]/g, '');
const cdGlue = t => glue(String(t));
// Ce que l'image raconte, pour VoiceOver
let cdSaid = [];
/** Écrit un texte dans une boîte, en réduisant la taille jusqu'à ce qu'il tienne. */
function cdText(c, text, x, y, o) {
  const words = cdGlue(o.up ? String(text).toUpperCase() : text)
      .split(' ')
      .filter(Boolean),
    lh = o.lh || 1.2;
  let s = o.size,
    L = [],
    W = o.w;
  const wrap = () => {
    c.font = o.font(s);
    const sp = c.measureText(' ').width;
    let l = [],
      lw = 0,
      over = false;
    L = [];
    for (const w of words) {
      const ww = c.measureText(cdBare(w)).width;
      if (ww > o.w) over = true;
      if (l.length && lw + sp + ww > W) {
        L.push([l, lw]);
        l = [];
        lw = 0;
      }
      lw += (l.length ? sp : 0) + ww;
      l.push([w, ww]);
    }
    if (l.length) L.push([l, lw]);
    return over || L.length > (o.n || 99) || L.length * s * lh > (o.h || 1e9);
  };
  while (wrap() && s > (o.min || 22)) s = Math.max(o.min || 22, s * 0.96);
  // Des lignes de longueur voisine, plutôt qu'un mot seul à la fin
  if (o.even && L.length > 1) {
    const n = L.length;
    let best = W;
    while (W > o.w * 0.55) {
      W -= o.w * 0.02;
      if (wrap() || L.length !== n) break;
      best = W;
    }
    W = best;
    wrap();
  }
  if (o.n) L = L.slice(0, o.n);
  const H = L.length * s * lh;
  const R = { h: H, s, n: L.length, w: Math.max(0, ...L.map(l => l[1])) };
  if (o.dry) return R;
  cdSaid.push(String(text).replace(/\uE000[^\uE001]*\uE001/g, 'caché'));
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  const sp = c.measureText(' ').width;
  L.forEach(([l, lw], i) => {
    let px = o.align === 'center' ? x + (o.w - lw) / 2 : o.align === 'right' ? x + o.w - lw : x;
    const by = y + i * s * lh + (s * (lh - 1)) / 2 + s * 0.86;
    l.forEach(([w, ww]) => {
      let qx = px;
      for (const part of w.split(/(\uE000[^\uE001]*\uE001)/)) {
        const t = cdBare(part),
          pw = c.measureText(t).width;
        c.fillStyle = o.fill;
        if (part[0] === CD_A) {
          c.beginPath();
          c.roundRect(qx, by - s * 0.76, pw, s * 0.84, s * 0.12);
          c.fill();
        } else if (t) c.fillText(t, qx, by);
        qx += pw;
      }
      px += ww + sp;
    });
  });
  return R;
}
const cdBox = (c, x, y, w, h, r, fill) => {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
};
const cdLine = (c, x1, y1, x2, y2, col, w = 3, dash = []) => {
  c.beginPath();
  c.setLineDash(dash);
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.strokeStyle = col;
  c.lineWidth = w;
  c.stroke();
  c.setLineDash([]);
};
const cdShade = (c, f) => {
  c.save();
  c.shadowColor = 'rgba(0,0,0,.28)';
  // L'ombre ne suit pas l'échelle du canvas : les vignettes la réduisent elles-mêmes
  const k = c.getTransform().a;
  c.shadowBlur = 60 * k;
  c.shadowOffsetY = 26 * k;
  f();
  c.restore();
};
const cdStars = (c, n, x, y, r, on, off) => {
  for (let i = 0; i < 5; i++) {
    c.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = (Math.PI / 5) * k - Math.PI / 2,
        q = k % 2 ? r * 0.45 : r;
      c.lineTo(x + r + i * r * 2.25 + Math.cos(a) * q, y + r + Math.sin(a) * q);
    }
    c.closePath();
    c.fillStyle = i < n ? on : off;
    c.fill();
  }
};

let cdOld = [];
/** Une ligne au hasard, au niveau choisi, sans reprendre celles qu'on vient de montrer. */
function cdPick(list, o = {}) {
  const lv = { hard: 2, trash: 1 }[VAN()] || 0,
    L = (Array.isArray(list) ? list : list.split('\n')).map(mixLv).filter(x => x[0] <= lv),
    W = L.flatMap(x => Array(lv && x[0] === lv ? 3 : 1).fill(x[1])),
    fresh = W.filter(t => !cdOld.includes(t)),
    t = rnd(fresh.length ? fresh : W);
  cdOld = [...cdOld, t].slice(-60);
  return tuFill(t, o);
}
const CD_LOIN = new Set(['vtc', 'livraison', 'en_ligne', 'shop_autre']);
/** La chute d'un fait, sans celles qui parlent d'un lieu quand il n'y en a pas. */
const cdEnd = (s, o) =>
  cdPick(
    s
      .split('\n')
      .filter(t => !CD_LOIN.has(o.c) || !/^[!#]?~/.test(t))
      .map(t => t.replace('~', '')),
    o,
  );
/** Les faits de la personne, rangés par genre. */
function cdData() {
  const F = vanFacts(),
    H = vanHab(F),
    td = dkey(new Date()),
    from = dkey(addD(new Date(), -29)),
    K = {},
    by = {},
    T = {};
  tuFacts(F, H).forEach(([k, , o]) => (K[k] = K[k] || []).push(o));
  const X = TX.filter(
      t => t.amt < 0 && !t.demo && !isTr(t.cat) && E.effDate(t) >= from && E.effDate(t) <= td,
    ),
    names = new Set(F.ab.map(s => s.name));
  X.forEach(t => {
    const m = recatName(t);
    if (!m) return;
    names.add(m);
    // « Le Gambrinus » devient « au Gambrinus » : sans son article, il se cache encore
    const core = m.replace(NAME_ART, '');
    if (core.length > 2) names.add(core);
    if (!TU_OK(t.cat)) return;
    const b = (by[m] = by[m] || { m, n: 0, v: 0, c: t.cat, T: [] });
    b.n++;
    b.T.push(t);
    b.v -= t.amt;
  });
  for (const k in TU_NOM) T[k] = X.filter(t => HAB[k][0].includes(t.cat));
  return {
    F,
    H,
    K,
    names: [...names].filter(n => n.length > 1).sort((a, b) => b.length - a.length),
    top: Object.values(by).sort((a, b) => b.v - a.v),
    T: Object.fromEntries(
      Object.entries(T).map(([k, L]) => [k, [L.reduce((a, t) => a - t.amt, 0), L.length]]),
    ),
    saves: TX.some(t => t.cat === 'epargne' && t.amt < 0 && E.effDate(t) >= from),
    month: cap(MN[new Date().getMonth()]),
  };
}
const cdLower = t => t[0].toLowerCase() + t.slice(1),
  cdReEsc = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Cache dans un texte les montants et les noms qu'on ne veut pas montrer. */
function cdHide(t, D) {
  t = String(t);
  if (S.cdV)
    t = t.replace(
      /\d[\d\u202f\u00a0 ]*(?:,\d+)?[\s\u00a0\u202f]*(?:€|(?:euros?|balles)\b)/gi,
      x => CD_A + x.replace(/\s/g, '\u00a0') + CD_B,
    );
  if (S.cdN)
    for (const n of D.names)
      t = t.replace(
        new RegExp(`(^|[^\\p{L}\\d\uE000])(${cdReEsc(n)})(?![\\p{L}\\d])`, 'giu'),
        (x, a, m) =>
          a +
          m
            .split(' ')
            .map(w => CD_A + w + CD_B)
            .join(' '),
      );
  return t;
}

const cdEnds = () =>
  [...Object.values(tuParts), ...Object.values(mixSplit)]
    .flatMap(x => x[1].map(y => y[1]))
    .sort((a, b) => b.length - a.length);

// On ne passe pas « chez » un chauffeur
const cdTrip = (t, cat) =>
  cat === 'vtc' ? t.replace('passages chez', 'trajets avec').replace('fois chez', 'fois avec') : t;

// Chaque modèle : ce qu'il lui faut (`make` rend null sinon), puis son dessin
const CARDS = {
  phrase: {
    n: 'Phrase',
    make(D, first) {
      const lv = { hard: 2, trash: 1 }[VAN()] || 0,
        L = [
          ...punchLines(D.H),
          ...posters(D.H),
          ...tuLines(D.F, D.H),
          ...mixLines(D.F, D.H),
          ...lifePool().map(x => [...x, lv, 3]),
        ]
          .filter(x => x[1] && (x[2] || 0) <= lv && !cdOld.includes(x[1]))
          .map(x => x[1]),
        t = first || rnd(L) || cdPick(AFFICHES);
      cdOld = [...cdOld, t].slice(-60);
      // La chute en grand, le constat au-dessus. Celles de Claude se coupent à la première phrase
      const end = cdEnds().find(x => t.endsWith(x) && t.length > x.length + 8),
        m = !end && t.match(/^(.{12,}?[.?!»]) (?=[A-ZÀ-Ý«])(.+)$/);
      return end
        ? { a: t.slice(0, -end.length).trim(), b: end }
        : { a: m ? m[1] : cdPick(CD_OPEN), b: m ? m[2] : t };
    },
    draw(c, x, P, h) {
      const [bg, ink] = P,
        A = { w: 816, size: 50, font: CD_F.ui, lh: 1.28, h: 330, fill: '#17181c' },
        B = { w: 920, font: CD_F.big, lh: 0.94, up: true, even: true, min: 70, fill: ink };
      c.fillStyle = bg;
      c.fillRect(0, 0, CD_W, CD_H);
      // Le constat arrive comme une notification, la chute remplit le reste
      const hn = 150 + cdText(c, h(x.a), 0, 0, { ...A, dry: true }).h,
        gap = 72;
      Object.assign(B, { size: 440, h: CD_BOT - CD_TOP - hn - gap });
      const hb = cdText(c, h(x.b), 0, 0, { ...B, dry: true }).h;
      let y = (CD_TOP + CD_BOT - hn - gap - hb) / 2;
      cdBox(c, 60, y, 960, hn, 56, '#ffffff');
      cdBox(c, 100, y + 38, 64, 64, 18, bg);
      cdText(c, '€', 100, y + 42, {
        w: 64,
        size: 46,
        font: CD_F.bold,
        fill: ink,
        align: 'center',
        n: 1,
      });
      cdText(c, 'Mon appli de budget', 186, y + 46, {
        w: 520,
        size: 38,
        font: CD_F.bold,
        fill: '#17181c',
        n: 1,
      });
      cdText(c, 'maintenant', 720, y + 48, {
        w: 260,
        size: 34,
        font: CD_F.ui,
        fill: '#666a73',
        align: 'right',
        n: 1,
      });
      cdText(c, h(x.a), 100, y + 114, A);
      y += hn + gap;
      cdText(c, h(x.b), 80, y, B);
    },
  },
  chiffre: {
    n: 'Chiffre',
    make(D) {
      const all = Object.keys(CD_NUM).flatMap(k => (D.K[k] || []).map(o => [k, o])),
        id = x => 'num' + x[0] + (x[1].m || x[1].v || '');
      if (!all.length) return null;
      const fresh = all.filter(x => !cdOld.includes(id(x))),
        x = rnd(fresh.length ? fresh : all),
        [t, s] = CD_NUM[x[0]].split('\n=\n'),
        o = /^(baisse|hausse)$/.test(x[0])
          ? { ...x[1], X: x[1].X.toLowerCase().replace('vtc', 'VTC') }
          : x[1];
      cdOld = [...cdOld, id(x)].slice(-60);
      const [a, b] = cdTrip(tuFill(t, o), o.c).split('|');
      return { a, b, s: cdEnd(s, o) };
    },
    draw(c, x, P, h) {
      const [bg, ink, two] = P;
      c.fillStyle = bg;
      c.fillRect(0, 0, CD_W, CD_H);
      const A = { w: 940, size: 620, font: CD_F.big, lh: 0.86, n: 1, min: 120, fill: two },
        B = { w: 920, size: 64, font: CD_F.ui, lh: 1.2, h: 300, fill: ink, even: true },
        // La chute se lit avant le reste : c'est elle qu'on partage
        C = { w: 920, size: 92, font: CD_F.bold, lh: 1.12, h: 440, fill: ink, even: true },
        big = cdText(c, h(x.a), 0, 0, { ...A, dry: true }),
        // « jours » descend sous la ligne
        ha = big.h + 60 + (/[gjpqy]/.test(x.a) ? big.s * 0.12 : 0),
        hb = cdText(c, h(x.b), 0, 0, { ...B, dry: true }).h + 64,
        hc = cdText(c, h(x.s), 0, 0, { ...C, dry: true }).h;
      let y = (CD_TOP + CD_BOT - ha - hb - hc) / 2;
      cdText(c, h(x.a), 74, y, A);
      y += ha;
      cdText(c, h(x.b), 80, y, B);
      y += hb;
      cdText(c, h(x.s), 80, y, C);
    },
  },
  top: {
    n: 'Top 5',
    make(D) {
      const L = D.top.slice(0, 5);
      if (L.length < 5) return null;
      return {
        L,
        t: cdPick(CD_TOP5.t),
        un: cdPick(CD_TOP5.un),
        foot: cdPick(CD_TOP5.foot, { v: f0(L.reduce((a, x) => a + x.v, 0)) }),
      };
    },
    draw(c, x, P, h) {
      const [bg, ink, two] = P,
        T = { w: 920, size: 190, font: CD_F.big, up: true, lh: 0.96, h: 380, fill: ink };
      c.fillStyle = bg;
      c.fillRect(0, 0, CD_W, CD_H);
      const ht = cdText(c, x.t, 0, 0, { ...T, dry: true }).h + 60,
        H = [270, 158, 158, 158, 158],
        F = { w: 920, size: 42, font: CD_F.ui, lh: 1.3, h: 120, fill: ink };
      let y = (CD_TOP + CD_BOT - ht - H.reduce((a, b) => a + b) - 120) / 2;
      cdText(c, x.t, 80, y, T);
      y += ht;
      x.L.forEach((l, i) => {
        const s = i ? 60 : 96,
          v = h(f0(l.v)),
          V = {
            w: 420,
            size: s,
            font: CD_F.big,
            fill: i ? ink : two,
            align: 'right',
            n: 1,
            lh: 1.1,
          },
          vw = cdText(c, v, 580, y, V).w;
        cdText(c, `${i + 1}`, 80, y, {
          w: 90,
          size: s,
          font: CD_F.big,
          fill: i ? ink : two,
          n: 1,
          lh: 1.1,
        });
        cdText(c, h(l.m), 170, y + s * 0.08, {
          w: 800 - vw,
          size: i ? 52 : 80,
          font: CD_F.bold,
          fill: i ? ink : two,
          n: 1,
          min: 30,
          lh: 1.1,
        });
        // La longueur dit la part du premier : les barres se comparent d'un coup d'œil
        const by = y + s * 1.1 + 12;
        c.globalAlpha = 0.22;
        cdBox(c, 170, by, 830, 14, 7, ink);
        c.globalAlpha = 1;
        cdBox(c, 170, by, Math.max(14, (830 * l.v) / x.L[0].v), 14, 7, i ? ink : two);
        if (!i) cdText(c, x.un, 170, by + 34, { ...F, w: 830, n: 1, h: 0 });
        y += H[i];
      });
      cdText(c, h(x.foot), 80, y, F);
    },
  },
  ticket: {
    n: 'Ticket',
    make(D) {
      const L = D.top.slice(0, 5);
      if (L.length < 3) return null;
      const seen = new Set(),
        lv = { hard: 2, trash: 1 }[VAN()] || 0,
        // Une ligne vraie sur l'heure ou le jour, sinon l'excuse
        say = x => {
          const late = x.T.filter(t => !t.noTime && +t.d.slice(11, 13) < 5),
            days = x.T.map(t => E.effDate(t)),
            twice = Math.max(...days.map(d => days.filter(y => y === d).length)),
            k = Object.keys(CD_TICKET.dit).find(k => HAB[k][0].includes(x.c)),
            own = (CD_TICKET.dit[k] || CD_TICKET.rien)
              .split('\n')
              .filter(t => mixLv(t)[0] <= lv && (x.n >= 3 || !t.includes('{n}'))),
            vrai = [
              late.length && x.n > 1 && `Dont ${late.length} après minuit`,
              late.length &&
                x.n === 1 &&
                `À ${+late[0].d.slice(11, 13)} h ${late[0].d.slice(14, 16)}`,
              twice > 1 && `${twice} fois le même jour`,
            ].filter(t => t && !seen.has(t)),
            fresh = own.filter(t => !seen.has(t)),
            t =
              vrai.length && Math.random() < 0.5
                ? rnd(vrai)
                : cdPick(fresh.length ? fresh : own, { n: x.n });
          seen.add(t);
          own.filter(o => tuFill(mixLv(o)[1], { n: x.n }) === t).forEach(o => seen.add(o));
          return t;
        },
        n = L.reduce((a, x) => a + x.n, 0),
        tot = L.reduce((a, x) => a + x.v, 0);
      return {
        L: L.map(({ m, n, v, ...x }) => ({ m, n, v, t: say({ n, ...x }) })),
        tot,
        n,
        h: S.taux > 0 && tot >= S.taux * 2 ? `${Math.round(tot / S.taux)} h` : '',
        foot: cdPick(CD_TICKET.foot, { n }),
      };
    },
    draw(c, x, P, h) {
      c.fillStyle = P[0];
      c.fillRect(0, 0, CD_W, CD_H);
      const w = 880,
        X = 100,
        m = 60,
        ink = '#1c1c1a',
        soft = '#5d5b53',
        row = 128,
        F = { size: 40, font: CD_F.ui, n: 3, lh: 1.25, align: 'center', even: true },
        T = (t, y, o) => cdText(c, t, X + m, y, { w: w - 2 * m, fill: ink, n: 1, ...o }),
        hf = T(h(x.foot), 0, { ...F, dry: true }).h,
        H = 396 + x.L.length * row + (x.h ? 62 : 0) + hf,
        Y = (CD_TOP + CD_BOT - H) / 2,
        teeth = 22;
      cdShade(c, () => {
        c.beginPath();
        c.moveTo(X, Y);
        for (let i = 0; i < teeth; i++) {
          c.lineTo(X + (i + 0.5) * (w / teeth), Y - 20);
          c.lineTo(X + (i + 1) * (w / teeth), Y);
        }
        c.lineTo(X + w, Y + H);
        for (let i = teeth; i > 0; i--) {
          c.lineTo(X + (i - 0.5) * (w / teeth), Y + H + 20);
          c.lineTo(X + (i - 1) * (w / teeth), Y + H);
        }
        c.closePath();
        c.fillStyle = '#fbfaf4';
        c.fill();
      });
      const pair = (a, b, y, o) => {
        const rb = T(b, y, { ...o, align: 'right' });
        T(a, y, { ...o, w: w - 2 * m - rb.w - 24 });
      };
      let y = Y + 48;
      pair('30 jours', `${x.n} passages`, y, { size: 34, font: CD_F.mono });
      y += 64;
      cdLine(c, X + m, y, X + w - m, y, ink, 4, [14, 12]);
      y += 30;
      x.L.forEach(l => {
        pair(h(l.m) + (l.n > 1 ? ` x${l.n}` : ''), h(f0(l.v)), y, { size: 46, font: CD_F.mono });
        T(h(l.t), y + 58, { size: 37, font: CD_F.ui, fill: soft });
        y += row;
      });
      cdLine(c, X + m, y, X + w - m, y, ink, 4, [14, 12]);
      y += 24;
      pair('TOTAL', h(f0(x.tot)), y, { size: 96, font: CD_F.wide });
      y += 126;
      if (x.h) {
        pair('En heures de boulot', x.h, y, { size: 36, font: CD_F.mono });
        y += 62;
      }
      cdLine(c, X + m, y, X + w - m, y, ink, 4, [14, 12]);
      y += 36;
      T(h(x.foot), y, F);
    },
  },
  bulletin: {
    n: 'Bulletin',
    make(D) {
      const on = Object.keys(CD_NOTES)
        .filter(k => D.H.on[k] && D.T[k][0] >= 1500)
        .sort((a, b) => D.T[b][0] - D.T[a][0])
        .slice(0, 4);
      if (on.length < 2) return null;
      const max = D.T[on[0]][0],
        R = on.map(k => [
          TU_NOM[k][1],
          Math.round(12 + (7 * D.T[k][0]) / max),
          cdPick(CD_NOTES[k]),
          D.T[k][0],
        ]);
      const low = [];
      if (!D.T.sport[1]) low.push(['Sport', 0, 'sport']);
      if (!D.saves) low.push(['Épargne', 1, 'epargne']);
      if (D.F.s.rav < 0) low.push(['Calcul', 3, 'calcul']);
      if (D.H.on.dehors && D.T.courses[0] < max) low.push(['Courses', 5, 'courses']);
      low.slice(0, 2).forEach(([a, n, k]) => R.push([a, n, cdPick(CD_LOW[k]), 0]));
      const sage = !D.H.on.claque,
        ai = cdAI('app')[0];
      return {
        R,
        gen: ai ? ai.t : cdPick(sage ? CD_BULL.sage : CD_BULL.gen),
        ai: ai && [ai],
        stamp: sage ? 'Félicitations' : cdPick(CD_BULL.stamp),
      };
    },
    draw(c, x, P, h) {
      c.fillStyle = P[0];
      c.fillRect(0, 0, CD_W, CD_H);
      const X = 70,
        w = 940,
        row = 142,
        G = { w: w - 100, size: 52, font: CD_F.ital, h: 200, lh: 1.24 },
        hg = cdText(c, x.gen, 0, 0, { ...G, dry: true }).h,
        H = 486 + hg + x.R.length * row,
        Y = Math.max(CD_TOP - 20, (CD_H - H) / 2 - 20),
        ink = '#16264d',
        red = '#c4182b';
      cdShade(c, () => cdBox(c, X, Y, w, H, 10, '#fdfcf6'));
      let y = Y + 44;
      cdText(c, 'Bulletin de notes', X + 50, y, {
        w: 640,
        size: 78,
        font: CD_F.serif,
        fill: ink,
        n: 1,
      });
      y += 100;
      cdText(c, '30 derniers jours. Élève : moi.', X + 50, y, {
        w: 840,
        size: 34,
        font: CD_F.text,
        fill: ink,
        n: 1,
      });
      y += 66;
      x.R.forEach(r => {
        cdLine(c, X + 50, y, X + w - 50, y, '#c9d0e2', 2);
        cdText(c, r[0], X + 50, y + 24, { w: 270, size: 40, font: CD_F.serif, fill: ink, n: 1 });
        if (r[3])
          cdText(c, h(f0(r[3])), X + 50, y + 78, {
            w: 270,
            size: 30,
            font: CD_F.text,
            fill: '#5b6684',
            n: 1,
          });
        cdText(c, `${r[1]}/20`, X + 320, y + 34, {
          w: 140,
          size: 48,
          font: CD_F.hand,
          fill: r[1] < 10 ? red : ink,
          n: 1,
        });
        cdText(c, r[2], X + 480, y + 20, {
          w: w - 530,
          size: 37,
          font: CD_F.ital,
          fill: ink,
          h: row - 30,
          lh: 1.18,
        });
        y += row;
      });
      cdLine(c, X + 50, y, X + w - 50, y, '#c9d0e2', 2);
      y += 34;
      cdText(c, 'Appréciation générale', X + 50, y, {
        w: 600,
        size: 34,
        font: CD_F.serif,
        fill: '#5b6684',
        n: 1,
      });
      y += 54;
      cdText(c, x.gen, X + 50, y, { ...G, fill: ink });
      c.save();
      const tag = cdText(c, x.stamp, 0, 0, {
          w: w - 260,
          size: 80,
          font: CD_F.big,
          up: true,
          n: 1,
          dry: true,
        }),
        sw = tag.w + 60;
      c.translate(X + w - sw / 2 - 70, Y + H - 88);
      c.rotate(-0.09);
      c.globalAlpha = 0.88;
      c.strokeStyle = red;
      c.lineWidth = 8;
      c.beginPath();
      c.roundRect(-sw / 2, -56, sw, 112, 14);
      c.stroke();
      cdText(c, x.stamp, -sw / 2, -tag.s * 0.6, {
        w: sw,
        size: tag.s,
        font: CD_F.big,
        up: true,
        fill: red,
        align: 'center',
        n: 1,
      });
      c.restore();
    },
  },
  avis: {
    n: 'Avis',
    make(D) {
      const shops = D.top.filter(t => t.n >= 3).sort((a, b) => b.n - a.n),
        ai = cdAI('avis').filter((x, i, A) => A.findIndex(y => y.q === x.q) === i),
        two = own => ai.filter(x => CD_OWN.test(x.q) === own).slice(0, 2),
        used = [...two(false), ...two(true)],
        row = x => [x.q, x.n, x.t];
      if (!shops.length) return null;
      const L = two(false).map(row);
      shops
        .filter(t => !L.some(l => l[0] === t.m))
        .slice(0, 2 - L.length)
        .forEach(t =>
          L.push([
            t.m,
            5,
            cdPick(
              t.c === 'vtc'
                ? CD_AVIS.vtc
                : CD_AVIS.shop.split('\n').filter(x => t.n >= 4 || !/\{n\}/.test(x)),
              t,
            ),
          ]),
        );
      L.push(...two(true).map(row));
      const more = [
        !D.saves && ['Mon livret', 1, 'livret'],
        D.H.on.dehors && ['Mon frigo', 1, 'frigo'],
        D.H.on.livraison && ['Mon livreur', 4, 'livreur'],
        !D.T.sport[1] && ['Mes baskets', 1, 'baskets'],
        D.H.on.sapes && ['Mon placard', 2, 'placard'],
        D.H.on.nuit && ['Mon réveil', 1, 'reveil'],
        D.H.on.claque && ['Ma carte', 1, 'carte'],
        D.H.on.claque && ['Mon solde', 2, 'solde'],
      ].filter(x => x && !L.some(l => l[0] === x[0]));
      while (L.length < 4 && more.length) {
        const [a, n, k] = more.splice(Math.floor(Math.random() * more.length), 1)[0];
        L.push([a, n, cdPick(CD_AVIS[k])]);
      }
      return { L, ai: used, avg: L.reduce((a, x) => a + x[1], 0) / L.length };
    },
    draw(c, x, P, h) {
      const [bg, top] = P;
      c.fillStyle = bg;
      c.fillRect(0, 0, CD_W, CD_H);
      const ink = '#17181c',
        gold = '#f2a100',
        off = '#d9d8d2',
        size = { w: 780, size: 44, font: CD_F.ui, lh: 1.32, h: 176, even: true },
        hs = x.L.map(l => 172 + cdText(c, h(l[2]), 0, 0, { ...size, dry: true }).h),
        H = 220 + hs.reduce((a, b) => a + b + 26, 0);
      let y = Math.max(CD_TOP, (CD_H - H) / 2 - 20);
      cdText(c, 'Mes avis', 70, y, {
        w: 560,
        size: 104,
        font: CD_F.bold,
        fill: top,
        n: 1,
        lh: 1.1,
      });
      const a = x.avg.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
      cdText(c, a, 610, y, {
        w: 400,
        size: 104,
        font: CD_F.bold,
        fill: top,
        align: 'right',
        n: 1,
        lh: 1.1,
      });
      cdText(c, `${x.L.length} avis vérifiés`, 70, y + 124, {
        w: 500,
        size: 36,
        font: CD_F.ui,
        fill: top,
        n: 1,
      });
      cdStars(c, Math.round(x.avg), 790, y + 128, 19, top, top + '40');
      y += 210;
      x.L.forEach((l, i) => {
        cdBox(c, 70, y, 940, hs[i], 36, '#ffffff');
        const col = CD_PAL[(i * 3 + 1) % CD_PAL.length];
        c.beginPath();
        c.arc(140, y + 74, 38, 0, 7);
        c.fillStyle = col[0];
        c.fill();
        cdText(
          c,
          S.cdN && !/^M(a|es|on) /.test(l[0]) ? '?' : l[0].replace(/^M(a|es|on) /, '')[0],
          102,
          y + 46,
          {
            w: 76,
            size: 44,
            font: CD_F.bold,
            fill: col[1],
            align: 'center',
            up: true,
            n: 1,
          },
        );
        cdText(c, h(l[0]), 200, y + 32, { w: 560, size: 40, font: CD_F.bold, fill: ink, n: 1 });
        cdStars(c, l[1], 200, y + 84, 15, gold, off);
        cdText(c, h(l[2]), 110, y + 136, { ...size, fill: ink });
        y += hs[i] + 26;
      });
    },
  },
  sms: {
    n: 'SMS',
    make(D) {
      const can = Object.keys(CD_SMS).filter(k => D.K[k]);
      if (!can.length) return null;
      const ai = cdAI('sms')[0];
      if (ai) return { L: ai.L, ai: [ai] };
      const all = can.flatMap(k => D.K[k].map(o => [k, o])),
        fresh = all.filter(x => !cdOld.includes('sms' + x[0] + x[1].m)),
        [k, o] = rnd(fresh.length ? fresh : all);
      cdOld = [...cdOld, 'sms' + k + o.m].slice(-60);
      const L = cdPick(CD_SMS[k], { ...o, d: o.D ? cdLower(o.D) : o.d })
        .split('\n')
        .map(x => (x.startsWith('> ') ? [1, x.slice(2)] : [0, x]));
      // Une bonne nouvelle ou une chute nette n'ont pas besoin d'un mot de plus
      if (!['zero', 'baisse', 'large', 'annee'].includes(k) && Math.random() < 0.4)
        L.push([0, cdPick(CD_SMSEND)]);
      return { L };
    },
    draw(c, x, P, h) {
      const [bg, ink, two] = P,
        // Encre claire : mes bulles se confondraient avec les siennes, blanches
        mine = parseInt(ink.slice(1, 3), 16) > 200 ? two : ink;
      c.fillStyle = bg;
      c.fillRect(0, 0, CD_W, CD_H);
      // Une longue conversation s'écrit plus petit plutôt que de sortir de la zone visible
      let T = { w: 700, size: 60, font: CD_F.ui, lh: 1.24 },
        B,
        H;
      do {
        T = { ...T, size: T.size - 2 };
        B = x.L.map(([me, t], i) => {
          const r = cdText(c, h(t), 0, 0, { ...T, dry: true });
          return { me, t, h: r.h + 52, w: r.w + 76, gap: x.L[i + 1]?.[0] === me ? 10 : 30 };
        });
        H = 236 + B.reduce((a, b) => a + b.h + b.gap, 0);
      } while (H > CD_BOT - CD_TOP + 40 && T.size > 34);
      let y = Math.max(CD_TOP - 10, (CD_H - H) / 2 - 20);
      c.beginPath();
      c.arc(CD_W / 2, y + 66, 66, 0, 7);
      c.fillStyle = '#ffffff';
      c.fill();
      cdText(c, '€', CD_W / 2 - 66, y + 20, {
        w: 132,
        size: 76,
        font: CD_F.bold,
        fill: '#17181c',
        align: 'center',
        n: 1,
      });
      cdText(c, 'Mon compte', 200, y + 146, {
        w: 680,
        size: 38,
        font: CD_F.ui,
        fill: ink,
        align: 'center',
        n: 1,
      });
      y += 236;
      B.forEach(b => {
        const bx = b.me ? CD_W - 60 - b.w : 60;
        cdBox(c, bx, y, b.w, b.h, 48, b.me ? mine : '#ffffff');
        cdText(c, h(b.t), bx + 38, y + 26, { ...T, fill: b.me ? bg : '#17181c' });
        y += b.h + b.gap;
      });
    },
  },
  une: {
    n: 'Une',
    make(D) {
      const all = Object.keys(CD_UNE).flatMap(k => (D.K[k] || []).map(o => [k, o]));
      if (!all.length) return null;
      const fresh = all.filter(x => !cdOld.includes('une' + x[0] + (x[1].m || x[1].v))),
        [k, o] = rnd(fresh.length ? fresh : all);
      cdOld = [...cdOld, 'une' + k + (o.m || o.v)].slice(-60);
      const [t, s] = CD_UNE[k].split('\n=\n'),
        bref = [];
      while (bref.length < 3) {
        const b = cdPick(CD_PRESSE.bref);
        if (!bref.includes(b)) bref.push(b);
      }
      const ai = cdAI('unes')[0];
      return {
        t: ai ? ai.t : tuFill(t, o),
        s: ai ? ai.s : cdPick(s, o),
        ai: ai && [ai],
        nom: cdPick(CD_PRESSE.nom),
        bref: bref.map(b => b.split('|')),
        d: cap(dLong(dkey(new Date()))),
      };
    },
    draw(c, x, P, h) {
      const ink = '#16140f',
        X = 70,
        w = 940;
      c.fillStyle = '#efe9da';
      c.fillRect(0, 0, CD_W, CD_H);
      let y = CD_TOP - 20;
      cdLine(c, X, y, X + w, y, ink, 8);
      cdText(c, x.nom, X, y + 14, {
        w,
        size: 132,
        font: CD_F.serif,
        fill: ink,
        align: 'center',
        n: 1,
        lh: 1.14,
      });
      y += 174;
      cdLine(c, X, y, X + w, y, ink, 3);
      cdText(c, x.d, X, y + 10, { w: 460, size: 30, font: CD_F.text, fill: ink, n: 1 });
      cdText(c, 'Prix : trop cher', X + 480, y + 10, {
        w: 460,
        size: 30,
        font: CD_F.text,
        fill: ink,
        align: 'right',
        n: 1,
      });
      y += 58;
      cdLine(c, X, y, X + w, y, ink, 3);
      y += 30;
      y +=
        cdText(c, h(x.t), X, y, {
          w,
          size: 178,
          font: CD_F.big,
          up: true,
          fill: ink,
          h: 520,
          lh: 0.98,
          min: 80,
        }).h + 26;
      y +=
        cdText(c, h(x.s), X, y, { w, size: 50, font: CD_F.ital, fill: ink, h: 230, lh: 1.26 }).h +
        34;
      cdLine(c, X, y, X + w, y, ink, 3);
      y += 28;
      // Trois brèves, puis des lignes grises : on doit reconnaître un journal, pas le lire
      const cw = (w - 60) / 3,
        end = CD_BOT;
      x.bref.forEach(([a, b], i) => {
        const cx = X + i * (cw + 30);
        if (i) cdLine(c, cx - 15, y, cx - 15, end, '#a59d88', 2);
        let q =
          y + cdText(c, a, cx, y, { w: cw, size: 40, font: CD_F.serif, fill: ink, n: 1 }).h + 6;
        q +=
          cdText(c, b, cx, q, { w: cw, size: 32, font: CD_F.text, fill: ink, lh: 1.28, h: 260 }).h +
          18;
        c.fillStyle = '#c9c0a9';
        for (let k = 0; q < end - 14; q += 26, k++)
          c.fillRect(cx, q, cw * (k % 5 === 4 ? 0.55 : 1), 10);
      });
    },
  },
  recherche: {
    n: 'Recherché',
    make(D) {
      const L = Object.keys(CD_WANTED.pour)
        .filter(k => D.K[k])
        .map(k => cdTrip(tuFill(CD_WANTED.pour[k], D.K[k][0]), D.K[k][0].c));
      if (L.length < 2) return null;
      while (L.length > 3) L.splice(Math.floor(Math.random() * L.length), 1);
      const s = D.F.s;
      return {
        L,
        signe: cdPick(CD_WANTED.signe),
        prime: s.rav > 0 ? f0(s.rav) : 'Un reste de pâtes',
        sous: s.rav > 0 ? "C'est tout ce qu'il reste." : 'Il reste plus rien.',
        hat: rnd(['#5b3a1e', '#23283a', '#7a1f1f']),
      };
    },
    draw(c, x, P, h) {
      const ink = '#33200f',
        X = 90,
        w = 900;
      const g = c.createRadialGradient(540, 900, 200, 540, 960, 1250);
      g.addColorStop(0, '#f0dcae');
      g.addColorStop(1, '#c99f5c');
      c.fillStyle = g;
      c.fillRect(0, 0, CD_W, CD_H);
      let y = CD_TOP - 10;
      cdText(c, 'Recherché', X, y, {
        w,
        size: 250,
        font: CD_F.big,
        up: true,
        fill: ink,
        align: 'center',
        n: 1,
        lh: 1,
      });
      y +=
        cdText(c, 'Recherché', X, y, {
          w,
          size: 250,
          font: CD_F.big,
          up: true,
          n: 1,
          lh: 1,
          dry: true,
        }).h + 6;
      cdText(c, 'Mort ou fauché', X, y, {
        w,
        size: 66,
        font: CD_F.serif,
        fill: ink,
        align: 'center',
        n: 1,
      });
      y += 100;
      // Le portrait : une carte bancaire en cavale
      const px = 300,
        ph = 380;
      cdBox(c, px, y, 480, ph, 6, '#e3c88f');
      c.strokeStyle = ink;
      c.lineWidth = 8;
      c.strokeRect(px, y, 480, ph);
      c.save();
      c.beginPath();
      c.rect(px + 4, y + 4, 472, ph - 8);
      c.clip();
      cdBox(c, 390, y + 128, 300, 300, 28, '#2f55d4');
      c.fillStyle = '#f7f3e8';
      c.beginPath();
      c.ellipse(488, y + 200, 26, 30, 0, 0, 7);
      c.ellipse(592, y + 200, 26, 30, 0, 0, 7);
      c.fill();
      c.fillStyle = '#111';
      c.beginPath();
      c.arc(496, y + 206, 12, 0, 7);
      c.arc(584, y + 206, 12, 0, 7);
      c.fill();
      cdLine(c, 456, y + 158, 512, y + 176, '#111', 9);
      cdLine(c, 624, y + 158, 568, y + 176, '#111', 9);
      c.fillStyle = '#b3261e';
      c.beginPath();
      c.moveTo(390, y + 250);
      c.lineTo(690, y + 250);
      c.lineTo(540, y + 372);
      c.closePath();
      c.fill();
      c.fillStyle = x.hat;
      c.beginPath();
      c.ellipse(540, y + 134, 206, 26, 0, 0, 7);
      c.fill();
      cdBox(c, 440, y + 38, 200, 96, [54, 54, 0, 0], x.hat);
      c.fillStyle = '#e8c46a';
      c.fillRect(440, y + 104, 200, 14);
      c.restore();
      y += ph + 34;
      const T = { w, size: 50, font: CD_F.serif, fill: ink, align: 'center', lh: 1.2, even: true },
        tall = () => x.L.reduce((a, t) => a + cdText(c, h(t), X, 0, { ...T, dry: true }).h + 12, 0);
      do T.size -= 2;
      while (tall() > 260 && T.size > 34);
      x.L.forEach(t => (y += cdText(c, h(t), X, y, T).h + 12));
      y += 10;
      y +=
        cdText(c, x.signe, X, y, {
          w,
          size: 40,
          font: CD_F.ital,
          fill: ink,
          align: 'center',
          h: 110,
          even: true,
        }).h + 26;
      cdLine(c, 240, y, 840, y, ink, 4);
      y += 18;
      cdText(c, 'Récompense', X, y, {
        w,
        size: 44,
        font: CD_F.serif,
        fill: ink,
        align: 'center',
        n: 1,
      });
      y += 56;
      y += cdText(c, h(x.prime), X, y, {
        w,
        size: 150,
        font: CD_F.big,
        up: true,
        fill: ink,
        align: 'center',
        n: 1,
        lh: 1.02,
      }).h;
      cdText(c, x.sous, X, y, { w, size: 38, font: CD_F.ital, fill: ink, align: 'center', n: 1 });
    },
  },
  deces: {
    n: 'Tombe',
    make(D) {
      if (!['trash', 'hard'].includes(VAN())) return null;
      const all = Object.keys(CD_DECES).flatMap(k => (D.K[k] || []).map(o => [k, o])),
        id = x => 'rip' + x[0] + (x[1].m || x[1].v || '');
      if (!all.length) return null;
      const fresh = all.filter(x => !cdOld.includes(id(x))),
        x = rnd(fresh.length ? fresh : all),
        [t, s] = CD_DECES[x[0]].split('\n=\n');
      cdOld = [...cdOld, id(x)].slice(-60);
      const [a, b] = cdTrip(tuFill(t, x[1]), x[1].c).split('|');
      return { a, b, s: cdEnd(s, x[1]) };
    },
    draw(c, x, P, h) {
      const [bg] = P,
        stone = '#d6d4cc',
        cut = '#25252a',
        X = 130,
        w = 820,
        top = CD_TOP + 10,
        foot = 1270,
        C = { w: 660, fill: cut, align: 'center', even: true };
      c.fillStyle = bg;
      c.fillRect(0, 0, CD_W, CD_H);
      // L'épaisseur de la pierre, puis sa face
      c.beginPath();
      c.roundRect(X + 34, top, w, foot - top + 40, [410, 410, 0, 0]);
      c.fillStyle = '#96948d';
      c.fill();
      c.beginPath();
      c.roundRect(X, top, w, foot - top + 40, [410, 410, 0, 0]);
      c.fillStyle = stone;
      c.fill();
      // La terre
      c.beginPath();
      c.ellipse(CD_W / 2, foot + 70, 620, 90, 0, Math.PI, 0);
      c.lineTo(CD_W, CD_H);
      c.lineTo(0, CD_H);
      c.closePath();
      c.fillStyle = '#17181c';
      c.fill();
      const rows = [
          [
            /^\d/.test(x.a) ? 'Ici reposent' : 'Ici repose',
            { size: 50, font: CD_F.ui, n: 1, w: 480 },
            34,
          ],
          [x.a, { size: 168, font: CD_F.big, h: 470, lh: 0.96, up: true }, 44],
          [x.b, { size: 48, font: CD_F.bold, h: 190, lh: 1.24 }, 0],
        ].map(([t, o, g]) => [h(t), { ...C, ...o }, g]),
        H = rows.reduce((a, [t, o, g]) => a + cdText(c, t, 0, 0, { ...o, dry: true }).h + g, 0);
      let y = top + 120 + Math.max(0, (foot - 60 - top - 120 - H) / 2);
      rows.forEach(([t, o, g]) => {
        y += cdText(c, t, (CD_W - o.w) / 2, y, o).h + g;
      });
      const bas = {
          w: 900,
          size: 58,
          font: CD_F.bold,
          lh: 1.2,
          h: 240,
          align: 'center',
          even: true,
        },
        he = cdText(c, h(x.s), 0, 0, { ...bas, dry: true }).h;
      cdText(c, h(x.s), 90, foot + 40 + (CD_BOT + 40 - foot - 40 - he) / 2, {
        ...bas,
        fill: '#fff',
      });
    },
  },
};

async function cardsSheet(k = 'phrase', first = '') {
  const D = cdData(),
    made = {},
    get = k => (made[k] ??= CARDS[k].make(D, k === 'phrase' ? first : '')),
    can = Object.keys(CARDS).filter(get);
  const n = CD_PAL.length,
    from = Math.floor(Math.random() * n),
    // Chaque modèle a sa couleur : la vignette montre ce qu'on aura
    pal = Object.fromEntries(can.map((x, i) => [x, (from + i * 3) % n])),
    act = (at, ic, t) => `<button ${at}>${svgI(ic, 22)}<span>${t}</span></button>`,
    eye = (id, on, t) =>
      act(
        `data-cde="${id}" aria-pressed="${!on}" aria-label="${t} visibles"`,
        on ? 'i-eyeoff' : 'i-eye',
        t,
      );
  openSheet(
    `${HEAD('À partager')}<div class="cdm"><button class="cdz" id="cdN" aria-label="Une autre"><canvas id="cdV" width="${CD_W}" height="${CD_H}" role="img"></canvas></button>
    <div class="cda">${act('id="cdR"', 'i-redo', 'Une autre')}<button id="cdC"><i></i><span>Couleur</span></button>${eye('cdV', S.cdV, 'Montants')}${eye('cdN', S.cdN, 'Noms')}</div></div>
    <div class="cdk" role="group" aria-label="Modèle">${can.map(x => `<button data-cdk="${x}" aria-pressed="${x === k}" aria-label="${CARDS[x].n}"><canvas width="200" height="200" aria-hidden="true"></canvas></button>`).join('')}</div>
    <div class="sfoot"><button class="pri" id="cdS">Partager</button></div>`,
    'À partager',
  );
  const cv = $('cdV'),
    c = cv.getContext('2d'),
    hide = t => cdHide(t, D);
  // Sans la police, le premier dessin sortirait dans une autre
  await Promise.all(
    ['850 90px "Archivo C"', '850 90px "Archivo W"', '800 40px Inter', '600 40px Inter'].map(f =>
      document.fonts.load(f, 'Aé€'),
    ),
  ).catch(() => {});
  const mini = x => {
      const m = $('sheet').querySelector(`[data-cdk="${x}"] canvas`),
        g = m?.getContext('2d'),
        z = m?.width / CD_W;
      if (!m) return;
      g.setTransform(z, 0, 0, z, 0, -210 * z);
      CARDS[x].draw(g, get(x), CD_PAL[pal[x]], hide);
    },
    // Une vignette par image : la carte, elle, est déjà là
    minis = L => {
      const [x, ...rest] = L;
      if (!x || !cv.isConnected) return;
      mini(x);
      setTimeout(minis, 0, rest);
    },
    draw = () => {
      if (!cv.isConnected) return;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, CD_W, CD_H);
      const x = get(k);
      cdSaid = [];
      CARDS[k].draw(c, x, CD_PAL[pal[k]], hide);
      cv.setAttribute('aria-label', cdSaid.join(' '));
      if (x.ai?.some(a => !a.u)) {
        x.ai.forEach(a => (a.u = 1));
        save();
      }
      // Le journal et l'affiche ont leur papier
      $('cdC').disabled = k === 'une' || k === 'recherche';
      $('cdC').firstElementChild.style.background = CD_PAL[(pal[k] + 1) % n][0];
    },
    pop = () =>
      RM() ||
      cv.animate([{ transform: 'scale(.96)' }, { transform: 'none' }], {
        duration: 180,
        easing: 'ease-out',
      }),
    next = () => {
      first = '';
      made[k] = CARDS[k].make(D);
      cardsAsk().catch(() => {});
      pal[k] = (pal[k] + 1) % n;
      draw();
      mini(k);
      pop();
    };
  $('cdN').onclick = $('cdR').onclick = next;
  $('cdC').onclick = () => {
    pal[k] = (pal[k] + 1) % n;
    draw();
    mini(k);
  };
  $('sheet')
    .querySelectorAll('[data-cdk]')
    .forEach(
      b =>
        (b.onclick = () => {
          k = b.dataset.cdk;
          $('sheet')
            .querySelectorAll('[data-cdk]')
            .forEach(x => x.setAttribute('aria-pressed', x === b));
          draw();
          pop();
        }),
    );
  $('sheet')
    .querySelectorAll('[data-cde]')
    .forEach(
      b =>
        (b.onclick = () => {
          const id = b.dataset.cde;
          S[id] = !S[id];
          b.setAttribute('aria-pressed', !S[id]);
          b.querySelector('use').setAttribute('href', S[id] ? '#i-eyeoff' : '#i-eye');
          save();
          draw();
          minis(can);
        }),
    );
  $('cdS').onclick = e => imgSave(() => cv, `carte-${k}.png`, e.currentTarget);
  draw();
  // Après l'ouverture de la feuille, pour ne pas la faire saccader
  setTimeout(minis, RM() ? 0 : 320, can);
  cardsAsk().catch(() => {});
}
