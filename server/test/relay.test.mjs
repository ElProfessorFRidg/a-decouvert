import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import Anthropic from '@anthropic-ai/sdk';
import { createRelay } from '../relay.mjs';

const CODE = 'un-code-de-test-assez-long';

async function start(t, { reply, budget = 1, client } = {}) {
  const sent = [];
  let spent = 0;
  const fake = {
    beta: {
      messages: {
        create: async request => {
          sent.push(request);
          if (reply instanceof Error) throw reply;
          if (request.model === 'claude-opus-9-9')
            throw new Anthropic.NotFoundError(404, {}, '', new Headers());
          return {
            model: request.model,
            stop_reason: 'end_turn',
            content: [
              { type: 'thinking', thinking: '' },
              { type: 'text', text: '{"ok":1}' },
            ],
            usage: { input_tokens: 1000, output_tokens: 100 },
            ...reply,
          };
        },
      },
    },
  };
  const server = createRelay({
    client: client === undefined ? fake : client,
    accessCode: CODE,
    monthlyBudget: budget,
    ledger: { total: () => spent, add: d => (spent += d) },
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const post = async (path, body, code = CODE) => {
    const r = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${code}` },
      body: JSON.stringify(body),
    });
    return { status: r.status, ...(await r.json()) };
  };
  return { post, sent, spent: () => spent };
}

test('répond avec le texte et le modèle', async t => {
  const { post, sent, spent } = await start(t);
  const r = await post('/sample', { prompt: 'x', modelTier: 'quick' });
  assert.deepEqual(r, { status: 200, text: '{"ok":1}', modelApplied: 'claude-haiku-5-5' });
  assert.equal(sent[0].fallbacks, undefined);
  assert.ok(spent() > 0);
});

test('suit le niveau ou le modèle demandé, jamais un autre', async t => {
  const { post, sent } = await start(t);
  await post('/sample', { prompt: 'x', modelTier: 'complex' });
  await post('/sample', { prompt: 'x', model: 'claude-sonnet-5-5' });
  await post('/sample', { prompt: 'x', model: 'claude-fable-5-2', modelTier: 'default' });
  assert.deepEqual(
    sent.map(s => s.model),
    ['claude-opus-5-6', 'claude-sonnet-5-5', 'claude-sonnet-5-6'],
  );
  assert.equal(sent[0].fallbacks, 'default');
});

test('refuse un mauvais code, puis bloque les essais en série', async t => {
  const { post, sent } = await start(t);
  for (let i = 0; i < 10; i++)
    assert.equal((await post('/sample', { prompt: 'x' }, 'faux')).status, 401);
  assert.equal((await post('/sample', { prompt: 'x' }, 'faux')).status, 429);
  assert.equal(sent.length, 0);
  assert.equal((await post('/sample', { prompt: 'x' })).status, 200);
});

test('refuse tout sans code réglé', async t => {
  const server = createRelay({ client: null, accessCode: '', monthlyBudget: 1, ledger: {} });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const r = await fetch(`http://127.0.0.1:${server.address().port}/check`, { method: 'POST' });
  assert.equal(r.status, 401);
});

test('s’arrête au plafond du mois', async t => {
  const { post, sent } = await start(t, { budget: 0.0001 });
  assert.equal((await post('/sample', { prompt: 'x', modelTier: 'complex' })).status, 200);
  const r = await post('/sample', { prompt: 'x' });
  assert.deepEqual([r.status, r.code], [402, 'sampling_disabled']);
  assert.equal(sent.length, 1);
});

test('traduit les pannes sans recopier leur détail', async t => {
  const limited = new Anthropic.RateLimitError(429, {}, 'secret', new Headers());
  assert.deepEqual(await (await start(t, { reply: limited })).post('/sample', { prompt: 'x' }), {
    status: 429,
    code: 'rate_limited',
  });
  const cut = await start(t, { reply: { stop_reason: 'max_tokens' } });
  assert.equal((await cut.post('/sample', { prompt: 'x' })).code, 'incomplete');
  const none = await start(t, { client: null });
  assert.equal((await none.post('/sample', { prompt: 'x' })).code, 'sampling_disabled');
});

test('refuse une requête vide', async t => {
  const { post } = await start(t);
  assert.equal((await post('/sample', {})).status, 400);
});

test('remplace un modèle inconnu par celui du niveau, et le dit', async t => {
  const { post } = await start(t);
  const r = await post('/sample', { prompt: 'x', model: 'claude-opus-9-9', modelTier: 'quick' });
  assert.deepEqual([r.status, r.modelApplied], [200, 'claude-haiku-5-5']);
});
