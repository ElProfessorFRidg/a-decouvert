// L'accueil : une couleur, un chiffre, une seule chose à faire. Tout le reste de l'ancien accueil
// attend dans « Plus de détails ». L'ancien se remet dans Réglages.
const frontOn = () => !bill() && S.home !== 'avant',
  // L'exemple et les alertes gardent l'en-tête au-dessus d'eux
  frontFull = () => frontOn() && !demo && !fresh();

/** L'argent vraiment là, jusqu'à la prochaine grosse rentrée si elle est connue. */
function frontCash(s) {
  const n = demo ? null : balNow();
  if (!n) return null;
  const pocket = S.bal.acct === 'cash' ? 0 : Math.max(0, wallet().bal),
    up = untilPay();
  if (up)
    return {
      bank: n.v,
      pocket,
      due: up.out - up.inn,
      keep: S.floor || 0,
      v: up.left + pocket,
      to: up.pay.k,
      pay: true,
    };
  const from = dueFromBal(dkey(new Date())),
    due = s.upL
      .filter(o => o.d >= from && !offBank(o.s))
      .reduce((x, o) => x + (o.s.exp ?? o.s.amt), 0);
  return { bank: n.v, pocket, due, keep: 0, v: n.v + pocket - due, to: s.bs, pay: false };
}
/** Ce que dit le haut de l'accueil : le chiffre, sa couleur et ses mots. */
function frontFace(s) {
  if (!s.live) return { v: Math.max(0, s.rav), over: s.rav < 0, tone: s.rav < 0 ? 'r' : 'b' };
  const F = mtFace(s),
    today = dkey(new Date()),
    end = dataEnd(),
    late = !demo && end ? E.dayDiff(today, end) : 0,
    old = late >= 7;
  if (F || s.roll) {
    const v = F ? F.left : s.rav,
      over = v < 0,
      n = F?.still || demo || over ? null : balNow(),
      pocket = n && S.bal.acct !== 'cash' ? Math.max(0, wallet().bal) : 0;
    return {
      F,
      // « Moins qu'en novembre » compare : l'écart se lit même quand il est mauvais
      v: Math.abs(v),
      over,
      old: old && !over ? end : '',
      note: n && n.v + pocket < v ? `mais ${f0(n.v + pocket)} sur toi en tout` : '',
      tone: over ? 'r' : old ? 'g' : F && !F.still && (F.r > 0.85 || s.rav < 0) ? 'y' : 'b',
    };
  }
  const m = frontCash(s),
    byCash = !!m && m.v < s.rav,
    left = byCash ? m.v : s.rav,
    to = byCash ? m.to : s.bs,
    days = Math.max(1, E.dayDiff(to, today)),
    out = Math.max(0, mtLife(s, today, ymd(addD(new Date(), 1))).v),
    pace = s.pace?.n || 0,
    // Au rythme habituel jusqu'à la fin, sans recompter ce qui est déjà parti aujourd'hui
    ends = left - pace * (days - 1) - Math.max(0, pace - out);
  return {
    m,
    byCash,
    left,
    v: Math.max(0, left),
    over: left < 0,
    old: old && left > 0 ? end : '',
    to,
    pay: byCash && m.pay,
    days,
    out,
    pace,
    rest: ends,
    tone: left <= 0 ? 'r' : old ? 'g' : pace && ends < 0 ? 'y' : 'b',
  };
}
function frontSay(s, f) {
  const bar = (r, l, x) =>
      `<div class="fjour"><p><b>${l}</b><span>${x}</span></p><span><i style="width:${(100 * clamp01(r)).toFixed(1)}%"></i></span></div>`,
    row = (l, x) => `<p><span>${l}</span><b>${x}</b></p>`,
    note = f.note ? `<p class="fsub">${esc(f.note)}</p>` : '';
  if (!s.live)
    return `<p class="fsub">${f.over ? `${esc(f0(-s.rav))} de trop` : `restés sur ${esc(f0(s.dispo))}`}</p>`;
  if (f.F)
    return `<p class="fsub">${esc(f.F.t)}</p><p class="fsub2">${f.F.sub}</p>${note}${f.F.r == null ? '' : bar(f.F.r, esc(f.F.l), esc(f.F.rr))}`;
  if (s.roll)
    return `<p class="fsub">${f.over ? 'de trop sur ton dernier mois' : 'à dépenser, sur ton dernier mois'}</p>${note}`;
  const until = f.pay ? `ta paie du ${dSay(f.to)}` : `au ${dSay(dkey(addD(E.pYMD(f.to), -1)))}`;
  if (f.left <= 0) {
    const x = f0(-f.left),
      n = `encore ${f.days} jour${f.days > 1 ? 's' : ''}`;
    return `<p class="fsub">${f.left > -50 ? `Plus rien, ${n}` : `${f.byCash ? `Il manque ${esc(x)}` : `${esc(x)} de trop`}, ${n}`}</p>`;
  }
  if (f.old) return `<p class="fsub">à dépenser, compté le ${esc(dSay(f.old))}</p>`;
  const when = f.days === 1 ? "jusqu'à ce soir" : `jusqu'${f.pay ? 'à ' : ''}${esc(until)}`,
    // Un montant par jour n'aide que s'il oblige à ralentir
    pace =
      !f.pace || f.days === 1
        ? ''
        : f.rest < 0
          ? row('Pour tenir', `${esc(f0(f.left / f.days))} par jour, pas ${esc(f0(f.pace))}`)
          : row(
              `À ton rythme, ${f.pay ? 'avant la paie' : 'fin du mois'}`,
              `≈ ${esc(f0(f.rest < 10000 ? f.rest : Math.round(f.rest / 1000) * 1000))}`,
            ),
    out = f.out ? row("Dépensé aujourd'hui", esc(f0(f.out))) : '';
  return `<p class="fsub">${f.days === 1 && !f.pay ? 'restent ce mois-ci, nouveau budget demain' : `à dépenser ${when}`}</p>${out || pace ? `<div class="fjour frow">${out}${pace}</div>` : ''}`;
}
/** La chose à faire, une seule : la plus pressée. */
function frontTodo(s) {
  const n = TX.filter(t => toCheck(t) && !t.userCat).length,
    tr = trialSoon(),
    li = S.imports.filter(m => m.status !== 'annulé').at(-1),
    ago = li ? Math.floor((Date.now() - li.at) / DAY) : 0,
    late = dataEnd() ? E.dayDiff(dkey(new Date()), dataEnd()) : 0,
    row = (a, ic, t, x) =>
      `<button class="ftodo" ${a}><span class="fic"><svg class="i"><use href="#${ic}"/></svg></span><span class="sp"><b>${esc(t)}</b><small>${esc(x)}</small></span><svg class="i"><use href="#i-r"/></svg></button>`;
  if (tr)
    return row(
      'data-goto="abonnements"',
      'i-repeat',
      `Essai ${tr.name} bientôt payant`,
      `${fm(tr.amt)} le ${dNear(ymd(tr.next))}`,
    );
  if (S.held.length)
    return row(
      'data-goto="imports"',
      'i-in',
      `${S.held.length} ligne${S.held.length > 1 ? 's' : ''} à vérifier`,
      'Dans ton dernier import',
    );
  if (ago >= 7 && late >= 7 && !demo)
    return row('data-act="import"', 'i-in', `Rien depuis ${late} jours`, 'Importer le relevé');
  if (n) {
    const L = TX.filter(t => toCheck(t) && !t.userCat).sort((a, b) => b.d.localeCompare(a.d));
    return row(
      'data-goto="trier"',
      'i-flag',
      `${n} opération${n > 1 ? 's' : ''} à ranger`,
      disp(L[0]) + (n > 1 ? ` et ${n - 1} autre${n > 2 ? 's' : ''}` : ''),
    );
  }
  if (!demo && !S.bal)
    return row('data-act="bal"', 'i-bank', 'Ajouter mon solde', 'Pour ne jamais promettre trop');
  return '';
}
function frontHero(s, f) {
  const past = !s.live,
    name =
      s.roll || s.a.getDate() === 1
        ? cap(periodName(s))
        : `${dShort(s.as)} → ${dShort(dkey(addD(s.b, -1)))}`,
    arrow = (d, ic, l, ok) =>
      `<button data-mo="${d}" aria-label="${l}" ${ok ? '' : 'disabled'}><svg class="i"><use href="#${ic}"/></svg></button>`,
    num = f0(f.v).replace(/\s*€/, ''),
    red = f.tone === 'r' && !f.F?.still;
  return `<section class="front t-${f.tone}"><div class="ftop"><button class="fmon" data-act="period">${esc(name)}<svg class="i"><use href="#i-down"/></svg></button>${s.roll ? '' : arrow(-1, 'i-l', 'Mois précédent', homeCan(-1)) + arrow(1, 'i-r', 'Mois suivant', past)}</div>
   <button class="fnum${num.length > 5 ? ' xl' : num.length > 3 ? ' lg' : ''}" data-front="why" aria-label="${esc(f0(f.v))}, voir le calcul"><span class="hv">${esc(num)}</span><i>€</i></button>
   ${frontSay(s, f)}<div class="fvan"></div>${past ? '' : red ? '<button class="fgo" data-front="where">Où c\'est passé ?</button>' : '<button class="fgo" data-goto="jepeux">Je peux l\'acheter ?</button>'}</section>`;
}
const frontRows = {
  slip(s) {
    const L = budAlerts(s).slice(0, 3);
    return L.length
      ? `<div class="card fsec"><h3>Ça dérape</h3>${L.map(a => {
          const bad = a.v > a.b;
          return `<button class="fcat" data-go="g:${esc(a.g)}">${icon(a.g, 's')}<span class="sp"><span class="fln"><b>${esc(GROUPS[a.g][0])}</b><b class="tn${bad ? ' neg' : ''}">${bad ? `${esc(f0(a.v - a.b))} de trop` : `reste ${esc(f0(a.b - a.v))}`}</b></span><span class="fbr"><i class="${bad ? 'bad' : ''}" style="width:${(100 * clamp01(a.r)).toFixed(1)}%"></i></span></span></button>`;
        }).join('')}</div>`
      : '';
  },
  last() {
    const L = refGroups(
      TX.filter(t => !t.demo || demo)
        .slice()
        .sort((a, b) => b.d.localeCompare(a.d) || b.id.localeCompare(a.id)),
    ).slice(0, 3);
    return L.length
      ? `<div class="card fsec flast"><div class="row"><h3 class="sp">Dernières opérations</h3><a class="fall" href="#operations">Tout voir</a></div><div class="list">${L.map(t => rowHTML(t, lastImpId())).join('')}</div></div>`
      : '';
  },
  up(s) {
    const L = s.upL.slice().sort((a, b) => a.d - b.d),
      today = dkey(new Date());
    return L.length
      ? `<div class="card fsec"><div class="row"><h3 class="sp">Va tomber</h3><span class="sm mut">${esc(f0(s.up))} déjà retirés</span></div>${L.slice(
          0,
          3,
        )
          .map(
            o =>
              `<button class="fcat" data-goto="abonnements">${icon(grp(o.s.cat) || 'abo', 's')}<span class="sp"><b>${esc(o.s.name)}</b><small>${esc((ymd(o.d) < today ? 'attendu le ' : 'le ') + dSay(ymd(o.d)))}${o.s.status !== 'confirmé' ? ', estimé' : ''}</small></span><b class="tn">−${esc(fm(o.s.amt))}</b></button>`,
          )
          .join(
            '',
          )}${L.length > 3 ? `<a class="fmore" href="#calendrier">Encore ${L.length - 3}</a>` : ''}</div>`
      : '';
  },
};
function renderFront() {
  const d = $('dash'),
    s = stats(homeOff),
    f = frontFace(s),
    entering = dashIn;
  dashIn = booting;
  renderDash0();
  if (s.live)
    try {
      dashExtras(d);
    } catch (e) {
      console.error(e);
    }
  d.insertAdjacentHTML('beforeend', dashCards(s));
  const top = document.createElement('div');
  top.innerHTML = frontHero(s, f);
  if (s.live) {
    vanBar(top.querySelector('.fvan'));
    const l = document.createElement('div'),
      live = !demo && liveBar(l);
    top.insertAdjacentHTML('beforeend', live ? l.innerHTML : frontTodo(s));
    top.append(...d.querySelectorAll(':scope > .mts'));
    const R = f.tone === 'y' || f.tone === 'r' ? ['slip', 'last', 'up'] : ['last', 'slip', 'up'];
    top.insertAdjacentHTML('beforeend', R.map(k => frontRows[k](s)).join('') + quizCard());
    top.append(...d.querySelectorAll(':scope > .recap'));
    // Dits plus haut, en mieux
    d.querySelectorAll(
      ':scope > :is(.alrt, .cta, .rmd[data-act="import"], .dk:not(.wide))',
    ).forEach(e => e.remove());
  }
  d.querySelectorAll(':scope > :is(.mnav, .hero)').forEach(e => e.remove());
  if (s.live) {
    top.insertAdjacentHTML(
      'beforeend',
      fold('accueil', 'Plus de détails', '<div class="dash"></div>', 'homef'),
    );
    top.lastElementChild.lastElementChild.append(...d.children);
    if (!demo)
      top.lastElementChild.lastElementChild.insertAdjacentHTML(
        'beforeend',
        `<button class="rmd" data-act="import">${icon('transferts', 's')}<span class="sp"><b>Importer un relevé</b></span><svg class="i"><use href="#i-up"/></svg></button>`,
      );
  }
  d.prepend(...top.children);
  if (peeking) return;
  document.documentElement.dataset.accueil = frontFull() ? f.tone : 'n';
  frontHead(view);
  frontTop();
  requestAnimationFrame(() => odoTrack(d, entering));
}
/** L'accueil porte son titre dans sa couleur : l'en-tête de page s'efface. */
function frontHead(v) {
  SW_TOP().classList.toggle('nohd', v === 'accueil' && frontFull());
}
function frontOff() {
  delete document.documentElement.dataset.accueil;
  frontHead(view);
}
/** Derrière l'heure : la couleur du bloc tant qu'il est dessous, puis le fond de la page. */
function frontTop() {
  const h = view === 'accueil' && $('dash').querySelector('.front');
  if (h)
    document.documentElement.classList.toggle(
      'fpast',
      h.getBoundingClientRect().bottom < safeTop() + 20,
    );
}
const safeTop = () => parseFloat(getComputedStyle(document.body, '::before').height) || 0;
addEventListener('scroll', frontTop, { passive: true });

