// Ce qui passe devant l'écran ne fait jamais défiler ce qu'il y a derrière. La règle vaut pour tout
// élément `position: fixed`, présent ou à venir : aucune fenêtre n'a à y penser.
{
  const OWN = 'input[type="range"]';
  let from = null;
  const front = el => {
    for (; el && el !== document.body && el.nodeType === 1; el = el.parentElement)
      if (getComputedStyle(el).position === 'fixed') return el;
    return null;
  };
  /** Y a-t-il encore, dans cette fenêtre, de quoi défiler dans ce sens ? */
  const room = (el, top, dx, dy) => {
    const side = Math.abs(dx) > Math.abs(dy),
      d = side ? dx : dy;
    for (; el; el = el.parentElement) {
      const c = getComputedStyle(el),
        max = side ? el.scrollWidth - el.clientWidth : el.scrollHeight - el.clientHeight,
        at = side ? el.scrollLeft : el.scrollTop;
      if (
        max > 1 &&
        /auto|scroll/.test(side ? c.overflowX : c.overflowY) &&
        (d > 0 ? at < max - 1 : at > 0)
      )
        return true;
      if (el === top) return false;
    }
    return false;
  };
  addEventListener(
    'touchstart',
    e => {
      const t = e.touches[0],
        el = e.target,
        top = e.touches.length === 1 && el.closest && !el.closest(OWN) && front(el);
      from = top ? { el, top, x: t.clientX, y: t.clientY } : null;
    },
    { passive: true, capture: true },
  );
  addEventListener(
    'touchmove',
    e => {
      if (!from || !e.cancelable || e.touches.length > 1) return;
      const t = e.touches[0],
        dx = from.x - t.clientX,
        dy = from.y - t.clientY;
      if ((dx || dy) && !room(from.el, from.top, dx, dy)) e.preventDefault();
    },
    { passive: false, capture: true },
  );
  addEventListener(
    'wheel',
    e => {
      if (e.ctrlKey || !e.cancelable) return;
      const top = front(e.target);
      if (top && !room(e.target, top, e.deltaX, e.deltaY)) e.preventDefault();
    },
    { passive: false, capture: true },
  );
}
