// Le lieu d'un paiement en direct. Swift donne la position et les commerces autour ; choisir le bon,
// en tirer un nom et une catégorie se fait ici. Ni l'adresse ni la position ne partent vers Claude ;
// les noms des commerces autour, si, quand celui du terminal ne dit rien.
const PLACE_CAT = {
  Bakery: ['boulangerie', 0.88],
  Cafe: ['cafe', 0.86],
  FoodMarket: ['courses', 0.88],
  // Plans ne distingue pas un kebab d'un restaurant : proposé, à confirmer
  Restaurant: ['resto', 0.65],
  Nightlife: ['bar', 0.7],
  Brewery: ['bar', 0.86],
  Winery: ['alcool_mag', 0.7],
  Pharmacy: ['sante', 0.9],
  Hospital: ['sante', 0.86],
  Beauty: ['coiffeur', 0.65],
  GasStation: ['carburant', 0.88],
  EVCharger: ['carburant', 0.7],
  Parking: ['parking', 0.9],
  PublicTransport: ['tc', 0.7],
  Airport: ['voyage', 0.6],
  CarRental: ['location', 0.88],
  AutomotiveRepair: ['auto', 0.88],
  Hotel: ['hotel', 0.86],
  MovieTheater: ['cine', 0.9],
  Theater: ['concert', 0.86],
  MusicVenue: ['concert', 0.86],
  Museum: ['sorties', 0.88],
  Zoo: ['sorties', 0.88],
  Aquarium: ['sorties', 0.88],
  AmusementPark: ['sorties', 0.88],
  Bowling: ['activites', 0.88],
  FitnessCenter: ['sport_abo', 0.8],
};
const NONAME = 'Paiement Apple Pay';
const placeCan = () => phoneCan('place');
function placeGuess(t) {
  let [cat, conf] = (t.geo && Object.hasOwn(PLACE_CAT, t.geo.k) && PLACE_CAT[t.geo.k]) || [];
  const h = t.noTime ? 12 : +String(t.d).slice(11, 13);
  // Plans range beaucoup de bars en cafés : à 22 h, personne n'y prend un allongé
  if (cat === 'cafe' && (h >= 19 || h < 6)) [cat, conf] = ['bar', conf];
  return cat && CAT[cat] ? { cat, src: 'lieu', conf, why: "d'après Plans" } : null;
}
function meters(a, b) {
  const k = Math.PI / 180,
    x = (b.lon - a.lon) * k * Math.cos(((a.lat + b.lat) / 2) * k),
    y = (b.lat - a.lat) * k;
  return Math.hypot(x, y) * 6371000;
}
const unnamed = t => t.lbl === NONAME && !merName(t);
// Deux passages au même endroit, toujours chez le même : c'est encore lui. Dans une galerie, non.
function placeKnown(t) {
  if (t.geo.r > 50) return '';
  const L = TX.filter(
      o =>
        o !== t &&
        o.id !== t.id &&
        o.geo &&
        o.geo.r <= 50 &&
        !unnamed(o) &&
        meters(o.geo, t.geo) <= 35,
    ).map(disp),
    one = new Set(L.map(plain));
  return L.length > 1 && one.size === 1 ? L[0] : '';
}
const NOTSHOP = new Set(
  'sarl sasu societe etablissement etablissements magasin boutique restaurant paris france centre ville card carte paiement apple'.split(
    ' ',
  ),
);
/** « OPERACORN 75 » et « Opéra Corner » : le terminal coupe, colle ou réduit le nom à ses initiales. */
function placeLike(shops, lbl, city) {
  const words = s => payKey(s).split(' ').filter(Boolean),
    town = new Set(words(city)),
    said = words(lbl).filter(w => !NOTSHOP.has(w) && !town.has(w) && !/^\d+$/.test(w)),
    glued = said.join(''),
    L = shops.filter(s => {
      const W = words(s.name),
        all = W.join('');
      return (
        said.some(w => w.length >= 5 && all.includes(w)) ||
        (all.length >= 5 && glued.includes(all)) ||
        said.some(w => w.length >= 3 && w === W.map(x => x[0]).join(''))
      );
    });
  return L.length === 1 ? L[0] : null;
}
// Le même nom obscur, au même endroit, que la personne a déjà corrigé
const placeSame = t =>
  TX.find(
    o => o !== t && o.geo && !o.geo.guess && o.mer && o.lbl === t.lbl && meters(o.geo, t.geo) <= 80,
  )?.mer;
