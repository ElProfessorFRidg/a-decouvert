import {
  createHash,
  createPublicKey,
  generateKeyPairSync,
  randomBytes,
  sign,
  timingSafeEqual,
  verify,
} from 'node:crypto';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';

// Même fichier dans `server/` et `vault/`, qui se déploient séparément. Un test vérifie qu'ils
// restent identiques.

const sha = data => createHash('sha256').update(data).digest();
const SPKI = Buffer.from('3059301306072a8648ce3d020106082a8648ce3d030107034200', 'hex');
const CLOCK = 5 * 60_000;
const INVITE = 10 * 60_000;
const HOUR = 3_600_000;

export class Refused extends Error {
  /** `detail` va dans le journal, jamais dans la réponse. */
  constructor(status, code, detail = '') {
    super(code);
    this.detail = detail;
    this.status = status;
    this.code = code;
  }
}

const message = (audience, method, path, time, nonce, hash) =>
  Buffer.from(['budget-perso', audience, method, path, time, nonce, hash].join('\n'));
const idOf = key => sha(key).toString('hex').slice(0, 32);

export async function readBody(req, max) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > max) throw new Refused(413, 'too_large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export function toJSON(body) {
  try {
    const value = JSON.parse(body.toString('utf8'));
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch {}
  throw new Refused(400, 'bad_request');
}

/**
 * Le code d'accès ne sert qu'à inscrire un appareil. Ensuite, chaque requête est signée par la clé
 * de cet appareil, qui n'en sort jamais : ni le code source, ni une requête copiée ne suffisent.
 * Changer le code d'accès désinscrit tous les appareils.
 */
export function createGate({ audience, accessCode, file, maxDevices = 5, now = Date.now }) {
  if (!accessCode || accessCode.length < 32) throw new Error('ACCESS_CODE : 32 caractères minimum');
  const code = sha(accessCode).toString('hex');
  const started = now();
  const nonces = new Map();
  // En mémoire seulement : un redémarrage les annule.
  const invites = new Map();
  const failures = [];
  let devices = {};
  try {
    const saved = JSON.parse(readFileSync(file, 'utf8'));
    if (saved.code === code) devices = saved.devices;
  } catch {}

  function save() {
    writeFileSync(file + '.new', JSON.stringify({ code, devices }), { mode: 0o600 });
    renameSync(file + '.new', file);
  }

  function fail(reason = 'not_granted', detail = '') {
    while (failures.length && now() - failures[0] > 60_000) failures.shift();
    if (failures.length >= 10) throw new Refused(429, 'rate_limited');
    failures.push(now());
    throw new Refused(401, reason, detail);
  }

  function checkSignature(req, key) {
    const h = name => String(req.headers[name] || '');
    const [time, nonce, hash] = [h('x-time'), h('x-nonce'), h('x-body')];
    if (!/^\d{13}$/.test(time) || !/^[0-9a-f]{32}$/.test(nonce) || !/^[0-9a-f]{64}$/.test(hash))
      fail('not_granted', 'en-têtes');
    const data = message(audience, req.method, req.url, time, nonce, hash);
    let ok = false;
    try {
      const publicKey = createPublicKey({
        key: Buffer.concat([SPKI, key]),
        format: 'der',
        type: 'spki',
      });
      const signature = Buffer.from(h('x-signature'), 'base64');
      ok = verify('sha256', data, { key: publicKey, dsaEncoding: 'ieee-p1363' }, signature);
    } catch {}
    if (!ok) fail('not_granted', 'signature');
    // Les nonces vivent en mémoire : ce qui date d'avant le démarrage pourrait être rejoué.
    if (Math.abs(now() - time) > CLOCK || time < started - 5_000) fail('clock');
    for (const [old, at] of nonces) {
      if (now() - at <= 2 * CLOCK) break;
      nonces.delete(old);
    }
    if (nonces.has(nonce)) fail('replayed');
    nonces.set(nonce, now());
    return hash;
  }

  /** Le code d'accès, ou une invitation donnée par un appareil déjà inscrit. */
  function admits(given) {
    const hash = sha(given);
    const id = hash.toString('hex');
    const until = invites.get(id);
    if (until) invites.delete(id);
    return until > now() || timingSafeEqual(hash, sha(accessCode));
  }

  const sameBody = (body, hash) => {
    if (sha(body).toString('hex') !== hash) fail('not_granted', 'corps');
    return body;
  };

  return {
    /** Vérifie la signature sur les en-têtes, puis seulement lit l'envoi. */
    async read(req, max) {
      const id = String(req.headers['x-device'] || '');
      if (!Object.hasOwn(devices, id)) fail('not_granted', 'appareil inconnu');
      const hash = checkSignature(req, Buffer.from(devices[id].key, 'base64'));
      const quiet = now() - devices[id].at > HOUR;
      devices[id].at = now();
      if (quiet) save();
      return { device: id, body: sameBody(await readBody(req, max), hash) };
    },
    async pair(req) {
      const given = String(req.headers.authorization || '').replace(/^Bearer /, '');
      if (!admits(given)) fail('not_granted', `code faux, ${given.length} caractères reçus`);
      const body = await readBody(req, 1000);
      const { key: sent, name } = toJSON(body);
      const key = Buffer.from(String(sent || ''), 'base64');
      if (key.length !== 65) throw new Refused(400, 'bad_request');
      sameBody(body, checkSignature(req, key));
      const id = idOf(key);
      devices[id] = {
        key: key.toString('base64'),
        name: String(name || '')
          .replace(/[^\p{L}\p{N} .,'’()-]/gu, '')
          .slice(0, 40),
        since: now(),
        at: now(),
      };
      // Une app réinstallée se réinscrit avec une clé neuve : la plus ancienne laisse sa place.
      const ids = Object.keys(devices).sort((a, b) => devices[b].at - devices[a].at);
      for (const old of ids.slice(maxDevices)) delete devices[old];
      save();
    },
    invite() {
      for (const [id, until] of invites) if (until <= now()) invites.delete(id);
      if (invites.size >= 5) invites.delete(invites.keys().next().value);
      const invite = randomBytes(16).toString('hex');
      invites.set(sha(invite).toString('hex'), now() + INVITE);
      return invite;
    },
    list: me =>
      Object.entries(devices)
        .map(([id, { name = '', since = 0, at }]) => ({ id, name, since, at, me: id === me }))
        .sort((a, b) => b.at - a.at),
    unpair(id) {
      delete devices[id];
      save();
    },
  };
}

/** Un appareil pour les tests et `check.mjs` : même signature que `Identity.swift`. */
export function createDevice(audience, base) {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const key = publicKey.export({ format: 'der', type: 'spki' }).subarray(SPKI.length);
  const headers = (path, body, { time = Date.now(), nonce } = {}) => {
    nonce ||= randomBytes(16).toString('hex');
    const hash = sha(body).toString('hex');
    const data = message(audience, 'POST', path, time, nonce, hash);
    return {
      'x-device': idOf(key),
      'x-time': String(time),
      'x-nonce': nonce,
      'x-body': hash,
      'x-signature': sign('sha256', data, {
        key: privateKey,
        dsaEncoding: 'ieee-p1363',
      }).toString('base64'),
    };
  };
  const post = async (path, value = {}, extra = {}) => {
    const body = typeof value === 'string' ? value : JSON.stringify(value);
    const answer = await fetch(base + path, {
      method: 'POST',
      headers: { ...headers(path, body), ...extra },
      body,
      signal: AbortSignal.timeout(90_000),
    });
    return { status: answer.status, ...(await answer.json()) };
  };
  const pair = (code, name) =>
    post('/pair', { key: key.toString('base64'), name }, { authorization: `Bearer ${code}` });
  return { headers, post, pair };
}
