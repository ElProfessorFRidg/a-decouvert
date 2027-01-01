// Un nom affiché ne garde jamais le bruit bancaire (date de carte, CB*1234, VIR/PRLV, préfixe
// de paiement)
const RAWN =
  /^facture carte\b|^(carte|cb|vir|prlv|virement|prelevement|paiement|retrait)\b|\bcb\s?\*\s?\d|\b\d\d\/\d\d(\/\d{2,4})?\b/i;
const sugOk = s => (s && !RAWN.test(s) ? s : null);
// Normalisation pour le classement (jamais pour le rapprochement)
// Terminal de paiement devant le vrai commerçant (SUMUP *LETINCELLE, ZETTLE_*LE PHARE, SQ *…,
// LYF*…, PAYPAL *NETFLIX) : on garde le commerçant.
// Sans ça, tous les commerçants payés par SumUp partageaient la même clé « sumup » (mémoire,
// habitudes, abonnements).
const PROC1 =
  /^(sumup|sum up|zettle|izettle|ztl|sq|square|payplug|nayax|stripe|lyf( pay)?|iz|sp|mollie|paypal|alipay|alp|hello ?asso|yapla|leetchi)\s*[*_]+\s*|^(sumup|zettle|izettle|payplug|nayax)\s+/;
const PROC_RAW =
  /\b(sumup|sum up|zettle|izettle|ztl|sq|square|payplug|nayax|stripe|lyf|iz|sp|mollie|paypal|alipay|alp)\s*[*_]|\b(sumup|zettle|izettle|payplug|nayax)\b/i;
