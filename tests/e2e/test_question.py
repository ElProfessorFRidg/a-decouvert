# Une question à Claude : ce qui part, les calculs de l'app, un chiffre inventé, l'arrêt, les gestes. Relais simulé, données synthétiques.
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, billet

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:900], flush=True)
    if not c:
        fails.append(n)


open('.tmp/question.html', 'w').write(
    billet().replace('selWatch();\nboot();', 'selWatch();window.__T=x=>eval(x);\nboot();', 1)
)
SEED = """() => {
  const now = new Date(), D = n => __T('ymd')(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n)), L = [];
  let i = 0;
  const add = (n, lbl, amt, cat, x = {}) => L.push({ id: 'q' + i++, src: 'import', lbl, amt, bd: D(n), d: D(n) + 'T12:30', acct: 'A', cat, conf: 1, csrc: 'toi', userCat: true, ...x });
  for (let n = 100; n >= 0; n--) {
    if (n % 7 === 0) add(n, 'CB LIDL', -3000, 'courses');
    if (n % 7 === 3) add(n, 'CB UBER EATS', -2000, 'livraison');
    if (n % 30 === 10) add(n, 'VIR SALAIRE BOULANGERIE', 60000, 'rev_job');
    if (n % 30 === 12) add(n, 'PRLV SEPA NETFLIX', -1349, 'abo_video');
  }
  add(4, 'VIR SEPA M. JEAN DUVAL', -4200, 'divers');
  add(6, 'VIR SEPA MME ZOE MARTIN', 5000, 'rev_autre');
  window.__L = L;
  window.__calls = [];
  window.__plan = [];
  window.__use = () => __T(`(()=>{sample=Object.assign(async()=>({}),{task:async(n,d,o)=>{__calls.push([n,JSON.parse(JSON.stringify(d)),o]);await new Promise(r=>setTimeout(r,20));const x=__plan.length>1?__plan.shift():__plan[0];if(x.error)throw Object.assign(new Error('x'),{code:x.error});return{text:JSON.stringify(x)}}});S.ia=true})()`);
  return __T(`(()=>{demo=false;onbShown=true;TX=__L;S={...JSON.parse(JSON.stringify(DEF)),wiped:true,taux:1100,budget:50000,bal:{amt:20000,at:mToday(),ts:1,src:'toi'},goals:[{n:'Permis',t:120000,s:54000,d:'2030-01-01',h:[]}]};reindex();_ba=null;__use();location.hash='#mois';render()})()`);
}"""
VIDE = {'calculs': [], 'titre': '', 'texte': '', 'dessin': -1, 'suites': [], 'geste': {'quoi': 'aucun'}}

