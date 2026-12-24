import { createHash, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const ID = /^[0-9a-f]{64}$/;
const SEALED = /^[A-Za-z0-9+/]+={0,2}$/;
const sha = text => createHash('sha256').update(text).digest();

class Refused extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

/**
 * Le coffre range des blocs déjà chiffrés par l'iPhone, sans pouvoir les lire : ni la clé, ni le
 * nom des documents n'arrivent ici.
 */
export function openStore(dir, { copies = 14, now = Date.now } = {}) {
  const copiesDir = join(dir, 'copies');
  mkdirSync(copiesDir, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(dir, 'coffre.db'));
  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA synchronous = FULL;
    PRAGMA secure_delete = ON;
    CREATE TABLE IF NOT EXISTS docs (id TEXT PRIMARY KEY, data TEXT NOT NULL) STRICT;
  `);
  const all = db.prepare('SELECT id, data FROM docs');
  const one = db.prepare('SELECT id, data FROM docs WHERE id = ?');
  const size = db.prepare(
    'SELECT count(*) AS docs, coalesce(sum(length(data)), 0) AS bytes FROM docs WHERE id <> ?',
  );
  const put = db.prepare(
    'INSERT INTO docs VALUES (?, ?) ON CONFLICT (id) DO UPDATE SET data = excluded.data',
  );
  const drop = db.prepare('DELETE FROM docs WHERE id = ?');

  // Avant la première écriture du jour : une erreur de l'app ne détruit pas la seule version.
  function copy() {
    const file = join(copiesDir, new Date(now()).toISOString().slice(0, 10) + '.db');
    if (existsSync(file)) return;
    rmSync(file + '.new', { force: true });
    db.prepare('VACUUM INTO ?').run(file + '.new');
    renameSync(file + '.new', file);
    const old = readdirSync(copiesDir).filter(name => name.endsWith('.db'));
    for (const name of old.sort().slice(0, -copies)) rmSync(join(copiesDir, name));
  }

  return {
    list: () => all.all(),
    get: id => one.get(id) || null,
    size: id => size.get(id),
    put(id, data) {
      copy();
      put.run(id, data);
    },
    delete(id) {
      copy();
      drop.run(id);
    },
    close: () => db.close(),
  };
}

export function createVault({
  store,
  accessCode,
  maxDoc = 4 * 1024 * 1024,
  maxDocs = 1000,
  maxTotal = 64 * 1024 * 1024,
  now = Date.now,
}) {
  if (!accessCode || accessCode.length < 32) throw new Error('ACCESS_CODE : 32 caractères minimum');
  const expected = sha(accessCode);
  const failures = [];

  function authorize(req) {
    const given = (req.headers.authorization || '').replace(/^Bearer /, '');
    // Le bon code passe toujours : les essais d'un inconnu ne bloquent pas le propriétaire.
    if (timingSafeEqual(sha(given), expected)) return;
    while (failures.length && now() - failures[0] > 60_000) failures.shift();
    if (failures.length >= 10) throw new Refused(429, 'rate_limited');
    failures.push(now());
    throw new Refused(401, 'not_granted');
  }

  async function body(req) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > maxDoc + 200) throw new Refused(413, 'too_large');
      chunks.push(chunk);
    }
    try {
      return JSON.parse(Buffer.concat(chunks).toString('utf8')) || {};
    } catch {
      throw new Refused(400, 'bad_request');
    }
  }

  const idOf = ({ id }) => {
    if (typeof id !== 'string' || !ID.test(id)) throw new Refused(400, 'bad_request');
    return id;
  };

  const routes = {
    '/check': () => ({ ok: true, coffre: 1 }),
    '/list': () => ({ docs: store.list() }),
    '/get': input => ({ doc: store.get(idOf(input)) }),
    '/put'(input) {
      const id = idOf(input);
      const { data } = input;
      if (typeof data !== 'string' || !SEALED.test(data)) throw new Refused(400, 'bad_request');
      if (data.length > maxDoc) throw new Refused(413, 'too_large');
      const others = store.size(id);
      if (others.docs >= maxDocs || others.bytes + data.length > maxTotal)
        throw new Refused(507, 'full');
      store.put(id, data);
      return { ok: true };
    },
    '/delete'(input) {
      store.delete(idOf(input));
      return { ok: true };
    },
  };

  const server = createServer(async (req, res) => {
    const reply = (status, data) => {
      res.writeHead(status, {
        'content-type': 'application/json',
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
        // Un envoi refusé n'est pas lu jusqu'au bout : la connexion ne peut plus servir.
        ...(status >= 400 && { connection: 'close' }),
      });
      res.end(JSON.stringify(data));
    };
    try {
      if (req.method === 'GET' && req.url === '/health') return reply(200, { ok: true });
      // Le code avant tout le reste : un inconnu n'apprend rien et n'envoie rien.
      authorize(req);
      if (req.method !== 'POST' || !Object.hasOwn(routes, req.url))
        throw new Refused(404, 'not_found');
      reply(200, routes[req.url](await body(req)));
    } catch (error) {
      const refused = error instanceof Refused ? error : new Refused(500, 'internal');
      // Sans les essais freinés, qu'un inconnu peut répéter jusqu'à remplir le disque.
      if (refused.status !== 429)
        console.error(
          new Date(now()).toISOString(),
          refused.status,
          refused.code,
          error.errcode ?? '',
        );
      if (!res.headersSent) reply(refused.status, { code: refused.code });
    }
  });
  server.headersTimeout = 10_000;
  server.requestTimeout = 60_000;
  server.maxConnections = 50;
  return server;
}
