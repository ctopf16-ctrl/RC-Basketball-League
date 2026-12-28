// Flip Shot: a smooth hard floor between neon tubes, with a dozen arcade kids round it. Real things, each with a thin electric shine on its edge.
import * as F from '../family.js';
import { many, space, wave, Filt, ring, burst, drop, drive, low, high, breath, squeal, whirr, voices, clapping, chorus, osc, sine, saw, pulse, TAU, PI, LO, sin, cos, exp, min, max, abs, floor, round, tanh, rnd, hiss, clamp, swell } from '../draw.js';
import { songs, play, kit, loud } from './flip.songs.js';

// ── what this place is made of ──
const off = (a) => 1 + hiss() * a, pick = (...a) => a[floor(Math.random() * a.length)];
const over = (b, sec, fill) => wave(sec, (c, n, sr) => { c.forEach((d, i) => { const x = b.out[i]; d.set(x.length > n ? x.subarray(0, n) : x); }); fill(c, n, sr); }, { ch: b.out.length, sr: b.sr }); // one of the league's own sounds with something added
const small = (b, by = 1.16) => ({ ...b, sr: round(b.sr * by) }); // the same people, not grown up yet: smaller throats, smaller hands
// the shine: a splinter of glassy tone, gone before you can call it a note
const glint = (d, sr, vol, { at = 0, f = 3200, to = f * 1.5, t = 0.016, rough = 1.41 } = {}) => { const s = round(at * sr), n = min(d.length, s + round(t * 7 * sr)); let p = 0, q = 0; for (let i = s; i < n; i++) { const u = (i - s) / sr, h = to + (f - to) * exp(-u / (t * 0.8)), e = exp(-u / t); p += TAU * h / sr; q += TAU * h * rough / sr; d[i] += sin(p + 1.9 * e * sin(q)) * vol * e * min(1, u / 0.0006); } };
// a tube buzzing at the end of its wire. f and vol: functions of seconds
const buzz = (d, sr, f, vol, { top = 2300, body = 620 } = {}) => { const A = new Filt(0.9, sr), B = new Filt(0.9, sr); let p = rnd(); for (let i = 0; i < d.length; i++) { const u = i / sr, v = vol(u); if (v < 1e-5) continue; const s = f(u) / sr; p += s; p -= floor(p); const x = pulse(p, s, 0.09) + hiss() * 0.12; d[i] += (A.run(x, top).band * 0.6 + B.run(x, body).band) * v; } };
// a tube being struck: glass, then the gas catching
const TUBE = [[1, 0.5, 0.05], [2.756, 0.6, 0.035], [5.4, 0.3, 0.018]];
const tube = (d, sr, at, vol, f = 1150) => { ring(d, sr, TUBE.map(([r, a, t]) => [f * r, a, t]), at, vol); glint(d, sr, vol * 0.5, { at: at + 0.004, f: f * 2.2, to: f * 3.4, t: 0.012 }); burst(d, sr, 5200, 3600, 0.004, vol * 0.8, { at }); };
// loose electricity: little cracks, thick at first and then thin
const crackle = (d, sr, vol, t, { at = 0, much = 900 } = {}) => { const s = round(at * sr), A = new Filt(1.1, sr); let hold = 0, f = 3000; for (let i = s; i < d.length; i++) { const u = (i - s) / sr, e = exp(-u / t); if (rnd() < much * e * e / sr) { hold = 0.5 + rnd(); f = 1700 + rnd() * 3900; } hold *= 0.985; d[i] += A.run(hiss() * hold, f).band * vol * e * 2; } };

// ── the star: the car goes over and the ball leaves on a sweep that climbs. Six ways up, no two alike ──
const CLIMB = [
  { sec: 0.32, a: 170, b: 700, way: (v) => v ** 1.5 },                                                   // straight up
  { sec: 0.38, a: 235, b: 830, way: (v) => v ** 1.7 - 0.2 * sin(min(1, v * 2.2) * PI) },                 // ducks first, then goes
  { sec: 0.42, a: 150, b: 640, way: (v) => v ** 1.1 + 0.075 * sin(TAU * 4.4 * v ** 1.4) * v },             // a corkscrew
  { sec: 0.36, a: 200, b: 760, way: (v) => 0.45 * min(1, v / 0.3) ** 2 + 0.55 * clamp((v - 0.45) / 0.5) ** 1.6 }, // two turns
  { sec: 0.34, a: 185, b: 720, way: (v) => 1.16 * sin(min(1, v * 1.15) * PI * 0.62) ** 1.5 },               // over the top and back a little
  { sec: 0.4, a: 135, b: 900, way: (v) => v ** 2.6 },                                                    // waits, then snaps
];
const fling = (k) => { const C = CLIMB[k], S = C.sec; return wave(S + 0.3, (c, n, sr) => {
  const at = (u) => C.a * (C.b / C.a) ** C.way(min(1, u / S)) * (u > S ? 1 + (k % 2 ? -0.9 : 1.1) * (u - S) : 1), e = (u) => (u < S * 0.8 ? 0.35 + 0.65 * (u / S / 0.8) ** 1.2 : exp(-(u - S * 0.8) / 0.06)) * min(1, u / 0.012);
  c.forEach((d, s) => { const A = new Filt(1.6, sr), B = new Filt(1.3, sr), H = new Filt(0.7, sr); let p = rnd(), q = rnd(), r = rnd(), w = 0;
    for (let i = 0; i < n; i++) { const u = i / sr, v = min(1, u / S), f = at(u); w = w * 0.996 + hiss() * 0.004; const a = f * (1 + w * 0.12) / sr, b = a * (s ? 1.009 : 0.992), g = a * 1.498; p = (p + a) % 1; q = (q + b) % 1; r = (r + g) % 1; const x = saw(p, a) * 0.5 + saw(q, b) * 0.5 + saw(r, g) * 0.28 * v, side = 0.75 + 0.25 * (s ? v : 1 - v);
      d[i] = (H.run(A.run(x + hiss() * 0.25, f * (2.2 + 3.4 * v)).low, 170).high * 0.5 + B.run(hiss(), f * 4.6 + 500).band * (0.55 + 0.5 * v)) * e(u) * side * (1 + 0.22 * sin(TAU * (7 + k) * v + s)); }
    drop(d, sr, 270, 140, 0.014, 0.026, 0.42); burst(d, sr, 1500, 700, 0.009, 0.6); // the ball leaving its cradle
    for (let j = 0; j < 4; j++) glint(d, sr, 0.1 - j * 0.018, { at: S * (0.72 + j * 0.13 * off(0.3)), f: C.b * (3 + j * 0.6 + rnd()), t: 0.018 }); });
  chorus(c, sr, { rate: 0.9 + k * 0.2, depth: 0.0016, mix: 0.45, late: 0.005 }); }, { sr: LO, ch: 2 }); };
