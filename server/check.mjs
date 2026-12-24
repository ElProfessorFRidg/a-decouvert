// Essai réel du relais en marche, avec un libellé inventé : `node check.mjs` dans le conteneur.
const post = async (path, body) => {
  const started = Date.now();
  const answer = await fetch(`http://127.0.0.1:${process.env.PORT || 3000}${path}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.ACCESS_CODE}` },
    body: JSON.stringify(body),
  });
  return { status: answer.status, ms: Date.now() - started, ...(await answer.json()) };
};

for (const modelTier of ['quick', 'default', 'complex']) {
  const r = await post('/sample', { prompt: 'Réponds seulement : ok', modelTier });
  console.log(modelTier, r.status, r.code || r.modelApplied, `${r.ms} ms`, r.text || '');
}

const body = {
  prompt:
    'Libellé bancaire en France : « CB DECATHLON WASQUEHAL ». Fais une recherche, puis réponds en JSON : {"name": "", "what": ""}',
  modelTier: 'complex',
  tools: [
    {
      name: 'web_search',
      description: 'Cherche sur internet.',
      inputSchema: {
        type: 'object',
        properties: { queries: { type: 'array', items: { type: 'string' } } },
        required: ['queries'],
      },
    },
  ],
  turns: [],
};
for (let turn = 0; turn < 5; turn++) {
  const r = await post('/sample', body);
  console.log('recherche', r.status, r.code || r.modelApplied, `${r.ms} ms`, r.text || '');
  if (!r.content) break;
  const results = [];
  for (const { type, id, input } of r.content) {
    if (type !== 'tool_use') continue;
    const found = await post('/search', { queries: input.queries.slice(0, 3) });
    console.log('  ', input.queries.join(' | '), found.status, found.results?.length);
    results.push({ type: 'tool_result', tool_use_id: id, content: JSON.stringify(found.results) });
  }
  body.turns.push({ role: 'assistant', content: r.content }, { role: 'user', content: results });
}