function placeSet(t, spot) {
  if (!spot || !Number.isFinite(spot.lat) || !Number.isFinite(spot.lon)) return;
  const shops = (spot.shops || []).map(s => ({
      name: s.name,
      k: String(s.kind).replace('MKPOICategory', ''),
      m: s.meters,
    })),
    nameless = unnamed(t),
    obscure = nameless || (!merName(t) && !t.userCat && toCheck(t));
  let hit = nameless
    ? null
    : shops
        .map(s => ({ s, v: E.sim(s.name, t.mer || t.lbl) }))
        .filter(x => x.v >= 0.5)
        .sort((a, b) => b.v - a.v || a.s.m - b.s.m)[0]?.s;
  t.geo = { lat: spot.lat, lon: spot.lon, r: spot.r || 0 };
  const same = !hit && !nameless && obscure && placeSame(t);
  if (same) t.mer = same;
  else if (!hit && obscure) {
    // Claude a pu répondre pendant la notification
    hit = placeLike(shops, nameless ? '' : t.lbl, spot.city) || shops[spot.pick];
    if (hit) {
      t.mer = hit.name;
      t.geo.guess = 1;
    }
  }
  for (const [k, v] of [
    ['city', spot.city],
    ['country', spot.country],
    ['place', spot.street],
    ['k', hit?.k],
  ])
    if (v) t.geo[k] = v;
  if ((!hit || t.geo.guess) && !same && spot.r <= 65)
    t.geo.near = shops
      .filter(s => s !== hit && s.m <= 60 + spot.r)
      .slice(0, 8)
      .map(s => ({ name: s.name, k: s.k, m: s.m }));
  const known = same || (nameless && placeKnown(t));
  if (known) {
    t.mer = known;
    delete t.geo.guess;
  }
  if (t.userCat || t.csrc === 'toi') return;
  const cat = known && liveCat(known, t);
  if (cat) Object.assign(t, { cat, csrc: 'mémoire', conf: 0.9, sugCat: null });
  else if (toCheck(t)) classify(t);
}
// La position arrive quelques secondes après le paiement : la page l'a parfois déjà rangé.
function placeLate(a) {
  const todo = (S.liveTodo || []).find(x => x.id === a.text);
  if (todo) todo.spot = a.spot;
  const t = TX.find(x => x.id === 'd' + a.text);
  if (t) placeSet(t, a.spot);
}
// Écrit comme un libellé de banque, pour que voyages et région se lisent au même endroit
function placeLbl(t) {
  const g = t.geo;
  if (!g?.city) return t.lbl;
  const s = `achat ${g.city}${g.country && g.country !== 'France' ? ' ' + g.country : ''}`;
  return E.placeOf(s) ? s : t.lbl;
}
// Pour Claude, quand le nom ne dit rien : des noms et des distances, jamais l'adresse
// La ville et le type aident Claude quand il revérifie
const placeSaid = t => {
  const g = t.geo,
    c = g && Object.hasOwn(PLACE_CAT, g.k) && PLACE_CAT[g.k][0];
  return [
    g?.city && `payé à ${String(g.city).slice(0, 40)}`,
    c &&
      CAT[c] &&
      `type selon Plans : ${CAT[c].n}${c === 'cafe' || c === 'resto' ? ' (Plans y range aussi des bars)' : ''}`,
  ]
    .filter(Boolean)
    .join(', ');
};
const placeCtx = t =>
  t.geo?.near?.length && toCheck(t)
    ? `commerces autour selon Plans : ${t.geo.near.map(s => `${String(s.name).slice(0, 40)}${s.k ? ' (' + s.k + ')' : ''}${s.m != null ? ' à ' + s.m + ' m' : ''}`).join(', ')}`.slice(
        0,
        380,
      )
    : '';
