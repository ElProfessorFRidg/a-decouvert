// Un même commerçant sous plusieurs noms (« Claude.ai » puis « Anthropic ») : Claude les repère,
// l'app propose, tu coches. Seuls le nom affiché et les totaux changent, jamais la catégorie.
function sameRows(ok = () => true) {
  const M = new Map();
  for (const t of TX) {
    if (
      t.demo ||
      t.amt >= 0 ||
      isTr(t.cat) ||
      t.cat === 'vir_pote' ||
      isCash(t) ||
      interOf(t)?.blind ||
      /^\s*(vir|virement)\b/i.test(t.lbl || '') ||
      /\[(PERSONNE|IBAN)\]/.test(aiLabel(t))
    )
      continue;
    const k = sameKey(t);
    if (k.length < 4 || !ok(k)) continue;
    const n = disp(t),
      id = lettersOf(n) || k,
      r = M.get(id) || M.set(id, { n, t, keys: new Set(), c: 0, v: 0, imp: false }).get(id);
    r.keys.add(k);
    r.c++;
    r.v -= t.amt;
    r.imp ||= t.src === 'import';
    if (t.d > r.t.d) r.t = t;
  }
  return [...M.values()].sort((a, b) => b.c - a.c);
}
const sameId = keys => 'same|' + [...keys].sort().join('|');
const sameRowsOf = p => {
  const K = new Set(p.keys);
  return sameRows(k => K.has(k));
};
let _spK = '',
  _spV = [];
function sameProps() {
  const k = TX.length + '|' + (S.updatedAt || 0);
  if (_spK === k) return _spV;
  _spK = k;
  return (_spV = demo
    ? []
    : Object.entries(S.sameP || {})
        .filter(([id, p]) => Array.isArray(p?.keys) && !S.audOk?.[id])
        .map(([id, p]) => ({ ...p, id, rows: sameRowsOf(p) }))
        .filter(p => p.rows.length > 1));
}
let sameBusy = false,
  sameWait = 0;
// Une demande par import qui apporte un nouveau commerçant, pas à chaque enregistrement
async function sameScan(force) {
  if (sameBusy || !sample || !S.ia || demo || (!force && S.autoNames === false)) return;
  if (!force && Date.now() < sameWait) return;
  const seen = S.sameSeen || {},
    R = sameRows().slice(0, 300);
  if (R.length < 2 || (!force && !R.some(r => r.imp && [...r.keys].some(k => !seen[k])))) return;
  sameBusy = true;
  const old = new Set(sameProps().map(p => p.id));
  try {
    const L = R.map(r => ({
        nom: nmSafe(r.t) || r.t.ai?.name || '',
        libelle: aiLabel(r.t),
        nombre: r.c,
        categorie: CAT[r.t.cat].n,
      })),
      r = await ask(
        `Relevés bancaires d'un jeune en France. Chaque ligne : numéro | nom | libellé | nombre de paiements | catégorie. Trouve les lignes qui désignent le MÊME commerçant sous des noms différents. ${SAME_RULES} Réponds UNIQUEMENT avec un tableau JSON, un objet par groupe : {"l": [numéros des lignes, au moins 2], "nom": "nom à garder, le plus connu du public", "why": "raison en 8 mots max", "conf": 0 à 1}. Tableau vide s'il n'y en a pas.\n${L.map((x, i) => `${i} | ${x.nom || '-'} | ${x.libelle} | ${x.nombre} | ${x.categorie}`).join('\n')}`,
        { cache: false },
        'groupe',
        () => ['regrouper', { commerces: L }],
      ),
      P = {},
      used = new Set();
    (Array.isArray(r) ? r : r?.items || []).forEach(o => {
      const G = [...new Set(Array.isArray(o?.l) ? o.l.map(Number) : [])].filter(
          i => R[i] && !used.has(i),
        ),
        n = nameOk(o?.nom);
      if (G.length < 2 || G.length > 8 || !n || (+o.conf || 0) < 0.7) return;
      G.forEach(i => used.add(i));
      const keys = [...new Set(G.flatMap(i => [...R[i].keys]))],
        why = String(o.why || '').slice(0, 80);
      P[sameId(keys)] = {
        n,
        keys,
        why: SENS.test(E.stripAcc(why).toLowerCase()) ? '' : why,
      };
    });
    S.sameP = P;
    S.sameSeen = Object.fromEntries(R.flatMap(r => [...r.keys]).map(k => [k, 1]));
    save();
    _spK = '';
    audWhere();
    const N = sameProps().filter(p => !old.has(p.id));
    if (N.length && ov.hidden)
      toast(
        N.length > 1
          ? `${N.length} regroupements proposés`
          : `${N[0].rows.map(x => x.n).join(' et ')} : même commerçant ?`,
        { label: 'Voir', fn: () => (N.length > 1 ? audSheet() : sameSheet(N[0].id)) },
      );
  } catch (e) {
    sameWait = Date.now() + 15 * 60000;
  } finally {
    sameBusy = false;
  }
}
const SAME_RULES = `Oui : une entreprise et le service pour lequel on la paie (Anthropic et Claude.ai, OpenAI et ChatGPT), une raison sociale et son enseigne, une abréviation (AMZN et Amazon), un ancien et un nouveau nom. Non : deux services différents d'un même groupe (Uber et Uber Eats, Amazon et Prime Video, Apple Store et iCloud), deux commerces du même genre, deux noms qui se ressemblent seulement. Dans le doute, ne groupe pas.`;
const sameHTML = p =>
  `<div class="aud" data-id="${esc(p.id)}"><button class="audh" data-au="sopen">${mono(p.rows[0].t, 's')}<span class="sp"><b>${esc(p.rows.map(r => r.n).join(', '))}</b><small>Même commerçant ?</small></span><b class="tn">${esc(fm(p.rows.reduce((a, r) => a + r.v, 0)))}</b></button>${p.why ? `<p>${esc(cap(p.why))}</p>` : '<p></p>'}<div class="row"><button class="pri" data-au="sopen">Regrouper…</button><button class="ghost" data-au="sno">Non</button></div></div>`;
