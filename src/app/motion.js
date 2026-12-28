const RM = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// Sur iPhone : sous 10 ms une touche légère, sous 20 une moyenne, au-delà une forte
function buzz(pattern) {
  if (!phoneSet.still) navigator.vibrate?.(pattern);
}
document.addEventListener(
  'click',
  e => {
    if (!e.isTrusted || e.target.closest('#lock')) return;
    const b = e.target.closest(
      'button.pri,button.dan,[role=radio],[role=tab],[role=option],.chips button,.mseg button,summary',
    );
    if (b && !b.disabled) buzz(b.matches('.pri,.dan') ? 8 : 4);
  },
  true,
);
document.addEventListener(
  'change',
  e => e.isTrusted && e.target.matches('input[type=checkbox]') && buzz(6),
  true,
);
// Dessiné par-dessus la page, un effet ne la suit pas : il part dès que son bouton n'est plus là
// (autre écran, feuille ouverte ou fermée, défilement)
function pinned(el, b, from) {
  const label = b.textContent,
    SAME = 'button,a,.tx,[role=button],label';
  const look = () => {
    if (!el.isConnected) return;
    const x = from.left + from.width / 2,
      y = from.top + from.height / 2,
      at = document.elementFromPoint(x, y)?.closest(SAME),
      // Un écran redessiné remplace le bouton par son jumeau
      now = at && (b.contains(at) || at.contains(b) ? b : at.textContent === label ? at : null),
      r = now?.getBoundingClientRect(),
      here =
        r && Math.abs(r.left + r.width / 2 - x) < 12 && Math.abs(r.top + r.height / 2 - y) < 12;
    if (here) requestAnimationFrame(look);
    else el.remove();
  };
  requestAnimationFrame(look);
}
// Vague au point touché (dessinée par-dessus, sans toucher au bouton) + icône qui s'anime
// selon son sens
document.addEventListener(
  'pointerdown',
  e => {
    if (RM()) return;
    const b = e.target.closest('button,a.pri,a.soft,a.seeall,a.qw,.tx,[role=button],label.rl');
    if (!b || b.disabled || b.closest('#wrap,#lock,.vanne')) return;
    // Style Apple : rien ne réagit tant qu'on ne sait pas si c'est un appui ou le début d'un
    // défilement ; les lignes s'éclairent, elles ne font ni vague ni icône qui bouge
    const row = b.matches('.tx'),
      x0 = e.clientX,
      y0 = e.clientY;
    let fired = false,
      dead = false,
      quick = false;
    const fx = () => {
      if (fired || dead) return;
      fired = true;
      if (row) {
        b.classList.add('prs');
        return;
      }
      const sv = b.querySelector(
        ':scope>svg.i,:scope>.ic>svg,:scope>span>svg.i,:scope>.tic>svg,:scope>svg',
      );
      if (sv) {
        const u = sv.querySelector('use');
        sv.dataset.ic = (u?.getAttribute('href') || '').slice(1);
        sv.classList.remove('ani');
        void sv.getBoundingClientRect();
        sv.classList.add('ani');
        clearTimeout(sv._t);
        sv._t = setTimeout(() => sv.classList.remove('ani'), 800);
      }
      if (b.matches('.dan,.ghost.dan')) {
        b.classList.remove('tapd');
        void b.offsetWidth;
        b.classList.add('tapd');
        setTimeout(() => b.classList.remove('tapd'), 450);
      }
      if (b.closest('.bnav,.sw,.wnav,.wside,.mseg')) return;
      const r = b.getBoundingClientRect();
      if (r.width < 24 || r.height < 20) return;
      const cs = getComputedStyle(b);
      const w = document.createElement('span');
      w.className = 'rpw';
      w.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;border-radius:${cs.borderRadius};color:${cs.color}`;
      const d =
          Math.hypot(Math.max(x0 - r.left, r.right - x0), Math.max(y0 - r.top, r.bottom - y0)) * 2,
        p = document.createElement('span');
      p.className = 'rp';
      p.style.cssText = `width:${d}px;height:${d}px;left:${x0 - r.left - d / 2}px;top:${y0 - r.top - d / 2}px`;
      w.appendChild(p);
      document.body.appendChild(w);
      pinned(w, b, r);
      const kill = () => {
        w.classList.add('end');
        setTimeout(() => w.remove(), 420);
      };
      if (quick) setTimeout(kill, 240);
      else {
        addEventListener('pointerup', kill, { once: true });
        addEventListener('pointercancel', kill, { once: true });
      }
      setTimeout(() => w.isConnected && kill(), 1200);
    };
    const tm = setTimeout(fx, row ? 90 : 60);
    const off = () => {
      removeEventListener('pointermove', mv, true);
      removeEventListener('pointerup', up, true);
      removeEventListener('pointercancel', cancel, true);
    };
    const mv = ev => {
      if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 8) {
        dead = true;
        clearTimeout(tm);
        b.classList.remove('prs');
        off();
      }
    };
    const up = () => {
      clearTimeout(tm);
      if (!fired && !dead) {
        quick = true;
        fx();
      }
      if (row) setTimeout(() => b.classList.remove('prs'), 160);
      off();
    };
    const cancel = () => {
      dead = true;
      clearTimeout(tm);
      b.classList.remove('prs');
      off();
    };
    addEventListener('pointermove', mv, true);
    addEventListener('pointerup', up, true);
    addEventListener('pointercancel', cancel, true);
  },
  { passive: true, capture: true },
);

function animOut(els) {
  els = (els || []).filter(Boolean);
  if (!els.length || RM()) return Promise.resolve();
  els.forEach(el => {
    el.style.height = el.offsetHeight + 'px';
    el.style.overflow = 'hidden';
    void el.offsetHeight;
    el.classList.add('gone');
  });
  return new Promise(r => setTimeout(r, 270));
}
const rowsOf = ids =>
  ids.map(
    id =>
      document.querySelector(`#list .tx[data-id="${CSS.escape(id)}"]`)?.closest('.txg') ||
      document.querySelector(`#list .tx[data-id="${CSS.escape(id)}"]`),
  );
// Suppressions immédiates (règle, ligne de ventilation, restauration) : la ligne se replie,
// puis l'action se fait
document.addEventListener(
  'click',
  e => {
    const b = e.target.closest('[data-rdel],[data-rmspl],[data-rest]');
    if (!b || b._go || RM()) return;
    const row = b.closest('.rl,.spl,.ri');
    if (!row) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    animOut([row]).then(() => {
      b._go = 1;
      b.click();
    });
  },
  true,
);

// Ressorts (D3 Motion) : x'' = -k(x - cible) - c·v, intégré par pas de 1/120 s
const SPR = {
  follow: [900, 50],
  settle: [280, 22],
  soft: [260, 24],
  lead: [620, 36],
  trail: [190, 19],
  pop: [520, 16],
  fade: [420, 32],
};
function sprg(x0, p = 'settle') {
  let x = x0,
    v = 0,
    g = x0,
    [k, c] = SPR[p] || SPR.settle;
  return {
    get x() {
      return x;
    },
    get v() {
      return v;
    },
    get g() {
      return g;
    },
    to(t, q) {
      g = t;
      if (q && SPR[q]) [k, c] = SPR[q];
    },
    snap(t) {
      x = g = t;
      v = 0;
    },
    step(dt) {
      const n = Math.max(1, Math.ceil(dt * 120)),
        h = dt / n;
      for (let i = 0; i < n; i++) {
        v += (-k * (x - g) - c * v) * h;
        x += v * h;
      }
      return x;
    },
    done(e = 0.5) {
      return Math.abs(x - g) < e && Math.abs(v) < e * 8;
    },
  };
}
const LOOP = new Set();
let loopT = 0;
function loopTick(t) {
  const dt = loopT ? Math.min(0.05, (t - loopT) / 1000) : 1 / 60;
  loopT = t;
  for (const f of [...LOOP]) if (f(dt) === false) LOOP.delete(f);
  if (LOOP.size) requestAnimationFrame(loopTick);
  else loopT = 0;
}
function loopRun(f) {
  if (LOOP.has(f)) return;
  const idle = !LOOP.size;
  LOOP.add(f);
  if (idle) requestAnimationFrame(loopTick);
}
// Pastille élastique : bord avant rapide (lead), bord arrière lent (trail) → elle s'étire puis
// se resserre
function rubber(host, rectOf) {
  let L = null,
    R = null,
    on = false;
  const put = () => {
    host.style.setProperty('--l', L.x.toFixed(2) + 'px');
    host.style.setProperty('--w', Math.max(6, R.x - L.x).toFixed(2) + 'px');
  };
  const f = dt => {
    L.step(dt);
    R.step(dt);
    put();
    if (L.done() && R.done()) {
      L.snap(L.g);
      R.snap(R.g);
      put();
      on = false;
      return false;
    }
  };
  return function (snap) {
    const r = rectOf();
    if (!r) {
      host.classList.remove('rbon');
      return;
    }
    host.classList.add('rbon');
    if (!L || snap || RM()) {
      L = sprg(r.l, 'lead');
      R = sprg(r.r, 'lead');
      L.snap(r.l);
      R.snap(r.r);
      put();
      return;
    }
    if (Math.abs(L.g - r.l) < 0.5 && Math.abs(R.g - r.r) < 0.5) return;
    const right = r.l > L.g;
    L.to(r.l, right ? 'trail' : 'lead');
    R.to(r.r, right ? 'lead' : 'trail');
    if (!on) {
      on = true;
      loopRun(f);
    }
  };
}
let bdock = null;
function dockMove(snap) {
  const n = document.querySelector('.bnav');
  if (!n || !n.offsetWidth) return;
  bdock =
    bdock ||
    rubber(n, () => {
      const a = n.querySelector('a[aria-current=page]');
      if (!a) return null;
      return { l: a.offsetLeft + 2, r: a.offsetLeft + a.offsetWidth - 2 };
    });
  bdock(snap);
  const a = n.querySelector('a[aria-current=page]');
  if (a) {
    n.style.setProperty('--t', a.offsetTop + 1 + 'px');
    n.style.setProperty('--h', a.offsetHeight - 2 + 'px');
  }
}
addEventListener('resize', () => {
  dockMove(true);
  document.querySelectorAll('.mseg').forEach(w => w._rb && w._rb(true));
});
function msegMove(w, snap) {
  if (!w.isConnected || !w.offsetWidth) return;
  w._rb =
    w._rb ||
    rubber(w, () => {
      const b = w.querySelector('[aria-checked=true]');
      return b ? { l: b.offsetLeft, r: b.offsetLeft + b.offsetWidth } : null;
    });
  w._rb(snap || !w._seen);
  w._seen = true;
}
// Compteur à rouleaux : chaque chiffre roule vers sa valeur, sans bouger la mise en page
const ODO_SEL = '.hero .hv,.tile b,.balc b.tn,.capc .sp b,.cashc b';
function odo(el, from) {
  if (RM() || booting || !el || el._odo) return;
  const to = el.textContent;
  if (!/\d/.test(to)) return;
  const cs = getComputedStyle(el),
    fs = parseFloat(cs.fontSize),
    lh = parseFloat(cs.lineHeight) || fs * 1.2,
    h0 = el.getBoundingClientRect().height;
  let f = from == null ? to.replace(/\d/g, '0') : String(from);
  const fd = f.replace(/\D/g, ''),
    td = to.replace(/\D/g, '');
  if (fd === td) return;
  const fp = fd.padStart(td.length, '0').slice(-td.length);
  let k = 0,
    n = 0,
    html = '';
  for (const ch of to) {
    if (/\d/.test(ch)) {
      const a = +fp[k],
        b = +ch;
      k++;
      html += `<span class="odc"><span class="odr" style="--a:${a};--b:${b};--k:${n++}"><i>0</i><i>1</i><i>2</i><i>3</i><i>4</i><i>5</i><i>6</i><i>7</i><i>8</i><i>9</i></span></span>`;
    } else
      html += `<span class="odx">${ch === ' ' || ch === ' ' || ch === ' ' ? ' ' : esc(ch)}</span>`;
  }
  el._odo = 1;
  el.setAttribute('aria-label', to);
  el.style.setProperty('--lh', lh + 'px');
  el.innerHTML = `<span class="odw" aria-hidden="true">${html}</span>`;
  el.classList.add('odon');
  if (Math.abs(el.getBoundingClientRect().height - h0) > 1) {
    el.textContent = to;
    el.classList.remove('odon');
    el.removeAttribute('aria-label');
    el._odo = 0;
    return;
  }
  el.offsetWidth;
  el.classList.add('odgo');
  setTimeout(
    () => {
      if (el.classList.contains('odgo')) {
        el.textContent = to;
        el.classList.remove('odon', 'odgo');
        el.removeAttribute('aria-label');
      }
      el._odo = 0;
    },
    760 + n * 45,
  );
}
const ODO_LAST = new Map();
function odoKey(el, i) {
  const t = el.closest('.tile,.hero,.balc,.capc,.cashc');
  return (t?.dataset.k || t?.className.split(' ')[0] || 'x') + ':' + i;
}
function odoTrack(d, entering) {
  d.querySelectorAll(ODO_SEL).forEach((el, i) => {
    const k = odoKey(el, i),
      now = el.textContent,
      prev = ODO_LAST.get(k);
    ODO_LAST.set(k, now);
    if (entering) return;
    if (
      prev != null &&
      prev !== now &&
      prev.replace(/\D/g, '').length === now.replace(/\D/g, '').length
    )
      odo(el, prev);
  });
}
// Copier : l'icône s'efface, une coche se dessine, une pastille « Copié » monte puis repart
function okFlash(b) {
  if (!b) return;
  const sv = b.querySelector('svg');
  if (!sv) return;
  clearTimeout(b._ok);
  b.classList.remove('okb');
  b.querySelector('.okck')?.remove();
  document.querySelectorAll('.okp').forEach(p => p._b === b && p.remove());
  const ck = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  ck.setAttribute('viewBox', '0 0 24 24');
  ck.setAttribute('class', 'i okck');
  ck.innerHTML = '<path pathLength="1" d="M5 12.5l4.5 4.5L19 7.5"/>';
  if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
  sv.after(ck);
  const r = sv.getBoundingClientRect(),
    br = b.getBoundingClientRect();
  ck.style.left = r.left - br.left + 'px';
  ck.style.top = r.top - br.top + 'px';
  ck.style.width = r.width + 'px';
  ck.style.height = r.height + 'px';
  b.classList.add('okf');
  const p = document.createElement('span');
  p.className = 'okp';
  p.setAttribute('role', 'status');
  p.textContent = 'Copié';
  p._b = b;
  document.body.append(p);
  const pw = p.offsetWidth;
  p.style.left = Math.max(8, Math.min(innerWidth - pw - 8, br.left + br.width / 2 - pw / 2)) + 'px';
  p.style.top = Math.max(8, br.top - p.offsetHeight - 8) + 'px';
  requestAnimationFrame(() => p.classList.add('in'));
  pinned(p, b, br);
  b._ok = setTimeout(() => {
    b.classList.remove('okf');
    b.classList.add('okb');
    setTimeout(() => b.classList.remove('okb'), 450);
    ck.classList.add('out');
    p.classList.remove('in');
    p.classList.add('out');
    setTimeout(() => {
      ck.remove();
      p.remove();
    }, 380);
  }, 1600);
}
// Curseur gélatine : le pouce s'écrase et s'étire selon la vitesse
const JEL = new WeakMap();
document.addEventListener(
  'input',
  e => {
    const r = e.target;
    if (r.type !== 'range' || RM()) return;
    const now = performance.now(),
      j = JEL.get(r) || { v: +r.value, t: now, s: sprg(0, 'pop') },
      span = (+r.max || 100) - (+r.min || 0) || 1;
    const vel = ((+r.value - j.v) / span / Math.max(8, now - j.t)) * 1000;
    if (!r.closest('#qz') && +r.value !== j.v && now - (j.bz || 0) > 50) {
      j.bz = now;
      buzz(3);
    }
    j.v = +r.value;
    j.t = now;
    JEL.set(r, j);
    j.s.to(Math.max(-0.45, Math.min(0.45, vel * 0.12)));
    if (!j.on) {
      j.on = 1;
      loopRun(function f(dt) {
        j.s.step(dt);
        if (performance.now() - j.t > 40) j.s.to(0);
        r.style.setProperty('--sq', Math.abs(j.s.x).toFixed(3));
        if (j.s.done(0.004) && performance.now() - j.t > 40) {
          r.style.setProperty('--sq', 0);
          j.on = 0;
          return false;
        }
      });
    }
  },
  true,
);
// Maintenir pour confirmer (actions destructrices)
function holdBtn(b, ms, done) {
  let t0 = 0,
    raf = 0,
    ok = false;
  const P = sprg(0, 'soft');
  const tickH = () => {
    const p = Math.min(1, (performance.now() - t0) / ms);
    b.style.setProperty('--hp', p.toFixed(3));
    if (p >= 1) {
      ok = true;
      b.classList.add('hdone');
      buzz(18);
      stop(true);
      done();
      return;
    }
    raf = requestAnimationFrame(tickH);
  };
  const start = e => {
    if (ok || b.disabled || t0) return;
    if (e.type === 'pointerdown' && e.button !== 0) return;
    e.preventDefault();
    t0 = performance.now();
    b.classList.add('hold');
    raf = requestAnimationFrame(tickH);
  };
  const stop = fin => {
    cancelAnimationFrame(raf);
    if (!t0) return;
    const p = parseFloat(b.style.getPropertyValue('--hp')) || 0;
    t0 = 0;
    b.classList.remove('hold');
    if (fin === true) return;
    P.snap(p);
    P.to(0);
    loopRun(dt => {
      P.step(dt);
      b.style.setProperty('--hp', Math.max(0, P.x).toFixed(3));
      if (P.done(0.003)) {
        b.style.setProperty('--hp', 0);
        return false;
      }
    });
  };
  b.classList.add('holdb');
  b.dataset.l = b.textContent.trim();
  b.addEventListener('pointerdown', start);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(k => b.addEventListener(k, () => stop()));
  b.addEventListener('keydown', e => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!e.repeat) start(e);
    }
  });
  b.addEventListener('keyup', e => {
    if (e.key === ' ' || e.key === 'Enter') stop();
  });
  b.addEventListener('contextmenu', e => e.preventDefault());
}

