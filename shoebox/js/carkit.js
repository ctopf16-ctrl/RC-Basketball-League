// What every car is made with: welding, bodywork, paint that mirrors a neon street, light on the ground, fire, and how a car moves.
// The cars themselves are models: coupe.js (Night Court), wedge.js (Block Party) and ../../junkyard/js/truck.js. A model is
//   { name,                                 used to keep its shapes between matches
//     wheels: [[x, z, radius, width], …],   front pair, then back pair. z is how far out the middle of the tyre sits
//     build(w, col, t, num),                welds the body. w: a Weld, col: this car's paint, t: its team, num: its race number
//     wheel(w, t, front),                   welds one wheel of radius 1 and width 1, axle along z. +z is the outside on both sides of the car
//     tail: [[x, y, z, size, 0 or 1], …],   where fire comes out, both sides. 1 = off a wheel, 0 = an exhaust, which also spits when it zips
//     glow: [half length, half width],      the light under it, in court units
//     lamps: [x, z],                        where the headlamp beams start, in the car's own units
//     gear }                                what carries the ball: { make(o, add, t), pose(o, c, i, s) }. popper() is the usual one
// Everything is in the car's own units: x forward, y up, and the whole car is drawn 1.34 times bigger. The body's sides are z = +-.
import * as T from '../../vendor/three.min.js';
import { SHOT, ZIP, BALL } from './config.js';
import { clamp } from './sim.js';
import { hot } from './kit.js';
import { cv, tex } from './stage.js';
const { sin, cos, PI, max, min, abs, exp, sign, atan2, hypot, ceil } = Math;
export const BIG = 1.34, R = BALL.radius / BIG; // R: the ball, in the car's own units
export const CREAM = 0xfff0d4, DARK = 0x14161f, SEAT = 0x22242f, STEEL = 0xe4e9f2, WHITE = hot(0xfff8ea, 1.3);
// how a surface looks: [roughness, how much of the street it mirrors, glow, 1 = a brake light]
export const PAINT = [0.34, 0.42, 0, 0], CHROME = [0.25, 1, 0, 0], RUBBER = [0.8, 0.04, 0, 0], GLASS = [0.2, 0.75, 0, 0], FLAT = [0.7, 0.08, 0, 0], shine = (k) => [0.5, 0, k, 0], BRAKE = [0.5, 0, 1, 1];

