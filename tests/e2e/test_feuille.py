# Tirer une feuille : elle suit le doigt, se rattrape en route, revient si on change d'avis.
# De vrais doigts, donc Chromium seulement.
import sys
import time
from playwright.sync_api import sync_playwright
from common import TMP_URL, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'chromium'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:500], flush=True)
    if not c:
        fails.append(n)


if ENG != 'chromium':
    print('OK feuille : gestes testés sous Chromium')
    sys.exit(0)

HEAD = '<div class="sh-h"><h2 class="sp">Test</h2><button data-close>x</button></div>'
LONG = "'" + HEAD + "'+'<button class=\"lrow\" onclick=\"window.__tap=(window.__tap||0)+1\">ligne</button><br>'.repeat(90)"
open('.tmp/feuille.html', 'w').write(classique().replace('selWatch();\nboot();', 'selWatch();window.__T=x=>eval(x);\nboot();', 1))

with sync_playwright() as p:
    pg = p.chromium.launch().new_context(viewport={'width': 390, 'height': 844}, locale='fr-FR', has_touch=True).new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(TMP_URL + '/feuille.html')
    pg.wait_for_function("window.__T&&!document.getElementById('boot')")
    T = lambda x: pg.evaluate('x=>window.__T(x)', x)
    # Chaque geste porte sa propre heure : une machine chargée ne ralentit pas le doigt
    clk = [time.time()]

    def W(ms):
        clk[0] += ms / 1000
        pg.wait_for_timeout(ms)

    T("onbShown=true;S.vannes='non';S.onbSteps=ONB_STEPS.slice();TX=[E.derive({id:'o1',src:'import',acct:'x',lbl:'CARTE LIDL',amt:-500,bd:'2026-05-11',ud:'2026-05-11T12:00',created:1,cat:'courses',userCat:true,csrc:'toi',conf:1})];demo=false;reindex();render()")
    cdp = pg.context.new_cdp_session(pg)
    send = lambda k, pts: cdp.send('Input.dispatchTouchEvent', {'type': k, 'timestamp': clk[0], 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, x, y in pts]})
    at = lambda s='#sheet': pg.evaluate("s=>{const e=document.querySelector(s);return e?new DOMMatrix(getComputedStyle(e).transform).m42:-1}", s)
    shut = lambda: T('ov.hidden')
    veil = lambda: pg.evaluate("+getComputedStyle(document.getElementById('ov')).backgroundColor.split(',')[3].replace(')','')")

    def move(x, a, b, n=10, ms=16):
        for i in range(1, n + 1):
            send('touchMove', [(0, x, a + (b - a) * i / n)])
            W(ms)

    def fresh(y=0):
        T(f'ov.hidden||closeSheet(true);openSheet({LONG});1')
        W(350)
        T(f'sheet.scrollTop={y};1')
        return pg.locator('#sheet').bounding_box()

    b = fresh()
    top = b['y'] + 20
    send('touchStart', [(0, 150, top)])
    move(150, top, top + 150)
    ok('suit le doigt', abs(at() - 144) < 8, at())
    v1 = veil()
    ok('le fond s’éclaircit', 0 < v1 < 0.47, v1)
    move(150, top + 150, top + 60)
    ok('remonte avec le doigt', abs(at() - 54) < 8, at())
    send('touchEnd', [])
    W(60)
    y1 = at()
    ok('revient en douceur', 0 < y1 < 56, y1)
    send('touchStart', [(0, 150, top + 50)])
    W(120)
    y2 = at()
    W(120)
    ok('rattrapée en plein retour', 0 < y2 < 56 and at() == y2, (y2, at()))
    move(150, top + 50, top + 90, 5)
    ok('repart de là où elle était', abs(at() - y2 - 40) < 10, (y2, at()))
    W(150)
    send('touchEnd', [])
    W(500)
    ok('relâchée, elle se remet', not shut() and at() == 0 and abs(veil() - 0.5) < 0.01, (at(), veil()))

    # Changer d'avis : loin en bas, puis remonter vite
    send('touchStart', [(0, 150, top)])
    move(150, top, top + 420)
    move(150, top + 420, top + 300, 5)
    send('touchEnd', [])
    W(500)
    ok('remonter avant de lâcher la garde ouverte', not shut() and at() == 0, at())

    # Un deuxième doigt ne prend pas la main
    send('touchStart', [(0, 150, top)])
    move(150, top, top + 80, 6)
    a = at()
    send('touchStart', [(0, 150, top + 80), (1, 300, top + 300)])
    send('touchMove', [(0, 150, top + 80), (1, 300, top + 500)])
    W(40)
    ok('un deuxième doigt ne la fait pas sauter', abs(at() - a) < 3, (a, at()))
    W(120)
    send('touchEnd', [])
    W(500)

    # Lancer, puis tirer loin lentement
    send('touchStart', [(0, 150, top)])
    move(150, top, top + 100, 5)
    send('touchEnd', [])
    W(30)
    ok('lancée : le fond ne redevient pas sombre', veil() < 0.47, veil())
    W(350)
    ok('lancée : fermée', shut())
    b = fresh()
    send('touchStart', [(0, 150, top)])
    move(150, top, top + 300, 15, 20)
    W(150)
    pg.evaluate("""()=>{const s=document.getElementById('sheet'),L=window.__Y=[];(function f(){
if(document.getElementById('ov').hidden)return;L.push(Math.round(s.getBoundingClientRect().top));requestAnimationFrame(f)})()}""")
    send('touchEnd', [])
    W(400)
    ok('tirée loin : fermée', shut())
    Y = pg.evaluate('window.__Y')
    ok('tirée loin : descend sans remonter', len(Y) > 3 and Y == sorted(Y) and Y[-1] > Y[0], Y)

    # Depuis le contenu
    fresh()
    send('touchStart', [(0, 150, 400)])
    move(150, 400, 560)
    ok('contenu en haut : la feuille suit', at() > 120, at())
    W(150)
    send('touchEnd', [])
    W(500)
    ok('contenu : lâcher n’appuie sur rien', not T('window.__tap'), T('window.__tap'))
    T('ov.hidden||closeSheet(true);1')
    W(300)
    fresh(600)
    send('touchStart', [(0, 150, 400)])
    move(150, 400, 560)
    ok('contenu descendu : il défile d’abord', at() == 0 and T('sheet.scrollTop') < 600, (at(), T('sheet.scrollTop')))
    send('touchEnd', [])
    W(400)
    T('sheet.scrollTop=0;1')
    pg.touchscreen.tap(60, 400)
    W(150)
    ok('un appui reste un appui', T('window.__tap') == 1, T('window.__tap'))
    T('closeSheet(true);1')
    W(300)
    ok('rouverte : rien ne reste du geste', T(f"(openSheet({LONG}),sheet.getAttribute('style')||'')") == '')
    T('closeSheet(true);1')
    W(300)

    # La fiche d'une opération suit les mêmes règles
    for far, seen in [(60, True), (500, False)]:
        T("detId||openDetail('o1');1")
        W(400)
        b = pg.locator('#det').bounding_box()
        send('touchStart', [(0, 150, b['y'] + 12)])
        move(150, b['y'] + 12, b['y'] + 12 + far, 12)
        ok(f'fiche tirée de {far} : suit le doigt', abs(at('#det') - far) < 12, at('#det'))
        W(150)
        send('touchEnd', [])
        W(600)
        ok(f'fiche tirée de {far} : {"revient" if seen else "se ferme"}', bool(T('detId')) is seen and (not seen or at('#det') == 0), T('detId'))
    ok('aucune erreur', not errs, errs)

print('\n%d ÉCHEC' % len(fails) if fails else '\nTOUT PASSE')
sys.exit(1 if fails else 0)
