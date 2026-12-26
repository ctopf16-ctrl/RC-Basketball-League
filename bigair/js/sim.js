// Big Air simulation: side-on, y is up. No drawing in here, so it also runs in Node.
import { COURT, CAR, BALL, HIT, HOOP, RULES, BOT } from './config.js';
import { think } from './bots.js';
export const STEP = 1 / 120;
const { abs, max, min, hypot, sign, atan2, sin, cos, exp, sqrt, PI } = Math;
export const clamp = (v, a, b) => max(a, min(b, v));
export const wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI));

// Distance to the inside of the rounded court, with the inward normal.
export function shell(x, y, o) {
  const { halfL, height, corner: C } = COURT, h = height / 2, qx = abs(x) - (halfL - C), qy = abs(y - h) - (h - C), sx = x < 0 ? -1 : 1, sy = y < h ? -1 : 1;
  if (qx > 0 && qy > 0) { const l = hypot(qx, qy); o.d = C - l; o.x = -qx / l * sx; o.y = -qy / l * sy; }
  else if (qx > qy) { o.d = C - qx; o.x = -sx; o.y = 0; }
  else { o.d = C - qy; o.x = 0; o.y = -sy; }
  return o;
}
const sh = {};
export const hoopX = (team) => (team === 0 ? 1 : -1) * HOOP.x; // the hoop this team shoots at

const bounce = (p, v, nx, ny, e) => { const vn = v.x * nx + v.y * ny; if (vn >= 0) return 0; const k = -vn < 1.6 ? 1 : 1 + e; v.x -= vn * nx * k; v.y -= vn * ny * k; return -vn; };
// Moves the ball one step and returns the loudest thing it touched.
export function moveBall(p, v, dt) {
  const r = BALL.radius; let hit = null, power = 0;
  p.x += v.x * dt; p.y += v.y * dt - 0.5 * BALL.gravity * dt * dt; v.y -= BALL.gravity * dt;
  shell(p.x, p.y, sh);
  if (sh.d < r) { p.x += sh.x * (r - sh.d); p.y += sh.y * (r - sh.d); const k = bounce(p, v, sh.x, sh.y, sh.y > 0.8 ? BALL.floor : BALL.wall); if (k) { if (k > 1.6) { v.x *= 0.96; hit = sh.y > 0.6 ? 'floor' : 'wall'; power = k; } else v.x *= exp(-0.5 * dt); } }
  if (abs(p.y - HOOP.y) < 14) for (const s of [-1, 1]) {
    const cx = s * HOOP.x; if (abs(p.x - cx) > 9) continue;
    const pts = [[cx - HOOP.half, HOOP.y], [cx + HOOP.half, HOOP.y], [cx + s * HOOP.board, clamp(p.y, HOOP.y + HOOP.low, HOOP.y + HOOP.high)]];
    pts.forEach(([x, y], i) => { const dx = p.x - x, dy = p.y - y, l = hypot(dx, dy) || 1e-6, R = r + HOOP.tube; if (l < R) { p.x += dx / l * (R - l); p.y += dy / l * (R - l); const k = bounce(p, v, dx / l, dy / l, BALL.rim); if (k > power) { hit = i === 2 ? 'board' : 'rim'; power = k; } } });
    // the net only opens downwards
    if (v.y > 0 && abs(p.x - cx) < HOOP.half && p.y + r > HOOP.y - 2.2 && p.y < HOOP.y - 0.6) { v.y *= -0.35; hit = 'net'; power = 4; }
  }
  const s = hypot(v.x, v.y); if (s > BALL.top) { v.x *= BALL.top / s; v.y *= BALL.top / s; }
  return hit && { hit, power };
}

