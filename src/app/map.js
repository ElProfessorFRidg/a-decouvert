// La carte des dépenses. Un paiement reçu en direct a sa position ; pour les lignes du relevé, il
// n'y a que la ville écrite dedans, et l'épingle le montre. Swift ne fait que photographier Plans
// pour la zone demandée : sans lui, ou sans réseau, le fond est dessiné ici.
const MAP = { span: '', x: 0.5, y: 0.35, k: 0, key: '', fit: '', all: false, shot: null, n: 0 },
  MAP_SPANS = [
    ['mois', 'Ce mois'],
    ['90', '3 mois'],
    ['365', '1 an'],
    ['tout', 'Tout'],
  ],
  MAP_MAX = 256 * 2 ** 19,
  MAP_NEAR = 256 * 2 ** 15,
  MAP_TOWN = 256 * 2 ** 11;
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
    k: Math.max(W, Math.min(most, (W - 110) / (x1 - x0 || 1e-9), (H - 100) / (y1 - y0 || 1e-9))),
  };
}
// Un seul voyage au Japon ne doit pas réduire Lille à un point : on ouvre là où part l'argent
const mapHome = P => P.filter(p => meters(p, P[0]) < 40000);

/** Les endroits trop proches à l'écran partagent une étiquette, posée sur le plus cher. */
function mapHeap(P, k) {
  const C = [];
  for (const p of P) {
    const c = C.find(c => Math.abs(c.x - p.x) * k < 62 && Math.abs(c.y - p.y) * k < 36);
    if (c) {
      c.P.push(p);
      c.v += p.v;
    } else C.push({ x: p.x, y: p.y, v: p.v, P: [p], g: p.g });
  }
  return C;
}

