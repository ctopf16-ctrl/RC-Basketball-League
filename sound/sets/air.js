// Big Air: a heavy ball the size of a car, a sprung stage and a stadium full of people. The ball is half leather, half bass drum,
// so the game plays along with the marching band: every good hit is tuned to the chord, and a basket gets drums, cymbals and the whole bowl on its feet.
import * as F from '../family.js';
import { TAU, PI, LO, sin, exp, min, max, abs, floor, round, rnd, hiss, hz, clamp, lerp, many, space, wave, Filt, ring, burst, drop, drive, breath, osc, sine, saw, voices, clapping, whirr, low, high, squeal, peak } from '../draw.js';
import { songs, play, kit, loud } from './air.songs.js';
const near = (k, by) => 1 + (k ? (rnd() * 2 - 1) * by : 0), SKIN = [[1, 0.5, 1], [1.59, 0.42, 0.8], [2.14, 0.32, 0.62], [2.65, 0.2, 0.5], [2.92, 0.16, 0.45], [3.6, 0.09, 0.35]]; // how a round drum skin rings: [times the note, loudness, how long]
const NOTE = 116.54; // the note the ball is drawn at, a low B flat

// ── the ball ──
const skin = (d, sr, k, f, t, v, at = 0) => ring(d, sr, SKIN.map(([r, a, l], i) => [f * r * near(i && k, 0.02), a * near(k, 0.5), t * l]), at, v);
const hollow = (d, sr, k, v) => ring(d, sr, [[318, 0.36, 0.034], [497, 0.26, 0.03], [742, 0.13, 0.024], [1105, 0.06, 0.02]].map(([f, a, t]) => [f * near(k, 0.05), a * near(k, 0.5) * v, t])); // the air inside
const pat = (k) => wave(0.24, ([d], n, sr) => { drop(d, sr, 236 * near(k, 0.1), 148 * near(k, 0.08), 0.01, 0.034, 0.9); hollow(d, sr, k, 0.9); burst(d, sr, 1350 * near(k, 0.25), 620, 0.006, 1); burst(d, sr, 2100, 1300, 0.003, 0.5 * rnd(), { at: 0.011 + rnd() * 0.012 }); peak(d, sr, 640 * near(k, 0.3), 0.8, 3); }); // a nudge
const thump = (k) => wave(0.5, ([d], n, sr) => { // a proper hit. Flat on the bonnet it slaps, on the roof it is hollow, off a corner it is short and hard
  const how = k % 3; drop(d, sr, 224 * near(k, 0.08), NOTE, 0.018, how === 2 ? 0.045 : 0.07, 0.8); skin(d, sr, k, NOTE, how === 1 ? 0.12 : 0.08, 0.9); hollow(d, sr, k, how === 1 ? 1.5 : 0.7); burst(d, sr, 2500 * near(k, 0.2), 900, how === 0 ? 0.017 : 0.008, 2); burst(d, sr, 640, 300, 0.035, 0.7);
  ring(d, sr, [[873 * near(k, 0.1), 0.12, 0.02], [1430 * near(k, 0.1), how === 2 ? 0.24 : 0.07, 0.018]]); if (how === 2) burst(d, sr, 3300, 2000, 0.004, 1.1); peak(d, sr, [900, 560, 1500][how] * near(k, 0.12), 0.9, 3.2); peak(d, sr, 330, 1, 1); drive(d, 1.1); });
const cannon = (k) => wave(0.95, ([d], n, sr) => { // everything the car had: a crack, a boom and the air it pushes out in front
  burst(d, sr, 4800 * near(k, 0.15), 1300, 0.007, 1.7); drop(d, sr, 290 * near(k, 0.1), 62 * near(k, 0.06), 0.03, 0.15 * near(k, 0.2), 1.1); skin(d, sr, k, NOTE, 0.19, 1.15); hollow(d, sr, k, 1.1);
  burst(d, sr, 950 * near(k, 0.25), 170, 0.085 * near(k, 0.25), 1.1, { rise: 0.005 }); burst(d, sr, 1700, 500, 0.016, 0.26, { at: 0.105 * near(k, 0.25) }); skin(d, sr, k, NOTE, 0.06, 0.16, 0.115); peak(d, sr, 1050 * near(k, 0.25), 0.7, 2.6); peak(d, sr, 360, 1, 1); drive(d, 1.5); });
const crack = (k) => wave(0.24, ([d], n, sr) => { ring(d, sr, [[412, 0.5, 0.03], [871, 0.55, 0.034], [1730, 0.45, 0.026], [2640, 0.3, 0.02], [4110, 0.16, 0.014]].map(([f, a, t]) => [f * near(k, 0.09), a * near(k, 0.5), t])); burst(d, sr, 5200 * near(k, 0.2), 2800, 0.012 * near(k, 0.4), 1.7); burst(d, sr, 2300, 1500, 0.03, 0.5); }); // a stick across the rim and the skin at once

// ── the place it hits ──
const stage = (k, big = 0) => wave(big ? 0.75 : 0.4, ([d], n, sr) => { // plywood on springs: the ball, the boards, and the boards again as they come back up
  const p = 0.76 * near(k, 0.07); drop(d, sr, 176 * p, 80 * p, 0.018, big ? 0.13 : 0.066, 1); ring(d, sr, [[143, 0.4, 0.07], [231, 0.5, 0.05], [342, 0.42, 0.042], [517, 0.28, 0.034], [905, 0.12, 0.03]].map(([f, a, t]) => [f * near(k, 0.09), a * near(k, 0.45), t * (big ? 1.5 : 1)])); burst(d, sr, 2100 * near(k, 0.2), 800, 0.006, 1.2 * near(k, 0.3)); burst(d, sr, 620, 280, 0.022, 0.7); hollow(d, sr, k, 0.35);
  let t = 0.058 * near(k, 0.25), v = big ? 0.5 : 0.24; for (let i = 0; i < (big ? 4 : 2); i++) { ring(d, sr, [[268 * near(1, 0.1), 0.5, 0.022], [586 * near(1, 0.1), 0.3, 0.014]], t, v); burst(d, sr, 1500, 800, 0.004, v, { at: t }); t += (0.05 + i * 0.008) * near(1, 0.2); v *= 0.62; } peak(d, sr, 460 * near(k, 0.25), 1.2, 1.8); peak(d, sr, 1250 * near(k, 0.25), 1.2, 1.6); });
