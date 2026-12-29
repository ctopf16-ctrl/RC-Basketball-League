// The courts of the rooftop games: Long Shot, Flip Shot, Pop Shot, the dunk games, Quick Flick and Slingshot. This is the sheet to change to alter one or add one.
// No drawing in here and nothing about the rules, so it also runs in Node. The shoebox games have their own sheet, box.js.
//
// Every court is the same seen from both ends: turn it half round and it lands on itself. So whatever is at (x, z) is also at (-x, -z), and only one of the two is written down.
//   halfL, halfW, corner    half the length and width, and the radius of the corners
//   fillet                  how big the curve is between floor and wall
//   outline                 corners of a court that is no rectangle: half of them, going round. `corner` rounds them off
//   hoop: { near, y, R }    near: a spot close to the wall the hoop of the first team hangs on (it turns to face straight out from there). y: how high, R: half its width
//   three                   the distance of the three-point line
//   bumps                   what stands up out of the floor. hill: a round one, rx by rz wide and h high (no rz: a ridge from wall to wall). kick: a ramp you fly off, going the way `to` points (0 is toward +x, a quarter turn is +z)
//   posts                   round pillars, r thick, that everything bounces off. You can drive up them like any wall. foot: the curve at the bottom
//   slams                   Ramp Slam's own ramps, if the usual ones don't fit. aside: moves one sideways
//   art                     what is painted on the floor, see render.js
const { abs, min, max, hypot, sin, cos, sqrt, sign, atan2, tan, PI } = Math, clamp = (v, a, b) => max(a, min(b, v));
const wave = (h, r, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const x = r - 2 * r * i / n; return [x, h[0] - (h[0] - h[1]) * (1 + cos(PI * x / r)) / 2]; }); // a wall that bulges in, from h[0] to h[1]

export const COURTS = [
  { id: 'home', name: 'Home court', line: 'The one you know' },
  { id: 'big', name: 'The big one', line: 'Room for long runs, and two ramps', halfL: 90, halfW: 56, corner: 26, fillet: 9, art: 'lanes',
    bumps: [{ kick: true, x: -14, z: 27, to: 0, high: 5, tilt: 0.6, wide: 13, down: 9 }] },
  { id: 'pocket', name: 'Pocket court', line: 'Small and quick, with low hoops', halfL: 50, halfW: 32, corner: 14, fillet: 6, hoop: { near: [48, 0], y: 9 }, three: 25, art: 'squares',
    slams: [{ from: 27, side: 0, aside: 10, high: 3.8, tilt: 0.66, wide: 9, down: 6 }, { from: 15.5, side: 0.95, high: 3.2, tilt: 0.75, wide: 8, down: 5 }, { from: 15.5, side: -0.95, high: 3.2, tilt: 0.75, wide: 8, down: 5 }] },
  { id: 'sides', name: 'Sidewinder', line: 'One hoop left, the other one right', corner: 13, hoop: { near: [64, 18] }, art: 'band' },
  { id: 'corners', name: 'Corner to corner', line: 'The hoops hang across two corners', halfL: 74, halfW: 50, corner: 15, outline: [[74, -50], [74, 16], [40, 50]], hoop: { near: [55, 31] }, art: 'fans' },
  { id: 'launch', name: 'Launch pad', line: 'Ramps for everyone, higher hoops', halfL: 70, halfW: 44, hoop: { near: [68, 0], y: 12.5 }, art: 'arrows',
    bumps: [{ kick: true, x: 22, z: 27, to: -0.42, high: 4.6, tilt: 0.66, wide: 11, down: 7 }, { kick: true, x: 22, z: -27, to: 0.42, high: 4.6, tilt: 0.66, wide: 11, down: 7 }] },
  { id: 'hump', name: 'The hump', line: 'A hill right across the middle', bumps: [{ x: 0, z: 0, rx: 15, h: 5.5 }], art: 'stripes' },
  { id: 'bowl', name: 'The bowl', line: 'Huge curved walls all the way round', halfL: 70, halfW: 47, corner: 37, fillet: 14, hoop: { near: [68, 0], y: 11.5 }, art: 'rings' },
  { id: 'towers', name: 'Tower block', line: 'Four pillars in your way', halfW: 44, posts: [{ x: 27, z: 21, r: 3.2, foot: 4 }, { x: 10, z: -19, r: 3.2, foot: 4 }], art: 'targets' },
  { id: 'pinch', name: 'Hourglass', line: 'Wide at the ends, tight in the middle', halfL: 68, halfW: 46, corner: 11, outline: [[68, -46], [68, 46], ...wave([46, 25], 34)], hoop: { near: [66, 0] }, round: [{ x: 0, z: 39, r: 14 }], art: 'wedge' },
  { id: 'slant', name: 'The slant', line: 'Crooked ends, so come from the side', halfL: 78, halfW: 42, corner: 16, outline: [[51, -42], [81, 42]], hoop: { near: [64, 0] }, art: 'slashes' },
];
const HOME = { halfL: 66, halfW: 42, corner: 19, fillet: 7.5, ceiling: 60, wall: 23 }, RIM = { y: 10.5, R: 5.5, S: 2.6, tube: 0.24, aim: 4.2 }; // only for the little maps: the games have these in their own config.js
export const known = (id) => COURTS.some((c) => c.id === id) ? id : 'home';

