let triBusy = false,
  triProg = '';
const triList = () =>
  TX.filter(t => toCheck(t) && !t.userCat).sort(
    (a, b) => mkey(a).localeCompare(mkey(b)) || b.d.localeCompare(a.d),
  );
const proposed = t => (t.cat !== 'a_classer' ? t.cat : t.sugCat || null);
const srcLbl = t =>
  (t.csrc === 'Claude' && t.ai?.web
    ? 'Vérifié sur internet par Claude'
    : {
        communauté: "Choisi par d'autres utilisateurs",
        Claude: 'Proposé par Claude',
        banque: 'Catégorie de ta banque',
        dictionnaire: 'Commerçant connu',
        lieu: 'Selon le lieu',
        mémoire: 'Comme la dernière fois',
        heuristique: 'Supposition',
        aucun: 'Supposition',
      }[t.csrc] || 'Suggestion') + (t.conf ? ` · ${Math.round(t.conf * 100)} %` : '');
function quickFor(t) {
  const p = proposed(t);
  const base = /^vir/i.test(t.lbl || '')
    ? t.amt < 0
      ? ['transfert', 'vir_pote', 'cadeaux', 'divers', 'retrait']
      : ['rev_remb', 'rev_job', 'rev_autre', 'transfert', 'rev_poche']
    : isAgg(t) && t.amt < 0
      ? [
          'abo_cloud',
          'abo_video',
          'abo_musique',
          'abo_jeux',
          'abo_autre',
          'jeux_achat',
          'shop_autre',
        ]
      : t.amt > 0
        ? ['rev_job', 'rev_poche', 'rev_ventes', 'rev_autre', 'transfert']
        : [
            ...recentCats(),
            'courses',
            'fastfood',
            'resto',
            'bar',
            'sorties',
            'shop_autre',
            'tc',
            'vir_pote',
            'divers',
          ];
  let bh = null;
  try {
    bh = bankHint(t.bc || '', t.amt < 0, Math.abs(t.amt));
  } catch (e) {}
  const sib =
    p && !['divers', 'a_classer'].includes(grp(p))
      ? CATS.filter(c => c[1] === grp(p)).map(c => c[0])
      : [];
  return [...new Set([t.ai?.cat, t.sugCat, bh, ...sib.slice(0, 3), ...base])]
    .filter(
      c =>
        c &&
        c !== p &&
        CAT[c] &&
        c !== 'a_classer' &&
        (t.amt > 0 || grp(c) !== 'revenus') &&
        (t.amt < 0 || ['revenus', 'transferts'].includes(grp(c))),
    )
    .slice(0, 3);
}
function triCard(t, n) {
  const p = proposed(t),
    id = esc(t.id);
  return `<div class="tc ${triBusy && !t.aiAt ? 'scan' : ''}" data-id="${id}"><div class="tct" data-open="${id}" role="button" tabindex="0" title="Voir le détail" style="cursor:pointer">${mono(t)}<div><b>${esc(disp(t))}</b>${n > 1 ? `<span class="same">×${n}</span>` : ''}<div class="sm mut" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(dShort(t.d))}${(() => {
    const q = pretty(t.lbl || '');
    return q && q.toLowerCase() !== disp(t).toLowerCase() ? ' · ' + esc(q) : '';
  })()}</div></div><div class="a ${t.amt > 0 ? 'pos' : ''}">${esc(fms(t.amt))}</div></div>
   ${
     p
       ? `<div class="prop">${cic(p, 's')}<div><span class="nm">${esc(CAT[p].n)}</span><small>${t.csrc === 'Claude' ? `<span class="aib"><svg class="i"><use href="#i-spark"/></svg>Claude</span> ${Math.round((t.conf || 0) * 100)} %${t.ai?.what ? ' · ' + esc(t.ai.what) : ''}` : esc(srcLbl(t))}</small></div><button class="ok" data-ok="${id}" aria-label="Garder ${esc(CAT[p].n)}"><svg class="i"><use href="#i-check"/></svg>OK</button></div>`
       : ''
   }
   <div class="qcs">${quickFor(t)
     .map(c => `<button data-pick="${id}|${c}">${cic(c, 's')}${esc(CAT[c].n)}</button>`)
     .join(
       '',
     )}<button data-more="${id}">Autre…</button>${t.amt < 0 && (!p || (t.conf || 0) < 0.6) ? `<a class="qw" href="${esc(webQ(t))}" target="_blank" rel="noopener" aria-label="Chercher sur le web"><svg class="i"><use href="#i-search"/></svg>${!p && t.ai?.what ? esc(t.ai.what) : 'Web'}</a>` : ''}</div></div>`;
}
function renderTriage() {
  const v = $('v-trier'),
    L = triList();
  badges();
  if (!S.hintSwipe && L.length && !demo)
    setTimeout(() => {
      S.hintSwipe = true;
      save();
    }, 2600);
  if (!L.length) {
    triDone(v);
    return;
  }
  if (bill()) return renderSort(L);
  const cnt = {};
  L.forEach(t => {
    const k = nameKey(t);
    cnt[k] = (cnt[k] || 0) + 1;
  });
  const seen = new Set(),
    cards = [];
  L.forEach(t => {
    const k = nameKey(t);
    if (seen.has(k)) return;
    seen.add(k);
    cards.push([t, cnt[k]]);
  });
  const nProp = L.filter(proposed).length;
  v.innerHTML = `<div class="trih"><div class="row"><div class="sp"><div class="big tn">${L.length}</div><div class="mut">opération${L.length > 1 ? 's' : ''} à trier${cards.length < L.length ? `, ${cards.length} commerçant${cards.length > 1 ? 's' : ''}` : ''}</div></div>
</div>${aiBox(L)}${linkChip()}${ansBtn()}${audBtn()}</div>
   <div class="tcards ${triBusy ? 'busy' : ''}" id="tcards">${cards
     .slice(0, 60)
     .map(([t, n], i) =>
       i === 0 && !S.hintSwipe
         ? triCard(t, n).replace('<div class="tc ', '<div class="tc nudge ')
         : triCard(t, n),
     )
     .join(
       '',
     )}</div>${cards.length > 60 ? `<p class="sm mut" style="text-align:center">Encore ${cards.length - 60} commerçants après ceux-ci.</p>` : ''}
   ${nProp ? `<div class="stick"><button class="pri" id="triAll"><svg class="i" style="vertical-align:-4px"><use href="#i-check"/></svg> Tout valider (${nProp})</button></div>` : ''}`;
}
function triDone(v) {
  toneSet('');
  $('title').textContent = VIEWS.trier;
  const real = TX.filter(t => !t.demo),
    nT = real.length,
    nU = real.filter(t => t.userCat).length,
    nA = real.filter(t => !t.userCat && t.cat !== 'a_classer').length,
    A = real
      .filter(t => !t.userCat && t.cat !== 'a_classer' && !isTr(t.cat) && CAT[t.cat])
      .sort((a, b) => b.d.localeCompare(a.d))
      .slice(0, 6),
    imp = (S.imports || [])
      .filter(m => m.status !== 'annulé' && m.at)
      .sort((a, b) => new Date(b.at) - new Date(a.at))[0],
    sg = demo ? [] : linkSugs(),
    op = demo ? [] : linkOpen().filter(r => !r.sugCover?.length),
    R = [...sg, ...op].sort((a, b) => b.d.localeCompare(a.d));
  const rrow = r => {
    let ids = r.sugCover?.length ? r.sugCover : [];
    if (!ids.length) {
      try {
        ids = (refundCands(r, 1)[0]?.L || []).map(e => e.id);
      } catch (e) {
        ids = [];
      }
    }
    const es = ids.map(id => BYID.get(id)).filter(Boolean);
    return `<div class="tdl"><button class="tdm" data-lkrev>${icon('revenus', 's')}<span class="sp"><b>${esc(disp(r))}</b><small>${esc(dShort(r.d))} · ${es.length ? 'pour ' + esc(es.map(e => disp(e)).join(' + ')) : 'aucune piste'}</small></span><b class="tn pos">${esc(fms(r.amt))}</b></button>${es.length ? `<button class="soft tdb" data-tdl="${esc(r.id)}" data-ids="${esc(es.map(e => e.id).join(','))}">Associer</button>` : ''}</div>`;
  };
  const arow = t =>
    `<div class="tdl"><button class="tdm" data-tdfix="${esc(t.id)}" title="Changer la catégorie">${cic(t.cat, 's')}<span class="sp"><b>${esc(disp(t))}</b><small>${esc(CAT[t.cat].n)} · ${esc(dShort(t.d))}</small></span><b class="tn ${t.amt > 0 ? 'pos' : ''}">${esc(fms(t.amt))}</b></button><button class="ib soft tdb" data-tdok="${esc(t.id)}" aria-label="Valider ${esc(CAT[t.cat].n)}" title="Valider"><svg class="i"><use href="#i-check"/></svg></button></div>`;
  v.innerHTML = `<div class="tdone"><div class="card tdh"><div class="tdtop"><span class="ic l" style="--c:var(--pos)"><svg><use href="#i-check"/></svg></span><div class="sp"><h2>${TX.length ? 'Tout est trié' : 'Rien à trier'}</h2></div></div>${ansBtn()}${audBtn()}
   ${nT ? `<div class="tdst"><div><small>Classées par toi</small><b class="tn">${nU}</b></div><div><small>Classées toutes seules</small><b class="tn">${nA}</b></div><div><small>Dernier import</small><b>${imp ? esc(new Date(imp.at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })) : 'Aucun'}</b></div></div>` : ''}
   <div class="tdact">${TX.length ? '<a class="pri" href="#operations"><svg class="i"><use href="#i-list"/></svg>Voir les opérations</a>' : ''}<button data-act="import"${TX.length ? '' : ' class="pri"'}><svg class="i"><use href="#i-up"/></svg>Importer un relevé</button>${bill() ? '' : '<a class="gh" href="#accueil">Retour à l\'accueil</a>'}</div></div>
   ${
     R.length || A.length
       ? `<div class="tdg ${R.length && A.length ? 'two' : ''}">
    ${R.length ? `<div class="card tdr"><div class="row" style="flex-wrap:nowrap"><span class="ic s" style="--c:var(--pos)"><svg><use href="#i-link"/></svg></span><h2 class="sp">Remboursements</h2><span class="pill ${sg.length ? 'a' : 'w'}">${R.length} à associer</span></div><div>${R.slice(0, 5).map(rrow).join('')}</div><button class="pri" data-lkrev style="width:100%;margin-top:12px">${R.length > 5 ? `Tout voir (${R.length})` : 'Voir le détail'}</button></div>` : ''}
    ${A.length ? `<div class="card tdr"><div class="row" style="flex-wrap:nowrap"><span class="ic s" style="--c:var(--acc)"><svg><use href="#i-spark"/></svg></span><h2 class="sp">Classées toutes seules</h2><span class="pill a">${nA}</span></div><div>${A.map(arow).join('')}</div></div>` : ''}</div>`
       : ''
   }</div>`;
}
function applyTri(t, c) {
  const k = nameKey(t),
    group = triList().filter(o => nameKey(o) === k);
  if (group.length < 2) {
    triSet([t], c);
    return;
  }
  // Glissée hors de l'écran, la carte revient le temps de choisir
  const card = document.querySelector(`.tc[data-id="${CSS.escape(t.id)}"]`);
  if (card) card.style.transform = card.style.opacity = '';
  askSame({
    title: `${group.length} × ${disp(t)}`,
    c,
    same: group,
    ok: 'Classer',
    no: 'Annuler',
    fn: L => triSet(L, c),
  });
}
function triSet(L, c) {
  const t = L[0],
    undo = catSnap(L),
    k = nameKey(t),
    left = triList().some(o => nameKey(o) === k && !L.includes(o)),
    card = [...document.querySelectorAll('.tc[data-id]')].find(
      x => BYID.get(x.dataset.id) && nameKey(BYID.get(x.dataset.id)) === k,
    );
  if (card && !left) card.classList.add('out');
  L.forEach(o => setCat(o, c));
  holdOthers(L);
  save();
  setTimeout(
    () => {
      if (view === 'trier') renderTriage();
      else {
        renderTx();
        badges();
      }
    },
    card ? 220 : 0,
  );
  toast(`${disp(t)} → ${CAT[c].n}${L.length > 1 ? ' (' + L.length + ')' : ''}`, {
    label: 'Annuler',
    fn: () => {
      undo();
      save();
      render();
    },
  });
}
$('v-trier').addEventListener('click', e => {
  const b = e.target.closest('button,a,[data-open]');
  if (!b) return;
  if (b.hasAttribute('data-lkrev')) {
    linkReview();
    return;
  }
  if (b.dataset.tdl) {
    const r = BYID.get(b.dataset.tdl);
    if (!r) return;
    linkRefund(r, b.dataset.ids.split(','), false);
    r.edited = Date.now();
    save();
    render();
    toast('Associé', {
      label: 'Annuler',
      fn: () => {
        unlinkRefund(r, true);
        save();
        render();
      },
    });
    return;
  }
  if (b.dataset.tdfix) {
    const t = BYID.get(b.dataset.tdfix);
    if (!t) return;
    catPick(
      t.cat,
      c => {
        const undo = catSnap([t]);
        setCat(t, c);
        holdOthers([t]);
        save();
        renderTriage();
        toast(`${disp(t)} → ${CAT[c].n}`, {
          label: 'Annuler',
          fn: () => {
            undo();
            save();
            render();
          },
        });
      },
      { inc: t.amt > 0, title: disp(t) },
    );
    return;
  }
  if (b.dataset.tdok) {
    const t = BYID.get(b.dataset.tdok);
    if (!t) return;
    const pv = [t.userCat, t.csrc, t.conf];
    t.userCat = true;
    t.csrc = 'toi';
    t.conf = 1;
    t.edited = Date.now();
    save();
    renderTriage();
    toast('Validée', {
      label: 'Annuler',
      fn: () => {
        [t.userCat, t.csrc, t.conf] = pv;
        save();
        render();
      },
    });
    return;
  }
  if (b.dataset.ok) {
    const t = BYID.get(b.dataset.ok);
    applyTri(t, proposed(t));
  } else if (b.dataset.pick) {
    const [id, c] = b.dataset.pick.split('|');
    applyTri(BYID.get(id), c);
  } else if (b.dataset.more) {
    const t = BYID.get(b.dataset.more);
    catPick(proposed(t), c => applyTri(t, c), { inc: t.amt > 0, title: disp(t) });
  } else if (b.dataset.open) {
    openDetail(b.dataset.open);
  } else if (b.id === 'triAll') {
    const L = triList().filter(proposed);
    const undo = catSnap(L);
    L.forEach(o => setCat(o, proposed(o)));
    holdOthers(L);
    save();
    renderTriage();
    toast(`${L.length} opération${L.length > 1 ? 's' : ''} validée${L.length > 1 ? 's' : ''}`, {
      label: 'Annuler',
      fn: () => {
        undo();
        save();
        render();
      },
    });
  } else if (b.id === 'triAI') aiAll();
  else if (b.id === 'triStop') triCtl?.abort();
  else if (b.id === 'triRe') {
    const n = triList().filter(t => t.aiAt).length;
    confirmBox(
      "Relancer l'analyse ?",
      `<p>Claude a déjà analysé ${n} opération${n > 1 ? 's' : ''}. Tout renvoyer reprend de ton usage Claude.</p>`,
      'Relancer',
      () => aiAll(true),
    );
  }
});
// Contexte envoyé à Claude pour chaque opération : jour, moment, heure si connue, autres
// achats du même jour, habitudes chez ce commerçant
