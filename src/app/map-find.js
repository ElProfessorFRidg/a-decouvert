// Une ligne du relevé ne dit que le nom et la ville : Plans retrouve l'adresse. Elle n'est posée seule
// que si le commerce est le seul de ce nom dans cette ville ; sinon c'est la personne qui choisit.
const FIND_STOP = new Set(
    'le la les l du de des d au aux chez bar restaurant resto brasserie cafe et'.split(' '),
  ),
  FIND_AGAIN = 30 * 864e5,
  FIND = { on: false, halt: 0 };
const findOn = () => phoneCan('find') && !!phoneSet.find;
// La ville d'un virement ou d'un prélèvement n'est pas un endroit où l'on a payé
const findBank = t =>
  /^(vir|prlv|virement|prelevement|cheque|chq|retrait|dab)\b/i.test(E.stripAcc(t.lbl || ''));
/** La clé d'un commerce dans une ville, vide si la ligne n'a pas d'adresse à chercher. */
function findKey(t, c) {
  if (isCash(t) || interOf(t) || E.isOnline(t.lbl) || findBank(t)) return '';
  const n = payKey(disp(t));
  return n.length < 3 || n === 'sans libelle' ? '' : `${n}|${c ? mapKey(c.n) : ''}`;
}

const findWords = (s, town) => {
  const out = new Set(payKey(town).split(' '));
  return payKey(s)
    .split(' ')
    .filter(w => w && !FIND_STOP.has(w) && !NOTSHOP.has(w) && !out.has(w));
};
const findName = (s, town) => findWords(s, town).join('') || payKey(s);
/** Là où l'iPhone a vraiment vu payer, par commerce, le dernier endroit d'abord. */
function findKnown() {
  const M = new Map();
  for (const t of TX) {
    const g = t.geo;
    if (!g || g.guess || g.r > 150 || t.amt >= 0 || (t.demo && !demo) || unnamed(t)) continue;
    const name = disp(t),
      k = findName(name, g.city),
      L = M.get(k) || M.set(k, []).get(k),
      s = L.find(s => meters({ lat: s.la, lon: s.lo }, g) <= Math.max(90, s.r, g.r)),
      o = {
        n: name,
        a: g.place || '',
        c: g.city || '',
        la: g.lat,
        lo: g.lon,
        r: g.r || 0,
        at: t.d,
      };
    if (!s) L.push(o);
    else if (o.r < s.r) Object.assign(s, o, { at: s.at > o.at ? s.at : o.at });
    else if (o.at > s.at) s.at = o.at;
  }
  M.forEach(L => L.sort((a, b) => b.at.localeCompare(a.at)));
  return M;
}
function findSeen(name, c, K) {
  return (K.get(findName(name, c?.n)) || []).filter(o => {
    const town = mapTown(o.c);
    return !c || (town ? town.n === c.n : meters({ lat: o.la, lon: o.lo }, c) < 9000);
  });
}
/** Où poser une ligne sans position : le choix de la personne, puis un paiement vu sur place, puis
 * Plans. Vu à deux endroits, rien ne dit lequel. */
function findSpot(t, c, K) {
  const k = findKey(t, c);
  if (!k) return null;
  const r = S.lieux?.[k],
    L = findSeen(disp(t), c, K);
  if (r?.me && r.o) return r.o;
  if (L.length === 1 && !(r?.no && r.at > +new Date(L[0].at))) return L[0];
  return r?.no || L.length ? null : r?.o || null;
}
/** Pour la fiche d'une opération. */
function findGeo(t) {
  if (t.geo || t.amt >= 0) return t.geo;
  const o = findSpot(t, mapTownOf(t), findKnown());
  return o && { lat: o.la, lon: o.lo, r: 0, place: o.a, city: o.c };
}

