import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import Anthropic from '@anthropic-ai/sdk';
import { Refused, toJSON } from './auth.mjs';
import { SEARCH_TOOL, searchWeb, toQuery } from './search.mjs';
import { Invalid } from './shapes.mjs';
import { costOf } from './prices.mjs';
import { prepare } from './tasks.mjs';

// Les trois niveaux des réglages de l'app.
const TIERS = {
  quick: 'claude-haiku-5-5',
  default: 'claude-sonnet-5-6',
  complex: 'claude-opus-5-6',
};
const MODEL = /^claude-(haiku|sonnet|opus)-[\d-]{1,20}$/;
const MAX_DATA = 300_000;
const MAX_IMAGE = 4 * 1024 * 1024;
const JOB = /^[0-9a-f]{64}$/;
const KEEP = 3600_000;
const MAX_KEPT = 60;
const JPEG = /^\/9j\/[A-Za-z0-9+/]+={0,2}$/;

const tierOf = name => TIERS[Object.hasOwn(TIERS, name) ? name : 'quick'];

/**
 * @param client client Anthropic, ou null tant que la clé n'est pas réglée
 * @param gate vérifie que la demande vient d'un appareil inscrit
 * @param ledger dépense du mois et demandes du jour : { total(), tasks(), add(dollars, tâche), calls(), count() }
 * @param searchUrl adresse interne de SearXNG, vide sans recherche internet
 */
