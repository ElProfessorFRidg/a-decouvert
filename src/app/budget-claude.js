// Un budget complet proposé par Claude. L'app compte, Claude répartit, et rien ne change avant
// « Appliquer ». Sans réponse de Claude, la même feuille montre la répartition de l'app.
const BC_KEYS = ['autoBud', 'budLock', 'budget', 'bud', 'epargne'];
let bcD = null,
  bcRun = 0;
const bcEuro = v => Math.ceil(v / 100) * 100,
  bcShow = v => String(Math.round(v) / 100).replace('.', ',');
function bcData(inc, save, keep) {
  const s = stats(0),
    m = monthlyAvg().m,
    fix = Object.entries(mtFixed(s)).map(([g, v]) => ({ g, v })),
    isFix = new Set(fix.map(x => x.g)),
    rows = expG()
      .filter(g => !isFix.has(g) && ((m[g] || 0) >= 500 || s.sp.m[g] > 0))
      .map(g => ({
        g,
        avg: m[g] || 0,
        spent: Math.max(0, s.sp.m[g] || 0),
        keep: keep.includes(g),
      }))
      .sort((a, b) => Math.max(b.avg, b.spent) - Math.max(a.avg, a.spent))
      .slice(0, 10);
  return { inc, save, fix, rows, dl: s.dl, left: inc - save - fix.reduce((x, r) => x + r.v, 0) };
}
/** Fait tenir les montants voulus : jamais sous ce qui est déjà dépensé, le protégé servi d'abord. */
function bcFit(D, want, left = D.left) {
  const out = {};
  let room = left;
  D.rows.forEach(r => (room -= out[r.g] = bcEuro(r.spent)));
  for (const kept of [true, false]) {
    const L = D.rows
        .filter(r => r.keep === kept)
        .map(r => [r.g, Math.max(0, (want[r.g] || 0) - out[r.g])]),
      sum = L.reduce((x, r) => x + r[1], 0),
      k = sum > 0 ? Math.min(1, Math.max(0, room) / sum) : 0;
    L.forEach(([g, v]) => {
      const more = Math.floor((v * k) / 100) * 100;
      out[g] += more;
      room -= more;
    });
  }
  return out;
}
const bcLocal = D =>
  bcFit(D, Object.fromEntries(D.rows.map(r => [r.g, bcEuro(r.avg)])), Math.floor(D.left * 0.95));
