import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, generateKeyPairSync, verify } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createOta } from '../ota.mjs';

const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const pem = privateKey.export({ type: 'pkcs8', format: 'pem' });

async function start(t) {
  const dir = mkdtempSync(join(tmpdir(), 'ota-'));
  const repository = join(dir, 'repo');
  const git = (...args) =>
    execFileSync('git', ['-c', 'user.name=x', '-c', 'user.email=x@x.test', ...args], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  git('init', '-q', '-b', 'ota', repository);
  const commit = files => {
    for (const [name, data] of Object.entries(files))
      if (data === null) rmSync(join(repository, name));
      else writeFileSync(join(repository, name), data);
    git('-C', repository, 'add', '-A');
    git('-C', repository, 'commit', '-qm', 'x');
  };
  const ota = createOta({ repository, folder: join(dir, 'git'), privateKey: pem });
  ota.server.listen(0, '127.0.0.1');
  await once(ota.server, 'listening');
  t.after(() => {
    ota.server.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const get = name => fetch(`http://127.0.0.1:${ota.server.address().port}/${name}`);
  return { ota, commit, get, repository };
}
const page = (channel, build, html, changes) => ({
  [`${channel}-${build}.html`]: html,
  [`${channel}.json`]: JSON.stringify({
    channel,
    build,
    version: '1.0',
    native: 1,
    sha256: createHash('sha256').update(html).digest('hex'),
    bridge: '',
    ...changes,
  }),
});

test('signe et sert la page de chaque canal', async t => {
  const { ota, commit, get } = await start(t);
  commit({ ...page('public', 3, '<p>é</p>'), ...page('pr1', 4, 'essai') });
  await ota.refresh();
  const { manifest, signature } = await (await get('public.json')).json();
  assert.ok(verify('sha256', manifest, publicKey, Buffer.from(signature, 'base64')));
  assert.equal(JSON.parse(manifest).build, 3);
  assert.equal(await (await get('public-3.html')).text(), '<p>é</p>');
  assert.equal((await get('pr1.json')).status, 200);
  assert.equal((await (await get('health')).json()).name, 'ota');
});

test('suit la branche, et retire un canal fermé', async t => {
  const { ota, commit, get } = await start(t);
  commit(page('pr1', 4, 'un'));
  await ota.refresh();
  commit(page('pr1', 5, 'deux'));
  await ota.refresh();
  assert.equal(JSON.parse((await (await get('pr1.json')).json()).manifest).build, 5);
  assert.equal(await (await get('pr1-4.html')).text(), 'un');
  commit({ 'pr1.json': null, 'pr1-4.html': null, 'pr1-5.html': null, 'x.txt': 'x' });
  await ota.refresh();
  assert.equal((await get('pr1.json')).status, 404);
});

test('ne signe pas un manifeste faux, ne sert rien d’autre', async t => {
  const { ota, commit, get } = await start(t);
  commit({
    ...page('public', 3, 'x', { sha256: '0'.repeat(64) }),
    ...page('pr2', 3, 'x', { channel: 'public' }),
    'pr3.json': '{',
    'secret.txt': 'x',
  });
  await ota.refresh();
  for (const name of ['public.json', 'pr2.json', 'pr3.json', 'secret.txt', '', '../ota.mjs'])
    assert.equal((await get(name)).status, 404, name);
});

test('garde les dernières pages si GitHub ne répond plus', async t => {
  const { ota, commit, get, repository } = await start(t);
  commit(page('public', 3, 'x'));
  await ota.refresh();
  rmSync(repository, { recursive: true });
  await ota.refresh();
  assert.equal((await get('public.json')).status, 200);
});
