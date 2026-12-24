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

  // Même contrat que window.claude sur claude.ai, par le relais. Le code d'accès reste côté Swift.
  const relay = message => webkit.messageHandlers.claude.postMessage(message);
  window.nativeClaude = { linked: LINKED, connect: () => void relay({ action: 'connect' }) };
  if (!LINKED) return;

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

  const sample = async (prompt, { model, modelTier, effort, images = [], signal } = {}) => {
    const cancelled = new Promise((_, reject) => {
      if (signal?.aborted) reject(fail('cancelled'));
      signal?.addEventListener('abort', () => reject(fail('cancelled')));
    });
    const send = async () => {
      const body = {
        prompt,
        model,
        modelTier,
        effort,
        images: await Promise.all(images.map(jpeg)),
      };
      const answer = JSON.parse(await relay({ action: 'sample', body: JSON.stringify(body) }));
      if (answer.code) throw fail(answer.code);
      return answer;
    };
    return Promise.race([send(), cancelled]);
  };
  sample.limits = async () => ({ images: true, modelTiers: ['quick', 'default', 'complex'] });

  // Ni synchro ni recherche internet : ces services-là restent absents.
  window.claude = { use: async name => (name === 'sample' ? sample : null) };
})();
