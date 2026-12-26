# Un iPhone resté en iOS 16 : ni light-dark(), ni (?<!…). La page démarre et garde ses couleurs. Données inventées.
import re
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, classique, billet

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:600], flush=True)
    if not c:
        fails.append(n)


page = {'classique': classique(), 'billet': billet()}
js = ''.join(re.findall(r'<script(?![^>]*json)[^>]*>(.*?)</script>', page['classique'], re.S))
bare = [m for m in re.findall(r'.*\(\?<[!=].*', js) if 'String.raw`' not in m and '//' not in m and 'replace(' not in m]
ok('aucune expression que Safari 16.0 refuse de lire', not bare, bare[:3])

for k, h in page.items():
    h = h.replace('selWatch();\nboot();', 'selWatch();window.__T=x=>eval(x);\nboot();', 1)
    open(f'.tmp/neuf-{k}.html', 'w').write(h)
    open(f'.tmp/vieux-{k}.html', 'w').write(h.replace('light-dark(', 'inconnu('))
OLD = """{const R=RegExp;window.RegExp=new Proxy(R,{construct(t,a){if(/\\(\\?<[!=]/.test(String(a[0]))){window.__N=(window.__N||0)+1;throw new SyntaxError('invalid group specifier name')}return new t(...a)}})}"""
LOOK = """()=>['body','#top','.hero','.card','nav','.vanne','.kpi','h1','.sfoot .pri'].flatMap(q=>{const e=document.querySelector(q);if(!e)return[];const c=getComputedStyle(e);return[q+' '+c.color+' '+c.backgroundColor+' '+c.boxShadow]}).concat(['--bg','--surf','--ink','--mut','--acc','--pos','--dan','--pri-bg'].map(v=>{const d=document.createElement('i');d.style.color='var('+v+')';document.body.append(d);const c=getComputedStyle(d).color;d.remove();return v+' '+c}))"""

with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    for k in page:
        for scheme, theme in [('light', ''), ('dark', ''), ('light', 'dark'), ('dark', 'light')]:
            seen = []
            for v in ['neuf', 'vieux']:
                pg = b.new_context(viewport={'width': 390, 'height': 844}, color_scheme=scheme, reduced_motion='reduce').new_page()
                errs = []
                pg.on('pageerror', lambda e: errs.append(str(e)))
                if v == 'vieux':
                    pg.add_init_script(OLD)
                pg.goto(f'{TMP_URL}/{v}-{k}.html')
                pg.wait_for_function("window.__T&&!document.getElementById('boot')")
                pg.wait_for_timeout(300)
                if theme:
                    pg.evaluate(f"document.documentElement.dataset.appTheme='{theme}'")
                pg.wait_for_timeout(300)
                seen.append(pg.evaluate(LOOK))
                if v == 'vieux' and not theme and scheme == 'light':
                    ok(f'{k} : démarre sans erreur, « Paul » reste reconnu', not errs and pg.evaluate("__T(\"behind('(?<!saint )x').source\")") == 'x' and pg.evaluate('__N') >= 4, errs)
            ok(f'{k}, {scheme}, thème {theme or "auto"} : mêmes couleurs', len(seen[0]) > 10 and seen[0] == seen[1], [x for x in zip(*seen) if x[0] != x[1]][:4])
    b.close()
print('ÉCHECS :', fails if fails else 'aucun')
sys.exit(1 if fails else 0)
