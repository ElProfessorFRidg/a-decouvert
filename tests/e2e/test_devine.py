# L'accueil de Devine, la question du jour et le pari. Données synthétiques, dates relatives à aujourd'hui.
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:500], flush=True)
    if not c:
        fails.append(n)


open('.tmp/tdh.html', 'w').write(
    classique().replace('selWatch();\nboot();', 'window.__t=x=>eval(x);selWatch();boot();', 1)
)
SEED = r"""(()=>{const out=[],now=new Date(),A=(k,l,s,e)=>{const d=dkey(addD(now,-k));out.push({id:'t'+out.length,src:'import',bd:d,d,noTime:true,lbl:l,sug:s,amt:-e,prov:[]})};
for(let k=0;k<120;k++){A(k,'CARTE LIDL MARCQ','Lidl',900+k%7*100);if(k%3===0)A(k,'CARTE MCDONALDS LILLE',"McDonald's",1100);if(k%5===0)A(k,'CARTE LE GAMBRINUS LILLE','Le Gambrinus',1800);if(k%9===0)A(k,'CARTE ZARA LILLE','Zara',3000)}
S.onb=1;S.onbSteps=ONB_STEPS.slice();S.wiped=true;demo=false;TX=out.map(t=>classify(t));reindex();closeSheet(true);render();return TX.length})()"""
WIDE = """()=>{const q=document.getElementById('qz'),W=innerWidth,o=[];q.querySelectorAll('button,h2,.qv,select+div,.qcc').forEach(e=>{const r=e.getBoundingClientRect();if(r.width&&(r.left<-1||r.right>W+1))o.push(e.className+' '+Math.round(r.right))});const f=q.querySelector('.qgo');if(f&&f.getBoundingClientRect().bottom>innerHeight+1)o.push('bouton hors écran');return o}"""


def page(b, w=390, h=844):
    c = b.new_context(viewport={'width': w, 'height': h}, color_scheme='dark', reduced_motion='reduce')
    pg = c.new_page()
    pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    pg.goto(TMP_URL + '/tdh.html')
    pg.wait_for_function("!!window.__t")
    pg.wait_for_timeout(700)
    pg.T = lambda x: pg.evaluate('x=>window.__t(x)', x)
    pg.T(SEED)
    return pg


