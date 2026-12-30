document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]');
  if (!a) return;
  const k = a.dataset.act;
  if (k === 'period') {
    periodSheet();
    return;
  }
  if (k === 'write') {
    writeSheet();
    return;
  }
  if (k === 'live') {
    liveSheet();
    return;
  }
  if (k === 'cash') {
    cashSheet();
    return;
  }
  if (k === 'quiz') {
    quizHome();
    return;
  }
  if (k === 'quizday') {
    quizOpen({ day: true });
    return;
  }
  if (k === 'quizbet') {
    betOpen();
    return;
  }
  if (k === 'month') {
    monthOpen(-1);
    return;
  }
  if (k === 'owed') {
    owedAll();
    return;
  }
  if (k === 'wrapy') {
    wrapOpen(+a.dataset.y);
    return;
  }
  if (k === 'wrap') {
    wrapOpen(new Date().getFullYear());
    return;
  }
  if (k === 'adv') {
    advOpen();
    return;
  }
  if (k === 'cards') {
    cardsSheet();
    return;
  }
  if (k === 'accts') {
    acctsSheet();
    return;
  }
  if (k === 'bal') {
    balSheet();
    return;
  }
  if (k === 'cap') {
    capSheet();
    return;
  }
  if (k === 'menu') {
    openSheet(
      `${HEAD('Ajouter')}<div class="menu"><button data-act="add"><span class="ic" style="--c:var(--acc)"><svg><use href="#i-plus"/></svg></span><span class="sp"><b>Une dépense ou une entrée</b></span></button><button data-act="import"><span class="ic" style="--c:var(--pos)"><svg><use href="#i-up"/></svg></span><span class="sp"><b>Importer un relevé</b></span></button><a href="#trier" class="lk" data-close><button tabindex="-1" style="width:100%"><span class="ic" style="--c:var(--warn)"><svg><use href="#i-sort"/></svg></span><span class="sp"><b>Trier mes opérations</b></span></button></a></div>`,
      'Ajouter',
    );
    return;
  }
  if (k === 'import') {
    closeSheet(true);
    startImport();
  }
  if (k === 'add') {
    closeSheet(true);
    addSheet();
  }
  if (k === 'backup') backup();
});
sh.addEventListener('click', e => {
  if (e.target.closest('[data-close]') && !IMP) closeSheet(true);
});