function frontWhy() {
  const s = stats(homeOff),
    f = s.live ? frontFace(s) : {};
  if (!f.m) return budHow(homeOff);
  const m = f.m,
    line = (n, v) => `<span>${n}<em class="tn">${esc(fm(v))}</em></span>`;
  openSheet(
    `${HEAD(`D'où sortent ces ${esc(f0(f.v))}`)}<div class="fwhy"><div class="${f.byCash ? 'on' : ''}"><b>Ton argent</b>${line('Compte', m.bank)}${m.pocket ? line('Espèces', m.pocket) : ''}${m.due ? line(m.due > 0 ? 'Va tomber' : 'Va rentrer', -m.due) : ''}${m.keep ? line('Gardé', -m.keep) : ''}<strong class="tn">${esc(f0(m.v))}</strong></div><div class="${f.byCash ? '' : 'on'}"><b>Ton budget</b>${line('Prévu', s.dispo)}${line('Dépensé', -s.sp.tot)}${s.up ? line('Va tomber', -s.up) : ''}<strong class="tn">${esc(f0(s.rav))}</strong></div></div><p class="mut">On garde le plus petit des deux.${m.pay ? ` Ton argent doit tenir jusqu'à ta paie du ${esc(dSay(m.to))}.` : ''}</p><button class="wide" data-fhow>Comment ton budget est calculé</button>`,
    'Le calcul',
  );
  sh.querySelector('[data-fhow]').onclick = () => budHow(homeOff);
}
function frontWhere() {
  const s = stats(0),
    L = Object.entries(s.sp.m)
      .filter(x => x[1] > 0)
      .sort((a, b) => b[1] - a[1]);
  openSheet(
    `${HEAD("Où c'est passé")}<div class="fwhere">${L.map(([g, v]) => {
      const b = envOf(g),
        bad = b && v > b;
      return `<button class="fcat" data-fgo="${esc(g)}">${icon(g, 's')}<span class="sp"><b>${esc(GROUPS[g][0])}</b><small>${b ? (bad ? `${esc(f0(v - b))} de trop` : `sur ${esc(f0(b))}`) : `${pct(v, s.sp.tot)} % de tes dépenses`}</small></span><b class="tn${bad ? ' neg' : ''}">${esc(f0(v))}</b></button>`;
    }).join('')}</div>`,
    "Où c'est passé",
  );
  sh.querySelectorAll('[data-fgo]').forEach(
    b =>
      (b.onclick = () => {
        closeSheet(true);
        showList({ cat: 'g:' + b.dataset.fgo, ...homeP(), type: 'out' });
      }),
  );
}
$('dash').addEventListener('click', e => {
  const b = e.target.closest('[data-front]');
  if (b) (b.dataset.front === 'why' ? frontWhy : frontWhere)();
});
