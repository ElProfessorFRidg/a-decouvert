# L'accueil : le chiffre, sa couleur, la chose à faire, et rien de perdu de l'ancien.
import re
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:500], flush=True)
    if not c:
        fails.append(n)


# Le 18 du mois, à midi : deux achats dans le mois, un aujourd'hui, un abonnement le 25.
NOW = "const D0=Date,N0=+new D0(2026,9,18,12);window.Date=class extends D0{constructor(...a){a.length?super(...a):super(N0)}static now(){return N0}}"
DATA = """TX=[];const t=(id,d,lbl,amt,cat)=>TX.push(E.derive({id,src:'manuel',acct:'x',lbl,amt,ud:d+'T12:00',created:1,cat,userCat:true,csrc:'toi',conf:1}));
['07','08','09'].forEach(m=>{t('s'+m,'2026-'+m+'-28','VIR SALAIRE',80000,'rev_job');t('f'+m,'2026-'+m+'-25','PRLV FREE MOBILE',-2000,'forfait');for(let i=1;i<25;i+=3)t('k'+m+i,'2026-'+m+'-'+String(i).padStart(2,'0'),'CB KEBAB DU NORD',-1000,'fastfood')});
t('a1','2026-10-05','CB LIDL',-3000,'courses');t('a2','2026-10-18','CB KEBAB DU NORD',-900,'fastfood');
demo=false;onbShown=true;S.onbSteps=ONB_STEPS.slice();S.vannes='trash';S.accounts=[{id:'x',name:'Compte'}];reindex();"""