/** 2 : le même nom ; 1 : il y ressemble ; 0 : rien à voir. */
function findSame(name, shop, town) {
  const A = findWords(name, town),
    B = findWords(shop, town),
    a = A.join(''),
    b = B.join('');
  if (!a || !b) return 0;
  if (a === b) return 2;
  const inside = (X, Y, y) => X.every(w => Y.includes(w) || (w.length >= 5 && y.includes(w)));
  return inside(A, B, b) || inside(B, A, a) ? 1 : 0;
}
// Un bar peut être rangé en restaurant ; un beffroi, lui, n'est pas un bar
const findFam = g => (g === 'soiree' ? 'bouffe' : g);
function findRead(shops, job) {
  const L = [];
  let sure = [];
  for (const s of shops) {
    if (!Number.isFinite(s.lat) || !Number.isFinite(s.lon)) continue;
    const like = findSame(job.name, s.name, job.c?.n || s.city || ''),
      far = meters(s, job.near);
    if (!like || far > (job.c ? 9000 : 25000)) continue;
    const o = {
      n: String(s.name).slice(0, 80),
      a: String(s.street || '').slice(0, 80),
      c: String(s.city || '').slice(0, 60),
      la: s.lat,
      lo: s.lon,
    };
    if (L.some(x => meters({ lat: x.la, lon: x.lo }, s) < 60 && payKey(x.n) === payKey(o.n)))
      continue;
    L.push(o);
    if (like < 2) continue;
    const cat = PLACE_CAT[String(s.kind || '').replace('MKPOICategory', '')]?.[0],
      other = /Museum|Landmark|Castle|Park$|School|University|Library|Hotel/.test(s.kind || ''),
      fits = job.g === 'a_classer' || (cat ? findFam(grp(cat)) === findFam(job.g) : !other),
      here = job.c && mapKey(mapTown(o.c)?.n || o.c) === mapKey(job.c.n);
    sure.push({ o, ok: fits && here });
  }
  const r = { at: Date.now(), L: L.slice(0, 6) };
  if (sure.length === 1 && sure[0].ok) r.o = sure[0].o;
  return r;
}

/** Les commerces encore à chercher, du plus cher au moins cher. */
function findJobs() {
  const J = new Map(),
    K = findKnown(),
    towns = {};
  for (const t of mapOps('')) {
    if (t.geo && !(t.geo.r > 2000)) continue;
    const c = mapTownOf(t),
      k = findKey(t, c);
    if (c) towns[c.n] = (towns[c.n] || 0) + 1;
    if (!k) continue;
    const j = J.get(k) || J.set(k, { k, c, name: disp(t), g: grp(t.cat), v: 0, n: 0 }).get(k);
    j.seen ||= findSeen(j.name, c, K);
    j.v += costOf(t);
    j.n++;
  }
  const home = mapTown(Object.entries(towns).sort((a, b) => b[1] - a[1])[0]?.[0]);
  return [...J.values()]
    .map(j => ({ ...j, near: j.c || home }))
    .filter(j => j.near || j.seen.length)
    .sort((a, b) => b.v - a.v);
}
const findAsk = () =>
  findJobs().filter(j => {
    const r = S.lieux?.[j.k];
    if (r?.no || (r?.o && (r.me || !j.seen.length))) return false;
    return j.seen.length ? j.seen.length > 1 : findOn() && r?.L.length;
  });
/** Les adresses à proposer : celles vues par l'iPhone, puis celles de Plans. */
const findList = j =>
  [...j.seen, ...(S.lieux?.[j.k]?.L || [])]
    .filter((o, i, L) => {
      const far = x => meters({ lat: x.la, lon: x.lo }, { lat: o.la, lon: o.lo }) > 90;
      return L.slice(0, i).every(far);
    })
    .slice(0, 8)
    .map(({ n, a, c, la, lo }) => ({ n, a, c, la, lo }));
