import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createDevice, createGate, Refused } from '../auth.mjs';

const CODE = 'un-code-de-test-de-plus-de-trente-deux-caracteres';

async function start(t, options = {}, dir = mkdtempSync(join(tmpdir(), 'cles-'))) {
  const gate = createGate({
    audience: 'essai',
    accessCode: CODE,
    file: join(dir, 'devices.json'),
    ...options,
  });
  const server = createServer(async (req, res) => {
    let answer = { ok: true };
    try {
      if (req.url === '/pair') await gate.pair(req);
      else answer = { body: String((await gate.read(req, 100)).body) };
    } catch (error) {
      if (!(error instanceof Refused)) throw error;
      res.statusCode = error.status;
      answer = { code: error.code };
    }
    res.setHeader('connection', 'close');
    res.end(JSON.stringify(answer));
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  });
  return { dir, base: `http://127.0.0.1:${server.address().port}` };
}

test('les deux services ont la même vérification', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
  assert.equal(read('../auth.mjs'), read('../../vault/auth.mjs'));
});

test('sans inscription, le code d’accès ne donne rien', async t => {
  const { base } = await start(t);
  const stranger = createDevice('essai', base);
  assert.equal((await stranger.post('/x', {}, { authorization: `Bearer ${CODE}` })).status, 401);
  assert.equal((await stranger.pair('faux')).status, 401);
  assert.equal((await stranger.pair(CODE)).status, 200);
  assert.equal((await stranger.post('/x', '{"a":1}')).body, '{"a":1}');
});

test('on ne s’inscrit pas avec la clé d’un autre', async t => {
  const { base } = await start(t);
  const mine = createDevice('essai', base);
  const body = JSON.stringify({ key: Buffer.alloc(65, 4).toString('base64') });
  const headers = { ...mine.headers('/pair', body), authorization: `Bearer ${CODE}` };
  assert.equal((await fetch(base + '/pair', { method: 'POST', headers, body })).status, 401);
});

test('une requête copiée, modifiée ou détournée est refusée', async t => {
  const { base } = await start(t);
  const phone = createDevice('essai', base);
  await phone.pair(CODE);
  const send = async (headers, body = '{}', path = '/x') =>
    (await fetch(base + path, { method: 'POST', headers, body })).status;
  const headers = phone.headers('/x', '{}');
  assert.equal(await send(headers), 200);
  assert.equal(await send(headers), 401, 'rejouée');
  assert.equal(await send(phone.headers('/x', '{}'), '{"b":1}'), 401, 'contenu changé');
  assert.equal(await send(phone.headers('/x', '{}'), '{}', '/y'), 401, 'adresse changée');
  const late = Date.now() - 6 * 60_000;
  assert.equal(await send(phone.headers('/x', '{}', { time: late })), 401, 'trop vieille');
  for (const name of ['x-time', 'x-nonce', 'x-body', 'x-signature', 'x-device'])
    assert.equal(await send({ ...phone.headers('/x', '{}'), [name]: '__proto__' }), 401, name);
  assert.equal(
    await createDevice('autre', base)
      .pair(CODE)
      .then(r => r.status),
    401,
  );
});

test('une requête d’avant le redémarrage ne repasse pas', async t => {
  const first = await start(t);
  const phone = createDevice('essai', first.base);
  await phone.pair(CODE);
  const headers = phone.headers('/x', '{}', { time: Date.now() - 20_000 });
  const second = await start(t, {}, first.dir);
  const r = await fetch(second.base + '/x', { method: 'POST', headers, body: '{}' });
  assert.deepEqual([r.status, await r.json()], [401, { code: 'clock' }]);
  assert.equal(
    (
      await fetch(second.base + '/x', {
        method: 'POST',
        headers: phone.headers('/x', '{}'),
        body: '{}',
      })
    ).status,
    200,
    'l’inscription, elle, est gardée',
  );
});

test('changer le code désinscrit tout le monde', async t => {
  const first = await start(t);
  const phone = createDevice('essai', first.base);
  await phone.pair(CODE);
  const { base } = await start(t, { accessCode: 'nouveau-' + CODE }, first.dir);
  const r = await fetch(base + '/x', {
    method: 'POST',
    headers: phone.headers('/x', '{}'),
    body: '{}',
  });
  assert.equal(r.status, 401);
});

test('la place d’un appareil oublié revient au nouveau', async t => {
  let now = Date.now();
  const { base } = await start(t, { maxDevices: 2, now: () => now });
  const phones = [1, 2, 3].map(() => createDevice('essai', base));
  await phones[0].pair(CODE);
  now += 10;
  await phones[1].pair(CODE);
  now += 10;
  await phones[0].post('/x');
  now += 10;
  await phones[2].pair(CODE);
  const states = [];
  for (const phone of phones) states.push((await phone.post('/x')).status);
  assert.deepEqual(states, [200, 401, 200]);
});

test('un inconnu est freiné, pas le propriétaire', async t => {
  const { base } = await start(t);
  const phone = createDevice('essai', base);
  await phone.pair(CODE);
  const stranger = createDevice('essai', base);
  for (let i = 0; i < 10; i++) assert.equal((await stranger.pair('faux' + i)).status, 401);
  assert.equal((await stranger.pair('encore')).status, 429);
  assert.equal((await phone.post('/x')).status, 200);
});

test('ne démarre pas sans vrai code', () => {
  for (const accessCode of [undefined, '', 'court'])
    assert.throws(() => createGate({ accessCode }), /ACCESS_CODE/);
});
