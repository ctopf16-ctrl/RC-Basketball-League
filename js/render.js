// Everything you see: court, sky, crowd, hoops, cars, particles and camera.
import * as T from '../vendor/three.min.js';
import { COURT, HOOP, TEAMS, BALL, THROW, ARM, CAR, FLIP } from './config.js';
import { shell, HOOPS, moveBall, inHoop, endOf, high as above } from './sim.js';
import { around, floorAt, within } from '../courts/roof.js';
import { place, lean, ground, poles, fence, stands, raise, over as clear, art, scale } from '../courts/draw.js';
import { makeCar, glow } from './carmodel.js';
import { Night, nightLook, panes, giveWay, seeThrough } from '../night/stage.js';
import { Props } from './props.js';
import { button, flight, ahead, cutter, open } from './dunk.js';

const { sin, cos, PI, max, min, abs, hypot, exp, round } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t, len) => { const k = min(1, t / len); return k * k * (3 - 2 * k); };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };

function floorTexture(k) {
  const S = scale(COURT), HX = COURT.halfL - HOOP.aim, K = COURT.halfL - 27, W = COURT.halfL * 2 * S, H = COURT.halfW * 2 * S, [c, g] = canvas(W, H);
  let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  if (k.floor === 'neon') { // dark painted boards with a glowing grid
    g.fillStyle = '#10163a'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 42) for (let x = (y / 42 % 2) * -60; x < W; x += 120) { g.fillStyle = `hsl(${229 + rnd() * 8} 52% ${13 + rnd() * 4}%)`; g.fillRect(x, y, 118, 40); }
    g.lineWidth = 3; for (const [a, c] of [[-1, TEAMS[0].css], [1, TEAMS[1].css]]) { g.strokeStyle = c; g.globalAlpha = 0.2; for (let i = 0; i < 12; i++) { const x = W / 2 + a * (110 + i * 104); g.beginPath(); g.moveTo(x, 0); g.lineTo(x + a * 130, H / 2); g.lineTo(x, H); g.stroke(); } } g.globalAlpha = 1;
  } else if (k.floor === 'paint') { // sunny painted concrete: a sunburst out of the middle
    const B = k.burst || ['#f4cf86', '#f6d791', '#57bfae']; g.fillStyle = B[0]; g.fillRect(0, 0, W, H); g.save(); g.translate(W / 2, H / 2);
    for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * PI; g.fillStyle = B[i % 2 ? 1 : 2]; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, W, a, a + PI / 12); g.fill(); } g.restore();
    for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? 'rgba(80,70,50,.07)' : 'rgba(255,255,255,.12)'; g.fillRect(rnd() * W, rnd() * H, 3, 3); }
  } else { g.fillStyle = '#d99a5b'; g.fillRect(0, 0, W, H); }
  if (k.floor === 'wood') for (let y = 0; y < H; y += 17) { let x = -rnd() * 200; while (x < W) { const l = 120 + rnd() * 160; g.fillStyle = `hsl(${27 + rnd() * 6} ${52 + rnd() * 12}% ${54 + rnd() * 9}%)`; g.fillRect(x, y, l - 1, 16); x += l; } }
  g.save(); g.translate(W / 2, H / 2); g.scale(S, S); art(g, COURT, HOOPS, { line: k.line, teams: TEAMS.map((t) => t.css), k: k.floor === 'neon' ? 0.3 : 0.5 });
  TEAMS.forEach((t, i) => { // the team defending an end owns its paint
    const s = i ? 1 : -1; g.save(); place(COURT, HOOPS[1 - i]).on(g); g.fillStyle = t.css; g.globalAlpha = k.floor === 'neon' ? 0.34 : 0.9;
    g.fillRect(s > 0 ? K : -COURT.halfL, -9, COURT.halfL - K, 18);
    g.globalAlpha = k.floor === 'paint' ? 0.3 : 0.16; g.beginPath(); g.arc(s * HX, 0, THROW.threeLine, 0, 7); g.fill();
    g.globalAlpha = 1; g.strokeStyle = k.floor === 'neon' ? t.css : k.line; g.lineWidth = k.floor === 'neon' ? 0.4 : 0.28;
    g.strokeRect(s > 0 ? K : -COURT.halfL - 1, -9, COURT.halfL - K + 1, 18);
    g.beginPath(); g.arc(s * K, 0, 7, 0, 7); g.stroke(); g.beginPath(); g.arc(s * HX, 0, THROW.threeLine, 0, 7); g.stroke();
    // the outline of the hoop, straight below it
    g.strokeStyle = k.mark; g.lineWidth = 0.34; g.beginPath(); g.moveTo(s * COURT.halfL, -HOOP.R); g.lineTo(s * (COURT.halfL - HOOP.S), -HOOP.R); g.arc(s * (COURT.halfL - HOOP.S), 0, HOOP.R, -PI / 2, PI / 2, s > 0); g.lineTo(s * COURT.halfL, HOOP.R); g.stroke(); g.restore();
  });
  g.strokeStyle = k.line; g.lineWidth = 0.28;
  g.rotate(lean(HOOPS)); g.beginPath(); g.moveTo(0, -COURT.halfW * 1.2); g.lineTo(0, COURT.halfW * 1.2); g.stroke();
  g.fillStyle = k.centre; g.beginPath(); g.arc(0, 0, 7, 0, 7); g.fill(); g.stroke();
  // centre mark: a wheel that is also a ball
  g.lineWidth = 0.55; const ink = k.floor === 'paint' ? TEAMS[0].css : k.mark; g.strokeStyle = ink; g.beginPath(); g.arc(0, 0, 4.4, 0, 7); g.stroke();
  g.beginPath(); g.arc(-6.4, 0, 4.4, -0.72, 0.72); g.stroke(); g.beginPath(); g.arc(6.4, 0, 4.4, PI - 0.72, PI + 0.72); g.stroke();
  for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI; g.save(); g.rotate(a); g.fillStyle = ink; g.fillRect(-0.45, 4.7, 0.9, 1.0); g.restore(); }
  g.restore(); return tex(c);
}

function ballTexture(k) {
  const [c, g] = canvas(512, 256); g.fillStyle = k.ball; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 5000; i++) { g.fillStyle = i % 2 ? 'rgba(120,45,5,.22)' : 'rgba(255,190,120,.2)'; g.fillRect(Math.random() * 512, Math.random() * 256, 2, 2); }
  g.strokeStyle = k.seam; g.lineWidth = 6;
  g.beginPath(); g.moveTo(0, 128); g.lineTo(512, 128); g.stroke();
  for (const x of [0, 256, 512]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
  for (const x of [128, 384]) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * 26, 0); g.quadraticCurveTo(x + s * 104, 128, x + s * 26, 256); g.stroke(); }
  return tex(c);
}

