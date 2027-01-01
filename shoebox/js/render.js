// The night court: a painted blacktop with neon rims, chain-link and a crowd, dropped into whichever town a setting builds round it.
// plain: true in a setting (Block Party) leaves out what is only there for show: wear on the paint, the wet floor, chain-link, bulbs and most of the glow.
// A setting (strip.js, junkyard/js/rise.js) brings the teams, the colours, the sky, the scenery and the kind of car. See the top of strip.js.
import * as T from '../../vendor/three.min.js';
import { BOX, HOOP, BALL } from './config.js';
import { HOOPS, RAMPS, HILLS, BUMPERS, WALLS, FLOOR, KICK, ground, laid } from './sim.js';
import { Stage, LOOK, cv, tex, rnd, jit, mat, flatShape, mix } from './stage.js';
import { World, place, hot, tick, lace, painted } from './kit.js';
import { Glow, Mirror } from './glow.js';
import { makeCar, poseCar } from './twin.js';
const { sin, cos, PI, max, min, abs, hypot, exp, atan2 } = Math;
let L = BOX.halfL, W = BOX.halfW, S = 24; // the court being drawn: half its length and width, and how many dots of paint go into one unit
const smooth = (t) => t * t * (3 - 2 * t);
const NIGHT = { ...LOOK, dots: hot(0xfff0cc, 1.5), dotGlow: hot(0xffd890, 0.7), crossBack: 0x0a0c18, off: hot(0xff3a24, 1.5), on: hot(0x4dff5e, 1.6), onDots: hot(0x5dff6a, 1.6), disc: hot(0xffb52e, 0.95), bull: hot(0xfff6e0, 1.05), mark: hot(0xfff0cc, 1.3), arrow: 0xffc23a, arrowGlow: hot(0xffa51e, 1.1),
  guard: [0xfff3d8, 0xffc23a], guardGlow: [hot(0xfff0cc, 1.1), hot(0xffa51e, 1.3)], zone: hot(0xfff0cc, 1.2), now: hot(0x4dff5e, 1.5), under: 0x05060c, rim: 0xff7a22, rimGlow: hot(0xff5a10, 0.9), rimOn: 0x9bff70, rimOnGlow: hot(0x3dff2a, 1.8), chev: 0xff7a2a, chevGlow: hot(0xff8a1c, 5), chevUp: 0x4dff5e, chevUpGlow: hot(0x2dff3a, 5), fire: [0xff5a1e, 0xffd23a], fireGlow: [hot(0xff3a08, 1.6), hot(0xffa51e, 2.2)], tag: 1.1 };