// The one rule for hitting the ball, shared by the game and the bots' planning.
export function strike(bv, nx, ny, cv, flip = false) {
  const vn = cv.x * nx + cv.y * ny, bn = bv.x * nx + bv.y * ny, rel = vn - bn; if (rel <= 0) return null;
  const k = min(1, rel / HIT.full), lift = ny > -0.45 ? HIT.lift * k : 0, l = hypot(nx, ny + lift);
  const out = max(0, vn) + rel * HIT.spring * (flip ? HIT.flip : 1) + HIT.kick * k * k * (flip ? 1.35 : 1), tx = (bv.x - bn * nx) * 0.55, ty = (bv.y - bn * ny) * 0.55;
  return { x: tx + nx / l * out, y: ty + (ny + lift) / l * out, rel };
}
// Follow a ball until it scores or hits the floor. Returns which side scored (1 right, -1 left) or 0, and how near it came.
export function flight(p, v, want = 0) {
  p = { ...p }; v = { ...v }; let near = 99, off = 0;
  for (let i = 0; i < 170; i++) {
    const y = p.y; const h = moveBall(p, v, 1 / 60);
    if (y >= HOOP.y && p.y < HOOP.y && v.y < 0) { if (abs(abs(p.x) - HOOP.x) < HOOP.half) return { side: sign(p.x), near: 0, off: 0 }; const d = p.x - want * HOOP.x; if (abs(d) < near) { near = abs(d); off = d * want; } }
    if (h && h.hit === 'floor') break;
  }
  return { side: 0, near, off };
}

// Bend a hit towards the ring this team shoots at, by no more than `budget`. Hits away from it are left alone.
// A drive has to be near the right speed. A flip only has to be near the right direction: spare power is let go.
export function aim(p, v, team, budget, flip = false) {
  const dir = team ? -1 : 1, hx = dir * HOOP.x, g = BALL.gravity, up = p.y - HOOP.y, s = hypot(v.x, v.y);
  if (v.y < 8 && up < 2 || v.x * dir < -2 && (hx - p.x) * dir > 7) return v;
  let best = null, cost = 1e9;
  for (let y = flip ? 8 : v.y - budget; y <= (flip ? 56 : v.y + budget); y += 1) {
    const q = y * y + 2 * g * up, top = p.y + (y > 0 ? y * y / (2 * g) : 0); if (q < 0 || top < HOOP.y + HIT.clear || top > COURT.height - 3) continue;
    const x = (hx - p.x) * g / (y + sqrt(q)), k = hypot(x, y); if (abs(x) > 1.5 * sqrt(q) || k > BALL.top) continue; // too flat to drop in, or too far
    const c = flip ? abs(wrap(atan2(y, x) - atan2(v.y, v.x))) * k + max(0, k - s) : hypot(x - v.x, y - v.y); if (c < cost) { cost = c; best = { ...v, x, y }; }
  }
  if (!best || cost > budget * 2) return v;
  if (cost <= budget) return flight(p, best).side === dir ? best : v;
  const k = budget / cost; return { ...v, x: v.x + (best.x - v.x) * k, y: v.y + (best.y - v.y) * k };
}
// Everything a hit does to the ball. Driving into it the wrong way only pops it up, so you can get underneath and round it.
export function send(p, bv, n, cv, team, flip, help = 1, grounded = false) {
  const h = strike(bv, n.x, n.y, cv, flip); if (!h) return null; const back = h.x * (team ? -1 : 1) < 0;
  if (back && grounded && !flip && n.y > -0.3) return { ...h, x: h.x * HIT.back, y: clamp(h.y, min(16, h.rel), 24) };
  if (back) { for (const k of [1, 1.15, 0.8, 1.35, 0.6, 1.6, 0.3]) { const o = { ...h, x: h.x * k }; if (flight(p, o).side !== (team ? 1 : -1)) return o; } return h; } // about to drop in their own hoop: knock it past
  return aim(p, h, team, (flip ? HIT.bendFlip : HIT.bend) * help * min(1, h.rel / HIT.full), flip);
}
// Which way a flip throws the car: where you point, leaning towards a ball that is close.
export function flipWay(c, b, ax, ay) {
  let x = ax, y = ay; const dx = b.x - c.p.x, dy = b.y - c.p.y, l = hypot(dx, dy) || 1, s = hypot(ax, ay), near = l < CAR.seek;
  if (s < 0.3) return near ? { x: dx / l, y: dy / l } : null;
  x /= s; y /= s; if (near && (x * dx + y * dy) / l > 0.1) { x += dx / l * CAR.pull; y += dy / l * CAR.pull; const n = hypot(x, y); x /= n; y /= n; }
  return { x: x * min(1, s), y: y * min(1, s) };
}
const touch = (cx, cy, a, bx, by) => { const dx = bx - cx, dy = by - cy, ca = cos(a), sa = sin(a), k = clamp(dx * ca + dy * sa, -CAR.half, CAR.half), x = dx - ca * k, y = dy - sa * k, l = hypot(x, y) || 1e-6; return { l, x: x / l, y: y / l }; };
// If this car carries on (or flips now), where does the ball go? Null when they will not meet soon.
export function preview(m, c, inp) {
  const p = { ...c.p }, v = { ...c.v }, b = { ...m.ball.p }, w = { ...m.ball.v }, dt = STEP; let a = c.a, flip = c.flip < CAR.flipTime, way = null;
  if (!c.grounded && !c.used && (way = flipWay(c, b, inp.x || 0, inp.y || 0))) { v.x += way.x * CAR.flip; v.y += way.y * CAR.flip * 0.8 + CAR.flipLift; flip = true; }
  const spin = flip ? (way ? -sign(way.x || 1) : c.flipDir) * 2 * PI / CAR.flipTime : 0;
  for (let t = 0; t < (way ? CAR.flipTime : 0.6); t += dt) {
    if (!c.grounded) { const ax = inp.x || 0; v.y -= CAR.gravity * dt; if (ax * v.x < CAR.drive * abs(ax)) v.x += ax * CAR.air * dt; a += spin * dt; if (p.y < CAR.ride + 0.4 && v.y < 0) return null; } else { const s = shell(p.x, p.y, {}); if (s.y < 0.9) return null; }
    p.x += v.x * dt; p.y += v.y * dt; moveBall(b, w, dt); const n = touch(p.x, p.y, a, b.x, b.y); if (n.l > BALL.radius + CAR.radius) continue;
    const f = send(b, w, n, v, c.team, flip, 1, c.grounded); if (!f || f.rel < 7) return null;
    const pts = []; let good = false;
    for (let i = 0; i < 340; i++) { const y = b.y, h = moveBall(b, f, dt); if (i % 10 === 0) pts.push({ x: b.x, y: b.y }); if (y >= HOOP.y && b.y < HOOP.y && f.y < 0 && abs(abs(b.x) - HOOP.x) < HOOP.half) { good = b.x * (c.team ? -1 : 1) > 0; break; } if (h && h.hit === 'floor') break; }
    return { pts, good, flip: !!way, t };
  }
  return null;
}

