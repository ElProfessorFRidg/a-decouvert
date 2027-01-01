// Deux habillages de la même app : « Classique », et « Billet » au choix dans Réglages. Mêmes
// données, mêmes calculs. Billet a été imposé un temps sous le nom 'billet' : ce nom et l'ancienne
// clé sont ignorés exprès, pour que chacun retrouve Classique.
const UI0 = 'classique';
const bill = () => (S.ui || UI0) === 'neuf';
const UIK = 'budget-perso-interface';
const TO_BILL = { accueil: 'mois', plus: 'toi' },
  TO_CLASSIC = {
    mois: 'accueil',
    toi: 'plus',
    plan: 'budgets',
    part: 'analyse',
    fiche: 'operations',
  };
const ROOTS = ['mois', 'operations', 'plan', 'toi'];
// Écrans qui dessinent eux-mêmes leur en-tête, et ceux qui parlent d'une chose précise.
const OWN = [
    'mois',
    'plan',
    'toi',
    'part',
    'fiche',
    'jepeux',
    'demande',
    'sortie',
    'boulot',
    'dettes',
  ],
  ABOUT = ['part', 'fiche', 'jepeux', 'demande', 'sortie', 'boulot', 'dettes'];
const UPOF = {
  trier: 'mois',
  part: 'mois',
  jepeux: 'mois',
  calendrier: 'plan',
  abonnements: 'plan',
  budgets: 'plan',
  analyse: 'toi',
  imports: 'toi',
  reglages: 'toi',
  fiche: 'toi',
  demande: 'toi',
  sortie: 'mois',
  boulot: 'plan',
  dettes: 'plan',
  carte: 'toi',
};
// Chemin parcouru depuis un onglet : « retour » ramène d'où l'on vient, pas à un menu.
let trail = [];
const rootOf = v => {
  const R = bill() ? ROOTS : CROOTS;
  return R.includes(v) ? v : R.includes(trail[0]) ? trail[0] : bill() ? UPOF[v] || 'mois' : 'plus';
};
const homeOf = v => (bill() ? TO_BILL : TO_CLASSIC)[v] || v;
function trailTo(h, v) {
  // Remonter à une liste oublie ses parties : le retour suivant n'y replonge pas
  while (trail.at(-1)?.startsWith(h + '/')) trail.pop();
  if ((bill() ? ROOTS : CROOTS).includes(v)) trail = [h];
  else if (trail.at(-2) === h) trail.pop();
  else if (trail.at(-1) !== h) trail.push(h);
  if (!bill()) tabTrails[rootOf(v)] = [...(CROOTS.includes(trail[0]) ? [] : ['plus']), ...trail];
}
/**
 * Chaque onglet garde son chemin : revenir sur « Plus » rouvre la page des réglages quittée, avec
 * ce qu'elle avait de déplié. Toucher l'onglet où l'on est déjà remonte à son début.
 */
const tabTrails = {},
  unfolded = {};
let tabDir = 0;
const tabTop = h => tabTrails[h]?.at(-1) || h,
  tabUse = h => (trail = [...(tabTrails[h] || [h])]);
function tabGo(h) {
  const from = rootOf(view);
  if (h === from && h === view) {
    if (h === 'accueil' && homeOff < 0) {
      homeOff = 0;
      dashIn = true;
      render();
    }
    scrollTo({ top: 0, behavior: RM() ? 'auto' : 'smooth' });
    return;
  }
  if (h === from) return void (location.hash = '#' + h);
  tabDir = Math.sign(CROOTS.indexOf(h) - CROOTS.indexOf(from));
  const to = tabTop(h);
  scrolls[hereKey()] = scrollY;
  foldSave();
  try {
    history.pushState(null, '', '#' + to);
  } catch (e) {
    tabUse(h);
    tabDir = 0;
    location.hash = '#' + to;
    return;
  }
  const left = swpLeave();
  tabUse(h);
  route();
  scrollTo(0, scrolls[hereKey()] || 0);
  left?.();
  tabDir = 0;
}
const foldsOf = el =>
  [...el.querySelectorAll('details')].map(d => [d, d.querySelector('summary')?.textContent.trim()]);
