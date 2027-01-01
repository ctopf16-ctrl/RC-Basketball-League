// The dunk games: Jump Slam (the car jumps by itself), Ramp Slam (kickers on the court) and Alley-Oop (Jump Slam with a pass and a lob for your team-mates).
// Everything they add to the match in sim.js. The numbers are in config.js, under DUNK, JUMP, RAMPS and OOP.
// The jump on defence, with its short hops to the side (HOP), is in Pop Shot as well.
import { DUNK, JUMP, RAMPS, OOP, HOP, POPSHOT, FLIP, CAR, BALL, WORLD, THROW, COURT, HOOP } from './config.js';
import { HOOPS, shell, inHoop, flat, clamp, steerToward, high } from './sim.js';
import { rise, along, onKick } from '../courts/roof.js';

const { abs, min, max, hypot, sin, cos, sqrt, sign, PI } = Math, G = WORLD.gravity, lerp = (a, b, t) => a + (b - a) * t;

// What each car keeps. squat: 0 to 1 while you hold for a jump (0: not). leap: seconds since it went up for a block. tricks: flips in the air since it took off. hop: up by its own jump, which has its own gravity
// from: how far from the hoop it took off. slam: seconds into a slam, or -1. show: seconds since the last one started, for the camera. oop: points a lob it caught is worth. up: in the air after the jump on defence. push: the stick is pushed, so there it flips instead. moves: short hops since it left the ground, sx, sz: the speed of the one it is in
export const fresh = () => ({ squat: 0, wait: 0, leap: 9, tricks: 0, hop: false, from: 0, slam: -1, soon: 0, time: 0, x: 0, y: 0, z: 0, show: 9, oop: 0, up: false, push: false, moves: 0, sx: 0, sz: 0 });

// how a car jumps in this game, and how hard this one is pulled down right now
export const hopOf = (m) => m.shot === 'oop' ? OOP.hop : JUMP;
export const pull = (c) => c.dunk?.hop || G;

// ── the ramps ──
// Both ends have the same ones. x, z: the edge you fly off. dx, dz: the way you go. They curve up to it, and slope down again behind. lay() in courts/roof.js puts them round the hoops.
export const ramps = COURT.slams;
export { rise };
// the same as shell() in sim.js, for the ramps: changes `out` if one of them is nearer than what is in there
export function onRamp(p, out) { for (const r of ramps) onKick(r, p, out); }

// ── the slam ──
export const inReach = (m, c) => { const h = HOOPS[c.team]; return !c.grounded && c.stun <= 0 && c.p.y > DUNK.low && flat(c.p, h) < DUNK.reach && !(c.p.y < HOOP.y + 0.5 && inHoop(c.p.x, c.p.z, -1.5)); };
// is it going to be, in a moment?
const soon = (m, c) => { for (let t = 0.04; t <= DUNK.early; t += 0.04) if (inReach(m, { ...c, p: { x: c.p.x + c.v.x * t, y: c.p.y + c.v.y * t - pull(c) * t * t / 2, z: c.p.z + c.v.z * t } })) return true; return false; };
export const worth = (c) => (c.dunk.oop || (c.dunk.from > THROW.threeLine ? 3 : 2)) + min(DUNK.most, c.dunk.tricks);

