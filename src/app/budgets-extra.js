function groupSheet(g, from, to, toIncl) {
  const L = inR(from, to).filter(t => t.amt < 0),
    by = {};
  let tot = 0;
  L.forEach(t =>
    parts(t).forEach(p => {
      if (grp(p.c) !== g) return;
      by[p.c] = (by[p.c] || 0) - p.v;
      tot -= p.v;
    }),
  );
  const ent = Object.entries(by)
    .filter(x => x[1] > 0)
    .sort((a, b) => b[1] - a[1]);
  openSheet(
    `${HEAD(`${icon(g, 's')} ${esc(GROUPS[g][0])}`)}<div class="big tn" style="font-size:30px;font-weight:800;margin:2px 0 12px">${esc(fm(tot))}</div>
   <div class="bars">${ent.map(([c, x]) => bar(CAT[c]?.n || c, x, ent[0][1], GROUPS[g][1], esc(f0(x)), pct(x, tot) + ' %', `data-gsc="${esc(c)}" role="button" tabindex="0"`)).join('') || '<p class="mut">Aucune dépense.</p>'}</div>
   <button class="soft" id="gsAll" style="width:100%;margin-top:12px">Voir les opérations</button>`,
    'Groupe',
  );
  sh.querySelectorAll('[data-gsc]').forEach(
    b =>
      (b.onclick = () => {
        closeSheet(true);
        showList({ cat: b.dataset.gsc, period: 'custom', from, to: toIncl, type: 'out' });
      }),
  );
  $('gsAll').onclick = () => {
    closeSheet(true);
    showList({ cat: 'g:' + g, period: 'custom', from, to: toIncl, type: 'out' });
  };
}
const GCOL = [
  '#e4572e',
  '#2a9d8f',
  '#e9c46a',
  '#8e3b8a',
  '#3a6fd8',
  '#c7921a',
  '#5f8f3e',
  '#d1495b',
  '#00798c',
  '#7b5ea7',
];
function newCatSheet(cb, g0) {
  let g = g0 || 'divers',
    newG = false;
  const draw = () => {
    openSheet(
      `${HEAD('Nouvelle catégorie')}<label class="f" for="ncN">Nom</label><input id="ncN" maxlength="40" placeholder="Équitation, Chicha, Manga…" value="${esc(sh.querySelector('#ncN')?.value || '')}">
    <label class="f" style="margin-top:14px">Dans</label><div class="gpick">${Object.keys(GROUPS)
      .filter(x => x !== 'a_classer' && x !== 'transferts')
      .map(
        x =>
          `<button data-ng="${x}" aria-pressed="${!newG && x === g}">${icon(x, 's')}<span>${esc(GROUPS[x][0])}</span></button>`,
      )
      .join(
        '',
      )}<button data-ng="+" aria-pressed="${newG}"><span class="ic s" style="--c:var(--acc)"><svg><use href="#i-plus"/></svg></span><span>Nouveau groupe</span></button></div>
    ${newG ? `<label class="f" for="ngN" style="margin-top:10px">Nom du groupe</label><input id="ngN" maxlength="30" placeholder="Équitation, Moto…">` : ''}<div class="sfoot"><button class="pri" id="ncOk">Créer</button></div>`,
      'Catégorie',
    );
    sh.querySelectorAll('[data-ng]').forEach(
      b =>
        (b.onclick = () => {
          const v = sh.querySelector('#ncN').value;
          if (b.dataset.ng === '+') newG = true;
          else {
            newG = false;
            g = b.dataset.ng;
          }
          draw();
          sh.querySelector('#ncN').value = v;
        }),
    );
    $('ncOk').onclick = () => {
      const n = $('ncN').value.trim();
      if (!n) {
        toast('Donne un nom');
        return;
      }
      let gg = g;
      if (newG) {
        const gn = ($('ngN')?.value || '').trim();
        if (!gn) {
          toast('Nom du groupe');
          return;
        }
        gg = 'ug_' + Date.now().toString(36);
        (S.ugroups || (S.ugroups = [])).push({
          id: gg,
          n: gn.slice(0, 30),
          c: GCOL[S.ugroups.length % GCOL.length],
        });
      }
      if (CATS.some(c => c[1] === gg && E.normSearch(c[2]) === E.normSearch(n))) {
        toast('Existe déjà');
        return;
      }
      const id = 'u_' + Date.now().toString(36);
      (S.ucats || (S.ucats = [])).push({ id, g: gg, n: n.slice(0, 40) });
      rebuildCats();
      save();
      closeSheet(true);
      toast(n + ' créée');
      cb && cb(id);
    };
  };
  draw();
  setTimeout(() => kbFocus($('ncN')), 50);
}
function catsCard() {
  const n = c => TX.filter(t => t.cat === c || t.splits?.some(s => s.c === c)).length;
  return `<div class="card" style="margin-top:12px"><div class="row" style="flex-wrap:nowrap"><h2 class="sp">Catégories</h2><button class="soft" id="ncAdd"><svg class="i" style="vertical-align:-4px"><use href="#i-plus"/></svg> Ajouter</button></div>
  ${Object.keys(GROUPS)
    .filter(g => g !== 'a_classer')
    .map(g => {
      const cs = CATS.filter(c => c[1] === g);
      return `<details class="cgrp"><summary>${icon(g, 's')}<b class="sp">${esc(GROUPS[g][0])}</b><span class="mut sm">${cs.length}</span></summary>${cs.map(c => `<div class="rl"><span>${esc(c[2])}${c[3] ? ' <span class="pill">perso</span>' : ''}</span><span class="row" style="flex-wrap:nowrap;gap:4px"><span class="sm mut tn">${n(c[0])}</span>${c[3] ? `<button class="ib ghost" data-ucr="${c[0]}" aria-label="Renommer"><svg class="i"><use href="#i-edit"/></svg></button><button class="ib ghost" data-ucx="${c[0]}" aria-label="Supprimer"><svg class="i"><use href="#i-x"/></svg></button>` : ''}</span></div>`).join('')}${(S.ugroups || []).some(x => x.id === g) ? `<button class="ghost dan" data-ugx="${g}" style="margin-top:6px">Supprimer le groupe</button>` : ''}</details>`;
    })
    .join('')}</div>`;
}
function catsBind(v) {
  $('ncAdd').onclick = () => newCatSheet(() => renderSet());
  v.querySelectorAll('[data-ucr]').forEach(
    b =>
      (b.onclick = () => {
        const u = S.ucats.find(x => x.id === b.dataset.ucr);
        if (!u) return;
        openSheet(
          `${HEAD('Renommer')}<input id="ucN" value="${esc(u.n)}" maxlength="40"><div class="sfoot"><button data-close>Annuler</button><button class="pri" id="ucOk">Enregistrer</button></div>`,
          'Renommer',
        );
        $('ucOk').onclick = () => {
          const n = $('ucN').value.trim();
          if (!n) return;
          u.n = n;
          rebuildCats();
          save();
          closeSheet(true);
          render();
        };
      }),
  );
  const drop = ids => {
    TX.forEach(t => {
      if (ids.includes(t.cat)) {
        t.cat = 'a_classer';
        delete t.userCat;
        classify(t);
      }
      if (t.splits)
        t.splits.forEach(s => {
          if (ids.includes(s.c)) s.c = 'divers';
        });
    });
    for (const M of [S.mem, S.memN || {}, S.memP || {}])
      for (const k in M) if (ids.includes(M[k])) delete M[k];
    S.rules = (S.rules || []).filter(r => !ids.includes(r.c));
  };
  v.querySelectorAll('[data-ucx]').forEach(
    b =>
      (b.onclick = () => {
        const u = S.ucats.find(x => x.id === b.dataset.ucx);
        if (!u) return;
        confirmBox(
          `Supprimer « ${u.n} » ?`,
          `<p>Ses opérations repassent dans À trier.</p>`,
          'Supprimer',
          () => {
            drop([u.id]);
            S.ucats = S.ucats.filter(x => x !== u);
            rebuildCats();
            save();
            render();
          },
          true,
        );
      }),
  );
  v.querySelectorAll('[data-ugx]').forEach(
    b =>
      (b.onclick = () => {
        const g = b.dataset.ugx,
          G = S.ugroups.find(x => x.id === g);
        if (!G) return;
        confirmBox(
          `Supprimer « ${G.n} » ?`,
          `<p>Ses catégories et leurs opérations repassent dans À trier.</p>`,
          'Supprimer',
          () => {
            const ids = S.ucats.filter(c => c.g === g).map(c => c.id);
            drop(ids);
            S.ucats = S.ucats.filter(c => c.g !== g);
            S.ugroups = S.ugroups.filter(x => x !== G);
            rebuildCats();
            save();
            render();
          },
          true,
        );
      }),
  );
}

