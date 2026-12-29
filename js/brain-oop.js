// Alley-Oop: Jump Slam with a team-mate. Pass, jump, or lob it up to the rim for them.
import { HOOPS, flat, clamp, out, drive, team } from './brain.js';
import { meets, toward, cutter, open } from './dunk.js';
import { LATE, block, carry, passes } from './brain-dunk.js';
const { abs, max, sign } = Math;

function fetch(m, c, dt) { // our lob is up: whoever it is for goes and gets it. False: that is somebody else
  const k = c.bot, o = m.ball.oop; if ((o.to || o.by) !== c) return false; if (o.t < dt * 2) { const S = m.cars.some((q) => q.team === c.team && !q.bot) ? max(1, m.skill) : m.skill; k.slip = m.rand() * LATE[S] + (m.rand() < [0.3, 0.15, 0.08][S] ? 0.4 : 0); } // now and then they are late, but less so for you
  drive(m, c, o.x, o.z); if (!c.grounded) return true; if (o.t < dt * 2) k.seen = 0;
  if (meets(m, c, [4, 3.4, 3][m.skill]) >= 0) { k.seen += dt; if (k.seen > k.slip * 1.7 && !c.was) out.action = true; } else { const D = flat(c.p, o), pace = D / max(0.12, o.T - o.t + 0.1); if (D < 3) out.throttle = c.speed > 2 ? -1 : c.speed < -2 ? 1 : 0; else if (abs(toward(c, o)) < 1) out.throttle = c.speed > pace + 3 ? -1 : c.speed > pace ? 0 : 1; } return true; // there just as the ball is, not before
}

function feed(m, c) { // Alley-Oop: a team-mate is ready, so up it goes. A person has to be on the way to the hoop, or they would only watch it drop
  const k = c.bot, S = m.skill; if (m.shot !== 'oop' || c.was || k.wait > 0 || c.dunk.squat || m.ball.holdT < 0.6 || c.dunk.slam >= 0) return false; const o = cutter(m, c); if (!o || !open(m, c, o)) return false; k.wait = 0.25;
  const h = HOOPS[c.team], D = flat(o.p, h), at = { x: h.x + (o.p.x - h.x) / D * 7, z: o.p.z / D * 7 }; if (m.cars.some((e) => e.team !== c.team && flat(e.p, at) < [9, 13, 16][S])) return false; // somebody is there to knock it away
  const run = (o.v.x * (h.x - o.p.x) + o.v.z * (h.z - o.p.z)) / D; if (m.rand() > [0.05, 0.08, 0.13][S] * (o.bot ? 1 : run > 8 ? 6 : 0.2)) return false; drive(m, c, h.x, h.z); out.side = 1; return true;
}
function spar(m, c) { // Free play: it gives you the ball back, and stands ready for the next lob
  const k = c.bot, b = m.ball, you = m.cars[0], h = HOOPS[c.team]; if (b.holder !== c) { if (b.oop?.to === c) return false; drive(m, c, h.x - sign(h.x) * 27, you.p.z > 0 ? -15 : 15, { stop: 3 }); return true; }
  if (!c.grounded) return false; drive(m, c, h.x - sign(h.x) * 34, c.p.z); if (b.holdT > 1 && !c.was) out.side = open(m, c, you) && you.speed > 10 ? 1 : b.holdT > 2.2 ? -1 : 0; return true;
}
export function oop(m, c, dt) {
  if (m.practice && spar(m, c)) return; if (block(m, c, dt)) return;
  if (m.owner === c) { if (!(m.size > 1 && (feed(m, c) || (c.grounded && passes(m, c))))) carry(m, c, dt); return; }
  if (!(m.ball.oop?.by.team === c.team && fetch(m, c, dt))) team(m, c, dt);
}
