let showAllBud = false;
function renderBud() {
  const v = $('v-budgets'),
    s = stats(),
    done = s.elapsed / Math.round((s.b - s.a) / DAY);
  const hist = [-1, -2, -3].map(o => {
    const p = period(o);
    return spendBy(inR(p.as, p.bs)).m;
  });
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
  const AB = !!S.autoBud?.on;
  v.innerHTML = `${autoCard()}<div class="card" style="margin-top:12px"><div class="row" style="flex-wrap:nowrap"><h2 class="sp">Enveloppes</h2><button class="soft" id="bProp" ${AB ? 'hidden' : ''}><svg class="i" style="vertical-align:-4px"><use href="#i-spark"/></svg> Proposer</button></div><p class="sm mut">Du ${esc(dShort(s.as))} au ${esc(dShort(dkey(addD(s.b, -1))))}, ${Math.round(done * 100)} % écoulé.</p>
   <div class="bars">${expG()
     .filter(g => envOf(g) || s.sp.m[g] || hist.some(h => h[g]) || showAllBud)
     .map(g => {
       const b = envOf(g),
         lk = AB && S.budLock?.[g] != null,
         x = s.sp.m[g] || 0,
         avg = Math.round(hist.reduce((a, h) => a + (h[g] || 0), 0) / 3),
         risk = b && done > 0 && x / done > b * 1.05;
       return `<div class="br bud"><span class="bl"><span class="dot" style="background:${GROUPS[g][1]}"></span>${esc(GROUPS[g][0])}</span><span><span class="tr"><i style="width:${b ? Math.min(100, pct(x, b)) : 0}%;background:${b && x > b ? 'var(--dan)' : GROUPS[g][1]}"></i></span><span class="sm mut">${b ? `${esc(fm(x))} / ${esc(fm(b))} · ${b - x >= 0 ? 'reste ' + esc(fm(b - x)) : 'dépassé de ' + esc(fm(x - b))}${risk ? ' · <b style="color:var(--warn)">dépassement probable</b>' : ''}` : esc(fm(x)) + ' dépensés'}${avg ? ' · moyenne 3 périodes ' + esc(f0(avg)) : ''}</span></span><label class="bin ${AB && !lk ? 'au' : ''}">${AB ? (lk ? `<button class="bmk" data-bul="${g}" aria-label="Montant fixé, revenir en auto"><svg class="i"><use href="#i-lock"/></svg></button>` : '<span class="bmk" aria-label="Auto"><svg class="i"><use href="#i-spark"/></svg></span>') : ''}<input inputmode="decimal" data-bud="${g}" value="${b ? (b / 100).toString().replace('.', ',') : ''}" placeholder="Aucun" aria-label="Budget ${esc(GROUPS[g][0])}"><i>€</i></label></div>`;
     })
     .join(
       '',
     )}</div>${showAllBud ? '' : `<button class="ghost" id="bAll" style="margin-top:6px">Toutes les catégories</button>`}</div>
   <div class="card" style="margin-top:12px"><h2>Objectifs</h2><p class="sm mut" ${S.goals.length ? '' : 'hidden'}>Épargne prévue : ${esc(fm(S.epargne))} par période. Objectifs : ${esc(fm(needT))} nécessaires par mois au total.${needT > S.epargne ? ` <b style="color:var(--warn)">Dépasse ton épargne prévue</b>` : ''}</p>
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
  autoBind(v);
  v.querySelectorAll('[data-bud]').forEach(
    i =>
      (i.onchange = () => {
        const c = i.value.trim() ? cents(i.value) : 0;
        if (c == null) {
          toast('Montant invalide');
          return;
        }
        if (AB) {
          (S.budLock || (S.budLock = {}))[i.dataset.bud] = Math.abs(c);
          _ba = null;
        } else S.bud[i.dataset.bud] = Math.abs(c);
        save();
        renderBud();
      }),
  );
  v.querySelectorAll('[data-bul]').forEach(
    b =>
      (b.onclick = () => {
        delete S.budLock[b.dataset.bul];
        _ba = null;
        save();
        renderBud();
      }),
  );
  if ($('bAll'))
    $('bAll').onclick = () => {
      showAllBud = true;
      renderBud();
    };
  $('bProp').onclick = () => {
    const prop = {};
    expG().forEach(g => {
      const a = hist.map(h => h[g] || 0).filter(x => x > 0);
      if (a.length) prop[g] = Math.ceil(a.reduce((x, y) => x + y, 0) / a.length / 500) * 500;
    });
    openSheet(
      `${HEAD('Budgets proposés')}<table class="stbl"><tr><th></th><th>Catégorie</th><th class="n">Actuel</th><th class="n">Proposé</th></tr>${
        Object.entries(prop)
          .map(
            ([g, x]) =>
              `<tr><td><input type="checkbox" data-pg="${g}" ${S.bud[g] ? '' : 'checked'} style="width:18px;min-height:18px"></td><td>${esc(GROUPS[g][0])}</td><td class="n">${S.bud[g] ? esc(fm(S.bud[g])) : '—'}</td><td class="n">${esc(fm(x))}</td></tr>`,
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
  $('gOk').onclick = () => {
    const n = $('gN').value.trim(),
      t = cents($('gT').value),
      sv = cents($('gS').value || '0') || 0,
      d = $('gD').value;
    if (!n || !t || t <= 0 || !d) {
      toast('Nom, montant et échéance');
      return;
    }
    S.goals.push({ n, t, s: sv, d, h: sv ? [{ d: dkey(new Date()), v: sv }] : [] });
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
          x = cents(v.querySelector(`[data-gv="${i}"]`).value);
        if (!x) {
          toast('Montant invalide');
          return;
        }
        const g = S.goals[i];
        g.s += x;
        (g.h = g.h || []).push({ d: dkey(new Date()), v: x });
        save();
        renderBud();
      }),
  );
}
