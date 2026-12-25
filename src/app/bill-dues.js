// Dettes : une barre par personne, à droite ce qu'on te doit, à gauche ce que tu dois.
const TONS = [
  ['gentil', 'Gentil'],
  ['cash', 'Cash'],
  ['cru', 'Sans pitié'],
];
// Entre personnes, les centimes comptent : on ne les arrondit pas, on les tait quand il n'y en a pas.
const fx = v => fm(v).replace(/,00/, '');
const bigX = v => (v % 100 ? bigF(v) : bigN(v));
const dueTon = () => S.dueTon || { soft: 'gentil', non: 'gentil', hard: 'cru' }[VAN()] || 'cash';
const dueSince = p => {
  const n = E.dayDiff(
      mToday(),
      p.L.reduce((x, y) => (y.d.at < x ? y.d.at : x), mToday()),
    ),
    asked = p.L.reduce((x, y) => ((y.d.ask || '') > x ? y.d.ask : x), ''),
    a = asked && E.dayDiff(mToday(), asked);
  return [
    n > 0 ? `depuis ${n} jour${n > 1 ? 's' : ''}` : "aujourd'hui",
    asked ? (a > 0 ? `relancé il y a ${a} jour${a > 1 ? 's' : ''}` : "relancé aujourd'hui") : '',
  ]
    .filter(Boolean)
    .join(', ');
};
function renderDues() {
  const v = $('v-dettes'),
    B = dueBook(),
    inn = B.reduce((x, p) => x + Math.max(0, p.net), 0),
    out = B.reduce((x, p) => x - Math.min(0, p.net), 0),
    net = inn - out,
    hi = Math.max(1, ...B.map(p => p.net)),
    lo = Math.max(0, ...B.map(p => -p.net)),
    ax = lo ? Math.max(18, Math.min(82, (100 * lo) / (lo + hi))) : 0,
    A = dueAsk(),
    shared = new Set(dusOf().map(d => d.tx)),
    from = ymd(addD(E.pYMD(mToday()), -14)),
    L = TX.filter(
      t =>
        t.amt <= -500 &&
        !isTr(t.cat) &&
        t.d >= from &&
        !t.demo === !demo &&
        !shared.has(t.id) &&
        !['abo', 'logement', 'banque', 'admin', 'sante'].includes(grp(t.cat)),
    )
      .sort((a, b) => b.d.localeCompare(a.d))
      .slice(0, 5),
    old = dusOf()
      .filter(d => !dueLeft(d))
      .slice(-5)
      .reverse();
  v.innerHTML = `${headB(backB('Fermer'), `<button class="nb box" data-dun>${svgI('i-plus', 20)}Ajouter</button>`)}
    ${
      B.length
        ? `<p class="cnw">${esc(net < 0 ? 'Tu dois' : 'On te doit')}</p><h1 class="num jbn ${net < 0 ? 'neg' : 'pos'}" style="${bigS([0, 160, 150, 140, 112][fx(Math.abs(net)).replace(/\D/g, '').length] || 104)}">${bigX(Math.abs(net))}</h1>${inn && out ? `<p class="jbs1">${esc(fx(inn))} à recevoir, ${esc(fx(out))} à rendre</p>` : ''}`
        : `<h1 class="bt">Personne ne te doit rien</h1>${out ? '' : '<p class="jbs1">Et tu ne dois rien à personne.</p>'}`
    }
    ${A.map(a => `<div class="duq"><span class="sp"><b>${esc(fms(a.t.amt))}, ${esc(disp(a.t))}</b><small>${esc(a.said ? `${a.p.who} ${a.t.amt > 0 ? 'te doit' : 'attend'} ${fx(Math.abs(a.p.net))}. C'est pour ça ?` : `C'est ${a.p.who} ?`)}</small></span><button data-duy="${esc(a.t.id)}|${esc(a.p.k)}">Oui</button><button data-dux="${esc(a.t.id)}">Non</button></div>`).join('')}
    <div class="dub" style="--ax:${ax}%">${B.map(p => {
      const w = p.net > 0 ? ((100 - ax) * p.net) / hi : (ax * -p.net) / Math.max(1, lo);
      return `<button data-dup="${esc(p.k)}" class="${p.net < 0 ? 'mi' : ''}"><span class="duh"><b>${esc(p.who)}</b><small>${esc(dueSince(p))}</small><b class="num">${esc(fx(Math.abs(p.net)))}</b></span><i style="${p.net < 0 ? `right:${100 - ax}%` : `left:${ax}%`};width:${Math.max(2, w).toFixed(1)}%"></i></button>`;
    }).join('')}</div>
    ${L.length ? `<div class="bh2"><h2>Partager une dépense</h2></div>${L.map(t => `<button class="lrow" data-dus="${esc(t.id)}">${catI(t.cat, 22)}<span class="sp"><b>${esc(disp(t))}</b><small>${esc(dNear(t.d))}</small></span><b class="num">${esc(fm(-t.amt))}</b></button>`).join('')}` : ''}
    ${old.length ? `<div class="bh2"><h2>Réglé</h2></div>${old.map(d => `<button class="lrow" data-duo="${esc(d.id)}"><span class="sp"><b>${esc(d.who)}</b><small>${esc([dueName(d), dNear(d.at)].filter(Boolean).join(', '))}</small></span><b class="num mut">${esc(fm(Math.abs(d.v)))}</b></button>`).join('')}` : ''}`;
  shrink(v.querySelector('.jbn'));
}
const dueDone = () => {
  _ba = null;
  save();
  render();
  renderDetail?.();
};
$('v-dettes').addEventListener('click', e => {
  const q = s => e.target.closest(s);
  let b;
  if (q('[data-dun]')) dueSheet();
  else if ((b = q('[data-dup]'))) duePal(b.dataset.dup);
  else if ((b = q('[data-dus]'))) shareSheet(b.dataset.dus);
  else if ((b = q('[data-duo]'))) dueSheet(b.dataset.duo);
  else if ((b = q('[data-duy]'))) {
    const [id, k] = b.dataset.duy.split('|'),
      p = dueBook().find(x => x.k === k),
      t = BYID.get(id);
    if (!p || !t) return render();
    dueYes(t, p);
    dueDone();
    buzz([6, 30, 10]);
    toast(
      dueBook().some(x => x.k === k)
        ? `${fm(Math.abs(t.amt))} notés`
        : `Comptes faits avec ${p.who}`,
    );
  } else if ((b = q('[data-dux]'))) {
    const t = BYID.get(b.dataset.dux);
    if (t) t.noDue = true;
    dueDone();
  }
});
const pals = () => {
  const n = new Map();
  dusOf().forEach(d => n.set(whoK(d.who), d.who));
  return [...n.values()].reverse().slice(0, 8);
};
/** Une personne : ce qui reste ouvert, et le message prêt à partir. */
function duePal(k) {
  const p = dueBook().find(x => x.k === k);
  if (!p) return closeSheet();
  let ton = dueTon();
  const n = Math.max(0, ...p.L.map(x => x.d.n || 0));
  openSheet(
    `${HEAD(esc(p.who))}<div class="num shn ${p.net < 0 ? 'neg' : 'pos'}">${bigF(Math.abs(p.net))}</div><p class="mut">${p.net < 0 ? 'que tu dois' : "qu'on te doit"}</p>
    ${p.L.map(x => `<button class="lrow" data-duo="${esc(x.d.id)}"><span class="sp"><b>${esc(dueName(x.d) || (x.d.v > 0 ? 'Prêté' : 'Emprunté'))}</b><small>${esc(dNear(x.d.at))}${x.left < Math.abs(x.d.v) ? `, ${esc(fm(Math.abs(x.d.v) - x.left))} déjà rendus` : ''}</small></span><b class="num ${x.d.v < 0 ? 'neg' : ''}">${x.d.v < 0 ? '−' : ''}${esc(fm(x.left))}</b></button>`).join('')}
    ${p.net > 0 ? `<div class="jbk" role="group" aria-label="Ton du message" style="margin-top:16px">${TONS.map(t => `<button data-dut="${t[0]}" aria-pressed="${t[0] === ton}">${t[1]}</button>`).join('')}</div><textarea id="duM" rows="3" aria-label="Message">${esc(dueText(p, ton, n))}</textarea>` : ''}
    <div class="sfoot"><button class="soft" id="duR">${p.L.length > 1 ? 'Tout est réglé' : "C'est réglé"}</button>${p.net > 0 ? '<button class="pri" id="duS">Relancer</button>' : ''}</div>`,
    p.who,
  );
  sh.querySelectorAll('[data-duo]').forEach(b => (b.onclick = () => dueSheet(b.dataset.duo)));
  sh.querySelectorAll('[data-dut]').forEach(
    b =>
      (b.onclick = () => {
        ton = S.dueTon = b.dataset.dut;
        sh.querySelectorAll('[data-dut]').forEach(x => x.setAttribute('aria-pressed', x === b));
        $('duM').value = dueText(p, ton, n);
        save();
      }),
  );
  $('duR').onclick = () => {
    p.L.forEach(x => (x.d.done = mToday()));
    closeSheet(true);
    dueDone();
    buzz([6, 30, 10]);
    toast(`Comptes faits avec ${p.who}`, {
      label: 'Annuler',
      fn: () => {
        p.L.forEach(x => delete x.d.done);
        dueDone();
      },
    });
  };
  if ($('duS'))
    $('duS').onclick = async () => {
      if (!(await sendText($('duM').value))) return;
      p.L.forEach(x => {
        x.d.ask = mToday();
        x.d.n = (x.d.n || 0) + 1;
      });
      closeSheet(true);
      dueDone();
    };
}
/** Une dette, nouvelle ou à corriger. */
function dueSheet(id, o = {}) {
  const d = id && dusOf().find(x => x.id === id),
    x = d || o,
    t = d && dueTx(d);
  let me = (x.v || 1) > 0;
  openSheet(
    `${HEAD(d ? esc(d.who) : 'Une dette')}<div class="jbk" role="group" aria-label="Sens"><button data-dum="1" aria-pressed="${me}">On me doit</button><button data-dum="0" aria-pressed="${!me}">Je dois</button></div>
    <label class="f" for="duW">Qui</label><input id="duW" maxlength="30" autocomplete="off" value="${esc(x.who || '')}" placeholder="Lucas, Emma…">
    ${
      !d && pals().length
        ? `<div class="jbk">${pals()
            .map(n => `<button data-dunm="${esc(n)}">${esc(n)}</button>`)
            .join('')}</div>`
        : ''
    }
    <div class="two"><div><label class="f" for="duA">Combien (€)</label><input id="duA" inputmode="decimal" value="${x.v ? esc(eur2(Math.abs(x.v))) : ''}" placeholder="12"></div><div><label class="f" for="duY">Pour quoi</label><input id="duY" maxlength="40" value="${esc(x.why || '')}" placeholder="${esc(t ? disp(t) : 'Resto')}"></div></div>
    ${t ? `<button class="lnk" id="duT">Voir ${esc(disp(t))}, ${esc(fm(-t.amt))}</button>` : ''}
    <div class="sfoot">${d ? `<button class="dan" id="duDel">Supprimer</button><button class="soft" id="duE">${dueLeft(d) ? 'Réglé' : 'Pas réglé'}</button>` : ''}<button class="pri" id="duOk">Enregistrer</button></div>`,
    d ? d.who : 'Une dette',
  );
  sh.querySelectorAll('[data-dum]').forEach(
    b =>
      (b.onclick = () => {
        me = b.dataset.dum === '1';
        sh.querySelectorAll('[data-dum]').forEach(y => y.setAttribute('aria-pressed', y === b));
      }),
  );
  sh.querySelectorAll('[data-dunm]').forEach(
    b => (b.onclick = () => ($('duW').value = b.dataset.dunm)),
  );
  $('duOk').onclick = () => {
    const who = $('duW').value.trim(),
      a = cents($('duA').value),
      why = $('duY').value.trim();
    if (!whoK(who) || !a || a <= 0) return toast('Qui et combien');
    const v = me ? a : -a;
    if (d) Object.assign(d, { who: cap(who), v, why });
    else dueAdd(who, v, why ? { why } : {});
    dueLink();
    closeSheet(true);
    dueDone();
  };
  if (!d) return;
  if ($('duT')) $('duT').onclick = () => detailFrom(t.id, () => dueSheet(id));
  $('duE').onclick = () => {
    if (dueLeft(d)) d.done = mToday();
    else dueReopen(d);
    closeSheet(true);
    dueDone();
  };
  $('duDel').onclick = () => {
    S.dus = dusOf().filter(y => y !== d);
    closeSheet(true);
    dueDone();
    toast('Dette supprimée', {
      label: 'Annuler',
      fn: () => {
        S.dus = [...dusOf(), d];
        dueDone();
      },
    });
  };
}
function dueAdd(who, v, o) {
  if (!o.tx) ownStart();
  const d = dueNew(who, v, o);
  S.dus = [...dusOf(), d];
  return d;
}
// Assez foncées pour porter un nom en blanc, dans les deux thèmes.
const HUES = [
  '#ab3f08',
  '#1f62b5',
  '#0f7a4c',
  '#7b3fb5',
  '#b8293a',
  '#6b5a00',
  '#0b6e7c',
  '#8a3f6b',
  '#4a6156',
];
/** Partager une dépense : la barre entière est le montant, chaque part se tire au doigt. */
function shareSheet(id, add = []) {
  const t = BYID.get(id);
  if (!t) return;
  const tot = -t.amt,
    was = dusOf().filter(d => d.tx === id && d.v > 0),
    P = was.map(d => ({ d, who: d.who, v: d.v }));
  const even = () => {
    const n = P.length + 1,
      each = Math.floor(tot / n);
    P.forEach(p => (p.v = each));
  };
  add.forEach(w => P.some(p => whoK(p.who) === whoK(w)) || P.push({ who: w, v: 0 }));
  if (add.length) even();
  const mine = () => tot - P.reduce((x, p) => x + p.v, 0);
  openSheet(
    `${HEAD(esc(disp(t)))}<div class="num shn">${bigF(tot)}</div><div class="shb" id="shB"></div><div id="shL"></div>
    <div class="shp"><input id="shW" maxlength="30" autocomplete="off" enterkeyhint="done" placeholder="Avec qui ?" aria-label="Avec qui"><button class="soft" id="shA" aria-label="Ajouter">${svgI('i-plus', 20)}</button></div>
    <div class="jbk" id="shK"></div>
    <div class="sfoot">${was.length ? '<button class="dan" id="shX">Ne plus partager</button>' : ''}<button class="soft" id="shE">Parts égales</button><button class="pri" id="shOk">Enregistrer</button></div>`,
    'Partager ' + disp(t),
  );
  const step = tot > 6000 ? 100 : 50;
  // Seules les largeurs et les sommes bougent pendant le glissement : la poignée tenue reste la même
  const paint = keep => {
    const B = $('shB'),
      all = [{ who: 'Toi', v: mine() }, ...P];
    if (!keep)
      B.innerHTML = all
        .map(
          (p, i) =>
            `<span style="--k:${HUES[i - 1] || 'var(--ink)'}"><b>${esc(p.who)}</b></span>${i < all.length - 1 ? `<button role="slider" data-shg="${i}" aria-label="Entre ${esc(p.who)} et ${esc(all[i + 1].who)}" aria-valuemin="0" aria-valuemax="${tot / 100}"></button>` : ''}`,
        )
        .join('');
    B.querySelectorAll('span').forEach((s, i) => {
      s.style.flexGrow = Math.max(0.001, all[i].v / tot);
      s.classList.toggle('thin', all[i].v / tot < 0.17);
    });
    B.querySelectorAll('button').forEach((g, i) => {
      const x = all.slice(0, i + 1).reduce((y, p) => y + p.v, 0) / 100;
      g.setAttribute('aria-valuenow', x);
      g.setAttribute('aria-valuetext', `${all[i].who} ${fm(all[i].v)}`);
    });
    if (!keep) {
      $('shL').innerHTML = all
        .map(
          (p, i) =>
            `<div class="shr"><i style="background:${HUES[i - 1] || 'var(--ink)'}"></i><b class="sp">${esc(p.who)}</b>${i ? `<input inputmode="decimal" data-shv="${i - 1}" aria-label="Part de ${esc(p.who)}, en euros"><button data-shd="${i - 1}" aria-label="Retirer ${esc(p.who)}">${svgI('i-x', 18)}</button>` : '<b class="num" id="shM"></b>'}</div>`,
        )
        .join('');
      const K = pals().filter(n => !P.some(p => whoK(p.who) === whoK(n)));
      $('shK').innerHTML = K.map(n => `<button data-shn="${esc(n)}">${esc(n)}</button>`).join('');
      $('shK').hidden = !K.length;
      $('shE').hidden = !P.length;
    }
    $('shM').textContent = fm(mine());
    $('shL')
      .querySelectorAll('[data-shv]')
      .forEach(i => {
        if (i !== document.activeElement) i.value = eur2(P[+i.dataset.shv].v);
      });
  };
  const put = w => {
    w = cap(w.trim());
    if (!whoK(w) || P.length > 8) return;
    if (!P.some(p => whoK(p.who) === whoK(w))) {
      P.push({ who: w, v: 0 });
      even();
    }
    $('shW').value = '';
    paint();
    buzz(6);
  };
  const shift = (i, d) => {
    // La poignée i sépare la part i (0 = toi) de la suivante
    const a = i ? P[i - 1].v : mine(),
      b = P[i].v,
      m = Math.max(-a, Math.min(b, d));
    if (!m) return;
    P[i].v = b - m;
    if (i) P[i - 1].v = a + m;
    paint(true);
  };
  $('shB').onpointerdown = e => {
    const g = e.target.closest('[data-shg]');
    if (!g) return;
    e.preventDefault();
    const i = +g.dataset.shg,
      w = $('shB').getBoundingClientRect().width,
      x0 = e.clientX,
      a0 = i ? P[i - 1].v : mine(),
      sum = a0 + P[i].v;
    g.setPointerCapture?.(e.pointerId);
    let last = a0;
    g.onpointermove = ev => {
      const raw = a0 + ((ev.clientX - x0) / w) * tot,
        a = raw <= step / 2 ? 0 : raw >= sum - step / 2 ? sum : Math.round(raw / step) * step;
      if (a === last) return;
      shift(i, a - last);
      last = a;
      buzz(3);
    };
    g.onpointerup = g.onpointercancel = () => (g.onpointermove = null);
  };
  $('shB').onkeydown = e => {
    const g = e.target.closest('[data-shg]'),
      d = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step }[e.key];
    if (!g || !d) return;
    e.preventDefault();
    shift(+g.dataset.shg, d);
  };
  $('shL').oninput = e => {
    const i = +e.target.dataset.shv,
      c = cents(e.target.value);
    if (c == null || c < 0) return;
    P[i].v = Math.min(c, tot - P.reduce((x, p, j) => x + (j === i ? 0 : p.v), 0));
    paint(true);
  };
  $('shL').onclick = e => {
    const b = e.target.closest('[data-shd]');
    if (!b) return;
    P.splice(+b.dataset.shd, 1);
    paint();
  };
  $('shK').onclick = e => {
    const b = e.target.closest('[data-shn]');
    if (b) put(b.dataset.shn);
  };
  $('shA').onclick = () => put($('shW').value);
  $('shW').onkeydown = e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    put($('shW').value);
  };
  $('shE').onclick = () => {
    even();
    paint(true);
  };
  if ($('shX'))
    $('shX').onclick = () => {
      S.dus = dusOf().filter(d => !was.includes(d));
      closeSheet(true);
      dueDone();
    };
  $('shOk').onclick = () => {
    if ($('shW').value.trim()) put($('shW').value);
    const L = P.filter(p => p.v > 0);
    if (!L.length && !was.length) return toast('Avec qui ?');
    L.forEach(p => {
      if (p.d) p.d.v = p.v;
      else dueAdd(p.who, p.v, { tx: id, at: t.d.slice(0, 10) });
    });
    S.dus = dusOf().filter(d => !was.includes(d) || L.some(p => p.d === d));
    dueLink();
    closeSheet(true);
    dueDone();
    if (L.length) toast(`${fx(mine())} pour toi, ${fx(tot - mine())} à récupérer`);
  };
  paint();
}
// Classique garde ses feuilles : les mêmes comptes, sans l'écran.
function owedAll() {
  if (bill()) {
    closeSheet(true);
    return goTo('dettes');
  }
  const B = dueBook();
  openSheet(
    `${HEAD('Tes comptes')}${B.map(p => `<button class="lrow" data-dup="${esc(p.k)}"><span class="sp"><b>${esc(p.who)}</b><small>${esc(dueSince(p))}</small></span><b class="num ${p.net < 0 ? 'neg' : 'pos'}">${esc(fms(p.net))}</b><svg class="i"><use href="#i-r"/></svg></button>`).join('') || '<p class="mut">Personne ne te doit rien.</p>'}<div class="sfoot"><button class="soft" id="owN">Ajouter</button></div>`,
    'Tes comptes',
  );
  sh.querySelectorAll('[data-dup]').forEach(b => (b.onclick = () => duePal(b.dataset.dup)));
  $('owN').onclick = () => dueSheet();
}
