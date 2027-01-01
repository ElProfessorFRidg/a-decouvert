// Espèces : portefeuille virtuel
// retrait au DAB = argent qui passe dans le portefeuille (pas une dépense) ; dépense/entrée en
// espèces = opération du compte 'cash' ; dépôt au guichet = sort du portefeuille
const isCash = t => t.acct === 'cash';
const CASH_LAG = 5;
function wallet() {
  const st = S.cash || {},
    from = st.d || '0000',
    // Ce qui date du jour du comptage était déjà dans la poche, sauf ce qui a été noté après
    old = (t, d) =>
      d < from || (d === from && !!st.setAt && (fromBank(t) || (t.created || 0) <= st.setAt)),
    L = [],
    moved = [];
  let bal = st.v || 0,
    last = null;
  TX.forEach(t => {
    if (t.demo) return;
    const d = E.effDate(t);
    if (old(t, d)) return;
    if (isCash(t)) {
      bal += t.amt;
      L.push(t);
      if (t.cat === 'retrait') moved.push(t);
    }
  });
  TX.forEach(t => {
    if (t.demo || t.cat !== 'retrait' || isCash(t)) return;
    const d = E.effDate(t);
    if (old(t, d)) return;
    // Un dépôt noté à la main puis vu sur le relevé n'est sorti qu'une fois de la poche
    const i = moved.findIndex(
      m => m.amt === -t.amt && Math.abs(E.dayDiff(E.effDate(m), d)) <= CASH_LAG,
    );
    if (i >= 0) return moved.splice(i, 1);
    bal -= t.amt;
    L.push(t);
    if (t.amt < 0 && (!last || d > last)) last = d;
  });
  return { bal, L: L.sort((a, b) => b.d.localeCompare(a.d)), last, on: L.length > 0 || !!st.d };
}
/** L'argent qui manque est parti petit à petit : chaque mois depuis le dernier comptage prend sa
    part, sans jamais dépenser plus que ce qu'il y avait alors en poche. */
