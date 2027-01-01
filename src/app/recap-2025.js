// 2025, la lumière. Un champ lumineux qui dérive lentement, une couleur par écran, et les
// infos posées dans l'ombre.
// Un seul shader ; sans WebGL, des halos dessinés une fois. Les courbes sont des colonnes de
// lumière en HTML.
EDS[2025] = (() => {
  // Fond sombre teinté, trois lumières ; x, y : cadrage ; z : échelle ; h : hauteur où commence
  // l'ombre
  const K = {
    open: ['#0c0605', ['#e8400c', '#ff9a3d', '#ffe7c2'], 0, 0, 1.2, 0.36],
    total: ['#03060f', ['#0a4dff', '#28c0ff', '#e4fbff'], 2, 1, 1.05, 0.42],
    cats: ['#0d0409', ['#8a1238', '#f0522f', '#ffc79a'], 4, 3, 1.15, 0.62],
    qg: ['#04090a', ['#04675e', '#2fd3a0', '#f2ffdc'], 3.4, 6.2, 1.1, 0.62],
    mois: ['#0a0410', ['#c2185b', '#ff6f61', '#ffe0cf'], 1.2, 4.4, 1.1, 0.3],
    calme: ['#030b0c', ['#0b7285', '#8ce0d2', '#fffbe0'], 5.1, 2.2, 0.9, 0.4],
    semaine: ['#0b0702', ['#b45309', '#ffc02e', '#fff6cf'], 6.2, 0.8, 1.1, 0.3],
    jour: ['#0d0303', ['#c81e1e', '#ff7a45', '#fff0dc'], 0.6, 7.1, 1.2, 0.66],
    nuits: ['#02030d', ['#1a2a9c', '#6e8bff', '#ffe9c0'], 7.4, 3.3, 1.0, 0.6],
    abos: ['#040a04', ['#1b7a3a', '#a4e05a', '#fbffd9'], 2.6, 5.5, 1.1, 0.6],
    fin: ['#0a0507', ['#e8400c', '#ff8a5c', '#ffe9d0'], 1.7, 8.3, 1.15, 0.51],
  };
  const pal = s => {
    const k = K[s.id] || K.open;
    return { bg: k[0], ink: '#ffffff', k };
  };
  const VS = 'attribute vec2 v;void main(){gl_Position=vec4(v,0.,1.);}',
    FS = `precision highp float;uniform vec2 R;uniform float T;uniform vec3 g,a,b,d;uniform vec4 P;uniform vec3 M;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 u=gl_FragCoord.xy/R.x;vec2 q=u*P.z+P.xy;vec2 m=u-M.xy;q+=m*exp(-dot(m,m)*7.)*M.z*.9;
for(int i=1;i<6;i++){float k=float(i);q+=vec2(.42/k*sin(k*1.6*q.y+T+k),.38/k*cos(k*1.4*q.x-T*.8+k*1.7));}
float e=.5+.5*sin(q.x*1.7+q.y*1.1),n=.5+.5*sin(q.y*2.1-q.x*.7+1.3),y=gl_FragCoord.y/R.y,w=smoothstep(P.w-.34,P.w+.3,y);
vec3 c=g;c=mix(c,a,pow(e,1.5)*w);c=mix(c,b,pow(n,2.2)*w*.92);c=mix(c,d,pow(e*n,3.)*w*1.25);c+=a*exp(-dot(m,m)*16.)*M.z*.35;
c*=1.-.6*smoothstep(.7,.9,y)*step(.5,P.w);c+=(h(gl_FragCoord.xy+fract(T)*61.)-.5)*.045;gl_FragColor=vec4(c,1.);}`;
  const hx = x => wRGB(x).map(v => v / 255),
    par = p => ({ c: [hx(p.bg), ...p.k[1].map(hx)], P: p.k.slice(2) }),
    mixp = (A, B, t) => ({
      c: A.c.map((q, i) => q.map((v, j) => mixN(v, B.c[i][j], t))),
      P: A.P.map((v, i) => mixN(v, B.P[i], t)),
    });
  function glx(cv) {
    let gl = null;
    try {
      gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false });
    } catch (e) {}
    if (!gl) return null;
    const p = gl.createProgram();
    for (const [t, s] of [
      [gl.VERTEX_SHADER, VS],
      [gl.FRAGMENT_SHADER, FS],
    ]) {
      const o = gl.createShader(t);
      gl.shaderSource(o, s);
      gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) {
        if (!gl.isContextLost()) console.warn('lumière :', gl.getShaderInfoLog(o));
        return null;
      }
      gl.attachShader(p, o);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const l = gl.getAttribLocation(p, 'v');
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    const u = {};
    'R T g a b d P M'.split(' ').forEach(n => (u[n] = gl.getUniformLocation(p, n)));
    return {
      gl,
      draw(q, T, m) {
        gl.viewport(0, 0, cv.width, cv.height);
        gl.uniform2f(u.R, cv.width, cv.height);
        gl.uniform1f(u.T, T);
        gl.uniform3fv(u.g, q.c[0]);
        gl.uniform3fv(u.a, q.c[1]);
        gl.uniform3fv(u.b, q.c[2]);
        gl.uniform3fv(u.d, q.c[3]);
        gl.uniform4fv(u.P, q.P);
        gl.uniform3fv(u.M, m);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
    };
  }
  const halos = (c, p, W, H) => {
    c.fillStyle = p.bg;
    c.fillRect(0, 0, W, H);
    p.k[1].forEach((q, i) => {
      const x = W * [0.2, 0.85, 0.55][i],
        y = H * [0.2, 0.28, 0.12][i],
        r = W * [0.95, 0.8, 0.45][i],
        g = c.createRadialGradient(x, y, 0, x, y, r),
        v = wRGB(q);
      g.addColorStop(0, `rgba(${v},.95)`);
      g.addColorStop(1, `rgba(${v},0)`);
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
    });
    const g = c.createLinearGradient(0, H * 0.3, 0, H * 0.75);
    g.addColorStop(0, p.bg + '00');
    g.addColorStop(1, p.bg);
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  };
  function eng(el, cv, P, red) {
    const G = wKeep(cv, 'l25', glx),
      c = G ? null : cv.getContext('2d');
    if (G) cv = G.cv;
    let s = null,
      A = null,
      B = null,
      C = null,
      t0 = 0,
      cnt = () => 1,
      T = 0,
      last = 0,
      m = [0.5, 1, 0],
      ptr = null;
    const o = wLoop(
      cv,
      now => {
        const e0 = red ? 1e6 : now - t0,
          e = eIO(e0 / 1300);
        C = mixp(A, B, e);
        if (!red)
          T +=
            Math.min(60, last ? now - last : 16) *
            0.00016 *
            (1 + 3 * Math.sin(Math.PI * clamp01(e0 / 1300)));
        last = now;
        m[2] += ((ptr ? 1 : 0) - m[2]) * 0.08;
        if (ptr) {
          m[0] += (ptr.x / o.W - m[0]) * 0.14;
          m[1] += ((o.H - ptr.y) / o.W - m[1]) * 0.14;
        }
        if (G) G.draw(C, 1.4 + T, m);
        cnt(e0);
      },
      1.25,
    );
    return {
      show(i, d, se) {
        o.size();
        s = P[i];
        B = par(s.p);
        A = C || B;
        t0 = performance.now();
        cnt = wCount(se, red);
        if (c) {
          c.setTransform(o.k, 0, 0, o.k, 0, 0);
          halos(c, s.p, o.W, o.H);
        }
        o.go();
      },
      resize() {
        if (o.size() && c && s) {
          c.setTransform(o.k, 0, 0, o.k, 0, 0);
          halos(c, s.p, o.W, o.H);
        }
      },
      point(p) {
        ptr = p;
      },
      stats: () => ({ id: s.id, busy: !red && performance.now() - t0 < 1900, gl: G ? 1 : 0 }),
      stop() {
        o.stop();
        G?.rest();
      },
    };
  }
  async function png(F, P) {
    const W = 1080,
      H = 1920,
      cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const c = cv.getContext('2d'),
      G = wKeep(document.createElement('canvas'), 'l25p', glx);
    if (G) {
      G.cv.width = W;
      G.cv.height = H;
      G.draw(par(F.p), 2.2, [0.5, 1, 0]);
      c.drawImage(G.cv, 0, 0);
      G.rest();
    } else halos(c, F.p, W, H);
    wPosterText(
      c,
      F,
      P,
      '#fff',
      (z, w = 720) => `${w} ${z}px Inter,-apple-system,system-ui,sans-serif`,
    );
    return cv;
  }
  const cols = (S, n) => {
      const mx = Math.max(...S);
      return `<div class="wcol" style="--n:${S.length}">${S.map((v, i) => `<i class="${v === mx ? 'on' : ''}" style="--h:${((v / mx) * 100).toFixed(1)}%;--i:${i}"></i>`).join('')}</div>`;
    },
    tint = (p, i) => {
      const L = [p.k[1][2], p.k[1][1], p.k[1][0]].map(wRGB),
        f = (i / 4) * 2,
        a = Math.min(1, Math.floor(f)),
        q = L[a].map((v, j) => Math.round(mixN(v, L[a + 1][j], f - a)));
      return [`rgb(${q})`, q[0] * 0.3 + q[1] * 0.59 + q[2] * 0.11 > 150 ? p.bg : '#fff'];
    };
  return {
    y: 2025,
    name: 'Lumière',
    cls: 'e25',
    big: 0.215,
    plus: { sem: 1, calme: 1 },
    fonts: [],
    pal,
    eng,
    png,
    page(s, P) {
      if (s.id === 'open') {
        s.b =
          wTitle(P, 0.32) +
          `<p>${P.D.y ? 'Ton année' : 'Ton mois'} en argent, ${wPl(P.D.n, 'achat')}</p>`;
        s.t = '';
      }
      if (s.id === 'total') {
        s.b = s.t + s.b;
        s.t = '';
      }
      if (s.id === 'mois' || s.id === 'semaine') s.b = cols(s.v.S) + s.b;
      if (s.id === 'calme') {
        s.b = s.t + s.b;
        s.t = '';
      }
      if (s.id === 'cats' || s.id === 'qg') {
        let i = 0;
        s.b = s.b.replace(/<i data-l/g, () => {
          const [a, b] = tint(s.p, i++);
          return `<i style="background:${a};color:${b}" data-l`;
        });
      }
      if (s.last) {
        s.t = wTitle(P, 0.2);
        s.b = wEndTxt(s, P) + wAct('Garder mon récap');
      }
    },
    hide: wEndHide,
  };
})();
