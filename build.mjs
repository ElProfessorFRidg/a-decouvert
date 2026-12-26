import { Script } from 'node:vm';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

// L'app tient dans un seul fichier HTML : les scripts partagent la même portée, l'ordre compte.
const scripts = [
  'categories',
  'merchants',
  'state',
  'refunds-income',
  'periods-subscriptions',
  'ui',
  'storage',
  'encryption',
  'lock-screen',
  'sync',
  'resume',
  'navigation',
  'transactions',
  'to-sort',
  'trips',
  'claude-names',
  'shared-merchants',
  'web-search',
  'checks',
  'same-merchant',
  'gestures',
  'category-picker',
  'details',
  'import',
  'manual-entry',
  'claude',
  'overview',
  'habits',
  'recap',
  'recap-2026',
  'recap-2025',
  'recap-2024',
  'recap-2023',
  'budgets-extra',
  'jokes',
  'jokes-days',
  'jokes-hard',
  'jokes-life',
  'jokes-habits',
  'jokes-mix',
  'jokes-you',
  'cards-text',
  'cards',
  'quiz',
  'quiz-more',
  'home',
  'motion',
  'screens',
  'forecast',
  'command',
  'can-i',
  'challenges',
  'merchant-page',
  'what-if',
  'bill',
  'bill-month',
  'bill-pages',
  'ask-claude',
  'bill-write',
  'bill-ask',
  'bill-plan',
  'bill-you',
  'live',
  'night',
  'work',
  'dues',
  'bill-work',
  'bill-dues',
  'classic',
  'cash',
  'analysis',
  'accounts',
  'instalments',
  'subscriptions',
  'budgets',
  'budget-how',
  'iphone',
  'iphone-widgets',
  'iphone-native',
  'settings',
  'sample-data',
  'startup',
];

const styles = [
  'base',
  'layout',
  'home',
  'to-sort',
  'details',
  'sheets',
  'screens',
  'plan',
  'quiz',
  'recap',
  'recap-editions',
  'bill-paper',
  'bill',
  'bill-screens',
  'incoming',
  'classic',
];

const read = file => readFile(new URL(file, import.meta.url), 'utf8');
const base64 = async file =>
  (await readFile(new URL(`assets/${file}`, import.meta.url))).toString('base64');

const concat = async (dir, names, ext) =>
  (await Promise.all(names.map(name => read(`src/${dir}/${name}.${ext}`)))).join('\n');

async function inlineAssets(css) {
  for (const [tag, file] of css.matchAll(/\{\{([\w.-]+)\}\}/g)) {
    const data = await base64(file);
    css = css.replaceAll(tag, file.endsWith('.webp') ? `data:image/webp;base64,${data}` : data);
  }
  return css;
}

const safe = js => js.replaceAll('</script', '<\\/script');

const css = await inlineAssets(await concat('styles', styles, 'css'));
const app = `{\n${await concat('app', scripts, 'js')}\n}`;
// Un nom déclaré dans deux fichiers rendrait la page blanche : mieux vaut ne rien produire.
new Script(app, { filename: 'src/app' });

const parts = {
  '<!-- styles -->': `<style>\n${css}</style>`,
  '<!-- icons -->': await read('src/icons.svg.html'),
  '{{engine}}': safe((await read('src/engine.js')) + (await read('src/formats.js'))),
  '{{app}}': safe(app),
  "'{{notes}}'": safe(JSON.stringify(JSON.parse(await read('src/notes.json')))),
};

let html = await read('src/index.html');
for (const [tag, content] of Object.entries(parts)) html = html.replace(tag, () => content);

await mkdir(new URL('dist/', import.meta.url), { recursive: true });
await writeFile(new URL('dist/index.html', import.meta.url), html);
console.log(`dist/index.html : ${Math.round(html.length / 1024)} Ko`);
