// La barre unique : une phrase, une intention. Tout se lit ici, sans réseau.
// « kebab 8,50 » note, « combien en livraison en novembre » répond, « budget sorties 80 » règle.

// Façons de parler, vers une catégorie, un groupe (`g:`) ou plusieurs.
const SAID = [
  ['livraisons?|deliveroo', ['livraison']],
  ['fast ?-?foods?', ['fastfood']],
  ['restos?|restaurants?', ['resto']],
  ['courses|supermarches?', ['courses']],
  ['boulangeries?|boulanger', ['boulangerie']],
  ['cafes?', ['cafe']],
  ['cantine|self|crous', ['cantine']],
  ['bars?|bieres?|pintes?', ['bar']],
  ['boites?|clubs?', ['boite']],
  ['alcool|picole', ['bar', 'boite', 'alcool_mag']],
  ['tabac|clopes?|cigarettes?|puffs?', ['tabac']],
  ['sorties?|soirees?', ['g:soiree']],
  ['bouffe|manger|nourriture|alimentation|repas', ['g:bouffe']],
  ['transports?', ['g:transport']],
  ['trains?|sncf', ['train']],
  ['essence|carburant|gasoil', ['carburant']],
  ['vtc|taxis?', ['vtc']],
  ['abos?|abonnements?', ['g:abo']],
  ['shopping', ['g:shopping']],
  ['fringues|vetements?|habits|sapes|chaussures', ['vetements']],
  ['tech|informatique', ['tech']],
  ['cadeaux?', ['cadeaux']],
  ['jeux(?: video)?', ['jeux_achat', 'abo_jeux']],
  ['cines?|cinemas?', ['cine']],
  ['loisirs?', ['g:loisirs']],
  ['sport', ['g:sport']],
  ['sante|pharmacie|medecins?', ['sante']],
  ['coiffeurs?', ['coiffeur']],
  ['voyages?|vacances', ['voyage', 'hotel', 'avion']],
  ['streaming', ['abo_video']],
  ['musique', ['abo_musique']],
].map(([re, to]) => [new RegExp(`(?:^|\\s)(?:${re})(?=\\s|$)`), to]);
const GOTO = [
  ['a trier|trier', 'trier'],
  ['calendrier|agenda', 'calendrier'],
  ['(?:mes )?(?:abos?|abonnements)', 'abonnements'],
  ['(?:mes )?budgets?|(?:mes )?enveloppes|(?:mes )?objectifs', 'budgets'],
  ['imports?', 'imports'],
  ['reglages|parametres', 'reglages'],
  ['operations|releve', 'operations'],
  ['analyse|stats|statistiques', 'analyse'],
  ['importer(?: un releve)?', 'act:import'],
  ['devine|jeu|quiz', 'act:quiz'],
  ['especes|liquide', 'act:cash'],
  ['bilan|mon annee|wrapped', 'act:wrap'],
  ['(?:ma )?(?:sortie|soiree)|je sors', 'sortie'],
  ['(?:mon )?(?:boulot|taf|travail|planning)|(?:mes )?heures|(?:ma )?paie', 'boulot'],
  ["(?:mes )?dettes|(?:mes )?comptes|on me doit|qui me doit(?: de l'argent)?", 'dettes'],
  ['(?:paiements )?en direct|apple pay', 'act:live'],
].map(([re, to]) => [new RegExp(`^(?:${re})$`), to]);
const SAIDM =
  'janvier fevrier mars avril mai juin juillet aout septembre octobre novembre decembre'.split(' ');
const plain = s =>
  E.stripAcc(String(s || ''))
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/[?!;]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

