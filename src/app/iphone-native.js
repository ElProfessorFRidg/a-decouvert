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
const BAR_BILL = [
  { id: 'mois', title: 'Mois', symbol: 'banknote.fill', go: 'mois' },
  { id: 'operations', title: 'Relevé', symbol: 'list.bullet', go: 'operations', badge: true },
  { id: 'ecrire', title: 'Écrire', symbol: 'square.and.pencil', act: 'write' },
  { id: 'plan', title: 'Plan', symbol: 'chart.line.uptrend.xyaxis', go: 'plan' },
  { id: 'toi', title: 'Toi', symbol: 'person.fill', go: 'toi' },
];
const barNow = () => (bill() ? BAR_BILL : BAR);
const QUICK = [
  { open: 'act:add', title: 'Ajouter une dépense', symbol: 'plus' },
  { open: 'act:import', title: 'Importer un relevé', symbol: 'square.and.arrow.down' },
  { open: 'analyse', title: 'Analyse', symbol: 'chart.bar' },
];
const PHONE_ACTS = [
  'write',
  'menu',
  'add',
  'import',
  'cash',
  'quiz',
  'month',
  'period',
  'wrap',
  'live',
  'owed',
];

const barTint = ([light, dark]) =>
  S.theme === 'dark' ? dark : S.theme === 'light' ? light : `${light}|${dark}`;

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
  const items = barNow().map(({ id, title, symbol, act, badge: b }) => ({
    id,
    title,
    symbol,
    action: !!act,
    badge: b && barBadge ? (barBadge > 99 ? '99+' : String(barBadge)) : '',
  }));
  const bar = {
    items,
    selected: rootOf(view),
    hidden: barCovered(),
    color: barTint(bill() ? ['#c2470a', '#ff9552'] : ['#2f5bff', '#3b82f6']),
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
function phoneGo(target, tab) {
  // Une fiche ou un jeu resté ouvert cacherait l'écran demandé ; un import à valider, lui, attend
  if (IMP || committing) {
    toast("Termine d'abord ton import");
    return;
  }
  if (editing && dirty) {
    askDiscard(() => phoneGo(target, tab));
    return;
  }
  // Le Centre de contrôle dit « écrire » : la feuille dépend de l'habillage
  if (target === 'ecrire') target = bill() ? 'act:write' : 'act:add';
  sheetNext = null;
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
    target = homeOf(target);
    if (tab) tabFresh(target);
    if (tab && !bill()) return tabGo(target);
    if (target === view && target === 'mois' && mDay) return dayGo(mToday());
    if (target === view && target === 'accueil' && homeOff < 0) {
      homeOff = 0;
      dashIn = true;
      render();
    }
    if (target === view) scrollTo({ top: 0, behavior: RM() ? 'auto' : 'smooth' });
    else location.hash = '#' + target;
  }
}

// La veille à 18 h, sur six semaines : l'app peut rester fermée jusqu'au mois suivant.
function phoneReminders() {
  if (demo) return [];
  const today = E.pYMD(dkey(new Date()));
  const trials = subs()
    .filter(s => s.trial)
    .map(s => {
      const at = addD(s.next, -2);
      at.setHours(18, 0, 0, 0);
      return {
        id: `essai-${s.name}-${ymd(s.next)}`,
        title: `Ton essai ${s.name} se termine`,
        text: `${fm(s.amt)} partiront le ${dShort(ymd(s.next))} si tu ne résilies pas`,
        at: at.getTime(),
        open: 'abonnements',
      };
    });
  return stats(0)
    .sb.concat(foisRuns())
    .flatMap(s => occurrences(s, today, addD(today, 45)).map(d => ({ s, d })))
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
    .concat(trials)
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
    // D'abord ranger ce qui est arrivé : les compteurs envoyés ensuite en tiennent compte
    if (!(await liveSend())) ok = false;
    await nightSync();
    if (phoneCan('widgets')) {
      const book = phoneSet.widgets ? phoneWidgets() : null,
        text = JSON.stringify(book);
      if (text !== widgetsSent) {
        const { saved } = await nativeApp.tell('widgets', book);
        widgetsSent = saved ? text : '';
        ok = ok && saved;
      }
    }
    if (phoneCan('reminders')) {
      const items = [
          ...(phoneSet.reminders ? phoneReminders() : []),
          ...(phoneSet.imports ? importReminders() : []),
          ...(phoneSet.reminders && !demo ? [...payReminders(), ...betReminders()] : []),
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
      ? row(
          'exR',
          'Prélèvements et paie',
          'La veille à 18:00, ta paie le matin',
          phoneSet.reminders,
        ) +
        row(
          'exI',
          "Rappel d'import",
          'Chaque semaine, quand la banque est à jour',
          phoneSet.imports,
        )
      : '') +
    (liveCan()
      ? `<button class="row lvgo" data-act="live"><span class="sp">Paiements en direct<small class="sm mut">${phoneSet.live ? liveLast() : 'Apple Pay, Siri et soirée'}</small></span>${svgI('i-r', 18)}</button>`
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
    const b = barNow().find(x => x.id === id);
    if (!b) return;
    buzz(b.act ? 8 : 4);
    phoneGo(b.act ? 'act:' + b.act : b.go, !b.act);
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
  // Les phrases telles que l'iPhone les reçoit, pour ses tests
  window.nativeRoast = level => ({ ...payParts(level), shops: {} });
  window.nativeArrival = () => liveDrain();
  phoneData();
}
