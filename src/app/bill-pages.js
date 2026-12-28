// On entre dans une part comme on zoome : groupe, catégorie, commerçant, opération.
const curOff = () => (mT ? offOf(mAt()) : 0);
const offName = off => {
  const p = period(off);
  return p.roll ? 'sur 30 jours' : 'en ' + p.a.toLocaleDateString('fr-FR', { month: 'long' });
};
const offRange = off => {
  const p = period(off);
  return { period: 'custom', from: p.as, to: ymd(addD(p.b, -1)) };
};
const partOk = x =>
  x === '+' || (x.startsWith('c:') ? Object.hasOwn(CAT, x.slice(2)) : Object.hasOwn(GROUPS, x));
function renderPart() {
  const v = $('v-part'),
    off = Math.min(0, curOff()),
    s = stats(off),
    one = subView.startsWith('c:') ? subView.slice(2) : '',
    rest = subView === '+',
    big = Object.keys(s.sp.m).sort((a, b) => s.sp.m[b] - s.sp.m[a]),
    g = one ? grp(one) : subView,
    inn = p => (one ? p.c === one : rest ? true : grp(p.c) === g),
    by = {},
    mer = {};
  let tot = 0;
  s.cur.forEach(t => {
    if (t.amt >= 0) return;
    parts(t).forEach(p => {
      if (!inn(p) || p.v >= 0 || isTr(p.c)) return;
      const k = rest ? 'g:' + grp(p.c) : p.c,
        m = disp(t);
      by[k] = (by[k] || 0) - p.v;
      const M = (mer[m] = mer[m] || { v: 0, n: 0, cat: p.c });
      M.v -= p.v;
      M.n++;
      tot -= p.v;
    });
  });
  const env = one || rest ? 0 : envOf(g),
    cats = Object.keys(by),
    deep = !!one || cats.length < 2,
    name = one ? CAT[one]?.n : rest ? 'Toutes les parts' : GROUPS[g]?.[0] || 'Divers',
    L = deep
      ? Object.entries(mer).map(([k, m]) => ({
          k: 'm:' + k,
          v: m.v,
          name: k,
          sub: `${m.n} fois`,
          icon: catI(m.cat, 22),
          c: 'spent gui',
          page: pageOf('fiche', k),
          say: `${k}, ${fm(m.v)}, ${m.n} fois`,
        }))
      : cats.map(k => {
          const grpOnly = k.startsWith('g:');
          return {
            k,
            v: by[k],
            name: grpOnly ? grpN(k.slice(2)) : CAT[k].n.split(',')[0],
            sub: grpOnly
              ? ''
              : Object.entries(mer)
                  .filter(x => x[1].cat === k)
                  .sort((a, b) => b[1].v - a[1].v)
                  .slice(0, 3)
                  .map(x => x[0])
                  .join(', '),
            icon: grpOnly ? grpI(k.slice(2)) : catI(k),
            c: 'spent gui',
            page: pageOf('part', grpOnly ? k.slice(2) : 'c:' + k),
            say: `${CAT[k]?.n || k}, ${fm(by[k])}`,
          };
        }),
    due =
      off || one || rest ? 0 : s.upL.reduce((x, o) => x + (grp(o.s.cat) === g ? o.s.amt : 0), 0),
    left = env - tot - due,
    pv = s.psp && !rest ? (one ? 0 : s.psp.m[g] || 0) : 0;
  const c = len0(tot);
  v.innerHTML = `${headB(backB(), `<button class="nb box" data-pl>Les opérations</button>`)}
   <h1 class="bt">${esc(name)}</h1>
   <div class="mhead"><b class="num" style="${bigS(c <= 3 ? 92 : 72)}">${bigN(tot)}</b><p><b>${esc(offName(off))}</b>${env ? `<br>sur ${esc(f0(env))}` : ''}${off === 0 && pv ? `<br><span class="mut">${esc(f0(pv))} à la même date avant</span>` : ''}</p></div>
   <div class="psurf" id="pS"></div>
   ${
     !one && !rest && off === 0
       ? `<div class="envr ${env && left < 0 ? 'bad' : env ? 'ok' : ''}"><span class="sp"><small>${env ? (left < 0 ? `${esc(f0(-left))} de trop sur sa part` : `encore ${esc(f0(left))} dans sa part${due ? `, ${esc(f0(due))} à payer` : ''}`) : "pas de part à part, c'est dans le libre"}</small><b class="num">${env ? bigN(env) : 'Aucune'}</b></span><button class="stq" data-ev="-1000" aria-label="10 € de moins" ${env ? '' : 'disabled'}>−</button><button class="stq" data-ev="1000" aria-label="10 € de plus">+</button></div><button class="lnk" data-eh>Comment c'est calculé${svgI('i-r', 18)}</button>`
       : ''
   }`;
  const paint = () => {
    const box = $('pS');
    if (!box) return;
    const W = box.clientWidth,
      n = L.length,
      H = Math.max(120, Math.min(440, n < 2 ? 150 : n < 4 ? 300 : 400, innerHeight - 250));
    box.style.height = H + 'px';
    pieces(
      box,
      layout(L, W, H, (l, x) => ({
        k: '+',
        v: x,
        name: 'Autres',
        sub: l
          .map(y => y.name)
          .slice(0, 4)
          .join(', '),
        c: 'spent gui',
        act: 'pl',
        say: `Autres, ${fm(x)}`,
      })).map(p => ({ ...p, html: tileHTML(p, 54) })),
    );
  };
  paint();
  v._list = () =>
    showList({
      ...offRange(off),
      type: 'out',
      ...(rest ? {} : { cat: one || 'g:' + g }),
    });
  v._env = d => {
    const at = S.autoBud?.on ? S.budLock || (S.budLock = {}) : S.bud;
    at[g] = Math.max(0, (env || Math.floor(tot / 1000) * 1000) + d);
    // En budget auto, enlever la valeur la rendrait au calcul : 0 € doit rester 0 €
    if (!at[g] && !S.autoBud?.on) delete at[g];
    _ba = null;
    save();
    render();
    buzz(5);
  };
  v._how = () => envHow(g);
  if (!tot) $('pS').innerHTML = '<p class="mut">Rien dépensé ici.</p>';
  if (!big.length) $('pS').style.height = 'auto';
}
$('v-part').addEventListener('click', e => {
  const v = $('v-part'),
    s = e.target.closest('[data-ev]');
  if (e.target.closest('[data-pl]') || e.target.closest('[data-act=pl]')) v._list();
  else if (s) v._env(+s.dataset.ev);
  else if (e.target.closest('[data-eh]')) v._how();
});

const WDAY = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
let ficAll = false,
  ficOf = '';
function renderFiche() {
  const v = $('v-fiche'),
    m = merchantData(subView);
  if (ficOf !== subView) {
    ficOf = subView;
    ficAll = false;
  }
  if (!m) {
    v.innerHTML = `${headB(backB())}<h1 class="bt">${esc(subView)}</h1><p class="mut">Aucune dépense chez ce commerçant.</p>`;
    return;
  }
  const last = m.L.slice(-6),
    top = Math.max(...last.map(t => -t.amt)),
    mTop = Math.max(...m.months.map(x => x.v), 1),
    span = Math.max(30, E.dayDiff(mToday(), m.first)),
    year = span >= 365 ? m.year : Math.round((m.tot / span) * 365),
    H = S.taux > 0 ? year / S.taux : 0,
    d = m.price,
    c = len0(m.tot),
    every =
      m.every == null
        ? ''
        : m.every < 1
          ? 'plusieurs fois par jour'
          : m.every === 1
            ? 'tous les jours'
            : `tous les ${m.every} jours`;
  v.innerHTML = `${headB(backB(), `<a class="nb" data-page="${pageOf('part', 'c:' + m.cat)}" role="button" tabindex="0">${catI(m.cat, 20)}${esc(CAT[m.cat]?.n.split(',')[0] || '')}</a>`)}
  <h1 class="bt">${esc(m.name)}</h1>
  <div class="num fhuge" style="${bigS(c <= 3 ? 116 : c <= 4 ? 92 : 72)}">${bigN(m.tot)}</div>
  <p class="fsay"><b>${m.n === 1 ? 'Une seule fois' : `${m.n} fois depuis ${esc(E.pYMD(m.first.slice(0, 10)).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }))}${every ? `, ${every}` : ''}${m.dow != null ? `, surtout le ${WDAY[m.dow]}` : ''}`}.</b><br><span class="mut">Dernière fois ${m.since <= 0 ? "aujourd'hui" : m.since === 1 ? 'hier' : `il y a ${m.since} jours`}, ${esc(fm(-m.L.at(-1).amt))}${m.rank && m.rank <= 10 ? `. ${m.rank === 1 ? 'Ton premier poste' : `Numéro ${m.rank} de tes dépenses`} sur un an` : ''}</span></p>
  ${
    last.length > 1
      ? `<div class="bh2"><h2>${d ? (d.to > d.from ? 'Ça augmente' : 'Ça baisse') : 'Derniers passages'}</h2>${d ? `<b class="${d.to > d.from ? 'neg' : 'pos'}">${d.to > d.from ? '+' : '−'}${esc(fm(Math.abs(d.to - d.from)))}</b>` : `<span class="mut">${esc(fm(m.avg))} en moyenne</span>`}</div>
  <div class="fbar">${last.map((t, i) => `<button data-op="${esc(t.id)}" class="${i === last.length - 1 ? 'on' : 'gui'}" aria-label="${esc(dLong(t.d))}, ${esc(fm(-t.amt))}"><span style="height:${Math.round(44 + (96 * -t.amt) / top)}px"><b class="num">${esc(-t.amt >= 10000 ? f0(-t.amt).replace(/\s*€/, '') : eur2(-t.amt))}</b></span><small>${esc(dShort(t.d))}</small></button>`).join('')}</div>`
      : ''
  }
  ${
    m.months.length > 2
      ? `<div class="bh2"><h2>Mois par mois</h2><span class="mut">${esc(f0(Math.round(m.months.reduce((x, y) => x + y.v, 0) / m.months.length)))} en moyenne</span></div><div class="fmon" role="img" aria-label="${esc(m.months.map(x => `${E.pYMD(x.k).toLocaleDateString('fr-FR', { month: 'long' })} ${f0(x.v)}`).join(', '))}">${m.months.map(x => `<span><b>${x.v ? esc(f0(x.v).replace(/\s*€/, '')) : ''}</b><i style="height:${Math.max(3, Math.round((74 * x.v) / mTop))}px" class="${x.v ? '' : 'z'}"></i><small>${esc(E.pYMD(x.k).toLocaleDateString('fr-FR', { month: 'narrow' }))}</small></span>`).join('')}</div>`
      : ''
  }
  ${H >= 1 && m.n > 2 ? `<p class="fjob">À ce rythme, un an ici c'est <b>${esc(f0(year))}</b>, soit <b>${Math.round(H)} h</b> de travail.</p>` : ''}
  <div class="acts">${m.sub ? `<a class="cta" href="#abonnements">Voir l'abonnement</a>` : `<button class="cta" data-fdefi="${esc(m.cat)}">Défi, ${m.every && m.every <= 5 ? 7 : 14} jours sans</button>`}${m.n > 2 || m.sub ? "<button class='cta alt' data-fsim>Et si j'arrêtais ?</button>" : ''}</div>
  <div class="bh2"><h2>Opérations</h2><span class="mut">${m.n}</span></div><div class="list">${m.L.slice()
    .reverse()
    .slice(0, ficAll ? 200 : 6)
    .map(
      t =>
        `<button class="lrow" data-op="${esc(t.id)}"><span class="sp"><b>${esc(cap(dLong(t.d)))}</b>${t.noTime && t.cat === m.cat ? '' : `<small>${esc([t.noTime ? '' : t.d.slice(11, 16), t.cat === m.cat ? '' : CAT[t.cat].n].filter(Boolean).join(', '))}</small>`}</span><b class="num">${esc(fm(-t.amt))}</b></button>`,
    )
    .join(
      '',
    )}</div>${m.n > 6 && !ficAll ? '<button class="lnk" data-fall>Tout voir</button>' : ''}`;
}
$('v-fiche').addEventListener('click', e => {
  const q = s => e.target.closest(s);
  let b;
  if ((b = q('[data-op]'))) openDetail(b.dataset.op);
  else if (q('[data-fall]')) {
    ficAll = true;
    renderFiche();
  } else if ((b = q('[data-fdefi]'))) {
    const m = merchantData(subView);
    defiStart({ c: b.dataset.fdefi, n: m?.every && m.every <= 5 ? 7 : 14 });
  } else if (q('[data-fsim]')) {
    const m = merchantData(subView),
      x = simNow();
    if (m.sub) x.cut = [...new Set([...x.cut, m.sub.k])];
    else
      x.stop = {
        ...(x.stop || {}),
        [m.name]: Math.round(m.year / Math.max(1, Math.min(12, m.months.length))),
      };
    S.sim = x;
    save();
    goTo('plan');
  }
});

// « Je peux ? » : la réponse prend tout l'écran.
const CANW = { oui: ['Oui', 'grn'], serre: ['Serré', 'yel'], non: ['Non', 'red'] };
function canArgs() {
  const [v, ...n] = subView.split('|');
  return { v: Math.max(0, Math.min(1e8, Math.round(+v) || 0)), name: n.join('|').slice(0, 40) };
}
const hrs = h =>
  h < 1
    ? `${Math.max(1, Math.round(h * 60))} min`
    : `${Math.floor(h)} h${Math.round((h % 1) * 60) % 60 ? ' ' + p2(Math.round((h % 1) * 60) % 60) : ''}`;
const cashHow = c =>
  c.fill >= 100
    ? `En espèces, et dépose ${f0(c.fill)} ${c.under > mToday() ? `avant le ${dSay(c.under)}` : 'sur ton compte'}. `
    : `En espèces : par carte, ton compte passerait sous ${f0(c.floor)}. `;
function renderCan() {
  const v = $('v-jepeux'),
    a = canArgs(),
    c0 = canBuy(a.v || 1, a.name),
    c = bill() ? c0 : budgetCaps(c0),
    [word, tone] = a.v ? CANW[c.k] : ['Combien ?', 'blu'];
  toneSet(tone);
  const say = !a.v
      ? ''
      : c.k === 'non'
        ? c.low != null && c.low < c.floor && !c.byCash
          ? c.base
            ? `Même sans, tu passes sous ${f0(c.floor)} le ${dSay(c.under)}.`
            : `Tu passerais à ${m0(c.low)} le ${dSay(c.lowAt)}.${c.when ? ` Oui à partir du ${dSay(c.when)}.` : ''}`
          : `Il te manque ${f0(-c.left)}${c.pay ? ` d'ici le ${dNear(c.pay.k)}` : ' sur ton budget'}.`
        : c.k === 'serre'
          ? c.over
            ? `${cap(
                `${c.known ? 'ton compte suit, mais ' : ''}${c.spent ? (c.of || ['ton budget', 'dépassé']).join(' est déjà ') : `tu dépasses ${c.of?.[0] || 'ton budget'} de ${f0(c.over)}`}`,
              )}.`
            : `${c.byCash ? cashHow(c) : ''}Il te restera ${f0(Math.max(0, c.after))} par jour${c.pay ? ` jusqu'au ${dSay(c.pay.k)}` : ''}.`
          : c.byCash
            ? cashHow(c)
            : c.pay
              ? `Tu gardes ${f0(c.after)} par jour jusqu'au ${dSay(c.pay.k)}.`
              : `Tu gardes ${f0(c.after)} par jour.`,
    row = (n, was, now) => ({ n, was, now });
  const L = a.v
    ? [
        c.face && row(c.face.n, m0(c.face.was), m0(c.face.now)),
        row('Par jour', f0(c.before), f0(Math.max(0, c.after))),
        c.low != null &&
          !c.byCash &&
          row(`Au plus bas, ${dNear(c.lowAt)}`, m0(c.low + a.v), m0(c.low)),
        c.byCash && row('En poche', f0(c.cash), f0(c.cash - a.v)),
        c.hours && row('Ton travail', '', hrs(c.hours)),
        c.goal?.days &&
          row(
            c.goal.n,
            '',
            c.goal.days > 730
              ? `+${Math.round(c.goal.days / 365)} ans`
              : c.goal.days > 45
                ? `+${Math.round(c.goal.days / 30.4)} mois`
                : `+${c.goal.days} jour${c.goal.days > 1 ? 's' : ''}`,
          ),
      ].filter(Boolean)
    : [];
  if (!bill()) {
    canClassic(v, a, c, say, L);
    return canEnd(a, c);
  }
  if (!$('cnV')) {
    v.innerHTML = `${headB(backB('Fermer'))}<div id="cnB"></div><div class="cnf"><label class="cni"><span class="sr">Quoi</span><input id="cnN" maxlength="40" placeholder="Quoi" autocomplete="off"></label><label class="cni cnp"><span class="sr">Prix en euros</span><input id="cnV" inputmode="decimal" placeholder="0" autocomplete="off"><b>€</b></label></div>`;
    canBind();
  }
  $('cnB').innerHTML =
    `<p class="cnw">${a.v ? `${esc(cap(a.name || 'Ça'))}, ${esc(fm(a.v).replace(/,00/, ''))}` : ''}</p><h1 class="num cnh" style="${bigS(word.length > 5 ? 74 : word.length > 3 ? 116 : 168)}">${word}</h1><p class="cns">${esc(say)}</p><div class="crs">${L.map(r => `<div class="cr"><span class="sp">${esc(r.n)}</span>${r.was ? `<s>${esc(r.was)}</s>` : ''}<b class="num">${esc(r.now)}</b></div>`).join('')}</div>${a.v && c.known ? '<div id="cnG"></div>' : ''}${
      a.v && !demo
        ? `<div class="acts">${c.when ? `<button class="cta" data-cwait="${c.when}">Attendre le ${esc(dNear(c.when))}</button>` : `<button class="cta" data-ctake>Je le prends</button>`}<button class="cta alt" ${c.when ? 'data-ctake>Quand même' : 'data-cplan>Plus tard'}</button></div>`
        : ''
    }${!c.known && a.v ? `<button class="lnk" data-act="bal">Ajouter mon solde pour une vraie réponse${svgI('i-r', 18)}</button>` : ''}`;
  canEnd(a, c);
}
function canBind() {
  $('cnV').oninput = $('cnN').oninput = () => {
    const x = Math.abs(cents($('cnV').value) || 0);
    subView = lastSub = x + ($('cnN').value.trim() ? '|' + $('cnN').value.trim() : '');
    history.replaceState(null, '', '#' + pageOf('jepeux', subView));
    trail[trail.length - 1] = pageOf('jepeux', subView);
    renderCan();
  };
}
function canEnd(a, c) {
  if (!document.activeElement?.closest('.cnf')) {
    $('cnN').value = a.name;
    $('cnV').value = a.v ? eur2(a.v).replace(/,00$/, '') : '';
  }
  if ($('cnG')) {
    const n = Math.min(45, c.V.length - 1);
    lineBox($('cnG'), {
      V: c.W.slice(0, n + 1),
      W: c.V.slice(0, n + 1),
      K: c.K,
      floor: c.floor,
      h: 150,
      lab: (i, full) => (i ? (full ? cap(dNear(c.K[i])) : dNear(c.K[i])) : "aujourd'hui"),
      aria: `Ton solde sur ${n} jours, avec et sans cet achat`,
    });
  }
}
$('v-jepeux').addEventListener('click', e => {
  const q = s => e.target.closest(s),
    a = canArgs(),
    name = cap(a.name || 'Achat'),
    p = (S.plans || []).find(x => x.id === q('[data-cgo]')?.dataset.cgo);
  if (p) {
    goTo(pageOf('jepeux', `${p.amt}|${p.name.slice(0, 40)}`));
    return scrollTo(0, 0);
  }
  if (q('[data-ctake]')) {
    const c = guess({ lbl: name, amt: -1, d: iso(new Date()) }),
      p = planFor(a.v, a.name);
    if (p) p.done = mToday();
    quickAdd({
      plan: p,
      label: name,
      amount: -a.v / 100,
      date: mToday(),
      time: iso(new Date()).slice(11, 16),
      cash: canBuy(a.v, a.name).byCash,
      cat: c?.conf >= 0.75 ? c.cat : null,
    });
    goBack();
  } else if (q('[data-cwait]') || q('[data-cplan]')) {
    const day = q('[data-cwait]')?.dataset.cwait,
      w = day || ymd(addM(E.pYMD(mToday()), 1)).slice(0, 8) + '01',
      p = planFor(a.v, a.name) || { id: 'p' + Date.now().toString(36), name, amt: a.v };
    p.when = w;
    // Le bon jour, pas le début du mois : c'est lui qui évite le découvert
    if (day) p.day = true;
    else delete p.day;
    if (!S.plans?.includes(p)) (S.plans || (S.plans = [])).push(p);
    save();
    toast(`${name} prévu ${day ? `le ${dSay(w)}` : `en ${monthN(E.pYMD(w))}`}`);
    goBack();
  }
});
