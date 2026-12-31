// Long Shot at night: a worn city court between low brick blocks, with a few windows lit, one neon sign and a string of warm bulbs.
import { T, World, place, hot, dice } from './stage.js';
const { PI, cos, sin, hypot, round } = Math;
const NAME = 'LONG SHOT', LIT = [0xffc36a, 0xffd99a, 0xffb050, 0x6fd0c4], BRICK = [0x7a4238, 0x614046, 0x84503f, 0x54465a];

// A block of flats facing +z in the frame m. floors and cols: its windows; lit: how many of them have somebody home
function block(w, rnd, m, W, H, color, { lit = 0.2, tower = null, D = 16 } = {}) {
  const o = { within: m }; w.box(color, [W, H, D], [0, H / 2 - 1, -D / 2], undefined, { ...o, shade: 0.45 }).box(0x6b5a58, [W + 1, 0.8, D + 1], [0, H - 0.8, -D / 2], undefined, o);
  const cols = round(W / 5.4), first = 13.5; for (let y = first; y < H - 4; y += 6.2) for (let i = 0; i < cols; i++) { const x = (i + 0.5 - cols / 2) * W / cols, on = rnd() < lit; w.box(on ? LIT[(rnd() * rnd() * 4) | 0] : 0x141826, [2.1, 3.1, 0.3], [x, y + 1.5, 0.05], undefined, { ...o, glow: on ? 0.75 + rnd() * 0.3 : 0 }); if (on) w.box(0x1c1a22, [0.16, 3.1, 0.2], [x, y + 1.5, 0.25], undefined, o); w.box(0x7a6662, [2.7, 0.3, 0.6], [x, y - 0.3, 0.1], undefined, o); }
  for (const x of [-0.28, 0.28]) w.lamp([x * W, 12, 9], 0xffb878, 0.9, 24, m); // street lamps on the brick
  if (tower !== null) { w.lamp([tower, H + 7, 6], 0xffb878, 1.1, 16, m); const t = { within: m.clone().multiply(place(tower, H - 0.6, -D / 2)) }; for (const x of [-1, 1]) for (const z of [-1, 1]) w.bar(0x2a2428, [x * 2.3, 0, z * 2.3], [x * 1.9, 5, z * 1.9], 0.22, t); w.can(0x6b4632, 3.2, 6, [0, 8, 0], undefined, { ...t, sides: 12 }).can(0x3a2a2a, 3.6, 2.2, [0, 12.1, 0], undefined, { ...t, sides: 12, top: 0.08 }); }
}

