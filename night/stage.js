// Night for Long Shot, Flip Shot, Pop Shot, Quick Flick and Slingshot: the same court, cars and rules, drawn the way Night Court is.
// Dark ground, a few lights that bleed into the air, and a floor that mirrors them. Each game brings its own small file with the colours,
// the paint on the floor, the lights on the cars and what stands in the distance: roof.js, flip.js, pop.js, quick.js, sling.js. The options are at LOOK below.
// The glow, the mirror and the building set (World) are Night Court's own.
import * as T from '../vendor/three.min.js';
import { Glow, Mirror } from '../shoebox/js/glow.js';
import { World, place, hot, tick, paint } from '../shoebox/js/kit.js';
import { place as seat, lean, ground, poles, fence, raise, art, scale } from '../courts/draw.js';
export { T, World, place, hot };
const { sin, cos, PI, max, min, abs, hypot } = Math;
export const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
export const tex = (c) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
export const dice = (r = 7) => () => (r = (r * 16807) % 2147483647) / 2147483647; // the same "random" numbers every time

// Everything a game's file can set. What it leaves out comes from here; objects are filled in one level deep.
// Colours can be hot: hot(0xff3355, 2) is brighter than white and glows. Around 1.5 is a soft glow, 3 is a neon tube.
export const LOOK = {
  night: true,
  css: { night: '#0b1030', sun: '#ffd58a', ink: '#0b1030', panel: '#0c1122e0', round: '12px' }, // the menu and the score
  sky: { top: 0x050a1c, mid: 0x142350, low: 0x3a3560, moon: [0.5, 0.3, 0.8], moonSize: 0.04, moonColor: 0xfff0d0, stars: 1 },
  fog: [0x2a2c56, 140, 460],                 // colour, where it starts, where it ends
  light: { sky: 0x8fa4e8, ground: 0x3a3558, amount: 1.7, lamp: 0xffe2b8, power: 2.4, from: [-24, 62, 27] }, // the light that is everywhere, and the one that throws shadows
  shine: { sky: 0x1a2450, lamps: [0x9fc0ff, 0xffd9a8], power: 5, amount: 0.5 }, // what the car's paint reflects
  floor: { base: '#262f4d', line: '#fff0d2', width: 0.28, zone: 0.2, key: 0.62, spot: '#e8932a', worn: 1, under: null, over: null }, // zone, key: how strongly the team colours show inside the arc and under the hoop. under(g, court), over(g, court): paint of your own, below and above the lines. g is a canvas in court units with 0, 0 in the middle
  wet: { puddles: 26, size: 60, dry: 0.12, wet: 0.6, ripple: 1 },   // how much the floor mirrors. dry: 0 and wet: 0 for not at all
  wall: { color: 0x20263c, tint: 0.3, edge: 'team', edgeGlow: 2.2, edgeHeight: 0.3, seam: 0xffa53a, seamGlow: 2, seamWidth: 0.22, glass: 0.012, panes: null, posts: 0x4a5272, rail: 0x7a86b0, railGlow: 0 }, // the curved wall. panes: a colour for glass you can clearly see above it, as strong as `glass`. edge: the light along its top, seam: the one along its foot. 'team', a colour, or null for none
  hoop: { frame: 'team', frameGlow: 2.6, inner: 0xfff3d8, innerGlow: 1.6, rim: 0xff7a22, rimGlow: 0.9, steel: 0x3a4262, net: 0.85, board: 0.16 },
  car: { // the lights on every car
    ring: null, ringGlow: 1.8, ringAt: 0.8, ringThick: 0.035, // a thin hoop of light on both sides of each tyre. 'team', a colour, or null. ringAt: 0.6 is the wheel rim, 0.95 the tread
    spot: null, spotGlow: 0.6, spotSize: 3.4,                  // a soft pool of light on the floor under each tyre
    under: 'team', underGlow: 0.4, underSize: 7.6,             // one big pool under the whole car
    beam: null, beamGlow: 0.35, beamLong: 15,                  // headlights on the floor ahead
    lamp: 0xfff1c4, lampGlow: 1.8, tail: 0xff3324, tailGlow: 1.8, trim: 'team', trimGlow: 1.2, tyre: 1, // tyre: 0.4 makes the rubber darker
  },
  ball: '#ff7d26', seam: '#1a0d0a', ballGlow: 0.22, dot: 0xfff0cc, sparks: 1.5,
  crowd: true, fans: 0.7, seat: 0x23283f, steel: 0x3a4262,       // crowd: false for nobody there. fans: how brightly they show
  pixel: 0, shades: 14, scan: 0.05,                               // pixel: 300 draws it as pixel art, that many dots across the short side of the screen, in this many shades of red, green and blue, with scanlines this dark
  bloom: 0.55, edge: 0.35,                                         // how far the light bleeds, and how dark the corners of the screen are
  skin: {},                                                        // the light on what you build(), see World
  build: null,                                                     // build(night, w): put up the scenery. Returns (t, dt, cheer, calm) => {} if something moves
};
const full = (k) => { const o = { ...LOOK, ...k }; for (const n in LOOK) { const v = LOOK[n]; if (v && typeof v === 'object' && !Array.isArray(v) && !v.isColor) o[n] = { ...v, ...k[n] }; } return o; };
const own = new Map(); export const nightLook = (k) => { if (!own.has(k)) own.set(k, full(k)); return own.get(k); };

