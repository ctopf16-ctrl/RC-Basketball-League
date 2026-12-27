// Two sticks, one for the wheels on each side: thumbs, gamepad or keys. Letting go of a stick you were pushing is a flick.
import { TWIN } from './config.js';
const { abs, max, min, sign } = Math;
const R = 54, DEAD = 0.08;       // thumb travel in pixels from the middle to full
const LONG = 1.4;                // Slingshot: how much further you can pull back while you aim, so small moves count for less
const EASE = 0.06;               // a gamepad stick that gets from pushed to nearly home quicker than this was let go

export const twin = { pulling: false, sling: false, side: [0, 1].map(() => ({ v: 0, id: null, y0: 0, far: 0, n: 0, f: 0, key: 0, was: 0, sweep: 1, pad: 0, padT: 0, home: false, log: [], bump: false, rest: false, back: R })) };
const least = () => twin.sling && twin.side.every((s) => (s.id !== null ? s.v : s.key || s.pad) < -TWIN.pullFrom) ? TWIN.pullFrom : TWIN.flick; // with the ball reared up, letting go always shoots
const letGo = (s, v, from = TWIN.flick) => { if (abs(v) >= from) { s.f = max(-1, min(1, v)); s.n = (s.n + 1) % 4; } s.v = 0; };

export function listenTwin(box, onTouch) {
  const rails = [...box.children].map((el) => ({ el, rail: el.firstElementChild }));
  twin.draw = () => twin.side.forEach((s, i) => { const r = rails[i].rail, v = s.id !== null ? s.v : s.key || s.pad || 0; r.style.setProperty('--v', v < 0 && s.id !== null ? v * s.back / R : v); r.dataset.on = abs(v) >= TWIN.flick ? v < 0 && twin.sling ? 'pull' : 'go' : s.id !== null ? 'held' : ''; });
  rails.forEach(({ el, rail }, i) => {
    const s = twin.side[i];
    const move = (e) => {
      if (e.pointerId !== s.id) return; const back = twin.sling ? R * LONG : R; let y = s.y0 - e.clientY;
      if (s.back !== back) { if (y < 0) { y *= back / s.back; s.y0 = e.clientY + y; } s.back = back; } // got or lost the ball mid-pull: the stick stays where it was
      if (y > R) s.y0 = e.clientY + R; else if (y < -back) s.y0 = e.clientY - back; // the stick follows a thumb that goes past its end, so turning back answers at once
      const d = max(-back, min(R, y)), v = d < 0 ? d / back : d / R; s.v = abs(v) < DEAD ? 0 : sign(v) * (abs(v) - DEAD) / (1 - DEAD);
      rail.style.top = s.y0 - el.getBoundingClientRect().top + 'px';
    };
    const end = (e) => { if (e.pointerId !== s.id) return; if (e.type === 'pointerup') { move(e); letGo(s, s.v, least()); } else s.v = 0; s.id = null; rail.style.left = rail.style.top = ''; };
    el.addEventListener('pointerdown', (e) => {
      if (s.id !== null || (e.pointerType === 'mouse' && document.body.dataset.input !== 'touch')) return; e.preventDefault(); if (e.pointerType !== 'mouse') onTouch(); s.id = e.pointerId; try { el.setPointerCapture(s.id); } catch {}
      const b = el.getBoundingClientRect(); s.y0 = max(b.top + 60, min(b.bottom - 60, e.clientY)); s.v = 0; s.back = twin.sling ? R * LONG : R; rail.style.left = max(44, min(b.width - 44, e.clientX - b.left)) + 'px'; move(e);
    });
    el.addEventListener('pointermove', move); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(k, end);
  });
}
export function clearTwin() { for (const s of twin.side) Object.assign(s, { v: 0, id: null, key: 0, was: 0, pad: 0, padT: 0, home: false, log: [], bump: true, rest: false }); document.querySelectorAll('#twin i.rail').forEach((r) => { r.style.left = r.style.top = ''; }); }

