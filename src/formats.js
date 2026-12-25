// Les relevés qui ne sont pas des CSV : OFX, QIF, Excel, tableau HTML. Chacun devient un tableau
// de lignes, puis suit exactement le même chemin qu'un CSV.
// Tout se reconnaît au contenu : les banques nomment souvent « .xls » un tableau HTML ou un CSV.
(E => {
  const T = E.T,
    HEAD = ['Date', "Date d'achat", 'Libellé', 'Montant', 'Devise', 'Référence', 'Compte', 'Nom'];
  const fail = m => {
    throw new Error(m);
  };
  const tooMany = n => n > T.ROWS_MAX && fail(`plus de ${T.ROWS_MAX} lignes`);
  const squash = s =>
    String(s || '')
      .replace(/\s+/g, ' ')
      .trim();

  // Des opérations déjà lues : les colonnes sont connues d'avance
  function statement(name, enc, profile, ops, text, info) {
    if (!ops.length) fail('aucune opération dans ce fichier');
    const rows = [HEAD, ...ops],
      m = E.guessMap([HEAD]);
    Object.assign(m, { date: 0, pd: 1, label: 2, amt: 3, cur: 4, ref: 5, acctNum: 6, acctName: 7 });
    Object.assign(m, { h: 0, deb: -1, cre: -1, sug: -1, vd: -1, bal: -1, st: -1, dir: -1 });
    Object.assign(m, { profile, warn: [], ok: true });
    if (!E.goodRef(ops, 5)) m.ref = -1;
    const f = {
      name,
      enc,
      rows,
      map: m,
      sig: null,
      fp: E.hash(text.replace(/\r\n?/g, '\n').trim()),
      flip: false,
      head: info,
      acct: info.acct,
    };
    return E.stage(f);
  }
  // Le nom est coupé à 32 lettres et la suite est dans l'autre champ, ou l'un répète l'autre
  function fullLabel(a, b) {
    a = squash(a);
    b = squash(b);
    if (!a || !b) return (a || b).slice(0, 300);
    const x = a.toLowerCase(),
      y = b.toLowerCase();
    return (y.includes(x) ? b : x.includes(y) ? a : a + ' ' + b).slice(0, 300);
  }

  // Un lecteur de balises qui avance toujours : jamais d'expression rationnelle sur tout le fichier
  function* tags(x) {
    let i = x.indexOf('<');
    while (i >= 0) {
      if (x.startsWith('<!--', i)) {
        const e = x.indexOf('-->', i);
        if (e < 0) return;
        i = x.indexOf('<', e);
        continue;
      }
      if (x.startsWith('<![CDATA[', i)) {
        const e = x.indexOf(']]>', i);
        if (e < 0) return;
        yield ['#', '', x.slice(i + 9, e), true];
        i = x.indexOf('<', e);
        continue;
      }
      const j = x.indexOf('>', i);
      if (j < 0) return;
      const k = x.indexOf('<', j),
        raw = x.slice(i + 1, Math.min(j, i + 2000)),
        n = /^(\/?)(?:[\w-]+:)?([\w.-]+)/.exec(raw);
      if (n) yield [n[1] + n[2].toLowerCase(), raw, x.slice(j + 1, k < 0 ? x.length : k)];
      i = k;
    }
  }
  const attr = (raw, n) => {
    const m = new RegExp(`(?:^|[\\s:])${n}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(raw);
    return m ? plain(m[1] ?? m[2]) : '';
  };
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', euro: '€' };
  Object.assign(ENT, {
    eacute: 'é',
    egrave: 'è',
    ecirc: 'ê',
    agrave: 'à',
    ccedil: 'ç',
    ocirc: 'ô',
  });
  const plain = s =>
    String(s).replace(/&(#x[\da-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (x, k) => {
      if (k[0] !== '#') return ENT[k] ?? ENT[k.toLowerCase()] ?? x;
      const c = /^#x/i.test(k) ? parseInt(k.slice(2), 16) : +k.slice(1);
      return c >= 32 && c < 0x110000 && !(c >= 0xd800 && c < 0xe000)
        ? String.fromCodePoint(c)
        : ' ';
    });

  const ofxDay = s => {
    const m = /^\s*(\d{4})-?(\d{2})-?(\d{2})/.exec(s || '');
    return m ? `${m[1]}-${m[2]}-${m[3]}` : '';
  };
  function ofx(name, { text, enc }) {
    const ops = [],
      bal = {},
      dup = new Map();
    let t = null,
      acct = '',
      cur = '',
      led = null;
    const end = () => {
      if (!t) return;
      const o = t;
      t = null;
      // Certaines banques répètent une opération dans deux listes du même fichier
      const k = o.fitid && `${acct}|${o.fitid}|${o.dtposted}|${o.trnamt}|${o.name}|${o.memo}`;
      if (k && dup.has(k)) return;
      dup.set(k, 1);
      const d = ofxDay(o.dtposted);
      ops.push([
        d || o.dtposted || '',
        ofxDay(o.dtuser),
        fullLabel(o.name || o.payee, o.memo) || squash(o.trntype),
        squash(o.trnamt),
        cur,
        squash(o.fitid),
        acct,
        '',
      ]);
      tooMany(ops.length);
    };
    let field = null;
    for (const [n, , v, raw] of tags(text)) {
      const s = raw ? v : plain(v).trim();
      if (n === '#') {
        if (t && field) t[field] = squash((t[field] || '') + ' ' + s);
        continue;
      }
      if (n === 'stmttrn') {
        end();
        t = {};
      } else if (n === '/stmttrn' || n === '/banktranlist') end();
      else if (n === 'acctid') acct = s.replace(/\s/g, '').slice(0, 40);
      else if (n === 'curdef') cur = s.toUpperCase();
      else if (n === 'ledgerbal') led = {};
      else if (n === '/ledgerbal') led = null;
      else if (led && n === 'balamt') led.amt = E.pNum(s);
      else if (led && n === 'dtasof') led.at = ofxDay(s);
      else if (t && n === 'name' && t.payee === '') t.payee = s;
      else if (t && n === 'payee') t.payee = '';
      else if (t && n[0] !== '/' && !(n in t)) t[n] = s;
      field = n[0] === '/' ? null : n === 'name' && t?.payee != null ? 'payee' : n;
      if (led && Number.isFinite(led.amt) && led.at) bal[acct] = { amt: led.amt, at: led.at };
    }
    end();
    const A = [...new Set(ops.map(o => o[6]))];
    // Un numéro trop court ne distingue aucun compte
    if (A.some(a => a && !/^[\w-]{4,34}$/.test(a))) ops.forEach(o => (o[6] = ''));
    const one = A.length === 1 ? A[0] : '';
    return statement(name, enc, 'OFX', ops, text, {
      acct: one && ops[0][6] ? 'n:' + one : null,
      bal: (A.length === 1 && bal[one]) || null,
    });
  }

  function qif(name, { text, enc }) {
    const ops = [];
    let kind = /^\s*!/.test(text) ? '' : 'op',
      r = {};
    for (const l of text.split(/\r\n|\r|\n/)) {
      const s = l.trim();
      if (!s) continue;
      if (s[0] === '!') {
        r = {};
        kind = /^!type:\s*(bank|ccard|cash|oth|other|port)/i.test(s) ? 'op' : '';
        continue;
      }
      if (kind !== 'op') continue;
      if (s[0] !== '^') {
        // Les lignes d'une ventilation (S, E, $) répètent le total : on garde l'opération entière
        if (!(s[0] in r)) r[s[0]] = s.slice(1).trim();
        continue;
      }
      const lbl = fullLabel(r.P, r.M),
        amt = r.T || r.U;
      if (
        r.D &&
        amt &&
        !/^(opening balance|solde (initial|d.ouverture|anterieur))/i.test(E.stripAcc(lbl))
      )
        ops.push([r.D, '', lbl || squash(r.N || r.L), amt, '', '', '', '']);
      r = {};
      tooMany(ops.length);
    }
    // Quicken écrit 25/12'26 ou 12/25' 6
    ops.forEach(o => {
      o[0] = o[0].replace(/'\s*(\d+)/, (x, y) => '/' + y.padStart(2, '0')).replace(/\s/g, '');
    });
    const us = E.monthFirst(ops.map(o => o[0]));
    ops.forEach(o => (o[0] = E.pDate(o[0], us)?.date || o[0]));
    return statement(name, enc, 'QIF', ops, text, { acct: null, bal: null });
  }

  // Plusieurs tableaux dans un fichier : un par compte, le plus souvent
  function tables(name, enc, L, opt, seed) {
    const good = L.filter(t => t.rows.length > 1),
      known = good.filter(t => E.guessMap(t.rows).ok),
      use = known.length ? known : good.sort((a, b) => b.rows.length - a.rows.length).slice(0, 1);
    if (!use.length) fail('aucun tableau dans ce fichier');
    return use.map(t => {
      const n = use.length > 1 && t.name ? `${name} (${t.name})` : name;
      return E.fromRows(n, t.rows, E.guessMap(t.rows), { enc, seed: seed + '|' + t.name }, opt);
    });
  }
  // Tableau HTML ou « feuille de calcul XML 2003 » : lignes et cases ne changent que de nom
  function markup(name, { text, enc }, opt) {
    const L = [];
    let rows = null,
      r = null,
      c = null;
    const cell = () => {
      if (r && c !== null) {
        r.push(squash(c));
        if (r.length > T.COLS_MAX) fail('trop de colonnes');
      }
      c = null;
    };
    const row = () => {
      cell();
      if (r && rows && r.some(Boolean)) rows.push(r);
      r = null;
      if (rows) tooMany(rows.length);
    };
    for (const [n, raw, v, cd] of tags(text)) {
      const s = cd ? v : plain(v);
      if (n === 'table') {
        row();
        rows = [];
        L.push({ name: '', rows });
      } else if (n === 'tr' || n === 'row') {
        row();
        if (!rows) L.push({ name: '', rows: (rows = []) });
        r = [];
      } else if (n === 'td' || n === 'th' || n === 'cell') {
        cell();
        if (!r) continue;
        const at = n === 'cell' ? +attr(raw, 'Index') : 0;
        while (at > r.length + 1 && at <= T.COLS_MAX) r.push('');
        c = s;
        if (/\/\s*$/.test(raw)) cell();
      } else if (n === '/td' || n === '/th' || n === '/cell') cell();
      else if (n === '/tr' || n === '/row' || n === '/table') row();
      else if (n !== 'script' && n !== 'style' && c !== null)
        c += (/^\/?(br|p|div)$/.test(n) ? ' ' : '') + s;
      if (c && c.length > T.CELL_MAX) fail('une case est trop longue');
    }
    row();
    return tables(name, enc, L, opt, text);
  }

  const DAY0 = Date.UTC(1899, 11, 30);
  function serial(v, y1904) {
    const ms = DAY0 + Math.round((v + (y1904 ? 1462 : 0)) * 1440) * 60000;
    if (!(v > 0) || ms > 4e12) return String(v);
    const s = new Date(ms).toISOString();
    return v % 1 ? s.slice(0, 16).replace('T', ' ') : s.slice(0, 10);
  }
  // Un format de nombre est une date s'il parle de jours, de mois ou d'années hors du texte fixe
  const isDay = f => /[dy]/i.test(f.replace(/"[^"]*"|\\.|\[[^\]]*\]/g, ''));
  const DAYS = new Set([
    14, 15, 16, 17, 22, 27, 28, 29, 30, 31, 36, 50, 51, 52, 53, 54, 55, 56, 57, 58,
  ]);
  function sheet(x, str, dates, y1904) {
    const rows = [];
    let r = null,
      c = null,
      on = false;
    const cell = () => {
      if (!c || !r) return;
      const { t, s, col } = c;
      let v = c.v;
      c = null;
      if (t === 's') v = str[+v] ?? '';
      else if (t === 'e') v = '';
      else if ((!t || t === 'n') && v !== '' && Number.isFinite(+v)) {
        // 12.340000000000002 : la virgule flottante d'Excel, pas un montant
        v = dates.has(s) ? serial(+v, y1904) : String(+(+v).toFixed(4));
      } else if (t === 'd') v = v.replace('T', ' ').slice(0, 16);
      if (col >= T.COLS_MAX) fail('trop de colonnes');
      while (r.length < col) r.push('');
      r[col] = squash(v).slice(0, T.CELL_MAX);
    };
    const row = () => {
      cell();
      if (r?.some(Boolean)) rows.push(r);
      r = null;
      tooMany(rows.length);
    };
    for (const [n, raw, v, cd] of tags(x)) {
      if (n === 'row') {
        row();
        r = [];
      } else if (n === '/row') row();
      else if (n === 'c') {
        cell();
        const m = /^([A-Z]{1,3})\d/.exec(attr(raw, 'r'));
        let col = r ? r.length : 0;
        if (m) col = [...m[1]].reduce((a, k) => a * 26 + k.charCodeAt(0) - 64, 0) - 1;
        c = { t: attr(raw, 't'), s: +attr(raw, 's') || 0, col, v: '' };
        on = false;
        if (/\/\s*$/.test(raw)) cell();
      } else if (n === '/c') cell();
      else if (n === 'v' || n === 't') {
        on = !/\/\s*$/.test(raw);
        if (c && on) c.v += plain(v);
      } else if (n === '/v' || n === '/t') on = false;
      else if (n === '#' && c && on && cd) c.v += v;
    }
    row();
    return rows;
  }
  function xlsx(name, parts, opt) {
    const read = p => {
        const z = parts.find(x => x.path === p);
        if (z?.skip) fail(z.skip);
        return z ? E.decode(z.buf).text : '';
      },
      rel = {},
      str = [],
      dates = new Set(),
      fmt = {},
      S = [];
    let y1904 = false;
    for (const [n, raw] of tags(read('xl/_rels/workbook.xml.rels')))
      if (n === 'relationship') rel[attr(raw, 'Id')] = attr(raw, 'Target');
    for (const [n, raw] of tags(read('xl/workbook.xml'))) {
      if (n === 'workbookpr') y1904 = /^(1|true)$/.test(attr(raw, 'date1904'));
      if (n === 'sheet' && !/hidden/i.test(attr(raw, 'state')))
        S.push([attr(raw, 'name'), rel[attr(raw, 'id')] || '']);
    }
    let s = null,
      ph = false;
    for (const [n, raw, v, cd] of tags(read('xl/sharedStrings.xml'))) {
      if (n === 'si') {
        if (s !== null) str.push(s);
        s = /\/\s*$/.test(raw) ? (str.push(''), null) : '';
        if (str.length > 500000) fail('trop de cases');
      } else if (n === '/si') {
        if (s !== null) str.push(s);
        s = null;
      } else if (n === 'rph') ph = true;
      else if (n === '/rph') ph = false;
      else if (s !== null && !ph && (n === 't' || cd)) s = (s + plain(v)).slice(0, T.CELL_MAX);
    }
    let xf = false,
      k = 0;
    for (const [n, raw] of tags(read('xl/styles.xml'))) {
      if (n === 'numfmt') fmt[attr(raw, 'numFmtId')] = attr(raw, 'formatCode');
      else if (n === 'cellxfs') xf = true;
      else if (n === '/cellxfs') xf = false;
      else if (n === 'xf' && xf) {
        const id = attr(raw, 'numFmtId');
        if (fmt[id] != null ? isDay(fmt[id]) : DAYS.has(+id)) dates.add(k);
        k++;
      }
    }
    const L = S.slice(0, 20).map(([nm, to]) => {
      const p = to[0] === '/' ? to.slice(1) : 'xl/' + to.replace(/^\.\//, '');
      return { name: nm, rows: sheet(read(p), str, dates, y1904) };
    });
    return tables(
      name,
      'Excel',
      L,
      opt,
      L.map(t => t.rows.map(r => r.join('\t')).join('\n')).join(),
    );
  }

  const magic = (u, ...b) => b.every((x, i) => u[i] === x);
  const PART = /\.(xml|rels)$/i,
    READ = /\.(csv|tsv|txt|ofx|qfx|ofc|qif|xlsx|xls|asc)$/i;
  /** Un fichier choisi par la personne → { files, errs }. Lève une erreur s'il est illisible. */
  async function readFile(name, buf, opt = {}, inner = false) {
    const u = new Uint8Array(buf, 0, Math.min(16, buf.byteLength)),
      one = f => ({ files: [].concat(f), errs: [] });
    if (!u.length) fail('fichier vide');
    if (magic(u, 0x50, 0x4b, 5, 6)) fail('ce ZIP est vide');
    if (magic(u, 0x50, 0x4b, 3, 4)) {
      if (E.zipHas(buf, 'xl/workbook.xml')) return one(xlsx(name, await E.unzip(buf, PART), opt));
      if (E.zipHas(buf, 'content.xml'))
        fail('format LibreOffice : enregistre-le en .xlsx ou en CSV');
      if (E.zipHas(buf, 'word/document.xml')) fail("c'est un document Word, pas un relevé");
      if (inner) fail('un ZIP dans un ZIP');
      const out = { files: [], errs: [] };
      for (const z of await E.unzip(buf, READ)) {
        try {
          if (z.skip) fail(z.skip);
          out.files.push(...(await readFile(z.name, z.buf, opt, true)).files);
        } catch (e) {
          out.errs.push(`${name} › ${z.name} : ${e.message}`);
        }
      }
      if (!out.files.length && !out.errs.length) fail('ce ZIP est vide');
      return out;
    }
    if (magic(u, 0x25, 0x50, 0x44, 0x46))
      fail('un PDF ne se lit pas. Sur le site de ta banque, télécharge en CSV, Excel ou OFX');
    if (magic(u, 0xd0, 0xcf, 0x11, 0xe0))
      fail('ancien format Excel (.xls) : ouvre-le et enregistre-le en .xlsx, ou exporte en CSV');
    if (magic(u, 0xff, 0xd8) || magic(u, 0x89, 0x50, 0x4e, 0x47) || magic(u, 0, 0, 0))
      fail("c'est une image. Il faut le fichier de la banque : CSV, Excel ou OFX");
    const d = E.readText(buf, true),
      top = d.text.slice(0, 4000);
    if (!d.text.trim()) fail('fichier vide');
    if (/^\s*\{/.test(top))
      fail('ça ressemble à une sauvegarde : elle se restaure dans les réglages');
    if (/^\s*OFXHEADER|<OFX>|<\?OFX/i.test(top)) return one(ofx(name, d));
    if (/^\s*(!(type|account|option|clear)\b)/i.test(top)) return one(qif(name, d));
    if (/\.qif$/i.test(name) && /^D.*\r?\n/m.test(top) && /^\^/m.test(d.text))
      return one(qif(name, d));
    if (/^\s*</.test(top)) {
      if (/<(table|tr|(\w+:)?workbook)\b/i.test(d.text)) return one(markup(name, d, opt));
      fail("ce n'est pas un relevé de compte");
    }
    if (/^\s*\{\\rtf/.test(top)) fail("ce n'est pas un relevé de compte");
    return one(E.parseText(name, d.text, d.enc, opt));
  }
  Object.assign(E, { readFile });
})(typeof module !== 'undefined' && module.exports ? require('./engine.js') : Engine);
