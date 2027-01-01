// Ce qui est rangé ici, tel quel. Une case présente mais illisible n'est pas une case vide : sans
// cette différence, l'exemple s'afficherait et le premier import écraserait tout.
function loadLocal() {
  const read = k => {
      const t = localStorage.getItem(k);
      if (!t) return null;
      try {
        const o = JSON.parse(t);
        return o && (o.S || o.x || o.z || o.zx) ? { ...o, box: k } : { bad: true, box: k };
      } catch (e) {
        return { bad: true, box: k };
      }
    },
    L = [read(LKEYZ), read(LKEY)].filter(Boolean);
  if (L.length) return L;
  const o = read(LKEY1);
  if (!o?.S) return [];
  const m = E.migrate(o.S, o.TX || []);
  return [{ S: m.S, TX: m.TX, migrated: true }];
}
// Plusieurs appareils : on garde les changements de chacun.
// remAt = version du compte vue en dernier par cet appareil. Si le compte a bougé depuis
// (téléphone + ordi ouverts), on relit et on fusionne
// opération par opération, réglage par réglage, avant d'écrire ; plus personne n'écrase
// l'autre.
const RKEY = CKEY_LS + '-refait',
  SKEY = 'budget-perso-sync';
let remAt = 0,
  remSalt = null,
  baseSv = null,
  bootBase = null;
const csig = m => m.salt + (m.kind || '') + (m.rec ? m.rec.slice(3, 15) : '');
function syncMark(at) {
  remAt = at;
  try {
    localStorage.setItem(SKEY, String(at));
  } catch (e) {}
}
const syncSeen = () => {
  try {
    return +(localStorage.getItem(SKEY) || 0);
  } catch (e) {
    return 0;
  }
};
const baseOf = o =>
  o?.settings
    ? {
        S: JSON.parse(o.settings),
        TX: Object.keys(o)
          .filter(k => k.startsWith('tx-'))
          .flatMap(k => JSON.parse(o[k])),
      }
    : null;
// Lit tout le compte ; bad = documents illisibles avec la clé actuelle (changement de code
// interrompu)
async function readRemote(snap) {
  const r = { S: null, TX: [], raw: {}, ids: new Map(), at: 0, bad: 0, got: false };
  for (const s of snap.docs) {
    const v = s.data();
    let k = s.id;
    if (k === 'crypto') {
      if (v?.salt) r.raw.__crypto = csig(v);
      continue;
    }
    r.ids.set(s.id, !!v.x);
    let body;
    try {
      body = v.x ? await decS(v.x) : k === 'settings' ? v.v : v.tx;
    } catch (e) {
      r.bad++;
      continue;
    }
    if (!body) continue;
    if (v.x && body[0] === 'K') {
      const n = body.indexOf('\n');
      k = body.slice(1, n);
      body = body.slice(n + 1);
    }
    if (k === 'settings') {
      r.S = JSON.parse(body);
      r.raw[k] = body;
      r.got = true;
      r.at = v.at || r.S.updatedAt || 0;
    }
    if (k.startsWith('tx-')) {
      r.TX = r.TX.concat(JSON.parse(body));
      r.raw[k] = body;
    }
  }
  return r;
}
// Remplace l'état en gardant les objets déjà affichés (un formulaire ouvert continue de
// pointer sur la bonne opération)
function swapState(st) {
  const L = st.TX.map(n => {
    const o = BYID.get(n.id);
    if (!o || o.demo) return n;
    Object.keys(o).forEach(k => delete o[k]);
    return Object.assign(o, n);
  });
  adopt({ S: st.S, TX: L });
  hayCache.clear();
}
// Avant d'écrire : le compte a-t-il changé ailleurs ? true = fusion faite
async function pullIfNewer() {
  const dr = col.doc('settings');
  if (!dr.get) return false;
  let at = 0;
  const s1 = await dr.get();
  if (s1?.metadata?.fromCache || (s1?.exists === false && !remAt)) return false;
  at = s1?.data?.()?.at || 0;
  if (!at || at === remAt) {
    if (window.nativeVault) syncDone();
    return false;
  }
  const snap = await col.get();
  if (snap.metadata?.fromCache) return false;
  const cd = snap.docs.find(x => x.id === 'crypto')?.data();
  if (cd?.salt && remSalt && cd.salt !== remSalt) {
    col = null;
    storeMode = 'local';
    remoteLoaded = false;
    dirtyBeforeRemote = true;
    setTimeout(connectRemote, 300);
    return false;
  }
  const r = await readRemote(snap);
  if (r.bad || !r.got) return false;
  const base = baseOf(saved) || baseOf(baseSv),
    m = E.mergeState(base, { S, TX: cleanTX() }, { S: r.S, TX: r.TX });
  if (r.S.nk) m.S.nk = r.S.nk;
  swapState(m);
  const cr = saved.__crypto;
  saved = r.raw;
  if (CMETA && cr !== csig(CMETA)) delete saved.__crypto;
  remIds = r.ids;
  remAt = r.at;
  S.updatedAt = Math.max(Date.now(), (S.updatedAt || 0) + 1);
  return true;
}
// Retour dans l'app : nouvelles données d'un autre appareil, ou connexion ratée à refaire
let backBusy = false,
  backAt = 0;