let soft, ray, ring = {};
const softTex = () => soft || (soft = (() => { const [c, g] = cv(128, 128), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 10; i++) { const t = i / 10; q.addColorStop(t, `rgba(255,255,255,${(1 - t) ** 2.2})`); } g.fillStyle = q; g.fillRect(0, 0, 128, 128); return tex(c); })());
const rayTex = () => ray || (ray = (() => { const [c, g] = cv(128, 256), im = g.createImageData(128, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 128; x++) { const v = 1 - y / 255, w = 0.14 + v * 0.8, u = abs(x - 63.5) / 63.5, a = max(0, 1 - (u / w) ** 2) * (1 - v) ** 1.5 * min(1, v * 14), i = (y * 128 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = a * 255; } g.putImageData(im, 0, 0); return tex(c); })());
const add = (map, color, k, o = {}) => new T.MeshBasicMaterial({ map, color: hot(color, k), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, ...o });

// the last step of drawing, for pixel art: few shades, with a fine checker where one turns into the next
const pixels = (plain, shades, scan) => new T.ShaderMaterial({ uniforms: plain.uniforms, vertexShader: plain.vertexShader, depthTest: false, depthWrite: false, toneMapped: false, fragmentShader: plain.fragmentShader.replace('vec4(c + (h(gl_FragCoord.xy) - .5) / 160., 1.)', `vec4(floor(c * ${shades.toFixed(1)} + bayer(gl_FragCoord.xy)) / ${shades.toFixed(1)} * (1. - ${scan.toFixed(3)} * mod(floor(gl_FragCoord.y), 2.)), 1.)`)
  .replace('float h(vec2 p)', 'float b2(vec2 a) { a = floor(a); return fract(a.x * .5 + a.y * a.y * .75); } float bayer(vec2 a) { return b2(a * .5) * .25 + b2(a) + .03; } float h(vec2 p)') });

// Panes of glass you can see, from low to high all the way round the court: a pale edge on each pane and a slanted shine across it. Used by day too.
export function panes(sweep, low, high, color, opacity) {
  const [c, g] = cv(256, 256), band = (x, w, a) => { g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.moveTo(x, 256); g.lineTo(x + w, 256); g.lineTo(x + w + 90, 0); g.lineTo(x + 90, 0); g.fill(); };
  g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(0, 0, 256, 256); band(24, 44, 0.3); band(80, 14, 0.3); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(0, 0, 256, 256);
  const geo = sweep([[0, low], [0, high]], () => new T.Color(color)), uv = geo.attributes.uv; let far = 0; for (let i = 0; i < uv.count; i++) far = max(far, uv.getX(i)); const n = Math.round(far * 4 / 14); // whole panes, about 14 wide
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / far * n, i % 2);
  const map = tex(c); map.wrapS = T.RepeatWrapping; const o = new T.Mesh(geo, new T.MeshBasicMaterial({ map, vertexColors: true, transparent: true, opacity, depthWrite: false, fog: false })); o.renderOrder = 1; return o;
}

