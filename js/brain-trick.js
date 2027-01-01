// Flip Shot: the flip throws the ball dead straight, and your speed sets how far. So the art is to be at the right place at the right speed.
// Pop Shot: tap to pop the ball up, tap again to flip up and hit it. Its height sets how far, so the art is when to pop and when to hit.
import { THROW, FLIPSHOT, POPSHOT, FLIP, CAR, BALL, HOOP } from './config.js';
import { swats } from './dunk.js';
import { PUSH, REACT, HOOPS, flat, clamp, out, due, job, canFlip, drive, weave, danger, strike, team, foes, mates, eta, lands, nearest, flip, from, front, wing, at, inside, high } from './brain.js';
const { abs, hypot, min, max, sqrt, exp, PI } = Math, G = BALL.gravity, REST = 0.6 + BALL.radius; // REST: how high the ball sits on a car

//                   rookie pro  all-star
export const MISS  = [13, 9.5, 6.3];       // how far long or short their shots drift from out by the three-point line...
const NEAR  = [3.6, 1.6, 1.1];   // ...on top of this much from anywhere
export const THUMB = [0.11, 0.06, 0.03]; // Pop Shot: how many seconds off they hit the ball. It matters most while it is still shooting up
export const WIDE  = [4.2, 3.2, 2.4];     // how far to the side of the middle they still think is lined up
const BACK  = [0.3, 0.7, 0.95];    // how often they think of throwing it over their shoulder
const SPOT  = [0.4, 0.7, 0.9];     // how often they see a pass that is on
const HURRY = [0.3, 0.5, 0.6];     // with a rival close, points they think another second with the ball costs them
const LEAP  = [0.2, 0.35, 0.5];    // Pop Shot: how often they jump for a ball in the air that they could get to
const KEEP  = [0, 5.004, 8.004];          // ahead with this many seconds left, they keep the ball instead of shooting

// ── how good is a shot ──
const drift = (S, D) => NEAR[S] + MISS[S] * (D / 36) ** 1.6;
const drops = (sd) => 1 - exp(-1.15 * (5.4 / sd) ** 1.35); // how often one goes in if it strays by about this much. The hoop is wide, and the wall behind it helps
const points = (D) => D > THROW.threeLine + 0.6 ? 3 : 2;
const worth = (S, D) => drops(drift(S, D)) * points(D);
const roll = (m, k) => { k.miss = (m.rand() + m.rand() + m.rand() - 1.5) * 2; }; // -3 to 3, mostly near 0
// A little long is best: the wall behind the hoop is kind, the front of the rim is not
const target = (k, sd) => 2.2 + clamp(k.miss * sd, -11, 11);
const last = (m) => m.clock < 2.604 && !m.overtime && !m.practice;

// The ball in a rival's reach, and a team-mate who gets to a pass first. me: what keeping it is worth. True if it is on its way
function share(m, c, dt, me) {
  const k = c.bot, S = m.skill; if (m.size < 2 || m.practice || !canFlip(c) || m.ball.holdT < 0.304 && m.ball.holder || !due(k, 'pt', dt, [0.5, 0.35, 0.25][S])) return false;
  const o = m.openMate(c), q = o && lands(m, c, o); if (!q?.ok) return false; const D = flat(q, HOOPS[c.team]);
  if (D > 58 || (D < 11 ? 0.6 : max(worth(S, D), 1.2 - max(0, D - 30) * 0.03)) + min(q.room, 1) * 0.25 - q.t * 0.25 + (o.bot ? 0 : 0.15) <= me || m.rand() > SPOT[S]) return false;
  drive(m, c, c.p.x + c.f.x * 20, c.p.z + c.f.z * 20); out.action = out.pass = true; return true;
}
// Ahead with a few seconds left: run away with it
function milk(m, c, dt) {
  const s = m.score, S = m.skill; if (m.practice || m.overtime || m.clock > KEEP[S] || s[c.team] <= s[1 - c.team]) return false;
  const k = c.bot; if (due(k, 'kt', dt, 0.4) || k.kx === undefined) { let best = -1; for (const u of [-0.75, 0, 0.75]) for (const w of [-26, 26]) { const q = at(u, w), { x, z } = inside(q.x, q.z, 10), r = min(...foes(m, c).map((o) => flat(o.p, { x, z }))) - flat(c.p, { x, z }) * 0.4; if (r > best) { best = r; k.kx = x; k.kz = z; } } k.kx ??= 0; k.kz ??= 0; }
  weave(m, c, k.kx, k.kz, dt); return true;
}
// Where the hoop is, for somebody who has the ball
function look(m, c) { const hoop = HOOPS[c.team], a = m.aim(c); return { hoop, D: a.D, ang: a.ang, ahead: front(hoop, c.p) > 10, side: abs(a.ang) * a.D }; }

