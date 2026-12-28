// Qui doit quoi à qui. v > 0 : on te doit, v < 0 : tu dois. Une dépense se partage à plusieurs, un
// virement reconnu solde les comptes, le doute devient une question.
const dusOf = () => S.dus || [];
const whoK = n => E.normSearch(n || '').trim();
const dueTx = d => (d.tx && BYID.get(d.tx)) || null;
const dueId = () => 'o' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const dueNew = (who, v, o = {}) => ({
  id: dueId(),
  who: cap(who.trim().slice(0, 30)),
  v,
  at: mToday(),
  ...o,
});
// Les mots d'un virement qui disent de qui il vient.
const palKey = t =>
  ctext(t)
    .split(' ')
    .filter(x => x.length > 1 && !IKW.test(x) && !GENERIC.has(x) && !/^\d+$/.test(x))
    .slice(0, 3)
    .join(' ');
/** Ce virement parle-t-il de cette personne ? Son nom entier, ou un nom de compte déjà confirmé. */
function saysWho(t, who) {
  const k = whoK(who),
    W = k.split(' ').filter(x => x.length > 1),
    L = ' ' + E.normSearch(t.lbl + ' ' + (t.note || '')) + ' ';
  if (!W.length) return false;
  if (W.every(w => L.includes(` ${w} `))) return true;
  const al = S.pals?.[k];
  return Array.isArray(al) && al.includes(palKey(t));
}
/** Part d'une dette déjà rendue. Plusieurs personnes sur une dépense : chacun son virement. */
function dueGot(d) {
  const v = Math.abs(d.v);
  if (d.done) return v;
  let got = Object.entries(d.by || {}).reduce((x, [id, c]) => x + (BYID.has(id) ? c : 0), 0);
  const t = d.v > 0 && dueTx(d);
  if (t?.refundedBy?.length) {
    const L = dusOf().filter(x => x.tx === d.tx && x.v > 0),
      left = new Map(L.map(x => [x, x.done ? 0 : x.v]));
    t.refundedBy.forEach(id => {
      const r = BYID.get(id);
      // Un avoir du magasin revient sur la carte : ce n'est pas l'ami qui a payé
      if (!r || E.payKind(r.lbl) === 'card') return;
      let c = allocOf(r).get(t.id) || 0;
      while (c > 0) {
        const W = L.filter(x => left.get(x) > 0),
          x = W.find(y => saysWho(r, y.who)) || W.find(y => left.get(y) === c) || W[0];
        if (!x) return;
        const n = Math.min(c, left.get(x));
        left.set(x, left.get(x) - n);
        c -= n;
        if (x === d) got += n;
      }
    });
  }
  return Math.min(v, got);
}
const dueLeft = d => Math.abs(d.v) - dueGot(d);
/** Les comptes ouverts, une ligne par personne, les plus gros d'abord. */
function dueBook() {
  const by = new Map();
  dusOf().forEach(d => {
    const n = dueLeft(d);
    if (!n) return;
    const k = whoK(d.who),
      p = by.get(k) || by.set(k, { k, who: d.who, L: [], net: 0 }).get(k);
    p.L.push({ d, left: n });
    p.net += d.v > 0 ? n : -n;
  });
  return [...by.values()].sort((a, b) => Math.abs(b.net) - Math.abs(a.net));
}
const dueName = d => d.why || (dueTx(d) ? disp(dueTx(d)) : '');
const dueSaid = d => (d.why ? d.why[0].toLowerCase() + d.why.slice(1) : dueName(d));
// Ce qu'on te doit, dépense par dépense : l'accueil, les widgets et l'habillage Classique lisent ceci.
const owedList = () =>
  dusOf()
    .filter(d => d.v > 0)
    .map(d => {
      const left = dueLeft(d);
      return { d, t: dueTx(d), who: d.who, amt: d.v, left, at: d.at, done: !left };
    });
