import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import { createGate } from './auth.mjs';
import { createRelay } from './relay.mjs';

const { ANTHROPIC_API_KEY, ACCESS_CODE, MONTHLY_BUDGET_USD = '5' } = process.env;
const dir = process.env.DATA_DIR || '.tmp';
const file = join(dir, 'spend.json');
mkdirSync(dir, { recursive: true, mode: 0o700 });

const month = () => new Date().toISOString().slice(0, 7);
const day = () => new Date().toISOString().slice(0, 10);
let spend = {};
try {
  spend = JSON.parse(readFileSync(file, 'utf8'));
} catch {}

function save(changes) {
  spend = {
    [month()]: ledger.total(),
    [day()]: ledger.calls(),
    tasks: { [month()]: ledger.tasks() },
    ...changes,
  };
  writeFileSync(file + '.new', JSON.stringify(spend));
  renameSync(file + '.new', file);
}
const ledger = {
  total: () => spend[month()] || 0,
  /** Dollars du mois par tâche : de quoi dire ce qui coûte. */
  tasks: () => spend.tasks?.[month()] || {},
  add(dollars, task) {
    const tasks = ledger.tasks();
    save({
      [month()]: ledger.total() + dollars,
      tasks: { [month()]: { ...tasks, [task]: (tasks[task] || 0) + dollars } },
    });
  },
  calls: () => spend[day()] || 0,
  count: () => save({ [day()]: ledger.calls() + 1 }),
};

createRelay({
  client: ANTHROPIC_API_KEY ? new Anthropic({ timeout: 100_000, maxRetries: 1 }) : null,
  gate: createGate({
    audience: 'relais',
    accessCode: ACCESS_CODE,
    file: join(dir, 'devices.json'),
  }),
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
