# Cartes à partager : rien ne déborde, les chiffres sont ceux des opérations, et ce qu'on cache n'est plus dans l'image. Données inventées.
import re
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:700], flush=True)
    if not c:
        fails.append(n)


open('.tmp/cartes.html', 'w').write(classique().replace('selWatch();\nboot();', 'selWatch();window.__T=x=>eval(x);\nboot();', 1))
SEED = r"""(async()=>{const T=x=>window.__T(x);const L=[];let id=0;
const day=n=>{const d=new Date();d.setDate(d.getDate()-n);const p=x=>String(x).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())};
const add=(n,h,l,c,a)=>L.push({id:'c'+(++id),d:day(n)+'T'+String(h).padStart(2,'0')+':1'+(id%10),bd:day(n),lbl:l,cat:c,amt:-a,conf:1,ok:true});
for(let n=1;n<150;n++){if(n%3===0)add(n,19,'KFC LILLE','fastfood',900+n*7%500);if(n%4===0){add(n,21,'LE COMPTOIR','bar',800+n%300);add(n,23,'LE COMPTOIR','bar',750)}if(n%5===0)add(n,2,'UBER TRIP','vtc',1100+n);if(n%7===0)add(n,15,'ZARA LILLE','vetements',3200+n*11);if(n%7===2)add(n,18,'CARREFOUR CITY','courses',1600+n);if(n%9===0)add(n,20,'UBER EATS','livraison',1900)}
for(let m=0;m<5;m++){add(m*30+3,6,'NETFLIX.COM','abo_video',1399);L.push({id:'p'+m,d:day(m*30+9)+'T09:00',bd:day(m*30+9),lbl:'VIREMENT SALAIRE BOULOT',cat:'rev_job',amt:92000,conf:1,ok:true})}
window.__L=L;T('demo=false;onbShown=true;S.wiped=true;S.vannes="trash";S.taux=1100;S.bal={amt:3000,at:dkey(new Date())};closeSheet(true)');T('TX=window.__L.sort((a,b)=>a.d<b.d?1:-1)');await T('save(true)');T('render()')})()"""
# Tout ce qui s'écrit ou se remplit dans l'image, à sa vraie place
SPY = r"""()=>{window.__W=[];const P=CanvasRenderingContext2D.prototype,f=P.fillText;P.fillText=function(t,x,y){
 if(this.canvas.id==='cdV'){const m=this.getTransform(),w=this.measureText(t).width,a=m.transformPoint({x,y}),b=m.transformPoint({x:x+w,y});__W.push([t,Math.round(a.x),Math.round(b.x),Math.round(Math.min(a.y,b.y)),parseFloat(this.font.match(/(\d+(?:\.\d+)?)px/)[1])])}
 return f.apply(this,arguments)}}"""
MODELS = ['phrase', 'chiffre', 'top', 'ticket', 'bulletin', 'avis', 'sms', 'une', 'recherche', 'deces']

