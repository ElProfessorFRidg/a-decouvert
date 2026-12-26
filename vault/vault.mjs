import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Refused, toJSON } from './auth.mjs';

const ID = /^[0-9a-f]{64}$/;
const SEALED = /^[A-Za-z0-9+/]+={0,2}$/;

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
    CREATE TABLE IF NOT EXISTS state (one INTEGER PRIMARY KEY CHECK (one = 1), rev INTEGER NOT NULL) STRICT;
    INSERT OR IGNORE INTO state VALUES (1, 0);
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
  const rev = db.prepare('SELECT rev FROM state');
  const next = db.prepare('UPDATE state SET rev = rev + 1');

  // Node ne fait qu'une chose à la fois et tout est synchrone ici : rien ne s'intercale.
  function write(change) {
    db.exec('BEGIN IMMEDIATE');
    try {
      change();
      next.run();
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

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
    rev: () => rev.get().rev,
    list: () => all.all(),
    get: id => one.get(id) || null,
    size: id => size.get(id),
    put(id, data) {
      copy();
      write(() => put.run(id, data));
    },
    delete(id) {
      copy();
      write(() => drop.run(id));
    },
    close: () => db.close(),
  };
}

export function createVault({
  store,
  gate,
  maxDoc = 4 * 1024 * 1024,
  maxDocs = 1000,
  maxTotal = 64 * 1024 * 1024,
  now = Date.now,
}) {
  const idOf = ({ id }) => {
    if (typeof id !== 'string' || !ID.test(id)) throw new Refused(400, 'bad_request');
    return id;
  };

  // Un appareil n'écrit que s'il a vu la dernière version : sinon il écraserait l'autre.
  const upToDate = ({ rev }) => {
    if (!Number.isSafeInteger(rev)) throw new Refused(400, 'bad_request');
    if (rev !== store.rev()) throw new Refused(409, 'conflict');
  };

  const routes = {
    '/check': () => ({ ok: true, coffre: 1 }),
    '/list': () => ({ docs: store.list(), rev: store.rev() }),
    '/get': input => ({ doc: store.get(idOf(input)), rev: store.rev() }),
    '/put'(input) {
      const id = idOf(input);
      const { data } = input;
      if (typeof data !== 'string' || !SEALED.test(data)) throw new Refused(400, 'bad_request');
      if (data.length > maxDoc) throw new Refused(413, 'too_large');
      const others = store.size(id);
      if (others.docs >= maxDocs || others.bytes + data.length > maxTotal)
        throw new Refused(507, 'full');
      upToDate(input);
      store.put(id, data);
      return { ok: true, rev: store.rev() };
    },
    '/delete'(input) {
      const id = idOf(input);
      upToDate(input);
      store.delete(id);
      return { ok: true, rev: store.rev() };
    },
    '/devices': (input, device) => ({ devices: gate.list(device) }),
    '/revoke'({ device }) {
      if (typeof device !== 'string' || !/^[0-9a-f]{32}$/.test(device))
        throw new Refused(400, 'bad_request');
      gate.unpair(device);
      return { ok: true };
    },
    '/unpair'(input, device) {
      gate.unpair(device);
      return { ok: true };
    },
    '/invite': () => ({ invite: gate.invite() }),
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
      if (req.method === 'GET' && req.url === '/health')
        return reply(200, { ok: true, name: 'coffre' });
      if (req.method === 'POST' && req.url === '/pair') {
        await gate.pair(req);
        return reply(200, { ok: true });
      }
      // La signature avant tout le reste : un inconnu n'apprend rien et n'envoie rien.
      const { device, body } = await gate.read(req, maxDoc + 200);
      if (req.method !== 'POST' || !Object.hasOwn(routes, req.url))
        throw new Refused(404, 'not_found');
      reply(200, routes[req.url](toJSON(body), device));
    } catch (error) {
      const refused = error instanceof Refused ? error : new Refused(500, 'internal');
      // Sans les essais freinés, qu'un inconnu peut répéter jusqu'à remplir le disque.
      if (refused.status !== 429)
        console.error(
          new Date(now()).toISOString(),
          refused.status,
          refused.code,
          error.detail || (error.errcode ?? ''),
        );
      if (!res.headersSent) reply(refused.status, { code: refused.code });
    }
  });
  server.headersTimeout = 10_000;
  server.requestTimeout = 60_000;
  server.maxConnections = 50;
  return server;
}