// ── seeing through the wall ──
// The ball camera may go out past the wall. The wall itself is only drawn from the inside. Everything that stands behind it (posts, seats, crowd, backboard, lamps) is
// passed through giveWay(), and on the side where the camera is, it is not drawn. Used by day too.
const cut = { value: new T.Vector3(0, 0, 1) }; // which way is out (x, z), and how far out the cut is. 0, 0, 1 cuts nothing
const bend = { value: new T.Vector3(0, 0, 1e6) }, eye = { value: new T.Vector2() }; // the middle of the court's corner and its radius, and where the camera is
export const CUT_USES = 'varying vec2 vCut; uniform vec3 cut, bend; uniform vec2 eye;';
// Past a flat cut in front of the camera nothing is drawn. The wall curves away from that cut at the corners, so what stands right against the wall also goes wherever the camera is on the outside of that bit of wall
export const CUT = 'if (dot(vCut, cut.xy) > cut.z) discard; { vec2 a = abs(vCut) - bend.xy, n = a.x > 0. && a.y > 0. ? normalize(a) : a.x > a.y ? vec2(1., 0.) : vec2(0., 1.); float o = dot(a, n) - bend.z; n *= sign(vCut); if (o > -.3 && o < 2. && dot(eye - vCut, n) + o > -.3) discard; }';
export function giveWay(m) {
  if (m.uniforms) { Object.assign(m.uniforms, { cut, bend, eye }); return m; } // a shader of its own: it sets vCut, and puts CUT_USES and CUT in itself
  const was = m.onBeforeCompile, key = 'cut ' + was; m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (s, r) => { was.call(m, s, r); Object.assign(s.uniforms, { cut, bend, eye }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCut;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 q = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nq = instanceMatrix * q;\n#endif\nvCut = (modelMatrix * q).xz; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + CUT_USES).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + CUT); };
  return m;
}
// Call it whenever the camera has moved. shell: the game's own measure of how far a point is from the wall. Says whether the camera is outside
export function seeThrough(at, shell, { halfL, halfW, corner, plan }) {
  const o = shell({ x: at.x, y: 30, z: at.z }, {}), out = o.d < 0.5 && !o.y; eye.value.set(at.x, at.z); bend.value.set(halfL - corner, halfW - corner, out && !plan ? corner : 1e6);
  if (out) cut.value.set(-o.x, -o.z, -o.x * at.x - o.z * at.z + o.d - 0.3); else cut.value.set(0, 0, 1); return out;
}

// The scenery is laid out round the home court. Round a bigger one, each thing moves out by as much as the court has grown. What is placed by the court itself goes through still()
class Round extends World {
  constructor(skin, { halfL, halfW }) { super(skin); this.x = Math.max(0, halfL - 66); this.z = Math.max(0, halfW - 42); this.on = this.x + this.z > 0; }
  still(put) { const was = this.on; this.on = false; put(); this.on = was; }
  by(x, z) { const k = (q, half) => Math.max(-1, Math.min(1, q / half)); return [this.x * k(x, 66), this.z * k(z, 42)]; }
  put(g, color, size, at = [0, 0, 0], turn, o = {}) {
    if (!this.on) return super.put(g, color, size, at, turn, o); if (!o.within) { const [x, z] = this.by(at[0], at[2]); return super.put(g, color, size, [at[0] + x, at[1], at[2] + z], turn, o); }
    return super.put(g, color, size, at, turn, { ...o, within: this.moved(o.within) });
  }
  moved(m) { const e = m.elements, [x, z] = this.by(e[12], e[14]); return new T.Matrix4().makeTranslation(x, 0, z).multiply(m); }
  lamp(at, color, power, reach, within) { if (!this.on) return super.lamp(at, color, power, reach, within); if (within) return super.lamp(at, color, power, reach, this.moved(within)); const [x, z] = this.by(at[0], at[2]); return super.lamp([at[0] + x, at[1], at[2] + z], color, power, reach); }
}
export class Night {
  // stage: the game's own Stage, with the scene to fill. parts: the game's sizes and shapes
  constructor(stage, k, parts) {
    Object.assign(this, parts); this.stage = stage; this.k = k; this.scene = stage.scene; this.mirror = new Mirror(stage.r); this.glow = stage.bloom || (stage.bloom = new Glow(stage.r, stage.mobile)); this.glow.on = true; this.bin = [this.mirror.rt];
    const G = this.glow; G.plain ||= G.out; G.smooth ??= G.scene.samples; G.out = k.pixel ? pixels(G.plain, k.shades, k.scan) : G.plain; const samples = k.pixel ? 0 : G.smooth; if (G.scene.samples !== samples) { G.scene.dispose(); G.scene.samples = samples; } if (k.pixel) this.bin.push(G.out);
    this.glow.out.uniforms.edge.value = k.edge; stage.r.toneMapping = T.NoToneMapping; stage.r.toneMappingExposure = 1;
  }
  dispose() { for (const o of this.bin) o.dispose(); }
  colour(c, team) { return c === 'team' ? this.TEAMS[team].color : c; }
  put(geo, m, mirrored = false, p = this.scene) { const o = new T.Mesh(geo, m); p.add(o); if (mirrored) this.mirror.add(o); return o; }

  // ── sky and light ──
  sky() {
    const { scene: s, k, stage } = this, q = k.sky, m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { top: { value: new T.Color(q.top) }, mid: { value: new T.Color(q.mid) }, low: { value: new T.Color(q.low) }, moon: { value: new T.Vector3(...(q.moon || [0, -1, 0])).normalize() }, mc: { value: q.moon ? hot(q.moonColor, 1.9) : new T.Color(0) }, ms: { value: q.moon ? q.moonSize : 1e-4 }, stars: { value: q.stars }, t: { value: 0 } },
      vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 top, mid, low, moon, mc; uniform float ms, stars, t; float h(vec3 p) { return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55); }
        void main() { vec3 n = normalize(d); float y = max(n.y, 0.); vec3 c = mix(mix(low, mid, smoothstep(0., .22, y)), top, smoothstep(.15, .75, y)); vec3 g = n * 150., i = floor(g), f = fract(g) - .5; float r = h(i); if (r > .986) c += stars * vec3(.9, .95, 1.1) * smoothstep(.34, .05, length(f)) * (.35 + fract(r * 971.) * 1.3) * (.8 + .2 * sin(t * 2. + r * 900.)) * smoothstep(.02, .25, n.y);
          float a = distance(n, moon); c += mc * .1 * exp(-a * 7.); vec3 q = n * 60.; c = mix(c, mc * (.86 + .14 * sin(q.x * 1.3) * sin(q.y * 1.7)), 1. - smoothstep(ms * .93, ms, a)); gl_FragColor = vec4(c, 1.); }` });
    const dome = this.dome = new T.Mesh(new T.SphereGeometry(560, 32, 20), m); dome.frustumCulled = false; dome.renderOrder = -10; s.add(dome); s.background = new T.Color(q.low); s.fog = new T.Fog(...k.fog);
    // what the paint reflects: a dark room with a few soft lamps
    const pm = new T.PMREMGenerator(stage.r), es = new T.Scene(), e = k.shine; es.background = new T.Color(e.sky); for (let i = 0; i < 4; i++) { const l = new T.Mesh(new T.BoxGeometry(12, 1, 6), new T.MeshBasicMaterial({ color: hot(e.lamps[i % e.lamps.length], e.power) })); l.position.set(i < 2 ? 14 : -14, 18, i % 2 ? 14 : -14); es.add(l); }
    const rt = pm.fromScene(es, 0.03); es.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); pm.dispose(); this.bin.push(rt); s.environment = rt.texture; s.environmentIntensity = e.amount;
    const l = k.light; s.add(new T.HemisphereLight(l.sky, l.ground, l.amount)); const sun = new T.DirectionalLight(l.lamp, l.power); sun.position.set(...l.from); return sun; // the game sets up its shadows, the same as by day
  }

  build() { this.floor(); this.walls(); this.hoops(); const w = new Round(this.k.skin, this.COURT); w.m = giveWay(paint()); this.move = this.k.build?.(this, w) || null; if (w.p.length) w.mesh(this.scene, this); if (this.k.crowd) this.stage.crowd(); else this.stage.fans = []; }

  // ── the court ──
  floorPaint() {
    const { COURT, HOOP, HOOPS, THROW, TEAMS } = this, k = this.k.floor, S = scale(COURT), L = COURT.halfL, W = COURT.halfW, HX = L - HOOP.aim, K = L - 27, w = L * 2 * S, h = W * 2 * S, [c, g] = cv(w, h), rnd = dice(11), court = { L, W, HX, K, three: THROW.threeLine, R: HOOP.R, S: HOOP.S, TEAMS, rnd };
    g.fillStyle = k.base; g.fillRect(0, 0, w, h); g.save(); g.translate(w / 2, h / 2); g.scale(S, S); if (k.under) { g.save(); k.under(g, court); g.restore(); } art(g, COURT, HOOPS, { line: k.line, teams: TEAMS.map((t) => t.css), k: 0.3 });
    const line = (f, width = k.width, c = k.line) => { g.lineWidth = width; g.strokeStyle = c; g.beginPath(); f(); g.stroke(); };
    TEAMS.forEach((t, i) => { const s = i ? 1 : -1, x = s > 0 ? K : -L; g.save(); seat(COURT, HOOPS[1 - i]).on(g); g.fillStyle = t.css; g.globalAlpha = k.zone; g.beginPath(); g.arc(s * HX, 0, THROW.threeLine, 0, 7); g.fill(); g.globalAlpha = k.key; g.fillRect(x, -9, L - K, 18); g.globalAlpha = 1;
      if (k.width) { line(() => g.rect(s > 0 ? K : -L - 1, -9, L - K + 1, 18)); line(() => g.arc(s * K, 0, 7, 0, 7)); line(() => g.arc(s * HX, 0, THROW.threeLine, 0, 7)); }
      line(() => { g.moveTo(s * L, -HOOP.R); g.lineTo(s * (L - HOOP.S), -HOOP.R); g.arc(s * (L - HOOP.S), 0, HOOP.R, -PI / 2, PI / 2, s > 0); g.lineTo(s * L, HOOP.R); }, 0.34); g.restore(); }); // the outline of the hoop, straight below it
    g.rotate(lean(HOOPS)); if (k.width) line(() => { g.moveTo(0, -W * 1.2); g.lineTo(0, W * 1.2); }); if (k.spot) { g.fillStyle = k.line; g.beginPath(); g.arc(0, 0, 7, 0, 7); g.fill(); g.fillStyle = k.spot; g.beginPath(); g.arc(0, 0, 6.6, 0, 7); g.fill(); } if (k.over) { g.save(); g.rotate(-lean(HOOPS)); k.over(g, court); g.restore(); } g.restore();
    if (k.worn) { // tyre marks and grit
      g.lineCap = 'round'; for (let i = 0; i < 20 * k.worn; i++) { const x = rnd() * w, y = rnd() * h, r = (5 + rnd() * 12) * S, a = rnd() * 7, l = 0.4 + rnd() * 1.1; for (const o of [0, 3.2 * S]) { g.strokeStyle = `rgba(6,7,16,${0.1 + rnd() * 0.14})`; g.lineWidth = 0.6 * S; g.beginPath(); g.arc(x, y, r + o, a, a + l); g.stroke(); } }
      for (let i = 0; i < 26000 * k.worn; i++) { g.fillStyle = rnd() < 0.55 ? `rgba(4,5,14,${rnd() * 0.35})` : `rgba(210,220,255,${rnd() * 0.11})`; const s = 0.7 + rnd() * 1.8; g.fillRect(rnd() * w, rnd() * h, s, s); }
    } return tex(c);
  }
  repaint() { const m = this.painted; m.map.dispose(); m.map = this.floorPaint(); if (this.hill) this.hill.map = m.map; } // for when a font has arrived
  puddles() { // white = standing water
    const { puddles: n, size } = this.k.wet, [c, g] = cv(1024, 652), rnd = dice(23), jit = (n) => (rnd() - 0.5) * n; g.fillStyle = '#1c1c1c'; g.fillRect(0, 0, 1024, 652); g.filter = 'blur(5px)'; for (let i = 0; i < n; i++) { const x = rnd() * 1024, y = rnd() * 652, r = size * (0.35 + rnd()); g.fillStyle = `rgba(255,255,255,${0.35 + rnd() * 0.55})`; for (let j = 0; j < 6; j++) { g.beginPath(); g.ellipse(x + jit(r * 1.7), y + jit(r * 0.9), r * (0.4 + rnd() * 0.6), r * (0.25 + rnd() * 0.35), jit(1), 0, 7); g.fill(); } } g.filter = 'none'; const t = new T.CanvasTexture(c); this.bin.push(t); return t;
  }
  floor() {
    const g = ground(this.COURT);
    const m = this.painted = new T.MeshStandardMaterial({ map: this.floorPaint(), roughness: 0.8, envMapIntensity: 0 }); const { dry, wet } = this.k.wet; if (max(dry, wet) > 0) this.mirror.wet(m, this.puddles(), this.k.wet); else this.mirror.on = false; // a dry floor costs nothing extra
     this.put(g, m).receiveShadow = true;
    const w = this.k.wall, up = raise(this.COURT, this.scene, this.TEAMS, m, hot(typeof w.seam === 'number' ? w.seam : 0xffc36a, 1.4), { night: true, glow: 1.8, foot: w.color, wall: '#23263a', lit: ['#ffc36a', '#ffd99a', '#ffb050', '#6fd0c4'], share: 0.38 }); this.hill = up.mat; this.stage.fade = up.fade;
  }
  walls() {
    const { COURT: { fillet: F, wall: H }, TEAMS, sweep } = this, k = this.k.wall, q = new T.Color(), base = new T.Color(k.color), A = TEAMS.map((t) => new T.Color(t.color)), side = { vertexColors: true }; // drawn from the inside only
    const ramp = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * PI / 2; ramp.push([F - sin(a) * F, F - cos(a) * F]); }
    this.put(sweep(ramp, (x, t) => q.copy(base).lerp(A[x > 0 ? 1 : 0], k.tint * t * t)), new T.MeshStandardMaterial({ ...side, roughness: 0.6, envMapIntensity: 0.25 })).receiveShadow = true;
    const strip = (profile, c, glow, mirrored) => this.put(sweep(profile, (x) => q.set(this.colour(c, x > 0 ? 1 : 0)).multiplyScalar(glow)), new T.MeshBasicMaterial({ ...side, fog: false }), mirrored);
    if (k.edge !== null) strip([[0, F], [0, F + k.edgeHeight]], k.edge, k.edgeGlow, true); if (k.seam !== null) strip([[F + k.seamWidth / 2, 0.05], [F - k.seamWidth / 2, 0.06]], k.seam, k.seamGlow);
    if (k.rail !== null) strip([[0, H - 0.08], [0, H + 0.08]], k.rail, k.railGlow || 1); if (k.panes !== null) this.scene.add(panes(sweep, F + k.edgeHeight, H, k.panes, k.glass)); else if (k.glass) this.put(sweep([[0, F + 0.45], [0, H]], () => q.set(0xffffff)), new T.MeshBasicMaterial({ ...side, transparent: true, opacity: k.glass, depthWrite: false }));
    if (k.posts !== null) { const posts = poles(this.COURT); const im = new T.InstancedMesh(new T.BoxGeometry(0.22, H - F, 0.22), giveWay(new T.MeshLambertMaterial({ color: k.posts })), posts.length), o = new T.Object3D(); posts.forEach((p, i) => { o.position.set(p[0] + p[2] * 0.25, (H + F) / 2, p[1] + p[3] * 0.25); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); this.scene.add(fence(this.COURT, im, posts)); }
  }
  hoops() {
    const { HOOPS, HOOP: { S, R, y, tube }, COURT, TEAMS, stage, hoopLine, makeNet } = this, k = this.k.hoop; stage.nets = []; stage.rims = [];
    HOOPS.forEach((h, team) => {
      const s = Math.sign(h.x), X = s * COURT.halfL, wx = X - s * 0.1, at = seat(COURT, h), turn = at.m(), bar = (geo, m, x, y, z, mirrored) => { geo.translate(x, y, z).applyMatrix4(turn); return this.put(geo, m, mirrored); }, lit = (c, g) => giveWay(new T.MeshBasicMaterial({ color: hot(this.colour(c, 1 - team), g), fog: false }));
      if (k.board) bar(new T.BoxGeometry(0.08, 9, 15), giveWay(new T.MeshStandardMaterial({ color: 0xbcd2ff, transparent: true, opacity: k.board, roughness: 0.2, depthWrite: false })), wx, y + 4.4, 0);
      const f = lit(k.frame, k.frameGlow), n = lit(k.inner, k.innerGlow); for (const q of [-1, 1]) { bar(new T.BoxGeometry(0.24, 0.32, 15.32), f, wx, y + 4.4 + q * 4.5, 0, true); bar(new T.BoxGeometry(0.24, 9, 0.32), f, wx, y + 4.4, q * 7.5, true); bar(new T.BoxGeometry(0.2, 0.2, 5.2), n, wx, y + 3.3 + q * 1.8, 0, true); bar(new T.BoxGeometry(0.2, 3.6, 0.2), n, wx, y + 3.3, q * 2.5, true); }
      const pts = hoopLine(40).map(([a, z]) => new T.Vector3(-s * a, 0, z)), path = new T.CurvePath(); pts.push(pts[0]); for (let i = 1; i < pts.length; i++) path.add(new T.LineCurve3(pts[i - 1], pts[i]));
      const rim = bar(new T.TubeGeometry(path, 150, tube, 8, false), new T.MeshStandardMaterial({ color: k.rim, emissive: hot(k.rim, k.rimGlow), roughness: 0.4 }), X, y, 0, true); rim.castShadow = true;
      const steel = giveWay(new T.MeshStandardMaterial({ color: k.steel, roughness: 0.5, metalness: 0.3 })); bar(new T.BoxGeometry(0.5, 0.9, 2 * R + 1.6), steel, X + s * 0.05, y - 0.1, 0); for (const q of [-1, 1]) bar(new T.BoxGeometry(S + 2.4, 0.26, 0.3).rotateZ(s * 0.52), steel, X - s * (S + 1.4) / 2, y - 1.1, q * (R + 0.15));
      const net = makeNet(s); net.position.set(h.wx, y - 0.1, h.wz); net.rotation.y = at.a; net.material.opacity = k.net; this.scene.add(net); stage.nets.push(net); stage.rims.push(rim);
    });
  }

  // ── the lights on a car. m: what makeCar returned ──
  car(m, team, mine = false) {
    const light = (c) => mine && c !== null ? 0xffffff : this.colour(c, team); // the rings on the tyres and the trim: white on your own car
    const k = this.k.car, { ARM } = this, mat = m.mat, r = ARM.tyre; const floor = (w, d, map, c, g) => { const geo = new T.PlaneGeometry(w, d).rotateX(-PI / 2), q = add(map, this.colour(c, team), g); m.own.push(geo); this.nth = (this.nth || 0) + 1; mat['glow' + this.nth] = q; return new T.Mesh(geo, q); };
    m.under.material.map = softTex(); if (k.under === null) m.under.material.opacity = 0; else { m.under.material.color.copy(hot(this.colour(k.under, team), k.underGlow)); m.under.material.opacity = 1; } m.under.scale.setScalar(k.underSize / 7.6);
    const pools = new T.Group(); pools.scale.setScalar(7.6 / k.underSize); m.under.add(pools);
    if (k.spot !== null) for (const x of [-1, 1]) for (const z of [-1, 1]) { const o = floor(k.spotSize, k.spotSize, softTex(), k.spot, k.spotGlow); o.position.set(x * ARM.track, 0.02, z * ARM.length); pools.add(o); }
    if (k.beam !== null) { const o = floor(k.beamLong * 0.8, k.beamLong, rayTex(), k.beam, k.beamGlow); o.rotation.y = PI; o.position.set(0, 0.03, 2 + k.beamLong / 2); pools.add(o); }
    if (k.ring !== null) { const id = k.ringAt + ' ' + k.ringThick, g = ring[id] || (ring[id] = new T.TorusGeometry(k.ringAt * r, k.ringThick, 6, 40).rotateY(PI / 2)), q = mat.ring = new T.MeshBasicMaterial({ color: hot(light(k.ring), k.ringGlow), fog: false }), x = 0.4 - max(0, k.ringAt - 0.76) * 0.45; for (const w of m.spin) for (const s of [-1, 1]) { const o = new T.Mesh(g, q); o.position.x = s * x; w.add(o); } }
    mat.lamp.color.copy(hot(k.lamp, k.lampGlow)); mat.tail.color.copy(hot(k.tail, k.tailGlow)); if (k.trim !== null) mat.light.color.copy(hot(light(k.trim), k.trimGlow)); mat.wheel.color.multiplyScalar(k.tyre); mat.stud.color.multiplyScalar(k.tyre);
    m.body.traverse((o) => { if (o.isSprite) { o.material.color.set(k.lamp); o.material.opacity = 0.4; } });
  }

  size(w, h) { this.glow.size(w, h); this.mirror.size(w, h); }
  // a slow phone gives up the reflections first, then the glow. Returns how to put it back
  ease() { const o = this.mirror.on ? this.mirror : this.glow.on ? this.glow : null; if (!o) return null; o.on = false; return () => { o.on = true; }; }
  step(t, dt, cheer, calm) { tick(t, dt, cheer, calm); this.dome.material.uniforms.t.value = calm ? 0 : t; this.move?.(t, dt, cheer, calm); }
  paint(camera) { this.dome.position.copy(camera.position); this.mirror.render(camera); this.glow.render(this.scene, camera); if (this.glow.on) this.glow.out.uniforms.gain.value = this.k.bloom; }
}
