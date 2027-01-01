// Les écrans nés avec Billet, dans l'interface classique : mêmes calculs, ses cartes à elle.
const CROOTS = ['accueil', 'operations', 'analyse', 'plus'];

/** Un titre et son contenu : une carte en Classique, un titre nu en Billet. */
const sect = (title, html) =>
  bill()
    ? `${title ? `<div class="bh2"><h2>${esc(title)}</h2></div>` : ''}${html}`
    : `<section class="card cl">${title ? `<h2>${esc(title)}</h2>` : ''}${html}</section>`;

/** Le grand chiffre en haut d'un écran. `num` et `foot` sont du HTML déjà échappé. */
const heroC = ({ over = '', num, sub = '', tone = '', foot = '', id = '' }) =>
  `<div class="hero clh ${tone}"><div class="hl">${esc(over)}</div><div class="hv"${id ? ` id="${id}"` : ''}>${num}</div>${sub ? `<div class="hs">${esc(sub)}</div>` : ''}${foot}<i class="orb"></i></div>`;
const heroBar = r =>
  `<div class="hbar"><i style="width:${(100 * clamp01(r)).toFixed(1)}%"></i></div>`;

// Ce que chaque outil a à dire tout de suite, dans Plus.
function toolTiles() {
  const T = [],
    c = budgetCaps(canBuy(0)),
    n = nightNow(),
    j = jobsOf()[0],
    p = j && payNext(j),
    B = dueBook(),
    net = B.reduce((x, y) => x + y.net, 0),
    f = forecast(45),
    next = f.ev.find(e => e.v < 0 && e.k > mToday());
  T.push([
    'jepeux',
    'i-check',
    'Je peux ?',
    !fresh() && (c.known || stats(0).dispo > 0)
      ? stats(0).rav < 0
        ? 'Budget dépassé'
        : `${f0(Math.max(0, c.left))} libres`
      : 'Teste un prix',
  ]);
  T.push([
    'calendrier',
    'i-cal',
    'Calendrier',
    next ? `${next.name}, ${dNear(next.k)}` : 'Ce mois',
  ]);
  T.push([
    'dettes',
    'i-user',
    net < 0 ? 'Tu dois' : 'On te doit',
    B.length ? fx(Math.abs(net)) : 'Rien',
  ]);
  T.push([
    'boulot',
    'g-travail',
    p ? `Paie du ${dNear(p.at)}` : 'Boulot',
    p ? f0(p.v) : j ? 'Tes heures' : 'Poser tes heures',
  ]);
  T.push([
    'sortie',
    'g-soiree',
    'Ce soir',
    n ? `${m0(n.amt - nightSpent(n))} sur ${f0(n.amt)}` : 'Fixe ta limite',
  ]);
  if (canQ() || S.asks?.length)
    T.push(['demande', 'i-spark', 'Claude', S.asks?.length ? 'Tes questions' : 'Une question']);
  return `<div class="tiles clt">${T.map(
    t =>
      `<a class="tile" href="#${t[0]}"><span class="tic t-up">${svgI(t[1], 15)}</span><small>${esc(t[2])}</small><b>${esc(t[3])}</b></a>`,
  ).join('')}</div>`;
}

const CANT = { oui: 'grn', serre: 'yel', non: 'red' };
function canClassic(v, a, c, say, L) {
  if (!$('cnV')) {
    v.innerHTML = `<div class="card cl cnf"><label class="cni"><span class="sr">Quoi</span><input id="cnN" maxlength="40" placeholder="Casque, resto…" autocomplete="off"></label><label class="cni cnp"><span class="sr">Prix en euros</span><input id="cnV" inputmode="decimal" placeholder="Prix" autocomplete="off"><b>€</b></label></div><div id="cnB"></div>`;
    canBind();
  }
  const s = stats(0),
    head = a.v
      ? heroC({
          over: a.name ? `${cap(a.name)}, ${fx(a.v)}` : fx(a.v),
          num: CANW[c.k][0],
          sub: say,
          tone: CANT[c.k],
        })
      : fresh()
        ? ''
        : heroC({
            over: 'Tu peux dépenser',
            num: esc(f0(Math.max(0, c.known && c.pay ? c.left : s.rav))),
            sub: `jusqu'au ${dSay(c.known && c.pay ? c.pay.k : dkey(addD(s.b, -1)))}${s.rav < 0 ? ', mais ton budget est dépassé' : ''}`,
          }),
    plans = (S.plans || []).filter(p => !p.done);
  $('cnB').innerHTML = `${head}
    ${a.v && !demo ? `<div class="acts">${c.when ? `<button class="cta" data-cwait="${c.when}">Attendre le ${esc(dNear(c.when))}</button><button class="cta alt" data-ctake>Quand même</button>` : `<button class="cta" data-ctake>Je le prends</button><button class="cta alt" data-cplan>Plus tard</button>`}</div>` : ''}
    ${
      a.v
        ? sect(
            '',
            `<div class="kv">${L.map(r => `<div><span>${esc(r.n)}</span><span>${r.was ? `<s class="mut">${esc(r.was)}</s> ` : ''}<b class="tn">${esc(r.now)}</b></span></div>`).join('')}</div>${c.known ? '<div id="cnG"></div>' : ''}`,
          )
        : ''
    }
    ${c.known ? '' : `<button class="balc" data-act="bal"><span class="ic" style="--c:var(--acc)"><svg><use href="#i-bank"/></svg></span><span class="sp"><small>Pour une vraie réponse</small><b>Ajouter mon solde</b></span>${svgI('i-r', 20)}</button>`}
    ${
      plans.length
        ? sect(
            'Achats prévus',
            plans
              .map(
                p =>
                  `<button class="lrow" data-cgo="${esc(p.id)}"><span class="sp"><b>${esc(p.name)}</b>${p.when ? `<small>${esc(p.day ? `le ${dSay(p.when)}` : cap(monthN(E.pYMD(p.when))))}</small>` : ''}</span><b class="tn">${esc(fx(p.amt))}</b>${svgI('i-r', 18)}</button>`,
              )
              .join(''),
          )
        : ''
    }`;
}

