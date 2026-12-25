# Plafond carte sur 30 jours glissants : calcul refait à part en Python, bornes exactes (30e jour), rien d'autre que la carte, réglage, dépassement, plusieurs comptes. Données synthétiques.
import sys, datetime as dt
from playwright.sync_api import sync_playwright
from common import TMP_URL

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
open('.tmp/tplf.html', 'w').write(
    open('dist/index.html')
    .read()
    .replace(
        'selWatch();\nboot();',
        'selWatch();window.__T={disp,TX:()=>TX,S:()=>S,cardRoll,E:Engine,save,render};boot();',
        1,
    )
)
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:300], flush=True)
    if not c:
        fails.append(n)


T = dt.date.today()
D = lambda n: T - dt.timedelta(days=n)
f = lambda d: d.strftime('%d/%m/%y')
# (jours avant aujourd'hui, libellé, montant, compte pour la carte ?)
R = [
    (0, 'CARTE %s CARREFOUR CITY LILLE', 12.40, 1),
    (1, 'CARTE %s ZALANDO', 89.90, 1),
    (14, 'PAIEMENT PSC PSCD LILLE KFC CARTE 4974', 11.20, 1),
    (3, 'PRLV SEPA FREE MOBILE', 19.99, 0),
    (4, 'VIR INST LOYER COLOC', 300, 0),
    (5, 'RETRAIT DAB %s LILLE', 60, 0),
    (7, 'CARTE %s DECATHLON CB*1234', 45.50, 1),
    (12, 'PAIEMENT PSC %s KFC LILLE CARTE 4974', 11.20, 1),
    (20, 'CHEQUE 0012345', 70, 0),
    (25, 'COTISATION CARTE VISA', 6.5, 0),
    (28, 'CARTE %s SNCF CONNECT', 38, 1),
    (29, 'CARTE %s FNAC LILLE', 100, 1),
    (30, 'CARTE %s APPLE STORE', 500, 0),
    (45, 'CARTE %s IKEA', 200, 0),
]


def csv(rows, acct='000123'):
    o = [
        '"Date Opération";"Date Valeur";Libellé;"Libellé Suggéré";Catégorie;"Catégorie Parente";Montant;Commentaire;"Numéro Compte";"Libellé Compte";Solde;Pointage'
    ]
    for n, l, a, _ in rows:
        bd = min(T, D(n) + dt.timedelta(days=1)).isoformat()
        o.append(
            f'{bd};{bd};"{l%f(D(n)) if "%s" in l else l}";"";"";"";{-a:.2f};"";"{acct}";"Compte";312,45;0'.replace(
                f'{-a:.2f}', f'{-a:.2f}'.replace('.', ',')
            )
        )
    return '\n'.join(o)


