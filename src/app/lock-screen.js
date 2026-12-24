const PADLOCK =
  '<svg class="pl" viewBox="0 0 24 24" aria-hidden="true"><path class="pl-s" d="M8.2 11V7.6a3.8 3.8 0 0 1 7.6 0V11"/><rect class="pl-b" x="5" y="10.6" width="14" height="10.4" rx="2.8"/><path class="pl-k" d="M12 14.6v2.6"/></svg>';
const rmSw = id =>
  `<label class="cp-rm"><span>Se souvenir de cet appareil</span><span class="sw"><input type="checkbox" id="${id}" checked><i></i></span></label>`;
let CPAD = null;
// Une étape de saisie de code : pavé (chiffres) ou champ (mot de passe) ;
// o.submit(valeur,type,api) renvoie un message d'erreur ou prend la suite.
// Passage d'une étape à l'autre : le titre et les points glissent, le cadenas et le pavé
// restent en place.
function codePad(host, o) {
  const prev = host.querySelector(':scope>.cp');
  if (prev && o.dir && !RM() && !prev.classList.contains('cp-leaving')) {
    prev.classList.add('cp-leaving', 'cp-out-' + o.dir);
    CPAD = null;
    setTimeout(() => {
      if (prev.isConnected) codePad0(host, o, prev);
    }, 150);
    return;
  }
  return codePad0(host, o, prev);
}
function codePad0(host, o, prev) {
  let kind = o.kind || 'pass',
    val = '',
    busy = false;
  const id = o.id,
    t0 = o.title,
    tp = o.titlePass || o.title;
  const keep = prev && o.dir && prev.dataset.kind === 'pin' && kind === 'pin',
    open = prev ? prev.querySelector('.cp-mark')?.classList.contains('open') : o.open;
  const enter = prev ? (o.dir ? ' cp-step-' + o.dir : '') : o.sheet ? ' cp-sh-in' : ' cp-in';
  host.innerHTML = `<div class="cp${o.sheet ? ' cp-sh' : ''}${enter}${keep ? ' cp-keep' : ''}" data-kind="${kind}">${o.back ? `<button type="button" class="ghost cp-back" data-cpback><svg class="i"><use href="#i-l"/></svg>Retour</button>` : ''}
    <div class="cp-head"><div class="cp-top">${o.mark ? `<div class="cp-mark${open ? ' open' : ''}">${PADLOCK}</div>` : ''}<div class="cp-mv"><h1 class="cp-t" id="${id}T" tabindex="-1">${esc(kind === 'pin' ? t0 : tp)}</h1>${o.sub ? `<p class="cp-s">${esc(o.sub)}</p>` : ''}</div>${o.seg ? kindSeg(id + 'K', kind) : ''}</div><div class="cp-body"></div></div>
    <div class="cp-padw"></div>${o.foot != null ? `<div class="cp-foot">${o.foot}</div>` : ''}</div>`;
  const root = host.querySelector('.cp'),
    body = root.querySelector('.cp-body'),
    padw = root.querySelector('.cp-padw'),
    title = root.querySelector('.cp-t'),
    mark = root.querySelector('.cp-mark');
  let api = {};
  const draw = swap => {
    const pin = kind === 'pin';
    title.textContent = pin ? t0 : tp;
    root.dataset.kind = kind;
    if (swap) {
      root.classList.remove('cp-in', 'cp-step-r', 'cp-step-l', 'cp-keep');
      body.classList.remove('cp-swap');
      padw.classList.remove('cp-swap');
      void body.offsetWidth;
      body.classList.add('cp-swap');
      padw.classList.add('cp-swap');
    }
    body.innerHTML = pin
      ? `<div class="cp-mid"><div class="cp-dots" role="status" aria-live="polite"></div><p class="cp-e" role="alert"></p></div>`
      : `<form class="cp-f" novalidate autocomplete="on"><input type="text" name="username" value="budget-perso" autocomplete="username" hidden><div class="cp-fld"><input id="${id}" type="password" autocomplete="${o.ac || 'current-password'}" enterkeyhint="${o.enter || 'go'}" aria-labelledby="${id}T"${o.ph ? ` placeholder="${esc(o.ph)}"` : ''} autocapitalize="off" autocorrect="off" spellcheck="false"><button type="button" class="cp-eye" aria-label="Afficher" aria-pressed="false"><svg class="i"><use href="#i-eye"/></svg></button></div>${o.meter ? '<div class="ckm"><i></i></div>' : ''}<p class="cp-e" role="alert"></p><button class="pri cp-go" type="submit">${esc(o.action)}</button></form>`;
    padw.innerHTML = pin
      ? `<div class="cp-pad" role="group" aria-label="Pavé numérique">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d, i) => `<button type="button" class="cp-k" data-d="${d}" style="--r:${(i / 3) | 0};--c:${i % 3}">${d}</button>`).join('')}<button type="button" class="cp-k go" data-go aria-label="${esc(o.action)}" style="--r:3;--c:0"><svg class="i"><use href="#i-check"/></svg></button><button type="button" class="cp-k" data-d="0" style="--r:3;--c:1">0</button><button type="button" class="cp-k fn" data-del aria-label="Effacer le dernier chiffre" style="--r:3;--c:2"><svg class="i"><use href="#i-del"/></svg></button></div>`
      : '';
    const err = body.querySelector('.cp-e');
    const rattle = () => {
      if (!mark) return;
      mark.classList.remove('rattle');
      void mark.offsetWidth;
      mark.classList.add('rattle');
    };
    if (pin) {
      const dots = body.querySelector('.cp-dots'),
        pad = padw.querySelector('.cp-pad'),
        go = pad.querySelector('[data-go]'),
        del = pad.querySelector('[data-del]'),
        min = o.min || 6,
        max = o.len || o.max || 16,
        free = !o.len;
      // Longueur connue : un rond par chiffre, validation au dernier. Longueur libre (création,
      // nouvel appareil) : les points arrivent dans une piste, sans nombre imposé.
      // Les codes longs restent sur une ligne : les points rapetissent.
      dots.classList.toggle('free', free);
      const live = () => [...dots.children].filter(d => !d.dataset.gone);
      const size = c => {
        const room = free ? 250 : 292,
          base = c * 14 + Math.max(0, c - 1) * 15,
          k = base > room ? room / base : 1;
        dots.style.setProperty('--ds', (14 * k).toFixed(2) + 'px');
        dots.style.setProperty('--dg', (15 * k).toFixed(2) + 'px');
        dots.style.setProperty('--n', c);
      };
      const drop = (d, dl = 0) => {
        d.dataset.gone = 1;
        d.style.transitionDelay = dl + 'ms';
        d.classList.add('out');
        setTimeout(() => d.remove(), RM() ? 0 : 190 + dl);
      };
      const paint = add => {
        const n = val.length,
          slots = free ? n : o.len;
        size(Math.max(slots, 1));
        const L = live();
        while (L.length < slots) {
          const d = document.createElement('i');
          dots.appendChild(d);
          L.push(d);
        }
        while (L.length > slots) drop(L.pop());
        L.forEach((d, i) => {
          d.style.setProperty('--i', i);
          d.classList.toggle('on', i < n);
        });
        dots.classList.toggle('empty', !n);
        if (add) {
          const d = L[n - 1];
          d.classList.remove('nw');
          void d.offsetWidth;
          d.classList.add('nw');
        }
        dots.setAttribute(
          'aria-label',
          n
            ? n + ' chiffre' + (n > 1 ? 's' : '') + (o.len ? ' sur ' + o.len : '')
            : 'Aucun chiffre',
        );
        go.classList.toggle('hid', !free || !n);
        go.classList.toggle('dim', n < min);
        go.disabled = busy;
        del.classList.toggle('hid', !n);
      };
      const bump = () => {
        dots.classList.remove('bump');
        void dots.offsetWidth;
        dots.classList.add('bump');
      };
      const key = d => {
        if (busy) return;
        if (err.textContent) {
          err.classList.add('gone');
          setTimeout(() => {
            err.textContent = '';
            err.classList.remove('gone');
          }, 160);
          dots.classList.remove('err');
        }
        if (d === 'del') {
          if (val) {
            val = val.slice(0, -1);
            paint();
          }
          return;
        }
        if (val.length >= max) {
          bump();
          return;
        }
        val += d;
        navigator.vibrate?.(6);
        paint(true);
        if (o.len && val.length === o.len) setTimeout(submit, 150);
      };
      const tryGo = () => {
        if (busy) return;
        if (free && val.length < min) {
          api.fail(o.short || min + ' chiffres minimum', true);
          return;
        }
        submit();
      };
      const act = b =>
        b.dataset.d != null ? key(b.dataset.d) : b.hasAttribute('data-del') ? key('del') : tryGo();
      const up = () =>
        pad.querySelectorAll('.prs').forEach(b => setTimeout(() => b.classList.remove('prs'), 60));
      pad.addEventListener('pointerdown', e => {
        const b = e.target.closest('.cp-k');
        if (!b || b.disabled || b.classList.contains('hid')) return;
        e.preventDefault();
        b.classList.add('prs');
        act(b);
      });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(k => pad.addEventListener(k, up));
      pad.addEventListener('click', e => {
        if (e.detail !== 0) return;
        const b = e.target.closest('.cp-k');
        if (b && !b.disabled) {
          b.classList.add('prs');
          act(b);
          up();
        }
      });
      api = {
        key,
        go: () => {
          if (val) tryGo();
        },
        busy: on => {
          busy = on;
          dots.classList.toggle('busy', on);
          root.setAttribute('aria-busy', on);
          paint();
        },
        // Erreur : la saisie repart de zéro tout de suite (on peut retaper pendant la secousse), les
        // points rouges se vident ensuite
        fail: (m, keep) => {
          err.textContent = m;
          dots.classList.remove('err', 'clr', 'bump');
          void dots.offsetWidth;
          dots.classList.add('err');
          rattle();
          navigator.vibrate?.([30, 40, 30]);
          if (keep) return;
          val = '';
          go.disabled = true;
          setTimeout(
            () => {
              if (!body.isConnected || val) return;
              dots.classList.add('clr');
              if (free)
                live()
                  .reverse()
                  .forEach((d, j) => drop(d, j * 28));
              paint();
              setTimeout(() => dots.classList.remove('clr', 'err'), 480);
            },
            RM() ? 0 : 460,
          );
        },
        ok: (wait = 300) => {
          dots.classList.remove('busy');
          dots.classList.add('ok');
          return new Promise(r => setTimeout(r, RM() ? 0 : wait));
        },
      };
      paint();
      if (
        document.activeElement &&
        document.activeElement !== document.body &&
        !root.contains(document.activeElement)
      )
        document.activeElement.blur?.();
      CPAD = {
        ...api,
        alive: () => body.isConnected && kind === 'pin' && !root.classList.contains('cp-leaving'),
      };
    } else {
      const f = body.querySelector('.cp-f'),
        inp = f.querySelector('input[type=password]'),
        eye = f.querySelector('.cp-eye'),
        gob = f.querySelector('.cp-go'),
        mt = f.querySelector('.ckm'),
        min = o.minPass || 1;
      const upd = () => {
        gob.disabled = busy || inp.value.length < min;
        if (mt) {
          const v = inp.value,
            sc = Math.min(
              4,
              (v.length >= 8) +
                (v.length >= 12) +
                (/[A-Z]/.test(v) && /[a-z]/.test(v)) +
                (/\d/.test(v) && /[^\w]/.test(v)),
            );
          mt.querySelector('i').style.width = sc * 25 + '%';
          mt.dataset.s = sc;
        }
      };
      inp.addEventListener('input', () => {
        if (err.textContent) err.textContent = '';
        inp.classList.remove('err');
        upd();
      });
      eye.onclick = () => {
        const show = inp.type === 'password';
        inp.type = show ? 'text' : 'password';
        eye.setAttribute('aria-pressed', show);
        eye.setAttribute('aria-label', show ? 'Masquer' : 'Afficher');
        eye.querySelector('use').setAttribute('href', show ? '#i-eyeoff' : '#i-eye');
        eye.classList.remove('flip');
        void eye.offsetWidth;
        eye.classList.add('flip');
        inp.focus({ preventScroll: true });
      };
      f.onsubmit = e => {
        e.preventDefault();
        val = inp.value;
        submit();
      };
      api = {
        busy: on => {
          busy = on;
          gob.classList.toggle('busy', on);
          gob.textContent = on ? o.busyLabel || 'Vérification…' : o.action;
          root.setAttribute('aria-busy', on);
          upd();
        },
        fail: (m, keep) => {
          err.textContent = m;
          if (!keep) {
            inp.value = '';
            upd();
          }
          inp.classList.remove('err');
          void inp.offsetWidth;
          inp.classList.add('err');
          rattle();
          inp.focus({ preventScroll: true });
        },
        ok: (wait = 260) => {
          gob.classList.remove('busy');
          gob.classList.add('okb');
          gob.innerHTML = '<svg class="i" aria-hidden="true"><use href="#i-check"/></svg>';
          return new Promise(r => setTimeout(r, RM() ? 0 : wait));
        },
      };
      upd();
      CPAD = null;
      setTimeout(
        () => {
          if (inp.isConnected) inp.focus({ preventScroll: true });
        },
        o.sheet ? 320 : swap ? 80 : 380,
      );
    }
    if (o.err)
      setTimeout(
        () => {
          if (body.isConnected) {
            api.fail(o.err, true);
            o.err = '';
          }
        },
        o.sheet ? 60 : 260,
      );
  };
  const submit = async () => {
    if (busy) return;
    api.busy(true);
    let r;
    try {
      r = await o.submit(val, kind, api);
    } catch (e) {
      r = 'Erreur, réessaie';
    }
    if (!body.isConnected || root.classList.contains('cp-leaving')) return;
    api.busy(false);
    if (typeof r === 'string') api.fail(r);
  };
  if (o.seg) {
    const seg = root.querySelector('.kseg');
    requestAnimationFrame(() => msegMove(seg, true));
    seg.onclick = e => {
      const b = e.target.closest('[data-k]');
      if (!b || b.dataset.k === kind || busy) return;
      seg.querySelectorAll('[data-k]').forEach(x => x.setAttribute('aria-checked', x === b));
      seg.style.setProperty('--i', b.dataset.k === 'pin' ? 0 : 1);
      msegMove(seg);
      kind = b.dataset.k;
      val = '';
      o.err = '';
      draw(true);
    };
  }
  root.querySelector('[data-cpback]')?.addEventListener('click', () => {
    if (!busy) o.back();
  });
  if (mark)
    root.mark = on => {
      mark.classList.toggle('open', on);
      if (!on) {
        mark.classList.remove('thunk');
        void mark.offsetWidth;
        mark.classList.add('thunk');
      }
    };
  draw();
  return api;
}
// Touches physiques sur le pavé (ordinateur) : chiffres, effacer, entrée, coller
document.addEventListener('keydown', e => {
  const p = CPAD;
  if (
    !p ||
    !p.alive() ||
    e.metaKey ||
    e.ctrlKey ||
    e.altKey ||
    e.target.closest?.('input,textarea,select')
  )
    return;
  if (/^[0-9]$/.test(e.key)) {
    e.preventDefault();
    const b = document.querySelector(`.cp-k[data-d="${e.key}"]`);
    if (b) {
      b.classList.add('prs');
      setTimeout(() => b.classList.remove('prs'), 90);
    }
    p.key(e.key);
  } else if (e.key === 'Backspace') {
    e.preventDefault();
    p.key('del');
  } else if (e.key === 'Enter' && !e.target.closest?.('button')) {
    e.preventDefault();
    p.go();
  }
});
document.addEventListener('paste', e => {
  const p = CPAD;
  if (!p || !p.alive() || e.target.closest?.('input,textarea')) return;
  const d = (e.clipboardData?.getData('text') || '').replace(/\D/g, '');
  if (!d) return;
  e.preventDefault();
  [...d].forEach(c => p.key(c));
});
function lockHost() {
  let el = $('lock');
  if (!el) {
    el = document.createElement('div');
    el.id = 'lock';
    document.body.appendChild(el);
  }
  el.classList.remove('out');
  el.hidden = false;
  el.onclick = null;
  document.body.style.overflow = 'hidden';
  return el;
}

