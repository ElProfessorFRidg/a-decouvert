// Remboursements et revenus réguliers
// Un remboursement (entrée) peut couvrir une ou plusieurs dépenses : r.covers=[ids],
// e.refundedBy=[ids].
// La part remboursée est retirée de « pour moi ».
const NOREF = new Set(['rev_job', 'rev_poche', 'rev_ventes', 'transfert', 'retrait']);
const isRefundable = r => r.amt > 0 && !NOREF.has(r.cat) && !isTr(r.cat);
const refFirst = (a, b) => a.d < b.d || (a.d === b.d && a.id < b.id);
// Trois amis qui rendent 15 € sur 40 : le premier arrivé passe d'abord, le dernier garde ses 5 de trop
function allocOf(r, memo = new Map()) {
  if (memo.has(r.id)) return memo.get(r.id);
  const out = new Map();
  memo.set(r.id, out);
  let rem = r.amt;
  (r.covers || []).forEach(id => {
    const e = BYID.get(id);
    if (!e || e.amt >= 0) return;
    let left = -e.amt;
    (e.refundedBy || []).forEach(x => {
      const q = x !== r.id && BYID.get(x);
      if (q && refFirst(q, r)) left -= allocOf(q, memo).get(id) || 0;
    });
    // Un virement qui solde plusieurs dettes dit combien va à chaque dépense
    const a = Math.min(rem, left, r.split?.[id] ?? Infinity);
    if (a > 0) {
      out.set(id, a);
      rem -= a;
    }
  });
  return out;
}
const freeOf = e => -e.amt - refundShare(e);
function refundShare(e) {
  if (!e.refundedBy?.length) return 0;
  const memo = new Map();
  let s = 0;
  e.refundedBy.forEach(rid => {
    const r = BYID.get(rid);
    if (r) s += allocOf(r, memo).get(e.id) || 0;
  });
  return Math.min(s, -e.amt);
}
// Ce qui dépasse la dépense, ou un remboursement dont la dépense est inconnue, reste de l'argent reçu
const refundOver = r => {
  let v = r.amt;
  if (r.covers?.length) allocOf(r).forEach(x => (v -= x));
  return v;
};
function linkRefund(r, ids, auto) {
  if (!auto) learnLink(r, ids, true);
  unlinkRefund(r, true);
  r.covers = ids.slice();
  r.coverAuto = !!auto;
  delete r.sugCover;
  delete r.sugBy;
  delete r.sugWhy;
  ids.forEach(id => {
    const e = BYID.get(id);
    if (e) e.refundedBy = [...new Set((e.refundedBy || []).concat(r.id))];
  });
  if (!r.userCat && (r.cat === 'a_classer' || r.cat === 'rev_autre' || grp(r.cat) !== 'revenus')) {
    r.cat = 'rev_remb';
    r.csrc = auto ? 'association' : 'toi';
    r.conf = auto ? 0.9 : 1;
    r.sugCat = null;
  }
}
function unlinkRefund(r, silent) {
  (r.covers || []).forEach(id => {
    const e = BYID.get(id);
    if (e && e.refundedBy) {
      e.refundedBy = e.refundedBy.filter(x => x !== r.id);
      if (!e.refundedBy.length) delete e.refundedBy;
    }
  });
  delete r.covers;
  delete r.coverAuto;
  delete r.split;
  if (!silent) r.noAuto = true;
}
const HINTCAT = [
  [
    /repas|resto|bouffe|manger|kebab|mcdo|burger|pizza|tacos|sushi|dej|diner/,
    (c, g) => g === 'bouffe',
  ],
  [/coiff|barber/, c => c === 'coiffeur' || c === 'hygiene'],
  [/cine|film/, c => c === 'cine'],
  [/essence|carbu|plein/, c => c === 'carburant'],
  [/course/, c => c === 'courses'],
  [/uber|taxi|vtc|bolt|heetch/, c => c === 'vtc'],
  [/soiree|verre|\bbar\b|boite|alcool|biere/, (c, g) => g === 'soiree'],
  [/place|billet|concert|match/, c => c === 'sorties' || c === 'cine'],
  [/train|sncf|ouigo/, c => c === 'train'],
  [/pharma|medecin|docteur|dentiste|opticien/, (c, g) => g === 'sante'],
];
/** La Sécu ou la mutuelle : une partie d'un soin récent, parfois plusieurs soins d'un coup. */
function healthPick(r) {
  const lo = dkey(addD(E.pYMD(r.d.slice(0, 10)), -60)),
    L = TX.filter(
      e =>
        e.amt < 0 &&
        !e.demo &&
        grp(e.cat) === 'sante' &&
        e.d >= lo &&
        e.d.slice(0, 10) <= r.d.slice(0, 10),
    )
      .filter(e => freeOf(e) > 0 && !memHit(S.linkNo, r, e))
      .sort((a, b) => b.d.localeCompare(a.d)),
    // 70 % moins 2 € de participation, puis ce qu'il reste à la mutuelle
    exact = e =>
      [0.7, 0.65, 0.6, 1].some(k =>
        [0, 100, 200].some(p => Math.abs(-e.amt * k - p - r.amt) <= 5),
      ) || Math.abs(freeOf(e) - r.amt) <= 5,
    one = L.find(exact) || L.find(e => freeOf(e) >= r.amt);
  if (one) return [one];
  const out = [];
  let rem = r.amt;
  for (const e of L) {
    if (rem <= 0) break;
    out.push(e);
    rem -= freeOf(e);
  }
  return rem <= 0 ? out : null;
}
const GENERIC = new Set([
  'remboursement',
  'rembourse',
  'repas',
  'virement',
  'carte',
  'lille',
  'paris',
  'merci',
  'pour',
  'avec',
  'sepa',
  'inst',
]);
// Chaque virement est comparé à un mois d'achats
const normR = recall(E.normSearch),
  toksR = recall(s => [
    ...new Set(E.merchantTokens(s).filter(w => w.length >= 4 && !GENERIC.has(w))),
  ]),
  synsR = recall(s => LSYN.reduce((x, re, i) => (re.test(s) ? x | (1 << i) : x), 0));