// ── walls ──
// The outline, moved in by the radius of the corners. The wall is everywhere exactly that far from it
function inset(half, r) {
  const v = [...half, ...half.map(([x, z]) => [-x, -z])], n = v.length, edge = v.map(([x, z], i) => { const [a, b] = v[(i + 1) % n], l = hypot(a - x, b - z); return [(z - b) / l, (a - x) / l]; }); // each edge's way in
  return v.map(([x, z], i) => { const a = edge[(i + n - 1) % n], b = edge[i], k = r / (1 + a[0] * b[0] + a[1] * b[1]); return [x + (a[0] + b[0]) * k, z + (a[1] + b[1]) * k]; });
}
// How far a spot on the floor plan is from the wall (positive inside): out.w, and the way in from there: out.x, out.z
export function wallAt(C, x, z, out) {
  if (!C.plan) {
    const { halfL, halfW, corner } = C, qx = abs(x) - (halfL - corner), qz = abs(z) - (halfW - corner);
    if (qx > 0 && qz > 0) { const l = hypot(qx, qz); out.w = corner - l; out.x = -qx / l * sign(x); out.z = -qz / l * sign(z); }
    else if (qx > qz) { out.w = corner - qx; out.x = -sign(x); out.z = 0; }
    else { out.w = corner - qz; out.x = 0; out.z = -sign(z); }
    return out;
  }
  const v = C.plan, n = v.length; let best = Infinity, bx = 0, bz = 0, ex = 0, ez = 0, inside = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const [ax, az] = v[j], [cx, cz] = v[i], dx = cx - ax, dz = cz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1), px = ax + dx * t, pz = az + dz * t, d = (x - px) ** 2 + (z - pz) ** 2;
    if (d < best) { best = d; bx = px; bz = pz; ex = -dz; ez = dx; }
    if ((az > z) !== (cz > z) && x < (cx - ax) * (z - az) / (cz - az) + ax) inside = !inside;
  }
  const d = sqrt(best), s = inside ? 1 : -1; out.w = C.corner + s * d;
  if (d > 1e-6) { out.x = (x - bx) / d * s; out.z = (z - bz) / d * s; } else { const l = hypot(ex, ez); out.x = ex / l; out.z = ez / l; }
  return out;
}
// Walk along the foot of the wall, all the way round: a list of [x, z, nx, nz], n pointing out. n: steps in each quarter turn
export function around(C, n = 12) {
  const out = [];
  if (!C.plan) { const { halfL: L, halfW: W, corner: R } = C; for (const [cx, cz, a0] of [[L - R, W - R, 0], [-(L - R), W - R, PI / 2], [-(L - R), -(W - R), PI], [L - R, -(W - R), PI * 1.5]]) for (let i = 0; i <= n; i++) { const a = a0 + i / n * PI / 2; out.push([cx + cos(a) * R, cz + sin(a) * R, cos(a), sin(a)]); } }
  else { const v = C.plan, N = v.length, way = (i) => { const [ax, az] = v[(i + N) % N], [bx, bz] = v[(i + 1 + N) % N]; return atan2(ax - bx, bz - az); };
    v.forEach(([x, z], i) => { const a = way(i - 1), t = atan2(sin(way(i) - a), cos(way(i) - a)), m = t < 0.02 ? 0 : max(1, Math.round(t / (PI / 2) * n)), k = 1 / cos(t / 2); // where the wall bulges in there is no round corner to walk
      if (!m) out.push([x + cos(a + t / 2) * C.corner * k, z + sin(a + t / 2) * C.corner * k, cos(a + t / 2), sin(a + t / 2)]); else for (let j = 0; j <= m; j++) out.push([x + cos(a + t * j / m) * C.corner, z + sin(a + t * j / m) * C.corner, cos(a + t * j / m), sin(a + t * j / m)]); }); }
  out.push(out[0]); return out;
}
export const outside = (C, x, z, gap) => { const o = wallAt(C, x, z, {}); return o.w < gap; };
// The nearest spot that is at least `gap` from the wall
export function within(C, x, z, gap) {
  if (!C.plan) return { x: clamp(x, gap - C.halfL, C.halfL - gap), z: clamp(z, gap - C.halfW, C.halfW - gap) };
  const o = {}; for (let i = 0; i < 3; i++) { wallAt(C, x, z, o); if (o.w >= gap) break; x += o.x * (gap - o.w); z += o.z * (gap - o.w); } return { x, z };
}