function foldSave() {
  unfolded[hereKey()] = foldsOf($('v-' + view)).flatMap(([d, k]) => (d.open ? [k] : []));
}
function foldBack(v, key) {
  if (unfolded[key]?.length)
    foldsOf($('v-' + v)).forEach(([d, k]) => unfolded[key].includes(k) && (d.open = true));
}
const goBack = () => {
  const prev = trail.at(-2);
  location.hash = '#' + (prev || rootOf(view));
};
const goTo = h => (location.hash = '#' + h);
const pageOf = (v, x) => `${v}/${encodeURIComponent(x)}`;

let uiNow = null;
const NAVB = [
  ['mois', 'i-bill', 'Mois'],
  ['operations', 'i-list', 'Relevé', true],
  null,
  ['plan', 'i-curve', 'Plan'],
  ['toi', 'i-user', 'Toi'],
];
let navClassic = '',
  sideClassic = null;
function uiApply() {
  const on = bill();
  if (uiNow === on) return;
  const n = document.querySelector('.bnav');
  if (uiNow == null) navClassic = n.innerHTML;
  uiNow = on;
  document.documentElement.classList.toggle('bill', on);
  try {
    localStorage.setItem(UIK, on ? 'neuf' : 'classique');
  } catch (e) {}
  n.querySelectorAll('a,button').forEach(x => x.remove());
  n.insertAdjacentHTML(
    'beforeend',
    on
      ? NAVB.map(x =>
          x
            ? `<a href="#${x[0]}"><svg class="i"><use href="#${x[1]}"/></svg>${x[2]}${x[3] ? '<span class="badge" data-badge hidden></span>' : ''}</a>`
            : '<button class="fab" data-act="write" aria-label="Écrire"><svg class="i"><use href="#i-edit"/></svg><span>Écrire</span></button>',
        ).join('')
      : navClassic,
  );
  const side = document.querySelector('.side');
  // Ces écrans gardent leurs champs d'un rendu à l'autre : ils repartent de zéro
  ['jepeux', 'demande'].forEach(k => ($('v-' + k).innerHTML = ''));
  sideClassic = sideClassic || [...side.querySelectorAll('a')].map(a => a.outerHTML);
  side.querySelectorAll('a').forEach(a => a.remove());
  side.querySelector('.brand').insertAdjacentHTML(
    'afterend',
    (on
      ? NAVB.filter(Boolean)
          .map(x => `<a href="#${x[0]}"><svg class="i"><use href="#${x[1]}"/></svg>${x[2]}</a>`)
          .concat(sideClassic.slice(2))
      : sideClassic
    ).join(''),
  );
  side.querySelector('[data-act=add],[data-act=write]').dataset.act = on ? 'write' : 'add';
  bdock = null;
  barSent = '';
}
// La couleur plein écran d'une réponse ou du tri, posée derrière tout l'écran.
function toneSet(t) {
  const d = document.documentElement.dataset;
  if (t && bill()) d.tone = t;
  else delete d.tone;
}

// Zoom : l'écran suivant s'ouvre depuis la part touchée.
let zoomBox = null;
function zoomIn(el) {
  const r = zoomBox;
  zoomBox = null;
  if (!r || RM() || !el.animate) return;
  const a = el.getBoundingClientRect(),
    w = innerWidth,
    h = innerHeight;
  el.animate(
    [
      {
        clipPath: `inset(${Math.max(0, r.top - a.top)}px ${Math.max(0, w - r.right)}px ${Math.max(0, a.height - (r.bottom - a.top))}px ${Math.max(0, r.left)}px round 8px)`,
      },
      { clipPath: `inset(0px 0px ${Math.max(0, a.height - h)}px 0px round 0px)` },
    ],
    { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' },
  );
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-page]');
  if (!b) return;
  if (b.classList.contains('pc')) zoomBox = b.getBoundingClientRect();
  buzz(4);
  if (location.hash === '#' + b.dataset.page) route();
  else goTo(b.dataset.page);
});
document.addEventListener('click', e => {
  if (bill() && e.target.closest('[data-back]')) goBack();
});

// Dans le relevé, plus la dépense pèse, plus sa ligne est haute.
const billW = v =>
  ['', '', ' w2', ' w3', ' w4'][
    Math.abs(v) >= 10000 ? 4 : Math.abs(v) >= 4000 ? 3 : Math.abs(v) >= 1500 ? 2 : 1
  ];

