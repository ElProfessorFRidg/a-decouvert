// Ce que l'app iPhone ajoute : connexion à ses serveurs, synchro, mises à jour. Tout est ici et pas
// en Swift, pour se corriger sans nouvel IPA.
let syncAt = 0,
  syncWhy = '',
  syncClash = false,
  phoneDevs = null,
  appState = null;
const syncDone = () => {
  syncAt = Date.now();
  syncWhy = '';
  syncPaint();
  if ($('syncD')) loadDevices();
};
const restartApp = async () => {
  if (saveT) await flushSave();
  hereSave();
  nativeApp.restart();
};

const LINK_TAG = 'budget1.';
const packLink = o =>
  LINK_TAG + btoa(JSON.stringify(o)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
function readLink(text) {
  try {
    if (!text.startsWith(LINK_TAG)) return null;
    const o = JSON.parse(
      atob(text.slice(LINK_TAG.length).replaceAll('-', '+').replaceAll('_', '/')),
    );
    return o && typeof o === 'object' ? o : null;
  } catch (e) {
    return null;
  }
}

const inp = (id, label, more = '') =>
  `<label class="f" for="${id}">${label}</label><input id="${id}" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" ${more}>`;

// Une seule étape à la fois : le bouton reste gris tant que le serveur n'a pas répondu.
async function busy(button, work) {
  const text = button.textContent;
  button.disabled = true;
  button.textContent = 'Connexion…';
  $('lkErr').textContent = '';
  let error;
  try {
    error = await work();
  } catch (e) {
    error = e?.message || 'Erreur';
  }
  if (!error || !button.isConnected) return;
  button.disabled = false;
  button.textContent = text;
  $('lkErr').textContent = error;
}
const lkErr = '<p class="sm" id="lkErr" role="alert" style="color:var(--dan);margin:12px 0 0"></p>';

function linkClaude() {
  openSheet(
    `${HEAD('Connecter Claude')}${inp('lkA', 'Adresse du relais', `inputmode="url" placeholder="https://…" value="${esc(nativeClaude.address)}"`)}${inp('lkC', "Code d'accès", 'type="password"')}${lkErr}<div class="sfoot">${nativeClaude.linked ? '<button class="dan" id="lkOff">Déconnecter</button>' : ''}<button class="pri" id="lkOk">Connecter</button></div>`,
    'Connecter Claude',
  );
  $('lkOk').onclick = e =>
    busy(e.currentTarget, async () => {
      const error = await nativeClaude.link($('lkA').value, $('lkC').value);
      if (!error) restartApp();
      return error;
    });
  if ($('lkOff'))
    $('lkOff').onclick = async () => {
      await nativeClaude.unlink();
      restartApp();
    };
}

function linkSync() {
  openSheet(
    `${HEAD('Activer la synchro')}${inp('lkL', 'Code de liaison, donné par ton autre appareil', `type="password" placeholder="${LINK_TAG}…"`)}<details class="adv" id="lkD"><summary>Premier appareil</summary>${inp('lkA', 'Adresse du coffre', 'inputmode="url" placeholder="https://…"')}${inp('lkC', "Code d'accès", 'type="password"')}${inp('lkK', 'Clé, si tu en as déjà une', 'type="password"')}</details>${lkErr}<div class="sfoot"><button class="pri" id="lkOk">Activer</button></div>`,
    'Activer la synchro',
  );
  $('lkOk').onclick = e =>
    busy(e.currentTarget, async () => {
      const text = $('lkL').value.trim();
      if (text) {
        const o = readLink(text);
        if (!o?.a || !o.i || !o.k) return 'Ce code de liaison est incomplet';
        const error = await nativeVault.link(o.a, o.i, o.k);
        if (error)
          return error === 'Code refusé' ? 'Ce code a déjà servi ou a plus de dix minutes' : error;
        // Claude suit si l'autre appareil l'avait ; un refus n'empêche pas la synchro.
        if (o.r && !nativeClaude.linked) await nativeClaude.link(o.r, o.j);
        restartApp();
        return;
      }
      const key = $('lkK').value.trim(),
        error = await nativeVault.link($('lkA').value, $('lkC').value, key);
      if (error) return error;
      if (key) restartApp();
      else showKey(true);
    });
}

async function showKey(fresh) {
  const key = await nativeVault.key().catch(() => '');
  if (!key) return fresh && restartApp();
  openSheet(
    `${HEAD('Clé de la synchro')}<p>Note-la hors de cet iPhone. Sans elle, si tu perds tous tes appareils, la copie est illisible, même pour toi.</p><p class="tn" style="overflow-wrap:anywhere;font-size:15px;user-select:all;-webkit-user-select:all">${esc(key)}</p><div class="sfoot"><button id="kyCopy">Copier</button><button class="pri" id="kyOk">C'est noté</button></div>`,
    'Clé de la synchro',
  );
  // Fermée d'un geste ou d'un bouton, la première fois, elle lance la synchro.
  if (fresh) sheetGuard = () => (restartApp(), true);
  $('kyCopy').onclick = async () => {
    await nativeApp.copy(key, true);
    toast('Copiée pour deux minutes');
  };
  $('kyOk').onclick = () => closeSheet();
}

async function addDevice(button) {
  button.disabled = true;
  try {
    const link = {
      a: nativeVault.address,
      i: await nativeVault.invite(),
      k: await nativeVault.key(),
    };
    if (nativeClaude.linked) {
      link.r = nativeClaude.address;
      link.j = await nativeClaude.invite().catch(() => '');
      if (!link.j) delete link.r;
    }
    openSheet(
      `${HEAD('Ajouter un appareil')}<p>Sur l'autre appareil : Réglages, Synchro, « Activer », puis colle ce code. Il sert une fois et expire dans dix minutes.</p><p class="sm mut">Il contient ta clé : ne l'envoie qu'à toi, puis efface le message.</p><div class="sfoot"><button class="pri" id="adCopy">Copier le code</button></div>`,
      'Ajouter un appareil',
    );
    $('adCopy').onclick = async () => {
      await nativeApp.copy(packLink(link), false);
      toast('Code copié');
    };
  } catch (e) {
    toast(`Code pas créé : ${vaultWhy(e?.message)}`);
  }
  button.disabled = false;
}

// Le coffre répond en mots d'ingénieur : ici, ce qui se passe et quoi en faire
const VWHY = {
  'coffre non relié': "aucun serveur n'est relié",
  'action inconnue': "l'app installée est trop ancienne",
  refusé: "tu n'as pas confirmé",
  "cet appareil n'est plus inscrit": 'cet appareil a été retiré, relie-le à nouveau',
  'le coffre a rendu une ancienne version':
    'le serveur a renvoyé une vieille copie, rien de repris',
  'coffre altéré': 'les données du serveur sont abîmées',
  'coffre altéré ou mauvaise clé': "la clé n'ouvre pas ces données",
};
const vaultWhy = m =>
  VWHY[m] ||
  (/injoignable|délai/.test(m || '')
    ? 'serveur injoignable, réessaie plus tard'
    : /^erreur \d/.test(m || '')
      ? `le serveur a un souci (${m.slice(7)}), réessaie plus tard`
      : m || 'raison inconnue');

function syncStatus() {
  if (!CKEY && !lockPending) return ['var(--mut)', 'En attente', 'Crée un code pour commencer'];
  if (syncWhy) return ['var(--dan)', 'Arrêtée', cap(vaultWhy(syncWhy))];
  if (!col)
    return ['var(--mut)', 'Hors ligne', 'Tout est gardé ici et partira au retour du réseau'];
  return ['var(--pos)', 'À jour', syncAt ? agoM(syncAt) : 'Reliée'];
}
const syncState = () => {
  const [c, t, d] = syncStatus();
  return `<span class="ic" style="--c:${c}"><svg><use href="#i-redo"/></svg></span><span class="sp"><b>${t}</b><small class="mut" style="display:block">${esc(d)}</small></span>`;
};
const syncDevices = () =>
  (phoneDevs || [])
    .map(
      d =>
        `<div class="rl"><span>${esc(d.name || 'Appareil')}${d.me ? ' <span class="pill">celui-ci</span>' : ''}<small class="sm mut" style="display:block">${d.since ? 'Ajouté le ' + new Date(d.since).toLocaleDateString('fr-FR') : ''}</small></span>${d.me ? '' : `<button class="ghost dan" data-devx="${esc(d.id)}">Retirer</button>`}</div>`,
    )
    .join('');
function syncCard() {
  if (!window.nativeVault) return '';
  return `<div class="card" style="margin-top:12px" id="syncC">${
    nativeVault.linked
      ? `<div class="row" id="syncS" style="gap:10px;flex-wrap:nowrap">${syncState()}</div><div class="row" style="margin-top:12px;gap:8px">${CKEY ? '<button class="pri" id="syNow">Synchroniser</button>' : '<button class="pri" id="syCode">Créer un code</button>'}<button id="syAdd">Ajouter un appareil</button></div><div id="syncD" style="margin-top:12px">${syncDevices()}</div><div class="row" style="margin-top:12px;gap:8px"><button class="soft" id="syKey">Voir la clé</button><button class="ghost dan" id="syOff">Désactiver ici</button></div>`
      : '<p class="sm mut" style="margin:8px 0 0">Une copie chiffrée sur ton serveur, partagée entre tes appareils. Lui ne peut pas la lire.</p><button class="pri" style="margin-top:12px" id="syOn">Activer</button>'
  }</div>`;
}
function syncPaint() {
  if ($('syncS')) $('syncS').innerHTML = syncState();
}
async function loadDevices() {
  try {
    phoneDevs = await nativeVault.devices();
  } catch (e) {
    return;
  }
  const box = $('syncD');
  if (!box) return;
  box.innerHTML = syncDevices();
  box.querySelectorAll('[data-devx]').forEach(b => {
    b.onclick = () =>
      confirmBox(
        'Retirer cet appareil ?',
        "<p>Il ne pourra plus lire ni écrire sur ton serveur. Ce qu'il a déjà reste chez lui.</p>",
        'Retirer',
        async () => {
          try {
            await nativeVault.revoke(b.dataset.devx);
            loadDevices();
          } catch (e) {
            toast(`Appareil pas retiré : ${vaultWhy(e?.message)}`);
          }
        },
        true,
      );
  });
}

const NOTES = '{{notes}}';
function notesSheet() {
  const day = d =>
    new Date(d + 'T12:00').toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  openSheet(
    `${HEAD('Nouveautés')}${NOTES.map(
      (n, i) =>
        `<details class="more"${i ? '' : ' open'}><summary><span class="sp"><b>Version ${esc(n.version)}</b><small class="mut" style="display:block">${esc(day(n.date))}</small></span><svg class="i"><use href="#i-down"/></svg></summary><ul class="notes">${n.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>`,
    ).join('')}`,
    'Nouveautés',
  );
}

function appCard() {
  if (!window.nativeApp) return '';
  const a = appState || {},
    ready = a.pending ? 'Mise à jour prête' : a.needsIPA ? 'Nouvelle version à installer' : '';
  return `<div class="card" style="margin-top:12px" id="appC"><h2>App</h2><div class="row" style="flex-wrap:nowrap"><span class="sp"><b>Version ${esc(NOTES[0].version)}</b><small class="mut" style="display:block">${ready ? ready + ' · ' : ''}App installée : ${esc(nativeApp.version)}</small></span></div>${
    a.needsIPA
      ? '<p class="sm mut" style="margin:8px 0 0">Celle-ci passe par AltStore ou KSign. Tes données restent.</p>'
      : ''
  }<div class="bkg"><button class="${a.pending ? 'pri' : 'soft'}" id="upGo">${a.pending ? 'Redémarrer' : 'Rechercher une mise à jour'}</button><button class="soft" id="upNew">Nouveautés</button></div></div>`;
}
async function findUpdate(manual) {
  appState = await nativeApp.check(manual);
  if (view === 'reglages' && $('appC')) renderSet();
  if (appState.pending) toast('Mise à jour prête', { label: 'Redémarrer', fn: restartApp });
  else if (manual)
    toast(
      appState.error ||
        (appState.needsIPA ? 'Nouvelle version à installer' : 'Tu as la dernière version'),
    );
}

function phoneWire() {
  const on = (id, fn) => $(id)?.addEventListener('click', e => fn(e.currentTarget));
  on('ncBtn', linkClaude);
  on('syOn', linkSync);
  on('syAdd', addDevice);
  on('syKey', () => showKey(false));
  on('syCode', () => (setupAsk ? lockSetup(setupAsk) : connectRemote()));
  on('syNow', async b => {
    b.disabled = true;
    backAt = 0;
    await comeBack();
    b.disabled = false;
    syncPaint();
  });
  on('syOff', () =>
    confirmBox(
      'Désactiver la synchro ici ?',
      '<p>Tes données restent sur cet iPhone et sur le serveur. Pour la réactiver, il te faudra la clé.</p>',
      'Désactiver',
      async () => {
        await nativeVault.unlink();
        restartApp();
      },
      true,
    ),
  );
  on('upNew', notesSheet);
  on('upGo', b => {
    if (appState?.pending) return restartApp();
    b.disabled = true;
    findUpdate(true);
  });
  if ($('syncD')) loadDevices();
  extrasWire();
}

async function phoneStart() {
  if (!window.nativeApp) return;
  // Swift attend par la même fonction, et pouvait passer avant : l'écran demandé par un widget se
  // perdait. Il n'a son feu vert qu'une fois tout branché.
  const usable = nativeUsable;
  let go;
  const started = new Promise(r => (go = r));
  window.nativeUsable = async () => {
    await started;
    await usable();
  };
  await usable();
  try {
    nativeStart();
  } finally {
    go();
  }
  // Appelé par Swift quand il a fini de chercher, au lancement et au retour dans l'app.
  window.nativeUpdate = () => findUpdate(false);
  findUpdate(false);
  const KEY = 'budget-perso-version',
    seen = localStorage.getItem(KEY);
  if (nativeApp.updated && seen !== nativeApp.build)
    toast('App mise à jour', { label: 'Nouveautés', fn: notesSheet });
  localStorage.setItem(KEY, nativeApp.build);
  if (nativeVault.linked) setInterval(() => document.hidden || comeBack(), 60_000);
}
