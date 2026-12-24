// Fichiers piégés : chacun doit être refusé avec un message, vite, et sans rien laisser entrer.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const zlib = require('node:zlib');
const E = require('../src/engine.js');

const CSV = 'Date;Libellé;Montant\n2026-01-02;KFC;-9,90\n';

function crc32(data) {
  let c = -1;
  for (const b of data) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  }
  return ~c >>> 0;
}

/** Un ZIP dont chaque entrée peut mentir : `size`, `crc`, `at`, `method`, `flag`, `localMethod`. */
function zip(entries, { count = entries.length, dir } = {}) {
  const parts = [],
    heads = [];
  let at = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name || 'releve.csv'),
      raw = Buffer.from(e.data ?? CSV),
      method = e.method ?? 8,
      body = e.body ?? (method === 8 ? zlib.deflateRawSync(raw) : raw),
      size = e.size ?? raw.length,
      crc = e.crc ?? crc32(raw);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(e.localMethod ?? method, 8);
    local.writeUInt16LE(name.length, 26);
    const head = Buffer.alloc(46);
    head.writeUInt32LE(0x02014b50, 0);
    head.writeUInt16LE(e.flag || 0, 8);
    head.writeUInt16LE(method, 10);
    head.writeUInt32LE(crc, 16);
    head.writeUInt32LE(e.packed ?? body.length, 20);
    head.writeUInt32LE(size, 24);
    head.writeUInt16LE(name.length, 28);
    head.writeUInt32LE(e.at ?? at, 42);
    heads.push(head, name);
    if (e.at == null) {
      parts.push(local, name, body);
      at += 30 + name.length + body.length;
    }
  }
  const central = Buffer.concat(heads),
    end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(count, 10);
  end.writeUInt32LE(central.length, 12);
  end.writeUInt32LE(dir ?? at, 16);
  const all = Buffer.concat([...parts, central, end]);
  return all.buffer.slice(all.byteOffset, all.byteOffset + all.length);
}
const buf = x => new Uint8Array(Buffer.from(x)).buffer;
const parse = text => E.parseText('x.csv', text, 'UTF-8');

test('un ZIP normal passe, compressé ou non', async () => {
  const files = await E.unzip(zip([{}, { name: 'b.csv', method: 0 }]));
  assert.deepEqual(
    files.map(f => E.readText(f.buf).text),
    [CSV, CSV],
  );
});

test('une bombe s’arrête à la taille annoncée', async () => {
  const bomb = Buffer.alloc(300 * 1024 * 1024, 48);
  const file = zip([{ body: zlib.deflateRawSync(bomb), size: 1000, data: '' }]);
  assert.ok(file.byteLength < 400_000);
  const before = process.memoryUsage().arrayBuffers;
  const started = Date.now();
  await assert.rejects(E.unzip(file), /piégé/);
  assert.ok(Date.now() - started < 1000);
  assert.ok(process.memoryUsage().arrayBuffers - before < 30 * 1024 * 1024);
});

test('une bombe honnête est refusée avant d’être ouverte', async () => {
  const big = { size: 21 * 1024 * 1024 };
  assert.deepEqual(await E.unzip(zip([big])), [{ name: 'releve.csv', skip: 'fichier trop gros' }]);
  const raw = Buffer.alloc(19 * 1024 * 1024, 48);
  await assert.rejects(E.unzip(zip(Array(4).fill({ data: raw }))), /trop gros/);
  await assert.rejects(E.unzip(zip(Array(51).fill({ data: 'x' }))), /51 fichiers/);
});

test('des fichiers superposés sont refusés', async () => {
  await assert.rejects(E.unzip(zip([{}, { at: 0 }, { at: 0 }])), /superposés/);
});

test('un ZIP abîmé ou retouché est refusé', async () => {
  for (const [what, file] of Object.entries({
    vide: new ArrayBuffer(0),
    minuscule: buf('PK'),
    'pas un zip': buf('x'.repeat(500)),
    'somme de contrôle': zip([{ crc: 1 }]),
    'taille annoncée trop grande': zip([{ size: 5000 }]),
    'taille fausse sans compression': zip([{ method: 0, size: 5 }]),
    'méthode différente dans l’en-tête': zip([{ localMethod: 0 }]),
    'données illisibles': zip([{ body: Buffer.from('ceci n’est pas compressé') }]),
    'en-tête hors du fichier': zip([{ at: 0xfffffff0 }]),
    'données hors du fichier': zip([{ packed: 0xfffffff0 }]),
    'répertoire hors du fichier': zip([{}], { dir: 0xfffffff0 }),
    'entrées inventées': zip([{}], { count: 5 }),
  }))
    await assert.rejects(E.unzip(file), /ZIP/, what);
});

test('n’importe quel octet changé dans un ZIP : le bon contenu ou un refus', async () => {
  const good = new Uint8Array(zip([{}]));
  for (let i = 0; i < good.length; i++)
    for (const flip of [1, 0x80, 0xff]) {
      const bad = good.slice();
      bad[i] ^= flip;
      const files = await E.unzip(bad.buffer).catch(e => {
        assert.ok(e instanceof Error && !(e instanceof RangeError), `octet ${i} : ${e}`);
        return [];
      });
      for (const f of files) if (f.buf) assert.equal(E.readText(f.buf).text, CSV, `octet ${i}`);
    }
});

