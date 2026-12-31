// Toi : ce que ton argent dit de toi. Les commerçants à l'échelle, le défi, la semaine, les manies.
const FRAC = [
  [0.88, 'Presque tout', 'm'],
  [0.7, 'Les trois quarts', 'p'],
  [0.58, 'Les deux tiers', 'p'],
  [0.42, 'La moitié', 'f'],
  [0.29, 'Un tiers', 'm'],
  [0.22, 'Un quart', 'm'],
  [0.17, 'Un cinquième', 'm'],
  [0, 'Un dixième', 'm'],
];
const LIFE = {
  transport: 'en trajets',
  abo: 'en abonnements',
  shopping: 'en shopping',
  loisirs: 'en loisirs',
  sante: 'dans ta santé',
  ecole: "à l'école",
  sport: 'dans le sport',
  logement: 'dans ton logement',
  maison: 'dans la maison',
  famille: 'pour ta famille',
  business: 'dans ton business',
  travail: 'au travail',
};
function lifeLine(sp) {
  const [g, v] = Object.entries(sp.m)
    .filter(x => x[0] !== 'a_classer' && x[0] !== 'divers')
    .sort((a, b) => b[1] - a[1])[0] || [''];
  if (!g || !sp.tot) return '';
  const [, w, k] = FRAC.find(x => v / sp.tot >= x[0]),
    pp = { bouffe: 'mangé', soiree: 'bu' }[g];
  if (pp) return `${w}, tu ${k === 'p' ? 'les as' : "l'as"} ${pp}${{ m: '', f: 'e', p: 's' }[k]}.`;
  return `${w} ${k === 'p' ? 'partent' : 'part'} ${LIFE[g] || `en ${GROUPS[g][0].toLowerCase()}`}.`;
}
const defiWho = d => {
  const n = d.c ? (d.c.startsWith('g:') ? GROUPS[d.c.slice(2)]?.[0] : CAT[d.c]?.n) || '' : '';
  return (n.charAt(0).toLowerCase() + n.slice(1)).split(',')[0];
};
function defiStart(o) {
  const t = mToday(),
    // Déjà craqué aujourd'hui : le défi part demain, sinon il serait perdu d'avance.
    late = !o.max && inR(t, t + 'T99').some(x => defiHit(o, x)),
    d = {
      id: 'd' + Date.now().toString(36),
      c: o.c || '',
      n: o.n || 7,
      a: late ? ymd(addD(E.pYMD(t), 1)) : t,
      ...(o.max && { max: o.max }),
    };
  if ((S.defis || []).some(x => !x.end && x.c === d.c && defiState(x).k === 'cours'))
    return toast('Ce défi est déjà lancé');
  (S.defis || (S.defis = [])).push(d);
  save();
  buzz([6, 30, 10]);
  if (late) toast(`${defiName(d)} commence demain`);
  if (view === 'toi') render();
  else goTo('toi');
}
function defiHTML(d) {
  const s = defiState(d),
    today = mToday(),
    N = +d.n,
    hit = new Set(s.L.map(t => t.d.slice(0, 10))),
    cells = Array.from({ length: N }, (_, i) => {
      const k = ymd(addD(E.pYMD(d.a), i)),
        lost = !d.max && hit.has(k);
      return `<i class="${lost ? 'ko' : k <= today && !(s.k === 'raté' && s.by && k > s.by.d) ? 'ok' : ''}${k === today ? ' t' : ''}"></i>`;
    }).join(''),
    say = {
      cours: d.max
        ? `${f0(Math.max(0, d.max - s.spent))} à tenir, ${s.left ? `encore ${s.left} jour${s.left > 1 ? 's' : ''}` : 'dernier jour'}`
        : s.day
          ? `Jour ${s.day}, ${s.left ? `encore ${s.left}` : 'le dernier'}`
          : 'Ça commence demain',
      attente: 'Fini. Importe ton relevé pour savoir si tu as gagné',
      gagné: "Gagné, relevé à l'appui",
      raté: s.by ? `Perdu le ${dShort(s.by.d)}, ${disp(s.by)}, ${fm(-s.by.amt)}` : 'Perdu',
    }[s.k];
  return `<div class="dfi ${s.k === 'raté' ? 'bad' : ''}"><div class="dfh"><h2>${esc(defiName(d))}</h2></div><div class="dfc" style="--n:${N}">${cells}</div><p>${esc(say)}.</p><div class="acts">${s.k === 'cours' ? `<button class="lnk" data-dfx="${esc(d.id)}">Abandonner</button>` : s.k === 'attente' ? '<button class="cta" data-act="import">Importer</button>' : `<button class="cta" data-dfr="${esc(d.id)}">Refaire</button><button class="cta alt" data-dfx="${esc(d.id)}">Ranger</button>`}</div></div>`;
}
let wkOff = 0;
const DLET = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
function weekHTML() {
  const w = weekData(wkOff),
    top = Math.max(...w.days.map(d => d.v), 1),
    today = mToday(),
    dif = w.avg != null && (wkOff < 0 || w.tot > w.avg) ? w.tot - w.avg : null;
  return `<div class="bh2"><h2>${wkOff ? (wkOff === -1 ? 'La semaine dernière' : `Semaine du ${esc(dShort(w.a))}`) : 'Ta semaine'}</h2><span><button class="nb ic1" data-wk="-1" aria-label="Semaine précédente" ${w.a <= firstDate().slice(0, 10) ? 'disabled' : ''}>${svgI('i-l', 20)}</button><button class="nb ic1" data-wk="1" aria-label="Semaine suivante" ${wkOff ? '' : 'disabled'}>${svgI('i-r', 20)}</button></span></div>
  <p class="wks"><b class="num">${bigN(w.tot)}</b><span>${dif != null && Math.abs(dif) >= 100 ? `${esc(f0(Math.abs(dif)))} de ${dif > 0 ? 'plus' : 'moins'} que d'habitude` : w.avg != null ? `d'habitude ${esc(f0(w.avg))}` : ''}${w.top[0] ? `<br><span class="mut">surtout ${esc(w.top[0].name)}, ${esc(f0(w.top[0].v))}</span>` : ''}</span></p>
  <div class="wkb">${w.days.map((d, i) => `<button data-wday="${d.k}" ${d.k > today ? 'disabled' : ''} class="${d.k === today ? 't' : ''}" aria-label="${esc(dLong(d.k))}, ${esc(fm(d.v))}"><b>${d.v ? esc(f0(d.v).replace(/\s*€/, '')) : ''}</b><i style="height:${d.v ? Math.max(4, Math.round((84 * d.v) / top)) : 3}px" class="${d.v ? 'gui' : 'z'}"></i><small>${DLET[i]}</small></button>`).join('')}</div>`;
}
function renderYou() {
  const v = $('v-toi'),
    now = new Date(),
    L = inR(dkey(addD(now, -89)), dkey(now) + 'T99').filter(t => t.amt < 0 && !isTr(t.cat)),
    sp = spendBy(L),
    by = {};
  L.forEach(t => {
    const k = disp(t),
      x = (by[k] = by[k] || { v: 0, n: 0, cat: t.cat });
    x.v += spendBy([t]).tot;
    x.n++;
  });
  const M = Object.entries(by)
      .filter(x => x[1].v > 0)
      .map(([k, m]) => ({
        k,
        v: m.v,
        name: k,
        sub: `${m.n} fois`,
        icon: catI(m.cat, 22),
        c: 'spent gui',
        page: pageOf('fiche', k),
        say: `${k}, ${fm(m.v)}, ${m.n} fois`,
      })),
    defis = (S.defis || []).filter(d => !d.end),
    ideas = defiIdeas().slice(0, 3),
    hab = habits().slice(0, 3),
    y = now.getMonth() ? now.getFullYear() : now.getFullYear() - 1,
    held = S.held.length,
    W = wallet(),
    pm = period(-1),
    days = coverage(dkey(addD(now, -89)), dkey(now)).days,
    had = (a, b) => inR(a, b).some(t => t.amt < 0 && !isTr(t.cat)),
    recM = had(pm.as, ymd(addD(pm.b, -1)) + 'T99'),
    recY = had(`${y}-01-01`, `${y}-12-31T99`),
    row = (a, ic, name, val = '', cls = '') =>
      `<${a.startsWith('href') ? 'a' : 'button'} class="lrow" ${a}>${svgI(ic, 22)}<span class="sp"><b>${esc(name)}</b></span>${val ? `<span class="mut ${cls}">${esc(val)}</span>` : ''}${svgI('i-r', 18)}</${a.startsWith('href') ? 'a' : 'button'}>`;
  v.innerHTML = `${headB('', `<a class="nb box ic1" href="#reglages" aria-label="Réglages">${svgI('i-gear', 22)}</a>`)}
  <h1 class="life">${esc(lifeLine(sp) || 'Importe un relevé, on fera connaissance.')}</h1>
  ${sp.tot ? `<p class="mut lfs">${esc(f0(sp.tot))} ${days >= 85 ? 'en trois mois' : days > 1 ? `en ${days} jours` : "aujourd'hui"}, chez ${M.length} commerçant${M.length > 1 ? 's' : ''}</p><div class="psurf" id="yS"></div>` : ''}
  ${defis.map(defiHTML).join('')}
  ${ideas.length ? `<div class="bh2"><h2>${defis.length ? 'Un autre défi' : 'Un défi ?'}</h2></div>${ideas.map((d, i) => `<button class="lrow" data-dfn="${i}">${d.c ? catI(d.c, 22) : svgI('i-target', 22)}<span class="sp"><b>${esc(defiName(d))}</b></span><b class="num pos">+${esc(f0(d.gain))}</b>${svgI('i-r', 18)}</button>`).join('')}` : ''}
  ${TX.length ? weekHTML() : ''}
  ${hab.length ? `<div class="bh2"><h2>Tes manies</h2><button class="nb" data-hall>Tout${svgI('i-r', 18)}</button></div>${hab.map(h => `<button class="man" data-page="${pageOf('fiche', h.name)}"><b>${esc(h.name)}</b><span>${h.n} fois en trois mois${h.day ? `, surtout le ${h.day}` : ''}${h.min !== h.max ? `, de ${esc(f0(h.min))} à ${esc(f0(h.max))}` : ''}</span></button>`).join('')}` : ''}
  ${recM || recY ? `<div class="reca">${recM ? `<button class="rc1 rose" data-act="month"><small>Ton mois</small><b>${esc(cap(periodName(pm)))}</b></button>` : ''}${recY ? `<button class="rc2 rose" data-act="wrapy" data-y="${y}"><small>Ton année</small><b class="num">${y}</b></button>` : ''}</div>` : ''}
  ${canQ() || S.asks?.length ? `<div class="bh2"><h2>Tes questions</h2>${canQ() ? `<button class="nb" data-act="write">Demander${svgI('i-r', 18)}</button>` : ''}</div>${askRows(3)}` : ''}
  <div class="bh2"><h2>Le reste</h2></div>
  ${row('data-act="quiz"', 'i-eye', 'Devine tes dépenses')}
  ${row('href="#carte"', 'i-map', 'Carte')}
  ${row('href="#analyse"', 'i-chart', 'Analyse')}
  ${row('data-act="cash"', 'g-cash', 'Espèces', W.on ? f0(W.bal) : '')}
  ${row('href="#imports"', 'i-in', 'Imports', held ? `${held} à vérifier` : '', held ? 'hi' : '')}
  ${row('href="#reglages/voyages"', 'i-pin', 'Voyages', trips().length ? String(trips().length) : '')}
  ${row('href="#reglages"', 'i-gear', 'Réglages')}`;
  v._ideas = ideas;
  const box = $('yS');
  if (box) {
    const WW = box.clientWidth,
      H = M.length < 4 ? 220 : 340;
    box.style.height = H + 'px';
    const top = M.sort((a, b) => b.v - a.v).slice(0, 8),
      rest = M.slice(8),
      rv = rest.reduce((a, p) => a + p.v, 0);
    if (rest.length)
      top.push({
        k: '+',
        v: rv,
        name: rest.length > 1 ? `${rest.length} autres` : 'un autre',
        c: 'spent',
        act: 'yall',
        say: `Le reste des commerçants, ${fm(rv)}`,
      });
    pieces(
      box,
      layout(top, WW, H).map(p => ({ ...p, html: tileHTML(p, 46) })),
    );
  }
}
$('v-toi').addEventListener('click', e => {
  const q = s => e.target.closest(s);
  let b;
  if ((b = q('[data-dfn]'))) defiStart($('v-toi')._ideas[+b.dataset.dfn]);
  else if ((b = q('[data-dfx]')) || (b = q('[data-dfr]'))) {
    const d = S.defis.find(x => x.id === (b.dataset.dfx || b.dataset.dfr));
    d.end = mToday();
    save();
    if (b.dataset.dfr) defiStart(d);
    else {
      render();
      toast('Défi rangé', {
        label: 'Annuler',
        fn: () => {
          delete d.end;
          save();
          render();
        },
      });
    }
  } else if ((b = q('[data-wk]'))) {
    wkOff = Math.min(0, wkOff + +b.dataset.wk);
    const y = scrollY;
    renderYou();
    scrollTo(0, y);
  } else if ((b = q('[data-wday]'))) {
    mDay = b.dataset.wday === mToday() ? '' : b.dataset.wday;
    goTo('mois');
  } else if (q('[data-hall]')) {
    anaTab = 'habitudes';
    goTo('analyse');
  } else if (q('[data-act=yall]')) showList({ period: '90', type: 'out', sort: 'ad' });
});

