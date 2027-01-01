// Ce qui va se passer, jour par jour : prélèvements, paies, achats prévus et dépenses courantes.

// Ce qui quitte vraiment la banque : un achat en espèces n'y passe pas, le retrait si. Un ami qui
// rend en liquide laisse la dépense entière sur la carte.
function bankOut(L) {
  if (S.bal?.acct === 'cash') return spendBy(L.filter(isCash)).tot;
  return L.reduce((v, t) => {
    if (t.cat === 'retrait') return v - (isCash(t) ? 0 : t.amt);
    if (t.amt >= 0 || isTr(t.cat)) return v;
    const cross = (t.refundedBy || []).reduce((x, id) => {
      const r = BYID.get(id);
      return x + (r && isCash(r) !== isCash(t) ? allocOf(r).get(t.id) || 0 : 0);
    }, 0);
    return v + (isCash(t) ? -cross : spendBy([t]).tot + cross);
  }, 0);
}
// Un abonnement ou un revenu réglé en espèces ne touche pas le solde du compte
const offBank = s => {
  const t = BYID.get(s.ids?.[s.ids.length - 1]);
  return !!t && S.bal?.acct !== 'cash' && isCash(t);
};
// Dépense courante par jour. Ce qui revient à date fixe est compté à sa date, pas ici.
const dailyPace = (back = 60) => once('pace' + back, () => paceFind(back));
// « Tant par jour » n'aide que si c'est moins que d'habitude : 300 € sur les deux derniers jours
// du mois ne font pas 150 € par jour.
const dayTight = (left, days) => {
  const p = dailyPace(30);
  return days > 1 && left > 0 && (p ? left / days < p.n : days >= 7);
};
function paceFind(back) {
  const now = new Date(),
    today = dkey(now),
    from = dkey(addD(now, -back)),
    cov = coverage(from, today),
    ex = excSet(),
    // Seulement ce que la prévision compte à sa date : un abonnement pas confirmé reste dans le rythme
    fixed = new Set(
      subs()
        .flatMap(s => (s.status === 'confirmé' || s.status === 'potentiel' ? s.ids : []))
        .concat([...foisTx().keys()]),
    ),
    // Après le relevé, on n'a que ce qui a été noté à la main : ces jours-là ne disent pas le rythme
    end = bankEnd() || dataEnd(),
    late = end && end < today ? E.dayDiff(today, end) - 1 : 0,
    days = cov.days - Math.max(0, late);
  if (days < 7) return null;
  const L = inR(from, (late ? end : today) + 'T99').filter(
      t => (t.amt < 0 || t.cat === 'retrait') && !ex.has(t.id) && !fixed.has(t.id),
    ),
    by = spendBy(L),
    dayBy = {};
  L.forEach(t => (dayBy[t.d.slice(0, 10)] ??= []).push(t));
  // Une journée normale : un ou deux jours hors norme (un téléphone, un voyage) ne la font pas
  const each = Object.values(dayBy)
    .map(l => spendBy(l).tot)
    .sort((a, b) => a - b);
  let sum = each.reduce((x, y) => x + y, 0),
    left = days;
  for (let i = 0; i < 2 && each.length > 3 && left > 7; i++) {
    const top = each.at(-1);
    if (top <= 4 * ((sum - top) / (left - 1))) break;
    each.pop();
    sum -= top;
    left--;
  }
  return {
    days,
    v: by.tot / days,
    n: Math.max(0, sum / left),
    bank: Math.max(0, bankOut(L)) / days,
    m: Object.fromEntries(Object.entries(by.m).map(([g, x]) => [g, x / days])),
  };
}
// `mod` porte les essais du simulateur : dépense par jour, abonnements coupés, achat, revenu.
function forecast(days, mod = {}) {
  const today = E.pYMD(dkey(new Date())),
    from = dueFromBal(dkey(today)),
    to = addD(today, days + 1),
    n = balNow(),
    pace = dailyPace(),
    day = Math.max(0, (pace?.bank || 0) - (mod.save || 0)),
    ri = regIncomes().filter(s => !S.revOff?.[s.k] && !offBank(s)),
    ev = [];
  subs()
    .filter(
      s =>
        (s.status === 'confirmé' || s.status === 'potentiel') && !mod.cut?.has(s.k) && !offBank(s),
    )
    .concat(foisRuns())
    .forEach(s =>
      occurrences(s, from, to, true).forEach(d =>
        ev.push({ d: d < today ? today : d, v: -s.amt, name: s.name, cat: s.cat, sub: true }),
      ),
    );
  ri.filter(s => s.next).forEach(s =>
    occurrences(s, from, to, true).forEach(d =>
      ev.push({ d: d < today ? today : d, v: s.exp ?? s.amt, name: s.name, cat: s.cat }),
    ),
  );
  workEvents(ev, ri, from, to);
  (S.plans || []).forEach(p => {
    if (p.done || !p.when || p.id === mod.skip) return;
    const d = E.pYMD(p.when);
    // Sans jour précis, un achat du mois en cours peut tomber n'importe quand : compté tout de suite.
    if (
      (p.day && d < today) ||
      (!p.day && d.getFullYear() === today.getFullYear() && d.getMonth() === today.getMonth())
    )
      ev.push({ d: today, v: -p.amt, name: p.name, cat: 'shopping', plan: true });
    else if (d >= today && d < to)
      ev.push({ d, v: -p.amt, name: p.name, cat: 'shopping', plan: true });
  });
  if (mod.buy)
    ev.push({ d: addD(today, mod.buyIn || 0), v: -mod.buy, name: 'Achat', cat: 'shopping' });
  ev.forEach(e => (e.k = ymd(e.d)));
  ev.sort((a, b) => a.d - b.d || b.v - a.v);
  const by = {};
  ev.forEach(e => (by[e.k] = (by[e.k] || 0) + e.v));
  const free =
      ri.filter(s => s.vary).reduce((x, s) => x + s.mon, 0) / 30.44 + (mod.more || 0) / 30.44,
    V = [],
    K = [];
  let v = n ? n.v : 0;
  for (let i = 0; i <= days; i++) {
    const k = ymd(addD(today, i));
    v += (by[k] || 0) + (i ? free - day : 0);
    V.push(Math.round(v));
    K.push(k);
  }
  const floor = S.floor || 0,
    low = V.indexOf(Math.min(...V)),
    under = n ? V.findIndex(x => x < floor) : -1;
  return { known: !!n, now: n?.v ?? 0, V, K, ev, low, under, floor, day, pace, ri };
}
// Jusqu'à la prochaine vraie rentrée d'argent : ce qui est libre une fois les prélèvements passés.
function untilPay(f = forecast(62)) {
  if (!f.known) return null;
  const big = f.ri.reduce((x, s) => Math.max(x, s.next ? (s.exp ?? s.amt) : 0), 0),
    pay = f.ev.find(e => e.v > 0 && e.v >= big * 0.5 && e.k > f.K[0]);
  if (!pay) return null;
  const out = f.ev.filter(e => e.v < 0 && e.k < pay.k).reduce((x, e) => x - e.v, 0),
    inn = f.ev.filter(e => e.v > 0 && e.k < pay.k).reduce((x, e) => x + e.v, 0),
    days = E.dayDiff(pay.k, f.K[0]),
    left = f.now + inn - out - f.floor;
  return { pay, out, inn, days, left, per: Math.floor(left / days / 100) * 100 };
}