const hoarding = (k) => wave(0.42, ([d], n, sr) => { // printed canvas over padding, all the way round
  drop(d, sr, 158 * near(k, 0.1), 88 * near(k, 0.08), 0.02, 0.045, 0.55); burst(d, sr, 900 * near(k, 0.3), 420, 0.032 * near(k, 0.35), 1.5); ring(d, sr, [[104, 0.4, 0.06], [187, 0.36, 0.05], [274, 0.24, 0.04], [431, 0.13, 0.03]].map(([f, a, t]) => [f * near(k, 0.1), a * near(k, 0.5), t])); const t = 0.03 * near(k, 0.5);
  if (k % 2) for (let i = 0; i < 5; i++) burst(d, sr, 1500 + rnd() * 1300, 1100, 0.004, 0.36 * rnd() + 0.1, { at: t + i * 0.021 * near(1, 0.3), q: 2 }); else burst(d, sr, 1750 * near(k, 0.2), 700, 0.024, 0.8, { at: t, rise: 0.012 }); peak(d, sr, 800 * near(k, 0.3), 0.7, 1.2); });
const perspex = (k) => wave(0.85, ([d], n, sr) => { // a backboard as big as a garage door: a clack, then the sheet wobbles
  const M = [[92, 0.7, 0.13], [149, 0.8, 0.15], [217, 0.7, 0.13], [331, 0.55, 0.1], [468, 0.42, 0.09], [702, 0.28, 0.07], [1130, 0.2, 0.05], [1790, 0.16, 0.045], [2870, 0.1, 0.03]].map(([f, a, t]) => [f * near(k, 0.05), a * near(k, 0.4), t]); ring(d, sr, M); peak(d, sr, 1500 * near(k, 0.25), 0.7, 4); const w = 17 * near(k, 0.3); for (let i = 0; i < n; i++) { const u = i / sr; d[i] *= 1 + 0.45 * sin(TAU * w * u) * min(1, u / 0.04); } burst(d, sr, 2300, 1100, 0.009, 1.9); let t = 0.052; for (let i = 0; i < 3; i++) { burst(d, sr, 2500, 1700, 0.004, 0.2, { at: t, q: 3 }); t += 0.043 * near(1, 0.4); } });

// ── the cars ──
const spring = (k) => wave(0.36, ([d], n, sr) => { // off the ground: the dampers let go, a coil shivers, the tyres peel off
  const f = [205, 172, 243, 188, 268][k], w = 27 * near(k, 0.25), by = 0.5 * near(k, 0.3); osc(d, sr, (p, s, u) => sin(TAU * p + 1.3 * exp(-u / 0.05) * sin(TAU * p * 2.7)), (u) => f * (1 + by * (1 - exp(-u / 0.06))) * (1 + 0.07 * sin(TAU * w * u) * exp(-u / 0.12)), (u) => 0.4 * min(1, u / 0.004) * exp(-u / 0.05)); ring(d, sr, [[1240, 0.09, 0.04], [1985, 0.07, 0.03], [3130, 0.04, 0.025]].map(([g, a, t]) => [g * near(k, 0.12), a, t]), 0.006);
  burst(d, sr, 900 * near(k, 0.2), 380, 0.012, 1.1); burst(d, sr, [2600, 1700, 3400, 2100, 1300][k], 900, 0.04 * near(k, 0.4), 0.8, { rise: 0.012, at: 0.01 }); });
const swish = (k) => wave(0.62, (c, n, sr) => { // a cymbal swung through the air: it brightens each time it comes round. Rising, falling, or once and wide
  const P = Array.from({ length: 9 }, () => [1500 + rnd() ** 1.3 * 5200, 0.03 + rnd() * 0.06]), sec = [0.42, 0.5, 0.38, 0.46][k], turn = [2, 2.4, 1.2, 3][k], a = [900, 3300, 1300, 2300][k], b = [3600, 1000, 2700, 1500][k];
  c.forEach((d, s) => { const e = (u) => { const v = clamp(u / sec); return sin(PI * v ** 0.65) ** 2 * (0.3 + 0.7 * sin(PI * (v * turn + s * 0.16)) ** 2); }; breath(d, sr, (u) => lerp(a, b, clamp(u / sec)) * (0.8 + 0.5 * e(u)), (u) => 1.3 * e(u), { q: 1.1 }); breath(d, sr, () => 480, (u) => 0.7 * e(u), { q: 0.8 }); for (const [f, v] of P) osc(d, sr, sine, f * (1 + s * 0.002), (u) => v * e(u), { phase: rnd() }); });
}, { sr: 32000, ch: 2 });
const touch = (k) => wave(0.5, ([d], n, sr) => { drop(d, sr, 122 * near(k, 0.12), 54, 0.03, 0.065, 0.7); ring(d, sr, [[163, 0.4, 0.05], [287, 0.36, 0.04], [455, 0.2, 0.03]].map(([f, a, t]) => [f * near(k, 0.12), a * near(k, 0.5), t])); burst(d, sr, 1000 * near(k, 0.3), 280, 0.022, 0.9); if (k % 2) squeal(d, sr, 720 * near(k, 0.15), 610, 0.07, 0.24, 0.02); let t = 0.07 * near(k, 0.3); for (let i = 0; i < 2 + k % 3; i++) { ring(d, sr, [[1190 * near(1, 0.2), 0.14, 0.018], [640, 0.2, 0.02]], t, 1 - i * 0.25); t += 0.045 * near(1, 0.4); } peak(d, sr, 520 * near(k, 0.3), 0.8, 1.8); }); // tyres, boards, then the body settling on its springs
const knock = (k) => wave(0.34, ([d], n, sr) => { // two hollow plastic bodies: a clack, and whatever is loose inside
  drop(d, sr, 142 * near(k, 0.12), 78, 0.02, 0.045, 0.5); ring(d, sr, [[236, 0.4, 0.04], [418, 0.55, 0.04], [731, 0.5, 0.032], [1190, 0.4, 0.024], [1960, 0.22, 0.016]].map(([f, a, t]) => [f * near(k, 0.16), a * near(k, 0.7), t])); burst(d, sr, 1900 * near(k, 0.3), 800, 0.009, 1.3); for (let i = 0; i < 3 + k * 2; i++) burst(d, sr, 1500 + rnd() * 2600, 1300, 0.004, 0.36 * rnd(), { at: 0.02 + rnd() * 0.12, q: 2.4 }); });
