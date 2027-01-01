# Tous les écrans avec un compte rempli : rien de coupé, tout se touche, tout a un nom. Données inventées.
import re
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, classique, plein_mois

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:700], flush=True)
    if not c:
        fails.append(n)


open('.tmp/acces.html', 'w').write(classique().replace('selWatch();\nboot();', 'selWatch();window.__T=x=>eval(x);\nboot();', 1))
SEED = r"""(async()=>{const T=x=>window.__T(x);const L=[];let id=0;
const day=n=>{const d=new Date();d.setDate(d.getDate()-n);const p=x=>String(x).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())};
const add=(n,l,c,a)=>L.push({id:'a'+(++id),d:day(n)+'T12:0'+(id%10),bd:day(n),lbl:l,cat:c,amt:-a,conf:c==='a_classer'?0:1});
for(let n=0;n<100;n++){if(n%3===0)add(n,'KFC LILLE','fastfood',900+n*7%500);if(n%4===0)add(n,'LE COMPTOIR DES HALLES','a_classer',800+n);if(n%5===0)add(n,'CARREFOUR CITY','courses',1600+n);if(n%9===0)add(n,'BOULANGERIE LOUISE','boulangerie',320)}
add(1,'GRAND PALAIS DES SPORTS ET DES EXPOSITIONS DE LILLE','sorties',3400);add(1,'FNAC LILLE','tech',129990);add(2,'RETRAIT DAB 24/12/26 LILLE','retrait',4000);
for(let m=0;m<4;m++){add(m*30+3,'NETFLIX.COM','abo_video',1399+(m?0:200));L.push({id:'p'+m,d:day(m*30+9)+'T09:00',bd:day(m*30+9),lbl:'VIREMENT SALAIRE BOULOT',cat:'rev_job',amt:92000,conf:1})}
window.__L=L;T('demo=false;onbShown=true;S.wiped=true;S.bal={amt:3000,at:dkey(new Date())};closeSheet(true)');T('TX=window.__L.sort((a,b)=>a.d<b.d?1:-1);reindex()');await T('save(true)');T('render()')})()"""
# Le doigt compte la marge invisible d'un bouton, pas sa seule pastille
CHECK = r"""()=>{const root=document.querySelector('main:not([hidden])'),out=[],see=e=>e.checkVisibility({opacityProperty:true,visibilityProperty:true})&&e.getClientRects().length;
for(const e of root.querySelectorAll('*')){if(e.closest('svg')||e.closest('.sr')||!see(e))continue;const s=getComputedStyle(e),r=e.getBoundingClientRect(),t=(e.innerText||e.value||'').trim().replace(/\s+/g,' ').slice(0,40);
if([...e.childNodes].some(n=>n.nodeType===3&&n.data.trim())){if(e.scrollWidth>e.clientWidth+1&&!['visible','auto','scroll'].includes(s.overflowX))out.push(['coupé',t]);if(/\bNaN\b|undefined|\[object|Infinity/.test(t))out.push(['valeur',t])}
if(!e.matches('button,a[href],input,select,textarea,summary,[role=button]')||e.disabled)continue;
if(!(e.getAttribute('aria-label')||e.innerText||e.title||[...e.labels||[]].map(l=>l.innerText).join('')).trim())out.push(['sans nom',e.outerHTML.slice(0,80)]);
if(e.closest('label')||e.type==='checkbox'||(e.tagName==='A'&&s.display==='inline'))continue;
const a=getComputedStyle(e,'::after'),x=a.content!=='none'&&a.position==='absolute'?-(parseFloat(a.top)+parseFloat(a.bottom))||0:0;
if(r.height+Math.max(0,x)<43.5)out.push(['trop petit',t,Math.round(r.height)])}
return out}"""
ROUTES = ['accueil', 'operations', 'trier', 'analyse', 'analyse:comparer', 'analyse:habitudes', 'analyse:projection', 'calendrier', 'abonnements', 'budgets', 'imports', 'plus', 'jepeux', 'demande', 'sortie', 'boulot', 'dettes']

