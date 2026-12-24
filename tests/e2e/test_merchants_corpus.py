# Classement local (sans Claude) sur ~260 libellés réalistes : taux de bon, de « je ne sais pas » et surtout de faux sûrs.
import sys, json
from playwright.sync_api import sync_playwright
from common import TMP_URL
from merchants_known import ROWS as A
from merchants_control import ROWS as B

ROWS = A + B
ENG = sys.argv[1] if len(sys.argv) > 1 else 'chromium'
open('.tmp/tco.html', 'w').write(
    open('dist/index.html')
    .read()
    .replace('selWatch();\nboot();', 'selWatch();window.__T={guess,E:Engine};boot();', 1)
)
with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    pg = b.new_page()
    pg.goto(TMP_URL + '/tco.html')
    pg.wait_for_timeout(1200)
    R = pg.evaluate(
        "L=>L.map(l=>{const t=__T.E.derive({id:'x',src:'import',amt:-1500,bd:'2026-05-12',lbl:/^(RETRAIT|FRAIS|COMM|COTIS)/.test(l)?l:'CARTE 11/05/26 '+l+' CB*1234'})||{};const o={id:'x'+l,src:'import',amt:-1500,bd:'2026-05-12',pdate:'2026-05-11',d:'2026-05-11T12:00',cat:'a_classer',lbl:/^(RETRAIT|FRAIS|COMM|COTIS)/.test(l)?l:'CARTE 11/05/26 '+l+' CB*1234'};const g=__T.guess(o);return g&&g.conf>=.6?g.cat:null})",
        [a for a, _ in ROWS],
    )
    b.close()
ok = []
faux = []
nsp = []
for (l, E), g in zip(ROWS, R):
    if g in E or g is None and '?' in E:
        ok.append(l)
    elif g is None:
        nsp.append((l, E))
    else:
        faux.append((l, g, E))
print(f'{len(ROWS)} libellés : {len(ok)} bons, {len(nsp)} « ne sait pas », {len(faux)} FAUX')
print('FAUX')
[print('  ', *x) for x in faux]
print('NE SAIT PAS', ', '.join(x[0] for x in nsp))
print(
    'ÉCHECS',
    (
        [x[0] for x in faux]
        if len(faux) > 0
        else ([] if len(nsp) <= len(ROWS) * 0.04 else ['trop de « ne sait pas »'])
    ),
)
sys.exit(bool(faux) or len(nsp) > len(ROWS) * 0.04)
