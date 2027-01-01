# Voyages repérés sans Claude, précision donnée à Claude, propositions quand il hésite. Claude simulé, données synthétiques, dates relatives à aujourd'hui.
import sys, datetime as dt, json, subprocess
from playwright.sync_api import sync_playwright
from common import TMP_URL, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:400], flush=True)
    if not c:
        fails.append(n)


T = dt.date.today()
D = lambda n: T - dt.timedelta(days=n)
f = lambda n: D(n).strftime('%d/%m/%y')
home = [
    (n, f'CARTE {f(n)} {m} LILLE')
    for n, m in [
        (5, 'CARREFOUR CITY'),
        (9, 'KFC'),
        (12, 'LIDL'),
        (15, 'LE PHARE'),
        (18, 'FNAC'),
        (30, 'KFC'),
        (33, 'LIDL'),
        (36, 'CARREFOUR CITY'),
        (60, 'KFC'),
        (64, 'LIDL'),
        (70, 'FNAC'),
        (75, 'KFC'),
    ]
]
bcn = [
    (50, 'MERCADONA BARCELONA'),
    (50, 'BAR LA PLATA BARCELONA ESP'),
    (49, 'TMB BARCELONA'),
    (48, 'FORN SANT JAUME'),
    (47, 'CAN PAIXANO BARCELONA'),
    (47, 'AMAZON EU LUXEMBOURG'),
]


def run(rows):
    return json.loads(
        subprocess.run(
            [
                'node',
                '-e',
                "const E=require('./src/engine.js');console.log(JSON.stringify(E.trips(JSON.parse(process.argv[1]))))",
                json.dumps(
                    [
                        {'id': str(i), 'd': D(n).isoformat(), 'lbl': l, 'amt': -1000, 'm': l[14:24]}
                        for i, (n, l) in enumerate(rows)
                    ]
                ),
            ],
            capture_output=True,
            text=True,
        ).stdout
    )


