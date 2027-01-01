# « Faire mon budget avec Claude » : ce qui part, ce qui est refusé, appliquer puis annuler. Et les
# questions proposées sur la page Claude. Relais simulé, données synthétiques.
import json
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'chromium'
SHOT = sys.argv[2] if len(sys.argv) > 2 else ''
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:700], flush=True)
    if not c:
        fails.append(n)


open('.tmp/repartir.html', 'w').write(classique().replace('selWatch();\nboot();', 'selWatch();window.__T=x=>eval(x);\nboot();', 1))
SEED = """() => {
  const now = new Date(), D = n => __T('ymd')(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n)), L = [];
  let i = 0;
  const add = (n, lbl, amt, cat) => L.push({ id: 'q' + i++, src: 'import', lbl, amt, bd: D(n), d: D(n) + 'T12:30', acct: 'A', cat, conf: 1, csrc: 'toi', userCat: true });
  for (let n = 130; n > 0; n--) {
    if (n % 7 === 0) add(n, 'CB LIDL', -3000, 'courses');
    if (n % 7 === 3) add(n, 'CB BAR DU COIN', -2500, 'bar');
    if (n % 15 === 5) add(n, 'CB VETEMENTS TEST', -2200, 'vetements');
    if (n % 30 === 10) add(n, 'VIR SALAIRE BOULANGERIE', 60000, 'rev_job');
    if (n % 30 === 12) add(n, 'PRLV SEPA NETFLIX', -1349, 'abo_video');
  }
  add(0, 'CB BAR DU COIN', -3500, 'bar');
  window.__L = L; window.__calls = []; window.__res = { error: 'upstream' };
  return __T(`(()=>{demo=false;onbShown=true;TX=__L;S={...JSON.parse(JSON.stringify(DEF)),wiped:true,vannes:'non',onbSteps:ONB_STEPS.slice(),autoBud:{on:true,style:'habits',t:'pct',v:10,o:{}},bal:{amt:20000,at:mToday(),ts:1,src:'toi'}};reindex();_ba=null;sample=Object.assign(async()=>({}),{task:async(n,d,o)=>{__calls.push([n,JSON.parse(JSON.stringify(d))]);await new Promise(r=>setTimeout(r,20));const x=typeof __res==='function'?__res(d):__res;if(x.error)throw Object.assign(new Error('x'),{code:x.error});return{text:JSON.stringify(x)}}});S.ia=true;location.hash='#budgets';render()})()`);
}"""

