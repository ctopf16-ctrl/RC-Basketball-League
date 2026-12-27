// Junkyard's setting: a scrapyard after dark.
import * as T from '../../vendor/three.min.js';
import { cv, tex, rnd, jit } from '../../shoebox/js/stage.js';
import { World, place, hot } from '../../shoebox/js/kit.js';
import { puddles } from '../../shoebox/js/render.js';
import { truck } from './truck.js';
const { sin, cos, PI } = Math;
export const yard = {
  car: truck,
  name: 'Junkyard',
  teams: [
    { name: 'Bolts', one: 'Bolt', color: 0x2e8dff, css: '#2e8dff', dark: '#123f86', light: '#8fc4ff' },
    { name: 'Rust', one: 'Rust', color: 0xff5a1f, css: '#ff5a1f', dark: '#86290c', light: '#ffab7a' },
  ],
  look: {}, skin: {}, light: {},
  sky: { top: 0x050a1c, mid: 0x142350, low: 0x5a3350 },
  court: { base: '#262f4d', line: '#fff0d2', spot: '#e8932a' },
  fence: { kerb: 0x5a6080, cap: 0xc8cde0, neon: 0xffa53a, step: 0x3a3f58, lamp: 0xffd8a0, bulbs: [0xffd58a] },
  ramp: { side: 0x39405e, top: 0x20263c, neon: 0xffa53a, chev: 0xffe2b0 },
  crowd: { shirts: [0xe8553d, 0xf2b84b, 0x3fb8a9, 0xf3ead7, 0x7a6fd0, 0x4a7fd0], skin: [0xf0c9a0, 0xc68c5c, 0x8a5836, 0xe2ae80, 0x5c3a26], hair: [0x1c1418, 0x3a2418, 0x8a5a2a, 0xc9a45a] },
  tour: (t, tall) => ({ at: [sin(t * 0.06) * 50 - 10, 15, 64], look: [0, 8, -20], fov: tall ? 62 : 44 }),
  build(stage, w) {
    w.box(0x7a4a50, [24, 14, 14], [-14, 7, -58]); w.text('REBOUND SALVAGE', 0xff4030, { h: 4, at: place(-14, 15, -52) }); w.neon([[-26, 14, -50.8], [-2, 14, -50.8]], 0x20e0d0, { light: 3, reach: 20 }); w.mesh(stage.scene, stage);
    w.ground(stage.scene, [-160, -150, 160, 120], { color: 0x6b7396, stage, mask: puddles(512, 512, 20, 20) }); return () => {};
  },
};