// ── what stands up out of the floor ──
// How high a ramp is, u along it (0 at the edge you fly off) and w across
export function rise(r, u, w, skirt = r.skirt) {
  if (u < -r.long || u > r.down) return 0; const side = clamp((r.wide / 2 + skirt - abs(w)) / skirt, 0, 1);
  return side * (u < 0 ? r.R - sqrt(r.R * r.R - (u + r.long) ** 2) : r.high * (1 - u / r.down));
}
export const along = (r, p) => { const x = p.x - r.x, z = p.z - r.z; return [x * r.dx + z * r.dz, z * r.dx - x * r.dz]; };
// Changes `out` (the nearest surface: how far, and its way out) if this ramp is nearer than what is in there
export function onKick(r, p, out) {
  const [u, w] = along(r, p), h = rise(r, u, w); if (h <= 0) return;
  const e = 0.05, a = (rise(r, u + e, w) - rise(r, u - e, w)) / (2 * e), b = (rise(r, u, w + e) - rise(r, u, w - e)) / (2 * e), top = abs(u) < e ? (u < 0 ? tan(r.tilt) : -r.high / r.down) : a, l = hypot(top, b, 1), d = (p.y - h) / l;
  if (d < out.d) { out.d = d; out.x = -(top * r.dx - b * r.dz) / l; out.y = 1 / l; out.z = -(top * r.dz + b * r.dx) / l; }
}
function onHill(q, p, out) {
  const x = (p.x - q.x) / q.rx, z = q.rz ? (p.z - q.z) / q.rz : 0, k = hypot(x, z); if (k >= 1) return;
  const h = q.h * (1 + cos(PI * k)) / 2, s = k > 1e-6 ? -q.h * PI / 2 * sin(PI * k) / k : 0, a = s * x / q.rx, b = q.rz ? s * z / q.rz : 0, l = hypot(a, b, 1), d = (p.y - h) / l;
  if (d < out.d) { out.d = d; out.x = -a / l; out.y = 1 / l; out.z = -b / l; }
}
const hillAt = (q, x, z) => { const k = hypot((x - q.x) / q.rx, q.rz ? (z - q.z) / q.rz : 0); return k < 1 ? q.h * (1 + cos(PI * k)) / 2 : 0; };
export const highAt = (q, x, z) => { if (!q.kick) return hillAt(q, x, z); const [u, w] = along(q, { x, z }); return rise(q, u, w); };
// How high the floor is here. Flat ground is 0
export function floorAt(C, x, z) { let h = 0; if (C.bumps) for (const q of C.bumps) h = max(h, highAt(q, x, z)); return h; }

