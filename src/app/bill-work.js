// Boulot : la semaine à l'échelle. Un appui pose un créneau, les poignées l'étirent, et la somme suit.
const JBH = 24;
let jbWeek = 0,
  jbSel = null,
  jbTimer = 0,
  jbBusy = false;
const jbMonday = () => {
  const t = E.pYMD(mToday());
  return addD(t, jbWeek * 7 - ((t.getDay() + 6) % 7));
};
const jbDays = () => {
  const a = jbMonday();
  return [...Array(7)].map((_, i) => ymd(addD(a, i)));
};
const jbOf = K =>
  shiftsOf()
    .filter(s => K.includes(s.d))
    .sort((a, b) => a.d.localeCompare(b.d) || a.a - b.a);
// « 18h30 » : la colonne d'un jour n'a pas la place des espaces.
const hTo = m => hAt(m).replace(/ /g, '');
// Une durée tirée d'une somme n'est pas à la minute près.
const hAbout = h => hrs(h >= 10 ? Math.round(h) : Math.max(5, Math.round(h * 12) * 5) / 60);
const hIn = m => `${p2(Math.floor(m / 60) % 24)}:${p2(m % 60)}`;
const jbLeave = () => {
  clearInterval(jbTimer);
  jbTimer = 0;
  jbSel = null;
};
// Le centime ne bouge que toutes les trois secondes : un chiffre de plus et l'argent tombe à vue d'œil.
const jbLive = v =>
  `${esc((Math.floor(v * 10) / 1000).toLocaleString('fr-FR', { minimumFractionDigits: 3 }))}<small>€</small>`;
