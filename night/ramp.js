// Ramp Slam at night: a skate park under floodlights. Smooth concrete with painted shapes, stacks of shipping containers, and four tall lights.
import { World, place, dice } from './stage.js';
const { sin, cos, PI } = Math;
const FAR = 0x1d3a4c, PAINT = ['#e0572f', '#2a7fb8', '#e9b23a', '#2f9c86'], BOX = [0xb8472c, 0x24688f, 0xc08a2c, 0x2b7f70, 0x6d4a86, 0x8a9298];

// concrete in big squares, with flat painted shapes under the lines
function concrete(g, { L, W, rnd }) {
  for (let i = 0; i < 60; i++) { const x = (rnd() * 2 - 1) * L, y = (rnd() * 2 - 1) * W, r = 6 + rnd() * 14, q = g.createRadialGradient(x, y, 0, x, y, r), c = i % 2 ? '16,24,30' : '190,205,210'; q.addColorStop(0, `rgba(${c},${i % 2 ? 0.2 : 0.07})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
  g.globalAlpha = 0.5; for (const s of [-1, 1]) { g.save(); g.scale(s, s); // the same shapes at both ends
    g.fillStyle = PAINT[0]; g.beginPath(); g.moveTo(8, -W); g.lineTo(24, -W); g.lineTo(10, W); g.lineTo(-6, W); g.fill();
    g.fillStyle = PAINT[2]; g.beginPath(); g.moveTo(27, -W); g.lineTo(31, -W); g.lineTo(17, W); g.lineTo(13, W); g.fill();
    g.fillStyle = PAINT[1]; g.beginPath(); g.arc(L, W * 0.72, 17, 0, 7); g.fill(); g.fillStyle = PAINT[3]; g.beginPath(); g.arc(L * 0.86, -W, 15, 0, 7); g.fill(); g.restore(); }
  g.globalAlpha = 1; g.strokeStyle = 'rgba(12,18,24,.5)'; g.lineWidth = 0.14; for (let x = -L; x <= L; x += 11) { g.beginPath(); g.moveTo(x, -W); g.lineTo(x, W); g.stroke(); } for (let y = -W; y <= W; y += 11) { g.beginPath(); g.moveTo(-L, y); g.lineTo(L, y); g.stroke(); }
}
function rubber(g, { L, W, rnd }) { // black curves where cars slid
  g.lineCap = 'round'; for (let i = 0; i < 42; i++) { const x = (rnd() * 2 - 1) * L * 0.9, y = (rnd() * 2 - 1) * W * 0.9, r = 5 + rnd() * 12, a = rnd() * 7; g.strokeStyle = `rgba(10,12,16,${0.12 + rnd() * 0.22})`; g.lineWidth = 0.5; for (const o of [0, 2.6]) { g.beginPath(); g.arc(x, y, r + o, a, a + 0.5 + rnd()); g.stroke(); } }
}
function container(w, m, y, color, L = 24) {
  const o = { within: m }; w.box(color, [L, 9, 9], [0, y + 4.5, 0], undefined, { ...o, shade: 0.35 }); for (let i = 1; i < L / 2; i++) w.box(color, [0.7, 7.8, 0.4], [-L / 2 + i * 2, y + 4.5, 4.6], undefined, { ...o, shade: 0.5 }); for (const x of [-1, 1]) w.box(0x20303a, [0.6, 9.1, 9.2], [x * L / 2, y + 4.5, 0], undefined, o);
}
function flood(w, m) { // a tall post with six lights on it
  w.bar(0x4a5a64, [0, 0, 0], [0, 50, 0], 0.7, { within: m }).box(0x33424c, [15, 8, 1], [0, 53, 0], undefined, { within: m }); for (let i = 0; i < 6; i++) w.box(0xfff1d0, [3.8, 2.8, 0.4], [(i % 3 - 1) * 4.7, 51.1 + (i / 3 | 0) * 3.8, 0.7], undefined, { within: m, glow: 2.1 }); w.lamp([0, 30, 22], 0xffe9c4, 3, 60, m);
}

export const ramp = {
  night: true,
  css: { night: '#0c1c26', sun: '#ffc63e', ink: '#0f1d26', panel: '#112632ea', round: '6px' },
  sky: { top: 0x050d18, mid: 0x0f2738, low: FAR, moon: [0, -1, 0], stars: 0.6 },
  fog: [FAR, 150, 480],
  light: { sky: 0xa8c4d8, ground: 0x3c4448, amount: 1.75, lamp: 0xfff0d2, power: 2.8, from: [-34, 60, 26] },
  shine: { sky: 0x18303e, lamps: [0xfff0d0, 0xbfe4ff], power: 6, amount: 0.5 },
  floor: { base: '#46545c', line: '#f6f2e6', width: 0.36, zone: 0, key: 0.2, spot: null, worn: 0.8, under: concrete, over: rubber },
  wet: { puddles: 0, dry: 0, wet: 0 },
  wall: { color: 0x34424a, tint: 0.24, edge: 'team', edgeGlow: 1.2, edgeHeight: 0.4, seam: 0xffc63e, seamGlow: 0.9, seamWidth: 0.4, glass: 0.01, posts: 0x4a5a64, rail: 0xffc63e, railGlow: 0.35 },
  hoop: { frame: 'team', frameGlow: 1.5, inner: 0xfff3d8, innerGlow: 1, rim: 0xff7a22, rimGlow: 0.6, steel: 0x3b4a54 },
  car: { ring: 'team', ringGlow: 1.2, ringAt: 0.76, ringThick: 0.06, under: null, lamp: 0xfff1c8, lampGlow: 1.5, tail: 0xff3a24, tailGlow: 1.4, trim: 'team', trimGlow: 1, tyre: 0.7 },
  ball: '#ff8430', ballGlow: 0.22, dot: 0xffffff, sparks: 1.3,
  crowd: true, fans: 0.6, seat: 0x22323c, steel: 0x3b4a54, bloom: 0.35, edge: 0.35,
  ramps: true, ply: '#4d5a66',
  skin: { ambient: 0x4a626e, ground: 0x1c2a32, moon: 0x4c6678, moonAt: [-0.4, 0.7, 0.3] },
  build(night, w) {
    night.mirror.on = false; // dry ground: nothing to mirror
    const rnd = dice(29);
    for (const s of [-1, 1]) { const m = place(s * 108, 0, 0, -s * PI / 2); // a wall of containers behind each hoop, with the name on it
      for (let i = 0; i < 5; i++) for (let j = 0; j < (i === 2 ? 2 : 3); j++) container(w, m.clone().multiply(place((i - 2) * 25 + (rnd() - 0.5) * 3, 0, (rnd() - 0.5) * 2)), -1 + j * 9.1, BOX[(i * 2 + j * 3 + (s > 0 ? 1 : 0)) % 6]);
      w.text('RAMPS', 0xffb52e, { h: 7, at: m.clone().multiply(place(-31, 28.5, 0)), r: 0.34, glow: 2.4, light: 1.6, reach: 24 }); for (const x of [-26, 26]) w.lamp([x, 16, 12], 0xffd9a0, 1.8, 30, m); }
    for (let i = 0; i < 22; i++) { const a = (i + 0.5) / 22 * PI * 2; if (Math.abs(cos(a)) > 0.86) continue; const d = 104 + rnd() * 26, m = place(cos(a) * d, 0, sin(a) * d, -a - PI / 2 + (rnd() - 0.5) * 0.3), n = 1 + (rnd() * 3 | 0); for (let j = 0; j < n; j++) container(w, m, -1 + j * 9.1, BOX[rnd() * 6 | 0]); if (i % 2) w.lamp([0, 14, 12], 0xffd9a0, 1.6, 26, m); }
    for (const [x, z] of [[-62, -74], [62, -74], [-62, 74], [62, 74]]) flood(w, place(x, 0, z, Math.atan2(-x, -z)));
    const back = new World({ ambient: 0x4a626e, ground: 0x1c2a32, moon: 0x4c6678 }); for (let i = 0; i < 26; i++) { const a = (i + rnd() * 0.6) / 26 * PI * 2, d = 230 + rnd() * 80, H = 30 + rnd() * 46, m = place(cos(a) * d, 0, sin(a) * d, -a - PI / 2), W = 26 + rnd() * 22; back.box(0x17303f, [W, H, 14], [0, H / 2 - 4, 0], undefined, { within: m }); for (let q = 0; q < 9; q++) if (rnd() < 0.5) back.box(0xffd48a, [2.4, 2.4, 0.4], [(rnd() - 0.5) * W * 0.8, 10 + rnd() * (H - 18), 7.3], undefined, { within: m, glow: 0.8 }); } back.mesh(night.scene);
    w.ground(night.scene, [-420, -420, 420, 420], { y: -1.2, step: 30, color: 0x26343c });
  },
};
