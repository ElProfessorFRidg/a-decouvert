// Moyenne des trois périodes d'avant. Une période que les relevés ne couvrent pas en entier ferait
// baisser la moyenne : elle ne compte que s'il n'y a rien de mieux, ramenée à sa durée. Une grosse
// dépense qui sort de l'ordinaire est laissée de côté, sauf les charges (loyer, abonnements).
const monthlyAvg = () => once('avg', avgFind);
function avgFind() {
  const f = firstDate().slice(0, 10),
    hz = dataEnd(),
    ex = excSet(),
    out = [];
  const P = [-1, -2, -3].map(o => {
    const p = period(o),
      l = inR(p.as, p.bs),
      all = spendBy(l).tot,
      days = Math.round((p.b - p.a) / DAY),
      from = p.as < f ? f : p.as,
      end = hz ? ymd(addD(E.pYMD(hz), 1)) : p.bs,
      to = end < p.bs ? end : p.bs,
      cov = from < to ? E.dayDiff(to, from) / days : 0,
      big = l.filter(
        t =>
          t.amt < 0 &&
          (t.exc === true ||
            (ex.has(t.id) &&
              !FIXEDG.includes(grp(t.cat)) &&
              spendBy([t]).tot > Math.max(5000, all * 0.2))),
      ),
      sp = spendBy(l.filter(t => !big.includes(t)));
    return { p, all, big, cov, sp, use: 0 };
  });
  const full = P.filter(x => x.all > 0 && x.cov >= 0.9),
    use = full.length ? full : P.filter(x => x.all > 0 && x.cov >= 0.3),
    m = {};
  let tot = 0;
  use.forEach(x => {
    x.use = full.length ? 1 : 1 / Math.min(1, x.cov);
    out.push(...x.big);
    tot += x.sp.tot * x.use;
    for (const g in x.sp.m) m[g] = (m[g] || 0) + x.sp.m[g] * x.use;
  });
  const n = use.length || 1;
  for (const g in m) m[g] = Math.round(m[g] / n);
  return { tot: Math.round(tot / n), m, P, n: use.length, big: out };
}
function moneyCtx() {
  const s = stats(0),
    n = balNow(),
    ma = monthlyAvg(),
    sb = subs().filter(aboPaid);
  return {
    s,
    n,
    ma,
    txt: [
      `revenus réguliers par mois : ${fm(s.revPlan)}${s.ri.length ? ' (' + s.ri.map(x => x.name + ' ' + fm(x.mon)).join(', ') + ')' : ''}`,
      `dépenses moyennes par mois : ${fm(ma.tot)} (${Object.entries(ma.m)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([g, v]) => GROUPS[g][0] + ' ' + fm(v))
        .join(', ')})`,
      `façon de gérer choisie : ${MT[mtK()]} (${mtSay(s).join(' ').trim()})`,
      `épargne prévue par mois : ${fm(saveAmt(s.rev))}`,
      `budget dépenses : ${fm(s.dispo)} · dépensé cette période : ${fm(s.sp.tot)} · reste : ${fm(s.rav)}`,
      n
        ? `solde estimé du compte : ${fm(n.v)}${balProj(s) != null ? ' · fin de période estimée : ' + fm(balProj(s)) : ''}`
        : 'solde du compte : inconnu',
      wallet().on && S.bal?.acct !== 'cash' ? `espèces en poche : ${fm(wallet().bal)}` : '',
      `abonnements confirmés : ${fm(sb.reduce((a, x) => a + x.mon, 0))} par mois`,
      S.goals.length
        ? 'objectifs : ' +
          S.goals.map(g => `${g.n} ${fm(g.s)} sur ${fm(g.t)} pour le ${g.d}`).join(', ')
        : '',
    ]
      .filter(Boolean)
      .join('\n'),
  };
}

