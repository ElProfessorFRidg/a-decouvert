let homeOff = 0;
const homeP = () => {
  if (!homeOff) return { period: 'month' };
  const p = period(homeOff);
  return { period: 'custom', from: p.as, to: dkey(addD(p.b, -1)) };
};
const homeCan = d =>
  d > 0
    ? homeOff < 0
    : S.pmode !== 'glissant' && TX.length > 0 && period(homeOff - 1).bs > firstDate().slice(0, 10);
// Feuilleter les mois : la page suit le doigt, part du côté du geste, et le mois voisin arrive
// de l'autre côté
let homeBusy = false;
function homeGo(d, x0 = 0) {
  const el = $('dash');
  if (homeBusy || !homeCan(d)) {
    el.style.transform = '';
    return;
  }
  buzz(6);
  const swap = () => {
    homeOff += d;
    heroCounted = true;
    renderDash();
  };
  if (RM() || !el.animate) {
    swap();
    el.style.transform = '';
    return;
  }
  homeBusy = true;
  const w = Math.min(innerWidth, 520),
    opt = { easing: 'cubic-bezier(.4,0,1,1)', duration: x0 ? 110 : 140, fill: 'forwards' };
  const out = el.animate(
    [
      { transform: `translateX(${x0}px)`, opacity: 1 },
      { transform: `translateX(${-d * w * 0.45}px)`, opacity: 0 },
    ],
    opt,
  );
  out.finished
    .catch(() => {})
    .then(() => {
      swap();
      el.style.transform = '';
      out.cancel();
      const inn = el.animate(
        [
          { transform: `translateX(${d * w * 0.3}px)`, opacity: 0 },
          { transform: 'none', opacity: 1 },
        ],
        { easing: 'cubic-bezier(.16,1,.3,1)', duration: 420 },
      );
      homeBusy = false;
      return inn.finished;
    })
    .catch(() => {
      homeBusy = false;
    });
}
(() => {
  let g = null,
    ate = 0;
  const el = $('dash');
  el.addEventListener('pointerdown', e => {
    if (
      e.pointerType === 'mouse' ||
      e.button > 0 ||
      homeBusy ||
      S.pmode === 'glissant' ||
      e.target.closest('#daily,input,.alrt')
    )
      return;
    g = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId, on: false, dx: 0 };
  });
  el.addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x,
      dy = e.clientY - g.y;
    if (!g.on) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
        g = null;
        return;
      }
      if (Math.abs(dx) < 14 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      g.on = true;
      g.x = e.clientX;
      try {
        el.setPointerCapture(g.id);
      } catch (_) {}
      return;
    }
    const can = homeCan(dx < 0 ? 1 : -1);
    g.dx = can ? dx : Math.sign(dx) * 24 * (1 - Math.exp(-Math.abs(dx) / 60));
    el.style.transform = `translateX(${g.dx}px)`;
  });
  const end = e => {
    if (!g) return;
    const k = g;
    g = null;
    if (!k.on) return;
    ate = Date.now();
    const d = k.dx < 0 ? 1 : -1,
      v = Math.abs(k.dx) / Math.max(1, e.timeStamp - k.t);
    if (
      e.type === 'pointerup' &&
      homeCan(d) &&
      (Math.abs(k.dx) > 70 || (v > 0.45 && Math.abs(k.dx) > 24))
    ) {
      homeGo(d, k.dx);
      return;
    }
    el.style.transform = '';
    if (!RM() && el.animate)
      el.animate([{ transform: `translateX(${k.dx}px)` }, { transform: 'none' }], {
        duration: 380,
        easing: 'cubic-bezier(.34,1.56,.64,1)',
      });
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener(
    'click',
    e => {
      if (Date.now() - ate < 350) {
        e.stopPropagation();
        e.preventDefault();
        return;
      }
      const m = e.target.closest('[data-mo]');
      if (m) {
        e.stopPropagation();
        homeGo(+m.dataset.mo);
      }
    },
    true,
  );
})();
document.addEventListener('click', e => {
  if (e.target.closest('a[href="#accueil"]') && view === 'accueil' && homeOff < 0) {
    homeOff = 0;
    dashIn = true;
    renderDash();
    scrollTo({ top: 0, behavior: RM() ? 'auto' : 'smooth' });
  }
});
// Configuration de départ : période, revenu, budget, épargne (relançable depuis Réglages)
// Configuration par étapes nommées : une étape ajoutée dans une mise à jour est proposée seule
// à ceux qui avaient déjà tout fait
const ONB_STEPS = ['profil', 'periode', 'revenu', 'budget', 'auto', 'recap'],
  ONB_V1 = ['periode', 'revenu', 'budget', 'recap'];