with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    pg = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, locale='fr-FR').new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(TMP_URL + '/cartes.html')
    pg.wait_for_function("window.__T&&!document.getElementById('boot')")
    W = pg.wait_for_timeout
    W(400)
    pg.evaluate(SEED)
    W(700)
    pg.evaluate("window.__T('closeSheet(true)')")
    pg.evaluate(SPY)
    T = lambda x: pg.evaluate('x=>__T(x)', x)
    norm = lambda s: re.sub(r'[\s\u00a0\u202f]+', ' ', s)

    van = pg.inner_text('.vanne')
    pg.click('.vansh')
    W(700)
    said = lambda: norm(pg.get_attribute('#cdV', 'aria-label'))
    ok('la phrase du haut est celle de la carte', norm(van) in said(), (van, said()))
    got = pg.evaluate("[...document.querySelectorAll('[data-cdk]')].map(b=>b.dataset.cdk)")
    ok('les dix modèles', got == MODELS, got)
    box = pg.evaluate("(()=>{const r=document.getElementById('cdS').getBoundingClientRect();return [r.bottom<=innerHeight,document.documentElement.scrollWidth<=innerWidth]})()")
    ok('le bouton Partager est visible sans défiler', all(box), box)

    draw = r"""([k,n])=>{const out=[];document.querySelector('[data-cdk='+k+']').click();for(let i=0;i<n;i++){__W.length=0;document.getElementById('cdR').click();out.push([document.getElementById('cdV').getAttribute('aria-label'),__W.slice()])}return out}"""
    vulg = re.compile(r'\b(putain|merde|con|conne|abruti|foutu|foutre|gueule|chier)\b', re.I)
    for lvl in ['trash', 'hard', 'soft']:
        T(f"closeSheet(true);S.vannes='{lvl}';cardsSheet()")
        W(350)
        have = pg.evaluate("[...document.querySelectorAll('[data-cdk]')].map(b=>b.dataset.cdk)")
        if lvl == 'soft':
            ok("niveau gentil : pas d'avis de décès", have == MODELS[:-1], have)
        bad, out, small, rude, seen = [], [], [], [], {}
        for k in have:
            R = pg.evaluate(draw, [k, 25])
            for label, w in R:
                if re.search(r'(^|[^.])\.\.($|[^.])|undefined|NaN|\[object|[{}|]|\bnull\b|[\ue000\ue001]|(^|\s)[!#]\w', label):
                    bad.append((k, label))
                out += [(k, x) for x in w if x[1] < 40 or x[2] > 1040 or x[3] < 200 or x[3] > 1660]
                small += [(k, x) for x in w if x[4] < 24]
                if lvl == 'soft' and vulg.search(label):
                    rude.append(label)
            seen[k] = len({x[0] for x in R})
        ok(f'{lvl} : textes complets', not bad, bad[:3])
        ok(f'{lvl} : rien ne déborde', not out, out[:5])
        ok(f'{lvl} : tout se lit', not small, small[:5])
        ok(f'{lvl} : ça change à chaque fois', all(n >= 8 for n in seen.values()) and seen['phrase'] >= 23, seen)
        if lvl == 'soft':
            ok('niveau gentil : pas de gros mots', not rude, rude[:3])

    # Les chiffres du ticket contre les opérations
    T("closeSheet(true);S.vannes='trash';cardsSheet('ticket')")
    W(350)
    real = T("(()=>{const f=dkey(addD(new Date(),-29)),o={};TX.filter(t=>t.amt<0&&E.effDate(t)>=f&&TU_OK(t.cat)).forEach(t=>{const m=recatName(t);(o[m]=o[m]||[0,0])[0]-=t.amt;o[m][1]++});return o})()")
    tick = T('CARDS.ticket.make(cdData())')
    ok('ticket : montants et passages vrais', len(tick['L']) >= 5 and all(real[l['m']] == [l['v'], l['n']] for l in tick['L']), (tick['L'], real))
    ok('ticket : le total est la somme des lignes', tick['tot'] == sum(l['v'] for l in tick['L']) and norm(T(f"f0({tick['tot']})")) in said(), said())
    five = T('CARDS.top.make(cdData())')
    ok('top 5 : dans l’ordre, somme vraie', [l['v'] for l in five['L']] == sorted([v[0] for v in real.values()], reverse=True)[:5] and norm(T(f"f0({sum(l['v'] for l in five['L'])})")) in norm(five['foot']), five)
    ok('pas les courses', not any('Carrefour' in l['m'] for l in tick['L']), tick['L'])
    avis = T('CARDS.avis.make(cdData())')
    ok('avis : la moyenne est celle des étoiles', abs(avis['avg'] - sum(x[1] for x in avis['L']) / len(avis['L'])) < 1e-9, avis)

    # Cacher
    pg.click('[data-cde=cdV]')
    pg.click('[data-cde=cdN]')
    names = T('cdData().names')
    leak = []
    for k in MODELS:
        for label, w in pg.evaluate(draw, [k, 25]):
            t = norm(label + ' ' + ' '.join(x[0] for x in w))
            if re.search(r'\d ?€', t) or any(re.search(r'(?<!\w)' + re.escape(norm(n)) + r'(?!\w)', t, re.I) for n in names):
                leak.append((k, t))
    ok('cachés : ni montant ni nom dans l’image ou lu par VoiceOver', not leak and len(names) > 4, (leak[:2], names))
    T('closeSheet(true);cardsSheet()')
    W(350)
    ok('le choix est gardé', pg.get_attribute('[data-cde=cdV]', 'aria-pressed') == 'false' and T('S.cdV&&S.cdN') is True)
    pg.click('[data-cde=cdV]')
    pg.click('[data-cde=cdN]')

    # Partage : une vraie image au format story
    pg.evaluate("()=>{window.__F=[];navigator.canShare=()=>true;navigator.share=async o=>{const f=o.files[0],i=await createImageBitmap(f);__F.push([f.name,f.type,i.width,i.height,f.size])}}")
    pg.click('#cdS')
    W(1500)
    f = pg.evaluate('__F')
    ok('partage : un PNG de 1080 sur 1920', len(f) == 1 and f[0][1:4] == ['image/png', 1080, 1920] and f[0][4] < 3e6, f)

    # Presque pas de données : une phrase, pas de modèle à trous
    T("closeSheet(true);TX=TX.slice(0,1);reindex();cardsSheet()")
    W(350)
    few = pg.evaluate("[...document.querySelectorAll('[data-cdk]')].map(b=>b.dataset.cdk)")
    ok('presque rien : pas de modèle à trous', few[0] == 'phrase' and not {'top', 'ticket', 'bulletin', 'avis', 'recherche'} & set(few), few)
    T("closeSheet(true);TX=[];reindex();location.hash='#plus'")
    W(500)
    pg.click('#v-plus [data-act=cards]')
    W(500)
    ok('sans opération, depuis Plus', len(said()) > 30, said())
    ok('aucune erreur', not errs, errs[:3])
    b.close()
print('ÉCHECS :', fails if fails else 'aucun')
sys.exit(1 if fails else 0)