// Période dite en français. Rend aussi le texte sans elle, et son nom pour la réponse.
function saidWhen(n, now = new Date()) {
  const Y = now.getFullYear(),
    M = now.getMonth(),
    D = now.getDate(),
    day = (y, m, d) => new Date(y, m, d),
    mon = (now.getDay() + 6) % 7;
  const month = (m, y) => {
    const a = day(y ?? (m > M ? Y - 1 : Y), m, 1),
      own = a.getFullYear() !== Y;
    return {
      a,
      b: day(a.getFullYear(), m + 1, 1),
      say:
        'en ' +
        a.toLocaleDateString('fr-FR', own ? { month: 'long', year: 'numeric' } : { month: 'long' }),
    };
  };
  const R = [
    [
      /\b(?:aujourd'?hui|ce (?:matin|midi|soir))\b/,
      () => ({ a: day(Y, M, D), b: day(Y, M, D + 1), say: "aujourd'hui" }),
    ],
    [/\bavant[- ]hier\b/, () => ({ a: day(Y, M, D - 2), b: day(Y, M, D - 1), say: 'avant-hier' })],
    [/\bhier\b/, () => ({ a: day(Y, M, D - 1), b: day(Y, M, D), say: 'hier' })],
    [
      /\b(?:la )?semaine (?:derniere|passee|d'avant)\b/,
      () => ({ a: day(Y, M, D - mon - 7), b: day(Y, M, D - mon), say: 'la semaine dernière' }),
    ],
    [
      /\b(?:cette |la )?semaine\b/,
      () => ({ a: day(Y, M, D - mon), b: day(Y, M, D + 1), say: 'cette semaine' }),
    ],
    [
      /\b(?:le |ce )?week[- ]?end(?: dernier)?\b/,
      () => {
        const s = day(Y, M, D - ((now.getDay() + 1) % 7));
        return { a: s, b: day(s.getFullYear(), s.getMonth(), s.getDate() + 2), say: 'ce week-end' };
      },
    ],
    [
      /\b(?:le |au )?mois (?:dernier|passe|d'avant)\b/,
      () => ({ a: day(Y, M - 1, 1), b: day(Y, M, 1), say: 'le mois dernier' }),
    ],
    [
      /\b(?:les |ces |sur )*(\d{1,2}) derniers mois\b/,
      m => ({ a: day(Y, M - +m[1] + 1, 1), b: day(Y, M, D + 1), say: `sur ${m[1]} mois` }),
    ],
    [
      /\b(?:les |ces |sur )*(\d{1,3}) derniers jours\b/,
      m => ({ a: day(Y, M, D - +m[1] + 1), b: day(Y, M, D + 1), say: `sur ${m[1]} jours` }),
    ],
    [
      /\b(?:l'annee|annee) (?:derniere|passee)\b/,
      () => ({ a: day(Y - 1, 0, 1), b: day(Y, 0, 1), say: `en ${Y - 1}` }),
    ],
    [
      /\b(?:cette annee|l'annee)\b/,
      () => ({ a: day(Y, 0, 1), b: day(Y, M, D + 1), say: `en ${Y}` }),
    ],
    [
      new RegExp(`\\bdepuis (?:le )?(?:debut )?(?:de |d')?(${SAIDM.join('|')})(?: (20\\d\\d))?\\b`),
      m => {
        const x = month(SAIDM.indexOf(m[1]), m[2] && +m[2]);
        return { a: x.a, b: day(Y, M, D + 1), say: 'depuis ' + x.say.slice(3) };
      },
    ],
    [
      new RegExp(
        `\\b(?:en |au mois de |au mois d'|pour |de |d')?(${SAIDM.join('|')})(?: (20\\d\\d))?\\b`,
      ),
      m => month(SAIDM.indexOf(m[1]), m[2] && +m[2]),
    ],
    [
      /\b(?:en |pour )?(20\d\d)\b/,
      m => ({ a: day(+m[1], 0, 1), b: day(+m[1] + 1, 0, 1), say: 'en ' + m[1] }),
    ],
    [
      /\b(?:depuis toujours|depuis le debut|en tout|au total)\b/,
      () => ({ a: null, b: day(Y, M, D + 1), say: 'depuis le début' }),
    ],
    [
      /\b(?:ce |le |par )?mois(?:[- ]ci)?\b/,
      () => ({ a: day(Y, M, 1), b: day(Y, M, D + 1), say: 'ce mois-ci', month: true }),
    ],
  ];
  for (const [re, f] of R) {
    const m = n.match(re);
    if (m) return { ...f(m), rest: n.replace(m[0], ' ').replace(/\s+/g, ' ').trim() };
  }
  return null;
}
const FILL =
  /(?:^|\s)(?:combien|cb|est[- ]ce que|c'est quoi|quel(?:le)?s?|j'ai|j'|ai|je|tu|on|de|des|du|d'|la|le|les|l'|un|une|en|au|aux|a|chez|pour|dans|sur|mes|mon|ma|depenses?|depensees?|claque|paye|pris|mis|total|moyenne|par|fois|fait|suis|alle|allee|argent|montre|voir|qu'|que|et|plus|gros|grosse|achats?|derniere|dernier|quand|top|ou|part|passe|coute|coutent|m'|me|s'|ont|euros?|jour|semaine|mois|souvent|vais)(?=\s|$)/g;
const strip = s => {
  let p;
  do {
    p = s;
    s = s
      .replace(/(^|\s)([djlmsq]')(?=\S)/g, '$1')
      .replace(FILL, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  } while (s !== p);
  return s;
};
// `names` : les commerçants connus. Un nom l'emporte sur une catégorie : « uber eats » n'est pas « uber ».
function saidWho(n, names) {
  const w = strip(n);
  if (!w) return { left: '' };
  const cut = x => w.replace(x, ' ').replace(/\s+/g, ' ').trim();
  let best = null;
  for (const nm of names) {
    const k = plain(nm)
        .replace(/[^a-z0-9 ]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
      v = w
        .replace(/[^a-z0-9 ]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    if (k.length < 3) continue;
    if (` ${v} `.includes(` ${k} `) && k.length > (best?.k.length || 0)) best = { k, nm };
  }
  if (best) return { mer: best.nm, left: w.length - best.k.length > 2 ? cut(best.k) : '' };
  for (const [re, to] of SAID)
    if (re.test(' ' + w)) return { cats: to, left: strip((' ' + w).replace(re, ' ')) };
  const c =
    CATS.find(x => !x[3] && plain(x[2]) === w) ||
    CATS.find(x => plain(x[2]).split(/[, ]+/)[0] === w);
  if (c) return { cats: [c[0]], left: '' };
  const g = Object.keys(GROUPS).find(x => plain(GROUPS[x][0]) === w);
  if (g) return { cats: ['g:' + g], left: '' };
  return { word: w, left: '' };
}
const AMT =
  /(?:^|\s)([+-]?\d{1,3}(?: \d{3})+|[+-]?\d+)(?:[.,](\d{1,2}))?\s*(?:€|e\b|eur\b|euros?\b|balles\b)?(?=\s|$)/;
const AMT_EUR =
  /(?:^|\s)([+-]?\d{1,3}(?: \d{3})+|[+-]?\d+)(?:[.,](\d{1,2}))?\s*(?:€|e\b|eur\b|euros?\b|balles\b)(?=\s|$)/;
function saidAmount(n) {
  // « 2 places à 45 € » : le prix est le nombre suivi de l'unité
  const m = n.match(AMT_EUR) || n.match(AMT);
  if (!m) return null;
  return {
    v: Math.abs(+m[1].replace(/ /g, '')) * 100 + +(m[2] || '0').padEnd(2, '0'),
    rest: n.replace(m[0], ' ').replace(/\s+/g, ' ').trim(),
  };
}
const ASKS =
  /\b(?:combien|cb|total|moyenne|plus gros|plus grosse|derniere fois|dernier passage|quand|compare[rz]?|ou part|ou passe|top|qu'est[- ]ce)\b/;
function readBar(text, { now = new Date(), names = [] } = {}) {
  const raw = String(text || '').trim(),
    n = plain(raw);
  if (!n) return null;
  const sh = readShift(n, now),
    due = readDue(raw),
    cut = !due && readSplit(raw);
  if (sh) return { k: 'shift', s: sh };
  if (due) return { k: 'due', ...due };
  if (cut) return { k: 'cut', ...cut };
  const amt = saidAmount(n);
  if (
    /\b(?:je peux|puis[- ]je|j'ai le droit|ca passe|c'est bon pour|me payer|m'acheter|m'offrir|abordable)\b/.test(
      n,
    ) &&
    amt
  )
    return {
      k: 'can',
      v: amt.v,
      name: strip(
        amt.rest.replace(
          /\b(?:je peux|puis[- ]je|j'ai le droit|ca passe|c'est bon pour|me payer|m'acheter|m'offrir|acheter|payer|prendre|abordable|ca)\b/g,
          ' ',
        ),
      ),
    };
  if (
    amt &&
    /^(?:sortie|ce soir|je sors)\b/.test(n) &&
    !strip(amt.rest.replace(/^(?:sortie|ce soir|je sors)(?: avec)?/, ''))
  )
    return { k: 'night', v: amt.v };
  let m = n.match(/^(?:budget|enveloppe|limite|max(?:imum)?|pas plus de)\b(.*)$/);
  if (m && amt) {
    const who = saidWho(
      amt.rest.replace(/^(?:budget|enveloppe|limite|max(?:imum)?|pas plus de)\b/, ''),
      [],
    );
    if (who.cats)
      return {
        k: 'budget',
        v: amt.v,
        g: who.cats[0].startsWith('g:') ? who.cats[0].slice(2) : grp(who.cats[0]),
      };
    if (!who.word) return { k: 'budget', v: amt.v, g: '' };
  }
  m = n.match(/^(?:objectif|economiser(?: pour)?|mettre de cote(?: pour)?)\b(.*)$/);
  if (m && amt)
    return {
      k: 'goal',
      v: amt.v,
      name: strip(
        amt.rest.replace(/^(?:objectif|economiser(?: pour)?|mettre de cote(?: pour)?)\b/, ''),
      ),
    };
  if (!amt) for (const [re, to] of GOTO) if (re.test(n)) return { k: 'open', to };
  const when = saidWhen(n, now),
    asks = ASKS.test(n);
  if (asks || (when && !amt)) {
    const rest = when ? when.rest : n,
      who = saidWho(rest, names),
      op = /derniere fois|dernier passage|\bquand\b/.test(n)
        ? 'last'
        : /combien de fois|souvent/.test(n)
          ? 'count'
          : /plus gros/.test(n)
            ? 'max'
            : /moyenne|par (?:jour|semaine|mois)\b/.test(n) && !when?.month
              ? 'avg'
              : /ou part|ou passe|\btop\b/.test(n)
                ? 'top'
                : 'sum';
    // Une phrase dont la moitié n'est pas comprise ne reçoit pas une réponse à côté.
    return { k: 'ask', op, ...who, when: when && { a: when.a, b: when.b, say: when.say } };
  }
  const who = saidWho(amt ? amt.rest : n, names);
  if (amt && /[a-z]/.test(amt.rest)) return { k: 'add', text: raw };
  if (amt) return { k: 'can', v: amt.v, name: '' };
  if (who.mer) return { k: 'merchant', name: who.mer };
  if (who.cats) return { k: 'ask', op: 'sum', ...who, when: null };
  return { k: 'search', q: raw };
}

// Opérations dont parle la question, et ce qu'elles pèsent.
function askPick(c, from, to) {
  const cats =
      c.cats &&
      new Set(
        c.cats.flatMap(x =>
          x.startsWith('g:') ? CATS.filter(y => y[1] === x.slice(2)).map(y => y[0]) : [x],
        ),
      ),
    w = c.word && plain(c.word).split(' ');
  return inR(from, to).flatMap(t => {
    if (t.amt >= 0 || isTr(t.cat)) return [];
    if (c.mer && disp(t) !== c.mer) return [];
    if (w && !w.every(x => hay(t).includes(x))) return [];
    const v = parts(t).reduce((x, p) => x - (!cats || cats.has(p.c) ? p.v : 0), 0);
    return v > 0 ? [{ t, v }] : [];
  });
}
const askName = c =>
  c.mer ||
  (c.cats
    ? c.cats.length > 1
      ? 'Alcool,Jeux,Voyages'.split(',')[['bar', 'jeux_achat', 'voyage'].indexOf(c.cats[0])] ||
        CAT[c.cats[0]].n
      : c.cats[0].startsWith('g:')
        ? GROUPS[c.cats[0].slice(2)][0]
        : CAT[c.cats[0]].n
    : c.word
      ? cap(c.word)
      : 'Toutes tes dépenses');
function askRun(c, now = new Date()) {
  const whole = c.op === 'last' && !c.when,
    a = c.when ? c.when.a : whole ? null : new Date(now.getFullYear(), now.getMonth(), 1),
    b = c.when ? c.when.b : addD(E.pYMD(dkey(now)), 1),
    from = a ? ymd(a) : '0000',
    to = ymd(b),
    L = askPick(c, from, to).sort((x, y) => y.t.d.localeCompare(x.t.d)),
    tot = L.reduce((x, y) => x + y.v, 0),
    name = askName(c),
    say = c.when ? c.when.say : whole ? '' : 'ce mois-ci',
    max = L.reduce((x, y) => (y.v > (x?.v || 0) ? y : x), null),
    first = E.pYMD(a && from > firstDate().slice(0, 10) ? from : firstDate().slice(0, 10)),
    days = Math.max(1, Math.round((b - first) / DAY));
  // Même durée juste avant, seulement si les relevés la couvrent
  let was = null;
  if (a && c.op === 'sum') {
    const len = Math.round((b - a) / DAY),
      month = a.getDate() === 1 && (b.getDate() === 1 || !c.when || c.when.say === 'ce mois-ci'),
      pa = month ? new Date(a.getFullYear(), a.getMonth() - 1, 1) : addD(a, -len),
      pb = month && b.getDate() === 1 ? a : addD(pa, len);
    if (ymd(pa) >= firstDate().slice(0, 10))
      was = askPick(c, ymd(pa), ymd(pb < a ? pb : a)).reduce((x, y) => x + y.v, 0);
  }
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const x = new Date(now.getFullYear(), now.getMonth() - i, 1),
      y = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
    if (ymd(y) > firstDate().slice(0, 10))
      months.push({ k: ymd(x), v: askPick(c, ymd(x), ymd(y)).reduce((s, z) => s + z.v, 0) });
  }
  const by = {};
  if (c.op === 'top' || (!c.mer && !c.cats && !c.word))
    L.forEach(x => {
      const k = disp(x.t);
      (by[k] = by[k] || { name: k, v: 0, n: 0, cat: x.t.cat }).v += x.v;
      by[k].n++;
    });
  return {
    op: c.op,
    name,
    say,
    L,
    n: L.length,
    tot,
    was,
    max,
    last: L[0] || null,
    avg: L.length ? Math.round(tot / L.length) : 0,
    perWeek: Math.round((tot / days) * 7),
    months,
    top: Object.values(by)
      .sort((x, y) => y.v - x.v)
      .slice(0, 6),
    from: a ? from : '',
    to: ymd(addD(b, -1)),
  };
}