function cashSpread(gap, w = wallet(), now = new Date()) {
  const today = dkey(now),
    day = t => E.effDate(t),
    seen = w.L.filter(t => t.adj || t.lbl === 'Espèces non détaillées').map(day),
    first = w.L.length ? day(w.L[w.L.length - 1]) : today,
    from = [first, S.cash?.d || '', ...seen].reduce((a, b) => (b > a ? b : a)),
    ends = [];
  for (let d = E.pYMD(from), g = 0; g < 24; g++) {
    const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    if (dkey(end) >= today) break;
    ends.push(dkey(end));
    d = addD(end, 1);
  }
  ends.push(today);
  const had = k => w.bal - w.L.reduce((x, t) => x + (day(t) > k ? cashMove(t) : 0), 0),
    days = Math.max(1, E.dayDiff(today, from)),
    cap = ends.map(had);
  for (let i = cap.length - 2; i >= 0; i--) cap[i] = Math.min(cap[i], cap[i + 1]);
  let done = 0;
  return ends
    .map((d, i) => {
      const goal =
          i === ends.length - 1
            ? gap
            : Math.min(cap[i], Math.round((gap * E.dayDiff(d, from)) / days / 100) * 100),
        v = Math.max(0, goal - done);
      done += v;
      return { d, v };
    })
    .filter(x => x.v > 0);
}
const cashMove = t => (isCash(t) ? t.amt : -t.amt);
/** Un portefeuille qui ne bouge plus est rarement encore plein : l'argent est parti sans être noté. */
function cashSay(w) {
  const still = w.L.length ? E.dayDiff(mToday(), E.effDate(w.L[0])) : 0;
  return w.bal < 0
    ? 'Il manque un retrait ou une entrée'
    : w.bal >= 2000 && still >= 14
      ? 'Toujours dans ta poche ?'
      : w.last
        ? 'Dernier retrait le ' + dShort(w.last)
        : 'Portefeuille';
}
function cashSheet() {
  const w = wallet(),
    rows = w.L.slice(0, 30);
  openSheet(
    `${HEAD('Espèces')}<div class="cashb"><small>Dans ton portefeuille</small><b class="tn ${w.bal < 0 ? 'neg' : ''}">${esc(fm(w.bal))}</b></div>
   <div class="row cashq"><button class="pri" data-cadd="out">${icon('shopping', 's')}Dépense</button><button data-cadd="in">${icon('revenus', 's')}Reçu</button><button data-cadj>Ajuster</button></div>
   <div class="list">${rows.length ? rows.map(t => rowHTML(t, null)).join('') : '<p class="mut">Rien pour l\'instant</p>'}</div>`,
    'Espèces',
  );
  sh.querySelectorAll('[data-cadd]').forEach(
    b =>
      (b.onclick = () => {
        closeSheet(true);
        addSheet({ cash: true, kind: b.dataset.cadd });
      }),
  );
  sh.querySelector('[data-cadj]').onclick = () => cashAdjust();
  sh.querySelectorAll('.tx[data-id]').forEach(b =>
    b.addEventListener(
      'click',
      e => {
        e.stopPropagation();
        detailFrom(b.dataset.id, cashSheet);
      },
      true,
    ),
  );
}
function cashAdjust() {
  const w = wallet();
  openSheet(
    `${HEAD('Ajuster les espèces')}<label class="f" for="cjV">Ce que tu as vraiment (€)</label><input id="cjV" inputmode="decimal" value="" placeholder="${eur2(Math.max(0, w.bal))}" data-def="${eur2(Math.max(0, w.bal))}">
   <div id="cjD"></div><div class="sfoot"><button data-close>Annuler</button><button class="pri" id="cjOk">Enregistrer</button></div>`,
    'Ajuster',
  );
  const parted = gap => {
    const P = cashSpread(gap, w);
    return P.length > 1
      ? `<div class="kv" style="margin-top:12px">${P.map(x => `<div><span>${esc(cap(E.pYMD(x.d).toLocaleDateString('fr-FR', { month: 'long' })))}</span><b class="tn">${esc(fm(x.v))}</b></div>`).join('')}</div>`
      : '';
  };
  const upd = () => {
    const v = cents($('cjV').value),
      d = v == null ? 0 : v - w.bal;
    $('cjD').innerHTML =
      d < 0
        ? `<label class="f" for="cjC">Les ${esc(fm(-d))} qui manquent sont partis en</label><select id="cjC">${catOptions(S.cashCat || 'divers')}</select>${parted(-d)}`
        : d > 0
          ? `<label class="f" for="cjC">Les ${esc(fm(d))} en plus viennent de</label><select id="cjC">${catOptions('rev_autre')}</select>`
          : '';
  };
  $('cjV').oninput = upd;
  upd();
  $('cjOk').onclick = () => {
    const v = cents(fval('cjV'));
    if (wrong(['cjV', v == null || v < 0, NOAMT])) return;
    const d = v - w.bal;
    if (!d) {
      closeSheet(true);
      return;
    }
    const c = $('cjC')?.value || (d < 0 ? 'divers' : 'rev_autre');
    if (d < 0) S.cashCat = c;
    const now = iso(new Date()),
      P = d < 0 ? cashSpread(-d, w) : [{ d: now.slice(0, 10), v: d }];
    if (!S.cash?.d && !w.L.length) S.cash = { d: now.slice(0, 10), v, setAt: Date.now() };
    else {
      TX.push(
        ...P.map(x =>
          E.derive({
            id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
            src: 'manuel',
            acct: 'cash',
            lbl: d < 0 ? 'Espèces non détaillées' : 'Espèces en plus',
            amt: d < 0 ? -x.v : x.v,
            ud: x.d === now.slice(0, 10) ? now : x.d + 'T12:00',
            created: Date.now(),
            adj: true,
            cat: c,
            userCat: true,
            csrc: 'toi',
            conf: 1,
          }),
        ),
      );
      reindex();
    }
    closeSheet(true);
    save();
    render();
  };
}
function dashExtras(d) {
  const s = stats(0),
    now = new Date(),
    out = [];
  const cp = capCard();
  if (cp) out.push(cp);
  const al = budAlerts(s);
  if (al.length)
    out.push(
      `<div class="alrt">${al
        .slice(0, 4)
        .map(
          a =>
            `<button data-goto="budgets" class="${a.r >= 1 ? 'over' : ''}">${icon(a.g, 's')}${esc(GROUPS[a.g][0])} ${a.r >= 1 ? '+' + esc(f0(a.v - a.b)) : Math.round(a.r * 100) + ' %'}</button>`,
        )
        .join('')}</div>`,
    );
  const ow = owedList().filter(o => !o.done);
  if (ow.length)
    out.push(
      `<button class="rmd" data-act="owed">${icon('revenus', 's')}<span class="sp"><b>On te doit ${esc(f0(ow.reduce((a, o) => a + o.left, 0)))}</b><small>${esc([...new Set(ow.map(o => o.who))].slice(0, 3).join(', '))}</small></span><svg class="i"><use href="#i-r"/></svg></button>`,
    );
  const sv = savedIn(s),
    ns = noSpend(),
    ep = epEff();
  if (((sv.out || ep) && !demo) || ns)
    out.push(
      `<div class="minis">${sv.out || ep ? `<button class="mini" data-goto="budgets"><small>Mis de côté</small><b class="tn ${sv.net >= ep && sv.net > 0 ? 'pos' : ''}">${esc(f0(Math.max(0, sv.net)))}</b><span>${ep ? 'sur ' + esc(f0(ep)) + ' prévus' : 'vers tes livrets'}</span></button>` : ''}${ns ? `<div class="mini"><small>Jours sans dépense</small><b class="tn">${ns.month}</b><span>${ns.streak > 1 ? `ce mois-ci, dont ${ns.streak} d'affilée` : 'ce mois-ci'}</span></div>` : ''}</div>`,
    );
  const W = wallet();
  if (W.on && !demo)
    out.push(
      `<button class="rmd cashc" data-act="cash">${icon('transferts', 's').replace('#g-transferts', '#g-cash')}<span class="sp"><b>Espèces · ${esc(f0(W.bal))}</b><small>${esc(cashSay(W))}</small></span><svg class="i"><use href="#i-r"/></svg></button>`,
    );
  const li = S.imports.filter(m => m.status !== 'annulé').slice(-1)[0],
    ago = li ? Math.floor((Date.now() - li.at) / DAY) : null;
  if (ago != null && ago >= 7)
    out.push(
      `<button class="rmd" data-act="import">${icon('transferts', 's')}<span class="sp"><b>Dernier relevé il y a ${ago} jours</b><small>Importer</small></span><svg class="i"><use href="#i-up"/></svg></button>`,
    );
  if (s.elapsed <= 7 && !s.roll) {
    const pp = period(-1);
    if (inR(pp.as, pp.bs).length)
      out.push(
        `<button class="recap" data-act="month"><span><small>Ton mois</small><b>${esc(cap(monthData(-1).name))}</b></span><svg class="i" style="fill:#fff;stroke:none;width:24px;height:24px"><use href="#i-spark"/></svg></button>`,
      );
  }
  const m = now.getMonth();
  if (m === 11 || m === 0) {
    const y = m === 11 ? now.getFullYear() : now.getFullYear() - 1;
    if (wrapYears().includes(y))
      out.push(
        `<button class="recap y" data-act="wrapy" data-y="${y}"><span><small>Ton année</small><b>${y}</b></span><svg class="i" style="fill:#fff;stroke:none;width:24px;height:24px"><use href="#i-spark"/></svg></button>`,
      );
  }
  const b = d.querySelector('.balc');
  if (out.length) (b || d.lastElementChild).insertAdjacentHTML('afterend', out.join(''));
}
// Le repère du graphique : une journée normale, pas le budget divisé par trente
const dayUsual = (s, days) =>
  Math.max(1, (s.live && s.pace?.n) || s.sp.tot / Math.max(1, s.live ? s.elapsed : days));
