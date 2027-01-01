// Méthodes de budget : combien, sur quoi, et comment l'accueil le dit. L'épargne n'est retirée que
// par les deux méthodes qui la promettent. Le choix vit dans S.autoBud : `style` pour la méthode,
// `o` pour ses réglages, `at` pour le jour où elle commence.
const MT = {
    conseil: 'Conseillé pour toi',
    libre: 'Libre après les charges',
    battre: 'Faire mieux que le mois dernier',
    semaine: 'À la semaine',
    weekend: 'Semaine et week-end',
    jour: 'Cagnotte du jour',
    paie: "Jusqu'à la paie",
    fois: 'Par sortie',
    plafonds: 'Des maximums',
    plaisir: "Plaisirs d'abord",
    plancher: 'Juste une alerte',
    habits: "Mettre de côté d'abord",
    503020: '50 / 30 / 20',
    moi: 'Tout régler moi-même',
  },
  MT_LIST = [
    ['', ['conseil']],
    ['Au fil des jours', ['semaine', 'weekend', 'jour', 'paie']],
    ['Selon ce que tu aimes', ['fois', 'plafonds', 'plaisir']],
    ['Un seul chiffre', ['libre', 'battre', 'plancher']],
    ['Pour mettre de côté', ['habits', '503020']],
    ['À la main', ['moi']],
  ],
  MT_SAVE = ['habits', '503020', 'moi'],
  // Rien de choisi : le conseil, plutôt que tout ce qui rentre
  mtK = () =>
    S.autoBud?.on
      ? S.autoBud.style in MT
        ? S.autoBud.style
        : 'habits'
      : S.budget != null || S.epargne !== DEF.epargne
        ? 'moi'
        : 'conseil',
  // Les enveloppes se calculent, sauf quand la personne a posé les siennes sans méthode
  mtAuto = () => S.autoBud?.on || (mtK() === 'conseil' && !Object.values(S.bud).some(Boolean)),
  mtEnv = () => (mtAuto() ? S.budLock || (S.budLock = {}) : S.bud),
  mtO = k => S.autoBud?.o?.[k],
  // Une somme ronde, au-dessous : 87 € par semaine se retient moins bien que 85
  mtNice = v => {
    const q = v >= 10000 ? 1000 : v >= 4000 ? 500 : v >= 500 ? 100 : 50;
    return Math.max(0, Math.floor(v / q) * q);
  },
  mtDays = s => Math.round((s.b - s.a) / DAY),
  mtSum = o => Object.values(o).reduce((x, y) => x + y, 0),
  MT_FLOOR = 5000,
  NO_OPS = { cur: [], upL: [], sp: { m: {} } };

/** Les charges, par catégorie. Un montant fixé à la main passe devant le calcul. */
function mtFixed(x) {
  const out = {},
    f = fixedOf(x, monthlyAvg());
  for (const g in f)
    out[g] =
      (mtAuto() ? S.budLock?.[g] : S.bud[g]) ||
      Math.ceil(Math.max(f[g].avg, f[g].subs, f[g].now) / 100) * 100;
  return out;
}
// Ce que la personne vit d'habitude, charges à part
const mtUsual = () =>
  once('mtusual', () => {
    const ma = monthlyAvg(),
      f = mtFixed(NO_OPS);
    return {
      fix: mtSum(f),
      life: Object.entries(ma.m).reduce((x, [g, v]) => x + (g in f ? 0 : v), 0),
    };
  });
/** Le budget que l'app conseille : de quoi vivre comme d'habitude, sans passer ce qui rentre. */
function mtAdvice(s) {
  const ma = monthlyAvg(),
    usual = ma.n ? ma.tot : 0,
    guess = s.plan.kind === 'def',
    rev = guess && usual ? 0 : s.rev,
    fix = mtUsual().fix,
    q = v => (v >= 20000 ? 1000 : 500),
    up = v => Math.ceil(v / q(v)) * q(v),
    dn = v => Math.floor(v / q(v)) * q(v),
    r = { usual, fix, n: ma.n, max: dn(rev * 0.97) };
  if (!usual) return { ...r, v: dn(rev * 0.9), why: guess ? 'def' : 'neuf' };
  if (!rev) return { ...r, v: up(usual), why: 'sans' };
  // L'habitude, pas plus : la marge reste sur le compte tant qu'on ne la demande pas
  const v = Math.min(up(usual), r.max);
  if (v < fix) return { ...r, v: up(fix), why: 'charges' };
  return { ...r, v, why: usual > rev ? 'trop' : v < usual ? 'juste' : 'vie' };
}
// Plus serré ou plus large que le conseil. Les charges ne se serrent pas.
function mtPace(s, ton) {
  const a = mtAdvice(s),
    q = v => Math.floor(v / 500) * 500;
  if (ton === 'large') return Math.max(a.v, a.max);
  if (ton !== 'serre') return a.v;
  return Math.min(a.v, q(a.fix + Math.max(0, Math.min(a.usual || a.v, a.v) - a.fix) * 0.85) || a.v);
}
// La vie courante conseillée, par jour. Des charges trop lourdes ne la font pas tomber à zéro.
function mtDaily(s) {
  const { fix, life } = mtUsual();
  return Math.max(0, mtAdvice(s).v - fix, life * 0.7) / 30.44;
}
// La part du vendredi, du samedi et du dimanche, soirée après minuit comprise
function mtShare() {
  const today = dkey(new Date()),
    ex = excSet(),
    f = fixedOf(NO_OPS, monthlyAvg());
  let end = 0,
    all = 0;
  inR(dkey(addD(new Date(), -84)), today).forEach(t => {
    if (t.amt >= 0 || ex.has(t.id) || t.demo) return;
    const by = spendBy([t]).m,
      v = Object.keys(by).reduce((x, g) => x + (g in f ? 0 : by[g]), 0);
    all += v;
    if ([5, 6, 0].includes(E.pYMD(t.noTime ? t.d.slice(0, 10) : nightKey(t.d)).getDay())) end += v;
  });
  return all ? Math.min(0.8, Math.max(0.3, end / all)) : 0.55;
}
const mtWeek = s => mtO('semaine') ?? mtNice(mtDaily(s) * 7),
  mtDay = s => mtO('jour') ?? mtNice(mtDaily(s)),
  mtEnds = s => {
    if (mtO('weekend')) return mtO('weekend');
    const w = mtNice(mtDaily(s) * 7),
      e = Math.min(w, Math.round((w * mtShare()) / 500) * 500);
    return [w - e, e];
  },
  mtLess = () => mtO('battre') ?? 5,
  // La période juste avant celle qu'on regarde, si elle est complète
  mtPrev = as => {
    const p = monthlyAvg().P.find(x => x.p.as < as);
    return p?.use === 1 ? p : null;
  },
  mtPrevName = p =>
    p.p.roll || p.p.a.getDate() !== 1
      ? "la période d'avant"
      : p.p.a.toLocaleDateString('fr-FR', { month: 'long' });

/** Le budget de la période. `x` porte ses opérations : stats() le demande avant d'exister. */
function mtTotal(x) {
  const k = mtK();
  if (k === 'conseil') return mtO('conseil') ?? mtPace(x, mtO('ton'));
  // Libre veut dire sans catégorie, pas tout l'argent qui rentre
  if (['plaisir', 'fois', 'plafonds'].includes(k)) return mtAdvice(x).v;
  if (k === 'battre') {
    const p = mtPrev(x.as);
    return p ? Math.round((p.sp.tot * (100 - mtLess())) / 100) : mtAdvice(x).v;
  }
  if (!['semaine', 'weekend', 'jour'].includes(k))
    return x.plan.kind === 'def' ? mtAdvice(x).v : x.rev;
  const n = mtDays(x),
    per = k === 'jour' ? mtDay(x) * 7 : k === 'semaine' ? mtWeek(x) : mtSum(mtEnds(x));
  return mtSum(mtFixed(x)) + Math.round((per * n) / 7);
}

