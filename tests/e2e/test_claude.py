# Ce qui part à Claude : le libellé du relevé et le nom de la banque, ensemble, un lot après l'autre. Relais simulé, données synthétiques.
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:900], flush=True)
    if not c:
        fails.append(n)


open('.tmp/tcl.html', 'w').write(
    open('dist/index.html')
    .read()
    .replace(
        'selWatch();\nboot();',
        'selWatch();window.__T={TX:()=>TX,S:()=>S,aiLabel,aiKey,ground,fmtOk,taskOps,webQ,aiAll,use:x=>{sample=x;TX=[...x.tx];S.ia=true;reindex()},label(lbl,sug){return aiLabel({lbl,sug})}};boot();',
        1,
    )
)
LABELS = [
    ('CARTE 03/01/26 SVM STADE MISTRAL CB*4321', 'S.v.m', 'svm stade mistral (nom donné par la banque : s v m)'),
    ('CARTE 03/01/26 DECATHLON WASQUEHAL CB*4321', 'Decathlon', 'decathlon wasquehal'),
    ('CB LOVEDI', 'Carrefour City', 'lovedi (nom donné par la banque : carrefour city)'),
    ('PHARMACIE LILLE', None, 'pharmacie lille'),
    ('', 'Lidl', 'lidl'),
]
RUN = """async () => {
  const op = (i, lbl, sug) => ({ id: 'c' + i, src: 'import', lbl, sug, amt: -900 - i, d: '2026-01-03T12:30', bd: '2026-01-03', acct: 'A', cat: 'a_classer', conf: 0 });
  const tx = [op(0, 'CARTE 03/01/26 SVM STADE MISTRAL CB*4321', 'S.v.m'), op(1, 'CARTE 04/01/26 SVM TRAMWAY NORD CB*4321', 'S.v.m')];
  const word = n => [...String(n)].map(c => 'bdfgklmprt'[c]).join('');
  for (let i = 2; i < 230; i++) tx.push(op(i, 'CARTE 05/01/26 ZO' + word(i) + 'U CB*4321', null));
  const calls = [];
  let running = 0, most = 0, first = true, early = false;
  const task = async (name, data) => {
    calls.push([name, data]);
    if (calls.length > 1 && first) early = true;
    most = Math.max(most, ++running);
    await new Promise(r => setTimeout(r, 30));
    running--;
    first = false;
    return { text: JSON.stringify(data.operations.map((o, i) => ({ i, cat: 'sorties', conf: 0.8, what: 'lieu', name: '', nc: 0, fmt: '', city: '', why: 'x', q: '' }))) };
  };
  __T.use(Object.assign(async () => ({}), { tx, task }));
  __T.TX()[5].ai = { name: 'Zoé', nc: 0.9, nameTry: 1 };
  __T.TX()[6].ai = { nameTry: 1 };
  await __T.aiAll(true);
  const sent = calls.flatMap(c => c[1].operations.map(o => o.libelle));
  return { names: calls.map(c => c[0]), sizes: calls.map(c => c[1].operations.length), sent, same: new Set(calls.map(c => JSON.stringify(c[1].categories))).size, most, early, kept: [__T.TX()[5].ai.name, __T.TX()[5].ai.nameTry, __T.TX()[6].ai.nameTry], done: __T.TX().filter(t => t.ai?.cat === 'sorties').length };
}"""
GROUND = """() => {
  const t = { lbl: 'CARTE 03/01/26 SVM STADE MISTRAL CB*4321', sug: 'S.v.m', amt: -900, d: '2026-01-03T12:30' };
  return {
    name: __T.ground(t, { name: 'Stade Mistral', nc: 0.9, conf: 0.9 }).name,
    fake: __T.ground(t, { name: 'Boulangerie Dupuis', nc: 0.9, conf: 0.9 }).name,
    fmt: __T.fmtOk('SVM Stade Mistral', t),
    q: decodeURIComponent(__T.webQ(t)),
  };
}"""
with sync_playwright() as p:
    b = getattr(p, ENG).launch()
    pg = b.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(TMP_URL + '/tcl.html')
    pg.wait_for_function('window.__T')
    for lbl, sug, want in LABELS:
        got = pg.evaluate('([l,s])=>__T.label(l,s)', [lbl, sug])
        ok('libellé ' + want, got == want, got)
    got = pg.evaluate("__T.label('VIR SEPA JEAN MARTIN','Jean Martin')")
    ok('nom d\'une personne masqué des deux côtés', 'martin' not in got, got)
    g = pg.evaluate(GROUND)
    ok('un nom lu dans le libellé est gardé', g['name'] == 'Stade Mistral', g)
    ok('un nom sorti de nulle part est jeté', g['fake'] == '', g)
    ok('mise en forme du libellé acceptée', g['fmt'] == 'SVM Stade Mistral', g)
    ok('la recherche porte les deux', 'stade mistral' in g['q'], g)
    r = pg.evaluate(RUN)
    ok('les deux noms partent au tri', LABELS[0][2] in r['sent'], r['sent'][:3])
    ok('un même nom court, deux lieux : deux demandes', sum('s v m)' in x for x in r['sent']) == 2, r['sent'][:3])
    ok('chaque commerçant une seule fois', len(r['sent']) == len(set(r['sent'])) == 230, len(r['sent']))
    ok('le premier lot part seul', not r['early'] and r['names'][:2] == ['classer', 'classer'], r['names'])
    ok('puis trois à la fois au plus', r['most'] == 3, r['most'])
    ok('mêmes catégories dans chaque lot', r['same'] == 1, r['same'])
    ok('un nom déjà demandé ne l’est pas de nouveau', r['kept'] == ['Zoé', 1, 1], r['kept'])
    ok('tout est classé', r['done'] == 230, r['done'])
    ok('zéro erreur', not errs, errs)
    b.close()
print('ÉCHECS', fails)
sys.exit(bool(fails))
