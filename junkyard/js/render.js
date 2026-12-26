// The junkyard: crushed cars and guard rails round an oily concrete court, tow trucks with a swinging boom, and a crowd of strays.
// Built on Shoebox's stage, which keeps the camera, the shot cue and the effects. Things that don't move are welded into a few big meshes.
import * as T from '../../vendor/three.min.js';
import { BOX, HOOP, RAMP, SHOT, ZIP } from '../../shoebox/js/config.js';
import { HOOPS, RAMPS, clamp } from '../../shoebox/js/sim.js';
import { Stage, mix, cv, tex, rnd, jit, mat, flatShape } from '../../shoebox/js/render.js';
const { sin, cos, PI, max, min, abs, hypot, exp } = Math;
export const TEAMS = [
  { name: 'Bolts', color: 0x2f7fd0, css: '#2f7fd0', dark: '#174a84', light: '#7fb8ee' },
  { name: 'Rust', color: 0xd8432b, css: '#d8432b', dark: '#8a2212', light: '#f39678' },
];
const HAZARD = 0xf2b61c, INK = '#26221f', STEEL = 0xaab0b2, IRON = 0x4c4a4b, RUBBER = 0x29282b;
const WRECKS = [0x7f918c, 0xa8653a, 0xbca67c, 0x66765a, 0x8d5038, 0xcdb878, 0x74879a, 0xc7c3b6]; // sun-bleached, so nothing here passes for a truck

// ── welding: many small shapes, one mesh ──
const M = new T.Matrix4(), E = new T.Euler(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(), V = new T.Vector3(), C = new T.Color();
const cache = {}, prim = (k, f) => cache[k] || (cache[k] = f().toNonIndexed());
const cube = () => prim('cube', () => new T.BoxGeometry(1, 1, 1)), tube = (n = 10, top = 1) => prim('tube' + n + top, () => new T.CylinderGeometry(top, 1, 1, n)), ball = () => prim('ball', () => new T.SphereGeometry(1, 8, 6));
const donut = () => prim('donut', () => new T.LatheGeometry([[0.52, -0.36], [0.92, -0.42], [1, -0.26], [1, 0.26], [0.92, 0.42], [0.52, 0.36], [0.52, -0.36]].map((p) => new T.Vector2(...p)), 12)); // a tyre lying down
class Weld {
  constructor() { this.p = []; this.n = []; this.c = []; }
  // size, place, turn. shade: how much darker the underside gets
  put(g, color, [sx, sy, sz], [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0], shade = 0.22, within = null) {
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)); if (within) M.premultiply(within); const N = new T.Matrix3().getNormalMatrix(M), p = g.attributes.position, n = g.attributes.normal; C.set(color); g.boundingBox || g.computeBoundingBox(); const b = g.boundingBox, h = b.max.y - b.min.y || 1;
    for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); const k = 1 - shade * (1 - (V.y - b.min.y) / h); V.applyMatrix4(M); this.p.push(V.x, V.y, V.z); V.fromBufferAttribute(n, i).applyMatrix3(N).normalize(); this.n.push(V.x, V.y, V.z); this.c.push(C.r * k, C.g * k, C.b * k); } return this;
  }
  box(color, size, at, turn, w) { return this.put(cube(), color, size, at, turn, 0.2, w); }
  can(color, r, h, at, turn, n = 10, w) { return this.put(tube(n), color, [r, h, r], at, turn, 0.2, w); }
  tyre(at, r = 1, turn, w) { return this.put(donut(), RUBBER, [r, r, r], at, turn, 0.3, w); }
  bar(color, a, b, r = 0.12, n = 6) { const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), l = d.length(), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()), e = new T.Euler().setFromQuaternion(q); return this.put(tube(n), color, [r, l, r], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [e.x, e.y, e.z], 0.1); }
  geo() { const g = new T.BufferGeometry(); for (const [k, a] of [['position', this.p], ['normal', this.n], ['color', this.c]]) g.setAttribute(k, new T.Float32BufferAttribute(a, 3)); return g; }
  mesh(parent, m = painted, shadow = true) { const o = new T.Mesh(this.geo(), m); o.castShadow = shadow; o.receiveShadow = true; parent.add(o); return o; }
}
const painted = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.08 });
const at = (x, y, z, ry = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry, rz)), new T.Vector3(1, 1, 1));

// a car that has been under the press: body, squashed cabin, roof, lamps and what is left of the wheels
function wreck(w, m, len, color, flat = 1) {
  const dk = new T.Color(color).multiplyScalar(0.6).getHex(); w.box(dk, [len, 0.7, 3], [0, 0.45, 0], [0, 0, jit(0.03)], m); w.box(color, [len * 0.97, 0.55, 3.15], [jit(0.2), 1 * flat, 0], [jit(0.04), jit(0.05), jit(0.05)], m);
  w.box(0x20262a, [len * 0.5, 0.42, 2.8], [-0.2, 1.42 * flat, 0], [0, jit(0.06), 0], m); w.box(color, [len * 0.46, 0.26, 2.75], [-0.2 + jit(0.4), 1.75 * flat, 0], [jit(0.1), jit(0.1), jit(0.12)], m);
  for (const s of [-1, 1]) { w.box(0xe8dfc2, [0.18, 0.3, 0.6], [len * 0.49, 0.95 * flat, s * 1.1], [0, 0, 0], m); w.box(0x9c2f22, [0.18, 0.28, 0.5], [-len * 0.49, 0.95 * flat, s * 1.1], [0, 0, 0], m); w.put(donut(), RUBBER, [0.72, 0.8, 0.72], [len * 0.31 * s, 0.35, 1.45], [PI / 2 + jit(0.4), 0, 0], 0.2, m); }
  if (rnd() < 0.6) w.box(0x9a5a30, [1 + rnd() * 1.6, 0.05, 1 + rnd()], [jit(len * 0.6), 1.29 * flat, jit(1.4)], [0, rnd(), 0], m);
}
// scrap pressed into a bale
function bale(w, m, L, H, D) { let y = 0; const n = 3; for (let i = 0; i < n; i++) { const h = H / n, c = WRECKS[(rnd() * WRECKS.length) | 0]; w.box(c, [L - rnd() * 0.5, h + 0.04, D - rnd() * 0.4], [jit(0.3), y + h / 2, jit(0.2)], [0, jit(0.05), jit(0.05)], m); y += h; } for (let i = 0; i < 4; i++) w.box([0x20262a, 0xa8653a, STEEL, 0x3a3230][i], [0.4 + rnd() * 1.4, 0.2 + rnd() * 0.5, 0.2], [jit(L * 0.8), rnd() * H, D / 2], [0, jit(0.3), jit(1)], m); for (const x of [-L * 0.25, L * 0.25]) w.box(0x3a3632, [0.14, H + 0.1, D + 0.12], [x, H / 2, 0], [0, 0, 0], m); }
function drum(w, m, x, y, z, color) { w.can(color, 1.02, 2.7, [x, y + 1.35, z], [0, rnd() * 6, 0], 12, m); for (const k of [0.9, 1.8, 2.68]) w.can(new T.Color(color).multiplyScalar(0.72).getHex(), 1.1, 0.16, [x, y + k, z], [0, 0, 0], 12, m); w.can(0x33302e, 0.2, 0.06, [x + 0.5, y + 2.8, z + 0.2], [0, 0, 0], 8, m); }
const DRUMS = [0x4f7f7a, 0xa8653a, 0xd3c9a8, 0x5e6b4a];

