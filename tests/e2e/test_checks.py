# Contrôle des opérations : erreurs trouvées sans Claude, puis relecture par Claude avec preuves ; rien n'est changé sans validation. Données synthétiques, Claude simulé.
import sys, datetime as dt
from playwright.sync_api import sync_playwright
from common import TMP_URL

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:700], flush=True)
    if not c:
        fails.append(n)


T = dt.date.today()
D = lambda n: T - dt.timedelta(days=n)
R = [
    (3, 'COIFFURE PAUL LILLE', 22),
    (5, 'KFC LILLE', 11),
    (6, 'KFC LILLE', 12),
    (9, 'KFC LILLE', 10),
    (12, 'KFC LILLE', 9),
    (14, 'ZALANDO', 45),
    (14, 'ZALANDO', 45),
    (20, 'BOULANGERIE LOUISE', 80),
    (22, 'ZORBAX LILLE', 15),
    (25, 'LIDL LILLE', 30),
    (26, 'LIDL LILLE', 31),
    (28, 'BIDULTRUC', 18),
]
open('.tmp/ct.csv', 'w').write(
    'Date opération;Libellé;Montant\n'
    + '\n'.join(
        f"{D(n).isoformat()};CARTE {D(n).strftime('%d/%m/%y')} {l};-{a},00" for n, l, a in R
    )
)
open('.tmp/tct.html', 'w').write(
    open('dist/index.html')
    .read()
    .replace(
        'selWatch();\nboot();',
        'selWatch();window.__T={TX:()=>TX,S:()=>S,doubts,audAll,audRun,save,render,AUD:()=>AUD};boot();',
        1,
    )
)
MOCK = r"""window.__P=[];window.__A=[];window.__V=null;window.__W=60;const mcp={listTools:async()=>({servers:[{server:'Parallel Search',authStatus:'connected',tools:[{name:'web_search'}]}]}),callTool:async()=>({payload:{results:[{title:'Zorbax, salle de concert à Lille',url:'https://exemple.fr/zorbax',excerpts:['Zorbax programme des concerts']}]}})};
const answer=async(p,o)=>{if(/Tu contrôles le classement/.test(p)){__P.push(p);await new Promise(r=>setTimeout(r,__W));if(o.signal?.aborted){const e=new Error();e.name='AbortError';throw e}return p.split('\n').map(l=>l.match(/^(\d+) \| .*(zorbax|bidultruc)/i)).filter(Boolean).map(m=>/zorbax/i.test(m[2])?{i:+m[1],cat:'concert',conf:.8,why:'salle de concert'}:{i:+m[1],cat:'dons',conf:.9,why:'don à la mosquée'})}
 if(/Tu vérifies des classements/.test(p)){__P.push(p);if(o.tools)await o.tools[0].execute({queries:['zorbax lille']});return p.split('\n').map(l=>l.match(/^(\d+) \| ([^|]+)\|/)).filter(Boolean).map(m=>/zorbax/i.test(m[2])?{i:+m[1],ok:false,cat:'concert',conf:.9,what:'salle de concert',why:'programme trouvé',src:['https://exemple.fr/zorbax','https://faux.fr']}:/boulangerie/i.test(m[2])?{i:+m[1],ok:true,conf:.9,cat:'boulangerie',what:'boulangerie'}:/bidultruc/i.test(m[2])?{i:+m[1],ok:false,cat:'dons',conf:.95,what:'mosquée',why:'lieu de culte'}:{i:+m[1],ok:false,cat:'coiffeur',conf:.9,what:'coiffeur',why:'écrit dans le libellé'})}return[]};
const sample=Object.assign(async(p,o)=>({text:JSON.stringify(await answer(p,o))}),{json:answer,limits:async()=>({modelTiers:['quick','default','complex']})});window.claude={use:async n=>n==='sample'?sample:n==='mcp'?mcp:null};"""
with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    pg = b.new_page(viewport={'width': 390, 'height': 844}, color_scheme='dark')
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.add_init_script(MOCK)
    pg.add_init_script(
        'setInterval(()=>{const s=document.querySelector("#sheet .onb");if(s)document.querySelector("#sheet [data-close]").click()},150)'
    )
    pg.goto(TMP_URL + '/tct.html')
    pg.wait_for_timeout(1200)
    pg.click('#demoClear')
    pg.evaluate("__T.S().ia=true;__T.S().autoNames=false")
    pg.set_input_files('#fileIn', '.tmp/ct.csv')
    pg.wait_for_timeout(1200)
    pg.click('#commit')
    pg.wait_for_timeout(1000)
    pg.click('#sheet [data-close]')
    pg.evaluate(
        """(()=>{const f=(s,c,u)=>__T.TX().filter(t=>t.lbl.includes(s)).forEach((t,i)=>{if(typeof c==='function'?c(i):1){t.cat=typeof c==='function'?u:c;t.csrc='règle';t.conf=1;delete t.userCat}});f('COIFFURE','boulangerie');f('ZORBAX','bar');f('BIDULTRUC','divers');const k=__T.TX().filter(t=>/KFC/.test(t.lbl));k.forEach(t=>{t.cat='fastfood';t.userCat=true});k[0].cat='resto';k[0].userCat=false;k[0].csrc='règle';__T.S().updatedAt++})()"""
    )
    L = pg.evaluate("__T.audAll().map(o=>[o.kind,o.cat,o.ids.length,o.why])")
    K = sorted(x[0] for x in L)
    ok(
        'trouve seule : libellé contraire, mélange, montant, double débit',
        K == ['amt', 'dbl', 'dict', 'mix'],
        L,
    )
    pg.evaluate("location.hash='#trier'")
    pg.wait_for_timeout(700)
    ok(
        'bouton avec le nombre',
        '4 choses à vérifier' in pg.inner_text('#audGo'),
        pg.inner_text('#audGo'),
    )
    pg.screenshot(path='.tmp/c0.png')
    pg.click('#audGo')
    pg.wait_for_timeout(600)
    pg.screenshot(path='.tmp/c1.png')
    ok(
        'rien changé en ouvrant',
        pg.evaluate("__T.TX().find(t=>/COIFFURE/.test(t.lbl)).cat") == 'boulangerie',
    )
    pg.click('.aud:has-text("Zalando") [data-au=ok]')
    pg.wait_for_timeout(300)
    ok(
        '« C\'est bon » : retenu',
        pg.locator('.aud').count() == 3 and 'dbl' not in pg.evaluate("__T.doubts().map(o=>o.kind)"),
    )
    pg.click('[data-au=go]')
    pg.wait_for_timeout(1500)
    tx = pg.inner_text('#audL')
    pg.screenshot(path='.tmp/c2.png')
    P = pg.evaluate("__P[0]")
    ok('Claude relit tout, avec qui a choisi', 'zorbax' in P and '| lui' in P and '| auto' in P)
    ok(
        'nouvelle erreur trouvée et prouvée par une page',
        'Mettre Concert' in tx.replace('Mettre Concerts', 'Mettre Concert')
        and 'exemple.fr' in tx
        and 'faux.fr' not in tx,
        tx,
    )
    ok(
        'doute levé : retiré de la liste',
        'Boulangerie Louise' not in tx and '1 doute levé' in tx,
        tx,
    )
    ok(
        'accusation sans preuve : ignorée ; incohérence visible : garde sa correction',
        'osqu' not in tx
        and 'culte' not in tx
        and 'Bidultruc' not in tx
        and 'Mettre Fast-food' in tx,
        tx,
    )
    pg.click('.aud:has-text("Paul") [data-au=fix]')
    pg.wait_for_timeout(500)
    ok(
        'corriger applique',
        pg.evaluate("__T.TX().find(t=>/COIFFURE/.test(t.lbl)).cat") == 'coiffeur',
    )
    pg.click('#toast button')
    pg.wait_for_timeout(400)
    ok(
        'Annuler revient',
        pg.evaluate("__T.TX().find(t=>/COIFFURE/.test(t.lbl)).cat") == 'boulangerie',
    )
    pg.evaluate("__W=1500")
    pg.click('[data-au=go]')
    pg.wait_for_timeout(300)
    ok('en cours, avec Stop', pg.locator('[data-au=stop]').count() == 1)
    pg.click('[data-au=stop]')
    pg.wait_for_timeout(1700)
    ok('Stop arrête', pg.locator('[data-au=go]').count() == 1)
    pg.evaluate("__W=400")
    pg.click('[data-au=go]')
    pg.wait_for_timeout(150)
    pg.keyboard.press('Escape')
    pg.wait_for_timeout(1800)
    ok(
        'feuille fermée : annoncé à la fin',
        'à vérifier' in pg.inner_text('#toast'),
        pg.inner_text('#toast'),
    )
    ms = pg.evaluate(
        "(()=>{const T=__T.TX(),b=T[0],n=T.length;for(let i=0;i<8000;i++)T.push({...b,id:'q'+i,lbl:'CARTE 01/01/26 SHOP'+(i%900)+' LILLE'});__T.S().updatedAt++;const t=performance.now();__T.doubts();const r=performance.now()-t;T.length=n;__T.S().updatedAt++;return r})()"
    )
    ok('8 000 opérations : rapide', ms < 900, ms)
    print('  ms', round(ms))
    ok('zéro erreur', not errs, errs)
    b.close()
print('ÉCHECS', fails)
sys.exit(bool(fails))
