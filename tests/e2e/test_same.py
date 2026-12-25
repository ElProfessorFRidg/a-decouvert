# Un commerçant sous deux noms : Claude propose, rien ne change avant de cocher. Données synthétiques, Claude simulé.
import json
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:900], flush=True)
    if not c:
        fails.append(n)


open('.tmp/same.html', 'w').write(
    open('dist/index.html')
    .read()
    .replace(
        'selWatch();\nboot();',
        'selWatch();window.__T={adopt,render,openDetail,sameScan,sameProps,sameSheet,audSheet,disp,mkey,subs,hay,cat:()=>Object.fromEntries(TX.map(t=>[t.id,t.cat])),names:()=>Object.fromEntries(TX.map(t=>[t.id,disp(t)])),tx:()=>TX,S:()=>S,start(L,s){demo=false;onbShown=true;adopt({TX:L,S:{...S,...s}});render()}};boot();',
        1,
    )
)
MOCK = """window.__P=[];const answer=async(p,o)=>{if(!/MÊME commerçant/.test(p))return[];__P.push(p);
const i=r=>+(p.split('\\n').find(l=>/^\\d+ \\|/.test(l)&&r.test(l))||'-1').split(' ')[0];
return[{l:[i(/claude/i),i(/anthropic/i)],nom:'Anthropic',why:'Anthropic édite Claude.ai',conf:.95},{l:[i(/uber eats/i),i(/uber trip/i)],nom:'Uber',why:'pas sûr',conf:.5},{l:[0,99],nom:'Faux',why:'',conf:1}]};
const sample=Object.assign(async(p,o)=>({text:JSON.stringify(await answer(p,o))}),{json:answer,limits:async()=>({modelTiers:['quick','default','complex']})});window.claude={use:async n=>n==='sample'?sample:null};"""


def op(i, lbl, d, amt, cat='abo_cloud', **k):
    return {'id': i, 'src': 'import', 'lbl': lbl, 'amt': amt, 'bd': d, 'd': d + 'T12:00', 'cat': cat, 'csrc': 'dictionnaire', 'conf': 0.9, **k}


OPS = (
    [op(f'c{m}', 'CARTE CLAUDE.AI SUBSCRIPTION', f'2026-0{m}-04', -2160) for m in range(1, 5)]
    + [op(f'n{m}', 'CARTE ANTHROPIC', f'2026-0{m}-04', -2160) for m in range(5, 8)]
    + [
        op('u1', 'CARTE UBER EATS PARIS', '2026-07-01', -1890, 'livraison'),
        op('u2', 'CARTE UBER TRIP PARIS', '2026-07-02', -940, 'vtc'),
        op('v1', 'VIR SEPA M MARTIN DUPUIS', '2026-07-03', -3000, 'vir_pote'),
    ]
)
SUBS = "__T.subs().filter(s => s.amt === 2160).map(s => [s.name, s.n, s.status])"

with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    g = b.new_page(viewport={'width': 390, 'height': 844}, locale='fr-FR')
    g.on('pageerror', lambda e: fails.append(str(e)) or print('ERREUR', e))
    g.add_init_script(MOCK)
    g.clock.set_fixed_time('2026-07-10T10:00:00')
    g.goto(TMP_URL + '/same.html')
    g.wait_for_function("window.__T && !document.getElementById('boot')")
    g.wait_for_timeout(500)
    g.evaluate('([L, s]) => __T.start(L, s)', [OPS, {'memN': {}, 'memP': {}, 'mem': {}, 'rules': [], 'subs': {}, 'ia': True, 'autoNames': False}])
    before = g.evaluate('__T.names()')
    cats = g.evaluate('__T.cat()')
    ok('deux noms au départ', before['c1'] != before['n5'], before)
    g.evaluate('__T.sameScan(true)')
    g.wait_for_timeout(300)
    ok('une seule demande', g.evaluate('__P.length') == 1)
    sent = g.evaluate('__P[0]')
    ok('aucun nom de personne envoyé', 'martin' not in sent.lower() and 'dupuis' not in sent.lower(), sent)
    props = g.evaluate('__T.sameProps().map(p => [p.n, p.rows.length])')
    ok('seule la proposition sûre reste', props == [['Anthropic', 2]], props)
    ok('rien ne change sans accord', g.evaluate('__T.names()') == before)
    g.evaluate('__T.sameSheet(__T.sameProps()[0].id)')
    g.wait_for_timeout(300)
    g.evaluate("document.querySelector('#smL input').click()")
    ok('un seul nom coché ne suffit pas', g.evaluate("document.getElementById('smOk').disabled"))
    g.evaluate("document.querySelector('#smL input').click()")
    g.evaluate("document.getElementById('smOk').click()")
    g.wait_for_timeout(400)
    n = g.evaluate('__T.names()')
    ok('un seul nom', all(n[k] == 'Anthropic' for k in n if k[0] in 'cn'), n)
    ok('les autres gardent le leur', all(n[k] == before[k] for k in n if k[0] in 'uv'), n)
    ok('catégories inchangées', g.evaluate('__T.cat()') == cats)
    ok('un seul abonnement', g.evaluate(SUBS) == [['Anthropic', 7, 'confirmé']], g.evaluate(SUBS))
    ok("l'ancien nom se cherche encore", g.evaluate("__T.hay(__T.tx()[0]).includes('claude')"))
    g.evaluate("(() => { const o = JSON.parse(JSON.stringify({ TX: __T.tx(), S: __T.S() })); __T.adopt(o); __T.render(); })()")
    ok('pareil au redémarrage', g.evaluate('__T.names()') == n and g.evaluate('__T.cat()') == cats)
    g.evaluate('__T.sameScan(true)')
    g.wait_for_timeout(300)
    ok('pas reproposé', g.evaluate('__T.sameProps().length') == 0, g.evaluate('JSON.stringify(__T.sameProps())'))
    g.evaluate("__T.openDetail('c1')")
    g.wait_for_timeout(400)
    ok('la fiche dit ce qui est regroupé', 'Regroupe' in g.evaluate("document.getElementById('dBody').textContent"))
    g.evaluate("document.querySelector('[data-unsame]').click()")
    g.wait_for_timeout(300)
    n = g.evaluate('__T.names()')
    ok('séparé', n['c1'] == before['c1'] and n['n5'] == 'Anthropic', n)
    b.close()
print('ÉCHECS', fails)
sys.exit(1 if fails else 0)
