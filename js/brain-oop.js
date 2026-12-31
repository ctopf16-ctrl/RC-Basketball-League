// Alley-Oop: Jump Slam with a team-mate, so a two-man game. The one without the ball runs at the hoop, the one with it draws the rivals and lobs it up,
// passes, or goes and slams it alone, whichever is worth most right now. Everything here is worked out from what a player sees too.
import { CAR, DUNK, FLIP, OOP, THROW, WORLD } from './config.js';
import { HOOPS, REACT, AHEAD, flat, clamp, out, due, job, drive, weave, danger, open as room, foes, mates, eta, lands, cutoff, steal, loose, person, from, wing, inside, high } from './brain.js';
import { inReach, canBlock, meets, toward, cutter } from './dunk.js';
const { abs, hypot, max, min, sin, cos } = Math, G = WORLD.gravity, lerp = (a, b, t) => a + (b - a) * t;

//                    rookie pro  all-star
export const LOOK   = [0.4, 0.26, 0.16];   // seconds between two looks at what to do with the ball
export const SPOT   = [0.12, 0.25, 0.5];   // how often a look finds the lob or the pass that is there
export const FUSSY  = [1.5, 1.7, 1.8];     // points a chance has to be worth at first. It drops the longer they have the ball
export const LATE   = [0.48, 0.4, 0.18];   // seconds to see the rim, a lob or a rival in the air
export const SLOPPY = [0.35, 0.24, 0.08];  // how often they jump for a lob a good deal too late
export const LEAP   = [0.42, 0.6, 0.66];  // how often they go up for a block when they could
export const SURE   = [0.7, 0.85, 1];      // how often they wait until the jump really gets to the rim. Otherwise they just go, and may come up short
export const DISH   = [0.2, 0.35, 0.75];   // how often they see a rival coming in mid-air and give the ball away in time
export const SHOW   = [0.12, 0.3, 0.5];    // how often they add a flip for a point when there is time for one
export const NERVE  = [0.55, 1.05, 0.95];      // patience before they flip for the ball, next to the other games

const late = (m) => m.overtime || m.practice ? 99 : m.clock; // seconds left

// ── sums ──
// Jumping now with this much squat (or already up there): seconds until the rim is in reach, or -1. cost: lift lost to a flip. stay: it has to stay in reach this long
export function flight(c, q = 1, cost = 0, stay = 0) {
  const h = HOOPS[c.team], up = c.grounded, k = up ? OOP.hop.carry : 1, vy = (up ? lerp(OOP.hop.low, OOP.hop.high, q) : c.v.y) - cost, push = CAR.airPush * DUNK.push / 2;
  for (let t = 0; t < 1.7; t += 0.08) { const y = c.p.y + vy * t - G * t * t / 2; if (t > 0.3 && y < 3) return -1; if (y > DUNK.low && hypot(c.p.x + c.v.x * k * t + c.f.x * push * t * t - h.x, c.p.z + c.v.z * k * t + c.f.z * push * t * t - h.z) < DUNK.reach - 0.3) return stay && c.p.y + vy * (t + stay) - G * (t + stay) ** 2 / 2 < DUNK.low ? -1 : t; }
  return -1;
}
// How likely is it that somebody goes up and knocks it away, if the ball is at these places at these times? spots: x, z, t, x, z, t...
function risk(m, c, spots) {
  let ok = 1; for (const e of foes(m, c)) { let w = 0; for (let i = 0; i < spots.length; i += 3) { const t = spots[i + 2]; w = max(w, clamp((14 + 30 * clamp(t - 0.55 - e.stun, 0, 0.6) - hypot(e.p.x + e.v.x * 0.2 - spots[i], e.p.z + e.v.z * 0.2 - spots[i + 1])) / 8, 0, 1)); } ok *= 1 - w * (e.grounded ? 0.5 : 0.25); }
  return 1 - ok;
}
// Where a lob to this one goes and when it is there: the same sum as in dunk.js
function lobTo(c, o) {
  const h = HOOPS[c.team], D = flat(o.p, h) || 1, far = min(OOP.front, D), run = clamp((o.v.x * (h.x - o.p.x) + o.v.z * (h.z - o.p.z)) / D / CAR.maxSpeed, 0, 1);
  return { x: h.x + (o.p.x - h.x) / D * far, z: h.z + (o.p.z - h.z) / D * far, D, run, T: clamp(OOP.ready * (1 - run) + (D - OOP.front) / OOP.pace, lerp(OOP.quick, OOP.least, run), OOP.slow) };
}
// ...and the points it is worth on average. A person has to be on the way already: a lob they can't get to is worse than none
export function lobWorth(m, c, o) {
  if (!o || o.stun > 0.1 || high(o.p) > 3) return 0; const q = lobTo(c, o); if (q.D < (o.bot ? 12 : 16) || q.D > (o.bot ? 50 : 56)) return 0; if (!o.bot && q.run < 0.25) return 0;
  const sure = clamp(1 + (q.T + 0.1 - eta(o, q.x, q.z, 6)) * 1.6, 0, 1) * (o.bot ? 0.9 : 0.95), t = 0.42 / q.T, b = m.ball.p; if (q.D > 40 && q.run < 0.3) return 0;
  return 3 * sure * (1 - risk(m, c, [lerp(b.x, q.x, t), lerp(b.z, q.z, t), 0.42, q.x, q.z, q.T + 0.1]));
}
// What is it worth when this one goes up alone from here, or from `go` away?
function soloWorth(m, c, go) {
  const h = HOOPS[c.team], D = flat(c.p, h), run = max(0, D - go) / 30, near = min(D, go), fly = max(0.4, (near - DUNK.reach) / 17 + 0.1), k = near / (D || 1), x = h.x + (c.p.x - h.x) * k, z = h.z + (c.p.z - h.z) * k;
  return (go > THROW.threeLine ? 3 : 2) * (1 - risk(m, c, [lerp(x, h.x, 0.3), lerp(z, h.z, 0.3), run + 0.35, h.x, h.z, run + fly + 0.3]));
}

