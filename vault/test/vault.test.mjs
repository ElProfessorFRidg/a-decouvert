import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createVault, openStore } from '../vault.mjs';

const CODE = 'un-code-de-test-de-plus-de-trente-deux-caracteres';
const A = 'a'.repeat(64);
const B = 'b'.repeat(64);

async function start(t, options = {}, dir = mkdtempSync(join(tmpdir(), 'coffre-'))) {
  const store = openStore(dir, options);
  const server = createVault({ store, accessCode: CODE, ...options }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.close();
    server.closeAllConnections();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const { port } = server.address();
  const post = async (path, body, code = CODE) => {
    const r = await fetch(`http://127.0.0.1:${port}${path}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${code}` },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
    return { status: r.status, ...(await r.json()) };
  };
  return { post, port, dir };
}

test('range, relit, remplace et efface', async t => {
  const { post } = await start(t);
  assert.deepEqual((await post('/list', {})).docs, []);
  await post('/put', { id: A, data: 'AAAA' });
  await post('/put', { id: A, data: 'BBBB' });
  await post('/put', { id: B, data: 'CCCC' });
  assert.equal((await post('/get', { id: A })).doc.data, 'BBBB');
  assert.equal((await post('/list', {})).docs.length, 2);
  await post('/delete', { id: A });
  assert.equal((await post('/get', { id: A })).doc, null);
});

test('sans le code : ni lecture, ni écriture, ni liste des adresses', async t => {
  const { post, port } = await start(t);
  await post('/put', { id: A, data: 'AAAA' });
  for (const [path, body] of [
    ['/list', {}],
    ['/get', { id: A }],
    ['/put', { id: A, data: 'BBBB' }],
    ['/delete', { id: A }],
    ['/nulle-part', {}],
  ])
    assert.deepEqual(await post(path, body, 'faux'), { status: 401, code: 'not_granted' });
  assert.equal((await fetch(`http://127.0.0.1:${port}/list`)).status, 401);
  assert.equal((await post('/get', { id: A })).doc.data, 'AAAA');
});

test('un inconnu est freiné, pas le propriétaire', async t => {
  const { post } = await start(t);
  for (let i = 0; i < 10; i++) assert.equal((await post('/list', {}, 'faux' + i)).status, 401);
  assert.equal((await post('/list', {}, 'encore')).status, 429);
  assert.equal((await post('/list', {})).status, 200);
});

test('refuse un gros envoi sans code avant de le lire', async t => {
  const { port } = await start(t);
  const socket = connect(port, '127.0.0.1');
  socket.on('error', () => {});
  socket.write('POST /put HTTP/1.1\r\nHost: x\r\nContent-Length: 900000000\r\n\r\n{');
  const [answer] = await once(socket, 'data');
  assert.match(String(answer), /^HTTP\/1\.1 401/);
  socket.destroy();
});

test('refuse ce qui n’est pas un bloc chiffré, trop gros ou en trop', async t => {
  const { post } = await start(t, { maxDoc: 1000, maxDocs: 2, maxTotal: 1500 });
  for (const body of [
    '{',
    'null',
    {},
    { id: '../x', data: 'AAAA' },
    { id: "a' OR 1=1 --", data: 'AAAA' },
    { id: [A], data: 'AAAA' },
    { id: A, data: '{"montant":12}' },
    { id: A, data: 12 },
  ])
    assert.equal((await post('/put', body)).status, 400);
  assert.equal((await post('/put', { id: A, data: 'A'.repeat(1004) })).status, 413);
  assert.equal((await post('/put', { id: A, data: 'A'.repeat(5000) })).status, 413);
  assert.equal((await post('/put', { id: A, data: 'A'.repeat(1000) })).status, 200);
  assert.equal((await post('/put', { id: B, data: 'A'.repeat(600) })).status, 507);
  assert.equal((await post('/put', { id: B, data: 'AAAA' })).status, 200);
  assert.equal((await post('/put', { id: 'c'.repeat(64), data: 'AAAA' })).status, 507);
  assert.equal((await post('/put', { id: A, data: 'BBBB' })).status, 200);
});

test('garde une copie par jour, et les plus récentes seulement', async t => {
  let day = Date.parse('2026-01-01');
  const { post, dir } = await start(t, { copies: 3, now: () => day });
  for (let i = 0; i < 5; i++, day += 86_400_000)
    for (const data of ['AAAA', 'BBBB']) await post('/put', { id: A, data: data + 'AAA' + i });
  const copies = readdirSync(join(dir, 'copies')).sort();
  assert.deepEqual(copies, ['2026-01-03.db', '2026-01-04.db', '2026-01-05.db']);
  assert.match(readFileSync(join(dir, 'copies', copies[2]), 'latin1'), /BBBBAAA3/);
});

test('un bloc effacé ne reste pas dans le fichier', async t => {
  const { post, dir } = await start(t);
  await post('/put', { id: A, data: 'SECRETSECRET' });
  assert.match(readFileSync(join(dir, 'coffre.db'), 'latin1'), /SECRETSECRET/);
  await post('/delete', { id: A });
  assert.doesNotMatch(readFileSync(join(dir, 'coffre.db'), 'latin1'), /SECRETSECRET/);
});

test('ne démarre pas sans vrai code', () => {
  for (const accessCode of [undefined, '', 'court'])
    assert.throws(() => createVault({ store: {}, accessCode }), /ACCESS_CODE/);
});
