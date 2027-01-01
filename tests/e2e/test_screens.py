# Écrans coupés en parties : rien ne disparaît, le retour marche, ce qui est déplié le reste.
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:900], flush=True)
    if not c:
        fails.append(n)


open('.tmp/screens.html', 'w').write(
    classique()
    .replace('selWatch();\nboot();', 'selWatch();window.__T={closeSheet,render,S:()=>S};boot();', 1)
)
SEEN = "q => [...document.querySelectorAll(q)].filter(x => x.checkVisibility()).length"
TITLE = "document.getElementById('title').textContent"
with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    g = b.new_page(viewport={'width': 390, 'height': 844}, locale='fr-FR')
    g.on('pageerror', lambda e: fails.append(str(e)) or print('ERREUR', e))
    g.goto(TMP_URL + '/screens.html')
    g.wait_for_function("window.__T && !document.getElementById('boot')")

    def go(where):
        g.evaluate(f"(__T.closeSheet(true), location.hash = '#{where}')")
        g.wait_for_timeout(350)

    go('reglages')
    rows = g.evaluate("[...document.querySelectorAll('.setg a')].map(a => a.getAttribute('href').split('/')[1])")
    parts = g.evaluate("[...document.querySelectorAll('.setp')].map(s => s.dataset.part)")
    ok('chaque partie des réglages a sa ligne', sorted(rows) == sorted(parts) and len(rows) >= 7, [rows, parts])
    ok('la liste seule au départ', g.evaluate(SEEN, '.setp') == 0)
    here = {
        'argent': '#s-rev', 'comptes': 'h2', 'categories': '#ncAdd', 'apparence': '#sVa, .mseg', 'claude': '.sw',
        'chiffrement': '#ckOn', 'donnees': '#wipe', 'app': '#diag',
    }
    go('plus')
    for part, thing in here.items():
        go('reglages/' + part)
        n = g.evaluate(SEEN, ', '.join(f'[data-part={part}] {q.strip()}' for q in thing.split(',')))
        ok('réglages, ' + part, n >= 1 and g.evaluate(SEEN, '.setp') == 1 and g.evaluate(SEEN, '.setm') == 0, n)
    g.evaluate('__T.render()')
    ok('redessiné, on reste dans la partie', g.evaluate(SEEN, '#diag') == 1)
    g.evaluate("document.getElementById('back').click()")
    g.wait_for_timeout(350)
    ok('retour à la liste', g.evaluate(TITLE) == 'Réglages' and g.evaluate(SEEN, '.setm') == 1)
    g.evaluate("document.getElementById('back').click()")
    g.wait_for_timeout(350)
    ok('puis à Plus', g.evaluate(TITLE) == 'Plus' and g.evaluate(SEEN, '#back') == 0)
    low = g.evaluate("Math.max(...[...document.querySelectorAll('#v-plus .menu button')].map(b => b.getBoundingClientRect().bottom))")
    ok('Plus tient au-dessus de la barre', low < g.evaluate("document.querySelector('.bnav').getBoundingClientRect().top"), low)
    go('reglages/inconnu')
    ok('partie inconnue : la liste', g.evaluate(SEEN, '.setm') == 1)

    go('analyse')
    for tab, thing in {'comparer': '#cmpM, .mchips', 'habitudes': '#sl', 'projection': 'h3', 'repartition': '.donut'}.items():
        g.evaluate(f"document.querySelector('[data-anat={tab}]').click()")
        g.wait_for_timeout(100)
        n = g.evaluate(SEEN, ', '.join(f'[data-pane={tab}] {q.strip()}' for q in thing.split(',')))
        ok('analyse, ' + tab, n >= 1 and g.evaluate(SEEN, '[data-pane]') == 1, n)

    go('abonnements')
    subs = g.evaluate("document.querySelectorAll('.subr').length")
    ok('une ligne par abonnement, repliée', subs >= 1 and g.evaluate("document.querySelectorAll('.subr[open]').length") == 0, subs)
    g.evaluate("document.querySelector('.subr > summary').click()")
    g.wait_for_timeout(100)
    g.evaluate("document.querySelector('.subr[open] [data-cut]').click()")
    g.wait_for_timeout(200)
    ok('reste déplié après une action', g.evaluate("document.querySelectorAll('.subr[open] [data-cut]:checked').length") == 1)
    ok('aucun nom de commerçant écrit en clair', 'abo:' not in str(g.evaluate("localStorage.getItem('budget-perso-deplie')")))

    go('accueil')
    num = g.evaluate("document.querySelector('.fnum').getAttribute('aria-label')")
    ok('le gros chiffre se lit et dit ce qu’il ouvre', '€' in num and 'voir le calcul' in num, num)
    ok("accueil replié", g.evaluate(SEEN, '.homef .cats') == 0 and g.evaluate(SEEN, '.flast') == 1)
    g.evaluate("document.querySelector('.homef > summary').click()")
    g.wait_for_timeout(100)
    go('plus')
    go('accueil')
    ok('déplié, il le reste', g.evaluate(SEEN, '.homef .cats') == 1)
    g.evaluate("document.querySelector('.homef > summary').click()")
    g.wait_for_timeout(100)
    g.evaluate("(__T.S().home = 'avant', __T.render())")
    g.wait_for_timeout(100)
    card = g.evaluate("(b => b.getAttribute('aria-label') || b.textContent)(document.querySelector('.hbar').closest('button'))")
    ok('montants lus par VoiceOver', 'de budget −' in card and 'dépensés' in card, card)
    ok("ancien accueil replié", g.evaluate(SEEN, '.homef .cats') == 0 and g.evaluate(SEEN, '.recent') == 1)
    g.evaluate("document.querySelector('.homef > summary').click()")
    g.wait_for_timeout(100)
    go('plus')
    go('accueil')
    ok('ancien accueil déplié, il le reste', g.evaluate(SEEN, '.homef .cats') == 1)
    b.close()
print('ÉCHECS', fails)
sys.exit(bool(fails))
