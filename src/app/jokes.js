// Vannes : des phrases drôles tirées de tes vrais chiffres
// Réglage S.vannes : hard, trash (défaut), soft, non. En trash et en hard, les phrases gentilles
// ne sortent que quand il n'y a plus de clash à servir. Jamais sur la santé, la famille, les dettes,
// le logement, les impôts ou les virements.
// Les phrases locales marchent sans Claude ; Claude en ajoute à la fin d'une partie de Devine,
// à partir de totaux par catégorie seulement.
const VAN = () => S.vannes || 'trash',
  vanOn = () => VAN() !== 'non';
const ALCO = new Set(['bar', 'boite', 'alcool_mag']);
// Tire une phrase vraie, pas déjà vue récemment. L = [clé, texte, niveau (1 = trash, 2 = sans pitié), poids]
function vanPick(L) {
  const lv = { hard: 2, trash: 1 }[VAN()] || 0,
    seen = S.vq || [],
    ok = L.filter(x => x && x[1] && (x[2] || 0) <= lv).map(x =>
      // Sans pitié : les phrases gentilles deviennent rares
      lv === 2 ? [x[0], x[1], x[2], (x[3] || 1) * [0.15, 0.6, 2][x[2] || 0]] : x,
    );
  if (!ok.length) return '';
  let P = ok.filter(x => !seen.includes(x[0]));
  if (!P.length) {
    const o = ok.slice().sort((a, b) => seen.lastIndexOf(a[0]) - seen.lastIndexOf(b[0]));
    P = o.slice(0, Math.max(1, o.length >> 1));
  }
  let r = Math.random() * P.reduce((a, x) => a + (x[3] || 1), 0),
    c = P[0];
  for (const x of P) {
    r -= x[3] || 1;
    if (r <= 0) {
      c = x;
      break;
    }
  }
  S.vq = [...seen.filter(k => k !== c[0]), c[0]].slice(-400);
  return c[1];
}
const fcap = v => f0(v),
  nx = (n, a, b) => `${n} ${n > 1 ? b || a + 's' : a}`;
function vanFacts() {
  const s = stats(0),
    now = new Date(),
    td = dkey(now),
    F = {
      s,
      h: now.getHours(),
      wd: now.getDay(),
      per: s.roll ? 'sur 30 jours' : 'ce mois-ci',
      alc: 0,
      alcN: 0,
      ff: 0,
      ffN: 0,
      fr: 0,
      abo: 0,
      ia: 0,
      nuit: 0,
      vtc: 0,
      sp: 0,
      cad: 0,
      cafe: 0,
      boul: 0,
      n: 0,
      max: 0,
      nuitG: 0,
      hab: {},
    },
    B = {},
    G = {};
  const al = TX.filter(t => ALCO.has(t.cat) && !t.demo && t.amt < 0)
      .map(t => E.effDate(t))
      .filter(d => d <= td)
      .sort(),
    lastA = al.at(-1);
  s.cur.forEach(t => {
    if (t.amt >= 0 || isTr(t.cat)) return;
    const c = t.cat,
      v = -t.amt,
      n = recatName(t);
    if (ALCO.has(c)) {
      F.alc += v;
      F.alcN++;
      if (n && c === 'bar') B[n] = (B[n] || 0) + 1;
    }
    for (const h of HAB_CAT[c] || []) {
      const o = (F.hab[h] = F.hab[h] || [0, 0]);
      o[0] += v;
      o[1]++;
    }
    if (c === 'fastfood') {
      F.ff += v;
      F.ffN++;
      if (n) G[n] = (G[n] || 0) + 1;
    }
    F.n++;
    if (VANG.has(grp(c))) F.max = Math.max(F.max, v);
    if (c === 'cadeaux') F.cad += v;
    if (c === 'cafe') F.cafe++;
    if (c === 'boulangerie') F.boul++;
    if (c === 'vetements') F.fr += v;
    if (c === 'vtc') F.vtc += v;
    if (c === 'courses') F.co = (F.co || 0) + v;
    if (/claude|anthropic|openai|chatgpt/i.test(t.lbl || '')) F.ia += v;
    if (!t.noTime && +t.d.slice(11, 13) < 5) {
      if (ALCO.has(c) || c === 'fastfood') F.nuit++;
      if (c === 'fastfood') F.nuitG++;
    }
  });
  const top = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0];
  F.bar = top(B);
  F.gr = top(G);
  // Compter les jours sans alcool n'a de sens que pour quelqu'un qui en achetait
  F.sec =
    lastA && al.filter(d => E.dayDiff(lastA, d) <= 60).length >= 4 ? E.dayDiff(td, lastA) : null;
  F.ab = subs().filter(x => aboPaid(x) && !x.stop);
  F.abo = F.ab.reduce((a, x) => a + x.mon, 0);
  const n = balNow();
  F.bal = n ? n.v : null;
  const sat = addD(now, -((now.getDay() + 1) % 7)),
    a = dkey(addD(sat, -1)),
    b = dkey(addD(sat, 2));
  if ([1, 2].includes(F.wd)) F.we = spendBy(inR(a, b)).tot;
  return F;
}
// Nom affichable : jamais une personne ni un intermédiaire inconnu
const recatName = t =>
  t.cat === 'vir_pote' ||
  isCash(t) ||
  (interOf(t)?.blind && !merName(t)) ||
  /\[(PERSONNE|IBAN)\]|libellé masqué/.test(aiLabel(t))
    ? ''
    : disp(t);
