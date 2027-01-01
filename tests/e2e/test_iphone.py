# Barre, widgets, rappels et raccourcis : ce que la page demande à l'iPhone. App simulée, données synthétiques.
import json
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:900], flush=True)
    if not c:
        fails.append(n)


open('.tmp/tip.html', 'w').write(
    classique()
    .replace(
        'selWatch();\nboot();',
        'selWatch();window.__T={use(tx){demo=false;onbShown=true;TX=tx;S.rev=150000;S.revSet=true;reindex();render()},wipe(){TX=[];render()},phoneWidgets,phoneReminders,view:()=>view};boot();',
        1,
    )
)
FAKE = """(can => {
  window.sent = [];
  window.allow = true;
  window.nativeUsable = async () => { while (document.getElementById('boot')) await new Promise(r => setTimeout(r, 50)); };
  window.nativeVault = window.nativeClaude = { linked: false, address: '' };
  window.nativeApp = {
    version: '1', build: '1', can: can && (n => can.includes(n)),
    check: async () => ({}), restart() {}, copy() {},
    tell: async (action, value) => { sent.push([action, JSON.parse(JSON.stringify(value ?? null))]); return { saved: allow, allowed: allow }; },
  };
})"""
ALL = "(['bar','widgets','reminders','shortcuts'])"
OPS = """() => {
  const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') };
  const tx = [];
  const op = (i, n, lbl, amt, cat) => tx.push({ id: 'p' + i, src: 'import', lbl, amt, d: day(n) + 'T12:00', bd: day(n), acct: 'A', cat, conf: 1 });
  for (let i = 0; i < 25; i++) op(i, -i, i % 2 ? 'MARCHE DU PORT' : 'CAFE DES TILLEULS', -500 - i * 130, i % 2 ? 'courses' : 'fastfood');
  for (let m = 0; m < 4; m++) op('v' + m, [-23, -54, -85, -115][m], 'PRLV SEPA VIDEOCLUB ETOILE', -1299, 'abo_video');
  __T.use(tx);
}"""
LAST = "a => sent.filter(x => x[0] === a).at(-1)?.[1]"


def nodes(n):
    yield n
    for k in n.get('items', []):
        yield from nodes(k)


def depth(n):
    return 1 + max(map(depth, n.get('items', [])), default=0)


