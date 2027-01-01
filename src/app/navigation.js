const VIEWS = {
  accueil: 'Accueil',
  operations: 'Opérations',
  trier: 'À trier',
  analyse: 'Analyse',
  calendrier: 'Calendrier',
  abonnements: 'Abonnements',
  budgets: 'Budgets',
  imports: 'Imports',
  reglages: 'Réglages',
  plus: 'Plus',
  mois: 'Mois',
  plan: 'Plan',
  toi: 'Toi',
  part: 'Dépenses',
  fiche: 'Commerçant',
  jepeux: 'Je peux ?',
  demande: 'Question',
  sortie: 'Ce soir',
  boulot: 'Boulot',
  dettes: 'Dettes',
  carte: 'Carte',
};
const ALIAS = { transactions: 'accueil', apercu: 'accueil' };
let view = 'accueil';
let lastView = null,
  subView = '',
  lastSub = '';
function headSet(v, sub) {
  $('title').textContent = setName(sub) || (bill() && v === 'operations' ? 'Relevé' : VIEWS[v]);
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
  $('back').hidden = (bill() ? ROOTS : CROOTS).includes(v);
  $('back').classList.toggle('deep', !!sub);
  frontHead(v);
}
function route() {
  let [v, part = ''] = location.hash.slice(1).split('/');
  uiApply();
  v = homeOf(ALIAS[v] || v);
  if (!VIEWS[v]) v = homeOf(VIEWS[S.start] ? S.start : ALIAS[S.start] || 'accueil');
  subView = v === 'reglages' && setName(part) ? part : '';
  if (ABOUT.includes(v)) {
    try {
      subView = decodeURIComponent(part);
    } catch (e) {}
    if (
      v === 'part'
        ? !partOk(subView)
        : !subView &&
          !['jepeux', 'sortie', 'boulot', 'dettes', ...(bill() ? [] : ['demande'])].includes(v)
    ) {
      v = 'mois';
      subView = '';
    }
  }
  trailTo(subView ? pageOf(v, subView) : v, v);
  if (v !== 'sortie') nightLeave();
  if (v !== 'boulot') jbLeave();
  toneSet(v === 'trier' && bill() && triList().length ? 'org' : '');
  const changed = lastView && (lastView !== v || lastSub !== subView);
  lastSub = subView;
  if (v === 'accueil' && lastView !== 'accueil') {
    dashIn = true;
  }
  lastView = v;
  view = v;
  Object.keys(VIEWS).forEach(k => ($('v-' + k).hidden = k !== v));
  headSet(v, subView);
  document.querySelectorAll('.side a,.bnav a').forEach(a => {
    const h = a.getAttribute('href').slice(1);
    a.setAttribute(
      'aria-current',
      h === v || (a.closest('.bnav') && h === rootOf(v)) ? 'page' : 'false',
    );
  });
  requestAnimationFrame(() => dockMove());
  barSend();
  document.body.classList.toggle('on-trier', v === 'trier');
  document.body.classList.toggle('own', bill() && OWN.includes(v));
  document.body.dataset.view = v;
  frontTop();
  // « Annuler » et « Voir » restent valables sur l'écran suivant.
  if (!$('toast').classList.contains('act')) $('toast').hidden = true;
  sheetNext = null;
  if (changed && !(editing && dirty)) closeDetail(true);
  render();
  if (changed) foldBack(v, hereKey());
  if (changed && bill()) zoomIn($('v-' + v));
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
  foldSave();
  const left = swpLeave();
  route();
  scrollTo(0, scrolls[hereKey()] || 0);
  left?.();
});
/** Le même changement d'écran, tout de suite : le glissé ne peut pas attendre `hashchange`. */
function goNow(h) {
  scrolls[hereKey()] = scrollY;
  foldSave();
  try {
    history.pushState(null, '', '#' + h);
  } catch (e) {
    location.hash = '#' + h;
    return;
  }
  route();
  scrollTo(0, scrolls[hereKey()] || 0);
}
document.querySelector('.bnav').addEventListener('click', e => {
  const a = e.target.closest('a');
  if (!a) return;
  if (bill()) return tabFresh(a.getAttribute('href').slice(1));
  e.preventDefault();
  phoneGo(a.getAttribute('href').slice(1), true);
});
$('back').onclick = () =>
  view === 'reglages' && subView && !bill() ? (location.hash = '#reglages') : goBack();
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
  if (swpHeld()) return;
  if (uiNow !== null && uiNow !== bill()) return route();
  drawOnce(renderView);
}
const DRAW = {
  accueil: renderDash,
  operations: () => {
    renderOpsTop();
    renderTx();
  },
  trier: renderTriage,
  analyse: renderAna,
  calendrier: renderCal,
  abonnements: renderSubs,
  budgets: renderBud,
  imports: renderImports,
  reglages: renderSet,
  plus: renderPlus,
  mois: renderMonth,
  plan: renderPlan,
  toi: renderYou,
  part: renderPart,
  fiche: renderFiche,
  jepeux: renderCan,
  demande: renderAsk,
  sortie: renderNight,
  boulot: renderWork,
  dettes: renderDues,
  carte: renderCarte,
};
function renderView() {
  _ba = null;
  phoneData();
  $('demoBar').hidden = !demo;
  themeSet(S.theme);
  sizeSet(S.taille);
  try {
    localStorage.setItem('budget-perso-theme', S.theme || 'system');
  } catch (e) {}
  badges();
  $('v-' + view)
    .querySelector('.oops')
    ?.remove();
  try {
    DRAW[view]();
    swpSaw();
  } catch (e) {
    console.error(e);
    noteError(e, view);
    $('v-' + view).insertAdjacentHTML(
      'afterbegin',
      `<div class="card oops" role="alert"><h2>Cet écran a un problème</h2><p class="mut">Tes données sont intactes.</p><div class="row"><button class="pri" data-oops="again">Réessayer</button><button data-oops="copy">Copier le détail</button></div></div>`,
    );
  }
}
addEventListener('click', e => {
  const b = e.target.closest?.('[data-oops]');
  if (!b) return;
  if (b.dataset.oops === 'again') render();
  else copyReport();
});
const lastImpId = () => S.imports.filter(m => m.status !== 'annulé').slice(-1)[0]?.id;
const freshImpId = () => {
  const m = S.imports.filter(m => m.status !== 'annulé').slice(-1)[0];
  return m && Date.now() - m.at < 48 * 3600e3 ? m.id : null;
};
