# Achats en plusieurs fois, sauvegarde datée, annuler une restauration, carte d'erreur. Données inventées.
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


open('.tmp/fois.html', 'w').write(classique().replace('selWatch();\nboot();', 'selWatch();window.__T=x=>eval(x);\nboot();', 1))
SEED = """__T(`(async()=>{demo=false;onbShown=true;S={...JSON.parse(JSON.stringify(DEF)),wiped:true,onbSteps:ONB_STEPS.slice(),imports:[{id:'i',at:Date.now(),status:'ok'}],bal:{amt:80000,at:dkey(new Date()),src:'toi'}};
 const day=n=>dkey(addD(new Date(),n)), o=(id,n,lbl,amt,cat)=>({id,src:'import',created:Date.now(),createdBy:'i',bd:day(n),lbl,amt,cat,prov:[{imp:'i',f:'a.csv',row:1,fp:id}]});
 TX=[...Array(60)].map((_,i)=>o('c'+i,-60+i,'CARTE FRANPRIX',-900,'courses'));
 TX.push(o('k1',-3,'PRLV SEPA KLARNA BANK',-4500,'en_ligne'),o('g1',-40,'CARTE DARTY',-15000,'tech'),o('p1',-2,'CARTE BOULANGERIE',-320,'boulangerie'));
 reindex();phoneOn=false;await save(true);render()})()`)"""

