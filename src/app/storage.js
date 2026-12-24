const LKEY = 'budget-perso-v2',
  LKEY1 = 'budget-perso-v1';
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
// Une sauvegarde automatique au démarrage (liens, migration) n'est pas une modification faite
// pendant le chargement
let autoSv = false;
function touched() {
  if (autoSv) return;
  S.updatedAt = Math.max(Date.now(), (S.updatedAt || 0) + 1);
  if (!remoteLoaded && !autoSv) dirtyBeforeRemote = true;
}
