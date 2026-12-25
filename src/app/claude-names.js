// Un nom que tu as donné part à Claude, sauf pour un virement ou un nom de personne
function nmSafe(t) {
  const n = merName(t);
  if (
    !n ||
    isTr(t.cat) ||
    t.cat === 'vir_pote' ||
    /\[(PERSONNE|IBAN)\]/.test(aiLabel(t) + aiLabel({ lbl: n })) ||
    /^\s*(vir|virement)\b/i.test(t.lbl || '')
  )
    return '';
  return n
    .replace(/[|\n<>]/g, ' ')
    .replace(/\d{5,}/g, '#')
    .slice(0, 50);
}
// Ce que tu as déjà nommé ou classé : même intermédiaire et même mot d'abord, puis le plus
// récent
function knownLines(todo, max = 45) {
  const I = new Set(todo.map(t => interOf(t)?.k).filter(Boolean)),
    W = new Set(
      todo.flatMap(t =>
        bankNames(t)
          .join(' ')
          .split(' ')
          .filter(w => w.length >= 4),
      ),
    ),
    M = new Map();
  for (const t of TX) {
    if (
      t.demo ||
      t.amt >= 0 ||
      isTr(t.cat) ||
      t.cat === 'vir_pote' ||
      t.cat === 'a_classer' ||
      /\[(PERSONNE|IBAN)\]/.test(aiLabel(t)) ||
      /^\s*(vir|virement)\b/i.test(t.lbl || '')
    )
      continue;
    const n = nmSafe(t);
    if (!n && !t.userCat) continue;
    const it = interOf(t),
      l = aiLabel(t),
      k = l + '|' + n + '|' + (it?.blind ? t.amt : '') + '|' + t.cat,
      e = M.get(k);
    if (e) {
      e.c++;
      continue;
    }
    M.set(k, {
      c: 1,
      at: t.edited || 0,
      sc:
        (it && I.has(it.k) ? 3 : 0) +
        (bankNames(t)
          .join(' ')
          .split(' ')
          .some(w => W.has(w))
          ? 2
          : 0) +
        (n ? 1 : 0),
      s: `${l}${it?.blind ? ' ' + (-t.amt / 100).toFixed(2) + ' € le ' + E.effDate(t) : ''} -> ${n || '(pas de nom donné)'} -> ${t.userCat ? CAT[t.cat].n : '(pas classé par lui)'}`,
    });
  }
  return (
    [...M.values()]
      .sort((a, b) => b.sc - a.sc || b.at - a.at)
      .slice(0, max)
      .map(x => x.s + (x.c > 1 ? ` (${x.c} fois)` : ''))
      .join('\n') || 'rien encore'
  );
}
const KNOWN = `Ce que l'utilisateur a déjà nommé ou classé lui-même (libellé -> nom qu'il a donné -> sa catégorie). C'est la vérité : même libellé ou même lieu = même nom et même catégorie, et ça dit aussi ce qu'il fréquente :`;
// Preuves : ce que Claude avance doit venir du libellé, de toi, ou d'une page qui parle du
// même nom
const GENW = new Set(
    'restaurant boulangerie pharmacie association club centre magasin boutique supermarche societe entreprise paiement ligne ville france lille paris service services sport maison bar cafe snack hotel ecole'.split(
      ' ',
    ),
  ),
  toksOf = x =>
    E.stripAcc(String(x || ''))
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .split(' ')
      .filter(w => w.length >= 3);
const SENS =
  /mosqu|islam|musulm|\begli|parois|dioces|cathol|evangel|\btemple|synagog|\bjui[fv]|cultuel|\bculte|relig|politi|syndica|psychi|psychol|addict/;
const subseq = (a, b) => {
  let i = 0;
  for (const c of b) if (c === a[i]) i++;
  return i === a.length;
};
// Abréviation comprise : PHIE dans pharmacie, ITM dans intermarché
const fits = (a, b) =>
  a === b ||
  (a.length >= 4 &&
    b.length >= 4 &&
    (b.startsWith(a.slice(0, Math.max(4, a.length - 1))) || a.startsWith(b) || a.includes(b))) ||
  (a[0] === b[0] && a.length >= 3 && b.length <= a.length * 3 + 1 && subseq(a, b));