function renderDash0() {
  if (!demo && TX.length && !onbShown && ov.hidden && onbMissing().length) {
    onbShown = true;
    setTimeout(() => {
      if (ov.hidden && onbMissing().length) onbStart();
    }, 500);
  }
  const s = stats(homeOff),
    past = homeOff < 0,
    d = $('dash');
  const days = Math.round((s.b - s.a) / DAY),
    lim = Math.max(1, s.dispo),
    spentPct = Math.min(100, pct(s.sp.tot, lim)),
    dayPct = Math.min(100, Math.round((s.elapsed / days) * 100));
  const ent = Object.entries(s.sp.m).sort((a, b) => b[1] - a[1]),
    nChk = TX.filter(t => toCheck(t) && !t.userCat).length,
    mon = E.pYMD(s.as).toLocaleDateString('fr-FR', { month: 'long' }),
    over = s.rav < 0;
  const F = past ? null : mtFace(s),
    rest = F ? F.left : s.rav;
  // Le budget peut promettre plus que ce qu'il y a en banque
  const bk = past || rest < 0 || demo || F?.still ? null : balNow(),
    pk = bk && S.bal.acct !== 'cash' ? Math.max(0, wallet().bal) : 0,
    low =
      bk && bk.v + pk < rest
        ? `<div class="hs">mais <b>${esc(f0(bk.v))}</b> sur ton compte${pk >= 100 ? ` et <b>${esc(f0(pk))}</b> en espèces` : ''}</div>`
        : '';
  const dv = s.sp.tot - s.psp.tot,
    pm = E.pYMD(period(homeOff - 1).as).toLocaleDateString('fr-FR', { month: 'short' }),
    pp = s.psp.tot ? pct(dv, s.psp.tot) : null,
    cmp =
      pp == null
        ? ''
        : s.psp.tot < 2000 || Math.abs(pp) > 300
          ? `${f0(s.psp.tot)} ${s.roll || s.a.getDate() !== 1 ? 'avant' : 'en ' + pm}`
          : pp === 0
            ? s.roll || s.a.getDate() !== 1
              ? "comme la période d'avant"
              : `comme en ${pm}`
            : `vs ${s.roll || s.a.getDate() !== 1 ? 'avant' : pm}`,
    delta = /^vs /.test(cmp)
      ? `<span class="dlt ${dv > 0 ? 'bad' : 'good'}">${esc(pctS(dv, s.psp.tot))}</span>`
      : '';
  d.innerHTML = `<div class="mnav${s.roll ? ' solo' : ''}">${s.roll ? '' : `<button class="ib" data-mo="-1" aria-label="Mois précédent" ${homeCan(-1) ? '' : 'disabled'}><svg class="i"><use href="#i-l"/></svg></button>`}<button class="pchip" data-act="period"><svg class="i"><use href="#i-cal"/></svg><b>${esc(s.roll || s.a.getDate() === 1 ? periodName(s) : dShort(s.as) + ' → ' + dShort(dkey(addD(s.b, -1))))}</b>${s.roll ? `<span>${esc(dShort(s.as))} → ${esc(dShort(dkey(addD(s.b, -1))))}</span>` : ''}<svg class="i" style="width:14px;height:14px;opacity:.6"><use href="#i-down"/></svg></button>${s.roll ? '' : `<button class="ib" data-mo="1" aria-label="Mois suivant" ${past ? '' : 'disabled'}><svg class="i"><use href="#i-r"/></svg></button>`}</div><button class="hero${past ? ' past' : ''}" data-kpi="rav"><span class="orb"></span>${
    F
      ? mtHero(F, low)
      : `<div class="hl">${over ? 'Dépassement' : past ? "Il t'est resté" : 'Il te reste'}</div>
     <div class="hv">${esc(f0(Math.abs(s.rav)))}</div><div class="hs">${over ? 'au-dessus de ton budget' : past ? 'sur ton budget du mois' : s.roll ? 'sur ton dernier mois' : `${dayTight(low ? Math.max(0, bk.v + pk) : s.rav, s.dl) ? `soit <b>${esc(f0(low ? Math.min(s.perDay, Math.max(0, bk.v + pk) / Math.max(1, s.dl)) : s.perDay))} par jour</b> · ` : ''}${s.dl} jour${s.dl > 1 ? 's' : ''} restant${s.dl > 1 ? 's' : ''}`}</div>${low}
     <div class="hbar"><i class="${s.sp.tot > (lim * dayPct) / 100 ? 'over' : ''}" style="width:${spentPct}%"></i><b style="left:calc(${dayPct}% - 1px)"></b></div>
     <div class="hrow"><span>${esc(f0(s.dispo))} de budget − ${esc(f0(s.sp.tot))} dépensés${s.up >= 50 ? ` − ${esc(f0(s.up))} à venir` : ''}</span></div>${MT_WHY}`
  }</button>${!past && mtK() === 'fois' ? mtStrip(s) : ''}
   <div class="tiles">${[
     [
       'spent',
       'Dépensé',
       f0(s.sp.tot),
       cmp,
       s.rb ? `${esc(f0(s.gross))} payés<br><i class="pos">+${esc(f0(s.rb))} remboursés</i>` : '',
       delta,
     ],
     [
       'inc',
       'Entrées',
       f0(s.inc),
       s.expIn
         ? '+' + f0(s.expIn) + ' attendus'
         : past
           ? 'sur la période'
           : 'prévu ' + f0(s.revPlan),
     ],
     ...(past
       ? [
           ['avg', 'Par jour', f0(Math.round(s.sp.tot / Math.max(1, days))), 'en moyenne'],
           ['ops', 'Opérations', String(s.cur.length), 'sur la période'],
         ]
       : [
           [
             'up',
             'À venir',
             f0(s.up),
             s.upL.length
               ? s.upL.length + ' prélèvement' + (s.upL.length > 1 ? 's' : '')
               : 'rien de prévu',
           ],
           s.roll
             ? ['spent', 'Par jour', f0(Math.round(s.sp.tot / Math.max(1, days))), 'en moyenne']
             : [
                 'proj',
                 'Fin de période',
                 s.proj != null ? f0(s.proj) : 'Trop tôt',
                 s.proj != null ? 'dépenses estimées' : 'pas assez de données',
               ],
         ]),
   ]
     .map(
       k =>
         `<button class="tile" data-kpi="${{ avg: 'spent', ops: 'spent' }[k[0]] || k[0]}"><span class="tic t-${{ avg: 'proj', ops: 'up' }[k[0]] || k[0]}"><svg class="i"><use href="#i-${{ spent: 'up', inc: 'up', up: 'repeat', proj: 'chart', ops: 'list' }[k[0]] || 'chart'}"/></svg></span><small>${k[1]}</small><b>${esc(k[2])}</b><span class="tv">${k[5] || ''}${esc(k[3])}</span>${k[4] ? `<span class="t2">${k[4]}</span>` : ''}</button>`,
     )
     .join('')}</div>${
     past
       ? ''
       : (() => {
           const n = balNow(),
             pj = n ? balProj(s) : null;
           return `<button class="balc" data-act="bal"><span class="ic" style="--c:var(--acc)"><svg><use href="#i-bank"/></svg></span><span class="sp"><small>Solde estimé</small><b class="tn">${n ? esc(fm(n.v)) : 'Ajouter mon solde'}</b></span>${n && pj != null ? `<span class="r"><small>${s.roll ? 'avec prévus' : 'fin de période'}</small><b class="tn ${pj < 0 ? 'neg' : ''}">≈ ${esc(f0(pj))}</b></span>` : ''}</button>`;
         })()
   }
   ${trialSoon() && !past ? `<button class="cta wide" data-goto="abonnements">${icon('abo')}<span class="sp"><b>Essai ${esc(trialSoon().name)} : ${esc(fm(trialSoon().amt))} le ${esc(dNear(ymd(trialSoon().next)))}</b></span><svg class="i"><use href="#i-r"/></svg></button>` : ''}
   ${nChk && !past ? `<button class="cta wide" data-goto="trier">${icon('a_classer')}<span class="sp"><b>${nChk} opération${nChk > 1 ? 's' : ''} à trier</b></span><svg class="i"><use href="#i-r"/></svg></button>` : ''}
   ${S.held.length && !past ? `<button class="cta wide" data-goto="imports">${icon('transferts')}<span class="sp"><b>${S.held.length} ligne${S.held.length > 1 ? 's' : ''} d'import à vérifier</b></span><svg class="i"><use href="#i-r"/></svg></button>` : ''}
   <div class="card chartc wide"><div class="row"><h3 class="sp">Dépenses par jour</h3><span class="sm mut dbud">en moyenne ${esc(f0(dayUsual(s, days)))}/jour</span></div><div class="fig" id="daily"></div></div>
   ${ent.length ? `<div class="cats wide" role="list">${ent.map(([g, x]) => `<button class="cat" role="listitem" data-go="g:${g}">${icon(g)}<span><b>${esc(f0(x))}<em>${pct(x, s.sp.tot)} %</em></b><small>${esc(GROUPS[g][0])}</small></span></button>`).join('')}</div>` : ''}`;
  drawDaily(s);
}
function drawDaily(s) {
  const box = $('daily');
  if (!box) return;
  const days = Math.round((s.b - s.a) / DAY),
    by = Array(days).fill(0),
    nb = Array(days).fill(0);
  s.cur.forEach(t => {
    if (t.amt >= 0) return;
    const i = E.dayDiff(t.d, s.as);
    if (i < 0 || i >= days) return;
    let c = 0;
    parts(t).forEach(p => {
      if (!isTr(p.c)) {
        by[i] -= p.v;
        c = 1;
      }
    });
    nb[i] += c;
  });
  // Un ou deux jours hors norme écraseraient tous les autres : leur barre est coupée et chiffrée
  const ideal = dayUsual(s, days),
    big = by.slice().sort((a, b) => b - a),
    base = k => Math.max(ideal * 1.6, big[k] || 0),
    cut = [2, 1].find(k => big[k - 1] > 2.5 * base(k)) || 0,
    top0 = base(cut) * 1.12,
    raw = top0 / 3,
    pw = 10 ** Math.floor(Math.log10(raw)),
    st = [1, 2, 5, 10].map(m => m * pw).find(m => m >= raw),
    top = Math.ceil(top0 / st) * st;
  const dayOf = i => dkey(addD(s.a, i));
  const draw = () => {
    const W = box.clientWidth,
      H = box.clientHeight;
    if (!W) return;
    const Lp = Math.max(30, String(f0(top)).length * 6.4 + 8),
      Rp = 4,
      B = 20,
      T = cut ? 24 : 8,
      PH = H - T - B,
      bw = (W - Lp - Rp) / days,
      X = i => Lp + i * bw,
      y = v => T + PH * (1 - Math.min(v, top) / top);
    let h = '',
      hit = '';
    const F = n => n.toFixed(1),
      bp = (x, y0, w, hh, r) => {
        r = Math.min(r, hh, w / 2);
        return hh <= 0
          ? `M${F(x)} ${F(y0)}h${F(w)}`
          : `M${F(x)} ${F(y0 + hh)}V${F(y0 + r)}Q${F(x)} ${F(y0)} ${F(x + r)} ${F(y0)}H${F(x + w - r)}Q${F(x + w)} ${F(y0)} ${F(x + w)} ${F(y0 + r)}V${F(y0 + hh)}Z`;
      };
    for (let v = st; v <= top + 1e-9; v += st)
      h += `<line x1="${Lp}" x2="${W - Rp}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="var(--line)"/><text x="${Lp - 6}" y="${(y(v) + 4).toFixed(1)}" font-size="10.5" fill="var(--mut)" text-anchor="end">${esc(f0(v))}</text>`;
    h += `<line class="idl" x1="${Lp}" x2="${W - Rp}" y1="${y(ideal).toFixed(1)}" y2="${y(ideal).toFixed(1)}" stroke="var(--mut)" stroke-dasharray="3 4" opacity=".7"/>`;
    by.forEach((v, i) => {
      const x = X(i),
        today = i === s.elapsed - 1,
        fut = i >= s.elapsed,
        hh = Math.min(PH, Math.max(v ? 3 : 0, PH - (y(v) - T))),
        bx = (x + bw * 0.16).toFixed(1),
        bwid = Math.max(2, bw * 0.68).toFixed(1);
      const day = dayOf(i);
      h += `<path class="b" d="${bp(+bx, H - B - hh, +bwid, hh, Math.min(4, bw * 0.3))}" fill="${fut ? 'var(--surf3)' : v > ideal ? 'var(--warn)' : 'var(--acc)'}" opacity="${today ? 1 : fut ? 0.6 : 0.88}" style="animation-delay:${Math.round(i * 14)}ms"/>`;
      if (v > top) {
        const bk = T + 12;
        h += `<path d="M${F(+bx - 3)} ${bk + 4}l${F(+bwid + 6)} -8" stroke="var(--surf)" stroke-width="3"/>`;
        if (v === big[0] || Math.abs(i - by.indexOf(big[0])) * bw > 56)
          h += `<text x="${F(Math.min(W - Rp - 22, Math.max(Lp + 22, x + bw / 2)))}" y="${T - 8}" font-size="12" font-weight="700" fill="var(--ink)" text-anchor="middle">${esc(f0(v))}</text>`;
      }
      if (fut)
        h += `<rect x="${bx}" y="${(H - B - 3).toFixed(1)}" width="${bwid}" height="3" fill="var(--surf3)"/>`;
      hit += `<rect class="hit" x="${x.toFixed(1)}" y="0" width="${bw.toFixed(1)}" height="${H}"${fut ? '' : ` data-day="${day}"`}><title>${esc(dShort(day))} : ${esc(fm(v))}</title></rect>`;
    });
    h += `<line x1="${Lp}" x2="${W - Rp}" y1="${H - B}" y2="${H - B}" stroke="var(--line)"/>`;
    [0, Math.floor(days / 2), days - 1].forEach((i, k) => {
      h += `<text x="${k === 0 ? Lp : k === 2 ? W - Rp : X(i) + bw / 2}" y="${H - 4}" font-size="11" fill="var(--mut)" text-anchor="${k === 0 ? 'start' : k === 2 ? 'end' : 'middle'}">${esc(dShort(dayOf(i)))}</text>`;
    });
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Dépenses par jour, en orange les jours au-dessus de ta moyenne">${h}${hit}</svg><div class="ctip" hidden></div>`;
    box._hov = e => {
      const tip = box.querySelector('.ctip'),
        bars = box.querySelectorAll('.b');
      bars.forEach(r => r.classList.remove('on'));
      const i = e ? Math.floor((e.clientX - box.getBoundingClientRect().left - Lp) / bw) : -1;
      if (e && i !== box._at && e.pointerType !== 'mouse') buzz(3);
      box._at = i;
      if (!e || i < 0 || i >= days) {
        box.classList.remove('hov');
        if (tip) tip.hidden = true;
        return;
      }
      bars[i].classList.add('on');
      box.classList.add('hov');
      const day = dayOf(i),
        v = by[i],
        fut = i >= s.elapsed,
        wd = E.pYMD(day).toLocaleDateString('fr-FR', { weekday: 'long' });
      tip.innerHTML = `<small>${esc(wd)} ${esc(dShort(day))}</small><b>${fut ? 'à venir' : esc(fm(v))}</b>${fut ? '' : `<span${v > ideal ? ' class="w"' : ''}>${v ? `${nb[i]} achat${nb[i] > 1 ? 's' : ''} · ${v > ideal ? '+' + esc(f0(v - ideal)) + ' au-dessus' : 'dans le budget'}` : 'aucune dépense'}</span>`}`;
      tip.hidden = false;
      const tw = tip.offsetWidth,
        th = tip.offsetHeight,
        cx = Math.min(W - tw / 2, Math.max(tw / 2, X(i) + bw / 2)),
        bt = y(fut ? 0 : v);
      tip.style.left = cx + 'px';
      tip.style.top = Math.max(0, Math.min(bt - th - 8, H - B - th - 8)) + 'px';
    };
  };
  if (!box._pm) {
    box._pm = 1;
    box.addEventListener('pointermove', e => box._hov && box._hov(e));
    box.addEventListener('pointerdown', e => box._hov && box._hov(e));
    box.addEventListener('pointerleave', () => box._hov && box._hov(null));
  }
  if (!box._ro) {
    box._ro = new ResizeObserver(() => box._draw && box._draw());
    box._ro.observe(box);
  }
  box._draw = draw;
  draw();
}
$('dash').addEventListener('click', e => {
  const k = e.target.closest('[data-kpi]');
  if (k) {
    kpiExplain(k.dataset.kpi);
    return;
  }
  const mc = e.target.closest('[data-merch]');
  if (mc) {
    showList({ q: mc.dataset.merch, ...homeP(), type: 'out' });
    return;
  }
  const g = e.target.closest('[data-go]');
  if (g) {
    showList({ cat: g.dataset.go, ...homeP(), type: 'out' });
    return;
  }
  const r = e.target.closest('[data-day]');
  if (r) {
    showList({ period: 'custom', from: r.dataset.day, to: r.dataset.day });
    return;
  }
  const gt = e.target.closest('[data-goto]');
  if (gt) {
    location.hash = '#' + gt.dataset.goto;
    return;
  }
  const rt = e.target.closest('.tx[data-id]');
  if (rt) openDetail(rt.dataset.id);
});
function renderOpsTop() {
  const n = TX.filter(t => toCheck(t) && !t.userCat).length;
  $('opsTop').innerHTML = n
    ? `<button class="cta wide" data-goto="trier" style="margin-bottom:12px">${icon('a_classer')}<span class="sp"><b>${n} à trier</b></span><svg class="i"><use href="#i-r"/></svg></button>`
    : '';
  $('opsTop').insertAdjacentHTML(
    'beforeend',
    linkChip().replace('margin-top:10px', 'margin:0 0 12px'),
  );
}
$('opsTop').addEventListener('click', e => {
  const gt = e.target.closest('[data-goto]');
  if (gt) location.hash = '#' + gt.dataset.goto;
  if (e.target.closest('[data-lkrev]')) linkReview();
});

