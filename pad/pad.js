// A game controller (Xbox and alike), the same way in every game: which one is in use, menus you can work with it,
// Start to pause, rumble, and keeping the phone's screen on, since nobody is touching it.
// Games call gamepad() once a frame. The menu part runs by itself on every page that loads this file.
const { abs, hypot, min, max, sign } = Math, here = typeof document !== 'undefined', now = () => performance.now();
const A = 0, B = 1, START = 9, UP = 12, DOWN = 13, LEFT = 14, RIGHT = 15, FIRST = 0.36, NEXT = 0.13; // FIRST, NEXT: seconds before a held direction repeats, and between repeats
let raw = null, slot = -1, seen = null;
const hush = new Set(); // buttons still down from the screen before: they do nothing until they come up, so picking Play never flips the car

// a stick with the wobbly middle cut out, starting again from nothing at its edge
export function steady(x, y, dead = 0.18, full = 0.95) { const l = hypot(x, y); if (l <= dead) return { x: 0, y: 0, l: 0 }; const n = min(1, (l - dead) / (full - dead)); return { x: x / l * n, y: y / l * n, l: n }; }

export function gamepad() {
  let all = []; try { all = [...(navigator.getGamepads?.() || [])].filter((g) => g && g.connected !== false && g.buttons.length > 9 && g.axes.length > 1); } catch { /* not allowed here */ }
  if (all.some((g) => g.mapping === 'standard')) all = all.filter((g) => g.mapping === 'standard'); // some phones list odd parts of themselves as controllers
  const busy = (g) => g.buttons.some((b) => b.pressed); raw = all.find((g) => g.index === slot); if (!raw || !busy(raw)) raw = all.find(busy) || raw || all[0] || null; slot = raw ? raw.index : -1;
  const view = here ? document.body.dataset.view : ''; if (!raw) { hush.clear(); seen = view; return null; }
  if (view !== seen) { if (seen !== null) for (let i = 0; i < 6; i++) if (raw.buttons[i].pressed) hush.add(i); seen = view; }
  for (const i of hush) if (!raw.buttons[i].pressed) hush.delete(i);
  const buttons = Array.from({ length: max(17, raw.buttons.length) }, (_, i) => { const b = raw.buttons[i]; return !b || hush.has(i) ? { pressed: false, value: 0 } : { pressed: b.pressed || b.value > 0.4, value: b.value > 0.05 ? b.value : 0 }; });
  const axes = [0, 1, 2, 3].map((i) => raw.axes[i] || 0), dx = +buttons[RIGHT].pressed - +buttons[LEFT].pressed, dy = +buttons[UP].pressed - +buttons[DOWN].pressed;
  return { axes, buttons, move: dx || dy ? steady(dx, dy) : steady(axes[0], -axes[1]), look: steady(axes[2], -axes[3]), active: busy(raw) || buttons[6].pressed || buttons[7].pressed || axes.some((a) => abs(a) > 0.45) }; // move and look: left and right stick, up is plus. The D-pad moves as well
}

// Left stick and triggers for the games you steer. Triggers: the stick only steers. Never touched a trigger: pushing the stick drives, like the thumb stick on a phone.
export function drive(g, s, dt, aiming) { // s: what it remembers between frames
  const go = g.buttons[7].value - g.buttons[6].value, m = g.move, pulled = max(g.buttons[7].value, g.buttons[6].value) > 0.08;
  if (pulled) { s.trig = true; s.up = 0; } else if (s.trig && !aiming && m.y > 0.8) { if ((s.up += dt) > 0.3) s.trig = false; } else s.up = 0;
  if (!aiming) s.ready = false; else if (s.trig || abs(m.y) < 0.3) s.ready = true; // still pushing up to drive as you start to aim: that isn't aiming yet
  const steer = sign(m.x) * min(1, abs(m.x) ** 1.5), aim = aiming && s.ready && abs(m.y) > 0.4 && abs(m.y) > abs(m.x) ? m.y : 0;
  if (s.trig) return { steer, throttle: go, aim };
  return { steer, throttle: s.ready ? 0 : m.y < -0.35 && abs(m.x) < -m.y * 1.2 ? -1 : min(1, m.l * 1.15), aim };
}

