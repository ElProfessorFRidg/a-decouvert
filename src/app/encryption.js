// Chiffrement de bout en bout : AES-GCM 256, clé tirée de ton code (PBKDF2-SHA256, 600 000
// tours).
// Seuls des blocs chiffrés partent dans le navigateur et sur ton compte ; le code et la clé ne
// quittent jamais l'appareil.
const CKEY_LS = 'budget-perso-crypto',
  CIT = 600000;
let CKEY = null,
  CMETA = null,
  lockPending = null;
const tenc = new TextEncoder(),
  tdec = new TextDecoder();
const b64e = u => {
  u = new Uint8Array(u);
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000)
    s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
};
const b64d = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function ckDerive(pass, salt, it, ex = false) {
  const base = await crypto.subtle.importKey(
    'raw',
    tenc.encode(pass.normalize('NFC')),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: b64d(salt), iterations: it || CIT, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    ex,
    ['encrypt', 'decrypt'],
  );
}
// Clé de secours : 24 caractères au hasard (120 bits) qui ouvrent la même clé que ton code.
// Elle n'est gardée nulle part, seule la clé du compte enveloppée avec elle l'est.
const RAB = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const recNorm = v =>
  E.stripAcc(String(v))
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/O/g, 'Q')
    .replace(/[IL1]/g, 'J')
    .replace(/0/g, 'Q');
function recNew() {
  const A = [...RAB].filter(c => !/[OIL01]/.test(c)),
    o = [];
  while (o.length < 24) {
    const u = crypto.getRandomValues(new Uint8Array(32));
    for (const x of u) {
      if (o.length < 24 && x < Math.floor(256 / A.length) * A.length) o.push(A[x % A.length]);
    }
  }
  return o.join('');
}
async function recMake(code) {
  const k = await ckDerive(code, CMETA.salt, CMETA.it, true);
  await decS(CMETA.check, k);
  const raw = b64e(await crypto.subtle.exportKey('raw', k)),
    rec = recNew();
  CMETA = { ...CMETA, rec: await encS(raw, await ckDerive(rec, CMETA.salt, CMETA.it)) };
  localStorage.setItem(CKEY_LS, JSON.stringify(CMETA));
  const ok = await save(true);
  return { rec, ok };
}
async function recOpen(v, meta) {
  try {
    const raw = await decS(meta.rec, await ckDerive(recNorm(v), meta.salt, meta.it)),
      k = await crypto.subtle.importKey('raw', b64d(raw), { name: 'AES-GCM' }, false, [
        'encrypt',
        'decrypt',
      ]);
    return (await decS(meta.check, k)) === 'budget-ok' ? k : null;
  } catch (e) {
    return null;
  }
}
async function recShow(code) {
  let r;
  try {
    r = await recMake(code);
  } catch (e) {
    toast('Clé de secours pas créée. Ton code marche toujours, réessaie');
    return;
  }
  const g = r.rec.match(/.{4}/g);
  openSheet(
    `${HEAD('Clé de secours')}<p>Elle ouvre tes données si tu oublies ton code. Garde-la hors de cet appareil : elle ne sera plus affichée.</p><div class="reck" aria-label="${r.rec.split('').join(' ')}">${g.map((x, i) => `<span style="--i:${i}">${x}</span>`).join('')}</div>${r.ok ? '' : '<p class="sm" style="color:var(--dan)">Pas encore envoyée sur ton compte.</p>'}<div class="sfoot"><button id="recCp"><svg class="i"><use href="#i-copy"/></svg> Copier</button><button class="pri" data-close>C'est noté</button></div>`,
    'Clé de secours',
  );
  $('recCp').onclick = async () => {
    try {
      await navigator.clipboard.writeText(g.join('-'));
      toast('Copiée');
    } catch (e) {
      const s = getSelection(),
        q = document.createRange();
      q.selectNodeContents(sh.querySelector('.reck'));
      s.removeAllRanges();
      s.addRange(q);
      toast('Copie bloquée, sélectionne-la');
    }
  };
  if (view === 'reglages') renderSet();
}
async function encS(str, key = CKEY) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, tenc.encode(str));
  return 'e1.' + b64e(iv) + '.' + b64e(ct);
}
async function decS(x, key = CKEY) {
  const [v, iv, ct] = String(x).split('.');
  if (v !== 'e1') throw new Error('format');
  return tdec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64d(iv) }, key, b64d(ct)));
}
const encOn = () => !!CMETA;
// Nom de document opaque : empreinte du nom logique avec la clé secrète S.nk (jamais envoyée
// en clair)
async function nid(k) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', tenc.encode(S.nk + '|' + k)));
  return 'd' + [...h.slice(0, 12)].map(x => x.toString(16).padStart(2, '0')).join('');
}
let remIds = new Map(),
  remC = null,
  setupAsk = null,
  setupShown = false;