// On me doit : ce que tes potes te doivent, réglé tout seul quand leur virement est lié
function owedList() {
  return TX.filter(t => t.owed && !t.demo).map(t => {
    const got = refundShare(t),
      left = Math.max(0, t.owed.amt - got);
    return { t, who: t.owed.who, amt: t.owed.amt, left, done: !!t.owed.done || left === 0 };
  });
}
function owedSheet(id) {
  const t = BYID.get(id);
  if (!t) return;
  const o = t.owed || {};
  openSheet(
    `${HEAD('On me doit')}<div class="kv"><div><span>${esc(disp(t))}</span><span class="tn">${esc(fm(-t.amt))}</span></div></div>
   <label class="f" for="owW" style="margin-top:12px">Qui</label><input id="owW" maxlength="30" value="${esc(o.who || '')}" placeholder="Lucas, Emma…">
   <label class="f" for="owA" style="margin-top:12px">Combien (€)</label><div class="row" style="flex-wrap:nowrap"><input id="owA" inputmode="decimal" value="${o.amt ? esc(eur2(o.amt)) : ''}" placeholder="${esc(eur2(Math.round(-t.amt / 2)))}" data-def="${esc(eur2(Math.round(-t.amt / 2)))}"><button class="soft" data-owp="2">Moitié</button><button class="soft" data-owp="1">Tout</button></div>
   <div class="sfoot">${t.owed ? '<button class="dan" id="owX">Retirer</button>' : ''}<button class="pri" id="owOk">Enregistrer</button></div>`,
    'On me doit',
  );
  sh.querySelectorAll('[data-owp]').forEach(
    b =>
      (b.onclick = () => {
        $('owA').value = String(Math.round(-t.amt / +b.dataset.owp) / 100).replace('.', ',');
      }),
  );
  $('owOk').onclick = () => {
    const w = $('owW').value.trim(),
      a = cents(fval('owA'));
    if (!w || !a || a <= 0) {
      toast('Qui et combien');
      return;
    }
    t.owed = { who: w.slice(0, 30), amt: Math.min(Math.abs(a), -t.amt), at: dkey(new Date()) };
    t.edited = Date.now();
    autoLink();
    save();
    closeSheet(true);
    render();
    renderDetail?.();
  };
  $('owX')?.addEventListener('click', () => {
    delete t.owed;
    save();
    closeSheet(true);
    render();
    renderDetail?.();
  });
}
function owedAll() {
  const L = owedList().filter(o => !o.done);
  openSheet(
    `${HEAD('On te doit')}${L.map(o => `<div class="ri"><div class="row" style="flex-wrap:nowrap"><b class="sp">${esc(o.who)}</b><b class="tn">${esc(fm(o.left))}</b></div><div class="sm mut">${esc(disp(o.t))} · ${esc(dShort(o.t.d))}${o.left < o.amt ? ' · ' + esc(fm(o.amt - o.left)) + ' déjà remboursés' : ''}</div><div class="row" style="margin-top:6px"><button class="ghost" data-owd="${esc(o.t.id)}">Réglé</button><button class="ghost" data-open="${esc(o.t.id)}">Voir</button></div></div>`).join('') || '<p class="mut">Personne ne te doit rien.</p>'}`,
    'On te doit',
  );
  sh.querySelectorAll('[data-owd]').forEach(
    b =>
      (b.onclick = () => {
        const t = BYID.get(b.dataset.owd);
        if (t?.owed) {
          t.owed.done = true;
          save();
          render();
          owedAll();
          toast('Réglé', {
            label: 'Annuler',
            fn: () => {
              delete t.owed.done;
              save();
              render();
            },
          });
        }
      }),
  );
  sh.querySelectorAll('[data-open]').forEach(
    b =>
      (b.onclick = () => {
        closeSheet(true);
        if (view !== 'accueil' && view !== 'operations') location.hash = '#operations';
        setTimeout(() => openDetail(b.dataset.open), 60);
      }),
  );
}

