// Essai réel du coffre en marche, depuis son conteneur : `node check.mjs https://adresse hote:port…`
// Les hôtes sont des voisins qu'il ne doit pas pouvoir joindre. N'utilise qu'un document à part.
import { readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';

const [address, ...neighbours] = process.argv.slice(2);
const id = 'e'.repeat(64);
let failed = 0;
const say = (ok, what, detail = '') => {
  if (!ok) failed++;
  console.log(ok ? 'OK   ' : 'ÉCHEC', what, detail);
};

const post = async (base, path, body, code = process.env.ACCESS_CODE) => {
  try {
    const r = await fetch(base + path, {
      method: 'POST',
      headers: { authorization: `Bearer ${code}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    return { status: r.status, ...(await r.json()) };
  } catch (error) {
    return { status: error.cause?.code || error.name };
  }
};

for (const base of [`http://127.0.0.1:${process.env.PORT || 3000}`, address].filter(Boolean)) {
  console.log(base);
  const stranger = await post(base, '/list', {}, 'faux');
  say(stranger.status === 401, 'refuse sans le code', stranger.status);
  const plain = await post(base, '/put', { id, data: '{"montant":12}' });
  say(plain.status === 400, 'refuse du texte en clair', plain.status);
  const before = (await post(base, '/list', {})).docs?.length;
  const put = await post(base, '/put', { id, data: 'QUJDRA==' });
  say(put.status === 200, 'range', put.status);
  say((await post(base, '/get', { id })).doc?.data === 'QUJDRA==', 'relit');
  await post(base, '/delete', { id });
  const after = (await post(base, '/list', {})).docs?.length;
  say(after === before, 'efface', `${after} documents`);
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
