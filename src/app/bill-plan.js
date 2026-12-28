// Plan : quand l'objectif arrive, et ce qui le rapproche. Chaque levier bouge la courbe tout de suite.
const monthN = d => d.toLocaleDateString('fr-FR', { month: 'long' });
const planLevers = pace =>
  Object.entries(pace?.m || {})
    .filter(
      ([g, v]) => v * 30.44 >= 800 && !isFixed(g) && !['a_classer', 'banque', 'admin'].includes(g),
    )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);
function planTop(r) {
  const on = simOn(r.x),
    g = r.goals[0],
    end = r.b.V.at(-1);
  if (g?.now) {
    const at = g.now.at,
      was = g.was?.at,
      far = at.getFullYear() !== new Date().getFullYear(),
      moved =
        on && (!was || was.getMonth() !== at.getMonth() || was.getFullYear() !== at.getFullYear());
    return `<h1 class="num plh" style="font-size:${{ 3: 128, 4: 124, 5: 104, 6: 88, 7: 78 }[monthN(at).length] || 70}px">${esc(cap(monthN(at)))}${far ? `<small>${at.getFullYear()}</small>` : ''}</h1><p class="pls"><b>${esc(g.g.n)}${moved ? `, au lieu de ${esc(was ? monthN(was) + (was.getFullYear() !== at.getFullYear() ? ' ' + was.getFullYear() : '') : 'jamais')}` : ''}.</b><br><span class="mut">${esc(f0(g.g.s))} sur ${esc(f0(g.g.t))}${on && r.gain ? `, ${esc(f0(r.gain))} de plus par mois` : `, ${esc(f0(goalRate(g.g)))} par mois à ce rythme`}</span></p>`;
  }
  if (!r.b.known) return '<h1 class="bt">Plan</h1>';
  return `<h1 class="num plh ${end < 0 ? 'neg' : ''}" style="font-size:${{ 1: 128, 2: 128, 3: 118, 4: 92 }[Math.round(len0(end))] || 70}px">${bigN(end)}</h1><p class="pls"><b>dans 3 mois${on && end !== r.a.V.at(-1) ? `, au lieu de ${esc(m0(r.a.V.at(-1)))}` : ''}.</b>${g ? `<br><span class="mut">${esc(g.g.n)} n'avance pas à ce rythme.</span>` : ''}</p>`;
}
function planCurve(r) {
  const box = $('plG');
  if (!box) return;
  const b = r.b,
    low = b.V[b.low],
    up = untilPay(simOn(r.x) ? b : r.a);
  lineBox(box, {
    V: b.V,
    W: simOn(r.x) ? r.a.V : null,
    K: b.K,
    floor: b.floor,
    h: 168,
    marks: b.ev.filter(e => e.v > 0 && !e.sub).map(e => b.K.indexOf(e.k)),
    lab: (i, full) => (i ? (full ? cap(dNear(b.K[i])) : dNear(b.K[i])) : "aujourd'hui"),
    aria: `Solde estimé sur trois mois, au plus bas ${m0(low)} le ${dNear(b.K[b.low])}`,
  });
  $('plL').innerHTML =
    `<span class="${b.under >= 0 ? 'neg' : ''}"><b class="num">${esc(m0(low))}</b> au plus bas${b.low ? `, le ${esc(dNear(b.K[b.low]))}` : ''}</span>${up ? `<span><b class="num ${up.left < 0 ? 'neg' : ''}">${esc(f0(Math.abs(up.left < 0 ? up.left : up.per)))}</b> ${up.left < 0 ? 'manquent' : 'par jour'} jusqu'au ${esc(dNear(up.pay.k))}</span>` : ''}`;
}
// Ce qui rentre : la prochaine paie et ce qu'on te doit, avant de parler de dépenser moins.
function inTiles() {
  const j = jobsOf()[0],
    now = j && workNow(),
    p = j && payNext(j),
    B = dueBook(),
    net = B.reduce((x, y) => x + y.net, 0),
    nx = j && !now && workNext(),
    tile = (to, icon, title, v, sub, cls = '') =>
      `<button class="inx ${cls}" data-page="${to}">${icon}<small>${esc(title)}</small><b class="num">${v}</b><small>${esc(sub)}</small></button>`;
  return `<div class="bh2"><h2>Ce qui rentre</h2></div><div class="ins">${tile(
    'boulot',
    grpI('travail', 22),
    j ? j.n : 'Boulot',
    now ? bigN(earned(now)) : p ? bigN(p.v) : j ? bigF(j.r) : '?',
    now
      ? `au boulot jusqu'à ${hAt(now.b)}`
      : p
        ? `le ${dNear(p.at)}, ${hDur(p.min)}`
        : nx
          ? `${dNear(nx.d)}, ${hAt(nx.a)}`
          : j
            ? "de l'heure"
            : 'pose tes heures',
    now ? 'on' : '',
  )}${tile(
    'dettes',
    svgI('i-user', 22),
    net < 0 ? 'Tu dois' : 'On te doit',
    Math.abs(net) < 10000 ? bigX(Math.abs(net)) : bigN(Math.abs(net)),
    B.length
      ? B.filter(x => x.net >= 0 === net >= 0)
          .slice(0, 3)
          .map(x => x.who)
          .join(', ')
      : 'personne',
    net < 0 ? 'mi' : '',
  )}</div>`;
}
let plSlide = false;
function renderPlan() {
  const v = $('v-plan'),
    x = simNow(),
    r = simRun(x),
    lev = planLevers(r.pace),
    S0 = subs().filter(s => s.status === 'confirmé' || s.status === 'potentiel'),
    P = budPlan(),
    rows = [...P.env, ...P.fix].sort((a, b) => b.over - a.over || b.b - a.b),
    soon = r.a.ev.filter(e => e.v < 0).slice(0, 4),
    buys = (S.plans || []).filter(p => !p.done),
    H = S.taux > 0;
  v.innerHTML = `${headB('', `<a class="nb box" href="#calendrier">${svgI('i-cal', 20)}Calendrier</a>`)}
  <div id="plT">${planTop(r)}</div>
  ${r.b.known ? '<div id="plG"></div><div class="pll" id="plL"></div>' : `<button class="cta alt wide" data-act="bal">Ajouter mon solde pour voir la suite</button>`}
  <div id="plK"></div>
  ${inTiles()}
  ${
    lev.length || S0.length
      ? `<div class="bh2"><h2>Et si</h2><span class="mut">essaie, rien ne change</span></div>
  ${lev
    .map(([g, d]) => {
      const m = Math.round(d * 30.44),
        p = x.red[g] || 0;
      return `<label class="lev"><span class="levh">${grpI(g, 22)}<b>${esc(grpN(g))}</b><span class="sp"></span><s ${p ? '' : 'hidden'}>${esc(f0(m))}</s><b class="num" data-lv="${g}">${esc(f0(Math.round(m * (1 - p / 100))))}</b></span><input type="range" min="0" max="100" step="5" value="${100 - p}" data-red="${g}" data-m="${m}" aria-label="${esc(grpN(g))} par mois" aria-valuetext="${esc(f0(Math.round(m * (1 - p / 100))))}"></label>`;
    })
    .join('')}
  <label class="lev"><span class="levh">${svgI('g-travail', 22)}<b>${H ? 'Bosser plus' : 'Gagner plus'}</b><span class="sp"></span><b class="num" data-lvm>${moreTxt(x.more, H)}</b></span><input type="range" min="0" max="40" step="1" value="${Math.round(H ? x.more / S.taux : x.more / 1000)}" data-more aria-label="${H ? 'Heures de travail en plus par mois' : 'Revenu en plus par mois'}"></label>
  ${Object.keys(x.stop)
    .map(
      n =>
        `<div class="swr"><span class="sp"><b>${esc(n)}</b><small>arrêté dans cet essai</small></span><b class="num">${esc(f0(x.stop[n]))}</b><button class="swi" role="switch" aria-checked="false" data-unstop="${esc(n)}" aria-label="${esc(n)}"><i></i></button></div>`,
    )
    .join('')}
  ${S0.map(s => {
    const off = x.cut.includes(s.k);
    return `<div class="swr ${off ? 'off' : ''}"><span class="sp"><b>${esc(s.name)}</b><small>${esc(s.freq)}</small></span><b class="num">${esc(fm(s.amt))}</b><button class="swi" role="switch" aria-checked="${!off}" data-cutk="${esc(s.k)}" aria-label="${esc(s.name)}"><i></i></button></div>`;
  }).join('')}`
      : ''
  }
  <div class="bh2"><h2>Tes parts</h2><a class="nb" href="#budgets">Régler${svgI('i-r', 18)}</a></div>
  ${rows.length ? rows.map(partRow).join('') : `<a class="cta alt wide" href="#budgets">Répartir mon budget</a>`}
  ${rows.length ? `<div class="prt lib"><span class="prh"><b>${P.left < 0 ? 'Trop réparti' : 'Libre'}</b><span class="sp"></span><b class="num ${P.left < 0 ? 'neg' : ''}">${esc(f0(Math.abs(P.left)))}</b></span></div>` : ''}
  <div class="bh2"><h2>Objectifs</h2><button class="nb" data-goaln>${svgI('i-plus', 18)}Ajouter</button></div>
  ${
    S.goals
      .map((g, i) => {
        const e = r.goals.find(y => y.g === g);
        return `<button class="prt" data-goalo="${i}"><span class="prh">${svgI('i-flag', 22)}<b>${esc(g.n)}</b><span class="sp"></span><b class="num">${esc(f0(g.s))}</b><small>sur ${esc(f0(g.t))}</small></span><span class="prb"><i style="width:${Math.min(100, pct(g.s, g.t))}%"></i></span><small>${g.s >= g.t ? 'atteint' : e?.now ? `${esc(monthN(e.now.at))} ${e.now.at.getFullYear()} à ce rythme` : "n'avance pas"}</small></button>`;
      })
      .join('') || '<p class="mut">Aucun objectif.</p>'
  }
  <div class="bh2"><h2>Achats prévus</h2><button class="nb" data-buyn>${svgI('i-plus', 18)}Ajouter</button></div>
  ${buys.map(p => `<button class="lrow" data-buyo="${esc(p.id)}"><span class="sp"><b>${esc(p.name)}</b><small>${p.when ? esc(p.day ? `le ${dSay(p.when)}` : monthN(E.pYMD(p.when))) : 'un jour'}</small></span><b class="num">${esc(f0(p.amt))}</b>${svgI('i-r', 18)}</button>`).join('') || '<p class="mut">Rien de prévu.</p>'}
  <div class="bh2"><h2>À payer</h2><a class="nb" href="#abonnements">Abonnements${svgI('i-r', 18)}</a></div>
  ${soon.map(e => `<a class="lrow" href="#calendrier">${catI(e.cat, 22)}<span class="sp"><b>${esc(evN(e.name))}</b><small>${esc(dNear(e.k))}</small></span><b class="num">${esc(fm(-e.v))}</b></a>`).join('') || '<p class="mut">Rien de prévu ces trois mois.</p>'}`;
  shrink(v.querySelector('.plh'));
  planCurve(r);
  planKeep(r);
}
const moreTxt = (v, H) =>
  !v ? 'rien' : H ? `${Math.round(v / S.taux)} h, +${f0(v)}` : '+' + f0(v);
const partRow = r =>
  `<button class="prt ${r.over ? 'bad' : ''}" data-page="${pageOf('part', r.g)}"><span class="prh">${grpI(r.g, 22)}<b>${esc(grpN(r.g))}</b><span class="sp"></span><b class="num">${esc(f0(r.over || r.left))}</b><small>${r.over ? 'de trop' : `reste sur ${esc(f0(r.b))}`}</small></span><span class="prb"><i style="width:${Math.min(100, pct(r.x, r.b || 1))}%"></i>${r.up ? `<i class="up" style="width:${Math.min(100 - Math.min(100, pct(r.x, r.b || 1)), pct(r.up, r.b || 1))}%"></i>` : ''}</span></button>`;
function planKeep(r) {
  const k = simKeep(r.x, r.pace),
    can = Object.keys(k.env).length || k.cut.length,
    gain = r.gain - r.x.more;
  $('plK').innerHTML = simOn(r.x)
    ? `<div class="acts keep">${can && !demo ? `<button class="cta" data-keep>Garder${gain > 0 ? `, +${esc(f0(gain))} par mois` : ''}</button>` : ''}<button class="cta alt" data-simx>Effacer l'essai</button></div>`
    : '';
}
function planMove(x) {
  S.sim = x;
  cancelAnimationFrame(planMove.f);
  planMove.f = requestAnimationFrame(() => {
    const r = simRun(x);
    $('plT').innerHTML = planTop(r);
    shrink($('plT').querySelector('.plh'));
    planCurve(r);
    planKeep(r);
  });
  clearTimeout(planMove.t);
  planMove.t = setTimeout(save, 700);
}
$('v-plan').addEventListener('input', e => {
  const i = e.target,
    x = simNow();
  if (i.dataset.red) {
    const p = 100 - +i.value,
      m = +i.dataset.m;
    x.red = { ...x.red, [i.dataset.red]: p };
    if (!p) delete x.red[i.dataset.red];
    const n = f0(Math.round(m * (1 - p / 100)));
    i.setAttribute('aria-valuetext', n);
    i.closest('.lev').querySelector('[data-lv]').textContent = n;
    i.closest('.lev').querySelector('s').hidden = !p;
  } else if ('more' in i.dataset) {
    const H = S.taux > 0;
    x.more = Math.round(+i.value * (H ? S.taux : 1000));
    i.closest('.lev').querySelector('[data-lvm]').textContent = moreTxt(x.more, H);
  } else return;
  buzz(3);
  planMove(x);
});
$('v-plan').addEventListener('click', e => {
  const q = s => e.target.closest(s);
  let b;
  if ((b = q('[data-cutk]'))) {
    const x = simNow(),
      k = b.dataset.cutk,
      off = x.cut.includes(k);
    x.cut = off ? x.cut.filter(y => y !== k) : [...x.cut, k];
    b.setAttribute('aria-checked', off);
    b.closest('.swr').classList.toggle('off', !off);
    buzz(8);
    planMove(x);
  } else if ((b = q('[data-unstop]'))) {
    const x = simNow();
    x.stop = { ...x.stop };
    delete x.stop[b.dataset.unstop];
    S.sim = x;
    save();
    renderPlan();
  } else if (q('[data-simx]')) {
    delete S.sim;
    save();
    renderPlan();
  } else if (q('[data-keep]')) planApply();
  else if ((b = q('[data-goalo]'))) goalSheet(+b.dataset.goalo);
  else if (q('[data-goaln]')) goalSheet(-1);
  else if (q('[data-buyn]')) buySheet();
  else if ((b = q('[data-buyo]'))) buySheet(b.dataset.buyo);
});
// « Garder » : les baisses deviennent des parts, et la liste de ce qu'il reste à résilier.
function planApply() {
  const x = simNow(),
    k = simKeep(x),
    snap = JSON.stringify([S.bud, S.budLock || null, S.subs, S.sim]),
    at = S.autoBud?.on ? S.budLock || (S.budLock = {}) : S.bud,
    todo = k.cut,
    env = Object.keys(k.env);
  Object.assign(at, k.env);
  todo.forEach(s => (S.subs[s.k] = { ...(S.subs[s.k] || {}), cut: true }));
  // Des heures en plus ne se rangent dans aucune part : l'essai les garde
  if (x.more) S.sim = { more: x.more };
  else delete S.sim;
  _ba = null;
  save();
  render();
  buzz([6, 30, 10]);
  toast(
    [
      env.length ? `Gardé : ${env.map(g => `${grpN(g)} ${f0(k.env[g])}`).join(', ')}` : '',
      todo.length ? `À résilier : ${todo.map(s => s.name).join(', ')}` : '',
    ]
      .filter(Boolean)
      .join('. '),
    {
      label: 'Annuler',
      fn: () => {
        const [b, l, u, s] = JSON.parse(snap);
        S.bud = b;
        if (l) S.budLock = l;
        else delete S.budLock;
        S.subs = u;
        S.sim = s;
        _ba = null;
        save();
        render();
      },
    },
  );
}
function goalSheet(i, pre = {}) {
  const g = S.goals[i];
  openSheet(
    `${HEAD(g ? esc(g.n) : 'Nouvel objectif')}${g ? `<div class="num shn">${bigN(g.s)}</div><p class="mut">sur ${esc(f0(g.t))}, pour ${esc(dFull(g.d))}</p><label class="f" for="goV">Mettre de côté (€)</label><div class="row" style="flex-wrap:nowrap"><input id="goV" inputmode="decimal" placeholder="20"><button class="pri" id="goA">Ajouter</button></div>` : ''}
    <label class="f" for="goN" style="margin-top:14px">Objectif</label><input id="goN" maxlength="40" value="${esc(g?.n || pre.n || '')}" placeholder="Permis, voyage, moto">
    <div class="g2"><div><label class="f" for="goT">Montant visé (€)</label><input id="goT" inputmode="decimal" value="${g || pre.t ? esc(eur2(g?.t || pre.t).replace(/,00$/, '')) : ''}"></div><div><label class="f" for="goD">Pour quand</label><select id="goD">${g ? `<option value="${esc(g.d)}">${esc(cap(E.pYMD(g.d).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })))}</option>` : ''}${monthOpts(36, true)}</select></div></div>
    <div class="sfoot">${g ? '<button class="dan" id="goX">Supprimer</button>' : ''}<button class="${g ? '' : 'pri'}" id="goOk">${g ? 'Enregistrer' : 'Créer'}</button></div>`,
    'Objectif',
  );
  if (g) $('goD').value = g.d;
  const done = t => {
    closeSheet(true);
    save();
    render();
    if (t) toast(t);
  };
  $('goOk').onclick = () => {
    const n = $('goN').value.trim(),
      t = cents($('goT').value);
    if (wrong(['goN', !n, "Donne un nom à l'objectif"], ['goT', !(t > 0), NOAMT])) return;
    if (g) Object.assign(g, { n, t, d: $('goD').value || g.d });
    else S.goals.push({ n, t, s: 0, s0: 0, d: $('goD').value || ymd(addM(new Date(), 6)), h: [] });
    done();
  };
  if (!g) return;
  $('goA').onclick = () => {
    const x = cents($('goV').value);
    if (wrong(['goV', !x, NOAMT])) return;
    g.s = Math.max(0, g.s + x);
    (g.h = g.h || []).push({ d: mToday(), v: x });
    buzz([6, 30, 10]);
    done(`${f0(x)} pour ${g.n}`);
  };
  $('goX').onclick = () =>
    confirmBox(
      "Supprimer l'objectif",
      '<p>Son historique de versements sera perdu.</p>',
      'Supprimer',
      () => {
        S.goals.splice(i, 1);
        done();
      },
      true,
    );
}
function buySheet(id) {
  const p = (S.plans || []).find(x => x.id === id);
  openSheet(
    `${HEAD(p ? esc(p.name) : 'Achat prévu')}<label class="f" for="byN">Achat</label><input id="byN" maxlength="60" value="${esc(p?.name || '')}" placeholder="Casque, baskets"><div class="g2"><div><label class="f" for="byA">Prix (€)</label><input id="byA" inputmode="decimal" value="${p ? esc(eur2(p.amt).replace(/,00$/, '')) : ''}"></div><div><label class="f" for="byW">Quand</label><select id="byW"><option value="">Un jour</option>${p?.when ? `<option value="${esc(p.when.slice(0, 7))}" selected>${esc(cap(E.pYMD(p.when).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })))}</option>` : ''}${monthOpts(12)}</select></div></div>${p ? '<button class="cta alt wide" id="byC" style="margin-top:14px">Je peux ?</button>' : ''}<div class="sfoot">${p ? '<button class="dan" id="byX">Retirer</button><button id="byD">Acheté</button>' : ''}<button class="pri" id="byOk">${p ? 'Enregistrer' : 'Prévoir'}</button></div>`,
    'Achat prévu',
  );
  $('byW').value = p?.when ? p.when.slice(0, 7) : '';
  const done = () => {
    closeSheet(true);
    save();
    render();
  };
  $('byOk').onclick = () => {
    const name = $('byN').value.trim(),
      a = cents($('byA').value),
      w = $('byW').value;
    if (wrong(['byN', !name, 'Dis ce que tu veux acheter'], ['byA', !(a > 0), NOAMT])) return;
    const same = p?.day && p.when.slice(0, 7) === w.slice(0, 7),
      o = { name, amt: Math.abs(a), when: same ? p.when : w ? w.slice(0, 7) + '-01' : null };
    if (p) {
      Object.assign(p, o);
      if (!same) delete p.day;
    } else (S.plans || (S.plans = [])).push({ id: 'p' + Date.now().toString(36), ...o });
    done();
  };
  if (!p) return;
  $('byC').onclick = () => {
    closeSheet(true);
    goTo(pageOf('jepeux', p.amt + '|' + p.name));
  };
  $('byD').onclick = () => {
    p.done = mToday();
    done();
    toast(`${p.name} acheté`, {
      label: 'Annuler',
      fn: () => {
        delete p.done;
        save();
        render();
      },
    });
  };
  $('byX').onclick = () => {
    S.plans = S.plans.filter(y => y !== p);
    done();
  };
}
