import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';

const dir = new URL('.', import.meta.url).pathname;
const browser = process.argv[2] ?? 'chromium';
const failed = [];

for (const file of readdirSync(dir).filter(f => /^test_.*\.py$/.test(f))) {
  const { status, stdout, stderr } = spawnSync('python3', [dir + file, browser], {
    encoding: 'utf8',
  });
  console.log(status ? 'ÉCHEC' : 'OK   ', file);
  if (status) {
    failed.push(file);
    console.log(
      stdout
        .split('\n')
        .filter(l => l.startsWith('ÉCHEC'))
        .join('\n'),
      stderr,
    );
  }
}

process.exit(failed.length ? 1 : 0);