with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    errs = []

    def page(**k):
        g = plein_mois(b.new_context(has_touch=True, locale='fr-FR', **k).new_page())
        g.on('pageerror', lambda e: errs.append(str(e)))
        g.goto(TMP_URL + '/acces.html')
        g.wait_for_function("window.__T&&!document.getElementById('boot')")
        g.wait_for_timeout(300)
        g.evaluate(SEED)
        g.wait_for_timeout(500)
        g.evaluate("window.__T('closeSheet(true)')")
        return g

    pg = page(viewport={'width': 390, 'height': 844})
    W = pg.wait_for_timeout
    T = lambda x: pg.evaluate('x=>__T(x)', x)
    norm = lambda s: re.sub(r'[\s\u00a0\u202f]+', ' ', s)

    def go(g, r):
        u, _, tab = r.partition(':')
        g.evaluate("x=>{__T('closeSheet(true)');location.hash='#'+x}", u)
        g.wait_for_timeout(230)
        if tab:
            g.evaluate("x=>document.querySelector('[data-anat=\"'+x+'\"]').click()", tab)
            g.wait_for_timeout(150)

    for w in (390, 320):
        pg.set_viewport_size({'width': w, 'height': 844})
        bad = {}
        for r in ROUTES + ['reglages/' + x for x in T("SET_PARTS.flat().map(p=>p[0])")]:
            go(pg, r)
            o = pg.evaluate(CHECK)
            if o:
                bad[r] = o[:4]
        ok(f'{w} px : rien de coupé, tout a un nom et se touche', not bad, bad)
    pg.set_viewport_size({'width': 390, 'height': 844})

    go(pg, 'accueil')
    T("S.home='avant';render()")
    pg.evaluate("()=>document.getElementById('daily').scrollIntoView({block:'center'})")
    W(900)
    g = pg.evaluate("()=>{const h=[...document.querySelectorAll('#daily .b')].map(e=>e.getBBox().height).filter(x=>x>0).sort((a,b)=>b-a);return{h,t:document.getElementById('daily').innerText}}")
    ok('un gros achat est chiffré et ne tasse pas les autres jours', re.search(r'1.?3\d\d', norm(g['t'])) and (len(g['h']) < 3 or g['h'][1] > g['h'][0] * 0.12), g)
    T('S.budget=900000;render()')
    W(200)
    ok("moins sur le compte que dans le budget : l'accueil le dit", 'sur ton compte' in norm(pg.inner_text('.hero')), pg.inner_text('.hero'))
    T('S.bal=null;render()')
    W(200)
    ok('sans solde connu, rien de plus', 'sur ton compte' not in norm(pg.inner_text('.hero')))
    T("S.budget=null;S.home='';render()")

    go(pg, 'operations')
    names = pg.evaluate("()=>[...document.querySelectorAll('#list .s1')].map(e=>e.innerText)")
    ok('un retrait ne répète pas sa date', "Retrait d'espèces" in names, names[:8])
    T("openDetail(TX.find(t=>t.lbl==='KFC LILLE').id)")
    W(300)
    pg.evaluate("()=>document.querySelector('[data-hist]').click()")
    W(400)
    n = T("[FL.length,TX.filter(t=>t.lbl==='KFC LILLE').length,FL.every(t=>t.lbl==='KFC LILLE')]")
    ok("tout l'historique : ce commerçant, en entier, et lui seul", n[0] == n[1] and n[2], n)
    pg.click('#chips [data-q=m]')
    W(200)
    ok('la pastille retire le filtre', T('FL.length===TX.length'))

    go(pg, 'analyse:habitudes')
    pg.click('[data-hab]')
    W(250)
    pg.click('#alL')
    W(400)
    n = T('[FL.length,new Set(FL.map(mkey)).size,view]')
    ok("une habitude mène à ses opérations", n[0] >= 3 and n[1:] == [1, 'operations'], n)
    T('resetF()')

    go(pg, 'reglages/comptes')
    pg.click('#rAdd')
    W(250)
    ok('règle vide : pas de création', pg.is_disabled('#rnOk'))
    pg.fill('#rnM', 'Comptoir')
    pg.evaluate("()=>{const s=document.getElementById('rnC');s.value='bar';s.dispatchEvent(new Event('change',{bubbles:true}))}")
    n = T("TX.filter(t=>/COMPTOIR/.test(t.lbl)).length")
    ok("la règle compte ce qu'elle touche", pg.inner_text('#rnN') == f'{n} opérations', pg.inner_text('#rnN'))
    pg.click('#rnOk')
    W(300)
    pg.click('#saOk')
    W(400)
    ok('règle ajoutée depuis les réglages', T("[S.rules.length,TX.filter(t=>t.cat==='bar').length]") == [1, n] and 'Comptoir' in pg.inner_text('#v-reglages'), T('JSON.stringify(S.rules)'))
    T("undefined;openSheet('<p>feuille</p><button>Fermer</button>')")
    T("toast('Fait',{label:'Annuler',fn(){}})")
    W(150)
    ok("la notification laisse les boutons d'une feuille libres", pg.evaluate("()=>document.getElementById('toast').getBoundingClientRect().bottom<200"))
    T('closeSheet(true)')

    if ENG != 'firefox':
        m = page(viewport={'width': 393, 'height': 852}, screen={'width': 393, 'height': 852}, is_mobile=True)
        go(m, 'reglages/apparence')
        seen = []
        for k in ('Grand', 'Géant', 'Normal'):
            m.evaluate("k=>[...document.querySelectorAll('[role=radio]')].find(b=>b.innerText.trim()===k).click()", k)
            m.wait_for_timeout(350)
            seen.append(m.evaluate('[innerWidth,document.documentElement.scrollWidth<=innerWidth]'))
        ok('taille du texte : la page se resserre puis revient', 345 <= seen[0][0] <= 355 and 320 <= seen[1][0] <= 326 and seen[2][0] == 393 and all(x[1] for x in seen), seen)
    ok('aucune erreur', not errs, errs[:3])
    b.close()
print('ÉCHECS :', fails if fails else 'aucun')
sys.exit(1 if fails else 0)
