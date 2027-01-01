# La carte des dépenses : où, combien, et les gestes. Plans est simulé, données synthétiques.
import re
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, billet, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:500], flush=True)
    if not c:
        fails.append(n)


NOW = "const D0=Date,N0=+new D0(2026,9,18,12);window.Date=class extends D0{constructor(...a){a.length?super(...a):super(N0)}static now(){return N0}}"
PHONE = """window.sent=[];window.nativeUsable=async()=>{};window.nativeVault=window.nativeClaude={linked:false,address:''};
const pic=()=>{const c=document.createElement('canvas');c.width=c.height=8;const g=c.getContext('2d');g.fillStyle='#8c8';g.fillRect(0,0,8,8);return c.toDataURL('image/jpeg').split(',')[1]};
window.nativeApp={version:'1',build:'1',system:'18.5',can:n=>['live','place','go','map'].includes(n),check:async()=>({}),restart(){},copy(){},
tell:async(a,v)=>{sent.push([a,JSON.parse(JSON.stringify(v??null))]);if(a==='map'){if(window.cut)throw new Error('coupé');return{image:pic(),x:v.x,y:v.y,w:v.w,h:v.h}}if(a==='arrivals')return{items:[]};if(a==='place')return{allowed:'toujours'};return{saved:true,allowed:true}}};
localStorage.setItem('budget-perso-iphone',JSON.stringify({live:true}));"""
# Deux commerces à 600 m l'un de l'autre à Lille, un à Marseille, une ville lue dans le relevé, une ligne sans lieu.
DATA = """TX=[];const t=(id,d,lbl,amt,cat,geo)=>TX.push(E.derive({id,src:'manuel',acct:'x',lbl,amt,ud:d,created:1,cat,userCat:true,csrc:'toi',conf:1,...(geo&&{geo})}));
const L=(lat,lon,city='Lille',r=10)=>({lat,lon,r,city});
t('a1','2026-10-05T18:30','LIDL',-3000,'courses',L(50.6400,3.0600));t('a2','2026-10-12T18:40','LIDL',-2000,'courses',L(50.6402,3.0603));
t('b1','2026-10-10T21:15','KEBAB DU NORD',-900,'fastfood',L(50.6345,3.0600));
t('c1','2026-09-20T12:00','PLAGE BAR',-1500,'bar',L(43.2965,5.3698,'Marseille'));
t('v1','2026-10-11T10:00','CARTE ZARA ROUBAIX',-2500,'vetements');
t('n1','2026-10-09T10:00','XQZT',-700,'fastfood');
t('r1','2026-10-01T10:00','VIR SALAIRE',90000,'rev_job');t('x1','2026-10-02T10:00','VIR LIVRET',-9900,'epargne',L(50.6,3));
demo=false;onbShown=true;S.onbSteps=ONB_STEPS.slice();S.vannes='non';S.accounts=[{id:'x',name:'Compte'}];reindex();location.hash='#carte';render()"""


def ouvrir(b, html, extra='', w=390, h=844, **k):
    open('.tmp/carte.html', 'w').write(html.replace('selWatch();\nboot();', 'selWatch();window.__T=x=>eval(x);\nboot();', 1))
    pg = b.new_context(viewport={'width': w, 'height': h}, locale='fr-FR', timezone_id='Europe/Paris', reduced_motion='reduce', **k).new_page()
    pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    pg.on('request', lambda r: r.url.startswith('http') and pg.errs.append(r.url))
    pg.add_init_script(NOW + ';' + extra)
    pg.goto(TMP_URL + '/carte.html')
    pg.wait_for_function("window.__T&&!document.getElementById('boot')")
    pg.set_default_timeout(5000)
    pg.T = lambda x: pg.evaluate('x=>window.__T(x)', x)
    pg.T(DATA)
    pg.wait_for_timeout(400)
    return pg


