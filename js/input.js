// Keyboard, touch and gamepad, folded into one set of controls.
import { twin, listenTwin, clearTwin, readTwin } from './twin.js';
const $ = (id) => document.getElementById(id);
export const pad = { keys: new Set(), stick: { x: 0, y: 0, on: false }, touch: {}, gp: null, kind: 'keys', tapped: {}, aim: 0.45, mouse: { on: false, bend: 0 }, slide: false, arrows: false, cancel: false, drifted: false }; // slide: you have the ball and Shoot aims it
const AIM = { rate: 0.95, mouse: 230 }; // aim per second on keys and sticks; mouse pixels from lowest to highest
const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'both', KeyQ: 'left2', KeyE: 'right2', Comma: 'left2', Period: 'right2', ShiftLeft: 'both', ShiftRight: 'both', KeyF: 'drift', KeyX: 'drift', KeyC: 'cam', KeyP: 'pause', Escape: 'pause' };

export function listen({ onKind, onTap }) {
  const kind = (k) => { if (pad.kind !== k) { pad.kind = k; onKind(k); } };
  addEventListener('keydown', (e) => {
    const k = KEYS[e.code] || (twin.on && /^Key[IK]$/.test(e.code) && 'twin'); if (!k || e.metaKey || e.altKey || e.ctrlKey) return;
    const playing = document.body.dataset.view === 'play';
    if (playing) { e.preventDefault(); kind('keys'); }
    if (!e.repeat) { pad.keys.add(e.code); if (/^Arrow|^Key[WASD]$/.test(e.code)) scheme(e.code[0] === 'A'); if (k === 'cam' || k === 'pause') onTap(k); }
  });
  // which keys you drive with, so the others can aim: never swaps mid-drive, or once you have the ball
  const scheme = (arrows) => { const other = arrows ? /^Key[WASD]$/ : /^Arrow/; if (!pad.slide && ![...pad.keys].some(c => other.test(c))) pad.arrows = arrows; };
  addEventListener('keyup', (e) => { pad.keys.delete(e.code); });
  let tid = null, shooting = false, faked = false; // the thumb on the tyre pad
  listenTwin($('twin'), () => kind('touch'));
  const clear = pad.clear = () => { clearTwin(); tid = null; shooting = faked = false; const tp = $('tyres'); tp.dataset.on = ''; pad.keys.clear(); pad.touch = { fake: true }; pad.mouse.on = false; pad.stick.on = false; pad.stick.x = pad.stick.y = 0; };
  addEventListener('blur', clear); document.addEventListener('visibilitychange', () => { if (document.hidden) { clear(); onTap('hide'); } });

  // mouse: hold the button to raise the ball, move to aim, let go to shoot. Without the ball a click flips.
  let my = 0, mx = 0, ma = 0;
  addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.button || document.body.dataset.view !== 'play' || e.target.closest('button,#tyres') || twin.on) return; kind('keys'); pad.mouse.on = true; pad.mouse.bend = 0; mx = e.clientX; my = e.clientY; ma = pad.aim; });
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || !pad.mouse.on) return; const y = ma + (my - e.clientY) / AIM.mouse, x = (e.clientX - mx) / 260; pad.aim = Math.max(0, Math.min(1, y)); if (y !== pad.aim) { ma = pad.aim; my = e.clientY; } pad.mouse.bend = Math.sign(x) * Math.max(0, Math.min(1, Math.abs(x)) - 0.15) / 0.85; });
  addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') pad.mouse.on = false; });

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
  // In Rooftop, with the ball, it is one: hold to raise the ball, slide up and down to aim and sideways
  // to bend it, let go to shoot, slide off the bottom to fake. The height of your thumb is the aim.
  const tp = $('tyres');
  const zoneOf = (e) => { const r = tp.getBoundingClientRect(), x = (e.clientX - r.left) / r.width; return x < 0.29 ? 'left' : x > 0.71 ? 'right' : 'both'; };
  const setT = (z) => { for (const k of ['left', 'right', 'both']) pad.touch[k] = z === k; tp.dataset.on = z || ''; };
  const steer = (e) => {
    const r = tp.getBoundingClientRect(), x = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / (r.width * 0.36))), low = e.clientY - r.bottom, up = (r.bottom - 12 - e.clientY) / (r.height * 1.35);
    faked = faked ? low > -r.height * 0.2 : low > 6; // come well back onto the pad to load again
    pad.touch.bend = Math.sign(x) * Math.pow(Math.max(0, Math.abs(x) - 0.1) / 0.9, 1.25); // the middle is dead straight
    if (!faked) pad.aim = Math.max(0, Math.min(1, up)); setT(faked ? null : 'both'); pad.touch.fake = faked; tp.dataset.on = faked ? 'fake' : 'aim'; tp.style.setProperty('--y', pad.aim); tp.style.setProperty('--x', x);
  };
  const endT = (e) => {
    if (e.pointerId !== tid) return; tid = null;
    if (shooting) { if (e.type === 'pointerup') steer(e); else pad.touch.fake = true; } // the phone took the touch away: keep the ball
    shooting = faked = false; setT(null);
  };
  tp.addEventListener('pointerdown', (e) => {
    e.preventDefault(); if (tid !== null) return; if (e.pointerType !== 'mouse') kind('touch'); tid = e.pointerId; try { tp.setPointerCapture(tid); } catch {}
    shooting = pad.slide; faked = false; pad.touch.fake = false; pad.touch.bend = null; if (shooting) steer(e); else setT(zoneOf(e));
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
    if (g.buttons.some(b => b.pressed) || Math.abs(g.axes[0]) > 0.4 || (twin.on && Math.max(Math.abs(g.axes[1]), Math.abs(g.axes[3] || 0)) > 0.4)) kind('pad');
    const now = { cam: g.buttons[3].pressed, pause: g.buttons[9].pressed };
    for (const k in now) if (now[k] && !was[k]) onTap(k); was = now;
  };
}

