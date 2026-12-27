// Slingshot by night: a desert blacktop, one red sign at each end, plain mesas, and tyres that glow like embers.
import { World, place } from './stage.js';
const { PI } = Math, FAR = 0x5c3350; // FAR: the colour the ground and the sky meet in
const EMBER = 0xff7a1e;

// one neon name on a plain dark block, facing +z in the frame m, set to one side so the hoop never covers it
function sign(w, m) {
  const o = { within: m }, h = 4.4, y = 21.5, W = w.text('SLINGSHOT', 0xff3a2c, { h, at: m.clone().multiply(place(0, y, 0)), glow: 2.6, light: 1.6, reach: 20 });
  w.box(0x6a4048, [W + 5, y + h + 3, 8], [0, (y + h + 3) / 2 - 1, -4.6], undefined, o);
  w.neon([[-W / 2, y - 1.3, 0], [W / 2, y - 1.3, 0]], 0x1fd8c8, { r: 0.15, glow: 2.2, light: 1.6, reach: 22, ...o });
}
// flat shapes on the horizon: [angle round the court, how far, width, height, colour]
const MESAS = [[-0.42, 330, 120, 50, 0x24173a], [-0.12, 370, 90, 30, 0x3a2448], [0.4, 350, 150, 40, 0x2b1b40], [1.25, 340, 170, 46, 0x24173a], [1.8, 370, 110, 30, 0x3a2448], [2.75, 340, 130, 48, 0x24173a], [3.3, 370, 100, 28, 0x3a2448], [3.62, 350, 140, 40, 0x2b1b40], [4.5, 345, 170, 44, 0x24173a], [5.15, 370, 100, 28, 0x3a2448]];
function mesas(w) { for (const [a, d, W, H, c] of MESAS) w.slab(c, [[-W * 0.7, -4], [W * 0.7, -4], [W * 0.5, H * 0.45], [W * 0.43, H], [-W * 0.43, H], [-W * 0.5, H * 0.45]], 1, [0, 0, 0], undefined, { glow: 1, within: place(Math.cos(a) * d, 0, Math.sin(a) * d, -a - PI / 2) }); }

export const sling = {
  night: true,
  css: { night: '#0c1128', sun: '#ffa94a', ink: '#1c0f10', panel: '#0c1128e0' },
  sky: { top: 0x050a1c, mid: 0x1a2352, low: FAR, moon: [0, -1, 0], stars: 1 },
  fog: [FAR, 200, 900],
  light: { sky: 0x8fa4e8, ground: 0x3a3558, amount: 1.7, lamp: 0xf2e0d8, power: 2.5 },
  floor: { base: '#1b2b5a', line: '#fff0d2', width: 0.34, zone: 0.24, key: 0.66, spot: '#e8932a', worn: 0.6 },
  wet: { puddles: 0, dry: 0.24, wet: 0.24, ripple: 0.4 }, // no puddles: an even sheen
  wall: { color: 0x1d2440, tint: 0.34, edgeGlow: 1.5, edgeHeight: 0.24, seam: 0xffa53a, seamGlow: 1.9, seamWidth: 0.46, glass: 0, posts: null, rail: null },
  car: { ring: EMBER, ringGlow: 1.7, ringAt: 0.89, ringThick: 0.04, spot: 0xff6a1a, spotGlow: 0.5, spotSize: 3.6, under: EMBER, underGlow: 0.12, tyre: 0.55, trimGlow: 1.2 },
  fans: 0.48, seat: 0x1c2138,
  build(night, w) {
    for (const s of [1, -1]) sign(w, place(s * 91, 0, s * -29, s * -PI / 2));
    w.mesh(night.scene, night); // the signs, mirrored in the floor
    const back = new World(); mesas(back); back.mesh(night.scene);
    w.ground(night.scene, [-700, -700, 700, 700], { y: -0.4, step: 25, color: 0x5a5478 });
  },
};
