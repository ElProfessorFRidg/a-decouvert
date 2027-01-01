# Façons de gérer : le chiffre de chaque méthode, ses réglages, le choix annulable. Données synthétiques.
import json
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:900], flush=True)
    if not c:
        fails.append(n)


open('.tmp/methodes.html', 'w').write(
    classique()
    .replace(
        'selWatch();\nboot();',
        'selWatch();window.__T={stats,budPlan,budSet,mtFace,mtLeft,mtAdvice,mtOpen,mtSheet,liveBook,onbStart,checkBackup:E.checkBackup,DEF,closeSheet,S:()=>S,start(L,s){demo=false;onbShown=true;adopt({TX:L,S:{...S,...s}});_ba=null;render()}};boot();',
        1,
    )
)
N = [0]


def op(d, lbl, eur, cat):
    N[0] += 1
    return {'id': f'o{N[0]}', 'src': 'import', 'lbl': lbl, 'amt': round(eur * 100), 'bd': d, 'd': d + 'T12:00', 'cat': cat, 'csrc': 'toi', 'userCat': True, 'conf': 1}


OPS = []
for m in ('08', '09'):
    OPS += [
        op(f'2026-{m}-05', 'VIR LES TILLEULS SALAIRE', 800, 'rev_job'),
        op(f'2026-{m}-06', 'PRLV LOYER KRELL', -300, 'loyer'),
        op(f'2026-{m}-10', 'CB GRANDZ', -50, 'courses'),
        op(f'2026-{m}-20', 'CB GRANDZ', -50, 'courses'),
        op(f'2026-{m}-11', 'CB VLIMO', -30, 'resto'),
        op(f'2026-{m}-25', 'CB VLIMO', -30, 'resto'),
        op(f'2026-{m}-27', 'CB PLOUM', -40, 'vetements'),
    ]
OPS += [
    op('2026-10-05', 'VIR LES TILLEULS SALAIRE', 800, 'rev_job'),
    op('2026-10-06', 'PRLV LOYER KRELL', -300, 'loyer'),
    op('2026-10-12', 'CB GRANDZ', -30, 'courses'),
    op('2026-10-15', 'CB VLIMO', -15, 'resto'),
]
BASE = {'rules': [], 'mem': {}, 'memN': {}, 'memP': {}, 'subs': {}, 'pmode': 'mois', 'startDay': 1, 'revSet': False, 'revOff': {}, 'budget': None, 'budLock': {}, 'bud': {}, 'epargne': 5000, 'goals': [], 'nights': [], 'autoBud': {'on': True, 'style': 'habits', 't': 'pct', 'v': 20}}
way = lambda k, at='2026-10-01', **o: {'autoBud': {'on': True, 'style': k, 't': 'pct', 'v': 20, 'at': at, 'o': o}}
FACE = "(() => { const s = __T.stats(0), F = __T.mtFace(s); return { t: F?.t, left: F?.left, each: F?.each, sum: F?.how.reduce((a, x) => a + x[1], 0), dispo: s.dispo, rav: s.rav, rev: s.rev } })()"

