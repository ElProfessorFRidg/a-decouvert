// Gestes : glisser une carte à trier (droite = OK, gauche = choisir), tirer la fiche vers le
// bas, appui long = sélection
let sw = null,
  swAt = 0;
$('v-trier').addEventListener('pointerdown', e => {
  const c = e.target.closest('.tc');
  if (!c || e.target.closest('button') || e.button > 0) return;
  sw = { c, x: e.clientX, y: e.clientY, dx: 0, on: false, id: e.pointerId };
});
$('v-trier').addEventListener('pointermove', e => {
  if (!sw) return;
  const dx = e.clientX - sw.x,
    dy = e.clientY - sw.y;
  if (!sw.on) {
    if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      sw.on = true;
      try {
        sw.c.setPointerCapture(sw.id);
      } catch (_) {}
    } else if (Math.abs(dy) > 14) {
      sw = null;
      return;
    } else return;
  }
  sw.dx = dx;
  const t = BYID.get(sw.c.dataset.id);
  sw.c.style.transition = 'none';
  sw.c.style.transform = `translateX(${dx}px) rotate(${dx / 60}deg)`;
  sw.c.classList.toggle('go-ok', dx > 90 && !!(t && proposed(t)));
  sw.c.classList.toggle('go-pick', dx < -90);
  const far = Math.abs(dx) > 90;
  if (far && !sw.far) buzz(6);
  sw.far = far;
});
const swEnd = () => {
  if (!sw) return;
  const { c, dx, on } = sw;
  sw = null;
  if (!on) return;
  swAt = Date.now();
  c.style.transition = '';
  c.classList.remove('go-ok', 'go-pick');
  const t = BYID.get(c.dataset.id);
  if (dx > 90 && t && proposed(t)) {
    c.style.transform = 'translateX(120%)';
    c.style.opacity = '0';
    buzz(8);
    applyTri(t, proposed(t));
  } else {
    c.style.transform = '';
    c.style.opacity = '';
    if (dx < -90 && t)
      catPick(proposed(t), k => applyTri(t, k), { inc: t.amt > 0, title: disp(t) });
  }
};
$('v-trier').addEventListener('pointerup', swEnd);
$('v-trier').addEventListener('pointercancel', swEnd);
$('v-trier').addEventListener(
  'click',
  e => {
    if (Date.now() - swAt < 350) {
      e.stopPropagation();
      e.preventDefault();
    }
  },
  true,
);
dragDown($('det'), {
  grip: '.dbar',
  can: () => !matchMedia('(min-width:1024px)').matches,
  dim: (p, soft) => {
    $('dscrim').style.transition = soft ? 'opacity .3s' : 'none';
    $('dscrim').style.opacity = p < 1 ? p.toFixed(3) : '';
  },
  close: () => {
    const d = $('det'),
      id = detId;
    if (editing && dirty) return void closeDetail();
    d.style.transition = 'transform .21s cubic-bezier(.2,.6,.35,1)';
    d.style.transform = 'translateY(100%)';
    $('dscrim').style.transition = 'opacity .21s';
    $('dscrim').style.opacity = 0;
    setTimeout(() => {
      if (detId === id) closeDetail();
      d.dragReset();
    }, 200);
    return true;
  },
});
let lp = null,
  lpAt = 0;
$('list').addEventListener('pointerdown', e => {
  const r = e.target.closest('.tx');
  if (!r || r.dataset.gid || selMode || e.pointerType === 'mouse') return;
  lp = {
    x: e.clientX,
    y: e.clientY,
    t: setTimeout(() => {
      lp = null;
      lpAt = Date.now();
      selMode = true;
      sel.add(r.dataset.id);
      $('txsec').classList.add('sel');
      const ck = r.querySelector('.ck');
      if (ck) ck.checked = true;
      buzz(12);
      renderBulk();
    }, 450),
  };
});
$('list').addEventListener('pointermove', e => {
  if (lp && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 8) {
    clearTimeout(lp.t);
    lp = null;
  }
});
['pointerup', 'pointercancel'].forEach(ev =>
  $('list').addEventListener(ev, () => {
    if (lp) {
      clearTimeout(lp.t);
      lp = null;
    }
  }),
);
$('list').addEventListener(
  'click',
  e => {
    if (Date.now() - lpAt < 500) {
      e.stopPropagation();
      e.preventDefault();
    }
  },
  true,
);
$('list').addEventListener('contextmenu', e => {
  if (e.target.closest('.tx')) e.preventDefault();
});