// Dépensé et à venir entre deux jours, charges à part
function mtLife(s, from, to) {
  const f = s.mtF || (s.mtF = fixedOf(s, monthlyAvg())),
    by = spendBy(inR(from, to)).m;
  return {
    v: Object.keys(by).reduce((x, g) => x + (g in f ? 0 : by[g]), 0),
    up: s.upL
      .filter(o => ymd(o.d) >= dkey(new Date()) && ymd(o.d) < to && !(grp(o.s.cat) in f))
      .reduce((x, o) => x + o.s.amt, 0),
  };
}
const MT_FACE = {
  semaine: (s, now) => mtSpan(s, now, 0, 7),
  weekend: (s, now) => mtSpan(s, now, ...((now.getDay() + 6) % 7 < 4 ? [0, 4] : [4, 7])),
  jour(s, now) {
    const D = mtDay(s),
      today = dkey(now),
      at = S.autoBud.at || '',
      from = at > s.as && at <= today ? at : s.as,
      n = E.dayDiff(today, from) + 1,
      old = mtLife(s, from, today).v,
      out = mtLife(s, today, ymd(addD(now, 1))),
      kept = D * (n - 1) - old,
      left = D * n - old - out.v - out.up,
      back = D ? Math.ceil(-left / D) : 0;
    return {
      left,
      t: left < 0 ? 'Cagnotte dans le rouge' : "À dépenser aujourd'hui",
      sub:
        left < 0
          ? `à zéro après ${back} jour${back > 1 ? 's' : ''} sans dépenser`
          : `<b>${esc(f0(D))} par jour</b>${Math.abs(kept) < 50 ? '' : kept > 0 ? `, plus ${esc(f0(kept))} gardés` : `, moins ${esc(f0(-kept))} pris en avance`}`,
      w: left < 0 ? 'Cagnotte à zéro' : "Aujourd'hui",
      nm: 'Cagnotte',
      of: ['ta cagnotte', 'vide'],
      to: "aujourd'hui",
      each: `${f0(D)} par jour`,
      r: (out.v + out.up) / Math.max(1, left + out.v + out.up),
      l: `${f0(out.v)} dépensés aujourd'hui`,
      how: [
        [`${n} jour${n > 1 ? 's' : ''} à ${f0(D)}`, D * n, `Depuis le ${dSay(from)}`],
        ['Déjà dépensé', -old - out.v, 'Charges à part'],
        out.up && ["À venir aujourd'hui", -out.up],
      ],
      end: left < 0 ? 'Cagnotte' : "À dépenser aujourd'hui",
    };
  },
  paie(s, now) {
    const f = forecast(62),
      u = untilPay(f),
      n = u ? E.dayDiff(u.pay.k, dkey(now)) : 0;
    if (n < 1) return null;
    const job = /^rev_(job|stage)/.test(u.pay.cat || ''),
      what = job ? 'ta paie' : 'ta prochaine rentrée';
    return {
      left: u.left,
      still: true,
      t: u.left < 0 ? `Il manquera avant ${what}` : `Il te reste jusqu'à ${what}`,
      sub:
        u.left < 0
          ? `${esc(evN(u.pay.name))} le ${esc(dSay(u.pay.k))}`
          : `soit <b>${esc(f0(u.left / n))} par jour</b> jusqu'au ${esc(dSay(u.pay.k))}`,
      to: `jusqu'au ${dSay(u.pay.k)}`,
      live: [
        `Il te reste {face} jusqu'au ${dSay(u.pay.k)}`,
        `Il manquera {-face} avant le ${dSay(u.pay.k)}`,
      ],
      w: u.left < 0 ? 'Il manquera' : `Jusqu'au ${dNear(u.pay.k)}`,
      each: `${f0(Math.max(0, u.left) / n)} par jour`,
      l: `${f0(f.now)} sur ton compte`,
      rr: u.out ? `${f0(u.out)} à payer d'ici là` : '',
      how: [
        ['Sur ton compte', f.now],
        u.inn && ["À recevoir d'ici là", u.inn],
        u.out && ["À payer d'ici là", -u.out, 'Loyer, abonnements, achats prévus'],
        f.floor && ['À garder', -f.floor],
      ],
      end: `Jusqu'au ${dSay(u.pay.k)}`,
      days: n,
    };
  },
  plancher(s) {
    const f = forecast(s.roll ? 30 : Math.max(7, s.dl));
    if (!f.known || !f.pace) return null;
    const left = f.V[f.low] - f.floor,
      bad = left < 0,
      day = bad ? f.K[f.under] : f.K.at(-1);
    return {
      left,
      still: true,
      t: bad ? 'Attention, il manquera' : "Marge en vivant comme d'habitude",
      sub: bad
        ? `sous ${esc(f0(f.floor))} dès le <b>${esc(dSay(day))}</b>`
        : `jamais sous ${esc(f0(f.floor))} jusqu'au ${esc(dSay(day))}`,
      live: ['Encore {face} de marge', 'Il manquera {-face}'],
      w: bad ? 'Il manquera' : 'Marge',
      each: bad ? `dès le ${dNear(day)}` : `jusqu'au ${dNear(day)}`,
      l: `${f0(f.now)} sur ton compte`,
      rr: `au plus bas ${f0(f.V[f.low])} le ${dNear(f.K[f.low])}`,
      how: [
        ['Ton compte au plus bas', f.V[f.low], `Prévu le ${dSay(f.K[f.low])}`],
        ['Ton minimum', -f.floor],
      ],
      end: 'Marge',
    };
  },
  battre(s, now) {
    const p = mtPrev(s.as);
    if (!p) return null;
    const big = new Set(monthlyAvg().big),
      day = E.dayDiff(dkey(now), s.as) + 1,
      same = dkey(addD(p.p.a, day)),
      was = spendBy(inR(p.p.as, same < p.p.bs ? same : p.p.bs).filter(t => !big.has(t))).tot,
      left = was - s.sp.tot,
      n = mtPrevName(p),
      than = n.startsWith('la ') ? `que ${n}` : `qu'en ${n}`;
    return {
      left,
      still: true,
      t: `${left < 0 ? 'Plus' : 'Moins'} ${than}`,
      sub: `<b>${esc(f0(was))}</b> dépensés à la même date, ${esc(f0(s.sp.tot))} cette fois`,
      w: `${left < 0 ? 'Plus' : 'Moins'} ${n.startsWith('la ') ? "qu'avant" : than}`,
      each: 'à la même date',
      r: s.sp.tot / Math.max(1, s.dispo),
      mark: was / Math.max(1, s.dispo),
      l: `${fm(s.sp.tot)} sur ${f0(s.dispo)}`,
      rr: `jour ${day} sur ${mtDays(s)}`,
      how: [
        [`Dépensé à la même date`, was, cap(n)],
        ['Dépensé cette fois', -s.sp.tot],
      ],
      end: left < 0 ? 'De plus' : 'De moins',
    };
  },
};
// Un bout de semaine. Choisie en cours de route, la méthode ne compte que les jours qui restent.
function mtSpan(s, now, i, j) {
  const mon = addD(now, -((now.getDay() + 6) % 7)),
    at = S.autoBud.at || '',
    we = mtK() === 'weekend',
    W = we ? mtEnds(s) : [mtWeek(s)],
    part = (x, y, amt) => {
      const a = ymd(addD(mon, x)),
        b = ymd(addD(mon, y)),
        from = at > a && at < b ? at : a,
        n = E.dayDiff(b, from);
      return { a, b, from, n, amt: Math.round((amt * n) / (y - x)), cut: n < y - x };
    },
    P = part(i, j, i ? W[1] : W[0]),
    L = mtLife(s, P.from, P.b),
    before = i && at <= ymd(addD(mon, 3)) ? part(0, 4, W[0]) : null,
    kept = before ? before.amt - mtLife(s, before.from, before.b).v : 0,
    tot = P.amt + kept,
    left = tot - L.v - L.up,
    n = E.dayDiff(P.b, dkey(now)),
    name = i ? 'le week-end' : we ? 'la semaine' : 'cette semaine',
    end = i || !we ? 'dimanche' : 'jeudi';
  return {
    left,
    t:
      left < 0
        ? i
          ? 'Week-end dépassé'
          : 'Semaine dépassée'
        : `Il te reste ${we ? 'pour ' : ''}${name}`,
    sub:
      left < 0
        ? !i && we
          ? 'à prendre sur ton week-end'
          : 'ça repart lundi'
        : n > 1
          ? `soit <b>${esc(f0(left / n))} par jour</b> jusqu'à ${end}`
          : `dernier jour, ${end === 'jeudi' ? 'demain le week-end' : 'ça repart demain'}`,
    nm: i ? 'Ce week-end' : 'Cette semaine',
    of: i ? ['ton week-end', 'dépassé'] : ['ta semaine', 'dépassée'],
    to: `jusqu'à ${end}`,
    live: [
      `Il te reste {face} jusqu'à ${end}`,
      `${i ? 'Week-end dépassé' : 'Semaine dépassée'} de {-face}`,
    ],
    // Le chiffre ne vaut plus rien une fois ces jours passés
    until: E.pYMD(P.b).getTime(),
    w:
      left < 0
        ? i
          ? 'Week-end dépassé'
          : 'Semaine dépassée'
        : i
          ? 'Ce week-end'
          : 'Cette semaine',
    each: left < 0 ? 'ça repart lundi' : `${f0(left / n)} par jour`,
    r: (L.v + L.up) / Math.max(1, tot),
    mark: 1 - (n - 1) / P.n,
    l: `${fm(L.v)} dépensés sur ${f0(Math.max(0, tot))}`,
    how: [
      [
        i ? 'Ton week-end' : we ? 'Du lundi au jeudi' : 'Ta semaine',
        P.amt,
        P.cut ? `Sa part depuis le ${dSay(P.from)}` : '',
      ],
      kept && [
        kept > 0 ? 'Gardé en semaine' : 'Pris en semaine',
        kept,
        'Du lundi au jeudi, charges à part',
      ],
      ['Déjà dépensé', -L.v, 'Charges à part'],
      L.up && ["À venir d'ici là", -L.up],
    ],
    end: left < 0 ? 'Dépassement' : 'Il te reste',
    days: n,
    seg: ymd(mon),
  };
}
/** Le chiffre du haut quand la méthode a le sien, `i` jours plus tard. Rien : c'est celui du mois. */
function mtFace(s, i = 0) {
  if (!s.live || !MT_FACE[mtK()]) return null;
  const F = MT_FACE[mtK()](s, addD(E.pYMD(dkey(new Date())), i));
  if (!F) return null;
  const end = dataEnd(),
    late = !end || ['paie', 'plancher'].includes(mtK()) ? 0 : E.dayDiff(dkey(new Date()), end);
  F.left = Math.round(F.left);
  F.over = F.left < 0;
  F.how = F.how.filter(Boolean);
  F.rr ??= s.rav < 0 ? `mois dépassé de ${f0(-s.rav)}` : `${f0(s.rav)} ce mois-ci`;
  F.note = late >= 3 ? `rien de noté depuis le ${dSay(end)}` : '';
  return F;
}
// Ce qui reste là, maintenant : sur ces jours-ci quand la méthode en parle, sinon sur le mois
const mtRest = s => {
  const F = mtFace(s);
  return F?.to
    ? { left: F.left, to: F.to }
    : { left: s.rav, to: `jusqu'au ${dSay(dkey(addD(s.b, -1)))}` };
};
const MT_WHY =
  '<div class="hwhy"><span>Comment c\'est calculé</span><svg class="i"><use href="#i-r"/></svg></div>';