const crunch = (k) => wave(1.15, ([d], n, sr) => { drop(d, sr, 150, 50, 0.04, 0.1, 0.8); for (let i = 0; i < 34; i++) { const t = rnd() ** 2.2 * 0.34; burst(d, sr, 1100 + rnd() * 2900, 900, 0.004 + rnd() * 0.005, (0.3 + rnd() * 0.7) * exp(-t * 5), { at: t, q: 1.8 }); } ring(d, sr, [[197, 0.6, 0.07], [331, 0.5, 0.07], [583, 0.36, 0.05], [1190, 0.2, 0.04]].map(([f, a, t]) => [f * near(k, 0.1), a, t])); burst(d, sr, 1500, 400, 0.05, 1.3); peak(d, sr, 1100, 0.6, 2.2); drive(d, 1.1); let t = 0.3, g = 0.13 * near(k, 0.2); for (let i = 0; i < 9; i++) { ring(d, sr, [[1310, 0.5, 0.05], [2115, 0.36, 0.04], [3370, 0.2, 0.03]].map(([f, a, l]) => [f * near(k, 0.02), a * near(1, 0.5), l]), t, 0.3 * 0.86 ** i); t += g; g *= 0.8; } }); // bodywork, and a hubcap that takes its time to lie down
const foomp = (d, sr, at, v) => { burst(d, sr, 1500, 210, 0.05, 1.7 * v, { at, rise: 0.004 }); drop(d, sr, 84, 190, 0.05, 0.1, 1.3 * v, at); burst(d, sr, 4200, 2600, 0.09, 0.4 * v, { at: at + 0.02, rise: 0.02 }); }; // compressed air letting something go
const jets = () => wave(2.6, (c, n, sr) => { let a = 0, b = 0, g = 0, w = 0, p = 0, q = 0; const E = new Float32Array(n), M = new Float32Array(n); for (let i = 0; i < n; i++) { w = w * 0.999 + hiss() * 0.004; p += (31 + w * 60) / sr; q += (12.7 + w * 25) / sr; g = g * 0.996 + hiss() * 0.05; E[i] = max(0.12, 0.62 + 0.24 * sin(TAU * p) + 0.16 * sin(TAU * q) + g * 0.7); M[i] = 620 * (1 + clamp(g * 0.9 + w * 2, -0.4, 0.6)); }
  c.forEach((d) => { const A = new Filt(1, sr), B = new Filt(3.2, sr), C = new Filt(0.7, sr), D = new Filt(0.8, sr); for (let i = 0; i < n; i++) { const x = hiss(); d[i] = (A.run(x, 2500 + 1300 * (E[i] - 0.6)).band * 0.75 + B.run(x, M[i]).band * 1.1 + D.run(x, 5600).band * 0.28 * E[i]) * E[i] + C.run(hiss(), 210).low * 1.1 * (0.7 + 0.4 * E[i]); } }); }, { sr: LO, ch: 2, loop: 0.4 }); // air through a small nozzle, fluttering like a flag
const boards = () => wave(1.9, ([d], n, sr) => { const A = new Filt(0.8, sr), B = new Filt(2, sr); let t = 0, a = 0; for (let i = 0; i < n; i++) { a = a * 0.999 + hiss() * 0.02; d[i] = A.run(hiss(), 230).band * (0.8 + a) + B.run(hiss(), 520).band * 0.18; } while (t < n / sr - 0.05) { ring(d, sr, [[128 * near(1, 0.12), 0.35, 0.02], [310 * near(1, 0.15), 0.2, 0.012]], t, 0.5 + rnd() * 0.5); t += 0.085 * near(1, 0.12); } }, { sr: LO, loop: 0.3 }); // tyres over the joins in the stage

