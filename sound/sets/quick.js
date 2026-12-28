// Quick Flick: first light on a roof, or a blackout with only the headlights on. Everything is air and light plastic: short, crisp and gone.
import * as F from '../family.js';
import { PI, TAU, LO, sin, cos, exp, min, max, floor, rnd, hiss, clamp, wave, Filt, ring, burst, drop, breath, osc, sine, saw, squeal, drive, many, space } from '../draw.js';
import { songs, play, kit, loud } from './quick.songs.js';

const off = (by) => 1 + hiss() * by, bump1 = (u, at, a, z) => (u < at ? 0 : min(1, (u - at) / a) * exp(-max(0, u - at - a) / z)); // a random nudge; a puff that starts at `at`, opens in `a` and dies in `z`
const seat = (c, i, x, p) => { const a = (clamp(p, -1, 1) + 1) * PI / 4; c[0][i] += x * cos(a); c[1][i] += x * sin(a); }; // put one sample somewhere between the ears

// ── air ──
// One flip. The wheels whip over and cut the air twice, the second cut higher and closer. way: -1 or 1 crosses your head, 0 opens out from the middle. fold: the same air drawn back in, falling, shut with a soft clap
const blade = ({ k = 0, way = 0, fold = false }) => wave(0.34, (c, n, sr) => {
  const A = new Filt(1.5, sr), B = new Filt(6, sr), W = [0, 1].map(() => new Filt(1.1, sr)), L = new Filt(0.8, sr), p = off(0.14), t2 = (0.05 + 0.017 * (k % 3)) * off(0.12), first = [0.75, 0.35, 1][k % 3], end = 0.032 * off(0.25), sing = 0.22 + 0.2 * (k & 1);
  for (let i = 0; i < n; i++) {
    const u = i / sr, a = bump1(u, 0.002, 0.012, 0.02), b = bump1(u, t2, 0.02, end), x = hiss(), go = clamp(u / 0.17);
    const f = p * (fold ? [3300, 2300, 4300][k] * exp(-u / [0.075, 0.1, 0.05][k]) + 480 : 680 + 1100 * exp(-(((u - 0.014) / 0.02) ** 2)) + [2100, 2700, 1750, 2350][k] * exp(-(((u - t2 - 0.024) / 0.036) ** 2)));
    const v = fold ? min(1, u / 0.05) ** 1.5 * (u < 0.125 ? 1 : exp(-(u - 0.125) / 0.012)) : a * first + b, s = (A.run(x, f).band + B.run(x, f * 1.45).band * sing) * v * 1.4;
    seat(c, i, s, way * (1.7 * go - 0.85)); const w = way ? 0.18 : fold ? 0.75 * (1 - go) : 0.2 + 0.6 * go; for (const [e, d] of c.entries()) d[i] += W[e].run(hiss(), f * 0.8).band * v * w; // the rest of the air, wide or narrow
    const y = L.run(x, 260).low * 1.6 * (a * 0.5 + b * 0.8); c[0][i] += y; c[1][i] += y;
  }
  if (fold) for (const d of c) { burst(d, sr, 1250 * p, 420, 0.009, 1.1, { at: 0.128 }); drop(d, sr, 240 * p, 150, 0.01, 0.02, 0.5, 0.128); } else for (const d of c) burst(d, sr, 6000, 4000, 0.004, 0.18, { kind: 'high', at: t2 + 0.012 }); // the tip of the blade
}, { ch: 2 });
// the stick springing back to the middle: two bits of plastic and a very small spring
const spring = (k) => wave(0.12, ([d], n, sr) => { const p = off(0.12), t = 0.013 + 0.004 * (k % 3); for (const [at, v, q] of [[0, 1, 1], [t, 0.6, 1.22]]) { ring(d, sr, [[930 * p * q, 0.5, 0.007], [1780 * p * q, 0.5, 0.006], [3420 * p * q, 0.35, 0.004]], at, v); burst(d, sr, 4300, 2600, 0.0018, v * 0.9, { at }); } osc(d, sr, sine, (u) => (640 + 1500 * exp(-u / 0.009)) * p, (u) => 0.22 * exp(-u / 0.02), { at: t }); });
// the ball leaving: a pat of leather, then its seams fluttering as it spins up and away: a climb, a snap, a slow heavy one, one that dives, one that is over at once
const loft = ({ k = 0, sec = 0.44, small = 0 }) => wave(sec, (c, n, sr) => {
  const A = [0, 1].map(() => new Filt(1.3, sr)), N = [0, 1].map(() => new Filt(6, sr)), p = off(0.08), [lo, up, r, deep, die, edge] = [[640, 2300, 30, 0.6, 0.26, 0.5], [1900, 2600, 52, 0.4, 0.15, 0.25], [420, 1000, 17, 0.9, 0.36, 0.7], [3100, -2300, 38, 0.55, 0.17, 0.9], [900, 900, 24, 0.75, 0.2, 0.15]][k % 5]; let ph = rnd();
  for (let i = 0; i < n; i++) { const u = i / sr, f = p * (lo + up * min(1, u / (sec * 0.6)) ** 0.7); ph += (13 + r * exp(-u / 0.2)) / sr; const v = min(1, u / 0.01) * exp(-u / (sec * die)) * (1 - deep + deep * max(0, sin(TAU * ph)) ** 0.7), x = hiss(); c.forEach((d, s) => { const y = x * 0.6 + hiss() * 0.5; d[i] = (A[s].run(y, f).band + N[s].run(y, f * 1.5).band * edge) * v * [2.4, 2.4, 3.2, 2.2, 3.4][k % 5]; }); }
  for (const d of c) { drop(d, sr, 340 * p, 175 * p, 0.012, 0.018, 0.5 - small * 0.15); burst(d, sr, 2300 * p, 1100, 0.006, 1.1 - small * 0.4); }
}, { ch: 2 });
// every pigeon on the roof going up at once
const wings = (k) => wave(1.6, (c, n, sr) => { for (let b = 0; b < 7 - k * 3; b++) { let t = 0.02 + rnd() * (0.22 + k * 0.3), gap = (0.062 + rnd() * 0.03) * (1 + k * 0.45), x = hiss() * 0.9, v = 0.5 + rnd() * 0.5; const f = (900 + rnd() * 900) * (1 - k * 0.42), to = hiss() * 0.6; while (t < 1.45) { const at = floor(t * sr), Q = new Filt(1.1, sr), m = floor(0.05 * sr), e = v * exp(-t / 0.55); for (let i = 0; i < m && at + i < n; i++) { const u = i / m; seat(c, at + i, Q.run(hiss(), f * (1.7 - u)).band * sin(PI * u ** 0.6) ** 2 * e, x); } x += to * gap * 2; t += gap * off(0.12); gap *= 1.012; } } }, { sr: LO, ch: 2 });