function hintOf(r, e) {
  if (memHit(S.linkNo, r, e)) return -1;
  const rl = normR(r.lbl + ' ' + (r.sug || '') + ' ' + (r.note || ''));
  let h = memHit(S.linkMem, r, e) ? 3 : 0;
  const name = disp(e),
    el = normR(name + ' ' + e.lbl + ' ' + (e.sug || ''));
  if (dusOf().some(d => d.tx === e.id && d.v > 0 && !d.done && saysWho(r, d.who))) h = 3;
  if (synsR(rl) & synsR(el)) h = Math.max(h, 2);
  const ed = E.effDate(e),
    eb = e.bd || ed;
  for (const m of rl.matchAll(/\b(\d{1,2})\/(\d{1,2})\b/g)) {
    const dd = p2(+m[1]),
      mm = p2(+m[2]);
    [ed, eb].forEach(x => {
      const d = E.pYMD(x);
      for (const k of [-1, 0, 1]) {
        const y = addD(d, k);
        if (p2(y.getDate()) === dd && p2(y.getMonth() + 1) === mm) h = Math.max(h, k ? 1 : 2);
      }
    });
  }
  if (toksR(name + ' ' + (e.sug || '') + ' ' + ctext(e)).some(w => rl.includes(w)))
    h = Math.max(h, 3);
  HINTCAT.forEach(([re, f]) => {
    if (re.test(rl) && f(e.cat, grp(e.cat))) h = Math.max(h, 1);
  });
  return h;
}
// Ce que tu corriges est retenu : paires (mots du remboursement, commerçant) validées ou
// refusées
const rToks = r => toksR(r.lbl + ' ' + (r.sug || '') + ' ' + (r.note || '')).slice();
function learnLink(r, ids, ok) {
  const rt = rToks(r);
  if (!rt.length || !ids.length) return;
  const A = S[ok ? 'linkMem' : 'linkNo'] || (S[ok ? 'linkMem' : 'linkNo'] = []),
    B = S[ok ? 'linkNo' : 'linkMem'] || [];
  ids.forEach(id => {
    const e = BYID.get(id);
    if (!e) return;
    const ek = mkey(e),
      same = x => x.e === ek && x.r.join() === rt.join();
    [A, B].forEach(L => {
      const i = L.findIndex(same);
      if (i >= 0) L.splice(i, 1);
    });
    A.push({ r: rt, e: ek });
  });
  if (A.length > 300) A.splice(0, A.length - 300);
}
function memHit(L, r, e) {
  if (!L?.length) return false;
  const rt = new Set(rToks(r)),
    ek = mkey(e);
  return L.some(x => x.e === ek && x.r.filter(w => rt.has(w)).length >= Math.min(2, x.r.length));
}
const LSYN = [
  /equit|equestre|\bequ\b|cheva|poney|haras|hippique|\bcso\b|horse/,
  /\bcine|ugc|pathe|gaumont|kinepolis|\bmk2\b|megarama/,
  /\bsport|fitness|basic fit|salle|\bfoot|five\b|urban soccer|padel|bowling|karting|laser game|escape/,
  /concert|billet|ticketmaster|fnac spectacle|see tickets|festival/,
  /\btrain|sncf|ouigo|trainline|\btgv\b|\bter\b/,
  /coiff|barber/,
  /essence|carbu|\bplein\b|station|total ?energies|esso|shell/,
  /cadeau|anniv/,
];
const near = (a, b) => Math.abs(a - b) <= Math.max(100, Math.round(b * 0.05));
function autoLink() {
  const paid = dueLink(),
    used = dueUsed();
  const exps = TX.filter(e => e.amt < 0 && !isTr(e.cat) && !e.demo).sort((a, b) =>
    a.d.localeCompare(b.d),
  );
  let n = paid;
  const free = e => -e.amt - refundShare(e);
  // Triés par date : les achats d'une période se suivent
  const during = (lo, hi) => {
    let a = 0,
      b = exps.length;
    while (a < b) {
      const m = (a + b) >> 1;
      if (exps[m].d < lo) a = m + 1;
      else b = m;
    }
    for (b = a; b < exps.length && exps[b].d < hi;) b++;
    return exps.slice(a, b);
  };
  TX.filter(r => isRefundable(r) && !r.covers?.length && !r.noAuto && !r.demo && !used.has(r.id))
    .sort((a, b) => a.d.localeCompare(b.d))
    .forEach(r => {
      const care = r.cat === 'rev_sante' && healthPick(r);
      if (care) {
        linkRefund(
          r,
          care.map(e => e.id),
          true,
        );
        n++;
        return;
      }
      const lo = dkey(addD(E.pYMD(r.d.slice(0, 10)), -30)),
        hi = dkey(addD(E.pYMD(r.d.slice(0, 10)), 2));
      const W = during(lo, hi)
        .filter(e => free(e) > 0)
        .map(e => ({ e, h: hintOf(r, e), f: free(e), dd: Math.abs(E.dayDiff(r.d, e.d)) }))
        .filter(x => x.h >= 0);
      if (!W.length) return;
      const kw =
        r.cat === 'rev_remb' ||
        /rembours|\brbt\b|repas|\bpart\b|lydia|paypal|wero|pour le|pour la/.test(
          E.normSearch(r.lbl + ' ' + (r.note || '')),
        );
      const single = W.filter(
        x => near(r.amt, x.f) || [2, 3, 4].some(k => Math.abs(r.amt - Math.round(x.f / k)) <= 50),
      );
      let pick = null;
      const strong = single.filter(x => x.h >= 2).sort((a, b) => b.h - a.h || a.dd - b.dd);
      if (
        strong.length &&
        (strong.length === 1 || strong[0].h > strong[1].h || strong[0].dd < strong[1].dd)
      )
        pick = [strong[0].e];
      if (!pick) {
        const hinted = W.filter(x => x.h >= 1)
          .sort((a, b) => b.h - a.h)
          .slice(0, 10);
        outer: for (let i = 0; i < hinted.length; i++)
          for (let j = i + 1; j < hinted.length; j++) {
            if (
              near(r.amt, hinted[i].f + hinted[j].f) &&
              Math.abs(r.amt - hinted[i].f - hinted[j].f) <= 100
            ) {
              pick = [hinted[i].e, hinted[j].e];
              break outer;
            }
            for (let k = j + 1; k < hinted.length; k++)
              if (Math.abs(r.amt - hinted[i].f - hinted[j].f - hinted[k].f) <= 100) {
                pick = [hinted[i].e, hinted[j].e, hinted[k].e];
                break outer;
              }
          }
      }
      if (!pick) {
        const ex = single.filter(x => x.f === r.amt && x.dd <= 3);
        if (kw && ex.length === 1) pick = [ex[0].e];
        if (!pick && single.filter(x => x.h >= 1).length === 1 && kw)
          pick = [single.find(x => x.h >= 1).e];
      }
      if (pick) pick = refundExtend(r, pick, W);
      if (pick) {
        linkRefund(
          r,
          pick.map(e => e.id),
          true,
        );
        n++;
      } else {
        const s = single.filter(x => x.dd <= 14).sort((a, b) => b.h - a.h || a.dd - b.dd)[0];
        if (r.sugBy === 'claude' && r.sugCover?.length) return;
        if (s && kw) {
          r.sugCover = [s.e.id];
          delete r.sugBy;
          delete r.sugWhy;
        } else delete r.sugCover;
      }
    });
  // Liens auto déjà faits : si le remboursement dépasse et qu'un autre achat du même commerçant
  // comble l'écart, on l'ajoute
  TX.filter(
    r => r.covers?.length && r.coverAuto && !r.split && !r.noAuto && !r.demo && r.amt > 0,
  ).forEach(r => {
    const cur = r.covers.map(id => BYID.get(id)).filter(Boolean);
    if (!cur.length) return;
    const lo = dkey(addD(E.pYMD(r.d.slice(0, 10)), -30)),
      hi = dkey(addD(E.pYMD(r.d.slice(0, 10)), 2));
    const W = during(lo, hi)
      .filter(e => !r.covers.includes(e.id) && free(e) > 0)
      .map(e => ({ e, h: hintOf(r, e), f: free(e), dd: Math.abs(E.dayDiff(r.d, e.d)) }))
      .filter(x => x.h >= 0);
    const nx = refundExtend(r, cur, W, true);
    if (nx.length > cur.length) {
      linkRefund(
        r,
        nx.map(e => e.id),
        true,
      );
      n++;
    }
  });
  return n;
}
// Complète un lien : ajoute 1 ou 2 achats du même commerçant (indice fort) si la somme colle
// mieux au montant remboursé
function refundExtend(r, pick, W, linked) {
  const tot = L =>
    L.reduce(
      (a, e) => a + (linked && r.covers?.includes(e.id) ? -e.amt : -e.amt - refundShare(e)),
      0,
    );
  let best = pick.slice(),
    res = Math.abs(r.amt - tot(best));
  if (res <= 5) return best;
  const C = W.filter(x => x.h >= 2 && !best.some(e => e.id === x.e.id) && x.dd <= 10).slice(0, 12);
  for (const x of C) {
    const L = best.concat(x.e),
      v = Math.abs(r.amt - (tot(best) + x.f));
    if (v < res && v <= Math.max(50, Math.round(r.amt * 0.02))) {
      best = L;
      res = v;
    }
  }
  if (res > 5)
    for (let i = 0; i < C.length; i++)
      for (let j = i + 1; j < C.length; j++) {
        if (best.some(e => e.id === C[i].e.id || e.id === C[j].e.id)) continue;
        const v = Math.abs(r.amt - (tot(pick) + C[i].f + C[j].f));
        if (v < res && v <= 50) {
          best = pick.concat(C[i].e, C[j].e);
          res = v;
        }
      }
  return best;
}
function migrateLinks() {
  if (dueMigrate()) migDirty = true;
  TX.forEach(t => {
    if (!t.link) return;
    const o = BYID.get(t.link);
    if (o && t.amt > 0 && o.amt < 0 && !t.covers) linkRefund(t, [o.id], false);
    delete t.link;
    if (o) delete o.link;
  });
}
// Revenus réguliers : argent de poche, salaire, aides
// Une même source de revenu garde la même clé quel que soit le libellé du mois : sans forme
// juridique, civilité, mot de virement ni mois
const IKW =
  /^(s ?a ?s ?u?|s ?a ?r ?l|e ?u ?r ?l|sa|sci|ste|societe|ets|m|mr|mme|mlle|mm|monsieur|madame|ou|et|de|du|des|la|le|les|l|d|salaire|salaires|paie|paye|remuneration|acompte|virement|vir|sepa|inst|recu|ref|motif|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|janv|fev|avr|juil|sept|oct|nov|dec)$/;