// ── welding ──
const M = new T.Matrix4(), E = new T.Euler(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(), V = new T.Vector3(), C = new T.Color(), N3 = new T.Matrix3(), UP = new T.Vector3(0, 1, 0);
const store = {}; export const once = (k, f) => store[k] || (store[k] = f()), loose = (g) => (g.index ? g.toNonIndexed() : g);
const cube = () => once('cube', () => loose(new T.BoxGeometry(1, 1, 1))), tube = (n, top = 1, open = false) => once(`tube${n}.${top}.${open}`, () => loose(new T.CylinderGeometry(top, 1, 1, n, 1, open))), dome = () => once('dome', () => loose(new T.IcosahedronGeometry(1, 2)));
export class Weld {
  constructor() { this.p = []; this.n = []; this.c = []; this.f = []; }
  put(g, color, fin, size = [1, 1, 1], at = [0, 0, 0], turn = [0, 0, 0]) {
    g = loose(g); M.compose(P.set(...at), Q.setFromEuler(E.set(...turn)), S.set(...size)); N3.getNormalMatrix(M); const p = g.attributes.position, n = g.attributes.normal; C.set(color);
    for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i).applyMatrix4(M); this.p.push(V.x, V.y, V.z); V.fromBufferAttribute(n, i).applyMatrix3(N3).normalize(); this.n.push(V.x, V.y, V.z); this.c.push(C.r, C.g, C.b); this.f.push(...fin); } return this;
  }
  box(color, fin, size, at, turn) { return this.put(cube(), color, fin, size, at, turn); }
  can(color, fin, r, h, at, turn, n = 12, top = 1) { return this.put(tube(n, top), color, fin, [r, h, r], at, turn); }
  ball(color, fin, r, at) { return this.put(dome(), color, fin, Array.isArray(r) ? r : [r, r, r], at); }
  bar(color, fin, a, b, r = 0.06, n = 6, top = 1) { V.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const l = V.length(), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(UP, V.divideScalar(l))); return this.put(tube(n, top), color, fin, [r, l, r], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [e.x, e.y, e.z]); }
  // A smooth body through cross-sections along x: [x, bottom, top, half width, squareness 2 to 8]. z: its middle line
  hull(color, fin, cuts, { z = 0, n = 16, sub = 2 } = {}) {
    const row = [], K = cuts.length, at = (i, j) => cuts[clamp(i, 0, K - 1)][j] ?? 3, cr = (a, b, c, d, t) => b + (t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))) / 2; for (let i = 0; i < K - 1; i++) for (let s = 0; s < sub + (i === K - 2); s++) row.push([0, 1, 2, 3, 4].map((j) => cr(at(i - 1, j), at(i, j), at(i + 1, j), at(i + 2, j), s / sub)));
    const pos = [], ix = []; for (const [x, lo, hi, w, sq] of row) for (let j = 0; j < n; j++) { const a = j / n * PI * 2, u = cos(a), v = sin(a), e = 2 / max(2, sq); pos.push(x, (lo + hi) / 2 + (hi - lo) / 2 * sign(v) * abs(v) ** e, z + w * sign(u) * abs(u) ** e); }
    for (let i = 0; i < row.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n, c = a + n, d = b + n; ix.push(a, c, b, b, c, d); }
    for (const [i, flip] of [[0, false], [row.length - 1, true]]) { const o = pos.length / 3, [x, lo, hi] = row[i]; pos.push(x + (flip ? -1 : 1) * 0.04 * sign(cuts[0][0] - cuts[1][0]), (lo + hi) / 2, z); for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; flip ? ix.push(a, o, b) : ix.push(a, b, o); } }
    if (cuts[0][0] < cuts[1][0]) for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
    for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return this.put(g, color, fin);
  }
  // Bodywork. rows: [x, [[y, z], …]] from one end to the other, each a half cross-section from the sill (low, outside) round to the middle of the top, every row
  // with the same number of points. The other half is mirrored, and the rows are joined by smooth curves along the car (straight: true for flat panels).
  //   crease: point numbers where the metal folds, so the light breaks there. The rest is rounded
  //   arches: [[x, y, r], …] round openings cut in the sides for the wheels in the first `side` strips (put a dark box inside), with a rolled lip: [colour, finish, thickness]
  //   lines: x positions where a colour changes, so the edge there is clean
  //   skin: (k, x, y, z) => [colour, finish] for the strip between points k and k + 1, so windows, stripes and two-tone are part of the same skin
  body(rows, { skin, crease = [], arches = [], step = 0.09, straight = false, caps = true, lip = null, split = 0.13, side = 3, lines = [] } = {}) {
    const n = rows[0][1].length, xs = []; for (let i = 0; i < rows.length - 1; i++) { const a = rows[i][0], b = rows[i + 1][0], k = max(1, ceil(abs(b - a) / step)); for (let j = 0; j < k; j++) xs.push([i, j / k]); } xs.push([rows.length - 2, 1]); for (const x of lines) for (let i = 0; i < rows.length - 1; i++) { const t = (x - rows[i][0]) / (rows[i + 1][0] - rows[i][0]); if (t <= 0 || t >= 1) continue; const at = xs.findIndex(([a, b]) => a > i || (a === i && b >= t)), near = [at, at - 1].find((q) => xs[q][0] === i && xs[q][1] > 0 && xs[q][1] < 1 && abs(xs[q][1] - t) * abs(rows[i + 1][0] - rows[i][0]) < step * 0.5); if (near !== undefined) xs[near][1] = t; else if (xs[at][0] !== i || xs[at][1] !== t) xs.splice(at, 0, [i, t]); break; }
    const cr = (i, t, f) => { const K = rows.length - 1, g = (j) => f(rows[clamp(j, 0, K)]); if (straight) return g(i) + (g(i + 1) - g(i)) * t; const h = (j) => { if (j <= 0 || j >= K) { const q = j <= 0 ? 0 : K - 1; return (g(q + 1) - g(q)) / (rows[q + 1][0] - rows[q][0]); } const a = (g(j) - g(j - 1)) / (rows[j][0] - rows[j - 1][0]), b = (g(j + 1) - g(j)) / (rows[j + 1][0] - rows[j][0]); return a * b <= 0 ? 0 : 2 * a * b / (a + b); }, d = rows[i + 1][0] - rows[i][0], t2 = t * t, t3 = t2 * t; return g(i) * (2 * t3 - 3 * t2 + 1) + h(i) * d * (t3 - 2 * t2 + t) + g(i + 1) * (3 * t2 - 2 * t3) + h(i + 1) * d * (t3 - t2); }; // never bulges past the rows
    const cols = []; for (let k = 0; k < n - 1; k++) { let l = 0; for (const q of rows) l = max(l, hypot(q[1][k + 1][0] - q[1][k][0], q[1][k + 1][1] - q[1][k][1])); const m = max(1, min(12, Math.round(l / split))); for (let j = 0; j < m; j++) cols.push([k, j / m]); } cols.push([n - 1, 0]);
    const G = xs.map(([i, t]) => { const x = rows[i][0] + (rows[i + 1][0] - rows[i][0]) * t, P2 = Array.from({ length: n }, (_, k) => [cr(i, t, (q) => q[1][k][0]), cr(i, t, (q) => q[1][k][1])]); return cols.map(([k, u]) => { const a = P2[k], b = P2[min(n - 1, k + 1)]; return [x, a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; }); });
    // smooth normals, strip by strip between the creases
    const X = xs.length, Y = cols.length, strip = cols.map(([k]) => crease.filter((c) => c <= k).length), N = [0, 1].map(() => G.map((r) => r.map(() => [0, 0, 0]))), dir = sign(rows.at(-1)[0] - rows[0][0]), tri = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; }, edge = (j) => j < Y - 1 && j > 0 && strip[j] !== strip[j - 1];
    for (let i = 0; i < X - 1; i++) for (let j = 0; j < Y - 1; j++) for (const [p, q, s] of [[[i, j], [i + 1, j], [i + 1, j + 1]], [[i, j], [i + 1, j + 1], [i, j + 1]]]) { const f = tri(G[p[0]][p[1]], G[q[0]][q[1]], G[s[0]][s[1]]); for (const [a, b] of [p, q, s]) { const t = N[b === j ? 1 : 0][a][b]; for (let k = 0; k < 3; k++) t[k] += f[k] * dir; } }
    for (let i = 0; i < X; i++) for (let j = 0; j < Y; j++) { const a = N[0][i][j], b = N[1][i][j]; if (!edge(j)) for (let k = 0; k < 3; k++) a[k] = b[k] = a[k] + b[k]; if (j === Y - 1 && abs(G[i][j][2]) < 1e-3) a[2] = b[2] = 0; for (const v of [a, b]) { const l = hypot(...v) || 1; for (let k = 0; k < 3; k++) v[k] /= l; } }
    // the wheel openings: points near the edge move onto it, whatever is still inside goes
    const inside = G.map((r) => r.map(([x, y, z], j) => arches.some(([ax, ay, ar]) => cols[j][0] < side && hypot(x - ax, y - ay) < ar))), gone = inside.map((r, i) => r.map((v, j) => v && [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].every(([a, b]) => { const q = inside[i + a]?.[j + b]; return q === undefined ? true : q; })));
    for (let i = 0; i < X; i++) for (let j = 0; j < Y; j++) if (inside[i][j] && !gone[i][j]) { const v = G[i][j], a = arches.find(([ax, ay, ar]) => hypot(v[0] - ax, v[1] - ay) < ar), d = hypot(v[0] - a[0], v[1] - a[1]) || 1; v[0] = a[0] + (v[0] - a[0]) / d * a[2]; v[1] = a[1] + (v[1] - a[1]) / d * a[2]; }
    const emit = (p, nrm, c, f, s) => { this.p.push(p[0], p[1], p[2] * s); this.n.push(nrm[0], nrm[1], nrm[2] * s); C.set(c); this.c.push(C.r, C.g, C.b); this.f.push(...f); };
    for (let i = 0; i < X - 1; i++) for (let j = 0; j < Y - 1; j++) for (const T3 of [[[i, j, 1], [i + 1, j, 1], [i + 1, j + 1, 0]], [[i, j, 1], [i + 1, j + 1, 0], [i, j + 1, 0]]]) { if (T3.some(([a, b]) => gone[a][b])) continue; const m = [0, 1, 2].map((k) => T3.reduce((q, [a, b]) => q + G[a][b][k] / 3, 0)); if (arches.some(([ax, ay, ar]) => cols[j][0] < side && hypot(m[0] - ax, m[1] - ay) < ar * 0.985)) continue; const q = [0, 1, 2].map((k) => (G[i][j][k] + G[i + 1][j][k] + G[i][j + 1][k] + G[i + 1][j + 1][k]) / 4), [c, f] = skin(cols[j][0], ...q); for (const s of [1, -1]) for (const [a, b, e] of (dir * s > 0 ? T3 : [...T3].reverse())) emit(G[a][b], N[e][a][b], c, f, s); }
    if (caps) for (const [i, k] of [[0, -dir], [X - 1, dir]]) { const r = G[i], y = (r[0][1] + r[Y - 1][1]) / 2, mid = [r[0][0], y, 0]; for (let j = 0; j < Y - 1; j++) { const [c, f] = skin(-1, r[0][0], r[j][1], r[j][2]); for (const s of [1, -1]) for (const v of (k * s > 0 ? [mid, r[j + 1], r[j]] : [mid, r[j], r[j + 1]])) emit(v, [k, 0, 0], c, f, s); } }
    if (lip) for (const [ax, ay, ar] of arches) { const pts = []; for (let q = 0; q <= 18; q++) { const a = PI * (q / 18), x = ax + cos(a) * ar, y = ay + sin(a) * ar; let z = 0; for (const r of G) for (const v of r) if (hypot(v[0] - x, v[1] - y) < 0.11) z = max(z, v[2]); pts.push([x, y, z || pts.at(-1)?.[2] || 0.9]); } both((s) => { for (let q = 1; q < pts.length; q++) { const [a, b] = [pts[q - 1], pts[q]]; this.bar(lip[0], lip[1], [a[0], a[1], a[2] * s], [b[0], b[1], b[2] * s], lip[2] || 0.03, 5); } }); }
    return this;
  }
  flat(color, fin, pts, at, turn, holes = [], k = 1) { const s = new T.Shape(pts.map(([x, y]) => new T.Vector2(x * k, y * k))); for (const h of holes) s.holes.push(new T.Path(h.map(([x, y]) => new T.Vector2(x * k, y * k)))); return this.put(new T.ShapeGeometry(s), color, fin, undefined, at, turn); }
  geo() { const g = new T.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['fin', this.f, 4]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n)); return g; }
}
export const both = (f) => { f(1); f(-1); };