// Too close to shoot: out into the court, away from the wall
function getOut(m, c, hoop, dt) { const w = wing(hoop, c.p), q = from(hoop, 46, abs(w) > 8 ? w * 0.8 : w > 0 ? 9 : -9); weave(m, c, q.x, q.z, dt); }
// In range: stop dodging, turn in and shoot. There is time for it before anybody gets here, or there never will be
function turnIn(m, c, dt, hoop, ang, soon) {
  const k = c.bot; if (due(k, 'gt', dt, [0.4, 0.25, 0.12][m.skill]) && k.go <= 0 && (abs(ang) / 2.3 < soon + 0.1 || m.time - k.since > 2.204)) k.go = 1.104;
  if (k.go > 0) { k.go -= dt; drive(m, c, hoop.x, hoop.z); }
}

// ── Flip Shot ──
// How far a flip throws the ball at this speed, and the speed for a distance
const lift = (up, y) => (up + sqrt(max(0, up * up - 2 * G * (HOOP.y - y)))) / G;
export const reach = (v, y = CAR.rideHeight) => (FLIPSHOT.out + FLIPSHOT.outSpeed * v) * lift(FLIPSHOT.up + FLIPSHOT.upSpeed * v, y + REST);
export function speedFor(D, y) { let a = 0, b = 40; for (let i = 0; i < 9; i++) { const v = (a + b) / 2; if (reach(v, y) < D) a = v; else b = v; } return a; }

