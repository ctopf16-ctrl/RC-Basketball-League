// The cars. makeCar builds one, poseCar moves it every frame.
//   rod      Night Court: a chopped hot rod pickup with its engine out in the open
//   cruiser  Block Party: an open beach buggy with a surfboard down one side
// Everything on a car is welded into a body, one wheel drawn four times, a sling and a mini-hoop that carries the ball. Shapes and materials are kept
// between matches, one set for each colour and number. x is forward, y up, 4.4 long, and the whole car is drawn 1.34 times bigger.
import * as T from '../../vendor/three.min.js';
import { SHOT, ZIP, BALL } from './config.js';
import { clamp } from './sim.js';
import { hot } from './kit.js';
import { cv, tex, mix } from './stage.js';
const { sin, cos, PI, max, min, abs, exp, sign, atan2, hypot } = Math, BIG = 1.34, R = BALL.radius / BIG;
const CREAM = 0xfff0d4, DARK = 0x14161f, SEAT = 0x22242f, STEEL = 0xe4e9f2, WHITE = hot(0xfff8ea, 1.3);
// how a surface looks: [roughness, how much of the street it mirrors, glow, 1 = a brake light]
const PAINT = [0.34, 0.42, 0, 0], CHROME = [0.25, 1, 0, 0], RUBBER = [0.8, 0.04, 0, 0], GLASS = [0.2, 0.75, 0, 0], FLAT = [0.7, 0.08, 0, 0], shine = (k) => [0.5, 0, k, 0], BRAKE = [0.5, 0, 1, 1];

// ── welding ──
const M = new T.Matrix4(), E = new T.Euler(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(), V = new T.Vector3(), C = new T.Color(), N3 = new T.Matrix3(), UP = new T.Vector3(0, 1, 0);
const store = {}, once = (k, f) => store[k] || (store[k] = f()), loose = (g) => (g.index ? g.toNonIndexed() : g);
const cube = () => once('cube', () => loose(new T.BoxGeometry(1, 1, 1))), tube = (n, top = 1, open = false) => once(`tube${n}.${top}.${open}`, () => loose(new T.CylinderGeometry(top, 1, 1, n, 1, open))), dome = () => once('dome', () => loose(new T.IcosahedronGeometry(1, 2)));
class Weld {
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
  flat(color, fin, pts, at, turn, holes = [], k = 1) { const s = new T.Shape(pts.map(([x, y]) => new T.Vector2(x * k, y * k))); for (const h of holes) s.holes.push(new T.Path(h.map(([x, y]) => new T.Vector2(x * k, y * k)))); return this.put(new T.ShapeGeometry(s), color, fin, undefined, at, turn); }
  geo() { const g = new T.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['fin', this.f, 4]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n)); return g; }
}
const both = (f) => { f(1); f(-1); };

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
const paint = (key) => once('paint' + key, () => { const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), brake = { value: 1.2 }; m.userData.brake = brake; m.onBeforeCompile = (s) => { s.brake = brake; wrapFin(s); }; m.customProgramCacheKey = () => 'shoebox car'; return m; });

