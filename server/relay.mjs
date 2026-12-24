import { createHash, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import Anthropic from '@anthropic-ai/sdk';

// Les trois niveaux des réglages de l'app.
const TIERS = {
  quick: 'claude-haiku-5-5',
  default: 'claude-sonnet-5-6',
  complex: 'claude-opus-5-6',
};
// Dollars par million de jetons, au tarif le plus haut de chaque famille : le plafond ne doit
// jamais sous-estimer.
const PRICES = { haiku: [1, 5], sonnet: [3, 15], opus: [5, 25] };
const MODEL = /^claude-(haiku|sonnet|opus)-[\d-]+$/;
const EFFORTS = ['low', 'medium', 'high'];
const MAX_BODY = 6 * 1024 * 1024;

const sha = text => createHash('sha256').update(text).digest();

class Refused extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

/**
 * @param client client Anthropic, ou null tant que la clé n'est pas réglée
 * @param ledger dépense du mois : { total(), add(dollars) }
 */
export function createRelay({ client, accessCode, monthlyBudget, ledger, now = Date.now }) {
  const failures = [];
  let running = 0;

  function authorize(req) {
    const given = (req.headers.authorization || '').replace(/^Bearer /, '');
    // Le bon code passe toujours : les essais d'un inconnu ne bloquent pas le propriétaire.
    if (accessCode && timingSafeEqual(sha(given), sha(accessCode))) return;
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
      if (size > MAX_BODY) throw new Refused(413, 'too_large');
      chunks.push(chunk);
    }
    try {
      return JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
      throw new Refused(400, 'bad_request');
    }
  }

  function toRequest({ prompt, model, modelTier, effort, images = [] }) {
    if (typeof prompt !== 'string' || !prompt || !Array.isArray(images) || images.length > 4)
      throw new Refused(400, 'bad_request');
    const chosen = MODEL.test(model) ? model : TIERS[modelTier] || TIERS.quick;
    return {
      model: chosen,
      max_tokens: 16000,
      output_config: {
        effort: EFFORTS.includes(effort) ? effort : modelTier === 'complex' ? 'medium' : 'low',
      },
      messages: [
        {
          role: 'user',
          content: [
            ...images.map(data => ({
              type: 'image',
              source: { type: 'base64', media_type: 'image/jpeg', data: String(data) },
            })),
            { type: 'text', text: prompt },
          ],
        },
      ],
      // Haiku n'a pas de modèle de secours côté serveur.
      ...(/haiku/.test(chosen)
        ? {}
        : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }),
    };
  }

  async function sample(req) {
    const input = (await body(req)) || {};
    let request = toRequest(input);
    if (!client) throw new Refused(503, 'sampling_disabled');
    if (ledger.total() >= monthlyBudget) throw new Refused(402, 'sampling_disabled');
    if (running >= 4) throw new Refused(429, 'rate_limited');
    running++;
    let message;
    try {
      message = await client.beta.messages.create(request).catch(error => {
        // Modèle inconnu : celui du niveau répond, et `modelApplied` le dit à l'app.
        const usual = TIERS[input.modelTier] || TIERS.quick;
        if (!(error instanceof Anthropic.NotFoundError) || request.model === usual) throw error;
        request = toRequest({ ...input, model: usual });
        return client.beta.messages.create(request);
      });
    } finally {
      running--;
    }
    const [read, written] = PRICES[MODEL.exec(request.model)[1]];
    const u = message.usage;
    ledger.add((u.input_tokens * read + u.output_tokens * written) / 1e6);
    if (message.stop_reason !== 'end_turn') throw new Refused(502, 'incomplete');
    return {
      text: message.content.map(b => (b.type === 'text' ? b.text : '')).join(''),
      modelApplied: message.model,
    };
  }

  function toError(error) {
    if (error instanceof Refused) return error;
    if (
      error instanceof Anthropic.AuthenticationError ||
      error instanceof Anthropic.PermissionDeniedError
    )
      return new Refused(503, 'sampling_disabled');
    if (error instanceof Anthropic.RateLimitError) return new Refused(429, 'rate_limited');
    if (error instanceof Anthropic.APIError) return new Refused(502, 'upstream');
    return new Refused(500, 'internal');
  }

  return createServer(async (req, res) => {
    const reply = (status, data) => {
      res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify(data));
    };
    try {
      if (req.method === 'GET' && req.url === '/health') return reply(200, { ok: true });
      if (req.method !== 'POST' || !['/sample', '/check'].includes(req.url))
        return reply(404, { code: 'not_found' });
      authorize(req);
      if (req.url === '/check') return reply(200, { ok: true, ready: !!client });
      reply(200, await sample(req));
    } catch (error) {
      const refused = toError(error);
      // Jamais le contenu des requêtes : ce sont des dépenses.
      console.error(
        new Date(now()).toISOString(),
        refused.status,
        refused.code,
        error?.status ?? '',
      );
      reply(refused.status, { code: refused.code });
    }
  });
}
