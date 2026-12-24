import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import { createRelay } from './relay.mjs';

const { ANTHROPIC_API_KEY, ACCESS_CODE = '', MONTHLY_BUDGET_USD = '5' } = process.env;
const dir = process.env.DATA_DIR || '.tmp';
const file = join(dir, 'spend.json');
mkdirSync(dir, { recursive: true });

if (ACCESS_CODE && ACCESS_CODE.length < 20) {
  console.error('ACCESS_CODE doit faire au moins 20 caractères');
  process.exit(1);
}

const month = () => new Date().toISOString().slice(0, 7);
let spend = {};
try {
  spend = JSON.parse(readFileSync(file, 'utf8'));
} catch {}

const ledger = {
  total: () => spend[month()] || 0,
  add(dollars) {
    spend = { [month()]: this.total() + dollars };
    writeFileSync(file + '.new', JSON.stringify(spend));
    renameSync(file + '.new', file);
  },
};

createRelay({
  client: ANTHROPIC_API_KEY ? new Anthropic({ timeout: 100_000, maxRetries: 1 }) : null,
  accessCode: ACCESS_CODE,
  monthlyBudget: Number(MONTHLY_BUDGET_USD) || 0,
  ledger,
  searchUrl: process.env.SEARCH_URL,
}).listen(process.env.PORT || 3000);

const { SEARCH_URL } = process.env;
const search = !SEARCH_URL
  ? 'non réglée'
  : await fetch(`${SEARCH_URL}/search?q=meteo&format=json`, { signal: AbortSignal.timeout(15_000) })
      .then(async r =>
        r.ok ? `${(await r.json()).results.length} résultats` : `erreur ${r.status}`,
      )
      .catch(error => `injoignable (${error.cause?.code || error.name})`);
console.log(`Clé API : ${ANTHROPIC_API_KEY ? 'présente' : 'absente'}. Recherche : ${search}.`);
