// Pas de mise à jour sans ses notes : une page ou une app modifiée après la dernière note échoue.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { test } = require('node:test');
const notes = require('../src/notes.json');
const { version } = require('../package.json');

const git = (...args) =>
  execFileSync('git', args, { cwd: __dirname + '/..', encoding: 'utf8' }).trim();
const rank = v => v.split('.').reduce((n, part) => n * 1000 + Number(part), 0);

test('chaque version a sa note, la plus récente en premier', () => {
  assert.equal(notes[0].version, version);
  notes.forEach((note, i) => {
    assert.match(note.version, /^\d+\.\d+\.\d+$/);
    assert.match(note.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(note.items.length && note.items.every(item => item.trim()));
    if (i) assert.ok(rank(note.version) < rank(notes[i - 1].version), note.version);
  });
});

test('rien n’a changé dans l’app depuis la dernière note', t => {
  let last;
  try {
    if (git('rev-parse', '--is-shallow-repository') === 'true') return t.skip('historique absent');
    last = git('log', '-1', '--format=%H', '--', 'src/notes.json');
  } catch {
    return t.skip('sans git');
  }
  // La note en cours d'écriture compte autant qu'une note enregistrée.
  if (!last || git('status', '--porcelain', 'src/notes.json')) return;
  const app = ['src', 'assets', 'ios/Sources', 'ios/Shared', 'ios/Widgets'];
  assert.equal(
    git('diff', '--name-only', last, '--', ...app),
    '',
    'ajoute une version en tête de src/notes.json et dans package.json',
  );
});