/** Les dettes d'une version d'avant étaient écrites sur la dépense. */
function dueMigrate() {
  let n = 0;
  TX.forEach(t => {
    if (!t.owed) return;
    if (!dusOf().some(d => d.id === 'o' + t.id))
      S.dus = [
        ...dusOf(),
        {
          id: 'o' + t.id,
          who: t.owed.who,
          v: t.owed.amt,
          at: t.owed.at || t.d.slice(0, 10),
          tx: t.id,
          ...(t.owed.done && { done: mToday() }),
        },
      ];
    delete t.owed;
    n++;
  });
  return n;
}
// Les dettes qui font pile cette somme, les plus vieilles d'abord.
function dueSum(L, v) {
  const N = L.slice(0, 12);
  let best = null;
  for (let m = 1; m < 1 << N.length; m++) {
    let s = 0,
      n = 0;
    N.forEach((x, i) => {
      if (m & (1 << i)) {
        s += x.left;
        n++;
      }
    });
    if (s === v && (!best || n > best.n)) best = { m, n };
  }
  return best && N.filter((_, i) => best.m & (1 << i));
}
/** Ce qu'un virement de cette personne solde : une partie de ses dettes, ou les comptes nets. */
function dueFor(t, p) {
  const day = ymd(addD(E.pYMD(t.d.slice(0, 10)), 1)),
    L = p.L.filter(x => x.d.at <= day).sort((a, b) => a.d.at.localeCompare(b.d.at)),
    mine = L.filter(x => x.d.v > 0 === t.amt > 0),
    back = L.filter(x => x.d.v > 0 !== t.amt > 0),
    v = Math.abs(t.amt),
    sum = l => l.reduce((x, y) => x + y.left, 0);
  if (!mine.length) return null;
  if (back.length && sum(mine) - sum(back) === v) return L;
  return dueSum(mine, v) || (Math.abs(sum(mine) - v) <= 50 && !back.length ? mine : null);
}
function duePay(t, L) {
  const tx = L.filter(x => x.d.v > 0 && dueTx(x.d));
  if (t.amt > 0 && tx.length) {
    linkRefund(t, [...new Set(tx.map(x => x.d.tx))], true);
    t.split = {};
    tx.forEach(x => (t.split[x.d.tx] = (t.split[x.d.tx] || 0) + x.left));
  }
  L.forEach(x => {
    if (t.amt < 0 || !tx.includes(x)) x.d.by = { ...x.d.by, [t.id]: x.left };
  });
  if (t.amt > 0 && !tx.length && !t.userCat) {
    t.cat = 'rev_remb';
    t.csrc = 'association';
    t.conf = 0.9;
    t.sugCat = null;
  }
}
const dueUsed = () => new Set(dusOf().flatMap(d => Object.keys(d.by || {})));
const dueCan = (t, used) =>
  !t.demo === !demo &&
  !t.noDue &&
  !used.has(t.id) &&
  (t.amt > 0 ? isRefundable(t) && !t.covers?.length && !t.noAuto : payKind0(t));
// À la main, seul « Virement à quelqu'un » dit que l'argent est allé à une personne
const payKind0 = t =>
  t.src === 'import' ? E.payKind(t.lbl) !== 'card' : t.cat === 'vir_pote' && !lentTx(t);
