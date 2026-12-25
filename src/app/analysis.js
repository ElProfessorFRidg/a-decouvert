let cmpMode = 'month';
function ranges() {
  const n = new Date(),
    t = dkey(n),
    add = (d, k) => dkey(addD(E.pYMD(d), k));
  if (cmpMode === 'month') {
    const p = period(),
      pv = period(-1),
      el = E.dayDiff(t, p.as) + 1;
    return {
      A: [p.as, add(t, 1)],
      B: [pv.as, add(pv.as, el)],
      la: 'Période en cours',
      lb: `Mêmes ${el} jours de la précédente`,
    };
  }
  if (cmpMode === 'lastmonth') {
    const a = period(-1),
      b = period(-2);
    return { A: [a.as, a.bs], B: [b.as, b.bs], la: 'Période précédente', lb: "Celle d'avant" };
  }
  const k = { 30: 30, 90: 90, 365: 365 }[cmpMode] || 30;
  return {
    A: [add(t, -k + 1), add(t, 1)],
    B: [add(t, -2 * k + 1), add(t, -k + 1)],
    la: `${k} derniers jours`,
    lb: `${k} jours d'avant`,
  };
}
function aggr(r) {
  const l = inR(r[0], r[1]),
    sp = spendBy(l),
    gross = l.reduce((s, t) => s + (t.amt < 0 && !isTr(t.cat) ? -t.amt : 0), 0),
    inc = income(l),
    days = E.dayDiff(r[1], r[0]),
    merch = {},
    mg = {};
  l.forEach(t => {
    if (t.amt < 0 && !isTr(t.cat)) {
      const k = disp(t);
      merch[k] = (merch[k] || 0) - t.amt;
      if (!mg[k]) mg[k] = grp(t.cat);
    }
  });
  return {
    l,
    sp,
    gross,
    inc,
    net: inc - sp.tot,
    n: l.length,
    days,
    cov: coverage(r[0], r[1]),
    merch,
    mg,
  };
}
function renderAna() {
  const v = $('v-analyse'),
    R = ranges(),
    A = aggr(R.A),
    B = aggr(R.B);
  const dv = (a, b) => {
    const d = a - b;
    return `<td class="n">${d > 0 ? '+' : ''}${esc(f0(d))}</td><td class="n">${b ? (d > 0 ? '+' : '') + pct(d, b) + ' %' : '—'}</td>`;
  };
  const gs = [...new Set(Object.keys(A.sp.m).concat(Object.keys(B.sp.m)))].sort(
    (x, y) => (A.sp.m[y] || 0) - (A.sp.m[x] || 0),
  );
  const ms = [...new Set(Object.keys(A.merch).concat(Object.keys(B.merch)))]
    .sort((x, y) => (A.merch[y] || 0) - (A.merch[x] || 0))
    .slice(0, 10);
  const now = new Date(),
    f30 = dkey(addD(now, -29)),
    f90 = dkey(addD(now, -89)),
    to = dkey(now) + 'T99';
  const cov30 = coverage(f30, dkey(now)).days,
    cov90 = coverage(f90, dkey(now)).days;
  const fd = food(f30, to),
    ns = nights(f90, to),
    ex = excSet(),
    l90 = inR(f90, to).filter(t => !ex.has(t.id)),
    a90 = spendBy(l90);
  const noTime = inR(f30, to).filter(t => t.amt < 0 && t.noTime).length,
    Hm = Array.from({ length: 7 }, () => Array(8).fill(0));
  inR(f30, to).forEach(t => {
    if (t.amt >= 0 || t.noTime) return;
    parts(t).forEach(p => {
      const g = grp(p.c);
      if (g === 'abo' || g === 'transferts' || g === 'banque') return;
      Hm[(E.pYMD(t.d.slice(0, 10)).getDay() + 6) % 7][Math.floor(+t.d.slice(11, 13) / 3)] -= p.v;
    });
  });
  const hm = Math.max(1, ...Hm.flat());
  const hb = B.cov.days > 0,
    sg = d => (d > 0 ? '+' : d < 0 ? '−' : '') + f0(Math.abs(d)),
    dl = (a, b, up) => {
      if (!hb) return '';
      const d = a - b;
      if (Math.abs(d) < 1) return '<span class="dlt">=</span>';
      const c = up == null ? '' : d > 0 === up ? 'good' : 'bad';
      return `<span class="dlt ${c}" title="${esc(sg(d))}">${b ? esc((d > 0 ? '+' : '') + pct(d, b) + ' %') : esc(sg(d))}</span>`;
    };
  const dT = A.sp.tot - B.sp.tot,
    mxg = Math.max(1, ...gs.map(g => Math.max(A.sp.m[g] || 0, B.sp.m[g] || 0))),
    mxm = Math.max(1, ...ms.map(m => Math.max(A.merch[m] || 0, B.merch[m] || 0)));
  const mvs = hb
      ? gs
          .filter(g => g !== 'a_classer')
          .map(g => [g, (A.sp.m[g] || 0) - (B.sp.m[g] || 0)])
          .filter(x => Math.abs(x[1]) >= 1)
      : [],
    upM = mvs.filter(x => x[1] > 0).sort((a, b) => b[1] - a[1])[0],
    dnM = mvs.filter(x => x[1] < 0).sort((a, b) => a[1] - b[1])[0];
  const toA = dkey(addD(E.pYMD(R.A[1]), -1)),
    toB = dkey(addD(E.pYMD(R.B[1]), -1));
  const ad = (d, k) => dkey(addD(E.pYMD(d), k)),
    nx = Math.max(1, A.days, hb ? B.days : 0),
    stp = Math.max(1, Math.ceil(nx / 60));
  const cu = (X, st, n) => {
    const o = [];
    for (let i = 0; i < n; i += stp)
      o.push([i, i ? spendBy(X.l.filter(t => t.d < ad(st, i))).tot : 0]);
    o.push([n, X.sp.tot]);
    return o;
  };
  const cA = cu(A, R.A[0], A.days),
    cB = hb ? cu(B, R.B[0], B.days) : [],
    my = Math.max(1, ...cA.map(p => p[1]), ...cB.map(p => p[1])) * 1.1;
  const cX = i => ((i / nx) * 100).toFixed(2),
    cY = v => (100 - (Math.max(0, v) / my) * 100).toFixed(2),
    pth = P => P.map((p, j) => (j ? 'L' : 'M') + cX(p[0]) + ' ' + cY(p[1])).join('');
  const lc = !hb ? 'var(--acc)' : dT >= 1 ? 'var(--dan)' : dT <= -1 ? 'var(--pos)' : 'var(--acc)';
  const chart =
    A.days > 1
      ? `<div class="cmpc" style="--c:${lc}" role="img" aria-label="${esc('Dépenses cumulées : ' + f0(A.sp.tot) + (hb ? ' contre ' + f0(B.sp.tot) + ' avant' : ''))}"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${hb ? `<path class="b" d="${pth(cB)}"/>` : ''}<path class="af" d="${pth(cA)}L${cX(A.days)} 100L0 100Z"/><path class="a" d="${pth(cA)}"/></svg>${hb ? `<i class="dot b" style="left:${cX(B.days)}%;top:${cY(B.sp.tot)}%"></i>` : ''}<i class="dot" style="left:${cX(A.days)}%;top:${cY(A.sp.tot)}%"></i></div><div class="cmpx"><span>Jour 1</span><span>Dépenses cumulées</span><span>Jour ${nx}</span></div>`
      : '';
  const rz = cmpMode === 'month' && hb ? stats(0) : null,
    pv1 = rz ? period(-1) : null,
    pvT = rz ? spendBy(inR(pv1.as, pv1.bs)).tot : 0,
    rzB = rz && rz.proj > pvT,
    rzH =
      rz && rz.proj != null && pvT > 0
        ? `<button class="${rzB ? 'bad' : 'good'}" data-cproj><span class="ic s" style="--c:var(--${rzB ? 'dan' : 'pos'})"><svg><use href="#i-chart"/></svg></span><span>À ce rythme, fin de période<b>≈ ${esc(f0(rz.proj))}</b>contre ${esc(f0(pvT))} la dernière</span></button>`
        : '';
  const mxT = Math.max(1, A.sp.tot, B.sp.tot),
    stk = (X, lb, cl) =>
      `<div class="cmpst ${cl}"><span>${lb}</span><div style="--w:${((X.sp.tot / mxT) * 100).toFixed(1)}%">${gs
        .filter(g => (X.sp.m[g] || 0) > 0)
        .map(
          g =>
            `<i data-cmp="g:${g}" style="flex:${X.sp.m[g]} 1 0;background:${GROUPS[g][1]}" title="${esc(GROUPS[g][0] + ' ' + f0(X.sp.m[g]))}"></i>`,
        )
        .join('')}</div><b class="tn">${esc(f0(X.sp.tot))}</b></div>`;
  const mgf = m => {
    const g = A.mg[m] || B.mg[m];
    return g && GROUPS[g] ? g : null;
  };
  const kp = (n, a, b, up, fm2 = f0) =>
    `<div><small>${n}</small><b class="tn">${esc(fm2(a))}</b><span>${hb ? 'avant ' + esc(fm2(b)) : 'pas de comparaison'}</span>${dl(a, b, up)}</div>`;
  const crow = (k, attr, ic, a, b, c, mx) =>
    `<button class="cmpr${ic ? '' : ' m'}" ${attr} style="--c:${c}">${ic}<span class="nm">${esc(k)}</span><span class="vl">${hb && b < 1 && a >= 1 ? '<span class="dlt bad">nouveau</span>' : dl(a, b, false)}<b class="tn">${esc(f0(a))}</b></span><span class="tk"><i style="--w:${((a / mx) * 100).toFixed(1)}%"></i>${hb ? `<i class="b" style="--w:${((b / mx) * 100).toFixed(1)}%" title="Avant : ${esc(f0(b))}"></i>` : ''}</span></button>`;
  const ins = (x, cl, lb) =>
    `<button class="${cl}" data-cmp="g:${x[0]}">${icon(x[0], 's')}<span>${lb}<b>${esc(GROUPS[x[0]][0])} ${esc(sg(x[1]))}</b></span></button>`;
  const cmpHTML = `<div class="cmph">${hb ? `<b class="tn ${dT >= 1 ? 'up' : dT <= -1 ? 'dn' : ''}">${esc(sg(dT))}</b><span>${dT >= 1 ? "dépensés en plus qu'avant" : dT <= -1 ? "dépensés en moins qu'avant" : "autant qu'avant"}${B.sp.tot ? ' · ' + (dT > 0 ? '+' : '') + pct(dT, B.sp.tot) + ' %' : ''}</span>` : `<span>Pas encore d'historique pour la période d'avant.</span>`}</div>
   <div class="cmpab" style="--lc:${lc}"><div><i></i><span><b>${esc(R.la)}</b><small>${esc(dShort(R.A[0]))} → ${esc(dShort(toA))} · ${A.days} j${A.cov.partial ? ', historique partiel' : ''}</small></span></div><div><i class="sb"></i><span><b>${esc(R.lb)}</b><small>${esc(dShort(R.B[0]))} → ${esc(dShort(toB))} · ${B.days} j${B.cov.partial ? ', historique ' + (B.cov.days ? 'partiel' : 'absent') : ''}</small></span></div></div>
   ${chart}${upM || dnM || rzH ? `<div class="cmpi">${upM ? ins(upM, 'bad', 'Plus forte hausse') : ''}${dnM ? ins(dnM, 'good', 'Plus forte baisse') : ''}${rzH}</div>` : ''}
   ${fold('chiffres', 'Tous les chiffres', `<div class="cmpk">${kp('Mes dépenses', A.sp.tot, B.sp.tot, false)}${kp('Revenus', A.inc, B.inc, true)}${kp('Net', A.net, B.net, true)}${kp('Moyenne par jour', A.sp.tot / Math.max(1, A.cov.days), hb ? B.sp.tot / B.cov.days : 0, false)}${kp('Dépenses brutes', A.gross, B.gross, false)}${kp('Opérations', A.n, B.n, null, String)}</div>`)}
   ${gs.length ? `<div class="cmps"><h3>Par catégorie</h3></div>${stk(A, 'Maintenant', '')}${hb ? stk(B, 'Avant', 'b') : ''}<div style="margin-top:8px">${gs.map(g => crow(GROUPS[g][0], `data-cmp="g:${g}"`, icon(g, 's'), A.sp.m[g] || 0, B.sp.m[g] || 0, GROUPS[g][1], mxg)).join('')}</div>` : ''}
   ${ms.length ? fold('commercants', 'Commerçants', `<div>${ms.map(m => crow(m, `data-merch="${esc(m)}"`, mgf(m) ? icon(mgf(m), 's') : '', A.merch[m] || 0, B.merch[m] || 0, mgf(m) ? GROUPS[mgf(m)][1] : 'var(--acc)', mxm)).join('')}</div>`) : ''}`;
  v.innerHTML = `${anaTabs()}${anaPane(
    'repartition',
    `<button class="wrapb" data-act="wrap"><span><small>Ton année</small><b>${new Date().getFullYear()}</b></span><svg class="i"><use href="#i-spark"/></svg></button><button class="quizb" data-act="quiz"><span class="qi">?</span><span class="sp"><b>Devine tes dépenses</b>${S.quiz?.length ? `<small>dernier score ${S.quiz[S.quiz.length - 1].s} · record ${Math.max(...S.quiz.map(x => x.s))}</small>` : ''}</span><svg class="i"><use href="#i-r"/></svg></button>`,
  )}${anaPane(
    'comparer',
    `<div class="card"><select id="cmpM" aria-label="Périodes comparées">${[
      ['month', 'Ce mois vs mêmes jours du précédent'],
      ['lastmonth', "Mois dernier vs celui d'avant"],
      ['30', '30 jours vs 30 précédents'],
      ['90', '90 jours vs 90 précédents'],
      ['365', '12 mois vs 12 précédents'],
    ]
      .map(o => `<option value="${o[0]}" ${cmpMode === o[0] ? 'selected' : ''}>${o[1]}</option>`)
      .join('')}</select>
   ${cmpHTML}
   </div>`,
  )}${anaPane(
    'habitudes',
    `${habitsCard()}
   <div class="g2c" style="margin-top:12px"><div class="card"><h3>Alimentation (30 jours${cov30 < 30 ? ', ' + cov30 + " j d'historique" : ''})</h3>
    <div class="kg">${[
      [
        'Repas maison',
        fd.cm ? fm(fd.cm) : '—',
        fd.manual ? 'saisi' : fd.cm ? 'estimé' : 'à saisir dans Réglages',
      ],
      [
        'Repas dehors / semaine',
        fd.pw.toFixed(1).replace('.', ','),
        `${fd.n} achats fast-food, resto, livraison`,
      ],
      ['Ticket moyen dehors', fm(fd.tk), ''],
      ['Surcoût estimé', fd.cm ? fm(fd.sur) : '—', ''],
    ]
      .map(
        k =>
          `<div class="k"><small>${k[0]}</small><b>${esc(k[1])}</b><small>${esc(k[2])}</small></div>`,
      )
      .join('')}</div>
    <div class="bars" style="margin-top:8px">${Object.entries(fd.by)
      .filter(([c]) => grp(c) === 'bouffe')
      .sort((a, b) => b[1] - a[1])
      .map(([c, x], i, arr) =>
        bar(
          CAT[c].n,
          x,
          arr[0][1],
          GROUPS.bouffe[1],
          esc(fm(x)),
          '',
          `data-go="${c}" role="button" tabindex="0"`,
        ),
      )
      .join('')}</div>
    <label class="f" for="sl">Simulation : <b id="slv"></b> repas dehors par semaine</label><input type="range" id="sl" min="0" max="${Math.max(7, Math.ceil(fd.pw))}" value="${Math.max(0, Math.floor(fd.pw) - 1)}"><p id="slOut" class="tn" style="font-weight:600"></p>
    </div>
   <div class="card" ${ns.length ? '' : 'hidden'}><h3>Sorties (90 jours)</h3>
    <div class="kg">${[
      ['Sorties', String(ns.length), ''],
      [
        'Coût moyen',
        fm(ns.length ? Math.round(ns.reduce((a, n) => a + n.tot, 0) / ns.length) : 0),
        '',
      ],
      [
        'Dont alcool estimé',
        fm(ns.reduce((a, n) => a + n.alc, 0)),
        `bar ${S.barPct} %, boîte ${S.boitePct} %`,
      ],
    ]
      .map(
        k =>
          `<div class="k"><small>${k[0]}</small><b>${esc(k[1])}</b><small>${esc(k[2])}</small></div>`,
      )
      .join('')}</div>
    ${ns.length ? `<div class="list ngl" role="list">${(nAll ? ns : ns.slice(0, 6)).map(nightHTML).join('')}</div>${ns.length > 6 && !nAll ? `<button class="ghost ngm" data-nall>Voir les ${ns.length - 6} autres</button>` : ''}` : '<p class="mut">Aucune.</p>'}</div></div>
   <div class="card" style="margin-top:12px" ${demo || TX.some(t => !t.noTime && !t.demo) ? '' : 'hidden'}><h3>Quand tu dépenses (30 jours)</h3><p class="sm mut">${noTime ? `${noTime} sans heure, non comptée${noTime > 1 ? 's' : ''}` : ''}</p>
    <div class="heat">${'<span></span>' + ['0h', '3h', '6h', '9h', '12h', '15h', '18h', '21h'].map(x => `<span>${x}</span>`).join('') + Hm.map((r, i) => `<span>${['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'][i]}</span>` + r.map(x => `<i title="${esc(fm(x))}" aria-label="${esc(fm(x))}" style="${x ? `background:color-mix(in srgb,var(--acc) ${Math.round(15 + (85 * x) / hm)}%,var(--surf2))` : ''}"></i>`).join('')).join('')}</div></div>`,
  )}${anaPane(
    'projection',
    `<div class="card"><h3>Si tu continues comme ça</h3>${cov90 < 30 ? '<p class="sm mut">Moins de 30 jours d\'historique</p>' : ''}${
      cov90 >= 30
        ? `<div class="bars">${Object.entries(a90.m)
            .sort((a, b) => b[1] - a[1])
            .map(([g, x], i, arr) =>
              bar(
                GROUPS[g][0],
                x,
                arr[0][1],
                GROUPS[g][1],
                esc(f0((x * 365) / cov90)),
                S.taux ? Math.round((x * 365) / cov90 / S.taux) + ' h de travail' : '',
              ),
            )
            .join(
              '',
            )}</div><p><b>${esc(f0((a90.tot * 365) / cov90))} par an</b>${S.taux ? ` <span class="sm mut">soit ${Math.round((a90.tot * 365) / cov90 / S.taux)} h à ${esc(fm(S.taux))}/h</span>` : ''}</p>`
        : ''
    }</div>`,
  )}`;
  {
    const ent = Object.entries(A.sp.m).sort((x, y) => y[1] - x[1]),
      tot = A.sp.tot || 1;
    let ang = -Math.PI / 2,
      arcs = '';
    const RO = 62,
      RI = 40,
      cx = 75,
      cy = 75;
    ent.forEach(([g, x]) => {
      const a1 = ang,
        a2 = ang + (2 * Math.PI * x) / tot - 0.0001;
      ang = a2 + 0.0001;
      const L = a2 - a1 > Math.PI ? 1 : 0,
        p = (rr, a) => [cx + rr * Math.cos(a), cy + rr * Math.sin(a)];
      const [x1, y1] = p(RO, a1),
        [x2, y2] = p(RO, a2),
        [x3, y3] = p(RI, a2),
        [x4, y4] = p(RI, a1);
      arcs += `<path d="M${x1} ${y1}A${RO} ${RO} 0 ${L} 1 ${x2} ${y2}L${x3} ${y3}A${RI} ${RI} 0 ${L} 0 ${x4} ${y4}Z" fill="${GROUPS[g][1]}" data-cmp="g:${g}" style="cursor:pointer"><title>${esc(GROUPS[g][0])} ${esc(fm(x))}</title></path>`;
    });
    v.querySelector('[data-pane="repartition"]').insertAdjacentHTML(
      'afterbegin',
      `<div class="card" style="margin-bottom:12px"><h2>Où part ton argent</h2><p class="sm mut">${esc(R.la)}</p><div class="donut"><svg viewBox="0 0 150 150" width="150" height="150" role="img" aria-label="Répartition des dépenses">${arcs || `<circle cx="75" cy="75" r="51" fill="none" stroke="var(--surf3)" stroke-width="22"/>`}<text pointer-events="none" x="75" y="72" text-anchor="middle" font-size="17" font-weight="800" fill="var(--ink)">${esc(f0(A.sp.tot))}</text><text pointer-events="none" x="75" y="90" text-anchor="middle" font-size="10.5" fill="var(--mut)">dépensés</text></svg>
     <div class="bars">${
       ent
         .slice(0, 6)
         .map(([g, x]) =>
           bar(
             GROUPS[g][0],
             x,
             ent[0][1],
             GROUPS[g][1],
             esc(f0(x)),
             pct(x, tot) + ' %',
             `data-cmp="g:${g}" role="button" tabindex="0"`,
           ),
         )
         .join('') || '<p class="mut">Aucune dépense.</p>'
     }</div></div></div>`,
    );
    if (sample && S.ia && !demo)
      v.querySelector('[data-pane="projection"]').insertAdjacentHTML(
        'beforeend',
        `<div class="card" style="margin-top:12px"><h3>Bilan écrit</h3><button class="soft" id="bilan"><svg class="i" style="vertical-align:-4px"><use href="#i-spark"/></svg> Écrire le bilan</button><div id="bilanOut"></div></div>`,
      );
    const bb = $('bilan');
    if (bb) bb.onclick = () => aiBilan(stats(0));
    bilPaint();
  }
  const sl = $('sl'),
    upd = () => {
      const tg = +sl.value;
      $('slv').textContent = tg;
      const g = Math.round((fd.pw - tg) * (fd.tk - fd.cm) * 52);
      $('slOut').textContent = fd.cm
        ? `${g >= 0 ? '≈ ' + f0(g) + ' de moins' : '≈ ' + f0(-g) + ' de plus'} par an`
        : '—';
    };
  sl.oninput = upd;
  upd();
  $('cmpM').onchange = e => {
    cmpMode = e.target.value;
    renderAna();
  };
}
$('v-analyse').addEventListener('click', e => {
  if (e.target.closest('[data-cproj]')) {
    if (homeOff === 0) kpiExplain('proj');
    return;
  }
  const hb = e.target.closest('[data-hab]');
  if (hb) {
    habitSheet(hb.dataset.hab);
    return;
  }
  const R = ranges(),
    to = dkey(addD(E.pYMD(R.A[1]), -1));
  const c = e.target.closest('[data-cmp]');
  if (c && c.dataset.cmp.startsWith('g:') && !c.closest('table')) {
    groupSheet(c.dataset.cmp.slice(2), R.A[0], R.A[1], to);
    return;
  }
  if (c) {
    showList({ cat: c.dataset.cmp, period: 'custom', from: R.A[0], to, type: 'out' });
    return;
  }
  const m = e.target.closest('[data-merch]');
  if (m) {
    showList({ q: m.dataset.merch, period: 'custom', from: R.A[0], to });
    return;
  }
  const g = e.target.closest('[data-go]');
  if (g) {
    showList({ cat: g.dataset.go, period: '30' });
    return;
  }
  const nn = e.target.closest('[data-nn]');
  if (nn) {
    S.notNight = S.notNight || {};
    const ids = JSON.parse(nn.dataset.nn).filter(id => !S.notNight[id]);
    ids.forEach(id => (S.notNight[id] = 1));
    save();
    renderAna();
    toast('Retirée des sorties', {
      label: 'Annuler',
      fn: () => {
        ids.forEach(id => delete S.notNight[id]);
        save();
        renderAna();
      },
    });
    return;
  }
  if (e.target.closest('[data-nall]')) {
    nAll = true;
    renderAna();
    return;
  }
  const rt = e.target.closest('.tx[data-id]');
  if (rt) openDetail(rt.dataset.id);
});
$('v-analyse').addEventListener('keydown', e => {
  const r = e.target.closest('.tx');
  if (r && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    r.click();
  }
});
