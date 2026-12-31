// Détail du budget : chaque montant s'ouvre sur ce qui le compose
const howDay = d => dShort(d.slice(0, 10)),
  howRow = (l, v, sub = '', act = '') =>
    `<${act ? `button ${act}` : 'div'} class="hw"><span class="sp">${l}${sub ? `<small>${sub}</small>` : ''}</span><b class="tn">${v}</b></${act ? 'button' : 'div'}>`,
  howSec = (id, op, t, v, body, open) =>
    `<details class="how" data-h="${id}"${open.has(id) ? ' open' : ''}><summary><span class="op">${op}</span><span class="sp">${t}</span><b class="tn">${v}</b><svg class="i"><use href="#i-r"/></svg></summary><div>${body}</div></details>`,
  howSum = (t, v, cls = '') =>
    `<div class="howt ${cls}"><span class="op">=</span><span class="sp">${t}</span><b class="tn">${v}</b></div>`;

function howIncome(s) {
  const p = s.plan;
  if (p.kind === 'set')
    return (
      howRow('Revenu que tu as fixé', esc(fm(p.plan))) +
      (p.all > p.plan
        ? howRow('Vraiment reçu', esc(fm(p.all)), 'Plus que prévu : c’est ce montant qui compte')
        : '') +
      '<button class="soft" data-hauto="rev">Calculer avec mes vrais revenus</button>'
    );
  if (p.kind !== 'auto')
    return (
      (p.kind === 'avg'
        ? howRow(
            'Moyenne reçue avant',
            esc(fm(p.plan)),
            `Sur ${p.n} mois. Aucun revenu régulier trouvé`,
          )
        : p.kind === 'def'
          ? howRow('Montant de départ', esc(fm(p.plan)), 'Aucun revenu trouvé, mets le tien')
          : '') +
      (p.all ? howRow('Reçu sur la période', esc(fm(p.all))) : '') +
      (p.kind === 'avg' ? '<p class="sm mut">Le plus grand des deux compte.</p>' : '') +
      '<a class="lk" href="#reglages"><button class="soft" data-close>Régler mon revenu</button></a>'
    );
  return (
    p.rows
      .map(r => {
        const x = r.s,
          k = [];
        if (r.off) k.push('Pas compté');
        else {
          if (r.slow) k.push(`${fm(x.amt)} (${x.freq}), étalé par mois`);
          else if (r.late) k.push('Pas encore reçu, montant prévu');
          else if (x.vary) k.push(r.got < r.v ? 'Moyenne par mois' : 'Reçu');
          else if (!r.v) k.push('Pas encore commencé');
          else {
            if (r.got)
              k.push(
                `${fm(r.got - r.dup)} reçus ${r.l.length - (r.dup ? 1 : 0) > 1 ? `en ${r.l.length - (r.dup ? 1 : 0)} fois` : 'le ' + howDay(r.l[0].d)}`,
              );
            if (r.wait) k.push(`${fm(r.wait)} attendus`);
          }
          if (r.wait && x.vamt) k.push('montant qui bouge, prévu au plus bas');
          if (r.dup) k.push(`${fm(r.dup)} arrivés en fin de période, gardés pour la suivante`);
        }
        return `<div class="hw${r.off ? ' no' : ''}"><span class="sp">${esc(x.name)}<small>${esc(k.join(' · '))}</small></span><b class="tn">${esc(fm(r.v))}</b><label class="sw"><input type="checkbox" data-hsrc="${esc(x.k)}" ${r.off ? '' : 'checked'}><i></i><span class="sr">Compter ${esc(x.name)}</span></label></div>`;
      })
      .join('') +
    p.more
      .map(t =>
        howRow(
          esc(disp(t)),
          esc(fm(incomeOf(t))),
          `${t.covers?.length ? 'Reçu en plus de la dépense' : isRefIn(t) ? 'Remboursement sans dépense' : 'Une fois'}, le ${esc(howDay(t.d))}`,
          `data-hop="${esc(t.id)}"`,
        ),
      )
      .join('')
  );
}
function howSave(s) {
  const A = S.autoBud || {};
  if (!A.on) return howRow('Épargne que tu as fixée', esc(fm(S.epargne)));
  if (mtK() === '503020')
    return howRow('20 % de ce qui rentre', esc(fm(saveAmt(s.rev))), 'Règle 50 / 30 / 20');
  if (A.t === 'eur') return howRow('Montant que tu as fixé', esc(fm(saveAmt(s.rev))));
  if (A.t === 'goals')
    return S.goals
      .map(g => {
        const d = E.pYMD(g.d),
          n = new Date(),
          m = Math.max(1, (d.getFullYear() - n.getFullYear()) * 12 + d.getMonth() - n.getMonth());
        return howRow(
          esc(g.n),
          esc(fm(Math.max(0, Math.ceil((g.t - g.s) / m)))),
          `Reste ${esc(fm(Math.max(0, g.t - g.s)))} sur ${m} mois`,
        );
      })
      .join('');
  return howRow(`${+A.v || 0} % de ce qui rentre`, esc(fm(saveAmt(s.rev))));
}
const howName = p =>
  p.roll || p.a.getDate() !== 1
    ? `${dShort(p.as)} → ${dShort(dkey(addD(p.b, -1)))}`
    : p.a.toLocaleDateString('fr-FR', { month: 'long' }).replace(/^./, c => c.toUpperCase());
