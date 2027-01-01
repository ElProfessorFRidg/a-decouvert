// La carte des dépenses. Un paiement reçu en direct a sa position ; pour les lignes du relevé, il
// n'y a que la ville écrite dedans, et l'épingle le montre. Swift ne fait que photographier Plans
// pour la zone demandée : sans lui, ou sans réseau, le fond est dessiné ici.
const MAP = { span: '', x: 0.5, y: 0.35, k: 0, key: '', fit: '', all: false, S: [], here: null },
  // Au-delà, leur mémoire coûterait plus que l'attente
  MAP_SHOTS = 4,
  MAP_SPANS = [
    ['mois', 'Ce mois'],
    ['90', '3 mois'],
    ['365', '1 an'],
    ['tout', 'Tout'],
  ],
  MAP_MAX = 256 * 2 ** 19,
  MAP_NEAR = 256 * 2 ** 15,
  MAP_TOWN = 256 * 2 ** 11,
  // En deçà, une étiquette dit la ville ; au-delà, le commerce
  MAP_NAMES = 256 * 2 ** 12;
const mapAt = (lat, lon) => {
  const r = (Math.max(-84, Math.min(84, lat)) * Math.PI) / 180;
  return { x: (lon + 180) / 360, y: (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 };
};
const mapKey = s =>
  plain(s)
    .replace(/œ/g, 'oe')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
let _towns = null;
function mapTowns() {
  if (_towns) return _towns;
  const L = MAP_CITIES.split('|').map(s => {
    const [n, la, lo] = s.split(',');
    return { n, lat: la / 1000, lon: lo / 1000, ...mapAt(la / 1000, lo / 1000) };
  });
  return (_towns = { L, by: new Map(L.map(c => [mapKey(c.n), c]).reverse()) });
}
// Les banques raccourcissent ces noms
const MAP_ALIAS = {
  marcq: 'marcq en baroeul',
  'saint andre': 'saint andre lez lille',
  neuilly: 'neuilly sur seine',
  levallois: 'levallois perret',
  issy: 'issy les moulineaux',
};
function mapTown(n) {
  if (!n) return null;
  const k = mapKey(n.replace(/ \d{1,2}(er|e)$/, ''));
  return mapTowns().by.get(MAP_ALIAS[k] || k) || null;
}

const mapFrom = span =>
  span === 'mois' ? period().as : span === 'tout' ? '' : dkey(addD(new Date(), -span + 1));
const mapOps = from =>
  TX.filter(t => t.amt < 0 && t.d >= from && !isTr(t.cat) && (!t.demo || demo) && costOf(t) > 0);

const mapTownOf = t =>
  findBank(t)
    ? null
    : mapTown(t.geo?.city) || mapTown(whereOf(t)) || mapTown(E.placeOf(t.lbl)?.name);

/** Les endroits d'une liste d'opérations, du plus cher au moins cher, et ce qui n'a pas de lieu. */
function mapSpots(L) {
  const near = Object.create(null),
    out = [],
    lost = { v: 0, n: 0 },
    K = findKnown();
  for (const t of L) {
    const v = costOf(t),
      own = t.geo && !(t.geo.r > 2000),
      c = own ? null : mapTownOf(t),
      f = own ? null : findSpot(t, c, K),
      g = f ? { lat: f.la, lon: f.lo, r: 0, city: f.c } : t.geo;
    let p;
    // Au-delà de 2 km d'erreur, la position ne vaut pas mieux que la ville
    if (own || f) {
      const name = disp(t),
        M = (near[plain(name)] ||= []);
      p = M.find(p => meters(p, g) <= Math.max(90, Math.min(400, g.r || 0)));
      if (!p) {
        p = {
          key: `g:${plain(name)}:${M.length}`,
          name,
          town: g.city || '',
          lat: g.lat,
          lon: g.lon,
        };
        M.push(p);
        out.push(p);
      }
      if (f) p.find ||= findKey(t, c);
    } else {
      if (!c) {
        lost.v += v;
        lost.n++;
        continue;
      }
      p = near['v:' + c.n];
      if (!p) {
        p = near['v:' + c.n] = { key: 'v:' + c.n, name: c.n, rough: true, lat: c.lat, lon: c.lon };
        out.push(p);
      }
    }
    (p.L ||= []).push(t);
    p.v = (p.v || 0) + v;
    (p.G ||= {})[grp(t.cat)] = (p.G[grp(t.cat)] || 0) + v;
  }
  out.forEach(p => {
    Object.assign(p, mapAt(p.lat, p.lon));
    p.g = Object.entries(p.G).sort((a, b) => b[1] - a[1])[0][0];
  });
  return { P: out.sort((a, b) => b.v - a.v), lost };
}

/** Le cadre qui montre ces endroits. */
function mapFit(P, W, H) {
  const X = P.map(p => p.x),
    Y = P.map(p => p.y),
    [x0, x1, y0, y1] = [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)],
    most = P.every(p => p.rough) ? MAP_TOWN : MAP_NEAR;
  return {
    x: (x0 + x1) / 2,
    y: (y0 + y1) / 2,
    k: Math.max(W, Math.min(most, (W - 160) / (x1 - x0 || 1e-9), (H - 100) / (y1 - y0 || 1e-9))),
  };
}
// Un seul voyage au Japon ne doit pas réduire Lille à un point : on ouvre là où part l'argent
const mapHome = P => P.filter(p => meters(p, P[0]) < 40000);

