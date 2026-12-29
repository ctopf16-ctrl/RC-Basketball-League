// Junkyard's setting: a dark court in a scrapyard, one neon sign, two container stacks and a crane. Kept plain on purpose.
import * as T from '../../vendor/three.min.js';
import { World, place } from '../../shoebox/js/kit.js';
import { puddles } from '../../shoebox/js/render.js';
const { sin, PI, min, max, abs, hypot } = Math;
const NAME = 'REBOUND SALVAGE', FAR = 0x5c3a34; // FAR: the colour everything fades to where the ground meets the sky

// one neon name standing on a plain dark block, facing +z in the frame m. h: how tall the letters are, y: where they stand
function sign(w, m, h, y) { const o = { within: m }, W = w.text(NAME, 0xffa01e, { h, at: m.clone().multiply(place(0, y, 0)), light: 2, reach: 14 }); w.box(0x6e5248, [W + 3, y + 3.3, 9], [0, y / 2 - 2.35, -4.7], undefined, o); w.neon([[-W / 2 - 1.5, y - 0.7, 0], [W / 2 + 1.5, y - 0.7, 0]], 0xff4a24, { light: 3, reach: 20, ...o }); }
// the open ground: wet round the court, then plain, fading into the sky so there is no edge to see
function ground(stage, w, color) {
  const mask = puddles(512, 512, 20, 20), g = mask.image.getContext('2d'), out = w.ground(stage.scene, [-560, -560, 560, 560], { y: -0.3, step: 20, color }), p = out.geometry.attributes.position, c = out.geometry.attributes.color, far = new T.Color(FAR), own = new T.Color(color), q = new T.Color(); g.filter = 'blur(6px)'; g.strokeStyle = '#1c1c1c'; g.lineWidth = 50; g.strokeRect(0, 0, 512, 512); // no puddle is cut off at the rim
  far.r /= own.r; far.g /= own.g; far.b /= own.b; for (let i = 0; i < p.count; i++) { const k = min(1, max(0, hypot(max(0, abs(p.getX(i)) - 160), max(0, -150 - p.getZ(i), p.getZ(i) - 120)) / 300)); q.fromBufferAttribute(c, i).lerp(far, k * k * (3 - 2 * k)); c.setXYZ(i, q.r, q.g, q.b); }
  w.ground(stage.scene, [-160, -150, 160, 120], { color, stage, mask, dry: 0.04 });
}
// flat shapes at the back
function scrap(w, room) {
  for (const [x, z, n, c] of [[-41 - room.x, -46 - room.z, 4, 0], [-26 - room.x, -50 - room.z, 3, 1]]) for (let i = 0; i < n; i++) w.box((i + c) % 2 ? 0x4f7f8a : 0x96584a, [13, 4, 5], [x + (i % 2) * 1.4, 2 + i * 4.1, z]);
  const o = { glow: 1 }, c = 0x35293c, X = -96, Z = -190; w.box(c, [5, 62, 5], [X, 31, Z], undefined, o).box(c, [92, 3.4, 4], [X + 26, 60, Z], undefined, o).box(c, [9, 8, 6], [X - 18, 56, Z], undefined, o).bar(c, [X, 74, Z], [X + 60, 61, Z], 0.5, o).bar(c, [X, 74, Z], [X - 18, 61, Z], 0.5, o).bar(c, [X, 60, Z], [X, 74, Z], 1, o).bar(c, [X + 52, 59, Z], [X + 52, 40, Z], 0.4, o).ball(c, 7, [X + 52, 33, Z], undefined, o); // it holds a ball
}

export const yard = {
  rig: 'stretch',
  name: 'Junkyard',
  teams: [
    { name: 'Bolts', one: 'Bolt', color: 0x2e8dff, css: '#2e8dff', dark: '#123f86', light: '#8fc4ff' },
    { name: 'Rust', one: 'Rust', color: 0xff5a1f, css: '#ff5a1f', dark: '#86290c', light: '#ffab7a' },
  ],
  look: {}, skin: { ambient: 0x3a3650, ground: 0x1c1824, moon: 0x6a5a66 }, light: {},
  sky: { top: 0x080a18, mid: 0x231f3c, low: FAR },
  court: { base: '#34323f', line: '#fff0d2', spot: '#f0b61c' },
  fence: { kerb: 0x68606c, cap: 0xd2cac8, neon: 0xffe01e, step: 0x44404e, lamp: 0xffcf90, bulbs: [0xffc878] },
  ramp: { side: 0x46424e, top: 0x26242e, neon: 0xffe01e, chev: 0xffe9b0 },
  crowd: { shirts: [0xe8703d, 0xf2c84b, 0x3f9ab8, 0xf3ead7, 0x8a8a98, 0x4a7fd0], skin: [0xf0c9a0, 0xc68c5c, 0x8a5836, 0xe2ae80, 0x5c3a26], hair: [0x1c1418, 0x3a2418, 0x8a5a2a, 0xc9a45a] },
  tour: (t, tall, room) => { const a = sin(t * 0.05); return tall ? { at: [14 + a * 8 + room.x, 12, 54 + room.z], look: [29 + a * 2 + room.x, 9, -36 - room.z], fov: 62, dy: 0.12 } : { at: [a * 22, 13 + room.z * 0.4, 58 + room.z + room.x * 0.5], look: [a * 5, 8, -36 - room.z], fov: 45, dy: 0.04 }; }, // room: how much further out things stand on a bigger court
  build(stage, w) {
    const s = stage.scene, { x: rx, z: rz } = stage.room, back = new World(this.skin); sign(w, place(31 + stage.room.sign, 0, -36.5 - rz), 2.5, 12.4); const main = w.mesh(s, stage), twin = stage.mirror.scene.children.at(-1); scrap(back, stage.room); back.mesh(s); ground(stage, w, 0x6e6878);
    // upright phones look along the court, so there the same sign stands behind whichever end is the far one
    const ends = [1, -1].map((x) => { const e = new World(this.skin); sign(e, place(x * (50 + rx), 0, 0, -x * PI / 2), 3.4, 8.3); return [e.mesh(s, stage), stage.mirror.scene.children.at(-1)]; });
    return () => {
      ends.forEach((pair, i) => { for (const o of pair) o.visible = stage.up && stage.swoop < 1 && !!stage.far === !!i; });
      const y = !stage.up && innerHeight < 480 ? (stage.swoop - 1) * 4.7 : 0; main.position.y = y; twin.matrix.elements[13] = -y; // a short screen cuts off what is high, so there it sinks to just above the crowd while you play
    };
  },
};
