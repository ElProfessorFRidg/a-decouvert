// Glisser à gauche ou à droite : l'écran voisin est dessiné à côté et suit le doigt. Sur l'accueil,
// les mois puis les onglets ; dans le calendrier, les mois ; ailleurs, l'onglet voisin ou le retour.
let peeking = false,
  sp = null,
  spAte = 0;
const SW_EASE = 'cubic-bezier(.22,.8,.3,1)';

const swpMonth = dir => ({
  id: 'dash',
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
  },
});
const swpCal = dir => ({
  id: 'v-calendrier',
  part: '.calc',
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
  },
});
function swpPage(h) {
  let [v, sub = ''] = h.split('/');
  v = homeOf(v);
  try {
    sub = decodeURIComponent(sub);
  } catch (e) {}
  return {
    id: 'v-' + v,
    v,
    sub,
    y: scrolls[sub ? v + '/' + sub : v] || 0,
    draw() {
      const k = [view, subView];
      [view, subView] = [v, sub];
      try {
        _ba = null;
        drawOnce(() => DRAW[v]());
      } finally {
        [view, subView] = k;
      }
    },
    go: () => goNow(h),
  };
}
/** Ce qu'il y a de ce côté (1 : à droite, donc doigt vers la gauche), ou rien. */
function swpNext(dir, from, edge) {
  if (view === 'accueil' && homeCan(dir)) return swpMonth(dir);
  const i = CROOTS.indexOf(view);
  if (i >= 0) return CROOTS[i + dir] ? swpPage(CROOTS[i + dir]) : null;
  if (view === 'calendrier' && !edge && from?.closest?.('.calc')) {
    const b = $('v-calendrier').querySelector(`[data-cm="${dir}"]`);
    return b && !b.disabled ? swpCal(dir) : null;
  }
  return dir < 0 ? swpPage(trail.at(-2) || rootOf(view)) : null;
}

const swpHead = o => (o.v ? ['hello', 'title', 'back'].map($) : []);
function swpPeek(o, dir) {
  const cont = $(o.id),
    own = !cont.hidden,
    cur = o.part ? cont.querySelector(o.part) : own ? cont : $('v-' + view),
    docH = document.documentElement.scrollHeight;
  let el = cont;
  peeking = true;
  try {
    if (own) {
      // Même conteneur : le voisin se dessine dans un double placé devant, que $() trouve en premier.
      // L'écran sous le doigt n'est pas touché, sinon le geste perdrait sa cible.
      el = cont.cloneNode(false);
      cont.before(el);
    } else {
      cont.hidden = false;
    }
    Object.assign(el.style, {
      position: 'absolute',
      left: 0,
      top: 0,
      width: cur.offsetWidth + 'px',
    });
    if (o.part) el.style.width = cont.offsetWidth + 'px';
    o.draw();
    if (o.part) {
      const box = el;
      el = box.querySelector(o.part);
      Object.assign(el.style, { position: 'absolute', left: 0, top: 0, margin: 0 });
      el.style.width = cur.offsetWidth + 'px';
      cur.after(el);
      box.remove();
    } else if (own) cont.after(el);
    // L'en-tête n'a pas la même hauteur partout : le voisin se cale sur le sien
    let shift = 0;
    if (o.v) {
      const t0 = cur.getBoundingClientRect().top,
        h = swpHead(o).map(x => [x, x.textContent, x.hidden, x.className]);
      headSet(o.v, o.sub);
      shift = cur.getBoundingClientRect().top - t0;
      h.forEach(([x, t, hid, c]) => {
        if (x.id !== 'back') x.textContent = t;
        x.hidden = hid;
        x.className = c;
      });
    }
    const a = cur.getBoundingClientRect(),
      b = el.getBoundingClientRect(),
      most = Math.max(0, docH - cur.offsetHeight + el.offsetHeight + shift - innerHeight),
      y = Math.min(o.v ? o.y : scrollY, most);
    el.style.left = a.left - b.left + 'px';
    el.style.top = a.top - b.top + shift + 'px';
    el.inert = true;
    el.classList.add('swpeer');
    return { ...o, dir, el, cur, own, ty: scrollY - y };
  } catch (e) {
    console.error(e);
    if (own) el.remove();
    else swpHide(el);
    return null;
  } finally {
    peeking = false;
  }
}
function swpClean(el) {
  ['position', 'left', 'top', 'width', 'transform'].forEach(k => (el.style[k] = ''));
  el.inert = false;
  el.classList.remove('swpeer');
}
function swpHide(el) {
  swpClean(el);
  el.hidden = true;
}
const swpDrop = p => p && (p.own ? p.el.remove() : swpHide(p.el));