// ── the paint on the ground ──
// Each court has its own pattern under the lines, so you know it at a glance. Measured in court units from the middle. k: the setting's colours (base, line, spot)
const see = (g, a, f) => { g.save(); g.globalAlpha = a; f(); g.restore(); }, both = (f) => { f(1); f(-1); };
export const strokes = (g, pts, close) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); if (close) g.closePath(); };
const star = (g, x, z, n, r0, r1, a = 0) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const q = a + i / n * PI, r = i % 2 ? r0 : r1; g.lineTo(x + cos(q) * r, z + sin(q) * r); } g.closePath(); };
const ART = {
  // a road all the way round, because there is so much room
  big(g, k) {
    const lane = (d, w, a, c, dash = []) => see(g, a, () => { g.lineWidth = w; g.strokeStyle = c; g.setLineDash(dash); g.beginPath(); g.roundRect(d - L, d - W, 2 * (L - d), 2 * (W - d), max(1, 13 - d)); g.stroke(); });
    lane(4.4, 5.4, 0.13, k.line); lane(1.9, 0.3, 0.75, k.spot); lane(7.1, 0.3, 0.75, k.spot); lane(4.4, 0.45, 0.8, k.line, [3, 2.6]);
    see(g, 0.1, () => { g.fillStyle = k.line; both((s) => { for (let i = 0; i < 5; i++) { const x = s * (10 + i * 2.6), w = 1.3; strokes(g, [[x, -W + 8], [x + s * w, -W + 8], [x + s * w, W - 8], [x, W - 8]], true); g.fill(); } }); });
  },
  // broad stripes that run into the two corners
  corner(g, k, teams) {
    g.save(); g.rotate(atan2(HOOPS[0].nz, HOOPS[0].nx)); see(g, 0.1, () => { g.fillStyle = k.line; for (let i = -9; i < 10; i++) if (i % 2) g.fillRect(i * 6 - 3, -90, 6, 180); });
    both((s) => see(g, 0.75, () => { g.strokeStyle = teams[s < 0 ? 0 : 1].css; g.lineWidth = 1.3; for (const z of [-14, 14]) for (const x of [2, 6, 10]) { strokes(g, [[s * x, z - 3], [s * (x + 3), z], [s * x, z + 3]]); g.stroke(); } })); g.restore(); // arrows on both sides of the middle, pointing at the hoops
  },
  // the hill as on a walker's map: a line for every step up, and lighter the higher it gets
  hill(g, k) {
    const r = HILLS[0].r; for (let i = 0; i < 5; i++) { const d = r * (1 - i / 6.2); see(g, i ? 0.12 : 0.3, () => { g.fillStyle = i ? k.line : k.spot; g.beginPath(); g.arc(0, 0, d, 0, 7); g.fill(); }); see(g, i ? 0.55 : 1, () => { g.strokeStyle = k.line; g.lineWidth = i ? 0.22 : 0.5; g.beginPath(); g.arc(0, 0, d, 0, 7); g.stroke(); }); }
    see(g, 0.16, () => { g.strokeStyle = k.line; g.lineWidth = 0.3; for (let i = 1; i < 5; i++) { g.beginPath(); for (let j = 0; j <= 90; j++) { const a = j / 90 * PI * 2, d = r + i * 3.4 + sin(a * 4) * i * 0.55 + sin(a * 2) * i * 0.7; g.lineTo(cos(a) * d, sin(a) * d); } g.stroke(); } });
  },
  // a pinball table: a burst round every bumper and rows of dots between them
  pinball(g, k, teams) {
    both((s) => see(g, 0.13, () => { g.fillStyle = teams[s < 0 ? 0 : 1].css; strokes(g, [[0, -W], [s * L, -W], [s * L, W], [0, W]], true); g.fill(); }));
    BUMPERS.forEach((q, i) => { see(g, 0.9, () => { g.fillStyle = k.spot; star(g, q.x, q.z, 12, q.r + 1.1, q.r + 3, i); g.fill(); }); see(g, 1, () => { g.strokeStyle = k.line; g.lineWidth = 0.3; star(g, q.x, q.z, 12, q.r + 1.1, q.r + 3, i); g.stroke(); g.fillStyle = k.base; g.beginPath(); g.arc(q.x, q.z, q.r + 0.7, 0, 7); g.fill(); }); });
    const own = BUMPERS.slice(0, BUMPERS.length / 2).map((q) => [q.x, q.z]), row = (a, b) => { const l = hypot(b[0] - a[0], b[1] - a[1]); for (let d = 7; d < l - 6; d += 2.3) both((s) => { g.beginPath(); g.arc(s * (a[0] + (b[0] - a[0]) * d / l), s * (a[1] + (b[1] - a[1]) * d / l), 0.42, 0, 7); g.fill(); }); };
    see(g, 0.8, () => { g.fillStyle = k.line; row(own[0], own[2]); row(own[2], own[1]); row(own[0], own[3]); row(own[1], [-own[0][0], -own[0][1]]); });
  },
  // a runway under each giant ramp, with marks for how far you fly
  jump(g, k, teams) {
    const r = RAMPS.reduce((a, b) => b.s > 0 && b.len > a.len ? b : a), h = HOOPS[0], far = hypot(h.x - r.x, h.z - r.z);
    for (const s of [1, -1]) { g.save(); if (s < 0) g.rotate(PI); g.translate(r.x, r.z); g.rotate(r.a); see(g, 0.2, () => { g.fillStyle = teams[s < 0 ? 0 : 1].css; g.fillRect(-70, -r.hw - 1, 70 + far, r.wid + 2); }); see(g, 0.85, () => { g.fillStyle = k.spot; g.fillRect(-70, -r.hw - 1.3, 70 + far - 4, 0.35); g.fillRect(-70, r.hw + 0.95, 70 + far - 4, 0.35); for (let x = r.len + 2; x < far - 4.5; x += 2.4) g.fillRect(x, -r.hw, 0.6, r.wid); });
      see(g, 0.9, () => { g.strokeStyle = k.line; g.lineWidth = 0.9; for (const x of [-3, -6, -9]) { strokes(g, [[x - 1.6, -2.4], [x, 0], [x - 1.6, 2.4]]); g.stroke(); } }); g.restore(); }
  },
};
export const art = (g, k, teams) => ART[laid()]?.(g, k, teams);
const X = (x) => (x + L) * S, Z = (z) => (z + W) * S;
const path = (g, pts) => { g.beginPath(); pts.forEach(([x, z], i) => i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.closePath(); };
export const shrink = (pts, d) => pts.map((p, i) => { // the same outline, d further in
  const a = pts.at(i - 1), b = pts[(i + 1) % pts.length], l = hypot(p[0] - a[0], p[1] - a[1]), k = hypot(b[0] - p[0], b[1] - p[1]), n = [(a[1] - p[1]) / l, (p[0] - a[0]) / l], q = [(p[1] - b[1]) / k, (b[0] - p[0]) / k], f = d / (1 + n[0] * q[0] + n[1] * q[1]); return [p[0] + (n[0] + q[0]) * f, p[1] + (n[1] + q[1]) * f];
});
function speckle(g, w, h, n, dark, light) { for (let i = 0; i < n; i++) { const d = rnd() < 0.55; g.fillStyle = d ? `rgba(4,5,14,${rnd() * dark})` : `rgba(210,220,255,${rnd() * light})`; const s = 0.7 + rnd() * 1.8; g.fillRect(rnd() * w, rnd() * h, s, s); } }
function courtPaint(stage) {
  const { teams, setting } = stage, k = setting.court, { plain } = setting, w = L * 2 * S, h = W * 2 * S, [c, g] = cv(w, h); g.fillStyle = k.base; g.fillRect(0, 0, w, h); k.mural?.(g, X, Z, S); // a setting can paint what it likes under the lines
  const lines = (f, width = 0.42) => { g.lineWidth = width * S; g.strokeStyle = k.line; g.lineCap = 'butt'; g.beginPath(); f(); g.stroke(); };
  if (WALLS.length) { g.save(); path(g, FLOOR); g.clip(); } g.save(); g.setTransform(S, 0, 0, S, L * S, W * S); art(g, k, teams); g.restore(); // each court's own pattern, measured from the middle
  for (const [i, t] of [[1, teams[0]], [0, teams[1]]]) { // the paint round a hoop, drawn as if the middle of its ring was 0, with the wall behind it at +x
    const h = HOOPS[i], wall = h.back - h.x * h.nx - h.z * h.nz + 1.6, key = -13.6; g.save(); g.translate(X(h.x), Z(h.z)); g.rotate(atan2(h.nz, h.nx)); g.save(); g.globalAlpha = plain ? 0.08 : 0.2; g.fillStyle = t.css; g.beginPath(); g.arc(0, 0, HOOP.three * S, 0, 7); g.fill(); g.restore();
    g.save(); g.globalAlpha = 0.86; g.fillStyle = t.dark; g.fillRect(key * S, -7.5 * S, (wall - key) * S, 15 * S); g.globalAlpha = plain ? 0.3 : 0.5; g.fillStyle = t.css; g.fillRect(key * S, -7.5 * S, (wall - key) * S, 15 * S); g.restore();
    lines(() => { g.moveTo(wall * S, -7.5 * S); g.lineTo(key * S, -7.5 * S); g.lineTo(key * S, 7.5 * S); g.lineTo(wall * S, 7.5 * S); }); lines(() => g.arc(0, 0, HOOP.three * S, 0, 7)); lines(() => g.arc(key * S, 0, 5.4 * S, PI / 2, PI * 1.5)); lines(() => g.arc(0, 0, HOOP.R * S, 0, 7), 0.5); g.fillStyle = t.css; g.beginPath(); g.arc(0, 0, 1.5 * S, 0, 7); g.fill(); g.restore(); }
  { const { ux, uz } = HOOPS[0], r = L + W; lines(() => { g.moveTo(X(uz * r), Z(-ux * r)); g.lineTo(X(-uz * r), Z(ux * r)); }); } if (WALLS.length) { g.restore(); const o = shrink(FLOOR, 0.5); lines(() => { path(g, o); }); } else lines(() => g.strokeRect(0.5 * S, 0.5 * S, w - S, h - S));
  g.fillStyle = k.line; g.beginPath(); g.arc(X(0), Z(0), 7.1 * S, 0, 7); g.fill(); g.fillStyle = k.spot; g.beginPath(); g.arc(X(0), Z(0), 6.6 * S, 0, 7); g.fill();
  g.save(); g.translate(X(0), Z(0)); k.badge ? k.badge(g, S) : null; g.restore(); if (plain) return tex(c);
  // years of weather: tyre marks, tar in the cracks, grit
  g.lineCap = 'round'; for (let i = 0; i < 16; i++) { const x = rnd() * w, y = rnd() * h, r = (4 + rnd() * 9) * S, a = rnd() * 7, l = 0.5 + rnd() * 1.1; for (const o of [0, 2.2 * S]) { g.strokeStyle = `rgba(6,7,16,${0.12 + rnd() * 0.16})`; g.lineWidth = 0.5 * S; g.beginPath(); g.arc(x, y, r + o, a, a + l); g.stroke(); } }
  for (let i = 0; i < 9; i++) { let x = rnd() * w, y = rnd() * h, a = rnd() * 7; g.strokeStyle = 'rgba(6,7,16,.5)'; g.lineWidth = 3 + rnd() * 3; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 9; j++) { a += jit(1.3); x += cos(a) * 34; y += sin(a) * 34; g.lineTo(x, y); } g.stroke(); } speckle(g, w, h, 26000, 0.35, 0.11); return tex(c);
}
export function puddles(w, h, n, big) { // white = standing water
  const [c, g] = cv(w, h); g.fillStyle = '#1c1c1c'; g.fillRect(0, 0, w, h); g.filter = 'blur(5px)'; for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, r = big * (0.35 + rnd()); g.fillStyle = `rgba(255,255,255,${0.35 + rnd() * 0.55})`; for (let j = 0; j < 6; j++) { g.beginPath(); g.ellipse(x + jit(r * 1.7), y + jit(r * 0.9), r * (0.4 + rnd() * 0.6), r * (0.25 + rnd() * 0.35), jit(1), 0, 7); g.fill(); } } g.filter = 'none'; const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