// ── race numbers, 6 wide and 10 high ──
const DIGIT = {
  1: [[[0.6, 7.4], [2.4, 10], [4.3, 10], [4.3, 2], [5.7, 2], [5.7, 0], [0.5, 0], [0.5, 2], [1.9, 2], [1.9, 7.4]]], 2: [[[0, 0], [6, 0], [6, 2.1], [2.9, 2.1], [6, 5.2], [6, 8.5], [4.5, 10], [1.5, 10], [0, 8.5], [0, 6.7], [2.2, 6.7], [2.2, 7.9], [3.8, 7.9], [3.8, 6], [0, 2.3]]],
  3: [[[0, 1.5], [1.5, 0], [4.5, 0], [6, 1.5], [6, 4.1], [5.1, 5], [6, 5.9], [6, 8.5], [4.5, 10], [1.5, 10], [0, 8.5], [0, 7], [2.2, 7], [2.2, 7.9], [3.8, 7.9], [3.8, 6], [2.2, 6], [2.2, 4], [3.8, 4], [3.8, 2.1], [2.2, 2.1], [2.2, 3], [0, 3]]], 7: [[[0, 10], [6, 10], [6, 7.6], [3.5, 0], [1, 0], [3.5, 7.8], [2.1, 7.8], [2.1, 6.9], [0, 6.9]]],
  8: [[[1.5, 0], [4.5, 0], [6, 1.5], [6, 4.1], [5.1, 5], [6, 5.9], [6, 8.5], [4.5, 10], [1.5, 10], [0, 8.5], [0, 5.9], [0.9, 5], [0, 4.1], [0, 1.5]], [[2.2, 2.1], [3.8, 2.1], [3.8, 4], [2.2, 4]], [[2.2, 6], [3.8, 6], [3.8, 7.9], [2.2, 7.9]]],
};
const number = (w, d, color, [x, y, z], h) => { const [o, ...holes] = DIGIT[d].map((l) => l.map(([a, b]) => [a - 3, b - 5])); w.flat(color, FLAT, o, [x, y, z], [-PI / 2, 0, 0], holes, h / 10); }; // reads from the car's right-hand side
const disc = (w, r, at, tilt = 0) => w.flat(CREAM, PAINT, Array.from({ length: 28 }, (_, i) => [cos(i / 14 * PI) * r, sin(i / 14 * PI) * r]), at, [-PI / 2, tilt, 0]);
const lamp = (w, [x, y, z], r, color, fin, dir = 1) => { w.can(STEEL, CHROME, r * 1.35, 0.14, [x - dir * 0.05, y, z], [0, 0, -dir * PI / 2], 14); w.can(color, fin, r, 0.05, [x + dir * 0.04, y, z], [0, 0, -dir * PI / 2], 14); };

