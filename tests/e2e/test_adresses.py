# L'adresse exacte d'un commerce du relevé : posée seule si elle est sûre, choisie sinon.
# Plans est simulé, données synthétiques.
import re
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, billet, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
SHOT = sys.argv[2] if len(sys.argv) > 2 else ''
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:500], flush=True)
    if not c:
        fails.append(n)


NOW = "const D0=Date,N0=+new D0(2026,9,18,12);window.Date=class extends D0{constructor(...a){a.length?super(...a):super(N0)}static now(){return N0}}"
PHONE = """window.sent=[];window.findPause=0;window.nativeUsable=async()=>{};window.nativeVault=window.nativeClaude={linked:false,address:''};
const s=(name,street,lat,lon,kind='',city='Lille')=>({name,street,lat,lon,kind:kind&&'MKPOICategory'+kind,city});
window.SHOPS={Zara:[s('Zara','12 Rue du Test',50.6370,3.0630,'Store'),s('Zara Kids Café','1 Rue Loin',50.6300,3.0700)],
Lidl:[s('Lidl','5 Rue A',50.6200,3.0500,'FoodMarket'),s('Lidl','9 Rue B',50.6450,3.0800,'FoodMarket')],
Beffroi:[s('Beffroi','Place Test',50.6310,3.0700,'Landmark'),s('Le Beffroi','3 Rue du Bar',50.6480,3.0590,'Nightlife','Lomme')]};
window.nativeApp={version:'1',build:'1',system:'18.5',can:n=>(window.CAN||['live','go','find']).includes(n),check:async()=>({}),restart(){},copy(){},
tell:async(a,v)=>{sent.push([a,JSON.parse(JSON.stringify(v??null))]);if(a==='find'){if(window.cut)throw new Error('coupé');return{shops:SHOPS[v.name]||[]}}if(a==='arrivals')return{items:[]};return{saved:true,allowed:true}}};"""
DATA = """TX=[];const t=(id,d,lbl,amt,cat,geo)=>TX.push(E.derive({id,src:'import',acct:'x',lbl,amt,bd:d.slice(0,10),ud:d,created:1,cat,userCat:true,csrc:'toi',conf:1,...(geo&&{geo})}));
t('z1','2026-10-03','CARTE ZARA LILLE',-4000,'vetements');t('z2','2026-10-05','CARTE ZARA LILLE',-1000,'vetements');
t('l1','2026-10-06','CARTE LIDL LILLE',-3000,'courses');t('b1','2026-10-10','CARTE BEFFROI LILLE',-2000,'bar');
t('i1','2026-10-11','CARTE XQZT LILLE',-700,'fastfood');t('w1','2026-10-11','NETFLIX.COM',-1300,'streaming');
t('p1','2026-10-12','PRLV SEPA EDF LILLE',-6000,'energie');t('v1','2026-10-12','VIR CAMILLE LILLE',-2500,'divers');
demo=false;onbShown=true;S.onbSteps=ONB_STEPS.slice();S.vannes='non';S.accounts=[{id:'x',name:'Compte'}];reindex();location.hash='#carte';render()"""


def ouvrir(b, html, extra='', w=390, h=844):
    open('.tmp/adresses.html', 'w').write(html.replace('selWatch();\nboot();', 'selWatch();window.__T=x=>eval(x);\nboot();', 1))
    pg = b.new_context(viewport={'width': w, 'height': h}, locale='fr-FR', timezone_id='Europe/Paris', reduced_motion='reduce', device_scale_factor=2).new_page()
    pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    pg.on('request', lambda r: r.url.startswith('http') and pg.errs.append(r.url))
    pg.add_init_script(NOW + ';' + PHONE + extra)
    pg.set_default_timeout(8000)
    pg.goto(TMP_URL + '/adresses.html')
    pg.wait_for_function("window.__T&&!document.getElementById('boot')")
    pg.T = lambda x: pg.evaluate('x=>window.__T(x)', x)
    pg.T(DATA)
    pg.wait_for_timeout(400)
    return pg


