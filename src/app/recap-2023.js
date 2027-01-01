// 2023, l'affiche. Rien que des lettres, deux couleurs par écran : la hauteur d'un mot, c'est
// ce que tu y as dépensé.
// Tout est en HTML ; le canevas ne sert qu'au changement de couleur, en volets.
EDS[2023] = (() => {
  const K = {
    open: ['#f1f0ec', '#e0261b'],
    total: ['#e0261b', '#ffffff'],
    cats: ['#111111', '#f1f0ec'],
    qg: ['#ffd400', '#111111'],
    mois: ['#1c3fe0', '#ffffff'],
    jour: ['#f1f0ec', '#111111'],
    nuits: ['#111111', '#ffd400'],
    abos: ['#e0261b', '#ffffff'],
    fin: ['#ffd400', '#111111'],
  };
  const pal = s => {
    const k = K[s.id] || K.open;
    return { bg: k[0], ink: k[1] };
  };
  const FF = z => `850 ${z}px "Archivo W",Inter,sans-serif`;
  // Mots étirés : largeur pleine, hauteur = part du montant
  const M = document.createElement('canvas').getContext('2d');
  const box = t => {
    M.font = FF(200);
    if ('letterSpacing' in M) M.letterSpacing = '-5px';
    const m = M.measureText(t);
    return {
      l: m.actualBoundingBoxLeft,
      r: m.actualBoundingBoxRight,
      a: m.actualBoundingBoxAscent,
      d: m.actualBoundingBoxDescent,
    };
  };
  const word = (t, i = 0, o = '') => {
    const b = box(t),
      w = b.l + b.r,
      h = b.a + b.d;
    return `<svg class="wword" style="--i:${i}" viewBox="0 0 ${w.toFixed(1)} ${h.toFixed(1)}" preserveAspectRatio="none" aria-hidden="true"><text x="${b.l.toFixed(1)}" y="${b.a.toFixed(1)}">${esc(t)}</text></svg>${o}`;
  };
  const stack = (L, v) => {
    const mn = 0.055,
      mx = v.reduce((a, x) => a + x, 0),
      f = v.map(x => Math.max(mn, x / mx)),
      s = f.reduce((a, x) => a + x, 0);
    return `<ol class="wstk">${L.map((t, i) => `<li style="flex:${(f[i] / s).toFixed(4)};--i:${i}"><span class="sr">${esc(t)}, ${wE(v[i])}</span>${word(t, i)}<em aria-hidden="true">${wE(v[i])}</em></li>`).join('')}</ol>`;
  };
  const letters = (S, L) => {
    const mx = Math.max(...S);
    return `<div class="wlet" aria-hidden="true">${S.map((v, i) => `<i style="--h:${Math.max(4, (v / mx) * 100).toFixed(1)}%;--i:${i}">${word(L[i], i)}</i>`).join('')}</div>`;
  };
  function eng(el, cv, P, red) {
    const c = cv.getContext('2d');
    let s = null,
      old = null,
      t0 = 0,
      cnt = () => 1,
      dir = 1;
    const o = wLoop(cv, now => {
      const e0 = red ? 1e6 : now - t0,
        { W, H, k } = o;
      c.setTransform(k, 0, 0, k, 0, 0);
      c.fillStyle = (old || s).p.bg;
      c.fillRect(0, 0, W, H);
      c.fillStyle = s.p.bg;
      const n = 6;
      for (let i = 0; i < n; i++) {
        const e = eIO(clamp01((e0 - (dir > 0 ? i : n - 1 - i) * 45) / 380)),
          h = H / n;
        if (e > 0) c.fillRect(0, dir > 0 ? i * h : (i + 1) * h - h * e, W, h * e + 0.6);
      }
      cnt(e0);
    });
    return {
      show(i, d, se) {
        o.size();
        old = s;
        s = P[i];
        dir = d;
        t0 = performance.now();
        cnt = wCount(se, red);
        o.go();
      },
      resize() {
        o.size();
      },
      point() {},
      stats: () => ({ id: s.id, busy: !red && performance.now() - t0 < 1800 }),
      stop: o.stop,
    };
  }
  const fw = F => {
    const D = F.D;
    return [
      ...(D.y ? [String(D.y)] : D.yr ? [D.yr] : []),
      F.hide
        ? wNb(D.n.toLocaleString('fr-FR'))
        : wNb(Math.round(D.tot / 100).toLocaleString('fr-FR')),
      ...wPick(F)
        .filter(r => !/Solde/.test(r[0]))
        .map(r => r[1]),
    ];
  };
  const fin = (F, P) =>
    `<ol class="wstk wfinl">${fw(F)
      .map(
        (t, i) =>
          `<li style="flex:${i === (P.D.y || P.D.yr ? 1 : 0) ? 1.5 : 1};--i:${i}"><span class="sr">${esc(t)}</span>${word(t, i)}</li>`,
      )
      .join(
        '',
      )}</ol><p class="wcapt">${F.hide ? 'achats' : 'euros dépensés'}${P.D.y ? '' : ' en ' + esc(P.D.mon)}, et là où ils sont partis</p>`;
  async function png(F, P) {
    const W = 1080,
      H = 1920,
      cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const c = cv.getContext('2d');
    c.fillStyle = F.p.bg;
    c.fillRect(0, 0, W, H);
    F.D = P.D;
    const T = fw(F),
      f = T.map((_, i) => (i === 1 ? 1.5 : 1)),
      s = f.reduce((a, x) => a + x, 0),
      y0 = 130,
      av = 1560 - 24 * (T.length - 1);
    let y = y0;
    c.fillStyle = F.p.ink;
    T.forEach((t, i) => {
      const b = box(t),
        w = b.l + b.r,
        h = b.a + b.d,
        hh = (av * f[i]) / s;
      c.save();
      c.translate(80, y);
      c.scale(920 / w, hh / h);
      c.font = FF(200);
      if ('letterSpacing' in c) c.letterSpacing = '-5px';
      c.fillText(t, b.l, b.a);
      c.restore();
      y += hh + 24;
    });
    c.font = '600 38px Inter,system-ui,sans-serif';
    c.fillText(
      `${F.hide ? 'achats' : 'euros dépensés'}${P.D.y ? '' : ' en ' + P.D.mon}, et là où ils sont partis`,
      80,
      1800,
    );
    return cv;
  }
  return {
    y: 2023,
    name: 'Affiche',
    cls: 'e23',
    big: 0.36,
    plus: {},
    fonts: ['850 40px "Archivo W"', '850 200px "Archivo W"'],
    pal,
    eng,
    png,
    page(s, P) {
      const D = P.D,
        id = s.id,
        y = D.y ? String(D.y) : null;
      s.D = D;
      if (id === 'open') {
        s.t = '';
        s.b = '';
        s.m = y
          ? `<div class="wgi"><span class="sr">${y}</span>${word(y.slice(0, 2), 0)}${word(y.slice(2), 1)}</div>`
          : `<div class="wgi"><span class="sr">${esc(P.name)}</span>${(wLines(P)[1] ? wLines(P) : [P.name, wPl(D.n, 'achat')]).map((x, i) => word(x, i)).join('')}</div>`;
      }
      if (id === 'total') {
        const t = wNb(Math.round(D.tot / 100).toLocaleString('fr-FR'));
        s.m = `<div class="wrot"><span class="sr">${wE(D.tot)}</span>${word(t, 0)}</div>`;
        s.t = '';
        s.b = `<p class="wside2">euros dépensés, soit ${wE(Math.round(D.tot / Math.max(1, D.span)))} par jour</p>`;
      }
      if (id === 'cats' || id === 'qg') {
        s.t = `<p class="wk">${id === 'cats' ? 'Là où part ton argent' : 'Chez qui tu le laisses'}</p>`;
        s.b = '';
        s.m = stack(s.v.n, s.v.L);
      }
      if (id === 'abos')
        s.b = `<div class="wab">${stack(
          D.subs.slice(0, 5).map(q => q.name),
          s.v.L,
        )}</div>`;
      if (id === 'mois') {
        s.m = '';
        s.b =
          letters(
            s.v.S,
            MN.map(m => m[0].toUpperCase()),
          ) + s.b.replace(/<div class="wm12">.*?<\/div>/, '');
      }
      if (id === 'jour') {
        s.b = `<div class="wnb">${word(String(s.v.d), 0)}</div>` + s.b;
      }
      if (id === 'nuits') {
        s.b = `<div class="wnb">${word(String(s.v.n), 0)}</div>` + s.b;
      }
      if (s.last) {
        s.t = '';
        s.m = '';
        s.b = `<div class="wfin">${fin(s, P)}</div>` + wAct('Garder mon affiche');
      }
    },
    hide(s, se, P) {
      se.querySelector('.wfin').innerHTML = fin(s, P);
    },
  };
})();