// ── the people. A few dozen voices, then the same again from further round the bowl: later, duller, a shade higher or lower ──
const bowl = (c, sr, n = 5, far = 0.11, up = 1.12, dn = 0.84) => c.forEach((d) => { const s = d.slice(); for (let j = 0; j < n; j++) { const r = lerp(dn, up, rnd()), late = (0.012 + rnd() * far) * sr, v = 0.9 - j * 0.09; let y = 0; for (let i = floor(late) + 1; i < d.length; i++) { const p = (i - late) * r, k = floor(p); if (k + 1 >= s.length) break; y += (s[k] + (s[k + 1] - s[k]) * (p - k) - y) * 0.62; d[i] += y * v; } } });
const rise = (c, sr, vol, f = 1500) => c.forEach((d) => { const A = new Filt(0.7, sr), B = new Filt(1.4, sr); for (let i = 0; i < d.length; i++) { const u = i / sr, x = hiss(); d[i] += (A.run(x, f).band + B.run(x, f * 1.9).band * 0.4) * vol(u); } }); // too many people to hear one of them
const roar = (k) => wave(3.5, (c, n, sr) => { const up = (u, q) => (0.88 + 0.44 * min(1, u / (0.22 + q.r * 0.25))) * (1 - 0.13 * max(0, u - 0.7)), hold = [0.75, 1.1, 0.5][k], a = (u, q) => { const t = u - q.late * [0.2, 0.34, 0.12][k]; return t < 0 ? 0 : min(1, t / 0.1) * exp(-max(0, t - hold - q.r * 0.7) / 0.5) * (1 + 0.3 * sin(u * (7 + q.r * 5) + q.w)); }; c.forEach((d, s) => { voices(d, sr, 9, ['ah', 'eh', 'ah'][k], 0.5, up, a); voices(d, sr, 6, [['ee', 'oh'], ['ah', 'ah'], ['oh', 'eh']][k][s], 0.7, up, a); }); bowl(c, sr, 6); rise(c, sr, (u) => 0.7 * min(1, u / 0.3) * exp(-max(0, u - hold - 0.2) / 0.75)); }, { sr: LO, ch: 2 });
const shout = (vowel, sec, pitch, loud, m = 10) => wave(sec, (c, n, sr) => { c.forEach((d) => voices(d, sr, m, vowel, 0.5, pitch, loud)); bowl(c, sr, 5, 0.07); }, { sr: LO, ch: 2 });
const mouth = (late, up, hold, down) => (u, q) => { const t = u - q.late * late; return t < 0 ? 0 : min(1, t / up) * exp(-max(0, t - hold - q.r * 0.08) / down); };
const claps = (k) => wave(3.2, (c, n, sr) => { clapping(c, sr, 330, () => 0.05 + (rnd() + rnd() * rnd()) * (k ? 1.3 : 1.6), { tone: 800, spread: 1500 }); bowl(c, sr, 3, 0.05, 1.05); }, { sr: LO, ch: 2 });
const talk = () => wave(6, (c, n, sr) => { c.forEach((d, s) => voices(d, sr, 7, s ? 'eh' : 'ah', 0.45, (u, q) => 0.62 + 0.12 * sin(u * (1.2 + q.r * 2) + q.w), (u, q) => max(0, sin(u * (12 + q.r * 11) + q.w)) * max(0.04, sin(u * (0.8 + q.r * 1.6) + q.w * 2)))); bowl(c, sr, 5, 0.3, 1); rise(c, sr, (u) => 0.16 + 0.03 * sin(u * 2), 640); }, { sr: LO, ch: 2, loop: 0.6 }); // eight thousand people talking about something else

// ── the band's own drums, for the big moments and somewhere far off down the tunnel ──
const tap = (d, sr, at, v) => { ring(d, sr, [[236, 0.5, 0.03], [371, 0.4, 0.024], [612, 0.2, 0.016]], at, v); burst(d, sr, 3700 * near(1, 0.08), 2500, 0.03, 1.2 * v, { at, q: 0.6 }); }, tub = (d, sr, at, v, f = 78) => { drop(d, sr, f * 1.9, f, 0.02, 0.1, v * 0.7, at); ring(d, sr, SKIN.slice(1).map(([r, a, t]) => [f * r * 1.4, a, t * 0.1]), at, v * 1.2); burst(d, sr, 1300, 500, 0.01, v * 1.4, { at }); };
const line = (d, sr, s, step, v = 1) => { [...s].forEach((c, i) => { const t = 0.01 + i * step; if (c >= '1' && c <= '9') tap(d, sr, t + rnd() * 0.004, v * c / 9); else if (c === 'B') tub(d, sr, t, v); else if (c === 'M') tub(d, sr, t, v * 0.9, 104); else if (c === 'H') tub(d, sr, t, v * 0.8, 139); }); };
const drum = () => wave(1.5, ([d], n, sr) => { drop(d, sr, 132, 58.3, 0.035, 0.26, 1.1); skin(d, sr, 0, NOTE, 0.26, 1.1); burst(d, sr, 900, 260, 0.02, 1.5); burst(d, sr, 420, 130, 0.12, 0.8, { rise: 0.01 }); peak(d, sr, 420, 0.7, 2.6); peak(d, sr, 1300, 0.7, 2.4); drive(d, 1.3); }); // the bass drum that needs a cart
const crash = (k) => wave(1.9, (c, n, sr) => { const P = Array.from({ length: 30 }, () => [640 * near(k, 0.1) + rnd() ** 1.3 * 6800, 0.11 * (0.3 + rnd()), 0.12 + rnd() * 0.34]); c.forEach((d) => { ring(d, sr, P.map(([f, a, t]) => [f * near(1, 0.004), a, t])); burst(d, sr, 7200, 4300, 0.42 * near(k, 0.25), 1, { kind: 'high', rise: 0.004 }); burst(d, sr, 3600, 1900, 0.2, 0.7, { rise: 0.008 }); if (k) burst(d, sr, 5200, 3900, 0.05, 0.9, { at: 0.022 }); }); }, { sr: 32000, ch: 2 }); // two plates thrown together
const flourish = (k) => wave(1, ([d], n, sr) => line(d, sr, ['3456789..B', 'H.H.M.9.B', '9.67.9H.MB'][k], [0.048, 0.062, 0.055][k]));
const roll = () => wave(1.5, ([d], n, sr) => { let t = 0.01; while (t < 1.18) { tap(d, sr, t, 0.16 + 0.75 * (t / 1.18) ** 1.6 * (0.8 + rnd() * 0.3)); t += 0.031 * near(1, 0.1); } tap(d, sr, 1.22, 1); tub(d, sr, 1.22, 1.2); });
const paper = (k) => wave(1.9, (c, n, sr) => { foomp(c[0], sr, 0, 0.4); foomp(c[1], sr, 0.05 + k * 0.05, 0.36); for (let i = 0; i < 110; i++) { const t = 0.12 + rnd() ** 1.3 * 1.5, w = 12 + rnd() * 16, s = rnd(), f = 2600 + rnd() * 4200, v = 0.75 * rnd() * exp(-t * 0.9); for (let j = 0; j < 4; j++) { const at = t + j / w; if (at > 1.8) break; burst(c[s > 0.5 ? 1 : 0], sr, f, f * 0.8, 0.0035, v * (1 - j * 0.2), { at, q: 1.6 }); } } }, { sr: 32000, ch: 2 }); // confetti cannons, then the paper coming down
const stick = (f) => () => wave(0.13, ([d], n, sr) => { ring(d, sr, [[1130 * f, 0.7, 0.014], [1870 * f, 0.5, 0.01], [2790 * f, 0.24, 0.007], [566 * f, 0.3, 0.014]]); burst(d, sr, 3300, 2400, 0.0025, 0.6); }); // the drummer clicking the band in