const ikey = t => {
  const w = ctext(t)
    .replace(/\bs a s u?\b|\bs a r l\b|\be u r l\b/g, ' ')
    .split(' ')
    .filter(x => x && !IKW.test(x) && !/^\d+$/.test(x));
  if (!w.length) return mkey(t);
  return '+' + (w[0].length >= 4 ? w[0] : w.slice(0, 2).join(' '));
};
// Nom court d'une source : « S.A.S. Les Tilleuls Salaire Décembre » → « Les Tilleuls »
const IART = /^(de|du|des|la|le|les|l|d|et|ou)$/;
function iname(t) {
  const w = pretty(disp(t)).split(/\s+/),
    k = x =>
      E.stripAcc(x)
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
  const r = w.filter(x => k(x) && !(IKW.test(k(x)) && !IART.test(k(x))) && !/^\d+$/.test(k(x)));
  while (r.length > 1 && IART.test(k(r[r.length - 1]))) r.pop();
  while (r.length > 1 && IART.test(k(r[0])) && r.length > 2) r.shift();
  return r.slice(0, 3).join(' ') || disp(t);
}
// Jamais réguliers : cadeau, prime, ventes, intérêts
const IONE = new Set(['rev_cadeau', 'rev_prime', 'rev_ventes', 'rev_interets']);
const regIncomes = () => once('inc', incFind).slice();
function incFind() {
  const by = {},
    hz = dataEnd();
  TX.forEach(t => {
    if (t.demo && !demo) return;
    if (t.amt > 0 && !isTr(t.cat) && t.cat !== 'rev_remb' && !t.covers?.length && !IONE.has(t.cat))
      (by[ikey(t)] ||= []).push(t);
  });
  const out = [];
  for (const k in by) {
    const l = by[k].sort((a, b) => a.d.localeCompare(b.d)),
      last = l[l.length - 1],
      ov = S.subs[k] || S.subs[mkey(last)] || {};
    if (ov.status === 'ignoré' || l.length < 2) continue;
    const iv = [];
    for (let i = 1; i < l.length; i++) iv.push(E.dayDiff(l[i].d, l[i - 1].d));
    const md = iv.slice().sort((a, b) => a - b)[iv.length >> 1],
      am = l.map(t => t.amt).sort((a, b) => a - b),
      amt = am[am.length >> 1],
      ld = E.pYMD(last.d.slice(0, 10));
    const cc = {};
    l.forEach(t => {
      if (t.cat !== 'rev_autre') cc[t.cat] = (cc[t.cat] || 0) + 1;
    });
    const mc = Object.keys(cc).sort((a, b) => cc[b] - cc[a])[0] || last.cat;
    const name =
        ov.name ||
        (CAT[mc] && mc !== 'rev_autre' && grp(mc) === 'revenus' ? CAT[mc].n : disp(last)),
      base = { k, name, src: disp(last), cat: mc, amt, n: l.length, ids: l.map(t => t.id) };
    const f = FREQ.find(x => md >= x[0] && md <= x[1] && x[3] >= 1 / 3);
    if (f) {
      const next = stepD(ld, f[4], domOf(l));
      if (lapsed(next, f[4], hz)) continue;
      // Montant fixe ou qui bouge (heures variables) : sur les 6 derniers, écart > 5 € et > 3 % =
      // variable ; la prévision prend alors le bas de la fourchette (1er quart) pour ne pas compter
      // de l'argent qui ne viendra pas
      const rc = l
          .slice(-6)
          .map(t => t.amt)
          .sort((a, b) => a - b),
        lo = rc[0],
        hi = rc[rc.length - 1],
        md = rc[rc.length >> 1],
        vamt = hi - lo > Math.max(500, md * 0.03),
        exp = vamt ? (rc.length >= 4 ? rc[Math.floor((rc.length - 1) / 4)] : lo) : md;
      out.push({
        ...base,
        amt: md,
        exp,
        lo,
        hi,
        vamt,
        freq: f[2],
        fac: f[3],
        step: f[4],
        mon: Math.round(exp * f[3]),
        next,
        dom: domOf(l),
      });
      continue;
    }
    // Versements sans rythme fixe (parents qui envoient quand il faut) : au moins 3 en 45 jours ou
    // plus, le dernier récent ; moyenne sur 90 jours, pas de date prévue
    const span = E.dayDiff(last.d, l[0].d);
    if (l.length < 3 || span < 45 || !hz || E.dayDiff(hz, last.d) > 45) continue;
    const from = ymd(addD(E.pYMD(hz), -89)),
      rec = l.filter(t => t.d.slice(0, 10) >= from);
    if (rec.length < 2) continue;
    const days = Math.max(30, Math.min(90, E.dayDiff(hz, rec[0].d) + 1)),
      mon = Math.round((rec.reduce((x, t) => x + t.amt, 0) * 30.44) / days);
    out.push({ ...base, freq: 'variable', fac: 0, step: 0, mon, next: null, vary: true });
  }
  const dn = {};
  out.forEach(x => (dn[x.name] = (dn[x.name] || 0) + 1));
  out.forEach(x => {
    if (dn[x.name] > 1 && !(S.subs[x.k] || {}).name) {
      const sf = iname(BYID.get(x.ids[x.ids.length - 1])),
        nk = v =>
          E.stripAcc(String(v))
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '');
      x.name +=
        ' · ' +
        (!sf || nk(x.name).includes(nk(sf)) || nk(sf).includes(nk(x.name))
          ? x.vary
            ? 'variable'
            : x.freq
          : sf);
    }
  });
  return workIncomes(out).sort((a, b) => b.mon - a.mon);
}

const inR = (a, b) =>
  TX.filter(t => {
    const d = t.d;
    return d >= a && d < b;
  });
const iso = d => ymd(d) + 'T' + p2(d.getHours()) + ':' + p2(d.getMinutes());
const dkey = d => ymd(d);
function spendBy(list, key = c => grp(c)) {
  const m = {};
  let tot = 0;
  for (const t of list)
    if (t.amt < 0)
      for (const p of parts(t)) {
        if (isTr(p.c)) continue;
        const k = key(p.c);
        m[k] = (m[k] || 0) - p.v;
        tot -= p.v;
      }
  return { m, tot };
}
const isRefIn = t => t.amt > 0 && (t.cat === 'rev_remb' || !!t.covers?.length);
const incomeOf = t => (t.amt <= 0 || isTr(t.cat) ? 0 : isRefIn(t) ? refundOver(t) : t.amt);
const income = list => list.reduce((s, t) => s + incomeOf(t), 0);
const wages = list => list.reduce((s, t) => s + (isRefIn(t) ? 0 : incomeOf(t)), 0);
const refunds = list => list.reduce((s, t) => s + (isRefIn(t) ? t.amt - incomeOf(t) : 0), 0);