function lockClose(el, then) {
  CPAD = null;
  const end = () => {
    el.remove();
    document.body.style.overflow = '';
    then && then();
  };
  if (RM()) return end();
  el.classList.add('out');
  setTimeout(end, 460);
}
// Les vraies données sont prêtes (déchiffrées, rangées, affichées) : on ne montre l'app qu'à
// ce moment-là
let readyQ = [];
const markReady = () => readyQ.splice(0).forEach(f => f());
const nextReady = ms =>
  new Promise(r => {
    readyQ.push(r);
    setTimeout(r, ms);
  });
// Écran de verrouillage : s'affiche tant que la clé n'est pas là
function lockShow(meta, onKey) {
  const el = lockHost();
  const known =
      meta.kind ||
      (() => {
        try {
          return localStorage.getItem(CKEY_LS + '-k');
        } catch (e) {
          return null;
        }
      })(),
    lk = known || 'pass';
  codePad(el, {
    id: 'lkP',
    mark: true,
    kind: lk,
    len: lk === 'pin' ? pinLenGet(meta.salt) : null,
    min: 4,
    max: 24,
    short: 'Code trop court',
    title: 'Entre ton code',
    titlePass: known === 'pass' ? 'Entre ton mot de passe' : 'Entre ton code',
    action: 'Déverrouiller',
    foot: rmSw('lkR') + '<button type="button" class="ghost" id="lkF">Code oublié</button>',
    submit: async (code, k, api) => {
      const key = await ckTry(code, meta);
      if (!key) return known === 'pass' ? 'Mot de passe incorrect' : 'Code incorrect';
      const learned = !meta.kind;
      if (learned) meta = { ...meta, kind: /^\d+$/.test(code) ? 'pin' : 'pass' };
      try {
        localStorage.setItem(CKEY_LS + '-k', meta.kind);
      } catch (e) {}
      pinLenSet(meta.salt, code, meta.kind);
      CKEY = key;
      CMETA = meta;
      localStorage.setItem(CKEY_LS, JSON.stringify(meta));
      if ($('lkR')?.checked) await ckIDB('put', { key, salt: meta.salt });
      el.querySelector('.cp').mark?.(true);
      const ready = nextReady(8000);
      onKey();
      await Promise.all([api.ok(420), ready]);
      if (lockPending) return;
      bootDone();
      lockClose(el, () => {
        if (learned) {
          let n = 0;
          const w = () => {
            if (remoteLoaded && !lockPending) save(true);
            else if (n++ < 40) setTimeout(w, 500);
          };
          setTimeout(w, 800);
        }
      });
    },
  });
  el.onclick = e => {
    if (!e.target.closest('#lkF')) return;
    CPAD = null;
    el.innerHTML = `<div class="cp cp-step-r cp-forgot"><button type="button" class="ghost cp-back" id="lkBk"><svg class="i"><use href="#i-l"/></svg>Retour</button><div class="cp-head"><div class="cp-top">${meta.rec ? `<div class="cp-mark">${PADLOCK}</div><div class="cp-mv"><h1 class="cp-t">Entre ta clé de secours</h1>` : `<div class="cp-mark dan"><svg class="i"><use href="#i-trash"/></svg></div><div class="cp-mv"><h1 class="cp-t">Repartir de zéro</h1><p class="cp-s">Sans le code, tes données chiffrées sont illisibles, ici et sur ton compte. Elles seront effacées.</p>`}</div></div>${meta.rec ? `<form class="cp-f" id="rcF" novalidate><div class="cp-fld"><input id="rcI" aria-label="Clé de secours" placeholder="XXXX-XXXX-XXXX-…" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="go"></div><p class="cp-e" role="alert"></p><button class="pri cp-go" type="submit">Ouvrir</button></form>` : ''}</div><div class="cp-acts"><button type="button" id="lkWo" class="holdd"><span>Maintenir pour tout effacer</span></button></div></div>`;
    $('rcF')?.addEventListener('submit', async ev => {
      ev.preventDefault();
      const i = $('rcI'),
        b = el.querySelector('.cp-go'),
        er = el.querySelector('.cp-e');
      if (b.disabled) return;
      b.disabled = true;
      b.classList.add('busy');
      er.textContent = '';
      const key = await recOpen(i.value, meta);
      b.disabled = false;
      b.classList.remove('busy');
      if (!key) {
        er.textContent =
          recNorm(i.value).length === 24 ? 'Clé incorrecte' : 'Il faut les 24 caractères';
        i.classList.remove('err');
        void i.offsetWidth;
        i.classList.add('err');
        return;
      }
      CKEY = key;
      CMETA = meta;
      localStorage.setItem(CKEY_LS, JSON.stringify(meta));
      el.querySelector('.cp-mark').classList.add('open');
      const ready = nextReady(8000);
      onKey();
      await ready;
      if (lockPending) return;
      bootDone();
      el.innerHTML = '';
      lockSetup(null, true);
    });
    $('lkBk').onclick = () => {
      el.innerHTML = '';
      lockShow(meta, onKey);
    };
    holdBtn($('lkWo'), 1200, async () => {
      CKEY = null;
      CMETA = null;
      localStorage.removeItem(CKEY_LS);
      localStorage.removeItem(LKEY);
      pinLenSet('', '', 'pass');
      await ckIDB('del');
      el.remove();
      document.body.style.overflow = '';
      if (remC) {
        for (const id of [...remIds.keys(), 'crypto'])
          try {
            await remC.doc(id).delete();
          } catch (e) {}
        remIds = new Map();
      }
      S = { ...JSON.parse(JSON.stringify(DEF)), wiped: true };
      TX = [];
      reindex();
      demo = false;
      lockPending = null;
      saved = {};
      await save(true);
      bootDone();
      render();
      toast('Tout a été effacé');
      if (remC)
        lockSetup(() => {
          col = remC;
          storeMode = 'compte';
          save(true);
          render();
        });
    });
  };
}
// Création du code (obligatoire pour synchroniser avec le compte) : choisir, puis confirmer ;
// le cadenas ouvert se referme quand c'est chiffré
function lockSetup(done, again) {
  if (demo && !TX.length) return;
  const el = lockHost();
  const step1 = (k, err, dir) =>
    codePad(el, {
      id: 'lsP',
      mark: true,
      open: true,
      kind: k,
      seg: true,
      min: 6,
      title: again ? 'Choisis un nouveau code' : 'Choisis un code',
      titlePass: again ? 'Choisis un nouveau mot de passe' : 'Choisis un mot de passe',
      sub: again ? '' : 'Il chiffre tes données avant la synchro avec ton compte.',
      ac: 'new-password',
      enter: 'next',
      ph: '8 caractères minimum',
      minPass: 8,
      meter: true,
      action: 'Suivant',
      err,
      dir,
      foot: again
        ? ''
        : '<button type="button" class="ghost" id="lsL">Garder sur cet appareil</button>',
      submit: (v, k) => {
        const er = codeErr(v, k);
        if (er) return er;
        step2(v, k);
      },
    });
  const step2 = (v, k) =>
    codePad(el, {
      id: 'lsP2',
      mark: true,
      open: true,
      kind: k,
      len: k === 'pin' ? v.length : null,
      title: 'Confirme ton code',
      titlePass: 'Confirme ton mot de passe',
      sub: 'Note-le : sans lui, tes données sont perdues.',
      ac: 'new-password',
      action: 'Chiffrer et synchroniser',
      busyLabel: 'Chiffrement…',
      dir: 'r',
      back: () => step1(k, '', 'l'),
      foot: rmSw('lsR'),
      submit: async (w, _, api) => {
        if (w !== v) {
          step1(k, 'Les codes ne correspondent pas', 'l');
          return;
        }
        const rm = $('lsR').checked;
        if (!(await ckEnable(v, rm, k)) && again) return 'Enregistrement impossible, réessaie';
        pinLenSet(CMETA.salt, v, k);
        el.querySelector('.cp').mark?.(false);
        await api.ok(520);
        lockClose(el, () => {
          done && done();
          toast(again ? 'Nouveau code enregistré' : 'Chiffré', {
            label: 'Clé de secours',
            fn: () => recShow(v),
          });
        });
      },
    });
  step1('pin');
  el.onclick = e => {
    if (e.target.closest('#lsL')) lockClose(el, () => setSave('ok'));
  };
}
async function ckLockNow() {
  if (saveT) await flushSave();
  for (let i = 0; saving && i < 25; i++) await new Promise(r => setTimeout(r, 120));
  await ckIDB('del');
  CKEY = null;
  saveState = 'ok';
  editing = false;
  dirty = false;
  location.reload();
}
// Verrouillage auto : réglage propre à l'appareil ; compte aussi le temps passé app fermée
const ALK = 'budget-perso-verrou',
  ALS = 'budget-perso-vu';
