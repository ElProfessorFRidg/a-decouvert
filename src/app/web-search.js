// Recherche internet : par le connecteur « Parallel Search » de l'utilisateur, seulement quand
// il lance l'analyse ou le bouton du détail.
// Claude ne voit que des libellés masqués, et ses requêtes sont nettoyées à nouveau ici : pas
// de numéro, pas d'IBAN, pas de [PERSONNE].
const WEBSRV = 'Parallel Search';
let mcpNs = null,
  webState = 'off';
async function webInit() {
  if (!window.claude?.use) return;
  try {
    mcpNs = await claude.use('mcp');
  } catch (e) {
    mcpNs = null;
  }
  if (!mcpNs) {
    webState = 'off';
    return;
  }
  try {
    const r = await mcpNs.listTools(WEBSRV),
      sv = (r?.servers || []).find(x => x.server === WEBSRV);
    webState = !sv
      ? 'absent'
      : sv.authStatus === 'needs_reauth'
        ? 'reauth'
        : sv.authStatus === 'unknown' || sv.tools.some(x => x.name === 'web_search')
          ? 'ready'
          : 'absent';
  } catch (e) {
    webState = ['held_export', 'not_granted', 'capability_disabled', 'capability_removed'].includes(
      e?.code,
    )
      ? 'off'
      : 'absent';
  }
  if (view === 'reglages') renderSet();
}
const webOn = () => webState === 'ready' && S.web !== false && !demo && !!mcpNs;
const webSan = q =>
  String(q || '')
    .replace(/\b[A-Z]{2}\d{2}[A-Z0-9 ]{10,}\b/gi, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\d{4,}/g, ' ')
    .replace(/[^\p{L}\p{N}\s'&.,-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
function webCompact(p) {
  let o = p;
  if (typeof o === 'string') {
    try {
      o = JSON.parse(o);
    } catch (e) {
      return o.slice(0, 5000);
    }
  }
  const L = Array.isArray(o?.results) ? o.results : Array.isArray(o) ? o : null;
  if (L)
    return L.slice(0, 6).map(x => ({
      title: String(x?.title || '').slice(0, 120),
      url: String(x?.url || '').slice(0, 160),
      text: (Array.isArray(x?.excerpts)
        ? x.excerpts.join(' … ')
        : String(x?.excerpt || x?.content || x?.text || '')
      ).slice(0, 1200),
    }));
  return JSON.stringify(o).slice(0, 5000);
}
function webTool(budget, onQ, onR) {
  let n = 0;
  return {
    name: 'web_search',
    description:
      "Cherche sur internet. Donne 1 à 3 requêtes courtes de 3 à 6 mots (nom tel qu'écrit + ville + type probable). Renvoie des extraits de pages web.",
    inputSchema: {
      type: 'object',
      properties: {
        queries: {
          type: 'array',
          items: { type: 'string' },
          minItems: 1,
          maxItems: 3,
          description: 'requêtes courtes',
        },
        goal: { type: 'string', description: 'ce que tu cherches à savoir' },
      },
      required: ['queries'],
    },
    execute: async inp => {
      if (++n > budget)
        throw new Error('Plus de recherche possible ici : réponds avec ce que tu sais.');
      const qs = (Array.isArray(inp?.queries) ? inp.queries : [inp?.queries])
        .map(webSan)
        .filter(q => q.length >= 3)
        .slice(0, 3);
      if (!qs.length) throw new Error('Requête vide');
      onQ && onQ(qs[0]);
      try {
        const r = await mcpNs.callTool(
          WEBSRV,
          'web_search',
          {
            objective: webSan(inp?.goal) || 'Identifier ce commerce en France : ' + qs[0],
            search_queries: qs,
          },
          { cache: { staleTime: 86400000, gcTime: 86400000 } },
        );
        const w = webCompact(r?.payload ?? r);
        onR && onR(Array.isArray(w) ? w : []);
        return w;
      } catch (e) {
        if (
          [
            'needs_reauth',
            'server_not_connected',
            'server_not_found',
            'not_in_manifest',
            'blocked_by_policy',
            'held_export',
            'not_granted',
            'capability_disabled',
          ].includes(e?.code)
        )
          webState = e.code === 'needs_reauth' ? 'reauth' : 'absent';
        throw new Error('Recherche indisponible');
      }
    },
    // Dans l'app iPhone, le relais cherche lui-même et rend ce qu'il a trouvé
    found: (qs, pages) => {
      if (!qs.length) return;
      onQ && onQ(qs[0]);
      onR && onR(pages);
    },
  };
}
// Un nom renvoyé par Claude n'est gardé que s'il ressemble à un nom (court, pas une phrase,
// pas de chiffres de carte)
function nameOk(n) {
  n = String(n || '')
    .trim()
    .replace(/\s+/g, ' ');
  if (
    n.length < 2 ||
    n.length > 40 ||
    /\d{4,}|\[|inconnu|unknown|^n\/?a$|libell/i.test(n) ||
    n.split(' ').length > 6
  )
    return '';
  return n;
}
// Bouton du détail : Claude décode un nom obscur ; le résultat vaut pour toutes les opérations
// du même commerçant
async function nameFind(t, b) {
  if (!sample) return;
  b.disabled = true;
  b.classList.add('busy');
  const web = webOn(),
    pages = [];
  let did = 0;
  try {
    const r = await ask(
      `Libellé bancaire d'un achat en France : « ${aiLabel(t)} », ${(t.amt / 100).toFixed(2)} €, ${ctxOf(t)}. Décode les abréviations, ignore préfixes de terminal (SUMUP, ZTL, SQ, PAYPAL…), formes juridiques et numéros. ${ctxRules(web)}${habitsLine() ? "\nHabitudes de l'utilisateur : " + habitsLine() : ''}\nRéponds UNIQUEMENT en JSON : {"name": "vrai nom de l'enseigne ou de l'entreprise bien écrit, vide si tu ne sais pas", "nc": 0 à 1, "fmt": "le nom du libellé réécrit proprement en français : accents, apostrophes, espaces, majuscules (LETINCELLE -> L'Étincelle, CAFEDELAPAIX -> Café de la Paix), avec exactement les mêmes lettres, même si tu ne connais pas le lieu ; vide si rien à corriger", "city": "ville si connue", "what": "ce que c'est, 4 mots max", "cat": "id", "conf": 0 à 1, "why": "6 mots max, cite l'heure si elle a compté", "q": "recherche courte pour vérifier si tu hésites"}. N'invente pas.\nIds autorisés :\n${catList()}`,
      web
        ? {
            tools: [
              webTool(
                4,
                q => toast('Recherche : ' + q),
                L => {
                  did++;
                  L.forEach(x => pages.push(x.title + ' ' + x.text));
                },
              ),
            ],
          }
        : {},
      'enquete',
      () => ['nommer', { ...taskOp(t), categories: taskCats(), habitudes: habitsLine() }],
    );
    const o = ground(t, Array.isArray(r) ? r[0] : r, { hint: hintSan(t), pages }),
      c0 = Math.max(0, Math.min(1, +o?.nc || 0)),
      fm = c0 >= 0.7 ? '' : fmtOk(o?.fmt, t),
      nm = fm || nameOk(o?.name),
      nc = fm ? 0.75 : c0;
    applyAI([t], [{ ...o, i: 0, web: did > 0, pages }], true);
    if (nm && nc >= 0.7) {
      const k = aiKey(t);
      TX.forEach(x => {
        if (aiKey(x) === k && !merName(x))
          x.ai = {
            ...(x.ai || {}),
            name: nm,
            nc,
            city: x === t ? String(o.city || '').slice(0, 30) : x.ai?.city || '',
          };
      });
      toast(nm);
    } else
      toast('Nom introuvable', {
        label: 'Chercher',
        href: webQ({ ...t, ai: { ...(t.ai || {}), q: String(o?.q || '') || t.ai?.q } }),
      });
    save();
    renderTx(true);
    TX.forEach(x => x.ai?.name && refreshRow(x));
    if (detId === t.id) detRefresh();
  } catch (e) {
    toast("Claude n'a pas pu répondre");
    b.disabled = false;
    b.classList.remove('busy');
  }
}
// Bouton du détail « Redemander à Claude » : une opération, nouvelle réponse (jamais en
// cache), recherche internet quand elle est branchée.
// Le résultat est une proposition : rien ne change sans toi.
const hintSan = t =>
  String(t.hint || '')
    .replace(/\b[A-Z]{2}\d{2}[A-Z0-9 ]{10,}\b/gi, '[IBAN]')
    .replace(/\d[\d .-]{6,}\d/g, '#')
    .replace(/\d{5,}/g, '#')
    .replace(/[|\n]/g, ' ')
    .slice(0, 300);
const recatOk = t =>
  !!sample &&
  S.ia !== false &&
  !demo &&
  !isTr(t.cat) &&
  t.cat !== 'retrait' &&
  !isCash(t) &&
  !/\[(PERSONNE|IBAN)\]|libellé masqué/.test(aiLabel(t));
const siteOf = u => {
  try {
    const x = new URL(u);
    return x.protocol === 'https:' || x.protocol === 'http:'
      ? x.hostname.replace(/^www\./, '')
      : '';
  } catch (e) {
    return '';
  }
};
async function recat(t, again) {
  if (RECAT.get(t.id)?.busy) return;
  const id = t.id,
    ctl = new AbortController(),
    st = {
      busy: true,
      ctl,
      q: RECAT.get(t.id)?.ask || '',
      step: webOn() ? 'Recherche sur internet' : 'Réflexion',
    };
  const job = jobStart('r:' + id, again);
  RECAT.set(id, st);
  const paint = () => {
    if (detId === id && !editing) {
      const b = $('recat'),
        x = BYID.get(id);
      if (b && x) recatPaint(x);
    }
  };
  paint();
  const I = interOf(t),
    blind = !!I?.blind && !merName(t) && !hintSan(t),
    web = webOn() && !blind,
    seen = new Map(),
    pages = [];
  let did = 0;
  if (blind) st.step = I.n + " n'indique pas pour qui";
  try {
    const hint = hintSan(t),
      cur =
        t.cat === 'a_classer'
          ? 'aucune'
          : `${t.cat} (${CAT[t.cat].n}, ${t.userCat ? "choisie par l'utilisateur" : 'mise automatiquement'})`,
      mem = knownLines([t], 60);
    const r = await ask(
      `Libellé bancaire en France : « ${aiLabel(t)} », ${(t.amt / 100).toFixed(2)} €, ${ctxOf(t)}. L'utilisateur te demande de revérifier la catégorie de cette opération. Catégorie actuelle : ${cur}. Ne la garde pas par défaut, ne la change pas pour changer : trouve d'abord ce que c'est, puis choisis la catégorie la plus précise.${hint ? `\nL'UTILISATEUR PRÉCISE : « ${hint} ». C'est lui qui a fait l'achat : tiens-le pour vrai, il passe avant tes suppositions et avant le contexte. Sers-t'en aussi pour tes recherches (lieu, pays, langue, type d'endroit).${st.q ? ` Il répondait à ta question : « ${st.q} ».` : ''}` : ''}\nDécode les abréviations, ignore préfixes de terminal (SUMUP, ZTL, SQ, PAYPAL…), formes juridiques et numéros. ${ctxRules(web)}${web ? '\nPour cette demande, fais au moins une recherche, même si tu crois connaître. Si elle ne donne rien de clair, essaie une autre orthographe ou une autre ville avant de conclure.' : ''}${habitsLine() ? "\nHabitudes de l'utilisateur : " + habitsLine() : ''}\n${KNOWN}\n${mem}\nRéponds UNIQUEMENT en JSON : {"cat": "id, ou a_classer si tu ne sais vraiment pas", "conf": 0 à 1, "alts": ["ids des autres catégories possibles, de la plus à la moins probable, 2 à 4 si conf < 0.75, sinon 0 ou 1"], "what": "ce que c'est, 5 mots max", "why": "raison en 12 mots max, simple", "name": "vrai nom bien écrit, vide si inconnu", "nc": 0 à 1, "city": "ville si connue", "src": ["adresse des pages qui parlent vraiment de ce commerce, 2 max"], "ask": "si conf < 0.75 : LA question courte dont la réponse te ferait trancher (ex. Tu étais où ce soir-là ?), sinon vide", "opts": ["2 à 4 réponses courtes et concrètes à cette question, 4 mots max"], "trip": si l'utilisateur dit qu'il était en voyage et seulement là {"place": "ville ou pays", "country": "pays", "from": "AAAA-MM-JJ ou vide", "to": "AAAA-MM-JJ ou vide"}, sinon null}. N'invente rien.\nMontant négatif = dépense, positif = entrée.\nIds autorisés :\n${catList()}`,
      {
        signal: ctl.signal,
        run: job.run,
        cache: false,
        ...(web
          ? {
              tools: [
                webTool(
                  4,
                  q => {
                    st.step = q;
                    paint();
                  },
                  L => {
                    did++;
                    L.forEach(x => {
                      pages.push(x.title + ' ' + x.text);
                      siteOf(x.url) && seen.set(x.url, x.title + ' ' + x.text);
                    });
                  },
                ),
              ],
            }
          : {}),
      },
      'enquete',
      () => [
        'revoir',
        {
          ...taskOp(t),
          actuelle: cur,
          precision: hint,
          question: hint ? st.q : '',
          categories: taskCats(),
          connus: mem.split('\n'),
          habitudes: habitsLine(),
        },
      ],
    );
    const o0 = (Array.isArray(r) ? r[0] : r) || {},
      o = { ...o0, ...ground(t, o0, { hint, pages }) },
      good = c =>
        CAT[c] &&
        c !== 'a_classer' &&
        (t.amt > 0 ? ['revenus', 'transferts'].includes(grp(c)) : grp(c) !== 'revenus')
          ? c
          : '',
      sibC = () => {
        const n = {};
        TX.forEach(x => {
          if (x !== t && x.userCat && x.amt < 0 && interOf(x)?.n === I.n)
            n[x.cat] = (n[x.cat] || 0) + 1;
        });
        return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0];
      },
      /* Bénéficiaire inconnu : tes habitudes chez lui passent avant sa supposition */ cat = good(
        (blind && sibC()) || o.cat,
      );
    // Une source n'est montrée que si la recherche l'a vraiment renvoyée
    const src = [
      ...new Set((Array.isArray(o.src) ? o.src : [o.src]).filter(u => seen.has(u))),
    ].slice(0, 2);
    const al = [
        ...new Set([...(blind ? [o.cat] : []), ...(Array.isArray(o.alts) ? o.alts : [])].map(good)),
      ].filter(c => c && c !== cat),
      txt = (v, n) =>
        String(v || '')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, n),
      conf = Math.max(0, Math.min(1, +o.conf || 0)),
      uns = !cat || conf < 0.7;
    RECAT.set(id, {
      unsure: uns,
      alts: uns ? recatAlts(t, cat, al) : al.slice(0, 1),
      ask: blind ? interAsk(I) : txt(o.ask, 90),
      opts: blind
        ? interOpts(t, I)
        : uns
          ? [...new Set((Array.isArray(o.opts) ? o.opts : []).map(x => txt(x, 32)))]
              .filter(Boolean)
              .slice(0, 4)
          : [],
      blind,
      weak: !!o.weak,
      trip: tripFrom(t, o.trip, hint),
      cat,
      conf: Math.max(0, Math.min(1, +o.conf || 0)),
      what: String(o.what || '').slice(0, 50),
      why: String(o.why || '').slice(0, 120),
      name: nameOk(o.name),
      nc: Math.max(0, Math.min(1, +o.nc || 0)),
      city: String(o.city || '')
        .trim()
        .slice(0, 30),
      src,
      web: did > 0,
      noweb: !web,
    });
  } catch (e) {
    // La réponse d'avant, s'il y en a une, reste lisible.
    if (RECAT.busy.get(id) === st) RECAT.busy.delete(id);
    if (e?.code !== 'cancelled' && e?.name !== 'AbortError')
      toast(
        e?.code === 'not_granted'
          ? 'Accès à Claude refusé'
          : e?.code === 'rate_limited'
            ? 'Claude est occupé, réessaie dans un moment'
            : "Claude n'a pas pu répondre",
      );
  }
  if (jobs['r:' + id] === job) jobEnd('r:' + id);
  paint();
  if (view === 'trier' && detId !== id) renderTriage();
  if (detId !== id && RECAT.get(id) && !RECAT.busy.has(id)) {
    const x = BYID.get(id);
    x && toast('Réponse de Claude : ' + disp(x), { label: 'Voir', fn: () => openDetail(id) });
  }
}
// Il hésite : ses idées d'abord, complétées par les choix les plus plausibles pour ce montant,
// cette heure et tes habitudes
const interAsk = I =>
  I.k === 'asso'
    ? "C'était pour quelle association ?"
    : I.k === 'pot'
      ? "C'était pour quoi ?"
      : I.k === 'billet'
        ? "C'était pour quel événement ?"
        : 'Tu as payé quoi ?';
// Réponses rapides : ce que tu as déjà nommé chez le même intermédiaire
function interOpts(t, I) {
  const n = new Map();
  TX.forEach(o => {
    if (o === t || !o.mer || interOf(o)?.n !== I.n) return;
    const m = nmSafe(o);
    if (m) n.set(m, (n.get(m) || 0) + 1);
  });
  return [...n]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(x => x[0]);
}
function recatAlts(t, cat, al) {
  const a = -t.amt,
    h = t.noTime ? null : +t.d.slice(11, 13),
    night = h != null && (h >= 22 || h < 6),
    IK = t.amt < 0 && interOf(t)?.k,
    base =
      IK === 'asso'
        ? ['sport_club', 'sorties', 'bde', 'dons', 'concert']
        : IK === 'billet'
          ? ['concert', 'sorties', 'sport_event']
          : IK === 'pot'
            ? ['cadeaux', 'sorties', 'dons']
            : t.amt > 0
              ? ['rev_remb', 'rev_ventes', 'rev_poche', 'rev_autre']
              : night
                ? ['bar', 'resto', 'fastfood', 'vtc', 'boite']
                : tripOf(t)
                  ? ['resto', 'cafe', 'courses', 'sorties', 'tc', 'cadeaux']
                  : a <= 1500
                    ? ['fastfood', 'boulangerie', 'cafe', 'courses', 'bar']
                    : a <= 6000
                      ? ['resto', 'courses', 'vetements', 'sorties', 'sante']
                      : ['vetements', 'tech', 'sorties', 'sante', 'cadeaux'];
  return [
    ...new Set([...al, t.sugCat, ...(t.userCat || t.cat === 'a_classer' ? [] : [t.cat]), ...base]),
  ]
    .filter(
      c =>
        c &&
        c !== cat &&
        CAT[c] &&
        c !== 'a_classer' &&
        (t.amt > 0 ? ['revenus', 'transferts'].includes(grp(c)) : grp(c) !== 'revenus'),
    )
    .slice(0, cat ? 3 : 4);
}
// Voyage dit par l'utilisateur : lieu et dates contrôlés, l'opération est forcément dedans
function tripFrom(t, o, hint) {
  if (!hint || tripOf(t)?.mine) return null;
  const okD = v => (/^\d{4}-\d\d-\d\d$/.test(v || '') && E.pYMD(v) ? v : ''),
    d = E.effDate(t);
  let p = String(o?.place || '')
    .replace(/[<>|\d]/g, '')
    .trim()
    .slice(0, 40);
  const c = String(o?.country || '')
    .replace(/[<>|\d]/g, '')
    .trim()
    .slice(0, 30);
  if (!p) {
    const m = hint.match(
      /(?:voyage|vacances|week-?end|séjour|sejour)\b[^.]*?\s(?:à|a|au|aux|en)\s+(\p{Lu}[\p{L}' -]{2,30})/u,
    );
    if (!m) return null;
    p = m[1].trim();
  }
  const g = tripGuess(t);
  let a = okD(o?.from) || g.from,
    b = okD(o?.to) || g.to;
  if (a > d || E.dayDiff(d, a) > 60) a = g.from;
  if (b < d || E.dayDiff(b, d) > 60) b = g.to;
  return { place: cap(p), country: c || undefined, from: a, to: b };
}
function recatHTML(t) {
  const r = RECAT.get(t.id);
  if (!recatOk(t) && !r) return '';
  if (!r)
    return `<button class="soft rcb" data-recat="go"><svg class="i"><use href="#i-spark"/></svg>Redemander à Claude</button>`;
  if (r.busy)
    return `<div class="aibox busy" aria-live="polite"><div class="row" style="flex-wrap:nowrap"><span class="aiic spin"><svg class="i"><use href="#i-spark"/></svg></span><div class="sp" style="min-width:0"><b>Claude vérifie…</b><small class="ell">${esc(r.step)}</small></div><button class="ghost" data-recat="stop">Stop</button></div></div>`;
  const cur = t.cat === 'a_classer' ? '' : t.cat,
    same = r.cat && r.cat === cur,
    tp = tripOf(t),
    foot = [
      r.blind
        ? ''
        : r.web
          ? 'Vérifié sur internet'
          : r.noweb
            ? 'Sans internet'
            : 'Rien trouvé sur internet',
      r.weak ? 'rien ne le prouve dans le libellé' : '',
      tp ? 'voyage à ' + tp.place : '',
    ]
      .filter(Boolean)
      .join(', '),
    C = [r.cat, ...r.alts].filter(Boolean),
    form = r.unsure || r.form;
  return `<div class="aibox rcr" aria-live="polite"><div class="row" style="flex-wrap:nowrap;align-items:flex-start">${r.cat && !r.unsure ? cic(r.cat) : `<span class="aiic"><svg class="i"><use href="#i-spark"/></svg></span>`}<div class="sp" style="min-width:0"><b>${r.unsure ? (r.cat ? 'Claude hésite' : 'Claude ne sait pas') : same ? 'Claude garde ' + esc(CAT[r.cat].n) : esc(CAT[r.cat].n)}</b><span class="rcw">${esc(cap([r.name && r.nc >= 0.7 ? r.name : '', r.what].filter(Boolean).join(', ')))}${r.why ? `${r.what || (r.name && r.nc >= 0.7) ? (/[.?!]$/.test(r.what) ? ' ' : '. ') : ''}${esc(cap(r.why))}` : ''}</span><small>${esc(cap(foot))}${r.src.map(u => ` · <a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(siteOf(u))}</a>`).join('')}</small></div><button class="ib ghost" data-recat="x" aria-label="Fermer"><svg class="i"><use href="#i-x"/></svg></button></div>
    ${r.trip && !r.tripOk ? `<div class="rct"><svg class="i"><use href="#i-pin"/></svg><span class="sp"><b>${esc(tripName(r.trip))}</b><small>${esc(tripDates(r.trip))}</small></span><button data-recat="trip">Retenir</button></div>` : ''}
    ${
      r.unsure
        ? `<div class="rcc">${C.map(c => `<button data-recat="ok" data-k="${esc(c)}">${cic(c, 's')}${esc(CAT[c].n)}</button>`).join('')}</div>`
        : `<div class="row rca"><button class="pri" data-recat="ok" data-k="${esc(r.cat)}">${same ? 'OK' : 'Mettre ' + esc(CAT[r.cat].n)}</button>${r.alts
            .filter(c => c !== cur)
            .map(c => `<button data-recat="ok" data-k="${esc(c)}">${esc(CAT[c].n)}</button>`)
            .join(
              '',
            )}${r.form ? '' : '<button class="ghost" data-recat="form">Préciser</button>'}</div>`
    }
    ${form ? `<form class="rcf" data-rcf><label for="rcH">${esc(r.ask || "C'était quoi ?")}</label>${r.opts.length ? `<div class="rco">${r.opts.map(o => `<button type="button" data-recat="say" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div>` : ''}<div class="row" style="flex-wrap:nowrap;gap:8px"><input id="rcH" autocomplete="off" maxlength="200" enterkeyhint="send" placeholder="${r.blind ? (interOf(t)?.k === 'asso' ? 'Club de sport, BDE…' : 'Ce que tu as acheté…') : "J'étais en voyage à Rome…"}"><button class="ib pri" aria-label="Envoyer à Claude"><svg class="i"><use href="#i-up"/></svg></button></div>${t.hint ? `<small class="rch">Tu as dit : ${esc(t.hint)} <button type="button" class="ghost" data-recat="forget">Effacer</button></small>` : ''}</form>` : ''}</div>`;
}
function recatPaint(t) {
  $('recat').innerHTML = recatHTML(t);
  recatQc(t);
  if (RECAT.get(t.id)?.unsure)
    $('recat').scrollIntoView({ block: 'nearest', behavior: RM() ? 'auto' : 'smooth' });
}
// Pendant qu'il hésite, ses propositions remplacent les raccourcis du dessous (pas deux listes
// de catégories)
function recatQc(t) {
  const q = $('qc');
  if (q) q.hidden = !!RECAT.get(t.id)?.unsure;
}
function recatSay(t, v) {
  v = String(v || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200);
  if (v) {
    t.hint = [t.hint, v].filter(Boolean).join('. ').slice(-300);
    t.edited = Date.now();
    save();
  }
  recat(t);
}
function recatClick(t, b) {
  const k = b.dataset.recat,
    r = RECAT.get(t.id);
  if (k === 'go') {
    recat(t);
    return;
  }
  if (k === 'stop') {
    r?.ctl?.abort();
    RECAT.busy.delete(t.id);
    recatPaint(t);
    return;
  }
  if (k === 'x') {
    RECAT.delete(t.id);
    recatPaint(t);
    return;
  }
  if (k === 'form') {
    r.form = true;
    recatPaint(t);
    $('rcH').focus();
    return;
  }
  if (k === 'say') {
    recatSay(t, b.dataset.v);
    return;
  }
  if (k === 'forget') {
    delete t.hint;
    t.edited = Date.now();
    save();
    recatPaint(t);
    return;
  }
  if (k === 'trip') {
    r.tripOk = true;
    tripSheet(r.trip, { add: true });
    recatPaint(t);
    return;
  }
  const c = b.dataset.k;
  RECAT.delete(t.id);
  const mine = c === r.cat;
  t.ai = {
    ...(t.ai || {}),
    ...(mine
      ? { cat: c, conf: r.conf, why: r.why.slice(0, 80), what: r.what.slice(0, 40), deep: true }
      : {}),
    ...(r.city ? { city: r.city } : {}),
  };
  if (r.web && mine) t.ai.web = 1;
  // Le nom vient de ce que tu as dit : c'est ton nom, il est retenu comme si tu l'avais tapé
  if (mine && r.name && t.hint && !merName(t) && lettersOf(t.hint).includes(lettersOf(r.name))) {
    t.mer = r.name;
    delete t.merNo;
    nmReset();
  } else if (mine && r.name && r.nc >= 0.7) {
    const mk = aiKey(t);
    TX.forEach(x => {
      if (aiKey(x) === mk && !merName(x)) x.ai = { ...(x.ai || {}), name: r.name, nc: r.nc };
    });
  }
  nmReset();
  quickCat(c);
  save();
  renderTx(true);
}
$('dBody').addEventListener('submit', e => {
  const f = e.target.closest('[data-rcf]');
  if (!f) return;
  e.preventDefault();
  const t = BYID.get(detId);
  if (t) recatSay(t, $('rcH').value);
});
// 2e passe : noms bizarres ou abrégés, avec un modèle plus fort
async function aiInvestigate(todo, opt = {}) {
  const web = webOn(),
    pages = [];
  const lines = todo
    .map((t, i) => `${i} | ${aiLabel(t)} | ${(t.amt / 100).toFixed(2)} | ${ctxOf(t)}`)
    .join('\n');
  const r = await ask(
    `Ces libellés bancaires d'un jeune en France n'ont pas été reconnus. Décode-les avant de classer : abréviations bancaires (CTR = centre, EQU = équestre, STE = société, BOUL = boulangerie, PHIE = pharmacie, BRAS = brasserie, REST = restaurant, SUP/SM = supermarché, ASS = association, AUTOROUT = péage), préfixes de terminal de paiement à ignorer (SUMUP *, ZTL*/ZETTLE, SQ *, PAYPAL *, STRIPE, PAYPLUG, LYDIA, NAYAX), suffixes de ville ou de numéro de magasin, formes juridiques (SARL, SAS, EURL). Une enseigne ou une chaîne connue que tu reconnais compte. ${ctxRules(web)}${habitsLine() ? "\nHabitudes de l'utilisateur : " + habitsLine() : ''}\nRéponds UNIQUEMENT avec un tableau JSON : {"i": numéro, "what": "ce que c'est, 4 mots max", "cat": "id ou a_classer", "conf": 0 à 1, "why": "6 mots max", "q": "recherche web courte pour vérifier, si tu n'es pas sûr", "name": "vrai nom de l'enseigne ou de l'entreprise décodé et bien écrit (ex. PHIE DU CTR -> Pharmacie du Centre), sans forme juridique ni ville, vide si inconnu", "nc": 0 à 1 (sûreté du nom), "fmt": "le nom du libellé réécrit proprement en français : accents, apostrophes, espaces, majuscules (LETINCELLE -> L'Étincelle, CAFEDELAPAIX -> Café de la Paix), avec exactement les mêmes lettres, même si tu ne connais pas le lieu ; vide si rien à corriger", "city": "ville si elle est dans le libellé", "web": true si tu l'as cherché sur internet}.\n${KNOWN}\n${knownLines(todo)}\nIds autorisés :\n${catList()}\nOpérations (numéro | libellé | montant € | contexte) :\n${lines}`,
    web
      ? {
          ...opt,
          tools: [
            webTool(
              8,
              q => {
                triStep = 'Recherche internet : ' + q;
                if (view === 'trier') renderTriage();
              },
              L => L.forEach(x => pages.push(x.title + ' ' + x.text)),
            ),
          ],
        }
      : opt,
    'enquete',
    () => ['decoder', taskOps(todo)],
  );
  (Array.isArray(r) ? r : r?.items || []).forEach(o => {
    if (o && typeof o === 'object') o.pages = pages;
  });
  const n = applyAI(todo, r, true);
  // Le modèle le plus fort vient de chercher ces noms : autoNames n'a pas à les redemander.
  const asked = new Set(todo.map(aiKey));
  TX.forEach(t => {
    if (asked.has(aiKey(t)) && !t.ai?.nameTry) t.ai = { ...(t.ai || {}), nameTry: Date.now() };
  });
  return n;
}