function kpiExplain(k) {
  if (k === 'rav') return budHow(homeOff);
  const s = stats(homeOff);
  const go = f =>
    `<button class="pri" data-golist='${esc(JSON.stringify(f))}'>Voir les opérations</button>`;
  const per = { period: homeOff === 0 ? 'month' : 'custom', from: s.as, to: dkey(addD(s.b, -1)) };
  const X = {
    spent: [
      'Dépensé',
      `<p>Somme de tes dépenses du ${dShort(s.as)} ${s.live ? "à aujourd'hui" : 'au ' + dShort(dkey(addD(s.b, -1)))}, ventilations et « ma part » appliquées, transferts et retraits exclus : <b>${fm(s.sp.tot)}</b>.</p>${s.rb ? `<p>Payé ${fm(s.gross)} − remboursé ${fm(s.rb)}${s.gross - s.rb !== s.sp.tot ? ' − parts des autres ' + fm(s.gross - s.rb - s.sp.tot) : ''} = <b>${fm(s.sp.tot)}</b></p>` : ''}`,
      { ...per, type: 'out' },
    ],
    inc: [
      'Entrées',
      `<p>Reçu sur la période, hors transferts : <b>${fm(s.inc)}</b>.${s.refd ? ` Remboursements déjà retirés de tes dépenses : ${fm(s.refd)}.` : ''}${s.inc - wages(s.cur) ? ` Dont ${fm(s.inc - wages(s.cur))} de remboursements au-delà de tes dépenses.` : ''}</p>${s.inL.length ? `<p>Attendu d'ici la fin : ${s.inL.map(o => esc(o.s.name) + (o.s.vamt ? ' ≈ +' : ' +') + fm(o.s.exp ?? o.s.amt) + (ymd(o.d) < dkey(new Date()) ? ', prévu le ' : ' vers le ') + dShort(ymd(o.d))).join(', ')}</p>` : ''}`,
      { ...per, type: 'in' },
    ],
    up: [
      'Prélèvements à venir',
      `<p>${s.upL.map(o => `${dShort(ymd(o.d))} · ${esc(o.s.name)} : ${fm(o.s.amt)}${o.s.status !== 'confirmé' ? ' (estimé)' : ''}${ymd(o.d) < dkey(new Date()) ? ' · pas encore dans tes relevés' : ''}`).join('<br>') || 'Aucun'}</p><p class="sm mut">Les abonnements déjà payés ce mois sont dans « Dépensé », pas ici.</p>`,
      null,
    ],
    proj: [
      'Projection',
      s.proj != null
        ? `<p>${fm(s.sp.tot)} + moyenne ${fm(Math.round(s.avg))}/jour (hors abonnements et exceptionnelles, sur ${s.pace.days} jours d'historique) × ${s.dl} jours + ${fm(s.up)} de prélèvements = <b>${fm(s.proj)}</b>.</p><p class="sm mut">C'est une estimation, pas une donnée constatée.</p>`
        : "<p>Pas assez d'historique (moins de 7 jours).</p>",
      null,
    ],
  }[k];
  if (!X) return;
  openSheet(`${HEAD(X[0])}${X[1]}${X[2] ? go(X[2]) : ''}`, X[0]);
  sh.querySelector('[data-golist]')?.addEventListener('click', e => {
    closeSheet(true);
    showList(JSON.parse(e.target.dataset.golist));
  });
}
let bilBusy = false,
  bilErr = false;