/** Les endroits trop proches à l'écran partagent une étiquette, posée sur le choisi, sinon le plus cher. */
function mapHeap(P, k, key) {
  const C = [],
    on = P.find(p => p.key === key);
  for (const p of on ? [on, ...P.filter(p => p !== on)] : P) {
    const c = C.find(c => Math.abs(c.x - p.x) * k < 62 && Math.abs(c.y - p.y) * k < 36);
    if (c) {
      c.P.push(p);
      c.v += p.v;
    } else C.push({ key: p.key, x: p.x, y: p.y, v: p.v, P: [p], g: p.g });
  }
  const box = (c, w) => [c.x * k - w / 2, c.y * k - 40, c.x * k + w / 2, c.y * k],
    hits = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1],
    bare = c => {
      const more = c.P.length - 1;
      c.t = f0(c.P[0] === on ? on.v : c.v);
      c.m = !more ? '' : c.P[0] === on ? '+' + more : String(more + 1);
      c.w = 40 + c.t.length * 8 + (more ? 24 : 0);
      return box(c, c.w);
    },
    B = C.map(bare);
  // Un montant long ou un nombre d'endroits élargit l'étiquette : celles qui se touchent encore se réunissent
  for (let i = 0; i < C.length; i++) {
    const j = B.findIndex((b, j) => j > i && hits(B[i], b));
    if (j < 0) continue;
    const [c] = C.splice(j, 1);
    B.splice(j, 1);
    C[i].P.push(...c.P);
    C[i].v += c.v;
    B[i] = bare(C[i]);
    i = -1;
  }
  // Un nom seulement là où il ne recouvre personne, les plus chers d'abord
  C.forEach((c, i) => {
    const p = c.P[0],
      more = c.P.length - 1,
      far = k < MAP_NAMES || p.rough,
      town = q => (q.rough ? q.name : q.town),
      // Réunies, plusieurs villes prennent le nom de celle où part le plus d'argent
      T = {};
    c.P.forEach(q => (T[town(q)] = (T[town(q)] || 0) + q.v));
    const top = Object.keys(T).sort((a, b) => T[b] - T[a])[0],
      max = MAP.W < 340 ? 14 : 18;
    let n = far && p !== on ? top : p.name,
      m = c.m;
    if (!n) return;
    if (n.length > max) n = n.slice(0, max - 1).trim() + '…';
    if (more && p !== on) {
      if (!far) {
        n += ` +${more}`;
        m = '';
      } else if (Object.keys(T).length > 1) n = 'Vers ' + n;
    }
    const b = box(c, 40 + (c.t.length + n.length) * 8 + (m ? 30 : 6));
    if (B.some((o, j) => j !== i && hits(b, o))) return;
    B[i] = b;
    Object.assign(c, { n, m, w: b[2] - b[0] });
  });
  return C;
}
// Les étiquettes ne se refont que par paliers : glisser, ou zoomer un peu, ne fait que les déplacer
function mapPiles(k) {
  const q = 2 ** (Math.floor(Math.log2(k) * 3 + 1e-9) / 3);
  if (MAP.heap?.P !== MAP.P || MAP.heap.q !== q || MAP.heap.key !== MAP.key)
    MAP.heap = { P: MAP.P, q, key: MAP.key, C: mapHeap(MAP.P, q, MAP.key) };
  return MAP.heap.C;
}