function slam(m, c) {
  const d = c.dunk, h = HOOPS[c.team], F = c.flip, D = flat(c.p, h); Object.assign(d, { slam: 0, show: 0, time: DUNK.time + D / DUNK.speed, x: c.p.x, y: c.p.y, z: c.p.z });
  // half a flip, nose over: it ends the other way up with the ball under it, facing back down the court. (The car is the same both ways up.)
  Object.assign(F, { t: 0, side: 0, back: true, shot: true, hit: true, chain: 0, buf: 0, turn: 0, leap: 0 }); for (const v of [c.f, c.prev.f]) { v.x *= -1; v.y *= -1; v.z *= -1; } c.w = 0;
  c.stats.shots++; m.whipFor(c); m.emit('slam', { car: c, pts: worth(c) });
}
// moves the car over the rim, then lets it drop through. True while it is being moved
export function fly(m, c, dt) {
  const d = c.dunk; d.leap += dt; d.show += dt; d.wait = max(0, d.wait - dt); if ((d.sx || d.sz) && c.flip.t >= FLIP.time) still(c);
  if (d.soon > 0) { d.soon -= dt; if (c.grounded && d.soon <= 0 && c.stun <= 0 && m.ball.oop?.by.team === c.team) goUp(m, c, 0); }
  if ((d.oop || d.soon > 0) && d.slam < 0 && m.ball.holder === c && m.phase === 'play' && (inReach(m, c) || (d.oop && !c.grounded && gets(c, c.p, c.v, 0)))) slam(m, c); if (d.slam < 0) return false;
  if (c.stun > 0) { d.slam = -1; return false; }
  d.slam += dt; const h = HOOPS[c.team], k = min(1, d.slam / d.time); if (d.slam - dt >= d.time) { if (d.slam > 1.2) d.slam = -1; return false; }
  const s = k * k * (3 - 2 * k), x = lerp(d.x, h.x, s), z = lerp(d.z, h.z, s), y = lerp(d.y, HOOP.y + DUNK.over, s) + DUNK.arc * sin(k * PI);
  if (k < 1) { c.v.x = (x - c.p.x) / dt; c.v.y = (y - c.p.y) / dt; c.v.z = (z - c.p.z) / dt; } else { c.v.x = c.v.z = 0; c.v.y = -DUNK.drive; }
  c.p.x = x; c.p.y = y; c.p.z = z; c.grounded = false; c.speed = 0;
  // level out, tail to the hoop
  const e = 1 - Math.exp(-16 * dt), l = hypot(d.x - h.x, d.z - h.z) || 1, a = l > 1.5 ? [(d.x - h.x) / l, (d.z - h.z) / l] : [h.nx, h.nz]; c.u.x -= c.u.x * e; c.u.z -= c.u.z * e; c.u.y += (1 - c.u.y) * e;
  if (c.f.x * a[0] + c.f.z * a[1] < -0.9) { c.f.x += a[1] * 0.3; c.f.z -= a[0] * 0.3; } c.f.x += (a[0] - c.f.x) * e; c.f.z += (a[1] - c.f.z) * e; c.f.y -= c.f.y * e; const n = hypot(c.f.x, c.f.y, c.f.z) || 1; c.f.x /= n; c.f.y /= n; c.f.z /= n;
  return true;
}
// where the ball is meanwhile: fixed to the roof, so it goes over the top and ends up underneath
export function swing(c, p) {
  const k = min(1, c.dunk.slam / (c.dunk.time + 0.04)), a = PI * k * k * (3 - 2 * k), r = 0.7 + BALL.radius; for (const n of ['x', 'y', 'z']) p[n] = c.p[n] + (c.u[n] * cos(a) - c.f[n] * sin(a)) * r;
}
// leaving the ground, and coming back to it
export function leave(m, c, ground) {
  const d = c.dunk; if (ground) { d.hop = false; d.up = false; d.moves = d.sx = d.sz = 0; if (d.slam < 0 || d.slam > d.time) d.slam = -1; if (!c.grounded || d.tricks) { d.tricks = 0; d.oop = 0; } if (d.leap > 0.15) d.leap = 9; } else if (c.grounded) { d.from = flat(c.p, HOOPS[c.team]); d.tricks = 0; }
}

// ── jumping ──
const hops = (m) => m.shot === 'jump' || m.shot === 'oop';
function jump(m, c, v, carry, hop = false, type = 'jump') { // hop: the gravity this jump has, if not the ordinary one
  const d = c.dunk, w = c.u.y > 0.9 ? { x: 0, y: 1, z: 0 } : { x: c.u.x, y: c.u.y + 1, z: c.u.z }, l = hypot(w.x, w.y, w.z);
  d.from = flat(c.p, HOOPS[c.team]); d.tricks = 0; d.squat = 0; d.hop = hop; c.v.x = c.v.x * carry + w.x / l * v; c.v.z = c.v.z * carry + w.z / l * v; c.v.y = max(0, c.v.y) * 0.4 + w.y / l * v; c.p.y += 0.12; c.grounded = false; c.flip.buf = 0;
  m.emit(type, { car: c, power: v });
}
const both = (inp) => !!(inp.left && inp.right);
// On the ground with the ball: hold both to squat, let go to jump. edge: something was pressed just now
export function hold(m, c, inp, edge, dt) {
  const d = c.dunk, J = hopOf(m); if (!hops(m)) return; if (m.ball.holder !== c || c.stun > 0) { d.squat = 0; return; }
  const passing = m.shot === 'jump' && m.size > 1 && !m.practice && (inp.pass || inp.throttle < -0.3);
  if (edge && both(inp) && !d.squat && !passing && m.ball.holdT > 0.12 && (c.grounded || high(c.p) < 2.6) && c.flip.t > FLIP.time * 0.7) { d.squat = 0.01; c.flip.buf = 0; }
  if (!d.squat) return; c.flip.buf = 0;
  if (both(inp)) d.squat = min(1, d.squat + dt / J.squat); else if (c.grounded || high(c.p) < 2.6) jump(m, c, lerp(J.low, J.high, d.squat), J.carry, J.gravity); else d.squat = 0;
}

