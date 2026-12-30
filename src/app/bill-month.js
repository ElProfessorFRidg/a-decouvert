// Le mois est un billet : en haut ce qui est parti, une perforation, en bas ce qui reste. La règle
// du bas change le jour, et tout l'écran suit.
const CELL = 26,
  AHEAD = 62;
let mDay = '',
  mT = null,
  mMemo = {},
  mAuto = 0;
const mToday = () => dkey(new Date());
const mAt = () => mDay || mToday();
const mStat = off => (mMemo[off] = mMemo[off] || stats(off));
function offOf(k) {
  let off = 0;
  while (off > -240 && period(off).as > k) off--;
  while (off < 24 && period(off).bs <= k) off++;
  return off;
}
const mSpent = (s, k) => spendBy(s.cur.filter(t => t.d.slice(0, 10) <= k));
function monthSkel() {
  $('v-mois').innerHTML =
    `<div class="bh" id="mH"></div><div class="mhead" id="mN"></div><div class="msay" id="mV"></div><div class="msurf" id="mS"></div><div class="mxt" id="mX"></div><div class="ruler"><div class="rcap" id="mC"></div><div class="rls" id="mR" tabindex="0" role="slider" aria-label="Jour affiché"></div><i class="rcur" aria-hidden="true"></i></div>`;
  const r = $('mR');
  r.onscroll = () => {
    const i = Math.max(0, Math.min(mT.K.length - 1, Math.round(r.scrollLeft / CELL))),
      k = mT.K[i];
    if (Date.now() < mAuto) {
      // Le navigateur recale parfois la règle sur un autre jour quand elle change de longueur.
      clearTimeout(r._t);
      r._t = setTimeout(
        () => {
          const want = mT.K.indexOf(mAt()) * CELL;
          if (Math.abs(r.scrollLeft - want) > CELL / 2) r.scrollLeft = want;
        },
        mAuto - Date.now() + 40,
      );
      return;
    }
    if (k === mAt()) return;
    mDay = k === mToday() ? '' : k;
    buzz(3);
    cancelAnimationFrame(r._f);
    r._f = requestAnimationFrame(() => monthPaint(true));
  };
  r.onkeydown = e => {
    const d = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -7, ArrowUp: 7 }[e.key];
    if (!d) return;
    e.preventDefault();
    dayGo(mT.K[Math.max(0, Math.min(mT.K.length - 1, mT.K.indexOf(mAt()) + d))]);
  };
  r.onclick = e => {
    const c = e.target.closest('[data-k]');
    if (c) dayGo(c.dataset.k);
  };
  new ResizeObserver(() => view === 'mois' && surfPaint()).observe($('mS'));
}
function rulerPaint() {
  const r = $('mR'),
    by = {},
    today = mToday();
  TX.forEach(t => {
    if (t.amt < 0 && !isTr(t.cat)) {
      const k = t.d.slice(0, 10);
      by[k] = (by[k] || 0) + spendBy([t]).tot;
    }
  });
  mT.by = by;
  r.innerHTML = mT.K.map((k, i) => {
    const fut = i > mT.at,
      ev = mT.ev[k] || [],
      v = fut ? mT.f.day + ev.reduce((x, e) => x - Math.min(0, e.v), 0) : by[k] || 0,
      d = +k.slice(8);
    return `<i data-k="${k}" class="${fut ? 'f' : v ? '' : 'z'}${ev.some(e => e.v > 0) && i >= mT.at ? ' in' : ''}${k === today ? ' t' : ''}"><b style="height:${v ? Math.min(34, 5 + Math.sqrt(v) * 0.36).toFixed(0) : 4}px"></b><em>${d === 1 ? E.pYMD(k).toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '') : d}</em></i>`;
  }).join('');
}
function dayGo(k, smooth = true) {
  const i = mT.K.indexOf(k);
  if (i < 0) return;
  mDay = k === mToday() ? '' : k;
  // Le défilement qu'on lance soi-même ne doit pas changer de jour à chaque cran traversé.
  mAuto = Date.now() + (smooth && !RM() ? 700 : 80);
  $('mR').scrollTo({ left: i * CELL, behavior: smooth && !RM() ? 'smooth' : 'auto' });
  monthPaint();
}
function renderMonth() {
  if (!$('mR')) monthSkel();
  mMemo = {};
  const back = Math.min(760, Math.max(0, E.dayDiff(mToday(), firstDate().slice(0, 10)) || 0));
  mT = timeline(TX.length ? back : 0, AHEAD);
  if (mDay && !mT.K.includes(mDay)) mDay = '';
  rulerPaint();
  $('mV').innerHTML = '';
  try {
    if (!mDay && !liveBar($('mV'))) vanBar($('mV'));
  } catch (e) {
    console.error(e);
  }
  mAuto = Date.now() + 80;
  $('mR').scrollLeft = mT.K.indexOf(mAt()) * CELL;
  monthPaint();
}
const evTxt = L => L.map(e => `${evN(e.name)} ${f0(Math.abs(e.v))}`).join(', ');
function monthPaint(fast) {
  const k = mAt(),
    i = mT.K.indexOf(k),
    today = i === mT.at,
    fut = i > mT.at,
    off = offOf(k),
    p = period(off),
    prevK = ymd(addD(p.a, -1));
  $('mS').classList.toggle('fast', !!fast);
  $('mH').innerHTML =
    `<button class="nb ic1" data-mgo="-1" aria-label="Mois précédent" ${prevK < mT.K[0] ? 'disabled' : ''}>${svgI('i-l', 20)}</button><button class="nb mn" data-mgo="0">${esc(cap(p.roll && !fut ? '30 jours' : E.pYMD(k).toLocaleDateString('fr-FR', { month: 'long', ...(Math.abs(E.dayDiff(k, mToday())) > 200 && { year: 'numeric' }) })))}</button><button class="nb ic1" data-mgo="1" aria-label="Mois suivant" ${i >= mT.K.length - 1 ? 'disabled' : ''}>${svgI('i-r', 20)}</button><span class="sp"></span>${
      today
        ? `<button class="nb box" data-pocket>${mT.f.known ? `Solde <b class="num">${esc(m0(mT.f.now))}</b>` : 'Mon solde'}</button>`
        : `<button class="nb box hi" data-mtoday>Aujourd'hui</button>`
    }`;
  $('mR').setAttribute('aria-valuetext', dLong(k));
  $('mR').setAttribute('aria-valuenow', i);
  $('mR').querySelector('.s')?.classList.remove('s');
  $('mR').children[i]?.classList.add('s');
  const ev = mT.ev[k] || [],
    day = fut ? '' : inR(k, k + 'T99').filter(t => t.amt < 0 && !isTr(t.cat));
  $('mC').innerHTML =
    `<b>${esc(today ? "Aujourd'hui" : cap(Math.abs(E.dayDiff(k, mToday())) < 200 ? dNear(k) : dShort(k)))}</b> ${esc(fut ? (ev.length ? evTxt(ev) : 'dépenses courantes') : day.length ? [...new Set(day.map(disp))].slice(0, 2).join(', ') + (day.length > 2 ? '…' : '') + ', ' + fm(mT.by[k] || 0) : 'rien dépensé')}`;
  $('mV').hidden = !today;
  let n, l1, l2, l3, cls;
  if (fut) {
    if (mT.f.known) {
      n = mT.V[i];
      cls = n < 0 ? 'neg' : 'fut';
      const next = mT.f.ev.find(e => e.v > 0 && e.k > k);
      l1 = 'estimé';
      l2 = 'sur ton compte';
      l3 = ev.length ? evTxt(ev) : next ? `${evN(next.name)} le ${dNear(next.k)}` : '';
    } else {
      n = mT.f.ev.filter(e => e.v < 0 && e.k <= k).reduce((x, e) => x - e.v, 0);
      cls = 'fut';
      l1 = "à payer d'ici là";
      l2 = '';
      l3 = '';
    }
  } else {
    const s = mStat(off),
      end = ymd(addD(p.b, -1)),
      r = today ? s.rav : s.dispo - mSpent(s, k).tot;
    n = Math.abs(r);
    cls = r < 0 ? 'neg' : '';
    l1 = r < 0 ? 'de trop' : today ? 'il te reste' : k >= end ? 'pas dépensés' : 'il te restait';
    l2 = today
      ? r < 0
        ? `sur un budget de ${f0(s.dispo)}`
        : s.perDay > 0
          ? `${f0(s.perDay)} par jour`
          : `sur ${f0(s.dispo)}`
      : k >= end
        ? `sur ${f0(s.dispo)}`
        : 'ce soir-là';
    l3 = today
      ? p.roll
        ? 'sur 30 jours'
        : `jusqu'au ${dNear(end)}`
      : k >= end
        ? ''
        : `sur ${f0(s.dispo)}`;
  }
  const c = len0(n);
  $('mN').className = 'mhead ' + cls;
  $('mN').innerHTML =
    `<b class="num" style="${bigS(c <= 2 ? 108 : c <= 3 ? 98 : c <= 4 ? 76 : 58)}">${bigN(n)}</b><p><b>${esc(l1)}</b>${l2 ? `<br>${esc(l2)}` : ''}${l3 ? `<br><span class="mut">${esc(l3)}</span>` : ''}</p>`;
  surfPaint();
}
function surfPaint() {
  const box = $('mS'),
    W = box.clientWidth,
    H = box.clientHeight;
  if (!mT || !W || H < 120) return;
  const k = mAt(),
    i = mT.K.indexOf(k);
  pieces(box, i > mT.at ? surfNext(i, W, H) : surfPast(k, i === mT.at, W, H));
  extraPaint(i === mT.at);
}
const TOPN = 62;
function surfPast(k, today, W, H) {
  const off = offOf(k),
    s = mStat(off),
    sp = today ? s.sp : mSpent(s, k),
    P = today ? budPlan() : null,
    up = today ? s.up : 0,
    left = Math.max(0, (today ? s.rav : s.dispo - sp.tot) + up),
    out = [];
  if ((!sp.tot && !left) || !TX.length) {
    return [
      {
        k: 'vide',
        c: 'spent ask gui',
        x: 0,
        y: 0,
        w: W,
        h: H,
        act: 'import',
        html: `<span class="ptx"><b class="num" style="font-size:36px;white-space:normal">Importer un relevé</b><span>rien ici pour l'instant</span></span><span class="pi">${svgI('i-up', 30)}</span>`,
      },
    ];
  }
  const over = today && s.rav < 0,
    PH = 28,
    // La même échelle en haut et en bas, tant que chaque moitié reste lisible
    share = sp.tot ? sp.tot / (sp.tot + left || 1) : 0,
    hi = !sp.tot ? 0 : !left && !over ? 1 : Math.max(0.34, Math.min(0.72, share)),
    Ht = Math.round((H - PH) * hi),
    Hb = H - PH - Ht;
  if (Ht) {
    const G = Object.entries(sp.m)
      .filter(x => x[1] > 0)
      .map(([g, v]) => {
        const e = today ? envOf(g) : 0,
          bad = e && v > e,
          ask = g === 'a_classer';
        return {
          k: 'g:' + g,
          v,
          name: ask ? 'À classer' : grpN(g),
          sub: e ? (bad ? `${f0(v - e)} de trop` : `sur ${f0(e)}`) : '',
          icon: grpI(g, 22),
          c: ask ? 'spent ask' : bad ? 'over gui' : 'spent gui',
          page: ask && today ? 'trier' : pageOf('part', g),
          env: g,
          say: `${GROUPS[g]?.[0]}, ${fm(v)}${e ? ` sur ${fm(e)}` : ''}`,
        };
      });
    const L = layout(G, W, Ht - 3, (l, v) => ({
      k: 'g:+',
      v,
      name: 'Le reste',
      sub: l.map(x => x.name).join(', '),
      c: 'spent gui',
      page: pageOf('part', '+'),
      say: `Le reste, ${fm(v)}`,
    }));
    L.forEach((p, j) => {
      if (!j && p.w > 180 && p.h > 170 && p.k !== 'g:+') {
        p.in = innerCats(s, k, p);
        if (p.in && p.sub) p.name += `, ${p.sub}`;
        if (p.in) p.sub = '';
      }
      out.push({ ...p, html: tileHTML(p, TOPN) });
    });
  }
  out.push({
    k: 'perf',
    c: 'perf',
    x: 0,
    y: Ht,
    w: W,
    h: PH - 3,
    html: `<button class="tear" data-relv="${off}">${esc(f0(sp.tot))} partis ${svgI('i-r', 14)}</button>`,
  });
  const y = Ht + PH;
  if (over) {
    out.push({
      k: 'over',
      c: 'over rose',
      x: 0,
      y,
      w: W,
      h: Hb,
      page: 'plan',
      html: tileHTML({ real: -s.rav, v: 1, name: 'de trop, rien ne reste', w: W, h: Hb }, 60),
    });
    return out;
  }
  if (!left) return out;
  if (!today) {
    out.push({
      k: 'libre',
      c: 'left rose',
      x: 0,
      y,
      w: W,
      h: Hb,
      html: tileHTML(
        {
          v: left,
          name: k >= ymd(addD(period(off).b, -1)) ? 'jamais dépensés' : 'encore là',
          w: W,
          h: Hb,
        },
        60,
      ),
    });
    return out;
  }
  const B = [];
  s.upL.forEach((o, j) =>
    B.push({
      k: 'u:' + o.s.k + j,
      v: o.s.amt,
      name: `${o.s.name}, ${dNear(ymd(o.d))}`,
      c: 'futp',
      page: 'plan',
      say: `${o.s.name}, ${fm(o.s.amt)} à payer le ${dShort(ymd(o.d))}`,
    }),
  );
  P.env.concat(P.fix).forEach(r => {
    if (r.left > 0)
      B.push({
        k: 'l:' + r.g,
        v: r.left,
        name: grpN(r.g),
        icon: grpI(r.g, 22),
        c: 'left',
        env: r.g,
        page: pageOf('part', r.g),
        say: `Encore ${fm(r.left)} pour ${GROUPS[r.g][0]}`,
      });
  });
  if (P.left > 0)
    B.push({
      k: 'libre',
      v: P.left,
      keep: true,
      name: B.some(x => x.env) ? 'libre, à toi' : 'encore à toi',
      c: 'left rose',
      env: 'free',
      page: 'plan',
      say: `${fm(P.left)} libres`,
    });
  layout(
    B,
    W,
    Hb,
    (l, v) => ({
      k: 'l:+',
      v,
      name: 'Petites parts',
      c: l.every(x => x.c === 'futp') ? 'futp' : 'left',
      page: 'plan',
      say: `Petites parts, ${fm(v)}`,
    }),
    y,
  ).forEach(p => out.push({ ...p, html: tileHTML(p, 60) }));
  return out;
}
// Dans la plus grande part, ses catégories, à l'échelle
function innerCats(s, k, p) {
  const g = p.k.slice(2),
    by = {};
  s.cur.forEach(t => {
    if (t.amt >= 0 || t.d.slice(0, 10) > k) return;
    parts(t).forEach(x => {
      if (grp(x.c) === g) by[x.c] = (by[x.c] || 0) - x.v;
    });
  });
  const L = Object.entries(by)
    .filter(x => x[1] > 0)
    .map(([c, v]) => ({ k: c, v, name: CAT[c].n.split(',')[0] }));
  if (L.length < 2) return '';
  const top = fitN(len0(p.real), p.w, p.h, TOPN) + 34,
    w = p.w - 16,
    h = p.h - top - 8;
  if (h < 60) return '';
  return `<span class="inn" style="top:${top}px">${layout(
    L,
    w,
    h,
    (l, v) => ({ k: '+', v, name: 'Autres' }),
    0,
    66,
    44,
  )
    .map(
      q =>
        `<span style="left:${q.x.toFixed(0)}px;top:${q.y.toFixed(0)}px;width:${q.w.toFixed(0)}px;height:${q.h.toFixed(0)}px"><em>${esc(q.name)}</em><b class="num">${esc(f0(q.real))}</b></span>`,
    )
    .join('')}</span>`;
}
function surfNext(i, W, H) {
  const k = mT.K[i],
    f = mT.f,
    E1 = f.ev.filter(e => e.k <= k),
    out = [],
    ch = {},
    inn = {};
  E1.forEach(e => {
    const o = e.v < 0 ? ch : inn,
      x = (o[e.name] = o[e.name] || { k: 'e:' + e.name, v: 0, name: e.name, d: e.k, n: 0 });
    x.v += Math.abs(e.v);
    x.n++;
  });
  const life = Math.max(0, Math.round(f.day * (i - mT.at))),
    left = f.known ? Math.max(0, mT.V[i]) : 0,
    T = [];
  if (life)
    T.push({
      k: 'life',
      v: life,
      name: 'vie courante',
      sub: `${f0(f.day)} par jour, comme d'habitude`,
      c: 'ghostf gui',
      page: 'plan',
      keep: true,
    });
  Object.values(ch).forEach(x =>
    T.push({
      ...x,
      name: `${evN(x.name)}${x.n > 1 ? ` ×${x.n}` : ''}, ${dNear(x.d)}`,
      c: 'futp',
      page: 'calendrier',
    }),
  );
  const I = Object.values(inn),
    outV = T.reduce((x, p) => x + p.v, 0),
    PH = 28,
    Hi = I.length ? 58 : 0,
    HH = H - PH - (Hi ? Hi + 3 : 0),
    share = outV / (outV + left || 1),
    hi = !outV ? 0 : !f.known ? 1 : Math.max(0.3, Math.min(0.72, share)),
    Ht = Math.round(HH * hi),
    Hb = HH - Ht;
  layout(T, W, Ht - 3, (l, v) => ({
    k: 'e:+',
    v,
    name: `${l.length} prélèvements`,
    c: 'futp',
    page: 'calendrier',
  })).forEach(p => out.push({ ...p, html: tileHTML(p, 52) }));
  let y = Ht;
  if (Hi) {
    const tot = I.reduce((x, p) => x + p.v, 0);
    let x = 0;
    I.sort((a, b) => b.v - a.v)
      .slice(0, 3)
      .forEach((p, j, A) => {
        const w =
          j === A.length - 1
            ? W - x
            : Math.max(96, Math.min(W - x - 99 * (A.length - 1 - j), Math.round((W * p.v) / tot)));
        out.push({
          k: 'i:' + p.name,
          c: 'left',
          x,
          y,
          w: w - (j === A.length - 1 ? 0 : 3),
          h: Hi,
          html: `<span class="ptx"><b class="num" style="font-size:22px">+${bigN(p.v)}</b><span>${esc(evN(p.name))}, ${esc(dNear(p.d))}</span></span>`,
        });
        x += w;
      });
    y += Hi + 3;
  }
  out.push({ k: 'perf', c: 'perf', x: 0, y, w: W, h: PH - 3, html: '' });
  y += PH;
  if (f.known)
    out.push({
      k: 'libre',
      c: mT.V[i] < 0 ? 'over rose' : 'futp rose',
      x: 0,
      y,
      w: W,
      h: Hb,
      page: 'plan',
      html: tileHTML(
        {
          real: mT.V[i],
          v: 1,
          name: mT.V[i] < 0 ? 'à découvert' : "tout ce qu'il te restera",
          w: W,
          h: Hb,
        },
        60,
      ),
    });
  else
    out.push({
      k: 'libre',
      c: 'futp rose',
      x: 0,
      y,
      w: W,
      h: Math.max(64, Hb),
      act: 'bal',
      html: `<span class="ptx"><b class="num" style="font-size:24px">Ajouter mon solde</b><span>pour voir ce qu'il restera</span></span>`,
    });
  return out;
}
function extraPaint(today) {
  const L = [];
  if (today) {
    const n = TX.filter(t => toCheck(t) && !t.userCat).length,
      ow = owedList().filter(o => !o.done),
      g = S.goals.find(x => x.s < x.t),
      d = (S.defis || []).find(x => !x.end);
    if (n) L.push(`<a class="xp hi" href="#trier"><b class="num">${n}</b><span>à trier</span></a>`);
    if (d) {
      const st = defiState(d);
      L.push(
        `<button class="xp" data-defi="${esc(d.id)}"><b class="num">${st.k === 'raté' ? 'Perdu' : `${st.day}/${+d.n}`}</b><span>${esc(d.c ? 'sans ' + defiWho(d) : 'le défi')}</span></button>`,
      );
    }
    const qn = quizNews();
    if (qn)
      L.push(
        `<button class="xp" data-act="${qn.act}"><b class="num">${esc(qn.b)}</b><span>${esc(qn.x)}</span></button>`,
      );
    if (g)
      L.push(
        `<a class="xp ghostf" href="#plan"><b class="num">${pct(g.s, g.t)} %</b><span>${esc(g.n)}</span></a>`,
      );
    if (ow.length)
      L.push(
        `<button class="xp" data-act="owed"><b class="num pos">${esc(f0(ow.reduce((a, o) => a + o.left, 0)))}</b><span>on te doit</span></button>`,
      );
  }
  const h = L.slice(0, 3).join('');
  if ($('mX')._h !== h) $('mX').innerHTML = $('mX')._h = h;
  $('mX').hidden = !h;
}
$('v-mois').addEventListener('click', e => {
  const q = s => e.target.closest(s);
  let b;
  if ((b = q('[data-mgo]'))) {
    const d = +b.dataset.mgo,
      k = mAt(),
      p = period(offOf(k)),
      today = mToday();
    if (!d) return dayGo(today);
    let to;
    if (d < 0) to = ymd(addD(p.a, -1));
    else {
      const end = ymd(addD(p.b, -1));
      to = k >= end ? ymd(addD(period(offOf(ymd(p.b))).b, -1)) : end;
      if (k < today && to > today) to = today;
    }
    dayGo(to > mT.K.at(-1) ? mT.K.at(-1) : to < mT.K[0] ? mT.K[0] : to);
  } else if (q('[data-mtoday]')) dayGo(mToday());
  else if (q('[data-pocket]')) pocketSheet();
  else if ((b = q('[data-relv]'))) {
    const p = period(+b.dataset.relv);
    showList({ period: 'custom', from: p.as, to: ymd(addD(p.b, -1)), type: 'out' });
  } else if ((b = q('[data-defi]'))) goTo('toi');
});
// « Ta poche » : tout ce que tu as, ce que tu attends, ce qui va partir
function pocketSheet() {
  const s = stats(0),
    f = forecast(1),
    W = wallet(),
    c = cardRoll(),
    ow = owedList().filter(o => !o.done),
    ns = noSpend(),
    row = (a, name, sub, v, cls = '') =>
      `<button class="pkr" ${a}><span class="sp"><b>${esc(name)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span><b class="num ${cls}">${v}</b>${svgI('i-r', 18)}</button>`;
  openSheet(
    `${HEAD('Ta poche')}<div class="pk">${row('data-act="bal"', 'Compte', f.known && !demo ? `au ${dShort(balNow().at)}, puis tes opérations` : '', f.known ? esc(fm(f.now)) : 'Ajouter')}
    ${row('data-act="cash"', 'Espèces', W.last ? `dernier retrait le ${dShort(W.last)}` : '', esc(W.on ? f0(W.bal) : 'Ajouter'))}
    ${jobsOf()[0] && payNext(jobsOf()[0]) ? (p => row('data-page="boulot" data-close', 'Prochaine paie', `le ${dSay(p.at)}, ${hDur(p.min)}`, esc(f0(p.v)), 'pos'))(payNext(jobsOf()[0])) : ''}
    ${ow.length ? row('data-act="owed"', 'On te doit', [...new Set(ow.map(o => o.who))].slice(0, 3).join(', '), esc(f0(ow.reduce((a, o) => a + o.left, 0))), 'pos') : ''}
    ${c.cap || c.n ? row('data-act="cap"', 'Plafond carte', c.cap ? `${f0(c.used)} sur ${f0(c.cap)}, 30 jours` : `${f0(c.used)} payés sur 30 jours`, c.cap ? esc(f0(c.left)) : 'Définir', c.cap && c.left < 0 ? 'neg' : '') : ''}
    ${row('data-kp="inc"', 'Entrées', `prévu ${f0(s.revPlan || s.rev)}`, esc(f0(s.inc)), 'pos')}
    ${row(
      'data-kp="up"',
      'À venir',
      s.upL.length
        ? s.upL
            .map(o => o.s.name)
            .slice(0, 3)
            .join(', ')
        : 'rien de prévu',
      esc(f0(s.up)),
    )}
    ${s.proj != null ? row('data-kp="proj"', 'Dépensé en fin de période', `à ce rythme, sur ${f0(s.dispo)}`, esc(f0(s.proj)), s.proj > s.dispo ? 'neg' : '') : ''}
    ${ns ? `<div class="pkr"><span class="sp"><b>Sans dépense</b><small>${ns.month} ce mois, record ${ns.best}</small></span><b class="num">${ns.streak} j</b></div>` : ''}
    </div><button class="soft" id="pkH" style="width:100%;margin-top:14px">Comment c'est calculé</button>`,
    'Ta poche',
  );
  sh.querySelectorAll('[data-kp]').forEach(
    b =>
      (b.onclick = () => {
        homeOff = 0;
        kpiExplain(b.dataset.kp);
      }),
  );
  $('pkH').onclick = () => budHow(0);
}