// a flip with nothing to throw: tyres let go of the floor, the shell turns through the air (that is the beat in it), the motor runs free
const ROLL = [[0.36, 520, 1900, 1.6, 1.1], [0.42, 420, 1500, 2.1, 1.3], [0.33, 700, 2300, 1.2, 0.9], [0.4, 360, 2000, 2.6, 1], [0.38, 600, 1400, 1.8, 1.7], [0.45, 460, 2500, 1.5, 0.8]];
const roll = (k, back) => { const [sec, a, b, turns, q] = ROLL[k]; return wave(sec + 0.16, (c, n, sr) => { const spin = new Float32Array(n), top = 330 * off(0.16); whirr(spin, sr, (u) => 150 + (top - 150) * sin(min(1, u / sec) * PI * 0.72), (u) => min(1, u / 0.02) * exp(-max(0, u - sec * 0.6) / 0.08), { cogs: 5 + k % 3, whine: 0.16, grit: 0.5, body: 700 + k * 60 });
  c.forEach((d, s) => { breath(d, sr, (u) => { const v = min(1, u / sec), x = back ? 1 - v : v; return a + (b - a) * sin(x * PI * 0.66) ** 1.5; }, (u) => { const v = u / sec; return min(1, v / 0.28) ** 1.3 * exp(-max(0, v - 0.45) * 4.2) * (0.56 + 0.44 * cos(TAU * (turns * v + (s ? 0.3 : 0)))); }, { q });
    for (let i = 0; i < n; i++) d[i] += spin[i] * 0.16; squeal(d, sr, 1150 * off(0.12), 1600, 0.05 + rnd() * 0.03, 0.12); burst(d, sr, 1300, 420, 0.012, 0.5); drop(d, sr, 165 * off(0.1), 92, 0.02, 0.035, 0.22); glint(d, sr, 0.055, { at: sec * 0.4 * off(0.4), f: 2600 + rnd() * 1500, t: 0.03 }); }); }, { sr: LO, ch: 2 }); };
const fwip = (k) => wave(0.34, (c, n, sr) => { const S = 0.15 * off(0.25), f = 900 * off(0.25), way = k & 1 ? 1 : -1; c.forEach((d, s) => { breath(d, sr, (u) => f * (1 + 1.9 * sin(min(1, u / S) * PI * 0.6)), (u) => min(1, u / 0.012) * exp(-max(0, u - S * 0.5) / 0.045) * (s ? 0.9 : 0.75), { q: 1.5 }); osc(d, sr, saw, (u) => f * 0.3 * 2 ** (way * min(1, u / S) * 1.1), (u) => 0.12 * min(1, u / 0.01) * exp(-u / 0.06)); drop(d, sr, 240 * off(0.1), 130, 0.012, 0.03, 0.8); burst(d, sr, 1600, 800, 0.008, 0.8); glint(d, sr, 0.08, { at: S * 0.7, f: 3000 + rnd() * 1800 }); }); }, { ch: 2 }); // a pass, or a ball got rid of

// ── ball, hoop, cars ──
const RIMS = [[1, 1], [1.09, 0.7], [0.95, 1.1], [1.15, 0.55], [1.04, 0.85]];
const panel = (k) => wave(0.42, ([d], n, sr) => { const p = off(0.12) * (k & 1 ? 1.18 : 0.96), t = 0.04 * off(0.4); drop(d, sr, 170 * p, 88 * p, 0.018, 0.05, 1); ring(d, sr, [[242, 0.5, 0.06], [391, 0.42, 0.05], [702, 0.3, 0.035], [1480, 0.12, 0.022]].map(([f, a, l]) => [f * p * off(0.05), a * off(0.5), l])); burst(d, sr, 2100, 800, 0.006, 1.3); buzz(d, sr, () => 110 * (k > 2 ? 2 : 1), (u) => 0.32 * off(0.1) * min(1, u / 0.01) * exp(-u / t) * (u > 0.012 ? 1 : 0)); if (k % 2) for (const a of [0.05, 0.083]) burst(d, sr, 2700, 2200, 0.004, 0.28, { at: a * off(0.2), q: 2.5 }); }); // a clear wall with a lit strip along it: a thud, and the strip buzzes in its clips
const tap = (k) => wave(0.22, ([d], n, sr) => { const p = [1, 1.22, 0.84, 1.1, 0.93][k] * off(0.04); ring(d, sr, [[318, 0.6, 0.026], [547, 0.45, 0.022], [905, 0.3, 0.016], [1720, 0.13, 0.01]].map(([f, a, t]) => [f * p, a * off(0.55), t * off(0.3)])); drop(d, sr, 150 * p, 95 * p, 0.014, 0.028, 0.7); burst(d, sr, 1900 * p, 900, 0.005, 0.9); if (k > 1) ring(d, sr, [[610 * p, 0.35, 0.02], [1240 * p, 0.2, 0.012]], 0.034 * off(0.4), 0.7); }); // two shells touching
const bump = (k) => over(F.shell({ k, pitch: [1.12, 0.94, 1.28, 1.04, 0.86, 1.2][k], rattle: [10, 18, 6, 14, 20, 9][k] }), 0.5, ([d], n, sr) => { ring(d, sr, [[452, 0.42, 0.034], [793, 0.34, 0.026], [1370, 0.2, 0.016]].map(([f, a, t]) => [f * off(0.16), a * off(0.5), t])); burst(d, sr, 1700 * off(0.2), 800, 0.012, 0.6); if (k % 2) squeal(d, sr, 1250 * off(0.1), 980, 0.07, 0.22, 0.03); if (k % 3) glint(d, sr, 0.13, { at: 0.004, f: 4200 * off(0.2), to: 2500 }); });
const crumple = (k) => wave(1.05, (c, n, sr) => { const f0 = 330 * off(0.1), W = new Float32Array(n); whirr(W, sr, (u) => 60 + f0 * exp(-u / 0.24) * (1 + 0.12 * sin(TAU * 11 * u)), (u) => min(1, u / 0.03) * exp(-u / 0.3) * (0.7 + 0.3 * sin(TAU * 13 * u)), { cogs: 6, whine: 0.2, grit: 0.55, body: 640 }); c.forEach((d, s) => { let t = 0; for (let i = 0; i < 5; i++) { const v = 0.8 ** i * off(0.2), p = off(0.2); drop(d, sr, 140 * p, 66 * p, 0.022, 0.05, 0.9 * v, t); ring(d, sr, [[266 * p, 0.4, 0.04], [438 * p, 0.35, 0.035], [980 * p, 0.2, 0.02]], t, v * (s ^ i & 1 ? 0.7 : 1)); burst(d, sr, 1900, 800, 0.008, v, { at: t }); t += 0.09 + i * 0.022 + rnd() * 0.03; } for (let i = 0; i < n; i++) d[i] += W[i] * 0.5; crackle(d, sr, 0.35, 0.2, { at: 0.05 }); }); }, { sr: LO, ch: 2 }); // over it goes, end over end, and its motor gives up

