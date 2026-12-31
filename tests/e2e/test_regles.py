# Les règles d'interface : une erreur se dit sous son champ, rien d'évident n'est annoncé, tout s'aligne.
import re
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:700], flush=True)
    if not c:
        fails.append(n)


open('.tmp/regles.html', 'w').write(classique().replace('selWatch();\nboot();', 'selWatch();window.__T=x=>eval(x);\nboot();', 1))
SEED = r"""(async()=>{const T=x=>window.__T(x);const L=[];let id=0;
const day=n=>{const d=new Date();d.setDate(d.getDate()-n);const p=x=>String(x).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())};
const add=(n,l,c,a)=>L.push({id:'r'+(++id),d:day(n)+'T12:0'+(id%10),bd:day(n),lbl:l,cat:c,amt:-a,conf:1});
for(let n=0;n<70;n++){if(n%3===0)add(n,'KFC LILLE','fastfood',900+n*7%500);if(n%5===0)add(n,'CARREFOUR CITY','courses',1600+n);if(n%9===0)add(n,'FNAC LILLE','tech',2320)}
window.__L=L;T('demo=false;onbShown=true;S.wiped=true;S.bal={amt:30000,at:dkey(new Date())};closeSheet(true)');T('TX=window.__L.sort((a,b)=>a.d<b.d?1:-1);reindex()');await T('save(true)');T('render()')})()"""
FERR = "()=>[...document.querySelectorAll('.ferr')].filter(e=>e.getClientRects().length).map(e=>e.textContent)"
QUIET = "()=>document.getElementById('toast').hidden"