// ── the button ──
const threat = (m, c) => { // a rival in the air with the ball, or their lob: who, or null
  const b = m.ball, h = b.holder; if (h && h.team !== c.team && !h.grounded && (high(h.p) > 3.2 || h.dunk.slam >= 0)) return h; return b.oop && b.oop.by.team !== c.team && b.p.y > 4 ? b : null;
};
// Alley-Oop and Pop Shot: whose ball is it? The team that has it, or whose pass, lob or shot is on its way. null: anybody's, also when it got away from them
const theirs = (m) => { const b = m.ball, q = b.lastPass, h = b.holder || b.pop || b.oop?.by || b.shot?.by; return h ? h.team : q && b.last === q.from && b.freeT < 1.2 ? q.from.team : null; };
export const springs = (m) => m.shot === 'oop' || m.shot === 'pop';
export const guards = (m, c) => { if (!springs(m)) return false; const t = theirs(m); return t !== null && t !== c.team; }; // on defence the middle button jumps, unless the stick is pushed
export const pushes = (inp) => max(abs(inp.throttle), abs(inp.steer)) > HOP.push;
const rising = (c) => c.dunk.up && !c.grounded && c.dunk.leap < HOP.swat; // up by that jump
export const reaching = (c) => c.dunk.leap < 0.7 || rising(c); // up for a block, one way or the other
// ...and is there something up there to block? With that jump, a rival who is still on the floor keeps the ball
export const upThere = (m, c) => { const b = m.ball, h = b.holder; return !rising(c) || (h ? h.dunk.slam >= 0 || (!h.grounded && high(h.p) > 2.4) : !!b.oop || !!b.pop || (!!b.shot && b.shot.by.team !== c.team)); };
export const near = (m, h) => h?.dunk.slam >= 0 ? DUNK.late : m.dunks ? DUNK.swat : POPSHOT.block; // how close it has to get to the ball
export const canBlock = (m, c) => { const t = threat(m, c); return !!t && !(c.dunk.up && !c.grounded) && flat(m.ball.p, c.p) < DUNK.leap && c.stun <= 0 && high(c.p) < 8; };
export function press(m, c, side, inp) {
  const b = m.ball, d = c.dunk, F = c.flip, air = !c.grounded && high(c.p) > 2.4;
  if (b.holder === c) {
    if (d.slam >= 0) { F.buf = 0; return; }
    if (side && m.shot === 'oop') { const to = give(m, c, side); if (to !== undefined) { F.buf = d.soon = 0; if (side < 0) hand(m, c, to); else lob(m, c, to); return; } } // on the ground or up in the air
    if (air) { if (inReach(m, c)) slam(m, c); else if (d.soon > 0) return; else if (soon(m, c)) d.soon = DUNK.early + 0.05; else trick(m, c, side); return; }
    if (d.wait > 0) return; // a chaser has to be able to catch you
    if (side === 0 && m.size > 1 && !m.practice && (inp.pass || inp.throttle < -0.3)) { F.buf = 0; m.pass(c); return; }
    if (side === 0 && hops(m)) { F.buf = 0; return; }
    const was = hypot(c.v.x, c.v.y, c.v.z); m.startFlip(c, side, side ? 0 : inp.throttle); F.hit = true; F.chain = 0; d.wait = DUNK.dodge; // the same flip as always, but not as fast
    const now = hypot(c.v.x, c.v.y, c.v.z), top = max(was, side ? CAR.maxSpeed : m.ramps ? RAMPS.top : DUNK.top); if (now > top) for (const k of ['x', 'y', 'z']) c.v[k] *= top / now; return;
  }
  if (b.oop?.by.team === c.team) { if (c.grounded) { if (d.soon > 0) return; if (!c.bot && meets(m, c) < 0) for (let w = 0.04; w <= OOP.early; w += 0.04) if (meets(m, c, undefined, w) >= 0) { d.soon = w; F.buf = 0; return; } goUp(m, c, side); } else if (air) trick(m, c, side); return; }
  if (defend(m, c, side, inp)) return;
  if (m.shot !== 'oop' && canBlock(m, c)) { leap(m, c, side); return; }
  m.startFlip(c, side, inp.throttle);
}
const goUp = (m, c, side) => { const q = climb(m, c); m.startFlip(c, side, 0, true); c.flip.t = 9; c.dunk.soon = 0; jump(m, c, OOP.jump, OOP.carry); if (q) { c.v.x = q.x; c.v.z = q.z; } }; // up for the lob, leaning toward it
function trick(m, c, side) { m.startFlip(c, side, 0, true); c.flip.hit = true; c.v.y -= DUNK.cost; c.dunk.tricks++; m.emit('trick', { car: c, n: min(DUNK.most, c.dunk.tricks) }); }

