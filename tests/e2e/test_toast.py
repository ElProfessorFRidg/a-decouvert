# Message en bas (toast) : centré à l'écran, texte centré dans la pastille ; avec un bouton, marges régulières. Données synthétiques.
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
html = (
    open('dist/index.html')
    .read()
    .replace('selWatch();\nboot();', 'selWatch();window.__T={toast};boot();', 1)
)
open('.tmp/tt3.html', 'w').write(html)
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else i)
    if not c:
        fails.append(n)


M = """(()=>{const t=document.getElementById('toast'),r=t.getBoundingClientRect(),s=t.querySelector('span'),g=document.createRange();g.selectNodeContents(s);const q=g.getBoundingClientRect(),a=t.querySelector('button,a'),ar=a&&a.getBoundingClientRect();
  return {cx:r.left+r.width/2,vw:innerWidth,l:q.left-r.left,rt:a?ar.left-q.right:r.right-q.right,top:q.top-r.top,bot:r.bottom-q.bottom,ar:a?[ar.top-r.top,r.bottom-ar.bottom,r.right-ar.right]:null}})()"""
with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    for W, sc in [(390, 'dark'), (390, 'light'), (1440, 'light')]:
        pg = b.new_page(viewport={'width': W, 'height': 844}, color_scheme=sc)
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.add_init_script(
            'setInterval(()=>{const s=document.querySelector("#sheet .onb");if(s)document.querySelector("#sheet [data-close]").click()},150)'
        )
        pg.goto(TMP_URL + '/tt3.html')
        pg.wait_for_timeout(900)
        pg.evaluate("__T.toast('Code changé')")
        pg.wait_for_timeout(500)
        m = pg.evaluate(M)
        ok(f'{W} {sc} : pastille centrée à l\'écran', abs(m['cx'] - m['vw'] / 2) < 1, m)
        ok(
            f'{W} {sc} : texte centré dans la pastille (gauche = droite, haut = bas)',
            abs(m['l'] - m['rt']) < 1.5 and abs(m['top'] - m['bot']) < 1.5,
            m,
        )
        if W == 390 and sc == 'dark':
            r = pg.locator('#toast').bounding_box()
            pg.screenshot(
                path='.tmp/toast_seul.png',
                clip={'x': 0, 'y': r['y'] - 20, 'width': W, 'height': r['height'] + 40},
            )
        pg.evaluate(
            "__T.toast('Nom introuvable',{label:'Chercher',href:'https://www.google.com/search?q=x'})"
        )
        pg.wait_for_timeout(500)
        m = pg.evaluate(M)
        ok(f'{W} {sc} : avec bouton, pastille centrée', abs(m['cx'] - m['vw'] / 2) < 1, m)
        ok(
            f'{W} {sc} : avec bouton, marges du bouton égales (haut, bas, droite)',
            max(m['ar']) - min(m['ar']) < 1.5,
            m,
        )
        if W == 390 and sc == 'dark':
            r = pg.locator('#toast').bounding_box()
            pg.screenshot(
                path='.tmp/toast_bouton.png',
                clip={'x': 0, 'y': r['y'] - 20, 'width': W, 'height': r['height'] + 40},
            )
        ok(f'{W} {sc} : zéro erreur console', not errs, errs)
        pg.close()
    b.close()
print('ÉCHECS', fails)
sys.exit(bool(fails))
