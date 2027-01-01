// Devine tes dépenses : parties de 8 questions tirées de tes vraies opérations
// Le tirage liste toutes les questions possibles, puis choisit selon : ce que tu connais mal
// (S.qk), l'argent en jeu, la fraîcheur et la variété.
const rnd = a => a[Math.floor(Math.random() * a.length)],
  shuf = a =>
    a
      .map(x => [Math.random(), x])
      .sort((p, q) => p[0] - q[0])
      .map(x => x[1]);
const WDN = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const QN = 8,
  QACC = '#3b5bdb';
let QZ = null;
function quizData() {
  const X = [],
    nm = new Map();
  TX.forEach(t => {
    if ((t.demo && !demo) || t.amt >= 0 || isTr(t.cat)) return;
    const d = E.effDate(t),
      m = mkey(t),
      // Un commerçant n'est nommé que si on sait qui c'est : pas une personne, pas un intermédiaire
      // seul, pas un libellé à trier
      ok =
        (t.cat !== 'a_classer' &&
          t.cat !== 'vir_pote' &&
          t.cat !== 'frais_banque' &&
          !isCash(t) &&
          !(interOf(t)?.blind && !merName(t)) &&
          E.payKind(t.lbl) !== 'other') ||
        t.cat.startsWith('abo_');
    if (ok && !nm.has(m)) nm.set(m, disp(t));
    parts(t).forEach(p => {
      const v = -p.v;
      if (v <= 0 || isTr(p.c)) return;
      X.push({
        t,
        id: t.id,
        d,
        wd: E.pYMD(d).getDay(),
        h: t.noTime ? null : +t.d.slice(11, 13),
        c: p.c,
        g: grp(p.c),
        m: ok ? 'n:' + nm.get(m).toLowerCase() : m,
        name: ok ? nm.get(m) : '',
        v,
      });
    });
  });
  return X;
}
function quizPeriods(X) {
  const out = [],
    cur = period(0),
    prv = period(-1),
    p2 = period(-2),
    now = new Date(),
    last = X.reduce((a, x) => (x.d > a ? x.d : a), ''),
    mon = p => {
      if (p.a.getDate() === 1 && !p.roll)
        return 'en ' + p.a.toLocaleDateString('fr-FR', { month: 'long' });
      const f = d =>
        d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }).replace(/^1 /, '1er ');
      return `du ${f(p.a)} au ${f(addD(p.b, -1))}`;
    },
    add = (from, to, lab, w, prev, prevLab) => {
      const L = X.filter(x => x.d >= from && x.d < to);
      if (L.length)
        out.push({ from, to, lab, w, L, prev, prevLab, tot: L.reduce((a, x) => a + x.v, 0) });
    };
  const roll = S.pmode === 'glissant';
  add(cur.as, cur.bs, roll ? 'ces 30 derniers jours' : 'ce mois-ci', 1.4);
  add(prv.as, prv.bs, mon(prv), roll ? 0.6 : 0.9, { from: p2.as, to: p2.bs }, mon(p2));
  if (last) {
    const e = E.pYMD(last),
      f = k => dkey(addD(e, -k));
    add(f(6), dkey(addD(e, 1)), 'ces 7 derniers jours', 1.1);
    if (!roll) add(f(89), dkey(addD(e, 1)), 'ces 3 derniers mois', 0.9);
    if (last >= dkey(addD(now, -1))) add(dkey(addD(now, -1)), dkey(now), 'hier', 0.6);
  }
  const y = now.getFullYear();
  add(y + '-01-01', y + 1 + '-01-01', 'cette année', 0.8);
  const sat = [...new Set(X.map(x => x.d))]
    .filter(d => E.pYMD(d).getDay() === 6 && d >= dkey(addD(now, -45)))
    .sort()
    .slice(-3);
  sat.forEach(d => {
    const s = E.pYMD(d);
    add(
      dkey(addD(s, -1)),
      dkey(addD(s, 2)),
      'le week-end du ' + s.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }),
      0.7,
    );
  });
  return out;
}
// Niveau 0 à 1 d'après tes 3 dernières parties : écarts plus serrés quand tu connais bien
const quizLvl = () => {
  const h = (S.quiz || []).slice(-3);
  return h.length
    ? Math.max(0, Math.min(1, (h.reduce((a, x) => a + x.s, 0) / h.length - 40) / 45))
    : 0.25;
};
const quizNice = v => {
  const s = v < 2000 ? 100 : v < 10000 ? 500 : v < 50000 ? 1000 : v < 200000 ? 5000 : 10000;
  return Math.max(s, Math.round(v / s) * s);
};
function quizAll(X, P) {
  const C = [],
    lvl = quizLvl(),
    first = X.reduce((a, x) => (x.d < a ? x.d : a), '9999'),
    sum = L => L.reduce((a, x) => a + x.v, 0),
    push = (kind, key, topic, imp, w, make) =>
      C.push({
        kind,
        key: kind + '|' + key,
        topic,
        imp: Math.max(0.03, Math.min(1, imp)),
        w,
        make,
      }),
    by = (L, k, ok) => {
      const m = new Map();
      L.forEach(x => {
        if (ok && !ok(x)) return;
        const o =
          m.get(x[k]) ||
          m
            .set(x[k], { k: x[k], v: 0, ids: new Set(), L: [], name: x.name, c: x.c, g: x.g })
            .get(x[k]);
        o.v += x.v;
        o.ids.add(x.id);
        o.L.push(x);
      });
      return [...m.values()].map(o => ({ ...o, n: o.ids.size })).sort((a, b) => b.v - a.v);
    },
    gT = o => ({ ic: icon(o.k), t: GROUPS[o.k][0], col: GROUPS[o.k][1] }),
    cT = o => ({ ic: cic(o.k), t: CAT[o.k].n, col: GROUPS[o.g][1] }),
    mT = o => ({ ic: cic(o.c), t: o.name, col: GROUPS[o.g][1] }),
    // D'où vient le montant : ce qui pèse le plus dedans
    from = (L, k) =>
      by(L, k, x => k !== 'm' || x.name)
        .slice(0, 3)
        .map(o => [
          k === 'g'
            ? GROUPS[o.k][0]
            : k === 'c'
              ? CAT[o.k].n
              : o.name + (o.n > 1 ? ' ×' + o.n : ''),
          o.v,
        ]),
    ops = L => {
      const s = new Map();
      L.forEach(x => s.set(x.id, (s.get(x.id) || 0) + x.v));
      return [...s]
        .map(([id, v]) => [cap(dLong(E.effDate(BYID.get(id)))), v])
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3);
    },
    est = (h, q, real, unit, proof, ids) => ({ k: 'est', ...h, q, real, unit, proof, ids }),
    dLong = d =>
      E.pYMD(d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }),
    fit = r => Math.exp(-Math.abs(Math.log(r) - (0.75 - 0.6 * lvl)) * 1.6),
    opt = (o, h, s) => ({ ...h, v: o.v, s });
  const TOT = {
    ic: `<span class="ic"><svg><use href="#g-cash"/></svg></span>`,
    t: 'Toutes tes dépenses',
    col: QACC,
  };
  for (const p of P) {
    const L = p.L,
      tot = p.tot,
      G = by(L, 'g', x => x.g !== 'a_classer').filter(o => o.v >= 500),
      K = by(L, 'c', x => x.c !== 'a_classer').filter(o => o.v >= 800),
      M = by(L, 'm', x => x.name).filter(o => o.v >= 500),
      H = cap(p.lab),
      aft = (q, k, v) => {
        q.lab = p.lab;
        q.days = E.dayDiff(p.to, p.from > first ? p.from : first);
        if (k && p.to <= dkey(new Date())) {
          const A = X.filter(x => x[k] === v && x.d >= p.to);
          if (A.length)
            q.since =
              q.unit === 'fois'
                ? `Et ${new Set(A.map(x => x.id)).size} fois depuis, hors période`
                : `Et ${f0(sum(A))} depuis, hors période`;
        }
        return q;
      },
      wk = E.dayDiff(p.to, p.from) >= 7;
    if (tot >= 1500) {
      push('est', 'tot|' + p.lab, 'tot', 1, p.w, () =>
        aft(est(TOT, `T'as dépensé combien ${p.lab} ?`, tot, '€', from(L, 'g'), L)),
      );
      hl(TOT, 'tot', 'tot', tot, 1, from(L, 'g'), L);
    }
    function hl(h, key, topic, v, imp, proof, ids) {
      push('hl', key + '|' + p.lab, topic, imp, p.w, () => {
        const o = 0.5 - 0.34 * lvl,
          up = Math.random() < 0.5;
        let n = quizNice(v * (up ? 1 + o : 1 - o * 0.8));
        if (Math.abs(n - v) < v * 0.05) n = quizNice(v * (up ? 1.4 : 0.6));
        if (n === v || n <= 0) return null;
        return {
          k: 'hl',
          ...h,
          q: `Plus ou moins de ${f0(n)} ${p.lab} ?`,
          ref: n,
          lab: p.lab,
          real: v,
          unit: '€',
          opts: [{ t: 'Moins' }, { t: 'Plus' }],
          ans: v > n ? 1 : 0,
          proof,
          ids,
        };
      });
    }
    G.forEach(o => {
      push('est', 'g|' + o.k + '|' + p.lab, 'g:' + o.k, o.v / tot, p.w, () =>
        aft(est(gT(o), `T'as dépensé combien ${p.lab} ?`, o.v, '€', from(o.L, 'm'), o.L), 'g', o.k),
      );
      if (o.v >= 1000) hl(gT(o), 'g|' + o.k, 'g:' + o.k, o.v, o.v / tot, from(o.L, 'm'), o.L);
      const pc = Math.round((o.v / tot) * 100);
      if (wk && pc >= 5 && pc <= 90)
        push('est', 'pct|' + o.k + '|' + p.lab, 'g:' + o.k, o.v / tot, p.w * 0.35, () =>
          aft(
            est(
              gT(o),
              `Quelle part de tes dépenses ${p.lab} ?`,
              pc,
              '%',
              [
                [GROUPS[o.k][0], o.v],
                ['Le reste', tot - o.v],
              ],
              o.L,
            ),
          ),
        );
    });
    K.filter(o => G.find(g => g.k === o.g)?.v > o.v * 1.05).forEach(o =>
      push('est', 'c|' + o.k + '|' + p.lab, 'c:' + o.k, o.v / tot, p.w, () =>
        aft(est(cT(o), `T'as dépensé combien ${p.lab} ?`, o.v, '€', from(o.L, 'm'), o.L), 'c', o.k),
      ),
    );
    M.slice(0, 14).forEach(o => {
      const a = o.g === 'abo';
      if (o.v >= 1000)
        push('est', 'm|' + o.k + '|' + p.lab, 'm:' + o.k, o.v / tot, p.w, () =>
          aft(
            est(
              mT(o),
              a ? `Ça t'a coûté combien ${p.lab} ?` : `T'as laissé combien ${p.lab} ?`,
              o.v,
              '€',
              ops(o.L),
              o.L,
            ),
            'm',
            o.k,
          ),
        );
      if (!a && o.n >= 3 && wk)
        push('est', 'n|' + o.k + '|' + p.lab, 'm:' + o.k, o.v / tot, p.w * 0.8, () =>
          aft(
            est(mT(o), `T'as payé combien de fois ${p.lab} ?`, o.n, 'fois', ops(o.L), o.L),
            'm',
            o.k,
          ),
        );
      if (!a && o.n >= 3 && o.v / o.n >= 400)
        push('est', 'avg|' + o.k, 'm:' + o.k, o.v / tot, p.w * 0.5, () =>
          est(
            mT(o),
            'Tu payes combien à chaque fois, en moyenne ?',
            Math.round(o.v / o.n),
            '€',
            ops(o.L),
            o.L,
          ),
        );
    });
    const pr = (A, h, tk, q) => {
      for (let i = 0; i < Math.min(6, A.length); i++)
        for (let j = i + 1; j < Math.min(7, A.length); j++) {
          const r = A[i].v / A[j].v;
          if (r < 1.06 || r > 6) continue;
          push(
            'duel',
            tk + A[i].k + '|' + A[j].k + '|' + p.lab,
            tk + A[i].k,
            (A[j].v / tot) * 1.6,
            p.w * fit(r),
            () => {
              const o = shuf([opt(A[i], h(A[i]), 1), opt(A[j], h(A[j]), 0)]);
              return {
                k: 'duel',
                sub: H,
                q,
                opts: o,
                ans: o.findIndex(x => x.s),
                col: QACC,
                ids: [...A[i].L, ...A[j].L],
              };
            },
          );
        }
    };
    pr(G, gT, 'g:', "Lequel t'a coûté le plus ?");
    pr(
      M.filter(o => o.g !== 'abo'),
      mT,
      'm:',
      "Où t'as laissé le plus ?",
    );
    if (p.prev) {
      const b = sum(X.filter(x => x.d >= p.prev.from && x.d < p.prev.to)),
        r = Math.max(tot, b) / Math.min(tot, b || 1);
      if (b >= 1500 && r > 1.03 && r < 8)
        push('duel', 'prev|' + p.lab, 'tot', 0.6, p.w * fit(r), () => {
          const o = shuf([
            { t: H, v: tot },
            { t: cap(p.prevLab), v: b },
          ]);
          return {
            k: 'duel',
            sub: 'Toutes tes dépenses',
            q: "Quand t'as dépensé le plus ?",
            opts: o,
            ans: o[0].v > o[1].v ? 0 : 1,
            col: QACC,
            ids: L,
          };
        });
    }
    const top = (A, h, key, tk, q) => {
      if (A.length < 3 || A[0].v < A[1].v * 1.05) return;
      push('qcm', key + '|' + p.lab, tk + A[0].k, A[0].v / tot, p.w, () => {
        const near = lvl > 0.5 ? A.slice(1, 3) : shuf(A.slice(1, 7)).slice(0, 2),
          o = shuf([A[0], ...near].map((x, i) => opt(x, h(x), !i)));
        return { k: 'qcm', sub: H, q, opts: o, ans: o.findIndex(x => x.s), col: QACC, ids: A[0].L };
      });
    };
    top(G, gT, 'topg', 'g:', 'Ton plus gros poste de dépenses ?');
    top(M, mT, 'topm', 'm:', "Où t'as laissé le plus d'argent ?");
    G.slice(0, 5).forEach(g => {
      const A = by(g.L, 'm', x => x.name);
      if (A.length >= 3 && A[0].v > A[1].v * 1.05)
        push('qcm', 'tm|' + g.k + '|' + p.lab, 'g:' + g.k, g.v / tot, p.w * 0.8, () => {
          const o = shuf(A.slice(0, 3).map((x, i) => opt(x, { ic: cic(x.c), t: x.name }, !i)));
          return {
            k: 'qcm',
            sub: `${GROUPS[g.k][0]}, ${p.lab}`,
            q: "Où t'as laissé le plus ?",
            opts: o,
            ans: o.findIndex(x => x.s),
            col: GROUPS[g.k][1],
            ids: A[0].L,
          };
        });
    });
    if (wk) {
      const W = by(
        L.filter(x => x.g !== 'abo' && x.g !== 'logement'),
        'wd',
      );
      if (W.length >= 4 && W[0].v > W[1].v * 1.08)
        push('qcm', 'wd|' + p.lab, 'wd', 0.4, p.w * 0.7, () => {
          const o = shuf(
            [W[0], ...shuf(W.slice(1)).slice(0, 2)].map((x, i) => ({
              t: cap(WDN[x.k]),
              v: x.v,
              s: !i,
            })),
          );
          return {
            k: 'qcm',
            sub: H,
            q: 'Ton jour le plus cher ?',
            opts: o,
            ans: o.findIndex(x => x.s),
            col: QACC,
            ids: W[0].L,
          };
        });
    }
    const ord = (A, h, tk) => {
      const B = A.slice(0, 6);
      for (let i = 0; i < B.length; i++)
        for (let j = i + 1; j < B.length; j++)
          for (let k = j + 1; k < B.length; k++)
            if (B[i].v > B[j].v * 1.12 && B[j].v > B[k].v * 1.12)
              push(
                'order',
                tk + [i, j, k].map(z => B[z].k) + '|' + p.lab,
                tk + B[j].k,
                (B[j].v / tot) * 1.5,
                p.w * fit(B[i].v / B[k].v / 1.5),
                () => ({
                  k: 'order',
                  sub: H,
                  q: 'Range du plus cher au moins cher',
                  opts: shuf([B[i], B[j], B[k]].map((x, r) => ({ ...h(x), v: x.v, r }))),
                  col: QACC,
                  ids: [],
                }),
              );
    };
    ord(G, gT, 'g:');
    ord(
      M.filter(o => o.g !== 'abo'),
      mT,
      'm:',
    );
  }
  // Une opération récente à reconnaître
  const M = by(X, 'm', x => x.name && x.g !== 'abo' && x.g !== 'logement'),
    lim = dkey(addD(new Date(), -60)),
    seen = new Set();
  X.forEach(x => {
    if (
      !x.name ||
      x.d < lim ||
      x.v < 400 ||
      x.g === 'abo' ||
      x.g === 'logement' ||
      seen.has(x.id) ||
      x.t.splits?.length
    )
      return;
    seen.add(x.id);
    const o2 = M.filter(o => o.k !== x.m && o.name !== x.name),
      sm = o2.filter(o => o.g === x.g);
    if (o2.length < 2) return;
    push('op', x.id, 'm:' + x.m, Math.min(1, x.v / 6000), 1, () => {
      const o = shuf([
        { ...mT(x), t: x.name, s: 1 },
        ...[...shuf(sm), ...shuf(o2.filter(o => o.g !== x.g))].slice(0, 2).map(mT),
      ]);
      return {
        k: 'op',
        sub: cap(dLong(x.d)) + (x.h != null ? ` à ${x.h}\u00a0h` : ''),
        big: fm(x.v),
        q: "C'était où ?",
        opts: o.map(({ col, ...z }) => z),
        ans: o.findIndex(z => z.s),
        col: QACC,
        ids: [x],
      };
    });
  });
  quizMore(X, P, { push, by, est, gT, cT, mT });
  P.filter(p => E.dayDiff(p.to, p.from) >= 20).forEach(p => {
    const ns = nights(p.from, p.to),
      h = { ic: icon('soiree'), t: 'Tes soirées', col: GROUPS.soiree[1] },
      v = ns.reduce((a, x) => a + x.tot, 0);
    if (ns.length >= 2)
      push('est', 'nn|' + p.lab, 'nights', 0.4, p.w * 0.7, () =>
        est(
          h,
          `T'es sorti combien de fois ${p.lab} ?`,
          ns.length,
          'fois',
          ns
            .slice()
            .sort((a, b) => b.tot - a.tot)
            .slice(0, 3)
            .map(n => [cap(dLong(n.k.slice(0, 10))), n.tot]),
          [],
        ),
      );
    if (ns.length && v >= 1500)
      push('est', 'nt|' + p.lab, 'nights', 0.5, p.w * 0.7, () =>
        est(
          h,
          `Elles t'ont coûté combien ${p.lab} ?`,
          v,
          '€',
          ns
            .slice()
            .sort((a, b) => b.tot - a.tot)
            .slice(0, 3)
            .map(n => [cap(dLong(n.k.slice(0, 10))), n.tot]),
          [],
        ),
      );
  });
  return C;
}
// Noms dont le montant s'affiche à la révélation : une question suivante ne doit pas porter
// dessus
const quizShown = q =>
  [
    q.k === 'est' || q.k === 'hl' ? q.t : '',
    q.k === 'qui' ? q.opts[q.ans].t : '',
    ...(q.k === 'op' || q.k === 'qui' ? [] : (q.opts || []).filter(o => o.v).map(o => o.t)),
    ...(qCnt(q.unit) && q.k === 'est' ? [] : (q.proof || []).map(p => p[0].replace(/ ×\d+$/, ''))),
  ].filter(Boolean);
