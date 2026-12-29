// High Rise's setting: the top floor of a tower that is still going up, at night, drawn like Flip Shot's arcade. A smooth slate deck with fat white lines and block letters,
// flat colours, a crane, bare steel and the lit windows of the city below. It used to be a scrapyard called Junkyard, and the address still is.
import * as T from '../../vendor/three.min.js';
import { BOX, HOOP } from '../../shoebox/js/config.js';
import { HOOPS, HILLS, WALLS, FLOOR } from '../../shoebox/js/sim.js';
import { Night, art, shrink, strokes } from '../../shoebox/js/render.js';
import { cv, tex, mat } from '../../shoebox/js/stage.js';
import { World, place, hot } from '../../shoebox/js/kit.js';
const { sin, cos, PI, abs, min, max, floor, hypot, atan2 } = Math; let L = BOX.halfL, W = BOX.halfW, S = 24; // the court being drawn, and how many dots of paint go into one unit
const FAR = 0x3d2a6a, AMBER = 0xffb52e, WHITE = 0xf3f4ff, SLATE = '#383e66'; // FAR: the colour everything fades to at the bottom of the sky
const dice = (r) => () => (r = (r * 16807) % 2147483647) / 2147483647; // the same "random" numbers every time

// block letters, 5 wide and 7 high, and the double arrow in the middle: up you go
const LETTER = { H: '10001 10001 10001 11111 10001 10001 10001', I: '11111 00100 00100 00100 00100 00100 11111', G: '11111 10001 10000 10111 10001 10001 11111', R: '11111 10001 10001 11111 10010 10010 10001', S: '11111 10000 10000 11111 00001 00001 11111', E: '11111 10000 10000 11110 10000 10000 11111', '^': '00100 01110 11011 10001 00100 01110 11011 10001' };
const blocks = (ch, f) => LETTER[ch].split(' ').forEach((row, j) => [...row].forEach((c, i) => { if (c === '1') f(i, j); }));

// ── the deck ──
function deck(teams, turn) { // turn: which way the letters stand, as each way of holding the phone looks from another side
  const w = L * 2 * S, h = W * 2 * S, [c, g] = cv(w, h), rnd = dice(41); g.fillStyle = SLATE; g.fillRect(0, 0, w, h); g.translate(w / 2, h / 2); g.scale(S, S);
  const PAINT = ['47,53,91', '64,63,112', '100,67,79']; for (let i = 0; i < 20; i++) { // wide soft patches of darker blue, purple and a little rust
    const kind = i % 6 ? i % 2 : 2, r = 6 + rnd() * 12, q = g.createRadialGradient(0, 0, 0, 0, 0, r); for (const [at, a] of [[0, 1], [0.35, 0.7], [0.7, 0.2], [1, 0]]) q.addColorStop(at, `rgba(${PAINT[kind]},${a * (kind === 2 ? 0.35 : 0.75)})`);
    g.save(); g.translate((rnd() * 2 - 1) * L, (rnd() * 2 - 1) * W); g.scale(1.7, 1); g.fillStyle = q; g.fillRect(-r, -r, r * 2, r * 2); g.restore();
  }
  if (WALLS.length) { strokes(g, FLOOR, true); g.clip(); } const at = (i, f) => { const h = HOOPS[1 - i]; g.save(); g.translate(h.x, h.z); g.rotate(atan2(h.nz, h.nx)); f(h.back - h.x * h.nx - h.z * h.nz + 1.6); g.restore(); }, KEY = -13.6; // at: draw round a team's own hoop, as if the middle of the ring was 0 and the wall behind it at +x
  const line = (f, wide = 0.55) => { g.lineWidth = wide; g.strokeStyle = '#f3f4ff'; g.beginPath(); f(); g.stroke(); }, disc = (x, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, 0, r, 0, 7); g.fill(); };
  teams.forEach((t, i) => at(i, (wall) => { g.globalAlpha = 0.13; disc(0, HOOP.three, t.css); g.globalAlpha = 0.62; g.fillStyle = t.css; g.fillRect(KEY, -7.5, wall - KEY, 15); g.globalAlpha = 1; })); art(g, rise.court, teams);
  g.save(); g.rotate(turn); for (const [c, o] of [['#2a2f57', 0.45], ['#7480c9', 0]]) { g.fillStyle = c; ['HIGH', 'RISE'].forEach((word, k) => [...word].forEach((ch, n) => blocks(ch, (i, j) => g.fillRect(-13.23 + n * 6.9 + i * 1.15 + o, (k ? 8.9 : -17) + j * 1.15 + o, 1.17, 1.17)))); } g.restore();
  teams.forEach((t, i) => at(i, (wall) => { line(() => { g.moveTo(wall, -7.5); g.lineTo(KEY, -7.5); g.lineTo(KEY, 7.5); g.lineTo(wall, 7.5); }); line(() => g.arc(0, 0, HOOP.three, 0, 7)); line(() => g.arc(KEY, 0, 5.4, PI / 2, PI * 1.5)); line(() => g.arc(0, 0, HOOP.R, 0, 7), 0.5); }));
  { const { ux, uz } = HOOPS[0], r = L + W; line(() => { g.moveTo(uz * r, -ux * r); g.lineTo(-uz * r, ux * r); }); } line(() => strokes(g, shrink(FLOOR, 0.35), true)); disc(0, 7.1, '#f3f4ff'); disc(0, 6.5, '#2a3fb8');
  g.rotate(turn); for (const [c, o] of [['#1b2a86', 0.4], ['#ffd23e', 0]]) { g.fillStyle = c; blocks('^', (i, j) => g.fillRect(-2.75 + i * 1.1 + o, -4.6 + j * 1.1 + o, 1.12, 1.12)); } return tex(c);
}