// ── the two cars ──
const FIT = { // wheels: [x, z, radius, width] front then back. rest: where the empty hoop lies. foot: where the sling stands. tail: where fire comes out [x, y, z, size, 1 = off a wheel]
  rod: { wheels: [[1.42, 0.99, 0.6, 0.42], [-1.34, 1.06, 0.79, 0.62]], foot: [0.15, 1.25], rest: [-1.62, 1.98], tail: [[-2.45, 0.5, 0.5, 0.8, 0], [-1.95, 0.9, 1.06, 1.25, 1]] },
  cruiser: { wheels: [[1.42, 1.17, 0.69, 0.52], [-1.4, 1.19, 0.73, 0.58]], foot: [0.2, 1.2], rest: [-1.55, 1.95], tail: [[-2.45, 0.55, 0.4, 0.8, 0], [-1.95, 0.85, 1.16, 1.15, 1]] },
};
const BUILD = {
  rod(w, col, t, num) {
    // narrow body: grille, bonnet, cab, bed
    w.hull(col, PAINT, [[2.02, 0.5, 1.1, 0.4, 5], [1.5, 0.48, 1.18, 0.47, 5], [0.7, 0.46, 1.25, 0.6, 5], [0.3, 0.45, 1.27, 0.76, 5]]); w.hull(col, PAINT, [[0.42, 0.44, 1.2, 0.78, 5], [0.1, 0.42, 1.24, 0.92, 5], [-0.5, 0.42, 1.24, 0.95, 5], [-1.0, 0.44, 1.2, 0.9, 5]]);
    w.box(STEEL, CHROME, [0.14, 0.78, 0.74], [2.06, 0.82, 0]); for (let i = -2; i <= 2; i++) w.box(DARK, FLAT, [0.04, 0.62, 0.065], [2.14, 0.82, i * 0.12]); w.bar(STEEL, CHROME, [2.3, 0.46, -1.0], [2.3, 0.46, 1.0], 0.07); both((s) => w.bar(STEEL, CHROME, [1.6, 0.46, s * 0.4], [2.3, 0.46, s * 0.4], 0.05));
    w.hull(0x0b0e18, GLASS, [[0.34, 1.16, 1.24, 0.72, 4], [0.05, 1.16, 1.6, 0.76, 5], [-0.75, 1.16, 1.6, 0.76, 5], [-0.98, 1.16, 1.42, 0.74, 5]]); both((s) => { w.bar(col, PAINT, [0.32, 1.18, s * 0.74], [0.08, 1.62, s * 0.72], 0.06); w.bar(col, PAINT, [-0.42, 1.2, s * 0.8], [-0.42, 1.6, s * 0.77], 0.06); w.box(col, PAINT, [0.2, 0.44, 0.2], [-0.9, 1.4, s * 0.7]); });
    w.hull(col, PAINT, [[0.16, 1.55, 1.64, 0.72, 4], [0, 1.54, 1.7, 0.8, 5], [-0.95, 1.54, 1.7, 0.8, 5], [-1.14, 1.55, 1.62, 0.72, 4]]); disc(w, 0.62, [-0.46, 1.712, 0]); number(w, num, t.dark, [-0.46, 1.724, 0], 0.98);
    both((s) => w.box(col, PAINT, [1.3, 0.72, 0.1], [-1.62, 0.86, s * 0.76])); w.box(col, PAINT, [0.1, 0.72, 1.6], [-2.24, 0.86, 0]); w.box(col, PAINT, [1.3, 0.3, 1.5], [-1.62, 0.65, 0]); for (let i = 0; i < 5; i++) w.box([0xd99a4e, 0xc98439][i % 2], FLAT, [1.2, 0.05, 0.26], [-1.6, 0.86, (i - 2) * 0.28]); both((s) => w.bar(STEEL, CHROME, [-1.0, 1.24, s * 0.76], [-2.28, 1.24, s * 0.76], 0.055)); w.bar(STEEL, CHROME, [-2.26, 1.24, -0.76], [-2.26, 1.24, 0.76], 0.055);
    // wings over the wheels, lamps in the front ones
    both((s) => { w.hull(col, PAINT, [[2.2, 0.66, 0.96, 0.13, 2.4], [1.98, 0.76, 1.32, 0.24, 2.8], [1.42, 0.98, 1.47, 0.29, 3.4], [0.85, 0.76, 1.3, 0.27, 3], [0.4, 0.42, 0.6, 0.2, 2.4]], { z: s * 0.99, n: 12, sub: 3 }); w.hull(col, PAINT, [[-0.28, 0.4, 0.6, 0.2, 2.4], [-0.6, 0.72, 1.46, 0.36, 3], [-1.3, 1.1, 1.88, 0.42, 3.4], [-1.95, 0.8, 1.52, 0.37, 2.8], [-2.34, 0.56, 0.96, 0.22, 2.4]], { z: s * 1.05, n: 12, sub: 3 });
      lamp(w, [2.2, 0.9, s * 0.99], 0.13, 0xfff2cf, shine(4.5)); lamp(w, [-2.33, 0.84, s * 1.05], 0.13, 0xff2010, BRAKE, -1); w.box(DARK, FLAT, [0.9, 0.08, 0.36], [0.04, 0.44, s * 1.04]);
      w.bar(t.color, shine(2.5), [-0.5, 0.36, s * 1.12], [0.62, 0.36, s * 1.12], 0.06, 5); w.bar(t.color, shine(2.5), [2.16, 0.36, s * 0.7], [2.16, 0.36, -s * 0.7], 0.045, 5); w.bar(t.color, shine(2.5), [-2.3, 0.36, s * 0.7], [-2.3, 0.36, 0], 0.05, 5); w.bar(STEEL, CHROME, [-1.7, 0.42, s * 0.5], [-2.5, 0.5, s * 0.5], 0.11, 10); w.can(0x05060a, FLAT, 0.085, 0.03, [-2.51, 0.5, s * 0.5], [0, 0, PI / 2 + 0.1]);
      // flames painted along the bonnet
      w.flat(0xffc23a, PAINT, [[0, 0], [0.95, 0.02], [0.72, 0.13], [1.4, 0.2], [0.95, 0.3], [1.25, 0.42], [0.6, 0.42], [0.8, 0.56], [0, 0.5]].map(([a, b]) => [s > 0 ? -a : a, b]), [2.0, 0.6, s * 0.425], [0, s > 0 ? 0.13 : PI - 0.13, 0]);
      // the engine's pipes, up and out
      for (let i = 0; i < 3; i++) { const x = 1.42 - i * 0.3; w.bar(STEEL, CHROME, [x, 1.2, s * 0.36], [x - 0.06, 1.34, s * 0.58], 0.085, 8); w.bar(STEEL, CHROME, [x - 0.06, 1.33, s * 0.56], [x - 0.32, 1.72, s * 0.8], 0.085, 8, 1.25); w.bar(0x07080c, FLAT, [x - 0.315, 1.713, s * 0.796], [x - 0.324, 1.727, s * 0.804], 0.085, 8); } });
    w.box(0x4a5064, CHROME, [1.0, 0.26, 0.56], [1.12, 1.32, 0]); both((s) => w.box(0xff9a2a, PAINT, [0.92, 0.14, 0.18], [1.12, 1.44, s * 0.27], [s * 0.5, 0, 0])); w.can(STEEL, CHROME, 0.2, 0.8, [1.12, 1.52, 0], [0, 0, PI / 2], 12); for (let i = 0; i < 4; i++) w.can(0x8a92a6, CHROME, 0.225, 0.05, [0.82 + i * 0.2, 1.52, 0], [0, 0, PI / 2], 12); w.can(STEEL, CHROME, 0.26, 0.07, [1.58, 1.42, 0], [0, 0, PI / 2], 14);
    for (const x of [0.92, 1.3]) both((s) => { w.can(STEEL, CHROME, 0.1, 0.24, [x, 1.76, s * 0.13], undefined, 10, 1.45); w.can(0x07080c, FLAT, 0.12, 0.02, [x, 1.878, s * 0.13], undefined, 10); });
  },
  cruiser(w, col, t, num) {
    w.hull(col, PAINT, [[2.3, 0.56, 0.86, 0.72, 3], [2.05, 0.44, 1.06, 0.9, 3.4], [1.3, 0.4, 1.24, 0.96, 3.6], [0.55, 0.38, 1.26, 1.0, 4], [-0.6, 0.38, 1.18, 1.02, 4.5], [-1.5, 0.4, 1.2, 0.98, 3.8], [-2.1, 0.46, 1.08, 0.88, 3.2], [-2.38, 0.6, 0.86, 0.7, 3]], { n: 20 });
    // cockpit: dark tub, cream benches, steering wheel, low screen
    w.hull(SEAT, FLAT, [[0.5, 1.12, 1.24, 0.7, 6], [0.3, 1.1, 1.275, 0.8, 7], [-0.9, 1.1, 1.245, 0.8, 7], [-1.05, 1.1, 1.23, 0.7, 6]], { sub: 1 }); w.bar(CREAM, PAINT, [0.42, 1.27, -0.84], [-1.0, 1.24, -0.84], 0.06); w.bar(CREAM, PAINT, [0.42, 1.27, 0.84], [-1.0, 1.24, 0.84], 0.06); w.bar(CREAM, PAINT, [-1.02, 1.24, -0.84], [-1.02, 1.24, 0.84], 0.06);
    for (const [x, k] of [[-0.28, 1], [-0.86, 0.8]]) { w.box(CREAM, PAINT, [0.42 * k, 0.12, 1.36], [x + 0.2 * k, 1.29, 0]); w.box(t.dark, PAINT, [0.14, 0.26, 1.36], [x - 0.06, 1.36, 0], [0, 0, 0.18]); }
    w.put(new T.TorusGeometry(0.19, 0.03, 5, 14), CREAM, PAINT, undefined, [0.28, 1.42, 0.4], [0, PI / 2, 0.5]); w.box(0x6fb6d8, GLASS, [0.03, 0.4, 1.56], [0.6, 1.44, 0], [0, 0, 0.42]); w.bar(STEEL, CHROME, [0.52, 1.63, -0.8], [0.52, 1.63, 0.8], 0.045); both((s) => w.bar(STEEL, CHROME, [0.7, 1.24, s * 0.8], [0.52, 1.63, s * 0.8], 0.045));
    // bonnet: a cream stripe and the number in its circle
    disc(w, 0.64, [1.4, 1.262, 0], 0.03); number(w, num, t.dark, [1.4, 1.275, 0], 0.96);
    both((s) => {
      w.hull(col, PAINT, [[2.36, 0.72, 1.0, 0.14, 2.4], [2.1, 0.8, 1.3, 0.27, 2.6], [1.42, 1.1, 1.6, 0.33, 3.2], [0.8, 0.8, 1.26, 0.27, 2.6], [0.4, 0.5, 0.8, 0.14, 2.4]], { z: s * 1.0, n: 12, sub: 3 }); w.hull(col, PAINT, [[-0.35, 0.5, 0.8, 0.14, 2.4], [-0.75, 0.82, 1.28, 0.28, 2.6], [-1.4, 1.14, 1.64, 0.34, 3.2], [-2.05, 0.86, 1.5, 0.24, 2.4], [-2.55, 0.86, 1.62, 0.09, 2.2]], { z: s * 1.0, n: 12, sub: 3 });
      lamp(w, [2.34, 0.92, s * 1.0], 0.13, 0xfff2cf, shine(4.5)); for (const y of [0.78, 1.06]) lamp(w, [-2.5, y, s * 0.98], 0.1, 0xff2010, BRAKE, -1);
      w.hull(CREAM, PAINT, [[0.75, 0.62, 0.92, 0.04, 3], [0.4, 0.56, 1.02, 0.06, 3], [-0.5, 0.56, 1.02, 0.06, 3], [-0.85, 0.66, 0.9, 0.04, 3]], { z: s * 1.0, n: 10, sub: 2 }); w.bar(STEEL, CHROME, [0.72, 0.5, s * 1.05], [-0.72, 0.5, s * 1.05], 0.06);
      w.bar(t.color, shine(2.5), [-0.62, 0.35, s * 1.06], [0.68, 0.35, s * 1.06], 0.06, 5); w.bar(t.color, shine(2.5), [2.2, 0.35, s * 0.7], [2.2, 0.35, 0], 0.05, 5); w.bar(t.color, shine(2.5), [-2.3, 0.35, s * 0.7], [-2.3, 0.35, 0], 0.05, 5); w.bar(STEEL, CHROME, [-1.8, 0.46, s * 0.4], [-2.55, 0.52, s * 0.4], 0.1, 10); w.bar(0x07080c, FLAT, [-2.55, 0.52, s * 0.4], [-2.56, 0.52, s * 0.4], 0.08, 10); });
    w.bar(STEEL, CHROME, [2.42, 0.6, -0.95], [2.42, 0.6, 0.95], 0.08, 8); both((s) => w.bar(STEEL, CHROME, [2.42, 0.45, s * 0.42], [2.42, 0.8, s * 0.42], 0.07, 8)); w.bar(STEEL, CHROME, [-2.44, 0.62, -0.75], [-2.44, 0.62, 0.75], 0.07, 8);
    w.put(tyre(false), 0xffffff, RUBBER, [0.42, 0.42, 0.24], [-2.5, 0.98, 0], [0, PI / 2, 0]); w.can(col, PAINT, 0.3, 0.3, [-2.5, 0.98, 0], [0, 0, PI / 2], 16);
    // surfboard down the left side
    const b = []; for (let i = 0; i <= 14; i++) { const q = i / 14; b.push([mix(0.05, -2.95, q), 0.31 * sin(PI * q ** 0.8) ** 0.62]); } const board = [...b, ...b.slice(1, -1).reverse().map(([x, y]) => [x, -y])]; w.put(new T.ExtrudeGeometry(new T.Shape(board.map(([x, y]) => new T.Vector2(x, y))), { depth: 0.09, bevelEnabled: false }), 0xffb02e, PAINT, undefined, [0, 1.5, -0.98], [-PI / 2 - 0.2, 0, 0]);
    w.flat(CREAM, PAINT, board.map(([x, y]) => [x * 0.94 - 0.09, y * 0.42]), [0, 1.605, -1.0], [-PI / 2 - 0.2, 0, 0]); w.flat(t.dark, PAINT, board.map(([x, y]) => [x * 0.9 - 0.14, y * 0.12]), [0, 1.615, -1.0], [-PI / 2 - 0.2, 0, 0]); for (const x of [-0.7, -1.7]) w.bar(STEEL, CHROME, [x, 1.1, -0.85], [x, 1.52, -1.0], 0.05);
  },
};
function tyre() { return once('tyre', () => loose(new T.LatheGeometry([[0.5, -0.46], [0.86, -0.5], [0.97, -0.4], [1, -0.2], [1, 0.2], [0.97, 0.4], [0.86, 0.5], [0.5, 0.46]].map(([a, b]) => new T.Vector2(a, b)), 18).rotateX(PI / 2))); }
function wheel(kind, t) { // one size: radius 1, width 1, stretched to fit
  const w = new Weld(), rod = kind === 'rod'; w.put(tyre(), rod ? 0x15161d : WHITE, rod ? RUBBER : FLAT);
  for (const s of [-1, 1]) { const turn = [s > 0 ? 0 : PI, 0, 0]; if (rod) w.put(new T.RingGeometry(0.6, 0.8, 18), WHITE, FLAT, undefined, [0, 0, s * 0.505], turn); w.put(new T.CircleGeometry(0.6, 18), rod ? 0x11131b : t.color, PAINT, undefined, [0, 0, s * 0.47], turn); w.put(new T.TorusGeometry(0.58, 0.05, 4, 18), STEEL, CHROME, undefined, [0, 0, s * 0.48]); for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; w.box(STEEL, CHROME, [0.46, 0.15, 0.1], [cos(a) * 0.32, sin(a) * 0.32, s * 0.49], [0, 0, a]); } w.can(rod ? t.color : STEEL, rod ? PAINT : CHROME, 0.17, 0.16, [0, 0, s * 0.5], [PI / 2, 0, 0], 10); } return w.geo();
}
// The sling: two rams, one each side of the ball, 1 long so they can be stretched
function sling() { const w = new Weld(), z = R + 0.13; w.bar(STEEL, CHROME, [0, 0, -z], [0, 0, z], 0.09, 8); both((s) => { w.can(0x2b3147, PAINT, 0.2, 0.2, [0, 0, s * z], [PI / 2, 0, 0], 12); w.bar(0x2b3147, PAINT, [0, 0, s * z], [0, 0.52, s * z], 0.13, 8); w.bar(STEEL, CHROME, [0, 0.5, s * z], [0, 1, s * z], 0.075, 8); w.can(STEEL, CHROME, 0.15, 0.16, [0, 1, s * z], [PI / 2, 0, 0], 10); }); return w.geo(); }
// The mini-hoop, with the ball's middle at 0, and a net that hugs it
function hoop() {
  const w = new Weld(), y0 = -0.3, q = R + 0.045, rr = Math.sqrt(q * q - y0 * y0) + 0.05; w.put(new T.TorusGeometry(rr, 0.085, 7, 32).rotateX(PI / 2), 0xff5a14, shine(1.25), undefined, [0, y0, 0]); both((s) => w.box(STEEL, CHROME, [0.24, 0.42, 0.07], [0, y0 / 2, s * (R + 0.07)]));
  const n = 12, at = (i, j) => { const y = y0 - j * 0.26, r = Math.sqrt(max(0.05, q * q - y * y)) + (j ? 0 : 0.03), a = (i + (j % 2) / 2) / n * PI * 2; return [cos(a) * r, y, sin(a) * r]; }; for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) for (const k of [0, 1]) w.bar(WHITE, FLAT, at(i, j), at(i + (j % 2 ? k : k - 1), j + 1), 0.03, 3); return w.geo();
}

