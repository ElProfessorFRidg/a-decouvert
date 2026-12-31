# Le nom d'un endroit dans une phrase, les stats, et « Tout est trié » sur un téléphone. Données synthétiques.
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:600], flush=True)
    if not c:
        fails.append(n)


NOW = "const D0=Date,N0=+new D0(2026,9,18,12);window.Date=class extends D0{constructor(...a){a.length?super(...a):super(N0)}static now(){return N0}}"
# Dix semaines : 5 € par jour chez Lidl sauf le mercredi, 60 € le samedi au Beffroi. Le loyer ne compte pas.
DATA = """TX=[];const add=(id,d,lbl,amt,cat,x)=>TX.push(E.derive({id,src:'import',acct:'x',lbl,mer:lbl,amt,bd:d.slice(0,10),pdate:d.slice(0,10),d,time:d.slice(11),created:1,cat,csrc:'dictionnaire',conf:1,...x}));
for(let i=0;i<70;i++){const D=addD(new Date(),-i),k=dkey(D),w=D.getDay();if(w!==3)add('l'+i,k+'T18:10','Lidl',-500,'courses');if(w===6)add('b'+i,k+'T22:30','Beffroi',-6000,'bar')}
add('loyer','2026-10-07T09:00','Loyer',-60000,'loyer');add('gros','2026-10-09T15:00','Zara',-15000,'vetements');
for(let i=1;i<8;i++)add('r'+i,dkey(addD(new Date(),-i))+'T10:00','Lea Martin',500,'rev_remb');
demo=false;onbShown=true;S.onbSteps=ONB_STEPS.slice();S.vannes='trash';S.accounts=[{id:'x',name:'Compte'}];reindex();location.hash='#trier';render()"""
NOMS = [
    ('Beffroi', 'bar', 'le Beffroi', 'au Beffroi'),
    ('Opera Corner', 'nightshop', "l'Opera Corner", "à l'Opera Corner"),
    ('Le Gambrinus', 'bar', 'le Gambrinus', 'au Gambrinus'),
    ('La Cave', 'bar', 'la Cave', 'à la Cave'),
    ('Taverne Flamande', 'resto', 'la Taverne Flamande', 'à la Taverne Flamande'),
    ('3 Brasseurs', 'bar', 'les 3 Brasseurs', 'aux 3 Brasseurs'),
    ('Au Bureau', 'bar', 'Au Bureau', 'au Bureau'),
    ('Chez Marcel', 'resto', 'Chez Marcel', 'chez Marcel'),
    ('Lidl', 'courses', 'Lidl', 'chez Lidl'),
    ("McDonald's", 'fastfood', "McDonald's", "chez McDonald's"),
]

with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    open('.tmp/phrases.html', 'w').write(classique().replace('selWatch();\nboot();', 'selWatch();window.__T=x=>eval(x);\nboot();', 1))
    for w, h in [(320, 568), (402, 874)]:
        pg = b.new_context(viewport={'width': w, 'height': h}, locale='fr-FR', timezone_id='Europe/Paris', reduced_motion='reduce').new_page()
        pg.set_default_timeout(20000)
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.add_init_script(NOW)
        pg.goto(TMP_URL + '/phrases.html')
        pg.wait_for_function("window.__T&&!document.getElementById('boot')")
        T = lambda x: pg.evaluate('x=>window.__T(x)', x)
        T(DATA)
        pg.wait_for_timeout(300)
        r = pg.evaluate("[...document.querySelectorAll('#v-trier .tdr')].map(e=>e.getBoundingClientRect()).map(r=>[r.left,r.top,r.width,r.bottom])")
        ok(f'{w} : « Tout est trié » empile ses cartes sur toute la largeur', len(r) == 2 and r[1][1] >= r[0][3] and min(r[0][2], r[1][2]) > w * 0.85, r)
        over = pg.evaluate("""[...document.querySelectorAll('#v-trier .tdl')].filter(l=>{const a=l.querySelector('.tdm'),z=l.querySelector('.tdb'),v=a.querySelector('.tn'),n=a.querySelector('.sp');
          return n.clientWidth<30||v.scrollWidth>v.clientWidth+1||(z&&v.getBoundingClientRect().right>z.getBoundingClientRect().left)}).length""")
        ok(f'{w} : nom, montant et bouton se lisent sur chaque ligne', over == 0 and pg.query_selector('#v-trier .tdl'), over)
        T("location.hash='#analyse'")
        pg.click('[data-anat=habitudes]')
        t = pg.inner_text('.stats').replace('\u202f', ' ').replace('\xa0', ' ')
        ok(f'{w} : le jour le plus cher, en moyenne et sans le loyer', 'Le samedi, ton jour le plus cher : 65 €' in t and 'Mercredi' in t, t)
        ok(f'{w} : où, quand et combien', all(x in t for x in ['18 h à 19 h', 'Beffroi', 'Lidl', 'Zara', '150 €', 'Vendredi 9 octobre']) and 'Loyer' not in t, t)
        ok(f'{w} : rien ne dépasse', pg.evaluate('document.documentElement.scrollWidth') <= w)
        pg.click('[data-st^="d:"]')
        pg.wait_for_timeout(300)
        ok(f'{w} : une stat mène à ses opérations', T('view') == 'operations' and pg.evaluate("document.querySelectorAll('#list .tx').length") == 2, T('view'))
        ok(f'{w} : aucune erreur', not errs, errs[:3])
    for n, c, the, at in NOMS:
        r = T(f'[nameThe({n!r},{c!r}),nameAt({n!r},{c!r})]')
        ok(f'« {at} »', r == [the, at], r)
    r = T("tuFill('{m}, 5 fois. Le patron de {m}. Va chez {m}.',{m:'Beffroi',c:'bar'})")
    ok('majuscule au début, contraction au milieu', r == 'Le Beffroi, 5 fois. Le patron du Beffroi. Va au Beffroi.', r)
    r = T("lifeText('Le patron de [L1] te fait la bise, pas la remise.',{facts:['[L1] : 5 fois'],names:{L1:'Beffroi'}})")
    ok('les phrases de Claude aussi', r == 'Le patron du Beffroi te fait la bise, pas la remise.', r)
    L = T("tuLines(vanFacts(),vanHab(vanFacts())).map(x=>[x[4],x[1]])")
    ok('le jour le plus cher sert aux phrases du haut', any(k == 'jour' and 'samedi' in x for k, x in L), sorted({k for k, _ in L}))
    ok('aucun trou ni nom sans son article', L and not any('{' in x or 'chez Beffroi' in x or 'undefined' in x for _, x in L), L[:5])
    b.close()
print('ÉCHECS :', fails if fails else 'aucun')
sys.exit(1 if fails else 0)
