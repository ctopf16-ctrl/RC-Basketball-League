// The night court: a painted blacktop with neon rims, chain-link and a crowd, dropped into whichever town a setting builds round it.
// A setting (strip.js, beach.js, junkyard/js/rise.js) brings the teams, the colours, the sky, the scenery and the kind of car. See the top of strip.js.
import * as T from '../../vendor/three.min.js';
import { BOX, HOOP, RAMP, BALL } from './config.js';
import { HOOPS, RAMPS } from './sim.js';
import { Stage, LOOK, cv, tex, rnd, jit, mat, flatShape, mix } from './stage.js';
import { World, place, hot, tick, lace, painted } from './kit.js';
import { Glow, Mirror } from './glow.js';
import { makeCar, poseCar } from './twin.js';
const { sin, cos, PI, max, min, abs, hypot, exp } = Math, L = BOX.halfL, W = BOX.halfW;
const smooth = (t) => t * t * (3 - 2 * t);
const NIGHT = { ...LOOK, dots: hot(0xfff0cc, 1.5), dotGlow: hot(0xffd890, 0.7), crossBack: 0x0a0c18, off: hot(0xff3a24, 1.5), on: hot(0x4dff5e, 1.6), onDots: hot(0x5dff6a, 1.6), disc: hot(0xffb52e, 0.95), bull: hot(0xfff6e0, 1.05), mark: hot(0xfff0cc, 1.3), arrow: 0xffc23a, arrowGlow: hot(0xffa51e, 1.1),
  guard: [0xfff3d8, 0xffc23a], guardGlow: [hot(0xfff0cc, 1.1), hot(0xffa51e, 1.3)], zone: hot(0xfff0cc, 1.2), now: hot(0x4dff5e, 1.5), under: 0x05060c, rim: 0xff7a22, rimGlow: hot(0xff5a10, 0.9), rimOn: 0x9bff70, rimOnGlow: hot(0x3dff2a, 1.8), chev: 0xff7a2a, chevGlow: hot(0xff8a1c, 5), chevUp: 0x4dff5e, chevUpGlow: hot(0x2dff3a, 5), fire: [0xff5a1e, 0xffd23a], fireGlow: [hot(0xff3a08, 1.6), hot(0xffa51e, 2.2)], tag: 1.1 };