export class Match {
  constructor({ size = 1, skill = 1, minutes = 3, practice = false, allBots = false, seed = 0 } = {}) {
    let s = (seed || (Math.random() * 1e9) | 0) >>> 0;
    this.rand = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    Object.assign(this, { size, skill, practice, clock: practice ? 0 : minutes * 60, score: [0, 0], time: 0, overtime: false, events: [], hang: 0, path: [], pathT: 0 });
    this.cars = [];
    for (let t = 0; t < (practice ? 1 : 2); t++) for (let i = 0; i < (practice ? 1 : size); i++) {
      const human = !allBots && t === 0 && i === 0;
      this.cars.push({ id: this.cars.length, team: t, slot: i, human, bot: human ? null : { t: 0, seed: this.rand(), miss: 0 }, p: { x: 0, y: 0 }, v: { x: 0, y: 0 }, prev: { x: 0, y: 0, a: 0 }, a: 0, m: 1, w: 0, s: 0, grounded: true, n: { x: 0, y: 1 }, jets: 100, jetting: false, used: false, flip: 9, flipDir: 1, held: false, stun: 0, squash: 0, over: 0, rest: 0, touchT: 0, off: 0, stats: { pts: 0, hits: 0, makes: 0, threes: 0, alleys: 0, blocks: 0 } });
    }
    this.ball = { p: { x: 0, y: 20 }, v: { x: 0, y: 0 }, prev: { x: 0, y: 20 }, a: 0, last: null, value: 2, alley: false, live: false, stuck: 0, squash: 0, sx: 0, sy: 1 };
    this.kickoff(null);
  }
  emit(type, d = {}) { this.events.push({ type, ...d }); }
  kickoff(to) {
    for (const c of this.cars) {
      const s = c.team ? 1 : -1, x = s * ((to === null ? 21 : to === c.team ? 17 : 25) + c.slot * 11);
      Object.assign(c.p, { x, y: CAR.ride }); Object.assign(c.v, { x: 0, y: 0 }); Object.assign(c, { a: c.team ? PI : 0, m: c.team ? -1 : 1, w: 0, s: 0, grounded: true, n: { x: 0, y: 1 }, jets: 100, used: false, flip: 9, stun: 0, off: 0 });
      if (c.bot) c.bot.go = 0;
      Object.assign(c.prev, { x, y: CAR.ride, a: c.a });
    }
    const b = this.ball; Object.assign(b.p, { x: this.practice ? this.cars[0].p.x + 13 : 0, y: this.practice ? 12 : 24 }); Object.assign(b.v, { x: 0, y: 0 }); Object.assign(b.prev, b.p); Object.assign(b, { last: null, live: false, stuck: 0, a: 0 });
    this.phase = 'ready'; this.phaseT = this.practice ? 0.35 : to === null ? RULES.first : RULES.again; this.beep = 9; b.going = 0; b.rival = null; this.hang = 0; this.path.length = 0;
  }
  step(input) {
    const dt = STEP, b = this.ball; this.time += dt;
    for (const c of this.cars) { c.prev.x = c.p.x; c.prev.y = c.p.y; c.prev.a = c.a; }
    b.prev.x = b.p.x; b.prev.y = b.p.y;
    if (this.phase === 'ready') { this.phaseT -= dt; const n = Math.ceil(this.phaseT / 0.7); if (n !== this.beep && !this.practice) { this.beep = n; this.emit(n > 0 ? 'count' : 'go', { n }); } if (this.phaseT <= 0) this.phase = 'play'; return; }
    if (this.phase === 'over') { this.stepBall(dt); return; }
    if (this.phase === 'goal' && (this.phaseT -= dt) <= 0) { if (!this.practice && (this.overtime || this.clock <= 0) && this.score[0] !== this.score[1]) return this.finish(); if (!this.practice && this.clock <= 0) this.extra(); else this.kickoff(this.conceded); return; }
    if (this.phase === 'play') {
      if (this.practice || this.overtime) this.clock += dt;
      else { const was = this.clock; this.clock = max(0, was - dt); if (this.clock < 10 && Math.ceil(was) !== Math.ceil(this.clock)) this.emit('tick', { n: Math.ceil(this.clock) });
        if (!this.clock) { if (was > 0) { this.emit('buzzer'); this.late = 0; } this.late += dt; if (!(b.live && b.p.y > 4 && this.late < 3)) { if (this.score[0] === this.score[1]) this.extra(); else this.finish(); return; } } }
    }
    if ((this.pathT -= dt) <= 0) this.predict();
    for (const c of this.cars) this.stepCar(c, c.bot ? think(this, c, dt) : input, dt);
    this.bump(); this.stepBall(dt);
  }
  extra() { this.overtime = true; this.clock = 0; this.emit('overtime'); this.kickoff(null); }
  finish() { this.phase = 'over'; this.hang = 0; this.winner = this.score[0] > this.score[1] ? 0 : 1; this.emit('over', { winner: this.winner }); }
  predict() { this.pathT = 0.1; this.path.length = 0; const p = { ...this.ball.p }, v = { ...this.ball.v }; for (let i = 1; i <= 160; i++) { moveBall(p, v, 1 / 60); if (i % 4 === 0) this.path.push({ x: p.x, y: p.y, vx: v.x, vy: v.y, t: i / 60 }); } }