// ── light plastic ──
// two thin shells: a hollow tick with bits that jump after it. hard: how much of the body you hear
const clack = ({ k = 0, hard = 1, bits = 3, pitch = 1 }) => wave(0.12 + 0.16 * hard, ([d], n, sr) => { const p = pitch * off(0.15); if (hard > 0.4) drop(d, sr, 240 * p, 128 * p, 0.016, 0.026, 0.6 * hard); ring(d, sr, [[392, 0.55, 0.022], [668, 0.55, 0.026], [1105, 0.4, 0.019], [1870, 0.26, 0.012], [2900, 0.1, 0.008]].map(([f, a, t]) => [f * p * off(0.05), a * (0.35 + rnd()), t * (0.7 + hard * 0.5)])); burst(d, sr, 2500 * off(0.2), 950, 0.006, 1.1); let t = 0.016 + rnd() * 0.02; for (let i = 0; i < bits; i++) { ring(d, sr, [[(900 + rnd() * 900) * p, 0.5, 0.007], [(2100 + rnd() * 1300) * p, 0.3, 0.004]], t, 0.5 * 0.72 ** i); burst(d, sr, 3300, 2200, 0.002, 0.4 * 0.7 ** i, { at: t }); t += (0.013 + 0.02 * rnd()) * (1 + i * 0.25); } });
const tumble = (k) => wave(0.7, ([d], n, sr) => { let t = 0; for (let i = 0; i < 6; i++) { const p = off(0.22), v = 0.8 ** i; drop(d, sr, 190 * p, 98 * p, 0.018, 0.04, v, t); ring(d, sr, [[405 * p, 0.5, 0.024], [760 * p, 0.45, 0.02], [1390 * p, 0.3, 0.014]], t, v); burst(d, sr, 2100, 800, 0.008, v, { at: t }); t += (0.055 + 0.018 * i) * off(0.25); } breath(d, sr, (u) => 1300 - 1100 * u, (u) => 0.2 * exp(-u / 0.2) * (0.5 + 0.5 * sin(TAU * 11 * u))); }); // over and over
const slap = (k) => wave(0.26, ([d], n, sr) => { const p = off(0.09); burst(d, sr, 3400 * off(0.15), 1300, 0.011, 2.1); drop(d, sr, 360 * p, 168 * p, 0.014, 0.034, 0.95); ring(d, sr, [[545, 0.45, 0.026], [905, 0.4, 0.022], [1480, 0.25, 0.014], [2370, 0.12, 0.009]].map(([f, a, t]) => [f * p, a * (0.4 + rnd()), t])); burst(d, sr, 1700, 700, 0.035, 0.45); ring(d, sr, [[1190 * p, 0.35, 0.01]], 0.024 + rnd() * 0.014); drive(d, 1.25); }); // leather knocked off plastic, hard
const pat = (k) => wave(0.13, ([d], n, sr) => { const p = off(0.1); drop(d, sr, 300 * p, 178 * p, 0.01, 0.018, 0.8); burst(d, sr, 1500 * p, 800, 0.006, 1.1); ring(d, sr, [[1240 * p, 0.3, 0.008], [2270 * p, 0.2, 0.005]], 0.012 + 0.01 * rnd(), 0.8); }); // leather into a plastic cradle
const pane = (k) => wave(0.42, ([d], n, sr) => { const p = off(0.08), a = [1, 0.5, 0.8, 0.3, 0.65][k % 5]; drop(d, sr, 185 * p, 96 * p, 0.014, 0.045, 1); ring(d, sr, [[262, 0.55, 0.06], [521, 0.4 * a, 0.05], [883, 0.35, 0.045], [1460, 0.26 * a, 0.05], [2330, 0.14, 0.035], [3610, 0.08 * a, 0.02]].map(([f, v, t]) => [f * p * off(0.02), v, t])); burst(d, sr, 1900, 800, 0.005, 1); ring(d, sr, [[1010 * p, 0.2, 0.012], [1720 * p, 0.14, 0.01]], 0.035 + rnd() * 0.02); }); // the clear wall round the court, loose in its frame
const touch = (k) => wave(0.2, ([d], n, sr) => { const p = off(0.12); drop(d, sr, 165 * p, 88 * p, 0.018, 0.035, 0.9); burst(d, sr, 1100, 420, 0.012, 0.8); squeal(d, sr, 1020 * p, 830, 0.045, 0.25, 0.012); ring(d, sr, [[840 * p, 0.2, 0.012], [1500 * p, 0.12, 0.009]], 0.04 + rnd() * 0.02); }); // four small tyres meeting hard paint
const dial = () => wave(0.09, ([d], n, sr) => { ring(d, sr, [[1210, 0.6, 0.009], [2050, 0.4, 0.006], [560, 0.5, 0.011]]); burst(d, sr, 3600, 2000, 0.002, 0.7); ring(d, sr, [[1580, 0.4, 0.006]], 0.021, 0.7); }); // one notch of a kitchen timer