// Ce que tu crois face au vrai, retenu au fil des parties de Devine
function vanBias() {
  return Object.entries(S.qk || {})
    .filter(([k, o]) => o.b && Math.abs(o.b) >= 0.4 && Date.now() - o.at < 60 * DAY)
    .map(([k, o]) => {
      const id = k.slice(2),
        n = k[0] === 'g' ? GROUPS[id]?.[0] : k[0] === 'c' ? CAT[id]?.n : '',
        g = k[0] === 'g' ? id : k[0] === 'c' ? grp(id) : '';
      return n && VANG.has(g) ? { k, n, g, x: Math.exp(Math.abs(o.b)), up: o.b < 0 } : null;
    })
    .filter(Boolean)
    .sort((a, b) => b.x - a.x);
}
const VANG = new Set(['bouffe', 'soiree', 'transport', 'abo', 'shopping', 'loisirs', 'sport']);
const fois = x =>
  x >= 9.5 ? Math.round(x) + ' fois' : (Math.round(x * 2) / 2).toLocaleString('fr-FR') + ' fois';
/** Toutes les phrases possibles là, tout de suite : sur toi, de fête, de tous les jours, de Claude. */
function vanPool(F = vanFacts()) {
  const H = vanHab(F),
    on = H.on,
    e = fcap,
    p = F.per,
    r = F.s.rav,
    L = [];
  const A = (k, t, tr, w) => L.push([k, t, tr, w]);
  if (on.alcool && F.alc >= 1000) {
    const v = e(F.alc);
    A('a1', `${v} d'alcool ${p}. Ton foie a demandé une rupture conventionnelle.`, 1, 2);
    A('a2', `Tu viens vérifier ton budget alcool ? ${v}. Et t'es même pas plus drôle après.`, 1, 2);
    A('a3', `${v} dans l'alcool ${p}. T'as rien acheté, t'as juste loué des toilettes.`, 1, 2);
    A('a4', `${v} d'alcool ${p}. L'eau du robinet te passe le bonjour.`, 0, 2);
    if (F.alcN >= 4) {
      A('a5', `${nx(F.alcN, 'passage')} au bar ${p}. À ce rythme ils te doivent un CDI.`, 0, 2);
      A(
        'a6',
        `${nx(F.alcN, 'paiement')} d'alcool ${p}. C'est plus une sortie, c'est un trajet domicile-travail.`,
        1,
        2,
      );
    }
    if (F.bar && F.bar[1] >= 3) {
      const bar = cap(nameThe(F.bar[0], 'bar'));
      A('a7', `${bar}, ${F.bar[1]} fois ${p}. Le patron te compte dans son business plan.`, 0, 2);
      A(
        'a8',
        `${bar} t'a vu ${F.bar[1]} fois ${p}. Ton prof de maths peut pas en dire autant.`,
        1,
        2,
      );
    }
    if (F.co && F.alc > F.co)
      A(
        'a9',
        `Plus d'argent dans l'alcool que dans les courses. Ton frigo a pris un avocat.`,
        1,
        2,
      );
  } else if (F.sec != null && F.sec >= 10) {
    A('z1', `${F.sec} jours sans alcool. On t'a volé ton téléphone ?`, 0, 2);
    A('z2', `${F.sec} jours sans payer un verre. Soit t'es sage, soit tu grattes.`, 1, 2);
  }
  if (on.gras && F.ff >= 1000) {
    const v = e(F.ff);
    A('f1', `${v} de fast-food ${p}. À ce prix-là t'aurais pu apprendre à cuire des pâtes.`, 0, 2);
    A('f2', `${v} de fast-food ${p}. T'es plus un client, t'es un investisseur.`, 0, 2);
    A('f3', `${v} de fast-food ${p}. Ta cuisine sert de décoration.`, 1, 2);
    if (F.ffN >= 5) {
      A('f4', `${nx(F.ffN, 'fast-food')} ${p}. Ton frigo se sent trompé.`, 0, 2);
      A(
        'f5',
        `${nx(F.ffN, 'fois', 'fois')} au fast-food ${p}. La friteuse demande si c'est sérieux entre vous.`,
        1,
        2,
      );
    }
    if (F.gr && F.gr[1] >= 3) {
      const gr = cap(nameThe(F.gr[0], 'fastfood'));
      A('f6', `${gr}, ${F.gr[1]} fois ${p}. Ils vont finir par te demander un loyer.`, 0, 2);
      A('f7', `${gr} a payé une nouvelle hotte grâce à toi.`, 1);
    }
  }
  if (on.sapes && F.fr >= 3000) {
    A('v1', `${e(F.fr)} de fringues ${p}. Et t'as toujours « rien à te mettre ».`, 0);
    A('v2', `${e(F.fr)} de sapes ${p}. Pour finir en jogging tous les jours.`, 1);
  }
  if (F.ia >= 1500)
    A(
      'i1',
      `${e(F.ia)} d'IA ${p}, pour qu'elle se foute de ta gueule. Investissement rentable.`,
      1,
    );
  if (on.abo) {
    A('b1', `${e(F.abo)} d'abonnements par mois. Dont un que t'ouvres par pitié.`, 0);
    A('b2', `${e(F.abo)} par mois d'abonnements. La moitié te regarde dormir.`, 1);
  }
  if (on.vtc && F.vtc >= 1500) A('t1', `${e(F.vtc)} de VTC ${p}. T'as des jambes, pour info.`, 1);
  if (F.nuit >= 2)
    A(
      'n1',
      `${nx(F.nuit, 'paiement')} après minuit ${p}. Rien de glorieux n'a jamais été acheté à cette heure-là.`,
      0,
    );
  if (F.bal != null) {
    const b = F.bal;
    if (b < 0) A('s0', `${e(b)} sur le compte. Bon. On va manger des pâtes.`, 0, 2);
    else if (b < 5000) {
      A('s1', `Toujours pas à découvert ? ${e(b)}. Je préviens la presse.`, 1, 2);
      A('s2', `${e(b)} sur le compte. Respire doucement, l'air est encore gratuit.`, 0, 2);
    } else if (b < 30000) {
      A('s3', `${e(b)} sur le compte. Profite, c'est temporaire.`, 0, 2);
      A('s4', `${e(b)} et toujours pas dans le rouge. T'es malade ?`, 1, 2);
    } else A('s5', `${e(b)} sur le compte. T'as volé qui ?`, 1, 2);
  }
  if (F.s.dispo > 0 && r < 0) {
    A('r1', `Budget dépassé de ${e(-r)}. T'étais au courant qu'il y en avait un ?`, 0, 2);
    A('r2', `${e(-r)} au-dessus du budget. C'est plus un budget, c'est une suggestion.`, 0, 2);
  } else if (F.s.dispo > 0 && !F.s.roll && F.s.dl >= 5 && r < F.s.dispo * 0.25) {
    A('r3', `${e(r)} pour ${F.s.dl} jours. On connaît tous la fin de l'histoire.`, 0, 2);
  }
  if (F.we >= 2500) {
    A('w1', `Ton week-end : ${e(F.we)}. Et t'as même pas une anecdote.`, 1, 3);
    A(
      'w2',
      `${e(F.we)} le week-end dernier. Dimanche soir t'as juré que c'était la dernière fois.`,
      0,
      3,
    );
  }
  if (F.wd === 5 && F.h >= 8 && on.we) {
    A('d1', "C'est vendredi. Ton compte fait déjà semblant de dormir.", 0, 2);
    A('d2', 'Vendredi. Dans 48 h tu rouvriras cette app avec un œil fermé.', 1, 2);
  }
  if (F.h < 5) {
    A(
      'h1',
      `Il est ${F.h ? F.h + ' h' : 'minuit'} passé et tu regardes tes comptes. Personne de serein fait ça.`,
      0,
      4,
    );
    if (on.alcool)
      A(
        'h2',
        "À cette heure-ci, soit t'as bu, soit tu cogites. Dans les deux cas pose ta carte.",
        1,
        4,
      );
  }
  vanBias()
    .filter(b => H.big((b.k[0] === 'g' ? H.g : H.c)[b.k.slice(2)] || 0))
    .slice(0, 2)
    .forEach(b => {
      if (b.up) {
        A(
          'q1' + b.k,
          `${b.n} : tu dépenses ${fois(b.x)} plus que tu crois. Le déni, au moins, c'est gratuit.`,
          1,
          3,
        );
        A('q2' + b.k, `${b.n} : tu crois faire attention. En vrai c'est ${fois(b.x)} plus.`, 0, 3);
      } else {
        A(
          'q3' + b.k,
          b.g === 'soiree'
            ? `Tu crois claquer ${fois(b.x)} plus en sorties qu'en vrai. T'es moins fou que tu le racontes.`
            : `${b.n} : tu crois dépenser ${fois(b.x)} plus qu'en vrai. Même ta culpabilité est mal calculée.`,
          1,
          3,
        );
      }
    });
  if (S.vIA && S.vIA.lv === VAN() && Date.now() - S.vIA.at < 10 * DAY)
    S.vIA.L.forEach((t, i) => vanFits(t, H) && A('ia' + S.vIA.at + i, t, undefined, 3));
  if (F.cad >= 2000)
    A('c0', `${e(F.cad)} de cadeaux ${p}. Le Père Noël, c'est toi. En moins bien payé.`, 0, 2);
  if (on.cafe && F.cafe >= 3)
    A('k0', `${nx(F.cafe, 'café')} ${p}. À ce stade, c'est plus une pause, c'est un loyer.`, 0, 2);
  if (on.boul && F.boul >= 4)
    A('k9', `${nx(F.boul, 'passage')} à la boulangerie ${p}. T'es à deux croissants du CAP.`, 0, 2);
  if (F.n >= 40) A('n0', `${F.n} paiements ${p}. Ta carte a pris plus l'air que toi.`, 0, 2);
  if (F.max >= 10000)
    A('m0', `Ta plus grosse dépense ${p} : ${e(F.max)}. On en reparle ou on fait comme si ?`, 0, 2);
  const ok = x => vanFits(x[1], H),
    hard = VAN() === 'hard';
  return {
    mine: [...L, ...habLines(F, H), ...mixLines(F, H), ...(hard ? hardFacts(F, H) : [])],
    punch: [
      ...punchLines(H),
      ...lifeFacts(H),
      ...[...(hard ? hardAny() : []), ...posters(H)].filter(ok),
    ],
    you: tuLines(F, H),
    fete: [...jokesFest(), ...(hard ? hardFest() : [])].filter(ok),
    any: [...jokesAny(), ...mixAny(H)].filter(ok),
    life: lifePool().filter(ok),
    now: momPool(),
  };
}
// Une phrase et ses variantes parlent du même fait
const vanTh = k => k.replace(/(\.\d+|\d+)$/, '');
// Les derniers genres montrés : deux calculs d'heures de boulot à la suite, et on voit la recette
let vanLast = [];
/** Une phrase d'un sujet dont on n'a pas parlé depuis longtemps, avec une chute pas encore servie.
 *  `clash` : rien de gentil. Ce que Claude écrit n'a pas de niveau, il est déjà dans le ton choisi. */
