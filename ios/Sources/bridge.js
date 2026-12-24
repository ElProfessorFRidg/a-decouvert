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
    !document.getElementById('boot') &&
    !document.getElementById('lock');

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

  // Même contrat que window.claude sur claude.ai, par le relais et le coffre. Les codes et la clé
  // restent côté Swift.
  const relay = message => webkit.messageHandlers.claude.postMessage(message);
  window.nativeClaude = { linked: CLAUDE_LINKED, connect: () => void relay({ action: 'connect' }) };
  const vault = message => webkit.messageHandlers.vault.postMessage(message);
  window.nativeVault = { linked: VAULT_LINKED, connect: () => void vault({ action: 'connect' }) };
  if (!nativeClaude.linked && !nativeVault.linked) return;

  const fail = code => Object.assign(new Error(code), { code });

  const jpeg = async blob => {
    const image = await createImageBitmap(blob, { imageOrientation: 'from-image' });
    const scale = Math.min(1, 1568 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.85).split(',')[1];
  };

  const ask = async (action, body) => {
    const answer = JSON.parse(await relay({ action, body: JSON.stringify(body) }));
    if (answer.code) throw fail(answer.code);
    return answer;
  };

  const runTool = async (tools, { id, name, input }) => {
    const result = { type: 'tool_result', tool_use_id: id };
    try {
      const output = await tools.find(tool => tool.name === name).execute(input);
      return { ...result, content: typeof output === 'string' ? output : JSON.stringify(output) };
    } catch (error) {
      return { ...result, content: String(error?.message || error), is_error: true };
    }
  };

  const sample = async (prompt, options = {}) => {
    const { model, modelTier, effort, images = [], tools = [], signal } = options;
    const cancelled = new Promise((_, reject) => {
      if (signal?.aborted) reject(fail('cancelled'));
      signal?.addEventListener('abort', () => reject(fail('cancelled')));
    });
    const converse = async () => {
      const body = {
        prompt,
        model,
        modelTier,
        effort,
        images: await Promise.all(images.map(jpeg)),
      };
      body.tools = tools.map(({ name, description, inputSchema }) => ({
        name,
        description,
        inputSchema,
      }));
      body.turns = [];
      for (let turn = 0; turn < 8 && !signal?.aborted; turn++) {
        const answer = await ask('sample', body);
        if (!answer.content) return answer;
        const calls = answer.content.filter(block => block.type === 'tool_use');
        body.turns.push(
          { role: 'assistant', content: answer.content },
          { role: 'user', content: await Promise.all(calls.map(call => runTool(tools, call))) },
        );
      }
      throw fail('incomplete');
    };
    return Promise.race([converse(), cancelled]);
  };
  sample.limits = async () => ({ images: true, modelTiers: ['quick', 'default', 'complex'] });

  // La recherche passe par le relais ; la page croit parler à son connecteur habituel.
  const mcp = {
    listTools: async server => ({ servers: [{ server, tools: [{ name: 'web_search' }] }] }),
    callTool: async (server, name, { search_queries: queries }) => ({
      payload: await ask('search', { queries }),
    }),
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