function renderCarte() {
  const v = $('v-carte');
  if (!MAP.span) {
    MAP.span = MAP_SPANS.find(([s]) => mapSpots(mapOps(mapFrom(s))).P.length)?.[0] || 'mois';
  }
  const { P, lost } = mapSpots(mapOps(mapFrom(MAP.span)));
  Object.assign(MAP, { P, lost, pile: false });
  MAP.here = mapSeen();
  MAP.ask = mapAskFor();
  if (!P.some(p => p.key === MAP.key)) MAP.key = '';
  if (!$('mapB')) {
    v.innerHTML = `<div class="tabs mapt" role="tablist" aria-label="Période">${MAP_SPANS.map(
      ([s, n]) => `<button role="tab" data-mspan="${s}">${n}</button>`,
    ).join('')}</div>
    <div class="mapb" id="mapB"><canvas aria-hidden="true"></canvas>${'<img alt="" hidden>'.repeat(MAP_SHOTS)}<div class="mapp"></div>
    <div class="mapz"><button data-mz="1" aria-label="Agrandir">${svgI('i-plus', 20)}</button><button data-mz="-1" aria-label="Réduire">${svgI('i-minus', 20)}</button><button data-mz="0" aria-label="Voir tous les endroits">${svgI('i-max', 18)}</button></div><small class="mapc" hidden>Plans</small></div>
    <div id="mapL"></div>`;
    mapHands($('mapB'));
  }
  v.querySelectorAll('[data-mspan]').forEach(b =>
    b.setAttribute('aria-selected', b.dataset.mspan === MAP.span),
  );
  mapList();
  $('mapB').classList.toggle('none', !P.length);
  const box = $('mapB'),
    fit = MAP.span + P.length;
  Object.assign(MAP, { W: box.clientWidth, H: box.clientHeight });
  if (MAP.hold && MAP.fit) {
    MAP.fit = fit;
    MAP.hold = false;
  }
  if (P.length && box.clientWidth && MAP.fit !== fit) {
    MAP.fit = fit;
    MAP.all = false;
    Object.assign(MAP, mapFit(mapHome(P), box.clientWidth, box.clientHeight));
  }
  mapDraw();
  findRun();
}

const mapAskFor = () =>
  findBtn() ||
  (placeCan() && !(liveOn() && phoneSet.place)
    ? `<button class="ftodo mapa" data-mplace>${`<span class="fic">${svgI('i-pin')}</span>`}<span class="sp"><b>Retenir le lieu de mes paiements</b></span>${svgI('i-r')}</button>`
    : '');
const mapFar = m => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : kms(m));
const kms = m => `${(m / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`;
/** Les plus proches à pied, sauf les villes, qui n'ont pas d'adresse. */
const mapNear = p =>
  p.rough
    ? []
    : MAP.P.filter(q => q !== p && !q.rough)
        .map(q => ({ q, m: meters(p, q) }))
        .filter(x => x.m < 800)
        .sort((a, b) => a.m - b.m)
        .slice(0, 4);
