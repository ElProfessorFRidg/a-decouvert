// Solde du compte : dernier solde connu + ce qui s'est passé depuis
function balNow() {
  const B = S.bal;
  if (!B) return null;
  let v = B.amt;
  const add = [];
  TX.forEach(t => {
    if (
      t.demo ||
      (t.acct === 'cash' && B.acct !== 'cash') ||
      (B.acct && t.acct && t.acct !== B.acct)
    )
      return;
    if (t.src === 'import') {
      if (t.bd && t.bd > B.at) {
        v += t.amt;
        add.push(t);
      }
    } else if (
      !t.linked &&
      (t.d.slice(0, 10) > B.at ||
        (t.d.slice(0, 10) === B.at && !(B.ts && (t.created || 0) <= B.ts)))
    ) {
      v += t.amt;
      add.push(t);
    }
  });
  return { v, add, at: B.at, src: B.src };
}
function planned(from, to) {
  return (S.plans || [])
    .filter(p => !p.done && p.when && p.when >= from && p.when < to)
    .reduce((x, p) => x + p.amt, 0);
}
function balProj(s) {
  const n = balNow();
  if (!n) return null;
  const p = planned(dkey(new Date()), s.bs),
    avg = s.avg || 0,
    days = s.live && !s.roll ? s.dl : 0,
    from = dueFromBal(dkey(new Date())),
    due = l => l.reduce((x, o) => x + (o.d >= from ? (o.s.exp ?? o.s.amt) : 0), 0);
  return Math.round(n.v + due(s.inL) - due(s.upL) - avg * days - p);
}
// Plafond carte sur 30 jours glissants
// Comme à la banque : seuls les paiements par carte comptent, au montant débité (ni « ma part
// » ni remboursement), à la date d'achat.
// Un achat compte 30 jours, puis il libère sa place. Retraits, virements, prélèvements et
// espèces ne comptent pas.
const CARDW = 30;
let _cpK = '',
  _cpV = null;
function cardAccts() {
  const from = dkey(addD(new Date(), -90)),
    n = {};
  TX.forEach(t => {
    if (
      t.acct &&
      t.acct !== 'cash' &&
      t.amt < 0 &&
      E.effDate(t) >= from &&
      E.payKind(t.lbl) === 'card'
    )
      n[t.acct] = (n[t.acct] || 0) + 1;
  });
  return Object.entries(n)
    .sort((a, b) => b[1] - a[1])
    .map(x => x[0]);
}
function cardPays() {
  const A = S.cardAcct || null,
    mk = new Set();
  TX.forEach(t => {
    if (t.src !== 'manuel' && E.payKind(t.lbl) === 'card') mk.add(t.acct || '');
  });
  return TX.filter(t => {
    if (
      t.amt >= 0 ||
      isCash(t) ||
      t.cat === 'retrait' ||
      isTr(t.cat) ||
      t.cat === 'vir_pote' ||
      t.cat === 'frais_banque' ||
      (A && t.acct && t.acct !== A)
    )
      return false;
    const k = E.payKind(t.lbl);
    // Sans indication : saisie à la main = achat par carte ; relevé = carte seulement si cette
    // banque ne marque jamais ses paiements carte
    return (
      k === 'card' || (!k && (t.src === 'manuel' || t.src === 'ticket' || !mk.has(t.acct || '')))
    );
  });
}
function cardRoll(today = dkey(new Date())) {
  const key =
    today +
    '|' +
    (S.updatedAt || 0) +
    '|' +
    TX.length +
    '|' +
    (S.cardAcct || '') +
    '|' +
    (S.cardCap ?? '') +
    '|' +
    demo;
  if (_cpK === key) return _cpV;
  const by = new Map(),
    L = cardPays().filter(t => E.effDate(t) <= today),
    T = E.pYMD(today);
  L.forEach(t => {
    const d = E.effDate(t);
    by.set(d, (by.get(d) || 0) - t.amt);
  });
  const at = off => dkey(addD(T, off)),
    sum = off => {
      let x = 0;
      for (let i = off - CARDW + 1; i <= Math.min(0, off); i++) x += by.get(at(i)) || 0;
      return x;
    };
  const used = sum(0),
    cap = S.cardCap || null,
    free = [];
  for (let i = 1; i <= CARDW; i++) {
    const d = at(i - CARDW),
      v = by.get(d) || 0;
    if (v) free.push({ off: i, on: at(i), from: d, v, L: L.filter(t => E.effDate(t) === d) });
  }
  let last = '';
  TX.forEach(t => {
    if (t.src === 'import' && !t.demo) {
      const d = t.bd || E.effDate(t);
      if (d > last) last = d;
    }
  });
  let back = null;
  if (cap && used > cap)
    for (let i = 1; i <= CARDW; i++)
      if (sum(i) <= cap) {
        back = at(i);
        break;
      }
  _cpK = key;
  return (_cpV = {
    used,
    cap,
    left: cap != null ? cap - used : null,
    r: cap ? used / cap : 0,
    free,
    back,
    sum,
    at,
    n: L.filter(t => E.effDate(t) > at(-CARDW)).length,
    stale: last && E.dayDiff(today, last) >= 4 ? last : '',
    L,
  });
}
const relDay = o => (o.off === 1 ? 'demain' : 'le ' + dShort(o.on)),
  cpCls = c => (c.r >= 1 ? 'over' : c.r >= 0.8 ? 'near' : '');
