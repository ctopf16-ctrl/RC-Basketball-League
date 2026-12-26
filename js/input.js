// Keyboard, touch and gamepad, folded into one set of controls.
const $ = (id) => document.getElementById(id);
export const pad = { keys: new Set(), stick: { x: 0, y: 0, on: false }, touch: {}, gp: null, kind: 'keys', tapped: {} };
const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'both', KeyQ: 'left2', KeyE: 'right2', Comma: 'left2', Period: 'right2', ShiftLeft: 'both', ShiftRight: 'both', KeyF: 'drift', KeyX: 'drift', KeyC: 'cam', KeyP: 'pause', Escape: 'pause' };

export function listen({ onKind, onTap }) {
  const kind = (k) => { if (pad.kind !== k) { pad.kind = k; onKind(k); } };
  addEventListener('keydown', (e) => {
    const k = KEYS[e.code]; if (!k || e.metaKey || e.altKey || e.ctrlKey) return;
    const playing = document.body.dataset.view === 'play';
    if (playing) { e.preventDefault(); kind('keys'); }
    if (!e.repeat) { pad.keys.add(k); if (k === 'cam' || k === 'pause') onTap(k); }
  });
  addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (k) pad.keys.delete(k); });
  const clear = () => { pad.keys.clear(); pad.touch = { fake: true }; pad.stick.on = false; pad.stick.x = pad.stick.y = 0; };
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
  // The tyre pad. Without the ball it is three buttons: roll left, flip, roll right.
  // With the ball it is one: hold to load, slide to steer, let go to shoot, slide off the bottom to fake.
  const tp = $('tyres'); let tid = null, shooting = false, faked = false;
  const zoneOf = (e) => { const r = tp.getBoundingClientRect(), x = (e.clientX - r.left) / r.width; return x < 0.29 ? 'left' : x > 0.71 ? 'right' : 'both'; };
  const setT = (z) => { for (const k of ['left', 'right', 'both']) pad.touch[k] = z === k; tp.dataset.on = z || ''; };
  const steer = (e) => {
    const r = tp.getBoundingClientRect(), x = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / (r.width * 0.36))), low = e.clientY - r.bottom;
    faked = faked ? low > -r.height * 0.3 : low > 4; // come well back onto the pad to load again
    pad.touch.bend = Math.sign(x) * Math.pow(Math.max(0, Math.abs(x) - 0.1) / 0.9, 1.25); // the middle is dead straight
    setT(faked ? null : 'both'); pad.touch.fake = faked; if (faked) tp.dataset.on = 'fake'; tp.style.setProperty('--x', x);
  };
  const endT = (e) => {
    if (e.pointerId !== tid) return; tid = null;
    if (shooting) { if (e.type === 'pointerup') steer(e); else pad.touch.fake = true; } // the phone took the touch away: keep the ball
    shooting = faked = false; setT(null);
  };
  tp.addEventListener('pointerdown', (e) => {
    e.preventDefault(); if (tid !== null) return; if (e.pointerType !== 'mouse') kind('touch'); tid = e.pointerId; try { tp.setPointerCapture(tid); } catch {}
    shooting = tp.classList.contains('ball'); faked = false; pad.touch.fake = false; pad.touch.bend = null; if (shooting) steer(e); else setT(zoneOf(e));
  });
  tp.addEventListener('pointermove', (e) => { if (e.pointerId === tid && shooting) steer(e); });
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) tp.addEventListener(k, endT);
  // stop iOS from zooming, scrolling or selecting mid-game
  for (const t of ['gesturestart', 'dblclick', 'contextmenu', 'selectstart']) document.addEventListener(t, (e) => { if (document.body.dataset.view === 'play') e.preventDefault(); });
  document.addEventListener('touchmove', (e) => { if (e.cancelable && document.body.dataset.view === 'play') e.preventDefault(); }, { passive: false });
  let was = {};
  return function poll() {
    let g = null; try { g = [...(navigator.getGamepads?.() || [])].find(q => q && q.connected && q.buttons.length > 9) || null; } catch {}
    pad.gp = g; if (!g) return;
    if (g.buttons.some(b => b.pressed) || Math.abs(g.axes[0]) > 0.4) kind('pad');
    const now = { cam: g.buttons[3].pressed, pause: g.buttons[9].pressed };
    for (const k in now) if (now[k] && !was[k]) onTap(k); was = now;
  };
}

// Steering is always from the car's point of view: hold left and it keeps turning left, whatever the camera is doing.
export function read() {
  const k = pad.keys, t = pad.touch, g = pad.gp, has = (n) => k.has(n), b = (i) => !!g && g.buttons[i]?.pressed, ax = g && Math.abs(g.axes[0]) > 0.15 ? g.axes[0] : 0, both = has('both') || !!t.both || b(0) || b(1);
  const c = { steer: (has('right') ? 1 : 0) - (has('left') ? 1 : 0) + ax, throttle: (has('up') ? 1 : 0) - (has('down') ? 1 : 0) + (g ? g.buttons[7].value - g.buttons[6].value : 0), drift: has('drift') || !!t.drift || b(2), left: has('left2') || !!t.left || both || b(4), right: has('right2') || !!t.right || both || b(5), direct: false };
  if (c.left || c.right) { c.bend = t.both ? t.bend ?? null : null; t.fake = false; } else c.fake = !!t.fake;
  const s = pad.stick;
  if (s.on) { // push up to go, to a side to turn as you go, straight down to back up
    const l = Math.hypot(s.x, s.y), back = s.y < -0.35 && Math.abs(s.x) < -s.y * 1.2;
    c.steer = Math.sign(s.x) * Math.min(1, Math.pow(Math.abs(s.x), 1.3) * 1.3); c.throttle = back ? -1 : Math.min(1, l * 1.15);
  }
  return c;
}