function mapList() {
  const { P, lost } = MAP,
    p = P.find(p => p.key === MAP.key),
    many = n => `${n} fois`,
    row = (p, small, bar = '') =>
      `<button class="fcat" data-mp="${esc(p.key)}">${p.rough ? `<span class="ic s" style="--c:var(--acc)">${svgI('i-pin')}</span>` : icon(p.g, 's')}<span class="sp"><span class="fln"><b>${esc(p.name)}</b><b class="tn">${esc(f0(p.v))}</b></span><small>${esc(small)}</small>${bar}</span></button>`;
  if (p) {
    const L = p.L.slice().sort((a, b) => b.d.localeCompare(a.d)),
      near = mapNear(p);
    $('mapL').innerHTML =
      `<div class="card fsec"><div class="maph">${icon(p.g, 's')}<span class="sp"><b>${esc(p.name)}</b><small>${esc([p.town, many(p.L.length)].filter(Boolean).join(', '))}</small></span><b class="tn">${esc(f0(p.v))}</b><button class="ib ghost" data-mx aria-label="Tous les endroits">${svgI('i-x')}</button></div>${dayRows(L.slice(0, 40))}${L.length > 40 ? `<p class="sm mut">Et ${L.length - 40} de plus</p>` : ''}${p.find ? `<button class="fmore" data-find-key="${esc(p.find)}">Changer l'adresse</button>` : ''}</div>${near.length ? `<div class="card fsec"><h3>À côté</h3>${near.map(({ q, m }) => row(q, `à ${mapFar(m)}, ${many(q.L.length)}`)).join('')}</div>` : ''}`;
    return;
  }
  const L = MAP.here || P,
    more = MAP.more === MAP.span ? L.length : 8,
    max = L[0]?.v || 1;
  $('mapL').innerHTML =
    MAP.ask +
    (L.length
      ? `<div class="card fsec"><div class="row"><h3 class="sp">${esc(f0(L.reduce((x, p) => x + p.v, 0)))} à ${L.length} endroit${L.length > 1 ? 's' : ''}${MAP.here ? ' ici' : ''}</h3>${lost.v >= 50 && !MAP.here ? `<span class="sm mut">${esc(f0(lost.v))} sans lieu</span>` : ''}</div>${L.slice(
          0,
          more,
        )
          .map(p =>
            row(
              p,
              p.rough
                ? `${many(p.L.length)}, ville du relevé`
                : [p.town, many(p.L.length)].filter(Boolean).join(', '),
              `<span class="fbr"><i style="width:${((100 * p.v) / max).toFixed(1)}%"></i></span>`,
            ),
          )
          .join(
            '',
          )}${L.length > more ? `<button class="fmore" data-mmore>Encore ${L.length - more}</button>` : ''}</div>`
      : `<div class="card"><p class="mut">Aucun lieu sur cette période</p></div>`) +
    findOff();
}
/** Une fois la carte bougée, les endroits qu'elle montre ; rien si elle les montre tous. */
function mapSeen() {
  const { x, y, k, P } = MAP,
    [w, h] = [MAP.W / 2 / k, MAP.H / 2 / k];
  if (!MAP.moved || !MAP.W) return null;
  const V = P.filter(p => Math.abs(p.x - x) <= w && p.y <= y + h && p.y - 20 / k >= y - h);
  return V.length && V.length < P.length ? V : null;
}
let mapRest = 0;
/** La carte posée, la liste dit ce qu'elle montre. */
function mapHere() {
  if (view !== 'carte' || MAP.key || MAP.pile) return;
  const here = mapSeen();
  if (here?.length === MAP.here?.length && (here || []).every((p, i) => p === MAP.here[i])) return;
  MAP.here = here;
  mapList();
}

let mapRaf = 0;
const mapDraw = () => (mapRaf ||= requestAnimationFrame(mapPaint));
function mapPaint() {
  mapRaf = 0;
  const box = $('mapB'),
    // Lire la taille à chaque image forcerait une mise en page
    { W, H } = MAP;
  if (!box || !W || !MAP.P?.length) return;
  MAP.k = Math.max(W, Math.min(MAP_MAX, MAP.k || W));
  MAP.x = clamp01(MAP.x);
  MAP.y = clamp01(MAP.y);
  const { x, y, k } = MAP,
    C = [];
  for (const c of mapPiles(k)) {
    c.l = (c.x - x) * k + W / 2;
    // Le bas de l'étiquette ; `t` est son texte
    c.b = (c.y - y) * k + H / 2;
    if (c.l > -90 && c.l < W + 90 && c.b > -20 && c.b < H + 50) C.push(c);
  }
  MAP.C = C;
  mapPins(box.querySelector('.mapp'), C);
  if (!mapShot(box, W, H)) mapGround(box, W, H, C);
  clearTimeout(mapRest);
  mapRest = setTimeout(mapHere, 200);
}
const mapEl = new Map();
/** Une étiquette garde son élément tant qu'elle existe : seule sa place change à chaque image. */
function mapPins(pins, C) {
  if (mapEl.size && mapEl.values().next().value.e.parentNode !== pins) mapEl.clear();
  const seen = new Set();
  C.forEach(c => {
    seen.add(c.key);
    let o = mapEl.get(c.key);
    if (!o) {
      o = { e: document.createElement('button') };
      o.e.dataset.mc = c.key;
      mapEl.set(c.key, o);
      pins.append(o.e);
    }
    const on = c.P.some(p => p.key === MAP.key);
    if (o.c !== c || o.on !== on) {
      const many = c.P.length > 1;
      Object.assign(o, { c, on });
      o.e.className = (c.P.every(p => p.rough) ? 'rough' : '') + (on ? ' on' : '');
      o.e.style.setProperty('--c', GROUPS[c.g][1]);
      o.e.setAttribute(
        'aria-label',
        `${many && !on ? `${c.P.length} endroits` : c.P[0].name}, ${c.t}`,
      );
      o.e.innerHTML = `${grpI(c.g, 15)}${c.n ? `<span>${esc(c.n)}</span>` : ''}<b class="tn">${esc(c.t)}</b>${c.m ? `<em>${c.m}</em>` : ''}`;
    }
    o.e.style.transform = `translate(${c.l.toFixed(1)}px,${c.b.toFixed(1)}px) translate(-50%,-100%)`;
  });
  for (const [key, o] of mapEl)
    if (!seen.has(key)) {
      o.e.remove();
      mapEl.delete(key);
    }
}

