const $ = id => document.getElementById(id);
const esc = s =>
  String(s ?? '').replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
// Ce qui ne se sépare pas en fin de ligne : un guillemet et son mot, un nombre et son unité
const glue = t =>
  t
    .replace(/ (?=[?!:;»€%·])/g, '\u00a0')
    .replace(/([«−]) /g, '$1\u00a0')
    .replace(/(\d) (?=(?:h|min|fois|jours?|mois|ans?|km)(?![\p{L}\d]))/gu, '$1\u00a0')
    .replace(/\u00a0h (?=\d\d(?!\d))/g, '\u00a0h\u00a0');
function glueIn(root) {
  const fix = n => {
    if (n.parentElement?.closest('script,style,textarea,option,[contenteditable]')) return;
    const v = glue(n.data);
    if (v !== n.data) n.data = v;
  };
  if (root.nodeType === 3) return fix(root);
  if (root.nodeType !== 1) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) fix(w.currentNode);
}
// Avant l'affichage : chaque écran en profite, sans que chaque texte ait à y penser
new MutationObserver(L => L.forEach(m => m.addedNodes.forEach(glueIn))).observe(document.body, {
  childList: true,
  subtree: true,
});
glueIn(document.body);
const EUR = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }),
  EUR0 = new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  });
const fm = c => EUR.format(c / 100).replace('-', '−'),
  f0 = c => EUR0.format(c / 100).replace('-', '−');
const fms = c => (c > 0 ? '+' : c < 0 ? '−' : '') + EUR.format(Math.abs(c) / 100);
const cents = v => {
  const x = E.pNum(v);
  return typeof x === 'number' && !Number.isNaN(x) ? x : null;
};
// Préparer un format coûte cent fois plus que de s'en servir. En UTC des deux côtés, le jour écrit
// ne dépend pas du fuseau.
const dateFmt = o => {
  const f = new Intl.DateTimeFormat('fr-FR', { ...o, timeZone: 'UTC' });
  return s => {
    const t = E.utcYMD(s);
    return Number.isNaN(t) ? 'Invalid Date' : f.format(t);
  };
};
const thisYear = s => s.slice(0, 4) === String(new Date().getFullYear()),
  dLong0 = dateFmt({ weekday: 'long', day: 'numeric', month: 'long' }),
  dLong1 = dateFmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
  dShort0 = dateFmt({ day: 'numeric', month: 'short' }),
  dShort1 = dateFmt({ day: 'numeric', month: 'short', year: 'numeric' }),
  dFull0 = dateFmt({ day: 'numeric', month: 'long', year: 'numeric' });
const dLong = s => (thisYear(s) ? dLong0 : dLong1)(s);
const dShort = s => (thisYear(s) ? dShort0 : dShort1)(s).replace(/^1 /, '1er ');
const dFull = s => dFull0(s).replace(/^1 /, '1er ');
const ago = ms => {
  const d = Math.round((Date.now() - ms) / DAY);
  return d <= 0 ? "aujourd'hui" : d === 1 ? 'hier' : `il y a ${d} j`;
};
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const pctS = (a, b, p = pct(a, b)) => (p > 0 ? '+' : p < 0 ? '−' : '') + Math.abs(p) + ' %';
const mask = s => {
  s = String(s || '');
  return s.length <= 4 ? s : '•••• ' + s.slice(-4);
};
const acctName = id => {
  if (!id) return 'Compte non précisé';
  if (id === 'cash') return 'Espèces';
  const a = S.accounts.find(x => x.id === id);
  return a
    ? (a.name || 'Compte') + (a.num ? ' ' + mask(a.num) : '')
    : 'Compte ' + mask(id.slice(2));
};
const icon = (g, cls = '') =>
  `<span class="ic ${cls}" style="--c:${GROUPS[g]?.[1] || '#888'}" aria-hidden="true"><svg><use href="#g-${GROUPS[g]?.[2] || g}"/></svg></span>`;