// keys: W S for the left wheels, up and down arrows (or I K) for the right. A D or the side arrows ease one side off to turn.
const KEYS = [[['KeyW'], ['KeyS']], [['ArrowUp', 'KeyI'], ['ArrowDown', 'KeyK']]];
export function readTwin(dt, keys, g) {
  const any = (l) => l.some((k) => keys.has(k)), turn = (any(['KeyD', 'ArrowRight']) ? 1 : 0) - (any(['KeyA', 'ArrowLeft']) ? 1 : 0), soft = any(['Space', 'ShiftLeft', 'ShiftRight']), side = twin.side;
  const want = KEYS.map(([u, d]) => (any(u) ? 1 : 0) - (any(d) ? 1 : 0)), pull = twin.sling && want[0] < 0 && want[1] < 0;
  if (pull && !twin.pulling) for (const s of side) { s.key = -0.24; s.sweep = 1; } twin.pulling = pull; // both sides sweep together, whichever key was first
  const from = least(), out = side.map((s, i) => {
    if (want[i] === 0 && s.was) { if (soft || any(KEYS[i].flat())) s.v = 0; else letGo(s, s.key, from); s.key = 0; s.sweep = 1; } // Space held, or going straight from W to S: let go gently
    if (pull) { s.key = max(-1, min(-0.2, s.key - s.sweep * dt * 0.55)); if (s.key <= -1) s.sweep = -1; else if (s.key >= -0.2) s.sweep = 1; } // held back, the pull sweeps out and in again
    else if (want[i]) s.key += max(-dt / 0.06, min(dt / 0.06, want[i] - s.key));
    s.was = want[i]; stickPad(s, g, i, dt);
    let v = s.id !== null ? s.v : s.key || s.pad;
    if (turn && !pull && s.id === null) { const slow = i === (turn > 0 ? 1 : 0); if (want[0] || want[1]) v = slow ? v * -0.1 : v; else v = slow ? -0.8 : 0.8; }
    return v;
  });
  if (pull) { const k = (side[0].key + side[1].key) / 2; out[0] = max(-1, min(-0.2, k + turn * 0.3)); out[1] = max(-1, min(-0.2, k - turn * 0.3)); }
  twin.draw?.();
  return { steer: 0, throttle: 0, drift: false, left: false, right: false, direct: false, twin: [...out, side[0].f, side[1].f, side[0].n, side[1].n] };
}
// A gamepad stick can't be let go of, only seen to spring back. While it races for the middle, keep what it had until we know.
function stickPad(s, g, i, dt) {
  if (!g) { s.pad = 0; s.log = []; return; }
  const raw = -(g.axes[i ? 3 : 1] || 0), v = abs(raw) < 0.14 ? 0 : sign(raw) * min(1, (abs(raw) - 0.14) / 0.8), same = v * s.pad >= 0, held = [4, 6].some((k) => g.buttons[k + i]?.pressed);
  // LB and LT flip the left side, RB and RT the right, with the stick still where it is. Pulled back, that stick then rests until it has been home
  if (held && !s.bump) { const from = least(); letGo(s, abs(s.pad) >= from ? s.pad : 1, from); s.rest = s.pad < 0; s.pad = s.rest ? 0 : v; s.padT = 0; s.home = false; s.log = []; } s.bump = held;
  if (s.rest) { s.pad = 0; if (v < 0) return; s.rest = false; }
  for (const q of s.log) q.t += dt; s.log = s.log.filter((q) => q.t < 0.25); s.log.push({ v, t: 0 });
  if (abs(v) >= abs(s.pad) - 0.04 && same) { s.pad = v; s.padT = 0; s.home = false; return; }
  s.padT += dt;
  if (s.home || abs(v) < 0.2 || !same) { // home, or past it: quick was a flick, unless it carries on to the other side. One more look settles that
    const d = sign(s.pad), top = max(...s.log.map((q) => q.v * d)), left = min(...s.log.filter((q) => q.v * d >= top * 0.7).map((q) => q.t)); // how long since it was properly pushed
    const from = least(), quick = (s.home || left <= EASE + dt * 1.5) && top >= from && abs(v) < 0.45; if (quick && !s.home) { s.home = true; return; }
    if (quick) { letGo(s, d * top, from); s.pad = 0; s.log = []; } else s.pad = v; s.padT = 0; s.home = false;
  } else if (s.padT > EASE) { s.pad = v; s.padT = 0; } // slow: just easing off
}
