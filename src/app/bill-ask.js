// La réponse à une question : le chiffre, la phrase, le dessin, puis d'où il vient.
const qView = (v, big) => {
  if (!v || !Array.isArray(v.rows)) return v?.k === 'line' ? '<div id="akG"></div>' : '';
  const R = v.rows.map(r => ({ ...r, v: +r.v || 0 })),
    top = Math.max(1, ...R.map(r => Math.max(r.v, +r.of || 0)));
  if (v.k === 'cols') {
    const many = R.length > 8;
    return `<div class="fmon akc${many ? ' many' : ''}" role="img" aria-label="${esc(R.map(r => `${r.n} ${f0(r.v)}`).join(', '))}">${R.map(r => `<span><b>${r.v && (!many || r.v === top) ? esc(f0(r.v).replace(/\s*€/, '')) : ''}</b><i style="height:${Math.max(3, Math.round((big * r.v) / top))}px" class="${r.v ? '' : 'z'}"></i><small>${esc(r.n)}</small></span>`).join('')}</div>`;
  }
  if (v.k === 'ops')
    return `<div class="list">${R.map(r => `<button class="lrow" data-op="${esc(r.id)}"><span class="sp"><b>${esc(r.n)}</b><small>${esc(cap(dLong(String(r.d))))}</small></span><b class="num">${esc(fm(r.v))}</b></button>`).join('')}</div>`;
  return `<div class="wrt5 akr">${R.map(r => {
    const tag = r.p ? 'button' : 'div';
    return `<${tag}${r.p ? ` data-page="${esc(r.p)}"` : ''}><span>${esc(r.n)}</span><i class="${r.of && r.v > r.of ? 'ko' : ''}" style="width:${Math.round((100 * r.v) / top)}%"></i><b class="num">${esc(f0(r.v))}</b></${tag}>`;
  }).join('')}</div>`;
};
function qGest(x) {
  const g = x.r?.geste;
  if (!g) return null;
  const fam = famKey(g.famille),
    c = Math.round((+g.montant || 0) * 100),
    ok = c >= 100 && c <= 1e8,
    date = /^\d{4}-\d\d-\d\d$/.test(g.date) && g.date > mToday() ? g.date : '',
    nom = cap(String(g.nom || '').slice(0, 40));
  if (g.quoi === 'budget' && fam && ok)
    return [`Fixer ${grpN(fam)} à ${f0(c)}`, () => (budSet(fam, c), renderAsk())];
  if (g.quoi === 'objectif' && nom && ok)
    return [`Créer l'objectif ${nom}`, () => goalSheet(-1, { n: nom, t: c })];
  if (g.quoi === 'achat' && nom && ok)
    return [
      `Prévoir ${nom}${date ? ` le ${dNear(date)}` : ''}`,
      () => {
        const p = planFor(c, nom) || { id: 'p' + Date.now().toString(36), name: nom, amt: c };
        p.when = date || ymd(addM(E.pYMD(mToday()), 1)).slice(0, 8) + '01';
        if (date) p.day = true;
        else delete p.day;
        if (!S.plans?.includes(p)) (S.plans || (S.plans = [])).push(p);
        save();
        toast(`${nom} est dans tes achats prévus`, { label: 'Voir', fn: () => goTo('plan') });
      },
    ];
  const n = Math.round(+g.montant || 0);
  if (g.quoi === 'defi' && fam && n >= 3 && n <= 60)
    return [
      `Défi, ${n} jours sans ${grpN(fam).toLowerCase()}`,
      () => defiStart({ c: 'g:' + fam, n }),
    ];
  if (g.quoi === 'essai' && x.sim)
    return [
      'Ouvrir cette simulation',
      () => {
        S.sim = x.sim;
        save();
        goTo('plan');
      },
    ];
  return null;
}
function renderAsk() {
  const v = $('v-demande'),
    th = threadOf(subView),
    keep = $('akI')?.value || '';
  if (!bill() && !subView) return askHome(v);
  if (!th?.L?.length) {
    v.innerHTML = `${headB(backB())}<h1 class="bt">Question effacée</h1>`;
    return;
  }
  const x = th.L.at(-1),
    busy = qBusy?.x === x,
    r = x.r,
    err = x.err || (!busy && !r ? 'La question a été coupée.' : ''),
    pic = r && x.C[r.dessin]?.vue,
    act = qGest(x),
    past = th.L.slice(0, -1)
      .filter(o => o.r)
      .reverse(),
    from = x.C.length
      ? `<details class="akd"><summary>D'où viennent ces chiffres${svgI('i-r', 18)}</summary>${x.C.map(c => `<div><b>${esc(c.d)}</b><ul>${c.l.map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>`).join('')}</details>`
      : '';
  if (!bill())
    askClassic(v, th, x, { busy, r, err, act, past, from, art: pic ? qView(pic, 96) : '' });
  else
    v.innerHTML = `${headB(backB('Fermer'), `<button class="nb box ic1" data-akx aria-label="Effacer cette question">${svgI('i-trash', 20)}</button>`)}
  <p class="akq">${esc(x.q)}</p>
  <div aria-live="polite">${
    busy
      ? `<div class="akw">${x.C.map(c => `<div class="aks1">${svgI('i-check', 20)}<span class="sp"><b>${esc(c.d)}</b><small>${esc(c.l[0])}</small></span></div>`).join('')}<div class="aks1 on"><i></i><span class="sp"><b>${x.C.length ? 'Claude lit les résultats' : 'Claude choisit quoi calculer'}</b></span></div></div>`
      : err
        ? `<p class="aka">${esc(err)}</p>`
        : r.titre
          ? `<h1 class="akt num" id="akT" style="${bigS(r.titre.length <= 5 ? 128 : r.titre.length <= 8 ? 84 : 56)}">${esc(r.titre)}</h1><p class="aka">${esc(r.texte)}</p>`
          : '<p class="aka">Claude a cité un chiffre qui n\'existe pas chez toi, sa phrase a été jetée. Voici ce que l\'app a calculé.</p>'
  }</div>
  ${pic ? qView(pic, 96) : ''}
  <div class="acts">${busy ? '<button class="cta alt" data-aks>Arrêter</button>' : err ? (canQ() ? '<button class="cta" data-akr>Réessayer</button>' : '') : act ? `<button class="cta" data-akg>${esc(act[0])}</button>` : ''}</div>
  ${busy ? '' : from}
  ${!busy && r?.suites?.length && canQ() ? `<div class="wrg aksu">${r.suites.map(q => `<button data-akq="${esc(q)}">${esc(q)}</button>`).join('')}</div>` : ''}
  ${!busy && canQ() ? `<form class="wri aki"><input id="akI" type="text" enterkeyhint="send" autocomplete="off" maxlength="300" placeholder="Et ensuite ?" aria-label="Poser une autre question"><button class="wrx" aria-label="Demander">${svgI('i-up', 20)}</button></form>` : ''}
  ${past.length ? `<div class="bh2"><h2>Juste avant</h2></div>${past.map(o => `<details class="akd akp"><summary><span class="sp">${esc(o.q)}</span><b class="num">${esc(o.r.titre)}</b></summary><p>${esc(o.r.texte)}</p></details>`).join('')}` : ''}`;
  if (bill()) shrink($('akT'));
  if ($('akI')) $('akI').value = keep;
  if ($('akG') && pic.V?.length > 1) {
    const day = i => ymd(addD(E.pYMD(pic.K0), i));
    lineBox($('akG'), {
      V: pic.V,
      ...(pic.W && { W: pic.W }),
      floor: +pic.floor || 0,
      h: 170,
      lab: (i, full) => (i ? (full ? cap(dNear(day(i))) : dNear(day(i))) : "aujourd'hui"),
      aria: `Solde estimé jusqu'au ${dSay(day(pic.V.length - 1))}`,
    });
  }
}
$('v-demande').addEventListener('click', e => {
  const q = s => e.target.closest(s),
    th = threadOf(subView),
    x = th?.L.at(-1);
  let b;
  if ((b = q('[data-op]'))) return BYID.has(b.dataset.op) && openDetail(b.dataset.op);
  if (q('[data-aks]')) return qStop();
  if ((b = q('[data-akq]'))) return askGo(b.dataset.akq, th?.id);
  if (q('[data-akg]')) return qGest(x)?.[1]();
  if (q('[data-akr]') && x && !qBusy) {
    qBusy = { th, x, ctl: new AbortController() };
    qDo(th, x, qBusy.ctl);
    renderAsk();
  } else if (q('[data-akx]') && th) {
    if (qBusy?.th === th) qStop();
    const i = S.asks.indexOf(th);
    S.asks.splice(i, 1);
    save();
    goBack();
    toast('Question effacée', {
      label: 'Annuler',
      fn: () => {
        S.asks.splice(i, 0, th);
        save();
        render();
      },
    });
  }
});
$('v-demande').addEventListener('submit', e => {
  e.preventDefault();
  if (!$('akI').value.trim()) return $('akI').focus();
  askGo($('akI').value, subView);
});
async function askGo(text, id) {
  if (qBusy) return toast('Claude répond déjà à une question');
  const th = await qAsk(text, id);
  if (!th) return;
  buzz(6);
  if (view === 'demande' && subView === th.id) {
    if ($('akI')) $('akI').value = '';
    renderAsk();
    scrollTo(0, 0);
  } else goTo(pageOf('demande', th.id));
}
const askRows = n =>
  (S.asks || [])
    .slice()
    .sort((a, b) => b.at - a.at)
    .slice(0, n)
    .map(
      th =>
        `<button class="lrow" data-page="${pageOf('demande', th.id)}">${svgI('i-spark', 22)}<span class="sp"><b>${esc(th.L.at(-1)?.q || '')}</b></span><span class="mut">${esc(th.L.at(-1)?.r?.titre || '')}</span></button>`,
    )
    .join('');