function howPast(ma, budget) {
  const d = budget - ma.tot;
  return (
    ma.P.map(x =>
      howRow(
        esc(howName(x.p)),
        x.all ? esc(fm(x.use ? Math.round(x.sp.tot * x.use) : x.all)) : '',
        !x.all
          ? 'Aucune dépense connue'
          : !x.use
            ? 'Relevé incomplet, pas compté'
            : x.use > 1
              ? `${esc(fm(x.sp.tot))} sur une partie du mois, ramenés au mois entier`
              : '',
      ),
    ).join('') +
    ma.big
      .map(t =>
        howRow(
          esc(disp(t)),
          esc(fm(spendBy([t]).tot)),
          'Hors du commun, pas compté',
          `data-hop="${esc(t.id)}"`,
        ),
      )
      .join('') +
    (ma.n
      ? howRow(
          '<b>Moyenne</b>',
          esc(fm(ma.tot)),
          budget == null
            ? ''
            : Math.abs(d) < 100
              ? 'Pareil que ton budget'
              : `Ton budget est ${esc(f0(Math.abs(d)))} ${d < 0 ? 'en dessous' : 'au-dessus'}`,
        )
      : '')
  );
}
function howHTML(off, open) {
  const s = stats(off),
    fix = mtK() === 'moi' && S.budget != null,
    today = dkey(new Date());
  const cats = Object.entries(s.sp.m)
    .filter(x => x[1])
    .sort((a, b) => b[1] - a[1]);
  const F = mtFace(s);
  return (
    (s.live && mtK() !== 'moi' ? `<p class="mtp">${esc(mtFull(s))}</p>` : '') +
    (F ? mtWhy(F) : '') +
    (fix
      ? howSec(
          'bud',
          '',
          'Budget fixé',
          esc(fm(s.dispo)),
          howRow(
            'Montant que tu as fixé',
            esc(fm(S.budget)),
            `Tes revenus (${esc(fm(s.rev))}) ne changent rien`,
          ) + '<button class="soft" data-hauto="budget">Prendre le montant conseillé</button>',
          open,
        )
      : !MT_SAVE.includes(mtK())
        ? mtHow(s, open)
        : howSec('inc', '', 'Ce qui rentre', esc(fm(s.rev)), howIncome(s), open) +
          howSec('save', '−', 'Mis de côté', esc(fm(saveAmt(s.rev))), howSave(s), open) +
          howSum('Budget', esc(fm(s.dispo)))) +
    howSec(
      'spent',
      '−',
      'Déjà dépensé',
      esc(fm(s.sp.tot)),
      cats.map(([g, v]) => howRow(esc(GROUPS[g][0]), esc(fm(v)), '', `data-hgo="${g}"`)).join('') ||
        '<p class="mut">Rien</p>',
      open,
    ) +
    (s.live
      ? howSec(
          'up',
          '−',
          'Prélèvements à venir',
          esc(fm(s.up)),
          s.upL
            .map(o =>
              howRow(
                esc(o.s.name),
                esc(fm(o.s.amt)),
                esc(
                  (ymd(o.d) < today ? 'Prévu le ' : 'Vers le ') +
                    dShort(ymd(o.d)) +
                    (ymd(o.d) < today ? ', pas encore dans tes relevés' : ''),
                ),
              ),
            )
            .join('') || '<p class="mut">Aucun</p>',
          open,
        )
      : '') +
    howSum(
      s.rav < 0 ? 'Dépassement' : s.live ? 'Il te reste' : "Il t'est resté",
      esc(fm(Math.abs(s.rav))),
      s.rav < 0 ? 'big neg' : 'big',
    ) +
    (s.perDay != null && dayTight(s.rav, s.dl)
      ? `<p class="howd">÷ ${s.dl} jour${s.dl > 1 ? 's' : ''} = <b>${esc(f0(s.perDay))} par jour</b></p>`
      : '') +
    (s.live
      ? `<div class="pg">Pour comparer</div>${mtK() === 'moi' || MT_SAVE.includes(mtK()) || F ? '' : howSec('inc2', '', 'Ce qui rentre', esc(fm(s.rev)), howIncome(s), open)}${howSec('past', '', "Tes mois d'avant", '', howPast(monthlyAvg(), s.dispo), open)}`
      : '')
  );
}
function budHow(off = 0) {
  openSheet(`${HEAD('Comment c’est calculé')}<div id="how"></div>`, 'Comment c’est calculé');
  const box = $('how'),
    open = new Set();
  const again = () => {
    _ba = null;
    save();
    render();
    draw();
  };
  const draw = () => {
    box.innerHTML = howHTML(off, open);
    box
      .querySelectorAll('.how')
      .forEach(
        d => (d.ontoggle = () => (d.open ? open.add(d.dataset.h) : open.delete(d.dataset.h))),
      );
  };
  box.onchange = e => {
    const k = e.target.dataset.hsrc;
    if (!k) return;
    (S.revOff || (S.revOff = {}))[k] = !e.target.checked;
    again();
  };
  box.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.hauto) {
      if (b.dataset.hauto === 'rev') S.revSet = false;
      else if (b.dataset.hauto === 'meth') delete S.autoBud.o[mtK()];
      else mtSet('conseil', mtDraft('conseil'));
      again();
    } else if (b.dataset.hop) {
      detailFrom(b.dataset.hop, () => budHow(off));
    } else if (b.dataset.hgo) {
      const s = stats(off);
      closeSheet(true);
      showList({
        cat: 'g:' + b.dataset.hgo,
        period: off === 0 ? 'month' : 'custom',
        from: s.as,
        to: dkey(addD(s.b, -1)),
        type: 'out',
      });
    }
  };
  draw();
}
function envHow(g) {
  const auto = mtAuto(),
    b = auto ? budAuto() : null,
    s = stats(0),
    ma = monthlyAvg(),
    w = b?.why[g],
    env = envOf(g),
    x = s.sp.m[g] || 0,
    rows = [];
  ma.P.forEach(p => {
    if (p.use)
      rows.push(
        howRow(
          esc(howName(p.p)),
          esc(fm(Math.round((p.sp.m[g] || 0) * p.use))),
          p.use > 1 ? 'Ramené au mois entier' : '',
        ),
      );
  });
  ma.big
    .filter(t => grp(t.cat) === g)
    .forEach(t =>
      rows.push(howRow(esc(disp(t)), esc(fm(spendBy([t]).tot)), 'Hors du commun, pas compté')),
    );
  if (rows.length) rows.push(howRow('<b>Moyenne</b>', esc(fm(ma.m[g] || 0))));
  if (w?.subs) rows.push(howRow('Paiements qui reviennent', esc(fm(w.subs)), 'Par mois'));
  const pc = w?.k ? Math.round(w.k * 100) : 0,
    how =
      !auto || w?.how === 'lock'
        ? env
          ? 'Montant que tu as fixé'
          : ''
        : !w
          ? 'Pas d’enveloppe : petite part de tes dépenses, comptée dans « Tout le reste »'
          : w.how === 'fix'
            ? w.now >= Math.max(w.avg, w.subs)
              ? 'Déjà payé et à venir ce mois'
              : w.subs > w.avg
                ? 'Tes paiements qui reviennent'
                : 'Ta moyenne'
            : w.how === 'need' || w.how === 'want'
              ? `Sa part des ${w.how === 'need' ? 'besoins (50 %)' : 'envies (30 %)'} une fois les charges payées : ${pc} % de ta moyenne`
              : w.how === 'fun'
                ? pc > 100
                  ? `Ce que tu aimes : ta moyenne et ${pc - 100} % de plus`
                  : 'Ce que tu aimes : ta moyenne, sans baisse'
                : w.how === 'less'
                  ? pc < 100
                    ? `${pc} % de ta moyenne, pour garder tes plaisirs`
                    : 'Ta moyenne'
                  : pc < 100
                    ? `${pc} % de ta moyenne, pour tenir dans ton budget`
                    : 'Ta moyenne, arrondie au-dessus';
  const mine = auto ? S.budLock?.[g] != null : !!S.bud[g];
  openSheet(
    `${HEAD(esc(GROUPS[g][0]))}<div id="how">${rows.length ? `<div class="pg">Tes mois d'avant</div>${rows.join('')}` : ''}<div class="pg">Ce mois</div>${env || auto ? howRow('Enveloppe', env ? esc(fm(env)) : '', esc(how)) : ''}${howRow('Dépensé', esc(fm(x)))}${env ? howSum(x > env ? 'Dépassement' : 'Reste', esc(fm(Math.abs(env - x))), x > env ? 'neg' : '') : ''}<label class="f" for="envV">Fixer moi-même (€)</label><div class="row" style="flex-wrap:nowrap"><input id="envV" inputmode="decimal" value="${mine ? esc(String(env / 100).replace('.', ',')) : ''}" placeholder="${env ? esc(String(env / 100).replace('.', ',')) : ''}">${mine ? `<button id="envX">${auto ? 'Remettre en auto' : 'Enlever'}</button>` : ''}</div><button class="soft" id="envL" style="margin-top:12px">Voir les opérations</button></div>`,
    GROUPS[g][0],
  );
  const put = c => {
    const at = mtEnv();
    if (c == null) delete at[g];
    else at[g] = c;
    _ba = null;
    save();
    render();
    envHow(g);
  };
  $('envV').onchange = e => {
    const t = e.target.value.trim(),
      c = t ? cents(t) : null;
    if (wrong(['envV', t && c == null, NOAMT])) return;
    put(c == null ? null : Math.abs(c));
  };
  if ($('envX')) $('envX').onclick = () => put(null);
  $('envL').onclick = () => {
    closeSheet(true);
    showList({ cat: 'g:' + g, period: 'month', type: 'out' });
  };
}