// ── painted surfaces ──
const speck = (g, w, h, n, dark, light, size = 2) => { for (let i = 0; i < n; i++) { g.fillStyle = rnd() < 0.55 ? `rgba(35,25,18,${rnd() * dark})` : `rgba(255,240,215,${rnd() * light})`; const r = 0.5 + rnd() * size; g.fillRect(rnd() * w, rnd() * h, r, r); } };
const smudge = (g, x, y, r, c, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(0.55, `rgba(${c},${a * 0.7})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.beginPath(); g.ellipse(x, y, r, r * (0.55 + rnd() * 0.4), rnd() * 3, 0, 7); g.fill(); };
const stripes = (g, x, y, w, h, s, a = '#f2b61c', b = '#26221f') => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = a; g.fillRect(x, y, w, h); g.fillStyle = b; for (let i = -h; i < w + h; i += s * 2) { g.beginPath(); g.moveTo(x + i, y + h); g.lineTo(x + i + s, y + h); g.lineTo(x + i + s + h, y); g.lineTo(x + i + h, y); g.fill(); } g.restore(); };
function courtTex() {
  const s = 24, W = BOX.halfL * 2 * s, H = BOX.halfW * 2 * s, [c, g] = cv(W, H), X = (x) => W / 2 + x * s, Z = (z) => H / 2 + z * s;
  g.fillStyle = '#989a96'; g.fillRect(0, 0, W, H); speck(g, W, H, 16000, 0.13, 0.13, 3);
  const slab = 10.25 * s; for (let i = 0; i * slab < W; i++) for (let j = 0; j < 5; j++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '60,45,35' : '255,245,225'},${rnd() * 0.07})`; g.fillRect(i * slab, j * 10 * s, slab, 10 * s); }
  for (let i = 0; i < 34; i++) smudge(g, rnd() * W, rnd() * H, 40 + rnd() * 130, '88,66,46', 0.1 + rnd() * 0.12); // dust and rust that the rain left
  g.strokeStyle = 'rgba(56,46,40,.5)'; g.lineWidth = 3; g.beginPath(); for (let i = 1; i < 8; i++) { g.moveTo(i * slab, 0); g.lineTo(i * slab, H); } for (let j = 1; j < 5; j++) { g.moveTo(0, j * 10 * s); g.lineTo(W, j * 10 * s); } g.stroke();
  g.lineWidth = 1.6; for (let i = 0; i < 16; i++) { let x = rnd() * W, y = rnd() * H, a = rnd() * 7; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { a += jit(1.3); x += cos(a) * 17; y += sin(a) * 17; g.lineTo(x, y); } g.stroke(); }
  // paint goes on its own sheet, gets scuffed, then onto the concrete
  const [d, q] = cv(W, H), LINE = '#f4ecd8'; q.lineCap = 'round'; const line = (w, col, f) => { q.strokeStyle = col; q.lineWidth = w; q.beginPath(); f(); q.stroke(); };
  for (const k of [-1, 1]) { const t = TEAMS[k < 0 ? 0 : 1]; q.globalAlpha = 0.62; q.fillStyle = t.css; q.fillRect(min(X(k * 41), X(k * 22)), Z(-7.5), 19 * s, 15 * s); q.globalAlpha = 1; line(12, LINE, () => q.rect(min(X(k * 42), X(k * 22)), Z(-7.5), 20 * s, 15 * s)); line(12, LINE, () => q.arc(X(k * HOOP.x), Z(0), HOOP.three * s, k < 0 ? -PI / 2 - 0.22 : PI / 2 - 0.22, k < 0 ? PI / 2 + 0.22 : PI * 1.5 + 0.22)); q.fillStyle = LINE; q.beginPath(); q.arc(X(k * HOOP.x), Z(0), HOOP.R * s, 0, 7); q.fill(); q.fillStyle = t.css; q.beginPath(); q.arc(X(k * HOOP.x), Z(0), 1.9 * s, 0, 7); q.fill(); }
  line(12, LINE, () => { q.moveTo(X(0), 0); q.lineTo(X(0), H); }); q.globalCompositeOperation = 'destination-out'; q.beginPath(); q.arc(X(0), Z(0), 7 * s, 0, 7); q.fill(); q.globalCompositeOperation = 'source-over'; line(13, LINE, () => q.arc(X(0), Z(0), 7 * s, 0, 7)); q.fillStyle = '#f2b61c'; q.beginPath(); q.arc(X(0), Z(0), 6.2 * s, 0, 7); q.fill();
  q.save(); q.translate(X(0), Z(0) - 4); q.strokeStyle = INK; q.lineWidth = 25; line(25, INK, () => { q.arc(0, 26, 46, -0.35, PI * 1.12); }); line(25, INK, () => { q.moveTo(43, 10); q.lineTo(8, -28); q.lineTo(8, -56); }); q.fillStyle = INK; q.beginPath(); q.moveTo(-68, 22); q.lineTo(-44, -20); q.lineTo(-22, 18); q.fill(); q.lineWidth = 13; q.beginPath(); q.arc(8, -78, 20, 0, 7); q.stroke(); q.restore(); // a tow hook
  q.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 5200; i++) { q.fillStyle = `rgba(0,0,0,${rnd() * 0.75})`; const r = 1 + rnd() * rnd() * 9; q.fillRect(rnd() * W, rnd() * H, r * (1 + rnd() * 2), r * 0.7); } for (let i = 0; i < 26; i++) smudge(q, rnd() * W, rnd() * H, 30 + rnd() * 90, '0,0,0', 0.4);
  g.globalAlpha = 0.95; g.drawImage(d, 0, 0); g.globalAlpha = 1;
  for (let i = 0; i < 15; i++) { const x = rnd() * W, y = rnd() * H, r = 22 + rnd() * 58; smudge(g, x, y, r, '24,20,24', 0.42); smudge(g, x + jit(r * 2), y + jit(r * 2), r * 0.35, '24,20,24', 0.4); } // oil
  g.lineCap = 'butt'; for (let i = 0; i < 9; i++) { const x = rnd() * W, y = rnd() * H, r = 130 + rnd() * 300, a = rnd() * 7; for (const o of [0, 44]) { g.strokeStyle = 'rgba(30,26,26,.17)'; g.lineWidth = 13; g.setLineDash([7, 3]); g.beginPath(); g.arc(x, y, r + o, a, a + 0.6 + rnd()); g.stroke(); } } g.setLineDash([]); return tex(c);
}
function dirtTex() { const [c, g] = cv(1024, 1024); g.fillStyle = '#93704c'; g.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 60; i++) smudge(g, rnd() * 1024, rnd() * 1024, 50 + rnd() * 120, rnd() < 0.5 ? '70,48,30' : '190,155,110', 0.22); speck(g, 1024, 1024, 9000, 0.3, 0.18, 4); return tex(c, true); }
function plateTex() { // tread plate with a hazard edge. The top of a ramp, nose at the right
  const [c, g] = cv(512, 512); g.fillStyle = '#8f9698'; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { g.save(); g.translate(x * 32 + 16, y * 32 + 16); g.rotate((x + y) % 2 ? 0.78 : -0.78); g.fillStyle = 'rgba(30,30,34,.35)'; g.fillRect(-10, -1, 20, 6); g.fillStyle = '#c3c9ca'; g.fillRect(-10, -3, 20, 5); g.restore(); }
  for (let i = 0; i < 16; i++) smudge(g, rnd() * 512, rnd() * 512, 20 + rnd() * 60, '140,78,36', 0.4); stripes(g, 0, 0, 512, 44, 26); stripes(g, 0, 468, 512, 44, 26); return tex(c);
}
function boardTex(css) { // a bonnet somebody has sprayed a square on
  const [c, g] = cv(640, 400); g.fillStyle = '#ddd6c4'; g.fillRect(0, 0, 640, 400); speck(g, 640, 400, 1500, 0.25, 0.2, 3); g.fillStyle = 'rgba(70,60,50,.16)'; g.beginPath(); g.moveTo(230, 400); g.lineTo(260, 0); g.lineTo(380, 0); g.lineTo(410, 400); g.fill(); for (const [x, y, r] of [[40, 380, 120], [620, 350, 110], [330, 395, 90], [560, 30, 70], [90, 40, 60]]) smudge(g, x, y, r, '150,78,34', 0.75);
  g.strokeStyle = css; g.lineWidth = 30; g.strokeRect(15, 15, 610, 370); g.strokeStyle = INK; g.lineWidth = 17; g.strokeRect(212, 150, 216, 170); g.fillStyle = INK; for (const x of [222, 300, 380, 424]) g.fillRect(x, 322, 4, 10 + rnd() * 34); g.fillStyle = '#8d8f8e'; for (const x of [15, 625]) for (const y of [15, 200, 385]) { g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); } return tex(c);
}
function bonnetTex(num, css) { const [c, g] = cv(128, 128); g.fillStyle = css; g.fillRect(0, 0, 128, 128); g.fillStyle = '#f4ecd8'; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.fill(); g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); g.fillStyle = INK; g.font = '800 88px Barlow,sans-serif'; g.textAlign = 'center'; g.fillText(num, 61, 95); return tex(c); }