with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    pg = page(b)
    T = pg.T
    ok('accueil : la question du jour est proposée', 'Question du jour' in pg.inner_text('.qzc'))
    r = T("(()=>{const K=quizKnow();return[K.all,K.n,K.T.length]})()")
    ok('rien de joué : 0 %, tous les thèmes à deviner', r[0] == 0 and r[1] == 0 and r[2] >= 3, r)

    # question du jour
    pg.click('.qzc')
    pg.wait_for_selector('#qz [data-qz=ok]')
    r = T("[QZ.N,QZ.Q.length,QZ.q.k,QZ.q.unit]")
    ok('une seule question, un montant', r == [1, 1, 'est', '€'], r)
    pg.click('#qz [data-qz=ok]')
    pg.wait_for_selector('#qz .qvd')
    pg.click('#qz [data-qz=next]')
    r = T("[S.qday.d===dkey(new Date()),S.qday.n,(S.quiz||[]).length,S.qh.length,QZ]")
    ok("la réponse compte pour aujourd'hui, pas comme une partie", r == [True, 1, 0, 1, None], r)
    ok("la question finie, c'est fini : retour à l'accueil", not pg.is_visible('#qz') and T('view') == 'accueil' and not T("document.querySelector('#app').inert"))
    ok("et l'accueil ne la repropose pas", not pg.query_selector('.qzc'))
    T('quizHome()')
    ok('sur le jeu non plus', pg.query_selector('#qz.hub .day') and pg.query_selector('#qz.hub .day[data-qz]') is None)
    r = T(
        "(()=>{const D=k=>dkey(addD(new Date(),-k)),o=S.qday,f=d=>{S.qday={d,p:5,n:4};quizDayDone(9);return S.qday.n};const r=[f(D(1)),f(D(2)),f(D(0))];S.qday=o;return r})()"
    )
    ok("série : +1 le lendemain, repart à 1 après un trou, une fois par jour", r == [5, 1, 4], r)
    r = T("(()=>{const X=quizData(),C=quizDayPick(quizAll(X,quizPeriods(X)));return[C.length,C.every(c=>/^est\\|(tot|g|c)\\|/.test(c.key)),C.some(c=>/\\|hier$/.test(c.key))]})()")
    ok('question du jour : que des montants, et hier en fait partie', r[0] > 10 and r[1] and r[2], r)

    # la règle ne trahit rien
    r = T(
        "(()=>{const X=quizData(),M={};let bad=0;quizAll(X,quizPeriods(X)).forEach(c=>{const q=c.make();if(!q||q.k!=='est'||q.unit!=='€')return;const k=[(q.topic||c.topic)==='tot'?'tot':c.topic.slice(0,2),q.days],v=quizFrom(c.topic,q.days);if((M[k]??=v)!==v)bad++});return[bad,Object.keys(M).length]})()"
    )
    ok('la règle démarre selon la durée et le sujet, jamais selon la réponse', r[0] == 0 and r[1] > 5, r)

    # partie sur un thème
    pg.click('#qz [data-qt=bouffe]')
    r = T("[QZ.g,QZ.Q.length,QZ.Q.every(q=>quizTheme(q.topic,quizKnow().who)==='bouffe')]")
    ok('partie sur un thème : cinq questions, toutes dessus', r == ['bouffe', 5, True], r)
    k0 = T("quizKnow().all")
    for _ in range(5):
        if T("QZ.q.k") == 'est':
            pg.click('#qz #qzI')
            pg.keyboard.type(str(T("Math.max(1,Math.round(QZ.q.real/(QZ.q.unit==='€'?100:1)))")))
            pg.keyboard.press('Enter')
            pg.click('#qz [data-qz=ok]')
        else:
            T("quizAnswer(QZ.q.k==='order'?3:QZ.q.ans)")
        pg.wait_for_selector('#qz .qvd')
        pg.click('#qz [data-qz=next]')
    pg.wait_for_selector('#qz .qsc')
    r = T("[S.quiz.at(-1),quizKnow().all]")
    ok('tout juste : score 100 et connaissance en hausse', r[0]['s'] >= 99 and r[0]['g'] == 'bouffe' and r[1] > k0, [r, k0])
    ok('le bilan le dit', 'Tu connais' in pg.inner_text('.qup') and '+' in pg.inner_text('.qup'))
    pg.click('#qz .qrec summary')
    pg.click('#qz details[open] [data-qop]')
    pg.wait_for_timeout(500)
    ok("une opération du bilan s'ouvre", T("$('qz').hidden&&!!detId"))
    T("closeDetail?.()") if T("typeof closeDetail==='function'") else None

    # périodes de pari, chaque jour de l'année
    r = T(
        r"""(()=>{const bad=[],RD=Date;let d=new RD(2027,0,1,12);const old=[S.pmode,S.startDay];
      for(const sd of [1,15,31]){S.startDay=sd;for(let i=0;i<366;i++){const at=new RD(2027,0,1+i,12);Date=class extends RD{constructor(...a){a.length?super(...a):super(at.getTime())}static now(){return at.getTime()}};
        try{const P=betSpans(new Date()),t=dkey(at);if(new Set(P.map(p=>p.id)).size!==P.length||P.length<2)bad.push([t,'liste']);P.forEach(p=>{const n=E.dayDiff(p.to,p.from);if(p.from<t||n<2||n>31||p.id==='we'&&E.pYMD(p.to).getDay()!==1)bad.push([t,p.id,p.from,p.to])})}finally{Date=RD}}}
      [S.pmode,S.startDay]=old;return bad.slice(0,4)})()"""
    )
    ok('périodes de pari valides tous les jours de l\'année', not r, r)

    # poser, suivre, trancher
    T("quizHome()")
    pg.click('#qz [data-qz=bet]')
    pg.wait_for_selector('#qz #qzR')
    ok('pari sans débordement', not pg.evaluate(WIDE), pg.evaluate(WIDE))
    pg.click('#qz #qzI')
    pg.keyboard.type('45')
    pg.keyboard.press('Enter')
    pg.click('#qz [data-qz=betok]')
    r = T("[S.paris.length,S.paris[0].v,$('qz').textContent.includes(\"D'habitude\")]")
    ok("pari gardé, l'habitude n'arrive qu'après", r == [1, 4500, True], r)
    pg.click('#qz [data-qz=hub]')
    pg.click('#qz [data-qz=bet]')
    ok('un pari en cours se rouvre au lieu d\'un nouveau', 'ton pari' in pg.inner_text('#qz'))
    pg.click('#qz [data-qz=betx]')
    ok('abandonner le retire', T("S.paris.length") == 0)
    pg.click('#toast button')
    ok('annuler le remet', T("S.paris.length") == 1)
    r = T(
        r"""(()=>{const D=k=>dkey(addD(new Date(),k)),out=[],mk=(g,a,b,v)=>({id:'z'+a+g,at:1,g,from:D(a),to:D(b),v}),truth=(g,a,b)=>TX.filter(t=>t.bd>=D(a)&&t.bd<D(b)&&(g==='tot'||grp(t.cat)===g)).reduce((s,t)=>s-t.amt,0);
      out.push(betState(mk('tot',2,5,100)).k==='avenir',betState(mk('tot',-1,3,100)).k==='cours');
      for(const g of ['tot','bouffe','soiree']){const b=mk(g,-8,-1,5000);S.paris=[b];betSettle();out.push(b.done?.real===truth(g,-8,-1))}
      const keep=TX;TX=TX.filter(t=>t.bd<D(-4));reindex();const w=mk('tot',-8,-1,5000);S.paris=[w];betSettle();out.push(betState(w).k==='attente'&&!w.done);TX=keep;reindex();return out})()"""
    )
    ok('états du pari, total recompté à part, rien de tranché avant le relevé', all(r), r)
    T("S.paris=[{id:'f',at:1,g:'bouffe',from:dkey(addD(new Date(),-8)),to:dkey(addD(new Date(),-1)),v:2000}];quizClose();render()")
    ok('accueil : pari fini annoncé', 'Ton pari est fini' in pg.inner_text('.qzc'))
    pg.click('.qzc')
    ok('résultat affiché, puis classé', 'de plus que ton pari' in pg.inner_text('#qz') and T("!!S.paris[0].seen&&!betNow()"))
    r = pg.evaluate("()=>{const a=document.querySelector('#qz .col b').getBoundingClientRect(),g=document.querySelector('#qz .qst').getBoundingClientRect();return a.top>=g.top}")
    ok('montant lisible même très au-dessus du pari', r)
    T("quizClose();S.qhome='non';render()")
    ok("masqué dans Réglages : plus rien sur l'accueil", pg.query_selector('.qzc') is None)
    r = T(
        "(()=>{const o=E.checkBackup({app:'budget-perso',TX:[],S:{v:2,paris:[{id:'a',at:1,v:'x'},{id:'b',at:1,v:5,g:'tot',from:'2027-01-01',to:'2027-01-04'}],qh:[{id:'q'}],qday:{d:'<b>',p:1,n:1}}},DEF).S;return[o.paris.length,o.qh.length,o.qday===undefined]})()"
    )
    ok('sauvegarde abîmée : paris et réponses invalides écartés', r == [1, 0, True], r)
    ok('aucune erreur', not pg.errs, pg.errs)
    for w, h in ((320, 568), (1280, 800)):
        q = page(b, w, h)
        W = []
        for step in ("quizHome()", "betOpen('soiree',true)", "$('qz').querySelector('[data-qz=betok]').click()", "betOpen()"):
            q.T(step)
            q.wait_for_timeout(250)
            W += q.evaluate(WIDE)
        ok(f'{w}×{h} : accueil et pari tiennent', not W and not q.errs, [W, q.errs])
    b.close()
print('ÉCHECS', fails)
sys.exit(bool(fails))