const onbDone = () => S.onbSteps || (S.onb ? ONB_V1 : []);
const onbMissing = () => ONB_STEPS.filter(k => !onbDone().includes(k));
let onbSeq = null;
function onbStart() {
  const miss = onbMissing();
  if (!miss.length) return;
  const full = !onbDone().length;
  onbSeq = (full ? ONB_STEPS : miss.filter(k => k !== 'recap')).map(k => ONB_STEPS.indexOf(k));
  if (!onbSeq.length) {
    S.onbSteps = ONB_STEPS.slice();
    save();
    return;
  }
  onboard(onbSeq[0]);
}
function onbFinish() {
  S.onbSteps = [...new Set([...onbDone(), ...ONB_STEPS])];
  S.onb = 1;
  save();
  closeSheet(true);
  render();
}
function onboard(step = 0) {
  if (!onbSeq || !onbSeq.includes(step)) onbSeq = ONB_STEPS.map((_, i) => i);
  const pos = onbSeq.indexOf(step),
    N = onbSeq.length,
    ri = regIncomes(),
    st = stats(0),
    auto = ri.reduce((x, s) => x + s.mon, 0) || st.inc,
    dots =
      N > 1
        ? `<div class="dots">${Array.from({ length: N }, (_, i) => `<i class="${i === pos ? 'on' : ''}"></i>`).join('')}</div>`
        : '';
  const nav = (back, next = 'Suivant') => {
    back = pos > 0;
    if (pos === N - 1) next = 'Terminer';
    return `<div class="nav">${back ? '<button data-ob="back">Retour</button>' : ''}<button class="pri" data-ob="next">${next}</button></div>`;
  };
  const eur = v => String(Math.round(v) / 100).replace('.', ',');
  let body = '';
  if (step === 0)
    body = `<h2>Tu es…</h2><div style="margin-top:12px">${PROFILES.map(([k, n]) => `<button class="pmo" data-pf="${k}" aria-pressed="${(S.profile || 'lyceen') === k}"><span class="sp"><b>${n}</b></span></button>`).join('')}</div>${nav(false)}`;
  if (step === 1) {
    const cur = S.pmode === 'glissant' ? 'g' : (S.startDay || 1) === 1 ? 'c' : 'j',
      jd = cur === 'j' ? S.startDay : 15,
      f = d => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }),
      ex = (pm, sd) => {
        const o = [S.pmode, S.startDay];
        S.pmode = pm;
        S.startDay = sd;
        const p = period();
        [S.pmode, S.startDay] = o;
        return `${f(p.a)} → ${f(addD(p.b, -1))}`;
      };
    body = `<h2>Ta période</h2><div style="margin-top:12px"><button class="pmo" data-pm="c" aria-pressed="${cur === 'c'}"><span class="sp"><b>Mois civil</b><small>${ex('mois', 1)}</small></span></button><button class="pmo" data-pm="j" aria-pressed="${cur === 'j'}"><span class="sp"><b>Du <span class="pmA">${jd}</span> au <span class="pmA">${jd}</span></b><small id="pmJ">${ex('mois', jd)}</small></span><input id="pmDay" type="number" min="1" max="31" inputmode="numeric" value="${jd}" aria-label="Jour de début" style="width:4.2em;text-align:center"></button><button class="pmo" data-pm="g" aria-pressed="${cur === 'g'}"><span class="sp"><b>Mois glissant</b><small>${ex('glissant', 1)}</small></span></button></div>${nav(true)}`;
  } else if (step === 2)
    body = `<h2>Ce qui rentre par mois</h2>${ri.length ? `<div style="margin-top:10px">${ri.map(x => `<div class="ri2"><span>${esc(x.name)}</span><b class="tn pos">+${esc(fm(x.mon))}</b></div>`).join('')}</div>` : ''}<label class="f" for="obRev" style="margin-top:14px">Revenu par mois (€)</label><input id="obRev" inputmode="decimal" value="${eur(S.revSet ? S.rev : auto)}">${nav(true)}`;
  else if (step === 3) {
    const rev = S.revSet ? S.rev : auto,
      mode = S.budget != null ? 'fix' : 'auto';
    body = `<h2>Ton budget</h2><label class="f" for="obEp" style="margin-top:12px">Épargne par mois (€)</label><input id="obEp" inputmode="decimal" value="${eur(S.epargne)}">
    <div style="margin-top:12px"><button class="pmo" data-bm="auto" aria-pressed="${mode === 'auto'}"><span class="sp"><b>Revenu − épargne</b><small id="obAuto">${esc(fm(Math.max(0, rev - S.epargne)))}</small></span></button><button class="pmo" data-bm="fix" aria-pressed="${mode === 'fix'}"><span class="sp"><b>Montant fixe</b></span><input id="obBud" inputmode="decimal" value="${eur(S.budget != null ? S.budget : Math.max(0, rev - S.epargne))}" aria-label="Budget fixe (€)" style="width:6.5em;text-align:right"></button></div>${nav(true)}`;
  } else if (step === 4) {
    const A = S.autoBud || {},
      cur = A.on ? A.style || 'habits' : 'off',
      pc = A.t === 'pct' && A.v ? +A.v : 20;
    body = `<h2>Budget auto</h2><div style="margin-top:12px"><button class="pmo" data-oa="habits" aria-pressed="${cur === 'habits'}"><span class="sp"><b>Selon mes habitudes</b></span></button><button class="pmo" data-oa="503020" aria-pressed="${cur === '503020'}"><span class="sp"><b>50 / 30 / 20</b><small>besoins · envies · épargne</small></span></button><button class="pmo" data-oa="off" aria-pressed="${cur === 'off'}"><span class="sp"><b>Je gère moi-même</b></span></button></div>
    <div id="oaP" ${cur === 'habits' ? '' : 'hidden'}><div class="pg">Mettre de côté</div><div class="chs2">${[10, 20, 30].map(x => `<button data-oap="${x}" aria-pressed="${pc === x}">${x} %</button>`).join('')}</div></div>${nav(true)}`;
  } else if (step === 5) {
    const s2 = stats(0);
    body = `<h2>C'est prêt</h2><div style="margin-top:12px"><div class="ri2"><span>Période</span><b>${esc(periodName(s2).replace(/^./, c => c.toUpperCase()))}</b></div><div class="ri2"><span>Revenu</span><b class="tn">${esc(fm(S.revSet ? S.rev : auto))}</b></div><div class="ri2"><span>Épargne</span><b class="tn">${esc(fm(S.epargne))}</b></div><div class="ri2"><span>Budget dépenses</span><b class="tn">${esc(fm(s2.dispo))}</b></div><div class="ri2"><span>Il te reste</span><b class="tn ${s2.rav < 0 ? 'neg' : 'pos'}">${esc(fm(s2.rav))}</b></div></div>${nav(true, 'Terminer')}`;
  }
  openSheet(
    `<div class="onb">${HEAD('', `<span class="sm mut">${N > 1 ? pos + 1 + '/' + N : 'Nouveau'}</span>`)}${dots}${body}</div>`,
    'Configuration',
  );
  let bm = S.budget != null ? 'fix' : 'auto';
  const pmD = $('pmDay');
  if (pmD) {
    pmD.onclick = e => e.stopPropagation();
    pmD.oninput = () => {
      const v = Math.min(31, Math.max(1, parseInt(pmD.value) || 1));
      sh.querySelectorAll('.pmA').forEach(x => (x.textContent = v));
      const o = [S.pmode, S.startDay];
      S.pmode = 'mois';
      S.startDay = v;
      const p = period();
      [S.pmode, S.startDay] = o;
      $('pmJ').textContent =
        `${p.a.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} → ${addD(p.b, -1).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`;
      sh.querySelectorAll('[data-pm]').forEach(b =>
        b.setAttribute('aria-pressed', b.dataset.pm === 'j'),
      );
    };
  }
  sh.querySelectorAll('[data-pm]').forEach(
    b =>
      (b.onclick = () =>
        sh.querySelectorAll('[data-pm]').forEach(x => x.setAttribute('aria-pressed', x === b))),
  );
  sh.querySelectorAll('[data-bm]').forEach(
    b =>
      (b.onclick = () => {
        bm = b.dataset.bm;
        sh.querySelectorAll('[data-bm]').forEach(x => x.setAttribute('aria-pressed', x === b));
      }),
  );
  $('obBud')?.addEventListener('click', e => {
    e.stopPropagation();
    bm = 'fix';
    sh.querySelectorAll('[data-bm]').forEach(x =>
      x.setAttribute('aria-pressed', x.dataset.bm === 'fix'),
    );
  });
  $('obEp')?.addEventListener('input', () => {
    const c = cents($('obEp').value || '0');
    if (c != null)
      $('obAuto').textContent = fm(Math.max(0, (S.revSet ? S.rev : auto) - Math.abs(c)));
  });
  sh.querySelectorAll('[data-oa]').forEach(
    b =>
      (b.onclick = () => {
        sh.querySelectorAll('[data-oa]').forEach(x => x.setAttribute('aria-pressed', x === b));
        $('oaP').hidden = b.dataset.oa !== 'habits';
      }),
  );
  sh.querySelectorAll('[data-oap]').forEach(
    b =>
      (b.onclick = () =>
        sh.querySelectorAll('[data-oap]').forEach(x => x.setAttribute('aria-pressed', x === b))),
  );
  sh.querySelectorAll('[data-pf]').forEach(
    b =>
      (b.onclick = () =>
        sh.querySelectorAll('[data-pf]').forEach(x => x.setAttribute('aria-pressed', x === b))),
  );
  const apply = () => {
    if (step === 4) {
      const m = sh.querySelector('[data-oa][aria-pressed="true"]')?.dataset.oa || 'off';
      if (m === 'off') S.autoBud = { ...(S.autoBud || {}), on: false };
      else
        S.autoBud = {
          on: true,
          style: m,
          t: 'pct',
          v: +(sh.querySelector('[data-oap][aria-pressed="true"]')?.dataset.oap || 20),
        };
      _ba = null;
    }
    if (step === 0) {
      S.profile = sh.querySelector('[data-pf][aria-pressed="true"]')?.dataset.pf || 'lyceen';
    }
    if (step === 1) {
      const b = sh.querySelector('[data-pm][aria-pressed="true"]')?.dataset.pm || 'c';
      if (b === 'g') S.pmode = 'glissant';
      else {
        S.pmode = 'mois';
        S.startDay = b === 'c' ? 1 : Math.min(31, Math.max(1, parseInt($('pmDay').value) || 1));
      }
    }
    if (step === 2) {
      const c = cents($('obRev').value || '');
      if (c == null) {
        toast('Montant invalide');
        return false;
      }
      const v = Math.abs(c);
      if (ri.length && Math.abs(v - auto) <= 100 && !S.revSet) {
        S.revSet = false;
      } else {
        S.revSet = true;
        S.rev = v;
      }
    }
    if (step === 3) {
      const e = cents($('obEp').value || '0');
      if (e == null) {
        toast('Montant invalide');
        return false;
      }
      S.epargne = Math.abs(e);
      if (bm === 'fix') {
        const b = cents($('obBud').value || '');
        if (b == null) {
          toast('Montant invalide');
          return false;
        }
        S.budget = Math.abs(b);
      } else S.budget = null;
    }
    return true;
  };
  sh.querySelector('[data-ob="next"]').onclick = () => {
    if (!apply()) return;
    save();
    if (pos < N - 1) onboard(onbSeq[pos + 1]);
    else onbFinish();
  };
  sh.querySelector('[data-ob="back"]')?.addEventListener('click', () => {
    if (apply()) {
      save();
      onboard(onbSeq[pos - 1]);
    }
  });
}