// ── what stands around it ──
const CUBE = new T.BoxGeometry(1, 1, 1), cube = (w, c, size, at, turn, o) => w.put(CUBE, c, size, at, turn, o); // a box in one piece, for big plain things
// the name in lit blocks on two posts, facing +z in the frame m. k: the size of one block, y: where the letters stand
function sign(w, m, k, y) {
  const o = { within: m }, wide = 9 * 6 * k; w.box(0x20244f, [wide + 3 * k, 10 * k, 1], [0, y + 3.5 * k, -1.1], undefined, o); for (const q of [-0.5, 4.5 + 4]) w.box(AMBER, [wide + 3 * k, 0.6 * k, 1.1], [0, y - k + q * k, -1.05], undefined, { ...o, glow: 0.9 });
  for (const [c, d, z, glow] of [[0x2a3fb8, 0.45 * k, -0.45, 1], [0xffd23e, 0, 0, 1.25]]) [...'HIGH RISE'].forEach((ch, n) => { if (ch !== ' ') blocks(ch, (i, j) => cube(w, c, [k, k, 0.3], [(n * 6 + i - 26) * k + d, y + (6.5 - j) * k - d, z], undefined, { ...o, glow })); });
  for (const x of [-0.38, 0.38]) { w.box(0x565c94, [1, y, 1], [x * wide, y / 2 - 0.5, -1.6], undefined, o); w.lamp([x * wide, y + 3 * k, 5], 0xffd23e, 1.2, 16, m); }
}
// lattice: four legs with a zigzag up two faces, from a to b along one axis
function lattice(w, c, x, z, lo, hi, r) { const o = { glow: 0.85 }; for (const a of [-1, 1]) for (const b of [-1, 1]) w.box(c, [0.5, hi - lo, 0.5], [x + a * r, (lo + hi) / 2, z + b * r], undefined, o); for (let y = lo, i = 0; y < hi - 1; y += r * 2, i++) for (const b of [-1, 1]) { const s = i % 2 ? 1 : -1; w.bar(c, [x - s * r, y, z + b * r], [x + s * r, min(hi, y + r * 2), z + b * r], 0.18, o); } }
function crane(w) { // it holds up a ball
  const X = -47, Z = -58, top = 47, c = 0xd98c1c, o = { glow: 0.85 }; lattice(w, c, X, Z, -8, top, 1.7); w.box(0x2a2f5e, [5.4, 4, 5.4], [X, top + 1, Z], undefined, o).box(0x6fe0e8, [0.4, 1.8, 3.6], [X + 2.8, top + 1.2, Z], undefined, { glow: 0.9 });
  const Y = top + 3.6, E = X + 62; for (const y of [0, 3]) w.box(c, [y ? 60 : 80, 0.6, 0.6], [y ? X + 28 : X + 22, Y + y, Z], undefined, o); for (let x = X - 2; x < E - 6; x += 5) w.bar(c, [x, Y, Z], [x + 2.5, Y + 3, Z], 0.2, o).bar(c, [x + 2.5, Y + 3, Z], [x + 5, Y, Z], 0.2, o); w.box(0x4a4478, [7, 6, 4], [X - 15, Y - 2.4, Z], undefined, o); w.bar(c, [X, Y + 10, Z], [X + 40, Y + 3, Z], 0.25, o).bar(c, [X, Y + 10, Z], [X - 17, Y, Z], 0.25, o).box(c, [0.8, 11, 0.8], [X, Y + 5, Z], undefined, o); w.box(0xff3324, [1, 1, 1], [X, Y + 11, Z], undefined, { glow: 2, blink: 5 }).box(0xff3324, [1, 1, 1], [E - 2, Y + 1, Z], undefined, { glow: 2, blink: 5 });
  w.bar(0xb9bff0, [X + 34, Y, Z], [X + 34, 38, Z], 0.14, o).put(new T.IcosahedronGeometry(4.6, 3), 0xd9701f, undefined, [X + 34, 33.4, Z], undefined, { glow: 1 }).ring(0x2a1410, 4.62, 0.2, [X + 34, 33.4, Z], undefined, { shade: 0 }).ring(0x2a1410, 4.62, 0.2, [X + 34, 33.4, Z], [0, PI / 2, 0], { shade: 0 });
}
function steel(w) { // the start of the next floor
  const c = 0x8f5bd0, o = { shade: 0.25 }, X = [-35, -24, -13], Z = [-41.5, -48.5], H = [16, 11]; for (const [i, x] of X.entries()) for (const [j, z] of Z.entries()) { const h = H[j] - (i === 2 ? 6 : 0); w.box(c, [0.9, h, 0.9], [x, h / 2, z], undefined, o).box(0xb98af0, [1.5, 0.35, 1.5], [x, h, z], undefined, o); }
  w.box(c, [12, 0.9, 0.9], [-29.5, 10, Z[0]], undefined, o).box(c, [12, 0.9, 0.9], [-29.5, 9.6, Z[1]], undefined, o).box(c, [12, 0.9, 0.9], [-18.5, 5, Z[0]], undefined, o).box(c, [0.9, 0.9, 8], [X[0], 10, -45], undefined, o).box(c, [0.9, 0.9, 8], [X[1], 10, -45], undefined, o);
  for (let i = 0; i < 4; i++) w.box(0xd98a4a, [9 - i % 2, 0.6, 3.4], [-5 + (i % 2) * 0.6, 0.4 + i * 0.75, -44], [0, i % 2 ? 0.05 : 0, 0]); // planks
}
function city(w) { // blocky roofs all round, most of them lower than this one, with a window lit here and there. The further off, the closer to the colour of the sky
  const rnd = dice(17), far = new T.Color(FAR), q = new T.Color(), at = (c, k) => q.set(c).lerp(far, k).getHex(); let n = 0; for (const [R, count, lo, hi] of [[102, 20, -44, -14], [150, 24, -34, 4], [215, 26, -16, 34], [290, 24, 0, 52]]) for (let i = 0; i < count; i++) {
    const a = (i + rnd() * 0.6 + (R % 7) / 9) / count * PI * 2, d = R + rnd() * 24, x = cos(a) * d * 1.12, z = sin(a) * d, W = 20 + floor(rnd() * 4) * 6, D = 18 + floor(rnd() * 3) * 5, top = lo + floor(rnd() * 5) / 4 * (hi - lo), k = min(0.6, R / 520), t = [0, floor(rnd() * 2) * PI / 2, 0], u = t[1] ? [D, W] : [W, D]; n++;
    cube(w, at([0x34387c, 0x43347a, 0x2c3272][n % 3], k), [W, top + 110, D], [x, top / 2 - 55, z], t, { glow: 0.8 }); cube(w, at([0x4a50a0, 0x5a4798, 0x3f4793][n % 3], k), [W - 2, 0.6, D - 2], [x, top + 0.1, z], t, { glow: 0.8 }); if (n % 3 === 0) cube(w, at(0x7a4a72, k), [5, 6, 5], [x + 3, top + 3, z - 2], t, { glow: 0.8 });
    const [ux, uz] = u; for (let y = top - 4.5; y > max(top - 42, -70); y -= 7.5) for (let c = -1; c <= 1; c++) { const on = () => (rnd() < 0.72 ? 0xffc95a : 0x6fe0e8); if (rnd() < 0.42) cube(w, at(on(), k * 0.5), [2.8, 2.8, 0.4], [x + c * ux * 0.3, y, z - Math.sign(z) * ux ** 0 * (uz / 2 + 0.1)], undefined, { glow: 0.85 }); if (rnd() < 0.42) cube(w, at(on(), k * 0.5), [0.4, 2.8, 2.8], [x - Math.sign(x) * (ux / 2 + 0.1), y, z + c * uz * 0.3], undefined, { glow: 0.85 }); }
  }
}

