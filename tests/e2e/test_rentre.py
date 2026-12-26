# Ce qui rentre : heures de boulot, paie attendue et reçue, dettes entre potes, partage d'une dépense. Données synthétiques.
import json
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, billet, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []
flat = lambda x: json.dumps(x, ensure_ascii=False).replace('\xa0', ' ').replace('\u202f', ' ')


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:900], flush=True)
    if not c:
        fails.append(n)


for name, page in (('rentre', billet()), ('rentre_classique', classique())):
    open(f'.tmp/{name}.html', 'w').write(page.replace('selWatch();\nboot();', 'selWatch();window.__T=x=>eval(x);\nboot();', 1))

FAKE = """(() => {
  window.sent = [];
  window.nativeUsable = async () => { while (document.getElementById('boot')) await new Promise(r => setTimeout(r, 50)); };
  window.nativeVault = window.nativeClaude = { linked: false, address: '' };
  window.nativeApp = {
    version: '1', build: '1', system: '18.5', can: n => ['night', 'go', 'widgets', 'reminders'].includes(n),
    check: async () => ({}), restart() {}, copy() {},
    tell: async (action, value) => { sent.push([action, JSON.parse(JSON.stringify(value ?? null))]); return { saved: true, allowed: true, on: true, opened: true }; },
  };
  localStorage.setItem('budget-perso-iphone', JSON.stringify({ widgets: true, reminders: true }));
  window.shared = [];
  navigator.share = async x => { shared.push(x.text); };
})()"""
START = """(L, s) => {
  window.__L = L; window.__s = s || {};
  return __T(`(()=>{demo=false;onbShown=true;TX=__L;S={...JSON.parse(JSON.stringify(DEF)),wiped:true,budget:50000,imports:[{id:'i',at:Date.now(),status:'ok'}],...__s};reindex();rebuildCats();_ba=null;render()})()`);
}"""

