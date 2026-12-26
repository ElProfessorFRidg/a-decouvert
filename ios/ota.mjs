// Range une page pour les IPA déjà installés. Le serveur de `ota/` la signe et la leur donne.
// Usage : node ios/ota.mjs <dossier> add <canal> <numéro> <version>   (après npm run build)
//         node ios/ota.mjs <dossier> remove <canal>
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [folder, action, channel, number, version] = process.argv.slice(2);
const here = path => new URL(path, import.meta.url);
const pages = () =>
  readdirSync(folder)
    .map(name => ({ name, build: Number(name.match(/^(\w+)-(\d+)\.html$/)?.[2]) }))
    .filter(({ name, build }) => build && name.startsWith(`${channel}-`))
    .sort((a, b) => b.build - a.build);
const drop = list => list.forEach(({ name }) => rmSync(join(folder, name)));

function add() {
  const build = Number(number);
  const file = join(folder, `${channel}.json`);
  const html = readFileSync(here('../dist/index.html'));
  const manifest = JSON.stringify({
    channel,
    build,
    version,
    native: Number(readFileSync(here('project.yml'), 'utf8').match(/OtaNative: "(\d+)"/)[1]),
    sha256: createHash('sha256').update(html).digest('hex'),
    bridge: readFileSync(here('Sources/bridge.js'), 'utf8'),
  });
  // Une vieille compilation relancée ne doit pas passer devant la dernière.
  if (pages()[0]?.build >= build) return console.log(`${channel} : ${pages()[0].build} déjà là`);
  writeFileSync(join(folder, `${channel}-${build}.html`), html);
  writeFileSync(file, manifest);
  // L'avant-dernière reste : un iPhone peut avoir lu l'ancien manifeste juste avant.
  drop(pages().slice(2));
  console.log(`${channel} : ${version} (${build})`);
}

function remove() {
  drop(pages());
  rmSync(join(folder, `${channel}.json`), { force: true });
}

({ add, remove })[action]();
