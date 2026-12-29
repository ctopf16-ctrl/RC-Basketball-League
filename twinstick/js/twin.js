// Two sticks, one for the wheels on each side: thumbs, controller or keys. Letting go with a thumb or a key while pushing is a flick. On a controller the flicks are on buttons.
import { TWIN } from './config.js';
import { watch } from '../../pad/touch.js';
const { abs, max, min, sign } = Math;
const R = 54, DEAD = 0.08;       // thumb travel in pixels from the middle to full
const LONG = 1.4;                // Slingshot: how much further you can pull back while you aim, so small moves count for less
const ROUND = 0.6;               // seconds a controller's sticks may stay back after a flip that turns the car round, before they count as reverse

export const twin = { pulling: false, sling: false, side: [0, 1].map(() => ({ v: 0, id: null, y0: 0, far: 0, n: 0, f: 0, key: 0, was: 0, sweep: 1, pad: 0, raw: 0, bump: false, rest: 0, since: 9, aft: false, back: R })) };
const least = () => twin.sling && twin.side.every((s) => (s.id !== null ? s.v : s.key || s.pad) < -TWIN.pullFrom) ? TWIN.pullFrom : TWIN.flick; // with the ball reared up, letting go always shoots
const letGo = (s, v, from = TWIN.flick) => { if (abs(v) >= from) { s.f = max(-1, min(1, v)); s.n = (s.n + 1) % 4; } s.v = 0; };

export function listenTwin(box, onTouch) {
  const rails = [...box.children].map((el) => ({ el, rail: el.firstElementChild }));
  twin.draw = () => twin.side.forEach((s, i) => { const r = rails[i].rail, v = s.id !== null ? s.v : s.key || s.pad || 0; r.style.setProperty('--v', v < 0 && s.id !== null ? v * s.back / R : v); r.dataset.on = abs(v) >= TWIN.flick ? v < 0 && twin.sling ? 'pull' : 'go' : s.id !== null ? 'held' : ''; });
  rails.forEach(({ el, rail }, i) => {
    const s = twin.side[i];
    const move = (e) => {
      if (e.pointerId !== s.id) { if (s.id === null && e.pointerType === 'touch') begin(e); return; } const back = twin.sling ? R * LONG : R; let y = s.y0 - e.clientY;
      if (s.back !== back) { if (y < 0) { y *= back / s.back; s.y0 = e.clientY + y; } s.back = back; } // got or lost the ball mid-pull: the stick stays where it was
      if (y > R) s.y0 = e.clientY + R; else if (y < -back) s.y0 = e.clientY - back; // the stick follows a thumb that goes past its end, so turning back answers at once
      const d = max(-back, min(R, y)), v = d < 0 ? d / back : d / R; s.v = abs(v) < DEAD ? 0 : sign(v) * (abs(v) - DEAD) / (1 - DEAD);
      rail.style.top = s.y0 - el.getBoundingClientRect().top + 'px';
    };
    const begin = (e) => { // also for a finger that was here all along, but let go of by a pause
      s.id = e.pointerId; try { el.setPointerCapture(s.id); } catch {}
      const b = el.getBoundingClientRect(); s.y0 = e.clientY; s.v = 0; s.back = twin.sling ? R * LONG : R; rail.style.left = max(44, min(b.width - 44, e.clientX - b.left)) + 'px'; move(e);
    };
    const end = (e) => { if (e.pointerId !== s.id) return; if (e.type === 'pointerup') { move(e); letGo(s, s.v, least()); } else s.v = 0; s.id = null; rail.style.left = rail.style.top = ''; };
    el.addEventListener('pointerdown', (e) => {
      if (s.id !== null || (e.pointerType === 'mouse' && document.body.dataset.input !== 'touch')) return; e.preventDefault(); if (e.pointerType !== 'mouse') onTouch(); begin(e);
    });
    watch(el, (id) => end({ pointerId: id, type: 'lost' }));
    el.addEventListener('pointermove', move); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(k, end);
  });
}
export function clearTwin() { for (const s of twin.side) Object.assign(s, { v: 0, id: null, key: 0, was: 0, pad: 0, raw: 0, bump: true, rest: 0, since: 9, aft: false }); document.querySelectorAll('#twin i.rail').forEach((r) => { r.style.left = r.style.top = ''; }); }