// ── people and officials: about eight early risers ──
const gasp = (k) => wave(0.42, ([d], n, sr) => breath(d, sr, (u) => (900 + 1500 * u / 0.3) * [1, 1.15][k], (u) => min(1, u / 0.16) ** 1.4 * (u < 0.22 ? 1 : exp(-(u - 0.22) / 0.03)), { q: 1.7 }), { sr: LO }); // a few people breathing in
const canister = ({ notes = [293.7, 369.99, 440, 588.6], sec = 0.95 } = {}) => wave(sec + 0.4, ([d], n, sr) => { const T = new Filt(1.2, sr), Z = new Filt(1.2, sr), ph = notes.map(() => rnd()); let w = 0; for (let i = 0; i < n; i++) { const u = i / sr, press = min(1, u / 0.02) * (u < sec ? 1 - 0.08 * u : exp(-(u - sec) / 0.035)); w = w * 0.998 + hiss() * 0.002; let s = 0; for (let j = 0; j < notes.length; j++) { const st = notes[j] * (1 - 0.1 * exp(-u / 0.03) - (u > sec ? (u - sec) * 1.6 : 0) + w * 0.15) / sr; ph[j] = (ph[j] + st) % 1; s += saw(ph[j], st) * [1, 0.6, 0.85, 0.35][j]; } const air = u < sec ? 0.1 + 0.8 * exp(-u / 0.02) : 0.5 * exp(-(u - sec) / 0.09); d[i] = T.run(Math.tanh(s * 1.3), 700 + 2700 * press).low * press + Z.run(hiss(), 4200).band * air * 0.5; } }); // a small can of air with a trumpet on top. It is drawn in D and played in the key of the song

const wind = () => wave(5.5, (c, n, sr) => c.forEach((d, s) => { const A = new Filt(0.7, sr), R = [[610, 9], [905, 11]].map(([f, q]) => [new Filt(q, sr), f]); let a = 0, b = 0; for (let i = 0; i < n; i++) { if (!(i & 31)) { a = a * 0.9988 + hiss() * 0.017; b = b * 0.9975 + hiss() * 0.018; } const g = clamp(0.5 + a * 1.4, 0.08, 1.6), x = hiss(); d[i] = A.run(x, 380 * 2 ** clamp(a * 1.6, -1, 1)).band * g; for (const [q, f] of R) d[i] += q.run(x, f * 2 ** clamp(b * 0.5 + a * 0.4, -0.5, 0.5)).band * g * g * 0.5; } }), { sr: LO, ch: 2, loop: 0.7 }); // thin and cool, now and then finding the note of a railing