// a knock you can feel: in the controller if you are holding one, otherwise in the phone
export function buzz(ms) {
  try { if (!on) { navigator.vibrate?.(ms); return; } const k = min(1, ms / 60); raw?.vibrationActuator?.playEffect?.('dual-rumble', { startDelay: 0, duration: max(70, ms * 3.5), strongMagnitude: k * 0.8, weakMagnitude: 0.25 + k * 0.5 })?.catch?.(() => {}); } catch { /* can't rumble */ }
}

// ── menus ──
let on = false, used = 0, was = [], dir = '', dirT = 0, spot = null, scr = null, at = null, view0 = '', openT = 0, last = 0, goneT = 0, lock = null, lockT = -1e9, extra = null, ring, tip, tipAt = '';
const spots = {}, born = here ? now() : 0;
export const padKeys = (f) => { extra = f; }; // a page's own use for a menu button: f(name, element) returns true if it dealt with it, and f('tip') may give words for the corner
const screen = () => document.querySelector('main[data-screen]:not([hidden])');
const shown = (e) => { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; const c = getComputedStyle(e); return c.visibility !== 'hidden' && c.pointerEvents !== 'none'; };
const things = (s) => [...s.querySelectorAll('button,a[href],label,input:not([type=checkbox])')].filter((e) => (e.localName !== 'label' || e.querySelector('[type=checkbox]')) && !e.disabled && shown(e));
const first = (s) => { const l = things(s), old = spots[s.dataset.screen]; const go = l.find((e) => e.matches('.go')); return l.includes(old) ? old : go && inView(go) ? go : l.find(inView) || go || l[0] || null; };
const scroller = (s) => [s, ...s.children].find((e) => e.scrollHeight > e.clientHeight + 6 && /auto|scroll/.test(getComputedStyle(e).overflowY));
const inView = (e) => { const r = e.getBoundingClientRect(); return r.top > -2 && r.bottom < innerHeight + 2; };

// the nearest thing that way. Boxes are plain { l, r, t, b }
export function nearest(from, list, d) {
  const side = d === 'left' || d === 'right', back = d === 'left' || d === 'up'; let best = -1, low = Infinity;
  list.forEach((q, i) => {
    const gap = side ? (back ? from.l - q.r : q.l - from.r) : back ? from.t - q.b : q.t - from.b, size = side ? min(from.r - from.l, q.r - q.l) : min(from.b - from.t, q.b - q.t); if (gap < -size / 2) return;
    const off = side ? max(0, q.t - from.b, from.t - q.b) : max(0, q.l - from.r, from.l - q.r), mid = side ? abs(q.t + q.b - from.t - from.b) / 2 : abs(q.l + q.r - from.l - from.r) / 2;
    if (side && min(from.b, q.b) - max(from.t, q.t) < min(from.b - from.t, q.b - q.t) * 0.3) return; // left and right stay on the row
    const score = max(0, gap) * (side ? 1 : 3) + off + mid * 0.1; if (score < low) { low = score; best = i; }
  });
  return best;
}
function step(d) {
  if (extra?.(d, spot)) return; if (!spot) return; const l = things(scr).filter((e) => e !== spot), box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; }, e = l[nearest(box(spot), l.map(box), d)];
  if (d === 'left' || d === 'right') { if (e) pick(e); return; }
  const s = scroller(scr), up = d === 'up', room = s && (up ? s.scrollTop > 2 : s.scrollTop < s.scrollHeight - s.clientHeight - 2), roll = () => s.scrollBy({ top: innerHeight * (up ? -0.5 : 0.5), behavior: 'smooth' });
  if (!inView(spot)) { const l2 = l.filter(inView); if (l2.length) pick(up ? l2.at(-1) : l2[0]); else if (room) roll(); return; } // you have scrolled away from it: take what you can see
  const far = e ? (up ? -e.getBoundingClientRect().top : e.getBoundingClientRect().bottom - innerHeight) : 0; if (e && far < innerHeight * 0.6) { pick(e); e.scrollIntoView({ block: 'nearest' }); } else if (room) roll();
}
export const pick = (e) => { spot = e; spots[scr.dataset.screen] = e; };
const back = () => scr.querySelector('[data-do=resume]') || scr.querySelector('[data-do=back]') || scr.querySelector('[data-back],a[href="../index.html"]') || (scr.dataset.screen !== 'menu' && scr.querySelector('[data-do=menu]'));
function press(i) {
  const early = now() - openT < (scr?.dataset.screen === 'over' ? 900 : 120); // still mashing as the buzzer goes: that isn't a rematch
  if (i === START) { if (scr && early) return; if (scr) (scr.querySelector('[data-do=resume]') || scr.querySelector('.go'))?.click(); else pauseButton()?.click(); return; }
  if (!scr && i === A) document.querySelector('#watching:not([hidden])')?.click(); // online, with no car: watch the next one
  if (!scr || early) return;
  if (i === A) { if (!extra?.('a', spot) && spot) { if (spot.matches('input')) spot.focus(); else spot.click(); } } else if (!extra?.('b', spot)) { const e = back(); if (e) e.click(); }
}
const pauseButton = () => document.querySelector('section[data-screen]:not([hidden]) [data-do=pause]');
const remember = (v) => { try { if (v) sessionStorage.setItem('rcbl-pad', 1); else sessionStorage.removeItem('rcbl-pad'); } catch { /* private window */ } };
function use(v) { if (v) used = now(); if (on === v) return; on = v; remember(v); if (v) { document.body.dataset.input = 'pad'; dispatchEvent(new Event('padused')); } }