const mtHero = (F, low) =>
  `<div class="hl">${esc(F.t)}</div><div class="hv">${esc(f0(Math.abs(F.left)))}</div><div class="hs">${F.sub}</div>${F.note ? `<div class="hs">${esc(F.note)}</div>` : ''}${low || ''}${F.r == null ? '<div class="hbar no"></div>' : `<div class="hbar"><i class="${F.over ? 'over' : ''}" style="width:${(100 * clamp01(F.r)).toFixed(1)}%"></i>${F.mark == null ? '' : `<b style="left:calc(${(100 * clamp01(F.mark)).toFixed(1)}% - 1px)"></b>`}</div>`}<div class="hrow"><span>${esc(F.l)}</span><span>${esc(F.rr)}</span></div>${low == null ? '' : MT_WHY}`;

// Une sortie, un kebab : compter en fois. Une soirée compte pour une, verres, repas et retour compris.
const MT_ONE = {
    sortie: 'Sortie',
    fastfood: 'Fast-food',
    livraison: 'Livraison',
    resto: 'Restaurant',
    cafe: 'Café',
    boulangerie: 'Boulangerie',
    bar: 'Bar',
    vetements: 'Vêtements',
    en_ligne: 'Achat en ligne',
    vtc: 'VTC',
    cine: 'Cinéma',
    jeux_achat: 'Jeu',
  },
  mtOne = c => MT_ONE[c] || CAT[c]?.n || c,
  mtIc = c => (c === 'sortie' ? icon('soiree', 's') : cic(c, 's'));