// Icône de la catégorie elle-même (couleur du groupe) ; repli sur celle du groupe si la
// catégorie n'en a pas (catégorie perso)
let CIC = null;
const cic = (c, cls = '') => {
  if (!CIC)
    CIC = new Set([...document.querySelectorAll('symbol[id^="c-"]')].map(x => x.id.slice(2)));
  const g = grp(c);
  return CIC.has(c)
    ? `<span class="ic ${cls}" style="--c:${GROUPS[g]?.[1] || '#888'}" aria-hidden="true"><svg><use href="#c-${c}"/></svg></span>`
    : icon(g, cls);
};
const mono = (t, cls = '') => cic(t.cat, cls);
// Ce qui a planté, sans ce qui était écrit à l'écran : à copier pour le signaler, jamais envoyé.
const ERRK = 'budget-perso-erreurs',
  errClean = s =>
    String(s || '')
      .replace(/"[^"]*"|«[^»]*»|'[^']{12,}'/g, '…')
      .replace(/\d{3,}(?!:\d)/g, '…')
      .slice(0, 300);
const errList = () => {
  try {
    return JSON.parse(localStorage.getItem(ERRK) || '[]').slice(-8);
  } catch (e) {
    return [];
  }
};
function noteError(e, where) {
  const at = String(e?.stack || '')
    .split('\n')
    .filter(l => /:\d+:\d+/.test(l))
    .slice(0, 3)
    .map(l => l.trim().replace(/\(?https?:\/\/[^\s)]*?(:\d+:\d+)\)?/, '$1'))
    .join(' < ');
  try {
    const L = errList(),
      x = {
        t: new Date().toISOString().slice(0, 16),
        v: NOTES[0].version,
        where,
        m: errClean(e?.message || e),
        at,
      };
    if (L.at(-1)?.m === x.m && L.at(-1)?.where === where) L.pop();
    localStorage.setItem(ERRK, JSON.stringify(L.concat(x)));
  } catch (_) {}
}
const errWhere = () => {
  try {
    return view;
  } catch (e) {
    return 'démarrage';
  }
};
addEventListener('error', e => e.error && noteError(e.error, errWhere()));
addEventListener(
  'unhandledrejection',
  e => e.reason instanceof Error && noteError(e.reason, errWhere()),
);
async function copyReport() {
  const txt = [
    `Budget perso ${NOTES[0].version}, ${window.nativeApp ? 'iPhone' : 'web'}`,
    navigator.userAgent,
    ...errList().map(x => `${x.t} ${x.v} ${x.where} : ${x.m} ${x.at}`),
  ].join('\n');
  try {
    await (window.nativeApp ? nativeApp.copy(txt, false) : navigator.clipboard.writeText(txt));
    toast('Copié');
  } catch (e) {
    toast('Copie refusée, touche encore une fois le bouton');
  }
}
function toast(msg, action) {
  const t = $('toast');
  t.innerHTML = `<span>${esc(msg)}</span>`;
  t.classList.toggle('act', !!action);
  if (action) {
    const b = document.createElement(action.href ? 'a' : 'button');
    b.textContent = action.label;
    if (action.href) {
      b.href = action.href;
      b.target = '_blank';
      b.rel = 'noopener';
      b.className = 'tlink';
      b.onclick = () => {
        t.hidden = true;
      };
    } else
      b.onclick = () => {
        t.hidden = true;
        action.fn();
      };
    t.append(b);
  }
  t.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (t.hidden = true), action ? 7000 : 3500);
}
// Une saisie refusée se dit sous le champ fautif, pas dans une notification loin des yeux.
// Chaque ligne : [champ, refusé ?, quoi écrire] ; renvoie vrai s'il y en a une.
const NOAMT = 'Écris un montant, par exemple 12,50';
let badN = 0;
function wrong(...rows) {
  const L = rows.map(([el, no, say]) => [typeof el === 'string' ? $(el) : el, no, say]);
  L.forEach(([el]) => el?._ok?.());
  const bad = L.filter(([el, no]) => el && no);
  bad.forEach(([el, , say]) => {
    const p = document.createElement('p'),
      seen = el.nextElementSibling?.matches('.msel') ? el.nextElementSibling : el;
    p.className = 'ferr';
    p.id = 'ferr' + badN++;
    p.setAttribute('role', 'alert');
    p.textContent = say;
    (el.closest('.row,.pmo') || seen).after(p);
    seen.setAttribute('aria-invalid', 'true');
    seen.setAttribute('aria-describedby', p.id);
    el._ok = () => {
      p.remove();
      seen.removeAttribute('aria-invalid');
      seen.removeAttribute('aria-describedby');
      ['input', 'change'].forEach(k => el.removeEventListener(k, el._ok));
      delete el._ok;
    };
    ['input', 'change'].forEach(k => el.addEventListener(k, el._ok));
  });
  if (!bad.length) return false;
  const [el] = bad[0];
  (el.nextElementSibling?.matches('.msel') ? el.nextElementSibling : el).focus();
  buzz([20, 40, 20]);
  return true;
}
// Pourquoi Claude n'a pas répondu, et quoi faire. Rien si c'est la personne qui a arrêté.
const aiStop = e => e?.code === 'cancelled' || e?.name === 'AbortError';
const aiWhy = e =>
  !navigator.onLine
    ? 'Pas de réseau : reconnecte-toi, puis réessaie'
    : e?.code === 'not_granted'
      ? window.nativeClaude
        ? "Claude refuse ton code d'accès"
        : "Claude n'a pas ton autorisation"
      : e?.code === 'rate_limited'
        ? 'Trop de demandes à la suite : attends une minute'
        : e?.code === 'sampling_disabled'
          ? 'Claude est coupé : plafond du mois atteint ou clé refusée'
          : "Claude n'a pas répondu, rien n'a changé";
