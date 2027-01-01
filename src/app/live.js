// Paiements en direct : ce que l'iPhone a reçu pendant que l'app dormait, et ce qu'il peut répondre
// sans elle. Swift garde les arrivées et baisse des compteurs ; les phrases et le tri sont ici.
const liveCan = () => phoneCan('live');
const liveOn = () => liveCan() && !!phoneSet.live;
// « 12,50 € », « €12.50 », « 1 234,50 ». Une autre monnaie, ou rien : la somme sera demandée.
function liveCents(text) {
  const s = String(text || '').replace(/eur/gi, '');
  if (/\p{L}/u.test(s) || /\p{Sc}/u.test(s.replace(/€/g, ''))) return null;
  const k = s.replace(/[^\d.,]/g, ''),
    m = k.match(/^(.*?)(?:[.,](\d{1,2}))?$/),
    v = +(m[1].replace(/\D/g, '') || 0) * 100 + +(m[2] || '0').padEnd(2, '0');
  return v > 0 && v < 1e8 ? v : null;
}
const isoAt = at => {
  const d = new Date(at);
  return `${dkey(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
// Déjà venu ici : la catégorie que ce commerçant a le plus souvent chez cette personne.
function liveCat(lbl, but) {
  const k = plain(lbl),
    n = {};
  TX.forEach(t => {
    if (t !== but && t.amt < 0 && !toCheck(t) && plain(disp(t)) === k)
      n[t.cat] = (n[t.cat] || 0) + 1;
  });
  return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0];
}
function liveOp(a, amt, lbl, cat) {
  const t = E.derive({
    id: 'd' + a.id,
    src: 'manuel',
    lbl,
    amt: -Math.abs(amt),
    ud: isoAt(a.at),
    created: a.at,
    live: { at: a.at, ...(a.card && { card: a.card }) },
    cat: 'a_classer',
    csrc: 'aucun',
    conf: 0,
    userCat: false,
  });
  cat = cat || liveCat(lbl);
  if (cat && CAT[cat]) Object.assign(t, { cat, csrc: 'dictionnaire', conf: 0.9 });
  else classify(t);
  if (a.spot) placeSet(t, a.spot);
  return t;
}
// Un appui sur l'écran verrouillé envoie « +700|Verre|bar », Siri une phrase.
function liveRead(a) {
  if (a.kind === 'pay') {
    const v = liveCents(a.amount);
    return v ? [liveOp(a, v, a.merchant || NONAME)] : [];
  }
  const m = String(a.text).match(/^\+(\d{1,7})\|([^|]{0,60})\|(\w*)$/);
  if (m) return [liveOp(a, +m[1], m[2] || 'Dépense', m[3])];
  return sayAll(a.text, new Date(a.at))
    .filter(r => r.amount)
    .map((r, i) => liveSaid(i ? { ...a, id: `${a.id}.${i}` } : a, r));
}
function liveSaid(a, r) {
  const t = liveOp(a, Math.round(r.amount * 100), r.label || 'Dépense', r.cat);
  t.amt = Math.round(r.amount * 100);
  if (r.part != null) t.part = Math.round(r.part * 100);
  if (r.date !== dkey(new Date(a.at)) || /soir|midi|matin|nuit/i.test(a.text))
    t.ud = `${r.date}T${r.time || '12:00'}`;
  if (r.cash) t.acct = 'cash';
  if (r.due) t.owes = r.due;
  delete t.live;
  return E.derive(t);
}
const liveTwin = (o, t) =>
  o.live && o.amt === t.amt && o.lbl === t.lbl && Math.abs(o.live.at - t.live.at) < 1e4;
// Raccourcis relance parfois l'automatisation sans rien lui passer : ni somme, ni commerçant. À côté
// d'un paiement complet de la même minute, ce n'en est pas un autre.
const liveGhost = a =>
  a.kind === 'pay' &&
  !/\d/.test(a.amount || '') &&
  liveList().some(
    t => Math.abs(t.live.at - a.at) < 6e4 && (!a.merchant || plain(a.merchant) === plain(t.lbl)),
  );
function liveSweep() {
  const L = S.liveTodo || [],
    kept = L.filter(a => !liveGhost(a));
  // Des bars rangés en cafés avant que l'heure compte
  let moved = false;
  for (const t of TX)
    if (t.csrc === 'lieu' && t.cat === 'cafe' && !t.userCat && placeGuess(t)?.cat === 'bar') {
      classify(t);
      moved = true;
    }
  if (kept.length === L.length) return moved;
  S.liveTodo = kept;
  return true;
}
let liveBusy = false,
  // Arrivés depuis la dernière fois que la personne a regardé
  liveNew = 0;
/** Range les arrivées, puis seulement les efface côté iPhone. Rien ne peut donc être perdu, ni compté deux fois. */
async function liveDrain() {
  if (!phoneOn || !liveOn() || liveBusy || booting || lockPending || $('lock')) return;
  liveBusy = true;
  try {
    const { items } = await nativeApp.tell('arrivals');
    if (!items?.length) {
      if (liveSweep()) {
        await save(true);
        render();
      }
      return;
    }
    const seen = new Set([...(S.liveSeen || []), ...TX.map(t => t.id.slice(1))]),
      fresh = items.filter(a => !seen.has(a.id)),
      made = [],
      late = [];
    if (fresh.length) {
      demoEnd();
      for (const a of fresh) {
        if (a.kind === 'spot') {
          late.push(a);
          continue;
        }
        const L = liveRead(a);
        // Raccourcis lance parfois deux fois la même automatisation : un seul paiement
        if (L.length && a.kind === 'pay' && [...TX, ...made].some(o => liveTwin(o, L[0]))) continue;
        if (L.length) made.push(...L);
        else S.liveTodo = [...(S.liveTodo || []), a].slice(-30);
      }
      TX.push(...made);
      liveSweep();
      late.forEach(placeLate);
      S.wiped = false;
      reindex();
      made.forEach(t => {
        if (t.owes) dueSaidIn(t, { due: t.owes });
        delete t.owes;
      });
      if (made.some(t => t.amt > 0 || t.cat === 'vir_pote')) autoLink();
      liveNew += made.length;
      if (made.length === 1 && !document.hidden && Date.now() - made[0].created < 9e4)
        toast(`${disp(made[0])}, ${fms(made[0].amt)}`, {
          label: 'Voir',
          fn: () => openDetail(made[0].id),
        });
    }
    S.liveSeen = [...(S.liveSeen || []), ...fresh.map(a => a.id)].slice(-300);
    if (await save(true))
      await nativeApp.tell(
        'arrived',
        items.map(a => a.id),
      );
    _ba = null;
    render();
  } catch (e) {
    console.error(e);
  } finally {
    liveBusy = false;
  }
}
// Un paiement en direct que la banque aurait dû montrer depuis : annulé, ou d'un autre montant.
const LIVE_WAIT = 6;
const liveState = t =>
  t.linked || t.live.kept
    ? 'relevé'
    : (bankEnd() || '') >= ymd(addD(E.pYMD(t.d.slice(0, 10)), LIVE_WAIT))
      ? 'absent'
      : 'attente';
const liveList = () => TX.filter(t => t.live).sort((a, b) => b.d.localeCompare(a.d));

// Ce que l'iPhone sait dire app fermée. `min` et `max` portent sur un compteur, la première ligne
// vraie gagne, et une ligne sans compteur sert quand les chiffres ont vieilli.
function liveBuy(c) {
  const V = c.V.slice(0, c.known ? c.V.length : 0),
    // Le même jugement que canBuy, retourné : jusqu'à quelle somme chaque réponse tient
    non = c.known ? Math.min(c.left, c.low - c.floor) : c.left,
    fine = c.left - c.end * c.tight,
    bills = c.known ? Math.min(c.left, c.cash - c.fill) : 0,
    L = [
      ['Oui. Il te resterait {apres}.', Math.min(non, fine)],
      ['Serré. Il te resterait {apres}.', non],
      ...(bills > Math.max(0, non)
        ? [
            ['Oui, en espèces. Il te resterait {apres}.', Math.min(bills, fine)],
            ['Serré, en espèces. Il te resterait {apres}.', bills],
          ]
        : []),
    ];
  let min = Infinity;
  const later = [];
  for (let i = c.n - 1; i > 0 && V.length; i--) {
    min = Math.min(min, V[i]);
    later.push([min - c.floor, c.K[i]]);
  }
  let last = non;
  later
    .reverse()
    .filter(([m]) => m > last && (last = m))
    .slice(0, 12)
    .forEach(([m, k]) => L.push([`Non, pas avant le ${dSay(k)}.`, m]));
  return [
    ...L.map(([text, m]) => ({ when: 'apres', min: Math.ceil(c.left - m), text })),
    { when: 'apres', text: 'Non.' },
    { text: "Ouvre l'app, mes chiffres datent." },
  ];
}
function liveBook() {
  const s = stats(0),
    n = nightNow(),
    has = !demo && s.dispo > 0,
    c = has ? canBuy(0) : null,
    end = dSay(dkey(addD(s.b, -1))),
    old = "Ouvre l'app, mes chiffres datent.",
    F = has ? mtFace(s) : null,
    face = F?.live,
    roast = payBook(),
    // La vanne se suffit : le budget ne la suit pas
    after = roast
      ? [{ text: '' }]
      : [
          { when: 'soir', min: 0, text: 'Encore {soir} pour ce soir.' },
          { when: 'soir', text: 'Soirée dépassée de {-soir}.' },
          ...(face
            ? [
                { when: 'face', min: 0, text: face[0] + '.' },
                { when: 'face', text: face[1] + '.' },
              ]
            : [
                { when: 'reste', min: 0, text: `Il te reste {reste} jusqu'au ${end}.` },
                { when: 'reste', text: 'Budget dépassé de {-reste}.' },
              ]),
          { text: '' },
        ],
    lack = [{ text: 'Le montant manque, touche pour le mettre.' }];
  return {
    counters: {
      ...(has && { reste: Math.round(s.rav), libre: Math.round(c.left) }),
      ...(face && { face: F.left }),
      ...(n && { soir: Math.round(n.amt - nightSpent(n)) }),
    },
    ...(roast && { roast }),
    until: Math.min(s.b.getTime(), F?.until || Infinity),
    open: n ? 'sortie' : 'act:live',
    lines: {
      paye: [{ text: '{montant}, {commerce}' }],
      'paye.nu': [{ text: '{montant} payés' }],
      'paye.suite': after,
      'paye.nu.suite': after,
      inconnu: [{ text: 'Paiement : {commerce}' }],
      'inconnu.nu': [{ text: 'Nouveau paiement' }],
      'inconnu.suite': lack,
      'inconnu.nu.suite': lack,
      note: [{ text: "C'est noté." }],
      reste: [
        ...(face
          ? [
              {
                when: 'face',
                min: 0,
                text: `${face[0]}${F.days > 1 ? `, soit {face/${F.days}} par jour` : ''}.`,
              },
              { when: 'face', text: face[1] + '.' },
            ]
          : []),
        {
          when: 'reste',
          min: 0,
          text: `Il te reste {reste} jusqu'au ${end}${dayTight(s.rav, s.dl) ? `, soit {reste/${s.dl}} par jour` : ''}.`,
        },
        { when: 'reste', text: 'Tu as dépassé ton budget de {-reste}.' },
        { text: old },
      ],
      achat: c ? liveBuy(c) : [{ text: old }],
    },
  };
}
let liveSent = '';
async function liveSend() {
  if (!liveCan()) return true;
  await liveDrain();
  const book = phoneSet.live ? liveBook() : null,
    text = JSON.stringify(book);
  if (text === liveSent) return true;
  const { saved } = await nativeApp.tell('live', book);
  liveSent = saved ? text : '';
  return saved;
}