function mtRuns(c, from, to, nights) {
  if (c === 'sortie') return nights;
  const D = {},
    out = new Set(nights.map(r => r.k));
  inR(from, to).forEach(t => {
    if (t.amt >= 0 || t.demo) return;
    const v = parts(t).reduce((x, p) => x - (p.c === c ? p.v : 0), 0),
      h = t.noTime ? 12 : +t.d.slice(11, 13);
    if (!(v > 0)) return;
    const eve = h < NIGHT_END ? ymd(addD(E.pYMD(t.d.slice(0, 10)), -1)) : t.d.slice(0, 10);
    if (NIGHTC.has(c) && (h < NIGHT_END || h >= 17) && out.has(eve)) return;
    D[eve] = (D[eve] || 0) + v;
  });
  return Object.entries(D).map(([k, v]) => ({ k, v }));
}
const mtNights = (from, to) => {
  const L = nightPast().filter(r => r.k >= from && r.k < to),
    n = nightNow(),
    v = n ? nightSpent(n) : 0,
    k = n && dkey(new Date(n.at));
  return v > 0 && !L.some(r => r.k === k) && k >= from ? [...L, { k, v }] : L;
};
// Ce qui revient assez pour se compter, au prix et au nombre d'habitude
function mtIdeas() {
  const from = dkey(addD(new Date(), -91)),
    to = dkey(new Date()),
    m = coverage(from, to).days / 30.44,
    sure = m >= 0.8,
    { fix, life } = mtUsual(),
    // Au-dessus de ses moyens : les mêmes sorties, moins souvent
    calm = Math.min(1, Math.max(0.3, (mtAdvice(stats(0)).v - fix) / Math.max(1, life))),
    nights = sure ? mtNights(from, to) : [],
    L = (sure ? Object.keys(MT_ONE) : [])
      .map(c => {
        const R = mtRuns(c, from, to, nights)
            .map(r => r.v)
            .sort((a, b) => a - b),
          mid = R[R.length >> 1] || 0,
          q = mid > 3000 ? 500 : 100;
        return {
          c,
          v: Math.ceil(mid / q) * q,
          n: Math.max(1, Math.round((R.length / m) * calm)),
          k: R.length,
        };
      })
      .filter(r => r.k >= 2 && r.k / m >= 0.7)
      .sort((a, b) => b.v * b.n - a.v * a.n);
  return L.length
    ? L.slice(0, 6)
    : [
        { c: 'sortie', v: 2500, n: 3, k: 0 },
        { c: 'fastfood', v: 1000, n: 4, k: 0 },
        { c: 'resto', v: 2000, n: 2, k: 0 },
      ];
}
const mtTimes = () => mtO('fois') || mtIdeas().slice(0, 3);
/** Où en est chaque « fois » de la période : combien il en reste, et à quel prix. */
function mtLeft(s) {
  const L = mtTimes(),
    nights = L.some(r => r.c === 'sortie') ? mtNights(s.as, s.bs) : [];
  return L.map(r => {
    const R = mtRuns(r.c, s.as, s.bs, nights),
      x = R.reduce((a, o) => a + o.v, 0),
      left = Math.max(0, r.n - R.length),
      each = left ? Math.max(0, Math.floor((r.v * r.n - x) / left / 100) * 100) : 0;
    return { ...r, done: R.length, x, left, each: Math.min(r.v, each) };
  });
}
function mtStrip(s) {
  return `<div class="card mts">${mtLeft(s)
    .map(r => {
      const late = r.done > r.n,
        dry = r.left && r.each < 100,
        say = late
          ? `${r.done - r.n} de trop`
          : !r.left
            ? 'fini'
            : dry
              ? 'budget fini'
              : `encore ${r.left} à ${f0(r.each)}`;
      return `<div class="mtf">${mtIc(r.c)}<span class="sp"><span class="row"><b class="sp">${esc(mtOne(r.c))}</b><b class="tn${late || dry ? ' bad' : ''}">${esc(say)}</b></span>${r.n <= 12 ? `<span class="mtd" aria-hidden="true">${Array.from({ length: r.n }, (_, i) => `<i class="${i < r.done ? 'on' : ''}"></i>`).join('')}</span>` : ''}<small>${r.done} sur ${r.n}${r.done ? ` · ${esc(f0(r.x))}, ${esc(f0(r.x / r.done))} en moyenne` : ` · ${esc(f0(r.v))} chacune`.replace('chacune', /^(sortie|livraison|boulangerie)$/.test(r.c) ? 'chacune' : 'à chaque fois')}</small></span></div>`;
    })
    .join('')}</div>`;
}
// Ce qui reste pour la sortie de ce soir, quand elle a son prix
const mtNight = () => {
  if (mtK() !== 'fois') return 0;
  const r = mtLeft(stats(0)).find(x => x.c === 'sortie');
  return r?.left ? Math.floor(r.each / 500) * 500 : 0;
};

/** Les catégories qui bougent, de la plus grosse à la plus petite. */
function mtVary() {
  const ma = monthlyAvg(),
    f = fixedOf(NO_OPS, ma);
  return expG()
    .filter(g => !(g in f) && ma.m[g] >= 300)
    .sort((a, b) => ma.m[b] - ma.m[a]);
}
const mtFun = () => mtVary().filter(g => !NEEDS.includes(g));
function mtCaps() {
  const ma = monthlyAvg(),
    L = (mtFun().length ? mtFun() : mtVary()).slice(0, 2);
  return Object.fromEntries(
    L.map(g => [g, Math.max(500, Math.floor((ma.m[g] * 0.85) / 500) * 500)]),
  );
}
const mtLoved = () => (mtO('plaisir') || mtFun().slice(0, 1)).filter(g => GROUPS[g]);
/** Un peu plus pour ce qu'on aime, pris sur tout le reste. */
function mtJoy(own, left) {
  const ma = monthlyAvg(),
    love = own.filter(g => mtLoved().includes(g)),
    rest = own.filter(g => !love.includes(g)),
    sum = L => L.reduce((x, g) => x + ma.m[g], 0),
    a = sum(love),
    b = sum(rest),
    tight = a + b > left,
    more = tight ? 0 : mtNice(Math.min(a * 0.2, b * 0.25)),
    A = Math.min(left, a + more),
    B = tight ? Math.max(0, left - A) : b - more,
    out = {};
  love.forEach(g => (out[g] = [Math.floor((ma.m[g] * A) / a / 100) * 100, 'fun', A / a]));
  rest.forEach(g => (out[g] = [Math.floor((ma.m[g] * B) / b / 100) * 100, 'less', B / b]));
  return { out, more };
}

// Essayer une méthode sans rien changer
function mtWith(A, lock, f) {
  const o = [S.autoBud, S.budLock, _ba];
  [S.autoBud, S.budLock, _ba] = [A, lock ?? S.budLock, null];
  try {
    return f();
  } finally {
    [S.autoBud, S.budLock, _ba] = o;
  }
}
const mtDraft = k => {
  const A = JSON.parse(JSON.stringify(S.autoBud || {}));
  if (k === mtK() && (A.on || k === 'moi')) return { ...A, o: A.o || {} };
  return k === 'moi'
    ? { ...A, on: false, o: A.o || {} }
    : { t: 'pct', v: 20, ...A, on: true, style: k, at: dkey(new Date()), o: A.o || {} };
};
// Les maximums vivent avec les montants fixés à la main : tout ce qui sait en régler un les règle
const mtLock = k =>
  k === mtK()
    ? null
    : k === 'plafonds'
      ? mtO('plafonds') || mtCaps()
      : mtK() === 'plafonds'
        ? mtO('lock') || {}
        : null;