// ── paint ──
// Ordinary lit paint, plus a made-up street of neon for it to mirror. brake: how bright the tail lights are
const wrapFin = (s) => {
  s.uniforms.brake = s.brake; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 fin; varying vec4 vFin;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFin = fin;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    varying vec4 vFin; uniform float brake;
    vec3 street(vec3 r) { float a = atan(r.z, r.x), h = r.y; vec3 c = mix(vec3(.16, .13, .2), vec3(.34, .42, .72), smoothstep(-.3, .9, h));
      c += mix(vec3(1.5, .42, .3), vec3(.2, .95, 1.1), .5 + .5 * sin(a * 2. + .6)) * (.55 + .45 * sin(a * 11.)) * exp(-pow((h - .16) / .15, 2.)) * .9;
      c += vec3(1.5, 1.3, 1.05) * smoothstep(.09, .03, abs(h - .66 - .07 * sin(a * 2.))) + vec3(.7, .75, 1.) * smoothstep(.05, .02, abs(h - .9)) * .6; return c; }`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFin.x;')
    .replace('#include <opaque_fragment>', `{ vec3 e = normalize(vViewPosition); float f = pow(1. - clamp(dot(e, normal), 0., 1.), 3.), k = vFin.y; vec3 m = street(inverseTransformDirection(reflect(-e, normal), viewMatrix));
      outgoingLight = mix(outgoingLight * 1.12 + vColor.rgb * .2 * step(.4, k), outgoingLight * .5, smoothstep(.8, 1., k)) + m * mix(vec3(1.), vColor.rgb, smoothstep(.6, 1., k)) * k * mix(.45 + .55 * f, 1., smoothstep(.6, 1., k)); outgoingLight = mix(outgoingLight, vColor.rgb * vFin.z * mix(1., brake, vFin.w), step(.001, vFin.z)); }
    #include <opaque_fragment>`);
};
export const paint = (key) => once('paint' + key, () => { const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), brake = { value: 1.2 }; m.userData.brake = brake; m.onBeforeCompile = (s) => { s.brake = brake; wrapFin(s); }; m.customProgramCacheKey = () => 'shoebox car'; return m; });

