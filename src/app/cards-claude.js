// Les cartes écrites par Claude, à partir des mêmes faits sans nom de commerce que les phrases du haut
const CDC_GAP = 10 * 60e3,
  CDC_MAX = 3,
  CDC_DAYS = 3,
  CDC_KEYS = ['sms', 'unes', 'avis', 'app'];
let cdcTry = 0;
/** Celles qu'on n'a pas encore vues. Passé trois jours, leurs chiffres ne sont plus vrais. */
const cdFresh = k =>
  S.vIC?.lv === VAN() && vanAI()
    ? S.vIC[k].filter(x => !x.u && Date.now() - x.at < CDC_DAYS * DAY)
    : [];
/** Une sur sept reste de l'app, pour que les deux se mélangent. */
const cdAI = k => (Math.random() < 0.15 ? [] : cdFresh(k).sort(() => Math.random() - 0.5));
function cdClean(t, F, max) {
  t = String(t ?? '')
    .replace(/\s*[—–]\s*/g, ', ')
    .trim();
  if (!t || t.length > max || /https?:|[<>{}]/.test(t) || !vanNums(t, F.facts)) return '';
  if ((t.match(/\[[^\]]*\]/g) || []).some(x => !F.names[x.slice(1, -1)])) return '';
  if (/\b(hier|aujourd.hui|ce soir|ce matin|cette nuit)\b/i.test(t)) return '';
  // Seul, le repère signe un avis : le nom tel quel
  return F.names[t.slice(1, -1)] || namePut(t, k => F.names[k] && [F.names[k]]);
}
function cdcRead(r, F) {
  const at = Date.now(),
    of = (L, f) =>
      (Array.isArray(L) ? L : [])
        .map(x => (x ? f(x) : null))
        .filter(Boolean)
        .map(x => ({ ...x, at }));
  return {
    sms: of(r?.sms, x => {
      const L = (Array.isArray(x.lignes) ? x.lignes : [])
        .slice(0, 8)
        .map(l => [l?.moi ? 1 : 0, cdClean(l?.t, F, 90)]);
      // Une réplique refusée, et la suite ne veut plus rien dire
      return L.length >= 3 && L.every(l => l[1]) && { k: String(x.lignes[0].t), L };
    }),
    unes: of(r?.unes, x => {
      const t = cdClean(x.titre, F, 80).replace(/\.$/, ''),
        s = cdClean(x.chapeau, F, 180);
      return t && s && { k: String(x.titre), t, s };
    }),
    avis: of(r?.avis, x => {
      const q = cdClean(x.qui, F, 30),
        t = cdClean(x.t, F, 130),
        n = Math.round(+x.etoiles),
        own = CD_OWN.test(q);
      if (!q || !t || !(n >= 1 && n <= 5) || (!own && !/^\[[^\]]+\]$/.test(String(x.qui).trim())))
        return null;
      return { k: String(x.t), q, t, n };
    }),
    app: of(r?.appreciations, x => {
      const t = cdClean(x, F, 130);
      return t && { k: String(x), t };
    }),
  };
}
/** Une fournée quand il ne reste presque plus de cartes neuves, trois par jour au plus. */
async function cardsAsk() {
  const now = Date.now(),
    lv = VAN(),
    td = dkey(new Date());
  if (!vanAI() || document.hidden || now - cdcTry < CDC_GAP) return;
  const used = S.vICn?.d === td ? S.vICn.n : 0;
  if (used >= CDC_MAX || (cdFresh('sms').length > 1 && cdFresh('unes').length > 1)) return;
  const F = lifeData();
  if (F.facts.length < 8) return;
  cdcTry = now;
  const old = S.vIC?.lv === lv ? S.vIC : null,
    ton = vanTon();
  const r = await ask(
    `${CARDS_ASK}
Ton : ${VAN_TON[ton]}.
Faits : ${JSON.stringify(F.facts)}
Relis-toi avant de répondre et réécris ce qui est plat. Réponds UNIQUEMENT en JSON : {"sms":[{"lignes":[{"moi":false,"t":"…"}]}],"unes":[{"titre":"…","chapeau":"…"}],"avis":[{"qui":"…","etoiles":5,"t":"…"}],"appreciations":["…"]}`,
    { cache: false },
    'accueil',
    () => [
      'cartes',
      {
        ton,
        faits: F.facts,
        deja: old ? CDC_KEYS.flatMap(k => old[k].slice(-5).map(x => x.k.slice(0, 160))) : [],
      },
    ],
  );
  S.vICn = { d: td, n: used + 1 };
  if (VAN() !== lv) return;
  const L = cdcRead(r, F);
  if (!CDC_KEYS.some(k => L[k].length)) return;
  S.vIC = { lv };
  CDC_KEYS.forEach(k => (S.vIC[k] = [...(old?.[k] || []), ...L[k]].slice(-24)));
  save();
}
const CD_OWN = /^(Mon|Ma|Mes) [a-zà-ÿ' ]+$/;
const CARDS_ASK = `Écris les textes d'images à poster en story pour le propriétaire d'une app de budget, un jeune en France qui a demandé à se faire démonter sur sa façon de dépenser. Français parlé. Chaque texte part d'un fait précis : un endroit, une heure, une date, un écart. S'il marche pour n'importe qui, il est raté. Un thème absent des faits ne le concerne pas.
sms : 5 conversations entre son compte en banque et lui (moi = true, en minuscules, de mauvaise foi). 4 à 7 messages de 60 caractères max, une chute courte à la fin. Quatre drôles, une sérieuse.
unes : 5 unes de journal qui en font une affaire d'État. titre : 45 caractères max. chapeau : une phrase, 110 max.
avis : 8 avis en ligne où c'est lui qui est noté. qui : 4 fois un repère des faits (« [L1] »), 5 étoiles ; 4 fois une chose à lui (« Mon frigo »), 1 ou 2 étoiles. t : 90 max.
appreciations : 4 appréciations de bulletin scolaire sur ses dépenses, 90 max.
Aucun chiffre qui ne soit pas dans les faits. Les repères entre crochets sont des noms propres : garde-les tels quels, sans article ni « au » devant. Jamais « hier », « aujourd'hui » ou « ce soir ». Moque-toi de ses choix, jamais de son physique, sa santé, sa famille, ses origines, sa religion ou sa sexualité. N'encourage jamais à boire. Pas d'emoji, pas de tiret long, pas de morale.`;