async function comeBack() {
  if (backBusy || demo || booting || lockPending || $('lock')) return;
  backBusy = true;
  try {
    if (!col) {
      if (window.claude?.use && !remoteLoaded) await connectRemote();
      return;
    }
    if (saving || saveT || Date.now() - backAt < 8000) return;
    backAt = Date.now();
    if (await pullIfNewer()) {
      if (!editing) {
        render();
        if (detId) BYID.has(detId) ? renderDetail() : closeDetail('done');
      }
      await save(true);
      toast('À jour avec ton autre appareil');
    }
  } catch (e) {
    vaultFailed(e);
  } finally {
    backBusy = false;
  }
}
let migDirty = false;
const PROCK =
  /^[-+](sumup|sum up|zettle|izettle|ztl|sq [a-z0-9]+|square|payplug|nayax|stripe|lyf|lyf [a-z0-9]+|iz [a-z0-9]+|sp [a-z0-9]+|mollie|alipay|alp|alp [a-z0-9]+)$/;
function migrateProc() {
  /* Clés recalculées (terminal retiré, mot de métier complété) : mémoire, abonnements et habitudes suivent la nouvelle clé ; une ancienne clé qui regroupait plusieurs commerçants (« sumup ») est retirée, et la mémoire est refaite depuis tes corrections opération par opération */
  const c0 = t => clean0(t.mer || sugOk(t.sug) || t.lbl || ''),
    old = t => {
      const w = c0(t).split(' ');
      return (
        (t.amt > 0 ? '+' : '-') +
        ((w[0] || '').length >= 5 ? w[0] : w.slice(0, 2).join(' ')) +
        (AGG.test(c0(t)) ? '#' + Math.abs(t.amt) : '')
      );
    };
  const map = new Map(),
    mine = [];
  TX.forEach(t => {
    if (t.demo) return;
    const a = old(t),
      b = mkey(t);
    if (a === b) return;
    if (!map.has(a)) map.set(a, new Set());
    map.get(a).add(b);
    if (t.userCat) mine.push(t);
  });
  for (const box of ['mem', 'alts']) {
    const o = S[box];
    if (!o) continue;
    for (const [a, set] of map) {
      if (!(a in o)) continue;
      if (set.size === 1) {
        const b = [...set][0];
        if (!(b in o)) o[b] = o[a];
      }
      delete o[a];
    }
  }
  {
    const ob = t => {
        const w = c0(t).split(' ');
        return (
          (t.amt > 0 ? '+' : '-') + ((w[0] || '').length >= 5 ? w[0] : w.slice(0, 2).join(' '))
        );
      },
      bm = new Map();
    TX.forEach(t => {
      if (t.demo) return;
      const a = ob(t),
        b = mbase(t);
      if (a === b) return;
      if (!bm.has(a)) bm.set(a, new Set());
      bm.get(a).add(b);
    });
    const o = S.subs;
    if (o)
      for (const k of Object.keys(o)) {
        const i = k.indexOf('#'),
          a = i < 0 ? k : k.slice(0, i),
          rest = i < 0 ? '' : k.slice(i),
          set = bm.get(a);
        if (!set) continue;
        if (set.size === 1) {
          const b = [...set][0] + rest;
          if (!(b in o)) o[b] = o[k];
        }
        delete o[k];
      }
  }
  if (S.mem) for (const k of Object.keys(S.mem)) if (PROCK.test(k)) delete S.mem[k];
  S.mem = S.mem || {};
  mine
    .sort((a, b) => (a.edited || 0) - (b.edited || 0))
    .forEach(t => {
      S.mem[mkey(t)] = t.cat;
    });
  (S.rules || []).forEach(r => {
    if (typeof r.m === 'string' && PROC_RAW.test(r.m)) {
      const c = clean(r.m);
      if (c && c !== r.m && /[a-z]{3}/.test(c)) r.m = c;
    }
  });
}
// Noms inventés pour un intermédiaire, ou qui évoquent religion, santé… sans que le libellé le
// dise : retirés.
// L'ancienne mémoire « tout HelloAsso = une seule catégorie » aussi ; tes choix opération par
// opération restent.
function migrateInter() {
  S.mem = S.mem || {};
  for (const k of Object.keys(S.mem))
    if (/^[-+](hello ?asso|yapla|assoconnect)( [a-z]+)?$/.test(k)) delete S.mem[k];
  if (S.memP) for (const k of Object.keys(S.memP)) if (PK_NO.test(k)) delete S.memP[k];
  TX.forEach(t => {
    const I = interOf(t),
      A = t.ai;
    if (I?.blind && I.k === 'asso' && t.userCat && !t.demo) S.mem[mkey(t)] = t.cat;
    if (!A) return;
    const src = E.stripAcc([t.lbl, t.sug, t.mer, t.hint].join(' ')).toLowerCase(),
      m = E.stripAcc([A.name, A.what, A.why].join(' ')).toLowerCase().match(SENS);
    if (I?.blind || (m && !src.includes(m[0].trim()))) {
      delete t.ai;
      delete t.aiAt;
      if (t.csrc === 'Claude' && !t.userCat) {
        t.cat = 'a_classer';
        t.csrc = 'aucun';
      }
    }
  });
}
function adopt(st) {
  S = { ...JSON.parse(JSON.stringify(DEF)), ...st.S };
  if (!S.v || S.v < 2) {
    const m = E.migrate(st.S, st.TX);
    S = { ...JSON.parse(JSON.stringify(DEF)), ...m.S };
    TX = m.TX;
  } else TX = st.TX || [];
  if (!S.remb2) {
    TX.forEach(t => {
      if (
        t.amt > 0 &&
        t.cat === 'rev_autre' &&
        (t.covers?.length ||
          /rembours|repas|\brbt\b|refund|\bavoir\b/.test(
            E.normSearch((t.lbl || '') + ' ' + (t.sug || '')),
          ))
      )
        t.cat = 'rev_remb';
    });
    S.remb2 = 1;
    migDirty = true;
  }
  S.rules.forEach(r => {
    if (!r.at) {
      r.at = Date.now();
      migDirty = true;
    }
  });
  if (!S.proc1) {
    migrateProc();
    S.proc1 = 1;
    migDirty = true;
  }
  if (!S.inter1) {
    migrateInter();
    S.inter1 = 1;
    migDirty = true;
  }
  rebuildCats();
  audLoad();
  // Import interrompu : provenance sans rapport -> on le déclare pour pouvoir l'annuler
  const known = new Set(S.imports.map(m => m.id));
  TX.forEach(t =>
    (t.prov || []).forEach(p => {
      if (p.imp && !known.has(p.imp)) {
        known.add(p.imp);
        S.imports.push({
          id: p.imp,
          at: t.created || Date.now(),
          status: 'récupéré',
          files: [{ name: p.f || '?' }],
          counts: {},
          recovered: true,
        });
      }
    }),
  );
  if (!S.memN) {
    S.memN = {};
    TX.filter(t => t.userCat && !t.demo && CAT[t.cat] && t.cat !== 'a_classer')
      .sort((a, b) => (a.edited || 0) - (b.edited || 0))
      .forEach(t => (S.memN[nameKey(t)] = t.cat));
    // Un nom classé de deux façons ne doit rien déplacer : ce qui est rangé reste rangé
    TX.forEach(t => {
      const c = S.memN[nameKey(t)];
      if (c && c !== t.cat && !t.userCat && CAT[t.cat] && t.cat !== 'a_classer') t.hold = 1;
    });
    migDirty = true;
  }
  TX.forEach(t => {
    if (!t.cat || !CAT[t.cat]) t.cat = 'a_classer';
    classify(t);
  });
  reindex();
  mirrorTransfers();
  migrateLinks();
}
function swapStateMerged(theirs) {
  const m = E.mergeState(bootBase, { S, TX: cleanTX() }, theirs);
  if (theirs.S.nk) m.S.nk = theirs.S.nk;
  swapState(m);
}
async function connectRemote() {
  try {
    return await connectRemote0();
  } finally {
    if (!lockPending) markReady();
  }
}
async function connectRemote0() {
  try {
    const [d, u] = await Promise.all([claude.use('db'), claude.use('user')]);
    if (!d || !u) return;
    const id = await u.id();
    if (!dbNs) {
      dbNs = d;
      usrNs = u;
      myUid = id;
      u.isOwner?.()
        .then(x => {
          amOwner = !!x;
          if (view === 'reglages') renderSet();
        })
        .catch(() => {});
      commLoad();
    }
    const c = d.collection('data/users/' + id);
    const snap = await Promise.race([
      c.get(),
      new Promise((_, rj) => setTimeout(() => rj(new Error('délai dépassé')), 10000)),
    ]);
    if (snap.metadata?.fromCache && !snap.docs.length) return;
    const cd = snap.docs.find(s => s.id === 'crypto')?.data(),
      meta = cd?.salt ? cd : null;
    remC = c;
    remIds = new Map(snap.docs.filter(x => x.id !== 'crypto').map(x => [x.id, !!x.data().x]));
    // Changement de code coupé en route sur cet appareil : il a tout, il refait l'envoi complet
    const redo = (() => {
      try {
        return localStorage.getItem(RKEY);
      } catch (e) {
        return null;
      }
    })();
    if (redo && CKEY && CMETA?.salt === redo && !demo && TX.length) {
      col = c;
      storeMode = 'compte';
      saved = {};
      baseSv = null;
      remSalt = meta?.salt || null;
      remoteLoaded = true;
      const st = snap.docs.find(x => x.id === 'settings')?.data();
      remAt = st?.at || 0;
      await save(true);
      render();
      return;
    }
    if (meta && (!CKEY || CMETA?.salt !== meta.salt)) {
      const k = await ckRemembered(meta);
      if (k) {
        CKEY = k;
        CMETA = meta;
        localStorage.setItem(CKEY_LS, JSON.stringify(meta));
      } else {
        lockPending = 'remote';
        lockShow(meta, () => {
          lockPending = null;
          connectRemote();
        });
        return;
      }
    }
    if (meta && CMETA && csig(meta) !== csig(CMETA)) {
      CMETA = { ...meta, kind: meta.kind || CMETA.kind };
      localStorage.setItem(CKEY_LS, JSON.stringify(meta));
    }
    if (!meta && CMETA && cd?.off > (CMETA.at || 0)) {
      CKEY = null;
      CMETA = null;
      localStorage.removeItem(CKEY_LS);
    }
    const rr = await readRemote(snap),
      { S: rs, TX: rtx, raw, got } = rr;
    remIds = rr.ids;
    remSalt = meta?.salt || null;
    if (rr.bad) {
      col = null;
      storeMode = 'local';
      remoteLoaded = true;
      setSave(
        'err',
        "Une partie de ton compte ne s'ouvre pas avec ce code. Ouvre l'app sur l'appareil où tu as changé le code.",
      );
      render();
      return;
    }
    // Sans code, on garde tout ici et on demande d'en créer un
    if (!CKEY) {
      remoteLoaded = true;
      const rsAt = rs?.updatedAt || 0;
      if (got && rsAt > (S.updatedAt || 0) && !dirtyBeforeRemote) {
        adopt({ S: rs, TX: rtx });
        demo = !TX.length && !S.wiped && !S.imports.length;
        if (demo) loadDemo();
      }
      saved = raw;
      render();
      setupAsk = () => {
        col = c;
        storeMode = 'compte';
        save(true);
        render();
      };
      if (got || TX.some(t => !t.demo)) askSetup();
      return;
    }
    col = c;
    storeMode = 'compte';
    saved = raw;
    remoteLoaded = true;
    const remoteAt = rr.at,
      localAt = S.updatedAt || 0,
      seen = syncSeen(),
      mine = !demo && (TX.length || S.imports.length || S.wiped),
      // Un coffre neuf reçoit tout, même ce qui était déjà sur l'ancien.
      fresh = window.nativeVault && !got,
      unsent = mine && (dirtyBeforeRemote || fresh || localAt > (seen || remoteAt));
    if (got && unsent && (remoteAt !== seen || syncClash)) {
      syncClash = false;
      swapStateMerged({ S: rs, TX: rtx });
      dirtyBeforeRemote = false;
      remAt = remoteAt;
      save(true);
    } else if (unsent) {
      remAt = remoteAt;
      dirtyBeforeRemote = false;
      save(true);
    } else if (got && (remoteAt !== localAt || !mine)) {
      adopt({ S: rs, TX: rtx });
      demo = !TX.length && !S.wiped && !S.imports.length;
      if (demo) loadDemo();
      else {
        syncMark(remoteAt);
        if (autoLink() | migDirty) {
          migDirty = false;
          autoSv = true;
          save();
          autoSv = false;
        } else writeLocal().catch(() => {});
      }
      if (rs.v < 2) save(true);
    } else if (got) syncMark(remoteAt);
    if (window.nativeVault) syncDone();
    setSave(demo ? 'demo' : 'ok');
    render();
  } catch (e) {
    col = null;
    storeMode = 'local';
    remoteLoaded = false;
    setSave(demo ? 'demo' : 'ok');
    vaultFailed(e);
  }
}
// Une coupure de réseau se rattrape toute seule ; le reste demande une action.
function vaultFailed(e) {
  if (!window.nativeVault?.linked) return;
  const why = e?.message || 'erreur';
  // L'autre appareil a écrit entre-temps : on relit tout et on fusionne, sans rien écraser.
  if (why === 'conflit') {
    syncClash = true;
    setTimeout(connectRemote, 500 + Math.random() * 1500);
    return;
  }
  if (/injoignable|délai/.test(why)) return syncPaint();
  const said = syncWhy === why;
  syncWhy = why;
  syncPaint();
  if (!said)
    toast(`Synchro arrêtée : ${vaultWhy(why)}`, {
      label: 'Réglages',
      fn: () => (location.hash = '#reglages/synchro'),
    });
}
