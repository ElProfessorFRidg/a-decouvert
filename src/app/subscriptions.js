// Tant que l'essai court, rien n'est payé : à part, avec de quoi dire que c'est résilié.
const trialRow = s =>
  `<div class="foisr"><span class="ic s" style="--c:var(--warn)"><svg><use href="#i-cal"/></svg></span><button class="tred sp" data-sedit="${esc(s.k)}"><b>${esc(s.name)}</b><small>${esc(fm(s.amt))} le ${esc(dShort(ymd(s.next)))}</small></button><button data-tstop="${esc(s.k)}">Résilié</button></div>`;
// À résilier dans les trois jours, sinon ça part.
const trialSoon = () =>
  subs()
    .filter(s => s.trial && E.dayDiff(ymd(s.next), mToday()) <= 3)
    .sort((a, b) => a.next - b.next)[0];
function renderSubs() {
  const v = $('v-abonnements'),
    all = subs(),
    conf = all.filter(aboPaid),
    trials = all.filter(s => s.trial).sort((a, b) => a.next - b.next),
    pot = all.filter(s => s.status !== 'confirmé' && !s.stop),
    stopL = all.filter(s => s.stop),
    mon = conf.reduce((a, x) => a + x.mon, 0),
    st = stats(),
    now = new Date();
  const cut = all.filter(s => S.subs[s.k]?.cut && !s.stop),
    cm = cut.reduce((a, x) => a + x.mon, 0),
    r = S.livret / 100 / 12,
    fv = n => (r ? (cm * ((1 + r) ** n - 1)) / r : cm * n),
    cutRest = cut.flatMap(s => occurrences(s, dueFrom(dkey(now)), st.b)).length
      ? cut.reduce((a, s) => a + occurrences(s, dueFrom(dkey(now)), st.b).length * s.amt, 0)
      : 0;
  const occ = all
    .filter(s => s.status !== 'ignoré' && !s.stop)
    .concat(foisRuns())
    .flatMap(s => occurrences(s, now, addD(now, 60)).map(d => ({ s, d })))
    .sort((a, b) => a.d - b.d);
  const card = s => {
    const line = `<span class="sp"><b>${esc(s.name)}</b><small${s.rise ? ' class="up"' : ''}>${s.rise ? 'Prix en hausse · ' : ''}${esc(s.freq)} · ${esc(dShort(ymd(s.next)))}</small></span><b class="tn">${esc(fm(s.amt))}</b><svg class="i"><use href="#i-r"/></svg>`;
    const more = `<div class="in"><div class="sm mut">${s.mon === s.amt ? '' : esc(fm(s.mon)) + '/mois · '}${esc(f0(s.yr))}/an${s.n ? ` · ${s.n} paiement${s.n > 1 ? 's' : ''}, ${esc(fm(s.cum))} au total` : ''}</div>
   ${s.change ? `<div class="sm" style="color:var(--${s.rise ? 'dan' : 'pos'})">Nouveau prix depuis le ${esc(dShort(s.change.d))} : ${esc(fm(s.change.from))} → ${esc(fm(s.change.to))}${s.rise ? `, soit +${esc(fm(Math.round(s.rise * s.fac * 12)))} par an` : ''}</div>` : ''}${s.note ? `<div class="sm">${esc(s.note)}</div>` : ''}
   <div class="row" style="margin-top:6px">${s.agg && !S.subs[s.k]?.name && sample && S.ia ? `<button class="soft" data-sguess="${esc(s.k)}"><svg class="i" style="vertical-align:-4px"><use href="#i-spark"/></svg> C'est quelle app ?</button>` : ''}<button data-sedit="${esc(s.k)}">${s.agg && !S.subs[s.k]?.name ? 'Nommer' : 'Modifier'}</button>${s.ids.length ? `<button class="ghost" data-sops="${esc(s.k)}">Opérations</button>` : ''}<label class="row sm"><input type="checkbox" data-cut="${esc(s.k)}" ${S.subs[s.k]?.cut ? 'checked' : ''} style="width:18px;min-height:18px"> simuler l'arrêt</label>${s.use != null ? `<span class="sm">${s.use} usage${s.use > 1 ? 's' : ''}/mois · ${s.use ? esc(fm(Math.round(s.mon / s.use))) + ' par usage' : 'pas utilisé'}</span>` : ''}</div></div>`;
    return `<div class="sub">${fold('abo:' + s.k, cic(s.cat, 's') + line, more, 'subr')}${s.status !== 'confirmé' ? `<div class="ask"><button data-sst="${esc(s.k)}|confirmé">Confirmer</button><button data-sst="${esc(s.k)}|ignoré">Non</button></div>` : ''}</div>`;
  };
  const ri = regIncomes();
  v.innerHTML = `${sample && S.ia && !demo && all.some(x => !x.stop) ? `<button class="aigo" data-act="adv" style="margin:0 0 12px"><svg class="i"><use href="#i-spark"/></svg><span class="sp">Faire le tri avec Claude</span></button>` : ''}<div class="kg"><div class="k"><small>Confirmés par mois</small><b>${esc(fm(mon))}</b><small>${conf.length} abonnement${conf.length > 1 ? 's' : ''}</small></div><div class="k"><small>Par an</small><b>${esc(fm(mon * 12))}</b><small>${S.taux ? Math.round((mon * 12) / S.taux) + ' h de travail' : ''}</small></div><div class="k"><small>Part du revenu prévu</small><b>${pct(mon, S.rev)} %</b><small></small></div></div>
   <div class="g2c" style="margin-top:12px"><div class="card">${trials.length ? `<h3>Essais gratuits</h3>${trials.map(trialRow).join('')}` : ''}<div class="row"${trials.length ? ' style="margin-top:16px"' : ''}><h3 class="sp">Confirmés</h3><button class="soft" data-sadd><svg class="i" style="vertical-align:-4px"><use href="#i-plus"/></svg> Ajouter</button></div>${conf.map(card).join('') || '<p class="mut">Aucun.</p>'}<h3 style="margin-top:14px">Possibles</h3>${pot.map(card).join('') || '<p class="mut">Rien de détecté.</p>'}${
     stopL.length
       ? `<h3 style="margin-top:14px">Arrêtés</h3><div class="stpl">${stopL
           .map(s => {
             const lt = BYID.get(s.ids[s.ids.length - 1]),
               nm =
                 S.subs[s.k]?.name || (lt ? pretty(lt.mer || disp(lt)) : pretty(s.name)) || s.name;
             return `<div class="stp">${cic(s.cat, 's')}<span class="nm"><b>${esc(nm)}</b><small>${esc(cap(s.freq))} · dernier le ${esc(dShort(s.lastD.slice(0, 10)))}</small></span><b class="tn">${esc(fm(s.amt))}</b></div>`;
           })
           .join('')}</div>`
       : ''
   }</div>
   <div class="card">${cut.length ? `<h3>Si tu arrêtes</h3><div class="kg"><div class="k"><small>Par mois</small><b>${esc(fm(cm))}</b></div><div class="k"><small>Par an</small><b>${esc(fm(cm * 12))}</b></div><div class="k"><small>Reste à vivre de cette période</small><b>+${esc(fm(cutRest))}</b><small>échéances restantes évitées</small></div><div class="k"><small>Placé 1 an / 5 ans à ${esc(String(S.livret).replace('.', ','))} %</small><b>${esc(f0(fv(12)))} / ${esc(f0(fv(60)))}</b></div></div>` : ''}
   ${bill() ? '<button class="howr" data-goto="calendrier"><span>Prochaines échéances</span><svg class="i"><use href="#i-r"/></svg></button>' : fold('echeances', 'Échéances à 60 jours', occ.map(o => `<div class="rl"><span>${esc(dShort(ymd(o.d)))} · ${esc(o.s.name)}</span><b class="tn">${esc(fm(o.s.amt))}</b></div>`).join('') || '<p class="mut">Aucune.</p>')}</div></div>${foisCard()}${
     ri.length
       ? `<div class="card" style="margin-top:12px"><div class="row"><h2 class="sp">Revenus réguliers</h2><b class="tn pos">+${esc(fm(ri.reduce((x, s) => x + s.mon, 0)))}/mois</b></div>${ri
           .map(
             s =>
               `<div class="inc"><div class="row" style="flex-wrap:nowrap">${cic(s.cat, 's')}<span class="sp"><b>${esc(s.name)}</b><span class="sm mut" style="display:block">${s.vary ? 'montant et date variables' : esc(s.freq) + (s.vamt ? ' · ' + Math.round(s.lo / 100) + ' à ' + esc(f0(s.hi)) : '') + ' · vers le ' + esc(dShort(ymd(s.next)))}</span></span><b class="tn pos" style="white-space:nowrap">${s.vamt ? '≈ ' : ''}+${esc(fm(s.vary ? s.mon : (s.exp ?? s.amt)))}${s.vary ? '<small class="mut" style="font-weight:500">/mois</small>' : ''}</b><button class="ib ghost" data-iig="${esc(s.k)}" aria-label="Pas régulier" style="width:44px;min-height:44px"><svg class="i" style="width:16px;height:16px"><use href="#i-x"/></svg></button></div>${
                 BYID.get(s.ids[s.ids.length - 1])?.userCat
                   ? ''
                   : `<div class="ichips">${[
                       ['rev_job', 'Salaire'],
                       ['rev_poche', 'Argent de poche'],
                       ['rev_aides', 'Aides'],
                       ['rev_autre', 'Autre'],
                     ]
                       .map(
                         ([c, n]) =>
                           `<button data-icat="${esc(s.k)}|${c}" aria-pressed="${s.cat === c}">${n}</button>`,
                       )
                       .join('')}</div>`
               }</div>`,
           )
           .join('')}</div>`
       : ''
   }`;
}
$('v-abonnements').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if ('fois' in b.dataset) return foisSheet(b.dataset.fois);
  if (b.dataset.tstop) {
    const was = S.manualSubs,
      m = was.find(x => 'm:' + x.id === b.dataset.tstop);
    S.manualSubs = was.filter(x => x !== m);
    save();
    renderSubs();
    toast(`${m.name} résilié`, {
      label: 'Annuler',
      fn: () => {
        S.manualSubs = S.manualSubs.concat(m);
        save();
        render();
      },
    });
    return;
  }
  if (b.dataset.icat) {
    const [k, c] = b.dataset.icat.split('|');
    setIncomeCat(k, c);
    return;
  }
  if (b.dataset.iig) {
    S.subs[b.dataset.iig] = { ...(S.subs[b.dataset.iig] || {}), status: 'ignoré' };
    save();
    renderSubs();
    return;
  }
  if (b.dataset.sguess) {
    const s = subs().find(x => x.k === b.dataset.sguess);
    if (!s) return;
    b.disabled = true;
    ask(
      `Un abonnement est facturé par « ${aiLabel(BYID.get(s.ids[s.ids.length - 1]) || { lbl: s.name })} » pour ${(s.amt / 100).toFixed(2)} € (${s.freq}), en France, en ${new Date().getFullYear()}. Donne jusqu'à 5 apps ou services probables à ce prix exact. Réponds UNIQUEMENT en JSON : [{"name":"nom de l'app","why":"forfait ou option à ce prix, 8 mots max"}]. N'invente pas de prix : si tu n'es pas sûr, mets-le dans why.`,
      {},
      'subs',
      () => [
        'apps',
        {
          libelle: aiLabel(BYID.get(s.ids[s.ids.length - 1]) || { lbl: s.name }),
          prix: s.amt / 100,
          frequence: s.freq,
          annee: new Date().getFullYear(),
        },
      ],
    )
      .then(r => {
        const L = (Array.isArray(r) ? r : r.items || []).filter(x => x && x.name).slice(0, 5);
        openSheet(
          `${HEAD(esc(fm(s.amt)) + ' · ' + esc(s.freq))}<div class="menu">${L.map(x => `<button data-gname="${esc(String(x.name).slice(0, 40))}"><span class="ic" style="--c:var(--acc)"><svg><use href="#g-abo"/></svg></span><span class="sp"><b>${esc(String(x.name).slice(0, 40))}</b><small>${esc(String(x.why || '').slice(0, 80))}</small></span></button>`).join('')}</div><label class="f" for="gnOwn">Autre</label><div class="row" style="flex-wrap:nowrap"><input id="gnOwn" placeholder="Nom de l'app"><button class="pri" id="gnOk">OK</button></div>`,
          'App',
        );
        const setN = n => {
          if (!n) return;
          S.subs[s.k] = { ...(S.subs[s.k] || {}), name: n, status: 'confirmé' };
          s.ids.forEach(id => {
            const t = BYID.get(id);
            if (t && !t.mer) {
              t.mer = n;
            }
          });
          closeSheet(true);
          save();
          renderSubs();
        };
        sh.querySelectorAll('[data-gname]').forEach(x => (x.onclick = () => setN(x.dataset.gname)));
        $('gnOk').onclick = () => setN($('gnOwn').value.trim());
      })
      .catch(e => {
        b.disabled = false;
        aiFail(e, () => b.isConnected && b.click());
      });
    return;
  }
  if (b.dataset.sst) {
    const [k, st] = b.dataset.sst.split('|');
    S.subs[k] = { ...(S.subs[k] || {}), status: st };
    save();
    renderSubs();
  }
  if (b.dataset.sops) {
    const s = subs().find(x => x.k === b.dataset.sops);
    showList({ status: '', q: '' });
    F.q = '';
    FL = s.ids.map(id => BYID.get(id)).filter(Boolean);
    showList({ q: s.name });
  }
  if (b.dataset.sedit || 'sadd' in b.dataset) {
    const s = b.dataset.sedit ? subs().find(x => x.k === b.dataset.sedit) : null;
    const o = s ? S.subs[s.k] || {} : {};
    openSheet(
      `${HEAD(s ? "Modifier l'abonnement" : 'Ajouter un abonnement')}<div class="g2"><div><label class="f" for="sN">Nom</label><input id="sN" value="${esc(s?.name || '')}"></div><div><label class="f" for="sA">Prix (€)</label><input id="sA" inputmode="decimal" value="${s ? esc((s.amt / 100).toFixed(2).replace('.', ',')) : ''}"></div>
     ${!s || s.manual ? `<label class="row" style="grid-column:1/-1;flex-wrap:nowrap;align-items:center;cursor:pointer;min-height:44px"><span class="sp">Essai gratuit</span><span class="sw"><input type="checkbox" id="sT" ${s?.trial ? 'checked' : ''} aria-label="Essai gratuit"><i></i></span></label>` : ''}<div><label class="f" for="sF">Fréquence</label><select id="sF">${FREQ.map(f => `<option ${(s ? s.freq : 'mensuel') === f[2] ? 'selected' : ''}>${f[2]}</option>`).join('')}</select></div><div><label class="f" for="sD">${s?.trial ? 'Premier paiement' : 'Prochaine échéance'}</label>${(() => {
       const nx = s
         ? ymd(s.next)
         : ymd(
             new Date(
               new Date().getFullYear(),
               new Date().getMonth() + 1,
               Math.min(new Date().getDate(), 28),
             ),
           );
       return `<input id="sD" type="date" value="${nx}"${!s || !o.next ? ` data-dflt="${nx}"` : ''}>`;
     })()}</div>
     <div><label class="f" for="sU">Utilisations par mois</label><input id="sU" inputmode="numeric" value="${s?.use ?? ''}"></div><div><label class="f" for="sNo">Note</label><input id="sNo" value="${esc(s?.note || '')}"></div></div>
     <div class="sfoot">${s?.manual ? '<button class="dan" id="sDel">Supprimer</button>' : ''}<button class="pri" id="sOk">Enregistrer</button></div>`,
      'Abonnement',
    );
    if ($('sT'))
      $('sT').onchange = e =>
        (sh.querySelector('label[for=sD]').textContent = e.target.checked
          ? 'Premier paiement'
          : 'Prochaine échéance');
    if ($('sDel'))
      $('sDel').onclick = () => {
        S.manualSubs = (S.manualSubs || []).filter(m => 'm:' + m.id !== s.k);
        closeSheet(true);
        save();
        renderSubs();
      };
    $('sOk').onclick = () => {
      const a = cents($('sA').value),
        u = $('sU').value.trim();
      if (
        wrong(
          ['sN', !s && !$('sN').value.trim(), "Donne un nom à l'abonnement"],
          ['sA', !(a > 0), NOAMT],
          ['sD', !s && !$('sD').value, 'Choisis la date du prochain paiement'],
        )
      )
        return;
      const upd = {
        name: $('sN').value.trim() || undefined,
        amt: a,
        freq: $('sF').value,
        next: $('sD').value || undefined,
        use: u === '' ? undefined : Math.max(0, parseInt(u) || 0),
        note: $('sNo').value.trim() || undefined,
        ...($('sT') ? { trial: $('sT').checked || undefined } : {}),
      };
      if (!s) S.manualSubs = (S.manualSubs || []).concat({ id: Date.now().toString(36), ...upd });
      else if (s.manual) {
        S.manualSubs = S.manualSubs.map(m => ('m:' + m.id === s.k ? { ...m, ...upd } : m));
      } else S.subs[s.k] = { ...o, ...upd, status: o.status || 'confirmé' };
      closeSheet(true);
      save();
      renderSubs();
    };
  }
});
$('v-abonnements').addEventListener('change', e => {
  const k = e.target.dataset.cut;
  if (k) {
    S.subs[k] = { ...(S.subs[k] || {}), cut: e.target.checked };
    save();
    renderSubs();
  }
});
