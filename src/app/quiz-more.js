// Devine : questions de plus, et textes sur mesure écrits par Claude.
// L'app calcule toujours la question et la réponse ; Claude ne change que la formulation.
const qIc = id => `<span class="ic"><svg class="i"><use href="#${id}"/></svg></span>`,
  qCnt = u => u !== '€' && u !== '%';
// Le genre exact d'une question (« est|avg »), pour ne pas revoir le même à chaque partie
const qFam = key => {
  const [k, x] = key.split('|');
  return k + '|' + x.split(':')[0];
};
// Un ordre différent à chaque partie, avec au moins six genres
const quizPlan = () =>
  shuf([
    'est',
    'est',
    ...shuf(['duel', 'hl', 'vf', 'qui', 'op', 'qcm', 'qcm', 'order']).slice(0, 6),
  ]);
function quizMore(X, P, { push, by, est, gT, cT, mT }) {
  if (!X.length) return;
  const first = X.reduce((a, x) => (x.d < a ? x.d : a), X[0].d),
    last = X.reduce((a, x) => (x.d > a ? x.d : a), ''),
    TOT = { ic: qIc('g-cash'), t: 'Toutes tes dépenses', col: QACC },
    day = d =>
      cap(
        E.pYMD(d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }),
      ),
    cal = qIc('i-cal'),
    vf = (key, topic, imp, w, h, q, yes, say, ids) =>
      push('vf', key, topic, imp, w, () => ({
        k: 'vf',
        x: 1,
        ...h,
        q,
        opts: [
          { t: 'Vrai', ic: qIc('i-check') },
          { t: 'Faux', ic: qIc('i-x') },
        ],
        ans: yes ? 0 : 1,
        say,
        ids,
      })),
    pick = (key, topic, imp, w, q, sub, L, extra) =>
      push('qcm', key, topic, imp, w, () => {
        const o = shuf(L.map((x, i) => ({ ...x, s: !i })));
        return { k: 'qcm', x: 1, sub, q, opts: o, ans: o.findIndex(x => x.s), col: QACC, ...extra };
      }),
    more = (h, q, real, unit, proof, ids) => ({ ...est(h, q, real, unit, proof, ids), x: 1 });
  const ALL = by(X, 'm', x => x.name && x.g !== 'abo' && x.g !== 'logement');
  for (const p of P) {
    const L = p.L,
      tot = p.tot,
      H = cap(p.lab),
      G = by(L, 'g', x => x.g !== 'a_classer').filter(o => o.v >= 500),
      M = by(L, 'm', x => x.name && x.g !== 'abo' && x.g !== 'logement').filter(o => o.v >= 400),
      D = by(L, 'd'),
      days = E.dayDiff(p.to, p.from),
      // Une période à moitié couverte par les relevés compterait de faux jours sans dépense
      full = p.from >= first && p.to <= dkey(addD(E.pYMD(last), 1)),
      wk = days >= 7;
    for (let i = 0; i < Math.min(5, G.length); i++)
      for (let j = i + 1; j < Math.min(6, G.length); j++) {
        const [a, b] = Math.random() < 0.5 ? [G[i], G[j]] : [G[j], G[i]];
        if (G[i].v < G[j].v * 1.08) continue;
        vf(
          'gg:' + a.k + b.k + '|' + p.lab,
          'g:' + a.k,
          b.v / tot,
          p.w,
          { ...TOT, t: 'Vrai ou faux' },
          `T'as mis plus d'argent dans «\u00a0${GROUPS[a.k][0]}\u00a0» que dans «\u00a0${GROUPS[b.k][0]}\u00a0» ${p.lab}.`,
          a.v > b.v,
          `${f0(a.v)} contre ${f0(b.v)}`,
          a.L,
        );
      }
    M.slice(0, 8).forEach(o => {
      if (o.n < 3 || !wk) return;
      const n = Math.max(
        2,
        o.n + (Math.random() < 0.5 ? -1 : 1) * Math.max(1, Math.round(o.n / 4)),
      );
      vf(
        'pass:' + o.k + '|' + p.lab,
        'm:' + o.k,
        o.v / tot,
        p.w,
        mT(o),
        `T'as payé là-bas plus de ${n} fois ${p.lab}.`,
        o.n > n,
        `${o.n} fois en vrai`,
        o.L,
      );
      push('est', 'eq:' + o.k + '|' + p.lab, 'eq', 0.5, p.w * 0.5, () => {
        const one = Math.round(o.v / o.n),
          A = G.filter(g => g.k !== o.g && g.v / one >= 2 && g.v / one <= 60);
        if (!A.length || one < 300) return null;
        const g = rnd(A);
        return more(
          gT(g),
          `${H}, ça fait combien de passages ${nameAt(o.name)} ?`,
          Math.round(g.v / one),
          'passages',
          [
            [GROUPS[g.k][0], g.v],
            ['Un passage ' + nameAt(o.name), one],
          ],
          g.L,
        );
      });
      const one = o.v / o.n;
      if (one >= 400)
        pick(
          'price:' + o.k + '|' + p.lab,
          'm:' + o.k,
          o.v / tot,
          p.w * 0.6,
          'Un passage te coûte combien, en moyenne ?',
          H,
          [1, ...shuf([0.55, 0.72, 1.4, 1.75]).slice(0, 2)].map(r => ({
            t: f0(Math.round((one * r) / 100) * 100),
            ic: qIc('i-card'),
          })),
          { ...mT(o), ids: o.L },
        );
    });
    if (wk && M.length >= 3) {
      const F = M.slice().sort((a, b) => b.n - a.n);
      if (F[0].n > F[1].n && F[0].n >= 3)
        pick(
          'often|' + p.lab,
          'm:' + F[0].k,
          F[0].v / tot,
          p.w,
          "Où t'es passé le plus souvent ?",
          H,
          [F[0], ...shuf(F.slice(1, 6)).slice(0, 2)].map(o => ({
            ic: mT(o).ic,
            t: o.name,
            f: o.n + ' fois',
            z: o.n,
          })),
          { ids: F[0].L },
        );
      const out = ALL.filter(o => !L.some(x => x.m === o.k || x.name === o.name));
      if (out.length)
        pick(
          'intrus|' + p.lab,
          'intrus',
          0.4,
          p.w,
          "Trouve l'intrus : rien payé là-bas",
          H,
          [rnd(out.slice(0, 8)), ...shuf(M.slice(0, 7)).slice(0, 2)].map(o => ({
            ic: mT(o).ic,
            t: o.name,
          })),
          { ids: [] },
        );
    }
    if (wk && D.length >= 4 && D[0].v > D[1].v * 1.08) {
      pick(
        'day|' + p.lab,
        'day',
        0.5,
        p.w,
        'Ta journée la plus chère ?',
        H,
        [D[0], ...shuf(D.slice(1, 7)).slice(0, 2)].map(o => ({ ic: cal, t: day(o.k), v: o.v })),
        { ids: D[0].L },
      );
      push('est', 'maxd|' + p.lab, 'day', 0.5, p.w * 0.6, () =>
        more(
          TOT,
          `Ta journée la plus chère ${p.lab}, c'était combien ?`,
          D[0].v,
          '€',
          D.slice(0, 3).map(o => [day(o.k), o.v]),
          D[0].L,
        ),
      );
    }
    const hr = L.filter(x => x.h != null);
    if (wk && hr.length >= 8 && hr.length > L.length * 0.6) {
      const S4 = [
          ['Le matin', 5, 12, 'c-cafe'],
          ["L'après-midi", 12, 18, 'c-plage'],
          ['Le soir', 18, 24, 'c-bar'],
          ['La nuit', 0, 5, 'c-boite'],
        ]
          .map(([t, a, b, ic]) => ({
            t,
            ic: qIc(ic),
            v: hr.filter(x => x.h >= a && x.h < b).reduce((s, x) => s + x.v, 0),
          }))
          .sort((a, b) => b.v - a.v),
        nt = hr.filter(x => x.h < 5);
      if (S4[0].v > S4[1].v * 1.1)
        pick(
          'slot|' + p.lab,
          'slot',
          0.5,
          p.w,
          'Tu dépenses le plus à quel moment ?',
          H,
          S4.slice(0, 3),
          { ids: [] },
        );
      vf(
        'night|' + p.lab,
        'slot',
        0.4,
        p.w * 0.6,
        { ...TOT, t: 'Vrai ou faux' },
        `T'as payé au moins un truc entre minuit et 5 h ${p.lab}.`,
        nt.length > 0,
        nt.length ? `${nx(new Set(nt.map(x => x.id)).size, 'fois', 'fois')}` : 'Pas une seule fois',
        nt,
      );
    }
    if (full && wk && days <= 95) {
      const on = new Set(D.map(o => o.k));
      let run = 0,
        best = 0,
        off = 0;
      for (let i = 0; i < days; i++) {
        if (on.has(dkey(addD(E.pYMD(p.from), i)))) run = 0;
        else {
          off++;
          best = Math.max(best, ++run);
        }
      }
      if (off >= 2)
        push('est', 'zero|' + p.lab, 'zero', 0.5, p.w * 0.8, () =>
          more(TOT, `Combien de jours sans rien dépenser ${p.lab} ?`, off, 'jours', [], []),
        );
      const n = rnd([2, 3, 4]);
      vf(
        'run|' + p.lab,
        'zero',
        0.4,
        p.w * 0.7,
        { ...TOT, t: 'Vrai ou faux' },
        `T'as tenu ${n} jours de suite sans rien dépenser ${p.lab}.`,
        best >= n,
        best ? `Ton record : ${best} jour${best > 1 ? 's' : ''}` : 'Pas un seul jour',
        [],
      );
      const we = L.filter(x => x.wd % 6 === 0).reduce((a, x) => a + x.v, 0);
      if (days >= 20 && Math.abs(we * 2 - tot) > tot * 0.08)
        vf(
          'we|' + p.lab,
          'wd',
          0.5,
          p.w * 0.8,
          { ...TOT, t: 'Vrai ou faux' },
          `T'as dépensé plus le week-end que tout le reste de la semaine ${p.lab}.`,
          we * 2 > tot,
          `${f0(we)} le week-end, ${f0(tot - we)} la semaine`,
          [],
        );
    }
    const pl = new Set(L.filter(x => x.name).map(x => x.name)).size;
    if (wk && pl >= 4)
      push('est', 'places|' + p.lab, 'places', 0.4, p.w * 0.6, () =>
        more(TOT, `T'as payé dans combien d'endroits différents ${p.lab} ?`, pl, 'endroits', [], L),
      );
    if (p.prev && p.prev.from >= first)
      G.slice(0, 6).forEach(o => {
        const was = X.filter(x => x.g === o.k && x.d >= p.prev.from && x.d < p.prev.to).reduce(
          (a, x) => a + x.v,
          0,
        );
        if (was < 1000 || Math.abs(o.v - was) < was * 0.08) return;
        push('hl', 'trend:' + o.k + '|' + p.lab, 'g:' + o.k, o.v / tot, p.w * 1.3, () => ({
          k: 'hl',
          x: 1,
          ...gT(o),
          q: `${H}, plus ou moins que ${p.prevLab.replace(/^en /, '')} ?`,
          ref: was,
          refT: cap(p.prevLab.replace(/^en /, '')),
          real: o.v,
          unit: '€',
          opts: [{ t: 'Moins' }, { t: 'Plus' }],
          ans: o.v > was ? 1 : 0,
          ids: o.L,
        }));
      });
    if (wk)
      M.filter(o => o.n >= 3)
        .slice(0, 10)
        .forEach(o => {
          const same = shuf(M.filter(x => x.k !== o.k && x.name !== o.name)),
            wd = by(o.L, 'wd'),
            T = o.L.filter(x => x.h != null),
            ev = T.filter(x => x.h >= 18 || x.h < 5).length;
          if (same.length < 2) return;
          push('qui', 'qui:' + o.k + '|' + p.lab, 'm:' + o.k, (o.v / tot) * 1.4, p.w, () => {
            const opts = shuf([{ ...mT(o), s: 1 }, ...same.slice(0, 2).map(mT)]).map(
              ({ col, ...z }) => z,
            );
            return {
              k: 'qui',
              x: 1,
              sub: H,
              q: 'Qui suis-je ?',
              clues: [
                ['i-repeat', `Tu es venu ${o.n} fois`],
                ['i-card', `Tu laisses ${f0(o.v / o.n)} en moyenne`],
                wd[0].n >= 2 && wd[0].n > (wd[1]?.n || 0)
                  ? ['i-cal', `Surtout le ${WDN[wd[0].k]}`]
                  : null,
                T.length >= 3 && T.length === o.L.length
                  ? ev > T.length * 0.6
                    ? ['c-boite', 'Plutôt le soir']
                    : ev < T.length * 0.2
                      ? ['c-plage', 'Plutôt en journée']
                      : null
                  : null,
              ].filter(Boolean),
              opts,
              ans: opts.findIndex(z => z.s),
              col: QACC,
              ids: o.L,
            };
          });
        });
  }
  // Le plus ancien des deux ; les premiers jours du relevé ne disent rien de l'ordre réel
  const F = ALL.slice(0, 14)
    .map(o => ({ ...o, at: o.L.reduce((a, x) => (x.d < a ? x.d : a), '9999') }))
    .filter(o => E.dayDiff(o.at, first) >= 15);
  for (let i = 0; i < F.length; i++)
    for (let j = i + 1; j < F.length; j++) {
      if (Math.abs(E.dayDiff(F[i].at, F[j].at)) < 20) continue;
      push('duel', 'old:' + F[i].k + F[j].k + '|x', 'old', 0.3, 1, () => {
        const o = shuf([F[i], F[j]]).map(x => ({
          ic: mT(x).ic,
          t: x.name,
          f: dShort(x.at),
          z: x.at,
        }));
        return {
          k: 'duel',
          x: 1,
          sub: 'Dans tes relevés',
          q: "Où t'as payé en premier ?",
          opts: o,
          ans: o[0].z < o[1].z ? 0 : 1,
          col: QACC,
          ids: [],
        };
      });
    }
}
// Le vide sous la question montre de quoi on parle, jamais la réponse
function quizStage(q) {
  if (q.k === 'hl')
    return `<div class="qst g" style="--r:50%"><div class="ln"><span class="tn">${q.refT ? `<small>${esc(q.refT)}</small>` : ''}${esc(f0(q.ref))}</span></div><div class="col"><b class="tn">?</b>${q.ic}</div></div>`;
  if (q.clues)
    return `<ul class="qst c">${q.clues.map(([i, t]) => `<li>${qIc(i)}<b>${esc(t)}</b></li>`).join('')}</ul>`;
  if (q.k === 'est' && q.unit === '€' && q.ids?.length) {
    const n = new Set(q.ids.map(x => x.id)).size,
      d = new Set(q.ids.map(x => x.d)).size;
    return n > 1
      ? `<div class="qhint"><span>${qIc('i-card')}${n} paiements</span>${d > 1 ? `<span>${qIc('i-cal')}${d} jours</span>` : ''}</div>`
      : '';
  }
  return '';
}
// Les questions sans thème changent de couleur, sinon la partie est toute bleue
const QPAL = [QACC, '#0c8599', { k: '#ffcf3f', f: '#2a1500' }, '#c2255c', '#2b8a3e', '#d9480f'];
const QBILL = ['#1f5fb5', '#0f7a4d', '#c2470a', '#b82a3a', '#0c6d7a', '#2f5d3a'];
/** Le montant est déjà sur la barre : la ligne dessous dit l'écart avec le repère. */
function quizGap(q) {
  const d = Math.round(q.real / 100) - Math.round(q.ref / 100);
  return d ? `${f0(Math.abs(d) * 100)} de ${d > 0 ? 'plus' : 'moins'}` : 'À quelques centimes près';
}
/** Sur la jauge, le repère est à mi-hauteur : la vraie valeur monte ou descend de là. */
const quizGauge = q => Math.max(24, Math.min(96, (q.real / q.ref) * 50));

