// Alley-Oop at night: the big show. A deep green floor with a gold sun in the middle, signs with bulbs that chase each other, palms of light and two searchlights.
import { T, World, place, dice } from './stage.js';
const { sin, cos, PI, round } = Math;
const FAR = 0x4a2440, GOLD = 0xffc45a, SUITS = [0xff4a5e, 0x35d0ff, 0xffc45a, 0x9a6bff];

function carpet(g, { L, W, rnd }) { // under the lines: thin gold fans, like the floor of an old theatre
  g.strokeStyle = 'rgba(236,190,96,.16)'; g.lineWidth = 0.16; const S = 10; for (let i = -1, x = -L; x < L + S; x += S / 2, i++) for (let y = -W + (i % 2 ? S / 2 : 0); y < W + S; y += S) for (const r of [1.6, 3.2, 4.8]) { g.beginPath(); g.arc(x, y, r, PI / 2, PI * 1.5); g.stroke(); }
  for (let i = 0; i < 30; i++) { const x = (rnd() * 2 - 1) * L, y = (rnd() * 2 - 1) * W, r = 9 + rnd() * 14, q = g.createRadialGradient(x, y, 0, x, y, r), c = i % 3 ? '4,18,20' : '255,190,110'; q.addColorStop(0, `rgba(${c},${i % 3 ? 0.26 : 0.09})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
}
function sun(g) { g.fillStyle = '#ecbe60'; for (let i = 0; i < 24; i++) { g.save(); g.rotate(i / 24 * PI * 2); g.beginPath(); g.moveTo(-0.55, 7.6); g.lineTo(0.55, 7.6); g.lineTo(0, i % 2 ? 9.4 : 11.4); g.fill(); g.restore(); } }

// a sign on legs, with a frame of running bulbs. m: the middle of its foot, facing +z
function sign(w, m, word, color, H) {
  const at = m.clone().multiply(place(0, H, 0)), W = w.text(word, color, { h: 7.5, at, r: 0.38, glow: 2.6, light: 2, reach: 28 }), a = W / 2 + 4, y0 = H - 4, y1 = H + 11.5;
  w.box(0x3a1c38, [W + 10, 17.5, 3], [0, H + 3.75, -2.4], undefined, { within: m }); let k = 0; const dot = (x, y) => w.ball(0xffe2a0, 0.5, [x, y, -0.5], undefined, { within: m, glow: 2, blink: 2 + k++ % 3 });
  const n = round(2 * a / 2.6), v = round((y1 - y0) / 2.6); for (let i = 0; i < n; i++) dot(-a + i * 2 * a / n, y0); for (let i = 0; i < v; i++) dot(a, y0 + (y1 - y0) * i / v); for (let i = 0; i < n; i++) dot(a - i * 2 * a / n, y1); for (let i = 0; i < v; i++) dot(-a, y1 - (y1 - y0) * i / v);
  for (const x of [-W / 3, W / 3]) w.bar(0x3a2a40, [x, -2, -3], [x, H - 4, -3], 0.9, { within: m });
}
function tower(w, rnd, m, W, H, c) { // a hotel with bands of light
  w.box(0x36203f, [W, H, 16], [0, H / 2 - 2, 0], undefined, { within: m, shade: 0.4 }); for (let y = 12; y < H - 3; y += 5) { w.box(0x1c1226, [W - 3, 2.6, 0.3], [0, y, 8.1], undefined, { within: m }); for (let x = -W / 2 + 3.4; x < W / 2 - 2; x += 3.4) if (rnd() < 0.42) w.box(0xffcf8a, [2.2, 1.9, 0.3], [x, y, 8.3], undefined, { within: m, glow: 0.9 }); }
  for (const x of [-1, 1]) w.neon([[x * (W / 2 + 0.3), 2, 8.4], [x * (W / 2 + 0.3), H - 1, 8.4]], c, { within: m, r: 0.3, glow: 1.9, light: 0 }); w.neon([[-W / 2, H - 1, 8.4], [W / 2, H - 1, 8.4]], c, { within: m, r: 0.3, glow: 1.9, light: 0 }); w.lamp([0, 8, 20], GOLD, 2, 28, m);
}
function palm(w, x, z, h) { // a palm made of light strings
  for (let i = 0; i < 9; i++) w.ball(GOLD, 0.45, [x, 1 + i * h / 9, z], undefined, { glow: 1.6 }); w.bar(0x5a3a3a, [x, 0, z], [x, h, z], 0.45);
  for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2, p = (r, y) => [x + cos(a) * r, h + y, z + sin(a) * r]; w.neon([p(0, 0), p(2.6, 1.5), p(5.2, 0.7), p(6.8, -1.8)], 0x4fe08a, { r: 0.2, glow: 1.5, light: 0 }); }
}

export const oop = {
  night: true,
  css: { night: '#0a2a2c', sun: '#ffc45a', ink: '#0c2224', panel: '#0d3032ea', round: '20px' },
  sky: { top: 0x0a0618, mid: 0x24123a, low: FAR, moon: [0, -1, 0], stars: 0.7 },
  fog: [FAR, 170, 520],
  light: { sky: 0xc4b4e0, ground: 0x4a3a44, amount: 1.7, lamp: 0xffe8c8, power: 2.6, from: [28, 60, 26] },
  shine: { sky: 0x2a1836, lamps: [0xffd08a, 0xff9ab0], power: 6, amount: 0.55 },
  floor: { base: '#0f4a48', line: '#ffeac0', width: 0.3, zone: 0.12, key: 0.5, spot: '#0b3738', worn: 0.15, under: carpet, over: sun },
  wet: { puddles: 0, dry: 0.3, wet: 0.3, ripple: 0.25 }, // polished: an even shine
  wall: { color: 0x2c1a34, tint: 0.26, edge: 'team', edgeGlow: 1.4, edgeHeight: 0.26, seam: GOLD, seamGlow: 1.3, seamWidth: 0.34, glass: 0.02, posts: 0x5a4030, rail: GOLD, railGlow: 0.5 },
  hoop: { frame: 'team', frameGlow: 1.7, inner: GOLD, innerGlow: 1.1, rim: 0xff7a22, rimGlow: 0.6, steel: 0x4a3440 },
  car: { ring: 'team', ringGlow: 1.3, ringAt: 0.82, ringThick: 0.04, under: 'team', underGlow: 0.3, underSize: 8.4, trim: 'team', trimGlow: 1, tyre: 0.6 },
  ball: '#ff8430', ballGlow: 0.3, dot: 0xffffff, sparks: 1.5,
  crowd: true, fans: 0.7, seat: 0x34203c, steel: 0x4a3440, bloom: 0.45, edge: 0.4,
  skin: { ambient: 0x5a4668, ground: 0x2a1a30, moon: 0x5a4670, moonAt: [0.4, 0.7, 0.3] },
  build(night, w) {
    const rnd = dice(37);
    for (const s of [-1, 1]) { const m = place(s * 104, 0, 0, -s * PI / 2), by = (x, z) => m.clone().multiply(place(x, 0, z)); sign(w, by(-29, 0), 'ALLEY', 0xff4a5e, 24); sign(w, by(29, 0), 'OOP', 0x35d0ff, 24); tower(w, rnd, by(-62, -22), 28, 58, SUITS[3]); tower(w, rnd, by(0, -40), 34, 72, SUITS[2]); tower(w, rnd, by(64, -20), 26, 50, SUITS[1]); }
    for (const s of [-1, 1]) for (const [x, W, H, c] of [[-64, 26, 52, 0], [-28, 32, 40, 1], [10, 24, 66, 2], [48, 34, 46, 3]]) tower(w, rnd, place(s * x, 0, s * 116, s > 0 ? PI : 0), W, H, SUITS[c]);
    for (const s of [-1, 1]) for (const x of [-54, -18, 18, 54]) palm(w, x, s * 72, 17 + rnd() * 4);
    w.ground(night.scene, [-420, -420, 420, 420], { y: -1.2, step: 30, color: 0x33213a });
    const beams = [[-90, -170], [110, 175]].map(([x, z], i) => { const o = new T.Mesh(new T.CylinderGeometry(15, 1.6, 230, 20, 1, true).translate(0, 115, 0), new T.MeshBasicMaterial({ color: i ? 0x9ac4e8 : 0xffd9a0, transparent: true, opacity: 0.075, side: T.DoubleSide, depthWrite: false, fog: false, blending: T.AdditiveBlending })); o.position.set(x, 0, z); o.rotation.z = i ? 0.3 : -0.3; night.scene.add(o); return o; });
    return (t, dt, cheer, calm) => { if (!calm) beams.forEach((b, i) => { b.rotation.set(sin(t * 0.21 + i * 2) * 0.3, 0, cos(t * 0.17 + i) * 0.4); }); };
  },
};