function capCard() {
  const c = cardRoll();
  if (!c.cap && !c.n) return '';
  if (!c.cap)
    return `<button class="rmd" data-act="cap"><span class="ic s" style="--c:var(--acc)"><svg><use href="#i-card"/></svg></span><span class="sp"><b>Plafond carte</b><small>${esc(f0(c.used))} payés sur 30 jours</small></span><span class="pill a">Définir</span></button>`;
  const f = c.free[0],
    o = c.left < 0;
  return `<button class="capc ${cpCls(c)}" data-act="cap"><span class="row"><span class="ic s" style="--c:var(--cc)"><svg><use href="#i-card"/></svg></span><span class="sp"><small>${o ? 'Plafond carte dépassé' : 'Reste sur ta carte'}</small><b class="tn">${esc(f0(Math.abs(c.left)))}</b></span><span class="r"><small>sur 30 jours</small><b class="tn">${esc(f0(c.used))} / ${esc(f0(c.cap))}</b></span></span>
    <span class="cpb" role="img" aria-label="${pct(c.used, c.cap)} % du plafond utilisé"><i style="width:${Math.min(100, (c.used / c.cap) * 100).toFixed(1)}%"></i></span>${c.stale || f ? `<span class="cpf"><span>${c.stale ? 'Relevé du ' + esc(dShort(c.stale)) : ''}</span><span>${o && c.back ? 'Repasse dessous ' + esc(relDay({ on: c.back, off: E.dayDiff(c.back, dkey(new Date())) })) : f ? '+' + esc(f0(f.v)) + ' ' + esc(relDay(f)) : ''}</span></span>` : ''}</button>`;
}
function capSheet() {
  const A = cardAccts(),
    multi = A.length > 1 || !!S.cardAcct,
    acc = [...new Set([...A, ...(S.cardAcct ? [S.cardAcct] : [])])];
  openSheet(
    `${HEAD('Plafond carte')}<div id="cpTop"></div><div class="cpg" id="cpG"></div>
   <div class="g2" style="margin-top:14px"><div><label class="f" for="cpV">Plafond sur 30 jours (€)</label><input id="cpV" inputmode="decimal" autocomplete="off" value="${S.cardCap ? esc(String(S.cardCap / 100).replace('.', ',')) : ''}"></div>${multi ? `<div><label class="f" for="cpA">Carte du compte</label><select id="cpA"><option value="">Tous</option>${acc.map(a => `<option value="${esc(a)}" ${S.cardAcct === a ? 'selected' : ''}>${esc(acctName(a))}</option>`).join('')}</select></div>` : ''}</div>
   <div id="cpL"></div><div class="sfoot">${S.cardCap ? '<button class="dan" id="cpNo">Retirer</button>' : '<button data-close>Annuler</button>'}<button class="pri" id="cpOk">Enregistrer</button></div>`,
    'Plafond carte',
  );

  // Aperçu en direct : on calcule avec la valeur tapée, sans l'enregistrer
  const calc = () => {
    const v = $('cpV').value.trim(),
      c = v ? cents(v) : null,
      k = S.cardCap,
      a = S.cardAcct;
    S.cardCap = c > 0 ? c : null;
    S.cardAcct = $('cpA') ? $('cpA').value || null : a;
    _cpK = '';
    try {
      return cardRoll();
    } finally {
      S.cardCap = k;
      S.cardAcct = a;
      _cpK = '';
    }
  };
  const draw = () => {
    const c = calc(),
      o = c.left < 0;
    $('cpTop').innerHTML =
      `<div class="cphd ${cpCls(c)}"><span><small>${c.cap ? (o ? 'Dépassé de' : 'Il te reste') : 'Payé par carte'}</small><b class="tn">${esc(fm(c.cap ? Math.abs(c.left) : c.used))}</b></span>${c.cap ? `<span class="r"><small>Utilisé</small><b class="tn">${esc(fm(c.used))}</b></span>` : ''}</div>${o && c.back ? `<p class="sm">Tu repasses sous le plafond ${esc(relDay({ on: c.back, off: E.dayDiff(c.back, dkey(new Date())) }))} si tu ne paies plus rien.</p>` : ''}${c.stale ? `<p class="sm mut">Relevé arrêté au ${esc(dShort(c.stale).replace(/\.$/, ''))} : les achats d'après manquent.</p>` : ''}`;
    capGraph($('cpG'), c);
    $('cpL').innerHTML = c.free.length
      ? `<h3 style="margin:18px 0 4px">Ce qui se libère</h3>${c.free
          .slice(0, 5)
          .map(
            f =>
              `<div class="rl"><span class="sp"><b>${esc(cap(relDay(f)))}</b><small class="sm mut" style="display:block">${esc([...new Set(f.L.map(disp))].slice(0, 3).join(', '))}${new Set(f.L.map(disp)).size > 3 ? '…' : ''}</small></span><b class="tn pos">+${esc(fm(f.v))}</b></div>`,
          )
          .join(
            '',
          )}${c.free.length > 5 ? `<div class="rl"><span class="mut">Puis d'ici le ${esc(dShort(c.free[c.free.length - 1].on))}</span><b class="tn pos">+${esc(fm(c.free.slice(5).reduce((x, f) => x + f.v, 0)))}</b></div>` : ''}`
      : '';
  };
  $('cpV').oninput = draw;
  $('cpA') && ($('cpA').onchange = draw);
  requestAnimationFrame(draw);
  $('cpOk').onclick = () => {
    const v = $('cpV').value.trim(),
      c = v ? cents(v) : null;
    if (v && !(c > 0)) {
      toast('Montant invalide');
      $('cpV').focus();
      return;
    }
    S.cardCap = c;
    if ($('cpA')) S.cardAcct = $('cpA').value || null;
    _cpK = '';
    save();
    closeSheet(true);
    render();
  };
  $('cpNo') &&
    ($('cpNo').onclick = () => {
      const k = S.cardCap;
      S.cardCap = null;
      _cpK = '';
      save();
      closeSheet(true);
      render();
      toast('Plafond retiré', {
        label: 'Annuler',
        fn: () => {
          S.cardCap = k;
          _cpK = '';
          save();
          render();
        },
      });
    });
}
// Cumul glissant : 45 jours passés, puis comment il redescend sans nouvel achat
function capGraph(box, c) {
  const W = box.clientWidth,
    H = 170,
    P = 45,
    N = P + CARDW;
  if (!W) return;
  const V = Array.from({ length: N + 1 }, (_, i) => c.sum(i - P)),
    mx = Math.max(100, ...V, c.cap || 0) * 1.14,
    T = 8,
    B = 20,
    x = i => (i / N) * W,
    y = v => T + (H - T - B) * (1 - v / mx),
    pt = (a, b) =>
      V.slice(a, b + 1)
        .map((v, i) => `${x(a + i).toFixed(1)} ${y(v).toFixed(1)}`)
        .join('L'),
    yb = H - B;
  const tk = [
    [0, c.at(-P), 'start'],
    [P, '', 'middle'],
    [N, c.at(CARDW), 'end'],
  ];
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Total payé par carte sur 30 jours glissants"><path d="M0 ${yb}L${pt(0, P)}L${x(P).toFixed(1)} ${yb}Z" fill="var(--cc)" opacity=".16"/><path d="M${pt(P, N)}" fill="none" stroke="var(--cc)" stroke-width="2" stroke-dasharray="2 5" stroke-linecap="round"/><path d="M${pt(0, P)}" fill="none" stroke="var(--cc)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><line x1="0" x2="${W}" y1="${yb}" y2="${yb}" stroke="var(--line)"/>
    ${c.cap ? `<line x1="0" x2="${W}" y1="${y(c.cap).toFixed(1)}" y2="${y(c.cap).toFixed(1)}" stroke="var(--ink)" stroke-width="1.5" opacity=".75"/><text x="${W}" y="${Math.max(11, y(c.cap) - 5).toFixed(1)}" text-anchor="end" font-size="11" font-weight="700" fill="var(--ink)" stroke="var(--surf)" stroke-width="3" paint-order="stroke">${esc(f0(c.cap))}</text>` : ''}
    ${tk.map(k => `<text x="${x(k[0]).toFixed(1)}" y="${H - 5}" font-size="11" text-anchor="${k[2]}" fill="var(--mut)">${esc(k[1] ? dShort(k[1]) : "aujourd'hui")}</text>`).join('')}<g class="cpm"><line y1="${T}" y2="${yb}" stroke="var(--mut)" opacity=".5"/><circle r="5" fill="var(--cc)" stroke="var(--surf)" stroke-width="2.5"/></g></svg><div class="cpt tn" aria-hidden="true"></div>`;
  box.className = 'cpg ' + cpCls(c);
  const m = box.querySelector('.cpm'),
    tip = box.querySelector('.cpt'),
    L = m.querySelector('line'),
    C = m.querySelector('circle');
  let at = P;
  const set = (i, on) => {
    if (on && i !== at) buzz(3);
    at = i;
    const X = x(i);
    L.setAttribute('x1', X);
    L.setAttribute('x2', X);
    L.style.opacity = on ? '' : 0;
    C.setAttribute('cx', X);
    C.setAttribute('cy', y(V[i]));
    tip.hidden = !on;
    if (on) {
      tip.innerHTML = `<small>${esc(i === P ? "Aujourd'hui" : cap(dShort(c.at(i - P))))}</small> <b>${esc(f0(V[i]))}</b>`;
      tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, X - tip.offsetWidth / 2)) + 'px';
    }
  };
  set(P, false);
  const mv = e => {
    const r = box.getBoundingClientRect();
    set(Math.max(0, Math.min(N, Math.round(((e.clientX - r.left) / r.width) * N))), true);
  };
  box.onpointerdown = e => {
    box.setPointerCapture?.(e.pointerId);
    mv(e);
  };
  box.onpointermove = e => {
    if (e.pointerType === 'mouse' || e.buttons) mv(e);
  };
  box.onpointerup = box.onpointerleave = box.onpointercancel = () => set(P, false);
}
function balCurve() {
  const A = S.daybal || {},
    a =
      S.bal?.acct && A[S.bal.acct]
        ? S.bal.acct
        : Object.keys(A).sort((x, y) => Object.keys(A[y]).length - Object.keys(A[x]).length)[0],
    lim = dkey(addD(new Date(), -120)),
    D = Object.keys(A[a] || {})
      .filter(d => d >= lim)
      .sort();
  if (demo || D.length < 3) return '';
  const V = D.map(d => A[a][d]),
    mn = Math.min(...V),
    mx = Math.max(...V),
    i = V.lastIndexOf(mn),
    W = E.dayDiff(D[D.length - 1], D[0]) || 1,
    X = d => +((E.dayDiff(d, D[0]) / W) * 320).toFixed(1),
    lo = Math.min(0, mn),
    Y = v => +(84 - ((v - lo) / (mx - lo || 1)) * 76).toFixed(1);
  return `<div class="solc" role="img" aria-label="Solde du ${esc(dShort(D[0]))} au ${esc(dShort(D[D.length - 1]))}, au plus bas ${esc(fm(mn))} le ${esc(dShort(D[i]))}, au plus haut ${esc(fm(mx))}"><svg viewBox="0 0 320 92" preserveAspectRatio="none"><path class="z" d="M0 ${Y(0)}H320"/><path class="l" d="M0 ${Y(V[0])}${D.slice(
    1,
  )
    .map((d, k) => `H${X(d)}V${Y(V[k + 1])}`)
    .join(
      '',
    )}"/></svg><i style="left:${X(D[i]) / 3.2}%;top:${Y(mn) / 0.92}%"></i></div><div class="row sm mut" style="justify-content:space-between"><span>${esc(dShort(D[0]))}</span><span>${esc(dShort(D[D.length - 1]))}</span></div>
   <div class="kv" style="margin:12px 0"><div><span>Au plus bas</span><span><b class="tn">${esc(fm(mn))}</b> · ${esc(dShort(D[i]))}</span></div><div><span>Au plus haut</span><span><b class="tn">${esc(fm(mx))}</b> · ${esc(dShort(D[V.lastIndexOf(mx)]))}</span></div></div>`;
}
// Écart entre le vrai solde et celui que donnent tes opérations : relevé qui ne colle pas, ou
// solde tapé à la main différent de l'estimé
function balDiff() {
  const B = S.bal;
  if (!B || demo) return null;
  const v =
    B.src === 'import'
      ? gaps()
          .filter(g => g.acct === (B.acct || '?'))
          .reduce((a, g) => a + g.v, 0)
      : B.est != null
        ? B.amt - B.est
        : 0;
  return v ? { v, est: B.amt - v } : null;
}
function balSheet() {
  const n = balNow(),
    df = balDiff();
  openSheet(
    `${HEAD('Solde du compte')}${balCurve()}${n ? `<div class="kv"><div><span>Dernier solde connu</span><span><b class="tn">${esc(fm(S.bal.amt))}</b> · ${esc(dShort(S.bal.at))}${S.bal.src === 'import' ? ' (relevé)' : ''}</span></div>${df ? `<div><span>Estimé par l'app</span><b class="tn">${esc(fm(df.est))}</b></div><div><span>Écart</span><b class="tn" style="color:var(--warn)">${esc(fms(df.v))}</b></div>` : ''}<div><span>Opérations depuis</span><span class="tn">${esc(fms(n.v - S.bal.amt))} · ${n.add.length}</span></div><div><span>Solde actuel</span><span><b class="tn">${esc(fm(n.v))}</b></span></div></div>${df && S.bal.src === 'import' ? '<button id="balGap" style="width:100%;margin-top:10px">Voir d\'où vient l\'écart</button>' : ''}` : ''}
   <label class="f" for="balIn" style="margin-top:14px">Solde aujourd'hui (€)</label><input id="balIn" inputmode="decimal" value=""${n ? ` placeholder="${esc(eur2(n.v))}" data-def="${esc(eur2(n.v))}"` : ''}><div class="sm" id="balD" aria-live="polite" style="min-height:20px;margin:6px 4px 0;color:var(--warn)"></div><div class="sfoot"><button data-close>Annuler</button><button class="pri" id="balOk">Enregistrer</button></div>`,
    'Solde',
  );
  if ($('balGap'))
    $('balGap').onclick = () => {
      closeSheet(true);
      audSheet();
    };
  if (n)
    $('balIn').oninput = () => {
      const c = cents($('balIn').value);
      $('balD').textContent =
        c == null || c === n.v ? '' : `Écart de ${fms(c - n.v)} avec l'estimé (${fm(n.v)})`;
    };
  $('balOk').onclick = () => {
    const c = cents(fval('balIn'));
    if (c == null) {
      toast('Montant invalide');
      return;
    }
    S.bal = {
      amt: c,
      at: dkey(new Date()),
      acct: S.bal?.acct || null,
      src: 'toi',
      ts: Date.now(),
      ...(n && c !== n.v ? { est: n.v } : {}),
    };
    save();
    closeSheet(true);
    render();
  };
}
