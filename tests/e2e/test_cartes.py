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
MOCK = r"""window.__C=[];const sample=async(p,o)=>({text:JSON.stringify(await sample.json(p,o))});sample.json=async p=>{if(!/images à poster en story/.test(p))return{};__C.push(p);const v=(p.match(/\[BAR\] \(bar[^)]*\) : \d+ fois en 30 jours, (\d+) €/)||[])[1];return{
sms:[{lignes:[{moi:false,t:'[BAR], encore.'},{moi:true,t:'le tabouret est à mon nom'},{moi:false,t:v+' euros le tabouret. Oui, '+v+' €.'}]},{lignes:[{moi:false,t:'On est dans le rouge.'},{moi:true,t:'c’est ma couleur'},{moi:false,t:'Non.'}]},{lignes:[{moi:false,t:'98765 € de frites.'},{moi:true,t:'ah'},{moi:false,t:'Oui.'}]},{lignes:[{moi:false,t:'[MAMAN] a appelé.'},{moi:true,t:'ah'},{moi:false,t:'Oui.'}]},{lignes:'non'}],
unes:[{titre:'Le frigo porte plainte.',chapeau:'« On ne se voit plus », confie le bac à légumes.'},{titre:'Hier, le drame',chapeau:'Un témoin parle.'}],
avis:[{qui:'[BAR]',etoiles:5,t:'Il a sa chaise, son verre et notre loyer.'},{qui:'Mon frigo',etoiles:1,t:'Je refroidis de la lumière.'},{qui:'Mes baskets',etoiles:2,t:'On attend. Toujours.'},{qui:'Kevin',etoiles:5,t:'Un ami en or.'},{qui:'Mon lit',etoiles:9,t:'Vide.'}],
appreciations:['Travaille peu, dépense en heures sup.',null]}};window.claude={use:async n=>n==='sample'?sample:null};"""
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
    ok('plus de bouton de partage', pg.locator('.vanw button').count() == 1)
    r = pg.locator('.vanne').bounding_box()
    pg.mouse.move(r['x'] + 30, r['y'] + 12)
    pg.mouse.down(); W(150); pg.mouse.move(r['x'] + 30, r['y'] + 60); W(500)
    ok('un doigt qui glisse ne partage pas', pg.locator('#cdV').count() == 0)
    pg.mouse.up(); W(100)
    pg.mouse.move(r['x'] + 30, r['y'] + 12)
    pg.mouse.down(); W(600); pg.mouse.up(); W(700)
    ok('appui long : la carte s\'ouvre, la phrase ne change pas', pg.locator('#cdV').is_visible() and pg.inner_text('.vanne') == van)
    said = lambda: norm(pg.get_attribute('#cdV', 'aria-label'))
    ok('la phrase du haut est celle de la carte', norm(van) in said(), (van, said()))
    got = pg.evaluate("[...document.querySelectorAll('[data-cdk]')].map(b=>b.dataset.cdk)")
    ok('les dix modèles', got == MODELS, got)
    box = pg.evaluate("(()=>{const r=document.getElementById('cdS').getBoundingClientRect();return [r.bottom<=innerHeight,document.documentElement.scrollWidth<=innerWidth]})()")
    ok('le bouton Partager est visible sans défiler', all(box), box)

    ok('le gros texte est condensé, dans Safari aussi', pg.evaluate("(()=>{const c=document.createElement('canvas').getContext('2d'),w=f=>{c.font=f;return c.measureText('HEUREUSEMENT').width};return w('850 100px \"Archivo C\"')/w('850 100px \"Archivo W\"')})()") < 0.7)
    W(700)
    mini = pg.evaluate("[...document.querySelectorAll('.cdk canvas')].map(c=>{const d=c.getContext('2d').getImageData(0,0,200,200).data,s=new Set();for(let i=0;i<d.length;i+=404)s.add(d[i]+','+d[i+1]+','+d[i+2]+','+d[i+3]);return s.size})")
    ok('chaque modèle montre sa carte', len(mini) == 10 and all(n > 3 for n in mini), mini)
    fit = pg.evaluate("[...document.querySelectorAll('.cdk button,.cda button')].map(b=>b.getBoundingClientRect()).every(r=>r.left>=0&&r.right<=innerWidth&&r.width>=44&&r.height>=44)")
    ok('tout se voit et se touche sans glisser de côté', fit and pg.evaluate("(e=>e.scrollWidth<=e.clientWidth)(document.querySelector('.cdk'))"))
    px = "[...document.getElementById('cdV').getContext('2d').getImageData(4,4,1,1).data].join()"
    a, col = said(), pg.evaluate(px)
    pg.click('#cdC')
    ok('Couleur change le fond, pas le texte', said() == a and pg.evaluate(px) != col)
    lum = T("CD_PAL.map(p=>{const L=h=>{const v=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(x=>x<=.03928?x/12.92:((x+.055)/1.055)**2.4);return .2126*v[0]+.7152*v[1]+.0722*v[2]},a=L(p[0]),b=L(p[1]);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)})")
    ok('chaque couleur laisse lire son texte', min(lum) >= 4.5, lum)

    draw = r"""([k,n])=>{const out=[];document.querySelector('[data-cdk='+k+']').click();for(let i=0;i<n;i++){__W.length=0;document.getElementById('cdR').click();out.push([document.getElementById('cdV').getAttribute('aria-label'),__W.slice()])}return out}"""
    vulg = re.compile(r'\b(putain|merde|con|conne|abruti|foutu|foutre|gueule|chier)\b', re.I)
    for lvl in ['trash', 'hard', 'soft']:
        T(f"closeSheet(true);S.vannes='{lvl}';cardsSheet()")
        W(350)
        have = pg.evaluate("[...document.querySelectorAll('[data-cdk]')].map(b=>b.dataset.cdk)")
        if lvl == 'soft':
            ok("niveau gentil : pas de tombe", have == MODELS[:-1], have)
        bad, out, small, rude, seen = [], [], [], [], {}
        for k in have:
            R = pg.evaluate(draw, [k, 25])
            for label, w in R:
                if re.search(r'(^|[^.])\.\.($|[^.])|undefined|NaN|\[object|[{}|~]|\bnull\b|[\ue000\ue001]|(^|\s)[!#]\w', label):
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
    ok('ticket : chaque ligne a la sienne', all(l['t'] for l in tick['L']) and len({l['t'] for l in tick['L']}) >= len(tick['L']) - 1, tick['L'])
    loin = T("(()=>{const o=new Set();for(let i=0;i<300;i++)o.add(cdEnd(CD_NUM.fid.split('\\n=\\n')[1],{c:'vtc',n:5,m:'X'}));return [...o]})()")
    ok('un chauffeur n’a ni toilettes ni déco', len(loin) >= 3 and not any(w in x for x in loin for w in ('toilettes', 'déco', 'bossais')), loin)
    rip = T("Object.keys(CD_DECES).filter(k=>cdData().K[k])")
    tomb = T("CARDS.deces.make(cdData())")
    ok('tombe : un vrai fait, rien à trou', len(rip) >= 3 and tomb['a'] and tomb['b'] and '{' not in tomb['a'] + tomb['b'] + tomb['s'], tomb)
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

    # Les textes de Claude : sans nom de commerce à l'aller, contrôlés au retour, montrés une fois
    pg = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, locale='fr-FR').new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.add_init_script(MOCK)
    pg.goto(TMP_URL + '/cartes.html')
    pg.wait_for_function("window.__T&&!document.getElementById('boot')")
    pg.wait_for_timeout(400)
    pg.evaluate(SEED)
    pg.wait_for_timeout(700)
    pg.evaluate(SPY)
    T = lambda x: pg.evaluate('x=>__T(x)', x)
    T("closeSheet(true);cardsSheet('sms')")
    pg.wait_for_timeout(900)
    ok('Claude : une seule demande', pg.evaluate('(window.__C||[]).length') == 1 and T('S.vICn.n') == 1, pg.evaluate('(window.__C||[]).length'))
    ask = pg.evaluate('(window.__C||[""])[0]')
    names = [n for n in T('cdData().names')]
    ok('Claude ne reçoit pas les commerces', '[BAR]' in ask and not any(re.search(r'(?<!\w)' + re.escape(n) + r'(?!\w)', ask, re.I) for n in names), [n for n in names if n.lower() in ask.lower()])
    kept = T("({s:S.vIC.sms.length,u:S.vIC.unes.length,a:S.vIC.avis.map(x=>x.q),p:S.vIC.app.length})")
    ok('réponses inventées ou mal formées écartées', kept['s'] == 2 and kept['u'] == 1 and kept['p'] == 1 and len(kept['a']) == 3, kept)
    said = pg.evaluate(draw, ['sms', 40])
    ok('un montant ne se coupe pas de son €', not [w for x in said for w in x[1] if re.match(r'[€%?!:;»]', w[0]) and w[4] < 60])
    mine = [x[0] for x in said if 'le tabouret est à mon nom' in x[0]]
    ok('la conversation de Claude sort une fois, avec le vrai nom', len(mine) == 1 and 'Le Comptoir' in mine[0], mine)
    avis = [x[0] for x in pg.evaluate(draw, ['avis', 12])]
    ok('les avis de Claude se mêlent à ceux de l’app, sans doublon', any('Je refroidis de la lumière' in x for x in avis) and all(x.count('Mon frigo') < 2 for x in avis), avis[:2])
    T('S.cdV=true;S.cdN=true;S.vIC.sms.concat(S.vIC.unes).forEach(x=>x.u=0)')
    hid = [norm(x[0]) for x in pg.evaluate(draw, ['sms', 20]) if 'le tabouret' in x[0]]
    ok('cachés dans les textes de Claude aussi', hid and not re.search(r'Comptoir|\d ?(€|euros)', hid[0]), hid)
    ok('pas de nouvelle demande dans la foulée', pg.evaluate('__C.length') == 1)
    ok('aucune erreur avec Claude', not errs, errs[:3])
    b.close()
print('ÉCHECS :', fails if fails else 'aucun')
sys.exit(1 if fails else 0)
