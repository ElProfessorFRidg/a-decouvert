// 2024, les rubans. Cinq larges bandes d'une seule teinte par écran, les mêmes du début à la
// fin :
// elles se plient pour devenir les barres, la courbe des mois, les anneaux du duo, la lune.
// Canevas 2D, par tronçons, pour que les croisements passent vraiment dessus et dessous.
EDS[2024] = (() => {
  const NP = 321,
    ST = 4;
  // Fond, encre, cinq tons du plus clair au plus foncé
  const PK = {
    open: ['#e5391f', '#ffffff', ['#ffb49c', '#ff8463', '#ffdccf', '#b7200b', '#7d1204']],
    total: ['#0b2c8f', '#ffffff', ['#9cc4ff', '#5b8dff', '#dbe8ff', '#2f5fe6', '#071a57']],
    cats: ['#f3b61f', '#2a1200', ['#2a1200', '#a83c00', '#e2711d', '#fbd98a', '#fff3d2']],
    qg: ['#0f5a43', '#f1fff4', ['#f1fff4', '#a8e6b4', '#5cc48a', '#1f8a63', '#073526']],
    mois: ['#f7c6d9', '#46051f', ['#8c0f3c', '#d42a62', '#ff7a9f', '#fff0f5', '#ffa3bf']],
    duo: ['#ffe3b0', '#331400', ['#b63a00', '#ff7a1f', '#ffb347', '#12357a', '#4f86e8']],
    heure: ['#0d3b46', '#eafcff', ['#e4fbff', '#8fdbe8', '#3fa9bd', '#1c7285', '#062129']],
    jour: ['#ff7a2f', '#2b0c00', ['#fff0e2', '#ffc79c', '#7a1f00', '#b83a08', '#3d0f00']],
    nuits: ['#101131', '#f2f0ff', ['#ffe7ad', '#ffc65c', '#f08a3c', '#b6502f', '#5f2a35']],
    abos: ['#c9dcff', '#071c52', ['#0b2f9c', '#2f62e8', '#7ea6ff', '#f4f8ff', '#a5c1ff']],
    fin: ['#0e5a43', '#ffffff', ['#c4f3cd', '#74d49a', '#ecfcea', '#1f8a63', '#063526']],
  };
  const pal = s => {
    const k = PK[s.id] || PK.open;
    return { bg: k[0], ink: k[1], b: k[2] };
  };
  // Ligne brisée aux coins arrondis : [x, y, rayon]
  const poly = (P, st = 2.5) => {
    const o = [],
      to = (x, y) => {
        const l = o[o.length - 1];
        if (!l) {
          o.push([x, y]);
          return;
        }
        const d = Math.hypot(x - l[0], y - l[1]),
          n = Math.max(1, Math.ceil(d / st));
        for (let i = 1; i <= n; i++)
          o.push([l[0] + ((x - l[0]) * i) / n, l[1] + ((y - l[1]) * i) / n]);
      };
    P.forEach((p, i) => {
      const a = P[i - 1],
        b = P[i + 1];
      if (!a || !b || !p[2]) {
        to(p[0], p[1]);
        return;
      }
      const ux = a[0] - p[0],
        uy = a[1] - p[1],
        vx = b[0] - p[0],
        vy = b[1] - p[1],
        lu = Math.hypot(ux, uy),
        lv = Math.hypot(vx, vy);
      if (!lu || !lv) return;
      const co = (ux * vx + uy * vy) / lu / lv,
        ph = Math.acos(Math.max(-1, Math.min(1, co)));
      if (ph > 3.1) {
        to(p[0], p[1]);
        return;
      }
      const end = q => q === 0 || q === P.length - 1,
        d = Math.min(
          p[2] / Math.tan(ph / 2),
          lu * (end(i - 1) ? 1 : 0.5),
          lv * (end(i + 1) ? 1 : 0.5),
        ),
        r = d * Math.tan(ph / 2),
        bx = ux / lu + vx / lv,
        by = uy / lu + vy / lv,
        bl = Math.hypot(bx, by),
        h = r / Math.sin(ph / 2),
        cx = p[0] + (bx / bl) * h,
        cy = p[1] + (by / bl) * h,
        x0 = p[0] + (ux / lu) * d,
        y0 = p[1] + (uy / lu) * d,
        x1 = p[0] + (vx / lv) * d,
        y1 = p[1] + (vy / lv) * d;
      to(x0, y0);
      let a0 = Math.atan2(y0 - cy, x0 - cx),
        da = Math.atan2(y1 - cy, x1 - cx) - a0;
      while (da > Math.PI) da -= 2 * Math.PI;
      while (da < -Math.PI) da += 2 * Math.PI;
      const n = Math.max(2, Math.ceil((Math.abs(da) * r) / st));
      for (let k = 1; k <= n; k++)
        o.push([cx + Math.cos(a0 + (da * k) / n) * r, cy + Math.sin(a0 + (da * k) / n) * r]);
    });
    return o;
  };
  const arc = (cx, cy, r, a0, a1, n = 90) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = a0 + ((a1 - a0) * i) / n;
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    });
  const len = L => {
    let s = 0;
    for (let i = 1; i < L.length; i++)
      s += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]);
    return s;
  };
  const resample = (L, n, out, at) => {
    const T = len(L) || 1;
    let j = 1,
      acc = 0,
      seg = L.length > 1 ? Math.hypot(L[1][0] - L[0][0], L[1][1] - L[0][1]) : 0;
    for (let i = 0; i < n; i++) {
      const d = (T * i) / (n - 1);
      while (j < L.length - 1 && acc + seg < d) {
        acc += seg;
        j++;
        seg = Math.hypot(L[j][0] - L[j - 1][0], L[j][1] - L[j - 1][1]);
      }
      const f = seg ? Math.min(1, (d - acc) / seg) : 0,
        a = L[j - 1] || L[0],
        b = L[j] || a;
      out.x[at + i] = a[0] + (b[0] - a[0]) * f;
      out.y[at + i] = a[1] + (b[1] - a[1]) * f;
    }
  };
  const mk = () => ({
    x: new Float32Array(NP),
    y: new Float32Array(NP),
    f: new Float32Array(NP).fill(1),
    z: new Float32Array(NP),
    k: new Uint8Array(NP),
    w: 0,
  });
  // Tracés → un ruban : les points sont répartis selon la longueur, par paquets entiers de
  // tronçons
  const track = (S, w) => {
    const o = mk(),
      L = S.map(len),
      T = L.reduce((a, b) => a + b, 0),
      K = (NP - 1) / ST;
    let left = K,
      at = 0;
    S.forEach((s, i) => {
      const k =
        i === S.length - 1
          ? left
          : Math.max(1, Math.min(left - (S.length - 1 - i), Math.round((K * L[i]) / T)));
      left -= k;
      const n = k * ST + (i === S.length - 1 ? 1 : 0);
      resample(s, n, o, at);
      if (i) o.k[at] = 1;
      at += n;
    });
    o.w = w;
    return o;
  };
  // Un tracé central → cinq bandes côte à côte ; taper(u) amincit le faisceau
  const bundle = (S, bw, taper) => {
    const c = track(S, bw),
      B = Array.from({ length: 5 }, mk);
    for (let i = 0; i < NP; i++) {
      let a = i ? i - 1 : i,
        b = i < NP - 1 ? i + 1 : i;
      if (c.k[i]) a = i;
      if (c.k[b]) b = i;
      const dx = c.x[b] - c.x[a],
        dy = c.y[b] - c.y[a],
        l = Math.hypot(dx, dy) || 1,
        k = taper ? taper(i / (NP - 1)) : 1;
      for (let q = 0; q < 5; q++) {
        const o = (q - 2) * bw * k;
        B[q].x[i] = c.x[i] - (dy / l) * o;
        B[q].y[i] = c.y[i] + (dx / l) * o;
        B[q].f[i] = k;
        B[q].k[i] = c.k[i];
      }
    }
    B.forEach(b => (b.w = bw * 1.02));
    return B;
  };
  const smooth = (Y, X) => {
    const n = Y.length,
      m = [],
      o = [];
    for (let i = 0; i < n; i++)
      m[i] =
        i === 0 || i === n - 1
          ? 0
          : (Y[i + 1] - Y[i]) * (Y[i] - Y[i - 1]) <= 0
            ? 0
            : (Y[i + 1] - Y[i - 1]) / 2;
    for (let i = 0; i < n - 1; i++)
      for (let k = 0; k < 16; k++) {
        const t = k / 16,
          a = t * t * t,
          b = t * t;
        o.push([
          X[i] + (X[i + 1] - X[i]) * t,
          (2 * a - 3 * b + 1) * Y[i] +
            (a - 2 * b + t) * m[i] +
            (3 * b - 2 * a) * Y[i + 1] +
            (a - b) * m[i + 1],
        ]);
      }
    o.push([X[n - 1], Y[n - 1]]);
    return o;
  };
  const fan = (pts, bw) => Array.from({ length: 5 }, (_, b) => track([pts(b)], bw));
  const U = (w, h) => Math.min(w, h * 0.56);
  const away = (w, h) =>
    track(
      [
        poly([
          [w * 1.25, h * 0.4],
          [w * 1.4, h * 0.4],
        ]),
      ],
      1,
    );
  function shape(s, w, h, t, b, se) {
    const u = U(w, h),
      H = b - t,
      v = s.v,
      cap = q => q;
    if (s.id === 'open') {
      const bw = Math.min(w * 0.115, h * 0.055),
        R = h * 0.33,
        y = h * 0.11,
        x0 = w * 0.14,
        L = [];
      const P = [];
      for (let i = 0; i <= 20; i++) P.push([-w * 0.3 + ((x0 + w * 0.3) * i) / 20, y + bw * 2.5]);
      const r = R - bw * 2.5;
      arc(x0, y + R, r, -Math.PI / 2, 0, 70).forEach(q => P.push(q));
      const r2 = w * 1.12 - (x0 + r),
        cx = x0 + r + r2;
      arc(cx, y + R, r2, Math.PI, Math.PI / 2, 60).forEach(q => P.push(q));
      P.push([w * 1.4, y + R + r2]);
      return { B: bundle([P], bw) };
    }
    if (s.id === 'total') {
      const bw = Math.min(w * 0.088, H * 0.075),
        R = Math.min(w * 0.53, H * 0.46),
        r = R - bw * 2.5,
        cx = w * 0.5,
        yb = b - bw * 0.4,
        P = [];
      for (let i = 0; i <= 20; i++) P.push([-w * 0.3 + ((cx + w * 0.3) * i) / 20, yb - bw * 2.5]);
      arc(cx, yb - bw * 2.5 - r, r, Math.PI / 2, -Math.PI * 1.5, 120).forEach((q, i) => P.push(q));
      for (let i = 1; i <= 20; i++) P.push([cx + ((w * 1.3 - cx) * i) / 20, yb - bw * 2.5]);
      return { B: bundle([P], bw) };
    }
    if (v.L && (s.id === 'cats' || s.id === 'qg' || s.id === 'abos')) {
      const sg = se.closest('.wstage'),
        st = sg.getBoundingClientRect(),
        z = st.width / sg.clientWidth || 1,
        mx = Math.max(...v.L);
      const E = [...se.querySelectorAll('.wrb')];
      return {
        B: Array.from({ length: 5 }, (_, i) => {
          const e = E[i];
          if (!e || !e.offsetHeight) return away(w, h);
          const r = e.getBoundingClientRect(),
            rh = r.height / z,
            y = (r.top - st.top) / z + rh / 2,
            x = 24 + (w - 48) * Math.max(0.03, v.L[i] / mx);
          return track(
            [
              poly([
                [-w * 0.2, y],
                [x, y],
              ]),
            ],
            rh,
          );
        }),
      };
    }
    if (s.id === 'mois') {
      const M = v.S,
        mx = Math.max(...M),
        X = M.map((_, i) => 24 + ((w - 48) * (i + 0.5)) / 12),
        bw = Math.min(u * 0.085, H * 0.075),
        xs = [-w * 0.15, ...X, w * 1.15];
      return {
        B: Array.from({ length: 5 }, (_, q) => {
          const Y = M.map(m =>
            mixN(
              b - bw * 0.1 - (4 - q) * bw * 0.96 - bw / 2,
              t + bw * 0.7 + q * bw * 1.05,
              (m / mx) * (1 - q * 0.09),
            ),
          );
          return track([smooth([Y[0], ...Y, Y[11]], xs)], bw);
        }),
      };
    }
    if (s.id === 'heure') {
      const V = v.S,
        sm = V.map((x, i) => (x * 2 + (V[i - 1] || 0) + (V[i + 1] || 0)) / 4),
        mx = Math.max(...sm),
        bw = Math.min(u * 0.085, w * 0.085),
        Y = sm.map((_, i) => mixN(t, h * 1.0, (i + 0.5) / 24));
      return {
        B: Array.from({ length: 5 }, (_, q) => {
          const X = sm.map(m =>
            mixN(
              w * 0.2 + bw / 2 + (4 - q) * bw * 0.96,
              w * 0.985 - bw * 0.5 - q * bw * 1.1,
              (m / mx) * (1 - q * 0.09),
            ),
          );
          return track(
            [
              smooth([X[0], ...X, X[23]], [-h * 0.1, ...Y, h * 1.12])
                .filter(p => p[0] > t - 2)
                .map(p => [p[1], p[0]]),
            ],
            bw,
          );
        }),
        hr: [t, h],
      };
    }
    if (s.id === 'duo') {
      const R = Math.min(w * 0.285, H * 0.3),
        bw = R * 0.15,
        cx = w / 2,
        cy = t + H * 0.5,
        dx = R * 0.5,
        dy = R * 0.44,
        B = [];
      for (let i = 0; i < 5; i++) {
        const one = i < 3,
          c = one ? [cx - dx, cy - dy] : [cx + dx, cy + dy],
          r = R - (one ? i : i - 3) * bw,
          o = track(
            [arc(c[0], c[1], r, one ? 0.6 : 3.7, (one ? 0.6 : 3.7) + Math.PI * 2.02, 120)],
            bw * 1.02,
          );
        if (!one)
          for (let k = 0; k < NP; k++)
            o.z[k] = -(o.x[k] - cx) * dy + (o.y[k] - cy) * dx > 0 ? 2 : -2;
        B.push(o);
      }
      return { B };
    }
    if (s.id === 'jour') {
      const bw = Math.min(w * 0.105, H * 0.11),
        cx = w / 2,
        g = bw,
        bt = b + u * 0.02;
      return {
        B: [0, 1, 2, 3, 4].map(i => {
          const x = cx + (i - 2) * g,
            k = i < 2 ? -1 : 1,
            q = i === 0 || i === 4 ? 0.17 : 0.37;
          if (i === 2)
            return track(
              [
                poly([
                  [x, h + 40],
                  [x, t + bw * 0.3],
                ]),
              ],
              bw,
            );
          const d = w * q,
            yt = t + (q < 0.2 ? H * 0.42 : H * 0.06) + bw / 2;
          return track(
            [
              poly([
                [x, h + 40],
                [x, yt, d / 2],
                [x + k * d, yt, d / 2],
                [x + k * d, bt],
              ]),
            ],
            bw,
          );
        }),
        clip: bt,
      };
    }
    if (s.id === 'nuits') {
      const R = Math.min(w * 0.36, H * 0.4),
        bw = R * 0.19,
        cx = w * 0.44,
        cy = t + H * 0.49;
      return {
        B: bundle([arc(cx, cy, R, -Math.PI * 0.33, -Math.PI * 1.67, 140)], bw, q =>
          Math.max(0.04, Math.sin(Math.PI * q) ** 0.8),
        ),
        stars: Math.min(48, v.n),
      };
    }
    const R = Math.min(w * 0.56, H * 0.5),
      bw = R * 0.2,
      cy = t + H * 0.46;
    return {
      B: Array.from({ length: 5 }, (_, i) =>
        track([arc(w * 1.0, cy, R - (i + 0.5) * bw, Math.PI * 0.5, Math.PI * 1.5, 100)], bw * 1.02),
      ),
    };
  }
  // Dessin d'un faisceau
  const K = (NP - 1) / ST,
    ord = Array.from({ length: K }, (_, i) => i);
  function paint(c, A, cols, bg, gap, lk, puls, pc, pw) {
    /* A : bandes {x,y,f,z,w} ; un tronçon après l'autre, bandes extérieures cernées de fond */
    let zz = false;
    for (let b = 0; b < 5 && !zz; b++)
      for (let i = 0; i < NP; i += ST)
        if (A[b].z[i]) {
          zz = true;
          break;
        }
    c.lineJoin = 'round';
    c.lineCap = 'butt';
    const seg = (B, j, add, col) => {
      const e = Math.min(NP - 1, j * ST + ST);
      let s = j * ST;
      if (!add && s && !B.k[s] && Math.hypot(B.x[s] - B.x[s - 1], B.y[s] - B.y[s - 1]) <= lk) s--;
      let wd = (B.w * (B.f[s] + B.f[e])) / 2;
      if (wd < 0.15) return;
      c.lineWidth = wd + add;
      c.strokeStyle = col;
      c.beginPath();
      let px = B.x[s],
        py = B.y[s],
        qx = B.x[s + 1],
        qy = B.y[s + 1],
        l = Math.hypot(qx - px, qy - py) || 1;
      c.moveTo(px, py);
      for (let i = s + 1; i <= e; i++) {
        if (B.k[i] || Math.hypot(B.x[i] - B.x[i - 1], B.y[i] - B.y[i - 1]) > lk) break;
        c.lineTo(B.x[i], B.y[i]);
      }
      c.stroke();
    };
    const one = (j, b0, b1) => {
      if (gap) {
        seg(A[b0], j, gap * 2, bg);
        if (b1 > b0) seg(A[b1 - 1], j, gap * 2, bg);
      }
      for (let b = b0; b < b1; b++) seg(A[b], j, 0, cols[b]);
      if (puls && j)
        for (let b = b0; b < b1; b++) {
          const B = A[b],
            P = puls[b];
          if (B.w > pw) continue;
          for (let q = 0; q < P.length; q++) {
            const u = P[q];
            if (u < (j - 1) * ST || u >= j * ST) continue;
            const i = Math.floor(u),
              f = u - i,
              hx = mixN(B.x[i], B.x[i + 1], f),
              hy = mixN(B.y[i], B.y[i + 1], f),
              w = B.w * B.f[i];
            if (w < 3 || Math.hypot(B.x[i + 1] - B.x[i], B.y[i + 1] - B.y[i]) > lk) continue;
            let d = 0,
              x = hx,
              y = hy;
            c.lineCap = 'round';
            c.lineWidth = w * 0.3;
            c.strokeStyle = pc[b];
            c.beginPath();
            c.moveTo(hx, hy);
            for (let k = i, g = 0; k >= 0 && g < 14 && d < w * 1.1; k--, g++) {
              const l = Math.hypot(x - B.x[k], y - B.y[k]);
              if (l > lk) break;
              d += l;
              x = B.x[k];
              y = B.y[k];
              c.lineTo(x, y);
            }
            c.stroke();
            c.lineCap = 'butt';
          }
        }
    };
    if (!zz) {
      for (let j = 0; j < K; j++) one(j, 0, 5);
      return;
    }
    const J = [];
    for (let b = 0; b < 5; b++) for (let j = 0; j < K; j++) J.push([A[b].z[j * ST], j, b]);
    J.sort(
      (a, z) => a[0] - z[0] || (a[0] ? a[2] - z[2] || a[1] - z[1] : a[2] - z[2] || a[1] - z[1]),
    ); /* Les anneaux entrelacés : passe du dessous, du milieu, du dessus */
    let i = 0;
    while (i < J.length) {
      let k = i;
      while (k < J.length && J[k][0] === J[i][0]) k++;
      for (let q = i; q < k; q++) seg(A[J[q][2]], J[q][1], gap * 2, bg);
      for (let q = i; q < k; q++) seg(A[J[q][2]], J[q][1], 0, cols[J[q][2]]);
      i = k;
    }
  }
  const mixc = (a, b, t) => {
    const x = wRGB(a),
      y = wRGB(b);
    return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`;
  };
  const star = (c, x, y, r) => {
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 - Math.PI / 2,
        q = i & 1 ? r * 0.3 : r;
      c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    c.fill();
  };
  function eng(el, cv, P, red) {
    const c = cv.getContext('2d'),
      cur = Array.from({ length: 5 }, mk),
      src = Array.from({ length: 5 }, mk);
    let L = null,
      s = null,
      old = null,
      t0 = 0,
      cnt = () => 1,
      ptr = null,
      pf = 0,
      px = 0,
      py = 0,
      dir = 1,
      zn = [0, 0];
    const DU = 1200,
      LAG = 0.38;
    const o = wLoop(cv, now => {
      const { W, H, k } = o,
        e0 = red ? 1e6 : now - t0,
        p = s.p,
        q = (old || s).p,
        wt = e0 / 760;
      c.setTransform(k, 0, 0, k, 0, 0);
      c.fillStyle = wt >= 1 ? p.bg : q.bg;
      c.fillRect(0, 0, W, H);
      // La nouvelle couleur entre par cinq bandes, dans ses propres tons
      if (wt < 1)
        [...p.b, p.bg].forEach((col, i) => {
          const e = eIO(clamp01((wt - i * 0.045) / 0.72)),
            x = dir > 0 ? W * (1 - e) : 0;
          c.fillStyle = col;
          c.fillRect(x, 0, W * e, H);
        });
      const T = red ? 1 : clamp01(e0 / DU),
        am = red || (s.v.L && s.id !== 'jour') ? 0 : W * (s.last ? 0.0007 : 0.0022),
        WA = (Math.PI * 6) / (NP - 1);
      pf += ((ptr ? 1 : 0) - pf) * 0.12;
      if (ptr) {
        px += (ptr.x - px) * 0.25;
        py += (ptr.y - py) * 0.25;
      }
      for (let b = 0; b < 5; b++) {
        const A = src[b],
          B = L.B[b],
          Z = cur[b];
        for (let i = 0; i < NP; i++) {
          const u = dir > 0 ? i / (NP - 1) : 1 - i / (NP - 1),
            e = T >= 1 ? 1 : eIO(clamp01((T - u * LAG * 0.8 - b * 0.015) / (1 - LAG)));
          let x = mixN(A.x[i], B.x[i], e),
            y = mixN(A.y[i], B.y[i], e);
          if (am) {
            x += Math.sin(i * WA - now * 0.0011) * am;
            y += Math.cos(i * WA - now * 0.0009) * am;
          }
          if (pf > 0.01) {
            const dx = x - px,
              dy = y - py,
              l = Math.hypot(dx, dy) || 1,
              R = W * 0.32;
            if (l < R) {
              const g = (1 - l / R) ** 2 * R * 0.3 * pf;
              x += (dx / l) * g;
              y += (dy / l) * g;
            }
          }
          Z.x[i] = x;
          Z.y[i] = y;
          Z.f[i] = mixN(A.f[i], B.f[i], e);
          Z.z[i] = e > 0.6 ? B.z[i] : 0;
          Z.k[i] = T < 0.5 ? A.k[i] : B.k[i];
        }
        Z.w = mixN(A.w, B.w, T >= 1 ? 1 : eIO(T * 1.1));
      }
      if (L.stars) {
        const r = wRnd(31);
        for (let i = 0; i < L.stars; i++) {
          const x = W * (0.05 + 0.9 * r()),
            y = mixN(zn[0], zn[1], r()),
            z = W * (0.007 + 0.011 * r()),
            e = eOut((e0 - 500 - i * 35) / 500);
          c.fillStyle = p.ink;
          if (e > 0) star(c, x, y, z * e * (0.8 + 0.2 * Math.sin(now * 0.0016 + i * 2)));
        }
      }
      const cm = clamp01((wt - 0.15) / 0.5),
        cols = cm >= 1 ? p.b : p.b.map((z, i) => mixc(q.b[i], z, cm)),
        clip = L.clip && T > 0.55;
      if (clip) {
        c.save();
        c.beginPath();
        c.rect(0, 0, W, L.clip);
        c.clip();
      }
      paint(
        c,
        cur,
        cols,
        p.bg,
        L.B[0].z.some?.(z => z) || L.B[3].z.some(z => z)
          ? W * 0.008 * clamp01((wt - 0.8) / 0.2)
          : 0,
        W * 0.16,
      );
      if (clip) c.restore();
      cnt(e0);
    });
    const lay = se => {
      zn = wZone(se, o.W, o.H);
      const q = shape(s, o.W, o.H, zn[0], zn[1], se);
      const d = se.querySelector('.whrs');
      if (d && q.hr) {
        d.style.cssText = `top:${q.hr[0]}px;height:${q.hr[1] - q.hr[0]}px`;
      }
      return q;
    };
    return {
      show(i, d, se) {
        o.size();
        const f = !s;
        old = s;
        s = P[i];
        dir = d;
        if (L)
          for (let b = 0; b < 5; b++) {
            src[b].x.set(cur[b].x);
            src[b].y.set(cur[b].y);
            src[b].f.set(cur[b].f);
            src[b].k.set(cur[b].k);
            src[b].w = cur[b].w;
          }
        L = lay(se);
        if (f)
          for (let b = 0; b < 5; b++) {
            const B = L.B[b];
            for (let k = 0; k < NP; k++) {
              src[b].x[k] = B.x[k] - o.W * 1.2;
              src[b].y[k] = B.y[k];
              src[b].f[k] = 1;
            }
            src[b].w = B.w;
          }
        t0 = performance.now();
        cnt = wCount(se, red);
        o.go();
      },
      resize(se) {
        if (o.size() && s && o.W) {
          L = lay(se);
          t0 = -1e9;
        }
      },
      point(p) {
        if (p && !ptr) {
          px = p.x;
          py = p.y;
        }
        ptr = p;
      },
      stats: () => ({ id: s.id, busy: !red && performance.now() - t0 < 1800 }),
      stop: o.stop,
    };
  }
  const FF = (px, w = 830) => `${w} ${px}px "Mona W",Inter,system-ui,sans-serif`;
  async function png(F, P) {
    const W = 1080,
      H = 1920,
      cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const c = cv.getContext('2d'),
      p = F.p;
    c.fillStyle = p.bg;
    c.fillRect(0, 0, W, H);
    const L = shape({ id: 'fin', v: {} }, W, H, P.D.y ? 360 : 560, 1190);
    paint(c, L.B, p.b, p.bg, 0, W * 0.16);
    wPosterText(c, F, P, p.ink, FF);
    return cv;
  }
  const rows = s =>
    `<ol class="wrs">${s.v.L.slice(0, 5)
      .map(
        (v, i) =>
          `<li style="--i:${i}"><b>${esc(s.v.n ? s.v.n[i] : s.n[i])}</b><small>${s.v.N ? s.v.N[i] + ' fois' : ''}</small><em>${wE(v)}</em><span class="wrb"></span></li>`,
      )
      .join('')}</ol>`;
  return {
    y: 2024,
    name: 'Rubans',
    cls: 'e24',
    big: 0.21,
    plus: { duo: 1, heure: 1 },
    fonts: ['760 40px "Mona W"', '520 16px "Mona W"', '840 90px "Mona W"'],
    pal,
    eng,
    png,
    page(s, P) {
      if (s.id === 'open') {
        s.b =
          wTitle(P, 0.3) +
          `<p>${P.D.y ? 'Ton année' : 'Ton mois'} en argent, ${wPl(P.D.n, 'achat')}</p>`;
        s.t = '';
      }
      if (s.id === 'total') {
        s.t += s.b;
        s.b = '';
      }
      if (s.id === 'cats' || s.id === 'qg') s.b = rows(s);
      if (s.id === 'abos') {
        s.v.n = P.D.subs.map(q => q.name);
        s.b = rows(s);
      }
      if (s.id === 'heure') {
        s.t += s.b;
        s.b = '';
        s.m = `<div class="whrs">${[0, 6, 12, 18].map(h => `<i style="top:${(h / 24) * 100}%">${h} h</i>`).join('')}</div>`;
      }
      if (s.last) {
        s.t = wTitle(P, 0.2);
        s.b = wEndTxt(s, P) + wAct('Garder mon récap');
      }
    },
    hide: wEndHide,
  };
})();