with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    errs = []
    pg = b.new_context(has_touch=True, locale='fr-FR', viewport={'width': 390, 'height': 844}).new_page()
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(TMP_URL + '/regles.html')
    pg.wait_for_function("window.__T&&!document.getElementById('boot')")
    pg.wait_for_timeout(300)
    pg.evaluate(SEED)
    pg.wait_for_timeout(500)
    W = pg.wait_for_timeout
    T = lambda x: pg.evaluate('x=>__T(x)', x)

    def go(r):
        pg.evaluate("x=>{__T('closeSheet(true)');location.hash='#'+x}", r)
        W(350)

    go('abonnements')
    pg.click('[data-sadd]')
    W(300)
    pg.click('#sOk')
    W(150)
    e = pg.evaluate(FERR)
    ok('chaque champ refusé dit pourquoi', len(e) == 2 and 'nom' in e[0] and '12,50' in e[1], e)
    st = pg.evaluate("()=>{const i=document.getElementById('sN'),e=document.getElementById(i.getAttribute('aria-describedby'));return[i.getAttribute('aria-invalid'),document.activeElement.id,!!e&&e.getBoundingClientRect().top>=i.getBoundingClientRect().bottom,document.getElementById('toast').hidden]}")
    ok('le message est sous le champ, le curseur sur le premier, sans notification', st == ['true', 'sN', True, True], st)
    pg.fill('#sN', 'Deezer')
    W(100)
    e = pg.evaluate(FERR)
    ok("l'erreur part dès qu'on écrit", len(e) == 1 and '12,50' in e[0], e)
    pg.click('#sOk')
    W(150)
    ok('rien de créé tant que le prix manque', not T("/deezer/i.test(JSON.stringify(S))"))

    go('accueil')
    T('addSheet()')
    W(300)
    pg.click('#aOk')
    W(150)
    ok('ajout vide : montant et commerçant réclamés', len(pg.evaluate(FERR)) == 2, pg.evaluate(FERR))

    go('budgets')
    pg.evaluate("()=>document.querySelector('.addf summary').click()")
    pg.fill('#gN', 'Permis')
    pg.fill('#gT', '1200')
    pg.click('#gOk')
    W(300)
    ok('objectif créé sans notification : il est sous les yeux', pg.evaluate(QUIET) and 'Permis' in pg.inner_text('#v-budgets'), pg.inner_text('#v-budgets')[:300])

    why = {
        'rate_limited': T("aiWhy({code:'rate_limited'})"),
        'not_granted': T("aiWhy({code:'not_granted'})"),
        'sampling_disabled': T("aiWhy({code:'sampling_disabled'})"),
        'upstream': T("aiWhy({code:'upstream'})"),
    }
    ok('Claude : à chaque panne son message', len(set(why.values())) == 4 and all(len(x) > 12 for x in why.values()), why)

    go('accueil')
    # Un rendu demandé pendant le glissement d'un onglet à l'autre attend sa fin
    pg.wait_for_function("!__T('swpHeld()')")
    T("S.home='avant';render()")
    a = pg.evaluate("""()=>{const v=document.getElementById('v-accueil'),x=[...v.querySelectorAll('.hero,.tile,.balc,.card,.recap,.recent .list')].filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();return[Math.round(r.left),Math.round(innerWidth-r.right),getComputedStyle(e).borderRadius]});return{g:[...new Set(x.map(a=>a[0]))],d:[...new Set(x.map(a=>a[1]))],r:[...new Set(x.map(a=>a[2]))]}}""")
    ok("l'accueil : mêmes bords et mêmes arrondis", len(a['g']) == 2 and len(a['d']) == 2 and len(a['r']) == 1, a)
    gaps = pg.evaluate("""()=>{const h=document.querySelector('#v-accueil .hero').parentElement,L=[...h.children].filter(e=>e.getClientRects().length&&e.getBoundingClientRect().height>0&&!e.matches('.recent,.homef')).map(e=>[e.className,e.getBoundingClientRect()]).sort((a,b)=>a[1].top-b[1].top);return L.slice(1).filter(([,r],i)=>r.top>=L[i][1].bottom).map(([c,r])=>[c,Math.round(r.top-Math.max(...L.map(x=>x[1].bottom).filter(y=>y<=r.top+1)))])}""")
    ok("le même écart entre deux blocs", len(gaps) > 3 and all(g[1] == 12 for g in gaps), gaps)
    ok('pas de flèche sur le bouton « Tout voir »', pg.evaluate("()=>{const e=document.querySelector('.seeall');return e.innerText.trim()==='Tout voir'&&!e.querySelector('svg')}"))
    T("S.home='';render()")

    go('analyse')
    x = pg.evaluate("()=>[...document.querySelectorAll('#v-analyse .bars .br')].filter(e=>e.getClientRects().length).map(e=>[Math.round(e.querySelector('.tr').getBoundingClientRect().left),Math.round(e.querySelector('.bv').getBoundingClientRect().right),getComputedStyle(e.querySelector('.bv')).fontVariantNumeric])")
    ok('répartition : barres et montants en colonne', len(x) > 1 and len({str(y) for y in x}) == 1 and x[0][2] == 'tabular-nums', x)

    cap, anim = [], []
    for r in ['accueil', 'operations', 'analyse', 'calendrier', 'abonnements', 'budgets', 'imports', 'plus', 'reglages', 'reglages/donnees', 'reglages/app']:
        pg.evaluate("x=>{location.hash='#'+x}", r)
        W(60)
        n = pg.evaluate("()=>document.getAnimations().map(a=>a.animationName||'').filter(n=>/^(vin|lin|hbar|cmpg|cmpw|cfade|dzin|bgrow)$/.test(n))")
        if n:
            anim.append([r, n])
        W(200)
        n = pg.evaluate("()=>[...document.querySelectorAll('main:not([hidden]) *')].filter(e=>e.getClientRects().length&&getComputedStyle(e).textTransform==='uppercase'&&e.textContent.trim().length>1).map(e=>e.textContent.trim().slice(0,30))")
        if n:
            cap.append([r, n[:3]])
    ok("un écran s'affiche d'un coup, sans fondu", not anim, anim)
    ok('pas de titre forcé en majuscules', not cap, cap)

    ok('aucune erreur', not errs, errs[:3])
    b.close()
print('ÉCHECS :', fails) if fails else print('tout passe')
sys.exit(1 if fails else 0)
