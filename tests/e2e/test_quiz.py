# Devine tes dépenses : réponses justes, pas de fuite, tirage qui apprend, parcours complet. Données synthétiques.
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:500], flush=True)
    if not c:
        fails.append(n)


open('.tmp/tdv.html', 'w').write(
    classique()
    .replace(
        'selWatch();\nboot();',
        "selWatch();window.__T={TX:()=>TX,S:()=>S,qz:()=>QZ,quizData,quizPeriods,quizAll,quizNext,quizScore,quizWeight,quizLeak,quizOpen,quizClose,quizText,quizReact,quizAsk,quizCustom,quizDraw,qFam,quizHome,quizKnow,quizFrom,quizTheme,quizDayPick,quizNews,betSpans,betState,betSettle,betUsual,betNow,betOpen,dkey,addD,parts,quizTicks,GROUPS,CAT,E,isTr,parts,grp,disp,quizReset:()=>{QZ=null}};boot();",
        1,
    )
)


def page(b, w, h, csv, rm=False):
    c = b.new_context(
        viewport={'width': w, 'height': h},
        color_scheme='dark',
        reduced_motion='reduce' if rm else 'no-preference',
    )
    pg = c.new_page()
    pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    pg.add_init_script(
        'setInterval(()=>{const s=document.querySelector("#sheet .onb");if(s)document.querySelector("#sheet [data-close]").click()},100)'
    )
    pg.goto(TMP_URL + '/tdv.html')
    pg.wait_for_timeout(1200)
    pg.click('#demoClear')
    pg.set_input_files('#fileIn', csv)
    pg.wait_for_selector('#commit')
    pg.wait_for_timeout(500)
    pg.click('#commit')
    pg.wait_for_timeout(1500)
    pg.click('#sheet [data-close]')
    pg.wait_for_timeout(500)
    return pg


def rep(pg):
    k = pg.evaluate("__T.qz().q.k")
    if k == 'est':
        pg.click('#qz [data-qz=ok]')
    elif k == 'order':
        for i in range(3):
            pg.click(f'#qz [data-qi="{i}"]')
    else:
        pg.click('#qz [data-qi="0"]')
    pg.wait_for_selector('#qz .qvd')
    return k


