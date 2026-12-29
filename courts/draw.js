// Drawing the courts of the rooftop games: what differs from one to the next. The sheet with the courts is roof.js. Used by day (render.js) and by night (night/stage.js).
import * as T from '../vendor/three.min.js';
import { around, highAt, floorAt, wallAt, rise } from './roof.js';
const { sin, cos, PI, min, max, abs, hypot, atan2, round, ceil } = Math;

// The hoops, and the paint below them, are drawn as if they hung in the middle of an end wall of a plain court. This is the turn, and the shift, that takes them to where they really are.
export function place(C, h) {
  const s = h.nx < 0 ? 1 : -1, a = atan2(s * h.nz, -s * h.nx), x = s * C.halfL; // a: the turn, about the upright
  return { a, x: h.wx - cos(a) * x, z: h.wz + sin(a) * x, s, m() { return new T.Matrix4().makeRotationY(a).setPosition(this.x, 0, this.z); }, on(g) { g.translate(this.x, this.z); g.rotate(-a); } }; // m: for three.js. on: for a canvas in court units
}
export const lean = (HOOPS) => { const [a, b] = HOOPS; return atan2(a.z - b.z, a.x - b.x); }; // how the line from hoop to hoop is turned

// The flat part of the floor, with the paint laid over all of it. F: how far in from the wall it ends
export function ground(C) {
  const { halfL: L, halfW: W, corner: R, fillet: F } = C, s = new T.Shape();
  if (C.plan) around(C, 12).forEach(([x, z, a, b], i) => i ? s.lineTo(x - a * F, -(z - b * F)) : s.moveTo(x - a * F, -(z - b * F)));
  else { const l = L - F, w = W - F, c = R - F; s.moveTo(-l + c, -w); s.lineTo(l - c, -w); s.absarc(l - c, -w + c, c, -PI / 2, 0); s.lineTo(l, w - c); s.absarc(l - c, w - c, c, 0, PI / 2); s.lineTo(-l + c, w); s.absarc(-l + c, w - c, c, PI / 2, PI); s.lineTo(-l, -w + c); s.absarc(-l + c, -w + c, c, PI, PI * 1.5); }
  const g = new T.ShapeGeometry(s, 12), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2 * L) + 0.5, p.getY(i) / (2 * W) + 0.5); g.rotateX(-PI / 2); return g;
}
// Where the posts of the wall stand: [x, z, nx, nz]
export function poles(C) {
  const { halfL: L, halfW: W, corner: R } = C, out = around(C, 3);
  if (C.id === 'home') { for (let x = -(L - R) + 10; x < L - R; x += 9.5) out.push([x, W, 0, 1], [x, -W, 0, -1]); for (const z of [-14, 14]) out.push([L, z, 1, 0], [-L, z, -1, 0]); return out; }
  const all = []; let gone = 0; out.forEach((p, i) => { const q = out[i - 1]; if (!q) return all.push(p); const d = hypot(p[0] - q[0], p[1] - q[1]), n = round(d / 9.5); for (let j = 1; j < n; j++) all.push([q[0] + (p[0] - q[0]) * j / n, q[1] + (p[1] - q[1]) * j / n, q[2] + (p[2] - q[2]) * j / n, q[3] + (p[3] - q[3]) * j / n]); if ((gone += d) > 5) { all.push(p); gone = 0; } }); return all;
}
// On a court with an outline of its own, the posts on the side where the camera is step aside (seeThrough in night/stage.js does it on the others). im: the posts, all in one mesh
export function fence(C, im, posts) {
  if (!C.plan) return im; const full = im.instanceMatrix.array.slice(), gone = posts.map(() => 0);
  im.onBeforeRender = (r, s, cam) => { let news = false; const e = cam.matrixWorld.elements; posts.forEach(([x, z, nx, nz], i) => { const hide = (e[12] - x) * nx + (e[14] - z) * nz > -0.3 ? 1 : 0; if (hide === gone[i]) return; news = true; gone[i] = hide; im.instanceMatrix.array.set(hide ? new Float32Array(16) : full.subarray(i * 16, i * 16 + 16), i * 16); }); if (news) im.instanceMatrix.needsUpdate = true; }; return im;
}
// Where people sit: a stand along every straight bit of wall. steps: [x, z, turn, length, row], seats: [x, z, row, side]
export function stands(C, ROWS = 6) {
  const steps = [], seats = [], per = around(C, 8);
  per.forEach((p, i) => { const q = per[i - 1]; if (!q) return; const dx = p[0] - q[0], dz = p[1] - q[1], l = hypot(dx, dz); if (l < 14) return; const nx = p[2] + q[2], nz = p[3] + q[3], n = hypot(nx, nz), a = nx / n, b = nz / n, mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
    for (let row = 0; row < ROWS; row++) { const d = 3.4 + row * 2.4; steps.push([mx + a * d, mz + b * d, -atan2(dz, dx), l + 2, row]); for (let u = -l / 2; u < l / 2; u += 2.05) seats.push([mx + a * d + dx / l * u, mz + b * d + dz / l * u, row, mx + dx / l * u > 0 ? 1 : 0]); } });
  return { steps, seats };
}

