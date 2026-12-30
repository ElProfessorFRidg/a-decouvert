# Vannes : chiffres vrais, jamais sur un sujet sensible, réglage respecté, Claude ne reçoit que des totaux par catégorie. Données synthétiques, Claude simulé.
import sys, re, json
from playwright.sync_api import sync_playwright
from common import TMP_URL, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:600], flush=True)
    if not c:
        fails.append(n)


open('.tmp/tva.html', 'w').write(
    classique()
    .replace(
        'selWatch();\nboot();',
        "selWatch();window.__T={GABARITS,vanPool,vanHab,vanFits,HAB_TALK,HAB_LINES,habLines,vanLife,lifeText,punchParts,lifePool,lifeFacts,lifeAsk,lifeRev,HARD_ANY,HARD_FEST,HARD_QUIZ,festOf,jokesFest,jokesAny,JOKES_FEST,TX:()=>TX,S:()=>S,VAN,vanHome,vanFacts,tuFacts,tuForAI,mixLines,mixAny,TU,vanQuiz,vanEnd,vanAdd,vanCheck,vanData,vanBias,quizOpen,quizAnswer,quizStep,qz:()=>QZ,render,save,E,f0,stats,disp,quizDraw,setQ:q=>{QZ.q=q}};boot();",
        1,
    )
)
MOCK = r"""window.__P=[];window.__R=()=>({bilan:"Tu crois tout savoir et ta carte rigole.",accueil:["Ton frigo a demandé une médiation.","Tu dépenses 999 euros en frites.","Ta carte dort mal à cause de toi.","court","Le barman a mis ta photo au mur."]});window.__F=false;const sample=async(p,o)=>{const r=await sample.json(p,o);return{text:JSON.stringify(r)}};sample.json=async(p,o)=>{if(/phrases d'accueil/.test(p)){(window.__H=window.__H||[]).push(p);return{phrases:["T'as le salaire d'un stagiaire, tu vis comme un rappeur en procès.",'[GRAS] te connaît mieux que ta propre cuisine.','[MAMAN] a honte de toi, franchement.','Tu as claqué 98765 euros en frites cette nuit.']}}if(!/vannes d'une app/.test(p))return[];__P.push(p);await new Promise(r=>setTimeout(r,250));if(__F)throw Object.assign(new Error('x'),{code:'rate_limited'});return __R()};window.claude={use:async n=>{if(n==='sample')return sample;return null}};"""
with sync_playwright() as p:
    b = getattr(p, ENG).launch()

    def page(ai=True):
        pg = b.new_context(viewport={'width': 390, 'height': 844}, color_scheme='dark').new_page()
        pg.errs = []
        pg.on('pageerror', lambda e: pg.errs.append(str(e)))
        if ai:
            pg.add_init_script(MOCK)
        pg.add_init_script(
            'setInterval(()=>{const s=document.querySelector("#sheet .onb");if(s)document.querySelector("#sheet [data-close]").click()},100)'
        )
        pg.goto(TMP_URL + '/tva.html')
        pg.wait_for_timeout(1200)
        pg.click('#demoClear')
        pg.set_input_files('#fileIn', 'tests/fixtures/riche.csv')
        pg.wait_for_selector('#commit')
        pg.wait_for_timeout(500)
        pg.click('#commit')
        pg.wait_for_timeout(1500)
        pg.click('#sheet [data-close]')
        pg.wait_for_timeout(600)
        return pg

    pg = page()
    v = pg.query_selector('.vanne')
    ok('accueil : une vanne en arrivant', v and len(v.inner_text()) > 10)
    t0 = v.inner_text()
    pg.screenshot(path='.tmp/va1.png')
    print('   ', t0)
    pg.click('.vanne')
    pg.wait_for_timeout(500)
    ok('toucher : une autre', pg.inner_text('.vanne') != t0)
    fx = pg.evaluate("(()=>{const b=document.querySelector('.vanne'),r=b.getBoundingClientRect();b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:r.left+20,clientY:r.top+10}));return new Promise(f=>setTimeout(()=>{b.dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));f(document.querySelectorAll('.rpw').length)},150))})()")
    ok("toucher : pas d'effet de bouton", fx == 0, fx)
    r = pg.evaluate("""()=>{const T=__T,D={'2026-12-25':'noel','2026-12-31':'sylvestre','2027-01-01':'nouvelan','2026-04-05':'paques','2027-03-28':'paques','2027-03-26':'paques','2027-03-30':'','2026-11-27':'black','2027-11-26':'black','2026-11-26':'','2026-02-13':'v13','2026-10-31':'halloween','2028-02-29':'bissextile','2026-05-12':'','2026-04-01':'avril'},bad=[];
      for(const k in D){const x=T.festOf(new Date(k+'T12:00'));if(x!==D[k])bad.push([k,x])}
      const all=[],few=[];for(const k in T.JOKES_FEST){const L=T.JOKES_FEST[k][1].split('\\n');all.push(...L);if(L.filter(x=>x[0]!=='!').length<2)few.push(k)}
      const A=T.jokesAny(new Date('2026-05-12T12:30'));all.push(...A.map(x=>x[1]));return{bad,few,n:all.length,long:all.filter(x=>x.length>130||/—|undefined/.test(x)),dup:all.length-new Set(all).size}}""")
    print('   ', r['n'], 'phrases de fête et de tous les jours')
    h = pg.evaluate("""()=>{const T=__T,O=T.S().vannes,pick=(l,n)=>{T.S().vannes=l;T.S().vq=[];return Array.from({length:n},()=>T.vanHome())},
      own=[T.HARD_ANY,...Object.values(T.HARD_FEST),...Object.values(T.HARD_QUIZ)].flatMap(x=>x.split('\\n')),S=new Set(own),
      hard=pick('hard',200),leak=[...pick('trash',200),...pick('soft',200)].filter(x=>S.has(x)||/putain|merde|bordel|\bniqu/i.test(x));T.S().vannes=O;
      return{leak,n:hard.filter(x=>S.has(x)||/putain|merde|bordel|abruti|con\\b/i.test(x)).length,long:[...own,...hard].filter(x=>x.length>130||/—|undefined|NaN/.test(x)),dup:own.length-S.size}}""")
    ok('sans pitié : seulement si choisi', not h['leak'], h['leak'])
    ok('sans pitié : ça se voit, phrases propres dans la forme', h['n'] > 50 and not h['long'] and h['dup'] == 0, h)
    ok('la bonne fête le bon jour', not r['bad'], r['bad'])
    ok('phrases de fête propres et sans doublon', not r['long'] and not r['few'] and r['dup'] == 0 and r['n'] > 140, r)
    r = pg.evaluate(
        r"""()=>{const T=__T,L=new Set(),F=T.vanFacts(),seq=[];T.S().vq=[];for(let i=0;i<300;i++){const x=T.vanHome();L.add(x);seq.push(x)}T.S().vannes='soft';const G=new Set();for(let i=0;i<150;i++)G.add(T.vanHome());T.S().vannes='trash';
      let alc=0,n=0,ff=0;T.TX().forEach(t=>{const d=T.E.effDate(t),s=T.stats(0);});const s=T.stats(0);s.cur.forEach(t=>{if(t.amt<0&&['bar','boite','alcool_mag'].includes(t.cat)){alc-=t.amt;n++}if(t.amt<0&&t.cat==='fastfood')ff-=t.amt});return{L:[...L],G:[...G],F:{alc:F.alc,n:F.alcN,ff:F.ff},V:{alc,n,ff},rep:seq.slice(1).filter((x,i)=>x===seq[i]).length}}"""
    )
    print('   ', len(r['L']), 'phrases possibles,', len(r['G']), 'en gentil')
    [print('     ·', x) for x in r['L'][:40]]
    ok('assez de variété', len(r['L']) >= 12 and len(r['G']) >= 6, r)
    ok('totaux justes', r['F'] == r['V'], [r['F'], r['V']])
    ok('jamais deux fois la même d\'affilée', r['rep'] == 0)
    bad = [x for x in r['L'] if re.search(r'undefined|NaN|\bnull\b|—|\b0 €|foiss', x) or len(x) > 130]
    ok('phrases propres', not bad, bad)
    r = pg.evaluate(
        "()=>{const T=__T,L=new Set(),K=T.TX().filter(t=>/KFC|MCDO|MC DO/i.test(t.lbl)),old=K.map(t=>t.cat);K.forEach(t=>t.cat='bar');T.S().vq=[];for(let i=0;i<300;i++)L.add(T.vanHome());K.forEach((t,i)=>t.cat=old[i]);return[...L].filter(x=>/alcool|bar |fois|patron/.test(x))}"
    )
    print('\n'.join('     · ' + x for x in r))
    ok(
        'alcool : ses propres vannes',
        len(r) >= 6 and not any(re.search('undefined|NaN|foiss', x) for x in r),
        r,
    )
    # réactions dans Devine
    r = pg.evaluate(
        """()=>{const T=__T,mk=(top,real,unit='€',k='est')=>({k,topic:top,real,unit,ids:[{g:'soiree',c:'bar'}],opts:[{},{}]}),o={sens:0,dir:0,n:0,all:new Set()};for(let i=0;i<200;i++){for(const c of['g:sante','c:psy','g:famille','g:logement','g:admin','g:business'])if(T.vanQuiz(mk(c,9000),1000,0))o.sens++;const u=T.vanQuiz(mk('g:soiree',9000),1000,0),d=T.vanQuiz(mk('g:soiree',1000),9000,0);if(/moins fêtard|légende|pire image|flagelles/.test(u)||/grattés|plus en état|déni/.test(d))o.dir++;o.n+=!!u;o.all.add(u);o.all.add(d)}return{...o,all:[...o.all]}}"""
    )
    ok('Devine : rien sur la santé, la famille, le logement, les impôts', r['sens'] == 0, r)
    ok('Devine : la vanne va dans le bon sens', r['dir'] == 0 and r['n'] > 150, r)
    r = pg.evaluate(
        "()=>{const c=__T.vanCheck,D={a:'50 €',b:'1 234 €'};return[c('Tu pensais 50 €, c\\'est 1 234 €. La honte.',D),c('T\\'as claqué 777 € au bar.',D),c('Va voir https://x.fr maintenant',D),c('Ton compte — il pleure en silence.',D)]}"
    )
    ok(
        'Claude : chiffre inventé ou lien = jeté, tiret long remplacé',
        r[0] and not r[1] and not r[2] and '—' not in r[3] and r[3],
        r,
    )

    # phrases du haut sur la vraie vie
    pg.wait_for_function('!!(window.__H||[]).length')
    pg.wait_for_timeout(300)
    r = pg.evaluate(
        """async()=>{const T=__T,D=__H[0],F=T.vanLife(),noms=[...new Set(T.TX().map(t=>T.disp(t)))].filter(n=>n.length>3),f=JSON.stringify(F.facts).toLowerCase(),n0=__H.length;await T.lifeAsk();await T.lifeAsk();
      return{faits:F.facts,fuite:noms.filter(n=>f.includes(n.toLowerCase())||D.toLowerCase().includes(n.toLowerCase())),rev:F.rev&&f.includes(String(Math.round(F.rev/100))),noms:F.names,L:T.S().vIP.L.map(x=>x.t),n:[n0,__H.length],loc:T.lifeFacts().map(x=>x[1])}}"""
    )
    print('\n'.join('     · ' + x for x in r['faits'] + r['L'] + r['loc']))
    ok('vraie vie : faits sans commerçant, ni revenu exact', len(r['faits']) >= 5 and not r['fuite'] and not r['rev'], r)
    ok('vraie vie : nom remis ici, repère ou chiffre inventé jeté', len(r['L']) == 2 and r['noms']['GRAS'] in ' '.join(r['L']) and '[' not in ''.join(r['L']), r)
    ok('vraie vie : pas deux demandes à la suite', r['n'] == [1, 1], r['n'])
    ok('vraie vie : phrases locales propres', not [x for x in r['loc'] if len(x) > 130 or re.search('undefined|NaN|—', x)], r['loc'])
    n = pg.evaluate(
        "async()=>{const T=__T,D=Date.now,o=[];let k=0;Date.now=()=>D()+k*11*6e4;for(k=1;k<8;k++){await T.lifeAsk();o.push(__H.length)}k=0;Date.now=D;return o}"
    )
    ok('Claude recharge quand il ne reste presque rien, quatre fois par jour au plus', n[0] == 2 and n[-1] == 4, n)
    # Toucher longtemps : la phrase doit continuer à parler de cette personne, et de rien de faux
    r = pg.evaluate(
        r"""()=>{const T=__T,S=T.S(),O=S.vannes,out={};S.vIP=null;S.vIA=null;for(const lv of['trash','hard','soft']){S.vannes=lv;S.vq=[];S.vqc=[];const seq=[],own=new Set((p=>[...p.you,...p.mine,...p.punch.filter(x=>!/^(Ptous|Pbref|A|X)/.test(x[0]))])(T.vanPool()).map(x=>x[0].replace(/(\.\d+|\d+)$/,'')));let perso=0;for(let i=0;i<80;i++){seq.push(T.vanHome());if(own.has(S.vq.at(-1).replace(/(\.\d+|\d+)$/,'')))perso++}const fig=seq.map(x=>/\d/.test(x));out[lv]={perso,chiffres:fig.filter(Boolean).length,suite:fig.filter((x,i)=>x&&fig[i-1]).length,moy:seq.join('').length/80,dup:80-new Set(seq).size,bad:seq.filter(x=>x.length>130||/undefined|NaN|\{|—|\.\.(?!\.)/.test(x)),fin:seq.slice(-8)}}S.vannes=O;S.vq=[];S.vqc=[];
      const F=T.tuFacts(T.vanFacts(),T.vanHab()),TX=T.TX(),faux=[];for(const[k,id,o]of F)if(['der','tard','gros','mini','apres'].includes(k)){const t=TX.find(t=>t.id===id);if(!t||T.E.fmt&&0||!o.v.replace(/[^\d,]/g,'').startsWith(String(Math.floor(-t.amt/100))))faux.push([k,o,t&&t.amt])}else if(k==='fid'){const d=new Date();d.setDate(d.getDate()-29);const from=T.E.ymd(d),n=TX.filter(t=>t.amt<0&&T.disp(t)===o.m&&T.E.effDate(t)>=from).length;if(n!==o.n)faux.push([k,o,n])}
      const vides=[];for(const k in T.TU){const[a,b]=T.TU[k].split('\n=\n');if(!b||b.split('\n').some(x=>x.length>110)||a.split('\n').some(x=>x.length>90))vides.push(k)}
      return{...out,n:F.length,faux,vides}}"""
    )
    print('   ', r['n'], 'faits,', {k: r[k]['perso'] for k in ('trash', 'hard', 'soft')}, 'sur 80')
    print('\n'.join('     · ' + x for x in r['trash']['fin']))
    # Une capture doit faire rire quelqu'un qui n'a pas vu le compte : peu de chiffres, jamais deux de suite
    ok('80 touches : courtes, et pas un relevé', all(r[k]['chiffres'] <= (28, 40)[k == 'soft'] and not r[k]['suite'] and r[k]['moy'] <= 80 for k in ('trash', 'hard', 'soft')), {k: [r[k][x] for x in ('chiffres', 'suite', 'moy')] for k in ('trash', 'hard', 'soft')})
    ok('80 touches : ses habitudes choisissent les sujets', all(r[k]['perso'] >= (24, 18)[k == 'soft'] for k in ('trash', 'hard', 'soft')), {k: r[k]['perso'] for k in ('trash', 'hard', 'soft')})
    ok('80 touches : jamais deux fois la même, rien de cassé', all(r[k]['dup'] <= 2 and not r[k]['bad'] for k in ('trash', 'hard', 'soft')), r)
    # En trash et en hard, une phrase gentille au milieu casse le ton choisi
    doux = pg.evaluate(
        "()=>{const T=__T,S=T.S(),O=S.vannes,out={};for(const lv of['trash','hard']){S.vannes=lv;S.vq=[];S.vqc=[];const N=new Map(Object.values(T.vanPool()).flat().map(x=>[x[0],x[2]]));out[lv]=[];for(let i=0;i<80;i++){const t=T.vanHome();if(N.get(S.vq.at(-1))===0)out[lv].push(t)}}S.vannes=O;S.vq=[];S.vqc=[];return out}"
    )
    ok('80 touches en mode clash : aucune phrase gentille', not doux['trash'] and not doux['hard'], doux)
    # Tirées au hasard, les combinaisons trop longues n'échoueraient qu'un essai de temps en temps
    longues = pg.evaluate(
        "()=>__T.GABARITS.flatMap(([,t,...l])=>l.reduce((a,x)=>a.flatMap(w=>x.split('\\n').map(y=>[...w,y])),[[]]).map(w=>t.replace(/\\{(\\w)\\}/g,(x,c)=>w['abc'.indexOf(c)]))).filter(x=>x.length>130)"
    )
    ok('phrases à trous : toutes les combinaisons tiennent', not longues, longues)
    ok('faits précis : vrais montants, vrai nombre de fois', r['n'] >= 5 and not r['faux'] and not r['vides'], [r['n'], r['faux'], r['vides']])
    # Une phrase rangée dans un thème et qui parle d'un autre ne sortirait jamais, ou à côté
    r = pg.evaluate(
        "()=>{const T=__T,P=T.punchParts,bad=[],all=[];for(const k in P)for(const[lv,t]of P[k]){all.push(t);const on={[k]:true,claque:true,dehors:['gras','livraison','resto'].includes(k)};if(!lv||t.length>100||!T.vanFits(t,{on})||(lv===1&&/putain|merde|bordel|abruti|enfoir|\\bcon\\b|connard/i.test(t)))bad.push([k,t])}return{bad,n:all.length,dup:all.length-new Set(all).size}}"
    )
    ok('punchlines : courtes, au bon niveau, dans leur thème', not r['bad'] and not r['dup'] and r['n'] > 300, r)
    r = pg.evaluate(
        "()=>{const F={facts:['Fast-food : 141 € en 30 jours, 8 fois'],names:{GRAS:'Chez Momo'}};return['[GRAS], 8 fois. La friteuse a pleuré.','141 € en 8 fois. Quel talent.','Ta carte fait le mur comme une ado.','8 % de talent, le reste en frites.'].map(t=>__T.lifeText(t,F))}"
    )
    ok('Claude : un relevé récité ou une phrase déplacée = jetée', r == ['Chez Momo, 8 fois. La friteuse a pleuré.', '', '', ''], r)

    # Claude n'écrit le bilan que si la partie a eu une estimation en euros : on rejoue sinon
    def partie(pg):
        for _ in range(8):
            une_partie(pg)
            if pg.evaluate("__T.qz().R.some(r=>r.q.k==='est'&&r.q.unit==='€')"):
                return

    def une_partie(pg):
        pg.evaluate("__T.quizOpen()")
        pg.wait_for_timeout(400)
        while not pg.evaluate("!!__T.qz().end"):
            k = pg.evaluate("__T.qz().q.k")
            if k == 'est':
                pg.click('#qz [data-qz=ok]')
            elif k == 'order':
                for i in range(3):
                    pg.click(f'#qz [data-qi="{i}"]')
            else:
                pg.click('#qz [data-qi="0"]')
            pg.wait_for_selector('#qz .qvd')
            pg.click('#qz [data-qz=next]')
            pg.wait_for_timeout(420)

    partie(pg)
    ok('bilan : attente visible', pg.query_selector('#qzV') is not None)
    pg.wait_for_function("!document.querySelector('#qzV.wait')")
    ok(
        'bilan : la vanne de Claude',
        "ta carte rigole" in pg.inner_text('#qzV'),
        pg.inner_text('#qz'),
    )
    pg.screenshot(path='.tmp/va2.png')
    P = pg.evaluate("__P")
    D = P[0].split('Données : ')[1]
    noms = pg.evaluate("[...new Set(__T.TX().map(t=>__T.disp(t)))]")
    fuite = [n for n in noms if len(n) > 3 and n.lower() in D.lower()]
    ok(
        'Claude ne reçoit ni commerçant, ni libellé, ni solde',
        not fuite and 'CARTE' not in D and 'olde' not in D,
        [fuite, D[:500]],
    )
    r = pg.evaluate("__T.S().vIA.L")
    ok(
        'accueil : vannes de Claude gardées, sans chiffre inventé',
        len(r) == 3 and not any('999' in x for x in r),
        r,
    )
    pg.evaluate("window.__F=true")
    pg.click('#qz [data-qz=again]')
    pg.wait_for_timeout(300)
    partie(pg)
    pg.wait_for_function("!document.querySelector('#qzV.wait')")
    ok(
        'Claude en panne : une vanne locale à la place',
        len(pg.inner_text('#qzV')) > 15 and pg.query_selector('#qzV svg') is None,
    )
    pg.click('#qz [data-qz=x]')
    pg.evaluate("__T.S().vannes='non';__T.render()")
    pg.wait_for_timeout(200)
    n = len(pg.evaluate("__P"))
    partie(pg)
    ok(
        '« Aucune » : plus une seule vanne, aucun appel',
        pg.query_selector('.vanne') is None
        and pg.query_selector('.qia') is None
        and pg.query_selector('.vq') is None
        and len(pg.evaluate("__P")) == n,
    )
    pg.click('#qz [data-qz=x]')
    pg.evaluate("location.hash='#reglages/apparence'")
    pg.wait_for_timeout(400)
    pg.select_option('#sVa', 'soft')
    ok('réglage enregistré', pg.evaluate("__T.S().vannes") == 'soft')
    ok('aucune erreur', not pg.errs, pg.errs)
    # les phrases ne parlent que de ce que la personne fait vraiment
    PROF = r'''(k)=>{const T=__T,X=T.TX(),keep=X.map(t=>[t.cat,t.amt,t.d,t.noTime,t.dOverride]),pose=(t,cat,amt,j,h)=>Object.assign(t,{cat,amt,d:j+'T'+(h||'00:00'),noTime:!h,dOverride:j}),O=T.S().vannes,out=new Set();let last='';
      const reel=['fastfood','livraison','pizza','bar','boite','alcool_mag','vtc','vetements','cafe','boulangerie','resto'],day=n=>{const d=new Date(last+'T12:00');d.setDate(d.getDate()-n);while(d.getDay()%6===0)d.setDate(d.getDate()-1);return d.toLocaleDateString('sv')};
      X.forEach(t=>{const d=T.E.effDate(t);if(d>last)last=d;if(reel.includes(t.cat))t.cat='courses'});
      const D=X.filter(t=>t.cat==='courses'&&t.amt<0);
      if(k==='peu')D.slice(0,2).forEach((t,i)=>pose(t,'fastfood',-500,day(5+i*20),'20:10'));
      if(k==='midi')D.slice(0,24).forEach((t,i)=>pose(t,'fastfood',-990,day(1+i*2),'12:30'));
      if(k==='midiSansHeure')D.slice(0,24).forEach((t,i)=>pose(t,'fastfood',-990,day(1+i*2)));
      if(k==='soir')D.slice(0,24).forEach((t,i)=>pose(t,'livraison',-2490,day(1+i*2),'21:30'));
      const H=T.vanHab(),F=T.vanLife().facts,C=[T.vanFacts().ffN+' fast-food'];
      // Toutes les phrases possibles à ce moment-là, sans attendre qu'elles sortent au hasard
      for(const l of['hard','trash','soft']){T.S().vannes=l;const P=T.vanPool();[P.punch,P.mine,P.fete,P.any,P.life].flat().forEach(x=>out.add(x[1]))}
      T.S().vannes=O;T.S().vq=[];X.forEach((t,i)=>{[t.cat,t.amt,t.d,t.noTime,t.dOverride]=keep[i]});return{L:[...out],C,on:Object.keys(H.on).filter(x=>H.on[x]),F}}'''
    GRAS = r'livreu|livrais|commander|fast.?food|kebab|burger|frite|\bverres?\b|\bbars?\b|alcool|bière|picole|gueule de bois|\bvtc\b|taxi|fringue|sapes|frigo'
    # Une page à part : l'heure y est figée
    pf = page(False)
    FIN = pf.evaluate("__T.TX().map(t=>__T.E.effDate(t)).sort().at(-1)")
    for quand in ['2026-12-25T20:00', '2026-12-28T12:30', '2027-01-01T02:10', '2027-02-14T21:00', '2027-07-14T13:00', '2027-04-01T09:00', '2027-01-07T22:00']:
        pf.clock.set_fixed_time(quand)
        for k in ['peu', 'midi', 'midiSansHeure']:
            r = pf.evaluate(PROF, k)
            bad = [x for x in r['L'] + r['F'] if re.search(GRAS, x, re.I)]
            ok(f'{quand[:10]}, {k} : ni livreur, ni fast-food, ni bar', not bad and len(r['L']) > 30, bad or r)
    pf.clock.set_fixed_time(FIN + 'T22:00')
    r = pf.evaluate(PROF, 'soir')
    fini = pf.evaluate(PROF, 'midi')
    ok('repas du midi en semaine : comptés, mais pas moqués', int(fini['C'][0].split()[0]) >= 3 and 'gras' not in fini['on'], fini)
    ok('livraisons tous les deux soirs : on en parle, et pas de fast-food', any('livr' in x.lower() for x in r['L']) and 'livraison' in r['on'] and 'gras' not in r['on'], r)
    print('     ·', r['on'], r['F'])
    b.close()
print('ÉCHECS', fails)
sys.exit(bool(fails))
