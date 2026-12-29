// The courts for Night Court, Block Party and High Rise. Plain numbers, no drawing: the rules (shoebox/js/sim.js), the drawing (shoebox/js/render.js) and the little maps on the menu all read them from here.
// Only one end is written down, the one at +x. The other is the same thing turned half way round, so no side is ever better off.
//   halfL, halfW    from the middle to the end wall and to the side wall
//   hoop            x, z: the middle of the ring. turn: which way its back points, in radians (0 = at the end wall). y: how high. three: where three points start
//   chamfer         how much is cut off all four corners. A turned hoop cuts off the corner behind it by itself
//   ramps           seen from the ring: way = the angle it stands at, gap = how far its top edge is. len, wid, h: its size, if it isn't the usual one
//   hill            a round hill in the middle: r = how far it reaches, h = how high
//   bumpers         round things that kick: x, z, r
//   start           where the cars of the +x side wait for the first ball
// The first court is the one the games were made for. Its real numbers are in shoebox/js/config.js, these are only for its little map (a test keeps them the same).
const TWO = [{ way: 0.72 }, { way: -0.72 }];
export const COURTS = [
  { id: 'home', name: 'Home court', line: 'The one you know', halfL: 41, halfW: 25, hoop: { x: 35.6, z: 0, y: 9.2, three: 25 }, ramps: TWO },
  { id: 'big', name: 'Big Box', line: 'Much larger, with extra ramps', halfL: 52, halfW: 32, hoop: { x: 46.6, z: 0, y: 9.2, three: 29 }, ramps: [...TWO, { way: 0.42, gap: 27 }, { way: -0.42, gap: 27 }], start: [[24, 0], [32, 25], [32, -25]] },
  { id: 'corner', name: 'Corner Hoops', line: 'Hoops in opposite corners', halfL: 40, halfW: 28, hoop: { x: 31, z: -19, turn: -Math.PI / 4, y: 9.2, three: 25 }, ramps: TWO, start: [[18, -4], [22, 20], [6, -23]] },
  { id: 'hill', name: 'The Hill', line: 'A hill to climb and fly over', halfL: 45, halfW: 27, hoop: { x: 39.6, z: 0, y: 9.2, three: 25 }, ramps: TWO, hill: { r: 15, h: 5.5 }, start: [[24, 0], [22, 21], [22, -21]] },
  { id: 'pinball', name: 'Pinball', line: 'Bumpers that kick cars and balls', halfL: 43, halfW: 27, chamfer: 9, hoop: { x: 37.6, z: 0, y: 9.2, three: 25 }, ramps: TWO, bumpers: [{ x: 13, z: -9, r: 2.6 }, { x: 4, z: 15, r: 2.6 }, { x: 17, z: 1, r: 2 }, { x: 33.5, z: -18, r: 2.2 }], start: [[17, 7], [15, 21], [15, -21]] },
  { id: 'jump', name: 'Long Jump', line: 'Giant ramps, hoops off centre', halfL: 46, halfW: 27, hoop: { x: 40.6, z: -11, y: 10.6, three: 25 }, ramps: [{ way: 0.5, gap: 19, len: 15, wid: 9, h: 7 }, { way: -0.42 }], start: [[16, -9], [26, 15], [14, -20]] },
];
export const RAMP = { len: 7.5, wid: 7, h: 3.7, gap: 12.5 }; // the usual ramp
const BACK = 5.4, { cos, sin, atan2, hypot, PI, min, SQRT1_2 } = Math; // BACK: from the middle of a ring to the wall behind it

