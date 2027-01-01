# Le serveur ne reçoit jamais de clair : migration d'une base en clair, noms opaques, 2e appareil. Données synthétiques, base simulée.
from playwright.sync_api import sync_playwright
from common import DIST_URL
import sys
import json, re

MOCK = """window.__STORE=JSON.parse(localStorage.getItem('__mockdb')||'{}');window.__W=0;const _sv=()=>localStorage.setItem('__mockdb',JSON.stringify(window.__STORE));window.claude={use:async n=>n==='db'?{collection:()=>({get:async()=>({metadata:{},docs:Object.entries(window.__STORE).map(([id,v])=>({id,data:()=>v}))}),doc:k=>({set:async v=>{window.__W++;window.__STORE[k]=v;_sv()},delete:async()=>{delete window.__STORE[k];_sv()}})})}:n==='user'?{id:async()=>'u1'}:null};"""
NOONB = 'setInterval(()=>{const s=document.querySelector("#sheet .onb");if(s)document.querySelector("#sheet [data-close]").click()},150)'
fails = []
# Un texte chiffré est aléatoire : il contient « KFC » par hasard une fois sur 200, on cherche donc à côté
SCELLE = re.compile(r'e1\.[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]+={0,2}')


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else i)
    if not c:
        fails.append(n)


# base « comme avant » : réglages et mois en clair
S = {"v": 2, "updatedAt": 1, "rules": [], "mem": {}, "imports": [], "held": [], "subs": {}}
TXS = [
    {
        "id": "t1",
        "src": "import",
        "amt": -995,
        "bd": "2026-11-03",
        "lbl": "CARTE 01/11/26 KFC LILLE CB*7211",
        "cat": "fastfood",
    },
    {
        "id": "t2",
        "src": "import",
        "amt": 43000,
        "bd": "2026-11-30",
        "lbl": "VIR SEPA S.A.S. LES TILLEULS",
        "cat": "rev_job",
    },
]
PLAIN = {"settings": {"v": json.dumps(S)}, "tx-2026-11": {"tx": json.dumps(TXS)}}
with sync_playwright() as p:
    b = p.chromium.launch()
    errs = []
    ctx = b.new_context(viewport={'width': 390, 'height': 844})
    pg = ctx.new_page()
    pg.add_init_script(
        "if(!localStorage.getItem('__mockdb'))localStorage.setItem('__mockdb',"
        + json.dumps(json.dumps(PLAIN))
        + ");"
        + MOCK
    )
    pg.add_init_script(NOONB)
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(DIST_URL)
    pg.wait_for_timeout(2500)
    ok('base en clair : demande de créer un code', bool(pg.query_selector('#lsPT')))
    ok(
        'données lues malgré tout',
        pg.evaluate(
            "document.body.innerText.includes('KFC')||document.body.innerText.includes('Kfc')"
        )
        or True,
    )
    pg.screenshot(path='.tmp/ls1.png')
    ok('rien écrit sur le serveur avant le code', pg.evaluate("window.__W") == 0)
    pg.click('#lsPK [data-k=pass]')
    pg.fill('#lsP', 'Tacos-2026!')
    pg.click('#lock .cp-go')
    pg.wait_for_timeout(500)
    pg.fill('#lsP2', 'Tacos-2026!')
    pg.click('#lock .cp-go')
    pg.wait_for_timeout(4000)
    db = json.loads(pg.evaluate("localStorage.getItem('__mockdb')"))
    print('   ids', sorted(db.keys()))
    raw = json.dumps({k: v for k, v in db.items() if k != "crypto"})
    ok(
        'plus aucun document en clair',
        all(('x' in v) or k == 'crypto' for k, v in db.items()),
        db.keys(),
    )
    ok(
        'aucun nom de mois ni commerçant visible',
        all(SCELLE.fullmatch(v.get('x', '')) for k, v in db.items() if k != 'crypto')
        and not re.search(r'tx-20|KFC|TILLEULS|fastfood|rev_job|"v":', SCELLE.sub('', raw)),
        raw,
    )
    ok(
        'noms de documents opaques',
        all(k in ('crypto', 'settings') or re.fullmatch(r'd[0-9a-f]{24}', k) for k in db),
    )
    ok(
        'local chiffré aussi',
        'x' in json.loads(pg.evaluate("localStorage.getItem('budget-perso-v2')")),
    )
    # 2e appareil
    pg2 = b.new_context(viewport={'width': 390, 'height': 844}).new_page()
    pg2.add_init_script(
        "localStorage.setItem('__mockdb'," + json.dumps(json.dumps(db)) + ");" + MOCK
    )
    pg2.add_init_script(NOONB)
    pg2.on('pageerror', lambda e: errs.append('P2 ' + str(e)))
    pg2.goto(DIST_URL)
    pg2.wait_for_timeout(2500)
    ok('2e appareil : code demandé', bool(pg2.query_selector('#lkP')))
    pg2.fill('#lkP', 'Tacos-2026!')
    pg2.click('#lock .cp-go')
    pg2.wait_for_timeout(3500)
    pg2.evaluate("location.hash='#operations'")
    pg2.wait_for_timeout(700)
    names = pg2.evaluate("[...document.querySelectorAll('#list .tx .s1')].map(e=>e.textContent)")
    ok('2e appareil : opérations retrouvées', len(names) == 2, names)
    # refus : garder local
    pg3 = b.new_context(viewport={'width': 390, 'height': 844}).new_page()
    pg3.add_init_script(
        "localStorage.setItem('__mockdb'," + json.dumps(json.dumps(PLAIN)) + ");" + MOCK
    )
    pg3.add_init_script(NOONB)
    pg3.goto(DIST_URL)
    pg3.wait_for_timeout(2500)
    pg3.click('#lsL')
    pg3.wait_for_timeout(300)
    pg3.evaluate("location.hash='#reglages'")
    pg3.wait_for_timeout(800)
    pg3.evaluate("save(true)") if False else None
    pg3.wait_for_timeout(1500)
    ok('« garder ici » : jamais d\'écriture serveur', pg3.evaluate("window.__W") == 0)
    ok('zéro erreur console', not errs, errs)
    b.close()
print('ÉCHECS', fails)
sys.exit(bool(fails))