// ── lights ──
const bank = (k) => wave(0.75, (c, n, sr) => { let t = 0.012; for (let i = 0; i < 5 + k; i++) { const f = 900 * [1, 1.19, 1.12, 1.41, 1.5, 1.34, 1.78][(i * (k + 1)) % 7] * off(0.04), s = k & 1 ? i / (4 + k) : 1 - i / (4 + k); c.forEach((d, j) => tube(d, sr, t, (0.35 + 0.1 * i) * (j ? 0.35 + s * 0.65 : 1 - s * 0.65) * exp(-i * 0.12), f)); t += (0.082 - i * 0.008) * off(0.15); } c.forEach((d) => { drop(d, sr, 210, 92, 0.012, 0.03, 0.8); burst(d, sr, 1500, 700, 0.005, 0.7); buzz(d, sr, () => 110, (u) => 0.2 * min(1, u / 0.25) * exp(-max(0, u - 0.25) / 0.12), { top: 2600 }); }); }, { ch: 2 }); // a row of tubes coming on one after another
const dim = (k) => wave(0.95 + k * 0.3, (c, n, sr) => c.forEach((d, s) => { const S = 0.3 + k * 0.12; buzz(d, sr, (u) => 34 + (k ? 165 : 220) * exp(-u / S) * (s ? 1.006 : 1), (u) => min(1, u / 0.015) * exp(-u / S) * (u > 0.12 && u < 0.16 ? 0.3 : 1), { top: 1500, body: 420 }); osc(d, sr, saw, (u) => 40 + 180 * exp(-u / S), (u) => 0.22 * min(1, u / 0.02) * exp(-u / (S * 0.8))); low(d, sr, (u) => 400 + 3200 * exp(-u / (S * 0.8))); drop(d, sr, 150, 60, 0.02, 0.05, 0.7); burst(d, sr, 1800, 700, 0.005, 0.5); tube(d, sr, 0.13, 0.1, 1300); }), { sr: LO }); // and going off again
const breaker = () => wave(0.5, ([d], n, sr) => { ring(d, sr, [[188, 0.6, 0.04], [431, 0.6, 0.03], [823, 0.45, 0.022], [1630, 0.25, 0.012]]); drop(d, sr, 170, 70, 0.02, 0.06, 1); burst(d, sr, 2300, 1100, 0.005, 1.1); ring(d, sr, [[1210, 0.3, 0.014], [2350, 0.2, 0.01]], 0.023, 0.8); buzz(d, sr, () => 110, (u) => (u > 0.03 ? 0.5 * exp(-(u - 0.03) / 0.09) : 0)); glint(d, sr, 0.12, { at: 0.03, f: 2400, t: 0.03 }); }); // one big switch thrown
const power = () => wave(1.7, (c, n, sr) => c.forEach((d, s) => { drop(d, sr, 180, 52, 0.05, 0.17, 0.85); burst(d, sr, 2600, 900, 0.02, 1); buzz(d, sr, (u) => 110 * (1 - 0.35 * exp(-u / 0.06)) * (s ? 1.004 : 1), (u) => 0.55 * min(1, u / 0.05) * exp(-u / 0.4), { top: 2500 }); breath(d, sr, (u) => 900 + 5200 * exp(-u / 0.4), (u) => 0.5 * min(1, u / 0.03) * exp(-u / 0.4), { q: 0.6 }); for (let i = 0; i < 9; i++) tube(d, sr, 0.02 + i * 0.035 * off(0.2), 0.34 * exp(-i * 0.12) * ((i ^ s) & 1 ? 1 : 0.4), 820 + i * 95 * off(0.1)); drive(d, 1.2); }), { sr: LO, ch: 2 }); // every light in the place at once
const tick = () => wave(0.16, ([d], n, sr) => { ring(d, sr, [[905, 0.7, 0.014], [1490, 0.4, 0.01], [402, 0.5, 0.018]]); burst(d, sr, 2700, 1700, 0.003, 0.7); ring(d, sr, [[1130, 0.3, 0.01], [1870, 0.2, 0.008]], 0.019, 0.6); }); // a relay closing
const horn = () => over(F.horn({ notes: [110, 220, 221.6, 329.6], sec: 1.15, bright: 2700 }), 1.55, ([d], n, sr) => { const v = (u) => 0.55 * min(1, u / 0.03) * (u > 1.15 ? exp(-(u - 1.15) / 0.05) : 1); buzz(d, sr, () => 110, v, { top: 2300, body: 700 }); });

// ── kids ──
const yell = (k) => small(wave(0.95, ([d], n, sr) => { const up = [(u) => 1 + 0.6 * min(1, u / 0.35), (u) => 1.45 - 0.35 * min(1, u / 0.4), (u) => 1.1 + 0.5 * sin(min(1, u / 0.5) * PI), (u) => 1.3 + 0.12 * sin(TAU * 5 * u), (u) => (u < 0.2 ? 1.15 : 1.5)][k], L = [0.45, 0.3, 0.5, 0.4, 0.55][k]; voices(d, sr, 1 + (k & 1), ['oo', 'eh', 'oo', 'ah', 'eh'][k], 0.45, up, (u, q) => { const t = u - q.late * 0.05; return t < 0 ? 0 : min(1, t / 0.05) * exp(-max(0, t - L) / 0.09) * (k === 4 && t > 0.17 && t < 0.22 ? 0.15 : 1); }); }, { sr: LO }), 1.22); // one or two of them, by themselves
const mitts = (k) => wave([2.1, 2.6][k], (c, n, sr) => clapping(c, sr, [66, 100][k], () => 0.05 + (rnd() + rnd() * rnd()) * [0.75, 1.1][k], { tone: [1250, 950][k], spread: [1700, 1100][k] }), { sr: LO, ch: 2 });

