// Game simulation. No rendering in here, so it also runs in Node for tests.
import { CAR, ARM, FLIP, SCOOP, THROW, FLIPSHOT, POPSHOT, TWIN, BALL, WORLD, RESTART, COURT, HOOP } from './config.js';
import { think } from './bots.js';

export const STEP = 1 / 120;
const G = WORLD.gravity, GB = BALL.gravity; // cars, ball
const { abs, max, min, sqrt, hypot, sign, atan2, sin, cos, exp, PI } = Math;
export const clamp = (v, a, b) => max(a, min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const V = (x = 0, y = 0, z = 0) => ({ x, y, z });
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
const add = (a, b, s) => { a.x += b.x * s; a.y += b.y * s; a.z += b.z * s; return a; };
const set = (a, b) => { a.x = b.x; a.y = b.y; a.z = b.z; return a; };
const norm = (a) => { const l = hypot(a.x, a.y, a.z) || 1; a.x /= l; a.y /= l; a.z /= l; return a; };
export const flat = (a, b) => hypot(a.x - b.x, a.z - b.z);

// Distance from a point to the arena shell (positive inside) and the inward normal.
// Plan view is a rounded rectangle; the wall meets the floor in a curved ramp.
export function shell(p, out) {
  const { halfL, halfW, corner, fillet, ceiling } = COURT;
  const qx = abs(p.x) - (halfL - corner), qz = abs(p.z) - (halfW - corner);
  let wx, wz, w;
  if (qx > 0 && qz > 0) { const l = hypot(qx, qz); w = corner - l; wx = -qx / l * sign(p.x); wz = -qz / l * sign(p.z); }
  else if (qx > qz) { w = corner - qx; wx = -sign(p.x); wz = 0; }
  else { w = corner - qz; wx = 0; wz = -sign(p.z); }
  const h = p.y;
  if (w < fillet && h < fillet) {
    const a = fillet - w, b = fillet - h, l = hypot(a, b) || 1;
    out.d = fillet - l; out.x = wx * a / l; out.y = b / l; out.z = wz * a / l;
  } else if (h < w) { out.d = h; out.x = 0; out.y = 1; out.z = 0; }
  else { out.d = w; out.x = wx; out.y = 0; out.z = wz; }
  if (ceiling - h < out.d) { out.d = ceiling - h; out.x = 0; out.y = -1; out.z = 0; }
  return out;
}

const sh = {};
const hoopOf = (team) => ({ x: (team === 0 ? 1 : -1) * (COURT.halfL - HOOP.aim), y: HOOP.y, z: 0 }); // the hoop a team shoots at
export const HOOPS = [hoopOf(0), hoopOf(1)];

// The hoop is a D lying flat: straight sides run S out from the wall, then a half circle of radius R.
export function inHoop(x, z, shrink = 0) {
  const a = COURT.halfL - abs(x);
  return a < HOOP.S ? abs(z) < HOOP.R - shrink : hypot(a - HOOP.S, z) < HOOP.R - shrink;
}
// Push a sphere out of the rim. Returns the impact speed if it hit.
function hitRim(p, v, r, bounce) {
  if (abs(p.y - HOOP.y) > r + 1 || abs(p.x) < COURT.halfL - HOOP.S - HOOP.R - r - 1) return 0;
  const s = sign(p.x), a = COURT.halfL - abs(p.x); let ra, rz;
  if (a < HOOP.S) { ra = a; rz = (p.z < 0 ? -1 : 1) * HOOP.R; }
  else { const l = hypot(a - HOOP.S, p.z) || 1; ra = HOOP.S + (a - HOOP.S) / l * HOOP.R; rz = p.z / l * HOOP.R; }
  const n = V(p.x - s * (COURT.halfL - ra), p.y - HOOP.y, p.z - rz), d = hypot(n.x, n.y, n.z), R = r + HOOP.tube;
  if (d >= R || d < 1e-6) return 0;
  norm(n); add(p, n, R - d);
  const vn = dot(v, n); if (vn >= 0) return 0;
  add(v, n, -vn * (1 + bounce)); return -vn;
}
// The net only lets things through downwards.
const underNet = (p, v, r) => v.y > 0 && p.y + r > HOOP.y - 2.4 && p.y < HOOP.y - 1 && inHoop(p.x, p.z);

// Bounce the ball off the shell and both hoops. Returns the loudest contact.
// v.k is side spin: it bends the flight until something is hit.
export function moveBall(p, v, dt) {
  const r = BALL.radius;
  p.x += v.x * dt; p.y += v.y * dt - 0.5 * GB * dt * dt; p.z += v.z * dt;
  v.y -= GB * dt;
  if (v.k) { const x = v.x, a = v.k * dt; v.x -= v.z * a; v.z += x * a; }
  let hit = null, power = 0;
  shell(p, sh);
  if (sh.d < r) {
    add(p, sh, r - sh.d);
    const vn = dot(v, sh);
    if (vn < 0) {
      const e = sh.y > 0.9 ? BALL.bounce : BALL.wallBounce;
      const soft = -vn < 1.2 ? 0 : e;
      add(v, sh, -vn * (1 + soft));
      const f = -vn > 1.2 ? 0.985 : exp(-BALL.roll * dt);
      v.x *= f; v.z *= f;
      hit = sh.y > 0.7 ? 'floor' : 'wall'; power = -vn;
    }
  }
  const k = hitRim(p, v, r, BALL.rimBounce); if (k) { hit = 'rim'; power = k; }
  if (underNet(p, v, r)) { v.y *= -0.3; hit = 'net'; power = 3; }
  if (hit && v.k) v.k *= hit === 'floor' ? 0 : 0.4;
  return hit && { hit, power };
}

// Steering that points a car along a world direction (bots use it).
export function steerToward(c, dx, dz) {
  const r = cross(c.f, c.u), l = hypot(dx, dz) || 1;
  // measure in the surface plane so it still works on the ramps
  const d = V(dx / l, 0, dz / l); add(d, c.u, -dot(d, c.u));
  return atan2(dot(d, r), dot(d, c.f));
}

export class Match {
  constructor({ size = 1, skill = 1, minutes = 3, practice = false, allBots = false, seed = 0, shot = 'aim', twin = false, humans = allBots ? [] : [0] } = {}) { // humans: which cars are driven by people
    // shot: 'aim' the tyres, 'flip' to throw, or 'pop' it up and hit it. twin: people drive with two sticks, one for each side
    this.rs = (seed || (Math.random() * 1e9) | 0) >>> 0; // on the match, so an online copy can carry on from the same place
    this.rand = () => { const s = this.rs = (this.rs + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    Object.assign(this, { size, skill, practice, shot, twin, clock: practice ? 0 : minutes * 60, score: [0, 0], time: 0, overtime: false, events: [], possession: null });
    this.cars = [];
    for (let t = 0; t < (practice ? 1 : 2); t++) for (let i = 0; i < (practice ? 1 : size); i++) {
      const human = humans.includes(this.cars.length);
      this.cars.push({
        id: this.cars.length, team: t, slot: i, human, bot: human ? null : { mode: '', t: 0, seed: this.rand() },
        p: V(), v: V(), f: V(1), u: V(0, 1), w: 0, grounded: true, speed: 0,
        prev: { p: V(), f: V(), u: V() }, drifting: false, stun: 0,
        noCatch: 0, safe: 0, was: false, fire: -1, aim: 0.5, back: false, bend: null, // bend: thumb steering, -1 left to 1 right, null if the tyres are worked one by one
         shotT: 9, tumble: 9, bumpT: 9, driftT: 9,
        flip: { t: 9, side: 0, back: false, chain: 0, buf: 0, turn: 0, hit: false, leap: 0 }, // side: -1 left, 0 both, 1 right
        arms: [0, 1].map(() => ({ th: 0, prev: 0, state: 'down', q: 0, om: 0, press: 0, rest: 0, t: 9, was: false, buf: 0, thrown: false })), // left, right
        // twin sticks. v: what each side drives at, n: how often each stick was let go, f: the last flick, hang: how long that side rolls on, t: since that flick
        sticks: twin && human ? { v: [0, 0], n: [-1, -1], f: [0, 0], hang: [0, 0], skip: [false, false], t: 9, buf: 0, bend: 0, vel: null, done: false, was: null } : null,
        stats: { pts: 0, shots: 0, makes: 0, threes: 0, steals: 0, blocks: 0, assists: 0, dunks: 0 },
      });
    }
    this.ball = { p: V(0, 9), v: V(), prev: V(), holder: null, last: null, lastPass: null, shot: null, pop: null, holdT: 0, from: V(), stuck: 0, freeT: 9 }; // pop: popped up by this car and still its ball
    this.path = []; this.pathT = 0; this.turn = [0, 0]; // whose turn it is to start with the ball, per team
    this.faceOff();
  }

  emit(type, data = {}) { this.events.push({ type, ...data }); }

  // Put a car down at rest, facing the hoop it shoots at. `x` counts from the middle toward its own end.
  park(c, x, z) {
    const s = c.team === 0 ? -1 : 1;
    set(c.p, V(s * x, CAR.rideHeight, z)); set(c.v, V()); set(c.f, V(-s)); set(c.u, V(0, 1));
    Object.assign(c, { w: 0, speed: 0, noCatch: 0, safe: 0, fire: -1, stun: 0, tumble: 9, back: false, drifting: false, grounded: true }); Object.assign(c.flip, { t: 9, chain: 0, buf: 0, turn: 0 });
    for (const a of c.arms) Object.assign(a, { th: 0, prev: 0, state: 'down', q: 0, om: 0, rest: 0, buf: 0, thrown: false });
    if (c.sticks) Object.assign(c.sticks, { v: [0, 0], f: [0, 0], hang: [0, 0], skip: [false, false], t: 9, buf: 0, bend: 0, vel: null });
    set(c.prev.p, c.p); set(c.prev.f, c.f); set(c.prev.u, c.u);
  }

  // Both sides race for a ball in the middle: the start of the game and of overtime (and every ball in Free shoot).
  faceOff(again = false) {
    const row = [0, 13, -13];
    for (const c of this.cars) this.park(c, (again ? 32 : 22) + c.slot * 5, row[c.slot]);
    const b = this.ball;
    if (this.practice) set(b.p, V(-6, 4, 0)); else set(b.p, V(0, 11, 0));
    set(b.v, V()); b.v.k = 0; set(b.prev, b.p);
    Object.assign(b, { holder: null, last: null, lastPass: null, shot: null, pop: null, stuck: 0 });
    this.phase = 'ready'; this.phaseT = this.practice ? 0.4 : 2.4; this.beep = 9;
  }

  // After a basket: the side that was scored on lines up at its own end with the ball. The scorers stay where they are.
  inbound() {
    const t = this.conceded, own = this.cars.filter(c => c.team === t), people = own.filter(c => !c.bot), pick = people.length ? people : own, who = pick[this.turn[t]++ % pick.length];
    const s = t === 0 ? -1 : 1, x = COURT.halfL - RESTART.back, room = (z) => min(RESTART.clear, ...this.cars.map(c => c.team === t ? 99 : hypot(c.p.x - s * x, c.p.z - z)));
    const z0 = [0, 13, -13].reduce((a, b) => room(b) > room(a) + 0.01 ? b : a); // never on top of a rival
    this.park(who, x, z0); let n = 0;
    for (const c of own) if (c !== who) { n++; this.park(c, x - 14 - 4 * n, n % 2 ? 17 : -17); }
    const b = this.ball; Object.assign(b, { last: null, lastPass: null, shot: null, pop: null, stuck: 0 }); this.grab(who);
    this.phase = 'inbound'; this.phaseT = RESTART.wait; this.emit('inbound', { car: who });
  }
  waits(c) { return this.phase === 'inbound' && c.team === this.conceded; }

  step(input) {
    const dt = STEP; this.time += dt;
    for (const c of this.cars) { set(c.prev.p, c.p); set(c.prev.f, c.f); set(c.prev.u, c.u); for (const a of c.arms) a.prev = a.th; }
    set(this.ball.prev, this.ball.p);

    if (this.phase === 'ready') {
      for (const c of this.cars) this.unflick(c, Array.isArray(input) ? input[c.id] : input);
      this.phaseT -= dt;
      const n = Math.ceil(this.phaseT / 0.8);
      if (n !== this.beep && !this.practice) { this.beep = n; this.emit(n > 0 ? 'count' : 'go', { n }); }
      if (this.phaseT <= 0) this.phase = 'play';
      return;
    }
    if (this.phase === 'over') { this.stepBall(dt); return; }
    if (this.phase === 'goal') {
      this.phaseT -= dt;
      if (this.phaseT <= 0) {
        if (this.overtime || (!this.practice && this.clock <= 0 && this.score[0] !== this.score[1])) { this.finish(); return; }
        if (this.practice) this.faceOff(true); else if (this.clock <= 0) this.startOvertime(); else this.inbound();
        return;
      }
    }
    if (this.phase === 'inbound') { this.phaseT -= dt; if (this.phaseT <= 0) { this.phase = 'play'; this.emit('go', { n: 0 }); } }
    if (this.phase === 'play' && !this.practice) {
      if (this.overtime) this.clock += dt;
      else {
        const was = this.clock; this.clock = max(0, was - dt);
        if (this.clock < 10 && Math.ceil(was) !== Math.ceil(this.clock)) this.emit('tick', { n: Math.ceil(this.clock) });
        if (this.clock <= 0) {
          this.away = (this.away || 0) + dt;
          if (was > 0) this.emit('buzzer');
          const live = this.ball.shot && this.ball.p.y > 3 && this.away < 3; // a shot in the air still counts
          if (!live) { this.away = 0; if (this.score[0] === this.score[1]) this.startOvertime(); else this.finish(); return; }
        }
      }
    } else if (this.practice) this.clock += dt;

    this.pathT -= dt; if (this.pathT <= 0) this.predict();
    for (const c of this.cars) {
      const inp = c.bot ? think(this, c, dt) : Array.isArray(input) ? input[c.id] : input; // online: one set of controls per car
      this.stepCar(c, inp, dt);
    }
    this.bumpCars();
    this.stepBall(dt);
  }

  startOvertime() { this.overtime = true; this.clock = 0; this.emit('overtime'); this.faceOff(); }
  finish() { this.phase = 'over'; this.winner = this.score[0] > this.score[1] ? 0 : 1; this.emit('over', { winner: this.winner }); }

  // Whoever has the ball, including while they have it popped up in the air.
  get owner() { return this.ball.holder || this.ball.pop; }

  // One shared forecast of where the loose ball goes, used by every bot.
  predict() {
    this.pathT = 0.12; this.path.length = 0;
    const b = this.ball; if (this.owner) return;
    const p = { ...b.p }, v = { ...b.v };
    for (let i = 0; i < 130; i++) { moveBall(p, v, 1 / 40); if (i % 4 === 3) this.path.push({ x: p.x, y: p.y, z: p.z, t: (i + 1) / 40 }); }
  }

  // Where the hoop is from this car's point of view.
  aim(c) {
    const h = HOOPS[c.team], D = flat(c.p, h);
    return { D, ang: steerToward(c, h.x - c.p.x, h.z - c.p.z), three: D > THROW.threeLine };
  }

  // Velocity the ball would leave with. `q` is how high each tyre is aiming (0..1), or null if unused.
  // Pure physics: your nose, your speed, your aim. Nothing steers it to the hoop.
  throwOf(c, [l, r]) {
    const steered = c.bend !== null; if (steered) l = r = max(l ?? 0, r ?? 0);
    const both = l !== null && r !== null, q = both ? (l + r) / 2 : l ?? r ?? 0, side = l !== null ? 1 : -1;
    const yaw = steered ? c.bend * THROW.steerYaw : both ? (l - r) * 0.5 : side * THROW.hookYaw, mul = steered ? lerp(1, THROW.hookPower, abs(c.bend)) : both ? 1 : THROW.hookPower;
    const right = cross(c.f, c.u), up = norm(V(c.u.x, c.u.y + 1.001, c.u.z));
    const out = THROW.out * mul, lift = lerp(THROW.low, THROW.high, q) * mul, k = THROW.carry;
    const v = V(c.v.x * k, c.v.y * k, c.v.z * k);
    add(v, c.f, out * cos(yaw)); add(v, right, out * sin(yaw)); add(v, up, lift);
    v.k = steered ? c.bend * THROW.steerCurl : both ? 0 : -side * THROW.hookCurl; // steered: leaves toward your thumb and keeps bending that way
    return v;
  }
  // Flip Shot and Pop Shot: `way` is 1 over the nose, -1 over the tail. With a `yaw`, a one-tyre shot
  // goes round to that side and curls back, landing where a straight one would.
  curl(c, side, way, out, lift, yaw) {
    const right = cross(c.f, c.u), up = norm(V(c.u.x, c.u.y + 1.001, c.u.z)), v = V(0, min(0, c.v.y) * 0.5, 0), a = side * yaw; add(v, up, lift);
    const t = side ? this.landing(this.ball.p, v)?.t || 1.5 : 1, o = side ? out * yaw / sin(yaw) : out;
    add(v, c.f, o * cos(a) * way); add(v, right, o * sin(a) * way); v.k = side ? -2 * a / t : 0; return v;
  }
  flipThrow(c, side = 0, back = c.back) {
    const way = back ? -1 : 1, sp = max(0, dot(c.v, c.f) * way);
    const v = this.curl(c, 0, way, FLIPSHOT.out + FLIPSHOT.outSpeed * sp, FLIPSHOT.up + FLIPSHOT.upSpeed * sp, 0);
    v.k = side * FLIPSHOT.curve; return v; // one tyre: it leaves dead straight, then bends to that side and stays there
  }
  popThrow(c, side = 0) {
    const h = clamp((this.ball.p.y - c.p.y - 2.2) / (POPSHOT.top - 2.2), 0, 1);
    const k = c.sticks ? TWIN.pop : POPSHOT; return this.curl(c, side, 1, k.out + POPSHOT.carry * dot(c.v, c.f), lerp(k.low, k.high, h), POPSHOT.yaw);
  }
  // The throw this car would make right now, or null if it isn't lining one up.
  preview(c) {
    const b = this.ball;
    if (b.pop === c) return this.popThrow(c);
    if (b.holder !== c || this.shot === 'pop') return null;
    if (this.shot === 'flip') return c.sticks ? this.bent(c) : this.flipThrow(c);
    const up = this.raised(c); return up[0] === null && up[1] === null ? null : this.throwOf(c, up);
  }
  // What the left and right tyre would do instead, for the two faint lines in Flip Shot.
  bends(c) { return !c.sticks && this.shot === 'flip' && this.ball.holder === c ? [-1, 1].map(s => this.flipThrow(c, s)) : []; }
  // Aim on each raised tyre right now, for the HUD, the aiming dots and the bots.
  raised(c) { return c.arms.map(a => a.state === 'up' ? a.q : null); }

  // Where a flight comes back down to rim height, or null if it never gets there.
  landing(p, v) {
    const k = v.y * v.y - 2 * GB * (HOOP.y - p.y); if (k < 0) return null;
    const t = (v.y + sqrt(k)) / GB, a = (v.k || 0) * t, s = a ? sin(a) / v.k : t, o = a ? (1 - cos(a)) / v.k : 0; // side spin swings it round
    return { x: p.x + v.x * s - v.z * o, z: p.z + v.z * s + v.x * o, t };
  }
  // Does this look like a shot, as opposed to a clearance or a pop?
  isShot(c, v) {
    const b = this.ball, h = HOOPS[c.team], l = this.landing(b.p, v); if (!l) return false;
    return flat(l, h) < 15 && v.x * (h.x - b.p.x) + v.z * (h.z - b.p.z) > -1;
  }

  fling(c) { // the tyres that were let go throw the ball
    const b = this.ball, used = c.arms.map(a => a.thrown && a.t < 0.2 ? a.sent : null), both = used[0] !== null && used[1] !== null;
    for (const a of c.arms) a.thrown = false;
    if (both && this.size > 1 && !this.practice && max(c.arms[0].press, c.arms[1].press) < THROW.tapTime) { this.pass(c); return; }
    this.launch(c, this.throwOf(c, used), { hook: c.bend !== null ? abs(c.bend) > 0.5 : !both });
  }
  launch(c, v, how) { // how: { hook, flip, back, pop }, only used to name the shot
    const b = this.ball, a = this.aim(c);
    this.drop(0.5); set(b.v, v); b.v.k = v.k; b.last = c; c.shotT = 0;
    if (!this.isShot(c, v)) { this.emit('throw', { car: c }); return; }
    b.shot = { by: c, value: a.three ? 3 : 2, D: a.D, ...how }; c.stats.shots++;
    this.emit('shoot', { car: c, three: a.three, hook: how.hook });
  }

  // Flip Shot: the same flip as without the ball, and the ball goes with it.
  flipShot(c, side, inp) {
    const back = c.back, v = this.flipThrow(c, side), mate = this.mateAhead(c, v, inp);
    this.startFlip(c, side, back ? -1 : 0); c.flip.hit = true;
    if (mate) this.pass(c, mate); else this.launch(c, v, { hook: !!side, flip: true, back });
  }
  // Pop Shot: up it goes. It stays over the car, and drops back into the cradle if you leave it.
  popUp(c) { const b = this.ball, safe = c.safe; this.drop(0); b.pop = c; b.last = c; b.v.y = (c.sticks ? TWIN.pop : POPSHOT).up + max(0, c.v.y); b.v.k = 0; c.safe = safe; this.emit('pop', { car: c }); }
  popShot(c, side, inp) {
    const b = this.ball, v = this.popThrow(c, side), mate = this.mateAhead(c, v, inp), h = b.p.y - c.p.y;
    this.startFlip(c, side, 0); c.flip.hit = true; c.flip.leap = max(0, h - 3);
    if (mate) this.pass(c, mate); else this.launch(c, v, { hook: !!side, pop: true });
    this.emit('smack', { car: c, h });
  }
  // A flip that points at a team-mate and not at the hoop is a pass.
  mateAhead(c, v, inp) {
    if (this.size < 2 || this.practice) return null; if (inp.pass) return this.openMate(c); if (this.isShot(c, v)) return null;
    let best = null, ba = 0.5; const w = c.back ? -1 : 1;
    for (const o of this.cars) if (o !== c && o.team === c.team) { const a = abs(steerToward(c, (o.p.x - c.p.x) * w, (o.p.z - c.p.z) * w)); if (a < ba) { ba = a; best = o; } }
    return best;
  }

  openMate(c) {
    let best = null, bs = -1e9;
    for (const o of this.cars) if (o !== c && o.team === c.team) {
      const D = flat(o.p, c.p), ang = abs(steerToward(c, o.p.x - c.p.x, o.p.z - c.p.z));
      let open = 9; for (const e of this.cars) if (e.team !== c.team) open = min(open, flat(e.p, o.p));
      const s = open - ang * 4 - D * 0.1; if (s > bs) { bs = s; best = o; }
    }
    return best;
  }
  pass(c, best = this.openMate(c)) {
    const b = this.ball; this.drop(0.6); c.shotT = 0; b.last = c;
    const D = flat(best.p, b.p), t = 0.75 + D / 40, X = COURT.halfL - 5, Z = COURT.halfW - 5;
    const to = V(clamp(best.p.x + best.v.x * t, -X, X), 2, clamp(best.p.z + best.v.z * t, -Z, Z));
    set(b.v, V((to.x - b.p.x) / t, (to.y - b.p.y) / t + GB * t / 2, (to.z - b.p.z) / t)); b.v.k = 0;
    b.lastPass = { from: c, t: this.time };
    this.emit('pass', { car: c, to: best });
  }

  drop(noCatch) {
    const b = this.ball, c = this.owner; if (!c) return;
    b.holder = b.pop = null; b.shot = null; b.freeT = 0; c.noCatch = noCatch; c.fire = -1;
    this.pathT = 0;
  }

  grab(c) {
    const b = this.ball;
    if (b.last && b.last.team !== c.team && b.lastPass) b.lastPass = null;
    const turnover = this.possession !== null && this.possession !== c.team;
    b.holder = c; b.pop = null; b.shot = null; b.v.k = 0; b.holdT = 0; set(b.from, b.p); b.last = c; c.safe = SCOOP.protect * (c.human ? SCOOP.human[this.skill] : 1);
    this.possession = c.team;
    this.emit('grab', { car: c, turnover });
  }

  // A flip took the ball: it goes straight to whoever flipped, and the victim rolls away.
  take(victim, by) {
    this.drop(1.1); by.noCatch = 0; by.flip.hit = true; this.ball.lastPass = null; by.stats.steals++;
    this.roll(victim, by); this.emit('steal', { car: by, victim }); this.grab(by);
  }
  roll(c, by) { c.tumble = 0; c.stun = FLIP.stun; c.flip.t = 9; add(c.v, by.f, 7); }

  // Height the hub is pushed up to by a swung arm.
  lift(c, i) { return ARM.length * sin(c.arms[i].th); }

  flipping(c) { return c.flip.t < FLIP.time; }
  startFlip(c, side, thr, { turn = FLIP.turn, boost = 1, dir = 1 } = {}) {
    const F = c.flip, vf = dot(c.v, c.f), late = F.t - FLIP.time;
    Object.assign(F, { chain: late < FLIP.chain ? min(3, F.chain + 1) : 0, t: 0, side, back: false, hit: false, buf: 0, leap: 0, turn: side * turn, rate: turn / 0.2, dir });
    // pulling back: a half flip. The car is the same both ways up, so it lands facing the other way.
    if (thr < -0.3) { F.back = true; for (const v of [c.f, c.prev.f]) { v.x *= -1; v.y *= -1; v.z *= -1; } c.w = 0; F.turn = 0; F.side = 0; }
    const v = F.back ? -vf : vf, top = FLIP.top + FLIP.chainTop * F.chain, go = max(v, min(top, max(FLIP.min, v + FLIP.kick)) * boost);
    add(c.v, c.f, go - v);
    this.whipFor(c); this.emit('flip', { car: c, chain: F.chain, side: F.side, back: F.back });
  }
  whipFor(c) { c.arms.forEach((a, i) => { if (a.state !== 'whip' && (!c.flip.side || (i ? 1 : -1) === c.flip.side)) Object.assign(a, { state: 'whip', t: 0, om: PI / 0.34, thrown: false, dir: c.flip.dir }); }); }

  stepArms(c, inp, dt) {
    const b = this.ball, held = b.holder === c && this.shot === 'aim', trick = this.shot !== 'aim' && this.owner === c, F = c.flip, live = c.stun <= 0, fake = !!inp.fake && held && c.fire < 0, up = c.arms.some(a => a.state === 'up'); let edge = 0;
    F.t += dt; F.buf = max(0, F.buf - dt); c.back = inp.throttle < -0.3 && dot(c.v, c.f) < 2; if (inp.flick) this.flicked(c, inp, dt);
    if (held && inp.aim != null) c.aim = up ? lerp(c.aim, clamp(inp.aim, 0, 1), 1 - exp(-THROW.aimEase * dt)) : clamp(inp.aim, 0, 1);
    if (fake && up) this.emit('fake', { car: c, q: max(...c.arms.map(a => a.q)) });
    if (inp.left || inp.right) { const to = inp.bend ?? null; c.bend = to === null || c.bend === null || !up ? to : lerp(c.bend, to, 1 - exp(-THROW.steerEase * dt)); } // letting go keeps the last aim
    const ready = !c.sticks || c.arms.every(a => a.state === 'down' && a.rest <= 0); // a slingshot raises both together, as soon as a flip has settled
    c.arms.forEach((a, i) => {
      const want = !!(i ? inp.right : inp.left), press = want && !a.was; a.was = want; a.t += dt; a.rest = max(0, a.rest - dt); a.buf = press || (want && c.sticks) ? 0.3 : want ? max(0, a.buf - dt) : 0;
      if (press) edge |= i ? 2 : 1;
      // Only a fresh press loads a throw, so scooping the ball mid-flip never fires it by accident.
      if (held && a.buf > 0 && a.state === 'down' && a.rest <= 0 && ready && live) Object.assign(a, { state: 'up', press: 0, th: 0, q: 0, buf: 0, dir: 1 });
      if (a.state === 'up') {
        if (fake) { a.state = 'lower'; a.q = 0; return; } // pump fake: the ball stays put
        a.press += dt;
        if (inp.aim != null) { // you aim: the tyres come straight up and tilt with it
          const to = ARM.top * (0.3 + 0.7 * c.aim); a.th += clamp(to - a.th, -9 * dt, ARM.top / ARM.ready * dt); a.om = 0; a.q = c.aim;
        } else { a.om = a.th < ARM.top ? ARM.top / ARM.raiseTime : 0; a.th = min(ARM.top, a.th + a.om * dt); a.q = a.th / ARM.top; } // computer drivers sweep from low to high
        // `sent` keeps the aim: the tyre can be round and home before the ball leaves
        if (!want || !held) { if (inp.aim != null) a.q = c.aim; Object.assign(a, { state: 'whip', t: 0, om: ARM.whip + ARM.whipPower * a.q, thrown: held, sent: a.q, dir: 1 }); if (held && c.fire < 0) c.fire = ARM.grace; }
      } else if (a.state === 'lower') {
        a.th = max(0, a.th - ARM.lower * dt); if (!a.th) Object.assign(a, { state: 'down', om: 0 });
      } else if (a.state === 'whip') {
        a.th += a.om * dt;
        if (a.th >= PI) Object.assign(a, { state: 'down', th: 0, q: 0, om: 0, rest: ARM.recover }); // the car is the same either way up
      }
    });
    if (!held && edge) {
      // the second tyre a moment after the first turns a side roll into a straight flip
      if (F.t < 0.09 && F.side && edge === (F.side < 0 ? 2 : 1)) { F.side = 0; F.turn = 0; this.whipFor(c); if (this.shot === 'flip' && b.last === c && !b.holder && c.shotT < 0.1) { b.v.k = 0; if (b.shot) b.shot.hook = false; } } // ...and a curved shot into a straight one
      else { F.buf = FLIP.buffer; F.want = edge === 3 ? 0 : edge === 1 ? -1 : 1; }
    }
    if (held || (trick && b.holder === c && b.holdT < FLIPSHOT.wait)) F.buf = 0; // mashing flip as you get the ball never throws it away
    if (c.sticks && c.sticks.buf > 0 && F.t >= FLIP.time + FLIP.rest && live) this.flickMove(c, inp);
    if (F.buf > 0 && F.t >= FLIP.time + FLIP.rest && live) {
      if (!trick) this.startFlip(c, F.want, inp.throttle);
      else if (this.shot === 'flip') this.flipShot(c, F.want, inp);
      else if (b.pop === c) this.popShot(c, F.want, inp);
      else { F.buf = 0; if (inp.pass) this.pass(c); else this.popUp(c); }
    }
    if (c.fire >= 0) { c.fire -= dt; if (!held) c.fire = -1; else if (c.fire < 0) this.fling(c); }
    c.was = !!(inp.left || inp.right);
  }

  // ── two sticks ──
  // Each stick drives the wheels on its own side, like a tank. inp.twin = [left, right, how far each one was
  // pushed when it was last let go, how many times each has been let go (0 to 3, round and round)].
  // This turns them into the ordinary controls, plus `flick`: [left, right], how far each was pushed if it was let go just now.
  sticks(c, inp, dt) {
    const s = c.sticks, w = inp.twin, flick = [0, 0]; s.t += dt;
    if (this.shot === 'aim' && this.ball.holder !== c && c.arms[0].state === 'up') for (const i of [0, 1]) if (w[i] < 0) s.skip[i] = true; // robbed as you aimed: those thumbs were not asking for reverse s.buf = max(0, s.buf - dt);
    for (const i of [0, 1]) {
      const v = w[i]; let f = 0;
      if (s.n[i] !== w[4 + i]) { if (s.n[i] >= 0) f = w[2 + i]; s.n[i] = w[4 + i]; }
      if (v > 0.2) s.skip[i] = false; // pushed forward again: the next flick counts
      if (f && s.skip[i]) { s.skip[i] = false; s.hang[i] = 0; } else if (f) { flick[i] = f; s.v[i] = f; s.hang[i] = TWIN.hang; }
      if (s.hang[i] > 0 && !f && (abs(v) >= abs(s.v[i]) || v * s.v[i] < 0)) s.hang[i] = 0; // your thumb is back
      if (s.hang[i] > 0) s.hang[i] = max(0, s.hang[i] - dt); else s.v[i] = v;
      if (!v) s.skip[i] = false; else if (s.skip[i]) s.v[i] = 0; // the thumb that was slower to leave a shot doesn't drive
    }
    const [l, r] = s.v, d = l - r, gap = max(0, abs(d) - TWIN.same) / (2 - TWIN.same), k = gap ? TWIN.turn * 2 ** TWIN.turnCurve : 0, across = l * r < 0;
    // one stick up and one in the middle is a gap of a half: that turns by TWIN.turn, and it grows to a full turn from there
    const against = c.flip.t < FLIP.time && c.flip.side * d < 0; // rolling one way while the wheels turn the other: the roll wins
    const turn = against ? 0 : sign(d) * (gap <= 0.5 ? k * gap ** TWIN.turnCurve : lerp(TWIN.turn, 1, (gap - 0.5) * 2)), out = { steer: turn, throttle: across ? l + r : abs(l) > abs(r) ? l : r, brake: across ? TWIN.spinBrake * min(abs(l), abs(r)) : !l && !r && c.flip.t > FLIP.time + FLIP.rest ? TWIN.coast : 0, direct: true, drift: false, left: false, right: false, flick: flick[0] || flick[1] ? flick : null };
    if (!out.flick) s.bend = sign(d) * clamp((abs(d) - TWIN.bendFrom) / (1.2 - TWIN.bendFrom), 0, 1);
    if (this.shot === 'aim' && this.ball.holder === c) this.sling(c, out, w);
    return out;
  }
  // Slingshot: both sticks back rears the car up, further back throws further, and letting go of either lets fly.
  sling(c, out, w) {
    const s = c.sticks, up = c.arms[0].state === 'up', [l, r] = w, f = out.flick, pull = (v) => clamp((-v - TWIN.pullFrom - 0.03) / (0.97 - TWIN.pullFrom), 0, 1);
    if (this.ball.holdT < 0.02) for (const i of [0, 1]) if (w[i] < -TWIN.pullFrom) s.skip[i] = true; // you were backing up as you got the ball: come through the middle before you aim
    if (up && f && min(f[0], f[1]) < 0) { out.flick = null; out.aim = c.aim; out.throttle = out.steer = 0; s.hang[0] = s.hang[1] = 0; for (const i of [0, 1]) s.skip[i] = !f[i]; return; }
    if (l < -TWIN.pullFrom && r < -TWIN.pullFrom && !s.skip[0] && !s.skip[1]) Object.assign(out, { left: true, right: true, aim: (pull(l) + pull(r)) / 2, throttle: 0, brake: TWIN.pullBrake, steer: out.steer * TWIN.pullTurn });
    else if (up) { out.fake = true; out.throttle = max(0, out.throttle); } // pushed back past the middle: keep the ball
  }
  unflick(c, inp) { if (c.sticks && inp?.twin) { c.sticks.n[0] = inp.twin[4]; c.sticks.n[1] = inp.twin[5]; } } // let go while nothing can happen
  bent(c) { const s = c.sticks; if (s.vel && s.t < TWIN.pair && !s.done) return s.vel; const v = this.flipThrow(c); v.k = c.sticks.bend * TWIN.bend; return v; }

  // A stick was let go. Two within a moment of each other are one flick.
  flicked(c, inp) {
    const s = c.sticks, [a, z] = inp.flick, join = s.t < TWIN.pair && !(a && z) && !!(a ? !s.f[0] && s.f[1] : s.f[0] && !s.f[1]);
    if (!join) Object.assign(s, { f: [a, z], t: 0, buf: TWIN.buffer, done: false, was: null, back: c.back, vel: this.shot === 'flip' && this.ball.holder === c ? this.bent(c) : null }); // the ring is right as the first thumb leaves
    else { s.f = [a || s.f[0], z || s.f[1]]; if (s.was && c.stun <= 0) this.flickMove(c, inp); }
  }
  flickMove(c, inp) {
    const s = c.sticks, F = c.flip, b = this.ball, [a, z] = s.f, two = !!(a && z), spin = two && a * z < 0, back = two && !spin && a < 0, side = spin ? sign(a) : two ? 0 : a ? -1 : 1, mine = this.owner === c;
    if (s.done) return; // that flick already did something with the ball
    if (s.was) { Object.assign(F, s.was.F); set(c.v, s.was.v); } else s.was = { F: { t: F.t, chain: F.chain }, v: { ...c.v } }; // the second thumb: take back the roll to one side that had begun
    s.buf = 0;
    const slam = mine && c.p.y > HOOP.y && flat(c.p, HOOPS[c.p.x > 0 ? 0 : 1]) < CAR.dunkFrom + 4; // above the rim you go down with the ball
    if (slam) s.hang = [0, 0];
    else if (b.pop === c) { if (b.freeT > TWIN.again) { s.done = true; this.popShot(c, 0, inp); F.side = side; } return; }
    else if (mine && this.shot === 'pop' && !spin && b.holdT >= POPSHOT.wait) { // just got the ball: a flick is still a flip
      s.done = true; if (inp.pass) this.pass(c); else this.popUp(c);
      c.arms.forEach((m, i) => { if (s.f[i]) Object.assign(m, { state: 'whip', t: 0, om: PI / 0.34, thrown: false, dir: 1 }); }); return;
    } else if (mine && this.shot === 'flip' && two && !spin && (!back || s.back) && b.holdT >= FLIPSHOT.wait) {
      const v = s.vel || this.bent(c), mate = this.mateAhead(c, v, inp); s.done = true;
      this.startFlip(c, 0, back ? -1 : 0); F.hit = true; if (back) this.turned(c);
      if (mate) this.pass(c, mate); else this.launch(c, v, { hook: abs(s.bend) > 0.5, flip: true, back: s.back }); return;
    }
    if (spin || (!two && (a || z) < 0)) s.hang = [0, 0]; // a swing round is as far as it says
    if (spin) this.startFlip(c, side, 0, { turn: TWIN.spin, boost: 0 });
    else if (!two && (a || z) < 0) this.startFlip(c, side, 0, { turn: TWIN.pivot, boost: 0, dir: -1 });
    else { this.startFlip(c, side, back ? -1 : 0, { boost: mine ? TWIN.carryFlip : 1 }); if (back) this.turned(c); }
  }
  turned(c) { const s = c.sticks; s.v = s.f.map(v => -v); s.hang = [TWIN.hang, TWIN.hang]; } // it came down facing the other way, still rolling the same way

  // What a flip does to the ball: takes it off a rival, blocks a shot, or bats a high one forward.
  flipHits(c) {
    const b = this.ball, h = b.holder; if (c.flip.hit || !this.flipping(c) || (h && (h.team === c.team || h.safe > 0)) || (b.pop && (b.pop.team === c.team || b.pop.safe > 0))) return false;
    const o = h ? h.p : b.p, d = V(o.x - c.p.x, o.y - c.p.y, o.z - c.p.z), D = hypot(d.x, d.y, d.z);
    if (h) { if (D > FLIP.steal || dot(d, c.f) < -0.15 * D) return false; this.take(h, c); return true; }
    const block = !!b.pop || (b.shot && b.shot.by.team !== c.team);
    if (D > FLIP.swat || (b.shot && !block) || c.noCatch > 0 || (!block && dot(d, c.u) < SCOOP.high)) return false;
    c.flip.hit = true; set(b.v, V(c.f.x * 22 + c.v.x * 0.25, 16, c.f.z * 22 + c.v.z * 0.25)); b.v.k = 0; b.shot = b.pop = null; b.freeT = 0; b.last = c; this.pathT = 0; c.noCatch = 0.3;
    if (block) { c.stats.blocks++; this.emit('block', { car: c }); return true; }
    if (this.isShot(c, b.v)) { const s = this.aim(c); b.shot = { by: c, value: s.three ? 3 : 2, D: s.D, volley: true }; c.stats.shots++; }
    this.emit('bat', { car: c, power: 20 }); return true;
  }

  stepCar(c, inp, dt) {
    if (this.waits(c)) { // standing still with the ball. A button held through this can raise the ball in Rooftop, but never throws it away
      this.unflick(c, inp); c.arms.forEach((a, i) => { a.was = this.shot !== 'aim' && !!(i ? inp.right : inp.left); }); return;
    }
    if (c.sticks && inp.twin) inp = this.sticks(c, inp, dt);
    const held = this.owner === c;
    for (const k of ['noCatch', 'safe', 'stun']) c[k] = max(0, c[k] - dt);
    c.shotT += dt; c.tumble += dt; c.bumpT += dt;
    this.stepArms(c, inp, dt);

    // ── contact with the floor, ramps and walls ──
    shell(c.p, sh);
    const n = V(sh.x, sh.y, sh.z), ground = sh.d < CAR.rideHeight + 0.06 && n.y > -0.5, wall = 1 - clamp(n.y / 0.5, 0, 1);
    if (ground && !c.grounded && dot(c.v, n) < -8) this.emit('land', { car: c });
    c.grounded = ground;
    const k = 1 - exp(-(ground ? 13 : 3.2) * dt);
    add(c.u, ground ? V(n.x - c.u.x, n.y - c.u.y, n.z - c.u.z) : V(-c.u.x, 1 - c.u.y, -c.u.z), k); norm(c.u);
    add(c.f, c.u, -dot(c.f, c.u)); norm(c.f);

    const F = c.flip, flip = this.flipping(c), weak = c.stun > 0 ? 0.25 : 1, steer = clamp(inp.steer, -1, 1) * weak, thr = clamp(inp.throttle, -1, 1) * weak, aiming = held && (this.ball.pop === c || c.arms[0].state === 'up' || c.arms[1].state === 'up');
    const vf = dot(c.v, c.f), sp = abs(vf); c.speed = vf;
    c.drifting = inp.drift && ground; c.driftT = c.drifting ? 0 : c.driftT + dt;
    let rate = steer * lerp(CAR.turnSlow, CAR.turnFast, clamp(sp / FLIP.top, 0, 1)) * (c.drifting ? CAR.driftTurn : 1) * (aiming ? c.sticks ? 1 : CAR.aimTurn : 1);
    if (vf < -1.5 && !inp.direct) rate = -rate;
    if (!ground) rate *= CAR.airTurn;
    c.w += (rate - c.w) * (1 - exp(-(abs(rate) > abs(c.w) && rate * c.w >= 0 ? CAR.turnEase : CAR.turnStop) * dt)); // builds gently, stops at once
    const r = cross(c.f, c.u), kick = c.sticks && F.t < TWIN.pair ? 0 : clamp(F.turn, -(F.rate || 0) * dt, (F.rate || 0) * dt), t = c.w * dt + kick; F.turn -= kick; // a side flip carves you round
    const spin = (o, r, t) => set(o, V(o.x * cos(t) + r.x * sin(t), o.y * cos(t) + r.y * sin(t), o.z * cos(t) + r.z * sin(t)));
    spin(c.f, r, t); norm(c.f);
    // most of the momentum comes round with the nose, so a turn is a turn and not a slide
    if (ground) spin(c.v, cross(c.v, c.u), t * (c.drifting && !flip ? CAR.driftFollow : CAR.follow));

    c.v.y -= G * dt;
    if (ground) {
      const vn = dot(c.v, n); if (vn < 0) add(c.v, n, -vn);
      const climb = n.y < 0.4 ? clamp((CAR.maxHeight - c.p.y) / 4, 0, 1) : 1; // wall-riding fades out near the top
      const top = CAR.maxSpeed * (held ? CAR.carrySpeed * (aiming ? CAR.aimSpeed : 1) : 1) * (1 - CAR.cornerSlow * abs(steer) * (c.drifting ? 0 : 1));
      let v = dot(c.v, c.f), side = V(c.v.x - c.f.x * v, c.v.y - c.f.y * v, c.v.z - c.f.z * v);
      if (flip) { // committed: the flip carries you
      } else if (thr * v < -0.5) v += sign(thr) * min(CAR.brake * dt, abs(v) + 0.5);
      else if (abs(thr) > 0.05) {
        const lim = (thr > 0 ? top : CAR.reverseSpeed) * abs(thr);
        if (abs(v) < lim) v += thr * CAR.accel * (1.15 - abs(v) / top) * climb * dt;
        else v -= sign(v) * min(abs(v) - lim, FLIP.fade * dt);
      } else v -= sign(v) * min(abs(v), max(inp.brake || 0, abs(v) > top ? FLIP.fade : CAR.coast) * (c.drifting ? 0.3 : 1) * dt);
      // slow cars can't cling to a wall: they peel off and drop
      const cling = 1 - wall * (1 - clamp(abs(v) / 18, 0.06, 1));
      const g = exp(-(c.drifting && !flip ? CAR.driftGrip : c.stun > 0 || c.bumpT < 0.3 ? CAR.hitGrip : lerp(lerp(CAR.driftOut, CAR.grip, min(1, c.driftT / 0.3)), CAR.wallGrip, wall)) * cling * dt);
      if (!c.drifting && c.stun <= 0 && c.bumpT > 0.3 && thr > 0 && v >= 0) v = max(v, min(top, v + hypot(side.x, side.y, side.z) * (1 - g) * 0.7)); // coming out of a drift, the slide turns into speed
      set(c.v, V(c.f.x * v + side.x * g, c.f.y * v + side.y * g, c.f.z * v + side.z * g));
      if (sh.d < CAR.rideHeight) add(c.p, n, (CAR.rideHeight - sh.d) * 0.35);
    } else {
      c.v.x += c.f.x * thr * CAR.airPush * dt; c.v.z += c.f.z * thr * CAR.airPush * dt;
    }
    // above the rim with the ball, off the throttle: lean toward the middle of the hoop, so a decent line is a dunk
    if (this.ball.holder === c && c.p.y > HOOP.y && (!ground || wall > 0.9) && thr < 0.3) {
      const h = HOOPS[c.p.x > 0 ? 0 : 1], D = flat(c.p, h), g = exp(-3 * dt);
      if (D < CAR.dunkFrom && D > 0.3) { c.v.x = c.v.x * g + (h.x - c.p.x) / D * CAR.dunkPull * dt; c.v.z = c.v.z * g + (h.z - c.p.z) / D * CAR.dunkPull * dt; }
    }
    // a car never carries enough lift to rise past maxHeight
    c.v.y = min(c.v.y, sqrt(2 * G * max(0, CAR.maxHeight - c.p.y)));
    const y = c.p.y; add(c.p, c.v, dt);
    // the hoop is solid to cars too, and its net only opens downwards
    if (c.p.y > HOOP.y - 5 && abs(c.p.x) > COURT.halfL - 12) {
      let hit = 0;
      for (const q of [-0.9, 0.9]) { const e = V(c.p.x + c.f.x * q, c.p.y + c.f.y * q, c.p.z + c.f.z * q), o = V(e.x, e.y, e.z); hit = max(hit, hitRim(e, c.v, 1.2, 0.25)); add(c.p, V(e.x - o.x, e.y - o.y, e.z - o.z), 1); }
      if (underNet(c.p, c.v, 1.2)) { hit = max(hit, c.v.y); c.v.y = -3; }
      if (hit > 4) this.emit('bounce', { hit: 'rim', power: hit * 0.6, car: c });
      if (y >= HOOP.y - 0.5 && c.p.y < HOOP.y - 0.5 && inHoop(c.p.x, c.p.z)) this.emit('thru', { car: c, end: c.p.x > 0 ? 0 : 1 });
    }
    shell(c.p, sh); if (sh.d < CAR.rideHeight * 0.8) add(c.p, sh, CAR.rideHeight * 0.8 - sh.d);
  }

  bumpCars() {
    const cs = this.cars, R = 1.5;
    for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
      const a = cs[i], b = cs[j], wa = this.waits(a), wb = this.waits(b); if (wa && wb) continue; // a waiting car can't be shoved
      if (flat(a.p, b.p) > 6) continue;
      let deep = 0, n = null;
      for (const s of [-0.95, 0.95]) for (const q of [-0.95, 0.95]) {
        const d = V(b.p.x + b.f.x * q - a.p.x - a.f.x * s, b.p.y + b.f.y * q - a.p.y - a.f.y * s, b.p.z + b.f.z * q - a.p.z - a.f.z * s);
        const l = hypot(d.x, d.y, d.z); if (2 * R - l > deep) { deep = 2 * R - l; n = d; }
      }
      if (!n) continue;
      n.y *= 0.2; norm(n); add(a.p, n, wa ? 0 : wb ? -deep : -deep / 2); add(b.p, n, wb ? 0 : wa ? deep : deep / 2);
      const rel = dot(b.v, n) - dot(a.v, n);
      if (rel >= 0) continue;
      const J = -rel * 0.75; if (!wa) add(a.v, n, -J); if (!wb) add(b.v, n, J);
      const hard = -rel; if (hard > 4) a.bumpT = b.bumpT = 0;
      if (hard > 4) this.emit('bump', { a, b, power: hard, p: V((a.p.x + b.p.x) / 2, 1, (a.p.z + b.p.z) / 2) });
      // a plain bump only shoves. Flip into a rival and they go rolling.
      if (a.team !== b.team && hard > FLIP.knock && this.flipping(a) !== this.flipping(b)) {
        const by = this.flipping(a) ? a : b, c = by === a ? b : a;
        if (this.ball.holder !== c && c.stun <= 0 && !wa && !wb) { this.roll(c, by); this.emit('wreck', { car: c, by }); }
      }
    }
  }

  stepBall(dt) {
    const b = this.ball, c = b.holder;
    if (c) {
      b.holdT += dt;
      const [l, r] = [this.lift(c, 0), this.lift(c, 1)], up = 0.6 + BALL.radius + (l + r) / 2 + (this.flipping(c) ? 3 * sin(c.flip.t / FLIP.time * PI) : 0), bk = -0.35 * (l + r) / 2, sd = (r - l) * -0.25, k = min(1, b.holdT / 0.14), q = cross(c.f, c.u);
      const at = V(c.p.x + c.u.x * up + c.f.x * bk + q.x * sd, c.p.y + c.u.y * up + c.f.y * bk + q.y * sd, c.p.z + c.u.z * up + c.f.z * bk + q.z * sd), was = b.p.y;
      set(b.p, V(lerp(b.from.x, at.x, k), lerp(b.from.y, at.y, k), lerp(b.from.z, at.z, k)));
      set(b.v, c.v);
      // ride it down through the ring yourself: that's a dunk
      if (was >= HOOP.y && b.p.y < HOOP.y && c.v.y < 0 && this.phase === 'play' && inHoop(b.p.x, b.p.z)) { this.drop(0.8); b.last = c; this.basket(b.p.x > 0 ? 0 : 1, c); return; }
      if (this.phase === 'play') for (const o of this.cars) if (o !== c && flat(o.p, c.p) < 9 && this.flipHits(o)) return;
      return;
    }
    const y = b.p.y; b.freeT += dt; this.pull(dt);
    const h = b.pop ? this.floatBall(dt) : moveBall(b.p, b.v, dt); if (b.holder) return;
    if (h) {
      if (h.power > 2) this.emit('bounce', h);
      if (h.hit === 'floor' && b.shot) { if (b.shot && this.phase === 'play') this.emit('miss', { car: b.shot.by }); b.shot = null; }
      if (h.hit !== 'floor' && b.shot) b.shot.touched = true;
    }
    const sp = hypot(b.v.x, b.v.y, b.v.z); if (sp > 72) { const k = 72 / sp; b.v.x *= k; b.v.y *= k; b.v.z *= k; }
    b.stuck = sp < 0.6 && b.p.y > 3 ? b.stuck + dt : 0;
    if (b.stuck > 0.6) { b.v.x = -sign(b.p.x) * 5; b.v.z = (this.rand() - 0.5) * 6; b.v.y = 4; b.stuck = 0; }

    // through the hoop?
    if (y >= HOOP.y && b.p.y < HOOP.y && b.v.y < 0 && this.phase === 'play') {
      if (inHoop(b.p.x, b.p.z)) { const by = b.pop; if (by) this.drop(0.8); this.basket(b.p.x > 0 ? 0 : 1, by); return; }
    }
    if (this.phase !== 'play') return;
    for (const c of this.cars) {
      const d = V(b.p.x - c.p.x, b.p.y - c.p.y, b.p.z - c.p.z);
      if (hypot(d.x, d.y, d.z) > 8) continue;
      if (this.flipHits(c)) continue; if (b.pop) continue;
      if (b.shot && b.shot.by === c && !b.shot.touched) continue; // your own shot flies past you: driving in after it never spoils it
      const l0 = (this.lift(c, 0) + this.lift(c, 1)) / 2, rr = cross(c.f, c.u), lf = dot(d, c.f), lu = dot(d, c.u) - l0, lr = dot(d, rr);
      // near is good enough: it hops into the cradle from any side. Only a ball that was just thrown is off limits.
      if (c.noCatch <= 0 && c.stun <= 0 && b.freeT > 0.35 && !(b.shot && b.v.y > 0) && hypot(lf - 0.5, lr) < (this.flipping(c) ? SCOOP.flipReach : SCOOP.reach) && lu > -2.2 && lu < SCOOP.high
        && hypot(b.v.x - c.v.x, b.v.y - c.v.y, b.v.z - c.v.z) < SCOOP.catchSpeed) { this.grab(c); return; }
      // plain body contact
      const qx = clamp(lr, -1.9, 1.9), qy = clamp(lu, -0.7, 0.7), qz = clamp(lf, -2.1, 2.1);
      const ex = lr - qx, ey = lu - qy, ez = lf - qz, l = hypot(ex, ey, ez);
      if (l < BALL.radius && l > 1e-6) {
        const n = V((rr.x * ex + c.u.x * ey + c.f.x * ez) / l, (rr.y * ex + c.u.y * ey + c.f.y * ez) / l, (rr.z * ex + c.u.z * ey + c.f.z * ez) / l);
        add(b.p, n, BALL.radius - l);
        const vn = dot(b.v, n) - dot(c.v, n);
        if (vn < 0) { add(b.v, n, -vn * 1.35); add(c.v, n, vn * BALL.mass); if (b.shot && b.shot.by !== c) b.shot = null; b.last = c; b.v.k = 0; this.pathT = 0; if (vn < -3) this.emit('bounce', { hit: 'car', power: -vn }); }
      }
    }
  }

  // A popped ball hangs over its car and comes back down to it.
  floatBall(dt) {
    const b = this.ball, c = b.pop, p = b.p, k = 1 - exp(-16 * dt), rest = c.p.y + 0.6 + BALL.radius, vy = b.v.y - (c.sticks ? TWIN.pop : POPSHOT).gravity * dt;
    p.x += c.v.x * dt; p.z += c.v.z * dt; p.x += (c.p.x - p.x) * k; p.z += (c.p.z - p.z) * k; p.y += vy * dt; set(b.v, V(c.v.x, vy, c.v.z));
    if (underNet(p, b.v, BALL.radius)) b.v.y = -4;
    // it can't float into the hoop by itself: it stops at the front of the rim, and you have to hit it
    const edge = COURT.halfL - HOOP.S - HOOP.R - BALL.radius - 0.4, was = abs(b.prev.x);
    if (p.y > HOOP.y - 3.5 && c.p.y < HOOP.y && was <= edge + 0.01 && abs(p.x) > edge && abs(p.z) < HOOP.R + BALL.radius) p.x = sign(p.x) * edge;
    if (flat(p, c.p) > 6) { b.pop = null; b.freeT = 0; b.v.x = b.v.z = 0; return null; }
    if (c.stun > 0 || this.phase !== 'play') { b.pop = null; b.freeT = 0; return null; } // knocked over: it's loose
    const hit = hitRim(p, b.v, BALL.radius, BALL.rimBounce); if (hit) { b.pop = null; b.freeT = 0; return { hit: 'rim', power: hit }; }
    if (b.v.y < 0 && p.y <= rest + 0.15) { b.pop = null; b.holder = c; b.holdT = 0; set(b.from, p); this.emit('catch', { car: c }); }
    return null;
  }

  // A loose ball leans toward any car close to it, so a near miss still counts.
  pull(dt) {
    const b = this.ball; if (this.phase !== 'play' || b.shot || b.pop || b.freeT < 0.35) return;
    for (const c of this.cars) {
      const x = c.p.x + c.f.x - b.p.x, z = c.p.z + c.f.z - b.p.z, D = hypot(x, z); if (D > SCOOP.pullFrom || D < 0.5 || c.noCatch > 0 || c.stun > 0 || abs(b.p.y - c.p.y) > 6) continue;
      const k = SCOOP.pull * (0.35 + 0.65 * (1 - D / SCOOP.pullFrom)) * dt / D; b.v.x += x * k; b.v.z += z * k;
    }
  }

  basket(team, dunker = null) {
    const b = this.ball, s = b.shot && b.shot.by.team === team ? b.shot : null;
    const pts = s ? s.value : 2;
    const by = s ? s.by : dunker && dunker.team === team ? dunker : b.last && b.last.team === team ? b.last : null;
    this.score[team] += pts;
    if (by) { by.stats.pts += pts; if (s) { by.stats.makes++; if (pts === 3) by.stats.threes++; } else if (by === dunker) { by.stats.shots++; by.stats.makes++; by.stats.dunks++; } }
    let assist = null;
    if (by && b.lastPass && b.lastPass.from !== by && b.lastPass.from.team === team && this.time - b.lastPass.t < 7) { assist = b.lastPass.from; assist.stats.assists++; }
    b.v.x *= 0.2; b.v.z *= 0.2; b.v.y = max(b.v.y, -9);
    this.conceded = 1 - team; this.possession = null;
    this.phase = 'goal'; this.phaseT = this.practice ? 1.1 : RESTART.cheer;
    this.emit('basket', { team, pts, by, assist, swish: s && !s.touched, dunk: !!dunker, hook: !!s?.hook, volley: !!s?.volley, flip: !!s?.flip, back: !!s?.back, pop: !!s?.pop, hoop: HOOPS[team] });
    b.shot = null; b.lastPass = null;
  }
}
