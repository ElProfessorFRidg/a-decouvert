// Barre du bas, widgets, rappels et raccourcis de l'iPhone. Swift ne sait que les dessiner : les
// onglets, les textes et les widgets se décident ici, donc changent sans nouvel IPA. Un IPA plus
// ancien n'a pas `can` et garde la barre de la page.
const phoneCan = name => !!window.nativeApp?.can?.(name);
const PHONE_KEY = 'budget-perso-iphone';
let phoneOn = false,
  phoneSet = {};
try {
  phoneSet = JSON.parse(localStorage.getItem(PHONE_KEY)) || {};
} catch (e) {}

// `go` mène à un écran, `act` lance une action de la page. Cinq au plus, limite d'iOS.
const BAR = [
  { id: 'accueil', title: 'Accueil', symbol: 'house.fill', go: 'accueil' },
  { id: 'operations', title: 'Opérations', symbol: 'list.bullet', go: 'operations', badge: true },
  { id: 'ajouter', title: 'Ajouter', symbol: 'plus.circle.fill', act: 'menu' },
  { id: 'analyse', title: 'Analyse', symbol: 'chart.bar.fill', go: 'analyse' },
  { id: 'plus', title: 'Plus', symbol: 'ellipsis', go: 'plus' },
];
const QUICK = [
  { open: 'act:add', title: 'Ajouter une dépense', symbol: 'plus' },
  { open: 'act:import', title: 'Importer un relevé', symbol: 'square.and.arrow.down' },
  { open: 'analyse', title: 'Analyse', symbol: 'chart.bar' },
];
const PHONE_ACTS = ['menu', 'add', 'import', 'cash', 'quiz', 'month', 'period', 'wrap'];

let barBadge = 0,
  barSent = '';
// La barre de la page reste en place, invisible : ce qui la couvre doit aussi cacher la vraie.
function barCovered() {
  const n = document.querySelector('.bnav'),
    r = n.getBoundingClientRect(),
    top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return !top || !n.contains(top);
}
function barSend(badge) {
  if (badge !== undefined) barBadge = badge;
  if (!phoneOn || !phoneCan('bar')) return;
  const items = BAR.map(({ id, title, symbol, act, badge: b }) => ({
    id,
    title,
    symbol,
    action: !!act,
    badge: b && barBadge ? (barBadge > 99 ? '99+' : String(barBadge)) : '',
  }));
  const bar = {
    items,
    selected: BAR.some(b => b.go === view) ? view : 'plus',
    hidden: barCovered(),
    color: S.theme === 'dark' ? '#3b82f6' : S.theme === 'light' ? '#2f5bff' : '#2f5bff|#3b82f6',
    dark: S.theme === 'dark' ? true : S.theme === 'light' ? false : undefined,
  };
  const text = JSON.stringify(bar);
  if (text === barSent) return;
  barSent = text;
  nativeApp.tell('bar', bar).catch(() => {
    barSent = '';
    document.documentElement.classList.remove('nbar');
    document.querySelector('.bnav').removeAttribute('aria-hidden');
  });
}

// Un widget, un rappel ou un raccourci touché, et les onglets.
function phoneGo(target) {
  // Une fiche ou un jeu resté ouvert cacherait l'écran demandé ; un import à valider, lui, attend
  if (IMP || committing) {
    toast("Termine d'abord ton import");
    return;
  }
  if ($('wrap') && !$('wrap').hidden) wrapClose();
  if ($('qz') && !$('qz').hidden) quizClose();
  if ($('msp')) selClose();
  if (!ov.hidden) closeSheet(true);
  if (target.startsWith('act:')) {
    const k = target.slice(4);
    if (!PHONE_ACTS.includes(k)) return;
    const b = document.createElement('button');
    b.dataset.act = k;
    b.hidden = true;
    document.body.append(b);
    b.click();
    b.remove();
  } else if (Object.hasOwn(VIEWS, target)) {
    if (target === view) scrollTo({ top: 0, behavior: RM() ? 'auto' : 'smooth' });
    else location.hash = '#' + target;
  }
}

const w$ = (type, props, ...items) => ({ type, ...props, items: items.filter(Boolean) });
const wText = (text, size, props) => ({ type: 'text', text, size, ...props });
const W_BLUE = ['#1d3fc4', '#0b1c5e'],
  W_SOFT = '#ffffffb3';
const wRow = (left, right, color) =>
  w$(
    'row',
    { gap: 8 },
    { type: 'circle', color, width: 8, height: 8 },
    wText(left, 13, { weight: 'medium' }),
    { type: 'space' },
    wText(right, 13, { weight: 'semibold', secret: true }),
  );
