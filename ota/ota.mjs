import { execFile } from 'node:child_process';
import { createHash, createPrivateKey, sign } from 'node:crypto';
import { rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { promisify } from 'node:util';
import { gzipSync } from 'node:zlib';

const run = promisify(execFile);
const CHANNEL = /^(public|pr[1-9]\d{0,5})\.json$/;
const PAGE = /^(public|pr[1-9]\d{0,5})-[1-9]\d{0,8}\.html$/;
const LIMIT = 12_000_000;

const git = async (...args) =>
  (await run('git', args, { encoding: 'buffer', maxBuffer: LIMIT, timeout: 60_000 })).stdout;

/** Les fichiers d'une branche publique, ou null si elle n'a pas bougé depuis `known`. */
export async function readBranch(repository, branch, folder, known) {
  const ref = `refs/heads/${branch}`;
  const [at] = (await git('ls-remote', '--heads', repository, ref)).toString().split('\t');
  if (at === known) return null;
  const files = new Map();
  if (!at) return { at, files };
  // Un dépôt neuf à chaque fois : le dossier est en mémoire et grossirait à chaque version. Sans
  // entretien : git le lance en tâche de fond, et personne ici n'en ramasse le processus.
  rmSync(folder, { recursive: true, force: true });
  await git('init', '--quiet', '--bare', folder);
  const inside = (...args) => git('-C', folder, '-c', 'maintenance.auto=false', ...args);
  await inside('fetch', '--quiet', '--depth', '1', repository, ref);
  for (const name of (await inside('ls-tree', '--name-only', 'FETCH_HEAD')).toString().split('\n'))
    if (CHANNEL.test(name) || PAGE.test(name))
      files.set(name, await inside('cat-file', 'blob', `FETCH_HEAD:${name}`));
  return { at, files };
}

/** Ce qui sera servi : les pages telles quelles, les manifestes signés s'ils décrivent leur page. */
export function publish(files, key) {
  const served = new Map();
  for (const [name, data] of files) {
    if (PAGE.test(name)) served.set(name, data);
    const [, channel] = CHANNEL.exec(name) || [];
    if (!channel) continue;
    const manifest = data.toString();
    let told;
    try {
      told = JSON.parse(manifest);
    } catch {
      told = {};
    }
    const page = files.get(`${channel}-${told.build}.html`);
    if (
      told.channel !== channel ||
      !page ||
      createHash('sha256').update(page).digest('hex') !== told.sha256
    ) {
      console.error(`${name} ne décrit pas sa page : ignoré`);
      continue;
    }
    const signature = sign('sha256', manifest, key).toString('base64');
    served.set(name, Buffer.from(JSON.stringify({ manifest, signature })));
  }
  return new Map([...served].map(([name, data]) => [name, gzipSync(data)]));
}

export function createOta({ repository, branch = 'ota', folder, privateKey, every = 60_000 }) {
  const key = createPrivateKey(privateKey);
  let served = new Map();
  let at = null;

  async function refresh() {
    try {
      const found = await readBranch(repository, branch, folder, at);
      if (!found) return;
      served = publish(found.files, key);
      at = found.at;
      console.log(`${at.slice(0, 7) || 'Branche absente'} : ${[...served.keys()].join(', ')}`);
    } catch (error) {
      // GitHub injoignable : les dernières pages connues restent servies.
      console.error('Lecture impossible :', error.stderr?.toString().trim() || error.message);
    }
  }

  const server = createServer((req, res) => {
    const name = req.url.slice(1);
    const found = served.get(name);
    const headers = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
    if (req.method !== 'GET' || (!found && name !== 'health')) {
      res.writeHead(404, headers).end();
      return;
    }
    if (!found) {
      res.writeHead(200, { ...headers, 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, name: 'ota' }));
      return;
    }
    // Du texte pour un navigateur : la page n'a rien à faire à cette adresse.
    res.writeHead(200, {
      ...headers,
      'content-type': 'text/plain; charset=utf-8',
      'content-encoding': 'gzip',
      'content-length': found.length,
    });
    res.end(found);
  });
  server.headersTimeout = 10_000;
  server.requestTimeout = 20_000;
  server.maxConnections = 50;

  let timer;
  const loop = async () => {
    await refresh();
    timer = setTimeout(loop, every);
  };
  return { server, refresh, start: loop, stop: () => clearTimeout(timer) };
}