// Steering is always from the car's point of view: hold left and it keeps turning left, whatever the camera is doing.
const held = (n) => { for (const c of pad.keys) if (KEYS[c] === n) return true; return false; };
export function read(dt = 0) {
  if (twin.on) return readTwin(dt, pad.keys, pad.gp);
  const t = pad.touch, g = pad.gp, has = held, b = (i) => !!g && g.buttons[i]?.pressed, ax = g && Math.abs(g.axes[0]) > 0.15 ? g.axes[0] : 0, both = has('both') || !!t.both || pad.mouse.on || b(0) || b(1);
  // While you hold Shoot with the ball, the up and down keys you don't drive with aim it.
  const key = (n) => pad.keys.has(n), aiming = pad.slide && (both || has('left2') || has('right2') || b(4) || b(5)), wasd = (key('KeyW') ? 1 : 0) - (key('KeyS') ? 1 : 0), arr = (key('ArrowUp') ? 1 : 0) - (key('ArrowDown') ? 1 : 0);
  if (aiming && !t.both) { const y1 = g ? g.axes[1] : 0, sl = Math.abs(y1) > 0.45 && Math.abs(y1) > Math.abs(g.axes[0]) ? -y1 : 0, sr = g && Math.abs(g.axes[3] || 0) > 0.2 ? -g.axes[3] : 0; pad.aim = Math.max(0, Math.min(1, pad.aim + ((pad.arrows ? wasd : arr) + sl + sr) * AIM.rate * dt)); }
  const c = { steer: (has('right') ? 1 : 0) - (has('left') ? 1 : 0) + ax, throttle: (aiming ? (pad.arrows ? arr : wasd) : (has('up') ? 1 : 0) - (has('down') ? 1 : 0)) + (g ? g.buttons[7].value - g.buttons[6].value : 0), drift: has('drift') || !!t.drift || b(2), left: has('left2') || !!t.left || both || b(4), right: has('right2') || !!t.right || both || b(5), direct: false, aim: pad.slide ? pad.aim : undefined };
  // Drift while you aim puts the ball back down. Let go of everything before you can aim again.
  if (!c.left && !c.right) pad.cancel = false; else if (aiming && c.drift && !pad.drifted) pad.cancel = true; pad.drifted = c.drift;
  if (pad.cancel) { c.left = c.right = c.drift = false; c.fake = true; return stick(c); }
  if (c.left || c.right) { c.bend = !pad.slide ? null : t.both ? t.bend ?? null : pad.mouse.on ? pad.mouse.bend : null; t.fake = false; } else c.fake = !!t.fake;
  return stick(c);
}
function stick(c) {
  const s = pad.stick;
  if (s.on) { // push up to go, to a side to turn as you go, straight down to back up
    const l = Math.hypot(s.x, s.y), back = s.y < -0.35 && Math.abs(s.x) < -s.y * 1.2;
    c.steer = Math.sign(s.x) * Math.min(1, Math.pow(Math.abs(s.x), 1.7) * 1.08); c.throttle = back ? -1 : Math.min(1, l * 1.15);
  }
  return c;
}