if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
  const MG = new WeakMap();
  document.addEventListener(
    'pointermove',
    e => {
      if (RM()) return;
      const b = e.target.closest?.('.pri,.fab,.side .fab');
      document.querySelectorAll('.magon').forEach(x => {
        if (x !== b) {
          const m = MG.get(x);
          m && (m.x.to(0), m.y.to(0), m.run());
        }
      });
      if (!b) return;
      let m = MG.get(b);
      if (!m) {
        const x = sprg(0, 'settle'),
          y = sprg(0, 'settle');
        m = {
          x,
          y,
          on: 0,
          run() {
            if (m.on) return;
            m.on = 1;
            loopRun(dt => {
              x.step(dt);
              y.step(dt);
              b.style.translate = `${x.x.toFixed(2)}px ${y.x.toFixed(2)}px`;
              if (x.done(0.05) && y.done(0.05) && !x.g && !y.g) {
                b.style.translate = '';
                b.classList.remove('magon');
                m.on = 0;
                return false;
              }
            });
          },
        };
        MG.set(b, m);
      }
      const r = b.getBoundingClientRect();
      b.classList.add('magon');
      m.x.to((e.clientX - r.left - r.width / 2) * 0.18);
      m.y.to((e.clientY - r.top - r.height / 2) * 0.22);
      m.run();
    },
    { passive: true },
  );
}
// Thème : fondu enchaîné
let themeNow;
// Élargir ou rétrécir la page elle-même : tout suit, du texte aux boutons, sans rien recouper
const SIZES = { grand: 1.12, max: 1.22 };
function sizeSet(k) {
  const m = document.querySelector('meta[name=viewport]'),
    f = SIZES[k],
    w = Math.min(screen.width, screen.height);
  if (!m || (!f && !m._was) || w > 600) return;
  m._was ||= m.content;
  const c = f
    ? `width=${Math.max(320, Math.round(w / f))},viewport-fit=cover,user-scalable=no`
    : m._was;
  if (m.content !== c) m.content = c;
}
function themeSet(th) {
  const v = th === 'system' || !th ? '' : th,
    first = themeNow === undefined;
  if (v === themeNow) return;
  themeNow = v;
  const go = () => {
    document.documentElement.dataset.appTheme = v;
  };
  if (!first && !RM() && document.startViewTransition && !document.hidden) {
    try {
      const t = document.startViewTransition(go);
      [t.ready, t.finished, t.updateCallbackDone].forEach(p => p && p.catch(() => {}));
    } catch (e) {
      go();
    }
  } else go();
}
let dashIn = true;