function planFit(p, ctx) {
  const s = ctx.s,
    margin = s.revPlan - ctx.ma.tot - saveAmt(s.rev),
    pj = ctx.n ? balProj(s) : s.rav;
  const free = pj == null ? 0 : pj + (p.when && p.when < s.bs ? p.amt : 0);
  if (free >= p.amt) return { k: 'ok', t: 'Possible maintenant' };
  if (margin <= 0) return { k: 'non', t: 'Pas de marge par mois' };
  const m = Math.ceil((p.amt - Math.max(0, free)) / margin);
  const d = new Date();
  d.setMonth(d.getMonth() + m);
  return {
    k: 'att',
    t:
      'Possible vers ' +
      d.toLocaleDateString('fr-FR', {
        month: 'long',
        year: d.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
      }),
  };
}
function monthOpts(n, eom) {
  const d = new Date(),
    o = [];
  for (let i = 0; i < n; i++) {
    const x = new Date(d.getFullYear(), d.getMonth() + i, 1),
      v = eom ? ymd(new Date(x.getFullYear(), x.getMonth() + 1, 0)) : ymd(x).slice(0, 7);
    o.push(
      `<option value="${v}" ${eom && i === 11 ? 'selected' : ''}>${x.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</option>`,
    );
  }
  return o.join('');
}
function plansCard() {
  const P = (S.plans || []).filter(p => !p.done),
    ctx = moneyCtx();
  return `<div class="card" style="margin-top:12px" id="plansC"><div class="row" style="flex-wrap:nowrap"><h2 class="sp">Achats prévus</h2>${sample && S.ia && !demo && P.length ? `<button class="soft" id="plAI" ${plBusy ? 'disabled' : ''}><svg class="i" style="vertical-align:-4px"><use href="#i-spark"/></svg> ${plBusy ? 'Claude réfléchit…' : 'Avis de Claude'}</button>` : ''}</div>
   ${
     P.map(p => {
       const f = planFit(p, ctx),
         v = p.ai;
       return `<div class="ri"><div class="row" style="flex-wrap:nowrap"><b class="sp">${esc(p.name)}</b><b class="tn">${esc(fm(p.amt))}</b></div>
     <div class="row sm" style="margin-top:4px"><span class="pill ${f.k === 'ok' ? 'a' : f.k === 'att' ? 'w' : ''}">${esc(f.t)}</span>${p.when ? `<span class="mut">prévu ${esc(E.pYMD(p.when).toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' }))}</span>` : ''}</div>
     ${v ? `<div class="aiv ${esc(v.verdict)}"><span class="aib"><svg class="i"><use href="#i-spark"/></svg>Claude</span> <b>${esc({ ok: 'Vas-y', attendre: 'Attends', non: 'À éviter' }[v.verdict] || v.verdict)}</b> · ${esc(v.why)}${v.tip ? `<br><span class="mut">${esc(v.tip)}</span>` : ''}</div>` : ''}
     <div class="row" style="margin-top:6px"><button class="ghost" data-pld="${esc(p.id)}">Acheté</button><button class="ghost dan" data-plx="${esc(p.id)}">Retirer</button></div></div>`;
     }).join('') || '<p class="mut">Aucun achat prévu.</p>'
   }
   <details class="addf"><summary class="soft"><svg class="i" style="vertical-align:-4px"><use href="#i-plus"/></svg> Ajouter un achat</summary><div class="g2" style="margin-top:8px"><div><label class="f" for="plN">Achat</label><input id="plN" placeholder="Casque, PS5…"></div><div><label class="f" for="plA">Prix (€)</label><input id="plA" inputmode="decimal"></div><div><label class="f" for="plW">Quand</label><select id="plW"><option value="">Pas de date</option>${monthOpts(12, false)}</select></div></div><button class="pri" id="plOk" style="margin-top:10px">Ajouter</button></details></div>`;
}
let plBusy = false;
function plansBind(v) {
  const re = () => renderBud();
  $('plOk').onclick = () => {
    const n = $('plN').value.trim(),
      a = cents($('plA').value),
      w = $('plW').value;
    if (wrong(['plN', !n, 'Dis ce que tu veux acheter'], ['plA', !(a > 0), NOAMT])) return;
    (S.plans || (S.plans = [])).push({
      id: 'p' + Date.now().toString(36),
      name: n.slice(0, 60),
      amt: Math.abs(a),
      when: w ? w + '-01' : null,
    });
    save();
    re();
  };
  v.querySelectorAll('[data-pld]').forEach(
    b =>
      (b.onclick = () => {
        const p = S.plans.find(x => x.id === b.dataset.pld);
        if (p) {
          p.done = dkey(new Date());
          save();
          re();
          toast(p.name + ' acheté', {
            label: 'Annuler',
            fn: () => {
              delete p.done;
              save();
              re();
            },
          });
        }
      }),
  );
  v.querySelectorAll('[data-plx]').forEach(
    b =>
      (b.onclick = () => {
        const i = S.plans.findIndex(x => x.id === b.dataset.plx);
        if (i < 0) return;
        const p = S.plans.splice(i, 1)[0];
        save();
        re();
        toast('Retiré', {
          label: 'Annuler',
          fn: () => {
            S.plans.splice(i, 0, p);
            save();
            re();
          },
        });
      }),
  );
  $('plAI')?.addEventListener('click', async () => {
    const P = S.plans.filter(p => !p.done);
    plBusy = true;
    re();
    const ctx = moneyCtx();
    try {
      const r = await ask(
        `Tu conseilles un jeune en France sur ses achats prévus, selon ses moyens réels ci-dessous. Sois direct, comme un pote qui s'y connaît en argent, sans morale. Pas de tiret cadratin.\nRéponds UNIQUEMENT en JSON : [{"i": numéro, "verdict": "ok" ou "attendre" ou "non", "why": "raison chiffrée en 15 mots max", "tip": "conseil concret en 15 mots max (moins cher, occasion, attendre les soldes, mettre de côté X par mois…)"}]\nSes moyens :\n${ctx.txt}\nAchats prévus :\n${P.map((p, i) => `${i} | ${p.name.slice(0, 60)} | ${fm(p.amt)} | ${p.when ? 'prévu ' + p.when.slice(0, 7) : 'pas de date'}`).join('\n')}`,
        {},
        'conseil',
        () => [
          'achats',
          {
            moyens: ctx.txt.split('\n'),
            achats: P.map(p => ({
              nom: p.name,
              prix: fm(p.amt),
              quand: p.when ? p.when.slice(0, 7) : 'pas de date',
            })),
          },
        ],
      );
      (Array.isArray(r) ? r : r.items || []).forEach(o => {
        const p = P[+o.i];
        if (p && ['ok', 'attendre', 'non'].includes(o.verdict))
          p.ai = {
            verdict: o.verdict,
            why: String(o.why || '').slice(0, 120),
            tip: String(o.tip || '').slice(0, 120),
            at: Date.now(),
          };
      });
      save();
    } catch (e) {
      aiFail(e, () => $('plAI')?.click());
    } finally {
      plBusy = false;
      re();
    }
  });
}