function sameNo(p) {
  S.audOk = { ...(S.audOk || {}), [p.id]: Date.now() };
  save();
  _spK = '';
  audWhere();
  toast('Noté', {
    label: 'Annuler',
    fn: () => {
      delete S.audOk[p.id];
      save();
      _spK = '';
      audWhere();
    },
  });
}
function sameSheet(id) {
  const p = sameProps().find(x => x.id === id);
  if (!p) return;
  openSheet(
    `${HEAD('Même commerçant ?')}<label class="f" for="smN">Nom</label><input id="smN" maxlength="50" placeholder="${esc(p.n)}"><div class="menu" id="smL" style="margin-top:12px">${p.rows
      .map(
        (r, i) =>
          `<label class="ri row" style="flex-wrap:nowrap;cursor:pointer;margin:0"><input type="checkbox" value="${i}" checked>${mono(r.t, 's')}<span class="sp" style="min-width:0"><span class="ell" style="display:block">${esc(r.n)}</span><span class="sm mut">${r.c} paiement${r.c > 1 ? 's' : ''} · ${esc(CAT[r.t.cat].n)}</span></span><b class="tn">${esc(fm(r.v))}</b></label>`,
      )
      .join(
        '',
      )}</div><div class="sfoot"><button id="smNo">Non</button><button class="pri" id="smOk"></button></div>`,
    'Même commerçant',
  );
  const L = [...sh.querySelectorAll('#smL input')],
    upd = () => {
      const n = L.filter(i => i.checked).length;
      $('smOk').textContent = `Regrouper (${n})`;
      $('smOk').disabled = n < 2;
    };
  L.forEach(i => (i.onchange = upd));
  upd();
  $('smNo').onclick = () => {
    closeSheet(true);
    sameNo(p);
  };
  $('smOk').onclick = () => {
    const keys = L.filter(i => i.checked).flatMap(i => [...p.rows[i.value].keys]),
      n = $('smN').value.trim() || p.n;
    closeSheet(true);
    sameSet(p, keys, n);
  };
}
function sameSet(p, keys, n) {
  const old = JSON.stringify([S.same || {}, S.subs, S.audOk || {}]),
    K = new Set(keys),
    from = new Set(TX.filter(t => t.amt < 0 && K.has(sameKey(t))).map(mbase));
  S.same = { ...(S.same || {}) };
  keys.forEach(k => (S.same[k] = { n }));
  // Une ligne décochée n'est plus proposée avec les autres
  S.audOk = { ...(S.audOk || {}), [p.id]: Date.now() };
  // Ce que tu as dit d'un abonnement suit le nouveau nom
  const to = '-' + kcore(clean(n));
  if (to.length > 1)
    from.forEach(b => {
      if (S.subs[b] && !S.subs[to]) S.subs[to] = { ...S.subs[b] };
    });
  const redraw = () => {
    save();
    _spK = '';
    render();
    if (detId) renderDetail();
  };
  redraw();
  toast(`Regroupés sous « ${n} »`, {
    label: 'Annuler',
    fn: () => {
      [S.same, S.subs, S.audOk] = JSON.parse(old);
      redraw();
    },
  });
}
const sameOthers = t => {
  const n = sameName(t);
  return n ? [...new Set(TX.filter(x => sameName(x) === n).map(x => dispOwn(x)))].slice(0, 6) : [];
};
document.addEventListener('click', e => {
  if (!e.target.closest?.('[data-unsame]')) return;
  const t = BYID.get(detId),
    k = t && sameKey(t),
    was = k && S.same?.[k];
  if (!was) return;
  const put = on => {
    if (on) S.same[k] = was;
    else delete S.same[k];
    save();
    render();
    if (detId) renderDetail();
  };
  put(false);
  toast('Séparé', { label: 'Annuler', fn: () => put(true) });
});
