// The building set for the night towns. You add shapes, neon and lamps, and it welds them into one mesh with the light painted in,
// so a whole street costs the phone about as much as one box.
//
//   const w = new World(skin);                    skin.ambient, skin.moon: the light that is everywhere
//   w.box(0x334455, [4, 8, 4], [0, 4, 0]);        colour, size, middle, turn (radians), options
//   w.lamp([0, 6, 3], 0xff3355, 5, 14);           a light that colours what is near it (nothing to see by itself)
//   w.neon([[0, 0, 0], [4, 0, 0]], 0xff3355);     a glowing tube through these points
//   w.text('DINER', 0xff3355, { h: 3, at: place(0, 9, 2) });
//   w.mesh(scene, stage);                         bakes the light and adds it, mirror image included
//
// Options, on any shape: glow: 3 (shines by itself, that many times brighter than paper), blink: 1 to 7 (see BLINK), hop: a number (jumps when the crowd cheers, each number in its own time),
// within: a place() the shape is measured from, shade: 0 to 1 (how much darker its foot is).
import * as T from '../../vendor/three.min.js';
import { rnd, jit } from './stage.js';
const { sin, cos, PI, max, min, abs, floor, hypot } = Math;
export { rnd, jit };
export const place = (x = 0, y = 0, z = 0, ry = 0, rz = 0, k = 1) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry, rz)), new T.Vector3(k, k, k)); // where something stands, and which way it faces
export const hot = (c, k = 1) => new T.Color(c).multiplyScalar(k); // a colour brighter than white
// what each blink channel does, given the time in seconds and how loud the crowd is (0 to 1)
export const BLINK = [
  () => 1,
  (t) => (sin(t * 1.7) + sin(t * 4.3) + sin(t * 23) * 0.6 > 1.75 ? 0.15 : sin(t * 60) * 0.04 + 0.96), // 1 a tube on its way out
  (t) => (floor(t * 5) % 3 === 0 ? 1 : 0.12), (t) => (floor(t * 5) % 3 === 1 ? 1 : 0.12), (t) => (floor(t * 5) % 3 === 2 ? 1 : 0.12), // 2, 3, 4 bulbs that chase each other
  (t) => (t % 2.4 < 1.2 ? 1 : 0.06), (t) => (t % 2.4 < 1.2 ? 0.06 : 1), // 5, 6 take turns
  (t, cheer) => 0.35 + cheer * (1 + sin(t * 40)), // 7 lights up when somebody scores
];
export const fx = { blink: { value: BLINK.map(() => 1) }, hopT: { value: 0 }, cheer: { value: 0 } };
export function tick(t, dt, cheer, calm) { BLINK.forEach((f, i) => { fx.blink.value[i] = calm ? (i === 6 ? 0.06 : i > 1 && i < 5 ? 0.6 : 1) : f(t, cheer); }); fx.hopT.value += dt * (3.2 + cheer * 8); fx.cheer.value = calm ? 0 : cheer; }
const move = (s) => { Object.assign(s.uniforms, fx); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 fx; uniform float blink[8]; uniform float hopT; uniform float cheer; varying float vBlink;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBlink = blink[int(fx.y + .5)]; if (fx.x > 0.) transformed.y += max(0., sin(hopT + fx.x * 2.4)) * (.12 + cheer * 1.7);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBlink;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vBlink;'); };
export const paint = () => { const m = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); m.onBeforeCompile = move; return m; }; export const painted = paint();
export const lace = (map, o = {}) => { const m = new T.MeshBasicMaterial({ map, vertexColors: true, toneMapped: false, transparent: true, side: T.DoubleSide, depthWrite: false, ...o }); m.onBeforeCompile = move; return m; }; // see-through things: fences, posters

