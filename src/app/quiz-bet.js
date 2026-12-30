// Le pari : tu dis combien tu vas dépenser, l'app compte toute seule et tranche à la fin. Comme pour
// les défis, rien n'est joué avant que le relevé couvre le dernier jour.
let BT = null;
const betTot = 'tot';
const betNow = () => (S.paris || []).findLast(b => !b.seen);
const betName = b => (b.g === betTot ? 'Tout compris' : GROUPS[b.g]?.[0] || 'Tout compris');
const betTill = b => {
  const d = addD(E.pYMD(b.to), -1),
    near = E.dayDiff(b.to, dkey(new Date())) <= 7;
  return `jusqu'au ${d.toLocaleDateString('fr-FR', near ? { weekday: 'long', day: 'numeric' } : { day: 'numeric', month: 'long' })}`;
};

/** Les périodes sur lesquelles parier aujourd'hui ; aucune ne dépend d'une date écrite en dur. */
function betSpans(now = new Date()) {
  const t = E.pYMD(dkey(now)),
    wd = t.getDay(),
    k = n => dkey(addD(t, n)),
    p = period(0),
    out = [];
  if (wd >= 3 && wd <= 6)
    out.push({ id: 'we', n: 'Ce week-end', from: k(Math.max(0, 5 - wd)), to: k(8 - wd) });
  if (wd >= 1 && wd <= 4) out.push({ id: 'sem', n: 'La semaine', from: k(0), to: k(8 - wd) });
  else out.push({ id: 'sem', n: '7 jours', from: k(0), to: k(7) });
  if (p.roll) out.push({ id: 'mois', n: '30 jours', from: k(0), to: k(30) });
  else if (E.dayDiff(p.bs, k(0)) >= 8) out.push({ id: 'mois', n: 'Le mois', from: k(0), to: p.bs });
  else
    out.push({
      id: 'mois',
      n:
        p.b.getDate() === 1
          ? cap(p.b.toLocaleDateString('fr-FR', { month: 'long' }))
          : 'Mois suivant',
      from: p.bs,
      to: period(1).bs,
    });
  return out;
}
/** Les thèmes où parier a un sens : ceux qui reviennent, sans les prélèvements déjà connus. */
function betThemes() {
  const n = {};
  inR(dkey(addD(new Date(), -60)), '9999').forEach(t => {
    if (t.amt < 0) new Set(parts(t).map(p => grp(p.c))).forEach(g => (n[g] = (n[g] || 0) + 1));
  });
  return Object.keys(n)
    .filter(g => n[g] >= 3 && VANG.has(g) && g !== 'abo')
    .sort((a, b) => n[b] - n[a]);
}
const betSum = (g, from, to) => {
  const s = spendBy(inR(from, to));
  return g === betTot ? s.tot : s.m[g] || 0;
};
const betOps = b =>
  inR(b.from, b.to)
    .map(t => [
      t,
      parts(t).reduce(
        (a, p) => a - (!isTr(p.c) && (b.g === betTot || grp(p.c) === b.g) ? p.v : 0),
        0,
      ),
    ])
    .filter(([t, v]) => t.amt < 0 && v > 0)
    .sort((x, y) => y[1] - x[1]);
/** Ta dépense habituelle sur la même durée, s'il y a au moins deux périodes pleines à comparer. */
function betUsual(g, from, to) {
  const n = E.dayDiff(to, from),
    step = Math.max(7, n),
    first = firstDate().slice(0, 10),
    end = dataEnd(),
    V = [];
  for (let k = 1; V.length < 8 && k < 20; k++) {
    const a = dkey(addD(E.pYMD(from), -k * step)),
      z = dkey(addD(E.pYMD(to), -k * step));
    if (a < first) break;
    if (z <= end) V.push(betSum(g, a, z));
  }
  return V.length > 1 ? Math.round(V.reduce((a, v) => a + v, 0) / V.length) : null;
}
function betState(b, now = new Date()) {
  const t = dkey(now),
    left = E.dayDiff(b.to, t),
    data = bankEnd() || dataEnd(),
    spent = betSum(b.g, b.from, b.to),
    k =
      t < b.from
        ? 'avenir'
        : left > 0
          ? 'cours'
          : data && dkey(addD(E.pYMD(data), 1)) >= b.to
            ? 'fini'
            : 'attente';
  return {
    k,
    spent,
    left,
    say: {
      avenir: `à partir de ${E.pYMD(b.from).toLocaleDateString('fr-FR', { weekday: 'long' })}`,
      cours: left === 1 ? 'dernier jour' : `encore ${left} jours`,
      attente: 'en attente du relevé',
      fini: 'fini',
    }[k],
  };
}
/** Le résultat est figé une fois le relevé complet : corriger une catégorie ne rejoue pas le pari. */
function betSettle() {
  const b = betNow();
  if (demo || !b || b.done) return;
  const s = betState(b);
  if (s.k !== 'fini') return;
  b.done = { real: s.spent, p: betPoints(b.v, s.spent), at: Date.now() };
  save();
}
const betPoints = (v, real) => quizScore({ k: 'est', unit: '€', real }, v);
const betVerdict = (v, { real, p }) =>
  real <= v ? (p >= 80 ? 'Pile dedans' : 'Tenu') : p >= 80 ? 'Raté de peu' : 'Explosé';
