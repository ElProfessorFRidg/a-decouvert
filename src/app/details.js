let detId = null,
  detBack = null,
  detSeq = [],
  detAt = 0,
  editing = false,
  dirty = false;
function openDetail(id) {
  const t = BYID.get(id);
  if (!t) return;
  if (editing && dirty && id !== detId) {
    askDiscard(() => openDetail(id));
    return;
  }
  if (!detId) {
    detAt = S.updatedAt;
    detSeq = view === 'trier' ? triList().map(x => x.id) : [];
  }
  editing = false;
  dirty = false;
  detId = id;
  document
    .querySelectorAll('#list .tx[aria-current=true]')
    .forEach(r => r.setAttribute('aria-current', 'false'));
  document
    .querySelector(`#list .tx[data-id="${CSS.escape(id)}"]`)
    ?.setAttribute('aria-current', 'true');
  const d = $('det');
  if (!d.classList.contains('open')) d.dragReset();
  d.classList.add('open');
  $('app').classList.add('has-det');
  if (matchMedia('(max-width:1023px)').matches) {
    $('dscrim').hidden = false;
    document.body.style.overflow = 'hidden';
  }
  renderDetail();
  $('dClose').focus({ preventScroll: true });
}
/** Ouvre une opération depuis une feuille ; la fermer rouvre la feuille, au même endroit. */
function detailFrom(id, again) {
  const y = sh.scrollTop;
  closeSheet(true);
  openDetail(id);
  if (detId !== id) return;
  detBack = () => {
    again();
    sh.scrollTop = y;
  };
}
const detRefresh = () => detId && !editing && renderDetail();
// Dans « À trier », les flèches suivent la liste à trier telle qu'elle était à l'ouverture.
const detList = () =>
  view === 'trier'
    ? detSeq.map(id => BYID.get(id)).filter(Boolean)
    : view === 'operations' || view === 'accueil'
      ? FL
      : [];