// La ligne en haut du mois : ce qui attend une réponse, puis la sortie, puis ce qui vient d'arriver.
function liveBar(d) {
  const todo = (S.liveTodo || []).length,
    lost = todo ? 0 : liveList().filter(t => liveState(t) === 'absent').length,
    // Classique garde sa phrase du haut : une sortie n'y paraît que si la personne l'a lancée
    n = nightNow(),
    h = new Date().getHours(),
    row = (a, icon, text, v = '') =>
      `<button class="lvb" ${a}>${icon}<span class="sp">${esc(text)}</span>${v ? `<b class="num">${esc(v)}</b>` : ''}${svgI('i-r', 18)}</button>`;
  const wk = bill() && !todo && !n && workNow(),
    ask = bill() && !todo && !n && !wk && !lost && inNews();
  const html = todo
    ? row(
        'data-act="live"',
        svgI('i-edit', 20),
        todo > 1 ? `${todo} montants manquent` : 'Un montant manque',
      )
    : n
      ? row('data-page="sortie"', svgI('g-soiree', 20), 'Ce soir', m0(n.amt - nightSpent(n)))
      : wk
        ? row('data-page="boulot"', grpI('travail', 20), 'Au boulot', m0(earned(wk)))
        : ask
          ? row(ask.a, ask.icon, ask.text, ask.v)
          : lost
            ? row(
                'data-act="live"',
                svgI('i-search', 20),
                lost > 1 ? `${lost} paiements absents du relevé` : 'Un paiement absent du relevé',
              )
            : liveNew
              ? row(
                  'data-act="live"',
                  svgI('i-check', 20),
                  liveNew > 1 ? `${liveNew} paiements reçus` : 'Un paiement reçu',
                )
              : bill() && !demo && (h >= 18 || h < 3) && nightDay()
                ? row('data-page="sortie"', svgI('g-soiree', 20), 'Tu sors ce soir ?')
                : '';
  if (html) d.innerHTML = html;
  return !!html;
}
const liveLast = () => {
  const t = liveList()[0];
  return t ? `Dernier reçu ${dRel(t.live.at)}` : 'Rien reçu pour le moment';
};
const dRel = at => {
  const k = dkey(new Date(at)),
    n = E.dayDiff(mToday(), k),
    h = new Date(at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  return n <= 0 ? `à ${h}` : n === 1 ? `hier à ${h}` : `le ${dNear(k)}`;
};
// Raccourcis a changé de place et de mots à chaque version : ce sont ceux que la personne a sous les yeux.
function liveSteps() {
  const v = parseInt(nativeApp?.system, 10) || 18,
    end = [
      'Action <b>Ajouter un paiement</b>, de Budget perso',
      `Touche <b>Montant</b>, puis <b>${v >= 27 ? 'Transaction' : 'Entrée du raccourci'}</b> et <b>Montant</b>. Pareil pour <b>Commerçant</b>`,
    ];
  return v >= 27
    ? [
        'Dans Raccourcis, <b>+</b>, puis <b>Automatisation</b>',
        '<b>Cartes</b>, lorsque je présente une carte, et choisis tes cartes',
        ...end,
        'Allume <b>Automatisation</b>',
      ]
    : [
        'Dans Raccourcis, onglet <b>Automatisation</b>, puis <b>+</b>',
        `<b>${v >= 26 ? 'Cartes' : 'Transaction'}</b>, choisis tes cartes, puis <b>Exécuter immédiatement</b>`,
        '<b>Nouvelle automatisation vierge</b>',
        ...end,
      ];
}
const LIVEW = {
  relevé: 'sur le relevé',
  attente: 'en attente de la banque',
  absent: 'absent du relevé',
};
function liveSheet() {
  liveNew = 0;
  const on = liveOn(),
    L = liveList(),
    todo = S.liveTodo || [],
    lost = L.filter(t => liveState(t) === 'absent'),
    rest = L.filter(t => !lost.includes(t)).slice(0, 12),
    old = parseInt(window.nativeApp?.system, 10) < 17,
    steps = `<ol class="lvs">${liveSteps()
      .map(x => `<li><span>${x}</span></li>`)
      .join('')}</ol><button class="pri wide" id="lvO">Ouvrir Raccourcis</button>`,
    op = (t, more = '') =>
      `<div class="lvr"><button class="lvd" data-lvd="${esc(t.id)}">${catI(t.cat, 24)}<span class="sp"><b>${esc(disp(t))}</b><small>${esc(cap(dRel(t.live.at)))}, ${esc(t.live.kept ? 'gardé' : LIVEW[liveState(t)])}</small></span><b class="num">${esc(fms(t.amt))}</b></button>${more}</div>`;
  openSheet(
    `${HEAD('Paiements en direct')}
    ${liveCan() ? `<label class="row lvsw"><span class="sp"><b>Recevoir mes paiements</b><small class="sm mut">Ton budget restant et tes commerces se liront sans ton code, pour répondre app fermée</small></span><span class="sw"><input type="checkbox" id="lvT" ${on ? 'checked' : ''} aria-label="Recevoir mes paiements"><i></i></span></label>` : ''}
    ${placeSwitch()}
    ${on && phoneCan('roast') && vanOn() && !demo ? `<button class="soft wide" id="lvV" style="margin-bottom:14px">Voir une vanne en notification</button>` : ''}
    ${todo.map((a, i) => `<form class="lvr lvq" data-i="${i}"><label><b>${esc(a.merchant || a.text || 'Paiement')}</b><small>${esc(cap(dRel(a.at)))}${a.amount ? `, ${esc(a.amount)}` : ''}</small></label><span class="cni cnp"><input inputmode="decimal" placeholder="0" autocomplete="off" aria-label="Montant en euros"><b>€</b></span><button class="nb box">OK</button><button type="button" class="nb box ic1" data-lvn="${i}" aria-label="Jeter">${svgI('i-trash', 18)}</button></form>`).join('')}
    ${lost.map(t => op(t, `<div class="acts"><button class="cta alt" data-lvk="${esc(t.id)}">Garder</button><button class="cta alt" data-lvx="${esc(t.id)}">Supprimer</button></div>`)).join('')}
    ${rest.map(t => op(t)).join('')}
    ${on && !old ? (L.length || todo.length ? `<details class="akd"><summary>Réglage de l'iPhone${svgI('i-r', 18)}</summary>${steps}</details>` : steps) : ''}
    ${on ? `<p class="sm mut lvn">${old ? 'Il faut iOS 17 pour recevoir Apple Pay. Siri marche déjà.' : 'Apple Pay en magasin seulement, pas en ligne.'} « Dis Siri, note une dépense dans Budget perso »</p>` : ''}`,
    'Paiements en direct',
  );
  const again = () => (closeSheet(true), liveSheet());
  if ($('lvT'))
    $('lvT').onchange = async e => {
      const box = e.currentTarget;
      if (!box.checked) await liveDrain();
      if (!(await phoneSwitch('live', box.checked))) toast("L'iPhone n'a pas pu l'activer");
      again();
      if (view === 'reglages') renderSet();
    };
  placeWire(again);
  if ($('lvV'))
    $('lvV').onclick = () => {
      toast('Regarde en haut de ton écran');
      nativeApp.tell('roast').catch(() => {});
    };
  if ($('lvO')) $('lvO').onclick = () => nativeApp.tell('go', 'shortcuts://').catch(() => {});
  sh.querySelectorAll('.lvq').forEach(
    f =>
      (f.onsubmit = e => {
        e.preventDefault();
        const v = Math.abs(cents(f.querySelector('input').value) || 0),
          a = todo[+f.dataset.i];
        if (!v) return f.querySelector('input').focus();
        TX.push(liveOp(a, v, a.merchant || a.text || NONAME));
        S.liveTodo = todo.filter(x => x !== a);
        liveDone();
        again();
      }),
  );
  const on1 = (k, fn) =>
    sh.querySelectorAll(`[data-${k}]`).forEach(
      b =>
        (b.onclick = () => {
          fn(b.dataset[k]);
          liveDone();
          again();
        }),
    );
  on1('lvn', i => (S.liveTodo = todo.filter((_, j) => j !== +i)));
  on1('lvk', id => {
    const t = BYID.get(id);
    t.live.kept = true;
    t.edited = Date.now();
  });
  on1('lvx', id => trashTx([id]));
  sh.querySelectorAll('[data-lvd]').forEach(
    b =>
      (b.onclick = () => {
        closeSheet(true);
        openDetail(b.dataset.lvd);
      }),
  );
}
function liveDone() {
  reindex();
  _ba = null;
  save();
  render();
  buzz(8);
}