// ── far away ──
const LIPS = { ah: [780, 1230, 2600], eh: [560, 1800, 2600], ee: [310, 2200, 2950], oh: [470, 850, 2450], oo: [330, 780, 2300], er: [490, 1350, 1700] };
const call = (d, sr, f0, words, top = 1) => { const F3 = [0, 1, 2].map((i) => new Filt([5, 7, 8][i], sr)), at = [...LIPS.er]; let p = 0, w = 0; for (const [t, len, how, up, to, v] of words) for (let i = floor(t * sr), e = min(d.length, floor((t + len) * sr)); i < e; i++) { const u = i / sr - t, k = u / len, L = LIPS[how]; w = w * 0.999 + hiss() * 0.001; p += f0 * lerp(up, to, k) * (1 + 0.012 * sin(TAU * 5.4 * u) + w) / sr; p -= floor(p); const x = (saw(p, f0 / sr) + hiss() * 0.12) * min(1, u / 0.03) * min(1, (len - u) / 0.06) * v; let y = 0; for (let j = 0; j < 3; j++) { at[j] += (L[j] - at[j]) * 0.0012; y += F3[j].run(x, at[j]).band * [1, 0.7, 0.35 * top][j]; } d[i] += y; } };
const far = (d, sr, f = 1900) => { low(d, sr, f); low(d, sr, f * 1.6); };
const distance = {
  cadence: many(3, (k) => wave(2.1, ([d], n, sr) => { line(d, sr, ['9..6.69.3456M.H.B', '8.558.55H.HM.MB..9', 'M.8M.8.7H.8456789B'][k], [0.108, 0.1, 0.104][k]); far(d, sr, 2600); }, { sr: LO })),
  vendor: many(2, (k) => wave(1.7, ([d], n, sr) => { call(d, sr, k ? 178 : 236, k ? [[0, 0.16, 'oh', 1, 1.1, 0.8], [0.18, 0.5, 'ah', 1.34, 1.2, 1], [0.8, 0.2, 'eh', 1.1, 1.05, 0.7], [1.02, 0.52, 'er', 1, 0.74, 0.9]] : [[0, 0.34, 'ee', 1, 1.06, 0.9], [0.38, 0.2, 'eh', 1.3, 1.24, 0.8], [0.64, 0.8, 'oh', 1.26, 0.86, 1]]); far(d, sr, 2100); }, { sr: LO })),
  chant: many(2, (k) => wave(3.1, (c, n, sr) => { const B = k ? [[0, 0.34], [0.52, 0.2], [0.78, 0.5], [1.56, 0.34], [2.08, 0.2], [2.34, 0.5]] : [[0, 0.2], [0.27, 0.2], [0.81, 0.5], [1.62, 0.2], [1.89, 0.2], [2.43, 0.5]], open = (u, q) => { for (const [t, l] of B) { const v = u - t - q.late * 0.06; if (v > 0 && v < l + 0.1) return min(1, v / 0.05) * (v < l ? 1 : 1 - (v - l) / 0.1); } return 0; }; c.forEach((d) => voices(d, sr, 7, k ? 'oh' : 'eh', 0.4, (u) => (u % 1.6 > 0.7 ? 1.08 : 0.9), open)); for (const t of k ? [1.3, 1.43, 2.86] : [0.54, 1.35, 2.16, 2.97]) if (t < 3) clapping(c, sr, 26, () => t + rnd() * 0.035); bowl(c, sr, 4, 0.04, 1.015, 0.985); c.forEach((d) => far(d, sr, 1900)); }, { sr: LO, ch: 2 })),
  feet: () => wave(2.6, ([d], n, sr) => { for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) { const t = i * 0.27 + rnd() * 0.05; ring(d, sr, [[83 * near(1, 0.2), 0.5, 0.07], [161 * near(1, 0.2), 0.45, 0.05], [297 * near(1, 0.2), 0.25, 0.04]], t, (0.3 + i * 0.07) * (0.4 + rnd() * 0.6)); burst(d, sr, 700, 300, 0.012, 0.3, { at: t }); } }, { sr: LO }), // boots on the tin steps, getting keener
  organ: () => wave(2.2, ([d], n, sr) => { for (const [t, l] of [[0, 0.16], [0.24, 0.16], [0.48, 0.9]]) for (const [r, a] of [[1, 0.8], [1.5, 0.6], [2, 0.9], [3, 0.4], [4, 0.3], [6, 0.12]]) osc(d, sr, sine, (u) => NOTE * 2 * r * (1 + 0.004 * sin(TAU * 6 * u)), (u) => a * min(1, u / 0.012) * (u < l ? 1 : exp(-(u - l) / 0.05)), { at: t, len: l + 0.35, phase: rnd() }); drive(d, 0.5); high(d, sr, 380); low(d, sr, 2300); }, { sr: LO }), // the organist, through the ceiling speakers
  tannoy: many(2, (k) => wave(2.6, ([d], n, sr) => { const W = [], V = Object.keys(LIPS); let t = 0; while (t < 1.7) { const l = 0.09 + rnd() * 0.13; W.push([t, l, V[floor(rnd() * 6)], 1 + rnd() * 0.25, 0.9 + rnd() * 0.2, 0.6 + rnd() * 0.4]); t += l + (rnd() < 0.2 ? 0.16 : 0.025); } call(d, sr, k ? 128 : 112, W, 1.6); high(d, sr, 480); drive(d, 2); low(d, sr, 2400); const s = d.slice(), e = floor(0.19 * sr); for (let i = e; i < n; i++) d[i] += s[i - e] * 0.5 + (i > 2 * e ? s[i - 2 * e] * 0.25 : 0); }, { sr: LO })), // an announcement nobody caught
  rattle: many(2, (k) => wave(1.3, ([d], n, sr) => { let t = 0; const w = k ? 5 : 3.4; while (t < 1.05) { ring(d, sr, [[980 * near(1, 0.05), 0.5, 0.008], [1720, 0.4, 0.006], [2600, 0.2, 0.004]], t, 0.4 + 0.5 * abs(sin(PI * w * t))); t += (0.021 + 0.017 * abs(sin(PI * w * t + 1))); } }, { sr: LO })), // a wooden football rattle
  fingers: many(2, (k) => F.whistler({ k: k + 1 })),
};

