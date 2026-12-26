// Game simulation. No rendering in here, so it also runs in Node for tests.
import { CAR, ARM, THROW, BALL, WORLD, COURT, HOOP, PADS } from './config.js';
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
      const f = -vn > 1.2 ? 0.985 : exp(-0.35 * dt);
      v.x *= f; v.z *= f;
      hit = sh.y > 0.7 ? 'floor' : 'wall'; power = -vn;
    }
  }
  const k = hitRim(p, v, r, BALL.rimBounce); if (k) { hit = 'rim'; power = k; }
  if (underNet(p, v, r)) { v.y *= -0.3; hit = 'net'; power = 3; }
  if (hit && v.k) v.k *= hit === 'floor' ? 0 : 0.4;
  return hit && { hit, power };
}

// Steering that points a car along a world direction (bots, and the easy touch stick).
export function steerToward(c, dx, dz) {
  const r = cross(c.f, c.u), l = hypot(dx, dz) || 1;
  // measure in the surface plane so it still works on the ramps
  const d = V(dx / l, 0, dz / l); add(d, c.u, -dot(d, c.u));
  return atan2(dot(d, r), dot(d, c.f));
}

export class Match {
  constructor({ size = 1, skill = 1, minutes = 3, practice = false, allBots = false, seed = 0 } = {}) {
    let s = (seed || (Math.random() * 1e9) | 0) >>> 0;
    this.rand = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    Object.assign(this, { size, skill, practice, clock: practice ? 0 : minutes * 60, score: [0, 0], time: 0, overtime: false, events: [], possession: null });
    this.cars = [];
    for (let t = 0; t < (practice ? 1 : 2); t++) for (let i = 0; i < (practice ? 1 : size); i++) {
      const human = t === 0 && i === 0 && !allBots;
      this.cars.push({
        id: this.cars.length, team: t, slot: i, human, bot: human ? null : { mode: '', t: 0, seed: this.rand() },
        p: V(), v: V(), f: V(1), u: V(0, 1), w: 0, boost: 40, grounded: true, speed: 0,
        prev: { p: V(), f: V(), u: V() }, boosting: false, drifting: false,
        noCatch: 0, safe: 0, was: false, stealCd: 0, fire: -1, shotT: 9, tumble: 9, thru: 0,
        arms: [0, 1].map(() => ({ th: 0, prev: 0, state: 'down', q: 0, om: 0, press: 0, rest: 0, t: 9, hit: false })), // left, right
        stats: { pts: 0, shots: 0, makes: 0, threes: 0, steals: 0, blocks: 0, assists: 0, dunks: 0 },
      });
    }
    this.pads = PADS.map(([x, z, big]) => ({ x, z, big, t: 0 }));
    this.ball = { p: V(0, 9), v: V(), prev: V(), holder: null, last: null, lastPass: null, shot: null, holdT: 0, from: V(), stuck: 0, away: 0 };
    this.path = []; this.pathT = 0;
    this.faceOff(null);
  }

  emit(type, data = {}) { this.events.push({ type, ...data }); }

