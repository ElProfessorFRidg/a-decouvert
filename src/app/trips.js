// Voyages : repérés tout seuls, corrigeables, ajoutés à la main
// S.trips : ceux que tu as confirmés ou dits à Claude ; S.tripNo : les repérages refusés
let _tpK = '',
  _tpV = [];
function trips() {
  if (demo) return [];
  const k =
    TX.length +
    '|' +
    (S.updatedAt || 0) +
    '|' +
    (S.trips || []).length +
    '|' +
    (S.tripNo || []).length;
  if (_tpK === k) return _tpV;
  const mine = (S.trips || []).map(x => ({ ...x, mine: true })),
    hit = (a, b) => a.from <= b.to && b.from <= a.to;
  const auto = E.trips(
    TX.filter(t => !t.demo && !isCash(t) && t.amt < 0).map(t => ({
      id: t.id,
      d: E.effDate(t),
      lbl: placeLbl(t),
      amt: t.amt,
      m: mkey(t),
    })),
  ).filter(
    a => !mine.some(x => hit(a, x)) && !(S.tripNo || []).some(x => x.key === a.key && hit(a, x)),
  );
  _tpK = k;
  return (_tpV = [...mine, ...auto].sort((a, b) => b.from.localeCompare(a.from)));
}
// Le voyage d'une opération : jamais pour un achat situé chez toi, un site en ligne, un
// virement ou un prélèvement
function tripOf(t) {
  if (
    !t ||
    isCash(t) ||
    E.isOnline(t.lbl) ||
    /^(vir|prlv|virement|prelevement)\b/i.test(E.stripAcc(t.lbl || ''))
  )
    return null;
  const d = E.effDate(t),
    L = trips().filter(x => d >= x.from && d <= x.to);
  if (!L.length) return null;
  const p = E.placeOf(placeLbl(t));
  if (p) {
    const h = L.find(x => x.key === p.key);
    if (h) return h;
    if (p.key === homeKey()) return null;
  }
  return L[0];
}
// Ta région : celle où tu paies le plus souvent
let _hk = '',
  _hv = null;
function homeKey() {
  const k = TX.length + '';
  if (_hk === k) return _hv;
  const c = {};
  TX.forEach(o => {
    const p = o.amt < 0 && !o.demo && E.placeOf(placeLbl(o));
    if (p && p.key.startsWith('FR-')) c[p.key] = (c[p.key] || 0) + 1;
  });
  _hk = k;
  return (_hv = Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] || null);
}
const tripName = x =>
    x.place +
    (x.country && x.country !== x.place && x.country !== 'France' && !x.place.includes(x.country)
      ? ' (' + x.country + ')'
      : ''),
  tripDates = x => (x.from === x.to ? dShort(x.from) : dShort(x.from) + ' → ' + dShort(x.to));
function tripCtx(t) {
  const x = tripOf(t);
  if (!x) return '';
  return `${x.day ? 'journée' : 'en voyage'} à ${tripName(x)}${(x.places || []).length > 1 ? ', aussi ' + x.places.slice(1).join(', ') : ''} ${x.from === x.to ? 'le ' + x.from : 'du ' + x.from + ' au ' + x.to} (${x.mine ? "confirmé par l'utilisateur" : 'déduit de ' + x.n + ' paiements sur place'})`;
}
// Dates probables autour d'une opération : les jours voisins sans achat près de chez toi
function tripGuess(t) {
  const d0 = E.effDate(t),
    home = homeKey(),
    H = new Set(),
    A = new Set();
  TX.forEach(o => {
    if (o.amt >= 0 || isCash(o) || E.payKind(o.lbl) === 'other') return;
    const d = E.effDate(o);
    A.add(d);
    if (home && E.placeOf(placeLbl(o))?.key === home) H.add(d);
  });
  const at = n => dkey(addD(E.pYMD(d0), n)),
    go = s => {
      let last = 0;
      for (let i = 1; i <= 10; i++) {
        const d = at(i * s);
        if (H.has(d)) break;
        if (A.has(d)) last = i;
      }
      return at(last * s);
    };
  return home ? { from: go(-1), to: go(1) } : { from: d0, to: d0 };
}
const tripTodo = x =>
  TX.filter(
    t =>
      t.amt < 0 &&
      !t.userCat &&
      !t.demo &&
      toCheck(t) &&
      E.effDate(t) >= x.from &&
      E.effDate(t) <= x.to &&
      recatOk(t) &&
      tripOf(t),
  );