export const roof = {
  night: true,
  css: { night: '#0d0f1c', sun: '#ffc36a', ink: '#17120c', panel: '#1c1f2dea', round: '10px' },
  sky: { top: 0x060a1e, mid: 0x15224e, low: 0x3d3458, moon: [0.2, -0.95, 0.2], moonSize: 0.02, moonColor: 0x05060c, stars: 0.8 },
  fog: [0x322c4a, 140, 460],
  light: { sky: 0x8c96c8, ground: 0x343244, amount: 1.7, lamp: 0xffe6c8, power: 2.3 },
  shine: { sky: 0x181c34, lamps: [0xffc890, 0x8fb8ff], power: 5, amount: 0.5 },
  floor: {
    base: '#2a2d38', line: '#cfc2a8', zone: 0.1, key: 0.34, spot: '#33343c', worn: 1.6,
    under(g, { L, W, rnd, TEAMS }) { // patches of newer and older tar, and a little coloured light from the street
      for (let i = 0; i < 26; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(12,13,20,.22)' : 'rgba(120,118,128,.07)'; g.fillRect((rnd() * 2 - 1) * L, (rnd() * 2 - 1) * W, 6 + rnd() * 22, 4 + rnd() * 10); }
      for (const [x, z, r, c] of [[-30, -38, 46, '255,150,70'], [34, 40, 40, '60,190,180'], [6, -30, 34, '150,70,190']]) { const q = g.createRadialGradient(x, z, 0, x, z, r); q.addColorStop(0, `rgba(${c},.13)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(-L, -W, L * 2, W * 2); }
    },
    over(g, { L, W, rnd }) { // the paint has worn away in places
      for (let i = 0; i < 15000; i++) { const s = 0.05 + rnd() * 0.22; g.fillStyle = `rgba(38,39,46,${0.25 + rnd() * 0.5})`; g.fillRect((rnd() * 2 - 1) * L, (rnd() * 2 - 1) * W, s, s * (0.5 + rnd())); }
      g.strokeStyle = 'rgba(8,9,14,.55)'; for (let i = 0; i < 8; i++) { let x = (rnd() * 2 - 1) * L, z = (rnd() * 2 - 1) * W, a = rnd() * 7; g.lineWidth = 0.1 + rnd() * 0.12; g.beginPath(); g.moveTo(x, z); for (let j = 0; j < 10; j++) { a += (rnd() - 0.5) * 1.3; x += cos(a) * 1.7; z += sin(a) * 1.7; g.lineTo(x, z); } g.stroke(); }
    },
  },
  wet: { puddles: 16, size: 50, dry: 0.08, wet: 0.5 },
  wall: { color: 0x25252e, tint: 0.2, edge: 'team', edgeGlow: 1.5, edgeHeight: 0.24, seam: null, glass: 0.02, posts: 0x3a3d4c, rail: null },
  hoop: { frame: 'team', frameGlow: 2, inner: 0xfff0d6, innerGlow: 1.2, steel: 0x34363f },
  car: { ring: 'team', ringGlow: 1.5, ringAt: 0.6, ringThick: 0.032, under: 'team', underGlow: 0.34, underSize: 8.4, tyre: 0.75 },
  hit: 0x2ffbe0, // the circle where a shot is going to hit the wall: the blue-green of the neon sign
  crowd: true, fans: 0.4, seat: 0x1d1e28, steel: 0x34363f,
  skin: { ambient: 0x4a4e78, ground: 0x2a2430, moon: 0x3c4a78, moonAt: [-0.3, 0.7, 0.4] },
  build(night, w) {
    const rnd = dice(41), at = (x, z, turn = 0) => place(x, 0, z, Math.atan2(-x, -z) + turn); // facing the middle
    w.ground(night.scene, [-420, -420, 420, 420], { y: -1.2, step: 30, color: 0x1a1b24 });
    for (const s of [-1, 1]) { // the same street at both ends, so there is always a sign ahead of you
      const face = place(s * 112, 0, 0, -s * PI / 2), over = (x) => face.clone().multiply(place(x, 0, 0));
      block(w, rnd, over(-19), 46, 25, BRICK[0], { lit: 0.2 }); block(w, rnd, over(26), 26, 32, BRICK[1], { tower: 5 }); block(w, rnd, over(-60), 24, 30, BRICK[2]);
      const m = face.clone().multiply(place(-19, 27.4, -1)), W = w.text(NAME, 0xff5a3c, { h: 6, at: m, r: 0.3, glow: 2.6, light: 1.6, reach: 22 });
      w.neon([[-W / 2 - 1, -1.2, 0], [W / 2 + 1, -1.2, 0]], 0x20d8c8, { r: 0.16, glow: 2.4, within: m }); for (const x of [-W / 2, -W / 6, W / 6, W / 2]) w.bar(0x2a2830, [x, -3.4, -0.6], [x, 6, -0.6], 0.16, { within: m });
    }
    for (const [x, z, W, H, c, o] of [[-62, -104, 30, 27, 2, {}], [-14, -112, 34, 34, 3, { tower: -8 }], [44, -104, 28, 24, 0, {}], [62, 104, 30, 27, 1, {}], [14, 112, 34, 34, 2, { tower: 8 }], [-44, 104, 28, 24, 3, {}]]) block(w, rnd, at(x, z), W, H, BRICK[c], o);
    // one string of bulbs, all the way round the top of the glass
    const ring = night.perimeter(4), pts = []; let last = null; const L = night.COURT.halfL - night.COURT.corner; for (const [x, z] of ring) { if (last && last[1] === z && Math.abs(x - last[0]) > 20) for (let i = 1; i < 9; i++) pts.push([last[0] + (x - last[0]) * i / 9, z]); else if (last && last[0] === x && Math.abs(z - last[1]) > 20) for (let i = 1; i < 4; i++) pts.push([x, last[1] + (z - last[1]) * i / 4]); pts.push([x, z]); last = [x, z]; }
    w.still(() => { for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], d = hypot(b[0] - a[0], b[1] - a[1]); if (d > 0.5) w.bulbs([a[0], 22.6, a[1]], [b[0], 22.6, b[1]], { n: round(d / 2.6), sag: 0.8, colors: [0xffc878], r: 0.17, glow: 2.2, light: 0 }); } });
  },
};