// Une seule ligne de `back` jours en arrière à `fwd` jours devant : le solde réel, puis l'estimé.
// `at` est la place d'aujourd'hui. Sans solde connu, les jours et leurs opérations restent là.
function timeline(back = 90, fwd = 90) {
  const today = E.pYMD(dkey(new Date())),
    f = forecast(fwd),
    first = firstDate().slice(0, 10),
    N = Math.max(0, Math.min(back, E.dayDiff(dkey(today), first) || 0)),
    B = S.bal,
    K = [],
    V = [],
    by = {};
  // Seules les opérations du compte dont on suit le solde le font bouger
  if (f.known)
    TX.forEach(t => {
      if (
        t.demo ||
        (t.acct === 'cash' && B.acct !== 'cash') ||
        (B.acct && t.acct && t.acct !== B.acct)
      )
        return;
      const k = (fromBank(t) && t.bd) || t.d.slice(0, 10);
      by[k] = (by[k] || 0) + t.amt;
    });
  let v = f.now;
  const past = [];
  for (let i = 0; i <= N; i++) {
    const k = ymd(addD(today, -i));
    past.push([k, v]);
    v -= by[k] || 0;
  }
  past.reverse().forEach(([k, x]) => {
    K.push(k);
    V.push(x);
  });
  const at = K.length - 1;
  for (let i = 1; i < f.K.length; i++) {
    K.push(f.K[i]);
    V.push(f.V[i]);
  }
  const ev = {};
  f.ev.forEach(e => (ev[e.k] = ev[e.k] || []).push(e));
  return { K, V, at, ev, f };
}