// Sélecteurs modernes : remplace chaque <select> natif par un déclencheur + liste, le <select>
// reste la source de vérité
const SELUI = () => ({ list: S.selList || 'pop', inline: S.selInline || 'auto' });
const selLbl = o => (o ? (o.textContent || '').trim() : '');
function selOpts(sel) {
  const out = [];
  [...sel.children].forEach(c => {
    if (c.tagName === 'OPTGROUP') {
      out.push({ h: c.label });
      [...c.children].forEach(o => out.push({ v: o.value, t: selLbl(o), d: o.disabled }));
    } else out.push({ v: c.value, t: selLbl(c), d: c.disabled });
  });
  return out;
}
function selSet(sel, v) {
  if (sel.value === v) return;
  sel.value = v;
  sel.dispatchEvent(new Event('input', { bubbles: true }));
  sel.dispatchEvent(new Event('change', { bubbles: true }));
}
function enhanceSel(root) {
  (root || document).querySelectorAll('select:not([data-ms])').forEach(sel => {
    sel.dataset.ms = '1';
    sel.classList.add('msh');
    sel.tabIndex = -1;
    sel.setAttribute('aria-hidden', 'true');
    const O = selOpts(sel),
      items = O.filter(o => !o.h),
      U = SELUI(),
      inWrap = !!sel.closest('#wrap'),
      lbl =
        sel.getAttribute('aria-label') ||
        (sel.id && document.querySelector(`label[for="${sel.id}"]`)?.textContent) ||
        '';
    const short =
        !O.some(o => o.h) &&
        ((items.length <= 3 && items.every(o => o.t.length <= 16)) ||
          (items.length === 4 && items.reduce((x, o) => x + o.t.length, 0) <= 30)),
      chipsOk = items.length <= 8 && !O.some(o => o.h) && items.every(o => o.t.length <= 22);
    const tot = items.reduce((x, o) => x + o.t.length, 0),
      chipsA =
        !O.some(o => o.h) && items.length <= 6 && items.every(o => o.t.length <= 16) && tot <= 64;
    const mode =
      U.inline === 'auto'
        ? short
          ? 'seg'
          : ''
        : U.inline === 'seg' && short
          ? 'seg'
          : U.inline === 'chips' && chipsOk
            ? 'chips'
            : '';
    if (!inWrap && mode) {
      const w = document.createElement('div');
      w.className = mode === 'seg' ? 'mseg' : 'mchips';
      w.setAttribute('role', 'radiogroup');
      if (lbl) w.setAttribute('aria-label', lbl.trim());
      const draw = () => {
        w.innerHTML = items
          .map(
            o =>
              `<button type="button" role="radio" aria-checked="${o.v === sel.value}" data-v="${esc(o.v)}" ${o.d ? 'disabled' : ''}>${esc(o.t)}</button>`,
          )
          .join('');
        w.style.setProperty('--n', items.length);
        w.style.setProperty(
          '--i',
          Math.max(
            0,
            items.findIndex(o => o.v === sel.value),
          ),
        );
        if (mode === 'seg') requestAnimationFrame(() => msegMove(w));
        if (mode === 'chips') {
          const on = w.querySelector('[aria-checked=true]');
          on &&
            requestAnimationFrame(() => {
              const r = on.offsetLeft - w.clientWidth / 2 + on.offsetWidth / 2;
              w.scrollLeft = Math.max(0, r);
            });
        }
      };
      draw();
      w.onclick = e => {
        const b = e.target.closest('[data-v]');
        if (!b) return;
        selSet(sel, b.dataset.v);
        draw();
      };
      sel.addEventListener('change', draw);
      sel.addEventListener('msync', draw);
      sel.after(w);
      requestAnimationFrame(() => {
        if (!w.isConnected || !w.offsetParent) return;
        const over =
          mode === 'seg'
            ? [...w.children].some(x => x.scrollWidth > x.clientWidth + 1)
            : w.scrollWidth > w.clientWidth * 1.35;
        if (!over) return;
        sel.removeEventListener('change', draw);
        if (false) {
          w.className = 'mchips';
          draw();
          requestAnimationFrame(() => {
            if (w.scrollWidth > w.clientWidth * 1.35) {
              w.remove();
              selTrig(sel, lbl, inWrap);
            } else sel.addEventListener('change', draw);
          });
          return;
        }
        w.remove();
        selTrig(sel, lbl, inWrap);
      });
      return;
    }
    selTrig(sel, lbl, inWrap);
  });
}
function selTrig(sel, lbl, inWrap) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'msel' + (inWrap ? ' mw' : '');
  b.setAttribute('aria-haspopup', 'listbox');
  if (sel.getAttribute('style')) b.setAttribute('style', sel.getAttribute('style'));
  if (lbl) b.setAttribute('aria-label', lbl.trim());
  b.disabled = sel.disabled;
  const sync = () => {
    const o = sel.options[sel.selectedIndex];
    b.innerHTML = `<span>${esc(selLbl(o) || 'Choisir')}</span><svg class="i"><use href="#i-down"/></svg>`;
  };
  sync();
  sel.addEventListener('change', sync);
  sel.addEventListener('msync', sync);
  b.onclick = () => selOpen(sel, b);
  sel.after(b);
}
let selObs = null,
  selRaf = 0;
