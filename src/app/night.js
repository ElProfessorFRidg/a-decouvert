// Une sortie : une somme pour ce soir, qui baisse à chaque verre. Finie à six heures du matin.
const NIGHT_END = 6;
const NIGHTC = new Set(
  'bar boite entree_soiree vestiaire fastfood resto vtc cafe kebab chicha billard cine concert sorties alcool_mag orga_soiree gala'.split(
    ' ',
  ),
);
const nightLast = () => (S.nights || []).at(-1);
const nightNow = () => {
  const n = nightLast();
  return n && !n.done && Date.now() < n.end ? n : null;
};
function nightOps(n) {
  const end = n.done || n.end,
    a = isoAt(n.at),
    b = isoAt(end),
    // Une opération se date à la minute : dans celle du début ou de la fin, l'heure de saisie tranche
    inside = t => {
      const d = t.d.slice(0, 16);
      return (
        (d > a || (d === a && (t.created || n.at) >= n.at)) &&
        (d < b || (d === b && (t.created || end) <= end))
      );
    };
  return TX.filter(t => t.amt < 0 && !isTr(t.cat) && !t.noTime && inside(t)).sort((x, y) =>
    y.d.localeCompare(x.d),
  );
}
const costOf = t => parts(t).reduce((x, p) => x - p.v, 0);
const nightSpent = n => nightOps(n).reduce((x, t) => x + costOf(t), 0);
// Les sorties passées, lues dans les relevés : un soir compte s'il y a eu un verre ou une entrée.
function nightPast() {
  const D = new Map(),
    now = nightNow();
  TX.forEach(t => {
    if (t.amt >= 0 || isTr(t.cat) || t.demo || !NIGHTC.has(t.cat)) return;
    const h = t.noTime ? null : +t.d.slice(11, 13),
      out = grp(t.cat) === 'soiree' && t.cat !== 'tabac';
    // Sans heure, seul ce qui ne se paye que le soir est sûr
    if (h == null ? !out : h < 17 && h >= NIGHT_END) return;
    const k =
        h != null && h < NIGHT_END ? ymd(addD(E.pYMD(t.d.slice(0, 10)), -1)) : t.d.slice(0, 10),
      r = D.get(k) || D.set(k, { k, v: 0, out: false }).get(k);
    r.v += costOf(t);
    r.out ||= out;
  });
  const today = mToday();
  return [...D.values()]
    .filter(r => r.out && r.v >= 300 && (!now || r.k !== today))
    .sort((a, b) => (a.k < b.k ? -1 : 1));
}
const nightUsual = () => {
  const L = nightPast()
    .slice(-10)
    .map(r => r.v)
    .sort((a, b) => a - b);
  return L.length ? L[L.length >> 1] : 0;
};
// Ce que tu prends d'habitude, au prix que tu payes : une touche suffit.
function nightAdds(k = 3) {
  const M = {},
    since = dkey(addD(new Date(), -150));
  TX.forEach(t => {
    if (t.amt >= 0 || t.demo || !NIGHTC.has(t.cat) || t.d < since || costOf(t) > 6000) return;
    const n = disp(t);
    const id = n + t.amt,
      r = M[id] || (M[id] = { n, v: costOf(t), c: t.cat, k: 0 });
    r.k++;
  });
  const L = Object.values(M)
    .filter(r => r.v > 0)
    .sort((a, b) => b.k - a.k);
  const seen = new Set(),
    out = [];
  for (const r of L) {
    if (out.length === k || r.k < 2) break;
    if (seen.has(r.n)) continue;
    seen.add(r.n);
    out.push(r);
  }
  for (const r of [
    { n: 'Verre', v: 700, c: 'bar' },
    { n: 'Manger', v: 900, c: 'fastfood' },
    { n: 'Retour', v: 1200, c: 'vtc' },
  ])
    if (out.length < k && !out.some(x => x.c === r.c)) out.push(r);
  return out;
}
function nightStart(amt) {
  const now = new Date(),
    end = new Date(now);
  end.setHours(NIGHT_END, 0, 0, 0);
  if (end - now < 36e5) end.setDate(end.getDate() + 1);
  demoEnd();
  const n = { id: 'n' + Date.now().toString(36), at: Date.now(), end: end.getTime(), amt };
  S.nights = [...(S.nights || []), n].slice(-40);
  save();
  buzz([8, 40, 16]);
  nightSync();
  return n;
}
function nightStop() {
  const n = nightNow();
  if (!n) return;
  n.done = Date.now();
  save();
  nightSync();
}
function nightAdd(i) {
  const r = nightAdds()[i],
    now = Date.now();
  if (!r) return;
  const t = liveOp({ id: 'n' + now.toString(36), at: now }, r.v, r.n, r.c);
  delete t.live;
  TX.push(t);
  reindex();
  _ba = null;
  save();
  render();
  buzz([6, 30, 10]);
  toast(`${r.n}, ${fm(r.v)}`, {
    label: 'Annuler',
    fn: () => {
      TX = TX.filter(x => x !== t);
      reindex();
      _ba = null;
      save();
      render();
    },
  });
}
// Le même soir sur l'écran verrouillé et dans la Dynamic Island. Moins de 4 Ko en tout.
function nightViews(n) {
  const white = '#ffffff',
    soft = '#ffffffb8',
    big = size => wText('{soir}', size, { weight: 'heavy', design: 'rounded', color: white }),
    // Sans les paiements en direct, l'iPhone n'a pas où noter ce qu'on touche
    adds = (liveOn() ? nightAdds() : []).map(r =>
      w$(
        'column',
        {
          add: `+${r.v}|${r.n.replace(/\|/g, ' ').slice(0, 24)}|${r.c}`,
          cents: r.v,
          align: 'center',
          gap: 1,
          pad: [8, 4],
          grow: true,
          fill: ['#ffffff26'],
          radius: 12,
        },
        wText(r.n, 12, { weight: 'medium', color: white }),
        wText('+' + fm(r.v).replace(/,00/, ''), 14, { weight: 'bold', color: white }),
      ),
    ),
    bar = { type: 'bar', count: 'soir', full: n.amt, color: '#7be0ae', size: 7 };
  return {
    lock: w$(
      'column',
      { pad: [14, 16], gap: 10, fill: ['#0b3d2b'] },
      w$(
        'row',
        {},
        w$(
          'column',
          { gap: 0 },
          wText('Ce soir', 13, { weight: 'semibold', color: soft }),
          big(40),
        ),
        { type: 'space' },
        wText(`sur ${f0(n.amt)}`, 14, { weight: 'medium', color: soft }),
      ),
      bar,
      adds.length && w$('row', { gap: 8 }, ...adds),
    ),
    left: w$('column', { gap: 0, pad: [0, 6] }, wText('Ce soir', 12, { color: soft }), big(26)),
    right: w$(
      'column',
      { pad: [0, 6], align: 'right' },
      wText(`sur ${f0(n.amt)}`, 13, { color: soft }),
    ),
    bottom: w$('column', { gap: 8 }, bar, adds.length && w$('row', { gap: 6 }, ...adds)),
    start: { type: 'symbol', text: 'wineglass.fill', size: 13, color: '#7be0ae' },
    end: big(15),
    dot: {
      type: 'ring',
      count: 'soir',
      full: n.amt,
      color: '#7be0ae',
      size: 3,
      width: 20,
      height: 20,
    },
  };
}
let nightSent = '';
async function nightSync() {
  if (!phoneOn || !phoneCan('night')) return;
  const n = nightNow(),
    plan = n
      ? {
          id: n.id,
          until: n.end,
          counters: { soir: n.amt - nightSpent(n) },
          views: nightViews(n),
        }
      : workPlan(demo ? null : workNow()),
    text = JSON.stringify(plan);
  if (text === nightSent) return;
  nightSent = text;
  try {
    await nativeApp.tell('night', plan);
  } catch (e) {
    nightSent = '';
  }
}
// Un soir où tu sors d'habitude : au moins un sur trois ces deux derniers mois.
function nightDay() {
  const now = new Date();
  if (now.getHours() < NIGHT_END) now.setDate(now.getDate() - 1);
  const from = ymd(addD(now, -57));
  return nightPast().filter(r => r.k >= from && E.pYMD(r.k).getDay() === now.getDay()).length >= 3;
}