// Trier : un billet à la fois, sur fond plein. À droite c'est bon, à gauche on choisit.
let triSkip = new Set();
function renderSort(L) {
  const v = $('v-trier'),
    cnt = {},
    first = {};
  L.forEach(t => {
    const k = nameKey(t);
    cnt[k] = (cnt[k] || 0) + 1;
    first[k] = first[k] || t;
  });
  const keys = Object.keys(first),
    order = [...keys.filter(k => !triSkip.has(k)), ...keys.filter(k => triSkip.has(k))],
    t = first[order[0]],
    n = cnt[order[0]],
    p = proposed(t),
    id = esc(t.id),
    tot = L.filter(o => nameKey(o) === order[0]).reduce((x, o) => x + o.amt, 0),
    raw = pretty(t.lbl || ''),
    // Toujours de quoi choisir : ce qui est probable, puis ce que tu utilises le plus
    pick = [...new Set([...quickFor(t), ...recentCats(), 'courses', 'fastfood', 'divers'])]
      .filter(
        c =>
          c &&
          c !== p &&
          CAT[c] &&
          c !== 'a_classer' &&
          (t.amt > 0 ? grp(c) === 'revenus' || grp(c) === 'transferts' : grp(c) !== 'revenus'),
      )
      .slice(0, 4),
    nm = disp(t),
    nProp = L.filter(proposed).length;
  v.innerHTML = `<div class="tc note rose ${triBusy && !t.aiAt ? 'scan' : ''}" data-id="${id}"><button class="nto" data-open="${id}"><span class="ntd">${esc(cap(dLong(t.d)))}${n > 1 ? `, ${n} fois` : ''}</span><b class="ntn" style="font-size:${nm.length > 22 ? 24 : nm.length > 13 ? 31 : 40}px">${esc(nm)}</b>${raw && raw.toLowerCase() !== nm.toLowerCase() ? `<span class="ntl">${esc(raw)}</span>` : ''}<span class="num nta ${t.amt > 0 ? 'pos' : ''}">${n > 1 ? bigF(Math.abs(tot)) : bigF(Math.abs(t.amt))}</span>${t.ai?.what ? `<span class="ntl">${esc(t.ai.what)}</span>` : ''}</button></div>
  ${p ? `<button class="cta ntk" data-ok="${id}">${catI(p, 26)}<span class="sp">${esc(CAT[p].n)}<small>${esc(srcLbl(t) || 'Supposition')}</small></span>${svgI('i-check', 26)}</button>` : ''}
  <div class="nts">${pick.map(c => `<button data-pick="${id}|${c}">${catI(c, 26)}<b>${esc(CAT[c].n.split(',')[0])}</b></button>`).join('')}</div>
  <div class="ntm"><button data-more="${id}">Autre</button>${t.amt < 0 ? `<a href="${esc(webQ(t))}" target="_blank" rel="noopener">Web</a>` : ''}${order.length > 1 ? `<button data-skip="${esc(order[0])}">Plus tard</button>` : ''}</div>
  <div class="ntx">${aiBox(L)}${linkChip()}${ansBtn()}${audBtn()}${nProp > 1 ? `<button class="audb" id="triAll">${svgI('i-check', 22)}<span class="sp"><b>Valider les ${nProp} propositions</b></span></button>` : ''}</div>
  ${
    order.length > 1
      ? `<h2 class="nth">Ensuite</h2><div class="ntq">${order
          .slice(1, 30)
          .map(
            k =>
              `<button data-first="${esc(k)}"><span class="sp">${esc(disp(first[k]))}${cnt[k] > 1 ? ` ×${cnt[k]}` : ''}</span><b class="num">${esc(fm(Math.abs(first[k].amt)))}</b></button>`,
          )
          .join('')}${order.length > 30 ? `<p>et ${order.length - 30} autres</p>` : ''}</div>`
      : ''
  }`;
  $('title').textContent = `${L.length} à trier`;
}
$('v-trier').addEventListener('click', e => {
  const b = e.target.closest('[data-skip],[data-first]');
  if (!b) return;
  if (b.dataset.skip) {
    triSkip.delete(b.dataset.skip);
    triSkip.add(b.dataset.skip);
  } else {
    const k = b.dataset.first,
      keys = [...new Set(triList().map(nameKey))];
    triSkip = new Set(keys.slice(0, keys.indexOf(k)));
  }
  buzz(4);
  renderTriage();
  scrollTo(0, 0);
});
