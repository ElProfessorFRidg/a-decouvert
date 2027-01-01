# Chaque onglet garde sa page, sa place et ce qui y est déplié. Sur l'exemple de l'app.
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:500], flush=True)
    if not c:
        fails.append(n)


open('.tmp/onglets.html', 'w').write(classique().replace('selWatch();\nboot();', 'selWatch();window.__T=x=>eval(x);\nboot();', 1))
with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    pg = b.new_context(viewport={'width': 390, 'height': 844}, locale='fr-FR').new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(TMP_URL + '/onglets.html')
    pg.wait_for_function("window.__T&&!document.getElementById('boot')")
    T = lambda x: pg.evaluate('x=>window.__T(x)', x)
    T("onbShown=true;closeSheet(true)")
    W = pg.wait_for_timeout

    def tab(h):
        pg.click(f'.bnav a[href="#{h}"]')
        W(250)

    at = lambda: T("[hereKey(),Math.round(scrollY),document.querySelector('.bnav [aria-current=page]').hash,location.hash].join(' ')")
    tab('plus')
    T("location.hash='reglages'")
    W(200)
    T("location.hash='reglages/argent'")
    W(200)
    T('scrollTo(0,120)')
    y = T('Math.round(scrollY)')
    tab('accueil')
    ok('Accueil', at() == 'accueil 0 #accueil #accueil', at())
    tab('plus')
    ok('Plus rouvre la page des réglages, au même endroit', at() == f'reglages/argent {y} #plus #reglages/argent', at())
    pg.click('#back')
    W(250)
    ok('retour : les réglages', at().startswith('reglages 0'), at())
    tab('operations')
    tab('plus')
    ok('la page d’avant est gardée, pas la plus profonde', at().startswith('reglages 0'), at())
    tab('plus')
    ok('toucher l’onglet courant : son début', at() == 'plus 0 #plus #plus', at())
    tab('accueil')
    tab('plus')
    ok('et ça reste au début', at().startswith('plus '), at())

    tab('accueil')
    T("location.hash='trier'")
    W(200)
    ok('ouvert depuis l’Accueil : l’onglet Accueil reste allumé', at() == 'trier 0 #accueil #trier', at())
    tab('plus')
    ok('chaque onglet a son chemin', at().startswith('plus '), at())
    T("location.hash='trier'")
    W(200)
    tab('accueil')
    ok('même page dans deux onglets', at() == 'trier 0 #accueil #trier', at())
    pg.click('#back')
    W(250)
    ok('le retour suit le bon onglet', at().startswith('accueil '), at())

    tab('plus')
    T("location.hash='budgets'")
    W(200)
    n = pg.evaluate("()=>{const d=document.querySelector('#v-budgets details');if(!d)return 0;d.open=true;return 1}")
    tab('analyse')
    tab('plus')
    ok('ce qui était déplié l’est encore', n and T("view+document.querySelector('#v-budgets details').open") == 'budgetstrue', (n, at()))

    # Mise à jour ou app fermée : le chemin revient avec la page
    T("window.nativeApp={};demo=false;TX=[];hereSave()")
    T("history.replaceState(null,'',location.pathname);trail=[];Object.keys(tabTrails).forEach(k=>delete tabTrails[k]);view='accueil';hereLoad()")
    W(300)
    ok('rouverte : la même page', at().startswith('budgets 0 #plus'), at())
    pg.click('#back')
    W(250)
    ok('rouverte : le retour aussi', at().startswith('trier 0 #plus'), at())
    ok('aucune erreur', not errs, errs)
    b.close()

print('ÉCHECS :', fails or 'aucun')
sys.exit(1 if fails else 0)
