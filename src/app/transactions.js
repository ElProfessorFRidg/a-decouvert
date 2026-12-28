const F = {
  q: '',
  type: 'all',
  period: 'all',
  from: '',
  to: '',
  acct: '',
  cat: '',
  min: '',
  max: '',
  src: '',
  imp: '',
  m: '',
  status: '',
  sort: 'dd',
};
const F0 = () => ({
  q: '',
  type: 'all',
  period: 'all',
  from: '',
  to: '',
  acct: '',
  cat: '',
  min: '',
  max: '',
  src: '',
  imp: '',
  m: '',
  status: '',
  sort: 'dd',
});
let FL = [],
  shown = 0,
  selMode = false,
  sel = new Set(),
  hayCache = new Map();
const hay = t => {
  const k = t.cat + '|' + sameName(t) + merName(t) + '|' + (t.note || '');
  let h = hayCache.get(t.id);
  if (h && h.k === k) return h.v;
  const v = E.normSearch(
    [
      disp(t),
      dispOwn(t),
      t.lbl,
      t.sug,
      CAT[t.cat].n,
      GROUPS[grp(t.cat)][0],
      t.note,
      t.bc,
      acctName(t.acct),
      t.src,
      t.d.slice(0, 10),
    ].join(' '),
  );
  hayCache.set(t.id, { k, v });
  return v;
};
function periodRange(p) {
  const n = new Date(),
    t = dkey(n);
  if (p === 'month') {
    const x = period();
    return [x.as, x.bs];
  }
  if (p === 'prev') {
    const x = period(-1);
    return [x.as, x.bs];
  }
  if (p === '30') return [dkey(addD(n, -29)), t + 'T99'];
  if (p === '90') return [dkey(addD(n, -89)), t + 'T99'];
  if (p === 'year') return [n.getFullYear() + '-01-01', t + 'T99'];
  if (p === 'custom') return [F.from || '0000', F.to ? F.to + 'T99' : '9999'];
  return null;
}
function prDisp(p) {
  const r = periodRange(p),
    day = x => String(x).slice(0, 10);
  if (r) {
    const end = /T99$/.test(r[1]) ? day(r[1]) : dkey(addD(E.pYMD(day(r[1])), -1));
    return [day(r[0]), end];
  }
  const ds = TX.filter(t => !t.demo || demo)
    .map(t => t.d.slice(0, 10))
    .sort();
  return ds.length ? [ds[0], ds[ds.length - 1]] : [dkey(new Date()), dkey(new Date())];
}
function filtered() {
  const fq = E.searchFn(F.q),
    pr = periodRange(F.period),
    mn = F.min !== '' ? cents(F.min) : null,
    mx = F.max !== '' ? cents(F.max) : null,
    last = lastImpId();
  const subIds = F.status === 'sub' ? new Set(subs().flatMap(s => s.ids)) : null;
  const l = TX.filter(t => {
    if (pr && (t.d < pr[0] || t.d >= pr[1])) return false;
    switch (F.type) {
      case 'out':
        if (!(t.amt < 0 && !isTr(t.cat))) return false;
        break;
      case 'in':
        if (!(t.amt > 0 && !isTr(t.cat))) return false;
        break;
      case 'tr':
        if (!isTr(t.cat) || t.cat === 'retrait') return false;
        break;
      case 'cash':
        if (t.cat !== 'retrait') return false;
        break;
      case 'refund':
        if (!isRefIn(t)) return false;
        break;
    }
    if (F.acct && (t.acct || '?') !== F.acct) return false;
    if (F.cat) {
      // Une question peut viser plusieurs catégories : « alcool » en a trois
      if (F.cat.includes(',')) {
        const C = F.cat.split(',');
        if (!parts(t).some(p => C.includes(p.c) || C.includes('g:' + grp(p.c)))) return false;
      } else if (F.cat.startsWith('g:')) {
        if (!parts(t).some(p => grp(p.c) === F.cat.slice(2))) return false;
      } else if (!parts(t).some(p => p.c === F.cat)) return false;
    }
    if (mn != null && Math.abs(t.amt) < Math.abs(mn)) return false;
    if (mx != null && Math.abs(t.amt) > Math.abs(mx)) return false;
    if (F.src && t.src !== F.src) return false;
    if (F.imp && !(t.prov || []).some(p => p.imp === F.imp)) return false;
    if (F.m && mkey(t) !== F.m) return false;
    if (F.status === 'check' && !toCheck(t)) return false;
    if (F.status === 'exc' && t.exc !== true) return false;
    if (F.status === 'new' && !(last && t.createdBy === last)) return false;
    if (F.status === 'sub' && !subIds.has(t.id)) return false;
    if (F.status === 'edited' && !t.edited) return false;
    if (fq && !fq(t, hay(t))) return false;
    return true;
  });
  const s = F.sort;
  l.sort(
    s === 'da'
      ? (a, b) => a.d.localeCompare(b.d) || a.id.localeCompare(b.id)
      : s === 'ad'
        ? (a, b) => Math.abs(b.amt) - Math.abs(a.amt)
        : s === 'aa'
          ? (a, b) => Math.abs(a.amt) - Math.abs(b.amt)
          : s === 'm'
            ? (a, b) => disp(a).localeCompare(disp(b), 'fr')
            : (a, b) => b.d.localeCompare(a.d) || b.id.localeCompare(a.id),
  );
  return l;
}
const activeF = () =>
  ['type', 'period', 'acct', 'cat', 'min', 'max', 'src', 'imp', 'm', 'status'].filter(
    k => F[k] && F[k] !== 'all',
  ).length;
