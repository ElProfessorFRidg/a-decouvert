# Effets au toucher, vibrations et délai des banques après un week-end. App simulée, données synthétiques.
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:900], flush=True)
    if not c:
        fails.append(n)


open('.tmp/touch.html', 'w').write(
    open('dist/index.html')
    .read()
    .replace(
        'selWatch();\nboot();',
        'selWatch();window.__T={bankLate,lateText,importReminders,phoneGo,startImport,showReport,closeSheet,S:()=>S,dkey,demo(){demo=false;onbShown=true},view:()=>view};boot();',
        1,
    )
)
TAP = """(q) => {
  const b = [...document.querySelectorAll(q)].find(x => x.getClientRects().length);
  b.scrollIntoView({ block: 'center' });
  const r = b.getBoundingClientRect(), at = { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true, pointerType: 'touch', pointerId: 1 };
  b.dispatchEvent(new PointerEvent('pointerdown', at));
  b.dispatchEvent(new PointerEvent('pointerup', at));
  const drawn = document.querySelectorAll('.rpw').length;
  b.dispatchEvent(new MouseEvent('click', at));
  return drawn;
}"""
LATE = """d => {
  const l = __T.bankLate(new Date(d + 'T10:00'));
  return l && [__T.dkey(l.from), __T.dkey(l.to), __T.dkey(l.ready), __T.lateText(l)];
}"""
with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    g = b.new_page(viewport={'width': 390, 'height': 844}, locale='fr-FR')
    g.on('pageerror', lambda e: fails.append(str(e)) or print('ERREUR', e))
    g.clock.set_fixed_time('2026-03-08T10:00:00')
    g.add_init_script('window.felt = []; navigator.vibrate = p => felt.push(p);')
    g.goto(TMP_URL + '/touch.html')
    g.wait_for_function("window.__T && !document.getElementById('boot')")
    g.evaluate("(__T.demo(), __T.closeSheet(true), location.hash = '#plus')")
    g.wait_for_timeout(700)

    ok('la vague se dessine', g.evaluate(TAP, 'a[href="#reglages"].lk button') == 1)
    g.wait_for_timeout(60)
    ok('Réglages ouvert', g.evaluate('__T.view()') == 'reglages')
    ok('pas de vague sur le nouvel écran', g.evaluate("document.querySelectorAll('.rpw').length") == 0)
    g.evaluate("(__T.closeSheet(true), location.hash = '#plus')")
    g.wait_for_timeout(500)
    g.evaluate('__T.startImport()')
    g.wait_for_timeout(300)
    text = g.evaluate("document.getElementById('sheet').textContent")
    ok('import un dimanche : prévenu', 'vendredi, samedi et dimanche' in text and 'mardi' in text, text)
    g.evaluate(TAP, '#sheet [data-close]')
    g.wait_for_timeout(320)
    ok('pas de vague après la fiche fermée', g.evaluate("document.querySelectorAll('.rpw').length") == 0)
    g.evaluate('__T.startImport()')
    g.evaluate("__T.phoneGo('budgets')")
    g.wait_for_timeout(400)
    ok('un widget touché ferme la fiche ouverte', g.evaluate("__T.view() === 'budgets' && document.getElementById('sheet').innerHTML === ''"))

    for day, want in [
        ('2026-03-07', ['2026-03-06', '2026-03-07', '2026-03-10']),
        ('2026-03-08', ['2026-03-06', '2026-03-08', '2026-03-10']),
        ('2026-03-09', ['2026-03-06', '2026-03-08', '2026-03-10']),
        ('2026-04-06', ['2026-04-03', '2026-04-06', '2026-04-08']),
        ('2026-05-14', ['2026-05-13', '2026-05-14', '2026-05-18']),
        ('2026-12-25', ['2026-12-24', '2026-12-25', '2026-12-29']),
    ]:
        got = g.evaluate(LATE, day)
        ok('banque fermée ' + day, got and got[:3] == want, got)
    ok('mardi ordinaire : rien à dire', g.evaluate(LATE, '2026-03-10') is None)
    rec = "{ id: 'x', at: Date.now(), status: 'validé', files: [{ name: 'a.csv', rows: 3, from: '%s', to: '%s' }], counts: { added: 3 } }"
    g.evaluate('__T.showReport(' + rec % ('2026-02-01', '2026-03-06') + ', true)')
    ok('rapport : prévenu', 'seront sûrement pas' in g.evaluate("document.getElementById('sheet').textContent"))
    g.evaluate('__T.showReport(' + rec % ('2025-01-01', '2025-02-01') + ', true)')
    ok('vieux relevé : rien', 'seront sûrement pas' not in g.evaluate("document.getElementById('sheet').textContent"))
    g.evaluate("__T.S().imports.push({ id: 'x', at: Date.now(), status: 'validé', files: [] })")
    rem = g.evaluate('__T.importReminders().map(r => [r.id, new Date(r.at).getHours(), r.text])')
    ok('rappel le mardi suivant à 18 h, puis chaque semaine', [r[0] for r in rem[:3]] == ['import-2026-03-10', 'import-2026-03-17', 'import-2026-03-24'] and all(r[1] == 18 for r in rem), rem)
    b.close()

print('ÉCHECS :', fails) if fails else print('tout est bon')
sys.exit(1 if fails else 0)