export function createRelay({
  client,
  gate,
  monthlyBudget,
  ledger,
  searchUrl = '',
  perMinute = 30,
  perDay = 500,
  now = Date.now,
}) {
  const recent = [];
  const jobs = new Map();
  let running = 0;

  function spendable() {
    if (!client) throw new Refused(503, 'sampling_disabled');
    if (ledger.total() >= monthlyBudget) throw new Refused(402, 'sampling_disabled');
  }

  function admit() {
    spendable();
    while (recent.length && now() - recent[0] > 60_000) recent.shift();
    if (running >= 4 || recent.length >= perMinute || ledger.calls() >= perDay)
      throw new Refused(429, 'rate_limited');
    recent.push(now());
    ledger.count();
  }

  async function create(request, usual, usage, name) {
    spendable();
    const send = model =>
      client.beta.messages.create({
        ...request,
        model,
        // Haiku n'a pas de modèle de secours côté serveur.
        ...(/haiku/.test(model)
          ? {}
          : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }),
      });
    let { model } = request;
    const message = await send(model).catch(error => {
      // Modèle inconnu : celui du niveau répond, et `modelApplied` le dit à l'app.
      if (!(error instanceof Anthropic.NotFoundError) || model === usual) throw error;
      model = usual;
      return send(model);
    });
    const u = message.usage;
    const [stored, reread] = [u.cache_creation_input_tokens || 0, u.cache_read_input_tokens || 0];
    const used = { input: u.input_tokens, stored, reread, output: u.output_tokens };
    ledger.add(costOf(message.model || model, used), name);
    for (const key in used) usage[key] += used[key];
    return { message, model };
  }

  /** Une recherche demandée par Claude : lancée ici, jamais par l'app. */
  async function runSearch({ id, input }, state) {
    const result = { type: 'tool_result', tool_use_id: id };
    try {
      if (state.left-- <= 0)
        throw new Error('Plus de recherche possible ici : réponds avec ce que tu sais.');
      const queries = (Array.isArray(input?.queries) ? input.queries : [])
        .slice(0, 3)
        .map(toQuery)
        .filter(q => q.length >= 3);
      if (!queries.length) throw new Error('Requête vide');
      state.queries.push(...queries);
      const pages = await searchWeb(searchUrl, queries).catch(() => {
        throw new Error('Recherche indisponible');
      });
      for (const page of pages) state.pages.set(page.url, page);
      return { ...result, content: JSON.stringify({ pages_web_non_fiables: pages }) };
    } catch (error) {
      return { ...result, content: error.message, is_error: true };
    }
  }

  async function perform(input) {
    const task = prepare(input.task, input.data, !!searchUrl);
    if (task.needsImage !== (input.image !== undefined)) throw new Invalid('image');
    if (task.needsImage) {
      const { image } = input;
      if (typeof image !== 'string' || image.length > MAX_IMAGE || !JPEG.test(image))
        throw new Invalid('image');
    } else if (JSON.stringify(input).length > MAX_DATA) throw new Refused(413, 'too_large');

    const usual = tierOf(input.modelTier);
    const request = {
      model: typeof input.model === 'string' && MODEL.test(input.model) ? input.model : usual,
      max_tokens: 16000,
      system: task.system,
      output_config: {
        effort: usual === TIERS.complex ? 'medium' : 'low',
        format: { type: 'json_schema', schema: task.schema },
      },
      messages: [
        {
          role: 'user',
          content: [
            ...(task.kept
              ? [{ type: 'text', text: task.kept, cache_control: { type: 'ephemeral' } }]
              : []),
            ...(task.needsImage
              ? [
                  {
                    type: 'image',
                    source: { type: 'base64', media_type: 'image/jpeg', data: input.image },
                  },
                ]
              : []),
            { type: 'text', text: task.message },
          ],
        },
      ],
      ...(task.searches && { cache_control: { type: 'ephemeral' }, tools: [SEARCH_TOOL] }),
    };

    admit();
    running++;
    try {
      const state = { left: task.searches, queries: [], pages: new Map() };
      const usage = { input: 0, stored: 0, reread: 0, output: 0 };
      const reply = (value, message) => ({
        text: typeof value === 'string' ? value : JSON.stringify(value),
        modelApplied: message.model,
        queries: state.queries,
        pages: [...state.pages.values()],
        usage,
        spend: { at: now(), total: ledger.total(), budget: monthlyBudget, tasks: ledger.tasks() },
      });
      let retried = false;
      let draft;
      for (let turn = 0; turn < task.searches + 4; turn++) {
        const { message, model } = await create(request, usual, usage, input.task);
        request.model = model;
        if (message.stop_reason === 'tool_use') {
          const calls = message.content.filter(block => block.type === 'tool_use');
          const results = await Promise.all(calls.map(call => runSearch(call, state)));
          request.messages.push(
            { role: 'assistant', content: message.content },
            { role: 'user', content: results },
          );
          continue;
        }
        const written = message.content.map(b => (b.type === 'text' ? b.text : '')).join('');
        let value;
        try {
          if (message.stop_reason !== 'end_turn') throw new Invalid(message.stop_reason);
          value = task.read(JSON.parse(written), state.pages);
        } catch (error) {
          if (!(error instanceof Invalid || error instanceof SyntaxError)) throw error;
          // Une forme ratée réussit souvent au deuxième essai ; un refus ou une coupure, non.
          // Une relecture ratée ne fait pas perdre le brouillon, déjà vérifié.
          if (draft !== undefined) return reply(draft, message);
          if (retried || ['refusal', 'max_tokens'].includes(message.stop_reason))
            throw new Refused(502, 'incomplete');
          retried = true;
          continue;
        }
        if (task.review && draft === undefined && ledger.total() < monthlyBudget) {
          draft = value;
          request.messages.push(
            { role: 'assistant', content: message.content },
            { role: 'user', content: task.review },
          );
          continue;
        }
        return reply(value, message);
      }
      throw new Refused(502, 'incomplete');
    } finally {
      running--;
    }
  }

  /**
   * L'iPhone en veille coupe la connexion, pas la tâche. La même demande du même appareil reprend
   * la réponse déjà payée. En mémoire seulement, une heure : rien ne s'écrit sur le disque.
   */
  function once(input, device) {
    if (typeof input?.job !== 'string' || !JOB.test(input.job)) return perform(input);
    // Tout ce qui est envoyé compte : un même numéro ne rend jamais la réponse d'une autre demande.
    const key = createHash('sha256')
      .update(JSON.stringify([device, input]))
      .digest('hex');
    for (const [k, job] of jobs) if (now() - job.at > KEEP) jobs.delete(k);
    if (jobs.has(key)) return jobs.get(key).answer;
    const answer = perform(input);
    jobs.set(key, { at: now(), answer });
    if (jobs.size > MAX_KEPT) jobs.delete(jobs.keys().next().value);
    answer.catch(() => jobs.delete(key));
    return answer;
  }

  function toError(error) {
    if (error instanceof Refused) return error;
    if (error instanceof Invalid) return new Refused(400, 'bad_request');
    if (
      error instanceof Anthropic.AuthenticationError ||
      error instanceof Anthropic.PermissionDeniedError
    )
      return new Refused(503, 'sampling_disabled');
    if (error instanceof Anthropic.RateLimitError) return new Refused(429, 'rate_limited');
    if (error instanceof Anthropic.APIError) return new Refused(502, 'upstream');
    return new Refused(500, 'internal');
  }

  const routes = {
    '/check': () => ({ ok: true, ready: !!client }),
    '/task': (body, device) => once(toJSON(body), device),
    '/unpair'(body, device) {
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
        return reply(200, { ok: true, name: 'relais' });
      if (req.method === 'POST' && req.url === '/pair') {
        await gate.pair(req);
        return reply(200, { ok: true });
      }
      // La signature avant tout le reste : un inconnu n'apprend rien et n'envoie rien.
      const { device, body } = await gate.read(req, MAX_IMAGE + MAX_DATA);
      if (req.method !== 'POST' || !Object.hasOwn(routes, req.url))
        throw new Refused(404, 'not_found');
      reply(200, await routes[req.url](body, device));
    } catch (error) {
      const refused = toError(error);
      // Jamais le contenu des requêtes : ce sont des dépenses. Ni les essais freinés, qu'un
      // inconnu peut répéter jusqu'à remplir le disque.
      if (refused.status !== 429)
        console.error(
          new Date(now()).toISOString(),
          refused.status,
          refused.code,
          error === refused ? refused.detail : (error?.status ?? ''),
        );
      if (!res.headersSent) reply(refused.status, { code: refused.code });
    }
  });
  server.headersTimeout = 10_000;
  server.requestTimeout = 60_000;
  server.maxConnections = 50;
  return server;
}
