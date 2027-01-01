// Moteur pur : lecture des relevés, normalisation, rapprochement, validation, annulation,
// migration.
// Aucun accès au DOM, aucun appel réseau, aucun appel IA.
const Engine = (() => {
  'use strict';
  const DAY = 864e5,
    p2 = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  // Appelés des dizaines de milliers de fois par écran : les chiffres sont lus sans découper le
  // texte. Rien n'est gardé en mémoire, le fuseau peut changer en voyage.
  const digits = (s, i, n) => {
    let v = 0;
    for (const z = i + n; i < z; i++) {
      const c = s.charCodeAt(i) - 48;
      if (!(c >= 0 && c <= 9)) return NaN;
      v = v * 10 + c;
    }
    return v;
  };
  const parts = s => {
    s = String(s);
    if (s[4] === '-' && s[7] === '-') {
      const y = digits(s, 0, 4),
        m = digits(s, 5, 2),
        d = digits(s, 8, 2);
      if (!Number.isNaN(y + m + d)) return [y, m, d];
    }
    return s.slice(0, 10).split('-').map(Number);
  };
  const pYMD = s => {
    const [y, m, d] = parts(s);
    return new Date(y, m - 1, d);
  };
  // Le même jour à minuit UTC : sans heure d'été, un écart en jours tombe juste
  const utcYMD = s => {
    const [y, m, d] = parts(s);
    return Date.UTC(y, m - 1, d);
  };
  const dayDiff = (a, b) => Math.round((utcYMD(a) - utcYMD(b)) / DAY);
  const stripAcc = s =>
    String(s ?? '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '');
  const normSearch = s =>
    stripAcc(s).toLowerCase().replace(/[  ]/g, ' ').replace(/\s+/g, ' ').trim();
  // Libellé de rapprochement : on ne retire RIEN de discriminant, seulement casse, accents et
  // espaces
  const matchLabel = s => stripAcc(s).toUpperCase().replace(/\s+/g, ' ').trim();
  const curKey = c => (!c || c === 'EUR' ? '' : c);

  // Seuils documentés du rapprochement (jamais utilisés pour fusionner sans validation, sauf
  // MANUAL_AUTO)
  const T = {
    MANUAL_DAYS: 3,
    MANUAL_SIM: 0.5,
    MANUAL_AUTO_SIM: 0.8,
    MANUAL_AUTO_DAYS: 1,
    LIVE_BANK_DAYS: 5,
    FUZZY_DAYS: 3,
    FUZZY_SIM: 0.5,
    FUZZY_MAX: 100,
    ZIP_MAX_ENTRIES: 50,
    ZIP_MAX_ENTRY: 20 * 1024 * 1024,
    ZIP_MAX_TOTAL: 60 * 1024 * 1024,
    FILE_MAX: 25 * 1024 * 1024,
    FILES_MAX: 30,
    ROWS_MAX: 30000,
    COLS_MAX: 200,
    CELL_MAX: 5000,
    AMOUNT_MAX: 1e12,
  };

  const STOP = new Set([
    'carte',
    'sepa',
    'vir',
    'prlv',
    'paiement',
    'achat',
    'les',
    'des',
    'sas',
    'sarl',
    'www',
    'com',
    'virement',
    'prelevement',
    'inst',
    'recu',
    'emis',
  ]);
  function merchantTokens(s) {
    let x = stripAcc(s)
      .toLowerCase()
      .replace(/\bcb\*?\d+\b/g, ' ')
      .replace(/\d{1,2}[\/.]\d{1,2}([\/.]\d{2,4})?/g, ' ');
    return x.split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !/^\d+$/.test(w) && !STOP.has(w));
  }
  function sim(a, b) {
    const A = new Set(merchantTokens(a)),
      B = new Set(merchantTokens(b));
    if (!A.size || !B.size) return 0;
    let i = 0;
    A.forEach(x => {
      if (B.has(x)) i++;
    });
    return i / Math.min(A.size, B.size);
  }

  function hash(s) {
    let a = 0x811c9dc5,
      b = 0x9747b28c;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      a = Math.imul(a ^ c, 16777619);
      b = Math.imul(b ^ c, 2246822519) ^ (b >>> 13);
    }
    return (a >>> 0).toString(36) + '-' + (b >>> 0).toString(36);
  }

  function decode(buf) {
    const u = new Uint8Array(buf);
    let text,
      enc = 'UTF-8';
    // Le « texte Unicode » d'Excel
    const wide =
      u[0] === 0xff && u[1] === 0xfe
        ? 'utf-16le'
        : u[0] === 0xfe && u[1] === 0xff
          ? 'utf-16be'
          : '';
    if (wide) return { text: clean(new TextDecoder(wide).decode(u)), enc: 'UTF-16' };
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(u);
    } catch (e) {
      text = new TextDecoder('windows-1252').decode(u);
      enc = 'Windows-1252';
    }
    return { text: clean(text), enc };
  }
  const clean = t => t.replace(/^\ufeff/, '').replace(HIDDEN, '');
  // Largeur nulle, sens d'écriture et étiquettes Unicode : invisibles à l'écran, ils servent à
  // déguiser un libellé ou à y cacher un message
  const HIDDEN = /[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]|\udb40[\udc00-\udc7f]/g;
  // Le contenu fait foi, pas l'extension
  function readText(buf, any) {
    const d = decode(buf);
    if (/[\0-\x08\x0e-\x19\x1b-\x1f\x7f]/.test(d.text))
      throw new Error("ce n'est pas un fichier texte");
    if (!any && /^\s*(%PDF|\{\\rtf|<)/.test(d.text)) throw new Error("ce n'est pas un relevé CSV");
    return d;
  }
  function detectSep(txt) {
    const ls = txt
      .split(/\r?\n/)
      .filter(l => l.trim())
      .slice(0, 30);
    let best = ';',
      bs = -1;
    for (const s of [';', ',', '\t', '|']) {
      const c = ls
        .map(l => {
          let n = 0,
            q = false;
          for (const ch of l) {
            if (ch === '"') q = !q;
            else if (ch === s && !q) n++;
          }
          return n;
        })
        .sort((a, b) => a - b);
      const m = c[c.length >> 1];
      if (m > bs) {
        bs = m;
        best = s;
      }
    }
    return best;
  }
  function parseCSV(txt, sep) {
    const rows = [];
    let r = [],
      f = '',
      q = false;
    for (let i = 0; i < txt.length; i++) {
      const c = txt[i];
      if (f.length > T.CELL_MAX)
        throw new Error(q ? 'guillemet jamais fermé' : 'une case est trop longue');
      if (r.length > T.COLS_MAX) throw new Error('trop de colonnes');
      if (rows.length > T.ROWS_MAX) throw new Error(`plus de ${T.ROWS_MAX} lignes`);
      if (q) {
        if (c === '"') {
          if (txt[i + 1] === '"') {
            f += '"';
            i++;
          } else q = false;
        } else f += c;
      } else if (c === '"' && f.trim() === '') q = true;
      else if (c === sep) {
        r.push(f);
        f = '';
      } else if (c === '\n' || c === '\r') {
        if (c === '\r' && txt[i + 1] === '\n') i++;
        r.push(f);
        rows.push(r);
        r = [];
        f = '';
      } else f += c;
    }
    if (f !== '' || r.length) {
      r.push(f);
      rows.push(r);
    }
    return rows.filter(x => x.some(v => v.trim() !== ''));
  }

  function validYMD(y, m, d) {
    return (
      y >= 1970 &&
      y <= new Date().getFullYear() + 50 &&
      m >= 1 &&
      m <= 12 &&
      d >= 1 &&
      d <= new Date(y, m, 0).getDate()
    );
  }
  const MOIS3 = 'jan|feb|fev|mar|apr|avr|may|mai|jun|juin|jul|juil|aug|aou|sep|oct|nov|dec';
  const MOISN = { jan: 1, feb: 2, fev: 2, mar: 3, apr: 4, avr: 4, may: 5, mai: 5, jun: 6, juin: 6 };
  Object.assign(MOISN, { jul: 7, juil: 7, aug: 8, aou: 8, sep: 9, oct: 10, nov: 11, dec: 12 });
  const DATEW = new RegExp(
    `^(\\d{1,2})(?:er)?[\\s.-]+(${MOIS3})[a-z]*\\.?[\\s.,-]+(\\d{4}|\\d{2})\\b|^(${MOIS3})[a-z]*\\.? (\\d{1,2}),? (\\d{4})\\b`,
  );
  /** `mdy` : les mois d'abord. Une date seule ne le dit pas, voir `monthFirst`. */
  function pDate(s, mdy) {
    s = String(s ?? '').trim();
    if (/^(19|20)\d{6}$/.test(s)) s = `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6)}`;
    else if (/^[\da-z]/i.test(s) && /[a-z]{3}/i.test(s) && s.length < 40) {
      const w = DATEW.exec(stripAcc(s).toLowerCase());
      if (w) s = w[1] ? `${w[1]}/${MOISN[w[2]]}/${w[3]}` : `${w[5]}/${MOISN[w[4]]}/${w[6]}`;
      if (w) mdy = false;
    }
    let m = s.match(
        /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/,
      ),
      y,
      mo,
      d,
      h,
      mi;
    if (m) {
      [, y, mo, d, h, mi] = m;
    } else {
      m = s.match(
        /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2}|\d{4})(?:[ T,]+(\d{1,2})[:h](\d{2})(?::\d{2})?)?$/,
      );
      if (!m) return null;
      [, d, mo, y, h, mi] = m;
      if (mdy) [d, mo] = [mo, d];
      if (y.length === 2) y = '20' + y;
    }
    y = +y;
    mo = +mo;
    d = +d;
    if (!validYMD(y, mo, d)) return null;
    let time = null;
    if (h != null) {
      h = +h;
      mi = +mi;
      if (h > 23 || mi > 59) return null;
      if (!(h === 0 && mi === 0)) time = p2(h) + ':' + p2(mi);
    }
    return { date: `${y}-${p2(mo)}-${p2(d)}`, time };
  }
  function monthFirst(D) {
    let us = false;
    for (const s of D) {
      const m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](?:\d{4}|\d{2})(?!\d)/.exec(String(s ?? '').trim());
      if (!m) continue;
      if (+m[1] > 12) return false;
      if (+m[2] > 12) us = true;
    }
    return us;
  }
  // Undefined = cellule vide ; NaN = illisible ; nombre = centimes
  function pNum(s) {
    const raw = String(s ?? '').trim();
    if (!raw) return undefined;
    let x = raw
      .replace(/[\s  ']/g, '')
      .replace(/(eur|€|usd|\$|£|chf)$/i, '')
      .replace(/^(€|\$|£)/, '');
    let neg = false;
    if (/^\(.*\)$/.test(x)) {
      neg = true;
      x = x.slice(1, -1);
    }
    if (x.endsWith('-')) {
      neg = true;
      x = x.slice(0, -1);
    }
    if (x.startsWith('+')) x = x.slice(1);
    else if (x.startsWith('-')) {
      neg = !neg;
      x = x.slice(1);
    }
    const nc = (x.match(/,/g) || []).length,
      nd = (x.match(/\./g) || []).length;
    if (nc && nd) {
      x =
        x.lastIndexOf(',') > x.lastIndexOf('.')
          ? x.replace(/\./g, '').replace(',', '.')
          : x.replace(/,/g, '');
    } else if (nc) {
      if (nc > 1 || (/,\d{3}$/.test(x) && !/^0,/.test(x))) x = x.replace(/,/g, '');
      else x = x.replace(',', '.');
    } else if (nd) {
      if (nd > 1 || (/\.\d{3}$/.test(x) && !/^0\./.test(x))) x = x.replace(/\./g, '');
    }
    if (!/^\d+(\.\d{1,2})?$/.test(x)) return NaN;
    const v = Math.round(parseFloat(x) * 100);
    if (v > T.AMOUNT_MAX) return NaN;
    return neg ? -v : v;
  }

  const H = {
    date: /^(date( d.?op[ée]ration| op[ée]ration| comptable| de l.?op[ée]ration| transaction)?|booking date|transaction date|date operation|date)$/,
    valeur: /valeur|value date/,
    label:
      /libell|description|label|intitul|d[ée]tail|nature|b[ée]n[ée]ficiaire|payee|wording|op[ée]ration$/,
    sug: /libell.*(sugg|simplif)|marchand|commer[çc]ant|merchant/,
    amt: /^(montant|amount|somme|total amount)(?!.*\b(ht|tva)\b)|^net$/,
    deb: /d[ée]bit/,
    cre: /cr[ée]dit/,
    cur: /^(?!.*orig).*(devise|currency)/,
    ref: /^(?!.*(payment|paiement)).*r[ée]f[ée]rence|^id$|transaction ?id|transferwise id|identifiant|^ref/,
    acctNum: /num[ée]ro.*compte|account number|^compte$|^iban$/,
    acctName: /libell.*compte|nom du compte|account name/,
    bc: /^cat[ée]gor(ie|y)$/,
    bp: /^cat[ée]gorie (parente|principale)$/,
    com: /^(comment|note|memo)/,
    solde: /^(solde(?! mouvement)|balance|running balance)/,
    st: /^(state|status|statut|[ée]tat)$/,
    dir: /^(sens|direction|(d[ée]bit|d) ?\/ ?(cr[ée]dit|c)|(cr[ée]dit|c) ?\/ ?(d[ée]bit|d))$/,
  };
  // Le libellé complet passe devant le court, et le nom seul ne sert qu'à défaut
  const LABEL2 =
    /^(libelle (de l.)?operation|detail de l.ecriture|libelle (complet|detaille|long))$/;
  const LABEL0 =
    /^(partner name|counterparty( name)?|name|nom( de la contrepartie)?|payee|tiers|motif)$|^libelle court$/;
  // Ancien fichier Caisse d'Épargne : un numéro, pas un libellé
  const OPNUM = /^numero d.operation$/;
  const labelRank = c =>
    OPNUM.test(c) ? 0 : LABEL2.test(c) ? 3 : LABEL0.test(c) ? 1 : H2.label.test(c) ? 2 : 0;
  const H2 = Object.fromEntries(
    Object.entries(H).map(([k, r]) => [k, new RegExp(stripAcc(r.source), r.flags)]),
  );
  const headOf = r =>
    r.map(x =>
      stripAcc(x)
        .toLowerCase()
        .replace(/[_\s]+/g, ' ')
        .trim(),
    );
  // Une vraie ligne d'en-tête nomme une date et un montant, et ne contient aucune valeur
  const isHead = r => {
    const c = headOf(r);
    return (
      c.some(x => x.length < 50 && /date/.test(x)) &&
      c.some(
        x => x.length < 50 && /montant|amount|debit|credit|somme|solde|balance|^net$/.test(x),
      ) &&
      !r.some(x => pDate(x) || Number.isFinite(pNum(x)))
    );
  };
  function guessMap(rows) {
    const kw = /date|libell|montant|d[ée]bit|cr[ée]dit|description|amount|label|intitul|solde/i;
    let h = rows.slice(0, 40).findIndex(isHead);
    for (let i = 0; h < 0 && i < Math.min(15, rows.length); i++)
      if (rows[i].filter(c => kw.test(c)).length >= 2) {
        h = i;
        break;
      }
    const hd = h >= 0 ? headOf(rows[h]) : [],
      m = {
        h,
        date: -1,
        vd: -1,
        label: -1,
        sug: -1,
        amt: -1,
        deb: -1,
        cre: -1,
        cur: -1,
        ref: -1,
        acctNum: -1,
        acctName: -1,
        bc: -1,
        bp: -1,
        com: -1,
        st: -1,
        dir: -1,
        pd: -1,
        fee: -1,
        who: -1,
        was: -1,
        alt: [],
        soldes: [],
        profile: 'générique',
        warn: [],
        ok: false,
      };
    let rank = 0;
    const texts = [];
    hd.forEach((c, i) => {
      const t = k => H2[k].test(c);
      if (t('st')) {
        if (m.st < 0) m.st = i;
        return;
      }
      if (t('dir')) {
        if (m.dir < 0) m.dir = i;
        return;
      }
      if (t('acctName')) {
        if (m.acctName < 0) m.acctName = i;
        return;
      }
      if (t('acctNum')) {
        if (m.acctNum < 0) m.acctNum = i;
        return;
      }
      if (t('sug')) {
        if (m.sug < 0) m.sug = i;
        return;
      }
      if (t('valeur')) {
        if (m.vd < 0) m.vd = i;
        return;
      }
      if (t('date')) {
        if (m.date < 0) m.date = i;
        return;
      }
      if (t('solde')) {
        m.soldes.push(i);
        return;
      }
      if (t('amt')) {
        if (m.amt < 0) m.amt = i;
        return;
      }
      if (t('deb')) {
        if (m.deb < 0) m.deb = i;
        return;
      }
      if (t('cre')) {
        if (m.cre < 0) m.cre = i;
        return;
      }
      if (t('cur')) {
        if (m.cur < 0) m.cur = i;
        return;
      }
      if (t('ref')) {
        if (m.ref < 0) m.ref = i;
        return;
      }
      if (t('bc')) {
        if (m.bc < 0) m.bc = i;
        return;
      }
      if (t('bp')) {
        if (m.bp < 0) m.bp = i;
        return;
      }
      if (t('com')) {
        if (m.com < 0) m.com = i;
        return;
      }
      const k = labelRank(c);
      if (k) texts.push([k, i]);
      if (k > rank) {
        rank = k;
        m.label = i;
      }
    });
    if (m.label < 0) m.label = m.sug;
    // Une case libellé vide laisse parler sa voisine : le type d'opération, le nom
    m.alt = texts
      .sort((a, b) => b[0] - a[0])
      .map(x => x[1])
      .filter(i => i !== m.label);
    if (m.date < 0 && hd.length)
      hd.forEach((c, i) => {
        if (m.date < 0 && /date/.test(c) && i !== m.vd) m.date = i;
      });
    const bourso =
      hd.some(c => /libelle suggere/.test(c)) && hd.some(c => /categorie parente/.test(c));
    if (bourso) {
      m.profile = 'BoursoBank';
      if (m.amt < 0 && m.soldes.length >= 1) {
        m.amt = m.soldes[0];
        m.bal = m.soldes[1] ?? -1;
      }
    } else if (m.amt < 0 && m.deb < 0 && m.cre < 0 && m.soldes.length)
      m.warn.push(
        "Le fichier n'a qu'une colonne « Solde » : c'est peut-être un solde cumulé et pas le montant de chaque opération. Choisis la colonne du montant toi-même.",
      );
    const at = r => hd.findIndex(c => r.test(c));
    // Revolut date l'achat et son débit, et met les frais à part
    const from = at(/^(started date|date de debut|date started\b.*)$/),
      to = at(/^(completed date|date de fin|date completed\b.*)$/);
    if (from >= 0 && to >= 0) {
      Object.assign(m, { date: to, pd: from, profile: 'Revolut' });
      m.fee = at(/^(fee|frais)$/);
    }
    // Le montant net ou total compte déjà les frais
    const net = at(/^(net$|total amount|montant net)/);
    if (net >= 0) m.amt = net;
    // Quand l'autre partie est nommée, le numéro de compte peut être le sien : N26 l'écrit juste
    // après elle, Qonto seulement pour ses virements. Le tien est le même sur toutes les lignes
    if (m.acctNum >= 0 && at(/contrepartie$|^counterparty name$|^payee$|^beneficiaire$/) >= 0) {
      const V = rows
        .slice(h + 1)
        .filter(r => r.length > m.acctNum && r.some(Boolean))
        .map(r => r[m.acctNum].trim());
      if (
        /^(payee|beneficiaire)$/.test(hd[m.acctNum - 1]) ||
        V.length < 2 ||
        V.some(v => !v || v !== V[0])
      )
        m.acctNum = -1;
    }
    // bunq met le nom d'un côté et le message du virement de l'autre
    if (at(/^interest date$/) >= 0 && at(/^counterparty$/) >= 0)
      Object.assign(m, { who: at(/^name$/), profile: 'bunq' });
    m.was = at(OPNUM);
    if (!bourso && m.soldes.length && (m.amt >= 0 || m.deb >= 0 || m.cre >= 0)) m.bal = m.soldes[0];
    if (m.ref >= 0 && !goodRef(rows.slice(h + 1), m.ref)) m.ref = -1;
    if (h < 0) m.warn.push('Aucun en-tête reconnu : choisis les colonnes.');
    m.ok =
      h >= 0 &&
      m.date >= 0 &&
      m.label >= 0 &&
      (m.amt >= 0 || m.deb >= 0 || m.cre >= 0) &&
      !m.warn.length;
    return m;
  }

  // Un motif de virement (« LOYER ») revient chaque mois : pris pour un identifiant, il ferait
  // passer deux opérations pour la même
  function goodRef(rows, i) {
    const V = rows.map(r => String(r[i] ?? '').trim()).filter(Boolean);
    return (
      V.length > 0 && new Set(V).size === V.length && V.every(x => /\d/.test(x) && !/\s/.test(x))
    );
  }
  // BNP Paribas livre parfois son CSV sans titres : le compte et son solde, puis les opérations
  const BNP_ACCT = row => {
    const r = (row || []).slice((row || []).findIndex(Boolean)),
      at = r.length >= 6 && /^\*{2,}\d{2,6}$/.test(r[2].trim()) && pDate(r[3]),
      amt = at ? pNum(r[5]) : NaN;
    return Number.isFinite(amt) ? { type: r[0], bal: { amt, at: at.date } } : null;
  };
  const BNP_HEAD = [
    'Date operation',
    'Libelle court',
    'Type operation',
    'Libelle operation',
    'Montant operation en euro',
  ];
  function withTitles(rows) {
    const n = rows[1]?.length;
    if (!BNP_ACCT(rows[0]) || (n !== 5 && n !== 6)) return rows;
    const R = rows.slice(1),
      good = R.filter(r => pDate(r[0]) && Number.isFinite(pNum(r[n - 1])));
    if (!pDate(rows[1][0]) || good.length < R.length * 0.8) return rows;
    const H = [...BNP_HEAD];
    if (n === 6) H.splice(4, 0, 'Date de valeur');
    // Sans titres, « VIR SEPA RECU » ou « ECHEANCE PRET » n'est écrit que dans la colonne du type
    const whole = r =>
      r.length < 4 || /^(facture|paiement|achat|retrait|vir|prlv|cheque)/i.test(stripAcc(r[3]))
        ? r
        : r.map((x, i) => (i === 3 ? fullLabel(r[2], x) : x));
    return [rows[0], H, ...R.map(whole)];
  }
  // Sans en-tête (LCL), le contenu des colonnes dit ce qu'elles sont
  function guessBare(rows, m) {
    const R = rows.slice(0, 60),
      n = Math.min(20, Math.max(...R.map(r => r.length)));
    if (R.length < 3) return m;
    const C = [...Array(n).keys()].map(i => {
      const V = R.map(r => String(r[i] ?? '').trim()).filter(Boolean),
        part = f => V.filter(f).length / R.length;
      return {
        i,
        d: part(x => pDate(x)),
        a: V.some(x => /[.,]\d{1,2}$/.test(x)) ? part(x => Number.isFinite(pNum(x))) : 0,
        neg: V.some(x => pNum(x) < 0),
        t: V.reduce((a, x) => a + (/[a-z]{3}/i.test(x) ? x.length : 0), 0) / R.length,
      };
    });
    const D = C.filter(c => c.d >= 0.8),
      A = C.filter(c => c.d < 0.5 && c.a >= 0.8),
      L = C.filter(c => c.d < 0.5 && c.a < 0.5 && c.t >= 4).sort((a, b) => b.t - a.t);
    // Sans un seul montant négatif, rien ne dit ce qui entre et ce qui sort
    if (!D.length || !A.length || !L.length || !A[0].neg) return m;
    return Object.assign(m, {
      date: D[0].i,
      vd: D[1]?.i ?? -1,
      amt: A[0].i,
      label: L[0].i,
      bare: true,
      profile: 'sans en-tête',
      warn: [],
      ok: true,
    });
  }

  // « PAIEMENT PSC 1012 LILLE KFC CARTE 4974 », « FACTURE CARTE DU 101226 FNAC CARTE 4974XX » :
  // la date d'achat collée au début, le numéro de carte à la fin
  const PSC =
    /^(?:paiement|facture|achat|depense)\s+(?:par\s+)?(?:psc|carte|cb)\s+(?:du\s+)?(\d{2})\/?(\d{2})(?:\/?(\d{4}|\d{2}))?(?=\s)/i;
  // Ailleurs, la date d'achat suit le numéro de carte ou le nom : Société Générale, Crédit
  // Agricole (deux époques), Caisse d'Épargne et Banque Populaire, La Banque Postale, LCL
  const CARDS = [
    /^carte x?\d{4} (?<d>\d{2})\/(?<m>\d{2})(?:\/(?<y>\d{4}|\d{2}))? (?<n>.+?)(?: \d{5}iopd)?(?: commerce electronique)?$/i,
    /^paiement par carte x?\d{4} (?<n>.+?)(?: (?<d>\d{2})\/(?<m>\d{2}))?$/i,
    /^(?<n>.+?) (?<d>\d{2})\/(?<m>\d{2}) paiement par carte$/i,
    /^cb (?<n>.+?) fact (?<d>\d{2})(?<m>\d{2})(?<y>\d{2})\b/i,
    /^achat cb (?<n>.+?) (?<d>\d{2})\.(?<m>\d{2})\.(?<y>\d{4}|\d{2})\b/i,
    /^cb (?<n>.+?) (?<d>\d{2})\/(?<m>\d{2})\/(?<y>\d{4}|\d{2})$/i,
  ];
  // Le nom au milieu d'un virement ou d'un prélèvement : « DE: », « /DE », « ECH/ », « REF : »
  const PARTY = [
    /^(?:\d+ )?(?:prelevement|prlv|vir|virement)\b.*?\b(?:de|pour) ?: ?(?<n>.+?)(?= (?:id|motif|ref|date|mandat|chez|remise)\b ?:?|$)/i,
    /^(?:prlv|vir)\b[^/]*\/(?:de|ben|frm) (?<n>[^/]+?)(?= ?\/|$)/i,
    /^prlv sepa (?<n>.+?) ech\//i,
    /^prelevement de (?<n>.+?) ref ?:/i,
    /^virement (?:de|pour) (?<n>.+?) (?:compte|ref ?:)/i,
  ];
  const named = (L, l) => {
    const s = String(l || '')
      .slice(0, 200)
      .replace(/\s+/g, ' ')
      .trim();
    for (const r of L) {
      const g = r.exec(s)?.groups;
      if (g) return g;
    }
    return null;
  };
  const cityFirst = l => PSC.test(String(l || ''));
  const party = l => named(PARTY, l)?.n || null;
  function debank(l) {
    const s = String(l || '');
    if (!PSC.test(s)) return named(CARDS, s)?.n || s;
    return (
      s
        .replace(PSC, '')
        .replace(/\s+carte\s+\d{4}[\dx* ]*$/i, '')
        .trim() || s
    );
  }
  function labelDate(lbl, bd) {
    const c = named(CARDS, lbl),
      lm =
        String(lbl).match(/\b(?:carte|cb|achat)\s+(\d{2})\/(\d{2})(?:\/(\d{2,4}))?\b/i) ||
        String(lbl).match(PSC) ||
        (c?.d ? [null, c.d, c.m, c.y] : null);
    if (!lm || !bd) return null;
    const b = pYMD(bd);
    let y = lm[3] ? (lm[3].length === 2 ? 2000 + +lm[3] : +lm[3]) : b.getFullYear();
    if (!validYMD(y, +lm[2], +lm[1])) return null;
    let x = new Date(y, +lm[2] - 1, +lm[1]);
    if (!lm[3] && x > b) x = new Date(y - 1, +lm[2] - 1, +lm[1]);
    return x <= b && b - x <= 15 * DAY ? ymd(x) : null;
  }

  const NO_LABEL = '(sans libellé)';
  const squash = s =>
    String(s || '')
      .replace(/\s+/g, ' ')
      .trim();
  // Le nom est coupé à 32 lettres et la suite est dans l'autre champ, ou l'un répète l'autre
  function fullLabel(a, b) {
    a = squash(a);
    b = squash(b);
    if (!a || !b) return (a || b).slice(0, 300);
    const x = a.toLowerCase(),
      y = b.toLowerCase();
    return (y.includes(x) ? b : x.includes(y) ? a : a + ' ' + b).slice(0, 300);
  }

  // Une ligne du fichier -> ligne normalisée (ou invalide/exclue avec raison)
  function stageRows(rows, m, opt = {}) {
    const out = [];
    const cell = (r, i) => (i >= 0 ? String(r[i] ?? '').trim() : ''),
      body = rows.slice(m.h + 1),
      mdy = monthFirst(body.map(r => cell(r, m.date))),
      head = m.h >= 0 ? headOf(rows[m.h]).join('|') : null,
      money = [m.amt, m.deb, m.cre].filter(i => i >= 0);
    let prev = null;
    body.forEach((r, k) => {
      const row = m.h + 2 + k,
        L = { row, cells: r, status: 'ok' };
      const ds = cell(r, m.date),
        dt = pDate(ds, mdy);
      let lbl = cell(r, m.label),
        v;
      if (/[\r\n]/.test(lbl)) lbl = lbl.replace(/\s+/g, ' ');
      const out1 = why => {
        L.status = 'excluded';
        L.reason = why;
        out.push(L);
      };
      if (m.bare && !lbl) {
        lbl = r
          .filter((x, i) => i !== m.date && i !== m.vd && i !== m.amt && /[a-z]{3}/i.test(x))
          .join(' ')
          .trim();
        // LCL ouvre et ferme son fichier par le solde, sans libellé
        const b = pNum(cell(r, m.amt));
        if (!lbl && dt && (!k || k === body.length - 1) && Number.isFinite(b)) {
          L.sold = { amt: b, at: dt.date };
          return out1('Solde du compte');
        }
      }
      if (!dt && !ds && money.length && money.every(i => !cell(r, i))) {
        // La Société Générale écrit la suite d'un libellé sur les lignes d'après
        if (!lbl || !prev || r.length < 3) return out1("Ligne d'information");
        prev.lbl = (prev.lbl + ' ' + lbl).replace(/\s+/g, ' ').slice(0, 300);
        return out1('Suite du libellé');
      }
      // Entre deux tableaux, le Crédit Agricole écrit le porteur, sa carte et l'encours
      if (!dt && r.length < 3 && money.length && money.every(i => !cell(r, i)))
        return out1("Ligne d'information");
      if (head && !dt && headOf(r).join('|') === head) return out1('En-tête répété');
      if (WAITING.test(stripAcc(cell(r, m.st)))) return out1('Opération en attente ou annulée');
      if (!dt && !/\d/.test(ds) && /solde|total|report|encours|^$/i.test(lbl)) {
        L.status = 'excluded';
        L.reason = 'Ligne de synthèse ou vide';
        out.push(L);
        return;
      }
      const raw = lbl;
      if (!lbl)
        lbl =
          (m.alt || [])
            .map(i => cell(r, i))
            .find(x => /[a-z]{3}/i.test(x) && !/^[A-Z]{2}\d{2}[A-Z\d ]{8,}$/.test(x)) || '';
      if (m.who >= 0) lbl = fullLabel(cell(r, m.who), raw);
      if (m.amt >= 0) {
        v = pNum(cell(r, m.amt));
        if (v === undefined) {
          L.status = 'invalid';
          L.reason = 'Montant vide';
        } else if (Number.isNaN(v)) {
          L.status = 'invalid';
          L.reason = `Montant illisible : « ${cell(r, m.amt)} »`;
        }
      } else {
        const d = pNum(cell(r, m.deb)),
          c = pNum(cell(r, m.cre));
        if (d === undefined && c === undefined) {
          L.status = 'invalid';
          L.reason = 'Débit et crédit vides';
        } else if (Number.isNaN(d) || Number.isNaN(c)) {
          L.status = 'invalid';
          L.reason = 'Débit ou crédit illisible';
        } else v = (c ? Math.abs(c) : 0) - (d ? Math.abs(d) : 0);
      }
      if (v > 0 && /^(d|debit|out|sortie|-)$/i.test(stripAcc(cell(r, m.dir)))) v = -v;
      const fee = pNum(cell(r, m.fee));
      if (fee) v -= Math.abs(fee);
      if (L.status === 'ok' && !dt) {
        if (/solde|total|report|^$/i.test(lbl) && !ds.match(/\d/)) {
          L.status = 'excluded';
          L.reason = 'Ligne de synthèse';
        } else {
          L.status = 'invalid';
          L.reason = ds ? `Date invalide : « ${ds} »` : 'Date vide';
        }
      }
      if (L.status === 'ok' && v === 0) {
        L.status = 'excluded';
        L.reason = 'Montant nul';
      }
      if (L.status === 'ok') {
        if (opt.flip) v = -v;
        const cur = cell(r, m.cur).toUpperCase();
        Object.assign(L, {
          amt: v,
          bd: dt.date,
          time: dt.time,
          vd: m.vd >= 0 ? pDate(cell(r, m.vd), mdy)?.date || null : null,
          lbl: lbl || NO_LABEL,
          sug: cell(r, m.sug) || null,
          bc: cell(r, m.bc) || null,
          bp: cell(r, m.bp ?? -1) || null,
          com: cell(r, m.com ?? -1) || null,
          ref: cell(r, m.ref) || null,
          cur: /^[A-Z]{3}$/.test(cur) ? cur : null,
          acct:
            m.acctNum >= 0 && cell(r, m.acctNum)
              ? 'n:' + cell(r, m.acctNum).replace(/\s/g, '')
              : opt.acct || null,
          acctName: cell(r, m.acctName) || null,
        });
        // Le libellé d'avant cette lecture-là : le même relevé réimporté se reconnaît encore
        const was = m.was >= 0 && m.was !== m.label ? cell(r, m.was) : raw || NO_LABEL;
        if (was && was !== L.lbl) L.was = was;
        if (m.bal >= 0) {
          const b = pNum(cell(r, m.bal));
          if (typeof b === 'number' && !Number.isNaN(b)) L.bal = b;
        }
        const from = m.pd >= 0 ? pDate(cell(r, m.pd), mdy) : null;
        L.pdate = labelDate(L.lbl, L.bd);
        if (from && from.date <= L.bd && dayDiff(L.bd, from.date) <= 15)
          Object.assign(L, { pdate: from.date, time: from.time });
        if (L.pdate === L.bd) L.pdate = null;
        prev = L;
      } else prev = null;
      out.push(L);
    });
    return out;
  }
  const WAITING =
    /pending|en attente|en cours|processing|revert|declin|fail|cancel|annul|refus|rejet|echou|expire/i;

  // Au-dessus de l'en-tête, beaucoup de banques écrivent le compte et son solde
  function headInfo(rows) {
    const o = { acct: null, bal: null };
    let day = null;
    for (const r of rows) {
      const line = stripAcc(r.join(' ')).replace(/\s+/g, ' ').trim().slice(0, 300),
        c0 = stripAcc(r[0]).trim(),
        ds = /\d{2}\/\d{2}\/\d{4}/.exec(line)?.[0],
        dt = ds && pDate(ds)?.date;
      if (/francs/i.test(line)) continue;
      const b = BNP_ACCT(r);
      if (b && /ch.{0,14}ques|courant|vue/i.test(b.type)) {
        o.bal = b.bal;
        continue;
      }
      if (/^date$/i.test(c0) && dt) day = dt;
      const n =
        (/^numero (de )?compte/i.test(c0) && String(r[1] ?? '').replace(/\s/g, '')) ||
        /\bcompte\b[^\d]{0,60}\bn[°o.]? ?:? ?(\d{8,14})\b/i.exec(line)?.[1];
      if (n && /^[\dA-Z]{6,34}$/i.test(n)) o.acct = o.acct || 'n:' + n;
      if (o.bal || !/\bsolde\b/i.test(line) || /ancien|precedent|initial/i.test(line)) continue;
      const v = pNum(
        /(?:^|[^\d])([+-]? ?\d{1,3}(?:[ .]?\d{3})*[,.]\d{1,2})(?!\d)/.exec(
          line.replace(ds || '', ''),
        )?.[1],
      );
      if (Number.isFinite(v)) o.bal = { amt: v, at: dt || null };
    }
    if (o.bal) o.bal.at = o.bal.at || day;
    return o;
  }
  // Un solde écrit après chaque opération : si l'enchaînement tombe juste, on garde celui de
  // chaque fin de journée, dans le sens du fichier
  function endOfDay(lines) {
    const L = lines.filter(l => l.status === 'ok' && typeof l.bal === 'number');
    if (L.length < 3 || new Set(L.map(l => l.acct)).size > 1) return;
    let up = 0,
      down = 0;
    for (let i = 1; i < L.length; i++) {
      if (L[i - 1].bal + L[i].amt === L[i].bal) up++;
      if (L[i].bal + L[i - 1].amt === L[i - 1].bal) down++;
    }
    if (Math.max(up, down) < (L.length - 1) * 0.8) return;
    const last = {};
    (up >= down ? L : [...L].reverse()).forEach(l => (last[l.bd] = l.bal));
    L.forEach(l => (l.bal = last[l.bd]));
  }
  /** Relit les lignes d'un fichier avec ses colonnes et son compte du moment. */
  function stage(f) {
    f.lines = stageRows(f.rows, f.map, { flip: f.flip, acct: f.acct });
    endOfDay(f.lines);
    const ends = f.lines.filter(l => l.sold).map(l => l.sold),
      days = f.lines.filter(l => l.status === 'ok').map(l => l.bd),
      b =
        fileBalance(f) ||
        ends.sort((x, y) => (x.at < y.at ? -1 : 1)).pop() ||
        (f.head?.bal ? { ...f.head.bal, at: f.head.bal.at || days.sort().pop() } : null);
    f.balance = b ? { acct: f.acct || null, ...b } : null;
    return f;
  }

  function parseText(name, text, enc, opt = {}) {
    let sep = detectSep(text),
      rows = withTitles(parseCSV(text, sep)),
      m = guessMap(rows);
    // Des lignes d'adresse au-dessus du tableau trompent le comptage : l'en-tête reconnu tranche
    if (!m.ok && text.length < 2e6) {
      const tries = [';', ',', '\t', '|']
        .filter(s => s !== sep)
        .flatMap(s => {
          try {
            const R = withTitles(parseCSV(text, s));
            return [{ s, R, M: guessMap(R) }];
          } catch (e) {
            return [];
          }
        });
      const t = tries.find(x => x.M.ok);
      if (t) [sep, rows, m] = [t.s, t.R, t.M];
    }
    return fromRows(name, rows, m, { enc, sep, seed: text }, opt);
  }
  /** Un tableau déjà lu → un fichier prêt à importer. `seed` : son contenu, pour le reconnaître. */
  function fromRows(name, rows, m, { enc, sep, seed }, opt = {}) {
    if (!m.ok && m.h < 0) guessBare(rows, m);
    const fp = hash(seed.replace(/\r\n?/g, '\n').trim());
    const sig =
      m.h >= 0 ? hash(rows[m.h].map(x => stripAcc(x).toLowerCase().trim()).join('|')) : null;
    const saved = sig && opt.profiles?.[sig];
    if (saved) {
      // Le nombre de lignes au-dessus du tableau change d'un export à l'autre, pas les colonnes
      Object.assign(m, saved.map, { h: m.h, warn: [], ok: true });
      if (m.ref >= 0 && !goodRef(rows.slice(m.h + 1), m.ref)) m.ref = -1;
    }
    const f = {
      name,
      enc,
      sep,
      rows,
      map: m,
      sig,
      fp,
      flip: !!saved?.flip,
      head: headInfo(rows.slice(0, Math.max(0, m.h))),
    };
    f.acct = f.head.acct || saved?.acct || null;
    return stage(f);
  }
  // Solde du compte au moment de l'export (colonne « solde du compte » identique sur toutes les
  // lignes, BoursoBank) ; jamais pris pour un montant
  function fileBalance(f) {
    const L = f.lines.filter(l => l.status === 'ok' && typeof l.bal === 'number');
    if (!L.length) return null;
    const v = L[0].bal;
    if (!L.every(l => l.bal === v)) {
      /* Solde de chaque fin de journée : le dernier jour fait foi, une fois l'enchaînement vérifié */ const D =
          dayBal(f),
        a = Object.keys(D).sort((x, y) => D[y].n - D[x].n)[0];
      if (!a) return null;
      const at = Object.keys(D[a].days).sort().pop();
      return { amt: D[a].days[at], at, acct: a === '?' ? null : a };
    }
    const m = String(f.name || '').match(/(\d{2})-(\d{2})-(\d{4})/);
    let at = m && validYMD(+m[3], +m[2], +m[1]) ? `${m[3]}-${m[2]}-${m[1]}` : null;
    if (!at)
      at = L.map(l => l.bd)
        .sort()
        .pop();
    return { amt: v, at, acct: L[0].acct || null };
  }
  // Solde de fin de journée par compte. Gardé seulement si la banque le prouve : un seul solde
  // par jour, et solde de la veille + opérations du jour = solde du jour
  function dayBal(f) {
    const A = {},
      out = {};
    f.lines.forEach(l => {
      if (l.status !== 'ok' || typeof l.bal !== 'number') return;
      const a = l.acct || '?',
        o = A[a] || (A[a] = { n: 0, d: {} }),
        d = o.d[l.bd] || (o.d[l.bd] = { b: l.bal, s: 0 });
      o.n++;
      d.s += l.amt;
      if (d.b !== l.bal) o.bad = true;
    });
    for (const a in A) {
      const o = A[a],
        D = Object.keys(o.d).sort();
      if (o.bad || D.length < 2) continue;
      let ok = 0,
        ko = 0;
      for (let i = 1; i < D.length; i++)
        o.d[D[i - 1]].b + o.d[D[i]].s === o.d[D[i]].b ? ok++ : ko++;
      if (ok && ok > ko)
        out[a] = { n: o.n, ok, ko, days: Object.fromEntries(D.map(x => [x, o.d[x].b])) };
    }
    return out;
  }
  // Ajoute les soldes d'un fichier ; son dernier jour peut être incomplet, il ne remplace jamais
  // un jour déjà suivi par d'autres
  function mergeDayBal(S0, D) {
    const S = { ...(S0 || {}) };
    let n = 0;
    for (const a in D) {
      const o = { ...(S[a] || {}) },
        had = Object.keys(o).sort().pop(),
        last = Object.keys(D[a].days).sort().pop();
      for (const d in D[a].days) {
        if (d === last && had > d && o[d] != null) continue;
        if (o[d] !== D[a].days[d]) {
          o[d] = D[a].days[d];
          n++;
        }
      }
      S[a] = o;
    }
    return { days: S, n };
  }
  // Entre deux soldes connus, la somme des opérations doit tomber juste ; sinon il en manque, ou
  // une est en double
  function balGaps(days, TX, trash = []) {
    const out = [];
    for (const a in days || {}) {
      const D = Object.keys(days[a]).sort();
      if (D.length < 2) continue;
      const add = L => {
          const m = new Map();
          L.forEach(t => {
            if ((t.acct || '?') !== a || !t.bd || !(t.src === 'import' || t.linked)) return;
            (m.get(t.bd) || m.set(t.bd, []).get(t.bd)).push(t);
          });
          return [...m].sort((x, y) => (x[0] < y[0] ? -1 : 1));
        },
        M = add(TX),
        Z = add(trash);
      let i = 0,
        j = 0;
      while (i < M.length && M[i][0] <= D[0]) i++;
      while (j < Z.length && Z[j][0] <= D[0]) j++;
      for (let k = 1; k < D.length; k++) {
        const L = [],
          T = [];
        while (i < M.length && M[i][0] <= D[k]) L.push(...M[i++][1]);
        while (j < Z.length && Z[j][0] <= D[k]) T.push(...Z[j++][1]);
        const sum = X => X.reduce((x, t) => x + t.amt, 0),
          v = days[a][D[k]] - days[a][D[k - 1]] - sum(L);
        if (v && !((T.length && T.some(t => t.amt === v)) || (T.length && sum(T) === v)))
          out.push({
            acct: a,
            from: D[k - 1],
            to: D[k],
            v,
            dup:
              L.filter(t => t.amt === -v && L.some(o => o !== t && o.amt === t.amt)).map(
                t => t.id,
              )[0] || null,
          });
      }
    }
    return out;
  }
  function restage(f) {
    f.map.ok =
      f.map.date >= 0 && f.map.label >= 0 && (f.map.amt >= 0 || f.map.deb >= 0 || f.map.cre >= 0);
    return stage(f);
  }

  const CRC = Array.from({ length: 256 }, (_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1;
    return n;
  });
  function crc32(u) {
    let c = -1;
    for (const b of u) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
    return ~c >>> 0;
  }
  // La taille annoncée peut mentir : on s'arrête dès qu'elle est dépassée, sans tout décompresser
  async function inflate(data, size) {
    if (typeof DecompressionStream === 'undefined')
      throw new Error('Ce navigateur ne sait pas ouvrir les ZIP : décompresse-le et dépose le CSV');
    const out = new Uint8Array(size),
      reader = new Blob([data])
        .stream()
        .pipeThrough(new DecompressionStream('deflate-raw'))
        .getReader();
    let n = 0;
    for (;;) {
      const { done, value } = await reader.read().catch(() => {
        throw new Error('ZIP corrompu (données)');
      });
      if (done) break;
      if (n + value.length > size) {
        reader.cancel().catch(() => {});
        throw new Error('ZIP piégé : plus gros que ce qu’il annonce');
      }
      out.set(value, n);
      n += value.length;
    }
    if (n !== size) throw new Error('ZIP corrompu (taille)');
    return out;
  }
  function zipDir(buf) {
    if (buf.byteLength < 22) throw new Error('ZIP illisible ou corrompu');
    const dv = new DataView(buf);
    let e = buf.byteLength - 22;
    const lim = Math.max(0, e - 65557);
    while (e >= lim && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < lim) throw new Error('ZIP illisible ou corrompu');
    const n = dv.getUint16(e + 10, true);
    if (n > T.ZIP_MAX_ENTRIES)
      throw new Error(`ZIP trop gros (${n} fichiers, max ${T.ZIP_MAX_ENTRIES})`);
    return { dv, n, dir: dv.getUint32(e + 16, true) };
  }
  /** Ce ZIP contient-il ce chemin ? Un .xlsx est un ZIP comme un autre. */
  function zipHas(buf, path) {
    const { dv, n, dir } = zipDir(buf);
    for (let i = 0, p = dir; i < n && p + 46 <= buf.byteLength; i++) {
      const nl = dv.getUint16(p + 28, true);
      if (nl === path.length && p + 46 + nl <= buf.byteLength)
        if (new TextDecoder().decode(new Uint8Array(buf, p + 46, nl)) === path) return true;
      p += 46 + nl + dv.getUint16(p + 30, true) + dv.getUint16(p + 32, true);
    }
    return false;
  }
  async function unzip(buf, keep = /\.(csv|tsv|txt)$/i) {
    const { dv, n, dir } = zipDir(buf),
      out = [],
      used = [];
    let p = dir,
      total = 0;
    for (let i = 0; i < n; i++) {
      if (p + 46 > buf.byteLength || dv.getUint32(p, true) !== 0x02014b50)
        throw new Error('ZIP corrompu (répertoire central)');
      const flag = dv.getUint16(p + 8, true),
        meth = dv.getUint16(p + 10, true),
        crc = dv.getUint32(p + 16, true),
        csz = dv.getUint32(p + 20, true),
        usz = dv.getUint32(p + 24, true),
        nl = dv.getUint16(p + 28, true),
        el = dv.getUint16(p + 30, true),
        cl = dv.getUint16(p + 32, true),
        lo = dv.getUint32(p + 42, true);
      if (p + 46 + nl > buf.byteLength) throw new Error('ZIP corrompu (répertoire central)');
      const name = new TextDecoder()
        .decode(new Uint8Array(buf, p + 46, nl))
        .replace(/[\u0000-\u001f]/g, '')
        .replace(HIDDEN, '');
      p += 46 + nl + el + cl;
      if (name.endsWith('/') || /(^|\/)(__MACOSX|\.)/.test(name)) continue;
      const base = name.split('/').pop();
      if (!keep.test(base)) {
        out.push({ name: base, skip: 'format non pris en charge' });
        continue;
      }
      if (flag & 1) {
        out.push({ name: base, skip: 'fichier chiffré' });
        continue;
      }
      if (meth !== 0 && meth !== 8) {
        out.push({ name: base, skip: 'compression non prise en charge' });
        continue;
      }
      if (usz > T.ZIP_MAX_ENTRY) {
        out.push({ name: base, skip: 'fichier trop gros' });
        continue;
      }
      total += usz;
      if (total > T.ZIP_MAX_TOTAL) throw new Error('ZIP trop gros une fois décompressé');
      if (
        lo + 30 > buf.byteLength ||
        dv.getUint32(lo, true) !== 0x04034b50 ||
        dv.getUint16(lo + 8, true) !== meth
      )
        throw new Error('ZIP corrompu (en-tête local)');
      const st = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true);
      if (st + csz > buf.byteLength) throw new Error('ZIP tronqué');
      // Des fichiers qui partagent les mêmes octets : la recette des bombes sans imbrication
      if (st + csz > dir || used.some(([a, b]) => lo < b && a < st + csz))
        throw new Error('ZIP piégé : fichiers superposés');
      used.push([lo, st + csz]);
      const data = new Uint8Array(buf, st, csz);
      if (meth === 0 && csz !== usz) throw new Error('ZIP corrompu (taille)');
      const raw = meth === 0 ? data.slice() : await inflate(data, usz);
      if (crc32(raw) !== crc) throw new Error('ZIP corrompu (somme de contrôle)');
      out.push({ name: base, path: name, buf: raw.buffer });
    }
    return out;
  }

  const ckey = (acct, t) => `${acct}|${t.bd}|${t.amt}|${curKey(t.cur)}|${matchLabel(t.lbl)}`;
  // Un retrait noté à la main ne porte pas le nom du distributeur
  const DAB = /\b(?:retrait|dab|gab|distributeur)\b/;
  const isBank = t => t.src === 'import' || !!t.linked;
  function effDate(t) {
    return (t.dOverride || t.ud || t.pdate || t.bd || t.legacyDate || '').slice(0, 10);
  }
  function plan(history, files, opt = {}) {
    const items = [],
      idx = { ref: new Map(), key: new Map(), leg: new Map(), man: new Map(), fz: new Map() },
      byId = new Map(),
      days = new Map();
    let seq = 0;
    // Les jours voisins d'une date, pour ne comparer que ce qui peut se ressembler
    const near = bd => {
      if (!days.has(bd)) {
        const d = pYMD(bd),
          L = [];
        for (let i = -T.FUZZY_DAYS; i <= T.FUZZY_DAYS; i++)
          L.push(ymd(new Date(d.getFullYear(), d.getMonth(), d.getDate() + i)));
        days.set(bd, L);
      }
      return days.get(bd);
    };
    const add = (m, k, t) => {
      let a = m.get(k);
      if (!a) m.set(k, (a = []));
      a.push(t);
    };
    const reg = t => {
      byId.set(t.id, t);
      if (isBank(t)) {
        if (t.ref) idx.ref.set((t.acct || '?') + '|' + t.ref, t);
        if (t.bd) {
          add(idx.key, ckey(t.acct || '?', t), t);
          add(idx.key, ckey('*', t), t);
          add(idx.fz, (t.acct || '?') + '|' + t.amt + '|' + t.bd, [seq++, t]);
        } else add(idx.leg, t.amt + '|' + matchLabel(t.lbl), t);
      } else if ((t.src === 'manuel' || t.src === 'ticket') && t.acct !== 'cash')
        // Payé en espèces : la banque n'en verra jamais rien
        add(idx.man, t.amt, t);
    };
    history.forEach(t => {
      if (!t.demo) reg(t);
    });
    const reserved = new Set(),
      byAmt = new Map();
    // Jours entre l'achat et ce que dit la ligne : sans date d'achat, la banque a pu traîner
    const liveGap = (t, l) => {
        const d = dayDiff(l.pdate || l.bd, effDate(t));
        return l.pdate ? Math.abs(d) <= 1 : d >= -1 && d <= T.LIVE_BANK_DAYS;
      },
      // Le nom deviné sur le plan n'est pas toujours celui que la banque écrit
      liveSim = (t, l) => {
        const said = (l.sug || '') + ' ' + l.lbl;
        return Math.max(sim(t.lbl, said), t.mer ? sim(t.mer, said) : 0);
      };
    function liveFor(f, l, free) {
      const L = (idx.man.get(l.amt) || []).filter(
        t => t.live && free(t) && !t.linked && liveGap(t, l),
      );
      if (!L.length) return null;
      if (!byAmt.has(f)) {
        const m = new Map();
        f.lines.forEach(x => x.status === 'ok' && add(m, x.amt, x));
        byAmt.set(f, m);
      }
      // Une autre ligne du même montant lui ressemble plus, et n'est pas déjà dans l'app
      const taken = (t, s) =>
        byAmt
          .get(f)
          .get(l.amt)
          .some(
            x =>
              x !== l &&
              liveGap(t, x) &&
              liveSim(t, x) > s &&
              !(idx.key.get(ckey(x.acct || '*', x)) || []).some(y => !y._staged),
          );
      return (
        L.map(t => {
          const s = liveSim(t, l),
            dd = Math.abs(dayDiff(l.pdate || l.bd, effDate(t)));
          return { t, s, dd, sure: s >= T.MANUAL_SIM || (!!l.pdate && !dd) };
        })
          .sort((a, b) => b.s - a.s || a.dd - b.dd)
          .find(x => !taken(x.t, x.s)) || null
      );
    }
    files.forEach((f, fi) => {
      const used = new Set(),
        passed = new Map(),
        staged = [];
      f.lines.forEach((l, li) => {
        const it = { fi, li, row: l.row };
        items.push(it);
        if (l.status !== 'ok') {
          it.status = l.status;
          it.reason = l.status === 'excluded' ? 'EXCLUDED' : 'INVALID';
          it.why = l.reason;
          it.decision = 'skip';
          return;
        }
        const free = t => t && !used.has(t.id) && !reserved.has(t.id);
        // 1. référence bancaire stable, dans le périmètre du compte
        if (l.ref) {
          const t =
            idx.ref.get((l.acct || '?') + '|' + l.ref) ||
            (!l.acct ? null : idx.ref.get('?|' + l.ref));
          if (t && free(t)) {
            used.add(t.id);
            const diff = ['amt', 'bd', 'lbl'].filter(k => t[k] != null && t[k] !== l[k]);
            if (diff.length) {
              Object.assign(it, {
                status: 'modified',
                target: t.id,
                reason: 'REF_CHANGED',
                why:
                  'Même référence bancaire, mais ' +
                  diff.map(k => ({ amt: 'montant', bd: 'date', lbl: 'libellé' })[k]).join(', ') +
                  ' différent',
                diff,
                decision: 'pending',
              });
              return;
            }
            return present(it, t, l, 'REF_EXACT', 'Même référence bancaire');
          }
        }
        // 2. empreinte exacte compte + date bancaire + montant + devise + libellé brut, un pour un
        const pools = [l, l.was && { ...l, lbl: l.was }]
          .filter(Boolean)
          .flatMap(x => (l.acct ? [ckey(l.acct, x), ckey('?', x)] : [ckey('*', x)]));
        for (const k of pools) {
          const pool = idx.key.get(k) || [];
          // Le début déjà pris n'est pas relu : des milliers de lignes identiques restent rapides
          let from = passed.get(k) || 0;
          while (from < pool.length && !free(pool[from])) from++;
          passed.set(k, from);
          let c;
          for (let i = from; i < pool.length && !c; i++) {
            const t = pool[i];
            if (
              free(t) &&
              !(t.ref && l.ref && t.ref !== l.ref) &&
              (!l.acct || !t.acct || t.acct === l.acct)
            )
              c = t;
          }
          if (c) {
            used.add(c.id);
            return present(
              it,
              c,
              l,
              c._staged ? 'KEY_EXACT_BATCH' : 'KEY_EXACT',
              c._staged
                ? "Identique à une ligne d'un autre fichier de ce lot"
                : 'Même compte, date bancaire, montant et libellé',
            );
          }
        }
        // 3. ancien import sans date bancaire : même libellé brut, montant et date
        const lg = (idx.leg.get(l.amt + '|' + matchLabel(l.lbl)) || []).find(
          t => free(t) && (t.legacyDate === (l.pdate || l.bd) || t.legacyDate === l.bd),
        );
        if (lg) {
          used.add(lg.id);
          return present(
            it,
            lg,
            l,
            'LEGACY_EXACT',
            'Ancien import : même libellé, montant et date',
          );
        }
        // 4. paiement reçu en direct : montant et jour d'achat sûrs, seul le nom peut changer
        const lv = liveFor(f, l, free);
        if (lv) {
          reserved.add(lv.t.id);
          Object.assign(it, {
            status: 'manual',
            target: lv.t.id,
            cands: [lv.t.id],
            reason: lv.sure ? 'MANUAL_STRONG' : 'MANUAL_WEAK',
            why: `Reçu en direct chez « ${lv.t.mer || lv.t.lbl} » : même montant, ${lv.dd ? `${lv.dd} j d'écart` : 'même jour'}`,
            decision: lv.sure ? 'link' : 'pending',
          });
          return;
        }
        // 5. saisie manuelle : même montant signé, date proche, commerçant ressemblant
        const ld = l.pdate || l.bd,
          mc = (idx.man.get(l.amt) || [])
            .filter(t => free(t) && !t.linked && Math.abs(dayDiff(effDate(t), ld)) <= T.MANUAL_DAYS)
            .map(t => ({
              t,
              s:
                t.cat === 'retrait' && DAB.test(normSearch(l.lbl))
                  ? 1
                  : sim(t.mer || t.lbl, (l.sug || '') + ' ' + l.lbl),
              dd: Math.abs(dayDiff(effDate(t), ld)),
            }))
            .filter(x => x.s >= T.MANUAL_SIM);
        if (mc.length === 1) {
          const x = mc[0],
            auto = x.s >= T.MANUAL_AUTO_SIM && x.dd <= T.MANUAL_AUTO_DAYS;
          reserved.add(x.t.id);
          Object.assign(it, {
            status: 'manual',
            target: x.t.id,
            cands: [x.t.id],
            reason: auto ? 'MANUAL_STRONG' : 'MANUAL_WEAK',
            why: `Ta saisie « ${x.t.mer || x.t.lbl} » : même montant, ${x.dd} j d'écart, commerçant ${Math.round(x.s * 100)} % ressemblant`,
            decision: auto ? 'link' : 'pending',
          });
          return;
        }
        if (mc.length > 1) {
          Object.assign(it, {
            status: 'ambiguous',
            cands: mc.map(x => x.t.id),
            reason: 'MANUAL_MULTI',
            why: `${mc.length} saisies manuelles possibles`,
            decision: 'pending',
          });
          return;
        }
        // 6. libellé différent mais proche, même compte et montant : jamais fusionné sans toi
        const fz = near(l.bd)
          .flatMap(d =>
            (idx.fz.get((l.acct || '?') + '|' + l.amt + '|' + d) || []).slice(0, T.FUZZY_MAX),
          )
          .sort((a, b) => a[0] - b[0])
          .map(x => x[1])
          .filter(
            t =>
              free(t) &&
              !t._staged &&
              curKey(t.cur) === curKey(l.cur) &&
              sim(t.lbl, l.lbl) >= T.FUZZY_SIM,
          );
        if (fz.length) {
          Object.assign(it, {
            status: 'ambiguous',
            cands: fz.map(t => t.id),
            reason: 'FUZZY_LABEL',
            why:
              fz.length > 1
                ? `${fz.length} opérations proches déjà présentes`
                : "Libellé un peu différent d'une opération déjà présente (même montant, date proche)",
            decision: 'pending',
          });
          return;
        }
        Object.assign(it, {
          status: 'new',
          reason: 'NO_MATCH',
          why: 'Aucune opération correspondante',
          decision: 'add',
        });
        staged.push([it, l]);
      });
      // Les nouvelles lignes de ce fichier deviennent comparables pour les fichiers suivants du lot
      staged.forEach(([it, l]) => {
        const t = { ...l, id: `S${fi}_${it.li}`, src: 'import', _staged: true };
        it.stageId = t.id;
        reg(t);
      });
    });
    function present(it, t, l, code, why) {
      const fields = ['acct', 'ref', 'vd', 'sug', 'bc', 'cur', 'pdate', 'time'].filter(
        k => l[k] && !t[k],
      );
      if (!t.bd && l.bd) fields.push('bd');
      Object.assign(it, {
        status: fields.length && !t._staged ? 'enrich' : 'present',
        target: t.id,
        reason: code,
        why,
        fields,
        decision: 'attach',
      });
    }
    return {
      items,
      files,
      token: hash(files.map(f => f.fp).join('+') + '|' + history.length),
      created: opt.now || Date.now(),
    };
  }

  const STAT = [
    'new',
    'present',
    'enrich',
    'manual',
    'ambiguous',
    'modified',
    'invalid',
    'excluded',
  ];
  function summarize(p) {
    const s = { total: 0, in: 0, out: 0, netNew: 0 };
    STAT.forEach(k => (s[k] = { n: 0, in: 0, out: 0 }));
    p.items.forEach(it => {
      s.total++;
      const l = p.files[it.fi].lines[it.li];
      const b = s[it.status];
      b.n++;
      if (l.amt > 0) b.in += l.amt;
      else if (l.amt < 0) b.out -= l.amt;
      if (it.status === 'new' && it.decision === 'add') s.netNew += l.amt;
    });
    s.check = STAT.reduce((a, k) => a + s[k].n, 0) === s.total;
    s.files = p.files.map((f, fi) => {
      const ok = f.lines.filter(l => l.status === 'ok'),
        ds = ok.map(l => l.bd).sort();
      const accts = [...new Set(ok.map(l => l.acct || '?'))];
      return {
        name: f.name,
        rows: f.lines.length,
        from: ds[0] || null,
        to: ds[ds.length - 1] || null,
        accts,
        profile: f.map.profile,
        enc: f.enc,
      };
    });
    return s;
  }

  function uid() {
    return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }
  const BANKF = [
    'amt',
    'bd',
    'vd',
    'pdate',
    'time',
    'lbl',
    'sug',
    'bc',
    'bp',
    'ref',
    'cur',
    'acct',
  ];
  // Applique un plan validé : copie sur écriture, rien n'est modifié si une erreur survient
  function commit(history, p, opt = {}) {
    const imports = opt.imports || [];
    if (imports.some(m => m.token === p.token && m.status !== 'annulé'))
      return { noop: true, history };
    const now = opt.now || Date.now(),
      imp = opt.id || 'i' + now.toString(36) + Math.random().toString(36).slice(2, 6),
      H = history.slice(),
      pos = new Map(H.map((t, i) => [t.id, i])),
      cow = new Set();
    // Un gros relevé entre en quelques millisecondes : le hasard seul finit par se répéter.
    const freeId = () => {
      let id = (opt.newId || uid)();
      while (pos.has(id)) id = uid();
      return id;
    };
    const mod = id => {
      const i = pos.get(id);
      if (i == null) return null;
      if (!cow.has(id)) {
        H[i] = JSON.parse(JSON.stringify(H[i]));
        cow.add(id);
      }
      return H[i];
    };
    const prov = (f, l) => ({ imp, f: f.name, row: l.row, fp: f.fp });
    const stageMap = new Map(),
      held = [],
      c = {
        added: 0,
        attached: 0,
        enriched: 0,
        linked: 0,
        updated: 0,
        held: 0,
        ignored: 0,
        skipped: 0,
      };
    const create = (f, l) => {
      const t = {
        id: freeId(),
        src: 'import',
        created: now,
        createdBy: imp,
        prov: [prov(f, l)],
      };
      BANKF.forEach(k => {
        if (l[k] != null) t[k] = l[k];
      });
      if (l.acctName) t.acctName = l.acctName;
      if (l.com) t.note = l.com.slice(0, 500);
      H.push(t);
      pos.set(t.id, H.length - 1);
      cow.add(t.id);
      return t;
    };
    const attach = (f, l, id, fields) => {
      const t = mod(stageMap.get(id) || id);
      if (!t) return false;
      if (!t.prov) t.prov = [];
      if (!t.prov.some(x => x.imp === imp && x.row === l.row && x.fp === f.fp))
        t.prov.push(prov(f, l));
      if (fields?.length) {
        t.enr = t.enr || {};
        t.enr[imp] = fields.slice();
        fields.forEach(k => {
          t[k] = l[k];
        });
        c.enriched++;
      } else c.attached++;
      return true;
    };
    for (const it of p.items) {
      const f = p.files[it.fi],
        l = f.lines[it.li];
      if (it.status === 'invalid' || it.status === 'excluded') {
        c.skipped++;
        continue;
      }
      const d = it.decision || 'pending';
      if (d === 'pending') {
        held.push({
          imp,
          at: now,
          status: it.status,
          reason: it.reason,
          why: it.why,
          cands: it.cands || (it.target ? [it.target] : []),
          line: { ...l, cells: undefined },
          file: f.name,
          fp: f.fp,
          diff: it.diff,
        });
        c.held++;
        continue;
      }
      if (d === 'ignore') {
        c.ignored++;
        continue;
      }
      if (d === 'add' || d === 'separate') {
        const t = create(f, l);
        if (it.stageId) stageMap.set(it.stageId, t.id);
        c.added++;
        continue;
      }
      if (d === 'attach') {
        if (!attach(f, l, it.target, it.status === 'enrich' ? it.fields : null)) {
          const t = create(f, l);
          c.added++;
        }
        continue;
      }
      if (d.startsWith('same:')) {
        const tid = d.slice(5),
          t0 = H[pos.get(stageMap.get(tid) || tid)];
        const fields = t0
          ? ['acct', 'ref', 'vd', 'sug', 'bc', 'cur', 'pdate', 'time', 'bd'].filter(
              k => l[k] && !t0[k],
            )
          : [];
        if (t0 && (t0.src === 'manuel' || t0.src === 'ticket') && !t0.linked) link(f, l, t0.id);
        else attach(f, l, tid, fields);
        continue;
      }
      if (d === 'link') {
        link(f, l, it.target);
        continue;
      }
      if (d === 'update') {
        const t = mod(it.target);
        t.bankHist = t.bankHist || [];
        const prev = { imp, at: now };
        BANKF.forEach(k => (prev[k] = t[k]));
        t.bankHist.push(prev);
        BANKF.forEach(k => {
          if (l[k] != null) t[k] = l[k];
        });
        t.prov = (t.prov || []).concat(prov(f, l));
        c.updated++;
        continue;
      }
      if (d === 'keep') {
        attach(f, l, it.target, null);
        continue;
      }
    }
    function link(f, l, id) {
      const t = mod(id);
      t.pre = t.pre || {};
      const snap = {};
      BANKF.concat(['linked', 'mer']).forEach(k => (snap[k] = t[k] === undefined ? null : t[k]));
      t.pre[imp] = snap;
      if (!t.mer) t.mer = t.lbl;
      BANKF.forEach(k => {
        if (k !== 'amt' && l[k] != null) t[k] = l[k];
      });
      t.linked = true;
      t.prov = (t.prov || []).concat(prov(f, l));
      c.linked++;
    }
    const s = summarize(p);
    const record = {
      id: imp,
      token: p.token,
      at: now,
      status: 'ok',
      files: s.files.map((x, i) => ({ ...x, fp: p.files[i].fp })),
      counts: c,
      plan: STAT.reduce((o, k) => ((o[k] = s[k].n), o), {}),
      total: s.total,
    };
    return { history: H, record, held };
  }

  function undoPreview(history, imp, rec) {
    const r = { remove: [], keep: [], restore: [], conflicts: [] };
    history.forEach(t => {
      if (!(t.prov || []).some(p => p.imp === imp)) return;
      const rest = t.prov.filter(p => p.imp !== imp);
      if (t.pre?.[imp]) {
        r.restore.push(t.id);
        return;
      }
      if (t.src !== 'import' || rest.length) {
        r.keep.push(t.id);
        return;
      }
      if (t.edited && rec && t.edited > rec.at) r.conflicts.push(t.id);
      else r.remove.push(t.id);
    });
    return r;
  }
  function undo(history, imp, rec, opt = {}) {
    const pv = undoPreview(history, imp, rec),
      rm = new Set(pv.remove.concat(opt.removeEdited ? pv.conflicts : [])),
      trash = [];
    const H = [];
    history.forEach(t0 => {
      if (!(t0.prov || []).some(p => p.imp === imp)) {
        H.push(t0);
        return;
      }
      if (rm.has(t0.id)) {
        trash.push({ ...t0, trashedAt: opt.now || Date.now(), trashedBy: imp });
        return;
      }
      const t = JSON.parse(JSON.stringify(t0));
      t.prov = t.prov.filter(p => p.imp !== imp);
      if (t.pre?.[imp]) {
        const s = t.pre[imp];
        Object.keys(s).forEach(k => {
          if (s[k] === null) delete t[k];
          else t[k] = s[k];
        });
        delete t.pre[imp];
        if (!Object.keys(t.pre).length) delete t.pre;
      }
      if (t.enr?.[imp]) {
        t.enr[imp].forEach(k => delete t[k]);
        delete t.enr[imp];
        if (!Object.keys(t.enr).length) delete t.enr;
      }
      if (t.createdBy === imp && t.prov.length) t.createdBy = t.prov[0].imp;
      if (t.src === 'import' && !t.prov.length) t.orphan = true;
      H.push(t);
    });
    return { history: H, trash, preview: pv };
  }

  // Migration v1 -> v2 (aucune fausse référence ni fausse provenance)
  function migrate(S, TX) {
    if (S && S.v >= 2) return { S, TX, changed: false };
    const S2 = { ...(S || {}), v: 2, accounts: [], profiles: {}, trash: [], held: [], subs: {} };
    const names = Object.fromEntries((S?.imports || []).map(m => [m.id, m.name]));
    S2.imports = (S?.imports || []).map(m => ({
      id: m.id,
      at: m.at,
      status: 'ok',
      legacy: true,
      files: [{ name: m.name }],
      counts: { added: m.n },
    }));
    const T2 = (TX || []).map(t => {
      const n = {
        id: t.id,
        amt: t.amt,
        cat: t.cat,
        csrc: t.src,
        conf: t.conf,
        why: t.why || '',
        sugCat: t.sug || null,
        ai: t.ai,
        splits: t.splits,
        part: t.part,
        exc: t.exc,
        note: t.note,
      };
      if (t.imp) {
        n.src = 'import';
        n.lbl = t.lbl;
        n.prov = [{ imp: t.imp, f: names[t.imp] || null, row: null, legacy: true }];
        n.createdBy = t.imp;
        if (t.mer) n.sug = t.mer;
        if (t.bc) n.bc = t.bc;
        if (t.bd) {
          n.bd = t.bd;
          const d = String(t.d).slice(0, 10);
          if (d !== t.bd) n.pdate = d;
        } else n.legacyDate = String(t.d).slice(0, 10);
        if (!t.noTime) n.time = String(t.d).slice(11, 16);
      } else {
        n.src = 'manuel';
        n.lbl = t.lbl;
        n.ud = t.d;
        if (t.bank) {
          n.linked = true;
          n.mer = t.lbl;
          n.lbl = t.raw || t.lbl;
          if (t.bd) n.bd = t.bd;
        }
      }
      n.userCat = t.src === 'corrigé' || t.src === 'manuel';
      Object.keys(n).forEach(k => n[k] === undefined && delete n[k]);
      return n;
    });
    delete S2.aiCount;
    return { S: S2, TX: T2, changed: true };
  }

  function derive(t) {
    t.d =
      t.dOverride ||
      t.ud ||
      (t.pdate || t.bd || t.legacyDate || '1970-01-01') + 'T' + (t.time || '12:00');
    t.noTime = !t.dOverride && !t.ud && !t.time;
    return t;
  }

  // Recherche : « 6 € » = 6 €, « 12 déc. », « décembre », « samedi », « hier » cherchent par
  // date (ou dans le libellé si le mot y est)
  const MOIS = {
    janv: 1,
    janvier: 1,
    fev: 2,
    fevr: 2,
    fevrier: 2,
    mars: 3,
    avr: 4,
    avril: 4,
    mai: 5,
    juin: 6,
    juil: 7,
    juillet: 7,
    aout: 8,
    sept: 9,
    septembre: 9,
    oct: 10,
    octobre: 10,
    nov: 11,
    novembre: 11,
    dec: 12,
    decembre: 12,
  };
  const JOURS = { dimanche: 0, lundi: 1, mardi: 2, mercredi: 3, jeudi: 4, vendredi: 5, samedi: 6 };
  function searchFn(q, now) {
    let raw = normSearch(q);
    if (!raw) return null;
    const N = now || new Date(),
      dm = d => d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear();
    raw = raw
      .replace(/(\d)\s*(€|eur|euros)(?=\s|$)/g, '$1€')
      .replace(/(^|\s)(€|eur|euros)(?=\s|$)/g, ' ')
      .replace(/\b(\d{1,2})(?:er)?\s+([a-z]+)\.?(?=\s|$)/g, (m, d, mo) =>
        MOIS[mo] ? d + '/' + MOIS[mo] : m,
      )
      .replace(/(^|\s)aujourd ?'?hui(?=\s|$)/g, '$1' + dm(N))
      .replace(
        /(^|\s)avant[- ]hier(?=\s|$)/g,
        (m, a) => a + dm(new Date(N.getFullYear(), N.getMonth(), N.getDate() - 2)),
      )
      .replace(
        /(^|\s)hier(?=\s|$)/g,
        (m, a) => a + dm(new Date(N.getFullYear(), N.getMonth(), N.getDate() - 1)),
      )
      .replace(/([<>]=?)\s+(\d)/g, '$1$2')
      .replace(/\s+/g, ' ')
      .trim();
    if (!raw) return null;
    const terms = raw.split(' ');
    const tests = terms.map(w => {
      const eur = /\d€$/.test(w);
      if (eur) w = w.slice(0, -1);
      let m = w.match(/^([<>]=?)(\d+(?:[.,]\d{1,2})?)$/);
      if (m) {
        const v = Math.round(parseFloat(m[2].replace(',', '.')) * 100),
          op = m[1];
        return t => {
          const a = Math.abs(t.amt);
          return op === '>' ? a > v : op === '>=' ? a >= v : op === '<' ? a < v : a <= v;
        };
      }
      m = w.match(/^(\d+(?:[.,]\d{1,2})?)-(\d+(?:[.,]\d{1,2})?)$/);
      if (m) {
        const a = Math.round(parseFloat(m[1].replace(',', '.')) * 100),
          b = Math.round(parseFloat(m[2].replace(',', '.')) * 100);
        return t => Math.abs(t.amt) >= a && Math.abs(t.amt) <= b;
      }
      m = w.match(/^-?(\d+)(?:[.,](\d{1,2}))?$/);
      if (m && (m[2] || !/^\d{4}$/.test(w))) {
        const v = Math.round(parseFloat(m[1] + '.' + (m[2] || '0')) * 100);
        const txt = w;
        return (t, h) => Math.abs(t.amt) === v || (!m[2] && !eur && h.includes(txt));
      }
      m = w.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);
      if (m) {
        const dd = p2(+m[1]),
          mm = p2(+m[2]);
        return t =>
          t.d.slice(5, 10) === `${mm}-${dd}` &&
          (!m[3] || t.d.slice(2, 4) === String(m[3]).slice(-2));
      }
      {
        const mo = MOIS[w.replace(/\.$/, '')];
        if (mo) return (t, h) => +t.d.slice(5, 7) === mo || h.includes(w);
      }
      if (w in JOURS) {
        const j = JOURS[w];
        return (t, h) => pYMD(t.d.slice(0, 10)).getDay() === j || h.includes(w);
      }
      return (t, h) => h.includes(w);
    });
    return (t, hay) => tests.every(f => f(t, hay));
  }

  // Export CSV protégé contre l'injection de formules
  // Sauvegarde venue d'un fichier : seul ce qui a la forme attendue entre dans l'app. Les textes
  // libres restent tels quels (l'affichage les échappe) ; partout ailleurs, aucun caractère qui
  // pourrait sortir d'un attribut HTML
  const TEXTS = new Set(
    'lbl sug mer note com hint n name why what q bc bp ref city place country sugWhy ask L tip url f warn'.split(
      ' ',
    ),
  );
  const LISTS =
      'rules goals imports held trash accounts manualSubs plans trips ucats ugroups defis quiz asks nights liveTodo jobs shifts dus fois paris qh'.split(
        ' ',
      ),
    MAPS =
      'mem bud subs profiles aiModels models alts audOk autoBud budLock daybal qk cash memP memN notNight same sameP sameSeen aiSpend vIP vIPn vM vMn vIC vICn revOff recat aud sim pals qday lieux'.split(
        ' ',
      );
  const DAYS = ['bd', 'ud', 'pdate', 'vd', 'dOverride', 'legacyDate'];
  function checkBackup(o, def) {
    const bad = why => {
      throw new Error(why);
    };
    const plainObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
    if (!plainObj(o) || o.app !== 'budget-perso' || !plainObj(o.S) || !Array.isArray(o.TX))
      bad("Ce n'est pas une sauvegarde de Budget perso");
    if (o.TX.length > T.ROWS_MAX * 5) bad("Sauvegarde refusée : trop d'opérations");
    const strip = s => s.replace(/[<>"`\u0000-\u001f]/g, '');
    const copy = (x, key, depth) => {
      if (depth > 12) bad('Sauvegarde abîmée');
      if (typeof x === 'string') return TEXTS.has(key) ? x.slice(0, T.CELL_MAX) : strip(x);
      if (Array.isArray(x)) return x.map(v => copy(v, key, depth + 1));
      if (!plainObj(x)) return x;
      const out = {};
      for (const k of Object.keys(x)) {
        if (['__proto__', 'constructor', 'prototype'].includes(k)) continue;
        out[k.replace(/[<>"`]/g, '')] = copy(x[k], k, depth + 1);
      }
      return out;
    };
    const S = copy(o.S, '', 0),
      TX = copy(o.TX, '', 0);
    const right = (x, k) =>
      LISTS.includes(k)
        ? Array.isArray(x) && x.every(plainObj)
        : MAPS.includes(k)
          ? plainObj(x)
          : !(k in def) || k === 'coutMaison' || (typeof x === typeof def[k] && x !== null);
    for (const k in S) if (!right(S[k], k)) delete S[k];
    if (S.asks)
      S.asks = S.asks.filter(
        x =>
          typeof x.id === 'string' &&
          Array.isArray(x.L) &&
          x.L.length &&
          x.L.every(
            o =>
              plainObj(o) &&
              typeof o.q === 'string' &&
              Array.isArray(o.C) &&
              o.C.every(c => plainObj(c) && Array.isArray(c.l)) &&
              (!o.r || (plainObj(o.r) && typeof o.r.titre === 'string')),
          ),
      );
    if (S.lieux) {
      const spot = o =>
        plainObj(o) &&
        ['n', 'a', 'c'].every(k => typeof o[k] === 'string') &&
        Math.abs(o.la) <= 90 &&
        Math.abs(o.lo) <= 180;
      for (const [k, r] of Object.entries(S.lieux))
        if (!(plainObj(r) && Array.isArray(r.L) && r.L.every(spot) && (!r.o || spot(r.o))))
          delete S.lieux[k];
    }
    for (const k of ['liveSeen', 'vq', 'vqc'])
      if (S[k] && !(Array.isArray(S[k]) && S[k].every(x => typeof x === 'string'))) delete S[k];
    if (S.vIP) {
      const L = Array.isArray(S.vIP.L) ? S.vIP.L : [];
      S.vIP.L = L.filter(x => plainObj(x) && ['k', 't'].every(c => typeof x[c] === 'string'));
    }
    if (S.vM) {
      const L = Array.isArray(S.vM.L) ? S.vM.L : [];
      S.vM.L = L.filter(x => plainObj(x) && ['k', 't'].every(c => typeof x[c] === 'string'));
      if (!Number.isFinite(S.vM.at)) delete S.vM;
    }
    if (S.vIC) {
      const str = (x, L) =>
          plainObj(x) && Number.isFinite(x.at) && L.every(k => typeof x[k] === 'string'),
        only = (k, f) => (S.vIC[k] = Array.isArray(S.vIC[k]) ? S.vIC[k].filter(f) : []);
      only(
        'sms',
        x =>
          str(x, ['k']) &&
          Array.isArray(x.L) &&
          x.L.every(l => Array.isArray(l) && typeof l[1] === 'string'),
      );
      only('unes', x => str(x, ['k', 't', 's']));
      only('avis', x => str(x, ['k', 'q', 't']) && Number.isInteger(x.n) && x.n > 0 && x.n < 6);
      only('app', x => str(x, ['k', 't']));
    }
    const num = (x, L) => L.every(k => Number.isFinite(x[k])),
      ymdOk = x => /^\d{4}-\d\d-\d\d$/.test(x);
    if (S.paris)
      S.paris = S.paris.filter(
        b =>
          num(b, ['at', 'v']) &&
          typeof b.g === 'string' &&
          ymdOk(b.from) &&
          ymdOk(b.to) &&
          (!b.done || (plainObj(b.done) && num(b.done, ['real', 'p']))),
      );
    if (S.qh) S.qh = S.qh.filter(h => num(h, ['at', 'a', 'r']) && typeof h.k === 'string');
    if (S.qday && !(ymdOk(S.qday.d) && num(S.qday, ['p', 'n']))) delete S.qday;
    if (S.nights)
      S.nights = S.nights.filter(
        n =>
          ['at', 'end', 'amt'].every(k => Number.isSafeInteger(n[k])) &&
          (n.done == null || Number.isSafeInteger(n.done)),
      );
    const int = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi,
      day = x => /^\d{4}-\d\d-\d\d$/.test(x);
    const cents = x => Number.isSafeInteger(x) && Math.abs(x) < 1e12;
    S.accounts?.forEach(a => {
      if (a.bal && !(plainObj(a.bal) && cents(a.bal.amt) && day(a.bal.at))) delete a.bal;
    });
    if (S.manualSubs)
      S.manualSubs = S.manualSubs.filter(
        m => typeof m.id === 'string' && cents(m.amt) && day(m.next),
      );
    if (S.fois)
      S.fois = S.fois.filter(
        p =>
          typeof p.id === 'string' &&
          typeof p.name === 'string' &&
          int(p.n, 2, 60) &&
          int(p.amt, 1, 1e8) &&
          day(p.d) &&
          ['k', 'tx', 'cat'].every(k => p[k] == null || typeof p[k] === 'string'),
      );
    if (S.jobs)
      S.jobs = S.jobs.filter(
        j =>
          typeof j.id === 'string' &&
          typeof j.n === 'string' &&
          int(j.r, 1, 1e5) &&
          int(j.pd, 1, 31) &&
          ['cut', 'sun', 'hol', 'nt'].every(k => j[k] == null || int(j[k], 0, 200)),
      );
    if (S.shifts)
      S.shifts = S.shifts.filter(
        s =>
          typeof s.id === 'string' &&
          day(s.d) &&
          int(s.a, 0, 1800) &&
          int(s.b, s.a + 1, 1800) &&
          (s.p == null || int(s.p, 0, 1440)) &&
          (s.r == null || int(s.r, 1, 1e5)),
      );
    if (S.dus)
      S.dus = S.dus.filter(
        d =>
          typeof d.id === 'string' &&
          typeof d.who === 'string' &&
          d.who.trim() &&
          Number.isSafeInteger(d.v) &&
          d.v &&
          day(d.at) &&
          (d.by == null || (plainObj(d.by) && Object.values(d.by).every(Number.isSafeInteger))),
      );
    for (const k of ['pren', 'dueTon']) if (S[k] != null && typeof S[k] !== 'string') delete S[k];
    if (S.liveTodo)
      S.liveTodo = S.liveTodo.filter(a => typeof a.id === 'string' && Number.isFinite(a.at));
    if (S.defis)
      S.defis = S.defis.filter(
        d => Number.isInteger(d.n) && d.n > 0 && d.n < 400 && /^\d{4}-\d\d-\d\d$/.test(d.a),
      );
    const ids = new Set();
    for (const t of TX) {
      if (
        !plainObj(t) ||
        typeof t.id !== 'string' ||
        !t.id ||
        ids.has(t.id) ||
        !Number.isSafeInteger(t.amt) ||
        Math.abs(t.amt) > T.AMOUNT_MAX ||
        typeof t.cat !== 'string' ||
        !DAYS.concat('d').every(k => t[k] == null || /^\d{4}-\d\d-\d\d/.test(t[k]))
      )
        bad('Sauvegarde abîmée : une opération est illisible');
      const g = t.geo;
      if (
        g &&
        !(
          plainObj(g) &&
          ['lat', 'lon', 'r'].every(k => Number.isFinite(g[k])) &&
          (g.near == null || (Array.isArray(g.near) && g.near.every(plainObj)))
        )
      )
        delete t.geo;
      ids.add(t.id);
    }
    return { S, TX, exportedAt: strip(String(o.exportedAt || '')) };
  }
  function csvCell(x) {
    let s = x == null ? '' : String(x);
    if (/^[=+\-@＝＋－＠\t\r]/.test(s) && !/^-?\d+([.,]\d+)?$/.test(s)) s = "'" + s;
    return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  // Modèles Claude : ids "claude-<famille>-<majeur>[-<mineur>]" ; aucun nom figé côté logique
  function parseModel(id) {
    const m = String(id || '').match(/^claude-([a-z]+)-(\d+)(?:-(\d+))?$/);
    return m ? { id, f: m[1], M: +m[2], m: m[3] == null ? 0 : +m[3] } : null;
  }
  function cmpModel(a, b) {
    const x = parseModel(a),
      y = parseModel(b);
    if (!x || !y) return String(a).localeCompare(String(b));
    return x.f !== y.f ? x.f.localeCompare(y.f) : y.M - x.M || y.m - x.m;
  }
  function newestByFamily(ids) {
    const best = {};
    ids.forEach(id => {
      const p = parseModel(id);
      if (p && (!best[p.f] || cmpModel(id, best[p.f]) < 0)) best[p.f] = id;
    });
    return best;
  }
  function modelNext(id) {
    const p = parseModel(id);
    if (!p) return [];
    return [
      `claude-${p.f}-${p.M}-${p.m + 1}`,
      `claude-${p.f}-${p.M + 1}`,
      `claude-${p.f}-${p.M + 1}-1`,
    ];
  }

  // Abonnements : détection de paiements récurrents, par commerçant.
  // items [{i,d:'YYYY-MM-DD',a:euros>0,lbl}] ; o {F,abo,amb,hz}. Renvoie des segments, jamais de
  // fusion floue entre commerçants.
  const ONEOFF =
    /carte cadeau|gift ?card|\bcadeau\b|\brecharge|top ?up|achat integre|in app purchase|\bpreco/;
  const ANNUAL = /annuel|annual|yearly|\b1 ?an\b|12 ?mois|\/ ?an\b|per year|abonnement an/;
  function recur(items, o) {
    const F = o.F,
      near = (x, y) => Math.abs(x - y) <= Math.max(0.05, y * 0.03),
      byD = (a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
    const it = items.filter(x => !ONEOFF.test(normSearch(x.lbl || ''))).sort(byD);
    const test = l => {
      if (l.length < 2) return null;
      const iv = [];
      for (let i = 1; i < l.length; i++) iv.push(dayDiff(l[i].d, l[i - 1].d));
      const srt = [...iv].sort((a, b) => a - b),
        md = srt[srt.length >> 1],
        f = F.find(x => md >= x[0] && md <= x[1]);
      if (!f) return null;
      const st = f[4] || 30.4;
      let good = 0,
        bad = 0;
      iv.forEach(v => {
        if (v >= f[0] && v <= f[1]) good++;
        else {
          const k = Math.round(v / st);
          if (!(k >= 2 && k <= 3 && Math.abs(v - k * st) <= Math.max(5, ((f[1] - f[0]) * k) / 2)))
            bad++;
        }
      });
      if (!good || bad > Math.floor(iv.length * 0.25)) return null;
      const lv = [[l[0]]];
      for (let i = 1; i < l.length; i++) {
        if (near(l[i].a, l[i - 1].a)) lv[lv.length - 1].push(l[i]);
        else lv.push([l[i]]);
      }
      return { f, lv, good };
    };
    const amtOk = (r, l) => {
      const am = l.map(x => x.a),
        mx = Math.max(...am),
        mn = Math.min(...am);
      if ((mx - mn) / mx <= 0.12) return true;
      const lv = r.lv,
        n = lv.length;
      if (n > 3) return false;
      for (let i = 1; i < n - 1; i++) if (lv[i].length < 2) return false;
      return (
        lv[0].length >= 2 ||
        n === 1 ||
        (lv[n - 1].length >= 2 && n === 2 && lv[0].length >= 1 && l.length >= 3)
      );
    };
    const mk = (l, r, kind) => {
      const lv = r.lv,
        n = lv.length;
      const ch =
        n > 1 && !near(lv[n - 1][0].a, lv[n - 2][0].a)
          ? { from: lv[n - 2][lv[n - 2].length - 1].a, to: lv[n - 1][0].a, d: lv[n - 1][0].d }
          : null;
      return {
        idx: l.map(x => x.i),
        f: r.f,
        first: l[0].a,
        amt: l[l.length - 1].a,
        n: l.length,
        change: ch,
        exact: n === 1,
        kind: kind || 'rec',
        last: l[l.length - 1].d,
      };
    };
    const segs = [];
    const w = test(it);
    if (w && amtOk(w, it)) segs.push(mk(it, w));
    else {
      const cl = [];
      [...it]
        .sort((a, b) => a.a - b.a)
        .forEach(x => {
          const c = cl.find(c => near(c.a, x.a));
          c ? c.l.push(x) : cl.push({ a: x.a, l: [x] });
        });
      let cs = cl.map(c => {
        c.l.sort(byD);
        return { l: c.l, r: test(c.l) };
      });
      // Changement de formule : un montant s'arrête et un autre prend le relais au même rythme
      cs.sort((a, b) => byD(a.l[0], b.l[0]));
      for (let i = 0; i < cs.length; i++)
        for (let j = 0; j < cs.length; j++) {
          const A = cs[i],
            B = cs[j];
          if (i === j || !A || !B || !A.r) continue;
          const aL = A.l[A.l.length - 1],
            gap = dayDiff(B.l[0].d, aL.d);
          if (
            gap >= A.r.f[0] &&
            gap <= A.r.f[1] &&
            (!B.r || B.r.f[2] === A.r.f[2]) &&
            (o.abo || B.l.length >= 2)
          ) {
            const l = A.l.concat(B.l),
              r = test(l);
            if (r && r.f[2] === A.r.f[2]) {
              cs[i] = { l, r };
              cs[j] = null;
              j = -1;
            }
          }
        }
      cs.filter(c => c && c.r).forEach(c => segs.push(mk(c.l, c.r)));
    }
    const used = new Set(segs.flatMap(s => s.idx)),
      rest = it.filter(x => !used.has(x.i));
    if (o.hz) {
      const an = F.find(x => x[2] === 'annuel'),
        mo = F.find(x => x[2] === 'mensuel');
      rest.forEach(x => {
        const age = dayDiff(o.hz, x.d),
          one = { f: null, lv: [[x]] };
        if (ANNUAL.test(normSearch(x.lbl || ''))) {
          if (age <= 380) segs.push(mk([x], { ...one, f: an }, 'single'));
        } else if (o.amb || !o.abo) return;
        else if (!segs.length && x === it[it.length - 1] && age <= 40)
          segs.push(mk([x], { ...one, f: mo }, 'new'));
        else if (!segs.length && rest.length === 1 && x.a >= 20 && age > 45 && age <= 380)
          segs.push(mk([x], { ...one, f: an }, 'single'));
      });
    }
    return segs.sort((a, b) => a.last.localeCompare(b.last));
  }

  // Fusion à trois : base = dernière version commune (null si inconnue), a = cet appareil, b =
  // l'autre.
  // Changé d'un seul côté : ce côté gagne. Changé des deux : le plus récent. Une modification
  // l'emporte sur une suppression.
  function mergeState(base, a, b) {
    const J = x => (x === undefined ? '' : JSON.stringify(x)),
      st = t => (t ? Math.max(t.edited || 0, t.created || 0) : 0),
      obj = x => x && typeof x === 'object' && !Array.isArray(x),
      key = x => (obj(x) && x.id != null ? '#' + x.id : J(x));
    const aNew = (a.S.updatedAt || 0) >= (b.S.updatedAt || 0),
      idx = L => new Map((L || []).map(t => [t.id, t]));
    const tr = new Map();
    [a, b].forEach(s =>
      (s.S.trash || []).forEach(t => tr.set(t.id, Math.max(tr.get(t.id) || 0, t.trashedAt || 0))),
    );
    const B = base ? idx(base.TX) : null,
      A = idx(a.TX),
      Z = idx(b.TX),
      out = [],
      onlyA = [],
      onlyB = [];
    for (const id of new Set([...A.keys(), ...Z.keys()])) {
      const x = A.get(id),
        y = Z.get(id),
        o = B?.get(id);
      let r;
      if (x && y)
        r =
          J(x) === J(y)
            ? x
            : o && J(x) === J(o)
              ? y
              : o && J(y) === J(o)
                ? x
                : st(y) > st(x) || (st(y) === st(x) && y.userCat && !x.userCat)
                  ? y
                  : x;
      else {
        const z = x || y;
        if (o) {
          if (J(z) === J(o)) continue;
        } else if ((tr.get(id) || 0) > st(z)) continue;
        r = z;
        if (!o) (x ? onlyA : onlyB).push(z);
      }
      out.push(r);
    }
    // Même relevé importé sur les deux appareils : une seule fois chaque ligne
    const bk = t => (t.src === 'import' ? [t.acct || '', t.bd, t.amt, t.lbl].join('|') : null),
      cnt = new Map();
    onlyA.forEach(t => {
      const k = bk(t);
      if (k) (cnt.get(k) || cnt.set(k, []).get(k)).push(t);
    });
    const drop = new Set();
    onlyB.forEach(t => {
      const L = cnt.get(bk(t));
      if (!L?.length) return;
      const m = L.shift();
      drop.add((t.edited || 0) > (m.edited || 0) ? m.id : t.id);
    });
    const val = (o, x, y, k) => {
      if (J(x) === J(y)) return x;
      if (base && J(x) === J(o)) return y;
      if (base && J(y) === J(o)) return x;
      if (Array.isArray(x) && Array.isArray(y)) {
        const ob = new Set((o || []).map(key)),
          ox = new Map((o || []).map(v => [key(v), v])),
          mx = new Map(x.map(v => [key(v), v])),
          my = new Map(y.map(v => [key(v), v])),
          r = [];
        for (const q of new Set([...my.keys(), ...mx.keys()])) {
          const u = mx.get(q),
            w = my.get(q);
          if (u === undefined || w === undefined) {
            if (ob.has(q)) continue;
            r.push(u === undefined ? w : u);
          } else r.push(obj(u) ? val(ox.get(q), u, w) : u);
        }
        return k === 'trash'
          ? r.sort((p, q) => (q.trashedAt || 0) - (p.trashedAt || 0)).slice(0, 800)
          : r;
      }
      if (obj(x) && obj(y)) {
        const r = {};
        for (const q of new Set([...Object.keys(y), ...Object.keys(x)])) {
          const h = o && q in o;
          if (!(q in x) || !(q in y)) {
            const z = q in x ? x[q] : y[q];
            if (h && J(z) === J(o[q])) continue;
            r[q] = z;
          } else r[q] = val(o?.[q], x[q], y[q]);
        }
        return r;
      }
      return x === undefined ? y : y === undefined ? x : aNew ? x : y;
    };
    const S = val(base?.S, a.S, b.S);
    S.updatedAt = Math.max(a.S.updatedAt || 0, b.S.updatedAt || 0);
    const T = out.filter(t => !drop.has(t.id)),
      live = new Set(T.map(t => t.id));
    S.trash = (S.trash || []).filter(t => !live.has(t.id));
    return { S, TX: T };
  }
  // Paiement par carte ? 'card' : c'est écrit ; 'other' : virement, prélèvement, retrait,
  // chèque, frais ; '' : la banque ne le dit pas
  function payKind(lbl) {
    const s = stripAcc(String(lbl || ''))
      .toLowerCase()
      .trim();
    if (
      /^(prlv|prelev|vir\b|virt|virement|echeance|cheque|chq|cotis|frais|interet|agios|commission|remise|versement|pret\b)|^paiement (prlv|prelev|vir)|\b(retrait|dab|gab)\b/.test(
        s,
      )
    )
      return 'other';
    return /\bcarte\b(?! cadeau)|\bcb\b|\bcb\*?\s?\d|^(achat|paiement)\b/.test(s) ? 'card' : '';
  }
  // Voyages : repérés dans les libellés, sans Claude
  // Un achat « situé » = ville ou pays écrit à la fin, monnaie étrangère, enseigne qui n'existe
  // que là-bas. Les sites en ligne ne comptent jamais (AMAZON LUXEMBOURG n'est pas un séjour).
  // Un voyage = plusieurs achats situés au même endroit, chez plusieurs commerçants, serrés dans
  // le temps, sans vie normale à la maison pendant ces jours.
  const PAYS = {
    ES: ['Espagne', 'espagne|spain|espana|esp', 'EUR'],
    IT: ['Italie', 'italie|italy|italia|ita'],
    PT: ['Portugal', 'portugal|prt'],
    GB: ['Royaume-Uni', 'royaume uni|united kingdom|angleterre|england|ecosse|scotland|gbr', 'GBP'],
    IE: ['Irlande', 'irlande|ireland|irl'],
    BE: ['Belgique', 'belgique|belgium|belgie|bel'],
    NL: ['Pays-Bas', 'pays bas|netherlands|nederland|nld'],
    LU: ['Luxembourg', 'lux'],
    DE: ['Allemagne', 'allemagne|germany|deutschland|deu'],
    CH: ['Suisse', 'suisse|switzerland|schweiz|che', 'CHF'],
    AT: ['Autriche', 'autriche|austria|osterreich|aut'],
    GR: ['Grèce', 'grece|greece|grc'],
    HR: ['Croatie', 'croatie|croatia|hrvatska|hrv'],
    MT: ['Malte', 'malte|malta|mlt'],
    PL: ['Pologne', 'pologne|poland|polska|pol', 'PLN'],
    CZ: ['Tchéquie', 'tchequie|czech republic|czechia|cze', 'CZK'],
    HU: ['Hongrie', 'hongrie|hungary|magyarorszag|hun', 'HUF'],
    RO: ['Roumanie', 'roumanie|romania|rou', 'RON'],
    BG: ['Bulgarie', 'bulgarie|bulgaria|bgr', 'BGN'],
    DK: ['Danemark', 'danemark|denmark|danmark|dnk', 'DKK'],
    SE: ['Suède', 'suede|sweden|sverige|swe', 'SEK'],
    NO: ['Norvège', 'norvege|norway|norge|nor', 'NOK'],
    FI: ['Finlande', 'finlande|finland|suomi|fin'],
    IS: ['Islande', 'islande|iceland|isl', 'ISK'],
    AL: ['Albanie', 'albanie|albania|alb', 'ALL'],
    TR: ['Turquie', 'turquie|turkey|turkiye|tur', 'TRY'],
    MA: ['Maroc', 'maroc|morocco|mar', 'MAD'],
    TN: ['Tunisie', 'tunisie|tunisia|tun', 'TND'],
    DZ: ['Algérie', 'algerie|algeria|dza', 'DZD'],
    EG: ['Égypte', 'egypte|egypt|egy', 'EGP'],
    AE: ['Émirats arabes unis', 'emirats arabes unis|united arab emirates|are', 'AED'],
    US: ['États-Unis', 'etats unis|united states|usa'],
    CA: ['Canada', 'canada', 'CAD'],
    MX: ['Mexique', 'mexique|mexico|mex', 'MXN'],
    BR: ['Brésil', 'bresil|brazil|brasil|bra', 'BRL'],
    JP: ['Japon', 'japon|japan|jpn', 'JPY'],
    KR: ['Corée du Sud', 'coree du sud|south korea|korea|kor', 'KRW'],
    TH: ['Thaïlande', 'thailande|thailand|tha', 'THB'],
    VN: ['Vietnam', 'vietnam|viet nam|vnm', 'VND'],
    ID: ['Indonésie', 'indonesie|indonesia|idn', 'IDR'],
    AU: ['Australie', 'australie|australia|aus', 'AUD'],
    CN: ['Chine', 'chine|china|chn'],
    SN: ['Sénégal', 'senegal|sen'],
    MU: ['Maurice', 'ile maurice|mauritius|mus', 'MUR'],
  };
  const VILLES = {
    ES: 'barcelona=Barcelone,barcelone,madrid,valencia=Valence,sevilla=Séville,seville=Séville,malaga,alicante,benidorm,salou,lloret de mar=Lloret de Mar,ibiza,palma de mallorca=Palma de Majorque,palma=Palma,bilbao,san sebastian=Saint-Sébastien,donostia=Saint-Sébastien,granada=Grenade,tenerife,las palmas=Las Palmas,girona=Gérone,figueres=Figueras,roses,zaragoza=Saragosse,tarragona=Tarragone,la jonquera=La Jonquera,marbella,torremolinos',
    IT: 'roma=Rome,rome,milano=Milan,milan,venezia=Venise,venise,firenze=Florence,florence,napoli=Naples,naples,torino=Turin,turin,bologna=Bologne,pisa=Pise,verona=Vérone,genova=Gênes,palermo=Palerme,catania=Catane,bari,rimini,como=Côme,bergamo=Bergame,sorrento=Sorrente,cagliari,olbia,siena=Sienne,ventimiglia=Vintimille,fiumicino',
    PT: 'lisboa=Lisbonne,lisbonne,lisbon=Lisbonne,porto,faro,albufeira,lagos,braga,coimbra,cascais,sintra,funchal,portimao=Portimão',
    GB: 'london=Londres,londres,manchester,liverpool,edinburgh=Édimbourg,glasgow,birmingham,brighton,oxford,cambridge,bristol,cardiff,dover=Douvres,folkestone,leeds',
    IE: 'dublin,galway,cork',
    BE: 'bruxelles,brussels=Bruxelles,brussel=Bruxelles,bruges,brugge=Bruges,gand,gent=Gand,anvers,antwerpen=Anvers,liege=Liège,namur,mouscron,tournai,courtrai,kortrijk=Courtrai,menin,menen=Menin,oostende=Ostende,ostende,de panne=La Panne,la panne=La Panne,charleroi,mons,leuven=Louvain,durbuy,knokke',
    NL: 'amsterdam,rotterdam,den haag=La Haye,utrecht,eindhoven,maastricht,groningen=Groningue,schiphol,breda,scheveningen',
    LU: 'esch sur alzette=Esch-sur-Alzette',
    DE: 'berlin,munchen=Munich,muenchen=Munich,munich,hamburg=Hambourg,koln=Cologne,koeln=Cologne,cologne,frankfurt=Francfort,dusseldorf=Düsseldorf,stuttgart,dresden=Dresde,leipzig,kehl,rust,trier=Trèves,aachen=Aix-la-Chapelle',
    CH: 'geneve=Genève,zurich,lausanne,bern=Berne,basel=Bâle,lucerne,luzern=Lucerne,montreux,zermatt,verbier,sion,lugano',
    AT: 'wien=Vienne,vienna=Vienne,salzburg=Salzbourg,innsbruck,graz',
    GR: 'athina=Athènes,athens=Athènes,athenes=Athènes,thessaloniki=Thessalonique,santorini=Santorin,thira=Santorin,mykonos,heraklion=Héraklion,chania=La Canée,rhodes,rodos=Rhodes,corfu=Corfou,kerkyra=Corfou,kos',
    HR: 'zagreb,split,dubrovnik,zadar,pula,rovinj,novalja',
    MT: 'valletta=La Valette,sliema,st julians=Saint-Julien,msida',
    PL: 'warszawa=Varsovie,krakow=Cracovie,gdansk,wroclaw,poznan,zakopane,oswiecim=Auschwitz',
    CZ: 'praha=Prague,prague,brno',
    HU: 'budapest',
    RO: 'bucuresti=Bucarest,bucharest=Bucarest,cluj napoca=Cluj-Napoca,brasov',
    BG: 'sofia,burgas=Bourgas,varna,sunny beach=Sunny Beach',
    DK: 'kobenhavn=Copenhague,copenhagen=Copenhague,copenhague,aarhus,billund',
    SE: 'stockholm,goteborg=Göteborg,malmo=Malmö,kiruna',
    NO: 'oslo,bergen,tromso=Tromsø,stavanger',
    FI: 'helsinki,rovaniemi',
    IS: 'reykjavik,keflavik',
    AL: 'tirana,durres,sarande,ksamil,vlore',
    TR: 'istanbul,antalya,izmir,bodrum,ankara,alanya',
    MA: 'marrakech,casablanca,agadir,rabat,fes=Fès,tanger,essaouira,ouarzazate',
    TN: 'tunis,djerba,sousse,hammamet,monastir',
    DZ: 'alger,oran',
    EG: 'hurghada,cairo=Le Caire,sharm el sheikh=Charm el-Cheikh',
    AE: 'dubai=Dubaï,abu dhabi=Abou Dabi',
    US: 'new york=New York,brooklyn,miami,los angeles=Los Angeles,las vegas=Las Vegas,san francisco=San Francisco,orlando,chicago,boston,washington',
    CA: 'montreal=Montréal,quebec=Québec,toronto,vancouver',
    MX: 'cancun=Cancún,playa del carmen=Playa del Carmen,tulum',
    JP: 'tokyo,osaka,kyoto,hiroshima,nara',
    KR: 'seoul=Séoul,busan',
    TH: 'bangkok,phuket,chiang mai=Chiang Mai,koh samui=Koh Samui,krabi,pattaya',
    VN: 'hanoi=Hanoï,ho chi minh=Hô Chi Minh-Ville',
    ID: 'bali,denpasar,ubud,jakarta',
    AU: 'sydney,melbourne,brisbane',
    SN: 'dakar',
    CN: 'shanghai,beijing=Pékin',
  };
  // France par grande région : un achat à Nice est un voyage pour un Lillois, pas un achat à
  // Roubaix
  const REG = {
    HDF: "lille,roubaix,tourcoing,marcq en baroeul=Marcq-en-Barœul,marcq,villeneuve d ascq=Villeneuve-d'Ascq,villeneuve dascq=Villeneuve-d'Ascq,lambersart,wasquehal,croix,mouvaux,bondues,la madeleine,lomme,hellemmes,loos,haubourdin,seclin,wattrelos,hem,lys lez lannoy,halluin,armentieres,wambrechies,marquette,saint andre,st andre,mons en baroeul,faches thumesnil,ronchin,lezennes,englos,wavrin,douai,lens,arras,bethune,valenciennes,dunkerque,calais,boulogne sur mer,maubeuge,cambrai,saint omer,hazebrouck,amiens,beauvais,compiegne,saint quentin,le touquet=Le Touquet,berck,wimereux",
    IDF: 'paris,versailles,nanterre,boulogne billancourt,saint denis,montreuil,creteil,argenteuil,vincennes,neuilly,levallois,issy,courbevoie,puteaux,la defense,roissy,orly,marne la vallee,chessy',
    ARA: "lyon,grenoble,annecy,chambery,saint etienne,clermont ferrand,chamonix,megeve=Megève,courchevel,meribel=Méribel,val thorens=Val Thorens,les deux alpes=Les Deux Alpes,alpe d huez=L'Alpe d'Huez,tignes,val d isere=Val-d'Isère,la plagne=La Plagne,les arcs=Les Arcs,morzine,avoriaz,bourg saint maurice=Bourg-Saint-Maurice,moutiers=Moûtiers",
    PAC: 'marseille,nice,toulon,cannes,antibes,saint tropez=Saint-Tropez,aix en provence,avignon,frejus=Fréjus,hyeres=Hyères,menton,monaco,gap,briancon=Briançon',
    OCC: "toulouse,montpellier,perpignan,nimes=Nîmes,cap d agde=Cap d'Agde,agde,beziers=Béziers,sete=Sète,lourdes,carcassonne",
    NAQ: 'bordeaux,bayonne,biarritz,la rochelle,poitiers,limoges,arcachon,lacanau,royan,hossegor,capbreton',
    BRE: 'rennes,brest,vannes,lorient,quimper,saint malo=Saint-Malo,dinard',
    PDL: "nantes,angers,le mans,la baule=La Baule,les sables d olonne=Les Sables-d'Olonne",
    NOR: 'rouen,caen,le havre,deauville,etretat=Étretat,honfleur,cherbourg',
    GES: 'strasbourg,reims,metz,nancy,mulhouse,troyes,colmar,gerardmer=Gérardmer',
    BFC: 'dijon,besancon=Besançon',
    CVL: 'tours,orleans=Orléans,chartres',
    COR: 'ajaccio,bastia,calvi,porto vecchio=Porto-Vecchio,bonifacio',
  };
  const LOCALCH = {
    ES: 'mercadona|consum supermercad|bonpreu|caprabo|\\btmb\\b|\\bemt madrid',
    IT: 'esselunga|\\bconad\\b|\\batac\\b|\\batm milano|trenitalia|autogrill italia',
    PT: 'pingo doce|continente|minipreco|metro lisboa',
    GB: '\\btesco\\b|sainsbury|\\bgreggs\\b|\\bboots uk|tfl travel|wetherspoon|co op group',
    NL: 'albert heijn|\\bah to go\\b|\\bgvb\\b',
    DE: '\\brewe\\b|\\bedeka\\b|\\brossmann\\b|\\bbvg\\b',
    BE: '\\bdelhaize\\b|\\bcolruyt\\b|\\bstib\\b',
    CH: '\\bmigros\\b|\\bsbb\\b',
    PL: 'biedronka|\\bzabka\\b',
    US: '\\bwalgreens\\b|\\bcvs\\b|\\bmta\\b',
  };
  const ENLIGNE =
    /amazon|amzn|paypal|apple|itunes|google|netflix|spotify|deezer|disney|shein|temu\b|aliexpress|alibaba|alipay|sugargoo|weidian|taobao|pandabuy|cssbuy|ebay|vinted|zalando|asos|\buber\b|deliveroo|booking|airbnb|hostel|expedia|hotels|ryanair|easyjet|vueling|transavia|air france|eurostar|sncf|trainline|flixbus|blablacar|steam|playstation|\bsony\b|nintendo|xbox|microsoft|adobe|openai|anthropic|claude|discord|twitch|tiktok|facebook|meta pay|\bwish\b|etsy|revolut|\bwise\b|klarna|stripe|vercel|github|\.com\b|\.fr\b|\.io\b|\bwww\b|\bhttps?\b|\bbill\b|\bonline\b/;
  const esr = x => x.replace(/ /g, "[\\s'-]+");
  let _pl = null;
  const capW = x => x.replace(/(^|[\s-])\p{L}/gu, c => c.toUpperCase());
  function placeIdx() {
    if (_pl) return _pl;
    const M = new Map(),
      add = (str, o) =>
        str.split(',').forEach(e => {
          const [k, n] = e.split('=');
          M.set(k, { ...o, name: n || capW(k) });
        });
    for (const c in VILLES) add(VILLES[c], { cc: c, country: PAYS[c][0], key: c });
    for (const r in REG) add(REG[r], { cc: 'FR', country: 'France', key: 'FR-' + r });
    const tail = "(?:[\\s'-]+(?:\\d{1,5}|cedex|[a-z]{2}|[a-z]{3}))?\\s*$",
      re = new RegExp(
        "(?:^|[\\s'-])(" +
          [...M.keys()]
            .sort((a, b) => b.length - a.length)
            .map(esr)
            .join('|') +
          ')' +
          tail,
      ),
      cre = [];
    for (const c in PAYS) {
      cre.push([
        c,
        new RegExp("[\\s'-](?:" + PAYS[c][1].split('|').map(esr).join('|') + ')\\s*$'),
        PAYS[c][2] && PAYS[c][2] !== 'EUR'
          ? new RegExp('\\d\\s?' + PAYS[c][2] + '\\b|\\b' + PAYS[c][2] + '\\s?\\d', 'i')
          : null,
        LOCALCH[c] ? new RegExp(LOCALCH[c]) : null,
      ]);
    }
    return (_pl = {
      M,
      re,
      cre,
      re0: new RegExp(
        '^(' +
          [...M.keys()]
            .sort((a, b) => b.length - a.length)
            .map(esr)
            .join('|') +
          ')\\s+[a-z]',
      ),
    });
  }
  // Endroit écrit dans un libellé : {name, country, cc, key, strong} ou null
  const _pc = new Map();
  function placeOf(lbl) {
    const k = String(lbl || '');
    if (_pc.has(k)) return _pc.get(k);
    const v = placeOf0(k);
    if (_pc.size > 20000) _pc.clear();
    _pc.set(k, v);
    return v;
  }
  function placeOf0(lbl) {
    const raw = stripAcc(debank(lbl)).toLowerCase(),
      I = placeIdx();
    if (ENLIGNE.test(raw) || /^(prlv|prelev|vir\b|virement|cheque)/.test(raw)) return null;
    let cur = null,
      ch = null;
    for (const [c, , r3, r4] of I.cre) {
      if (r3?.test(raw)) cur = c;
      if (r4?.test(raw)) ch = c;
    }
    const s = raw
        .replace(/\bcb\s?\*?\s?\d+.*$/, ' ')
        .replace(/\b\d+[.,]\d{2}\s?[a-z]{3}\b.*$/, ' ')
        .replace(/\d{1,2}[\/.]\d{1,2}([\/.]\d{2,4})?/g, ' ')
        .replace(/^(carte|cb|paiement|achat|retrait( dab)?)\s+/, ' x ')
        .replace(/[^a-z0-9' -]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
      pay = c => ({
        name: PAYS[c][0],
        country: PAYS[c][0],
        cc: c,
        key: c,
        strong: true,
        only: true,
      });
    const m =
        s.match(I.re) ||
        (cityFirst(lbl) ? (q => q && Object.assign(q, { index: 1 }))(s.match(I.re0)) : null),
      v = m && m.index > 0 ? I.M.get(m[1].replace(/[\s'-]+/g, ' ')) : null;
    for (const [c, r2] of I.cre)
      if (r2.test(s) && s.split(' ').length > 1) {
        return v && v.cc === c
          ? { ...v, strong: true }
          : {
              ...pay(c),
              /* Un code à 3 lettres seul (« LE FIN ») prouve peu */ strong:
                s.split(' ').pop().length > 3,
            };
      }
    if (v) return { ...v, strong: cur === v.cc || ch === v.cc };
    return cur ? pay(cur) : ch ? pay(ch) : null;
  }
  // Rows : [{id,d:'AAAA-MM-JJ',lbl,amt,m:clé du commerçant}]
  function trips(rows) {
    const P = [];
    for (const r of rows) {
      if (r.amt >= 0) continue;
      const p = placeOf(r.lbl);
      if (p) P.push({ ...r, p, t: pYMD(r.d).getTime() });
    }
    P.sort((a, b) => a.t - b.t);
    const out = [],
      by = new Map();
    P.forEach(x => (by.get(x.p.key) || by.set(x.p.key, []).get(x.p.key)).push(x));
    for (const [key, L] of by) {
      let i = 0;
      while (i < L.length) {
        let j = i;
        while (j + 1 < L.length && L[j + 1].t - L[j].t <= 4 * DAY) j++;
        const C = L.slice(i, j + 1);
        i = j + 1;
        const a = C[0].t,
          b = C[C.length - 1].t,
          days = new Set(C.map(x => x.d)),
          ms = new Set(C.map(x => x.m)),
          strong = C.filter(x => x.p.strong).length;
        if (ms.size < 2) continue;
        const near = P.filter(x => Math.abs(x.t - a) <= 120 * DAY),
          cnt = {};
        near.forEach(x => (cnt[x.p.key] = (cnt[x.p.key] || 0) + 1));
        const home =
          Object.entries(cnt)
            .filter(([k]) => k.startsWith('FR-'))
            .sort((x, y) => y[1] - x[1])[0]?.[0] || null;
        if (key === home || (key.startsWith('FR-') && (!home || cnt[home] < 5))) continue;
        // Endroit fréquenté tout le temps (études, copain en Belgique) : pas un voyage
        const wk = new Set(
          L.filter(x => Math.abs(x.t - a) <= 120 * DAY).map(x => Math.floor(x.t / (7 * DAY))),
        );
        if (wk.size >= 9) continue;
        const multi = days.size >= 2;
        if (multi ? C.length < (strong >= 2 ? 2 : 3) : C.length < 2) continue;
        const hd = new Set(P.filter(x => x.p.key === home && x.t > a && x.t < b).map(x => x.d));
        if (multi && hd.size > Math.max(0, Math.floor(days.size * 0.34))) continue;
        const nm = {};
        C.forEach(x => {
          if (!x.p.only) nm[x.p.name] = (nm[x.p.name] || 0) + 1;
        });
        const N = Object.entries(nm)
          .sort((x, y) => y[1] - x[1])
          .map(x => x[0]);
        out.push({
          key,
          place: N[0] || C[0].p.country,
          places: N.slice(0, 4),
          country: C[0].p.country,
          cc: C[0].p.cc,
          from: C[0].d,
          to: C[C.length - 1].d,
          n: C.length,
          day: !multi,
          home,
        });
      }
    }
    return out.sort((x, y) => y.from.localeCompare(x.from));
  }
  return {
    isOnline: l => ENLIGNE.test(stripAcc(l || '').toLowerCase()),
    placeOf,
    trips,
    debank,
    cityFirst,
    party,
    payKind,
    mergeState,
    recur,
    fileBalance,
    dayBal,
    mergeDayBal,
    balGaps,
    parseModel,
    cmpModel,
    newestByFamily,
    modelNext,
    T,
    DAY,
    p2,
    ymd,
    pYMD,
    utcYMD,
    dayDiff,
    stripAcc,
    normSearch,
    matchLabel,
    sim,
    merchantTokens,
    hash,
    decode,
    readText,
    detectSep,
    parseCSV,
    pDate,
    pNum,
    guessMap,
    stageRows,
    labelDate,
    parseText,
    restage,
    stage,
    fromRows,
    withTitles,
    squash,
    fullLabel,
    goodRef,
    monthFirst,
    zipHas,
    unzip,
    plan,
    summarize,
    commit,
    undoPreview,
    undo,
    migrate,
    derive,
    searchFn,
    csvCell,
    checkBackup,
    effDate,
    STAT,
  };
})();
if (typeof module !== 'undefined') module.exports = Engine;