// Montants : le chiffre en grand, l'euro en petit.
const bigN = v =>
  `${v < 0 ? '−' : ''}${esc(f0(Math.abs(v)).replace(/[\s\u00a0\u202f]*€/, ''))}<small>€</small>`;
const bigF = v =>
  `${v < 0 ? '−' : ''}${esc(fm(Math.abs(v)).replace(/[\s\u00a0\u202f]*€/, ''))}<small>€</small>`;
const len0 = v => f0(Math.abs(v)).replace(/[^0-9]/g, '').length + (v < 0 ? 0.6 : 0);
const m0 = v => (v < 0 ? '−' : '') + f0(Math.abs(v));
// « 5 janvier » dans une phrase, « 5 janv. » dans un tableau.
const dSay = d =>
  E.pYMD(d.slice(0, 10))
    .toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
    .replace(/^1 /, '1er ');
// Une date proche se passe de l'année.
const dNear = d =>
  E.pYMD(d.slice(0, 10))
    .toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
    .replace(/^1 /, '1er ');
const evN = n => n.split(' · ').pop();
const svgI = (id, s = 22) =>
  `<svg class="i" style="width:${s}px;height:${s}px"><use href="#${id}"/></svg>`;
let CSYM = null;
const catI = (c, s = 22) => {
  CSYM = CSYM || new Set([...document.querySelectorAll('symbol')].map(x => x.id));
  const g = grp(c);
  return svgI(CSYM.has('c-' + c) ? 'c-' + c : 'g-' + (GROUPS[g]?.[2] || g), s);
};
const grpI = (g, s = 22) => svgI('g-' + (GROUPS[g]?.[2] || g), s);
const SHORT = {
  soiree: 'Sorties',
  abo: 'Abonnements',
  sante: 'Santé',
  logement: 'Logement',
  famille: 'Famille',
  banque: 'Banque',
  admin: 'Papiers',
};
const grpN = g => SHORT[g] || GROUPS[g]?.[0] || 'Divers';
// Classique a déjà son titre et sa flèche en haut de l'écran.
const headB = (left, right = '') =>
  bill() ? `<div class="bh">${left}<span class="sp"></span>${right}</div>` : '';
const backB = (label = '') =>
  `<button class="nb box" data-back>${svgI('i-l', 20)}${esc(label || BACKN[trail.at(-2)?.split('/')[0]] || 'Retour')}</button>`;
const BACKN = {
  mois: 'Mois',
  operations: 'Relevé',
  plan: 'Plan',
  toi: 'Toi',
  part: 'Retour',
  fiche: 'Retour',
  demande: 'Question',
  sortie: 'Ce soir',
  calendrier: 'Calendrier',
  analyse: 'Analyse',
};

