// Long Shot: hold to raise the ball, let go to shoot. The shot always leaves along the nose, in the same high arc, and only the time it is held sets how far.
import { THROW } from './config.js';
import { PUSH, REACT, HOOPS, flat, clamp, out, due, job, drive, weave, danger, team, foes, eta, lands, nearest, from, front, wing, inside, high } from './brain.js';
const { abs, hypot, max, min, sin, cos } = Math;

//               rookie pro  all-star
const MISS  = [8.2, 6, 4.2];       // how far long or short a shot can be from 25 away. Closer in it is less, from far out more
const MOVE  = [6, 18, 30];         // how fast they dare to be going as they shoot
const HURRY = [0.45, 0.7, 1.1];    // with a rival close, points they think another second of driving costs them

// How good is a shot from here? Points it is worth on average
export function worth(m, c, D) { const S = m.skill, off = MISS[S] * (0.45 + D / 45), p = clamp(1.05 - off / 14 - max(0, D - 44) / 14, 0.05, 0.96); return D < 13 ? 0 : p * (D > THROW.threeLine + 0.5 ? 3 : 2); }
// Pick a place to shoot from: worth it, not far out of the way, nobody standing on it
function plan(m, c) {
  const k = c.bot, S = m.skill, h = HOOPS[c.team], left = m.overtime ? 99 : m.clock, down = m.score[1 - c.team] - m.score[c.team]; let best = -1e9;
  for (let i = 0; i < 9; i++) {
    const three = i > 5, D = three ? THROW.threeLine + 1.5 + m.rand() * 4 : 16 + m.rand() * 13, a = (m.rand() - 0.5) * (three ? 1.7 : 2), spot = from(h, cos(a) * D, sin(a) * D), { x, z } = inside(spot.x, spot.z, 8), go = eta(c, x, z, 3);
    const room = min(16, ...foes(m, c).map((o) => flat({ x: o.p.x + o.v.x * 0.4, z: o.p.z + o.v.z * 0.4 }, { x, z })));
    const score = worth(m, c, D) + room * 0.035 - go * 0.3 + (left < 14 && down === 3 && three ? 1 : 0) - (go > left - 1 ? 3 : 0) + m.rand() * [0.7, 0.35, 0.15][S]; if (score > best) { best = score; Object.assign(k, { sx: x, sz: z, sd: D }); }
  }
}
const roll = (m, k) => { k.miss = (m.rand() + m.rand() + m.rand() - 1.5) / 0.75; }; // -2 to 2, mostly near 0

function carry(m, c, dt) {
  const k = c.bot, S = m.skill, b = m.ball, hoop = HOOPS[c.team], a = m.aim(c), up = c.arms[0].state === 'up';
  if (job(k, 'ball')) { Object.assign(k, { fire: false, tap: 0, away: false, since: m.time, pl: 0 }); roll(m, k); }
  const ahead = front(hoop, c.p) > 10, soon = danger(m, c), late = m.time - k.since > 7 || (m.clock < 2.6 && !m.overtime && !m.practice);
  // a quick tap is a pass
  if (k.tap > 0) { k.tap -= dt; out.action = k.tap > 0; drive(m, c, hoop.x, hoop.z); return; }
  if (!up && !c.was && m.size > 1 && b.holdT > 0.3 && due(k, 'pt', dt, [0.5, 0.35, 0.25][S])) {
    const o = m.openMate(c), q = o && lands(m, c, o), D = q && flat(q, hoop), me = max(0.2, max(worth(m, c, a.D), 1.45 - max(0, a.D - 25) * 0.03) - (soon < 0.5 ? 0.6 : k.tight > 1.5 ? 0.3 : 0));
    if (q?.ok && D < 50 && worth(m, o, D) * (D < 13.5 ? 0 : 1) + min(q.room, 1) * 0.2 - q.t * 0.25 + (o.bot ? 0 : 0.15) > me && m.rand() < [0.4, 0.65, 0.85][S]) { k.tap = 0.06; out.action = true; drive(m, c, hoop.x, hoop.z); return; }
  }
  if (!up && (k.away || a.D < 13.5)) { k.away = a.D < 30; k.fire = false; const q = from(hoop, 46, wing(hoop, c.p) > 0 ? 15 : -15); weave(m, c, q.x, q.z, dt); return; } // too close to shoot: back out
  if (k.fire) {
    // square up, raise it and let go when the flight looks right
    drive(m, c, hoop.x, hoop.z); const want = max(a.D > 42 ? 12 : 0, a.D > 18 ? MOVE[S] : 0); out.throttle = c.speed > want + 3 ? -0.7 : c.speed < want - 2 ? PUSH[S] : 0;
    const [q] = m.raised(c), v = m.throwOf(c, [q || 0, q || 0]), lead = 0.07, p = { x: b.p.x + c.v.x * lead, y: b.p.y, z: b.p.z + c.v.z * lead }, l = m.landing(p, v), past = l ? ((l.x - hoop.x) * (hoop.x - p.x) + (l.z - hoop.z) * (hoop.z - p.z)) / (a.D || 1) : -99;
    if (!up) { if (!c.was && (abs(a.ang) * a.D < 5 || late)) out.action = c.arms[0].state === 'down' && c.arms[0].rest <= 0; if (soon < 0.2 && S) k.fire = false; return; }
    const off = k.miss * MISS[S] * (0.45 + a.D / 45); out.action = !(q > 0.99 || (q > 0.12 && past > off));
    if (up && S && soon < REACT[S] && past < off - 9 && !late && !c.flip.hit && m.rand() < dt * [0, 3, 8][S]) { out.fake = true; k.fire = false; k.pl = 0; } // no time for this one: keep the ball
    if (abs(a.ang) > 0.7 && up) { out.fake = true; k.fire = false; } return;
  }
  if (due(k, 'pl', dt, [1.2, 0.7, 0.4][S])) plan(m, c);
  // shoot from here? When it points about right, and driving on would not buy anything better than what is there now
  const near = nearest(foes(m, c), c.p)[1], on = near < 22 ? HURRY[S] : 0.2, here = worth(m, c, a.D) * (soon < 0.12 ? 0.6 : 1), there = worth(m, c, k.sd) - eta(c, k.sx, k.sz, 4) * on;
  if (ahead && high(c.p) < 3 && a.D > 14 && a.D < 53 && abs(a.ang) < 0.45 && (late || here > there)) { k.fire = true; return carry(m, c, 0); }
  let x = k.sx, z = k.sz; if (flat(c.p, { x, z }) < 6 || (a.D < k.sd + 4 && ahead)) { x = hoop.x; z = hoop.z; } weave(m, c, x, z, dt);
}
export function aim(m, c, dt) { if (m.owner === c) carry(m, c, dt); else team(m, c, dt, { want: 26, nerve: [1, 1, 0.87][m.skill] }); }