test('un programme, une image ou une page renommés en .csv sont refusés', () => {
  for (const head of ['MZ\x90\0\x03', '\x7fELF', '\x89PNG\r\n\x1a\n\0', 'PK\x03\x04', '%PDF-1.7'])
    assert.throws(() => E.readText(buf(Buffer.from(head + CSV, 'latin1'))), /ce n'est pas/);
  for (const text of ['<html>' + CSV, ' <?xml version="1.0"?>', '{\\rtf1 x', 'a\0b'])
    assert.throws(() => E.readText(buf(text)), /ce n'est pas/);
  assert.equal(E.readText(buf('\ufeff' + CSV)).text, CSV);
  assert.match(E.readText(new Uint8Array([101, 116, 233]).buffer).text, /eté?|et\u00e9/);
});

test('les caractères invisibles d’un libellé disparaissent', () => {
  const { text } = E.readText(buf('KFC\u202e\u200b\u{e0041} LILLE 🍗'));
  assert.equal(text, 'KFC LILLE 🍗');
});

test('un CSV démesuré est refusé', () => {
  assert.throws(() => parse('a;b\n'.repeat(60_000)), /30000 lignes/);
  assert.throws(() => parse('a;'.repeat(500)), /colonnes/);
  assert.throws(() => parse('Date;Libellé\n2026-01-02;' + 'x'.repeat(9000)), /trop longue/);
  assert.throws(() => parse('Date;Libellé\n2026-01-02;"' + 'x\n'.repeat(9000)), /guillemet/);
});

test('un montant impossible n’entre pas', () => {
  for (const x of ['9'.repeat(400), '99999999999999', '1e9', 'NaN', 'Infinity', '0x10', '=1+1'])
    assert.ok(Number.isNaN(E.pNum(x)), x);
});

test('le plus gros CSV permis se lit en un temps raisonnable, même fait pour coincer', () => {
  for (const label of [() => 'KFC', i => `KFC ${'abcdefghij'[i % 10]}${i} LILLE`]) {
    const started = Date.now();
    const lines = n => Array.from({ length: 29_000 }, (_, i) => `2026-01-02;${label(i + n)};-9,90`);
    const read = n => parse(['Date;Libellé;Montant', ...lines(n)].join('\n'));
    const { history } = E.commit([], E.plan([], [read(0)]), { imports: [] });
    assert.equal(history.length, 29_000);
    assert.ok(E.plan(history, [read(0)]).items.every(i => i.status === 'present'));
    E.plan(history, [read(100_000)]);
    assert.ok(Date.now() - started < 20_000, `${Date.now() - started} ms`);
  }
});

test('deux opérations ne reçoivent jamais le même identifiant', () => {
  const text = ['Date;Libellé;Montant', ...[...'abcdef'].map(c => `2026-01-02;KFC ${c};-9,90`)];
  const file = () => parse(text.join('\n'));
  const { history } = E.commit([], E.plan([], [file()]), { imports: [], newId: () => 't1' });
  assert.equal(new Set(history.map(t => t.id)).size, 6);
  assert.ok(E.plan(history, [file()]).items.every(i => i.status === 'present'));
});

test('l’export ne contient aucune formule', () => {
  for (const x of ['=1+1', '+1+1', '-1+1', '@SUM(A1)', '\t=1', '\r=1', '＝1+1'])
    assert.match(E.csvCell(x), /^"?'/, JSON.stringify(x));
  assert.equal(E.csvCell('-9,90'), '-9,90');
});

const DEF = { v: 2, rev: 1, ia: true, rules: [], subs: {}, coutMaison: '' };
const op = { id: 't1', amt: -990, cat: 'resto', lbl: 'KFC "Lille" <3', bd: '2026-01-02' };
const backup = (TX = [op], S = { v: 2 }) => ({ app: 'budget-perso', S, TX });

test('une vraie sauvegarde revient telle quelle', () => {
  const S = {
    v: 2,
    rev: 5,
    coutMaison: 12,
    rules: [{ k: 'kfc', cat: 'resto' }],
    subs: { kfc: {} },
  };
  const r = E.checkBackup(backup([op], S), DEF);
  assert.deepEqual(r.S, S);
  assert.deepEqual(r.TX, [op]);
});

test('une sauvegarde piégée est refusée ou nettoyée', () => {
  for (const o of [
    null,
    [],
    { app: 'autre', S: {}, TX: [] },
    { app: 'budget-perso', S: [], TX: [] },
    { app: 'budget-perso', S: {}, TX: {} },
  ])
    assert.throws(() => E.checkBackup(o, DEF), /pas une sauvegarde/);
  for (const change of [
    { amt: '1' },
    { amt: 1.5 },
    { amt: 1e300 },
    { amt: null },
    { id: 12 },
    { id: '' },
    { cat: null },
    { bd: '<img>' },
    { ud: 12 },
  ])
    assert.throws(() => E.checkBackup(backup([{ ...op, ...change }]), DEF), /abîmée/);
  assert.throws(() => E.checkBackup(backup([op, op]), DEF), /abîmée/);
  assert.throws(() => E.checkBackup(backup([null]), DEF), /abîmée/);

  const S = JSON.parse(
    '{"v":2,"rev":"x","ia":null,"rules":[1],"subs":[],"trips":"x","__proto__":{"x":1},"ucats":[{"id":"u\\"><img src=x onerror=alert(1)>"}]}',
  );
  const r = E.checkBackup(backup([op], S), DEF);
  assert.deepEqual(r.S, { v: 2, ucats: [{ id: 'uimg src=x onerror=alert(1)' }] });
  assert.equal(Object.getPrototypeOf(r.S), Object.prototype);
  let deep = {};
  for (let i = 0; i < 50; i++) deep = { deep };
  assert.throws(() => E.checkBackup(backup([op], deep), DEF), /abîmée/);
});
