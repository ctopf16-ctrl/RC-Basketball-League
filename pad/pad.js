// A game controller (Xbox and alike), the same way in every game: which one is in use, menus you can work with it,
// Start to pause, rumble, and keeping the phone's screen on, since nobody is touching it.
// Games say which one they are with game(), then call controller() once a frame. The menu part runs by itself on every page that loads this file.
import { GAMES, BUTTONS, OWN, all, presses, words } from './controls.js';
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

// ── what the buttons do ── see controls.js. Everybody's choice comes from controls.json; one being tried out on this device goes first
let id = 'aim', live = all({}), mine = null, keys = {}; const LIVE = new URL('controls.json', import.meta.url), store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* private window */ } return null; }, parse = (t) => { try { return JSON.parse(t); } catch { return null; } };
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const developer = () => OWN || store('rcbl-dev') === '1';
export const controls = () => ({ live, now: mine || live }); // live: what everybody has. now: what this device plays with
export function change(c) { mine = c && !same(c, live) ? all(c) : null; store('rcbl-controls', mine ? JSON.stringify(mine) : null); label(); }
export async function newest() { // look at the site for what everybody has
  try { const r = await fetch(LIVE, { cache: 'no-cache' }); if (r.ok) { live = all(await r.json()); store('rcbl-controls-live', JSON.stringify(live)); if (mine && same(mine, live)) change(null); label(); } } catch { /* offline: the last ones we saw */ } return live;
}
if (here && typeof localStorage !== 'undefined') { live = all(parse(store('rcbl-controls-live'))); if (developer()) { const m = parse(store('rcbl-controls')); if (m) mine = all(m); } newest(); }
export function game(k) { id = k; keys = {}; label(); } // which game this page is playing
export function label() { if (!here || !id || !document.querySelectorAll) return; const w = words(id, controls().now[id]); document.querySelectorAll('[data-pad]').forEach((e) => { e.textContent = w[e.dataset.pad] ?? ''; }); } // the controller's column on the how-to pages

// the value of one named button or stick direction, 0 to 1
export function value(g, i) { const n = BUTTONS.indexOf(i); if (n >= 0) return g.buttons[n].value; const s = i[0] === 'L' ? steady(g.axes[0], -g.axes[1]) : steady(g.axes[2], -g.axes[3]), v = { U: s.y, D: -s.y, L: -s.x, R: s.x }[i[1]]; return v > 0.5 ? v : 0; }
// gamepad(), with the buttons and sticks this game uses: do.name is 0 to 1, move is the driving stick and shoot the shooting one
export function controller() {
  const g = gamepad(); if (!g) { keys = {}; return null; } const c = controls().now[id]; g.do = presses(id, c, (i) => value(g, i), keys, now()); if (!c.move) return g;
  const bound = new Set(Object.keys(GAMES[id].acts).flatMap((a) => c[a].flatMap((b) => b.split('+')))), d = (n) => !bound.has(BUTTONS[n]) && g.buttons[n].pressed ? 1 : 0, dx = d(RIGHT) - d(LEFT), dy = d(UP) - d(DOWN), l = [g.axes[0], -g.axes[1]], r = [g.axes[2], -g.axes[3]];
  g.move = dx || dy ? steady(dx, dy) : steady(...(c.move === 'L' ? l : r)); g.look = steady(...(c.move === 'L' ? r : l)); g.shoot = !!c.shoot; return g;
}

// The driving stick, like the thumb stick on a phone: push it to go, to a side to turn as you go, straight back to back up.
// If somebody has put Go or Back up on a button, using that leaves the stick to steer, until it is pushed forward alone for a moment.
export function drive(g, s, dt, aiming) { // s: what it remembers between frames
  const m = g.move, go = (g.do.go || 0) - (g.do.back || 0), aims = aiming && !g.shoot; // aims: no stick for shooting, so this one aims while you hold the button
  if (max(g.do.go || 0, g.do.back || 0) > 0.08) { s.trig = true; s.up = 0; } else if (s.trig && !aims && m.y > 0.8) { if ((s.up += dt) > 0.3) s.trig = false; } else s.up = 0;
  if (!aims) s.ready = false; else if (s.trig || abs(m.y) < 0.3) s.ready = true; // still pushing up to drive as you start to aim: that isn't aiming yet
  const steer = sign(m.x) * min(1, abs(m.x) ** 1.5), aim = aims && s.ready && abs(m.y) > 0.4 && abs(m.y) > abs(m.x) ? m.y : 0;
  if (s.trig) return { steer, throttle: go, aim };
  return { steer, throttle: s.ready ? 0 : m.y < -0.35 && abs(m.x) < -m.y * 1.2 ? -1 : min(1, m.l * 1.15), aim };
}