(() => {
  const P = HTMLSelectElement.prototype;
  ['value', 'selectedIndex'].forEach(k => {
    const d = Object.getOwnPropertyDescriptor(P, k);
    Object.defineProperty(P, k, {
      configurable: true,
      enumerable: d.enumerable,
      get() {
        return d.get.call(this);
      },
      set(v) {
        d.set.call(this, v);
        if (this.dataset.ms) this.dispatchEvent(new Event('msync'));
      },
    });
  });
})();
function selWatch() {
  if (selObs) return;
  selObs = new MutationObserver(() => {
    if (selRaf) return;
    selRaf = requestAnimationFrame(() => {
      selRaf = 0;
      enhanceSel();
    });
  });
  selObs.observe(document.body, { childList: true, subtree: true });
  enhanceSel();
  document.addEventListener(
    'click',
    e => {
      const l = e.target.closest('label[for]');
      if (!l) return;
      const s = document.getElementById(l.htmlFor);
      if (s?.tagName === 'SELECT' && s.dataset.ms) {
        e.preventDefault();
        const t = s.nextElementSibling;
        t?.classList.contains('msel') ? t.click() : t?.querySelector('button')?.focus();
      }
    },
    true,
  );
}
function selClose() {
  const p = $('msp');
  if (!p) return;
  const back = p._back;
  back?.setAttribute('aria-expanded', 'false');
  p.classList.add('bye');
  setTimeout(() => p.remove(), 160);
  back?.focus({ preventScroll: true });
}
function selOpen(sel, trig) {
  selClose();
  $('msp')?.remove();
  const O = selOpts(sel),
    U = SELUI(),
    mob = matchMedia('(max-width:700px)').matches,
    sheet = U.list === 'sheet' && mob,
    srch = O.filter(o => !o.h).length > 8;
  const p = document.createElement('div');
  p.id = 'msp';
  p.className = sheet ? 'sheetm' : 'popm';
  p._back = trig;
  trig.setAttribute('aria-expanded', 'true');
  p.innerHTML = `<div class="msb"></div><div class="msc" role="dialog" aria-label="${esc(trig.getAttribute('aria-label') || 'Choisir')}">${sheet ? '<div class="mgrab"></div>' : ''}${srch ? `<div class="msq"><svg class="i"><use href="#i-search"/></svg><input type="search" placeholder="Rechercher" aria-label="Rechercher" autocomplete="off"></div>` : ''}<div class="msl" role="listbox"></div></div>`;
  document.body.appendChild(p);
  const L = p.querySelector('.msl'),
    q = p.querySelector('input'),
    c = p.querySelector('.msc');
  let act = -1;
  const draw = () => {
    const f = q ? E.normSearch(q.value.trim()) : '';
    let H = null,
      html = '';
    const rows = O.filter(o => o.h || !f || E.normSearch(o.t).includes(f));
    rows.forEach((o, i) => {
      if (o.h) {
        const nx = rows[i + 1];
        if (nx && !nx.h) html += `<div class="msh2">${esc(o.h)}</div>`;
        return;
      }
      html += `<button type="button" role="option" class="mso" aria-selected="${o.v === sel.value}" data-v="${esc(o.v)}" ${o.d ? 'disabled' : ''}><span>${esc(o.t)}</span><svg class="i"><use href="#i-check"/></svg></button>`;
    });
    L.innerHTML = html || '<div class="mse">Aucun résultat</div>';
    act = -1;
  };
  draw();
  if (!sheet) {
    const r = trig.getBoundingClientRect(),
      vh = innerHeight,
      vw = innerWidth,
      w = Math.max(r.width, 220),
      below = vh - r.bottom - 12,
      above = r.top - 12,
      up = below < 260 && above > below,
      mh = Math.min(420, Math.max(160, up ? above : below));
    c.style.width = Math.min(w, vw - 16) + 'px';
    c.style.left = Math.min(Math.max(8, r.left), vw - Math.min(w, vw - 16) - 8) + 'px';
    c.style.maxHeight = mh + 'px';
    if (up) {
      c.style.bottom = vh - r.top + 6 + 'px';
      c.classList.add('up');
    } else c.style.top = r.bottom + 6 + 'px';
  }
  requestAnimationFrame(() => {
    p.classList.add('on');
    const on = L.querySelector('[aria-selected=true]');
    on?.scrollIntoView({ block: 'center' });
    if (q && !mob) q.focus();
    else (on || L.querySelector('.mso'))?.focus({ preventScroll: true });
  });
  p.querySelector('.msb').onclick = selClose;
  L.onclick = e => {
    const o = e.target.closest('.mso');
    if (!o || o.disabled) return;
    o.classList.add('tap');
    selSet(sel, o.dataset.v);
    setTimeout(selClose, 90);
  };
  q && (q.oninput = draw);
  p.onkeydown = e => {
    const it = [...L.querySelectorAll('.mso:not([disabled])')];
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      selClose();
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const cur = it.indexOf(document.activeElement);
      act =
        cur < 0
          ? e.key === 'ArrowDown'
            ? 0
            : it.length - 1
          : Math.max(0, Math.min(it.length - 1, cur + (e.key === 'ArrowDown' ? 1 : -1)));
      it[act]?.focus();
      return;
    }
    if (e.key === 'Enter' && document.activeElement === q) {
      e.preventDefault();
      it[0]?.click();
    }
  };
  if (sheet) {
    let y0 = null;
    c.addEventListener('pointerdown', e => {
      if (e.target.closest('.mgrab') || L.scrollTop <= 0) y0 = e.clientY;
    });
    c.addEventListener('pointermove', e => {
      if (y0 == null) return;
      const d = e.clientY - y0;
      if (d > 0) c.style.transform = `translateY(${d}px)`;
    });
    c.addEventListener('pointerup', e => {
      if (y0 == null) return;
      const d = e.clientY - y0;
      y0 = null;
      if (d > 90) selClose();
      else c.style.transform = '';
    });
  }
}

