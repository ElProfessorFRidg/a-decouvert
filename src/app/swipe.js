// Glisser à gauche ou à droite : l'écran voisin suit le doigt. Sur l'accueil, les mois puis les
// onglets ; dans le calendrier, les mois ; ailleurs, l'onglet voisin ou le retour. Un appui sur un
// lien fait le même mouvement. Départ, seuils et courbe : ceux d'Ionic, qui imite iOS.
let peeking = false,
  sp = null,
  spAte = 0,
  spTouch = false;
const SW_EASE = 'cubic-bezier(0.32,0.72,0,1)',
  SW_TOP = () => document.querySelector('.top'),
  swpOn = () => navigator.maxTouchPoints > 0 && !bill() && !document.hidden && !$('lock');

// Une réponse qui arrive pendant le geste attend sa fin : redessiner ferait sauter l'écran tenu.
let swpOwed = false;
const swpHeld = () =>
    !peeking && document.documentElement.classList.contains('swiping') && (swpOwed = true),
  swpPay = () => {
    if (!swpOwed) return;
    swpOwed = false;
    render();
  };

// MARK: Ce qu'il y a à côté

const swpMonth = dir => ({
  id: 'dash',
  key: `${homeOff}:${dir}`,
  draw() {
    homeOff += dir;
    try {
      renderDash();
    } finally {
      homeOff -= dir;
    }
  },
  go() {
    homeOff += dir;
    dashIn = true;
    renderDash();
    swpWarm();
  },
});
const swpCal = dir => ({
  id: 'v-calendrier',
  part: '.calc',
  key: `${calOff}:${calDay}:${dir}`,
  draw() {
    const k = [calOff, calDay];
    calOff += dir;
    try {
      renderCal();
    } finally {
      [calOff, calDay] = k;
    }
  },
  go() {
    const y = scrollY;
    calOff += dir;
    renderCal();
    scrollTo(0, y);
    swpWarm();
  },
});
function swpPage(h, tab) {
  let [v, sub = ''] = h.split('/');
  v = homeOf(v);
  try {
    sub = decodeURIComponent(sub);
  } catch (e) {}
  const key = sub ? v + '/' + sub : v;
  return {
    id: 'v-' + v,
    v,
    sub,
    key,
    back: !CROOTS.includes(view),
    y: scrolls[key] || 0,
    draw() {
      const k = [view, subView];
      [view, subView] = [v, sub];
      try {
        _ba = null;
        drawOnce(() => DRAW[v]());
        foldBack(v, key);
      } finally {
        [view, subView] = k;
      }
    },
    go() {
      if (tab) tabUse(tab);
      goNow(h);
    },
  };
}
/** 1 : à droite, donc doigt vers la gauche. */
function swpNext(dir, from, edge) {
  if (view === 'accueil' && homeCan(dir)) return swpMonth(dir);
  const i = CROOTS.indexOf(view);
  if (i >= 0) return CROOTS[i + dir] ? swpPage(tabTop(CROOTS[i + dir]), CROOTS[i + dir]) : null;
  if (view === 'calendrier' && !edge && from?.closest?.('.calc')) {
    const b = $('v-calendrier').querySelector(`[data-cm="${dir}"]`);
    return b && !b.disabled ? swpCal(dir) : null;
  }
  return dir < 0 ? swpPage(trail.at(-2) || rootOf(view)) : null;
}

// MARK: Dessiner d'avance
// Dessiner un écran prend plusieurs images : fait au départ du geste, le doigt part et l'écran reste.

let swpVer = 0,
  swpLast = '',
  swpT = 0;
const swpShells = new Map(),
  swpMark = (el, key) => (el._swp = swpVer + '|' + key),
  swpReady = (el, key) => el._swp === swpVer + '|' + key;
