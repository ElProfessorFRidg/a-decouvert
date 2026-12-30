# Glisser pour changer de mois et d'écran : le voisin suit le doigt, puis se pose sans sauter. Données inventées.
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:500], flush=True)
    if not c:
        fails.append(n)


open('.tmp/glisse.html', 'w').write(classique().replace('selWatch();\nboot();', "selWatch();window.__T=x=>eval(x);Object.defineProperty(navigator,'maxTouchPoints',{value:5});\nboot();", 1))
SEED = r"""(async()=>{const T=x=>window.__T(x);const L=[];let id=0;
const day=n=>{const d=new Date();d.setDate(d.getDate()-n);const p=x=>String(x).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())};
const add=(n,h,l,c,a)=>L.push({id:'c'+(++id),d:day(n)+'T'+String(h).padStart(2,'0')+':1'+(id%10),bd:day(n),lbl:l,cat:c,amt:-a,conf:1,ok:true});
for(let n=1;n<150;n++){if(n%3===0)add(n,19,'KFC LILLE','fastfood',900+n*7%500);if(n%4===0){add(n,21,'LE COMPTOIR','bar',800+n%300);add(n,23,'LE COMPTOIR','bar',750)}if(n%5===0)add(n,2,'UBER TRIP','vtc',1100+n);if(n%7===0)add(n,15,'ZARA LILLE','vetements',3200+n*11);if(n%7===2)add(n,18,'CARREFOUR CITY','courses',1600+n);if(n%9===0)add(n,20,'UBER EATS','livraison',1900)}
for(let m=0;m<5;m++){add(m*30+3,6,'NETFLIX.COM','abo_video',1399);L.push({id:'p'+m,d:day(m*30+9)+'T09:00',bd:day(m*30+9),lbl:'VIREMENT SALAIRE BOULOT',cat:'rev_job',amt:92000,conf:1,ok:true})}
window.__L=L;T('demo=false;onbShown=true;S.wiped=true;S.vannes="trash";S.taux=1100;S.bal={amt:3000,at:dkey(new Date())};closeSheet(true)');T('TX=window.__L.sort((a,b)=>a.d<b.d?1:-1)');await T('save(true)');T('render()')})()"""
# Un doigt : `a` puis `b` en x, `dy` de dérive, sans le lever si `keep` ; `slow` s'arrête avant de le lever
TOUCH = r"""async([q,a,b,o])=>{const wait=n=>new Promise(r=>setTimeout(r,n));let e=q?document.querySelector(q):null,y=o.y||420;
if(e){e.scrollIntoView({block:'center'});y=e.getBoundingClientRect().top+Math.min(60,e.offsetHeight/2)}
e=document.elementFromPoint(a,y);let stopped=0;const f=window.__f=(k,x,yy)=>{const v=new Event(k,{bubbles:true,cancelable:true});v.touches=/end|cancel/.test(k)?[]:[{clientX:x,clientY:yy}];e.dispatchEvent(v);if(k==='touchmove')stopped=v.defaultPrevented};
f('touchstart',a,y);for(let i=1;i<=10;i++){f('touchmove',a+(b-a)*i/10,y+(o.dy||0)*(i/10)**2);await wait(12)}
if(o.keep)return stopped;if(o.slow)await wait(150);f(o.cancel?'touchcancel':'touchend',b,y);await wait(o.wait??620);return stopped}"""
# Haut et texte des blocs : du voisin pendant le geste, puis de l'écran posé
BOX = "q=>[...document.querySelectorAll(q)].map(e=>[Math.round(e.getBoundingClientRect().top),e.innerText.replace(/\\s+/g,' ').slice(0,60)])"

