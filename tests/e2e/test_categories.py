# Sous-catégories : icône pour chacune, identifiants uniques, recherche par nom, mot-clé, marque et faute de frappe, création directe. Données synthétiques.
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:900], flush=True)
    if not c:
        fails.append(n)


open('.tmp/tcg.html', 'w').write(
    open('dist/index.html')
    .read()
    .replace(
        'selWatch();\nboot();',
        'selWatch();window.__T={TX:()=>TX,S:()=>S,CATS,CAT,GROUPS,catFind,catList,E:Engine,openDetail,CKW,guess};boot();',
        1,
    )
)
# mot tapé -> catégorie attendue dans les 3 premières
Q = {
    'epicerie': 'epicerie',
    'épiceri': 'epicerie',
    'night shop': 'nightshop',
    'nuit': 'nightshop',
    'energie': 'energie',
    'boisson energisante': 'energy',
    'red bull': 'energy',
    'chaussette': 'chaussettes',
    'chausette': 'chaussettes',
    'calecon': 'chaussettes',
    'colonie': 'camps',
    'colo': 'camps',
    'concours': 'concours',
    'concours de sport': 'concours_sport',
    'tournoi': 'concours_sport',
    'cheval': 'equitation',
    'nike': 'vetements',
    'kfc': 'fastfood',
    'lidl': 'courses',
    'mcdo': 'fastfood',
    'basket': 'chaussures',
    'chaussures': 'chaussures',
    'essence': 'carburant',
    'puff': 'vape',
    'clope': 'cigarettes',
    'iphone': 'telephone',
    'ps5': 'console',
    'pokemon': 'cartes',
    'fleurs': 'fleurs',
    'dentiste': 'dentiste',
    'dents': 'dentiste',
    'x shop': 'sexshop',
    'truc': 'divers',
    'netflix': 'abo_video',
    'tinder': 'abo_rencontre',
    'piercing': 'tatouage',
    'pharmacie': 'sante',
    'noel': 'foire',
    'calculatrice': 'fournitures',
    'bac': 'concours_ecole',
    'lydia': 'vir_pote',
    'weidian': 'business',
    'parfun': 'parfum',
    'coiffeur': 'coiffeur',
    'billet avion': 'avion',
    'salle de sport': 'sport_abo',
    'proteine': 'nutrition',
    'muscu': 'sport_abo',
    'festival': 'festival',
    'ski': 'ski',
    'capote': 'contraception',
}
with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    pg = b.new_page(viewport={'width': 390, 'height': 844}, color_scheme='dark')
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.add_init_script(
        'setInterval(()=>{const s=document.querySelector("#sheet .onb");if(s)document.querySelector("#sheet [data-close]").click()},150)'
    )
    pg.goto(TMP_URL + '/tcg.html')
    pg.wait_for_timeout(1200)
    pg.click('#demoClear')
    r = pg.evaluate(
        "(()=>{const i=__T.CATS.map(c=>c[0]),n=__T.CATS.map(c=>c[1]+'/'+c[2]);return{n:i.length,dup:i.filter((x,k)=>i.indexOf(x)!==k),dn:n.filter((x,k)=>n.indexOf(x)!==k),ico:i.filter(x=>!document.getElementById('c-'+x)),grp:__T.CATS.filter(c=>!__T.GROUPS[c[1]]).map(c=>c[0]),kw:Object.keys(__T.CKW).filter(k=>!__T.CAT[k]),sym:[...document.querySelectorAll('symbol')].map(s=>s.id).filter((x,k,a)=>a.indexOf(x)!==k),list:__T.catList().length}})()"
    )
    print('  ', r['n'], 'catégories, liste pour Claude', r['list'], 'caractères')
    ok(
        'plus du double, uniques, chacune son icône et son groupe',
        r['n'] >= 265 and not (r['dup'] or r['dn'] or r['ico'] or r['grp'] or r['kw'] or r['sym']),
        r,
    )
    ok('liste envoyée à Claude raisonnable', r['list'] < 9000, r['list'])
    bad = []
    for q, w in Q.items():
        L = pg.evaluate("q=>__T.catFind(__T.E.normSearch(q)).map(c=>c[0])", q)
        if w not in L[:3]:
            bad.append((q, w, L[:5]))
    ok(f'recherche : {len(Q)} mots tapés, la bonne dans les 3 premières', not bad, bad)
    ok('charabia : rien', pg.evaluate("__T.catFind('zzkqx')") == [])
    csv = 'Date opération;Libellé;Montant\n2026-12-01;CARTE 01/12/26 BLURP;-12,00\n2026-12-02;CARTE 02/12/26 NIGHT SHOP LILLE;-8,00\n2026-12-03;CARTE 03/12/26 EPICERIE DU COIN;-5,00\n'
    open('.tmp/cg.csv', 'w').write(csv)
    pg.set_input_files('#fileIn', '.tmp/cg.csv')
    pg.wait_for_timeout(1200)
    pg.click('#commit')
    pg.wait_for_timeout(900)
    pg.click('#sheet [data-close]')
    ok(
        'night shop et épicerie classés tout seuls',
        pg.evaluate("__T.TX().map(t=>t.cat).sort()") == ['a_classer', 'epicerie', 'nightshop'],
        pg.evaluate("__T.TX().map(t=>[t.lbl,t.cat])"),
    )
    pg.evaluate("location.hash='#operations'")
    pg.wait_for_timeout(500)
    op = lambda: (
        pg.evaluate("__T.openDetail(__T.TX().find(t=>/BLURP/.test(t.lbl)).id)"),
        pg.wait_for_timeout(450),
        pg.click('.catbtn'),
        pg.wait_for_timeout(500),
    )
    op()
    pg.screenshot(path='.tmp/g1.png')
    pg.fill('#pcq', 'chaus')
    pg.wait_for_timeout(200)
    pg.screenshot(path='.tmp/g2.png')
    pg.fill('#pcq', 'chaussette')
    pg.press('#pcq', 'Enter')
    pg.wait_for_timeout(500)
    ok(
        'Entrée prend la première',
        pg.evaluate("__T.TX().find(t=>/BLURP/.test(t.lbl)).cat") == 'chaussettes',
    )
    op()
    pg.fill('#pcq', 'horse-ball du dimanche')
    pg.wait_for_timeout(200)
    pg.click('[data-pcmk]')
    pg.wait_for_timeout(500)
    ok(
        'créer directement ce qu\'on a tapé',
        pg.input_value('#ncN') == 'Horse-ball du dimanche',
        pg.input_value('#ncN'),
    )
    pg.click('#ncOk')
    pg.wait_for_timeout(500)
    ok(
        'catégorie créée et posée',
        pg.evaluate("__T.CAT[__T.TX().find(t=>/BLURP/.test(t.lbl)).cat].n")
        == 'Horse-ball du dimanche',
    )
    ok('trouvable ensuite', pg.evaluate("__T.catFind('dimanche').length") == 1)
    op()
    pg.click('[data-pgo=shopping]')
    pg.wait_for_timeout(400)
    n = pg.locator('#pcg .pgrid button').count()
    ok('groupe ouvert : toutes les sous-catégories', n >= 26, n)
    pg.screenshot(path='.tmp/g3.png')
    o = pg.evaluate(
        "[...document.querySelectorAll('#pcg .pgrid button')].filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.textContent)"
    )
    ok('aucun nom coupé', not o, o)
    pg.set_viewport_size({'width': 320, 'height': 640})
    pg.wait_for_timeout(300)
    o = pg.evaluate(
        "[...document.querySelectorAll('#pcg .pgrid button')].filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.textContent)"
    )
    ok('320 px : aucun nom coupé', not o, o)
    ok('zéro erreur', not errs, errs)
    b.close()
print('ÉCHECS', fails)
sys.exit(bool(fails))