const mapDark = () =>
  (document.documentElement.dataset.appTheme ||
    (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark';
// Une toile ne lit pas light-dark() : ses couleurs sont ici
const MAP_INK = {
  light: { sea: '#bcd3ff', land: '#f3efe2', edge: '#a9b9da', town: '#3b4560' },
  dark: { sea: '#0f1a38', land: '#1f2026', edge: '#454857', town: '#d5d7de' },
};
let _land = null;
/** Les contours, prêts à dessiner à toute échelle. */
const mapLand = () =>
  (_land ||= MAP_LAND.split(/[|;]/).map(s => {
    let a = 0,
      b = 0;
    const R = s.split(' ').map(q => {
        const [dx, dy] = q.split(',');
        return [(a += +dx) / 1e5, (b += +dy) / 1e5];
      }),
      X = R.map(p => p[0]),
      Y = R.map(p => p[1]),
      path = new Path2D();
    R.forEach((p, i) => path[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
    path.closePath();
    return { path, b: [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)] };
  }));
/** Les villes à nommer : ni sous une étiquette, ni sous les boutons. Gardées tant qu'on bouge peu. */
function mapNames(g, W, H, C) {
  const { x, y, k } = MAP,
    N = MAP.N;
  if (N?.heap === MAP.heap && Math.abs(k / N.k - 1) < 0.08 && Math.hypot(x - N.x, y - N.y) * k < 50)
    return N.L;
  const [l, t] = [x - W / 2 / k, y - H / 2 / k],
    [rr, bb] = [x + W / 2 / k, y + H / 2 / k],
    busy = [
      [W - 64, H - 170, W, H],
      ...C.map(c => [c.l - c.w / 2 - 8, c.b - 40, c.l + c.w / 2 + 8, c.b + 8]),
    ],
    L = [];
  for (const c of mapTowns().L) {
    if (c.x < l || c.x > rr || c.y < t || c.y > bb) continue;
    const X = (c.x - l) * k,
      Y = (c.y - t) * k,
      w = (c.w ??= g.measureText(c.n).width),
      b = [X - 5, Y - 9, X + w + 12, Y + 9];
    if (b[2] > W || busy.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]))
      continue;
    busy.push(b);
    if (L.push(c) > 13) break;
  }
  MAP.N = { heap: MAP.heap, x, y, k, L };
  return L;
}
/** Le fond dessiné : pays et noms de villes. */
function mapGround(box, W, H, C) {
  const cv = box.querySelector('canvas'),
    g = cv.getContext('2d'),
    r = Math.min(3, devicePixelRatio || 1),
    { x, y, k } = MAP,
    ink = MAP_INK[mapDark() ? 'dark' : 'light'];
  if (cv.width !== Math.round(W * r) || cv.height !== Math.round(H * r)) {
    cv.width = Math.round(W * r);
    cv.height = Math.round(H * r);
  }
  g.setTransform(r, 0, 0, r, 0, 0);
  g.fillStyle = ink.sea;
  g.fillRect(0, 0, W, H);
  const [l, t] = [x - W / 2 / k, y - H / 2 / k],
    [rr, bb] = [x + W / 2 / k, y + H / 2 / k];
  g.fillStyle = ink.land;
  // De très près, le trait de côte simplifié mentirait
  if (k > 2e6) g.fillRect(0, 0, W, H);
  else {
    g.strokeStyle = ink.edge;
    g.lineWidth = 1 / k;
    g.lineJoin = 'round';
    g.setTransform(r * k, 0, 0, r * k, -l * k * r, -t * k * r);
    for (const s of mapLand()) {
      if (s.b[1] < l || s.b[0] > rr || s.b[3] < t || s.b[2] > bb) continue;
      g.fill(s.path);
      g.stroke(s.path);
    }
    g.setTransform(r, 0, 0, r, 0, 0);
  }
  g.font = `600 12px ${(MAP.font ||= getComputedStyle(document.body).fontFamily)}`;
  g.textBaseline = 'middle';
  g.lineWidth = 3;
  g.strokeStyle = ink.land;
  g.fillStyle = ink.town;
  for (const c of mapNames(g, W, H, C)) {
    const X = (c.x - l) * k,
      Y = (c.y - t) * k;
    g.beginPath();
    g.arc(X, Y, 2.5, 0, 7);
    g.fill();
    g.strokeText(c.n, X + 7, Y);
    g.fillText(c.n, X + 7, Y);
  }
}

let mapWait = 0;
const mapHolds = (s, [x, y, w, h]) =>
    s.x <= x && s.y <= y && s.x + s.w >= x + w && s.y + s.h >= y + h,
  mapZone = (at, W, H) => [at.x - W / 2 / at.k, at.y - H / 2 / at.k, W / at.k, H / at.k];
/** Les photos de Plans suivent le doigt, la plus juste devant. Vrai si l'une couvre tout. */
function mapShot(box, W, H) {
  const now = mapZone(MAP, W, H),
    dark = mapDark(),
    // De combien d'échelles cette photo s'écarte de ce qu'on regarde
    off = s => Math.abs(Math.log2(MAP.k / s.k)),
    [x, y, w, h] = now,
    L = MAP.S.filter(
      s =>
        s.dark === dark &&
        off(s) < 3.2 &&
        s.x < x + w &&
        s.x + s.w > x &&
        s.y < y + h &&
        s.y + s.h > y,
    ).sort((a, b) => mapHolds(b, now) - mapHolds(a, now) || off(a) - off(b)),
    full = !!L[0] && mapHolds(L[0], now),
    // Sans photo entière, la plus proche passe devant une plus large
    show = full ? L.slice(0, 1) : L.sort((a, b) => off(a) - off(b)).slice(0, 2);
  MAP.shot = show[0] || null;
  for (const s of MAP.S) {
    const i = show.indexOf(s);
    s.img.hidden = i < 0;
    if (i < 0) continue;
    s.img.style.zIndex = i ? 0 : 1;
    s.img.style.transform = `translate(${(s.x - x) * MAP.k}px,${(s.y - y) * MAP.k}px) scale(${(s.w * MAP.k) / s.px},${(s.h * MAP.k) / s.py})`;
  }
  box.querySelector('.mapc').hidden = !show.length;
  clearTimeout(mapWait);
  if (phoneCan('map')) mapWait = setTimeout(mapSnap, 110, { x: MAP.x, y: MAP.y, k: MAP.k });
  return full;
}
/** Demande la photo d'un endroit, sauf si une bonne est déjà là. Une à la fois ; la dernière voulue suit. */
async function mapSnap(at, spare) {
  const box = $('mapB'),
    [W, H] = [box?.clientWidth, box?.clientHeight];
  if (!W || !phoneCan('map') || view !== 'carte') return;
  const dark = mapDark(),
    now = mapZone(at, W, H),
    fits = (s, lo, hi) => s.dark === dark && at.k / s.k > lo && at.k / s.k < hi && mapHolds(s, now);
  if (MAP.S.some(s => fits(s, 0.75, 1.35))) {
    // Une vue large d'avance : dézoomer ne retombe pas sur le fond dessiné
    const far = { ...at, k: Math.max(W, at.k / 5) };
    if (!spare && at.k > W * 5 && !MAP.busy) mapWait = setTimeout(mapSnap, 700, far, true);
    return;
  }
  if (MAP.busy) {
    MAP.next = spare ? null : at;
    return;
  }
  MAP.busy = true;
  const w = Math.min(1, now[2] * 1.5),
    h = (w * H) / W,
    ask = {
      x: Math.max(0, Math.min(1 - w, at.x - w / 2)),
      y: Math.max(0, Math.min(1 - h, at.y - h / 2)),
    };
  try {
    const a = await nativeApp.tell('map', {
      ...ask,
      w,
      h,
      width: w * at.k,
      height: h * at.k,
      dark,
    });
    if (a?.image && a.w > 0) {
      const img = new Image();
      img.alt = '';
      img.hidden = true;
      img.src = 'data:image/jpeg;base64,' + a.image;
      await img.decode();
      const free = $('mapB') === box && mapSlot(box);
      if (free) {
        const s = {
          img,
          x: a.x,
          y: a.y,
          w: a.w,
          h: a.h,
          k: at.k,
          dark,
          px: w * at.k,
          py: h * at.k,
        };
        img.style.width = s.px + 'px';
        img.style.height = s.py + 'px';
        free.replaceWith(img);
        MAP.S.push(s);
        mapDraw();
      }
    }
  } catch {
    // Sans réseau : le fond dessiné reste
  }
  MAP.busy = false;
  const next = MAP.next;
  MAP.next = null;
  if (next) mapSnap(next);
}
/** Une place pour une photo neuve : libre, sinon celle de la plus ancienne qu'on ne voit pas. */
function mapSlot(box) {
  MAP.S = MAP.S.filter(s => s.img.isConnected);
  const used = new Set(MAP.S.map(s => s.img)),
    free = [...box.querySelectorAll(':scope > img')].find(i => !used.has(i));
  if (free) return free;
  const old = MAP.S.find(s => s.img.hidden) || MAP.S[0];
  MAP.S.splice(MAP.S.indexOf(old), 1);
  return old.img;
}

let mapFly = 0;
function mapTo(to) {
  cancelAnimationFrame(mapFly);
  if (RM()) {
    Object.assign(MAP, to);
    return mapDraw();
  }
  // L'arrivée est connue : sa photo se prépare pendant le trajet
  mapSnap({ x: clamp01(to.x), y: clamp01(to.y), k: to.k });
  const a = { x: MAP.x, y: MAP.y, k: MAP.k },
    t0 = performance.now(),
    step = now => {
      const p = Math.min(1, (now - t0) / 320),
        e = 1 - (1 - p) ** 3,
        k = a.k * (to.k / a.k) ** e,
        // En zoomant, la cible doit rester sur sa ligne : on avance au rythme de l'échelle
        q = Math.abs(to.k - a.k) < 1 ? e : (1 / a.k - 1 / k) / (1 / a.k - 1 / to.k);
      Object.assign(MAP, { x: a.x + (to.x - a.x) * q, y: a.y + (to.y - a.y) * q, k });
      mapPaint();
      if (p < 1) mapFly = requestAnimationFrame(step);
    };
  mapFly = requestAnimationFrame(step);
}
/** Change l'échelle en gardant sous le doigt le même endroit. */
function mapZoom(f, px, py) {
  const box = $('mapB'),
    dx = px - box.clientWidth / 2,
    dy = py - box.clientHeight / 2,
    k = Math.max(box.clientWidth, Math.min(MAP_MAX, MAP.k * f));
  return { x: MAP.x + dx / MAP.k - dx / k, y: MAP.y + dy / MAP.k - dy / k, k };
}
function mapPick(key) {
  MAP.key = key;
  MAP.pile = false;
  const p = MAP.P.find(p => p.key === key),
    box = $('mapB');
  mapList();
  mapDraw();
  if (p) mapTo({ x: p.x, y: p.y, k: Math.max(MAP.k, mapFit([p], box.clientWidth, 400).k / 2) });
}
function mapOpenPin(c) {
  buzz(5);
  if (c.P.length === 1) return mapPick(c.P[0].key);
  const box = $('mapB'),
    to = mapFit(c.P, box.clientWidth, box.clientHeight),
    // Dans un même immeuble, zoomer ne sépare plus rien : la liste, elle, le peut
    same = c.P.every(p => meters(p, c.P[0]) < 25);
  if (same || to.k <= MAP.k * 1.05) {
    MAP.key = '';
    MAP.pile = true;
    MAP.here = c.P;
    mapList();
  }
  if (to.k > MAP.k * 1.05) mapTo(to);
}

function mapHands(box) {
  const F = new Map();
  let far = 0,
    tapAt = 0,
    V = null;
  const at = e => {
    const r = box.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, t: e.timeStamp };
  };
  box.onpointerdown = e => {
    if (e.target.closest('.mapz')) return;
    MAP.moved = true;
    MAP.pile = false;
    cancelAnimationFrame(mapFly);
    box.setPointerCapture(e.pointerId);
    if (!F.size) far = 0;
    else far = 99;
    F.set(e.pointerId, at(e));
    V = null;
  };
  // Posé ainsi, ce geste passe avant celui qui change d'onglet (voir swpBusy)
  box.onpointermove = e => {
    const a = F.get(e.pointerId);
    if (!a) return;
    const b = at(e),
      o = [...F].find(([id]) => id !== e.pointerId)?.[1];
    far += Math.hypot(b.x - a.x, b.y - a.y);
    if (o) {
      const f = Math.hypot(b.x - o.x, b.y - o.y) / (Math.hypot(a.x - o.x, a.y - o.y) || 1);
      Object.assign(MAP, mapZoom(f, (a.x + o.x) / 2, (a.y + o.y) / 2));
    }
    const part = o ? 2 : 1;
    if (far > 6) {
      MAP.x -= (b.x - a.x) / part / MAP.k;
      MAP.y -= (b.y - a.y) / part / MAP.k;
      const dt = Math.max(1, b.t - a.t);
      V = o ? null : { x: (b.x - a.x) / dt, y: (b.y - a.y) / dt, t: b.t };
      mapDraw();
    }
    F.set(e.pointerId, b);
  };
  const end = e => {
    const a = F.get(e.pointerId);
    F.delete(e.pointerId);
    if (!a || F.size) return;
    if (far <= 6 && e.type === 'pointerup') {
      const c = (MAP.C || [])
        .map(c => ({
          c,
          d: Math.hypot(Math.max(0, Math.abs(c.l - a.x) - c.w / 2), c.b - 18 - a.y),
        }))
        .sort((x, y) => x.d - y.d)[0];
      if (c?.d < 26) return mapOpenPin(c.c);
      if (e.timeStamp - tapAt < 320) {
        tapAt = 0;
        return mapTo(mapZoom(2.2, a.x, a.y));
      }
      tapAt = e.timeStamp;
      if (MAP.key) mapPick('');
      return;
    }
    if (!V || e.timeStamp - V.t > 60 || RM()) return;
    let { x, y } = V,
      last = performance.now();
    // Là où l'élan va s'arrêter (voir le frein, plus bas)
    const run = 1 / -Math.log(0.994) / MAP.k;
    if (Math.hypot(x, y) > 0.3)
      mapSnap({ x: clamp01(MAP.x - x * run), y: clamp01(MAP.y - y * run), k: MAP.k });
    const roll = now => {
      const dt = Math.min(40, now - last);
      last = now;
      MAP.x -= (x * dt) / MAP.k;
      MAP.y -= (y * dt) / MAP.k;
      const f = 0.994 ** dt;
      x *= f;
      y *= f;
      mapPaint();
      if (Math.hypot(x, y) > 0.03) mapFly = requestAnimationFrame(roll);
    };
    mapFly = requestAnimationFrame(roll);
  };
  box.onpointerup = box.onpointercancel = end;
  box.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      MAP.moved = true;
      MAP.pile = false;
      const p = at(e);
      Object.assign(MAP, mapZoom(Math.exp(-e.deltaY / 300), p.x, p.y));
      mapDraw();
    },
    { passive: false },
  );
  new ResizeObserver(() => {
    if (!box.clientWidth) return;
    Object.assign(MAP, { W: box.clientWidth, H: box.clientHeight });
    if (!MAP.fit && view === 'carte') renderCarte();
    else mapDraw();
  }).observe(box);
}
/** Allume le lieu des paiements ; ce qu'il manque encore se règle dans « Paiements en direct ». */
async function mapPlace() {
  if (!liveOn()) return liveSheet();
  phoneSet.place = true;
  phoneKeep();
  try {
    const r = await nativeApp.tell('place', { on: true, ask: true });
    if (r.allowed !== 'toujours') liveSheet();
  } catch {
    phoneSet.place = false;
    phoneKeep();
    toast("L'iPhone n'a pas pu l'activer");
  }
  if (view === 'carte') renderCarte();
}
$('v-carte').addEventListener('click', e => {
  const b = e.target.closest('button,.tx[data-id]');
  if (!b) return;
  const d = b.dataset;
  if (d.id) return openDetail(d.id);
  if (d.mc) return mapOpenPin(MAP.C.find(c => c.key === d.mc));
  if (d.mp) {
    mapPick(d.mp);
    scrollTo({ top: 0, behavior: RM() ? 'auto' : 'smooth' });
  } else if (d.mspan) {
    MAP.span = d.mspan;
    MAP.moved = false;
    MAP.key = '';
    renderCarte();
  } else if ('mx' in d) mapPick('');
  else if ('mmore' in d) {
    MAP.more = MAP.span;
    mapList();
  } else if ('mplace' in d) mapPlace();
  else if (d.find) findTap(d.find);
  else if (d.findKey) findSheet(d.findKey);
  else if (d.mz) {
    MAP.moved = true;
    MAP.pile = false;
    const box = $('mapB'),
      [W, H] = [box.clientWidth, box.clientHeight];
    if (+d.mz) return mapTo(mapZoom(+d.mz > 0 ? 2.2 : 1 / 2.2, W / 2, H / 2));
    MAP.all = !MAP.all;
    mapTo(mapFit(MAP.all ? MAP.P : mapHome(MAP.P), W, H));
  }
});
