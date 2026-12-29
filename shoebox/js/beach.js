// Block Party's setting: a dark court by the sea, one neon sign, two palms and the moon. Kept plain on purpose.
import * as T from '../../vendor/three.min.js';
import { World, place } from './kit.js';
import { puddles } from './render.js';
const { sin, PI, min, max, abs, hypot } = Math;
const NAME = 'BLOCK PARTY', FAR = 0x4a3a78; // FAR: the colour everything fades to where the ground meets the sky

// one neon name standing on a plain dark block, facing +z in the frame m. h: how tall the letters are, y: where they stand
function sign(w, m, h, y) { const o = { within: m }, W = w.text(NAME, 0xff4fa3, { h, at: m.clone().multiply(place(0, y, 0)), light: 2, reach: 14 }); w.box(0x54407e, [W + 3, y + 3.3, 9], [0, y / 2 - 2.35, -4.7], undefined, o); w.neon([[-W / 2 - 1.5, y - 0.7, 0], [W / 2 + 1.5, y - 0.7, 0]], 0x2ff0d4, { light: 3, reach: 20, ...o }); }
// the open ground: wet round the court, then plain, fading into the sky so there is no edge to see
function ground(stage, w, color) {
  const mask = puddles(512, 512, 20, 20), g = mask.image.getContext('2d'), out = w.ground(stage.scene, [-560, -560, 560, 560], { y: -0.3, step: 20, color }), p = out.geometry.attributes.position, c = out.geometry.attributes.color, far = new T.Color(FAR), own = new T.Color(color), q = new T.Color(); g.filter = 'blur(6px)'; g.strokeStyle = '#1c1c1c'; g.lineWidth = 50; g.strokeRect(0, 0, 512, 512); // no puddle is cut off at the rim
  far.r /= own.r; far.g /= own.g; far.b /= own.b; for (let i = 0; i < p.count; i++) { const k = min(1, max(0, hypot(max(0, abs(p.getX(i)) - 160), max(0, -150 - p.getZ(i), p.getZ(i) - 120)) / 300)); q.fromBufferAttribute(c, i).lerp(far, k * k * (3 - 2 * k)); c.setXYZ(i, q.r, q.g, q.b); }
  w.ground(stage.scene, [-160, -150, 160, 120], { color, stage, mask, dry: 0.04 });
}
const MOON = [-0.34, 0.2, -0.92];
// two flat palms
function shore(w, room) {
  const c = 0x0e1334, o = { glow: 1 }; for (const [x, z, h, s] of [[-36 - room.x, -47 - room.z, 17, 1], [-27 - room.x, -50 - room.z, 13, -1]]) { const top = [x + s * 1.8, h, z]; w.bar(c, [x, 0, z], [x + s * 0.5, h * 0.55, z], 0.42, o).bar(c, [x + s * 0.5, h * 0.55, z], top, 0.34, o); for (const [a, l] of [[0.1, 6.4], [0.75, 6], [1.5, 5], [2.3, 5.8], [3.05, 6.4], [-0.55, 5], [3.7, 5]]) w.slab(c, [[0, 0.3], [l * 0.4, 1.1], [l * 0.75, 0.7], [l, -0.9], [l * 0.7, -0.1], [l * 0.4, 0.1]].map(([u, v]) => { const f = Math.cos(a) < 0 ? -1 : 1, q = f > 0 ? a : PI - a; return [f * (u * Math.cos(q) - v * sin(q) * 0.8), u * sin(q) * 0.75 + v]; }), 0.2, top, undefined, o); }
}

export const beach = {
  rig: 'beach',
  name: 'Block Party',
  teams: [
    { name: 'Sharks', one: 'Shark', color: 0x2f9bff, css: '#2f9bff', dark: '#134a8f', light: '#9ed2ff' },
    { name: 'Flamingos', one: 'Flamingo', color: 0xff4fa3, css: '#ff4fa3', dark: '#8a1f58', light: '#ffa8d2' },
  ],
  look: {}, skin: {}, light: {},
  sky: { top: 0x070a26, mid: 0x1d2460, low: FAR, moon: MOON, moonSize: 0.05, moonColor: 0x9484b8 },
  court: { base: '#1c3a56', line: '#fff0dc', spot: '#ec6a92' },
  fence: { kerb: 0x5a5a90, cap: 0xc8c8ec, neon: 0x2ff0d4, step: 0x3c3a66, lamp: 0xffd8c0, bulbs: [0xffd8b0] },
  ramp: { side: 0x373c6a, top: 0x1e2444, neon: 0x2ff0d4, chev: 0xffe6d8 },
  crowd: { shirts: [0xff6f61, 0xffd257, 0x35c9c0, 0xfff4ea, 0xa98bf0, 0x4a8fd8], skin: [0xf0c9a0, 0xc68c5c, 0x8a5836, 0xe2ae80, 0x5c3a26], hair: [0x1c1418, 0x3a2418, 0x8a5a2a, 0xc9a45a] },
  tour: (t, tall, room) => { const a = sin(t * 0.05); return tall ? { at: [14 + a * 8 + room.x, 12, 54 + room.z], look: [29 + a * 2 + room.x, 9, -36 - room.z], fov: 62, dy: 0.12 } : { at: [a * 22, 13 + room.z * 0.4, 58 + room.z + room.x * 0.5], look: [a * 5, 8, -36 - room.z], fov: 45, dy: 0.04 }; }, // room: how much further out things stand on a bigger court
  build(stage, w) {
    const s = stage.scene, { x: rx, z: rz } = stage.room, back = new World(this.skin); sign(w, place(31 + stage.room.sign, 0, -36.5 - rz), 2.9, 12.4); const main = w.mesh(s, stage), twin = stage.mirror.scene.children.at(-1); shore(back, stage.room); back.mesh(s); ground(stage, w, 0x5a70a4);
    // upright phones look along the court, so there the same sign stands behind whichever end is the far one
    const ends = [1, -1].map((x) => { const e = new World(this.skin); sign(e, place(x * (50 + rx), 0, 0, -x * PI / 2), 4, 8.3); return [e.mesh(s, stage), stage.mirror.scene.children.at(-1)]; });
    return () => {
      ends.forEach((pair, i) => { for (const o of pair) o.visible = stage.up && stage.swoop < 1 && !!stage.far === !!i; });
      const y = !stage.up && innerHeight < 480 ? (stage.swoop - 1) * 4.7 : 0; main.position.y = y; twin.matrix.elements[13] = -y; // a short screen cuts off what is high, so there it sinks to just above the crowd while you play
    };
  },
};
