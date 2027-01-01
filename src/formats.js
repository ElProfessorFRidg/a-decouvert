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
  const { squash, fullLabel } = E;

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
    const good = L.map(t => ({ ...t, rows: E.withTitles(t.rows) })).filter(t => t.rows.length > 1),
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

  // L'ancien Excel (.xls), celui de BNP Paribas : un petit disque dans un fichier. Chaque « flux »
  // est une chaîne de secteurs, et une chaîne qui boucle ou qui sort du fichier s'arrête là.
  function ole(buf) {
    const dv = new DataView(buf),
      N = buf.byteLength,
      u32 = p => (p + 4 <= N ? dv.getUint32(p, true) : 0xffffffff),
      bad = () => fail('ancien format Excel illisible ou corrompu');
    if (N < 1536) bad();
    const z = 1 << dv.getUint16(30, true),
      mz = 1 << dv.getUint16(32, true);
    if ((z !== 512 && z !== 4096) || mz !== 64) bad();
    const at = s => (s + 1) * z,
      most = Math.ceil(N / z),
      fat = [];
    const chain = (s, next, max) => {
      const L = [];
      while (s < max && L.length <= max) {
        L.push(s);
        s = next(s);
      }
      if (L.length > max) bad();
      return L;
    };
    let dif = [],
      d = u32(68);
    for (let i = 0; i < 109; i++) dif.push(u32(76 + i * 4));
    for (let k = 0; d < most && k < most; k++) {
      for (let i = 0; i < z / 4 - 1; i++) dif.push(u32(at(d) + i * 4));
      d = u32(at(d) + z - 4);
    }
    dif = dif.filter(s => s < most).slice(0, Math.ceil(most / (z / 4)) + 1);
    for (const s of dif) for (let i = 0; i < z / 4; i++) fat.push(u32(at(s) + i * 4));
    const join = (L, size, from) => {
      const out = new Uint8Array(L.length * size);
      L.forEach((s, i) => out.set(from(s), i * size));
      return out;
    };
    const big = s =>
        join(
          chain(s, x => fat[x] ?? 0xffffffff, most),
          z,
          x => {
            const p = Math.min(N, at(x));
            return new Uint8Array(buf, p, Math.min(z, N - p));
          },
        ),
      dir = big(u32(48)),
      D = new DataView(dir.buffer),
      E1 = {};
    let root = null;
    for (let p = 0; p + 128 <= dir.length; p += 128) {
      const n = Math.min(64, D.getUint16(p + 64, true)),
        nm = new TextDecoder('utf-16le').decode(dir.subarray(p, p + Math.max(0, n - 2)));
      const e = { s: D.getUint32(p + 116, true), n: D.getUint32(p + 120, true) };
      if (dir[p + 66] === 5) root = e;
      else if (dir[p + 66] === 2) E1[nm.toLowerCase()] = e;
    }
    return {
      has: n => !!E1[n],
      read(n) {
        const e = E1[n];
        if (e.n >= u32(56)) return big(e.s).subarray(0, e.n);
        const mini = big(root?.s ?? 0xffffffff),
          mf = big(u32(60)),
          M = new DataView(mf.buffer),
          max = Math.floor(mini.length / 64);
        return join(
          chain(e.s, x => (x * 4 + 4 <= mf.length ? M.getUint32(x * 4, true) : 0xffffffff), max),
          64,
          x => mini.subarray(x * 64, x * 64 + 64),
        ).subarray(0, e.n);
      },
    };
  }
  // Un nombre court d'Excel : un entier ou la moitié haute d'un flottant, parfois en centièmes
  function rk(v) {
    let x;
    if (v & 2) x = v >> 2;
    else {
      const d = new DataView(new ArrayBuffer(8));
      d.setUint32(0, v & ~3);
      x = d.getFloat64(0);
    }
    return v & 1 ? x / 100 : x;
  }
  function xls(name, buf, opt) {
    const o = ole(buf),
      book = ['workbook', 'book'].find(o.has);
    if (o.has('encryptedpackage')) fail('fichier protégé par un mot de passe');
    if (!book) fail("ce n'est pas un relevé de compte");
    const u = o.read(book),
      dv = new DataView(u.buffer, u.byteOffset, u.byteLength),
      u16 = p => (p + 2 <= u.length ? dv.getUint16(p, true) : 0),
      u32 = p => (p + 4 <= u.length ? dv.getUint32(p, true) : 0),
      latin = new TextDecoder('windows-1252'),
      wide = new TextDecoder('utf-16le');
    // Les enregistrements d'une partie du classeur, jusqu'à sa fin
    function* recs(p) {
      for (let deep = 0; p + 4 <= u.length;) {
        const t = u16(p),
          n = u16(p + 2);
        if (p + 4 + n > u.length) return;
        if (t === 0x809) deep++;
        // Un graphique posé sur la feuille a ses propres cases
        if (deep < 2) yield [t, p + 4, n];
        if (t === 0x0a && --deep <= 0) return;
        p += 4 + n;
      }
    }
    const v8 = u16(4) === 0x600;
    // Un texte d'une seule pièce. `w` : la taille de sa longueur, un ou deux octets
    const text = (p, w, end) => {
      const n = w === 2 ? u16(p) : u[p];
      p += w;
      if (!v8) return latin.decode(u.subarray(p, Math.min(end, p + n)));
      const f = u[p++];
      if (f & 8) p += 2;
      if (f & 4) p += 4;
      return (f & 1 ? wide : latin).decode(u.subarray(p, Math.min(end, p + n * (f & 1 ? 2 : 1))));
    };
    // Les textes partagés : trop longs pour un enregistrement, ils débordent sur les suivants, et
    // un texte coupé en deux redit au début du morceau s'il est sur un ou deux octets
    function shared(parts) {
      const out = [];
      let i = 0,
        [p, end] = parts[0];
      const more = () => {
          if (++i >= parts.length) return false;
          [p, end] = parts[i];
          return true;
        },
        skip = n => {
          while (n > end - p) {
            n -= end - p;
            if (!more()) return;
          }
          p += n;
        };
      const all = u32(p + 4);
      p += 8;
      while (out.length < all) {
        if (p >= end && !more()) break;
        let n = u16(p),
          f = u[p + 2],
          s = '';
        p += 3;
        const runs = f & 8 ? u16(p) : 0;
        if (f & 8) p += 2;
        const ext = f & 4 ? u32(p) : 0;
        if (f & 4) p += 4;
        while (n > 0) {
          if (p >= end) {
            if (!more()) break;
            f = u[p++];
          }
          const w = f & 1 ? 2 : 1,
            k = Math.min(n, Math.floor((end - p) / w));
          if (!k) {
            p = end;
            continue;
          }
          if (s.length < T.CELL_MAX) s += (w === 2 ? wide : latin).decode(u.subarray(p, p + k * w));
          p += k * w;
          n -= k;
        }
        skip(runs * 4 + ext);
        out.push(s.slice(0, T.CELL_MAX));
        if (out.length > 500000) fail('trop de cases');
      }
      return out;
    }
    const S = [],
      fmt = {},
      xf = [],
      sst = [];
    let y1904 = false,
      last = 0;
    for (const [t, p, n] of recs(0)) {
      if (t === 0x2f) fail('fichier protégé par un mot de passe');
      if (t === 0x22) y1904 = u16(p) === 1;
      else if (t === 0x85 && !(u[p + 4] & 3) && !u[p + 5]) S.push([text(p + 6, 1, p + n), u32(p)]);
      else if (t === 0x41e) fmt[u16(p)] = text(p + 2, v8 ? 2 : 1, p + n);
      else if (t === 0xe0) xf.push(u16(p + 2));
      else if (t === 0xfc || (t === 0x3c && last === 0xfc)) sst.push([p, p + n]);
      if (t !== 0x3c) last = t;
    }
    const str = sst.length ? shared(sst) : [],
      day = xf.map(id => (fmt[id] != null ? isDay(fmt[id]) : DAYS.has(id)));
    let count = 0;
    const L = S.slice(0, 20).map(([nm, from]) => {
      const R = new Map();
      const put = (r, c, v) => {
        if (c >= T.COLS_MAX) fail('trop de colonnes');
        if (++count > 2e6) fail('trop de cases');
        let a = R.get(r);
        if (!a) {
          R.set(r, (a = []));
          tooMany(R.size);
        }
        while (a.length < c) a.push('');
        a[c] = squash(v).slice(0, T.CELL_MAX);
      };
      const num = (r, c, x, v) =>
        Number.isFinite(v) && put(r, c, day[x] ? serial(v, y1904) : String(+v.toFixed(4)));
      let wait = null;
      for (const [t, p, n] of recs(from)) {
        const r = u16(p),
          c = u16(p + 2),
          x = u16(p + 4);
        if (t === 0xfd) put(r, c, str[u32(p + 6)] ?? '');
        else if (t === 0x203 && n >= 14) num(r, c, x, dv.getFloat64(p + 6, true));
        else if (t === 0x27e) num(r, c, x, rk(u32(p + 6)));
        else if (t === 0xbd)
          for (let i = 0; 4 + i * 6 + 8 <= n; i++)
            num(r, c + i, u16(p + 4 + i * 6), rk(u32(p + 6 + i * 6)));
        else if (t === 0x204 || t === 0xd6) put(r, c, text(p + 6, 2, p + n));
        else if (t === 6 && n >= 14) {
          // Le résultat d'une formule est un nombre, ou un texte écrit juste après
          if (u16(p + 12) !== 0xffff) num(r, c, x, dv.getFloat64(p + 6, true));
          else if (!u[p + 6]) wait = [r, c];
        } else if (t === 0x207 && wait) {
          put(...wait, text(p, 2, p + n));
          wait = null;
        }
      }
      const rows = [...R.keys()].sort((a, b) => a - b).map(k => R.get(k));
      return { name: nm, rows: rows.filter(r => r.some(Boolean)) };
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
    if (magic(u, 0xd0, 0xcf, 0x11, 0xe0)) return one(xls(name, buf, opt));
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
