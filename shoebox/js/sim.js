// Shoebox rules and physics. No drawing here, so it also runs in Node.
import { CAR, SPOON, BALL, GRAVITY as G, BOX, HOOP, RAMP } from './config.js';
import { think } from './bots.js';
export const STEP = 1 / 120;
const { abs, max, min, hypot, sin, cos, sqrt, atan2, PI, exp, sign } = Math;
export const clamp = (v, a, b) => max(a, min(b, v));
export const wrap = (a) => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };
export const flat = (a, b) => hypot(a.x - b.x, a.z - b.z);
export const HOOPS = [{ x: HOOP.x, y: HOOP.y, z: 0 }, { x: -HOOP.x, y: HOOP.y, z: 0 }]; // the hoop each team shoots at
export const RAMPS = [];
for (const s of [1, -1]) for (const k of [1, -1]) {
  const a = atan2(-k * sin(RAMP.angle), s * cos(RAMP.angle)), far = RAMP.gap + RAMP.len; // points at the rim
  RAMPS.push({ a, x: s * HOOP.x - cos(a) * far, z: -sin(a) * far, dx: cos(a), dz: sin(a), s });
}
// Where a point sits on a kicker: u runs up the slope, w across it.
const onRamp = (r, x, z) => { const X = x - r.x, Z = z - r.z; return { u: X * r.dx + Z * r.dz, w: -X * r.dz + Z * r.dx }; };
const HW = RAMP.wid / 2, SLOPE = RAMP.h / RAMP.len;

function rim(p, v, r) { // bounce a ball off the wire ring
  const s = sign(p.x) || 1; if (abs(p.y - HOOP.y) > r + 0.5 || abs(p.x - s * HOOP.x) > HOOP.R + r + 1) return 0;
  const dx = p.x - s * HOOP.x, dz = p.z, l = hypot(dx, dz) || 1e-6, ox = dx - dx / l * HOOP.R, oz = dz - dz / l * HOOP.R, oy = p.y - HOOP.y, d = hypot(ox, oy, oz), R = r + HOOP.tube;
  if (d >= R || d < 1e-6) return 0;
  const nx = ox / d, ny = oy / d, nz = oz / d; p.x += nx * (R - d); p.y += ny * (R - d); p.z += nz * (R - d);
  const vn = v.x * nx + v.y * ny + v.z * nz; if (vn >= 0) return 0;
  const k = -vn * (1 + BALL.rim); v.x += nx * k; v.y += ny * k; v.z += nz * k; return -vn;
}
export function moveBall(p, v, dt) {
  const r = BALL.radius; let hit = null, power = 0;
  p.x += v.x * dt; p.y += v.y * dt - G * dt * dt / 2; p.z += v.z * dt; v.y -= G * dt;
  if (p.y < r) { p.y = r; if (v.y < 0) { hit = 'floor'; power = -v.y; v.y = power < 2 ? 0 : power * BALL.bounce; const f = power > 2 ? 0.93 : exp(-0.75 * dt); v.x *= f; v.z *= f; } }
  for (const [k, H] of [['x', BOX.halfL], ['z', BOX.halfW]]) if (abs(p[k]) > H - r) { const s = sign(p[k]); p[k] = s * (H - r); if (v[k] * s > 0) { if (abs(v[k]) > power) { hit = 'wall'; power = abs(v[k]); } v[k] *= -BALL.wall; } }
  if (p.y > HOOP.boardLo && p.y < HOOP.boardHi && abs(p.z) < HOOP.boardW + 0.6 && abs(p.x) > HOOP.board - r) { const s = sign(p.x); p.x = s * (HOOP.board - r); if (v.x * s > 0) { hit = 'board'; power = abs(v.x); v.x *= -BALL.board; } }
  if (p.y < RAMP.h + r) for (const q of RAMPS) {
    const { u, w } = onRamp(q, p.x, p.z); if (u < -1 || u > RAMP.len + r || abs(w) > HW + r) continue;
    const h = clamp(u, 0, RAMP.len) * SLOPE;
    if (u <= RAMP.len + 0.3 && abs(w) < HW + 0.3 && p.y > h * 0.6) {
      const n = 1 / hypot(1, SLOPE), nx = -SLOPE * n * q.dx, nz = -SLOPE * n * q.dz, d = (p.y - h) * n;
      if (d < r) { p.x += nx * (r - d); p.y += n * (r - d); p.z += nz * (r - d); const vn = v.x * nx + v.y * n + v.z * nz; if (vn < 0) { const k = -vn * (vn < -2 ? 1.5 : 1); v.x += nx * k; v.y += n * k; v.z += nz * k; if (-vn > 2) { hit = 'card'; power = -vn; } } }
    } else if (p.y - r < h) { // side or lip: push out sideways
      const out = [HW + r - abs(w), RAMP.len + r - u]; if (out[0] < 0 || out[1] < 0) continue; const side = out[0] < out[1], s = side ? sign(w) || 1 : 1, nx = side ? -q.dz * s : q.dx, nz = side ? q.dx * s : q.dz, d = side ? out[0] : out[1];
      p.x += nx * d; p.z += nz * d; const vn = v.x * nx + v.z * nz; if (vn < 0) { v.x -= nx * vn * 1.5; v.z -= nz * vn * 1.5; if (-vn > 2) { hit = 'card'; power = -vn; } }
    }
  }
  const k = rim(p, v, r); if (k) { hit = 'rim'; power = k; }
  if (v.y > 0 && p.y < HOOP.y && p.y + r > HOOP.y - 2 && hypot(abs(p.x) - HOOP.x, p.z) < HOOP.R) { v.y *= -0.2; hit = 'net'; power = 3; }
  return hit && { hit, power };
}
// How far a launch at speed v rolls, and the wind that covers a distance (bots use it).
export const rollOf = (v) => v / CAR.drag - CAR.roll / CAR.drag ** 2 * Math.log(1 + CAR.drag * v / CAR.roll);
export const speedOf = (w) => CAR.minLaunch + (CAR.maxLaunch - CAR.minLaunch) * w;
export const windFor = (d) => { let a = 0, b = 1; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (rollOf(speedOf(m)) < d) a = m; else b = m; } return b; };

