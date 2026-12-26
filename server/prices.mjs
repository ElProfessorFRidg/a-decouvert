// Dollars par million de jetons, et part du prix d'entrée payée pour un jeton relu en cache.
const PRICES = {
  'claude-haiku-5-5': [0.1, 0.5, 0.1],
  'claude-sonnet-5-5': [2, 10, 0.05],
  'claude-sonnet-5-6': [2, 10, 0.05],
  'claude-opus-5-5': [4, 20, 0.05],
  'claude-opus-5-6': [4, 20, 0.05],
};
// Un modèle inconnu compte au tarif le plus haut de sa famille : le plafond ne doit jamais
// sous-estimer.
const FAMILIES = { haiku: [1, 5, 0.1], sonnet: [3, 15, 0.1], opus: [5, 25, 0.1] };
// Haiku coûte cinq fois plus au-delà.
const LONG = 100_000;

/** Ce que coûte une réponse ; `usage` : jetons lus, mis en cache, relus en cache, écrits. */
export function costOf(model, { input, stored, reread, output }) {
  const family = Object.keys(FAMILIES).find(name => model.includes(name)) || 'opus';
  const [read, written, again] = PRICES[model] || FAMILIES[family];
  const long = family === 'haiku' && input + stored + reread > LONG ? 5 : 1;
  return (long * ((input + stored * 1.25 + reread * again) * read + output * written)) / 1e6;
}