const wHead = (title, right) =>
  w$(
    'row',
    {},
    wText(title, 13, { weight: 'semibold', color: 'secondary' }),
    { type: 'space' },
    right && wText(right, 15, { weight: 'bold', secret: true }),
  );
const wCard = (open, ...items) =>
  w$('column', { open, gap: 8, pad: [16], grow: true, tall: true }, ...items);

function wLeft(s, i, ups) {
  const days = s.dl - i,
    over = s.rav < 0,
    part = s.sp.tot / Math.max(1, s.dispo),
    each =
      over || s.roll
        ? `${f0(s.sp.tot)} dépensés`
        : `${f0(Math.round(s.rav / Math.max(1, days)))} par jour`,
    left = days > 1 ? `encore ${days} jours` : 'dernier jour',
    title = over ? 'Au-dessus du budget' : 'Il te reste',
    value = f0(Math.abs(s.rav));
  const face = size => [
    wText(title, 13, { weight: 'semibold', color: W_SOFT }),
    wText(value, size, { weight: 'heavy', color: 'white', secret: true }),
    { type: 'bar', value: part, size: 6, color: over ? '#ff8a80' : 'white', secret: true },
    wText(each, 13, { weight: 'semibold', color: 'white', secret: true }),
  ];
  const box = { open: 'accueil', fill: W_BLUE, pad: [16], grow: true, tall: true, gap: 6 };
  const next = ups
    .slice(0, 3)
    .map(o =>
      w$(
        'row',
        {},
        wText(o.s.name, 12, { color: 'white' }),
        { type: 'space' },
        wText(f0(o.s.amt), 12, { weight: 'semibold', color: 'white', secret: true }),
      ),
    );
  return {
    small: w$('column', box, ...face(34), !s.roll && wText(left, 12, { color: W_SOFT })),
    medium: w$(
      'row',
      { ...box, gap: 18 },
      w$('column', { grow: true, gap: 6 }, ...face(34)),
      w$(
        'column',
        { grow: true, gap: 7 },
        wText(next.length ? 'À venir' : left, 13, { weight: 'semibold', color: W_SOFT }),
        ...next,
      ),
    ),
    circular: w$(
      'ring',
      { open: 'accueil', value: over ? 1 : 1 - part, size: 5, secret: true },
      wText(value, 13, { weight: 'bold', secret: true }),
    ),
    rectangular: w$(
      'column',
      { open: 'accueil', gap: 2, grow: true },
      wText(title, 13, { weight: 'semibold' }),
      wText(value, 20, { weight: 'bold', secret: true }),
      wText(each, 12, { secret: true }),
    ),
    inline: wText(`${title} ${value}`, 13, { secret: true }),
  };
}
function wSpent(now) {
  const page = (n, id, other, label) => {
    const days = [...Array(n)].map((_, i) => {
        const d = addD(now, i - n + 1);
        return Math.max(0, spendBy(inR(dkey(d), dkey(addD(d, 1)))).tot);
      }),
      sum = days.reduce((a, b) => a + b, 0);
    return w$(
      'column',
      { when: id, flip: other, gap: 8, pad: [16], grow: true, tall: true },
      wText(label, 13, { weight: 'semibold', color: 'secondary' }),
      wText(f0(sum), 28, { weight: 'heavy', secret: true }),
      wText("jusqu'au " + dShort(dkey(now)), 11, { color: 'secondary' }),
      {
        type: 'chart',
        values: days,
        gap: n > 7 ? 2 : 6,
        color: '#2f5bff|#5b93ff',
        tall: true,
        secret: true,
      },
    );
  };
  const both = w$(
    'layers',
    { open: 'analyse' },
    page(7, '0', '1', 'Dépensé en 7 jours'),
    page(30, '1', '0', 'Dépensé en 30 jours'),
  );
  return { small: both, medium: both, large: both };
}
function wNext(ups, now) {
  const list = n =>
    ups.length
      ? ups.slice(0, n).map(o => {
          const d = Math.round((E.pYMD(ymd(o.d)) - E.pYMD(dkey(now))) / DAY);
          return w$(
            'row',
            { gap: 8 },
            w$(
              'column',
              { gap: 1 },
              wText(o.s.name, 13, { weight: 'semibold' }),
              wText(d < 1 ? "aujourd'hui" : d === 1 ? 'demain' : dShort(ymd(o.d)), 11, {
                color: 'secondary',
              }),
            ),
            { type: 'space' },
            wText(fm(o.s.amt), 13, { weight: 'semibold', secret: true }),
          );
        })
      : [wText('Rien de prévu', 13, { color: 'secondary' })];
  const sum = f0(ups.reduce((a, o) => a + o.s.amt, 0));
  const card = (n, total) =>
    wCard('abonnements', wHead('À venir', total && ups.length ? sum : ''), ...list(n), {
      type: 'space',
    });
  return {
    small: card(2),
    medium: card(3, true),
    large: card(8, true),
    rectangular: w$('column', { open: 'abonnements', gap: 2, grow: true }, ...list(1)),
  };
}
function wCats(s) {
  const list = Object.entries(s.sp.m)
      .filter(c => c[1] > 0)
      .sort((a, b) => b[1] - a[1]),
    rows = n =>
      list.length
        ? list
            .slice(0, n)
            .map(([g, v]) => wRow(GROUPS[g]?.[0] || g, f0(v), GROUPS[g]?.[1] || '#888888'))
        : [wText('Aucune dépense', 13, { color: 'secondary' })];
  const card = (n, total) =>
    wCard('analyse', wHead('Où ça part', total ? f0(s.sp.tot) : ''), ...rows(n), {
      type: 'space',
    });
  return { small: card(4), medium: card(4, true), large: card(10, true) };
}
// Dessinés d'avance pour chaque jour qui vient : un widget ne calcule rien, et l'app peut rester
// fermée jusqu'à la fin de la période.
function phoneWidgets() {
  if (demo || !TX.some(t => !t.demo)) return null;
  const s = stats(0),
    today = E.pYMD(dkey(new Date())),
    days = s.roll ? 1 : Math.min(31, Math.max(1, s.dl));
  const upAt = now => s.upL.filter(o => o.d >= now).sort((a, b) => a.d - b.d);
  const daily = (n, draw) =>
    [...Array(n)].map((_, i) => {
      const now = addD(today, i);
      return { at: now.getTime(), views: draw(now, i) };
    });
  const fresh = wCard(
      'act:import',
      wText('Nouveau mois', 17, { weight: 'bold' }),
      wText('Importe ton relevé', 13, { lines: 2, color: 'secondary' }),
    ),
    end = s.roll
      ? []
      : [{ at: s.b.getTime(), views: { small: fresh, inline: wText('Nouveau mois', 13) } }];
  const left = daily(days, (now, i) => wLeft(s, i, upAt(now)));
  return {
    widgets: [
      { id: 'reste', name: 'Il te reste', entries: [...left, ...end] },
      { id: 'depense', name: 'Dépensé', entries: daily(1, wSpent) },
      {
        id: 'avenir',
        name: 'Prélèvements à venir',
        entries: daily(days, now => wNext(upAt(now), now)),
      },
      { id: 'categories', name: 'Où ça part', entries: [...daily(1, () => wCats(s)), ...end] },
    ],
  };
}