// Dans ce format, la ville est avant le commerçant : on la remet après, comme partout ailleurs
let CITY0 = null;
function debk(l) {
  const s = String(l || ''),
    who = E.party(s);
  if (who) return who;
  const d = E.debank(s);
  if (d === s || !E.cityFirst(s)) return d;
  if (!CITY0)
    CITY0 = new RegExp(
      '^(' +
        CITIES.map(c => c.replace(/ /g, '[\\s-]?'))
          .sort((a, b) => b.length - a.length)
          .join('|') +
        ')\\s+(?=.*[a-z]{2})',
      'i',
    );
  const m = E.stripAcc(d).match(CITY0);
  return m ? d.slice(m[0].length) + ' ' + d.slice(0, m[1].length) : d;
}
function clean0(l) {
  let s = E.stripAcc(debk(l)).toLowerCase();
  s = s
    .replace(/\bcb\*?\d+\b/g, ' ')
    .replace(/\d{1,2}[\/.]\d{1,2}([\/.]\d{2,4})?/g, ' ')
    .replace(/\b\d{3,}\b/g, ' ');
  for (let i = 0; i < 3; i++)
    s = s
      .trim()
      .replace(
        /^(cb|carte|prlv( sepa)?|prelevement|vir( sepa)?( inst(antane)?)?( recu)?|virement( recu)?( de)?|paiement( par carte)?|achat( cb)?)\b/,
        '',
      );
  return s
    .replace(/[^a-z0-9&' +]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
const _cl = new Map();
function clean(l) {
  let c = _cl.get(l);
  if (c === undefined) {
    c = clean1(l);
    if (_cl.size > 20000) _cl.clear();
    _cl.set(l, c);
  }
  return c;
}
function clean1(l) {
  let s = E.stripAcc(debk(l)).toLowerCase();
  s = s
    .replace(/\bcb\*?\d+\b/g, ' ')
    .replace(/\d{1,2}[\/.]\d{1,2}([\/.]\d{2,4})?/g, ' ')
    .replace(/\b\d{3,}\b/g, ' ');
  for (let i = 0; i < 3; i++) {
    s = s
      .trim()
      .replace(
        /^(cb|carte|prlv( sepa)?|prelevement|vir( sepa)?( inst(antane)?)?( recu)?|virement( recu)?( de)?|paiement( par carte)?|achat( cb)?)\b/,
        '',
      );
    {
      const m = s.trim().match(PROC1);
      if (m) {
        const r = s.trim().slice(m[0].length);
        if (/[a-z]{3}/.test(r)) s = r;
      }
    }
  }
  return s
    .replace(/[^a-z0-9&' +]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
const ctext = t => clean(merName(t) || sugOk(t.sug) || t.lbl || '');
// Noms que tu as donnés : ils valent pour tous les paiements au même libellé, passés et à
// venir
// La clé vient du libellé de la banque seul. Un intermédiaire sans bénéficiaire (HELLOASSO) ne
// se retient qu'au même montant : le même libellé cache plusieurs associations.
const _nk = new Map();
function nkey(t) {
  const l = sugOk(t.sug) || t.lbl || '';
  let c = _nk.get(l);
  if (c === undefined) {
    c = clean(l);
    if (_nk.size > 20000) _nk.clear();
    _nk.set(l, c);
  }
  return (
    (t.amt > 0 ? '+' : '-') + c + (AGG.test(c) || interOf(t)?.blind ? '#' + Math.abs(t.amt) : '')
  );
}
let _nmK = '',
  _nmV = new Map();
const nmReset = () => {
  _nmK = '';
};
function nameMap() {
  const k = TX.length + '|' + (S.updatedAt || 0);
  if (_nmK === k) return _nmV;
  const M = new Map();
  for (const t of TX) {
    if (!t.mer || t.merOne || t.demo || t.src !== 'import') continue;
    const q = nkey(t);
    if (q.length < 3) continue;
    const m = M.get(q) || M.set(q, new Map()).get(q),
      l = lettersOf(t.mer),
      e = m.get(l) || { n: 0, at: 0, name: t.mer };
    e.n++;
    if ((t.edited || 0) >= e.at) {
      e.at = t.edited || 0;
      e.name = t.mer;
    }
    m.set(l, e);
  }
  const V = new Map();
  for (const [q, m] of M) {
    const L = [...m.values()].sort((a, b) => b.n - a.n);
    if (L.length === 1 || L[0].n >= L[1].n * 2) V.set(q, L[0].name);
  }
  _nmK = k;
  return (_nmV = V);
}
const memName = t => {
    if (t.mer || t.merNo || t.src !== 'import') return '';
    const M = nameMap();
    return M.size ? M.get(nkey(t)) || '' : '';
  },
  merName = t => t.mer || memName(t);
// Noms que tu as regroupés : la clé vient du libellé, jamais du nom affiché
const sameKey = t => (t.amt > 0 ? '+' : '-') + wholeName(clean(sugOk(t.sug) || t.lbl || '')),
  sameName = t => (S.same && !interOf(t)?.blind && S.same[sameKey(t)]?.n) || '';
// Intermédiaires de paiement : le libellé dit par où l'argent passe, pas à qui il va
const INTER = [
    [/hello ?asso|yapla|assoconnect|\bpayasso\b/, 'asso', 'paiement à une association'],
    [/leetchi|le ?pot ?commun|pot solidaire|lydia cagnotte/, 'pot', 'cagnotte'],
    [/weezevent|billetweb|eventbrite|yurplan/, 'billet', 'billet pour un événement'],
    [/\bpaypal\b/, 'web', 'paiement en ligne'],
    [
      /\bsum ?up\b|\bi?zettle\b|\bztl\b|\bsquare\b|smile ?n? ?pay/,
      'tpe',
      'paiement sur un petit terminal',
    ],
    [
      /\bstripe\b|\bpayplug\b|\bmollie\b|\badyen\b|\bworldline\b|\bsystempay\b|\bpayzen\b|\bmonetico\b|viva wallet/,
      'web',
      'paiement en ligne',
    ],
    [/\bklarna\b|\bscalapay\b|\bfloa\b|\balma\b(?= |$)/, 'web', 'achat payé en plusieurs fois'],
  ],
  INTN = {
    helloasso: 'HelloAsso',
    'hello asso': 'HelloAsso',
    sumup: 'SumUp',
    'sum up': 'SumUp',
    paypal: 'PayPal',
    leetchi: 'Leetchi',
    ztl: 'Zettle',
    izettle: 'Zettle',
  };
const INOISE =
  /\b(carte|cb|paiement|achat|prlv|sepa|prelevement|vir|inst|facture|europe|sarl|sas|sca|sa|cie|ltd|limited|luxembourg|payments?|france|fra|fr|com|www|net|web|bill|invoice|ref|mandat|psc|le|la|les|de|du|des|et|eur|visa|mastercard|cagnotte|online|ecommerce)\b/g;
const _in = new Map();
function interOf(t) {
  const l = (t.lbl || '') + ' ' + (sugOk(t.sug) || '');
  if (_in.has(l)) return _in.get(l);
  const s =
    ' ' +
    E.stripAcc(l)
      .toLowerCase()
      .replace(/[*_.\/-]+/g, ' ')
      .replace(/\s+/g, ' ') +
    ' ';
  let v = null;
  for (const [re, k, d] of INTER) {
    const m = s.match(re);
    if (!m) continue;
    const rest = s
        .replace(new RegExp(re.source, 'g'), ' ')
        .replace(/\b\w*\d\w*\b/g, ' ')
        .replace(INOISE, ' ')
        .replace(/[^a-z ]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
      city = rest.match(CITYRE) || (CITIES.includes(rest) && [rest]),
      r = city ? rest.replace(city[0].trim(), '').trim() : rest,
      w = m[0].trim();
    v = { k, d, n: INTN[w] || cap(w), rest: r, blind: r.replace(/ /g, '').length < 3 };
    break;
  }
  if (_in.size > 20000) _in.clear();
  _in.set(l, v);
  return v;
}
const AGG = /\b(apple|itunes|google|play store|paypal|amazon|microsoft|hello ?asso)\b/;
const isAgg = t => AGG.test(ctext(t));
// Clé d'un commerçant : premier mot distinctif. Un mot de métier en tête (Boulangerie,
// Pharmacie, Kebab, Bar…) ne suffit pas :
// « Boulangerie Paul » et « Boulangerie Marie » sont deux commerces, on garde les mots
// jusqu'au premier qui n'est pas générique.
const MGEN = new Set(
  'boulangerie boulang boul patisserie pharmacie pharma phie restaurant resto rest brasserie bras boucherie charcuterie epicerie superette alimentation tabac presse bar cafe pizzeria pizza snack kebab tacos burger sushi garage station hotel cave marche magasin boutique librairie fleuriste fleurs coiffure coiffeur salon institut cabinet centre cinema food truck sarl sas ste societe maison atelier agence auto chez au aux the le la les l du des de d bistrot friterie creperie traiteur laverie pressing parking optique opticien a et en sur'.split(
    ' ',
  ),
);
const kcore = c => {
  const w = c.split(' ').filter(Boolean);
  let n = 0;
  while (n < w.length && n < 3 && MGEN.has(w[n])) n++;
  return n
    ? w.slice(0, Math.min(w.length, n + 1)).join(' ')
    : (w[0] || '').length >= 5
      ? w[0]
      : w.slice(0, 2).join(' ');
};
const mkey = t => mbase(t) + (isAgg(t) ? '#' + Math.abs(t.amt) : '');
// Le nom entier, sans la ville ni le numéro de magasin. Le premier mot (mkey) sert à regrouper, il ne
// suffit pas pour classer : « Grand Frais » et « Grand Hôtel » n'ont rien à voir.
const _wk = new Map();
function wholeName(c) {
  let n = _wk.get(c);
  if (n === undefined) {
    const s = c
        .replace(/\b\d+\b/g, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
      m = s.match(CITYRE),
      o = m && m.index >= 2 ? s.slice(0, m.index).trim() : s;
    n = o.length >= 3 ? o : c;
    if (_wk.size > 20000) _wk.clear();
    _wk.set(c, n);
  }
  return n;
}
const nameKey = (t, c = ctext(t)) =>
  (t.amt > 0 ? '+' : '-') +
  wholeName(c) +
  (AGG.test(c) || interOf(t)?.blind ? '#' + Math.abs(t.amt) : '');
// Mise en forme locale des noms, sans Claude : abréviations bancaires dépliées, petits mots en
// minuscules, accents courants
const ABBR = {
  phie: 'Pharmacie',
  pharm: 'Pharmacie',
  pharma: 'Pharmacie',
  boul: 'Boulangerie',
  boulang: 'Boulangerie',
  boulan: 'Boulangerie',
  bouch: 'Boucherie',
  patiss: 'Pâtisserie',
  ctr: 'Centre',
  cc: 'Centre commercial',
  bras: 'Brasserie',
  rest: 'Restaurant',
  resto: 'Restaurant',
  sm: 'Supermarché',
  superm: 'Supermarché',
  hyper: 'Hypermarché',
  asso: 'Association',
  ass: 'Association',
  lib: 'Librairie',
  libr: 'Librairie',
  autorout: 'Autoroute',
  cine: 'Cinéma',
  cafe: 'Café',
  hotel: 'Hôtel',
  societe: 'Société',
  ste: 'Société',
  st: 'Saint',
  ste_: 'Sainte',
  gde: 'Grande',
  gd: 'Grand',
  av: 'Avenue',
  bd: 'Boulevard',
  pl: 'Place',
  intermarche: 'Intermarché',
  ecole: 'École',
  universite: 'Université',
  cooperative: 'Coopérative',
  creperie: 'Crêperie',
  epicerie: 'Épicerie',
  theatre: 'Théâtre',
  musee: 'Musée',
  peage: 'Péage',
  securite: 'Sécurité',
  sncf: 'SNCF',
  ratp: 'RATP',
  ter: 'TER',
  tgv: 'TGV',
  kfc: 'KFC',
  ikea: 'IKEA',
  h: 'H',
  fnac: 'Fnac',
  dab: 'DAB',
  caf: 'CAF',
  cpam: 'CPAM',
  edf: 'EDF',
  sfr: 'SFR',
  mcdo: 'McDo',
  mcdonalds: "McDonald's",
  mc: 'Mc',
};
const SMALLW = new Set([
  'du',
  'de',
  'des',
  'la',
  'le',
  'les',
  'et',
  'en',
  'sur',
  'au',
  'aux',
  'a',
  'd',
  'l',
  'pour',
  'par',
]);
function nice(s) {
  const w = String(s || '').split(' ');
  return w
    .map((x, i) => {
      const k = E.stripAcc(x)
        .toLowerCase()
        .replace(/[.'’]+$/, '');
      if (
        ABBR[k] &&
        (i > 0 || !['st', 'ass', 'gd', 'pl', 'av', 'bd', 'h', 'mc'].includes(k) || k === 'st')
      )
        return ABBR[k];
      if (i > 0 && SMALLW.has(k) && w.length > 2) return x.toLowerCase();
      return x;
    })
    .join(' ')
    .replace(/\b([dl])\s(?=[aeiouyhéè])/gi, (m, c) => c.toLowerCase() + "'")
    .replace(/\blivret a\b/gi, 'Livret A');
}
// Les mêmes libellés reviennent des milliers de fois : une fonction qui ne dépend que de son texte
// se souvient de sa réponse.
const recall = f => {
  const M = new Map();
  return s => {
    let v = M.get(s);
    if (v === undefined) {
      if (M.size > 4000) M.clear();
      M.set(s, (v = f(s)));
    }
    return v;
  };
};
const PRETTY = recall(s => pretty0(s));
function pretty(s) {
  return PRETTY(String(s || ''));
}
// Quand la banque n'écrit que le type d'opération, il se lit en français
const KINDS = [
  [/^(prlv|prelevement)( sepa)?( emis)?$/, 'Prélèvement'],
  [/^(vir|virement)( sepa)?( inst| instantane)? recu$/, 'Virement reçu'],
  [/^(vir|virement)( sepa)?( inst| instantane)?( emis)?$/, 'Virement'],
  [/^(paiement|achat|facture)( par)?( cb| carte)$/, 'Paiement par carte'],
  [/^retrait( dab| gab)?$/, 'Retrait'],
  [/^cheque( emis)?$/, 'Chèque'],
  [/^ech(eance)?( de)? pret$/, 'Échéance de prêt'],
];
function pretty0(s) {
  s = debk(s);
  // « RETRAIT DAB 24/12/26 LILLE » : la date et la ville sont déjà écrites ailleurs
  if (/^\W*(retrait|ret)\b.{0,12}\b(dab|gab)\b/i.test(s)) return "Retrait d'espèces";
  const kind = E.stripAcc(String(s || ''))
    .toLowerCase()
    .trim();
  if (kind.length < 32) for (const [re, n] of KINDS) if (re.test(kind)) return n;
  if (
    /^\W*((carte|cb|paiement|prlv|sepa)\b[\s\d\/.]*)*hello ?asso(\s*(paris|bordeaux|fr|france|com|cb\*?\d*))*\W*$/i.test(
      s,
    )
  )
    return 'HelloAsso';
  if (/apple\.com|itunes/i.test(s)) return 'Apple';
  if (/google\s*(\*|play)/i.test(s)) return 'Google Play';
  {
    const m = String(s || '').match(/paypal\s*\*\s*([a-z0-9].{1,40})/i);
    if (m) return pretty(m[1]);
  }
  if (/paypal/i.test(s)) return 'PayPal';
  if (/amazon|amzn/i.test(s)) return 'Amazon';
  {
    const m = String(s || '').match(/\b(?:alipay|alp)\b\s*\*?\s*([a-z][a-z ]{2,30})/i);
    if (m) {
      const r = m[1]
        .replace(/\s*cb.*$/i, '')
        .trim()
        .toLowerCase()
        .replace(/(^|\s)\p{L}/gu, c => c.toUpperCase());
      return 'Alipay' + (r ? ' · ' + r : '');
    }
  }
  s = String(s || '')
    .replace(
      /^(vir( sepa)?( inst)?|prlv( sepa)?|prelevement( sepa)?|paiement( par carte| cb)?(?= +(?!en |de |du |par |a )[a-z]{2})|carte( \d\d\/\d\d(\/\d{2,4})?)?|cb)\s+/i,
      '',
    )
    .replace(/\s*cb\*\d+$/i, '')
    .replace(
      /^(sumup|ztl|zettle|izettle|sq|square|payplug|nayax|stripe|hello ?asso|yapla|leetchi|mollie|paypal|alp|alipay|lyf|iz|sp|amzn mktp|google)[\s_]*\*\s*/i,
      '',
    )
    .replace(/\*.*$/, '')
    .replace(/\s+\d{3,6}$/, '')
    .replace(/\s+-\s+[a-z0-9]$/i, '')
    .replace(
      /^(s\.?\s?a\.?\s?s\.?u?|s\.?\s?a\.?\s?r\.?\s?l|e\.?\s?u\.?\s?r\.?\s?l|sasu?|sarl|eurl)\.?\s+(?=\S)/i,
      '',
    )
    .replace(
      /(\S)\s+(salaire|paie|paye|remuneration|remboursement|rembt|remb|argent( de)? poche|prestations?|motif)\b.*$/i,
      '$1',
    )
    .trim();
  if (s && s === s.toUpperCase())
    s = s.toLowerCase().replace(/(^|[\s'-])\p{L}/gu, c => c.toUpperCase());
  s = nice(s);
  return s.charAt(0).toUpperCase() + s.slice(1);
}
// où : ville en fin de libellé (« LIDL LILLE », « CARREFOUR CITY PARIS 11 », « BOUL.
// VILLENEUVE D ASCQ »)
const CITIES = [
  'lille',
  'roubaix',
  'tourcoing',
  'marcq en baroeul',
  'marcq',
  'villeneuve d ascq',
  'villeneuve dascq',
  'lambersart',
  'wasquehal',
  'croix',
  'mouvaux',
  'bondues',
  'la madeleine',
  'lomme',
  'hellemmes',
  'loos',
  'haubourdin',
  'seclin',
  'wattrelos',
  'hem',
  'lys lez lannoy',
  'halluin',
  'armentieres',
  'wambrechies',
  'marquette',
  'saint andre',
  'st andre',
  'mons en baroeul',
  'faches thumesnil',
  'ronchin',
  'lezennes',
  'englos',
  'wavrin',
  'douai',
  'lens',
  'arras',
  'bethune',
  'valenciennes',
  'dunkerque',
  'calais',
  'boulogne sur mer',
  'maubeuge',
  'cambrai',
  'saint omer',
  'hazebrouck',
  'paris',
  'lyon',
  'marseille',
  'toulouse',
  'nice',
  'nantes',
  'strasbourg',
  'montpellier',
  'bordeaux',
  'rennes',
  'reims',
  'le havre',
  'saint etienne',
  'toulon',
  'grenoble',
  'dijon',
  'angers',
  'nimes',
  'clermont ferrand',
  'le mans',
  'aix en provence',
  'brest',
  'tours',
  'amiens',
  'limoges',
  'annecy',
  'perpignan',
  'metz',
  'besancon',
  'orleans',
  'rouen',
  'mulhouse',
  'caen',
  'nancy',
  'avignon',
  'poitiers',
  'la rochelle',
  'bayonne',
  'biarritz',
  'chambery',
  'vannes',
  'lorient',
  'quimper',
  'troyes',
  'beauvais',
  'compiegne',
  'saint quentin',
  'chartres',
  'versailles',
  'nanterre',
  'boulogne billancourt',
  'saint denis',
  'montreuil',
  'creteil',
  'argenteuil',
  'vincennes',
  'neuilly',
  'levallois',
  'issy',
  'courbevoie',
  'puteaux',
  'la defense',
  'roissy',
  'orly',
  'marne la vallee',
  'chessy',
  'bruxelles',
  'bruges',
  'gand',
  'anvers',
  'liege',
  'mouscron',
  'tournai',
  'courtrai',
  'menin',
  'namur',
  'londres',
  'london',
  'amsterdam',
  'barcelone',
  'barcelona',
  'madrid',
  'rome',
  'berlin',
];
const CITYRE = new RegExp(
  '(?:^|\\s)(' +
    CITIES.map(c => c.replace(/ /g, '[\\s-]?'))
      .sort((a, b) => b.length - a.length)
      .join('|') +
    ')(?:\\s+(?:\\d{1,2}|cedex))?\\s*$',
  'i',
);
const CACC = {
  baroeul: 'Barœul',
  etienne: 'Étienne',
  defense: 'Défense',
  vallee: 'Vallée',
  armentieres: 'Armentières',
  bethune: 'Béthune',
  nimes: 'Nîmes',
  besancon: 'Besançon',
  orleans: 'Orléans',
  liege: 'Liège',
  compiegne: 'Compiègne',
  chambery: 'Chambéry',
  creteil: 'Créteil',
  st: 'Saint',
  andre: 'André',
  lys: 'Lys',
  lez: 'lez',
  en: 'en',
  sur: 'sur',
  la: 'la',
  le: 'le',
  d: "d'",
  ascq: 'Ascq',
  dascq: "d'Ascq",
};
function cityName(c) {
  const m = c.match(/^(.*?)(?:\s+(\d{1,2}))?$/),
    w = m[1].toLowerCase().split(/[\s-]+/);
  let o = w.map((x, i) =>
    CACC[x] && (i > 0 || !['en', 'sur', 'la', 'le', 'lez', 'd'].includes(x))
      ? CACC[x]
      : x.charAt(0).toUpperCase() + x.slice(1),
  );
  const lead = /^(La|Le)$/.test(o[0]) && o.length > 1 ? o.shift() + ' ' : '';
  const r = lead + o.join('-').replace(/d'-/g, "d'");
  return r + (m[2] ? ' ' + m[2] + (m[2] === '1' ? 'er' : 'e') : '');
}
function cityOf(t) {
  const s = E.stripAcc(pretty(merName(t) ? '' : t.sug && sugOk(t.sug) ? t.sug : t.lbl || ''))
    .toLowerCase()
    .replace(/[^a-z0-9 -]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const m = s.match(CITYRE);
  if (!m || m.index < 2) return null;
  const raw = m[0].trim().replace(/\s+(cedex)$/, '');
  return { raw, name: cityName(raw) };
}
function whereOf(t) {
  if (t.ai?.city) return t.ai.city;
  return cityOf(t)?.name || (typeof commCity === 'function' ? commCity(t) : '');
}
const stripCity = (n, t) => {
  const c = cityOf(t);
  if (!c) return n;
  const re = new RegExp(
      "[\\s'-]+" +
        c.raw
          .split(/[\s-]+/)
          .map(x => x.replace(/[^a-z0-9]/g, ''))
          .join("[\\s'-]*") +
        '\\s*$',
      'i',
    ),
    o = E.stripAcc(n).replace(re, '');
  return o.length >= 2 && o.length < n.length ? n.slice(0, o.length).trim() : n;
};
// Nom affiché : le tien > celui trouvé par Claude (sûr) > libellé nettoyé, sans la ville
const disp = t => sameName(t) || dispOwn(t);
const dispOwn = t =>
  merName(t) ||
  (t.ai?.name && (t.ai.nc ?? 1) >= 0.7 ? t.ai.name : '') ||
  commName(t) ||
  stripCity((sugOk(t.sug) ? pretty(t.sug) : '') || pretty(t.lbl), t) ||
  '(sans libellé)';
function guess(t) {
  const cl = ctext(t),
    neg = t.amt < 0,
    a = Math.abs(t.amt);
  for (const r of S.rules)
    if (ruleHit(t, r, cl))
      // Laissée de côté quand la règle a été créée : seulement proposée
      return { cat: r.c, src: 'règle', conf: t.hold ? 0.55 : 1, why: `règle « ${r.m} »` };
  if (!neg && STRONG_IN.test(cl))
    for (const [re, c] of DICT_IN)
      if (re.test(cl)) return { cat: c, src: 'dictionnaire', conf: 0.9, why: 'mot clé explicite' };
  const known =
    S.memN?.[nameKey(t)] ||
    (merName(t) && !interOf(t) && S.memN?.[nameKey(t, clean(sugOk(t.sug) || t.lbl || ''))]);
  if (known && CAT[known])
    return {
      cat: known,
      src: 'mémoire',
      conf: t.hold ? 0.55 : 0.95,
      why: 'comme ta dernière correction',
    };
  // Classée par l'ancienne mémoire, qui se contentait du premier mot : elle ne bouge plus toute seule
  if (t.csrc === 'mémoire' && CAT[t.cat] && t.cat !== 'a_classer')
    return { cat: t.cat, src: 'mémoire', conf: 0.95, why: 'comme ta dernière correction' };
  for (const [re, c] of neg ? DICT : DICT_IN)
    if (re.test(cl)) return { cat: c, src: 'dictionnaire', conf: 0.9, why: 'commerçant connu' };
  {
    const pm = neg && S.memP && S.memP[placeKey(t)];
    if (pm && CAT[pm])
      return {
        cat: pm,
        src: 'mémoire',
        conf: t.hold ? 0.55 : 0.93,
        why: 'même lieu que ta correction',
      };
  }
  {
    const cm = neg && commHint(t);
    if (cm)
      return {
        cat: cm.cat,
        src: 'communauté',
        conf: 0.8,
        why: [`choisi par ${cm.n} utilisateurs`, cm.what, cm.city].filter(Boolean).join(' · '),
      };
  }
  const spot = neg && placeGuess(t);
  if (spot) return spot;
  {
    const I = neg && interOf(t);
    if (I?.blind && I.k === 'asso') {
      const c = {};
      TX.forEach(o => {
        if (o !== t && o.userCat && o.amt < 0 && interOf(o)?.k === 'asso')
          c[o.cat] = (c[o.cat] || 0) + 1;
      });
      const b = Object.entries(c).sort((x, y) => y[1] - x[1])[0];
      return b
        ? { cat: b[0], src: 'heuristique', conf: 0.55, why: 'comme tes autres paiements ' + I.n }
        : null;
    }
  }
  for (const b of [t.bc, t.bp])
    if (b) {
      const c = bankHint(b, neg, a);
      if (c)
        return {
          cat: c,
          src: 'banque',
          conf: b === t.bc ? 0.75 : 0.6,
          why: 'catégorie de ta banque : ' + b,
        };
    }
  const near = S.mem[mkey(t)];
  if (near && CAT[near])
    return { cat: near, src: 'mémoire', conf: 0.55, why: 'un nom proche que tu as classé' };
  if (!neg)
    return /rembours|\brbt\b|refund|\bavoir\b/.test(E.normSearch(t.lbl || ''))
      ? { cat: 'rev_remb', src: 'heuristique', conf: 0.7, why: 'remboursement' }
      : { cat: 'rev_autre', src: 'heuristique', conf: 0.55, why: 'entrée non reconnue' };
  return null;
}
// Virement entre tes comptes : même montant dans l'autre sens, à un jour près, dont un côté
// est déjà reconnu comme virement interne
function mirrorTransfers() {
  const by = new Map(),
    V = /\bvir\b|virement|transfert/i;
  let n = 0;
  TX.forEach(t => {
    if (t.demo || !V.test(t.lbl || '')) return;
    const k = Math.abs(t.amt);
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(t);
  });
  by.forEach(L => {
    if (L.length < 2) return;
    const used = new Set();
    L.filter(t => t.amt < 0).forEach(a => {
      const b = L.find(
        p =>
          p.amt > 0 &&
          !used.has(p.id) &&
          Math.abs(E.dayDiff(p.d, a.d)) <= 1 &&
          (isTr(p.cat) || isTr(a.cat)),
      );
      if (!b) return;
      used.add(b.id);
      [a, b].forEach(t => {
        if (!t.userCat && !isTr(t.cat)) {
          t.cat = 'transfert';
          t.csrc = 'miroir';
          t.conf = 0.9;
          t.why = "même montant dans l'autre sens";
          t.sugCat = null;
          n++;
        }
      });
    });
  });
  return n;
}
// Une règle cherche des mots entiers (« bar » ne prend pas « barbier ») et vaut aussi pour les
// opérations corrigées avant elle, sauf celles que tu as décochées (hold)
const ruleHit = (t, r, cl = ctext(t)) =>
  r.m &&
  ` ${cl} `.includes(` ${r.m} `) &&
  (!r.s || (r.s === '-') === t.amt < 0) &&
  (!r.acct || r.acct === t.acct);
function ruleOver(t) {
  if (!t.userCat || t.hold || t.split || t.covers?.length) return null;
  const ed = t.edited || t.created || 0;
  for (let i = S.rules.length - 1; i >= 0; i--) {
    const r = S.rules[i];
    if (r.at && r.at > ed && ruleHit(t, r)) return r;
  }
  return null;
}
function classify(t) {
  const ro = ruleOver(t);
  if (ro) {
    t.userCat = false;
  }
  if (t.userCat || (t.hold && CAT[t.cat] && t.cat !== 'a_classer')) return t;
  if (t.amt > 0 && t.covers?.length) {
    t.cat = 'rev_remb';
    t.csrc = 'association';
    t.conf = 0.9;
    t.why = 'rembourse un achat';
    t.sugCat = null;
    return t;
  }
  let g = guess(t);
  if ((!g || g.conf < 0.85) && t.ai && CAT[t.ai.cat] && (!g || t.ai.conf >= g.conf))
    g = { cat: t.ai.cat, src: 'Claude', conf: t.ai.conf, why: t.ai.why };
  if (!g || g.conf < 0.6) {
    t.sugCat = g?.cat || null;
    t.cat = 'a_classer';
    t.csrc = g ? g.src : 'aucun';
    t.conf = g?.conf || 0;
    t.why = g?.why || '';
  } else {
    t.cat = g.cat;
    t.csrc = g.src;
    t.conf = g.conf;
    t.why = g.why || '';
    t.sugCat = null;
  }
  return t;
}
const grp = c => CAT[c]?.g || 'a_classer';
const isTr = c => grp(c) === 'transferts';
const toCheck = t => t.cat === 'a_classer' || (!t.userCat && t.conf < 0.85 && t.csrc !== 'règle');
function mtype(t) {
  if (t.cat === 'retrait') return t.amt > 0 ? "Dépôt d'espèces" : "Retrait d'espèces";
  if (isTr(t.cat)) return t.amt < 0 ? 'Transfert sortant' : 'Transfert entrant';
  if (t.amt > 0) return t.cat === 'rev_remb' || t.covers?.length ? 'Remboursement' : 'Revenu';
  return t.cat === 'vir_pote' ? 'Virement émis' : 'Dépense';
}