with sync_playwright() as p:
    g = getattr(p, ENG).launch().new_context(viewport={'width': 390, 'height': 844}).new_page()
    errs = []
    g.on('pageerror', lambda e: errs.append(str(e)))
    g.goto(TMP_URL + '/question.html')
    g.wait_for_function("!!window.__T && !document.getElementById('boot')")
    T = lambda js: g.evaluate('js => __T(js)', js)
    g.evaluate(SEED)

    def ask(text, plan, thread=''):
        g.evaluate('p => { __plan = p; __calls = [] }', plan)
        g.evaluate('([t, i]) => { __T(`askGo(${JSON.stringify(t)}, ${JSON.stringify(i)});0`) }', [text, thread])
        for _ in range(40):
            g.wait_for_timeout(50)
            if not T('!!qBusy'):
                break
        g.wait_for_timeout(100)
        # La phrase perso de l'accueil part toute seule après 2,5 s : ce n'est pas un tour
        return [c for c in g.evaluate('() => __calls') if c[0] == 'repondre']

    page = lambda: g.inner_text('#v-demande')

    # Chaque calcul tourne, sur ces données puis sur rien
    ALL = """(c) => { const r = __T('qRun')(c); return r && { d: r.d, l: r.l, k: r.vue?.k || '', bad: /NaN|undefined|Infinity|Invalid|null/.test(JSON.stringify(r.l) + r.d) } }"""
    KINDS = [{'quoi': k, 'du': '', 'au': ''} for k in ['compter', 'comparer', 'lister', 'budget', 'solde', 'simuler', 'abonnements', 'revenus', 'objectifs']]
    KINDS += [{'quoi': 'compter', 'du': '', 'au': '', 'par': x} for x in ['commerce', 'famille', 'categorie', 'jour', 'semaine', 'mois', 'jour_semaine', 'heure']]
    KINDS += [{'quoi': 'simuler', 'du': '', 'au': '', 'baisses': [{'famille': 'Alimentation', 'pct': 50}], 'arrets': ['Netflix', 'Zorglub'], 'achat': 89, 'gain': 50}]
    R = [g.evaluate(ALL, c) for c in KINDS]
    ok('calculs : tous répondent, sans trou', all(r and r['l'] and not r['bad'] for r in R), [r for r in R if not r or r['bad']])
    ok('calculs : un inconnu ne fait rien', g.evaluate(ALL, {'quoi': 'constructor', 'du': '', 'au': ''}) is None)
    n = T("TX.filter(t=>/UBER/.test(t.lbl)).length")
    r = g.evaluate(ALL, {'quoi': 'compter', 'du': '', 'au': '', 'commerces': ['uber eats']})
    ok('compter : le total de l’app', r['l'][0] == T(f"'total : '+f0({n * 2000})+', {n} opérations'"), r)
    r = g.evaluate(ALL, {'quoi': 'compter', 'du': '', 'au': '', 'commerces': ['Zorglub']})
    ok('compter : un commerçant inconnu n’est pas « tout »', 'Aucun commerçant' in r['l'][0], r)
    r = g.evaluate(ALL, {'quoi': 'simuler', 'du': '', 'au': '', 'arrets': ['Netflix']})
    ok('simuler : couper Netflix rapporte son prix', T("f0(1349)") in ' '.join(r['l']), r)
    r = g.evaluate(ALL, {'quoi': 'lister', 'du': '', 'au': ''})
    ok('personne : jamais nommée', 'uval' not in str(r) and 'un paiement sans nom' in str(r), r)
    r = g.evaluate(ALL, {'quoi': 'lister', 'du': '', 'au': '', 'sens': 'entrees'})
    ok('personne : ni pour une entrée', 'artin' not in str(r).replace('martinet', ''), r)

    # Le tour complet
    C = {'quoi': 'compter', 'du': '', 'au': '', 'familles': [], 'commerces': ['Uber Eats'], 'par': 'mois'}
    tot = T(f'f0({n * 2000})')
    fin = {**VIDE, 'titre': tot, 'texte': f'{tot} chez Uber Eats, {n} fois.', 'dessin': 0, 'suites': ['Et Lidl ?'], 'geste': {'quoi': 'budget', 'famille': 'Alimentation', 'montant': 120, 'nom': '', 'date': ''}}
    calls = ask('combien chez uber eats en vrai ?', [{**VIDE, 'calculs': [C]}, fin])
    ok('tour : un calcul puis la réponse', [c[0] for c in calls] == ['repondre', 'repondre'] and len(calls[1][1]['calculs']) == 1, [c[1]['calculs'] for c in calls])
    sent = str(calls)
    ok('envoi : ni libellé, ni personne', 'VIR SEPA' not in sent and 'CB ' not in sent and 'uval' not in sent and 'DUVAL' not in sent)
    ok('envoi : ce que le relais attend', sorted(calls[0][1]) == sorted(['question', 'ton', 'aujourdhui', 'jour', 'situation', 'categories', 'commerces', 'echanges', 'calculs', 'dernier_tour', 'chiffre_faux']), sorted(calls[0][1]))
    ok('écran : chiffre, phrase et dessin', tot in g.inner_text('#akT') and 'chez Uber Eats' in page() and g.query_selector('.akc') is not None, page())
    ok('écran : d’où ça vient', 'total : ' in g.text_content('.akd').replace('\xa0', ' '), g.text_content('.akd'))
    g.click('[data-akg]')
    ok('geste : le budget est réglé', T('S.bud.bouffe') == 12000, T('S.bud'))
    g.click('#toast button')
    ok('geste : annulé', T('S.bud.bouffe ?? 0') != 12000, T('S.bud'))
    th = T('S.asks[0].id')
    calls = ask('et en novembre ?', [{**VIDE, 'titre': 'Oui', 'texte': 'Pareil.'}], th)
    ok('suite : la question d’avant est rappelée', calls[0][1]['echanges'][0]['question'].startswith('combien chez uber') and T('S.asks.length') == 1, calls[0][1]['echanges'])
    ok('suite : l’ancienne reste lisible', 'Juste avant' in page())

    # Un chiffre qui n'existe pas
    faux = {**VIDE, 'titre': '777 €', 'texte': 'Tu as 777 € de côté.'}
    calls = ask('combien de côté en vrai ?', [{**VIDE, 'calculs': [C]}, faux, {**VIDE, 'titre': 'Aucune idée', 'texte': 'Tes comptes ne le disent pas.'}])
    ok('chiffre inventé : Claude recommence sans lui', calls[-1][1]['chiffre_faux'] == '777 €' and 'Aucune idée' in page(), [calls[-1][1]['chiffre_faux'], page()])
    ask('combien de côté, sérieux ?', [{**VIDE, 'calculs': [C]}, faux])
    ok('chiffre inventé deux fois : jamais affiché', '777' not in page() and g.query_selector('.akc') is not None, page())

    # Il ne s'arrête jamais de calculer
    calls = ask('une boucle sans fin ?', [{**VIDE, 'calculs': [C, C]}])
    ok('boucle : quatre tours au plus', len(calls) <= 5 and calls[-1][1]['dernier_tour'] is True, len(calls))

    # Coupure et arrêt
    ask('et sans réseau ?', [{'error': 'upstream'}])
    ok('coupure : dite, avec « Réessayer »', g.query_selector('[data-akr]') is not None, page())
    g.evaluate('p => { __plan = p }', [{**VIDE, 'titre': 'Voilà', 'texte': 'De retour.'}])
    g.click('[data-akr]')
    g.wait_for_timeout(400)
    ok('coupure : reprise', 'De retour' in page(), page())
    T("(()=>{const s=sample;sample=Object.assign(async()=>({}),{task:()=>new Promise(()=>{})});askGo('une question très longue ?');setTimeout(()=>sample=s,50)})()")
    g.wait_for_timeout(300)
    ok('attente : montrée', 'Claude choisit' in page(), page())
    g.click('[data-aks]')
    ok('arrêt : rendu tout de suite', not T('!!qBusy') and 'Arrêté' in page(), page())

    # La barre
    F = lambda t: T(f"qFit({t!r}, readBar({t!r}, {{names: merNames()}}))")
    ok('barre : une vraie question va à Claude', F('pourquoi je suis à sec avant la fin du mois') == 'claude', F('pourquoi je suis à sec avant la fin du mois'))
    ok('barre : une dépense reste une dépense', F('kebab 8,50') == '' and F('kebab 8,50 hier soir') == '', F('kebab 8,50 hier soir'))
    ok('barre : la réponse immédiate reste', F('combien en livraison en novembre') == 'aussi', F('combien en livraison en novembre'))
    T('S.ia=false')
    ok('barre : sans Claude, rien de proposé', F('pourquoi je suis à sec avant la fin du mois') == '')
    T('S.ia=true')

    # Rien dans les relevés, et une sauvegarde piégée
    T('TX=[];S.goals=[];S.bal=undefined;reindex();_ba=null;0')
    R = [g.evaluate(ALL, c) for c in KINDS]
    ok('sans opération : aucun plantage', all(r and r['l'] and not r['bad'] for r in R), [r for r in R if not r or r['bad']])
    r = T("""(()=>{const x={app:'budget-perso',TX:[],S:{v:2,asks:[{id:'a',L:[]},{id:'b',L:'x'},{id:'c',L:[{q:1,C:[]}]},{id:'d',L:[{q:'ok',C:[{d:'<b>',l:['<img src=x onerror=window.__pwn=1>'],vue:{k:'cols',rows:[{n:'<img src=x onerror=window.__pwn=1>',v:'1"onload='}]}}],r:{titre:'Oui',texte:'<img src=x onerror=window.__pwn=1>',suites:['"><img src=x onerror=window.__pwn=1>'],dessin:0,geste:{quoi:'achat',nom:'<img src=x onerror=window.__pwn=1>',montant:5,date:'x'}}}]}]}};const o=E.checkBackup(x,DEF);S.asks=x.S.asks.slice(3);return o.S.asks.map(a=>a.id)})()""")
    ok('sauvegarde : questions abîmées jetées', r == ['d'], r)
    g.evaluate("() => { location.hash = '#demande/d' }")
    g.wait_for_timeout(400)
    ok('sauvegarde piégée : rien ne s’exécute', not g.evaluate('() => window.__pwn') and 'Oui' in page(), page())
    g.click('[data-akx]')
    g.wait_for_timeout(200)
    ok('effacer : la question part', T('S.asks.length') == 0)
    ok('aucune erreur', not errs, errs)

print('test_question :', 'OK' if not fails else f'{len(fails)} échec(s)')
sys.exit(bool(fails))