function bcRead(r, D) {
  const want = {},
    why = {},
    known = [
      D.inc,
      D.save,
      D.left,
      ...D.fix.map(x => x.v),
      ...D.rows.flatMap(x => [x.avg, x.spent]),
    ].map(f0),
    clean = (t, more = []) =>
      qFalse({ titre: '', texte: String(t || '') }, [...known, ...more]) ? '' : String(t || '');
  for (const p of Array.isArray(r?.parts) ? r.parts : []) {
    const row = D.rows[p.i];
    if (!row || !(p.montant >= 0)) continue;
    want[row.g] = Math.round(p.montant) * 100;
    why[row.g] = p.pourquoi;
  }
  if (!Object.keys(want).length) throw new Error('réponse vide');
  // Une famille oubliée par Claude garde son habitude
  D.rows.forEach(x => (want[x.g] ??= bcEuro(x.avg)));
  const env = bcFit(D, want);
  for (const g in why) why[g] = clean(why[g], [f0(env[g])]);
  return { env, why, text: clean(r.texte, Object.values(env).map(f0)), ai: true };
}
function bcOpen() {
  const s = stats(0),
    D = bcData(s.rev, saveAmt(s.rev), []);
  openSheet(
    `${HEAD('Ton budget avec Claude')}<div class="g2"><div><label class="f" for="bcI">Ce que tu touches ce mois-ci (€)</label><input id="bcI" inputmode="decimal" placeholder="${esc(bcShow(s.rev))}"></div><div><label class="f" for="bcS">À mettre de côté (€)</label><input id="bcS" inputmode="decimal" placeholder="${esc(bcShow(D.save))}"></div></div>
    ${D.rows.length ? `<div class="pg">À ne pas couper</div><div class="chs2">${D.rows.map(r => `<button data-bck="${r.g}" aria-pressed="false">${esc(grpN(r.g))}</button>`).join('')}</div>` : ''}
    <div class="sfoot"><button class="pri" id="bcGo">Proposer</button></div>`,
    'Ton budget avec Claude',
  );
  sh.querySelectorAll('[data-bck]').forEach(
    b =>
      (b.onclick = () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true')),
  );
  $('bcGo').onclick = () => {
    const val = (id, d) => ($(id).value.trim() ? cents($(id).value) : d),
      inc = val('bcI', s.rev),
      save = val('bcS', D.save);
    if (
      wrong(
        ['bcI', !(inc > 0), NOAMT],
        ['bcS', !(save >= 0) || save >= inc, 'Garde moins que ce que tu touches'],
      )
    )
      return;
    bcD = bcData(
      inc,
      save,
      [...sh.querySelectorAll('[data-bck][aria-pressed=true]')].map(b => b.dataset.bck),
    );
    bcAsk();
  };
}
async function bcAsk() {
  const D = bcD,
    run = ++bcRun,
    eur = v => Math.round(v / 100);
  openSheet(
    `${HEAD('Ton budget avec Claude')}<div class="aibox busy" id="bcW" aria-live="polite"><div class="row" style="flex-wrap:nowrap"><span class="aiic spin">${svgI('i-spark', 20)}</span><b class="sp">Claude répartit ton argent</b></div></div>`,
    'Ton budget avec Claude',
  );
  let R;
  try {
    if (!D.rows.length || D.left <= 0) R = { env: bcLocal(D), why: {}, text: '', ai: true };
    else
      R = bcRead(
        await ask('', { cache: false }, 'demande', () => [
          'budget',
          {
            ton: S.ton === 'cash' ? 'cash' : 'neutre',
            revenus: eur(D.inc),
            de_cote: eur(D.save),
            a_repartir: eur(D.left),
            jours: D.dl,
            charges: D.fix.map(x => ({ famille: GROUPS[x.g][0].slice(0, 40), montant: eur(x.v) })),
            familles: D.rows.map(r => ({
              famille: GROUPS[r.g][0].slice(0, 40),
              moyenne: eur(r.avg),
              deja: Math.ceil(r.spent / 100),
              garder: r.keep,
            })),
          },
        ]),
        D,
      );
  } catch (e) {
    R = { env: bcLocal(D), why: {}, text: '', ai: false };
  }
  if (run !== bcRun) return;
  if ($('bcW')) bcPlan(D, R);
  else toast('Ton budget est prêt', { label: 'Voir', fn: () => bcPlan(D, R) });
}
function bcPlan(D, R) {
  const env = { ...R.env },
    fix = D.fix.reduce((x, r) => x + r.v, 0),
    free = () => D.left - Object.values(env).reduce((x, v) => x + v, 0);
  openSheet(
    `${HEAD('Ton budget')}${R.ai ? (R.text ? `<p>${esc(R.text)}</p>` : '') : `<div class="row" style="flex-wrap:nowrap"><p class="sp mut" style="margin:0">Claude n'a pas répondu. Voici le calcul de l'app.</p><button class="soft" id="bcR">Réessayer</button></div>`}
    <div class="bcl"><div class="bcr"><span class="sp"><b>Charges</b></span><b class="tn">${esc(f0(fix))}</b></div>${D.save ? `<div class="bcr"><span class="sp"><b>De côté</b></span><b class="tn">${esc(f0(D.save))}</b></div>` : ''}
    ${D.rows.map(r => `<div class="bcr">${icon(r.g, 's')}<label class="sp" for="bc-${r.g}"><b>${esc(GROUPS[r.g][0])}</b><small>${esc(R.why[r.g] || `${f0(r.avg)} d'habitude`)}</small></label><span class="bci"><input id="bc-${r.g}" data-bce="${r.g}" inputmode="decimal" value="${esc(bcShow(env[r.g]))}"><b>€</b></span></div>`).join('')}
    <div class="bcr"><span class="sp"><b id="bcL"></b></span><b class="tn" id="bcF" aria-live="polite"></b></div></div>
    <div class="sfoot"><button id="bcB">Changer</button><button class="pri" id="bcOk">Appliquer</button></div>`,
    'Ton budget',
  );
  const tot = () => {
    const f = free();
    $('bcL').textContent = f < 0 ? 'En trop' : 'Libre';
    $('bcF').textContent = f0(Math.abs(f));
    $('bcF').className = 'tn' + (f < 0 ? ' bad' : '');
  };
  tot();
  sh.querySelectorAll('[data-bce]').forEach(
    i =>
      (i.oninput = () => {
        const v = i.value.trim() ? cents(i.value) : 0;
        env[i.dataset.bce] = v >= 0 ? v : 0;
        tot();
      }),
  );
  if ($('bcR')) $('bcR').onclick = bcAsk;
  $('bcB').onclick = bcOpen;
  $('bcOk').onclick = () => bcApply(D, env);
}
function bcApply(D, env) {
  const snap = JSON.stringify(BC_KEYS.map(k => S[k] ?? null)),
    put = () => {
      _ba = null;
      save();
      render();
    };
  S.autoBud = { ...S.autoBud, on: false };
  S.budget = D.inc - D.save;
  S.epargne = D.save;
  S.bud = Object.fromEntries(
    [...D.fix.map(x => [x.g, x.v]), ...Object.entries(env)].filter(x => x[1] > 0),
  );
  closeSheet(true);
  put();
  buzz([6, 30, 10]);
  toast(`Budget : ${f0(S.budget)}`, {
    label: 'Annuler',
    fn: () => {
      JSON.parse(snap).forEach((v, i) => (v == null ? delete S[BC_KEYS[i]] : (S[BC_KEYS[i]] = v)));
      put();
    },
  });
}
