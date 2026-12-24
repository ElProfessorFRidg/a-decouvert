// Base commune : ce que les utilisateurs ont choisi comme nom et catégorie pour un commerçant
// Partage désactivé par défaut. Ne part que : clé du commerçant, nom, catégorie. Jamais de
// montant, de date, de virement, de nom de personne,
// ni de catégorie sensible (santé, famille, logement, banque, impôts, revenus, jeux d'argent,
// dons). Une proposition sert à partir de 2 personnes d'accord.
const COMM_OK = new Set([
    'bouffe',
    'soiree',
    'transport',
    'abo',
    'shopping',
    'loisirs',
    'sport',
    'maison',
    'ecole',
    'travail',
    'divers',
  ]),
  COMM_NO = new Set(['paris', 'dons']);
let dbNs = null,
  usrNs = null,
  myUid = null,
  amOwner = false,
  COMM = null,
  COMMDOCS = [],
  commSent = '',
  commT = null,
  commErr = false;
const commCatOk = c => CAT[c] && COMM_OK.has(grp(c)) && !COMM_NO.has(c);
const CKM = new Map();
function commKey(t) {
  const ck = (t.id || '') + '|' + t.cat + '|' + (t.sug || t.lbl) + '|' + (t.amt < 0);
  if (CKM.has(ck)) return CKM.get(ck);
  const k = commKey0(t);
  if (CKM.size > 5000) CKM.clear();
  CKM.set(ck, k);
  return k;
}
const PK_NO =
  /^(carte|cb|paiement|achat|prlv|prelevement|vir|virement|retrait|paypal|sumup|zettle|stripe|lydia|square|sq|payplug|nayax|helloasso|yapla|assoconnect|leetchi|lepotcommun|weezevent|billetweb|eventbrite|klarna|mollie|sansnom|sanslibelle)$/;
function placeKey(t) {
  const raw = String(t.sug || t.lbl || '')
      .replace(/\s*\bcb\*?\d*\s*$/i, '')
      .replace(/\s+(fr|fra|france)\s*$/i, '')
      .replace(/\b\d{5}\b/g, ' ')
      .replace(/\s+/g, ' '),
    u = { ...t, lbl: raw, sug: '' };
  const b = lettersOf(stripCity(pretty(raw), u)).replace(/\d+/g, '');
  return b.length >= 3 && b.length <= 40 && !PK_NO.test(b) ? b : '';
}
// Jamais de virement, chèque ou nom de personne dans la base commune : on regarde le libellé
// brut, pas seulement la version masquée
const COMM_PERSON =
  /\b(vir|virt|virement|versement|remise|cheque|chq|lydia|paylib|wero)\b|\b(m|mme|mr|mlle|monsieur|madame|mademoiselle)\.? +[a-z]/i;