// Glisser une part verte sur une autre déplace 10 € de budget. Sans glisser : l'écran de la part.
const freeEnv = 'free';
function budShift(from, to, v) {
  const at = mtEnv(),
    snap = JSON.stringify([S.bud, S.budLock || null]),
    sp = stats(0).sp.m;
  if (from !== freeEnv) at[from] = Math.max(0, envOf(from) - v);
  if (to !== freeEnv) at[to] = (envOf(to) || Math.round((sp[to] || 0) / 100) * 100) + v;
  _ba = null;
  save();
  render();
  buzz([6, 30, 10]);
  toast(`${f0(v)} ${to === freeEnv ? 'rendus au libre' : 'pour ' + grpN(to).toLowerCase()}`, {
    label: 'Annuler',
    fn: () => {
      const [b, l] = JSON.parse(snap);
      S.bud = b;
      if (l) S.budLock = l;
      else delete S.budLock;
      _ba = null;
      save();
      render();
    },
  });
}
{
  let d = null;
  const over = e =>
    document
      .elementsFromPoint(e.clientX, e.clientY)
      .map(x => x.closest?.('#mS [data-env]'))
      .find(Boolean);
  $('v-mois').addEventListener('pointerdown', e => {
    const p = e.target.closest('.pc.left[data-env]');
    d =
      p && mAt() === mToday() && !demo
        ? { x: e.clientX, y: e.clientY, from: p.dataset.env, id: e.pointerId }
        : null;
  });
  addEventListener('pointermove', e => {
    if (!d || e.pointerId !== d.id) return;
    if (!d.g) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 10) return;
      d.g = document.createElement('div');
      d.g.className = 'coin num';
      d.g.textContent = '10 €';
      document.body.append(d.g);
      buzz(8);
    }
    d.g.style.transform = `translate(${e.clientX}px,${e.clientY}px) translate(-50%,-130%) rotate(-5deg)`;
    const o = over(e);
    if (o !== d.o) {
      d.o?.classList.remove('dropon');
      d.o = o;
      if (o && o.dataset.env !== d.from) {
        o.classList.add('dropon');
        buzz(4);
      }
    }
  });
  const end = e => {
    if (!d || e.pointerId !== d.id) return;
    const x = d;
    d = null;
    if (!x.g) return;
    x.g.remove();
    x.o?.classList.remove('dropon');
    // Le clic qui suit un glisser n'ouvre pas la part
    const stop = c => {
      c.stopPropagation();
      c.preventDefault();
    };
    addEventListener('click', stop, { capture: true, once: true });
    setTimeout(() => removeEventListener('click', stop, true), 60);
    const to = e.type === 'pointerup' && x.o?.dataset.env;
    if (to && to !== x.from && to !== 'a_classer') budShift(x.from, to, 1000);
  };
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
}