with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    pg = ouvrir(b, classique(), has_touch=True)
    T, W = pg.T, pg.wait_for_timeout
    txt = lambda s: re.sub(r'\s+', ' ', pg.inner_text(s))
    pins = lambda: pg.evaluate("[...document.querySelectorAll('.mapp button')].map(b=>b.innerText.replace(/\\s+/g,' ').trim())")
    P = {x['name']: x for x in T("MAP.P.map(p=>({name:p.name,v:p.v,n:p.L.length,rough:!!p.rough}))")}
    ok('chaque endroit a son total, passages réunis', P['Lidl']['v'] == 5000 and P['Lidl']['n'] == 2 and any(k.startswith('Kebab') and x['v'] == 900 for k, x in P.items()), P)
    ok('sans position, la ville écrite dans le relevé', P.get('Roubaix', {}).get('rough') and P['Roubaix']['v'] == 2500, P)
    ok('ni virement vers un livret, ni salaire', len(P) == 3 and '84 € à 3 endroits' in txt('#mapL'), (P, txt('#mapL')))
    ok('ce qui n’a pas de lieu est dit', '7 € sans lieu' in txt('#mapL'), txt('#mapL'))
    ok('deux voisins partagent une étiquette, la ville a la sienne', pins() == ['Lille 59 € 2', 'Roubaix 25 €'], pins())
    colors = T("(()=>{const c=document.querySelector('#mapB canvas'),d=c.getContext('2d').getImageData(4,4,1,1).data;return [...d]})()")
    ok('le fond est dessiné', colors[3] == 255 and max(colors[:3]) > 90, colors)

    pg.click('[data-mspan="90"]')
    W(150)
    ok('sur trois mois, Marseille s’ajoute', any(x == 'Marseille' for x in T("MAP.P.map(p=>p.town)")), T('MAP.P.length'))
    ok('mais la carte s’ouvre là où part l’argent', not any('15 €' in x for x in pins()), pins())
    pg.click('[data-mz="0"]')
    W(150)
    ok('et tout se voit d’un appui', 'Marseille 15 €' in pins(), pins())
    ok('de loin, une étiquette qui couvre plusieurs villes le dit', 'Vers Lille 84 € 3' in pins(), pins())
    pile = T("MAP.C.map(c=>[c.v,c.P.length,c.l,c.b]).find(c=>c[1]>1)")
    ok('de loin, Lille tient en une étiquette', pile and pile[1] >= 2, T("MAP.C.map(c=>[c.v,c.P.length])"))
    B = pg.locator('#mapB').bounding_box()
    k = T('MAP.k')
    pg.mouse.click(B['x'] + pile[2], B['y'] + pile[3] - 18)
    W(150)
    ok('la toucher zoome dedans', T('MAP.k') > k * 3 and not T('MAP.key'), (k, T('MAP.k')))
    for _ in range(3):
        c = T("(c=>[c.l,c.b,c.P.length])(MAP.C.find(c=>c.P.some(p=>p.name==='Lidl')))")
        pg.mouse.click(B['x'] + c[0], B['y'] + c[1] - 18)
        W(200)
        if c[2] == 1:
            break
    ok('toucher une épingle montre ses opérations, avec le jour et l’heure', 'Lidl' in txt('.maph') and '50 €' in txt('.maph') and 'Lundi 12 octobre' in txt('#mapL') and '18:40' in txt('#mapL'), txt('#mapL'))
    ok('de près, l’étiquette dit le commerce', any(x.startswith('Lidl 50 €') for x in pins()), pins())
    ok('ce qu’il y a à côté est proposé, avec la distance', 'À côté' in txt('#mapL') and re.search(r'Kebab.*à 6\d0 m', txt('#mapL')), txt('#mapL'))
    pg.click('#mapL .tx')
    W(300)
    ok('une opération s’ouvre', T('detId') == 'a2', T('detId'))
    T('closeDetail(true)')
    W(300)
    pg.click('[data-mx]')
    W(300)
    ok('fermé, la liste suit ce que la carte montre', re.search(r'à \d endroits? ici', txt('#mapL')) and 'Marseille' not in txt('#mapL'), txt('#mapL'))
    pg.click('[data-mz="0"]')
    W(300)
    pg.click('[data-mz="0"]')
    W(300)
    ok('et on revient à tous les endroits', '99 € à 4 endroits' in txt('#mapL') and 'ici' not in txt('#mapL h3'), txt('#mapL'))
    pg.click('[data-mp] >> nth=1')
    W(150)
    ok('la liste mène à la carte', T('MAP.key') != '' and T("(p=>Math.abs(p.x-MAP.x)<1e-9)(MAP.P.find(p=>p.key===MAP.key))"))

    # Un même élément tant que l'étiquette existe : c'est ce qui rend le glissé fluide
    ok('glisser déplace les étiquettes sans les refaire', T("(()=>{const e=document.querySelector('.mapp button'),t=e.style.transform;MAP.x+=9/MAP.k;mapPaint();return e.isConnected&&e.style.transform!==t})()"))
    over = T("""(()=>{let bad=0;const was={x:MAP.x,y:MAP.y,k:MAP.k};for(let z=9;z<19;z+=.25){Object.assign(MAP,{x:MAP.P[0].x,y:MAP.P[0].y,k:2**(z+8)});mapPaint();
      const R=[...document.querySelectorAll('.mapp button')].map(b=>b.getBoundingClientRect());
      R.forEach((a,i)=>R.slice(i+1).forEach(b=>{if(a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1)bad++}))}Object.assign(MAP,was);mapPaint();return bad})()""")
    ok('aucune étiquette n’en cache une autre, à toute échelle', over == 0, over)

    # Des montants longs, des voisins en nombre : c'est là que les étiquettes s'élargissent
    over = T("""(()=>{const P=[[0,0,15000],[1,0,12990],[2,.3,129900],[3,0,4500],[.5,1,98000],[1.5,1.2,870],[2.6,1,23000],[0,.1,900]].map(([x,y,v],i)=>({key:'k'+i,name:'Commerce '+i,town:'Ville '+i,x:.5+x/1e4,y:.35+y/1e4,v,g:'courses'})),sum=P.reduce((a,p)=>a+p.v,0);let bad=0;
      for(let z=9;z<19;z+=.25)for(const key of ['','k3']){const k=2**(z+8),C=mapHeap(P,k,key),R=C.map(c=>[c.x*k-c.w/2,c.y*k-36,c.x*k+c.w/2,c.y*k]);
      if(C.reduce((a,c)=>a+c.v,0)!==sum||C.reduce((a,c)=>a+c.P.length,0)!==P.length||key&&C[0].key!==key)bad+=100;
      R.forEach((a,i)=>R.slice(i+1).forEach(b=>{if(a[0]<b[2]-1&&a[2]>b[0]+1&&a[1]<b[3]-1&&a[3]>b[1]+1)bad++}))}return bad})()""")
    ok('même avec de gros montants, sans rien perdre du total', over == 0, over)

    near = T("mapHeap([['Loin',0,130],['Lille',.3,80],['Lille',.4,80]].map(([town,x,v],i)=>({key:'k'+i,name:'C'+i,town,x:.5+x/1e5,y:.35,v:v*100,g:'courses'})),2**18,'').map(c=>c.n)")
    ok('un groupe porte le nom de la ville où part le plus d’argent', near == ['Vers Lille'], near)

    # Les gestes
    at = T('[MAP.x,MAP.y]')
    cx, cy = B['x'] + 180, B['y'] + 150
    pg.mouse.move(cx, cy); pg.mouse.down(); pg.mouse.move(cx - 60, cy + 30, steps=5); pg.mouse.up()
    W(100)
    now = T('[MAP.x,MAP.y,MAP.k]')
    ok('la carte suit le doigt au pixel', abs((now[0] - at[0]) * now[2] - 60) < 1 and abs((at[1] - now[1]) * now[2] - 30) < 1, (at, now))
    ok('sans changer d’écran ni de choix', T('view') == 'carte' and T('MAP.key') != '')
    fire = """(L=>{const b=document.getElementById('mapB'),r=b.getBoundingClientRect();b.setPointerCapture=()=>{};
      L.forEach(([t,id,x,y])=>b.dispatchEvent(new PointerEvent('pointer'+t,{pointerId:id,clientX:r.left+x,clientY:r.top+y,bubbles:true,pointerType:'touch'})))})"""
    k = T('MAP.k')
    pg.evaluate(fire + "([['down',1,150,150],['down',2,200,150],['move',1,125,150],['move',2,225,150],['up',1,125,150],['up',2,225,150]])")
    W(100)
    ok('pincer agrandit d’autant', abs(T('MAP.k') / k - 2) < 0.01, (k, T('MAP.k')))
    pg.evaluate(fire + "([['down',1,20,200],['cancel',1,20,200]])")
    k = T('MAP.k')
    for _ in range(40):
        T("document.querySelector('[data-mz=\"-1\"]').click()")
    ok('le monde entier au plus loin', T('MAP.k') == T("$('mapB').clientWidth"), T('MAP.k'))
    ok('cibles assez grandes', pg.evaluate("[...document.querySelectorAll('.mapz button')].every(b=>b.getBoundingClientRect().width>=44)"))
    if ENG == 'chromium':
        s = pg.context.new_cdp_session(pg)
        T("scrollTo(0,0);1")
        W(100)
        s.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': 300, 'y': cy}]})
        for x in range(280, 60, -40):
            s.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x, 'y': cy}]})
        s.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        W(500)
        ok('glisser sur la carte ne change pas d’onglet', T('view') == 'carte', T('view'))
    T("""['Fnac','Paul','Zara'].forEach((n,i)=>TX.push(E.derive({id:'p'+i,src:'manuel',acct:'x',lbl:n,amt:-1000*(i+1),ud:'2026-10-13',created:1,cat:'vetements',userCat:true,csrc:'toi',conf:1,geo:{lat:48.5+i*1e-5,lon:2.5,r:5,city:'Évry'}})));reindex();render();mapOpenPin({P:MAP.P.filter(p=>p.town==='Évry'),key:'z'})""")
    W(400)
    ok('même immeuble : la liste les sépare, puisque zoomer ne peut pas', '60 € à 3 endroits ici' in txt('#mapL') and all(n in txt('#mapL') for n in ('Fnac', 'Paul', 'Zara')), txt('#mapL'))
    T("TX=TX.filter(t=>t.id==='n1');reindex();render()")
    ok('rien à montrer : une ligne, pas de carte vide', 'Aucun lieu' in txt('#mapL') and not pg.is_visible('#mapB'))
    ok('aucune erreur, rien sur internet', not pg.errs, pg.errs[:3])

    for nom, extra in [('Classique', PHONE), ('Billet', PHONE)]:
        pg = ouvrir(b, billet() if nom == 'Billet' else classique(), extra, w=320, h=568)
        T, W = pg.T, pg.wait_for_timeout
        pg.wait_for_function("[...document.querySelectorAll('#mapB img')].some(i=>!i.hidden)")
        ask = [x[1] for x in pg.evaluate('sent') if x[0] == 'map']
        ok(f'{nom} : Plans reçoit une zone, jamais un paiement', len(ask) == 1 and set(ask[0]) == {'x', 'y', 'w', 'h', 'width', 'height', 'dark'}, ask)
        gap = pg.evaluate("""()=>{const b=document.getElementById('mapB').getBoundingClientRect(),i=document.querySelector('#mapB img:not([hidden])').getBoundingClientRect();return [i.left<=b.left,i.top<=b.top,i.right>=b.right,i.bottom>=b.bottom]}""")
        ok(f'{nom} : la photo couvre la carte', all(gap), gap)
        far = T("(s=>[Math.abs(s.w*s.k/(s.h*s.k)-document.querySelector('#mapB').clientWidth/document.querySelector('#mapB').clientHeight)])(MAP.shot)")
        ok(f'{nom} : à la bonne forme', far[0] < 0.01, far)
        W(1100)
        n = lambda: len([x for x in pg.evaluate('sent') if x[0] == 'map'])
        T("window.__a={x:MAP.x,y:MAP.y,k:MAP.k};mapTo({x:MAP.x,y:MAP.y,k:MAP.k*4});1")
        W(1100)
        had = n()
        T('mapTo(window.__a);1')
        W(1100)
        ok(f'{nom} : revenir ne redemande pas la photo', n() == had and T('MAP.shot&&Math.abs(MAP.shot.k/MAP.k-1)<.4'), (had, n()))
        T('mapTo({x:MAP.x,y:MAP.y,k:MAP.k/4});1')
        W(60)
        ok(f'{nom} : en dézoomant, une vue large est déjà là', T('!!MAP.shot'))
        T('mapTo(window.__a);1')
        W(900)
        pg.evaluate("window.cut=true")
        T("document.querySelector('[data-mz=\"-1\"]').click()")
        W(500)
        ok(f'{nom} : réseau coupé, rien ne casse', not pg.errs and T('MAP.C.length') > 0, pg.errs)
        ok(f'{nom} : retenir le lieu est proposé', pg.is_visible('[data-mplace]'))
        pg.click('[data-mplace]')
        W(200)
        ok(f'{nom} : un appui l’allume', T('phoneSet.place') and ['place', {'on': True, 'ask': True}] in pg.evaluate('sent') and not pg.query_selector('[data-mplace]'))
        ok(f'{nom} : rien ne dépasse', pg.evaluate('document.documentElement.scrollWidth') <= 320)
        ok(f'{nom} : aucune erreur', not pg.errs, pg.errs[:3])
    b.close()
print('ÉCHECS :', fails if fails else 'aucun')
sys.exit(1 if fails else 0)
