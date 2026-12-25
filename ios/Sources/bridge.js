// Injecté avant la page : ce que Safari fait et pas la vue web d'une app.
(() => {
  navigator.vibrate = pattern => {
    webkit.messageHandlers.vibrate.postMessage([pattern].flat().map(Number));
    return true;
  };

  addEventListener('DOMContentLoaded', () => {
    document.querySelector('meta[name=viewport]').content += ',maximum-scale=1,user-scalable=no';
  });

  // #boot disparaît quand les données sont affichées, #lock quand le bon code est entré.
  const usable = () =>
    document.readyState === 'complete' &&
    document.getElementById('dash') &&
    !document.getElementById('boot') &&
    !document.getElementById('lock');

  // Une mise à jour qui n'arrive jamais jusqu'ici est abandonnée au lancement suivant.
  const shown = () => {
    if (document.readyState === 'complete' && document.getElementById('lock'))
      app({ action: 'shown' });
    if (usable()) return void app({ action: 'ready' });
    setTimeout(shown, 300);
  };
  setTimeout(shown);

  window.nativeUsable = async () => {
    while (!usable()) await new Promise(r => setTimeout(r, 150));
  };

  // Par #fileIn, donc par le même readFiles que le bouton « Choisir des fichiers ».
  window.nativeImport = files => {
    const box = new DataTransfer();
    for (const { name, data } of files)
      box.items.add(new File([Uint8Array.from(atob(data), c => c.charCodeAt(0))], name));
    const input = document.getElementById('fileIn');
    input.files = box.files;
    input.dispatchEvent(new Event('change'));
  };

  // Même contrat que window.claude sur claude.ai, par le relais et le coffre. Swift garde les
  // accès, signe et chiffre.
  const relay = message => webkit.messageHandlers.claude.postMessage(message);
  const vault = message => webkit.messageHandlers.vault.postMessage(message);
  const app = message => webkit.messageHandlers.app.postMessage(message);
  const read = async reply => {
    const answer = JSON.parse(await reply);
    if (answer.error) throw new Error(answer.error);
    return answer;
  };
  // Renvoie un message d'erreur, ou rien si c'est relié.
  const link = (send, fields) =>
    read(send({ action: 'link', ...fields })).then(
      () => '',
      error => error.message,
    );
  const { claude, coffre, version, can = [] } = NATIVE_STATE;
  window.nativeClaude = {
    ...claude,
    link: (address, code) => link(relay, { address, code }),
    unlink: () => relay({ action: 'unlink' }),
    invite: async () => (await read(relay({ action: 'invite' }))).invite,
  };
  window.nativeVault = {
    ...coffre,
    link: (address, code, key) => link(vault, { address, code, key }),
    unlink: () => vault({ action: 'unlink' }),
    key: async () => (await read(vault({ action: 'key' }))).key,
    invite: async () => (await read(vault({ action: 'invite' }))).invite,
    devices: async () => (await read(vault({ action: 'devices' }))).devices,
    revoke: device => read(vault({ action: 'revoke', device })),
  };
  window.nativeApp = {
    ...version,
    // Barre, menus, widgets, rappels… : ce que cet IPA sait faire, voir Native.swift.
    can: name => can.includes(name),
    tell: async (action, value) =>
      read(app({ action, json: JSON.stringify(value === undefined ? null : value) })),
    check: async now => JSON.parse(await app({ action: now ? 'check' : 'state' })),
    restart: () => void app({ action: 'restart' }),
    copy: (text, short) => app({ action: 'copy', text, short: String(!!short) }),
  };
  if (!nativeClaude.linked && !nativeVault.linked) return;

  const fail = code => Object.assign(new Error(code), { code });

  const jpeg = async blob => {
    if (blob.size > 25e6) throw fail('bad_request');
    const image = await createImageBitmap(blob, { imageOrientation: 'from-image' });
    const scale = Math.min(1, 1568 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
  };

  const digest = async text => {
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('');
  };
  const awake = async () => {
    while (document.hidden) await new Promise(r => setTimeout(r, 500));
    // Le réseau revient un peu après l'écran.
    await new Promise(r => setTimeout(r, 800));
  };
  // La veille coupe la connexion, pas le relais : au réveil, la même demande reprend sa réponse.
  const insist = async (body, signal) => {
    for (let left = 5; ; left--) {
      let slept = document.hidden;
      const nap = () => (slept = true);
      document.addEventListener('visibilitychange', nap);
      const answer = JSON.parse(await relay({ action: 'task', body }));
      document.removeEventListener('visibilitychange', nap);
      if (answer.code !== 'upstream' || !slept || !left || signal?.aborted) return answer;
      await awake();
    }
  };

  const ask = async (name, data, { model, modelTier, images = [], tools = [], signal, run }) => {
    const [image] = await Promise.all(images.slice(0, 1).map(jpeg));
    const wish = { task: name, data, image, model, modelTier };
    // `run` : un travail repris après un redémarrage retrouve les réponses déjà reçues.
    const job = await digest((run || crypto.randomUUID()) + JSON.stringify(wish));
    const answer = await insist(JSON.stringify({ ...wish, job }), signal);
    if (answer.code) throw fail(answer.code);
    tools[0]?.found(answer.queries, answer.pages);
    return answer;
  };

  // Le relais ne connaît que des tâches : une consigne écrite par la page n'irait nulle part.
  const sample = async () => {
    throw fail('not_granted');
  };
  sample.task = (name, data, options) => {
    const { signal } = options;
    const cancelled = new Promise((_, reject) => {
      if (signal?.aborted) reject(fail('cancelled'));
      signal?.addEventListener('abort', () => reject(fail('cancelled')));
    });
    return Promise.race([ask(name, data, options), cancelled]);
  };
  sample.limits = async () => ({ images: true, modelTiers: ['quick', 'default', 'complex'] });

  // La page demande si la recherche existe ; c'est le relais qui cherche.
  const mcp = {
    listTools: async server => ({ servers: [{ server, tools: [{ name: 'web_search' }] }] }),
  };

  const store = async (op, id, value) => {
    const answer = JSON.parse(
      await vault({ op, id: id || '', json: value === undefined ? 'null' : JSON.stringify(value) }),
    );
    if (answer.error) throw new Error(answer.error);
    return answer.docs.map(doc => {
      const data = JSON.parse(doc.json);
      return { id: doc.id, exists: true, data: () => data };
    });
  };
  // Un seul utilisateur : la base commune de claude.ai n'existe pas ici.
  const none = {
    get: async () => ({ docs: [] }),
    doc: () => ({ set: async () => {}, delete: async () => {} }),
  };
  const mine = {
    get: async () => ({ docs: await store('list') }),
    doc: id => ({
      get: async () => (await store('get', id))[0] || { exists: false, data: () => undefined },
      set: value => store('set', id, value),
      delete: () => store('delete', id),
    }),
  };
  const db = {
    collection: path => (path === 'data/users/moi' ? mine : none),
    doc: () => none.doc(),
  };
  const user = { id: async () => 'moi', isOwner: async () => false };

  const services = {
    ...(nativeClaude.linked && { sample, mcp }),
    ...(nativeVault.linked && { db, user }),
  };
  window.claude = { use: async name => services[name] || null };
})();