function bilPaint() {
  const b = $('bilan'),
    o = S.bilan;
  if (!b) return;
  b.disabled = bilBusy;
  if (bilBusy) b.textContent = 'Claude écrit…';
  else if (bilErr || o?.t) b.textContent = 'Réécrire';
  if (bilErr) $('bilanOut').innerHTML = '<p class="mut">Claude n\'a pas pu écrire le bilan.</p>';
  else if (o?.t)
    $('bilanOut').innerHTML =
      `<p class="sm mut">Écrit le ${esc(new Date(o.at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }))}</p><p style="white-space:pre-wrap;background:var(--surf2);padding:12px;border-radius:12px">${esc(o.t)}</p><p class="sm ${o.bad ? '' : 'mut'}" style="${o.bad ? 'color:var(--warn)' : ''}">${o.bad ? 'Chiffre absent de tes totaux : ' + esc(o.bad) + ". Fie-toi aux chiffres de l'app." : 'Chaque chiffre a été retrouvé dans tes totaux.'}</p>`;
}
async function aiBilan(s) {
  const ns = nights(s.as, s.bs);
  const ag = {
    période: `du ${dShort(s.as)} au ${dShort(dkey(addD(s.b, -1)))}`,
    dépensé: fm(s.sp.tot),
    dépensé_mêmes_jours_période_précédente: fm(s.psp.tot),
    revenus: fm(s.inc),
    reste_à_vivre_par_jour: s.perDay != null ? f0(s.perDay) : 'période passée',
    par_catégorie: Object.fromEntries(
      Object.entries(s.sp.m).map(([k, v]) => [GROUPS[k][0], fm(v)]),
    ),
    sorties: ns.length,
    abonnements_par_mois: fm(s.sb.filter(aboPaid).reduce((a, x) => a + x.mon, 0)),
  };
  ag.habitudes = habits()
    .slice(0, 4)
    .map(
      h =>
        `${h.name} : ${h.n} fois en 3 mois, ${fm(h.avg)} en moyenne${h.svM >= 100 ? ', économie possible ' + fm(h.svM) + ' par mois' : ''}`,
    );
  if ((S.plans || []).some(p => !p.done))
    ag.achats_prévus = S.plans.filter(p => !p.done).map(p => p.name.slice(0, 40) + ' ' + fm(p.amt));
  const nb = balNow();
  if (nb) ag.solde_estimé = fm(nb.v);
  const facts = Object.entries(ag).flatMap(([k, v]) =>
    v && typeof v === 'object'
      ? Object.entries(v).map(([n, x]) => `${k} : ${Array.isArray(v) ? '' : n + ' '}${x}`)
      : `${k} : ${v}`,
  );
  const txt = JSON.stringify(ag);
  bilBusy = true;
  bilErr = false;
  bilPaint();
  try {
    const o = { ...aiOpts('bilan'), cache: false };
    const r = await (sample.task
      ? sample.task('bilan', { ton: S.ton === 'cash' ? 'cash' : 'neutre', chiffres: facts }, o)
      : sample(
          `Écris un bilan de la période en 4 phrases courtes : ce qui a coûté le plus, une habitude où il peut gratter, et si ses achats prévus passent, en français, ton ${S.ton === 'cash' ? 'direct comme un pote, sans morale' : 'neutre'}. Pas de tiret cadratin. Utilise UNIQUEMENT les chiffres ci-dessous recopiés tels quels, n'en calcule aucun. Rien de culpabilisant.\n${txt}`,
          o,
        ));
    const t = r.text.trim(),
      nums = (t.match(/\d[\d   ]*(,\d+)?/g) || []).map(x => x.replace(/[\s  ]/g, '')),
      flat = txt.replace(/[\s  ]/g, ''),
      bad = nums.filter(n => n.length > 1 && !flat.includes(n));
    S.bilan = { at: Date.now(), t, bad: bad.join(', ') };
    save();
    if (view !== 'analyse')
      toast('Ton bilan est écrit', {
        label: 'Voir',
        fn: () => {
          anaTab = 'projection';
          location.hash = '#analyse';
        },
      });
  } catch (e) {
    bilErr = true;
  } finally {
    bilBusy = false;
    bilPaint();
  }
}