with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    pg = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, locale='fr-FR').new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(TMP_URL + '/fois.html')
    pg.wait_for_function("window.__T&&!document.getElementById('boot')")
    pg.evaluate(SEED)
    T = lambda x: pg.evaluate('x=>__T(x)', x)
    day0 = T('forecast(100).day')

    T("openDetail('p1')")
    ok('petite dépense : pas proposé', pg.locator('#det [data-fois]').count() == 0)
    T("openDetail('k1')")
    pg.locator('#det [data-fois]').click()
    pg.wait_for_timeout(500)
    ok('montant repris de la dépense', pg.input_value('#foA') == '45,00', pg.input_value('#foA'))
    ok('quatre paiements, total calculé', '180,00' in pg.inner_text('#foL'), pg.inner_text('#foL'))
    pg.screenshot(path='.tmp/fo1.png')
    pg.click('#foOk')
    pg.wait_for_timeout(400)
    ok('fiche : ce qui reste', 'Reste 135,00' in pg.inner_text('#det').replace('\xa0', ' ').replace('\u202f', ' '), pg.inner_text('#det')[:300])
    r = T("foisRuns().map(r=>[r.paid,r.left,r.rest])")
    ok('un payé, trois à venir', r == [[1, 3, 13500]], r)
    ok('compté dans la prévision', T("forecast(100).ev.filter(e=>e.name===foisRuns()[0].name).length") == 3)
    ok('et sorti du rythme de tous les jours', 60 < day0 - T('forecast(100).day') < 90, [day0, T('forecast(100).day')])
    ok("s'arrête après le dernier", T("forecast(300).ev.filter(e=>e.name===foisRuns()[0].name).length") == 3)
    ok("pas pris pour un abonnement", T("subs().some(s=>/klarna/i.test(s.name))") is False)
    # le deuxième paiement arrive deux jours en avance
    T("(()=>{const d=ymd(foisDay(S.fois[0],1));TX.push({...BYID.get('k1'),id:'k2',bd:d,d:undefined,amt:-4530});reindex()})()")
    ok('paiement reconnu à 30 centimes près', T("foisRuns()[0].paid") == 2, T("JSON.stringify(foisRuns())"))
    T("(()=>{TX=TX.filter(t=>t.id!=='k2');reindex()})()")

    T("closeDetail(true);openDetail('g1')")
    pg.locator('#det [data-fois]').click()
    pg.wait_for_timeout(400)
    T("selSet($('foC'),'3')")
    pg.wait_for_timeout(200)
    T("selSet($('foI'),'1')")
    pg.wait_for_timeout(200)
    pg.click('#foOk')
    pg.wait_for_timeout(300)
    r = T("(p=>[p.n,E.dayDiff(BYID.get('g1').bd,p.d)>26])(S.fois[1])")
    ok('deuxième sur trois : la première date est retrouvée', r == [3, True], r)
    T("closeDetail(true)")
    pg.evaluate("location.hash='#abonnements'")
    pg.wait_for_timeout(500)
    ok('carte dans Abonnements', 'En plusieurs fois' in pg.inner_text('#v-abonnements') and pg.locator('.foisr').count() >= 1)
    T("$('foisC').scrollIntoView({block:'center'})")
    pg.screenshot(path='.tmp/fo2.png')
    pg.locator('#foisC [data-fois=""]').click()
    pg.wait_for_timeout(300)
    pg.click('#foOk')
    ok('sans nom : refusé', T("S.fois.length") == 2)
    pg.fill('#foN', 'Canapé <b>')
    pg.fill('#foA', '80')
    pg.click('#foOk')
    pg.wait_for_timeout(300)
    ok("ajouté à la main, texte échappé", T("S.fois.length") == 3 and pg.locator('#foisC b b').count() == 0)
    T("[...document.querySelectorAll('.foisr')].find(b=>b.textContent.includes('Canapé')).click()")
    pg.wait_for_timeout(300)
    pg.click('#foX')
    pg.wait_for_timeout(300)
    ok('retiré', T("S.fois.length") == 2)

    # aller-retour par une sauvegarde
    r = T("JSON.stringify(E.checkBackup({app:'budget-perso',S:{...S,fois:S.fois.concat({id:'z',name:'x',n:'<img>',amt:1,d:'2026-01-01'})},TX:[]},DEF).S.fois.map(p=>p.n))")
    ok('sauvegarde : gardés, le faux est jeté', r == '[4,3]', r)

    pg.evaluate("location.hash='#reglages'")
    pg.wait_for_timeout(500)
    row = lambda: T("[...document.querySelectorAll('#v-reglages .setg > *')].find(b=>b.textContent.includes('Sauvegarde')).textContent")
    ok('sauvegarde : jamais', 'Jamais' in row(), row())
    T("downloads={save:async()=>{}};backup()")
    pg.wait_for_timeout(300)
    ok("sauvegarde : aujourd'hui", "Aujourd'hui" in row(), row())

    n = T("TX.length")
    T("restoreFile(new File([JSON.stringify({app:'budget-perso',schema:2,S:{...DEF,v:2},TX:[{id:'seul',src:'manuel',ud:'2026-01-02',amt:-100,cat:'courses',created:1}]})],'a.json'))")
    pg.wait_for_selector('#rsR')
    T("$('rsR').onclick?.()")
    pg.wait_for_timeout(500)
    if T("TX.length") != 1:
        pg.locator('#rsR').dispatch_event('pointerdown')
        pg.wait_for_timeout(1600)
    ok('tout remplacé', T("TX.length") == 1, T("TX.length"))
    pg.locator('#toast button').click()
    pg.wait_for_timeout(500)
    ok('annulé : tout est revenu', T("[TX.length,S.fois.length]") == [n, 2], T("[TX.length,S.fois?.length]"))
    pg.reload()
    pg.wait_for_function("window.__T&&!document.getElementById('boot')")
    ok('et enregistré', T("[TX.length,S.fois.length]") == [n, 2], T("[TX.length,S.fois?.length]"))
    ok('aucune erreur de page', not errs, errs)

    T("(()=>{window.__s=subs;TX.push({id:'casse',get amt(){throw new Error('pas prévu \"CARTE SECRET 1234\"')},cat:'courses',lbl:'x',d:'2026-01-01T00:00'});location.hash='#abonnements'})()")
    pg.wait_for_timeout(500)
    ok("écran cassé : dit simplement", 'Cet écran a un problème' in pg.inner_text('#v-abonnements') and 'pas prévu' not in pg.inner_text('#v-abonnements'))
    pg.screenshot(path='.tmp/fo3.png')
    e = pg.evaluate("localStorage.getItem('budget-perso-erreurs')") or ''
    ok('rapport : sans ce qui était écrit', 'pas prévu' in e and 'SECRET' not in e, e)
    T("TX.pop()")
    pg.locator('[data-oops=again]').click()
    pg.wait_for_timeout(300)
    ok('réessayer', pg.locator('.oops').count() == 0)
    b.close()
print('ÉCHECS', fails)
sys.exit(bool(fails))