let nightAmt = 0;
const nightLeave = () => {
  nightAmt = 0;
  nightLevel(null);
};
const nightSay = () => {
  const s = stats(0);
  if (!(s.dispo > 0)) return '';
  const { left, to } = mtRest(s);
  if (left <= 0) return `Ton budget est déjà ${left < 0 ? `dépassé de ${f0(-left)}` : 'fini'}.`;
  return left >= nightAmt
    ? `Il te restera ${f0(left - nightAmt)} ${to}.`
    : `C'est ${f0(nightAmt - left)} de plus que ce qu'il te reste ${to}.`;
};
const nightRows = L =>
  L.map(
    t =>
      `<button class="ntr" data-ntd="${esc(t.id)}"><span class="num">${esc(t.d.slice(11, 16))}</span><span class="sp">${esc(disp(t))}</span><b class="num">${esc(fm(costOf(t)).replace(/,00/, ''))}</b></button>`,
  ).join('');
function nightLevel(r) {
  let x = $('nlv');
  if (r == null || !bill()) return x?.remove();
  if (!x) {
    x = document.createElement('div');
    x.id = 'nlv';
    document.body.prepend(x);
    x.offsetWidth;
  }
  x.style.transform = `scaleY(${Math.max(0, Math.min(1, r)).toFixed(3)})`;
}
function renderNight() {
  const v = $('v-sortie'),
    n = nightNow(),
    last = nightLast(),
    fresh =
      !n && last && !nightAmt && Date.now() - (last.done || last.end) < 18 * 36e5 ? last : null,
    big = (x, cls = '') =>
      `<h1 class="num ntb ${cls}" id="ntB" style="${bigS([0, 190, 176, 138, 104][Math.min(4, Math.round(len0(x)))] || 104)}">${bigN(x)}</h1>`;
  if (!bill()) return nightClassic(v, n, fresh);
  if (n || fresh) {
    const N = n || fresh,
      L = nightOps(N),
      sp = L.reduce((x, t) => x + costOf(t), 0),
      left = N.amt - sp,
      usual = nightUsual();
    toneSet(left < 0 ? 'red' : 'nuit');
    nightLevel(left < 0 ? 0 : left / N.amt);
    v.innerHTML = `${headB(backB('Fermer'), n ? '<button class="nb box" data-nts>Terminer</button>' : '')}
      <p class="cnw">${n ? `Ce soir, sur ${esc(f0(N.amt))}` : `Sortie du ${esc(dSay(dkey(new Date(N.at))))}`}</p>
      ${big(Math.abs(left))}
      <p class="cns">${n ? (left < 0 ? 'de trop.' : L.length ? `${esc(f0(sp))} dépensés.` : 'Rien dépensé encore.') : `${left < 0 ? 'de trop' : 'gardés'}. ${esc(f0(sp))} dépensés${usual ? `, d'habitude ${esc(f0(usual))}` : ''}.`}</p>
      ${
        n
          ? `<div class="nta">${nightAdds()
              .map(
                (r, i) =>
                  `<button data-nta="${i}">${catI(r.c, 26)}<span>${esc(r.n)}</span><b class="num">+${esc(fm(r.v).replace(/,00/, ''))}</b></button>`,
              )
              .join(
                '',
              )}</div><div class="acts"><button class="cta alt" data-act="write">Autre dépense</button></div>`
          : '<div class="acts"><button class="cta" data-ntn>Nouvelle sortie</button></div>'
      }
      ${L.length ? `<div class="ntl">${nightRows(L)}</div>` : ''}`;
    return;
  }
  nightLevel(null);
  toneSet('nuit');
  const P = nightPast().slice(-12),
    usual = nightUsual(),
    top = Math.max(5000, usual * 2, ...P.map(r => r.v)),
    max = Math.ceil(top / 1000) * 1000,
    H = 96;
  nightAmt = nightAmt || mtNight() || Math.max(500, Math.round((usual || 2500) / 500) * 500);
  v.innerHTML = `${headB(backB('Fermer'))}<p class="cnw">Ce soir</p>${big(nightAmt)}<p class="cns" id="ntS"></p>
    ${P.length > 1 ? `<div class="ntp" style="height:${H}px" role="img" aria-label="Tes dernières sorties, ${esc(f0(usual))} d'habitude">${P.map(r => `<i data-v="${r.v}" style="height:${Math.max(3, Math.round((H * r.v) / max))}px"></i>`).join('')}<u id="ntU"></u></div><p class="ntc" id="ntC"></p>` : ''}
    <input class="ntg" id="ntG" type="range" min="5" max="${max / 100}" step="5" value="${nightAmt / 100}" aria-label="Somme pour ce soir, en euros">
    <div class="acts"><button class="cta" data-ntgo>C'est parti</button></div>`;
  nightDraw(v, P, max, H);
}
// La somme se règle au doigt, avec les dernières sorties en face.
function nightDraw(v, P, max, H) {
  const draw = () => {
    $('ntB').innerHTML = bill() ? bigN(nightAmt) : esc(f0(nightAmt));
    $('ntS').textContent = nightSay();
    if (!$('ntU')) return;
    $('ntU').style.bottom = Math.round((H * nightAmt) / max) + 'px';
    const over = P.filter(r => r.v > nightAmt).length;
    v.querySelectorAll('.ntp i').forEach(b => b.classList.toggle('o', +b.dataset.v > nightAmt));
    $('ntC').textContent = over
      ? `Dépassé ${over} fois sur tes ${P.length} dernières sorties`
      : `Ça aurait suffi à tes ${P.length} dernières sorties`;
  };
  $('ntG').oninput = e => {
    nightAmt = +e.target.value * 100;
    buzz(3);
    draw();
  };
  draw();
}
$('v-sortie').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.nta) nightAdd(+b.dataset.nta);
  else if (b.dataset.ntd) openDetail(b.dataset.ntd);
  else if ('ntgo' in b.dataset) {
    nightStart(nightAmt);
    nightAmt = 0;
    render();
  } else if ('nts' in b.dataset) {
    nightStop();
    render();
  } else if ('ntn' in b.dataset) {
    nightAmt = mtNight() || Math.max(500, Math.round((nightUsual() || 2500) / 500) * 500);
    render();
  }
});
