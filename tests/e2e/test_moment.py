# La phrase du haut sur ce que tu viens de payer : ce qui part à Claude, ce qui est jeté, une
# seule fois d'office, puis mêlée au reste, et oubliée au bout de cinq heures. Données synthétiques.
import json
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'chromium'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:900], flush=True)
    if not c:
        fails.append(n)


open('.tmp/moment.html', 'w').write(classique().replace('selWatch();\nboot();', 'selWatch();window.__T=x=>eval(x);\nboot();', 1))
SEED = """() => {
  const L = []; let i = 0;
  const add = (d, h, lbl, amt, cat) => L.push({ id: 'q' + i++, src: 'import', lbl, amt, bd: d, ud: d + 'T' + h, d: d + 'T' + h, acct: 'A', cat, conf: 1, csrc: 'toi', userCat: true });
  for (let n = 1; n < 29; n++) { const d = '2026-12-' + String(n).padStart(2, '0'); add(d, '12:30', 'CB LIDL', -1200, 'courses'); if (n % 3 === 0) add(d, '21:10', 'CB BAR DU COIN', -1500, 'bar'); }
  add('2026-12-31', '15:00', 'CB VIEUX MAGASIN', -999, 'courses');
  add('2026-12-31', '23:10', 'CB BAR DU COIN', -1500, 'bar');
  add('2027-01-01', '02:20', 'CB LE MACUMBA', -3500, 'bar');
  add('2027-01-01', '10:00', 'CB PHARMACIE TEST', -777, 'pharmacie');
  add('2027-01-01', '11:40', 'CB MCDO', -1100, 'fastfood');
  window.__L = L; window.__calls = [];
  window.__say = ['[L2] à 2 h, et là tu marches comme un pingouin.', 'T’as claqué 999 € cette nuit.', '[L9] te salue bien bas ce matin.', 'On en reparle demain, champion.', 'Ton burger fait le travail d’un infirmier.'];
  return __T(`(()=>{demo=false;onbShown=true;TX=__L;S={...JSON.parse(JSON.stringify(DEF)),wiped:true,vannes:'trash',onbSteps:ONB_STEPS.slice()};reindex();_ba=null;sample=Object.assign(async()=>({}),{task:async(n,d)=>{__calls.push([n,JSON.parse(JSON.stringify(d))]);return{text:JSON.stringify({phrases:n==='moment'?__say:[]})}}});S.ia=true;location.hash='#accueil';render()})()`);
}"""

with sync_playwright() as p:
    g = getattr(p, ENG).launch().new_context(viewport={'width': 390, 'height': 844}, timezone_id='Europe/Paris', reduced_motion='reduce').new_page()
    errs = []
    g.on('pageerror', lambda e: errs.append(str(e)))
    g.clock.install(time='2027-01-01T13:00:00+01:00')
    g.goto(TMP_URL + '/moment.html')
    g.wait_for_function("!!window.__T && !document.getElementById('boot')")
    T = lambda js: g.evaluate('js => __T(js)', js)
    moms = lambda: [c[1] for c in g.evaluate('__calls') if c[0] == 'moment']
    g.evaluate(SEED)
    g.clock.run_for(3000)
    C = moms()
    ok('à l’arrivée : une demande', len(C) == 1, C)
    f = C[0]['faits']
    sent = json.dumps(C, ensure_ascii=False)
    ok('envoi : date et heure', (C[0]['date'], C[0]['heure']) == ('2027-01-01', 13), C[0])
    ok('envoi : la nuit et aujourd’hui, chacun à son heure', any(x.startswith('Cette nuit à 2 h') and '35' in x for x in f) and any(x.startswith("Aujourd'hui à 11 h") for x in f) and any(x.startswith('Cette nuit en tout') and '50' in x for x in f), f)
    ok('envoi : ni nom de commerce, ni santé, ni la veille après-midi', not any(x in sent.upper() for x in ['MACUMBA', 'MCDO', 'COIN', 'PHARMA', '777', 'VIEUX', '9,99']), sent)
    L = T('S.vM.L.map(x=>x.t)')
    ok('réponse : chiffre, repère ou « demain » faux, jetés', len(L) == 2 and 'acumba' in L[0] and '[' not in L[0], L)
    seq = T("Array.from({length:40},()=>vanHome())")
    ok('montrée une fois d’office', seq[0] in L or seq[1] in L, seq[:3])
    ok('pas de fixette : le reste parle d’autre chose', sum(x in L for x in seq) == 2, [x for x in seq if x in L])
    T('S.vq=[];1')
    ok('cinq heures après : oubliée', T('momPool().length') == 2 and T('(()=>{const a=S.vM.at;S.vM.at-=5.1*36e5;const n=momPool().length;S.vM.at=a;return n})()') == 0)
    ask = lambda mins: (g.clock.run_for(mins * 60000), g.evaluate("() => __T(`momAsk()`)"), len(moms()))[-1]
    ok('rien de neuf : pas de nouvelle demande', ask(150) == 1, len(moms()))
    add = "TX.push({...TX.at(-1),id:'n'+TX.length});reindex();1"
    T(add)
    ok('un nouvel achat : une deuxième', ask(1) == 2, len(moms()))
    T(add)
    ok('jamais plus de deux par jour', ask(150) == 2, len(moms()))
    r = T("(()=>{const o=E.checkBackup({app:'budget-perso',TX:[],S:{v:2,vM:{at:'x',L:[{k:1}]}}},DEF);return o.S.vM===undefined})()")
    ok('sauvegarde abîmée : jetée', r is True, r)
    ok('aucune erreur', not errs, errs)

print('\n%d ÉCHEC' % len(fails) if fails else '\nTOUT PASSE')
sys.exit(1 if fails else 0)
