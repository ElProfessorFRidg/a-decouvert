# Espèces, remboursements, avances, budget : chaque cas a son résultat calculé à la main. Données inventées.
import json
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:600], flush=True)
    if not c:
        fails.append(n)


open('.tmp/argent.html', 'w').write(classique().replace('selWatch();\nboot();', 'selWatch();window.__T=x=>eval(x);\nboot();', 1))
RESET = """demo=false;onbShown=true;S={...JSON.parse(JSON.stringify(DEF)),wiped:true,onbSteps:ONB_STEPS.slice(),imports:[{id:'i',at:Date.now(),status:'ok'}]};"""

# jours avant aujourd'hui, libellé, montant, catégorie ('' : à trouver), espèces, dépense remboursée
CAS = [
    ('50 reçus en liquide, 15 de coiffeur', [(5, 'Mamie', 50, 'rev_cadeau', 1), (4, 'Coiffeur', -15, 'coiffeur', 1)], dict(poche=35, recu=50, depense=15)),
    ('50 donnés pour un coiffeur à 15 : le reste est à moi', [(4, 'Coiffeur', -15, 'coiffeur', 1), (4, 'Maman', 50, 'rev_autre', 1, 0)], dict(poche=35, recu=35, depense=0)),
    ('payé 40 par carte, 20 rendus en liquide', [(6, 'CARTE LE COMPTOIR', -40, 'resto', 0), (5, 'Léa', 20, 'rev_autre', 1, 0)], dict(poche=20, recu=0, depense=20, compte=-40)),
    ('retrait de 50, kebab à 8,50 en liquide', [(6, 'RETRAIT DAB LILLE', -50, 'retrait', 0), (5, 'Kebab', -8.5, 'fastfood', 1)], dict(poche=41.5, recu=0, depense=8.5, compte=-50)),
    ('cadeau de 100 en liquide, déposé à la banque', [(6, 'Mamie', 100, 'rev_cadeau', 1), (4, 'VERSEMENT ESPECES AGENCE', 100, 'retrait', 0)], dict(poche=0, recu=100, depense=0, compte=100)),
    ('médecin en liquide, la Sécu rend 20 par virement', [(9, 'Docteur Martin', -30, 'medecin', 1), (3, 'VIR C.P.A.M. LILLE 591', 20, '', 0)], dict(poche=-30, recu=0, depense=10, compte=20)),
    ('rendu plus que payé', [(6, 'FNAC', -30, 'tech', 0), (5, 'VIR PAPA', 50, 'rev_remb', 0, 0)], dict(recu=20, depense=0, compte=20)),
    ('remboursement sans dépense connue', [(5, 'VIR LEA', 20, 'rev_remb', 0)], dict(recu=20, depense=0, compte=20)),
]
# phrase, montants attendus (c : espèces)
PHRASES = [
    ('50€ reçu je dépense 15 coiffeur', '50 -15'),
    ('50€ reçus en liquide de mamie, 15 coiffeur', '50c -15c'),
    ("payé 40 resto, Paul m'a rendu 20 en liquide", '-40 20c'),
    ('hier resto 25 et ciné 12', '-25 -12'),
    ('2 kebabs et 1 coca 15', '-15'),
    ('Paul et Léa 20', '-20'),
    ('resto 50 pour 2', '-50'),
    ('retiré 40', '-40'),
    ('prêté 20 à Tom en liquide', '-20c'),
    ('12/12 cinéma 9,90, kebab 8', '-9.9 -8'),
    ('reçu 50 de maman, coiffeur 15, il me reste 35', '50 -15'),
    ('kebab 8,50', '-8.5'),
]