// Mis de côté : virements vers tes comptes d'épargne sur la période
function savedIn(s) {
  let out = 0,
    back = 0;
  s.cur.forEach(t => {
    if (!['transfert', 'epargne', 'crypto'].includes(t.cat)) return;
    if (t.amt < 0) out -= t.amt;
    else back += t.amt;
  });
  return { out, back, net: out - back };
}

function noSpend() {
  const days = new Set();
  let last = '';
  TX.forEach(t => {
    if (t.demo) return;
    const d = E.effDate(t);
    if (d > last) last = d;
    if (t.amt < 0 && !isTr(t.cat) && grp(t.cat) !== 'abo') days.add(d);
  });
  if (!last) return null;
  const today = dkey(new Date()),
    end = last < today ? last : today;
  let streak = 0,
    best = 0,
    run = 0,
    month = 0;
  const p = period(0);
  for (let d = E.pYMD(p.as); dkey(d) <= end; d = addD(d, 1)) {
    const k = dkey(d);
    if (days.has(k)) run = 0;
    else {
      run++;
      month++;
      best = Math.max(best, run);
    }
  }
  for (let d = E.pYMD(end); ; d = addD(d, -1)) {
    if (days.has(dkey(d)) || streak > 365) break;
    streak++;
  }
  return { streak, best, month, end };
}

