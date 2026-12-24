import { plain } from './shapes.mjs';

export const SEARCH_TOOL = {
  name: 'web_search',
  description:
    "Cherche sur internet. Donne 1 à 3 requêtes courtes de 3 à 6 mots (nom tel qu'écrit + ville + type probable). Renvoie des extraits de pages web.",
  strict: true,
  input_schema: {
    type: 'object',
    properties: {
      queries: { type: 'array', items: { type: 'string' }, description: 'requêtes courtes' },
    },
    required: ['queries'],
    additionalProperties: false,
  },
};

/** Ni IBAN, ni longue suite de chiffres, ni adresse : une requête part chez les moteurs. */
export const toQuery = query =>
  plain(String(query).slice(0, 400))
    .replace(/\b[A-Z]{2}\d{2}[A-Z0-9 ]{10,}\b/gi, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\d{4,}/g, ' ')
    .replace(/[^\p{L}\p{N}\s'&.,-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);

const page = ({ title, url, content }) => {
  if (!/^https?:\/\/[^\s"'<>\\]{4,300}$/i.test(url)) return null;
  return {
    title: plain(String(title || '')).slice(0, 120),
    url,
    text: plain(String(content || '')).slice(0, 1200),
  };
};

export async function searchWeb(base, queries) {
  const lists = await Promise.allSettled(
    queries.map(async q => {
      const params = new URLSearchParams({ q, format: 'json', language: 'fr' });
      const answer = await fetch(`${base}/search?${params}`, {
        signal: AbortSignal.timeout(12_000),
      });
      if (!answer.ok) throw new Error('recherche ' + answer.status);
      return (await answer.json()).results;
    }),
  );
  const found = lists.filter(l => l.status === 'fulfilled').map(l => l.value);
  if (!found.length) throw new Error('Recherche indisponible');
  // Le premier de chaque requête, puis les deuxièmes.
  const pages = new Map();
  for (let i = 0; i < 6; i++)
    for (const results of found) {
      const p = results[i] && page(results[i]);
      if (p && !pages.has(p.url)) pages.set(p.url, p);
    }
  return [...pages.values()].slice(0, 6);
}