// From how far out? What it is worth against how long it takes to get there
function pick(m, c, D) {
  const k = c.bot, S = m.skill, left = m.practice || m.overtime ? 99 : m.clock, down = m.score[1 - c.team] - m.score[c.team], r = nearest(foes(m, c), c.p)[1], on = r < 24 ? HURRY[S] : 0.22, was = k.sd; let best = -9;
  const T = THROW.threeLine; for (const d of [17, 22, min(27, T - 4), T + 1.5, T + 5, T + 10, T + 14]) { // with somebody on our tail there is no slowing down: then it is a long one at full speed
    const t = max(0, D - d) / 28, v = worth(S, d) - t * on - (d > D + 1 ? 0.6 + (d - D) * 0.05 : 0) + (left < 15.004 && down === 3 && d > T ? 1.2 : 0) - (t > left - 0.8 ? 2 : 0) + (d === was ? 0.2 : 0) - clamp((27 - r) / 16, 0, 1) * (1 - speedFor(d) / 32) * 0.9 + (m.rand() - 0.5) * [0.8, 0.6, 0.45][S];
    if (v > best) { best = v; k.sd = d; }
  }
}
function carryFlip(m, c, dt) {
  const k = c.bot, S = m.skill, b = m.ball, { hoop, D, ang, ahead, side } = look(m, c), v = c.speed;
  if (job(k, 'ball') || k.miss === undefined) { roll(m, k); Object.assign(k, { since: m.time, sd: 0, pl: 0, off: -99, go: 0, gt: 0, trick: m.rand() < BACK[S] }); }
  const soon = danger(m, c), hurry = soon < REACT[S] + 0.15, late = m.time - k.since > 7.004 || last(m), ready = canFlip(c) && b.holdT > FLIPSHOT.wait + 0.0125 && high(c.p) < 3, aim = target(k, drift(S, D)), was = k.off;
  if (milk(m, c, dt)) return;
  if (share(m, c, dt, max(0.25, worth(S, max(17, D)) - (hurry ? 0.7 : k.tight > 1.5 ? 0.35 : 0)))) return;
  // the hoop is behind us, and close: pull back and throw it over the shoulder. Quicker than turning round
  if (k.trick && abs(ang) > PI - 0.75 && D > 12 && D < 31 && ahead) {
    drive(m, c, 2 * c.p.x - hoop.x, 2 * c.p.z - hoop.z); out.throttle = -1; out.drift = false; k.off = -99;
    out.action = ready && v < 1.5 && (PI - abs(ang)) * D < WIDE[S] + 1 && reach(max(0, -v), c.p.y) - D > min(aim, 4); return;
  }
  // under the hoop: get out from under it, whichever way round we already are. Facing it that is backwards, and a flip from standing still is just far enough
  if (D < 15 && v < 12 && abs(ang) < 1.2) {
    drive(m, c, hoop.x, hoop.z); const go = reach(0, c.p.y) - D < clamp(aim, 0.5, 5); out.throttle = go ? 0 : -1; k.off = -99; out.action = go && ready && side < WIDE[S] + 1; if (go && !out.action && D > 14) out.throttle = 0.15; if (ahead || go) return;
  }
  if (D < 14.5 || k.away) { k.away = D < (k.trick && abs(ang) > 2 ? 15 : 27); k.off = -99; getOut(m, c, hoop, dt); return; }

  if (due(k, 'pl', dt, [1, 0.6, 0.35][S]) || !k.sd) pick(m, c, D);
  const past = reach(max(0, v), c.p.y) - D - aim; k.off = past; // how much too far it would go right now
  // in no trouble, they slow down early enough to be at the right speed when they get there. From too close it is the speed for right here
  const near = ahead && D < k.sd + 9, to = near || D > 52 ? hoop : from(hoop, 8); weave(m, c, to.x, to.z, dt);
  if (near) turnIn(m, c, dt, hoop, ang, soon);
  const go = speedFor(max(13.5, min(D, k.sd) + aim), c.p.y), want = D > k.sd ? sqrt(go * go + 24 * (D - k.sd)) : go; // the speed to be at now
  if (ahead && D < 54) { if (v > want + 4 && D < k.sd + 2) out.throttle = -0.7; else out.throttle = min(out.throttle, max(0.12, want / (CAR.maxSpeed * CAR.carrySpeed))); }
  if (!ready || !ahead || D > 55) return;
  const lined = side < WIDE[S], cross = abs(past) < 0.7 || (was > -50 && was * past < 0) || (past > 0 && past < 4 && (soon < 0.7 || v < want + 2));
  if (lined && cross && (D < k.sd + 3 || (hurry && worth(S, D) > 0.8) || late || worth(S, D) > worth(S, k.sd) - 0.05)) out.action = true;
  // somebody is about to take it: a hurried shot is better than none
  else if (hurry && side < 6 && past > -5 && past < 6 && m.rand() < dt * [2, 6, 11][S]) out.action = true;
  else if (last(m) && m.clock < 0.904 && side < 14 && past > -14) out.action = true;
}

