// Retour haptique + gestes : glisser-relâcher (style sélecteur CFF), balayage de page.

let hx = null;
export function haptic(kind = 'light') {
  try {
    if (navigator.vibrate) {
      navigator.vibrate(kind === 'tick' ? 4 : kind === 'success' ? [12, 60, 18] : kind === 'warn' ? [20, 40, 20] : 9);
      return;
    }
    // iOS (Safari 18+) : un interrupteur natif déclenche le moteur haptique quand on l'active.
    if (!hx) {
      const input = document.createElement('input');
      input.type = 'checkbox'; input.setAttribute('switch', ''); input.id = 'hx-switch';
      hx = document.createElement('label'); hx.htmlFor = 'hx-switch';
      hx.style.cssText = input.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none';
      document.body.append(input, hx);
    }
    hx.click();
  } catch { /* pas de haptique : l'effet visuel suffit */ }
}

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Coordonne tous les gestes d'un écran.
 *  - [data-scrub] : liste verticale. Appuyer, glisser jusqu'à la bonne valeur, relâcher = valider.
 *  - [data-hscrub] : rangée horizontale (grilles). Même principe à l'horizontale.
 *  - ailleurs : balayer à gauche = question suivante (sans répondre), à droite = précédente.
 */
export function attachGestures(root, { page, onSwipe, canSwipe = () => ({ prev: true, next: true }) }) {
  let g = null;
  const bubble = document.createElement('div');
  bubble.className = 'scrub-bubble';

  root.addEventListener('pointerdown', e => {
    if (e.button > 0 || g) return;
    if (e.target.closest('input, textarea, [data-nogesture]')) return;
    const scrub = e.target.closest('[data-scrub]');
    const hs = e.target.closest('[data-hscrub]');
    const ctl = scrub || hs;
    g = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: e.timeStamp, lock: null, dx: 0, ctl, horiz: !!hs };
    if (ctl) {
      g.items = [...ctl.querySelectorAll('[data-i]')];
      g.rects = g.items.map(el => el.getBoundingClientRect());
      g.box = ctl.getBoundingClientRect();
      g.idx = indexAt(e.clientX, e.clientY);
      if (g.idx >= 0 && scrub) { setHot(g.idx); }
    }
  });

  function indexAt(x, y) {
    if (!g.rects?.length) return -1;
    let best = -1, bd = Infinity;
    g.rects.forEach((r, i) => {
      const d = g.horiz ? (x < r.left ? r.left - x : x > r.right ? x - r.right : 0) : (y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }
  function setHot(i) {
    g.items.forEach((el, k) => el.classList.toggle('hot', k === i));
  }
  function clearHot(c = g) { c?.items?.forEach(el => el.classList.remove('hot')); bubble.remove(); }

  root.addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
    if (!g.lock) {
      if (Math.hypot(dx, dy) < 8) return;
      const h = Math.abs(dx) > Math.abs(dy);
      if (g.ctl && !g.horiz && !h) g.lock = 'scrub';
      else if (g.ctl && g.horiz && h) g.lock = 'hscrub';
      else if (h) g.lock = 'page';
      else { g.lock = 'scroll'; clearHot(); return; }
      if (g.lock !== 'scrub') clearHot();
      try { root.setPointerCapture(e.pointerId); } catch {}
    }
    if (g.lock === 'scrub' || g.lock === 'hscrub') {
      e.preventDefault();
      const i = indexAt(e.clientX, e.clientY);
      const outside = g.horiz ? (e.clientY < g.box.top - 50 || e.clientY > g.box.bottom + 50)
                              : (e.clientX < g.box.left - 40 || e.clientX > g.box.right + 40);
      g.cancel = outside;
      if (i !== g.idx && !outside) { g.idx = i; haptic('tick'); }
      setHot(outside ? -1 : g.idx);
      // La bulle montre la valeur au-dessus du doigt, qui cache la ligne.
      if (!g.horiz && !outside && g.items[g.idx]) {
        bubble.textContent = g.items[g.idx].dataset.label || g.items[g.idx].textContent.trim();
        bubble.style.transform = `translate(${Math.round(e.clientX)}px, ${Math.round(e.clientY - 72)}px) translateX(-50%)`;
        if (!bubble.isConnected) document.body.append(bubble);
      } else bubble.remove();
    } else if (g.lock === 'page') {
      const allow = canSwipe();
      const blocked = (dx < 0 && !allow.next) || (dx > 0 && !allow.prev);
      g.dx = blocked ? dx * 0.25 : dx;
      page.style.transition = 'none';
      page.style.transform = `translateX(${g.dx}px)`;
      page.style.opacity = String(1 - Math.min(Math.abs(g.dx) / innerWidth, 0.5) * 0.6);
    }
  }, { passive: false });

  let suppressUntil = 0;
  const end = e => {
    if (!g || e.pointerId !== g.id) return;
    const cur = g;
    clearHot(cur); g = null;
    if (cur.lock === 'page') {
      suppressUntil = e.timeStamp + 400;
      const v = cur.dx / Math.max(1, e.timeStamp - cur.t0);
      const allow = canSwipe();
      const dir = (cur.dx < -innerWidth * 0.22 || v < -0.45) && allow.next ? 'next'
                : (cur.dx > innerWidth * 0.22 || v > 0.45) && allow.prev ? 'prev' : null;
      if (dir && e.type !== 'pointercancel') onSwipe(dir);
      else springBack(page);
      return;
    }
    if (cur.ctl && e.type === 'pointerup' && cur.lock !== 'scroll' && !cur.cancel) {
      const i = cur.lock === null ? hitIndex(cur, e) : cur.idx;
      const el = cur.items[i];
      if (el) { suppressUntil = e.timeStamp + 400; el.dispatchEvent(new CustomEvent('pick', { bubbles: true })); }
    }
  };
  function hitIndex(cur, e) {
    return cur.rects.findIndex(r => e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom);
  }
  root.addEventListener('click', e => { if (e.detail !== 0 && e.timeStamp < suppressUntil) { e.stopPropagation(); e.preventDefault(); } }, true);
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', end);
  // Clavier / accessibilité : un « click » sans pointeur vaut un choix.
  root.addEventListener('click', e => {
    if (e.detail !== 0) return;
    const el = e.target.closest('[data-scrub] [data-i], [data-hscrub] [data-i]');
    if (el) el.dispatchEvent(new CustomEvent('pick', { bubbles: true }));
  });
}

export function springBack(el) {
  el.style.transition = reduced() ? 'none' : 'transform .45s cubic-bezier(.2,.9,.25,1.15), opacity .3s';
  el.style.transform = ''; el.style.opacity = '';
}

/** Transition d'écran directionnelle (glissement + fondu), interruptible. */
export function slideIn(el, dir) {
  if (reduced() || !dir) return;
  el.animate([
    { transform: `translateX(${dir === 'next' ? 38 : -38}%)`, opacity: 0 },
    { transform: 'translateX(0)', opacity: 1 },
  ], { duration: 340, easing: 'cubic-bezier(.32,.72,0,1)' });
}

export function pop(el) {
  if (!el || reduced()) return;
  el.animate([{ transform: 'scale(.96)' }, { transform: 'scale(1.015)' }, { transform: 'scale(1)' }],
    { duration: 260, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
}
