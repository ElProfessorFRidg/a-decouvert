let showAllBud = false;
const budOpen = new Set();
// Ce qu'il reste, le rythme à tenir, puis chaque part du budget
function respectCard() {
  const P = budPlan(),
    s = P.s,
    F = mtFace(s),
    days = Math.max(1, Math.round((s.b - s.a) / DAY)),
    done = s.roll ? 1 : s.elapsed / days,
    over = s.rav < 0,
    gap = s.proj != null ? s.proj - s.dispo : null,
    end = dShort(dkey(addD(s.b, -1))),
    bar = (x, b, color, mark = true) =>
      `<span class="tr rs"><i style="width:${b > 0 ? Math.min(100, Math.max(0, pct(x, b))) : x > 0 ? 100 : 0}%;background:${color}"></i>${mark && !s.roll ? `<b style="left:${Math.min(100, done * 100)}%"></b>` : ''}</span>`;
  // Ce qui sort le plus de ses habitudes, à dire seulement quand le mois se tend
  const ma = monthlyAvg(),
    odd = P.env
      .concat(P.small)
      .map(r => ({ g: r.g, d: r.x - (ma.m[r.g] || 0) * done }))
      .sort((a, b) => b.d - a.d)[0],
    tight = over || (gap != null && gap > 0),
    state =
      over || gap == null
        ? null
        : gap > 0
          ? ['warn', `À ce rythme, tu dépasses de ${f0(gap)}`]
          : ['ok', `À ce rythme, tu tiens ton budget`];
  const line = r => {
    const late = !r.over && r.b && r.x / r.b > done + 0.15 && r.x / r.b >= 0.4;
    return `<button class="rsp" data-why="${r.g}"><span class="rst"><span class="dot" style="background:${GROUPS[r.g][1]}"></span><b class="sp">${esc(GROUPS[r.g][0])}</b><b class="tn${r.over ? (P.left < 0 ? ' bad' : ' warn') : ''}">${r.over ? `${esc(f0(r.over))} de trop` : `reste ${esc(f0(r.left))}`}</b></span>${bar(r.x + r.up, r.b, r.over ? (P.left < 0 ? 'var(--dan)' : 'var(--warn)') : GROUPS[r.g][1])}<small>${esc(f0(r.x))} sur ${esc(f0(r.b))}${late ? ' · ça part vite' : ''}</small></button>`;
  };
  const eaten = P.over
      .filter(r => r.over)
      .map(r =>
        howRow(
          esc(GROUPS[r.g][0]),
          esc(fm(r.over)),
          'En trop sur son enveloppe',
          `data-why="${r.g}"`,
        ),
      )
      .join(''),
    small = P.small
      .map(r =>
        howRow(
          esc(GROUPS[r.g][0]),
          esc(fm(r.x + r.up)),
          ma.m[r.g] >= 100 ? `D'habitude ${esc(f0(ma.m[r.g]))} par mois` : '',
          `data-why="${r.g}"`,
        ),
      )
      .join(''),
    rest = expG().filter(g => !envOf(g) && !P.small.some(r => r.g === g)),
    fixB = P.fix.reduce((x, r) => x + r.b, 0),
    fixX = P.fix.reduce((x, r) => x + r.x, 0),
    fixU = P.fix.reduce((x, r) => x + r.up, 0);
  const det = (id, head, body) =>
    `<details class="how rsd" data-h="${id}"${budOpen.has(id) ? ' open' : ''}><summary>${head}</summary><div>${body}</div></details>`;
  if (fresh())
    return `<div class="card"><h2>Ton budget</h2><button class="pri" id="bSet" style="width:100%;min-height:50px;margin-top:4px">Le fixer</button></div>`;
  const top = F
    ? `<h2>${esc(F.t)}</h2><div class="rsv tn${F.over ? ' bad' : ''}">${esc(f0(Math.abs(F.left)))}</div><p class="rsn">${F.sub}</p>${F.r == null ? '' : `<span class="tr rs"><i style="width:${(100 * clamp01(F.r)).toFixed(1)}%;background:${F.over ? 'var(--dan)' : 'var(--acc)'}"></i>${F.mark == null ? '' : `<b style="left:${(100 * clamp01(F.mark)).toFixed(1)}%"></b>`}</span>`}<p class="sm mut">${esc(F.l)}${F.rr ? ` · ${esc(F.rr)}` : ''}</p>${F.note ? `<p class="sm mut">${esc(cap(F.note))}</p>` : ''}`
    : `<h2>${over ? 'Dépassement' : 'Encore à dépenser'}</h2><div class="rsv tn${over ? ' bad' : ''}">${esc(f0(Math.abs(s.rav)))}</div>${s.perDay > 0 ? `<p class="rsn">${dayTight(s.rav, s.dl) ? `soit <b>${esc(f0(s.perDay))} par jour</b> ` : ''}jusqu'au ${esc(end)}</p>` : ''}${bar(s.sp.tot, s.dispo, over ? 'var(--dan)' : 'var(--acc)')}<p class="sm mut">${esc(f0(s.sp.tot))} dépensés sur ${esc(f0(s.dispo))}${s.up ? ` · ${esc(f0(s.up))} à venir` : ''}</p>${state ? `<p class="rsm ${state[0]}">${esc(state[1])}</p>` : ''}${tight && odd && odd.d > s.dispo * 0.05 ? `<p class="sm mut">Ce qui change le plus : ${esc(GROUPS[odd.g][0])}, ${esc(f0(odd.d))} de plus que d'habitude</p>` : ''}`;
  return `<div class="card">${top}<button class="howb" id="abHow">Comment c'est calculé<svg class="i"><use href="#i-r"/></svg></button></div>
  ${canQ() ? `<button class="soft bcb" id="bcO">${svgI('i-spark', 20)}Faire mon budget avec Claude</button>` : ''}
  ${mtK() === 'fois' ? mtStrip(s) : ''}${mtCard(s)}
  <div class="card" style="margin-top:12px"><div class="row" style="flex-wrap:nowrap"><h2 class="sp">Tes ${esc(f0(s.dispo))}</h2><button class="soft" id="bProp" ${mtAuto() ? 'hidden' : ''}><svg class="i" style="vertical-align:-4px"><use href="#i-spark"/></svg> Proposer</button></div>
  ${
    P.fix.length
      ? det(
          'fix',
          `<span class="rst"><b class="sp">Charges</b><b class="tn">${esc(f0(fixB))}</b><svg class="i"><use href="#i-r"/></svg></span><small>${esc(f0(fixX))} payés${fixU ? ` · ${esc(f0(fixU))} à venir` : ''}</small>`,
          P.fix
            .map(r =>
              howRow(
                esc(GROUPS[r.g][0]),
                esc(fm(r.b)),
                `${esc(fm(r.x))} payés${r.up ? ` · ${esc(fm(r.up))} à venir` : ''}`,
                `data-why="${r.g}"`,
              ),
            )
            .join(''),
        )
      : ''
  }${P.env.map(line).join('')}${det(
    'free',
    `<span class="rst"><b class="sp">${P.fix.length || P.env.length ? 'Tout le reste' : 'Toutes tes dépenses'}</b><b class="tn${P.left < 0 ? ' bad' : ''}">${P.left < 0 ? `${esc(f0(-P.left))} de trop` : `reste ${esc(f0(P.left))}`}</b><svg class="i"><use href="#i-r"/></svg></span>${bar(P.free - P.left, P.free, P.left < 0 ? 'var(--dan)' : 'var(--acc)')}<small>${esc(f0(P.free - P.left))} sur ${esc(f0(Math.max(0, P.free)))}</small>`,
    `${small}${eaten}${showAllBud ? rest.map(g => howRow(esc(GROUPS[g][0]), '', '', `data-why="${g}"`)).join('') : ''}<button class="ghost" id="bAll">${showAllBud ? 'Moins de catégories' : 'Toutes les catégories'}</button>`,
  )}${P.free < 0 ? `<p class="rsm bad">Tes enveloppes font ${esc(f0(P.sum))}, plus que ton budget</p>` : ''}</div>`;
}
function renderBud() {
  const v = $('v-budgets'),
    s = stats();
  const ma = monthlyAvg(),
    saved = saveAmt(s.rev);
  const need = S.goals.map(g => {
      const d = E.pYMD(g.d),
        n = new Date(),
        m = Math.max(1, (d.getFullYear() - n.getFullYear()) * 12 + d.getMonth() - n.getMonth());
      return { g, m, need: Math.max(0, Math.ceil((g.t - g.s) / m)) };
    }),
    needT = need.reduce((a, x) => a + x.need, 0);
  const rd = s.cur
    .filter(t => t.amt < 0 && !isTr(t.cat))
    .reduce((a, t) => a + ((100 - (-t.amt % 100)) % 100), 0);
  v.innerHTML = `${respectCard()}
   <div class="card" style="margin-top:12px"><h2>Objectifs</h2><p class="sm mut" ${S.goals.length ? '' : 'hidden'}>${saved ? `Épargne prévue : ${esc(fm(saved))} par période. ` : ''}Objectifs : ${esc(fm(needT))} nécessaires par mois au total.${saved && needT > saved ? ` <b style="color:var(--warn)">Dépasse ton épargne prévue</b>` : ''}</p>
   ${
     need
       .map(
         ({ g, m, need }, i) =>
           `<div class="ri"><div class="row"><b class="sp">${esc(g.n)}</b><button class="ghost dan" data-gdel="${i}">Supprimer</button></div><div class="tr" style="margin:6px 0"><i style="width:${Math.min(100, pct(g.s, g.t))}%;background:var(--pos)"></i></div><div class="sm">${esc(fm(g.s))} sur ${esc(fm(g.t))} · ${esc(fm(need))} par mois pendant ${m} mois (pour le ${esc(dFull(g.d))})</div>${
             (g.h || []).length
               ? `<div class="sm mut">Versements : ${g.h
                   .slice(-4)
                   .map(x => esc(dShort(x.d)) + ' +' + esc(fm(x.v)))
                   .join(', ')}</div>`
               : ''
           }<div class="row" style="margin-top:6px"><input inputmode="decimal" placeholder="+ € mis de côté" data-gv="${i}" style="max-width:10em"><button data-gadd="${i}">Ajouter</button></div></div>`,
       )
       .join('') || '<p class="mut">Aucun objectif.</p>'
   }
   <details class="addf"><summary class="soft"><svg class="i" style="vertical-align:-4px"><use href="#i-plus"/></svg> Ajouter un objectif</summary><div class="g2"><div><label class="f" for="gN">Objectif</label><input id="gN" placeholder="Permis, voyage…"></div><div><label class="f" for="gT">Montant visé (€)</label><input id="gT" inputmode="decimal"></div><div><label class="f" for="gS">Déjà de côté (€)</label><input id="gS" inputmode="decimal" placeholder="0"></div><div><label class="f" for="gD">Échéance</label><select id="gD">${monthOpts(36, true)}</select></div></div><button class="pri" id="gOk" style="margin-top:10px">Ajouter l'objectif</button></details></div>
   ${plansCard()}
   <div class="card" style="margin-top:12px"><div class="row"><h3 class="sp" style="margin:0">En arrondissant chaque dépense à l'euro</h3><b class="tn">${esc(fm(rd))} de côté</b></div></div>`;
  plansBind(v);
  v.querySelectorAll('[data-why]').forEach(
    b =>
      (b.onclick = () =>
        b.dataset.why === 'a_classer' ? (location.hash = '#trier') : envHow(b.dataset.why)),
  );
  if ($('bSet')) {
    $('bSet').onclick = onbStart;
    goalBind(v);
    return;
  }
  mtBind(v);
  $('abHow').onclick = () => budHow(0);
  if ($('bcO')) $('bcO').onclick = bcOpen;
  $('bAll').onclick = () => {
    showAllBud = !showAllBud;
    renderBud();
  };
  v.querySelectorAll('.how').forEach(
    d => (d.ontoggle = () => (d.open ? budOpen.add(d.dataset.h) : budOpen.delete(d.dataset.h))),
  );
  $('bProp').onclick = () => {
    const prop = {};
    expG().forEach(g => {
      if (ma.m[g]) prop[g] = r5(ma.m[g]);
    });
    openSheet(
      `${HEAD('Budgets proposés')}<table class="stbl"><tr><th></th><th>Catégorie</th><th class="n">Actuel</th><th class="n">Proposé</th></tr>${
        Object.entries(prop)
          .map(
            ([g, x]) =>
              `<tr><td><input type="checkbox" id="pg-${g}" data-pg="${g}" ${S.bud[g] ? '' : 'checked'} aria-label="${esc(GROUPS[g][0])}"></td><td><label for="pg-${g}">${esc(GROUPS[g][0])}</label></td><td class="n">${S.bud[g] ? esc(fm(S.bud[g])) : 'aucun'}</td><td class="n">${esc(fm(x))}</td></tr>`,
          )
          .join('') || '<tr><td colspan="4">Pas assez d\'historique.</td></tr>'
      }</table><div class="sfoot"><button data-close>Annuler</button><button class="pri" id="pOk">Appliquer</button></div>`,
      'Budgets proposés',
    );
    $('pOk').onclick = () => {
      sh.querySelectorAll('[data-pg]:checked').forEach(
        c => (S.bud[c.dataset.pg] = prop[c.dataset.pg]),
      );
      closeSheet(true);
      save();
      renderBud();
    };
  };
  goalBind(v);
}
function goalBind(v) {
  $('gOk').onclick = () => {
    const n = $('gN').value.trim(),
      t = cents($('gT').value),
      sv = cents($('gS').value || '0') || 0,
      d = $('gD').value;
    if (
      wrong(
        ['gN', !n, "Donne un nom à l'objectif"],
        ['gT', !(t > 0), NOAMT],
        ['gD', !d, 'Choisis une date'],
      )
    )
      return;
    S.goals.push({ n, t, s: sv, s0: sv, d, h: sv ? [{ d: dkey(new Date()), v: sv }] : [] });
    save();
    renderBud();
  };
  v.querySelectorAll('[data-gdel]').forEach(
    b =>
      (b.onclick = () =>
        confirmBox(
          "Supprimer l'objectif",
          '<p>Son historique de versements sera perdu.</p>',
          'Supprimer',
          () =>
            animOut([b.closest('.ri')]).then(() => {
              S.goals.splice(+b.dataset.gdel, 1);
              save();
              renderBud();
            }),
          true,
        )),
  );
  v.querySelectorAll('[data-gadd]').forEach(
    b =>
      (b.onclick = () => {
        const i = +b.dataset.gadd,
          f = v.querySelector(`[data-gv="${i}"]`),
          x = cents(f.value);
        if (wrong([f, !x, NOAMT])) return;
        const g = S.goals[i];
        g.s += x;
        (g.h = g.h || []).push({ d: dkey(new Date()), v: x });
        save();
        renderBud();
      }),
  );
}