const alMin = () => {
    try {
      return +(localStorage.getItem(ALK) || 0);
    } catch (e) {
      return 0;
    }
  },
  alSet = m => {
    try {
      m ? localStorage.setItem(ALK, m) : localStorage.removeItem(ALK);
    } catch (e) {}
    alSeen(true);
  };
let alLast = 0;
const alSeen = f => {
  const n = Date.now();
  if (!f && n - alLast < 5000) return;
  alLast = n;
  try {
    localStorage.setItem(ALS, n);
  } catch (e) {}
};
const alDue = () => {
  const m = alMin();
  if (!m) return false;
  let t = 0;
  try {
    t = +(localStorage.getItem(ALS) || 0);
  } catch (e) {}
  return !!t && Date.now() - t >= m * 6e4;
};
function alCheck() {
  if (CKEY && !lockPending && !$('lock') && !committing && alDue()) return ckLockNow();
}
['pointerdown', 'keydown', 'scroll'].forEach(k =>
  addEventListener(
    k,
    () => {
      if (alMin() && !alDue()) alSeen();
    },
    { passive: true, capture: true },
  ),
);
setInterval(alCheck, 15000);
document.addEventListener('change', e => {
  if (e.target.id === 'autoNm') {
    S.autoNames = e.target.checked;
    save();
    if (S.autoNames) queueNames();
  }
  if (e.target.id === 'webNm') {
    S.web = e.target.checked;
    save();
  }
  if (e.target.id === 'shareC') {
    S.share = e.target.checked;
    save();
    if (S.share) {
      commPush();
    } else commOff();
  }
});
document.addEventListener('click', async e => {
  const b = e.target.closest?.('[data-cdel]');
  if (!b) return;
  b.disabled = true;
  const n = await commRemove(b.dataset.cdel);
  toast(n ? 'Retiré' : 'Rien à retirer');
  renderSet();
});
function save(now) {
  if (demo) {
    setSave('demo');
    return Promise.resolve(true);
  }
  touched();
  setSave('saving');
  clearTimeout(saveT);
  queueNames();
  commQueue();
  return new Promise(res => {
    saveW.push(res);
    saveT = setTimeout(flushSave, now ? 0 : 500);
  });
}
let saveW = [];
function flushSave() {
  clearTimeout(saveT);
  saveT = null;
  const w = saveW;
  saveW = [];
  return doSave()
    .catch(e => {
      saving = false;
      setSave('err', 'Enregistrement impossible (' + (e?.message || 'erreur') + ').');
      return false;
    })
    .then(r => {
      w.forEach(f => f(r));
      return r;
    });
}
const cleanTX = () =>
  TX.map(t => {
    const { d, noTime, ...r } = t;
    return r;
  });
