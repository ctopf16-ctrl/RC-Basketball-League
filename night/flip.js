// Flip Shot at night: a pixel arcade. A slate blacktop with fat white lines, block letters at the ends and flat colours, drawn with few, big dots.
import { World, hot, cv, dice } from './stage.js';
const { sin, cos, PI, abs, floor, hypot, max, min } = Math;

const LETTER = { H: '10001 10001 10001 11111 10001 10001 10001', O: '11111 10001 10001 10001 10001 10001 11111', M: '10001 11011 11111 10101 10001 10001 10001', E: '11111 10000 10000 11110 10000 10000 11111', A: '11111 10001 10001 11111 10001 10001 10001', W: '10001 10001 10001 10101 11111 11011 10001', Y: '10001 10001 11111 00100 00100 00100 00100' };
// one letter of 5 by 7 blocks. x, y: its top left corner, w, h: one block
function letter(g, ch, x, y, w, h) { LETTER[ch].split(' ').forEach((row, j) => [...row].forEach((c, i) => { if (c === '1') g.fillRect(x + i * w, y + j * h, w + 0.02, h + 0.02); })); }

// the blacktop, on a grid of small squares: two blues checkered together, darker and purple in places, with a few rust stains
function blacktop(g, { L, W }) {
  const n = 3, w = L * 2 * n, h = W * 2 * n, [c, q] = cv(w, h), rnd = dice(41), spots = Array.from({ length: 24 }, (_, i) => ({ x: rnd() * w, y: rnd() * h, r: (7 + rnd() * 15) * n, kind: i % 6 ? i % 2 : 2 })), check = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const PAINT = ['#2f355b', '#403f70', '#64434f']; q.fillStyle = '#383e66'; q.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (const s of spots) { const d = hypot((x - s.x) / 1.7, y - s.y) / s.r; if (d < 1 && (1 - d) * (s.kind === 2 ? 0.4 : 0.8) > (check[(y % 4) * 4 + x % 4] + 0.5) / 16 + (rnd() - 0.5) * 0.12) { q.fillStyle = PAINT[s.kind]; q.fillRect(x, y, 1, 1); } }
  q.fillStyle = '#262b4d'; for (let i = 0; i < 260; i++) { let x = floor(rnd() * w), y = floor(rnd() * h); for (let k = 0; k < 2 + rnd() * 5; k++) { q.fillRect(x, y, 1, 1); x += rnd() < 0.7 ? 1 : 0; y += rnd() < 0.4 ? 1 : 0; } }
  g.imageSmoothingEnabled = false; g.drawImage(c, -L, -W, L * 2, W * 2);
}
// HOME and AWAY, half on each side of the lane, upright for whoever is driving at that end
function ends(g) {
  ['HOME', 'AWAY'].forEach((word, i) => { g.save(); g.rotate(i ? PI / 2 : -PI / 2); // now up is toward that end
    for (const [c, o] of [['#1d2145', 0.8], ['#eef0fa', 0]]) { g.fillStyle = c; [-29.6, -20, 11, 20.6].forEach((x, k) => letter(g, word[k], x + o, -56.5 + o, 1.72, 2.7)); } g.restore(); });
}

export const flip = {
  night: true, pixel: 300, shades: 18, scan: 0.05,
  css: { night: '#10143a', sun: '#ffd23e', ink: '#10143a', panel: '#141a48', round: '0px' },
  sky: { top: 0x0a0d2a, mid: 0x1a1c50, low: 0x3d2a6a, moon: [0.62, 0.3, -0.72], moonSize: 0.06, moonColor: 0xd9d4ff, stars: 1.2 },
  fog: [0x2c2660, 170, 520],
  light: { sky: 0xb4bcff, ground: 0x4a4478, amount: 2, lamp: 0xfff0dc, power: 2.6, from: [-30, 62, 24] },
  shine: { sky: 0x2a2f66, lamps: [0xffffff, 0xc9c4ff], power: 4, amount: 0.4 },
  floor: { base: '#383e66', line: '#f3f4ff', width: 0.62, zone: 0.1, key: 0.42, spot: '#2a3fb8', worn: 0, under: blacktop, over: ends },
  wet: { puddles: 0, dry: 0, wet: 0 },
  wall: { color: 0x2a2f5e, tint: 0.35, edge: 'team', edgeGlow: 1.05, edgeHeight: 0.7, seam: 0xf3f4ff, seamGlow: 0.85, seamWidth: 0.7, glass: 0.02, posts: 0x565c94, rail: 0x7d84c4 },
  hoop: { frame: 0xf3f4ff, frameGlow: 0.95, inner: 'team', innerGlow: 1.1, rim: 0xff7a22, rimGlow: 0.5, steel: 0x2b3060, net: 1, board: 0.3 },
  car: { ring: 'team', ringGlow: 1.1, ringAt: 0.72, ringThick: 0.09, under: null, lamp: 0xfff1a8, lampGlow: 1.1, tail: 0xff3324, tailGlow: 1.1, trim: 'team', trimGlow: 1, tyre: 0.75 },
  ball: '#ff8a2a', seam: '#2a1410', ballGlow: 0.25, dot: 0xffffff, sparks: 1,
  fans: 0.85, seat: 0x2c3164, steel: 0x3a4080, bloom: 0.25, edge: 0.3,
  build(night) {
    night.mirror.on = false; // dry ground: nothing to mirror
    const w = new World({ ambient: 0x4a4c90, ground: 0x20204a, moon: 0x5a5ca8 }), rnd = dice(17);
    for (let i = 0; i < 22; i++) { // blocky rooftops, a window lit here and there
      const a = (i + rnd() * 0.5) / 22 * PI * 2, d = 175 + rnd() * 60, W = 26 + floor(rnd() * 4) * 7, H = 14 + floor(rnd() * 6) * 6, x = cos(a) * d, z = sin(a) * d, t = [0, -a + PI / 2, 0], m = [x, H / 2 - 12, z]; w.box([0x2a2c66, 0x35296a, 0x232860][i % 3], [W, H + 24, 18], [x, H / 2 - 12, z], t);
      const ux = -sin(a), uz = cos(a), nx = -cos(a) * 9.2, nz = -sin(a) * 9.2; for (let r = 0; r < H / 8 - 0.5; r++) for (let q = -1; q <= 1; q++) if (rnd() < 0.3) w.box(rnd() < 0.7 ? 0xffc95a : 0x6fe0e8, [3, 3, 0.4], [x + nx + ux * q * W * 0.28, H - 5 - r * 8, z + nz + uz * q * W * 0.28], t, { glow: 0.85 });
      if (i % 4 === 1) w.box(0x5a3a5e, [7, 8, 7], [x, H + 4, z], t); // a water tank
    }
    w.mesh(night.scene);
  },
};