// Both ends worked out. hoops: n = straight out behind the board. ramps: d = up the slope, s = which end it is for, k = which side of the ring it stands on.
// cuts: the walls that aren't along an edge (n points out, d = how far from the middle). floor: the corners of the floor, in order.
export function plan(c) {
  const { halfL: L, halfW: W, hoop: H } = c, turn = H.turn || 0, n = turn ? [cos(turn), sin(turn)] : [1, 0], hoops = [], ramps = [], bumpers = [], cuts = [];
  for (const s of [1, -1]) {
    hoops.push({ x: s * H.x, z: s * H.z, nx: s * n[0], nz: s * n[1], s });
    for (const q of c.ramps) { const r = { ...RAMP, ...q }, a = turn - r.way, dx = s * cos(a), dz = s * sin(a), far = r.gap + r.len; ramps.push({ x: s * H.x - dx * far, z: s * H.z - dz * far, dx, dz, a: atan2(dz, dx), s, k: r.way > 0 ? 1 : -1, len: r.len, wid: r.wid, h: r.h }); }
    for (const b of c.bumpers || []) bumpers.push({ x: s * b.x, z: s * b.z, r: b.r });
    if (turn) cuts.push({ nx: s * n[0], nz: s * n[1], d: n[0] * H.x + n[1] * H.z + BACK });
    if (c.chamfer) for (const k of [1, -1]) cuts.push({ nx: s * SQRT1_2, nz: k * SQRT1_2, d: (L + W - c.chamfer) * SQRT1_2 });
  }
  let floor = [[-L, -W], [L, -W], [L, W], [-L, W]];
  for (const w of cuts) { // slice the corner off
    const out = []; floor.forEach((p, i) => { const q = floor[(i + 1) % floor.length], a = p[0] * w.nx + p[1] * w.nz - w.d, b = q[0] * w.nx + q[1] * w.nz - w.d; if (a <= 0) out.push(p); if (a * b < 0) { const t = a / (a - b); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }); floor = out;
  }
  return { hoops, ramps, bumpers, cuts, floor, hill: c.hill || null };
}

// The little map: the floor, the two hoops in the sides' colours, and what stands on it. Drawn with the text colour, so it works on dark and on light.
const TEAM = ['#ff3f7d', '#16b8a6'], f = (v) => +v.toFixed(1);
export function sketch(c) {
  const { hoops, ramps, bumpers, floor, hill } = plan(c), L = c.halfL + 1.5, W = c.halfW + 1.5, shape = floor.map((p) => p.map(f).join()).join(' ');
  const line = 'fill="none" stroke="currentColor" stroke-width="1.3" stroke-opacity=".5"';
  const wedge = (r) => { const h = r.wid / 2, at = (u, w) => `${f(r.x + r.dx * u - r.dz * w)},${f(r.z + r.dz * u + r.dx * w)}`; return `<polygon points="${at(0, -h)} ${at(r.len, -h)} ${at(r.len, h)} ${at(0, h)}" fill="currentColor" fill-opacity=".45"/><path d="M${at(r.len, -h)}L${at(r.len, h)}" stroke="currentColor" stroke-width="2"/>`; }; // the thick edge is the high one
  const goal = (h, i) => { const deg = f(atan2(h.nz, h.nx) * 180 / PI); return `<g transform="translate(${f(h.x)} ${f(h.z)}) rotate(${deg})"><path d="M${BACK} -7H-12V7H${BACK}" ${line}/><path d="M3.8 -6V6" stroke="${TEAM[i]}" stroke-width="2.6"/><circle r="3.6" fill="${TEAM[i]}"/></g>`; };
  const mid = c.hoop.turn ? atan2(c.hoop.z, c.hoop.x) : 0, far = min(c.halfW / (Math.abs(cos(mid)) || 1e-9), c.halfL / (Math.abs(sin(mid)) || 1e-9)), m = [-sin(mid) * far, cos(mid) * far].map(f);
  const top = hill ? [1, 0.66, 0.33].map((k, i) => `<circle r="${f(hill.r * k)}" fill="currentColor" fill-opacity="${[0.16, 0.22, 0.4][i]}"/>`).join('') : `<circle r="5" ${line}/>`;
  return `<svg viewBox="${f(-L)} ${f(-W)} ${f(2 * L)} ${f(2 * W)}" width="74" height="48" aria-hidden="true"><polygon points="${shape}" fill="currentColor" fill-opacity=".12" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M${m}L${-m[0]},${-m[1]}" ${line}/>${top}${hoops.map(goal).join('')}${ramps.map(wedge).join('')}${bumpers.map((b) => `<circle cx="${f(b.x)}" cy="${f(b.z)}" r="${f(b.r + 0.6)}" fill="currentColor"/><circle cx="${f(b.x)}" cy="${f(b.z)}" r="${f(b.r * 0.45)}" fill="${TEAM[b.x > 0 ? 0 : 1]}"/>`).join('')}</svg>`;
}