with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    pg = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, locale='fr-FR').new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(TMP_URL + '/glisse.html')
    pg.wait_for_function("window.__T&&!document.getElementById('boot')")
    W = pg.wait_for_timeout
    W(400)
    pg.evaluate(SEED)
    W(700)
    T = lambda x: pg.evaluate('x=>__T(x)', x)
    T('closeSheet(true)')
    W(300)
    go = lambda a, b_, q=None, **o: pg.evaluate(TOUCH, [q, a, b_, o])
    at = lambda: T("[subView?view+'/'+subView:view,homeOff,document.querySelectorAll('[inert]').length,document.querySelectorAll('#dash').length,document.documentElement.classList.contains('swiping')].join(' ')")

    def pose(n, a, b_, peer, final, want):
        go(a, b_, keep=True)
        during = pg.evaluate(BOX, peer)
        pg.evaluate("x=>__f('touchend',x,0)", b_)
        W(620)
        ok(n, at() == want, at())
        after = pg.evaluate(BOX, final)
        ok(n + ' : se pose sans sauter', during and during[:3] == after[:3], (during[:3], after[:3]))

    pose('accueil, vers la droite : mois d’avant', 100, 330, '[inert]:not(.top) > *', '#dash > *', 'accueil -1 0 1 false')
    pose('vers la gauche : retour au mois en cours', 330, 100, '[inert]:not(.top) > *', '#dash > *', 'accueil 0 0 1 false')
    go(100, 150, slow=True)
    ok('petit glissé arrêté : rien ne change', at() == 'accueil 0 0 1 false', at())
    go(100, 330, cancel=True)
    ok('geste interrompu : rien ne change', at() == 'accueil 0 0 1 false', at())
    kept = go(100, 330, dy=70)
    ok('le pouce fait un arc : ça change quand même, sans défiler', at() == 'accueil -1 0 1 false' and kept, (at(), kept))
    go(330, 100, dy=-70)
    ok('dans l’autre sens aussi', at() == 'accueil 0 0 1 false', at())
    kept = pg.evaluate("()=>{const e=document.elementFromPoint(200,420),f=(k,x,y)=>{const v=new Event(k,{bubbles:true,cancelable:true});v.touches=k==='touchend'?[]:[{clientX:x,clientY:y}];e.dispatchEvent(v);return v.defaultPrevented};f('touchstart',200,420);const r=[1,2,3,4].map(i=>f('touchmove',200+i*6,420-i*30));f('touchend');return r.some(Boolean)}")
    ok('défilement : laissé à la page', at() == 'accueil 0 0 1 false' and not kept, (at(), kept))
    go(150, 200)
    ok('coup de doigt court et rapide : change', at() == 'accueil -1 0 1 false', at())
    go(100, 300, wait=0)
    go(100, 300)
    ok('deux gestes à la suite : deux mois', at() == 'accueil -3 0 1 false', at())
    pg.click('[data-mo="1"]')
    W(650)
    ok('la flèche avance d’un mois', at() == 'accueil -2 0 1 false', at())
    T('homeOff=0;render()')
    T("S.home='avant';render()")
    go(120, 300, '#daily')
    ok('sur la courbe des jours : pas de changement', at() == 'accueil 0 0 1 false', at())
    T("S.home='';render()")
    T('scrollTo(0,0)')
    pose('mois en cours, vers la gauche : Opérations', 330, 100, '#v-operations[inert] .tx', '#v-operations .tx', 'operations 0 0 1 false')
    go(330, 100)
    go(330, 100)
    ok('puis Analyse, puis Plus', at() == 'plus 0 0 1 false', at())
    go(330, 100)
    ok('au bout : rien', at() == 'plus 0 0 1 false', at())
    ok('la barre du bas suit', pg.evaluate("document.querySelector('.bnav [aria-current=page]').getAttribute('href')") == '#plus')

    T("location.hash='calendrier'")
    W(300)
    m = lambda: pg.inner_text('.calc h2')
    m0 = m()
    go(100, 330, '.calc h2')
    ok('calendrier : mois d’avant', m() != m0 and at().startswith('calendrier'), (m0, m(), at()))
    pg.click('[data-cm="1"]')
    W(650)
    ok('calendrier : la flèche revient', m() == m0, m())
    T('scrollTo(0,0)')
    go(5, 260)
    ok('depuis le bord : écran d’avant', at() == 'plus 0 0 1 false', at())

    T("location.hash='reglages'")
    W(250)
    T("location.hash='reglages/argent'")
    W(250)
    pg.evaluate("()=>{document.querySelector('#v-reglages input').value='123'}")
    go(100, 150, y=700, slow=True)
    ok('retour annulé : ce qui est écrit reste', pg.evaluate("document.querySelector('#v-reglages input').value") == '123' and at().startswith('reglages/argent'), at())
    pose('sous-réglage : retour aux Réglages', 60, 330, '[inert]:not(.top) > *', '#v-reglages > *', 'reglages 0 0 1 false')
    T("location.hash='reglages/argent'")
    W(150)
    mid = pg.evaluate("[document.querySelectorAll('.swpaper').length,document.querySelectorAll('#main > .view:not([hidden])').length]")
    W(700)
    ok('ouvrir un écran : il glisse par-dessus', mid == [1, 2] and at().startswith('reglages/argent') and at().endswith('0 1 false'), (mid, at()))
    pg.click('#back')
    W(700)
    ok('bouton retour', at() == 'reglages 0 0 1 false', at())
    ok('titre remis', pg.inner_text('#title') == 'Réglages' and pg.evaluate("getComputedStyle(document.getElementById('title')).opacity") == '1', pg.inner_text('#title'))
    for a, to, x0, x1, n in (('operations', 'accueil', 60, 385, 'Opérations vers Accueil'), ('accueil', 'operations', 330, 5, 'Accueil vers Opérations'), ('plus', 'analyse', 60, 385, 'Plus vers Analyse')):
        for ya, yb in ((0, 0), (700, 0), (0, 700), (600, 900)):
            T(f"goNow('{to}')")
            T(f"scrollTo(0,{yb})")
            T(f"goNow('{a}')")
            T(f"scrollTo(0,{ya})")
            W(120)
            go(x0, x1, keep=True)
            side = pg.evaluate(BOX, f'#v-{to} :is(b,button,h2,h3,a)')
            shown = [r for r in side if 0 <= r[0] < 800 and r[1]]
            pg.evaluate("x=>__f('touchend',x,0)", x1)
            W(700)
            after = [r for r in pg.evaluate(BOX, f'#v-{to} :is(b,button,h2,h3,a)') if 0 <= r[0] < 800 and r[1]]
            ok(f'{n}, défilés de {ya} et {yb} : rempli pendant le geste, rien ne bouge en se posant', len(shown) > 3 and len(shown) == len(after) and all(abs(p[0] - q[0]) < 3 and p[1] == q[1] for p, q in zip(shown, after)), (len(shown), [z for z in zip(shown, after) if z[0] != z[1]][:3]))
    T("goNow('accueil')")
    T('scrollTo(0,0)')
    W(400)
    tr = "[document.getElementById('dash').style.transform,document.querySelectorAll('[inert]').length].join()"
    go(120, 260, keep=True)
    a = pg.evaluate(tr)
    T("$('dash').dataset.mark=1;$('dash').firstElementChild.dataset.mark=1;renderDash();render()")
    W(1500)
    ok('doigt immobile : l’écran reste où il est, même si une réponse arrive', pg.evaluate(tr) == a and '(1' in a and T("!!$('dash').firstElementChild.dataset.mark"), (a, pg.evaluate(tr)))
    pg.evaluate("x=>__f('touchend',x,0)", 260)
    W(700)
    ok('puis se redessine une fois lâché', T("!$('dash').firstElementChild?.dataset.mark") and pg.evaluate("document.querySelectorAll('[inert]').length") == 0)
    go(120, 240, keep=True)
    go(120, 330)
    W(300)
    ok('fin de geste perdue : le suivant marche', pg.evaluate("document.querySelectorAll('[inert]').length") == 0 and not T("document.documentElement.classList.contains('swiping')"), at())
    pg.evaluate("()=>{const m=window.matchMedia.bind(window);window.matchMedia=q=>/reduced-motion/.test(q)?{matches:true}:m(q)}")
    T("location.hash='budgets'")
    W(60)
    ok('mouvement réduit : un fondu', T("+getComputedStyle($('main')).opacity<1&&!document.querySelector('.swpaper')"))
    W(300)
    ok('aucune erreur', not errs, errs)
    b.close()

print('ÉCHECS :', fails or 'aucun')
sys.exit(1 if fails else 0)
