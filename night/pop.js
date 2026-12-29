// Pop Shot at night: a court sunk into the sand by the sea. A big soft moon and its path on the water, a small Ferris wheel turning far
// away, lanterns along the edge, a few palms. The tyres glow a quiet blue-green on every car. Everything past the wall is dim on purpose.
import { T, World, place, hot, cv, tex, dice, giveWay, CUT, CUT_USES } from './stage.js';
const { sin, cos, PI, max, min, abs, hypot } = Math;
const FAR = 0x3f3a52, TIDE = 0x2fe0c6, MOON = [1, 0.27, -0.34]; // FAR: the haze where the sea meets the sky
const WHEEL = [372, 55, 82], SLOPE = 0.055, up = (d) => 5 + d * SLOPE; // the shore climbs a little with distance, so it shows over the wall

// ── on the sand ──
function sand(g, { L, W, rnd }) { // under the lines: wind ripples, warm pools below the lanterns
  g.lineCap = 'round'; for (let i = 0; i < 620; i++) { const x = (rnd() - 0.5) * 2 * L, y = (rnd() - 0.5) * 2 * W, l = 2 + rnd() * 6, b = (rnd() - 0.5) * 1.6; g.strokeStyle = i % 2 ? `rgba(24,18,36,${0.05 + rnd() * 0.1})` : `rgba(235,220,225,${0.03 + rnd() * 0.05})`; g.lineWidth = 0.12 + rnd() * 0.25; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y + b, x + l, y + b * 0.3); g.stroke(); }
  for (let i = 0; i < 26; i++) { const x = (rnd() - 0.5) * 2 * L, y = (rnd() - 0.5) * 2 * W, r = 7 + rnd() * 12, q = g.createRadialGradient(x, y, 0, x, y, r), c = i % 2 ? '18,16,34' : '220,200,205'; q.addColorStop(0, `rgba(${c},${i % 2 ? 0.16 : 0.07})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  for (const x of [-36, -12, 12, 36]) for (const s of [-1, 1]) { const y = s * (W - 5), q = g.createRadialGradient(x, y, 0, x, y, 9); q.addColorStop(0, 'rgba(255,176,96,.3)'); q.addColorStop(1, 'rgba(255,176,96,0)'); g.fillStyle = q; g.fillRect(x - 9, y - 9, 18, 18); }
}
function steps(g, { L, W, rnd }) { // over the lines: footprints wandering across, and a plain sun in the middle
  g.strokeStyle = '#d8cfd2'; g.lineWidth = 0.28; g.beginPath(); g.arc(0, 0, 7, 0, 7); g.stroke(); g.globalAlpha = 0.85; g.fillStyle = '#d8cfd2'; g.beginPath(); g.arc(0, 0, 2.5, 0, 7); g.fill(); for (let i = 0; i < 12; i++) { g.save(); g.rotate(i / 12 * PI * 2); g.fillRect(-0.24, 3.4, 0.48, 1.7); g.restore(); } g.globalAlpha = 1;
  for (let k = 0; k < 13; k++) { let x = (rnd() - 0.5) * 1.8 * L, y = (rnd() - 0.5) * 1.8 * W, a = rnd() * 7; for (let i = 0, n = 10 + rnd() * 16; i < n; i++) { a += (rnd() - 0.5) * 0.3; x += cos(a) * 2; y += sin(a) * 2; const s = i % 2 ? 1 : -1; g.save(); g.translate(x - sin(a) * s * 0.42, y + cos(a) * s * 0.42); g.rotate(a); for (const [o, c] of [[0.09, 'rgba(232,220,224,.22)'], [0, 'rgba(26,18,34,.5)']]) { g.fillStyle = c; g.beginPath(); g.ellipse(0.28 + o, o, 0.36, 0.22, 0, 0, 7); g.ellipse(-0.34 + o, o, 0.24, 0.17, 0, 0, 7); g.fill(); } g.restore(); } }
}

// ── past the wall ──
// one strip all the way round: sand near the court, sea from the left side round to the far end, both fading into the haze
function shore(night) {
  const line = night.perimeter(10), D = [2, 8, 20, 45, 90, 170, 300, 470], pos = [], idx = [], n = D.length; line.forEach(([x, z, a, b], i) => D.forEach((d, j) => { pos.push(x + a * d, up(d), z + b * d); if (i && j) { const q = i * n + j; idx.push(q, q - 1, q - n, q - 1, q - n - 1, q - n); } }));
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const l = hypot(MOON[0], MOON[2]);
  const m = giveWay(new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { t: { value: 0 }, far: { value: new T.Color(FAR) }, sand: { value: new T.Color(0x4a4354) }, sea: { value: new T.Color(0x12263a) }, moon: { value: new T.Vector2(MOON[0] / l, MOON[2] / l) } },
    vertexShader: 'varying vec3 w; varying vec2 vCut; void main() { w = (modelMatrix * vec4(position, 1.)).xyz; vCut = w.xz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
    fragmentShader: `varying vec3 w; ${CUT_USES} uniform float t; uniform vec3 far, sand, sea; uniform vec2 moon; float h(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.55); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
      void main() { ${CUT} vec2 p = w.xz, v = p - cameraPosition.xz; float d = length(v); vec2 u = v / d; float s = max(-p.y - 88., p.x - 118.) + (n(p * .03) - .5) * 26. + sin(t * .35 + p.x * .03) * 1.2, wet = smoothstep(-.6, .6, s);
        vec3 c = sand * (.82 + .36 * n(p * .16)); c *= 1. - .35 * smoothstep(-14., -1., s) * (1. - wet);
        float side = dot(u, vec2(-moon.y, moon.x)), ahead = step(0., dot(u, moon)), wave = n(vec2(side * 90., d * .11 - t * .5)) * n(vec2(side * 210. + 7., d * .3 + t * .8));
        vec3 q = sea * (.85 + .3 * n(vec2(p.x * .05 + t * .1, p.y * .12))); q += vec3(.95, .85, .72) * ahead * exp(-side * side * 90.) * (.09 + smoothstep(.24, .55, wave) * .6);
        c = mix(c, q, wet); c += vec3(.24, .25, .3) * smoothstep(1.6, 0., abs(s - 1.)); c = mix(c, far, smoothstep(230., 560., d) * .8 * (1. - .35 * wet)); gl_FragColor = vec4(c, 1.); }` }));
  night.put(g, m); return m.uniforms.t;
}
// thin cloud, low down. It hangs on the sky so it never comes closer
function clouds(night) {
  const [c, g] = cv(1024, 256), rnd = dice(41); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 256); for (let i = 0; i < 46; i++) { const x = rnd() * 1024, y = 130 + rnd() * 90, w = 60 + rnd() * 130, a = 0.12 + rnd() * 0.2; for (const o of [-1024, 0, 1024]) { g.save(); g.translate(x + o, y); g.scale(1, 0.09 + (i % 3) * 0.03); const q = g.createRadialGradient(0, 0, 0, 0, 0, w); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-w, -w, w * 2, w * 2); g.restore(); } }
  const o = new T.Mesh(new T.CylinderGeometry(530, 530, 330, 40, 1, true).translate(0, 175, 0), new T.MeshBasicMaterial({ color: 0x8a8aa8, alphaMap: tex(c), opacity: 0.3, transparent: true, side: T.BackSide, depthWrite: false, fog: false })); o.renderOrder = -9; o.frustumCulled = false; night.dome.add(o); return o;
}
let leaf; // a drooping palm leaf along +x, 1 long, seen from both sides
const frond = () => leaf || (leaf = (() => { const P = [], at = (t) => [t, 0.42 * sin(t * 2.6) - 0.5 * t * t]; for (let i = 0; i < 6; i++) { const a = i / 6, b = (i + 1) / 6, [x0, y0] = at(a), [x1, y1] = at(b), w = (t) => 0.13 * sin(min(1, t * 1.06) * PI) + 0.015; for (const s of [-1, 1]) { const A = [x0, y0, 0], B = [x1, y1, 0], C = [x0 + 0.08, y0 - w(a) * 0.9, s * w(a)], E = [x1 + 0.08, y1 - w(b) * 0.9, s * w(b)]; for (const f of [[A, B, C], [B, E, C]]) P.push(...f.flat(), ...[...f].reverse().flat()); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g; })());
function palm(w, x, z, h, lean, rnd) {
  const y = up(12) - 1, c = 0x2c3050, top = [x + lean[0], y + h, z + lean[1]], mid = [x + lean[0] * 0.3, y + h * 0.55, z + lean[1] * 0.3]; w.bar(c, [x, y, z], mid, 0.5).bar(c, mid, top, 0.38); for (let i = 0; i < 9; i++) { const s = 7 + rnd() * 2; w.put(frond(), 0x33496a, [s, s * (0.75 + rnd() * 0.5), s], top, [0, i / 9 * PI * 2 + rnd() * 0.4, 0]); }
}
// the wheel, its legs, and a row of little stalls on the pier
function pier(night, w) {
  const [X, Y, Z] = WHEEL, R = 37, G = new T.Group(), q = new World({ ambient: 0x3a4266, ground: 0x20243c, moon: 0x2a3050 }), lights = [0xff6f7d, 0xffc46b, 0x5fe0c8, 0x6fa8ff, 0xc58cff], o = (r, a) => [0, cos(a) * r, sin(a) * r];
  q.ring(0x5a86a8, R, 0.35, [0, 0, 0], [0, PI / 2, 0], { sides: 48, glow: 0.9 }).ring(0x8a7a8c, R * 0.62, 0.26, [0, 0, 0], [0, PI / 2, 0], { sides: 36, glow: 0.7 }); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; q.bar(0x4c5f86, [0, 0, 0], o(R, a), 0.26, { sides: 4, glow: 0.7 }); for (let j = 2; j < 9; j++) q.ball(lights[i % 5], 0.6, o(R * j / 9, a), undefined, { glow: 1.1 }); q.box(lights[(i + 2) % 5], [3, 3.4, 3.4], o(R + 2.4, a), undefined, { glow: 0.22 }); }
  for (let i = 0; i < 48; i++) q.ball(lights[(i / 4 | 0) % 5], 0.95, o(R, (i + 0.5) / 48 * PI * 2), undefined, { glow: 1.7 }); for (let i = 0; i < 24; i++) q.ball(0xffe2b8, 0.65, o(R * 0.62, i / 24 * PI * 2), undefined, { glow: 1.1 }); q.ball(0xffe2b8, 2, [0, 0, 0], undefined, { glow: 1.5 }); q.mesh(G); G.position.set(X, Y + 20, Z); night.scene.add(G);
  const base = up(X - 90); for (const s of [-1, 1]) w.bar(0x39405e, [X - 2, Y + 20, Z], [X - 2, base, Z + s * 19], 0.8); w.box(0x232840, [16, 3, 210], [X - 12, base, Z - 20]);
  for (let i = 0; i < 9; i++) { const z = Z - 112 + i * 21; if (abs(z - Z) < 8) continue; w.box(0x2a2d46, [8, 7, 12], [X - 12, base + 5, z]); w.box(0xffb870, [0.4, 3, 9], [X - 16.4, base + 4.6, z], undefined, { glow: 0.75 }); w.box(lights[i % 5], [9, 2.2, 13], [X - 13, base + 9.2, z], undefined, { glow: 0.3 }); }
  w.bulbs([X - 18, base + 15, Z - 122], [X - 18, base + 15, Z - 20], { n: 26, sag: 3, r: 0.6, glow: 1.4, light: 0, colors: [0xffcf8c] }); w.bulbs([X - 18, base + 15, Z - 20], [X - 18, base + 15, Z + 84], { n: 26, sag: 3, r: 0.6, glow: 1.4, light: 0, colors: [0xffcf8c] });
  return G;
}

export const pop = {
  night: true,
  css: { night: '#101b2e', sun: '#86f2dc', ink: '#0d2030', panel: '#0d1a2bea', round: '26px' },
  sky: { top: 0x0a0f26, mid: 0x1f2c50, low: FAR, moon: MOON, moonSize: 0.052, moonColor: 0x9d9396, stars: 0.55 },
  fog: [FAR, 150, 620],
  light: { sky: 0x9aa4d8, ground: 0x4a4058, amount: 1.6, lamp: 0xd8dcf4, power: 1.9, from: [30, 60, -24] },
  shine: { sky: 0x1c2744, lamps: [0xb8cdf0, 0xffcf9c], power: 4, amount: 0.5 },
  floor: { base: '#5d5464', line: '#d8cfd2', width: 0.26, zone: 0.1, key: 0.4, spot: null, worn: 0.35, under: sand, over: steps },
  wet: { puddles: 0, dry: 0, wet: 0 },
  wall: { color: 0x3a3548, tint: 0.22, edge: 'team', edgeGlow: 1.15, edgeHeight: 0.2, seam: 0xd8cfd2, seamGlow: 0.55, seamWidth: 0.28, glass: 0.24, panes: 0xa9dcff, posts: null, rail: 0xc4ecff, railGlow: 0.9 },
  hoop: { frameGlow: 1.5, inner: 0xf0e4dc, innerGlow: 0.9, rimGlow: 0.55 },
  car: { ring: TIDE, ringGlow: 0.95, ringAt: 0.82, ringThick: 0.035, spot: TIDE, spotGlow: 0.42, spotSize: 4, under: 'team', underGlow: 0.12, lampGlow: 1.3, tailGlow: 1.2, trimGlow: 1, tyre: 0.5 },
  ball: '#f58a3c', ballGlow: 0.2, dot: 0xf3ece6, sparks: 1.1, crowd: false, bloom: 0.5, edge: 0.35,
  skin: { ambient: 0x3a4266, ground: 0x20243c, moon: 0x4a5070, moonAt: [0.8, 0.5, -0.3] },
  build(night, w) {
    const { halfL: L, halfW: W } = night.COURT, rnd = dice(17), t0 = shore(night), sky = clouds(night), wheel = pier(night, w), top = night.COURT.fillet;
    w.still(() => { if (night.COURT.id !== 'home') { night.perimeter(1).slice(0, -1).forEach(([x, z, nx, nz]) => lantern(w, x + nx * 1.1, top, z + nz * 1.1)); return; } for (const x of [-36, -12, 12, 36]) for (const s of [-1, 1]) lantern(w, x, top, s * (W + 1.1)); for (const s of [-1, 1]) for (const z of [-17, 17]) lantern(w, s * (L + 1.1), top, z); });
    for (const [x, z, h, a, b] of [[34, -60, 21, 3, 4], [47, -66, 16, -2, -3], [76, -58, 24, -3, 3], [-30, -62, 19, 3, 2], [-52, -60, 23, -3, 4], [78, 60, 20, -3, -4], [24, 62, 18, 3, -3], [-60, 60, 22, 4, -3], [-86, 14, 19, 3, 3]]) palm(w, x, z, h, [a, b], rnd);
    // a few people who wandered over to watch
    const shirts = [0x5f6f96, 0x8a6a78, 0x4f7f84, 0x8f8478, 0x3f6fae, 0xa8525e]; const who = (x, z, ry) => w.person(place(x, 5.4, z, ry), { shirt: shirts[rnd() * 6 | 0], legs: 0x2a2e46, pose: rnd() * 3 | 0 });
    w.still(() => { if (night.COURT.id !== 'home') { const P = night.perimeter(4); P.forEach(([x, z, nx, nz], i) => { const q = P[i - 1]; if (!q || Math.hypot(x - q[0], z - q[1]) < 12) return; const dx = x - q[0], dz = z - q[1], l = Math.hypot(dx, dz), a = nx + q[2], b = nz + q[3], n = Math.hypot(a, b), r = Math.atan2(-a, -b); for (let far = 7; far < l - 6; far += 24) for (let k = 0; k < 4; k++) { const t = (far + k * 2 + rnd() * 0.7) / l, d = 2.4 + rnd(); who(q[0] + dx * t + a / n * d, q[1] + dz * t + b / n * d, r); } }); return; }
      for (const s of [-1, 1]) for (const c of [-26, 0, 25]) for (let i = 0; i < 4; i++) who(c + s * 3 + i * 1.9 + rnd() * 0.7, s * (W + 2.4 + rnd()), s > 0 ? PI : 0); for (const s of [-1, 1]) for (const c of [-26, 21]) for (let i = 0; i < 3; i++) who(s * (L + 2.4 + rnd()), c + i * 2 + rnd() * 0.6, s > 0 ? -PI / 2 : PI / 2); });
    return (t, dt, cheer, calm) => { if (calm) return; t0.value = t; wheel.rotation.x = t * 0.07; sky.rotation.y = t * 0.0012; };
  },
};
function lantern(w, x, y, z) { w.box(0x2a2438, [1.1, 0.25, 1.1], [x, y + 0.1, z]).box(0xffb469, [0.72, 1, 0.72], [x, y + 0.75, z], undefined, { glow: 1.7 }).box(0x2a2438, [1.05, 0.2, 1.05], [x, y + 1.35, z]).lamp([x, y + 1.2, z], 0xffa85c, 1.1, 9); }