function nightClassic(v, n, last) {
  if (n || last) {
    const N = n || last,
      L = nightOps(N),
      sp = L.reduce((x, t) => x + costOf(t), 0),
      left = N.amt - sp,
      usual = nightUsual();
    v.innerHTML = `${heroC({
      over: n ? `Encore pour ce soir, sur ${f0(N.amt)}` : `Sortie du ${dSay(dkey(new Date(N.at)))}`,
      num: esc(f0(Math.abs(left))),
      sub: n
        ? left < 0
          ? 'de trop'
          : L.length
            ? `${f0(sp)} dépensés`
            : 'Rien dépensé encore'
        : `${left < 0 ? 'de trop' : 'gardés'}, ${f0(sp)} dépensés${usual ? `, d'habitude ${f0(usual)}` : ''}`,
      tone: left < 0 ? 'red' : 'nuit',
      foot: heroBar(left / N.amt),
    })}
      ${
        n
          ? `<div class="nta">${nightAdds()
              .map(
                (r, i) =>
                  `<button class="tile" data-nta="${i}">${cic(r.c, 's')}<small>${esc(r.n)}</small><b>+${esc(fx(r.v))}</b></button>`,
              )
              .join(
                '',
              )}</div><div class="acts"><button class="cta" data-act="add">Autre dépense</button><button class="cta alt" data-nts>Terminer</button></div>`
          : '<div class="acts"><button class="cta" data-ntn>Nouvelle sortie</button></div>'
      }
      ${L.length ? sect('', nightRows(L)) : ''}`;
    return;
  }
  const P = nightPast().slice(-12),
    usual = nightUsual(),
    top = Math.max(5000, usual * 2, ...P.map(r => r.v)),
    max = Math.ceil(top / 1000) * 1000,
    H = 84;
  nightAmt = nightAmt || mtNight() || Math.max(500, Math.round((usual || 2500) / 500) * 500);
  v.innerHTML = `${heroC({ over: 'Ta limite pour ce soir', num: '', id: 'ntB', tone: 'nuit', foot: '<div class="hs" id="ntS"></div>' })}
    ${sect(
      '',
      `${P.length > 1 ? `<div class="ntp" style="height:${H}px" role="img" aria-label="Tes dernières sorties, ${esc(f0(usual))} d'habitude">${P.map(r => `<i data-v="${r.v}" style="height:${Math.max(3, Math.round((H * r.v) / max))}px"></i>`).join('')}<u id="ntU"></u></div><p class="ntc sm" id="ntC"></p>` : ''}<input class="ntg" id="ntG" type="range" min="5" max="${max / 100}" step="5" value="${nightAmt / 100}" aria-label="Somme pour ce soir, en euros"><button class="pri wide" data-ntgo>C'est parti</button>`,
    )}`;
  nightDraw(v, P, max, H);
}

const QIDEAS = () => {
  const g = Object.entries(stats(0).sp.m).sort((a, b) => b[1] - a[1])[0]?.[0];
  return [
    'Pourquoi je dépense plus ce mois-ci ?',
    'Où je peux gratter 50 € par mois ?',
    g && g !== 'a_classer' ? `C'est normal ce que je mets en ${grpN(g).toLowerCase()} ?` : '',
    S.goals.find(x => x.s < x.t) ? `${S.goals.find(x => x.s < x.t).n}, j'y arrive quand ?` : '',
  ].filter(Boolean);
};
const askForm = ph =>
  `<form class="aki"><input id="akI" type="text" enterkeyhint="send" autocomplete="off" maxlength="300" placeholder="${esc(ph)}" aria-label="Ta question"><button class="ib pri" aria-label="Demander">${svgI('i-up', 20)}</button></form>`;