// ── light on the ground, fire and speed ──
function floorLight(t) { // seen from above: the glow under the car and two short beams. 18 by 12, the car's middle a third of the way along
  const [c, g] = cv(288, 192), k = 16, X = 6 * k, Y = 6 * k, col = new T.Color(t.color).getStyle(), a = (s, o) => s.replace('rgb(', 'rgba(').replace(')', `,${o})`); g.fillStyle = '#000'; g.fillRect(0, 0, 288, 192); g.globalCompositeOperation = 'lighter';
  for (const s of [-1, 1]) { g.save(); g.translate(X + 2.7 * k, Y + s * 1.3 * k); g.rotate(s * 0.07); const f = g.createRadialGradient(0, 0, 0, 0, 0, 7.4 * k); f.addColorStop(0, 'rgba(255,226,170,.5)'); f.addColorStop(0.35, 'rgba(255,214,150,.2)'); f.addColorStop(1, 'rgba(255,200,130,0)'); g.filter = 'blur(5px)'; g.fillStyle = f; g.beginPath(); g.moveTo(0, -2); g.lineTo(8 * k, -2.1 * k); g.lineTo(8 * k, 2.1 * k); g.lineTo(0, 2); g.fill(); g.restore(); }
  g.save(); g.translate(X, Y); g.scale(1, 0.74); const u = g.createRadialGradient(0, 0, 0, 0, 0, 5.6 * k); u.addColorStop(0, a(col, 0.9)); u.addColorStop(0.45, a(col, 0.72)); u.addColorStop(0.7, a(col, 0.24)); u.addColorStop(1, a(col, 0)); g.fillStyle = u; g.fillRect(-X, -8 * k, 12 * k, 16 * k); g.restore();
  g.translate(X - 3.3 * k, Y); const r = g.createRadialGradient(0, 0, 0, 0, 0, 2 * k); r.addColorStop(0, 'rgba(255,30,10,.4)'); r.addColorStop(1, 'rgba(255,30,10,0)'); g.fillStyle = r; g.fillRect(-2.7 * k, -3 * k, 6 * k, 6 * k); return tex(c);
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

const ORDER = 'YZX', HOLD = 1.9, FLING = 0.3; // HOLD: the sling's angle with a ball in it
export function makeCar(stage, team, slot, human) {
  const t = stage.teams[team], kind = stage.setting.car || (stage.setting.name === 'Block Party' ? 'cruiser' : 'rod'), fit = FIT[kind], num = human ? 1 : slot + 2 + team * 5, key = `${kind}.${team}.${slot}`, skin = paint(key);
  const root = new T.Group(), tip = new T.Group(), body = new T.Group(), arm = new T.Group(), low = new T.Group(); root.add(tip, low); tip.add(body, arm); tip.scale.setScalar(BIG); stage.scene.add(root);
  const add = (g, m, p, cast = true) => { const o = new T.Mesh(g, m); o.castShadow = cast; p.add(o); return o; };
  add(once(`body${key}.${num}`, () => { const w = new Weld(); BUILD[kind](w, slot ? t.light : t.css, t, num); return w.geo(); }), skin, body);
  const wheels = new T.InstancedMesh(once(`wheel${kind}.${team}`, () => wheel(kind, t)), skin, 4); wheels.castShadow = true; wheels.frustumCulled = false; tip.add(wheels);
  const rams = add(once('sling', sling), paint('gear'), arm), cup = add(once('hoop', hoop), paint('gear'), arm); rams.position.set(...fit.foot, 0);
  const light = add(once('ground', () => new T.PlaneGeometry(18, 12).rotateX(-PI / 2).translate(3, 0.09, 0)), once('light' + key, () => new T.MeshBasicMaterial({ map: once('lightmap' + kind + team, () => floorLight(t)), ...seen })), low, false); light.renderOrder = 1;
  if (human) root.userData.ring = add(once('ring', ringShape), once('ringpaint', () => new T.MeshBasicMaterial({ color: hot(0xfff0cc, 1.25), toneMapped: false })), low, false), root.userData.ring.position.y = 0.11;
  const flame = add(once('jets' + kind, () => jets(fit.tail)), fire(key, t), tip, false); flame.frustumCulled = false; flame.visible = false; flame.renderOrder = 2;
  const lines = add(once(`lines${kind}${team}`, () => speedLines(t)), once('lines', () => new T.MeshBasicMaterial({ vertexColors: true, ...seen })), root, false); lines.visible = false; lines.renderOrder = 2;
  return { root, tip, body, wheels, arm, rams, cup, low, light, flame, lines, fit, skin, turn: 0, cup0: new T.Vector3(fit.rest[0], fit.rest[1], 0), sp: 0, acc: 0, brk: 0, air: 0, lit: 0, steer: 0, roll: 0, sag: 0, wind: 0 };
}

const B = new T.Vector3(), D = new T.Vector3(), W = new T.Vector3(), W1 = new T.Vector3(), TQ = new T.Quaternion(), TE = new T.Euler(), TM = new T.Matrix4();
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
  o.turn += sp * dt / BIG; for (let k = 0; k < 4; k++) { const w = o.fit.wheels[k >> 1], r = w[2]; TE.set(0, k < 2 ? o.steer : 0, -o.turn / r, ORDER); o.wheels.setMatrixAt(k, TM.compose(W.set(w[0], r - o.air * 0.1, k & 1 ? w[1] : -w[1]), TQ.setFromEuler(TE), W1.set(r, r, w[3]))); } o.wheels.instanceMatrix.needsUpdate = true;

  // The sling holds the mini-hoop where stepBall puts the ball, draws it back to load and whips it over to throw or swat
  o.arm.rotation.y = -(c.arm - c.a); const F = o.fit.foot, whip = c.swing > 0 ? swat : h < FLING ? h / FLING : c.slam && s > 0.74 ? (s - 0.74) / 0.26 * 0.5 : 1; let rate = 14;
  if (held && !(c.slam && s > 0.74)) { const back = -0.2 - load * 1.1, d = c.arm - way; B.set(cos(d) * back, 3.7 - load * 0.7 - c.pitch * 0.3 - o.tip.position.y, sin(d) * back).applyQuaternion(TQ.copy(o.tip.quaternion).invert()).divideScalar(BIG).applyQuaternion(TQ.copy(o.arm.quaternion).invert()); rate = 38; }
  else if (whip < 1) { const q = whip < 0.4 ? whip / 0.4 : 1, a = mix(2.7, 0.55, q * q * (3 - 2 * q)); B.set(F[0] + cos(a) * 1.5, F[1] + sin(a) * 1.5, 0); rate = whip < 0.4 ? 60 : 20; }
  else B.set(o.fit.rest[0], o.fit.rest[1], 0);
  const H = o.cup0; H.x += (B.x - H.x) * ease(rate); H.y += (B.y - H.y) * ease(rate); H.z += (B.z - H.z) * ease(rate); D.set(H.x - F[0], H.y - F[1], H.z); const len = D.length(); o.rams.quaternion.setFromUnitVectors(UP, D.divideScalar(len || 1)); o.rams.scale.set(1, len, 1); o.cup.position.copy(H); o.cup.rotation.z = (atan2(D.y, D.x) - HOLD) * (held || whip < 1 ? 0.5 : 0.12);

  // lights: the glow under it stays on the ground and fades as the car goes up
  const g = c.grounded ? 1 : max(0, 1 - y / 7); o.low.position.y = c.grounded ? 0 : -y; o.low.rotation.z = c.grounded ? c.pitch : 0; o.light.material.color.setScalar(1.7 * g * (c.flop > 0 ? 0.55 : 1)); o.light.visible = g > 0.01; o.skin.userData.brake.value = 1.3 + o.brk * 5; const ring = o.root.userData.ring; if (ring) ring.rotation.y = t * 0.8 + way;
  o.lines.visible = c.zip > 0; if (zip) o.lines.scale.x = min(1, (ZIP.time - c.zip) / 0.08 + 0.25);
  const f = o.flame; f.visible = o.lit > 0.02 || zip > 0; if (f.visible) { const u = f.material.uniforms; u.t.value = t + i * 3.7; u.wind.value = o.wind; u.lit.value = o.lit; u.jet.value = zip; }
}