function jbTop(j) {
  const now = workNow(),
    p = payNext(j);
  if (!bill()) return workTop(j, now, p);
  if (now) {
    const v = earned(now);
    return `<p class="cnw">Au boulot depuis ${esc(hAt(now.a))}</p><h1 class="num jbn live" id="jbN" style="${bigS(92)}">${jbLive(v)}</h1><p class="jbs1">${esc(f0(shiftCents(now)))} à ${esc(hAt(now.b))}</p><span class="jbl"><i id="jbL" style="transform:scaleX(${(v / Math.max(1, shiftCents(now))).toFixed(4)})"></i></span>`;
  }
  if (!p)
    return `<p class="cnw">${esc(j.n)}</p><h1 class="num jbn" style="${bigS(118)}">${bigF(j.r)}</h1><p class="jbs1">net de l'heure</p>`;
  const d = E.dayDiff(p.at, mToday());
  return `<p class="cnw">${esc(j.n)}</p><h1 class="num jbn" id="jbN" style="${bigS([0, 150, 150, 140, 112][Math.round(len0(p.v))] || 104)}">${bigN(p.v)}</h1><p class="jbs1">${esc(d < 0 ? `attendus depuis le ${dSay(p.at)}` : d ? `le ${dSay(p.at)}` : "aujourd'hui")}, pour ${esc(hDur(p.min))}</p>`;
}
function jbGrid(K) {
  const L = jbOf(K),
    lo = Math.min(8, ...L.map(s => Math.floor(s.a / 60))),
    hi = Math.min(30, Math.max(22, ...L.map(s => Math.ceil(s.b / 60) + 1))),
    today = mToday(),
    now = new Date(),
    at = now.getHours() * 60 + now.getMinutes();
  const block = s => {
    const v = f0(shiftCents(s)),
      h = ((s.b - s.a) / 60) * JBH,
      on = s.id === jbSel;
    return `<button class="jbs ${shiftTime(s, s.b) <= Date.now() ? 'done' : ''}" data-jbs="${esc(s.id)}" aria-pressed="${on}" aria-label="${esc(`${dLong(s.d)}, ${hSpan(s)}, ${v}`)}" style="top:${((s.a / 60 - lo) * JBH).toFixed(1)}px;height:${h.toFixed(1)}px"><b class="num">${esc(v)}</b>${h > 58 ? `<small>${hTo(s.a)}</small><small>${hTo(s.b)}</small>` : ''}${on ? '<i data-jbh="a"></i><i data-jbh="b"></i>' : ''}</button>`;
  };
  return `<div class="jbg" id="jbG" data-lo="${lo}" data-hi="${hi}" style="--h:${JBH}px">
    <div class="jbh"><span></span>${K.map(k => `<span class="${k === today ? 'now' : ''} ${holiday(k) || E.pYMD(k).getDay() === 0 ? 'hol' : ''}"><small>${esc('DLMMJVS'[E.pYMD(k).getDay()])}</small><b class="num">${+k.slice(8)}</b></span>`).join('')}</div>
    <div class="jbb" style="height:${(hi - lo) * JBH}px"><div class="jbo" aria-hidden="true">${[...Array(hi - lo)].map((_, i) => `<span>${(lo + i) % 2 ? '' : ((lo + i) % 24) + ' h'}</span>`).join('')}</div>${K.map(
      k =>
        `<div class="jbd ${k === today ? 'now' : ''}" data-jbd="${k}">${jbOf([k]).map(block).join('')}${k === today && at >= lo * 60 && at < hi * 60 ? `<u style="top:${((at / 60 - lo) * JBH).toFixed(1)}px"></u>` : ''}</div>`,
    ).join('')}</div></div>`;
}
function jbPanel() {
  const s = jbSel && shiftBy(jbSel);
  if (!s) return '';
  return `<div class="jbp"><div class="row"><b class="sp">${esc(cap(dLong(s.d)))}</b><b class="num" id="jbV">${esc(fm(shiftCents(s)))}</b></div>
    <div class="jbt"><input type="time" id="jbA" value="${hIn(s.a)}" aria-label="Début"><span>à</span><input type="time" id="jbZ" value="${hIn(s.b)}" aria-label="Fin"></div>
    ${
      jobsOf().length > 1
        ? `<div class="jbk" role="group" aria-label="Employeur">${jobsOf()
            .map(
              j =>
                `<button data-jbj="${esc(j.id)}" aria-pressed="${jobBy(s.j) === j}">${esc(j.n)}</button>`,
            )
            .join('')}</div>`
        : ''
    }
    <div class="jbk one" role="group" aria-label="Pause non payée, en minutes"><span>Pause</span>${[0, 20, 30, 45, 60].map(n => `<button data-jbp="${n}" aria-pressed="${(s.p || 0) === n}">${n}${n === 60 ? ' min' : ''}</button>`).join('')}</div>
    <div class="acts"><button class="cta alt" data-jbx>Supprimer</button><button class="cta" data-jbok>OK</button></div></div>`;
}
function payRows() {
  const today = mToday(),
    rows = [];
  jobsOf().forEach(j => {
    for (let n = 1; n >= -8; n--) {
      const p = payOf(j, ymOf(n));
      if (!p.L.length) continue;
      const g = payGap(p),
        late = payLate(p);
      rows.push({
        p,
        html: `<button class="lrow" data-jbm="${esc(j.id)}|${p.ym}"><span class="sp"><b>${esc(cap(monthN(E.pYMD(p.ym + '-01'))))}${jobsOf().length > 1 ? `, ${esc(j.n)}` : ''}</b><small class="${g < 0 || late ? 'neg' : ''}">${esc(p.real ? (g < 0 ? `il manque ${f0(-g)}` : g > 0 ? `${f0(g)} de plus que prévu` : p.part > 7 ? `reçue le ${dSay(p.real.d)}` : 'le compte est bon') : late ? 'pas arrivée' : p.at < today ? `attendue depuis le ${dSay(p.at)}` : `le ${dSay(p.at)}`)}</small></span><b class="num ${p.real ? 'pos' : ''}">${esc(f0(p.real ? p.real.amt : p.v))}</b>${svgI('i-r', 18)}</button>`,
      });
    }
  });
  return rows
    .sort((a, b) => b.p.at.localeCompare(a.p.at))
    .slice(0, 8)
    .map(r => r.html)
    .join('');
}
// Une case, une heure travaillée. Ce qui dépasse a été payé par quelqu'un d'autre.
function jbHours() {
  const H = hoursSpent();
  if (!H || !H.rows.length) return '';
  const own = H.min / 60;
  let used = 0;
  const rows = H.rows.slice(0, 6).map(r => {
    const n = Math.round(r.h),
      from = used;
    used += r.h;
    return n
      ? `<div class="jbq"><span>${grpI(r.g, 20)}${esc(grpN(r.g))}</span><b class="num">${esc(hAbout(r.h))}</b><div>${[...Array(Math.min(n, 60))].map((_, i) => `<i class="${from + i + 0.5 > own ? 'o' : ''}"></i>`).join('')}</div></div>`
      : '';
  });
  const over = H.spent - own;
  return sect(
    'Où sont passées tes heures',
    `<p class="jbw">${esc(over > 0.5 ? `${hDur(H.min)} de boulot ce mois-ci, ${hAbout(H.spent)} dépensées. ${['non', 'soft'].includes(VAN()) ? '' : over > own ? "Le reste, c'est quelqu'un d'autre qui l'a sué." : "T'as mangé plus d'heures que t'en as fait."}` : `${hDur(H.min)} de boulot ce mois-ci, ${hAbout(H.spent)} dépensées. ${hAbout(-over)} encore à toi.`)}</p>${rows.join('')}`,
  );
}
const canPlan = () => !!(sample && S.ia && canImg);
function renderWork() {
  const v = $('v-boulot'),
    j = jobsOf()[0];
  clearInterval(jbTimer);
  jbTimer = 0;
  if (!j) return renderJob0(v);
  const K = jbDays(),
    L = jbOf(K),
    was = L.length ? [] : jbOf(K.map(k => ymd(addD(E.pYMD(k), -7)))),
    a = E.pYMD(K[0]),
    b = E.pYMD(K[6]);
  if (jbSel && !shiftBy(jbSel)) jbSel = null;
  v.innerHTML = `${headB(backB('Fermer'), `<button class="nb box" data-jbjob aria-label="Régler ${esc(j.n)}">${svgI('i-gear', 20)}</button>`)}
    ${jbTop(j)}
    ${bill() ? '' : '<section class="card cl">'}<div class="jbw1"><button class="nb" data-jbw="-1" aria-label="Semaine d'avant">${svgI('i-l', 22)}</button><b class="sp">${esc(`${a.getDate()}${a.getMonth() === b.getMonth() ? '' : ' ' + a.toLocaleDateString('fr-FR', { month: 'short' })} – ${b.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`)}</b><b class="num" id="jbT">${esc(jbSum(L))}</b><button class="nb" data-jbw="1" aria-label="Semaine d'après">${svgI('i-r', 22)}</button></div>
    ${jbGrid(K)}
    <div id="jbP">${jbPanel()}</div>
    ${was.length || canPlan() ? `<div class="acts jba">${was.length ? `<button class="cta alt" data-jbcopy>Comme la semaine d'avant</button>` : ''}${canPlan() ? `<button class="cta alt" data-jbphoto ${jbBusy ? 'disabled' : ''}>${jbBusy ? 'Lecture du planning' : 'Photo du planning'}</button><input type="file" id="jbF" accept="image/*" hidden>` : ''}</div>` : ''}${bill() ? '' : '</section>'}
    ${(x => (x ? sect('Tes paies', x) : ''))(payRows())}
    ${jbHours()}
    ${
      bill()
        ? ''
        : sect(
            '',
            jobsOf()
              .map(
                x =>
                  `<button class="lrow" data-jbjob="${esc(x.id)}"><span class="sp"><b>${esc(x.n)}</b><small>${esc(`${fm(x.r)} net de l'heure, payé le ${x.pd}`)}</small></span>${svgI('i-r', 18)}</button>`,
              )
              .join(''),
          )
    }`;
  shrink(v.querySelector('.jbn'));
  if (workNow())
    jbTimer = setInterval(() => {
      const s = view === 'boulot' && !document.hidden && workNow(),
        el = $('jbN');
      if (view !== 'boulot') return jbLeave();
      if (document.hidden) return;
      if (!s || !el) return render();
      const x = earned(s);
      el.innerHTML = jbLive(x);
      $('jbL').style.transform = `scaleX(${(x / Math.max(1, shiftCents(s))).toFixed(4)})`;
    }, 350);
}
const jbSum = L =>
  L.length
    ? `${hDur(L.reduce((x, s) => x + shiftMin(s), 0))}, ${f0(L.reduce((x, s) => x + shiftCents(s), 0))}`
    : '';
// Première fois : le nom et le jour viennent du dernier salaire, il ne manque que le prix de l'heure.
function renderJob0(v) {
  const s = regIncomes().find(x => x.cat === 'rev_job'),
    last = s && BYID.get(s.ids.at(-1));
  v.innerHTML = `${headB(backB('Fermer'))}${bill() ? '' : '<section class="card cl">'}<h1 class="bt">Combien tu gagnes de l'heure ?</h1>
    <div class="jb0"><input id="j0R" class="num" inputmode="decimal" enterkeyhint="done" placeholder="9,40" aria-label="Montant de l'heure en euros" value="${S.taux > 0 && S.taux !== DEF.taux ? esc(eur2(S.taux)) : ''}"><span class="num">€</span></div>
    <div class="jbk duo" role="group" aria-label="Net ou brut"><button data-j0n="1" aria-pressed="true">Net</button><button data-j0n="0" aria-pressed="false">Brut</button></div>
    <label class="f" for="j0N">Où ça</label><input id="j0N" maxlength="40" value="${last ? esc(iname(last)) : ''}" placeholder="Boulangerie">
    <label class="f" for="j0D">Jour de paie</label><select id="j0D">${[...Array(31)].map((_, i) => `<option ${i + 1 === (s?.dom || 5) ? 'selected' : ''}>${i + 1}</option>`).join('')}</select>
    <div class="acts"><button class="cta" data-j0ok>Poser mes heures</button></div>${bill() ? '' : '</section>'}`;
}
function jobSheet(id) {
  const j = id && jobsOf().find(x => x.id === id),
    pc = (k, label) =>
      `<div><label class="f" for="jo_${k}">${label}</label><input id="jo_${k}" inputmode="numeric" maxlength="3" value="${j?.[k] || ''}" placeholder="0"></div>`;
  openSheet(
    `${HEAD(j ? esc(j.n) : 'Autre boulot')}<label class="f" for="joN">Où ça</label><input id="joN" maxlength="40" value="${esc(j?.n || '')}" placeholder="Boulangerie">
    <div class="two"><div><label class="f" for="joR">Net de l'heure (€)</label><input id="joR" inputmode="decimal" value="${j ? esc(eur2(j.r)) : ''}" placeholder="9,40"></div><div><label class="f" for="joC">Heures comptées jusqu'au</label><select id="joC"><option value="0">fin du mois</option>${[...Array(19)].map((_, i) => `<option value="${i + 10}" ${j?.cut === i + 10 ? 'selected' : ''}>${i + 10}</option>`).join('')}</select></div></div>
    <div class="two"><div><label class="f" for="joD">Payé le</label><select id="joD">${[...Array(31)].map((_, i) => `<option ${i + 1 === (j?.pd || 5) ? 'selected' : ''}>${i + 1}</option>`).join('')}</select></div><div><label class="f" for="joX">du mois</label><select id="joX"><option value="1" ${!j || j.nx ? 'selected' : ''}>d'après</option><option value="0" ${j && !j.nx ? 'selected' : ''}>même</option></select></div></div>
    <div class="two thr">${pc('sun', 'Dimanche +%')}${pc('hol', 'Férié +%')}${pc('nt', 'Nuit +%')}</div>
    ${j ? `<button class="lnk" id="joA">${svgI('i-plus', 18)}Un autre boulot</button>` : ''}
    <div class="sfoot">${j ? '<button class="dan" id="joDel">Supprimer</button>' : ''}<button class="pri" id="joOk">Enregistrer</button></div>`,
    j ? j.n : 'Autre boulot',
  );
  const n = k => Math.max(0, Math.min(200, Math.round(+$('jo_' + k).value) || 0));
  $('joOk').onclick = () => {
    const name = $('joN').value.trim(),
      r = cents($('joR').value);
    if (wrong(['joN', !name, 'Donne un nom au boulot'], ['joR', !(r > 0), NOAMT])) return;
    const o = {
      n: name,
      cut: +$('joC').value,
      pd: +$('joD').value,
      nx: $('joX').value === '1',
      sun: n('sun'),
      hol: n('hol'),
      nt: n('nt'),
    };
    if (j) {
      if (j.n !== name) delete j.k;
      Object.assign(j, o);
      if (r !== j.r) rateSet(j, r, payOf(j, ymOf(0)).from);
    } else S.jobs = [...jobsOf(), { id: 'j' + Date.now().toString(36), ...o, r }];
    done();
  };
  const done = () => {
    _ba = null;
    closeSheet(true);
    save();
    render();
  };
  if (!j) return;
  $('joA').onclick = () => jobSheet();
  $('joDel').onclick = () =>
    confirmBox(
      `Supprimer ${esc(j.n)}`,
      '<p>Ses heures seront effacées.</p>',
      'Supprimer',
      () => {
        S.shifts = shiftsOf().filter(s => jobBy(s.j) !== j);
        S.jobs = jobsOf().filter(x => x !== j);
        jbSel = null;
        done();
      },
      true,
    );
}
// La fiche d'une paie : l'attendu face au reçu, en euros et en heures.
function paySheet(id, ym) {
  const j = jobsOf().find(x => x.id === id);
  if (!j) return;
  const p = payOf(j, ym),
    g = payGap(p),
    base = p.L.reduce((x, s) => x + (shiftMin(s) / 60) * (s.r ?? j.r), 0),
    plus = Math.round(p.v - base),
    per = p.min ? p.v / (p.min / 60) : j.r,
    row = (a, b, c = '') =>
      `<div class="pkr"><span class="sp"><b>${esc(a)}</b></span><b class="num ${c}">${esc(b)}</b></div>`,
    m = monthN(E.pYMD(ym + '-01'));
  openSheet(
    `${HEAD(`Paie ${/^[aeiouyéèê]/i.test(m) ? "d'" : 'de '}${esc(m)}`)}<div class="num shn ${g < 0 ? 'neg' : ''}">${bigN(p.real ? (g ? Math.abs(g) : p.real.amt) : p.v)}</div><p class="mut">${esc(p.real ? (g < 0 ? `qui manquent, soit ${hAbout(-g / per)} de boulot` : g > 0 ? 'de plus que prévu' : `reçus le ${dSay(p.real.d)}${p.part > 7 ? '' : ', le compte est bon'}`) : p.at < mToday() ? `attendus depuis le ${dSay(p.at)}` : `le ${dSay(p.at)}`)}</p>
    <div class="pk">${row('Heures', hDur(p.min))}${row("Net de l'heure", fm(Math.round(base / (p.min / 60 || 1))))}${plus > 50 ? row('Dimanches, fériés, nuits', '+' + fm(plus)) : ''}${p.part > 7 ? '' : row('Attendu', fm(p.v))}${p.real ? row('Reçu', fm(p.real.amt), 'pos') : ''}</div>
    ${g ? `<div class="acts"><button class="cta" id="pyM">${g < 0 ? 'Demander pourquoi' : `Mettre l'heure à ${fm(Math.round((j.r * p.real.amt) / p.v))}`}</button>${g < 0 ? `<button class="cta alt" id="pyO">C'est normal</button>` : ''}</div>` : ''}
    ${p.real ? '<button class="cta alt wide" id="pyT">Voir le virement</button>' : ''}`,
    `Paie de ${m}`,
  );
  // Le vrai prix de l'heure, c'est ce qui est tombé : les prochaines paies partent de là
  const learn = () => {
    const f = p.real.amt / p.v,
      next = Math.round(j.r * f);
    p.L.forEach(s => (s.r = Math.round((s.r ?? j.r) * f)));
    rateSet(j, next, p.from);
    // L'arrondi au centime de l'heure laisse quelques centimes : la paie reçue fait foi
    _ba = null;
    closeSheet(true);
    save();
    render();
    toast(`Ton heure vaut ${fm(next)} net`);
  };
  if ($('pyM'))
    $('pyM').onclick = async () => {
      if (g > 0) return learn();
      if (
        !(await sendText(
          `Bonjour, sur ma paie ${/^[aeiouyéèê]/i.test(m) ? "d'" : 'de '}${m}, je compte ${hDur(p.min)} travaillées, soit environ ${fm(p.v)} net. J'ai reçu ${fm(p.real.amt)}. Est-ce que vous pouvez me dire d'où vient la différence ? Merci !`,
        ))
      )
        return;
      // Demandé : l'accueil n'insiste plus pour cette paie-là
      j.ask = ym;
      save();
      render();
    };
  if ($('pyO')) $('pyO').onclick = learn;
  if ($('pyT')) $('pyT').onclick = () => detailFrom(p.real.id, () => paySheet(id, ym));
}
/** Un texte prêt à envoyer. Sans feuille de partage, il est copié. */
async function sendText(text) {
  if (navigator.share)
    try {
      await navigator.share({ text });
      return true;
    } catch (e) {
      if (e?.name === 'AbortError') return false;
    }
  try {
    await navigator.clipboard.writeText(text);
    toast('Message copié');
    return true;
  } catch (e) {
    toast('Message impossible à copier');
    return false;
  }
}

// Photo du planning : Claude lit les horaires, l'app montre ce qu'il a compris avant de le poser.
async function planRead(file, who = S.pren || '') {
  jbBusy = true;
  if (view === 'boulot') render();
  let r = null;
  try {
    r = await aiPlan(file, who);
  } catch (e) {
    if (e?.code || !navigator.onLine) aiFail(e);
    else toast('Aucune heure lue : prends la feuille entière, bien à plat');
  }
  jbBusy = false;
  if (view === 'boulot') render();
  if (!r) return;
  const L = (r.creneaux || [])
    .map(c => {
      const t = x => +x.slice(0, 2) * 60 + +x.slice(3, 5);
      if (!/^\d{4}-\d\d-\d\d$/.test(c.date) || !/^\d\d:\d\d$/.test(c.debut + '') || !c.fin)
        return null;
      const a = t(c.debut);
      let b = t(c.fin);
      if (b <= a) b += 1440;
      return b - a > 16 * 60 ? null : { d: c.date, a, b, p: Math.min(180, c.pause || 0) };
    })
    .filter(Boolean)
    .sort((a, b) => a.d.localeCompare(b.d) || a.a - b.a);
  if (L.length) return planSheet(L);
  if (!r.noms?.length) return toast('Aucun horaire trouvé sur la photo');
  openSheet(
    `${HEAD('Lequel est à toi ?')}<div class="jbk big">${r.noms.map(n => `<button data-nom="${esc(n)}">${esc(n)}</button>`).join('')}</div>`,
    'Lequel est à toi ?',
  );
  sh.querySelectorAll('[data-nom]').forEach(
    b =>
      (b.onclick = () => {
        S.pren = b.dataset.nom;
        save();
        closeSheet(true);
        planRead(file, S.pren);
      }),
  );
}
function planSheet(L) {
  const on = new Set(L.keys());
  const draw = () => {
    const P = L.filter((_, i) => on.has(i)),
      v = P.reduce((x, s) => x + shiftCents(s), 0);
    $('psOk').disabled = !P.length;
    $('psOk').textContent = `Poser ${P.length} créneau${P.length > 1 ? 'x' : ''}, ${f0(v)}`;
  };
  openSheet(
    `${HEAD('Ton planning')}${L.map((s, i) => `<label class="lrow"><span class="sp"><b>${esc(cap(dLong(s.d)))}</b><small>${esc(hSpan(s))}${s.p ? `, ${s.p} min de pause` : ''}</small></span><b class="num">${esc(f0(shiftCents(s)))}</b><input type="checkbox" checked data-psi="${i}" aria-label="${esc(dLong(s.d))}"></label>`).join('')}<div class="sfoot"><button class="pri" id="psOk"></button></div>`,
    'Ton planning',
  );
  sh.querySelectorAll('[data-psi]').forEach(
    c =>
      (c.onchange = () => {
        if (c.checked) on.add(+c.dataset.psi);
        else on.delete(+c.dataset.psi);
        draw();
      }),
  );
  $('psOk').onclick = () => {
    const add = shiftAdd(L.filter((_, i) => on.has(i)));
    closeSheet(true);
    if (add.length)
      jbWeek = Math.round(E.dayDiff(add[0].d, ymd(addD(jbMonday(), -jbWeek * 7))) / 7 - 0.49);
    save();
    render();
    buzz([6, 30, 10]);
    shiftToast(add, L.length - add.length);
  };
  draw();
}
const shiftToast = (add, skip = 0) =>
  toast(
    add.length
      ? `${add.length} créneau${add.length > 1 ? 'x posés' : ' posé'}, ${f0(add.reduce((x, s) => x + shiftCents(s), 0))}`
      : skip
        ? 'Déjà posé'
        : 'Rien à poser',
    add.length && {
      label: 'Annuler',
      fn: () => {
        shiftDrop(add.map(s => s.id));
        save();
        render();
      },
    },
  );

function jbApply(s, o) {
  const a = Math.max(0, Math.min(29 * 60 + 30, o.a ?? s.a)),
    b = Math.max(a + 15, Math.min(1800, o.b ?? s.b));
  if (a === s.a && b === s.b && (o.d ?? s.d) === s.d) return false;
  Object.assign(s, { a, b, d: o.d ?? s.d });
  _ba = null;
  return true;
}
// Glisser le créneau choisi : le milieu le déplace, les poignées changent ses heures.
document.addEventListener('click', e => {
  const b = e.target.closest('[data-pay]');
  if (b) paySheet(...b.dataset.pay.split('|'));
});
$('v-boulot').addEventListener('pointerdown', e => {
  const el = e.target.closest('.jbs[aria-pressed="true"]'),
    s = el && shiftBy(el.dataset.jbs);
  if (!s) return;
  const h = e.target.closest('[data-jbh]')?.dataset.jbh,
    g = $('jbG'),
    lo = +g.dataset.lo,
    cols = [...g.querySelectorAll('.jbd')],
    was = { ...s },
    x0 = e.clientX,
    y0 = e.clientY,
    w = cols[0].getBoundingClientRect().width,
    i0 = cols.findIndex(c => c.dataset.jbd === s.d);
  let moved = false;
  el.setPointerCapture?.(e.pointerId);
  const move = ev => {
    const dm = Math.round((((ev.clientY - y0) / JBH) * 60) / 15) * 15,
      di = h ? 0 : Math.round((ev.clientX - x0) / w),
      i = Math.max(0, Math.min(6, i0 + di)),
      o = h
        ? h === 'a'
          ? { a: Math.min(was.b - 15, was.a + dm) }
          : { b: was.b + dm }
        : { a: was.a + dm, b: was.b + dm, d: cols[i].dataset.jbd };
    if (!h && o.a < 0) Object.assign(o, { a: 0, b: was.b - was.a });
    if (!jbApply(s, o)) return;
    moved = true;
    buzz(3);
    if (el.parentElement !== cols[i] && !h) cols[i].append(el);
    el.style.top = ((s.a / 60 - lo) * JBH).toFixed(1) + 'px';
    el.style.height = (((s.b - s.a) / 60) * JBH).toFixed(1) + 'px';
    el.querySelector('b').textContent = f0(shiftCents(s));
    const T = el.querySelectorAll('small');
    if (T[0]) T[0].textContent = hTo(s.a);
    if (T[1]) T[1].textContent = hTo(s.b);
    $('jbT').textContent = jbSum(jbOf(jbDays()));
    $('jbV').textContent = fm(shiftCents(s));
    $('jbA').value = hIn(s.a);
    $('jbZ').value = hIn(s.b);
  };
  const end = ev => {
    el.removeEventListener('pointermove', move);
    if (ev.type === 'pointercancel' && moved) Object.assign(s, was);
    if (!moved) return;
    jbSkip = Date.now();
    save();
    render();
  };
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', end, { once: true });
  el.addEventListener('pointercancel', end, { once: true });
});
// Le clic qui suit un glissement ne doit rien désélectionner.
let jbSkip = 0;
const jbKeep = () => {
  const y = scrollY;
  save();
  render();
  scrollTo(0, y);
};
$('v-boulot').addEventListener('click', e => {
  if (Date.now() - jbSkip < 350) return;
  const q = s => e.target.closest(s);
  let b;
  if ((b = q('.jbs'))) {
    jbSel = jbSel === b.dataset.jbs ? null : b.dataset.jbs;
    buzz(6);
    jbKeep();
  } else if ((b = q('.jbd'))) {
    const g = $('jbG'),
      m =
        +g.dataset.lo * 60 +
        Math.floor((((e.clientY - b.getBoundingClientRect().top) / JBH) * 60) / 30) * 30,
      last = shiftsOf().at(-1),
      len = last ? last.b - last.a : 240,
      next = jbOf([b.dataset.jbd]).find(s => s.a > m),
      add = shiftAdd([
        { d: b.dataset.jbd, a: m, b: Math.min(m + len, next?.a ?? 1800), p: last?.p, j: last?.j },
      ]);
    if (!add.length) return;
    jbSel = add[0].id;
    buzz([6, 30, 10]);
    jbKeep();
  } else if ((b = q('[data-jbw]'))) {
    jbWeek += +b.dataset.jbw;
    jbSel = null;
    jbKeep();
  } else if (q('[data-jbok]')) {
    jbSel = null;
    jbKeep();
  } else if (q('[data-jbx]')) {
    const s = shiftBy(jbSel);
    shiftDrop([jbSel]);
    jbSel = null;
    jbKeep();
    toast('Créneau supprimé', {
      label: 'Annuler',
      fn: () => {
        S.shifts = [...shiftsOf(), s];
        _ba = null;
        save();
        render();
      },
    });
  } else if ((b = q('[data-jbp]'))) {
    const s = shiftBy(jbSel);
    s.p = Math.min(+b.dataset.jbp, s.b - s.a - 15);
    _ba = null;
    jbKeep();
  } else if ((b = q('[data-jbj]'))) {
    shiftBy(jbSel).j = b.dataset.jbj;
    _ba = null;
    jbKeep();
  } else if (q('[data-jbcopy]')) {
    const add = shiftAdd(
      jbOf(jbDays().map(k => ymd(addD(E.pYMD(k), -7)))).map(s => ({
        ...s,
        d: ymd(addD(E.pYMD(s.d), 7)),
      })),
    );
    buzz([6, 30, 10]);
    jbKeep();
    shiftToast(add);
  } else if (q('[data-jbphoto]')) $('jbF').click();
  else if ((b = q('[data-jbjob]'))) jobSheet(b.dataset.jbjob || jobsOf()[0].id);
  else if ((b = q('[data-jbm]'))) paySheet(...b.dataset.jbm.split('|'));
  else if ((b = q('[data-j0n]')))
    b.parentElement
      .querySelectorAll('button')
      .forEach(x => x.setAttribute('aria-pressed', x === b));
  else if (q('[data-j0ok]')) {
    const c = cents($('j0R').value),
      net = $('v-boulot').querySelector('[data-j0n="1"]').getAttribute('aria-pressed') === 'true';
    if (
      wrong([
        'j0R',
        !(c > 0) || c > 100000,
        'Écris ce que tu gagnes en une heure, par exemple 11,50',
      ])
    )
      return;
    const r = Math.round(net ? c : c * NETOF);
    ownStart();
    S.jobs = [
      {
        id: 'j' + Date.now().toString(36),
        n: $('j0N').value.trim() || 'Boulot',
        r,
        pd: +$('j0D').value,
        nx: +$('j0D').value < 25,
        cut: 0,
      },
    ];
    S.taux = r;
    save();
    render();
    buzz([6, 30, 10]);
  }
});
$('v-boulot').addEventListener('change', e => {
  const i = e.target,
    s = jbSel && shiftBy(jbSel);
  if (i.id === 'jbF' && i.files[0]) planRead(i.files[0]);
  else if (s && (i.id === 'jbA' || i.id === 'jbZ') && /^\d\d:\d\d$/.test(i.value)) {
    const m = +i.value.slice(0, 2) * 60 + +i.value.slice(3);
    let a = i.id === 'jbA' ? m : s.a,
      b = i.id === 'jbZ' ? m : s.b % 1440 || 1440;
    if (b <= a) b += 1440;
    if (jbApply(s, { a, b })) jbKeep();
  }
});
$('v-boulot').addEventListener('keydown', e => {
  const s = jbSel && e.target.closest('.jbs[aria-pressed="true"]') && shiftBy(jbSel),
    dy = { ArrowUp: -15, ArrowDown: 15 }[e.key],
    dx = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (!s || !(dx || dy)) return;
  e.preventDefault();
  const o = dy
    ? e.shiftKey
      ? { b: s.b + dy }
      : s.a + dy < 0
        ? {}
        : { a: s.a + dy, b: s.b + dy }
    : { d: ymd(addD(E.pYMD(s.d), dx)) };
  if (!jbApply(s, o)) return;
  jbKeep();
  $('v-boulot').querySelector('.jbs[aria-pressed="true"]')?.focus({ preventScroll: true });
});
