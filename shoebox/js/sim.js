// Shoebox rules and physics. No drawing here, so it also runs in Node.
import { CAR, ZIP, SHOT, HOT, PACE, SLAM, RULES, BUFFER, BALL, GRAVITY as G, BOX, HOOP, RAMP } from './config.js';
import { think } from './bots.js';
export const STEP = 1 / 120;
const { abs, max, min, hypot, sin, cos, atan2, PI, exp, sign } = Math;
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
export const onRamp = (r, x, z) => { const X = x - r.x, Z = z - r.z; return { u: X * r.dx + Z * r.dz, w: -X * r.dz + Z * r.dx }; };
const HW = RAMP.wid / 2, SLOPE = RAMP.h / RAMP.len;

function rim(p, v, r) { // bounce a ball off the wire ring
  const s = sign(p.x) || 1; if (abs(p.y - HOOP.y) > r + 0.5 || abs(p.x - s * HOOP.x) > HOOP.R + r + 1) return 0;
  const dx = p.x - s * HOOP.x, dz = p.z, l = hypot(dx, dz) || 1e-6, ox = dx - dx / l * HOOP.R, oz = dz - dz / l * HOOP.R, oy = p.y - HOOP.y, d = hypot(ox, oy, oz), R = r + HOOP.tube;
  if (d >= R || d < 1e-6) return 0;
  const nx = ox / d, ny = oy / d, nz = oz / d; p.x += nx * (R - d); p.y += ny * (R - d); p.z += nz * (R - d);
  const vn = v.x * nx + v.y * ny + v.z * nz; if (vn >= 0) return 0;
  const k = -vn * (1 + BALL.rim); v.x += nx * k; v.y += ny * k; v.z += nz * k; return -vn;
}
export function moveBall(p, v, dt, sure = false) { // sure = a well-timed shot: nothing between the car and the hoop gets in its way
  const r = BALL.radius; let hit = null, power = 0;
  p.x += v.x * dt; p.y += v.y * dt - G * dt * dt / 2; p.z += v.z * dt; v.y -= G * dt;
  if (p.y < r) { p.y = r; if (v.y < 0) { hit = 'floor'; power = -v.y; v.y = power < 2 ? 0 : power * BALL.bounce; const f = power > 2 ? 0.93 : exp(-0.75 * dt); v.x *= f; v.z *= f; } }
  for (const [k, H] of [['x', BOX.halfL], ['z', BOX.halfW]]) if (abs(p[k]) > H - r) { const s = sign(p[k]); p[k] = s * (H - r); if (v[k] * s > 0) { if (abs(v[k]) > power) { hit = 'wall'; power = abs(v[k]); } v[k] *= -BALL.wall; } }
  if (p.y > HOOP.boardLo && p.y < HOOP.boardHi && abs(p.z) < HOOP.boardW + 0.6 && abs(p.x) > HOOP.board - r) { const s = sign(p.x); p.x = s * (HOOP.board - r); if (v.x * s > 0) { hit = 'board'; power = abs(v.x); v.x *= -BALL.board; } }
  if (!sure && p.y < RAMP.h + r) for (const q of RAMPS) {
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
  if (sure) return hit && { hit, power };
  const k = rim(p, v, r); if (k) { hit = 'rim'; power = k; }
  if (v.y > 0 && p.y < HOOP.y && p.y + r > HOOP.y - 2 && hypot(abs(p.x) - HOOP.x, p.z) < HOOP.R) { v.y *= -0.2; hit = 'net'; power = 3; }
  return hit && { hit, power };
}
const lerp = (a, b, t) => a + (b - a) * t;

// One set of controls for people and bots: aim = where to go (a floor direction, length up to 1), btn = the one button.
export class Match {
  constructor({ size = 1, skill = 1, minutes = 2, practice = false, allBots = false, seed = 0, rules = 'classic', humans = allBots ? [] : [0] } = {}) { // humans: which cars are driven by people
    this.rs = (seed || (Math.random() * 1e9) | 0) >>> 0; // on the match, so an online copy can carry on from the same place
    this.rand = () => { const s = this.rs = (this.rs + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    this.rules = RULES[rules] || RULES.classic;
    Object.assign(this, { tries: 0, size, skill, practice, allBots, clock: practice ? 0 : minutes * 60, score: [0, 0], time: 0, overtime: false, events: [], cars: [], path: [], pathT: 0, streak: 0, lastTeam: -1, hot: -1, double: false, away: 0 });
    for (let t = 0; t < (practice ? 1 : 2); t++) for (let i = 0; i < (practice ? 1 : size); i++) this.cars.push({
      id: this.cars.length, team: t, slot: i, human: humans.includes(this.cars.length), bot: humans.includes(this.cars.length) ? null : {},
      p: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 }, a: 0, arm: 0, run: 0, prev: { x: 0, y: 0, z: 0, a: 0 }, grounded: true, pitch: 0, lean: 0,
      was: false, buf: 0, zip: 0, zipA: 0, rest: 0, loading: false, loadT: 0, throwT: 9, slam: null, flop: 0, flopSide: 1, tell: 0, free: false, noCatch: 0, safe: 0, vault: false, swing: 0, swung: false, hook: null, reel: 0,
      out: { aim: null, btn: false }, stats: { pts: 0, shots: 0, makes: 0, steals: 0, dunks: 0, blocks: 0 } });
    this.ball = { p: { x: 0, y: 9, z: 0 }, v: { x: 0, y: 0, z: 0 }, prev: { x: 0, y: 9, z: 0 }, holder: null, last: null, shot: null, pass: null, holdT: 0, from: { x: 0, y: 0, z: 0 }, stuck: 0, give: -1, giveT: 0 };
    this.faceOff();
  }
  emit(type, d = {}) { this.events.push({ type, ...d }); }
  faceOff() { // only at the start and before extra time: baskets don't stop play
    for (const c of this.cars) {
      const s = c.team ? 1 : -1; Object.assign(c.p, { x: s * (19 + c.slot * 5), y: 0, z: c.slot ? 18 : 0 }); Object.assign(c.v, { x: 0, y: 0, z: 0 });
      Object.assign(c, { a: s > 0 ? PI : 0, arm: s > 0 ? PI : 0, run: 0, buf: 0, zip: 0, rest: 0, loading: false, slam: null, flop: 0, noCatch: 0, safe: 0, grounded: true, pitch: 0, vault: false, swing: 0, swung: false, hook: null, reel: 0 }); Object.assign(c.prev, c.p, { a: c.a }); if (c.bot) c.bot = {};
    }
    const b = this.ball; Object.assign(b.p, this.practice ? { x: -6, y: 6, z: 0 } : { x: 0, y: 13, z: 0 }); Object.assign(b.v, { x: 0, y: 0, z: 0 }); Object.assign(b.prev, b.p); Object.assign(b, { holder: null, last: null, shot: null, pass: null, stuck: 0, give: -1, giveT: 0 });
    this.phase = 'ready'; this.phaseT = this.practice ? 0.2 : PACE.ready; if (!this.practice) this.emit('ready');
  }
  step(input) {
    const dt = STEP; this.time += dt;
    for (const c of this.cars) Object.assign(c.prev, c.p, { a: c.a }); Object.assign(this.ball.prev, this.ball.p);
    if (this.phase === 'ready') { if ((this.phaseT -= dt) <= 0) { this.phase = 'play'; if (!this.practice) this.emit('go'); } else return; }
    if (this.phase === 'over') { this.stepBall(dt); return; }
    if (this.phase === 'goal' && (this.phaseT -= dt) <= 0) {
      if (!this.practice && (this.overtime || this.clock <= 0)) { if (this.score[0] !== this.score[1]) this.finish(); else this.startOvertime(); return; }
      this.phase = 'play'; this.toss(this.conceded);
    }
    if (this.practice || this.overtime) this.clock += dt;
    else {
      const was = this.clock; this.clock = max(0, was - dt); if (this.clock < 10 && was > 0 && Math.ceil(was) !== Math.ceil(this.clock)) this.emit('tick', { n: Math.ceil(this.clock) });
      if (!this.double && this.clock <= PACE.double) { this.double = true; this.emit('double'); }
      if (this.clock <= 0) { if (was > 0) this.emit('buzzer'); this.away += dt; const live = this.phase === 'goal' || (this.away < 3 && (this.ball.shot || this.cars.some(c => c.slam))); if (!live) { this.away = 0; if (this.score[0] === this.score[1]) this.startOvertime(); else this.finish(); return; } } // a shot in the air still counts
    }
    if ((this.pathT -= dt) <= 0) this.predict();
    for (const c of this.cars) this.stepCar(c, c.bot ? think(this, c, dt) : Array.isArray(input) ? input[c.id] : input, dt);
    this.bump(); this.stepBall(dt); this.blocksInAir();
  }
  startOvertime() { this.overtime = true; this.double = false; this.clock = 0; this.emit('overtime'); this.faceOff(); }
  finish() { this.phase = 'over'; this.winner = this.score[0] > this.score[1] ? 0 : 1; this.emit('over', { winner: this.winner }); }
  predict() { this.pathT = 0.12; this.path.length = 0; if (this.ball.holder) return; const p = { ...this.ball.p }, v = { ...this.ball.v }; for (let i = 0; i < 80; i++) { moveBall(p, v, 1 / 40); if (i % 4 === 3) this.path.push({ ...p, t: (i + 1) / 40 }); } }
  // online: a computer driver takes over a car whose person dropped out, and hands it back when they return
  hand(c, toBot) { c.bot = toBot ? {} : null; c.loading = false; c.buf = 0; c.was = !toBot; c.tell = 0; } // a button already held counts from its next press
  carrierOf(team) { const h = this.ball.holder; return h && h.team === team ? h : null; }

  // ── shooting ──
  // The spoon finds the hoop for you, whichever way the car is driving. Your job is when to let go: the cross runs out from the car,
  // meets the hoop SHOT.beat seconds after you press, carries on past and comes back.
  lob(c, t = c.loadT) {
    const h = HOOPS[c.team], D = max(4, flat(c.p, h)), far = SHOT.to - SHOT.from, rate = (1 - SHOT.from) / SHOT.beat, k = (t * rate) % (2 * far), f = SHOT.from + (k < far ? k : 2 * far - k);
    const sec = lerp(...SHOT.good, clamp((D - 12) / 33, 0, 1)) * (this.hot === c.team ? HOT.window : 1), good = max(1.9, sec * rate * D), err = D * f - D;
    const to = atan2(h.z - c.p.z, h.x - c.p.x), off = wrap(to - c.arm), a = abs(off) < 0.3 ? to : c.arm, y = c.p.y + 4.2;
    const grade = abs(off) > 0.3 ? 0 : abs(err) < good * SHOT.perfect ? 2 : abs(err) < good ? 1 : 0;
    const len = grade === 2 ? D : grade === 1 ? D + clamp(err, -1, 1) : D * f; // inside the window it drops; outside it goes exactly where the cross was
    const T = SHOT.time + SHOT.timeFar * D * min(f, 1.2), x = c.p.x + cos(a) * len, z = c.p.z + sin(a) * len;
    return { from: { x: c.p.x, y, z: c.p.z }, v: { x: (x - c.p.x) / T, y: (HOOP.y - y) / T + G * T / 2, z: (z - c.p.z) / T }, T, D, err, good, grade, cross: { x: c.p.x + cos(a) * D * f, z: c.p.z + sin(a) * D * f } };
  }
  drop(t) { const b = this.ball, c = b.holder; b.holder = null; b.shot = b.pass = null; if (c) { c.noCatch = t; c.loading = false; } this.pathT = 0; }
  shoot(c) {
    const b = this.ball, mate = this.cars.find(o => o !== c && o.team === c.team); c.loading = false;
    if (c.loadT < SHOT.tap) { // a tap: pass, or change your mind
      if (!mate) return; c.throwT = 0;
      const T = 0.5 + flat(mate.p, c.p) / 75, y = c.p.y + 4.2, X = clamp(mate.p.x + mate.v.x * T * 0.7, -38, 38), Z = clamp(mate.p.z + mate.v.z * T * 0.7, -22, 22); this.drop(0.6); b.last = b.pass = c; Object.assign(b.p, { x: c.p.x, y, z: c.p.z }); b.v = { x: (X - b.p.x) / T, y: G * T / 2 - (y - 3) / T, z: (Z - b.p.z) / T }; this.emit('pass', { car: c, to: mate }); return;
    }
    let l = this.lob(c); if (c.human && !l.grade) { const was = this.lob(c, c.loadT - SHOT.grace); if (was.grade) l = was; } c.throwT = 0; this.drop(0.5); Object.assign(b.p, l.from); b.v = { ...l.v }; b.last = c; c.stats.shots++;
    b.shot = { by: c, value: l.D > HOOP.three ? 3 : 2, D: l.D, grade: l.grade }; this.emit('shoot', { car: c, grade: l.grade, err: l.err });
  }

  // ── zipping ──
  zipGo(c, aim) {
    let a = aim ? atan2(aim.z, aim.x) : c.a; const h = this.ball.holder, t = h ? (h.team !== c.team ? h.p : null) : this.ball.p;
    if (t && !(c.bot && h) && (h || t.y < ZIP.blockHigh) && !(this.ball.give === 1 - c.team && !h)) { // lean toward what you are obviously after
      const d = flat(t, c.p), v = h ? h.v : this.ball.v, s = d / ZIP.speed * (h ? this.rules.lead : 1), to = atan2(t.z + v.z * s - c.p.z, t.x + v.x * s - c.p.x); if (d < this.rules.near && d > 1 && abs(wrap(to - a)) < (aim ? this.rules.cone : this.rules.cone * 2)) a = to;
    }
    Object.assign(c, { zip: ZIP.time, zipA: a, a, rest: ZIP.rest, buf: 0 }); this.emit('zip', { car: c });
  }
  take(victim, by) { // the zip knocks them over and you drive off with it
    this.drop(0.9); Object.assign(victim, { flop: ZIP.spill, flopSide: this.rand() < 0.5 ? 1 : -1, zip: 0 }); victim.v.x = cos(by.zipA) * 26; victim.v.z = sin(by.zipA) * 26;
    by.zip = 0; by.stats.steals++; this.emit('steal', { car: by, victim }); this.grab(by);
  }
  grab(c) { const b = this.ball, given = b.give === c.team; if (b.shot && this.phase === 'play') this.missed(); Object.assign(b, { holder: c, shot: null, pass: null, last: c, holdT: 0, give: -1, giveT: 0 }); Object.assign(b.from, b.p); c.safe = given ? CAR.freeTime : this.rules.protect; c.free = given; c.buf = 0; c.loading = false; this.emit('grab', { car: c }); } // clearing buf means a zip press can't turn into a shot

  stepCar(c, inp, dt) {
    for (const k of ['noCatch', 'safe', 'rest', 'flop', 'buf', 'zip', 'swing', 'reel']) c[k] = max(0, c[k] - dt);
    if (c.free && (this.ball.holder !== c || c.p.x * sign(HOOPS[c.team].x) > CAR.freeLine)) { c.free = false; c.safe = min(c.safe, 0.25); }
    if (c.hook) this.stepHook(c, dt); if (c.vault && (c.grounded || this.ball.holder === c)) c.vault = false;
    c.throwT += dt; const held = this.ball.holder === c, ok = c.flop <= 0, btn = !!inp.btn;
    if (btn && !c.was) c.buf = BUFFER; c.was = btn;
    if (c.slam) { this.flySlam(c, dt); return; }
    if (c.loading) { if (!held) c.loading = false; else if (btn) c.loadT += dt; else if (this.phase === 'play' || this.phase === 'goal') this.shoot(c); }
    else if (c.buf > 0 && ok) { if (held) { c.buf = 0; c.loading = true; c.loadT = 0; this.tries++; } else if (this.rules.hook && this.threat(c)) { if (c.reel <= 0) this.throwHook(c); } else if (c.vault) { if (!c.swung) this.swipe(c); } else if (c.rest <= 0) this.zipGo(c, inp.aim); }

    // point and it goes: the nose comes round and the car follows it
    const hot = this.hot === c.team ? HOT.speed : 1, sp = hypot(c.v.x, c.v.z), h0 = HOOPS[c.team], was = c.a, hug = c.hug; let straight = false, aim = ok ? inp.aim : null; c.hug = null;
    if (aim && hug && !(c.zip > 0)) { const into = aim.x * hug.x + aim.z * hug.z, l = hypot(aim.x, aim.z), x = aim.x - hug.x * into, z = aim.z - hug.z * into, k = hypot(x, z); if (into < 0 && k > l * 0.25) aim = { x: x / k * l, z: z / k * l }; } // pushing against card: run along it
    if (c.zip > 0) {
      if (aim) c.zipA = wrap(c.zipA + clamp(wrap(atan2(aim.z, aim.x) - c.zipA), -ZIP.steer * dt, ZIP.steer * dt)); c.a = c.zipA; c.v.x = cos(c.a) * ZIP.speed * hot; c.v.z = sin(c.a) * ZIP.speed * hot;
    } else {
      let top = 0, off = 0;
      if (aim) {
        const l = hypot(aim.x, aim.z) || 1, base = (c.loading ? CAR.aimSpeed : held ? CAR.carry : c.vault ? this.rules.vault.speed : CAR.speed) * hot; let face = atan2(aim.z, aim.x); top = min(1, l) * base;
        if (held && c.grounded) { const r = this.lane(c, aim.x, aim.z); if (r) face = r.a - clamp(onRamp(r, c.p.x, c.p.z).w * 0.3, -0.7, 0.7); } // a kicker funnels a carrier up the middle
        off = wrap(face - c.a); straight = l > 0.9 && abs(off) < 0.2 && !c.loading; if (!c.loading) top *= 1 + (CAR.straight - 1) * c.run;
        const m = lerp(CAR.turn, CAR.turnFast, min(1, sp / CAR.speed)) * (c.grounded ? 1 : 0.5) * dt; c.a = wrap(c.a + clamp(off * 18 * dt, -m, m)); top *= clamp(1 - (abs(off) - 0.6) / 1.2 * (1 - CAR.slow), CAR.slow, 1); // ease off for a sharp turn
      }
      if (c.grounded && ok) { // along the nose and across it, measured before the nose moved, so the wheels carry the speed round the bend
        let f = c.v.x * cos(was) + c.v.z * sin(was), s = c.v.z * cos(was) - c.v.x * sin(was); const m = (aim ? (f > top ? CAR.brake : CAR.accel) : CAR.stop) * dt; f += clamp(top - f, -m, m); s *= exp(-CAR.grip * dt); c.v.x = cos(c.a) * f - sin(c.a) * s; c.v.z = sin(c.a) * f + cos(c.a) * s;
      } else { const dx = (aim ? cos(c.a) * top : 0) - c.v.x, dz = (aim ? sin(c.a) * top : 0) - c.v.z, l = hypot(dx, dz), m = (ok ? CAR.accel * CAR.air : 40) * (ok || c.grounded ? 1 : CAR.air) * dt; if (l > 0) { const k = min(1, m / l); c.v.x += dx * k; c.v.z += dz * k; } } // flying or tumbling
    }
    c.run = clamp(c.run + dt * (straight ? 1 / CAR.wind : -4), 0, 1); { const d = wrap((c.loading ? atan2(h0.z - c.p.z, h0.x - c.p.x) : c.a) - c.arm), m = SHOT.swing * dt; if (c.loading || c.throwT > 0.3) c.arm = wrap(c.arm + clamp(d * 26 * dt, -m, m)); }
    c.lean = wrap(c.a - was) / dt;

    // floor, kickers, walls
    const y0 = c.p.y; c.p.x += c.v.x * dt; c.p.z += c.v.z * dt; c.v.y -= G * dt; c.p.y += c.v.y * dt;
    let h = 0, gx = 0, gz = 0;
    for (const r of RAMPS) {
      const { u, w } = onRamp(r, c.p.x, c.p.z), R = 1.2; if (u < 0 || u > RAMP.len + R || abs(w) > HW + R) continue;
      const hh = min(u, RAMP.len) * SLOPE, run = c.v.x * r.dx + c.v.z * r.dz;
      if (held && u > RAMP.len - 1 && hh < y0 + 0.7 && run > SLAM.min && r.s === sign(h0.x) && this.phase === 'play') { this.leap(c); return; }
      if (hh > y0 + 0.7) { const o = [HW + R - abs(w), RAMP.len + R - u], s = o[0] < o[1], k = s ? sign(w) || 1 : 1, nx = s ? -r.dz * k : r.dx, nz = s ? r.dx * k : r.dz, d = s ? o[0] : o[1]; c.p.x += nx * d; c.p.z += nz * d; c.hug = { x: nx, z: nz }; const vn = c.v.x * nx + c.v.z * nz; if (vn < 0) { c.v.x -= nx * vn; c.v.z -= nz * vn; if (vn < -20) this.emit('bounce', { hit: 'card', power: -vn * 0.6 }); } }
      else if (u <= RAMP.len && abs(w) <= HW + 0.6) { h = hh; gx = r.dx * SLOPE; gz = r.dz * SLOPE; }
    }
    if (c.p.y <= h + 1e-4) { if (!c.grounded && c.v.y < -14) this.emit('land', { car: c }); c.p.y = h; c.v.y = max(0, h > 0 ? min(17, c.v.x * gx + c.v.z * gz) : 0); c.grounded = true; }
    else if (c.p.y - h > 0.12) { if (c.grounded && c.v.y > 9) { this.emit('jump', { car: c }); if (this.rules.vault && !held) this.vaultGo(c); } c.grounded = false; }
    if (c.vault) this.offRim(c);
    const want = h > 0 && c.grounded ? Math.atan(gx * cos(c.a) + gz * sin(c.a)) : c.grounded ? 0 : clamp(atan2(c.v.y, sp + 8), -0.5, 0.7); c.pitch += (want - c.pitch) * (1 - exp(-12 * dt));
    for (const [k, H] of [['x', BOX.halfL], ['z', BOX.halfW]]) if (abs(c.p[k]) > H - CAR.radius) { const s = sign(c.p[k]); c.p[k] = s * (H - CAR.radius); c.hug = { x: k === 'x' ? -s : 0, z: k === 'z' ? -s : 0 }; if (c.v[k] * s > 0) { if (abs(c.v[k]) > 38) this.emit('bounce', { hit: 'wall', power: abs(c.v[k]) * 0.5, car: c }); c.v[k] *= -0.15; } }
  }

  // ── slams ──
  lane(c, vx, vz) { const s = hypot(vx, vz) || 1; return RAMPS.find(r => { if (r.s !== sign(HOOPS[c.team].x) || (vx * r.dx + vz * r.dz) / s < 0.6) return false; const { u, w } = onRamp(r, c.p.x, c.p.z); return u > -9 && u < RAMP.len && abs(w) < HW + SLAM.lane * (u < 0 ? 1 : 0); }); }
  leap(c) { this.tries++; const h = HOOPS[c.team]; c.a = atan2(h.z - c.p.z, h.x - c.p.x); Object.assign(c, { loading: false, zip: 0, grounded: false, slam: { t: 0, x: c.p.x, y: c.p.y, z: c.p.z, tx: h.x - cos(c.a) * SLAM.short, tz: h.z - sin(c.a) * SLAM.short } }); this.emit('leap', { car: c }); }
  flySlam(c, dt) {
    const s = c.slam; if (this.ball.holder !== c || this.phase !== 'play') { c.slam = null; return; }
    s.t = min(1, s.t + dt / SLAM.time); const t = s.t, y = c.p.y; c.p.x = lerp(s.x, s.tx, t); c.p.z = lerp(s.z, s.tz, t); c.p.y = lerp(s.y, SLAM.y, t) + SLAM.arc * 4 * t * (1 - t); c.pitch = clamp((c.p.y - y) / dt * 0.028, -0.6, 0.6);
    if (t < 1) return;
    const h = HOOPS[c.team], b = this.ball; c.slam = null; Object.assign(c.v, { x: cos(c.a) * -7, y: 0, z: sin(c.a) * -7 }); this.drop(0.5); Object.assign(b.p, { x: h.x, y: HOOP.y - 0.2, z: h.z }); Object.assign(b.v, { x: 0, y: -26, z: 0 }); b.last = c; this.basket(c.team, c);
  }

  bump() {
    const C = this.cars, R = CAR.radius * 2, H = this.ball.holder;
    for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) {
      const a = C[i], b = C[j]; if (a.slam || b.slam) continue; let nx = b.p.x - a.p.x, nz = b.p.z - a.p.z; const d = hypot(nx, nz), high = abs(a.p.y - b.p.y);
      if (a.team !== b.team && this.phase === 'play' && high < 4) for (const [z, o] of [[a, b], [b, a]]) if (z.zip > 0 && o === H && this.ball.holder === o && o.safe <= 0 && d < (z.bot ? this.rules.reachBot : this.rules.reach)) this.take(o, z); // only a zip takes the ball
      if (d >= R || high > 2.4) continue;
      nx = d ? nx / d : 1; nz = d ? nz / d : 0; const o = (R - d) / 2; a.p.x -= nx * o; a.p.z -= nz * o; b.p.x += nx * o; b.p.z += nz * o;
      const hard = (a.v.x - b.v.x) * nx + (a.v.z - b.v.z) * nz; if (hard <= 0) continue;
      const J = hard * 0.62; a.v.x -= nx * J; a.v.z -= nz * J; b.v.x += nx * J; b.v.z += nz * J; if (a.zip > 0) a.zip = 0; if (b.zip > 0) b.zip = 0;
      if (hard > 14) this.emit('bump', { p: { x: (a.p.x + b.p.x) / 2, y: 1.5, z: (a.p.z + b.p.z) / 2 }, power: hard });
    }
  }

  // ── the ball ──
  toss(team) { // the net hands it straight back to whoever was scored on
    const b = this.ball, c = this.cars.filter(o => o.team === team).sort((p, q) => flat(p.p, b.p) - flat(q.p, b.p))[0] || this.cars[0], T = PACE.toss, X = clamp(c.p.x + c.v.x * T * 0.6, -38, 38), Z = clamp(c.p.z + c.v.z * T * 0.6, -22, 22);
    b.v = { x: (X - b.p.x) / T, y: G * T / 2 - (b.p.y - 3) / T, z: (Z - b.p.z) / T }; Object.assign(b, { give: c.team, giveT: PACE.keep, to: c, shot: null, pass: null, last: null }); this.pathT = 0; this.emit('toss', { car: c });
  }
  swat(c, v = { x: cos(c.zipA) * 24, y: 15, z: sin(c.zipA) * 24 }) {
    const b = this.ball, h = b.holder, block = !!h || !!b.shot && b.shot.by.team !== c.team, victim = h || (b.shot && b.shot.by) || b.pass;
    if (h) { h.slam = null; h.stats.shots++; this.drop(0.9); h.flop = ZIP.spill; h.v = { x: cos(h.a) * -9, y: 0, z: sin(h.a) * -9 }; } else if (victim && this.rules !== RULES.classic) victim.noCatch = max(victim.noCatch, 0.5); // a slam knocked out of their grip
    b.v = v; b.last = c; b.shot = b.pass = null; c.noCatch = 0.2; c.zip = 0; this.pathT = 0; if (block) c.stats.blocks++; this.emit('swat', { car: c, block, victim });
  }

  // ── blocks: what is up there for this car to knock down ──
  threat(c) { const b = this.ball, h = b.holder; return this.phase === 'play' && (h ? h.team !== c.team && !!h.slam : b.shot ? b.shot.by.team !== c.team : !!b.pass && b.pass.team !== c.team); }
  boom(c) { return { x: c.p.x - cos(c.a) * 1.4, y: c.p.y + 3.4, z: c.p.z - sin(c.a) * 1.4 }; } // where the arms stretch from
  // 0 to 1: how much of the reach the ball is using up. Over 1 is too far
  stretch(c, ahead = 0) {
    const b = this.ball, R = this.rules, q = R.hook ? this.boom(c) : { x: c.p.x, y: c.p.y + 1.5, z: c.p.z }, v = b.holder ? { x: 0, y: 0, z: 0 } : b.v; // a slam moves slowly enough
    const x = b.p.x + v.x * ahead, y = b.p.y + v.y * ahead - q.y, z = b.p.z + v.z * ahead; if (R.hook) return max(hypot(x - c.p.x, z - c.p.z) / R.hook.over, abs(y) / R.hook.len);
    return hypot(x - q.x, y, z - q.z) / (R.vault ? R.vault.reach : 1);
  }
  inReach(c) { return this.threat(c) && (this.rules.hook ? c.reel <= 0 : c.vault && !c.swung) && this.stretch(c) < 1; }
  vaultGo(c) { const V = this.rules.vault, s = hypot(c.v.x, c.v.z), k = min(1, V.speed / (s || 1)); c.v.x *= k; c.v.z *= k; c.v.y = V.up; Object.assign(c, { vault: true, swung: false, swing: 0, zip: 0 }); }
  swipe(c) { Object.assign(c, { swung: true, swing: this.rules.vault.time, buf: 0 }); if (this.threat(c)) { const b = this.ball.p, d = flat(b, c.p) || 1, L = min(this.rules.vault.lunge, d * 6); c.v.x = (b.x - c.p.x) / d * L; c.v.z = (b.z - c.p.z) / d * L; } this.emit('swing', { car: c }); }
  offRim(c) { // hang in front of the rim, not inside it
    if (c.p.y < 3) return; const h = HOOPS[c.p.x > 0 ? 0 : 1], dx = c.p.x - h.x, dz = c.p.z - h.z, d = hypot(dx, dz) || 1, R = this.rules.vault.off; if (d >= R) return;
    c.p.x = h.x + dx / d * R; c.p.z = h.z + dz / d * R; const vn = (c.v.x * dx + c.v.z * dz) / d; if (vn < 0) { c.v.x -= dx / d * vn; c.v.z -= dz / d * vn; }
  }
  throwHook(c) { const q = this.boom(c); Object.assign(c, { hook: { t: 0, x: q.x, y: q.y, z: q.z, got: false }, reel: this.rules.hook.rest, buf: 0 }); this.emit('hook', { car: c }); }
  stepHook(c, dt) {
    const H = this.rules.hook, h = c.hook, q = this.boom(c), b = this.ball; h.t += dt;
    if (h.got || h.t > H.time) { // hit or miss, the arms have to fold back
      const k = min(1, dt / max(dt, H.time + H.back - h.t)); h.x += (q.x - h.x) * k; h.y += (q.y - h.y) * k; h.z += (q.z - h.z) * k; if (h.t >= H.time + H.back) c.hook = null; return;
    }
    const live = this.threat(c), near = live && this.stretch(c, 0.05) < 1, to = near ? b.p : { x: q.x, y: q.y + H.len, z: q.z }, m = H.speed * dt; let dx = to.x - h.x, dy = to.y - h.y, dz = to.z - h.z; const d = hypot(dx, dy, dz) || 1, k = min(1, m / d); h.x += dx * k; h.y += dy * k; h.z += dz * k;
    dx = h.x - q.x; dy = h.y - q.y; dz = h.z - q.z; const l = hypot(dx, dy, dz); if (l > H.len) { const s = H.len / l; h.x = q.x + dx * s; h.y = q.y + dy * s; h.z = q.z + dz * s; }
    if (live && hypot(h.x - b.p.x, h.y - b.p.y, h.z - b.p.z) < BALL.radius + H.size) this.hooked(c);
  }
  hooked(c) { // knocked back and down: loose, and anyone's
    const H = this.rules.hook, b = this.ball, h = c.hook, own = HOOPS[1 - c.team], out = -sign(own.x); h.got = true; h.t = H.time;
    this.swat(c, { x: out * 9 - b.v.x * H.drop, y: 5, z: (this.rand() - 0.5) * 16 - b.v.z * H.drop }); if (H.grab) { c.noCatch = 0; this.grab(c); }
  }
  blocksInAir() { // off a ramp: near the ball is enough, a swat reaches further
    const V = this.rules.vault; if (!V) return; for (const c of this.cars) if (c.vault && this.threat(c)) {
      const b = this.ball; if (this.stretch(c) * V.reach > (c.swing > 0 ? V.reach : V.touch)) continue;
      const own = HOOPS[1 - c.team], s = -sign(own.x), z = b.p.z - own.z; this.swat(c, { x: s * 24, y: 9, z: clamp(z * 2, -9, 9) + c.v.z * 0.4 }); return;
    }
  }
  stepBall(dt) {
    const b = this.ball, c = b.holder;
    if (c) {
      b.holdT += dt; const k = min(1, b.holdT / 0.12), pull = c.loading ? min(1, c.loadT / SHOT.beat) : 0, back = -0.2 - pull * 1.1, at = { x: c.p.x + cos(c.arm) * back, y: c.p.y + 3.7 - pull * 0.7 + c.pitch * -0.3, z: c.p.z + sin(c.arm) * back };
      if (c.slam && c.slam.t > 0.72) { const q = (c.slam.t - 0.72) / 0.28, h = HOOPS[c.team]; at.x = lerp(at.x, h.x, q); at.z = lerp(at.z, h.z, q); at.y = lerp(at.y, HOOP.y + 0.6, q * q); }
      for (const q of ['x', 'y', 'z']) b.p[q] = b.from[q] + (at[q] - b.from[q]) * k; Object.assign(b.v, c.v); return;
    }
    if ((b.giveT -= dt) <= 0) b.give = -1;
    const live = this.phase === 'play', low = b.p.y < 6 && !b.shot;
    if (live && low) for (const c of this.cars) { // low loose balls drift toward a nearby car
      if (c.noCatch > 0 || c.flop > 0 || (b.give >= 0 && b.give !== c.team)) continue; const dx = c.p.x - b.p.x, dz = c.p.z - b.p.z, d = hypot(dx, dz), reach = CAR.pull * (b.give === c.team ? 1.6 : 1); if (d > reach || d < 0.5) continue;
      const f = CAR.pullForce * (1 - d / reach * 0.6) * dt; b.v.x += dx / d * f; b.v.z += dz / d * f; const over = exp(-3 * dt); b.v.x = c.v.x + (b.v.x - c.v.x) * over; b.v.z = c.v.z + (b.v.z - c.v.z) * over;
    }
    const y = b.p.y, shot = b.shot, sure = !!shot && shot.grade > 0 && b.p.y > 4, h = moveBall(b.p, b.v, dt, sure);
    if (sure && shot.grade === 1 && !shot.touched && b.v.y < 0 && b.p.y < HOOP.y + 1.5) { shot.touched = true; this.emit('bounce', { hit: 'rim', power: 14 }); } // it rattles on the way in
    if (h && h.hit === 'board' && shot && !sure) { b.v.x = -sign(b.p.x) * 15; b.v.y = max(b.v.y, 4); } // a late one clanks long off the board
    if (h) { if (h.hit === 'floor') b.pass = null; if (h.power > 3) this.emit('bounce', h); if (h.hit === 'floor' && b.shot) { if (live) this.missed(); b.shot = null; } else if (b.shot) b.shot.touched = true; }
    b.stuck = hypot(b.v.x, b.v.y, b.v.z) < 0.7 && b.p.y > 4 ? b.stuck + dt : 0; if (b.stuck > 0.4) { b.v.x = -sign(b.p.x) * 7; b.v.y = 8; b.stuck = 0; }
    if (!live) return;
    if (y >= HOOP.y && b.p.y < HOOP.y && b.v.y < 0) for (const t of [0, 1]) if (flat(b.p, HOOPS[t]) < HOOP.R) { this.basket(t); return; }
    for (const c of this.cars) {
      const d = flat(b.p, c.p), dy = b.p.y - c.p.y; if (c.flop > 0 || c.slam) continue;
      if (c.zip > 0 && b.shot && b.shot.by.team !== c.team && d < this.rules.reach && b.p.y < ZIP.blockHigh) { this.swat(c); return; }
      if (c.noCatch > 0 || (b.shot && (b.v.y > 0 || b.p.y > 6)) || (b.give >= 0 && b.give !== c.team)) continue;
      if (dy < 5.2 && d < CAR.scoop && dy > -1) { this.grab(c); return; }
    }
  }
  missed() { this.emit('miss', { car: this.ball.shot.by }); if (this.practice) this.cool(); }
  cool() { if (this.hot >= 0) this.emit('cool', { team: this.hot }); this.hot = -1; this.streak = 0; }
  basket(team, dunker = null) {
    const b = this.ball, s = b.shot && b.shot.by.team === team ? b.shot : null, two = this.double && !this.overtime, pts = (s ? s.value : 2) * (two ? 2 : 1), by = s ? s.by : b.last && b.last.team === team ? b.last : null;
    this.score[team] += pts; if (by) { by.stats.pts += pts; by.stats.makes++; if (!s) by.stats.shots++; if (dunker) by.stats.dunks++; }
    if (this.lastTeam !== team) { this.streak = 0; if (this.hot >= 0 && this.hot !== team) this.cool(); } this.lastTeam = team; this.streak++; const lit = this.streak >= HOT.need && this.hot !== team; if (lit) this.hot = team;
    b.v.x *= 0.15; b.v.z *= 0.15; b.v.y = min(-10, max(b.v.y, -20)); this.conceded = this.practice ? team : 1 - team; this.phase = 'goal'; this.phaseT = PACE.cheer; b.give = this.conceded; b.giveT = 9;
    this.emit('basket', { team, pts, by, dunk: !!dunker, swish: !!s && s.grade === 2 && !s.touched, three: !!s && s.value === 3, double: two, lit, hot: this.hot === team, hoop: HOOPS[team] }); b.shot = null;
  }
}
