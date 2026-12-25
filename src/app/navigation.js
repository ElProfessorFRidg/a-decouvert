const VIEWS = {
  accueil: 'Accueil',
  operations: 'Opérations',
  trier: 'À trier',
  analyse: 'Analyse',
  abonnements: 'Abonnements',
  budgets: 'Budgets',
  imports: 'Imports',
  reglages: 'Réglages',
  plus: 'Plus',
};
const ALIAS = { transactions: 'accueil', apercu: 'accueil' };
let view = 'accueil';
let lastView = null,
  subView = '',
  lastSub = '';
function route() {
  let [v, part = ''] = location.hash.slice(1).split('/');
  v = ALIAS[v] || v;
  if (!VIEWS[v]) v = VIEWS[S.start] ? S.start : ALIAS[S.start] || 'accueil';
  subView = v === 'reglages' && setName(part) ? part : '';
  const changed = lastView && (lastView !== v || lastSub !== subView);
  lastSub = subView;
  if (v === 'accueil' && lastView !== 'accueil') {
    dashIn = true;
  }
  lastView = v;
  view = v;
  if (changed) {
    const el = $('v-' + v);
    el.classList.remove('vin');
    void el.offsetWidth;
    el.classList.add('vin');
  }
  Object.keys(VIEWS).forEach(k => ($('v-' + k).hidden = k !== v));
  $('title').textContent = setName(subView) || VIEWS[v];
  $('hello').textContent =
    v === 'accueil'
      ? cap(
          new Date().toLocaleDateString('fr-FR', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          }),
        )
      : '';
  const inPlus = ['abonnements', 'imports', 'reglages', 'budgets', 'trier'].includes(v);
  $('back').hidden = !inPlus;
  $('back').classList.toggle('deep', !!subView);
  document.querySelectorAll('.side a,.bnav a').forEach(a => {
    const h = a.getAttribute('href').slice(1);
    a.setAttribute(
      'aria-current',
      h === v || (inPlus && h === 'plus' && !!a.closest('.bnav')) ? 'page' : 'false',
    );
  });
  requestAnimationFrame(() => dockMove());
  barSend();
  document.body.classList.toggle('on-trier', v === 'trier');
  // « Annuler » et « Voir » restent valables sur l'écran suivant.
  if (!$('toast').classList.contains('act')) $('toast').hidden = true;
  sheetNext = null;
  if (changed && !(editing && dirty)) closeDetail(true);
  render();
  if (!demo && TX.length && !onbShown && onbMissing().length)
    setTimeout(() => {
      if (ov.hidden && !onbShown && onbMissing().length && !demo) {
        onbShown = true;
        onbStart();
      }
    }, 700);
}
history.scrollRestoration = 'manual';
addEventListener('hashchange', () => {
  scrolls[hereKey()] = scrollY;
  route();
  scrollTo(0, scrolls[hereKey()] || 0);
});
$('back').onclick = () => (location.hash = subView ? '#reglages' : '#plus');
function badges() {
  const n = TX.filter(t => toCheck(t) && !t.userCat).length;
  document.querySelectorAll('[data-badge]').forEach(b => {
    const v = n > 99 ? '99+' : String(n);
    if (b.textContent !== v && b.textContent !== '' && !RM()) {
      b.classList.remove('bump');
      void b.offsetWidth;
      b.classList.add('bump');
    }
    b.hidden = !n;
    b.textContent = v;
  });
  barSend(n);
}
function render() {
  _ba = null;
  phoneData();
  $('demoBar').hidden = !demo;
  themeSet(S.theme);
  try {
    localStorage.setItem('budget-perso-theme', S.theme || 'system');
  } catch (e) {}
  badges();
  try {
    ({
      accueil: renderDash,
      operations: () => {
        renderOpsTop();
        renderTx();
      },
      trier: renderTriage,
      analyse: renderAna,
      abonnements: renderSubs,
      budgets: renderBud,
      imports: renderImports,
      reglages: renderSet,
      plus: renderPlus,
    })[view]();
  } catch (e) {
    console.error(e);
    $('v-' + view).insertAdjacentHTML(
      'afterbegin',
      `<p class="card" style="color:var(--dan)">Erreur d'affichage : ${esc(e.message)}</p>`,
    );
  }
}
const lastImpId = () => S.imports.filter(m => m.status !== 'annulé').slice(-1)[0]?.id;
const freshImpId = () => {
  const m = S.imports.filter(m => m.status !== 'annulé').slice(-1)[0];
  return m && Date.now() - m.at < 48 * 3600e3 ? m.id : null;
};
