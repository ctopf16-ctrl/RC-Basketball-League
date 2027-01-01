// Game simulation. No rendering in here, so it also runs in Node for tests.
import { CAR, ARM, FLIP, DODGE, SCOOP, THROW, FLIPSHOT, POPSHOT, DUNK, RAMPS, OOP, PASS, BALL, WORLD, RESTART, COURT, HOOP } from './config.js';
import { think } from './bots.js';
import { lay, surface, floorAt, free, within } from '../courts/roof.js';
import * as dunk from './dunk.js';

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

// The nearest surface of the court to a point: walls, floor, and whatever stands on it. d is how far (positive inside), and x, y, z point away from it.
// The courts, and the sums, are in courts/roof.js.
export const shell = (p, out) => surface(COURT, p, out), high = (p) => COURT.bumps ? p.y - floorAt(COURT, p.x, p.z) : p.y; // high: how high above the floor

const sh = {};
export const HOOPS = []; // the hoop each team shoots at: x, y, z the middle of the opening, wx, wz where it is fixed to the wall, nx, nz the way it faces
// Puts one of the courts down, for every match and picture from now on
export const court = (id) => lay(id, { COURT, HOOP, THROW, HOOPS, RAMPS }); court('home');
export const endOf = (x, z) => x * HOOPS[0].x + z * HOOPS[0].z > 0 ? 0 : 1; // which of the two hoops is on this side
const out = (h, x, z) => (x - h.wx) * h.nx + (z - h.wz) * h.nz, across = (h, x, z) => (z - h.wz) * h.nx - (x - h.wx) * h.nz; // how far out from the wall a hoop hangs on, and how far along it
const ahead = () => { const [a, b] = HOOPS, x = a.x - b.x, z = a.z - b.z, l = hypot(x, z); return { x: x / l, z: z / l, l: l / 2 }; }; // the way from the second team's hoop to the first's, and half that distance

