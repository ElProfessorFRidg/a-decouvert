// Un ticket lu pendant que la feuille était fermée attend la prochaine ouverture.
let addRead = null;
function addSheet(o = {}) {
  const recentM = [...new Set(TX.filter(t => t.src !== 'import').map(disp))].slice(0, 20);
  const rc = [...recentCats(), 'courses', 'fastfood', 'resto', 'bar', 'tc', 'divers']
    .filter((x, i, a) => a.indexOf(x) === i)
    .slice(0, 6);
  openSheet(
    `${HEAD('Ajouter une opération')}<div class="tabs" role="tablist">${[
      ['out', 'Dépense'],
      ['in', 'Revenu'],
      ['tr', 'Transfert'],
    ]
      .map(
        (x, i) =>
          `<button role="tab" data-kind="${x[0]}" aria-selected="${i === 0}">${x[1]}</button>`,
      )
      .join('')}</div>
   <label class="f" for="nl">Saisie rapide</label><div class="row" style="flex-wrap:nowrap"><input id="nl" placeholder="McDo hier 13,50"><button id="nlGo">Remplir</button></div><p class="sm mut" id="nlInfo"></p><div id="nlMany"></div>
   ${sample && S.ia && canImg ? '<button id="tkBtn">Lire un ticket (photo)</button><input type="file" id="tk" accept="image/*" hidden>' : ''}
   <div class="tabs pay" role="tablist" aria-label="Paiement">${[
     ['card', 'Carte ou virement'],
     ['cash', 'Espèces'],
   ]
     .map(
       x =>
         `<button role="tab" data-pay="${x[0]}" aria-selected="${(o.cash ? 'cash' : 'card') === x[0]}">${x[1]}</button>`,
     )
     .join('')}</div>
   <div class="g2"><div><label class="f" for="aA">Montant (€) *</label><input id="aA" inputmode="decimal" autofocus></div><div><label class="f" for="aM">Commerçant *</label><input id="aM" list="aML"><datalist id="aML">${recentM.map(m => `<option value="${esc(m)}">`).join('')}</datalist></div>
   <div><label class="f" for="aD">Date</label>${(() => {
     const n = iso(new Date());
     return `<input id="aD" type="datetime-local" value="${n}" data-dflt="${n}">`;
   })()}</div><div><label class="f" for="aC">Catégorie</label><select id="aC">${catOptions('courses')}</select></div></div>
   <div class="qc" style="margin-top:8px">${rc.map(c => `<button data-qc="${c}">${esc(CAT[c].n)}</button>`).join('')}</div>
   <details class="adv"><summary>Plus d'options</summary><div class="g2"><div><label class="f" for="aP">Ma part (€)</label><input id="aP" inputmode="decimal" placeholder="Tout"></div><div><label class="f" for="aN">Note</label><input id="aN" placeholder="Avec qui, pourquoi…"></div></div><div id="aSpl"></div></details><div id="aRf" hidden><label class="f" for="aR">Rembourse</label><select id="aR"><option value="">Rien</option>${refundTargets()
     .map(
       e =>
         `<option value="${e.id}">${esc(disp(e))} · ${esc(fm(-e.amt))} · ${esc(dShort(E.effDate(e)))}</option>`,
     )
     .join('')}</select></div>
   <p class="sm" id="aErr" style="color:var(--dan)" role="alert"></p><div class="sfoot"><button data-close id="aNo">Annuler</button><button class="pri" id="aOk">Ajouter</button></div>`,
    'Ajouter',
  );
  let kind = 'out',
    splits = [],
    ticket = false,
    pay = o.cash ? 'cash' : 'card';
  // Fermer la feuille, changer d'écran ou quitter l'app ne vide pas ce qui était tapé.
  const KEPT = ['nl', 'aA', 'aM', 'aD', 'aC', 'aP', 'aN', 'aR'],
    form = $('aA'),
    mine = () => form.isConnected && !ov.hidden && !ov.classList.contains('out'),
    keep = () => {
      if (demo || !form.isConnected) return;
      const v = Object.fromEntries(KEPT.map(k => [k, $(k)?.value || '']));
      if (v.aD === $('aD').dataset.dflt) v.aD = '';
      if (v.nl || v.aA || v.aM || v.aP || v.aN) S.draft = { kind, pay, splits, ticket, v };
      else delete S.draft;
      clearTimeout(addSheet.t);
      addSheet.t = setTimeout(save, 1200);
    },
    forget = () => {
      clearTimeout(addSheet.t);
      if (!S.draft) return;
      delete S.draft;
      save();
    };
  $('aNo').onclick = forget;
  sh.querySelectorAll('input,select,textarea').forEach(x => {
    x.addEventListener('input', keep);
    x.addEventListener('change', keep);
  });
  sh.querySelectorAll('[data-kind],[data-pay],[data-qc]').forEach(x =>
    x.addEventListener('click', () => setTimeout(keep)),
  );
  const splShow = () =>
    ($('aSpl').innerHTML = splits.length
      ? `<p class="sm">Partage du ticket : ${splits.map(s => esc(CAT[s.c].n) + ' ' + esc(fm(s.v))).join(', ')}</p>`
      : '');
  sh.querySelectorAll('[data-kind]').forEach(
    b =>
      (b.onclick = () => {
        kind = b.dataset.kind;
        sh.querySelectorAll('[data-kind]').forEach(x => x.setAttribute('aria-selected', x === b));
        $('aC').value = kind === 'in' ? 'rev_job' : kind === 'tr' ? 'transfert' : 'courses';
        $('aRf').hidden = kind !== 'in';
        sh.querySelector('label[for=aM]').textContent =
          kind === 'in' ? 'De la part de *' : kind === 'tr' ? 'Description *' : 'Commerçant *';
        side();
      }),
  );
  // Un retrait remplit la poche, un dépôt la vide : même catégorie, sens opposés
  const side = () => {
    const move = kind === 'tr' && $('aC').value === 'retrait';
    sh.querySelector('[data-pay=card]').textContent = move ? "J'ai retiré" : 'Carte ou virement';
    sh.querySelector('[data-pay=cash]').textContent = move ? "J'ai déposé" : 'Espèces';
  };
  $('aC').addEventListener('change', side);
  sh.querySelectorAll('[data-pay]').forEach(
    b =>
      (b.onclick = () => {
        pay = b.dataset.pay;
        sh.querySelectorAll('[data-pay]').forEach(x => x.setAttribute('aria-selected', x === b));
      }),
  );
  $('aR').onchange = () => {
    if ($('aR').value) {
      $('aC').value = 'rev_remb';
      const e = BYID.get($('aR').value);
      if (e && !$('aA').value) $('aA').value = (freeOf(e) / 100).toFixed(2).replace('.', ',');
    }
  };
  if (o.kind === 'in') setTimeout(() => sh.querySelector('[data-kind=in]')?.click());
  sh.querySelectorAll('[data-qc]').forEach(
    b =>
      (b.onclick = () => {
        $('aC').value = b.dataset.qc;
      }),
  );
  const fill = o => {
    if (!o) return;
    if (o.label) $('aM').value = o.label;
    const a = +o.amount || +o.total || 0;
    if (a) {
      $('aA').value = Math.abs(a).toFixed(2).replace('.', ',');
      if (!o.total) {
        const k = sh.querySelector(`[data-kind=${a > 0 ? 'in' : 'out'}]`);
        if (k && k.getAttribute('aria-selected') !== 'true') k.click();
      }
    }
    if (o.cash != null) sh.querySelector(`[data-pay=${o.cash ? 'cash' : 'card'}]`)?.click();
    if (o.cat === 'retrait') sh.querySelector('[data-kind=tr]')?.click();
    if (o.date && /^\d{4}-\d{2}-\d{2}$/.test(o.date))
      $('aD').value = o.date + 'T' + (/^\d{2}:\d{2}$/.test(o.time || '') ? o.time : '12:00');
    if (CAT[o.cat]) $('aC').value = o.cat;
    side();
    if (o.part != null && +o.part > 0) $('aP').value = (+o.part).toFixed(2).replace('.', ',');
    if (Array.isArray(o.parts) && o.parts.length > 1) {
      const top = o.parts.slice().sort((x, y) => y.amount - x.amount)[0];
      if (CAT[top.cat]) $('aC').value = top.cat;
      splits = o.parts
        .filter(p => p !== top && CAT[p.cat])
        .map(p => ({ c: p.cat, v: Math.round(Math.abs(p.amount) * 100) }));
      splShow();
      sh.querySelector('details').open = true;
    }
    keep();
  };
  $('nlGo').onclick = async () => {
    const s = $('nl').value.trim();
    if (!s) return;
    const L = sayAll(s),
      loc = L[0];
    $('nlMany').innerHTML =
      L.length > 1
        ? `<div class="kv">${L.map(r => `<div><span>${esc(r.label || 'Dépense')}<br><small>${esc([r.cat ? CAT[r.cat].n : 'À classer', r.cash ? 'espèces' : ''].filter(Boolean).join(', '))}</small></span><b class="tn ${r.amount > 0 ? 'pos' : ''}">${esc(fms(Math.round(r.amount * 100)))}</b></div>`).join('')}</div><button class="soft" id="nlAll" style="margin-top:12px">Ajouter les ${L.length}</button>`
        : '';
    if (L.length > 1) {
      $('nlAll').onclick = () => {
        forget();
        closeSheet(true);
        quickAdd(...L.map(r => ({ ...r, label: r.label || 'Dépense' })));
      };
      return;
    }
    fill(loc);
    if (sample && S.ia && (!loc.amount || !loc.cat)) {
      $('nlInfo').textContent = 'Claude complète…';
      try {
        const r = await aiParse(s);
        if (mine()) fill(r);
      } catch (e) {}
      if (mine()) $('nlInfo').textContent = '';
    } else $('nlInfo').textContent = '';
  };
  $('nl').onkeydown = e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      $('nlGo').click();
    }
  };
  if ($('tkBtn')) {
    $('tkBtn').onclick = () => $('tk').click();
    $('tk').onchange = async e => {
      const f = e.target.files[0];
      if (!f) return;
      $('nlInfo').textContent =
        "Le ticket peut contenir des infos personnelles : seule l'image est envoyée à Claude. Lecture…";
      try {
        const r = await aiTicket(f);
        if (!mine()) {
          addRead = r;
          toast('Ticket lu', { label: 'Voir', fn: () => addSheet() });
          return;
        }
        ticket = true;
        kind = 'out';
        fill(r);
        $('nlInfo').textContent = 'Ticket lu : vérifie le montant et le partage.';
      } catch (err) {
        if (mine()) $('nlInfo').textContent = 'Ticket illisible, remplis à la main.';
      }
    };
  }
  $('aOk').onclick = () => {
    if ($('nlAll') && !$('aA').value && !$('aM').value) return $('nlAll').click();
    const a = cents($('aA').value),
      m = $('aM').value.trim(),
      dv = $('aD').value,
      err = x => ($('aErr').textContent = x);
    err('');
    const pv = $('aP').value.trim(),
      part = pv ? cents(pv) : null;
    if (
      wrong(
        ['aA', !a, NOAMT],
        ['aM', !m, kind === 'out' ? 'Dis où tu as payé' : "Dis d'où ça vient"],
        ['aD', !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(dv), 'Choisis un jour et une heure'],
        [
          'aP',
          pv && a && (part == null || part < 0 || part > Math.abs(a)),
          a && `Ta part va de 0 à ${fm(Math.abs(a))}`,
        ],
      )
    )
      return;
    if (splits.reduce((s, x) => s + x.v, 0) > Math.abs(a))
      return err('Le partage dépasse le montant');
    const amt = kind === 'in' ? Math.abs(a) : kind === 'tr' ? -Math.abs(a) : -Math.abs(a);
    demoEnd();
    const t = {
      id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      src: ticket || $('tk')?.files?.length ? 'ticket' : 'manuel',
      lbl: m,
      amt,
      ud: dv,
      created: Date.now(),
      cat: $('aC').value,
      userCat: true,
      csrc: 'toi',
      conf: 1,
    };
    if (pay === 'cash') t.acct = 'cash';
    if (part != null) t.part = part;
    if (splits.length && amt < 0) t.splits = splits;
    const n = $('aN').value.trim();
    if (n) t.note = n;
    TX.push(E.derive(t));
    reindex();
    S.mem[mkey(t)] = t.cat;
    S.memN = S.memN || {};
    S.memN[nameKey(t)] = t.cat;
    holdOthers([t]);
    const rf = kind === 'in' && $('aR').value;
    if (rf) {
      t.userCat = false;
      linkRefund(t, [rf], false);
      t.cat = 'rev_remb';
    } else autoLink();
    S.wiped = false;
    clearTimeout(addSheet.t);
    delete S.draft;
    closeSheet(true);
    save();
    renderTx();
    toast(vanAdd(t) || 'Ajoutée', {
      label: 'Annuler',
      fn: () => {
        TX = TX.filter(x => x.id !== t.id);
        reindex();
        save();
        renderTx();
      },
    });
  };
  const D = S.draft;
  if (addRead) {
    ticket = true;
    fill(addRead);
    addRead = null;
  } else if (!demo && D?.v && !o.kind && (!o.cash || D.pay === 'cash')) {
    sh.querySelector(`[data-kind="${CSS.escape(D.kind)}"]`)?.click();
    sh.querySelector(`[data-pay="${CSS.escape(D.pay)}"]`)?.click();
    KEPT.forEach(k => D.v[k] && $(k) && ($(k).value = D.v[k]));
    ticket = !!D.ticket;
    splits = (Array.isArray(D.splits) ? D.splits : []).filter(s => CAT[s?.c] && s.v > 0);
    splShow();
    dflt(sh);
  }
}
function refundTargets() {
  const lim = ymd(addD(Date.now(), -60));
  return TX.filter(
    e => e.amt < 0 && !isTr(e.cat) && !e.demo && E.effDate(e) >= lim && freeOf(e) > 0,
  )
    .sort((a, b) => b.d.localeCompare(a.d))
    .slice(0, 40);
}
const JRS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'],
  MOISP = {
    janv: 0,
    janvier: 0,
    fev: 1,
    fevr: 1,
    fevrier: 1,
    mars: 2,
    avr: 3,
    avril: 3,
    mai: 4,
    juin: 5,
    juil: 6,
    juillet: 6,
    aout: 7,
    sept: 8,
    septembre: 8,
    oct: 9,
    octobre: 9,
    nov: 10,
    novembre: 10,
    dec: 11,
    decembre: 11,
  };