// ── with the ball ──
function plan(m, c) { // a new way to the hoop: how far out to take off
  const k = c.bot, S = m.skill, near = 15 + 7 * m.rand(), far = THROW.threeLine + 0.8 + 2 * m.rand(), more = late(m) < 12 && m.score[1 - c.team] - m.score[c.team] > 2 ? 1 : 0;
  Object.assign(k, { seen: 0, sure: m.rand() < SURE[S] ? 1 : 0, eye: m.rand() < DISH[S] ? 1 : 0, show: m.rand() < SHOW[S] ? 1 + (m.rand() < 0.3 ? 1 : 0) : 0, leave: false, go: soloWorth(m, c, far) + more > soloWorth(m, c, near) + 0.25 ? far : near, slip: LATE[S] * (0.6 + m.rand() * 0.7) });
}
function give(m, c, side) { const h = HOOPS[c.team]; drive(m, c, h.x, h.z); out.action = false; out.side = side; c.bot.wait = 0.3; }
// Lob it, pass it or keep it? True when it is gone. need: points it has to be worth
function share(m, c, need, mine) {
  const S = m.skill, k = c.bot; if (m.size < 2 || c.was || k.wait > 0) return false;
  const o = cutter(m, c), L = lobWorth(m, c, o), kind = o && !o.bot ? 0.5 : 0; // generous to a person
  if (L > 0.35 && L + kind > need && L + kind > mine && m.rand() < (kind ? 0.9 : SPOT[S])) { give(m, c, 1); return true; }
  const p = m.openMate(c), q = p && lands(m, c, p); if (!q?.ok || q.room < (k.hot ? 0.2 : 0.4)) return false;
  const h = HOOPS[c.team], ahead = flat(c.p, h) - flat(q, h), free = min(20, room(m, p)); if (flat(q, h) > 85 || ahead < -30) return false;
  const P = 0.7 + free * 0.03 + clamp(ahead, -20, 30) * 0.015 + (p.bot ? 0 : 0.3); if (P > max(mine, k.hot ? 0 : need * 0.75) + 0.15 && m.rand() < SPOT[S]) { give(m, c, -1); return true; }
  return false;
}
function carry(m, c, dt) {
  const k = c.bot, S = m.skill, h = HOOPS[c.team], D = flat(c.p, h), left = late(m); if (job(k, 'ball')) { k.since = m.time; k.up = false; plan(m, c); }
  if (!c.grounded) { air(m, c, dt); return; }
  if (k.up) { k.up = false; plan(m, c); } // that didn't work: again
  const held = m.time - k.since, soon = danger(m, c), keep = left < 7 && m.score[c.team] > m.score[1 - c.team] && S > 0 && D > 24; k.hot = soon < REACT[S] + 0.1; // keep: ahead with seconds to go
  if (c.dunk.squat) { // all the way down, and let go where the jump gets there
    drive(m, c, h.x, h.z); const at = flight(c, c.dunk.squat, 0, S ? max(0.15, k.slip - 0.1) : k.slip); out.throttle = 1; k.sq = (k.sq || 0) + dt; out.action = !((c.dunk.squat > 0.97 && (at >= 0 ? D < k.go + 0.5 : !k.sure && D < k.go + 6)) || D < 12.5 || D > 62 || k.sq > 1.7 || (k.hot && at >= 0 && D < THROW.threeLine) || (left < 0.35 && c.dunk.squat > 0.4)); return;
  }
  if (m.ball.holdT > 0.27 && due(k, 'look', dt, mates(m, c).some((o) => !o.bot) ? min(LOOK[S], 0.2) : LOOK[S])) { // a press sooner than that does nothing. With a person along they look up more often
    if (!k.leave && D > 40) plan(m, c); const mine = soloWorth(m, c, k.go), need = left < 3 ? 0.4 : max(0.7, FUSSY[S] - max(0, held - 1) * 0.25 - (k.hot ? 0.5 : 0)); k.mine = mine;
    if ((!keep || k.hot) && share(m, c, need, mine * (D < 45 ? 1 : 0.8))) return;
  }
  if (keep) { const q = from(h, D + 8, wing(h, c.p) > 0 ? 30 : -30); weave(m, c, q.x, q.z, dt); if (soon > 0.6) out.throttle *= 0.5; return; }
  if (D < 13 && !k.leave) k.leave = true; if (k.leave) { if (D > THROW.threeLine) k.leave = false; const q = from(h, THROW.threeLine + 11, wing(h, c.p) > 0 ? 17 : -17); weave(m, c, q.x, q.z, dt); return; } // under the rim: swing out and come again
  const ang = abs(toward(c, h)), run = c.speed * 0.5 + 2, rim = from(h, 3); weave(m, c, rim.x, rim.z, dt);
  if (!c.was && m.ball.holdT > 0.15 && D > 14 && high(c.p) < 2 && ((ang < 0.7 && D < k.go + run && c.speed > 15) || (left < 1.1 && D < 50))) { out.action = true; k.sq = 0; } // at the buzzer: just get up there
}
// Up in the air with it: slam, a flip first if there is time, or give it away when somebody comes to knock it loose
function air(m, c, dt) {
  const k = c.bot, S = m.skill, h = HOOPS[c.team], calm = !c.was && c.flip.t > FLIP.time + 0.06; if (!k.up) Object.assign(k, { up: true, seen: 0, by: 0, ak: 0, rim: 0 });
  drive(m, c, h.x, h.z); out.throttle = 1; if (c.dunk.slam >= 0 || c.dunk.oop || high(c.p) < 2.5) return; // a lob that is caught goes in by itself
  if (inReach(m, c) || k.rim) { k.seen += dt; const q = flight(c); if (k.seen > k.slip && calm && q >= 0 && q < 0.3) out.action = true; if (!k.rim || k.seen > 0.3) return; } // a press a little too soon counts, so good drivers go by where they will be
  const come = foes(m, c).some((e) => e.stun <= 0 && ((e.dunk.leap < 0.36 && !e.grounded && flat(e.p, c.p) < 15) || (e.grounded && flat({ x: e.p.x + e.v.x * 0.2, z: e.p.z + e.v.z * 0.2 }, c.p) < 13))); k.by = come ? k.by + dt : 0;
  if (!due(k, 'ak', dt, 0.06)) return; const t = flight(c); k.rim = S > 0 && t >= 0 && t < 0.24 ? 1 : 0; if (t < 0 && !come && c.dunk.from > THROW.threeLine + 11) return; // only a hop over a hill or a ramp: hold on to it
  const dish = m.size > 1 && calm && !(k.wait > 0);
  if (dish && ((come && k.eye && k.by > REACT[S] * 0.6 && (t < 0 || t > 0.12)) || (t < 0 && c.v.y < 8))) {
    const o = cutter(m, c), p = m.openMate(c); if (lobWorth(m, c, o) > 0.8) { give(m, c, 1); return; } if (p && room(m, p) > 9 && high(p.p) < 4 && p.stun <= 0 && lands(m, c, p).room > -0.3) { give(m, c, -1); return; }
  }
  if (dish && !come && (c.dunk.from < THROW.threeLine || !cutter(m, c)?.bot) && c.p.y > 3.5) { const o = cutter(m, c); if (o && lobWorth(m, c, o) + (o.bot ? 0 : 0.6) > 2.4 && (k.eye || !o.bot)) { give(m, c, 1); return; } } // all alone up there, and so is a team-mate: three beats two
  if (k.show > 0 && calm && !come && c.p.y > 3.5 && c.v.y > 4) { const q = flight(c, 1, DUNK.cost, k.slip); if (q > 0.1) { k.show--; out.action = true; } else k.show = 0; }
}