// The nearest surface to a point: out.d is how far (negative: inside it), and out.x, y, z point straight away from it.
// Seen from above the wall follows the plan, and it meets the floor in a curve
const flat = {}, meet = (w, x, z, h, fillet, out) => {
  if (w < fillet && h < fillet) { const a = fillet - w, b = fillet - h, l = hypot(a, b) || 1; out.d = fillet - l; out.x = x * a / l; out.y = b / l; out.z = z * a / l; }
  else if (h < w) { out.d = h; out.x = 0; out.y = 1; out.z = 0; }
  else { out.d = w; out.x = x; out.y = 0; out.z = z; }
}, near = {};
export function surface(C, p, out) {
  const h = p.y; wallAt(C, p.x, p.z, flat); meet(flat.w, flat.x, flat.z, h, C.fillet, out);
  if (C.posts) for (const q of C.posts) { const x = p.x - q.x, z = p.z - q.z, l = hypot(x, z); if (l > q.r + q.foot && l - q.r > out.d) continue; meet(l - q.r, l ? x / l : 1, l ? z / l : 0, h, q.foot, near); if (near.d < out.d) Object.assign(out, near); }
  if (C.bumps && h < C.top + 3) for (const q of C.bumps) if (q.kick) onKick(q, p, out); else onHill(q, p, out);
  if (C.ceiling - h < out.d) { out.d = C.ceiling - h; out.x = 0; out.y = -1; out.z = 0; }
  return out;
}

// ── putting a court down ──
const before = new WeakMap(), both = (l) => l?.flatMap((q) => [q, { ...q, x: -q.x, z: -q.z, ...(q.kick && { to: q.to + PI }) }]).filter((q, i, a) => !(i % 2) || q.x !== a[i - 1].x || q.z !== a[i - 1].z) || null;
const kick = (q, skirt) => { const R = q.high / (1 - cos(q.tilt)); return { R, long: R * sin(q.tilt), skirt, ...q }; };
// Changes the game's own COURT, HOOP and THROW into this court's, in place, so everything that reads them follows. What a court doesn't say is as in the game's config.js.
// HOOPS gets, for each team, the hoop it shoots at: x, y, z the middle of the opening, wx, wz where it is fixed to the wall, nx, nz the way it faces.
export function lay(id, { COURT: C, HOOP, THROW, RAMPS, HOOPS }) {
  if (!before.has(C)) before.set(C, { C: { ...C }, H: { ...HOOP }, three: THROW.threeLine }); const was = before.get(C), c = COURTS.find((q) => q.id === id) || COURTS[0], { near: spot, ...rim } = c.hoop || {};
  for (const k of ['halfL', 'halfW', 'corner', 'fillet', 'ceiling', 'wall']) C[k] = c[k] ?? was.C[k];
  Object.assign(HOOP, was.H, rim); THROW.threeLine = c.three ?? was.three;
  C.id = c.id; C.art = c.art || null; C.plan = c.outline ? inset(c.outline, C.corner) : null; C.posts = both(c.posts); C.round = [...(C.posts || []), ...(both(c.round) || [])];
  C.bumps = both(c.bumps)?.map((q) => q.kick ? kick({ ...q, dx: cos(q.to), dz: sin(q.to), end: cos(q.to) > 0 ? 0 : 1 }, 3) : q) || null; C.top = max(0, ...(C.bumps || []).map((q) => q.h || q.high));
  // where the hoops hang
  const o = wallAt(C, ...(spot || [C.halfL - 1, 0]), {}), [x, z] = spot || [C.halfL - 1, 0], wx = x - o.x * o.w, wz = z - o.z * o.w; HOOPS.length = 0;
  for (const s of [1, -1]) HOOPS.push({ x: s * (wx + o.x * HOOP.aim), y: HOOP.y, z: s * (wz + o.z * HOOP.aim), wx: s * wx, wz: s * wz, nx: s * o.x, nz: s * o.z });
  for (const h of HOOPS) for (const k in h) h[k] += 0; // no -0
  if (RAMPS) { C.slams.length = 0; HOOPS.forEach((h, end) => { for (const q of c.slams || RAMPS.list) { const a = end ? -q.side : q.side, dx = -h.nx * cos(a) - h.nz * sin(a), dz = -h.nz * cos(a) + h.nx * sin(a), w = q.aside || 0; C.slams.push(kick({ x: h.x - dx * q.from - dz * w, z: h.z - dz * q.from + dx * w, dx, dz, end, ...q }, RAMPS.skirt)); } }); }
  return c;
}
// A free spot at or near (x, z) to put a car down: flat ground, and not against a wall or a post. ramps: others that are in the way as well
export function free(C, x, z, ramps = null) {
  if (C.id === 'home') return { x, z };
  const o = {}, ok = (a, b) => { if (wallAt(C, a, b, o).w < C.fillet + 1 || C.posts?.some((q) => hypot(a - q.x, b - q.z) < q.r + q.foot + 1)) return false; for (let i = 0; i < 9; i++) { const r = i ? 3 : 0, u = a + cos(i * PI / 4) * r, w = b + sin(i * PI / 4) * r; if (floorAt(C, u, w) > 0.02 || ramps?.some((q) => highAt(q, u, w) > 0.02)) return false; } return true; };
  const s = x < 0 ? -1 : 1; for (let r = 0; r < 40; r += 1.5) for (let i = 0; i < (r ? 12 : 1); i++) { const a = (i % 2 ? -1 : 1) * Math.ceil(i / 2) * PI / 6, u = x + s * cos(a) * r, w = z + s * sin(a) * r; if (ok(u, w)) return { x: u, z: w }; } // the same from both ends
  return { x, z };
}