/** Chaque dessin de l'écran courant. Le même deux fois de suite : quelque chose a changé. */
function swpSaw() {
  const k = hereKey();
  if (k === swpLast) {
    swpVer++;
    swpShells.clear();
  }
  swpLast = k;
  swpMark($('v-' + view), k);
  swpWarm();
}
function swpDraw(o) {
  peeking = true;
  try {
    o.draw();
  } finally {
    peeking = false;
  }
}
// Même conteneur : le voisin se dessine dans un double placé devant, que $() trouve en premier.
// L'écran sous le doigt n'est pas touché. Rendu détaché de la page.
function swpShell(o) {
  const k = `${swpVer}|${o.id}|${o.key}`;
  let el = swpShells.get(k);
  if (el) return el;
  const cont = $(o.id),
    box = cont.cloneNode(false);
  Object.assign(box.style, {
    position: 'absolute',
    visibility: 'hidden',
    width: cont.offsetWidth + 'px',
  });
  cont.before(box);
  try {
    swpDraw(o);
  } finally {
    box.remove();
  }
  box.style.cssText = '';
  el = o.part ? box.querySelector(o.part) : box;
  if (!o.v) {
    if (swpShells.size > 5) swpShells.clear();
    swpShells.set(k, el);
  }
  return el;
}
function swpFill(o) {
  const el = $(o.id);
  if (swpReady(el, o.key)) return;
  Object.assign(el.style, { position: 'absolute', visibility: 'hidden', left: 0, right: 0 });
  el.hidden = false;
  try {
    swpDraw(o);
    swpMark(el, o.key);
  } finally {
    el.hidden = true;
    el.style.cssText = '';
  }
}
function swpWarm() {
  clearTimeout(swpT);
  const step = L => {
    swpT = setTimeout(() => {
      if (!L.length || !swpOn() || booting) return;
      if (sp || spTouch) return step(L);
      const o = swpNext(L.shift(), document.querySelector('#v-calendrier .calc'));
      try {
        if (o && !o.v) swpShell(o);
        else if (o && CROOTS.includes(o.v)) swpFill(o);
      } catch (e) {
        console.error(e);
      }
      step(L);
    }, 250);
  };
  if (navigator.maxTouchPoints > 0) step([-1, 1]);
}

// MARK: Le mouvement

/** Sort `el` du flux et le pose là où `r` se trouve à l'écran. */
function swpFloat(el, r) {
  Object.assign(el.style, { position: 'absolute', left: 0, top: 0, margin: 0 });
  el.style.width = r.width + 'px';
  const b = el.getBoundingClientRect();
  el.style.left = r.left - b.left + 'px';
  el.style.top = r.top - b.top + 'px';
  el.inert = true;
}
/** Une barre collée au bord suit le défilement de la page, pas le décalage `dy` de son écran. */
function swpPin(el, dy) {
  const L = [...el.querySelectorAll('.txhead')];
  if (!dy) return () => {};
  L.forEach(e => {
    e.style.position = 'relative';
    e.style.top = Math.max(0, -e.getBoundingClientRect().top - dy) + 'px';
  });
  return () => L.forEach(e => (e.style.position = e.style.top = ''));
}
const SW_STYLES = [
  'position',
  'left',
  'top',
  'margin',
  'width',
  'transform',
  'zIndex',
  'visibility',
];
function swpClean(el) {
  SW_STYLES.forEach(k => (el.style[k] = ''));
  el.inert = false;
}
/**
 * `A` suit x, `B` est l'autre page. Côte à côte (`dir` : de quel côté est B), ou en pile comme un
 * retour d'iOS : A glisse par-dessus B, qui arrive de plus loin et moins vite.
 */