// Un achat et ce qui le rembourse (un ou plusieurs achats, un ou plusieurs remboursements) =
// une seule ligne, dépliable
function refGroups(L) {
  const inL = new Set(L.map(t => t.id)),
    seen = new Set(),
    out = [];
  const comp = t => {
    const st = [t],
      ids = new Set();
    while (st.length) {
      const x = st.pop();
      if (!x || ids.has(x.id)) continue;
      ids.add(x.id);
      (x.covers || []).forEach(i => st.push(BYID.get(i)));
      (x.refundedBy || []).forEach(i => st.push(BYID.get(i)));
    }
    return [...ids].map(i => BYID.get(i)).filter(Boolean);
  };
  for (const t of L) {
    if (seen.has(t.id)) continue;
    seen.add(t.id);
    if (!(t.covers?.length || t.refundedBy?.length)) {
      out.push(t);
      continue;
    }
    const m = comp(t);
    if (
      m.length < 2 ||
      m.length > 12 ||
      !m.every(x => inL.has(x.id)) ||
      !m.some(x => x.amt < 0) ||
      !m.some(x => x.amt > 0)
    ) {
      out.push(t);
      continue;
    }
    m.forEach(x => seen.add(x.id));
    const P = m.filter(x => x.amt < 0).sort((a, b) => a.d.localeCompare(b.d)),
      Rf = m.filter(x => x.amt > 0).sort((a, b) => a.d.localeCompare(b.d));
    out.push({
      id: 'g:' + t.id,
      d: t.d,
      amt: m.reduce((x, y) => x + y.amt, 0),
      cat: P[0].cat,
      _g: { P, R: Rf, gross: P.reduce((x, y) => x + y.amt, 0) },
    });
  }
  return out;
}
function grpHTML(g, lastImp) {
  const { P, R, gross } = g._g,
    names = [...new Set(P.map(disp))],
    net = g.amt,
    full = net >= -0.5,
    open = gOpen.has(g.id),
    lastR = R[R.length - 1];
  const title =
    names.length === 1
      ? names[0] + (P.length > 1 ? ' · ' + P.length + ' achats' : '')
      : names[0] + ' +' + (names.length - 1);
  const s2 = [
    `<span class="pos">${full ? 'remboursé' + (P.length > 1 ? 's' : 'e') : 'remboursé en partie'}</span>`,
    esc(CAT[g.cat]?.n || ''),
    esc(dShort(lastR.d)),
  ]
    .filter(Boolean)
    .join(' · ');
  const mem = [...P, ...R].sort((a, b) => a.d.localeCompare(b.d));
  return `<div class="txg${open ? ' open' : ''}" role="listitem"><div class="tx gh" data-gid="${esc(g.id)}" tabindex="0" aria-expanded="${open}" aria-label="${esc(title)}, ${esc(fms(net))}">${mono(g)}<div><div class="s1">${esc(title)}</div><div class="s2">${s2}</div></div><div class="a ${net > 0 ? 'p' : ''}">${esc(fms(net))}<small class="gx">${esc(fms(gross))}</small></div><svg class="i gch" aria-hidden="true"><use href="#i-r"/></svg></div><div class="gsub"><div>${mem.map(t => rowHTML(t, lastImp)).join('')}</div></div></div>`;
}
let gOpen = new Set(),
  DL = [],
  DLpos = new Map();