  stepCar(c, inp, dt) {
    let ax = inp.x || 0, ay = inp.y || 0; const l = hypot(ax, ay); if (l > 1) { ax /= l; ay /= l; }
    c.stun = max(0, c.stun - dt); c.touchT = max(0, c.touchT - dt); c.off = max(0, c.off - dt); c.flip += dt; c.scrape = max(0, (c.scrape || 0) - dt); c.squash *= exp(-9 * dt); if (c.stun > 0) ax = ay = 0;
    const press = inp.jump && !c.held && !c.stun; c.held = !!inp.jump; const jet = inp.jets && c.jets > 0 && !c.stun; c.jetting = jet;
    shell(c.p.x, c.p.y, sh); let n = { x: sh.x, y: sh.y };
    const near = sh.d < CAR.ride + 0.14 && !c.off && n.y > -0.25, was = c.grounded;
    c.grounded = near;
    if (near) {
      const tx = n.y, ty = -n.x, wall = 1 - clamp(n.y, 0, 1); let s = c.v.x * tx + c.v.y * ty; const vn = c.v.x * n.x + c.v.y * n.y;
      if (!was) { // landing: come down on the wheels, whichever way up
        const dir = cos(c.a) * tx + sin(c.a) * ty >= 0 ? 1 : -1; c.m = dir; c.w = 0; c.squash = min(0.5, -vn * 0.018); if (vn < -12) this.emit('land', { car: c, power: -vn }); }
      c.used = false; c.flip = 9; c.n = n;
      const into = max(0, -(ax * n.x + ay * n.y)), thr = clamp(ax * tx + ay * ty + into * wall * 1.4 * (abs(s) > 1 ? sign(s) : c.m), -1, 1);
      if (abs(thr) > 0.12) c.m = sign(thr); else if (abs(s) > 3) c.m = sign(s);
      const top = jet ? CAR.jetTop : CAR.drive;
      if (jet) { const d = c.m; s += d * (s * d < 0 ? CAR.brake : CAR.jetPush) * dt * (s * d < top ? 1 : 0); }
      else if (abs(thr) > 0.12) { if (thr * s < 0) s += sign(thr) * CAR.brake * dt; else if (abs(s) < top * abs(thr)) s += thr * CAR.accel * (1.12 - abs(s) / top) * dt; else s -= sign(s) * CAR.coast * dt; }
      else s -= sign(s) * min(abs(s), CAR.coast * dt);
      s += -CAR.gravity * 0.75 * ty * dt; // hills are hills
      c.s = s; c.v.x = tx * s; c.v.y = ty * s; c.a += wrap(atan2(ty * c.m, tx * c.m) - c.a) * (1 - exp(-26 * dt));
      const gap = CAR.ride - sh.d; c.p.x += n.x * gap * 0.5; c.p.y += n.y * gap * 0.5;
      c.jets = jet ? max(0, c.jets - CAR.jetDrain * dt) : min(100, c.jets + CAR.refill * dt);
      if (n.y < 0.45 && abs(s) < CAR.cling) { c.off = 0.35; c.v.x += n.x * 5; }
      if (n.y < -0.1) { c.off = 0.3; c.v.y -= 3; }
      if (press) { c.v.x += n.x * CAR.jump; c.v.y += n.y * CAR.jump + (n.y < 0.4 ? 5 : 0); c.off = 0.12; c.grounded = false; c.squash = -0.35; this.emit('jump', { car: c }); }
    } else {
      c.s = c.v.x * cos(c.a) + c.v.y * sin(c.a);
      if ((c.rest = hypot(c.v.x, c.v.y) < 4 ? c.rest + dt : 0) > 0.15) c.used = false; // lying on another car: let it jump off
      if (press && !c.used) {
        c.used = true; c.squash = -0.25;
        const way = flipWay(c, this.ball.p, ax, ay);
        if (way) { c.v.x += way.x * CAR.flip; c.v.y += way.y * CAR.flip * 0.8 + CAR.flipLift; c.flip = 0; c.flipDir = abs(way.x) > 0.1 ? -sign(way.x) : c.m; this.emit('flip', { car: c }); }
        else { c.v.y = max(c.v.y, 0) + 16; this.emit('jump', { car: c }); }
      }
      c.v.y -= CAR.gravity * dt; if (ax * c.v.x < CAR.drive * abs(ax)) c.v.x += ax * CAR.air * dt;
      if (jet) { c.v.x += cos(c.a) * CAR.jetPush * dt; c.v.y += sin(c.a) * CAR.jetPush * dt; c.jets = max(0, c.jets - CAR.jetDrain * dt); }
      const sp = hypot(c.v.x, c.v.y); if (sp > CAR.jetTop) { c.v.x *= CAR.jetTop / sp; c.v.y *= CAR.jetTop / sp; }
      if (c.flip < CAR.flipTime) { c.w = 0; c.a += c.flipDir * 2 * PI / CAR.flipTime * dt; }
      else { const go = hypot(ax, ay) > 0.25 && (jet || !(c.scrape > 0)), want = go ? clamp(wrap(atan2(ay, ax) - c.a) * CAR.turnSnap, -CAR.turn, CAR.turn) : 0; c.w += (want - c.w) * (1 - exp(-(go ? CAR.turnEase : 5) * dt)); c.a += c.w * dt; }
      if (c.scrape > 0 && !jet) c.a += clamp(wrap(c.flat - c.a), -7 * dt, 7 * dt);
      // roll the wheels back under the car when it has been upside down for a moment
      c.over = cos(c.a) * c.m < -0.25 && c.flip > CAR.flipTime ? c.over + dt : 0; if (c.over > 0.22) { c.m = -c.m; c.over = 0; }
    }
    c.p.x += c.v.x * dt; c.p.y += c.v.y * dt;
    // nose and tail stay inside too
    for (const k of c.grounded ? [0] : [-1, 0, 1]) { shell(c.p.x + cos(c.a) * CAR.half * k, c.p.y + sin(c.a) * CAR.half * k, sh); const r = CAR.radius * 0.9; if (sh.d < r) { const g = r - sh.d; c.p.x += sh.x * g; c.p.y += sh.y * g; const vn = c.v.x * sh.x + c.v.y * sh.y; if (vn < 0) { c.v.x -= vn * sh.x; c.v.y -= vn * sh.y; } if (k && sh.y > -0.25) { c.scrape = 0.2; c.flat = atan2(-sh.x, sh.y); if (cos(c.a - c.flat) < 0) c.flat += PI; // touching with nose or tail: fall onto the wheels, whatever the stick says
        const d = cos(c.a) * sh.y - sin(c.a) * sh.x >= 0 ? 1 : -1; c.a += clamp(wrap(atan2(-sh.x * d, sh.y * d) - c.a), -13 * dt, 13 * dt); } } }
  }

