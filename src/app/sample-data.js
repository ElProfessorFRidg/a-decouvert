function loadDemo() {
  const out = [],
    now = new Date(),
    st = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 60);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const d = new Date(st); d <= now; d.setDate(d.getDate() + 1)) {
    const dw = d.getDay(),
      dm = d.getDate(),
      bd = dkey(d);
    const a = (l, e, x = {}) => {
      out.push({
        id: 'demo' + out.length,
        src: 'import',
        demo: true,
        bd,
        lbl: l,
        amt: Math.round(e * 100),
        prov: [{ imp: 'demo', f: 'exemple.csv', row: out.length + 2 }],
        ...x,
      });
    };
    if (dw === 2)
      a('CARTE ' + p2(dm) + '/' + p2(d.getMonth() + 1) + ' MCDONALDS LILLE CB*0000', -11.9, {
        sug: "McDonald's",
      });
    if (dw === 3) {
      a('CARTE LIDL LILLE CB*0000', -(20 + Math.round(rnd() * 700) / 100), { sug: 'Lidl' });
      a('CARTE KEBAB DU NORD CB*0000', -8.5, { sug: 'Kebab du Nord' });
    }
    if (dw === 4 && rnd() < 0.7) a('UBER EATS PENDING', -21.8, { sug: 'Uber Eats' });
    if (dw === 6) {
      a('CARTE LE GAMBRINUS LILLE CB*0000', -18, { sug: 'Le Gambrinus' });
      a('CARTE CARREFOUR MARKET CB*0000', -41.7, {
        sug: 'Carrefour Market',
        splits: [{ c: 'alcool_mag', v: 850 }],
      });
    }
    if (dw >= 1 && dw <= 5 && rnd() < 0.3)
      a('CARTE FRANPRIX 0312 CB*0000', -(3 + Math.round(rnd() * 900) / 100), { sug: 'Franprix' });
    if (dm === 1) {
      a('PRLV SEPA BASIC FIT', -29.99, { sug: 'Basic-Fit' });
      a('VIR ARGENT DE POCHE', 80);
    }
    if (dm === 3) a('PRLV NETFLIX.COM', -13.49, { sug: 'Netflix' });
    if (dm === 5) a('VIR SALAIRE JOB ETUDIANT', 412.6);
    if (dm === 8) a('PRLV SPOTIFY', -11.99, { sug: 'Spotify' });
    if (dm === 12) a('PRLV FREE MOBILE', -9.99, { sug: 'Free Mobile' });
    if (dm === 18) a('RETRAIT DAB LILLE', -20);
    if (dm === 9) a('CARTE LE PETIT QUINQUIN CB*0000', -15);
  }
  TX = out.map(t => classify(t));
  reindex();
  demo = true;
  demoS = JSON.stringify(Object.fromEntries(DEMO_OUT.map(k => [k, S[k]])));
}
// L'exemple part avec ce qu'on a essayé sur ses chiffres : ni part, ni défi, ni règle tirés de
// fausses dépenses. Ce que la personne a écrit d'elle-même (solde, objectif, achat prévu) reste.
const DEMO_OUT =
  'bud budLock defis sim subs rules mem memP memN notNight same sameP sameSeen recat trash held quiz revOff'.split(
    ' ',
  );
let demoS = '{}';
function demoEnd() {
  if (!demo) return;
  demo = false;
  TX = [];
  reindex();
  const o = JSON.parse(demoS);
  DEMO_OUT.forEach(k => (k in o ? (S[k] = o[k]) : delete S[k]));
  _ba = null;
}
$('demoClear').onclick = () => {
  demoEnd();
  S.wiped = true;
  save(true);
  render();
};
