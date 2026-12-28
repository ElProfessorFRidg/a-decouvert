# Budget du mois : revenu source par source, moyenne des mois d'avant, enveloppes, détail affiché. Données synthétiques.
import datetime as dt
import json
import re
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:900], flush=True)
    if not c:
        fails.append(n)


open('.tmp/budget.html', 'w').write(
    classique()
    .replace(
        'selWatch();\nboot();',
        'selWatch();window.__T={stats,monthlyAvg,budAuto,budPlan,G:()=>expG(),cats:()=>CATS.map(c=>[c[0],c[1]]),budHow,envHow,closeSheet,S:()=>S,start(L,s){demo=false;onbShown=true;adopt({TX:L,S:{...S,...s}});render()}};boot();',
        1,
    )
)
N = [0]


def op(d, lbl, eur, cat):
    N[0] += 1
    return {'id': f'o{N[0]}', 'src': 'import', 'lbl': lbl, 'amt': round(eur * 100), 'bd': d, 'd': d + 'T12:00', 'cat': cat, 'csrc': 'toi', 'userCat': True, 'conf': 1}


SAL = [op(f'2026-{m}-05', 'VIR LES TILLEULS SALAIRE', 800, 'rev_job') for m in ('08', '09', '10')]
FRI = dt.date(2026, 8, 7)
POCHE = [op((FRI + dt.timedelta(days=7 * i)).isoformat(), 'VIR PARENTS ZORBA', 20, 'rev_poche') for i in range(10)]
GIFT = op('2026-10-03', 'VIR MAMIE KRELL', 50, 'rev_cadeau')
OUT = [
    op('2026-07-20', 'CB GRANDZ', -900, 'courses'),
    op('2026-08-10', 'CB GRANDZ', -100, 'courses'),
    op('2026-08-11', 'CB VLIMO', -60, 'resto'),
    op('2026-08-12', 'CB PLOUM', -20, 'vetements'),
    op('2026-08-13', 'CB PLOUM', -20, 'vetements'),
    op('2026-09-10', 'CB GRANDZ', -140, 'courses'),
    op('2026-09-11', 'CB VLIMO', -40, 'resto'),
    op('2026-09-12', 'CB PLOUM', -20, 'vetements'),
    op('2026-09-13', 'CB PLOUM', -20, 'vetements'),
    op('2026-09-14', 'CB BRIGUL', -700, 'vetements'),
    op('2026-10-10', 'CB GRANDZ', -30, 'courses'),
]
AUTO = {'on': True, 't': 'pct', 'v': 20, 'style': 'habits'}
BASE = {'rules': [], 'mem': {}, 'memN': {}, 'memP': {}, 'subs': {}, 'pmode': 'mois', 'startDay': 1, 'revSet': False, 'revOff': {}, 'budget': None, 'budLock': {}, 'goals': [], 'autoBud': AUTO}
ST = "o => { const s = __T.stats(o); return { rev: s.rev, dispo: s.dispo, rav: s.rav, up: s.up, spent: s.sp.tot, rows: s.plan.rows.map(r => [r.s.name, r.v, r.dup]), more: s.plan.more.length, kind: s.plan.kind } }"
TXT = "document.getElementById('how').textContent"
eur = lambda t: [round(float(re.sub(r'[\s\u202f\u00a0]', '', x).replace(',', '.')) * 100) for x in re.findall(r'(\d[\d\s\u202f\u00a0]*(?:,\d+)?)[\s\u202f\u00a0]€', t)]