export class Yard extends Stage {
  get teams() { return TEAMS; }
  get tags() { return [0x6db4f5, 0xf0664c]; }
  constructor(el, mobile) {
    super(el, mobile); this.cross.children.forEach((b, i) => { b.material.color.set(i < 2 ? 0x26221f : 0xd8432b); }); this.arrow.material.map = null;
    // a ring of steel nuts round a carrier who can't be robbed yet
    this.guard.clear(); const w = new Weld(); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; w.put(tube(6), i % 2 ? 0xe6e8e4 : HAZARD, [0.62, 0.3, 0.62], [cos(a) * 4.1, 0.18, sin(a) * 4.1], [0, a, 0]); w.can(0x33302e, 0.3, 0.32, [cos(a) * 4.1, 0.19, sin(a) * 4.1]); } w.mesh(this.guard, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, emissive: 0x3a3222 }));
  }
  lights() { const s = this.scene; s.background = new T.Color(0x93704c); s.add(new T.HemisphereLight(0xe9ecff, 0x9c7650, 1.55)); const sun = new T.DirectionalLight(0xffc98a, 3); sun.position.set(-56, 66, 34); return sun; }
  floor() { new Weld().box(0x6f675d, [BOX.halfL * 2 + 1.6, 1.2, BOX.halfW * 2 + 1.6], [0, -0.64, 0]).mesh(this.scene); const f = this.add(new T.PlaneGeometry(BOX.halfL * 2, BOX.halfW * 2).rotateX(-PI / 2), mat(0xffffff, courtTex()), 0, 0, 0); f.castShadow = false; }

  // everything outside the rails
  desk() {
    const d = dirtTex(); d.repeat.set(5, 5); this.add(new T.PlaneGeometry(420, 420).rotateX(-PI / 2), mat(0xffffff, d), 0, -1.3, 0, this.scene, false);
    const w = new Weld(), pile = (x, z, r, n) => { for (let i = 0; i < n; i++) { const a = rnd() * 7, q = r * Math.sqrt(rnd()), h = max(0, (1 - q / r)) * r * 0.55; wreck(w, at(x + cos(a) * q, h - 1.3, z + sin(a) * q, rnd() * 6, jit(0.5)), 7, WRECKS[(rnd() * 8) | 0], 1.1); } };
    const tyres = (x, z, n) => { for (let i = 0; i < n; i++) w.tyre([x + jit(0.5), -0.75 + i * 1.1, z + jit(0.5)], 1.45, [jit(0.1), rnd() * 6, jit(0.1)]); };
    pile(-64, -34, 12, 13); pile(70, -22, 9, 9); pile(-66, 14, 8, 7); pile(-60, 36, 9, 8); pile(12, -56, 14, 10); pile(-30, -56, 13, 9); pile(63, 30, 7, 6); pile(-40, 42, 6, 4); pile(30, 44, 7, 5);
    for (const [x, z, n] of [[-50, 27, 3], [-53, 24, 5], [50, 14, 4], [53.5, 16, 6], [52, 20, 2], [-51, -4, 4], [8, 33, 2], [12, 35, 3], [-18, 34, 2], [48, 31, 3]]) tyres(x, z, n);
    for (let i = 0; i < 5; i++) w.tyre([-24 + i * 9 + jit(4), -0.75, 34 + jit(5)], 1.4, [0, rnd() * 6, 0]);
    drum(w, null, -49, -1.3, 14, DRUMS[1]); drum(w, null, -51.2, -1.3, 12.4, DRUMS[2]); drum(w, null, 49.5, -1.3, -4, DRUMS[0]); drum(w, null, 51.8, -1.3, -2.6, DRUMS[3]); drum(w, null, 50.4, -1.3, -0.6, DRUMS[1]);
    { const m = at(-55, -1.3, -19, 1.35), L = 22; w.box(0xe0a62a, [L, 5.2, 6.4], [0, 4, 0], [0, 0, 0.03], m); w.box(0xf3e8cd, [L * 0.98, 0.5, 6], [0, 6.9, 0], [0, 0, 0.03], m); w.box(0x20262a, [L * 0.92, 1.8, 6.5], [0, 5, 0], [0, 0, 0.03], m); for (let i = 0; i < 8; i++) w.box(0xe0a62a, [0.4, 1.9, 6.6], [-9.5 + i * 2.7, 5, 0], [0, 0, 0.03], m); w.box(0x26221f, [L * 1.005, 0.3, 6.6], [0, 2.9, 0], [0, 0, 0.03], m); w.box(0xe0a62a, [3, 2.6, 5.4], [12, 2.7, 0], [0, 0, 0.03], m); for (const x of [-7, 7]) for (const z of [-3.1, 3.1]) w.put(donut(), RUBBER, [1.6, 1.4, 1.6], [x, 1.2, z], [PI / 2, 0, 0], 0.2, m); } // the old school bus
    // the magnet crane
    { const x = 56, z = -36; w.box(IRON, [8, 1.6, 7], [x, -0.4, z]); for (const s of [-1, 1]) w.box(RUBBER, [10, 1.7, 1.8], [x, -0.4, z + s * 3.6]); w.box(HAZARD, [6.4, 4.2, 5], [x + 1, 2.6, z]); w.box(0x20262a, [2.6, 2, 5.1], [x - 1.6, 3.4, z]); w.box(0x26221f, [2.4, 3, 4.6], [x + 5, 2.2, z]); for (const s of [-1, 1]) { w.bar(HAZARD, [x - 1.4, 4, z + s * 1.1], [x - 5, 21, z + 9 + s * 0.4], 0.26); w.bar(HAZARD, [x - 1.4, 5.4, z + s * 1.1], [x - 5, 21.6, z + 9 + s * 0.4], 0.2); } for (let i = 0; i < 9; i++) { const k = i / 9, q = (i + 1) / 9, f = (k, s) => [mix(x - 1.4, x - 5, k), mix(4.6, 21.3, k), z + 9 * k + s * mix(1.1, 0.4, k)]; w.bar(0xc9941a, f(k, i % 2 ? 1 : -1), f(q, i % 2 ? -1 : 1), 0.12, 4); } }
    w.mesh(this.scene);
    const h = this.hang = new T.Group(); h.position.set(48.5, 19.5, -27); const q = new Weld(); q.bar(0x33302e, [0, 0, 0], [0, -9, 0], 0.12); q.can(0xc4402c, 2.3, 0.9, [0, -9.4, 0], undefined, 16); q.can(IRON, 2.6, 0.5, [0, -10.1, 0], undefined, 16); wreck(q, at(0, -12.6, 0, 0.5), 7, 0x74879a, 1.15); q.mesh(h); this.scene.add(h);
    // a fire in a drum, where the dogs keep warm
    const b = new Weld(); drum(b, null, 0, 0, 0, 0x7a4630); b.mesh(this.scene).position.set(-49.5, -1.3, 5); const f = this.fire = this.flames(5, 0.55, 0.8); f.position.set(-49.5, 1.3, 5); this.scene.add(f);
  }

  // The walls: a rail you slide along, with scrap piled behind it, low on whichever side you look over
  box(up) {
    const G = new T.Group(), L = BOX.halfL, W = BOX.halfW, tall = up ? 10.5 : 7.8, low = 2.2, w = new Weld(); this.scene.add(G);
    const wall = (len, h0, h1, x, z, ry) => { // local x runs along it, local z points out of the court
      const F = at(x, 0, z, ry), on = (a, y, o, r = 0, q = 0) => F.clone().multiply(at(a, y, o, r, q)), hh = (a) => mix(h0, h1, a / len + 0.5);
      for (const [y, d, c] of [[1.62, 0.32, 0xc9cdcb], [1.24, 0.14, 0x8f9696], [0.86, 0.32, 0xc9cdcb]]) w.box(c, [len, 0.36, d], [0, y, d / 2 - 0.02], [0, 0, 0], F); // the rail
      for (let a = -len / 2 + 2; a < len / 2; a += 5.1) { w.box(0x6d5a48, [0.5, 2.1, 0.5], [a, 0.9, 0.5], [0, 0, 0], F); w.box(a % 10.2 < 5.1 && a % 10.2 > -5.1 ? HAZARD : 0xf4ecd8, [0.7, 0.3, 0.08], [a, 1.24, 0.02], [0, 0, 0], F); }
      for (let a = -len / 2; a < len / 2 - 1;) {
        const h = hh(a + 3), k = rnd(); if (h < 3.4) { const n = h > 2.6 ? 2 : 1; for (let i = 0; i < n; i++) w.tyre([a + 1.4, 0.55 + i * 1.02 - 0.5, 2 + jit(0.4)], 1.35, [jit(0.1), rnd() * 6, jit(0.1)], F); a += 2.85; continue; }
        if (k < 0.2) { for (let y = 0; y + 2.4 < h; y += 2.75) for (const x of [0, 2.2]) drum(w, on(a + 1.2 + x, y - 0.2, 1.8 + jit(0.2)), 0, 0, 0, DRUMS[(rnd() * 4) | 0]); a += 4.7; }
        else if (k < 0.34) { for (let y = 0; y < h - 0.4; y += 1.12) for (const x of [0, 2.9]) w.tyre([a + 1.5 + x + jit(0.3), y + 0.3, 2 + jit(0.3)], 1.42, [jit(0.08), rnd() * 6, jit(0.08)], F); a += 6; }
        else if (k < 0.62) { const l = 5.6 + rnd(); for (let y = 0; y + 1.6 < h; y += 2.5) bale(w, on(a + l / 2, y - 0.1, 2.3 + jit(0.3), PI + jit(0.05)), l - 0.2, 2.45, 3.2); a += l; }
        else { const l = 7.4; for (let y = 0; y + 1.4 < h; y += 1.95) wreck(w, on(a + l / 2, y - 0.2, 2.2 + jit(0.5), (rnd() < 0.5 ? 0 : PI) + jit(0.08), jit(0.03)), l - 0.3, WRECKS[(rnd() * 8) | 0]); a += l; }
      }
    };
    wall(2 * L, up ? tall : tall, up ? low : tall, 0, -W, PI); // far long side. It is seen from inside, so along runs backwards
    wall(2 * L, low, up ? tall : low, 0, W, 0); wall(2 * W, up ? tall : low, tall, L, 0, PI / 2); wall(2 * W, up ? low : tall, low, -L, 0, -PI / 2);
    for (const [x, z, h] of [[L, -W, tall], [-L, -W, up ? low : tall], [L, W, up ? tall : low], [-L, W, low]]) for (let y = 0; y < h - 0.6; y += 1.15) w.tyre([x + Math.sign(x) * 1.7 + jit(0.2), y + 0.2, z + Math.sign(z) * 1.7 + jit(0.2)], 1.6, [0, rnd() * 6, 0]);
    // the shelf the crowd stands on
    if (up) w.box(0x5b4a3b, [6, 0.6, 2 * W], [L + 4.4, tall - 1.9, 0]); else w.box(0x5b4a3b, [2 * L, 0.6, 6], [0, tall - 1.7, -W - 4.6]);
    w.mesh(G); const fans = G.userData.fans = [], n = up ? 13 : 22;
    for (let row = 0; row < 2; row++) for (let i = 0; i < n; i++) { const t = (i + (row ? 0.5 : 0) + jit(0.3)) / (n - 1) * 2 - 1, out = 2 + row * 3.1; if (abs(t) > 1) continue; const f = this.stray((rnd() * 3) | 0); if (up) { f.position.set(L + out, tall - 0.7 + row * 1.7, t * (W - 1)); f.rotation.y = -PI / 2; } else f.position.set(t * (L - 1), tall - 0.7 + row * 1.7, -W - out); f.userData.y = f.position.y; f.userData.k = rnd() * 7; G.add(f); fans.push(f); }
    return G;
  }
  stray(kind) { // raccoons, dogs and scrap robots, facing you
    const w = new Weld(), eyes = (x, y, z, r, c = 0x17130f) => { for (const s of [-1, 1]) { w.put(ball(), c, [r, r, r * 0.6], [s * x, y, z]); w.put(ball(), 0xffffff, [r * 0.32, r * 0.32, r * 0.3], [s * x + r * 0.3, y + r * 0.35, z + r * 0.45]); } };
    if (kind === 0) { const c = [0x8d8c8a, 0x77736f, 0xa39c92][(rnd() * 3) | 0]; w.put(ball(), c, [1.15, 1.5, 0.9], [0, 0.1, 0]); w.put(ball(), 0xd8d3c8, [0.7, 1, 0.5], [0, 0, 0.55]); w.put(ball(), c, [1.35, 1.05, 1], [0, 2, 0.1]); w.put(ball(), 0x2c2829, [1.12, 0.42, 0.5], [0, 2.1, 0.72]); w.put(ball(), 0xf2ede2, [0.52, 0.4, 0.6], [0, 1.68, 1]); w.put(ball(), 0x17130f, [0.18, 0.15, 0.16], [0, 1.82, 1.55]); eyes(0.48, 2.14, 1.16, 0.2, 0xfff6d8); for (const s of [-1, 1]) { w.put(ball(), 0x17130f, [0.11, 0.12, 0.1], [s * 0.46, 2.13, 1.29]); w.put(tube(6, 0.2), c, [0.42, 0.7, 0.24], [s * 0.85, 2.95, 0], [0, 0, -s * 0.35]); w.put(ball(), 0x2c2829, [0.3, 0.34, 0.3], [s * 1.15, 0.9, 0.6]); } }
    else if (kind === 1) { const c = [0xb07a45, 0x5b4636, 0xd8c39a, 0x8a5a3a][(rnd() * 4) | 0], dk = new T.Color(c).multiplyScalar(0.55).getHex(); w.put(ball(), c, [1.2, 1.5, 0.9], [0, 0, 0]); w.box(0xc4402c, [1.7, 0.3, 1.3], [0, 1.1, 0.1]); w.put(ball(), c, [1.1, 1.05, 1], [0, 2.05, 0]); w.put(ball(), 0xf0e4cc, [0.62, 0.5, 0.85], [0, 1.75, 0.85]); w.put(ball(), 0x17130f, [0.26, 0.2, 0.2], [0, 1.98, 1.65]); w.box(0xe0705f, [0.34, 0.5, 0.1], [0.1, 1.2, 1.35], [0.3, 0, 0]); eyes(0.42, 2.35, 0.85, 0.19); for (const s of [-1, 1]) w.put(ball(), dk, [0.28, 0.75, 0.45], [s * 1.12, 1.95, 0], [0, 0, s * 0.25]); }
    else { const c = [0xb9bfbd, 0xcdb878, 0x7fa39c][(rnd() * 3) | 0]; w.box(c, [1.9, 1.9, 1.3], [0, 0.1, 0]); w.box(0x33302e, [1.2, 0.7, 0.1], [0, 0.3, 0.68]); w.can(IRON, 0.3, 0.6, [0, 1.25, 0]); w.box(c, [2.2, 1.45, 1.5], [0, 2.1, 0]); w.box(0x26221f, [1.8, 0.66, 0.1], [0, 2.3, 0.76]); for (const s of [-1, 1]) { w.can(0xffd45a, 0.27, 0.14, [s * 0.48, 2.3, 0.84], [PI / 2, 0, 0]); w.can(IRON, 0.22, 0.4, [s * 1.25, 2.1, 0], [0, 0, PI / 2]); w.bar(IRON, [s * 1, 0.6, 0.1], [s * 1.7, 1.7, 0.4], 0.17); } w.box(0x26221f, [1, 0.14, 0.06], [0, 1.65, 0.78]); w.bar(IRON, [0.4, 2.8, 0], [0.6, 3.6, 0], 0.07); w.put(ball(), 0xe0503a, [0.22, 0.22, 0.22], [0.6, 3.65, 0]); }
    const f = new T.Group(); w.mesh(f).castShadow = false; return f;
  }

  kickers() {
    this.chev = []; const top = mat(0xffffff, plateTex(), { roughness: 0.55 }), [c, g] = cv(256, 128); stripes(g, 0, 0, 256, 128, 32); const lip = mat(0xffffff, tex(c)), w = new Weld(), a = Math.atan(RAMP.h / RAMP.len), l = hypot(RAMP.h, RAMP.len), hw = RAMP.wid / 2;
    for (const r of RAMPS) {
      const cm = mat(0xfff3d2), q = new T.Group(), t = new T.Group(); this.chev.push(cm); q.position.set(r.x, 0, r.z); q.rotation.y = -r.a; t.rotation.z = a; q.add(t); this.scene.add(q); const m = at(r.x, 0, r.z, -r.a), solid = new T.ExtrudeGeometry(flatShape([[0.1, 0.02], [RAMP.len - 0.1, 0.02], [RAMP.len - 0.1, RAMP.h - 0.1]]), { depth: RAMP.wid - 0.5, bevelEnabled: false }).translate(0, 0, -hw + 0.25);
      w.put(solid.index ? solid.toNonIndexed() : solid, 0x7a4c30, [1, 1, 1], [0, 0, 0], [0, 0, 0], 0.45, m); for (const s of [-1, 1]) { w.box(IRON, [l, 0.34, 0.3], [RAMP.len / 2, RAMP.h / 2 - 0.12, s * (hw - 0.12)], [0, 0, a], m); for (const x of [0.45, 0.72]) w.box(IRON, [0.3, RAMP.h * x, 0.3], [RAMP.len * x, RAMP.h * x / 2, s * (hw - 0.12)], [0, 0, 0], m); w.put(donut(), RUBBER, [1.05, 0.9, 1.05], [RAMP.len - 1.4, 1.05, s * (hw + 0.05)], [PI / 2, 0, 0], 0.2, m); w.can(STEEL, 0.5, 0.75, [RAMP.len - 1.4, 1.05, s * (hw + 0.1)], [PI / 2, 0, 0], 10, m); }
      this.add(new T.BoxGeometry(l, 0.14, RAMP.wid), [lip, lip, top, lip, lip, lip], l / 2, 0.05, 0, t, false); const z = new T.ExtrudeGeometry(flatShape([[0, -1.8], [1.1, 0], [0, 1.8], [0.8, 1.8], [1.9, 0], [0.8, -1.8]]), { depth: 0.05, bevelEnabled: false }).rotateX(-PI / 2), k = new Weld(); for (let i = 0; i < 3; i++) k.put(z.index ? z.toNonIndexed() : z, 0xffffff, [1, 1, 1], [1.2 + i * 2.2, 0.13, 0]); k.mesh(t, cm, false); const e = this.add(new T.PlaneGeometry(RAMP.wid, RAMP.h * 0.42), lip, RAMP.len + 0.02, RAMP.h * 0.79, 0, q, false); e.rotation.y = PI / 2;
    } w.mesh(this.scene);
  }
  hoops() {
    this.nets = []; this.rims = []; const w = new Weld();
    HOOPS.forEach((h, team) => {
      const s = Math.sign(h.x), bw = HOOP.boardW, bh = HOOP.boardHi - HOOP.boardLo, X = s * (HOOP.board + 0.3), face = mat(0xffffff, boardTex(TEAMS[1 - team].css), { roughness: 0.6 }), edge = mat(0x8d8f8e); this.add(new T.BoxGeometry(0.5, bh, bw * 2), [face, face, edge, edge, edge, edge], X, HOOP.boardLo + bh / 2, 0);
      for (const z of [-1, 1]) { w.box(IRON, [0.7, HOOP.boardLo + 5.5, 0.9], [s * (HOOP.board + 1), (HOOP.boardLo + 5.5) / 2, z * 3.6]); w.bar(HAZARD, [s * (HOOP.board + 1), 3, z * 3.6], [s * (HOOP.board + 1), 9, z * -3.6], 0.16); w.can(IRON, 0.85, 0.5, [X, HOOP.boardHi + 0.35, z * 4.2], [0, 0, PI / 2], 14); w.can(0xffeeb0, 0.68, 0.56, [X - s * 0.06, HOOP.boardHi + 0.35, z * 4.2], [0, 0, PI / 2], 14); w.bar(IRON, [h.x + s * 2.4, h.y - 0.1, z * 1.6], [s * HOOP.board, h.y - 1.3, z * 2.4], 0.14); } // headlamps on top
      const orange = mat(0xf07a26, null, { emissive: 0x5a2000, roughness: 0.5 }), ring = new Weld(), hoop = new T.TorusGeometry(HOOP.R, 0.3, 8, 40).rotateX(PI / 2).toNonIndexed(); ring.put(hoop, 0xffffff, [1, 1, 1], [0, 0, 0], [0, 0, 0], 0); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; ring.put(tube(6), 0xffffff, [0.24, 0.8, 0.24], [cos(a) * HOOP.R, 0, sin(a) * HOOP.R], [0, a, 0], 0); } ring.box(0xffffff, [HOOP.board - HOOP.x - HOOP.R + 0.5, 0.4, 1.8], [s * (HOOP.R + 0.25), 0, 0]); ring.mesh(this.scene, orange).position.set(h.x, h.y, 0); orange.vertexColors = false; this.rims.push(orange);
      // chain: long links, turned a quarter each time
      const N = 10, R = 6, net = new T.InstancedMesh(new T.TorusGeometry(0.2, 0.075, 4, 8).scale(0.8, 1.9, 1), mat(0xe2e4e0, null, { roughness: 0.35, metalness: 0.3 }), N * R * 2), o = new T.Object3D(), A = new T.Vector3(), B = new T.Vector3(), U = new T.Vector3(0, 1, 0), D = new T.Vector3(), tw = new T.Quaternion(); net.castShadow = true; net.frustumCulled = false; net.position.set(h.x, h.y, 0); this.scene.add(net);
      net.userData.shape = (k) => { let n = 0; const pt = (v, a, t) => { const r = HOOP.R * (1 - 0.4 * Math.sqrt(t) + k * sin(t * PI) * 0.26); return v.set(cos(a) * r, -t * (4.2 + k * 1.2), sin(a) * r); }; for (let i = 0; i < N; i++) for (let j = 0; j < R * 2; j++) { const a = i / N * PI * 2 + (abs(((j / 4) % 2) - 1) - 0.5) * (PI * 2 / N) * (i % 2 ? 1 : -1); pt(A, a, j / (R * 2)); pt(B, i / N * PI * 2 + (abs((((j + 1) / 4) % 2) - 1) - 0.5) * (PI * 2 / N) * (i % 2 ? 1 : -1), (j + 1) / (R * 2)); D.subVectors(B, A); o.position.copy(A).addScaledVector(D, 0.5); o.scale.set(1, D.length() * 1.4, 1); o.quaternion.setFromUnitVectors(U, D.normalize()).multiply(tw.setFromAxisAngle(U, j % 2 ? PI / 2 : 0)); o.updateMatrix(); net.setMatrixAt(n++, o.matrix); } net.instanceMatrix.needsUpdate = true; }; net.userData.shape(0); this.nets.push(net);
    }); w.mesh(this.scene);
  }

  // ── the tow truck ──
  car(team, slot, human) {
    const root = new T.Group(), tip = new T.Group(), body = new T.Group(); root.add(tip); tip.scale.setScalar(1.34); tip.add(body); this.scene.add(root); const t = TEAMS[team], col = slot ? t.light : t.css, dk = t.dark, w = new Weld();
    w.box(0x33302e, [4.3, 0.4, 1.7], [0, 0.72, 0]); w.box(col, [2.3, 0.5, 2.5], [-1.05, 1.02, 0]); for (const s of [-1, 1]) { w.box(dk, [2.3, 0.2, 0.16], [-1.05, 1.34, s * 1.2]); w.box(HAZARD, [2.1, 0.16, 0.05], [-1.05, 0.9, s * 1.27]); w.box(dk, [1.25, 0.14, 0.42], [1.42, 1.28, s * 1.2]); w.box(dk, [1.15, 0.14, 0.42], [-1.35, 1.24, s * 1.24]); } // bed and mudguards
    w.box(col, [0.95, 0.75, 2.15], [1.75, 1.05, 0]); w.box(col, [0.95, 0.75, 2.3], [0.85, 1.05, 0]); w.box(0x20303a, [0.8, 0.55, 2.16], [0.86, 1.62, 0]); w.box(col, [0.86, 0.2, 2.26], [0.84, 1.95, 0]); for (const z of [-1.06, 0, 1.06]) w.box(col, [0.84, 0.56, 0.12], [0.84, 1.62, z]); w.box(0xbfe0ea, [0.05, 0.42, 1.8], [1.28, 1.62, 0], [0, 0, 0.12]); w.box(0xbfe0ea, [0.42, 0.36, 0.03], [0.9, 1.62, 1.13]); w.box(0xbfe0ea, [0.42, 0.36, 0.03], [0.9, 1.62, -1.13]);
    w.box(STEEL, [0.24, 0.42, 2.7], [2.34, 0.68, 0]); w.box(0x26221f, [0.06, 0.4, 1.1], [2.24, 1.1, 0]); for (const s of [-1, 1]) { w.can(0xffeeb0, 0.2, 0.1, [2.25, 1.15, s * 0.82], [0, 0, PI / 2]); w.box(STEEL, [0.3, 0.5, 0.2], [2.4, 0.72, s * 0.7]); w.box(0xe0503a, [0.06, 0.2, 0.36], [-2.22, 1.05, s * 0.95]); w.can(STEEL, 0.12, 1.5, [0.22, 1.75, s * 1.02]); w.can(0x33302e, 0.13, 0.2, [0.22, 2.5, s * 1.02]); } w.box(HAZARD, [0.1, 0.24, 2.4], [-2.24, 0.75, 0]); // bumper, lamps, stacks
    w.box(0x8b9092, [1.9, 0.06, 2.1], [-1.05, 1.29, 0]); w.can(0x5f6466, 0.92, 0.16, [-0.85, 1.34, 0], undefined, 16); w.can(0x8b9092, 0.6, 0.2, [-0.85, 1.34, 0], undefined, 16); w.mesh(body); this.add(new T.PlaneGeometry(0.86, 0.86).rotateX(-PI / 2).rotateY(PI / 2), mat(0xffffff, bonnetTex(human ? '1' : String(slot + 2 + team * 5), col)), 1.76, 1.44, 0, body, false);
    const lamp = new T.MeshStandardMaterial({ color: 0xffa51e, emissive: 0xff8a00, roughness: 0.4 }), bar = new Weld(); bar.box(0xffffff, [0.36, 0.26, 1.7], [0.86, 2.18, 0]); bar.mesh(body, lamp, false); const beam = new T.Group(); beam.position.set(0.86, 2.2, 0); for (const k of [0, PI]) { const b = new T.Mesh(new T.CircleGeometry(3.1, 6, -0.32, 0.64).rotateX(-PI / 2), this.beam || (this.beam = new T.MeshBasicMaterial({ color: 0xffb52e, transparent: true, opacity: 0.32, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending }))); b.rotation.y = k; beam.add(b); } body.add(beam); // the beacon: spinning means the hook is ready
    const wheels = [-1.35, 1.38].map((x) => { const q = new Weld(); for (const s of [-1, 1]) { q.put(donut(), RUBBER, [0.76, 0.62, 0.76], [0, 0, s * 1.24], [PI / 2, 0, 0], 0); q.can(0xd9d4c8, 0.42, 0.44, [0, 0, s * 1.26], [PI / 2, 0, 0], 6); q.can(HAZARD, 0.16, 0.52, [0, 0, s * 1.26], [PI / 2, 0, 0], 6); } const g = new T.Group(); g.position.set(x, 0.76, 0); q.mesh(g); tip.add(g); return g; });
    // the crane on the back: a mast that leans and whips, a jib on top that flicks, a winch, and the rope
    const arm = new T.Group(), mast = new T.Group(), jib = new T.Group(), a = new Weld(), b = new Weld(); mast.position.set(-1.5, 1.35, 0); jib.position.set(-0.1, 2.45, 0); arm.add(mast); mast.add(jib); tip.add(arm);
    for (const s of [-1, 1]) { a.box(HAZARD, [0.34, 2.6, 0.16], [-0.05, 1.2, s * 0.34], [0, 0, 0.04]); a.bar(0x33302e, [0.15, 0.1, s * 0.5], [-0.05, 1.7, s * 0.36], 0.08); b.box(HAZARD, [1.75, 0.3, 0.13], [0.75, 0.32, s * 0.25], [0, 0, 0.42]); } for (const y of [0.6, 1.3, 2]) a.box(0x26221f, [0.36, 0.3, 0.86], [-0.06, y, 0], [0, 0, 0.04]); a.can(IRON, 0.36, 0.62, [0.02, 0.32, 0], [PI / 2, 0, 0], 12); for (const s of [-1, 1]) a.can(HAZARD, 0.46, 0.09, [0.02, 0.32, s * 0.36], [PI / 2, 0, 0], 12);
    for (const x of [0.45, 1.05]) b.box(0x26221f, [0.3, 0.33, 0.66], [x, 0.33 + (x - 0.75) * 0.44, 0], [0, 0, 0.42]); b.can(IRON, 0.36, 0.22, [1.5, 0.66, 0], [PI / 2, 0, 0], 12); b.can(HAZARD, 0.14, 0.62, [1.5, 0.66, 0], [PI / 2, 0, 0], 8); a.mesh(mast); b.mesh(jib); const end = new T.Object3D(); end.position.set(1.55, 0.5, 0); jib.add(end);
    const line = new T.Group(), rope = new T.InstancedMesh(new T.CylinderGeometry(0.13, 0.13, 1, 5), new T.MeshLambertMaterial({ color: 0xf6e7b8, emissive: 0x4a3f22 }), 9); rope.frustumCulled = false; rope.castShadow = true; line.add(rope); const h = new Weld(); h.box(HAZARD, [0.62, 0.7, 0.5], [0, -0.3, 0]); h.can(0x26221f, 0.2, 0.56, [0, -0.3, 0], [PI / 2, 0, 0], 8); h.put(prim('claw', () => new T.TorusGeometry(0.62, 0.19, 7, 14, PI * 1.45)), 0xdfe3e2, [1, 1, 1], [0, -1.3, 0], [0, 0, PI * 1.02], 0); h.bar(0xdfe3e2, [0, -0.6, 0], [0.05, -0.85, 0], 0.18); const hook = h.mesh(line); this.scene.add(line);
    if (human) { const ring = this.add(new T.RingGeometry(3.2, 3.75, 6).rotateX(-PI / 2), mat(0xfff6de, null, { emissive: 0x665c48 }), 0, 0.07, 0, root, false); root.userData.ring = ring; }
    const fire = this.flames(4, 0.1, 1.05); fire.userData.f.forEach((f, i) => { f.position.set(-2.1 - (i % 2) * 0.35, 0.9, [-1.25, -0.45, 0.45, 1.25][i]); f.rotation.set(0, PI / 2, 0); }); const lean = new T.Group(); lean.add(fire); lean.rotation.z = 0.5; lean.position.set(-0.6, 0.6, 0); lean.visible = false; tip.add(lean); lean.userData = fire.userData;
    const k = new Weld(), sh = new T.ExtrudeGeometry(flatShape([[0, -0.22], [-1, 0], [0, 0.22]]), { depth: 0.06, bevelEnabled: false }).rotateX(PI / 2); for (const [z, y, l] of [[-1.7, 0.8, 7], [0, 1.6, 9], [1.7, 0.8, 6]]) k.put(sh.index ? sh.toNonIndexed() : sh, 0xffffff, [l, 1, 1], [-3, y, z], [0, 0, 0], 0); const streaks = new T.Group(); k.mesh(streaks, new T.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.8 }), false); streaks.visible = false; root.add(streaks);
    return { root, tip, body, wheels, arm, mast, jib, end, rope, hook, line, lamp, beam, lean, streaks, turn: 0, m: 0.4, j: -0.3, at: new T.Vector3(), sw: new T.Vector3(), fresh: true };
  }
  setCars(m, me) { for (const c of this.cars) this.scene.remove(c.line); super.setCars(m, me); }
  pose(o, c, i, { m, L, alpha, dt, T10, fresh }) {
    const da = Math.atan2(sin(c.a - c.prev.a), cos(c.a - c.prev.a)), s = c.slam ? c.slam.t : 0, t = this.t; o.root.position.set(L(c.prev.x, c.p.x), L(c.prev.y, c.p.y), L(c.prev.z, c.p.z)); o.root.rotation.set(0, -(c.prev.a + da * alpha) - s * s * (3 - 2 * s) * PI * 2, 0); o.tip.rotation.z = c.pitch; o.arm.rotation.y = -(c.arm - c.a);
    const sp = c.v.x * cos(c.a) + c.v.z * sin(c.a), hot = m.hot === c.team, zip = c.zip > 0 ? 1 : 0, tell = c.tell ? 1 : 0, fq = c.flop > 0 ? 1 - c.flop / ZIP.spill : 0, fl = c.flop > 0 ? sin(min(1, 0.15 + fq * 1.05) * PI) * 1.5 : 0; o.turn += sp * dt / 0.9; for (const w of o.wheels) w.rotation.z = -o.turn;
    o.streaks.visible = c.zip > 0.03; o.lean.visible = hot; if (hot && fresh) this.lick(o.lean, T10 + i); o.tip.rotation.x = fl * (c.flopSide || 1); o.tip.position.y = abs(fl) * 0.8;
    o.body.scale.set(1 + zip * 0.12 - tell * 0.14, 1 - zip * 0.08 + tell * 0.1, 1 + tell * 0.06); o.body.rotation.x = clamp(c.lean * -0.02, -0.16, 0.16) + tell * sin(t * 47) * 0.08; o.body.position.y = abs(sp) > 3 ? abs(sin(t * 26 + i)) * 0.03 : 0; if (o.root.userData.ring) o.root.userData.ring.rotation.y = t * 0.8;
    const ready = c.reel <= 0; o.beam.visible = ready; o.beam.rotation.y = -t * 5 - i; o.lamp.emissive.setHex(ready ? 0xff9a10 : 0x000000).multiplyScalar(0.75 + 0.35 * sin(t * 10 + i)); o.lamp.color.setHex(ready ? 0xffb52e : 0x5a4326);
    // the crane: upright over the ball it carries, laid back without one, cocked while you aim, whipped over as it lets go
    const b = m.ball, held = b.holder === c, load = c.loading ? min(1, c.loadT / SHOT.beat) : 0, fling = c.throwT < 0.3 ? 1 - c.throwT / 0.3 : 0, H = c.hook, k = 1 - exp(-(H ? 40 : 16) * dt); o.m += ((held ? load * 0.36 : H ? 0.12 : 0.42) - o.m) * k; o.j += ((held ? 0 : H ? 0.75 : -0.35) - o.j) * k; o.mast.rotation.z = o.m - fling * 1.05; o.jib.rotation.z = o.j - fling * 0.5;
    const end = o.end.getWorldPosition(E1), to = E2; let taut = true;
    if (H) to.set(H.x, H.y, H.z), taut = H.got || H.t > m.rules.hook.time;
    else if (held && !(c.slam && c.slam.t > 0.74)) to.set(L(b.prev.x, b.p.x), L(b.prev.y, b.p.y) + 1.95, L(b.prev.z, b.p.z));
    else { // hangs and swings
      if (o.fresh) { o.at.set(end.x, end.y - 1.5, end.z); o.fresh = false; } const d = min(dt, 0.04); o.sw.y -= 60 * d; o.sw.multiplyScalar(exp(-2.2 * d)); to.copy(o.at).addScaledVector(o.sw, d); E3.subVectors(to, end); const l = max(0.01, E3.length()), R = mix(l, 1.5, 1 - exp(-14 * d)); if (l > 0.01) to.copy(end).addScaledVector(E3, min(6, R) / l); if (d > 0.001) o.sw.subVectors(to, o.at).divideScalar(d).clampLength(0, 40);
    }
    if (H || held) o.sw.set(0, 0, 0); o.at.copy(to); this.string(o, end, to, taut ? 0 : 0.9 * max(0, 1 - H.t / m.rules.hook.time));
  }
  string(o, a, b, slack) { // rope in short lengths, with a wave in it while the hook is on its way up
    const n = o.rope.count, D = E3, q = O; let px = a.x, py = a.y, pz = a.z; for (let i = 1; i <= n; i++) { const t = i / n, w = sin(t * PI * 3) * sin(t * PI) * slack, x = mix(a.x, b.x, t) + w, y = mix(a.y, b.y, t), z = mix(a.z, b.z, t) + w * 0.6; D.set(x - px, y - py, z - pz); const l = D.length() || 1e-4; q.position.set((x + px) / 2, (y + py) / 2, (z + pz) / 2); q.scale.set(1, l * 1.04, 1); q.quaternion.setFromUnitVectors(UP, D.divideScalar(l)); q.updateMatrix(); o.rope.setMatrixAt(i - 1, q.matrix); px = x; py = y; pz = z; }
    o.rope.instanceMatrix.needsUpdate = true; o.hook.position.copy(b); o.hook.quaternion.setFromUnitVectors(DOWN, D.lengthSq() > 0.5 ? D : DOWN);
  }
  event(e) {
    const B = this.bits, t = e.car && TEAMS[e.car.team].color; switch (e.type) {
      case 'zip': B.burst({ x: e.car.p.x - cos(e.car.a) * 2.6, y: 0.5, z: e.car.p.z - sin(e.car.a) * 2.6 }, 10, [0x6b645c, 0xc9b594, 0x4c4a4b], 7, 6, 1.1); break;
      case 'hook': B.burst({ x: e.car.p.x, y: e.car.p.y + 4, z: e.car.p.z }, 5, [0xffe6a0, HAZARD], 6, 9, 0.6); break;
      case 'swat': this.shake = max(this.shake, 0.55); B.burst(this.ball.position, 34, [0xfff4c8, 0xffc53a, 0xff8a1c, t], 20, 12, 0.85); break;
      case 'steal': this.shake = max(this.shake, 0.5); B.burst(e.victim.p, 28, [t, 0xffe6a0, STEEL], 14, 11); break;
      case 'bump': B.burst(e.p, min(14, e.power / 3 | 0), [0xffe6a0, 0xffa030], 11, 7, 0.6); break;
      default: super.event(e);
    }
  }
  draw(m, alpha, dt, opt) { const t = Math.floor(this.t * 12) / 12; if (t !== this.fireT) { this.fireT = t; this.lick(this.fire, t); } this.hang.rotation.set(sin(this.t * 0.7) * 0.05, sin(this.t * 0.23) * 0.5, cos(this.t * 0.6) * 0.04); super.draw(m, alpha, dt, opt); }
}
const E1 = new T.Vector3(), E2 = new T.Vector3(), E3 = new T.Vector3(), O = new T.Object3D(), UP = new T.Vector3(0, 1, 0), DOWN = new T.Vector3(0, -1, 0);