function commKey0(t) {
  const raw = E.stripAcc(String(t?.lbl || '')) + ' ' + E.stripAcc(String(t?.sug || ''));
  if (
    !t ||
    t.demo ||
    t.amt >= 0 ||
    isTr(t.cat) ||
    t.cat === 'retrait' ||
    t.cat === 'vir_pote' ||
    COMM_PERSON.test(raw) ||
    /\[(PERSONNE|IBAN)\]/i.test(aiLabel(t))
  )
    return '';
  return placeKey(t);
}
async function commLoad() {
  if (!dbNs) return;
  try {
    const snap = await Promise.race([
      dbNs.collection('commun').get(),
      new Promise((_, rj) => setTimeout(() => rj(new Error('délai')), 10000)),
    ]);
    COMMDOCS = snap.docs.map(d => ({ id: d.id, v: d.data() || {} }));
    const M = new Map();
    for (const d of COMMDOCS) {
      if (d.id === myUid) continue;
      const m = d.v?.m;
      if (!m || typeof m !== 'object') continue;
      for (const [k0, val] of Object.entries(m).slice(0, 600)) {
        if (!Array.isArray(val) || typeof k0 !== 'string' || k0.length > 60) continue;
        const k = lettersOf(k0).replace(/\d+/g, '');
        if (k.length < 3) continue;
        const nm = nameOk(String(val[0] || '').slice(0, 40)),
          c = String(val[1] || ''),
          wh = String(val[2] || '')
            .replace(/[<>]/g, '')
            .slice(0, 40)
            .trim(),
          ci = String(val[3] || '')
            .replace(/[<>]/g, '')
            .slice(0, 30)
            .trim();
        const e = M.get(k) || { cats: {}, names: {}, whats: {}, cities: {}, n: 0 };
        e.n++;
        if (commCatOk(c)) {
          e.cats[c] = (e.cats[c] || 0) + 1;
          if (wh) e.whats[wh] = (e.whats[wh] || 0) + 1;
        }
        if (nm) e.names[nm] = (e.names[nm] || 0) + 1;
        if (ci) e.cities[ci] = (e.cities[ci] || 0) + 1;
        M.set(k, e);
      }
    }
    COMM = M;
    let ch = false;
    TX.forEach(t => {
      if (t.userCat) return;
      const b = t.cat;
      classify(t);
      if (t.cat !== b) ch = true;
    });
    if (ch) render();
    else if (view === 'reglages') renderSet();
  } catch (e) {}
}
const commBest = (o, n) => {
  const L = Object.entries(o || {}).sort((a, b) => b[1] - a[1]);
  return L[0] && L[0][1] >= 2 && L[0][1] * 2 > n && (!L[1] || L[1][1] < L[0][1]) ? L[0] : null;
};
function commHint(t) {
  if (!COMM) return null;
  const k = commKey(t);
  if (!k) return null;
  const e = COMM.get(k);
  if (!e) return null;
  const b = commBest(e.cats, e.n);
  if (!b) return null;
  const w = commBest(e.whats, e.n),
    c = commBest(e.cities, e.n);
  return { cat: b[0], n: b[1], what: w?.[0] || '', city: c?.[0] || '' };
}
function commCity(t) {
  if (!COMM) return '';
  const k = commKey(t),
    e = k && COMM.get(k),
    c = e && commBest(e.cities, e.n);
  return c ? c[0] : '';
}
function commName(t) {
  if (!COMM) return '';
  const k = commKey(t);
  if (!k) return '';
  const e = COMM.get(k);
  const b = e && commBest(e.names, e.n);
  return b ? b[0] : '';
}
function commMine() {
  const m = {};
  let n = 0;
  for (const t of TX) {
    const k = commKey(t);
    if (!k || m[k]) continue;
    const own = S.mem[mkey(t)] || (t.userCat ? t.cat : '');
    if (!commCatOk(own || t.cat)) continue;
    const cat = own || '',
      nm = nameOk(merName(t) || (t.ai?.name && (t.ai.nc ?? 0) >= 0.7 ? t.ai.name : ''));
    if (!cat && !nm) continue;
    const wh = String(t.ai?.what || '')
        .replace(/[<>\d]/g, '')
        .slice(0, 40)
        .trim(),
      ci = String(whereOf(t) || '').slice(0, 30);
    m[k] = [nm || '', cat, cat ? wh : '', ci];
    if (++n >= 400) break;
  }
  return m;
}
function commQueue() {
  clearTimeout(commT);
  if (!dbNs || !myUid || S.share !== true || demo) return;
  commT = setTimeout(commPush, 8000);
}
async function commPush() {
  if (!dbNs || !myUid || S.share !== true || demo) return;
  const m = commMine(),
    js = JSON.stringify(m);
  if (js === commSent) return;
  try {
    await dbNs.doc('commun/' + myUid).set({ v: 2, at: Date.now(), m });
    commSent = js;
    if (commErr) {
      commErr = false;
      if (view === 'reglages') renderSet();
    }
  } catch (e) {
    commErr = true;
    if (view === 'reglages') renderSet();
  }
}
async function commOff() {
  clearTimeout(commT);
  commSent = '';
  if (!dbNs || !myUid) return;
  try {
    await dbNs.doc('commun/' + myUid).delete();
  } catch (e) {}
}
async function commRemove(k) {
  if (!amOwner || !dbNs) return 0;
  let n = 0;
  for (const d of COMMDOCS) {
    const ks = Object.keys(d.v?.m || {}).filter(x => lettersOf(x).replace(/\d+/g, '') === k);
    if (!ks.length) continue;
    const m = { ...d.v.m };
    ks.forEach(x => delete m[x]);
    try {
      await dbNs.doc('commun/' + d.id).set({ ...d.v, m });
      d.v = { ...d.v, m };
      n++;
    } catch (e) {}
  }
  await commLoad();
  return n;
}
function commTop() {
  if (!COMM) return [];
  const top = o => Object.entries(o || {}).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
  return [...COMM.entries()]
    .map(([k, e]) => ({ k, n: e.n, cat: top(e.cats), name: top(e.names), city: top(e.cities) }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 40);
}
