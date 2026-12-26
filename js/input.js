// Keyboard, touch and gamepad, folded into one set of controls.
const $ = (id) => document.getElementById(id);
export const pad = { keys: new Set(), stick: { x: 0, y: 0, on: false }, touch: {}, gp: null, kind: 'keys', tapped: {} };
const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'both', KeyQ: 'left2', KeyE: 'right2', Comma: 'left2', Period: 'right2', ShiftLeft: 'boost', ShiftRight: 'boost', KeyF: 'drift', KeyX: 'drift', KeyC: 'cam', KeyP: 'pause', Escape: 'pause' };

export function listen({ onKind, onTap }) {
  const kind = (k) => { if (pad.kind !== k) { pad.kind = k; onKind(k); } };
  addEventListener('keydown', (e) => {
    const k = KEYS[e.code]; if (!k || e.metaKey || e.altKey || e.ctrlKey) return;
    const playing = document.body.dataset.view === 'play';
    if (playing) { e.preventDefault(); kind('keys'); }
    if (!e.repeat) { pad.keys.add(k); if (k === 'cam' || k === 'pause') onTap(k); }
  });
  addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (k) pad.keys.delete(k); });
  const clear = () => { pad.keys.clear(); pad.touch = {}; pad.stick.on = false; pad.stick.x = pad.stick.y = 0; };
  addEventListener('blur', clear); document.addEventListener('visibilitychange', () => { if (document.hidden) { clear(); onTap('hide'); } });

  // left half of the screen: a stick that appears under your thumb
  const zone = $('zone'), base = $('stick'), nub = $('nub'); let id = null, ox = 0, oy = 0; const R = 52;
  zone.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' || id !== null) return; kind('touch'); id = e.pointerId; zone.setPointerCapture(id); ox = Math.max(70, e.clientX); oy = Math.min(innerHeight - 70, e.clientY); base.style.left = ox + 'px'; base.style.top = oy + 'px'; base.classList.add('on'); move(e); });
  const move = (e) => { if (e.pointerId !== id) return; let x = e.clientX - ox, y = e.clientY - oy; const l = Math.hypot(x, y); if (l > R) { x *= R / l; y *= R / l; } nub.style.transform = `translate(${x}px,${y}px)`; pad.stick.x = x / R; pad.stick.y = -y / R; pad.stick.on = l > 7; };
  const end = (e) => { if (e.pointerId !== id) return; id = null; pad.stick.on = false; pad.stick.x = pad.stick.y = 0; nub.style.transform = ''; base.style.left = base.style.top = ''; base.classList.remove('on'); };
  zone.addEventListener('pointermove', move); zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
  document.querySelectorAll('[data-hold]').forEach((b) => {
    const k = b.dataset.hold; const off = () => { pad.touch[k] = false; b.classList.remove('on'); };
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); kind(e.pointerType === 'mouse' ? pad.kind : 'touch'); try { b.setPointerCapture(e.pointerId); } catch {} pad.touch[k] = true; b.classList.add('on'); });
    b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
  });
  // the tyre pad: press left, right or the middle for both, and slide between them
  const tp = $('tyres'); let tid = null;
  const zoneOf = (e) => { const r = tp.getBoundingClientRect(), x = (e.clientX - r.left) / r.width; return x < 0.32 ? 'left' : x > 0.68 ? 'right' : 'both'; };
  const setT = (z) => { for (const k of ['left', 'right', 'both']) { pad.touch[k] = z === k; } tp.dataset.on = z || ''; };
  tp.addEventListener('pointerdown', (e) => { e.preventDefault(); if (tid !== null) return; if (e.pointerType !== 'mouse') kind('touch'); tid = e.pointerId; try { tp.setPointerCapture(tid); } catch {} setT(zoneOf(e)); });
  tp.addEventListener('pointermove', (e) => { if (e.pointerId !== tid) return; const z = zoneOf(e); if (z !== tp.dataset.on) setT(z); });
  const offT = (e) => { if (e.pointerId === tid) { tid = null; setT(null); } };
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) tp.addEventListener(k, offT);
  // stop iOS from zooming, scrolling or selecting mid-game
  for (const t of ['gesturestart', 'dblclick', 'contextmenu', 'selectstart']) document.addEventListener(t, (e) => { if (document.body.dataset.view === 'play') e.preventDefault(); });
  document.addEventListener('touchmove', (e) => { if (document.body.dataset.view === 'play') e.preventDefault(); }, { passive: false });
  let was = {};
  return function poll() {
    let g = null; try { g = [...(navigator.getGamepads?.() || [])].find(q => q && q.connected && q.buttons.length > 9) || null; } catch {}
    pad.gp = g; if (!g) return;
    if (g.buttons.some(b => b.pressed) || Math.abs(g.axes[0]) > 0.4) kind('pad');
    const now = { cam: g.buttons[3].pressed, pause: g.buttons[9].pressed };
    for (const k in now) if (now[k] && !was[k]) onTap(k); was = now;
  };
}

export function read(o) { // o = { easy, dir, steerTo }
  const k = pad.keys, t = pad.touch, g = pad.gp, has = (n) => k.has(n), b = (i) => !!g && g.buttons[i]?.pressed, ax = g && Math.abs(g.axes[0]) > 0.15 ? g.axes[0] : 0;
  const c = { steer: (has('right') ? 1 : 0) - (has('left') ? 1 : 0) + ax, throttle: (has('up') ? 1 : 0) - (has('down') ? 1 : 0) + (g ? g.buttons[7].value - g.buttons[6].value : 0), boost: has('boost') || !!t.boost || b(1), drift: has('drift') || !!t.drift || b(2), left: has('left2') || has('both') || !!t.left || !!t.both || b(4) || b(0), right: has('right2') || has('both') || !!t.right || !!t.both || b(5) || b(0), direct: false };
  const s = pad.stick;
  if (s.on) {
    const l = Math.hypot(s.x, s.y);
    if (o.easy) { // push the stick where you want to go on screen
      const a = o.steerTo(o.dir.x * s.y - o.dir.z * s.x, o.dir.z * s.y + o.dir.x * s.x);
      c.steer = Math.max(-1, Math.min(1, a * 2.6)); c.throttle = Math.min(1, l * 1.15) * (Math.abs(a) > 1.7 ? 0.25 : 1); c.direct = true;
    } else { c.steer = Math.max(-1, Math.min(1, s.x * 1.25)); c.throttle = s.y < -0.45 ? -1 : Math.min(1, l * 1.1); }
  }
  if (c.boost && c.throttle === 0) c.throttle = 1;
  return c;
}
