# Les outils dans l'interface classique : « Je peux ? », calendrier, dettes, boulot, ce soir, questions. Données synthétiques.
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:900], flush=True)
    if not c:
        fails.append(n)


open('.tmp/outils.html', 'w').write(
    classique().replace('selWatch();\nboot();', 'selWatch();window.__T=x=>eval(x);\nboot();', 1)
)
OPS = """() => {
  const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10) };
  const L = [];
  for (let i = 0; i < 40; i++) L.push({ id: 's' + i, src: 'import', lbl: 'CB LE COMPTOIR', amt: -900 - i, bd: day(i + 1), d: day(i + 1) + 'T12:30', acct: 'A', cat: 'resto', conf: 1, userCat: true });
  window.L = L;
  return __T("demo=false;onbShown=true;TX=window.L;Object.assign(S,{wiped:true,jobs:[],shifts:[],dus:[],goals:[],plans:[],nights:[],vanne:'soft',rev:60000,revSet:true,budget:90000,bal:{amt:50000,at:dkey(new Date()),ts:Date.now(),src:'toi'}});reindex();render();save(true)");
}"""

with sync_playwright() as p:
    g = getattr(p, ENG).launch().new_page(viewport={'width': 390, 'height': 844}, locale='fr-FR')
    errs = []
    g.on('pageerror', lambda e: errs.append(str(e)))
    g.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    ev = g.evaluate
    g.goto(TMP_URL + '/outils.html')
    g.wait_for_function("() => window.__T && !document.getElementById('boot')")
    ev(OPS)
    txt = lambda v: ev("v => document.getElementById('v-' + v).innerText", v)

    def tool(name):
        ev("() => { location.hash = '#plus'; }")
        g.wait_for_timeout(200)
        g.click(f'.clt a[href="#{name}"]')
        g.wait_for_timeout(250)

    def back(where):
        g.click('#back')
        g.wait_for_timeout(250)
        return ev("() => __T('view')") == where

    ev("() => { location.hash = '#plus'; }")
    g.wait_for_timeout(250)
    ok('Plus garde sa liste, avec Comptes', ev("() => document.querySelectorAll('#v-plus .menu > *').length") == 9 and all(x in g.inner_text('#v-plus .menu') for x in ['Comptes', 'Carte de tes dépenses']))
    ok('cinq outils sans Claude', ev("() => [...document.querySelectorAll('.clt a')].map(a => a.hash).join()") == '#jepeux,#calendrier,#dettes,#boulot,#sortie', ev("() => [...document.querySelectorAll('.clt a')].map(a => a.hash).join()"))

    tool('jepeux')
    g.fill('#cnV', '12,50')
    g.fill('#cnN', 'livre')
    ok('un petit prix passe', 'Oui' in txt('jepeux') and 'Livre, 12,50' in txt('jepeux').replace('\u202f', ' ').replace('\xa0', ' '), txt('jepeux'))
    ok('les champs restent en place pendant la frappe', ev("() => document.activeElement.id") == 'cnN')
    ev("() => __T('S.jobs=[{id:\"p\",n:\"Drive\",r:1000,pd:5,nx:true}];S.shifts=[{id:\"q\",j:\"p\",d:mToday(),a:0,b:480,p:0}];S.bal.amt=200000;S.budget=90000;render();0')")
    rav = ev("() => __T('stats(0).rav')")
    free = ev("() => __T('budgetCaps(canBuy(0)).left')")
    ok('« Je peux ? » ne promet jamais plus que l’accueil', free <= rav, (free, rav))
    g.fill('#cnV', str(rav // 100 + 40))
    ok('au-dessus du budget mais pas du compte : serré', 'Serré' in txt('jepeux') and 'budget' in txt('jepeux'), txt('jepeux'))
    ev("() => __T('S.jobs=[];S.shifts=[];S.bal.amt=50000;render();0')")
    g.fill('#cnV', '4000')
    ok('un gros prix ne passe pas', 'Non' in txt('jepeux'), txt('jepeux'))
    g.fill('#cnV', '30')
    g.click('[data-cplan]')
    g.wait_for_timeout(250)
    ok('« Plus tard » le garde et revient à Plus', ev("() => __T('view')") == 'plus' and ev("() => __T('S.plans.length')") == 1)
    tool('jepeux')
    ok('un achat prévu est listé', 'Achats prévus' in txt('jepeux') and 'Livre' in txt('jepeux'), txt('jepeux'))
    g.click('[data-cgo]')
    g.wait_for_timeout(250)
    ok('le toucher le rejoue', ev("() => document.getElementById('cnV').value") == '30', ev("() => document.getElementById('cnV').value"))
    n = ev("() => __T('TX.length')")
    g.click('[data-ctake]')
    g.wait_for_timeout(300)
    ok('« Je le prends » note la dépense et ferme le projet', ev("() => __T('TX.length')") == n + 1 and ev("() => !!__T('S.plans[0].done')"))

    tool('calendrier')
    ok('le calendrier s’ouvre', ev("() => document.querySelectorAll('#v-calendrier [data-cd]').length") >= 28)
    ok('retour ramène à Plus', back('plus'))

    tool('dettes')
    ok('aucune dette : la page le dit', 'Les comptes sont bons' in txt('dettes'), txt('dettes'))
    g.click('#v-dettes [data-dun]')
    g.fill('#duW', 'Lucas')
    g.fill('#duA', '12')
    g.click('#duOk')
    g.wait_for_timeout(400)
    ok('une dette ajoutée apparaît', 'Lucas' in txt('dettes') and '12' in txt('dettes'), txt('dettes'))
    ev("() => { location.hash = '#accueil'; }")
    g.wait_for_timeout(300)
    g.click('#dash .homef > summary')
    g.wait_for_timeout(200)
    g.click('#dash [data-act=owed]')
    g.wait_for_timeout(300)
    ok('la carte de l’accueil ouvre la page', ev("() => __T('view')") == 'dettes')
    ok('et retour ramène à l’accueil', back('accueil'), ev("() => __T('view')"))

    tool('boulot')
    g.fill('#j0R', '10')
    g.fill('#j0N', 'Boulangerie')
    g.click('[data-j0ok]')
    g.wait_for_timeout(300)
    ok('un boulot se crée', 'Boulangerie' in txt('boulot') and ev("() => !!document.getElementById('jbG')"), txt('boulot'))
    g.click('#v-boulot [data-jbjob]')
    g.wait_for_timeout(300)
    ok('ses réglages s’ouvrent', ev("() => document.getElementById('joN')?.value") == 'Boulangerie')
    ev("() => __T('closeSheet(true);0')")
    ev("() => __T(\"shiftAdd([{d:mToday(),a:0,b:1799}]);save();render();0\")")
    g.wait_for_timeout(500)
    ok('au travail, le compteur tourne', ev("() => !!document.getElementById('jbL')"), txt('boulot')[:200])
    was = ev("() => document.getElementById('jbN').textContent")
    g.wait_for_timeout(4200)
    ok('et avance', ev("() => document.getElementById('jbN').textContent") != was, was)

    tool('sortie')
    ok('ce soir propose une somme', ev("() => /\\d/.test(document.getElementById('ntB').textContent)"))
    g.click('[data-ntgo]')
    g.wait_for_timeout(300)
    g.click('[data-nta="0"]')
    g.wait_for_timeout(300)
    ok('une touche ajoute une dépense', 'dépensés' in txt('sortie'), txt('sortie'))
    ev("() => { location.hash = '#accueil'; }")
    g.wait_for_timeout(300)
    ok('sortie lancée : l’accueil la montre avec sa phrase', ev("() => !!document.querySelector('#dash .lvb') && !!document.querySelector('#dash .vanne')"))
    g.click('#dash .lvb')
    g.wait_for_timeout(300)
    g.click('[data-nts]')
    g.wait_for_timeout(300)
    ok('elle se termine', 'Nouvelle sortie' in txt('sortie'), txt('sortie'))
    ok('ni couleur plein écran ni fond de Billet', ev("() => !document.documentElement.dataset.tone && !document.getElementById('nlv')"))

    ev("""() => __T(`S.ia=true;sample=Object.assign(async()=>({}),{task:async()=>({text:JSON.stringify({calculs:[],titre:'Rien',texte:'Rien de spécial.',dessin:-1,suites:['Et avant ?'],geste:{quoi:'aucun'}})})});render();0`)""")
    tool('demande')
    ok('la page de questions s’ouvre', ev("() => !!document.getElementById('akI')"))
    g.fill('#akI', 'Pourquoi je dépense plus ?')
    g.press('#akI', 'Enter')
    g.wait_for_timeout(1200)
    ok('une question a sa réponse', 'Pourquoi je dépense plus' in txt('demande'), txt('demande'))
    ok('retour ramène aux questions', back('demande') and 'Tes questions' in txt('demande'), txt('demande'))
    g.click('#v-demande [data-page]')
    g.wait_for_timeout(300)
    g.click('[data-akx]')
    g.wait_for_timeout(400)
    ok('une question s’efface', ev("() => __T('S.asks.length')") == 0 and ev("() => __T('view+subView')") == 'demande', ev("() => __T('view+subView')"))

    ev("() => { location.hash = '#accueil'; }")
    g.wait_for_timeout(250)
    ev("() => { location.hash = '#reglages/app'; }")
    g.wait_for_timeout(250)
    ok('ouvrir une partie des réglages, puis sortir sans tourner en rond', back('reglages') and back('accueil'), ev("() => __T('view+subView')"))

    wide = []
    for w in (320, 390):
        g.set_viewport_size({'width': w, 'height': 700})
        for v in ('plus', 'jepeux', 'jepeux/8900%7Cun%20casque%20au%20nom%20vraiment%20tres%20long', 'dettes', 'boulot', 'sortie', 'demande', 'calendrier'):
            ev("v => { location.hash = '#' + v; }", v)
            g.wait_for_timeout(200)
            x = ev("() => document.documentElement.scrollWidth - innerWidth")
            small = ev("""() => [...document.querySelectorAll('main:not([hidden]) :is(button,a.tile,input,select):not([hidden])')].filter(b => { const r = b.getBoundingClientRect(); return r.width && r.height < 42 && !b.closest('.jbs,.cal,.mseg') && !b.matches('.jbs,.cd,.msh,[tabindex="-1"]') }).map(b => b.outerHTML.slice(0, 90))""")
            if x > 0 or small:
                wide.append((w, v, x, small[:2]))
    ok('rien ne déborde, tout se touche au doigt', not wide, wide)
    ok('aucune erreur', not errs, errs)

print('test_outils :', 'OK' if not fails else f'{len(fails)} échec(s)')
sys.exit(1 if fails else 0)