// ── far away, by day ──
const note = (d, sr, at, len, f, vol, { rasp = 0, two = 0.08 } = {}) => { const s = floor(at * sr), n = min(d.length, s + floor(len * sr)); let p = 0, q = 0; for (let i = max(0, s); i < n; i++) { const u = (i - s) / sr, x = u / len; q += TAU * 118 / sr; p += TAU * f(x) * (1 + rasp * 0.05 * sin(q)) / sr; d[i] += (sin(p) + two * sin(2 * p)) * vol * sin(PI * min(1, x) ** 0.7) * (1 - rasp * 0.4 * (1 + sin(q)) / 2); } }; // one breath of a bird
const robin = (k) => wave(1.9, ([d], n, sr) => { let t = 0.02; const m = 5 + k; for (let i = 0; i < m && t < 1.6; i++) { const f = 2300 + rnd() * 1900, to = f * (0.72 + rnd() * 0.6), kind = floor(rnd() * 3), len = 0.07 + rnd() * 0.13, v = (0.5 + rnd() * 0.5) * (1 - i / m * 0.5); if (kind === 0) for (let j = 0; j < 4; j++) note(d, sr, t + j * 0.034, 0.03, (x) => f + (to - f) * x, v * 0.8); else if (kind === 1) note(d, sr, t, len, (x) => f + (to - f) * sin(x * PI * 0.6), v); else note(d, sr, t, len * 1.3, (x) => f * (1 + 0.05 * sin(x * 22)) + (to - f) * x, v); t += (kind ? len : 0.14) + 0.03 + rnd() * 0.12; } }); // thin, quick and never the same phrase
const blackbird = (k) => wave(2, ([d], n, sr) => { let t = 0.02, f = 1750 + rnd() * 300; for (let i = 0; i < 4 + (k & 1); i++) { const to = 1500 + rnd() * 1100, len = 0.13 + rnd() * 0.17, a = f; note(d, sr, t, len, (x) => a + (to - a) * x * x * (3 - 2 * x), 0.7 + rnd() * 0.3, { two: 0.15 }); f = to; t += len * 0.9 + rnd() * 0.06; } for (let i = 0; i < 5; i++) note(d, sr, t + 0.05 + i * 0.045, 0.04, (x) => 3400 + 1500 * ((i * 0.37 + k * 0.2) % 1) - 900 * x, 0.28, { rasp: 1 }); }); // slow and round, with a scratch at the end
const sparrow = (k) => wave(1.3, ([d], n, sr) => { let t = 0.01; for (let i = 0; i < 3 + k; i++) { const f = (3100 + 500 * rnd()) * (i & 1 ? 0.9 : 1), v = 0.6 + rnd() * 0.4; note(d, sr, t, 0.05 + rnd() * 0.03, (x) => f * (1 + 0.35 * sin(PI * x)), v, { rasp: 1, two: 0.25 }); t += 0.13 + rnd() * 0.2; } }); // chips on the gutter
const pigeon = (k) => wave(2.1, ([d], n, sr) => { const f = [395, 440][k]; for (const [t, len, r, v] of k ? [[0, 0.24, 0.96, 0.6], [0.32, 0.62, 1.07, 1], [1.05, 0.3, 0.98, 0.6], [1.45, 0.4, 0.94, 0.45]] : [[0, 0.5, 1.05, 1], [0.62, 0.2, 0.97, 0.5], [0.92, 0.55, 1.02, 0.8]]) note(d, sr, t, len, (x) => f * r * (1 + 0.05 * sin(PI * x)), v, { rasp: 0.6, two: 0.3 }); const N = new Filt(3, sr); for (let i = 0; i < n; i++) d[i] += N.run(hiss() * Math.abs(d[i]), 800).band * 0.5; }, { sr: LO });
const steeple = () => wave(3.8, (c, n, sr) => c.forEach((d, s) => { for (const [t, v] of [[0.02, 1], [1.9, 0.7]]) { ring(d, sr, [[146.8, 0.4, 1.1], [293.7, 0.6, 0.9], [293.7 * (1.002 + s * 0.002), 0.4, 0.8], [369.4, 0.35, 0.5], [440, 0.3, 0.45], [589, 0.45, 0.5], [883, 0.18, 0.25], [1179, 0.12, 0.16]], t, v); burst(d, sr, 900, 500, 0.012, 0.25 * v, { at: t }); } }), { sr: LO, ch: 2 }); // a church two streets off
const rails = () => wave(4.96, (c, n, sr) => { const R = [0, 1].map(() => new Filt(0.8, sr)), T = [0, 1].map(() => new Filt(2, sr)); for (let i = 0; i < n; i++) { const u = i / sr, e = sin(PI * u / 4.96) ** 1.6, g = u % 0.62, h = exp(-g / 0.05) + (g > 0.13 ? 0.8 * exp(-(g - 0.13) / 0.05) : 0), k = clamp(u / 4.96); c.forEach((d, s) => { const w = s ? k : 1 - k; d[i] = (R[s].run(hiss(), 230).low * 0.9 + T[s].run(hiss(), 620).band * (0.12 + h * 0.8)) * e * (0.45 + 0.55 * w); }); } }, { sr: LO, ch: 2 }); // da-dum, da-dum, over the bridge
const coast = (k) => wave(1.8, (c, n, sr) => { let t = 0.02, r = 30 + k * 6; while (t < 1.7) { const m = floor(0.012 * sr), s = floor(t * sr), f = 2350 * off(0.03), v = min(1, t / 0.15) * min(1, (1.75 - t) / 0.7), p = (k ? -1 : 1) * (t - 0.85); for (let i = 0; i < m && s + i < n; i++) { const u = i / sr; seat(c, s + i, (sin(TAU * f * u) + 0.6 * sin(TAU * f * 1.61 * u) + hiss() * 0.4 * exp(-u / 0.001)) * exp(-u / 0.0022) * v, p); } t += 1 / r; r *= k ? 0.985 : 0.976; } }, { ch: 2 }); // somebody rolling by on a bicycle
const shutter = () => wave(1.7, ([d], n, sr) => { let t = 0.02, i = 0; while (t < 1.1) { ring(d, sr, [[610 * off(0.06), 0.4, 0.014], [1330 * off(0.06), 0.35, 0.01], [2380 * off(0.05), 0.2, 0.007]], t, 0.35 + 0.65 * rnd()); burst(d, sr, 1700, 1200, 0.005, 0.5, { at: t }); t += 0.045 - 0.017 * sin(PI * t / 1.1); i++; } drop(d, sr, 190, 92, 0.02, 0.07, 1.1, 1.14); ring(d, sr, [[430, 0.5, 0.09], [870, 0.3, 0.07]], 1.14); }, { sr: LO }); // the first shop opening