function chainlink() { const [c, g] = cv(128, 128); g.strokeStyle = '#fff'; g.lineWidth = 5; for (let i = -128; i < 256; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.moveTo(i + 128, 0); g.lineTo(i, 128); g.stroke(); } const t = tex(c, true); t.anisotropy = 4; return t; }

export class Night extends Stage {
  get teams() { return this.setting.teams; }
  get tags() { return this.setting.teams.map((t) => t.color); }
  get look() { return this.palette || (this.palette = { ...NIGHT, bits: [0xffc23a, 0xfff3d8, 0x8a90b8], ...this.setting.look }); }
  get steps() { return 60; }
  get tilt() { return { flat: 0.68, up: 0.94, crowd: 13, short: 9, aim: -0.12, aimShort: -0.09 }; }
  constructor(el, mobile) { super(el, mobile, { antialias: false }); this.swoop = 1; this.slow = 0; this.shine = new T.Vector3(); this.aim = new T.Quaternion(); }
  get shared() { return [painted, this.links]; }
  build() { L = BOX.halfL; W = BOX.halfW; S = min(24, 1050 / L); super.build(); this.bits.m.material = new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }); this.bits.rate = 0; this.bits.few = this.setting.plain ? 0.5 : 1; } // a big court gets coarser paint instead of a bigger picture
  lights() {
    const s = this.scene, k = this.setting; if (this.mirror) this.mirror.clear(); else { this.mirror = new Mirror(this.r); this.glow = new Glow(this.r, this.mobile); this.glow.gain = k.bloom ?? this.glow.gain; this.mirror.on = !k.plain; } s.background = new T.Color(k.sky.low); this.sky(); const q = { sky: 0x8fa4e8, ground: 0x3a3558, amount: 1.9, lamp: 0xffe2b8, power: 2.9, ...k.light }; s.add(new T.HemisphereLight(q.sky, q.ground, q.amount)); const lamp = new T.DirectionalLight(q.lamp, q.power); lamp.position.set(-34, 84, 34); return lamp;
  }
  sky() { // a dome, with stars and a moon
    const k = { top: 0x070a1e, mid: 0x1a2050, low: 0x4a2f5a, moon: [-0.55, 0.32, -0.75], moonSize: 0.035, moonColor: 0xfff0d0, stars: 1, ...this.setting.sky }, m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { top: { value: new T.Color(k.top) }, mid: { value: new T.Color(k.mid) }, low: { value: new T.Color(k.low) }, moon: { value: new T.Vector3(...k.moon).normalize() }, mc: { value: hot(k.moonColor, 1.9) }, ms: { value: k.moonSize }, stars: { value: k.stars }, t: { value: 0 } },
      vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 top, mid, low, moon, mc; uniform float ms, stars, t; float h(vec3 p) { return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55); }
        void main() { vec3 n = normalize(d); float y = max(n.y, 0.); vec3 c = mix(mix(low, mid, smoothstep(0., .22, y)), top, smoothstep(.15, .75, y)); vec3 g = n * 150., i = floor(g), f = fract(g) - .5; float r = h(i); if (r > .986) c += stars * vec3(.9, .95, 1.1) * smoothstep(.34, .05, length(f)) * (.35 + fract(r * 971.) * 1.3) * (.8 + .2 * sin(t * 2. + r * 900.)) * smoothstep(.02, .25, n.y);
          float a = distance(n, moon); c += mc * .1 * exp(-a * 7.); vec3 q = n * 60.; c = mix(c, mc * (.86 + .14 * sin(q.x * 1.3) * sin(q.y * 1.7)), smoothstep(ms, ms * .93, a)); gl_FragColor = vec4(c, 1.); }` });
    const o = this.dome = new T.Mesh(new T.SphereGeometry(560, 32, 20), m); o.frustumCulled = false; o.renderOrder = -10; this.scene.add(o);
  }
  desk() { const w = new World(this.setting.skin); this.move = this.setting.build(this, w); }
  floor() {
    const m = mat(0xffffff, courtPaint(this), { roughness: 0.8 }); if (!this.setting.plain) this.mirror.wet(m, puddles(1024, 624, 26, 46), { dry: 0.12, wet: 0.6 }); this.sheet(m); if (HILLS.length) this.hill(mat(0xffffff, m.map, { roughness: 0.85 }));
  }
  // the floor in the shape of the court, with one picture over all of it
  sheet(m) {
    const g = WALLS.length ? new T.ShapeGeometry(flatShape(FLOOR.map(([x, z]) => [x, -z]))) : new T.PlaneGeometry(L * 2, W * 2);
    if (WALLS.length) { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + L) / 2 / L, (p.getY(i) + W) / 2 / W); } const f = this.add(g.rotateX(-PI / 2), m, 0, 0, 0); f.castShadow = false; return f;
  }
  // The hill, with the paint of the floor running up over it
  hill(m) {
    const { r } = HILLS[0], N = 14, M = 56, p = [], n = [], uv = [], ix = [], q = { x: 0, z: 0 }; for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const a = j / M * PI * 2, d = r * i / N, x = cos(a) * d, z = sin(a) * d, h = ground(x, z, q), l = hypot(q.x, 1, q.z); p.push(x, h + 0.02, z); n.push(-q.x / l, 1 / l, -q.z / l); uv.push((x + L) / 2 / L, (W - z) / 2 / W); if (i < N && j < M) { const k = i * (M + 1) + j; ix.push(k, k + 1, k + M + 1, k + 1, k + M + 2, k + M + 1); } }
    const g = new T.BufferGeometry(); for (const [k, v, s] of [['position', p, 3], ['normal', n, 3], ['uv', uv, 2]]) g.setAttribute(k, new T.Float32BufferAttribute(v, s)); g.setIndex(ix); this.add(g, m);
  }
  // Kerb, fence and crowd, low on whichever side you look over. up = portrait, where the court runs away from you.
  box(up) {
    const G = new T.Group(), k = this.setting, w = new World({ ...k.skin, ambient: k.skin.crowd ?? 0x4a5080 }), f = new World(k.skin), low = 2, tall = up ? 11 : 9.5, trim = k.fence, { plain } = k; this.scene.add(G); this.links ||= lace(chainlink());
    const wall = (len, x, z, ry, h, far) => { // local x runs along it, local z points out of the court
      const o = { within: place(x, 0, z, ry) }; w.box(trim.kerb, [len + 1.6, low, 0.9], [0, low / 2 - 0.05, 0.47], undefined, o); if (!plain) w.neon([[-len / 2, 1.35, -0.06], [len / 2, 1.35, -0.06]], trim.neon, { r: 0.1, glow: 2.4, ...o }); w.box(trim.cap, [len + 1.8, 0.16, 1.1], [0, low, 0.47], undefined, o);
      if (plain) { if (far) this.stand(w, len, o); return; }
      if (h <= low) return; for (let a = -len / 2; a <= len / 2 + 0.1; a += len / Math.round(len / 10)) w.bar(0x9aa3b8, [a, low, 0.5], [a, h, 0.5], 0.17, o); for (const y of [h, (h + low) / 2]) w.bar(0x9aa3b8, [-len / 2, y, 0.5], [len / 2, y, 0.5], 0.12, o);
      const g = new T.PlaneGeometry(len, h - low).translate(0, (h + low) / 2, 0.5), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / 3.6, uv.getY(i) * (h - low) / 3.6); const q = g.toNonIndexed(), v = q.attributes.uv; f.uv = [...(f.uv || []), ...v.array]; f.put(q, 0x8d98b8, undefined, undefined, undefined, o);
      if (far) { // the crowd, on a couple of steps behind the fence
        const n = Math.round(len / 2.5), P = k.crowd, pick = (a) => a[(rnd() * a.length) | 0]; for (let r = 0; r < 2; r++) w.box(trim.step, [len, 1.6 + r * 2.2, 3], [0, (1.6 + r * 2.2) / 2, 2.8 + r * 3], undefined, o); for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { if (rnd() < 0.1) continue; const a = -len / 2 + (i + 0.5 + (r ? 0.5 : 0) + jit(0.4)) * len / n; if (abs(a) > len / 2 - 0.6) continue; w.person(o.within.clone().multiply(place(a, 1.6 + r * 2.2, 2.6 + r * 3 + jit(0.6), PI + jit(0.5), 0, 0.95 + rnd() * 0.2)), { shirt: pick(P.shirts), skin: pick(P.skin), hair: pick(P.hair), hat: rnd() < 0.2 ? pick(P.shirts) : null }); }
        for (let i = 0; i < 6; i++) w.lamp([-len / 2 + (i + 0.5) * len / 6, 9, -3], trim.lamp, 1.5, 16, o.within); w.bulbs([-len / 2, h + 2.4, 0.5], [0, h + 2.4, 0.5], { n: 16, sag: 2, colors: trim.bulbs, within: o.within }); w.bulbs([0, h + 2.4, 0.5], [len / 2, h + 2.4, 0.5], { n: 16, sag: 2, colors: trim.bulbs, within: o.within }); for (const a of [-len / 2, 0, len / 2]) w.bar(0x9aa3b8, [a, h, 0.5], [a, h + 2.6, 0.5], 0.17, o);
      }
    };
    FLOOR.forEach((p, i) => { // one wall along each edge of the floor. The one furthest from you is high and has the crowd, the near one is low
      const q = FLOOR[(i + 1) % FLOOR.length], dx = q[0] - p[0], dz = q[1] - p[1], len = hypot(dx, dz), nx = dz / len, nz = -dx / len, slant = abs(nx * nz) > 0.01, away = up ? nx : -nz, side = up ? 0 : slant ? (nz < 0 ? tall : 0) : abs(nx) * 2.4;
      wall(len, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, atan2(nx, nz), away > 0.01 ? tall : low + side, away > 0.99);
    });
    w.mesh(G); if (f.p.length) { const uv = f.uv, m = f.mesh(G, null, this.links); m.geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); } G.userData.fans = []; return G;
  }
  // The plain crowd: one row on one step, and nothing in front of it
  stand(w, len, o) {
    const { crowd: P, fence } = this.setting, n = Math.round(len / 4), pick = (a) => a[(rnd() * a.length) | 0]; w.box(fence.step, [len, 2.4, 4], [0, 1.2, 3.4], undefined, o);
    for (let i = 0; i < n; i++) w.person(o.within.clone().multiply(place((i + 0.5 - n / 2) * len / n + jit(0.6), 2.4, 3.2, PI + jit(0.3))), { shirt: pick(P.shirts), skin: pick(P.skin), hair: pick(P.hair), pose: rnd() < 0.25 ? 2 : 0 });
  }
  kickers() {
    this.chev = []; const w = new World(this.setting.skin), k = { glow: 2.8, ...this.setting.ramp }; w.lamp([0, 26, 10], 0xffe2b8, 1.3, 70);
    for (const r of RAMPS) {
      const { len, wid, h, hw } = r, a = Math.atan(h / len), l = hypot(h, len), m = place(r.x, 0, r.z, -r.a), o = { within: m }; w.slab(k.side, [[0.1, 0.02], [len, 0.02], [len, h - 0.05]], wid - 0.3, [0, 0, -hw + 0.15], undefined, o); w.put(new T.BoxGeometry(l, 0.12, wid), k.top, undefined, [len / 2, h / 2 + 0.03, 0], [0, 0, a], { ...o, shade: 0 });
      for (const s of [-1, 1]) w.neon([[0, 0.14, s * hw], [len, h + 0.12, s * hw]], k.neon, { r: 0.11, glow: k.glow, ...o }); w.neon([[len, h + 0.12, -hw], [len, h + 0.12, hw]], k.neon, { r: 0.11, glow: k.glow, ...o });
      const cm = mat(k.chev, null, { roughness: 0.6 }), t = new T.Group(), q = new T.Group(), big = wid / 7, n = Math.round((l - 1.1) / 2.2 / big); this.chev.push(cm); q.position.set(r.x, 0, r.z); q.rotation.y = -r.a; t.rotation.z = a; q.add(t); this.scene.add(q); for (let i = 0; i < n; i++) { const c = this.add(new T.ExtrudeGeometry(flatShape([[0, -1.9], [1.1, 0], [0, 1.9], [0.8, 1.9], [1.9, 0], [0.8, -1.9]].map(([x, y]) => [x * big, y * big])), { depth: 0.05, bevelEnabled: false }).rotateX(-PI / 2), cm, 1.1 + i * 2.2 * big, 0.12, 0, t, false); c.receiveShadow = false; }
      const sh = this.add(new T.ExtrudeGeometry(flatShape([[0, 0.02], [len, 0.02], [len, h]]), { depth: wid, bevelEnabled: false }).translate(0, 0, -hw), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), 0, 0, 0, q); sh.receiveShadow = false; // only there for its shadow
    }
    for (const q of HILLS) w.ring(k.neon, q.r, 0.11, [0, 0.08, 0], [PI / 2, 0, 0], { glow: 2.2, sides: 72 }); // where the hill starts
    if (BUMPERS.length) this.bumps(w); w.mesh(this.scene);
  }
  // Bumpers: a dark drum with a pale cap, and a ring of light round it that flares when something hits it. All of one kind are drawn together
  bumps(w) {
    const n = BUMPERS.length, k = this.setting, H = KICK.h, o = new T.Object3D(), many = (g, m) => { const i = new T.InstancedMesh(g, m, n); i.castShadow = i.receiveShadow = true; i.frustumCulled = false; this.scene.add(i); return i; };
    for (const q of BUMPERS) { w.can(k.ramp.side, q.r * 0.86, H - 0.5, [q.x, (H - 0.5) / 2, q.z], undefined, { sides: 20 }); w.can(k.fence.kerb, q.r * 1.12, 0.3, [q.x, 0.15, q.z], undefined, { sides: 24 }); }
    this.caps = many(new T.LatheGeometry([[0, 1.2], [0.3, 1.13], [0.62, 0.86], [0.88, 0.42], [1, 0], [0.98, -0.45], [0.8, -0.7]].map((p) => new T.Vector2(...p)).reverse(), 28), mat(0xffffff, null, { roughness: 0.45 })); this.halos = many(new T.TorusGeometry(1.02, 0.11, 8, 36).rotateX(PI / 2), new T.MeshBasicMaterial({ toneMapped: false })); this.eyes = many(new T.CircleGeometry(0.42, 24).rotateX(-PI / 2), new T.MeshBasicMaterial({ toneMapped: false })); this.eyes.castShadow = this.halos.castShadow = false;
    this.pop = BUMPERS.map(() => 0); this.pops = [new T.Color(k.court.line), hot(k.ramp.neon, 1), hot(0xffffff, 2.4)]; this.flare(o, true);
  }
  flare(o, all, calm) { // o: something to work the places out with
    BUMPERS.forEach((q, i) => {
      const p = this.pop[i]; if (!all && p < 0) return; const up = KICK.h, s = q.r * (1 + (calm ? 0 : p * p * 0.22)), c = this.tint, [cap, neon, white] = this.pops, put = (m, y, k) => { o.position.set(q.x, y, q.z); o.scale.set(s, k, s); o.rotation.set(0, 0, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); };
      put(this.caps, up, 1); put(this.halos, up - 0.1, 1.4); put(this.eyes, up + 1.23, 1); const k = max(0, p); this.caps.setColorAt(i, c.copy(cap).multiplyScalar(0.62 + k * 0.6)); this.halos.setColorAt(i, c.copy(neon).multiplyScalar(2.2).lerp(white, k)); this.eyes.setColorAt(i, c.copy(neon).multiplyScalar(1.2).lerp(white, k)); if (p <= 0) this.pop[i] = -1;
    }); for (const m of [this.caps, this.halos, this.eyes]) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
  }
  hoops() { // drawn as if the middle of the ring was 0 and the wall behind it at +x, then stood where it belongs
    this.nets = []; this.rims = []; const w = new World(this.setting.skin); w.lamp([0, 30, 10], 0xffe2b8, 1.4, 90);
    const k = { frame: 'team', frameGlow: 2.6, inner: 0xfff3d8, innerGlow: 1.8, pole: 0x596079, base: 0x2a2f44, ...this.setting.hoop };
    HOOPS.forEach((h, team) => {
      const t = this.teams[1 - team], own = (c) => c === 'team' ? t.color : c, bw = HOOP.boardW, lo = HOOP.boardLo, hi = HOOP.boardHi, far = HOOP.board - HOOP.x, B = far + 0.3, face = far + 0.02, ry = -atan2(h.nz, h.nx), within = place(h.x, 0, h.z, ry), up = lo - 8, stand = new T.Group(); stand.position.set(h.x, 0, h.z); stand.rotation.y = ry; this.scene.add(stand);
      // the pole, its pad and the arm that holds the board out over the court
      w.box(k.base, [2.6, 5.6, 2.4], [9, 2.8, 0], undefined, { within }).box(t.color, [2.7, 0.5, 2.5], [9, 4.4, 0], undefined, { within }).can(k.pole, 0.6, 12 + up, [9.2, 6 + up / 2, 0], undefined, { within }); for (const z of [-1, 1]) w.bar(k.pole, [9.2, 11.6 + up, z * 0.3], [B, hi - 1.4, z * 3], 0.24, { within }).bar(k.pole, [9.2, 8.2 + up, z * 0.3], [B, lo + 1.2, z * 1.6], 0.24, { within });
      const glass = new T.Mesh(new T.BoxGeometry(0.24, hi - lo, bw * 2), new T.MeshStandardMaterial({ color: 0xbcd2ff, transparent: true, opacity: 0.3, roughness: 0.25 })); glass.position.set(B, (hi + lo) / 2, 0); glass.castShadow = true; stand.add(glass);
      const frame = (y0, y1, z, c, r, glow) => w.neon([[face, y0, -z], [face, y0, z], [face, y1, z], [face, y1, -z]], c, { r, glow, closed: true, within }); frame(lo, hi, bw, own(k.frame), 0.24, k.frameGlow); frame(h.y + 0.7, h.y + 3.6, 2, own(k.inner), 0.13, k.innerGlow);
      const orange = mat(this.look.rim, null, { emissive: new T.Color(this.look.rimGlow), roughness: 0.4 }); this.rims.push(orange); this.add(new T.TorusGeometry(HOOP.R, 0.27, 8, 44).rotateX(PI / 2), orange, 0, h.y, 0, stand); this.add(new T.BoxGeometry(far - HOOP.R + 0.5, 0.35, 1.6), orange, HOOP.R + 0.25, h.y, 0, stand);
      const N = 12, R = 5, net = new T.InstancedMesh(new T.CylinderGeometry(0.075, 0.075, 1, 4), mat(0xffffff, null, { emissive: 0x6a6a78 }), N * R * 2), o = new T.Object3D(), A = new T.Vector3(), C = new T.Vector3(), U = new T.Vector3(0, 1, 0), D = new T.Vector3(); net.castShadow = true; net.frustumCulled = false; net.position.set(h.x, h.y, h.z); this.scene.add(net);
      net.userData.shape = (k) => { let n = 0; const pt = (v, i, j) => { const t = j / R, a = (i + (j % 2) / 2) / N * PI * 2, r = HOOP.R * (1 - 0.42 * Math.sqrt(t) + k * sin(t * PI) * 0.28); return v.set(cos(a) * r, -t * (4.1 + k * 1.2), sin(a) * r); }; for (let j = 0; j < R; j++) for (let i = 0; i < N; i++) for (const q of [0, 1]) { pt(A, i, j); pt(C, i + (j % 2 ? q : q - 1), j + 1); D.subVectors(C, A); o.position.copy(A).addScaledVector(D, 0.5); o.scale.set(1, D.length(), 1); o.quaternion.setFromUnitVectors(U, D.normalize()); o.updateMatrix(); net.setMatrixAt(n++, o.matrix); } net.instanceMatrix.needsUpdate = true; }; net.userData.shape(0); this.nets.push(net);
    }); w.mesh(this.scene, this);
  }
  makeBall() {
    const b = this.ball = new T.Group(), R = BALL.radius, [c, g] = cv(256, 256); g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); speckle(g, 256, 256, 2600, 0.35, 0.2); this.add(new T.IcosahedronGeometry(R, 5), mat(0xff7d26, tex(c, true), { emissive: 0x7a2c00, roughness: 0.7 }), 0, 0, 0, b); const seam = mat(0x1a0d0a), Q = R * 1.005;
    for (const [a, d] of [[[0, 0, 0], 0], [[PI / 2, 0, 0], 0], [[0, PI / 2, 0], 0.62], [[0, PI / 2, 0], -0.62]]) this.add(new T.TorusGeometry(Math.sqrt(Q * Q - (d * Q) ** 2), 0.085, 6, 40), seam, d * Q, 0, 0, b, false).rotation.set(...a); this.scene.add(b);
    // a streak behind it when it flies
    this.tail = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial({ color: hot(0xff7a1e, 0.8), transparent: true, opacity: 0.3, blending: T.AdditiveBlending, depthWrite: false }), 12); this.tail.frustumCulled = false; this.past = []; this.scene.add(this.tail);
  }
  car(team, slot, human) { return makeCar(this, team, slot, human); }
  pose(o, c, i, s) { poseCar(this, o, c, i, s); }
  event(e) {
    const B = this.bits, t = e.car && this.teams[e.car.team].color; switch (e.type) {
      case 'zip': B.burst({ x: e.car.p.x - cos(e.car.a) * 2.6, y: 0.5, z: e.car.p.z - sin(e.car.a) * 2.6 }, 12, [hot(0xffc23a, 2), hot(t, 1.8), hot(0xff6a1e, 2)], 9, 6, 0.6); break;
      case 'bump': B.burst(e.p, min(14, e.power / 3 | 0), [hot(0xffd890, 2.6), hot(0xff9a2e, 2.4)], 12, 8, 0.5); break;
      case 'basket': super.event(e); B.burst(e.hoop, e.dunk ? 50 : 26, [hot(this.teams[e.team].color, 2.2), hot(0xffd890, 2.2)], e.dunk ? 26 : 18, 17, 0.9); break;
      case 'bumper': { const q = Number.isInteger(e.i) && BUMPERS[e.i]; if (!q) break; this.pop[e.i] = 1; B.burst({ x: q.x, y: KICK.h, z: q.z }, 10, [hot(this.setting.ramp.neon, 2.2), hot(0xfff3d8, 2)], 15, 9, 0.6); break; }
      default: super.event(e); }
  }
  resize() { super.resize(); const w = Math.floor(innerWidth * this.scale), h = Math.floor(innerHeight * this.scale); this.glow.size(w, h); this.mirror.size(w, h); }
  draw(m, alpha, dt, opt) {
    const calm = !!opt.calm; tick(this.t, dt, this.cheer, calm); this.dome.material.uniforms.t.value = calm ? 0 : this.t; this.move?.(this.t, dt, this.cheer, calm); const p = this.ball.position, O = this.shadow || (this.shadow = new T.Object3D()); if (BUMPERS.length && this.pop.some((v) => v >= 0)) { this.pop = this.pop.map((v) => v > 0 ? max(0, v - dt * 2.6) : v); this.flare(this.dummy ||= new T.Object3D(), false, calm); } this.past.unshift(p.clone()); this.past.length = min(this.past.length, 13);
    const fly = !m.ball.holder && hypot(m.ball.v.x, m.ball.v.y, m.ball.v.z) > 16 && !calm; this.tail.visible = fly; if (fly) { for (let i = 0; i < 12; i++) { const q = this.past[min(i + 1, this.past.length - 1)] || p; O.position.copy(q); O.scale.setScalar(BALL.radius * 0.9 * (1 - i / 12)); O.updateMatrix(); this.tail.setMatrixAt(i, O.matrix); } this.tail.instanceMatrix.needsUpdate = true; }
    super.draw(m, alpha, dt, opt); this.pace(dt);
  }
  // Slow phone? Draw fewer dots first, then give up the reflections, then the bloom. If a step doesn't help, the phone is just
  // holding itself to 30 frames (low power mode does), so put it back and leave it alone.
  pace(dt) {
    const now = performance.now(), ms = now - (this.then || now); this.then = now; if (dt <= 0 || ms > 250 || this.settled || navigator.webdriver) return; this.ms = (this.ms || 16) + (ms - (this.ms || 16)) * 0.04; this.slow = this.ms > 24 ? this.slow + ms : 0; if (this.slow < 2500) return;
    if (this.undo && this.ms > this.was * 0.9) { this.undo(); this.settled = true; return; } this.was = this.ms; this.slow = 0;
    if (this.scale > 1.05) { const old = this.scale; this.undo = () => { this.scale = old; this.resize(); }; this.scale = max(1, old * 0.75); this.resize(); }
    else if (this.mirror.on) { this.mirror.on = false; this.undo = () => { this.mirror.on = true; }; } else if (this.glow.on) { this.glow.on = false; this.undo = () => { this.glow.on = true; }; } else this.settled = true;
  }
  paint() { this.mirror.render(this.camera); this.glow.render(this.scene, this.camera); }
  view(m, dt, opt) { // the menu drifts round the court at street level, then the camera swings up over it when you play
    super.view(m, dt, opt); const C = this.camera, want = opt.menu ? 1 : 0; if (this.seen === undefined) { this.seen = 1; this.swoop = want; } this.swoop = opt.calm ? want : want > this.swoop ? min(want, this.swoop + dt / 1.4) : max(want, this.swoop - dt / 1.3);
    if (innerHeight > innerWidth) this.swoop = want ? 1 : min(this.swoop, 0.3); // upright it would have to turn a quarter over empty ground, so it cuts, and only the end of the swing shows
    if (this.swoop <= 0) return;
    const k = smooth(this.swoop), v = this.setting.tour(opt.calm ? 0 : this.t, innerWidth < innerHeight, this.room), a = this.shine.set(...v.at), from = C.position.clone(), q = C.quaternion.clone(); C.position.copy(a); C.lookAt(...v.look); this.aim.copy(C.quaternion); C.position.lerpVectors(from, a, k); C.quaternion.slerpQuaternions(q, this.aim, k); C.fov = mix(C.fov, v.fov, k); C.setViewOffset(innerWidth, innerHeight, innerWidth * (v.dx || 0) * k, mix(this.off * innerHeight / 2, innerHeight * (v.dy || 0), k), innerWidth, innerHeight); C.updateProjectionMatrix();
  }
}