/** Un commerce à la fois : Plans coupe au-delà d'une cinquantaine de demandes par minute. */
async function findRun() {
  if (FIND.on || demo || !findOn() || Date.now() < FIND.halt) return;
  FIND.on = true;
  try {
    const J = findJobs().filter(j => {
      const r = S.lieux?.[j.k];
      // Déjà vu par l'iPhone : Apple n'a pas à le savoir
      if (j.seen.length || !j.near) return false;
      return !r || (!r.L.length && !r.no && Date.now() - r.at > FIND_AGAIN);
    });
    for (const j of J) {
      if (view !== 'carte' || !findOn()) break;
      const a = await nativeApp.tell('find', {
        name: j.name.slice(0, 60),
        lat: j.near.lat,
        lon: j.near.lon,
        meters: j.c ? 12000 : 30000,
      });
      if (!Array.isArray(a?.shops)) throw new Error('Plans');
      if (!findOn()) break;
      (S.lieux ||= {})[j.k] = findRead(a.shops, j);
      save();
      findShow();
      await new Promise(r => setTimeout(r, window.findPause ?? 1300));
    }
  } catch {
    // Sans réseau, ou trop de demandes : on reprendra plus tard
    FIND.halt = Date.now() + 60000;
  }
  FIND.on = false;
}
/** La carte ne bouge pas sous le doigt parce qu'une adresse vient d'arriver. */
function findShow() {
  if (view !== 'carte') return;
  MAP.hold = MAP.moved || !!MAP.key;
  renderCarte();
}

const findBtn = () => {
  if (demo) return '';
  const n = findAsk().length;
  if (!n && phoneCan('find') && !phoneSet.find)
    return `<button class="ftodo mapa" data-find="on"><span class="fic">${svgI('i-pin')}</span><span class="sp"><b>Trouver les adresses</b><small>Plans, d'Apple, reçoit le nom des commerces et la ville</small></span>${svgI('i-r')}</button>`;
  return n
    ? `<button class="ftodo mapa" data-find="ask"><span class="fic">${svgI('i-pin')}</span><span class="sp"><b>${n} adresse${n > 1 ? 's' : ''} à choisir</b></span>${svgI('i-r')}</button>`
    : '';
};
const findOff = () =>
  findOn()
    ? '<button class="ghost wide" data-find="off">Ne plus chercher les adresses</button>'
    : '';
function findSheet(key) {
  const j = key ? findJobs().find(j => j.k === key) : findAsk()[0],
    L = j ? findList(j) : [];
  if (!L.length) return closeSheet();
  openSheet(
    `<div class="sh-h"><h2 class="sp">${esc(j.name)}</h2><button class="ib ghost" aria-label="Fermer" data-x>${svgI('i-x')}</button></div><p class="mut">${esc([j.c?.n, `${j.n} fois`, f0(j.v)].filter(Boolean).join(', '))}</p>
    <div class="findl">${L.map((o, i) => `<button class="row plr" data-i="${i}">${svgI('i-pin', 20)}<span class="sp"><b>${esc(o.n)}</b><small>${esc([o.a, o.c].filter(Boolean).join(', '))}</small></span></button>`).join('')}</div>
    <button class="soft wide" data-i="-1">Aucune</button>`,
    'Choisir une adresse',
  );
  sh.querySelector('[data-x]').onclick = () => closeSheet();
  sh.querySelectorAll('[data-i]').forEach(
    b =>
      (b.onclick = () => {
        const o = L[+b.dataset.i];
        (S.lieux ||= {})[j.k] = {
          at: Date.now(),
          L: S.lieux[j.k]?.L || [],
          ...(o ? { o, me: 1 } : { no: 1 }),
        };
        MAP.key = '';
        save();
        buzz(8);
        findShow();
        if (!key && findAsk().length) return findSheet();
        closeSheet();
        const p = o && MAP.P.find(p => p.find === j.k);
        if (p) mapPick(p.key);
      }),
  );
}
function findTap(what) {
  if (what === 'ask') return findSheet();
  phoneSet.find = what === 'on';
  phoneKeep();
  if (what === 'off') delete S.lieux;
  save();
  MAP.moved = false;
  FIND.halt = 0;
  renderCarte();
}