// ── far away, in the blackout ──
const throat = (d, sr, at, len, f, vol, form, rough) => { const s = floor(at * sr), n = min(d.length, s + floor(len * sr)), Q = form.map(() => new Filt(3.5, sr)); let p = 0, w = 0; for (let i = s; i < n; i++) { const x = (i - s) / sr / len, e = min(1, x / 0.12) * (1 - x) ** 0.7; w = w * 0.98 + hiss() * 0.02; p += f(x) * (1 + w * rough) / sr; p -= floor(p); const y = saw(p, 0.02) + hiss() * rough; Q.forEach((q, j) => { d[i] += q.run(y, form[j] * (0.85 + 0.25 * sin(PI * x))).band * e * vol / (1 + j * 0.6); }); } };
const dog = (k) => wave(1.5, ([d], n, sr) => { let t = 0.01; for (let i = 0; i < [2, 1, 3][k]; i++) { throat(d, sr, t, 0.15 * off(0.15), (x) => [330, 250, 420][k] * (1 + 0.6 * sin(PI * x ** 0.6)), 1 - i * 0.12, [[640, 1250, 2300], [520, 1000, 1900], [780, 1600, 2700]][k], 0.6); t += 0.27 + rnd() * 0.22; } }, { sr: LO });
const fox = (k) => wave(1.5, ([d], n, sr) => { throat(d, sr, 0.01, 0.62, (x) => 620 + 330 * sin(PI * x ** 0.7), 1, [980, 1700, 2900], 0.9); if (k) throat(d, sr, 0.85, 0.42, (x) => 640 + 220 * sin(PI * x), 0.6, [980, 1700, 2900], 0.9); }, { sr: LO });
const moth = (k) => wave(1.6, ([d], n, sr) => { const N = new Filt(1.2, sr); for (let i = 0; i < n; i++) { const u = i / sr, on = max(0, sin(u * (5 + k) + k * 2)) ** 2; d[i] = N.run(hiss(), 1500).band * (0.5 + 0.5 * sin(TAU * 34 * u)) ** 3 * on * 0.5; } for (let i = 0; i < 4 + k * 2; i++) { const t = rnd() * 1.4; ring(d, sr, [[2650 * off(0.04), 0.5, 0.012], [4100, 0.25, 0.007]], t, 0.4 + rnd() * 0.6); burst(d, sr, 1500, 900, 0.004, 0.5, { at: t }); } }); // paper wings against the glass of a lamp
const flicker = (k) => wave(1.5, ([d], n, sr) => { let t = 0.02; for (let i = 0; i < 3 + k; i++) { ring(d, sr, [[3050 * off(0.02), 0.4, 0.02], [4630 * off(0.02), 0.25, 0.013], [1540, 0.2, 0.012]], t, 0.5 + rnd() * 0.5); const len = 0.03 + rnd() * 0.12 * (i + 1) / 2; osc(d, sr, (p) => Math.tanh(6 * sin(TAU * p)) * (0.6 + 0.4 * sin(TAU * p * 5)), 100, (u) => 0.12 * min(1, u / 0.003) * min(1, max(0, len - u) / 0.004), { at: t + 0.01, len }); t += len + 0.08 + rnd() * 0.22; } }); // a tube light trying to come back
const beam = () => wave(4.6, (c, n, sr) => { const A = [0, 1].map(() => new Filt(0.7, sr)); for (let i = 0; i < n; i++) { const u = i / sr, x = (u - 2.1) / 0.75, e = 1 / (1 + x * x), k = clamp(u / 4.2); c.forEach((d, s) => { d[i] = A[s].run(hiss(), 260 + 620 * e - 60 * x * e).band * e * min(1, (4.6 - u) * 2) * (0.35 + 0.65 * (s ? k : 1 - k)); }); } }, { sr: LO, ch: 2 }); // one car, with its lights on
const relay = () => wave(1.5, (c, n, sr) => c.forEach((d, s) => { for (const t of [0, 0.031]) { ring(d, sr, [[520, 0.5, 0.02], [1240, 0.4, 0.016], [2710, 0.25, 0.01]], t, t ? 0.6 : 1); burst(d, sr, 2600, 900, 0.005, 1, { at: t }); drop(d, sr, 170, 88, 0.014, 0.04, 0.8, t); } for (const [h, a] of [[1, 0.1], [2, 0.3], [3, 0.12], [4, 0.2], [6, 0.12], [8, 0.07], [12, 0.03]]) osc(d, sr, sine, 100 * h * (1 + (s - 0.5) * 0.002), (u) => a * min(1, u / 0.05) * exp(-u / 0.38) * (1 + 0.3 * sin(u * 47 + s)), { at: 0.04 }); breath(d, sr, (u) => 1200 + 2600 * min(1, u / 0.25), (u) => 0.16 * min(1, u / 0.18) * exp(-max(0, u - 0.18) / 0.22)); }), { sr: LO, ch: 2 }); // the big switch goes over and the lamps swell up
const mains = () => wave(2, (c, n, sr) => c.forEach((d, s) => { for (const [f, a] of [[100, 0.45], [200, 0.55], [200.5, 0.3], [300, 0.35], [400, 0.25], [400.5, 0.14], [600, 0.12], [800, 0.05]]) osc(d, sr, sine, f, a, { phase: s * 0.21 * (f % 7) }); }), { sr: LO, ch: 2, loop: 0 }); // a transformer behind a fence

// ── the car: wheels, tyres, and a motor you hardly hear ──
const spokes = () => wave(2, ([d], n, sr) => { const A = new Filt(1.3, sr), B = new Filt(0.7, sr); for (let i = 0; i < n + 0; i++) { const u = i / sr, a = 0.5 + 0.5 * sin(TAU * 21 * u), b = 0.5 + 0.5 * sin(TAU * 13 * u + 1); d[i] = A.run(hiss(), 1050 + 700 * a).band * (0.25 + 0.75 * a ** 2) + B.run(hiss(), 420).band * (0.4 + 0.4 * b); } }, { sr: LO, loop: 0.25 }); // spinning wheels fanning the air

const FAR = 54, dist = (e, x) => { const p = e.p, q = x.me?.p; return p && q ? clamp(1 - Math.hypot(p.x - q.x, (p.z ?? 0) - (q.z ?? 0)) / FAR, 0.25, 1) : 1; }, dice = () => Math.random(), one = (...a) => a[floor(dice() * a.length)], inKey = (d) => 2 ** ((((d.key + 4) % 12 + 12) % 12 - 6) / 12); // the horn, bent at most half an octave to the key of the song

