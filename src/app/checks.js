// Contrôle : l'app relit toutes tes opérations et sort celles qui clochent ; Claude vérifie
// les cas douteux (internet si branché).
// Rien n'est corrigé sans toi, et « C'est bon » est retenu.
const _dc = new Map(),
  dictOf = t => {
    if (merName(t) || t.amt >= 0 || interOf(t)?.blind) return '';
    const l = sugOk(t.sug) || t.lbl || '';
    let v = _dc.get(l);
    if (v === undefined) {
      const cl = clean(l);
      v = '';
      for (const [re, c] of DICT)
        if (re.test(cl)) {
          v = c;
          break;
        }
      if (_dc.size > 20000) _dc.clear();
      _dc.set(l, v);
    }
    return v;
  };
const MAXA = {
  boulangerie: 6000,
  cafe: 5000,
  fastfood: 9000,
  cantine: 5000,
  tabac: 9000,
  parking: 15000,
  trott: 4000,
  vtc: 15000,
  tc: 12000,
  bar: 20000,
  boite: 25000,
  coiffeur: 20000,
  cine: 9000,
};
const HRS = {
  boite: [[7, 20], "une boîte n'ouvre pas à cette heure"],
  boulangerie: [[22, 29], 'une boulangerie est fermée à cette heure'],
  coiffeur: [[22, 30], 'un coiffeur est fermé à cette heure'],
  cantine: [[17, 30], 'pas une heure de cantine'],
};
let _dK = '',
  _dV = [];
