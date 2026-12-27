// A pretend person for play testing: sees late, thumbs move at thumb speed, never let go at quite the same time, and
// take a moment to come back down. Plays Twin Stick with two thumbs, or the one-stick games for comparison.
//   node tools/person.mjs            free shoot and matches for every version
import { Match, STEP, HOOPS, steerToward, inHoop, flat } from '../js/sim.js';
import { COURT, HOOP, TWIN, CAR } from '../js/config.js';
const { abs, max, min, sign, hypot, PI } = Math, clamp = (v, a, b) => max(a, min(b, v));

export function person(m, me, { late = 0.18, slew = 14, uneven = 0.022, regrip = 0.17, timing = 0.03, wobble = 0.05, seed = 1 } = {}) {
  let r = seed * 7919 + 1; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, norm = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.73; for (let i = 0; i < 5; i++) rnd();
  const c = m.cars[me], twin = m.twin, seen = [], th = [0, 1].map(() => ({ v: 0, n: 0, f: 0, up: 0 })), log = { flicks: 0, single: 0 };
  let lift = null, wait = 0, held = 0, pull = 0.5, tap = 0, drift = [0, 0], dt = [0, 0], cls = { steer: 0, thr: 0 }, aim = 0.5, sling = 0, plan = 0, last = -9, uturn = 0;
  const look = () => { // what they see, a moment ago
    const b = m.ball, own = m.owner === c, foe = m.owner && m.owner.team !== c.team ? m.owner : null, h = HOOPS[c.team], fly = own && m.phase === 'play' ? m.preview(c) : null, l = fly && m.landing(b.p, fly);
    const D = flat(b.p, h), past = l ? ((l.x - h.x) * (h.x - b.p.x) + (l.z - h.z) * (h.z - b.p.z)) / (D || 1) : null, wide = l ? abs((l.x - h.x) * (h.z - b.p.z) - (l.z - h.z) * (h.x - b.p.x)) / (D || 1) : null;
    let t = own ? { x: h.x, z: h.z } : foe ? { x: foe.p.x + foe.v.x * 0.25, z: foe.p.z + foe.v.z * 0.25 } : { x: b.p.x + b.v.x * 0.35, z: b.p.z + b.v.z * 0.35 };
    if (own && plan) { t = { x: h.x - sign(h.x) * 44, z: c.p.z > 0 ? 13 : -13 }; }
    return { t: m.time, own, foe: !!foe, safe: foe?.safe > 0, D: flat(c.p, h), gap: flat(c.p, t), ang: steerToward(c, t.x - c.p.x, t.z - c.p.z), w: c.w, sp: c.speed, past, wide, pop: b.pop === c, vy: b.v.y, wall: c.p.y > 3 };
  };
  const both = () => { if (!lift) lift = [m.time + max(0, norm() * timing), 0].map((t, i, a) => a[0] + (i ? abs(norm()) * uneven * 1.6 : 0)); if (rnd() < 0.5) lift.reverse(); log.flicks++; last = m.time; };
  const one = (i) => { lift = [99, 99]; lift[i] = m.time; log.single++; last = m.time; };
  return { log, step() {
    seen.push(look()); let s = seen[0]; while (seen.length > 1 && seen[1].t <= m.time - late) { seen.shift(); s = seen[0]; }
    for (const i of [0, 1]) if (rnd() < STEP * 5) drift[i] = norm() * wobble;
    if (s.own && !c.wasOwn) plan = 0; c.wasOwn = s.own; const own = s.own;
    if (own && s.D < 15 && !s.pop) plan = 1; if (plan && s.D > 32) plan = 0;
    // expected angle now: they know how fast they are turning
    const ang = s.ang - s.w * late * 0.8, fast = twin ? 1 : 1; let turn = clamp(ang * (own ? 2.2 : 1.6), -1, 1), go = abs(ang) > 1.9 ? 0.25 : 1; const about = abs(ang) > 2.5 && s.sp > 12 && !s.pop && !s.wall && (m.shot === 'aim' ? twin && !own : !own);
    let fire = false, wantPull = null; const prev = seen[Math.min(seen.length - 1, 6)], rate = prev && prev.past != null && s.past != null && prev.t > s.t ? (prev.past - s.past) / (prev.t - s.t) : 0;
    const now = s.past == null ? null : s.past + rate * late, lined = s.wide != null && s.wide < 2.6 && abs(ang) < 0.5 && !plan && !s.wall;
    if (own && !plan && m.phase === 'play') {
      if (m.shot === 'flip') { if (lined && abs(now) < 2.4) fire = true; else if (abs(ang) < 0.7 && !s.wall && now > 3) go = s.sp > 5 ? 0.35 : 0.05; }
      else if (m.shot === 'pop') { if (!s.pop) { fire = abs(ang) * s.D < 5 && s.D < 32 + s.sp * 0.7 && s.D > 22; if (s.D < 62) go = 0.6; } else { go = s.D < 24 ? 0.05 : 0.5; fire = lined && now != null && abs(now) < 2.6 && s.wide < 4; } }
      else if ((sling || (abs(ang) * s.D < 7 && s.D < 46 && !s.wall)) && s.D > 13) { sling += STEP; if (now != null) { aim = clamp(aim - (now - 0.3) * STEP * 0.05 * 60 / 60 * 1.1, 0, 1); } wantPull = aim; if (now != null && abs(now) < 2 && s.wide < 3 && abs(rate) < 20 && sling > 0.45) fire = true; if (sling > 4) { sling = 0; } }
    } else sling = 0;
    if (!own) sling = 0;
    const strike = m.phase === 'play' && !own && s.foe && !s.safe && s.gap < 8 && abs(ang) < 0.5, dash = !own && !strike && s.gap > 24 && abs(ang) < 0.2 && s.sp > 24;
    if (m.time - last > (s.pop ? 0.38 : 0.55) && !lift && m.phase === 'play' && (fire || strike || dash)) { if (twin) both(); else { tap = 0.08; last = m.time; } }
    if (!twin) { // one stick and a button
      cls.steer += clamp(turn + drift[0] - cls.steer, -slew * STEP, slew * STEP); cls.thr += clamp(go - cls.thr, -slew * STEP, slew * STEP); tap -= STEP;
      if (m.shot === 'aim' && own && wantPull != null) { const rel = tap > 0; return { steer: cls.steer, throttle: s.sp > 8 ? -0.6 : 0, left: !rel, right: !rel, aim, bend: 0 }; }
      return { steer: cls.steer, throttle: cls.thr, left: tap > 0, right: tap > 0 };
    }
    if (about && !lift && m.time - last > 0.8 && m.phase === 'play') uturn = 0.16; uturn -= STEP;
    let L, R; // two thumbs. Turning is easing one side off, further for a sharp turn
    const e = abs(turn), ease = e < 0.62 ? 1 - e / 0.62 : -(e - 0.62) / 0.38; if (go < 0.3 && e < 0.4) { L = R = go; const d = turn * 0.8; L += d; R -= d; } else { L = turn < 0 ? ease : 1; R = turn > 0 ? ease : 1; L *= max(go, 0.3); R *= max(go, 0.3); if (go >= 1) { L = clamp(L, -1, 1); } }
    if (wantPull != null) { const p = TWIN.pullFrom + 0.03 + wantPull * (0.97 - TWIN.pullFrom), d = clamp(ang * 1.1, -0.35, 0.35); L = -clamp(p - d, 0.2, 1); R = -clamp(p + d, 0.2, 1); }
    if (uturn > 0) { L = R = -1; if (th[0].v < -0.7 && th[1].v < -0.7 && !lift) { both(); uturn = 0; } } else if (abs(ang) > 1.7 && wantPull == null) { L = sign(ang); R = -L; }
    const want = [L, R];
    th.forEach((q, i) => {
      if (lift && m.time >= lift[i] && q.up <= 0) { if (abs(q.v) >= (c.arms[0].state === 'up' ? TWIN.pullFrom : TWIN.flick)) { q.f = q.v; q.n = (q.n + 1) % 4; } q.v = 0; q.up = regrip * (0.8 + rnd() * 0.5); lift[i] = 99; if (lift.every(t => t >= 99)) lift = null; }
      if (q.up > 0) { q.up -= STEP; return; }
      const w = want[i] >= 0.97 ? 1 : clamp(want[i] + drift[i] * (wantPull != null ? 0.57 : 1), -1, 1); q.v += clamp(w - q.v, -slew * STEP, slew * STEP); if (abs(q.v) < 0.03) q.v = 0;
    });
    return { steer: 0, throttle: 0, twin: [th[0].v, th[1].v, th[0].f, th[1].f, th[0].n, th[1].n] };
  } };
}
export function free(shot, twin, seed, secs = 90, o = {}) {
  const m = new Match({ practice: true, shot, twin, seed }), p = person(m, 0, { seed, ...o }), n = { shoot: 0, basket: 0, throw: 0, grab: 0 }; let first = 0, t0 = 0, wall = 0; const ages = [];
  for (let i = 0; i < secs / STEP; i++) { m.step(p.step()); if (m.cars[0].p.y > 3) wall += STEP; for (const e of m.events.splice(0)) { if (e.type in n) n[e.type]++; if (e.type === 'grab') t0 = m.time; if (e.type === 'shoot') ages.push(m.time - t0); } }
  return { ...n, wall, hold: ages.reduce((a, b) => a + b, 0) / (ages.length || 1) };
}
export function game(shot, twin, seed, skill, o = {}) { const m = new Match({ size: 1, shot, twin, seed, skill, minutes: 2 }), p = person(m, 0, { seed, ...o }); let st = 0, lost = 0; for (let i = 0; i < 400 / STEP && m.phase !== 'over'; i++) { m.step(p.step()); for (const e of m.events.splice(0)) if (e.type === 'steal') e.car.id ? lost++ : st++; } return { a: m.score[0], b: m.score[1], st, lost, win: +(m.winner === 0) }; }
if (process.argv[1]?.endsWith('person.mjs')) {
  Object.assign(TWIN, JSON.parse(process.env.TWIN || '{}')); // try other numbers: TWIN='{"pullBrake":20}'
  const only = process.argv[2], kinds = process.argv[3] ? [process.argv[3] === 'twin'] : [false, true], N = +(process.argv[4] || 8), seeds = Array.from({ length: N }, (_, i) => i + 1), avg = (l) => Object.fromEntries(Object.keys(l[0]).map((k) => [k, +(l.reduce((s, x) => s + x[k], 0) / l.length).toFixed(1)]));
  for (const shot of ['flip', 'aim', 'pop']) for (const twin of kinds) { if (only && only !== shot) continue;
    const f = avg(seeds.map((s) => free(shot, twin, s))); console.log(`${shot} ${twin ? 'TWIN' : 'one '} free 90s:`, `made ${f.basket}/${f.shoot} (${(100 * f.basket / (f.shoot || 1)).toFixed(0)}%) thrown away ${f.throw}, held ${f.hold}s, on the wall ${f.wall}s`);
    for (const skill of [0, 1, 2]) { const g = avg(seeds.map((s) => game(shot, twin, s, skill))); console.log(`   v ${['rookie', 'pro', 'all-star'][skill]}: ${g.a}-${g.b} wins ${(g.win * 100).toFixed(0)}%, steals ${g.st}/${g.lost}`); } }
}