export default {
  id: 'quick', songs, play, chime: [62, 66, 69, 73, 76, 78], bells: { inst: 'bells', from: 55, to: 95, len: 0.26 }, reach: 54,
  level: { music: loud, fx: 0.8, room: 0.42 }, first: 'flip flipl flipr spring grab bounce rim clack tap shoot net spokes motor',
  make: {
    ...kit,
    bounce: many(5, (k) => F.ball({ k, ground: 'hard', slap: 1.15, air: 1.6 })), rim: many(5, (k) => F.rim({ k, pitch: 1.1, long: 0.62, rattle: 0.8 })), board: many(3, (k) => F.board({ k, pitch: 1.2, glass: 0.7 })), wall: many(5, pane),
    net: many(3, (k) => F.net({ k, pitch: 1.1 })), swish: many(2, (k) => F.net({ k, perfect: true, pitch: 1.12 })), slam: () => F.slam({ pitch: 0.96 }),
    flip: many(4, (k) => blade({ k })), flipl: many(3, (k) => blade({ k, way: -1 })), flipr: many(3, (k) => blade({ k, way: 1 })), fold: many(3, (k) => blade({ k, fold: true })), spring: many(5, spring),
    shoot: many(5, (k) => loft({ k })), toss: many(2, (k) => loft({ k: k * 4, sec: 0.32, small: 1 })), grab: many(5, pat), smack: many(4, slap),
    clack: many(6, (k) => clack({ k, bits: 3 + (k % 3) })), tap: many(5, (k) => clack({ k, hard: 0.25, bits: 1 + (k & 1), pitch: 1.25 })), tumble: many(2, tumble), land: many(3, touch),
    wings: many(2, wings), relay, dial, gasp: many(2, gasp), whistle: () => F.whistle({ sec: 0.3, pitch: 1.12 }), horn: () => canister(),
    roar: many(3, (k) => F.roar({ k, n: 5 + k, sec: 1.9 + k * 0.2, hold: 0.25 + k * 0.12, girls: 0.1 })), claps: many(2, (k) => F.claps({ n: 42 + k * 22, sec: 2 + k * 0.4 })), groan: () => F.groan({ n: 7 }), ooh: () => F.ooh({ n: 8 }), whistler: many(2, (k) => F.whistler({ k: k + 1 })),
    motor: () => F.motor({ turn: 118, whine: 0.05, cogs: 5, grit: 0.5, body: 620 }), spokes, skid: () => F.skid({ pitch: 1.12 }),
    dawn: wind, drone: () => F.gust({ f: 170, q: 0.9, wild: 0.18, sec: 5 }), mains, murmur: () => F.murmur({ n: 4, sec: 5 }),
    robin: many(4, robin), blackbird: many(3, blackbird), sparrow: many(3, sparrow), pigeon: many(2, pigeon), steeple, rails, coast: many(2, coast), shutter,
    dog: many(3, dog), fox: many(2, fox), moth: many(2, moth), flicker: many(2, flicker), beam,
    hall: () => space(1.2, { tail: 0.22, dark: 1700, top: 6500, early: [0.019, 0.043, 0.087, 0.133], punch: 1.2 }),
  },
  motor: [
    { name: 'motor', rate: (s) => 0.6 + s.speed * 0.75 + (s.air ? 0.2 : 0), vol: (s) => 0.012 + s.pull * 0.075, cut: (s) => 420 + s.speed * 900 + s.pull * 1500 },
    { name: 'spokes', rate: (s) => 0.55 + s.speed * 0.6 + (s.flip ? 0.4 : 0) + (s.air ? 0.15 : 0), vol: (s) => 0.012 + min(1.2, s.speed) * 0.022 + s.pull * 0.055 + (s.flip ? 0.06 : 0) + (s.air ? 0.035 : 0), cut: (s) => 900 + s.speed * 1500 + (s.flip || s.air ? 2500 : 0) },
    { name: 'skid', rate: (s) => 0.85 + s.speed * 0.35, vol: (s) => (s.drift && s.speed > 0.25 ? 0.035 + 0.035 * min(1, s.speed) : 0), cut: () => 4200 },
  ],
  beds: { dawn: { base: 0.07, look: 'day' }, drone: { base: 0.07, look: 'night' }, mains: { base: 0.012, look: 'night' }, murmur: { base: 0.02, cheer: 0.09 } },
  idle: [
    { name: 'robin', every: [22, 60], vol: [0.03, 0.06], look: 'day' }, { name: 'blackbird', every: [30, 75], vol: [0.04, 0.07], look: 'day' }, { name: 'sparrow', every: [28, 70], vol: [0.025, 0.05], look: 'day' }, { name: 'pigeon', every: [40, 90], vol: [0.06, 0.1], look: 'day' },
    { name: 'steeple', every: [70, 140], vol: [0.05, 0.08], look: 'day', vary: 0, wet: 0.9 }, { name: 'coast', every: [55, 110], vol: [0.05, 0.08], look: 'day', wide: 0 }, { name: 'shutter', every: [80, 160], vol: [0.04, 0.06], look: 'day', wet: 0.9 }, { name: 'rails', every: [60, 130], vol: [0.08, 0.14], wide: 0.3 },
    { name: 'dog', every: [45, 90], vol: [0.04, 0.07], look: 'night', wet: 1 }, { name: 'fox', every: [80, 160], vol: [0.025, 0.045], look: 'night', wet: 1 }, { name: 'moth', every: [25, 60], vol: [0.03, 0.06], look: 'night', wet: 0.2 }, { name: 'flicker', every: [30, 75], vol: [0.03, 0.055], look: 'night' }, { name: 'beam', every: [35, 80], vol: [0.08, 0.13], look: 'night', wide: 0.2 },
  ],
  cues: {
    bounce(d, e, x) {
      const v = x.power, near = e.car ? x.near : 1;
      if (e.hit === 'rim') { const a = (0.1 + v * 0.42) * near; d.hit('rim', a, { wet: 0.5, rate: v < 0.3 ? 1.06 : 1, vary: 0.07, cut: v < 0.3 ? 3800 : 0 }); if (v > 0.55) d.hit('bounce', v * 0.3, { rate: 1.3 }); if (v > 0.6 && dice() < 0.4) d.hit('gasp', 0.12, { at: 0.06, wet: 0.4 }); }
      else if (e.hit === 'net') d.hit('net', 0.22, { rate: 1.2, cut: 5000 });
      else if (e.hit === 'board') d.hit('board', 0.16 + v * 0.55, { wet: 0.4 });
      else if (e.hit === 'wall') { d.hit('wall', 0.05 + v * 0.55, { rate: 1.08 - v * 0.14, vary: 0.08, wet: 0.35, cut: 1500 + v * 9000 }); if (v > 0.5) d.hit('tap', v * 0.2, { at: 0.05, rate: 0.8 }); }
      else if (e.hit === 'car') { d.hit('tap', 0.08 + v * 0.35, { rate: 0.85 }); d.hit('bounce', v * 0.45, { rate: 1.18 }); }
      else d.hit('bounce', 0.05 + v * 0.8, { rate: 1.05 - v * 0.08, vary: 0.06, wet: 0.12, cut: v < 0.25 ? 2200 : 0 });
    },
    grab(d, e, x) { d.hit('grab', 0.42 * x.near, { vary: 0.08 }); if (!x.own) return; if (dice() < 0.5) d.hit('spring', 0.1, { at: 0.03, rate: 0.75 }); d.bell(one(d.tones(1, 79), d.tones(1, 74), d.tones(2, 74).slice(1)), 0.07, { at: 0.01, len: 0.1, wet: 0.5 }); },
    flip(d, e, x) {
      const c = min(3, e.chain || 0), s = Math.sign(e.side || 0), v = 0.46 * x.near, pan = clamp(d.at + s * 0.4, -0.85, 0.85), up = 1 + c * 0.09, far = x.own ? 0 : 5200;
      d.hit('spring', 0.26 * x.near, { rate: (e.back ? 0.8 : 1 + s * 0.09) * up, pan, vary: 0.06 });
      d.hit(e.back ? 'fold' : s < 0 ? 'flipl' : s > 0 ? 'flipr' : 'flip', v * (e.back ? 1.1 : 1), { at: 0.012, rate: (1 + s * 0.06) * up, vary: 0.08, pan, wet: 0.12 + c * 0.1, cut: far });
      if (c) { d.hit('flip', 0.18 * c * x.near, { at: 0.1, rate: 1.25 * up, pan: -pan, wet: 0.4 }); if (x.own) d.bell(d.tones(c + 1, 74).slice(-1 - (c > 1)), 0.09 + c * 0.02, { at: 0.07, gap: 0.05, len: 0.12 }); } // a chain climbs and rings
      else if (x.own && dice() < 0.3) d.hit('tap', 0.09, { at: 0.17, rate: 1.2 });
    },
    land(d, e, x) { d.hit('land', 0.42 * x.near); if (x.power > 0.5) d.hit('tap', 0.2 * x.near, { at: 0.05 }); },
    shoot(d, e, x) { d.hit('shoot', 0.62 * x.near, { at: 0.03, rate: e.three ? 0.92 : 1.03, wet: 0.35 }); if (x.own) d.bell(d.tones(1, one(69, 74)), 0.06, { at: 0.05, len: 0.1, slide: -2 }); if (x.near > 0.5) d.swell(0.35, 0.9); },
    throw(d, e, x) { d.hit('toss', 0.36 * x.near, { at: 0.02 }); }, pass(d, e, x) { d.hit('toss', 0.3 * x.near, { rate: 1.18, wet: 0.2 }); if (x.own) d.bell(d.tones(1, 81), 0.05, { at: 0.12, len: 0.1 }); },
    inbound(d, e, x) { d.hit('grab', 0.16, { rate: 0.9 }); },
    bat(d, e, x) { d.hit('smack', 0.42 * x.near); d.hit('toss', 0.28 * x.near, { at: 0.03, rate: 1.1 }); },
    block(d, e, x) { d.hit('smack', 0.72, { wet: 0.4 }); d.hit('fold', 0.4, { at: 0.02, rate: 1.1 }); d.hit('gasp', 0.25, { at: 0.03 }); d.hit('ooh', 0.32, { at: 0.12, wet: 0.5 }); d.swell(0.8, 1.2); },
    thru(d, e, x) { d.hit('net', 0.4 * x.near, { rate: 0.85, wet: 0.4 }); d.hit('tap', 0.2 * x.near, { at: 0.08 }); },
    steal(d, e, x) { const v = max(0.55, x.near); d.hit('smack', 0.62 * v, { wet: 0.2 }); d.hit(one('flipl', 'flipr'), 0.4 * v, { at: 0.03, rate: x.lost ? 0.8 : 1.15 }); if (x.won) d.chime(2, 0.26, { from: 74, at: 0.06, gap: 0.07 }); else if (x.lost) d.chime(2, 0.2, { from: 62, down: true, at: 0.06, gap: 0.09 }); else d.hit('clack', 0.2 * v, { at: 0.05 }); d.swell(0.4, 0.8); },
    bump(d, e, x) { const v = x.power, n = dist(e, x); if (v < 0.4) d.hit('tap', (0.2 + v * 0.5) * n, { vary: 0.14, rate: one(0.88, 1, 1.12) }); else { d.hit('clack', (0.12 + v * 0.44) * n, { vary: 0.1, rate: 1.12 - v * 0.2, wet: v > 0.8 ? 0.25 : 0 }); if (v > 0.75) d.hit('spring', 0.14 * n, { at: 0.07, rate: 0.6 }); } },
    wreck(d, e, x) { d.hit('tumble', 0.6 * x.near, { at: 0.03, wet: 0.25 }); d.hit('flip', 0.3 * x.near, { rate: 0.7 }); if (x.near > 0.5) d.hit('ooh', 0.12, { at: 0.12, rate: 1.1 }); },
    miss(d, e, x) { d.hit('groan', x.own ? 0.16 : 0.08, { at: 0.05, wet: 0.4 }); },
    basket(d, e, x) {
      const us = x.us, big = x.big, three = e.pts === 3, v = us ? 1 : 0.55, night = d.look !== 'day'; d.dip(us ? 0.5 : 0.65, big ? 1 : 0.7);
      d.hit(e.swish ? 'swish' : 'net', (e.swish ? 1 : 0.8) * (us ? 1 : 0.8), { wet: 0.5 }); if (e.dunk) { d.hit('slam', 0.7 * v, { wet: 0.5 }); d.hit('tumble', 0.2, { at: 0.12 }); }
      if (e.swish) d.hit('gasp', 0.2, { at: 0.02 }); if (us && (big || three || e.swish)) { if (night) d.hit('relay', 0.42, { at: 0.12, wet: 0.5 }); d.hit('wings', night ? 0.16 : 0.5, { at: night ? 0.3 : 0.12, wet: 0.5 }); } else if (us && dice() < 0.4) d.hit(night ? 'flicker' : 'wings', 0.18, { at: 0.2, wet: 0.6 }); // the pigeons go up, or the lamps come on
      d.hit('roar', 0.42 * v * (big ? 1.2 : three ? 1 : 0.7), { at: 0.14, wet: 0.5, rate: us ? 1 : 0.93 }); d.hit('claps', 0.36 * v * (big || three ? 1.15 : 0.85), { at: 0.3, wet: 0.3 }); if (us && (big || (three && dice() < 0.6))) d.hit('whistler', 0.08, { at: 0.55, wet: 1 });
      d.swell(us ? 0.8 : 0.4, big ? 2.2 : 1.4); if (us) d.chime(three ? 4 : 3, 0.24, { from: big ? 74 : 69, at: 0.14, gap: big ? 0.065 : 0.08 }); else d.chime(2, 0.15, { from: 57, down: true, at: 0.16, gap: 0.12 }); if (us && big) d.chime(2, 0.1, { from: 81, at: 0.44, gap: 0.11 });
    },
    count(d, e) { d.bell([d.key + (d.key > 6 ? 60 : 72)], 0.24, { len: 0.16 }); d.hit('dial', 0.34, { vary: 0 }); d.hit('fold', 0.14, { at: 0.02, rate: 0.9 + 0.08 * (3 - (e.n || 1)) }); },
    go(d, e) { if (!e.start) { d.hit('spring', 0.16, { rate: 1.1 }); return; } const k = d.key + (d.key > 6 ? 60 : 72); d.bell([k - 5, k, k + 7], 0.3, { gap: 0.025, last: 0.7 }); d.hit('flipl', 0.55, { pan: -0.4 }); d.hit('flipr', 0.55, { at: 0.07, pan: 0.4, rate: 1.1 }); d.hit('whistle', 0.12, { wet: 0.7, vary: 0 }); d.hit('roar', 0.16, { at: 0.1, wet: 0.5 }); d.swell(0.6, 1); },
    tick(d, e) { const last = e.n < 4; d.hit('dial', last ? 0.5 : 0.42, { rate: last ? 1.12 : e.n & 1 ? 0.94 : 1, vary: 0 }); if (last) d.bell([d.key + (d.key > 6 ? 60 : 72) + [7, 2, 0][e.n - 1]], 0.25, { len: 0.12 }); },
    buzzer(d) { d.dip(0.3, 1.1); d.hit('horn', 0.4, { vary: 0, rate: inKey(d), wet: 0.6 }); },
    overtime(d) { d.hit('whistle', 0.1, { wet: 0.7, vary: 0 }); d.hit('gasp', 0.35); d.hit('ooh', 0.36, { at: 0.15, wet: 0.5 }); d.chime(4, 0.16, { from: 66, at: 0.2, gap: 0.12 }); d.hit(d.look === 'night' ? 'relay' : 'wings', 0.3, { at: 0.3, wet: 0.5 }); d.swell(1, 1.5); },
    over(d, e, x) {
      const won = e.winner === undefined || e.winner === x.me?.team, t = e.quiet ? 0.1 : 0.75, night = d.look !== 'day'; d.dip(0.15, 3); if (!e.quiet) d.hit('horn', 0.38, { vary: 0, rate: inKey(d), wet: 0.6 }); d.motif(won, won ? 0.34 : 0.26, { at: t + 0.1, from: 62 });
      if (won) { d.hit('roar', 0.5, { at: t, wet: 0.6 }); d.hit('claps', 0.46, { at: t + 0.15, wet: 0.3 }); if (night) d.hit('relay', 0.5, { at: t + 0.4, wet: 0.6 }); d.hit('wings', night ? 0.2 : 0.55, { at: t + 0.45, wet: 0.6 }); d.hit('whistler', 0.09, { at: t + 0.9, wet: 1 }); d.chime(4, 0.14, { from: 74, at: t + 0.85, gap: 0.07 }); d.hit('roar', 0.3, { at: t + 0.9, rate: 1.08, wet: 0.7 }); }
      else { d.hit('groan', 0.36, { at: t, wet: 0.5 }); d.hit('claps', 0.16, { at: t + 0.7, wet: 0.5, cut: 3000 }); d.hit('fold', 0.3, { at: t + 0.45, rate: 0.55, wet: 0.8 }); } // a few kind claps and the air going out of it
      d.swell(won ? 1 : 0.3, 3);
    },
  },
};
