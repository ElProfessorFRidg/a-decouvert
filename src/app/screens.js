// Les écrans longs, coupés en parties. Tout reste dans la page, seulement caché : les réglages se
// relient par identifiant, et changer de partie ne recalcule rien.
const SET_PARTS = [
  [
    ['argent', 'i-bank', 'Argent', () => (fresh() ? '' : f0(S.budget ?? stats(0).dispo))],
    ['comptes', 'i-card', 'Comptes et règles', () => S.accounts.length + S.rules.length || ''],
    ['categories', 'i-list', 'Catégories', () => ''],
    ['voyages', 'i-pin', 'Voyages', () => trips().length || ''],
  ],
  [
    [
      'apparence',
      'i-eye',
      'Apparence',
      () => ({ light: 'Clair', dark: 'Sombre' })[S.theme] || 'Auto',
    ],
    ['claude', 'i-spark', 'Claude', () => (S.ia ? 'Activé' : 'Désactivé')],
    ['commerces', 'i-user', 'Base commune', () => (S.share ? 'Partagée' : 'Désactivée')],
    ['iphone', 'i-cal', 'Widgets et rappels', () => ''],
  ],
  [
    ['chiffrement', 'i-lock', 'Chiffrement', () => (encOn() ? 'Activé' : 'Désactivé')],
    [
      'synchro',
      'i-repeat',
      'Synchro',
      () => (window.nativeVault?.linked ? 'Activée' : 'Désactivée'),
    ],
    [
      'donnees',
      'i-down',
      'Sauvegarde',
      () => (demo ? '' : window.nativeVault?.linked ? 'Synchronisée' : bkAgo()),
    ],
    ['app', 'i-more', "À propos de l'app", () => NOTES[0].version],
  ],
];
const setName = id => SET_PARTS.flat().find(p => p[0] === id)?.[2];
function setScreen(parts) {
  const here = parts[subView] ? subView : '';
  return `<div class="setm" ${here ? 'hidden' : ''}>${SET_PARTS.map(
    group =>
      `<div class="card setg">${group
        .filter(p => parts[p[0]])
        .map(
          ([id, ic, name, value]) =>
            `<a href="#reglages/${id}"><span class="ic s" style="--c:var(--acc)"><svg><use href="#${ic}"/></svg></span><b>${esc(name)}</b><small>${esc(String(value()))}</small><svg class="i"><use href="#i-r"/></svg></a>`,
        )
        .join('')}</div>`,
  ).join('')}</div>${Object.entries(parts)
    .map(
      ([id, html]) =>
        html &&
        `<section class="setp" data-part="${id}" ${id === here ? '' : 'hidden'}>${html}</section>`,
    )
    .join('')}`;
}

const ANA_TABS = [
  ['repartition', 'Répartition'],
  ['comparer', 'Comparer'],
  ['habitudes', 'Habitudes'],
  ['projection', 'Projection'],
];
let anaTab = 'repartition';
function anaTabs() {
  return `<div class="mseg anat" role="radiogroup" aria-label="Partie de l'analyse" style="--n:${ANA_TABS.length};--i:${ANA_TABS.findIndex(t => t[0] === anaTab)}">${ANA_TABS.map(
    ([id, name]) =>
      `<button role="radio" data-anat="${id}" aria-checked="${id === anaTab}">${name}</button>`,
  ).join('')}</div>`;
}
const anaPane = (id, html) =>
  `<section data-pane="${id}" ${id === anaTab ? '' : 'hidden'}>${html}</section>`;
$('v-analyse').addEventListener('click', e => {
  const b = e.target.closest('[data-anat]');
  if (!b) return;
  anaTab = b.dataset.anat;
  const v = $('v-analyse'),
    bar = v.querySelector('.anat');
  bar.style.setProperty(
    '--i',
    ANA_TABS.findIndex(t => t[0] === anaTab),
  );
  bar
    .querySelectorAll('button')
    .forEach(x => x.setAttribute('aria-checked', x.dataset.anat === anaTab));
  v.querySelectorAll('[data-pane]').forEach(p => (p.hidden = p.dataset.pane !== anaTab));
  scrollTo(0, 0);
});

// Ce qui est déplié le reste quand l'écran se redessine.
const FOLD_KEY = 'budget-perso-deplie';
let folds = new Set();
try {
  folds = new Set(JSON.parse(localStorage.getItem(FOLD_KEY)) || []);
} catch (e) {}
const fold = (id, name, html, cls = 'adv') =>
  `<details class="${cls}" data-fold="${esc(id)}" ${folds.has(id) ? 'open' : ''}><summary>${name}</summary>${html}</details>`;
document.addEventListener(
  'toggle',
  e => {
    const id = e.target.dataset?.fold;
    if (!id || !e.target.isConnected || folds.has(id) === e.target.open) return;
    e.target.open ? folds.add(id) : folds.delete(id);
    try {
      // Les abonnements dépliés portent un nom de commerçant : ils ne s'écrivent pas en clair.
      localStorage.setItem(FOLD_KEY, JSON.stringify([...folds].filter(x => !x.startsWith('abo:'))));
    } catch (e) {}
  },
  true,
);

// L'accueil garde ce qui change chaque jour ; le reste se déplie.
function homeFold(d) {
  const rest = d.querySelectorAll(
    ':scope > .minis, :scope > .rmd[data-act="cap"], :scope > .cats, :scope > .dk.wide',
  );
  if (!rest.length) return;
  d.insertAdjacentHTML('beforeend', fold('accueil', 'Plus de détails', '<div></div>', 'homef'));
  d.lastElementChild.lastElementChild.append(...rest);
}