// Enveloppes dépassées ou qui filent plus vite que le mois ; les charges tombent d'un coup, elles
// n'alertent pas
function budAlerts(s) {
  const out = [],
    done = s.live && !s.roll ? s.elapsed / Math.max(1, Math.round((s.b - s.a) / DAY)) : 1;
  for (const g of expG()) {
    const b = envOf(g);
    if (!b || isFixed(g)) continue;
    const v = s.sp.m[g] || 0,
      r = v / b;
    if (r > 1 || (r > done + 0.15 && r >= 0.4)) out.push({ g, v, b, r });
  }
  return out.sort((a, b) => b.r - a.r);
}

// Budget auto : épargne voulue → budget → enveloppes, recalculé à chaque période
const NEEDS = [
    'bouffe',
    'logement',
    'transport',
    'sante',
    'abo',
    'banque',
    'admin',
    'ecole',
    'famille',
    'travail',
    'maison',
  ],
  FIXEDG = ['abo', 'logement', 'banque', 'admin'];
const expG = () =>
  Object.keys(GROUPS).filter(g => !['revenus', 'transferts', 'a_classer'].includes(g));
const r5 = x => Math.max(0, Math.ceil(x / 500) * 500);
function goalsNeed() {
  const n = new Date();
  return S.goals.reduce((a, g) => {
    const d = E.pYMD(g.d),
      m = Math.max(1, (d.getFullYear() - n.getFullYear()) * 12 + d.getMonth() - n.getMonth());
    return a + Math.max(0, Math.ceil((g.t - g.s) / m));
  }, 0);
}
function saveAmt(rev) {
  const A = S.autoBud;
  if (!A?.on) return S.epargne;
  const v = +A.v || 0;
  if (A.style === '503020') return Math.round(rev * 0.2);
  return A.t === 'eur'
    ? Math.round(v)
    : A.t === 'goals'
      ? goalsNeed()
      : Math.round((rev * v) / 100);
}
function budTotal(rev) {
  if (S.autoBud?.on) return Math.max(0, rev - saveAmt(rev));
  return S.budget != null ? S.budget : rev - S.epargne;
}
const epEff = () => (S.autoBud?.on ? saveAmt(stats(0).rev) : S.epargne);
// Charges : catégories où l'essentiel de l'argent part dans des paiements qui reviennent (loyer,
// abonnements, mais aussi pass de transport ou salle de sport selon la personne)
function fixedOf(s, ma) {
  const sb = subs().filter(x => !x.stop && x.status !== 'ignoré' && x.status !== 'potentiel'),
    ids = new Set(sb.flatMap(x => x.ids || [])),
    ops = s.cur.concat(ma.P.filter(x => x.use).flatMap(x => inR(x.p.as, x.p.bs))),
    tot = spendBy(ops).m,
    rec = spendBy(ops.filter(t => ids.has(t.id))).m,
    out = {};
  expG().forEach(g => {
    const mon = sb.reduce((x, y) => x + (grp(y.cat) === g ? y.mon : 0), 0);
    if (!(FIXEDG.includes(g) || (tot[g] && (rec[g] || 0) >= tot[g] * 0.6))) return;
    const up = s.upL.reduce((x, o) => x + (grp(o.s.cat) === g ? o.s.amt : 0), 0),
      x = { avg: ma.m[g] || 0, subs: mon, now: (s.sp.m[g] || 0) + up, up };
    if (x.avg || x.subs || x.now) out[g] = x;
  });
  return out;
}
const isFixed = g => (S.autoBud?.on ? budAuto().why[g]?.how === 'fix' : FIXEDG.includes(g));
let _ba = null;
// Gardé le temps d'un affichage : une opération corrigée doit se voir au suivant
function budAuto() {
  if (_ba) return _ba;
  const A = S.autoBud || {},
    s = stats(0),
    rev = s.rev,
    save = saveAmt(rev),
    total = Math.max(0, rev - save),
    ma = monthlyAvg(),
    avg = { ...ma.m },
    L = S.budLock || {},
    env = {},
    why = {},
    G = expG(),
    free = G.filter(g => L[g] == null),
    lock = f => G.reduce((x, g) => x + (L[g] != null && f(g) ? L[g] : 0), 0);
  G.forEach(g => {
    if (L[g] == null) return;
    env[g] = L[g];
    why[g] = { how: 'lock' };
  });
  // À l'aise : la moyenne arrondie aux 5 € du dessus. Trop juste : réduit pareil partout, à l'euro
  // du dessous, pour que la somme ne dépasse jamais le montant à partager.
  const share = (list, amt, how, fill) => {
    const w = list.reduce((x, g) => x + (avg[g] || 0), 0);
    if (!w) return;
    const soft = !fill && list.reduce((x, g) => x + r5(avg[g] || 0), 0) <= amt,
      k = fill ? amt / w : Math.min(1, amt / w);
    list.forEach(g => {
      if (!avg[g]) return;
      env[g] = soft ? r5(avg[g]) : Math.floor((avg[g] * k) / 100) * 100;
      why[g] = { how, avg: avg[g], k: soft ? 1 : k, pot: amt };
    });
  };
  const fixed = fixedOf(s, ma);
  if (A.style === '503020') {
    const need = g => NEEDS.includes(g);
    share(free.filter(need), Math.max(0, rev * 0.5 - lock(need)), 'need', true);
    share(
      free.filter(g => !need(g)),
      Math.max(0, rev * 0.3 - lock(g => !need(g))),
      'want',
      true,
    );
  } else {
    const fx = free.filter(g => fixed[g]);
    fx.forEach(g => {
      const x = fixed[g];
      env[g] = Math.ceil(Math.max(x.avg, x.subs, x.now) / 100) * 100;
      why[g] = { how: 'fix', ...x, k: 1 };
    });
    // Seules les catégories qui pèsent chez cette personne ont une enveloppe : les plus grosses,
    // jusqu'à couvrir 85 % de ses dépenses courantes. Le reste est libre.
    const vr = free.filter(g => !fixed[g] && avg[g]).sort((a, b) => avg[b] - avg[a]),
      all = vr.reduce((x, g) => x + avg[g], 0),
      left = Math.max(0, total - lock(() => true) - fx.reduce((x, g) => x + env[g], 0));
    let cum = 0;
    const own = vr.filter(g => {
      const keep = cum < all * 0.85 && avg[g] >= all * 0.08;
      cum += avg[g];
      return keep;
    });
    const sum = own.reduce((x, g) => x + avg[g], 0);
    share(own, all ? Math.floor((left * sum) / all) : 0, 'var');
  }
  for (const g in env) if (!env[g] && L[g] == null) delete env[g];
  _ba = {
    s,
    rev,
    save,
    total,
    env,
    why,
    ma,
    fixed,
    sum: Object.values(env).reduce((a, b) => a + b, 0),
    hist: ma.n > 0,
  };
  const r = _ba;
  Promise.resolve().then(() => {
    if (_ba === r) _ba = null;
  });
  return r;
}
const envOf = g => (S.autoBud?.on ? budAuto().env[g] || 0 : S.bud[g] || 0);
// Tout le budget réparti : charges, enveloppes, et le reste « libre » où tombent les petites
// catégories et les dépassements. La somme des restes vaut toujours « Il te reste ».
function budPlan() {
  const s = stats(0),
    upOf = g => s.upL.reduce((x, o) => x + (grp(o.s.cat) === g ? o.s.amt : 0), 0),
    row = g => {
      const b = envOf(g),
        x = s.sp.m[g] || 0,
        up = upOf(g);
      return { g, b, x, up, left: Math.max(0, b - x - up), over: Math.max(0, x + up - b) };
    },
    rows = expG().filter(envOf).map(row),
    fix = rows.filter(r => isFixed(r.g)).sort((a, b) => b.b - a.b),
    env = rows.filter(r => !isFixed(r.g)).sort((a, b) => b.b - a.b),
    small = [...expG(), 'a_classer']
      .filter(g => !envOf(g) && (s.sp.m[g] || upOf(g)))
      .map(row)
      .sort((a, b) => b.over - a.over),
    sum = l => l.reduce((x, r) => x + r.b, 0),
    free = s.dispo - sum(rows),
    left = s.rav - rows.reduce((x, r) => x + r.left, 0);
  return { s, fix, env, small, over: rows.filter(r => r.over), free, left, sum: sum(rows) };
}
function autoCard() {
  const A = S.autoBud || {},
    on = !!A.on,
    sv = A.t || 'pct',
    st = A.style || 'habits';
  const chip = (k, v, lab, cur) =>
    `<button data-ab="${k}|${v}" aria-pressed="${cur}">${lab}</button>`;
  return `<div class="card abox" style="margin-top:12px"><div class="row" style="flex-wrap:nowrap"><h2 class="sp">Budget auto</h2><label class="sw"><input type="checkbox" id="abOn" ${on ? 'checked' : ''}><i></i><span class="sr">Budget auto</span></label></div>
   ${
     on
       ? `<div class="pg">Mettre de côté</div><div class="chs2">${
           st === '503020'
             ? chip('t', 'pct', '20 %', true)
             : [
                 [10, '10 %'],
                 [20, '20 %'],
                 [30, '30 %'],
               ]
                 .map(([x, l]) => chip('p', x, l, sv === 'pct' && +A.v === x))
                 .join('') +
               chip('t', 'eur', 'Montant', sv === 'eur') +
               (S.goals.length ? chip('t', 'goals', 'Mes objectifs', sv === 'goals') : '')
         }</div>
   ${sv === 'eur' && st !== '503020' ? `<div class="row" style="flex-wrap:nowrap;margin-top:8px"><input id="abV" inputmode="decimal" value="${esc(String((+A.v || 0) / 100).replace('.', ','))}" aria-label="Montant à mettre de côté (€)"><span class="mut">€ / mois</span></div>` : ''}
   <div class="pg">Répartir</div><div class="chs2">${chip('s', 'habits', 'Selon mes habitudes', st === 'habits')}${chip('s', '503020', '50 / 30 / 20', st === '503020')}</div>`
       : ''
   }</div>`;
}
function autoBind(v) {
  const re = () => {
    _ba = null;
    save();
    render();
  };
  $('abOn').onchange = e => {
    const old = JSON.stringify(S.autoBud || null);
    S.autoBud = { ...(S.autoBud || { t: 'pct', v: 20, style: 'habits' }), on: e.target.checked };
    re();
    toast(e.target.checked ? 'Budget auto activé' : 'Budget auto coupé', {
      label: 'Annuler',
      fn: () => {
        S.autoBud = JSON.parse(old);
        re();
      },
    });
  };
  v.querySelectorAll('[data-ab]').forEach(
    b =>
      (b.onclick = () => {
        const [k, x] = b.dataset.ab.split('|'),
          A = S.autoBud;
        if (k === 'p') {
          A.t = 'pct';
          A.v = +x;
        } else if (k === 't') {
          A.t = x;
          if (x === 'eur') A.v = Math.round((stats(0).rev * 0.15) / 500) * 500;
        } else if (k === 's') A.style = x;
        re();
      }),
  );
  $('abV')?.addEventListener('change', e => {
    const c = cents(e.target.value || '');
    if (c == null) {
      toast('Montant invalide');
      return;
    }
    S.autoBud.v = Math.abs(c);
    re();
  });
}