function renderCarte() {
  const v = $('v-carte');
  if (!MAP.span) {
    MAP.span = MAP_SPANS.find(([s]) => mapSpots(mapOps(mapFrom(s))).P.length)?.[0] || 'mois';
  }
  const { P, lost } = mapSpots(mapOps(mapFrom(MAP.span)));
  MAP.P = P;
  if (!P.some(p => p.key === MAP.key)) MAP.key = '';
  if (!$('mapB')) {
    v.innerHTML = `<div class="tabs mapt" role="tablist" aria-label="Période">${MAP_SPANS.map(
      ([s, n]) => `<button role="tab" data-mspan="${s}">${n}</button>`,
    ).join('')}</div>
    <div class="mapb" id="mapB"><canvas aria-hidden="true"></canvas><img alt="" hidden><div class="mapp"></div>
    <div class="mapz"><button data-mz="1" aria-label="Agrandir">${svgI('i-plus', 20)}</button><button data-mz="-1" aria-label="Réduire">${svgI('i-minus', 20)}</button><button data-mz="0" aria-label="Voir tous les endroits">${svgI('i-max', 18)}</button></div><small class="mapc" hidden>Plans</small></div>
    <div id="mapL"></div>`;
    mapHands($('mapB'));
  }
  v.querySelectorAll('[data-mspan]').forEach(b =>
    b.setAttribute('aria-selected', b.dataset.mspan === MAP.span),
  );
  mapList(P, lost);
  $('mapB').classList.toggle('none', !P.length);
  const box = $('mapB'),
    fit = MAP.span + P.length;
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

function mapList(P, lost) {
  const p = P.find(p => p.key === MAP.key),
    tot = P.reduce((x, p) => x + p.v, 0),
    many = n => `${n} fois`,
    find = findBtn(),
    ask =
      find ||
      (placeCan() && !(liveOn() && phoneSet.place)
        ? `<button class="ftodo mapa" data-mplace>${`<span class="fic">${svgI('i-pin')}</span>`}<span class="sp"><b>Retenir le lieu de mes paiements</b></span>${svgI('i-r')}</button>`
        : '');
  if (p) {
    const L = p.L.slice().sort((a, b) => b.d.localeCompare(a.d));
    $('mapL').innerHTML =
      `<div class="card fsec"><div class="maph">${icon(p.g, 's')}<span class="sp"><b>${esc(p.name)}</b><small>${esc([p.town, many(p.L.length)].filter(Boolean).join(', '))}</small></span><b class="tn">${esc(f0(p.v))}</b><button class="ib ghost" data-mx aria-label="Tous les endroits">${svgI('i-x')}</button></div>${dayRows(L.slice(0, 40))}${L.length > 40 ? `<p class="sm mut">Et ${L.length - 40} de plus</p>` : ''}${p.find ? `<button class="fmore" data-find-key="${esc(p.find)}">Changer l'adresse</button>` : ''}</div>`;
    return;
  }
  const more = MAP.more === MAP.span ? P.length : 8,
    max = P[0]?.v || 1;
  $('mapL').innerHTML =
    ask +
    (P.length
      ? `<div class="card fsec"><div class="row"><h3 class="sp">${esc(f0(tot))} à ${P.length} endroit${P.length > 1 ? 's' : ''}</h3>${lost.v >= 50 ? `<span class="sm mut">${esc(f0(lost.v))} sans lieu</span>` : ''}</div>${P.slice(
          0,
          more,
        )
          .map(
            p =>
              `<button class="fcat" data-mp="${esc(p.key)}">${p.rough ? `<span class="ic s" style="--c:var(--acc)">${svgI('i-pin')}</span>` : icon(p.g, 's')}<span class="sp"><span class="fln"><b>${esc(p.name)}</b><b class="tn">${esc(f0(p.v))}</b></span><small>${esc(p.rough ? `${many(p.L.length)}, ville du relevé` : [p.town, many(p.L.length)].filter(Boolean).join(', '))}</small><span class="fbr"><i style="width:${((100 * p.v) / max).toFixed(1)}%"></i></span></span></button>`,
          )
          .join(
            '',
          )}${P.length > more ? `<button class="fmore" data-mmore>Encore ${P.length - more}</button>` : ''}</div>`
      : `<div class="card"><p class="mut">Aucun lieu sur cette période</p></div>`) +
    findOff();
}

let mapRaf = 0;
const mapDraw = () => (mapRaf ||= requestAnimationFrame(mapPaint));
function mapPaint() {
  mapRaf = 0;
  const box = $('mapB'),
    W = box?.clientWidth,
    H = box?.clientHeight;
  if (!W || !MAP.P?.length) return;
  MAP.k = Math.max(W, Math.min(MAP_MAX, MAP.k || W));
  MAP.x = clamp01(MAP.x);
  MAP.y = clamp01(MAP.y);
  const { x, y, k } = MAP,
    px = p => [(p.x - x) * k + W / 2, (p.y - y) * k + H / 2],
    on = MAP.P.find(p => p.key === MAP.key),
    C = mapHeap(MAP.P, k)
      .map(c => {
        const [l, t] = px(c);
        return { ...c, l, t };
      })
      .filter(c => c.l > -60 && c.l < W + 60 && c.t > -20 && c.t < H + 50);
  MAP.C = C;
  const pins = box.querySelector('.mapp');
  pins.innerHTML = C.map((c, i) => {
    const name = c.P.length > 1 ? `${c.P.length} endroits` : c.P[0].name;
    return `<button data-mc="${i}" class="${c.P.every(p => p.rough) ? 'rough' : ''}${on && c.P.includes(on) ? ' on' : ''}" style="--c:${GROUPS[c.g][1]};transform:translate(${c.l.toFixed(1)}px,${c.t.toFixed(1)}px) translate(-50%,-100%)" aria-label="${esc(name)}, ${esc(f0(c.v))}">${grpI(c.g, 15)}<b class="tn">${esc(f0(c.v))}</b>${c.P.length > 1 ? `<em>${c.P.length}</em>` : ''}</button>`;
  }).join('');
  mapGround(box, W, H, C);
  mapShot(box, W, H);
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
  _land ||= MAP_LAND.split(/[|;]/).map(s => {
    let a = 0,
      b = 0;
    const R = s.split(' ').map(q => {
      const [dx, dy] = q.split(',');
      return [(a += +dx) / 1e5, (b += +dy) / 1e5];
    });
    const X = R.map(p => p[0]),
      Y = R.map(p => p[1]);
    return { R, b: [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)] };
  });
  const [l, t] = [x - W / 2 / k, y - H / 2 / k],
    [rr, bb] = [x + W / 2 / k, y + H / 2 / k];
  g.fillStyle = ink.land;
  g.strokeStyle = ink.edge;
  g.lineWidth = 1;
  g.lineJoin = 'round';
  // De très près, le trait de côte simplifié mentirait
  if (k > 2e6) g.fillRect(0, 0, W, H);
  else
    for (const s of _land) {
      if (s.b[1] < l || s.b[0] > rr || s.b[3] < t || s.b[2] > bb) continue;
      g.beginPath();
      s.R.forEach((p, i) => g[i ? 'lineTo' : 'moveTo']((p[0] - l) * k, (p[1] - t) * k));
      g.closePath();
      g.fill();
      g.stroke();
    }
  // Ni sous une étiquette, ni sous les boutons
  const busy = [[W - 64, H - 170, W, H], ...C.map(c => [c.l - 48, c.t - 36, c.l + 48, c.t + 8])],
    font = getComputedStyle(document.body).fontFamily;
  g.font = `600 12px ${font}`;
  g.textBaseline = 'middle';
  g.lineWidth = 3;
  g.strokeStyle = ink.land;
  let n = 0;
  for (const c of mapTowns().L) {
    if (c.x < l || c.x > rr || c.y < t || c.y > bb) continue;
    const X = (c.x - l) * k,
      Y = (c.y - t) * k,
      w = g.measureText(c.n).width,
      b = [X - 5, Y - 9, X + w + 12, Y + 9];
    if (b[2] > W || busy.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]))
      continue;
    busy.push(b);
    g.fillStyle = ink.town;
    g.beginPath();
    g.arc(X, Y, 2.5, 0, 7);
    g.fill();
    g.strokeText(c.n, X + 7, Y);
    g.fillText(c.n, X + 7, Y);
    if (++n > 13) break;
  }
}