// Le code n'est demandé qu'une fois qu'il y a quelque chose à synchroniser, et une fois par
// visite
function askSetup() {
  if (!setupAsk || CKEY || setupShown || $('lock')) return;
  if (!ov.hidden || detId) {
    setTimeout(askSetup, 1500);
    return;
  }
  setupShown = true;
  lockSetup(setupAsk);
}
function ckIDB(mode, val) {
  return new Promise(res => {
    try {
      const rq = indexedDB.open('budget-perso-keys', 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore('k');
      rq.onerror = () => res(null);
      rq.onsuccess = () => {
        try {
          const db = rq.result,
            tx = db.transaction('k', mode === 'get' ? 'readonly' : 'readwrite'),
            st = tx.objectStore('k');
          const r =
            mode === 'get' ? st.get('key') : mode === 'del' ? st.delete('key') : st.put(val, 'key');
          r.onsuccess = () => res(mode === 'get' ? r.result || null : true);
          r.onerror = () => res(null);
        } catch (e) {
          res(null);
        }
      };
    } catch (e) {
      res(null);
    }
  });
}
async function ckTry(pass, meta) {
  const k = await ckDerive(pass, meta.salt, meta.it);
  try {
    if ((await decS(meta.check, k)) !== 'budget-ok') return null;
  } catch (e) {
    return null;
  }
  return k;
}
async function ckRemembered(meta) {
  const r = await ckIDB('get');
  if (!r || r.salt !== meta.salt) return null;
  try {
    if ((await decS(meta.check, r.key)) === 'budget-ok') return r.key;
  } catch (e) {}
  return null;
}
async function ckEnable(pass, remember, kind) {
  if (col && CKEY)
    try {
      await pullIfNewer();
    } catch (e) {}
  const salt = b64e(crypto.getRandomValues(new Uint8Array(16)));
  const key = await ckDerive(pass, salt, CIT);
  const meta = {
    v: 1,
    salt,
    it: CIT,
    check: await encS('budget-ok', key),
    at: Date.now(),
    kind: kind === 'pin' ? 'pin' : 'pass',
  };
  try {
    await changeKey(key, meta);
  } catch (e) {
    return false;
  }
  if (remember) await ckIDB('put', { key, salt });
  else await ckIDB('del');
  if (saved.settings) baseSv = { ...saved };
  saved = {};
  try {
    localStorage.removeItem(LKEY1);
    dropAside();
    if (remC) localStorage.setItem(RKEY, salt);
  } catch (e) {}
  if (remC && !col) {
    col = remC;
    storeMode = 'compte';
  }
  return save(true);
}
async function ckDisable() {
  try {
    await changeKey(null, null);
  } catch (e) {
    return false;
  }
  await ckIDB('del');
  saved = {};
  if (col) {
    try {
      await col.doc('crypto').set({ off: Date.now() });
    } catch (e) {}
  }
  return save(true);
}
// Type de code : chiffres (pavé à l'écran) ou mot de passe (champ + clavier complet)
const kindSeg = (id, kind) =>
  `<div class="mseg kseg" role="radiogroup" aria-label="Type de code" id="${id}" style="--n:2;--i:${kind === 'pin' ? 0 : 1}"><button type="button" role="radio" aria-checked="${kind === 'pin'}" data-k="pin">Chiffres</button><button type="button" role="radio" aria-checked="${kind !== 'pin'}" data-k="pass">Mot de passe</button></div>`;
const codeErr = (v, k) =>
  k === 'pin'
    ? !/^\d+$/.test(v)
      ? 'Chiffres uniquement'
      : v.length < 6
        ? '6 chiffres minimum'
        : v.length > 16
          ? '16 chiffres maximum'
          : ''
    : v.length < 8
      ? '8 caractères minimum'
      : '';
// Longueur du code en chiffres, gardée seulement sur cet appareil (jamais sur le compte) :
// permet de valider tout seul au dernier chiffre
const pinLenK = () => CKEY_LS + '-n';
function pinLenGet(salt) {
  try {
    const [s, n] = (localStorage.getItem(pinLenK()) || '').split(':');
    return salt && s === salt && +n >= 4 ? +n : null;
  } catch (e) {
    return null;
  }
}
function pinLenSet(salt, code, kind) {
  try {
    kind === 'pin'
      ? localStorage.setItem(pinLenK(), salt + ':' + code.length)
      : localStorage.removeItem(pinLenK());
  } catch (e) {}
}