function askHome(v) {
  const keep = $('akI')?.value || '';
  v.innerHTML = `${
    canQ()
      ? sect(
          '',
          `${askForm('Une question sur ton argent')}<div class="aksu">${QIDEAS()
            .map(q => `<button data-akq="${esc(q)}">${esc(q)}</button>`)
            .join('')}</div>`,
        )
      : S.asks?.length
        ? ''
        : TX.length && !demo
          ? sect(
              'Tu peux demander',
              `<ul class="aksx">${QIDEAS()
                .slice(0, 4)
                .map(q => `<li>${esc(q)}</li>`)
                .join(
                  '',
                )}</ul><div class="acts"><a class="cta" href="#reglages/claude">${S.ia ? 'Connecter' : 'Activer'} Claude</a></div>`,
            )
          : '<div class="empty">Il me faut tes opérations pour répondre.<div style="margin-top:14px"><button class="pri" data-act="import">Importer un relevé</button></div></div>'
  }${S.asks?.length ? sect('Tes questions', askRows(20)) : ''}`;
  if ($('akI')) $('akI').value = keep;
}
function askClassic(v, th, x, o) {
  const { busy, r, err } = o,
    text = err
      ? err
      : r?.titre
        ? r.texte
        : "Claude a cité un chiffre qui n'existe pas chez toi, sa phrase a été jetée. Voici ce que l'app a calculé.",
    steps = `<div class="akw">${x.C.map(c => `<div class="aks1">${svgI('i-check', 20)}<span class="sp"><b>${esc(c.d)}</b><small>${esc(c.l[0])}</small></span></div>`).join('')}<div class="aks1 on"><i></i><span class="sp"><b>${x.C.length ? 'Claude lit les résultats' : 'Claude choisit quoi calculer'}</b></span></div></div>`;
  v.innerHTML = `<div class="hero clh"><div class="hl">${esc(x.q)}</div><div aria-live="polite">${busy ? steps : `${!err && r.titre ? `<div class="hv" id="akT">${esc(r.titre)}</div>` : ''}<div class="hs">${esc(text)}</div>`}</div><i class="orb"></i></div>
    ${busy || err || o.act ? `<div class="acts">${busy ? '<button class="cta alt" data-aks>Arrêter</button>' : err ? (canQ() ? '<button class="cta" data-akr>Réessayer</button>' : '') : `<button class="cta" data-akg>${esc(o.act[0])}</button>`}</div>` : ''}
    ${!busy && (o.art || o.from) ? sect('', o.art + o.from) : ''}
    ${!busy && canQ() ? sect('Et ensuite ?', `${askForm('Une autre question')}${r?.suites?.length ? `<div class="aksu">${r.suites.map(q => `<button data-akq="${esc(q)}">${esc(q)}</button>`).join('')}</div>` : ''}`) : ''}
    ${o.past.length ? sect('Juste avant', o.past.map(p => `<details class="akd akp"><summary><span class="sp">${esc(p.q)}</span><b class="tn">${esc(p.r.titre)}</b></summary><p>${esc(p.r.texte)}</p></details>`).join('')) : ''}
    ${busy ? '' : '<button class="ghost dan" data-akx>Effacer cette question</button>'}`;
}

function workTop(j, now, p) {
  if (now) {
    const v = earned(now);
    return heroC({
      over: `Au boulot depuis ${hAt(now.a)}`,
      num: jbLive(v),
      id: 'jbN',
      sub: `${f0(shiftCents(now))} à ${hAt(now.b)}`,
      foot: `<span class="jbl"><i id="jbL" style="transform:scaleX(${(v / Math.max(1, shiftCents(now))).toFixed(4)})"></i></span>`,
    });
  }
  if (!p) return heroC({ over: j.n, num: esc(fm(j.r)), sub: "net de l'heure" });
  const d = E.dayDiff(p.at, mToday());
  return heroC({
    over: d < 0 ? 'Paie en retard' : 'Prochaine paie',
    num: esc(f0(p.v)),
    id: 'jbN',
    sub: `${d < 0 ? `attendue depuis le ${dSay(p.at)}` : d ? `le ${dSay(p.at)}` : "aujourd'hui"}, pour ${hDur(p.min)}`,
  });
}