// La veille à 18 h, sur six semaines : l'app peut rester fermée jusqu'au mois suivant.
function phoneReminders() {
  if (demo) return [];
  const today = E.pYMD(dkey(new Date()));
  return stats(0)
    .sb.flatMap(s => occurrences(s, today, addD(today, 45)).map(d => ({ s, d })))
    .map(o => {
      const at = addD(E.pYMD(ymd(o.d)), -1);
      at.setHours(18, 0, 0, 0);
      return {
        id: `prel-${o.s.name}-${ymd(o.d)}`,
        title: `${o.s.name} demain`,
        text: `${fm(o.s.amt)} vont partir`,
        at: at.getTime(),
        open: 'abonnements',
      };
    })
    .filter(r => r.at > Date.now());
}

// Un jour où la banque est à jour, à 18 h : juste après un week-end si le dernier import en manquait
// la fin, puis chaque semaine tant que rien n'est importé.
function importReminders() {
  const last = demo ? null : S.imports.filter(m => m.status !== 'annulé').slice(-1)[0];
  if (!last) return [];
  const day = E.pYMD(dkey(new Date(last.at))),
    late = bankLate(day),
    first = late ? late.ready : addD(day, 7);
  return [...Array(6)]
    .map((_, i) => {
      let d = addD(first, i * 7);
      while (bankLate(d)) d = addD(d, 1);
      const days = Math.round((d - day) / DAY);
      d.setHours(18, 0, 0, 0);
      return {
        id: 'import-' + dkey(d),
        title: 'Importe ton relevé',
        text:
          late && !i
            ? 'Les opérations qui manquaient devraient être arrivées'
            : `Le dernier a ${days} jours`,
        at: d.getTime(),
        open: 'act:import',
      };
    })
    .filter(r => r.at > Date.now());
}

let phoneT = null,
  widgetsSent = '',
  remindSent = '';