function vanTurn(L, clash) {
  const lv = { hard: 2, trash: 1 }[VAN()] || 0,
    seen = S.vq || [],
    old = new Set(seen),
    used = new Set(S.vqc || []),
    at = new Map(seen.map((k, i) => [vanTh(k), i])),
    ok = L.filter(x => x[1] && (x[2] || 0) <= lv && !(clash && x[2] === 0) && !old.has(x[0]));
  for (const keep of [
    x => !(x[4] && vanLast.includes(x[4])) && !used.has(x[5]),
    x => !used.has(x[5]),
    () => true,
  ]) {
    const by = new Map();
    for (const x of ok.filter(keep)) {
      const k = vanTh(x[0]);
      if (!by.has(k)) by.set(k, []);
      by.get(k).push(x);
    }
    if (!by.size) continue;
    const K = [...by.keys()].sort((a, b) => (at.get(a) ?? -1) - (at.get(b) ?? -1)),
      never = K.filter(k => !at.has(k)),
      t = vanPick(by.get(rnd(never.length ? never : K.slice(0, Math.ceil(K.length / 3))))),
      x = ok.find(x => x[0] === S.vq.at(-1));
    if (x?.[4]) vanLast = [...vanLast, x[4]].slice(-5);
    if (x?.[5]) S.vqc = [...used, x[5]].slice(-90);
    return t;
  }
  return '';
}
const vanFig = t => /\d/.test(t);
// Deux phrases à chiffre à la suite, et on relit son compte
let vanWasFig = false;
// La phrase occupe toujours deux lignes : le début, puis la chute. Ce qui est dessous ne bouge donc
// jamais. La largeur se calcule, pour trier des centaines de phrases sans toucher à la page.
const VAN_FONT = '600 16px Inter';
let _vanW = '',
  _vanX;
