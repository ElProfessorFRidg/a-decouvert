# Corriger une catégorie : seules les opérations cochées changent, maintenant et au prochain démarrage. Données synthétiques.
import json
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:900], flush=True)
    if not c:
        fails.append(n)


open('.tmp/rules.html', 'w').write(
    open('dist/index.html')
    .read()
    .replace(
        'selWatch();\nboot();',
        'selWatch();window.__T={adopt,render,openDetail,quickCat,applyRule,applyTri,setCat,nameKey,ruleHit,classify,tx:()=>TX,S:()=>S,add:t=>{TX.push(E.derive(t));reindex();classify(t);return t.cat},start(L,s){demo=false;onbShown=true;adopt({TX:L,S:{...S,...s}});render()}};boot();',
        1,
    )
)


def op(i, lbl, cat='shopping', amt=-1200, **k):
    return {'id': i, 'src': 'import', 'lbl': lbl, 'amt': amt, 'bd': '2026-03-0' + str(1 + int(i[1:]) % 9), 'd': '2026-03-0' + str(1 + int(i[1:]) % 9) + 'T12:00', 'cat': cat, 'csrc': 'mémoire', 'conf': 0.95, **k}


OPS = [
    op('a1', 'CB GRANDZ VLIMO LYON 12', 'divers'),
    op('a2', 'CB GRANDZ VLIMO PARIS', 'divers'),
    op('a3', 'CB GRANDZ VLIMO', 'divers'),
    op('a4', 'CB GRANDZ KRELL', 'divers'),
    op('a5', 'CB ZORBA', 'divers'),
    op('a6', 'CB ZORBARIUM', 'divers'),
]
CATS = "Object.fromEntries(__T.tx().map(t => [t.id, t.cat]))"
SHEET = "document.getElementById('sheet').innerHTML && document.getElementById('sheet').textContent"
RESTART = "(() => { const o = JSON.parse(JSON.stringify({ TX: __T.tx(), S: __T.S() })); __T.adopt(o); })()"
BOXES = "[...document.querySelectorAll('#saL input')].map(i => [i.value, i.checked]).sort()"


def click(g, sel):
    g.evaluate(f"document.querySelector({json.dumps(sel)}).click()")
    g.wait_for_timeout(300)


with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    g = b.new_page(viewport={'width': 390, 'height': 844}, locale='fr-FR')
    g.on('pageerror', lambda e: fails.append(str(e)) or print('ERREUR', e))
    g.clock.set_fixed_time('2026-03-10T10:00:00')
    g.goto(TMP_URL + '/rules.html')
    g.wait_for_function("window.__T && !document.getElementById('boot')")
    start = lambda L, s={}: g.evaluate('([L, s]) => __T.start(L, s)', [L, {'memN': {}, 'memP': {}, 'mem': {}, 'rules': [], **s}])

    start(OPS)
    g.evaluate("(__T.openDetail('a1'), __T.quickCat('courses'))")
    g.wait_for_timeout(300)
    ok('même nom coché, nom proche décoché', g.evaluate(BOXES) == [['a2', True], ['a3', True], ['a4', False]], g.evaluate(BOXES))
    c = g.evaluate(CATS)
    ok('rien ne change avant de confirmer', c['a1'] == 'courses' and c['a2'] == c['a3'] == 'divers', c)
    g.evaluate("document.querySelector('#saL input[value=a3]').click()")
    ok('le bouton compte les cochées', g.evaluate("document.getElementById('saOk').textContent") == 'Changer aussi (1)')
    click(g, '#saOk')
    want = {'a1': 'courses', 'a2': 'courses', 'a3': 'divers', 'a4': 'divers', 'a5': 'divers', 'a6': 'divers'}
    ok('seule la cochée change', g.evaluate(CATS) == want, g.evaluate(CATS))
    g.evaluate(RESTART)
    ok('pareil au redémarrage', g.evaluate(CATS) == want, g.evaluate(CATS))
    ok('le même nom, plus tard, est reconnu', g.evaluate("o => __T.add(o)", op('a7', 'CB GRANDZ VLIMO NICE', csrc='')) == 'courses')
    n = g.evaluate("o => (__T.add(o), __T.tx().find(t => t.id === 'a8'))", op('a8', 'CB GRANDZ PLOUM', csrc=''))
    ok('un nom proche est seulement proposé', n['cat'] == 'a_classer' and n['sugCat'] == 'courses', n)

    start(OPS)
    g.evaluate("(__T.openDetail('a1'), __T.quickCat('courses'))")
    g.wait_for_timeout(300)
    click(g, '#sheet .sfoot [data-close]')
    g.evaluate(RESTART)
    ok('« Juste celle-ci » tient au redémarrage', g.evaluate(CATS) == {**want, 'a2': 'divers'}, g.evaluate(CATS))

    start(OPS)
    g.evaluate("(__T.openDetail('a5'), __T.applyRule({ m: 'zorba', c: 'resto', s: '-' }))")
    g.wait_for_timeout(300)
    ok('une règle cherche des mots entiers', g.evaluate(BOXES) == [['a5', True]], g.evaluate(BOXES))
    ok('pas de règle avant de confirmer', g.evaluate('__T.S().rules.length') == 0)
    g.evaluate("document.querySelector('#saL input').click()")
    ok('rien de coché : bouton éteint', g.evaluate("document.getElementById('saOk').disabled"))
    g.evaluate("document.getElementById('saAll').click()")
    click(g, '#saOk')
    g.evaluate(RESTART)
    c = g.evaluate(CATS)
    ok('règle créée, le reste ne bouge pas', c['a5'] == 'resto' and [c[k] for k in ('a1', 'a4', 'a6')] == ['divers'] * 3 and g.evaluate('__T.S().rules.length') == 1, c)

    tri = [op('a%d' % i, 'CB GRANDZ VLIMO', 'a_classer', csrc='aucun', conf=0) for i in (1, 2, 3)] + [op('a4', 'CB GRANDZ KRELL', 'a_classer', csrc='aucun', conf=0)]
    start(tri)
    g.evaluate("location.hash = '#trier'")
    g.wait_for_timeout(400)
    ok('une carte par nom', g.evaluate("document.querySelectorAll('.tc').length") == 2)
    g.evaluate("__T.applyTri(__T.tx()[0], 'courses')")
    g.wait_for_timeout(300)
    g.evaluate("document.querySelector('#saL input[value=a2]').click()")
    click(g, '#saOk')
    c = g.evaluate(CATS)
    ok('au tri aussi, une case par opération', c == {'a1': 'courses', 'a2': 'a_classer', 'a3': 'courses', 'a4': 'a_classer'}, c)
    g.evaluate(RESTART)
    ok('la décochée reste à trier', g.evaluate(CATS) == c, g.evaluate(CATS))
    g.wait_for_timeout(300)
    g.evaluate("[...document.querySelectorAll('.toast button, #toast button')].pop().click()")
    g.wait_for_timeout(200)

    big = [op('a%d' % i, 'CB MAGASIN %s' % chr(65 + i % 26) * 3, 'divers') for i in range(1, 8000)]
    start(big)
    ms = g.evaluate("(() => { const a = Date.now, t = performance.now(); __T.openDetail('a1'); __T.quickCat('courses'); return performance.now() - t; })()")
    print('correction avec 8 000 opérations :', round(ms), 'ms')
    b.close()

print('ÉCHECS :', fails) if fails else print('tout est bon')
sys.exit(1 if fails else 0)
