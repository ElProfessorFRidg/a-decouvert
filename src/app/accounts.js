// Tous les comptes au même endroit. Le compte de tous les jours garde son calcul (`balNow`) ; un
// autre compte part de son dernier solde connu, lu dans un relevé ou tapé, et suit ses opérations.
const mainId = () => S.bal?.acct || mainAcct();
function acctBal(a) {
  if (!a.bal) return null;
  let v = a.bal.amt,
    at = a.bal.at;
  TX.forEach(t => {
    if (t.demo || t.acct !== a.id) return;
    const d = fromBank(t) ? t.bd : t.d.slice(0, 10);
    if (!d || d <= a.bal.at) return;
    v += t.amt;
    if (d > at) at = d;
  });
  return { v, at };
}
function acctsAll() {
  if (demo) return [];
  const main = mainId(),
    n = balNow(),
    w = wallet(),
    used = new Set(TX.map(t => t.acct)),
    L = [
      {
        id: '',
        name: main && S.accounts.some(a => a.id === main) ? acctName(main) : 'Compte courant',
        ic: 'i-card',
        v: n?.v ?? null,
        at: n ? S.bal.at : null,
      },
    ];
  S.accounts.forEach(a => {
    if (a.id === main || (!a.bal && !used.has(a.id))) return;
    const b = acctBal(a);
    L.push({ id: a.id, name: acctName(a.id), ic: 'i-bank', v: b?.v ?? null, at: b?.at });
  });
  if (w.on) L.push({ id: 'cash', name: 'Espèces', ic: 'g-cash', v: w.bal, at: null });
  return L;
}
const acctsTotal = L => L.reduce((x, a) => x + (a.v ?? 0), 0);
function acctsSheet() {
  const L = acctsAll(),
    tot = acctsTotal(L);
  openSheet(
    `${HEAD('Comptes')}<div class="cashb"><small>En tout</small><b class="tn ${tot < 0 ? 'neg' : ''}">${esc(fm(tot))}</b></div>
    ${(L.length ? L : [{ id: '', name: 'Compte courant', ic: 'i-card', v: null }])
      .map(
        a =>
          `<button class="foisr acr" data-ac="${esc(a.id)}"><span class="ic s" style="--c:var(--acc)"><svg><use href="#${a.ic}"/></svg></span><span class="sp"><b>${esc(a.name)}</b>${a.at ? `<small>au ${esc(dShort(a.at))}</small>` : ''}</span><b class="tn ${a.v < 0 ? 'neg' : ''}">${a.v == null ? 'Ajouter' : esc(fm(a.v))}</b></button>`,
      )
      .join('')}
    <div class="sfoot"><button id="acNew">Ajouter un compte</button></div>`,
    'Comptes',
  );
  sh.querySelectorAll('[data-ac]').forEach(
    b =>
      (b.onclick = () => {
        const id = b.dataset.ac;
        if (!id) balSheet();
        else if (id === 'cash') cashSheet();
        else acctSheet(id);
      }),
  );
  $('acNew').onclick = () => acctSheet();
}
function acctSheet(id) {
  const a = S.accounts.find(x => x.id === id),
    b = a && acctBal(a),
    used = a && TX.some(t => t.acct === a.id);
  openSheet(
    `${HEAD(a ? esc(a.name || 'Compte') : 'Nouveau compte')}<label class="f" for="acN">Nom</label><input id="acN" maxlength="40" value="${esc(a?.name || '')}" placeholder="Livret A, LDDS, compte joint">
    <label class="f" for="acV" style="margin-top:14px">Solde aujourd'hui (€)</label><input id="acV" inputmode="decimal" value="${b ? esc(eur2(b.v)) : ''}">
    <div class="sfoot">${a && !used ? '<button class="dan" id="acX">Supprimer</button>' : ''}<button class="pri" id="acOk">Enregistrer</button></div>`,
    'Compte',
  );
  const done = () => {
    save();
    render();
    acctsSheet();
  };
  $('acOk').onclick = () => {
    const name = $('acN').value.trim(),
      v = cents($('acV').value);
    if (!name) return toast('Nom du compte');
    if (v == null) return toast('Montant invalide');
    const c = a || { id: 'u:' + Date.now().toString(36) };
    c.name = name;
    // Rouvrir la fiche sans changer le montant ne doit pas décaler la date du dernier relevé
    if (!b || v !== b.v) c.bal = { amt: v, at: mToday(), src: 'toi' };
    if (!a) S.accounts.push(c);
    done();
  };
  if ($('acX'))
    $('acX').onclick = () => {
      S.accounts = S.accounts.filter(x => x !== a);
      done();
    };
}
