# Rien ne se perd : place dans les listes, feuilles, saisie, réponses de Claude, veille et redémarrage. Relais simulé, données synthétiques.
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from common import TMP_URL

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:900], flush=True)
    if not c:
        fails.append(n)


open('.tmp/state.html', 'w').write(
    open('dist/index.html')
    .read()
    .replace(
        'selWatch();\nboot();',
        """selWatch();window.__T={S:()=>S,TX:()=>TX,view:()=>view,det:()=>detId,RECAT,recat:id=>recat(BYID.get(id)),aud:()=>AUD,audSheet,audAll,ansSheet,addSheet,closeSheet,openDetail,closeDetail,showList,save,jobs:()=>jobs,aiAll,advOpen,
  start(L,s){demo=false;onbShown=true;TX=L;Object.assign(S,{ia:true,autoNames:false,hintSwipe:true,wiped:true,aiModels:{}},s);reindex();location.hash='#accueil';render();return save(true)}};boot();""",
        1,
    )
)
BRIDGE = Path('ios/Sources/bridge.js').read_text().replace(
    'NATIVE_STATE',
    json.dumps({'claude': {'linked': True, 'address': 'x'}, 'coffre': {'linked': False}, 'version': {'version': '1', 'build': '1'}, 'can': []}),
)
# Le relais simulé garde ses réponses comme le vrai : par numéro de demande.
FAKE = """
window.calls = [];
window.hide = v => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); };
window.cut = 0; window.hold = false;
const answer = async m => {
  if (m.action !== 'task') return '{}';
  const b = JSON.parse(m.body);
  calls.push([b.task, b.job]);
  sessionStorage.setItem('jobs', JSON.stringify([...JSON.parse(sessionStorage.getItem('jobs') || '[]'), [b.task, b.job]]));
  while (window.hold) await new Promise(r => setTimeout(r, 30));
  await new Promise(r => setTimeout(r, 40));
  if (window.cut) { window.cut--; return '{"code":"upstream"}'; }
  const say = v => JSON.stringify({ text: JSON.stringify(v), modelApplied: 'x', queries: [], pages: [] });
  if (b.task === 'revoir') return say({ cat: 'resto', conf: 0.9, what: 'restaurant', why: 'le nom', name: '', nc: 0, city: '', ask: '', opts: [], alts: [], src: [] });
  if (b.task === 'classer') return say(b.data.operations.map((o, i) => ({ i, cat: 'sorties', conf: 0.8, what: '', name: '', nc: 0, fmt: '', city: '', why: '', q: '' })));
  if (b.task === 'abonnements') return say({ q: 'Tu regardes encore ?', choices: ['Oui', 'Non'] });
  return say([]);
};
window.webkit = { messageHandlers: Object.fromEntries(['claude', 'vault', 'app', 'vibrate'].map(n => [n, { postMessage: async m => (n === 'claude' ? answer(m) : '{}') }])) };
"""
OPS = """() => {
  const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10) };
  const word = n => [...String(n + 100)].map(c => 'BDFGKLMPRT'[c]).join('A');
  const L = [];
  for (let i = 0; i < 400; i++) L.push({ id: 's' + i, src: 'import', lbl: 'CB ZO' + word(i) + 'U', amt: -900 - i, bd: day(i % 60 + 1), d: day(i % 60 + 1) + 'T12:30', acct: 'A', cat: i < 45 ? 'a_classer' : 'courses', conf: i < 45 ? 0 : 1, csrc: i < 45 ? 'aucun' : 'toi', userCat: i >= 45 });
  for (let m = 0; m < 4; m++) L.push({ id: 'v' + m, src: 'import', lbl: 'PRLV SEPA VIDEOCLUB ETOILE', amt: -1299, bd: day(5 + 30 * m), d: day(5 + 30 * m) + 'T12:00', acct: 'A', cat: 'abo_video', conf: 1, userCat: true });
  return __T.start(L);
}"""
Y = 'Math.round(scrollY)'
OV = "!document.getElementById('ov').hidden && !document.getElementById('ov').classList.contains('out')"
LABEL = "document.getElementById('sheet').getAttribute('aria-label')"

