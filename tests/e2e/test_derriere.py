# Ce qui passe devant ne fait jamais défiler l'écran derrière, et l'onglet Opérations montre tout.
# De vrais doigts simulés sous Chromium ; ailleurs, l'événement est envoyé et son refus lu.
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, billet, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:500], flush=True)
    if not c:
        fails.append(n)


DATA = """TX=[];for(let i=0;i<80;i++)TX.push(E.derive({id:'o'+i,src:'import',acct:'x',lbl:'CARTE LIDL '+i,amt:-500-i,bd:'2026-0'+(1+i%8)+'-1'+(i%9),ud:'2026-0'+(1+i%8)+'-1'+(i%9)+'T12:00',created:1,cat:'courses',userCat:true,csrc:'toi',conf:1}));
demo=false;onbShown=true;S.onbSteps=ONB_STEPS.slice();S.vannes='non';S.accounts=[{id:'x',name:'Compte'}];reindex();location.hash='#operations';render()"""
LONG = "'<div class=\"sh-h\"><h2 class=\"sp\">Test</h2><button data-close>x</button></div>'+'<p>ligne</p>'.repeat(90)"
SHORT = "'<div class=\"sh-h\"><h2 class=\"sp\">Test</h2><button data-close>x</button></div><p id=\"in\">Une phrase</p><input type=\"range\" id=\"rg\">'"

with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    for nom, html in [('Classique', classique()), ('Billet', billet())]:
        open('.tmp/derriere.html', 'w').write(html.replace('selWatch();\nboot();', 'selWatch();window.__T=x=>eval(x);\nboot();', 1))
        pg = b.new_context(viewport={'width': 390, 'height': 800}, locale='fr-FR', timezone_id='Europe/Paris', reduced_motion='reduce', has_touch=True).new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(TMP_URL + '/derriere.html')
        pg.wait_for_function("window.__T&&!document.getElementById('boot')")
        pg.set_default_timeout(8000)
        T = lambda x: pg.evaluate('x=>window.__T(x)', x)
        W = pg.wait_for_timeout
        T(DATA)
        W(400)
        cdp = pg.context.new_cdp_session(pg) if ENG == 'chromium' else None

        def swipe(x, y, dy, dx=0, sheet=''):
            """Glisse, et dit si l'app a gardé le geste pour elle."""
            if cdp:
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
                for i in range(1, 9):
                    cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x + dx * i / 8, 'y': y + dy * i / 8}]})
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
                W(250)
            # Tirée vers le bas, la fenêtre a pu se fermer : elle revient pour le geste suivant
            if sheet and T('ov.hidden'):
                T(f'openSheet({sheet});1')
                W(300)
            return pg.evaluate("""([x,y,dx,dy])=>{const el=document.elementFromPoint(x,y),ev=(n,X,Y)=>{const e=new Event(n,{bubbles:true,cancelable:true});e.touches=n==='touchend'?[]:[{clientX:X,clientY:Y}];e.changedTouches=[{clientX:X,clientY:Y}];el.dispatchEvent(e);return e.defaultPrevented};
              ev('touchstart',x,y);const r=ev('touchmove',x+dx/8,y+dy/8);ev('touchend',x+dx/8,y+dy/8);return r}""", [x, y, dx, dy])

        Y = lambda: pg.evaluate('scrollY')
        T('scrollTo(0,300);1')
        W(100)
        ok(f'{nom} : l’écran, lui, défile', not swipe(200, 500, -200) and (not cdp or Y() > 350), Y())
        # L'élan du glissé s'éteint avant de mesurer
        pg.evaluate("()=>new Promise(r=>{let a=-1,n=0;const f=()=>{n=scrollY===a?n+1:0;a=scrollY;n>20?r():requestAnimationFrame(f)};f()})")
        y = Y()
        T(f"openSheet({SHORT});1")
        W(300)
        box = pg.locator('#in').bounding_box()
        kept = [swipe(200, y0, dy, sheet=SHORT) for y0, dy in [(box['y'] + 5, -300), (box['y'] + 5, 200), (80, -60), (80, 300)]]
        ok(f'{nom} : petite fenêtre et voile, rien ne bouge derrière', all(kept) and Y() == y, (kept, y, Y()))
        r = pg.locator('#rg').bounding_box()
        ok(f'{nom} : un curseur se règle encore', not swipe(r['x'] + r['width'] / 2, r['y'] + r['height'] / 2, 0, 60))
        T(f"closeSheet(true);openSheet({LONG});sheet.scrollTop=0;1")
        W(300)
        up = swipe(200, 600, -200)
        ok(f'{nom} : une longue fenêtre défile', not up and (not cdp or T('sheet.scrollTop') > 100), T('sheet.scrollTop'))
        T('sheet.scrollTop=1e6;1')
        a = swipe(200, 600, -200)
        T('sheet.scrollTop=0;1')
        c = swipe(200, 600, 60, sheet=LONG)
        ok(f'{nom} : au bout, elle ne passe pas la main', a and c and Y() == y, (a, c, y, Y()))
        T('closeSheet(true);1')
        # N'importe quoi de fixe, même inconnu de l'app
        pg.evaluate("document.body.insertAdjacentHTML('beforeend','<div id=\"zz\" style=\"position:fixed;inset:0;z-index:999;background:#fff\">x</div>')")
        ok(f'{nom} : même une fenêtre à venir', swipe(200, 400, -200) and Y() == y, (y, Y()))
        if cdp:
            pg.mouse.move(200, 400)
            pg.mouse.wheel(0, 300)
            W(200)
            ok(f'{nom} : ni à la molette', Y() == y, (y, Y()))
        pg.evaluate("document.getElementById('zz').remove()")
        ok(f'{nom} : fermé, l’écran défile à nouveau', not swipe(200, 500, -100))

        # L'onglet
        for way in ["F.status='new'", "F.q='zzz';$('q').value='zzz'"]:
            T(f"{way};renderTx();1")
            W(100)
            T("document.querySelector('.bnav a[href=\"#operations\"]').click()")
            W(200)
            ok(f'{nom} : toucher Opérations montre tout ({way[:8]})', T("!activeF()&&!F.q&&!$('q').value") and pg.locator('#list .tx').count() > 5 and not pg.query_selector('#chips [data-q="reset"]'), T('JSON.stringify(F)'))
        T("F.status='new';renderTx();phoneGo('operations',true)")
        W(200)
        ok(f'{nom} : la barre de l’iPhone aussi', T('!activeF()'))
        T("location.hash='#reglages';1")
        W(300)
        T("F.type='out';location.hash='#operations';1")
        W(300)
        ok(f'{nom} : un lien vers une liste filtrée la garde', T("F.type") == 'out')
        ok(f'{nom} : aucune erreur', not errs, errs[:3])
        pg.close()
    b.close()
print('ÉCHECS :', fails or 'aucun')
sys.exit(1 if fails else 0)