// ── going up for a block ──
// Alley-Oop and Pop Shot, without the ball: what the button does instead of an ordinary flip. True if it did something, or has to wait
export function defend(m, c, side, inp) {
  if (!springs(m)) return false; if (!c.grounded && (c.dunk.up || high(c.p) > 2.4)) { shift(m, c, side, inp); return true; } // there is no second jump
  if (side || c.dunk.push || !guards(m, c)) return false; spring(m, c); return true;
}
// Up in the air: a short hop to one side, forward or back, to get in front of the ball. The nose stays where it was. The stick held well over to a side is as good as the button on that side
function shift(m, c, side, inp) {
  const d = c.dunk, F = c.flip; if (d.moves >= HOP.most) return; if (!side && abs(inp.steer) > 0.75) side = sign(inp.steer);
  const back = !side && inp.throttle < -0.3, l = hypot(c.f.x, c.f.z) || 1, k = HOP.shift / l * (back ? -1 : 1); still(c); m.startFlip(c, side, 0, true); Object.assign(F, { turn: 0, hop: true, rev: back });
  d.moves++; d.sx = side ? -c.f.z * k * side : c.f.x * k; d.sz = side ? c.f.x * k * side : c.f.z * k; c.v.x += d.sx; c.v.z += d.sz;
}
function still(c) { const d = c.dunk; c.v.x -= d.sx; c.v.z -= d.sz; d.sx = d.sz = 0; } // the hop is over: on as before
// Pop Shot: jumping straight up right now, would this car get to their ball? The seconds until it does, or -1
export function swats(m, c, close = POPSHOT.block - 0.7) {
  const b = m.ball, h = b.pop, by = h || b.shot?.by; if (!by || by.team === c.team || c.stun > 0) return -1;
  for (let t = 0.08; t < 0.95; t += 0.06) {
    const x = h ? h.p.x + h.v.x * t : b.p.x + b.v.x * t, z = h ? h.p.z + h.v.z * t : b.p.z + b.v.z * t, y = b.p.y + b.v.y * t - (h ? POPSHOT.gravity : BALL.gravity) * t * t / 2; if (h && y < h.p.y + 2) return -1;
    if (hypot(x - c.p.x - c.v.x * HOP.carry * t, y - c.p.y - HOP.jump * t + HOP.gravity * t * t / 2, z - c.p.z - c.v.z * HOP.carry * t) < close) return t;
  }
  return -1;
}
// The jump on defence: high, straight up and with no flip in it. In Alley-Oop, with something to block up there, it goes to the ball
export function spring(m, c) {
  const J = HOP; if (m.dunks && canBlock(m, c)) leap(m, c, 0); else { m.startFlip(c, 0, 0, true); jump(m, c, J.jump, J.carry, J.gravity); }
  c.flip.t = 9; Object.assign(c.dunk, { soon: 0, leap: 0, up: true });
}
function leap(m, c, side) { // up to where they will be
  const b = m.ball, h = b.holder, T = DUNK.leapTime, q = h || b, g = h ? pull(h) : OOP.gravity, goal = h && h.dunk.slam >= 0 ? HOOPS[h.team] : null;
  const x = goal ? goal.x : q.p.x + q.v.x * T, z = goal ? goal.z : q.p.z + q.v.z * T, y = clamp(goal ? HOOP.y + 2 : q.p.y + q.v.y * T - g * T * T / 2, 5, 15);
  m.startFlip(c, side, 0, true); c.dunk.leap = 0; c.dunk.hop = false; c.flip.hit = false;
  let vx = (x - c.p.x) / T, vz = (z - c.p.z) / T; const l = hypot(vx, vz), k = l > DUNK.leapPush ? DUNK.leapPush / l : 1; vx *= k; vz *= k;
  c.v.x = vx; c.v.z = vz; c.v.y = (y - c.p.y) / T + G * T / 2; c.p.y += 0.12; c.grounded = false; m.emit('leap', { car: c });
}
export function swat(m, c) { // got there: the ball comes loose
  const b = m.ball, h = b.holder, s = -sign(HOOPS[1 - c.team].x); c.flip.hit = true; c.dunk.leap = 9; c.stats.blocks++;
  if (h) { m.drop(1); m.roll(h, c); } else if (b.pop) m.drop(0.6); if (m.dunks) b.oop = null; b.shot = null; b.last = c; b.lastPass = null; b.freeT = 0; m.pathT = 0; c.noCatch = 0.35;
  Object.assign(b.v, { x: s * 20 + c.v.x * 0.2, y: 10, z: (abs(b.p.z) > 3 ? sign(b.p.z) : m.rand() < 0.5 ? 1 : -1) * 10, k: 0 }); m.emit('block', { car: c });
}