export const rise = {
  rig: 'stretch',
  name: 'High Rise',
  teams: [
    { name: 'Cranes', one: 'Crane', color: 0x1fc8ff, css: '#1fc8ff', dark: '#125a8f', light: '#a5e9ff' },
    { name: 'Towers', one: 'Tower', color: 0xff5a4a, css: '#ff5a4a', dark: '#8c2430', light: '#ffb0a4' },
  ],
  look: { bits: [0xffd23e, WHITE, 0x7d84c4] }, skin: { ambient: 0x5a5ca8, ground: 0x24244f, moon: 0x7a78c8 },
  light: { sky: 0xb4bcff, ground: 0x4a4478, amount: 2, lamp: 0xfff0dc, power: 2.6 },
  sky: { top: 0x0a0d2a, mid: 0x1a1c50, low: FAR, moon: [0.42, 0.24, -0.86], moonSize: 0.06, moonColor: 0xd9d4ff, stars: 1.2 },
  hoop: { frame: WHITE, frameGlow: 0.95, inner: 'team', innerGlow: 1.1, pole: 0x565c94, base: 0x2a2f5e },
  court: { base: SLATE, line: '#f3f4ff', spot: '#ffb52e' }, fence: { kerb: 0x2a2f5e },
  ramp: { side: AMBER, top: 0x262b5c, neon: AMBER, chev: WHITE, glow: 1 },
  tour: (t, tall, room) => { const a = sin(t * 0.05); return tall ? { at: [14 + a * 8 + room.x, 12, 54 + room.z], look: [29 + a * 2 + room.x, 9, -36 - room.z], fov: 62, dy: 0.12 } : { at: [a * 22, 13 + room.z * 0.4, 58 + room.z + room.x * 0.5], look: [a * 5, 8, -36 - room.z], fov: 45, dy: 0.04 }; }, // room: how much further out things stand on a bigger court
  build(stage, w) {
    const s = stage.scene, { x: rx, z: rz } = stage.room, back = new World(this.skin), site = new World(this.skin); sign(w, place(27 + stage.room.sign, 0, -37 - rz), 0.62, 11.4); const main = w.mesh(s); crane(site); steel(site); site.mesh(s).position.set(-rx, 0, -rz); city(back);
    cube(back, 0x272b58, [128 + 2 * rx, 3, 88 + 2 * rz], [0, -1.62, -6], undefined, { glow: 1 }); cube(back, 0x1f2249, [120 + 2 * rx, 90, 80 + 2 * rz], [0, -48, -6], undefined, { glow: 1 }); // the floor it all stands on, and the tower under it
    for (const [x, z, a, b] of [[0, -49.6 - rz, 127 + 2 * rx, 0.8], [0, 37.6 + rz, 127 + 2 * rx, 0.8], [-63.6 - rx, -6, 0.8, 87 + 2 * rz], [63.6 + rx, -6, 0.8, 87 + 2 * rz]]) cube(back, AMBER, [a, 0.12, b], [x, -0.06, z], undefined, { glow: 0.85 }); // a painted line along the edge
    for (const z of [-49 - rz, 37 + rz]) { for (let i = -6; i <= 6; i++) back.box(0x8d94d8, [0.3, 3, 0.3], [i * (10 + rx / 6), 1.4, z]); for (const y of [1.6, 2.9]) back.box(0x8d94d8, [120 + 2 * rx, 0.16, 0.16], [0, y, z]); } back.mesh(s);
    // upright phones look along the court, so there the same sign stands behind whichever end is the far one
    const ends = [1, -1].map((x) => { const e = new World(this.skin); sign(e, place(x * (50 + rx), 0, 0, -x * PI / 2), 0.78, 7.6); return e.mesh(s); });
    return () => {
      ends.forEach((o, i) => { o.visible = stage.up && stage.swoop < 1 && !!stage.far === !!i; });
      main.position.y = !stage.up && innerHeight < 480 ? (stage.swoop - 1) * 4.7 : 0; // a short screen cuts off what is high, so there it sinks to just above the crowd while you play
    };
  },
};