function periodSheet() {
  const f = d =>
      d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }).replace(/^1 /, '1er '),
    cur = S.pmode === 'glissant' ? 'g' : (S.startDay || 1) === 1 ? 'c' : 'j';
  let jd = cur === 'j' ? S.startDay : 15;
  const ex = (pm, sd) => {
    const o = [S.pmode, S.startDay];
    S.pmode = pm;
    S.startDay = sd;
    const p = period();
    [S.pmode, S.startDay] = o;
    return `${f(p.a)} → ${f(addD(p.b, -1))}`;
  };
  const html =
    () => `${HEAD('Période')}<button class="pmo" data-pm="c" aria-pressed="${cur === 'c'}"><span class="sp"><b>Mois civil</b><small>${ex('mois', 1)}</small></span></button>
   <button class="pmo" data-pm="j" aria-pressed="${cur === 'j'}"><span class="sp"><b>Du <span id="pmA">${jd}</span> au <span id="pmB">${jd}</span></b><small id="pmJ">${ex('mois', jd)}</small></span><input id="pmDay" type="number" min="1" max="31" inputmode="numeric" value="${jd}" aria-label="Jour de début" style="width:4.2em;text-align:center"></button>
   <button class="pmo" data-pm="g" aria-pressed="${cur === 'g'}"><span class="sp"><b>Mois glissant</b><small>${ex('glissant', S.startDay || 1)}</small></span></button>`;
  openSheet(html(), 'Période');
  const inp = $('pmDay');
  inp.onclick = e => e.stopPropagation();
  inp.oninput = () => {
    const v = Math.min(31, Math.max(1, parseInt(inp.value) || 1));
    jd = v;
    $('pmA').textContent = v;
    $('pmB').textContent = v;
    $('pmJ').textContent = ex('mois', v);
  };
  sh.querySelectorAll('[data-pm]').forEach(
    b =>
      (b.onclick = () => {
        const m = b.dataset.pm;
        if (m === 'g') S.pmode = 'glissant';
        else {
          S.pmode = 'mois';
          S.startDay = m === 'c' ? 1 : jd;
        }
        save();
        closeSheet(true);
        render();
      }),
  );
}
let onbShown = false;
let heroCounted = false;
// Au premier affichage de l'accueil : le montant principal défile jusqu'à sa valeur et la
// barre se remplit
function heroCount() {
  if (heroCounted || booting) return;
  const el = document.querySelector('#dash .hero .hv');
  if (!el) return;
  heroCounted = true;
  if (RM()) return;
  el.closest('.hero').classList.add('hfirst');
  odo(el);
}
// Entrée du tableau de bord : cartes en cascade + chiffres qui comptent, une fois par arrivée
// sur l'écran (pas à chaque enregistrement)