function mark() { // the ring round what A will press, and the words in the corner
  const show = on && scr && spot; ring.hidden = !show; tip.hidden = !on || !scr || scroller(scr)?.scrollTop > 8; // out of the way once you scroll
  if (show) { const r = spot.getBoundingClientRect(); at = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; ring.style.transform = `translate(${r.left - 5}px,${r.top - 5}px)`; ring.style.width = r.width + 10 + 'px'; ring.style.height = r.height + 10 + 'px'; ring.style.borderRadius = min(14, (parseFloat(getComputedStyle(spot).borderRadius) || 0) + 5) + 'px'; }
  if (tip.hidden) return; const mute = navigator.userActivation && !navigator.userActivation.hasBeenActive && parent === window && document.querySelector('[data-set=sound]')?.checked !== false; // browsers keep a page silent until the screen itself is touched
  const t = extra?.('tip', spot) || `<b>A</b> Select${back() ? ' <b>B</b> Back' : ''}${mute ? '<i>Tap the screen once for sound</i>' : ''}`; if (tip.dataset.t !== t) { tip.dataset.t = t; tip.innerHTML = t; }
  const key = [t.length, scr.dataset.screen, innerWidth, innerHeight].join(); if (key !== tipAt && now() - openT > 60) { tipAt = key; place(); }
}
function place() { // the words go in the corner with the most room
  const l = [...things(scr), ...scr.querySelectorAll('h1,h2,h1 i,p,li,table')].map((e) => e.getBoundingClientRect()); let best = '', low = Infinity;
  for (const c of ['tr', 'br', 'tc', 'tl', 'bl', 'bc']) { tip.dataset.at = c; const r = tip.getBoundingClientRect(); let n = 0; for (const q of l) n += max(0, min(r.right, q.right) - max(r.left, q.left)) * max(0, min(r.bottom, q.bottom) - max(r.top, q.top)); if (n < low) { low = n; best = c; } }
  tip.dataset.at = best;
}
async function awake() { // nothing touches the screen, so ask it to stay on. Not for ever: only while the controller is in use
  const want = on && !document.hidden && now() - used < 240000; try { if (want && (!lock || lock.released)) lock = await navigator.wakeLock?.request('screen'); else if (!want && lock && !lock.released) await lock.release(); } catch { /* not allowed yet */ }
}
function menus(t) {
  requestAnimationFrame(menus); const dt = min(0.1, max(0, (t - last) / 1000 || 0)); last = t; const g = gamepad(), v = document.body.dataset.view; scr = screen();
  if (v !== view0) { openT = now(); if (scr && scr.dataset.screen !== 'menu') delete spots[scr.dataset.screen]; view0 = v; spot = at = null; }
  if (scr && spot && !scr.contains(spot) && at) { const l = things(scr), near = (e) => { const r = e.getBoundingClientRect(); return hypot(r.left + r.width / 2 - at.x, r.top + r.height / 2 - at.y); }; spot = l.length ? l.reduce((a, b) => near(b) < near(a) ? b : a) : null; } // drawn again by the page: the one in its place
  if (scr && (!spot || !shown(spot))) spot = first(scr); if (now() - lockT > 4000) { lockT = now(); awake(); }
  if (!g) { if (on && was.length && (goneT += dt) > 0.5) { was = []; if (!scr && !document.body.hasAttribute('data-net')) pauseButton()?.click(); } return mark(); } // it ran out of battery, or switched off: hold the game
  goneT = 0; const down = g.buttons.map((b) => b.pressed), lit = on; if (!was.length) was = now() - born < 600 ? down : []; // held since the page before
  if (g.active) use(true);
  if (lit || !scr) { for (const i of [A, B, START]) if (down[i] && !was[i]) { press(i); break; } } was = down; // the very first press only shows the ring
  if (scr === screen() && scr) {
    const m = g.move, d = m.l < 0.55 ? '' : abs(m.x) > abs(m.y) ? (m.x > 0 ? 'right' : 'left') : m.y > 0 ? 'up' : 'down';
    if (d !== dir) { dir = d; dirT = FIRST; if (d && lit) step(d); } else if (d && (dirT -= dt) <= 0) { dirT = NEXT; step(d); }
    if (g.look.y) scroller(scr)?.scrollBy(0, -g.look.y * 900 * dt);
  } else dir = '';
  mark();
}
if (here && typeof requestAnimationFrame === 'function' && document.head?.append) {
  const css = document.createElement('style'); css.textContent = `#padring{position:fixed;z-index:60;left:0;top:0;box-sizing:border-box;pointer-events:none;border:4px solid #fff;box-shadow:0 0 0 3px #10122cd9,inset 0 0 0 2px #10122cd9}
main :is(button,a,label,input){scroll-margin:14px}
#padtip{position:fixed;z-index:61;padding:5px 12px;border-radius:16px;background:#10122ce6;color:#fff;font:600 16px/1.3 Barlow,sans-serif;pointer-events:none}
#padtip b{display:inline-block;min-width:21px;margin-left:5px;border-radius:50%;background:#fff;color:#10122c;text-align:center;font:inherit}#padtip b:first-child{margin-left:0}#padtip i{display:block;font-style:normal;text-align:center}[data-at^=t]{top:calc(8px + env(safe-area-inset-top,0px))}[data-at^=b]{bottom:calc(8px + env(safe-area-inset-bottom,0px))}[data-at$=r]{right:calc(10px + env(safe-area-inset-right,0px))}[data-at$=l]{left:calc(10px + env(safe-area-inset-left,0px))}[data-at$=c]{left:50%;transform:translateX(-50%)}#padring[hidden],#padtip[hidden]{display:none!important}`;
  document.head.append(css); ring = document.createElement('i'); tip = document.createElement('p'); ring.id = 'padring'; tip.id = 'padtip'; ring.hidden = tip.hidden = true; tip.style.margin = 0; document.body.append(ring, tip);
  try { if (sessionStorage.getItem('rcbl-pad')) use(true); } catch { /* private window */ }
  addEventListener('pointerdown', (e) => { lockT = -1e9; if (e.target.closest?.('main') && e.target.closest('button,a,label,input') || !screen()) use(false); }, true); // a finger on a button: back to touch. A tap anywhere else is only for the sound
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && (abs(e.movementX) + abs(e.movementY)) > 3) use(false); });
  document.addEventListener('visibilitychange', () => { lockT = -1e9; }); requestAnimationFrame(menus);
}
