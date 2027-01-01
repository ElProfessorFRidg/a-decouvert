// Les nouveautés de la dernière version, pour AltStore et la page de release.
import { readFileSync } from 'node:fs';

const [{ version, items }] = JSON.parse(
  readFileSync(new URL('../src/notes.json', import.meta.url), 'utf8'),
);
console.log(`Version ${version}\n\n${items.map(item => `- ${item}`).join('\n')}`);
