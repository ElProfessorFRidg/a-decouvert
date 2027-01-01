# Interface Billet : chemins entre écrans, règle des jours, parts à glisser, Écrire, « Je peux ? », Plan, Toi, tri. Données synthétiques.
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, billet, plein_mois

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:900], flush=True)
    if not c:
        fails.append(n)


open('.tmp/billet.html', 'w').write(
    billet().replace(
        'selWatch();\nboot();',
        """selWatch();window.__T={S:()=>S,TX:()=>TX,stats,envOf,mAt:()=>mAt(),mToday,dayGo,bill,trail:()=>trail,view:()=>view,simNow,canBuy,toCheck,writeSheet,closeSheet,ymd,addD,balNow,
  start(L,s){demo=false;onbShown=true;TX=L;Object.assign(S,{wiped:true},s);reindex();location.hash='#mois';render();return save(true)}};boot();""",
        1,
    )
)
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
  add(now, 'CB LE COMPTOIR', -1200, 'bar');
  add(now, 'CB <img src=x onerror=window.PWN=1> 100% A/B', -700, 'courses');
  add(now, 'CB QUINQUIN', -3000, 'a_classer', { conf: 0, csrc: 'aucun', userCat: false });
  add(now, 'CB ZORGLUB', -1100, 'a_classer', { conf: 0, csrc: 'aucun', userCat: false });
  return __T.start(L, { goals: [{ n: 'Permis', t: 120000, s: 54000, d: key(new Date(now.getFullYear() + 1, 5, 1)), h: [{ d: key(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 40)), v: 8000 }] }], taux: 1100, budget: 50000,
    bud: { bouffe: 30000, soiree: 8000 }, bal: { amt: 20000, at: key(now), ts: now.getTime(), src: 'toi' } });
}"""

with sync_playwright() as p:
    g = plein_mois(getattr(p, ENG).launch().new_context(viewport={'width': 390, 'height': 844}, locale='fr-FR', reduced_motion='reduce').new_page())
    errs = []
    g.on('pageerror', lambda e: errs.append(str(e)))
    g.goto(TMP_URL + '/billet.html')
    g.wait_for_function('() => window.__T')
    g.wait_for_function("() => !document.getElementById('boot')")
    g.evaluate(OPS)
    ev = g.evaluate
    W = g.wait_for_timeout
    W(300)
    tap = lambda q: (ev('([q]) => { const e = document.querySelector(q); if (!e) throw new Error("absent : " + q); e.click(); }', [q]), W(160))
    go = lambda h: (ev('([h]) => { location.hash = "#" + h; }', [h]), W(180))
    at = lambda: ev("() => decodeURIComponent(location.hash.slice(1))")
    txt = lambda q: ev('([q]) => (document.querySelector(q)?.innerText || "").replace(/\\s+/g, " ").trim()', [q])

    ok('habillage : Billet, cinq boutons', ev("() => document.documentElement.classList.contains('bill') && document.querySelectorAll('.bnav > *').length === 5"))
    ok('mois : ce qui reste en grand', ev("() => document.querySelector('#mN .num').textContent.replace(/\\D/g, '') === String(Math.round(Math.abs(__T.stats(0).rav) / 100))"), txt('#mN'))
    ok('mois : tient sans défiler', ev('() => document.documentElement.scrollHeight <= innerHeight'), ev('() => document.documentElement.scrollHeight'))
    s = ev("() => { const P = [...document.querySelectorAll('#mS .pc:not(.perf)')].map(e => e.getBoundingClientRect()); let o = 0; P.forEach((a, i) => P.slice(i + 1).forEach(b => { if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) o++; })); return { n: P.length, o, min: Math.min(...P.map(r => Math.min(r.width, r.height))) }; }")
    ok('mois : morceaux sans chevauchement, assez grands pour le doigt', s['n'] > 3 and s['o'] == 0 and s['min'] >= 44, s)
    ok('mois : le haut est à la même échelle', ev("() => { const a = q => { const r = document.querySelector(q)?.getBoundingClientRect(); return r ? r.width * r.height : 0; }; return a('#mS [data-page=\"part/bouffe\"]') > a('#mS [data-page=\"part/soiree\"]'); }"))

    # Chemins
    tap('#mS [data-page="part/bouffe"]')
    ok('part : ouverte depuis le mois', at() == 'part/bouffe' and 'Alimentation' in txt('#v-part h1'), at())
    tap('#v-part [data-page^="part/c"]')
    ok('part : plus loin, une catégorie', at().startswith('part/c:'), at())
    tap('#v-part [data-page^="fiche/"]')
    ok('fiche : un commerçant', at().startswith('fiche/'), at())
    f = at()
    for want in ['part/c:', 'part/bouffe', 'mois']:
        tap('[data-back]')
        ok(f'retour : {want}', at().startswith(want), [f, at()])
    ev('() => { location.hash = "#fiche/" + encodeURIComponent(__T.TX().filter(t => /onerror/.test(t.lbl)).length ? "Lidl" : ""); }')
    W(150)
    ok('fiche : passages et total', 'fois depuis' in txt('#v-fiche .fsay') and ev("() => document.querySelectorAll('#v-fiche .fbar button').length > 1"), txt('#v-fiche'))
    ev("() => { const t = __T.TX().find(t => /onerror/.test(t.lbl)); location.hash = '#operations'; }")
    W(150)
    for h in ['mois', 'part/bouffe', 'part/c:courses', 'part/+', 'toi', 'plan', 'fiche/<img src=x onerror=window.PWN=1>', 'fiche/100% A/B', 'jepeux/900|<img src=x onerror=window.PWN=1>', 'part/nimporte', 'fiche/%', 'jepeux/', 'jepeux/-5', 'jepeux/1e99']:
        ev('([h]) => { location.hash = "#" + h; }', [h])
        W(70)
    ok('noms piégés : affichés tels quels', ev('() => window.PWN === undefined') and not errs, errs)

    # Règle des jours
    go('mois')
    ev("() => { const k = __T.ymd(__T.addD(new Date(), 9)); document.querySelector(`#mR [data-k='${k}']`).click(); }")
    W(250)
    ok('règle : dans le futur, le solde estimé', ev('() => __T.mAt() > __T.mToday()') and 'estimé' in txt('#mN'), txt('#mN'))
    ev("() => { const r = document.querySelector('#mR'); r.scrollLeft -= 26 * 20; }")
    W(250)
    ok('règle : glisser vers le passé', ev('() => __T.mAt() < __T.mToday()') and ('il te restait' in txt('#mN') or 'pas dépensés' in txt('#mN') or 'de trop' in txt('#mN')), txt('#mN'))
    ev('() => __T.dayGo(__T.mToday())')
    W(200)
    ok("règle : retour à aujourd'hui", ev('() => __T.mAt() === __T.mToday()') and 'il te reste' in txt('#mN') or 'de trop' in txt('#mN'), txt('#mN'))

    # Glisser 10 € d'une part à l'autre
    b0 = ev('() => ({ ...__T.S().bud })')
    pos = ev("() => ['bouffe', 'soiree'].map(k => { const r = document.querySelector(`#mS .left[data-env='${k}']`)?.getBoundingClientRect(); return r && [r.x + r.width / 2, r.y + r.height / 2]; })")
    if all(pos):
        g.mouse.move(*pos[0])
        g.mouse.down()
        g.mouse.move(pos[0][0] + 15, pos[0][1])
        g.mouse.move(*pos[1])
        g.mouse.up()
        W(200)
        b1 = ev('() => ({ ...__T.S().bud })')
        ok('glisser : 10 € passent', b1['bouffe'] == b0['bouffe'] - 1000 and b1['soiree'] == b0['soiree'] + 1000, [b0, b1])
        ok("glisser : n'ouvre pas la part", at() == 'mois', at())
        ev("() => document.querySelector('#toast button').click()")
        W(100)
        ok('glisser : annuler', ev('() => ({ ...__T.S().bud })') == b0)
    else:
        ok('glisser : parts visibles', False, pos)

    # Écrire
    n0 = ev('() => __T.TX().length')
    tap('.bnav [data-act=write]')
    ok('Écrire : ouvert, idées proposées', ev("() => document.querySelectorAll('#wrS button').length > 2"))

    def write(q):
        ev('([q]) => { const i = document.querySelector("#wrQ"); i.value = q; i.dispatchEvent(new Event("input", { bubbles: true })); }', [q])
        W(60)

    write('kebab 8,50')
    ok('Écrire : lit la dépense', '8,50' in txt('#wrA') and 'Fast-food' in txt('#wrA'), txt('#wrA'))
    ev("() => document.querySelector('#wrA [data-wgo]').click()")
    W(250)
    ok('Écrire : notée', ev('() => __T.TX().length') == n0 + 1 and ev('() => __T.TX().at(-1).amt') == -850)
    ev("() => document.querySelector('#toast button').click()")
    W(100)
    ok('Écrire : annuler', ev('() => __T.TX().length') == n0)
    tap('.bnav [data-act=write]')
    write('combien de fois lidl')
    ok('Écrire : répond à une question', 'fois' in txt('#wrA') and 'Lidl' in txt('#wrA'), txt('#wrA'))
    write('budget sorties 95')
    ev("() => document.querySelector('#wrA [data-wgo]').click()")
    W(250)
    ok('Écrire : règle un budget', ev('() => __T.envOf("soiree")') == 9500, ev('() => __T.S().bud'))
    ev("() => document.querySelector('#toast button').click()")
    W(100)
    ok('Écrire : budget, annuler', ev('() => __T.envOf("soiree")') == b0['soiree'], ev('() => __T.S().bud'))
    for q in ['<img src=x onerror=window.PWN=1> 5', '<b>x', '%', "'\"><script>window.PWN=1</script>", '9' * 40, 'budget', 'objectif <b>x</b> 50', 'Léo me doit 5']:
        ev('() => __T.closeSheet(true)')
        ev('([q]) => __T.writeSheet(q)', [q])
        W(50)
    ok('Écrire : rien ne s’exécute', ev('() => window.PWN === undefined && !document.querySelector("#wrA img, #wrA script")') and not errs, errs)
    ev('() => __T.closeSheet(true)')

    # Je peux ?
    for v in [900, 200000]:
        go(f'jepeux/{v}|casque')
        k = ev('([v]) => __T.canBuy(v).k', [v])
        ok(f'je peux {v / 100:.0f} € : {k}, la page prend sa couleur', ev('() => document.documentElement.dataset.tone') == {'oui': 'grn', 'serre': 'yel', 'non': 'red'}[k] and ev("() => document.querySelector('#cnV').value.replace(/\\s/g, '')") == str(v // 100), [k, txt('#v-jepeux')])
    go('mois')
    ok('je peux : la couleur part avec la page', not ev('() => document.documentElement.dataset.tone'))

    # Plan
    go('plan')
    before = ev('() => JSON.stringify([__T.S().bud, __T.S().budget])')
    ev("() => { const r = document.querySelector('#v-plan [data-red]'); r.value = 50; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); }")
    W(200)
    ok('plan : le curseur ne change rien', ev('() => JSON.stringify([__T.S().bud, __T.S().budget])') == before and 'Garder' in txt('#plK'), txt('#plK'))
    ev("() => document.querySelector('#v-plan .swi').click()")
    W(200)
    ok('plan : interrupteur coupé', ev("() => document.querySelector('#v-plan .swi').getAttribute('aria-checked')") == 'false')
    ev("() => [...document.querySelectorAll('#plK button')].find(b => /Garder/.test(b.textContent)).click()")
    W(250)
    ok('plan : « Garder » règle les parts', ev('() => JSON.stringify([__T.S().bud, __T.S().budget])') != before and 'Garder' not in txt('#plK'), txt('#plK'))

    # Toi
    go('toi')
    ok('toi : une phrase, une semaine', len(txt('#v-toi .life')) > 5 and ev("() => document.querySelectorAll('#v-toi .wkb button').length") == 7, txt('#v-toi')[:200])
    tap('#v-toi [data-dfn]')
    W(150)
    ev("() => [...document.querySelectorAll('#ov button, .sheet button')].find(b => /C'est parti|Lancer|Commencer/i.test(b.textContent))?.click()")
    W(200)
    ok('toi : défi lancé', ev('() => (__T.S().defis || []).length') == 1, ev('() => __T.S().defis'))

    # Trier
    go('trier')
    ok('tri : un billet, page orange', ev("() => !!document.querySelector('#v-trier .tc.note[data-id]') && document.documentElement.dataset.tone === 'org'"))
    todo = ev('() => __T.TX().filter(t => __T.toCheck(t)).length')
    i = ev("() => document.querySelector('.tc.note').dataset.id")
    tap('#v-trier .nts [data-pick]')
    W(700)
    ok('tri : rangé, au suivant', ev('() => __T.TX().filter(t => __T.toCheck(t)).length') < todo and ev("() => document.querySelector('.tc.note')?.dataset.id") != i)
    for _ in range(4):
        if not ev("() => { const b = document.querySelector('#v-trier .nts [data-pick]'); b?.click(); return !!b; }"):
            break
        W(700)
    ok('tri : fini, la couleur part', not ev('() => document.documentElement.dataset.tone'), ev('() => __T.TX().filter(t => __T.toCheck(t)).map(t => t.lbl)'))

    # Aucun débordement, sur chaque écran et chaque taille
    bad = []
    for w, h in [(320, 568), (390, 844), (844, 390), (1280, 800)]:
        g.set_viewport_size({'width': w, 'height': h})
        for v in ['mois', 'operations', 'plan', 'toi', 'part/bouffe', 'fiche/Lidl', 'jepeux/8900|casque', 'budgets', 'calendrier', 'abonnements', 'analyse', 'reglages/apparence', 'imports']:
            ev('([h]) => { location.hash = "#" + h; }', [v])
            W(90)
            o = ev('() => document.documentElement.scrollWidth - innerWidth')
            if o > 0:
                bad.append([w, v, o])
    ok('aucun débordement', not bad, bad)
    g.set_viewport_size({'width': 390, 'height': 844})

    # L'ancienne interface, entière, avec les mêmes données
    data = ev('() => JSON.stringify(__T.TX())')
    go('reglages/apparence')
    tap('[data-ui=classique]')
    W(200)
    ok('classique : tout de suite', ev("() => !document.documentElement.classList.contains('bill') && [...document.querySelectorAll('.bnav a')].some(a => a.hash === '#accueil')"))
    go('mois')
    ok('classique : une adresse Billet mène à son équivalent', ev('() => __T.view()') == 'accueil', ev('() => __T.view()'))
    ok('classique : mêmes données', ev('() => JSON.stringify(__T.TX())') == data)
    go('reglages/apparence')
    tap('[data-ui=neuf]')
    go('accueil')
    ok('Billet : revenu', ev('() => __T.view()') == 'mois' and ev("() => document.documentElement.classList.contains('bill')"))
    ok('aucune erreur', not errs, errs)

print('test_billet :', 'OK' if not fails else f'{len(fails)} échec(s)')
sys.exit(bool(fails))