// « nouvelle » = arrivée par un import de moins de 48 h ET datée de moins de 48 h : un vieil
// achat importé aujourd'hui n'est pas nouveau
function isFresh(t) {
  const f = freshImpId();
  if (!f || t.createdBy !== f) return false;
  return E.effDate(t) >= dkey(addD(Date.now(), -2));
}
function rowHTML(t, lastImp) {
  if (t._g) return grpHTML(t, lastImp);
  const c = CAT[t.cat],
    chk = toCheck(t) && !t.userCat,
    my = t.amt < 0 ? parts(t).reduce((s, p) => s + p.v, 0) : t.amt,
    time = t.noTime ? '' : t.d.slice(11, 16);
  const rb = t.covers?.length ? BYID.get(t.covers[0]) : null;
  const fresh = isFresh(t);
  const s2 = [
    chk ? '<span class="wv">À trier</span>' : '',
    esc(
      chk && t.cat === 'a_classer'
        ? t.sugCat
          ? 'idée : ' + CAT[t.sugCat].n
          : 'sans catégorie'
        : c.n,
    ),
    esc(whereOf(t)),
    t.refundedBy?.length ? '<span class="pos">remboursée</span>' : '',
    rb
      ? '<span class="pos">rembourse ' +
        esc(disp(rb)) +
        (t.covers.length > 1 ? ' +' + (t.covers.length - 1) : '') +
        '</span>'
      : '',
    time,
    t.note ? 'note' : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return `<div class="tx${bill() ? billW(my) : ''}" role="listitem" data-id="${esc(t.id)}" tabindex="0" aria-current="${detId === t.id}"><input type="checkbox" class="ck" ${sel.has(t.id) ? 'checked' : ''} aria-label="Sélectionner ${esc(disp(t))}" tabindex="-1">${mono(t)}<div><div class="s1">${esc(disp(t))}${fresh ? '<span class="ndot" role="img" aria-label="Nouvelle"></span>' : ''}</div><div class="s2">${s2}</div></div><div class="a ${t.amt > 0 ? 'p' : ''}"><span class="sr">${t.amt > 0 ? 'Entrée' : 'Sortie'} </span>${esc(fms(t.amt))}${my !== t.amt ? (t.part == null && t.refundedBy?.length ? `<small class="pos">${my === 0 ? 'remboursée' : '+' + esc(fm(refundShare(t))) + ' remboursé'}</small>` : `<small>ma part ${esc(fm(Math.abs(my)))}</small>`) : ''}</div></div>`;
}
let listSig = '';
function renderTx(keep) {
  const box = $('list');
  let was = 0;
  if (!keep && !RM()) {
    box.classList.remove('lin');
    void box.offsetWidth;
    box.classList.add('lin');
    clearTimeout(box._lt);
    box._lt = setTimeout(() => box.classList.remove('lin'), 900);
  }
  if (!keep) {
    FL = filtered();
    DL = (F.sort === 'dd' || F.sort === 'da') && !selMode ? refGroups(FL) : FL;
    DLpos = new Map();
    DL.forEach((x, i) => {
      (x._g ? [...x._g.P, ...x._g.R] : [x]).forEach(t => DLpos.set(t.id, i));
    });
    // Même liste : elle garde sa longueur, donc ta place.
    const sig = JSON.stringify(F);
    was = sig === listSig ? shown : 0;
    listSig = sig;
    shown = 0;
    box.innerHTML = '';
  }
  const nChk = TX.filter(t => toCheck(t) && !t.userCat).length;
  const quick = [
    ['all', 'Tout', () => !activeF() && !F.q],
    ['out', 'Dépenses', () => F.type === 'out'],
    ['in', 'Entrées', () => F.type === 'in'],
    [
      'month',
      S.pmode === 'glissant'
        ? 'Mois glissant'
        : (S.startDay || 1) === 1
          ? 'Ce mois'
          : 'Cette période',
      () => F.period === 'month',
    ],
    ['check', `À trier${nChk ? ' ' + nChk : ''}`, () => F.status === 'check'],
    ['lastimp', 'Dernier import', () => F.status === 'new'],
  ];
  const one = F.m && TX.find(t => mkey(t) === F.m);
  $('chips').innerHTML =
    (one
      ? `<button class="x" data-q="m" aria-label="${esc(disp(one))}, retirer">${esc(disp(one))} ×</button>`
      : '') +
    quick
      .map(q => `<button data-q="${q[0]}" aria-pressed="${q[2]()}">${esc(q[1])}</button>`)
      .join('') +
    (activeF() || F.q ? `<button class="x" data-q="reset">Effacer les filtres</button>` : '');
  const fc = $('fCount');
  fc.hidden = !activeF();
  fc.textContent = activeF();
  $('list').classList.toggle('dense', S.density === 'compact');
  $('txsec').classList.toggle('sel', selMode);
  $('txsec').classList.toggle('none', !TX.length);
  if (!keep) {
    let inn = 0,
      out = 0,
      lo = '',
      hi = '';
    FL.forEach(t => {
      const d = t.d.slice(0, 10);
      if (!lo || d < lo) lo = d;
      if (d > hi) hi = d;
      if (isTr(t.cat)) return;
      if (t.amt > 0) inn += t.amt;
      else out -= t.amt;
    });
    const yr = d =>
      E.pYMD(d).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'short',
        year:
          lo.slice(0, 4) !== hi.slice(0, 4) || lo.slice(0, 4) !== String(new Date().getFullYear())
            ? 'numeric'
            : undefined,
      });
    $('tot').innerHTML =
      `<span><b>${FL.length}</b> opération${FL.length > 1 ? 's' : ''}${lo ? `<span class="dts">${esc(lo === hi ? yr(lo) : yr(lo) + ' → ' + yr(hi))}</span>` : ''}</span>${inn ? `<span class="pos">+${esc(fm(inn))}</span>` : ''}${out ? `<span>−${esc(fm(out))}</span>` : ''}${inn && out && (activeF() || F.q) ? `<span>net <b class="tn">${esc(fms(inn - out))}</b></span>` : ''}`;
  }
  if (!FL.length) {
    box.innerHTML = `<div class="empty">${TX.length ? 'Rien ne correspond.<div style="margin-top:12px"><button class="soft" data-q="reset">Effacer les filtres</button></div>' : "Aucune opération pour l'instant."}${TX.length ? '' : '<div style="margin-top:14px"><button class="pri" data-act="import">Importer un relevé</button></div>'}</div>`;
    renderBulk();
    return;
  }
  do more();
  while (shown < Math.min(was, DL.length));
}
function more() {
  const box = $('list'),
    N = Math.min(DL.length, shown + (shown ? 300 : 80));
  if (shown >= N) return;
  const byDay = F.sort === 'dd' || F.sort === 'da',
    lastImp = freshImpId();
  let lastG = box.lastElementChild?.classList.contains('dgrp') ? box.lastElementChild : null,
    i = shown;
  while (i < N) {
    const kOf = x => (byDay ? x.d.slice(0, 10) : 'all'),
      k = kOf(DL[i]),
      start = i;
    let rows = '';
    while (i < N && kOf(DL[i]) === k) {
      rows += rowHTML(DL[i], lastImp);
      i++;
    }
    if (lastG && lastG.dataset.day === k) lastG.insertAdjacentHTML('beforeend', rows);
    else {
      if (byDay) {
        let net = 0,
          j = start;
        while (j < DL.length && DL[j].d.slice(0, 10) === k) {
          if (!isTr(DL[j].cat)) net += DL[j].amt;
          j++;
        }
        box.insertAdjacentHTML(
          'beforeend',
          `<div class="dh"><span>${esc(cap(dLong(k)))}</span><span class="tn" title="Total du jour hors transferts">${esc(fms(net))}</span></div>`,
        );
      }
      box.insertAdjacentHTML('beforeend', `<div class="dgrp" data-day="${k}">${rows}</div>`);
      lastG = box.lastElementChild;
    }
  }
  shown = N;
  renderBulk();
}
const moreObs = new IntersectionObserver(
  es => {
    if (es.some(e => e.isIntersecting) && $('more').offsetParent && shown < DL.length) more();
  },
  { rootMargin: '800px' },
);
moreObs.observe($('more'));
let qT = null;
$('q').addEventListener('input', e => {
  clearTimeout(qT);
  qT = setTimeout(() => {
    F.q = e.target.value;
    renderTx();
  }, 120);
});
function resetF() {
  Object.assign(F, F0());
  $('q').value = '';
}
$('chips').onclick = e => {
  const b = e.target.closest('[data-q]');
  if (!b) return;
  const q = b.dataset.q;
  if (q === 'reset' || q === 'all') resetF();
  else if (q === 'm') F.m = '';
  else if (q === 'check') F.status = F.status === 'check' ? '' : 'check';
  else if (q === 'out' || q === 'in') F.type = F.type === q ? 'all' : q;
  else if (q === 'month') F.period = F.period === 'month' ? 'all' : 'month';
  else if (q === 'lastimp') F.status = F.status === 'new' ? '' : 'new';
  renderTx();
};
function gToggle(h) {
  const g = h.closest('.txg'),
    o = !g.classList.contains('open');
  if (o) {
    g.classList.add('opening');
    clearTimeout(g._op);
    g._op = setTimeout(() => g.classList.remove('opening'), 900);
  }
  g.classList.toggle('open', o);
  h.setAttribute('aria-expanded', o);
  o ? gOpen.add(h.dataset.gid) : gOpen.delete(h.dataset.gid);
}
document.addEventListener(
  'click',
  e => {
    const h = e.target.closest('.gh[data-gid]');
    if (!h) return;
    e.stopPropagation();
    e.preventDefault();
    gToggle(h);
  },
  true,
);
$('list').addEventListener('click', e => {
  if (e.target.closest('[data-q=reset]')) {
    resetF();
    renderTx();
    return;
  }
  const r = e.target.closest('.tx');
  if (!r) return;
  const id = r.dataset.id;
  if (selMode) {
    sel.has(id) ? sel.delete(id) : sel.add(id);
    r.querySelector('.ck').checked = sel.has(id);
    renderBulk();
    return;
  }
  openDetail(id);
});
$('list').addEventListener('keydown', e => {
  const r = e.target.closest('.tx');
  if (!r) return;
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    r.click();
  }
  const all = [...document.querySelectorAll('#list .tx')],
    i = all.indexOf(r);
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    all[i + 1]?.focus();
  }
  if (e.key === 'ArrowUp') {
    e.preventDefault();
    all[i - 1]?.focus();
  }
});
function renderBulk() {
  const b = $('bulk');
  if (!selMode) {
    b.hidden = true;
    return;
  }
  b.hidden = false;
  b.innerHTML = `<b style="padding:0 6px">${sel.size}</b><button data-b="all">Tout (${FL.length})</button><button data-b="cat">Catégorie</button><button data-b="ok">Valider</button><button data-b="csv">Exporter</button><button data-b="del">Supprimer</button><button data-b="end">Fin</button>`;
}
$('bulk').addEventListener('click', e => {
  const k = e.target.closest('[data-b]')?.dataset.b;
  if (!k) return;
  const ids = [...sel];
  if (k === 'end') {
    selMode = false;
    sel.clear();
    renderTx();
    return;
  }
  if (k === 'all') {
    FL.forEach(t => sel.add(t.id));
    document
      .querySelectorAll('#list .tx')
      .forEach(r => (r.querySelector('.ck').checked = sel.has(r.dataset.id)));
    renderBulk();
    return;
  }
  if (!ids.length) {
    toast('Sélectionne au moins une opération');
    return;
  }
  if (k === 'cat')
    catPick(
      '',
      c => {
        const L = ids.map(id => BYID.get(id)),
          undo = catSnap(L);
        L.forEach(t => setCat(t, c));
        holdOthers(L);
        save();
        renderTx();
        badges();
        toast(`${ids.length} → ${CAT[c].n}`, {
          label: 'Annuler',
          fn: () => {
            undo();
            save();
            renderTx();
            badges();
          },
        });
      },
      { title: `Catégorie pour ${ids.length} opération${ids.length > 1 ? 's' : ''}` },
    );
  if (k === 'ok') {
    ids.forEach(id => {
      const t = BYID.get(id);
      if (t && t.cat !== 'a_classer') {
        t.userCat = true;
        t.csrc = 'toi';
        t.conf = 1;
        t.edited = Date.now();
      }
    });
    save();
    toast(`${ids.length} validée${ids.length > 1 ? 's' : ''}`);
    renderTx();
    badges();
  }
  if (k === 'csv')
    exportCSV(
      ids.map(id => BYID.get(id)),
      'selection',
    );
  if (k === 'del')
    confirmBox(
      'Supprimer ' + ids.length + ' opération' + (ids.length > 1 ? 's' : ''),
      '<p>Elles vont dans la corbeille (Réglages).</p>',
      'Supprimer',
      () =>
        animOut(rowsOf(ids)).then(() => {
          trashTx(ids);
          sel.clear();
          renderTx();
        }),
      true,
    );
});
function trashTx(ids) {
  const now = Date.now(),
    rm = new Set(ids);
  ids.forEach(id => {
    const t = BYID.get(id);
    if (!t) return;
    if (t.covers) unlinkRefund(t, true);
    (t.refundedBy || []).forEach(rid => {
      const r = BYID.get(rid);
      if (r && r.covers) {
        r.covers = r.covers.filter(x => x !== id);
        if (!r.covers.length) delete r.covers;
      }
    });
  });
  const gone = TX.filter(t => rm.has(t.id));
  S.trash = gone
    .map(t => ({ ...t, trashedAt: now }))
    .concat(S.trash)
    .slice(0, 800);
  TX = TX.filter(t => !rm.has(t.id));
  reindex();
  if (rm.has(detId)) closeDetail(true);
  save();
  badges();
  toast(`${gone.length} supprimée${gone.length > 1 ? 's' : ''}`, {
    label: 'Annuler',
    fn: () => {
      restoreTrash(gone.map(t => t.id));
    },
  });
}
function restoreTrash(ids) {
  const s = new Set(ids),
    back = S.trash
      .filter(t => s.has(t.id) && !BYID.has(t.id))
      .map(({ trashedAt, trashedBy, ...t }) => t);
  S.trash = S.trash.filter(t => !s.has(t.id));
  TX = TX.concat(back);
  reindex();
  save();
  render();
  toast(`${back.length} restaurée${back.length > 1 ? 's' : ''}`);
}