function aiFail(e, again) {
  if (aiStop(e)) return;
  toast(
    aiWhy(e),
    navigator.onLine && e?.code === 'not_granted' && window.nativeClaude
      ? { label: 'Réglages', fn: () => (location.hash = '#reglages/claude') }
      : again && e?.code !== 'sampling_disabled'
        ? { label: 'Réessayer', fn: again }
        : undefined,
  );
}
const ov = $('ov'),
  sh = $('sheet');
let sheetBack = null,
  sheetGuard = null;
let shT = null;
// Clavier sur téléphone
// - jamais ouvert tout seul : au doigt, aucun champ ne prend le focus à l'ouverture d'une
// feuille ou du formulaire
// - se ferme en touchant ailleurs, en faisant défiler, ou avec Entrée sur le dernier champ
// (Entrée passe au champ suivant)
// - la feuille et sa barre d'actions restent au-dessus du clavier (visualViewport)
const FINE = () => matchMedia('(pointer:fine)').matches;
const isField = e =>
  !!e?.matches?.(
    'input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button]):not([type=submit]):not([type=file]):not([type=hidden]),textarea,[contenteditable=""],[contenteditable=true]',
  );
function kbFocus(el) {
  if (el && FINE()) el.focus({ preventScroll: true });
}
function kbHints(root) {
  if (!root) return;
  const L = [...root.querySelectorAll('input,select,textarea')].filter(isField);
  L.forEach((el, i) => {
    if (el.tagName === 'TEXTAREA' || el.hasAttribute('enterkeyhint')) return;
    el.setAttribute(
      'enterkeyhint',
      el.closest('form')
        ? 'go'
        : L.slice(i + 1).some(x => x.tagName !== 'TEXTAREA')
          ? 'next'
          : 'done',
    );
  });
}
(() => {
  let P = null,
    Y = null;
  const ae = () => document.activeElement;
  addEventListener(
    'pointerdown',
    e => {
      P = e.pointerType !== 'mouse' && isField(ae()) ? { x: e.clientX, y: e.clientY } : null;
    },
    true,
  );
  addEventListener(
    'pointerup',
    e => {
      if (!P) return;
      const m = Math.hypot(e.clientX - P.x, e.clientY - P.y);
      P = null;
      if (m > 10) return;
      const t = e.target;
      if (isField(t) || (t.closest?.('label') && isField(t.closest('label').control))) return;
      if (t.closest?.('button,a,select,[role=button],[role=option],.mso,summary')) return;
      if (isField(ae())) ae().blur();
    },
    true,
  );
  addEventListener(
    'touchstart',
    e => {
      Y =
        isField(ae()) && !isField(e.target) && e.target.closest?.('.sheet,.dbody,#main')
          ? e.touches[0].clientY
          : null;
    },
    { passive: true, capture: true },
  );
  addEventListener(
    'touchmove',
    e => {
      if (Y == null) return;
      if (Math.abs(e.touches[0].clientY - Y) > 16) {
        Y = null;
        if (isField(ae())) ae().blur();
      }
    },
    { passive: true, capture: true },
  );
  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.defaultPrevented || e.isComposing) return;
    const t = e.target;
    if (!isField(t) || t.tagName === 'TEXTAREA' || t.closest('form')) return;
    const box = t.closest('.sheet,.dbody');
    if (!box) return;
    const L = [...box.querySelectorAll('input,select,textarea')].filter(
      x => isField(x) && x.tagName !== 'TEXTAREA' && x.offsetParent,
    );
    const n = L[L.indexOf(t) + 1];
    e.preventDefault();
    if (n) n.focus();
    else t.blur();
  });
  const vv = window.visualViewport;
  if (!vv) return;
  let raf = 0;
  const sync = () => {
    raf = 0;
    const kb = Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)),
      on = kb > 80 && isField(ae());
    const r = document.documentElement;
    r.classList.toggle('kbd', on);
    r.style.setProperty('--kb', (on ? kb : 0) + 'px');
    r.style.setProperty('--vvh', Math.round(vv.height) + 'px');
    if (on) {
      const f = ae(),
        sc = f.closest('.sheet,.dbody');
      if (sc) {
        const a = f.getBoundingClientRect(),
          b = sc.getBoundingClientRect(),
          foot = sc.querySelector('.sfoot'),
          fh = foot ? foot.offsetHeight : 0;
        if (a.bottom > b.bottom - fh - 12 || a.top < b.top + 8)
          sc.scrollTop += a.top - b.top - (b.height - fh) / 2 + a.height / 2;
      }
    }
  };
  const q = () => {
    if (!raf) raf = requestAnimationFrame(sync);
  };
  vv.addEventListener('resize', q);
  vv.addEventListener('scroll', q);
  addEventListener('focusin', () => setTimeout(q, 60));
  addEventListener('focusout', () => setTimeout(q, 60));
})();
// Valeur déjà connue (date de la banque, solde estimé, moitié…) : affichée en grisé au lieu
// d'un champ vide.
// Champ texte : placeholder + data-def (repris si on laisse vide). Champ date (pas de
// placeholder sur iPhone) : valeur grisée tant qu'on n'y touche pas (data-dflt).
function dflt(root) {
  (root || document).querySelectorAll('input[data-dflt]').forEach(i => {
    const sync = () => i.classList.toggle('dflt', i.value === i.dataset.dflt);
    if (!i._dw) {
      i._dw = 1;
      i.addEventListener('input', sync);
      i.addEventListener('change', sync);
    }
    sync();
  });
}
const fval = id => {
  const e = $(id);
  return e ? e.value.trim() || e.dataset.def || '' : '';
};
const eur2 = v => (v / 100).toFixed(2).replace('.', ',');
// Une feuille ouverte par-dessus une autre y ramène, au même endroit.
let sheetNext = null;
function sheetOver(open, again) {
  const y = sh.scrollTop;
  open();
  sheetNext = () => {
    again();
    sh.scrollTop = y;
  };
}
function openSheet(html, label = 'Fenêtre') {
  sheetNext = null;
  clearTimeout(shT);
  ov.classList.remove('out', 'flick');
  sh.style.removeProperty('--dy');
  sh.dragReset();
  sheetBack = document.activeElement;

  if (!FINE()) html = html.replace(/\sautofocus(?=[\s>])/g, ' data-af');
  sh.innerHTML = html;
  sh.setAttribute('aria-label', label);
  ov.hidden = false;
  kbHints(sh);
  dflt(sh);
  (
    sh.querySelector('[autofocus]') ||
    sh.querySelector('.sh-h button') ||
    sh.querySelector('button')
  )?.focus({ preventScroll: true });
}
function closeSheet(force) {
  if (ov.classList.contains('out')) return;
  if (!force && sheetGuard && !sheetGuard()) return;
  sheetGuard = null;
  const next = sheetNext;
  sheetNext = null;
  // Après le geste en cours, qui enregistre souvent juste après avoir fermé.
  if (next) setTimeout(() => (ov.hidden || ov.classList.contains('out')) && next());
  if (RM() || ov.hidden) {
    ov.hidden = true;
    sh.innerHTML = '';
  } else {
    ov.classList.add('out');
    clearTimeout(shT);
    shT = setTimeout(() => {
      ov.hidden = true;
      ov.classList.remove('out');
      sh.innerHTML = '';
    }, 210);
  }
  sheetBack?.focus?.();
  if (!demo && TX.length && !onbShown && onbMissing().length)
    setTimeout(() => {
      if (ov.hidden && !onbShown && onbMissing().length) {
        onbShown = true;
        onbStart();
      }
    }, 400);
}
ov.addEventListener('mousedown', e => {
  if (e.target === ov) closeSheet();
});
/**
 * Tirer une feuille vers le bas pour la fermer. Les règles sont celles de Vaul : la feuille se
 * rattrape en plein mouvement, seule la vitesse des derniers instants compte (remonter avant de
 * lâcher, c'est changer d'avis), et le contenu défile d'abord s'il n'est pas tout en haut.
 * `dim` reçoit la part encore visible, de 0 à 1. `close` rend faux si la feuille doit rester.
 */