// Courbe qu'on parcourt du doigt. `W` : une deuxième courbe, en pointillé, pour comparer.
function lineBox(box, o) {
  if (!box) return;
  const draw = () => {
    const w = box.clientWidth,
      h = o.h || 170;
    if (!w) return;
    const { V, W, K } = o,
      N = V.length - 1,
      all = W ? V.concat(W) : V,
      zero = o.floor ?? 0,
      hi0 = Math.max(...all, zero),
      lo0 = Math.min(...all, zero),
      pad = (hi0 - lo0 || 100) * 0.1,
      hi = hi0 + pad,
      lo = lo0 - (lo0 < zero ? pad : 0),
      T = 10,
      B = h - 22,
      x = i => (N ? i / N : 0) * w,
      y = v => T + (B - T) * (1 - (v - lo) / (hi - lo)),
      path = L => L.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(''),
      z = y(zero).toFixed(1),
      id = box.id;
    box.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(o.aria)}"><defs><clipPath id="${id}u"><rect x="0" y="0" width="${w}" height="${z}"/></clipPath><clipPath id="${id}d"><rect x="0" y="${z}" width="${w}" height="${h}"/></clipPath></defs>
     ${['u', 'd'].map(k => `<g clip-path="url(#${id}${k})" style="color:var(--${k === 'u' ? 'acc' : 'dan'})"><path d="${path(V)}L${w} ${z}L0 ${z}Z" fill="currentColor" opacity=".14"/><path d="${path(V)}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/></g>`).join('')}
     ${W ? `<path d="${path(W)}" fill="none" stroke="var(--mut)" stroke-width="2" stroke-dasharray="2 5" stroke-linecap="round"/>` : ''}
     <line x1="0" x2="${w}" y1="${z}" y2="${z}" stroke="var(--mut)" stroke-dasharray="3 4" opacity=".6"/><text x="${w}" y="${(+z - 5).toFixed(1)}" text-anchor="end" font-size="11" font-weight="600" fill="var(--mut)" stroke="var(--surf)" stroke-width="3" paint-order="stroke">${esc(f0(zero))}</text>
     ${(o.marks || []).map(i => `<circle cx="${x(i).toFixed(1)}" cy="${y(V[i]).toFixed(1)}" r="3.5" fill="var(--pos)" stroke="var(--surf)" stroke-width="2"/>`).join('')}
     ${[0, N].map(i => `<text x="${x(i)}" y="${h - 5}" font-size="11" text-anchor="${i ? 'end' : 'start'}" fill="var(--mut)">${esc(o.lab(i))}</text>`).join('')}
     <g class="lbm" opacity="0"><line y1="${T}" y2="${B}" stroke="var(--mut)" opacity=".5"/><circle r="5" fill="var(--ink)" stroke="var(--surf)" stroke-width="2.5"/></g></svg><div class="cpt tn" hidden aria-hidden="true"></div>`;
    const m = box.querySelector('.lbm'),
      tip = box.querySelector('.cpt');
    let at = -1;
    const show = e => {
      const r = box.getBoundingClientRect(),
        i = Math.max(0, Math.min(N, Math.round(((e.clientX - r.left) / r.width) * N)));
      if (i === at) return;
      if (at >= 0) buzz(3);
      at = i;
      m.setAttribute('opacity', 1);
      m.firstChild.setAttribute('x1', x(i));
      m.firstChild.setAttribute('x2', x(i));
      m.lastChild.setAttribute('cx', x(i));
      m.lastChild.setAttribute('cy', y(V[i]));
      tip.hidden = false;
      tip.innerHTML = `<small>${esc(o.lab(i, true))}</small> <b>${esc(f0(V[i]))}</b>`;
      tip.style.left =
        Math.max(0, Math.min(w - tip.offsetWidth, x(i) - tip.offsetWidth / 2)) + 'px';
      o.on?.(i, K);
    };
    const hide = () => {
      at = -1;
      m.setAttribute('opacity', 0);
      tip.hidden = true;
    };
    box.onpointerdown = e => {
      box.setPointerCapture?.(e.pointerId);
      show(e);
    };
    box.onpointermove = e => (e.pointerType === 'mouse' || e.buttons) && show(e);
    box.onpointerup = box.onpointerleave = box.onpointercancel = hide;
  };
  box.classList.add('lbx');
  box._draw = draw;
  if (!box._ro) {
    box._ro = new ResizeObserver(
      () => box._w !== box.clientWidth && ((box._w = box.clientWidth), box._draw()),
    );
    box._ro.observe(box);
  }
  box._w = box.clientWidth;
  draw();
}

let calOff = 0,
  calDay = '',
  calSpan = 60;
function calData(off) {
  const n = new Date(),
    a = new Date(n.getFullYear(), n.getMonth() + off, 1),
    b = new Date(n.getFullYear(), n.getMonth() + off + 1, 1),
    D = {};
  for (let d = new Date(a); d < b; d = addD(d, 1)) D[ymd(d)] = { out: 0, inn: 0, L: [], ev: [] };
  inR(ymd(a), ymd(b)).forEach(t => {
    const x = D[t.d.slice(0, 10)];
    if (!x) return;
    x.L.push(t);
    if (t.amt < 0) x.out += spendBy([t]).tot;
    else x.inn += income([t]);
  });
  return { a, b, D };
}
function renderCal() {
  const v = $('v-calendrier'),
    today = dkey(new Date()),
    { a, b, D } = calData(calOff),
    f = forecast(calSpan),
    far = E.dayDiff(ymd(b), today),
    F = far > calSpan ? forecast(Math.min(400, far)) : f;
  F.ev.forEach(e => D[e.k]?.ev.push(e));
  const keys = Object.keys(D);
  if (!D[calDay])
    calDay = D[today] ? today : keys.findLast(k => k < today && D[k].L.length) || keys[0];
  const ideal = Math.max(1, stats(0).dispo) / 30.44,
    out = keys.reduce((x, k) => x + D[k].out, 0),
    inn = keys.reduce((x, k) => x + D[k].inn, 0),
    next = keys.reduce((x, k) => x + D[k].ev.reduce((y, e) => y + (e.v < 0 ? -e.v : 0), 0), 0),
    due = keys.reduce((x, k) => x + D[k].ev.reduce((y, e) => y + (e.v > 0 ? e.v : 0), 0), 0),
    lead = (a.getDay() + 6) % 7,
    first = firstDate().slice(0, 10);
  const cell = k => {
    const x = D[k],
      soon = x.ev.reduce((s, e) => s + e.v, 0),
      lvl = x.out ? Math.min(4, 1 + Math.floor(x.out / ideal)) : 0,
      say = [
        dLong(k),
        x.out ? `${fm(x.out)} dépensés` : '',
        x.inn ? `${fm(x.inn)} reçus` : '',
        ...x.ev.map(e => `${e.name} ${fms(e.v)} prévu`),
      ].filter(Boolean);
    return `<button class="cd l${lvl}${k === today ? ' now' : ''}${k > today ? ' fut' : ''}" data-cd="${k}" aria-pressed="${k === calDay}" aria-label="${esc(say.join(', '))}"><b>${+k.slice(8)}</b><small>${x.out ? esc(f0(x.out).replace(/\s?€/, '')) : soon ? `<em class="${soon > 0 ? 'pos' : ''}">${soon > 0 ? '+' : '−'}${esc(f0(Math.abs(soon)).replace(/\s?€/, ''))}</em>` : ''}</small>${x.inn || x.ev.length ? `<span>${x.inn || x.ev.some(e => e.v > 0) ? '<i class="p"></i>' : ''}${x.ev.some(e => e.v < 0) ? '<i class="o"></i>' : ''}</span>` : ''}</button>`;
  };
  const up = untilPay(calSpan >= 62 ? f : undefined),
    lowV = f.V[f.low],
    bad = f.under >= 0;
  v.innerHTML = `${
    f.known
      ? `<div class="card fcst"><div class="row" style="flex-wrap:nowrap"><h2 class="sp">Ton solde à venir</h2><div class="mseg" role="radiogroup" aria-label="Durée" style="--n:3;--i:${[30, 60, 90].indexOf(calSpan)}">${[30, 60, 90].map(n => `<button role="radio" data-span="${n}" aria-checked="${n === calSpan}">${n} j</button>`).join('')}</div></div>
    <p class="fcs ${bad ? 'bad' : ''}">${bad ? `Sous ${esc(f0(f.floor))} ${f.under ? 'vers le ' + esc(dShort(f.K[f.under])) : "aujourd'hui"}` : `Au plus bas ${esc(f0(lowV))}${f.low ? ` vers le ${esc(dShort(f.K[f.low]))}` : " aujourd'hui"}`}</p>
    <div id="fcG"></div>
    <div class="kv fck"><div><span>Aujourd'hui</span><b class="tn">${esc(fm(f.now))}</b></div><div><span>Le ${esc(dShort(f.K.at(-1)))}</span><b class="tn ${f.V.at(-1) < f.floor ? 'neg' : ''}">≈ ${esc(f0(f.V.at(-1)))}</b></div><div><span>Dépenses courantes</span><b class="tn">${f.pace ? `≈ ${esc(f0(f.day))} par jour` : "pas assez d'historique"}</b></div></div>
    <button class="howr" id="fcFl"><span>Garder au moins</span><b class="tn">${esc(f0(f.floor))}</b><svg class="i"><use href="#i-r"/></svg></button></div>${
      up
        ? `<div class="card upay ${up.left < 0 ? 'bad' : ''}"><small>D'ici ${esc(up.pay.name)}, le ${esc(dShort(up.pay.k))}</small><b class="tn">${up.left < 0 ? `Il manque ${esc(f0(-up.left))}` : `${esc(f0(up.per))} par jour`}</b><span>${up.left < 0 ? '' : `${esc(f0(up.left))} libres sur ${up.days} jour${up.days > 1 ? 's' : ''}`}${up.out ? `${up.left < 0 ? '' : ' · '}${esc(f0(up.out))} de prélèvements déjà retirés` : ''}</span></div>`
        : ''
    }`
      : `<button class="balc" data-act="bal"><span class="ic" style="--c:var(--acc)"><svg><use href="#i-bank"/></svg></span><span class="sp"><small>Ton solde à venir</small><b>Ajouter mon solde</b></span><svg class="i"><use href="#i-r"/></svg></button>`
  }
  <div class="card calc"><div class="row" style="flex-wrap:nowrap"><button class="ib ghost" data-cm="-1" aria-label="Mois précédent" ${ymd(a) <= first ? 'disabled' : ''}><svg class="i"><use href="#i-l"/></svg></button><h2 class="sp">${esc(cap(a.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })))}</h2><button class="ib ghost" data-cm="1" aria-label="Mois suivant" ${calOff >= 12 ? 'disabled' : ''}><svg class="i"><use href="#i-r"/></svg></button></div>
   <div class="calt">${[
     [out, 'dépensés', ''],
     [next, 'à payer', ''],
     [inn + due, due ? 'reçus et attendus' : 'reçus', 'pos'],
   ]
     .filter(x => x[0])
     .map(x => `<span><b class="tn ${x[2]}">${esc(f0(x[0]))}</b> ${x[1]}</span>`)
     .join('')}</div>
   <div class="cal" role="group" aria-label="Jours du mois">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(x => `<span aria-hidden="true">${x}</span>`).join('')}${'<i></i>'.repeat(lead)}${keys.map(cell).join('')}</div>
   <div id="calD">${calDayHTML(D[calDay], f)}</div></div>`;
  if (f.known)
    lineBox($('fcG'), {
      V: f.V,
      K: f.K,
      floor: f.floor,
      marks: f.ev.filter(e => e.v > 0 && !e.sub).map(e => f.K.indexOf(e.k)),
      lab: (i, full) => (i ? (full ? cap(dShort(f.K[i])) : dShort(f.K[i])) : "aujourd'hui"),
      aria: `Solde estimé sur ${calSpan} jours, au plus bas ${f0(lowV)} le ${dShort(f.K[f.low])}`,
    });
}
function calDayHTML(x, f) {
  const i = f.K.indexOf(calDay),
    L = x.L.slice().sort((p, q) => q.d.localeCompare(p.d));
  return `<div class="row caldh"><h3 class="sp">${esc(cap(dLong(calDay)))}</h3>${f.known && i > 0 ? `<span class="sm mut">solde ≈ <b class="tn">${esc(f0(f.V[i]))}</b></span>` : x.out ? `<b class="tn">${esc(fm(x.out))}</b>` : ''}</div>${x.ev
    .map(
      e =>
        `<div class="hab">${cic(e.cat, 's')}<span class="sp"><b>${esc(e.name)}</b><small>${e.plan ? 'achat prévu' : 'prévu'}</small></span><b class="tn ${e.v > 0 ? 'pos' : ''}">${esc(fms(e.v))}</b></div>`,
    )
    .join(
      '',
    )}<div class="list">${L.map(t => rowHTML(t, null)).join('')}</div>${L.length || x.ev.length ? '' : `<p class="mut">${calDay > dkey(new Date()) ? 'Rien de prévu' : 'Aucune opération'}</p>`}`;
}
$('v-calendrier').addEventListener('click', e => {
  const q = s => e.target.closest(s);
  let b;
  if ((b = q('[data-cd]'))) {
    calDay = b.dataset.cd;
    const y = scrollY;
    renderCal();
    scrollTo(0, y);
    $('v-calendrier').querySelector(`[data-cd="${calDay}"]`)?.focus({ preventScroll: true });
  } else if ((b = q('[data-cm]'))) {
    calOff += +b.dataset.cm;
    const y = scrollY;
    renderCal();
    scrollTo(0, y);
  } else if ((b = q('[data-span]'))) {
    calSpan = +b.dataset.span;
    renderCal();
  } else if (q('#fcFl')) floorSheet();
  else if ((b = q('.tx[data-id]'))) openDetail(b.dataset.id);
});
function floorSheet() {
  openSheet(
    `${HEAD('Garder au moins')}<label class="f" for="flV">Montant sous lequel tu veux être prévenu (€)</label><input id="flV" inputmode="decimal" placeholder="${eur2(S.floor || 0)}" data-def="${eur2(S.floor || 0)}"><div class="sfoot"><button data-close>Annuler</button><button class="pri" id="flOk">Enregistrer</button></div>`,
    'Garder au moins',
  );
  $('flOk').onclick = () => {
    const c = cents(fval('flV'));
    if (wrong(['flV', c == null || c < 0, NOAMT])) return;
    S.floor = c;
    save();
    closeSheet(true);
    render();
  };
}