with sync_playwright() as p:
    browser = getattr(p, ENG).launch()
    phone = lambda: browser.new_context(viewport={'width': 390, 'height': 844}, locale='fr-FR', reduced_motion='reduce').new_page()
    g = phone()
    g.add_init_script(FAKE)
    errs = []
    g.on('pageerror', lambda e: errs.append(str(e)))
    g.goto(TMP_URL + '/rentre.html')
    g.wait_for_function("!!window.__T && !document.getElementById('boot')")
    T = lambda js: g.evaluate('js => __T(js)', js)
    W = g.wait_for_timeout
    go = lambda h: (g.evaluate('h => { location.hash = "#" + h; }', h), W(200))
    tap = lambda q: (g.evaluate('q => { const e = document.querySelector(q); if (!e) throw new Error("absent : " + q); e.click(); }', q), W(160))
    fill = lambda q, v: g.evaluate('([q, v]) => { const e = document.querySelector(q); e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); }', [q, v])
    txt = lambda q: g.evaluate('q => (document.querySelector(q)?.innerText || "").replace(/[\\s\\u202f\\u00a0]+/g, " ").trim()', q)
    start = lambda L=(), s=None: g.evaluate('([L, s]) => (' + START + ')(L, s)', [list(L), s or {}])
    day = lambda n: T(f'ymd(addD(new Date(),{n}))')
    ids = iter(range(10**6))

    def op(d, lbl, cents, cat='courses', **x):
        return {'id': f't{next(ids)}', 'src': 'import', 'lbl': lbl, 'amt': cents, 'bd': d, 'd': d + 'T12:30', 'acct': 'A', 'cat': cat, 'conf': 1, 'csrc': 'toi', 'userCat': True, **x}

    def drag(q, dx, dy):
        """Un doigt posé au milieu de l'élément, déplacé en dix pas."""
        g.evaluate("""async ([q, dx, dy]) => {
          const e = document.querySelector(q), r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
          const at = (t, k) => new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, clientX: x + dx * k, clientY: y + dy * k });
          e.setPointerCapture = () => {};
          e.dispatchEvent(at('pointerdown', 0));
          const to = e.closest('.jbs') || e;
          for (let k = 1; k <= 10; k++) to.dispatchEvent(at('pointermove', k / 10));
          to.dispatchEvent(at('pointerup', 1));
        }""", [q, dx, dy])
        W(420)

    # Le prix d'un créneau
    J = {'id': 'j1', 'n': 'Boulangerie Martin', 'r': 1000, 'pd': 5, 'nx': True, 'cut': 0}
    start(s={'jobs': [J]})
    cts = lambda d, a, b, p=0, **k: (g.evaluate('k => { window.__k = k; }', k), T(f"Object.assign(S.jobs[0],{{sun:0,hol:0,nt:0}},__k),shiftCents({{d:'{d}',a:{a},b:{b},p:{p},j:'j1'}})"))[1]
    ok('heures : 4 h à 10 €', cts('2026-03-11', 540, 780) == 4000)
    ok('heures : la pause ne se paie pas', cts('2026-03-11', 540, 1020, 60) == 7000)
    ok('heures : dimanche majoré', cts('2026-03-15', 540, 780, sun=50) == 6000)
    ok('heures : 14 juillet et lundi de Pâques', cts('2026-07-14', 540, 780, hol=100) == 8000 and cts('2026-04-06', 540, 780, hol=100) == 8000 and cts('2026-04-07', 540, 780, hol=100) == 4000)
    ok('heures : dimanche férié, une seule majoration, la plus forte', cts('2026-11-01', 540, 780, sun=20, hol=50) == 6000)
    # Samedi 20 h à dimanche 2 h : 1 h normale, 3 h de nuit, 2 h de nuit et de dimanche
    ok('heures : nuit à cheval sur dimanche', cts('2026-03-14', 1200, 1560, nt=25, sun=50) == 1000 + 3 * 1250 + 2 * 1750, cts('2026-03-14', 1200, 1560, nt=25, sun=50))

    # Première fois
    start([op(T("ymOf(-2)+'-07'"), 'VIR SALAIRE BOULANGERIE MARTIN', 40000, 'rev_job'), op(T("ymOf(-1)+'-07'"), 'VIR SALAIRE BOULANGERIE MARTIN', 40000, 'rev_job')])
    go('boulot')
    ok('première fois : nom et jour tirés du dernier salaire', g.evaluate("() => [document.querySelector('#j0N').value, document.querySelector('#j0D').value]") == ['Boulangerie Martin', '7'], g.evaluate("() => [document.querySelector('#j0N').value, document.querySelector('#j0D').value]"))
    ok("première fois : le réglage d'usine n'est pas présenté comme le tien", g.evaluate("() => document.querySelector('#j0R').value") == '')
    tap('[data-j0ok]')
    ok("première fois : rien sans le prix de l'heure", T('jobsOf().length') == 0)
    fill('#j0R', '12')
    tap('[data-j0n="0"]')
    tap('[data-j0ok]')
    ok('première fois : le brut devient du net', T('S.jobs[0].r') == 936 and T('S.taux') == 936, T('S.jobs[0]'))
    T('S.jobs[0].r=1000')

    # Poser, étirer, déplacer
    g.evaluate("""() => { const d = document.querySelectorAll('.jbd')[2], r = d.getBoundingClientRect(); d.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + 9, clientY: r.top + 24 * 2 + 3 })); }""")
    W(200)
    lo = g.evaluate("() => +document.querySelector('#jbG').dataset.lo")
    s = T('S.shifts[0]')
    ok('poser : un appui crée 4 h à cette heure-là', T('S.shifts.length') == 1 and s['a'] == (lo + 2) * 60 and s['b'] - s['a'] == 240, s)
    ok('poser : sa somme est sur le bloc et sur la semaine', '40 €' in txt('.jbs') and '4 h, 40 €' in txt('#jbT'), [txt('.jbs'), txt('#jbT')])
    drag('.jbs [data-jbh="b"]', 0, 24 * 1.5)
    ok('étirer : la poignée du bas ajoute 1 h 30', T('S.shifts[0].b') - s['b'] == 90 and T('S.shifts[0].a') == s['a'], T('S.shifts[0]'))
    w = g.evaluate("() => document.querySelector('.jbd').getBoundingClientRect().width")
    drag('.jbs', w, -24)
    n = T('S.shifts[0]')
    ok('déplacer : un jour plus tard, une heure plus tôt, même durée', n['d'] == T(f"ymd(addD(E.pYMD('{s['d']}'),1))") and n['a'] == s['a'] - 60 and n['b'] - n['a'] == 330, n)
    ok('déplacer : le bloc reste choisi', g.evaluate("() => document.querySelector('.jbs').getAttribute('aria-pressed')") == 'true')
    g.evaluate("() => document.querySelector('.jbs').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))")
    W(150)
    ok('clavier : une flèche décale de 15 minutes', T('S.shifts[0].a') == n['a'] + 15)
    tap('[data-jbp="30"]')
    ok('pause : retirée de la somme', T('shiftMin(S.shifts[0])') == 300 and '50,00 €' in txt('#jbV'), txt('#jbV'))
    fill('#jbZ', '01:00')
    W(150)
    ok('heure tapée : une fin après minuit passe au lendemain', T('S.shifts[0].b') == 1500, T('S.shifts[0]'))
    tap('[data-jbx]')
    tap('#toast button')
    ok('supprimer : annulable', T('S.shifts.length') == 1)
    tap('[data-jbw="1"]')
    tap('[data-jbcopy]')
    ok("semaine d'avant : recopiée d'un geste", T('S.shifts.length') == 2 and T("E.dayDiff(S.shifts[1].d,S.shifts[0].d)") == 7)
    ok('doublon : deux fois le même sur une photo, un seul posé', T("(d=>{const n=shiftAdd([{d,a:600,b:700},{d,a:600,b:700}]);shiftDrop(n.map(x=>x.id));return n.length})(ymd(addD(new Date(),40)))") == 1)
    ok('doublon : un créneau qui en recouvre un autre est refusé', T('shiftAdd([{...S.shifts[0]}]).length') == 0)

    # La paie du mois, puis le virement
    m1 = T('ymOf(-1)')
    pay = T("ymOf(0)+'-02'")
    J = {'id': 'j1', 'n': 'Boulangerie Martin', 'r': 1000, 'pd': 2, 'nx': True, 'cut': 0}
    hrs = [{'id': f's{i}', 'j': 'j1', 'd': f'{m1}-{d:02d}', 'a': 540, 'b': 1020, 'p': 0} for i, d in enumerate([2, 9, 16, 23, 27])]
    start([op(T("ymOf(-1)+'-02'"), 'VIR SALAIRE BOULANGERIE MARTIN', 39000, 'rev_job'), op(T("ymOf(-2)+'-02'"), 'VIR SALAIRE BOULANGERIE MARTIN', 41000, 'rev_job'), op(pay, 'VIR SALAIRE BOULANGERIE MARTIN', 38400, 'rev_job')], {'jobs': [J], 'shifts': hrs, 'taux': 1000})
    P = T(f"(p=>({{v:p.v,min:p.min,at:p.at,real:p.real?.amt,gap:payGap(p)}}))(payOf(S.jobs[0],'{m1}'))")
    ok('paie : 40 h attendues, virement reconnu, écart juste', P == {'v': 40000, 'min': 2400, 'at': pay, 'real': 38400, 'gap': -1600}, P)
    go('boulot')
    ok('paie : le manque se lit dans la liste', 'il manque 16 €' in txt('#v-boulot'), txt('#v-boulot'))
    if T('E.dayDiff(mToday(),%r)<=25' % pay):
        go('mois')
        ok("paie : l'accueil le dit", 'Il manque sur ta paie' in txt('#v-mois') and '16 €' in txt('#v-mois .lvb'), txt('#v-mois .lvb'))
    T(f"paySheet('j1','{m1}')")
    W(150)
    ok("paie : l'écart en heures", '1 h 35' in txt('#sheet') or '1 h 36' in txt('#sheet'), txt('#sheet'))
    tap('#pyM')
    ok('paie : le message donne les deux sommes', g.evaluate("() => shared.length === 1 && /40 h/.test(shared[0]) && /400,00/.test(shared[0]) && /384,00/.test(shared[0])"), g.evaluate('() => shared'))
    ok("paie : demandé, l'accueil n'insiste plus", T('S.jobs[0].ask') == m1 and T('inNews()') is None, T('inNews()'))
    tap('#pyO')
    ok("paie : « c'est normal » apprend le vrai prix", T('S.jobs[0].r') == 960 and T(f"payGap(payOf(S.jobs[0],'{m1}'))") == 0, T('S.jobs[0]'))

    # Heures à venir : la prévision les suit
    tm = T('ymOf(1)')
    start([op(T(f"ymOf({-i})+'-02'"), 'VIR SALAIRE BOULANGERIE MARTIN', 30000, 'rev_job') for i in (0, 1, 2, 3)], {'jobs': [J], 'shifts': [{'id': f'z{i}', 'j': 'j1', 'd': T(f"ymOf(0)+'-{d:02d}'"), 'a': 540, 'b': 1020, 'p': 0} for i, d in enumerate([1, 6, 12, 19, 26])], 'bal': {'amt': 10000, 'at': day(0), 'ts': 1, 'src': 'toi'}})
    F = T(f"(f=>f.ev.filter(e=>e.v>0).map(e=>[e.k,e.v]))(forecast(75))")
    est = T("payNext(S.jobs[0],30000).est")
    ok('prévision : la prochaine paie vaut les heures posées, la suivante la paie habituelle', len(F) >= 2 and F[0] == [f'{tm}-02', est] and F[1][1] == 30000 and est >= 40000, [F, est])

    # Un service en cours : le compteur tourne, l'écran verrouillé suit
    now = T('(d=>d.getHours()*60+d.getMinutes())(new Date())')
    a, b = max(0, now - 60), max(0, now - 60) + 240
    start([op(day(-1), 'CB EPICERIE', -900)], {'jobs': [J], 'shifts': [{'id': 'live', 'j': 'j1', 'd': day(0), 'a': a, 'b': b, 'p': 0}]})
    go('plan')
    ok('plan : la tuile est en direct', 'au boulot' in txt('.inx.on'), txt('.ins'))
    go('boulot')
    x = g.evaluate("() => document.querySelector('#jbN').textContent")
    W(4200)
    y = g.evaluate("() => document.querySelector('#jbN').textContent")
    num = lambda t: float(t.replace('€', '').replace(',', '.').replace('\u202f', ''))
    ok('direct : la somme monte toute seule', 0 < num(y) - num(x) < 0.05, [x, y])
    W(700)
    n = g.evaluate("() => sent.filter(x => x[0] === 'night').at(-1)?.[1]")
    ok("direct : l'écran verrouillé a sa barre et sa fin", n and n['id'] == 'live' and n['until'] == T('shiftTime(S.shifts[0],S.shifts[0].b)') and '40 €' in flat(n['views']) and n['views']['lock']['open'] == 'boulot', n)
    book = g.evaluate("() => sent.filter(x => x[0] === 'widgets').at(-1)?.[1]")
    w = next((x for x in (book or {}).get('widgets', []) if x['id'] == 'boulot'), None)
    ok('widget : pendant le service, une barre qui avance seule', w and any('"live"' in json.dumps(e['views']['small']) and e['at'] <= T('Date.now()') for e in w['entries']), w)
    ok("widget : la fin du service change l'image", w and any(e['at'] == n['until'] and 'Pose tes heures' in flat(e['views']['small']) for e in w['entries']), w and [e['at'] for e in w['entries']])
    T('shiftDrop(["live"]),save(),render()')
    W(1200)
    ok("direct : retiré quand le service s'arrête", g.evaluate("() => sent.filter(x => x[0] === 'night').at(-1)?.[1]") is None)

    # Photo du planning
    g.evaluate("""() => { window.__calls = []; window.__plan = [];
      __T(`(()=>{sample=Object.assign(async()=>({}),{task:async(n,d,o)=>{__calls.push([n,JSON.parse(JSON.stringify(d)),!!o.images]);return{text:JSON.stringify(__plan.shift())}}});S.ia=true;canImg=true;S.shifts=[];render()})()`); }""")
    ok('planning : le bouton photo est là', 'Photo du planning' in txt('#v-boulot'))
    d1, d2 = day(1), day(2)
    g.evaluate("([d1, d2]) => { __plan = [{ creneaux: [], noms: ['Zoé', 'Marc <b>'] }, { creneaux: [{ date: d1, debut: '22:00', fin: '02:00', pause: 0 }, { date: d2, debut: '09:00', fin: '13:00', pause: 15 }, { date: 'x', debut: '', fin: '', pause: 0 }], noms: [] }]; }", [d1, d2])
    T("planRead(new Blob(['x'],{type:'image/jpeg'}))")
    W(300)
    ok('planning : plusieurs noms, il demande lequel', 'Lequel est à toi' in txt('#sheet') and g.evaluate("() => !document.querySelector('#sheet b b')"), txt('#sheet'))
    tap('[data-nom="Zoé"]')
    W(300)
    ok('planning : deux créneaux lus, rien de posé sans accord', g.evaluate("() => document.querySelectorAll('[data-psi]').length") == 2 and T('S.shifts.length') == 0, txt('#sheet'))
    tap('#psOk')
    ok('planning : posé, la nuit passe minuit', T('S.shifts.map(s=>[s.d,s.a,s.b,s.p])') == [[d1, 1320, 1560, 0], [d2, 540, 780, 15]], T('S.shifts'))
    ok('planning : la photo et le nom choisi, rien de plus', g.evaluate('() => __calls') == [['planning', {'jour': day(0), 'qui': ''}, True], ['planning', {'jour': day(0), 'qui': 'Zoé'}, True]], g.evaluate('() => __calls'))

    # Phrases de la barre Écrire
    B = lambda q: g.evaluate("q => { const c = __T(`readBar(${JSON.stringify(q)})`); return c && JSON.parse(JSON.stringify(c)); }", q)
    now_d = T('new Date().getDay()')
    sat = day((6 - now_d) % 7)
    for q, want in [
        ('boulot samedi 14h-20h30', {'d': sat, 'a': 840, 'b': 1230}),
        ('boulot 22h-2h', {'d': day(0), 'a': 1320, 'b': 1560}),
        ('je bosse demain de 9h à 13h', {'d': day(1), 'a': 540, 'b': 780}),
        ("j'ai bossé hier de 8 h à 12 h", {'d': day(-1), 'a': 480, 'b': 720}),
    ]:
        r = B(q)
        ok(f'écrire : « {q} »', r and r['k'] == 'shift' and {k: r['s'][k] for k in want} == want, r)
    for q, who, v, why in [('Paul me doit 12 resto', 'Paul', 1200, 'resto'), ('léa me doit 7,50 € pour le ciné', 'Léa', 750, 'ciné'), ('je dois 8 à Tom', 'Tom', -800, ''), ('je dois 15€ à Inès pour les courses', 'Inès', -1500, 'courses'), ('je dois 8 à Tom resto', 'Tom', -800, 'resto'), ('je dois 8 à Tom kebab', 'Tom', -800, 'kebab'), ('Léa Petit me doit 20', 'Léa Petit', 2000, ''), ('je dois 9 à Léa Petit pour le ciné', 'Léa Petit', -900, 'ciné')]:
        r = B(q)
        ok(f'écrire : « {q} »', r and r['k'] == 'due' and [r['who'], r['v'], r['why']] == [who, v, why], r)
    for q, k in [('kebab 8,50', 'add'), ('je peux 30 ?', 'can'), ('budget resto 40', 'budget'), ('boulot', 'open'), ('dettes', 'open'), ('sortie 25', 'night'), ('combien en courses ce mois-ci', 'ask'), ('on me doit', 'open')]:
        r = B(q)
        ok(f'écrire : « {q} » inchangé', r and r['k'] == k, r)

    # Dettes : l'ancienne forme reprise, le virement qui solde
    resto = op(day(-6), 'CB LE COMPTOIR', -4500, 'resto', owed={'who': 'Paul', 'amt': 1500, 'at': day(-6)})
    start([resto])
    T('migrateLinks()')
    ok("reprise : la dette d'avant passe dans les comptes, une seule fois", T('S.dus.length') == 1 and T("!TX[0].owed") and T('(migrateLinks(),S.dus.length)') == 1 and T('owedList()[0].left') == 1500, T('S.dus'))
    T(f"TX.push({{id:'v1',src:'import',lbl:'VIR INST PAUL DURAND',amt:1500,bd:'{day(-1)}',d:'{day(-1)}T10:00',acct:'A',cat:'a_classer',conf:0}}),reindex(),autoLink(),render()")
    ok('virement : le bon nom et la bonne somme soldent', T('dueBook().length') == 0 and T("BYID.get('v1').cat") == 'rev_remb' and T("refundShare(BYID.get(S.dus[0].tx))") == 1500, T('S.dus'))

    # Une dépense, trois personnes, deux virements
    big = op(day(-5), 'CB PIZZERIA ROMA', -6000, 'resto')
    small = op(day(-4), 'CB CINEMA', -2000, 'cine')
    D = lambda i, who, v, **k: {'id': i, 'who': who, 'v': v, 'at': day(-5), **k}
    inn = lambda i, lbl, v, d=-1: {'id': i, 'src': 'import', 'lbl': lbl, 'amt': v, 'bd': day(d), 'd': day(d) + 'T10:00', 'acct': 'A', 'cat': 'a_classer', 'conf': 0}
    start([big, small, inn('v2', 'VIR LEA PETIT', 2500), inn('v3', 'VIR TOM GRAND', 2000)], {'dus': [D('d1', 'Léa', 1500, tx=big['id']), D('d2', 'Tom', 2000, tx=big['id']), D('d3', 'Léa', 1000, tx=small['id'])]})
    T('autoLink(),render()')
    ok('à plusieurs : un virement pour deux dépenses, chacun sa part', T('dueBook().length') == 0 and T(f"[refundShare(BYID.get('{big['id']}')),refundShare(BYID.get('{small['id']}'))]") == [3500, 1000], [T('dueBook()'), T(f"[refundShare(BYID.get('{big['id']}')),refundShare(BYID.get('{small['id']}'))]")])
    T("dueSheet('d3')")
    tap('#duE')
    T('autoLink(),render()')
    ok('pas réglé : rouvre pour de bon, le virement ne resolde pas', T("dueLeft(S.dus.find(d=>d.id==='d3'))") == 1000, T('S.dus'))
    start([big, small, inn('v2', 'VIR LEA PETIT', 2500), inn('v3', 'VIR TOM GRAND', 2000)], {'dus': [D('d1', 'Léa', 1500, tx=big['id']), D('d2', 'Tom', 2000, tx=big['id']), D('d3', 'Léa', 1000, tx=small['id'])]})
    T('autoLink(),render()')
    T("TX=TX.filter(t=>t.id!=='v3'),reindex(),render()")
    ok("import annulé : la dette se rouvre", T('dueBook().map(p=>[p.who,p.net])') == [['Tom', 2000]], T('dueBook()'))

    shop = op(day(-6), 'CB GRAND MAGASIN', -4000, 'courses')
    start([shop, op(day(-2), 'CARTE GRAND MAGASIN AVOIR', 1000, 'rev_remb')], {'dus': [D('d1', 'Tom', 1000, tx=shop['id'])]})
    T("linkRefund(TX[1],[TX[0].id]),render()")
    ok("avoir du magasin : il ne solde pas la dette de Tom", T('refundShare(TX[0])') == 1000 and T('dueBook()[0]?.net') == 1000, T('dueBook()'))

    # Comptes nets, et ce que je dois
    start([inn('v4', 'VIR MARC LEROY', 1200), op(day(-1), 'VIR VERS ZOE BLANC', -900, 'transfert')], {'dus': [D('d1', 'Marc', 2000, why='Essence'), D('d2', 'Marc', -800, why='Kebab'), D('d3', 'Zoé', -900)]})
    T('autoLink(),render()')
    ok('comptes nets : 20 moins 8, un virement de 12 solde tout', T('dueBook().length') == 0, T('dueBook()'))

    # Le doute se demande
    start([inn('v5', 'VIR MME K BERNARD', 1500), op(T("ymOf(-1)+'-10'"), 'VIR AIDE', 1500, 'rev_aide'), op(day(-2), 'CB ZOE COIFFURE', -900, 'coiffeur')], {'dus': [D('d1', 'Karima', 1500, why='Concert'), D('d2', 'Zoé', -900)]})
    T('autoLink()')
    go('dettes')
    ok('doute : bonne somme, nom inconnu, il demande', T('dueBook().length') == 2 and "C'est Karima ?" in txt('.duq'), txt('#v-dettes'))
    ok('doute : un paiement par carte chez « Zoé Coiffure » ne rembourse pas Zoé', T("dueBook().some(p=>p.who==='Zoé')") and g.evaluate("() => document.querySelectorAll('.duq').length") == 1)
    tap('[data-duy]')
    ok('doute : oui solde et retient le nom', T('dueBook().map(p=>p.who)') == ['Zoé'] and T("S.pals.karima.length") == 1, T('S.pals'))
    T(f"S.dus.push({{id:'d9',who:'Karima',v:700,at:'{day(-1)}'}}),TX.push({{id:'v6',src:'import',lbl:'VIR MME K BERNARD',amt:700,bd:'{day(0)}',d:'{day(0)}T10:00',acct:'A',cat:'a_classer',conf:0}}),reindex(),autoLink(),render()")
    ok('doute : la fois suivante, tout seul', T("dueBook().some(p=>p.who==='Karima')") is False, T('dueBook()'))
    start([inn('v7', 'VIR NINA ROUX', 1000)], {'dus': [D('d1', 'Nina', 2500)]})
    T('autoLink(),render()')
    ok('acompte : le nom y est, pas la somme, il demande', 'Nina te doit 25 €' in txt('.duq'), txt('.duq'))
    tap('[data-duy]')
    ok("acompte : il reste 15 €", T('dueBook()[0].net') == 1500)
    start([inn('v8', 'VIR OSCAR', 1000)], {'dus': [D('d1', 'Ana', 1000)]})
    T('autoLink(),render()')
    tap('[data-dux]')
    ok('non : la question ne revient pas', g.evaluate("() => !document.querySelector('.duq')") and T('dueBook()[0].net') == 1000)

    # Partager une dépense au doigt
    start([op(day(0), 'CB LE COMPTOIR', -3000, 'resto')])
    go('dettes')
    tap('[data-dus]')
    fill('#shW', 'Inès')
    tap('#shA')
    fill('#shW', 'tom')
    tap('#shA')
    ok('partage : parts égales au départ', g.evaluate("() => [...document.querySelectorAll('[data-shv]')].map(i => i.value)") == ['10,00', '10,00'], txt('#sheet'))
    w = g.evaluate("() => document.querySelector('#shB').getBoundingClientRect().width")
    drag('[data-shg="0"]', -w / 6, 0)
    ok('partage : tirer la poignée donne 5 € de plus à la voisine', g.evaluate("() => [...document.querySelectorAll('[data-shv]')].map(i => i.value)") == ['15,00', '10,00'] and txt('#shM') == '5,00 €', [txt('#shM'), g.evaluate("() => [...document.querySelectorAll('[data-shv]')].map(i => i.value)")])
    g.evaluate("() => { const i = document.querySelectorAll('[data-shv]')[1]; i.focus(); i.value = '99'; i.dispatchEvent(new Event('input', { bubbles: true })); }")
    ok('partage : une part ne dépasse jamais le reste', txt('#shM') == '0,00 €')
    tap('#shE')
    tap('#shOk')
    ok('partage : deux dettes, la même dépense', T("S.dus.map(d=>[d.who,d.v,d.tx===TX[0].id])") == [['Inès', 1000, True], ['Tom', 1000, True]], T('S.dus'))
    ok('dettes : le total et les barres', txt('#v-dettes h1') == '20€' and g.evaluate("() => document.querySelectorAll('.dub [data-dup]').length") == 2, txt('#v-dettes'))
    tap('[data-dup="ines"]')
    tap('[data-dut="cru"]')
    m = g.evaluate("() => document.querySelector('#duM').value")
    ok('relance : la somme et la raison y sont', 'Inès' in m and '10 €' in m.replace('\u202f', ' ').replace('\xa0', ' ') and 'Comptoir' in m, m)
    g.evaluate('() => { shared.length = 0; }')
    tap('#duS')
    ok('relance : partagée et datée', g.evaluate('() => shared.length') == 1 and "relancé aujourd'hui" in txt('.dub'), txt('.dub'))
    tap('[data-dup="tom"]')
    tap('#duR')
    ok('réglé : une dette de moins, annulable', T('dueBook().length') == 1)
    tap('#toast button')
    ok('réglé : annulé', T('dueBook().length') == 2)

    # « Partage 30 avec Tom et Zoé », « Paul me doit 12 resto »
    T("S.dus=[],render(),writeSheet('partage 30 avec Tom et Zoé')")
    W(150)
    ok('écrire : le partage montre la part de chacun', '10,00 €' in txt('#wrA') and 'chacun' in txt('#wrA'), txt('#wrA'))
    tap('[data-wgo]')
    W(200)
    tap('#shOk')
    ok('écrire : partagé', T('S.dus.map(d=>[d.who,d.v])') == [['Tom', 1000], ['Zoé', 1000]], T('S.dus'))
    T("writeSheet('partage 77 avec Tom')")
    ok('écrire : aucune dépense de cette somme, il le dit', 'Aucune dépense de 77 €' in txt('#wrA') and g.evaluate("() => !document.querySelector('[data-wgo]')"), txt('#wrA'))
    T("closeSheet(true),S.dus=[],writeSheet('Paul me doit 12 resto')")
    tap('[data-wgo]')
    ok('écrire : la dette se pose sur la dépense dont on parle', T('S.dus.map(d=>[d.who,d.v,d.tx===TX[0].id])') == [['Paul', 1200, True]], T('S.dus'))

    # Rien d'une personne chez Claude, rien d'injectable
    T("S.dus.push({id:'x1',who:'<img src=x onerror=window.PWN=1>',v:500,at:mToday(),why:'<b>x'}),S.jobs=[{id:'j\"1',n:'<i>Chez</i>',r:1000,pd:5,nx:true}],render()")
    go('boulot')
    go('plan')
    go('dettes')
    T("duePal(dueBook()[1].k)")
    W(150)
    ok('noms piégés : affichés tels quels', not g.evaluate('() => window.PWN') and g.evaluate("() => !document.querySelector('.view img, #sheet img, .view i > i')"))
    ok('Claude : les sommes, jamais les noms', 'Paul' not in str(T('qFacts()')) and '17 €' in flat(T('qFacts()')), T('qFacts()'))
    T('closeSheet(true)')
    bad = {'app': 'budget-perso', 'TX': [], 'S': {'jobs': [{'id': 'a', 'n': 'B', 'r': 'x', 'pd': 5}, {'id': 'b', 'n': 'C', 'r': 900, 'pd': 5}], 'shifts': [{'id': 'a', 'd': '2026-01-01', 'a': 0, 'b': 1e9}, {'id': 'b', 'd': '<x>', 'a': 0, 'b': 60}, {'id': 'c', 'd': '2026-01-01', 'a': 60, 'b': 120}], 'dus': [{'id': 'a', 'who': 'A', 'v': 1.5, 'at': '2026-01-01'}, {'id': 'b', 'who': 'B', 'v': 500, 'at': '2026-01-01', 'by': {'x': 'y'}}, {'id': 'c', 'who': 'C', 'v': 500, 'at': '2026-01-01'}], 'pren': {}}}
    r = g.evaluate('o => { window.__o = o; return __T("(r=>[r.S.jobs.length,r.S.shifts.length,r.S.dus.length,r.S.pren??null])(E.checkBackup(__o,DEF))"); }', bad)
    ok('sauvegarde abîmée : seules les bonnes lignes entrent', r == [1, 1, 1, None], r)

    # Exemple : ce qu'il montre ne reste pas
    T("(()=>{TX=[];S={...JSON.parse(JSON.stringify(DEF))};loadDemo();location.hash='#boulot';render()})()")
    W(200)
    ok("exemple : un job, des heures, trois dettes", T('[S.jobs.length,S.dus.length]') == [1, 3] and T('S.shifts.length') > 10)
    T("dueAdd('Paul',500,{})")
    ok("exemple : la première vraie dette le ferme", T('[demo,S.wiped,(S.jobs||[]).length,S.dus.length,TX.length]') == [False, True, 0, 1, 0], T('[demo,S.wiped,(S.jobs||[]).length,S.dus.length,TX.length]'))

    # Petit écran
    g.set_viewport_size({'width': 320, 'height': 568})
    T("(()=>{TX=[];S={...JSON.parse(JSON.stringify(DEF))};loadDemo();render()})()")
    for v in ('boulot', 'dettes', 'plan'):
        go(v)
        ok(f'320 px : {v} tient', g.evaluate('() => document.documentElement.scrollWidth') <= 320)

    # Classique : mêmes comptes, ses pages. Un autre téléphone : le premier a gardé Billet
    h = phone()
    h.add_init_script(FAKE)
    h.on('pageerror', lambda e: errs.append(str(e)))
    h.goto(TMP_URL + '/rentre_classique.html')
    h.wait_for_function("!!window.__T && !document.getElementById('boot')")
    H = lambda js: h.evaluate('js => __T(js)', js)
    H("(()=>{demo=false;onbShown=true;S.wiped=true;S.jobs=[];S.dus=[{id:'a',who:'Paul',v:1200,at:mToday()}];owedAll()})()")
    h.wait_for_timeout(200)
    ok('classique : la page des comptes', H('view') == 'dettes' and 'Paul' in h.evaluate("() => document.querySelector('#v-dettes').innerText"), H('view'))
    h.evaluate("() => { location.hash = '#plan'; }")
    h.wait_for_timeout(200)
    ok("classique : un lien vers « Plan » ouvre les budgets", H('view') == 'budgets', H('view'))
    ok('aucune erreur', not errs, errs)

print(f'\n{len(fails)} échec(s)')
sys.exit(1 if fails else 0)
