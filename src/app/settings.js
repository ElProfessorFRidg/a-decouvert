function renderImports() {
  const v = $('v-imports');
  const recs = S.imports.slice().reverse();
  v.innerHTML = `<button class="pri wide" data-act="import">Importer un relevé</button>
   ${
     S.held.length
       ? `<div class="card"><h2>À vérifier (${S.held.length})</h2>${S.held
           .map((h, i) => {
             const cands = h.cands.map(id => BYID.get(id)).filter(Boolean),
               l = h.line;
             return `<div class="ri"><div class="sm"><b>${esc(h.why)}</b> · ${esc(h.file)} ligne ${l.row}</div>${(cands.length ? cands : [null]).map((c, j) => `<div class="cmp">${c ? `<div><h4>Existante</h4><b>${esc(disp(c))}</b><br>${esc(fms(c.amt))} · ${esc(dShort(E.effDate(c)))}<br><span class="sm mut">${esc(c.lbl || '')}</span></div>` : '<div><h4>Existante</h4><span class="mut">supprimée depuis</span></div>'}<div><h4>Nouvelle</h4><b>${esc(sugOk(l.sug) || pretty(l.lbl))}</b><br>${esc(fms(l.amt))} · ${esc(dShort(l.pdate || l.bd))}<br><span class="sm mut">${esc(l.lbl)}</span></div></div>`).join('')}
     <div class="qc">${h.status === 'modified' ? `<button data-held="${i}|update">Mettre à jour</button><button data-held="${i}|keep">Garder l'ancienne</button>` : cands.map((c, j) => `<button data-held="${i}|${c.src !== 'import' && !c.linked ? 'link' : 'same:' + c.id}">${cands.length > 1 ? 'Même que n°' + (j + 1) : 'Même opération'}</button>`).join('') + `<button data-held="${i}|separate">Ajouter quand même</button>`}<button data-held="${i}|ignore">Ignorer</button></div></div>`;
           })
           .join('')}</div>`
       : ''
   }
   <div class="card" style="margin-top:12px"><h2>Historique des imports</h2>${
     recs
       .map(m => {
         const c = m.counts || {};
         return `<div class="ri"><div class="row"><b class="sp">${esc(new Date(m.at).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }))}</b><span class="pill ${m.status === 'annulé' ? '' : m.status === 'récupéré' ? 'w' : 'a'}">${esc(m.status === 'ok' ? 'importé' : m.status)}</span>${m.saved === false ? '<span class="pill w">enregistrement non confirmé</span>' : ''}</div>
    <div class="sm">${esc((m.files || []).map(f => f.name + (f.from ? ' (' + dShort(f.from) + ' → ' + dShort(f.to) + ')' : '')).join(', '))}</div><div class="sm mut">${m.legacy ? "Import de l'ancienne version · " : ''}${[
      [c.added ?? 0, 'ajoutée'],
      [(c.attached || 0) + (c.enriched || 0), 'déjà présente'],
      [c.linked || 0, 'rattachée'],
      [c.held || 0, 'en attente'],
      [(c.skipped || 0) + (c.ignored || 0), 'ignorée'],
    ]
      .filter((x, k) => x[0] || k === 0)
      .map(x => x[0] + ' ' + x[1] + (x[0] > 1 && !/attente$/.test(x[1]) ? 's' : ''))
      .join(' · ')}</div>
    <div class="row" style="margin-top:6px"><button class="ghost" data-irep="${esc(m.id)}">Rapport</button>${m.status !== 'annulé' ? `<button class="ghost" data-isee="${esc(m.id)}">Opérations</button><button class="ghost dan" data-iundo="${esc(m.id)}">Annuler</button>` : ''}</div></div>`;
       })
       .join('') || '<p class="mut">Aucun import.</p>'
   }</div>`;
}
$('v-imports').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.held) {
    const [i, d] = b.dataset.held.split('|');
    resolveHeld(+i, d);
  }
  if (b.dataset.irep) showReport(S.imports.find(m => m.id === b.dataset.irep));
  if (b.dataset.isee) showList({ imp: b.dataset.isee });
  if (b.dataset.iundo) undoImport(b.dataset.iundo);
});
function renderPlus() {
  $('v-plus').innerHTML = `<div class="menu">${[
    ['#trier', 'i-sort', 'À trier', ''],
    ['#budgets', 'i-target', 'Budgets et objectifs', "Enveloppes, objectifs d'épargne"],
    ['#carte', 'i-map', 'Carte de tes dépenses', ''],
    ['#abonnements', 'i-repeat', 'Abonnements', 'Ce que tu paies chaque mois'],
    [
      '@accts',
      'i-bank',
      'Comptes',
      acctsAll().some(a => a.v != null) && f0(acctsTotal(acctsAll())),
    ],
    ['@cash', 'g-cash', 'Espèces', wallet().on && f0(wallet().bal)],
    [
      '#imports',
      'i-in',
      'Imports' + (S.held.length ? ' · ' + S.held.length + ' à vérifier' : ''),
      'Historique, annulation, doublons possibles',
    ],
    ['@cards', 'i-share', 'Cartes à partager', ''],
    ['#reglages', 'i-gear', 'Réglages', 'Revenu, thème, sauvegarde, Claude'],
  ]
    .map(x =>
      x[0][0] === '@'
        ? `<button data-act="${x[0].slice(1)}" style="width:100%"><span class="ic" style="--c:var(--acc)"><svg><use href="#${x[1]}"/></svg></span><span class="sp"><b>${esc(x[2])}</b>${x[3] ? `<small class="mut">${esc(x[3])}</small>` : ''}</span><svg class="i"><use href="#i-r"/></svg></button>`
        : `<a href="${x[0]}" class="lk"><button tabindex="-1" style="width:100%"><span class="ic" style="--c:var(--acc)"><svg><use href="#${x[1]}"/></svg></span><span class="sp"><b>${esc(x[2])}</b></span><svg class="i"><use href="#i-r"/></svg></button></a>`,
    )
    .join(
      '',
    )}</div>${bill() ? '' : toolTiles()}${quizTile('margin:0 0 12px')}<button class="wrapb" data-act="wrap" style="margin-bottom:12px"><span><small>Ton année</small><b>${new Date().getFullYear()}</b></span><svg class="i"><use href="#i-spark"/></svg></button><button class="recap" data-act="month" style="margin:0 0 12px"><span><small>Ton mois</small><b>${esc(cap(periodName(period(-1))))}</b></span><svg class="i" style="fill:#fff;stroke:none;width:24px;height:24px"><use href="#i-spark"/></svg></button>`;
}
const NUMF = [
  ['rev', 'Revenu prévu par période (€)', 'eur'],
  ['epargne', 'Épargne prévue par période (€)', 'eur'],
  ['budget', 'Budget dépenses par période (€)', 'eur'],
  ['cardCap', 'Plafond carte sur 30 jours (€)', 'eur'],
  ['startDay', 'La période commence le (jour)', 'int'],
  ['taux', 'Taux horaire net (€)', 'eur'],
  ['livret', 'Taux du livret pour les simulations (%)', 'num'],
  ['repasMaison', 'Repas à la maison par semaine', 'int'],
  ['coutMaison', "Coût d'un repas maison (€), vide = estimé", 'txt'],
  ['bascule', 'Une soirée se termine à (heure)', 'int'],
  ['barPct', "Part alcool d'un paiement au bar (%)", 'int'],
  ['boitePct', 'Part alcool en boîte (%)', 'int'],
  ['maxDehors', 'Repas dehors max par semaine', 'int'],
];
function renderSet() {
  const v = $('v-reglages');
  const ra = regIncomes().reduce((x, s) => x + s.mon, 0);
  const fld = f => {
    const auto = f[0] === 'rev' && !S.revSet && ra;
    const x = auto
      ? ''
      : (f[0] === 'budget' || f[0] === 'cardCap') && S[f[0]] == null
        ? ''
        : S[f[0]];
    return `<div><label class="f" for="s-${f[0]}">${f[1]}</label><input id="s-${f[0]}" data-set="${f[0]}" data-t="${f[2]}" inputmode="decimal" value="${esc(x === '' ? '' : f[2] === 'eur' ? String(x / 100).replace('.', ',') : x)}"${f[0] === 'budget' ? ` placeholder="${esc(String(Math.round(stats(0).dispo) / 100).replace('.', ','))}"` : ''}${auto ? ` placeholder="${esc(String(ra / 100).replace('.', ','))}"` : ''}></div>`;
  };
  const parts = {
    apparence: `<div class="card"><div class="uis" role="radiogroup" aria-label="Interface">${[
      ['classique', 'Classique'],
      ['neuf', 'Billet'],
    ]
      .map(
        o =>
          `<button role="radio" aria-checked="${bill() === (o[0] === 'neuf')}" data-ui="${o[0]}"><span class="uip ${o[0]}" aria-hidden="true">${'<i></i>'.repeat(o[0] === 'neuf' ? 6 : 5)}</span><b>${o[1]}</b></button>`,
      )
      .join(
        '',
      )}</div></div><div class="card" style="margin-top:12px"><div class="g2"><div><label class="f" for="sPf">Profil</label><select id="sPf" data-set="profile" data-t="txt">${PROFILES.map(o => `<option value="${o[0]}" ${(S.profile || 'lyceen') === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></div><div><label class="f" for="sTh">Thème</label><select id="sTh" data-set="theme" data-t="txt">${[
      ['system', 'Auto'],
      ['light', 'Clair'],
      ['dark', 'Sombre'],
    ]
      .map(o => `<option value="${o[0]}" ${S.theme === o[0] ? 'selected' : ''}>${o[1]}</option>`)
      .join(
        '',
      )}</select></div><div><label class="f" for="sTa">Taille du texte</label><select id="sTa" data-set="taille" data-t="txt">${[
      ['', 'Normal'],
      ['grand', 'Grand'],
      ['max', 'Géant'],
    ]
      .map(
        o =>
          `<option value="${o[0]}" ${(S.taille || '') === o[0] ? 'selected' : ''}>${o[1]}</option>`,
      )
      .join(
        '',
      )}</select></div><div><label class="f" for="sSt">Écran au démarrage</label><select id="sSt" data-set="start" data-t="txt">${(bill() ? ['mois', 'operations', 'trier', 'plan', 'toi'] : ['accueil', 'operations', 'trier', 'analyse', 'budgets']).map(k => `<option value="${k}" ${homeOf(ALIAS[S.start] || S.start) === k ? 'selected' : ''}>${VIEWS[k]}</option>`).join('')}</select></div><div><label class="f" for="sTo">Ton des textes de Claude</label><select id="sTo" data-set="ton" data-t="txt"><option value="neutre" ${S.ton !== 'cash' ? 'selected' : ''}>Neutre</option><option value="cash" ${S.ton === 'cash' ? 'selected' : ''}>Direct</option></select></div><div><label class="f" for="sVa">Vannes</label><select id="sVa" data-set="vannes" data-t="txt">${[
      ['hard', 'Sans pitié'],
      ['trash', 'Trash'],
      ['soft', 'Gentilles'],
      ['non', 'Aucune'],
    ]
      .map(o => `<option value="${o[0]}" ${VAN() === o[0] ? 'selected' : ''}>${o[1]}</option>`)
      .join(
        '',
      )}</select></div><div><label class="f" for="sHo">Accueil</label><select id="sHo" data-set="home" data-t="txt"><option value="" ${frontOn() ? 'selected' : ''}>Nouveau</option><option value="avant" ${S.home === 'avant' ? 'selected' : ''}>Ancien</option></select></div><div><label class="f" for="sQh">Devine sur l'accueil</label><select id="sQh" data-set="qhome" data-t="txt"><option value="oui" ${S.qhome !== 'non' ? 'selected' : ''}>Affiché</option><option value="non" ${S.qhome === 'non' ? 'selected' : ''}>Masqué</option></select></div></div></div>`,
    argent: `<div class="card"><div class="g2">${NUMF.slice(0, 4).map(fld).join('')}</div><details class="adv"><summary>Calculs avancés</summary><div class="g2">${NUMF.slice(4).map(fld).join('')}</div></details><button class="soft wide" id="obRe" style="margin-top:12px">Refaire la configuration</button></div>`,
    comptes: `<div class="card"><h2>Comptes</h2>${S.accounts.map(a => `<div class="rl"><input data-acn="${esc(a.id)}" value="${esc(a.name || '')}" aria-label="Nom du compte"><span class="sm mut tn">${esc(a.num ? mask(a.num) : 'saisi')}</span></div>`).join('') || ''}<button class="soft" id="acAdd" style="margin-top:12px"><svg class="i" style="vertical-align:-4px"><use href="#i-plus"/></svg> Ajouter un compte</button>
    <h2 style="margin-top:16px">Règles</h2>${S.rules.map((r, i) => `<div class="rl"><span>« ${esc(cap(r.m))} » ${r.s === '+' ? '(entrées)' : ''} ${r.acct ? '(' + esc(acctName(r.acct)) + ')' : ''} → <b>${esc(CAT[r.c]?.n)}</b> <span class="sm mut">${TX.filter(t => ruleHit(t, r)).length} opérations</span></span><button class="ghost dan" data-rdel="${i}">Supprimer</button></div>`).join('') || ''}<button class="soft" id="rAdd" style="margin-top:12px"><svg class="i" style="vertical-align:-4px"><use href="#i-plus"/></svg> Ajouter une règle</button></div>`,
    categories: catsCard(),
    voyages: demo ? '' : tripsCard(),
    chiffrement: `<div class="card secc"><div class="row" style="gap:10px;flex-wrap:nowrap"><span class="ic" style="--c:${encOn() ? 'var(--pos)' : 'var(--mut)'}"><svg><use href="#i-lock"/></svg></span><span class="sp"><b>${encOn() ? 'Activé' : 'Désactivé'}</b><small class="mut">${encOn() ? 'Illisible sans ton code' : 'Pas synchronisé avec ton compte'}</small></span></div><div class="row" style="margin-top:12px;gap:8px">${encOn() ? '<button id="ckLock">Verrouiller</button><button id="ckChg">Changer le code</button>' : '<button class="pri" id="ckOn">Activer</button>'}</div>${
      encOn()
        ? `<div class="rl" style="margin-top:12px"><span>Clé de secours<small class="sm mut" style="display:block">${CMETA.rec ? 'Créée' : 'Aucune : code oublié = données perdues'}</small></span><button class="soft" id="ckRec">${CMETA.rec ? 'Refaire' : 'Créer'}</button></div><div class="rl"><label for="ckAl">Verrouiller après</label><select id="ckAl" style="width:auto">${[
            [0, 'Jamais'],
            [1, '1 minute'],
            [5, '5 minutes'],
            [15, '15 minutes'],
            [60, '1 heure'],
          ]
            .map(
              o => `<option value="${o[0]}" ${alMin() === o[0] ? 'selected' : ''}>${o[1]}</option>`,
            )
            .join('')}</select></div>`
        : ''
    }</div>`,
    synchro: syncCard(),
    iphone: extrasCard(),
    commerces:
      dbNs && !window.nativeVault
        ? `<div class="card" style="margin-top:12px" id="commC"><h2>Base commune</h2><label class="row" style="flex-wrap:nowrap;align-items:center;margin-top:12px;cursor:pointer"><span class="sp">Partager mes commerçants<small class="sm mut" style="display:block">Nom, type de lieu, ville et catégorie, jamais de montant ni de date. Visible par les autres utilisateurs, lié à ton compte.</small></span><span class="sw"><input type="checkbox" id="shareC" ${S.share === true ? 'checked' : ''} aria-label="Partager mes commerçants"><i></i></span></label><p class="sm mut" style="margin:10px 0 0">${commErr && S.share ? '<span style="color:var(--dan)">Partage refusé pour ton compte pour l\'instant</span> · ' : ''}${COMM ? `${COMM.size} commerçant${COMM.size > 1 ? 's' : ''} · ${COMMDOCS.filter(d => d.id !== myUid).length} contributeur${COMMDOCS.filter(d => d.id !== myUid).length > 1 ? 's' : ''}` : 'Chargement…'}</p>${
            amOwner && COMM && COMM.size
              ? `<details class="adv"><summary>Modérer</summary><div class="cmod">${commTop()
                  .map(
                    x =>
                      `<div class="rl"><div><b>${esc(x.name || x.k)}</b><small class="sm mut" style="display:block">${x.cat && CAT[x.cat] ? esc(CAT[x.cat].n) + ' · ' : ''}${x.city ? esc(x.city) + ' · ' : ''}${x.n} vote${x.n > 1 ? 's' : ''}</small></div><button class="ghost dan" data-cdel="${esc(x.k)}">Retirer</button></div>`,
                  )
                  .join('')}</div></details>`
              : ''
          }</div>`
        : '',
    claude: `<div class="card"><label class="row" style="flex-wrap:nowrap;align-items:center;margin-top:12px;cursor:pointer"><b class="sp">Utiliser Claude</b><span class="sw"><input type="checkbox" id="sIa" ${S.ia ? 'checked' : ''} aria-label="Utiliser Claude"><i></i></span></label><p class="sm mut" style="margin:8px 0 0">Reçoit le nom de tes opérations, sans IBAN, carte ni nom de personne, leurs montants et dates, tes voyages et ce que tu lui précises. Jamais ton solde ni ton fichier.</p>${aiSpendHTML()}${window.nativeClaude ? `<button class="soft wide" style="margin-top:12px" id="ncBtn">${nativeClaude.linked ? 'Changer la connexion' : 'Connecter Claude'}</button>` : ''}
   ${
     S.ia
       ? `<label class="row" style="flex-wrap:nowrap;align-items:center;margin-top:12px;cursor:pointer"><span class="sp">Noms des commerçants automatiques</span><span class="sw"><input type="checkbox" id="autoNm" ${S.autoNames !== false ? 'checked' : ''} aria-label="Noms des commerçants automatiques"><i></i></span></label>${webState !== 'off' ? `<label class="row" style="flex-wrap:nowrap;align-items:center;margin-top:12px;cursor:pointer"><span class="sp">Recherche internet<small class="sm mut" style="display:block">${webState === 'ready' ? (window.nativeClaude ? 'Google, Bing et DuckDuckGo' : 'Parallel Search') : webState === 'reauth' ? 'Parallel Search à reconnecter' : 'Parallel Search non connecté'}</small></span><span class="sw"><input type="checkbox" id="webNm" ${S.web !== false && webState === 'ready' ? 'checked' : ''} ${webState === 'ready' ? '' : 'disabled'} aria-label="Recherche internet"><i></i></span></label>` : ''}<details class="adv"><summary>Modèles</summary><div class="g2" style="margin-top:10px">${AIACT.map(a => `<div><label class="f" for="aim-${a[0]}">${a[1]}</label>${modelSelect(a[0])}</div>`).join('')}</div>
   ${
     sample && !demo
       ? `<div class="row" style="margin-top:12px"><button class="soft" id="mCheck" ${modelBusy ? 'disabled' : ''}>${modelBusy ? 'Recherche…' : 'Chercher les nouveaux modèles'}</button><span class="sm mut">${esc(modelMsg || (S.modelsAt ? 'Vérifié le ' + new Date(S.modelsAt).toLocaleDateString('fr-FR') : ''))}</span></div>
   <label class="row sm" style="margin-top:8px"><input type="checkbox" id="sAu" ${S.autoUp !== false ? 'checked' : ''} style="width:18px;min-height:18px"> Passer au nouveau modèle de la même famille</label>`
       : ''
   }</details>`
       : ''
   }</div>`,
    donnees: `<div class="card"><div class="bkg"><button data-act="backup">Tout sauvegarder</button><button id="rsBtn">Restaurer</button><input type="file" id="rsF" accept=".json,application/json" hidden><button id="csvAll">Exporter pour Excel</button></div>${
      S.trash.length ? `<h2 style="margin-top:16px">Corbeille (${S.trash.length})</h2>` : ''
    }${S.trash
      .slice(0, 8)
      .map(
        t =>
          `<div class="rl"><span>${esc(disp(t))} <span class="sm mut">${esc(fms(t.amt))} · ${esc(dShort(E.effDate(t)))}</span></span><button class="ghost" data-rest="${esc(t.id)}">Restaurer</button></div>`,
      )
      .join(
        '',
      )}${S.trash.length > 8 ? `<button class="ghost" id="restAll">Tout restaurer (${S.trash.length})</button>` : ''}
    </div><button class="dan wide" id="wipe" style="margin-top:12px">Tout effacer</button>`,
    app: `${appCard()}<div class="card" style="margin-top:12px"><h2>En cas de souci</h2><div class="bkg"><button id="diag">Vérifier les calculs</button><button data-oops="copy">Copier les erreurs</button></div><div id="diagOut"></div><details class="adv lgl"><summary>Confidentialité et mentions légales</summary><div class="sm">
<p>Tes opérations restent dans ce navigateur. Avec un code de chiffrement, une copie chiffrée (AES-256) va sur ton compte : sans ton code, personne ne peut la lire, ni le serveur ni l'auteur de l'app.</p>
<p>Lieu des paiements, si tu l'actives : ton iPhone relève sa position à chaque paiement Apple Pay et demande à Plans, d'Apple, l'adresse et les commerces autour. Le lieu reste avec tes opérations ; ni Claude ni l'auteur de l'app ne reçoivent ta position ni l'adresse. Si le nom du terminal ne dit rien, Claude reçoit les noms des commerces autour, avec leur distance, pour trouver le bon. Pour la vanne d'un paiement, Claude reçoit le nom et le type du commerce, la ville, la somme, le jour et l'heure, et tait le nom si le terminal semble être celui d'une personne.</p>
<p>Claude, si tu l'actives : libellés masqués, montants, dates, voyages et ce que tu lui précises, pour proposer un nom et une catégorie. Quand tu lui poses une question : ta question, les totaux que l'app calcule pour y répondre et le nom des commerçants, jamais le nom d'une personne.</p>
<p>Base commune, si tu l'actives : nom, type de lieu, ville et catégorie de tes commerçants, liés à ton compte. La désactiver retire ta contribution.</p>
<p>Cette app n'ajoute ni publicité ni mesure d'audience. « Tout effacer » supprime tout ce qu'elle garde ici et sur ton compte.</p>
<p><b>Éditeur</b> : particulier, publication non professionnelle ; son identité est connue de l'hébergeur.<br><b>Hébergeur</b> : Anthropic, PBC (claude.ai), 548 Market Street, PMB 90375, San Francisco, CA 94104, États-Unis.</p></div></details></div>`,
  };
  v.innerHTML = setScreen(parts);
  v.querySelectorAll('[data-ui]').forEach(
    b =>
      (b.onclick = () => {
        if (bill() === (b.dataset.ui === 'neuf')) return;
        S.ui = b.dataset.ui;
        buzz(8);
        save();
        render();
      }),
  );
  v.querySelectorAll('[data-set]').forEach(
    i =>
      (i.onchange = () => {
        const k = i.dataset.set,
          t = i.dataset.t,
          x = i.value;
        if (k === 'rev') {
          S.revSet = x.trim() !== '';
          if (!S.revSet) {
            save();
            render();
            return;
          }
        }
        if (
          (k === 'budget' || k === 'cardCap') &&
          (x.trim() === '' || (k === 'cardCap' && cents(x) === 0))
        ) {
          S[k] = null;
          save();
          render();
          return;
        }
        if (t === 'eur') {
          const c = cents(x || '0');
          if (wrong([i, c == null, NOAMT])) return;
          S[k] = Math.abs(c);
        } else if (t === 'int') S[k] = Math.max(0, parseInt(x) || 0);
        else if (t === 'num') S[k] = parseFloat(String(x).replace(',', '.')) || 0;
        else S[k] = x;
        S.startDay = Math.min(31, Math.max(1, S.startDay || 1));
        S.bascule = Math.min(12, S.bascule);
        save();
        render();
      }),
  );
  v.querySelectorAll('[data-acn]').forEach(
    i =>
      (i.onchange = () => {
        const a = S.accounts.find(x => x.id === i.dataset.acn);
        if (a) {
          a.name = i.value.trim();
          save();
        }
      }),
  );
  v.querySelectorAll('[data-rdel]').forEach(
    b =>
      (b.onclick = () => {
        S.rules.splice(+b.dataset.rdel, 1);
        TX.forEach(classify);
        save();
        renderSet();
      }),
  );
  $('rAdd').onclick = ruleNew;
  $('acAdd').onclick = () => acctSheet();
  v.querySelectorAll('[data-rest]').forEach(
    b => (b.onclick = () => restoreTrash([b.dataset.rest])),
  );
  if ($('restAll')) $('restAll').onclick = () => restoreTrash(S.trash.map(t => t.id));
  $('obRe').onclick = () => {
    onbSeq = null;
    onboard(0);
  };
  catsBind(v);
  $('sIa').onchange = e => {
    S.ia = e.target.checked;
    save();
    setTimeout(renderSet, 260);
  };
  $('mCheck')?.addEventListener('click', () => checkModels(true));
  $('sAu')?.addEventListener('change', e => {
    S.autoUp = e.target.checked;
    save();
  });
  v.querySelectorAll('[data-aim]').forEach(
    x =>
      (x.onchange = () => {
        (S.aiModels || (S.aiModels = {}))[x.dataset.aim] = x.value;
        save();
      }),
  );
  if (window.nativeApp) phoneWire();
  $('rsBtn').onclick = () => $('rsF').click();
  $('rsF').onchange = e => e.target.files[0] && restoreFile(e.target.files[0]);
  $('csvAll').onclick = () => exportCSV(TX, 'tout');
  $('diag').onclick = () => {
    $('diagOut').innerHTML = selfTest()
      .map(
        r =>
          `<div class="sm" style="color:${r[0] ? 'var(--pos)' : 'var(--dan)'}">${r[0] ? 'Réussi' : 'Échec'} · ${esc(r[1])}</div>`,
      )
      .join('');
  };
  // Code dans les réglages : code actuel, puis nouveau code, puis confirmation, avec le même
  // pavé que l'écran de verrouillage
  const ckForm = (title, mode) => {
    openSheet(`${HEAD(title)}<div id="ckF"></div>`, title);
    const host = $('ckF'),
      k0 = CMETA?.kind === 'pin' ? 'pin' : 'pass';
    const finish = async (api, fn, msg) => {
      const ok = await fn();
      if (ok) await api.ok();
      closeSheet(true);
      renderSet();
      toast(ok ? msg : "Rien n'a changé : l'enregistrement a échoué, réessaie");
    };
    const sCur = dir =>
      codePad(host, {
        id: 'ckO',
        sheet: true,
        kind: k0,
        len: k0 === 'pin' ? pinLenGet(CMETA?.salt) : null,
        min: 4,
        max: 24,
        short: 'Code trop court',
        title: 'Code actuel',
        titlePass: CMETA?.kind === 'pass' ? 'Mot de passe actuel' : 'Code actuel',
        action: mode === 'off' ? 'Désactiver' : 'Suivant',
        dir,
        submit: async (v, k, api) => {
          if (!(await ckTry(v, CMETA)))
            return CMETA?.kind === 'pass' ? 'Mot de passe incorrect' : 'Code incorrect';
          if (mode === 'off') return finish(api, ckDisable, 'Chiffrement désactivé');
          if (mode === 'rec') {
            await api.ok();
            await recShow(v);
            return;
          }
          sNew(k0, '', 'r');
        },
      });
    const sNew = (k, err, dir) =>
      codePad(host, {
        id: 'ckN',
        sheet: true,
        kind: k,
        seg: true,
        min: 6,
        title: mode === 'chg' ? 'Nouveau code' : 'Choisis un code',
        titlePass: mode === 'chg' ? 'Nouveau mot de passe' : 'Choisis un mot de passe',
        ac: 'new-password',
        enter: 'next',
        ph: '8 caractères minimum',
        minPass: 8,
        meter: true,
        action: 'Suivant',
        err,
        dir,
        back: mode === 'chg' ? () => sCur('l') : null,
        submit: (v, k) => {
          const er = codeErr(v, k);
          if (er) return er;
          sConf(v, k);
        },
      });
    const sConf = (v, k) =>
      codePad(host, {
        id: 'ckN2',
        sheet: true,
        kind: k,
        len: k === 'pin' ? v.length : null,
        title: 'Confirme ton code',
        titlePass: 'Confirme ton mot de passe',
        sub: 'Note-le : sans lui, tes données sont perdues.',
        ac: 'new-password',
        action: mode === 'chg' ? 'Changer' : 'Activer',
        busyLabel: 'Chiffrement…',
        dir: 'r',
        back: () => sNew(k, '', 'l'),
        foot: rmSw('ckRm'),
        submit: async (w, _, api) => {
          if (w !== v) {
            sNew(k, 'Les codes ne correspondent pas', 'l');
            return;
          }
          const rm = $('ckRm').checked;
          let had = false;
          await finish(
            api,
            async () => {
              const was = CMETA;
              had = !!was?.rec;
              const r = await ckEnable(v, rm, k);
              if (CMETA === was) return (had = false);
              pinLenSet(CMETA.salt, v, k);
              return r;
            },
            mode === 'chg' ? 'Code changé' : 'Données chiffrées',
          );
          if (had) recShow(v);
        },
      });
    mode === 'on' ? sNew('pin') : sCur();
  };
  $('ckRec') && ($('ckRec').onclick = () => ckForm('Clé de secours', 'rec'));
  $('ckAl') &&
    ($('ckAl').onchange = e => {
      alSet(+e.target.value);
    });
  $('ckOn') && ($('ckOn').onclick = () => ckForm('Activer le chiffrement', 'on'));
  $('ckChg') && ($('ckChg').onclick = () => ckForm('Changer le code', 'chg'));
  $('ckOff') && ($('ckOff').onclick = () => ckForm('Désactiver le chiffrement', 'off'));
  $('ckLock') && ($('ckLock').onclick = ckLockNow);
  $('wipe').onclick = () => {
    openSheet(
      `${HEAD('Tout effacer')}<p>Opérations, réglages, règles, budgets, imports : tout part, ici et sur ton compte. Télécharge d'abord une sauvegarde.</p><button data-act="backup" style="width:100%">Télécharger une sauvegarde</button><div class="sfoot"><button data-close>Annuler</button><button id="wOk" class="holdd"><span>Maintenir pour effacer</span></button></div>`,
      'Effacer',
    );
    holdBtn($('wOk'), 1200, () => {
      const undo = undoAll(),
        keep = { theme: S.theme, ia: S.ia };
      S = { ...JSON.parse(JSON.stringify(DEF)), ...keep, wiped: true };
      TX = [];
      reindex();
      demo = false;
      dropAside();
      closeSheet(true);
      save(true);
      render();
      toast('Tout est effacé', undo);
    });
  };
}
const bkAgo = () => {
  if (!S.bkAt) return 'Jamais';
  const n = E.dayDiff(dkey(new Date()), dkey(new Date(S.bkAt)));
  return n < 1 ? "Aujourd'hui" : n < 2 ? 'Hier' : `Il y a ${n} jours`;
};
// Juste avant de tout remplacer ou effacer : de quoi revenir en arrière d'un geste.
function undoAll() {
  const was = demo ? null : JSON.stringify({ S, TX: cleanTX() });
  return (
    was && {
      label: 'Annuler',
      fn: () => {
        adopt(JSON.parse(was));
        demo = false;
        save(true);
        render();
      },
    }
  );
}
async function dl(name, data, type) {
  if (downloads) {
    try {
      await downloads.save({ filename: name, data });
      return true;
    } catch (e) {}
  }
  try {
    await navigator.clipboard.writeText(data);
    toast('Téléchargement indisponible ici : copié dans le presse-papiers');
    return true;
  } catch (e) {
    openSheet(
      `${HEAD('Copier la sauvegarde')}<p class="sm mut">Ce navigateur bloque le téléchargement. Sélectionne et copie le texte.</p><textarea readonly aria-label="Sauvegarde" style="min-height:50vh;font-family:ui-monospace,monospace;font-size:16px">${esc(data)}</textarea>`,
      'Copie',
    );
    return false;
  }
}
async function backup() {
  const clean = TX.map(t => {
    const { d, noTime, ...r } = t;
    return r;
  });
  const ok = await dl(
    'budget-perso-sauvegarde-' + dkey(new Date()) + '.json',
    JSON.stringify(
      { app: 'budget-perso', schema: 2, exportedAt: new Date().toISOString(), S, TX: clean },
      null,
      1,
    ),
  );
  if (!ok || demo) return;
  S.bkAt = Date.now();
  save();
  if (view === 'reglages') renderSet();
}
function restoreFile(f) {
  if (f.size > E.T.FILE_MAX) {
    toast(`Fichier trop gros : ${Math.round(E.T.FILE_MAX / 1048576)} Mo au maximum`);
    return;
  }
  f.text().then(txt => {
    let o;
    try {
      o = JSON.parse(txt);
    } catch (e) {
      toast("Ce n'est pas une sauvegarde : choisis le fichier .json de l'app");
      return;
    }
    try {
      o = E.checkBackup(o, DEF);
    } catch (e) {
      toast(e.message);
      return;
    }
    const m = o.S.v >= 2 ? o : E.migrate(o.S, o.TX);
    const ids = new Set(TX.map(t => t.id)),
      nNew = m.TX.filter(t => !ids.has(t.id)).length;
    openSheet(
      `${HEAD('Restaurer une sauvegarde')}<p>${[
        [m.TX.length, 'opération'],
        [(m.S.imports || []).length, 'import'],
        [(m.S.rules || []).length, 'règle'],
      ]
        .filter((x, i) => !i || x[0])
        .map(([n, w]) => `${n} ${w}${n > 1 ? 's' : ''}`)
        .join(
          ', ',
        )}${o.exportedAt ? ', du ' + esc(new Date(o.exportedAt).toLocaleString('fr-FR')) : ''}.</p><button id="rsM" style="width:100%;min-height:50px;margin-top:8px">Ajouter les ${nNew} absente${nNew > 1 ? 's' : ''}</button>${TX.filter(t => !t.demo).length ? `<p class="sm mut" style="margin:10px 0 0">Tout remplacer efface les ${TX.filter(t => !t.demo).length} opérations d'ici.</p>` : ''}<div class="sfoot"><button data-close>Annuler</button><button class="pri dan" id="rsR">Tout remplacer</button></div>`,
      'Restaurer',
    );
    $('rsM').onclick = () => {
      const undo = undoAll();
      demoEnd();
      TX = TX.concat(m.TX.filter(t => !ids.has(t.id)));
      const known = new Set(S.imports.map(x => x.id));
      S.imports = S.imports.concat((m.S.imports || []).filter(x => !known.has(x.id)));
      reindex();
      TX.forEach(classify);
      demo = false;
      closeSheet(true);
      save(true);
      render();
      toast(`${nNew} opération${nNew > 1 ? 's' : ''} ajoutée${nNew > 1 ? 's' : ''}`, undo);
    };
    $('rsR').onclick = () => {
      const undo = undoAll();
      adopt({ S: m.S, TX: m.TX });
      S.wiped = false;
      demo = false;
      closeSheet(true);
      save(true);
      render();
      toast('Sauvegarde restaurée', undo);
    };
  });
}
function exportCSV(list, tag) {
  const rows = [
    [
      'date_achat',
      'date_bancaire',
      'commercant',
      'libelle_banque',
      'montant',
      'ma_part',
      'categorie',
      'groupe',
      'compte',
      'note',
      'origine',
      'id',
    ],
  ].concat(
    list
      .filter(Boolean)
      .sort((a, b) => a.d.localeCompare(b.d))
      .map(t => [
        E.effDate(t),
        t.bd || '',
        disp(t),
        t.lbl || '',
        (t.amt / 100).toFixed(2).replace('.', ','),
        t.part != null ? (t.part / 100).toFixed(2).replace('.', ',') : '',
        CAT[t.cat].n,
        GROUPS[grp(t.cat)][0],
        acctName(t.acct),
        t.note || '',
        srcName[t.src] || t.src,
        t.id,
      ]),
  );
  dl(
    'budget-' + tag + '-' + dkey(new Date()) + '.csv',
    '﻿' + rows.map(r => r.map(E.csvCell).join(';')).join('\r\n'),
  );
}
function selfTest() {
  const out = [],
    csv = (r, h = 'Date;Libellé;Montant') => h + '\n' + r.map(x => x.join(';')).join('\n');
  const run = (H, t) => {
    const f = [E.parseText('t.csv', t, 'UTF-8')],
      p = E.plan(H, f);
    return { p, r: E.commit(H, p, { imports: [] }) };
  };
  const A = csv([
    ['2026-01-02', 'LIDL', '-12,40'],
    ['2026-01-02', 'LIDL', '-12,40'],
    ['2026-01-03', 'KFC', '-9,25'],
  ]);
  const x = run([], A),
    y = run(x.r.history, A);
  out.push([x.r.history.length === 3, 'Deux achats identiques gardés, 3 lignes importées']);
  out.push([
    y.r.history.length === 3 && y.p.items.every(i => i.status === 'present'),
    'Réimport du même fichier : 0 nouvelle',
  ]);
  const t0 = performance.now();
  for (let i = 0; i < 50; i++) renderDetailProbe();
  out.push([
    true,
    `Ouverture d'un détail (rendu) : ${((performance.now() - t0) / 50).toFixed(1)} ms en moyenne`,
  ]);
  out.push([!E.pDate('31/02/2026'), '31/02 refusé']);
  out.push([E.pNum('1 234,56') === 123456, 'Montant français']);
  out.push([E.csvCell('=SUM(A1)').startsWith("'"), 'Export protégé contre les formules']);
  return out;
}
function renderDetailProbe() {
  const t = TX[0];
  if (!t) return;
  const keep = detId;
  detId = t.id;
  const body = $('dBody').innerHTML;
  renderDetail();
  $('dBody').innerHTML = body;
  detId = keep;
}
