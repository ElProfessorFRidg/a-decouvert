// « Écrire » : une ligne pour noter, demander, régler ou ouvrir. La réponse vient pendant la frappe.
function quickAdd(...R) {
  demoEnd();
  const made = R.map(r => {
    const amt = Math.round(r.amount * 100);
    return E.derive({
      id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      src: 'manuel',
      lbl: r.label,
      amt,
      ud: `${r.date}T${r.time || '12:00'}`,
      created: Date.now(),
      cat: r.cat || 'a_classer',
      userCat: false,
      csrc: r.cat ? 'dictionnaire' : 'aucun',
      conf: r.cat ? 0.9 : 0,
      ...(r.cash && { acct: 'cash' }),
      ...(r.part != null && { part: Math.round(r.part * 100) }),
    });
  });
  TX.push(...made);
  reindex();
  const owed = made.map((t, i) => dueSaidIn(t, R[i])).filter(Boolean),
    [t] = made;
  if (made.some(x => x.amt > 0 || x.cat === 'vir_pote')) autoLink();
  S.wiped = false;
  save();
  render();
  buzz([6, 30, 10]);
  const say = made.length > 1 ? `${made.length} opérations notées` : `${R[0].label}, ${fms(t.amt)}`;
  toast((made.length < 2 && vanAdd(t)) || say, {
    label: 'Annuler',
    fn: () => {
      TX = TX.filter(x => !made.includes(x));
      if (owed.length) S.dus = dusOf().filter(d => !owed.includes(d));
      reindex();
      R.forEach(r => r.plan && delete r.plan.done);
      save();
      render();
    },
  });
  return t;
}
const merNames = () => {
  const n = {};
  TX.forEach(t => t.amt < 0 && !isTr(t.cat) && (n[disp(t)] = (n[disp(t)] || 0) + 1));
  return Object.entries(n)
    .sort((a, b) => b[1] - a[1])
    .map(x => x[0]);
};
// « 12 kebab en liquide » : la même phrase dit combien et comment.
function readMore(text, r) {
  const n = plain(text);
  if (r.side) r.cash = r.side === 'cash';
  else if (/\b(?:liquide|especes|cash)\b|\ben (?:billets?|pieces)\b/.test(n)) {
    r.cash = true;
    r.label =
      r.label
        .replace(/\b(?:en\s+)?(?:liquide|esp[eè]ces|cash)\b|\ben (?:billets?|pi[eè]ces)\b/gi, '')
        .replace(/\s+/g, ' ')
        .replace(/^[\s,]+|[\s,]+$/g, '')
        .replace(/^(?:de\s+|d['’])/i, '')
        .replace(/^./, c => c.toUpperCase()) || 'Espèces';
  }
  return r;
}
// La dépense dont parle « Paul me doit 12 resto » : celle du mot dit, sinon celle d'aujourd'hui.
const wrDue = c => {
  const t = c.v > 0 && (c.why ? dueOn(c.why, 0, 14) : dueOn('', 0, 1, true));
  return t && -t.amt >= c.v ? t : null;
};
let wrNames = [],
  wrC = null;
function writeSheet(q = '') {
  wrNames = merNames();
  const top = wrNames[0],
    s = stats(0),
    g = Object.entries(s.sp.m).sort((a, b) => b[1] - a[1])[0]?.[0],
    lm = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1).toLocaleDateString(
      'fr-FR',
      { month: 'long' },
    ),
    ideas = [
      'je peux 30 ?',
      `sortie ${Math.max(5, Math.round((nightUsual() || 2500) / 500) * 5)}`,
      `${pals()[0] || 'Lucas'} me doit 12`,
      jobsOf().length ? 'boulot samedi 14h-20h' : '',
      g && g !== 'a_classer' ? `combien en ${grpN(g).toLowerCase()} en ${lm}` : '',
      top || '',
      'plus grosse dépense du mois',
      g && g !== 'a_classer'
        ? `budget ${grpN(g).toLowerCase()} ${Math.max(20, Math.ceil((s.sp.m[g] / 100) * 0.12) * 10)}`
        : '',
      'où part mon argent',
      ...(canQ()
        ? ['pourquoi je dépense plus ce mois-ci ?', 'où je peux gratter 50 € par mois ?']
        : []),
    ].filter(Boolean);
  openSheet(
    `<div class="wrt"><div class="wri"><input id="wrQ" type="text" enterkeyhint="go" autocomplete="off" autocapitalize="off" placeholder="kebab 8,50" aria-label="Écris une dépense, un prix ou une question"><button class="wrx" data-close aria-label="Fermer">${svgI('i-x', 20)}</button></div><div id="wrA" aria-live="polite"></div><div class="wrg" id="wrS">${ideas.map(x => `<button data-wq="${esc(x)}">${esc(x)}</button>`).join('')}</div><div class="acts"><button class="cta alt" data-act="import">${svgI('i-up', 20)}Importer</button><button class="cta alt" data-act="add">${svgI('i-plus', 20)}En détail</button></div></div>`,
    'Écrire',
  );
  const i = $('wrQ');
  i.value = q;
  i.oninput = () => wrDraw(i.value);
  i.onkeydown = e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      wrRun(i.value);
    }
  };
  $('wrS').onclick = e => {
    const b = e.target.closest('[data-wq]');
    if (!b) return;
    i.value = b.dataset.wq;
    wrDraw(i.value);
  };
  $('wrA').onclick = wrTap;
  wrDraw(q);
  setTimeout(() => kbFocus(i), 60);
}
const goBtn = (label, a = '') => `<button class="cta" data-wgo ${a}>${esc(label)}</button>`;
function wrDraw(q) {
  const c = (wrC = readBar(q, { names: wrNames })),
    fit = qFit(q, c),
    box = $('wrA');
  $('wrQ').classList.toggle('long', q.length > 16);
  $('wrS').hidden = !!c;
  if (!c) return (box.innerHTML = '');
  // Une vraie question que l'app ne sait pas lire seule va droit à Claude
  if (fit === 'claude') {
    wrC = { k: 'claude' };
    const n = c.k === 'search' ? TX.filter(t => E.searchFn(c.q)(t, hay(t))).length : 0;
    return (box.innerHTML = `<div class="acts">${goBtn('Demander à Claude')}${n ? `<button class="cta alt" data-wsearch>Chercher, ${n} opération${n > 1 ? 's' : ''}</button>` : ''}</div>`);
  }
  box.innerHTML = {
    can: () => {
      const r = canBuy(c.v, c.name),
        [w, t] = CANW[r.k];
      return `<div class="wrc t-${t}"><b class="num">${w}</b><span>${r.k === 'non' ? (r.when ? `pas avant le ${esc(dNear(r.when))}` : r.base ? `déjà sous ${esc(f0(r.floor))} le ${esc(dNear(r.under))}` : `il manque ${esc(f0(r.short))}`) : `${esc(f0(Math.max(0, r.after)))} par jour ensuite`}</span></div><div class="acts">${goBtn('Voir en grand')}</div>`;
    },
    add: () => {
      const L = sayAll(q),
        one = r =>
          `<div class="wrl">${r.cat ? catI(r.cat, 26) : svgI('i-plus', 26)}<span class="sp"><b>${esc(r.label || 'Dépense')}</b><small>${esc([r.cat ? CAT[r.cat].n : 'à trier', r.date === mToday() ? "aujourd'hui" : dShort(r.date), r.cash ? 'espèces' : '', r.due ? (r.due.v > 0 ? `${r.due.who} te doit` : `tu dois à ${r.due.who}`) : ''].filter(Boolean).join(', '))}</small></span><b class="num ${r.amount > 0 ? 'pos' : ''}">${esc(fms(Math.round(r.amount * 100)))}</b></div>`;
      return `${L.map(one).join('')}<div class="acts">${goBtn(L.length > 1 ? `Noter les ${L.length}` : 'Noter')}</div>`;
    },
    budget: () =>
      `<div class="wrl">${c.g ? grpI(c.g, 26) : svgI('i-target', 26)}<span class="sp"><b>${esc(c.g ? GROUPS[c.g][0] : 'Budget du mois')}</b><small>${c.g ? (envOf(c.g) ? `${esc(f0(envOf(c.g)))} aujourd'hui` : 'pas encore de part') : `${esc(f0(stats(0).dispo))} aujourd'hui${S.autoBud?.on ? ', coupe le budget auto' : ''}`}</small></span><b class="num">${esc(f0(c.v))}</b></div><div class="acts">${goBtn('Régler')}</div>`,
    night: () =>
      `<div class="wrl">${svgI('g-soiree', 26)}<span class="sp"><b>Ce soir</b><small>${nightNow() ? `${esc(f0(nightNow().amt))} aujourd'hui` : 'la somme de ta sortie'}</small></span><b class="num">${esc(f0(c.v))}</b></div><div class="acts">${goBtn("C'est parti")}</div>`,
    shift: () => {
      const j = jobsOf()[0];
      return `<div class="wrl">${grpI('travail', 26)}<span class="sp"><b>${esc(cap(dLong(c.s.d)))}</b><small>${esc(hSpan(c.s))}, ${esc(hDur(shiftMin(c.s)))}</small></span>${j ? `<b class="num pos">${esc(f0(shiftCents({ ...c.s, j: j.id })))}</b>` : ''}</div><div class="acts">${goBtn(j ? 'Poser' : "Régler mon prix de l'heure")}</div>`;
    },
    due: () => {
      const t = wrDue(c);
      return `<div class="wrl">${svgI('i-user', 26)}<span class="sp"><b>${esc(c.v > 0 ? `${c.who} te doit` : `Tu dois à ${c.who}`)}</b><small>${esc(t ? `sur ${disp(t)}, ${dNear(t.d)}` : c.why || "aujourd'hui")}</small></span><b class="num ${c.v > 0 ? 'pos' : 'neg'}">${esc(fm(Math.abs(c.v)))}</b></div><div class="acts">${goBtn('Noter')}</div>`;
    },
    cut: () => {
      const t = BYID.get(c.id);
      if (!t)
        return `<div class="wrl">${svgI('i-user', 26)}<span class="sp"><b>Aucune dépense${c.v ? ` de ${esc(fx(c.v))}` : ''} ces deux semaines</b></span></div>`;
      return `<div class="wrl">${catI(t.cat, 26)}<span class="sp"><b>${esc(disp(t))}</b><small>avec ${esc(c.who.join(', '))}</small></span><b class="num">${esc(fm(Math.floor(-t.amt / (c.who.length + 1))))}</b><small>chacun</small></div><div class="acts">${goBtn('Partager')}</div>`;
    },
    goal: () =>
      `<div class="wrl">${svgI('i-flag', 26)}<span class="sp"><b>${esc(cap(c.name || 'Objectif'))}</b><small>objectif</small></span><b class="num">${esc(f0(c.v))}</b></div><div class="acts">${goBtn('Créer')}</div>`,
    open: () =>
      `<div class="acts">${goBtn('Ouvrir ' + (c.to.startsWith('act:') ? q.trim() : (VIEWS[c.to] || q).toLowerCase()))}</div>`,
    merchant: () => {
      const m = merchantData(c.name);
      return m
        ? `<button class="wrl" data-wgo>${catI(m.cat, 26)}<span class="sp"><b>${esc(m.name)}</b><small>${m.n} fois, dernière fois ${esc(dShort(m.last))}</small></span><b class="num">${esc(f0(m.tot))}</b></button>`
        : '';
    },
    ask: () => askHTML(c),
    search: () => {
      const f = E.searchFn(c.q),
        n = TX.filter(t => f(t, hay(t))).length;
      return `<div class="wrl">${svgI('i-search', 26)}<span class="sp"><b>${n} opération${n > 1 ? 's' : ''}</b><small>avec « ${esc(c.q)} »</small></span></div><div class="acts">${goBtn('Chercher')}</div>`;
    },
  }[c.k]();
  if (fit)
    box.insertAdjacentHTML(
      'beforeend',
      `<button class="lnk wrk" data-wask>${svgI('i-spark', 18)}Demander plutôt à Claude</button>`,
    );
}
function askHTML(c) {
  const r = askRun(c),
    mTop = Math.max(1, ...r.months.map(x => x.v)),
    day = d => dLong(d);
  if (!r.n && c.op !== 'last')
    return `<div class="wra"><b class="num">${bigN(0)}</b><p>${esc(r.name)} ${esc(r.say)} : rien du tout.</p></div>`;
  let big = bigN(r.tot),
    say = `${r.name} ${r.say}, ${r.n} fois.`;
  if (r.op === 'count') {
    big = String(r.n);
    say = `fois, ${c.mer ? r.name : r.name.toLowerCase()} ${r.say}. ${f0(r.tot)} en tout.`;
  } else if (r.op === 'last') {
    if (!r.last) return `<div class="wra"><p>${esc(r.name)} : jamais.</p></div>`;
    const n = E.dayDiff(mToday(), r.last.t.d);
    big = n <= 0 ? 'Auj.' : n === 1 ? 'Hier' : `${n} j`;
    say = `${disp(r.last.t)}, ${day(r.last.t.d)}, ${fm(r.last.v)}.`;
  } else if (r.op === 'max') {
    big = bigN(r.max.v);
    say = `${disp(r.max.t)}, ${day(r.max.t.d)}.`;
  } else if (r.op === 'avg') {
    big = bigN(r.avg);
    say = `en moyenne par fois, ${f0(r.perWeek)} par semaine. ${r.name} ${r.say}.`;
  }
  const d = r.was != null && r.op === 'sum' ? r.tot - r.was : null;
  return `<div class="wra"><b class="num">${big}</b><p>${esc(say)}${d != null && Math.abs(d) >= 100 ? ` <b class="${d > 0 ? 'neg' : 'pos'}">${d > 0 ? '+' : '−'}${esc(f0(Math.abs(d)))}</b> face à la période d'avant.` : ''}</p>
  ${r.top.length > 1 ? `<div class="wrt5">${r.top.map(x => `<button data-wm="${esc(x.name)}"><span>${esc(x.name)}</span><i style="width:${Math.round((100 * x.v) / r.top[0].v)}%"></i><b class="num">${esc(f0(x.v))}</b></button>`).join('')}</div>` : r.months.length > 2 && r.op !== 'last' && r.op !== 'max' ? `<div class="fmon">${r.months.map(x => `<span><b>${x.v ? esc(f0(x.v).replace(/\s*€/, '')) : ''}</b><i style="height:${Math.max(3, Math.round((56 * x.v) / mTop))}px" class="${x.v ? '' : 'z'}"></i><small>${esc(E.pYMD(x.k).toLocaleDateString('fr-FR', { month: 'short' }).replace('.', ''))}</small></span>`).join('')}</div>` : ''}</div>
  <div class="acts">${goBtn(r.op === 'max' || r.op === 'last' ? "Voir l'opération" : `Voir les ${r.n} opérations`)}</div>`;
}
function wrTap(e) {
  const m = e.target.closest('[data-wm]');
  if (m) {
    closeSheet(true);
    goTo(pageOf('fiche', m.dataset.wm));
  } else if (e.target.closest('[data-wask]')) {
    const q = $('wrQ').value;
    closeSheet(true);
    askGo(q);
  } else if (e.target.closest('[data-wsearch]')) {
    const q = $('wrQ').value.trim();
    closeSheet(true);
    showList({ q, period: 'all' });
  } else if (e.target.closest('[data-wgo]')) wrRun($('wrQ').value);
}
function wrRun(q) {
  const c = wrC || readBar(q, { names: wrNames });
  if (!c) return;
  const out = h => {
    closeSheet(true);
    if (h) goTo(h);
  };
  if (c.k === 'claude') {
    out();
    return askGo(q);
  }
  if (c.k === 'can') return out(pageOf('jepeux', c.v + (c.name ? '|' + c.name : '')));
  if (c.k === 'merchant') return out(pageOf('fiche', c.name));
  if (c.k === 'open') {
    out();
    return phoneGo(c.to);
  }
  if (c.k === 'add') {
    const L = sayAll(q);
    out();
    quickAdd(...L.map(r => ({ ...r, label: r.label || 'Dépense' })));
    return;
  }
  if (c.k === 'shift') {
    out('boulot');
    if (!jobsOf().length) return;
    const add = shiftAdd([c.s]);
    save();
    render();
    buzz([6, 30, 10]);
    return shiftToast(add, 1 - add.length);
  }
  if (c.k === 'due') {
    const t = wrDue(c),
      d = dueAdd(c.who, c.v, { ...(c.why && { why: c.why }), ...(t && { tx: t.id }) });
    out();
    dueLink();
    dueDone();
    buzz([6, 30, 10]);
    return toast(`${c.v > 0 ? `${c.who} te doit` : `Tu dois à ${c.who}`} ${fx(Math.abs(c.v))}`, {
      label: 'Annuler',
      fn: () => {
        S.dus = dusOf().filter(x => x !== d);
        dueDone();
      },
    });
  }
  if (c.k === 'cut') {
    if (!c.id) return;
    closeSheet(true);
    return shareSheet(c.id, c.who);
  }
  if (c.k === 'night') {
    nightStart(c.v);
    return out('sortie');
  }
  if (c.k === 'budget') {
    out();
    return budSet(c.g, c.v);
  }
  if (c.k === 'goal') {
    out();
    return goalSheet(-1, { n: cap(c.name || ''), t: c.v });
  }
  if (c.k === 'search') {
    out();
    return showList({ q: c.q, period: 'all' });
  }
  const r = askRun(c),
    one = r.op === 'max' ? r.max?.t : r.op === 'last' ? r.last?.t : null;
  out();
  if (one) return openDetail(one.id);
  showList({
    period: r.from ? 'custom' : 'all',
    from: r.from,
    to: r.from ? r.to : '',
    type: 'out',
    ...(c.cats ? { cat: c.cats.join(',') } : {}),
    q: c.mer || c.word || '',
  });
}
// Un budget réglé d'une phrase, d'un curseur ou sur le conseil de Claude, toujours annulable.
function budSet(g, v) {
  const snap = JSON.stringify([S.bud, S.budLock, S.budget, S.autoBud]);
  if (g) (S.autoBud?.on ? S.budLock || (S.budLock = {}) : S.bud)[g] = v;
  else if (mtK() === 'conseil') S.autoBud = { ...S.autoBud, o: { ...S.autoBud.o, conseil: v } };
  else {
    // Le budget auto calcule son propre total : un montant fixé le remplace, avec les mêmes parts
    if (S.autoBud?.on) {
      S.bud = { ...budAuto().env };
      S.autoBud = { ...S.autoBud, on: false };
    }
    S.budget = v;
  }
  _ba = null;
  save();
  render();
  toast(`${g ? grpN(g) : 'Budget du mois'} : ${f0(v)}`, {
    label: 'Annuler',
    fn: () => {
      const o = JSON.parse(snap);
      ['bud', 'budLock', 'budget', 'autoBud'].forEach((k, i) =>
        o[i] == null ? delete S[k] : (S[k] = o[i]),
      );
      _ba = null;
      save();
      render();
    },
  });
}