function ground(t, o, { hint = '', pages = [] } = {}) {
  o = { ...(o || {}) };
  const I = interOf(t),
    mine = merName(t),
    blind = !!I?.blind && !mine && !hint,
    lab = (I ? I.rest : clean(t.lbl || '')) + ' ' + E.stripAcc(t.sug || ''),
    L = toksOf(lab).filter(w => !/^\d+$/.test(w)),
    own = toksOf(mine + ' ' + hint),
    // Une page ne compte que si elle contient un mot distinctif du libellé ou de ce que tu as dit
    P = pages
      .filter(p => {
        const x = E.stripAcc(p).toLowerCase();
        return [...L, ...own].some(w => w.length >= 4 && !GENW.has(w) && x.includes(w));
      })
      .join(' '),
    Pl = E.stripAcc(P).toLowerCase();
  const nt = toksOf(o.name),
    ok =
      nt.some(w => L.some(l => fits(l, w)) || own.some(l => fits(l, w))) ||
      (lettersOf(o.name).length >= 3 && lettersOf(lab + hint + mine).includes(lettersOf(o.name))) ||
      (P && nt.filter(w => !GENW.has(w)).some(w => w.length >= 4 && Pl.includes(w)));
  let weak = false;
  if (o.name && !ok) {
    weak = !blind;
    o.name = '';
    o.nc = 0;
  }
  if (blind) {
    o.name = '';
    o.nc = 0;
    o.what = I.d;
    o.why = `${I.n} ne dit pas à qui`;
    o.conf = Math.min(+o.conf || 0, 0.5);
    o.blind = true;
  } else {
    const said = E.stripAcc([o.name, o.what, o.why].join(' ')).toLowerCase(),
      src = E.stripAcc([t.lbl, t.sug, mine, hint].join(' ')).toLowerCase() + ' ' + Pl;
    const m = said.match(SENS);
    if (m && !src.includes(m[0].trim())) {
      o.name = '';
      o.nc = 0;
      o.what = '';
      o.why = '';
      o.conf = Math.min(+o.conf || 0, 0.4);
      weak = true;
    } else if (weak) o.conf = Math.min(+o.conf || 0, 0.65);
  }
  o.weak = weak;
  return o;
}
const WEBNO = `Tu n'as pas accès à internet : appuie-toi sur ce que tu sais des enseignes, chaînes et lieux (y compris des lieux connus d'une ville), et ne prétends jamais avoir vérifié en ligne.`;
const WEBYES = `Tu as l'outil web_search : utilise-le pour chaque commerçant que tu ne reconnais pas sûrement (requête courte : nom tel qu'écrit + ville + type probable, par exemple "Letincelle bar Lille"), pour savoir ce que c'est vraiment, son vrai nom bien écrit et ses horaires ; inutile pour les enseignes évidentes. Fie-toi aux résultats seulement s'ils parlent clairement de ce commerce (même nom, même ville) ; sinon dis-le et baisse nc et conf. Mets "web": true pour chaque opération que tu as cherchée, et dans why ce que la recherche a montré.`;
const ctxRules = w => (w ? WEBYES : WEBNO) + '\n' + CTXRULES;
const TWO_NAMES = `Deux noms : quand un libellé se termine par « nom donné par la banque », la première partie est le libellé brut du relevé et la seconde ce que la banque en a compris. Les deux parlent du même paiement : sers-toi toujours des deux. Le nom de la banque est souvent coupé ou réduit à des initiales, et le libellé brut porte alors l'enseigne, le lieu ou la ville (« stade velodrome marseille (nom donné par la banque : s.v.m) »). Cherche avec les mots des deux, et ne conclus pas sur le plus court seul.`;
const CTXRULES = `Type de lieu : identifie d'abord ce que c'est (restaurant, brasserie, bar, boîte, kebab ou fast-food, boulangerie, café, épicerie de nuit…) à partir du nom et de la ville, puis vérifie que l'HEURE DU PAIEMENT colle avec ce type. On paie en partant : un dîner se paie souvent entre 21 h et 23 h 30.
Heures plausibles en France : restaurant assis 11 h 45 à 15 h et 19 h à minuit, rarement plus tard ; brasserie et café 7 h à minuit ; bar 17 h à 2 h ; boîte de nuit 23 h à 6 h (montants ronds : entrée 10 à 20 €, vestiaire 2 à 3 €, plusieurs paiements la même nuit) ; kebab, tacos, fast-food 11 h à 15 h et 18 h à 4 h, seul repas courant après 1 h ; boulangerie 6 h 30 à 20 h, surtout matin et midi ; salon de thé, glacier 14 h à 19 h ; épicerie de nuit tard le soir.
Quand l'heure contredit le type : un « restaurant » payé après 1 h est plutôt un bar, une boîte ou un snack de nuit, un « restaurant » payé entre 16 h et 18 h 30 est plutôt un café, un salon de thé, une boulangerie ou un bar (afterwork). Baisse conf et dis-le dans why. Si c'est un bar-restaurant ou une brasserie, l'heure tranche : midi ou dîner = restaurant, fin d'après-midi ou nuit = bar.
Une enseigne connue garde son type quelle que soit l'heure (McDonald's à 2 h reste du fast-food). Après minuit, la dépense appartient à la soirée de la veille.
Utilise aussi : le jour, le montant (une conso de bar 3 à 12 €, un repas assis 12 à 40 € par personne), les autres achats du même jour, les habitudes de l'utilisateur à cet endroit (heures où il y paie d'habitude) et ses habitudes générales. Le nom du commerçant passe avant le contexte. La date est celle de l'achat quand elle est connue, sinon la date bancaire (1 à 3 jours plus tard).
Preuve : ne nomme un commerce ou une association que si le libellé, le nom donné par l'utilisateur, sa précision ou une page web qui parle du MÊME nom le montre. Un résultat de recherche au hasard n'est pas une preuve. Sinon laisse name vide, dis dans what seulement le type probable et baisse conf. N'évoque jamais une religion, une opinion, un syndicat ou la santé si ce n'est pas écrit dans le libellé ou dit par l'utilisateur.
Le nom d'un relevé est souvent la raison sociale de l'exploitant, pas l'enseigne (LOVEDI = un Carrefour City), et la ville peut être celle du siège, pas du magasin : si le libellé ressemble à une société inconnue, cherche « nom + ville + enseigne » avant de conclure, et ne rejette pas une piste seulement parce que la ville diffère.
Intermédiaires (HelloAsso, PayPal, SumUp, Stripe, Leetchi, Weezevent…) : ils encaissent pour quelqu'un d'autre. Quand le bénéficiaire n'est pas indiqué, tu ne peux PAS savoir qui c'est : name vide, conf 0.5 au plus, et base la catégorie sur ce que l'utilisateur a déjà payé par là, le montant, la date et ses habitudes.
Nom donné par l'utilisateur : c'est le vrai commerçant, il remplace le libellé. Ne le contredis pas, ne le renomme pas.
Voyage : quand le contexte dit « en voyage à … », le commerçant est très probablement là-bas, pas en France. Lis le libellé dans la langue du pays, cherche avec la ville et le pays du voyage, pense aux enseignes et transports locaux (Mercadona = supermarché, ATAC = transports de Rome) et aux heures locales (dîner jusqu'à minuit en Espagne). Un site en ligne ou une enseigne clairement de chez lui reste ce qu'il est.
${TWO_NAMES}
Si tu hésites, mets conf sous 0.6 et donne dans q une recherche courte pour vérifier (nom + ville).`;
// Heures où l'on paie d'habitude, en plage lisible (gère le passage de minuit)
function hourBand(hs) {
  if (hs.length < 2) return '';
  const sh = hs.map(h => (h + 19) % 24).sort((a, b) => a - b),
    lo = sh[Math.floor(sh.length * 0.2)],
    hi = sh[Math.ceil(sh.length * 0.8) - 1],
    f = x => ((x + 5) % 24) + ' h';
  return lo === hi ? 'vers ' + f(lo) : 'entre ' + f(lo) + ' et ' + f(hi);
}
// Habitudes générales de l'utilisateur pour les sorties et les repas (catégories sûres
// seulement)
function habitsLine() {
  const by = {};
  for (const t of TX) {
    if (
      t.demo ||
      t.noTime ||
      t.amt >= 0 ||
      !['bar', 'boite', 'chicha', 'resto', 'fastfood', 'cafe', 'boulangerie'].includes(t.cat) ||
      !(t.userCat || (t.conf || 0) >= 0.8)
    )
      continue;
    (by[t.cat] = by[t.cat] || []).push(+t.d.slice(11, 13));
  }
  return Object.entries(by)
    .filter(([, h]) => h.length >= 3)
    .map(([c, h]) => `${CAT[c].n} : ${hourBand(h)} (${h.length} fois)`)
    .join(' ; ');
}
async function aiCategorize(todo, opt = {}) {
  const ex = knownLines(todo);
  const lines = todo
    .map((t, i) => `${i} | ${aiLabel(t)} | ${(t.amt / 100).toFixed(2)} | ${ctxOf(t)}`)
    .join('\n');
  const r = await ask(
    `Tu classes des opérations bancaires d'un jeune en France. Réponds UNIQUEMENT avec un tableau JSON, un objet par opération : {"i": numéro, "cat": "id", "conf": 0 à 1, "what": "ce que c'est, 4 mots max", "why": "raison en 6 mots max, cite l'heure si elle a compté", "q": "recherche courte nom + ville si tu hésites", "name": "nom propre de l'enseigne ou de l'entreprise, bien écrit (majuscules, accents, sans forme juridique ni ville ni numéro), vide si tu ne le connais pas", "nc": 0 à 1 (sûreté du nom), "fmt": "le nom du libellé réécrit proprement en français : accents, apostrophes, espaces, majuscules (LETINCELLE -> L'Étincelle, CAFEDELAPAIX -> Café de la Paix), avec exactement les mêmes lettres, même si tu ne connais pas le lieu ; vide si rien à corriger", "city": "ville si elle est dans le libellé, sinon vide"}.\nIds autorisés :\n${catList()}\nMontant négatif = dépense, positif = entrée. Si tu ne reconnais pas le commerçant, conf sous 0.5. N'invente rien.\n${ctxRules(false)}${habitsLine() ? "\nHabitudes de l'utilisateur : " + habitsLine() : ''}\n${KNOWN}\n${ex}\nOpérations (numéro | commerçant | montant € | contexte) :\n${lines}`,
    opt,
    'cat',
    () => ['classer', taskOps(todo)],
  );
  return applyAI(todo, r, false);
}
function applyAI(todo, r, deep) {
  let n = 0;
  (Array.isArray(r) ? r : r?.items || []).forEach(o => {
    const t = todo[+o.i];
    if (!t || t.userCat) return;
    o = { ...ground(t, o, { hint: hintSan(t), pages: o.pages || [] }), i: o.i, web: o.web };
    const what = String(o.what || '').slice(0, 40),
      q = String(o.q || '').slice(0, 80),
      n0 = nameOk(o.name),
      c0 = Math.max(0, Math.min(1, +o.nc || 0)),
      fm = c0 >= 0.7 ? '' : fmtOk(o.fmt, t),
      nm = fm || n0,
      nc = fm ? 0.75 : c0,
      city = String(o.city || '')
        .trim()
        .slice(0, 30),
      nx = nm ? { name: nm, nc, city } : city ? { city } : {};
    if (CAT[o.cat] && o.cat !== 'a_classer') {
      const conf = Math.max(0, Math.min(0.84, +o.conf || 0));
      if (deep && t.ai && t.ai.conf > conf) return;
      const { nameTry, name, nc: sure } = t.ai || {};
      t.ai = {
        // Sans eux, autoNames redemanderait ce nom après chaque tri
        ...(nameTry ? { nameTry } : {}),
        ...(name && !nm ? { name, nc: sure } : {}),
        cat: o.cat,
        conf,
        why: String(o.why || '').slice(0, 80),
        what,
        q,
        deep,
        ...(o.web === true ? { web: 1 } : {}),
        ...nx,
      };
      classify(t);
      if (t.cat === 'a_classer') t.sugCat = o.cat;
      n++;
    } else if (what || q || nm || city)
      t.ai = {
        ...(t.ai || {}),
        what: what || t.ai?.what || '',
        q,
        deep,
        ...(o.web === true ? { web: 1 } : {}),
        ...nx,
      };
  });
  return n;
}
// Noms automatiques : après chaque enregistrement, les commerçants pas encore clairs (pas dans
// le dictionnaire, jamais demandés) partent à Claude par lots, libellé masqué ; un commerçant
// n'est demandé qu'une fois
let nmT = null,
  nmBusy = false;