const openBox = async o => {
  if (o.bad) throw new Error('illisible');
  if (o.S) return o;
  const t = o.z || (await decS(o.zx || o.x));
  const r = JSON.parse(o.x ? t : await unpackZ(t));
  if (!r?.S) throw new Error('illisible');
  return r;
};
async function bootLocal(L) {
  if (!L.length) return null;
  const shut = L.find(o => o.x || o.zx);
  if (shut) {
    let meta = null;
    try {
      meta = JSON.parse(localStorage.getItem(CKEY_LS) || 'null');
    } catch (e) {}
    if (shut.m?.salt && shut.m.salt !== meta?.salt) {
      meta = shut.m;
      localStorage.setItem(CKEY_LS, JSON.stringify(meta));
    }
    if (!meta) return { bad: true };
    if (alDue()) await ckIDB('del');
    let k = await ckRemembered(meta);
    if (!k)
      k = await new Promise(res => {
        lockPending = 'local';
        lockShow(meta, () => res(CKEY));
      });
    CKEY = k;
    CMETA = meta;
    lockPending = null;
    alSeen(true);
  }
  const got = [],
    lost = [];
  for (const o of L)
    try {
      got.push(await openBox(o));
    } catch (e) {
      console.warn('stockage', e);
      lost.push(o.box);
    }
  if (!got.length) return { bad: true };
  setAside(lost);
  // Les deux cases ne coexistent que si une page plus ancienne a écrit entre-temps : on garde tout
  return got.length < 2 ? got[0] : E.mergeState(null, got[0], got[1]);
}
// Des données sont là mais ne se lisent pas : rien n'est écrit tant que la personne n'a pas choisi.
function brokenShow() {
  lockPending = 'illisible';
  const el = lockHost(),
    raw = () =>
      JSON.stringify(
        Object.fromEntries(
          [LKEYZ, LKEY, CKEY_LS].map(k => [k, localStorage.getItem(k)]).filter(x => x[1]),
        ),
      );
  el.innerHTML = `<div class="cp cp-forgot"><div class="cp-head"><div class="cp-top"><h1 class="cp-t">Tes données ne se lisent pas</h1><p class="cp-s">Rien n'est effacé.</p></div></div><div class="brk"><button class="pri" id="bkR">Réessayer</button><button id="bkS">Garder une copie du fichier</button><button class="holdd" id="bkN"><span>Maintenir pour repartir de zéro</span></button></div></div>`;
  $('bkR').onclick = () => (window.nativeApp ? nativeApp.restart() : location.reload());
  $('bkS').onclick = async () => {
    downloads = downloads || (await window.claude?.use?.('downloads').catch(() => null));
    dl('budget-perso-illisible-' + dkey(new Date()) + '.json', raw());
  };
  holdBtn($('bkN'), 1200, () => {
    setAside([LKEYZ, LKEY, CKEY_LS]);
    window.nativeApp ? nativeApp.restart() : location.reload();
  });
}
let booting = true;
// Fin du chargement : on retire le squelette et on joue l'entrée une seule fois, avec les
// vraies données
function bootDone() {
  if (!booting || lockPending) return;
  booting = false;
  dashIn = true;
  render();
  const b = $('boot');
  if (b) {
    b.classList.add('out');
    setTimeout(() => b.remove(), 360);
  }
  requestAnimationFrame(() => dockMove(true));
  hereShow();
}
async function boot() {
  try {
    const th = localStorage.getItem('budget-perso-theme');
    if (th && th !== 'system') document.documentElement.dataset.appTheme = th;
    if ((localStorage.getItem(UIK) || UI0) === 'neuf')
      document.documentElement.classList.add('bill');
  } catch (e) {}
  let loc = await bootLocal(loadLocal());
  if (loc?.bad) {
    // Une copie existe ailleurs : elle revient d'elle-même à la connexion
    if (window.nativeApp ? window.nativeVault?.linked : window.claude?.use) {
      setAside([LKEYZ, LKEY]);
      loc = null;
    } else {
      markReady();
      return brokenShow();
    }
  }
  if (loc) {
    if (syncSeen() && (loc.S?.updatedAt || 0) === syncSeen())
      bootBase = JSON.parse(JSON.stringify({ S: loc.S, TX: loc.TX || [] }));
    adopt(loc);
    if (loc.migrated) save(true);
  }
  // Un habillage choisi pendant l'exemple n'est écrit que là : rien d'autre n'est enregistré.
  if (!S.ui && document.documentElement.classList.contains('bill') !== bill())
    S.ui = bill() ? 'classique' : 'neuf';
  demo = !TX.length && !S.wiped && !S.imports.length;
  if (demo) loadDemo();
  else if (autoLink() | migDirty) {
    migDirty = false;
    autoSv = true;
    save();
    autoSv = false;
  }
  setSave(demo ? 'demo' : 'ok');
  hereLoad();
  route();
  render();
  markReady();
  if (!window.claude?.use) bootDone();
  if (window.claude?.use) {
    const asked = claude.use('sample').then(async x => {
      sample = x;
      if (x) {
        try {
          const l = await x.limits?.();
          canImg = !!l?.images;
          tierList = l?.modelTiers || null;
        } catch (e) {}
      }
      render();
      if (x && S.ia && S.aiUsed && !demo && Date.now() - (S.modelsAt || 0) > 30 * DAY)
        setTimeout(() => checkModels(false), 4000);
    });
    claude.use('downloads').then(x => (downloads = x));
    const web = webInit();
    setTimeout(bootDone, 4500);
    // Après la synchro : un autre appareil a pu finir le même travail.
    Promise.allSettled([connectRemote().finally(bootDone), asked, web]).then(jobsResume);
  }
  let day0 = dkey(new Date());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (saveT) flushSave();
      if (!alDue()) alSeen(true);
      return;
    }
    if (alDue() && CKEY) {
      alCheck();
      return;
    }
    const d = dkey(new Date());
    if (d !== day0) {
      day0 = d;
      if (!editing && !booting) route();
    }
    comeBack();
  });
  addEventListener('pagehide', () => {
    if (saveT) flushSave();
  });
  addEventListener('online', () => {
    if (saveState === 'err' && !demo) save(true);
    else comeBack();
  });
  addEventListener('focus', () => comeBack());
  addEventListener('beforeunload', e => {
    if (saveState === 'saving' || saveState === 'err' || (editing && dirty)) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
}
selWatch();
boot();
phoneStart();
