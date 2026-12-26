// Game simulation. No rendering in here, so it also runs in Node for tests.
import { CAR, BALL, SHOT, FLIP, WORLD, COURT, HOOP, PADS } from './config.js';
import { think } from './bots.js';

export const STEP = 1 / 120;
const G = WORLD.gravity;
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
const hoopOf = (team) => ({ x: team === 0 ? HOOP.x : -HOOP.x, y: HOOP.y, z: 0 }); // the hoop a team shoots at
export const HOOPS = [hoopOf(0), hoopOf(1)];

// Velocity that carries a ball from `from` down through `to` with a pleasant arc.
export function arcTo(from, to) {
  const D = flat(from, to);
  const apex = min(COURT.ceiling - 2.2, max(to.y + 2.6, from.y + 1.5) + D * 0.2);
  const vy = sqrt(2 * G * (apex - from.y));
  const t = vy / G + sqrt(2 * max(0.01, apex - to.y) / G);
  return { x: (to.x - from.x) / t, y: vy, z: (to.z - from.z) / t, t };
}

// Bounce the ball off the shell, both boards and both rims. Returns the loudest contact.
export function moveBall(p, v, dt, ghost) {
  const r = BALL.radius;
  p.x += v.x * dt; p.y += v.y * dt - 0.5 * G * dt * dt; p.z += v.z * dt;
  v.y -= G * dt;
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
  if (abs(p.x) > HOOP.x - 4 && p.y > HOOP.boardLo - 2 && p.y < HOOP.boardHi + 2 && !ghost) {
    const s = sign(p.x);
    // board: closest point on a thin box
    const cx = clamp(p.x * s, HOOP.boardX - HOOP.boardT, HOOP.boardX + HOOP.boardT) * s;
    const cy = clamp(p.y, HOOP.boardLo, HOOP.boardHi), cz = clamp(p.z, -HOOP.boardW, HOOP.boardW);
    let n = V(p.x - cx, p.y - cy, p.z - cz), d = hypot(n.x, n.y, n.z);
    if (d < r && d > 1e-6) {
      norm(n); add(p, n, r - d);
      const vn = dot(v, n);
      if (vn < 0) { add(v, n, -vn * 1.6); hit = 'board'; power = -vn; }
    }
    // rim: closest point on the ring
    const dx = p.x - HOOP.x * s, l = hypot(dx, p.z);
    if (l > 1e-5) {
      n = V(p.x - (HOOP.x * s + dx / l * HOOP.r), p.y - HOOP.y, p.z - p.z / l * HOOP.r);
      d = hypot(n.x, n.y, n.z);
      const R = r + HOOP.tube;
      if (d < R && d > 1e-6) {
        norm(n); add(p, n, R - d);
        const vn = dot(v, n);
        if (vn < 0) { add(v, n, -vn * (1 + BALL.rimBounce)); hit = 'rim'; power = -vn; }
      }
    }
  }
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
        noCatch: 0, safe: 0, charge: 0, charging: false, press: 0, was: false, flipCd: 0, flipT: 9, shotT: 9, tumble: 9,
        stats: { pts: 0, shots: 0, makes: 0, threes: 0, steals: 0, blocks: 0, assists: 0 },
      });
    }
    this.pads = PADS.map(([x, z, big]) => ({ x, z, big, t: 0 }));
    this.ball = { p: V(0, 9), v: V(), prev: V(), holder: null, last: null, lastPass: null, shot: null, ghost: false, holdT: 0, from: V(), stuck: 0, away: 0 };
    this.path = []; this.pathT = 0;
    this.faceOff(null);
  }

  emit(type, data = {}) { this.events.push({ type, ...data }); }

  faceOff(conceded) {
    const row = [0, 9, -9];
    for (const c of this.cars) {
      const s = c.team === 0 ? -1 : 1;
      const back = conceded === null ? 15 : conceded === c.team ? 11 : 18;
      set(c.p, V(s * (back + c.slot * 5), CAR.rideHeight, row[c.slot]));
      set(c.v, V()); set(c.f, V(-s)); set(c.u, V(0, 1));
      Object.assign(c, { w: 0, speed: 0, boost: max(c.boost, 40), charging: false, charge: 0, noCatch: 0, safe: 0, press: 0 });
      set(c.prev.p, c.p); set(c.prev.f, c.f); set(c.prev.u, c.u);
    }
    const b = this.ball;
    if (this.practice) set(b.p, V(-6, 4, 0)); else set(b.p, V(0, 11, 0));
    set(b.v, V()); set(b.prev, b.p);
    Object.assign(b, { holder: null, last: null, lastPass: null, shot: null, ghost: false, stuck: 0 });
    this.phase = 'ready'; this.phaseT = this.practice ? 0.4 : 2.4; this.beep = 9;
  }

  step(input) {
    const dt = STEP; this.time += dt;
    for (const c of this.cars) { set(c.prev.p, c.p); set(c.prev.f, c.f); set(c.prev.u, c.u); }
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
    for (let i = 0; i < 100; i++) { moveBall(p, v, 1 / 40, b.ghost && v.y > 0); if (i % 4 === 3) this.path.push({ x: p.x, y: p.y, z: p.z, t: (i + 1) / 40 }); }
  }

  // What the shot meter should read for this car right now.
  aim(c) {
    const h = HOOPS[c.team], D = flat(c.p, h);
    const ang = steerToward(c, h.x - c.p.x, h.z - c.p.z);
    let half = lerp(SHOT.windowNear, SHOT.windowFar, clamp((D - 5) / 30, 0, 1));
    let near = 99;
    for (const o of this.cars) if (o.team !== c.team) near = min(near, flat(o.p, c.p));
    const contested = near < 5.5;
    if (contested) half *= SHOT.contested;
    return { D, ang, half, contested, need: lerp(0.32, 0.86, clamp((D - 3) / 42, 0, 1)), locked: abs(ang) < SHOT.aimCone, three: D > SHOT.threeLine };
  }

  // Launch velocity for a given meter reading. Also used to draw the aiming arc.
  launch(c, m, random = 0) {
    const a = this.aim(c), h = HOOPS[c.team], from = this.ball.p;
    if (!a.locked) {
      const reach = 7 + m * 26, to = V(from.x + c.f.x * reach, 1, from.z + c.f.z * reach);
      return { v: arcTo(from, to), grade: 'free', a };
    }
    const err = m - a.need, over = abs(err) / a.half;
    const dx = h.x - from.x, dz = h.z - from.z, l = hypot(dx, dz) || 1;
    let off = 0, side = 0, grade = 'perfect';
    if (over > 1) {
      grade = over < 2 ? 'close' : err < 0 ? 'short' : 'long';
      off = err > 0 ? min(10, 0.6 + (over - 1) * 2.6) : -min(9, 0.3 + (over - 1) * 1.6); side = random * min(2.4, (over - 1) * 1.2);
    }
    const to = V(h.x + dx / l * off - dz / l * side, h.y, h.z + dz / l * off + dx / l * side);
    return { v: arcTo(from, to), grade, a };
  }

  shoot(c) {
    const b = this.ball, m = min(1, c.charge);
    const { v, grade, a } = this.launch(c, m, this.rand() * 2 - 1);
    this.drop(0.6);
    set(b.v, v);
    c.shotT = 0; c.charging = false; c.charge = 0;
    b.last = c;
    if (grade === 'free') { this.emit('throw', { car: c }); return; }
    b.shot = { by: c, value: a.three ? 3 : 2, grade, D: a.D };
    b.ghost = a.D < 9;
    c.stats.shots++;
    this.emit('shoot', { car: c, grade, three: a.three, near: a.D < 8 });
  }

  pass(c) {
    const b = this.ball; let best = null, bs = -1e9;
    for (const o of this.cars) if (o !== c && o.team === c.team) {
      const D = flat(o.p, c.p), ang = abs(steerToward(c, o.p.x - c.p.x, o.p.z - c.p.z));
      let open = 9; for (const e of this.cars) if (e.team !== c.team) open = min(open, flat(e.p, o.p));
      const s = open - ang * 4 - D * 0.1; if (s > bs) { bs = s; best = o; }
    }
    this.drop(best ? 0.6 : 0.25);
    c.shotT = 0; b.last = c;
    if (best) {
      const D = flat(best.p, b.p), t = 0.45 + D / 38;
      const to = V(clamp(best.p.x + best.v.x * t, -34, 34), 2, clamp(best.p.z + best.v.z * t, -21, 21));
      set(b.v, V((to.x - b.p.x) / t, (to.y - b.p.y) / t + G * t / 2, (to.z - b.p.z) / t));
      b.lastPass = { from: c, t: this.time };
    } else set(b.v, V(c.v.x + c.f.x * 6, 11, c.v.z + c.f.z * 6));
    this.emit('pass', { car: c, to: best });
  }

  drop(noCatch) {
    const b = this.ball, c = b.holder; if (!c) return;
    b.holder = null; b.shot = null; b.ghost = false; c.noCatch = noCatch; c.charging = false; c.charge = 0;
    this.pathT = 0;
  }

  grab(c) {
    const b = this.ball;
    if (b.last && b.last.team !== c.team && b.lastPass) b.lastPass = null;
    const turnover = this.possession !== null && this.possession !== c.team;
    b.holder = c; b.shot = null; b.ghost = false; b.holdT = 0; set(b.from, b.p); b.last = c; c.safe = CAR.protect; c.press = 0;
    this.possession = c.team;
    this.emit('grab', { car: c, turnover });
  }

  strip(victim, by) {
    const b = this.ball;
    this.drop(0.9);
    set(b.v, V(by.p.x - victim.p.x, 0, by.p.z - victim.p.z)); norm(b.v);
    b.v.x = b.v.x * 7 + (this.rand() - 0.5) * 8; b.v.z = b.v.z * 7 + (this.rand() - 0.5) * 8; b.v.y = 9;
    b.last = by; b.lastPass = null; by.stats.steals++;
    this.emit('steal', { car: by, victim });
  }

  flip(c) {
    c.flipT = 0; c.flipCd = FLIP.cooldown;
    this.emit('flip', { car: c });
    const b = this.ball, h = b.holder;
    const reach = (p) => hypot(p.x - c.p.x - c.f.x * 1.2, p.z - c.p.z - c.f.z * 1.2);
    if (h) { if (h.team !== c.team && h.safe <= 0 && reach(h.p) < FLIP.reach && abs(h.p.y - c.p.y) < 3) this.strip(h, c); return; }
    if (reach(b.p) < FLIP.reach && b.p.y < FLIP.height) {
      const block = b.shot && b.shot.by.team !== c.team;
      set(b.v, V(c.f.x * 15 + c.v.x * 0.4, 10, c.f.z * 15 + c.v.z * 0.4));
      b.shot = null; b.ghost = false; b.last = c; this.pathT = 0; c.noCatch = 0.35;
      if (block) { c.stats.blocks++; this.emit('block', { car: c }); } else this.emit('bat', { car: c });
    }
  }

  stepCar(c, inp, dt) {
    const b = this.ball, held = b.holder === c;
    for (const k of ['noCatch', 'safe', 'flipCd']) c[k] = max(0, c[k] - dt);
    c.flipT += dt; c.shotT += dt; c.tumble += dt;

    // ── the one action button ──
    if (inp.action && !c.was) { if (held) { c.charging = true; c.charge = 0; c.press = 0; } else if (c.flipCd <= 0 && this.phase === 'play') this.flip(c); }
    if (c.charging && held) {
      c.press += dt; c.charge = c.press / SHOT.chargeTime;
      if (!inp.action || c.charge > 1.12) { if (c.press < SHOT.tapTime) this.pass(c); else this.shoot(c); }
    }
    c.was = inp.action;

    // ── contact with the floor, ramps and walls ──
    shell(c.p, sh);
    const n = V(sh.x, sh.y, sh.z), ground = sh.d < CAR.rideHeight + 0.06 && n.y > -0.5;
    if (ground && !c.grounded && dot(c.v, n) < -8) this.emit('land', { car: c });
    c.grounded = ground;
    const k = 1 - exp(-(ground ? 16 : 3) * dt);
    add(c.u, ground ? V(n.x - c.u.x, n.y - c.u.y, n.z - c.u.z) : V(-c.u.x, 1 - c.u.y, -c.u.z), k); norm(c.u);
    add(c.f, c.u, -dot(c.f, c.u)); norm(c.f);

    let steer = clamp(inp.steer, -1, 1); const thr = clamp(inp.throttle, -1, 1);
    const vf = dot(c.v, c.f), sp = abs(vf); c.speed = vf;
    c.drifting = inp.drift && ground;
    let rate = steer * lerp(CAR.turnSlow, CAR.turnFast, clamp(sp / CAR.boostSpeed, 0, 1)) * (c.drifting ? CAR.driftTurn : 1);
    if (vf < -1.5 && !inp.direct) rate = -rate;
    if (c.charging && c.press > SHOT.tapTime && c.human) { // the nose settles toward the hoop while you charge
      const a = this.aim(c); if (a.locked && abs(steer) < 0.3) rate = clamp(a.ang * 5, -2.6, 2.6);
    }
    if (!ground) rate *= 0.15; // no steering in the air: this game stays on its wheels
    c.w += (rate - c.w) * (1 - exp(-14 * dt));
    const r = cross(c.f, c.u), t = c.w * dt;
    c.f = norm(V(c.f.x * cos(t) + r.x * sin(t), c.f.y * cos(t) + r.y * sin(t), c.f.z * cos(t) + r.z * sin(t)));

    c.v.y -= G * dt;
    c.boosting = false;
    if (ground) {
      const vn = dot(c.v, n); if (vn < 0) add(c.v, n, -vn);
      const climb = n.y < 0.4 ? clamp((9.5 - c.p.y) / 3, 0, 1) : 1; // wall-riding fades out near the top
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
      const g = exp(-(c.drifting ? CAR.driftGrip : CAR.grip) * dt);
      set(c.v, V(c.f.x * v + side.x * g, c.f.y * v + side.y * g, c.f.z * v + side.z * g));
      if (sh.d < CAR.rideHeight) add(c.p, n, (CAR.rideHeight - sh.d) * 0.5);
    }
    // hard no-flying rule: a car never carries enough lift to rise past maxHeight
    c.v.y = min(c.v.y, sqrt(2 * G * max(0, CAR.maxHeight - c.p.y)));
    add(c.p, c.v, dt);
    shell(c.p, sh); if (sh.d < CAR.rideHeight * 0.8) add(c.p, sh, CAR.rideHeight * 0.8 - sh.d);
  }

  bumpCars() {
    const cs = this.cars, R = 1.35;
    for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
      const a = cs[i], b = cs[j];
      if (flat(a.p, b.p) > 6) continue;
      let deep = 0, n = null;
      for (const s of [-0.85, 0.85]) for (const q of [-0.85, 0.85]) {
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
        if (hard > 21) { other.tumble = 0; other.v.y += 6; add(other.v, n, hitter === a ? 6 : -6); this.emit('wreck', { car: other, by: hitter }); }
        if (h === other && h.safe <= 0) this.strip(h, hitter);
      }
    }
  }

  stepBall(dt) {
    const b = this.ball, c = b.holder;
    if (c) {
      b.holdT += dt;
      const lean = c.charging ? min(1, c.charge) * 0.7 : 0; // leans back as you wind up
      const up = 2.05 * cos(lean), bk = -2.05 * sin(lean) * 0.8, k = min(1, b.holdT / 0.14);
      const at = V(c.p.x + c.u.x * up + c.f.x * bk, c.p.y + c.u.y * up + c.f.y * bk, c.p.z + c.u.z * up + c.f.z * bk);
      set(b.p, V(lerp(b.from.x, at.x, k), lerp(b.from.y, at.y, k), lerp(b.from.z, at.z, k)));
      set(b.v, c.v); return;
    }
    const y = b.p.y;
    if (b.ghost && b.v.y < 0) b.ghost = false;
    const h = moveBall(b.p, b.v, dt, b.ghost);
    if (h) {
      if (h.power > 2) this.emit('bounce', h);
      if (h.hit === 'floor' && b.shot) { if (b.shot && this.phase === 'play') this.emit('miss', { car: b.shot.by }); b.shot = null; }
      if (h.hit !== 'floor' && b.shot) b.shot.touched = true;
    }
    const sp = hypot(b.v.x, b.v.y, b.v.z); if (sp > 58) { const k = 58 / sp; b.v.x *= k; b.v.y *= k; b.v.z *= k; }
    b.stuck = sp < 0.6 && b.p.y > 3 ? b.stuck + dt : 0;
    if (b.stuck > 0.6) { b.v.x = -sign(b.p.x) * 5; b.v.z = (this.rand() - 0.5) * 6; b.v.y = 4; b.stuck = 0; }

    // through the hoop?
    if (y >= HOOP.y && b.p.y < HOOP.y && b.v.y < 0 && this.phase === 'play') {
      for (const t of [0, 1]) if (hypot(b.p.x - HOOPS[t].x, b.p.z) < HOOP.r * 0.92) { this.basket(t); return; }
    }
    if (this.phase !== 'play') return;
    for (const c of this.cars) {
      const d = V(b.p.x - c.p.x, b.p.y - c.p.y, b.p.z - c.p.z);
      if (hypot(d.x, d.y, d.z) > 4) continue;
      const lf = dot(d, c.f), lu = dot(d, c.u), rr = cross(c.f, c.u), lr = dot(d, rr);
      if (c.noCatch <= 0 && !(b.shot && b.v.y > 0 && b.shot.by.team === c.team)) {
        if (hypot(lf - 1.3, lu - 0.7, lr) < 2.15 || hypot(lf, lu - 1.6, lr) < 1.7) {
          const catchable = hypot(b.v.x - c.v.x, b.v.y - c.v.y, b.v.z - c.v.z) < 40;
          if (catchable) { this.grab(c); return; }
        }
      }
      // plain body contact
      const qx = clamp(lr, -1.6, 1.6), qy = clamp(lu, -0.7, 0.7), qz = clamp(lf, -1.8, 1.8);
      const ex = lr - qx, ey = lu - qy, ez = lf - qz, l = hypot(ex, ey, ez);
      if (l < BALL.radius && l > 1e-6) {
        const n = V((rr.x * ex + c.u.x * ey + c.f.x * ez) / l, (rr.y * ex + c.u.y * ey + c.f.y * ez) / l, (rr.z * ex + c.u.z * ey + c.f.z * ez) / l);
        add(b.p, n, BALL.radius - l);
        const vn = dot(b.v, n) - dot(c.v, n);
        if (vn < 0) { add(b.v, n, -vn * 1.5); add(c.v, n, vn * 0.12); if (b.shot && b.shot.by !== c) b.shot = null; b.last = c; this.pathT = 0; if (vn < -3) this.emit('bounce', { hit: 'car', power: -vn }); }
      }
    }
  }

  basket(team) {
    const b = this.ball, s = b.shot && b.shot.by.team === team ? b.shot : null;
    const pts = s ? s.value : 2;
    const by = s ? s.by : b.last && b.last.team === team ? b.last : null;
    this.score[team] += pts;
    if (by) { by.stats.pts += pts; if (s) { by.stats.makes++; if (pts === 3) by.stats.threes++; } }
    let assist = null;
    if (by && b.lastPass && b.lastPass.from !== by && b.lastPass.from.team === team && this.time - b.lastPass.t < 7) { assist = b.lastPass.from; assist.stats.assists++; }
    b.v.x *= 0.2; b.v.z *= 0.2; b.v.y = max(b.v.y, -9);
    this.conceded = 1 - team; this.possession = null;
    this.phase = 'goal'; this.phaseT = this.practice ? 1.1 : 2.6;
    this.emit('basket', { team, pts, by, assist, swish: s && !s.touched, near: s && s.D < 8, hoop: HOOPS[team] });
    b.shot = null; b.lastPass = null;
  }
}
