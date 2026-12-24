# Relevé BoursoBank : solde de chaque jour, contrôle au centime, commentaire et catégorie parente. Données synthétiques.
import sys, datetime as dt
from playwright.sync_api import sync_playwright
from common import TMP_URL

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:400], flush=True)
    if not c:
        fails.append(n)


T = dt.date.today()
H = '"Date Opération";"Date Valeur";Libellé;"Libellé Suggéré";Catégorie;"Catégorie Parente";Solde;Commentaire;"Numéro Compte";"Libellé Compte";Solde;Pointage'
eur = lambda c: f'{c/100:.2f}'.replace('.', ',')
O = [
    (40, 'VIR SALAIRE', 'Salaire fixe', 'Revenus du travail', 45000, ''),
    (38, 'CARREFOUR CITY', 'Alimentation', 'Vie quotidienne', -2310, ''),
    (38, 'ZORGLUB 77', 'Truc bizarre', 'Mouvements internes débiteurs', -1000, ''),
    (30, 'KFC', 'Restaurants, bars', 'Loisirs et sorties', -1290, 'anniv Tom'),
    (22, 'FNAC', 'Non catégorisé', 'Non catégorisé', -5999, ''),
    (15, 'DECATHLON', 'Non catégorisé', 'Non catégorisé', -3450, ''),
    (9, 'KFC', 'Restaurants, bars', 'Loisirs et sorties', -1130, ''),
    (5, 'LIDL', 'Alimentation', 'Vie quotidienne', -1875, ''),
    (2, 'VIR ARGENT DE POCHE', 'Virements reçus', '', 3000, ''),
]


def csv(path, skip=(), bal=True):
    b = 12000
    D = {}
    for n, *_, v, c in O:
        b += v
        D[n] = b
    R = []
    for i, (n, l, cat, par, v, c) in enumerate(O):
        if i in skip:
            continue
        d = T - dt.timedelta(days=n)
        lb = l if l.startswith('VIR') else f'CARTE {d:%d/%m/%y} {l} CB*1234'
        R.append(
            f'{d};{d};"{lb}";"{l.title()}";"{cat}";"{par}";{eur(v)};{c};000999;Bourso;{eur(D[n]) if bal else ""};Non'
        )
    open(path, 'w').write(H + '\n' + '\n'.join(R[::-1]) + '\n')