// ── the paint on the ground ──
const S = 24, X = (x) => (x + L) * S, Z = (z) => (z + W) * S;
function speckle(g, w, h, n, dark, light) { for (let i = 0; i < n; i++) { const d = rnd() < 0.55; g.fillStyle = d ? `rgba(4,5,14,${rnd() * dark})` : `rgba(210,220,255,${rnd() * light})`; const s = 0.7 + rnd() * 1.8; g.fillRect(rnd() * w, rnd() * h, s, s); } }
function courtPaint(stage) {
  const { teams, setting } = stage, k = setting.court, w = L * 2 * S, h = W * 2 * S, [c, g] = cv(w, h); g.fillStyle = k.base; g.fillRect(0, 0, w, h); k.mural?.(g, X, Z, S); // a setting can paint what it likes under the lines
  const lines = (f, width = 0.42) => { g.lineWidth = width * S; g.strokeStyle = k.line; g.lineCap = 'butt'; g.beginPath(); f(); g.stroke(); };
  for (const s of [-1, 1]) { const t = teams[s < 0 ? 0 : 1], hx = X(s * HOOP.x); g.save(); g.globalAlpha = 0.2; g.fillStyle = t.css; g.beginPath(); g.arc(hx, Z(0), HOOP.three * S, 0, 7); g.fill(); g.restore();
    g.save(); g.globalAlpha = 0.86; g.fillStyle = t.dark; g.fillRect(min(X(s * L), X(s * 22)), Z(-7.5), (L - 22) * S, 15 * S); g.globalAlpha = 0.5; g.fillStyle = t.css; g.fillRect(min(X(s * L), X(s * 22)), Z(-7.5), (L - 22) * S, 15 * S); g.restore();
    lines(() => { g.moveTo(X(s * L), Z(-7.5)); g.lineTo(X(s * 22), Z(-7.5)); g.lineTo(X(s * 22), Z(7.5)); g.lineTo(X(s * L), Z(7.5)); }); lines(() => g.arc(hx, Z(0), HOOP.three * S, 0, 7)); lines(() => g.arc(X(s * 22), Z(0), 5.4 * S, s < 0 ? -PI / 2 : PI / 2, s < 0 ? PI / 2 : PI * 1.5)); lines(() => g.arc(hx, Z(0), HOOP.R * S, 0, 7), 0.5); g.fillStyle = t.css; g.beginPath(); g.arc(hx, Z(0), 1.5 * S, 0, 7); g.fill(); }
  lines(() => { g.moveTo(X(0), 0); g.lineTo(X(0), h); }); lines(() => g.strokeRect(0.5 * S, 0.5 * S, w - S, h - S)); g.fillStyle = k.line; g.beginPath(); g.arc(X(0), Z(0), 7.1 * S, 0, 7); g.fill(); g.fillStyle = k.spot; g.beginPath(); g.arc(X(0), Z(0), 6.6 * S, 0, 7); g.fill();
  g.save(); g.translate(X(0), Z(0)); k.badge ? k.badge(g, S) : null; g.restore();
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
  constructor(el, mobile) {
    super(el, mobile, { antialias: false }); this.bits.m.material = new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }); this.bits.rate = 0; this.swoop = 1; this.slow = 0; this.shine = new T.Vector3(); this.aim = new T.Quaternion();
  }
  lights() {
    const s = this.scene, k = this.setting; this.mirror = new Mirror(this.r); this.glow = new Glow(this.r, this.mobile); s.background = new T.Color(k.sky.low); this.sky(); const q = { sky: 0x8fa4e8, ground: 0x3a3558, amount: 1.9, lamp: 0xffe2b8, power: 2.9, ...k.light }; s.add(new T.HemisphereLight(q.sky, q.ground, q.amount)); const lamp = new T.DirectionalLight(q.lamp, q.power); lamp.position.set(-34, 84, 34); return lamp;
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
    const mask = puddles(1024, 624, 26, 46), m = mat(0xffffff, courtPaint(this), { roughness: 0.8 }); this.mirror.wet(m, mask, { dry: 0.12, wet: 0.6 }); const f = this.add(new T.PlaneGeometry(L * 2, W * 2).rotateX(-PI / 2), m, 0, 0, 0); f.castShadow = false; this.court = f;
  }
  // Kerb, fence and crowd, low on whichever side you look over. up = portrait, where the court runs away from you.
  box(up) {
    const G = new T.Group(), k = this.setting, w = new World({ ...k.skin, ambient: k.skin.crowd ?? 0x4a5080 }), f = new World(k.skin), low = 2, tall = up ? 11 : 9.5, trim = k.fence; this.scene.add(G); this.links ||= lace(chainlink());
    const wall = (len, x, z, ry, h, far) => { // local x runs along it, local z points out of the court
      const o = { within: place(x, 0, z, ry) }; w.box(trim.kerb, [len + 1.6, low, 0.9], [0, low / 2 - 0.05, 0.47], undefined, o); w.neon([[-len / 2, 1.35, -0.06], [len / 2, 1.35, -0.06]], trim.neon, { r: 0.1, glow: 2.4, ...o }); w.box(trim.cap, [len + 1.8, 0.16, 1.1], [0, low, 0.47], undefined, o);
      if (h <= low) return; for (let a = -len / 2; a <= len / 2 + 0.1; a += len / Math.round(len / 10)) w.bar(0x9aa3b8, [a, low, 0.5], [a, h, 0.5], 0.17, o); for (const y of [h, (h + low) / 2]) w.bar(0x9aa3b8, [-len / 2, y, 0.5], [len / 2, y, 0.5], 0.12, o);
      const g = new T.PlaneGeometry(len, h - low).translate(0, (h + low) / 2, 0.5), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / 3.6, uv.getY(i) * (h - low) / 3.6); const q = g.toNonIndexed(), v = q.attributes.uv; f.uv = [...(f.uv || []), ...v.array]; f.put(q, 0x8d98b8, undefined, undefined, undefined, o);
      if (far) { // the crowd, on a couple of steps behind the fence
        const n = Math.round(len / 2.5), P = k.crowd, pick = (a) => a[(rnd() * a.length) | 0]; for (let r = 0; r < 2; r++) w.box(trim.step, [len, 1.6 + r * 2.2, 3], [0, (1.6 + r * 2.2) / 2, 2.8 + r * 3], undefined, o); for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { if (rnd() < 0.1) continue; const a = -len / 2 + (i + 0.5 + (r ? 0.5 : 0) + jit(0.4)) * len / n; if (abs(a) > len / 2 - 0.6) continue; w.person(o.within.clone().multiply(place(a, 1.6 + r * 2.2, 2.6 + r * 3 + jit(0.6), PI + jit(0.5), 0, 0.95 + rnd() * 0.2)), { shirt: pick(P.shirts), skin: pick(P.skin), hair: pick(P.hair), hat: rnd() < 0.2 ? pick(P.shirts) : null }); }
        for (let i = 0; i < 6; i++) w.lamp([-len / 2 + (i + 0.5) * len / 6, 9, -3], trim.lamp, 1.5, 16, o.within); w.bulbs([-len / 2, h + 2.4, 0.5], [0, h + 2.4, 0.5], { n: 16, sag: 2, colors: trim.bulbs, within: o.within }); w.bulbs([0, h + 2.4, 0.5], [len / 2, h + 2.4, 0.5], { n: 16, sag: 2, colors: trim.bulbs, within: o.within }); for (const a of [-len / 2, 0, len / 2]) w.bar(0x9aa3b8, [a, h, 0.5], [a, h + 2.6, 0.5], 0.17, o);
      }
    };
    wall(2 * L, 0, -W, PI, up ? low : tall, !up); wall(2 * L, 0, W, 0, low, false); wall(2 * W, L, 0, PI / 2, up ? tall : low + 2.4, up); wall(2 * W, -L, 0, -PI / 2, up ? low : low + 2.4, false);
    w.mesh(G); if (f.p.length) { const uv = f.uv, m = f.mesh(G, null, this.links); m.geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); } G.userData.fans = []; return G;
  }
  kickers() {
    this.chev = []; const w = new World(this.setting.skin), k = { glow: 2.8, ...this.setting.ramp }, a = Math.atan(RAMP.h / RAMP.len), l = hypot(RAMP.h, RAMP.len), hw = RAMP.wid / 2; w.lamp([0, 26, 10], 0xffe2b8, 1.3, 70);
    for (const r of RAMPS) {
      const m = place(r.x, 0, r.z, -r.a), o = { within: m }; w.slab(k.side, [[0.1, 0.02], [RAMP.len, 0.02], [RAMP.len, RAMP.h - 0.05]], RAMP.wid - 0.3, [0, 0, -hw + 0.15], undefined, o); w.put(new T.BoxGeometry(l, 0.12, RAMP.wid), k.top, undefined, [RAMP.len / 2, RAMP.h / 2 + 0.03, 0], [0, 0, a], { ...o, shade: 0 });
      for (const s of [-1, 1]) w.neon([[0, 0.14, s * hw], [RAMP.len, RAMP.h + 0.12, s * hw]], k.neon, { r: 0.11, glow: k.glow, ...o }); w.neon([[RAMP.len, RAMP.h + 0.12, -hw], [RAMP.len, RAMP.h + 0.12, hw]], k.neon, { r: 0.11, glow: k.glow, ...o });
      const cm = mat(k.chev, null, { roughness: 0.6 }), t = new T.Group(), q = new T.Group(); this.chev.push(cm); q.position.set(r.x, 0, r.z); q.rotation.y = -r.a; t.rotation.z = a; q.add(t); this.scene.add(q); for (let i = 0; i < 3; i++) { const c = this.add(new T.ExtrudeGeometry(flatShape([[0, -1.9], [1.1, 0], [0, 1.9], [0.8, 1.9], [1.9, 0], [0.8, -1.9]]), { depth: 0.05, bevelEnabled: false }).rotateX(-PI / 2), cm, 1.1 + i * 2.2, 0.12, 0, t, false); c.receiveShadow = false; }
      const sh = this.add(new T.ExtrudeGeometry(flatShape([[0, 0.02], [RAMP.len, 0.02], [RAMP.len, RAMP.h]]), { depth: RAMP.wid, bevelEnabled: false }).translate(0, 0, -hw), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), 0, 0, 0, q); sh.receiveShadow = false; // only there for its shadow
    } w.mesh(this.scene);
  }
  hoops() {
    this.nets = []; this.rims = []; const w = new World(this.setting.skin); w.lamp([0, 30, 10], 0xffe2b8, 1.4, 90);
    const k = { frame: 'team', frameGlow: 2.6, inner: 0xfff3d8, innerGlow: 1.8, pole: 0x596079, base: 0x2a2f44, ...this.setting.hoop };
    HOOPS.forEach((h, team) => {
      const s = Math.sign(h.x), t = this.teams[1 - team], own = (c) => c === 'team' ? t.color : c, bw = HOOP.boardW, lo = HOOP.boardLo, hi = HOOP.boardHi, B = HOOP.board + 0.3, face = HOOP.board + 0.02;
      // the pole, its pad and the arm that holds the board out over the court
      w.box(k.base, [2.6, 5.6, 2.4], [s * 44.6, 2.8, 0]); w.box(t.color, [2.7, 0.5, 2.5], [s * 44.6, 4.4, 0]); w.can(k.pole, 0.6, 12, [s * 44.8, 6, 0]); for (const z of [-1, 1]) w.bar(k.pole, [s * 44.8, 11.6, z * 0.3], [s * B, hi - 1.4, z * 3], 0.24).bar(k.pole, [s * 44.8, 8.2, z * 0.3], [s * B, lo + 1.2, z * 1.6], 0.24);
      const glass = new T.Mesh(new T.BoxGeometry(0.24, hi - lo, bw * 2), new T.MeshStandardMaterial({ color: 0xbcd2ff, transparent: true, opacity: 0.3, roughness: 0.25 })); glass.position.set(s * B, (hi + lo) / 2, 0); glass.castShadow = true; this.scene.add(glass);
      const frame = (y0, y1, z, c, r, glow) => w.neon([[s * face, y0, -z], [s * face, y0, z], [s * face, y1, z], [s * face, y1, -z]], c, { r, glow, closed: true }); frame(lo, hi, bw, own(k.frame), 0.24, k.frameGlow); frame(HOOP.y + 0.7, HOOP.y + 3.6, 2, own(k.inner), 0.13, k.innerGlow);
      const orange = mat(this.look.rim, null, { emissive: new T.Color(this.look.rimGlow), roughness: 0.4 }); this.rims.push(orange); this.add(new T.TorusGeometry(HOOP.R, 0.27, 8, 44).rotateX(PI / 2), orange, h.x, h.y, 0); this.add(new T.BoxGeometry(HOOP.board - HOOP.x - HOOP.R + 0.5, 0.35, 1.6), orange, s * (HOOP.x + HOOP.R + 0.25), h.y, 0);
      const N = 12, R = 5, net = new T.InstancedMesh(new T.CylinderGeometry(0.075, 0.075, 1, 4), mat(0xffffff, null, { emissive: 0x6a6a78 }), N * R * 2), o = new T.Object3D(), A = new T.Vector3(), C = new T.Vector3(), U = new T.Vector3(0, 1, 0), D = new T.Vector3(); net.castShadow = true; net.frustumCulled = false; net.position.set(h.x, h.y, 0); this.scene.add(net);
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
      default: super.event(e); }
  }
  resize() { super.resize(); const w = Math.floor(innerWidth * this.scale), h = Math.floor(innerHeight * this.scale); this.glow.size(w, h); this.mirror.size(w, h); }
  draw(m, alpha, dt, opt) {
    const calm = !!opt.calm; tick(this.t, dt, this.cheer, calm); this.dome.material.uniforms.t.value = calm ? 0 : this.t; this.move?.(this.t, dt, this.cheer, calm); const p = this.ball.position, O = this.shadow || (this.shadow = new T.Object3D()); this.past.unshift(p.clone()); this.past.length = min(this.past.length, 13);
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
    const k = smooth(this.swoop), v = this.setting.tour(opt.calm ? 0 : this.t, innerWidth < innerHeight), a = this.shine.set(...v.at), from = C.position.clone(), q = C.quaternion.clone(); C.position.copy(a); C.lookAt(...v.look); this.aim.copy(C.quaternion); C.position.lerpVectors(from, a, k); C.quaternion.slerpQuaternions(q, this.aim, k); C.fov = mix(C.fov, v.fov, k); C.setViewOffset(innerWidth, innerHeight, innerWidth * (v.dx || 0) * k, mix(this.off * innerHeight / 2, innerHeight * (v.dy || 0), k), innerWidth, innerHeight); C.updateProjectionMatrix();
  }
}