open('.tmp/plf.csv', 'w').write(csv(R).replace('PSCD', D(14).strftime('%d%m')))
open('.tmp/plf2.csv', 'w').write(csv([(2, 'CARTE %s MONOPRIX', 50, 1)], '000999'))
want = round(sum(r[2] for r in R if r[3]) * 100)
with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    pg = b.new_page(viewport={'width': 390, 'height': 844}, color_scheme='dark')
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.add_init_script(
        'setInterval(()=>{const s=document.querySelector("#sheet .onb");if(s)document.querySelector("#sheet [data-close]").click()},150)'
    )
    pg.goto(TMP_URL + '/tplf.html')
    pg.wait_for_timeout(900)
    pg.click('#demoClear')

    def imp(n):
        pg.set_input_files('#fileIn', '.tmp/' + n)
        pg.wait_for_timeout(1300)
        pg.click('#commit')
        pg.wait_for_timeout(1300)
        pg.click('#sheet [data-close]')
        pg.wait_for_timeout(300)

    imp('plf.csv')
    pg.evaluate("location.hash='#accueil'")
    pg.wait_for_timeout(900)
    c = pg.evaluate(
        "(()=>{const c=__T.cardRoll();return{u:c.used,n:c.n,free:c.free.map(f=>[f.on,f.v])}})()"
    )
    ok('total carte sur 30 jours, au centime', c['u'] == want, (c, want))
    ok('7 paiements carte, ni retrait, ni prélèvement, ni virement, ni chèque', c['n'] == 7, c)
    ok(
        'le 30e jour compte encore, le 31e non',
        c['free'][0] == [(T + dt.timedelta(days=1)).isoformat(), 10000],
        c['free'],
    )
    ok('tout se libère, rien de perdu', sum(x[1] for x in c['free']) == want)
    n = pg.evaluate("__T.TX().filter(t=>/PSC/.test(t.lbl)).map(t=>[t.pdate,__T.disp(t)])")
    ok(
        '« PAIEMENT PSC » : date d\'achat et nom propres',
        sorted(n) == sorted([[D(12).isoformat(), n[0][1]], [D(14).isoformat(), n[0][1]]])
        and n[0][1] == 'KFC',
        n,
    )
    pg.click('.homef > summary')
    ok('sans plafond : invitation à le définir', 'Définir' in pg.inner_text('.rmd[data-act=cap]'))
    pg.click('[data-act=cap]')
    pg.wait_for_timeout(700)
    pg.fill('#cpV', '400')
    pg.wait_for_timeout(200)
    ok(
        'aperçu en direct sans enregistrer',
        'Il te reste' in pg.inner_text('#cpTop') and pg.evaluate("__T.S().cardCap??null") is None,
        pg.inner_text('#cpTop'),
    )
    pg.screenshot(path='.tmp/cap-sheet.png')
    pg.click('#cpOk')
    pg.wait_for_timeout(1500)
    ok('enregistré', pg.evaluate("__T.S().cardCap") == 40000)
    t = pg.inner_text('.capc').replace('\u202f', ' ').replace('\xa0', ' ')
    ok(
        'accueil : reste et total',
        f'{round((40000-want)/100)} €' in t and f'{round(want/100)} € / 400 €' in t,
        t,
    )
    ok('accueil : ce qui se libère demain', '+100 € demain' in t, t)
    pg.evaluate("document.querySelector('.capc').scrollIntoView({block:'center'})")
    pg.wait_for_timeout(500)
    pg.screenshot(path='.tmp/cap-home.png')
    ok(
        'ma part et remboursement ne changent pas le plafond',
        pg.evaluate(
            "(()=>{const t=__T.TX().find(x=>/ZALANDO/.test(x.lbl));t.part=1000;__T.S().updatedAt++;const u=__T.cardRoll().used;delete t.part;return u})()"
        )
        == want,
    )
    pg.evaluate("__T.S().cardCap=25000;__T.save();__T.render()")
    pg.wait_for_timeout(900)
    t = pg.inner_text('.capc').replace('\u202f', ' ').replace('\xa0', ' ')
    ok(
        'dépassement annoncé avec le retour sous le plafond',
        'dépassé' in t
        and 'Repasse dessous demain' in t
        and pg.evaluate("document.querySelector('.capc').classList.contains('over')"),
        t,
    )
    pg.click('.capc')
    pg.wait_for_timeout(700)
    pg.screenshot(path='.tmp/cap-over.png')
    bx = pg.locator('#cpG').bounding_box()
    pg.mouse.move(bx['x'] + bx['width'] * 0.3, bx['y'] + 60)
    pg.mouse.down()
    pg.wait_for_timeout(150)
    ok(
        'courbe : lire un jour',
        pg.evaluate(
            "!document.querySelector('.cpt').hidden&&/€/.test(document.querySelector('.cpt').textContent)"
        ),
    )
    pg.mouse.up()
    pg.fill('#cpV', 'abc')
    pg.click('#cpOk')
    pg.wait_for_timeout(200)
    ok(
        'valeur invalide refusée',
        pg.evaluate("__T.S().cardCap") == 25000
        and pg.evaluate("!document.getElementById('sheet').hidden"),
    )
    pg.keyboard.press('Escape')
    pg.wait_for_timeout(500)
    ok('fermer sans enregistrer ne change rien', pg.evaluate("__T.S().cardCap") == 25000)
    imp('plf2.csv')
    pg.evaluate("location.hash='#accueil'")
    pg.wait_for_timeout(700)
    ok(
        'deux comptes : tout est compté par défaut',
        pg.evaluate("__T.cardRoll().used") == want + 5000,
    )
    pg.click('.capc')
    pg.wait_for_timeout(600)
    v = pg.evaluate("[...document.querySelectorAll('#cpA option')].map(o=>o.value)")
    A = pg.evaluate("__T.TX().find(t=>/MONOPRIX/.test(t.lbl)).acct")
    pg.evaluate(
        "a=>{const s=document.getElementById('cpA');s.value=a;s.dispatchEvent(new Event('change',{bubbles:true}))}",
        A,
    )
    pg.click('#cpOk')
    pg.wait_for_timeout(500)
    ok(
        'choisir le compte de la carte',
        len(v) == 3 and pg.evaluate("__T.cardRoll().used") == 5000,
        v,
    )
    pg.click('.capc')
    pg.wait_for_timeout(600)
    pg.click('#cpNo')
    pg.wait_for_timeout(500)
    ok('retirer le plafond', pg.evaluate("__T.S().cardCap") is None)
    pg.evaluate("location.hash='#reglages/argent'")
    pg.wait_for_timeout(600)
    pg.fill('#s-cardCap', '600')
    pg.press('#s-cardCap', 'Tab')
    pg.wait_for_timeout(300)
    a = pg.evaluate("__T.S().cardCap")
    pg.fill('#s-cardCap', '')
    pg.press('#s-cardCap', 'Tab')
    pg.wait_for_timeout(300)
    ok(
        'réglable et effaçable dans Réglages',
        a == 60000 and pg.evaluate("__T.S().cardCap") is None,
        a,
    )
    K = pg.evaluate(
        "['CARTE 01/02 LIDL','CB LIDL','FACTURE CARTE DU 050126 FNAC CARTE 4974XX','ACHAT CB FNAC','PAIEMENT PAR CARTE X','PAIEMENT PRLV EDF','VIR SEPA CARTE KADO','CARTE 01/02 RETRAIT DAB','AVOIR','SPOTIFY'].map(__T.E.payKind)"
    )
    ok('libellés de plusieurs banques', K == ['card'] * 5 + ['other'] * 3 + ['', ''], K)
    ok('zéro erreur', not errs, errs)
    b.close()
print('ÉCHECS', fails)
sys.exit(bool(fails))