// ── Pop Shot ──
// How far the ball goes if it is hit this high above the car, at this speed
export const reachPop = (h, v, y = CAR.rideHeight) => (POPSHOT.out + POPSHOT.carry * v) * lift(POPSHOT.low + (POPSHOT.high - POPSHOT.low) * clamp((h - REST) / (POPSHOT.top - REST), 0, 1), y + h);
// The ball is up (or would be, if we popped it now). When does the distance fit? The best moment to hit it, with this much throttle: { v: what it is worth, t, sd }
export function moment(m, c, D, thr, soon, best) {
  const S = m.skill, up = m.ball.pop === c, y = c.p.y, top = CAR.maxSpeed * CAR.carrySpeed * CAR.aimSpeed * thr; let h = up ? m.ball.p.y - y : REST, vy = up ? m.ball.v.y : POPSHOT.up, v = c.speed, was = reachPop(h, v) - D - 2.2;
  for (let t = 0.05; t < 1.9; t += 0.05) {
    vy -= POPSHOT.gravity * 0.05; h += vy * 0.05; if (h < REST) break;
    if (thr < 0) v = max(-CAR.reverseSpeed, v - (v > 0 ? CAR.brake : CAR.accel * 0.8) * 0.05); else if (v > top) v = max(top, v - (thr ? FLIP.fade : CAR.coast) * 0.05); else v = min(top, v + CAR.accel * 0.6 * 0.05);
    D -= v * 0.05; const gap = reachPop(h, v) - D - 2.2;
    if (was * gap <= 0 && t > 0.06 && D > 5) {
      const sd = hypot(drift(S, D), (gap - was) * 20 * THUMB[S]), w = drops(sd) * points(D) * (1 - 0.5 * clamp((t + 0.12 - soon) * 2.2, 0, 1)) - t * 0.12;
      if (w > best.v) Object.assign(best, { v: w, t, sd, thr });
    }
    was = gap;
  }
  return best;
}
const look2 = (m, c, D, soon) => { const best = { v: -1, t: 0, sd: 5, thr: 0.9 }; for (const thr of D < 22 ? [1, 0.3, -1] : [1, 0.55, 0.1]) moment(m, c, D, thr, soon, best); return best; };

function carryPop(m, c, dt) {
  const k = c.bot, S = m.skill, b = m.ball, { hoop, D, ang, ahead } = look(m, c), up = b.pop === c;
  if (job(k, 'ball') || k.miss === undefined) { roll(m, k); Object.assign(k, { since: m.time, pl: 0, go: 0, gt: 0, want: [0.8, 1.2, 1.45][S] + m.rand() * 0.35, thr: 0.9, sd: 5, off: -99 }); }
  const soon = danger(m, c), hurry = soon < REACT[S] + 0.1, held = m.time - k.since, ready = canFlip(c);
  if (up) {
    const wide = abs(ang) * D; // how far to the side of the hoop it would come down
    // it is up: point at the hoop, and hit it when the distance is right. If it isn't, it drops back onto the car
    drive(m, c, hoop.x, hoop.z); out.drift = false;
    if (due(k, 'pl', dt, [0.2, 0.12, 0.07][S])) { const q = look2(m, c, D, soon), now = moment(m, c, D, k.thr, soon, { v: -1 }); if (q.v > now.v + 0.2) k.thr = q.thr; } // no changing their mind for nothing
    out.throttle = k.thr; const h = b.p.y - c.p.y, gap = reachPop(h, c.speed, c.p.y) - D, past = gap - target(k, k.sd), was = k.off; k.off = past;
    if (share(m, c, dt, hurry ? 0.5 : wide > 12 ? 0.9 : 1.6)) return;
    if (!ready || !ahead) return;
    const fits = abs(past) < 0.7 || (was > -50 && was * past < 0) || (b.v.y < 0 && h < 4 && past > 0 && gap < 7);
    out.action = (wide < WIDE[S] && fits) || (hurry && wide < 6 && past > -5 && past < 6 && m.rand() < dt * [2, 6, 11][S]) || (last(m) && m.clock < 0.254 && wide < 14);
    return;
  }
  k.off = -99; if (milk(m, c, dt)) return;
  if (share(m, c, dt, max(0.25, worth(S, max(18, D)) - (hurry ? 0.7 : k.tight > 1.5 ? 0.35 : 0)))) return;
  if (abs(ang) > 1.3 && (D < 15 || k.away)) { k.away = D < 23; getOut(m, c, hoop, dt); return; } // under the hoop facing out: get some room first
  k.away = false;
  if (D < 17 && abs(ang) < 1.3 && ahead) { drive(m, c, hoop.x, hoop.z); out.throttle = -1; } else { const to = ahead ? hoop : from(hoop, 20, wing(hoop, c.p) * 0.6); weave(m, c, to.x, to.z, dt); if (ahead && D < 44) turnIn(m, c, dt, hoop, ang, soon); }
  // pop it early, while driving, if it can come down where it should before anybody is here
  if (ahead && high(c.p) < 2.5 && D < 62 && ready && b.holdT > POPSHOT.wait + 0.0125 && due(k, 'pl', dt, [0.24, 0.14, 0.08][S])) {
    const near = nearest(foes(m, c), c.p)[1] < 22, q = look2(m, c, D, soon), three = m.score[1 - c.team] - m.score[c.team] === 3 && m.clock < 15.004 && !m.overtime && D < THROW.threeLine + 1 ? 9 : 0, need = last(m) ? -1 : (k.want + three - held * 0.08) * (D > 38 ? soon < 0.6 ? 0.8 : 1 : soon < 0.6 ? 0.5 : near ? 0.8 : 1) * (near ? clamp((D - 16) / 22, 0.15, 1) : 1); // with a rival on our tail, keeping it is no safer, and closer in it only gets harder
    if (q.v > need && abs(ang) < q.t * 1.4 + WIDE[S] / D) { out.action = true; out.throttle = k.thr = q.thr; k.sd = q.sd; }
  }
}