// ── our lob is up ──
function fetch(m, c, dt) { // go and get it. False: that is somebody else's job
  const k = c.bot, o = m.ball.oop, S = m.skill, whose = o.to || o.by; if (whose !== c && !(whose.bot && o.t > o.T + 0.3 && whose.grounded && meets(m, c) >= 0)) return false;
  if (job(k, 'lob')) { const Q = o.by.bot ? S : max(1, S); Object.assign(k, { seen: 0, slip: m.rand() * LATE[Q] * 1.3 + (m.rand() < SLOPPY[S] && o.by.bot ? 0.45 : 0), show: m.rand() < SHOW[S] * 0.6 ? 1 : 0 }); } // more to be relied on when a person threw it
  drive(m, c, o.x, o.z); if (!c.grounded) { // up for it. Early? A flip on the way is a point more
    if (k.show > 0 && !c.was && c.flip.t > FLIP.time + 0.06 && c.p.y > 3) { k.show = 0; if (o.T - o.t > 0.12 && meets(m, { ...c, v: { ...c.v, y: c.v.y - DUNK.cost } }, 3) > 0.15) out.action = true; } return true;
  }
  if (meets(m, c) >= 0) { k.seen += dt; if (k.seen > k.slip && !c.was) out.action = true; }
  const D = flat(c.p, o), pace = D / max(0.12, o.T - o.t + 0.1); if (D < 3) out.throttle = c.speed > 2 ? -1 : c.speed < -2 ? 1 : 0; else if (abs(toward(c, o)) < 1) out.throttle = c.speed > pace + 3 ? -1 : c.speed > pace ? 0 : 1; // there just as the ball is, not before
  return true;
}