function skyTexture(look) {
  const [c, g] = canvas(1024, 512), k = g.createLinearGradient(0, 0, 0, 512);
  look.sky.forEach(([a, b]) => k.addColorStop(a, b));
  g.fillStyle = k; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < look.stars; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.7})`; g.fillRect(Math.random() * 1024, Math.random() * (look.stars > 200 ? 215 : 120), 1.6, 1.6); }
  const [ox, oy, o1, o2, o3, or] = look.orb, s = g.createRadialGradient(ox, oy, 4, ox, oy, 120), e = or / 120; s.addColorStop(0, o1); s.addColorStop(e, o2); s.addColorStop(e + 0.03, `rgba(${o3},.55)`); s.addColorStop(1, `rgba(${o3},0)`);
  g.fillStyle = s; g.fillRect(ox - 150, oy - 150, 300, 300);
  g.fillStyle = look.cloud; for (let i = 0; i < 16; i++) { g.beginPath(); g.ellipse(i * 70 + Math.random() * 40, 165 + Math.random() * 60, 60 + Math.random() * 60, 3 + Math.random() * 5, 0, 0, 7); g.fill(); }
  return tex(c);
}

const perimeter = (n) => around(COURT, n); // along the foot of the wall: [x, z, nx, nz] with n pointing outward
// Sweep a profile of [inset, height] points round the perimeter, coloured by side of court.
function sweep(profile, colour) {
  const per = perimeter(), pos = [], col = [], idx = [], uv = [], m = profile.length; let run = 0;
  // split the sides at midcourt so the two team colours meet cleanly
  const pts = []; per.forEach((p, i) => { const q = per[i - 1]; if (q && q[0] * p[0] < 0) for (const x of [0.02, -0.02]) { const u = q[0] > 0 ? x : -x, t = (u - q[0]) / (p[0] - q[0]); pts.push([u, q[1] + (p[1] - q[1]) * t, p[2], p[3]]); } pts.push(p); });
  pts.forEach((p, i) => { if (i) run += hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); profile.forEach(([ins, h], j) => { pos.push(p[0] - p[2] * ins, h, p[1] - p[3] * ins); const k = colour(p[0], j / (m - 1)); col.push(k.r, k.g, k.b); uv.push(run / 4, h / 4); if (i && j) { const a = i * m + j; idx.push(a, a - m, a - 1, a - 1, a - m, a - m - 1); } }); });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// Outline of the D, as [out from the wall, along the wall], starting and ending at the wall.
function hoopLine(n) {
  const { S, R } = HOOP, len = 2 * S + PI * R, out = [];
  for (let i = 0; i <= n; i++) { const d = i / n * len; if (d < S) out.push([d, -R]); else if (d > len - S) out.push([len - d, R]); else { const a = (d - S) / R - PI / 2; out.push([S + cos(a) * R, sin(a) * R]); } }
  return out;
}
function makeNet(s) { // local origin on the wall at rim height; s is the end of the court
  const N = 26, R = 6, W = N + 1, line = hoopLine(N), wall = 10, g = new T.BufferGeometry(), idx = [], M = W + wall;
  for (let i = 1; i < wall + 1; i++) line.push([0.12, HOOP.R - i / (wall + 1) * 2 * HOOP.R]);
  for (let j = 0; j < R; j++) for (let i = 0; i < M; i++) idx.push(j * M + i, (j + 1) * M + (i + (j % 2)) % M, j * M + i, (j + 1) * M + (i + (j % 2) + M - 1) % M);
  g.setAttribute('position', new T.BufferAttribute(new Float32Array((R + 1) * M * 3), 3)); g.setIndex(idx);
  const o = new T.LineSegments(g, new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 })); o.frustumCulled = false;
  o.userData.shape = (kick) => { const a = g.attributes.position.array; let n = 0; for (let j = 0; j <= R; j++) { const t = j / R, w = mix(1, 0.72, Math.sqrt(t)) + kick * sin(t * PI) * 0.12, y = -t * (3.6 + kick * 1.4); for (let i = 0; i < M; i++) { const p = line[i], q = line[(i + 1) % M], h = j % 2 ? 0.5 : 0; a[n++] = -s * mix(p[0], q[0], h) * w; a[n++] = y; a[n++] = mix(p[1], q[1], h) * w; } } g.attributes.position.needsUpdate = true; };
  o.userData.shape(0); return o;
}

class Sparks { // one pooled point cloud for all effects
  constructor(scene, n = 900) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.s = new Float32Array(n); this.d = Array.from({ length: n }, () => ({ life: 0, max: 1, v: [0, 0, 0], g: 0, size: 1, drag: 0 }));
    const g = this.g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('aColor', new T.BufferAttribute(this.c, 4)); g.setAttribute('aSize', new T.BufferAttribute(this.s, 1));
    this.m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { px: { value: 600 }, hot: { value: 1 } }, vertexShader: 'attribute vec4 aColor;attribute float aSize;varying vec4 k;uniform float px;void main(){k=aColor;vec4 q=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;gl_PointSize=min(90.,aSize*px/max(.1,-q.z));}', fragmentShader: 'varying vec4 k;uniform float hot;void main(){float d=length(gl_PointCoord-.5);float a=k.a*smoothstep(.5,.28,d);if(a<.01)discard;gl_FragColor=vec4(k.rgb*hot,a);}' });
    const o = new T.Points(g, this.m); o.frustumCulled = false; scene.add(o); this.col = new T.Color();
  }
  add(x, y, z, vx, vy, vz, color, size, life, g = 0, drag = 0) { const i = this.i = (this.i + 1) % this.n, d = this.d[i]; this.p.set([x, y, z], i * 3); this.col.set(color); this.c.set([this.col.r, this.col.g, this.col.b, 1], i * 4); d.v[0] = vx; d.v[1] = vy; d.v[2] = vz; d.life = d.max = life; d.g = g; d.size = size; d.drag = drag; }
  burst(p, n, color, sp, size, life, g = 20, up = 0.5) { for (let i = 0; i < n; i++) { const a = Math.random() * 7, u = Math.random() * 2 - 1 + up, s = sp * (0.4 + Math.random() * 0.8); this.add(p.x, p.y, p.z, cos(a) * s, u * s, sin(a) * s, Array.isArray(color) ? color[i % color.length] : color, size * (0.6 + Math.random() * 0.8), life * (0.5 + Math.random() * 0.7), g, 1.2); } }
  step(dt) { for (let i = 0; i < this.n; i++) { const d = this.d[i]; if (d.life <= 0) { this.s[i] = 0; continue; } d.life -= dt; const k = i * 3, f = exp(-d.drag * dt); d.v[1] -= d.g * dt; for (let j = 0; j < 3; j++) { d.v[j] *= f; this.p[k + j] += d.v[j] * dt; } if (this.p[k + 1] < 0.1) { this.p[k + 1] = 0.1; d.v[1] *= -0.3; } const t = max(0, d.life / d.max); this.c[i * 4 + 3] = min(1, t * 2); this.s[i] = d.size * (0.4 + 0.6 * t); } for (const a of ['position', 'aColor', 'aSize']) this.g.attributes[a].needsUpdate = true; }
}

const LINE = { from: 0.72 }; // Long Shot: where the dotted line starts, as a share of the time the ball takes to get to the top
const WALLCAM = { near: 15, gap: 4, look: 11, out: 20 }; // the camera when you are up a wall: never closer to the car than this, this far off the wall, looking this far ahead of the car. out: how far past the wall the ball camera may go
export class Stage {
  constructor(el, mobile, look) {
    this.mobile = mobile; this.cars = []; this.shake = 0; this.cheer = 0; this.dir = new T.Vector3(1, 0, 0); this.yaw = 0; this.cam = new T.Vector3(); this.look = new T.Vector3(); this.kick = [0, 0]; this.t = 0; this.squash = 0; this.sq = 0; this.air = 0;
    const r = this.r = new T.WebGLRenderer({ canvas: el, antialias: !mobile, powerPreference: 'high-performance' });
    r.toneMapping = T.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
    this.scale = min(devicePixelRatio || 1, mobile ? 1.75 : 2);
    this.camera = new T.PerspectiveCamera(62, 1, 0.3, 800);
    this.build(look);
  }

  // Put up the whole scene in one of the looks from versions.js. Call it again to change it.
  build(k) {
    if (this.scene) { this.night?.dispose(); if (!this.night) { this.envRT.dispose(); this.pm.dispose(); } this.scene.traverse(o => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) { if (m.map && m.map !== glow()) m.map.dispose(); m.dispose(); } o.dispose?.(); }); }
    const r = this.r, s = this.scene = new T.Scene(); this.cars = []; this.settled = false; this.before = null; this.n = this.sum = 0;
    const N = this.night = k.night ? new Night(this, k = nightLook(k), { COURT, HOOP, HOOPS, THROW, TEAMS, ARM, sweep, perimeter, hoopLine, makeNet }) : null; this.k = k;
    const sun = this.sun = N ? N.sky() : this.day(k); sun.castShadow = true; const q = 2048; sun.shadow.mapSize.set(q, q); Object.assign(sun.shadow.camera, { left: -max(66, COURT.halfL) - 6, right: max(66, COURT.halfL) + 6, top: max(42, COURT.halfW) + 12, bottom: -max(42, COURT.halfW) - 12, near: 5, far: COURT.halfL > 80 ? 190 : 160 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; s.add(sun, sun.target);
    if (N) N.build(); else { this.court(); this.skyline(); this.crowd(); this.hoops(); }
    this.props = new Props(this, k, N); // the ramps, and what lights up in the dunk games
    const ball = this.ball = new T.Mesh(new T.SphereGeometry(BALL.radius, 28, 20), new T.MeshStandardMaterial({ map: ballTexture(k), roughness: 0.7 })); ball.castShadow = true; if (N) ball.material.emissive.set(k.ball).multiplyScalar(k.ballGlow); this.ballBox = new T.Group(); this.ballBox.add(ball); s.add(this.ballBox);
    this.mark = new T.Mesh(new T.RingGeometry(1.5, 1.85, 32).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.8, depthWrite: false })); s.add(this.mark);
    this.sparks = new Sparks(s); if (N) this.sparks.m.uniforms.hot.value = k.sparks;
    // where the ball will come down (a ring on the floor and a see-through ball at rim height), in Flip Shot and Pop Shot. Gold when that is the hoop.
    this.land = new T.Group(); const lm = this.landM = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, depthTest: false, toneMapped: false }); // drawn over everything, so the ramp and the car never hide it
    this.land.add(new T.Mesh(new T.RingGeometry(1.75, 2.35, 40).rotateX(-PI / 2), lm), new T.Mesh(new T.CircleGeometry(0.5, 20).rotateX(-PI / 2), lm)); this.land.children.forEach(q => { q.renderOrder = 5; }); this.beam = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 1, 6).translate(0, 0.5, 0), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false })); this.land.add(this.beam); this.ghost = new T.Mesh(new T.SphereGeometry(BALL.radius, 20, 14).translate(0, HOOP.y, 0), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false })); this.land.add(this.ghost); this.land.visible = false; s.add(this.land);
    // Long Shot: a bright circle on the wall, where the shot is going to hit it
    const hm = (opacity) => new T.MeshBasicMaterial({ color: new T.Color(k.hit || 0xffffff).multiplyScalar(k.night ? 2.4 : 1), transparent: true, opacity, depthWrite: false, depthTest: false, side: T.DoubleSide, toneMapped: false }); this.hit = new T.Group(); this.hit.add(new T.Mesh(new T.RingGeometry(1.05, 1.5, 40), hm(1)), new T.Mesh(new T.CircleGeometry(1.05, 32), hm(0.4))); this.hit.children.forEach(q => { q.renderOrder = 5; }); this.hit.visible = false; s.add(this.hit);
    const dots = this.dots = new T.InstancedMesh(new T.SphereGeometry(0.17, 8, 6), new T.MeshBasicMaterial({ color: 0xffffff }), 72); dots.frustumCulled = false; dots.visible = false; this.dotUp = new T.Color(1, 1, 1); for (let i = 0; i < 72; i++) dots.setColorAt(i, this.dotUp); s.add(dots);
    this.arrow = new T.Mesh(new T.ConeGeometry(0.42, 0.8, 4).rotateX(PI), new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); this.arrow.visible = false; s.add(this.arrow);
    // Pass goes to this team-mate: a ring of light on the floor round their car, which glows too. Seen through everything
    this.mate = new T.Mesh(new T.RingGeometry(3.5, 4.4, 48).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: new T.Color(0x7dff6a).multiplyScalar(k.night ? 1.6 : 1), transparent: true, opacity: 0.95, depthWrite: false, depthTest: false, toneMapped: false })); this.mate.renderOrder = 4; this.mate.visible = false; s.add(this.mate);
    // a chevron round your car. Chase camera: on the floor, points at the ball, or at your hoop once you have it. Ball camera: always at the car's nose, on walls too
    const w = new T.Shape(); [[-1.15, -0.55], [0, 0.55], [1.15, -0.55], [1.15, 0.15], [0, 1.25], [-1.15, 0.15]].forEach(([x, y], i) => i ? w.lineTo(x, y) : w.moveTo(x, y)); w.closePath();
    this.way = new T.Mesh(new T.ShapeGeometry(w).rotateX(PI / 2), new T.MeshBasicMaterial({ color: 0xffd166, side: T.DoubleSide, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false })); this.way.visible = false; s.add(this.way);
    this.resize();
  }

  // sky and light by day. Returns the sun
  day(k) {
    const r = this.r, s = this.scene; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = k.exposure; s.fog = new T.Fog(k.fog, 130, 420);
    const sky = skyTexture(k), dome = new T.Mesh(new T.SphereGeometry(460, 32, 20), new T.MeshBasicMaterial({ map: sky, side: T.BackSide, fog: false, toneMapped: false })); s.add(dome);
    const pm = this.pm = new T.PMREMGenerator(r), es = new T.Scene(); es.add(new T.Mesh(new T.SphereGeometry(50, 24, 16), new T.MeshBasicMaterial({ map: sky, side: T.BackSide }))); for (let i = 0; i < 4; i++) { const l = new T.Mesh(new T.BoxGeometry(9, 1, 5), new T.MeshBasicMaterial({ color: new T.Color(6, 6, 6) })); l.position.set(i < 2 ? 14 : -14, 22, i % 2 ? 12 : -12); es.add(l); }
    this.envRT = pm.fromScene(es, 0.03); s.environment = this.envRT.texture; es.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); s.environmentIntensity = k.env;
    s.add(new T.HemisphereLight(...k.hemi));
    const sun = new T.DirectionalLight(k.sun[0], k.sun[1]); sun.position.set(...k.sun.slice(2)); return sun;
  }

  court() {
    const { fillet: F, wall: H } = COURT, f = new T.Mesh(ground(COURT), new T.MeshStandardMaterial({ map: floorTexture(this.k), roughness: 0.42, envMapIntensity: 0.5 })); f.receiveShadow = true; this.scene.add(f);
    this.fade = raise(COURT, this.scene, TEAMS, f.material, this.k.line, { night: false, glow: 1, foot: this.k.ramp, wall: '#d8cdbd', lit: ['#8fc7e8', '#bfe3f2', '#6aa9cf'], share: 0.8 }).fade;
    const A = TEAMS.map(t => new T.Color(t.color)), base = new T.Color(this.k.ramp), tmp = new T.Color(), pale = new T.Color(this.k.rail);
    const ramp = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * PI / 2; ramp.push([F - sin(a) * F, F - cos(a) * F]); }
    const side = { vertexColors: true }; // drawn from the inside only: from behind, where the ball camera goes, there is nothing in the way
    const m = new T.Mesh(sweep(ramp, (x, t) => tmp.copy(base).lerp(A[x > 0 ? 1 : 0], 0.12 + 0.5 * t)), new T.MeshStandardMaterial({ ...side, roughness: 0.5 })); m.receiveShadow = true; this.scene.add(m);
    this.scene.add(new T.Mesh(sweep([[0, F], [0, F + 0.45]], (x) => tmp.copy(A[x > 0 ? 1 : 0])), new T.MeshBasicMaterial({ ...side })));
    this.scene.add(new T.Mesh(sweep([[0, H - 0.25], [0, H + 0.25]], () => pale), new T.MeshBasicMaterial({ ...side })));
    if (this.k.panes) this.scene.add(panes(sweep, F + 0.45, H, ...this.k.panes)); else this.scene.add(new T.Mesh(sweep([[0, F + 0.45], [0, H]], (x) => tmp.copy(A[x > 0 ? 1 : 0]).lerp(pale, 0.6)), new T.MeshBasicMaterial({ ...side, transparent: true, opacity: 0.09, depthWrite: false })));
    const posts = poles(COURT);
    const im = new T.InstancedMesh(new T.BoxGeometry(0.3, H, 0.3), giveWay(new T.MeshLambertMaterial({ color: this.k.steel })), posts.length), o = new T.Object3D(); posts.forEach((q, i) => { o.position.set(q[0] + q[2] * 0.25, H / 2, q[1] + q[3] * 0.25); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); this.scene.add(fence(COURT, im, posts));
  }

  skyline() { // a rooftop above a skyline
    const k0 = this.k, s = this.scene, o = new T.Object3D(), roof = new T.Mesh(new T.CircleGeometry(135, 40).rotateX(-PI / 2), new T.MeshLambertMaterial({ color: k0.roof })); roof.position.y = -0.4; s.add(roof);
    let r = 91; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, n = 90;
    const [c, g] = canvas(64, 128); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 128); for (let y = 4; y < 124; y += 9) for (let x = 4; x < 60; x += 9) { g.fillStyle = rnd() < k0.windows[2] ? k0.windows[0] : k0.windows[1]; g.fillRect(x, y, 5, 5); }
    const b = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ map: tex(c) }), n), col = new T.Color();
    for (let i = 0; i < n; i++) { const a = i / n * 2 * PI + rnd() * 0.05, d = 170 + rnd() * 120, h = 45 + rnd() * 75; o.position.set(cos(a) * d, h / 2 - 32, sin(a) * d); o.rotation.y = -a; o.scale.set(10 + rnd() * 13, h, 10 + rnd() * 13); o.updateMatrix(); b.setMatrixAt(i, o.matrix); b.setColorAt(i, col.setHSL(k0.city[0] + rnd() * k0.city[1], k0.city[2], k0.city[3] + rnd() * 0.12)); } s.add(b);
    for (const [x, z] of [-1, 1].flatMap(a => [-1, 1].map(b => [a * (COURT.halfL - 2), b * (COURT.halfW + 19)]))) { // light towers
      const p = new T.Mesh(new T.CylinderGeometry(0.4, 0.8, 46, 6), giveWay(new T.MeshLambertMaterial({ color: k0.towers }))); p.position.set(x, 23, z); s.add(p);
      const h = new T.Mesh(new T.BoxGeometry(9, 4, 0.8), new T.MeshBasicMaterial({ color: 0xfffbe8 })); h.position.set(x, 45, z); h.lookAt(0, 0, 0); s.add(h);
      const k = new T.Sprite(new T.SpriteMaterial({ map: glow(), color: 0xffe9bd, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.6, fog: false })); k.scale.setScalar(26); k.position.set(x * 0.98, 45, z * 0.98); s.add(k);
    }
  }

  crowd() {
    const dim = this.k.fans ?? 1, here = COURT.id === 'home' ? null : stands(COURT), seats = [], step = new T.InstancedMesh(new T.BoxGeometry(1, 1.5, 2.5), giveWay(new T.MeshLambertMaterial({ color: this.k.seat })), here ? here.steps.length : 24), o = new T.Object3D(); let n = 0;
    const { halfL: L, halfW: W } = COURT;
    if (here) { const y = (row) => 1.6 + row * 1.9; for (const [x, z, a, l, row] of here.steps) { o.position.set(x, y(row) - 0.9, z); o.rotation.set(0, a, 0); o.scale.set(l, 1, 1); o.updateMatrix(); step.setMatrixAt(n++, o.matrix); } for (const [x, z, row, side] of here.seats) if (Math.random() < 0.86) seats.push([x, y(row), z, side]); }
    else for (let row = 0; row < 6; row++) {
      const y = 1.6 + row * 1.9;
      for (const s of [-1, 1]) {
        o.rotation.set(0, 0, 0); o.position.set(0, y - 0.9, s * (W + 3.4 + row * 2.4)); o.scale.set(L * 1.55, 1, 1); o.updateMatrix(); step.setMatrixAt(n++, o.matrix);
        o.position.set(s * (L + 3.4 + row * 2.4), y - 0.9, 0); o.rotation.y = PI / 2; o.scale.set(W * 1.3, 1, 1); o.updateMatrix(); step.setMatrixAt(n++, o.matrix);
        for (let x = -L * 0.76; x < L * 0.76; x += 2.05) if (Math.random() < 0.86) seats.push([x + Math.random() * 0.4, y, s * (W + 3.4 + row * 2.4), x > 0 ? 1 : 0]);
        for (let z = -W * 0.62; z < W * 0.62; z += 2.05) if (Math.random() < 0.86) seats.push([s * (L + 3.4 + row * 2.4), y, z + Math.random() * 0.4, s > 0 ? 1 : 0]);
      }
    }
    this.scene.add(step);
    this.fans = [0, 1, 2, 3].map(k => { const a = seats.filter((_, i) => i % 4 === k), m = new T.InstancedMesh(new T.CapsuleGeometry(0.5, 0.75, 3, 7), giveWay(new T.MeshLambertMaterial()), a.length), h = new T.InstancedMesh(new T.SphereGeometry(0.4, 8, 6), giveWay(new T.MeshLambertMaterial()), a.length), c = new T.Color(); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); a.forEach((q, i) => { o.position.set(q[0], q[1] + 0.4, q[2]); o.updateMatrix(); m.setMatrixAt(i, o.matrix); o.position.y += 1.15; o.updateMatrix(); h.setMatrixAt(i, o.matrix); m.setColorAt(i, Math.random() < 0.6 ? c.set(TEAMS[q[3]].color).multiplyScalar(0.75 * dim) : c.setHSL(Math.random(), 0.5, 0.6).multiplyScalar(dim)); h.setColorAt(i, c.setHSL(0.07, 0.45, 0.28 + Math.random() * 0.45).multiplyScalar(dim)); }); const g = new T.Group(); g.add(m, h); this.scene.add(g); return g; });
  }

  hoops() {
    this.nets = []; this.rims = [];
    HOOPS.forEach((h, team) => {
      const s = Math.sign(h.x), g = new T.Group(), col = TEAMS[1 - team].color, mk = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
      const steel = giveWay(new T.MeshStandardMaterial({ color: this.k.steel, roughness: 0.5, metalness: 0.3 })), white = giveWay(new T.MeshBasicMaterial({ color: 0xfff8ea })), tint = giveWay(new T.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.55 }));
      const { S, R, y } = HOOP, X = s * COURT.halfL, wx = X - s * 0.1;
      // painted backboard on the glass
      mk(new T.BoxGeometry(0.08, 9, 15), giveWay(new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, roughness: 0.05, depthWrite: false })), wx, y + 4.4, 0);
      for (const k of [-1, 1]) { mk(new T.BoxGeometry(0.2, 0.36, 15.36), tint, wx, y + 4.4 + k * 4.5, 0); mk(new T.BoxGeometry(0.2, 9, 0.36), tint, wx, y + 4.4, k * 7.5); mk(new T.BoxGeometry(0.2, 0.2, 5), white, wx, y + 3.3 + k * 1.7, 0); mk(new T.BoxGeometry(0.2, 3.6, 0.2), white, wx, y + 3.3, k * 2.5); }
      // the rim: flat side bolted to the wall, curve reaching out over the court
      const pts = hoopLine(40).map(([a, z]) => new T.Vector3(-s * a, 0, z)), ring = new T.CurvePath(); pts.push(pts[0]); for (let i = 1; i < pts.length; i++) ring.add(new T.LineCurve3(pts[i - 1], pts[i]));
      const rim = mk(new T.TubeGeometry(ring, 150, HOOP.tube, 8, false), new T.MeshStandardMaterial({ color: 0xff7a1a, emissive: 0xff5a00, emissiveIntensity: 0.7, roughness: 0.4 }), X, y, 0); rim.castShadow = true;
      mk(new T.BoxGeometry(0.5, 0.9, 2 * R + 1.6), steel, X + s * 0.05, y - 0.1, 0);
      for (const k of [-1, 1]) { const b = mk(new T.BoxGeometry(S + 2.4, 0.26, 0.3), steel, X - s * (S + 1.4) / 2, y - 1.1, k * (R + 0.15)); b.rotation.z = s * 0.52; }
      const net = makeNet(s); net.position.set(X, y - 0.1, 0); g.add(net); this.nets.push(net); this.rims.push(rim); const at = place(COURT, h); g.position.set(at.x, 0, at.z); g.rotation.y = at.a; this.scene.add(g);
    });
  }

  setCars(match, me = 0) { // every car in the colour of its team. Yours has the white on it
    for (const c of this.cars) { this.scene.remove(c.root); c.own.forEach(g => g.dispose()); Object.values(c.mat).forEach(m => m.dispose()); }
    this.cars = match.cars.map((c) => {
      const mine = c.human && c.id === me, m = makeCar(TEAMS[c.team].color, mine); this.night?.car(m, c.team, mine); m.roll = 0; this.scene.add(m.root); return m;
    });
  }

  resize() { const w = innerWidth, h = innerHeight, pixel = this.night?.k.pixel, z = this.z = pixel ? pixel / min(w, h) : this.scale; // pixel: how many dots the short side of the screen has
    this.r.setPixelRatio(z); this.r.setSize(w, h, false); this.r.domElement.style.imageRendering = pixel ? 'pixelated' : ''; this.night?.size(Math.floor(w * z), Math.floor(h * z)); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.sparks && (this.sparks.m.uniforms.px.value = h * z * 0.85); }
  // Drop resolution if the device can't keep up, but undo it when that doesn't help
  // (a phone in low-power mode is capped at 30 fps whatever we draw).
  pace(ms) {
    if (this.settled) return;
    this.n = (this.n || 0) + 1; this.sum = (this.sum || 0) + ms; if (this.n < 90) return;
    const avg = this.sum / this.n; this.n = this.sum = 0;
    if (this.before && avg > this.before.avg * 0.92) { this.before.undo(); this.settled = true; return; }
    this.before = null; if (avg <= 21) return; const old = this.scale, N = this.night;
    if (old > (N ? 1.05 : 0.85) && !N?.k.pixel) { this.before = { avg, undo: () => { this.scale = old; this.resize(); } }; this.scale *= 0.8; this.resize(); } else { const undo = N?.ease(); if (undo) this.before = { avg, undo }; }
  }

  event(e) {
    const S = this.sparks; this.props.event(e, S);
    switch (e.type) {
      case 'basket': { const p = e.hoop, t = TEAMS[e.team].color; this.kick[e.team] = 1; this.cheer = 1; this.shake = max(this.shake, e.slam ? 0.75 : e.pts === 3 ? 0.5 : 0.3); S.burst(p, e.pts > 2 ? 150 : 100, [t, 0xffd166, 0xffffff], 15, 0.5, 1.7, 14); break; }
      case 'bounce': { const b = this.ballBox.position; // the ball is heavy: it squashes, thumps and kicks up dust
        if (!e.car && e.power > 6) this.squash = max(this.squash, min(1, e.power / 34));
        if (e.hit === 'rim') this.shake = max(this.shake, 0.14); else if (e.hit === 'floor' && e.power > 14) { this.shake = max(this.shake, min(0.34, e.power * 0.011) * max(0, 1 - this.cam.distanceTo(b) / 60)); for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI; S.add(b.x + cos(a) * 1.3, 0.25, b.z + sin(a) * 1.3, cos(a) * e.power * 0.32, 1.2, sin(a) * e.power * 0.32, 0xffe3c0, 0.8, 0.5, 0, 3); } } break; }
      case 'steal': S.burst({ x: e.victim.p.x, y: e.victim.p.y + 2, z: e.victim.p.z }, 60, [0xffffff, 0xffd166, TEAMS[e.car.team].color], 17, 0.5, 0.7); this.shake = max(this.shake, 0.42); this.cheer = max(this.cheer, 0.5); break;
      case 'block': S.burst(e.car.p, 40, [0xffffff, TEAMS[e.car.team].color], 14, 0.45, 0.7, 10, 1); this.shake = max(this.shake, 0.3); this.cheer = max(this.cheer, 0.6); break;
      case 'bump': S.burst(e.p, min(30, e.power * 1.6 | 0), [0xffd166, 0xffffff], 9, 0.28, 0.45); break;
      case 'wreck': S.burst(e.car.p, 50, [0xffd166, 0xff7a1a, 0xffffff], 14, 0.45, 0.8); this.shake = max(this.shake, 0.45); break;
      case 'shoot': S.burst({ x: e.car.p.x, y: e.car.p.y + 3, z: e.car.p.z }, 16, 0xffffff, 8, 0.34, 0.5, 4); break;
      case 'pop': S.burst({ x: e.car.p.x, y: e.car.p.y + 2, z: e.car.p.z }, 14, [0xffffff, TEAMS[e.car.team].color], 7, 0.34, 0.45, 6, 1); break;
      case 'smack': S.burst(this.ballBox.position, 34, [0xffffff, 0xffd166, TEAMS[e.car.team].color], 15, 0.42, 0.5, 6); this.squash = 1; this.shake = max(this.shake, 0.24); break;
      case 'bat': S.burst(this.ballBox.position, 22, [0xffffff, TEAMS[e.car.team].color], 11, 0.4, 0.5, 8); this.shake = max(this.shake, 0.2); break;
      case 'thru': this.kick[e.end] = 1; break;
      case 'flip': { if (e.shot) break; const c = e.car, u = c.u; for (let i = 0; i < 18 + e.chain * 6; i++) { const a = Math.random() * 7, k = 3 + Math.random() * 5; S.add(c.p.x - u.x * 0.8, c.p.y - u.y * 0.8, c.p.z - u.z * 0.8, cos(a) * k - c.f.x * 9, 1 + Math.random() * 3 - c.f.y * 9, sin(a) * k - c.f.z * 9, i % 3 ? 0xffe3c0 : TEAMS[c.team].color, 0.6, 0.45, 0, 3); } break; }
      case 'overtime': case 'over': this.cheer = 1; break;
    }
  }

  draw(m, alpha, dt, opt) {
    this.t += dt; const L = (a, b) => mix(a, b, alpha), X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), M = new T.Matrix4(), me = m.cars[opt.me || 0];
    m.cars.forEach((c, i) => {
      const o = this.cars[i], S = this.sparks; o.root.position.set(L(c.prev.p.x, c.p.x), L(c.prev.p.y, c.p.y), L(c.prev.p.z, c.p.z));
      Y.set(L(c.prev.u.x, c.u.x), L(c.prev.u.y, c.u.y), L(c.prev.u.z, c.u.z)).normalize(); Z.set(L(c.prev.f.x, c.f.x), L(c.prev.f.y, c.f.y), L(c.prev.f.z, c.f.z)).normalize(); X.crossVectors(Y, Z).normalize(); M.makeBasis(X, Y, Z); o.root.quaternion.setFromRotationMatrix(M);
      for (const w of o.spin) w.rotation.x += (c.speed + (c.flip.t < FLIP.time && !c.flip.shot ? 14 : 0)) * dt / ARM.tyre;
      // each arm swings on its own; the car stands up on whichever tyres are left on the ground
      const th = c.arms.map(a => a.prev - a.th > 2 ? L(a.prev, a.th + PI) : L(a.prev, a.th)), h = th.map(t => sin(t) * ARM.length);
      th.forEach((t, k) => { o.arm[k].rotation.x = t; }); o.tilt.position.y = (h[0] + h[1]) / 2 - (m.ball.holder === c && m.ball.holdT < 0.36 ? 0.3 * sin(m.ball.holdT / 0.36 * PI) : 0) - (c.flip.t > FLIP.time && c.flip.t < FLIP.time + 0.16 ? 0.24 * sin((c.flip.t - FLIP.time) / 0.16 * PI) : 0); // sags as it takes the weight or lands a flip
      const lean = c.bend !== null && c.arms[0].state === 'up' ? -0.3 * c.bend * c.arms[0].q : 0; o.lean = (o.lean || 0) + (lean - (o.lean || 0)) * min(1, dt * 18); // tips toward where the shot will bend
      o.tilt.rotation.z = Math.atan2(h[0] - h[1], 2 * ARM.track) + o.lean;
      // the body leans back as the tyres lift, then snaps forward with the whip
      const pose = c.arms.reduce((n, a) => n + (a.state === 'up' ? -0.24 * a.q : a.state === 'whip' ? 0.2 * sin(min(PI, a.t * 14)) : 0), 0); o.body.rotation.x += (pose - o.body.rotation.x) * min(1, dt * 22);
      // big hits send the car rolling; it lands on whichever side is up
      const w = c.tumble < 0.75 ? ease(c.tumble, 0.75) : 0; o.root.rotateZ(w * PI * 2);
      // in a Pop Shot it leaps up to the ball first (F.leap)
      // a flip turns the whole car over: nose over tail, sideways, or half a turn backwards
      const F = c.flip, p = F.t / FLIP.time, fl = p < 1; if (fl) { const e = p - sin(p * 2 * PI) * 0.09; o.root.position.addScaledVector(Y, sin(p * PI) * (c.dunk?.slam >= 0 || F.hop ? 0 : 2.1) + F.leap * (p < 0.22 ? sin(p / 0.22 * PI / 2) : cos((p - 0.22) / 0.78 * PI / 2) ** 1.5)); if (F.back) o.root.rotateX((e - 1) * PI); else if (F.side) o.root.rotateZ(F.side * e * 2 * PI); else o.root.rotateX(e * 2 * PI * (F.rev ? -1 : 1)); }
      if (c.dunk) { const q = c.dunk.squat; o.sink = (o.sink || 0) + (q - (o.sink || 0)) * min(1, dt * 20); o.body.position.y = -0.5 * o.sink + (q === 1 ? sin(this.t * 70) * 0.035 : 0); } // down on its tyres before a jump, trembling when it is all the way
      const quick = (fl && (!F.shot || m.dunks || F.hop)) || abs(c.speed) > CAR.maxSpeed + 3; o.under.visible = w === 0 && c.grounded && !fl && !(this.behind && c.u.y < 0.97); // seen from behind the wall, the light under a climbing car would stick out through it
      const lateral = c.w * c.speed * 0.0025; o.body.rotation.z += (max(-0.16, min(0.16, lateral)) - o.body.rotation.z) * min(1, dt * 9);
      for (const q of o.flames) { q.visible = quick; if (quick) q.scale.set(1, 1, 0.5 + F.chain * 0.25 + Math.random() * 0.6); }
      if (quick && dt) for (const s of [-1.5, 1.5]) S.add(c.p.x + X.x * s, c.p.y + X.y * s, c.p.z + X.z * s, 0, 0.4, 0, F.chain > 1 ? 0xffd166 : TEAMS[c.team].color, 0.75, 0.3 + F.chain * 0.05); // tyre streaks
      if (quick && Math.random() < dt * 60) S.add(c.p.x - c.f.x * 2.4, c.p.y - c.f.y * 2.4, c.p.z - c.f.z * 2.4, -c.f.x * 5 + (Math.random() - 0.5) * 3, Math.random() * 2, -c.f.z * 5 + (Math.random() - 0.5) * 3, Math.random() < 0.5 ? 0xffffff : TEAMS[c.team].color, 0.55, 0.4);
      if (c.drifting && abs(c.speed) > 8 && Math.random() < dt * 40) S.add(c.p.x - c.f.x * 1.2, 0.25, c.p.z - c.f.z * 1.2, (Math.random() - 0.5) * 2, 1.2, (Math.random() - 0.5) * 2, 0xf6e6d6, 0.8, 0.5, 0, 2);
    });
    const b = m.ball, B = this.ball; const bx = L(b.prev.x, b.p.x), by = L(b.prev.y, b.p.y), bz = L(b.prev.z, b.p.z);
    if (!b.holder) { const a = X.set(b.v.z, 0, -b.v.x), l = a.length(); if (l > 0.1) B.rotateOnWorldAxis(a.divideScalar(l), l * dt / BALL.radius * 0.7); }
    this.sq += (this.squash - this.sq) * min(1, dt * 40); this.squash *= exp(-11 * dt); if (this.sq > 0.02 && !b.holder) { const k = this.sq * 0.24; this.ballBox.scale.set(1 + k * 0.6, 1 - k, 1 + k * 0.6); } else this.ballBox.scale.setScalar(1); this.ballBox.position.set(bx, by, bz); this.mark.visible = !b.holder && by > 1.6; this.mark.position.set(bx, 0.09 + floorAt(COURT, bx, bz), bz); this.mark.scale.setScalar(1 + by * 0.05);
    if (b.shot && !b.holder) for (let i = 0; i < 2; i++) this.sparks.add(bx, by, bz, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, i ? 0xffd166 : 0xff8a3c, 0.7, 0.4);
    this.nets.forEach((n, i) => { if (this.kick[i] > 0.01) { this.kick[i] *= exp(-3.2 * dt); n.userData.shape(this.kick[i] * abs(cos(this.t * 11))); } });
    this.cheer = max(0, this.cheer - dt * 0.33); this.fans.forEach((g, i) => { g.position.y = abs(sin(this.t * (3 + this.cheer * 7) + i * 1.7)) * (0.12 + this.cheer * 1.0); });
    // aiming arc
    // Flip Shot and Pop Shot: only the first part of the flight is drawn. Long Shot: it starts a little before the top, so it is never in front of the hoop from
    // right above the car, and goes on to the first thing the ball touches: the floor, the wall (a bright circle there) or the basket
    const way = m.dunks ? this.jumping(m, me, opt) : null;
    const D = this.dots, up = m.raised(me), fly = m.dunks ? null : opt.aim && !opt.menu && m.phase === 'play' ? m.preview(me) : null, trick = m.shot !== 'aim', aiming = !!fly && !(trick && b.holder === me && b.holdT < 0.2); D.visible = aiming || !!way;
    this.hit.visible = false; let wall = false, end = null; // end: Long Shot, where the line stops
    if (aiming) {
      const v = { ...fly }, p = { x: bx, y: by, z: bz }, o = new T.Object3D(), last = trick ? (opt.line ? 36 : 26) : 90, from = trick ? 0 : round(v.y / BALL.gravity * LINE.from * 15), l = trick ? null : m.landing(p, fly), into = this.scores(l, me), pts = [];
      for (let i = 0; i < last && !end; i++) {
        for (let q = 0; q < 4 && !end; q++) { const h = moveBall(p, v, 1 / 60); if (trick) continue; if (h) { end = p; wall = h.hit === 'wall'; } else if (into && (i * 4 + q + 1) / 60 >= l.t) end = p; }
        if (i >= from && !end) pts.push([p.x, p.y, p.z, i]);
      }
      if (wall) { const n = shell(p, {}), d = n.d - 0.12; this.hit.visible = true; this.hit.position.set(p.x - n.x * d, p.y - n.y * d, p.z - n.z * d); this.hit.lookAt(p.x + n.x, p.y + n.y, p.z + n.z); this.hit.scale.setScalar(1 + max(0, hypot(p.x - bx, p.z - bz) - 20) * 0.012); }
      const n = D.count = min(72, pts.length); D.material.color.set(trick || (up[0] !== null && up[1] !== null) ? this.k.dot : 0xffd166);
      for (let i = 0; i < n; i++) { const [x, y, z, at] = pts[i]; o.position.set(x, y, z); o.scale.setScalar(opt.line ? 1.3 : max(1, 1.7 - at * 0.04)); o.updateMatrix(); D.setMatrixAt(i, o.matrix); D.setColorAt(i, this.dotUp); }
      D.instanceColor.needsUpdate = true; D.instanceMatrix.needsUpdate = true;
    }
    // the ring and the see-through ball where it comes back down to the rim: always in Flip Shot and Pop Shot. In Long Shot only the ball, while learning: at the end of the line, unless that is a wall
    const G = this.land, l = aiming && (trick || opt.line || opt.ring) ? m.landing(b.p, fly) : null; G.visible = !!l && !(wall && !this.scores(l, me)); G.children[0].visible = G.children[1].visible = this.beam.visible = trick; this.good = !!way?.good;
    if (l) { const { x, z } = within(COURT, l.x, l.z, 1), up = floorAt(COURT, x, z), good = this.scores(l, me); this.good = good; G.position.set(x, 0.14 + up, z); this.ghost.position.y = -up; if (end && !good) { G.position.set(end.x, end.y - HOOP.y, end.z); this.ghost.position.y = 0; } this.landM.color.set(good ? 0xffc21a : this.k.dot); this.ghost.material.color.copy(this.landM.color); this.ghost.material.opacity = good ? 0.8 : 0.38; this.beam.material.color.copy(this.landM.color); this.beam.scale.y = HOOP.y - up; const far = 1 + max(0, hypot(x - bx, z - bz) - 15) * 0.012; G.children[0].scale.setScalar(far * (good ? 1.3 + sin(this.t * 24) * 0.12 : 1)); }
    // a marker over whoever has the ball
    const h = m.owner; this.arrow.visible = !!h && h !== me && !opt.menu; if (h) { this.arrow.position.set(h.p.x, h.p.y + 4.4 + sin(this.t * 6) * 0.2, h.p.z); this.arrow.rotation.y = this.t * 3; this.arrow.material.color.set(TEAMS[h.team].color);
      // it jumps and turns gold when a flip from here would take the ball
      const near = h.team !== me.team && h.safe <= 0 && hypot(h.p.x - me.p.x, h.p.z - me.p.z) < 11; this.arrow.scale.setScalar(near ? 2 + sin(this.t * 22) * 0.4 : 1.3); if (near) this.arrow.material.color.set(0xffc21a); }
    // your ball in Alley-Oop: a marker over whoever a lob would go to, gold when they are ready for it
    const to = h === me && m.shot === 'oop' && !opt.menu && m.phase === 'play' && me.dunk.slam < 0 ? cutter(m, me) : null; if (to) { const ok = open(m, me, to), A = this.arrow; A.visible = true; A.position.set(to.p.x, to.p.y + 4.4 + sin(this.t * 6) * 0.2, to.p.z); A.rotation.y = this.t * 3; A.scale.setScalar(ok ? 2 + sin(this.t * 14) * 0.25 : 1.4); A.material.color.set(ok ? 0xffc21a : 0xffffff); }
    this.light(m, me, opt, h === me && m.flat && !to ? this.arrow : null, L);
    const W = this.way, q = h === me ? HOOPS[me.team] : b.p, mx = L(me.prev.p.x, me.p.x), mz = L(me.prev.p.z, me.p.z), wd = hypot(q.x - mx, q.z - mz); W.visible = !opt.menu && m.phase === 'play' && !(aiming && !trick) && wd > 9 && above(me.p) < 3;
    if (opt.followBall) this.nose(me, L, !opt.menu && m.phase !== 'over'); else if (W.visible) { const wx = (q.x - mx) / wd, wz = (q.z - mz) / wd, r = 5.6 + sin(this.t * 7) * 0.25; W.position.set(mx + wx * r, 0.12 + floorAt(COURT, mx + wx * r, mz + wz * r), mz + wz * r); W.rotation.set(0, Math.atan2(wx, wz), 0); W.scale.setScalar(1.35); W.material.color.set(h === me ? 0xff8a3c : h ? TEAMS[h.team].color : 0xffd166); }
    this.sparks.step(dt); this.view(m, me, dt, opt, bx, by, bz); if (this.night) { this.night.step(this.t, dt, this.cheer, opt.calm); this.night.paint(this.camera); } else this.r.render(this.scene, this.camera);
  }

  // Lights up whoever a pass would go to right now. A: the marker over their head, unless it is busy showing who a lob is for
  light(m, me, opt, A, L) {
    const to = m.flat && m.owner === me && opt.aim && !opt.menu && m.phase === 'play' && !(me.dunk.slam >= 0) ? m.target(me) : null, beat = 0.5 + 0.5 * sin(this.t * 9), R = this.mate; R.visible = !!to;
    this.cars.forEach((o, i) => { const on = to === m.cars[i]; if (on || o.lit) { o.mat.paint.emissive.set(on ? 0x7dff6a : 0); o.mat.paint.emissiveIntensity = on ? 0.35 + 0.45 * beat : 1; } o.lit = on; }); if (!to) return;
    const x = L(to.prev.p.x, to.p.x), y = L(to.prev.p.y, to.p.y), z = L(to.prev.p.z, to.p.z); R.position.set(x, 0.16 + floorAt(COURT, x, z), z); R.scale.setScalar(1 + 0.12 * beat);
    if (A) { A.visible = true; A.position.set(x, y + 4.4 + sin(this.t * 6) * 0.2, z); A.rotation.y = this.t * 3; A.scale.setScalar(2); A.material.color.set(0x7dff6a); }
  }

  // The dunk games: the dots show where you would fly, gold when that gets you to the rim. The rim itself lights up when a press slams it.
  jumping(m, me, opt) {
    const on = opt.aim && !opt.menu && m.phase === 'play', f = on ? flight(m, me) : null, now = on && button(m, me)[1], D = this.dots;
    this.props.step(this.t, m, me, on && !me.grounded && now, f?.good ? ahead(me) : null); if (!f) { D.count = 0; return now ? { good: true } : null; }
    const o = new T.Object3D(), n = D.count = min(72, f.points.length); D.material.color.set(f.good ? 0xffc21a : this.k.dot);
    f.points.slice(0, n).forEach((p, i) => { o.position.set(p.x, p.y + 0.6, p.z); o.scale.setScalar(f.good ? 1.9 : 1.5 - i * 0.02); o.updateMatrix(); D.setMatrixAt(i, o.matrix); D.setColorAt(i, this.dotUp); }); D.instanceMatrix.needsUpdate = D.instanceColor.needsUpdate = true; return { good: f.good || now };
  }

  // Ball camera: the camera turns with the ball, not the car, so the chevron shows which way the car faces. It lies on whatever is under the nose: floor, ramp or wall
  nose(me, L, on) {
    const W = this.way; W.visible = on; if (!on) return; const v = (k) => new T.Vector3(L(me.prev[k].x, me[k].x), L(me.prev[k].y, me[k].y), L(me.prev[k].z, me[k].z)), f = v('f'), n = v('u'); if (f.lengthSq() < 0.05) f.copy(me.f); f.normalize(); n.normalize();
    const p = v('p').addScaledVector(f, 5.6 + sin(this.t * 7) * 0.25).addScaledVector(n, -CAR.rideHeight), s = shell(p, {}), low = 0.14 - s.d;
    if (low > 0 || (me.grounded && low > -2.5)) { n.copy(s); p.addScaledVector(n, low); }
    const x = new T.Vector3().crossVectors(n, f); if (x.lengthSq() < 0.01) x.crossVectors(me.u, f); x.normalize(); W.position.copy(p); W.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, n, f.crossVectors(x, n))); W.scale.setScalar(1.45); W.material.color.set(0xffffff);
  }

  scores(l, me) { const h = HOOPS[me.team]; return !!l && inHoop(l.x, l.z, 1.2) && endOf(l.x, l.z) === me.team && (l.x - h.wx) * h.nx + (l.z - h.wz) * h.nz > 0; }

  // Up a wall there is no room for the camera behind a car that points away from it. Then the view turns as far as looking along the wall, on the side it is already on, and no further.
  offWall(n, yaw, back, wall) {
    if (wall < 0.01 || hypot(n.x, n.z) < 0.3) return yaw; // the second: high up, but in the middle of the court, with no wall near
    const to = Math.atan2(-n.z, -n.x), turn = (a) => Math.atan2(sin(a), cos(a)), lim = mix(PI, Math.acos((WALLCAM.gap + 0.5 - min(n.d, WALLCAM.gap)) / back), wall), a = turn(yaw - to), now = turn(this.yaw - to);
    return abs(a) <= lim ? yaw : to + lim * (abs(a) > 2.2 && abs(now) > 0.1 ? Math.sign(now) : Math.sign(a));
  }

  view(m, me, dt, opt, bx, by, bz) {
    const C = this.camera, p = this.cars[opt.me || 0].root.position, tall = innerHeight > innerWidth, sh = {};
    if (opt.menu) { // showroom orbit
      const a = 0.62 + sin(this.t * 0.22) * 0.42, d = tall ? 17 : 10.4; C.position.set(p.x + cos(a) * d, tall ? 5 : 3.2, p.z + sin(a) * d); C.fov = tall ? 58 : 46; C.updateProjectionMatrix();
      const s = tall ? 0 : 2.7; C.lookAt(p.x - sin(a) * s, tall ? 0.9 : 1.9, p.z + cos(a) * s); this.tour = max(0, (this.tour || 0) - dt); { // a court was just picked: up in the air first, to show all of it
        const k = min(1, this.tour / 1.4), e = k * k * (3 - 2 * k); if (e) { const r = 1.1 + this.tour * 0.05, D = COURT.halfL * (tall ? 1.75 : 1.5), at = new T.Vector3(cos(r) * D, COURT.halfL * (tall ? 1.25 : 0.85), sin(r) * D), to = new T.Vector3(tall ? 0 : -sin(r) * D * -0.32, tall ? -14 : -4, tall ? 0 : cos(r) * D * -0.32), q = C.quaternion.clone(); C.position.lerp(at, e); C.lookAt(to); q.slerp(C.quaternion, e); C.quaternion.copy(q); }
      }
      this.behind = seeThrough(C.position, shell, COURT); this.dir.set(me.f.x, 0, me.f.z); this.cam.copy(C.position); this.look.copy(p); this.fresh = true; return;
    }
    // the camera sits behind the car and swings round with it, leaning a little toward the ball or the hoop
    const l0 = hypot(me.f.x, me.f.z), mine = m.owner === me, h = HOOPS[me.team], q = mine ? h : { x: bx, y: by, z: bz }, ax = q.x - p.x, az = q.z - p.z, d = hypot(ax, az), way = Math.atan2(az, ax), turn = (a) => Math.atan2(sin(a), cos(a));
    if (hypot(me.p.x - this.at?.x, me.p.z - this.at?.z) > 14) this.fresh = true; this.at = { x: me.p.x, z: me.p.z }; // put down somewhere else after a basket: cut there, don't swoop
    if (this.fresh) this.yaw = Math.atan2(me.f.z, me.f.x);
    const aiming = mine && me.arms.some(a => a.state === 'up'), nose = l0 < 0.35 ? this.yaw : Math.atan2(me.f.z, me.f.x), near = min(1, max(0, (d - 4) / 8)), off = turn(way - nose), level = min(1, max(0, (l0 - 0.35) / 0.4)); // level: 0 with the nose straight up or down a wall, when it points nowhere on the floor
    // backing up to a hoop in Flip Shot: look that way, to line up a shot over your shoulder
    const over = m.shot === 'flip' && m.ball.holder === me && me.back && me.speed < -3 && abs(off) > 2.2 ? PI : 0;
    // a slam: the camera waits beside the hoop until it is over, and only then swings round with the car
    const slam = me.dunk && me.dunk.show < (m.phase === 'goal' ? 1.25 : 0.45); if (slam && !(this.show > 0.02)) this.showSide = (p.z - h.z) * h.nx - (p.x - h.x) * h.nz < 0 ? -1 : 1; this.show = this.fresh ? 0 : (this.show || 0) + ((slam ? 1 : 0) - (this.show || 0)) * (1 - exp(-(slam ? 10 : 3.5) * dt));
    const thru = !!opt.followBall; // the ball camera goes straight through the wall, so the car and the ball always stay in one line
    const back = (tall ? 21 : 18.5) + this.air * 7 + (this.tip || 0) * 0.45;
    // how far up a wall we are, 0 to 1 (it starts a moment early if we are backing into one). The view still follows the nose there, but it doesn't lean toward the ball: that used to press it against the wall, right on top of the car
    const n = shell({ x: p.x, y: COURT.ceiling / 2, z: p.z }, {}), into = -me.v.x * n.x - me.v.z * n.z, soon = me.speed < 0 && !thru && into > 6 ? min(1, (into - 6) / 5) * min(1, max(0, (0.9 - (n.d - COURT.fillet) / into) / 0.3)) : 0, up = max(soon, min(1, max(0, (above(p) - 1.2) / 5)));
    this.climb = this.fresh ? up : this.climb + (up - this.climb) * (1 - exp(-(up > this.climb ? 12 : 5) * dt)); const wall = this.climb;
    const aim = thru ? this.yaw + turn(way - this.yaw) * near : this.offWall(n, nose + over + (aiming ? 0 : 0.4 * sin(off - over) * near * level * (1 - wall)), back, wall);
    const to = slam && !thru ? 0 : turn(aim - this.yaw), k = to * (1 - exp(-(opt.followBall ? 4.2 + 6 * wall : 7.5) * dt)), cap = 6.5 * dt;
    this.yaw += this.fresh ? 0 : max(-cap, min(cap, k)); this.dir.set(cos(this.yaw), 0, sin(this.yaw));
    // look up when the ball is high and ahead of us
    const ahead = max(0, cos(way - this.yaw)), rise = max(0, p.y - 1), ty = mix(2.2 + rise * (thru ? 0.65 : 0.5), min(q.y, 18), min(0.75, 8 / max(d, 5)) * ahead * (d < 6 && q.y < 4 ? 0 : 1) * (1 - wall * (thru ? 0.7 : 1))); // up a wall the view rises with the car, so it never stares at the floor
    this.tip = (this.tip || 0) + ((aiming ? me.aim * 9 : 0) - (this.tip || 0)) * min(1, dt * 7); // aiming high tilts the view up
    // a tall shot pulls the camera back so you see the whole rainbow and still see your car
    const high = !m.owner && d < 60 ? min(1, max(0, (by - 9) / 13)) : 0; this.air += (high - this.air) * (this.fresh ? 1 : 1 - exp(-3 * dt));
    const want = new T.Vector3(p.x - this.dir.x * back, p.y - rise * 0.25 + (tall ? 9.5 : 7.9) + this.air * 1.5, p.z - this.dir.z * back);
    if (thru) { const o = shell({ x: want.x, y: COURT.ceiling / 2, z: want.z }, sh), by = max(0, -WALLCAM.out - o.d); want.x += o.x * by; want.z += o.z * by; }
    else { const gap = mix(0.8, WALLCAM.gap, wall); for (let i = 0; i < 3; i++) { shell(want, sh); if (sh.d < gap) { const by = gap - sh.d; want.x += sh.x * by; want.y += sh.y * by; want.z += sh.z * by; } } }
    if (wall && !thru) want.y = max(want.y, p.y + Math.sqrt(max(0, (WALLCAM.near * wall) ** 2 - (want.x - p.x) ** 2 - (want.z - p.z) ** 2))); // no room behind the car: go up instead of closer
    const close = slam || this.show > 0.02 ? this.show * (opt.calm || thru ? 0 : 1) : 0; if (close) want.lerp(new T.Vector3(h.x + h.nx * (tall ? 24 : 17) - h.nz * this.showSide * (tall ? 7 : 11), HOOP.y - 2, h.z + h.nz * (tall ? 24 : 17) + h.nx * this.showSide * (tall ? 7 : 11)), close);
    if (COURT.bumps && !thru) want.y += clear(COURT, want, p); this.fade?.(this.cam, p);
    this.cam.lerp(want, this.fresh ? 1 : 1 - exp(-10 * dt));
    // look past the car from where the camera ended up, so being moved off the wall doesn't slide the car out of the picture
    const far = mix(7, WALLCAM.look, wall), rx = p.x - want.x, rz = p.z - want.z, rl = max(8, hypot(rx, rz)), lk = new T.Vector3(p.x + mix(this.dir.x, rx / rl, wall * 0.75) * far, ty + this.tip * 0.5, p.z + mix(this.dir.z, rz / rl, wall * 0.75) * far); if (close) lk.lerp(new T.Vector3(h.x, HOOP.y - 1, h.z), close); this.look.lerp(lk, this.fresh ? 1 : 1 - exp(-(7 + 6 * wall) * dt)); this.fresh = false;
    this.shake = max(0, this.shake - dt * 1.1); const s = opt.calm ? 0 : this.shake * this.shake * 1.6;
    C.position.set(this.cam.x + (Math.random() - 0.5) * s, this.cam.y + (Math.random() - 0.5) * s, this.cam.z + (Math.random() - 0.5) * s); C.lookAt(this.look); this.behind = seeThrough(C.position, shell, COURT);
    const fov = (tall ? 78 : 66) + this.air * 6 + (opt.calm ? 0 : max(0, min(1, (abs(me.speed) - CAR.maxSpeed) / 12)) * 11); C.fov += (fov - C.fov) * min(1, dt * 5); C.updateProjectionMatrix();
    this.cars.forEach((o, i) => { if (i !== (opt.me || 0)) o.root.visible = !(close > 0.1 && o.root.position.distanceTo(C.position) < 9); }); // nobody drives through the picture of your slam
  }
}