let tripBusy = false;
async function tripRedo(x) {
  const L = tripTodo(x).slice(0, 40);
  if (!L.length || tripBusy || !sample) return;
  tripBusy = true;
  toast(`Claude revoit ${L.length} opération${L.length > 1 ? 's' : ''}…`);
  try {
    L.forEach(t => {
      if (t.ai && t.ai.conf < 0.85) delete t.ai.conf;
    });
    await aiInvestigate(L, { cache: false });
    save();
    render();
    detRefresh();
    const n = L.filter(t => t.ai?.cat && t.ai.conf != null).length;
    toast(
      n ? `${n} proposition${n > 1 ? 's' : ''} de Claude` : 'Rien de sûr trouvé',
      n ? { label: 'Voir', fn: () => (location.hash = '#trier') } : undefined,
    );
  } catch (e) {
    aiFail(e, () => tripRedo(x));
  } finally {
    tripBusy = false;
  }
}
function tripSheet(x, o = {}) {
  const isNew = !x.id && !x.key,
    place = x.place || '';
  openSheet(
    `${HEAD(isNew || o.add ? 'Ajouter un voyage' : 'Voyage')}<label class="f" for="tpP">Lieu</label><input id="tpP" value="${esc(tripName({ ...x, place }))}" placeholder="Rome, Italie" autocomplete="off" maxlength="60"><div class="g2"><div><label class="f" for="tpA">Du</label><input id="tpA" type="date" value="${esc(x.from || '')}"></div><div><label class="f" for="tpB">Au</label><input id="tpB" type="date" value="${esc(x.to || '')}"></div></div><div id="tpN"></div><div class="sfoot">${isNew || o.add ? '<button data-close>Annuler</button>' : `<button class="dan" id="tpX">${x.mine ? 'Supprimer' : 'Pas un voyage'}</button>`}<button class="pri" id="tpOk">Enregistrer</button></div>`,
    'Voyage',
  );
  const rd = () => ({ from: $('tpA').value, to: $('tpB').value }),
    draw = () => {
      const r = rd(),
        L =
          r.from && r.to && r.from <= r.to
            ? TX.filter(
                t =>
                  t.amt < 0 &&
                  !t.demo &&
                  E.effDate(t) >= r.from &&
                  E.effDate(t) <= r.to &&
                  E.payKind(t.lbl) !== 'other',
              )
            : [];
      $('tpN').innerHTML = L.length
        ? `<div class="rl" style="margin-top:12px"><span>${L.length} paiement${L.length > 1 ? 's' : ''} pendant ces dates</span><b class="tn">${esc(fm(-L.reduce((a, t) => a + t.amt, 0)))}</b></div>`
        : '';
    };
  $('tpA').onchange = () => {
    if (!$('tpB').value || $('tpB').value < $('tpA').value) $('tpB').value = $('tpA').value;
    draw();
  };
  $('tpB').onchange = draw;
  draw();
  const done = () => {
    _tpK = '';
    save();
    closeSheet(true);
    render();
    detRefresh();
  };
  $('tpOk').onclick = () => {
    const p = $('tpP').value.trim().replace(/[<>|]/g, '').slice(0, 60),
      r = rd();
    if (
      wrong(
        ['tpP', !p, 'Écris une ville ou un pays'],
        ['tpA', !r.from, 'Choisis le jour du départ'],
        [
          'tpB',
          !r.to || r.to < r.from || E.dayDiff(r.to, r.from) > 120,
          !r.to
            ? 'Choisis le jour du retour'
            : r.to < r.from
              ? 'Le retour est avant le départ'
              : 'Un voyage dure 120 jours au plus',
        ],
      )
    )
      return;
    const same =
        p === tripName(x) ? { place: x.place, country: x.country, places: x.places } : { place: p },
      n = {
        id: x.id || 'v' + Date.now().toString(36),
        ...same,
        from: r.from,
        to: r.to,
        home: x.home || null,
        at: Date.now(),
      };
    S.trips = [...(S.trips || []).filter(q => q.id !== n.id), n];
    done();
    const td = sample && S.ia !== false ? tripTodo(n).length : 0;
    toast(
      'Voyage enregistré',
      td
        ? { label: `Revoir ${td} opération${td > 1 ? 's' : ''}`, fn: () => tripRedo(n) }
        : undefined,
    );
  };
  $('tpX') &&
    ($('tpX').onclick = () => {
      if (x.mine) S.trips = (S.trips || []).filter(q => q.id !== x.id);
      else
        S.tripNo = [
          ...(S.tripNo || []),
          { id: x.key + x.from, key: x.key, from: x.from, to: x.to },
        ];
      const undo = x.mine
        ? () => {
            const { mine, ...q } = x;
            S.trips = [...(S.trips || []), q];
          }
        : () => {
            S.tripNo = S.tripNo.slice(0, -1);
          };
      done();
      toast(x.mine ? 'Voyage supprimé' : 'Noté, pas un voyage', {
        label: 'Annuler',
        fn: () => {
          undo();
          done();
        },
      });
    });
}
function tripsCard() {
  const L = trips();
  return `<div class="card" id="tripC" style="margin-top:12px"><div class="row" style="flex-wrap:nowrap"><b class="sp">${L.length ? `${L.length} voyage${L.length > 1 ? 's' : ''}` : 'Aucun voyage'}</b><button class="soft" data-trip="+"><svg class="i" style="vertical-align:-4px"><use href="#i-plus"/></svg> Ajouter</button></div>${L.slice(
    0,
    12,
  )
    .map(
      (x, i) =>
        `<button class="hab" data-trip="${i}"><span class="ic s" style="--c:var(--acc)"><svg><use href="#i-pin"/></svg></span><span class="sp"><b>${esc(tripName(x))}</b><small>${esc(tripDates(x))}${x.mine ? '' : ' · repéré, ' + x.n + ' paiements'}</small></span><svg class="i"><use href="#i-r"/></svg></button>`,
    )
    .join('')}</div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-trip]');
  if (!b) return;
  const k = b.dataset.trip;
  if (k === '+') {
    tripSheet({}, { add: true });
    return;
  }
  if (k === 'op') {
    const x = tripOf(BYID.get(detId));
    if (x) tripSheet(x);
    return;
  }
  const x = trips()[+k];
  if (x) tripSheet(x);
});
const WD = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
function momentOf(h) {
  return h < 5
    ? 'nuit'
    : h < 11
      ? 'matin'
      : h < 14
        ? 'midi'
        : h < 18
          ? 'après-midi'
          : h < 22
            ? 'soir'
            : 'nuit';
}
function ctxOf(t) {
  const ed = E.effDate(t),
    d = E.pYMD(ed),
    wd = d.getDay(),
    hm = t.noTime ? null : t.d.slice(11, 16),
    h = hm ? +hm.slice(0, 2) : null;
  let s = `${WD[wd]} ${ed.slice(8, 10)}/${ed.slice(5, 7)}`;
  s += hm ? ` · ${momentOf(h)} ${hm}` : ' · heure inconnue';
  if (wd === 0 || wd === 6 || (wd === 5 && h != null && h >= 18)) s += ' · week-end';
  const same = TX.filter(
    o =>
      o !== t &&
      !o.demo &&
      E.effDate(o) === ed &&
      o.amt < 0 &&
      o.cat !== 'a_classer' &&
      (o.userCat || (o.conf || 0) >= 0.8),
  )
    .slice(0, 3)
    .map(o => `${aiLabel(o)} (${CAT[o.cat]?.n || ''}${o.noTime ? '' : ' ' + o.d.slice(11, 16)})`);
  const k = mkey(t),
    hist = TX.filter(o => mkey(o) === k && !o.demo);
  let hs = '';
  if (hist.length > 1) {
    const am = hist.map(o => Math.abs(o.amt)).sort((a, b) => a - b),
      days = {};
    hist.forEach(o => {
      let wd2 = E.pYMD(E.effDate(o)).getDay();
      if (!o.noTime && +o.d.slice(11, 13) < 6) wd2 = (wd2 + 6) % 7;
      const w = WD[wd2];
      days[w] = (days[w] || 0) + 1;
    });
    const top = Object.entries(days).sort((a, b) => b[1] - a[1])[0];
    const hb = hourBand(hist.filter(o => !o.noTime).map(o => +o.d.slice(11, 13)));
    hs = `vu ${hist.length} fois, ${(am[am.length >> 1] / 100).toFixed(2)} € en général${top[1] >= Math.max(2, hist.length * 0.6) ? ', surtout le ' + top[0] + (hist.some(o => !o.noTime && +o.d.slice(11, 13) < 6) ? ' soir' : '') : ''}${hb ? ", payé d'habitude " + hb : ''}`;
  }
  if (hm) {
    const night = x => {
        const d = new Date(E.pYMD(E.effDate(x)));
        if (!x.noTime && +x.d.slice(11, 13) < 6) d.setDate(d.getDate() - 1);
        return d.toDateString();
      },
      n = hist.filter(o => o !== t && !o.noTime && night(o) === night(t)).length;
    if (n) hs += (hs ? ', ' : '') + `${n + 1} paiements ici cette nuit-là`;
    if (h < 6) s += ` (soirée du ${WD[(wd + 6) % 7]})`;
  }
  {
    const I = interOf(t),
      n = nmSafe(t);
    if (n) s = `NOM DONNÉ PAR L'UTILISATEUR : ${n} | ` + s;
    if (I)
      s =
        (I.blind && !n
          ? `${I.n} n'est qu'un intermédiaire (${I.d}), bénéficiaire NON INDIQUÉ | `
          : I.blind
            ? `payé via ${I.n} | `
            : `payé via ${I.n}, bénéficiaire : ${I.rest} | `) + s;
  }
  return [
    s,
    placeSaid(t),
    placeCtx(t),
    tripCtx(t),
    t.hint ? "précision de l'utilisateur : " + hintSan(t) : '',
    same.length ? 'même jour : ' + same.join(', ') : '',
    hs,
    t.bc ? 'banque : ' + E.stripAcc(t.bc).slice(0, 40) : '',
  ]
    .filter(Boolean)
    .join(' | ');
}