function nameTodo() {
  if (!sample || !S.ia || demo || S.autoNames === false) return [];
  const per = new Map();
  for (const t of TX) {
    if (
      t.demo ||
      merName(t) ||
      interOf(t)?.blind ||
      t.ai?.name ||
      t.ai?.nameTry ||
      t.src === 'manuel' ||
      isTr(t.cat) ||
      t.cat === 'retrait'
    )
      continue;
    const k = aiKey(t);
    if (per.has(k)) continue;
    const g = guess(t);
    if (g && g.src === 'dictionnaire' && !/\b[a-z]{1,3}\b.*\b[a-z]{1,3}\b/i.test(pretty(t.lbl)))
      continue;
    per.set(k, t);
  }
  return [...per.values()].slice(0, 60);
}
function queueNames() {
  clearTimeout(nmT);
  nmT = setTimeout(() => autoNames().then(() => sameScan()), 2500);
}
async function autoNames() {
  if (nmBusy) return;
  const todo = nameTodo();
  if (!todo.length) return;
  nmBusy = true;
  let got = 0;
  try {
    for (let i = 0; i < todo.length; i += 20) {
      const ch = todo.slice(i, i + 20);
      const lines = ch
        .map((t, j) => `${j} | ${aiLabel(t)} | ${(t.amt / 100).toFixed(2)}`)
        .join('\n');
      const r = await ask(
        `Libellés bancaires en France. Pour chacun, trouve le vrai nom du commerçant ou de l'entreprise : décode les abréviations (PHIE = pharmacie, BOUL = boulangerie, CTR = centre…), ignore préfixes de terminal (SUMUP, ZTL, SQ, PAYPAL…), formes juridiques, numéros et ville. ${TWO_NAMES} Tu n'as pas internet : appuie-toi sur ce que tu sais. N'invente pas : vide si tu ne sais pas. Réponds UNIQUEMENT avec un tableau JSON : {"i": numéro, "name": "nom bien écrit (majuscules, accents)", "nc": 0 à 1, "fmt": "le nom du libellé réécrit proprement en français : accents, apostrophes, espaces, majuscules (LETINCELLE -> L'Étincelle, CAFEDELAPAIX -> Café de la Paix), avec exactement les mêmes lettres, même si tu ne connais pas le lieu ; vide si rien à corriger", "city": "ville si dans le libellé", "what": "ce que c'est, 4 mots max"}.\n${lines}`,
        {},
        'enquete',
        () => [
          'noms',
          { operations: ch.map(t => ({ libelle: aiLabel(t), montant: t.amt / 100 })) },
        ],
      );
      (Array.isArray(r) ? r : r?.items || []).forEach(o => {
        const t = ch[+o.i];
        if (!t) return;
        o = { ...ground(t, o), i: o.i };
        const n0 = nameOk(o.name),
          c0 = Math.max(0, Math.min(1, +o.nc || 0)),
          fm = c0 >= 0.7 ? '' : fmtOk(o.fmt, t),
          nm = fm || n0,
          nc = fm ? 0.75 : c0,
          city = String(o.city || '')
            .trim()
            .slice(0, 30),
          what = String(o.what || '').slice(0, 40),
          k = aiKey(t);
        TX.forEach(x => {
          if (aiKey(x) !== k || merName(x) || interOf(x)?.blind) return;
          x.ai = {
            ...(x.ai || {}),
            nameTry: Date.now(),
            ...(what && !x.ai?.what ? { what } : {}),
            ...(nm && nc >= 0.7 ? { name: nm, nc } : {}),
            ...(city && x === t ? { city } : {}),
          };
        });
        if (nm && nc >= 0.7) got++;
      });
      ch.forEach(t => {
        const k = aiKey(t);
        TX.forEach(x => {
          if (aiKey(x) === k && !x.ai?.nameTry) x.ai = { ...(x.ai || {}), nameTry: Date.now() };
        });
      });
    }
  } catch (e) {
  } finally {
    nmBusy = false;
  }
  if (got) {
    clearTimeout(saveT);
    doSave();
    renderTx(true);
    document.querySelectorAll('#list .tx[data-id]').forEach(r => {
      const t = BYID.get(r.dataset.id);
      if (t?.ai?.name) refreshRow(t);
    });
    if (view === 'accueil') renderDash();
  }
}
// Mise en forme proposée par Claude (accents, apostrophes, espaces) : gardée seulement si elle
// a exactement les lettres du nom du libellé
const lettersOf = x =>
  E.stripAcc(String(x || ''))
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
function fmtOk(f, t) {
  f = nameOk(f);
  if (!f) return '';
  const a = lettersOf(f);
  return a.length >= 3 &&
    [t.sug, t.lbl].filter(Boolean).some(l => {
      const base = lettersOf(stripCity(pretty(l), t));
      return (
        base &&
        (a === base ||
          (base.includes(a) && a.length >= Math.max(4, base.length * 0.6)) ||
          (a.includes(base) && base.length >= 4 && lettersOf(l).includes(a)))
      );
    })
    ? f
    : '';
}