// `render` passe ici à chaque changement de données.
function phoneData() {
  if (!phoneOn) return;
  clearTimeout(phoneT);
  phoneT = setTimeout(phoneSend, 800);
}
async function phoneSend(ask) {
  clearTimeout(phoneT);
  // Verrouillée, l'app n'a plus ses données : ce serait effacer ce que l'utilisateur a demandé.
  if (lockPending || $('lock')) return true;
  let ok = true;
  try {
    if (phoneCan('widgets')) {
      const book = phoneSet.widgets ? phoneWidgets() : null,
        text = JSON.stringify(book);
      if (text !== widgetsSent) {
        ok = (await nativeApp.tell('widgets', book)).saved;
        widgetsSent = ok ? text : '';
      }
    }
    if (phoneCan('reminders')) {
      const items = [
          ...(phoneSet.reminders ? phoneReminders() : []),
          ...(phoneSet.imports ? importReminders() : []),
        ].sort((a, b) => a.at - b.at),
        text = JSON.stringify(items);
      if (ask || text !== remindSent) {
        const { allowed } = await nativeApp.tell('reminders', { ask: !!ask, items });
        remindSent = text;
        if ((phoneSet.reminders || phoneSet.imports) && !allowed) ok = false;
      }
    }
  } catch (e) {
    console.error(e);
    ok = false;
  }
  return ok;
}

function extrasCard() {
  const row = (id, title, text, on) =>
    `<label class="row" style="flex-wrap:nowrap;align-items:center;margin-top:12px;cursor:pointer"><span class="sp">${title}<small class="sm mut" style="display:block">${text}</small></span><span class="sw"><input type="checkbox" id="${id}" ${on ? 'checked' : ''} aria-label="${title}"><i></i></span></label>`;
  const rows =
    (phoneCan('widgets')
      ? row('exW', 'Widgets', 'Leurs montants se lisent sans ton code', phoneSet.widgets)
      : '') +
    (phoneCan('reminders')
      ? row('exR', 'Rappel des prélèvements', 'La veille à 18 h', phoneSet.reminders) +
        row(
          'exI',
          "Rappel d'import",
          'Chaque semaine, quand la banque est à jour',
          phoneSet.imports,
        )
      : '') +
    (window.nativeApp ? row('exV', 'Vibrations', 'Au toucher', !phoneSet.still) : '');
  return rows && `<div class="card" style="margin-top:12px" id="extC"><h2>iPhone</h2>${rows}</div>`;
}
const NO_REMIND = "Autorise les notifications dans les réglages de l'iPhone";
const phoneKeep = () => localStorage.setItem(PHONE_KEY, JSON.stringify(phoneSet));
/** Faux, et réglage inchangé, si iOS refuse. */
async function phoneSwitch(key, want) {
  phoneSet[key] = want;
  const ok = (await phoneSend(key !== 'widgets' && want)) || !want;
  if (!ok) phoneSet[key] = false;
  phoneKeep();
  return ok;
}
function extrasWire() {
  const on = (id, key, refused) =>
    $(id)?.addEventListener('change', async e => {
      const box = e.currentTarget;
      if (await phoneSwitch(key, box.checked)) return;
      box.checked = false;
      toast(refused);
    });
  on('exW', 'widgets', 'Ton certificat ne permet pas les widgets');
  on('exR', 'reminders', NO_REMIND);
  on('exI', 'imports', NO_REMIND);
  $('exV')?.addEventListener('change', e => {
    phoneSet.still = !e.currentTarget.checked;
    phoneKeep();
    buzz(14);
  });
}

function nativeStart() {
  phoneOn = true;
  window.nativeOpen = phoneGo;
  window.nativeTap = id => {
    const b = BAR.find(x => x.id === id);
    if (!b) return;
    buzz(b.act ? 8 : 4);
    phoneGo(b.act ? 'act:' + b.act : b.go);
  };
  if (phoneCan('bar')) {
    document.documentElement.classList.add('nbar');
    document.querySelector('.bnav').setAttribute('aria-hidden', 'true');
    const watch = new MutationObserver(() => requestAnimationFrame(() => barSend()));
    watch.observe(document.body, { childList: true });
    const seen = new WeakSet(),
      follow = () => {
        for (const el of document.body.children)
          if (!seen.has(el) && el.tagName !== 'SCRIPT') {
            seen.add(el);
            watch.observe(el, { attributes: true, attributeFilter: ['hidden', 'class', 'style'] });
          }
      };
    follow();
    new MutationObserver(follow).observe(document.body, { childList: true });
    document.addEventListener('transitionend', () => barSend());
    document.addEventListener('animationend', () => barSend());
    barSend();
  }
  if (phoneCan('shortcuts')) nativeApp.tell('shortcuts', QUICK).catch(() => {});
  phoneData();
}