const rngP = r => {
  const mn = +r.min || 0,
    mx = +r.max || 100;
  r.style.setProperty('--p', ((+r.value - mn) / (mx - mn || 1)) * 100 + '%');
};
document.addEventListener(
  'input',
  e => {
    if (e.target.type === 'range') rngP(e.target);
  },
  true,
);
new MutationObserver(() => document.querySelectorAll('input[type=range]').forEach(rngP)).observe(
  document.documentElement,
  { childList: true, subtree: true },
);
document.addEventListener(
  'pointermove',
  e => {
    const t = e.target.closest?.('.tile');
    if (!t) return;
    const r = t.getBoundingClientRect();
    t.style.setProperty('--mx', e.clientX - r.left + 'px');
    t.style.setProperty('--my', e.clientY - r.top + 'px');
  },
  { passive: true },
);
function dashEnter(d) {
  if (!dashIn || booting) return;
  dashIn = false;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  [...d.children].forEach((c, i) => {
    c.style.setProperty('--i', Math.min(i, 10));
    c.classList.add('dzin');
  });
  setTimeout(() => d.querySelectorAll('.dzin').forEach(c => c.classList.remove('dzin')), 1400);
  d.querySelectorAll('.hero .hv,.tile b,.balc b.tn,.capc .sp b,.cashc b').forEach((b, i) =>
    setTimeout(() => odo(b), i ? 120 + i * 60 : 0),
  );
}
// Rien d'importé, rien de réglé : les chiffres de départ ne sont ceux de personne, on ne les montre pas
const fresh = () =>
  !demo && !TX.length && !onbDone().length && !S.bal && !S.revSet && S.budget == null;