// « 50 € reçu, je dépense 15 coiffeur » : deux opérations dans une phrase. Un nombre sans unité en
// tête d'un morceau (« 2 kebabs et 1 coca 15 ») compte des choses, pas de l'argent.
const CUTS =
    /\s*(?:[;\n]|,(?!\d)|\b(?:puis|ensuite|apr[eè]s|et|mais)\b(?![- ]midi))\s*|\s+(?=(?:je|j['’]ai)\s+(?:d[ée]pens|pa[iy]|ach[eè]t|pris|prends|claqu|re[cç]u|donn|rend|rembours)|re[cç]ue?s?\s+\d)/i,
  UNIT = /\d\s*(?:€|euros?\b|eur\b|balles?\b|boules?\b|e\b)|\d[.,]\d/;
const THINGS = /^\s*(?:ans?|jours?|mois|semaines?|fois|personnes?|heures?|h\d*|litres?|kg|km)\b/i;
const hasSum = s => {
  const n = plain(s)
      .replace(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b|\b\d{1,2} ?h(?: ?\d{2})?\b/g, ' ')
      .replace(/\b(?:pour|a|le) \d{1,2}\b(?! ?(?:€|eur|balles))/g, ' ')
      .replace(/\b\d+ ?(?:ans?|jours?|mois|semaines?|fois|personnes?|litres?|kg|km)\b/g, ' ')
      .replace(new RegExp(`\\b\\d{1,2}(?:er)? (?:${Object.keys(MOISP).join('|')})\\b`, 'g'), ' '),
    m = n.match(/\d+/);
  return (
    !!m &&
    (UNIT.test(s) ||
      +m[0] > 9 ||
      /\d+\s*$/.test(n) ||
      /\d+ (?:de|d'|a|chez|pour|en) /.test(n + ' ') ||
      /\b(?:depense|paye?|paie|claque|recu)\s+\d/.test(agree(n)))
  );
};
function sayAll(text, now = new Date()) {
  const raw = String(text || '').trim(),
    bits = [];
  let last = 0;
  // Le morceau garde la phrase d'origine entre deux coupures : « Paul et Léa 20 » reste entier
  for (const m of raw.matchAll(new RegExp(CUTS.source, 'gi'))) {
    bits.push([last, m.index]);
    last = m.index + m[0].length;
  }
  bits.push([last, raw.length]);
  const cut = [];
  let from = null;
  bits.forEach(([a, b], i) => {
    if (a >= b) return;
    if (from == null) from = a;
    const s = raw.slice(from, b);
    if (hasSum(s)) {
      cut.push([from, b]);
      from = null;
    } else if (i === bits.length - 1 && cut.length) cut[cut.length - 1][1] = b;
    else if (i === bits.length - 1) cut.push([from, b]);
  });
  const L = cut.map(([a, b]) => raw.slice(a, b).trim()).filter(Boolean);
  // « boulangerie 3 pharmacie 12 » : chaque mot est une dépense connue
  if (L.length < 2 && /^(?:[^\d,;]+ \d+(?:[.,]\d{1,2})? ?€?\s*){2,}$/.test(raw)) {
    const T = raw.match(/[^\d,;]+ \d+(?:[.,]\d{1,2})? ?€?/g).map(x => x.trim());
    if (T.every(x => localParse(x, now).cat)) L.splice(0, L.length, ...T);
  }
  if (L.length < 2) return [readMore(raw, localParse(raw, now))];
  const out = [];
  for (const s of L) {
    const r = readMore(s, localParse(s, now)),
      n = plain(s),
      prev = out[out.length - 1];
    // « resto 30, ma part 15 »
    if (prev && prev.amount < 0 && /\b(?:ma part|pour moi)\b/.test(n)) {
      prev.part = Math.min(-prev.amount, Math.abs(r.amount));
      continue;
    }
    if (prev && /\breste\b/.test(n) && r.amount < 0) continue;
    // « resto 20 et 3 de pourboire » : laissé, pas reçu
    if (prev && prev.amount < 0 && /\bpourboire\b/.test(n) && !/\brecus?\b/.test(n))
      Object.assign(r, { amount: -Math.abs(r.amount), cat: prev.cat });
    r.day = r.date !== ymd(now) || /\bhier\b|aujourd/.test(n);
    r.how = r.cash || /\b(?:carte|cb|virement|lydia|paypal|wero)\b/.test(n);
    out.push(r);
  }
  // Un seul jour, un seul moyen de payer dits : ils valent pour toute la phrase
  const days = out.filter(r => r.day),
    how = out.filter(r => r.how && !r.side);
  out.forEach((r, i) => {
    if (days.length === 1) Object.assign(r, { date: days[0].date, time: days[0].time });
    // L'argent rendu en liquide ne dit pas comment l'addition a été payée
    if (how.length !== 1 || !how[0].cash || r.side) return;
    if (i > out.indexOf(how[0]) || r.amount > 0 === how[0].amount > 0) r.cash = true;
  });
  out.forEach(r => (delete r.day, delete r.how));
  return out.filter(r => r.amount);
}
// « kebab 8,50 samedi soir », « 12/12 cinéma 9,90 », « remboursement paul 10 » : montant,
// jour, moment, sens de l'argent ; sans Claude
// Le sens de l'argent se lit dans le verbe : « Paul m'a rendu » rentre, « j'ai rendu à Paul » sort.
const FAM =
    'papa|maman|mamie|mamy|papi|papy|pepe|meme|parrain|marraine|tonton|tata|tatie|(?:mes |les )?(?:grands?[- ])?parents',
  GIVE = 'rendu|rembourse|vire|donne|file|passe|envoye|paye|offert|laisse|glisse|prete|avance',
  FLOW = {
    // « m'a », « m'ont », « on m'a » : la main est chez l'autre
    toMe: new RegExp(
      `\\b(?:m'a|m'ont|nous a|nous ont) (${GIVE})\\b|\\b(${GIVE})\\b.* par (?!carte|cb|cheque|virement|lydia|paypal|wero|terre|jour|mois|semaine|personne)\\w`,
    ),
    fromMe: new RegExp(
      `(?:\\b(?:j'?ai|je)\\b|^) ?(rendu|rembourse|vire|donne|file|passe|envoye|prete|avance)\\b`,
    ),
    got: /\b(?:recu|touche|gagne|trouve|encaisse|vendu|pourboires?|remboursements?|rbt|salaire|argent de poche|baby-? ?sitting)\b|^(?:ma |la )?paie\b|^vente (?!privee)/,
    spent: /\b(?:depense|achete|claque|je paie|payer|paye(?! par)|j'ai (?:paye|pris|mis))\b/,
    // « reçu 15 de Léa pour le ciné » : Léa rend sa part. Mamie, elle, offre.
    share: new RegExp(`\\brecu\\b.* de (?!(?:ma |mon |mes )?(?:${FAM})\\b)\\p{L}+ pour `, 'u'),
    fam: new RegExp(`^(?:de |par |cadeau (?:de |du |des ))?(?:ma |mon |mes )?(${FAM})$`),
  },
  LEAD =
    /^(?:(?:j['’]?ai|je|on|nous|il|elle)\s+)?(?:m['’](?:a|ont)\s+)?(?:d[ée]pens[ée]|pa[iy][ée]|prends|mets|ach[eè]t[ée]|claqu[ée]|re[cç]u|touch[ée]|gagn[ée]|trouv[ée]|encaiss[ée]|rendu|rembours[ée]|vir[ée]|donn[ée]|filé|passé|envoy[ée]|pr[êe]t[ée]|avanc[ée]|emprunt[ée]|offert|laiss[ée]|gliss[ée]|pris|mis)e?s?(?=\s|$)\s*/i,
  PREP =
    /^(?:(?:chez|au|aux|à|a|pour|de|du|des|la|le|les|un|une|mon|ma|mes|par|en|dans)\s+|[dl]['’]\s*)+/i;
const IN_SAY = [
  [/\brembours\w*\b.*\b(?:secu|mutuelle|cpam|ameli)\b/, 'rev_sante'],
  [/\bremboursements?\b|\brbt\b/, 'rev_remb'],
  [/\bvendu\b|^vente /, 'rev_ventes'],
  [/\bpourboires?\b/, 'rev_pourboire'],
  [/baby-? ?sitting/, 'rev_petits'],
  [/\bgagne\b/, 'rev_gain'],
  [/\bsalaire\b|\bpaie\b/, 'rev_job'],
  [/argent de poche/, 'rev_poche'],
];
/** Ce que dit la phrase au-delà du montant : sens, catégorie, de qui, et si la banque est de l'autre côté. */
function moneyFlow(n, lbl) {
  const say = s => {
      const x = s.replace(LEAD, '').trim();
      return (x === s ? x : x.replace(PREP, '')).replace(/^(?:de\s+|d['’])/i, '').trim();
    },
    has = re => re.test(n);
  if (has(/\b(?:retrait|retire)\b(?!.*\bcolis\b)|\bau (?:dab|distributeur)\b/) && !has(/\bm'a\b/))
    return { in: false, cat: 'retrait', side: 'bank', label: 'Retrait' };
  if (
    has(
      /\b(?:depose|depot|verse)\b.*\b(?:banque|guichet|especes|liquide|cash|agence|automate|compte)\b/,
    )
  )
    return { in: false, cat: 'retrait', side: 'cash', label: "Dépôt d'espèces" };
  const swap =
    has(/\bechange\b/) &&
    n.match(/\b(?:a|avec) (?!(?:un|une|le|la|les|mon|ma|mes)\b)([a-z][a-z'-]*)/);
  // Billets contre virement : l'argent change de poche, il n'est pas dépensé
  if (swap) return { in: false, cat: 'vir_pote', label: cap(swap[1]) };
  if (has(/\btrouve\b.*\bterre\b/)) return { in: true, cat: 'rev_autre', label: 'Trouvé' };
  const pal = lbl.match(/^([\p{L}][\p{L}'-]*(?: [\p{Lu}][\p{L}'-]*)?)\s+m['’](?:a|ont)\s/iu),
    to = lbl.match(/(?:^|\s)(?:[àÀaA]|aux?)\s+(\p{L}[\p{L}'-]*(?: \p{Lu}[\p{L}'-]*)?)/u),
    lent = n.match(/\b(?:prete|avance)\b/),
    owe = n.match(/\bemprunte\b.*?\ba\s+(\p{L}[\p{L}'-]*)/u),
    who = pal && !NOTWHO.test(plain(pal[1])) ? pal[1] : '';
  if (owe) {
    const p = to ? to[1] : owe[1];
    return { in: true, cat: 'rev_autre', label: cap(p), loan: true, who: cap(p) };
  }
  const me = n.match(FLOW.toMe);
  if (me) {
    const v = me[1] || me[2],
      by = n.match(/\bpar (\p{L}[\p{L}'-]*)/u)?.[1],
      from = who || (by ? lbl.match(/\bpar\s+(\S+)/iu)?.[1] : ''),
      why = say(who ? lbl.slice(who.length).trim() : lbl),
      label = [from && cap(from), why && plain(why) !== plain(from || '') ? why : '']
        .filter(Boolean)
        .join(', '),
      fam = new RegExp(`^(?:${FAM})$`).test(plain(from || ''));
    return {
      in: true,
      label: label || cap(lbl),
      cat: /rendu|rembourse/.test(v)
        ? 'rev_remb'
        : /prete|avance/.test(v)
          ? 'rev_autre'
          : has(/\b(?:noel|anniv|cadeau)/)
            ? 'rev_cadeau'
            : /paye/.test(v)
              ? null
              : fam && /papa|maman|(?:^|mes |les )parents/.test(plain(from))
                ? 'rev_poche'
                : 'rev_cadeau',
      ...(/prete|avance/.test(v) && from && { loan: true, who: cap(from) }),
    };
  }
  const out = n.match(FLOW.fromMe);
  if (out) {
    if (has(/\b(?:asso|association|sdf|mendiant|quete|oeuvre|telethon)\b/))
      return { in: false, cat: 'dons', label: cap(say(lbl)) };
    // « remboursé Paul 10 » se passe du « à », « passe Navigo 90 » n'est pas un cadeau
    const w = to
      ? to[1]
      : (/rendu|rembourse/.test(out[1]) && say(lbl).match(/^\p{L}[\p{L}'-]*/u)?.[0]) || '';
    if (w && !/^(?:la|le|les|un|une)$/i.test(w))
      return {
        in: false,
        cat: 'vir_pote',
        label: cap(w),
        ...(lent && { loan: true, who: cap(w) }),
      };
  }
  const cat = has(FLOW.share) ? 'rev_remb' : IN_SAY.find(([re]) => has(re))?.[1] || null,
    short = say(lbl),
    kin = plain(short)
      .replace(/\b(?:en\s+)?(?:liquide|especes|cash)\b/g, '')
      .trim()
      .match(FLOW.fam);
  if ((has(FLOW.got) || kin) && !has(FLOW.spent))
    return {
      in: true,
      label: cap(short || lbl),
      cat:
        cat ||
        (has(/\b(?:noel|anniv|cadeau)/)
          ? 'rev_cadeau'
          : kin
            ? /papa|maman|^(?:mes |les )?parents/.test(kin[1])
              ? 'rev_poche'
              : 'rev_cadeau'
            : null),
    };
  return { in: false, label: cap(short || lbl) };
}
// Un mot qui ne désigne qu'une catégorie la donne : « loyer 400 », « pain 2 ». Deux possibles, on
// ne choisit pas.
const DULL =
  /^(?:autres?|achats?|trucs?|divers|sport|frais|machin|bidule|inconnu|pour|avec|chez|paul|abonnements?|abo)$/;
function wordCat(lbl, inc) {
  const W = plain(lbl)
      .split(/[^a-z0-9]+/)
      .filter(w => w.length > 2 && !DULL.test(w))
      .map(w => w.replace(/[sx]$/, '')),
    L = CATS.filter(
      c => c[0] !== 'a_classer' && c[1] !== 'transferts' && (c[1] === 'revenus') === !!inc,
    ),
    words = s =>
      plain(s)
        .split(/[^a-z0-9]+/)
        .map(w => w.replace(/[sx]$/, ''));
  // « Courses alimentaires » avant « Courses de la soirée » : les catégories de base sont en tête
  for (const w of W) {
    const hit = CATS0.find(c => L.includes(c) && words(c[2])[0] === w);
    if (hit) return hit[0];
  }
  for (const from of [c => c[2], c => CKW[c[0]] || ''])
    for (const w of W) {
      const hit = L.filter(c => words(from(c)).includes(w));
      if (hit.length === 1) return hit[0][0];
    }
  return null;
}
// « reçus », « rendue », « payés » : le même mot que sans accord
const agree = n =>
  n.replace(
    /\b(recu|rendu|vendu|rembourse|vire|donne|file|passe|envoye|paye|offert|laisse|glisse|prete|avance|emprunte|depense|achete|claque|touche|gagne|trouve|encaisse|retire|depose|verse|echange)e?s?\b/g,
    '$1',
  );
function localParse(s, now = new Date()) {
  const n = agree(E.stripAcc(s).toLowerCase());
  let rest = s;
  const d = new Date(now);
  let dayKnown = true,
    moved = false;
  const cut = re => {
    rest = rest.replace(re, ' ');
  };
  let dm = n.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (dm) {
    const y = dm[3] ? (dm[3].length === 2 ? 2000 + +dm[3] : +dm[3]) : d.getFullYear();
    d.setFullYear(y, +dm[2] - 1, +dm[1]);
    if (!dm[3] && d > now) d.setFullYear(y - 1);
    moved = true;
    cut(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/);
  } else {
    const mm = n.match(
      /\b(\d{1,2})(?:er)?\s+(janv(?:ier)?|fevr?(?:ier)?|mars|avr(?:il)?|mai|juin|juil(?:let)?|aout|sept(?:embre)?|oct(?:obre)?|nov(?:embre)?|dec(?:embre)?)\.?\b/,
    );
    if (mm) {
      d.setMonth(MOISP[mm[2]], +mm[1]);
      if (d > now) d.setFullYear(d.getFullYear() - 1);
      moved = true;
      cut(new RegExp('\\b' + mm[1] + '(?:er)?\\s+\\S+?\\.?(?=\\s|$)', 'i'));
    } else if (/avant[- ]hier/.test(n)) {
      d.setDate(d.getDate() - 2);
      moved = true;
    } else if (/\bhier\b/.test(n)) {
      d.setDate(d.getDate() - 1);
      moved = true;
    } else {
      const w = JRS.findIndex(x => new RegExp('\\b' + x + '\\b').test(n));
      if (w >= 0) {
        d.setDate(d.getDate() - ((d.getDay() - w + 7) % 7));
        moved = true;
        cut(new RegExp('\\b' + JRS[w] + '( dernier)?\\b', 'i'));
      }
    }
  }
  if (/soir/i.test(n)) d.setHours(21, 0);
  else if (/midi/i.test(n)) d.setHours(12, 30);
  else if (/matin/i.test(n)) d.setHours(8, 30);
  else if (/nuit/i.test(n)) d.setHours(1, 0);
  else if (moved) d.setHours(12, 0);
  // « 3 kebabs 24 », « resto 50 pour 2 » : le prix porte l'unité, sinon c'est le dernier nombre qui
  // ne compte pas des gens
  const nums = [
      ...rest.matchAll(
        /([+-]?)\s*(\d+(?:[.,]\d{1,2})?)\s*(€|euros?\b|eur\b|balles?\b|boules?\b|e\b)?/gi,
      ),
    ],
    m =
      nums.find(x => x[3]) ||
      nums
        .filter(
          x =>
            !/(?:^|\s)(?:pour|[àa]|en|x|avec (?:les|ses|mes))\s*$/i.test(rest.slice(0, x.index)) &&
            !THINGS.test(rest.slice(x.index + x[0].length)),
        )
        .pop() ||
      nums[0];
  const lbl = (m ? rest.replace(m[0], ' ') : rest)
    .replace(
      /(?:^|\s)apr[èe]s[- ]midi\b|\b(avec .*|avant[- ]hier|hier|ce (midi|soir|matin)|cette nuit|soir|midi|matin|nuit|dernier)\b/gi,
      '',
    )
    .replace(/\s+/g, ' ')
    .trim();
  const f = moneyFlow(n, lbl),
    inc = m?.[1] === '+' || f.in,
    name = f.label || lbl,
    amt = m ? parseFloat(m[2].replace(',', '.')) * (inc ? 1 : -1) : 0,
    g = f.cat ? null : guess({ lbl: name, amt: inc ? 1 : -1, d: iso(d) });
  return {
    label: name.charAt(0).toUpperCase() + name.slice(1),
    amount: amt,
    date: ymd(d),
    time: p2(d.getHours()) + ':' + p2(d.getMinutes()),
    cat: f.cat || (g && g.conf >= 0.75 ? g.cat : wordCat(name, inc)),
    ...(f.side && { side: f.side }),
    ...(f.loan &&
      m && { due: { who: f.who, v: (inc ? -1 : 1) * Math.round(Math.abs(amt) * 100) } }),
  };
}