const lentTx = t => dusOf().some(d => d.tx === t.id);
/** Solde ce qui ne fait aucun doute : le bon nom et la bonne somme. */
function dueLink() {
  let n = 0;
  const from = dusOf().reduce((x, d) => (d.at < x ? d.at : x), '9');
  if (from === '9') return 0;
  const lo = ymd(addD(E.pYMD(from), -1)),
    T = TX.filter(t => t.d >= lo).sort((a, b) => a.d.localeCompare(b.d));
  T.forEach(t => {
    if (!dueCan(t, dueUsed())) return;
    for (const p of dueBook()) {
      const L = saysWho(t, p.who) && dueFor(t, p);
      if (!L) continue;
      duePay(t, L);
      n++;
      return;
    }
  });
  return n;
}
/** À confirmer : la somme est juste mais pas le nom, ou le nom est juste mais pas la somme. */
function dueAsk() {
  const B = dueBook(),
    used = dueUsed(),
    from = ymd(addD(E.pYMD(mToday()), -45)),
    fixed = new Set(regIncomes().flatMap(s => s.ids)),
    out = [];
  if (!B.length) return out;
  TX.filter(t => t.d >= from && dueCan(t, used) && !fixed.has(t.id) && E.payKind(t.lbl) !== 'card')
    .sort((a, b) => b.d.localeCompare(a.d))
    .forEach(t => {
      const said = B.find(p => saysWho(t, p.who) && p.L.some(x => x.d.v > 0 === t.amt > 0)),
        P = said ? [said] : B.filter(p => dueFor(t, p));
      if (P.length !== 1 || out.some(x => x.p === P[0])) return;
      if (said && t.d.slice(0, 10) < said.L.reduce((x, y) => (y.d.at < x ? y.d.at : x), '9'))
        return;
      out.push({ t, p: P[0], said: !!said });
    });
  return out.slice(0, 3);
}
function dueYes(t, p) {
  let L = dueFor(t, p);
  if (!saysWho(t, p.who) && palKey(t)) {
    S.pals = S.pals || {};
    S.pals[p.k] = [...new Set([...(S.pals[p.k] || []), palKey(t)])].slice(-6);
  }
  if (!L) {
    // Une partie seulement : les plus vieilles dettes d'abord
    let v = Math.abs(t.amt);
    L = p.L.filter(x => x.d.v > 0 === t.amt > 0)
      .sort((a, b) => a.d.at.localeCompare(b.d.at))
      .flatMap(x => {
        const n = Math.min(v, x.left);
        v -= n;
        return n ? [{ d: x.d, left: n }] : [];
      });
  }
  duePay(t, L);
}
/** Rouvre une dette. Le virement qui la soldait est écarté, sinon il la solderait à nouveau. */
function dueReopen(d) {
  delete d.done;
  Object.keys(d.by || {}).forEach(id => {
    const r = BYID.get(id);
    if (r) r.noDue = true;
  });
  delete d.by;
  const t = dueTx(d);
  if (t && !dueLeft(d))
    (t.refundedBy || []).slice().forEach(id => {
      const r = BYID.get(id);
      if (r && allocOf(r).get(t.id)) unlinkRefund(r);
    });
}
/** « J'ai prêté 20 à Tom » bouge l'argent et ouvre la dette. */
const dueSaidIn = (t, r) =>
  r.due
    ? dueAdd(r.due.who, r.due.v, {
        at: t.d.slice(0, 10),
        why: r.due.v > 0 ? 'Prêté' : 'Emprunté',
        ...(r.due.v > 0 && { tx: t.id }),
      })
    : null;
