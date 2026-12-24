// 2026, le billet. Chaque écran est une plaque d'impression : une couleur, un motif gravé
// calculé sur les dépenses.
// À la fin, tout s'imprime sur un billet qu'on garde. 150 lignes tracées par WebGL 2 (cinq
// groupes de trente),
// qui se déforment d'un motif au suivant. Sans WebGL 2 : les mêmes tracés, immobiles, en 2D.
EDS[2026] = (() => {
  const K = {
    open: ['#ff4f2e', '#ffffff', ['#ffe4d8']],
    total: ['#1b36f5', '#ffffff', ['#9fd0ff']],
    cats: ['#ffcf3f', '#2a1500', ['#b23a00', '#b23a00', '#b23a00', '#b23a00', '#b23a00']],
    devine: ['#0f5b43', '#effff2', ['#a9ecb0']],
    qg: ['#f6c3e6', '#3d0327', ['#d6126c']],
    mois: ['#c6f0ad', '#062e1b', ['#0a7a49']],
    duo: ['#ffd3b5', '#3a1000', ['#e23f12', '#1b36f5']],
    semaine: ['#cfe0ff', '#06184f', ['#1b36f5']],
    heure: ['#ff8f2e', '#2a0d00', ['#7d1f00']],
    jour: ['#a3122f', '#fff0ea', ['#ffa597']],
    calme: ['#d9f3e4', '#04352a', ['#078a68']],
    nuits: ['#0d1233', '#f3f1ff', ['#8ea2ff', '#ffd98a']],
    abos: ['#ffe08a', '#2d1a00', ['#c06a00']],
    fin: ['#0c4a35', '#eafff0', ['#2f8f66']],
  };
  const pal = s => {
    const k = K[s.id] || K.open;
    return { bg: k[0], ink: k[1], l: k[2] };
  };
  const G5 = 5,
    LN = 30,
    SEG = 640;
  // Motifs
  // a:(…) b:(…,type). Types : 0 rosace, 1 vagues, 2 relief d'une série, 3 cadran, 4 tresse, 5
  // arcs
  const off = () => ({ a: [-900, -900, 1, 2], b: [8, 1, 0.1, 0] });
  function motif(s, w, h, t, b) {
    const u = Math.min(w, h * 0.54),
      v = s.v,
      H = b - t,
      g = [],
      d = new Float32Array(24),
      ro = (x, y, R, L) =>
        L.forEach(q => g.push({ a: [x, y, R * q[0], R * q[1]], b: [q[2], q[3], q[4], 0] }));
    let z = [0, t, w, b],
      lw = 0.8;
    const set = S => {
      const mx = Math.max(...S, 1e-9);
      for (let i = 0; i < 24; i++) d[i] = S.length > i ? S[i] / mx : 0;
    };
    if (s.D.months) set(s.D.months);
    if (s.id === 'open') {
      const R = Math.min(w * 0.86, h * 0.42);
      ro(w * 0.7, Math.min(h * 0.4, b - R * 0.93), R, [
        [0.74, 1, 24, -2, 0.16],
        [0.53, 0.79, 24, 1, -0.12],
        [0.35, 0.57, 16, 2, 0.16],
        [0.17, 0.38, 16, 1, -0.2],
        [0.05, 0.19, 8, 1, 0.25],
      ]);
    } else if (s.id === 'total') {
      for (let i = 0; i < 5; i++)
        g.push({
          a: [mixN(t, b, 0.55), Math.min(H * 0.42, u * 0.55), (390 / w) * 1.1, 0],
          b: [0, 0, 0, 1],
        });
    } else if (s.id === 'cats' || s.id === 'abos') {
      const L = v.L,
        n = L.length,
        gap = Math.min(H / Math.max(n, 3), u * 0.19),
        y0 = t + (H - gap * n) / 2 + gap / 2;
      for (let i = 0; i < 5; i++)
        g.push(
          L[i] != null
            ? {
                a: [-6, y0 + i * gap, (w + 12) * Math.max(0.05, (L[i] / L[0]) * 0.96), gap * 0.72],
                b: [(u / 390) * 1, i * 1.7, 0.7, 4],
              }
            : off(),
        );
    } else if (s.id === 'devine') {
      const R = Math.min(w * 0.4, H * 0.46);
      ro(w / 2, t + H / 2, R, [
        [0.72, 1, 19, 1, 0.1],
        [0.5, 0.76, 19, 2, -0.1],
        [0.32, 0.54, 11, 1, 0.16],
        [0.16, 0.36, 11, 2, -0.2],
        [0.04, 0.18, 5, 1, 0.2],
      ]);
    } else if (s.id === 'qg') {
      const n = Math.max(6, Math.min(36, Math.round(Math.sqrt(v.N[0]) * 2))),
        R = Math.min(u * 0.56, H * 0.56);
      ro(w * 0.74, t + H * 0.54, R, [
        [0.76, 1, n, -2, 0.1],
        [0.55, 0.8, n, 1, -0.12],
        [0.36, 0.6, Math.round(n * 0.66), 2, 0.14],
        [0.18, 0.4, Math.round(n * 0.5), 1, -0.16],
        [0.05, 0.21, Math.max(5, Math.round(n * 0.3)), 1, 0.2],
      ]);
    } else if (s.id === 'mois' || s.id === 'semaine') {
      set(v.S);
      z = [24, t + H * 0.04, w - 24, b + u * 0.03];
      for (let i = 0; i < 5; i++) g.push({ a: [v.S.length, 0, 0, 0], b: [0, 0, 0, 2] });
      lw = 0.85;
    } else if (s.id === 'heure') {
      set(v.S);
      const R = Math.min(w * 0.47, H * 0.5);
      for (let i = 0; i < 5; i++) g.push({ a: [w / 2, t + H * 0.5, R * 0.44, R], b: [0, 0, 0, 3] });
    } else if (s.id === 'duo') {
      const R = Math.min(w * 0.3, H * 0.36),
        y = t + H / 2;
      ro(w / 2 - R * 0.62, y - R * 0.2, R, [
        [0.7, 1, 18, 2, 0.12],
        [0.36, 0.76, 18, 1, -0.12],
        [0.06, 0.4, 9, 1, 0.16],
      ]);
      ro(w / 2 + R * 0.62, y + R * 0.2, R, [
        [0.6, 1, 14, 2, -0.12],
        [0.1, 0.66, 14, 1, 0.12],
      ]);
    } else if (s.id === 'jour') {
      const R = Math.min(w * 0.6, H * 0.52);
      ro(w * 0.7, t + H * 0.52, R, [
        [0.7, 1, Math.max(5, v.n * 3), -2, 0.1],
        [0.48, 0.76, Math.max(5, v.n * 3), 1, -0.1],
        [0.3, 0.54, Math.max(4, v.n * 2), 1, 0.14],
        [0.14, 0.34, Math.max(3, v.n), 1, -0.18],
        [0.02, 0.16, Math.max(3, v.n), 1, 0.2],
      ]);
    } else if (s.id === 'calme') {
      for (let i = 0; i < 5; i++)
        g.push({ a: [t + H * (0.3 + i * 0.1), u * 0.035 * (1 + i * 0.3), 1, 0], b: [0, i, 0, 5] });
      lw = 0.8;
    } else if (s.id === 'nuits') {
      const R = Math.min(w * 0.4, H * 0.5),
        x = w * 0.62,
        y = t + H * 0.48,
        n = Math.max(5, Math.min(40, v.n));
      ro(x, y, R, [
        [0.74, 1, n, 2, 0.08],
        [0.5, 0.78, n, 1, -0.1],
      ]);
      ro(x, y, R, [
        [0.3, 0.54, Math.max(5, n >> 1), 1, 0.12],
        [0.14, 0.34, Math.max(4, n >> 1), 2, -0.14],
        [0.02, 0.17, 5, 1, 0.2],
      ]);
    } else {
      const R = Math.min(w * 0.95, h * 0.5);
      ro(w * 0.5, h * 0.44, R, [
        [0.76, 1, 30, -2, 0.06],
        [0.56, 0.8, 30, 1, -0.05],
        [0.37, 0.6, 18, 2, 0.06],
        [0.19, 0.41, 18, 1, -0.07],
        [0.04, 0.23, 9, 1, 0.08],
      ]);
    }
    while (g.length < G5) g.push(off());
    const c = s.p.l;
    return {
      g,
      d,
      z,
      lw: lw * Math.max(0.9, Math.min(1.5, u / 390)),
      c: g.map((_, i) =>
        wRGB(s.id === 'duo' ? c[i < 3 ? 0 : 1] : s.id === 'nuits' ? c[i < 2 ? 0 : 1] : c[0]).map(
          x => x / 255,
        ),
      ),
    };
  }

  const ser = (d, n, x) => {
      const f = Math.max(0, Math.min(n - 1, x)),
        i = Math.min(n - 2, Math.floor(f)),
        q = f - i;
      return mixN(d[i], d[i + 1], q * q * (3 - 2 * q));
    },
    sin = Math.sin,
    cos = Math.cos,
    TAU = Math.PI * 2;
  function pos(q, gi, u, t, T, d, z, W) {
    const [a, b] = [q.a, q.b],
      ty = b[3];
    if (ty === 0) {
      const th = t * TAU,
        ph = u * TAU + T * b[2] * 2,
        m = (a[2] + a[3]) / 2;
      let am = (a[3] - a[2]) / 2,
        hh = Math.abs(b[1]);
      if (b[1] < 0) {
        const x = t * 12;
        am *= 0.55 + 0.6 * mixN(d[Math.floor(x) % 12], d[(Math.floor(x) + 1) % 12], x % 1);
      }
      const r = m + am * sin(b[0] * th + ph) * (0.72 + 0.28 * cos(b[0] * hh * th - ph * 2));
      return [a[0] + cos(th) * r, a[1] + sin(th) * r];
    }
    const v = (gi + u) / 5;
    if (ty === 1) {
      const x = -20 + (W + 40) * t,
        X = x * a[2];
      return [
        x,
        a[0] +
          a[1] *
            sin(X * 0.0105 + v * 2.6 + T * 0.25) *
            (0.35 + 0.65 * sin(X * 0.0062 + v * 1.9 + 0.6 - T * 0.18)) +
          (v - 0.5) * a[1] * 1.5 * cos(X * 0.0083 - 1 + v + T * 0.12),
      ];
    }
    if (ty === 2) {
      const n = a[0],
        cw = (z[2] - z[0]) / n,
        x = -10 + (W + 20) * t,
        f = ser(d, n, (x - z[0]) / cw - 0.5);
      return [
        x,
        z[3] -
          (z[3] - z[1]) * f * Math.pow(1 - v, 0.85) -
          (1 - v) * 10 +
          sin(x * 0.045 + v * 26 + T * 0.6) * 1.5,
      ];
    }
    if (ty === 3) {
      const th = t * TAU - Math.PI / 2,
        x = t * 24,
        i = Math.floor(x) % 24,
        q2 = x % 1,
        f = mixN(d[i], d[(i + 1) % 24], q2 * q2 * (3 - 2 * q2)),
        r =
          a[2] + (a[3] - a[2]) * (0.14 * v + 0.86 * f * v) + sin(th * 24 + v * 18 + T * 0.5) * 1.3;
      return [a[0] + cos(th) * r, a[1] + sin(th) * r];
    }
    if (ty === 4) {
      const x = a[0] + a[2] * t,
        p = u * TAU;
      return [
        x,
        a[1] +
          a[3] *
            0.5 *
            sin((x * 0.034) / b[0] + p + T * b[2]) *
            (0.74 + 0.26 * cos((x * 0.013) / b[0] - p * 2 + b[1])),
      ];
    }
    const x = -20 + (W + 40) * t;
    return [
      x,
      a[0] + (u - 0.5) * a[1] * 2.4 + a[1] * sin(x * 0.012 + b[1] * 0.9 + u * 1.4 + T * 0.3),
    ];
  }
  const strokes = (c, M, W, T, al = 1, n = SEG) => {
    c.globalAlpha = al;
    c.lineJoin = 'round';
    M.g.forEach((q, gi) => {
      if (q.a[0] === -900) return;
      c.strokeStyle = `rgb(${M.c[gi].map(x => Math.round(x * 255))})`;
      c.lineWidth = M.lw;
      for (let i = 0; i < LN; i++) {
        c.beginPath();
        for (let k = 0; k <= n; k++) {
          const p = pos(q, gi, i / LN, k / n, T, M.d, M.z, W);
          k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]);
        }
        c.stroke();
      }
    });
    c.globalAlpha = 1;
  };

  const VS = `#version 300 es
precision highp float;uniform vec2 R;uniform float T,E,LA,LB,PF,PX;uniform vec2 PT;uniform vec4 a0[5],b0[5],a1[5],b1[5],zA,zB;uniform vec3 cA[5],cB[5];uniform float dA[24],dB[24];in vec2 q;out vec3 c0,c1;out float sd;out float al;
const float TAU=6.2831853;
float mx(float d0,float d1,float f){return mix(d0,d1,f*f*(3.-2.*f));}
vec2 P(int g,float u,float t,vec4 a,vec4 b,vec4 z,bool B){float v=(float(g)+u)/5.;
#define D(i) (B?dB[i]:dA[i])
 if(b.w<.5){float th=t*TAU,ph=u*TAU+T*b.z*2.,m=(a.z+a.w)*.5,am=(a.w-a.z)*.5,hh=abs(b.y);if(b.y<0.){float x=t*12.;int i=int(floor(x))%12;am*=.55+.6*mix(D(i),D((i+1)%12),fract(x));}float r=m+am*sin(b.x*th+ph)*(.72+.28*cos(b.x*hh*th-ph*2.));return a.xy+vec2(cos(th),sin(th))*r;}
 if(b.w<1.5){float x=-20.+(R.x+40.)*t,X=x*a.z;return vec2(x,a.x+a.y*sin(X*.0105+v*2.6+T*.25)*(.35+.65*sin(X*.0062+v*1.9+.6-T*.18))+(v-.5)*a.y*1.5*cos(X*.0083-1.+v+T*.12));}
 if(b.w<2.5){float n=a.x,cw=(z.z-z.x)/n,x=-10.+(R.x+20.)*t,f=clamp((x-z.x)/cw-.5,0.,n-1.);int i=min(int(n)-2,int(floor(f)));float y=mx(D(i),D(i+1),f-float(i));return vec2(x,z.w-(z.w-z.y)*y*pow(1.-v,.85)-(1.-v)*10.+sin(x*.045+v*26.+T*.6)*1.5);}
 if(b.w<3.5){float th=t*TAU-1.5707963,x=t*24.;int i=int(floor(x))%24;float f=mx(D(i),D((i+1)%24),fract(x)),r=a.z+(a.w-a.z)*(.14*v+.86*f*v)+sin(th*24.+v*18.+T*.5)*1.3;return a.xy+vec2(cos(th),sin(th))*r;}
 if(b.w<4.5){float x=a.x+a.z*t,p=u*TAU;return vec2(x,a.y+a.w*.5*sin(x*.034/b.x+p+T*b.z)*(.74+.26*cos(x*.013/b.x-p*2.+b.y)));}
 float x=-20.+(R.x+40.)*t;return vec2(x,a.x+(u-.5)*a.y*2.4+a.y*sin(x*.012+b.y*.9+u*1.4+T*.3));}
vec2 S(int g,float u,float t){vec2 r=P(g,u,t,a1[g],b1[g],zB,true);if(E<1.){float e=clamp(E*1.7-.7*(t*.6+u*.4),0.,1.);e=e<.5?4.*e*e*e:1.-pow(-2.*e+2.,3.)*.5;vec2 o=P(g,u,t,a0[g],b0[g],zA,false);bool x0=a0[g].x<-800.,x1=a1[g].x<-800.;if(x0)o=r+vec2(0.,R.y*.12);if(x1)r=o+vec2(0.,-R.y*.12);r=mix(o,r,e);}
 if(PF>.01){vec2 d=r-PT;float l=length(d)+.001;r+=d/l*exp(-l*l/(R.x*R.x*.028))*R.x*.075*PF;}return r;}
void main(){int g=gl_InstanceID/30;float u=float(gl_InstanceID%30)/30.,t=q.x/${SEG}.;vec2 p=S(g,u,t),n=S(g,u,t+1./${SEG}.)-p;n=normalize(vec2(-n.y,n.x)+1e-6);float w=mix(LA,LB,E)*.5+.5/PX;p+=n*q.y*w;sd=q.y*w*PX;c0=cA[g];c1=cB[g];al=1.;if(E<1.){if(a0[g].x<-800.)al=clamp(E*2.-.4,0.,1.);if(a1[g].x<-800.)al=clamp(1.-E*2.,0.,1.);}else if(a1[g].x<-800.)al=0.;gl_Position=vec4(p.x/R.x*2.-1.,1.-p.y/R.y*2.,0.,1.);}`;
  const FS = `#version 300 es
precision highp float;in vec3 c0,c1;in float sd,al;uniform float ED,HW,OP;uniform vec2 R;uniform float PX;out vec4 o;void main(){float y=R.y-gl_FragCoord.y/PX;float a=clamp(HW*PX*.5+.5-abs(sd),0.,1.);vec3 c=y<ED?c1:c0;o=vec4(c,1.)*a*al*OP;}`;
  function glx(cv) {
    let gl = null;
    try {
      gl = cv.getContext('webgl2', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
      });
    } catch (e) {}
    if (!gl) return null;
    const mk = (t, s) => {
        const o = gl.createShader(t);
        gl.shaderSource(o, s);
        gl.compileShader(o);
        if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) {
          if (!gl.isContextLost()) console.warn('billet :', gl.getShaderInfoLog(o));
          return null;
        }
        return o;
      },
      v = mk(gl.VERTEX_SHADER, VS),
      f = v && mk(gl.FRAGMENT_SHADER, FS);
    if (!f) return null;
    const p = gl.createProgram();
    gl.attachShader(p, v);
    gl.attachShader(p, f);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    gl.useProgram(p);
    const q = new Float32Array((SEG + 1) * 4);
    for (let i = 0; i <= SEG; i++) q.set([i, -1, i, 1], i * 4);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, q, gl.STATIC_DRAW);
    const at = gl.getAttribLocation(p, 'q');
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const L = {};
    return { gl, u: n => L[n] || (L[n] = gl.getUniformLocation(p, n)) };
  }
  function eng(el, cv, P, red) {
    const G = wKeep(cv, 'b26', glx);
    if (!G) return flat(el, cv, P, red);
    cv = G.cv;
    const { gl, u } = G;
    let s = null,
      A = null,
      B = null,
      pA = null,
      t0 = 0,
      cnt = () => 1,
      ptr = null,
      pf = 0,
      px = 0,
      py = 0,
      T = 0,
      last = 0;
    const DU = 1150;
    const put = (k, M) => {
        gl.uniform4fv(
          u('a' + k),
          M.g.flatMap(q => q.a),
        );
        gl.uniform4fv(
          u('b' + k),
          M.g.flatMap(q => q.b),
        );
        gl.uniform1fv(u(k ? 'dB' : 'dA'), M.d);
        gl.uniform4fv(u(k ? 'zB' : 'zA'), M.z);
        gl.uniform3fv(u(k ? 'cB' : 'cA'), M.c.flat());
      },
      bgc = h => wRGB(h).map(x => x / 255);
    const o = wLoop(
      cv,
      now => {
        const e0 = red ? 1e6 : now - t0,
          E = clamp01(e0 / DU),
          { W, H, k } = o;
        if (!red) T += Math.min(60, last ? now - last : 16) / 1000;
        last = now;
        pf += ((ptr ? 1 : 0) - pf) * 0.12;
        if (ptr) {
          px += (ptr.x - px) * 0.22;
          py += (ptr.y - py) * 0.22;
        }
        // Le cylindre : la nouvelle couleur descend d'un trait
        const ed = H * 1.02 * eIO(e0 / 620);
        gl.viewport(0, 0, cv.width, cv.height);
        const c0 = bgc(pA.bg),
          c1 = bgc(s.p.bg);
        gl.clearColor(...c0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        const hh = Math.round(Math.min(H, ed) * k);
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(0, cv.height - hh, cv.width, hh);
        gl.clearColor(...c1, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.disable(gl.SCISSOR_TEST);
        gl.uniform2f(u('R'), W, H);
        gl.uniform1f(u('PX'), k);
        gl.uniform1f(u('T'), T);
        gl.uniform1f(u('E'), E);
        gl.uniform1f(u('LA'), A.lw);
        gl.uniform1f(u('LB'), B.lw);
        gl.uniform1f(u('HW'), B.lw);
        gl.uniform1f(u('ED'), ed);
        gl.uniform1f(u('PF'), pf);
        gl.uniform2f(u('PT'), px, py);
        gl.uniform1f(u('OP'), 1);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2, 150);
        cnt(e0);
      },
      2.5,
    );
    const lay = (n, se) => {
      const [t, b] = wZone(se, o.W, o.H);
      return motif(n, o.W, o.H, t, b);
    };
    return {
      show(i, d, se) {
        o.size();
        const n = P[i];
        n.D = P.D;
        pA = (s || n).p;
        const M = lay(n, se);
        A = B || { ...M, g: M.g.map(() => off()), lw: M.lw };
        B = M;
        s = n;
        put(0, A);
        put(1, B);
        t0 = performance.now();
        cnt = wCount(se, red);
        note(n, se, P, red);
        o.go();
      },
      resize(se) {
        if (o.size() && s && o.W) {
          B = lay(s, se);
          put(1, B);
          t0 = -1e9;
          note(s, se, P, true);
        }
      },
      point(p) {
        if (p && !ptr && pf < 0.05) {
          px = p.x;
          py = p.y;
        }
        ptr = p;
        tilt(el, s, p);
      },
      stats: () => ({ id: s.id, busy: !red && performance.now() - t0 < Math.max(DU, 1900), gl: 1 }),
      stop() {
        o.stop();
        G.rest();
        free(el, P);
      },
    };
  }
  const free = (el, P) => {
    (cache.get(P) || []).concat([...el.querySelectorAll('.wnote canvas')]).forEach(c => {
      if (c) c.width = c.height = 0;
    });
    cache.delete(P);
  };
  function flat(el, cv, P, red) {
    const c = cv.getContext('2d');
    let s = null,
      t0 = 0,
      cnt = () => 1;
    const o = wLoop(cv, now => cnt(now - t0)),
      dr = se => {
        const [t, b] = wZone(se, o.W, o.H),
          M = motif(s, o.W, o.H, t, b);
        c.setTransform(o.k, 0, 0, o.k, 0, 0);
        c.fillStyle = s.p.bg;
        c.fillRect(0, 0, o.W, o.H);
        strokes(c, M, o.W, 2, 1, 360);
      };
    return {
      show(i, d, se) {
        o.size();
        s = P[i];
        s.D = P.D;
        dr(se);
        t0 = performance.now();
        cnt = wCount(se, red);
        note(s, se, P, red);
        o.go();
      },
      resize(se) {
        if (o.size() && s) {
          dr(se);
          note(s, se, P, true);
        }
      },
      point() {},
      stats: () => ({ id: s.id, busy: !red && performance.now() - t0 < 1900, gl: 0 }),
      stop() {
        o.stop();
        free(el, P);
      },
    };
  }

  // Le billet
  const NW = 1000,
    NH = 1900,
    cache = new WeakMap();
  function drawNote(F, P) {
    const D = P.D,
      key = F.hide ? 1 : 0,
      h = cache.get(P) || [];
    if (h[key]) return h[key];
    h[key] = document.createElement('canvas');
    cache.set(P, h);
    const cv = h[key];
    cv.width = NW;
    cv.height = NH;
    const c = cv.getContext('2d'),
      ink = '#0c4a35',
      pap = '#ecf8e2',
      f = (w, s, st = '100%') => {
        c.font = `${w} ${s}px "Mona W",system-ui,sans-serif`;
        if ('fontStretch' in c) c.fontStretch = st === '100%' ? 'normal' : 'semi-expanded';
      },
      ls = v => {
        if ('letterSpacing' in c) c.letterSpacing = v + 'px';
      };
    c.beginPath();
    c.roundRect ? c.roundRect(0, 0, NW, NH, 34) : c.rect(0, 0, NW, NH);
    c.clip();
    c.fillStyle = pap;
    c.fillRect(0, 0, NW, NH);
    // Fond de sécurité : lignes ondulées, ondes réglées sur les mois
    const mx = Math.max(...D.months, 1);
    c.strokeStyle = 'rgba(12,110,72,.34)';
    c.lineWidth = 1.5;
    for (let i = 0; i < 104; i++) {
      const u = i / 103;
      c.beginPath();
      for (let y = 0; y <= NH; y += 10) {
        const m = (y / NH) * 11,
          a = Math.floor(m),
          q = m - a,
          v = mixN(D.months[a], D.months[Math.min(11, a + 1)], q * q * (3 - 2 * q)) / mx,
          x =
            u * NW * 1.16 -
            80 +
            (20 + 46 * v) * Math.sin(y * 0.0062 + u * 7) +
            20 * Math.sin(y * 0.0137 - u * 5);
        y ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      c.stroke();
    }
    // Rosace : passages au QG, jours d'achat, mois
    const cx = 606,
      cy = 905,
      R = 440,
      n1 = Math.max(14, Math.min(34, Math.round(Object.keys(D.days).length / 9))),
      n2 = Math.max(9, Math.min(26, Math.round(Math.sqrt(D.topMs[0]?.n || 9) * 1.7)));
    c.fillStyle = pap;
    c.beginPath();
    c.arc(cx, cy, R * 0.985, 0, 7);
    c.fill();
    const set = new Float32Array(24);
    D.months.forEach((v, i) => (set[i] = v / mx));
    const rgb = x => wRGB(x).map(v => v / 255);
    strokes(
      c,
      {
        g: [
          { a: [cx, cy, R * 0.62, R], b: [n1, -2, 0, 0] },
          { a: [cx, cy, R * 0.3, R * 0.7], b: [n2, 1, 0, 0] },
          { a: [cx, cy, R * 0.05, R * 0.34], b: [9, 1, 0, 0] },
        ],
        d: set,
        z: [0, 0, 0, 0],
        lw: 1.55,
        c: [rgb('#ff4f2e'), rgb('#1b36f5'), rgb('#d6126c')],
      },
      NW,
      0,
      0.92,
      1100,
    );
    // Bande
    c.fillStyle = ink;
    c.fillRect(96, 0, 50, NH);
    c.save();
    c.beginPath();
    c.rect(96, 0, 50, NH);
    c.clip();
    c.translate(110, 24);
    c.rotate(Math.PI / 2);
    c.fillStyle = '#b8f09a';
    f(700, 24);
    ls(1);
    const w = F.hide
        ? `${P.name}   ${wPl(D.n, 'achat').toUpperCase()}`
        : `${P.name}   ${Math.round(D.tot / 100)}`,
      st = Math.max(200, c.measureText(w).width + 44);
    for (let x = 0; x < NH; x += st) c.fillText(w, x, 0);
    c.restore();
    c.fillStyle = ink;
    const val = F.hide
      ? wNb(D.n.toLocaleString('fr-FR'))
      : wNb(Math.round(D.tot / 100).toLocaleString('fr-FR'));
    f(840, 250, 'x');
    ls(-11);
    let sz = 250;
    while (c.measureText(val).width > 760 && sz > 80) {
      sz -= 6;
      f(840, sz, 'x');
    }
    c.fillText(val, 196, 120 + sz * 0.72);
    ls(-0.5);
    f(620, 46);
    c.fillText(
      (F.hide ? 'achats' : 'euros') + (D.y ? ', année ' + D.y : ', ' + P.name.toLowerCase()),
      200,
      120 + sz * 0.72 + 72,
    );
    wPick(F).forEach((r, i) => {
      const y = 1440 + i * 108;
      f(560, 34);
      ls(0);
      c.globalAlpha = 0.8;
      c.fillText(r[0], 200, y);
      c.globalAlpha = 1;
      f(760, 54);
      ls(-1.4);
      let t = wNb(r[1]);
      while (c.measureText(t).width > 570 && t.length > 4) t = t.slice(0, -2).trim() + '…';
      c.fillText(t, 200, y + 54);
    });
    // Le millésime, en grand sur la tranche
    c.save();
    c.translate(NW - 46, NH - 62);
    c.rotate(-Math.PI / 2);
    f(840, 206, 'x');
    ls(-9);
    c.fillText(D.y || D.yr || '', 0, 0);
    c.restore();
    c.save();
    c.translate(200, NH - 34);
    f(600, 26);
    ls(1.5);
    c.fillText(
      `N ${P.file.replace('-', '')} ${String(D.n).padStart(4, '0')} ${String(Math.abs(D.n * 7919 + Math.round(D.tot)) % 1e7).padStart(7, '0')}`,
      0,
      0,
    );
    c.restore();
    return cv;
  }
  function dial(s, se) {
    const h = se.querySelector('.wdial');
    if (!h) return;
    const st = se.closest('.wstage'),
      W = st.clientWidth,
      [t, b] = wZone(se, W, st.clientHeight),
      R = Math.min(W * 0.47, (b - t) * 0.5) * 0.44;
    h.style.cssText = `left:${W / 2 - R}px;top:${t + (b - t) / 2 - R}px;width:${R * 2}px;height:${R * 2}px`;
  }
  function note(s, se, P, red) {
    dial(s, se);
    if (!s.last) return;
    const h = se.querySelector('.wnote');
    h.querySelector('canvas')?.remove();
    const n = drawNote(s, P),
      c = document.createElement('canvas');
    c.width = n.width;
    c.height = n.height;
    c.getContext('2d').drawImage(n, 0, 0);
    c.setAttribute('role', 'img');
    c.setAttribute(
      'aria-label',
      `Billet ${P.name}, ` +
        (s.hide ? '' : wE(P.D.tot) + ', ') +
        wPick(s)
          .map(r => r.join(' '))
          .join(', '),
    );
    h.prepend(c);
    const st = se.closest('.wstage'),
      [t, b] = wZone(se, st.clientWidth, st.clientHeight),
      H = b - t + st.clientWidth * 0.03,
      w = Math.min(st.clientWidth * 0.84, (H * NW) / NH);
    h.style.cssText = `width:${w}px;height:${(w * NH) / NW}px;left:${(st.clientWidth - w) / 2}px;top:${t - st.clientWidth * 0.02 + (H - (w * NH) / NW) / 2}px`;
  }
  function tilt(el, s, p) {
    if (!s?.last) return;
    const h = el.querySelector('.wnote');
    if (!h) return;
    const r = h.parentNode,
      x = p ? p.x / r.offsetWidth - 0.5 : 0,
      y = p ? p.y / r.offsetHeight - 0.5 : 0;
    h.style.setProperty('--rx', (-y * 14).toFixed(2) + 'deg');
    h.style.setProperty('--ry', (x * 18).toFixed(2) + 'deg');
    h.style.setProperty('--sh', (50 + x * 90).toFixed(1) + '%');
  }
  async function png(F, P) {
    const W = 1080,
      H = 1920,
      cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const c = cv.getContext('2d');
    c.fillStyle = F.p.bg;
    c.fillRect(0, 0, W, H);
    const M = motif({ id: 'fin', D: P.D, v: {}, p: F.p }, W / 2.6, H / 2.6, 0, H / 2.6);
    c.save();
    c.scale(2.6, 2.6);
    strokes(c, M, W / 2.6, 0);
    c.restore();
    const w = 850,
      h = (w * NH) / NW;
    c.shadowColor = 'rgba(0,0,0,.35)';
    c.shadowBlur = 60;
    c.shadowOffsetY = 24;
    c.drawImage(drawNote(F, P), (W - w) / 2, (H - h) / 2, w, h);
    return cv;
  }
  return {
    y: 2026,
    name: 'Billet',
    cls: 'e26',
    big: 0.22,
    plus: { quiz: 1, sem: 1, heure: 1 },
    fonts: ['760 40px "Mona W"', '520 16px "Mona W"', '840 90px "Mona W"'],
    pal,
    eng,
    png,
    page(s, P) {
      if (s.id === 'open') {
        s.t = '';
        s.b = `${wTitle(P, 0.29)}<p>${wPl(P.D.n, 'achat')}.<br>On imprime ton billet.</p>`;
      }
      if (s.id === 'heure')
        s.m = '<div class="wdial"><i>0 h</i><i>6 h</i><i>12 h</i><i>18 h</i></div>';
      if (s.last) {
        s.t = '';
        s.b = wAct('Garder mon billet');
        s.m = '<div class="wnote"><i></i></div>';
      }
    },
    hide(s, se, P) {
      note(s, se, P, true);
    },
  };
})();