const quizLeak = (q, st) =>
  q.k !== 'op' &&
  q.k !== 'qui' &&
  (q.k === 'est' || q.k === 'hl'
    ? st.seen.has(q.t)
    : q.opts.filter(o => st.seen.has(o.t)).length > 1);
// Poids d'une question : mal connu × argent en jeu × période × jamais posée récemment
function quizWeight(c, st) {
  const k = (S.qk || {})[c.topic],
    days = k ? (Date.now() - k.at) / DAY : 9;
  let w =
    Math.sqrt(c.imp) * c.w * (k ? (0.45 + 1.9 * (1 - k.s / 100)) * (days < 0.5 ? 0.5 : 1) : 1.1);
  if (st.topics.has(c.topic)) w *= 0.04;
  if ((S.qr || []).includes(c.key)) w *= 0.05;
  // Le même genre de question lasse, même sur un autre sujet
  const f = qFam(c.key);
  if (st.fams?.has(f)) w *= 0.1;
  w *= 0.65 ** (S.qr || []).slice(-24).filter(k => qFam(k) === f).length;
  if (st.keys.has(c.key)) return 0;
  return w;
}
function quizNext(st) {
  const plan = st.plan || (st.plan = quizPlan()),
    kind = plan[st.i % plan.length],
    all = ['est', 'duel', 'qcm', 'op', 'hl', 'order', 'vf', 'qui'],
    skip = new Set();
  // Le type prévu d'abord, puis les autres, puis en dernier recours un montant déjà aperçu
  for (const [K, strict] of [
    [[kind], 1],
    [all, 1],
    [all, 0],
  ]) {
    if (!strict) skip.clear();
    const W = st.C.filter(c => K.includes(c.kind) && !skip.has(c.key))
      .map(c => [c, quizWeight(c, st)])
      .filter(x => x[1] > 0);
    for (let a = 0; a < 30; a++) {
      let sum = 0;
      for (const x of W) if (!skip.has(x[0].key)) sum += x[1];
      if (!sum) break;
      let r = Math.random() * sum,
        c = null;
      for (const [x, w] of W) {
        if (skip.has(x.key)) continue;
        c = x;
        r -= w;
        if (r <= 0) break;
      }
      skip.add(c.key);
      const q = c.make();
      if (
        !q ||
        (q.k === 'est' && q.real > (q.unit === '€' ? 2e6 : q.unit === '%' ? 100 : 120)) ||
        (strict && quizLeak(q, st))
      )
        continue;
      st.keys.add(c.key);
      st.topics.add(c.topic);
      (st.fams || (st.fams = new Set())).add(qFam(c.key));
      quizShown(q).forEach(x => st.seen.add(x));
      q.topic = c.topic;
      q.key = c.key;
      return q;
    }
  }
  return null;
}
// Proche = beaucoup de points ; deux fois trop haut coûte autant que deux fois trop bas
function quizScore(q, a) {
  if (q.k !== 'est') return q.k === 'order' ? [0, 25, 60, 100][a] : a === q.ans ? 100 : 0;
  const d = Math.abs(a - q.real);
  if (q.unit === '%') return Math.max(0, Math.round(100 - 5 * d));
  if (qCnt(q.unit)) return Math.max(0, Math.round(100 - (100 * d) / (q.real * 0.5 + 2)));
  if (d <= Math.max(60, q.real * 0.03)) return 100;
  const r = Math.max(a, q.real) / Math.max(1, Math.min(a, q.real));
  return Math.max(0, Math.min(99, Math.round(100 * (1 - Math.log(r) / Math.log(3)))));
}
function quizLearn(q, p, a) {
  /* Un choix juste peut être un coup de chance : il compte moins qu'une bonne estimation */ if (
    q.k !== 'est'
  )
    p = 20 + p * 0.6;
  const K = S.qk || (S.qk = {}),
    o = K[q.topic] || { n: 0, s: p, b: 0 };
  o.s = Math.round(o.n ? o.s * 0.55 + p * 0.45 : p);
  if (q.k === 'est' && q.unit === '€') {
    const b = Math.log(Math.max(50, a) / q.real);
    o.b = +(o.n ? o.b * 0.5 + b * 0.5 : b).toFixed(3);
  }
  o.n++;
  o.at = Date.now();
  K[q.topic] = o;
  const ks = Object.keys(K);
  if (ks.length > 90) delete K[ks.sort((x, y) => K[x].at - K[y].at)[0]];
  S.qr = [...(S.qr || []), q.key].slice(-60);
  save();
}
// Règle graduée : pas fins en bas, larges en haut ; aucune indication sur la réponse
const QT = (() => {
    const t = [];
    const add = (a, b, s) => {
      for (let v = a; v < b; v += s) t.push(v * 100);
    };
    add(0, 50, 1);
    add(50, 200, 5);
    add(200, 1000, 20);
    add(1000, 5000, 100);
    add(5000, 20001, 500);
    return t;
  })(),
  QW = 12;