function startCard(d) {
  const row = (at, c, ic, t, s = '') =>
    `<button ${at}><span class="ic" style="--c:${c}"><svg><use href="#${ic}"/></svg></span><span class="sp"><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span></button>`;
  d.innerHTML = `<div class="card start"><h2>Par quoi on commence ?</h2><div class="menu">${row('data-act="import" class="on"', 'var(--acc-ink)', 'i-up', 'Importer un relevé', 'CSV, Excel, OFX ou ZIP')}${row('data-act="add"', 'var(--acc)', 'i-plus', 'Ajouter une dépense')}${row('id="stBk"', 'var(--pos)', 'i-in', 'Restaurer une sauvegarde')}${row('id="stDemo"', 'var(--warn)', 'i-chart', "Voir l'exemple")}</div></div>`;
  $('stDemo').onclick = () => {
    loadDemo();
    render();
  };
  $('stBk').onclick = () => {
    const i = document.createElement('input');
    i.type = 'file';
    i.accept = '.json,application/json';
    i.onchange = () => i.files[0] && restoreFile(i.files[0]);
    i.click();
  };
}
function renderDash() {
  if (fresh()) {
    startCard($('dash'));
    try {
      liveBar($('dash'));
    } catch (e) {
      console.error(e);
    }
    return;
  }
  renderDash0();
  requestAnimationFrame(heroCount);
  const d = $('dash');
  if (!d || (demo && !TX.length)) return;
  if (!homeOff)
    try {
      vanBar(d);
      const l = document.createElement('div');
      if (liveBar(l)) d.prepend(l);
    } catch (e) {
      console.error(e);
    }
  if (homeOff < 0) {
    d.insertAdjacentHTML('beforeend', dashCards(stats(homeOff)));
    const en = dashIn;
    requestAnimationFrame(() => {
      dashEnter(d);
      odoTrack(d, en);
    });
    return;
  }
  try {
    dashExtras(d);
  } catch (e) {
    console.error(e);
  }
  try {
    d.insertAdjacentHTML('beforeend', dashCards(stats(0)));
  } catch (e) {
    console.error(e);
  }
  const L = refGroups(
    TX.filter(t => !t.demo || demo)
      .slice()
      .sort((a, b) => b.d.localeCompare(a.d) || b.id.localeCompare(a.id)),
  ).slice(0, 5);
  const ent = dashIn;
  requestAnimationFrame(() => {
    dashEnter(d);
    odoTrack(d, ent);
  });
  if (L.length)
    d.insertAdjacentHTML(
      'beforeend',
      `<div class="recent"><div class="row" style="flex-wrap:nowrap;margin:18px 4px 8px"><h2 class="sp" style="margin:0">Dernières opérations</h2><a class="soft seeall" href="#operations">Tout voir<svg class="i"><use href="#i-r"/></svg></a></div><div class="list">${L.map(t => rowHTML(t, lastImpId())).join('')}</div></div>`,
    );
  homeFold(d);
}
function dashCards(s) {
  const M = {};
  (s.cur || []).forEach(t => {
    if (t.amt >= 0 || isTr(t.cat)) return;
    const k = disp(t),
      m = M[k] || (M[k] = { v: 0, n: 0, g: grp(t.cat) || 'divers' });
    m.v -= t.amt;
    m.n++;
  });
  const top = Object.entries(M)
      .sort((a, b) => b[1].v - a[1].v)
      .slice(0, 6),
    ab = (s.sb || []).filter(aboPaid).reduce((a, x) => a + x.mon, 0),
    up = (s.upL || [])
      .slice()
      .sort((a, b) => a.d - b.d)
      .slice(0, 4);
  let h = !s.live
    ? ''
    : `<div class="card dk"><div class="row" style="flex-wrap:nowrap"><h3 class="sp">Prochains prélèvements</h3>${ab ? `<span class="sm mut nw">${esc(f0(ab))}/mois d'abos</span>` : ''}</div>${up.map(o => `<button class="hab" data-goto="abonnements">${icon('abo', 's')}<span class="sp"><b>${esc(o.s.name)}</b><small>${esc(dShort(ymd(o.d)))}${o.s.status !== 'confirmé' ? ' · estimé' : ''}</small></span><b class="tn">${esc(fm(o.s.amt))}</b></button>`).join('') || `<p class="sm mut">Rien de prévu</p>`}</div>`;
  if (top.length)
    h += `<div class="card dk wide"><div class="row"><h3 class="sp">Où tu dépenses le plus</h3><span class="sm mut">cette période</span></div><div class="dkl">${top.map(([k, m]) => `<button class="hab" data-merch="${esc(k)}">${icon(m.g, 's')}<span class="sp"><b>${esc(k)}</b><small>${m.n} fois</small></span><b class="tn">${esc(f0(m.v))}</b></button>`).join('')}</div></div>`;
  return h;
}
