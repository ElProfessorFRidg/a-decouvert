// Essai réel du coffre en marche, depuis son conteneur : `node check.mjs https://adresse hote:port…`
// Les hôtes sont des voisins qu'il ne doit pas pouvoir joindre. N'utilise qu'un document à part.
import { readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { createDevice } from './auth.mjs';

const [address, ...neighbours] = process.argv.slice(2);
const id = 'e'.repeat(64);
let failed = 0;
const say = (ok, what, detail = '') => {
  if (!ok) failed++;
  console.log(ok ? 'OK   ' : 'ÉCHEC', what, detail);
};

const { ACCESS_CODE } = process.env;
for (const base of [`http://127.0.0.1:${process.env.PORT || 3000}`, address].filter(Boolean)) {
  console.log(base);
  const { post, pair, headers } = createDevice('coffre', base);
  const stranger = await post('/list', {}, { authorization: `Bearer ${ACCESS_CODE}` });
  say(stranger.status === 401, 'refuse un appareil inconnu, même avec le code', stranger.status);
  say((await pair('faux')).status === 401, 'refuse un mauvais code');
  const paired = await pair(ACCESS_CODE);
  say(paired.status === 200, 'inscrit un appareil', paired.status);
  const copied = { method: 'POST', headers: headers('/list', '{}'), body: '{}' };
  const first = await fetch(base + '/list', copied);
  const second = await fetch(base + '/list', copied);
  say(first.status === 200 && second.status === 401, 'refuse une requête copiée', second.status);
  const plain = await post('/put', { id, data: '{"montant":12}' });
  say(plain.status === 400, 'refuse du texte en clair', plain.status);
  const { docs, rev } = await post('/list');
  const before = docs?.length;
  const put = await post('/put', { id, data: 'QUJDRA==', rev });
  say(put.status === 200, 'range', put.status);
  const late = await post('/put', { id, data: 'QUJDRA==', rev });
  say(late.status === 409, 'refuse un appareil en retard', late.status);
  say((await post('/get', { id })).doc?.data === 'QUJDRA==', 'relit');
  await post('/delete', { id, rev: put.rev });
  const after = (await post('/list')).docs?.length;
  say(after === before, 'efface', `${after} documents`);
  const { invite } = await post('/invite');
  const guest = createDevice('coffre', base);
  say((await guest.pair(invite)).status === 200, 'inscrit un second appareil sur invitation');
  say((await guest.pair(invite)).status === 401, "refuse l'invitation déjà utilisée");
  await guest.post('/unpair');
  await post('/unpair');
  say((await post('/list')).status === 401, 'se désinscrit');
}

console.log('conteneur');
const status = readFileSync('/proc/self/status', 'utf8');
say(process.getuid() !== 0, 'pas administrateur', `uid ${process.getuid()}`);
say(/CapBnd:\s+0+\n/.test(status), 'aucun droit système');
say(/NoNewPrivs:\s+1/.test(status), 'ne peut pas en gagner');
say((statSync(process.env.DATA_DIR).mode & 0o077) === 0, 'données fermées aux autres comptes');
let writable = true;
try {
  writeFileSync('/app/x', '');
  rmSync('/app/x');
} catch {
  writable = false;
}
say(!writable, 'code non modifiable');

for (const neighbour of neighbours) {
  const [host, port] = neighbour.split(':');
  const result = await new Promise(done => {
    const socket = connect({ host, port, timeout: 4000 });
    socket.on('connect', () => done('joignable'));
    socket.on('error', error => done(error.code));
    socket.on('timeout', () => done('délai'));
  });
  say(result !== 'joignable', `voisin ${host}`, result);
}
process.exit(failed ? 1 : 0);