C = lambda L: [(n, f'CARTE {f(n)} {x}') for n, x in L]
r = run(home + C(bcn))
ok(
    'Barcelone repéré, bonnes dates, une seule fois',
    len(r) == 1
    and r[0]['place'] == 'Barcelone'
    and r[0]['from'] == D(50).isoformat()
    and r[0]['to'] == D(47).isoformat(),
    r,
)
ok(
    'achats en ligne étrangers : pas un voyage',
    run(
        home
        + C(
            [
                (20, 'AMAZON EU LUXEMBOURG'),
                (19, 'SPOTIFY STOCKHOLM'),
                (18, 'UBER TRIP AMSTERDAM'),
                (20, 'SUGARGOO HONG KONG'),
                (19, 'RYANAIR DUBLIN'),
            ]
        )
    )
    == [],
)
ok(
    '« Pizza Roma », « Le London » chez soi : pas un voyage',
    run(home + C([(20, 'PIZZA ROMA'), (40, 'PIZZA ROMA'), (21, 'LE LONDON'), (10, 'CAFE BERLIN')]))
    == [],
)
ok(
    'ville voisine : pas un voyage',
    run(home + C([(20, 'KFC ROUBAIX'), (20, 'LIDL TOURCOING'), (19, 'BAR DOUAI')])) == [],
)
r = run(
    home
    + C(
        [
            (24, 'CARREFOUR NICE'),
            (23, 'LE GALION NICE'),
            (22, 'PLAGE BEAU NICE'),
            (22, 'MONOPRIX CANNES'),
        ]
    )
)
ok('vacances en France : repérées aussi', len(r) == 1 and r[0]['place'] == 'Nice', r)
r = run(home + C([(24, 'FRITERIE BRUXELLES'), (24, 'MUSEE BRUXELLES')]))
ok('une seule journée : « journée », pas « voyage »', len(r) == 1 and r[0]['day'], r)
ok(
    'études en Belgique (toutes les semaines) : pas un voyage',
    run(home + C([(n, m + ' TOURNAI') for n in range(3, 95, 4) for m in ('CANTINE', 'SNACK')]))
    == [],
)
ok(
    'vie normale à Lille pendant ces jours : pas un voyage',
    run(
        home
        + C([(24, 'A BARCELONA'), (20, 'B BARCELONA'), (16, 'C BARCELONA')])
        + [(n, f'CARTE {f(n)} KFC LILLE') for n in (23, 22, 21, 19, 17)]
    )
    == [],
)
open('.tmp/voy.csv', 'w').write(
    'Date opération;Libellé;Montant\n'
    + '\n'.join(
        f'{D(n).isoformat()};{l};-12,00'
        for n, l in home + C(bcn) + C([(25, 'TRATT DA ENZO'), (3, 'ZORGLUB 77')])
    )
)
open('.tmp/tvo.html', 'w').write(
    classique()
    .replace(
        'selWatch();\nboot();',
        'selWatch();window.__T={TX:()=>TX,S:()=>S,openDetail,save,trips,tripOf,ctxOf};boot();',
        1,
    )
)
MOCK = r"""window.__P=[];window.__R=null;const answer=async(p,o)=>{if(/ces libellés|Ces libellés/.test(p)){__P.push(p);return[{i:0,cat:'resto',conf:.8,what:'x'}]}if(!/revérifier la catégorie/.test(p))return[];__P.push(p);return __R};const sample=Object.assign(async(p,o)=>({text:JSON.stringify(await answer(p,o))}),{json:answer,limits:async()=>({modelTiers:['quick','default','complex']})});window.claude={use:async n=>n==='sample'?sample:null};"""
with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    pg = b.new_page(viewport={'width': 390, 'height': 844}, color_scheme='dark')
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.add_init_script(MOCK)
    pg.add_init_script(
        'setInterval(()=>{const s=document.querySelector("#sheet .onb");if(s)document.querySelector("#sheet [data-close]").click()},150)'
    )
    pg.goto(TMP_URL + '/tvo.html')
    pg.wait_for_timeout(1200)
    pg.click('#demoClear')
    pg.evaluate("__T.S().ia=true;__T.S().autoNames=false")
    pg.set_input_files('#fileIn', '.tmp/voy.csv')
    pg.wait_for_timeout(1200)
    pg.click('#commit')
    pg.wait_for_timeout(1000)
    pg.click('#sheet [data-close]')
    pg.evaluate("location.hash='#operations'")
    pg.wait_for_timeout(600)
    G = lambda s: f"__T.TX().find(t=>t.lbl.includes('{s}'))"
    go = lambda s: (pg.evaluate(f"__T.openDetail({G(s)}.id)"), pg.wait_for_timeout(500))
    ok(
        'achat sans ville pendant le voyage : Claude le sait',
        'en voyage à Barcelone (Espagne)' in pg.evaluate(f"__T.ctxOf({G('FORN SANT')})"),
        pg.evaluate(f"__T.ctxOf({G('FORN SANT')})"),
    )
    ok(
        'achat en ligne pendant le voyage : pas rattaché',
        pg.evaluate(f"!__T.tripOf({G('AMAZON')})"),
    )
    ok('hors voyage : rien', 'voyage' not in pg.evaluate(f"__T.ctxOf({G('KFC')})"))
    go('FORN SANT')
    ok('la fiche affiche le voyage', 'Voyage à Barcelone' in pg.inner_text('.tpp'))
    pg.screenshot(path='.tmp/v1.png')
    go('TRATT DA')
    pg.evaluate(
        "__R={cat:'resto',conf:.4,alts:['fastfood','cafe'],what:'trattoria ?',why:'nom italien, lieu inconnu',ask:'Tu étais où ce jour-là ?',opts:['En Italie','À Lille','Livraison']}"
    )
    pg.click('[data-recat=go]')
    pg.wait_for_timeout(500)
    tx = pg.inner_text('#recat').replace('\xa0', ' ')
    ok(
        'il hésite : plusieurs propositions et une question',
        'Claude hésite' in tx
        and pg.locator('.rcc button').count() == 4
        and 'Tu étais où ce jour-là ?' in tx
        and pg.locator('.rco button').count() == 3,
        tx,
    )
    ok('pas deux listes de catégories', not pg.is_visible('#qc'))
    pg.screenshot(path='.tmp/v2.png')
    pg.evaluate(
        "__R={cat:'resto',conf:.92,what:'trattoria à Rome',why:'tu étais à Rome',name:'Da Enzo',nc:.8,trip:{place:'Rome',country:'Italie',from:'',to:''}}"
    )
    pg.fill('#rcH', "j'étais en voyage à Rome avec des potes, 0612345678")
    pg.press('#rcH', 'Enter')
    pg.wait_for_timeout(600)
    P = pg.evaluate("__P[__P.length-1]")
    ok(
        'la précision part à Claude avec sa question, sans numéro',
        "L'UTILISATEUR PRÉCISE : « j'étais en voyage à Rome" in P
        and 'Tu étais où' in P
        and '0612345678' not in P,
    )
    tx = pg.inner_text('#recat')
    ok(
        'sûr maintenant, et propose de retenir le voyage',
        'Restaurant' in tx and 'hésite' not in tx and 'Rome (Italie)' in tx,
        tx,
    )
    pg.screenshot(path='.tmp/v3.png')
    pg.click('[data-recat=trip]')
    pg.wait_for_timeout(600)
    v = pg.evaluate("[tpP.value,tpA.value,tpB.value]")
    d = D(25).isoformat()
    ok(
        'fiche voyage préremplie, l\'achat est dedans, pas les jours à Lille',
        v[0] == 'Rome (Italie)'
        and v[1] <= d <= v[2]
        and v[1] > D(30).isoformat()
        and v[2] < D(18).isoformat(),
        v,
    )
    pg.screenshot(path='.tmp/v4.png')
    pg.fill('#tpA', D(27).isoformat())
    pg.fill('#tpB', D(22).isoformat())
    pg.click('#tpOk')
    pg.wait_for_timeout(600)
    ok(
        'voyage gardé et utilisé',
        pg.evaluate(f"__T.tripOf({G('TRATT DA')}).place") == 'Rome'
        and 'confirmé par l\'utilisateur' in pg.evaluate(f"__T.ctxOf({G('TRATT DA')})"),
    )
    ok('proposition toujours là après', pg.locator('[data-recat=ok]').count() >= 1)
    pg.click('[data-recat=ok]')
    pg.wait_for_timeout(400)
    ok('catégorie appliquée', pg.evaluate(G('TRATT DA') + ".cat") == 'resto')
    go('ZORGLUB')
    pg.evaluate("__R={cat:'a_classer',conf:0}")
    pg.click('[data-recat=go]')
    pg.wait_for_timeout(500)
    n = pg.locator('.rcc button').count()
    ok(
        'réponse vide : quand même des propositions et le champ',
        n == 4 and pg.locator('#rcH').count() == 1,
        n,
    )
    pg.click('.rcc button >> nth=1')
    pg.wait_for_timeout(400)
    ok(
        'une proposition se choisit',
        pg.evaluate(G('ZORGLUB') + ".userCat") == True and pg.is_visible('#qc'),
    )
    pg.evaluate("__R={cat:'bar',conf:.9,trip:{place:'<b>x',from:'9999'}}")
    pg.click('[data-recat=go]')
    pg.wait_for_timeout(500)
    ok(
        'voyage inventé par Claude sans que tu l\'aies dit : ignoré',
        pg.locator('.rct').count() == 0,
    )
    pg.click('[data-recat=form]')
    ok('« Préciser » ouvre le champ même quand il est sûr', pg.locator('#rcH').count() == 1)
    pg.keyboard.press('Escape')
    pg.wait_for_timeout(400)
    pg.evaluate("location.hash='#reglages/voyages'")
    pg.wait_for_timeout(700)
    tx = pg.inner_text('#tripC')
    ok('Réglages : les deux voyages', 'Barcelone (Espagne)' in tx and 'Rome (Italie)' in tx, tx)
    pg.evaluate("document.querySelector('#tripC').scrollIntoView()")
    pg.wait_for_timeout(200)
    pg.screenshot(path='.tmp/v5.png')
    pg.click('#tripC [data-trip]:has-text("Barcelone")')
    pg.wait_for_timeout(500)
    pg.click('#tpX')
    pg.wait_for_timeout(500)
    ok(
        '« Pas un voyage » : oublié pour de bon',
        pg.evaluate("__T.trips().every(x=>x.place!=='Barcelone')"),
    )
    pg.click('#toast button')
    pg.wait_for_timeout(300)
    ok('Annuler le ramène', pg.evaluate("__T.trips().some(x=>x.place==='Barcelone')"))
    ms = pg.evaluate(
        "(()=>{const T=__T.TX(),b=T[0],n=T.length;for(let i=0;i<8000;i++)T.push({...b,id:'q'+i,lbl:'CARTE 01/01/26 SHOP'+i+' LILLE'});const t=performance.now();__T.trips();const r=performance.now()-t;T.length=n;return r})()"
    )
    ok('8 000 opérations : moins de 1,5 s la 1re fois', ms < 1500, ms)
    print('   ms', round(ms))
    ok('zéro erreur', not errs, errs)
    b.close()
print('ÉCHECS', fails)
sys.exit(bool(fails))