// ── without the ball ──
// They are about to shoot: with the hoop lined up and the distance nearly right, waiting any longer is too late
const loading = (m, h) => { const a = m.aim(h); return abs(a.ang) * a.D < 7 && a.D < 52 && abs(reach(max(0, h.speed), h.p.y) - a.D) < max(3, h.speed * 0.25); };
function guard(m, c, dt) {
  const k = c.bot, S = m.skill, h = m.owner;
  if (m.shot === 'pop') { // their ball is up in the air, popped or shot: one jump for it, if it gets there
    const by = m.ball.pop || m.ball.shot?.by; if (!by || by.team === c.team) k.js = 0; else if (!k.js) { k.js = m.time + 0.1 + REACT[S] * (0.8 + m.rand() * 0.6); k.jg = m.rand() < LEAP[S]; }
    else if (k.jg && m.time > k.js && c.grounded && high(c.p) < 3 && canFlip(c) && swats(m, c) >= 0) { team(m, c, dt, { want: 26 }); k.jg = false; out.action = true; out.throttle = out.steer = out.side = 0; return; } // the stick at rest, or it is a flip
  }
  if (h && h.team !== c.team) {
    if (m.shot === 'flip' && k.mode === 'def' && flat(c.p, h.p) < 18 && loading(m, h)) k.near = (k.near || 0) + dt * [0.3, 1, 1.6][S];
    // popped up: high in the air nobody reaches the ball, but the car under it can be knocked over, and a low ball can be swatted
    if (m.ball.pop === h) {
      if (!k.up) { k.up = m.time + 0.12 + REACT[S] * (0.8 + m.rand() * 0.6); k.go = m.rand() < [0.25, 0.45, 0.65][S]; }
      if (k.mode === 'def' && m.time > k.up && k.go && canFlip(c) && c.grounded && strike(c, h, 3.4) >= 0) { team(m, c, dt, { want: 26 }); flip(m, c); k.go = false; return; }
    } else k.up = 0;
  } else k.up = 0;
  team(m, c, dt, { want: 26, nerve: [1.5, 1.25, 0.75][S], near: 22, far: 39 });
}
export function trick(m, c, dt) { if (m.owner !== c) guard(m, c, dt); else if (m.shot === 'flip') carryFlip(m, c, dt); else carryPop(m, c, dt); }