/** Le message à envoyer. Chaque relance change de phrase, pour ne pas sentir le copier-coller. */
function dueText(p, ton, n = 0) {
  const L = p.L.filter(x => x.d.v > 0),
    v = fm(p.net).replace(/,00/, ''),
    names = L.map(x => dueSaid(x.d)).filter(Boolean),
    why = names.length
      ? ` (${names.length > 3 ? names.slice(0, 2).join(', ') + ' et le reste' : names.join(', ')})`
      : '',
    days = Math.max(
      0,
      E.dayDiff(
        mToday(),
        L.reduce((x, y) => (y.d.at < x ? y.d.at : x), mToday()),
      ),
    ),
    since = days > 13 ? `Ça fait ${days} jours. ` : '',
    T = {
      gentil: [
        `Coucou ${p.who} ! Tu me dois encore ${v}${why}. Quand t'as deux minutes, tu m'envoies ça ? Merci !`,
        `Hello ${p.who}, petit rappel : ${v}${why}. Pas de stress, mais j'y pense. Merci !`,
      ],
      cash: [
        `${p.who}, tu me dois ${v}${why}. ${since}Tu m'envoies ça aujourd'hui ?`,
        `Yo ${p.who}. ${v}${why}. ${since}Un virement et on n'en parle plus.`,
      ],
      cru: [
        `${p.who}. ${v}${why}. ${since}J'ai pas ouvert une banque, bordel. Envoie.`,
        `Bon ${p.who}, ${v}${why}. ${since}Tes stories je les vois, mon virement je l'attends toujours. Raque.`,
        `${p.who}, je te facture bientôt des intérêts. ${v}${why}. ${since}Sors la carte, espèce de rat.`,
      ],
    }[ton];
  return T[n % T.length];
}
/** Ce qui mérite d'être dit dès l'accueil : une paie courte, en retard, ou un virement à confirmer. */
function inNews() {
  const tr = trialSoon();
  if (tr)
    return {
      a: 'data-goto="abonnements"',
      icon: svgI('i-cal', 20),
      text: `Essai ${tr.name} : fin ${dNear(ymd(tr.next))}`,
      v: m0(tr.amt),
    };
  for (const j of jobsOf())
    for (const n of [0, -1, -2]) {
      const p = payOf(j, ymOf(n)),
        g = payGap(p);
      if (j.ask === p.ym || E.dayDiff(mToday(), p.at) > 25) continue;
      if (g < 0)
        return {
          a: `data-pay="${esc(j.id)}|${p.ym}"`,
          icon: grpI('travail', 20),
          text: 'Il manque sur ta paie',
          v: m0(-g),
        };
      if (payLate(p))
        return {
          a: `data-pay="${esc(j.id)}|${p.ym}"`,
          icon: grpI('travail', 20),
          text: 'Ta paie est en retard',
          v: m0(p.v),
        };
    }
  const a = dueAsk()[0];
  return (
    a && {
      a: 'data-page="dettes"',
      icon: svgI('i-user', 20),
      text: a.said ? `${a.p.who} a envoyé` : `Un virement de ${a.p.who} ?`,
      v: fms(a.t.amt),
    }
  );
}
const NOTWHO = /^(?:on|il|elle|qui|quelqu'un|tu|je|ca|cela|personne)$/;
/** « Paul me doit 12 resto », « je dois 8 à Léa pour le ciné », « partage 30 avec Tom et Léa ». */
function readDue(raw) {
  const N = '(\\d+(?:[.,]\\d{1,2})?)\\s*(?:€|euros?|balles)?',
    // « Léa Petit » mais pas « Léa pour » : un nom de famille n'est jamais un petit mot
    W =
      "([\\p{L}][\\p{L}'-]*(?: (?!pour\\b|du\\b|des?\\b)[\\p{L}][\\p{L}'-]*(?= (?:me|pour|du|des?) |$))?)",
    end = "(?:\\s+(?:pour|du|de la|de l|des|de)?\\s*(?:le |la |les |l['’])?(.+))?$",
    c = x => Math.round(parseFloat(x.replace(',', '.')) * 100),
    say = x => (x || '').trim().slice(0, 40),
    s = raw.trim();
  let m = s.match(new RegExp(`^${W} me doi(?:t|vent) ${N}${end}`, 'iu'));
  if (m && !NOTWHO.test(plain(m[1]))) return { who: cap(m[1]), v: c(m[2]), why: say(m[3]) };
  m = s.match(new RegExp(`^je dois ${N} (?:(?:à|a) )?${W}${end}`, 'iu'));
  if (!m) return null;
  // « à Tom kebab » : sans majuscule, le deuxième mot dit pour quoi
  const [who, name] = m[2].split(' '),
    low = name && name[0] === name[0].toLowerCase();
  return { who: cap(low ? who : m[2]), v: -c(m[1]), why: say(low && !m[3] ? name : m[3]) };
}
function readSplit(raw) {
  const m = raw.trim().match(/^partage[rz]?\b(.*?)\savec\s+(.+)$/iu);
  if (!m) return null;
  const who = m[2]
      .split(/\s*,\s*|\s+et\s+/i)
      .map(x => cap(x.trim()))
      .filter(x => /^[\p{L}][\p{L}' -]{0,29}$/u.test(x)),
    n = m[1].match(/(\d+(?:[.,]\d{1,2})?)\s*(?:€|euros?|balles)?/i),
    v = n ? Math.round(parseFloat(n[1].replace(',', '.')) * 100) : 0,
    word = plain(n ? m[1].replace(n[0], ' ') : m[1]).replace(/^(?:le|la|les|l'|mon|ma)\b\s*/, '');
  if (!who.length) return null;
  const t = dueOn(word, v, 14) || (!word && !v && dueOn('', 0, 14, true));
  return { id: t?.id, v, who: [...new Set(who)].slice(0, 9) };
}
/** La dépense dont on parle : le mot dit, sinon la dernière assez récente pour que ce soit elle. */
function dueOn(word, v, days, last) {
  const lo = ymd(addD(E.pYMD(mToday()), -days)),
    W = plain(word)
      .split(' ')
      .filter(x => x.length > 2),
    L = TX.filter(t => t.amt < 0 && !isTr(t.cat) && t.d >= lo && !t.demo === !demo).sort((a, b) =>
      b.d.localeCompare(a.d),
    );
  return L.find(
    t =>
      (W.length || v || last) &&
      W.every(w =>
        `${hay(t)} ${plain(CAT[t.cat]?.n || '')} ${t.cat} ${CKW[t.cat] || ''}`.includes(w),
      ) &&
      (!v || -t.amt === v),
  );
}