function dragDown(el, { grip, can = () => true, dim = () => {}, close }) {
  let g = null,
    back = null;
  const at = () => new DOMMatrix(getComputedStyle(el).transform).m42,
    put = y => (el.style.transform = y ? `translateY(${y}px)` : ''),
    hold = y => {
      el.style.animation = el.style.transition = 'none';
      back?.cancel();
      back = null;
      put(y);
    },
    free = t => {
      if (t.closest(grip)) return true;
      for (; t; t = t.parentElement) {
        if (t.scrollTop > 0 || t.onpointermove || t.matches('canvas,[type=range]')) return false;
        if (t === el) return true;
      }
      return false;
    },
    settle = y => {
      dim(1, true);
      put(0);
      if (y && !RM() && el.animate)
        back = el.animate([{ transform: `translateY(${y}px)` }, { transform: 'none' }], {
          duration: 420,
          easing: 'cubic-bezier(.32,.72,0,1)',
        });
    };
  el.dragReset = () => {
    g = null;
    back?.cancel();
    back = null;
    el.style.transform = el.style.animation = el.style.transition = '';
    dim(1);
  };
  el.addEventListener('pointerdown', e => {
    if (g || e.pointerType === 'mouse' || !can()) return;
    const y = at();
    g = { id: e.pointerId, x: e.clientX, y: e.clientY, base: 0, dy: 0, t: e.target, L: [] };
    if (y > 1) {
      g.base = g.dy = y;
      g.held = true;
      hold(y);
    }
  });
  el.addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) return;
    const dy = e.clientY - g.y;
    if (!g.on) {
      const dx = Math.abs(e.clientX - g.x);
      if (!g.held) {
        if (Math.max(dx, Math.abs(dy)) < 6) return;
        if (dy < dx || !free(g.t)) return (g = null);
      }
      g.on = true;
      // Sans les 6 px d'attente, la feuille ferait un saut au départ
      if (!g.held) g.y += 6;
      hold(g.base);
      try {
        el.setPointerCapture(g.id);
      } catch (_) {}
    }
    g.dy = Math.max(0, g.base + e.clientY - g.y);
    g.L.push([e.timeStamp, e.clientY]);
    while (g.L.length > 2 && e.timeStamp - g.L[0][0] > 80) g.L.shift();
    put(g.dy);
    const h = el.offsetHeight,
      far = g.dy > h / 4;
    dim(Math.max(0, 1 - g.dy / h));
    if (far && !g.far) buzz(6);
    g.far = far;
  });
  const end = e => {
    if (!g || e.pointerId !== g.id) return;
    const { dy, on, far, held, L } = g;
    g = null;
    if (!on) return void (held && settle(dy));
    // Le doigt qui se relève n'appuie pas sur ce qu'il y a dessous
    const kill = ev => (ev.preventDefault(), ev.stopPropagation());
    document.addEventListener('click', kill, { capture: true, once: true });
    setTimeout(() => document.removeEventListener('click', kill, true), 60);
    const R = L.filter(x => e.timeStamp - x[0] <= 80),
      [a, b] = [R[0], R.at(-1)],
      v = R.length > 1 ? (b[1] - a[1]) / Math.max(1, b[0] - a[0]) : 0;
    if (e.type === 'pointerup' && (v > 0.4 || (far && v > -0.1)) && close(dy)) return;
    settle(dy);
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}
dragDown(sh, {
  grip: '.sh-h',
  can: () => innerWidth < 760 && !ov.classList.contains('out'),
  dim: (p, soft) => {
    ov.style.transition = soft ? 'background-color .3s' : 'none';
    if (p < 1) ov.style.setProperty('--ob', (0.5 * p).toFixed(3));
    else ov.style.removeProperty('--ob');
  },
  close: dy => {
    sh.style.setProperty('--dy', dy + 'px');
    sh.style.transform = sh.style.animation = '';
    ov.classList.add('flick');
    closeSheet();
    if (ov.hidden || ov.classList.contains('out')) return true;
    ov.classList.remove('flick');
    sh.style.removeProperty('--dy');
    return false;
  },
});
const HEAD = (t, extra = '') =>
  `<div class="sh-h"><h2 class="sp">${t}</h2>${extra}<button class="ib ghost" data-close aria-label="Fermer"><svg class="i"><use href="#i-x"/></svg></button></div>`;
function confirmBox(title, body, okLabel, fn, danger) {
  openSheet(
    `${HEAD(esc(title))}<div>${body}</div><div class="sfoot"><button data-close>Annuler</button><button class="${danger ? 'pri dan' : 'pri'}" id="cfOk">${esc(okLabel)}</button></div>`,
    title,
  );
  $('cfOk').onclick = () => {
    closeSheet(true);
    fn();
  };
}
const catOptions = v =>
  Object.keys(GROUPS)
    .map(
      g =>
        `<optgroup label="${esc(GROUPS[g][0])}">${CATS.filter(c => c[1] === g)
          .map(c => `<option value="${c[0]}" ${c[0] === v ? 'selected' : ''}>${esc(c[2])}</option>`)
          .join('')}</optgroup>`,
    )
    .join('');
const bar = (lab, v, max, col, right, sub, attrs = '') =>
  `<div class="br" ${attrs}><span class="bl"><span class="dot" style="background:${col}"></span>${esc(lab)}</span><span class="tr"><i style="width:${max ? Math.max(1, Math.round((Math.abs(v) / max) * 100)) : 0}%;background:${col}"></i></span><span class="bv">${right}${sub ? `<small>${sub}</small>` : ''}</span></div>`;