with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    g = b.new_page(viewport={'width': 390, 'height': 844}, locale='fr-FR')
    g.on('pageerror', lambda e: fails.append(str(e)) or print('ERREUR', e))
    day = lambda d: g.clock.set_fixed_time(f'2026-10-{d}T10:00:00')
    day(15)
    g.goto(TMP_URL + '/methodes.html')
    g.wait_for_function("window.__T && !document.getElementById('boot')")
    start = lambda s={}: g.evaluate('([L, s]) => __T.start(L, s)', [OPS, {**BASE, **s}])

    def face(s):
        start(s)
        return g.evaluate(FACE)

    f = face({})
    ok('l’ancienne méthode ne bouge pas', f['dispo'] == 64000 and not f.get('t'), f)
    f = face(way('conseil'))
    ok('conseillé : ce qu’on dépense d’habitude', f['dispo'] == 50000 and not f.get('t'), f)
    f = face({'autoBud': None})
    ok('rien de choisi : le conseil, pas tout ce qui rentre', f['dispo'] == 50000, f)
    f = face({'autoBud': None, 'epargne': 20000})
    ok('une épargne réglée à la main reste suivie', f['dispo'] == 60000, f)
    f = face(way('conseil', ton='serre'))
    ok('plus serré, sans toucher aux charges', f['dispo'] == 47000, f)
    f = face(way('conseil', ton='large'))
    ok('plus large, sans tout prendre', f['dispo'] == 77000, f)
    f = face(way('conseil', conseil=60000))
    ok('conseillé, montant choisi', f['dispo'] == 60000, f)
    f = face(way('libre'))
    ok('libre : tout ce qui rentre', f['dispo'] == 80000, f)
    f = face(way('battre'))
    ok('mieux qu’avant : 5 % de moins', f['dispo'] == 47500 and f['left'] == 38000 - 34500, f)

    f = face(way('semaine'))
    ok('semaine conseillée', f['dispo'] == 30000 + round(4500 * 31 / 7), f)
    f = face(way('semaine', semaine=7000))
    ok('à la semaine, charges à part', f['left'] == 2500 and f['sum'] == 2500 and f['dispo'] == 61000, f)
    f = face(way('semaine', '2026-10-15', semaine=7000))
    ok('choisie un jeudi : la part de quatre jours', f['left'] == 4000 - 1500, f)
    day(19)
    f = face(way('semaine', semaine=7000))
    ok('ça repart lundi', f['left'] == 7000, f)
    day(15)
    f = face(way('weekend', weekend=[3000, 4000]))
    ok('du lundi au jeudi, dépassé', f['left'] == -1500 and f['sum'] == -1500, f)
    day(16)
    f = face(way('weekend', weekend=[3000, 4000]))
    ok('pris sur le week-end', f['left'] == 2500 and f['sum'] == 2500, f)
    f = face(way('weekend', weekend=[6000, 4000]))
    ok('gardé pour le week-end', f['left'] == 5500, f)
    day(15)
    f = face(way('jour', '2026-10-12', jour=500))
    ok('cagnotte dans le rouge', f['left'] == -2500 and '5 jours' in g.evaluate("__T.mtFace(__T.stats(0)).sub"), f)
    f = face(way('jour', '2026-10-13', jour=1000))
    ok('la cagnotte garde ce qui reste', f['left'] == 1500, f)

    start({**way('fois', fois=[{'c': 'resto', 'v': 2000, 'n': 3}, {'c': 'vetements', 'v': 4000, 'n': 1}])})
    L = g.evaluate("__T.mtLeft(__T.stats(0)).map(r => [r.c, r.done, r.left, r.each])")
    ok('par sortie : ce qui reste, au prix qui reste', L == [['resto', 1, 2, 2000], ['vetements', 0, 1, 4000]], L)
    start({**way('fois', fois=[{'c': 'resto', 'v': 800, 'n': 3}])})
    L = g.evaluate("__T.mtLeft(__T.stats(0)).map(r => [r.done, r.left, r.each])")
    ok('une fois trop chère baisse les suivantes', L == [[1, 2, 400]], L)
    g.evaluate("location.hash = '#accueil'")
    g.wait_for_timeout(300)
    ok('visible sur l’accueil', 'encore 2' in g.inner_text('.mts'), g.evaluate("document.querySelector('.mts')?.textContent"))

    start({**way('plafonds'), 'budLock': {'shopping': 3000}})
    r = g.evaluate("(() => { const P = __T.budPlan(), s = __T.stats(0); return { env: P.env.map(x => [x.g, x.b]), ok: P.sum + P.free === s.dispo, dispo: s.dispo } })()")
    ok('des maximums : le reste est libre', r['env'] == [['shopping', 3000]] and r['ok'] and r['dispo'] == 50000, r)
    r = g.evaluate("(() => { __T.start(" + json.dumps(OPS) + ", " + json.dumps({**BASE, **way('plaisir', plaisir=['shopping'])}) + "); return __T.budPlan().env.map(x => [x.g, x.b]) })()")
    ok('plaisirs d’abord : un peu plus pour ce qu’on aime', dict(r).get('shopping') == 4800, r)

    # Le choix, de la feuille à l'annulation
    start()
    g.evaluate("location.hash = '#budgets'")
    g.wait_for_timeout(300)
    was = g.evaluate("JSON.stringify(__T.S().autoBud)")
    g.click('#mtGo')
    g.wait_for_timeout(200)
    ok('toutes les méthodes, une seule choisie', g.evaluate("document.querySelectorAll('#sheet [data-mt]').length") == 14 and g.evaluate("[...document.querySelectorAll('#sheet [aria-pressed=true]')].map(x => x.dataset.mt).join()") == 'habits')
    ok('regarder ne change rien', g.evaluate("JSON.stringify(__T.S().autoBud)") == was)
    g.click('#sheet [data-mt="semaine"]')
    g.wait_for_timeout(200)
    g.fill('#mtA', 'abc')
    g.click('#mtOk')
    g.wait_for_timeout(200)
    ok('un montant illisible est refusé', g.evaluate("__T.S().autoBud.style") == 'habits' and g.evaluate("document.getElementById('mtA').getAttribute('aria-invalid')") == 'true')
    g.fill('#mtA', '70')
    g.wait_for_timeout(100)
    ok('l’aperçu suit la frappe', '40' in g.inner_text('#mtP .hv') or '25' in g.inner_text('#mtP .hv'), g.inner_text('#mtP .hv'))
    g.click('#mtOk')
    g.wait_for_timeout(300)
    A = g.evaluate("__T.S().autoBud")
    ok('choisie, avec son jour', A['style'] == 'semaine' and A['o']['semaine'] == 7000 and A['at'] == '2026-10-15', A)
    keep = g.evaluate("(() => { const S = JSON.parse(JSON.stringify(__T.S())); return __T.checkBackup({ app: 'budget-perso', S, TX: [] }, __T.DEF).S.autoBud })()")
    ok('gardée dans une sauvegarde', keep == A, keep)
    g.click('#toast button')
    g.wait_for_timeout(300)
    ok('annulable', g.evaluate("JSON.stringify(__T.S().autoBud)") == was, g.evaluate("JSON.stringify(__T.S().autoBud)"))

    # D'où vient le montant, depuis l'accueil
    start({'autoBud': None})
    g.evaluate("location.hash = '#accueil'")
    g.wait_for_timeout(300)
    g.evaluate("__T.S().home = 'avant'; __T.render ? __T.render() : (location.hash = '#plus')")
    g.wait_for_timeout(200)
    g.evaluate("location.hash = '#accueil'")
    g.wait_for_timeout(300)
    t = g.inner_text('.hero')
    ok('l’addition se lit sur l’accueil', '500' in t and 'de budget' in t and 'dépensés' in t and "Comment c'est calculé" in t, t)
    ok('rien à proposer quand on suit le conseil', not g.evaluate("!!document.querySelector('[data-mtt]')"))
    g.click('.hero')
    g.wait_for_timeout(300)
    t = g.inner_text('#how')
    ok('le budget part de l’habitude', "Ce que tu dépenses d'habitude" in t and 'Il rentre 800' in t.replace('\u202f', ' ').replace('\xa0', ' '), t)
    g.click('#how [data-h=use] summary')
    g.wait_for_timeout(100)
    ok('mois par mois', 'Septembre' in g.inner_text('#how [data-h=use]'), g.inner_text('#how [data-h=use]'))
    g.evaluate("__T.closeSheet(true)")

    # Un budget bien au-dessus de la vie menée : le conseil se propose, une fois
    start()
    g.evaluate("location.hash = '#accueil'")
    g.wait_for_timeout(300)
    ok('pas sur l’accueil', not g.evaluate("!!document.querySelector('[data-mtt]')"))
    g.evaluate("location.hash = '#budgets'")
    g.wait_for_timeout(300)
    ok('le conseil se propose', '500' in g.inner_text('[data-mtt]') and '640' in g.inner_text('[data-mtt]'), g.inner_text('[data-mtt]'))
    g.click('[data-mtx]')
    g.wait_for_timeout(300)
    ok('masqué pour de bon, sans rien changer', g.evaluate("[!!document.querySelector('[data-mtt]'), __T.stats(0).dispo, __T.S().autoBud.style]") == [False, 64000, 'habits'])
    start()
    g.click('[data-mtt]')
    g.wait_for_timeout(200)
    g.click('#mtOk')
    g.wait_for_timeout(300)
    ok('ou pris en deux touches', g.evaluate("[__T.S().autoBud.style, __T.stats(0).dispo]") == ['conseil', 50000])

    # Les montants fixés à la main attendent la fin des maximums
    start({'budLock': {'courses': 100, 'food': 12300}})
    for k in ('plafonds', 'libre'):
        g.evaluate(f"__T.mtOpen('{k}')")
        g.wait_for_timeout(150)
        g.click('#mtOk')
        g.wait_for_timeout(250)
        L = g.evaluate("__T.S().budLock")
        ok(f'{k} : les montants à la main', ('food' not in L or L['food'] != 12300) if k == 'plafonds' else L.get('food') == 12300, L)
    start(way('conseil'))
    g.evaluate("__T.budSet(null, 60000)")
    ok('« budget 600 » garde la méthode', g.evaluate("[__T.S().autoBud.on, __T.stats(0).dispo]") == [True, 60000])

    # Le reste de l'app parle de la même semaine
    start(way('semaine', semaine=7000))
    B = g.evaluate("__T.liveBook()")
    ok('paiement reçu app fermée : ce qui reste de la semaine', B['counters']['face'] == 2500 and "{face} jusqu'à dimanche" in str(B['lines']['paye.suite']) and B['until'] == g.evaluate("new Date(2026, 9, 19).getTime()"), B)
    for v, k, say in ((2000, 'Oui', ''), (4000, 'Serré', 'tu dépasses ta semaine de 15')):
        g.evaluate(f"location.hash = '#jepeux/{v}'")
        g.wait_for_timeout(300)
        t = g.evaluate("document.getElementById('v-jepeux').textContent")
        ok(f'je peux {v // 100} € ? {k}', k in t and 'Cette semaine' in t and say in t.lower(), t)
    g.evaluate("location.hash = '#sortie'")
    g.wait_for_timeout(300)
    t = g.evaluate("document.getElementById('v-sortie').textContent")
    ok('ce soir, sur la semaine', "jusqu'à dimanche" in t, t)
    start(way('conseil'))
    ok('sans chiffre à elle, une méthode laisse le mois', 'face' not in g.evaluate("__T.liveBook().counters"))

    # Premier réglage : conseillé d'office, sans épargne imposée
    start({'autoBud': None, 'epargne': 20000, 'obDone': None})
    g.evaluate("__T.onbStart()")
    for _ in range(3):
        g.wait_for_timeout(150)
        g.click('#sheet .pri')
    g.wait_for_timeout(150)
    ok('conseillé coché', g.evaluate("document.querySelector('#sheet [data-mt][aria-pressed=true]').dataset.mt") == 'conseil')
    g.click('#sheet .pri')
    g.wait_for_timeout(150)
    ok('budget sans épargne imposée', g.evaluate("[__T.S().autoBud?.style, __T.stats(0).dispo]") == ['conseil', 50000], g.evaluate("[__T.S().autoBud, __T.stats(0).dispo]"))
    b.close()

print('\n' + (f'{len(fails)} échec(s)' if fails else 'Façons de gérer : tout passe'))
sys.exit(1 if fails else 0)