const _vanL = new Map();
function vanRoom() {
  const d = $('dash')?.clientWidth || innerWidth - 32,
    full = innerWidth < 900;
  return (full ? (frontFull() ? d + 32 : d) : (d - 12) / 2) - 36;
}
const vanWide = t => {
  _vanX ||= document.createElement('canvas').getContext('2d');
  _vanX.font = '600 16px Inter, system-ui, -apple-system, sans-serif';
  return _vanX.measureText(t).width - t.length * 0.32;
};
/** [La phrase sur deux lignes, sa taille], ou null. Une longue s'écrit un peu plus petit. */
function vanTwo(t, W = vanRoom()) {
  // Le navigateur arrondit chaque mot : deux pixels de marge évitent une ligne de plus
  W -= 2;
  // Mesuré avant l'arrivée de la police, tout serait faux : ces mesures-là ne servent plus ensuite
  const k = W + ' ' + document.fonts.check(VAN_FONT);
  if (k !== _vanW) {
    _vanL.clear();
    _vanW = k;
  }
  if (!_vanL.has(t)) {
    let r = null;
    for (let s = 16; !r && s >= 13; s -= 0.5) {
      const x = vanSplit(t, x => (vanWide(x) * s) / 16 <= W);
      if (x) r = [x, s];
    }
    _vanL.set(t, r);
  }
  return _vanL.get(t);
}
function vanSplit(t, fits) {
  const at = i => t.slice(0, i) + '\n' + t.slice(i + 1),
    two = i => fits(t.slice(0, i)) && fits(t.slice(i + 1)),
    end = [...t.matchAll(/[.?!…](?: »)? (?=[A-ZÀ-Ý«\d])/g)]
      .map(m => m.index + m[0].length - 1)
      .filter(two)
      .pop();
  if (end) return at(end);
  // Une seule phrase : au plus près du milieu, sans laisser un petit mot en bout de ligne
  const mid = t.length / 2,
    bad = i => Math.abs(i - mid) + (/(^|[\s'’])[^\s'’,;:]{1,3}$/.test(t.slice(0, i)) ? 8 : 0),
    gap = [...t.matchAll(/ (?![?!:;»])/g)]
      .map(m => m.index)
      .filter(i => t[i - 1] !== '«' && two(i))
      .sort((a, b) => bad(a) - bad(b))[0];
  return gap ? at(gap) : fits(t) ? t : '';
}
/** Seulement les phrases qui tiennent. Les autres servent encore ailleurs, ou sur un écran plus large. */
function vanFit(P) {
  if (!frontOn()) return P;
  const W = vanRoom();
  return Object.fromEntries(Object.entries(P).map(([k, L]) => [k, L.filter(x => vanTwo(x[1], W))]));
}
/** Pose la phrase dans son bouton. */
function vanPut(b, t) {
  let [x, s] = (frontOn() && vanTwo(t)) || [t];
  b.textContent = x;
  b.style.fontSize = s < 16 ? s + 'px' : '';
  // Le calcul peut se tromper d'un cheveu selon l'appareil : la page a le dernier mot
  while (s > 12 && b.isConnected && b.offsetHeight > 46) b.style.fontSize = (s -= 0.5) + 'px';
}
function vanHome(F) {
  if (!vanOn() || demo || TX.length < 15) return '';
  const t = vanNext(vanFit(vanPool(F)));
  vanWasFig = vanFig(t);
  return t;
}
function vanNext({ punch, mine, you, fete, any, life, now = [] }) {
  const td = dkey(new Date()),
    clash = VAN() !== 'soft',
    calm = L => (vanWasFig ? L.filter(x => !vanFig(x[1])) : L);
  // La fête a la première phrase du jour ; ensuite, on revient à toi
  if (fete.length && S.vFt !== td) {
    S.vFt = td;
    const t = (clash && vanTurn(fete, true)) || vanTurn(fete);
    if (t) return t;
  }
  // Ce que tu viens de payer passe une fois d'office, puis se mêle au reste
  if (now.length && S.vMs !== S.vM.at) {
    S.vMs = S.vM.at;
    const t = vanTurn(now);
    if (t) return t;
  }
  // Surtout des punchlines : une capture doit faire rire quelqu'un qui n'a pas vu le compte
  for (const only of clash ? [true, false] : [false]) {
    const P = [
      [10, calm(punch)],
      [3, calm(life)],
      [3, calm(now)],
      [2.5, calm(mine)],
      [5, calm(you)],
      [0.7, calm(fete)],
      [1.5, calm(any)],
    ];
    while (P.length) {
      let r = Math.random() * P.reduce((a, x) => a + x[0], 0);
      const i = Math.max(
          0,
          P.findIndex(x => (r -= x[0]) <= 0),
        ),
        t =
          vanTurn(P[i][1], only) ||
          // Tout le stock est passé : les plus anciennes reviennent, plutôt que des phrases à chiffres
          (only && !i && P.length === 7 ? vanPick(P[i][1].filter(x => x[2])) : '');
      if (t) return t;
      P.splice(i, 1);
    }
  }
  return vanPick([...punch, ...you, ...mine]) || vanPick([...fete, ...any]);
}
let _van = '',
  _vanAt = 0,
  _vanLv = '';
function vanHold(b, fn) {
  let at = null;
  const kill = e => {
      e.stopPropagation();
      e.preventDefault();
    },
    stop = () => {
      clearTimeout(at?.t);
      at = null;
    };
  b.addEventListener('pointerdown', e => {
    if (e.button) return;
    stop();
    at = {
      x: e.clientX,
      y: e.clientY,
      t: setTimeout(() => {
        at = null;
        // Le doigt qui se relève ne doit ni changer la phrase, ni toucher ce qui vient de s'ouvrir
        document.addEventListener('click', kill, true);
        const free = () => setTimeout(() => document.removeEventListener('click', kill, true), 350);
        ['pointerup', 'pointercancel'].forEach(k =>
          document.addEventListener(k, free, { once: true, capture: true }),
        );
        // Si le relevé du doigt se perd, l'écran ne reste pas sourd
        setTimeout(free, 4000);
        buzz(12);
        fn();
      }, 450),
    };
  });
  b.addEventListener('pointermove', e => {
    if (at && Math.hypot(e.clientX - at.x, e.clientY - at.y) > 8) stop();
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(k => b.addEventListener(k, stop));
  b.addEventListener('contextmenu', e => e.preventDefault());
}
// Une nouvelle phrase à chaque arrivée ; toucher en donne une autre
function vanBar(d) {
  if (!vanOn() || demo) return;
  if (!_van || _vanLv !== VAN() || Date.now() - _vanAt > 6 * 60e3) {
    _van = vanHome();
    _vanLv = VAN();
    _vanAt = Date.now();
    if (_van) save();
  }
  if (!_van) return;
  d.insertAdjacentHTML(
    'afterbegin',
    `<div class="vanw"><button class="vanne" aria-label="${esc(_van)} Une autre" aria-description="Appui long pour partager"></button></div>`,
  );
  const put = d.querySelector('.vanne');
  vanPut(put, _van);
  // Une fois dans la page et la police prête, on vérifie pour de bon
  document.fonts
    .load(VAN_FONT)
    .catch(() => {})
    .then(() => put.isConnected && vanPut(put, _van));
  vanHold(d.querySelector('.vanne'), () => cardsSheet('phrase', _van));
  festDay();
  if (!peeking)
    setTimeout(() => {
      lifeAsk().catch(() => {});
      momAsk().catch(() => {});
    }, 2500);
  // Les chiffres ne changent pas entre deux touches : les recompter à chaque fois se sentirait
  let F;
  d.querySelector('.vanne').onclick = e => {
    const b = e.currentTarget;
    _van = jokeTap() || vanHome((F ||= vanFacts())) || _van;
    _vanAt = Date.now();
    save();
    lifeAsk().catch(() => {});
    b.setAttribute('aria-label', _van + ' Une autre');
    const f = () => {
      vanPut(b, _van);
      if (!RM() && b.animate)
        b.animate(
          [
            { opacity: 0, transform: 'translateY(8px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 260, easing: 'cubic-bezier(.16,1,.3,1)' },
        );
    };
    if (!RM() && b.animate)
      b.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(-6px)' }], {
        duration: 120,
      }).onfinish = f;
    else f();
  };
}
// Devine : réaction à une réponse. Pas à chaque fois, sinon ça lasse
function vanQuiz(q, a, p) {
  if (!vanOn()) return '';
  const g = (q.topic || '').slice(2).split('|')[0],
    t0 = q.topic?.[0],
    gr = t0 === 'g' ? g : t0 === 'c' ? grp(g) : q.ids?.[0]?.g || '',
    L = [],
    A = (k, t, tr, w) => L.push([k, t, tr, w]),
    est = q.k === 'est',
    up = est && q.real > a,
    d = est ? Math.abs(q.real - a) : 0,
    eur = q.unit === '€';
  if (!VANG.has(gr) && gr && t0 !== 't' && t0 !== 'w' && t0 !== 'n') return '';
  const own = p >= 55 ? q.good : q.bad;
  if (own) return own;
  if (
    est
      ? p >= 80 && Math.random() < 0.45
      : p === 100
        ? Math.random() < 0.6
        : p >= 25 && Math.random() < 0.5
  )
    return '';
  if (est && p >= 80) {
    A('k1', "Tu sais exactement combien tu gâches. C'est presque pire.", 1);
    A('k2', 'Précis. Dommage que ce soit pas noté au bac.', 0);
    A('k3', "T'as pas deviné, t'as avoué.", 1);
    A('k4', 'Respect. Ton banquier te suit sur Insta ?', 0);
  } else if (est && up) {
    A('u1', "Le déni, au moins, c'est gratuit.", 0);
    A('u2', "T'as compté sur les doigts d'une main ?", 1);
    if (eur && d >= 500) {
      A('u3', `Les ${f0(d)} d'écart, on les met sur le compte de l'innocence.`, 0);
      A('u4', `Il te manque ${f0(d)}. Ton compte, lui, les a sentis passer.`, 0);
    }
    if (gr === 'soiree' && eur) {
      A('us1', "Le reste, t'étais plus en état de compter.", 1, 3);
      A('us2', "Et ça, c'est sans les verres que t'as grattés.", 1, 3);
      A('us3', '« Je bois un verre et je rentre. » Le verre :', 0, 3);
    }
    if (gr === 'bouffe' && eur) {
      A('ub1', "T'as oublié les frites. Toutes les frites.", 0, 3);
      A('ub2', "Ta carte s'en souvenait, elle.", 1, 3);
    }
    if (gr === 'shopping' && eur) {
      A('uh1', 'Tout ça pour porter le même pull.', 0, 3);
      A('uh2', "Au moins t'es fauché avec du style. Enfin, fauché.", 1, 3);
    }
    if (gr === 'abo' && eur) A('uo1', "Tu payes des trucs dont t'as oublié le nom.", 0, 3);
    if (gr === 'transport' && eur) A('ut1', 'Tant que ça pour arriver en retard.', 0, 3);
  } else if (est) {
    A('o1', "T'as une pire image de toi que ta carte bleue.", 0);
    A('o2', 'Tu te flagelles pour rien. Enfin, pour ça.', 1);
    if (gr === 'soiree') {
      A('os1', "T'es moins fêtard que tu le racontes. C'est presque triste.", 1, 3);
      A('os2', 'Tu te prends pour une légende. Le barman te remet même pas.', 1, 3);
    }
    if (gr === 'bouffe') A('ob1', 'La friteuse est vexée. Elle croyait compter plus que ça.', 1, 3);
    if (gr === 'shopping') A('oh1', 'Moins que prévu. Ça se voit sur la tenue.', 1, 3);
  } else if (q.k === 'op') {
    if (p) {
      A('p1', 'Tu te souviens de ça, mais pas de tes cours.', 0);
      A('p2', 'Mémoire parfaite pour les conneries.', 1);
    } else {
      A('p3', 'Trou noir. Ton relevé, lui, était sobre.', 1);
      A('p4', "T'y étais. Ta carte a des preuves.", 0);
      A('p5', "C'est grave, c'est toi qui as payé.", 0);
    }
  } else if (q.k === 'order') {
    if (p === 100) A('r1o', "Classement parfait. T'as enfin un podium.", 1);
    else if (!p) A('r2o', "Exactement à l'envers. Faut un talent.", 0);
  } else if (p) {
    A('c1', 'Même une horloge cassée a raison deux fois par jour.', 0);
    A('c2', 'Coup de bol, mais je prends.', 0);
  } else {
    A('c3', "C'est ton argent, hein. Juste pour info.", 0);
    A('c4', "Une chance sur deux et t'as choisi l'autre.", q.opts.length > 2 ? 9 : 0);
    A('c5', 'Tu dépenses en mode avion ou quoi ?', 0);
    A('c6', 'Confiant et faux. Tout un art de vivre.', 1);
  }
  const m = est ? (p >= 80 ? 'juste' : up ? 'plus' : 'moins') : p ? 'oui' : 'non';
  return vanPick([...L.filter(x => x[2] !== 9), ...hardQuiz(m)]);
}
function vanEnd(sc) {
  if (!vanOn()) return '';
  const L = [],
    A = (k, t, tr) => L.push([k, t, tr]);
  if (sc >= 80) {
    A('e1', 'Tu connais tes dépenses par cœur et tu continues. Aucune excuse.', 1);
    A('e2', 'Lucide et dépensier. Le pire combo.', 0);
  } else if (sc >= 55) {
    A('e3', 'Pas mal. Tu fonces dans le mur, mais les yeux ouverts.', 0);
    A('e4', 'La moyenne. Comme au lycée, sans forcer.', 1);
  } else if (sc >= 30) {
    A('e5', 'Tu gères ton argent comme un serveur gère un groupe de 14.', 0);
    A('e6', "T'as une vision très artistique de ton compte.", 0);
    A('e7', 'Franchement, ta carte bleue devrait avoir un tuteur.', 1);
  } else {
    A('e8', "C'est bien ton compte, au moins ? Vérifie le nom.", 0);
    A('e9', "Au pif, t'aurais fait mieux. Littéralement.", 1);
    A('e10', "On va dire que t'étais bourré.", 1);
  }
  return vanPick([...L, ...hardQuiz(sc >= 80 ? 'haut' : sc >= 30 ? 'milieu' : 'bas')]);
}
// Une réaction quand tu ajoutes une dépense à la main
function vanAdd(t) {
  if (!vanOn() || t.amt >= 0 || Math.random() < 0.35) return '';
  const h = t.noTime ? null : +t.d.slice(11, 13),
    L = [],
    A = (k, x, tr) => L.push([k, x, tr]);
  // « Encore » n'est vrai que si ça revient souvent ; un repas du midi ne mérite aucune remarque
  const d0 = E.effDate(t),
    gras = t.cat === 'fastfood' || t.cat === 'livraison',
    again =
      TX.filter(x => {
        const d = E.dayDiff(d0, E.effDate(x));
        return x.cat === t.cat && x.amt < 0 && d >= 0 && d <= 14;
      }).length >= 3;
  if (gras && (!again || (t.cat === 'fastfood' && isMidi(t)))) return '';
  if (ALCO.has(t.cat)) {
    if (again) A('x1', 'Encore ? Ok, je note, je juge pas.', 0);
    A('x2', 'Noté. Ton foie est en copie.', 1);
    if (h != null && h < 6) A('x3', `À ${h} h. Que des bonnes décisions.`, 0);
  } else if (gras) {
    A('x4', 'Noté. Ton frigo fait la gueule.', 0);
    A('x5', 'Noté. La cuisine, ce sera demain.', 0);
  } else if (t.cat === 'vetements') A('x6', "Noté. Il t'en fallait un dixième, c'est sûr.", 0);
  const m = ALCO.has(t.cat) ? 'bar' : gras ? 'gras' : t.cat === 'vetements' ? 'sapes' : '';
  return vanPick([...L, ...(m ? hardQuiz(m) : [])].filter(x => again || !/encore/i.test(x[1])));
}
// Claude : la vanne de fin de partie, et quelques-unes pour l'accueil
// Envoyé : noms de catégories, montants devinés et réels, écart moyen. Ni libellé, ni
// commerçant, ni date, ni solde.
const vanAI = () => vanOn() && !!sample && S.ia !== false && !demo;
function vanData(st, sc) {
  const nm = q => {
      const t = q.topic || '',
        id = t.slice(2);
      return t === 'tot'
        ? 'Total des dépenses'
        : t[0] === 'g'
          ? GROUPS[id]?.[0]
          : t[0] === 'c'
            ? CAT[id]?.n
            : t[0] === 'm'
              ? CAT[q.ids?.[0]?.c]?.n
              : '';
    },
    ok = q =>
      q.topic === 'tot' ||
      VANG.has(
        q.topic?.[0] === 'g'
          ? q.topic.slice(2)
          : q.topic?.[0] === 'c'
            ? grp(q.topic.slice(2))
            : q.ids?.[0]?.g,
      );
  return {
    score: sc,
    reponses: st.R.filter(r => r.q.k === 'est' && ok(r.q) && nm(r.q)).map(r => ({
      quoi: nm(r.q),
      periode: r.q.lab || '',
      il_pensait: quizFmt(r.a, r.q.unit),
      en_vrai: quizFmt(r.q.real, r.q.unit),
    })),
    habitudes: vanBias()
      .slice(0, 4)
      .map(b => `${b.n} : dépense ${fois(b.x)} ${b.up ? 'plus' : 'moins'} que ce qu'il croit`),
  };
}
// Chaque nombre cité doit venir des données ; sinon la phrase est jetée
/** Tous les nombres d'un texte viennent des données. */
function vanNums(t, D) {
  const nums = x =>
      (
        String(x)
          .replace(/(\d)[\s\u00a0\u202f](?=\d{3})/g, '$1')
          .match(/\d+(?:[.,]\d+)?/g) || []
      ).map(v => v.replace(',', '.')),
    ok = new Set(nums(JSON.stringify(D)));
  return nums(t).every(n => ok.has(n));
}
function vanCheck(t, D) {
  t = String(t || '')
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/^["«\s]+|["»\s]+$/g, '')
    .trim();
  if (t.length < 12 || t.length > 150 || /https?:|[<>{}]/.test(t)) return '';
  return vanNums(t, D) ? t : '';
}
const VAN_TON = {
  cru: 'pote qui le démonte sans aucune pitié, humour noir et sale, gros mots bienvenus (putain, merde, abruti, bordel), toujours pour rire',
  trash: 'pote qui le clashe fort et méchamment, second degré, trash, sans insulte directe',
  gentil: 'pote qui taquine gentiment',
};
const vanTon = () => ({ hard: 'cru', trash: 'trash' })[VAN()] || 'gentil';
async function vanClaude(st, sc) {
  const D = vanData(st, sc),
    ton = vanTon();
  const r = await ask(
    `Tu écris les vannes d'une app de budget pour un jeune en France. Il vient de jouer à deviner ses propres dépenses. Ton : ${VAN_TON[ton]}, tutoiement, français parlé.
Écris UNE vanne sur son résultat : compare ce qu'il croyait et la réalité, avec le détail le plus ridicule. Puis 5 vannes courtes pour l'écran d'accueil, sans aucun chiffre, sur ses postes de dépenses ci-dessous.
Règles : une phrase ou deux courtes, 120 caractères max, une vraie chute. N'invente aucun chiffre, lieu ou événement : seulement les données. Pas d'emoji, pas de tiret long, pas de morale ni de conseil. Moque-toi de ses dépenses et de sa mauvaise foi, jamais de son physique, sa santé, sa famille, ses origines, sa sexualité ou sa pauvreté. N'encourage jamais à boire.
Exemples du ton : « Tu pensais 50 €, c'est 23. T'es moins fêtard que tu le racontes. » « Ton frigo se sent trompé. »
Données : ${JSON.stringify(D)}
Réponds UNIQUEMENT en JSON : {"bilan":"…","accueil":["…","…","…","…","…"]}`,
    { cache: false },
    'vanne',
    () => ['vannes', { ...D, score: String(D.score), ton }],
  );
  const L = (Array.isArray(r?.accueil) ? r.accueil : [])
    .map(t => vanCheck(t, {}))
    .filter(Boolean)
    .slice(0, 5);
  if (L.length) S.vIA = { at: Date.now(), lv: VAN(), L };
  save();
  return vanCheck(r?.bilan, D);
}
