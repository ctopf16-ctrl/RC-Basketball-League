// The setting of Night Court and Block Party: a dark court in the desert, one neon sign and three mesas far away. Kept plain on purpose. Only the name on the sign differs.
import * as T from '../../vendor/three.min.js';
import { World, place } from './kit.js';
import { puddles } from './render.js';
const { sin, PI, min, max, abs, hypot } = Math;
const FAR = 0x5a3350; // FAR: the colour everything fades to where the ground meets the sky

// one neon name standing on a plain dark block, facing +z in the frame m. h: how tall the letters are, y: where they stand
function sign(w, name, m, h, y) { const o = { within: m }, W = w.text(name, 0xff4030, { h, at: m.clone().multiply(place(0, y, 0)), light: 2, reach: 14 }); w.box(0x7a4a50, [W + 3, y + 3.3, 9], [0, y / 2 - 2.35, -4.7], undefined, o); w.neon([[-W / 2 - 1.5, y - 0.7, 0], [W / 2 + 1.5, y - 0.7, 0]], 0x20e0d0, { light: 3, reach: 20, ...o }); }
// the open ground: wet round the court, then plain, fading into the sky so there is no edge to see
function ground(stage, w, color) {
  const mask = puddles(512, 512, 20, 20), g = mask.image.getContext('2d'), out = w.ground(stage.scene, [-560, -560, 560, 560], { y: -0.3, step: 20, color }), p = out.geometry.attributes.position, c = out.geometry.attributes.color, far = new T.Color(FAR), own = new T.Color(color), q = new T.Color(); g.filter = 'blur(6px)'; g.strokeStyle = '#1c1c1c'; g.lineWidth = 50; g.strokeRect(0, 0, 512, 512); // no puddle is cut off at the rim
  far.r /= own.r; far.g /= own.g; far.b /= own.b; for (let i = 0; i < p.count; i++) { const k = min(1, max(0, hypot(max(0, abs(p.getX(i)) - 160), max(0, -150 - p.getZ(i), p.getZ(i) - 120)) / 300)); q.fromBufferAttribute(c, i).lerp(far, k * k * (3 - 2 * k)); c.setXYZ(i, q.r, q.g, q.b); }
  w.ground(stage.scene, [-160, -150, 160, 120], { color, stage, mask, dry: 0.04 });
}
// flat shapes on the horizon
function mesas(w) { for (const [x, z, W, H, c] of [[-150, -330, 74, 50, 0x47305a], [-86, -290, 40, 30, 0x3c2a54], [170, -320, 90, 42, 0x43305a]]) w.slab(c, [[-W * 0.72, -2], [W * 0.72, -2], [W * 0.5, H * 0.45], [W * 0.44, H], [-W * 0.44, H], [-W * 0.5, H * 0.45]], 1, [x, 0, z], undefined, { glow: 1 }); }

export const strip = {
  rig: 'street',
  name: 'Night Court',
  teams: [
    { name: 'Coyotes', one: 'Coyote', color: 0x14d6c4, css: '#14d6c4', dark: '#0b5f66', light: '#8df5e4' },
    { name: 'Rattlers', one: 'Rattler', color: 0xff4338, css: '#ff4338', dark: '#7d1a22', light: '#ff9c7e' },
  ],
  sign: { name: 'RIM SHOT', side: 3.6, end: 5 }, // side, end: how tall the letters are along the side, and behind the ends
  look: {}, skin: {}, light: {},
  sky: { top: 0x050a1c, mid: 0x142350, low: FAR, moon: [0.5, 0.3, 0.8] },
  court: { base: '#262f4d', line: '#fff0d2', spot: '#e8932a' },
  fence: { kerb: 0x5a6080, cap: 0xc8cde0, neon: 0xffa53a, step: 0x3a3f58, lamp: 0xffd8a0, bulbs: [0xffd58a] },
  ramp: { side: 0x39405e, top: 0x20263c, neon: 0xffa53a, chev: 0xffe2b0 },
  crowd: { shirts: [0xe8553d, 0xf2b84b, 0x3fb8a9, 0xf3ead7, 0x7a6fd0, 0x4a7fd0], skin: [0xf0c9a0, 0xc68c5c, 0x8a5836, 0xe2ae80, 0x5c3a26], hair: [0x1c1418, 0x3a2418, 0x8a5a2a, 0xc9a45a] },
  tour: (t, tall, room) => { const a = sin(t * 0.05); return tall ? { at: [14 + a * 8 + room.x, 12, 54 + room.z], look: [29 + a * 2 + room.x, 9, -36 - room.z], fov: 62, dy: 0.12 } : { at: [a * 22, 13 + room.z * 0.4, 58 + room.z + room.x * 0.5], look: [a * 5, 8, -36 - room.z], fov: 45, dy: 0.04 }; }, // room: how much further out things stand on a bigger court
  build(stage, w) {
    const s = stage.scene, { x: rx, z: rz } = stage.room, back = new World(this.skin); sign(w, this.sign.name, place(31 + stage.room.sign, 0, -36.5 - rz), this.sign.side, 12.4); const main = w.mesh(s, stage), twin = stage.mirror.scene.children.at(-1); mesas(back); back.mesh(s); ground(stage, w, 0x6b7396);
    // upright phones look along the court, so there the same sign stands behind whichever end is the far one
    const ends = [1, -1].map((x) => { const e = new World(this.skin); sign(e, this.sign.name, place(x * (50 + rx), 0, 0, -x * PI / 2), this.sign.end, 8.3); return [e.mesh(s, stage), stage.mirror.scene.children.at(-1)]; });
    return () => {
      ends.forEach((pair, i) => { for (const o of pair) o.visible = stage.up && stage.swoop < 1 && !!stage.far === !!i; });
      const y = !stage.up && innerHeight < 480 ? (stage.swoop - 1) * 4.7 : 0; main.position.y = y; twin.matrix.elements[13] = -y; // a short screen cuts off what is high, so there it sinks to just above the crowd while you play
    };
  },
};
// Block Party: the same place under its own name. A longer name, so smaller letters
export const party = { ...strip, name: 'Block Party', sign: { name: 'BLOCK PARTY', side: 2.9, end: 4 } };
