/* The 88-key on-screen keyboard. Pointer input (mouse, touch, pen, several at once); lower on a key plays harder. */
const isBlack = m => [1, 3, 6, 8, 10].includes(m % 12);

export function keyboard(el, { onDown, onUp }) {
  const keys = {}, WW = 100 / 52; let wi = 0;
  for (let m = 21; m <= 108; m++) {
    const k = document.createElement('div'); k.dataset.m = m;
    if (isBlack(m)) { k.className = 'key b'; k.style.left = (wi * WW - WW * .32) + '%'; k.style.width = (WW * .64) + '%'; }
    else { k.className = 'key w' + (m % 12 === 0 ? ' c' : ''); k.style.left = (wi * WW) + '%'; k.style.width = WW + '%'; if (m % 12 === 0) k.dataset.n = 'C' + (m / 12 - 1); wi++; }
    el.appendChild(k); keys[m] = k;
  }
  const keyAt = ev => {
    const k = document.elementFromPoint(ev.clientX, ev.clientY);
    if (!k || !k.dataset || !k.dataset.m || k.parentNode !== el) return null;
    const r = k.getBoundingClientRect(); return { m: +k.dataset.m, v: Math.min(1, Math.max(.08, .1 + .95 * (ev.clientY - r.top) / r.height)) };
  };
  const ptr = new Map();
  el.addEventListener('pointerdown', ev => { ev.preventDefault(); el.setPointerCapture(ev.pointerId); const k = keyAt(ev); if (k) { ptr.set(ev.pointerId, k.m); onDown(k.m, k.v); } });
  el.addEventListener('pointermove', ev => { if (!ptr.has(ev.pointerId)) return; const k = keyAt(ev), cur = ptr.get(ev.pointerId); if (k && k.m !== cur) { onUp(cur); ptr.set(ev.pointerId, k.m); onDown(k.m, k.v); } });
  const end = ev => { if (ptr.has(ev.pointerId)) { onUp(ptr.get(ev.pointerId)); ptr.delete(ev.pointerId); } };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  return { keys, light: (m, on) => { const k = keys[m]; if (k) k.classList.toggle('down', on); } };
}
