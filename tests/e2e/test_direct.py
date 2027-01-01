# Paiements en direct et sortie : ce que l'iPhone a reçu app fermée, ce qu'il peut répondre seul, la soirée. iPhone simulé, données synthétiques.
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, billet

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:900], flush=True)
    if not c:
        fails.append(n)


open('.tmp/direct.html', 'w').write(
    billet().replace('selWatch();\nboot();', 'selWatch();window.__T=x=>eval(x);\nboot();', 1)
)
FAKE = """(() => {
  window.sent = []; window.phone = [];
  window.nativeUsable = async () => { while (document.getElementById('boot')) await new Promise(r => setTimeout(r, 50)); };
  window.nativeVault = window.nativeClaude = { linked: false, address: '' };
  window.nativeApp = {
    version: '1', build: '1', system: '18.5', can: n => ['live', 'night', 'go', 'widgets', 'reminders', 'place', 'roast'].includes(n),
    check: async () => ({}), restart() {}, copy() {},
    tell: async (action, value) => {
      sent.push([action, JSON.parse(JSON.stringify(value ?? null))]);
      if (action === 'arrivals') return { items: JSON.parse(JSON.stringify(phone)) };
      if (action === 'arrived') { if (window.cut) throw new Error('coupé'); phone = phone.filter(a => !value.includes(a.id)); }
      if (action === 'place') return { allowed: window.geoOk || 'non' };
      return { saved: true, allowed: true, on: true, opened: true };
    },
  };
  localStorage.setItem('budget-perso-iphone', JSON.stringify({ live: true, widgets: true }));
})()"""
SEED = """() => {
  const now = new Date(), D = n => __T('ymd')(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n)), L = [];
  let i = 0;
  const add = (n, h, lbl, amt, cat) => L.push({ id: 'q' + i++, src: 'import', lbl, amt, bd: D(n), pdate: D(n), time: h, d: D(n) + 'T' + h, acct: 'A', cat, conf: 1, csrc: 'toi', userCat: true });
  for (const n of [7, 14, 21, 28, 35]) { add(n, '21:30', 'Le Comptoir', -700, 'bar'); add(n, '22:30', 'Le Comptoir', -700, 'bar'); add(n, '23:40', 'Kebab du Port', -850, 'fastfood'); add(n, '12:30', 'Bibliobus', -500, 'courses'); }
  add(1, '12:30', 'Epicerie des Halles', -1000, 'courses');
  window.__L = L;
  return __T(`(()=>{demo=false;onbShown=true;TX=__L;S={...JSON.parse(JSON.stringify(DEF)),wiped:true,budget:50000,imports:[{id:'i',at:Date.now(),status:'ok'}]};reindex();_ba=null;location.hash='#mois';render()})()`);
}"""
LAST = "a => sent.filter(x => x[0] === a).at(-1)?.[1]"


def say(book, name, counters, cents=None):
    """Ce que Swift dira : la première ligne vraie."""
    known = dict(book['counters'], **counters)
    if cents is not None and 'libre' in known:
        known['apres'] = known['libre'] - cents
    for x in book['lines'][name]:
        if 'when' not in x:
            return x['text']
        v = known.get(x['when'])
        if v is not None and x.get('min', -1e12) <= v <= x.get('max', 1e12):
            return x['text']