// ── what stands on the floor ──
// A sheet that lies on a hill, with the floor's own paint on it. glow: the colour of the lines that show how high it is
function hill(C, q, mat, line) {
  const R = C.fillet, side = (h) => C.halfW - R + Math.sqrt(max(0, R * R - (R - min(h, R)) ** 2)) + 0.05; // how far it goes to the sides: until it meets the curve of the wall
  const w = q.rz || C.halfW, nx = ceil(q.rx * 1.6), nz = ceil(w * (q.rz ? 1.6 : 0.5)), g = new T.PlaneGeometry(q.rx * 2, w * 2, nx, nz).rotateX(-PI / 2), p = g.attributes.position, uv = g.attributes.uv, col = [], G = new T.Group();
  for (let i = 0; i < p.count; i++) { const x = q.x + p.getX(i), z = q.rz ? q.z + p.getZ(i) : p.getZ(i) / w * side(highAt(q, x, 0)), h = highAt(q, x, z), k = 0.86 + 0.5 * h / q.h; p.setXYZ(i, x, h + 0.02, z); uv.setXY(i, x / (2 * C.halfL) + 0.5, 0.5 - z / (2 * C.halfW)); col.push(k, k, k); }
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); const o = new T.Mesh(g, mat); o.receiveShadow = o.castShadow = true; G.add(o);
  const pos = [], idx = [], lay = (pts, wide) => pts.forEach(([x, z, a, b], i) => { for (const s of [-1, 1]) { const u = x + a * s * wide, v = z + b * s * wide; pos.push(u, highAt(q, u, v) + 0.08, v); } if (i) { const n = pos.length / 3; idx.push(n - 4, n - 3, n - 2, n - 2, n - 3, n - 1); } });
  for (const k of [0.12, 0.42, 0.72]) { const r = 1 - k * 0.98; if (q.rz) lay(Array.from({ length: 49 }, (_, i) => { const a = i / 48 * 2 * PI; return [q.x + cos(a) * q.rx * r, q.z + sin(a) * q.rz * r, cos(a), sin(a)]; }), 0.16); else for (const s of [-1, 1]) lay([-1, 1].map((e) => [q.x + s * q.rx * r, e * side(highAt(q, q.x + s * q.rx * r, 0)), 1, 0]), 0.16); }
  const l = new T.BufferGeometry(); l.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); l.setIndex(idx); G.add(new T.Mesh(l, line)); return G;
}
const windows = (dark, lit, share) => { // the front of a tower: rows of windows, some with somebody home
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d'); let r = 5; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; g.fillStyle = dark; g.fillRect(0, 0, 256, 512);
  for (let y = 10; y < 500; y += 32) for (let x = 8; x < 250; x += 32) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x - 1, y - 1, 18, 22); g.fillStyle = rnd() < share ? lit[rnd() * lit.length | 0] : 'rgba(20,26,46,.85)'; g.fillRect(x + 1, y + 1, 14, 18); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
};
const TALL = 36; // of the pillars
function pillar(q, team, look) {
  const G = new T.Group(), foot = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * PI / 2; foot.push(new T.Vector2(q.r + q.foot - sin(a) * q.foot, q.foot - cos(a) * q.foot)); }
  const see = [], mk = (geo, m, y = 0) => { const o = new T.Mesh(geo, m); o.position.y = y; G.add(o); see.push(m); return o; };
  mk(new T.LatheGeometry(foot.map((v) => v), 40), new T.MeshStandardMaterial({ color: look.foot, roughness: 0.6, envMapIntensity: 0.3, side: T.DoubleSide })).receiveShadow = true;
  const map = windows(look.wall, look.lit, look.share), body = mk(new T.CylinderGeometry(q.r, q.r, TALL - q.foot, 40, 1, true), look.night ? new T.MeshBasicMaterial({ map }) : new T.MeshStandardMaterial({ map, roughness: 0.7, envMapIntensity: 0.4 }), (TALL + q.foot) / 2); body.castShadow = true;
  const ring = new T.MeshBasicMaterial({ color: new T.Color(team).multiplyScalar(look.glow), toneMapped: !look.night, fog: false }); for (const y of [q.foot + 0.15, 11, 23]) mk(new T.TorusGeometry(q.r + 0.06, 0.13, 6, 40).rotateX(PI / 2), ring, y);
  mk(new T.CylinderGeometry(q.r + 0.5, q.r + 0.5, 1, 40), new T.MeshLambertMaterial({ color: look.foot }), TALL); G.position.set(q.x, 0, q.z); G.userData = { q, see, k: 1 }; return G;
}
// Puts up the hills and pillars. floor: the floor's material, line: the colour of the lines on a hill, look: { night, glow, foot, wall, lit, share } for the pillars.
// Gives back fade(camera, car): pillars between the two turn to glass. (The ramps are drawn by props.js.)
export function raise(C, scene, TEAMS, floor, line, look) {
  const hills = (C.bumps || []).filter((q) => !q.kick), posts = (C.posts || []).map((q) => pillar(q, TEAMS[q.x > 0 ? 1 : 0].color, look)); let mat = null;
  if (hills.length) { mat = new T.MeshStandardMaterial({ map: floor.map, roughness: 0.75, envMapIntensity: 0.2, vertexColors: true }); const l = new T.MeshBasicMaterial({ color: line, toneMapped: !look.night, side: T.DoubleSide }); for (const q of hills) scene.add(hill(C, q, mat, l)); }
  if (posts.length) scene.add(...posts);
  return { mat, fade(cam, car) { for (const G of posts) { const u = G.userData, { q } = u, dx = car.x - cam.x, dz = car.z - cam.z, l = dx * dx + dz * dz || 1, t = min(1, max(0, ((q.x - cam.x) * dx + (q.z - cam.z) * dz) / l)), near = hypot(cam.x + dx * t - q.x, cam.z + dz * t - q.z), to = t < 0.97 && near < q.r + 1.5 ? 0.22 : 1;
    if (abs(to - u.k) < 0.01) continue; u.k += (to - u.k) * 0.2; if (abs(to - u.k) < 0.02) u.k = to; for (const m of u.see) { const clear = u.k < 0.99; if (m.transparent !== clear) { m.transparent = clear; m.needsUpdate = true; } m.opacity = u.k; } } } };
}
// How much higher the camera at `at` has to be to see over a hill to the car
export function over(C, at, car) { let up = 0; if (C.bumps) for (const t of [0.2, 0.35, 0.5, 0.65, 0.8]) { const h = floorAt(C, car.x + (at.x - car.x) * t, car.z + (at.z - car.z) * t); if (h > 0) up = max(up, (h + 1.4 - car.y - (at.y - car.y) * t) / t); } return up; }