  bump() {
    const cs = this.cars; for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
      const a = cs[i], b = cs[j]; let deep = 0, nx = 0, ny = 0;
      for (const s of [-1, 0, 1]) for (const q of [-1, 0, 1]) { const dx = b.p.x + cos(b.a) * CAR.half * q - a.p.x - cos(a.a) * CAR.half * s, dy = b.p.y + sin(b.a) * CAR.half * q - a.p.y - sin(a.a) * CAR.half * s, l = hypot(dx, dy) || 1, d = 2 * CAR.radius - l; if (d > deep) { deep = d; nx = dx / l; ny = dy / l; } }
      if (!deep) continue; if (abs(ny) > 0.5) { const q = (a.p.x < b.p.x ? -1 : 1) * 34 * STEP; a.v.x += q; b.v.x -= q; } // stacked cars slide apart
      if (ny < 0.5 && ny > -0.5) ny += (a.p.y <= b.p.y ? 0.12 : -0.12); a.p.x -= nx * deep / 2; a.p.y -= ny * deep / 2; b.p.x += nx * deep / 2; b.p.y += ny * deep / 2;
      const va = a.v.x * nx + a.v.y * ny, vb = -(b.v.x * nx + b.v.y * ny), rel = va + vb; if (rel <= 0) continue;
      const J = rel * 0.62; a.v.x -= nx * J; a.v.y -= ny * J; b.v.x += nx * J; b.v.y += ny * J;
      if (rel > 7) this.emit('bump', { power: rel, x: (a.p.x + b.p.x) / 2, y: (a.p.y + b.p.y) / 2 });
      if (a.team !== b.team && rel > RULES.wreck) { const o = va > vb ? b : a; o.stun = 0.45; o.v.y += 12; o.off = 0.2; o.w = 9 * (va > vb ? -1 : 1) * (nx > 0 ? 1 : -1); this.emit('wreck', { car: o }); }
    }
  }

  stepBall(dt) {
    const b = this.ball, y = b.p.y; b.squash *= exp(-11 * dt);
    const h = moveBall(b.p, b.v, dt); b.a -= b.v.x / BALL.radius * dt * 0.7;
    if (h) { if (h.power > 3) { this.emit('bounce', { ...h, x: b.p.x, y: b.p.y }); if (h.power > 12) { b.squash = min(0.3, h.power * 0.008); shell(b.p.x, b.p.y, sh); b.sx = sh.x; b.sy = sh.y; } } if (h.hit === 'floor') { b.live = false; b.touched = false; b.going = 0; } else b.touched = true; }
    b.stuck = hypot(b.v.x, b.v.y) < 2.5 && b.p.y > 6 ? b.stuck + dt : 0; if (b.stuck > 0.5) { b.v.x = -sign(b.p.x) * 9; b.v.y = 9; b.stuck = 0; }
    if (this.phase === 'play' && y >= HOOP.y && b.p.y < HOOP.y && b.v.y < 0 && abs(abs(b.p.x) - HOOP.x) < HOOP.half) return this.basket(b.p.x > 0 ? 0 : 1);
    // squeezed between cars: it pops up out of the pile
    b.jam = this.phase === 'play' && hypot(b.v.x, b.v.y) < 5 && this.cars.filter(c => hypot(c.p.x - b.p.x, c.p.y - b.p.y) < 7.5).length > 1 ? (b.jam || 0) + dt : 0;
    if (b.jam > 0.7) { b.jam = 0; b.v.x = -sign(b.p.x) * 6; b.v.y = 32; b.last = null; this.emit('pop', { x: b.p.x, y: b.p.y }); }
    // time eases while a live ball drops towards a ring
    let hang = false; if (this.phase === 'play' && b.live && b.v.y < 4 && b.p.y > HOOP.y - 0.5) { const t = (b.v.y + sqrt(max(0, b.v.y * b.v.y + 2 * BALL.gravity * (b.p.y - HOOP.y)))) / BALL.gravity; hang = t < RULES.hangWindow && abs(abs(b.p.x + b.v.x * t) - HOOP.x) < HOOP.half + 1; }
    this.hang += ((hang ? 1 : 0) - this.hang) * (1 - exp(-(hang ? 16 : 22) * dt));
    if (this.phase === 'over') return;
    for (const c of this.cars) {
      const dx = b.p.x - c.p.x, dy = b.p.y - c.p.y; if (abs(dx) > 6 || abs(dy) > 6) continue;
      const ca = cos(c.a), sa = sin(c.a), k = clamp(dx * ca + dy * sa, -CAR.half, CAR.half), ex = dx - ca * k, ey = dy - sa * k, l = hypot(ex, ey) || 1e-6, R = BALL.radius + CAR.radius; if (l >= R) continue;
      const nx = ex / l, ny = ey / l; b.p.x += nx * (R - l); b.p.y += ny * (R - l);
      const flip = c.flip < CAR.flipTime + 0.08, o = send(b.p, b.v, { x: nx, y: ny }, c.v, c.team, flip, (c.human ? 1 : BOT.bend[this.skill]) * (this.overtime ? 1 + this.clock / 20 : 1), c.grounded); if (!o) continue;
      const block = b.live && b.last && b.last.team !== c.team && b.v.x * (b.last.team ? -1 : 1) > 4 && b.p.y > 6;
      b.v.x = o.x; b.v.y = o.y; const rc = o.rel * HIT.recoil; c.v.x -= nx * rc; c.v.y -= ny * rc * 0.6;
      this.pathT = 0; if (b.last && b.last.team !== c.team) b.rival = { car: b.last, value: b.value, alley: b.alley, t: this.time }; b.last = c; b.touched = false; const s = c.team ? -1 : 1; b.value = b.p.x * s < 0 ? 3 : 2; b.alley = !c.grounded && c.p.y > HOOP.y - 1; b.live = b.v.y > 6; b.going = b.live ? flight(b.p, b.v).side : 0;
      if (o.rel > 4 && c.touchT <= 0) { c.stats.hits++; c.touchT = 0.12; b.squash = min(0.42, o.rel * 0.012); b.sx = nx; b.sy = ny; c.squash = min(0.3, o.rel * 0.01); this.emit('hit', { car: c, power: o.rel, flip, on: b.going === s, hard: o.rel > HIT.hard, x: b.p.x - nx * BALL.radius, y: b.p.y - ny * BALL.radius }); if (block && o.rel > 8) { c.stats.blocks++; this.emit('block', { car: c }); } }
    }
    // a ball pinned between car and wall must not be pushed outside
    shell(b.p.x, b.p.y, sh); if (sh.d < BALL.radius) { b.p.x += sh.x * (BALL.radius - sh.d); b.p.y += sh.y * (BALL.radius - sh.d); }
  }

  basket(team) {
    const b = this.ball, r = b.rival; if (b.last && b.last.team !== team && r && r.car.team === team && this.time - r.t < 1.5) Object.assign(b, { last: r.car, value: r.value, alley: r.alley }); // a shot they only got a tyre to still counts for the shooter
    const own = b.last && b.last.team === team ? b.last : null, alley = !!own && b.alley, pts = (own ? b.value : 2) + (alley ? 1 : 0);
    this.score[team] += pts; if (own) { own.stats.pts += pts; own.stats.makes++; if (b.value === 3) own.stats.threes++; if (alley) own.stats.alleys++; }
    b.v.x *= 0.15; b.v.y = -11; b.live = false; b.going = 0; this.conceded = 1 - team; this.phase = 'goal'; this.phaseT = this.practice ? 1.1 : RULES.cheer; this.hang = 0;
    this.emit('basket', { team, pts, by: own, three: !!own && b.value === 3, alley, swish: !b.touched, x: hoopX(team), y: HOOP.y });
  }
}
