// L'accueil de Devine : ce que tu connais de tes dépenses, tes angles morts, la question du jour et
// ton pari. Les réponses déjà données servent toutes, rien n'est redemandé.
const QHOME = { k: '#0f5b43', f: '#effff2' };
// Fond et encre de chaque thème, toujours à 4,5:1 au moins
const QSKIN = {
  bouffe: ['#c4351a'],
  soiree: ['#8c2f86'],
  transport: ['#1c6696'],
  abo: ['#2a57c4'],
  shopping: ['#ffc93c', '#2b1a00'],
  loisirs: ['#0b7267'],
  sport: ['#ff9d52', '#2e1200'],
  sante: ['#3f6d24'],
  ecole: ['#3f6186'],
  logement: ['#67489c'],
  maison: ['#8a5a2f'],
  famille: ['#ffb0c4', '#470820'],
  travail: ['#2d6283'],
  banque: ['#b3203a'],
};
const quizDark = hex => {
  let [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const lum = () =>
    [r, g, b]
      .map(v => v / 255)
      .map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      .reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  while (1.05 / (lum() + 0.05) < 5.6) [r, g, b] = [r, g, b].map(v => v * 0.96);
  return `rgb(${[r, g, b].map(Math.round).join(' ')})`;
};
function quizSkin(col) {
  if (col && typeof col === 'object') return col;
  const g = Object.keys(GROUPS).find(g => GROUPS[g][1] === col),
    s = QSKIN[g];
  return { k: s ? s[0] : quizDark(col || QACC), f: s?.[1] || '#ffffff' };
}
function quizPaint(el, col) {
  const s = quizSkin(col);
  el.style.setProperty('--k', s.k);
  el.style.setProperty('--f', s.f);
  // Sur un fond clair les cases s'éclaircissent, sur un fond foncé elles s'enfoncent
  el.style.setProperty(
    '--o',
    s.f === '#ffffff' || s.f === QHOME.f ? 'rgb(0 0 0 / .2)' : 'rgb(255 255 255 / .42)',
  );
}

/** Le thème d'un sujet de question (« g:bouffe », « c:bar », « m:lidl »), ou ''. */
const quizTheme = (topic, who) => {
  const id = (topic || '').slice(2);
  return topic === 'nights'
    ? 'soiree'
    : { g: () => id, c: () => (CAT[id] ? grp(id) : ''), m: () => who.get(id) || '' }[
        topic?.[1] === ':' ? topic[0] : ''
      ]?.() || '';
};
/** Ce que tu connais de chaque thème, de 0 à 1, puis du total, pesé par l'argent de 90 jours. */
function quizKnow(X = quizData()) {
  const last = X.reduce((a, x) => (x.d > a ? x.d : a), ''),
    T = {},
    who = new Map();
  if (!last) return { all: 0, T: [], n: 0 };
  const from = dkey(addD(E.pYMD(last), -89));
  let tot = 0;
  X.forEach(x => {
    who.set(x.m, x.g);
    if (x.d < from || x.g === 'a_classer') return;
    (T[x.g] ||= { g: x.g, v: 0, w: 0, s: 0, n: 0 }).v += x.v;
    tot += x.v;
  });
  Object.entries(S.qk || {}).forEach(([topic, o]) => {
    const t = T[quizTheme(topic, who)];
    if (!t || !Number.isFinite(o?.s)) return;
    // Une bonne réponse d'il y a six mois ne prouve plus grand-chose
    const age = 0.5 ** (Math.max(0, (Date.now() - o.at) / DAY - 30) / 60),
      // Connaître Lidl ne dit pas grand-chose de toute l'alimentation
      [w, part] = { g: [3, 1], c: [2, 0.6], m: [1, 0.25], n: [2, 0.6] }[topic[0]].map(v => v * age);
    t.w += w;
    t.s += w * o.s;
    t.n += (o.n || 1) * part;
  });
  const L = Object.values(T)
    .filter(t => t.v >= Math.max(1000, tot * 0.02))
    .map(t => ({ ...t, k: t.w ? (t.s / t.w / 100) * (t.n / (t.n + 1)) : 0 }));
  const sum = L.reduce((a, t) => a + t.v, 0);
  return {
    all: sum ? L.reduce((a, t) => a + t.v * t.k, 0) / sum : 0,
    n: L.filter(t => t.w).length,
    T: L.sort((a, b) => !a.w - !b.w || a.k - b.k || a.g.localeCompare(b.g)),
    who,
  };
}
/** Le dernier écart retenu sur un thème, avec les chiffres déjà dévoilés dans une partie. */
function quizGapSay(t, who) {
  const at = p => (p[0] === 'g' ? 2 : p[0] === 'c' ? 1 : 0),
    h = (S.qh || [])
      .filter(h => quizTheme(h.k, who) === t.g && h.r > 0)
      .sort((a, b) => at(b.k) - at(a.k) || b.at - a.at)[0];
  if (h) return `${h.k[0] === 'g' ? '' : h.t + ' : '}tu disais ${f0(h.a)}, c'était ${f0(h.r)}`;
  const o = (S.qk || {})['g:' + t.g];
  if (o?.b && Math.abs(o.b) >= 0.4) {
    const x = Math.exp(Math.abs(o.b));
    return o.b < 0 ? `${fois(x)} plus que tu crois` : `${fois(x)} moins que tu crois`;
  }
  return t.w ? (t.k > 0.6 ? 'Tu vises juste' : 'Encore flou') : 'Jamais deviné';
}
/** Chaque estimation gardée avec sa vraie valeur : c'est la mémoire de tes angles morts. */
function quizKeep(q, a) {
  if (q.k !== 'est' || q.unit !== '€' || !q.lab || !/^([gcm]:|tot$)/.test(q.topic || '')) return;
  const at = Date.now();
  S.qh = [
    ...(S.qh || []),
    { id: 'q' + at.toString(36), at, k: q.topic, t: q.t, l: q.lab, a: Math.round(a), r: q.real },
  ].slice(-120);
}

// Un seul essai par jour ; la série tient tant qu'aucun jour ne manque
const quizToday = () => (S.qday?.d === dkey(new Date()) ? S.qday : null);
const quizRun = () => (S.qday && S.qday.d >= dkey(addD(new Date(), -1)) ? S.qday.n || 1 : 0);
function quizDayDone(p) {
  const n = quizRun();
  if (!quizToday()) S.qday = { d: dkey(new Date()), p, n: n + 1 };
}
/** Parmi les sujets d'argent, le plus récent d'abord : hier, puis la semaine. */
const quizDayPick = C =>
  C.filter(c => /^est\|(tot|g|c)\|/.test(c.key)).map(c => ({
    ...c,
    w: c.w * (/\|hier$/.test(c.key) ? 6 : /7 derniers/.test(c.key) ? 2.5 : 1),
  }));

function quizHome() {
  quizMount();
  quizPause();
  betSettle();
  const el = $('qz'),
    K = quizKnow(),
    H = S.quiz || [],
    on = QZ && !QZ.end && !QZ.day,
    d = quizToday(),
    run = quizRun(),
    pc = v => Math.round(v * 100) + '\u00a0%';
  if (!K.T.length) {
    quizClose();
    toast("Pas encore assez d'opérations");
    return;
  }
  el._hub = true;
  el.className = 'hub';
  quizPaint(el, QHOME);
  el.innerHTML = `<header><button class="qx" data-qz="x" aria-label="Fermer"><svg class="i"><use href="#i-x"/></svg></button>${quizScores(H)}</header>
  <main>${
    K.n
      ? `<section class="qkn"><span>Tu connais</span><strong class="tn">${pc(K.all)}</strong><span>de tes dépenses</span></section>`
      : '<h2>Tu sais vraiment où part ton argent ?</h2>'
  }
  <div class="qcd">${
    d
      ? `<div class="qcc day"><b class="tn">${d.p}</b><span>${run > 1 ? `sur 100, ${run} jours de suite` : "sur 100 aujourd'hui"}</span></div>`
      : `<button class="qcc day" data-qz="day"><b>?</b><span>Question du jour${run > 1 ? `<small>${run} jours de suite</small>` : ''}</span></button>`
  }${betCard()}</div>
  <ul class="qth">${K.T.map(t => {
    const s = quizSkin(GROUPS[t.g][1]);
    return `<li><button data-qt="${esc(t.g)}" style="--p:${pc(t.k).replace(/\s/, '')};--tk:${s.k};--tf:${s.f}"><i></i>${icon(t.g)}<span class="sp"><b>${esc(GROUPS[t.g][0])}</b><small>${esc(quizGapSay(t, K.who))}</small></span><em class="tn">${t.w ? pc(t.k) : '?'}</em></button></li>`;
  }).join(
    '',
  )}</ul></main><footer><button class="qgo" data-qz="play">${on ? 'Reprendre la partie' : 'Jouer'}</button></footer>`;
  if (!RM() && el.animate)
    el.querySelector('main').animate(
      [
        { transform: 'translateY(13px)', opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 300, easing: 'cubic-bezier(.16,1,.3,1)' },
    );
  el.focus({ preventScroll: true });
}
const quizScores = H =>
  H.length > 1
    ? `<div class="qhs" role="img" aria-label="Tes ${Math.min(10, H.length)} derniers scores">${H.slice(
        -10,
      )
        .map(
          (x, i, A) =>
            `<i class="${i === A.length - 1 ? 'on' : ''}" style="height:${Math.max(8, x.s)}%"></i>`,
        )
        .join('')}</div>`
    : '';

/** Ce que Devine a de neuf aujourd'hui, pour l'accueil : un pari fini, la question, un pari en cours. */
function quizNews() {
  if (demo || S.qhome === 'non' || TX.length < 15) return null;
  betSettle();
  const b = betNow();
  if (b?.done)
    return {
      act: 'quizbet',
      b: f0(b.done.real),
      t: 'Ton pari est fini',
      x: 'pari fini',
      s: `t'avais dit ${f0(b.v)}`,
    };
  if (!quizToday()) {
    const n = quizRun();
    return {
      act: 'quizday',
      b: '?',
      t: 'Question du jour',
      x: 'du jour',
      s: n > 1 ? `${n} jours de suite` : '',
    };
  }
  if (!b) return null;
  const s = betState(b);
  if (s.k === 'avenir') return null;
  return {
    act: 'quizbet',
    b: f0(s.spent),
    t: `sur ${f0(b.v)} pariés`,
    x: `sur ${f0(b.v)}`,
    s: `${betName(b)}, ${s.say}`,
  };
}
function quizCard() {
  const n = quizNews();
  return n
    ? `<button class="cta wide qzc" data-act="${n.act}"><b class="tn">${esc(n.b)}</b><span class="sp"><b>${esc(n.t)}</b>${n.s ? `<small>${esc(n.s)}</small>` : ''}</span><svg class="i"><use href="#i-r"/></svg></button>`
    : '';
}
/** Le bouton de Devine, dans Analyse et dans Plus. */
function quizTile(style = '') {
  const last = S.quiz?.at(-1)?.s,
    run = quizRun(),
    s = [last == null ? '' : `dernier score ${last}`, run > 1 ? `${run} jours de suite` : '']
      .filter(Boolean)
      .join(' · ');
  return `<button class="quizb" data-act="quiz"${style ? ` style="${style}"` : ''}><span class="qi">?</span><span class="sp"><b>Devine tes dépenses</b>${s ? `<small>${s}</small>` : ''}</span><svg class="i"><use href="#i-r"/></svg></button>`;
}