$('fBtn').onclick = () => {
  const accts = [...new Set(TX.map(t => t.acct || '?'))];
  const imps = S.imports.filter(m => m.status !== 'annulé');
  const o = (v, l, cur) =>
    `<option value="${esc(v)}" ${cur === v ? 'selected' : ''}>${esc(l)}</option>`;
  openSheet(
    `${HEAD('Filtres et tri')}<div class="g2">
   <div><label class="f" for="fso">Trier par</label><select id="fso">${[
     ['dd', 'Plus récentes'],
     ['da', 'Plus anciennes'],
     ['ad', 'Montant décroissant'],
     ['aa', 'Montant croissant'],
     ['m', 'Commerçant A → Z'],
   ]
     .map(x => o(x[0], x[1], F.sort))
     .join('')}</select></div>
   <div><label class="f" for="fp">Période</label><select id="fp">${[
     ['all', 'Tout'],
     ['month', 'Période en cours'],
     ['prev', 'Période précédente'],
     ['30', '30 derniers jours'],
     ['90', '90 derniers jours'],
     ['year', 'Cette année'],
     ['custom', 'Dates précises'],
   ]
     .map(x => o(x[0], x[1], F.period))
     .join('')}</select></div>
   <div><label class="f" for="ffr">Du</label>${(() => {
     const d = prDisp(F.period === 'custom' ? 'all' : F.period),
       c = F.period === 'custom';
     return `<input type="date" id="ffr" value="${esc(c && F.from ? F.from : d[0])}" data-dflt="${esc(d[0])}"></div><div><label class="f" for="fto">Au</label><input type="date" id="fto" value="${esc(c && F.to ? F.to : d[1])}" data-dflt="${esc(d[1])}">`;
   })()}</div>
   <div><label class="f" for="fty">Type</label><select id="fty">${[
     ['all', 'Tout'],
     ['out', 'Dépenses'],
     ['in', 'Revenus'],
     ['refund', 'Remboursements'],
     ['tr', 'Transferts'],
     ['cash', 'Retraits'],
   ]
     .map(x => o(x[0], x[1], F.type))
     .join('')}</select></div>
   <div><label class="f" for="fca">Catégorie</label><select id="fca"><option value="">Toutes</option>${Object.keys(
     GROUPS,
   )
     .map(g => o('g:' + g, GROUPS[g][0] + ' (tout)', F.cat))
     .join('')}${catOptions(F.cat)}</select></div>
   <div><label class="f" for="fac">Compte</label><select id="fac"><option value="">Tous</option>${accts.map(a => o(a, acctName(a === '?' ? null : a), F.acct)).join('')}</select></div>
   <div><label class="f" for="fst">Statut</label><select id="fst">${[
     ['', 'Tous'],
     ['check', 'À trier'],
     ['exc', 'Exceptionnelles'],
     ['new', 'Ajoutées au dernier import'],
     ['sub', 'Abonnements'],
     ['edited', 'Modifiées par moi'],
   ]
     .map(x => o(x[0], x[1], F.status))
     .join('')}</select></div>
   <div><label class="f" for="fmi">Montant mini (€)</label><input id="fmi" inputmode="decimal" value="${esc(F.min)}" placeholder="0"></div><div><label class="f" for="fma">Montant maxi (€)</label><input id="fma" inputmode="decimal" value="${esc(F.max)}" placeholder="Aucun"></div>
   <div><label class="f" for="fsr">Origine</label><select id="fsr">${[
     ['', 'Toutes'],
     ['import', 'Import'],
     ['manuel', 'Saisie'],
     ['ticket', 'Ticket'],
   ]
     .map(x => o(x[0], x[1], F.src))
     .join('')}</select></div>
   <div><label class="f" for="fim">Import</label><select id="fim"><option value="">Tous</option>${imps
     .slice()
     .reverse()
     .map(m =>
       o(
         m.id,
         new Date(m.at).toLocaleDateString('fr-FR') + ' · ' + m.files.map(f => f.name).join(', '),
         F.imp,
       ),
     )
     .join('')}</select></div>
   <div><label class="f" for="fde">Affichage</label><select id="fde">${o('confort', 'Confortable', S.density === 'compact' ? '' : 'confort')}${o('compact', 'Compact', S.density === 'compact' ? 'compact' : '')}</select></div></div>
   <button class="soft" id="fSel" style="width:100%;margin-top:18px">Sélectionner plusieurs</button><div class="sfoot"><button id="fReset">Réinitialiser</button><button class="pri" data-close>Voir</button></div>`,
    'Filtres',
  );
  const upd = e => {
    F.sort = $('fso').value;
    F.type = $('fty').value;
    const fr = $('ffr'),
      to = $('fto');
    if (e?.target?.id === 'fp') {
      F.period = $('fp').value;
      const d = prDisp(F.period === 'custom' ? 'all' : F.period);
      [fr, to].forEach((x, k) => {
        x.dataset.dflt = d[k];
        if (F.period !== 'custom') x.value = d[k];
      });
      dflt(sh);
      F.from = F.period === 'custom' && fr.value !== fr.dataset.dflt ? fr.value : '';
      F.to = F.period === 'custom' && to.value !== to.dataset.dflt ? to.value : '';
    } else if (e?.target === fr || e?.target === to) {
      F.period = 'custom';
      $('fp').value = 'custom';
      F.from = fr.value;
      F.to = to.value;
      fr.dataset.dflt = '';
      to.dataset.dflt = '';
      dflt(sh);
    }
    F.cat = $('fca').value;
    F.acct = $('fac').value;
    F.min = $('fmi').value;
    F.max = $('fma').value;
    F.src = $('fsr').value;
    F.imp = $('fim').value;
    F.status = $('fst').value;
    if (S.density !== $('fde').value) {
      S.density = $('fde').value;
      save();
    }
    renderTx();
  };
  sh.querySelectorAll('select,input').forEach(x => x.addEventListener('change', upd));
  $('fReset').onclick = () => {
    resetF();
    closeSheet(true);
    renderTx();
  };
  $('fSel').onclick = () => {
    selMode = true;
    closeSheet(true);
    renderTx();
  };
};
function showList(f) {
  Object.assign(F, F0(), f);
  $('q').value = F.q;
  scrolls.operations = 0;
  if (location.hash !== '#operations') location.hash = '#operations';
  else {
    renderTx();
    scrollTo(0, 0);
  }
}