// Habitudes et économies possibles (90 derniers jours)
function habits() {
  const now = new Date(),
    from = dkey(addD(now, -89)),
    L = inR(from, dkey(now) + 'T99').filter(
      t => t.amt < 0 && !isTr(t.cat) && !['abo', 'banque'].includes(grp(t.cat)),
    ),
    by = {};
  L.forEach(t => {
    const k = mkey(t);
    (by[k] = by[k] || []).push(t);
  });
  const out = [];
  for (const k in by) {
    const l = by[k];
    if (l.length < 3) continue;
    const am = l.map(t => -t.amt).sort((a, b) => a - b),
      tot = am.reduce((a, b) => a + b, 0),
      avg = Math.round(tot / l.length),
      min = am[0],
      wd = {};
    l.forEach(t => {
      const w = E.pYMD(E.effDate(t)).getDay();
      wd[w] = (wd[w] || 0) + 1;
    });
    const top = Object.entries(wd).sort((a, b) => b[1] - a[1])[0];
    const alt = S.alts?.[k];
    const same = am[am.length - 1] - min <= avg * 0.5,
      sv90 =
        alt && alt.price < avg
          ? (avg - alt.price) * l.length
          : same
            ? am.reduce((a, x) => a + (x - min), 0)
            : 0;
    out.push({
      k,
      name: disp(l[l.length - 1]),
      cat: l[l.length - 1].cat,
      n: l.length,
      avg,
      min,
      max: am[am.length - 1],
      tot,
      day:
        +top[1] >= Math.max(2, l.length * 0.5)
          ? ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'][+top[0]]
          : null,
      alt,
      svM: Math.round(sv90 / 3),
      svY: Math.round((sv90 / 90) * 365),
    });
  }
  return out.sort((a, b) => b.tot - a.tot).slice(0, 8);
}
function habitsCard() {
  const H = habits();
  if (!H.length) return '';
  return `<div class="card" style="margin-top:12px"><h2>Tes habitudes</h2>${H.map(h => `<button class="hab" data-hab="${esc(h.k)}">${cic(h.cat, 's')}<span class="sp"><b>${esc(h.name)}</b><small>${h.n} fois en 3 mois${h.day ? ' · surtout le ' + h.day : ''} · ${h.min === h.max ? esc(fm(h.avg)) : esc(fm(h.min)) + ' à ' + esc(fm(h.max))}</small>${h.svM >= 100 ? `<small class="pos">${h.alt ? esc(nameAt(h.alt.name, h.cat)) : 'au prix le plus bas'} : −${esc(f0(h.svM))}/mois · −${esc(f0(h.svY))}/an</small>` : ''}</span><b class="tn">${esc(f0(h.tot))}</b></button>`).join('')}</div>`;
}
function habitSheet(k) {
  const h = habits().find(x => x.k === k);
  if (!h) return;
  const a = S.alts?.[k] || {};
  openSheet(
    `${HEAD(esc(h.name))}<div class="kv"><div><span>Passages (3 mois)</span><span class="tn">${h.n}</span></div><div><span>Prix moyen</span><span class="tn">${esc(fm(h.avg))}</span></div><div><span>Le moins cher</span><span class="tn">${esc(fm(h.min))}</span></div><div><span>Total</span><span class="tn">${esc(fm(h.tot))}</span></div></div>
   <h3 style="margin-top:14px">Ailleurs</h3><div class="g2"><div><label class="f" for="alN">Endroit</label><input id="alN" value="${esc(a.name || '')}" placeholder="Autre bar, autre resto…"></div><div><label class="f" for="alP">Prix par passage (€)</label><input id="alP" inputmode="decimal" value="${a.price ? esc(String(a.price / 100).replace('.', ',')) : ''}"></div></div>
   <div id="alR" class="sm" style="margin-top:8px"></div><div class="sfoot">${a.name ? '<button class="dan" id="alX">Retirer</button>' : ''}<button id="alL">Ses opérations</button><button class="pri" id="alOk">Enregistrer</button></div>`,
    'Habitude',
  );
  const upd = () => {
    const p = cents($('alP').value || '');
    $('alR').innerHTML =
      p != null && p > 0 && p < h.avg
        ? `<b class="pos">−${esc(fm(((h.avg - p) * h.n) / 3))} par mois · −${esc(f0((((h.avg - p) * h.n) / 90) * 365))} par an</b>`
        : '';
  };
  $('alP').oninput = upd;
  upd();
  $('alL').onclick = () => {
    closeSheet(true);
    showList({ m: k, period: '90' });
  };
  $('alOk').onclick = () => {
    const n = $('alN').value.trim(),
      p = cents($('alP').value || '');
    if (wrong(['alN', !n, "Écris l'autre endroit"], ['alP', !(p > 0), NOAMT])) return;
    (S.alts || (S.alts = {}))[k] = { name: n.slice(0, 40), price: Math.abs(p) };
    save();
    closeSheet(true);
    renderAna();
  };
  $('alX')?.addEventListener('click', () => {
    delete S.alts[k];
    save();
    closeSheet(true);
    renderAna();
  });
}