// ── a team-mate has it ──
// One makes cuts: gets set 30 to 45 out on the free side, runs at the hoop, and swings round again if nothing comes. With three, the other stays out as an outlet and a safety
function help(m, c, h, dt) {
  const k = c.bot, S = m.skill, goal = HOOPS[c.team], D = flat(c.p, goal); if (job(k, 'free')) { k.cut = 0; k.rt = m.time; }
  if (due(k, 'lk', dt, 0.3) || k.rank === undefined) { const far = (o) => { const d = flat(o.p, goal); return (d < 18 && !(o.bot?.cut || !o.bot) ? 45 + d : d) + abs(d - 34) * 0.3 - (o.bot ? 0 : 12); }, me = far(c) - (k.rank === 0 ? 8 : 0); k.rank = mates(m, c).some((o) => o !== h && (far(o) < me - 0.5 || (abs(far(o) - me) <= 0.5 && o.id < c.id))) ? 1 : 0; }
  if (k.rank && !k.cut) { const back = clamp(flat(h.p, goal) + 14, 44, 88); const q = from(goal, back, wing(goal, h.p) > 0 ? -17 : 17); drive(m, c, q.x, q.z, { stop: 4, dash: true }); return; }
  if (k.cut) { // the run: at the front of the rim, as fast as it goes
    if (D < 13.5 || m.time - k.rt > 2.6) { k.cut = 0; k.rt = m.time; k.gx = undefined; } else { const l = D || 1; drive(m, c, goal.x + (c.p.x - goal.x) / l * 5, goal.z + (c.p.z - goal.z) / l * 5, { dash: D > 32 && S > 0 }); return; }
  }
  if (due(k, 'sk', dt, 0.4) || k.gx === undefined) { // where to start from: away from them, and not in the way of whoever has the ball
    let best = -1e9; const last = { x: k.gx ?? c.p.x, z: k.gz ?? c.p.z };
    for (let i = 0; i < 6; i++) { const a = (i % 3 - 1) * 0.35 + (i < 3 ? 0.62 : -0.62), r = THROW.threeLine + 4, spot = from(goal, cos(a) * r, sin(a) * r), p = inside(spot.x, spot.z, 8); let free = 24; for (const e of foes(m, c)) free = min(free, flat(e.p, p));
      const v = free * AHEAD[S] - flat(p, last) * 0.25 + min(22, flat(h.p, p)) * 0.8 + (wing(goal, p) * wing(goal, h.p) < 0 ? 5 : 0) - flat(p, c.p) * 0.15; if (v > best) { best = v; k.gx = p.x; k.gz = p.z; } }
  }
  const at = flat(c.p, { x: k.gx, z: k.gz }), H = flat(h.p, goal), wait = m.time - k.rt, ready = H < 84 && (h.bot ? m.ball.holdT > 0.35 : m.ball.holdT > 0.5);
  if (ready && D > 26 && D < 54 && (at < 9 || (D < 46 && (c.v.x * goal.nx + c.v.z * goal.nz) < -14))) { // time to go: when the lane is free, or after a moment anyway
    const q = lobTo(c, c), clear = foes(m, c).every((e) => flat(e.p, q) > 17) || room(m, c) > 14; if (clear || wait > 1.4) { k.cut = 1; k.rt = m.time; }
  }
  drive(m, c, k.gx, k.gz, { stop: 3, dash: D > 60 || D < 20 }); if (at < 4 && abs(c.speed) < 7) { const a = toward(c, goal); out.steer = clamp(a * 2.4, -1, 1); out.throttle = 0; } // set, nose to the hoop
}