function swpStage({ A, B = [], dir = 0, stack, ya = 0, yb = 0, end }) {
  const w = $('main').clientWidth,
    extra = [];
  document.documentElement.classList.add('swiping');
  if (stack) {
    for (const c of ['swdim', 'swpaper']) {
      const e = document.createElement('div');
      e.className = c;
      $('main').append(e);
      extra.push(e);
    }
    A.forEach(e => {
      e.style.zIndex = 3;
      if (!e.style.position) e.style.position = 'relative';
    });
    B.forEach(e => (e.style.zIndex = 1));
  }
  const at = x => {
    const t = (e, X, y) => [e, { transform: `translate3d(${X}px,${y}px,0)` }];
    return [
      ...A.map(e => t(e, x, ya)),
      ...B.map(e => t(e, stack ? (x - w) * 0.3 : x + dir * w, yb)),
      ...(stack ? [[extra[0], { opacity: 0.14 * (1 - x / w) }], t(extra[1], x, 0)] : []),
    ];
  };
  return {
    w,
    x: 0,
    paint(x) {
      this.x = x;
      at(x).forEach(([e, s]) => Object.assign(e.style, s));
    },
    show(on) {
      [...B, ...extra].forEach(e => (e.style.visibility = on ? '' : 'hidden'));
      if (!on) A.forEach(e => (e.style.transform = ''));
    },
    /** Avec `v` (px/ms), un ressort qui repart à la vitesse du doigt ; sans, la courbe d'iOS. */
    run(to, v, done) {
      const X = [this.x];
      let opt = { duration: 480, easing: SW_EASE };
      if (v == null) X.push(to);
      else {
        const k = 0.0165,
          a = this.x - to,
          b = v + k * a;
        for (let t = 1000 / 60; t < 700; t += 1000 / 60) {
          const d = (a + b * t) * Math.exp(-k * t);
          if (Math.abs(d) < 0.4 || d * a < 0) break;
          X.push(to + d);
        }
        X.push(to);
        opt = { duration: ((X.length - 1) * 1000) / 60, easing: 'linear' };
      }
      const F = X.map(at),
        N = F[0].map(([e], i) =>
          e.animate(
            F.map(f => f[i][1]),
            { ...opt, fill: 'forwards' },
          ),
        );
      let over = false;
      const fin = () => {
        if (over) return;
        over = true;
        clearTimeout(t);
        N.forEach(n => n.cancel());
        done();
        swpPay();
      };
      const t = setTimeout(fin, opt.duration + 200);
      N[0].onfinish = fin;
      return fin;
    },
    close() {
      extra.forEach(e => e.remove());
      A.forEach(swpClean);
      B.forEach(swpClean);
      end?.();
      document.documentElement.classList.remove('swiping');
    },
  };
}

/** La scène d'un voisin, prête à suivre le doigt. */
function swpPeek(o, dir) {
  const cont = $(o.id),
    own = !cont.hidden,
    cur = o.part ? cont.querySelector(o.part) : own ? cont : $('v-' + view),
    docH = document.documentElement.scrollHeight,
    r = cur.getBoundingClientRect(),
    top = SW_TOP();
  let el, head;
  try {
    if (own) {
      el = swpShell(o);
      cur.after(el);
    } else {
      swpFill(o);
      el = cont;
      // Hors du flux avant d'apparaître : placé plus haut dans la page, il décalerait les mesures
      el.style.position = 'absolute';
      el.hidden = false;
    }
    let y0 = r.top;
    if (o.v) {
      // L'en-tête voyage avec sa page, et n'a pas la même hauteur partout
      const y = scrollY;
      headSet(o.v, o.sub);
      head = top.cloneNode(true);
      y0 = cur.getBoundingClientRect().top;
      const h0 = top.getBoundingClientRect(),
        // L'en-tête qui change de hauteur peut déplacer la page, selon le navigateur
        d = scrollY - y,
        hr = { left: h0.left, top: h0.top + d, width: h0.width };
      y0 += d;
      headSet(view, subView);
      cur.getBoundingClientRect();
      if (scrollY !== y) scrollTo(0, y);
      top.after(head);
      swpFloat(head, hr);
    }
    swpFloat(el, { left: r.left, top: y0, width: r.width });
    const most = Math.max(0, docH - r.height + el.offsetHeight + y0 - r.top - innerHeight),
      yb = scrollY - Math.min(o.v ? o.y : scrollY, most),
      unpin = swpPin(el, yb);
    return Object.assign(
      swpStage({
        A: o.v ? [cur, top] : [cur],
        B: head ? [el, head] : [el],
        dir,
        yb,
        stack: o.back,
        end() {
          unpin();
          head?.remove();
          if (own) el.remove();
          else el.hidden = true;
        },
      }),
      { go: o.go },
    );
  } catch (e) {
    console.error(e);
    head?.remove();
    if (own) el?.remove();
    else {
      swpClean(cont);
      cont.hidden = true;
    }
    return null;
  }
}

/** « Réduire les animations » : un fondu, comme iOS, plutôt qu'un saut. */
const swpFade = () =>
  $('main').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });

/** Les flèches des mois. */
function swpGo(dir, from) {
  sp?.();
  const o = swpNext(dir, from);
  if (!o) return;
  const g = RM() ? null : swpPeek(o, dir);
  if (!g) {
    o.go();
    swpFade();
    return;
  }
  buzz(6);
  g.paint(0);
  sp = g.run(-dir * g.w, null, () => {
    sp = null;
    g.close();
    o.go();
  });
}

/** Un appui sur un lien : photo de l'écran quitté, à rappeler une fois le nouveau dessiné. */
function swpLeave() {
  sp?.();
  if (!swpOn() || booting || peeking) return null;
  if (RM()) return swpFade;
  const from = view,
    key = hereKey(),
    deep = trail.length,
    side = tabDir,
    y = scrollY,
    cur = $('v-' + view),
    top = SW_TOP(),
    same = homeOf(location.hash.slice(1).split('/')[0]) === view,
    el = same ? cur.cloneNode(true) : cur,
    head = top.cloneNode(true),
    r = cur.getBoundingClientRect(),
    hr = top.getBoundingClientRect(),
    doc = b => ({ left: b.left, top: b.top + y - scrollY, width: b.width });
  return () => {
    if (hereKey() === key || bill()) return;
    const now = $('v-' + view),
      i = CROOTS.indexOf(from),
      j = CROOTS.indexOf(view),
      way = side || Math.sign(j - i),
      tabs = !!side || (i >= 0 && j >= 0),
      back = !tabs && (j >= 0 || trail.length < deep),
      live = [now, top],
      gone = [el, head];
    try {
      if (same) now.after(el);
      else {
        el.style.position = 'absolute';
        el.hidden = false;
      }
      top.after(head);
      swpFloat(head, doc(hr));
      swpFloat(el, doc(r));
      const unpin = swpPin(el, scrollY - y),
        g = swpStage({
          A: back ? gone : live,
          B: back ? live : gone,
          dir: -way,
          stack: !tabs,
          [back ? 'ya' : 'yb']: scrollY - y,
          end() {
            unpin();
            head.remove();
            if (same) el.remove();
            else if (view !== from) el.hidden = true;
          },
        }),
        x0 = back ? 0 : tabs ? way * g.w : g.w;
      g.paint(x0);
      sp = g.run(back ? g.w : 0, null, () => {
        sp = null;
        g.close();
      });
    } catch (e) {
      console.error(e);
      head.remove();
      if (same) el.remove();
      else if (view !== from) el.hidden = true;
    }
  };
}

// MARK: Le doigt