const store = {}, prim = (k, f) => store[k] || (store[k] = (() => { const g = f(), q = g.index ? g.toNonIndexed() : g; q.computeBoundingBox(); return q; })());
const M = new T.Matrix4(), E = new T.Euler(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(), V = new T.Vector3(), C = new T.Color(), N3 = new T.Matrix3(), UP = new T.Vector3(0, 1, 0);
const cuts = (l) => max(1, min(10, Math.round(abs(l) / 3))); // big faces are cut up so light can fall across them

// letters as bent glass tube, on a grid 4 wide and 6 high
const GLYPH = { A: '00 26 40,12 32', B: '00 06 36 45 44 33 03,33 42 41 30 00', C: '45 36 16 05 01 10 30 41', D: '00 06 26 44 42 20 00', E: '46 06 00 40,03 33', F: '46 06 00,03 33', G: '45 36 16 05 01 10 30 41 43 23', H: '00 06,40 46,03 43', I: '20 26', J: '46 41 30 10 01', K: '00 06,46 03 40', L: '06 00 40', M: '00 06 23 46 40', N: '00 06 40 46', O: '10 01 05 16 36 45 41 30 10', P: '00 06 36 45 44 33 03', Q: '10 01 05 16 36 45 41 30 10,22 40', R: '00 06 36 45 44 33 03,23 40', S: '45 36 16 05 04 13 33 42 41 30 10 01', T: '06 46,26 20', U: '06 01 10 30 41 46', V: '06 20 46', W: '06 10 23 30 46', X: '00 46,06 40', Y: '06 23 46,23 20', Z: '06 46 00 40',
  0: '10 01 05 16 36 45 41 30 10', 1: '15 26 20', 2: '05 16 36 45 44 00 40', 3: '05 16 36 45 44 33 42 41 30 10 01,13 33', 4: '30 36 02 42', 5: '46 06 03 33 42 41 30 10 01', 6: '45 36 16 05 01 10 30 41 42 33 03', 7: '06 46 10', 8: '13 04 05 16 36 45 44 33 13 02 01 10 30 41 42 33', 9: '01 10 30 41 45 36 16 05 04 13 43', '-': '13 33', '.': '20 21', '!': '26 22,20 21', "'": '26 25', '&': '40 05 16 26 35 02 01 10 20 42', '/': '00 46', '+': '13 33,24 22', '?': '05 16 36 45 44 23 22,20 21', ':': '21 22,24 25' };
const THIN = "I1.!':";

export class World {
  constructor(skin = {}) { this.skin = { ambient: 0x2a3358, ground: 0x151a2c, moon: 0x4a5c94, moonAt: [-0.4, 0.8, 0.45], ...skin }; this.p = []; this.n = []; this.c = []; this.g = []; this.f = []; this.lamps = []; this.m = painted; }
  // any geometry: size, middle, turn
  put(g, color, size = [1, 1, 1], at = [0, 0, 0], turn = [0, 0, 0], { glow = 0, blink = 0, hop = 0, within = null, shade = 0.15 } = {}) {
    if (g.index) g = g.toNonIndexed(); M.compose(P.set(...at), Q.setFromEuler(E.set(...turn)), S.set(...size)); if (within) M.premultiply(within); N3.getNormalMatrix(M); g.boundingBox || g.computeBoundingBox(); const p = g.attributes.position, n = g.attributes.normal, b = g.boundingBox, h = b.max.y - b.min.y || 1; C.set(color);
    for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); const k = glow ? glow : 1 - shade * (1 - (V.y - b.min.y) / h); V.applyMatrix4(M); this.p.push(V.x, V.y, V.z); V.fromBufferAttribute(n, i).applyMatrix3(N3).normalize(); this.n.push(V.x, V.y, V.z); this.c.push(C.r * k, C.g * k, C.b * k); this.g.push(glow ? 1 : 0); this.f.push(hop, blink); } return this;
  }
  box(color, size, at, turn, o) { const [a, b, c] = size.map(cuts); return this.put(prim(`box${a}.${b}.${c}`, () => new T.BoxGeometry(1, 1, 1, a, b, c)), color, size, at, turn, o); }
  can(color, r, h, at, turn, o = {}) { const n = o.sides || 10, t = o.top ?? 1; return this.put(prim(`can${n}.${t}`, () => new T.CylinderGeometry(t, 1, 1, n)), color, [r, h, r], at, turn, o); } // o.sides, o.top: how wide the top is next to the bottom
  ball(color, r, at, turn, o) { return this.put(prim('ball', () => new T.IcosahedronGeometry(1, 1)), color, Array.isArray(r) ? r : [r, r, r], at, turn, o); }
  ring(color, r, thick, at, turn, o = {}) { const k = (thick / r).toFixed(2), n = o.sides || 28; return this.put(prim(`ring${k}.${n}`, () => new T.TorusGeometry(1, +k, 6, n)), color, [r, r, r], at, turn, o); }
  bar(color, a, b, r = 0.12, o = {}) { const A = new T.Vector3(...a), D = new T.Vector3(...b).sub(A), l = D.length(), q = new T.Quaternion().setFromUnitVectors(UP, D.normalize()), e = new T.Euler().setFromQuaternion(q); return this.put(prim('bar' + (o.sides || 6), () => new T.CylinderGeometry(1, 1, 1, o.sides || 6, 1, true)), color, [r, l, r], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [e.x, e.y, e.z], o); }
  slab(color, pts, depth, at, turn, o) { const s = new T.Shape(); pts.forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); s.closePath(); return this.put(new T.ExtrudeGeometry(s, { depth, bevelEnabled: false }), color, [1, 1, 1], at, turn, o); } // a flat outline [[x, y], …] pushed out along z
  // ── light ──
  lamp(at, color, power = 3, reach = 12, within = null) { const v = new T.Vector3(...at); if (within) v.applyMatrix4(within); this.lamps.push({ x: v.x, y: v.y, z: v.z, c: new T.Color(color).multiplyScalar(power), r: reach }); return this; }
  neon(pts, color, { r = 0.13, glow = 3.2, closed = false, light = 0, reach = 10, ...o } = {}) { const q = closed ? [...pts, pts[0]] : pts; for (let i = 1; i < q.length; i++) this.bar(color, q[i - 1], q[i], r, { glow, sides: 5, ...o }); if (light) { const m = q.reduce((s, p) => s.map((v, i) => v + p[i] / q.length), [0, 0, 0]); this.lamp(m, color, light, reach, o.within); } return this; }
  // neon lettering facing +z, standing on `at`. align: 0 left, 0.5 middle, 1 right. light: how strongly it lights the wall behind it
  text(str, color, { h = 2, at = place(), align = 0.5, r = h * 0.045, glow = 3.2, light = 1.6, reach = h * 4, slant = 0, gap = 1.7, ...o } = {}) {
    const k = h / 6, wide = [...str].map((c) => c === ' ' ? 2.4 : THIN.includes(c) ? 1 : 4), W = wide.reduce((a, b) => a + b, 0) + gap * (str.length - 1); let x = -W * align;
    [...str].forEach((ch, i) => { const g = GLYPH[ch.toUpperCase()]; if (g) for (const l of g.split(',')) { let p = l.split(' ').map((s) => [+s[0] - (THIN.includes(ch) ? 1.5 : 0), +s[1]]); const loop = p.length > 2 && p[0][0] === p.at(-1)[0] && p[0][1] === p.at(-1)[1], q = loop ? [] : [p[0]]; for (let j = 1; j < p.length; j++) { const [a, b] = p[j - 1], [c, d] = p[j]; if (loop || j > 1) q.push([a + (c - a) * 0.22, b + (d - b) * 0.22]); if (loop || j < p.length - 1) q.push([a + (c - a) * 0.78, b + (d - b) * 0.78]); } q.push(loop ? q[0] : p.at(-1)); this.neon(q.map(([a, b]) => [(x + a + b * slant) * k, b * k, 0]), color, { r, glow, within: at, ...o }); } x += wide[i] + gap; });
    if (light) for (let a = 0; a < max(1, Math.round(W * k / (h * 2.5))); a++) { const n = max(1, Math.round(W * k / (h * 2.5))); this.lamp([(-W * align + W * (a + 0.5) / n) * k, h / 2, h * 0.4], color, light, reach, at); } return W * k; // how wide it came out
  }
  // bulbs on a sagging wire between two points
  bulbs(a, b, { n = 10, sag = 1.6, colors = [0xffd58a], r = 0.2, glow = 3, light = 0.35, wire = 0x14141c, chase = false, within = null } = {}) { const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sin(t * PI) * sag, a[2] + (b[2] - a[2]) * t]; for (let i = 0; i <= n; i++) { if (i) this.bar(wire, at((i - 1) / n), at(i / n), 0.04, { sides: 3, within }); if (i && i < n) { const q = at(i / n), c = colors[i % colors.length]; this.ball(c, r, [q[0], q[1] - r, q[2]], undefined, { glow, blink: chase ? 2 + i % 3 : 0, within }); if (light && i % 3 === 1) this.lamp(q, c, light, 9, within); } } return this; }
  // ── people and cars ──
  // somebody standing at m, facing +z, about 4 high. pose: 0 arms down, 1 one arm up, 2 both up, 3 holding up a phone
  person(m, { shirt = 0xd9432a, skin = 0xb07a50, hair = 0x20161a, legs = 0x232a44, pose = floor(rnd() * 4), hop = 0.2 + rnd() * 6, hat = null } = {}) {
    const o = { within: m, hop, shade: 0.3 }; this.box(legs, [0.95, 1.6, 0.55], [0, 0.8, 0], undefined, o); this.put(prim('torso', () => new T.CylinderGeometry(0.72, 0.52, 1, 8)), shirt, [1, 1.5, 0.62], [0, 2.3, 0], undefined, o); this.ball(skin, 0.5, [0, 3.55, 0.02], undefined, o); this.ball(hair, [0.54, 0.42, 0.54], [0, 3.75, -0.08], undefined, o); if (hat !== null) { this.can(hat, 0.56, 0.36, [0, 3.95, 0], undefined, { ...o, sides: 8 }); this.box(hat, [0.7, 0.1, 0.6], [0, 3.82, 0.6], undefined, o); }
    for (const s of [-1, 1]) { const up = pose === 2 || (pose === 1 && s > 0), ph = pose === 3 && s > 0; if (up) this.bar(shirt, [s * 0.66, 2.8, 0], [s * 1.05, 4.2, 0.1], 0.2, o).ball(skin, 0.24, [s * 1.08, 4.4, 0.1], undefined, o); else if (ph) { this.bar(shirt, [0.66, 2.8, 0], [0.6, 3.5, 0.8], 0.19, o); this.box(0xcfe6ff, [0.34, 0.6, 0.08], [0.55, 3.9, 0.85], undefined, { ...o, glow: 1.6 }); } else this.bar(shirt, [s * 0.68, 2.85, 0], [s * 0.9, 1.7, 0.1], 0.19, o); } return this;
  }
  // a parked cruiser about 9 long, nose along +x, wheels on the ground at m. lights: headlamps on
  cruiser(m, color, { roof = color, lights = true, open = false, long = 9 } = {}) {
    const o = { within: m }, k = long / 9, side = [[-4.5, 0.7], [4.4, 0.7], [4.55, 1.3], [4.2, 1.75], [1.4, 1.95], [-1.9, 1.95], [-4.6, 2.05]].map(([x, y]) => [x * k, y]); this.slab(color, side, 3.3, [0, 0, -1.65], undefined, o); if (!open) this.slab(0x10141f, [[-2.4, 1.9], [1.5, 1.9], [0.5, 2.95], [-1.8, 2.95]].map(([x, y]) => [x * k, y]), 2.8, [0, 0, -1.4], undefined, o).box(roof, [2.5 * k, 0.16, 2.8], [-0.65 * k, 3.02, 0], undefined, o); else this.box(0x15161f, [3 * k, 0.2, 2.6], [-0.7 * k, 1.95, 0], undefined, o).box(0x8fb4c8, [0.1, 0.8, 2.7], [1.2 * k, 2.3, 0], [0, 0, 0.4], o);
    for (const x of [-2.8, 2.8]) for (const s of [-1, 1]) { this.can(0x0c0d12, 0.78, 0.5, [x * k, 0.78, s * 1.5], [PI / 2, 0, 0], { ...o, sides: 12 }); this.can(0xc9ced6, 0.4, 0.56, [x * k, 0.78, s * 1.5], [PI / 2, 0, 0], { ...o, sides: 8 }); } for (const s of [-1, 1]) this.box(0xc9ced6, [0.22, 0.3, 3.4], [s * 4.6 * k, 0.8, 0], undefined, o);
    for (const s of [-1, 1]) { this.can(0xfff1c4, 0.32, 0.12, [4.5 * k, 1.4, s * 1.15], [0, 0, PI / 2], { ...o, glow: lights ? 4 : 0, sides: 10 }); this.box(0xff2a1c, [0.1, 0.34, 0.5], [-4.6 * k, 1.6, s * 1.2], undefined, { ...o, glow: lights ? 2.4 : 0.5 }); } if (lights) this.lamp([7 * k, 1.2, 0], 0xfff1c4, 1.2, 8, m).lamp([-5.6 * k, 1, 0], 0xff2a1c, 0.6, 5, m); return this;
  }
  // ── done ──
  shine(x, y, z, nx, ny, nz, out) { // the light falling on one spot
    const s = this.sun || (this.sun = { a: new T.Color(this.skin.ambient), g: new T.Color(this.skin.ground), m: new T.Color(this.skin.moon), d: new T.Vector3(...this.skin.moonAt).normalize() }), up = ny * 0.5 + 0.5, mo = max(0, nx * s.d.x + ny * s.d.y + nz * s.d.z); let r = s.g.r + (s.a.r - s.g.r) * up + s.m.r * mo, g = s.g.g + (s.a.g - s.g.g) * up + s.m.g * mo, b = s.g.b + (s.a.b - s.g.b) * up + s.m.b * mo;
    for (const l of this.lamps) { const dx = l.x - x, dy = l.y - y, dz = l.z - z, q = dx * dx + dy * dy + dz * dz, R = l.r * l.r; if (q > R) continue; const d = Math.sqrt(q) || 1e-3, f = 1 - q / R, k = (0.25 + 0.75 * max(0, (dx * nx + dy * ny + dz * nz) / d)) * f * f; r += l.c.r * k; g += l.c.g * k; b += l.c.b * k; } out[0] = r; out[1] = g; out[2] = b; return out;
  }
  geo() { const n = this.p.length / 3, c = new Float32Array(n * 3), l = [0, 0, 0], { p, n: q } = this; for (let i = 0; i < n; i++) { const a = i * 3; if (this.g[i]) l[0] = l[1] = l[2] = 1; else this.shine(p[a], p[a + 1], p[a + 2], q[a], q[a + 1], q[a + 2], l); for (let j = 0; j < 3; j++) c[a + j] = this.c[a + j] * l[j]; } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3)); g.setAttribute('fx', new T.Float32BufferAttribute(this.f, 2)); return g; }
  // stage: pass it to have the floor mirror this too
  mesh(parent, stage = null, m = this.m) { const o = new T.Mesh(this.geo(), m); parent.add(o); if (stage) stage.mirror.add(o); this.p = []; this.n = []; this.c = []; this.g = []; this.f = []; return o; }
  // A flat floor lit by this world's lamps. rect: [x0, z0, x1, z1]. map is stretched over it once unless repeat is given. Call it after all the lamps are in
  ground(parent, [x0, z0, x1, z1], { y = -0.06, map = null, color = 0xffffff, step = 4, repeat = null, stage = null, mask = null, ...wet } = {}) {
    const w = x1 - x0, d = z1 - z0, g = new T.PlaneGeometry(w, d, max(1, Math.round(w / step)), max(1, Math.round(d / step))).rotateX(-PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2), p = g.attributes.position, c = new Float32Array(p.count * 3), l = [0, 0, 0]; for (let i = 0; i < p.count; i++) { this.shine(p.getX(i), p.getY(i), p.getZ(i), 0, 1, 0, l); c.set(l, i * 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); if (map && repeat) { map.wrapS = map.wrapT = T.RepeatWrapping; map.repeat.set(...repeat); }
    const m = new T.MeshBasicMaterial({ color, map, vertexColors: true, toneMapped: false }); if (stage && mask) stage.mirror.wet(m, mask, wet); const o = new T.Mesh(g, m); parent.add(o); return o;
  }
}