const quizTicks = u =>
    u === '€' ? QT : Array.from({ length: u === '%' ? 101 : 121 }, (_, i) => i),
  quizFmt = (v, u) =>
    u === '€'
      ? f0(v)
      : u === '%'
        ? v + ' %'
        : v + ' ' + (v < 2 && u !== 'fois' ? u.replace(/s$/, '') : u);
const quizIdx = (T, v) => {
  let a = 0,
    b = T.length - 1;
  while (a < b - 1) {
    const m = (a + b) >> 1;
    T[m] <= v ? (a = m) : (b = m);
  }
  return a + Math.max(0, Math.min(1, (v - T[a]) / (T[b] - T[a])));
};
/** Une partie de huit, cinq questions sur un thème (`g`), ou la question du jour (`day`). */
function quizOpen({ g = '', day = false } = {}) {
  const old = QZ && !QZ.end && QZ.i < QZ.N && QZ.n === TX.length && Date.now() - QZ.at < 36e5;
  if (old && QZ.g === g && QZ.day === day) {
    quizMount();
    quizDraw();
    return;
  }
  const X = quizData();
  let C = X.length >= 8 ? quizAll(X, quizPeriods(X)) : [];
  if (g) {
    const who = new Map(X.map(x => [x.m, x.g]));
    C = C.filter(c => quizTheme(c.topic, who) === g);
  }
  if (day) C = quizDayPick(C);
  const st = {
    C,
    g,
    day,
    N: day ? 1 : g ? 5 : QN,
    n: TX.length,
    at: Date.now(),
    i: 0,
    R: [],
    keys: new Set(),
    topics: new Set(),
    seen: new Set(),
    k0: quizKnow(X).all,
    // La question du jour n'interrompt pas une partie commencée, elle y revient
    prev: day && old ? QZ : null,
  };
  if (day) st.plan = ['est'];
  if (g) st.plan = shuf(['est', 'est', ...shuf(['duel', 'hl', 'vf', 'op', 'qcm']).slice(0, 3)]);
  // Toute la partie est tirée d'avance : Claude a le temps de réécrire la suite
  const Q = [];
  for (; st.i < st.N; st.i++) {
    const q = quizNext(st);
    if (!q) break;
    Q.push(q);
  }
  st.i = 0;
  st.Q = Q;
  if (!(st.q = Q[0])) {
    toast("Pas encore assez d'opérations");
    return;
  }
  QZ = st;
  if (!day) quizCustom(QZ).catch(() => {});
  quizMount();
  quizDraw();
}
function quizMount() {
  let el = $('qz');
  if (!el) {
    el = document.createElement('div');
    el.id = 'qz';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Devine tes dépenses');
    document.body.append(el);
    el.onclick = quizClick;
    el.onkeydown = quizKey;
  }
  if (!el.hidden && el._on) return;
  el.hidden = false;
  el._on = document.activeElement;
  $('app').inert = true;
  document.body.style.overflow = 'hidden';
  el.tabIndex = -1;
  if (!RM() && el.animate)
    el.animate(
      [
        { transform: 'translateY(40px)', opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 380, easing: 'cubic-bezier(.16,1,.3,1)' },
    );
  el.focus({ preventScroll: true });
}
function quizClose() {
  const el = $('qz');
  if (!el || el.hidden) return;
  el.hidden = true;
  el._hub = false;
  BT = null;
  $('app').inert = false;
  document.body.style.overflow = '';
  el.innerHTML = '';
  const f = el._on;
  el._on = null;
  f?.isConnected && f.focus({ preventScroll: true });
  quizPause();
}
/** Une question répondue est derrière toi : la partie reprendra à la suivante. */
function quizPause() {
  if (!QZ) return;
  cancelAnimationFrame(QZ.raf);
  if (QZ.done) {
    QZ.done = null;
    quizStep(true);
  }
  if (QZ.end) QZ = QZ.prev || null;
}
function quizBack() {
  const el = $('qz');
  if (el._hub && el.className !== 'hub') return quizHome();
  quizClose();
  render();
}
const quizBar = () =>
  `<header><button class="qx" data-qz="x" aria-label="Fermer"><svg class="i"><use href="#i-x"/></svg></button>${
    QZ.day
      ? '<b class="qttl">Question du jour</b>'
      : `<div class="qseg" role="progressbar" aria-valuemin="0" aria-valuemax="${QZ.Q.length}" aria-valuenow="${QZ.R.length}">${QZ.Q.map(
          (_, i) => {
            const r = QZ.R[i];
            return `<i class="${i === QZ.i && !r ? 'on' : ''}">${r ? `<b style="--s:${Math.max(6, r.p)}%"></b>` : ''}</i>`;
          },
        ).join('')}</div>`
  }</header>`;
/** La règle et son grand chiffre, pour une estimation comme pour un pari. */
function quizRule(unit) {
  const T = quizTicks(unit),
    eur = unit === '€',
    mj = v =>
      eur
        ? v < 5000
          ? v % 1000 === 0
          : v < 20000
            ? v % 5000 === 0
            : v < 100000
              ? v % 10000 === 0
              : v % 50000 === 0
        : v % 10 === 0;
  return `<div class="qv${qCnt(unit) ? ' w' : ''}"><label><span class="sr">Ta réponse</span><input id="qzI" inputmode="numeric" autocomplete="off" enterkeyhint="done"></label><span>${unit}</span></div><div class="qrw"><div class="qr" id="qzR" role="slider" tabindex="0" aria-label="Règle" aria-valuemin="0" aria-valuemax="${T[T.length - 1] / (eur ? 100 : 1)}"><div class="qt" style="width:${(T.length - 1) * QW}px">${T.map((v, i) => `<i style="left:${i * QW}px"${mj(v) ? ` class="m"><b>${(eur ? v / 100 : v).toLocaleString('fr-FR')}</b>` : '>'}</i>`).join('')}<u></u><em></em></div></div><b class="ndl"></b></div>`;
}
/** Où la règle commence : la durée et l'ampleur du sujet seulement, jamais la vraie réponse. */
function quizFrom(topic, days) {
  if (!days) return 3000;
  const v = { tot: 2000, 'g:': 500 }[topic === 'tot' ? topic : topic.slice(0, 2)] || 150;
  return quizNice(v * Math.min(days, 365));
}
function quizDraw() {
  const el = $('qz'),
    q = QZ.q;
  QZ.done = null;
  QZ.sel = [];
  el.className = '';
  quizPaint(
    el,
    q.col && q.col !== QACC ? q.col : (bill() ? QBILL : QPAL)[(QZ.i + (QZ.at % 6)) % 6],
  );
  const h = q.t
      ? `<div class="qh">${q.ic}<b>${esc(q.t)}</b></div>`
      : `<div class="qh">${qIc('i-cal')}<b>${esc(q.sub)}</b></div>`,
    O = (q.opts || [])
      .map(
        (o, i) =>
          `<button class="qo" data-qi="${i}">${o.ic || (q.k === 'hl' ? qIc('i-up') : '')}<span class="t">${esc(o.t)}</span><span class="n tn"></span><i></i></button>`,
      )
      .join('');
  const m = q.k === 'est' ? quizRule(q.unit) : '';
  el.innerHTML = `${quizBar()}<main><section class="qq">${h}${q.big ? `<strong class="qbig tn">${esc(q.big)}</strong>` : ''}<h2>${esc(q.q)}</h2></section>${quizStage(q)}${q.k === 'est' ? m : `<div class="qos k-${q.k}">${O}</div>`}<div class="qres" aria-live="polite"></div></main><footer>${q.k === 'est' ? '<button class="qgo" data-qz="ok">Valider</button>' : ''}</footer>`;
  if (!RM() && el.animate && QZ.i)
    el.querySelector('main').animate(
      [
        { transform: 'translateX(48px)', opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 360, easing: 'cubic-bezier(.16,1,.3,1)' },
    );
  if (q.k === 'est')
    quizRuler({
      ...q,
      from: q.unit === '€' ? quizFrom(q.topic || '', q.days) : q.unit === '%' ? 25 : 5,
    });
}
function quizRuler(q, st = QZ) {
  const R = $('qzR'),
    I = $('qzI'),
    T = quizTicks(q.unit),
    u = q.unit === '€' ? 100 : 1;
  let last = -1,
    typed = null,
    lock = false;
  const size = () =>
      (I.style.width = Math.max(1, (I.value || I.placeholder || '').length) + 0.5 + 'ch'),
    show = v => {
      const s = Math.round(v / u).toLocaleString('fr-FR');
      if (document.activeElement !== I || I.readOnly) I.value = s;
      size();
      R.setAttribute('aria-valuenow', Math.round(v / u));
      R.setAttribute('aria-valuetext', quizFmt(v, q.unit));
    };
  const to = (i, smooth) =>
    R.scrollTo({ left: i * QW, behavior: smooth && !RM() ? 'smooth' : 'auto' });
  R.onscroll = () => {
    if (st.done || lock) return;
    const i = Math.max(0, Math.min(T.length - 1, Math.round(R.scrollLeft / QW)));
    if (i === last) return;
    last = i;
    typed = null;
    st.val = T[i];
    st.moved = true;
    show(T[i]);
    buzz(4);
  };
  R.onpointerdown = () => I.blur();
  I.onfocus = () => {
    if (I.readOnly) return;
    I.placeholder = I.value;
    I.value = '';
    size();
  };
  I.oninput = () => {
    const n = I.value.replace(/[^\d]/g, '').slice(0, 5);
    if (n !== I.value) I.value = n;
    size();
    if (!n) return;
    const v = Math.min(+n * u, T[T.length - 1]);
    typed = v;
    st.val = v;
    st.moved = true;
    lock = true;
    R.scrollLeft = quizIdx(T, v) * QW;
    last = Math.round(quizIdx(T, v));
    clearTimeout(st.lk);
    st.lk = setTimeout(() => (lock = false), 120);
  };
  I.onblur = () => show(st.val);
  I.onkeydown = e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      I.blur();
      R.focus({ preventScroll: true });
    }
  };
  st.move = d => {
    const i = Math.max(0, Math.min(T.length - 1, Math.round(R.scrollLeft / QW) + d));
    to(i);
  };
  const put = v => {
    last = Math.round(quizIdx(T, v));
    st.val = T[last];
    R.scrollLeft = last * QW;
    show(st.val);
  };
  put(q.from);
  st.reveal = (a, done) => {
    const A = quizIdx(T, a),
      B = quizIdx(T, q.real),
      el = $('qz'),
      y = R.querySelector('u'),
      em = R.querySelector('em');
    I.readOnly = true;
    I.tabIndex = -1;
    el.classList.add('rv');
    R.style.setProperty('--a', A * QW + 'px');
    em.textContent = 'toi';
    let t0 = 0;
    const D = RM() ? 0 : Math.min(1300, 650 + Math.abs(B - A) * 5),
      fr = t => {
        t0 = t0 || t;
        const k = D ? Math.min(1, (t - t0) / D) : 1,
          e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2,
          x = A + (B - A) * e;
        R.scrollLeft = x * QW;
        y.style.left = Math.min(A, x) * QW + 'px';
        y.style.width = Math.abs(x - A) * QW + 'px';
        const j = Math.floor(x),
          v = k === 1 ? q.real : T[j] + ((T[j + 1] ?? T[j]) - T[j]) * (x - j);
        show(v);
        if (k < 1) st.raf = requestAnimationFrame(fr);
        else done();
      };
    st.raf = requestAnimationFrame(fr);
  };
  return put;
}
// Ce que l'écart veut dire, en clair
function quizSay(q, a, p) {
  if (q.k !== 'est') return '';
  const d = q.real - a,
    ad = Math.abs(d),
    r = Math.max(a, q.real) / Math.max(1, Math.min(a, q.real));
  if (p === 100) return '';
  const x = (Math.round(r * 10) / 10).toLocaleString('fr-FR');
  if (q.unit === '%')
    return `${ad} point${ad > 1 ? 's' : ''} de ${d > 0 ? 'plus' : 'moins'} que tes ${a} %`;
  return r >= 1.9 && a > 0
    ? `${r >= 10 ? Math.round(r) : x} fois ${d > 0 ? 'plus' : 'moins'} que tes ${quizFmt(a, q.unit)}`
    : a > 0
      ? `${quizFmt(ad, q.unit)} de ${d > 0 ? 'plus' : 'moins'} que tes ${quizFmt(a, q.unit)}`
      : '';
}
const quizV = p =>
  p === 100
    ? 'Pile poil'
    : p >= 80
      ? 'Tout près'
      : p >= 55
        ? 'Pas loin'
        : p >= 25
          ? 'Loin'
          : 'Très loin';