const betGap = (v, real) => {
  const d = Math.round(real / 100) - Math.round(v / 100);
  return d
    ? `${f0(Math.abs(d) * 100)} de ${d > 0 ? 'plus' : 'moins'} que ton pari`
    : 'Au centime, ou presque';
};
function vanBet(b) {
  if (!vanOn()) return '';
  const { real, p } = b.done,
    L = [],
    A = (k, t, tr) => L.push([k, t, tr]);
  if (real > b.v && p < 80) {
    A('pb1', "C'était pas un pari, c'était un vœu.", 0);
    A('pb2', 'Même toi, tu te fais plus confiance.', 1);
    A('pb3', 'Ta parole vaut encore moins que ton solde.', 1);
  } else if (real > b.v) {
    A('pb4', 'À un kebab près.', 0);
    A('pb5', "Si près du but. Et t'as quand même trouvé le moyen.", 1);
  } else if (p >= 80) {
    A('pb6', "Tu te connais par cœur. C'est presque flippant.", 0);
    A('pb7', 'Bien joué. Garde ce talent pour un truc utile.', 1);
  } else {
    A('pb8', "T'avais visé large, on va pas se mentir.", 0);
    A('pb9', "T'es resté au lit ou quoi ?", 1);
  }
  return vanPick(L);
}

function betCard() {
  const b = betNow();
  if (!b)
    return `<button class="qcc bet" data-qz="bet"><b>${svgI('i-target', 34)}</b><span>Parie sur la suite</span></button>`;
  if (b.done)
    return `<button class="qcc bet" data-qz="bet"><b class="tn">${esc(f0(b.done.real))}</b><span>${betVerdict(b.v, b.done)}<small>t'avais dit ${esc(f0(b.v))}</small></span></button>`;
  const s = betState(b);
  if (s.k === 'avenir')
    return `<button class="qcc bet" data-qz="bet"><b class="tn">${esc(f0(b.v))}</b><span>Pari posé<small>${esc(s.say)}</small></span></button>`;
  return `<button class="qcc bet" data-qz="bet" style="--w:${Math.min(100, (s.spent / Math.max(1, b.v)) * 100).toFixed(1)}%"><b class="tn">${esc(f0(s.spent))}</b><span>sur ${esc(f0(b.v))}<small>${esc(s.say)}</small></span><i class="${s.spent > b.v ? 'over' : ''}"></i></button>`;
}
const quizHead = () =>
  '<header><button class="qx" data-qz="x" aria-label="Fermer"><svg class="i"><use href="#i-x"/></svg></button></header>';