// ── the little map in the court picker ──
export function sketch(c) {
  const C = { ...HOME, slams: [] }, H = { ...RIM }, hoops = []; lay(c.id, { COURT: C, HOOP: H, THROW: { threeLine: 33 }, HOOPS: hoops }); const n = (v) => +v.toFixed(1), path = (l) => l.map(([x, z], i) => `${i ? 'L' : 'M'}${n(x)} ${n(z)}`).join('') + 'Z';
  const shape = path(around(C, 6)), sheet = (q) => q.kick ? path([[-q.long, -1], [0, -1], [0, 1], [-q.long, 1]].map(([u, w]) => [q.x + u * q.dx - w * q.wide / 2 * q.dz, q.z + u * q.dz + w * q.wide / 2 * q.dx])) : '';
  return `<svg viewBox="-92 -58 184 116"><path d="${shape}" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="4"/>` + (C.bumps || []).map((q) => q.kick ? `<path d="${sheet(q)}" fill="currentColor" fill-opacity=".7"/>` : q.rz ? `<ellipse cx="${q.x}" cy="${q.z}" rx="${q.rx}" ry="${q.rz}" fill="currentColor" fill-opacity=".45"/>` : `<path d="M${q.x - q.rx * 0.6} ${-C.halfW}h${q.rx * 1.2}v${C.halfW * 2}h${-q.rx * 1.2}z" fill="currentColor" fill-opacity=".45"/>`).join('')
    + (C.posts || []).map((q) => `<circle cx="${q.x}" cy="${q.z}" r="${q.r + 2}" fill="currentColor"/>`).join('') + hoops.map((h, i) => `<circle cx="${n(h.wx + h.nx * 6)}" cy="${n(h.wz + h.nz * 6)}" r="8" fill="none" stroke="${i ? '#16b8a6' : '#ff3f7d'}" stroke-width="6"/>`).join('') + '</svg>';
}