// ── ramps ──
const boards = (k) => { // plywood by day, painted steel at night
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d'); g.fillStyle = k.ply || '#c98f52'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { g.fillStyle = i % 2 ? 'rgba(60,30,10,.07)' : 'rgba(255,235,200,.07)'; g.fillRect(0, Math.random() * 256, 256, 1 + Math.random() * 2); }
  g.fillStyle = 'rgba(30,15,5,.4)'; g.fillRect(0, 0, 256, 3); g.fillRect(0, 0, 3, 256); for (const x of [14, 242]) for (const y of [14, 128, 242]) { g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t;
};
// a sheet that lies on a ramp. rows: lists of [u, w], all as long
const sheet = (r, rows, lift = 0) => {
  const pos = [], uv = [], idx = [], n = rows[0].length;
  rows.forEach((row, i) => row.forEach(([u, w], j) => { pos.push(r.x + u * r.dx - w * r.dz, max(rise(r, u, w), 0) + lift, r.z + u * r.dz + w * r.dx); uv.push(w / 6, u / 6); if (i && j) { const a = i * n + j; idx.push(a, a - n, a - 1, a - 1, a - n, a - n - 1); } }));
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
};
const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
// Puts up ramps with arrows that run up them. hot: how brightly the lines shine. Gives back the arrows of each end, to light them
export function ramped(scene, list, k, TEAMS, hot) {
  const arrows = [[], []];
  const m = new T.MeshStandardMaterial({ map: boards(k), roughness: 0.7, side: T.DoubleSide, envMapIntensity: 0.4 });
  for (const r of list) {
    const W = r.wide / 2, us = [...span(-r.long, 0, 14), ...span(0, r.down, 5).slice(1)], ws = [...span(-W - r.skirt, -W, 3), ...span(-W, W, 4).slice(1), ...span(W, W + r.skirt, 3).slice(1)];
    const top = new T.Mesh(sheet(r, us.map((u) => ws.map((w) => [u, w])), 0.02), m); top.castShadow = top.receiveShadow = true; scene.add(top);
    const c = new T.Color(TEAMS[r.end].color).multiplyScalar(hot), line = new T.MeshBasicMaterial({ color: c, side: T.DoubleSide, toneMapped: false }), lay = (rows, mat) => scene.add(new T.Mesh(sheet(r, rows, 0.09), mat));
    lay([-0.55, 0].map((u) => ws.map((w) => [u, w])), line); for (const q of [-1, 1]) lay(span(-r.long, 0, 12).map((u) => [[u, q * (W - 0.35)], [u, q * W]]), line); // the edge you fly off, and both sides
    for (let i = 0; i < 4; i++) { // arrows that run up it
      const u0 = -r.long + 1.6 + i * (r.long - 3.4) / 3.4, q = arrows[r.end][i] ||= new T.MeshBasicMaterial({ color: c.clone(), side: T.DoubleSide, transparent: true, toneMapped: false }); q.userData.c = c;
      const w = min(3.4, W - 1.4); lay(span(-w, w, 12).map((x) => { const u = u0 - abs(x) * 0.55 + 1; return [[u, x], [u + 0.95, x]]; }), q);
    }
  }
  return arrows;
}

// ── the paint that tells one court from another ──
// g: a canvas in court units, 0, 0 in the middle. ink: { line, teams: [css, css], k: how strong }. It goes under the lines
const ART = {
  lanes(g, C, { line, teams }) { // a runway down each side
    for (const s of [-1, 1]) { g.save(); g.scale(s, s); g.fillStyle = teams[1]; g.globalAlpha *= 0.55; g.fillRect(-C.halfL, 17.5, C.halfL * 2, 19); g.globalAlpha /= 0.55; g.fillStyle = line; for (let x = -C.halfL + 6; x < C.halfL; x += 13) { g.beginPath(); g.moveTo(x, 20); g.lineTo(x + 4, 27); g.lineTo(x, 34); g.lineTo(x + 3, 34); g.lineTo(x + 7, 27); g.lineTo(x + 3, 20); g.fill(); } g.restore(); }
  },
  squares(g, C, { line, teams }) { for (let i = 5; i > 0; i--) { g.fillStyle = i % 2 ? teams[0] : teams[1]; g.globalAlpha *= 0.8; g.fillRect(-i * 10, -i * 6.4, i * 20, i * 12.8); g.strokeStyle = line; g.lineWidth = 0.35; g.strokeRect(-i * 10, -i * 6.4, i * 20, i * 12.8); g.globalAlpha /= 0.8; } },
  band(g, C, { line, teams }, HOOPS) { // from one hoop straight to the other
    g.save(); g.rotate(lean(HOOPS)); for (const [w, c, a] of [[15, teams[1], 0.7], [10, line, 0.5], [5, teams[0], 0.9]]) { g.globalAlpha *= a; g.fillStyle = c; g.fillRect(-120, -w / 2 - 3, 240, w); g.globalAlpha /= a; } g.restore();
  },
  fans(g, C, { teams }, HOOPS) { HOOPS.forEach((h, i) => { g.fillStyle = teams[1 - i]; const a = atan2(h.nz, h.nx); for (let j = -6; j < 6; j += 2) { g.beginPath(); g.moveTo(h.wx, h.wz); g.arc(h.wx, h.wz, 62, a + j * 0.13, a + (j + 1) * 0.13); g.fill(); } }); },
  arrows(g, C, { line, teams }) { for (const q of C.bumps) { g.save(); g.translate(q.x, q.z); g.rotate(q.to); g.fillStyle = teams[q.end ? 0 : 1]; for (let i = 0; i < 5; i++) { const x = -q.long - 6 - i * 8; g.globalAlpha *= 0.85; g.beginPath(); g.moveTo(x, 0); g.lineTo(x - 6, -8); g.lineTo(x - 11, -8); g.lineTo(x - 5, 0); g.lineTo(x - 11, 8); g.lineTo(x - 6, 8); g.fill(); } g.restore(); } },
  stripes(g, C, { line, teams }) { // hazard stripes up both sides of the hill
    const { rx } = C.bumps[0]; for (const s of [-1, 1]) { g.save(); g.beginPath(); g.rect(s > 0 ? 3 : -rx, -C.halfW, rx - 3, C.halfW * 2); g.clip(); g.fillStyle = teams[s > 0 ? 1 : 0]; g.fillRect(-rx, -C.halfW, rx * 2, C.halfW * 2); g.fillStyle = line; for (let z = -C.halfW - 20; z < C.halfW + 20; z += 9) { g.beginPath(); g.moveTo(0, z); g.lineTo(s * rx, z + rx); g.lineTo(s * rx, z + rx + 4.5); g.lineTo(0, z + 4.5); g.fill(); } g.restore(); }
  },
  rings(g, C, { line, teams }) { const W = C.halfW, D = C.halfL - W; for (let i = 0; i < 5; i++) { const r = W - 12 - i * 6.5; g.beginPath(); g.arc(D, 0, r, -PI / 2, PI / 2); g.arc(-D, 0, r, PI / 2, PI * 1.5); g.closePath(); g.lineWidth = i % 2 ? 1 : 3.4; g.strokeStyle = i % 2 ? line : teams[(i / 2 | 0) % 2]; g.stroke(); } },
  targets(g, C, { line, teams }) { for (const q of C.posts) for (let i = 4; i > 0; i--) { g.fillStyle = i % 2 ? line : teams[q.x > 0 ? 1 : 0]; g.beginPath(); g.arc(q.x, q.z, q.r + q.foot + i * 2.4, 0, 7); g.fill(); } },
  wedge(g, C, { line, teams }) { for (const s of [-1, 1]) for (let i = 3; i > 0; i--) { g.fillStyle = i === 2 ? line : teams[s > 0 ? 1 : 0]; g.globalAlpha *= i === 2 ? 0.5 : 0.8; g.beginPath(); g.moveTo(0, 0); g.lineTo(s * i * 22, -i * 15); g.lineTo(s * i * 22, i * 15); g.fill(); g.globalAlpha /= i === 2 ? 0.5 : 0.8; } },
  slashes(g, C, { line, teams }) { g.save(); g.transform(1, 0, 30 / 84, 1, 0, 0); for (let i = -4; i < 4; i++) { g.fillStyle = i % 2 ? teams[i < 0 ? 0 : 1] : line; g.globalAlpha *= i % 2 ? 1 : 0.5; g.fillRect(i * 16 + 4, -C.halfW, 8, C.halfW * 2); g.globalAlpha /= i % 2 ? 1 : 0.5; } g.restore(); },
};
export function art(g, C, HOOPS, ink) { if (!C.art) return; g.save(); g.globalAlpha = ink.k; ART[C.art](g, C, ink, HOOPS); g.restore(); }
export const scale = (C) => C.halfL > 80 ? 15 : 20; // dots of paint to a unit of floor. A phone can only take a picture so big
export { around, wallAt };
