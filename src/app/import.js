let IMP = null,
  committing = false;
// Les banques n'enregistrent les paiements que les jours ouvrés : ceux du dernier jour ouvré et du
// repos qui suit arrivent un jour ouvré plus tard. `ready` : le jour où tout devrait y être.
function bankClosed(d) {
  if (d.getDay() % 6 === 0) return true;
  const y = d.getFullYear();
  if (
    ['1-1', '5-1', '5-8', '7-14', '8-15', '11-1', '11-11', '12-25'].includes(
      `${d.getMonth() + 1}-${d.getDate()}`,
    )
  )
    return true;
  const easter = easterOf(y);
  return [1, 39, 50].some(n => dkey(addD(easter, n)) === dkey(d));
}
function bankLate(now = new Date()) {
  const today = E.pYMD(dkey(now)),
    to = bankClosed(today) ? today : addD(today, -1);
  if (!bankClosed(to)) return null;
  let from = to,
    ready = to;
  while (bankClosed(from)) from = addD(from, -1);
  for (let open = 0; open < 2;) if (!bankClosed((ready = addD(ready, 1)))) open++;
  return { from, to, ready };
}
const dayName = d => d.toLocaleDateString('fr-FR', { weekday: 'long' });
function lateText({ from, to, ready }) {
  const n = Math.round((to - from) / DAY) + 1,
    L = [...Array(n)].map((_, i) => dayName(addD(from, i)));
  return `Les opérations de ${n > 3 ? `${L[0]} à ${L[n - 1]}` : `${L.slice(0, -1).join(', ')} et ${L[n - 1]}`} peuvent manquer : la banque ne les enregistre que les jours ouvrés. Réimporte à partir de ${dayName(ready)}, rien ne sera en double.`;
}