/** `silent` : true quand on change d'écran, 'done' quand l'opération est réglée. */
function closeDetail(silent) {
  if (!detId) return;
  if (!silent && editing && dirty) {
    askDiscard(() => closeDetail('done'));
    return;
  }
  const id = detId,
    back = detBack;
  detBack = null;
  detId = null;
  editing = false;
  dirty = false;
  $('det').classList.remove('open', 'full');
  $('app').classList.remove('has-det');
  $('dscrim').hidden = true;
  document.body.style.overflow = '';
  const r = document.querySelector(`#list .tx[data-id="${CSS.escape(id)}"]`);
  if (r) {
    r.setAttribute('aria-current', 'false');
    if (!silent) r.focus({ preventScroll: true });
  }
  if (silent === true) return;
  if (S.updatedAt !== detAt && view !== 'operations') {
    const y = scrollY;
    render();
    scrollTo(0, y);
  }
  back?.();
}
function askDiscard(fn) {
  confirmBox(
    'Modifications non enregistrées',
    '<p>Tu as changé des champs sans enregistrer.</p>',
    'Abandonner',
    () => {
      dirty = false;
      editing = false;
      fn();
    },
    true,
  );
}
function step(dir) {
  const L = detList(),
    n = L[L.findIndex(t => t.id === detId) + dir];
  if (!n) return;
  const go = () => {
    openDetail(n.id);
    if (view !== 'operations') return;
    while ((DLpos.get(n.id) ?? 0) >= shown && shown < DL.length) more();
    const gr = document.querySelector(`#list .tx[data-id="${CSS.escape(n.id)}"]`)?.closest('.txg');
    if (gr && !gr.classList.contains('open')) gToggle(gr.querySelector('.gh'));
    document
      .querySelector(`#list .tx[data-id="${CSS.escape(n.id)}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  };
  if (editing && dirty) askDiscard(go);
  else go();
}
$('dPrev').onclick = () => step(-1);
$('dNext').onclick = () => step(1);
$('dClose').onclick = () => closeDetail();
$('dscrim').onclick = () => closeDetail();
$('dFull').onclick = () => $('det').classList.toggle('full');
const srcName = {
  import: 'Import de relevé',
  manuel: 'Saisie manuelle',
  ticket: 'Ticket',
  demo: 'Exemple',
};
function refSection(t) {
  if (!(t.amt < 0) || isTr(t.cat)) return refSection0(t);
  const fois = foisRow(t),
    owe = owedRow(t),
    soft = [
      !owe &&
        `<button class="soft" data-owe="${esc(t.id)}"><svg class="i" style="vertical-align:-4px"><use href="#i-user"/></svg> Partager</button>`,
      !fois &&
        foisAsk(t) &&
        !subs().some(s => s.ids.includes(t.id)) &&
        '<button class="soft" data-fois=""><svg class="i" style="vertical-align:-4px"><use href="#i-cal"/></svg> En plusieurs fois</button>',
    ].filter(Boolean);
  return (
    (soft.length ? `<div class="dsec row">${soft.join('')}</div>` : '') +
    [owe, fois].map(x => x && `<div class="dsec">${x}</div>`).join('') +
    refSection0(t)
  );
}
function owedRow(t) {
  const L = dusOf().filter(d => d.tx === t.id && d.v > 0);
  if (!L.length) return '';
  const left = L.reduce((x, d) => x + dueLeft(d), 0);
  return `<button class="owed ${left ? '' : 'ok'}" data-owe="${esc(t.id)}"><span class="sp"><small>${left ? 'On te doit' : 'Réglé'}</small><b>${esc(L.map(d => d.who).join(', '))}</b></span><b class="tn">${esc(fm(left || L.reduce((x, d) => x + d.v, 0)))}</b></button>`;
}
function refSection0(t) {
  const line = (o, amt, act) =>
    `<div class="lkln"><button class="lkop" data-open="${esc(o.id)}" title="Ouvrir l'opération">${mono(o, 's')}<span class="sp"><b>${esc(disp(o))}</b><small>${esc(dShort(o.d))}${CAT[o.cat] ? ' · ' + esc(CAT[o.cat].n) : ''}</small></span><b class="tn ${amt > 0 ? 'pos' : ''}">${esc(fms(amt))}</b><svg class="i"><use href="#i-r"/></svg></button>${act}</div>`;
  const unl = (rid, eid) =>
    `<button class="ib ghost" data-unref="${esc(rid)}|${esc(eid)}" aria-label="Délier" style="width:30px;min-height:30px"><svg class="i" style="width:16px;height:16px"><use href="#i-x"/></svg></button>`;
  if (t.amt < 0) {
    const rs = (t.refundedBy || []).map(id => BYID.get(id)).filter(Boolean),
      sug = TX.find(r => r.sugCover?.includes(t.id) && !r.covers);
    if (rs.length)
      return `<div class="dsec"><h3>Remboursée</h3><div class="lkl">${rs.map(r => line(r, allocOf(r).get(t.id) || 0, unl(r.id, t.id))).join('')}<div class="lkln tot"><span>Pour moi</span><b class="tn">${esc(fm(spendBy([t]).tot))}</b></div></div></div>`;
    if (sug)
      return `<div class="dsec"><h3>Remboursée ?${sug.sugBy === 'claude' ? ' <span class="sm mut">· Claude</span>' : ''}</h3><div class="lkl">${line(sug, sug.amt, `<button class="soft" data-acceptref="${esc(sug.id)}" style="min-height:32px;padding:4px 12px">Associer</button>`)}</div>${sug.sugWhy ? `<p class="sm mut">${esc(sug.sugWhy)}</p>` : ''}</div>`;
    return '';
  }
  if (!isRefundable(t)) return '';
  const cs = (t.covers || []).map(id => BYID.get(id)).filter(Boolean),
    al = allocOf(t);
  if (cs.length)
    return `<div class="dsec"><h3>Rembourse</h3><div class="lkl">${cs.map(e => line(e, -(al.get(e.id) || 0), '')).join('')}${refundOver(t) ? `<div class="lkln tot"><span>Reste pour toi</span><b class="tn pos">${esc(fms(refundOver(t)))}</b></div>` : ''}</div><div class="row" style="margin-top:6px"><button class="soft" data-linkpick>Modifier</button><button class="ghost" data-unref="${esc(t.id)}">Délier</button></div></div>`;
  if (t.sugCover?.length) {
    const es = t.sugCover.map(id => BYID.get(id)).filter(Boolean);
    if (es.length)
      return `<div class="dsec"><h3>Rembourse ?${t.sugBy === 'claude' ? ' <span class="sm mut">· Claude</span>' : ''}</h3><div class="lkl">${es.map(e => line(e, e.amt, '')).join('')}</div>${t.sugWhy ? `<p class="sm mut">${esc(t.sugWhy)}</p>` : ''}<div class="row" style="margin-top:6px"><button class="soft" data-acceptref="${esc(t.id)}">Associer</button><button class="ghost" data-rejref="${esc(t.id)}">Non</button><button class="ghost" data-linkpick>Autre</button></div></div>`;
  }
  return `<div class="dsec"><button class="soft" data-linkpick><svg class="i" style="vertical-align:-4px"><use href="#i-link"/></svg> Associer à une dépense</button></div>`;
}
function renderDetail() {
  const t = BYID.get(detId);
  if (!t) {
    closeDetail(true);
    return;
  }
  const L = detList(),
    i = L.findIndex(x => x.id === t.id);
  $('dPos').textContent = i >= 0 ? `${i + 1} sur ${L.length}` : '';
  $('dPrev').disabled = i <= 0;
  $('dNext').disabled = i < 0 || i >= L.length - 1;
  if (editing) {
    renderEdit(t);
    return;
  }
  const c = CAT[t.cat],
    g = grp(t.cat),
    pr = parts(t),
    my = t.amt < 0 ? -pr.reduce((s, p) => s + p.v, 0) : t.amt;
  const kv = rows =>
    `<div class="kv">${rows
      .filter(r => r && r[1] !== '' && r[1] != null)
      .map(r => `<div><span>${esc(r[0])}</span><span>${r[2] ? r[1] : esc(r[1])}</span></div>`)
      .join('')}</div>`;
  const pdateTxt = t.ud
    ? 'saisie par toi'
    : t.pdate
      ? 'lue dans le nom'
      : t.legacyDate && !t.bd
        ? 'ancien import'
        : 'date bancaire';
  const mk = mkey(t),
    merch = TX.filter(x => mkey(x) === mk),
    mt = merch.reduce((s, x) => s + x.amt, 0),
    lastM = merch.reduce((m, x) => (x.d > m ? x.d : m), '');
  const chk = toCheck(t) && !t.userCat;
  const status = [
    chk ? '<span class="pill w">À trier</span>' : '',
    t.exc ? '<span class="pill">Exceptionnelle</span>' : '',
    t.orphan ? '<span class="pill w">Import annulé</span>' : '',
    t.linked ? '<span class="pill a">Saisie rattachée au relevé</span>' : '',
    tripOf(t)
      ? `<button class="pill a tpp" data-trip="op"><svg class="i"><use href="#i-pin"/></svg>${esc((tripOf(t).day ? 'Journée à ' : 'Voyage à ') + tripOf(t).place)}</button>`
      : '',
  ].join(' ');
  const okSign = x =>
    t.amt > 0 ? ['revenus', 'transferts'].includes(grp(x)) : grp(x) !== 'revenus';
  const quick = [
    proposed(t),
    t.sugCat,
    ...recentCats(),
    ...(t.amt > 0
      ? ['rev_job', 'rev_remb', 'rev_poche', 'rev_ventes', 'rev_autre', 'transfert']
      : ['courses', 'fastfood', 'resto', 'bar', 'sorties', 'divers']),
  ]
    .filter((x, k, a) => x && CAT[x] && a.indexOf(x) === k && x !== t.cat && okSign(x))
    .slice(0, 6);
  const srcTxt = t.userCat
    ? 'Choisie par toi'
    : srcLbl(t) +
      (t.csrc === 'Claude' && t.why ? ' · ' + t.why : '') +
      (t.csrc === 'banque' && t.bc ? ' · ' + t.bc : '');
  $('dBody').innerHTML =
    `<div class="dhero">${mono(t, 'l')}<div class="amt ${t.amt > 0 ? 'p' : ''}">${esc(fms(t.amt))}</div><h2>${esc(disp(t))}${sample && !merName(t) && !interOf(t)?.blind && !(t.ai?.name && (t.ai.nc ?? 1) >= 0.7) && t.src !== 'manuel' ? `<button class="ib ghost nmf" data-nmfind aria-label="Trouver le vrai nom avec Claude"><svg class="i"><use href="#i-spark"/></svg></button>` : ''}</h2>
    <div class="sm mut" style="margin-top:4px">${esc(mtype(t))}${whereOf(t) ? ' · ' + esc(whereOf(t)) : ''} · ${esc(dFull(E.effDate(t)))}${t.noTime ? '' : ' à ' + esc(t.d.slice(11, 16))}</div>${status.trim() ? `<div class="row" style="justify-content:center;margin-top:10px">${status}</div>` : ''}</div>
   <button class="catbtn" data-pickcat>${cic(t.cat === 'a_classer' && t.sugCat ? t.sugCat : t.cat)}<span class="sp"><b>${esc(t.cat === 'a_classer' && t.sugCat ? 'Idée : ' + CAT[t.sugCat].n : c.n)}</b><small>${esc(GROUPS[g][0])} · ${esc(srcTxt)}</small></span><svg class="i"><use href="#i-r"/></svg></button><div id="recat">${recatHTML(t)}</div>
   ${chk && proposed(t) ? `<button class="pri" data-c="__ok" style="width:100%;margin-top:8px;min-height:48px"><svg class="i" style="vertical-align:-4px"><use href="#i-check"/></svg> C'est bien ${esc(CAT[proposed(t)].n)}</button>` : ''}
   <div class="qcs" id="qc">${quick.map(q => `<button data-c="${q}">${cic(q, 's')}${esc(CAT[q].n)}</button>`).join('')}</div><div id="ruleBox"></div>${placeRow(t)}${refSection(t)}
   ${t.part != null || t.splits?.length ? `<div class="dsec"><h3>Montants</h3>${kv([['Montant de la banque', fms(t.amt)], t.part != null ? ['Ma part', fm(t.part)] : null, ['Pour moi', fm(Math.abs(my))], ...(t.splits || []).map(s => ['Dont ' + (CAT[s.c]?.n || ''), fm(s.v)])])}</div>` : ''}
   <div class="dsec"><h3>Note</h3><textarea id="dNote" aria-label="Note" placeholder="Ajouter une note (avec qui, pourquoi…)">${esc(t.note || '')}</textarea><div class="sm mut" id="noteState" aria-live="polite" style="margin:4px 4px 0"></div></div>
   <div class="dsec"><h3>Chez ${esc(disp(t))}</h3>${kv([['Opérations', String(merch.length)], ['Total', fms(mt)], merch.length > 1 ? ['En moyenne', fm(Math.abs(Math.round(mt / merch.length)))] : null, ['Dernière', lastM ? dFull(lastM.slice(0, 10)) : ''], sameName(t) ? ['Regroupe', sameOthers(t).join(', ')] : null])}${sameName(t) ? `<button class="ghost" data-unsame style="margin-top:4px">Séparer « ${esc(dispOwn(t))} »</button>` : ''}<button class="ghost" data-hist style="margin-top:4px">Voir tout l'historique</button></div>
   <details class="more"><summary><span class="sp">Infos de la banque et dates</span><svg class="i"><use href="#i-down"/></svg></summary><div>${kv(
     [
       ["Date d'achat", dFull(E.effDate(t)) + ' (' + pdateTxt + ')'],
       t.dOverride ? ['Date affichée', 'corrigée par toi'] : null,
       t.bd ? ['Passée en banque le', dFull(t.bd)] : null,
       t.vd ? ['Date de valeur', dFull(t.vd)] : null,
       ['Heure', t.noTime ? 'non fournie' : t.d.slice(11, 16)],
       t.src === 'import' || t.linked
         ? [
             'Nom sur le relevé',
             `<span style="font-family:ui-monospace,monospace;font-size:12.5px">${esc(t.lbl)}</span> <button class="ghost" data-copy="lbl" style="min-height:26px;padding:0 4px" aria-label="Copier"><svg class="i" style="width:15px;height:15px"><use href="#i-copy"/></svg></button>`,
             1,
           ]
         : null,
       t.sug ? ['Nom proposé par la banque', t.sug] : null,
       t.bc ? ['Catégorie de la banque', t.bc] : null,
       t.src === 'import' || t.acct ? ['Compte', acctName(t.acct)] : null,
       t.ref
         ? [
             'Référence',
             `<span id="refv">${esc(mask(t.ref))}</span> <button class="ghost" data-reveal style="min-height:26px;padding:0 6px">afficher</button>`,
             1,
           ]
         : null,
       t.src === 'import' ? ['Devise', t.cur || 'non indiquée (affichée en €)'] : null,
       ['Type', mtype(t)],
     ],
   )}</div></details>
   <details class="more"><summary><span class="sp">Provenance et liens</span><svg class="i"><use href="#i-down"/></svg></summary><div>${kv([['Origine', srcName[t.src] || t.src], ...(t.prov || []).map((p, k) => [k ? 'Aussi dans' : 'Fichier', `${esc(p.f || 'inconnu')}${p.row ? ' · ligne ' + p.row : ''} · ${esc(impDate(p.imp))}`, 1]), t.bankHist?.length ? ['Versions bancaires', t.bankHist.length + ' précédente(s) gardée(s)'] : null, ['Identifiant', `<span style="font-family:ui-monospace,monospace;font-size:12px">${esc(t.id)}</span>`, 1]])}
     ${t.amt < 0 ? `<div style="margin-top:10px"><button data-linkpick><svg class="i" style="vertical-align:-4px"><use href="#i-link"/></svg> Associer un remboursement</button></div>` : ''}</div></details>
   <div class="dact"><button data-edit><svg class="i"><use href="#i-edit"/></svg>Modifier</button><button data-exc><svg class="i"><use href="#i-flag"/></svg>${t.exc ? 'Normale' : 'Exception'}</button><button data-copy="all"><svg class="i"><use href="#i-copy"/></svg>Copier</button><button class="dan" data-del><svg class="i"><use href="#i-trash"/></svg>Supprimer</button></div>`;
  recatQc(t);
  $('dBody').scrollTop = 0;
}
const impDate = id => {
  const m = S.imports.find(x => x.id === id);
  return m
    ? new Date(m.at).toLocaleDateString('fr-FR') + (m.status === 'annulé' ? ' (annulé)' : '')
    : 'import inconnu';
};
function recentCats() {
  const l = TX.filter(t => t.userCat)
    .sort((a, b) => (b.edited || 0) - (a.edited || 0))
    .map(t => t.cat);
  return [...new Set(l)].slice(0, 4);
}
function setCat(t, c) {
  t.cat = c;
  t.userCat = true;
  t.csrc = 'toi';
  t.conf = 1;
  t.why = '';
  t.sugCat = null;
  t.edited = Date.now();
  delete t.hold;
  S.mem[mkey(t)] = c;
  S.memN = S.memN || {};
  S.memN[nameKey(t)] = c;
  if (t.amt < 0) {
    const pk = placeKey(t);
    if (pk) {
      S.memP = S.memP || {};
      S.memP[pk] = c;
    }
  }
}
const catSnap = L => {
  const pv = L.map(t => [t, t.cat, t.userCat, t.csrc, t.conf, t.why, t.sugCat, t.hold, t.edited]),
    box = ['mem', 'memN', 'memP'].map(k => [k, S[k] && { ...S[k] }]),
    rules = S.rules.slice();
  return () => {
    pv.forEach(([t, ...v]) =>
      ['cat', 'userCat', 'csrc', 'conf', 'why', 'sugCat', 'hold', 'edited'].forEach((k, i) =>
        v[i] === undefined ? delete t[k] : (t[k] = v[i]),
      ),
    );
    box.forEach(([k, v]) => (v ? (S[k] = v) : delete S[k]));
    S.rules = rules;
  };
};
// Les autres opérations au même nom gardent leur catégorie tant que tu ne les as pas cochées
function holdOthers(L) {
  const done = new Set(L),
    want = new Map(L.map(t => [nameKey(t), t.cat]));
  return TX.filter(o => {
    if (done.has(o) || o.demo || o.split || o.covers?.length) return false;
    const c = want.get(nameKey(o));
    if (!c || c === o.cat) return false;
    if (!o.userCat) o.hold = (o.hold || 0) + 1;
    return true;
  });
}
/** Une case par opération : seules les cochées changent. `on` : celles cochées d'avance. */
function askSame({ title, c, same, near = [], on: pre = () => true, ok, no, fn }) {
  const one = (o, on) =>
      `<label class="ri row" style="flex-wrap:nowrap;cursor:pointer;margin:0"><input type="checkbox" value="${esc(o.id)}" ${on ? 'checked' : ''}>${mono(o, 's')}<span class="sp" style="min-width:0"><span class="ell" style="display:block">${esc(disp(o))}</span><span class="sm mut">${esc(dShort(o.d))} · ${esc(CAT[o.cat]?.n || '')}${o.userCat ? ', choisie par toi' : ''}</span></span><b class="tn">${esc(fms(o.amt))}</b></label>`,
    by = (a, b) => b.d.localeCompare(a.d);
  openSheet(
    `${HEAD(esc(title))}<div class="row" style="margin-bottom:8px"><span class="row sp" style="gap:8px;flex-wrap:nowrap">${cic(c, 's')}<b>${esc(CAT[c].n)}</b></span><button class="soft" id="saAll"></button></div><div class="menu" id="saL">${same
      .sort(by)
      .map(o => one(o, pre(o)))
      .join('')}${
      near.length
        ? `<h3 style="margin:14px 0 4px">Noms proches</h3>${near
            .sort(by)
            .map(o => one(o, false))
            .join('')}`
        : ''
    }</div><div class="sfoot"><button data-close>${esc(no)}</button><button class="pri" id="saOk"></button></div>`,
    title,
  );
  const L = [...sh.querySelectorAll('#saL input')],
    upd = () => {
      const n = L.filter(i => i.checked).length;
      $('saOk').textContent = `${ok} (${n})`;
      $('saOk').disabled = !n;
      $('saAll').textContent = n ? 'Tout décocher' : 'Tout cocher';
    };
  L.forEach(i => (i.onchange = upd));
  $('saAll').onclick = () => {
    const on = !L.some(i => i.checked);
    L.forEach(i => (i.checked = on));
    upd();
  };
  upd();
  $('saOk').onclick = () => {
    const ids = L.filter(i => i.checked).map(i => i.value);
    closeSheet(true);
    fn(ids.map(id => BYID.get(id)).filter(Boolean));
  };
}
function offerSame(t) {
  const c = t.cat,
    same = holdOthers([t]);
  if (same.every(o => o.userCat)) return;
  const k = mkey(t),
    has = new Set(same);
  askSame({
    title: `Et les autres « ${disp(t)} » ?`,
    c,
    same,
    near: isAgg(t)
      ? []
      : TX.filter(
          o =>
            o !== t &&
            !has.has(o) &&
            !o.demo &&
            !o.split &&
            !o.covers?.length &&
            o.cat !== c &&
            mkey(o) === k,
        ).slice(-60),
    // Déjà refusée une fois, ou choisie par toi : à toi de la cocher
    on: o => !o.userCat && o.hold < 2,
    ok: 'Changer aussi',
    no: 'Juste celle-ci',
    fn: L => {
      const undo = catSnap(L);
      L.forEach(o => setCat(o, c));
      save();
      render();
      toast(`${L.length} autre${L.length > 1 ? 's' : ''} → ${CAT[c].n}`, {
        label: 'Annuler',
        fn: () => {
          undo();
          save();
          render();
        },
      });
    },
  });
}
let noteT = null;
$('dBody').addEventListener('input', e => {
  if (e.target.id === 'dNote') {
    $('noteState').textContent = 'Non enregistrée…';
    clearTimeout(noteT);
    noteT = setTimeout(saveNote, 600);
  }
  if (editing) {
    dirty = true;
    const s = $('dirtyS');
    if (s) s.textContent = 'Modifications non enregistrées';
  }
});
$('dBody').addEventListener('focusout', e => {
  if (e.target.id === 'dNote') {
    clearTimeout(noteT);
    saveNote();
  }
});
function saveNote() {
  const t = BYID.get(detId),
    el = $('dNote');
  if (!t || !el) return;
  const v = el.value.trim();
  if ((t.note || '') === v) {
    $('noteState').textContent = '';
    return;
  }
  t.note = v || undefined;
  if (!v) delete t.note;
  t.edited = Date.now();
  save().then(ok => {
    const s = $('noteState');
    if (s)
      s.textContent = ok ? 'Note enregistrée' : "Note gardée à l'écran, enregistrement en échec";
  });
  hayCache.delete(t.id);
}
$('dBody').addEventListener('change', e => {
  if (e.target.id === 'qcSel' && e.target.value) quickCat(e.target.value);
});
$('dBody').addEventListener('click', e => {
  const t = BYID.get(detId);
  if (!t) return;
  const b = e.target.closest('button,a');
  if (!b) return;
  if ('where' in b.dataset) return placeOpen(t);
  if (b.dataset.near) return placePick(t, +b.dataset.near);
  if ('pickcat' in b.dataset) {
    catPick(t.cat, c => quickCat(c), { inc: t.amt > 0, title: disp(t) });
    return;
  }
  if (b.dataset.c) {
    if (b.dataset.c === '__ok') {
      setCat(t, proposed(t));
      holdOthers([t]);
      save();
      refreshRow(t);
      renderDetail();
      badges();
      return;
    }
    quickCat(b.dataset.c);
  } else if ('edit' in b.dataset) {
    editing = true;
    dirty = false;
    renderDetail();
  } else if ('exc' in b.dataset) {
    t.exc = t.exc ? false : true;
    t.edited = Date.now();
    save();
    refreshRow(t);
    renderDetail();
  } else if ('del' in b.dataset)
    confirmBox(
      'Supprimer cette opération',
      `<p>${esc(disp(t))} ${esc(fms(t.amt))}. Elle va dans la corbeille (Réglages).${t.src === 'import' ? ' Si tu réimportes ce relevé, elle reviendra comme nouvelle.' : ''}</p>`,
      'Supprimer',
      () => {
        const id = t.id;
        closeDetail('done');
        animOut(rowsOf([id])).then(() => {
          trashTx([id]);
          view === 'operations' ? renderTx() : render();
        });
      },
      true,
    );
  else if (b.dataset.copy) {
    const txt =
      b.dataset.copy === 'lbl'
        ? t.lbl
        : [disp(t), fms(t.amt), dFull(E.effDate(t)), CAT[t.cat].n, t.lbl, acctName(t.acct), t.note]
            .filter(Boolean)
            .join('\n');
    navigator.clipboard?.writeText(txt).then(
      () => {
        okFlash(b);
      },
      () => toast('Copie refusée par le navigateur'),
    );
  } else if ('reveal' in b.dataset) {
    $('refv').textContent = t.ref;
    b.remove();
  } else if ('hist' in b.dataset) {
    closeDetail(true);
    showList({ m: mkey(t) });
  } else if (b.dataset.open) {
    e.preventDefault();
    openDetail(b.dataset.open);
  } else if (b.dataset.unref) {
    const [rid, eid] = b.dataset.unref.split('|');
    const r = BYID.get(rid);
    if (r) {
      const gone = eid ? [eid] : (r.covers || []).slice();
      learnLink(r, gone, false);
      const keep = (r.covers || []).filter(x => !gone.includes(x));
      if (keep.length) linkRefund(r, keep, r.coverAuto);
      else unlinkRefund(r);
      r.edited = Date.now();
      save();
      refreshRow(t);
      renderDetail();
      renderTx(true);
    }
  } else if (b.dataset.rejref) {
    const r = BYID.get(b.dataset.rejref);
    if (r) {
      learnLink(r, r.sugCover || [], false);
      delete r.sugCover;
      delete r.sugBy;
      delete r.sugWhy;
      r.noAuto = true;
      save();
      renderDetail();
    }
  } else if (b.dataset.acceptref) {
    const [rid, eid] = b.dataset.acceptref.split('|');
    const r = BYID.get(rid);
    if (r && (eid || r.sugCover?.length)) {
      linkRefund(r, eid ? [...(r.covers || []), eid] : r.sugCover, false);
      r.edited = Date.now();
      save();
      renderTx();
      renderDetail();
    }
  } else if (b.dataset.recat) recatClick(t, b);
  else if ('nmfind' in b.dataset) nameFind(t, b);
  else if (b.dataset.owe) shareSheet(b.dataset.owe);
  else if ('fois' in b.dataset) foisSheet(b.dataset.fois, t);
  else if ('linkpick' in b.dataset) linkPicker(t);
  else if (b.dataset.rule) {
    const r = JSON.parse(b.dataset.rule);
    applyRule(r);
  } else if ('cancel' in b.dataset) {
    if (dirty)
      askDiscard(() => {
        editing = false;
        renderDetail();
      });
    else {
      editing = false;
      renderDetail();
    }
  } else if ('save' in b.dataset) saveEdit(t);
  else if ('addspl' in b.dataset) {
    $('splits').insertAdjacentHTML('beforeend', splRow());
    dirty = true;
    kbHints($('dBody'));
  } else if ('dreset' in b.dataset) {
    const d = $('eD');
    d.value = d.dataset.orig;
    d.dispatchEvent(new Event('input'));
    b.remove();
    dirty = true;
    const st = $('dirtyS');
    if (st) st.textContent = 'Modifications non enregistrées';
  } else if ('rmspl' in b.dataset) {
    b.closest('.spl').remove();
    dirty = true;
  }
});
function refreshRow(t) {
  const r = document.querySelector(`#list .tx[data-id="${CSS.escape(t.id)}"]`);
  if (r) {
    const tmp = document.createElement('div');
    tmp.innerHTML = rowHTML(t, S.imports.filter(m => m.status !== 'annulé').slice(-1)[0]?.id);
    r.replaceWith(tmp.firstElementChild);
  }
  hayCache.delete(t.id);
}
function quickCat(c) {
  const t = BYID.get(detId);
  setTimeout(badges, 0);
  const nk = nameKey(t),
    old = catSnap(TX.filter(o => nameKey(o) === nk));
  setCat(t, c);
  offerSame(t);
  save();
  refreshRow(t);
  renderDetail();
  const m = wholeName(ctext(t));
  const scope = { m, c, s: t.amt < 0 ? '-' : '+' };
  $('ruleBox').innerHTML =
    m && !(interOf(t)?.blind && !merName(t))
      ? `<div class="ri" style="margin-top:10px"><div class="sm">Toujours classer « ${esc(m)} » en ${esc(CAT[c].n)} ?</div><div class="row" style="margin-top:6px"><button class="pri" data-rule='${esc(JSON.stringify(scope))}'>Créer la règle</button>${t.acct ? `<button data-rule='${esc(JSON.stringify({ ...scope, acct: t.acct }))}'>Seulement ce compte</button>` : ''}<button class="ghost" id="undoCat">Annuler</button></div></div>`
      : '';
  const u = $('undoCat');
  if (u)
    u.onclick = () => {
      old();
      save();
      renderTx();
      renderDetail();
    };
}
function ruleNew() {
  openSheet(
    `${HEAD('Nouvelle règle')}<label class="f" for="rnM">Le nom contient</label><input id="rnM" maxlength="60" autocomplete="off" placeholder="Carrefour" autofocus><label class="f" for="rnC">Catégorie</label><select id="rnC">${catOptions('courses')}</select><div class="sm mut" id="rnN" aria-live="polite" style="margin-top:12px;min-height:1.5em"></div><div class="sfoot"><button data-close>Annuler</button><button class="pri" id="rnOk" disabled>Créer</button></div>`,
    'Nouvelle règle',
  );
  const rule = () => {
      const c = $('rnC').value,
        g = grp(c);
      return {
        m: clean($('rnM').value),
        c,
        s: g === 'revenus' ? '+' : g === 'transferts' ? '' : '-',
      };
    },
    upd = () => {
      const r = rule(),
        n = r.m ? TX.filter(t => !t.demo && ruleHit(t, r)).length : 0;
      $('rnN').textContent = r.m ? `${n} opération${n > 1 ? 's' : ''}` : '';
      $('rnOk').disabled = r.m.length < 2;
    };
  $('rnM').oninput = upd;
  $('rnC').onchange = upd;
  $('rnOk').onclick = () => {
    const r = rule();
    closeSheet(true);
    applyRule(r);
  };
}
function applyRule(r) {
  const L = TX.filter(
      o => !o.demo && !o.split && !o.covers?.length && o.cat !== r.c && ruleHit(o, r),
    ),
    make = on => {
      const undo = catSnap(L);
      S.rules = S.rules.filter(x => !(x.m === r.m && x.s === r.s && x.acct === r.acct));
      S.rules.push({ ...r, at: Date.now() });
      L.forEach(o => (o.hold = 1));
      on.forEach(o => setCat(o, r.c));
      save();
      if (detId) {
        renderTx();
        renderDetail();
      } else render();
      toast(`Règle créée${on.length ? `, ${on.length} → ${CAT[r.c].n}` : ''}`, {
        label: 'Annuler',
        fn: () => {
          undo();
          save();
          render();
        },
      });
    };
  if (!L.length) return make([]);
  askSame({
    title: `Règle « ${cap(r.m)} »`,
    c: r.c,
    same: L,
    on: o => !o.userCat && !o.hold,
    ok: 'Créer et changer',
    no: 'Annuler',
    fn: make,
  });
}
function linkPicker(t) {
  const d0 = E.pYMD(t.d.slice(0, 10)).getTime();
  if (t.amt > 0) {
    const c = TX.filter(
      o =>
        o.amt < 0 &&
        !isTr(o.cat) &&
        o.id !== t.id &&
        E.pYMD(o.d.slice(0, 10)).getTime() >= d0 - 60 * DAY &&
        E.pYMD(o.d.slice(0, 10)).getTime() <= d0 + 3 * DAY,
    )
      .sort((a, b) => Math.abs(-a.amt - t.amt) - Math.abs(-b.amt - t.amt) || b.d.localeCompare(a.d))
      .slice(0, 40);
    const cur = new Set(t.covers || []);
    openSheet(
      `${HEAD('Ce que rembourse ' + esc(fms(t.amt)))}<div class="menu" id="lpL">${c.map(o => `<label class="ri row" style="flex-wrap:nowrap;cursor:pointer;margin:0"><input type="checkbox" value="${esc(o.id)}" ${cur.has(o.id) ? 'checked' : ''}>${mono(o, 's')}<span class="sp">${esc(disp(o))}<br><span class="sm mut">${esc(dShort(o.d))}</span></span><b class="tn">${esc(fms(o.amt))}</b></label>`).join('') || '<p class="mut">Aucune dépense proche.</p>'}</div><div class="sfoot"><span class="sm" id="lpS"></span><button class="pri" id="lpOk">Associer</button></div>`,
      'Associer',
    );
    const upd = () => {
      const s = [...sh.querySelectorAll('#lpL input:checked')].reduce(
        (x, i) => x - BYID.get(i.value).amt,
        0,
      );
      $('lpS').textContent = s ? `${fm(s)} sélectionnés` : '';
    };
    sh.querySelectorAll('#lpL input').forEach(i => (i.onchange = upd));
    upd();
    $('lpOk').onclick = () => {
      const ids = [...sh.querySelectorAll('#lpL input:checked')].map(i => i.value);
      learnLink(
        t,
        (t.covers || []).concat(t.sugCover || []).filter(x => !ids.includes(x)),
        false,
      );
      if (ids.length) linkRefund(t, ids, false);
      else unlinkRefund(t);
      t.edited = Date.now();
      autoLink();
      closeSheet(true);
      save();
      renderTx();
      renderDetail();
    };
    return;
  }
  const c = TX.filter(
    o =>
      isRefundable(o) &&
      E.pYMD(o.d.slice(0, 10)).getTime() >= d0 - 3 * DAY &&
      E.pYMD(o.d.slice(0, 10)).getTime() <= d0 + 60 * DAY,
  )
    .sort((a, b) => Math.abs(a.amt + t.amt) - Math.abs(b.amt + t.amt))
    .slice(0, 30);
  openSheet(
    `${HEAD('Remboursée par')}<div class="menu">${c.map(o => `<button data-pick="${esc(o.id)}">${mono(o, 's')}<span class="sp">${esc(disp(o))}<br><span class="sm mut">${esc(dShort(o.d))}${o.covers?.length ? ' · déjà associé' : ''}</span></span><b class="tn pos">${esc(fms(o.amt))}</b></button>`).join('') || '<p class="mut">Aucune entrée proche.</p>'}</div>`,
    'Associer',
  );
  sh.querySelectorAll('[data-pick]').forEach(
    b =>
      (b.onclick = () => {
        const r = BYID.get(b.dataset.pick);
        linkRefund(r, [...(r.covers || []).filter(x => x !== t.id), t.id], false);
        r.edited = Date.now();
        closeSheet(true);
        save();
        renderTx();
        renderDetail();
      }),
  );
}
const splRow = s =>
  `<div class="spl row" style="flex-wrap:nowrap;margin-top:6px"><select class="sc" aria-label="Catégorie de la part">${catOptions(s?.c || 'alcool_mag')}</select><input class="sv" inputmode="decimal" style="width:7em" value="${s ? (s.v / 100).toFixed(2).replace('.', ',') : ''}" placeholder="€" aria-label="Montant de la part"><button class="ib ghost" data-rmspl aria-label="Retirer"><svg class="i"><use href="#i-x"/></svg></button></div>`;
function renderEdit(t) {
  const man = t.src !== 'import' && !t.linked;
  // Date pré-remplie : la date de la banque, ou celle que tu as corrigée
  const orig = (
      man ? t.ud || t.d : (t.pdate || t.bd || t.legacyDate || '') + 'T' + (t.time || '12:00')
    ).slice(0, 16),
    cur = (man ? orig : t.dOverride || orig).slice(0, 16);
  // La banque n'a pas donné d'heure : on ne montre que le jour, pas une heure inventée
  const dOnly = !man && !t.time && !t.dOverride,
    dType = dOnly ? 'date' : 'datetime-local',
    dVal = dOnly ? cur.slice(0, 10) : cur,
    dOrig = dOnly ? orig.slice(0, 10) : orig;
  const eur = v => (v / 100).toFixed(2).replace('.', ',');
  $('dBody').innerHTML =
    `<div class="row"><h2 class="sp">Modifier</h2><span class="dirty" id="dirtyS" aria-live="polite"></span></div>
   <div class="g2"><div><label class="f" for="eM">Commerçant</label><input id="eM" value="${esc(merName(t))}" placeholder="${esc(t.sug || pretty(t.lbl))}" autocomplete="off"></div>
   ${man ? `<div><label class="f" for="eA">Montant (€)</label><input id="eA" inputmode="decimal" value="${esc(eur(t.amt))}" autocomplete="off"></div>` : ''}
   <div><div class="dlab"><label class="f" for="eD">Date</label>${!man && t.dOverride ? '<button type="button" class="ghost" data-dreset>Date de la banque</button>' : ''}</div><input id="eD" type="${dType}" value="${esc(dVal)}"${man ? '' : ` data-dflt="${esc(dOrig)}"`}></div>
   <div><label class="f" for="eC">Catégorie</label><select id="eC">${catOptions(t.cat)}</select></div>
   <div><label class="f" for="eP">Ma part (€)</label><input id="eP" inputmode="decimal" value="${t.part != null ? esc(eur(t.part)) : ''}" placeholder="${esc(eur(Math.abs(t.amt)))}" autocomplete="off"></div></div>
   <label class="f">Partage entre catégories</label><div id="splits">${(t.splits || []).map(splRow).join('')}</div><button class="soft addspl" data-addspl><svg class="i"><use href="#i-plus"/></svg>Ajouter une part</button>
   <label class="f" for="eN">Note</label><textarea id="eN" placeholder="Avec qui, pourquoi…">${esc(t.note || '')}</textarea>
   <p class="sm" id="eErr" style="color:var(--dan)" role="alert"></p>
   <div class="sfoot"><button data-cancel>Annuler</button><button class="pri" data-save>Enregistrer</button></div>`;
  $('eD').dataset.orig = dOrig;
  kbHints($('dBody'));
  dflt($('dBody'));
  kbFocus($('eM'));
}
function saveEdit(t) {
  const err = m => {
    $('eErr').textContent = m;
  };
  const man = t.src !== 'import' && !t.linked;
  const tot = Math.abs(t.amt);
  let amt = t.amt;
  if (man) {
    const raw = $('eA').value;
    amt = cents(raw);
    if (wrong(['eA', !amt, NOAMT])) return;
    if (t.amt < 0 && amt > 0 && !/^\s*\+/.test(raw)) amt = -amt;
  }
  const pv = $('eP').value.trim(),
    part = pv === '' ? null : cents(pv);
  if (
    wrong([
      'eP',
      pv !== '' && (part == null || part < 0 || part > Math.abs(amt)),
      `Ta part va de 0 à ${fm(Math.abs(amt))}`,
    ])
  )
    return;
  const sp = [...$('dBody').querySelectorAll('.spl')].map(r => ({
    c: r.querySelector('.sc').value,
    v: cents(r.querySelector('.sv').value),
  }));
  if (sp.some(s => s.v == null || s.v <= 0))
    return err('Chaque part doit avoir un montant positif');
  if (sp.reduce((s, x) => s + x.v, 0) > Math.abs(amt)) return err('Les parts dépassent le montant');
  let dv = $('eD').value;
  if (wrong(['eD', dv && !/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?/.test(dv), 'Choisis un jour'])) return;
  const before = JSON.stringify(t);
  const c = $('eC').value;
  const cat0 = t.cat;
  if (c !== t.cat) setCat(t, c);
  const mer = $('eM').value.trim(),
    m0 = merName(t);
  if (mer !== m0) {
    delete t.merOne;
    delete t.merNo;
    delete t.geo?.guess;
    if (mer) t.mer = mer;
    else {
      if (!t.mer) t.merNo = 1;
      delete t.mer;
    }
    if (S.same) delete S.same[sameKey(t)];
    nmReset();
  }
  const od = $('eD').dataset.orig || '';
  if (dv && dv.length === 10) {
    if (dv === od) dv = '';
    else dv = dv + 'T' + (t.time || '12:00');
  }
  if (man) {
    t.amt = amt;
    if (dv && dv.slice(0, 16) !== od) t.ud = dv.slice(0, 16);
  } else {
    if (dv && dv.slice(0, 16) !== od) t.dOverride = dv.slice(0, 16);
    else delete t.dOverride;
  }
  if (part == null) delete t.part;
  else t.part = part;
  if (sp.length) t.splits = sp;
  else delete t.splits;
  const n = $('eN').value.trim();
  if (n) t.note = n;
  else delete t.note;
  if (JSON.stringify(t) !== before) t.edited = Date.now();
  E.derive(t);
  const recat = t.userCat && t.cat !== cat0;
  if (recat) offerSame(t);
  editing = false;
  dirty = false;
  save();
  renderTx();
  renderDetail();
  const sib =
    mer && mer !== m0 && t.src === 'import'
      ? TX.filter(x => x !== t && memName(x) === mer).length
      : 0;
  toast(
    sib ? `Nom retenu, aussi pour ${sib} autre${sib > 1 ? 's' : ''}` : 'Enregistré',
    sib
      ? {
          label: 'Seulement celle-ci',
          fn: () => {
            t.merOne = 1;
            nmReset();
            save();
            renderTx();
            renderDetail();
          },
        }
      : undefined,
  );
}
addEventListener('keydown', e => {
  if (e.target.matches('input,textarea,select') && e.key !== 'Escape') return;
  if (e.key === 'Escape') {
    if (!ov.hidden) {
      closeSheet();
      return;
    }
    if (detId) {
      closeDetail();
      return;
    }
  }
  if (!ov.hidden) return;
  if (detId && (e.key === 'j' || e.key === 'ArrowRight') && !editing) {
    step(1);
    e.preventDefault();
  }
  if (detId && (e.key === 'k' || e.key === 'ArrowLeft') && !editing) {
    step(-1);
    e.preventDefault();
  }
  if (e.key === '/' && view === 'operations') {
    e.preventDefault();
    $('q').focus();
  }
  if (e.key === 'i' && !e.metaKey && !e.ctrlKey) startImport();
  if (e.key === 'n' && !e.metaKey && !e.ctrlKey) addSheet();
});
