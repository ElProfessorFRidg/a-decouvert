# Rangement des données : une petite base reste comme avant, une grosse est compressée, rien ne se perd si le stockage est plein ou illisible. Données inventées.
import json
import sys
from playwright.sync_api import sync_playwright
from common import TMP_URL, classique

ENG = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
fails = []


def ok(n, c, i=''):
    print(('OK ' if c else 'ÉCHEC ') + n, '' if c else str(i)[:600], flush=True)
    if not c:
        fails.append(n)


open('.tmp/stockage.html', 'w').write(classique().replace('selWatch();\nboot();', 'selWatch();window.__T=x=>eval(x);\nboot();', 1))
# Le plafond de WebKit : 5 Mo, deux octets par caractère dès qu'un seul sort du latin
QUOTA = """(() => {
  const set = Storage.prototype.setItem, size = s => s.length * (/[^\\u0000-\\u00ff]/.test(s) ? 2 : 1);
  Storage.prototype.setItem = function (k, v) {
    v = String(v);
    let n = size(k) + size(v);
    for (let i = 0; i < this.length; i++) if (this.key(i) !== k) n += size(this.key(i)) + size(this.getItem(this.key(i)));
    if (n > (window.__max || 5242880)) throw new DOMException('plein', 'QuotaExceededError');
    set.call(this, k, v);
  };
})()"""
FILL = """async n => {
  window.__n = n;
  return __T(`(async()=>{demo=false;onbShown=true;S={...JSON.parse(JSON.stringify(DEF)),wiped:true,onbSteps:ONB_STEPS.slice(),imports:[{id:'i',at:1,status:'ok'}]};
  TX=Array.from({length:__n},(_,i)=>({id:'t'+i,src:'import',created:1798239478907,createdBy:'i',bd:new Date(Date.UTC(2021,0,1+(i*2000/__n|0))).toISOString().slice(0,10),lbl:'CARTE COMMERCE EXEMPLE '+(i*7919)%9973,amt:-(100+i%5000),cat:'courses',note:i%50?'':'10 € œufs',prov:[{imp:'i',f:'a.csv',row:i,fp:'f'+(i*7919)}]}));
  reindex();return save(true)})()`);
}"""
KEYS = "[localStorage.getItem('budget-perso-v2')?.length||0,localStorage.getItem('budget-perso-v3')?.length||0]"
SUM = "__T('TX.length+\"|\"+TX.reduce((a,t)=>a+t.amt,0)+\"|\"+(TX[0]||{}).note')"

