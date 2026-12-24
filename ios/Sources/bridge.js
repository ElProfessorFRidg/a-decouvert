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
})();
