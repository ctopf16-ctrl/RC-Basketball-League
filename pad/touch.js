// Fingers on the glass, for every game with a thumb stick. Phones don't always say when a finger comes up (a notification, a swipe from the edge,
// a screen that changes under your thumb). A stick that waits to hear it stays pushed for ever, and takes no other finger. So what the
// games believe is checked against the browser's own list of what is touching the screen.
const { hypot, min, max } = Math, SURE = 60; // SURE: milliseconds to wait before calling a finger gone. Its own event may still be on the way

let real = null; const checks = new Set(); // real: everything touching the page, as of the last touch event
const look = (e) => { real = [...e.touches]; if (e.type !== 'touchmove') for (const f of checks) f(); };
if (typeof addEventListener === 'function') for (const t of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) addEventListener(t, look, { capture: true, passive: true });

// Calls gone(id) when a finger that went down on `el` turns out to have been lifted without a word. id: its pointerId.
export function watch(el, gone) {
  const on = new Map(); let wait = 0; const at = (e) => { if (e.pointerType !== 'mouse') on.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
  el.addEventListener('pointerdown', at); el.addEventListener('pointermove', (e) => { if (on.has(e.pointerId)) at(e); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, (e) => on.delete(e.pointerId));
  checks.add(() => { wait ||= setTimeout(() => {
    wait = 0; const left = new Map(on), far = (q, t) => hypot(q.x - t.clientX, q.y - t.clientY), touches = real.filter((t) => el.contains(t.target)); if (left.size <= touches.length) return;
    for (const t of touches) left.delete([...left].reduce((a, b) => far(b[1], t) < far(a[1], t) ? b : a)[0]); // the nearest to a real one is that one
    for (const id of left.keys()) { on.delete(id); gone(id); }
  }, SURE); });
}

// A stick that appears under your thumb. base, nub: what is drawn. R: pixels from the middle to full. set(x, y, l): where it points, each -1 to 1 with up as plus,
// and how far the thumb is from the middle in pixels. The middle is always where you put your thumb down, and it follows a thumb that goes too far, so turning back answers at once.
export function thumb(zone, base, nub, { R, start = () => {}, set }) {
  const on = new Map(); let lead = null, ox = 0, oy = 0;
  const steer = () => {
    const q = on.get(lead); let x = q.x - ox, y = q.y - oy, l = hypot(x, y); if (l > R) { x *= R / l; y *= R / l; ox = q.x - x; oy = q.y - y; l = R; }
    base.style.left = ox + 'px'; base.style.top = oy + 'px'; nub.style.transform = `translate(${x}px,${y}px)`;
    const full = (v, room) => max(-1, min(1, v / max(18, min(R, room)))); // close to the edge of the screen there is less room, so less is enough
    set(full(x, x < 0 ? ox - 4 : R), -full(y, y > 0 ? innerHeight - 4 - oy : R), l);
  };
  const take = (id) => { lead = id; ({ x: ox, y: oy } = on.get(id)); base.classList.add('on'); steer(); };
  const rest = () => { lead = null; base.classList.remove('on'); base.style.left = base.style.top = nub.style.transform = ''; set(0, 0, 0); };
  const join = (e) => { start(); on.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (lead === null) take(e.pointerId); };
  const lose = (id) => { if (!on.delete(id) || id !== lead) return; rest(); if (on.size) take([...on.keys()].at(-1)); }; // another finger on this side carries on
  zone.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; try { zone.setPointerCapture(e.pointerId); } catch { /* already up */ } join(e); });
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') return; const q = on.get(e.pointerId); if (!q) { if (e.pointerType === 'touch' || e.buttons) join(e); return; } // here all along, but let go of by a pause
    q.x = e.clientX; q.y = e.clientY; if (e.pointerId === lead) steer();
  });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(t, (e) => lose(e.pointerId));
  watch(zone, lose);
  return () => { on.clear(); rest(); }; // let go of everything
}