let mapWait = 0;
/** La photo de Plans suit le doigt ; une neuve est demandée quand il s'arrête. */
function mapShot(box, W, H) {
  const img = box.querySelector('img'),
    s = MAP.shot,
    { x, y, k } = MAP,
    dark = mapDark(),
    now = [x - W / 2 / k, y - H / 2 / k, W / k, H / k];
  img.hidden = !s;
  box.querySelector('.mapc').hidden = !s;
  if (s) {
    img.style.width = s.w * k + 'px';
    img.style.height = s.h * k + 'px';
    img.style.transform = `translate(${(s.x - now[0]) * k}px,${(s.y - now[1]) * k}px)`;
  }
  clearTimeout(mapWait);
  if (!phoneCan('map')) return;
  const covers =
    s &&
    s.dark === dark &&
    k / s.k > 0.75 &&
    k / s.k < 1.35 &&
    s.x <= now[0] &&
    s.y <= now[1] &&
    s.x + s.w >= now[0] + now[2] &&
    s.y + s.h >= now[1] + now[3];
  if (covers) return;
  mapWait = setTimeout(async () => {
    const n = ++MAP.n,
      wide = 1.5,
      w = Math.min(1, now[2] * wide),
      h = (w * H) / W,
      at = {
        x: Math.max(0, Math.min(1 - w, x - w / 2)),
        y: Math.max(0, Math.min(1 - h, y - h / 2)),
      };
    try {
      const a = await nativeApp.tell('map', { ...at, w, h, width: w * k, height: h * k, dark });
      if (n !== MAP.n || !a?.image || !(a.w > 0)) return;
      const pic = new Image();
      pic.src = 'data:image/jpeg;base64,' + a.image;
      await pic.decode();
      if (n !== MAP.n || !$('mapB')) return;
      $('mapB').querySelector('img').src = pic.src;
      MAP.shot = { x: a.x, y: a.y, w: a.w, h: a.h, k, dark };
      mapDraw();
    } catch {
      // Sans réseau : le fond dessiné reste
    }
  }, 160);
}

let mapFly = 0;
function mapTo(to) {
  cancelAnimationFrame(mapFly);
  if (RM()) {
    Object.assign(MAP, to);
    return mapDraw();
  }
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
  const p = MAP.P.find(p => p.key === key),
    box = $('mapB');
  renderCarte();
  if (p) mapTo({ x: p.x, y: p.y, k: Math.max(MAP.k, mapFit([p], box.clientWidth, 400).k / 2) });
}
function mapOpenPin(c) {
  buzz(5);
  if (c.P.length === 1) return mapPick(c.P[0].key);
  const box = $('mapB'),
    to = mapFit(c.P, box.clientWidth, box.clientHeight);
  // Dans un même immeuble, zoomer ne sépare plus rien : la liste, elle, le peut
  if (to.k > MAP.k * 1.05) mapTo(to);
  else mapPick(c.P[(c.P.findIndex(p => p.key === MAP.key) + 1) % c.P.length].key);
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
        .map(c => ({ c, d: Math.hypot(Math.max(0, Math.abs(c.l - a.x) - 30), c.t - 18 - a.y) }))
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
      const p = at(e);
      Object.assign(MAP, mapZoom(Math.exp(-e.deltaY / 300), p.x, p.y));
      mapDraw();
    },
    { passive: false },
  );
  new ResizeObserver(() => {
    if (!box.clientWidth) return;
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
  if (d.mc) return mapOpenPin(MAP.C[+d.mc]);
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
    renderCarte();
  } else if ('mplace' in d) mapPlace();
  else if (d.find) findTap(d.find);
  else if (d.findKey) findSheet(d.findKey);
  else if (d.mz) {
    MAP.moved = true;
    const box = $('mapB'),
      [W, H] = [box.clientWidth, box.clientHeight];
    if (+d.mz) return mapTo(mapZoom(+d.mz > 0 ? 2.2 : 1 / 2.2, W / 2, H / 2));
    MAP.all = !MAP.all;
    mapTo(mapFit(MAP.all ? MAP.P : mapHome(MAP.P), W, H));
  }
});
