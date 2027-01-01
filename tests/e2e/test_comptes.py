# Tous les comptes au même endroit, et les essais gratuits à résilier. Données inventées.
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:600], flush=True)
    if not c:
        fails.append(n)


open('.tmp/comptes.html', 'w').write(classique().replace('selWatch();\nboot();', 'selWatch();window.__T=x=>eval(x);\nboot();', 1))
SEED = """__T(`(async()=>{demo=false;onbShown=true;S={...JSON.parse(JSON.stringify(DEF)),wiped:true,onbSteps:ONB_STEPS.slice(),imports:[{id:'i',at:Date.now(),status:'ok'}],
 accounts:[{id:'n:111',name:'Compte chèques',num:'111'},{id:'n:222',name:'Livret A',num:'222'}],bal:{amt:80000,at:dkey(addD(new Date(),-1)),src:'import',acct:'n:111'}};
 const day=n=>dkey(addD(new Date(),n)), o=(id,n,lbl,amt,cat,acct)=>({id,src:'import',created:Date.now(),createdBy:'i',bd:day(n),lbl,amt,cat,acct,prov:[{imp:'i',f:'a.csv',row:1,fp:id}]});
 TX=[...Array(30)].map((_,i)=>o('c'+i,-31+i,'CARTE FRANPRIX',-900,'courses','n:111'));
 TX.push(o('l1',-5,'VIREMENT LIVRET',5000,'transfert','n:222'));
 reindex();phoneOn=false;await save(true);render()})()`)"""