/** Ce que donne une méthode ici et maintenant : un chiffre, son unité, une phrase. */
function mtSay(s) {
  const k = mtK(),
    a = mtAdvice(s),
    fix = mtUsual().fix,
    all = f0(s.dispo),
    more =
      s.plan.kind !== 'def' && s.rev && s.dispo > s.rev * 1.02
        ? ` C'est ${f0(s.dispo - s.rev)} de plus que ce qui rentre.`
        : '',
    left = L => L.map((x, i) => (i ? x[0].toLowerCase() + x.slice(1) : x)).join(', ');
  switch (k) {
    case 'conseil': {
      const X = mtO('conseil'),
        ton = mtO('ton');
      return [
        all,
        'par mois',
        X != null
          ? 'Le montant que tu as choisi.'
          : ton
            ? {
                serre: `Ta vie d'habitude, ${f0(a.usual || a.v)}, avec 15\u00a0% de moins hors charges.`,
                large: `Presque tout ce qui rentre, ${f0(s.rev)}.`,
              }[ton]
            : {
                def: `Aucun revenu trouvé : ${f0(s.rev)} de départ. Mets le tien pour un vrai montant.`,
                neuf: 'Pas encore un mois complet : 90\u00a0% de ce qui rentre, en attendant.',
                sans: "Aucun revenu connu : autant qu'un mois d'habitude.",
                charges: `Tes charges prennent déjà ${f0(fix)} sur ${f0(s.rev)}.`,
                trop: `Tu dépenses ${f0(a.usual)} par mois et il rentre ${f0(s.rev)}. À ${all}, ton compte arrête de descendre.`,
                juste: `Tu dépenses ${f0(a.usual)} sur les ${f0(s.rev)} qui rentrent. Un peu moins, et tu gardes une marge.`,
                vie: `Ta moyenne des mois d'avant. Il rentre ${f0(s.rev)}, donc ${f0(s.rev - s.dispo)} de marge.`,
              }[a.why] +
              (a.n && s.live && s.sp.tot > a.v
                ? ` Ce mois-ci, tu en es déjà à ${f0(s.sp.tot)}.`
                : ''),
      ];
    }
    case 'libre':
      return [
        f0(Math.max(0, s.rev - fix)),
        'par mois',
        fix >= 100
          ? `Tout ce qui rentre, moins ${f0(fix)} de charges. Un seul chiffre, aucune catégorie.`
          : 'Tout ce qui rentre. Un seul chiffre, aucune catégorie.',
      ];
    case 'battre': {
      const p = mtPrev(s.as);
      return p
        ? [
            all,
            'par mois',
            mtLess()
              ? `${cap(mtPrevName(p))} : ${f0(p.sp.tot)}. Cette fois, ${mtLess()} % de moins.${more}`
              : `${cap(mtPrevName(p))} : ${f0(p.sp.tot)}. Cette fois, pas plus.${more}`,
          ]
        : ['', '', "Il faut un mois d'avant complet."];
    }
    case 'semaine':
      return [
        f0(mtWeek(s)),
        'par semaine',
        `Ça repart chaque lundi${fix >= 100 ? ', les charges sont à part' : ''}.${more}`,
      ];
    case 'weekend': {
      const [x, y] = mtEnds(s);
      return [
        f0(y),
        'le week-end',
        `Et ${f0(x)} du lundi au jeudi. Ce qui reste le jeudi passe au week-end.${more}`,
      ];
    }
    case 'jour':
      return [f0(mtDay(s)), 'par jour', `Ce que tu ne dépenses pas reste pour demain.${more}`];
    case 'paie': {
      const u = untilPay();
      return u
        ? [
            f0(Math.max(0, u.left) / u.days),
            'par jour',
            u.left < 0
              ? `Selon ton compte, il manquera ${f0(-u.left)} avant le ${dSay(u.pay.k)}.`
              : `Selon ton compte, jusqu'au ${dSay(u.pay.k)}.`,
          ]
        : [
            '',
            '',
            balNow() ? 'Aucune rentrée régulière trouvée.' : 'Selon ton compte. Il faut ton solde.',
          ];
    }
    case 'fois': {
      const L = mtTimes();
      return [
        L.length ? f0(L[0].v) : '',
        L.length ? (L[0].c === 'sortie' ? 'la sortie' : 'la fois') : '',
        L.length
          ? `${left(L.map(r => `${mtOne(r.c)} ${r.n} fois à ${f0(r.v)}`))}. Le reste est libre, dans ${all} par mois.`
          : 'Un prix et un nombre de fois.',
      ];
    }
    case 'plafonds': {
      const L = Object.entries(S.budLock || {}).filter(x => x[1] && GROUPS[x[0]]);
      return [
        L.length ? f0(L[0][1]) : '',
        L.length ? 'au maximum' : '',
        L.length
          ? `${left(L.map(([g, v]) => `${GROUPS[g][0]} ${f0(v)}`))}. Le reste est libre, dans ${all} par mois.`
          : 'Un maximum là où ça dérape, le reste est libre.',
      ];
    }
    case 'plaisir': {
      const L = mtLoved(),
        m = budAuto().joy || 0;
      return [
        all,
        'par mois',
        !L.length
          ? "Ce que tu aimes ne baisse jamais, le reste s'adapte."
          : m
            ? `${f0(m)} de plus en ${grpN(L[0])}, pris un peu partout ailleurs.`
            : `${grpN(L[0])} ne baisse pas, le reste s'adapte.`,
      ];
    }
    case 'plancher':
      return [
        f0(S.floor ?? MT_FLOOR),
        'au minimum',
        `Aucun budget. L'accueil prévient si tu risques de passer dessous.`,
      ];
    case 'habits':
      return [all, 'par mois', `${f0(saveAmt(s.rev))} de côté d'abord, puis tu dépenses le reste.`];
    case '503020':
      return [
        all,
        'par mois',
        `${f0(s.rev * 0.5)} de besoins, ${f0(s.rev * 0.3)} d'envies, ${f0(s.rev * 0.2)} de côté.`,
      ];
    default:
      return [all, 'par mois', 'Ton montant et tes enveloppes.'];
  }
}
// La même chose là où le chiffre n'est pas écrit à côté
const mtFull = s => {
  const [v, u, say] = mtSay(s);
  return v && !['fois', 'plafonds'].includes(mtK()) ? `${v} ${u}. ${say}` : say;
};
// Celle qui colle à sa vie, avec la raison
function mtFit(s) {
  const life = Math.max(1, mtUsual().life),
    share = mtShare(),
    R = [];
  if (monthlyAvg().n) {
    const o = mtIdeas().find(r => r.c === 'sortie' && r.k);
    if (o)
      R.push([
        'fois',
        (o.v * o.n) / life,
        `Tes sorties font ${pct(o.v * o.n, life)} % de ta vie courante`,
      ]);
    if (share < 0.8)
      R.push([
        'weekend',
        (share - 0.43) * 1.6,
        `${Math.round(share * 100)} % partent du vendredi au dimanche`,
      ]);
  }
  if (s.ri.some(x => /semaine|hebdo/i.test(x.freq || '')))
    R.push(['semaine', 0.3, 'Ton argent arrive chaque semaine']);
  const u = untilPay();
  if (u && u.left > 0 && u.per < (mtUsual().life / 30.44) * 0.7)
    R.push(['paie', 0.35, `Il te reste ${f0(u.left)} pour ${u.days} jours`]);
  return R.filter(r => r[1] >= 0.18).sort((a, b) => b[1] - a[1])[0] || null;
}
const mtRow = (k, cur, fit) => {
  const [v, u, say] = mtWith(mtDraft(k), mtLock(k), () => mtSay(stats(0)));
  return `<button class="pmo mtr${k === 'conseil' ? ' top' : ''}" data-mt="${k}" aria-pressed="${k === cur}"><span class="sp"><b>${esc(MT[k])}</b><small>${esc(say)}</small>${fit?.[0] === k ? `<small class="mtw">${esc(fit[2])}</small>` : ''}</span>${v ? `<span class="mtv"><b class="tn">${esc(v)}</b><small>${esc(u)}</small></span>` : ''}</button>`;
};
const mtRows = () =>
  drawOnce(() => {
    const fit = mtFit(stats(0));
    return MT_LIST.map(
      ([t, L]) =>
        `${t ? `<div class="pg">${t}</div>` : ''}${L.map(k => mtRow(k, mtK(), fit)).join('')}`,
    ).join('');
  });
function mtSheet() {
  openSheet(`${HEAD('Ta façon de gérer')}${mtRows()}`, 'Ta façon de gérer');
  sh.querySelectorAll('[data-mt]').forEach(b => (b.onclick = () => mtOpen(b.dataset.mt, true)));
}

const mtEur = v => (v == null ? '' : String(v / 100).replace('.', ',')),
  mtIn = (id, lab, v, auto) =>
    `<div><label class="f" for="${id}">${lab}</label><input id="${id}" inputmode="decimal" value="${esc(mtEur(v))}" placeholder="${esc(mtEur(auto))}"></div>`;