with sync_playwright() as p:
    b = getattr(p, ENG).launch()

    def page():
        pg = b.new_context().new_page()
        pg.add_init_script(QUOTA)
        return go(pg)

    def go(pg, wait="window.__T&&!document.getElementById('boot')"):
        pg.goto(TMP_URL + '/stockage.html')
        pg.wait_for_function(wait)
        pg.wait_for_timeout(200)
        return pg

    pg = page()
    ok('petite base : enregistrée', pg.evaluate(FILL, 800) is True)
    k = pg.evaluate(KEYS)
    ok('petite base : rangée comme avant', k[0] > 0 and k[1] == 0, k)
    ok('douze mille opérations, stockage de 5 Mo : enregistrées', pg.evaluate(FILL, 12000) is True, pg.inner_text('#errBar'))
    k, want = pg.evaluate(KEYS), pg.evaluate(SUM)
    ok("une seule case, bien plus petite", k[0] == 0 and 0 < k[1] < 1200000, k)
    go(pg)
    ok('rouverte : tout est là', pg.evaluate(SUM) == want, [pg.evaluate(SUM), want])
    ok('rouverte : pas d\'exemple', not pg.is_visible('#demoBar'))

    # une page plus ancienne ne connaît que l'autre case
    pg.evaluate("localStorage.setItem('budget-perso-v2',JSON.stringify({S:{v:2,updatedAt:Date.now()+5000,rev:77700,revSet:true},TX:[{id:'vieux',src:'manual',ud:'2026-12-20',amt:-350,cat:'courses',created:Date.now()}]}))")
    go(pg)
    r = pg.evaluate("__T('[TX.length,TX.some(t=>t.id===\"vieux\"),S.rev]')")
    ok('écrit entre-temps par une page plus ancienne : les deux sont gardés', r == [12001, True, 77700], r)
    pg.evaluate("__T('save(true)')")
    pg.wait_for_timeout(300)
    ok('puis une seule case', pg.evaluate(KEYS)[0] == 0, pg.evaluate(KEYS))

    ok('avec un code', pg.evaluate("__T('ckEnable(\"2580\",true,\"pin\")')") is True)
    raw = pg.evaluate("localStorage.getItem('budget-perso-v3')")
    ok('chiffré après compression', 'zx' in json.loads(raw) and 'z' not in json.loads(raw))
    go(pg)
    ok('rouverte avec la clé retenue', pg.evaluate("__T('TX.length')") == 12001, pg.evaluate("__T('TX.length')"))
    meta, raw = pg.evaluate("__T('CKEY_LS')"), pg.evaluate("localStorage.getItem('budget-perso-v3')")
    pg.evaluate(f"localStorage.removeItem('{meta}')")
    go(pg)
    ok('réglage du code disparu : retrouvé avec les données', pg.evaluate("__T('TX.length')") == 12001)
    raw = pg.evaluate("(()=>{const o=JSON.parse(localStorage.getItem('budget-perso-v3'));delete o.m;const t=JSON.stringify(o);localStorage.setItem('budget-perso-v3',t);return t})()")
    pg.evaluate(f"localStorage.removeItem('{meta}')")
    go(pg, "document.getElementById('bkR')")
    ok("clé disparue : rien d'écrit, pas d'exemple", pg.evaluate("localStorage.getItem('budget-perso-v3')") == raw)
    pg.close()

    # Coupée à n'importe quel moment d'un changement de code, l'app doit pouvoir rouvrir ses données
    CUT = """async n => {
      const P = Storage.prototype, set = P.setItem, del = P.removeItem, L = [];
      const note = () => L.push(['budget-perso-v2', 'budget-perso-v3', __T('CKEY_LS')].map(k => localStorage.getItem(k)));
      P.setItem = function (k, v) { set.call(this, k, v); note(); };
      P.removeItem = function (k) { del.call(this, k); note(); };
      const r = [await __T('ckEnable("258025",true,"pin")'), await __T('ckEnable("147014",true,"pin")'), await __T('ckDisable()')];
      P.setItem = set; P.removeItem = del;
      const keys = {}; let bad = 0;
      for (const [a, z, m] of L) {
        const o = [a, z].filter(Boolean).map(x => JSON.parse(x)), meta = o.find(x => x.m)?.m;
        if (!o.length) bad++;
        for (const x of o) {
          if (!x.x && !x.zx) continue;
          if (!meta) { bad++; continue; }
          window.__m = meta; window.__x = x.x || x.zx;
          keys[meta.salt] ||= await __T('(async()=>(await ckTry("258025",__m))||(await ckTry("147014",__m)))()');
          window.__k = keys[meta.salt];
          try { await __T('decS(__x,__k)'); } catch (e) { bad++; }
        }
      }
      return [r, L.length > 5, bad];
    }"""
    for n in (300, 5000):
        pg = page()
        pg.evaluate(FILL, n)
        want = pg.evaluate(SUM)
        r = pg.evaluate(CUT, n)
        ok(f'{n} opérations : code posé, changé, retiré, lisible à chaque instant', r == [[True, True, True], True, 0], r)
        go(pg)
        ok(f'{n} opérations : tout est là sans code', pg.evaluate(SUM) == want)
        pg.close()

    pg = page()
    pg.evaluate(FILL, 3000)
    pg.evaluate("window.__max=1000")
    r = pg.evaluate("(async()=>[await __T('ckEnable(\"258025\",true,\"pin\")'),__T('CKEY'),localStorage.getItem(__T('CKEY_LS'))])()")
    ok('pas la place de chiffrer : refusé, rien ne change', r == [False, None, None] and pg.evaluate(KEYS)[0] > 0, r)
    pg.close()

    pg = page()
    pg.evaluate(FILL, 6000)
    full, want = pg.evaluate("localStorage.getItem('budget-perso-v3')"), pg.evaluate(SUM)
    pg.evaluate("x=>localStorage.setItem('budget-perso-v3',x.slice(0,-900)+'\"}')", full)
    bad = pg.evaluate("localStorage.getItem('budget-perso-v3')")
    go(pg, "document.getElementById('bkR')")
    pg.evaluate("__T('save(true)')")
    pg.wait_for_timeout(200)
    ok('fichier abîmé : annoncé, et rien ne l\'écrase', 'ne se lisent pas' in pg.inner_text('#lock') and pg.evaluate("localStorage.getItem('budget-perso-v3')") == bad)
    pg.screenshot(path='.tmp/st1.png')
    pg.evaluate("x=>localStorage.setItem('budget-perso-v3',x)", full)
    go(pg)
    ok('lisible à nouveau : tout revient', pg.evaluate(SUM) == want)
    pg.evaluate("localStorage.setItem('budget-perso-v2','{abîmé')")
    go(pg)
    ok("une case abîmée n'empêche pas d'ouvrir l'autre, et reste de côté", pg.evaluate(SUM) == want and pg.evaluate("localStorage.getItem('budget-perso-illisible:budget-perso-v2')") == '{abîmé')
    pg.close()

    pg = page()
    pg.evaluate(FILL, 3000)
    old = pg.evaluate("localStorage.getItem('budget-perso-v2')")
    pg.evaluate("x=>{window.__max=2*x+20000}", len(old))
    # Des notes au hasard ne se compressent pas
    r = pg.evaluate("__T(`TX.forEach(t=>t.note=Array.from({length:900},()=>String.fromCharCode(48+Math.random()*75)).join(''));save(true)`)")
    pg.wait_for_timeout(200)
    k = pg.evaluate("[localStorage.getItem('budget-perso-v2'),localStorage.getItem('budget-perso-v3')]")
    ok('vraiment plein : signalé', r is False and pg.is_visible('#errBar'), [r, pg.inner_text('#errBar')])
    ok("l'ancienne version reste en place", k[0] == old and not k[1], [len(k[0] or ''), len(k[1] or '')])
    pg.close()

    pg = page()
    pg.evaluate(FILL, 3000)
    pg.evaluate("window.__max=[...Array(localStorage.length).keys()].reduce((n,i)=>n+2*localStorage.getItem(localStorage.key(i)).length,0)+300")
    r = pg.evaluate(FILL, 5000)
    ok("plein à cause de l'ancienne case : elle laisse sa place", r is True and pg.evaluate(KEYS)[0] == 0 and pg.evaluate(KEYS)[1] > 0, [r, pg.evaluate(KEYS)])
    want = pg.evaluate(SUM)
    go(pg)
    ok('et tout se relit', pg.evaluate(SUM) == want)
    b.close()
print('ÉCHECS', fails)
sys.exit(bool(fails))