// ── the car on this floor ──
const tread = () => wave(1.9, ([d], n, sr) => { const A = new Filt(0.6, sr), B = new Filt(1.4, sr); let w = 0; for (let i = 0; i < n; i++) { const u = i / sr; w = w * 0.999 + hiss() * 0.0025; d[i] = A.run(hiss(), 520).low * (1 + w * 4) + B.run(hiss(), 1150).band * 0.22 * (0.6 + 0.4 * sin(TAU * 20 * u)); } }, { sr: LO, loop: 0.3 }); // rubber rolling on something very smooth
const slide = () => wave(2.1, ([d], n, sr) => { const A = new Filt(2.6, sr), B = new Filt(1, sr); let p = 0, q = 0, w = 0, g = 0, want = 0; for (let i = 0; i < n; i++) { if (!(i % 1700)) want = rnd() < 0.45 ? 0.1 : 0.5 + rnd() * 0.7; g += (want - g) * 0.0016; w = w * 0.9975 + hiss() * 0.009; const f = 830 * (1 + w * 0.45 + g * 0.1); p = (p + f / sr) % 1; q = (q + f * 1.27 / sr) % 1; d[i] = A.run((p * 2 - 1) * 0.5 + (q * 2 - 1) * 0.22 + hiss() * 0.6, f * 1.5).band * g + B.run(hiss(), 1300).band * 0.38; } }, { sr: LO, loop: 0.3 }); // sliding: it squeaks and lets go, squeaks and lets go

// ── the place. Far-off tuned things keep to A, B and E, which sit in both songs ──
const hum = () => wave(5, (c, n, sr) => c.forEach((d, s) => { for (const [h, a] of [[1, 0.8], [2, 1], [3, 0.4], [4, 0.42], [6, 0.24], [8, 0.13], [10, 0.08]]) { const w = TAU * 110 * h / sr, b = TAU * swell(5, 0.2 * (1 + h % 3)) / sr; for (let i = 0; i < n; i++) d[i] += sin(w * i + h + s) * a * (1 + 0.35 * sin(b * i + h * 2 + s * 1.5)); } const A = new Filt(1.2, sr); for (let i = 0; i < n; i++) d[i] += A.run(hiss(), 2100).band * 0.2 * abs(sin(PI * 110 * i / sr)) ** 6; }), { sr: LO / 2, ch: 2, loop: 0.2 }); // the transformer behind the sign
const fan = () => wave(4, (c, n, sr) => c.forEach((d, s) => { const A = new Filt(0.6, sr), B = new Filt(1.5, sr); for (let i = 0; i < n; i++) { const u = i / sr, b = 0.5 + 0.5 * sin(TAU * 6.5 * u + s * 0.5); d[i] = A.run(hiss(), 260 + 240 * b).low * (0.55 + 0.6 * b * b) + B.run(hiss(), 820).band * 0.18 * b ** 3; } }), { sr: LO, ch: 2, loop: 0.5 });
const FAR = [45, 47, 52, 57, 59, 64, 69, 71, 76], note = (i) => 440 * 2 ** ((FAR[clamp(i, 0, 8)] - 69) / 12);
const arcade = () => wave(6, (c, n, sr) => { // half a dozen machines through a wall, each playing to nobody
  const L = new Float32Array(n), R = new Float32Array(n), put = (t, f, len, v, w, side) => { const s = round(t * sr); let p = 0; for (let i = 0; i < len * sr * 2; i++) { const u = i / sr, x = pulse(p, f / sr, w) * v * min(1, u / 0.006) * exp(-u / len), j = (s + i) % n; p = (p + f / sr) % 1; L[j] += x * (1 - side); R[j] += x * side; } };
  for (const [every, of, len, v, w, side] of [[0.75, 3, 0.09, 0.35, 0.25, 0.2], [1.125, 5, 0.2, 0.3, 0.5, 0.8], [0.5, 4, 0.05, 0.22, 0.12, 0.6], [2.25, 2, 0.6, 0.35, 0.5, 0.35]]) { let j = floor(rnd() * 5) + 1, on = 1; for (let t = rnd() * 0.3; t < 5.9; t += every) { if (rnd() < 0.18) on = 1 - on; if (!on) continue; for (let i = 0; i < of; i++) if (rnd() < 0.7) { j = clamp(j + round(hiss() * 2.4), 1, 8); put(t + i * every / of / 1.5, note(j), len, v * off(0.3), w, side); } } }
  for (const [d, x] of [[c[0], L], [c[1], R]]) { const A = new Filt(0.6, sr), B = new Filt(0.6, sr); for (let i = -4000; i < n; i++) { const y = B.run(A.run(x[(i + n) % n] + hiss() * 0.02, 780).low, 1100).low; if (i >= 0) d[i] = y; } } }, { sr: LO, ch: 2, loop: 0 });
const chat = () => small(F.murmur({ n: 6, sec: 6 }), 1.24);

// ── now and then, a long way off ──
const cabinet = (k) => wave(1.7, ([d], n, sr) => { const b = (t, f, len, w = 0.25, v = 0.5) => osc(d, sr, (p, s) => pulse(p, s, w), f, (u) => v * min(1, u / 0.004) * exp(-u / len), { at: t, len: len * 5 }); // one machine having its moment
  if (k === 0) for (let i = 0; i < 9; i++) b(i * 0.075, note(2 + [0, 2, 1, 3, 2, 4, 3, 5, 6][i]), i === 8 ? 0.25 : 0.05); else if (k === 1) { for (let i = 0; i < 4; i++) b(i * 0.19, (u) => 900 * exp(-u / 0.06) + 130, 0.06, 0.5); burst(d, sr, 1100, 150, 0.16, 1.6, { at: 0.8 }); } else if (k === 2) for (let i = 0; i < 6; i++) b(i * 0.16 + (i > 3 ? 0.1 : 0), note([7, 5, 7, 4, 3, 1][i]), 0.1, 0.12); else if (k === 3) osc(d, sr, saw, (u) => 62 + 95 * ((u * 1.9) % 1) ** 0.6 + u * 24, (u) => 0.6 * min(1, u / 0.1) * exp(-max(0, u - 1.1) / 0.15)); else { b(0, note(5), 0.05); b(0.09, note(8), 0.35); b(0.7, note(6), 0.05); b(0.79, note(8), 0.3); }
  low(d, sr, 1250); low(d, sr, 1900); }, { sr: LO });
