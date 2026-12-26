# Un téléphone resté sur « Billet » retrouve l'interface classique à la mise à jour, avec ses données. Données synthétiques.
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:900], flush=True)
    if not c:
        fails.append(n)


open('.tmp/habillage.html', 'w').write(
    classique().replace('selWatch();\nboot();', 'selWatch();window.__T=x=>eval(x);\nboot();', 1)
)
OPS = """() => {
  const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10) };
  const L = [];
  for (let i = 0; i < 40; i++) L.push({ id: 's' + i, src: 'import', lbl: 'CB LE COMPTOIR', amt: -900 - i, bd: day(i + 1), d: day(i + 1) + 'T12:30', acct: 'A', cat: 'resto', conf: 1, userCat: true });
  window.L = L;
  return __T("demo=false;onbShown=true;TX=window.L;Object.assign(S,{wiped:true,ui:'billet',start:'mois',vanne:'trash'});reindex();render();save(true)");
}"""
CLASSIC = "() => !document.documentElement.classList.contains('bill') && [...document.querySelectorAll('.bnav a')].map(a => a.hash).join() === '#accueil,#operations,#analyse,#plus'"

with sync_playwright() as p:
    g = getattr(p, ENG).launch().new_page(viewport={'width': 390, 'height': 844}, locale='fr-FR')
    errs = []
    g.on('pageerror', lambda e: errs.append(str(e)))
    ready = lambda: (g.wait_for_function("() => window.__T && !document.getElementById('boot')"), g.wait_for_timeout(300))
    ev = g.evaluate
    g.goto(TMP_URL + '/habillage.html')
    ready()
    ok('première ouverture : classique', ev(CLASSIC))
    ev(OPS)
    ev("() => { localStorage.setItem('budget-perso-habit', 'billet'); localStorage.removeItem('budget-perso-interface'); location.hash = ''; }")
    g.reload()
    ready()
    ok('un téléphone en Billet repasse en classique', ev(CLASSIC), ev("() => document.querySelector('.bnav').innerText"))
    ok("et s'ouvre sur l'accueil", ev("() => __T('view')") == 'accueil', ev("() => __T('view')"))
    ok('avec ses données', ev("() => __T('TX.length')") == 40, ev("() => __T('TX.length')"))
    ok('la phrase du haut est là', ev("() => (document.querySelector('#dash .vanne')?.innerText || '').length > 10"))

    ev("() => __T(\"nightDay=()=>true;S.liveTodo=[{}];render();0\")")
    g.wait_for_timeout(200)
    ok('un paiement à compléter ne la remplace pas', ev("() => !!document.querySelector('#dash .lvb') && !!document.querySelector('#dash .vanne')"))
    ev("() => __T('S.liveTodo=[];render();0')")
    g.wait_for_timeout(200)
    ok('ni sortie, ni boulot, ni calendrier ajoutés', ev("() => !document.querySelector('#dash .lvb') && !document.querySelector('.side [href=\"#calendrier\"]')"))

    ev("() => { location.hash = '#reglages/apparence'; }")
    g.wait_for_timeout(250)
    ev("() => document.querySelector('[data-ui=neuf]').click()")
    g.wait_for_timeout(1200)
    g.reload()
    ready()
    ok('Billet choisi exprès : gardé', ev("() => document.documentElement.classList.contains('bill')"))
    ev("() => { location.hash = '#reglages/apparence'; }")
    g.wait_for_timeout(250)
    ev("() => document.querySelector('[data-ui=classique]').click()")
    g.wait_for_timeout(1200)
    g.reload()
    ready()
    ok('classique choisi exprès : gardé', ev(CLASSIC))
    ok('aucune donnée perdue', ev("() => __T('TX.length')") == 40)
    ok('aucune erreur', not errs, errs)

print('test_habillage :', 'OK' if not fails else f'{len(fails)} échec(s)')
sys.exit(1 if fails else 0)
