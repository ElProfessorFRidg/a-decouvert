# La phrase du haut : toujours deux lignes, le reste de l'accueil ne bouge pas d'un pixel, même avec
# un nom de commerce interminable, un petit écran ou une phrase trop longue de Claude.
# Données synthétiques.
import json
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'chromium'
SHOT = sys.argv[2] if len(sys.argv) > 2 else ''
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:900], flush=True)
    if not c:
        fails.append(n)


open('.tmp/deux.html', 'w').write(classique().replace('selWatch();\nboot();', 'selWatch();window.__T=x=>eval(x);\nboot();', 1))
SEED = """() => {
  const L = []; let i = 0;
  const add = (d, h, lbl, amt, cat) => L.push({ id: 'q' + i++, src: 'import', lbl, amt, bd: d, ud: d + 'T' + h, d: d + 'T' + h, acct: 'A', cat, conf: 1, csrc: 'toi', userCat: true });
  for (let n = 1; n < 20; n++) { const d = '2026-11-' + String(n).padStart(2, '0'); add(d, '12:30', 'CB LIDL', -1200, 'courses'); if (n % 2) add(d, '23:10', 'CB LA PETITE AUBERGE DU VIEUX PORT DE SAINT BARTHELEMY', -1850, 'bar'); if (n % 3) add(d, '21:40', 'CB MCDO', -1190, 'fastfood'); }
  window.__L = L;
  return __T(`(()=>{demo=false;onbShown=true;TX=__L;S={...JSON.parse(JSON.stringify(DEF)),wiped:true,vannes:'hard',onbSteps:ONB_STEPS.slice()};reindex();location.hash='#accueil';render()})()`);
}"""
LINES = """window.__n=b=>{const r=document.createRange();r.selectNodeContents(b);return new Set([...r.getClientRects()].filter(x=>x.width>1).map(x=>Math.round(x.top))).size}"""
LONG = "Ceci est une phrase de Claude beaucoup trop longue pour le haut de l'accueil, avec trois idées, deux virgules, un détour par la banque et toujours aucune chute au bout."

with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    for w in (430, 393, 360, 320, 1280):
        g = b.new_context(viewport={'width': w, 'height': 852}, timezone_id='Europe/Paris', reduced_motion='reduce', device_scale_factor=2).new_page()
        errs = []
        g.on('pageerror', lambda e: errs.append(str(e)))
        g.clock.install(time='2026-11-20T13:00:00+01:00')
        g.goto(TMP_URL + '/deux.html')
        g.wait_for_function("!!window.__T && !document.getElementById('boot')")
        T = lambda js: g.evaluate('js => __T(js)', js)
        g.evaluate(SEED)
        T(LINES)
        ok(f'{w} : largeur calculée = largeur réelle', abs(T("vanRoom()-document.querySelector('.front .vanne').clientWidth")) < 1.5, T("[vanRoom(),document.querySelector('.front .vanne').clientWidth]"))
        # Toutes les phrases gardées, dans les trois tons, posées dans le vrai bouton
        r = T("""(()=>{const b=document.querySelector('.front .vanne'),o={petit:0,min:99,n:0,tout:0,bad:[],perdu:[],h:new Set()};for(const lv of['hard','trash','soft']){S.vannes=lv;const P=vanPool(),K=vanFit(P);o.tout+=Object.values(P).flat().length;o.perdu.push(...Object.values(P).flat().map(x=>x[1]).filter(t=>t&&!vanTwo(t)));for(const x of Object.values(K).flat()){o.n++;vanPut(b,x[1]);o.petit+=b.style.fontSize?1:0;o.min=Math.min(o.min,parseFloat(getComputedStyle(b).fontSize));const k=__n(b);o.h.add(b.offsetHeight);if(k!==2||b.textContent.replace('\\n',' ')!==x[1])o.bad.push([k,b.textContent])}}S.vannes='hard';return JSON.stringify({...o,h:[...o.h]})})()""")
        r = json.loads(r)
        print('    ', w, r['n'], 'gardées sur', r['tout'], '-', r['petit'], 'un peu plus petites')
        ok(f'{w} : deux lignes, texte intact', r['n'] > 300 and not r['bad'], (len(r['bad']), r['bad'][:5]))
        ok(f'{w} : hauteur constante', len(r['h']) == 1, r['h'])
        ok(f'{w} : jamais sous 13 px', r['min'] >= 13, r['min'])
        ok(f'{w} : les longues restent', all('Saint Barthelemy' in x for x in r['perdu']) if w >= 390 else r['n'] > 0.85 * r['tout'], r['perdu'][:5])
        T('render()')
        y = lambda: g.evaluate("document.querySelector('.flink').getBoundingClientRect().top")
        ys, seen = {y()}, set()
        for _ in range(45):
            g.evaluate("document.querySelector('.front .vanne').click()")
            g.clock.run_for(50)
            ys.add(y())
            seen.add(g.inner_text('.front .vanne'))
        ok(f'{w} : 45 touches, le bas ne bouge pas', len(ys) == 1 and len(seen) > 25, (ys, len(seen)))
        r = T(f"[vanFit({{a:[['k',{json.dumps(LONG)}]]}}).a.length,vanFit({{a:[['k','Court.']]}}).a.length]")
        ok(f'{w} : trop longue, jamais prise', r == [0, 1], r)
        # Si l'appareil dessine le texte plus large que le calcul, la page rattrape
        g.add_style_tag(content='.front .vanne{letter-spacing:.1px!important}')
        r = T("""(()=>{const b=document.querySelector('.front .vanne'),bad=[];let n=0;for(const x of Object.values(vanFit(vanPool())).flat()){vanPut(b,x[1]);n+=b.style.fontSize?1:0;if(__n(b)!==2||b.offsetHeight!==45)bad.push([__n(b),b.offsetHeight,b.style.fontSize,x[1]])}return [n,bad]})()""")
        ok(f'{w} : texte plus large que prévu, toujours deux lignes', r[0] > 5 and not r[1], (r[0], len(r[1]), r[1][:4]))
        if SHOT:
            g.screenshot(path=f'{SHOT}/deux{w}.png')
        ok(f'{w} : aucune erreur', not errs, errs)
        g.close()
    b.close()

print('\n%d ÉCHEC' % len(fails) if fails else '\nTOUT PASSE')
sys.exit(1 if fails else 0)