const flicker = (k) => wave(1.5, ([d], n, sr) => { const on = []; let t = 0.02; while (t < 1.1) { const L = 0.02 + rnd() ** 2 * (0.12 + k * 0.08); on.push([t, t + L]); tube(d, sr, t, 0.28 * off(0.5), 1300 * off(0.12)); t += L + 0.03 + rnd() ** 2 * 0.3; } let g = 0; buzz(d, sr, () => 110, (u) => { const w = on.some(([a, b]) => u > a && u < b) ? 1 : 0; g += (w - g) * 0.02; return g * 0.7; }); });
const jet = () => wave(9, (c, n, sr) => c.forEach((d, s) => { const A = new Filt(0.7, sr), B = new Filt(0.6, sr); let w = 0; for (let i = 0; i < n; i++) { const u = i / sr / 9; w = w * 0.9996 + hiss() * 0.0016; d[i] = B.run(A.run(hiss(), 420 - 230 * u + (s ? 40 * u : -30 * u)).low, 60).high * sin(PI * u ** 0.8) ** 1.6 * (1 + w * 5) * (s ? 0.5 + u * 0.5 : 1 - u * 0.5); } }), { sr: LO / 2, ch: 2 });
const train = () => wave(6.5, ([d], n, sr) => { const e = (u) => sin(PI * clamp(u / 6.5)) ** 1.5, A = new Filt(0.6, sr); let t = 0.3; while (t < 6) { for (const a of [0, 0.105, 0.33, 0.435]) { const v = e(t + a) * off(0.2); ring(d, sr, [[178, 0.5, 0.04], [327, 0.35, 0.03], [890, 0.16, 0.02]], t + a, v); burst(d, sr, 700, 400, 0.02, v * 0.7, { at: t + a }); } t += 0.72; } for (let i = 0; i < n; i++) d[i] += A.run(hiss(), 210).low * e(i / sr) * 0.8; low(d, sr, 1200); }, { sr: LO }); // over the points, streets away
const coin = (k) => wave(1.1, ([d], n, sr) => { let t = 0.01; const f = 2350 * off(0.08); for (let i = 0; i < 4 + k; i++) { const p = f * off(0.05); ring(d, sr, [[p, 0.4, 0.045], [p * 1.58, 0.35, 0.03], [p * 2.23, 0.16, 0.02]], t, 0.85 ** i); burst(d, sr, 2600, 1800, 0.003, 0.3, { at: t }); t += (0.045 + rnd() * 0.075); } t += 0.05; ring(d, sr, [[310, 0.7, 0.05], [522, 0.5, 0.04], [1130, 0.3, 0.03]], t); burst(d, sr, 900, 400, 0.012, 0.7, { at: t }); if (k > 1) ring(d, sr, [[f * 0.86, 0.3, 0.05], [f * 1.31, 0.2, 0.03]], t + 0.14, 0.8); low(d, sr, 4200); }); // down the chute and into the tin
const pinball = (k) => wave(1.9, ([d], n, sr) => { const clack = (t, v) => { ring(d, sr, [[240, 0.6, 0.02], [610, 0.4, 0.014], [1320, 0.2, 0.01]], t, v); burst(d, sr, 1700, 900, 0.004, v, { at: t }); }; let t = 0.02; for (let i = 0; i < 3 + k * 2; i++) { clack(t, 0.9); if (rnd() < 0.75) ring(d, sr, [[note(5 + floor(rnd() * 3)) * 2, 0.35, 0.09], [2450 * off(0.02), 0.12, 0.04]], t + 0.006, 0.9); t += 0.07 + rnd() ** 2 * 0.4; if (t > 1.5) break; } clack(min(1.6, t + 0.12), 1); low(d, sr, 2400); });
const puck = (k) => wave(1.5, ([d], n, sr) => { let t = 0.01, gap = 0.34 - k * 0.05; for (let i = 0; i < 4 + k; i++) { const p = off(0.12); ring(d, sr, [[760 * p, 0.6, 0.014], [1540 * p, 0.4, 0.01], [330 * p, 0.4, 0.018]], t, off(0.35)); burst(d, sr, 2000, 1200, 0.003, 0.6, { at: t }); t += gap * off(0.35); if (t > 1.2) break; } if (k !== 1) { drop(d, sr, 190, 95, 0.02, 0.07, 0.9, t); ring(d, sr, [[265, 0.4, 0.07], [418, 0.3, 0.05]], t + 0.05, 0.8); } low(d, sr, 3000); }); // air hockey, and sometimes it goes in
const tickets = (k) => wave(1.2, ([d], n, sr) => { let t = 0.01; for (let i = 0; i < 9 + k * 7 && t < 1.05; i++) { burst(d, sr, 2300 * off(0.15), 1500, 0.006, 0.6 * off(0.3), { at: t, q: 1.4 }); ring(d, sr, [[540 * off(0.04), 0.3, 0.012], [1180, 0.15, 0.008]], t); t += (k ? 0.044 : 0.058) * off(0.12); } low(d, sr, 3400); }); // a machine paying out
// the room: small and clean, and what is left rings thin and bright, as if the tubes had caught it
const hall = () => { const a = space(0.95, { tail: 0.11, dark: 2300, top: 5200, early: [0.011, 0.019, 0.031, 0.046, 0.068], punch: 1.3 }); return over(a, 0.95, (c, n, sr) => c.forEach((d) => { const A = new Filt(1.3, sr), B = new Filt(1.8, sr); for (let i = 0; i < n; i++) { const u = i / sr, e = min(1, u / 0.05) * exp(-u / 0.26); d[i] += (A.run(hiss(), 3300).band + B.run(hiss(), 1650).band * 0.7) * 0.2 * e; } })); };

const pace = (d, e) => { const v = e.car?.v; return clamp(v ? Math.hypot(v.x, v.z) / 40 : d.sped ?? 0.7, 0, 1.3); }; // how fast the car that did it is going
const from = (d, e, x) => { if (!e.p || !x.me?.p || e.a === x.me || e.b === x.me) return 1; return clamp(1.15 - Math.hypot(e.p.x - x.me.p.x, e.p.z - x.me.p.z) / 55, 0.2, 1); };

// The star. The sweep climbs higher the faster you came, and glassy notes slide up on top of it, from whatever chord the band is on.
// The flip and the shot can both ask for it in the same instant: it plays once
const star = (d, e, x) => {
  if (abs(d.now - (d.flung ?? -9)) < 0.05) return; d.flung = d.now; const v = pace(d, e), n = x.near; d.hit('fling', 0.47 * n, { rate: 0.8 + v * 0.26, vary: 0.06, wet: 0.35 }); if (n > 0.5) d.swell(0.35, 0.9); if (n < 0.4) return;
  const way = pick(0, 1, 2, 3), at = 0.17 + Math.random() * 0.06, q = d.tones(3, pick(74, 77, 81)); if (way & 1) d.hit('push', 0.15 * n, { rate: 1.2 });
  if (e.three) d.bell(q, 0.095 * n, { at, gap: 0.06, len: 0.1, last: 0.4, slide: -5 }); else if (way < 2) d.bell([q[way]], 0.11 * n, { at, last: 0.38, slide: way ? -7 : -12 }); else if (way === 2) d.bell([q[0], q[2]], 0.095 * n, { at, gap: 0.075, len: 0.09, last: 0.35, slide: -4 }); else { d.hit('fizz', 0.12 * n, { at: at - 0.06, rate: 1.3 }); d.bell([q[2]], 0.09 * n, { at: at + 0.05, last: 0.3, slide: -9 }); }
};