// ── race numbers, 6 wide and 10 high ──
export const DIGIT = {
  1: [[[0.6, 7.4], [2.4, 10], [4.3, 10], [4.3, 2], [5.7, 2], [5.7, 0], [0.5, 0], [0.5, 2], [1.9, 2], [1.9, 7.4]]], 2: [[[0, 0], [6, 0], [6, 2.1], [2.9, 2.1], [6, 5.2], [6, 8.5], [4.5, 10], [1.5, 10], [0, 8.5], [0, 6.7], [2.2, 6.7], [2.2, 7.9], [3.8, 7.9], [3.8, 6], [0, 2.3]]],
  3: [[[0, 1.5], [1.5, 0], [4.5, 0], [6, 1.5], [6, 4.1], [5.1, 5], [6, 5.9], [6, 8.5], [4.5, 10], [1.5, 10], [0, 8.5], [0, 7], [2.2, 7], [2.2, 7.9], [3.8, 7.9], [3.8, 6], [2.2, 6], [2.2, 4], [3.8, 4], [3.8, 2.1], [2.2, 2.1], [2.2, 3], [0, 3]]], 7: [[[0, 10], [6, 10], [6, 7.6], [3.5, 0], [1, 0], [3.5, 7.8], [2.1, 7.8], [2.1, 6.9], [0, 6.9]]],
  8: [[[1.5, 0], [4.5, 0], [6, 1.5], [6, 4.1], [5.1, 5], [6, 5.9], [6, 8.5], [4.5, 10], [1.5, 10], [0, 8.5], [0, 5.9], [0.9, 5], [0, 4.1], [0, 1.5]], [[2.2, 2.1], [3.8, 2.1], [3.8, 4], [2.2, 4]], [[2.2, 6], [3.8, 6], [3.8, 7.9], [2.2, 7.9]]],
};
export const number = (w, d, color, [x, y, z], h) => { const [o, ...holes] = DIGIT[d].map((l) => l.map(([a, b]) => [a - 3, b - 5])); w.flat(color, FLAT, o, [x, y, z], [-PI / 2, 0, 0], holes, h / 10); }; // reads from the car's right-hand side
export const disc = (w, r, at, tilt = 0) => w.flat(CREAM, PAINT, Array.from({ length: 28 }, (_, i) => [cos(i / 14 * PI) * r, sin(i / 14 * PI) * r]), at, [-PI / 2, tilt, 0]);
export const lamp = (w, [x, y, z], r, color, fin, dir = 1) => { w.can(STEEL, CHROME, r * 1.35, 0.14, [x - dir * 0.05, y, z], [0, 0, -dir * PI / 2], 14); w.can(color, fin, r, 0.05, [x + dir * 0.04, y, z], [0, 0, -dir * PI / 2], 14); };