// The hoop is a D lying flat: straight sides run S out from the wall, then a half circle of radius R.
export function inHoop(x, z, shrink = 0) {
  const h = HOOPS[endOf(x, z)], a = out(h, x, z), w = across(h, x, z);
  return a < HOOP.S ? abs(w) < HOOP.R - shrink : hypot(a - HOOP.S, w) < HOOP.R - shrink;
}
// Push a sphere out of the rim. Returns the impact speed if it hit.
function hitRim(p, v, r, bounce) {
  if (abs(p.y - HOOP.y) > r + 1) return 0; const h = HOOPS[endOf(p.x, p.z)], a = out(h, p.x, p.z); if (a > HOOP.S + HOOP.R + r + 1) return 0;
  const w = across(h, p.x, p.z); let ra, rw; // the nearest bit of the rim
  if (a < HOOP.S) { ra = a; rw = (w < 0 ? -1 : 1) * HOOP.R; }
  else { const l = hypot(a - HOOP.S, w) || 1; ra = HOOP.S + (a - HOOP.S) / l * HOOP.R; rw = w / l * HOOP.R; }
  const n = V(p.x - (h.wx + h.nx * ra - h.nz * rw), p.y - HOOP.y, p.z - (h.wz + h.nz * ra + h.nx * rw)), d = hypot(n.x, n.y, n.z), R = r + HOOP.tube;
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
  constructor({ size = 1, skill = 1, minutes = 3, practice = false, allBots = false, seed = 0, shot = 'aim', court: where = 'home', humans = allBots ? [] : [0] } = {}) { // humans: which cars are driven by people
    // shot: 'aim' the tyres, 'flip' to throw, or 'pop' it up and hit it. In the dunk games: 'jump' by yourself, off a 'ramp', or with a pass and an alley-'oop' to your team-mates
    this.court = court(where).id; // the ground is shared by everything on the page, so the match made last is the one that counts
    this.rs = (seed || (Math.random() * 1e9) | 0) >>> 0; // on the match, so an online copy can carry on from the same place
    this.rand = () => { const s = this.rs = (this.rs + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    Object.assign(this, { size, skill, practice, shot, clock: practice ? 0 : minutes * 60, score: [0, 0], time: 0, overtime: false, events: [], possession: null, dunks: DUNK.games.includes(shot) });
    this.cars = [];
    for (let t = 0; t < (practice ? 1 : 2); t++) for (let i = 0; i < (practice ? shot === 'oop' ? 2 : 1 : size); i++) { // Alley-Oop is no fun alone: a computer driver practises with you
      const human = humans.includes(this.cars.length);
      this.cars.push({
        id: this.cars.length, team: t, slot: i, human, bot: human ? null : { mode: '', t: 0, seed: this.rand() },
        p: V(), v: V(), f: V(1), u: V(0, 1), w: 0, grounded: true, speed: 0,
        prev: { p: V(), f: V(), u: V() }, drifting: false, stun: 0,
        noCatch: 0, safe: 0, was: false, fire: -1, aim: 0.5, back: false, bend: null, sentX: 0, sentZ: 0, // sentX, sentZ: where the ball was when the tyres were let go. bend: thumb steering, -1 left to 1 right, null if the tyres are worked one by one
         shotT: 9, tumble: 9, bumpT: 9, driftT: 9,
        flip: { t: 9, side: 0, back: false, chain: 0, buf: 0, turn: 0, hit: false, leap: 0, shot: false, hop: false, rev: false }, // side: -1 left, 0 both, 1 right. shot: this flip hit the ball in Pop Shot. hop: a short one in mid-air, rev: and that one goes over backwards
        arms: [0, 1].map(() => ({ th: 0, prev: 0, state: 'down', q: 0, om: 0, press: 0, rest: 0, t: 9, was: false, buf: 0, thrown: false })), // left, right
        stats: { pts: 0, shots: 0, makes: 0, threes: 0, steals: 0, blocks: 0, assists: 0, dunks: 0 },
        ...((this.dunks || shot === 'pop') && { dunk: dunk.fresh() }), ...(['aim', 'pop'].includes(shot) && { dodge: { was: false, buf: 0, side: 0, rest: 0, tap: 0, t: 0, pass: false } }), // pass: that button was down. tap: the one tyre that is being pressed, t: for how long
      });
    }
    this.ball = { ...(this.dunks && { oop: null }), p: V(0, 9), v: V(), prev: V(), holder: null, last: null, lastPass: null, shot: null, pop: null, holdT: 0, from: V(), stuck: 0, freeT: 9 }; // pop: popped up by this car and still its ball
    this.path = []; this.pathT = 0; this.turn = [0, 0]; // whose turn it is to start with the ball, per team
    this.faceOff();
  }

  emit(type, data = {}) { this.events.push({ type, ...data }); }

  // Put a car down at rest, facing the hoop it shoots at. `x` counts from the middle toward its own hoop, `z` sideways from there.
  park(c, x, z) {
    const s = c.team === 0 ? -1 : 1, at = this.spot(s * x, z), way = ahead();
    set(c.p, V(at.x, CAR.rideHeight, at.z)); set(c.v, V()); set(c.f, V(-s * way.x, 0, -s * way.z)); set(c.u, V(0, 1));
    Object.assign(c, { w: 0, speed: 0, noCatch: 0, safe: 0, fire: -1, stun: 0, tumble: 9, back: false, drifting: false, grounded: true }); Object.assign(c.flip, { t: 9, chain: 0, buf: 0, turn: 0 }); if (c.dunk) Object.assign(c.dunk, dunk.fresh()); if (c.dodge) Object.assign(c.dodge, { buf: 0, rest: 0, tap: 0 });
    for (const a of c.arms) Object.assign(a, { th: 0, prev: 0, state: 'down', q: 0, om: 0, rest: 0, buf: 0, thrown: false });
    set(c.prev.p, c.p); set(c.prev.f, c.f); set(c.prev.u, c.u);
  }

  // A spot counted from the middle, x along the line from hoop to hoop and z across it. If something stands there, the nearest free one
  spot(x, z) { const w = ahead(); return free(COURT, x * w.x - z * w.z, z * w.x + x * w.z, this.ramps); }

  // Both sides race for a ball in the middle: the start of the game and of overtime (and every ball in Free shoot).
  faceOff(again = false) {
    const row = this.shot === 'ramp' ? [11, -11, 27] : [0, 13, -13]; // clear of the ramps
    for (const c of this.cars) this.park(c, (again ? 32 : 22) + c.slot * 5, row[c.slot]);
    const b = this.ball;
    if (this.practice) set(b.p, V(-6, 4 + floorAt(COURT, -6, 0), 0)); else set(b.p, V(0, 11 + floorAt(COURT, 0, 0), 0));
    set(b.v, V()); b.v.k = 0; set(b.prev, b.p);
    Object.assign(b, { holder: null, last: null, lastPass: null, shot: null, pop: null, stuck: 0 }); if (this.dunks) b.oop = null;
    this.phase = 'ready'; this.phaseT = this.practice ? 0.4 : 2.4; this.beep = 9;
  }

  // After a basket everybody lines up again: the side that was scored on at its own end with the ball, the scorers between them and the other hoop.
  inbound() {
    const t = this.conceded, own = this.cars.filter(c => c.team === t), people = own.filter(c => !c.bot), pick = people.length ? people : own, who = pick[this.turn[t]++ % pick.length];
    const ramp = this.shot === 'ramp', x = ahead().l + HOOP.aim - RESTART.back - (ramp ? 4 : 0), z = ramp ? 16 : 0; let n = 0; // clear of the ramps
    this.park(who, x, z);
    for (const c of own) if (c !== who) { n++; this.park(c, x - 14 - 4 * n, n % 2 ? 17 : -17); }
    for (const c of this.cars) if (c.team !== t) this.park(c, RESTART.guard - (c.slot ? 4 : 0), c.slot ? (c.slot % 2 ? -17 : ramp ? 0 : 17) : z); // one in front of the ball, the others wide
    const b = this.ball; Object.assign(b, { last: null, lastPass: null, shot: null, pop: null, stuck: 0 }); if (this.dunks) b.oop = null; this.grab(who);
    this.phase = 'inbound'; this.phaseT = RESTART.wait; this.emit('inbound', { car: who });
  }
  get waits() { return this.phase === 'inbound'; }
  // online: a computer driver takes over a car whose person dropped out, and hands it back when they return
  hand(c, toBot) {
    c.bot = toBot ? { mode: '', t: 0, seed: this.rand() } : null; c.fire = -1; c.bend = null; c.flip.buf = 0; c.was = !toBot; if (c.dunk) c.dunk.squat = 0; if (c.dodge) Object.assign(c.dodge, { was: !toBot, buf: 0, tap: 0 });
    for (const a of c.arms) { a.was = !toBot; a.buf = 0; if (a.state === 'up') { a.state = 'lower'; a.q = 0; } } // the ball stays on board, and a button already held counts from its next press
  }

  step(input) {
    const dt = STEP; this.time += dt;
    for (const c of this.cars) { set(c.prev.p, c.p); set(c.prev.f, c.f); set(c.prev.u, c.u); for (const a of c.arms) a.prev = a.th; }
    set(this.ball.prev, this.ball.p);

    if (this.phase === 'ready') {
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
          const live = (this.ball.shot || (this.dunks && dunk.up(this))) && this.ball.p.y > 3 && this.away < 3; // a shot in the air still counts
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
    const b = this.ball; if (this.owner || b.oop) return;
    const p = { ...b.p }, v = { ...b.v };
    for (let i = 0; i < 130; i++) { moveBall(p, v, 1 / 40); this.rampBall(p, v); if (i % 4 === 3) this.path.push({ x: p.x, y: p.y, z: p.z, t: (i + 1) / 40 }); }
  }

  // Where the hoop is from this car's point of view.
  aim(c) {
    const h = HOOPS[c.team], D = flat(c.p, h);
    return { D, ang: steerToward(c, h.x - c.p.x, h.z - c.p.z), three: D > THROW.threeLine };
  }

  // Ramp Slam: the ramps are part of the ground, for cars and for the ball.
  get ramps() { return this.shot === 'ramp' ? dunk.ramps : null; }
  ground(p, out) { shell(p, out); if (this.ramps) dunk.onRamp(p, out); return out; }
  rampBall(p, v) {
    if (!this.ramps || p.y > 9) return null; const o = { d: 99 }; dunk.onRamp(p, o); if (o.d >= BALL.radius) return null;
    add(p, o, BALL.radius - o.d); const vn = dot(v, o); if (vn < 0) add(v, o, -vn * (vn > -1.2 ? 1 : 1 + BALL.bounce)); return vn < 0 && { hit: 'ramp', power: -vn };
  }

  // Velocity the ball would leave with. `q` is how high each tyre is aiming (0..1), or null if unused.
  // Always the same high angle, along your nose; the aim is only how far. Nothing steers it to the hoop.
  throwOf(c, [l, r]) {
    const steered = c.bend !== null; if (steered) l = r = max(l ?? 0, r ?? 0);
    const both = l !== null && r !== null, q = both ? (l + r) / 2 : l ?? r ?? 0, side = l !== null ? 1 : -1;
    const yaw = steered ? c.bend * THROW.steerYaw : both ? (l - r) * 0.5 : side * THROW.hookYaw, mul = steered ? lerp(1, THROW.hookPower, abs(c.bend)) : both ? 1 : THROW.hookPower;
    // which way is forward on the floor. Up a wall the ball comes away from it, and goes less far while the nose points nowhere in particular
    const up = norm(V(c.u.x, c.u.y + 1.001, c.u.z)), hx = c.f.x + up.x, hz = c.f.z + up.z, l0 = hypot(hx, hz) || 1, tilt = Math.tan(THROW.angle * PI / 180);
    const far = lerp(THROW.near, THROW.far, q) * mul, out = far * sqrt(GB / (2 * max(1, far * tilt - HOOP.y + this.ball.p.y))), k = out * min(1, l0 * 2.5) / l0;
    const v = V((hx * cos(yaw) - hz * sin(yaw)) * k, out * tilt, (hz * cos(yaw) + hx * sin(yaw)) * k);
    v.k = steered ? c.bend * THROW.steerCurl : both ? 0 : -side * THROW.hookCurl; // steered: leaves toward your thumb and keeps bending that way
    return v;
  }
  // Flip Shot and Pop Shot: straight out over the nose (way: 1) or the tail (-1).
  toss(c, way, out, lift) {
    const up = norm(V(c.u.x, c.u.y + 1.001, c.u.z)), v = V(0, min(0, c.v.y) * 0.5, 0); add(v, up, lift); add(v, c.f, out * way); v.k = 0; return v;
  }
  flipThrow(c, back = c.back) { // dead straight, whichever tyres you flip with
    const way = back ? -1 : 1, sp = max(0, dot(c.v, c.f) * way);
    return this.toss(c, way, FLIPSHOT.out + FLIPSHOT.outSpeed * sp, FLIPSHOT.up + FLIPSHOT.upSpeed * sp);
  }
  popThrow(c) { // dead straight over the nose, also when the car is turning or sliding
    const h = clamp((this.ball.p.y - c.p.y - 2.2) / (POPSHOT.top - 2.2), 0, 1); return this.toss(c, 1, POPSHOT.out + POPSHOT.carry * dot(c.v, c.f), lerp(POPSHOT.low, POPSHOT.high, h));
  }
  // The throw this car would make right now, or null if it isn't lining one up.
  preview(c) {
    const b = this.ball;
    if (b.pop === c) return this.popThrow(c);
    if (b.holder !== c || this.shot === 'pop') return null;
    if (this.shot === 'flip') return this.flipThrow(c);
    const up = this.raised(c); return up[0] === null && up[1] === null ? null : this.throwOf(c, up);
  }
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
    const v = this.throwOf(c, used); this.settle(v, c.sentX - b.p.x, c.sentZ - b.p.z); this.launch(c, v, { hook: c.bend !== null ? abs(c.bend) > 0.5 : !both });
  }
  // The car drives on in the moment between letting go and the ball leaving. This moves the landing by dx, dz to make up for it, so
  // the shot comes down where it pointed when you let go, however fast you were going.
  settle(v, dx, dz) {
    const l = this.landing(this.ball.p, v); if (!l) return;
    const a = (v.k || 0) * l.t, s = a ? sin(a) / v.k : l.t, o = a ? (1 - cos(a)) / v.k : 0, q = s * s + o * o; v.x += (dx * s + dz * o) / q; v.z += (dz * s - dx * o) / q; // landing(), the other way round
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
    const back = c.back, v = this.flipThrow(c), mate = this.mateAhead(c, v, inp);
    this.startFlip(c, side, back ? -1 : 0); c.flip.hit = true;
    if (mate) this.pass(c, mate); else this.launch(c, v, { flip: true, back });
  }
  // Pop Shot: up it goes. It stays over the car, and drops back into the cradle if you leave it.
  popUp(c) { const b = this.ball, safe = c.safe; this.drop(0); b.pop = c; b.last = c; b.v.y = POPSHOT.up + max(0, c.v.y); b.v.k = 0; c.safe = safe; this.emit('pop', { car: c }); }
  popShot(c, inp) {
    const b = this.ball, v = this.popThrow(c), mate = this.mateAhead(c, v, inp), h = b.p.y - c.p.y;
    this.startFlip(c, 0, 0, true); c.flip.hit = true; c.flip.leap = max(0, h - 3);
    if (mate) this.pass(c, mate); else this.launch(c, v, { pop: true });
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
  // Who gets it if this car presses Pass: for a person whoever they point at, the nearest to straight ahead. null: nobody else on this side
  target(c) {
    if (c.bot) return this.openMate(c); let best = null, bs = 1e9;
    for (const o of this.cars) if (o !== c && o.team === c.team) { const s = abs(steerToward(c, o.p.x - c.p.x, o.p.z - c.p.z)) + flat(o.p, c.p) * 0.002; if (s < bs) { bs = s; best = o; } }
    return best;
  }
  get flat() { return this.shot === 'oop' || this.shot === 'pop'; } // passes are a line drive in these
  // How long a pass to this team-mate is in the air. A flat one goes straight at them, so it counts where they will be by then
  passTime(o) {
    const b = this.ball.p, D = flat(o.p, b), t = 0.75 + D / 40, P = PASS; if (!this.flat) return t;
    let q = P.wait + D / P.speed; for (let i = 0; i < 6; i++) q = P.wait + hypot(o.p.x + o.v.x * q - b.x, o.p.z + o.v.z * q - b.z) / P.speed; return clamp(q, P.least, t);
  }
  pass(c, best = this.openMate(c)) {
    const b = this.ball; this.drop(0.6); c.shotT = 0; b.last = c;
    const t = this.passTime(best), q = within(COURT, best.p.x + best.v.x * t, best.p.z + best.v.z * t, 5);
    const to = V(q.x, 2 + floorAt(COURT, q.x, q.z), q.z); if (this.flat && !best.grounded) to.y = max(to.y, best.p.y + 1 + best.v.y * t - dunk.pull(best) * t * t / 2); // up to somebody in the air
    set(b.v, V((to.x - b.p.x) / t, (to.y - b.p.y) / t + GB * t / 2, (to.z - b.p.z) / t)); b.v.k = 0;
    b.lastPass = { from: c, t: this.time, ...(this.flat && { to: best }) };
    this.emit('pass', { car: c, to: best });
  }

  drop(noCatch) {
    const b = this.ball, c = this.owner; if (!c) return;
    b.holder = b.pop = null; b.shot = null; b.freeT = 0; if (this.dunks) { b.oop = null; Object.assign(c.dunk, { squat: 0, slam: -1, oop: 0 }); } c.noCatch = noCatch; c.fire = -1;
    this.pathT = 0;
  }

  grab(c) {
    const b = this.ball;
    if (b.last && b.last.team !== c.team && b.lastPass) b.lastPass = null;
    const turnover = this.possession !== null && this.possession !== c.team;
    b.holder = c; b.pop = null; b.shot = null; if (this.dunks) b.oop = null; b.v.k = 0; b.holdT = 0; set(b.from, b.p); b.last = c; c.safe = SCOOP.protect * (c.human ? SCOOP.human[this.skill] : 1);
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
  startFlip(c, side, thr, shot = false) { // shot: the car turns over but gets no speed from it, and it doesn't count toward a chain
    const F = c.flip, vf = dot(c.v, c.f), late = F.t - FLIP.time;
    Object.assign(F, { chain: late < FLIP.chain && !shot && !F.shot ? min(3, F.chain + 1) : 0, t: 0, side, shot, back: false, hit: false, buf: 0, leap: 0, hop: false, rev: false, turn: side * FLIP.turn });
    // pulling back: a half flip. The car is the same both ways up, so it lands facing the other way.
    if (thr < -0.3) { F.back = true; for (const v of [c.f, c.prev.f]) { v.x *= -1; v.y *= -1; v.z *= -1; } c.w = 0; F.turn = 0; F.side = 0; }
    const v = F.back ? -vf : vf, top = FLIP.top + FLIP.chainTop * F.chain, go = max(v, min(top, max(FLIP.min, v + FLIP.kick)));
    if (!shot) add(c.v, c.f, go - v);
    this.whipFor(c); this.emit('flip', { car: c, chain: F.chain, side: F.side, back: F.back, shot });
  }
  whipFor(c) { c.arms.forEach((a, i) => { if (a.state !== 'whip' && (!c.flip.side || (i ? 1 : -1) === c.flip.side)) Object.assign(a, { state: 'whip', t: 0, om: PI / 0.34, thrown: false }); }); }

  // Long Shot, with the ball: roll to a side or jump forward and keep it. inp.roll: -1 left, 0 forward, 1 right, or nothing.
  // A quick tap of one tyre is a roll as well. Returns true at the moment such a tap ends, so that it doesn't throw the ball.
  // Pop Shot: only the two rolls, as soon as one tyre is pressed, also while the ball is up in the air over the car.
  dodge(c, inp, dt) {
    const D = c.dodge, F = c.flip, pop = this.shot === 'pop', held = pop ? this.owner === c : this.ball.holder === c, want = inp.roll != null && !(pop && held && !inp.roll), [l, r] = [!!inp.left, !!inp.right], fresh = (l && !c.arms[0].was) || (r && !c.arms[1].was); let tapped = false;
    D.rest = max(0, D.rest - dt); D.buf = max(0, D.buf - dt);
    if (want && !D.was) { if (held) Object.assign(D, { side: inp.roll, buf: FLIP.buffer }); else Object.assign(F, { want: inp.roll, buf: FLIP.buffer }); } D.was = want;
    if (pop) { if (held && fresh && l !== r) Object.assign(D, { side: l ? -1 : 1, buf: FLIP.buffer }); }
    else if (!held || inp.aim == null || (l && r)) D.tap = 0; else if (fresh) Object.assign(D, { tap: l ? -1 : 1, t: 0 });
    else if (D.tap) { D.t += dt; if (!l && !r) { if (D.t < DODGE.tap) { Object.assign(D, { side: D.tap, buf: FLIP.buffer }); tapped = true; } D.tap = 0; } }
    if (!D.buf || D.rest || !held || c.stun > 0 || c.fire >= 0 || F.t < FLIP.time + FLIP.rest || !(c.grounded || high(c.p) < 2.6)) return tapped;
    for (const a of c.arms) if (a.state === 'up') Object.assign(a, { state: 'lower', q: 0 }); // out of a shot: the ball stays on board
    const was = hypot(c.v.x, c.v.y, c.v.z); this.startFlip(c, D.side, D.side ? 0 : inp.throttle); F.hit = true; F.chain = 0; D.buf = 0; D.rest = DODGE.rest;
    const now = hypot(c.v.x, c.v.y, c.v.z), top = max(was, D.side ? DODGE.side : DODGE.top); if (now > top) for (const k of ['x', 'y', 'z']) c.v[k] *= top / now;
    return tapped;
  }

  stepArms(c, inp, dt) {
    const tapped = !!c.dodge && this.dodge(c, inp, dt), rolling = !!c.dodge && inp.aim != null && this.flipping(c); // rolling: a shot has to wait until the car is back on its wheels
    const b = this.ball, held = b.holder === c && this.shot === 'aim', trick = this.shot !== 'aim' && this.owner === c, F = c.flip, live = c.stun <= 0, fake = !!inp.fake && held && c.fire < 0, up = c.arms.some(a => a.state === 'up'); let edge = 0;
    F.t += dt; F.buf = max(0, F.buf - dt); c.back = inp.throttle < -0.3 && dot(c.v, c.f) < 2; if (c.dunk) c.dunk.push = dunk.pushes(inp);
    if (held && inp.aim != null) c.aim = up ? lerp(c.aim, clamp(inp.aim, 0, 1), 1 - exp(-THROW.aimEase * dt)) : clamp(inp.aim, 0, 1);
    if (fake && up) this.emit('fake', { car: c, q: max(...c.arms.map(a => a.q)) });
    if (inp.left || inp.right) { const to = inp.bend ?? null; c.bend = to === null || c.bend === null || !up ? to : lerp(c.bend, to, 1 - exp(-THROW.steerEase * dt)); } // letting go keeps the last aim
    c.arms.forEach((a, i) => {
      const want = !!(i ? inp.right : inp.left), press = want && !a.was; a.was = want; a.t += dt; a.rest = max(0, a.rest - dt); a.buf = press ? 0.3 : want ? max(0, a.buf - (rolling ? 0 : dt)) : 0;
      if (press) edge |= i ? 2 : 1;
      // Only a fresh press loads a throw, so scooping the ball mid-flip never fires it by accident.
      if (held && a.buf > 0 && a.state === 'down' && a.rest <= 0 && live && !rolling) Object.assign(a, { state: 'up', press: 0, th: 0, q: 0, buf: 0 });
      if (a.state === 'up') {
        if (fake || tapped) { a.state = 'lower'; a.q = 0; return; } // pump fake: the ball stays put
        a.press += dt;
        if (inp.aim != null) { // you aim: the tyres come straight up and tilt with it
          const to = ARM.top * (0.3 + 0.7 * c.aim); a.th += clamp(to - a.th, -9 * dt, ARM.top / ARM.ready * dt); a.om = 0; a.q = c.aim;
        } else { a.om = a.th < ARM.top ? ARM.top / ARM.raiseTime : 0; a.th = min(ARM.top, a.th + a.om * dt); a.q = a.th / ARM.top; } // computer drivers sweep from low to high
        // `sent` keeps the aim: the tyre can be round and home before the ball leaves
        if (!want || !held) { if (inp.aim != null) a.q = c.aim; Object.assign(a, { state: 'whip', t: 0, om: ARM.whip + ARM.whipPower * a.q, thrown: held, sent: a.q }); if (held && c.fire < 0) { c.fire = ARM.grace; c.sentX = b.p.x; c.sentZ = b.p.z; } }
      } else if (a.state === 'lower') {
        a.th = max(0, a.th - ARM.lower * dt); if (!a.th) Object.assign(a, { state: 'down', om: 0 });
      } else if (a.state === 'whip') {
        a.th += a.om * dt;
        if (a.th >= PI) Object.assign(a, { state: 'down', th: 0, q: 0, om: 0, rest: ARM.recover }); // the car is the same either way up
      }
    });
    if (this.shot === 'pop' && trick) { if (inp.left && inp.right && edge) { F.buf = FLIP.buffer; F.want = 0; } } // one tyre alone rolls the car, see dodge()
    else if (!held && edge) {
      // the second tyre a moment after the first turns a side roll into a straight flip
      if (F.t < 0.09 && F.side && !F.hop && edge === (F.side < 0 ? 2 : 1)) { F.side = 0; F.turn = 0; if (c.dunk && c.grounded && !c.dunk.push && dunk.guards(this, c)) dunk.spring(this, c); else this.whipFor(c); }
      else { F.buf = FLIP.buffer; F.want = edge === 3 ? 0 : edge === 1 ? -1 : 1; }
    }
    if (this.shot === 'pop') { // its own button for a pass, with the ball on the car or up in the air. inp.roll 0: the key that jumps forward in Long Shot
      const want = !!inp.pass || inp.roll === 0, to = want && !c.dodge.pass && trick && live && (b.pop === c || b.holdT > 0.12) ? this.target(c) : null; c.dodge.pass = want; if (to) { F.buf = 0; dunk.hand(this, c, to); }
    }
    if (held || (trick && b.holder === c && b.holdT < FLIPSHOT.wait)) F.buf = 0; // mashing flip as you get the ball never throws it away
    if (this.dunks) dunk.hold(this, c, inp, edge, dt);
    if (F.buf > 0 && F.t >= FLIP.time + FLIP.rest && live) {
      if (this.dunks) dunk.press(this, c, F.want, inp); else if (!trick) { if (!c.dunk || !dunk.defend(this, c, F.want, inp)) this.startFlip(c, F.want, inp.throttle); }
      else if (this.shot === 'flip') this.flipShot(c, F.want, inp);
      else if (b.pop === c) this.popShot(c, inp);
      else { F.buf = 0; if (inp.pass) this.pass(c); else this.popUp(c); }
    }
    if (c.fire >= 0) { c.fire -= dt; if (!held) c.fire = -1; else if (c.fire < 0) this.fling(c); }
    c.was = !!(inp.left || inp.right);
  }

  // What a flip does to the ball: takes it off a rival, blocks a shot, or bats a high one forward.
  flipHits(c) {
    const b = this.ball, h = b.holder; if (b.oop?.by.team === c.team) return false; if (c.flip.hit || !(this.flipping(c) || (c.dunk && dunk.reaching(c))) || (h && (h.team === c.team || h.safe > 0)) || (b.pop && (b.pop.team === c.team || b.pop.safe > 0))) return false;
    const o = h ? h.p : b.p, d = V(o.x - c.p.x, o.y - c.p.y, o.z - c.p.z), D = hypot(d.x, d.y, d.z);
    if (c.dunk && dunk.reaching(c) && !dunk.upThere(this, c)) { if (!this.flipping(c)) return false; }
    else if (c.dunk && dunk.reaching(c)) { const at = V(b.p.x - c.p.x, b.p.y - c.p.y, b.p.z - c.p.z); if (min(D, hypot(at.x, at.y, at.z)) > dunk.near(this, h)) return false; dunk.swat(this, c); return true; }
    if (h) { if (D > FLIP.steal || dot(d, c.f) < -0.15 * D) return false; this.take(h, c); return true; }
    const block = !!b.pop || (b.oop && b.oop.by.team !== c.team) || (b.shot && b.shot.by.team !== c.team);
    if (D > FLIP.swat || (b.shot && !block) || c.noCatch > 0 || (!block && dot(d, c.u) < SCOOP.high)) return false;
    c.flip.hit = true; set(b.v, V(c.f.x * 22 + c.v.x * 0.25, 16, c.f.z * 22 + c.v.z * 0.25)); b.v.k = 0; b.shot = b.pop = null; if (this.dunks) b.oop = null; b.freeT = 0; b.last = c; this.pathT = 0; c.noCatch = 0.3;
    if (block) { c.stats.blocks++; this.emit('block', { car: c }); return true; }
    if (this.isShot(c, b.v)) { const s = this.aim(c); b.shot = { by: c, value: s.three ? 3 : 2, D: s.D, volley: true }; c.stats.shots++; }
    this.emit('bat', { car: c, power: 20 }); return true;
  }

  stepCar(c, inp, dt) {
    if (this.waits) { // standing still. A button held through this can raise the ball in Long Shot, but never throws it away
      c.arms.forEach((a, i) => { a.was = (this.shot !== 'aim' || this.ball.holder !== c) && !!(i ? inp.right : inp.left); }); if (c.dodge) { c.dodge.was = inp.roll != null; c.dodge.pass = !!inp.pass || inp.roll === 0; } return;
    }
    const held = this.owner === c;
    for (const k of ['noCatch', 'safe', 'stun']) c[k] = max(0, c[k] - dt);
    c.shotT += dt; c.tumble += dt; c.bumpT += dt;
    this.stepArms(c, inp, dt);
    if (c.dunk && dunk.fly(this, c, dt)) return; // on its way over the rim, nothing else moves it

    // ── contact with the floor, ramps and walls ──
    this.ground(c.p, sh);
    const n = V(sh.x, sh.y, sh.z), ground = sh.d < CAR.rideHeight + 0.06 && n.y > -0.5, wall = 1 - clamp(n.y / 0.5, 0, 1);
    if (ground && !c.grounded && dot(c.v, n) < -8) this.emit('land', { car: c });
    if (c.dunk) dunk.leave(this, c, ground);
    c.grounded = ground;
    const k = 1 - exp(-(ground ? 13 : 3.2) * dt);
    add(c.u, ground ? V(n.x - c.u.x, n.y - c.u.y, n.z - c.u.z) : V(-c.u.x, 1 - c.u.y, -c.u.z), k); norm(c.u);
    add(c.f, c.u, -dot(c.f, c.u)); norm(c.f);

    const F = c.flip, flip = this.flipping(c), weak = c.stun > 0 ? 0.25 : 1, steer = clamp(inp.steer, -1, 1) * weak, thr = clamp(inp.throttle, -1, 1) * weak, aiming = held && (this.ball.pop === c || c.arms[0].state === 'up' || c.arms[1].state === 'up');
    const vf = dot(c.v, c.f), sp = abs(vf); c.speed = vf;
    c.drifting = inp.drift && ground; c.driftT = c.drifting ? 0 : c.driftT + dt;
    let rate = steer * lerp(CAR.turnSlow, CAR.turnFast, clamp(sp / FLIP.top, 0, 1)) * (c.drifting ? CAR.driftTurn : 1) * (aiming ? CAR.aimTurn : 1);
    if (vf < -1.5 && !inp.direct) rate = -rate;
    if (!ground) rate *= CAR.airTurn;
    c.w += (rate - c.w) * (1 - exp(-(abs(rate) > abs(c.w) && rate * c.w >= 0 ? CAR.turnEase : CAR.turnStop) * dt)); // builds gently, stops at once
    const r = cross(c.f, c.u), kick = clamp(F.turn, -FLIP.turn / 0.2 * dt, FLIP.turn / 0.2 * dt), t = c.w * dt + kick; F.turn -= kick; // a side flip carves you round
    const spin = (o, r, t) => set(o, V(o.x * cos(t) + r.x * sin(t), o.y * cos(t) + r.y * sin(t), o.z * cos(t) + r.z * sin(t)));
    spin(c.f, r, t); norm(c.f);
    // most of the momentum comes round with the nose, so a turn is a turn and not a slide
    if (ground) spin(c.v, cross(c.v, c.u), t * (c.drifting && !flip ? CAR.driftFollow : CAR.follow));

    c.v.y -= (c.dunk ? dunk.pull(c) : G) * dt;
    if (ground) {
      const vn = dot(c.v, n); if (vn < 0) add(c.v, n, -vn);
      const climb = n.y < 0.4 ? clamp((CAR.maxHeight - c.p.y) / 4, 0, 1) : 1; // wall-riding fades out near the top
      const top = CAR.maxSpeed * (held ? CAR.carrySpeed * (aiming ? CAR.aimSpeed : 1) * (c.dunk?.squat ? dunk.hopOf(this).slow : 1) : 1) * (1 - CAR.cornerSlow * abs(steer) * (c.drifting ? 0 : 1));
      let v = dot(c.v, c.f), side = V(c.v.x - c.f.x * v, c.v.y - c.f.y * v, c.v.z - c.f.z * v);
      if (flip) { // committed: the flip carries you
      } else if (thr * v < -0.5) v += sign(thr) * min(CAR.brake * dt, abs(v) + 0.5);
      else if (abs(thr) > 0.05) {
        const lim = (thr > 0 ? top : CAR.reverseSpeed) * abs(thr);
        const soft = F.shot && c.shotT < POPSHOT.afterFor && abs(v) > CAR.maxSpeed / 2 ? POPSHOT.after : 1; // after a Pop Shot it eases back up to speed
        if (abs(v) < lim) v += thr * CAR.accel * soft * (1.15 - abs(v) / top) * climb * dt;
        else v -= sign(v) * min(abs(v) - lim, FLIP.fade * (held && this.ramps ? RAMPS.fade : 1) * dt);
      } else v -= sign(v) * min(abs(v), (abs(v) > top ? FLIP.fade : CAR.coast) * (c.drifting ? 0.3 : 1) * dt);
      // slow cars can't cling to a wall: they peel off and drop
      const cling = 1 - wall * (1 - clamp(abs(v) / 18, 0.06, 1));
      const g = exp(-(c.drifting && !flip ? CAR.driftGrip : c.stun > 0 || c.bumpT < 0.3 ? CAR.hitGrip : lerp(lerp(CAR.driftOut, CAR.grip, min(1, c.driftT / 0.3)), CAR.wallGrip, wall)) * cling * dt);
      if (!c.drifting && c.stun <= 0 && c.bumpT > 0.3 && thr > 0 && v >= 0) v = max(v, min(top, v + hypot(side.x, side.y, side.z) * (1 - g) * 0.7)); // coming out of a drift, the slide turns into speed
      set(c.v, V(c.f.x * v + side.x * g, c.f.y * v + side.y * g, c.f.z * v + side.z * g));
      if (sh.d < CAR.rideHeight) add(c.p, n, (CAR.rideHeight - sh.d) * 0.35);
    } else {
      const push = thr && this.ball.oop?.by.team === c.team && dunk.meets(this, c, OOP.catch) >= 0 ? 0 : thr * CAR.airPush * (this.dunks || c.dunk?.up ? DUNK.push : 1) * dt; c.v.x += c.f.x * push; c.v.z += c.f.z * push; // on its way to a lob, a thumb still on the stick doesn't carry it past
    }
    // above the rim with the ball, off the throttle: lean toward the middle of the hoop, so a decent line is a dunk
    if (this.ball.holder === c && c.p.y > HOOP.y && (!ground || wall > 0.9) && thr < 0.3) {
      const h = HOOPS[endOf(c.p.x, c.p.z)], D = flat(c.p, h), g = exp(-3 * dt);
      if (D < CAR.dunkFrom && D > 0.3) { c.v.x = c.v.x * g + (h.x - c.p.x) / D * CAR.dunkPull * dt; c.v.z = c.v.z * g + (h.z - c.p.z) / D * CAR.dunkPull * dt; }
    }
    // a car never carries enough lift to rise past maxHeight
    c.v.y = min(c.v.y, sqrt(2 * (c.dunk ? dunk.pull(c) : G) * max(0, CAR.maxHeight - c.p.y)));
    const y = c.p.y; add(c.p, c.v, dt);
    // the hoop is solid to cars too, and its net only opens downwards
    if (c.p.y > HOOP.y - 5 && out(HOOPS[endOf(c.p.x, c.p.z)], c.p.x, c.p.z) < 12) {
      let hit = 0;
      for (const q of [-0.9, 0.9]) { const e = V(c.p.x + c.f.x * q, c.p.y + c.f.y * q, c.p.z + c.f.z * q), o = V(e.x, e.y, e.z); hit = max(hit, hitRim(e, c.v, 1.2, 0.25)); add(c.p, V(e.x - o.x, e.y - o.y, e.z - o.z), 1); }
      if (underNet(c.p, c.v, 1.2)) { hit = max(hit, c.v.y); c.v.y = -3; }
      if (hit > 4) this.emit('bounce', { hit: 'rim', power: hit * 0.6, car: c });
      if (y >= HOOP.y - 0.5 && c.p.y < HOOP.y - 0.5 && inHoop(c.p.x, c.p.z)) this.emit('thru', { car: c, end: endOf(c.p.x, c.p.z) });
    }
    this.ground(c.p, sh); if (sh.d < CAR.rideHeight * 0.8) add(c.p, sh, CAR.rideHeight * 0.8 - sh.d);
  }

  bumpCars() {
    if (this.waits) return; const cs = this.cars, R = 1.5;
    for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
      const a = cs[i], b = cs[j];
      if (flat(a.p, b.p) > 6) continue;
      let deep = 0, n = null;
      for (const s of [-0.95, 0.95]) for (const q of [-0.95, 0.95]) {
        const d = V(b.p.x + b.f.x * q - a.p.x - a.f.x * s, b.p.y + b.f.y * q - a.p.y - a.f.y * s, b.p.z + b.f.z * q - a.p.z - a.f.z * s);
        const l = hypot(d.x, d.y, d.z); if (2 * R - l > deep) { deep = 2 * R - l; n = d; }
      }
      if (!n) continue;
      n.y *= 0.2; norm(n); add(a.p, n, -deep / 2); add(b.p, n, deep / 2);
      const rel = dot(b.v, n) - dot(a.v, n);
      if (rel >= 0) continue;
      const J = -rel * 0.75; add(a.v, n, -J); add(b.v, n, J);
      const hard = -rel; if (hard > 4) a.bumpT = b.bumpT = 0;
      if (hard > 4) this.emit('bump', { a, b, power: hard, p: V((a.p.x + b.p.x) / 2, 1, (a.p.z + b.p.z) / 2) });
      // a plain bump only shoves. Flip into a rival and they go rolling.
      if (a.team !== b.team && hard > FLIP.knock && this.flipping(a) !== this.flipping(b)) {
        const by = this.flipping(a) ? a : b, c = by === a ? b : a;
        if (this.ball.holder !== c && c.stun <= 0) { this.roll(c, by); this.emit('wreck', { car: c, by }); }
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
      if (this.dunks && c.dunk.slam >= 0) dunk.swing(c, b.p); // the car turns over and brings the ball down under it
      set(b.v, c.v);
      // ride it down through the ring yourself: that's a dunk
      if (was >= HOOP.y && b.p.y < HOOP.y && c.v.y < 0 && this.phase === 'play' && inHoop(b.p.x, b.p.z)) { const d = { ...c.dunk }; this.drop(0.8); if (this.dunks) Object.assign(c.dunk, d); b.last = c; this.basket(endOf(b.p.x, b.p.z), c); return; }
      if (this.phase === 'play') for (const o of this.cars) if (o !== c && flat(o.p, c.p) < 9 && this.flipHits(o)) return;
      return;
    }
    const y = b.p.y; b.freeT += dt; this.pull(dt);
    const h = b.oop ? dunk.float(this, dt) : b.pop ? this.floatBall(dt) : moveBall(b.p, b.v, dt) || this.rampBall(b.p, b.v); if (b.holder) return;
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
      if (!b.oop && inHoop(b.p.x, b.p.z)) { const by = b.pop; if (by) this.drop(0.8); this.basket(endOf(b.p.x, b.p.z), by); return; }
    }
    if (this.phase !== 'play') return;
    for (const c of this.cars) {
      const d = V(b.p.x - c.p.x, b.p.y - c.p.y, b.p.z - c.p.z);
      if (hypot(d.x, d.y, d.z) > 8) continue;
      if (this.flipHits(c)) continue; if (b.pop || b.oop) continue;
      if (b.shot && b.shot.by === c && !b.shot.touched) continue; // your own shot flies past you: driving in after it never spoils it
      const l0 = (this.lift(c, 0) + this.lift(c, 1)) / 2, rr = cross(c.f, c.u), lf = dot(d, c.f), lu = dot(d, c.u) - l0, lr = dot(d, rr);
      // near is good enough: it hops into the cradle from any side. Only a ball that was just thrown is off limits.
      const mine = b.lastPass?.to === c && b.freeT < 2; // a flat pass is quick, but it was meant for this one
      if (c.noCatch <= 0 && c.stun <= 0 && b.freeT > (mine ? 0.08 : 0.35) && !(b.shot && b.v.y > 0) && hypot(lf - 0.5, lr) < (this.flipping(c) ? SCOOP.flipReach : SCOOP.reach) && lu > -2.2 && lu < SCOOP.high
        && (hypot(b.v.x - c.v.x, b.v.y - c.v.y, b.v.z - c.v.z) < SCOOP.catchSpeed || mine)) { this.grab(c); return; }
      if (b.lastPass?.to && b.last === c && b.lastPass.from === c && b.freeT < 0.3) continue; // a flat pass leaves over your own bonnet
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
    const b = this.ball, c = b.pop, p = b.p, k = 1 - exp(-16 * dt), rest = c.p.y + 0.6 + BALL.radius, vy = b.v.y - POPSHOT.gravity * dt;
    p.x += c.v.x * dt; p.z += c.v.z * dt; p.x += (c.p.x - p.x) * k; p.z += (c.p.z - p.z) * k; p.y += vy * dt; set(b.v, V(c.v.x, vy, c.v.z));
    if (underNet(p, b.v, BALL.radius)) b.v.y = -4;
    // it can't float into the hoop by itself: it stops at the front of the rim, and you have to hit it
    const h = HOOPS[endOf(p.x, p.z)], edge = HOOP.S + HOOP.R + BALL.radius + 0.4, a = out(h, p.x, p.z);
    if (p.y > HOOP.y - 3.5 && c.p.y < HOOP.y && out(h, b.prev.x, b.prev.z) >= edge - 0.01 && a < edge && abs(across(h, p.x, p.z)) < HOOP.R + BALL.radius) { p.x += h.nx * (edge - a); p.z += h.nz * (edge - a); }
    if (flat(p, c.p) > 6) { b.pop = null; b.freeT = 0; b.v.x = b.v.z = 0; return null; }
    if (c.stun > 0 || this.phase !== 'play') { b.pop = null; b.freeT = 0; return null; } // knocked over: it's loose
    const hit = hitRim(p, b.v, BALL.radius, BALL.rimBounce); if (hit) { b.pop = null; b.freeT = 0; return { hit: 'rim', power: hit }; }
    if (b.v.y < 0 && p.y <= rest + 0.15) { b.pop = null; b.holder = c; b.holdT = 0; set(b.from, p); this.emit('catch', { car: c }); }
    return null;
  }

  // A loose ball leans toward any car close to it, so a near miss still counts.
  pull(dt) {
    const b = this.ball; if (this.phase !== 'play' || b.shot || b.pop || b.oop || b.freeT < 0.35) return;
    for (const c of this.cars) {
      const x = c.p.x + c.f.x - b.p.x, z = c.p.z + c.f.z - b.p.z, D = hypot(x, z); if (D > SCOOP.pullFrom || D < 0.5 || c.noCatch > 0 || c.stun > 0 || abs(b.p.y - c.p.y) > 6) continue;
      const k = SCOOP.pull * (0.35 + 0.65 * (1 - D / SCOOP.pullFrom)) * dt / D; b.v.x += x * k; b.v.z += z * k;
    }
  }

  basket(team, dunker = null) {
    const b = this.ball, s = b.shot && b.shot.by.team === team ? b.shot : null;
    const D = this.dunks && dunker?.dunk, pts = s ? s.value : D ? dunk.worth(dunker) : 2, slam = !!D && D.slam >= 0, tricks = D ? min(DUNK.most, D.tricks) : 0, oop = !!D && !!D.oop;
    const by = s ? s.by : dunker && dunker.team === team ? dunker : b.last && b.last.team === team ? b.last : null;
    this.score[team] += pts;
    if (by) { by.stats.pts += pts; if (s) { by.stats.makes++; if (pts === 3) by.stats.threes++; } else if (by === dunker) { if (!slam) by.stats.shots++; by.stats.makes++; by.stats.dunks++; } }
    let assist = null;
    if (by && b.lastPass && b.lastPass.from !== by && b.lastPass.from.team === team && this.time - b.lastPass.t < 7) { assist = b.lastPass.from; assist.stats.assists++; }
    b.v.x *= 0.2; b.v.z *= 0.2; b.v.y = slam ? -30 : max(b.v.y, -9);
    this.conceded = 1 - team; this.possession = null;
    this.phase = 'goal'; this.phaseT = this.practice ? 1.1 : RESTART.cheer;
    this.emit('basket', { team, pts, by, assist, swish: s && !s.touched, dunk: !!dunker, hook: !!s?.hook, volley: !!s?.volley, flip: !!s?.flip, back: !!s?.back, pop: !!s?.pop, hoop: HOOPS[team], ...(this.dunks && { slam, tricks, oop }) });
    b.shot = null; b.lastPass = null;
  }
}