export default {
  id: 'flip', songs, play, chime: [57, 60, 64, 67, 69, 72], bells: { inst: 'bells', from: 55, to: 100, len: 0.3 },
  level: { music: loud, fx: 0.8, room: 0.42 }, first: 'bounce grab fling flip bump tap land hub spin tread slide rim net',
  make: {
    ...kit,
    bounce: many(6, (k) => over(F.ball({ k, ground: 'hard', pitch: [1, 1.05, 0.95, 1.02, 0.97, 1.08][k] }), 0.36, ([d], n, sr) => { ring(d, sr, [[455 * off(0.1), 0.16, 0.022], [880 * off(0.12), 0.1, 0.014]]); glint(d, sr, 0.07 * off(0.6), { f: 2500 * off(0.3), to: 3900 * off(0.2), t: 0.014 }); if (k % 2) burst(d, sr, 1900, 900, 0.012, 0.35, { at: 0.013 * off(0.3) }); })),
    rim: many(5, (k) => over(F.rim({ k, pitch: RIMS[k][0], long: RIMS[k][1], rattle: k % 2 ? 1.3 : 0.6 }), 0.5 + 0.8 * RIMS[k][1], ([d], n, sr) => tube(d, sr, 0.006, 0.4, 1250 * off(0.15)))),
    board: many(3, (k) => F.board({ k, glass: 0.7, pitch: 1.08 })), wall: many(5, panel),
    net: many(4, (k) => over(F.net({ k, pitch: [1.05, 0.88, 1.24, 0.97][k] }), 0.5, (c, n, sr) => c.forEach((d) => glint(d, sr, 0.09, { at: 0.03, f: 3600 * off(0.15), to: 5200, t: 0.05 })))),
    swish: many(3, (k) => over(F.net({ k, perfect: true, pitch: [1.08, 0.93, 1.22][k] }), 0.62, (c, n, sr) => c.forEach((d, s) => { for (let i = 0; i < 4; i++) glint(d, sr, 0.1, { at: 0.03 + i * 0.045 * off(0.3), f: 2800 + i * 600 * off(0.4) + s * 90, t: 0.03 }); }))),
    slam: many(2, (k) => over(F.slam({ pitch: 0.92 + k * 0.1 }), 1.1, ([d], n, sr) => { crackle(d, sr, 0.5, 0.16, { at: 0.02 }); buzz(d, sr, () => 55 * (k + 1), (u) => 0.6 * exp(-u / 0.13)); })),
    grab: many(5, (k) => over(F.hands({ k, pitch: [1, 1.12, 0.92, 1.05, 0.97][k] }), 0.16, ([d], n, sr) => { ring(d, sr, [[610 * off(0.15), 0.3, 0.014], [1330 * off(0.15), 0.18, 0.009]], 0.012 + k * 0.004); glint(d, sr, 0.09 * off(0.5), { at: 0.01, f: 2100 * off(0.2), to: 3300 }); })), // it lands in the cradle and the catch closes
    smack: many(4, (k) => over(F.smack({ k, bright: 1.15 }), 0.42, ([d], n, sr) => { glint(d, sr, 0.3, { f: 5200, to: 1500 * off(0.2), t: 0.024 }); crackle(d, sr, 0.3, 0.05); })),
    fizz: many(3, (k) => wave(0.5, (c, n, sr) => c.forEach((d) => { crackle(d, sr, 1, 0.07 + k * 0.03, { much: 1400 }); buzz(d, sr, (u) => (k & 1 ? 220 : 110) * (1 + 0.5 * exp(-u / 0.05)), (u) => 0.45 * exp(-u / 0.06)); }), { ch: 2 })),
    tap: many(5, tap), bump: many(6, bump), crumple: many(2, crumple), land: many(4, (k) => over(F.land({ k, pitch: 1.1, squeak: k % 2 ? 1 : 0.4 }), 0.45, ([d], n, sr) => { const t = 0.035 + k * 0.012; ring(d, sr, [[[380, 510, 330, 455][k], 0.4, 0.03], [[870, 1120, 760, 990][k], 0.25, 0.018]], t); burst(d, sr, 1500 + k * 400, 800, 0.008, 0.5, { at: t }); })),
    fling: many(6, fling), flip: many(6, roll), back: many(2, (k) => roll(k + 3, true)), fwip: many(4, fwip), push: many(3, (k) => F.surge({ k, from: 110, to: 330, sec: 0.22 + k * 0.05, cogs: 6 + k, whine: 0.18, grit: 0.5, body: 640 })),
    bank: many(3, bank), dim: many(2, dim), breaker, power, tick, horn, whistle: () => F.whistle({ sec: 0.4, pitch: 1.05 }),
    roar: many(3, (k) => small(F.roar({ k, n: [9, 8, 10][k], girls: [0.14, 0.24, 0.05][k], hold: [0.5, 0.3, 0.7][k], sec: 2.3 }), [1.16, 1.2, 1.13][k])), mitts: many(2, mitts), groan: many(2, (k) => small(F.groan({ n: 9 - k * 4 }), 1.16 + k * 0.1)), ooh: many(2, (k) => small(F.ooh({ n: 10 - k * 5 }), 1.16 + k * 0.12)), yell: many(5, yell),
    hub: () => F.motor({ turn: 118, whine: 0.05, grit: 0.3, body: 520 }), spin: () => F.motor({ turn: 150, cogs: 5, whine: 0.26, grit: 0.55, body: 980, sec: 1.4 }), tread, slide,
    hum, town: () => F.gust({ f: 230, q: 0.5, wild: 0.25, sec: 6 }), fan, arcade, chat, cabinet: many(5, cabinet), flicker: many(3, flicker), jet, train, coin: many(4, coin), pinball: many(3, pinball), puck: many(3, puck), tickets: many(2, tickets), hall,
  },
  motor: [
    { name: 'hub', rate: (s) => 0.5 + s.speed * 0.75 + (s.air ? 0.2 : 0), vol: (s) => 0.016 + min(1, s.speed) * 0.006 + s.pull * 0.05, cut: (s) => 420 + s.speed * 700 + s.pull * 1800 },
    { name: 'spin', rate: (s) => 0.6 + s.speed * 0.7 + (s.flip ? 0.55 : 0) + (s.air ? 0.3 : 0), vol: (s) => max(0, s.pull - 0.08) * 0.11 + (s.flip ? 0.035 : 0) + (s.air ? 0.014 : 0), cut: (s) => 900 + s.pull * 3600, lag: 0.05 },
    { name: 'tread', rate: (s) => 0.7 + s.speed * 0.5, vol: (s) => (s.air || s.flip ? 0 : min(1.2, s.speed) ** 2 * 0.02), cut: (s) => 500 + s.speed * 1500 },
    { name: 'slide', rate: (s) => 0.8 + s.speed * 0.3, vol: (s) => (s.drift && !s.air && s.speed > 0.25 ? 0.028 + min(1, s.speed) * 0.048 : 0), cut: (s) => 2200 + s.speed * 2400 },
  ],
  beds: { hum: { base: 0.028, look: 'day' }, town: { base: 0.06, look: 'day' }, fan: { base: 0.06, look: 'night' }, arcade: { base: 0.04, look: 'night' }, chat: { base: 0.024, cheer: 0.13 } },
  idle: [
    { name: 'cabinet', every: [30, 80], vol: [0.02, 0.04], look: 'day', wet: 1 }, { name: 'flicker', every: [18, 55], vol: [0.04, 0.09], look: 'day', wet: 0.5 }, { name: 'jet', every: [60, 90], vol: [0.12, 0.2], look: 'day', wide: 0.4, wet: 0 }, { name: 'train', every: [50, 90], vol: [0.08, 0.14], look: 'day', wet: 0.6 },
    { name: 'cabinet', every: [15, 40], vol: [0.03, 0.06], look: 'night', wet: 1 }, { name: 'coin', every: [20, 60], vol: [0.04, 0.08], look: 'night', wet: 0.9 }, { name: 'pinball', every: [25, 70], vol: [0.04, 0.08], look: 'night', wet: 0.9 }, { name: 'puck', every: [30, 80], vol: [0.05, 0.09], look: 'night', wet: 0.8 }, { name: 'tickets', every: [35, 85], vol: [0.03, 0.06], look: 'night', wet: 0.8 }, { name: 'yell', every: [40, 90], vol: [0.02, 0.04], wet: 1, wide: 0.9 },
  ],
  cues: {
    bounce(d, e, x) {
      const v = x.power;
      if (e.hit === 'rim') { d.hit('rim', 0.14 + v * 0.49, { wet: 0.5, vary: 0.05 }); if (v > 0.4 && Math.random() < 0.5) d.hit('tap', v * 0.3, { at: 0.012, rate: 1.4 }); }
      else if (e.hit === 'board') d.hit('board', 0.11 + v * 0.48, { wet: 0.5 });
      else if (e.hit === 'wall') { d.hit('wall', 0.05 + v * 0.5, { wet: 0.35, vary: 0.07, cut: v < 0.2 ? 2600 : 0 }); if (v > 0.35) d.hit('bounce', v * 0.4, { rate: 1.15 }); }
      else if (e.hit === 'car') { d.hit('tap', 0.06 + v * 0.5, { rate: 1.2, vary: 0.1 }); d.hit('bounce', v * 0.45, { rate: 1.2 }); }
      else d.hit('bounce', 0.05 + v * 0.68, { rate: 0.94 + v * 0.1, vary: 0.05, wet: 0.1 + v * 0.18, cut: v < 0.22 ? 3000 : 0 });
    },
    inbound(d) { d.hit('grab', 0.09, { rate: 0.85, cut: 2500, wet: 0.4 }); },
    grab(d, e, x) { d.hit('grab', 0.42 * x.near, { vary: 0.08, wet: 0.1 }); if (e.turnover) d.hit('tap', 0.16 * x.near, { at: 0.03, rate: 1.3 }); if (x.own && Math.random() < 0.45) d.bell([pick(...d.tones(3, 76))], 0.06, { at: 0.02, len: 0.1, last: 0.12, wet: 0.5 }); },
    // each flip in a chain adds a note on top of the last. Going faster spins it tighter
    flip(d, e, x) {
      const c = min(3, e.chain || 0), v = pace(d, e), n = x.near, side = clamp(d.at + (e.side || 0) * 0.3, -0.8, 0.8);
      d.hit(e.back ? 'back' : 'flip', (e.shot ? 0.22 : 0.39 + c * 0.02) * n, { rate: 0.84 + v * 0.2 + c * 0.07, vary: 0.07, pan: side, wet: 0.12 + c * 0.1 });
      if (e.shot) { star(d, e, x); return; } if (c || Math.random() < 0.45) d.hit('push', (0.16 + c * 0.02) * n, { rate: 0.9 + v * 0.15 + c * 0.13, vary: 0.08, pan: side }); if (n < 0.4 || !c) return;
      const q = d.tones(c + 1, 72 + c * 2); d.bell(c === 1 ? [pick(q[0], q[1])] : c === 2 ? pick(q.slice(1), q.slice(0, 2)) : q.slice(1), (0.09 - c * 0.01) * n, { at: 0.06, gap: 0.055, len: 0.09, last: 0.25, slide: -3 });
    },
    land(d, e, x) { d.hit('land', 0.27 * x.near, { vary: 0.08, wet: 0.15 }); },
    shoot: star,
    throw(d, e, x) { d.hit('fwip', 0.42 * x.near, { rate: 0.9, vary: 0.08, wet: 0.2 }); if (Math.random() < 0.5) d.hit('push', 0.14 * x.near); },
    pass(d, e, x) { d.hit('fwip', 0.4 * x.near, { rate: 1.15, vary: 0.08, wet: 0.2 }); if (x.own) d.bell(d.tones(1, 79), 0.06, { at: 0.05, len: 0.1, last: 0.15, slide: -5 }); },
    bat(d, e, x) { d.hit('smack', 0.4 * x.near, { wet: 0.3 }); if (Math.random() < 0.5) d.hit('fwip', 0.2 * x.near, { at: 0.02 }); },
    block(d, e, x) { d.dip(0.65, 0.35); d.hit('smack', 0.9, { wet: 0.5, rate: 0.92 }); d.hit('fizz', 0.5, { at: 0.015, wet: 0.4 }); d.hit('bump', 0.4, { rate: 0.75 }); d.hit('ooh', 0.34, { at: 0.09, wet: 0.5 }); if (x.own) d.chime(2, 0.13, { from: 79, at: 0.1, gap: 0.05 }); d.swell(0.8, 1.2); },
    steal(d, e, x) {
      const n = max(0.6, x.near); d.dip(0.7, 0.25); d.hit('smack', 0.66 * n, { rate: 0.95, vary: 0.06, wet: 0.3 }); d.hit('fizz', 0.3 * n, { at: 0.02, rate: x.won ? 1.2 : 0.85 }); if (Math.random() < 0.6) d.hit('bump', 0.3 * n, { at: 0.012 });
      if (x.lost) { d.chime(2, 0.17, { from: 60, down: true, at: 0.07, gap: 0.1 }); d.hit('dim', 0.16, { at: 0.05, rate: 1.5 }); } else d.chime(2, x.won ? 0.22 : 0.12 * n, { from: 74, at: 0.06, gap: 0.075 }); if (x.won && Math.random() < 0.5) d.hit('yell', 0.1, { at: 0.2, wet: 0.7, pan: Math.random() - 0.5 }); d.swell(0.4, 0.8);
    },
    bump(d, e, x) { const v = x.power, n = from(d, e, x); if (v < 0.32) d.hit('tap', (0.07 + v * 0.6) * n, { vary: 0.1 }); else { d.hit('bump', (0.07 + v * 0.46) * n, { rate: 1.14 - v * 0.2, vary: 0.08, wet: v * 0.2 }); if (v > 0.6 && Math.random() < 0.6) d.hit(pick('fizz', 'tap'), 0.16 * v * n, { at: 0.03 }); } },
    wreck(d, e, x) { d.hit('crumple', 0.6 * x.near, { wet: 0.3 }); d.hit('bump', 0.4 * x.near, { rate: 0.7 }); if (x.near > 0.6) d.hit('ooh', 0.12, { at: 0.12, wet: 0.6 }); },
    thru(d, e, x) { d.hit('net', 0.5 * x.near, { rate: 0.85, wet: 0.4 }); d.hit('bank', 0.3 * x.near, { at: 0.04, rate: 1.2, wet: 0.4 }); d.hit('yell', 0.12, { at: 0.25, wet: 0.7 }); },
    miss(d, e, x) { d.hit('groan', x.own ? 0.16 : 0.09, { at: 0.06, wet: 0.5 }); },
    // yours: the ball, then the lights come on, the band's chord goes up, and the kids. Theirs: the lights sag
    basket(d, e, x) {
      const way = pick(0, 1, 2); d.dip(0.5, 0.8); d.hit(e.swish ? 'swish' : 'net', (e.swish ? 0.95 : 0.72) * (x.us ? 1 : 0.65), { wet: 0.5 }); if (!e.swish) d.hit('rim', 0.12, { rate: 1.05 }); if (e.dunk) d.hit('slam', 0.95, { wet: 0.5 });
      if (x.us) {
        const three = e.pts === 3, big = x.big || three, at = 0.13 + way * 0.02; d.hit('bank', big ? 0.42 : 0.28, { at: 0.05, wet: 0.4, rate: 1 + way * 0.07 }); d.chime(three ? 4 : 3, big ? 0.22 : 0.175, { from: [67, 64, 72][way], at, gap: [0.085, 0.1, 0.07][way] }); if (big) d.chime(three ? 4 : 3, 0.08, { from: 84, at: at + 0.42, gap: 0.06 });
        d.hit('roar', big ? 0.52 : 0.3, { at: 0.16, wet: 0.5 }); if (way !== 1 || big) d.hit('mitts', big ? 0.36 : 0.24, { at: way ? 0.22 : 0.4, wet: 0.4 }); if (way || big) d.hit('yell', 0.15, { at: 0.45 + Math.random() * 0.4, wet: 0.7, pan: Math.random() * 1.2 - 0.6 }); d.swell(big ? 1 : 0.7, 1.9);
      } else { d.hit('dim', 0.2, { at: 0.08, wet: 0.3 }); d.chime(2, 0.11, { from: 55, down: true, at: 0.16, gap: 0.12 }); if (x.big) d.hit('ooh', 0.26, { at: 0.15, wet: 0.5 }); else d.hit(way ? 'groan' : 'ooh', 0.16, { at: 0.18, wet: 0.5 }); d.hit('mitts', 0.12, { at: 0.35, wet: 0.5 }); d.swell(0.35, 1.4); }
    },
    // one bank of lights for each number, left to right, and all of them on Go
    count(d, e) { d.hit('breaker', 0.4, { vary: 0.01, pan: [0, 0.45, 0, -0.45][e.n] || 0, rate: 1.12 - e.n * 0.04, wet: 0.5 }); d.bell([d.key + 60], 0.2, { len: 0.2, last: 0.26 }); },
    go(d, e) { if (!e.start) { d.hit('tick', 0.14, { rate: 1.2, wet: 0.4 }); return; } d.hit('power', 0.62, { vary: 0.01, wet: 0.5 }); d.bell([d.key + 60, d.key + 67, d.key + 72], 0.24, { gap: 0.018, len: 0.5, last: 0.7 }); d.hit('whistle', 0.09, { wet: 0.7 }); d.hit('roar', 0.22, { at: 0.12, wet: 0.5 }); d.swell(0.8, 1.6); },
    tick(d, e) { d.hit('tick', e.n < 4 ? 0.5 : 0.42, { rate: e.n < 4 ? 1.3 - e.n * 0.06 : 1, vary: 0, wet: 0.2 }); if (e.n < 4) d.bell([d.key + 60 + [0, 12, 7, 5][e.n]], 0.2, { len: 0.14, last: 0.18 }); else if (!(e.n & 1)) d.hit('tap', 0.08, { rate: 1.6 }); },
    buzzer(d) { d.dip(0.3, 1.2); d.hit('horn', 0.36, { vary: 0, wet: 0.5 }); d.hit('breaker', 0.3); }, overtime(d) { d.hit('bank', 0.42, { wet: 0.5 }); d.hit('ooh', 0.34, { at: 0.1, wet: 0.5 }); d.chime(4, 0.13, { from: 72, at: 0.15, gap: 0.09 }); d.swell(1, 1.5); },
    over(d, e, x) {
      const won = e.winner === undefined || e.winner === x.me.team, t = e.quiet ? 0.1 : 0.55; d.dip(0.12, 2.8); if (!e.quiet) d.hit('horn', 0.36, { vary: 0, wet: 0.5 });
      if (won) { d.hit('power', 0.45, { at: t, rate: 0.94, wet: 0.6 }); d.motif(true, 0.34, { at: t + 0.12 }); d.chime(4, 0.08, { from: 79, at: t + 0.95, gap: 0.07 }); d.hit('bank', 0.3, { at: t + 0.85, wet: 0.6 }); d.hit('roar', 0.46, { at: t + 0.1, wet: 0.5 }); d.hit('mitts', 0.4, { at: t + 0.3, wet: 0.4 }); d.hit('yell', 0.16, { at: t + 1.1, wet: 0.8, pan: -0.5 }); d.hit('yell', 0.13, { at: t + 1.6, wet: 0.8, pan: 0.5 }); d.swell(1, 3.2); }
      else { d.hit('dim', 0.42, { at: t, rate: 0.72, vary: 0, wet: 0.4 }); d.motif(false, 0.28, { at: t + 0.15, step: 0.18 }); d.hit('groan', 0.24, { at: t + 0.05, wet: 0.6 }); d.hit('mitts', 0.15, { at: t + 0.9, rate: 0.95, wet: 0.6 }); d.hit('breaker', 0.22, { at: t + 1.25, rate: 0.85, wet: 0.7 }); d.swell(0.4, 2); }
    },
  },
};
