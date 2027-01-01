const LKEY = 'budget-perso-v2',
  LKEY1 = 'budget-perso-v1',
  LKEYZ = 'budget-perso-v3',
  LBAD = 'budget-perso-illisible',
  // Une page n'a que 5 Mo : au-delà de quelques milliers d'opérations, elles sont rangées
  // compressées, dix fois plus petites. Dans une autre case, pour qu'une page plus ancienne ne
  // puisse ni la lire de travers ni l'écraser.
  ZIP_AT = 1e6;
let col = null,
  storeMode = 'local',
  saved = {},
  saveT = null,
  saving = false,
  saveState = 'ok',
  saveErr = '',
  dirtyBeforeRemote = false,
  remoteLoaded = false;
function setSave(st, msg) {
  saveState = st;
  saveErr = msg || '';
  const txt = {
    ok: storeMode === 'compte' ? 'Enregistré sur ton compte' : 'Enregistré dans ce navigateur',
    saving: 'Enregistrement…',
    err: "Erreur d'enregistrement",
    demo: "Exemple, rien n'est enregistré",
  }[st];
  ['save1'].forEach(id => {
    const e = $(id);
    if (!e) return;
    e.className =
      'save ' +
      (st === 'saving' ? 'saving' : st === 'err' ? 'err' : storeMode === 'local' ? 'local' : '');
    e.querySelector('span').textContent = txt;
    e.title = msg || '';
  });
  const b = $('errBar');
  if (st === 'err') {
    b.hidden = false;
    b.innerHTML = `<span class="sp">${esc(msg || 'Enregistrement impossible.')} Tes données sont encore à l'écran, ne ferme pas la page.</span><button class="ghost" id="retry">Réessayer</button><button class="ghost" data-act="backup">Télécharger une sauvegarde</button>`;
    $('retry').onclick = () => save(true);
  } else b.hidden = true;
}
// Mis de côté à taille égale : déplacer tient toujours, copier pourrait déborder.
function setAside(keys) {
  keys.forEach(k => {
    const x = localStorage.getItem(k);
    if (!x) return;
    localStorage.removeItem(k);
    try {
      localStorage.setItem(LBAD + ':' + k, x);
    } catch (e) {
      localStorage.setItem(k, x);
    }
  });
}
const dropAside = () =>
  Object.keys(localStorage)
    .filter(k => k.startsWith(LBAD))
    .forEach(k => localStorage.removeItem(k));
const pipe = (data, through) => new Response(new Blob([data]).stream().pipeThrough(through));
const packZ = async s => b64e(await pipe(s, new CompressionStream('deflate-raw')).arrayBuffer());
const unpackZ = z => pipe(b64d(z), new DecompressionStream('deflate-raw')).text();
const canZip = () => typeof CompressionStream !== 'undefined';
// Une écriture à la fois : une ancienne, plus lente à compresser, ne doit pas finir après la neuve.
let writing = null;
async function writeLocal(clean, rekey) {
  while (writing) await writing.catch(() => {});
  const p = (writing = writeBox(clean, rekey));
  try {
    await p;
  } finally {
    if (writing === p) writing = null;
  }
}
// `rekey` change de clé : la nouvelle ne s'installe qu'une fois les données écrites avec elle. Ce
// qu'il faut pour retrouver la clé depuis le code (`m`, rien de secret) voyage avec elles : l'app
// coupée à n'importe quel moment sait toujours rouvrir ce qui est écrit.
async function writeBox(clean = cleanTX(), rekey) {
  const key = rekey ? rekey.key : CKEY,
    m = rekey ? rekey.meta : CMETA,
    at = S.updatedAt || 0,
    plain = JSON.stringify({ S, TX: clean }),
    old = localStorage.getItem(LKEY);
  if (!canZip() || (plain.length < ZIP_AT && !localStorage.getItem(LKEYZ))) {
    localStorage.setItem(LKEY, key ? JSON.stringify({ x: await encS(plain, key), at, m }) : plain);
    rekey?.done();
    return;
  }
  const z = await packZ(plain);
  if (old && (await unpackZ(z)) !== plain) throw new Error('compression');
  const val = JSON.stringify(key ? { zx: await encS(z, key), at, m } : { z, at });
  try {
    localStorage.setItem(LKEYZ, val);
  } catch (e) {
    // L'ancienne case ne part d'abord que si la nouvelle tient à coup sûr dans la place rendue
    if (!old || val.length > old.length) throw e;
    localStorage.removeItem(LKEY);
    localStorage.setItem(LKEYZ, val);
  }
  rekey?.done();
  localStorage.removeItem(LKEY);
}
async function changeKey(key, meta) {
  const done = () => {
    CKEY = key;
    CMETA = meta;
    if (meta) localStorage.setItem(CKEY_LS, JSON.stringify(meta));
    else localStorage.removeItem(CKEY_LS);
  };
  if (demo || lockPending) done();
  else await writeLocal(undefined, { key, meta, done });
}
// Une sauvegarde automatique au démarrage (liens, migration) n'est pas une modification faite
// pendant le chargement
let autoSv = false;
function touched() {
  if (autoSv) return;
  S.updatedAt = Math.max(Date.now(), (S.updatedAt || 0) + 1);
  if (!remoteLoaded && !autoSv) dirtyBeforeRemote = true;
}
