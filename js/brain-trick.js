// Flip Shot: the flip throws the ball, your speed sets the distance. Pop Shot: tap to pop it up, tap again to flip up and hit it, its height sets the distance.
import { COURT, THROW } from './config.js';
import { HOOPS, flat, clamp, out, job, drive, team } from './brain.js';
const { abs, hypot, min, max, cos, sin, sign } = Math;

const MISS  = [10, 5.8, 3.4], EASY = [1.1, 1.1, 1]; // how far long or short their shots drift
const plan = (m, c) => { // pick a place to shoot from for this possession
  const three = m.rand() < 0.3, d = three ? THROW.threeLine + 1 + m.rand() * 3 : 16 + m.rand() * 11, a = (m.rand() - 0.5) * (three ? 1.7 : 2.0);
  const h = HOOPS[c.team], s = -sign(h.x);
  c.bot.spot = { x: h.x + s * cos(a) * d, z: sin(a) * d, d };
  c.bot.miss = (m.rand() + m.rand() + m.rand() - 1.5) / 0.75 * 2 * MISS[m.skill];
  c.bot.fire = c.bot.away = false; c.bot.past = -99; c.bot.since = m.time;
};

// Flip Shot and Pop Shot: line up, watch where the ball would land, and go when that reaches the hoop.
function line(m, c, hoop, a, front, foe, fd) {
  const k = c.bot, b = m.ball, S = m.skill, fly = m.preview(c), l = fly && m.landing(b.p, fly);
  const past = l ? ((l.x - hoop.x) * (hoop.x - b.p.x) + (l.z - hoop.z) * (hoop.z - b.p.z)) / (hypot(hoop.x - b.p.x, hoop.z - b.p.z) || 1) : -99;
  const miss = clamp(k.miss * EASY[S], -9, 12); // within what this way of shooting can reach
  const was = k.past; k.past = past; const on = front && abs(a.ang) * a.D < (S ? 4.5 : 6), pressed = m.time - k.since > 9;
  if (b.pop === c) {
    drive(m, c, hoop.x, hoop.z); out.throttle = c.speed > 22 ? 0 : 0.6; const wide = abs(a.ang) * a.D;
    out.action = wide < 3 && !c.was && (was - miss) * (past - miss) <= 0; return true;
  }
  if (!on || a.D > 54 || c.p.y > 3) return false;
  drive(m, c, hoop.x, hoop.z);
  if (m.shot === 'flip') {
    if (past > miss + 2.5) out.throttle = c.speed > 4 ? -0.8 : 0; // too much on it: slow down until it lands short enough
    // nearly stopped and still too long: throw it anyway, never sit there waiting
    out.action = !c.was && (abs(past - miss) < 1.5 || (past > miss && c.speed < 8)) && (a.D < k.spot.d + 16 || pressed || (S && fd < 16) || c.speed < 8);
  } else out.action = !c.was && a.D < k.spot.d + (S ? 16 : 20) && a.D > 18;
  return true;
}

function carry(m, c, dt) {
  const k = c.bot, b = m.ball; if (job(k, 'ball')) plan(m, c);
    const hoop = HOOPS[c.team], a = m.aim(c), front = (COURT.halfL - 11 - abs(c.p.x) * sign(c.p.x * hoop.x)) > 0;
    let foe = null, fd = 99;
    for (const o of m.cars) if (o.team !== c.team) { const d = flat(o.p, c.p); if (d < fd) { fd = d; foe = o; } }
    // too close to shoot: go back out and come round again
    if (b.holder === c && (k.away || a.D < 13)) { k.away = a.D < 34; drive(m, c, hoop.x - sign(hoop.x) * 46, c.p.z > 0 ? 14 : -14); return; }
    if (line(m, c, hoop, a, front, foe, fd)) return;
    let tx = k.spot.x, tz = k.spot.z;
    if (flat(c.p, k.spot) < 4 || (a.D < k.spot.d + 3 && front)) { tx = hoop.x; tz = hoop.z; }
    if (foe && fd < 11) { // swerve round whoever is in the way
      const dx = tx - c.p.x, dz = tz - c.p.z, l = hypot(dx, dz) || 1, ox = foe.p.x - c.p.x, oz = foe.p.z - c.p.z;
      if ((ox * dx + oz * dz) / l > 0) { const side = sign(ox * -dz + oz * dx) || 1; tx = c.p.x + dx + dz / l * side * 9; tz = c.p.z + dz - dx / l * side * 9; }
    }
    drive(m, c, tx, tz);
}
export function trick(m, c, dt) { if (m.owner === c) carry(m, c, dt); else team(m, c, dt); }
