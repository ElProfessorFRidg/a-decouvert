# Moteur de la V2 : solde futur, « je peux ? », barre unique, défis, semaine, commerçant, « et si ». Données synthétiques.
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:900], flush=True)
    if not c:
        fails.append(n)


open('.tmp/brain.html', 'w').write(
    classique()
    .replace(
        'selWatch();\nboot();',
        """selWatch();window.__T={timeline,S:()=>S,TX:()=>TX,readBar,askRun,askName,forecast,untilPay,dailyPace,canBuy,goalEta,defiState,defiIdeas,defiName,weekData,merchantData,simRun,simNow,subs,balNow,
  start(L,s){demo=false;onbShown=true;TX=L;Object.assign(S,{wiped:true},s);reindex();location.hash='#accueil';render();return save(true)}};boot();""",
        1,
    )
)
# Quinze semaines : courses le lundi, livraison le vendredi, un abonnement, une paie le 5.
OPS = """() => {
  const p = x => String(x).padStart(2, '0'), now = new Date();
  const key = d => `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  const L = []; let i = 0;
  const add = (d, lbl, amt, cat, x = {}) => d <= now && L.push({ id: 'b' + i++, src: 'import', lbl, amt, bd: key(d), d: key(d) + 'T12:30', acct: 'A', cat, conf: 1, csrc: 'toi', userCat: true, ...x });
  for (let n = 105; n >= 0; n--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - n);
    if (d.getDay() === 1) add(d, 'CB LIDL', -2400, 'courses');
    if (d.getDay() === 5 && n > 3) add(d, 'CB UBER EATS', n > 50 ? -1800 : -2200, 'livraison');
    if (d.getDate() === 5) add(d, 'VIR SALAIRE BOULANGERIE', 60000, 'rev_job');
    if (d.getDate() === 12) add(d, 'PRLV SEPA NETFLIX', -1349, 'abo_video');
  }
  return __T.start(L, { goals: [{ n: 'Permis', t: 120000, s: 54000, d: key(new Date(now.getFullYear() + 1, 5, 1)), h: [] }], taux: 1100,
    bal: { amt: 20000, at: key(now), ts: now.getTime(), src: 'toi' } });
}"""