// Night Court's stage with a dry painted deck, a low wall with a coloured edge and no fence
export class Rise extends Night {
  get setting() { return rise; }
  build() { L = BOX.halfL; W = BOX.halfW; S = min(24, 1050 / L); super.build(); }
  lights() { const lamp = super.lights(); this.mirror.on = false; this.glow.gain = 0.25; this.glow.out.uniforms.edge.value = 0.3; return lamp; } // a dry floor has nothing to mirror
  floor() { const m = this.slab = mat(0xffffff, null, { roughness: 0.8 }); for (const t of Object.values(this.decks || {})) t.dispose(); this.decks = {}; this.sheet(m); if (HILLS.length) this.hill(m); }
  resize() { super.resize(); this.boxes[1].children.forEach((g, i) => { g.visible = !!this.far === !!i; }); const turn = this.up ? (this.far ? -PI / 2 : PI / 2) : 0, m = this.slab, had = !!m.map; m.map = this.decks[turn] ||= deck(this.teams, turn); if (!had) m.needsUpdate = true; }
  box(up) { const O = new T.Group(); this.scene.add(O); O.add(this.ring(up, 1)); if (up) O.add(this.ring(up, -1)); O.userData.fans = []; return O; } // up = portrait, where the court runs away from you. The second team sees it turned round, so there it has a ring with the colours the other way round
  ring(up, s) {
    const G = new T.Group(), w = new World(rise.skin), rnd = dice(up ? 23 : 29), low = 2.2, tall = up ? 11 : 9.5, A = this.teams.map((t) => t.color), pick = (a) => a[(rnd() * a.length) | 0];
    const wall = (len, x, z, ry, h, sides, crowd) => { // local x runs along it, local z points out of the court. sides: whose colours its two halves have
      const o = { within: place(x, 0, z, ry) }; w.box(0x2a2f5e, [len + 1.6, low, 1.1], [0, low / 2 - 0.05, 0.57], undefined, o); w.box(WHITE, [len, 0.4, 0.12], [0, 0.2, -0.02], undefined, { ...o, glow: 0.85 });
      sides.forEach((t, i) => w.box(A[t], [len / 2 + 0.8, 0.55, 1.3], [(i ? 1 : -1) * (len / 4 + 0.4), low + 0.2, 0.57], undefined, { ...o, glow: 1.05 })); if (h <= low) return;
      for (let i = 0, n = Math.round(len / 10); i <= n; i++) w.box(0x565c94, [0.26, h - low, 0.26], [-len / 2 + i * len / n, (h + low) / 2, 0.57], undefined, o); for (const y of [h, (h + low) / 2]) w.box(0x7d84c4, [len, 0.16, 0.16], [0, y, 0.57], undefined, o); if (!crowd) return;
      const n = Math.round(len / 2.5); for (let r = 0; r < 2; r++) { w.box(0x2c3164, [len, 1.6 + r * 2.2, 3], [0, (1.6 + r * 2.2) / 2, 2.8 + r * 3], undefined, o); w.box(0x4a50a0, [len, 0.2, 0.3], [0, 1.65 + r * 2.2, 1.4 + r * 3], undefined, o); }
      for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { if (rnd() < 0.12) continue; const a = -len / 2 + (i + 0.5 + (r ? 0.5 : 0) + (rnd() - 0.5) * 0.4) * len / n, t = sides[a > 0 ? 1 : 0]; if (abs(a) > len / 2 - 0.6) continue; w.person(o.within.clone().multiply(place(a, 1.6 + r * 2.2, 2.6 + r * 3, PI + (rnd() - 0.5) * 0.5, 0, 0.95 + rnd() * 0.2)), { shirt: pick([A[t], A[t], 0xd8d6ff, 0x8a7ad8]), skin: pick([0xf0c9a0, 0xc68c5c, 0x8a5836, 0xe2ae80]), hair: pick([0x1c1430, 0x3a2438, 0x8a5a4a]), legs: 0x232a5a, hat: rnd() < 0.3 ? 0xffc21f : null, pose: floor(rnd() * 4), hop: 0.2 + rnd() * 6 }); } // some came straight from work, in their hard hats
      for (let i = 0; i < 6; i++) w.lamp([-len / 2 + (i + 0.5) * len / 6, 9, -3], 0xfff0dc, 1.3, 16, o.within);
    };
    FLOOR.forEach((p, i) => { // one wall along each edge of the floor. The one furthest from you is high and has the crowd
      const q = FLOOR[(i + 1) % FLOOR.length], dx = q[0] - p[0], dz = q[1] - p[1], len = hypot(dx, dz), x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2, ry = atan2(dz, -dx), away = (up ? dz : dx) / len, end = (k) => (((x + cos(ry) * k * len) * HOOPS[0].ux + (z - sin(ry) * k * len) * HOOPS[0].uz) * s > 0 ? 1 : 0);
      wall(len, x, z, ry, away > 0.01 ? tall : low, [end(-0.25), end(0.25)], away > 0.99);
    }); w.mesh(G); return G;
  }
}