// Un carré par somme, à l'échelle. Une part trop petite pour être lue et touchée reçoit le
// minimum, pris sur ses voisines : l'ordre des tailles, lui, ne bouge pas.
function tiles(L, W, H, y = 0, mw = 76, mh = 50, gap = 3) {
  const out = [],
    need = (n, side, a, b) => Math.ceil(n / Math.max(1, Math.floor((side + gap) / b))) * a,
    cut = (A, x, y, w, h) => {
      if (A.length === 1) return out.push({ ...A[0], real: A[0].v, x, y, w: w - gap, h: h - gap });
      const tot = A.reduce((s, p) => s + p.v, 0);
      let j = 0,
        sum = 0;
      do sum += A[j++].v;
      while (j < A.length - 1 && Math.abs((sum + A[j].v) / tot - 0.5) < Math.abs(sum / tot - 0.5));
      const a = A.slice(0, j),
        b = A.slice(j),
        fits = v =>
          v
            ? [need(a.length, h, mw, mh), need(b.length, h, mw, mh), w]
            : [need(a.length, w, mh, mw), need(b.length, w, mh, mw), h],
        ok = ([p, q, side]) => p + q <= side;
      let v = w >= h * 0.95;
      if (!ok(fits(v)) && ok(fits(!v))) v = !v;
      const [na, nb, side] = fits(v),
        at =
          na + nb > side
            ? (side * na) / (na + nb)
            : Math.max(na, Math.min(side - nb, (side * sum) / tot));
      if (v) {
        cut(a, x, y, at, h);
        cut(b, x + at, y, w - at, h);
      } else {
        cut(a, x, y, w, at);
        cut(b, x, y + at, w, h - at);
      }
    };
  if (L.length) cut(L, 0, y, W + gap, H + gap);
  return out;
}
// Trop de miettes pour la place : elles sont réunies en une seule part.
function layout(L, W, H, rest, y = 0, mw = 76, mh = 50) {
  let A = L.filter(p => p.v > 0).sort((p, q) => q.v - p.v);
  const tot = A.reduce((s, p) => s + p.v, 0),
    room = Math.max(1, Math.floor((W + 3) / mw) * Math.floor((H + 3) / mh)),
    small = A.filter((p, i) => !p.keep && ((p.v / tot) * W * H < mw * mh * 0.22 || i >= room - 1));
  if (rest && small.length > 1) {
    A = A.filter(p => !small.includes(p));
    A.push(
      rest(
        small,
        small.reduce((s, p) => s + p.v, 0),
      ),
    );
    A.sort((p, q) => q.v - p.v);
  }
  return tiles(A, W, H, y, mw, mh);
}
// Chiffre géant : la même part de la largeur sur un petit iPhone, sans grossir sur grand écran.
const bigS = n => `font-size:min(${n}px,${(n / 3.9).toFixed(1)}vw)`;
// Un mois long ou un gros montant se serre plutôt que de sortir de l'écran.
function shrink(el) {
  const k = el ? el.clientWidth / el.scrollWidth : 1;
  if (k < 1)
    el.style.fontSize = Math.floor(parseFloat(getComputedStyle(el).fontSize) * k * 0.98) + 'px';
}
const fitN = (txt, w, h, max) =>
  Math.round(Math.max(15, Math.min(max, (w - 16) / (Math.max(1, txt) * 0.6 + 0.35), h * 0.5)));
function tileHTML(p, max = 60) {
  const low = p.h < 47,
    n = low ? 19 : Math.min(p.h - 28, fitN(len0(p.real ?? p.v), p.w, p.h, max)),
    tall = p.h > n + 62;
  return `<span class="ptx${low ? ' low' : ''}"><b class="num" style="font-size:${n}px">${bigN(p.real ?? p.v)}</b><span>${esc(p.name)}</span>${p.sub && p.h > n + 48 ? `<span class="ps">${esc(p.sub)}</span>` : ''}</span>${p.icon && tall && p.w > 56 ? `<span class="pi">${p.icon}</span>` : ''}${p.in || ''}`;
}
// Les mêmes morceaux d'un dessin à l'autre : ils glissent et changent de taille au lieu de clignoter.
function pieces(box, L) {
  const old = box._p || (box._p = new Map()),
    seen = new Set();
  L.forEach(p => {
    seen.add(p.k);
    let el = old.get(p.k);
    const fresh = !el;
    if (fresh) {
      el = document.createElement(p.page || p.act ? 'button' : 'div');
      old.set(p.k, el);
      box.append(el);
    }
    el.className = 'pc ' + (p.c || '');
    ['page', 'act', 'env', 'evk'].forEach(a => {
      if (p[a] != null) el.dataset[a] = p[a];
      else delete el.dataset[a];
    });
    if (p.say) el.setAttribute('aria-label', p.say);
    el.style.cssText = `left:${p.x.toFixed(1)}px;top:${p.y.toFixed(1)}px;width:${p.w.toFixed(1)}px;height:${p.h.toFixed(1)}px`;
    if (el._h !== p.html) el.innerHTML = el._h = p.html;
    if (fresh && box._on && !RM() && el.animate)
      el.animate(
        [
          { opacity: 0, transform: 'scale(.92)' },
          { opacity: 1, transform: 'none' },
        ],
        {
          duration: 260,
          easing: 'cubic-bezier(.2,.8,.2,1)',
        },
      );
  });
  for (const [k, el] of old)
    if (!seen.has(k)) {
      el.remove();
      old.delete(k);
    }
  box._on = true;
}