csv('.tmp/so1.csv')
csv('.tmp/so2.csv', (4,))
csv('.tmp/so3.csv', (), False)
open('.tmp/tso.html', 'w').write(
    open('dist/index.html')
    .read()
    .replace(
        'selWatch();\nboot();',
        'selWatch();window.__T={TX:()=>TX,S:()=>S,gaps,balNow,balSheet,audSheet,reindex,save,render};boot();',
        1,
    )
)
with sync_playwright() as p:
    b = getattr(p, ENG).launch()

    def page():
        pg = b.new_context(viewport={'width': 390, 'height': 844}, color_scheme='dark').new_page()
        pg.errs = []
        pg.on('pageerror', lambda e: pg.errs.append(str(e)))
        pg.add_init_script(
            'setInterval(()=>{const s=document.querySelector("#sheet .onb");if(s)document.querySelector("#sheet [data-close]").click()},100)'
        )
        pg.goto(TMP_URL + '/tso.html')
        pg.wait_for_timeout(1000)
        pg.click('#demoClear')
        return pg

    def imp(pg, f):
        pg.set_input_files('#fileIn', f)
        pg.wait_for_selector('#commit')
        pg.wait_for_timeout(500)
        pg.click('#commit')
        pg.wait_for_timeout(1500)
        t = pg.inner_text('#sheet')
        pg.click('#sheet [data-close]')
        pg.wait_for_timeout(500)
        return t

    pg = page()
    t = imp(pg, '.tmp/so1.csv')
    ok('import complet : solde vérifié', "collent à celui de ta banque" in t, t)
    r = pg.evaluate(
        "()=>[__T.balNow().v,__T.gaps().length,__T.TX().find(t=>t.lbl.includes('KFC')&&t.note)?.note,__T.TX().find(t=>/ZORGLUB/.test(t.lbl)).cat]"
    )
    ok('solde actuel = dernier jour du relevé', r[0] == 12000 + sum(x[4] for x in O), r)
    ok('commentaire de la banque repris en note', r[2] == 'anniv Tom', r)
    ok('catégorie parente utilisée si l\'autre est inconnue', r[3] == 'transfert', r)
    pg.evaluate("__T.balSheet()")
    pg.wait_for_timeout(700)
    r = pg.inner_text('#sheet')
    ok(
        'courbe et point le plus bas',
        'Au plus bas' in r and pg.query_selector('.solc .l') is not None,
        r,
    )
    pg.screenshot(path='.tmp/so1.png')
    pg.click('#sheet [data-close]')
    pg.wait_for_timeout(500)
    ok('aucune erreur', not pg.errs, pg.errs)
    pg = page()
    t = imp(pg, '.tmp/so2.csv')
    ok('opération absente du relevé : signalée', "1 écart" in t, t)
    r = pg.evaluate("__T.gaps()")
    ok(
        'montant manquant au centime, bons jours',
        len(r) == 1 and r[0]['v'] == -5999 and not r[0]['dup'],
        r,
    )
    pg.evaluate("__T.audSheet()")
    pg.wait_for_timeout(700)
    pg.screenshot(path='.tmp/so2.png')
    ok('dans le contrôle', 'Dépenses manquantes' in pg.inner_text('#sheet'))
    fin = 12000 + sum(x[4] for x in O)
    F = lambda c: f'{c/100:.2f}'.replace('.', ',')
    r = pg.inner_text('#sheet').replace('\u202f', '')
    ok(
        'écart : solde de la banque et solde estimé côte à côte',
        'Solde de la banque' in r and 'Estimé par l\'app' in r,
        r,
    )
    pg.click('#sheet [data-close]')
    pg.wait_for_timeout(500)
    pg.evaluate("__T.balSheet()")
    pg.wait_for_timeout(700)
    r = pg.inner_text('#sheet')
    ok(
        'fiche du solde : vrai, d\'après les opérations, écart',
        F(fin) in r and F(fin + 5999) in r and '59,99' in r,
        r,
    )
    pg.screenshot(path='.tmp/so3.png')
    pg.fill('#balIn', '400')
    pg.wait_for_timeout(200)
    ok(
        'solde tapé différent : écart affiché en direct',
        F(fin) in pg.inner_text('#balD') and '29,46' in pg.inner_text('#balD'),
        pg.inner_text('#balD'),
    )
    pg.click('#balGap')
    pg.wait_for_timeout(900)
    pg.click('[data-au=gok]')
    pg.wait_for_timeout(300)
    ok('« C\'est bon » retenu', pg.evaluate("__T.gaps().length") == 0)
    pg.click('#sheet [data-close]')
    pg.wait_for_timeout(500)
    imp(pg, '.tmp/so1.csv')
    ok(
        'le bon relevé comble le trou, sans doublon',
        pg.evaluate("[__T.TX().length,__T.gaps().length].join()") == f'{len(O)},0',
    )
    pg.evaluate(
        "()=>{const T=__T.TX(),t=T.find(x=>/LIDL/.test(x.lbl));T.push({...t,id:'dbl'});__T.reindex();__T.save()}"
    )
    r = pg.evaluate("__T.gaps()")
    ok('doublon repéré par le solde', len(r) == 1 and r[0]['dup'], r)
    # déjà importé avant : le même relevé n'ajoute que les soldes
    pg = page()
    t = imp(pg, '.tmp/so3.csv')
    ok(
        'relevé sans solde : rien d\'inventé',
        pg.evaluate("!__T.S().bal&&!Object.keys(__T.S().daybal||{}).length") and 'colle' not in t,
        t,
    )
    pg.set_input_files('#fileIn', '.tmp/so1.csv')
    pg.wait_for_selector('#balKeep')
    pg.wait_for_timeout(400)
    pg.click('#balKeep')
    pg.wait_for_timeout(700)
    r = pg.evaluate(
        "()=>[__T.TX().length,Object.values(__T.S().daybal)[0]&&Object.keys(Object.values(__T.S().daybal)[0]).length,__T.S().bal.amt]"
    )
    ok('réimport : soldes ajoutés, aucune opération en plus', r[0] == len(O) and r[1] == 8, r)
    ok('aucune erreur (2)', not pg.errs, pg.errs)
    b.close()
print('ÉCHECS', fails)
sys.exit(bool(fails))