// ── the pass and the alley-oop ──
const STOP = 9; // how quickly a lob stops when it gets there
const mates = (m, c) => m.cars.filter((o) => o !== c && o.team === c.team), gap = (m, o) => min(99, ...m.cars.filter((e) => e.team !== o.team).map((e) => flat(e.p, o.p)));
// how good a moment it is to lob it to this team-mate: not under the rim, not miles away, running at it, nobody on them, and more or less where you point. Lower is better
const bad = (m, c, o) => { const h = HOOPS[c.team], D = flat(o.p, h), run = (o.v.x * (h.x - o.p.x) + o.v.z * (h.z - o.p.z)) / (D || 1); return max(0, 16 - D) * 1.5 + max(0, D - 36) - run * 0.3 + max(0, 9 - gap(m, o)) + abs(steerToward(c, o.p.x - c.p.x, o.p.z - c.p.z)) * 4 + (o.stun > 0 ? 20 : 0); };
export const cutter = (m, c) => mates(m, c).map((o) => [bad(m, c, o), o]).sort((a, b) => a[0] - b[0])[0]?.[1] || null;
export const open = (m, c, o) => { const D = flat(o.p, HOOPS[c.team]); return D > 11 && D < 52 && gap(m, o) > 7 && o.stun <= 0; }; // is somebody ready for a lob?
// Who gets it, from the pass (side -1) or the lob (1). With nobody else on your side the lob is for yourself (null), and the other side is a plain roll (undefined)
const give = (m, c, side) => mates(m, c).length ? side < 0 ? m.target(c) : cutter(m, c) : side < 0 ? undefined : null;
export function hand(m, c, to) { if (!m.flipping(c)) c.flip.side = 0; m.whipFor(c); m.pass(c, to); }
function lob(m, c, to) { // up to the front of the rim, on the side they come from
  const b = m.ball, h = HOOPS[c.team], q = to || c, D = flat(q.p, h); if (D > OOP.far && to) { hand(m, c, to); return; }
  c.flip.side = 0; m.whipFor(c); m.drop(0.35); b.last = c; b.v.k = 0; c.shotT = 0;
  const l = D || 1, far = min(OOP.front, D), x = h.x + (q.p.x - h.x) / l * far, z = h.z + (q.p.z - h.z) / l * far, run = clamp((q.v.x * (h.x - q.p.x) + q.v.z * (h.z - q.p.z)) / l / CAR.maxSpeed, 0, 1), T = clamp(OOP.ready * (1 - run) + (D - OOP.front) / OOP.pace, lerp(OOP.quick, OOP.least, run), OOP.slow), three = flat(c.p, h) > THROW.threeLine;
  Object.assign(b.v, { x: (x - b.p.x) / (T + 1 / STOP), y: (OOP.high + HOOP.y - 10.5 - b.p.y) / T + OOP.gravity * T / 2, z: (z - b.p.z) / (T + 1 / STOP) }); // it slides on a little after T, and comes to rest right there
  b.oop = { by: c, to, value: three ? 3 : 2, t: 0, T, x, z }; m.emit('lob', { car: c, three, to });
}
const top = (c) => ({ x: c.p.x + c.u.x * 1.6, y: c.p.y + c.u.y * 1.6, z: c.p.z + c.u.z * 1.6 }), apart = (a, b) => hypot(a.x - b.x, a.y - b.y, a.z - b.z);
// flying like this, does it get to the rim within `far` seconds?
const gets = (c, p, v, far = 1.2) => { const h = HOOPS[c.team]; for (let t = 0; t <= far; t += 0.05) if (p.y + v.y * t - G * t * t / 2 > OOP.low && hypot(p.x + v.x * t - h.x, p.z + v.z * t - h.z) < OOP.reach) return true; return false; };
export function float(m, dt) { // the lob in the air. Whoever on that side is up there with it has it, and close to the rim it goes straight down
  const b = m.ball, o = b.oop, v = b.v; o.t += dt; v.y -= OOP.gravity * dt; if (o.t > o.T) { const k = Math.exp(-STOP * dt); v.x *= k; v.z *= k; } for (const k of ['x', 'y', 'z']) b.p[k] += v[k] * dt;
  if (m.phase !== 'play' || (b.p.y < 6 && v.y < 0)) { b.oop = null; return null; }
  const s = shell(b.p, {}); if (s.d < BALL.radius) { b.oop = null; return null; }
  if (o.t > o.T * 0.55) for (const c of m.cars) if (c.team === o.by.team && !c.grounded && c.p.y > 5 && c.stun <= 0 && apart(top(c), b.p) < OOP.catch && gets(c, c.p, c.v)) {
    const { by, value } = o, n = c.dunk.tricks, mate = by !== c; if (mate) b.lastPass = { from: by, t: m.time }; m.grab(c); b.holdT = 0.06; Object.assign(c.dunk, { oop: mate ? OOP.worth : value, tricks: n }); m.emit('meet', { car: c }); return null; // fly() slams it as soon as the rim is in reach
  }
  return null;
}
// If this car jumped for the lob right now: the seconds until it has it, or -1
// wait: ...or this many seconds from now
export function meets(m, c, close, wait) { return climb(m, c, close, wait)?.t ?? -1; }
// the same, with the speed it takes: { t, x, z }, or null. Going up from the floor the car leans up to OOP.lean toward the ball
function climb(m, c, close = OOP.catch * 0.8, wait = 0) {
  const b = m.ball, o = b.oop; if (!o || o.by.team !== c.team) return null; const up = c.grounded, vx = c.v.x * (up ? OOP.carry : 1), vz = c.v.z * (up ? OOP.carry : 1), vy = up ? OOP.jump : c.v.y;
  for (let t = 0.1; t < 1.5; t += 0.05) { const T = t + wait; if (o.t + T < o.T * 0.55) continue;
    const y = c.p.y + vy * t - G * t * t / 2, late = max(0, o.t + T - max(o.T, o.t)), go = T - late + (1 - Math.exp(-STOP * late)) / STOP; // it flies on, then stops over there
    const dx = b.p.x + b.v.x * go - c.p.x - c.v.x * wait - vx * t, dz = b.p.z + b.v.z * go - c.p.z - c.v.z * wait - vz * t, d = hypot(dx, dz), k = up && t > 0.2 && d ? min(1, OOP.lean * t / d) : 0, v = { x: vx + dx * k / t, y: vy - G * t, z: vz + dz * k / t };
    if (y > 5.5 && hypot(d * (1 - k), y + 1.6 - b.p.y - b.v.y * T + OOP.gravity * T * T / 2) < close && gets(c, { x: c.p.x + c.v.x * wait + v.x * t, y, z: c.p.z + c.v.z * wait + v.z * t }, v)) return { t, x: v.x, z: v.z }; }
  return null;
}
export const up = (m) => !!m.ball.oop || (!!m.ball.holder && !m.ball.holder.grounded && high(m.ball.holder.p) > 3); // is something on its way at the buzzer?