function doubts() {
  const k = TX.length + '|' + (S.updatedAt || 0);
  if (_dK === k) return _dV;
  const from = dkey(addD(new Date(), -400)),
    by = new Map(),
    out = [],
    vu = new Set(),
    ok = S.audOk || {},
    push = (kind, L, cat, why) => {
      const id =
        kind +
        '|' +
        nkey(L[0]) +
        '|' +
        L[0].cat +
        '|' +
        (cat || '') +
        (kind === 'dbl' || kind === 'amt' || kind === 'hr' ? '|' + L[0].id : '');
      if (!ok[id] && !L.some(t => vu.has(t.id))) {
        L.forEach(t => vu.add(t.id));
        out.push({
          id,
          kind,
          ids: L.map(t => t.id),
          cat,
          why,
          v: L.reduce((a, t) => a - t.amt, 0),
        });
      }
    };
  for (const t of TX) {
    if (
      t.demo ||
      t.amt >= 0 ||
      isTr(t.cat) ||
      t.cat === 'vir_pote' ||
      t.cat === 'a_classer' ||
      isCash(t) ||
      E.effDate(t) < from ||
      /^\s*(vir|virement)\b/i.test(t.lbl || '')
    )
      continue;
    const q = nkey(t);
    (by.get(q) || by.set(q, []).get(q)).push(t);
  }
  for (const L of by.values()) {
    const g = isAgg(L[0]) || interOf(L[0])?.blind;
    const d = dictOf(L[0]);
    if (d && !g) {
      const B = L.filter(t => t.cat !== d && grp(t.cat) !== grp(d) && !t.splits?.length),
        u = B.filter(t => t.userCat).length;
      if (B.length && u < 2) push('dict', B, d, `le libellé ressemble à « ${CAT[d].n} »`);
    }
    if (!g && L.length >= 3) {
      const uc = {},
        c = {};
      L.forEach(t => {
        c[t.cat] = (c[t.cat] || 0) + 1;
        if (t.userCat) uc[t.cat] = (uc[t.cat] || 0) + 1;
      });
      const top = Object.entries(Object.keys(uc).length ? uc : c).sort((a, b) => b[1] - a[1]),
        m = top[0];
      if (m && Object.keys(c).length > 1) {
        const O = L.filter(
          t =>
            t.cat !== m[0] && !t.splits?.length && (!t.userCat || (c[t.cat] === 1 && c[m[0]] >= 4)),
        );
        if (O.length && O.length < L.length * 0.5) {
          const q = {};
          O.forEach(t => (q[t.cat] = q[t.cat] || []).push(t));
          Object.values(q).forEach(o =>
            push('mix', o, m[0], `${c[m[0]]} autres paiements ici sont en « ${CAT[m[0]].n} »`),
          );
        }
      }
    }
    for (const t of L) {
      const mx = MAXA[t.cat];
      if (mx && -t.amt > mx && !t.userCat)
        push('amt', [t], '', `${f0(-t.amt)}, beaucoup pour « ${CAT[t.cat].n} »`);
      if (!t.noTime && !t.userCat && HRS[t.cat]) {
        const h = +t.d.slice(11, 13),
          [[a, b], w] = HRS[t.cat];
        if ((h >= a && h < b) || (h + 24 >= a && h + 24 < b))
          push('hr', [t], '', `payé à ${h} h : ${w}`);
      }
    }
    const S2 = L.filter(t => -t.amt >= 1500).sort((a, b) => a.d.localeCompare(b.d));
    for (let i = 1; i < S2.length; i++) {
      const a = S2[i - 1],
        b = S2[i];
      if (
        a.amt === b.amt &&
        E.effDate(a) === E.effDate(b) &&
        !a.refundedBy?.length &&
        !b.refundedBy?.length &&
        !['tc', 'train', 'concert', 'cine', 'sport_event', 'avion'].includes(b.cat)
      )
        push('dbl', [b], '', `même montant deux fois le ${dShort(E.effDate(b))}`);
    }
  }
  _dK = k;
  return (_dV = out.sort((a, b) => b.v - a.v));
}
let AUD = { busy: false, step: '', pct: 0, extra: [], res: {}, ctl: null, done: null };
// Le contrôle terminé reste lisible après un redémarrage.
const audKeep = () => {
  S.aud = { extra: AUD.extra, res: AUD.res, done: AUD.done };
  save();
};
function audLoad() {
  if (AUD.busy) return;
  const o = S.aud || {},
    ok = x => !x || !!CAT[x];
  AUD.extra = (Array.isArray(o.extra) ? o.extra : []).filter(
    x => Array.isArray(x?.ids) && x.ids.length && CAT[x.cat] && CAT[x.from],
  );
  AUD.res = Object.fromEntries(
    Object.entries(o.res || {}).filter(
      ([, r]) => r && ok(r.cat) && (!r.src || (Array.isArray(r.src) && r.src.every(siteOf))),
    ),
  );
  AUD.done = o.done || null;
}
const audAll = () => {
  const D = doubts(),
    ids = new Set(D.flatMap(o => o.ids)),
    ok = S.audOk || {};
  return [
    ...D,
    ...AUD.extra.filter(
      o =>
        !ok[o.id] &&
        o.ids.every(i => {
          const t = BYID.get(i);
          return t && t.cat === o.from;
        }) &&
        !o.ids.some(i => ids.has(i)),
    ),
  ].filter(o => !AUD.res[o.id]?.ok);
};
const audWhere = () => {
  if (!ov.hidden && sh.querySelector('#audL')) audDraw();
  else if (view === 'trier') renderTriage();
};
// 1. Claude relit la liste compacte commerçant -> catégorie et sort ce qui sonne faux ; 2. les
// suspects sont vérifiés un par un, avec preuves
async function audRun(again) {
  if (AUD.busy || !sample || demo) return;
  const ctl = new AbortController(),
    job = jobStart('aud', again),
    sig = { signal: ctl.signal, run: job.run },
    old = AUD;
  AUD = {
    ...AUD,
    busy: true,
    ctl,
    extra: [],
    res: {},
    pct: 4,
    step: 'Relecture de tes commerçants',
    done: null,
  };
  audDraw();
  try {
    const from = dkey(addD(new Date(), -400)),
      M = new Map();
    TX.forEach(t => {
      if (
        t.amt >= 0 ||
        t.demo ||
        isCash(t) ||
        !recatOk(t) ||
        t.cat === 'vir_pote' ||
        t.cat === 'a_classer' ||
        E.effDate(t) < from ||
        (interOf(t)?.blind && !merName(t))
      )
        return;
      const k = nkey(t) + '|' + t.cat;
      (M.get(k) || M.set(k, []).get(k)).push(t);
    });
    const G = [...M.values()].sort((a, b) => b.length - a.length).slice(0, 360);
    let n = 0;
    for (let i = 0; i < G.length; i += 120) {
      const ch = G.slice(i, i + 120);
      AUD.step = `Relecture : ${Math.min(G.length, i + 120)} commerçants sur ${G.length}`;
      AUD.pct = 6 + Math.round((44 * i) / G.length);
      audWhere();
      const r = await ask(
        `Tu contrôles le classement des dépenses d'un jeune en France. Chaque ligne : numéro | libellé | nom donné par lui | nombre | montant médian | heures | catégorie actuelle | qui l'a choisie. Trouve UNIQUEMENT les lignes où la catégorie est très probablement fausse (le commerce est clairement autre chose, le montant ou l'heure ne colle pas). Une catégorie choisie par lui (« lui ») n'est fausse que si c'est flagrant. Ne signale pas les nuances (bar ou brasserie), ni ce que tu ne connais pas. ${TWO_NAMES} Aucune erreur = tableau vide, c'est une bonne réponse.\nRéponds UNIQUEMENT avec un tableau JSON, 12 lignes max : {"i": numéro, "cat": "id de la bonne catégorie", "conf": 0 à 1, "why": "raison en 10 mots max"}.\nIds autorisés :\n${catList()}\n${ch
          .map((L, j) => {
            const a = L.map(t => -t.amt).sort((x, y) => x - y)[L.length >> 1],
              h = hourBand(L.filter(t => !t.noTime).map(t => +t.d.slice(11, 13)));
            return `${j} | ${aiLabel(L[0])} | ${nmSafe(L[0]) || '-'} | ${L.length} | ${(a / 100).toFixed(2)} | ${h || '-'} | ${L[0].cat} (${CAT[L[0].cat].n}) | ${L.some(t => t.userCat) ? 'lui' : 'auto'}`;
          })
          .join('\n')}`,
        { ...sig, cache: false },
        'enquete',
        () => [
          'controler',
          {
            lignes: ch.map(L => ({
              libelle: aiLabel(L[0]),
              nom: nmSafe(L[0]),
              nombre: L.length,
              montant: L.map(t => -t.amt).sort((x, y) => x - y)[L.length >> 1] / 100,
              heures: hourBand(L.filter(t => !t.noTime).map(t => +t.d.slice(11, 13))),
              categorie: `${L[0].cat} (${CAT[L[0].cat].n})`,
              choisie_par: L.some(t => t.userCat) ? 'lui' : 'auto',
            })),
            categories: taskCats(),
          },
        ],
      );
      (Array.isArray(r) ? r : r?.items || []).slice(0, 12).forEach(o => {
        const L = ch[+o?.i];
        if (
          !L ||
          !CAT[o.cat] ||
          o.cat === 'a_classer' ||
          o.cat === L[0].cat ||
          grp(o.cat) === 'revenus' ||
          isTr(o.cat) ||
          (+o.conf || 0) < 0.6
        )
          return;
        const y = ground(
          L[0],
          { name: '', what: '', why: String(o.why || '').slice(0, 90), conf: +o.conf || 0 },
          { hint: hintSan(L[0]) },
        );
        if (y.conf < 0.6) return;
        AUD.extra.push({
          id: 'ia|' + nkey(L[0]) + '|' + L[0].cat + '|' + o.cat,
          kind: 'ia',
          from: L[0].cat,
          ids: L.map(t => t.id),
          cat: o.cat,
          why: y.why,
          v: L.reduce((a, t) => a - t.amt, 0),
        });
        n++;
      });
    }
    audKeep();
    const T0 = audAll()
        .filter(o => o.kind !== 'dbl')
        .slice(0, 24),
      web = webOn();
    let k = 0;
    for (let i = 0; i < T0.length; i += 8) {
      const ch = T0.slice(i, i + 8),
        R1 = ch.map(o => BYID.get(o.ids[0])),
        pages = [],
        seen = new Map();
      AUD.step = `Vérification ${Math.min(T0.length, i + 8)} sur ${T0.length}`;
      AUD.pct = 52 + Math.round((46 * i) / T0.length);
      audWhere();
      const r = await ask(
        `Tu vérifies des classements douteux de dépenses en France. Pour chaque ligne, trouve ce qu'est vraiment le commerce, puis dis si la catégorie actuelle est juste. ${ctxRules(web)}\n${KNOWN}\n${knownLines(R1, 30)}\nRéponds UNIQUEMENT avec un tableau JSON, une ligne par numéro : {"i": numéro, "ok": true si la catégorie actuelle est juste, "cat": "id de la bonne catégorie", "conf": 0 à 1, "what": "ce que c'est, 5 mots max", "why": "raison en 10 mots max", "src": ["adresse de page qui parle de ce commerce, 1 max"]}.\nIds autorisés :\n${catList()}\nLignes (numéro | libellé | montant | contexte | catégorie actuelle | doute) :\n${ch
          .map((o, j) => {
            const t = R1[j];
            return `${j} | ${aiLabel(t)} | ${(t.amt / 100).toFixed(2)} | ${ctxOf(t)} | ${t.cat} (${CAT[t.cat].n}) | ${o.why}${o.cat ? ', plutôt ' + o.cat + ' ?' : ''}`;
          })
          .join('\n')}`,
        {
          ...sig,
          cache: false,
          ...(web
            ? {
                tools: [
                  webTool(
                    10,
                    q => {
                      AUD.step = 'Recherche : ' + q;
                      audWhere();
                    },
                    L =>
                      L.forEach(x => {
                        pages.push(x.title + ' ' + x.text);
                        siteOf(x.url) && seen.set(x.url, 1);
                      }),
                  ),
                ],
              }
            : {}),
        },
        'enquete',
        () => {
          const { operations, ...rest } = taskOps(R1, 30);
          return [
            'verifier',
            {
              ...rest,
              lignes: operations.map((o, j) => ({
                ...o,
                categorie: `${R1[j].cat} (${CAT[R1[j].cat].n})`,
                doute: ch[j].why + (ch[j].cat ? `, plutôt ${ch[j].cat} ?` : ''),
              })),
            },
          ];
        },
      );
      (Array.isArray(r) ? r : r?.items || []).forEach(o => {
        const q = ch[+o?.i],
          t = R1[+o?.i];
        if (!q || !t) return;
        const g = ground(
            t,
            {
              name: '',
              nc: 0,
              what: String(o.what || '').slice(0, 60),
              why: String(o.why || '').slice(0, 100),
              conf: Math.max(0, Math.min(1, +o.conf || 0)),
            },
            { hint: hintSan(t), pages },
          ),
          c = CAT[o.cat] && o.cat !== 'a_classer' && grp(o.cat) !== 'revenus' ? o.cat : '';
        const same = o.ok === true || c === t.cat;
        if (same && g.conf >= 0.7) {
          AUD.res[q.id] = { ok: true };
          k++;
          return;
        }
        /* Soupçon de Claude qu'il n'arrive pas à prouver lui-même : on n'en parle pas ; une incohérence visible dans tes opérations garde sa correction */ const cc =
          !same && g.conf >= 0.6 ? c : '';
        if (!cc && q.kind === 'ia') {
          AUD.res[q.id] = { ok: true };
          return;
        }
        if ((q.kind === 'mix' || q.kind === 'dict') && cc !== q.cat) return;
        AUD.res[q.id] = {
          cat: cc,
          why: [g.what, g.why].filter(Boolean).join(', '),
          src: (Array.isArray(o.src) ? o.src : [o.src]).filter(u => seen.has(u)).slice(0, 1),
          web: pages.length > 0,
        };
      });
      audKeep();
    }
    AUD.step = 'Noms à regrouper';
    audWhere();
    await sameScan(true);
    AUD.done = { n: G.length, ok: k, at: Date.now() };
  } catch (e) {
    if (!AUD.extra.length && !Object.keys(AUD.res).length)
      AUD = { ...AUD, extra: old.extra, res: old.res, done: old.done };
    if (!(e?.code === 'cancelled' || e?.name === 'AbortError'))
      toast(
        e?.code === 'not_granted'
          ? 'Accès à Claude refusé'
          : e?.code === 'rate_limited'
            ? 'Claude est occupé, réessaie dans un moment'
            : "Claude n'a pas pu répondre",
      );
  } finally {
    AUD.busy = false;
    AUD.pct = 0;
    jobEnd('aud');
    audKeep();
    audWhere();
    if (view === 'trier' && ov.hidden) renderTriage();
    if (AUD.done && ov.hidden) {
      const n = audAll().length + sameProps().length;
      toast(
        n ? `${n} chose${n > 1 ? 's' : ''} à vérifier` : "Rien d'anormal trouvé",
        n ? { label: 'Voir', fn: audSheet } : undefined,
      );
    }
  }
}
function audSheet() {
  openSheet(`${HEAD('Contrôle')}<div id="audL"></div>`, 'Contrôle');
  audDraw();
  sh.querySelector('#audL').onclick = audClick;
}
function audDraw() {
  const b = sh.querySelector('#audL');
  if (!b || ov.hidden) return;
  const L = audAll(),
    can = sample && S.ia !== false && !demo;
  b.innerHTML = `${AUD.busy ? `<div class="aibox busy" style="margin-top:0" aria-live="polite"><div class="row" style="flex-wrap:nowrap"><span class="aiic spin"><svg class="i"><use href="#i-spark"/></svg></span><div class="sp" style="min-width:0"><b>Claude contrôle…</b><small class="ell">${esc(AUD.step)}</small></div><button class="ghost" data-au="stop">Stop</button></div><div class="prog sh"><i style="width:${AUD.pct}%"></i></div></div>` : can ? `<button class="aigo" data-au="go" style="margin-top:0"><svg class="i"><use href="#i-spark"/></svg><span class="sp">${AUD.done ? 'Recontrôler avec Claude' : 'Tout contrôler avec Claude'}</span></button>${AUD.done ? `<p class="sm mut">${AUD.done.n} commerçants relus${AUD.done.ok ? `, ${AUD.done.ok} doute${AUD.done.ok > 1 ? 's' : ''} levé${AUD.done.ok > 1 ? 's' : ''}` : ''}.</p>` : ''}` : ''}
   ${gaps().slice(0, 12).map(gapHTML).join('')}${sameProps().map(sameHTML).join('')}${
     L.length
       ? L.slice(0, 40)
           .map(o => {
             const t = BYID.get(o.ids[0]),
               r = AUD.res[o.id] || {},
               c = r.cat || (AUD.res[o.id] ? '' : o.cat),
               n = o.ids.length;
             return `<div class="aud" data-id="${esc(o.id)}"><button class="audh" data-au="open">${cic(t.cat, 's')}<span class="sp"><b>${esc(disp(t))}</b><small>${esc(CAT[t.cat].n)}${n > 1 ? ` · ${n} paiements` : ' · ' + esc(dShort(E.effDate(t)))}</small></span><b class="tn">${esc(fm(o.v))}</b></button><p>${esc(cap(r.why || o.why))}${(r.src || []).map(u => ` <a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(siteOf(u))}</a>`).join('')}</p><div class="row">${c ? `<button class="pri" data-au="fix" data-c="${esc(c)}">Mettre ${esc(CAT[c].n)}</button>` : o.kind === 'dbl' ? '' : '<button data-au="pick">Choisir…</button>'}<button class="ghost" data-au="ok">C'est bon</button></div></div>`;
           })
           .join('') +
         (L.length > 40 ? `<p class="sm mut">Encore ${L.length - 40} après celles-ci.</p>` : '')
       : AUD.busy || gaps().length || sameProps().length
         ? ''
         : `<p class="mut" style="text-align:center;margin:22px 0">Rien d'anormal.</p>`
   }`;
}
function audFix(o, c) {
  const L = o.ids.map(i => BYID.get(i)).filter(Boolean),
    undo = catSnap(L);
  L.forEach(t => setCat(t, c));
  holdOthers(L);
  save();
  audDraw();
  renderTx(true);
  badges();
  toast(`${disp(L[0])} → ${CAT[c].n}${L.length > 1 ? ' (' + L.length + ')' : ''}`, {
    label: 'Annuler',
    fn: () => {
      undo();
      save();
      audWhere();
      renderTx(true);
    },
  });
}
function audClick(e) {
  const b = e.target.closest('[data-au]');
  if (!b) return;
  const k = b.dataset.au;
  if (k === 'go') {
    audRun();
    return;
  }
  if (k === 'stop') {
    AUD.ctl?.abort();
    return;
  }
  if (k === 'sopen' || k === 'sno') {
    const p = sameProps().find(x => x.id === b.closest('.aud')?.dataset.id);
    if (p) k === 'sno' ? sameNo(p) : sheetOver(() => sameSheet(p.id), audSheet);
    return;
  }
  if (k[0] === 'g') {
    const g = gaps().find(x => x.id === b.closest('.aud')?.dataset.id);
    if (!g) return;
    if (k === 'gopen') {
      detailFrom(g.dup, audSheet);
    } else if (k === 'gimp') {
      closeSheet(true);
      $('fileIn').click();
    } else {
      S.audOk = { ...(S.audOk || {}), [g.id]: Date.now() };
      save();
      _gK = '';
      audDraw();
      toast('Noté', {
        label: 'Annuler',
        fn: () => {
          delete S.audOk[g.id];
          save();
          _gK = '';
          audWhere();
        },
      });
    }
    return;
  }
  const o = audAll().find(x => x.id === b.closest('.aud')?.dataset.id);
  if (!o) return;
  if (k === 'open') {
    detailFrom(o.ids[0], audSheet);
  } else if (k === 'fix') audFix(o, b.dataset.c);
  else if (k === 'ok') {
    S.audOk = { ...(S.audOk || {}), [o.id]: Date.now() };
    save();
    audDraw();
    toast('Noté', {
      label: 'Annuler',
      fn: () => {
        delete S.audOk[o.id];
        save();
        audWhere();
      },
    });
  } else if (k === 'pick') {
    const t = BYID.get(o.ids[0]);
    sheetOver(() => catPick(t.cat, c => audFix(o, c), { inc: false, title: disp(t) }), audSheet);
  }
}
function audBtn() {
  if (demo || !TX.length) return '';
  const n = audAll().length + gaps().length + sameProps().length;
  return `<button class="audb" id="audGo"><span class="ic s" style="--c:${n ? 'var(--warn)' : 'var(--pos)'}"><svg><use href="#i-search"/></svg></span><span class="sp"><b>${AUD.busy ? 'Claude contrôle…' : n ? `${n} chose${n > 1 ? 's' : ''} à vérifier` : 'Contrôler mes opérations'}</b></span><svg class="i"><use href="#i-r"/></svg></button>`;
}
document.addEventListener('click', e => {
  if (e.target.closest('#audGo')) audSheet();
});
let triCtl = null,
  triStep = '',
  triPct = 0,
  triN = 0;
const agoM = ts => {
  const m = Math.round((Date.now() - ts) / 60000);
  return m < 1
    ? "à l'instant"
    : m < 60
      ? `il y a ${m} min`
      : m < 1440
        ? `il y a ${Math.round(m / 60)} h`
        : 'le ' + new Date(ts).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
};
function aiBox(L) {
  if (!sample || !S.ia || demo) return '';
  const pend = new Set(L.filter(t => !t.aiAt).map(aiKey)).size,
    did = L.some(t => t.aiAt),
    last = S.triLast;
  if (triBusy)
    return `<div class="aibox busy" aria-live="polite"><div class="row" style="flex-wrap:nowrap"><span class="aiic spin"><svg class="i"><use href="#i-spark"/></svg></span><div class="sp"><b>Claude analyse…</b><small>${esc(triStep)}</small></div><button class="ghost" id="triStop">Stop</button></div><div class="prog sh"><i style="width:${triPct}%"></i></div></div>`;
  if (pend)
    return `<button class="aigo" id="triAI"><svg class="i"><use href="#i-spark"/></svg><span class="sp">${did ? 'Analyser les nouvelles' : 'Analyser avec Claude'}</span><span class="cnt">${pend}</span></button>`;
  if (did)
    return `<div class="aibox done"><div class="row" style="flex-wrap:nowrap"><span class="aiic"><svg class="i"><use href="#i-check"/></svg></span><div class="sp"><b>Analysé par Claude</b><small>${last ? esc(agoM(last.at)) + ' · ' + last.got + ' proposition' + (last.got > 1 ? 's' : '') : ''}</small></div><button class="ib ghost" id="triRe" aria-label="Relancer l'analyse"><svg class="i"><use href="#i-redo"/></svg></button></div></div>`;
  return '';
}
async function aiAll(force, again) {
  const L = triList();
  if (!L.length || triBusy) return;
  const job = jobStart('tri', again, force),
    per = new Map();
  L.forEach(t => {
    if (t.aiAt && !(force && t.aiAt < job.at)) return;
    const k = aiKey(t);
    if (!per.has(k)) per.set(k, t);
  });
  const reps = [...per.values()];
  if (!reps.length) {
    jobEnd('tri');
    return;
  }
  triBusy = true;
  triCtl = new AbortController();
  const sig = { signal: triCtl.signal, run: job.run },
    n = reps.length;
  let done = 0,
    got = 0;
  const mark = list => {
    const at = Date.now(),
      ks = new Map(list.map(t => [aiKey(t), t]));
    triList().forEach(t => {
      const rep = ks.get(aiKey(t));
      if (!rep) return;
      t.aiAt = at;
      if (rep !== t && rep.ai && !t.userCat) {
        t.ai = { ...rep.ai };
        classify(t);
      }
    });
  };
  const err = e =>
    toast(
      e?.code === 'cancelled' || e?.name === 'AbortError'
        ? 'Analyse arrêtée'
        : e?.code === 'not_granted'
          ? 'Accès à Claude refusé'
          : e?.code === 'rate_limited'
            ? 'Claude est occupé, réessaie dans un moment'
            : "Claude n'a pas pu répondre",
    );
  try {
    const chunks = [];
    for (let i = 0; i < n; i += 50) chunks.push(reps.slice(i, i + 50));
    const step = async () => {
      const chunk = chunks.shift();
      if (!chunk) return;
      triStep = `Classement · ${done}/${n} commerçant${n > 1 ? 's' : ''}`;
      renderTriage();
      const g = await aiCategorize(chunk, sig);
      got += g;
      done += chunk.length;
      triPct = Math.round(8 + (done / n) * 62);
      mark(chunk);
      save();
      await step();
    };
    // Le premier lot seul : les suivants, trois à la fois sur le relais, relisent ses catégories
    // déjà en cache
    if (sample.task && chunks.length > 1) {
      const rest = chunks.splice(1);
      await step();
      chunks.push(...rest);
      try {
        await Promise.all([step(), step(), step()]);
      } catch (e) {
        chunks.length = 0;
        triCtl.abort();
        throw e;
      }
    } else await step();
    const hard = reps
      .filter(t => !t.userCat && t.amt < 0 && (!t.ai || !CAT[t.ai.cat] || t.ai.conf < 0.6))
      .slice(0, 40);
    if (hard.length) {
      triStep = `Enquête sur ${hard.length} nom${hard.length > 1 ? 's' : ''} bizarre${hard.length > 1 ? 's' : ''}`;
      triPct = 78;
      renderTriage();
      try {
        got += await aiInvestigate(hard, sig);
        mark(hard);
      } catch (e) {
        if (['not_granted', 'cancelled'].includes(e?.code) || e?.name === 'AbortError') throw e;
      }
    }
    triPct = 100;
    S.triLast = { at: Date.now(), n, got };
    triBusy = false;
    jobEnd('tri');
    save();
    renderTriage();
    if (view !== 'trier')
      toast(`Claude a fini, ${got} proposition${got > 1 ? 's' : ''}`, {
        label: 'Voir',
        fn: () => (location.hash = '#trier'),
      });
  } catch (e) {
    triBusy = false;
    jobEnd('tri');
    if (done) S.triLast = { at: Date.now(), n: done, got };
    save();
    renderTriage();
    err(e);
  }
}
const webQ = t =>
  'https://www.google.com/search?q=' +
  encodeURIComponent(
    t.ai?.q ||
      bankNames(t)
        .join(' ')
        .replace(/\b(sumup|ztl|zettle|sq|paypal|stripe|payplug|nayax)\b\s*\*?/g, '')
        .trim() ||
      disp(t),
  );