with sync_playwright() as p:
    g = getattr(p, ENG).launch().new_page()
    errs = []
    g.on('pageerror', lambda e: errs.append(str(e)))
    g.goto(TMP_URL + '/brain.html')
    g.wait_for_function('() => window.__T')
    g.evaluate(OPS)
    ev = g.evaluate

    names = "['Lidl', 'Uber Eats', 'Netflix', 'Le Gambrinus', 'Kebab du Nord']"
    now = 'new Date(2026, 11, 17)'
    R = lambda t: ev("([t]) => { const r = __T.readBar(t, { now: %s, names: %s }); if (r?.when) { const f = d => d && `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; r.when = [f(r.when.a), f(r.when.b)]; } return r; }" % (now, names), [t])
    for text, want in [
        ('kebab 8,50', {'k': 'add'}),
        ('kebab 8,50 hier soir', {'k': 'add'}),
        ('+20 argent de poche', {'k': 'add'}),
        ('je peux me payer un casque à 89 € ?', {'k': 'can', 'v': 8900, 'name': 'casque'}),
        ('89', {'k': 'can', 'v': 8900}),
        ('1 250 €', {'k': 'can', 'v': 125000}),
        ('budget sorties 80', {'k': 'budget', 'v': 8000, 'g': 'soiree'}),
        ('budget 600', {'k': 'budget', 'v': 60000, 'g': ''}),
        ('budget', {'k': 'open', 'to': 'budgets'}),
        ('objectif permis 1200', {'k': 'goal', 'v': 120000, 'name': 'permis'}),
        ('combien en livraison en novembre', {'k': 'ask', 'op': 'sum', 'cats': ['livraison'], 'when': ['2026-11-1', '2026-12-1']}),
        ("combien j'ai claqué chez uber eats cette année ?", {'k': 'ask', 'op': 'sum', 'mer': 'Uber Eats', 'when': ['2026-1-1', '2026-12-18']}),
        ('combien de fois lidl le mois dernier', {'k': 'ask', 'op': 'count', 'mer': 'Lidl', 'when': ['2026-11-1', '2026-12-1']}),
        ('dernière fois au gambrinus', {'k': 'ask', 'op': 'last'}),
        ('plus grosse dépense de septembre', {'k': 'ask', 'op': 'max', 'when': ['2026-9-1', '2026-10-1']}),
        ('où part mon argent', {'k': 'ask', 'op': 'top'}),
        ('courses par semaine', {'k': 'ask', 'cats': ['courses']}),
        ('sorties en janvier', {'k': 'ask', 'cats': ['g:soiree'], 'when': ['2026-1-1', '2026-2-1']}),
        ('netflix', {'k': 'merchant', 'name': 'Netflix'}),
        ('uber eats', {'k': 'merchant', 'name': 'Uber Eats'}),
        ('bouffe', {'k': 'ask', 'cats': ['g:bouffe']}),
        ('trier', {'k': 'open', 'to': 'trier'}),
        ('mes abonnements', {'k': 'open', 'to': 'abonnements'}),
        ('zorglub', {'k': 'search', 'q': 'zorglub'}),
        ('', None),
    ]:
        r = R(text)
        ok(f'barre : « {text} »', r is None if want is None else r and all(r.get(k) == v for k, v in want.items()), r)

    ok('réponse : somme juste', ev("""() => { const r = __T.askRun(__T.readBar('combien chez lidl depuis toujours', { names: ['Lidl'] })); return r.tot === r.n * 2400 && r.n >= 14 }"""))
    ok('réponse : nombre de fois', ev("""() => __T.askRun(__T.readBar('combien de fois uber eats sur les 3 derniers mois', { names: ['Uber Eats'] })).n >= 8"""))
    ok('réponse : six mois au plus, sans mois vide avant le premier relevé', ev("""() => { const m = __T.askRun(__T.readBar('courses', {})).months; return m.length >= 4 && m.length <= 6 && m[0].v >= 0 }"""))

    f = ev('() => { const f = __T.forecast(60); return { v: f.V, now: f.now, day: f.day, known: f.known, ev: f.ev.map(e => [e.k, e.v]), k: f.K, low: f.low } }')
    ok('futur : part du solde du jour', f['known'] and abs(f['v'][0] - f['now']) <= sum(abs(e[1]) for e in f['ev'] if e[0] == f['k'][0]), f['v'][:3])
    ok('futur : 61 jours', len(f['v']) == 61 and len(f['k']) == 61)
    ok('futur : paie et abonnement placés', any(e[1] == 60000 for e in f['ev']) and any(e[1] == -1349 for e in f['ev']), f['ev'])
    ok('futur : le plus bas est bien le plus bas', f['v'][f['low']] == min(f['v']))
    ok('futur : rythme sans l’abonnement', 450 <= f['day'] <= 750, f['day'])

    t = ev('''() => { const t = __T.timeline(60, 60), now = __T.balNow().v;
      const bad = t.K.slice(1, t.at + 1).filter((k, i) => t.V[i + 1] - t.V[i] !== __T.TX().filter(x => x.bd === k).reduce((s, x) => s + x.amt, 0));
      return { n: t.K.length, at: t.at, same: t.V[t.at] === now, bad, order: t.K.every((k, i) => !i || k > t.K[i - 1]) } }''')
    ok('ligne du temps : 60 jours avant, 60 après, aujourd’hui au solde actuel', t['n'] == 121 and t['at'] == 60 and t['same'], t)
    ok('ligne du temps : chaque jour passé bouge de ses opérations', not t['bad'] and t['order'], t)

    c = ev('() => [500, 8900, 90000].map(v => { const c = __T.canBuy(v); return { k: c.k, h: c.hours, after: c.after, before: c.before, left: c.left, when: c.when, goal: c.goal } })')
    ok('je peux : 5 € oui', c[0]['k'] == 'oui', c[0])
    ok('je peux : 900 € non', c[2]['k'] == 'non', c[2])
    ok('je peux : heures de travail', abs(c[1]['h'] - 8900 / 1100) < 0.01, c[1])
    ok('je peux : par jour baisse', c[1]['after'] < c[1]['before'], c[1])

    ok('et si : couper livraison fait gagner', ev("""() => { __T.S().sim = { red: { bouffe: 50 }, cut: [], more: 0 }; const r = __T.simRun(); return r.gain > 0 && r.b.V.at(-1) > r.a.V.at(-1) }"""))
    ok('et si : abonnement coupé', ev("""() => { const k = __T.subs().find(s => s.amt === 1349).k; __T.S().sim = { cut: [k] }; const r = __T.simRun(); return r.gain === 1349 && !r.b.ev.some(e => e.v === -1349) }"""))

    d = ev("""() => { const D = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10) };
      const s = x => { const r = __T.defiState(x); return [r.k, r.day, r.spent] };
      return { lost: s({ c: 'livraison', n: 14, a: D(-20) }), run: s({ c: 'livraison', n: 7, a: D(-1) }), max: s({ c: '', n: 14, a: D(-13), max: 100000 }), name: __T.defiName({ c: 'livraison', n: 7 }), ideas: __T.defiIdeas() } }""")
    ok('défi : raté dès la première livraison', d['lost'][0] == 'raté', d)
    ok('défi : en cours, jour 2', d['run'][:2] == ['cours', 2], d)
    ok('défi : plafond suivi', d['max'][0] == 'cours' and d['max'][2] > 0, d)
    ok('défi : nom', d['name'] == '7 jours sans livraison', d['name'])
    ok('défi : livraison proposée, avec un gain', any(i['c'] == 'livraison' and i['gain'] > 0 for i in d['ideas']), d['ideas'])

    w = ev('() => { const w = __T.weekData(-1); return { tot: w.tot, days: w.days.map(d => d.v), avg: w.avg, n: w.L.length } }')
    ok('semaine : total égal aux jours', w['tot'] == sum(w['days']) and w['tot'] > 0, w)
    m = ev('() => { const m = __T.merchantData("Uber Eats"); return { n: m.n, tot: m.tot, every: m.every, dow: m.dow, price: m.price, rank: m.rank } }')
    ok('commerçant : tous les 7 jours, le vendredi', m['every'] == 7 and m['dow'] == 4, m)
    ok('commerçant : prix en hausse', m['price'] == {'from': 1800, 'to': 2200}, m)
    ok('commerçant inconnu : rien', ev('() => __T.merchantData("Rien") === null'))
    ok('aucune erreur', not errs, errs)

print('test_brain :', 'OK' if not fails else f'{len(fails)} échec(s)')
sys.exit(bool(fails))