with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    pg = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, locale='fr-FR').new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(TMP_URL + '/argent.html')
    pg.wait_for_function("window.__T&&!document.getElementById('boot')")
    T = lambda x: pg.evaluate('x=>__T(x)', x)

    def life(ops, extra=''):
        L = [dict(n=o[0], l=o[1], a=round(o[2] * 100), c=o[3], e=o[4], cov=o[5] if len(o) > 5 else None) for o in ops]
        T(RESET + "S.bal={amt:0,at:'2000-01-01',src:'releve'};" + extra + """TX=%s.map((o,i)=>{const d=dkey(addD(new Date(),-o.n));return E.derive({id:'z'+i,src:o.e?'manuel':'import',lbl:o.l,amt:o.a,created:Date.now()-o.n*864e5,cat:o.c||'a_classer',userCat:!!o.c,csrc:o.c?'toi':'aucun',conf:o.c?1:0,...(o.e?{ud:d+'T12:00',acct:'cash'}:{bd:d,acct:'1'}),_c:o.cov})});
         reindex();TX.forEach(t=>t.userCat||classify(t));TX.forEach(t=>{const c=t._c;delete t._c;if(c!=null)linkRefund(t,['z'+c],false)});autoLink();reindex()""" % json.dumps(L))

    for nom, ops, veut in CAS:
        life(ops)
        r = T("({poche:wallet().bal/100,recu:income(TX)/100,depense:spendBy(TX).tot/100,compte:balNow().v/100,flux:TX.reduce((x,t)=>x+(isTr(t.cat)?0:t.amt),0)/100})")
        ok(nom, all(abs(r[k] - v) < 0.005 for k, v in veut.items()), [r, veut])
        ok('  rien de perdu', abs(r['recu'] - r['depense'] - r['flux']) < 0.005, r)

    life([])
    for s, veut in PHRASES:
        r = T('sayAll(%s).map(r=>r.amount+(r.cash?"c":"")).join(" ")' % json.dumps(s))
        ok('phrase : ' + s, r == veut, r)
    ok('« retiré 40 » remplit la poche', T("(r=>r.cat==='retrait'&&r.side==='bank')(sayAll('retiré 40')[0])"))
    ok('« prêté 20 à Tom » : Tom doit 20', T("JSON.stringify(sayAll('prêté 20 à Tom')[0].due)") == '{"who":"Tom","v":2000}')

    # la phrase double, par l'écran
    T('render();addSheet()')
    pg.wait_for_timeout(300)
    pg.fill('#nl', '50€ reçu en liquide de mamie, 15 coiffeur')
    pg.click('#nlGo')
    ok('les deux opérations sont montrées avant', pg.locator('#nlMany .kv > div').count() == 2)
    pg.screenshot(path='.tmp/ar1.png')
    pg.click('#aOk')
    pg.wait_for_timeout(400)
    r = T('[TX.length,wallet().bal]')
    ok('ajoutées, 35 en poche', r == [2, 3500], r)
    pg.locator('#toast button').click()
    pg.wait_for_timeout(300)
    ok('annulées ensemble', T('TX.length') == 0)
    r = T("(L=>L.map(t=>[t.lbl,t.amt,t.acct||'',t.id]))(liveRead({id:'q',kind:'say',at:Date.now(),text:'50 reçus de mamie en liquide puis kebab 8,50'}))")
    ok('Siri : les deux aussi, identifiants différents', [x[1] for x in r] == [5000, -850] and r[0][3] != r[1][3], r)

    # retraits jamais détaillés : l'argent manquant se range dans les mois où il est parti
    life([(n, 'RETRAIT DAB', -40, 'retrait', 0) for n in (85, 60, 30, 5)])
    r = T('(P=>[P.length,P.reduce((a,x)=>a+x.v,0)])(cashSpread(wallet().bal))')
    ok('réparti sur plusieurs mois, au centime', r[0] >= 3 and r[1] == 16000, r)
    T('cashAdjust()')
    pg.wait_for_timeout(200)
    pg.fill('#cjV', '10')
    ok('les mois sont montrés', pg.locator('#cjD .kv > div').count() == r[0])
    pg.click('#cjOk')
    pg.wait_for_timeout(300)
    r = T('[wallet().bal,spendBy(TX).tot]')
    ok('10 en poche, 150 dépensés', r == [1000, 15000], r)

    # le compte ne suit pas, la poche si
    def peut(compte, poche, prix):
        life([(10 + 30 * i, 'VIR CROUS BOURSE', 400, 'rev_aides', 0) for i in range(4)],
             "S.bal={amt:%d,at:dkey(new Date()),src:'toi',ts:Date.now()+1e9};S.cash=%s;" % (compte * 100, "{d:dkey(new Date()),v:%d,setAt:Date.now()}" % (poche * 100) if poche else 'null'))
        return T('(c=>[c.k,c.byCash])(canBuy(%d))' % (prix * 100))

    ok('30 € : le compte suit', peut(500, 60, 30) == ['oui', False], peut(500, 60, 30))
    ok('30 € : en espèces', peut(10, 60, 30) == ['oui', True], peut(10, 60, 30))
    ok('30 € : ni l\'un ni l\'autre', peut(10, 0, 30) == ['non', False], peut(10, 0, 30))
    ok('90 € : la poche ne suffit pas', peut(10, 60, 90) == ['non', False], peut(10, 60, 90))

    # un loyer attendu et pas encore passé reste à payer
    r = T(RESET + """(()=>{const now=new Date(),day=n=>dkey(addD(now,n)),o=(id,n,lbl,amt,cat)=>E.derive({id,src:'import',created:1,bd:day(n),lbl,amt,cat,userCat:true,conf:1,acct:'1'});
      S.bal={amt:200000,at:day(0),src:'toi',ts:Date.now()+1e9};
      TX=[91,61,31].map((n,i)=>o('l'+i,-n,'PRLV LOYER FONCIA',-60000,'loyer')).concat([o('c',0,'CARTE LECLERC',-2000,'courses')]);reindex();
      return forecast(20).ev.filter(e=>/loyer/i.test(e.name)).length})()""")
    ok('loyer en retard : toujours dans la prévision', r == 1, r)

    # budget auto : charges d'abord, rien d'inventé, somme juste
    T(RESET + """(()=>{const now=new Date(),o=(id,n,lbl,amt,cat)=>E.derive({id,src:'import',created:1,bd:dkey(addD(now,-n)),lbl,amt,cat,userCat:true,conf:1,acct:'1'});TX=[];
      for(let m=0;m<5;m++)TX.push(o('s'+m,20+30*m,'VIR SALAIRE SARL DUBOIS',165000,'rev_job'),o('l'+m,12+30*m,'PRLV LOYER FONCIA',-62000,'loyer'),o('v'+m,9+30*m,'CARTE ZARA',-2500,'vetements'),...[3,10,17,24].map(k=>o('c'+m+k,k+30*m,'CARTE LECLERC',-7000,'courses')));reindex()})()""")
    for style in ('habits', '503020'):
        T("S.autoBud={on:true,t:'pct',v:20,style:'%s'};_ba=null" % style)
        r = T("(()=>{const B=budAuto(),P=budPlan();return{loyer:B.env.logement,habits:B.env.shopping||0,moy:B.ma.m.shopping,sum:B.sum,total:B.total,chk:P.left+P.fix.concat(P.env).reduce((x,r)=>x+r.left,0)-P.s.rav}})()")
        ok(f'budget {style} : le loyer entier', r['loyer'] >= 62000, r)
        ok(f'budget {style} : jamais plus du double de l\'habitude', r['habits'] <= r['moy'] * 2 + 500, r)
        ok(f'budget {style} : tient dans le total, restes justes', r['sum'] <= r['total'] and abs(r['chk']) <= 1, r)

    ok('aucune erreur de page', not errs, errs)
    b.close()
print('ÉCHECS', fails)
sys.exit(bool(fails))
