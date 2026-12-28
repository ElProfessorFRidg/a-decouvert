// Achats payés en plusieurs fois : { id, name, cat, amt (un paiement), n, d (le premier) }.
// Ce qui reste tombe à date fixe, puis s'arrête : ni un abonnement, ni une habitude.
const BNPL =
  /\b(klarna|alma|scalapay|floa|oney|cofidis|cetelem|sofinco|younited|clearpay|pledg|payin[34])\b|\b[2-4] ?x\b|\b(4x|3x|pay in [34])\b/;
const foisDay = (p, i) => {
  const a = E.pYMD(p.d),
    x = new Date(a.getFullYear(), a.getMonth() + i, 1);
  return new Date(
    x.getFullYear(),
    x.getMonth(),
    Math.min(a.getDate(), mLen(x.getFullYear(), x.getMonth())),
  );
};
// La première part est souvent plus chère de quelques centimes, ou de petits frais
const foisFits = (p, t) =>
  t.amt < 0 &&
  (p.tx === t.id ||
    (p.k === mkey(t) &&
      Math.abs(-t.amt - p.amt) <= Math.max(150, p.amt * 0.04) &&
      t.d.slice(0, 10) >= ymd(addD(E.pYMD(p.d), -4)) &&
      t.d.slice(0, 10) <= ymd(addD(foisDay(p, p.n - 1), 12))));
const foisOf = t => (S.fois || []).find(p => foisFits(p, t));
const foisTx = () =>
  once('foistx', () => {
    const m = new Map();
    if (S.fois?.length)
      TX.forEach(t => {
        const p = t.amt < 0 && foisOf(t);
        if (p) m.set(t.id, p.id);
      });
    return m;
  });