// ── they have it ──
// Would a leap now get to the ball? It takes you to where the ball is heading, and a lob stops when it gets there: too soon and it is still on its way up, too late and you fly past
function ripe(m, c, more = 0) { // more: ...in this many seconds from now
  const b = m.ball, h = b.holder, o = b.oop, T = DUNK.leapTime + more, q = h || b, slam = h && h.dunk.slam >= 0, g = slam ? HOOPS[h.team] : { x: q.p.x + q.v.x * T, z: q.p.z + q.v.z * T }, d = flat(c.p, g), short = max(0, d - DUNK.leapPush * T); if (!o) return short < 3;
  const y = b.p.y + b.v.y * T - OOP.gravity * T * T / 2, past = max(0, o.t + T - max(o.t, o.T)); return short + hypot(b.v.x, b.v.z) * max(0, past - 0.1) * 0.8 + max(0, y - 15, 5 - y) < 3.2;
}
function block(m, c, dt) { // one of them in the air with it, or their lob: go up and knock it away
  const k = c.bot, S = m.skill, b = m.ball; if (!canBlock(m, c)) { if (!(b.oop && b.oop.by.team !== c.team)) k.th = 0; return false; } if (!(c.grounded || high(c.p) < 3 || c.dunk.up === 1)) return false;
  if (c.dunk.up === 1 && !c.grounded) { drive(m, c, b.p.x, b.p.z); if (!c.was && (S === 0 || ripe(m, c) || c.v.y < -11)) out.action = true; return true; } // the small jump is done, now the big one
  if (!k.th) { k.th = 1; k.bt = 0; k.br = LATE[S] * (0.75 + 0.5 * m.rand()) + 0.03; k.bg = m.rand() < LEAP[S] ? 1 : 0; } k.bt += dt;
  if (mates(m, c).some((o) => (o.dunk.leap < 0.6 && !o.grounded) || (o.grounded && flat(o.p, b.p) < flat(c.p, b.p) - (o.bot ? 1 : 5)))) return false; // a team-mate is closer
  const o = b.oop, x = o ? lerp(b.p.x, o.x, 0.7) : b.p.x + b.v.x * 0.3, z = o ? lerp(b.p.z, o.z, 0.7) : b.p.z + b.v.z * 0.3; drive(m, c, x, z);
  if (k.bg && k.bt > k.br && !c.was && (S === 0 || ripe(m, c, 0.15))) { out.action = true; k.bg = 0; } return true;
}
function guard(m, c, h, dt) {
  const k = c.bot, S = m.skill, own = HOOPS[1 - c.team], D = flat(h.p, own); job(k, 'def');
  if (due(k, 'lk', dt, 0.1) || k.gx === undefined) {
    const at = (o) => cutoff(m, o, h, 22), q = at(c); let rank = 0; for (const o of mates(m, c)) { const e = at(o).t + person(o, h.p, 0.2); if (e < q.t - 0.02 || (abs(e - q.t) <= 0.02 && o.id < c.id)) rank++; }
    if (rank !== k.rank && k.rank !== undefined && m.time - (k.rt || 0) < 0.6) rank = k.rank; else if (rank !== k.rank) k.rt = m.time; Object.assign(k, { gx: q.x, gz: q.z, rank });
  }
  if (!k.rank) { // the press: goal side of the ball
    const d = flat(c.p, h.p), home = flat(c.p, own) < D + 2, lead = clamp(d / 45, 0, 0.45) * AHEAD[S];
    if ((d < 20 && home) || d < 9) drive(m, c, h.p.x + h.v.x * lead + (own.x - h.p.x) * 0.06, h.p.z + h.v.z * lead + (own.z - h.p.z) * 0.06); else drive(m, c, h.p.x + (k.gx - h.p.x) * (0.4 + 0.6 * AHEAD[S]), h.p.z + (k.gz - h.p.z) * (0.4 + 0.6 * AHEAD[S]), { dash: d > 30 });
    steal(m, c, h, dt, NERVE[S] * (0.85 + m.size * 0.15)); return;
  }
  // the others watch who runs at the hoop, from where they can still go up for the lob
  const men = foes(m, c).filter((o) => o !== h).sort((a, b) => flat(a.p, own) - flat(b.p, own)), man = men[min(k.rank, men.length) - 1];
  let x = own.x + (h.p.x - own.x) * 0.3, z = own.z + (h.p.z - own.z) * 0.3;
  if (man && !(D < 30 && k.rank === 1 && flat(man.p, own) > 40)) { const M = flat(man.p, own) || 1, r = clamp(M * 0.35, 8, k.rank > 1 ? 26 : 14) / M, lead = 0.4 * AHEAD[S]; x = own.x + (man.p.x + man.v.x * lead - own.x) * r; z = own.z + (man.p.z + man.v.z * lead - own.z) * r; x += (h.p.x - x) * 0.1; z += (h.p.z - z) * 0.1; }
  drive(m, c, x, z, { stop: 3, dash: flat(c.p, own) > 40 }); if (flat(c.p, h.p) < 14) steal(m, c, h, dt, NERVE[S] * 1.8);
}
function under(m, c) { // their lob is up: whoever is closest goes to where it comes down, the others stay in front of the hoop
  const k = c.bot, o = m.ball.oop, own = HOOPS[1 - c.team], D = flat(c.p, o); job(k, 'under'); const first = !mates(m, c).some((q) => flat(q.p, o) < D - 1);
  if (first) drive(m, c, o.x, o.z, { stop: 4 }); else { const q = from(own, 20, clamp(wing(own, c.p), -12, 12)); drive(m, c, q.x, q.z, { stop: 3 }); }
}