function startImport() {
  const late = bankLate();
  openSheet(
    `${HEAD('Importer des relevés')}<div class="drop" id="drop"><p style="margin:0 0 6px"><b>Dépose tes fichiers ici</b></p><button class="pri" id="pick">Choisir des fichiers</button></div>${late ? `<p class="sm mut" style="margin:12px 0 0">${esc(lateText(late))}</p>` : ''}`,
    'Importer',
  );
  $('pick').onclick = () => $('fileIn').click();
  const d = $('drop');
  ['dragover', 'dragenter'].forEach(ev =>
    d.addEventListener(ev, x => {
      x.preventDefault();
      d.classList.add('on');
    }),
  );
  d.addEventListener('dragleave', () => d.classList.remove('on'));
  d.addEventListener('drop', x => {
    x.preventDefault();
    x.stopPropagation();
    d.classList.remove('on');
    if (x.dataTransfer.files.length) readFiles([...x.dataTransfer.files]);
  });
}
$('fileIn').onchange = e => {
  if (e.target.files.length) readFiles([...e.target.files]);
  e.target.value = '';
};
addEventListener('dragover', e => {
  if (e.dataTransfer?.types?.includes('Files')) e.preventDefault();
});
addEventListener('drop', e => {
  if (e.dataTransfer?.files?.length) {
    e.preventDefault();
    readFiles([...e.dataTransfer.files]);
  }
});
async function readFiles(list) {
  if (committing) {
    toast("Un import est en cours d'enregistrement");
    return;
  }
  openSheet(
    `${HEAD('Lecture…')}<p id="rdP">Lecture de ${list.length} fichier${list.length > 1 ? 's' : ''}…</p>`,
    'Lecture',
  );
  const files = [],
    errs = [];
  if (list.length > E.T.FILES_MAX) {
    errs.push(`${E.T.FILES_MAX} fichiers à la fois au plus : les suivants sont ignorés`);
    list = list.slice(0, E.T.FILES_MAX);
  }
  for (const f of list) {
    try {
      if (f.size > E.T.FILE_MAX) {
        errs.push(`${f.name} : trop gros`);
        continue;
      }
      const r = await E.readFile(f.name, await f.arrayBuffer(), { profiles: S.profiles });
      files.push(...r.files);
      errs.push(...r.errs);
    } catch (e) {
      errs.push(`${f.name} : ${e.message}`);
    }
  }
  if (!files.length) {
    openSheet(
      `${HEAD('Rien à importer')}<ul>${errs.map(x => `<li>${esc(x)}</li>`).join('')}</ul><div class="sfoot"><button data-close class="pri">Fermer</button></div>`,
      'Erreur',
    );
    return;
  }
  files.forEach(f => {
    f.lines.forEach(l => {
      if (l.acct) ensureAcct(l.acct, l.acctName, true);
    });
  });
  IMP = {
    files,
    errs,
    tab: 'new',
    step: files.some(f => !f.map.ok) ? 'map' : 'review',
    mapI: files.findIndex(f => !f.map.ok),
  };
  if (IMP.step === 'review') replan();
  renderImport();
}
const tmpAccts = new Map();
function ensureAcct(id, name, tmp) {
  if (S.accounts.some(a => a.id === id) || tmpAccts.has(id)) return;
  tmpAccts.set(id, { id, name: name || 'Compte', num: id.slice(2) });
}
function replan() {
  if (demo) {
    TX = [];
    reindex();
  }
  IMP.plan = E.plan(TX, IMP.files);
  IMP.sum = E.summarize(IMP.plan);
  const fp = new Set(
    S.imports
      .filter(m => m.status !== 'annulé')
      .flatMap(m => (m.files || []).map(f => f.fp))
      .filter(Boolean),
  );
  IMP.same = IMP.files.filter(f => fp.has(f.fp)).map(f => f.name);
}
function renderImport() {
  if (!IMP) return;
  if (IMP.step === 'map') {
    renderMapping();
    return;
  }
  const s = IMP.sum,
    p = IMP.plan,
    F2 = IMP.files;
  const nothing =
    s.new.n === 0 &&
    s.enrich.n === 0 &&
    s.manual.n === 0 &&
    s.ambiguous.n === 0 &&
    s.modified.n === 0;
  const coverage = s.files
    .map((f, i) => {
      const accs = f.accts.map(a => (a === '?' ? 'compte non précisé' : acctName(a))).join(', ');
      const ex = TX.filter(t => t.src === 'import' && f.accts.includes(t.acct || '?') && t.bd)
        .map(t => t.bd)
        .sort();
      let gap = '';
      if (
        ex.length &&
        f.from &&
        f.from > ex[ex.length - 1] &&
        E.dayDiff(f.from, ex[ex.length - 1]) > 7
      )
        gap = `Trou possible du ${dShort(ex[ex.length - 1])} au ${dShort(f.from)} (aucun relevé importé entre les deux).`;
      return `<div class="ri"><div class="row"><b class="sp">${esc(f.name)}</b>${f.profile && f.profile !== 'générique' ? `<span class="pill">${esc(f.profile)}</span>` : ''}</div><div class="sm mut">${f.rows} ligne${f.rows > 1 ? 's' : ''} · ${f.from ? esc(dShort(f.from)) + ' → ' + esc(dShort(f.to)) : 'aucune date'} · ${esc(accs)}${ex.length ? ` · ton historique de ce compte : ${esc(dShort(ex[0]))} → ${esc(dShort(ex[ex.length - 1]))}` : ''}</div>${gap ? `<div class="sm" style="color:var(--warn)">${esc(gap)}</div>` : ''}${F2[i].map.warn?.length ? `<div class="sm" style="color:var(--warn)">${esc(F2[i].map.warn.join(' '))}</div>` : ''}<div class="row" style="margin-top:6px">${!F2[i].lines.some(l => l.acct && l.acct.startsWith('n:')) ? `<label class="sm" for="acc${i}">Compte :</label><select id="acc${i}" data-acc="${i}" style="width:auto;min-height:34px;padding:4px 8px;font-size:13px"><option value="">Non précisé</option>${S.accounts.map(a => `<option value="${esc(a.id)}" ${F2[i].acct === a.id ? 'selected' : ''}>${esc(acctName(a.id))}</option>`).join('')}<option value="__new">Nouveau compte…</option></select>` : ''}<button class="ghost" data-remap="${i}" style="min-height:34px">Colonnes</button></div></div>`;
    })
    .join('');
  const T = [
    ['new', 'Nouvelles', s.new.n],
    ['present', 'Déjà présentes', s.present.n + s.enrich.n],
    ['check', 'À vérifier', s.manual.n + s.ambiguous.n + s.modified.n],
    ['err', 'Erreurs', s.invalid.n + s.excluded.n],
  ];
  const tabs = T.filter(x => x[2] || IMP.tab === x[0] || x[0] === 'new');
  const items = p.items.filter(it =>
    IMP.tab === 'new'
      ? it.status === 'new'
      : IMP.tab === 'present'
        ? it.status === 'present' || it.status === 'enrich'
        : IMP.tab === 'check'
          ? ['manual', 'ambiguous', 'modified'].includes(it.status)
          : ['invalid', 'excluded'].includes(it.status),
  );
  const decided = p.items.filter(it => ['manual', 'ambiguous', 'modified'].includes(it.status));
  const pend = decided.filter(it => it.decision === 'pending').length;
  const nAdd = p.items.filter(
      it => (it.status === 'new' && it.decision === 'add') || it.decision === 'separate',
    ).length,
    nLink = p.items.filter(
      it =>
        it.decision === 'link' ||
        String(it.decision).startsWith('same:') ||
        it.decision === 'update',
    ).length;
  const addAmt = p.items
    .filter(it => (it.status === 'new' && it.decision === 'add') || it.decision === 'separate')
    .reduce((a, it) => a + F2[it.fi].lines[it.li].amt, 0);
  const keepY = sh.querySelector('#impItems') ? sh.scrollTop : 0;
  openSheet(
    `${HEAD("Vérifier l'import")}${IMP.errs.length ? `<div class="ri" style="color:var(--dan)">${IMP.errs.map(esc).join('<br>')}</div>` : ''}${coverage}
   ${IMP.same.length ? `<p class="pill w" style="white-space:normal">Déjà importé avant : ${esc(IMP.same.join(', '))}</p>` : ''}
   ${
     s.new.n === s.total
       ? ''
       : `<div class="scroll"><table class="stbl" style="margin-top:8px"><tr><th>Lignes lues</th><th class="n">${s.total}</th><th class="n">Entrées</th><th class="n">Sorties</th></tr>
   ${[
     ['Nouvelles', 'new'],
     ['Déjà présentes', 'present'],
     ['Déjà présentes, complétées', 'enrich'],
     ['Saisies à rattacher', 'manual'],
     ['À vérifier', 'ambiguous'],
     ['Modifiées par la banque', 'modified'],
     ['Invalides', 'invalid'],
     ['Exclues (synthèse, montant nul)', 'excluded'],
   ]
     .filter(r => s[r[1]].n)
     .map(
       r =>
         `<tr><td>${r[0]}</td><td class="n">${s[r[1]].n}</td><td class="n">${s[r[1]].in ? esc(fm(s[r[1]].in)) : ''}</td><td class="n">${s[r[1]].out ? esc(fm(s[r[1]].out)) : ''}</td></tr>`,
     )
     .join('')}
   </table></div>`
   }<p class="sm mut">${s.check ? '' : '<b style="color:var(--dan)">Écart de comptage, import bloqué.</b> '}Impact net : <b class="tn">${esc(fms(addAmt))}</b></p>
   ${
     tabs.length < 2
       ? ''
       : `<div class="tabs" role="tablist">${tabs
           .map(
             x =>
               `<button role="tab" data-tab="${x[0]}" aria-selected="${IMP.tab === x[0]}">${x[1]}<span class="tc">${x[2]}</span></button>`,
           )
           .join('')}</div>`
   }
   ${IMP.tab === 'check' && decided.some(it => it.reason === 'MANUAL_STRONG' && it.decision !== 'link') ? '<button data-bulk="manual">Rattacher toutes les saisies sûres</button>' : ''}
   <div id="impItems">${
     items
       .slice(0, 200)
       .map(it => itemHTML(it))
       .join('') || '<p class="mut">Rien ici.</p>'
   }${items.length > 200 ? `<p class="sm mut">${items.length - 200} de plus non affichées.</p>` : ''}</div>
   <div class="sfoot">
    <button data-close>Annuler</button>
    ${nothing ? (balNew(F2) ? `<button class="pri" id="balKeep">Ajouter le solde de chaque jour</button>` : `<b class="sp" style="text-align:center">Rien de nouveau</b>`) : `<button class="pri" id="commit" ${s.check ? '' : 'disabled'}>Importer ${nAdd} nouvelle${nAdd > 1 ? 's' : ''}${nLink ? ` et ${nLink} lien${nLink > 1 ? 's' : ''}` : ''}</button>`}</div>`,
    "Vérifier l'import",
  );
  if (keepY) sh.scrollTop = keepY;
  sheetGuard = () => true;
  const bk = $('balKeep');
  if (bk)
    bk.onclick = () => {
      keepBal(IMP.files);
      save();
      sheetGuard = null;
      IMP = null;
      closeSheet(true);
      render();
      const g = gaps().length;
      g
        ? toast(`${g} écart${g > 1 ? 's' : ''} avec ta banque`, { label: 'Voir', fn: audSheet })
        : toast('Solde ajouté : tout colle avec ta banque', { label: 'Voir', fn: balSheet });
    };
}
function itemHTML(it) {
  const f = IMP.files[it.fi],
    l = f.lines[it.li];
  if (it.status === 'invalid' || it.status === 'excluded')
    return `<div class="ri"><div class="row"><b class="sp">${esc(f.name)} · ligne ${it.row}</b><span class="pill ${it.status === 'invalid' ? 'w' : ''}">${esc(it.why)}</span></div><div class="sm mut" style="font-family:ui-monospace,monospace;overflow-wrap:anywhere">${esc((l.cells || []).join(' ; '))}</div></div>`;
  const line = `<span class="sp">${esc(sugOk(l.sug) || pretty(l.lbl))}<small class="mut">${esc(cap(dShort(l.pdate || l.bd)))}</small></span><b class="tn">${esc(fms(l.amt))}</b>`;
  if (it.status === 'new') return `<div class="ri"><div class="row iml">${line}</div></div>`;
  if (it.status === 'present' || it.status === 'enrich') {
    const t = BYID.get(it.target);
    return `<div class="ri"><div class="row iml">${line}</div><div class="sm mut">${esc(it.why)}</div>${it.status === 'enrich' ? `<div class="sm mut">Complétée avec : ${esc(it.fields.join(', '))}</div>` : ''}${t?.userCat || t?.note ? '<div class="sm mut">Tes corrections sont gardées.</div>' : ''}</div>`;
  }
  const cands = (it.cands || [it.target]).map(id => BYID.get(id)).filter(Boolean);
  const k = it.fi + ':' + it.li;
  const side = (t, title) =>
    `<div><h4>${title}</h4><b>${esc(disp(t))}</b><br><span class="tn">${esc(fms(t.amt))}</span><br>${esc(dShort(E.effDate(t)))}${t.bd ? ' · banque ' + esc(dShort(t.bd)) : ''}<br><span class="sm mut" style="overflow-wrap:anywhere">${esc(t.lbl || '')}</span><br><span class="sm mut">${esc(acctName(t.acct))} · ${esc(srcName[t.src] || '')}${t.ref ? ' · réf. ' + esc(mask(t.ref)) : ''}</span></div>`;
  const nw = `<div><h4>Nouvelle ligne</h4><b>${esc(sugOk(l.sug) || pretty(l.lbl))}</b><br><span class="tn">${esc(fms(l.amt))}</span><br>${esc(dShort(l.pdate || l.bd))} · banque ${esc(dShort(l.bd))}<br><span class="sm mut" style="overflow-wrap:anywhere">${esc(l.lbl)}</span><br><span class="sm mut">${esc(acctName(l.acct))} · ${esc(f.name)} ligne ${it.row}${l.ref ? ' · réf. ' + esc(mask(l.ref)) : ''}</span></div>`;
  const btn = (d, lab) =>
    `<button data-dec="${k}|${esc(d)}" aria-pressed="${it.decision === d}" style="${it.decision === d ? 'background:var(--acc);color:var(--acc-ink);border-color:var(--acc)' : ''}">${lab}</button>`;
  let acts = '';
  if (it.status === 'modified')
    acts = btn('update', 'Mettre à jour') + btn('keep', "Garder l'ancienne");
  else if (it.status === 'manual')
    acts = btn('link', 'Rattacher à ma saisie') + btn('separate', 'Opérations distinctes');
  else
    acts =
      cands
        .map((c, j) =>
          btn('same:' + c.id, cands.length > 1 ? 'Même que n°' + (j + 1) : 'Même opération'),
        )
        .join('') + btn('separate', 'Distinctes');
  acts += btn('ignore', 'Ignorer la ligne') + btn('pending', 'Plus tard');
  return `<div class="ri"><div class="sm" style="margin-bottom:4px"><b>${esc(it.why)}</b> <span class="mut">(${esc(it.reason)})</span></div>${cands.map((c, j) => `<div class="cmp">${side(c, cands.length > 1 ? 'Existante n°' + (j + 1) : 'Existante')}${nw}</div>`).join('')}<div class="qc">${acts}</div></div>`;
}
sh.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.hasAttribute('data-close')) {
    closeSheet(true);
    IMP = null;
    return;
  }
  if (!IMP && !b.dataset.held) return;
  if (b.dataset.tab) {
    IMP.tab = b.dataset.tab;
    renderImport();
    return;
  }
  if (b.dataset.dec) {
    const [k, d] = b.dataset.dec.split('|');
    const [fi, li] = k.split(':').map(Number);
    const it = IMP.plan.items.find(x => x.fi === fi && x.li === li);
    it.decision = d;
    const y = $('impItems').scrollTop;
    renderImport();
    return;
  }
  if (b.dataset.bulk === 'manual') {
    IMP.plan.items.forEach(it => {
      if (it.reason === 'MANUAL_STRONG') it.decision = 'link';
    });
    renderImport();
    return;
  }
  if (b.dataset.remap != null) {
    IMP.step = 'map';
    IMP.mapI = +b.dataset.remap;
    renderImport();
    return;
  }
  if (b.id === 'commit') doCommit();
  if (b.id === 'mapOk') {
    const f = IMP.files[IMP.mapI];
    E.restage(f);
    if (!f.map.ok) {
      const m = f.map,
        no = k => !(m[k] >= 0);
      if (
        !wrong(
          ['mp-date', no('date'), 'Choisis la colonne des dates'],
          ['mp-label', no('label'), 'Choisis la colonne des noms'],
          ['mp-amt', no('amt') && no('deb') && no('cre'), 'Choisis ce montant, ou débit et crédit'],
        )
      )
        toast('Aucune ligne lisible avec ces colonnes');
      return;
    }
    if ($('mapSave')?.checked && f.sig)
      S.profiles[f.sig] = { map: pickMap(f.map), flip: f.flip, acct: f.acct };
    const nx = IMP.files.findIndex(x => !x.map.ok);
    if (nx >= 0) {
      IMP.mapI = nx;
      renderImport();
      return;
    }
    IMP.step = 'review';
    replan();
    renderImport();
  }
});
sh.addEventListener('change', e => {
  if (!IMP) return;
  const t = e.target;
  if (t.dataset.acc != null) {
    const f = IMP.files[+t.dataset.acc];
    let v = t.value;
    if (v === '__new') {
      const name = prompt2('Nom du compte');
      return;
    }
    f.acct = v || null;
    E.restage(f);
    replan();
    renderImport();
  }
  if (t.dataset.map) {
    const f = IMP.files[IMP.mapI];
    f.map[t.dataset.map] = +t.value;
    E.restage(f);
    renderMapping();
  }
  if (t.id === 'mapFlip') {
    const f = IMP.files[IMP.mapI];
    f.flip = t.checked;
    E.restage(f);
    renderMapping();
  }
});
function prompt2() {
  const i = IMP.files.findIndex((f, k) => $('acc' + k)?.value === '__new');
  openSheet(
    `${HEAD('Nouveau compte')}<label class="f" for="nAcc">Nom du compte</label><input id="nAcc" autofocus placeholder="Compte courant, Livret A…"><div class="sfoot"><button id="nAccOk" class="pri">Créer</button></div>`,
    'Nouveau compte',
  );
  $('nAccOk').onclick = () => {
    const n = $('nAcc').value.trim() || 'Compte';
    const id = 'u:' + Date.now().toString(36);
    S.accounts.push({ id, name: n });
    if (i >= 0) {
      IMP.files[i].acct = id;
      E.restage(IMP.files[i]);
    }
    replan();
    renderImport();
  };
}
const pickMap = m => ({
  h: m.h,
  date: m.date,
  vd: m.vd,
  label: m.label,
  sug: m.sug,
  amt: m.amt,
  deb: m.deb,
  cre: m.cre,
  cur: m.cur,
  ref: m.ref,
  acctNum: m.acctNum,
  acctName: m.acctName,
  bc: m.bc,
  bal: m.bal,
  st: m.st,
  dir: m.dir,
  pd: m.pd,
  fee: m.fee,
  profile: 'enregistré',
});
function renderMapping() {
  const f = IMP.files[IMP.mapI],
    m = f.map,
    n = Math.max(...f.rows.slice(Math.max(0, m.h), m.h + 12).map(r => r.length)),
    hd = m.h >= 0 ? f.rows[m.h] : [...Array(n).keys()].map(i => 'Colonne ' + (i + 1));
  const sel = (k, lab) =>
    `<div><label class="f" for="mp-${k}">${lab}</label><select id="mp-${k}" data-map="${k}"><option value="-1">aucune</option>${hd.map((h, i) => `<option value="${i}" ${m[k] === i ? 'selected' : ''}>${esc(h || 'Colonne ' + (i + 1))}</option>`).join('')}</select></div>`;
  const ok = f.lines.filter(l => l.status === 'ok'),
    bad = f.lines.filter(l => l.status === 'invalid');
  openSheet(
    `${HEAD('Colonnes de ' + esc(f.name))}${m.warn?.length ? `<p class="ri" style="color:var(--warn)">${esc(m.warn.join(' '))}</p>` : ''}
   <div class="g2">${sel('date', "Date de l'opération *")}${sel('label', 'Nom *')}${sel('amt', 'Montant (avec + ou −)')}${sel('deb', 'Débit')}${sel('cre', 'Crédit')}${sel('vd', 'Date de valeur')}${sel('sug', 'Nom du commerçant')}${sel('bc', 'Catégorie de la banque')}${sel('ref', "Référence de l'opération")}${sel('cur', 'Devise')}${sel('acctNum', 'Numéro de compte')}</div>
   <label class="row" style="margin-top:12px"><input type="checkbox" id="mapFlip" style="width:20px;min-height:20px" ${f.flip ? 'checked' : ''}> Inverser le signe (les dépenses sont en positif dans ce fichier)</label>
   <div class="scroll" style="margin-top:12px"><table class="stbl"><tr><th>Ligne</th><th>Date</th><th>Nom</th><th class="n">Montant lu</th></tr>${f.lines
     .slice(0, 8)
     .map(
       l =>
         `<tr><td>${l.row}</td><td>${l.status === 'ok' ? esc(l.bd) : '<span style="color:var(--dan)">' + esc(l.reason) + '</span>'}</td><td>${esc((l.lbl || (l.cells || [])[m.label] || '').slice(0, 40))}</td><td class="n">${l.status === 'ok' ? esc(fms(l.amt)) : ''}</td></tr>`,
     )
     .join('')}</table></div>
   <p class="sm">${ok.length} ligne${ok.length > 1 ? 's' : ''} lisible${ok.length > 1 ? 's' : ''}, ${bad.length} en erreur.</p>
   <label class="row"><input type="checkbox" id="mapSave" style="width:20px;min-height:20px" checked> Retenir ces colonnes pour les prochains fichiers de ce format</label>
   <div class="sfoot"><button data-close>Annuler</button><button class="pri" id="mapOk">Continuer</button></div>`,
    'Colonnes',
  );
}
// Soldes lus dans les relevés : le dernier connu, et celui de chaque fin de journée
// Le compte de tous les jours est celui des achats : un livret importé après lui ne doit pas
// remplacer son solde
function mainAcct() {
  const n = {};
  TX.forEach(t => {
    if (t.amt < 0 && t.acct && t.acct !== 'cash' && !t.demo && !isTr(t.cat))
      n[t.acct] = (n[t.acct] || 0) + 1;
  });
  return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || null;
}
function keepBal(F) {
  const main = mainAcct();
  F.forEach(f => {
    const b = f.balance;
    if (
      b &&
      b.at &&
      (!b.acct || !main || b.acct === main || (S.bal && b.acct === S.bal.acct)) &&
      (!S.bal || S.bal.src !== 'toi' || b.at > S.bal.at) &&
      (!S.bal || b.at >= S.bal.at)
    )
      S.bal = { ...b, src: 'import' };
    else if (b && b.at && b.acct && b.acct !== S.bal?.acct && b.acct !== main) {
      const a = S.accounts.find(x => x.id === b.acct);
      if (a && (!a.bal || b.at > a.bal.at || (b.at === a.bal.at && a.bal.src !== 'toi')))
        a.bal = { amt: b.amt, at: b.at, src: 'import' };
    }
    S.daybal = E.mergeDayBal(S.daybal, E.dayBal(f)).days;
  });
}
const balNew = F => !demo && F.some(f => E.mergeDayBal(S.daybal, E.dayBal(f)).n > 0);
let _gK = '',
  _gV = [];