/** Les réglages d'une méthode. `A` est le brouillon, lu et écrit sans toucher au vrai budget. */
function mtOpts(k, A, D) {
  const s = stats(0),
    o = A.o,
    chips = (at, L, on) =>
      `<div class="chs2">${L.map(([x, t]) => `<button data-${at}="${esc(x)}" aria-pressed="${on(x)}">${esc(t)}</button>`).join('')}</div>`;
  if (k === 'conseil') {
    const T = [
      ['serre', 'Serré'],
      ['', 'Normal'],
      ['large', 'Large'],
    ]
      .map(([x, t]) => [x, t, mtPace(s, x)])
      .filter(([x, , v], i, L) => !x || v !== L[1][2]);
    return `${T.length > 1 ? `<div class="mt3">${T.map(([x, t, v]) => `<button data-mk="${x}" aria-pressed="${o.conseil == null && (o.ton || '') === x}"><small>${t}</small><b class="tn">${esc(f0(v))}</b></button>`).join('')}</div>` : ''}${mtIn('mtA', 'Ou ton montant par mois (€)', o.conseil, mtPace(s, o.ton))}`;
  }
  if (k === 'semaine') return mtIn('mtA', 'Par semaine (€)', o.semaine, mtNice(mtDaily(s) * 7));
  if (k === 'jour') return mtIn('mtA', 'Par jour (€)', o.jour, mtNice(mtDaily(s)));
  if (k === 'weekend') {
    const W = o.weekend || [],
      R = mtWith({ ...A, o: {} }, null, () => mtEnds(s));
    return `<div class="g2">${mtIn('mtA', 'Du lundi au jeudi (€)', W[0], R[0])}${mtIn('mtB', 'Du vendredi au dimanche (€)', W[1], R[1])}</div>`;
  }
  if (k === 'battre')
    return `<div class="pg">Dépenser en moins</div>${chips(
      'mp',
      [0, 5, 10, 20].map(x => [x, x ? `${x} %` : 'Pareil']),
      x => mtLess() === x,
    )}`;
  if (k === 'paie' || k === 'plancher')
    return mtIn('mtA', 'Garder au moins sur ton compte (€)', D.floor || null, 0);
  if (k === 'moi') return mtIn('mtA', 'Ton budget par mois (€)', D.budget);
  if (k === 'plaisir')
    return `<div class="pg">Ce que tu aimes</div>${chips(
      'mg',
      [...new Set([...mtLoved(), ...mtFun(), ...mtVary()])].slice(0, 8).map(g => [g, GROUPS[g][0]]),
      g => mtLoved().includes(g),
    )}`;
  if (k === 'plafonds') {
    const ma = monthlyAvg();
    return `<div class="pg">Tes maximums (€)</div>${[
      ...new Set([...Object.keys(D.caps), ...mtVary()]),
    ]
      .filter(g => GROUPS[g])
      .slice(0, 9)
      .map(
        g =>
          `<div class="mto"><label for="mc-${g}">${icon(g, 's')}<span class="sp"><b>${esc(GROUPS[g][0])}</b>${ma.m[g] ? `<small>${esc(f0(ma.m[g]))} d'habitude</small>` : ''}</span></label><input id="mc-${g}" data-mc="${esc(g)}" inputmode="decimal" value="${esc(mtEur(D.caps[g]))}" placeholder="Libre"></div>`,
      )
      .join('')}`;
  }
  if (k === 'fois') {
    const L = mtTimes(),
      K = [...L, ...mtIdeas().filter(r => !L.some(x => x.c === r.c))],
      sum = L.reduce((x, r) => x + r.v * r.n, 0);
    return `<div class="pg">Combien de fois, à quel prix (€)</div>${K.map(r => {
      const on = L.find(x => x.c === r.c),
        x = on || r;
      return `<div class="mto${on ? '' : ' off'}"><label><input type="checkbox" data-mf="${esc(r.c)}" ${on ? 'checked' : ''}>${mtIc(r.c)}<b class="sp">${esc(mtOne(r.c))}</b></label><span class="mtn"><button class="ib" data-mn="${esc(r.c)}|-1" aria-label="${esc(mtOne(r.c))}, une fois de moins" ${on && x.n > 1 ? '' : 'disabled'}>−</button><b class="tn" aria-live="polite">${x.n}</b><button class="ib" data-mn="${esc(r.c)}|1" aria-label="${esc(mtOne(r.c))}, une fois de plus" ${on ? '' : 'disabled'}>+</button></span><input data-mv="${esc(r.c)}" inputmode="decimal" value="${esc(mtEur(x.v))}" aria-label="Prix, ${esc(mtOne(r.c))}, en euros" ${on ? '' : 'disabled'}></div>`;
    }).join(
      '',
    )}<button class="soft" id="mtMore" style="margin-top:10px">${svgI('i-plus', 18)} Autre chose</button><div class="ri2" style="margin-top:10px"><span>En tout, par mois</span><b class="tn" id="mtTot">${esc(f0(sum))}</b></div>`;
  }
  if (k === 'habits')
    return `<div class="pg">Mettre de côté</div>${chips(
      'ms',
      [
        ['p10', '10 %'],
        ['p20', '20 %'],
        ['p30', '30 %'],
        ['eur', 'Montant'],
        ...(S.goals.length ? [['goals', 'Mes objectifs']] : []),
      ],
      x => (x[0] === 'p' ? A.t === 'pct' && +A.v === +x.slice(1) : A.t === x),
    )}${A.t === 'eur' ? `<div style="margin-top:10px">${mtIn('mtA', 'Par mois (€)', +A.v || 0)}</div>` : ''}`;
  return '';
}
/** Une méthode : ce qu'elle dirait aujourd'hui, ses réglages, et le bouton qui la choisit. */
function mtOpen(k, list) {
  const A = mtDraft(k),
    D = mtBase(k),
    cur = k === mtK(),
    old = [S.floor, S.budget],
    see = f =>
      drawOnce(() => {
        [S.floor, S.budget] = [D.floor, k === 'moi' ? D.budget : S.budget];
        try {
          return mtWith(A, k === 'plafonds' ? D.caps : mtLock(k), f);
        } finally {
          [S.floor, S.budget] = old;
        }
      }),
    bal = ['paie', 'plancher'].includes(k) && !balNow();
  const look = () =>
    see(() => {
      const s = stats(0),
        F = mtFace(s),
        over = s.rav < 0,
        face =
          F ||
          (bal
            ? null
            : {
                t: over ? 'Dépassement' : 'Il te reste',
                left: s.rav,
                over,
                sub:
                  s.perDay > 0
                    ? `${dayTight(s.rav, s.dl) ? `soit <b>${esc(f0(s.perDay))} par jour</b> ` : ''}jusqu'au ${esc(dSay(dkey(addD(s.b, -1))))}`
                    : 'sur ton budget du mois',
                r: s.sp.tot / Math.max(1, s.dispo),
                mark: s.roll ? null : s.elapsed / mtDays(s),
                l: `${fm(s.sp.tot)} dépensés sur ${f0(s.dispo)}`,
                rr: '',
              });
      return `<p class="mtp">${esc(mtFull(s))}</p>${face ? `<div class="hero">${mtHero(face)}<i class="orb"></i></div>` : ''}${k === 'fois' ? mtStrip(s) : ''}`;
    });
  const draw = () => {
    openSheet(
      `${HEAD(esc(MT[k]))}<div id="mtP">${look()}</div><div id="mtO">${see(() => mtOpts(k, A, D))}</div><div class="sfoot">${list ? '<button id="mtBk">Voir les autres</button>' : '<button data-close>Annuler</button>'}<button class="pri" id="mtOk">${bal ? 'Mettre mon solde' : cur ? 'Enregistrer' : 'Choisir'}</button></div>`,
      MT[k],
    );
    bind();
  };
  const paint = () => ($('mtP').innerHTML = look()),
    redo = () => {
      $('mtO').innerHTML = see(() => mtOpts(k, A, D));
      paint();
      wire();
    },
    num = (f, min = 0) => {
      const t = f.value.trim(),
        c = t ? cents(t) : null;
      return t && (c == null || Math.abs(c) < min) ? NaN : c == null ? null : Math.abs(c);
    },
    put = (key, v) => (v == null ? delete A.o[key] : (A.o[key] = v)),
    bad = new Map();
  // Chaque frappe se voit dans l'aperçu ; une saisie illisible attend le bouton pour être dite
  const field = (f, min, set) =>
    (f.oninput = () => {
      const c = num(f, min);
      bad.set(f, Number.isNaN(c));
      if (Number.isNaN(c)) return;
      set(c);
      paint();
    });
  const times = () => (A.o.fois = see(() => mtTimes()).map(({ c, v, n }) => ({ c, v, n })));
  const wire = () => {
    const a = $('mtA'),
      b = $('mtB');
    if (a)
      field(a, ['paie', 'plancher', 'moi', 'weekend'].includes(k) ? 0 : 1, c => {
        if (k === 'paie' || k === 'plancher') D.floor = c || 0;
        else if (k === 'moi') D.budget = c;
        else if (k === 'habits') A.v = c || 0;
        else if (k === 'weekend') ends();
        else put(k, c);
      });
    if (b) field(b, 0, () => ends());
    const ends = () => {
      const x = num(a),
        y = num(b);
      if (x == null && y == null) return put('weekend', null);
      const R = see(() => {
        delete S.autoBud.o.weekend;
        return mtEnds(stats(0));
      });
      put(
        'weekend',
        [x ?? R[0], y ?? R[1]].map(v => (Number.isNaN(v) ? 0 : v)),
      );
    };
    const on = (at, f) =>
      $('mtO')
        .querySelectorAll(`[data-${at}]`)
        .forEach(x => (x.onclick = () => f(x.dataset[at], x)));
    on('mk', x => {
      delete A.o.conseil;
      if (x) A.o.ton = x;
      else delete A.o.ton;
      redo();
    });
    on('mp', x => {
      A.o.battre = +x;
      redo();
    });
    on('ms', x => {
      A.t = x[0] === 'p' ? 'pct' : x;
      A.v =
        x[0] === 'p'
          ? +x.slice(1)
          : x === 'eur'
            ? Math.round((stats(0).rev * 0.15) / 500) * 500
            : 0;
      redo();
    });
    on('mg', g => {
      const L = see(() => mtLoved());
      A.o.plaisir = L.includes(g) ? L.filter(x => x !== g) : [...L, g].slice(-3);
      redo();
    });
    on('mn', x => {
      const [c, d] = x.split('|');
      times();
      const r = A.o.fois.find(y => y.c === c);
      if (r) r.n = Math.min(31, Math.max(1, r.n + +d));
      redo();
    });
    $('mtO')
      .querySelectorAll('[data-mf]')
      .forEach(
        x =>
          (x.onchange = () => {
            const L = times(),
              c = x.dataset.mf;
            A.o.fois = x.checked
              ? [
                  ...L,
                  ...see(() => mtIdeas()).filter(r => r.c === c && !L.some(y => y.c === c)),
                ].map(({ c, v, n }) => ({ c, v, n }))
              : L.filter(r => r.c !== c);
            redo();
          }),
      );
    $('mtO')
      .querySelectorAll('[data-mv]')
      .forEach(x =>
        field(x, 1, c => {
          times();
          const r = A.o.fois.find(y => y.c === x.dataset.mv);
          if (r && c) r.v = c;
          $('mtTot').textContent = f0(A.o.fois.reduce((s, y) => s + y.v * y.n, 0));
        }),
      );
    $('mtO')
      .querySelectorAll('[data-mc]')
      .forEach(x =>
        field(x, 0, c => {
          if (c) D.caps[x.dataset.mc] = c;
          else delete D.caps[x.dataset.mc];
        }),
      );
    if ($('mtMore'))
      $('mtMore').onclick = () =>
        catPick('', c => {
          const L = times();
          if (!L.some(r => r.c === c)) A.o.fois = [...L, { c, v: 1000, n: 2 }];
          draw();
        });
  };
  const bind = () => {
    wire();
    if ($('mtBk')) $('mtBk').onclick = mtSheet;
    $('mtOk').onclick = () => {
      const w = [...bad].find(x => x[1] && x[0].isConnected);
      if (w && wrong([w[0], true, NOAMT])) return;
      if (k === 'moi' && wrong(['mtA', !D.budget, NOAMT])) return;
      mtPick(k, A, D);
      if (bal) balSheet();
    };
  };
  draw();
}
function mtSet(k, A, D) {
  const was = mtK();
  // Le conseil suivi sans l'avoir choisi garde les enveloppes déjà posées
  if (k === 'conseil' && was === k && !S.autoBud?.on && !mtAuto()) S.budLock = { ...S.bud };
  if (k !== was && was === 'plafonds') {
    A.o.plafonds = { ...S.budLock };
    S.budLock = A.o.lock || {};
    delete A.o.lock;
  }
  if (k === 'plafonds') {
    if (was !== k) A.o.lock = { ...S.budLock };
    S.budLock = { ...D.caps };
  }
  if (k === 'paie' || k === 'plancher') S.floor = D.floor;
  if (k === 'moi') S.budget = D.budget ?? null;
  S.autoBud = A;
  _ba = null;
}
const mtBase = k => ({
  floor: S.floor ?? (k === 'plancher' ? MT_FLOOR : 0),
  budget: S.budget ?? stats(0).dispo,
  caps: { ...(k === mtK() ? S.budLock : mtO('plafonds') || mtCaps()) },
});
function mtPick(k, A, D) {
  const K = ['autoBud', 'budLock', 'floor', 'budget'],
    snap = JSON.stringify(K.map(x => S[x] ?? null));
  mtSet(k, A, D);
  save();
  closeSheet(true);
  render();
  buzz([6, 30, 10]);
  toast(MT[k], {
    label: 'Annuler',
    fn: () => {
      JSON.parse(snap).forEach((v, i) => (v == null ? delete S[K[i]] : (S[K[i]] = v)));
      _ba = null;
      save();
      render();
    },
  });
}
const mtCard = s =>
  mtTip(s) +
  `<div class="card mtc" style="margin-top:12px"><div class="row" style="flex-wrap:nowrap"><h2 class="sp">${esc(MT[mtK()])}</h2><button class="soft" id="mtGo">Changer</button></div><p class="sm mut">${esc(mtFull(s))}</p>${mtK() === '503020' ? '' : '<button class="howb" id="mtSet">Régler<svg class="i"><use href="#i-r"/></svg></button>'}</div>`;