/** `scroll` : la rangée défile seule. `keep` : une courbe ou une carte a son propre geste. */
function swpBusy(t) {
  if (t.closest('[type=range]') || (t === document.activeElement && t.matches('input,textarea')))
    return 'scroll';
  for (let p = t; p && p.id !== 'main'; p = p.parentElement) {
    if (p.onpointermove || p.matches('canvas,#daily,.tc,.alrt')) return 'keep';
    if (p.scrollWidth > p.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(p).overflowX))
      return 'scroll';
  }
  return '';
}
(() => {
  const M = $('main'),
    LIVE = { passive: false };
  let g = null;
  const stop = () => {
    if (!g) return;
    g.off();
    g = null;
    spTouch = false;
  };
  const side = dir => {
    if (!(dir in g.S)) {
      const o = swpNext(dir, g.from, g.edge);
      g.S[dir] = (o && swpPeek(o, dir)) || null;
      g.S[dir]?.show(false);
    }
    return g.S[dir];
  };
  const pull = dx => {
    const dir = dx < 0 ? 1 : -1,
      s = side(dir) || (g.none ||= swpStage({ A: [$(view === 'accueil' ? 'dash' : 'v-' + view)] }));
    if (g.s !== s) {
      g.s?.show(false);
      s.show(true);
      g.s = s;
      g.dir = dir;
    }
    // Au bout, la même résistance qu'un défilement d'iOS
    const w = s.w,
      a = Math.min(Math.abs(dx), w);
    s.paint(Math.sign(dx) * (s === g.none ? (1 - 1 / ((a * 0.55) / w + 1)) * w : a));
  };
  const move = e => {
    if (!g) return;
    if (e.touches.length > 1) return end(e);
    const { clientX: x, clientY: y } = e.touches[0],
      dx = x - g.x0,
      dy = y - g.y0,
      ax = Math.abs(dx),
      ay = Math.abs(dy);
    if (!g.on) {
      if (!ax && !ay) return;
      // iOS ne se laisse retirer le défilement qu'au tout premier mouvement. Laissé à lui-même, il
      // coupe le geste dès que le pouce dévie, et un pouce fait toujours un arc.
      if (ax <= ay || !e.cancelable) {
        if (!e.cancelable || ay > 6 || !g.mine) stop();
        return;
      }
      e.preventDefault();
      g.mine = true;
      if (g.busy || ax < 6) return;
      Object.assign(g, { on: true, x0: x, L: [] });
      document.documentElement.classList.add('swiping');
      return;
    }
    if (e.cancelable) e.preventDefault();
    g.L.push([e.timeStamp, x]);
    while (g.L.length > 2 && e.timeStamp - g.L[0][0] > 90) g.L.shift();
    pull(dx);
  };
  const end = e => {
    if (!g) return;
    const { on, s, dir, S: all, none, L } = g;
    stop();
    if (!on) return;
    spAte = Date.now();
    const shut = () => {
      sp = null;
      [...Object.values(all), none].forEach(x => x?.close());
      document.documentElement.classList.remove('swiping');
    };
    if (!s) {
      shut();
      return swpPay();
    }
    const a = L[0],
      b = L.at(-1),
      // Un doigt arrêté avant de se lever n'a plus d'élan
      v = b[0] > a[0] && e.timeStamp - b[0] < 80 ? (b[1] - a[1]) / (b[0] - a[0]) : 0,
      fwd = -v * dir,
      ok =
        e.type === 'touchend' &&
        !!s.go &&
        fwd > -0.1 &&
        (Math.abs(s.x) > s.w * 0.33 || (fwd > 0.2 && Math.abs(s.x) > 12));
    if (ok) buzz(6);
    sp = s.run(ok ? -dir * s.w : 0, v, () => {
      shut();
      if (ok) s.go();
    });
  };
  M.addEventListener(
    'touchstart',
    e => {
      if (e.touches.length > 1) return end(e);
      // Fin du geste précédent jamais reçue
      if (g) end({ type: 'touchcancel', timeStamp: e.timeStamp });
      if (bill() || selMode) return;
      const { clientX: x, clientY: y } = e.touches[0];
      let t = e.target;
      const hold = t;
      if (sp) {
        // Un nouveau geste n'attend pas la fin du précédent
        sp();
        t = document.elementFromPoint(x, y) || t;
      }
      const edge = !CROOTS.includes(view) && x - M.getBoundingClientRect().left < 24;
      if (!t.closest?.('.view')) return;
      const busy = edge ? '' : swpBusy(t);
      if (busy === 'scroll') return;
      // Sur l'élément touché : redessiné en route, il ne remonterait plus ses événements
      hold.addEventListener('touchmove', move, LIVE);
      hold.addEventListener('touchend', end);
      hold.addEventListener('touchcancel', end);
      spTouch = true;
      g = {
        x0: x,
        y0: y,
        from: t,
        edge,
        busy,
        S: {},
        off() {
          hold.removeEventListener('touchmove', move, LIVE);
          hold.removeEventListener('touchend', end);
          hold.removeEventListener('touchcancel', end);
        },
      };
    },
    { passive: true },
  );
  // Doigt immobile : l'appui long d'iOS reprendrait le geste
  for (const k of ['contextmenu', 'selectstart', 'dragstart'])
    document.addEventListener(k, e => g?.on && e.preventDefault(), true);
  // WebKit décide dès le toucher si la page peut retenir le défilement
  M.addEventListener('touchmove', () => {}, LIVE);
  M.addEventListener(
    'click',
    e => {
      if (Date.now() - spAte < 350) {
        e.stopPropagation();
        e.preventDefault();
        return;
      }
      const m = e.target.closest('[data-mo],[data-cm]');
      if (m && !bill()) {
        e.stopPropagation();
        swpGo(+(m.dataset.mo || m.dataset.cm), m);
      }
    },
    true,
  );
})();