// Les achats en cours, avec la forme d'un prélèvement régulier qui aurait une dernière date.
function foisRuns() {
  if (!S.fois?.length) return [];
  const from = dueFrom(dkey(new Date())),
    seen = foisTx();
  return S.fois
    .map(p => {
      const ids = [...seen].filter(x => x[1] === p.id).map(x => x[0]);
      let paid = 0;
      while (paid < p.n && foisDay(p, paid) < from) paid++;
      paid = Math.min(p.n, Math.max(paid, ids.length));
      return {
        k: 'f:' + p.id,
        fois: p,
        name: p.name,
        cat: CAT[p.cat] ? p.cat : 'en_ligne',
        amt: p.amt,
        step: 0,
        dom: E.pYMD(p.d).getDate(),
        freq: 'mensuel',
        next: foisDay(p, Math.min(paid, p.n - 1)),
        until: foisDay(p, p.n - 1),
        status: 'confirmé',
        ids,
        paid,
        left: p.n - paid,
        rest: (p.n - paid) * p.amt,
      };
    })
    .filter(r => r.left > 0)
    .sort((a, b) => a.next - b.next);
}
const nth = i => (i === 1 ? '1er' : i + 'e');
function foisRow(t) {
  const p = foisOf(t);
  if (!p) return '';
  const r = foisRuns().find(x => x.fois === p);
  return `<button class="owed ${r ? '' : 'ok'}" data-fois="${esc(p.id)}"><span class="sp"><small>${r ? `En ${p.n} fois, ${r.paid} payé${r.paid > 1 ? 's' : ''}` : `En ${p.n} fois`}</small><b>${r ? `Reste ${esc(fm(r.rest))}` : 'Tout est payé'}</b></span>${r ? `<b class="tn">${esc(dShort(ymd(r.next)))}</b>` : ''}</button>`;
}
const foisAsk = t => -t.amt >= 5000 || BNPL.test(E.normSearch((t.lbl || '') + ' ' + (t.sug || '')));
function foisCard() {
  const L = foisRuns();
  return `<div class="card" style="margin-top:12px" id="foisC"><div class="row" style="flex-wrap:nowrap"><span class="sp"><h3>En plusieurs fois</h3>${L.length ? `<small class="mut">Reste ${esc(fm(L.reduce((x, r) => x + r.rest, 0)))}</small>` : ''}</span><button class="soft" data-fois=""><svg class="i" style="vertical-align:-4px"><use href="#i-plus"/></svg> Ajouter</button></div>${L.map(
    r =>
      `<button class="foisr" data-fois="${esc(r.fois.id)}">${cic(r.cat, 's')}<span class="sp"><b>${esc(r.name)}</b><small>${esc(fm(r.amt))} le ${esc(dShort(ymd(r.next)))}</small><i class="fbar" style="--n:${r.fois.n}" role="img" aria-label="${r.paid} sur ${r.fois.n} payés">${[...Array(r.fois.n)].map((_, i) => `<i${i < r.paid ? ' class="on"' : ''}></i>`).join('')}</i></span><b class="tn">${esc(fm(r.rest))}</b></button>`,
  ).join('')}</div>`;
}
// Ouverte depuis une dépense, tout est déjà rempli : il ne reste que le nombre de paiements.
function foisSheet(id, t) {
  const p = (S.fois || []).find(x => x.id === id),
    today = dkey(new Date()),
    src = p || { n: 4, d: today },
    N = [...new Set([2, 3, 4, 10, 12, src.n])].sort((a, b) => a - b),
    // Des paiements identiques déjà passés chez le même commerçant : celui-ci n'est pas le premier
    before = t
      ? TX.filter(
          x =>
            x !== t &&
            x.d < t.d &&
            mkey(x) === mkey(t) &&
            Math.abs(x.amt - t.amt) <= 150 &&
            E.dayDiff(t.d.slice(0, 10), x.d.slice(0, 10)) <= 100,
        ).length
      : 0;
  openSheet(
    `${HEAD('En plusieurs fois')}${t || p ? '' : `<label class="f" for="foN">Achat</label><input id="foN" maxlength="40" placeholder="Téléphone, canapé">`}
    <label class="f" for="foC">Nombre de paiements</label><select id="foC">${N.map(n => `<option value="${n}" ${n === src.n ? 'selected' : ''}>${n}</option>`).join('')}</select>
    <div class="g2" style="margin-top:12px"><div><label class="f" for="foA">Chaque paiement (€)</label><input id="foA" inputmode="decimal" value="${p || t ? esc(eur2(p ? p.amt : -t.amt)) : ''}"></div><div id="foW">${
      t && !p
        ? ''
        : `<label class="f" for="foD">Premier paiement</label><input id="foD" type="date" value="${esc(src.d)}">`
    }</div></div>
    <div id="foL" aria-live="polite"></div>
    <div class="sfoot">${p ? '<button class="dan" id="foX">Retirer</button>' : ''}<button class="pri" id="foOk">Enregistrer</button></div>`,
    'En plusieurs fois',
  );
  let at = Math.min(before, 3);
  const nums = () => {
      if (!t || p) return;
      const n = +$('foC').value;
      at = Math.min(at, n - 1);
      $('foW').innerHTML =
        `<label class="f" for="foI">Celui-ci est le</label><select id="foI">${[...Array(n)].map((_, i) => `<option value="${i}" ${i === at ? 'selected' : ''}>${nth(i + 1)}</option>`).join('')}</select>`;
      $('foI').onchange = e => {
        at = +e.target.value;
        draw();
      };
    },
    read = () => {
      const n = +$('foC').value,
        amt = cents($('foA').value);
      let d = $('foD')?.value || today;
      if ($('foI')) d = ymd(foisDay({ d: E.effDate(t).slice(0, 10) }, -at));
      return { n, amt: amt > 0 ? amt : null, d };
    },
    draw = () => {
      const o = read(),
        L = [...Array(o.n)].map((_, i) => foisDay(o, i));
      $('foL').innerHTML = o.amt
        ? `<div class="kv" style="margin-top:14px"><div><span>Total</span><span>${esc(fm(o.amt * o.n))}</span></div><div><span>Dernier paiement</span><span>${esc(dFull(ymd(L[o.n - 1])))}</span></div></div>`
        : '';
    };
  nums();
  draw();
  $('foC').onchange = () => {
    nums();
    draw();
  };
  $('foA').oninput = draw;
  if ($('foD')) $('foD').onchange = draw;
  const done = m => {
    closeSheet(true);
    save();
    render();
    if (detId && BYID.has(detId)) renderDetail();
    if (m) toast(m);
  };
  $('foOk').onclick = () => {
    const o = read(),
      name = p?.name || (t ? disp(t) : $('foN').value.trim());
    if (wrong(['foN', !name, "Dis ce que c'est"], ['foA', !o.amt, NOAMT])) return;
    if (p) Object.assign(p, o);
    else
      (S.fois ||= []).push({
        id: 'x' + Date.now().toString(36),
        name: name.slice(0, 40),
        cat: t && t.cat !== 'a_classer' ? t.cat : 'en_ligne',
        ...(t ? { k: mkey(t), tx: t.id } : {}),
        ...o,
      });
    const r = foisRuns().find(x => x.name === name && x.fois.n === o.n);
    done(r ? `Reste ${fm(r.rest)}, compté dans tes prévisions` : '');
  };
  if ($('foX'))
    $('foX').onclick = () => {
      S.fois = S.fois.filter(x => x !== p);
      done('Retiré');
    };
}