function mtBind(v) {
  mtTipBind(v);
  $('mtGo').onclick = mtSheet;
  if ($('mtSet')) $('mtSet').onclick = () => mtOpen(mtK());
}

/** Les lignes de « Comment c'est calculé » : le chiffre du moment, puis d'où vient le budget. */
const mtWhy = F =>
  `${F.how.map(([l, v, sub]) => howRow(esc(l), esc(v < 0 ? '−' + fm(-v) : fm(v || 0)), sub ? esc(sub) : '')).join('')}${howSum(esc(F.end), esc((F.over ? '−' : '') + fm(Math.abs(F.left))), F.over ? 'big neg' : 'big')}${F.days > 1 && F.left > 0 ? `<p class="howd">÷ ${F.days} jours = <b>${esc(f0(F.left / F.days))} par jour</b></p>` : ''}<div class="pg">Ton mois</div>`;
const mtMonths = () => howPast(monthlyAvg(), null);
/** L'habitude, puis ce qu'on y ajoute ou ce qu'on en retire : c'est le conseil, ligne par ligne. */
function mtFrom(s, open) {
  const a = mtAdvice(s),
    k = mtK(),
    X = k === 'conseil' ? mtO('conseil') : null,
    ton = k === 'conseil' && X == null ? mtO('ton') : '',
    v = X ?? mtPace(s, ton),
    base = a.why === 'neuf' || a.why === 'def' ? s.rev : a.usual,
    d = v - base,
    first =
      base === a.usual
        ? howSec('use', '', "Ce que tu dépenses d'habitude", esc(fm(base)), mtMonths(), open)
        : howSec('inc', '', 'Ce qui rentre', esc(fm(base)), howIncome(s), open);
  if (X != null)
    return `${first}${howSec('set', d < 0 ? '−' : '+', 'Ton choix', esc(fm(Math.abs(d))), howRow('Budget que tu as fixé', esc(fm(X))) + '<button class="soft" data-hauto="meth">Reprendre le montant conseillé</button>', open)}`;
  const [t, why] =
    ton === 'serre'
      ? ['Plus serré', '15\u00a0% de moins sur la vie courante, les charges ne bougent pas']
      : ton === 'large'
        ? ['Plus large', `Jusqu'à 97\u00a0% de ce qui rentre (${fm(s.rev)})`]
        : {
            def: ['Gardé par prudence', '10 %, en attendant de connaître ton revenu'],
            neuf: ['Gardé par prudence', '10 %, en attendant un mois complet pour comparer'],
            sans: ['Arrondi', ''],
            vie: ['Arrondi', ''],
            charges: ['Tes charges passent avant', `${fm(a.fix)} à payer de toute façon`],
            trop: [
              'À dépenser en moins',
              `Il rentre ${fm(s.rev)} : le budget reste juste en dessous`,
            ],
            juste: [
              'À dépenser en moins',
              `Il rentre ${fm(s.rev)} : le budget reste juste en dessous`,
            ],
          }[a.why];
  return (
    first +
    (Math.abs(d) < 1
      ? ''
      : howSec(
          'marge',
          d < 0 ? '−' : '+',
          t,
          esc(fm(Math.abs(d))),
          why ? howRow(esc(why), '') : '<p class="mut">Au-dessus, pour un compte rond</p>',
          open,
        ))
  );
}
function mtHow(s, open) {
  const k = mtK(),
    a = mtAdvice(s),
    auto = '<button class="soft" data-hauto="meth">Reprendre le montant conseillé</button>',
    inc = howSec('inc', '', 'Ce qui rentre', esc(fm(s.rev)), howIncome(s), open),
    sum = howSum('Budget', esc(fm(s.dispo)));
  if (['conseil', 'plaisir', 'fois', 'plafonds'].includes(k) || s.plan.kind === 'def')
    return mtFrom(s, open) + sum;
  if (k === 'battre') {
    const p = mtPrev(s.as);
    if (!p) return inc + sum;
    return `${howSec(
      'prev',
      '',
      esc(cap(mtPrevName(p))),
      esc(fm(p.sp.tot)),
      Object.entries(p.sp.m)
        .filter(x => x[1])
        .sort((x, y) => y[1] - x[1])
        .map(([g, v]) => howRow(esc(GROUPS[g][0]), esc(fm(v))))
        .join('') +
        p.big
          .map(t => howRow(esc(disp(t)), esc(fm(spendBy([t]).tot)), 'Hors du commun, pas compté'))
          .join(''),
      open,
    )}${mtLess() ? howSec('less', '−', `${mtLess()} % de moins`, esc(fm(p.sp.tot - s.dispo)), howRow('Ton choix', `${mtLess()} %`), open) : ''}${sum}`;
  }
  if (!['semaine', 'weekend', 'jour'].includes(k)) return inc + sum;
  const f = mtFixed(s),
    fix = mtSum(f),
    n = mtDays(s),
    W = k === 'weekend' ? mtEnds(s) : null,
    rows =
      (k === 'jour'
        ? howRow('Par jour', esc(fm(mtDay(s))), `Sur ${n} jours`)
        : k === 'semaine'
          ? howRow(
              'Par semaine',
              esc(fm(mtWeek(s))),
              `Sur ${n} jours, soit ${String(Math.round((n / 7) * 10) / 10).replace('.', ',')} semaines`,
            )
          : howRow('Du lundi au jeudi', esc(fm(W[0]))) +
            howRow('Du vendredi au dimanche', esc(fm(W[1])), `Sur ${n} jours`)) +
      (mtO(k) != null
        ? auto
        : howRow(
            'Conseillé par mois, charges à part',
            esc(fm(mtDaily(s) * 30.44)),
            a.v - a.fix < mtUsual().life * 0.7
              ? "Pas moins de 70 % de ce que tu dépenses d'habitude"
              : a.fix
                ? `${esc(fm(a.v))} conseillés, moins ${esc(fm(a.fix))} de charges`
                : '',
          ) +
          howRow(
            k === 'jour' ? 'Soit par jour' : 'Soit par semaine',
            esc(fm(mtDaily(s) * (k === 'jour' ? 1 : 7))),
            'Puis arrondi en dessous',
          ));
  return `${
    fix
      ? howSec(
          'fix',
          '',
          'Charges',
          esc(fm(fix)),
          Object.entries(f)
            .map(([g, v]) => howRow(esc(GROUPS[g][0]), esc(fm(v))))
            .join(''),
          open,
        )
      : ''
  }${howSec('life', fix ? '+' : '', 'Vie courante', esc(fm(s.dispo - fix)), rows, open)}${sum}`;
}
/** Un budget bien au-dessus de la vie qu'on mène : le conseil se propose, une fois. */
function mtTip(s) {
  if (!s.live || demo || !['moi', 'habits', '503020'].includes(mtK()) || mtO('no')) return '';
  const a = mtAdvice(s);
  // Conseiller moins que ce qui est déjà dépensé n'aide personne
  return a.n && s.sp.tot <= a.v && s.dispo >= a.v * 1.08
    ? `<div class="card mtt"><button data-mtt><span class="sp"><b>Conseillé pour toi : ${esc(f0(a.v))}</b><small>Ta moyenne des mois d'avant : ${esc(f0(a.usual))}. Ton budget : ${esc(f0(s.dispo))}</small></span><svg class="i"><use href="#i-r"/></svg></button><button class="ib" data-mtx aria-label="Masquer ce conseil"><svg class="i"><use href="#i-x"/></svg></button></div>`
    : '';
}
function mtTipBind(d) {
  const go = d.querySelector('[data-mtt]');
  if (!go) return;
  go.onclick = () => mtOpen('conseil', true);
  d.querySelector('[data-mtx]').onclick = () => {
    S.autoBud = { on: false, ...S.autoBud, o: { ...S.autoBud?.o, no: 1 } };
    save();
    render();
  };
}