const QASK = ['est', 'hl'];
/** Thèmes et montants des questions à venir, jamais un nom de commerçant. */
function quizAsk(st) {
  return st.Q.map((q, i) => ({ q, i })).filter(({ q, i }) => {
    const [k, id] = [q.topic[0], q.topic.slice(2)],
      g = k === 'g' ? id : k === 'c' ? grp(id) : 'bouffe';
    return (
      i > st.i &&
      !q.x &&
      QASK.includes(q.k) &&
      q.lab &&
      (q.topic === 'tot' || 'gc'.includes(k)) &&
      VANG.has(g) &&
      q.t
    );
  });
}
async function quizCustom(st) {
  const A = quizAsk(st).slice(0, 5);
  if (!vanAI() || !A.length) return;
  const ton = { hard: 'cru', trash: 'trash' }[VAN()] || 'gentil',
    D = A.map(({ q }) => ({
      theme: q.t,
      question: q.q,
      periode: q.lab,
      reponse: quizFmt(q.real, q.unit),
    }));
  const r = await ask(
    `Tu écris le texte d'un jeu où un jeune en France devine ses propres dépenses. Ton : ${VAN_TON[ton]}, tutoiement, français parlé. Pour chaque ligne : {"i": numéro, "q": la question reformulée, même sens, avec la période recopiée telle quelle et « combien », « quelle part » ou « plus ou moins » gardé, "juste": réaction s'il a bon, "faux": réaction s'il se trompe}. 90 caractères max chacun. Aucun chiffre qui ne soit pas dans la question. Ne donne jamais la réponse dans "q". Relis chaque texte avant de répondre et réécris ceux qui sont plats. Réponds UNIQUEMENT avec un tableau JSON.\n${D.map((d, i) => `${i} | ${JSON.stringify(d)}`).join('\n')}`,
    { cache: false },
    'vanne',
    () => ['devine', { ton, questions: D }],
  );
  if (QZ !== st) return;
  (Array.isArray(r) ? r : r?.items || []).forEach(o => {
    const a = A[+o?.i];
    // La question affichée ne change pas sous ses yeux
    if (!a || a.i <= st.i) return;
    const t = quizText(o.q, a.q);
    if (t) a.q.q = t;
    a.q.good = quizReact(o.juste, a.q);
    a.q.bad = quizReact(o.faux, a.q);
  });
}
const quizNums = t =>
  (
    String(t)
      .replace(/(\d)[\s\u00a0\u202f](?=\d{3})/g, '$1')
      .match(/\d+/g) || []
  ).join();
/** La question réécrite, ou '' si elle a perdu son sens, sa période ou ajouté un chiffre. */
function quizText(t, q) {
  t = vanCheck(t, { q: q.q });
  if (!t || t.length > 105 || !/\?$/.test(t) || !t.toLowerCase().includes(q.lab.toLowerCase()))
    return '';
  if (quizNums(t) !== quizNums(q.q)) return '';
  const need =
    q.k === 'hl' ? /plus ou (?:de )?moins/i : q.unit === '%' ? /part|pourcent/i : /combien/i;
  return need.test(t) ? t : '';
}
function quizReact(t, q) {
  t = vanCheck(t, { q: q.q, r: quizFmt(q.real, q.unit) });
  // Sa réponse peut être trop haute ou trop basse : une réaction qui tranche serait fausse
  return /\b(de plus|de moins|plus que|moins que|sous-estim|surestim|trop (haut|bas|peu))/i.test(t)
    ? ''
    : t;
}
