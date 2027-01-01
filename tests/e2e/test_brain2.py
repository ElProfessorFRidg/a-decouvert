# Défauts trouvés à la relecture de la V2 : un état, l'effet attendu. Données synthétiques.
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, billet, plein_mois

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:900], flush=True)
    if not c:
        fails.append(n)


open('.tmp/brain2.html', 'w').write(billet().replace('selWatch();\nboot();', 'selWatch();window.__T=x=>eval(x);\nboot();', 1))
# Un relevé qui s'arrête `end` jours en arrière : courses tous les 3 jours, paie et loyer le même jour du mois.
SEED = """([end, s, more]) => {
  const now = new Date(), D = n => { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - n); return __T('ymd')(d) }, L = [];
  let i = 0;
  const add = (n, lbl, amt, cat, x = {}) => { const k = D(n); L.push({ id: 'r' + i++, src: 'import', lbl, amt, bd: k, d: k + 'T12:30', acct: 'A', cat, conf: 1, csrc: 'toi', userCat: true, ...x }) };
  for (let n = 120; n >= end; n--) {
    if (n % 3 === 0) add(n, 'CB LIDL', -3000, 'courses');
    if (n % 7 === 0) add(n, 'CB MCDO', -900, 'fastfood');
  }
  // Tous les 30 ou 31 jours, dernier passage attendu cinq jours avant aujourd'hui
  for (let m = 5; m >= 0; m--) {
    const d = new Date(now.getFullYear(), now.getMonth() - m, now.getDate() - 5), n = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - d) / 864e5);
    if (n >= end) { add(n, 'VIR SALAIRE ACME', 150000, 'rev_job'); add(n, 'PRLV SEPA NETFLIX', -1349, 'abo_video') }
  }
  (more || []).forEach(x => add(...x));
  window.__L = L; window.__s = s;
  return __T(`(()=>{closeSheet(true);demo=false;onbShown=true;TX=__L;S={...JSON.parse(JSON.stringify(DEF)),wiped:true,taux:1100,..._s0(__s)};reindex();_ba=null;location.hash='#mois';render();return save(true)})()`.replace('_s0(__s)', '__s'));
}"""