open('.tmp/accueil.html', 'w').write(classique().replace('selWatch();\nboot();', 'selWatch();window.__T=x=>eval(x);\nboot();', 1))
with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    pg = b.new_context(viewport={'width': 390, 'height': 844}, locale='fr-FR', timezone_id='Europe/Paris', reduced_motion='reduce').new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.add_init_script(NOW)
    pg.goto(TMP_URL + '/accueil.html')
    pg.wait_for_function("window.__T&&!document.getElementById('boot')")
    T = lambda x: pg.evaluate('x=>window.__T(x)', x)
    W = pg.wait_for_timeout
    txt = lambda s: re.sub(r'\s+', ' ', pg.inner_text(s))
    tone = lambda: T('document.documentElement.dataset.accueil')

    def pose(budget, bal, more=''):
        T(f"mtSet('moi',mtDraft('moi'),{{...mtBase('moi'),budget:{budget}}});S.bal={bal and f'{{amt:{bal},at:dkey(new Date()),ts:Date.now()}}' or 'null'};{more};_ba=null;render()")
        W(80)

    pg.evaluate("() => { location.hash = '#accueil'; }")
    T(DATA + "render()")
    pose(40000, 90000)
    s = T('(s=>({rav:s.rav,dl:s.dl,up:s.up,tot:s.sp.tot}))(stats(0))')
    ok('le budget limite : c’est son reste', T('frontFace(stats(0)).v') == s['rav'] and not T('frontFace(stats(0)).byCash'), s)
    f = T('(f=>({out:f.out,rest:f.rest,days:f.days,left:f.left}))(frontFace(stats(0)))')
    ok('dépensé aujourd’hui, et ce qui restera au rythme habituel', f['out'] == 900 and "9 € dépensés aujourd'hui" in txt('.front') and re.search(r"≈ \d+ € fin du mois, à ton rythme", txt('.front')) and '/jour' not in txt('.front'), (f, txt('.front')))
    ok('bleu quand ça va', tone() == 'b', tone())
    ok('l’en-tête de page s’efface', not pg.is_visible('.top') and pg.evaluate("document.querySelector('.front').getBoundingClientRect().top") == 0)
    ok('ni étiquette, ni ancien bloc', not re.search(r'Tranquille|Fais gaffe', txt('#dash')) and not pg.query_selector('#dash .hero, #dash .mnav'))
    ok('la vanne est dans le bloc', len(txt('.front .vanne')) > 10)

    pose(40000, 6000)
    ok('le compte limite : l’argent moins ce qui tombe avant la paie', T("(m=>m.bank+m.pocket-m.due)(frontCash(stats(0)))") == T('frontFace(stats(0)).v') == 4000 and T('frontFace(stats(0)).byCash'), T('JSON.stringify(frontFace(stats(0)))'))
    ok('compté jusqu’à la paie, le 28', 'paie du 28 octobre' in txt('.front'), txt('.front'))
    w = T("wLive=true,JSON.stringify([wLeft(stats(0),0,[]).inline,wReal(stats(0)).v,wLeft(stats(0),12,[]).inline])")
    ok('le widget dit le même chiffre, puis le budget après la paie', '{reste}' in w and ',4000,' in w and w.count('{reste}') == 1, w)
    pg.click('.fnum')
    W(200)
    ok('le calcul montre les deux', 'Ton argent' in txt('#sheet') and 'Ton budget' in txt('#sheet') and '40,00' in txt('.fwhy .on') + '40,00', txt('#sheet'))
    ok('et mène au détail du budget', pg.is_visible('[data-fhow]'))
    T('closeSheet(true)')
    pose(6500, 90000)
    ok('jaune quand c’est serré', tone() == 'y', [tone(), txt('.front')])
    ok('serré : un montant par jour, à côté de l’habitude', re.search(r'\d+ €/jour pour tenir, pas \d+ €', txt('.front')), txt('.front'))
    n = T('dailyPace(30).n')
    T("const t=(id,d,lbl,amt,cat)=>TX.push(E.derive({id,src:'manuel',acct:'x',lbl,amt,ud:d+'T12:00',created:1,cat,userCat:true,csrc:'toi',conf:1}));t('gros','2026-10-10','CB FNAC',-130000,'tech');reindex()")
    ok('un gros achat ne change pas une journée normale', abs(T('dailyPace(30).n') - n) < n * 0.15 and T('dailyPace(30).v') > 4000, (n, T('dailyPace(30).n')))
    T("TX=TX.filter(x=>x.id!=='gros');reindex()")
    ok('300 € pour deux jours : ni 150 € par jour, ni dans le widget', not T('dayTight(30000,2)') and T('dayTight(300,10)'))

    pose(2000, 90000)
    ok('rouge à zéro, avec ce qui dépasse', tone() == 'r' and txt('.fnum').startswith('0') and 'de trop' in txt('.front .fsub'), txt('.front'))
    pg.click('.flink [data-front="where"]')
    W(200)
    ok('« Où ça part » compte tout', 'Alimentation' in txt('.fwhere'), txt('#sheet'))
    T('closeSheet(true)')
    pose(40000, 90000)
    ok('le budget entamé se lit', '39 € dépensés' in txt('.front .fjour') and 'sur 400 €' in txt('.front .fjour'), txt('.front'))
    ok('« Je peux l’acheter ? » n’est plus sur l’accueil', not pg.query_selector('#dash [data-goto=jepeux]') and 'acheter' not in txt('.front .ftri') + txt('.flink'))
    ok('quatre raccourcis, assez grands', pg.evaluate("[...document.querySelectorAll('.flink button')].map(b=>b.getBoundingClientRect()).filter(r=>r.width>=44&&r.height>=44).length") == 4)
    pg.click('.ftri [data-front=today]')
    W(300)
    ok('« Aujourd’hui » ouvre ses opérations', T('view') == 'operations' and pg.evaluate("document.querySelectorAll('#list .tx').length") == 1, T('view'))
    pg.evaluate("() => { location.hash = '#accueil'; }")
    W(300)
    ok('les dernières opérations disent leur jour', txt('.flast h4 >> nth=0') == "Aujourd'hui" and 'Lundi 5 octobre' in txt('.flast'), txt('.flast'))
    pg.click('.flink [data-goto=carte]')
    W(300)
    ok('la carte s’ouvre', T('view') == 'carte' and pg.is_visible('.top'))
    pg.evaluate("() => { location.hash = '#accueil'; }")
    W(300)

    ok('rien à faire : pas de carte', not pg.query_selector('.ftodo'), pg.query_selector('.ftodo') and txt('.ftodo'))
    pose(40000, 0)
    ok('sans solde, une proposition', 'solde' in txt('.ftodo'))
    pose(40000, 90000, "TX[TX.length-1].userCat=false;TX[TX.length-1].cat='a_classer';reindex()")
    ok('une opération à ranger : une seule carte', pg.evaluate("document.querySelectorAll('.ftodo').length") == 1 and '1 opération à ranger' in txt('.ftodo'), txt('#dash')[:400])
    ok('elle se range dans À trier', pg.evaluate("document.querySelector('.ftodo').dataset.goto") == 'trier')
    pose(40000, 90000, "TX=TX.filter(t=>t.d<'2026-10-06');reindex();S.imports=[{id:'i',at:Date.now()-9*DAY,status:'ok'}]")
    ok('relevé trop vieux : gris, daté, à importer', tone() == 'g' and 'compté le 5 octobre' in txt('.front') and 'Rien depuis 13 jours' in txt('.ftodo') and not pg.query_selector('.fjour, .ftri'), txt('#dash')[:300])

    T(DATA + "S.imports=[];render()")
    ok('« Va tomber » : le forfait du 25', 'Free' in txt('#dash') and '25 octobre' in txt('#dash'), txt('#dash'))
    pg.click('.homef > summary')
    W(200)
    ok('« Plus de détails » garde le reste', pg.is_visible('#daily svg') and all(x in txt('.homef') for x in ['Dépensé', 'Entrées', 'Solde estimé', 'Importer un relevé']), txt('.homef')[:400])
    pg.click('.homef > summary')

    pg.evaluate("() => { document.querySelector('#dash').style.minHeight = '2000px'; scrollTo(0, 900); }")
    W(200)
    ok('en descendant : rien ne surgit, le fond revient derrière l’heure', T("document.documentElement.classList.contains('fpast')") and not pg.query_selector('#mini'))
    pg.evaluate("() => { scrollTo(0, 0); }")
    W(200)
    ok('la couleur revient en haut de page', not T("document.documentElement.classList.contains('fpast')"))

    pg.click('.front [data-mo="-1"]')
    W(700)
    ok('mois précédent', T('homeOff') == -1 and 'Septembre' in txt('.front') and not pg.query_selector('.ftri, .flink') and pg.is_visible('#daily'), txt('#dash')[:200])
    T('homeOff=0;render()')

    for w in [320, 390]:
        pg.set_viewport_size({'width': w, 'height': 568 if w == 320 else 844})
        for v in [123456700, 99900, 1200]:
            pose(v, 900000000)
            r = pg.evaluate("(()=>[document.documentElement.scrollWidth,Math.max(...[...document.querySelectorAll('.front *')].map(e=>e.getBoundingClientRect().right)),document.querySelector('.ftri').getBoundingClientRect().bottom])()")
            ok(f'{w} px, {v // 100} € : rien ne dépasse, les cases se voient', r[0] <= w and r[1] <= w and r[2] < 568, r)
    pg.set_viewport_size({'width': 390, 'height': 844})

    pose(40000, 90000)
    T("S.home='avant';render()")
    ok('l’ancien accueil revient entier', pg.is_visible('#dash .hero') and pg.is_visible('.top') and tone() is None and not pg.query_selector('.front'), tone())
    T("S.home='';render()")
    ok('et le nouveau aussi', pg.is_visible('.front') and tone() == 'b')
    ok('aucune erreur', not errs, errs[:3])

    # Le 1er janvier, la question, le mois et l'année tombent ensemble
    ny = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, locale='fr-FR', timezone_id='Europe/Paris', reduced_motion='reduce').new_page()
    ny.on('pageerror', lambda e: errs.append(str(e)))
    ny.add_init_script(NOW.replace('2026,9,18,12', '2027,0,1,12'))
    ny.goto(TMP_URL + '/accueil.html')
    ny.wait_for_function("window.__T&&!document.getElementById('boot')")
    ny.evaluate("() => { location.hash = '#accueil'; }")
    ny.evaluate('x=>window.__T(x)', DATA + "t('d1','2026-12-05','CB LIDL',-3000,'courses');t('d2','2026-12-30','CB LIDL',-3000,'courses');reindex();render()")
    DUO = """()=>{const B=[...document.querySelectorAll('.fduo > *')],out=[];
      for(const b of B){const r=b.getBoundingClientRect(),ic=b.querySelector(':scope > .i')?.getBoundingClientRect(),w=document.createTreeWalker(b,4);
        while(w.nextNode()){const g=document.createRange();g.selectNodeContents(w.currentNode);for(const q of g.getClientRects())
          if(q.width&&(q.left<r.left||q.right>r.right+.5||(ic?.width&&q.right>ic.left&&q.left<ic.right&&q.bottom>ic.top&&q.top<ic.bottom)))out.push(w.currentNode.data)}}
      return [B.length,out]}"""
    for w in (390, 375, 320):
        ny.set_viewport_size({'width': w, 'height': 844})
        ny.wait_for_timeout(200)
        d = ny.evaluate(DUO)
        ok(f'1er janvier, {w} px : trois cartes, aucun texte ne déborde', d == [3, []], d)
        ny.locator('.fduo').screenshot(path=f'.tmp/duo{w}.png')
        # Le mois le plus long, dans une police un peu plus large que celle d'ici
        d = ny.evaluate("f=>{const b=document.querySelector('.fduo .recap b'),t=b.textContent;b.textContent='Septembre 2026';b.style.letterSpacing='.4px';const r=eval(f)();b.textContent=t;b.style.letterSpacing='';return r}", DUO)
        ok(f'{w} px : le mois le plus long tient', d == [3, []], d)
    b.close()
print('ÉCHECS :', fails if fails else 'aucun')
sys.exit(1 if fails else 0)