with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    for nom, html, w in [('Classique', classique(), 390), ('Billet', billet(), 320)]:
        pg = ouvrir(b, html, w=w)
        T, W = pg.T, pg.wait_for_timeout
        txt = lambda s: re.sub(r'\s+', ' ', pg.inner_text(s))
        finds = lambda: [x[1] for x in pg.evaluate('sent') if x[0] == 'find']
        spots = lambda: {x[0]: x[1:] for x in T("MAP.P.map(p=>[p.name,p.v,!!p.rough,p.lat,p.lon])")}
        ok(f'{nom} : éteint, rien ne part', not finds() and list(spots()) == ['Lille'], (finds(), spots()))
        ok(f'{nom} : ce qui part est dit avant', 'reçoit le nom des commerces et la ville' in txt('#mapL'), txt('#mapL'))
        if SHOT:
            pg.screenshot(path=f'{SHOT}/ad-{nom}-0.png')
        pg.click('[data-find="on"]')
        pg.wait_for_function("window.__T('!FIND.on')")
        F, P = finds(), spots()
        ok(f'{nom} : ni virement, ni prélèvement, ni site, ni somme', sorted(f['name'] for f in F) == ['Beffroi', 'Lidl', 'Xqzt', 'Zara'] and all(set(f) == {'name', 'lat', 'lon', 'meters'} for f in F), F)
        ok(f'{nom} : seul de son nom dans la ville, posé à son adresse', P.get('Zara') == [5000, False, 50.637, 3.063], P)
        ok(f'{nom} : deux magasins ou un doute, rien n’est inventé', 'Lidl' not in P and 'Beffroi' not in P and '2 adresses à choisir' in txt('#mapL'), (P, txt('#mapL')))
        if SHOT:
            pg.screenshot(path=f'{SHOT}/ad-{nom}-1.png')
        pg.click('[data-find="ask"]')
        W(400)
        ok(f'{nom} : le plus cher d’abord, avec ses adresses', 'Lidl' in txt('#sheet') and '5 Rue A' in txt('#sheet') and '9 Rue B' in txt('#sheet'), txt('#sheet'))
        ok(f'{nom} : cibles assez grandes', pg.evaluate("[...document.querySelectorAll('#sheet button')].every(b=>b.getBoundingClientRect().height>=44)"), pg.evaluate("[...document.querySelectorAll('#sheet button')].map(b=>b.getBoundingClientRect().height)"))
        if SHOT:
            pg.screenshot(path=f'{SHOT}/ad-{nom}-2.png')
        pg.click('#sheet [data-i="1"]')
        W(400)
        ok(f'{nom} : puis le suivant', 'Beffroi' in txt('#sheet h2'), txt('#sheet'))
        pg.click('#sheet [data-i="-1"]')
        W(500)
        P = spots()
        ok(f'{nom} : le choix est posé, « Aucune » laisse la ville', P.get('Lidl') == [3000, False, 50.645, 3.08] and 'Beffroi' not in P and P['Lille'][1] and not pg.query_selector('[data-find="ask"]'), P)
        n = len(finds())
        T("location.hash='#transactions';1"); W(300); T("location.hash='#carte';1"); W(500)
        ok(f'{nom} : jamais demandé deux fois', len(finds()) == n, finds())
        ok(f'{nom} : ni virement ni prélèvement posé en ville', P['Lille'][0] == 2700, P)
        T("mapPick(MAP.P.find(p=>p.name==='Lidl').key)")
        W(200)
        pg.click('[data-find-key]')
        W(400)
        pg.click('#sheet [data-i="0"]')
        W(500)
        ok(f'{nom} : l’adresse se change', spots().get('Lidl', [0, 0, 0])[2] == 50.62 and 'Lidl' in txt('.maph') and abs(T('MAP.y') - T('mapAt(50.62,3.05).y')) < 1e-9, spots())
        kept = T("(()=>{const o=JSON.parse(JSON.stringify({app:'budget-perso',S:{lieux:{...S.lieux,bad:{L:[{n:1}]}}},TX:[]})),r=E.checkBackup(o,DEF).S.lieux;return [Object.keys(r).length,Object.keys(S.lieux).length]})()")
        ok(f'{nom} : gardé dans une sauvegarde, sans ce qui est abîmé', kept[0] == kept[1] == 4, kept)
        if SHOT:
            pg.screenshot(path=f'{SHOT}/ad-{nom}-3.png')
        pg.click('[data-mx]')
        ok(f'{nom} : rien ne dépasse', pg.evaluate('document.documentElement.scrollWidth') <= w)
        pg.click('[data-find="off"]')
        W(300)
        ok(f'{nom} : éteindre efface', T('S.lieux===undefined') and list(spots()) == ['Lille'] and len(finds()) == n, spots())
        ok(f'{nom} : aucune erreur, rien sur internet', not pg.errs, pg.errs[:3])
        pg.close()

    # Un paiement vu par l'iPhone place les anciens, sans Plans et sans rien envoyer
    pg = ouvrir(b, classique(), "window.CAN=['live','go','place'];")
    T, W = pg.T, pg.wait_for_timeout
    txt = lambda s: re.sub(r'\s+', ' ', pg.inner_text(s))
    spots = lambda: {x[0]: x[1:] for x in T("MAP.P.filter(p=>!p.rough).map(p=>[p.name,p.v,p.L.length,p.lat,p.lon])")}
    live = lambda i, lbl, lat, lon, city, more='': T(f"TX.push(E.derive({{id:'{i}',src:'manuel',acct:'x',lbl:'{lbl}',amt:-500,ud:'2026-10-14T18:30',created:1,cat:'courses',userCat:true,csrc:'toi',conf:1,geo:{{lat:{lat},lon:{lon},r:10,city:'{city}',place:'8 Rue C'{more}}}}}));reindex();render()")
    live('g1', 'LIDL 1234', 50.6400, 3.0600, 'Lille')
    W(200)
    ok('un paiement Apple Pay place aussi les anciens', spots().get('Lidl') == [3500, 2, 50.64, 3.06], spots())
    T("openDetail('l1')"); W(400)
    ok('la fiche de l’ancien paiement a l’adresse', '8 Rue C' in txt('[data-where]'), txt('#dBody'))
    pg.click('[data-where]')
    ok('et ouvre Plans au bon endroit', any(x[0] == 'go' and 'll=50.64,3.06' in x[1] for x in pg.evaluate('sent')), pg.evaluate('sent'))
    T('closeDetail(true)'); W(300)
    live('g2', 'ZARA', 43.2965, 5.3698, 'Marseille')
    live('g3', 'BEFFROI', 50.6310, 3.0700, 'Lille', ',guess:1')
    W(200)
    ok('ni dans une autre ville, ni d’après un nom deviné', spots()['Zara'][1] == 1 and spots()['Beffroi'][1] == 1, spots())
    live('g4', 'LIDL', 50.6200, 3.0500, 'Lille')
    W(200)
    ok('vu à deux endroits : à choisir', '1 adresse à choisir' in txt('#mapL') and all(x[2] == 1 for x in T("MAP.P.filter(p=>p.name==='Lidl').map(p=>[0,0,p.L.length])")), txt('#mapL'))
    pg.click('[data-find="ask"]'); W(400)
    n = pg.locator('#sheet [data-i]').count()
    pg.click('#sheet [data-i="1"]'); W(500)
    ok('et le choix tient', n == 3 and T("MAP.P.some(p=>p.name==='Lidl'&&p.L.length===2&&p.L.some(t=>t.id==='l1'))") and not pg.query_selector('[data-find="ask"]') and not pg.errs, (n, pg.errs))
    pg.close()

    pg = ouvrir(b, classique(), "window.cut=true;localStorage.setItem('budget-perso-iphone',JSON.stringify({find:true}));")
    pg.wait_for_function("window.__T('!FIND.on')")
    ok('réseau coupé : une seule demande, la ville reste', len([1 for x in pg.evaluate('sent') if x[0] == 'find']) == 1 and pg.T("MAP.P[0].name") == 'Lille' and not pg.errs, pg.errs)
    pg.close()
    pg = ouvrir(b, classique(), "window.CAN=['live','go'];")
    ok('ancienne app : rien n’est proposé', not pg.query_selector('[data-find]') and not pg.errs, pg.errs)
    b.close()
print('ÉCHECS :', fails or 'aucun')
sys.exit(1 if fails else 0)