with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    pg = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, locale='fr-FR').new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(TMP_URL + '/comptes.html')
    pg.wait_for_function("window.__T&&!document.getElementById('boot')")
    pg.evaluate(SEED)
    T = lambda x: pg.evaluate('x=>__T(x)', x)
    W = pg.wait_for_timeout
    sheet = lambda: pg.inner_text('#sheet').replace('\xa0', ' ').replace('\u202f', ' ')

    # Le solde d'un livret, lu dans son relevé, va au livret et pas au compte de tous les jours
    T("keepBal([{lines:[],balance:{amt:120000,at:dkey(addD(new Date(),-9)),acct:'n:222'}}])")
    ok('livret : son solde, plus ce qui y est entré depuis', T("acctBal(S.accounts[1]).v") == 125000 and T('S.bal.amt') == 80000, T('S.accounts[1].bal'))
    T("keepBal([{lines:[],balance:{amt:1,at:dkey(addD(new Date(),-40)),acct:'n:222'}}])")
    ok('un relevé plus ancien ne recule pas le solde', T("acctBal(S.accounts[1]).v") == 125000)

    pg.evaluate("location.hash='#plus'")
    W(500)
    ok('Plus : le total est sur la ligne', '2 050 €' in pg.inner_text('#v-plus').replace('\xa0', ' ').replace('\u202f', ' '), pg.inner_text('#v-plus')[:300])
    pg.click('#v-plus [data-act=accts]')
    W(400)
    ok('liste : total et chaque compte', all(x in sheet() for x in ['2 050,00 €', 'Compte chèques', '800,00 €', 'Livret A', '1 250,00 €']), sheet())
    pg.click('#acNew')
    W(300)
    pg.click('#acOk')
    ok('sans nom : refusé', T('S.accounts.length') == 2)
    pg.fill('#acN', 'LDDS <i>')
    pg.fill('#acV', '300,50')
    pg.click('#acOk')
    W(400)
    ok('ajouté à la main, texte échappé', '2 350,50 €' in sheet() and 'LDDS <i>' in sheet(), sheet())
    pg.locator('[data-ac="n:222"]').click()
    W(300)
    ok('un compte qui a des opérations ne se supprime pas', pg.locator('#acX').count() == 0)
    pg.click('#acOk')
    W(300)
    ok('rouvert sans rien changer : la date du relevé reste', T("S.accounts[1].bal.src") == 'import', T('S.accounts[1].bal'))
    T("[...document.querySelectorAll('[data-ac]')].find(b=>b.textContent.includes('LDDS')).click()")
    W(300)
    pg.click('#acX')
    W(300)
    ok('supprimé', T('S.accounts.length') == 2 and '2 050,00 €' in sheet(), sheet())
    ok("le solde de l'accueil n'a pas bougé", T('balNow().v') == 80000)
    T('closeSheet(true)')

    # Essai gratuit
    pg.evaluate("location.hash='#abonnements'")
    W(500)
    pg.click('#v-abonnements [data-sadd]')
    W(300)
    pg.fill('#sN', 'Ciné+')
    pg.fill('#sA', '9,99')
    T("(e=>{e.checked=true;e.dispatchEvent(new Event('change'))})($('sT'))")
    ok('le libellé suit', pg.inner_text('label[for=sD]') == 'Premier paiement', pg.inner_text('label[for=sD]'))
    T("$('sD').value=ymd(addD(new Date(),3))")
    pg.click('#sOk')
    W(400)
    t = pg.inner_text('#v-abonnements')
    ok('à part, pas dans le total du mois', 'Essais gratuits' in t and '9,99' in t and T("subs().filter(s=>s.trial).length") == 1 and '0,00' in t.replace('\xa0', ' ')[:80], t[:300])
    home = pg.evaluate("() => { location.hash = '#accueil'; return new Promise(r => setTimeout(() => r(document.getElementById('v-accueil').innerText), 400)); }")
    # Selon la date du jour, la fin de l'essai tombe ou non dans ce mois : rien ne doit tomber avant
    ok("hors du total de l'accueil avant la fin de l'essai", T("stats(0).upL.every(o=>!o.s.trial||ymd(o.d)>=S.manualSubs[0].next)"), home[-400:])
    ok('hors du total donné au widget et à Claude', T("[stats(0).sb.filter(aboPaid).length, moneyCtx().txt.includes('Ciné+')]") == [0, False])
    r = T("phoneReminders().filter(r=>r.id.startsWith('essai')).map(r=>[r.title,new Date(r.at).getHours()])")
    ok('rappel deux jours avant', r == [['Ton essai Ciné+ se termine', 18]] , r)
    pg.screenshot(path='.tmp/co1.png')
    pg.evaluate("location.hash='#accueil'")
    W(500)
    ok("l'accueil prévient", 'Essai Ciné+' in pg.inner_text('#v-accueil'))
    pg.evaluate("location.hash='#abonnements'")
    W(400)
    pg.click('[data-tstop]')
    W(200)
    ok('résilié', T("(S.manualSubs||[]).length") == 0)
    pg.locator('#toast button').click()
    W(300)
    ok('annulé', T("S.manualSubs.length") == 1)
    T("S.manualSubs[0].next=dkey(addD(new Date(),-1));render()")
    W(200)
    ok("l'essai passé devient un abonnement", T("subs().filter(s=>s.manual&&!s.trial&&s.status==='confirmé').length") == 1)
    home = pg.evaluate("() => { location.hash = '#plus'; location.hash = '#accueil'; return new Promise(r => setTimeout(() => { __T('render()'); r(document.getElementById('v-accueil').innerText); }, 400)); }")
    ok("et compte alors dans le total de l'accueil", 'Va tomber' in home and 'Ciné+' in home.split('Va tomber')[1], home[-400:])
    r = T("JSON.stringify((s=>[s.accounts.map(a=>!!a.bal),s.manualSubs.length])(E.checkBackup({app:'budget-perso',S:{...S,accounts:[...S.accounts,{id:'x',name:'f',bal:{amt:'1',at:'z'}}],manualSubs:S.manualSubs.concat({id:'q',amt:'x',next:'y'})},TX:[]},DEF).S))")
    ok('sauvegarde : le faux est jeté', r == '[[false,true,false],1]', r)
    ok('aucune erreur de page', not errs, errs)
    b.close()
print('ÉCHECS', fails)
sys.exit(bool(fails))