function betOpen(g, keep) {
  quizMount();
  quizPause();
  betSettle();
  const b = betNow();
  if (b && !keep) return betShow(b);
  const T = [betTot, ...betThemes()],
    P = betSpans();
  BT = { bet: 1, val: 0, g: T.includes(g) ? g : betTot, p: P[0].id, done: null };
  const el = $('qz');
  el.className = 'bet';
  quizPaint(el, BT.g === betTot ? QHOME : GROUPS[BT.g][1]);
  el.innerHTML = `${quizHead()}<main><section class="qq"><h2>Tu vas dépenser combien ?</h2></section>
    <div class="qbs"><select id="qbP" aria-label="Période">${P.map(p => `<option value="${p.id}">${esc(p.n)}</option>`).join('')}</select><select id="qbG" aria-label="Thème">${T.map(x => `<option value="${esc(x)}" ${x === BT.g ? 'selected' : ''}>${esc(betName({ g: x }))}</option>`).join('')}</select></div>
    ${quizRule('€')}<div class="qres" aria-live="polite"></div></main><footer><button class="qgo" data-qz="betok">Parier</button></footer>`;
  const start = () => {
    const s = betSpans().find(p => p.id === BT.p);
    return quizFrom(BT.g === betTot ? 'tot' : 'g:', E.dayDiff(s.to, s.from));
  };
  const rule = quizRuler({ k: 'est', unit: '€', from: start() }, BT);
  $('qbP').onchange = e => {
    BT.p = e.target.value;
    if (!BT.moved) rule(start());
  };
  $('qbG').onchange = e => {
    BT.g = e.target.value;
    quizPaint(el, BT.g === betTot ? QHOME : GROUPS[BT.g][1]);
    if (!BT.moved) rule(start());
  };
}
function betPlace() {
  const el = $('qz'),
    s = betSpans().find(p => p.id === BT.p),
    at = Date.now(),
    b = { id: 'p' + at.toString(36), at, g: BT.g, from: s.from, to: s.to, v: Math.round(BT.val) },
    us = betUsual(b.g, b.from, b.to),
    had = betSum(b.g, b.from, b.to);
  BT.done = b;
  S.paris = [...(S.paris || []), b].slice(-60);
  save();
  buzz([12, 40, 18]);
  $('qzI').readOnly = true;
  el.classList.add('rv', 'set');
  el.querySelector('.qbs').outerHTML = `<p class="qbl">${esc(betName(b))}, ${esc(betTill(b))}</p>`;
  el.querySelector('h2').textContent = 'Pari posé';
  el.querySelector('.qres').innerHTML =
    `${us ? `<p>D'habitude, c'est ${esc(f0(us))}.</p>` : ''}${had >= 100 ? `<p>Déjà ${esc(f0(had))} aujourd'hui.</p>` : ''}`;
  el.querySelector('footer').innerHTML = '<button class="qgo" data-qz="hub">Continuer</button>';
  el.querySelector('.qgo').focus({ preventScroll: true });
}
function betShow(b) {
  const el = $('qz'),
    s = betState(b),
    real = b.done ? b.done.real : s.spent,
    ops = betOps(b),
    vn = b.done ? vanBet(b) : '',
    // Le montant parié est à mi-hauteur, la dépense monte vers lui puis le dépasse
    h = Math.max(real > 0 ? 6 : 0, Math.min(80, (real / Math.max(100, b.v)) * 50));
  BT = { bet: 1, b, done: 1 };
  el.className = 'bet rv';
  quizPaint(el, b.g === betTot ? QHOME : GROUPS[b.g]?.[1]);
  el.innerHTML = `${quizHead()}<main><section class="qq"><div class="qh">${b.g === betTot ? qIc('g-cash') : icon(b.g)}<b>${esc(betName(b))}, ${esc(betTill(b))}</b></div><h2>${b.done ? betVerdict(b.v, b.done) : s.k === 'avenir' ? 'Pari posé' : real > b.v ? 'Déjà dépassé' : `Encore ${esc(f0(b.v - real))} pour tenir`}</h2></section>
    <div class="qst g" style="--r:${h}%"><div class="ln"><span class="tn"><small>ton pari</small>${esc(f0(b.v))}</span></div><div class="col"><b class="tn">${esc(f0(real))}</b></div></div>
    <div class="qres"><p>${esc(b.done ? betGap(b.v, real) : cap(s.say))}</p>${vn ? `<p class="vq">${esc(vn)}</p>` : ''}</div>
    ${
      ops.length
        ? `<ul class="qops">${ops
            .slice(0, 13)
            .map(([t, v]) => quizOp(t, v))
            .join('')}</ul>`
        : ''
    }
    ${b.done ? '' : '<button class="qbx" data-qz="betx">Abandonner ce pari</button>'}</main><footer><button class="qgo" data-qz="${b.done ? 'betnew' : 'hub'}">${b.done ? 'Reparier' : 'OK'}</button></footer>`;
  if (b.done) {
    b.seen = 1;
    save();
  }
}
const quizOp = (t, v) =>
  `<li><button data-qop="${esc(t.id)}"><span>${esc(disp(t))}</span><small>${esc(dShort(E.effDate(t)))}</small><b class="tn">${esc(f0(v))}</b></button></li>`;
function betDrop() {
  const b = BT?.b;
  if (!b) return;
  S.paris = S.paris.filter(x => x.id !== b.id);
  save();
  quizHome();
  toast('Pari abandonné', {
    label: 'Annuler',
    fn: () => {
      S.paris.push(b);
      save();
      if ($('qz')?.className === 'hub' && !$('qz').hidden) quizHome();
    },
  });
}
/** Le lendemain à 18 h : le relevé a eu le temps de tomber. */
function betReminders() {
  const b = betNow();
  if (!b || b.done) return [];
  const at = E.pYMD(b.to);
  at.setHours(18, 0, 0, 0);
  return [
    {
      id: 'pari-' + b.id,
      title: 'Ton pari est fini',
      text: `T'avais dit ${f0(b.v)}. Viens voir le vrai chiffre`,
      at: at.getTime(),
      open: 'act:quiz',
    },
  ].filter(r => r.at > Date.now());
}