with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    g = b.new_page(viewport={'width': 390, 'height': 844}, locale='fr-FR')
    g.on('pageerror', lambda e: fails.append(str(e)) or print('ERREUR', e))
    g.clock.set_fixed_time('2026-10-15T10:00:00')
    g.goto(TMP_URL + '/budget.html')
    g.wait_for_function("window.__T && !document.getElementById('boot')")
    start = lambda L, s={}: g.evaluate('([L, s]) => __T.start(L, s)', [L, {**BASE, **s}])

    start(SAL + POCHE + [GIFT] + OUT)
    s = g.evaluate(ST, 0)
    ok('salaire + argent de poche reçu et attendu + cadeau', s['rev'] == 95000 and s['more'] == 1, s)
    ok('20 % de côté', s['dispo'] == 76000, s)
    s = g.evaluate(ST, -1)
    ok('un mois passé compte ce qui y est tombé', s['rev'] == 88000, s)
    s = g.evaluate(ST, -3)
    ok('avant le premier salaire : rien', s['rev'] == 0, s)
    start(SAL[:2] + POCHE + [GIFT] + OUT)
    s = g.evaluate(ST, 0)
    ok('cadeau ajouté avant que le salaire tombe', s['rev'] == 95000, s)

    m = g.evaluate("(() => { const m = __T.monthlyAvg(); return { m: m.m, tot: m.tot, n: m.n, use: m.P.map(x => x.use), big: m.big.map(t => t.lbl) } })()")
    ok('mois incomplet et achat hors du commun laissés de côté', m['tot'] == 21000 and m['n'] == 2 and m['use'][2] == 0 and m['big'] == ['CB BRIGUL'], m)
    ENV = "(() => { const b = __T.budAuto(); return [b.sum, b.total, b.env] })()"
    e = g.evaluate(ENV)
    ok('à l’aise : les moyennes', e[0] == 21000, e)
    start(SAL + POCHE + [GIFT] + OUT, {'autoBud': {**AUTO, 't': 'eur', 'v': 85000}})
    e = g.evaluate(ENV)
    ok('serré : jamais plus que le budget', e[1] == 10000 and 9500 <= e[0] <= 10000, e)
    start(SAL + POCHE + [GIFT] + OUT, {'autoBud': {**AUTO, 'style': '503020'}})
    e = g.evaluate(ENV)
    ok('50 / 30 / 20 : jamais plus que le budget', e[1] == 76000 and e[0] <= 76000, e)

    two = [op(d, 'VIR LES TILLEULS SALAIRE', 800, 'rev_job') for d in ('2026-07-31', '2026-09-01', '2026-09-30')]
    start(two + OUT)
    ok('salaire tombé le 1er et le 30 : compté une fois', g.evaluate(ST, -1)['rev'] == 80000, g.evaluate(ST, -1))
    ok('et le mois d’après a le sien', g.evaluate(ST, 0)['rev'] == 80000, g.evaluate(ST, 0))
    start([op('2026-10-03', 'VIR MAMIE KRELL', 200, 'rev_cadeau')] + OUT)
    s = g.evaluate(ST, 0)
    ok('aucun revenu régulier : ce qui est reçu, pas un montant inventé', s['rev'] == 20000 and s['kind'] == 'got', s)

    start(SAL + POCHE + [GIFT] + OUT)
    g.evaluate("location.hash = '#accueil'")
    g.wait_for_timeout(300)
    g.evaluate("document.querySelector('[data-kpi=rav]').click()")
    g.wait_for_timeout(300)
    ok('fermé par défaut', g.evaluate("document.querySelectorAll('#how .how').length") == 5 and g.evaluate("document.querySelectorAll('#how .how[open]').length") == 0)
    HEADS = "[...document.querySelectorAll('#how > .how > summary > b, #how > .howt > b')].map(x => x.textContent).join(' | ')"
    h = eur(g.evaluate(HEADS))
    ok('l’addition affichée tombe juste', len(h) == 6 and h[0] - h[1] == h[2] and h[2] - h[3] - h[4] == h[5], h)
    SUM = "k => [...document.querySelectorAll(`#how [data-h=${k}] .hw > b`)].map(x => x.textContent).join(' | ')"
    ok('les revenus affichés font le total', sum(eur(g.evaluate(SUM, 'inc'))) == h[0], g.evaluate(SUM, 'inc'))
    ok('les dépenses affichées font le total', sum(eur(g.evaluate(SUM, 'spent'))) == h[3], g.evaluate(SUM, 'spent'))
    ok('rien d’illisible', not re.search(r'NaN|undefined|null|\[object', g.evaluate(TXT)), g.evaluate(TXT))
    g.evaluate("document.querySelector('#how [data-h=inc]').open = true")
    g.wait_for_timeout(200)
    g.evaluate("document.querySelectorAll('#how [data-hsrc]')[1].click()")
    g.wait_for_timeout(300)
    s = g.evaluate(ST, 0)
    ok('argent de poche décoché : plus compté', s['rev'] == 85000 and eur(g.evaluate(HEADS))[0] == 85000, s)
    ok('la partie reste ouverte', g.evaluate("document.querySelector('#how [data-h=inc]').open"))
    g.evaluate("document.querySelectorAll('#how [data-hsrc]')[1].click()")
    ok('recoché : compté', g.evaluate(ST, 0)['rev'] == 95000)

    start(SAL + POCHE + [GIFT] + OUT, {'autoBud': {**AUTO, 'on': False}, 'budget': 30000, 'epargne': 5000})
    g.evaluate("__T.budHow(0)")
    ok('budget fixé : montré comme tel', 'Montant que tu as fixé' in g.evaluate(TXT), g.evaluate(TXT))
    g.evaluate("document.querySelector('[data-hauto=budget]').click()")
    ok('repassé au conseil : 200 € en août, 220 € en septembre', g.evaluate(ST, 0)['dispo'] == 21000 and g.evaluate('__T.S().autoBud.style') == 'conseil', g.evaluate(ST, 0))
    start(SAL + OUT, {'revSet': True, 'rev': 60000})
    g.evaluate("__T.budHow(0)")
    g.evaluate("document.querySelector('[data-hauto=rev]').click()")
    ok('revenu fixé, repassé au calcul', g.evaluate(ST, 0)['kind'] == 'auto')

    start(SAL + POCHE + [GIFT] + OUT)
    g.evaluate("__T.envHow('bouffe')")
    t = g.evaluate(TXT)
    ok('enveloppe expliquée', 'Moyenne' in t and 'Enveloppe' in t and not re.search(r'NaN|undefined', t), t)
    g.evaluate("(__T.closeSheet(true), location.hash = '#budgets')")
    g.wait_for_timeout(400)
    ok('ouvert aussi depuis Budgets', g.evaluate("(document.getElementById('abHow').click(), !!document.getElementById('how'))"))
    # Deux personnes, deux répartitions : rien n'est fixé d'avance
    months = lambda L: [op(f'2026-{m}-{d:02d}', lbl, -e * k, c) for m, k in (('07', 1), ('08', 1.1), ('09', 0.9), ('10', 1)) for d, lbl, e, c in L if m != '10' or d < 15]
    lyc = [op(f'2026-{m}-03', 'VIR PARENTS ZORBA', 300, 'rev_poche') for m in ('07', '08', '09', '10')] + months([(1, 'CB DEBUT', 1, 'divers'), (4, 'CB VLIMO', 90, 'fastfood'), (8, 'CB PLIK', 60, 'cine'), (9, 'CB KROM', 6, 'sante')])
    sal = [op(f'2026-{m}-02', 'VIR LES TILLEULS SALAIRE', 2000, 'rev_job') for m in ('07', '08', '09', '10')] + months([(1, 'CB DEBUT', 1, 'divers'), (12, 'CB GRANDZ', 300, 'courses'), (13, 'CB ESSO KRIL', 150, 'carburant')]) + [op(f'2026-{m}-05', 'PRLV LOYER GRIMBEL', -650, 'loyer') for m in ('07', '08', '09', '10')]
    PLAN = "(() => { const P = __T.budPlan(), k = l => l.map(r => r.g); return { fix: k(P.fix), env: k(P.env), small: k(P.small), free: P.free, left: P.left, rav: P.s.rav, dispo: P.s.dispo } })()"
    start(lyc)
    a = g.evaluate(PLAN)
    ok('lycéen : ses deux vraies catégories, pas de charges', a['fix'] == [] and set(a['env']) == {'bouffe', 'loisirs'} and 'sante' in a['small'], a)
    start(sal)
    a = g.evaluate(PLAN)
    ok('salarié : loyer en charge, courses et transport en enveloppe', a['fix'] == ['logement'] and a['env'] == ['bouffe', 'transport'], a)

    bad = g.evaluate("""base => {
      const C = __T.cats().filter(c => !['revenus', 'transferts', 'a_classer'].includes(c[1])).map(c => c[0]);
      let x = 7; const R = n => (x = (x * 48271) % 2147483647) % n; const out = [];
      for (let k = 0; k < 200; k++) {
        const L = []; let id = 0;
        const add = (d, l, a, c) => L.push({ id: 'r' + id++, src: 'import', lbl: l, amt: a, bd: d, d: d + 'T12:00', cat: c, csrc: 'toi', userCat: true, conf: 1 });
        const mine = [...Array(2 + R(9))].map(() => C[R(C.length)]), pay = 10000 + R(300000), from = 6 + R(5);
        for (let m = from; m <= 10; m++) {
          const M = String(m).padStart(2, '0');
          if (R(9)) add(`2026-${M}-0${1 + R(9)}`, 'VIR ZORBA PAIE', pay, 'rev_job');
          mine.forEach((c, i) => { for (let q = R(5); q--; ) add(`2026-${M}-${String(1 + R(m === 10 ? 15 : 28)).padStart(2, '0')}`, 'CB NOM' + 'ABCDEFGHIJK'[i], -(100 + R(20000)), c); });
        }
        __T.start(L, { ...base, autoBud: { on: R(5) > 0, t: 'pct', v: 10 + R(30), style: R(3) ? 'habits' : '503020' }, bud: R(2) ? { bouffe: 5000 + R(20000) } : {}, budLock: R(4) ? {} : { loisirs: 3000 } });
        const P = __T.budPlan(), all = P.fix.concat(P.env), s = l => l.reduce((a, b) => a + b, 0);
        if (s(all.map(r => r.b)) + P.free !== P.s.dispo) out.push([k, 'budget']);
        if (s(all.map(r => r.left)) + P.left !== P.s.rav) out.push([k, 'reste']);
        if (P.free - P.left !== s(all.map(r => r.over)) + s(P.small.map(r => r.x + r.up))) out.push([k, 'libre', P.free - P.left]);
        location.hash = '#budgets';
        if (/NaN|undefined|Infinity/.test(document.getElementById('v-budgets').textContent)) out.push([k, 'texte']);
      }
      return out;
    }""", BASE)
    ok('200 budgets au hasard : tout tombe juste', bad == [], bad[:6])
    start(SAL + POCHE + [GIFT] + OUT)
    g.evaluate("__T.envHow('bouffe')")
    g.evaluate("(() => { const i = document.getElementById('envV'); i.value = '55'; i.onchange({ target: i }) })()")
    ok('enveloppe fixée à la main', g.evaluate("__T.budAuto().env.bouffe") == 5500)
    g.evaluate("document.getElementById('envX').click()")
    ok('remise en auto', g.evaluate("__T.budAuto().env.bouffe") == 17000, g.evaluate("__T.budAuto().env.bouffe"))
    g.evaluate("__T.closeSheet(true)")

    for w in (390, 320):
        q = b.new_page(viewport={'width': w, 'height': 700}, locale='fr-FR')
        q.clock.set_fixed_time('2026-10-15T10:00:00')
        q.goto(TMP_URL + '/budget.html')
        q.wait_for_function("window.__T && !document.getElementById('boot')")
        q.evaluate('([L, s]) => (__T.start(L, s), __T.budHow(0), document.querySelectorAll("#how .how").forEach(d => (d.open = true)))', [SAL + POCHE + [GIFT] + OUT, BASE])
        q.wait_for_timeout(300)
        wide = q.evaluate("[...document.querySelectorAll('#how *')].filter(x => x.checkVisibility() && x.getBoundingClientRect().right > innerWidth).map(x => x.className).slice(0, 5)")
        ok(f'rien ne déborde à {w}', wide == [], wide)
        q.close()
    b.close()

print('\n' + (f'{len(fails)} échec(s)' if fails else 'Budget : tout passe'))
sys.exit(1 if fails else 0)
