// Sélecteur : tes catégories fréquentes d'abord, puis celles de ton profil ; le reste en un
// tap ou par la recherche
function catUse() {
  const m = new Map();
  TX.forEach(t => {
    if (t.demo || t.cat === 'a_classer') return;
    m.set(t.cat, (m.get(t.cat) || 0) + (t.userCat ? 3 : 1));
  });
  return m;
}
// Une lettre d'écart tolérée dès 4 lettres, deux dès 8
function presque(a, b) {
  const m = a.length >= 8 ? 2 : 1;
  if (Math.abs(a.length - b.length) > m) return false;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    let lo = i;
    for (let j = 1; j <= b.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      lo = Math.min(lo, c[j]);
    }
    if (lo > m) return false;
    p = c;
  }
  return p[b.length] <= m;
}
// Recherche : nom, mots associés, marque connue (« nike »), famille, puis faute de frappe ;
// les plus utilisées d'abord à égalité
let _cx = null,
  _cxN = 0;
function catFind(q, use = new Map()) {
  if (!_cx || _cxN !== CATS.length + '|' + (S.ucats || []).map(c => c.n).join()) {
    _cxN = CATS.length + '|' + (S.ucats || []).map(c => c.n).join();
    _cx = CATS.filter(c => c[0] !== 'a_classer').map(c => ({
      c,
      n: E.normSearch(c[2]),
      nw: E.normSearch(c[2])
        .split(/[^a-z0-9]+/)
        .filter(Boolean),
      k: E.normSearch(CKW[c[0]] || '')
        .split(/[^a-z0-9]+/)
        .filter(Boolean),
      g: E.normSearch(GROUPS[c[1]][0]).split(/[^a-z0-9]+/),
    }));
  }
  const W = q
    .split(/[^a-z0-9]+/)
    .filter(w => w.length > 1 || /\d/.test(w) || q.length === 1)
    .map(w => (w.length > 5 ? w.replace(/[sx]$/, '') : w));
  if (!W.length) return [];
  let br = '';
  if (q.length >= 3)
    for (const [re, c] of DICT)
      if (re.test(q)) {
        br = c;
        break;
      }
  const sc = x => {
    let t = 0;
    for (const w of W) {
      let b = x.nw[0]?.startsWith(w)
        ? 100
        : x.nw.some(n => n.startsWith(w))
          ? 85
          : x.k.some(n => n === w || n.replace(/[sx]$/, '') === w)
            ? 70
            : x.k.some(n => n.startsWith(w))
              ? 60
              : w.length >= 4 && x.n.includes(w)
                ? 45
                : w.length >= 3 && x.g.some(n => n.startsWith(w))
                  ? 25
                  : 0;
      if (
        !b &&
        w.length >= 4 &&
        [...x.nw, ...x.k].some(n => n.length >= 4 && presque(w, n.replace(/[sx]$/, '')))
      )
        b = 12;
      if (!b) return x.c[0] === br ? 65 : 0;
      t += b;
    }
    return t / W.length + (x.c[0] === br ? 12 : 0);
  };
  let L = _cx.map(x => [x.c, sc(x)]).filter(x => x[1] > 0);
  const mx = Math.max(0, ...L.map(x => x[1]));
  if (mx >= 60) L = L.filter(x => x[1] >= 25);
  return L.sort((a, b) => b[1] - a[1] || (use.get(b[0][0]) || 0) - (use.get(a[0][0]) || 0))
    .slice(0, 24)
    .map(x => x[0]);
}
function catPick(cur, cb, opt = {}) {
  const use = catUse(),
    inc = !!opt.inc;
  let G = null,
    all = false,
    allG = false;
  const fit = c => c[0] !== 'a_classer' && (inc || G ? true : c[1] !== 'revenus' || c[0] === cur);
  const vis = c => use.has(c[0]) || c[0] === cur || c[3] || (CORE.has(c[0]) && profOk(c[0]));
  const btn = c =>
    `<button data-pc="${c[0]}" aria-pressed="${c[0] === cur}">${cic(c[0])}${esc(c[2])}</button>`;
  const gu = {};
  CATS.forEach(c => {
    gu[c[1]] = (gu[c[1]] || 0) + (use.get(c[0]) || 0);
  });
  const grid = q => {
    if (q) {
      const L = catFind(q, use),
        ex = CATS.some(c => E.normSearch(c[2]) === q),
        raw = $('pcq').value.trim();
      return `${L.length ? `<div class="pgrid">${L.map(btn).join('')}</div>` : ''}${ex ? '' : `<button class="soft" data-pcmk style="width:100%;margin-top:${L.length ? 4 : 12}px"><svg class="i" style="vertical-align:-4px"><use href="#i-plus"/></svg> Créer « ${esc(cap(raw).slice(0, 40))} »</button>`}`;
    }
    if (G) {
      const cs = CATS.filter(c => c[1] === G && c[0] !== 'a_classer'),
        sh2 = all ? cs : cs.filter(c => vis(c) || profOk(c[0])).sort((a, b) => vis(b) - vis(a)),
        hid = cs.length - sh2.length;
      return `<button class="pgback" data-pgb><svg class="i"><use href="#i-l"/></svg>${icon(G, 's')}<b>${esc(GROUPS[G][0])}</b></button><div class="pgrid">${(sh2.length ? sh2 : cs).map(btn).join('')}</div>${hid && sh2.length ? `<button class="ghost" data-pcall style="width:100%;margin-top:8px">Plus (+${hid})</button>` : ''}<button class="soft" data-pcnew style="width:100%;margin-top:10px"><svg class="i" style="vertical-align:-4px"><use href="#i-plus"/></svg> Nouvelle catégorie</button>`;
    }
    const top = [...use.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(x => CATS.find(c => c[0] === x[0]))
      .filter(
        c => c && fit(c) && (inc ? ['revenus', 'transferts'].includes(c[1]) : c[1] !== 'revenus'),
      )
      .slice(0, 6);
    if (cur && CAT[cur] && cur !== 'a_classer' && !top.some(c => c[0] === cur))
      top.unshift(CATS.find(c => c[0] === cur));
    const order = Object.keys(GROUPS)
      .filter(g => g !== 'a_classer' && (inc || g !== 'revenus' || true))
      .sort(
        (a, b) =>
          (inc ? (b === 'revenus') - (a === 'revenus') : (a === 'revenus') - (b === 'revenus')) ||
          (gu[b] || 0) - (gu[a] || 0),
      );
    return `${top.length ? `<div class="pg">Les tiennes</div><div class="pgrid">${top.slice(0, 6).map(btn).join('')}</div>` : ''}<div class="pg">Toutes</div><div class="ggrid">${order
      .filter(g => allG || CATS.some(c => c[1] === g && vis(c)))
      .map(g => `<button data-pgo="${g}">${icon(g)}<span>${esc(GROUPS[g][0])}</span></button>`)
      .join(
        '',
      )}</div>${!allG && order.some(g => !CATS.some(c => c[1] === g && vis(c))) ? `<button class="ghost" data-pgmore style="width:100%;margin-top:8px">Autres groupes (+${order.filter(g => !CATS.some(c => c[1] === g && vis(c))).length})</button>` : ''}<button class="soft" data-pcnew style="width:100%;margin-top:12px"><svg class="i" style="vertical-align:-4px"><use href="#i-plus"/></svg> Nouvelle catégorie</button>`;
  };
  openSheet(
    `${HEAD(esc(opt.title || 'Choisir une catégorie'))}<label class="srch" style="display:block;margin-bottom:4px"><svg class="i"><use href="#i-search"/></svg><span class="sr">Chercher</span><input id="pcq" placeholder="Chercher une catégorie" autocomplete="off"></label><div id="pcg">${grid('')}</div>`,
    'Catégorie',
  );
  $('pcq').onkeydown = e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      $('pcg').querySelector('[data-pc]')?.click();
    }
  };
  $('pcq').oninput = e => ($('pcg').innerHTML = grid(E.normSearch(e.target.value)));
  $('pcg').onclick = e => {
    const go = e.target.closest('[data-pgo]');
    if (go) {
      G = go.dataset.pgo;
      all = false;
      $('pcg').innerHTML = grid('');
      return;
    }
    if (e.target.closest('[data-pgmore]')) {
      allG = true;
      $('pcg').innerHTML = grid('');
      return;
    }
    if (e.target.closest('[data-pgb]')) {
      G = null;
      $('pcg').innerHTML = grid('');
      return;
    }
    if (e.target.closest('[data-pcall]')) {
      all = true;
      $('pcg').innerHTML = grid('');
      return;
    }
    if (e.target.closest('[data-pcnew]')) {
      newCatSheet(id => cb(id), G || undefined);
      return;
    }
    if (e.target.closest('[data-pcmk]')) {
      const v = cap($('pcq').value.trim()),
        b0 = catFind(E.normSearch(v), use)[0];
      newCatSheet(id => cb(id), G || b0?.[1]);
      const n = sh.querySelector('#ncN');
      if (n) n.value = v.slice(0, 40);
      return;
    }
    const b = e.target.closest('[data-pc]');
    if (b) {
      closeSheet(true);
      cb(b.dataset.pc);
    }
  };
}
