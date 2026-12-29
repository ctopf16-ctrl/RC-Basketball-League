// Jump Slam at night: a launch pad. A rocket stands lit up behind each hoop, a big planet hangs over one side, and the floor is a dark pad with a target at each end.
import { World, place, dice } from './stage.js';
const { sin, cos, PI, round } = Math;
const FAR = 0x34245e, WHITE = '#f1ebff';

// the pad: square plates with a few newer ones, and burn marks near the middle
function plates(g, { L, W, rnd }) {
  const S = 8; for (let x = -L; x < L; x += S) for (let y = -W; y < W; y += S) { const r = rnd(); if (r < 0.5) { g.fillStyle = r < 0.25 ? 'rgba(10,6,30,.2)' : 'rgba(170,150,230,.07)'; g.fillRect(x, y, S, S); } }
  g.strokeStyle = 'rgba(10,6,26,.55)'; g.lineWidth = 0.12; for (let x = -L; x < L; x += S) { g.beginPath(); g.moveTo(x, -W); g.lineTo(x, W); g.stroke(); } for (let y = -W; y < W; y += S) { g.beginPath(); g.moveTo(-L, y); g.lineTo(L, y); g.stroke(); }
  for (let i = 0; i < 10; i++) { const x = (rnd() * 2 - 1) * L * 0.7, y = (rnd() * 2 - 1) * W * 0.8, r = 5 + rnd() * 9, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(8,4,20,.5)'); q.addColorStop(1, 'rgba(8,4,20,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
}
// marks round the middle, like the dial of a countdown
function dial(g) { g.fillStyle = WHITE; g.globalAlpha = 0.75; for (let i = 0; i < 60; i++) { g.save(); g.rotate(i / 60 * PI * 2); g.fillRect(-0.1, 8.4, 0.2, i % 5 ? 0.7 : 1.7); g.restore(); } g.globalAlpha = 1; }

function rocket(w, m, color) {
  const o = { within: m, sides: 14 };
  w.box(0x2b2348, [30, 5, 26], [0, 1, 0], undefined, { within: m });
  w.can(0xd9d2ee, 4.4, 30, [0, 23, 0], undefined, o).can(color, 4.5, 4, [0, 27, 0], undefined, { ...o, glow: 0.5 }).can(0xd9d2ee, 4.4, 9, [0, 42.4, 0], undefined, { ...o, top: 0.5 }).can(color, 2.2, 7, [0, 50.3, 0], undefined, { ...o, top: 0.02, glow: 0.6 }).can(0x4a4168, 3, 4, [0, 6, 0], undefined, { ...o, top: 0.6 });
  for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2 + PI / 4; w.box(color, [5, 9, 0.7], [cos(a) * 5.4, 10.5, -sin(a) * 5.4], [0, a, 0], { within: m, glow: 0.4 }); }
  w.ball(0x9fe6ff, 1.5, [0, 35, 4], undefined, { within: m, glow: 1.2 });
  // the tower beside it, with a light on every floor
  for (const x of [-15, -9]) for (const z of [-3, 3]) w.bar(0x5b4a8e, [x, 0, z], [x, 52, z], 0.4, { within: m });
  for (let i = 0; i < 8; i++) { const y = 6 + i * 6.4; for (const z of [-3, 3]) w.bar(0x5b4a8e, [-15, y, z], [-9, y + 6, z], 0.26, { within: m }); w.box(0x4a3c78, [7, 0.5, 7], [-12, y, 0], undefined, { within: m }); w.box(0xffc98a, [1, 0.7, 0.3], [-12, y + 1, 3.6], undefined, { within: m, glow: 1.8 }); }
  for (const y of [22, 38]) w.box(0x5b4a8e, [7, 1, 2], [-6.5, y, 0], undefined, { within: m }); w.ball(0xff4a4a, 0.9, [-12, 54, 0], undefined, { within: m, glow: 2.4, blink: 5 });
  for (const x of [-20, 20]) w.lamp([x, 8, 14], 0xffe2c4, 3.2, 40, m); w.lamp([0, 4, 12], color, 2.4, 30, m);
}

export const jump = {
  night: true,
  css: { night: '#170f33', sun: '#ffcf5e', ink: '#1a1038', panel: '#20164aea', round: '16px' },
  sky: { top: 0x080418, mid: 0x1c1244, low: FAR, moon: [-0.34, 0.36, -0.87], moonSize: 0.16, moonColor: 0xb79adf, stars: 1.6 },
  fog: [FAR, 170, 560],
  light: { sky: 0xb0a0f0, ground: 0x40345e, amount: 1.8, lamp: 0xfff0e2, power: 2.4, from: [-28, 60, -26] },
  shine: { sky: 0x251a52, lamps: [0xffe0c0, 0xb79cff], power: 5, amount: 0.5 },
  floor: { base: '#34295c', line: WHITE, width: 0.34, zone: 0.12, key: 0.44, spot: '#4a3a86', worn: 0.35, under: plates, over: dial },
  wet: { puddles: 0, dry: 0.12, wet: 0.12, ripple: 0.3 },
  wall: { color: 0x2c2250, tint: 0.26, edge: 'team', edgeGlow: 1.3, edgeHeight: 0.3, seam: 0xe2d6ff, seamGlow: 0.7, seamWidth: 0.3, glass: 0.02, posts: 0x4b3d7c, rail: 0x8a78c8 },
  hoop: { frame: 'team', frameGlow: 1.6, inner: 0xf1ebff, innerGlow: 1, rim: 0xff7a22, rimGlow: 0.6, steel: 0x3a2f64 },
  car: { ring: 'team', ringGlow: 1.3, ringAt: 0.7, ringThick: 0.05, under: 'team', underGlow: 0.36, underSize: 8.4, trim: 'team', trimGlow: 1, tyre: 0.7 },
  ball: '#ff8430', ballGlow: 0.24, dot: 0xffffff, sparks: 1.2,
  crowd: true, fans: 0.5, seat: 0x261d48, steel: 0x3a2f64, bloom: 0.45, edge: 0.4,
  skin: { ambient: 0x4c3f86, ground: 0x241a44, moon: 0x5c4c96, moonAt: [-0.4, 0.6, -0.5] },
  build(night, w) {
    const rnd = dice(23), T = night.TEAMS;
    for (const s of [-1, 1]) rocket(w, place(s * 122, -2, s * -26, -s * PI / 2), T[s < 0 ? 0 : 1].color);
    // low sheds and tanks round the pad, and the hills behind them
    for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * PI * 2; if (Math.abs(cos(a)) > 0.9) continue; const d = 135 + rnd() * 34, m = place(cos(a) * d, 0, sin(a) * d, -a - PI / 2); if (i % 3) { const W = 22 + rnd() * 16, H = 10 + rnd() * 9; w.box(0x3d3168, [W, H, 14], [0, H / 2 - 2, 0], undefined, { within: m }); for (let q = 0; q < W / 6 - 1; q++) if (rnd() < 0.6) w.box(rnd() < 0.7 ? 0xffc98a : 0x9fe6ff, [3, 1.6, 0.3], [-W / 2 + 5 + q * 6, H - 5, 7.1], undefined, { within: m, glow: 1 }); } else w.ball(0x5a4a90, 9, [0, 7, 0], undefined, { within: m }).lamp([0, 6, 14], 0xffc98a, 2, 24, m); }
    const back = new World({ ambient: 0x4c3f86, ground: 0x241a44, moon: 0x5c4c96 }); for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2 + 0.2, W = 130 + rnd() * 80, H = 16 + rnd() * 20; back.slab(0x241949, [[-W * 0.7, -6], [W * 0.7, -6], [W * 0.3, H * 0.7], [W * 0.05, H], [-W * 0.35, H * 0.6]], 1, [0, 0, 0], undefined, { glow: 1, within: place(cos(a) * 340, 0, sin(a) * 340, -a - PI / 2) }); } back.mesh(night.scene);
    w.ground(night.scene, [-420, -420, 420, 420], { y: -1.2, step: 30, color: 0x2c2150 });
    w.still(() => { const P = night.perimeter(1.2); let run = 0; for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], d = Math.hypot(bx - ax, bz - az); for (; run < d; run += 9) { const t = run / d, x = ax + (bx - ax) * t, z = az + (bz - az) * t; w.ball(0xffe2b0, 0.42, [x, night.COURT.fillet + 0.5, z], undefined, { glow: 1.8, blink: 2 + round((x + z) / 9 + 99) % 3 }); } run -= d; } }); // lights that run round the lip
  },
};
