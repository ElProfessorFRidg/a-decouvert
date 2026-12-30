// Ce qui survit à un changement d'écran, à la veille et à un redémarrage : la place dans l'app, et
// les travaux confiés à Claude.

const scrolls = {};
const hereKey = () => (subView ? view + '/' + subView : view);
const HERE = 'budget-perso-ecran';
let hereNext = null;
// Hors du chiffrement : ni recherche ni montant, ni page d'un commerçant quand un code est posé.
function hereSave() {
  if (!window.nativeApp || demo || booting || $('lock')) return;
  const { q, min, max, ...f } = F;
  try {
    localStorage.setItem(
      HERE,
      JSON.stringify({
        at: Date.now(),
        h: (encOn() && { fiche: 'toi', jepeux: 'jepeux' }[view]) || hereKey(),
        y: scrollY,
        tabs: encOn() ? null : tabTrails,
        tab: anaTab,
        off: homeOff,
        f: q || min || max ? null : f,
        det: editing ? null : detId,
      }),
    );
  } catch (e) {}
}
// Une demi-heure : au-delà, on ouvre l'app pour autre chose.
function hereLoad() {
  let o = null;
  try {
    o = JSON.parse(localStorage.getItem(HERE));
    localStorage.removeItem(HERE);
  } catch (e) {}
  if (!window.nativeApp || demo || !o || location.hash || !(Date.now() - o.at < 30 * 60e3)) return;
  const [v, ...rest] = String(o.h).split('/'),
    part = rest.join('/');
  if (!Object.hasOwn(VIEWS, v) || (part && !setName(part) && !ABOUT.includes(v))) return;
  if (ANA_TABS.some(t => t[0] === o.tab)) anaTab = o.tab;
  if (Number.isInteger(o.off) && o.off < 0 && o.off > -60) homeOff = o.off;
  for (const k in o.f || {}) if (Object.hasOwn(F, k) && typeof o.f[k] === 'string') F[k] = o.f[k];
  scrolls[o.h] = +o.y || 0;
  const known = h => typeof h === 'string' && Object.hasOwn(VIEWS, h.split('/')[0]);
  for (const r of CROOTS) {
    const L = o.tabs?.[r];
    if (!Array.isArray(L) || L[0] !== r || !L.every(known)) continue;
    tabTrails[r] = L;
    if (L.at(-1) === (part ? pageOf(v, part) : v)) trail = [...L];
  }
  hereNext = { h: o.h, det: o.det };
  location.hash = '#' + (part ? pageOf(v, part) : v);
}
function hereShow() {
  const o = hereNext;
  hereNext = null;
  if (!o || hereKey() !== o.h) return;
  scrollTo(0, scrolls[o.h]);
  if (typeof o.det === 'string' && ov.hidden) openDetail(o.det);
}
document.addEventListener('visibilitychange', () => document.hidden && hereSave());

// Seul un numéro tiré au hasard s'écrit : repris avec le même, le relais rend les réponses déjà
// payées au lieu de les refaire.
const JOBK = 'budget-perso-travaux';
let jobs = {};
try {
  jobs = JSON.parse(localStorage.getItem(JOBK)) || {};
} catch (e) {}
const jobsKeep = () => {
  try {
    localStorage.setItem(JOBK, JSON.stringify(jobs));
  } catch (e) {}
};
function jobStart(k, again, force) {
  jobs[k] =
    again && jobs[k]
      ? { ...jobs[k], n: jobs[k].n + 1 }
      : {
          run: Date.now().toString(36) + Math.random().toString(36).slice(2),
          at: Date.now(),
          n: 0,
          force,
        };
  jobsKeep();
  return jobs[k];
}
function jobEnd(k) {
  delete jobs[k];
  jobsKeep();
}
// Un travail encore noté au démarrage a été coupé avec l'app. Deux reprises au plus, une heure au
// plus : une page qui s'arrête en boucle ne doit pas dépenser.
function jobsResume() {
  for (const [k, j] of Object.entries(jobs)) {
    const t = k.startsWith('r:') && BYID.get(k.slice(2)),
      ok = j && Date.now() - j.at < 3600e3 && j.n < 2 && sample && S.ia && !demo;
    if (ok && k === 'tri' && triList().length) aiAll(j.force, true);
    else if (ok && k === 'aud') audRun(true);
    else if (ok && t && recatOk(t)) recat(t, true);
    else jobEnd(k);
  }
}

// Les réponses de Claude pas encore lues, gardées avec tes données.
const RECAT = {
  busy: new Map(),
  get(id) {
    if (this.busy.has(id)) return this.busy.get(id);
    const r = S.recat?.[id];
    return r &&
      typeof r === 'object' &&
      (!r.cat || CAT[r.cat]) &&
      Array.isArray(r.alts) &&
      r.alts.every(c => CAT[c]) &&
      Array.isArray(r.opts) &&
      Array.isArray(r.src) &&
      r.src.every(siteOf)
      ? r
      : undefined;
  },
  set(id, r) {
    if (r.busy) return void this.busy.set(id, r);
    this.busy.delete(id);
    const L = [
      ...Object.entries(S.recat || {}).filter(x => x[0] !== id),
      [id, { ...r, at: Date.now() }],
    ];
    S.recat = Object.fromEntries(L.sort((a, b) => a[1].at - b[1].at).slice(-60));
    save();
  },
  delete(id) {
    this.busy.delete(id);
    if (!S.recat?.[id]) return;
    delete S.recat[id];
    save();
  },
  list: () =>
    [...new Set([...RECAT.busy.keys(), ...Object.keys(S.recat || {}).reverse()])]
      .map(id => [BYID.get(id), RECAT.get(id)])
      .filter(([t, r]) => t && r),
};
function ansBtn() {
  const L = demo ? [] : RECAT.list(),
    n = L.filter(x => !x[1].busy).length;
  if (!L.length) return '';
  return `<button class="audb" data-answers><span class="ic s" style="--c:var(--acc)"><svg><use href="#i-spark"/></svg></span><span class="sp"><b>${n ? `${n} réponse${n > 1 ? 's' : ''} de Claude` : 'Claude vérifie…'}</b></span><svg class="i"><use href="#i-r"/></svg></button>`;
}
function ansSheet() {
  openSheet(
    `${HEAD('Réponses de Claude')}<div class="menu">${
      RECAT.list()
        .map(
          ([t, r]) =>
            `<button data-ans="${esc(t.id)}">${mono(t, 's')}<span class="sp">${esc(disp(t))}<br><span class="sm mut">${esc(r.busy ? 'Claude vérifie…' : r.cat ? CAT[r.cat].n + (r.unsure ? ' ?' : '') : r.ask || 'Il hésite')}</span></span><span class="tn">${esc(fms(t.amt))}</span></button>`,
        )
        .join('') || '<p class="mut">Tout est lu.</p>'
    }</div>`,
    'Réponses de Claude',
  );
  sh.querySelectorAll('[data-ans]').forEach(
    b => (b.onclick = () => detailFrom(b.dataset.ans, ansSheet)),
  );
}
document.addEventListener('click', e => {
  if (e.target.closest?.('[data-answers]')) ansSheet();
});