function placeRow(t) {
  const g = findGeo(t);
  if (!g) return '';
  const near = (g.guess ? t.mer : (unnamed(t) || (toCheck(t) && !t.userCat)) && !t.mer)
      ? (g.near || []).slice(0, 4)
      : [],
    text = [g.place, g.city].filter(Boolean).join(', ') || 'Voir le lieu',
    can = placeCan();
  return `<div class="dsec"><button class="row plr" data-where ${can ? '' : 'disabled'}>${svgI('i-pin', 20)}<span class="sp">${esc(text)}</span>${can ? svgI('i-r', 18) : ''}</button>${near.length ? `<h3 style="margin-top:14px">${g.guess ? 'Plutôt ici ?' : "C'était ici ?"}</h3><div class="qcs">${near.map((s, i) => `<button data-near="${i}">${esc(s.name)}</button>`).join('')}</div>` : ''}</div>`;
}
function placeOpen(t) {
  const g = findGeo(t);
  nativeApp
    .tell('go', `https://maps.apple.com/?ll=${g.lat},${g.lon}&q=${encodeURIComponent(disp(t))}`)
    .catch(() => {});
}
function placePick(t, i) {
  const s = t.geo.near?.[i];
  if (!s) return;
  t.mer = s.name;
  if (s.k) t.geo.k = s.k;
  else delete t.geo.k;
  delete t.geo.near;
  delete t.geo.guess;
  if (!t.userCat) {
    const cat = liveCat(s.name, t);
    if (cat) Object.assign(t, { cat, csrc: 'mémoire', conf: 0.9, sugCat: null });
    else classify(t);
  }
  t.edited = Date.now();
  liveDone();
  renderDetail();
}
const placeAny = () => TX.some(t => t.geo) || !!S.lieux || (S.trash || []).some(t => t.geo);
function placeForget() {
  [...TX, ...(S.trash || [])].forEach(t => delete t.geo);
  (S.liveTodo || []).forEach(a => delete a.spot);
  delete S.lieux;
  liveDone();
}
function placeSwitch() {
  if (!placeCan() || !liveOn()) return '';
  return `<label class="row lvsw"><span class="sp"><b>Lieu des paiements</b><small class="sm mut">Pour deviner le commerce. Plans, d'Apple, reçoit l'endroit</small></span><span class="sw"><input type="checkbox" id="lvP" ${phoneSet.place ? 'checked' : ''} aria-label="Lieu des paiements"><i></i></span></label>
    <button class="soft wide" id="lvPs" hidden>Position : choisir « Toujours »</button>
    ${!phoneSet.place && placeAny() ? '<button class="ghost" id="lvPx">Effacer les lieux gardés</button>' : ''}`;
}
function placeWire(again) {
  const box = $('lvP'),
    more = $('lvPs');
  if (!box) return;
  const tell = ask => nativeApp.tell('place', { on: !!phoneSet.place, ask });
  // Sans « Toujours », iOS ne donne rien quand le paiement arrive app fermée
  const show = r => (more.hidden = !phoneSet.place || r.allowed === 'toujours');
  tell(false).then(show, () => {});
  box.onchange = async () => {
    phoneSet.place = box.checked;
    phoneKeep();
    try {
      show(await tell(box.checked));
    } catch {
      phoneSet.place = false;
      phoneKeep();
      toast("L'iPhone n'a pas pu l'activer");
    }
    if (!phoneSet.place) again();
    else $('lvPx')?.remove();
  };
  more.onclick = () => nativeApp.tell('go', 'app-settings:').catch(() => {});
  if ($('lvPx'))
    $('lvPx').onclick = () => {
      placeForget();
      again();
    };
}