// Free play: it practises with you. It gives you the ball back, and stands ready for the next lob
function spar(m, c, dt) {
  const k = c.bot, b = m.ball, you = mates(m, c)[0] || c, h = HOOPS[c.team], go = (q, o) => drive(m, c, q.x, q.z, o), other = wing(h, you.p) > 0 ? -14 : 14;
  if (b.holder === c) {
    job(k, 'back'); if (!c.grounded) return false; go(from(h, 34, wing(h, c.p))); if (b.holdT < 0.6 || c.was) return true;
    if (lobWorth(m, c, you) > 1) out.side = 1; else if (b.holdT > 1.4 && (lands(m, c, you).ok || b.holdT > 2.4)) out.side = -1; return true;
  }
  if (b.oop?.to === c) return false; if (b.oop) { job(k, 'free'); go(from(h, 24, other), { stop: 3 }); return true; }
  if (!b.holder) { job(k, 'loose'); loose(m, c, dt); return true; }
  job(k, 'free'); const q = from(h, 30, other), D = go(inside(q.x, q.z, 8), { stop: 3, dash: true }); if (D < 5 && abs(c.speed) < 8) { out.steer = clamp(toward(c, h) * 2.4, -1, 1); out.throttle = 0; } return true;
}
export function oop(m, c, dt) {
  const b = m.ball, h = b.holder, o = b.oop; if (m.practice && spar(m, c, dt)) return;
  if (h === c) { carry(m, c, dt); return; } if (block(m, c, dt)) return;
  if (o && o.by.team !== c.team) under(m, c);
  else if (o) { if (!fetch(m, c, dt)) { job(c.bot, 'loose'); const g = HOOPS[c.team], q = o.by === c && m.size > 1 ? from(g, 26, wing(g, c.p) > 0 ? 8 : -8) : from(g, 42); drive(m, c, q.x, q.z, { stop: 4 }); } } // near the rim for what comes off it, and one further out
  else if (!h) { job(c.bot, 'loose'); loose(m, c, dt); } else if (h.team === c.team) help(m, c, h, dt); else guard(m, c, h, dt);
}
