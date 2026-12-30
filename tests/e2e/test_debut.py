# Premier lancement : l'exemple, la page de départ, aucun chiffre inventé une fois l'exemple vidé, puis le premier relevé. Données inventées.
import json
import re
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:900], flush=True)
    if not c:
        fails.append(n)


open('.tmp/debut.html', 'w').write(classique().replace('selWatch();\nboot();', 'selWatch();window.__T=x=>eval(x);\nboot();', 1))
with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    pg = b.new_page(viewport={'width': 320, 'height': 700})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(TMP_URL + '/debut.html')
    pg.wait_for_function("window.__T&&!document.getElementById('boot')")
    pg.wait_for_timeout(500)
    text = lambda s: pg.inner_text(s).replace('\xa0', ' ').replace('\u202f', ' ')

    def va(h):
        pg.evaluate(f"location.hash='#{h}'")
        pg.wait_for_timeout(250)
        return text('#v-' + h)

    ok("l'exemple est annoncé", pg.is_visible('#demoBar'))
    pg.click('#demoClear')
    pg.wait_for_timeout(300)
    t = text('#dash')
    ok('page de départ : quatre choix', all(x in t for x in ('Importer un relevé', 'Ajouter une dépense', 'Restaurer une sauvegarde', "Voir l'exemple")), t)
    ok('page de départ : aucun montant', '€' not in t, t)
    H = pg.evaluate("[...document.querySelectorAll('.start button')].map(x=>[x.offsetHeight,x.scrollWidth>x.clientWidth+1])")
    ok('boutons assez grands, rien de coupé à 320 px', all(h >= 44 and not c for h, c in H), H)
    for h in ('budgets', 'jepeux', 'plus', 'reglages'):
        t = va(h)
        ok(f'{h} : pas de budget que personne n\'a choisi', '470' not in t and 'Erreur' not in t, t)
    for h, want in (('operations', 'Aucune opération'), ('analyse', 'Aucune dépense'), ('abonnements', 'Aucun'), ('trier', 'Rien à trier'), ('imports', 'Aucun import'), ('demande', 'Importer un relevé'), ('calendrier', 'Ajouter mon solde'), ('dettes', 'Ajouter une dette')):
        t = va(h)
        ok(f'{h} vide : une suite, pas d\'erreur', want in t and 'Erreur' not in t, t)
    ok('opérations vides : ni filtres ni total', not pg.is_visible('#chips') and not pg.is_visible('#tot'))
    va('budgets')
    pg.click('#v-budgets .addf summary')
    pg.fill('#gN', 'Permis')
    pg.fill('#gT', '900')
    pg.evaluate("document.getElementById('gD').selectedIndex=5")
    pg.evaluate("document.getElementById('gOk').click()")
    ok('un objectif sans relevé', 'Permis' in text('#v-budgets'), text('#v-budgets'))
    pg.click('#bSet')
    pg.wait_for_timeout(300)
    ok('fixer son budget ouvre les étapes', 'Tu es' in text('#sheet'), text('#sheet'))
    pg.evaluate("__T('closeSheet(true)')")
    pg.evaluate("location.hash='#accueil'")
    pg.wait_for_timeout(300)
    pg.click('#stDemo')
    pg.wait_for_timeout(300)
    ok("l'exemple revient", pg.is_visible('#demoBar') and pg.is_visible('#dash .front'))
    pg.click('#demoClear')
    pg.wait_for_timeout(200)
    pg.reload()
    pg.wait_for_function("window.__T&&!document.getElementById('boot')")
    pg.wait_for_timeout(500)
    ok('rouverte : toujours la page de départ', pg.is_visible('.start'))
    pg.evaluate("window.__in=null;HTMLInputElement.prototype.click=function(){window.__in=this}")
    pg.click('#stBk')
    ok('restaurer ouvre le choix de fichier', pg.evaluate("[__in&&__in.type,__in&&/json/.test(__in.accept)]") == ['file', True])
    sv = {'app': 'budget-perso', 'S': {'v': 2, 'rev': 90000, 'revSet': True}, 'TX': [{'id': 'a1', 'src': 'import', 'd': '2026-12-01', 'bd': '2026-12-01', 'lbl': 'EPICERIE EXEMPLE', 'amt': -1240, 'cat': 'courses'}]}
    pg.evaluate("x=>{const d=new DataTransfer();d.items.add(new File([x],'s.json'));__in.files=d.files;__in.dispatchEvent(new Event('change'))}", json.dumps(sv))
    pg.wait_for_timeout(400)
    t = text('#sheet')
    ok('restaurer depuis la page de départ', '1 opérations' in t or '1 opération' in t, t)
    ok('singulier juste', not re.search(r'\b1 opérations|\b0 imports|\b0 règles', t), t)
    ok('aucune erreur', not errs, errs)
    b.close()
print('ÉCHECS', fails)
sys.exit(bool(fails))