LARGE = """()=>{const q=document.getElementById('qz'),W=innerWidth,o=[];if(q.scrollWidth>W+1)o.push('déborde '+q.scrollWidth);q.querySelectorAll('button,h2,.qv,.qres>*').forEach(e=>{const r=e.getBoundingClientRect();if(r.width&&(r.left<-1||r.right>W+1))o.push(e.className+' '+Math.round(r.right))});const f=q.querySelector('.qgo');if(f&&f.getBoundingClientRect().bottom>innerHeight+1)o.push('bouton hors écran');const m=q.querySelector('main');if(!q.classList.contains('end')&&!q.classList.contains('rv')&&m.scrollHeight>m.clientHeight+2)o.push('question coupée '+m.scrollHeight+'/'+m.clientHeight);return o}"""
JAUGE = r"""async()=>{const T=__T,o=[];T.quizOpen();const hl=(ref,real,refT)=>({k:'hl',topic:'g:shopping',key:'hl|x|x',t:'Shopping',ic:'',q:'Plus ou moins ?',ref,real,refT,unit:'€',opts:[{t:'Moins'},{t:'Plus'}],ans:real>ref?1:0,ids:[]});
for(const [a,b,c] of [[2500,3300],[2500,2400],[2500,2510],[1000000,1234500,'Le week-end du 12 décembre'],[50000,400]]){T.qz().q=hl(a,b,c);T.qz().done=null;T.quizDraw();document.querySelector('#qz [data-qi="0"]').click();await new Promise(f=>setTimeout(f,1500));const z=document.querySelector('#qz .qst.g'),R=e=>e.getBoundingClientRect(),g=R(z),bar=R(z.querySelector('.col')),m=R(z.querySelector('.col b')),l=R(z.querySelector('.ln span')),n=R(z.querySelector('.ln'));
if(l.right>bar.left)o.push([a,b,'repère sur la barre']);if(m.top<bar.top||m.bottom>g.bottom+1||m.left<bar.left||m.right>bar.right)o.push([a,b,'montant hors de la barre']);if(Math.abs(a-b)>a*.03&&(bar.top<n.bottom-1)!==(b>a))o.push([a,b,'mauvais côté du trait']);if(l.top<g.top)o.push([a,b,'repère coupé']);if(z.querySelector('.ln').compareDocumentPosition(z.querySelector('.col'))!==4)o.push('trait devant');if(b===3300&&!document.querySelector('#qz .qres p').textContent.replace(/\s/g,' ').includes('8 € de plus'))o.push('écart')}
T.quizClose();T.quizReset();return o}"""
ALLFIT = r"""()=>{const T=__T,o=[];T.quizOpen();const X=T.quizData(),P=T.quizPeriods(X),seen={};let n=0;
for(const c of T.quizAll(X,P)){const k=c.key.split('|').slice(0,2).join('|');if((seen[k]=(seen[k]||0)+1)>30)continue;const z=c.make();if(!z)continue;n++;T.qz().q=z;T.qz().done=null;T.quizDraw();const m=document.querySelector('#qz main');if(m.scrollHeight>m.clientHeight+2)o.push([m.scrollHeight-m.clientHeight,z.k,z.t,z.q])}
T.quizClose();T.quizReset();return [n,o.slice(0,5)]}"""
with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    pg = page(b, 390, 844, 'tests/fixtures/riche.csv')
    # vérité recalculée à part, directement depuis les opérations
    r = pg.evaluate(
        r"""()=>{const T=__T,X=T.quizData(),P=T.quizPeriods(X),C=T.quizAll(X,P),bad=[],kinds={},names={};for(const g in T.GROUPS)names[T.GROUPS[g][0]]=['g',g];for(const c in T.CAT)if(!names[T.CAT[c].n])names[T.CAT[c].n]=['c',c];
      const raw=(p,f)=>{let s=0;const ids=new Set();T.TX().forEach(t=>{const d=T.E.effDate(t);if(t.amt>=0||T.isTr(t.cat)||d<p.from||d>=p.to)return;T.parts(t).forEach(x=>{if(x.v<0&&!T.isTr(x.c)&&f(t,x)){s-=x.v;ids.add(t.id)}})});return[s,ids.size]};
      let n=0,leak=0,near=0;C.forEach(c=>{const q=c.make();if(!q)return;kinds[q.k]=(kinds[q.k]||0)+1;const lab=c.key.split('|').pop(),p=P.find(x=>x.lab===lab);
        if(!q.x&&(q.k==='est'||q.k==='hl')&&p&&q.t!=='Tes soirées'){const w=names[q.t],[s,k]=raw(p,(t,x)=>q.t==='Toutes tes dépenses'||(c.topic[0]==='m'?T.disp(t)===q.t:w[0]==='g'?T.grp(x.c)===w[1]:x.c===w[1]));const v=q.unit==='%'?Math.round(s/p.tot*100):q.unit==='fois'?k:s;n++;if(v!==q.real)bad.push([c.key,q.real,v])}
        if(q.k==='hl'&&(q.real>q.ref?1:0)!==q.ans)bad.push(['hl',c.key]);if(q.k==='duel'||q.k==='qcm'){if(!q.x&&q.opts[q.ans].v!==Math.max(...q.opts.map(o=>o.v)))bad.push(['choix',c.key]);if(new Set(q.opts.map(o=>o.t)).size!==q.opts.length)bad.push(['double',c.key])}
        if(q.k==='order'){const o=q.opts.slice().sort((a,b)=>a.r-b.r);if(!(o[0].v>o[1].v&&o[1].v>o[2].v))bad.push(['ordre',c.key])}
        if(/undefined|NaN|null|À classer/.test(JSON.stringify([q.q,q.t,q.sub,q.big,...(q.opts||[]).map(o=>o.t)].filter(x=>x!==undefined))))bad.push(['texte',c.key,q.q])});return{n,bad:bad.slice(0,8),nb:bad.length,kinds,tot:C.length}}"""
    )
    ok(
        f"{r['tot']} questions possibles, réponses recalculées à part : toutes justes",
        r['nb'] == 0 and r['n'] > 40,
        r,
    )
    ok('les huit types de questions existent', len(r['kinds']) == 8, r['kinds'])
    r = pg.evaluate(
        r"""()=>{const T=__T,X=T.quizData(),P=T.quizPeriods(X),C=T.quizAll(X,P),bad=[],fam={};
      const names=(p,n)=>X.filter(x=>x.d>=p.from&&x.d<p.to&&x.name===n),ids=L=>new Set(L.map(x=>x.id)).size,sum=L=>L.reduce((a,x)=>a+x.v,0);
      C.forEach(c=>{const q=c.make();if(!q||!q.x)return;const f=T.qFam(c.key),p=P.find(p=>p.lab===c.key.split('|').pop());fam[f]=(fam[f]||0)+1;const L=p?X.filter(x=>x.d>=p.from&&x.d<p.to):X,A=q.opts?.[q.ans],no=m=>bad.push([c.key,q.q,m]);
        if(f==='qcm|intrus'&&(names(p,A.t).length||q.opts.some((o,i)=>i!==q.ans&&!names(p,o.t).length)))no('intrus');
        if(f==='qcm|often'&&q.opts.some((o,i)=>i!==q.ans&&ids(names(p,o.t))>=ids(names(p,A.t))))no('souvent');
        if(f==='qui|qui'&&!q.clues[0][1].includes(' '+ids(names(p,A.t))+' '))no('qui');
        if(f==='vf|pass'){const n=+q.q.match(/plus de (\d+) fois/)[1];if((ids(names(p,q.t))>n)!==(q.ans===0))no('passages')}
        if(f==='vf|night'&&L.some(x=>x.h!=null&&x.h<5)!==(q.ans===0))no('nuit');
        if(f==='est|zero'){const d=(Date.parse(p.to)-Date.parse(p.from))/864e5,o=new Set(L.map(x=>x.d)).size;if(Math.round(d)-o!==q.real)no('jours '+d+' '+o)}
        if(f==='est|places'&&new Set(L.map(x=>x.name).filter(Boolean)).size!==q.real)no('endroits');
        if((f==='qcm|day'||f==='est|maxd')){const D={};L.forEach(x=>D[x.d]=(D[x.d]||0)+x.v);if(Math.max(...Object.values(D))!==(q.real??A.v))no('jour')}
        if(f==='duel|old'){const m=n=>X.filter(x=>x.name===n).map(x=>x.d).sort()[0];if(!(m(A.t)<m(q.opts[1-q.ans].t)))no('premier')}
        if(q.k==='hl'&&(q.real>q.ref)!==(q.ans===1))no('sens');
      });return{fam,bad}}"""
    )
    print('   ', r['fam'])
    ok('nouvelles questions : réponses recalculées à part, toutes justes', not r['bad'], r['bad'][:6])
    ok('nouvelles questions : au moins dix genres', len(r['fam']) >= 10, r['fam'])
    r = pg.evaluate(
        r"""async()=>{const T=__T,q={k:'est',topic:'g:bouffe',t:'Alimentation',q:"T'as dépensé combien en novembre ?",lab:'en novembre',real:12300,unit:'€'},h={...q,k:'hl',q:'Plus ou moins de 140 € en novembre ?'},t=T.quizText;
      return{bon:t('Entre les frites et la sauce, combien en novembre ?',q),fuite:t('123 € de frites, combien en novembre ?',q),mois:t('Entre les frites et la sauce, combien ?',q),sens:t('Tu regrettes tes frites en novembre ?',q),hl:t('Ta faim en novembre, plus ou moins de 140 € ?',h),ref:t('Ta faim en novembre, plus ou moins de 150 € ?',h),dir:T.quizReact("T'étais trop bas, comme toujours.",q),re:T.quizReact('La friteuse se souvient de tout.',q)}}"""
    )
    ok(
        'texte de Claude : gardé si le sens, la période et le repère y sont, sinon jeté',
        r['bon'] and r['hl'] and r['re'] and not any(r[k] for k in ('fuite', 'mois', 'sens', 'ref', 'dir')),
        r,
    )
    r = pg.evaluate(
        """()=>{const s=__T.quizScore,e=(real,a,unit='€')=>s({k:'est',real,unit},a);return[e(10000,10000),e(10000,11000),e(10000,20000),e(10000,5000),e(10000,30000),e(10000,0),e(1000,1050),e(3,4,'fois'),e(40,43,'%'),s({k:'order'},1)]}"""
    )
    ok(
        'points : pile = 100, 10 % ≈ 91, ×2 et ÷2 pareil, ×3 = 0',
        r[0] == 100
        and 88 <= r[1] <= 93
        and r[2] == r[3]
        and 30 < r[2] < 45
        and r[4] == 0
        and r[5] == 0
        and r[6] == 100
        and r[7] >= 70
        and r[8] == 85
        and r[9] == 25,
        r,
    )
    r = pg.evaluate(
        """()=>{const T=__T,X=T.quizData(),C=T.quizAll(X,T.quizPeriods(X)),S=T.S();let rep=0,lk=0,dup=0;const W={},game=()=>{const st={C,i:0,R:[],keys:new Set(),topics:new Set(),seen:new Set()},o=[];for(;st.i<8;st.i++){const b=new Set(st.seen),q=T.quizNext(st);if(!q)break;if(T.quizLeak(q,{seen:b}))lk++;o.push(q)}return o};
      const c0=t=>{let n=0;for(let i=0;i<60;i++)n+=game().filter(q=>q.topic===t).length;return n};for(let i=0;i<30;i++){const g=game();if(g.length!==8)rep++;if(new Set(g.map(q=>q.key)).size!==g.length)dup++}
      const t='g:'+T.TX().map(x=>T.grp(x.cat)).filter(g=>g==='restauration'||g==='shopping'||g==='transport')[0];const at=Date.now()-3*864e5;S.qk={[t]:{n:3,s:98,b:0,at}};const su=c0(t);S.qk={[t]:{n:3,s:5,b:0,at}};const mal=c0(t);S.qk={};return{rep,lk,dup,su,mal,t}}"""
    )
    ok('8 questions par partie, jamais la même deux fois', r['rep'] == 0 and r['dup'] == 0, r)
    ok('aucune question ne porte sur un montant déjà dévoilé dans la partie', r['lk'] == 0, r)
    ok('un sujet mal connu revient plus souvent qu\'un sujet maîtrisé', r['mal'] > r['su'] * 1.4, r)
    r = pg.evaluate(
        """()=>{const T=__T,X=T.quizData(),C=T.quizAll(X,T.quizPeriods(X)),N=new Set(X.map(x=>x.name).filter(Boolean)),bad=[];let n=0;for(let i=0;i<40;i++){const st={C,i:0,R:[],keys:new Set(),topics:new Set(),seen:new Set()},Q=[];for(;st.i<8;st.i++){const q=T.quizNext(st);if(q)Q.push(q)}st.i=-1;st.Q=Q;T.quizAsk(st).forEach(({q})=>{n++;if(q.topic[0]==='m'||N.has(q.t))bad.push([q.topic,q.t])})}return{n,bad}}"""
    )
    ok('Claude ne reçoit jamais un nom de commerçant', r['n'] > 20 and not r['bad'], r)
    # parcours réel
    pg.evaluate("__T.S().quiz=[{at:1,s:20}];__T.quizReset()")
    pg.evaluate("location.hash='#plus'")
    pg.wait_for_timeout(400)
    pg.click('[data-act=quiz]')
    pg.click('#qz.hub [data-qz=play]')
    pg.wait_for_selector('#qz .qseg')
    W = []
    K = []
    for i in range(8):
        pg.wait_for_timeout(500)
        st = pg.evaluate(
            """()=>{const q=__T.qz().q,h=document.getElementById('qz').innerHTML;return{k:q.k,val:document.getElementById('qzI')?.value,real:q.real,nums:q.k==='est'?0:(q.opts||[]).filter(o=>o.v>9999&&h.includes(Math.round(o.v/100).toLocaleString('fr-FR')+'\u00a0€')).length}}"""
        )
        K.append(st['k'])
        if st['nums']:
            W.append(['réponse visible', st])
        W += pg.evaluate(LARGE)
        rep(pg)
        pg.wait_for_timeout(500)
        W += pg.evaluate(LARGE)
        pg.click('#qz [data-qz=next]')
    ok('partie entière à 390 px : rien ne déborde, la réponse n\'est pas visible avant', not W, W)
    ok('la partie est tirée d\'avance', pg.evaluate("__T.qz().Q.length===8"))
    ok('au moins 5 types dans une partie', len(set(K)) >= 5, K)
    pg.wait_for_selector('#qz .qsc')
    r = pg.evaluate(
        "()=>[__T.S().quiz.length,document.querySelectorAll('#qz .qrec>li').length,Object.keys(__T.S().qk).length,document.querySelector('#qz .qsc span').textContent]"
    )
    ok(
        'bilan : 8 lignes, score gardé, sujets retenus',
        r[0] == 2 and r[1] == 8 and r[2] >= 5 and len(r[3]) > 4,
        r,
    )
    d = pg.query_selector('#qz .qrec summary')
    d and d.click()
    pg.wait_for_timeout(200)
    ok(
        'bilan : les opérations s\'ouvrent',
        pg.evaluate("!!document.querySelector('#qz details[open] .qops li')"),
    )
    ok('bilan sans débordement', not pg.evaluate(LARGE), pg.evaluate(LARGE))
    pg.click('#qz [data-qz=again]')
    pg.wait_for_timeout(500)
    ok(
        'rejouer',
        pg.evaluate("__T.qz().i===0&&!document.querySelector('#qz').classList.contains('end')"),
    )
    # fermer puis rouvrir au même endroit
    rep(pg)
    pg.click('#qz [data-qz=x]')
    ok('la croix ramène d\'abord à l\'accueil du jeu', pg.query_selector('#qz.hub') is not None)
    pg.click('#qz [data-qz=x]')
    pg.wait_for_timeout(200)
    ok(
        'fermer rend la page',
        pg.evaluate(
            "document.getElementById('qz').hidden&&!document.getElementById('app').inert&&document.body.style.overflow===''"
        ),
    )
    pg.click('[data-act=quiz]')
    ok('partie en cours : reprendre', 'Reprendre' in pg.inner_text('#qz footer'))
    pg.click('#qz [data-qz=play]')
    pg.wait_for_timeout(400)
    ok(
        'rouvrir reprend à la question suivante',
        pg.evaluate("__T.qz().i===1&&__T.qz().R.length===1&&!document.querySelector('#qz .qvd')"),
    )
    # règle, saisie au clavier
    while pg.evaluate("__T.qz().q.k") != 'est' or pg.evaluate("__T.qz().q.unit") != '€':
        rep(pg)
        pg.click('#qz [data-qz=next]')
        pg.wait_for_timeout(450)
        if pg.evaluate("!!__T.qz().end"):
            pg.click('#qz [data-qz=again]')
            pg.wait_for_timeout(450)
    pg.evaluate("(()=>{const q=__T.qz();q.q={k:'est',topic:'x',key:'x|x',t:'Test',ic:'',q:'Combien ?',real:4200,unit:'€',ids:[]};q.done=null;__T.quizDraw()})()")
    pg.evaluate("document.getElementById('qzR').scrollLeft+=12*7")
    pg.wait_for_timeout(400)
    r = pg.evaluate("[__T.qz().val,document.getElementById('qzI').value]")
    ok('faire glisser la règle change le montant', r[0] == 3700 and r[1] == '37', r)
    pg.focus('#qzR')
    pg.keyboard.press('ArrowRight')
    pg.wait_for_timeout(700)
    r = pg.evaluate("__T.qz().val")
    ok('flèches du clavier', r == 3800, r)
    pg.click('#qzI')
    pg.keyboard.type('1234')
    pg.wait_for_timeout(300)
    pg.keyboard.press('Enter')
    pg.wait_for_timeout(300)
    r = pg.evaluate("[__T.qz().val,document.getElementById('qzI').value.replace(/\\s/g,' ')]")
    ok('montant tapé gardé exact', r[0] == 123400 and r[1] == '1 234', r)
    pg.click('#qz [data-qz=ok]')
    pg.wait_for_selector('#qz .qvd')
    r = pg.evaluate(
        "[document.getElementById('qzI').value.replace(/\\s/g,''),String(Math.round(__T.qz().q.real/100)),__T.qz().done.a]"
    )
    ok('la règle finit sur le vrai montant', r[0] == r[1] and r[2] == 123400, r)
    pg.keyboard.press('Escape')
    pg.keyboard.press('Escape')
    pg.wait_for_timeout(200)
    ok('Échap ferme', pg.evaluate("document.getElementById('qz').hidden"))
    r = pg.evaluate(JAUGE)
    ok('jauge : montant dans la barre, repère à côté, bon côté du trait', not r, r)
    ok('aucune erreur', not pg.errs, pg.errs)
    # petits écrans, ordinateur, animations réduites, peu d'achats
    for w, h, csv, rm in (
        (320, 568, 'tests/fixtures/riche.csv', False),
        (1280, 800, 'tests/fixtures/riche.csv', True),
        (390, 664, 'tests/fixtures/mini.csv', True),
    ):
        q = page(b, w, h, csv, rm)
        if w == 320:
            r = q.evaluate(JAUGE)
            ok('jauge à 320 px', not r, r)
            # Le tirage est au hasard : chaque sorte de question est mesurée, pas seulement une partie
            r = q.evaluate(ALLFIT)
            ok('320×568 : toutes les questions tiennent', r[0] > 300 and not r[1], r)
        q.evaluate("__T.quizOpen()")
        W = []
        n = 0
        if q.evaluate("!__T.qz()"):
            ok(
                f'{w}×{h} : trop peu d\'achats, message clair',
                csv.endswith('mini.csv') and 'Pas encore' in q.inner_text('body'),
            )
            continue
        while n < 9 and not q.evaluate("!!__T.qz().end"):
            q.wait_for_timeout(420)
            W += q.evaluate(LARGE)
            rep(q)
            q.wait_for_timeout(100)
            W += q.evaluate(LARGE)
            q.click('#qz [data-qz=next]')
            n += 1
        q.wait_for_timeout(300)
        W += q.evaluate(LARGE)
        ok(
            f'{w}×{h} : partie complète ({n} questions), rien ne déborde',
            not W and not q.errs,
            [W, q.errs],
        )
    b.close()
print('ÉCHECS', fails)
sys.exit(bool(fails))
