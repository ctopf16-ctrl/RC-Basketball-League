// Quick Flick at night: "Blackout". Nothing out there but the dark. The floor does the work: black turf, dull painted ends with big words, a warm light and a teal one.
const { PI, cos, sin } = Math, FONT = '600 100px Barlow', WORDS = ['HOME', 'AWAY'], ENDS = ['#7c3a1c', '#4b2c80'], CHALK = '#efe6d2', EDGE = 33; // EDGE: how far from the middle the painted ends start

// one soft pool of light on the paint
function spill(g, x, z, r, rgb, a) { const q = g.createRadialGradient(x, z, 0, x, z, r); for (let i = 0; i <= 8; i++) q.addColorStop(i / 8, `rgba(${rgb},${a * (1 - i / 8) ** 1.8})`); g.fillStyle = q; g.fillRect(x - r, z - r, r * 2, r * 2); }
// two letters either side of the hoop, upright for whoever is driving at it
function word(g, s, text) {
  g.save(); g.rotate(s * PI / 2); g.fillStyle = CHALK; g.globalAlpha = 0.6; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = FONT.replace('Barlow', 'Barlow, "Avenir Next Condensed", "Arial Narrow", sans-serif');
  const cap = 71, tall = 21, foot = EDGE + 2.2; [...text].forEach((ch, i) => { g.save(); g.translate([-25, -14.6, 14.6, 25][i], -foot); const k = tall / cap, w = g.measureText(ch).width * k; g.scale(k * 9 / w, k); g.fillText(ch, 0, 0); g.restore(); }); g.restore();
}
function under(g, { L, W, rnd }) {
  for (const s of [-1, 1]) { g.fillStyle = ENDS[s < 0 ? 0 : 1]; g.fillRect(s > 0 ? EDGE : -L, -W, L - EDGE, W * 2); word(g, s, WORDS[s < 0 ? 0 : 1]); }
  // blades and crumbs of rubber, over the paint too, so it looks trodden in
  g.lineCap = 'round'; for (let i = 0; i < 90000; i++) { const x = (rnd() - 0.5) * 2 * L, z = (rnd() - 0.5) * 2 * W, a = rnd() * PI, l = 0.05 + rnd() * 0.12, d = rnd() < 0.62; g.strokeStyle = d ? `rgba(3,5,8,${0.2 + rnd() * 0.45})` : `rgba(170,190,190,${rnd() * 0.2})`; g.lineWidth = 0.04 + rnd() * 0.05; g.beginPath(); g.moveTo(x, z); g.lineTo(x + cos(a) * l, z + sin(a) * l); g.stroke(); }
}
function over(g, { W }) {
  g.strokeStyle = CHALK; g.lineWidth = 0.42; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * EDGE, -W); g.lineTo(s * EDGE, W); g.stroke(); }
  g.lineWidth = 0.26; g.beginPath(); g.arc(0, 0, 7, 0, 7); g.stroke();
  g.globalAlpha = 0.5; g.lineWidth = 0.2; for (let x = -27; x <= 27; x += 3) if (x) for (const z of [-16, 16]) { g.beginPath(); g.moveTo(x, z - 0.7); g.lineTo(x, z + 0.7); g.stroke(); } // hash marks
  g.globalAlpha = 1; g.globalCompositeOperation = 'lighter'; spill(g, -14, 24, 44, '255,130,50', 0.36); spill(g, 16, -24, 46, '30,190,185', 0.34);
}

export const quick = {
  night: true,
  css: { night: '#0b0d11', sun: '#ff9d4a', ink: '#14100c', panel: '#14171cf0', round: '7px' },
  sky: { top: 0x04060b, mid: 0x090d17, low: 0x161b26, moon: [0, -1, 0], moonColor: 0x000000, stars: 0.7 }, fog: [0x0c1016, 120, 360],
  light: { sky: 0xb8c4d4, ground: 0x2c2a30, amount: 1.75, lamp: 0xffe6c8, power: 2.7, from: [-26, 58, 30] },
  shine: { sky: 0x141a22, lamps: [0xffc890, 0x9fe8e0], power: 6, amount: 0.55 },
  floor: { base: '#20262a', line: CHALK, width: 0.24, zone: 0, key: 0, spot: null, worn: 0.6, under, over },
  wet: { puddles: 0, size: 60, dry: 0, wet: 0, ripple: 0.6 },
  wall: { color: 0x1d2228, tint: 0.28, edge: 'team', edgeGlow: 1.3, edgeHeight: 0.2, seam: 0xefe6d2, seamGlow: 0.5, seamWidth: 0.26, glass: 0.004, posts: 0x262b33, rail: 0x3a414c },
  hoop: { frame: 'team', frameGlow: 1.7, inner: 0xefe6d2, innerGlow: 1.1, rim: 0xff7a22, rimGlow: 0.8, steel: 0x3a4048, net: 0.85, board: 0.14 },
  car: { spot: null, under: 0xff9a4a, underGlow: 0.3, underSize: 8.5, beam: 0xffe0b0, beamGlow: 0.42, beamLong: 17, lamp: 0xffe9c4, lampGlow: 1.7, tail: 0xff3a24, tailGlow: 1.6, trim: 'team', trimGlow: 1, tyre: 0.6 },
  ball: '#ff7d26', ballGlow: 0.24, dot: 0xfff0d8, sparks: 1.2,
  crowd: true, fans: 0.09, seat: 0x090b0f, bloom: 0.42, edge: 0.5,
  build(night, w) {
    // small cones on the lip of the wall, each with a light in it
    const { COURT: { fillet: F }, perimeter } = night, put = (x, z, i) => { const c = [0xff7a22, 0xffc23a][i % 2]; w.can(c, 0.42, 1, [x, F + 0.75, z], undefined, { sides: 8, top: 0.2, glow: 1.5 }); w.box(0x15181d, [1.1, 0.16, 1.1], [x, F + 0.22, z]); };
    w.still(() => { const P = perimeter(12); let run = 0, n = 0; for (let i = 1; i < P.length; i++) { const [ax, az, anx, anz] = P[i - 1], [bx, bz] = P[i], d = Math.hypot(bx - ax, bz - az); while (run < d) { const t = run / d; put(ax + (bx - ax) * t + anx * 0.8, az + (bz - az) * t + anz * 0.8, n++); run += 11; } run -= d; } });
    // the words are painted again when the font arrives
    if (!document.fonts?.check(FONT)) document.fonts?.load(FONT, 'HOMEAWY').then(() => { if (night.stage.night === night) night.repaint(); }).catch(() => {});
  },
};