  faceOff(conceded) {
    const row = [0, 13, -13];
    for (const c of this.cars) {
      const s = c.team === 0 ? -1 : 1;
      const back = conceded === null ? 22 : conceded === c.team ? 16 : 26;
      set(c.p, V(s * (back + c.slot * 5), CAR.rideHeight, row[c.slot]));
      set(c.v, V()); set(c.f, V(-s)); set(c.u, V(0, 1));
      Object.assign(c, { w: 0, speed: 0, boost: max(c.boost, 40), noCatch: 0, safe: 0, fire: -1 });
      for (const a of c.arms) Object.assign(a, { th: 0, prev: 0, state: 'down', q: 0, om: 0, rest: 0 });
      set(c.prev.p, c.p); set(c.prev.f, c.f); set(c.prev.u, c.u);
    }
    const b = this.ball;
    if (this.practice) set(b.p, V(-6, 4, 0)); else set(b.p, V(0, 11, 0));
    set(b.v, V()); b.v.k = 0; set(b.prev, b.p);
    Object.assign(b, { holder: null, last: null, lastPass: null, shot: null, stuck: 0 });
    this.phase = 'ready'; this.phaseT = this.practice ? 0.4 : 2.4; this.beep = 9;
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
        if (!this.practice && this.clock <= 0) this.startOvertime(); else this.faceOff(this.conceded);
        return;
      }
    }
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
      const inp = c.bot ? think(this, c, dt) : input;
      this.stepCar(c, inp, dt);
    }
    this.bumpCars();
    this.stepBall(dt);
    for (const pad of this.pads) {
      if (pad.t > 0) { pad.t -= dt; continue; }
      for (const c of this.cars) if (c.boost < 100 && c.p.y < 2 && hypot(c.p.x - pad.x, c.p.z - pad.z) < (pad.big ? 2.7 : 2.1)) {
        c.boost = min(100, c.boost + (pad.big ? 70 : 18)); pad.t = pad.big ? 8 : 3.5;
        this.emit('pad', { car: c, big: pad.big }); break;
      }
    }
  }

  startOvertime() { this.overtime = true; this.clock = 0; this.emit('overtime'); this.faceOff(null); }
  finish() { this.phase = 'over'; this.winner = this.score[0] > this.score[1] ? 0 : 1; this.emit('over', { winner: this.winner }); }

  // One shared forecast of where the loose ball goes, used by every bot.
  predict() {
    this.pathT = 0.12; this.path.length = 0;
    const b = this.ball; if (b.holder) return;
    const p = { ...b.p }, v = { ...b.v };
    for (let i = 0; i < 130; i++) { moveBall(p, v, 1 / 40); if (i % 4 === 3) this.path.push({ x: p.x, y: p.y, z: p.z, t: (i + 1) / 40 }); }
  }

  // Where the hoop is from this car's point of view.
  aim(c) {
    const h = HOOPS[c.team], D = flat(c.p, h);
    return { D, ang: steerToward(c, h.x - c.p.x, h.z - c.p.z), three: D > THROW.threeLine };
  }

  // Velocity the ball would leave with. `q` is how far each tyre was raised (0..1), or null if unused.
  // Pure physics: your nose, your speed, your power. Nothing steers it to the hoop.
  throwOf(c, [l, r]) {
    const both = l !== null && r !== null, q = both ? (l + r) / 2 : l ?? r ?? 0, side = l !== null ? 1 : -1;
    const yaw = both ? (l - r) * 0.5 : side * THROW.hookYaw, mul = both ? 1 : THROW.hookPower;
    const right = cross(c.f, c.u), up = norm(V(c.u.x, c.u.y + 1.001, c.u.z));
    const out = (THROW.out + THROW.outPower * q) * mul, lift = (THROW.up + THROW.upPower * sqrt(q)) * mul;
    const v = V(c.v.x, c.v.y, c.v.z);
    add(v, c.f, out * cos(yaw)); add(v, right, out * sin(yaw)); add(v, up, lift);
    v.k = both ? 0 : -side * THROW.hookCurl;
    return v;
  }
  // Power on each raised tyre right now, for the HUD, the aiming dots and the bots.
  raised(c) { return c.arms.map(a => a.state === 'up' ? a.q : null); }

  // Where a flight comes back down to rim height, or null if it never gets there.
  landing(p, v) {
    const k = v.y * v.y - 2 * GB * (HOOP.y - p.y); if (k < 0) return null;
    const t = (v.y + sqrt(k)) / GB; return { x: p.x + v.x * t, z: p.z + v.z * t, t };
  }
  // Does this look like a shot, as opposed to a clearance or a pop?
  isShot(c, v) {
    const b = this.ball, h = HOOPS[c.team], l = this.landing(b.p, v); if (!l) return false;
    return flat(l, h) < 15 && v.x * (h.x - b.p.x) + v.z * (h.z - b.p.z) > -1;
  }

  fling(c) { // the tyres that were let go throw the ball
    const b = this.ball, used = c.arms.map(a => a.state === 'whip' && a.t < 0.2 ? a.q : null), both = used[0] !== null && used[1] !== null;
    if (both && this.size > 1 && !this.practice && max(c.arms[0].press, c.arms[1].press) < THROW.tapTime) { this.pass(c); return; }
    const v = this.throwOf(c, used), a = this.aim(c);
    this.drop(0.5); set(b.v, v); b.v.k = v.k; b.last = c; c.shotT = 0;
    for (const m of c.arms) m.hit = true; // already used this swing
    if (!this.isShot(c, v)) { this.emit('throw', { car: c }); return; }
    b.shot = { by: c, value: a.three ? 3 : 2, D: a.D, hook: !both }; c.stats.shots++;
    this.emit('shoot', { car: c, three: a.three, hook: !both });
  }

  pass(c) {
    const b = this.ball; let best = null, bs = -1e9;
    for (const o of this.cars) if (o !== c && o.team === c.team) {
      const D = flat(o.p, c.p), ang = abs(steerToward(c, o.p.x - c.p.x, o.p.z - c.p.z));
      let open = 9; for (const e of this.cars) if (e.team !== c.team) open = min(open, flat(e.p, o.p));
      const s = open - ang * 4 - D * 0.1; if (s > bs) { bs = s; best = o; }
    }
    this.drop(0.6); c.shotT = 0; b.last = c;
    const D = flat(best.p, b.p), t = 0.75 + D / 40, X = COURT.halfL - 5, Z = COURT.halfW - 5;
    const to = V(clamp(best.p.x + best.v.x * t, -X, X), 2, clamp(best.p.z + best.v.z * t, -Z, Z));
    set(b.v, V((to.x - b.p.x) / t, (to.y - b.p.y) / t + GB * t / 2, (to.z - b.p.z) / t)); b.v.k = 0;
    b.lastPass = { from: c, t: this.time };
    this.emit('pass', { car: c, to: best });
  }

  drop(noCatch) {
    const b = this.ball, c = b.holder; if (!c) return;
    b.holder = null; b.shot = null; c.noCatch = noCatch; c.fire = -1;
    this.pathT = 0;
  }

  grab(c) {
    const b = this.ball;
    if (b.last && b.last.team !== c.team && b.lastPass) b.lastPass = null;
    const turnover = this.possession !== null && this.possession !== c.team;
    b.holder = c; b.shot = null; b.v.k = 0; b.holdT = 0; set(b.from, b.p); b.last = c; c.safe = CAR.protect;
    this.possession = c.team;
    this.emit('grab', { car: c, turnover });
  }

  strip(victim, by) {
    const b = this.ball;
    this.drop(0.9);
    set(b.v, V(by.p.x - victim.p.x, 0, by.p.z - victim.p.z)); norm(b.v);
    b.v.x = b.v.x * 7 + (this.rand() - 0.5) * 8; b.v.z = b.v.z * 7 + (this.rand() - 0.5) * 8; b.v.y = 11;
    b.last = by; b.lastPass = null; by.stats.steals++;
    this.emit('steal', { car: by, victim });
  }

  // Height the hub is pushed up to by a swung arm, and where the raised tyre is.
  lift(c, i) { return ARM.length * sin(c.arms[i].th); }
  tyre(c, i) {
    const a = c.arms[i], h = this.lift(c, i), s = sin(a.th), k = cos(a.th), L = ARM.length, r = cross(c.f, c.u);
    const p = V(c.p.x, c.p.y, c.p.z), v = V(c.v.x, c.v.y, c.v.z);
    add(p, r, (i ? 1 : -1) * ARM.track); add(p, c.u, h + s * L); add(p, c.f, -k * L);
    add(v, c.f, s * L * a.om); add(v, c.u, 2 * k * L * a.om);
    return { p, v };
  }

  stepArms(c, inp, dt) {
    const held = this.ball.holder === c;
    c.arms.forEach((a, i) => {
      const want = i ? inp.right : inp.left; a.t += dt; a.rest = max(0, a.rest - dt);
      if (a.state === 'down' && want && a.rest <= 0) Object.assign(a, { state: 'up', press: 0, th: 0, q: 0 });
      if (a.state === 'up') {
        a.press += dt; a.om = a.th < ARM.top ? ARM.top / ARM.raiseTime : 0; a.th = min(ARM.top, a.th + a.om * dt); a.q = a.th / ARM.top;
        if (!want) {
          Object.assign(a, { state: 'whip', t: 0, om: ARM.whip + ARM.whipPower * a.q, hit: false });
          const o = c.arms[1 - i], pair = o.state === 'whip' && o.t < ARM.grace;
          if (held) { if (c.fire < 0) c.fire = ARM.grace; }
          else {
            if (!pair) this.emit('flip', { car: c, q: a.q });
            if (pair && c.grounded) { add(c.v, c.u, ARM.hop + ARM.hopPower * (a.q + o.q) / 2); c.w = 0; }
            else if (!pair && c.grounded) c.w += (i ? -1 : 1) * ARM.spin * a.q;
          }
        }
      } else if (a.state === 'whip') {
        a.th += a.om * dt;
        if (a.th >= PI) Object.assign(a, { state: 'down', th: 0, q: 0, om: 0, rest: ARM.recover }); // the car is the same either way up
      }
    });
    if (c.fire >= 0) { c.fire -= dt; if (!held) c.fire = -1; else if (c.fire < 0) this.fling(c); }
    c.was = inp.left || inp.right;
  }

  // Swinging tyres are solid: they bat, block and trap a loose ball, and knock a carried one free.
  tyreHits(c) {
    const b = this.ball, h = b.holder; if (h && h.team === c.team) return false;
    for (const i of [0, 1]) {
      const a = c.arms[i]; if (a.state === 'down') continue;
      const { p, v } = this.tyre(c, i), n = V(b.p.x - p.x, b.p.y - p.y, b.p.z - p.z), d = hypot(n.x, n.y, n.z), R = ARM.tyre + BALL.radius, whip = a.state === 'whip';
      if (h) { if (whip && c.stealCd <= 0 && h.safe <= 0 && d < R + ARM.stealReach) { c.stealCd = 1; this.strip(h, c); return true; } continue; }
      if (d > R + (whip ? 0.35 : 0) || d < 1e-6 || (whip && a.hit)) continue;
      norm(n); if (d < R) add(b.p, n, R - d);
      const vn = dot(b.v, n) - dot(v, n); if (vn >= 0) continue;
      const block = b.shot && b.shot.by.team !== c.team, kn = dot(v, n);
      add(b.v, n, -vn * (whip ? 1.45 : 1.3)); if (whip) add(c.v, n, vn * BALL.mass * 0.4);
      if (whip) { a.hit = true; for (const x of ['x', 'y', 'z']) b.v[x] += (v[x] - n[x] * kn) * 0.35; } // tread grip drags the ball along
      b.v.k = 0; b.shot = null; b.last = c; this.pathT = 0;
      if (block) { c.stats.blocks++; this.emit('block', { car: c }); }
      else if (whip) {
        if (this.isShot(c, b.v)) { const s = this.aim(c); b.shot = { by: c, value: s.three ? 3 : 2, D: s.D, volley: true }; c.stats.shots++; }
        this.emit('bat', { car: c, power: -vn });
      } else if (vn < -3) this.emit('bounce', { hit: 'car', power: -vn });
      return true;
    }
    return false;
  }

  stepCar(c, inp, dt) {
    const held = this.ball.holder === c;
    for (const k of ['noCatch', 'safe', 'stealCd']) c[k] = max(0, c[k] - dt);
    c.shotT += dt; c.tumble += dt;
    this.stepArms(c, inp, dt);

    // ── contact with the floor, ramps and walls ──
    shell(c.p, sh);
    const n = V(sh.x, sh.y, sh.z), ground = sh.d < CAR.rideHeight + 0.06 && n.y > -0.5, wall = 1 - clamp(n.y / 0.5, 0, 1);
    if (ground && !c.grounded && dot(c.v, n) < -8) this.emit('land', { car: c });
    c.grounded = ground;
    const k = 1 - exp(-(ground ? 13 : 3.2) * dt);
    add(c.u, ground ? V(n.x - c.u.x, n.y - c.u.y, n.z - c.u.z) : V(-c.u.x, 1 - c.u.y, -c.u.z), k); norm(c.u);
    add(c.f, c.u, -dot(c.f, c.u)); norm(c.f);

    let steer = clamp(inp.steer, -1, 1); const thr = clamp(inp.throttle, -1, 1);
    const vf = dot(c.v, c.f), sp = abs(vf); c.speed = vf;
    c.drifting = inp.drift && ground;
    let rate = steer * lerp(CAR.turnSlow, CAR.turnFast, clamp(sp / CAR.boostSpeed, 0, 1)) * (c.drifting ? CAR.driftTurn : 1);
    if (vf < -1.5 && !inp.direct) rate = -rate;
    if (!ground) rate *= 0.45; // a little turning while falling, enough to line up a drop
    c.w += (rate - c.w) * (1 - exp(-CAR.turnEase * dt));
    const r = cross(c.f, c.u), t = c.w * dt;
    c.f = norm(V(c.f.x * cos(t) + r.x * sin(t), c.f.y * cos(t) + r.y * sin(t), c.f.z * cos(t) + r.z * sin(t)));

    c.v.y -= G * dt;
    c.boosting = false;
    if (ground) {
      const vn = dot(c.v, n); if (vn < 0) add(c.v, n, -vn);
      const climb = n.y < 0.4 ? clamp((CAR.maxHeight - c.p.y) / 4, 0, 1) : 1; // wall-riding fades out near the top
      const carry = held ? CAR.carrySpeed : 1, top = CAR.maxSpeed * carry;
      let v = dot(c.v, c.f), side = V(c.v.x - c.f.x * v, c.v.y - c.f.y * v, c.v.z - c.f.z * v);
      if (inp.boost && c.boost > 0) {
        c.boosting = true; if (!this.practice) c.boost = max(0, c.boost - CAR.boostDrain * dt);
        const btop = CAR.boostSpeed * carry; if (v < btop) v = min(btop, v + (CAR.boostAccel + CAR.accel * max(0, 1 - v / top)) * climb * dt);
      } else if (thr * v < -0.5) v += sign(thr) * min(CAR.brake * dt, abs(v) + 0.5);
      else if (abs(thr) > 0.05) {
        const lim = (thr > 0 ? top : CAR.reverseSpeed) * abs(thr);
        if (abs(v) < lim) v += thr * CAR.accel * (1.15 - abs(v) / top) * climb * dt;
        else v -= sign(v) * CAR.coast * dt;
      } else v -= sign(v) * min(abs(v), CAR.coast * (c.drifting ? 0.3 : 1) * dt);
      // slow cars can't cling to a wall: they peel off and drop
      const cling = 1 - wall * (1 - clamp(abs(v) / 18, 0.06, 1));
      const g = exp(-(c.drifting ? CAR.driftGrip : CAR.grip) * cling * dt);
      set(c.v, V(c.f.x * v + side.x * g, c.f.y * v + side.y * g, c.f.z * v + side.z * g));
      if (sh.d < CAR.rideHeight) add(c.p, n, (CAR.rideHeight - sh.d) * 0.35);
    } else { c.v.x += c.f.x * thr * CAR.airPush * dt; c.v.z += c.f.z * thr * CAR.airPush * dt; }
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
      const hard = -rel;
      if (hard > 4) this.emit('bump', { a, b, power: hard, p: V((a.p.x + b.p.x) / 2, 1, (a.p.z + b.p.z) / 2) });
      if (a.team !== b.team && hard > CAR.stripHit) {
        const h = this.ball.holder;
        const aIn = dot(a.v, n) + J, bIn = -(dot(b.v, n) - J); // who brought the speed
        const hitter = aIn > bIn ? a : b, other = hitter === a ? b : a;
        if (hard > 34) { other.tumble = 0; other.v.y += 6; add(other.v, n, hitter === a ? 6 : -6); this.emit('wreck', { car: other, by: hitter }); }
        if (h === other && h.safe <= 0) this.strip(h, hitter);
      }
    }
  }

  stepBall(dt) {
    const b = this.ball, c = b.holder;
    if (c) {
      b.holdT += dt;
      const [l, r] = [this.lift(c, 0), this.lift(c, 1)], up = 0.6 + BALL.radius + (l + r) / 2, bk = -0.35 * (l + r) / 2, sd = (r - l) * -0.25, k = min(1, b.holdT / 0.14), q = cross(c.f, c.u);
      const at = V(c.p.x + c.u.x * up + c.f.x * bk + q.x * sd, c.p.y + c.u.y * up + c.f.y * bk + q.y * sd, c.p.z + c.u.z * up + c.f.z * bk + q.z * sd), was = b.p.y;
      set(b.p, V(lerp(b.from.x, at.x, k), lerp(b.from.y, at.y, k), lerp(b.from.z, at.z, k)));
      set(b.v, c.v);
      // ride it down through the ring yourself: that's a dunk
      if (was >= HOOP.y && b.p.y < HOOP.y && c.v.y < 0 && this.phase === 'play' && inHoop(b.p.x, b.p.z)) { this.drop(0.8); b.last = c; this.basket(b.p.x > 0 ? 0 : 1, c); return; }
      if (this.phase === 'play') for (const o of this.cars) if (o !== c && flat(o.p, c.p) < 9 && this.tyreHits(o)) return;
      return;
    }
    const y = b.p.y;
    const h = moveBall(b.p, b.v, dt);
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
      if (inHoop(b.p.x, b.p.z)) { this.basket(b.p.x > 0 ? 0 : 1); return; }
    }
    if (this.phase !== 'play') return;
    for (const c of this.cars) {
      const d = V(b.p.x - c.p.x, b.p.y - c.p.y, b.p.z - c.p.z);
      if (hypot(d.x, d.y, d.z) > 7) continue;
      if (this.tyreHits(c)) continue;
      const l0 = (this.lift(c, 0) + this.lift(c, 1)) / 2, down = c.arms[0].th + c.arms[1].th < 0.4;
      const lf = dot(d, c.f), lu = dot(d, c.u) - l0, rr = cross(c.f, c.u), lr = dot(d, rr);
      if (down && c.noCatch <= 0 && !(b.shot && b.v.y > 0 && b.shot.by.team === c.team)) {
        if (hypot(lf - 1.5, lu - 0.9, lr) < 2.85 || hypot(lf, lu - 2, lr) < 2.35) {
          const catchable = hypot(b.v.x - c.v.x, b.v.y - c.v.y, b.v.z - c.v.z) < CAR.catchSpeed;
          if (catchable) { this.grab(c); return; }
        }
      }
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
    this.phase = 'goal'; this.phaseT = this.practice ? 1.1 : 2.6;
    this.emit('basket', { team, pts, by, assist, swish: s && !s.touched, dunk: !!dunker, hook: !!s?.hook, volley: !!s?.volley, hoop: HOOPS[team] });
    b.shot = null; b.lastPass = null;
  }
}