export class Match {
  constructor({ size = 1, skill = 1, minutes = 2, practice = false, allBots = false, seed = 0 } = {}) {
    let s = (seed || (Math.random() * 1e9) | 0) >>> 0;
    this.rand = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    Object.assign(this, { size, skill, practice, allBots, clock: practice ? 0 : minutes * 60, score: [0, 0], time: 0, overtime: false, events: [], away: 0, cars: [], path: [], pathT: 0 });
    for (let t = 0; t < (practice ? 1 : 2); t++) for (let i = 0; i < (practice ? 1 : size); i++) this.cars.push({
      id: this.cars.length, team: t, slot: i, human: !t && !i && !allBots, bot: !t && !i && !allBots ? null : {},
      p: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 }, a: 0, prev: { x: 0, y: 0, z: 0, a: 0 }, grounded: true, wind: 0, click: 0, load: 0, loadT: 0, loading: false, was: false,
      snapT: 9, launchT: 9, flop: 0, noCatch: 0, safe: 0, rest: 0, pitch: 0, lean: 0, flopSide: 1, out: { aim: null, wind: 0, shoot: false },
      stats: { pts: 0, shots: 0, makes: 0, steals: 0, dunks: 0 } });
    this.ball = { p: { x: 0, y: 9, z: 0 }, v: { x: 0, y: 0, z: 0 }, prev: { x: 0, y: 9, z: 0 }, holder: null, last: null, shot: null, holdT: 0, from: { x: 0, y: 0, z: 0 }, stuck: 0 };
    this.faceOff(null);
  }
  emit(type, d = {}) { this.events.push({ type, ...d }); }
  faceOff(conceded) {
    for (const c of this.cars) {
      const s = c.team ? 1 : -1; Object.assign(c.p, { x: s * (conceded === null ? 17 : conceded === c.team ? 13 : 24) + s * c.slot * 6, y: 0, z: c.slot ? 11 : 0 }); Object.assign(c.v, { x: 0, y: 0, z: 0 });
      Object.assign(c, { a: s > 0 ? PI : 0, wind: 0, load: 0, loading: false, flop: 0, noCatch: 0, safe: 0, rest: 0, grounded: true }); Object.assign(c.prev, c.p, { a: c.a }); if (c.bot) c.bot = {};
    }
    const b = this.ball; Object.assign(b.p, this.practice ? { x: -6, y: 6, z: 0 } : { x: 0, y: 14, z: 0 }); Object.assign(b.v, { x: 0, y: 0, z: 0 }); Object.assign(b.prev, b.p); Object.assign(b, { holder: null, last: null, shot: null, stuck: 0 });
    this.phase = 'ready'; this.phaseT = this.practice ? 0.3 : 2.1; this.beep = 9;
  }
  step(input) {
    const dt = STEP; this.time += dt;
    for (const c of this.cars) Object.assign(c.prev, c.p, { a: c.a }); Object.assign(this.ball.prev, this.ball.p);
    if (this.phase === 'ready') { this.phaseT -= dt; const n = Math.ceil(this.phaseT / 0.7); if (n !== this.beep && !this.practice) { this.beep = n; this.emit(n > 0 ? 'count' : 'go', { n }); } if (this.phaseT <= 0) this.phase = 'play'; else return; }
    if (this.phase === 'over') { this.stepBall(dt); return; }
    if (this.phase === 'goal' && (this.phaseT -= dt) <= 0) {
      if (!this.practice && (this.overtime || this.clock <= 0)) { if (this.score[0] !== this.score[1]) this.finish(); else this.startOvertime(); } else this.faceOff(this.conceded); return;
    }
    if (this.phase === 'play' && !this.practice) {
      if (this.overtime) this.clock += dt; else {
        const was = this.clock; this.clock = max(0, was - dt); if (this.clock < 10 && Math.ceil(was) !== Math.ceil(this.clock)) this.emit('tick', { n: Math.ceil(this.clock) });
        if (this.clock <= 0) { this.away += dt; if (was > 0) this.emit('buzzer'); if (!(this.ball.shot && this.away < 3)) { this.away = 0; if (this.score[0] === this.score[1]) this.startOvertime(); else this.finish(); return; } }
      }
    } else if (this.practice) this.clock += dt;
    if ((this.pathT -= dt) <= 0) this.predict();
    for (const c of this.cars) this.stepCar(c, c.bot ? think(this, c, dt) : input, dt);
    this.bump(); this.stepBall(dt);
  }
  startOvertime() { this.overtime = true; this.clock = 0; this.emit('overtime'); this.faceOff(null); }
  finish() { this.phase = 'over'; this.winner = this.score[0] > this.score[1] ? 0 : 1; this.emit('over', { winner: this.winner }); }
  predict() { this.pathT = 0.15; this.path.length = 0; if (this.ball.holder) return; const p = { ...this.ball.p }, v = { ...this.ball.v }; for (let i = 0; i < 90; i++) { moveBall(p, v, 1 / 40); if (i % 5 === 4) this.path.push({ ...p, t: (i + 1) / 40 }); } }

  // The lob a given bend would throw: straight along the nose, plus the car's own roll. Nothing steers it.
  lob(c, q) {
    const b = this.ball.p, vy = SPOON.up + SPOON.upPower * q, y0 = c.p.y + 4.2, T = (vy + sqrt(max(0, vy * vy - 2 * G * (HOOP.y - y0)))) / G, s = (SPOON.near + (SPOON.far - SPOON.near) * q) / T;
    const v = { x: cos(c.a) * s + c.v.x, y: vy, z: sin(c.a) * s + c.v.z }, from = { x: b.x, y: y0, z: b.z };
    return { v, from, T, land: { x: b.x + v.x * T, z: b.z + v.z * T } }; // land = where it falls to rim height
  }
  drop(t) { const b = this.ball, c = b.holder; b.holder = null; b.shot = null; if (c) { c.noCatch = t; c.loading = false; c.load = 0; } this.pathT = 0; }
  shoot(c) {
    const b = this.ball, quick = c.loadT < SPOON.tap, mate = this.cars.find(o => o !== c && o.team === c.team), q = c.load;
    c.snapT = 0; c.rest = SPOON.rest; b.last = c;
    if (quick && mate) { const T = 0.75 + flat(mate.p, c.p) / 60, y = c.p.y + 4.2; this.drop(0.7); b.p.y = y; b.v = { x: (mate.p.x + mate.v.x * T * 0.6 - b.p.x) / T, y: G * T / 2 - (y - 2) / T, z: (mate.p.z + mate.v.z * T * 0.6 - b.p.z) / T }; this.emit('pass', { car: c }); return; }
    const l = this.lob(c, q), h = HOOPS[c.team], D = flat(c.p, h); this.drop(0.6); b.p.y = l.from.y; b.v = l.v;
    if (flat(l.land, h) < 14) { b.shot = { by: c, value: D > HOOP.three ? 3 : 2, D }; c.stats.shots++; }
    this.emit('shoot', { car: c, q });
  }
  snap(c) { // empty spoon: swat a loose ball, or flick it off a rival
    const b = this.ball, h = b.holder; c.snapT = 0; c.rest = SPOON.rest; this.emit('snap', { car: c });
    const mx = c.p.x + cos(c.a) * 1.2, mz = c.p.z + sin(c.a) * 1.2, d = hypot(b.p.x - mx, b.p.z - mz, max(0, b.p.y - c.p.y - 4));
    if (d > SPOON.reach || h === c || (h && (h.team === c.team || h.safe > 0))) return;
    if (h) { this.knock(h, c); return; }
    const l = hypot(b.p.x - c.p.x, b.p.z - c.p.z) || 1, block = b.shot && b.shot.by.team !== c.team;
    b.v = { x: cos(c.a) * 14 + (b.p.x - c.p.x) / l * 6, y: SPOON.swatUp, z: sin(c.a) * 14 + (b.p.z - c.p.z) / l * 6 }; b.last = c; b.shot = null; c.noCatch = 0.35; this.pathT = 0;
    this.emit('swat', { car: c, block });
  }
  knock(victim, by) {
    const b = this.ball; this.drop(0.8); const a = this.rand() * 6.28; b.v = { x: cos(a) * 9 + victim.v.x * 0.3, y: 21, z: sin(a) * 9 + victim.v.z * 0.3 }; b.last = by; by.stats.steals++; this.emit('steal', { car: by, victim });
  }
  grab(c) { const b = this.ball; b.holder = c; b.shot = null; b.last = c; b.holdT = 0; Object.assign(b.from, b.p); c.safe = CAR.protect; this.emit('grab', { car: c }); }

  stepCar(c, inp, dt) {
    for (const k of ['noCatch', 'safe', 'rest', 'flop']) c[k] = max(0, c[k] - dt);
    c.snapT += dt; c.launchT += dt; const held = this.ball.holder === c, ok = c.flop <= 0 && this.phase !== 'over';
    // spoon
    const press = ok && inp.shoot && !c.was; c.was = inp.shoot;
    if (press && c.rest <= 0) { if (held) Object.assign(c, { loading: true, load: 0, loadT: 0 }); else this.snap(c); }
    if (c.loading) {
      if (!held) { c.loading = false; c.load = 0; }
      else if (inp.shoot && ok) { c.loadT += dt; const t = c.loadT / SPOON.fill, span = 1 - SPOON.low, k = max(0, t - 1) / span % 2; c.load = t < 1 ? t : 1 - span * (k < 1 ? k : 2 - k); }
      else if (this.phase === 'play') { c.loading = false; this.shoot(c); c.load = 0; } else { c.loading = false; c.load = 0; }
    }
    // steer: turn the nose toward where you point
    const sp = hypot(c.v.x, c.v.z);
    if (inp.aim && ok) { const d = wrap(atan2(inp.aim.z, inp.aim.x) - c.a), k = clamp(sp / 34, 0, 1), rate = c.loading ? CAR.turnAim : (CAR.turnStill * (1 - k) + CAR.turnRoll * k) * (c.grounded ? 1 : 0.25), t = clamp(d * 14, -rate, rate) * dt; c.a = wrap(c.a + t); c.lean = t / dt; } else c.lean = 0;
    const fx = cos(c.a), fz = sin(c.a); let v = c.v.x * fx + c.v.z * fz, side = -c.v.x * fz + c.v.z * fx;
    if (c.grounded) {
      const winding = ok && inp.wind > 0 && !c.loading;
      if (winding) {
        const was = c.wind; c.wind = min(inp.wind, c.wind + dt / CAR.windTime); if (inp.wind < was) c.wind = max(inp.wind, was - dt * 3);
        if (Math.floor(c.wind * 14) > Math.floor(was * 14)) this.emit('click', { car: c, w: c.wind });
        v = abs(v) > 2 ? v - sign(v) * min(abs(v), CAR.brake * dt) : c.wind > was ? -CAR.creep : v * exp(-12 * dt);
      } else if (c.wind > 0.03 && ok) { v = speedOf(c.wind); this.emit('launch', { car: c, w: c.wind }); c.wind = 0; c.launchT = 0; side *= 0.3; }
      else { c.wind = 0; const f = c.loading ? CAR.brake * 0.55 : CAR.roll + CAR.drag * abs(v); v -= sign(v) * min(abs(v), f * dt); }
      side *= exp(-(c.flop > 0 ? 1 : CAR.grip) * dt);
      c.v.x = fx * v - fz * side; c.v.z = fz * v + fx * side;
    }
    // floor, kickers, walls
    const y0 = c.p.y; c.p.x += c.v.x * dt; c.p.z += c.v.z * dt; c.v.y -= G * dt; c.p.y += c.v.y * dt;
    let h = 0, gx = 0, gz = 0;
    for (const r of RAMPS) {
      const { u, w } = onRamp(r, c.p.x, c.p.z), R = 1.2; if (u < 0 || u > RAMP.len + R || abs(w) > HW + R) continue;
      const hh = min(u, RAMP.len) * SLOPE;
      if (hh > y0 + 0.7) { const o = [HW + R - abs(w), RAMP.len + R - u], s = o[0] < o[1], k = s ? sign(w) || 1 : 1, nx = s ? -r.dz * k : r.dx, nz = s ? r.dx * k : r.dz, d = s ? o[0] : o[1]; c.p.x += nx * d; c.p.z += nz * d; const vn = c.v.x * nx + c.v.z * nz; if (vn < 0) { c.v.x -= nx * vn * 1.4; c.v.z -= nz * vn * 1.4; if (vn < -8) this.emit('bounce', { hit: 'card', power: -vn }); } }
      else if (u <= RAMP.len && abs(w) <= HW + 0.6) { h = hh; gx = r.dx * SLOPE; gz = r.dz * SLOPE; }
    }
    if (c.p.y <= h + 1e-4) { if (!c.grounded && c.v.y < -14) this.emit('land', { car: c }); c.p.y = h; c.v.y = max(0, h > 0 ? c.v.x * gx + c.v.z * gz : 0); if (h > 0) { c.v.x -= gx * 9 * dt; c.v.z -= gz * 9 * dt; } c.grounded = true; }
    else if (c.p.y - h > 0.12) { if (c.grounded && c.v.y > 9) this.emit('jump', { car: c }); c.grounded = false; }
    const want = h > 0 && c.grounded ? Math.atan((gx * fx + gz * fz)) : c.grounded ? 0 : clamp(atan2(c.v.y, sp + 8), -0.5, 0.7); c.pitch += (want - c.pitch) * (1 - exp(-10 * dt));
    for (const [k, H] of [['x', BOX.halfL], ['z', BOX.halfW]]) if (abs(c.p[k]) > H - CAR.radius) { const s = sign(c.p[k]); c.p[k] = s * (H - CAR.radius); if (c.v[k] * s > 0) { if (abs(c.v[k]) > 9) this.emit('bounce', { hit: 'wall', power: abs(c.v[k]), car: c }); c.v[k] *= -0.35; } }
  }
  bump() {
    const C = this.cars, R = CAR.radius * 2;
    for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) {
      const a = C[i], b = C[j]; let nx = b.p.x - a.p.x, nz = b.p.z - a.p.z; const d = hypot(nx, nz); if (d >= R || abs(a.p.y - b.p.y) > 2.4) continue;
      nx = d ? nx / d : 1; nz = d ? nz / d : 0; const o = (R - d) / 2; a.p.x -= nx * o; a.p.z -= nz * o; b.p.x += nx * o; b.p.z += nz * o;
      const av = a.v.x * nx + a.v.z * nz, bv = b.v.x * nx + b.v.z * nz, hard = av - bv; if (hard <= 0) continue;
      const J = hard * 0.72; a.v.x -= nx * J; a.v.z -= nz * J; b.v.x += nx * J; b.v.z += nz * J;
      if (hard > 5) this.emit('bump', { p: { x: (a.p.x + b.p.x) / 2, y: 1.5, z: (a.p.z + b.p.z) / 2 }, power: hard });
      if (a.team === b.team) continue; const by = av > -bv ? a : b, vic = by === a ? b : a;
      if (hard > CAR.topple && vic.flop <= 0) { vic.flop = 1; vic.flopSide = this.rand() < 0.5 ? 1 : -1; vic.wind = 0; this.emit('topple', { car: vic, by }); }
      if (hard > CAR.ram && this.ball.holder === vic && vic.safe <= 0) this.knock(vic, by);
    }
  }
  stepBall(dt) {
    const b = this.ball, c = b.holder;
    if (c) {
      b.holdT += dt; const k = min(1, b.holdT / 0.16), back = -0.2 - c.load * 1.1, at = { x: c.p.x + cos(c.a) * back, y: c.p.y + 3.7 - c.load * 0.7 + c.pitch * -0.3, z: c.p.z + sin(c.a) * back };
      for (const q of ['x', 'y', 'z']) b.p[q] = b.from[q] + (at[q] - b.from[q]) * k; Object.assign(b.v, c.v);
      if (!c.grounded && this.phase === 'play') for (const t of [0, 1]) if (b.p.y > HOOP.y - 0.6 && flat(b.p, HOOPS[t]) < HOOP.R + 0.7) { // slam it
        this.drop(0.8); Object.assign(b.p, { x: HOOPS[t].x, y: HOOP.y - 0.2, z: 0 }); Object.assign(b.v, { x: 0, y: -20, z: 0 }); b.last = c; c.v.x *= 0.35; c.v.z *= 0.35; this.basket(t, c); return;
      }
      return;
    }
    const y = b.p.y, h = moveBall(b.p, b.v, dt); if (h) { if (h.power > 3) this.emit('bounce', h); if (h.hit === 'floor' && b.shot) { if (this.phase === 'play') this.emit('miss'); b.shot = null; } else if (b.shot) b.shot.touched = true; }
    b.stuck = hypot(b.v.x, b.v.y, b.v.z) < 0.7 && b.p.y > 4 ? b.stuck + dt : 0; if (b.stuck > 0.5) { b.v.x = -sign(b.p.x) * 7; b.v.y = 8; b.stuck = 0; }
    if (this.phase !== 'play') return;
    if (y >= HOOP.y && b.p.y < HOOP.y && b.v.y < 0) for (const t of [0, 1]) if (flat(b.p, HOOPS[t]) < HOOP.R) { this.basket(t); return; }
    for (const c of this.cars) {
      if (c.noCatch > 0 || c.flop > 0 || (b.shot && b.v.y > 0)) continue; const dy = b.p.y - c.p.y;
      if (dy < 4.6 && hypot(b.p.x - c.p.x, b.p.z - c.p.z) < 3.5 && dy > -1) { this.grab(c); return; }
    }
  }
  basket(team, dunker = null) {
    const b = this.ball, s = b.shot && b.shot.by.team === team ? b.shot : null, pts = s ? s.value : 2, by = s ? s.by : b.last && b.last.team === team ? b.last : null;
    this.score[team] += pts; if (by) { by.stats.pts += pts; by.stats.makes++; if (!s) by.stats.shots++; if (dunker === by) by.stats.dunks++; }
    b.v.x *= 0.15; b.v.z *= 0.15; b.v.y = max(b.v.y, -14); this.conceded = 1 - team; this.phase = 'goal'; this.phaseT = this.practice ? 1.2 : 2.3;
    this.emit('basket', { team, pts, by, dunk: !!dunker, swish: !!s && !s.touched, hoop: HOOPS[team] }); b.shot = null;
  }
}