with sync_playwright() as p:
    g = getattr(p, ENG).launch().new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2 if SHOT else 1, color_scheme='dark', reduced_motion='reduce').new_page()
    errs = []
    g.on('pageerror', lambda e: errs.append(str(e)))
    g.goto(TMP_URL + '/repartir.html')
    g.wait_for_function("!!window.__T && !document.getElementById('boot')")
    g.set_default_timeout(8000)
    T = lambda js: g.evaluate('js => __T(js)', js)
    W = g.wait_for_timeout
    shot = lambda n: SHOT and g.screenshot(path=f'{SHOT}/{n}.png')
    g.evaluate(SEED)
    W(400)
    ok('budgets : le bouton se voit sans défiler', g.locator('#bcO').bounding_box()['y'] < 700)
    shot('1-budgets')
    before = T("JSON.stringify(['autoBud','budLock','budget','bud','epargne'].map(k=>S[k]??null))")

    # Claude ne répond pas : la répartition de l'app, dite comme telle
    g.click('#bcO')
    ok('le revenu connu est en grisé', g.get_attribute('#bcI', 'placeholder') != '' and g.input_value('#bcI') == '')
    shot('2-questions')
    g.fill('#bcI', '20')
    g.fill('#bcS', '30')
    g.click('#bcGo')
    ok('garder plus que ce qui rentre : refusé', g.query_selector('.ferr') is not None and not g.evaluate('__calls.length'))
    g.fill('#bcI', '400')
    g.click('#bcGo')
    g.wait_for_selector('#bcOk')
    ok('sans réponse : c’est dit', "Claude n'a pas répondu" in g.inner_text('#sheet'), g.inner_text('#sheet'))
    vals = lambda: {e.get_attribute('data-bce'): int(float((e.input_value() or '0').replace(',', '.'))) for e in g.query_selector_all('[data-bce]')}
    v = vals()
    spent = {k: T(f"Math.ceil((stats(0).sp.m[{k!r}]||0)/100)") for k in v}
    left = lambda inc, save: inc - save - T("Object.values(mtFixed(stats(0))).reduce((a,b)=>a+b,0)") / 100
    ok('sans réponse : rien sous le déjà dépensé', v['soiree'] >= 35 and all(v[k] >= spent[k] for k in v), (v, spent))
    ok('sans réponse : tout rentre', sum(v.values()) <= max(left(400, 30), sum(spent.values())) + 0.01, (v, left(400, 30)))

    # Claude répond, en dépassant et avec un chiffre inventé
    g.evaluate("""() => { __res = d => ({ parts: d.familles.map((f, i) => ({ i, montant: f.famille.startsWith('Sorties') ? 5 : 900, pourquoi: i ? 'Ça peut attendre' : 'Coupe 777 € vite' })).concat({ i: 99, montant: 5, pourquoi: 'x' }), texte: 'Tu gardes de quoi manger, les sorties prennent.' }) }""")
    g.click('#bcB')
    g.click('[data-bck="bouffe"]')
    g.fill('#bcI', '600')
    g.fill('#bcS', '50')
    g.click('#bcGo')
    g.wait_for_selector('#bcOk')
    W(200)
    call = g.evaluate('__calls.at(-1)')
    sent = json.dumps(call, ensure_ascii=False)
    ok('envoi : des totaux, aucune opération', call[0] == 'budget' and sorted(call[1]) == sorted(['ton', 'revenus', 'de_cote', 'a_repartir', 'jours', 'charges', 'familles']) and not any(x in sent for x in ['LIDL', 'BAR DU', 'NETFLIX', 'BOULANGERIE']), sent)
    ok('envoi : ce qu’on refuse de couper', [f['garder'] for f in call[1]['familles'] if f['famille'] == 'Alimentation'] == [True], call[1]['familles'])
    v = vals()
    txt = g.inner_text('#sheet')
    ok('réponse : ramenée dans le budget', sum(v.values()) <= left(600, 50) + 0.01 and v['soiree'] >= 35, (v, left(600, 50)))
    ok('réponse : un chiffre inventé n’est pas montré', '777' not in txt and 'les sorties prennent' in txt, txt)
    shot('3-proposition')
    g.fill('[data-bce="bouffe"]', '9000')
    ok('corriger : le dépassement se voit', 'En trop' in g.inner_text('#sheet'))
    g.fill('[data-bce="bouffe"]', '120')
    ok('rien n’a changé avant « Appliquer »', T("JSON.stringify(['autoBud','budLock','budget','bud','epargne'].map(k=>S[k]??null))") == before)
    g.click('#bcOk')
    W(300)
    ok('appliqué', T('stats(0).dispo') == 55000 and T("envOf('bouffe')") == 12000 and T("envOf('soiree')") == v['soiree'] * 100, T('[S.budget,S.bud]'))
    shot('4-applique')
    g.click('#toast button')
    W(200)
    ok('annulé, tout revient', json.loads(T("JSON.stringify(['autoBud','budLock','budget','bud','epargne'].map(k=>S[k]??null))")) == json.loads(before))

    # Une réponse piégée
    g.evaluate("""() => { __res = { parts: [{ i: 0, montant: 50, pourquoi: '<img src=x onerror=window.__pwn=1>' }], texte: '<img src=x onerror=window.__pwn=1>' } }""")
    g.click('#bcO')
    g.click('#bcGo')
    g.wait_for_selector('#bcOk')
    W(150)
    ok('réponse piégée : du texte', not g.evaluate('window.__pwn') and not g.query_selector('#sheet img'))
    T('closeSheet(true);1')
    T("S.ia=false;render();1")
    ok('sans Claude : pas de bouton', g.query_selector('#bcO') is None)
    T("S.ia=true;location.hash='#demande';1")
    W(400)

    # La page Claude, avant toute question
    g.click('.aki button')
    ok('question vide : le champ est prêt', g.evaluate("document.activeElement.id") == 'akI')
    g.evaluate("() => { __calls = []; __res = { calculs: [], titre: 'Oui', texte: 'Voilà.', dessin: -1, suites: [], geste: { quoi: 'aucun' } } }")
    q = g.inner_text('[data-akq]')
    g.click('[data-akq]')
    W(500)
    ok('question proposée : elle part', g.evaluate("__calls.filter(c=>c[0]==='repondre').length") == 1 and q in g.inner_text('#v-demande') and 'Voilà' in g.inner_text('#v-demande'), g.inner_text('#v-demande'))
    ok('aucune erreur', not errs, errs)

    # Les fêtes : une fois par jour toute seule, et à chaque fois qu'on touche la phrase
    for d, kind in [('2026-12-25', 'neige'), ('2027-01-01', 'feu')]:
        c = g.context.browser.new_context(viewport={'width': 390, 'height': 844}, color_scheme='dark')
        f = c.new_page()
        f.on('pageerror', lambda e: errs.append(str(e)))
        f.clock.install(time=d + 'T15:00:00')
        f.goto(TMP_URL + '/repartir.html')
        f.wait_for_function("!!window.__T && !document.getElementById('boot')")
        f.evaluate(SEED)
        f.evaluate("() => __T(`S.vannes='';location.hash='#accueil';render()`)")
        f.clock.run_for(900)
        ok(f'{kind} : à l’ouverture', f.query_selector('.fest.' + kind) is not None)
        f.clock.run_for(1500)
        if SHOT:
            f.screenshot(path=f'{SHOT}/5-{kind}.png')
        f.clock.run_for(6000)
        gone = f.query_selector('.fest') is None
        f.evaluate("document.querySelector('.vanne').click()")
        ok(f'{kind} : part, puis revient au toucher', gone and f.query_selector('.fest.' + kind) is not None, gone)
        c.close()
    ok('fêtes : aucune erreur', not errs, errs)

print('\n%d ÉCHEC' % len(fails) if fails else '\nTOUT PASSE')
sys.exit(1 if fails else 0)