with sync_playwright() as p:
    b = getattr(p, ENG).launch()

    def page(can):
        g = b.new_page(viewport={'width': 390, 'height': 844}, locale='fr-FR')
        g.on('pageerror', lambda e: fails.append(str(e)) or print('ERREUR', e))
        g.clock.set_fixed_time('2026-03-10T09:00:00')
        g.add_init_script(FAKE + can)
        g.goto(TMP_URL + '/tip.html')
        g.wait_for_function('!!window.nativeTap')
        g.wait_for_timeout(300)
        return g

    g = page('(undefined)')
    ok('ancien IPA : barre de la page', g.evaluate("getComputedStyle(document.querySelector('.bnav')).opacity") == '1')
    ok('ancien IPA : rien de demandé', g.evaluate('sent.length') == 0, g.evaluate('sent'))
    g.close()

    g = page(ALL)
    bar = g.evaluate(LAST, 'bar')
    ok('cinq onglets', [i['id'] for i in bar['items']] == ['accueil', 'operations', 'ajouter', 'analyse', 'plus'], bar)
    ok('visible sur l’accueil', bar['selected'] == 'accueil' and bar['hidden'] is False, bar)
    ok('barre de la page invisible', g.evaluate("getComputedStyle(document.querySelector('.bnav')).opacity") == '0')
    ok('raccourcis', len(g.evaluate(LAST, 'shortcuts')) == 3)
    ok('widgets et rappels éteints au départ', g.evaluate(LAST, 'widgets') is None and not g.evaluate(LAST, 'reminders'))
    g.evaluate(OPS)
    g.evaluate("nativeTap('analyse')")
    g.wait_for_timeout(400)
    ok('onglet touché', g.evaluate('__T.view()') == 'analyse' and g.evaluate(LAST, 'bar')['selected'] == 'analyse')
    g.evaluate("nativeTap('ajouter')")
    g.wait_for_timeout(700)
    ok('menu ouvert, barre cachée', g.locator('#ov').is_visible() and g.evaluate(LAST, 'bar')['hidden'] is True, g.evaluate(LAST, 'bar'))
    g.keyboard.press('Escape')
    g.wait_for_timeout(1200)
    ok('menu fermé, barre revenue', g.evaluate(LAST, 'bar')['hidden'] is False, g.evaluate(LAST, 'bar'))
    g.evaluate("nativeOpen('abonnements')")
    g.wait_for_timeout(300)
    ok('widget touché', g.evaluate('__T.view()') == 'abonnements')
    g.evaluate("nativeOpen('act:backup')")
    g.evaluate("nativeOpen('__proto__')")
    ok('action inconnue refusée', g.evaluate('__T.view()') == 'abonnements')

    g.evaluate("nativeOpen('reglages')")
    g.wait_for_timeout(300)
    g.evaluate("document.getElementById('exW').click()")
    g.wait_for_timeout(1200)
    book = g.evaluate(LAST, 'widgets')
    ids = [w['id'] for w in book['widgets']]
    ok('widgets nommés, les quatre premiers gardés', ids[:4] == ['reste', 'depense', 'avenir', 'categories'] and len(set(ids)) == len(ids) >= 22 and all(w['name'] for w in book['widgets']), ids)
    known = {'column', 'row', 'layers', 'space', 'text', 'date', 'symbol', 'image', 'ring', 'bar', 'chart', 'line', 'circle', 'box', 'path', 'live'}
    seen = [n for w in book['widgets'] for e in w['entries'] for v in e['views'].values() for n in nodes(v)]
    ok('que des éléments connus de Swift', {n['type'] for n in seen} <= known, {n['type'] for n in seen} - known)
    ok('montants masqués sur iPhone verrouillé', all(n.get('secret') for n in seen if '€' in n.get('text', '')), [n for n in seen if '€' in n.get('text', '') and not n.get('secret')][:3])
    sizes = {'small', 'medium', 'large', 'circular', 'rectangular', 'inline'}
    ok('chaque format prévu, au plus 41 dates', all({'small', 'medium', 'circular', 'rectangular', 'inline'} <= set(e['views']) <= sizes and e['views']['inline']['type'] == 'text' for w in book['widgets'] for e in w['entries']) and all(len(w['entries']) <= 41 for w in book['widgets']))
    ok('ni trop large ni trop profond', all(len(n.get('items', [])) <= 40 for n in seen) and max(depth(v) for w in book['widgets'] for e in w['entries'] for v in e['views'].values()) <= 14)
    goals = {'accueil', 'operations', 'trier', 'analyse', 'abonnements', 'budgets', 'imports', 'reglages', 'plus', 'boulot', 'dettes'} | {'act:' + a for a in ('menu', 'add', 'import', 'cash', 'quiz', 'month', 'period', 'wrap')}
    ok('chaque widget ouvre un écran connu', {n['open'] for n in seen if 'open' in n} <= goals and all(v.get('open') for w in book['widgets'] for e in w['entries'] for k, v in e['views'].items() if k != 'inline'), {n['open'] for n in seen if 'open' in n} - goals)
    ok('chaque volet touché existe', all({n['flip'] for n in nodes(v) if 'flip' in n} == {n['when'] for n in nodes(v) if 'when' in n} for w in book['widgets'] for e in w['entries'] for v in e['views'].values()))
    size = len(json.dumps(book, ensure_ascii=False, separators=(',', ':')).encode())
    ok('moins de 300 Ko', size < 300_000, size)
    ok('aucune valeur fausse', not any(x in str(book) for x in ('NaN', 'undefined', 'None')), str(book)[:400])
    g.evaluate("document.getElementById('exR').click()")
    g.wait_for_timeout(500)
    rem = g.evaluate(LAST, 'reminders')
    ok('rappels demandés une fois autorisés', rem['ask'] is True and all(r['at'] > 0 and r['open'] for r in rem['items']), rem)
    ok('la veille à 18 h', [r['title'] for r in rem['items']] == ['Videoclub Etoile demain'] * 2, rem)
    g.evaluate('window.kept = sent.length')
    g.evaluate("nativeOpen('accueil')")
    g.wait_for_timeout(1200)
    ok('rien renvoyé sans changement', not g.evaluate("sent.slice(kept).some(x => x[0] !== 'bar')"), g.evaluate('sent.slice(kept).map(x => x[0])'))
    g.evaluate("nativeOpen('reglages')")
    g.wait_for_timeout(300)
    g.evaluate("document.getElementById('exW').click()")
    g.wait_for_timeout(300)
    g.evaluate("document.getElementById('upNew').click()")
    g.wait_for_timeout(500)
    notes = g.evaluate("[...document.querySelectorAll('details.more')].map(d => [d.open, d.querySelector('b').textContent, d.querySelectorAll('li').length])")
    want = json.load(open('src/notes.json'))
    ok('nouveautés version par version', notes == [[i == 0, 'Version ' + n['version'], len(n['items'])] for i, n in enumerate(want)], notes)
    g.evaluate("document.querySelector('[data-close]').click()")
    g.wait_for_timeout(500)
    g.evaluate('window.allow = false')
    g.evaluate("document.getElementById('exW').click()")
    g.wait_for_timeout(500)
    ok('refus d’iOS : réglage revenu', g.evaluate("!document.getElementById('exW').checked"))
    g.evaluate('window.allow = true')
    g.evaluate("document.getElementById('exW').click()")
    g.wait_for_timeout(500)
    g.evaluate('__T.wipe()')
    g.wait_for_timeout(1200)
    ok('données effacées, widgets vidés', g.evaluate(LAST, 'widgets') is None and g.evaluate(LAST, 'reminders')['items'] == [])
    # Swift demande si la page est prête par la même fonction, et peut avoir sa réponse avant elle
    pg = b.new_page()
    pg.add_init_script(FAKE + ALL + """;let calls = 0;
      window.nativeUsable = async () => { const late = calls++ ? 0 : 400; while (document.readyState !== 'complete' || document.getElementById('boot')) await new Promise(r => setTimeout(r, 10)); await new Promise(r => setTimeout(r, late)); };
      addEventListener('load', async () => { await nativeUsable(); window.widget = typeof nativeOpen; window.nativeOpen?.('operations'); });""")
    pg.goto(TMP_URL + '/tip.html')
    pg.wait_for_function('window.widget')
    pg.wait_for_timeout(300)
    ok('un widget touché au lancement n’est jamais perdu', pg.evaluate('widget') == 'function' and pg.evaluate('__T.view()') == 'operations', pg.evaluate('[widget,__T.view()]'))
    pg.close()
    b.close()

print('ÉCHECS :', fails) if fails else print('tout est bon')
sys.exit(1 if fails else 0)
