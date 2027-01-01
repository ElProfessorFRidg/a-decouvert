// Tes stats : le jour, l'heure, l'endroit et la journée où l'argent part vraiment, hors factures.
const STATS_DAYS = 90,
  STATS_G = new Set(['bouffe', 'soiree', 'transport', 'shopping', 'loisirs', 'sport', 'divers']);
function statsData() {
  const now = new Date(),
    td = dkey(now),
    from = dkey(addD(now, 1 - STATS_DAYS)),
    day = t => E.effDate(t),
    L = TX.filter(
      t =>
        t.amt < 0 &&
        (demo || !t.demo) &&
        !isTr(t.cat) &&
        STATS_G.has(grp(t.cat)) &&
        day(t) >= from &&
        day(t) <= td,
    );
  if (L.length < 15) return null;
  const sum = L => L.reduce((a, t) => a - t.amt, 0),
    first = L.reduce((a, t) => (day(t) < a ? day(t) : a), td),
    last = L.reduce((a, t) => (day(t) > a ? day(t) : a), first),
    N = E.dayDiff(last, first) + 1,
    tot = sum(L),
    most = (o, f) => Object.entries(o).sort((a, b) => f(b[1]) - f(a[1]))[0],
    by = f => {
      const o = {};
      L.forEach(t => {
        const k = f(t);
        if (k !== '') (o[k] ||= []).push(t);
      });
      return o;
    },
    days = by(day),
    // Lundi d'abord. Divisé par le nombre de lundis : un mois en compte parfois cinq
    week = Array.from({ length: 7 }, () => ({ v: 0, n: 0 }));
  let run = 0,
    best = 0,
    empty = 0;
  for (let i = 0; i < N; i++) {
    const d = dkey(addD(E.pYMD(first), i)),
      w = week[(E.pYMD(d).getDay() + 6) % 7];
    w.n++;
    w.v += sum(days[d] || []);
    if (days[d]) best = Math.max(best, ++run);
    else {
      run = 0;
      empty++;
    }
  }
  const timed = L.filter(t => !t.noTime),
    names = by(t => recatName(t)),
    hours = by(t => (t.noTime ? '' : +t.d.slice(11, 13))),
    night = timed.filter(t => +t.d.slice(11, 13) < 5),
    big = L.slice().sort((a, b) => a.amt - b.amt)[0];
  return {
    L,
    N,
    n: L.length,
    tot,
    week: week.map(w => (w.n ? w.v / w.n : 0)),
    we: tot ? (week[5].v + week[6].v) / tot : 0,
    hour: timed.length >= 10 ? most(hours, l => l.length) : null,
    fid: most(names, l => l.length),
    rich: most(names, sum),
    rec: most(days, sum),
    big,
    night,
    empty,
    best,
    sum,
    first,
    last,
  };
}
const STATS_WD = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
function statsCard() {
  const s = statsData();
  if (!s) return '';
  const top = Math.max(...s.week),
    i = s.week.indexOf(top),
    low = s.week.indexOf(Math.min(...s.week)),
    row = (k, l, x, v) =>
      `<${k ? `button data-st="${esc(k)}"` : 'div'} class="strow"><span class="sp"><small>${l}</small><b>${esc(x)}</b></span>${v ? `<b class="tn">${esc(v)}</b>` : ''}</${k ? 'button' : 'div'}>`,
    rev = lifeRev(),
    pay = rev && !demo && lastPay(rev),
    half = pay && halfOf(pay),
    H = s.hour,
    many = n => `${n} fois`;
  return `<div class="card stats"><h2>Tes stats</h2><p class="sm mut">${s.N >= 85 ? '3 mois' : `${s.N} jours`}, hors factures</p>
   <p class="stop"><b>Le ${STATS_WD[i]}</b>, ton jour le plus cher : ${esc(f0(top))} en moyenne</p>
   <div class="stw" role="img" aria-label="${esc(s.week.map((v, k) => `${STATS_WD[k]} ${f0(v)}`).join(', '))}">${s.week
     .map(
       (v, k) =>
         `<span class="${k === i ? 'on' : ''}"><b class="tn">${esc(f0(v).replace(/\s*€/, ''))}</b><i style="height:${Math.max(3, Math.round((84 * v) / (top || 1)))}px"></i><small>${cap(STATS_WD[k].slice(0, 3))}</small></span>`,
     )
     .join('')}</div>
   ${row('', 'Ton jour le plus calme', cap(STATS_WD[low]), f0(s.week[low]))}
   ${H ? row('', 'Ton heure', `${H[0]} h à ${(+H[0] + 1) % 24} h`, `${H[1].length} paiements`) : ''}
   ${s.fid && s.fid[1].length >= 3 ? row('m:' + s.fid[0], 'Où tu vas le plus', s.fid[0], many(s.fid[1].length)) : ''}
   ${s.rich ? row('m:' + s.rich[0], 'Où tu laisses le plus', s.rich[0], f0(s.sum(s.rich[1]))) : ''}
   ${row('d:' + s.rec[0], 'Ta pire journée', cap(dLong(s.rec[0])), f0(s.sum(s.rec[1])))}
   ${row('t:' + s.big.id, 'Ton plus gros achat', disp(s.big), f0(-s.big.amt))}
   ${row('', 'Paiement moyen', fm(Math.round(s.tot / s.n)), `${(s.n / s.N).toFixed(1).replace('.', ',')} par jour`)}
   ${row('', 'Le week-end', `${Math.round(100 * s.we)} % de tes dépenses`)}
   ${s.night.length ? row('', 'Entre minuit et 5 h', f0(s.sum(s.night)), `${s.night.length} paiement${s.night.length > 1 ? 's' : ''}`) : ''}
   ${row('', 'Jours sans rien dépenser', `${s.empty} sur ${s.N}`)}
   ${s.best >= 3 ? row('', "Jours de dépense d'affilée", String(s.best)) : ''}
   ${half ? row('', 'La moitié de ta dernière paie', `partie en ${half} jour${half > 1 ? 's' : ''}`) : ''}</div>`;
}
function statsOpen(k) {
  const v = k.slice(2);
  if (k[0] === 't') return openDetail(v);
  if (k[0] === 'd') return showList({ period: 'custom', from: v, to: v });
  showList({ q: v, period: '90' });
}