// ── playing along ──
const pick = (...l) => l[floor(Math.random() * l.length)], some = (p) => Math.random() < p;
const tuned = (d, lo = 43, n = 3) => hz(pick(...d.tones(n, lo))) / NOTE; // how fast to play the ball so it lands on a note of the chord
let desk = null; const root = () => { const c = desk?.playing && desk.players.harmony(desk.now), b = c ? (c[0] - 46) % 12 : 0; return 2 ** ((b > 6 ? b - 12 : b < -6 ? b + 12 : b) / 12); }; // the organist can hear the band
let side = 0; // tick, tock

export default {
  id: 'air', songs, play, chime: [58, 62, 65, 67, 70, 74], bells: { inst: 'bells', from: 55, to: 98, len: 0.32 }, reach: 60,
  level: { music: loud, fx: 0.8, room: 0.4 }, first: 'bounce hit jump cannon pat wall bump land motor boards jets board tick',
  make: {
    ...kit, ...distance,
    pat: many(4, pat), hit: many(6, thump), cannon: many(4, cannon), crack: many(4, crack), bounce: many(6, (k) => stage(k)), stage: many(3, (k) => stage(k, 1)), wall: many(5, hoarding), board: many(4, perspex), rim: many(4, (k) => F.rim({ k, pitch: 0.76, long: 1.25, rattle: 0.7 })),
    net: many(4, (k) => F.net({ k, pitch: [0.8, 0.66, 0.94, 0.73][k] })), swish: many(2, (k) => F.net({ k, perfect: true, pitch: k ? 0.62 : 0.76 })), slam: many(2, (k) => F.slam({ pitch: k ? 0.66 : 0.72 })),
    jump: many(5, spring), flip: many(4, swish), land: many(4, touch), bump: many(6, knock), crunch: many(2, crunch), pop: many(2, (k) => wave(0.6, ([d], n, sr) => { foomp(d, sr, 0, 1); hollow(d, sr, 1 + k, 1); burst(d, sr, k ? 1900 : 3000, 900, 0.012 + k * 0.012, 1.2); peak(d, sr, k ? 480 : 800, 0.9, 2); })),
    roar: many(3, roar), claps: many(2, claps), hey: many(2, (k) => shout(k ? 'eh' : 'ah', 1.05, (u) => 1.28 - 0.35 * min(1, u / 0.5), mouth(0.05, 0.03, k ? 0.14 : 0.2, 0.09))), ooh: many(2, (k) => shout('oo', 1.6, (u) => k ? 1.4 - 0.4 * min(1, u / 0.7) : 0.95 + 0.5 * min(1, u / 0.35) - 0.2 * max(0, u - 0.45), mouth(0.12, 0.08, 0.5, 0.24))), groan: many(2, (k) => shout('oh', 1.7, (u) => (k ? 1 : 1.14) - 0.32 * min(1, u / 1), mouth(0.16, 0.1, k ? 0.5 : 0.3, 0.3))),
    drum, crash: many(2, crash), flourish: many(3, flourish), roll, paper: many(2, paper), tick: stick(1), tock: stick(0.84), whistle: () => F.whistle({ sec: 0.55, pitch: 0.92 }), horn: () => F.horn({ notes: [58.3, 116.5, 117.5, 174.9, 233.1, 293], sec: 1.5, bright: 2500 }),
    motor: () => F.motor({ turn: 96, whine: 0.05, grit: 0.5, body: 430, cogs: 7 }), boards, jets, talk, vents: () => F.gust({ f: 190, q: 0.6, wild: 0.25, sec: 3.5 }), hall: () => space(3, { tail: 0.62, dark: 700, top: 3300, early: [0.061, 0.118, 0.187, 0.293], punch: 1.1 }),
  },
  motor: [
    { name: 'motor', rate: (s) => 0.6 + s.speed * 0.9 + (s.air ? 0.3 : 0), vol: (s) => 0.012 + s.pull * 0.09 + min(1, s.speed) * 0.01, cut: (s) => 500 + s.speed * 1500 },
    { name: 'boards', rate: (s) => 0.55 + s.speed * 0.75, vol: (s) => (s.air ? 0 : min(1, s.speed) ** 1.5 * 0.05 + s.pull * 0.05), cut: (s) => 350 + s.speed * 900 },
    { name: 'jets', rate: (s) => 0.88 + s.speed * 0.2 + s.pull * 0.12, vol: (s) => (s.jets ? 0.16 + s.pull * 0.1 : s.flip ? 0.05 : 0), cut: (s) => 3000 + s.speed * 3500, lag: 0.12 },
  ],
  beds: { talk: { base: 0.05, cheer: 0.16 }, vents: { base: 0.05 } },
  idle: [
    { name: 'cadence', every: [38, 90], vol: [0.05, 0.09], wet: 1 }, { name: 'vendor', every: [30, 80], vol: [0.04, 0.08], wet: 0.7 }, { name: 'chant', every: [40, 90], vol: [0.07, 0.12], wet: 0.9 }, { name: 'feet', every: [45, 90], vol: [0.08, 0.14], wet: 0.9 },
    { name: 'organ', every: [45, 90], vol: [0.04, 0.06], wet: 1, vary: 0, get rate() { return root(); } }, { name: 'tannoy', every: [50, 90], vol: [0.03, 0.05], wet: 1, wide: 0.2 }, { name: 'rattle', every: [40, 90], vol: [0.03, 0.06], wet: 0.8 }, { name: 'fingers', every: [25, 70], vol: [0.02, 0.04], wet: 1 },
  ],
  cues: {
    // the constant one. Power runs from 4 to about 80: a pat, a thump, a cannon
    hit(d, e, x) {
      const v = clamp((x.raw - 5) / 55), n = x.near, rate = tuned(d), cut = x.own ? 0 : 4200;
      if (v < 0.16) d.hit('pat', (0.3 + v) * n, { cut }); else if (v < 0.62) d.hit('hit', (0.3 + v * 0.55) * n, { rate, vary: 0.006, cut }); else { d.hit('cannon', (0.45 + v * 0.35) * n, { rate, vary: 0.006, cut, wet: 0.12 }); if (some(0.4)) d.hit('hit', 0.25 * n, { rate: rate * 1.5, vary: 0.01 }); if (x.own) d.swell(0.35, 0.8); }
      if (e.flip) d.hit('crack', (0.3 + v * 0.35) * n, { wet: 0.3 });
      if (e.on && x.us) { d.chime(2, 0.11 + v * 0.06, { from: pick(65, 69, 72, 76), at: 0.05, gap: 0.07, len: 0.16 }); if (v > 0.6) { d.swell(0.6, 1.1); if (some(0.3)) d.hit('ooh', 0.16, { at: 0.12, wet: 0.5 }); } }
    },
    bounce(d, e, x) {
      const v = clamp(x.raw / 48); if (e.hit === 'net') return d.hit('net', 0.16 + v * 0.3, { rate: 1.25, cut: 5200, wet: 0.2 });
      if (e.hit === 'rim') { d.hit('rim', 0.16 + v * 0.42, { wet: 0.5 }); if (v > 0.45 && some(0.6)) d.hit('ooh', 0.12 + v * 0.12, { at: 0.1, wet: 0.5 }); return; }
      if (e.hit === 'board') { d.hit('board', 0.14 + v * 0.55, { rate: 1.06 - v * 0.14, wet: 0.35 }); if (v > 0.6) d.hit('wall', 0.2, { rate: 0.8, at: 0.01 }); return; }
      if (e.hit === 'wall') return d.hit('wall', 0.1 + v * 0.42, { rate: 1.12 - v * 0.24, vary: 0.07, wet: v * 0.15 });
      d.hit(v > 0.52 ? 'stage' : 'bounce', 0.1 + v * 0.5, { rate: 1.12 - v * 0.2, vary: 0.06 });
    },
    bump(d, e, x) { const v = clamp((x.raw - 6) / 50); d.hit('bump', 0.1 + v * 0.42, { rate: 1.18 - v * 0.34, vary: 0.09 }); if (v > 0.55) d.hit('land', 0.3 * v, { rate: 0.8, at: 0.012 }); },
    jump(d, e, x) { d.hit('jump', 0.24 * x.near, { rate: x.own ? 1 : 0.85, vary: 0.1 }); },
    land(d, e, x) { const v = clamp(x.raw / 46); d.hit('land', (0.16 + v * 0.3) * x.near, { rate: 1.1 - v * 0.22, vary: 0.06 }); },
    flip(d, e, x) { d.hit('flip', 0.6 * x.near, { rate: x.own ? 1 : 0.86, vary: 0.07 }); d.hit('jump', 0.22 * x.near, { rate: 1.35 }); if (x.own) d.swell(0.3, 0.7); },
    wreck(d, e, x) { d.hit('crunch', 0.55 * max(0.5, x.near), { wet: 0.3 }); d.hit(x.own || some(0.5) ? 'ooh' : 'hey', 0.22, { at: 0.14, wet: 0.5 }); d.swell(0.6, 1.2); },
    pop(d) { d.hit('pop', 0.55, { wet: 0.4 }); d.hit('ooh', 0.18, { at: 0.12, wet: 0.5 }); },
    block(d, e, x) { // stopped dead
      d.hit('drum', 0.5, { rate: tuned(d, 41, 2), vary: 0, wet: 0.35 }); d.hit(pick('crack', 'slam'), 0.4, { wet: 0.4 }); if (x.us) d.hit(pick('hey', 'hey', 'roar'), 0.3, { at: 0.07, wet: 0.5 }); else d.hit(pick('ooh', 'groan'), 0.32, { at: 0.08, wet: 0.5 });
      d.chime(2, x.us ? 0.18 : 0.14, x.us ? { from: 70, at: 0.07, gap: 0.09 } : { from: 58, down: true, at: 0.07, gap: 0.11 }); d.swell(0.7, 1.2);
    },
    basket(d, e, x) {
      const big = x.us ? 1 : 0.5; d.dip(0.42, 1.1); d.hit(e.swish ? 'swish' : 'net', e.swish ? 0.9 : 0.75, { wet: 0.4 }); if (e.alley || e.dunk) d.hit('slam', 0.5 + big * 0.2, { wet: 0.35 }); else if (!e.swish) d.hit('board', 0.3, { rate: 0.9 }); d.hit('drum', 0.35 + big * 0.35, { rate: tuned(d, 43, 2), vary: 0, at: 0.02, wet: 0.4 });
      if (!x.us) { d.hit('groan', 0.34, { at: 0.12, wet: 0.5 }); d.hit('roar', 0.16 + (x.big ? 0.06 : 0), { at: 0.3, cut: 1500, wet: 0.9 }); if (some(0.5)) d.hit('claps', 0.12, { at: 0.5, cut: 1800 }); d.chime(2, 0.17, { from: 55, down: true, at: 0.18, gap: 0.14 }); return d.swell(0.4, 1.4); }
      d.hit('roar', 0.42 + (x.big ? 0.12 : 0), { at: 0.1, wet: 0.6 }); d.chime(e.pts >= 3 ? 4 : 3, 0.24, { from: 67, at: 0.14, gap: 0.09 }); d.swell(1, 2.6);
      if (e.swish) { d.hit('ooh', 0.3, { at: 0.03, wet: 0.6 }); d.hit('fingers', 0.09, { at: 0.55, wet: 1 }); } if (e.alley || e.dunk) { d.hit('crash', 0.26, { at: 0.03, wet: 0.4 }); d.hit(pick('flourish', 'hey'), 0.4, { at: 0.55, wet: 0.4 }); } // caught out of the air: cymbals, and the drums answer
      if (e.three || e.pts >= 3) d.hit('paper', 0.36, { at: 0.35, wet: 0.3 }); pick(() => d.hit('claps', 0.4, { at: 0.35, wet: 0.3 }), () => { d.hit('hey', 0.36, { at: 0.75, wet: 0.5 }); d.hit('hey', 0.4, { at: 1.15, wet: 0.5 }); }, () => { d.hit('claps', 0.32, { at: 0.5 }); d.hit('fingers', 0.08, { at: 0.8, wet: 1 }); })();
    },
    count(d, e) { desk = d; const first = d.held; d.hit(e.n % 2 ? 'tick' : 'tock', first ? 0.55 : 0.3, { vary: 0 }); if (!first) return d.bell([d.key + 60], 0.1, { len: 0.12 }); d.bell([d.key + 60], 0.26, { len: 0.2 }); d.hit('drum', 0.3 + (3 - e.n) * 0.1, { vary: 0, rate: 0.9 + (3 - e.n) * 0.06, wet: 0.4 }); d.swell(0.4, 0.7); },
    go(d, e) { if (!e.start) return d.hit('whistle', 0.05, { rate: 1.06, wet: 0.6 }); d.bell([d.key + 67, d.key + 72], 0.28, { gap: 0.02, last: 0.6 }); d.hit('whistle', 0.12, { wet: 0.6 }); d.hit('drum', 0.7, { vary: 0, wet: 0.4 }); d.hit('crash', 0.22, { wet: 0.4 }); d.hit('roar', 0.32, { at: 0.08, wet: 0.5 }); d.swell(1, 2); },
    tick(d, e) { side ^= 1; const end = e.n < 4; d.hit(end || side ? 'tick' : 'tock', end ? 0.6 : 0.34, { rate: end ? 1.05 + (3 - e.n) * 0.12 : 1, vary: 0 }); if (end) { d.bell([d.key + 67 + (3 - e.n) * 2], 0.13, { len: 0.12 }); d.hit('drum', 0.3, { vary: 0, rate: 1 + (3 - e.n) * 0.1 }); d.swell(0.8, 1.1); } },
    buzzer(d) { d.dip(0.25, 1.5); d.hit('horn', 0.4, { vary: 0, wet: 0.5 }); d.swell(0.8, 1.5); },
    overtime(d) { d.dip(0.5, 1.2); d.hit('roll', 0.5, { vary: 0, wet: 0.3 }); d.hit('ooh', 0.35, { at: 0.1, wet: 0.5 }); d.hit('crash', 0.26, { at: 1.22, wet: 0.4 }); d.swell(1, 2); },
    over(d, e, x) {
      const won = e.winner === undefined || e.winner === x.me.team; d.dip(0.12, 3); if (!e.quiet) d.hit('horn', 0.36, { vary: 0, wet: 0.5 }); d.motif(won, 0.34, { at: 0.75, step: won ? 0.14 : 0.2 }); d.swell(won ? 1 : 0.4, 4);
      if (won) { d.hit('flourish', 0.42, { at: 0.2, wet: 0.3 }); d.hit('roar', 0.55, { at: 0.35, wet: 0.6 }); d.hit('drum', 0.7, { at: 1.17, vary: 0, wet: 0.4 }); d.hit('crash', 0.3, { at: 1.17, wet: 0.4 }); d.hit('paper', 0.45, { at: 1.25, wet: 0.3 }); d.hit('claps', 0.42, { at: 1.2, wet: 0.3 }); d.hit('fingers', 0.09, { at: 1.7, wet: 1 }); d.hit('roar', 0.4, { at: 1.9, wet: 0.6 }); }
      else { d.hit('groan', 0.42, { at: 0.35, wet: 0.6 }); d.hit('drum', 0.4, { at: 0.75, vary: 0, rate: 0.84, wet: 0.5 }); d.hit('drum', 0.34, { at: 1.47, vary: 0, rate: 0.75, wet: 0.5 }); d.hit('claps', 0.14, { at: 1.6, cut: 1600, wet: 0.6 }); d.hit('roar', 0.14, { at: 1.1, cut: 1100, wet: 1 }); }
    },
  },
};
