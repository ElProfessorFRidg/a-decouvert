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
   <label class="f" for="nl">Saisie rapide</label><div class="row" style="flex-wrap:nowrap"><input id="nl" placeholder="McDo hier 13,50"><button id="nlGo">Remplir</button></div><p class="sm mut" id="nlInfo"></p>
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
   <details style="margin-top:10px"><summary class="sm" style="cursor:pointer;color:var(--acc)">Plus d'options</summary><div class="g2"><div><label class="f" for="aP">Ma part (€)</label><input id="aP" inputmode="decimal" placeholder="Tout"></div><div><label class="f" for="aN">Note</label><input id="aN" placeholder="Avec qui, pourquoi…"></div></div><div id="aSpl"></div></details><div id="aRf" hidden><label class="f" for="aR">Rembourse</label><select id="aR"><option value="">Rien</option>${refundTargets()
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
      ? `<p class="sm">Ventilation du ticket : ${splits.map(s => esc(CAT[s.c].n) + ' ' + esc(fm(s.v))).join(', ')}</p>`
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
      }),
  );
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
    if (o.date && /^\d{4}-\d{2}-\d{2}$/.test(o.date))
      $('aD').value = o.date + 'T' + (/^\d{2}:\d{2}$/.test(o.time || '') ? o.time : '12:00');
    if (CAT[o.cat]) $('aC').value = o.cat;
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
    const loc = localParse(s);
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
        $('nlInfo').textContent = 'Ticket lu : vérifie le montant et la ventilation.';
      } catch (err) {
        if (mine()) $('nlInfo').textContent = 'Ticket illisible, remplis à la main.';
      }
    };
  }
  $('aOk').onclick = () => {
    const a = cents($('aA').value),
      m = $('aM').value.trim(),
      dv = $('aD').value,
      err = x => ($('aErr').textContent = x);
    if (a == null || a === 0) return err('Montant invalide');
    if (!m) return err('Indique un commerçant ou une description');
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(dv)) return err('Date invalide');
    const pv = $('aP').value.trim(),
      part = pv ? cents(pv) : null;
    if (pv && (part == null || part < 0 || part > Math.abs(a))) return err('Ma part invalide');
    if (splits.reduce((s, x) => s + x.v, 0) > Math.abs(a))
      return err('La ventilation dépasse le montant');
    const amt = kind === 'in' ? Math.abs(a) : kind === 'tr' ? -Math.abs(a) : -Math.abs(a);
    if (demo) {
      demo = false;
      TX = [];
      reindex();
    }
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
// « kebab 8,50 samedi soir », « 12/12 cinéma 9,90 », « remboursement paul 10 » : montant,
// jour, moment, sens de l'argent ; sans Claude
function localParse(s) {
  const n = E.stripAcc(s).toLowerCase();
  let rest = s;
  const d = new Date();
  let dayKnown = true,
    moved = false;
  const cut = re => {
    rest = rest.replace(re, ' ');
  };
  let dm = n.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (dm) {
    const y = dm[3] ? (dm[3].length === 2 ? 2000 + +dm[3] : +dm[3]) : d.getFullYear();
    d.setFullYear(y, +dm[2] - 1, +dm[1]);
    if (!dm[3] && d > new Date()) d.setFullYear(y - 1);
    moved = true;
    cut(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/);
  } else {
    const mm = n.match(
      /\b(\d{1,2})(?:er)?\s+(janv(?:ier)?|fevr?(?:ier)?|mars|avr(?:il)?|mai|juin|juil(?:let)?|aout|sept(?:embre)?|oct(?:obre)?|nov(?:embre)?|dec(?:embre)?)\.?\b/,
    );
    if (mm) {
      d.setMonth(MOISP[mm[2]], +mm[1]);
      if (d > new Date()) d.setFullYear(d.getFullYear() - 1);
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
  const m = rest.match(/([+-]?)\s*(\d+(?:[.,]\d{1,2})?)\s*(?:€|e\b|eur|euros?)?/i);
  const inc =
    m?.[1] === '+' ||
    (/\b(remboursements?|rbt|salaire|argent de poche|vendu|m'a (rendu|rembourse|vire|donne|paye))\b/.test(
      n,
    ) &&
      !/\b(j'?ai|je) (rembourse|rendu|vire|donne)/.test(n));
  const lbl = (m ? rest.replace(m[0], ' ') : rest)
    .replace(
      /\b(avec .*|avant[- ]hier|hier|ce (midi|soir|matin)|cette nuit|soir|midi|matin|nuit|dernier)\b/gi,
      '',
    )
    .replace(/\s+/g, ' ')
    .trim();
  const amt = m ? parseFloat(m[2].replace(',', '.')) * (inc ? 1 : -1) : 0;
  const g = guess({ lbl, amt: inc ? 1 : -1, d: iso(d) });
  return {
    label: lbl.charAt(0).toUpperCase() + lbl.slice(1),
    amount: amt,
    date: ymd(d),
    time: p2(d.getHours()) + ':' + p2(d.getMinutes()),
    cat: g && g.conf >= 0.75 ? g.cat : inc && /rembours|rbt|m'a rendu/.test(n) ? 'rev_remb' : null,
  };
}