function quizAnswer(a) {
  const st = QZ,
    q = st.q,
    el = $('qz');
  if (st.done) return;
  const p = quizScore(q, a);
  st.done = { a, p };
  st.R.push({ q, a, p });
  quizKeep(q, a);
  if (st.day) quizDayDone(p);
  quizLearn(q, p, a);
  buzz(p >= 80 ? [12, 40, 18] : 14);
  const good = q.k === 'est' || q.k === 'order' ? p >= 55 : p === 100,
    bars = q.proof?.length
      ? `<ul class="qp">${q.proof.map(([n, v]) => `<li><span>${esc(n)}</span><b class="tn">${esc(f0(v))}</b><i style="--w:${pct(v, q.proof[0][1])}%"></i></li>`).join('')}</ul>`
      : '',
    say = q.say ? q.say : q.k === 'hl' ? quizGap(q) : quizSay(q, a, p),
    vn = vanQuiz(q, a, p),
    mv = ['.qst', '.qv', '.qrw', '.qos'].map(x => el.querySelector(x)).filter(Boolean),
    pos = () => mv.map(x => x.getBoundingClientRect().top);
  let y0 = pos();
  const fin = () => {
    if (QZ !== st || !el.isConnected || el.hidden) return;
    if (q.k === 'est') y0 = pos();
    el.querySelector('.qres').innerHTML =
      `<div class="qvd ${good ? 'ok' : 'ko'}"><b>${q.k === 'est' ? quizV(p) : q.k === 'order' ? (p === 100 ? "Dans l'ordre" : p === 60 ? 'Presque' : p ? 'Mélangé' : "À l'envers") : good ? 'Exact' : 'Raté'}</b><span class="tn">${p ? '+' + p : '0'}</span></div>${say ? `<p>${esc(say)}</p>` : ''}${q.since ? `<p>${esc(q.since)}</p>` : ''}${vn ? `<p class="vq">${esc(vn)}</p>` : ''}${bars}`;
    const y1 = pos();
    if (!RM() && el.animate)
      mv.forEach((x, i) => {
        if (Math.abs(y0[i] - y1[i]) > 1)
          x.animate([{ transform: `translateY(${y0[i] - y1[i]}px)` }, { transform: 'none' }], {
            duration: 460,
            easing: 'cubic-bezier(.16,1,.3,1)',
          });
      });
  };
  el.querySelector('footer').innerHTML =
    `<button class="qgo" data-qz="next">${st.day ? 'Terminer' : st.i + 1 >= st.Q.length ? 'Voir le bilan' : 'Suivante'}</button>`;
  const s = el.querySelectorAll('.qseg i')[st.i];
  if (s) {
    s.className = '';
    s.innerHTML = `<b style="--s:${Math.max(6, p)}%"></b>`;
  }
  if (q.k === 'est') {
    st.reveal(a, fin);
    el.querySelector('.qgo').focus({ preventScroll: true });
    return;
  }
  el.classList.add('rv');
  const G = el.querySelector('.qst.g');
  if (G) {
    G.style.setProperty('--r', quizGauge(q) + '%');
    G.querySelector('.col b').textContent = f0(q.real);
  }
  const mx = Math.max(...q.opts.map(o => o.v || 0));
  [...el.querySelectorAll('.qo')].forEach((b, i) => {
    const o = q.opts[i];
    b.disabled = true;
    if (q.k === 'order') {
      b.classList.add(st.sel[o.r] === i ? 'ok' : 'ko');
      b.querySelector('.n').textContent = f0(o.v);
    } else {
      b.classList.add(i === q.ans ? 'ok' : i === a ? 'ko' : 'no');
      if (o.v || o.f) b.querySelector('.n').textContent = o.f || f0(o.v);
    }
    if (o.v) b.style.setProperty('--w', Math.max(3, (o.v / mx) * 100) + '%');
  });
  // Le classement se remet dans le bon ordre
  if (q.k === 'order') {
    const B = [...el.querySelectorAll('.qo')],
      y = B.map(b => b.offsetTop);
    B.forEach((b, i) => {
      b.style.order = q.opts[i].r;
      b.dataset.r = q.opts[i].r + 1;
    });
    if (!RM() && el.animate)
      B.forEach((b, i) => {
        const d = y[i] - b.offsetTop;
        if (d)
          b.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], {
            duration: 620,
            easing: 'cubic-bezier(.3,1.25,.4,1)',
          });
      });
  }
  fin();
  el.querySelector('.qgo').focus({ preventScroll: true });
}
function quizStep(quiet) {
  const st = QZ;
  cancelAnimationFrame(st.raf);
  st.i++;
  const q = st.Q[st.i];
  if (q) {
    st.q = q;
    if (!quiet) quizDraw();
    return;
  }
  st.end = true;
  if (!st.day) quizTally(st);
  if (quiet) return;
  if (!st.day) return quizEnd();
  // Une question par jour, puis c'est fini : retour à l'écran d'où l'on vient
  quizClose();
  render();
}
/** Le score est gardé dès la dernière réponse, même si on ferme sans lire le bilan. */
function quizTally(st) {
  const s = Math.round(st.R.reduce((a, r) => a + r.p, 0) / st.R.length),
    H = S.quiz || (S.quiz = []),
    same = H.filter(x => (x.g || '') === st.g);
  st.tal = { s, prev: same.at(-1)?.s, best: Math.max(0, ...same.map(x => x.s)) };
  H.push({ at: Date.now(), s, ...(st.g && { g: st.g }) });
  if (H.length > 50) H.shift();
  save();
}
function quizClick(e) {
  const o = e.target.closest('[data-qi]'),
    b = e.target.closest('[data-qz]'),
    th = e.target.closest('[data-qt]'),
    op = e.target.closest('[data-qop]'),
    st = QZ;
  if (th) return quizOpen({ g: th.dataset.qt });
  if (op) {
    quizClose();
    if (view !== 'operations' && view !== 'accueil') location.hash = '#operations';
    setTimeout(() => openDetail(op.dataset.qop), 60);
    return;
  }
  if (o && !st.done) {
    const i = +o.dataset.qi;
    if (st.q.k !== 'order') {
      quizAnswer(i);
      return;
    }
    const k = st.sel.indexOf(i);
    k >= 0 ? st.sel.splice(k, 1) : st.sel.push(i);
    buzz(8);
    [...$('qz').querySelectorAll('.qo')].forEach((x, j) => {
      const n = st.sel.indexOf(j);
      x.classList.toggle('on', n >= 0);
      x.dataset.r = n >= 0 ? n + 1 : '';
      x.setAttribute('aria-pressed', n >= 0);
    });
    if (st.sel.length === 3)
      setTimeout(() => {
        if (QZ === st && st.sel.length === 3 && !st.done)
          quizAnswer(
            st.q.opts.filter((x, j) => st.sel[x.r] === j).length === 3
              ? 3
              : (() => {
                  const pos = st.q.opts.map((x, j) => [st.sel.indexOf(j), x.r]);
                  let ok = 0;
                  for (let a = 0; a < 3; a++)
                    for (let b = a + 1; b < 3; b++)
                      if ((pos[a][0] - pos[b][0]) * (pos[a][1] - pos[b][1]) > 0) ok++;
                  return ok;
                })(),
          );
      }, 320);
    return;
  }
  if (!b) return;
  const k = b.dataset.qz;
  const go = {
    x: quizBack,
    ok: () => quizAnswer(st.val),
    next: () => quizStep(),
    fin: () => {
      quizClose();
      render();
    },
    again: () => {
      const g = st.g;
      QZ = null;
      quizOpen({ g });
    },
    play: () => quizOpen(QZ && !QZ.day ? { g: QZ.g } : {}),
    day: () => quizOpen({ day: true }),
    hub: quizHome,
    bet: () => betOpen(),
    betok: betPlace,
    betx: betDrop,
    betnew: () => betOpen(BT.b.g, true),
    betg: () => betOpen(b.dataset.g),
  };
  go[k]?.();
}
function quizKey(e) {
  if (e.key === 'Escape') {
    e.stopPropagation();
    quizBack();
    return;
  }
  const st = $('qz').className === 'bet' ? BT : QZ;
  if (!st || st.end || e.target.id === 'qzI' || $('qz').className === 'hub') return;
  if (st.bet) {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (d && !st.done && e.target.id === 'qzR') {
      e.preventDefault();
      st.move(d);
    }
    return;
  }
  if (!st.done && st.q.k === 'est') {
    const d = {
      ArrowRight: 1,
      ArrowUp: 1,
      ArrowLeft: -1,
      ArrowDown: -1,
      PageUp: 10,
      PageDown: -10,
    }[e.key];
    if (d) {
      e.preventDefault();
      st.move(d);
      return;
    }
    if (e.key === 'Enter' && !e.target.closest('button')) {
      e.preventDefault();
      quizAnswer(st.val);
      return;
    }
  }
  if (!st.done && /^[1-4]$/.test(e.key)) {
    const b = $('qz').querySelector(`[data-qi="${+e.key - 1}"]`);
    b?.click();
  }
}
function quizEnd() {
  const st = QZ,
    el = $('qz'),
    R = st.R,
    { s: sc, prev, best } = st.tal,
    K = quizKnow(),
    up = Math.round(K.all * 100) - Math.round(st.k0 * 100);
  const nm = r => r.q.t || r.q.sub,
    ES = R.filter(r => r.q.k === 'est' && r.q.unit === '€'),
    lg = r => Math.log(Math.max(100, r.a) / r.q.real),
    w = ES.slice().sort(
      (a, b) => Math.abs(lg(b)) * Math.sqrt(b.q.real) - Math.abs(lg(a)) * Math.sqrt(a.q.real),
    )[0],
    bias = ES.length >= 3 ? ES.reduce((a, r) => a + lg(r), 0) / ES.length : 0,
    one = ES.length >= 3 && ES.every(r => lg(r) * bias > 0 || Math.abs(lg(r)) < 0.05);
  const hd =
      w && Math.abs(lg(w)) >= 0.3
        ? `${esc(nm(w))} : tu pensais ${esc(f0(w.a))}, c'est ${esc(f0(w.q.real))}`
        : R.every(r => r.p >= 55)
          ? 'Tu sais où part ton argent'
          : ES.length
            ? 'Tes estimations tiennent la route'
            : '',
    sub =
      one && Math.abs(bias) >= 0.12
        ? `Sur cette partie, tu vises ${Math.round(Math.abs(1 - Math.exp(bias)) * 100)} % trop ${bias < 0 ? 'bas' : 'haut'}.`
        : '';
  const ai = vanAI() && ES.length > 0,
    loc = ai ? '' : vanEnd(sc);
  if (ai) {
    const put = (t, c) => {
      const b = $('qzV');
      if (QZ !== st || !b || !b.isConnected) return;
      if (!t) {
        b.remove();
        return;
      }
      b.className = 'qia';
      b.innerHTML = (c ? '<svg class="i"><use href="#i-spark"/></svg>' : '') + `<p>${esc(t)}</p>`;
    };
    let done = false;
    const end = (t, c) => {
      if (!done) {
        done = true;
        put(t, c);
      }
    };
    setTimeout(() => end(vanEnd(sc)), 14000);
    vanClaude(st, sc)
      .then(t => end(t || vanEnd(sc), !!t))
      .catch(() => end(vanEnd(sc)));
  }
  el.className = 'end';
  quizPaint(
    el,
    w && Math.abs(lg(w)) >= 0.3 && w.q.col !== QACC ? w.q.col : bill() ? QBILL[0] : QACC,
  );
  const wg = w ? quizTheme(w.q.topic, K.who) : '',
    bet = !demo && !betNow() ? (betThemes().includes(wg) ? wg : betTot) : '';
  const row = r => {
    const q = r.q,
      g = r.p >= 55,
      A = q.opts?.[q.ans]?.t,
      ask = q.q.replace(/ \?$/, ''),
      [t, s] =
        {
          vf: () => [q.q.replace(/\.$/, ''), `${A}. ${cap(q.say || '')}`],
          est: () => [q.t, ask],
          hl: () => [q.t, ask],
          op: () => [A, `${q.big}, ${q.sub.toLowerCase()}`],
          order: () => ['Classement', q.sub],
        }[q.k]?.() ||
        (q.t ? [q.t, `${A}. ${ask}`] : [A, ask + (q.sub ? ', ' + q.sub.toLowerCase() : '')]);
    let dm = '';
    if (q.k === 'est') {
      const m = Math.max(r.a, q.real) || 1;
      dm = `<div class="qdm" style="--a:${(r.a / m) * 100}%;--b:${(q.real / m) * 100}%"><i></i><u></u><s></s></div><div class="qdl tn"${r.a > q.real ? ' style="flex-direction:row-reverse"' : ''}><span>toi ${esc(quizFmt(r.a, q.unit))}</span><b>${esc(quizFmt(q.real, q.unit))}</b></div>`;
    }
    const M = new Map();
    (q.ids || []).forEach(x => M.set(x.id, (M.get(x.id) || 0) + x.v));
    const top = q.k === 'op' ? [] : [...M].sort((x, y) => y[1] - x[1]).slice(0, 5),
      lst = top.length
        ? `<ul class="qops">${top
            .map(([id, v]) => {
              const o = BYID.get(id);
              return o ? quizOp(o, v) : '';
            })
            .join('')}</ul>`
        : '';
    const hd = `<div class="row1"><span class="sp"><b>${esc(t)}</b><small>${esc(s)}</small></span><span class="pt tn">${r.p}</span></div>${dm}`;
    return `<li class="${g ? 'ok' : 'ko'}">${lst ? `<details><summary>${hd}</summary>${lst}</details>` : hd}</li>`;
  };
  el.innerHTML = `<header><button class="qx" data-qz="x" aria-label="Fermer"><svg class="i"><use href="#i-x"/></svg></button>${quizScores(S.quiz)}</header>
   <main><section class="qsc"><strong class="tn" id="qzS">${RM() ? sc : 0}</strong><span>${prev == null ? 'sur 100' : sc > best ? 'Nouveau record' : sc === prev ? 'Comme la dernière fois' : `${Math.abs(sc - prev)} de ${sc > prev ? 'mieux' : 'moins'} que la dernière fois`}</span></section>${hd ? `<h2>${hd}</h2>` : ''}${sub ? `<p class="qsub">${sub}</p>` : ''}<p class="qup"><span>Tu connais <b>${Math.round(K.all * 100)}\u00a0%</b> de tes dépenses</span>${up ? `<em class="tn">${up > 0 ? '+' : '−'}${Math.abs(up)}</em>` : ''}</p>${ai ? '<div class="qia wait" id="qzV" aria-live="polite"><svg class="i"><use href="#i-spark"/></svg><p><i></i><i></i></p></div>' : loc ? `<div class="qia"><p>${esc(loc)}</p></div>` : ''}<ul class="qrec">${R.slice()
     .sort((a, b) => a.p - b.p)
     .map(row)
     .join(
       '',
     )}</ul></main><footer class="two">${bet ? `<button class="qgo alt" data-qz="betg" data-g="${esc(bet)}">Parier</button>` : ''}<button class="qgo alt" data-qz="again">Rejouer</button><button class="qgo" data-qz="fin">Terminer</button></footer>`;
  const n = $('qzS');
  if (!RM()) {
    let t0 = 0;
    const f = t => {
      t0 = t0 || t;
      const k = Math.min(1, (t - t0) / 900);
      n.textContent = Math.round(sc * (1 - Math.pow(1 - k, 3)));
      if (k < 1 && n.isConnected) requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  }
  el.querySelector('.qgo').focus({ preventScroll: true });
}