// ── what the screen shows ──
// The ramp this car is about to go up, or null
export function ahead(c) {
  if (abs(c.p.y - CAR.rideHeight) > 5) return null;
  for (const r of ramps) { const [u, w] = along(r, c.p), f = c.f.x * r.dx + c.f.z * r.dz, s = c.f.z * r.dx - c.f.x * r.dz; if (u < 0 && u > -r.long - 16 && f > 0.75 && abs(w - u / f * s) < r.wide / 2 + 1) return r; }
  return null;
}
// Where you would fly if you let go now (or off the ramp ahead): { points, good }, or null when there is nothing to show. good: that gets you to the rim
export function flight(m, c) {
  if (m.phase !== 'play' || !c.grounded || c.stun > 0) return null; const mine = m.ball.holder === c, p = { ...c.p }, J = hopOf(m); let v = null, g = G;
  if (mine && c.dunk.squat) { g = J.gravity; v = { x: c.v.x * J.carry, y: lerp(J.low, J.high, c.dunk.squat), z: c.v.z * J.carry }; }
  else if (m.ball.oop?.by.team === c.team) { const q = climb(m, c); v = { x: q ? q.x : c.v.x * OOP.carry, y: OOP.jump, z: q ? q.z : c.v.z * OOP.carry }; }
  else if (mine && m.ramps) { const r = ahead(c); if (!r) return null; const [u, w] = along(r, c.p), f = c.f.x * r.dx + c.f.z * r.dz, s = c.f.z * r.dx - c.f.x * r.dz, l = hypot(f, s) || 1, sp = max(0, c.speed), wide = w - u / f * s, tilt = r.tilt; Object.assign(p, { x: r.x - r.dz * wide, y: r.high + CAR.rideHeight, z: r.z + r.dx * wide }); v = { x: (r.dx * f - r.dz * s) / l * sp * cos(tilt), y: sp * sin(tilt), z: (r.dz * f + r.dx * s) / l * sp * cos(tilt) }; }
  if (!v || hypot(v.x, v.y, v.z) < 6) return null;
  const points = [], h = HOOPS[c.team], at = {}; let good = false, under = m.ramps ? -1 : 0;
  for (let t = 0; t < 1.9; t += 1 / 15) { at.x = p.x + v.x * t; at.z = p.z + v.z * t; at.y = p.y + v.y * t - g * t * t / 2; if (t && shell(at, {}).d < 0.9) break; points.push({ ...at }); if (!under && at.y > DUNK.low + 0.2) under = v.y > g * t && hypot(at.x - h.x, at.z - h.z) < 5.5 ? 1 : -1; /* up into the net from below */ if (under < 0 && at.y > DUNK.low + 0.2 && hypot(at.x - h.x, at.z - h.z) < DUNK.reach - 0.4) { good = true; if (!m.ball.oop) break; } }
  if (m.ball.oop) good = meets(m, c) >= 0; return { points, good };
}
// The word on the button, and whether now is the moment
export function button(m, c) {
  const b = m.ball, air = !c.grounded && high(c.p) > 2.4;
  if (b.holder === c) { const go = inReach(m, c); if (c.dunk.slam >= 0) return ['Slam', true]; return air ? go ? [`Slam +${worth(c)}`, true] : ['Trick', false] : hops(m) ? [c.dunk.squat ? 'Let go' : 'Jump', false] : ['Flip', false]; }
  if (b.oop?.by.team === c.team) return c.grounded ? ['Jump', meets(m, c) >= 0] : ['Trick', false];
  if (m.shot === 'oop' && (c.dunk.push || air)) return ['Flip', false]; return canBlock(m, c) ? ['Block', true] : [guards(m, c) ? 'Jump' : 'Flip', false];
}
// The same for Pop Shot, without the ball
export const word = (m, c) => c.dunk.push || (!c.grounded && high(c.p) > 2.4) || !guards(m, c) ? ['Flip', false] : swats(m, c) >= 0 ? ['Block', true] : ['Jump', false];
// The words on the two outside buttons while you have the ball, or null for the usual ones
export const sides = (m, c) => m.shot !== 'oop' || m.ball.holder !== c ? null : mates(m, c).length ? ['Pass', 'Alley-oop'] : ['Roll', 'Lob'];
// one push of the stick for a computer driver: the angle to a spot
export const toward = (c, p) => steerToward(c, p.x - c.p.x, p.z - c.p.z);