function gaps() {
  const k = TX.length + '|' + (S.updatedAt || 0) + '|' + (S.trash || []).length;
  if (_gK === k) return _gV;
  _gK = k;
  const ok = S.audOk || {};
  return (_gV =
    demo || !S.daybal
      ? []
      : E.balGaps(S.daybal, TX, S.trash)
          .map(g => ({ ...g, id: `gap|${g.from}|${g.to}|${g.v}` }))
          .filter(g => !ok[g.id])
          .reverse());
}
const gapDays = g =>
  E.dayDiff(g.to, g.from) < 2
    ? `le ${dShort(g.to)}`
    : `entre le ${dShort(g.from)} et le ${dShort(g.to)}`;
const gapHTML = g => {
  const t = g.dup && BYID.get(g.dup);
  return `<div class="aud" data-id="${esc(g.id)}"><div class="audh"><span class="ic s" style="--c:var(--warn)"><svg><use href="#g-cash"/></svg></span><span class="sp"><b>${t ? `${esc(disp(t))} en double ?` : g.v < 0 ? 'Dépenses manquantes' : 'Entrées manquantes'}</b><small>${esc(cap(gapDays(g)))}</small></span><b class="tn">${esc(fm(Math.abs(g.v)))}</b></div><div class="kv" style="margin:10px 0"><div><span>Solde de la banque</span><b class="tn">${esc(fm(S.daybal[g.acct][g.to]))}</b></div><div><span>Estimé par l'app</span><b class="tn" style="color:var(--warn)">${esc(fm(S.daybal[g.acct][g.to] - g.v))}</b></div></div>${t ? '<p>Sans cette opération, ça tombe juste.</p>' : ''}<div class="row">${t ? '<button class="pri" data-au="gopen">Voir</button>' : '<button class="pri" data-au="gimp">Importer un relevé</button>'}<button class="ghost" data-au="gok">C\'est bon</button></div></div>`;
};
async function doCommit() {
  if (committing || !IMP) return;
  committing = true;
  const b = $('commit');
  if (b) {
    b.disabled = true;
    b.textContent = 'Enregistrement…';
  }
  try {
    demoEnd();
    const r = E.commit(TX, IMP.plan, { imports: S.imports });
    if (r.noop) {
      keepBal(IMP.files || []);
      save();
      toast('Cet import a déjà été validé');
      closeSheet(true);
      IMP = null;
      return;
    }
    tmpAccts.forEach((a, id) => {
      if (!S.accounts.some(x => x.id === id) && r.history.some(t => t.acct === id))
        S.accounts.push(a);
    });
    const before = new Set(TX.map(t => t.id));
    TX = r.history;
    reindex();
    TX.forEach(t => {
      if (!before.has(t.id)) classify(t);
    });
    mirrorTransfers();
    r.record.counts.refunds = autoLink();
    S.imports.push(r.record);
    S.held = S.held.concat(r.held);
    S.wiped = false;
    keepBal(IMP.files || IMP.plan.files || []);
    IMP.plan.files.forEach((f, i) => {
      if (f.sig && !S.profiles[f.sig] && f.map.profile !== 'générique')
        S.profiles[f.sig] = { map: pickMap(f.map), flip: f.flip, acct: f.acct };
    });
    const ok = await save(true);
    r.record.saved = ok;
    if (ok) save();
    closeSheet(true);
    IMP = null;
    showReport(r.record, true);
    buzz([12, 40, 18]);
    render();
  } catch (e) {
    console.error(e);
    buzz([30, 40, 30]);
    noteError(e, 'import');
    toast(
      "L'import s'est arrêté, rien n'a été ajouté",
      IMP ? { label: 'Réessayer', fn: doCommit } : undefined,
    );
  } finally {
    committing = false;
  }
}
function showReport(rec, fresh) {
  const c = rec.counts || {},
    nChk = TX.filter(t => t.createdBy === rec.id && toCheck(t)).length,
    end = (rec.files || [])
      .map(f => f.to || '')
      .sort()
      .pop(),
    lag = fresh && bankLate(),
    // Un vieux relevé n'a rien à attendre du week-end
    late = lag && end >= dkey(addD(lag.from, -5)) ? lag : null;
  openSheet(
    `${HEAD(fresh ? 'Import terminé' : "Rapport d'import")}<p>${esc(new Date(rec.at).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }))} · ${esc((rec.files || []).map(f => f.name).join(', '))}</p>
   <div class="kg">${[
     ['Ajoutées', c.added || 0],
     ['Déjà présentes', (c.attached || 0) + (c.enriched || 0)],
     ['Saisies rattachées', c.linked || 0],
     ['Mises à jour', c.updated || 0],
     ['À vérifier', c.held || 0],
     ['Ignorées ou invalides', (c.ignored || 0) + (c.skipped || 0)],
   ]
     .filter((k, i) => !i || k[1])
     .map(k => `<div class="k"><small>${k[0]}</small><b>${k[1]}</b></div>`)
     .join('')}</div>
   ${(rec.files || []).map(f => `<p class="sm mut">${esc(f.name)} : ${f.rows ?? '?'} lignes${f.from ? ', ' + esc(dShort(f.from)) + ' → ' + esc(dShort(f.to)) : ''}</p>`).join('')}
   ${
     fresh && Object.keys(S.daybal || {}).length
       ? (() => {
           const n = gaps().length;
           return `<p class="sm"${n ? ' style="color:var(--warn)"' : ''}>${n ? `${n} écart${n > 1 ? 's' : ''} entre le solde de ta banque et tes opérations.` : 'Solde vérifié : tes opérations collent à celui de ta banque.'}</p>`;
         })()
       : ''
   }
   <p class="sm">${rec.saved === false ? '<b style="color:var(--dan)">Enregistrement non confirmé : garde la page ouverte et réessaie depuis la barre d\'erreur.</b>' : rec.status === 'annulé' ? 'Import annulé.' : ''}</p>
   ${late ? `<p class="sm mut">${esc(lateText(late))}</p>${phoneCan('reminders') && !phoneSet.imports ? `<button class="soft" data-rep="rem">Me le rappeler ${dayName(late.ready)}</button>` : ''}` : ''}
   <div class="row" style="margin-top:12px">${rec.status !== 'annulé' ? `<button class="pri" data-rep="see">Voir les nouvelles (${c.added || 0})</button>${nChk ? `<button data-rep="chk">Catégories à vérifier (${nChk})</button>` : ''}${c.held ? `<button data-rep="held">Revoir les ${c.held} en attente</button>` : ''}<button class="dan" data-rep="undo">Annuler cet import</button>` : ''}</div>`,
    'Rapport',
  );
  sh.querySelectorAll('[data-rep]').forEach(
    b =>
      (b.onclick = async () => {
        const a = b.dataset.rep;
        if (a === 'rem') {
          b.disabled = true;
          if (await phoneSwitch('imports', true)) {
            b.remove();
            toast(`Rappel ${dayName(late.ready)} à 18:00`);
          } else {
            b.disabled = false;
            toast(NO_REMIND);
          }
          return;
        }
        closeSheet(true);
        if (a === 'see') showList({ imp: rec.id, status: 'new' });
        if (a === 'chk') showList({ imp: rec.id, status: 'check' });
        if (a === 'held') location.hash = '#imports';
        if (a === 'undo') undoImport(rec.id);
      }),
  );
}
function undoImport(id) {
  const rec = S.imports.find(m => m.id === id);
  if (!rec) return;
  const pv = E.undoPreview(TX, id, rec);
  openSheet(
    `${HEAD('Annuler cet import')}<ul><li>${pv.remove.length} opération${pv.remove.length > 1 ? 's' : ''} retirée${pv.remove.length > 1 ? 's' : ''} (vers la corbeille)</li>${pv.keep.length ? `<li>${pv.keep.length} gardée${pv.keep.length > 1 ? 's' : ''}, ${pv.keep.length > 1 ? 'présentes' : 'présente'} dans un autre import ou ${pv.keep.length > 1 ? 'saisies' : 'saisie'} par toi</li>` : ''}${pv.restore.length ? `<li>${pv.restore.length} saisie${pv.restore.length > 1 ? 's' : ''} à la main, ${pv.restore.length > 1 ? 'remises' : 'remise'} comme avant</li>` : ''}${pv.conflicts.length ? `<li><b>${pv.conflicts.length} modifiée${pv.conflicts.length > 1 ? 's' : ''} par toi après l'import</b></li>` : ''}</ul>
   ${pv.conflicts.length ? `<label class="row"><input type="checkbox" id="rmEd" style="width:20px;min-height:20px"> Retirer aussi celles que j'ai modifiées (sinon elles restent, marquées « import annulé »)</label>` : ''}
   <div class="sfoot"><button data-close>Garder</button><button class="pri dan" id="undoOk">Annuler l'import</button></div>`,
    "Annuler l'import",
  );
  $('undoOk').onclick = async () => {
    const r = E.undo(TX, id, rec, { removeEdited: $('rmEd')?.checked });
    TX = r.history;
    reindex();
    S.trash = r.trash.concat(S.trash).slice(0, 800);
    S.held = S.held.filter(h => h.imp !== id);
    rec.status = 'annulé';
    rec.undoneAt = Date.now();
    closeSheet(true);
    await save(true);
    render();
    toast(`Import annulé : ${r.trash.length} retirée${r.trash.length > 1 ? 's' : ''}`);
  };
}

function resolveHeld(i, dec) {
  const h = S.held[i];
  if (!h) return;
  const p = {
    items: [
      {
        fi: 0,
        li: 0,
        row: h.line.row,
        status: h.status,
        target: h.cands[0],
        cands: h.cands,
        decision: dec,
        fields: [],
      },
    ],
    files: [{ name: h.file, fp: h.fp, lines: [h.line], map: { profile: '' }, enc: '' }],
    token: 'held-' + Date.now() + Math.random(),
  };
  const r = E.commit(TX, p, { imports: [], id: h.imp });
  const before = new Set(TX.map(t => t.id));
  TX = r.history;
  reindex();
  TX.forEach(t => {
    if (!before.has(t.id)) classify(t);
  });
  mirrorTransfers();
  autoLink();
  S.held.splice(i, 1);
  const rec = S.imports.find(m => m.id === h.imp);
  if (rec) {
    rec.counts.held = Math.max(0, (rec.counts.held || 1) - 1);
    ['added', 'attached', 'linked', 'updated', 'ignored'].forEach(
      k => (rec.counts[k] = (rec.counts[k] || 0) + (r.record.counts[k] || 0)),
    );
  }
  save();
  render();
}