const swpBegin = (from, edge) => {
  document.documentElement.classList.add('swiping');
  return { from, edge, P: {}, x: 0, w: $('main').clientWidth, cur: null };
};
function swpSide(g, dir) {
  if (!(dir in g.P)) {
    const o = swpNext(dir, g.from, g.edge);
    g.P[dir] = o && swpPeek(o, dir);
  }
  return g.P[dir];
}
const swpAt = (p, x, w) => `translate(${x + p.dir * w}px, ${p.ty}px)`;
function swpPlace(g, dx) {
  const p = swpSide(g, dx < 0 ? 1 : -1),
    cur = p ? p.cur : g.cur || $(view === 'accueil' ? 'dash' : 'v-' + view);
  if (g.cur && g.cur !== cur) g.cur.style.transform = '';
  g.cur = cur;
  g.x = p
    ? Math.max(-g.w, Math.min(g.w, dx))
    : Math.sign(dx) * 24 * (1 - Math.exp(-Math.abs(dx) / 60));
  cur.style.transform = `translateX(${g.x}px)`;
  Object.values(g.P).forEach(q => q && (q.el.style.transform = swpAt(q, q === p ? g.x : 0, g.w)));
  swpHead(p || {}).forEach(e => (e.style.opacity = Math.max(0, 1 - (1.6 * Math.abs(g.x)) / g.w)));
}
function swpEnd(g, p, v = 0) {
  const to = p ? -p.dir * g.w : 0,
    q = p || g.P[g.x < 0 ? 1 : -1],
    head = swpHead(q || {}),
    ms = RM() ? 0 : Math.max(170, Math.min(360, (1.6 * Math.abs(to - g.x)) / Math.max(0.9, v))),
    A = [];
  let over = false;
  const done = () => {
    if (over) return;
    over = true;
    clearTimeout(g.t);
    sp = null;
    A.forEach(a => a.cancel());
    if (g.cur) g.cur.style.transform = '';
    Object.values(g.P).forEach(swpDrop);
    document.documentElement.classList.remove('swiping');
    head.forEach(e => (e.style.opacity = ''));
    if (!p) return;
    p.go();
    if (!RM()) head.forEach(e => e.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 180 }));
  };
  if (p) buzz(6);
  if (!ms || !g.cur?.animate) return done();
  g.done = done;
  const run = (e, a, b) =>
    A.push(e.animate([a, b], { duration: ms, easing: SW_EASE, fill: 'forwards' }));
  run(g.cur, { transform: `translateX(${g.x}px)` }, { transform: `translateX(${to}px)` });
  if (q) run(q.el, { transform: swpAt(q, g.x, g.w) }, { transform: swpAt(q, to, g.w) });
  head.forEach(e => run(e, { opacity: e.style.opacity || 1 }, { opacity: p ? 0 : 1 }));
  A[0].onfinish = done;
  g.t = setTimeout(done, ms + 150);
}
/** Les flèches des mois : le même mouvement, sans doigt. */
function swpGo(dir, from) {
  sp?.done?.();
  if (sp) return;
  const g = swpBegin(from),
    p = swpSide(g, dir);
  if (!p) return document.documentElement.classList.remove('swiping');
  sp = g;
  g.cur = p.cur;
  g.x = 0;
  p.el.style.transform = swpAt(p, 0, g.w);
  swpEnd(g, p, 1.6);
}

// Ce qui se glisse déjà tout seul garde son geste : courbes, cartes à trier, rangées qui défilent
function swpBusy(t) {
  if (t.closest('[type=range],canvas,#daily,.tc,.alrt')) return true;
  if (t === document.activeElement && t.matches('input,textarea')) return true;
  for (let p = t; p && p.id !== 'main'; p = p.parentElement) {
    if (p.onpointermove) return true;
    if (p.scrollWidth > p.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(p).overflowX))
      return true;
  }
  return false;
}
(() => {
  const M = $('main');
  let g = null;
  M.addEventListener(
    'pointerdown',
    e => {
      if (!e.isPrimary) {
        if (g?.on) swpEnd(g, null);
        g = null;
        return;
      }
      if (e.pointerType === 'mouse' || bill() || selMode) return;
      // Un nouveau geste n'attend pas la fin du précédent
      const late = !!sp;
      sp?.done?.();
      if (sp) return;
      const t = late ? document.elementFromPoint(e.clientX, e.clientY) || e.target : e.target,
        edge = !CROOTS.includes(view) && e.clientX - M.getBoundingClientRect().left < 24;
      if (!t.closest?.('.view') || (!edge && swpBusy(t))) return;
      if (edge) e.stopPropagation();
      g = { id: e.pointerId, x0: e.clientX, y0: e.clientY, from: t, edge, L: [] };
    },
    true,
  );
  M.addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x0,
      dy = e.clientY - g.y0;
    if (!g.on) {
      if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) return void (g = null);
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      Object.assign(g, swpBegin(g.from, g.edge), { on: true, x0: e.clientX });
      sp = g;
      try {
        M.setPointerCapture(g.id);
      } catch (_) {}
      return;
    }
    g.L.push([e.timeStamp, e.clientX]);
    while (g.L.length > 2 && e.timeStamp - g.L[0][0] > 90) g.L.shift();
    swpPlace(g, dx);
  });
  const end = e => {
    if (!g || e.pointerId !== g.id) return;
    // En prenant le doigt, `main` le retire au bouton de départ : ce n'est pas une fin
    if (e.type === 'lostpointercapture' && e.target !== M) return;
    const k = g;
    g = null;
    if (!k.on) return;
    spAte = Date.now();
    const a = k.L[0],
      b = k.L.at(-1),
      // Un doigt qui s'est arrêté avant de se lever ne lance plus rien
      v = a && b[0] > a[0] && e.timeStamp - b[0] < 80 ? (b[1] - a[1]) / (b[0] - a[0]) : 0,
      dir = k.x < 0 ? 1 : -1,
      fwd = -v * dir,
      ok =
        e.type === 'pointerup' &&
        k.P[dir] &&
        fwd > -0.2 &&
        (Math.abs(k.x) > k.w * 0.35 || (fwd > 0.3 && Math.abs(k.x) > 16));
    swpEnd(k, ok ? k.P[dir] : null, Math.abs(v));
  };
  M.addEventListener('pointerup', end);
  ['pointercancel', 'lostpointercapture'].forEach(k => M.addEventListener(k, end));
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