with sync_playwright() as p:
    g = getattr(p, ENG).launch().new_context(viewport={'width': 390, 'height': 844}).new_page()
    g.add_init_script(FAKE)
    errs = []
    g.on('pageerror', lambda e: errs.append(str(e)))
    g.goto(TMP_URL + '/direct.html')
    g.wait_for_function("!!window.__T && !document.getElementById('boot')")
    T = lambda js: g.evaluate('js => __T(js)', js)
    g.evaluate(SEED)
    g.wait_for_timeout(1100)
    now = g.evaluate('Date.now()')
    pay = lambda i, amount, who, ago=60: {'id': i, 'kind': 'pay', 'at': g.evaluate('Date.now()') - ago * 1000, 'amount': amount, 'merchant': who, 'card': 'Carte', 'text': ''}
    note = lambda i, text: {'id': i, 'kind': 'note', 'at': now - 30000, 'amount': '', 'merchant': '', 'card': '', 'text': text}

    def arrive(*L):
        g.evaluate('L => { phone.push(...L); return nativeArrival("") }', list(L))
        g.wait_for_timeout(200)

    # Ce qui part vers l'iPhone
    book = g.evaluate(LAST, 'live')
    ok('le livre part avec les compteurs', book and {'reste', 'libre'} <= set(book['counters']) and book['until'] > now, book)
    left = T('stats(0).rav')
    ok('le compteur est bien ce qui reste', abs(book['counters']['reste'] - left) <= 1, (book['counters'], left))
    w = g.evaluate(LAST, 'widgets')
    ok('le widget suit le même compteur', w['counters'] == {'reste': book['counters']['reste']} and '{reste}' in str(w['widgets'][0]), w.get('counters'))

    # Siri répond comme l'app
    def same(what):
        b = g.evaluate(LAST, 'live')
        seen = set()
        for v in range(500, 90000, 1500):
            r = T(f'(()=>{{const c=canBuy({v});return [c.k,c.when?dSay(c.when):""]}})()')
            t = say(b, 'achat', {}, v)
            seen.add(r[0] + ('+' if r[1] else ''))
            if not t.startswith({'oui': 'Oui', 'serre': 'Serré', 'non': 'Non'}[r[0]]) or r[1] not in t or (r[0] == 'non' and not r[1] and 'avant' in t):
                return ok(f'« je peux ? », {what}', False, (v, r, t))
        ok(f'« je peux ? », {what} : même réponse que l\'app de 5 à 900 €', len(seen) > 1, seen)

    same('sans solde')
    T("""(()=>{S.bal={amt:21000,at:mToday(),ts:Date.now(),src:'toi'};const D=n=>ymd(addD(new Date(),n));
      for(const n of [12,42,72,102])TX.push(E.derive({id:'s'+n,src:'import',lbl:'VIR SALAIRE BOULANGERIE',amt:52000,bd:D(-n),pdate:D(-n),acct:'A',cat:'rev_job',conf:1,csrc:'toi',userCat:true}));
      reindex();_ba=null;render()})()""")
    g.wait_for_timeout(1100)
    same('avec solde et salaire')
    ok('avec une vanne, pas de budget', say(book, 'paye.suite', {}) == '' and say(book, 'paye.nu.suite', {}) == '')
    T("(()=>{S.vannes='non'})()")
    ok('sans vanne, budget dépassé app fermée', 'dépassé' in say(T('liveBook()'), 'paye.suite', {'reste': -300}))
    T("(()=>{delete S.vannes})()")
    ok('chiffres trop vieux : aucun montant', '{' not in say(dict(book, counters={}), 'reste', {}))

    # Les arrivées
    n0 = T('TX.length')
    arrive(pay('A', '12,50 €', 'Le Comptoir'), pay('B', '€8.20', 'Primeur Neuf'), note('C', 'kebab 8,50 hier'), note('D', '+700|Verre|bar'))
    ok('quatre arrivées, quatre opérations', T('TX.length') == n0 + 4, T('TX.length') - n0)
    ok('l\'iPhone peut les oublier', g.evaluate('phone.length') == 0)
    ok('un commerçant connu garde sa catégorie', T("BYID.get('dA').cat") == 'bar' and T("BYID.get('dA').amt") == -1250, T("JSON.stringify(BYID.get('dA'))"))
    ok('« hier » se lit depuis le jour de la note', T("BYID.get('dC').d.slice(0,10)") == T('ymd(addD(new Date(),-1))'), T("BYID.get('dC').d"))
    ok('un appui sur un bouton garde nom et catégorie', T("BYID.get('dD').cat+BYID.get('dD').lbl+BYID.get('dD').amt") == 'barVerre-700')

    g.evaluate('window.cut = true')
    arrive(pay('E', '3,00 €', 'Le Comptoir'))
    g.evaluate('window.cut = false')
    n1 = T('TX.length')
    arrive()
    ok('accusé perdu : jamais compté deux fois', T('TX.length') == n1 and g.evaluate('phone.length') == 0, T('TX.length') - n1)
    arrive(pay('E2', '3,00 €', 'Le Comptoir', 58))
    ok('automatisation lancée deux fois : un seul paiement', T('TX.length') == n1 and g.evaluate('phone.length') == 0, T('TX.length') - n1)
    T("trashTx(['dE'])")
    arrive(pay('E', '3,00 €', 'Le Comptoir'))
    ok('supprimé puis renvoyé : il ne revient pas', not T("BYID.has('dE')"))

    T("(()=>{const l=document.createElement('div');l.id='lock';document.body.append(l)})()")
    arrive(pay('F', '4,00 €', 'Le Comptoir'))
    ok('verrouillée, l\'app laisse tout sur l\'iPhone', g.evaluate('phone.length') == 1 and not T("BYID.has('dF')"))
    T("document.getElementById('lock').remove()")
    arrive()
    ok('puis le range une fois ouverte', T("BYID.has('dF')"))

    # Montant absent ou étranger
    arrive(pay('G', '', 'Station Azur'), pay('H', '$8.20', 'Blue Kiosk'))
    ok('sans montant sûr : rien n\'est inventé', T('S.liveTodo.length') == 2 and not T("BYID.has('dG')"))
    T("location.hash='#mois'"); g.wait_for_timeout(300)
    ok('le mois le dit', '2 montants manquent' in g.inner_text('#mV'), g.inner_text('#mV'))
    g.click('#mV button')
    g.wait_for_selector('.lvq')
    g.fill('.lvq input', '31,40')
    g.click('.lvq .nb')
    g.wait_for_timeout(200)
    ok('complété à la main', T("BYID.get('dG').amt") == -3140 and T('S.liveTodo.length') == 1)

    # Absent du relevé
    T("(()=>{const t=BYID.get('dB');t.ud=ymd(addD(new Date(),-9))+'T12:00';E.derive(t)})()")
    ok('neuf jours sans la banque : absent du relevé', T("liveState(BYID.get('dB'))") == 'absent', T("liveState(BYID.get('dB'))"))
    ok('tout frais : en attente', T("liveState(BYID.get('dA'))") == 'attente')
    T('closeSheet(true);liveSheet()')
    g.click('[data-lvk="dB"]')
    ok('gardé : la question ne revient pas', T("liveState(BYID.get('dB'))") == 'relevé')
    T('closeSheet(true)')

    # Sauvegarde
    back = T("JSON.stringify(E.checkBackup({app:'budget-perso',S:JSON.parse(JSON.stringify(S)),TX:JSON.parse(JSON.stringify(TX))},DEF).S.liveSeen)")
    ok('la sauvegarde garde ce qui a déjà été reçu', '"A"' in (back or ''), back)

    # Sortie
    T("location.hash='#sortie'")
    g.wait_for_selector('#ntG')
    ok('la somme proposée vient des sorties passées', T('nightUsual()') == 2250 and T('nightAmt') in (2000, 2500), (T('nightUsual()'), T('nightAmt')))
    g.evaluate("() => { const r = document.getElementById('ntG'); r.value = 30; r.dispatchEvent(new Event('input')) }")
    ok('le curseur change la phrase', 'suffi' in g.inner_text('#ntC') and '30' in g.inner_text('#ntB'), g.inner_text('#v-sortie'))
    g.click('[data-ntgo]')
    adds = g.inner_text('.nta')
    ok('les boutons sont mes habitudes', 'Le Comptoir' in adds and 'Kebab du Port' in adds, adds)
    g.click('[data-nta="0"]')
    g.wait_for_timeout(900)
    ok('un appui, une dépense', '23' in g.inner_text('#ntB') and g.evaluate("document.querySelectorAll('.ntr').length") == 1, g.inner_text('#v-sortie'))
    plan = g.evaluate(LAST, 'night')
    ok('l\'écran verrouillé reçoit la soirée', plan and plan['counters'] == {'soir': 2300} and set(plan['views']) == {'lock', 'left', 'right', 'bottom', 'start', 'end', 'dot'}, plan)
    ok('en moins de 4 Ko', len(g.evaluate('p => JSON.stringify(p.views)', plan).encode()) < 3700)
    arrive(pay('I', '25,00 €', 'Le Comptoir', 0))
    ok('un paiement reçu compte dans la soirée', 'de trop' in g.inner_text('#v-sortie') and g.evaluate("document.documentElement.dataset.tone") == 'red', g.inner_text('#v-sortie'))
    g.click('[data-nts]')
    g.wait_for_timeout(900)
    ok('bilan, et l\'écran verrouillé s\'efface', 'Nouvelle sortie' in g.inner_text('#v-sortie') and g.evaluate(LAST, 'night') is None)
    T("location.hash='#mois'"); g.wait_for_timeout(300)
    ok('la couleur de la soirée ne reste pas', not g.evaluate("document.documentElement.dataset.tone || document.getElementById('nlv')"))

    ok('« sortie 40 » se comprend, « sortie ciné 12 » reste une dépense', T("readBar('sortie 40').k+readBar('sortie ciné 12').k") == 'nightadd', T("readBar('sortie ciné 12').k"))

    # Le lieu
    def spot(lat, shops=(), city='Lille', country='France', r=10):
        return {'lat': lat, 'lon': 3.06, 'r': r, 'city': city, 'country': country, 'street': '4 rue <b>Neuve', 'shops': [{'name': n, 'kind': 'MKPOICategory' + k, 'meters': m} for n, k, m in shops]}

    def paid(i, who, s, ago=60, amount='6,10 €'):
        return dict(pay(i, amount, who, ago), spot=s)

    op = lambda i: T(f"(t=>t&&({{cat:t.cat,csrc:t.csrc,name:disp(t),geo:t.geo,check:toCheck(t)}}))(BYID.get('d{i}'))")
    around = [('Chez Zoé', 'Restaurant', 5), ('Zorbak', 'Bakery', 20)]
    arrive(paid('P1', 'ZORBAK SARL', spot(50.63, around)))
    ok('le bon commerce, pas le plus proche, donne la catégorie', op('P1')['cat'] == 'boulangerie' and op('P1')['csrc'] == 'lieu' and not op('P1')['check'], op('P1'))
    arrive(pay('P2', '7,30 €', 'Zigzag Kub'))
    before = op('P2')
    arrive({'id': 'P2s', 'kind': 'spot', 'at': now, 'amount': '', 'merchant': '', 'card': '', 'text': 'P2', 'spot': spot(50.64, [('Zigzag Kub', 'Pharmacy', 8)])})
    ok('la position arrivée après rejoint son paiement', before['cat'] != 'sante' and op('P2')['cat'] == 'sante' and g.evaluate('phone.length') == 0 and not T("BYID.has('dP2s')"), (before, op('P2')))
    arrive({'id': 'P9s', 'kind': 'spot', 'at': now, 'amount': '', 'merchant': '', 'card': '', 'text': 'inconnu', 'spot': spot(50.64)})
    ok('un lieu sans paiement ne crée rien', g.evaluate('phone.length') == 0 and not T("(S.liveTodo||[]).some(a=>a.kind==='spot')"))
    arrive(paid('P3', 'ZORBAK SARL', spot(50.63, around), 4000))
    arrive(paid('P4', '', spot(50.6301, around)))
    ok('sans nom, un endroit habituel est reconnu', 'zorbak' in op('P4')['name'].lower() and op('P4')['cat'] == 'boulangerie', op('P4'))
    arrive(paid('P5', '', spot(50.70, around), amount='9,90 €'))
    ok('sans nom ni habitude, rien n\'est inventé', T("unnamed(BYID.get('dP5'))") and len(op('P5')['geo']['near']) == 2, op('P5'))
    T("openDetail('dP5')"); g.wait_for_timeout(300)
    ok('l\'adresse s\'affiche, échappée', '4 rue <b>Neuve, Lille' in g.inner_text('[data-where]'), g.inner_text('[data-where]'))
    ok('cible assez grande', g.evaluate("document.querySelector('[data-where]').getBoundingClientRect().height") >= 44)
    g.screenshot(path='.tmp/lieu.png')
    g.click('[data-where]')
    ok('Plans s\'ouvre au bon endroit', g.evaluate(LAST, 'go').startswith('https://maps.apple.com/?ll=50.7,3.06&'), g.evaluate(LAST, 'go'))
    g.click('[data-near="1"]'); g.wait_for_timeout(200)
    ok('un appui donne nom et catégorie', op('P5')['name'] == 'Zorbak' and op('P5')['cat'] == 'boulangerie' and not g.query_selector('[data-near]'), op('P5'))
    T('closeDetail(true)')
    street = [('Au Marché', 'FoodMarket', 9), ('Bar des Sports', 'Nightlife', 12), ('Opéra Corner', 'Nightlife', 30)]
    arrive(paid('N1', 'OPERACORNER 59', spot(50.75, street)))
    ok('un nom collé retrouve son commerce', op('N1')['name'] == 'Opéra Corner' and op('N1')['geo']['guess'] == 1, op('N1'))
    arrive(paid('N2', 'AM CARD', spot(50.76, street)))
    ok('un nom obscur : on propose, sans affirmer', 'guess' not in op('N2')['geo'] and len(op('N2')['geo']['near']) == 3 and op('N2')['check'], op('N2'))
    c = T("ctxOf(BYID.get('dN2'))")
    ok('Claude reçoit les commerces autour, pas la position', 'Bar des Sports (Nightlife) à 12 m' in c and '50.' not in c and 'Neuve' not in c, c)
    ok('une réponse ne vaut que pour cet endroit', T("aiKey(BYID.get('dN2'))!==aiKey({...BYID.get('dN2'),geo:{...BYID.get('dN2').geo,lat:51}})"))
    arrive(paid('N3', 'AM CARD', dict(spot(50.77, street), pick=1), amount='4,20 €'))
    ok('le choix de Claude donne le nom', op('N3')['name'] == 'Bar des Sports' and op('N3')['cat'] == 'bar', op('N3'))
    T("openDetail('dN3')"); g.wait_for_timeout(300)
    ok('et se corrige', 'plutôt ici' in g.inner_text('body').lower() and g.locator('[data-near]').count() == 2, (g.locator('[data-near]').count(), op('N3')))
    g.screenshot(path='.tmp/lieu-devine.png')
    g.click('[data-near="0"]'); g.wait_for_timeout(200)
    ok('la correction remplace', op('N3')['name'] == 'Au Marché' and op('N3')['cat'] == 'courses' and 'guess' not in op('N3')['geo'], op('N3'))
    T('closeDetail(true)')
    arrive(paid('N4', 'AM CARD', dict(spot(50.7701, street), pick=1), 300))
    ok('la fois d\'après, la correction est retenue', op('N4')['name'] == 'Au Marché' and op('N4')['cat'] == 'courses', op('N4'))
    arrive(paid('N5', 'CARD LILLE', dict(spot(50.78, street), pick=9)))
    ok('un choix hors liste est ignoré', 'guess' not in op('N5')['geo'], op('N5'))

    # Une relance vide de Raccourcis
    T("S.liveTodo=[]")
    arrive(pay('V1', '', '', 200), pay('V2', '2,90 €', 'Carrefour City', 205))
    ok('la relance vide disparaît', T('S.liveTodo.length') == 0 and T("BYID.has('dV2')"))
    arrive(pay('V3', '', '', 203))
    ok('même arrivée après', T('S.liveTodo.length') == 0)
    T(f"S.liveTodo=[{{id:'V4',kind:'pay',at:BYID.get('dV2').live.at+900,amount:'',merchant:'',card:''}}]"); arrive()
    ok('celle déjà affichée s\'efface seule', T('S.liveTodo.length') == 0)
    arrive(pay('V5', '', '', 9000), pay('V6', '', 'Zigzag Kub', 205))
    ok('un vrai paiement sans montant reste demandé', T('S.liveTodo.map(a=>a.id).join()') == 'V5,V6', T('S.liveTodo'))
    T('S.liveTodo=[]')
    arrive(paid('P6', 'Le Comptoir', spot(50.63, [('Le Comptoir', 'Bakery', 3)])))
    ok('ce que la personne a déjà classé passe avant', op('P6')['cat'] == 'bar', op('P6'))
    ok('une ville étrangère compte pour les voyages', T("E.placeOf(placeLbl({lbl:'ZARZA CB*1234',geo:{city:'Barcelone',country:'Espagne'}}))?.cc") == 'ES')
    ok('une ville inconnue laisse le libellé', T("placeLbl({lbl:'ZARZA',geo:{city:'Xyzville',country:'France'}})") == 'ZARZA')
    ok('la position ne va jamais à Claude', not T("['dP1','dP5'].some(i=>/50\\.|Neuve/.test(aiLabel(BYID.get(i))+ctxOf(BYID.get(i))))"))
    back = T("(()=>{const c=structuredClone(TX.filter(t=>t.geo));c[1].geo={lat:'x'};const r=E.checkBackup({app:'budget-perso',S:{},TX:c},DEF);return [c.length,r.TX.filter(t=>t.geo).length]})()")
    ok('une sauvegarde garde les lieux, sauf les abîmés', back[0] == back[1] + 1, back)

    # Les vannes d'un paiement
    T("(()=>{S.vannes='trash';liveSend()})()"); g.wait_for_timeout(200)
    r = g.evaluate(LAST, 'live')['roast']
    ok('un commerce connu part avec son thème et ses passages', r['shops']['le comptoir']['c'] == 'bar' and r['shops']['le comptoir']['n'] >= 2, r['shops'])
    ok('un nom corrigé deux fois part avec le commerce', r['shops']['am card'].get('m') == 'Au Marché' and 'm' not in r['shops']['le comptoir'], r['shops'])
    ok('la pharmacie se tait', r['shops']['zigzag kub'].get('c') == '' and r['kinds']['MKPOICategoryPharmacy'] == '', r['shops'])
    ok('trash : aucun gros mot de Sans pitié', not any('putain' in l['text'] or 'abruti' in l['text'] for l in r['lines']))
    hard = T("payLines('hard')")
    ok('sans pitié : ça insulte, sans phrase gentille', sum('w' in l for l in hard) > 80 and not any(l['text'].startswith('Ta cuisine appelle ça') for l in hard), len(hard))
    ok('phrases courtes, seulement les repères connus', all(len(l['text']) <= 125 and not (set(__import__('re').findall(r'{(.*?)}', l['text'])) - {'montant', 'heure', 'n'}) and '—' not in l['text'] for l in hard + r['lines']), [l['text'] for l in hard if len(l['text']) > 125])
    ok('jamais deux fois la même', len({l['text'] for l in hard}) == len(hard))
    ok('« {n} fois » attend le bon passage, « {heure} » une heure ou non', all('n' in l for l in hard if '{n}' in l['text']))
    ok('chaque thème a une phrase à toute heure, toute somme', all(any(l['c'] == c and not {'from', 'min', 'max', 'n'} & set(l) for l in L) for L in (hard, T("payLines('soft')") or hard) for c in ('bar', 'resto', 'courses', 'rien') if any(l['c'] == c for l in L)))
    ok('un iPhone pas à jour ne reçoit ni {lieu} ni {rue}', not any('{rue}' in l['text'] or '{lieu}' in l['text'] or 's' in l for l in hard))
    T("(()=>{window._can=nativeApp.can;nativeApp.can=n=>n==='roast2'||_can(n);payK=''})()")
    own = T("payLines('hard')")
    ok('le lieu, la rue et la soirée dans les vannes', all(any('{' + w + '}' in l['text'] for l in own) for w in ('lieu', 'rue', 'total', 'soir', 'soirv')) and not (set(__import__('re').findall(r'{(.*?)}', ' '.join(l['text'] for l in own))) - {'montant', 'heure', 'n', 'lieu', 'rue', 'total', 'soir', 'soirv'}), len(own))
    ok('« {soir} » attend le 2e paiement de la soirée', all(l.get('s', 0) >= 2 for l in own if '{soir' in l['text']) and all(l.get('n', 0) >= 2 for l in own if '{total}' in l['text']))
    ok('courtes, sans tiret long', all(len(l['text']) <= 110 and '—' not in l['text'] for l in own if '{lieu}' in l['text'] or '{rue}' in l['text']))
    ok('les derniers paiements partent pour compter la soirée', all(len(x) == 2 and x[1] > 0 for x in r['recent']) and all(isinstance(x['v'], int) for x in r['shops'].values()), r['recent'])
    T("nativeApp.can=_can;payK=''")
    night = T("['2026-03-06T22:00:00','2026-03-06T15:00:00'].map(d=>placeGuess({d,geo:{k:'Cafe'}}).cat)")
    ok('un café de Plans est un bar le soir', night == ['bar', 'cafe'], night)
    sent = T("""(()=>{const d=dkey(new Date())+'T12:00:00',mk=(i,lbl,x)=>({...BYID.get('dP1'),id:'zz'+i,lbl,mer:'',live:undefined,geo:undefined,sug:'',d,amt:-500,cat:'bar',csrc:'dictionnaire',conf:.9,userCat:false,...x}),
      L=[mk(1,'ZORBAK'),mk(2,'ZORBAK'),mk(3,'ZORBAK'),mk(4,'KIRMOUL'),mk(5,'PLOUMIX',{userCat:true}),mk(6,'VIR JEAN DUPONT',{userCat:true,cat:'vir_pote'})];
      TX.push(...L);const s=payBook().shops;TX.splice(-L.length);return [s.zorbak?.c,s.kirmoul||null,s.ploumix?.c,Object.keys(s).some(k=>/dupont/.test(k))]})()""")
    ok('un commerce bien connu du relevé part, pas un inconnu ni une personne', sent == ['bar', None, 'bar', False], sent)
    ctx = T("ctxOf({...BYID.get('dP1'),geo:{lat:50.63,lon:3.06,k:'Cafe',city:'Lille',place:'12 Rue Neuve'}})")
    ok('Claude revérifie avec la ville et le type, jamais la rue', 'payé à Lille' in ctx and 'aussi des bars' in ctx and 'Neuve' not in ctx and '50.6' not in ctx, ctx)
    old = T("""(()=>{const mk=(id,d)=>({...BYID.get('dP1'),id,d,lbl:'ZARZUELA KO',mer:'',userCat:false,cat:'cafe',csrc:'lieu',conf:.86,geo:{lat:50.63,lon:3.06,r:9,k:'Cafe'}}),
      a=mk('dN1','2026-03-06T22:00:00'),b=mk('dN2','2026-03-06T15:00:00'),c={...mk('dN3','2026-03-06T22:00:00'),userCat:true};
      TX.push(a,b,c);const x=liveSweep(),y=liveSweep();TX.splice(-3);return [x,y,a.cat,b.cat,c.cat]})()""")
    ok('un bar déjà rangé en café change, sauf choix de la personne', old == [True, False, 'bar', 'cafe', 'cafe'], old)
    T("(()=>{S.vannes='non';liveSend()})()"); g.wait_for_timeout(200)
    ok('« Aucune » : pas de vanne', 'roast' not in g.evaluate(LAST, 'live'))
    T("(()=>{S.vannes='hard';liveSend()})()"); g.wait_for_timeout(200)

    T('liveSheet()'); g.wait_for_timeout(200)
    g.click('#lvV')
    ok('un essai sans payer', g.evaluate("sent.some(x=>x[0]==='roast')"))
    ok('éteint au départ', not g.is_checked('#lvP') and not g.is_visible('#lvPs'))
    g.evaluate("geoOk='ouverte'")
    g.evaluate("document.getElementById('lvP').click()"); g.wait_for_timeout(200)
    ok('la demande part, et « Toujours » est réclamé', g.evaluate(LAST, 'place') == {'on': True, 'ask': True} and g.is_visible('#lvPs'), g.evaluate(LAST, 'place'))
    g.screenshot(path='.tmp/lieu2.png')
    g.evaluate("geoOk='toujours'")
    T('closeSheet(true);liveSheet()'); g.wait_for_timeout(200)
    ok('accordé : plus rien à faire', g.is_checked('#lvP') and not g.is_visible('#lvPs'))
    g.evaluate("document.getElementById('lvP').click()"); g.wait_for_timeout(200)
    ok('éteint, l\'iPhone l\'apprend', g.evaluate(LAST, 'place') == {'on': False, 'ask': False}, g.evaluate(LAST, 'place'))
    g.click('#lvPx'); g.wait_for_timeout(200)
    ok('les lieux gardés s\'effacent', not T('placeAny()') and not g.query_selector('#lvPx'))
    T('closeSheet(true)')

    # Éteint
    T('liveSheet()')
    g.evaluate("document.getElementById('lvT').click()")
    g.wait_for_timeout(400)
    ok('éteint : l\'iPhone oublie tout', g.evaluate(LAST, 'live') is None and not T('phoneSet.live'), g.evaluate(LAST, 'live'))
    ok('aucune erreur', not errs, errs)

print('\n' + ('TOUT OK' if not fails else f'{len(fails)} ÉCHEC(S) : {fails}'))
sys.exit(1 if fails else 0)