// keys: W S for the left wheels, up and down arrows (or I K) for the right. A D or the side arrows ease one side off to turn.
const KEYS = [[['KeyW'], ['KeyS']], [['ArrowUp', 'KeyI'], ['ArrowDown', 'KeyK']]];
export function readTwin(dt, keys, g) {
  const any = (l) => l.some((k) => keys.has(k)), turn = (any(['KeyD', 'ArrowRight']) ? 1 : 0) - (any(['KeyA', 'ArrowLeft']) ? 1 : 0), soft = any(['Space', 'ShiftLeft', 'ShiftRight']), side = twin.side;
  const want = KEYS.map(([u, d]) => (any(u) ? 1 : 0) - (any(d) ? 1 : 0)), pull = twin.sling && want[0] < 0 && want[1] < 0;
  if (pull && !twin.pulling) for (const s of side) { s.key = -0.24; s.sweep = 1; } twin.pulling = pull; // both sides sweep together, whichever key was first
  const from = least(); stickPads(g, dt, from); const out = side.map((s, i) => {
    if (want[i] === 0 && s.was) { if (soft || any(KEYS[i].flat())) s.v = 0; else letGo(s, s.key, from); s.key = 0; s.sweep = 1; } // Space held, or going straight from W to S: let go gently
    if (pull) { s.key = max(-1, min(-0.2, s.key - s.sweep * dt * 0.55)); if (s.key <= -1) s.sweep = -1; else if (s.key >= -0.2) s.sweep = 1; } // held back, the pull sweeps out and in again
    else if (want[i]) s.key += max(-dt / 0.06, min(dt / 0.06, want[i] - s.key));
    s.was = want[i];
    let v = s.id !== null ? s.v : s.key || s.pad;
    if (turn && !pull && s.id === null) { const slow = i === (turn > 0 ? 1 : 0); if (want[0] || want[1]) v = slow ? v * -0.1 : v; else v = slow ? -0.8 : 0.8; }
    return v;
  });
  if (pull) { const k = (side[0].key + side[1].key) / 2; out[0] = max(-1, min(-0.2, k + turn * 0.3)); out[1] = max(-1, min(-0.2, k - turn * 0.3)); }
  twin.draw?.();
  return { steer: 0, throttle: 0, drift: false, left: false, right: false, direct: false, twin: [...out, side[0].f, side[1].f, side[0].n, side[1].n] };
}
// A controller: the sticks only turn the wheels, and letting one go is just letting it go. The flips are on buttons (LB or LT for the left
// side, RB or RT for the right, unless changed), each going the way its stick points, or forward from the middle.
function stickPads(g, dt, from) {
  const side = twin.side; if (!g) { for (const s of side) s.pad = 0; return; }
  side.forEach((s, i) => {
    const raw = -(g.axes[i ? 3 : 1] || 0), v = s.raw = abs(raw) < 0.14 ? 0 : sign(raw) * min(1, (abs(raw) - 0.14) / 0.8), held = !!g.flip?.[i], o = side[1 - i]; s.since += dt; s.rest = max(0, s.rest - dt);
    if (held && !s.bump) {
      letGo(s, abs(v) >= from ? v : 1, from); s.since = 0; s.aft = v <= -from;
      // Slingshot: this stick was aiming, so it doesn't reverse the car until it has been home. Both sides flipped back: you come out facing
      // the other way, so sticks still held back would only brake. They wait a moment while your thumbs come round
      if (twin.sling && s.aft) s.rest = Infinity; else if (s.aft && o.aft && o.since <= TWIN.pair) s.rest = o.rest = max(ROUND, o.rest); // the second button of a shot counts as part of it
    }
    s.bump = held;
  });
  for (const s of side) { if (s.raw >= 0) s.rest = 0; s.pad = s.rest ? 0 : s.raw; } // both are read before either one drives, or the first would brake for a frame
}