// The shooting stick. Push it any way to raise the ball: how far you push is how far it goes, and leaning to a side bends it that way. Let go to shoot.
// Swing it straight through the middle to the other side and you keep the ball. can: you have the ball, and no button is raising it
const LET = { from: 0.3, home: 0.2, keep: 0.09, look: 0.034, least: 0.18 }; // LET.keep: the aim is from this long ago, before the stick sprang back. look: a moment to see if it stops in the middle. least: any quicker would be a pass
export function shooting(m, s, dt, can) {
  const no = (fake) => ({ on: false, aim: 0, bend: 0, fake }); s.log ??= []; if (m.l < LET.home) { s.home = true; s.fake = false; }
  if (!can) { s.on = s.home = false; s.log = []; return no(false); }
  if (!s.on) { if (!s.home || m.l < LET.from) return no(!!s.fake); s.on = true; s.home = false; s.t = s.rest = 0; s.log = []; }
  s.t += dt; for (const q of s.log) q.t += dt; s.log = s.log.filter((q) => q.t < LET.keep || q === s.log.at(-1));
  if (m.l >= LET.from) {
    if (s.log.some((q) => (q.x * m.x + q.y * m.y) / (q.l * m.l) < -0.5)) { s.on = s.home = false; s.fake = true; s.log = []; return no(true); }
    const a = Math.atan2(abs(m.x), abs(m.y)), b = min(1, max(0, a - 0.24) / 1.1); s.log.push({ ...m, t: 0, bend: sign(m.x) * b ** 1.25 }); s.rest = 0;
  } else if ((s.rest += dt) >= LET.look && s.t >= LET.least) { s.on = false; s.log = []; return no(false); }
  const top = s.rest ? s.log.reduce((p, q) => q.l > p.l ? q : p) : s.log.filter((q) => q.t < LET.keep).reduce((p, q) => q.l > p.l ? q : p); s.top = s.rest ? s.top || top : top;
  return { on: true, aim: min(1, max(0, (s.top.l - LET.from) / (0.97 - LET.from))), bend: s.top.bend, fake: false };
}

// a knock you can feel: in the controller if you are holding one, otherwise in the phone
export function buzz(ms) {
  try { if (!on) { navigator.vibrate?.(ms); return; } const k = min(1, ms / 60); raw?.vibrationActuator?.playEffect?.('dual-rumble', { startDelay: 0, duration: max(70, ms * 3.5), strongMagnitude: k * 0.8, weakMagnitude: 0.25 + k * 0.5 })?.catch?.(() => {}); } catch { /* can't rumble */ }
}

// ── menus ──
let on = false, used = 0, was = [], dir = '', dirT = 0, spot = null, scr = null, at = null, view0 = '', openT = 0, last = 0, goneT = 0, lock = null, lockT = -1e9, extra = null, ring, tip, tipAt = '';
const spots = {}, born = here ? now() : 0;
export const padKeys = (f) => { extra = f; }; // a page's own use for a menu button: f(name, element) returns true if it dealt with it, and f('tip') may give words for the corner
const screen = () => window.loader?.up ? null : document.querySelector('main[data-screen]:not([hidden])'); // nothing to press while it loads
const shown = (e) => { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; const c = getComputedStyle(e); return c.visibility !== 'hidden' && c.pointerEvents !== 'none'; };
const things = (s) => [...s.querySelectorAll('button,a[href],label,input:not([type=checkbox])')].filter((e) => (e.localName !== 'label' || e.querySelector('[type=checkbox]')) && !e.disabled && shown(e));
const first = (s) => { const l = things(s), old = spots[s.dataset.screen]; const go = l.find((e) => e.matches('.tile')) || l.find((e) => e.matches('.go')); /* a page of games starts on the first one */ return l.includes(old) ? old : go && inView(go) ? go : l.find(inView) || go || l[0] || null; };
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
// everything down right now does nothing until it comes up
export const quiet = () => { raw?.buttons.forEach((b, i) => { if (b.pressed) hush.add(i); }); };
function step(d) {
  if (extra?.(d, spot)) return; if (!spot) return; const l = things(scr).filter((e) => e !== spot), box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; }, e = l[nearest(box(spot), l.map(box), d)];
  if (d === 'left' || d === 'right') { if (e) pick(e); return; }
  const s = scroller(scr), up = d === 'up', room = s && (up ? s.scrollTop > 2 : s.scrollTop < s.scrollHeight - s.clientHeight - 2), roll = () => s.scrollBy({ top: innerHeight * (up ? -0.5 : 0.5), behavior: 'smooth' });
  if (!inView(spot)) { const l2 = l.filter(inView); if (l2.length) pick(up ? l2.at(-1) : l2[0]); else if (room) roll(); return; } // you have scrolled away from it: take what you can see
  const far = e ? (up ? -e.getBoundingClientRect().top : e.getBoundingClientRect().bottom - innerHeight) : 0; if (e && far < innerHeight * 0.6) { pick(e); e.scrollIntoView({ block: 'nearest' }); } else if (room) roll();
}
export const pick = (e) => { spot = e; spots[scr.dataset.screen] = e; };
const back = () => scr.querySelector('[data-do=resume]') || scr.querySelector('[data-do=back]') || scr.querySelector('[data-back]') || (scr.dataset.screen !== 'menu' && scr.querySelector('[data-do=menu]'));
function press(i) {
  const early = now() - openT < (scr?.dataset.screen === 'over' ? 900 : 120); // still mashing as the buzzer goes: that isn't a rematch
  if (i === START) { if ((scr && early) || extra?.('start', spot)) return; if (scr) (scr.querySelector('[data-do=resume]') || (scr.querySelector('.tile') ? spot : scr.querySelector('.go')))?.click(); else pauseButton()?.click(); return; }
  if (!scr && i === A) document.querySelector('#watching:not([hidden])')?.click(); // online, with no car: watch the next one
  if (!scr || early) return;
  if (i === A) { if (!extra?.('a', spot) && spot) { if (spot.matches('input')) spot.focus(); else spot.click(); } } else if (!extra?.('b', spot)) { const e = back(); if (e) e.click(); }
}
const pauseButton = () => document.querySelector('section[data-screen]:not([hidden]) [data-do=pause]');
const remember = (v) => { try { if (v) sessionStorage.setItem('rcbl-pad', 1); else sessionStorage.removeItem('rcbl-pad'); } catch { /* private window */ } };
function use(v) { if (v) used = now(); if (on === v) return; on = v; remember(v); document.documentElement.toggleAttribute('data-haspad', v); if (v) { document.body.dataset.input = 'pad'; dispatchEvent(new Event('padused')); } }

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