// Conseiller abonnements : Claude pose quelques questions puis tranche
let advT = [],
  advFacts = null,
  advBusy = false,
  advRes = null;
// La conversation reste une semaine : la fermer ne la fait pas recommencer.
const advKeep = () => {
  S.adv = { T: advT, F: advFacts, R: advRes, at: Date.now() };
  save();
};
function advOpen() {
  const o = S.adv;
  try {
    if (!advBusy && !demo && Array.isArray(o.T) && o.F && Date.now() - o.at < 7 * DAY) {
      o.T.forEach(t => t.role === 'assistant' && JSON.parse(t.content));
      [advT, advFacts, advRes] = [o.T.map(t => ({ ...t })), o.F, o.R?.err ? null : o.R];
    }
  } catch (e) {
    advT = [];
  }
  if (!advT.length) return advStart();
  // Coupée avant la réponse : elle est redemandée.
  if (!advBusy && advT.at(-1).role === 'user') return advStep();
  advRender();
}
function advStart() {
  const sb = subs().filter(s => !s.stop && s.status !== 'ignoré');
  if (!sb.length) {
    toast('Aucun abonnement détecté');
    return;
  }
  const ctx = moneyCtx();
  advT = [
    {
      role: 'user',
      content: `Tu es le conseiller d'un jeune en France qui veut faire le tri dans ses abonnements. Ton direct et cool, sans morale, phrases courtes, pas de tiret cadratin.\nPose-lui au plus 4 questions au total, une à la fois, pour savoir à quoi sert chaque abonnement flou et s'il l'utilise. Puis donne ton verdict.\nRéponds UNIQUEMENT en JSON, une de ces deux formes :\n{"q": "ta question", "choices": ["2 à 4 réponses courtes"]}\n{"verdict": [{"name": "abonnement", "action": "garder" ou "annuler" ou "changer", "why": "15 mots max", "alt": "alternative moins chère ou ce que tu pourrais t'offrir avec l'argent économisé, 15 mots max"}], "saving": économie par an en euros}\nSes moyens :\n${ctx.txt}\nSes abonnements (nom | prix | fréquence | statut${sb.some(s => s.use != null) ? ' | utilisations par mois' : ''}) :\n${sb.map(s => `${s.name.slice(0, 40)} | ${fm(s.amt)} | ${s.freq} | ${s.status}${s.use != null ? ' | ' + s.use : ''}`).join('\n')}`,
    },
  ];
  advFacts = {
    moyens: ctx.txt.split('\n'),
    abonnements: sb.map(s => ({
      nom: s.name,
      prix: fm(s.amt),
      frequence: s.freq,
      statut: s.status,
      utilisations_par_mois: s.use ?? null,
    })),
  };
  advRes = null;
  advStep();
}
// Après la consigne, advT alterne une question de Claude et sa réponse
function advTask() {
  const echanges = [];
  for (let i = 1; i + 1 < advT.length; i += 2)
    echanges.push({ question: JSON.parse(advT[i].content).q || '', reponse: advT[i + 1].content });
  return ['abonnements', { ...advFacts, echanges: echanges.slice(-4) }];
}
async function advStep() {
  advBusy = true;
  advKeep();
  advRender();
  try {
    const r = await ask(advT, { cache: false }, 'conseil', advTask);
    advT.push({ role: 'assistant', content: JSON.stringify(r) });
    advRes = r;
  } catch (e) {
    advRes = { err: aiWhy(e) + '.' };
  }
  advBusy = false;
  advKeep();
  if (!ov.hidden && sh.querySelector('.chat')) advRender();
  else toast('Claude a répondu sur tes abonnements', { label: 'Voir', fn: advRender });
}
function advRender() {
  const turns = advT
    .slice(1)
    .map(t => {
      if (t.role === 'user') return `<div class="bub me">${esc(t.content)}</div>`;
      let o;
      try {
        o = JSON.parse(t.content);
      } catch (e) {
        o = {};
      }
      return o.q ? `<div class="bub">${esc(o.q)}</div>` : '';
    })
    .join('');
  const r = advRes,
    ch =
      !advBusy && r?.q
        ? `<div class="chs">${(r.choices || [])
            .slice(0, 4)
            .map(
              c =>
                `<button data-adv="${esc(String(c).slice(0, 60))}">${esc(String(c).slice(0, 60))}</button>`,
            )
            .join(
              '',
            )}</div><div class="row" style="flex-wrap:nowrap;margin-top:8px"><input id="advIn" placeholder="Ta réponse"><button class="pri" id="advGo">Envoyer</button></div>`
        : '';
  const vd =
    !advBusy && r?.verdict
      ? `${r.verdict
          .map(v => {
            const s = subs().find(x => x.name.toLowerCase() === String(v.name).toLowerCase());
            return `<div class="ri"><div class="row" style="flex-wrap:nowrap"><b class="sp">${esc(v.name)}</b><span class="pill ${v.action === 'garder' ? 'a' : v.action === 'annuler' ? '' : 'w'}">${esc(v.action)}</span></div><div class="sm">${esc(v.why || '')}</div>${v.alt ? `<div class="sm mut">${esc(v.alt)}</div>` : ''}${s && v.action === 'annuler' ? `<button class="ghost" data-advcut="${esc(s.k)}" style="margin-top:6px">${S.subs[s.k]?.cut ? 'Simulé' : "Simuler l'arrêt"}</button>` : ''}</div>`;
          })
          .join(
            '',
          )}${+r.saving > 0 ? `<div class="aibox done" style="margin-top:6px"><div class="row" style="flex-wrap:nowrap"><span class="aiic"><svg class="i"><use href="#i-check"/></svg></span><div class="sp"><b>−${esc(f0(Math.round(+r.saving * 100)))} par an</b><small>si tu suis le conseil</small></div></div></div>` : ''}`
      : '';
  openSheet(
    `${HEAD('Tes abonnements')}<div class="chat">${turns}${advBusy ? '<div class="bub typing"><i></i><i></i><i></i></div>' : ''}${r?.err ? `<p class="mut">${esc(r.err)}</p>` : ''}</div>${ch}${vd}${advBusy ? '' : '<button class="ghost" id="advNew" style="width:100%;margin-top:10px">Recommencer</button>'}`,
    'Conseil',
  );
  const send = x => {
    if (!x || advBusy) return;
    advT.push({ role: 'user', content: x });
    advStep();
  };
  $('advNew')?.addEventListener('click', advStart);
  sh.querySelectorAll('[data-adv]').forEach(b => (b.onclick = () => send(b.dataset.adv)));
  $('advGo')?.addEventListener('click', () => send($('advIn').value.trim()));
  $('advIn')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') send($('advIn').value.trim());
  });
  sh.querySelectorAll('[data-advcut]').forEach(
    b =>
      (b.onclick = () => {
        const k = b.dataset.advcut;
        S.subs[k] = { ...(S.subs[k] || {}), cut: true };
        save();
        advRender();
        renderSubs();
      }),
  );
  const c = sh.querySelector('.chat');
  if (c) c.scrollTop = c.scrollHeight;
}

// Revenus réguliers : nommer la source en un tap
function setIncomeCat(k, c) {
  const g = regIncomes().find(x => x.k === k),
    L = g
      ? g.ids.map(id => BYID.get(id)).filter(Boolean)
      : TX.filter(t => t.amt > 0 && mkey(t) === k);
  L.forEach(t => {
    setCat(t, c);
  });
  holdOthers(L);
  save();
  render();
}