async function writeLocal(clean = cleanTX()) {
  const plain = JSON.stringify({ S, TX: clean });
  localStorage.setItem(
    LKEY,
    CKEY ? JSON.stringify({ x: await encS(plain), at: S.updatedAt || 0 }) : plain,
  );
}
async function doSave() {
  if (saving) {
    await new Promise(r => setTimeout(r, 200));
    return doSave();
  }
  saving = true;
  let ok = true,
    msg = '';
  let clean = cleanTX();
  if (lockPending) {
    saving = false;
    return true;
  }
  try {
    await writeLocal(clean);
  } catch (e) {
    ok = storeMode === 'compte';
    msg =
      e?.name === 'QuotaExceededError'
        ? 'Stockage du navigateur plein.'
        : 'Stockage du navigateur indisponible.';
  }
  // Serveur : uniquement du chiffré. Sans code, rien ne part (reste sur l'appareil). Les noms de
  // documents sont opaques (empreinte avec une clé secrète rangée dans les réglages chiffrés) et
  // les anciens documents (en clair ou mal nommés) sont supprimés
  if (!col && setupAsk && !CKEY && TX.some(t => !t.demo)) setTimeout(askSetup, 400);
  if (col && CKEY) {
    try {
      if (await pullIfNewer()) {
        clean = cleanTX();
        await writeLocal(clean);
      }
      if (!col || !CKEY) throw new Error('code changé sur un autre appareil');
      if (!S.nk) {
        S.nk = b64e(crypto.getRandomValues(new Uint8Array(18)));
      }
      const docs = { settings: JSON.stringify(S) };
      const by = {};
      clean.forEach(t => {
        const k =
          'tx-' + (t.ud || t.dOverride || t.pdate || t.bd || t.legacyDate || '0000-00').slice(0, 7);
        (by[k] = by[k] || []).push(t);
      });
      for (const k in saved) if (k.startsWith('tx-') && !by[k]) by[k] = [];
      for (const k in by) docs[k] = JSON.stringify(by[k]);
      if (saved.__crypto !== csig(CMETA)) {
        await col.doc('crypto').set(CMETA);
        saved.__crypto = csig(CMETA);
        remSalt = CMETA.salt;
      }
      const keep = new Set(['crypto']);
      for (const k of Object.keys(docs)
        .filter(k => k !== 'settings')
        .concat('settings')) {
        const id = k === 'settings' ? 'settings' : await nid(k);
        keep.add(id);
        if (docs[k] === '[]' && k !== 'settings') {
          if (remIds.has(id)) {
            await col.doc(id).delete();
            remIds.delete(id);
          }
          keep.delete(id);
          delete saved[k];
          continue;
        }
        if (saved[k] !== docs[k] || !remIds.get(id)) {
          const val = await encS(k === 'settings' ? docs[k] : 'K' + k + '\n' + docs[k]);
          await col.doc(id).set(k === 'settings' ? { x: val, at: S.updatedAt || 0 } : { x: val });
          saved[k] = docs[k];
          remIds.set(id, true);
          if (k === 'settings') syncMark(S.updatedAt || 0);
        }
      }
      for (const id of [...remIds.keys()])
        if (!keep.has(id)) {
          await col.doc(id).delete();
          remIds.delete(id);
        }
      try {
        localStorage.removeItem(RKEY);
      } catch (e) {}
      ok = true;
      msg = '';
      if (window.nativeVault) syncDone();
    } catch (e) {
      if (!msg && window.nativeVault) {
        // Sans réseau, l'iPhone garde tout : la fusion se fera à la prochaine connexion.
        bootBase = baseOf(saved) || bootBase;
        col = null;
        storeMode = 'local';
        remoteLoaded = false;
        dirtyBeforeRemote = true;
        saving = false;
        setSave('ok');
        vaultFailed(e);
        return true;
      }
      ok = false;
      msg = 'Enregistrement sur ton compte impossible (' + (e?.message || 'erreur') + ').';
    }
  }
  saving = false;
  setSave(ok ? 'ok' : 'err', msg);
  return ok;
}