with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    g = b.new_page(viewport={'width': 390, 'height': 844}, locale='fr-FR')
    g.on('pageerror', lambda e: fails.append(str(e)) or print('ERREUR', e))
    g.add_init_script(FAKE + BRIDGE)
    g.goto(TMP_URL + '/state.html')
    ready = lambda: g.wait_for_function("window.__T && !document.getElementById('boot')")
    go = lambda h: (g.evaluate(f"location.hash = '#{h}'"), g.wait_for_timeout(250))
    ready()
    g.wait_for_timeout(400)
    g.evaluate(OPS)

    # À trier
    go('trier')
    g.evaluate('scrollTo(0, 1500)')
    g.wait_for_timeout(100)
    y = g.evaluate(Y)
    first = g.evaluate("(() => { const c = [...document.querySelectorAll('.tc [data-open]')].find(x => x.getBoundingClientRect().top > 200); c.click(); return c.dataset.open })()")
    ok('ouvrir une opération ne change pas d’écran', g.evaluate('[__T.view(), __T.det()]') == ['trier', first], g.evaluate('[__T.view(), __T.det()]'))
    ok('sa place dans la liste à trier', ' sur 45' in g.evaluate("document.getElementById('dPos').textContent"), g.evaluate("document.getElementById('dPos').textContent"))
    g.evaluate("document.getElementById('dNext').click()")
    ok('la flèche va à la suivante', g.evaluate('__T.det()') not in (None, first))
    g.evaluate("document.getElementById('dClose').click()")
    g.wait_for_timeout(100)
    ok('fermer revient à la liste, au même endroit', g.evaluate(f'[__T.view(), __T.det(), {Y}]') == ['trier', None, y], [g.evaluate(f'[__T.view(), __T.det(), {Y}]'), y])
    n = g.evaluate("document.querySelectorAll('.tc').length")
    g.evaluate('id => __T.openDetail(id)', first)
    g.evaluate("document.querySelector('#qc [data-c], #dBody [data-c]').click()")
    g.wait_for_timeout(400)
    if g.evaluate(OV):
        g.evaluate('__T.closeSheet(true)')
        g.wait_for_timeout(300)
    g.evaluate("document.getElementById('dClose').click()")
    g.wait_for_timeout(100)
    ok('classée depuis sa fiche, elle quitte la liste', g.evaluate("document.querySelectorAll('.tc').length") == n - 1 and g.evaluate(Y) == y, [n, g.evaluate("document.querySelectorAll('.tc').length"), g.evaluate(Y), y])
    go('budgets')
    go('trier')
    ok('changer d’écran et revenir : même endroit', g.evaluate(Y) == y, [g.evaluate(Y), y])

    # Opérations
    g.evaluate("__T.showList({ type: 'out' })")
    g.wait_for_timeout(250)
    ok('une nouvelle liste commence en haut', g.evaluate(Y) == 0)
    for _ in range(4):
        g.evaluate('scrollTo(0, document.body.scrollHeight)')
        g.wait_for_timeout(200)
    y = g.evaluate(Y)
    ok('assez de lignes chargées', y > 8000, y)
    go('accueil')
    go('operations')
    ok('longue liste : même endroit au retour', abs(g.evaluate(Y) - y) < 3, [g.evaluate(Y), y])

    # Feuilles
    g.evaluate("__T.S().aud = undefined; __T.aud().extra = [{ id: 'ia|x', kind: 'ia', from: 'courses', ids: ['s60'], cat: 'resto', why: 'x', v: 1 }]; __T.audSheet()")
    g.evaluate("document.querySelector('.aud[data-id=\"ia|x\"] [data-au=open]').click()")
    g.wait_for_timeout(300)
    ok('fiche ouverte depuis le contrôle', g.evaluate('__T.det()') == 's60' and not g.evaluate(OV))
    g.evaluate("document.getElementById('dClose').click()")
    g.wait_for_timeout(300)
    ok('la fermer rouvre le contrôle', g.evaluate(OV) and g.evaluate(LABEL) == 'Contrôle', g.evaluate(LABEL))
    g.evaluate("document.querySelector('.aud[data-id=\"ia|x\"] [data-au=pick]')?.click()")
    g.evaluate('__T.closeSheet(true)')
    g.wait_for_timeout(350)
    if g.evaluate(OV):
        g.evaluate('__T.closeSheet(true)')
        g.wait_for_timeout(300)
    ok('et le contrôle se ferme pour de bon', not g.evaluate(OV))

    # Saisie
    g.evaluate("__T.addSheet(); const i = document.getElementById('aM'); i.value = 'Marché du port'; i.dispatchEvent(new Event('input', { bubbles: true }))")
    g.evaluate('__T.closeSheet(true)')
    g.wait_for_timeout(300)
    g.evaluate('__T.addSheet()')
    ok('saisie retrouvée', g.evaluate("document.getElementById('aM').value") == 'Marché du port')
    g.evaluate("document.getElementById('aNo').click()")
    g.wait_for_timeout(300)
    g.evaluate('__T.addSheet()')
    ok('Annuler la vide', g.evaluate("document.getElementById('aM').value") == '')
    g.evaluate('__T.closeSheet(true)')

    # Claude, écran quitté puis iPhone verrouillé
    go('trier')
    g.evaluate("window.hold = true; void __T.recat('s3')")
    g.wait_for_timeout(100)
    go('analyse')
    g.evaluate("window.cut = 1; hide(true); window.hold = false")
    g.wait_for_timeout(500)
    ok('en veille, rien n’est annoncé comme raté', g.evaluate("__T.RECAT.get('s3').busy") is True)
    g.evaluate('hide(false)')
    g.wait_for_function("__T.RECAT.get('s3') && !__T.RECAT.get('s3').busy")
    j = g.evaluate("calls.filter(c => c[0] === 'revoir').map(c => c[1])")
    ok('au réveil, la même demande reprend', len(j) == 2 and j[0] == j[1], j)
    ok('réponse annoncée', 'Réponse de Claude' in g.evaluate("document.getElementById('toast').textContent"))
    go('trier')
    ok('et retrouvée dans À trier', '1 réponse de Claude' in g.evaluate("document.querySelector('[data-answers]')?.textContent || ''"))
    g.evaluate("document.querySelector('[data-answers]').click()")
    g.evaluate("document.querySelector('[data-ans]').click()")
    g.wait_for_timeout(300)
    ok('elle s’ouvre dans la fiche', g.evaluate('__T.det()') == 's3' and 'Mettre' in g.evaluate("document.getElementById('recat').textContent"))

    # Redémarrage en plein travail
    g.evaluate("window.hold = true; void __T.recat('s4')")
    g.evaluate('__T.save(true)')
    g.wait_for_timeout(500)
    before = g.evaluate("calls.at(-1)")
    g.evaluate("scrollTo(0, 700); hide(true)")
    g.wait_for_timeout(200)
    g.goto(TMP_URL + '/state.html?2')
    ready()
    g.wait_for_timeout(300)
    ok('même écran, même fiche', g.evaluate('[__T.view(), __T.det()]') == ['trier', 's3'], g.evaluate('[__T.view(), __T.det()]'))
    ok('réponse d’avant toujours là', g.evaluate("__T.RECAT.get('s3')?.cat") == 'resto')
    g.wait_for_function("__T.RECAT.get('s4') && !__T.RECAT.get('s4').busy")
    ok('le travail coupé reprend avec le même numéro', before in g.evaluate('calls'), [before, g.evaluate('calls')])
    ok('plus rien en attente', g.evaluate('Object.keys(__T.jobs()).length') == 0, g.evaluate('__T.jobs()'))
    ok('aucun nom hors des données', 'ZO' not in g.evaluate("(localStorage['budget-perso-ecran'] || '') + (localStorage['budget-perso-travaux'] || '')"))

    # Tri et conseil
    g.evaluate('__T.closeDetail(true)')
    g.evaluate('window.hold = true; void __T.aiAll()')
    g.wait_for_timeout(100)
    go('budgets')
    g.evaluate('window.hold = false')
    g.wait_for_function("document.getElementById('toast').textContent.includes('Claude a fini')")
    ok('tri fini depuis un autre écran', g.evaluate("__T.TX().filter(t => t.ai?.cat === 'sorties').length") > 40)
    g.evaluate('void __T.advOpen()')
    g.wait_for_function("document.querySelector('[data-adv]')")
    n = g.evaluate('calls.length')
    g.evaluate('__T.closeSheet(true)')
    g.wait_for_timeout(300)
    g.evaluate('void __T.advOpen()')
    ok('conseil repris sans redemander', g.evaluate("document.querySelectorAll('[data-adv]').length") == 2 and g.evaluate('calls.length') == n)
    b.close()
print('ÉCHECS', fails if fails else 'aucun')
sys.exit(1 if fails else 0)