// ── light on the ground, fire and speed ──
function floorLight(t, { glow: [hl, hw] = [3.6, 2.2], lamps: [lx, lz] = [2.1, 0.8] }) { // seen from above: the glow under the car, two short beams and the red behind it. 20 by 12, the car's middle 6 along
  const k = 16, [c, g] = cv(20 * k, 12 * k), X = 6 * k, Y = 6 * k, col = new T.Color(t.color).getStyle(), a = (s, o) => s.replace('rgb(', 'rgba(').replace(')', `,${o})`); g.fillStyle = '#000'; g.fillRect(0, 0, 20 * k, 12 * k); g.globalCompositeOperation = 'lighter';
  for (const s of [-1, 1]) { g.save(); g.translate(X + lx * BIG * k, Y + s * lz * BIG * k); g.rotate(s * 0.06); const f = g.createRadialGradient(0, 0, 0, 0, 0, 8 * k); f.addColorStop(0, 'rgba(255,226,170,.55)'); f.addColorStop(0.35, 'rgba(255,214,150,.22)'); f.addColorStop(1, 'rgba(255,200,130,0)'); g.filter = 'blur(5px)'; g.fillStyle = f; g.beginPath(); g.moveTo(0, -3); g.lineTo(8 * k, -2.1 * k); g.lineTo(8 * k, 2.1 * k); g.lineTo(0, 3); g.fill(); g.restore(); }
  const L2 = (hl + 1.5) * k, W2 = (hw + 1.5) * k; g.save(); g.translate(X, Y); g.filter = `blur(${0.55 * k}px)`; g.fillStyle = a(col, 0.8); g.beginPath(); g.roundRect(-(hl + 0.35) * k, -(hw + 0.35) * k, (hl + 0.35) * 2 * k, (hw + 0.35) * 2 * k, 1.1 * k); g.fill(); g.restore();
  g.save(); g.translate(X - (hl + 0.4) * k, Y); g.scale(0.7, 1); const r = g.createRadialGradient(0, 0, 0, 0, 0, 2 * k); r.addColorStop(0, 'rgba(255,30,10,.45)'); r.addColorStop(1, 'rgba(255,30,10,0)'); g.fillStyle = r; g.fillRect(-3 * k, -3 * k, 6 * k, 6 * k); g.restore(); return tex(c);
}
const seen = { transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, side: T.DoubleSide };
function jets(tail) { // each flame is three thin cards crossed along its length. at: where it starts, way: which way the card faces, along: how far down it, across: -1 to 1
  const p = [], way = [], uv = [], n = 7; for (const [x, y, z, size, wheel] of tail) both((s) => { for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) { const a = k / 3 * PI, q = [[i, -1], [i + 1, -1], [i + 1, 1], [i, -1], [i + 1, 1], [i, 1]]; for (const [u, v] of q) { p.push(x, y, z * s); way.push(cos(a), sin(a), size, wheel); uv.push(u / n, v); } } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('way', new T.Float32BufferAttribute(way, 4)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); return g;
}
const fire = (key, t) => once('fire' + key, () => new T.ShaderMaterial({ ...seen, uniforms: { t: { value: 0 }, wind: { value: 0 }, lit: { value: 0 }, jet: { value: 0 }, tint: { value: new T.Color(t.color) } },
  vertexShader: `attribute vec4 way; uniform float t, wind, lit, jet; varying vec2 q; varying float seed, blast; void main() { q = uv; seed = position.z * 7. + position.x * 3.; blast = (1. - way.w) * jet;
    float s = uv.x, on = max(lit, blast), len = way.z * on * mix(2.2, 3.1, wind) * (1. + .18 * sin(t * 19. + seed)) * (1. + blast * .7); float back = mix(.35, 1.5, max(wind, blast)), rise = mix(1.05, .32, max(wind, blast)) * (1. + s * .5); vec3 dir = normalize(vec3(-back, rise, 0.)), a = vec3(0., 0., 1.), b = vec3(dir.y, -dir.x, 0.);
    vec3 p = position + dir * s * len + (a * way.x + b * way.y) * uv.y * way.z * on * mix(.62, .4, blast); p.z += sin(t * 11. + s * 5. + seed) * s * .16; p.y += sin(t * 14. + s * 6. + seed) * s * .12; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
  fragmentShader: `precision highp float; varying vec2 q; varying float seed, blast; uniform float t; uniform vec3 tint; float h(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.55); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
    void main() { float s = q.x, w = n(vec2(s * 4. - t * 7. + seed, q.y * 1.6 + seed)) * .65 + n(vec2(s * 9. - t * 12., q.y * 3.5 + seed)) * .35; float edge = mix(.42, 1., smoothstep(0., .22, s)) * pow(1. - s, .75) * (.45 + w * .9); float d = 1. - abs(q.y) / max(edge, .001); float a = smoothstep(0., .55, d) * smoothstep(1., .75, s); float heat = clamp(d * 1.15 - s * .75 + w * .35, 0., 1.);
      vec3 c = mix(mix(vec3(1.5, .1, .03), tint * 1.3, .25 + .35 * s), vec3(2.1, .5, .04), smoothstep(.05, .45, heat)); c = mix(c, vec3(2.6, 1.35, .3), smoothstep(.55, 1., heat)); c = mix(c, tint * 1.6 + vec3(.9) * heat, blast * .45); gl_FragColor = vec4(c * a * .5, 1.); }` }));
function speedLines(t) { // thin wedges that fade out behind, white at the car and its own colour after
  const p = [], c = [], a = hot(t.color, 1.9).add(hot(0xfff4dc, 0.5)), b = hot(t.color, 1.2); for (const [y, z, w, l] of [[0.5, -1.75, 0.2, 7.5], [0.5, 1.75, 0.2, 7.5], [1.5, -1.5, 0.16, 9], [1.5, 1.5, 0.16, 9], [2.1, -0.55, 0.12, 6], [2.1, 0.55, 0.12, 6]]) for (const up of [0, 1]) { const u = up ? [w, 0] : [0, w], x = -2.4, m = x - l * 0.35, e = x - l, v = (X, k, C, f) => { p.push(X, y + u[0] * k, z + u[1] * k); c.push(C.r * f, C.g * f, C.b * f); }; for (const s of [-1, 1]) { v(x, 0, a, 0.2); v(m, s, b, 0); v(m, 0, a, 1); v(m, 0, a, 1); v(m, s, b, 0); v(e, 0, b, 0); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g;
}
function ringShape() { const w = new Weld(); for (let i = 0; i < 4; i++) w.put(new T.RingGeometry(3.3, 3.6, 12, 1, i * PI / 2, PI / 2 - 0.3).rotateX(-PI / 2), 0xffffff, FLAT); return w.geo(); }

const ORDER = 'YZX', FLING = 0.3;
export function makeCar(stage, team, slot, human) {
  const t = stage.teams[team], model = stage.setting.car, kind = model.name, num = human ? 1 : slot + 2 + team * 5, key = `${kind}.${team}.${slot}`, skin = paint(key);
  const root = new T.Group(), tip = new T.Group(), body = new T.Group(), arm = new T.Group(), low = new T.Group(); root.add(tip, low); tip.add(body, arm); tip.scale.setScalar(BIG); stage.scene.add(root);
  const add = (g, m, p, cast = true) => { const o = new T.Mesh(g, m); o.castShadow = cast; p.add(o); return o; };
  add(once(`body${key}.${num}`, () => { const w = new Weld(); model.build(w, slot ? t.light : t.css, t, num); return w.geo(); }), skin, body);
  const wheels = [0, 1].map((back) => { const q = new T.InstancedMesh(once(`wheel${kind}.${team}.${back}`, () => { const w = new Weld(); model.wheel(w, t, !back); return w.geo(); }), skin, 2); q.castShadow = true; q.frustumCulled = false; tip.add(q); return q; });
  const o = { model, root, tip, body, wheels, arm, low, skin, turn: 0, sp: 0, acc: 0, brk: 0, air: 0, lit: 0, steer: 0, roll: 0, sag: 0, wind: 0 }; model.gear.make(o, add, t);
  const light = o.light = add(once('ground' + kind, () => new T.PlaneGeometry(20, 12).rotateX(-PI / 2).translate(4, 0.09, 0)), once('light' + key, () => new T.MeshBasicMaterial({ map: once('lightmap' + kind + team, () => floorLight(t, model)), ...seen })), low, false); light.renderOrder = 1;
  if (human) root.userData.ring = add(once('ring', ringShape), once('ringpaint', () => new T.MeshBasicMaterial({ color: hot(0xfff0cc, 1.25), toneMapped: false })), low, false), root.userData.ring.position.y = 0.11;
  const flame = o.flame = add(once('jets' + kind, () => jets(model.tail)), fire(key, t), tip, false); flame.frustumCulled = false; flame.visible = false; flame.renderOrder = 2;
  const lines = o.lines = add(once(`lines${kind}${team}`, () => speedLines(t)), once('lines', () => new T.MeshBasicMaterial({ vertexColors: true, ...seen })), root, false); lines.visible = false; lines.renderOrder = 2;
  return o;
}

// ── what carries the ball ──
// A chrome ram with a small glowing rim on top that the ball sits in. It lies flush when there is no ball, lifts to hold it, draws back to load, and punches up and over to shoot.
// foot: [x, y] where the ram comes out of the bodywork. rest: [x, y] where the rim lies, r: how wide the rim is
export function popper({ foot = [-0.6, 0.95], rest = [-0.6, 1.0], r = 0.78 } = {}) {
  const under = -Math.sqrt(max(0, R * R - r * r)) - 0.02;
  return {
    make(o, add, t) {
      const g = paint('gear'); o.ram = add(once('ram', () => { const w = new Weld(); w.can(0x20263a, PAINT, 0.24, 0.1, [0, 0.03, 0], undefined, 16).can(0x3a4260, PAINT, 0.15, 0.55, [0, 0.27, 0], undefined, 14).can(STEEL, CHROME, 0.09, 0.5, [0, 0.75, 0], undefined, 12); return w.geo(); }), g, o.arm);
      o.cup = add(once('cup' + r, () => { const w = new Weld(); w.put(new T.TorusGeometry(r, 0.07, 8, 36).rotateX(PI / 2), 0xff5a14, shine(1.5)); w.can(STEEL, CHROME, 0.2, 0.09, [0, -0.05, 0], undefined, 14); for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2 + PI / 3; w.bar(STEEL, CHROME, [cos(a) * 0.12, -0.05, sin(a) * 0.12], [cos(a) * r, -0.01, sin(a) * r], 0.05, 6); } return w.geo(); }), g, o.arm);
      o.ram.position.set(foot[0], foot[1], 0); o.at = new T.Vector3(rest[0], rest[1], 0); o.cupTilt = 0;
    },
    pose(o, c, i, { held, load, whip, slam, ease, ball }) {
      let rate = 12, tilt = 0; if (held && !slam) { ball(B); B.y += under; tilt = load * 0.35; rate = 38; } else if (whip < 1) { const q = whip < 0.45 ? whip / 0.45 : 1, a = q * q * (3 - 2 * q); B.set(foot[0] + 0.3 + a * 1.1, foot[1] + 1.15 - a * 0.25, 0); tilt = 0.35 - a * 1.25; rate = whip < 0.45 ? 55 : 14; } else B.set(rest[0], rest[1], 0);
      const H = o.at, k = ease(rate); H.lerp(B, k); o.cupTilt += (tilt - o.cupTilt) * k; D.set(H.x - foot[0], H.y - foot[1], H.z); const len = D.length(); if (len > 0.02) o.ram.quaternion.setFromUnitVectors(UP, D.divideScalar(len)); o.ram.scale.set(1, max(0.03, len), 1); o.cup.position.copy(H); o.cup.rotation.z = o.cupTilt;
    },
  };
}

const B = new T.Vector3(), D = new T.Vector3(), W = new T.Vector3(), W1 = new T.Vector3(), TQ = new T.Quaternion(), TE = new T.Euler(), TM = new T.Matrix4();
const G = { ball(v) { const { c, o, load, way } = G, back = -0.2 - load * 1.1, d = c.arm - way; return v.set(cos(d) * back, 3.7 - load * 0.7 - c.pitch * 0.3 - o.tip.position.y, sin(d) * back).applyQuaternion(TQ.copy(o.tip.quaternion).invert()).divideScalar(BIG).applyQuaternion(TQ.copy(o.arm.quaternion).invert()); } };
export function poseCar(stage, o, c, i, { m, L, alpha, dt }) {
  const t = stage.t, ease = (k) => 1 - exp(-k * dt), da = atan2(sin(c.a - c.prev.a), cos(c.a - c.prev.a)), s = c.slam ? c.slam.t : 0, swat = c.swing > 0 ? 1 - c.swing / m.rules.vault.time : 0, y = L(c.prev.y, c.p.y), way = c.prev.a + da * alpha + (c.swing > 0 ? swat * PI * 2 : s * s * (3 - 2 * s) * PI * 2);
  o.root.position.set(L(c.prev.x, c.p.x), y, L(c.prev.z, c.p.z)); o.root.rotation.set(0, -way, 0);
  const sp = c.v.x * cos(c.a) + c.v.z * sin(c.a), zip = c.zip > 0 ? 1 : 0, tell = c.tell > 0 ? 1 : 0, held = m.ball.holder === c, load = c.loading ? min(1, c.loadT / SHOT.beat) : 0, burn = m.hot === c.team ? 1 : 0;
  if (dt > 0) { const a = clamp((sp - o.sp) / dt, -160, 160); o.sp = sp; o.acc += (a - o.acc) * ease(14); o.brk += ((a < -25 ? 1 : 0) - o.brk) * ease(a < -25 ? 30 : 7); }
  o.air += ((c.grounded ? 0 : 1) - o.air) * ease(16); o.lit += (burn - o.lit) * ease(5); o.steer += (clamp(c.lean * -0.09, -0.5, 0.5) - o.steer) * ease(14); o.roll += (clamp(c.lean * -0.018, -0.12, 0.12) - o.roll) * ease(12); o.sag += (load - o.sag) * ease(18); o.wind += (min(1, abs(sp) / 30) - o.wind) * ease(8);

  // the tumble when somebody takes the ball, and the slope it stands on
  const fq = c.flop > 0 ? 1 - c.flop / ZIP.spill : 0, fl = c.flop > 0 ? sin(min(1, 0.15 + fq * 1.05) * PI) * 1.5 : 0; o.tip.rotation.set(fl * (c.flopSide || 1), 0, c.pitch); o.tip.position.y = abs(fl) * 0.8;
  // springs: lean in the bends, nose up when it pulls, crouch to load, and a lowrider hop as the shot goes
  const h = c.throwT, hop = h < 0.75 ? exp(-h * 4.2) : 0, up = hop * abs(sin(h * 11)) * 0.36, buzz = tell * sin(t * 47) * 0.07; o.body.position.y = up - o.sag * 0.07 - tell * 0.08 + (abs(sp) > 3 && c.grounded ? sin(t * 31 + i * 2) * 0.014 : 0); o.body.rotation.set(o.roll + buzz, 0, clamp(o.acc * 0.0011, -0.1, 0.1) + o.sag * 0.05 + hop * sin(h * 11) * 0.13 - tell * 0.05); o.body.scale.set(1 + zip * 0.12 - tell * 0.1, 1 - zip * 0.1 - tell * 0.06, 1 - zip * 0.05 + tell * 0.05);
  // wheels
  o.turn += sp * dt / BIG; for (let k = 0; k < 4; k++) { const w = o.model.wheels[k >> 1], r = w[2], left = k & 1; TE.set(0, (k < 2 ? o.steer : 0) + (left ? 0 : PI), left ? -o.turn / r : o.turn / r, ORDER); o.wheels[k >> 1].setMatrixAt(left, TM.compose(W.set(w[0], r - o.air * 0.1, left ? w[1] : -w[1]), TQ.setFromEuler(TE), W1.set(r, r, w[3]))); } o.wheels[0].instanceMatrix.needsUpdate = o.wheels[1].instanceMatrix.needsUpdate = true;

  // the ball's carrier. ball(v): where stepBall holds the ball, in the turning arm's own units
  o.arm.rotation.y = -(c.arm - c.a); const F = G; F.held = held; F.load = load; F.slam = !!c.slam && s > 0.74; F.whip = c.swing > 0 ? swat : h < FLING ? h / FLING : F.slam ? (s - 0.74) / 0.26 * 0.5 : 1; F.t = t; F.dt = dt; F.m = m; F.L = L; F.way = way; F.o = o; F.c = c; F.ease = ease; o.model.gear.pose(o, c, i, F);

  // lights: the glow under it stays on the ground and fades as the car goes up
  const g = c.grounded ? 1 : max(0, 1 - y / 7); o.low.position.y = c.grounded ? 0 : -y; o.low.rotation.z = c.grounded ? c.pitch : 0; o.light.material.color.setScalar(1.7 * g * (c.flop > 0 ? 0.55 : 1)); o.light.visible = g > 0.01; o.skin.userData.brake.value = 1.3 + o.brk * 5; const ring = o.root.userData.ring; if (ring) ring.rotation.y = t * 0.8 + way;
  o.lines.visible = c.zip > 0; if (zip) o.lines.scale.x = min(1, (ZIP.time - c.zip) / 0.08 + 0.25);
  const f = o.flame; f.visible = o.lit > 0.02 || zip > 0; if (f.visible) { const u = f.material.uniforms; u.t.value = t + i * 3.7; u.wind.value = o.wind; u.lit.value = o.lit; u.jet.value = zip; }
}