with sync_playwright() as p:
    g = plein_mois(getattr(p, ENG).launch().new_context(viewport={'width': 390, 'height': 844}).new_page())
    errs = []
    g.on('pageerror', lambda e: errs.append(str(e)))
    g.goto(TMP_URL + '/brain2.html')
    g.wait_for_function("!!window.__T && !document.getElementById('boot')")
    T = lambda js: g.evaluate('js => __T(js)', js)
    seed = lambda end=1, s={}, more=None: g.evaluate(SEED, [end, s, more])

    def go(h):
        g.evaluate("h => { location.hash = '#' + h }", h)
        g.wait_for_timeout(250)

    today = T('mToday()')
    toi = lambda v: {'amt': v, 'at': today, 'ts': 1, 'src': 'toi'}

    # L'exemple ne laisse rien derrière lui
    T("S.bud.bouffe=21000;S.sim={red:{bouffe:50}};defiStart({c:'livraison',n:7});S.goals.push({n:'Permis',t:100000,s:0,s0:0,d:'2030-01-01',h:[]});0")
    T("quickAdd({amount:-5,label:'Test',date:mToday(),cat:'courses'});0")
    r = T('[demo, TX.length, S.bud, S.sim ?? null, S.defis ?? null, S.goals.length]')
    ok('exemple : parts, essai et défi partent avec lui, l’objectif écrit reste', r == [False, 1, {}, None, None, 1], r)

    # Paie et prélèvement déjà passés, relevé en retard
    seed(20, {'bal': toi(200000)})
    r = T('(f=>[f.now,f.V[0],f.V[1],f.day])(forecast(30))')
    ok('solde lu aujourd’hui : la paie passée n’est pas recomptée', r[1] == 200000 and r[2] <= 200000, r)
    ok('solde lu aujourd’hui : fin de période aussi', T('balProj(stats(0))') <= 200000, T('balProj(stats(0))'))

    # Rythme : une saisie à la main après le relevé ne le dilue pas
    a = T('dailyPace().v')
    T("quickAdd({amount:-5,label:'Pain',date:mToday(),cat:'courses'});0")
    b = T('dailyPace().v')
    ok('rythme : inchangé par une saisie du jour', abs(a - b) < 1, [a, b])

    # « Garder » sans rythme connu
    seed(90, {'bud': {'bouffe': 30000}, 'sim': {'red': {'bouffe': 50}}})
    go('plan')
    ok('plan : pas de « Garder » sans rythme', T('dailyPace()') is None and not g.query_selector('[data-keep]') and g.query_selector('[data-simx]') is not None)
    T('planApply()')
    ok('plan : la part reste', T('S.bud.bouffe') == 30000, T('S.bud'))

    # « Garder » après « Et si j'arrêtais ? »
    seed(1, {'sim': {'stop': {'Mcdo': 3900}, 'more': 5000}})
    n = T("disp(TX.find(t=>t.lbl.includes('MCDO')))")
    T(f"S.sim={{stop:{{[{n!r}]:3900}},more:5000}};0")
    was = T('dailyPace().m.bouffe*30.44')
    go('plan')
    T('planApply()')
    r = T('[envOf("bouffe"), S.sim]')
    ok('plan : un commerçant arrêté baisse la part', abs(r[0] - (was - 3900)) <= 251, [r, was])
    ok('plan : les heures en plus restent dans l’essai', r[1] == {'more': 5000}, r)
    r = T(f"[simRun({{...simNow(),red:{{bouffe:100}}}}).gain, simRun({{...simNow(),red:{{bouffe:100}},stop:{{[{n!r}]:3900}}}}).gain]")
    ok('plan : baisse totale et commerçant arrêté ne s’additionnent pas', r[0] == r[1], r)

    # Achat prévu
    seed(1, {'bal': toi(30000), 'plans': [{'id': 'p1', 'name': 'Casque', 'amt': 20000, 'when': today[:8] + '01'}]})
    r = T("[canBuy(20000,'casque').low, canBuy(20000,'autre').low]")
    ok('je peux : l’achat prévu ne compte qu’une fois', r[0] - r[1] == 20000, r)
    go('jepeux/20000|Casque')
    g.click('[data-ctake]')
    ok('je peux : le prendre le sort des achats prévus', T('!!S.plans[0].done'), T('S.plans'))
    g.click('#toast button')
    ok('je peux : annuler le remet', not T('!!S.plans[0].done') and T("!TX.some(t=>t.lbl==='Casque')"), T('S.plans'))

    # « Attendre le… » garde le bon jour
    seed(1, {'bal': toi(30000)})
    v = T('(()=>{for(let v=5000;v<400000;v+=2500){const c=canBuy(v);if(c.when)return [v,c.when]}return null})()')
    ok('je peux : un prix dit « oui à partir du »', v, v)
    if v:
        go(f'jepeux/{v[0]}|Vélo')
        g.click('[data-cwait]')
        ok('attendre : le jour exact est gardé', T('S.plans[0].when') == v[1] and T('S.plans[0].day'), T('S.plans'))
        ok('attendre : la prévision ne passe plus dessous', T('forecast(62).under') == -1, T('forecast(62).V'))

    # Trente jours glissants
    seed(1, {'pmode': 'glissant', 'budget': 100000})
    r = T('(c=>[c.end,c.before])(canBuy(1000))')
    ok('30 jours glissants : par jour sur 30 jours', r[0] == 30, r)

    # Sans rentrée connue
    seed(1, {'bal': toi(40000), 'budget': 60000})
    T("TX=TX.filter(t=>t.amt<0);reindex();_ba=null;render()")
    r = T('(c=>[c.k,c.base,c.short])(canBuy(500))')
    g.evaluate("() => __T(\"writeSheet('je peux 3000')\")")
    ok('sans paie : 5 € passent', r[0] != 'non' or r[1], r)
    ok('sans paie : ce qui manque n’est jamais 0', 'manque 0' not in g.inner_text('#wrA'), g.inner_text('#wrA'))
    T('closeSheet(true)')

    # Budget du mois face au budget auto
    seed(1, {'autoBud': {'on': True, 't': 'pct', 'v': 20, 'style': 'habits'}})
    env = T('budAuto().env')
    T("writeSheet('budget 600')")
    ok('budget 600 : la barre prévient', 'coupe le budget auto' in g.inner_text('#wrA'), g.inner_text('#wrA'))
    g.click('#wrA [data-wgo]')
    ok('budget 600 : appliqué, parts gardées', T('stats(0).dispo') == 60000 and T('S.bud') == env, [T('stats(0).dispo'), T('S.bud'), env])
    g.click('#toast button')
    ok('budget 600 : annulé', T('S.autoBud.on') is True and T('stats(0).dispo') != 60000)
    go('part/bouffe')
    for _ in range(80):
        if not T('envOf("bouffe")'):
            break
        T("$('v-part')._env(-1000)")
    ok('part auto : 0 € reste 0 €', T('envOf("bouffe")') == 0, T('S.budLock'))

    # Part, Plan et Budgets d'accord
    seed(1, {'bud': {'abo': 5000}, 'bal': toi(40000)})
    T("S.subs={};0")
    due = T("stats(0).upL.reduce((x,o)=>x+(grp(o.s.cat)==='abo'?o.s.amt:0),0)")
    go('part/abo')
    left = T("budPlan()[isFixed('abo')?'fix':'env'].find(r=>r.g==='abo').left")
    ok('part : même reste que Plan', T(f'f0({left})') in g.inner_text('.envr'), [left, due, g.inner_text('.envr')])

    # Défi sans relevé
    r = T("(()=>{const D=n=>ymd(addD(new Date(),-n));TX=[{id:'x',src:'import',lbl:'CB LIDL',amt:-500,bd:D(20),d:D(20)+'T10:00',cat:'courses',userCat:true},{id:'y',src:'manuel',lbl:'Pain',amt:-100,ud:D(0)+'T10:00',cat:'courses',userCat:true}];reindex();return defiState({c:'livraison',n:7,a:D(12)}).k})()")
    ok('défi : pas gagné sans relevé', r == 'attente', r)

    # Objectif créé à zéro : tous ses versements comptent
    r = T("(()=>{const h=[1,2].map(()=>({d:mToday(),v:30000}));return [goalRate({s0:0,h}),goalRate({h})]})()")
    ok('objectif : versements comptés', r == [20000, 10000], r)

    # Barre
    r = T("[readBar('je peux 2 places à 45 €').v, readBar('je peux 45').v]")
    ok('barre : le prix est le nombre en euros', r == [4500, 4500], r)
    seed(1, {}, [[4, 'CB LE GAMBRINUS', -1500, 'bar']])
    T("writeSheet('combien en alcool')")
    g.click('#wrA [data-wgo]')
    g.wait_for_timeout(200)
    ok('barre : la liste garde les catégories demandées', T('FL.length') == 1, T('[F.cat, FL.length]'))
    T("writeSheet('zorglub')")
    r = T("[TX.filter(t=>/acme/i.test(t.lbl)).length]")
    T("closeSheet(true);showList({period:'90',type:'out',sort:'ad'});showList({q:'acme',period:'all'})")
    ok('relevé : le tri revient au jour', T('F.sort') == 'dd' and T('FL.length') == r[0], [T('F.sort'), T('FL.length'), r])

    # Sauvegarde piégée
    r = T("""(()=>{const o=E.checkBackup({app:'budget-perso',TX:[],S:{v:2,defis:[{id:'a',n:'"><img src=x onerror=window.__pwn=1>',a:'2026-01-01'},{id:'b',n:7,a:'2026-01-01',c:'bar'}],sim:[1],quiz:{a:1}}},DEF);return [o.S.defis.length,o.S.sim??null,o.S.quiz??null]})()""")
    ok('sauvegarde : défis, essai et scores contrôlés', r == [1, None, None], r)
    ok('sauvegarde : défis sans forme de liste jetés', T("E.checkBackup({app:'budget-perso',TX:[],S:{v:2,defis:{a:1}}},DEF).S.defis ?? null") is None)
    T("S.defis=[{id:'a',n:'\"><img src=x onerror=window.__pwn=1>',a:mToday(),c:'bar'}];0")
    go('toi')
    go('mois')
    g.wait_for_timeout(300)
    ok('défi piégé : rien ne s’exécute', not g.evaluate('() => window.__pwn'))
    ok('aucune erreur', not errs, errs)

    # Habillage choisi pendant l'exemple
    h = getattr(p, ENG).launch().new_page()
    h.goto(TMP_URL + '/brain2.html')
    h.wait_for_function("!!window.__T && !document.getElementById('boot')")
    h.evaluate("() => __T(\"S.ui='classique';save();uiApply();route();0\")")
    h.goto(TMP_URL + '/brain2.html?b')
    h.wait_for_function("!!window.__T && !document.getElementById('boot')")
    ok('exemple : l’habillage choisi reste', h.evaluate("() => __T('demo&&!bill()')"))

print('test_brain2 :', 'OK' if not fails else f'{len(fails)} échec(s)')
sys.exit(bool(fails))
