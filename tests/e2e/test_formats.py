# Import par l'écran : OFX, Excel, vrai et faux .xls, ZIP de la banque, fichiers refusés avec une phrase utile. Relevés inventés.
import io
import sys
import zipfile
from playwright.sync_api import sync_playwright
from common import TMP_URL, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:900], flush=True)
    if not c:
        fails.append(n)


open('.tmp/formats.html', 'w').write(classique().replace('selWatch();\nboot();', 'selWatch();window.__T=x=>eval(x);\nboot();', 1))


def ofx(acct, ops, bal):
    t = ''.join(f'<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>{d}<TRNAMT>{a}<FITID>{f}<NAME>{n}</STMTTRN>' for d, a, f, n in ops)
    return f'OFXHEADER:100\nDATA:OFXSGML\nCHARSET:1252\n\n<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><CURDEF>EUR<BANKACCTFROM><ACCTID>{acct}</BANKACCTFROM><BANKTRANLIST>{t}</BANKTRANLIST><LEDGERBAL><BALAMT>{bal}<DTASOF>20260930</LEDGERBAL></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>'


def xlsx(rows):
    cell = lambda v: f'<c><v>{v}</v></c>' if isinstance(v, (int, float)) else f'<c t="inlineStr"><is><t>{v}</t></is></c>'
    b = io.BytesIO()
    with zipfile.ZipFile(b, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('xl/workbook.xml', '<workbook><sheets><sheet name="Compte" r:id="r1"/></sheets></workbook>')
        z.writestr('xl/_rels/workbook.xml.rels', '<Relationships><Relationship Id="r1" Target="worksheets/sheet1.xml"/></Relationships>')
        z.writestr('xl/worksheets/sheet1.xml', '<worksheet><sheetData>' + ''.join('<row>' + ''.join(map(cell, r)) + '</row>' for r in rows) + '</sheetData></worksheet>')
    return b.getvalue()


def w(name, data):
    p = '.tmp/' + name
    open(p, 'wb').write(data if isinstance(data, bytes) else data.encode('latin1'))
    return p


COURANT = [('20260902', '-12.40', 'A1', 'EPICERIE EXEMPLE'), ('20260903', '-8,90', 'A2', 'CINEMA EXEMPLE'), ('20260905', '900.00', 'A3', 'VIREMENT EMPLOYEUR EXEMPLE')]
with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(TMP_URL + '/formats.html')
    pg.wait_for_function("window.__T&&!document.getElementById('boot')")
    pg.wait_for_timeout(600)
    pg.evaluate("__T('onbShown=true;closeSheet(true)')")

    def lire(*files, sel='#commit'):
        pg.set_input_files('#fileIn', list(files))
        pg.wait_for_selector(sel)
        pg.wait_for_timeout(350)
        return pg.inner_text('#sheet').replace('\xa0', ' ').replace('\u202f', ' ')

    def valider():
        pg.click('#commit')
        pg.wait_for_function("!document.getElementById('commit')")
        pg.wait_for_timeout(500)
        pg.evaluate("__T('closeSheet(true)')")
        return pg.evaluate("__T('TX.filter(t=>!t.demo).length')")

    t = lire(w('septembre.ofx', ofx('00012345678', COURANT, '1234.56')))
    ok('OFX : trois nouvelles, montant net juste', 'Importer 3 nouvelles' in t and '878,70' in t, t)
    pg.screenshot(path='.tmp/fo1.png')
    ok('OFX : importé', valider() == 3)
    ok('OFX : solde du fichier', pg.evaluate("__T('[S.bal.amt,S.bal.at,S.bal.acct]')") == [123456, '2026-09-30', 'n:00012345678'], pg.evaluate("__T('S.bal')"))
    t = lire(w('livret.ofx', ofx('00099999999', [('20260930', '4.00', 'B1', 'INTERETS')], '5000.00')))
    ok('un livret importé après', valider() == 4)
    ok('le solde reste celui du compte courant', pg.evaluate("__T('S.bal.amt')") == 123456, pg.evaluate("__T('S.bal')"))

    X = xlsx([['Date', 'Libellé', 'Montant'], ['02/09/2026', 'EPICERIE EXEMPLE', -12.4], ['06/09/2026', 'LIBRAIRIE EXEMPLE', -15.0]])
    z = io.BytesIO()
    with zipfile.ZipFile(z, 'w') as a:
        a.writestr('releve.xlsx', X)
        a.writestr('conditions.pdf', '%PDF-1.4')
    t = lire(w('banque.zip', z.getvalue()))
    ok('Excel dans un ZIP : le PDF à côté est signalé, pas bloquant', 'conditions.pdf' in t and 'Importer' in t, t)
    n = valider()
    r = pg.evaluate("__T(\"TX.filter(t=>/EPICERIE/.test(t.lbl)).length+'|'+TX.filter(t=>/LIBRAIRIE/.test(t.lbl)).length\")")
    ok("la même opération en OFX puis en Excel n'entre qu'une fois", r == '1|1' and n == 5, [r, n])

    t = lire(w('export.xls', '<table><tr><th>Date</th><th>Libell&eacute;</th><th>D&eacute;bit</th><th>Cr&eacute;dit</th></tr><tr><td>08/09/2026</td><td>FLEURISTE EXEMPLE</td><td>20,00</td><td></td></tr></table>'))
    ok('un tableau HTML nommé .xls', valider() == 6)

    t = lire(w('E42.xls', open('tests/fixtures/bnp.xls', 'rb').read()))
    ok('le .xls de BNP Paribas : quatre nouvelles, montant net juste', 'Importer 4 nouvelles' in t and '192,24' in t, t)
    ok("sans libellé, le type d'opération se lit en français", 'Prélèvement' in t and 'Fournisseur Été & Cœur' in t, t)
    noms = pg.evaluate("__T(\"['PRLV SEPA','VIR SEPA RECU','VIREMENT SEPA','PAIEMENT CB','ECHEANCE PRET','PRLV SEPA FOURNISSEUR EXEMPLE','CARTE 21/03 BOULANGERIE'].map(pretty)\")")
    ok("un vrai nom n'est pas pris pour un type", noms == ['Prélèvement', 'Virement reçu', 'Virement', 'Paiement par carte', 'Échéance de prêt', 'Fournisseur Exemple', 'Boulangerie'], noms)
    pg.screenshot(path='.tmp/fo3.png')
    ok('le .xls : importé', valider() == 10)
    t = lire(w('E43.xls', open('tests/fixtures/bnp.xls', 'rb').read()), sel='#sheet .sfoot [data-close]')
    ok('le même .xls une deuxième fois : rien à ajouter', 'nouvelle' not in t.lower() or '0' in t, t)
    pg.screenshot(path='.tmp/fo4.png')
    pg.evaluate("__T('closeSheet(true)')")

    t = lire(w('releve.pdf', '%PDF-1.7 ...'), sel='#sheet .sfoot [data-close]')
    ok('PDF : dit quoi faire', 'Rien à importer' in t and 'CSV' in t and 'OFX' in t, t)
    pg.screenshot(path='.tmp/fo2.png')
    pg.evaluate("__T('closeSheet(true)')")
    ok('aucune erreur', not errs, errs)
    b.close()
print('ÉCHECS', fails)
sys.exit(bool(fails))
