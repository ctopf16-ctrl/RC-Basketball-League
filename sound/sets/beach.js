// Block Party: Night Court's desert court on a busier night, with sixty people who came to dance. (It used to be on a beach, so the file and some of the names still say so.)
// Everything is made of three things: hollow planks with air underneath, canvas, and water. The star is the block: an open hand, the planks, and the whole party going OOOH
import * as F from '../family.js';
import { many, space, wave, voices, clapping, ring, burst, drop, squeal, drive, low, high, osc, saw, sine, Filt, hiss, rnd, hz, clamp, sin, exp, tanh, min, max, floor, round, TAU, LO } from '../draw.js';
import { songs, play, kit, loud } from './beach.songs.js';

const near = (k, by) => 1 + (k ? hiss() * by : 0), any = (...a) => a[floor(Math.random() * a.length)], luck = (p) => Math.random() < p;
const breath = (d, sr, f, vol, { q = 0.9, kind = 'band' } = {}) => { const A = new Filt(q, sr); let h = 0; for (let i = 0; i < d.length; i++) { const u = i / sr, v = vol(u); if (!(i & 15)) h = f(u); d[i] += A.run(hiss(), h)[kind] * v; } }; // moving air. The filter only turns every few samples: the ear can't tell and a phone can
const lay = (d, sr, { out: [w], sr: r }, vol = 1, at = 0) => { const s = round(at * sr), q = round(r / sr); for (let i = 0; i * q < w.length && s + i < d.length; i++) d[s + i] += (q > 1 ? (w[i * q] + (w[i * q + 1] || 0)) * 0.5 : w[i]) * vol; }; // one sound on top of another

// ── what the place is made of ──
const PLANK = [[126, 0.32, 0.06], [204, 0.55, 0.075], [316, 0.7, 0.066], [488, 0.62, 0.05], [782, 0.46, 0.035], [1215, 0.27, 0.022], [1880, 0.12, 0.013]];
const plank = (d, sr, p, vol, at = 0, { long = 1, knock = 0.8, loose = 0 } = {}) => { ring(d, sr, PLANK.map(([f, a, t]) => [f * p * (1 + hiss() * 0.03), a * (1 + hiss() * 0.35), t * long]), at, vol); burst(d, sr, 2300 * p, 800, 0.006, 1.5 * knock * vol, { at }); let t = at + 0.035, v = vol * 0.34; for (let i = 0; i < loose; i++) { t += 0.018 + rnd() * 0.05; const q = p * (1.5 + rnd() * 0.9); ring(d, sr, PLANK.slice(1, 5).map(([f, a, s]) => [f * q, a, s * 0.4]), t, v); burst(d, sr, 2100, 1100, 0.003, v, { at: t }); v *= 0.76; } }; // a hollow board, and its loose neighbours answering
const drops = (d, sr, n, from, to, vol, big = 1) => { for (let j = 0; j < n; j++) { const s = round((from + rnd() ** 1.5 * (to - from)) * sr), f = (420 + rnd() * 1500) / big, t = (0.008 + rnd() * 0.02) * big, v = vol * (0.25 + rnd() * 0.75); let p = 0; for (let i = s; i < d.length && i < s + t * 6 * sr; i++) { const u = (i - s) / sr; p += TAU * f * (1 + 0.6 * min(1, u / (t * 2.5))) / sr; d[i] += sin(p) * v * exp(-u / t) * min(1, u / 0.001); } } }; // each drop is a small bubble, and a bubble sings upwards as it closes
const spray = (d, sr, at, t, vol, f = 5200) => { burst(d, sr, f, f * 0.45, t, vol, { at, rise: 0.012, q: 0.6 }); drops(d, sr, round(6 + t * 60), at + 0.02, at + t * 4, vol * 0.4); };
const canvas = (d, sr, p, vol, at = 0, flaps = 3) => { const F1 = new Filt(1.1, sr), F2 = new Filt(0.8, sr), s = round(at * sr), beat = 17 * p; for (let i = s; i < d.length; i++) { const u = (i - s) / sr, f = u * beat, e = f > flaps ? exp(-(f - flaps) * 2) : 1, a = exp(-((f % 1) / 0.28)) * exp(-u * 9) * e, x = hiss(); d[i] += (F1.run(x, (330 + 900 * exp(-(f % 1) * 7)) * p).band * 2.4 + F2.run(x, 2100 * p).band * 0.9) * a * vol * min(1, u / 0.002); } drop(d, sr, 150 * p, 88 * p, 0.03, 0.04, vol * 0.4, at); }; // a sail slapping full, then fluttering
const FAR = 16000; // voices and waves have nothing above 8 kHz worth the drawing
const crowd = (sec, parts, ch = 2) => wave(sec, (c, n, sr) => { for (const [m, vowel, air, pitch, loud, L = 1, R = 1] of parts) { const t = new Float32Array(n); voices(t, sr, m, vowel, air, pitch, loud); for (let i = 0; i < n; i++) { c[0][i] += t[i] * L; if (ch > 1) c[1][i] += t[i] * R; } } }, { sr: FAR, ch });
const open = (late, up, hold, fall) => (u, q) => { const t = u - q.late * late; return t < 0 ? 0 : min(1, t / up) * exp(-max(0, t - hold - q.r * 0.3) / fall); };

// ── ball ──
const bounce = (k) => wave(0.44, ([d], n, sr) => { lay(d, sr, F.ball({ k, ground: 'wood', pitch: 0.97 }), 0.8); plank(d, sr, [1, 1.12, 0.9, 1.05, 0.95, 1.2][k], 0.42, 0.001, { long: 1.2, loose: [0, 2, 0, 1, 3, 0][k] }); }); // leather, with the hollow under the boards
const wall = (k) => wave(0.5, ([d], n, sr) => { canvas(d, sr, [1, 0.84, 1.16, 0.95][k], 1, 0, 2 + (k & 1)); ring(d, sr, [[540 * near(k, 0.1), 0.16, 0.05], [1230, 0.07, 0.03]]); if (k > 1) burst(d, sr, 2600, 1900, 0.004, 0.4, { at: 0.07, q: 3 }); }, { sr: LO }); // the canvas windbreak along the rail, a rope clip tapping its pole
const ramp = (k) => wave(0.4, ([d], n, sr) => { const p = [1.35, 1.55, 1.2, 1.7][k]; drop(d, sr, 200 * p, 130 * p, 0.012, 0.045, 0.6); plank(d, sr, p, 0.9, 0, { long: 0.8, knock: 0.5, loose: k }); }, { sr: LO }); // the side of a plywood ramp: a big empty box
const swish = (k) => wave(0.65, (c, n, sr) => { const w = F.net({ k, perfect: true, pitch: 1.05 }).out; c.forEach((d, s) => { lay(d, sr, { sr, out: [w[s]] }, 0.9); spray(d, sr, 0.1 + k * 0.03, 0.09, 0.16, 6400); }); }, { ch: 2 }); // nothing but net, and a little sea in it
const slam = (k) => wave(1.5, ([d], n, sr) => { lay(d, sr, F.slam({ pitch: 0.9 + k * 0.06 }), 0.9); plank(d, sr, 0.72, 0.8, 0.05, { long: 2, loose: 7 }); canvas(d, sr, 0.8, 0.35, 0.12, 4); spray(d, sr, 0.2, 0.14, 0.12); }, { sr: LO });
const grab = (k) => wave(0.22, ([d], n, sr) => { lay(d, sr, F.hands({ k, pitch: [1, 1.14, 0.9, 1.06, 0.96][k] }), 1); if (k & 1) squeal(d, sr, 640 * near(k, 0.2), 900, 0.06, 0.18, 0.03); if (k > 1) burst(d, sr, 1300, 700, 0.007, 0.5, { at: 0.028 + rnd() * 0.02 }); }); // one hand, two hands, a wet palm

// ── hands ──
// An open palm, as big as they come: skin first (never quite all at once), then the pocket of air it traps, then the ball bending under it
const spike = (k) => wave(0.62, ([d], n, sr) => { const p = [1, 0.9, 1.1][k]; for (const [t, v] of [[0, 1], [0.0022, 0.8], [0.0051 + k * 0.001, 0.6]]) { burst(d, sr, 2500 * p, 1200, 0.0075, 3.4 * v, { at: t, q: 0.55 }); burst(d, sr, 5200, 3400, 0.005, 1.1 * v, { at: t }); } ring(d, sr, [[640 * p, 1.1, 0.026], [935 * p, 0.8, 0.019], [1420 * p, 0.4, 0.012]]); drop(d, sr, 360 * p, 128 * p, 0.022, 0.05, 1); burst(d, sr, 1500 * p, 600, 0.06, 1.1); ring(d, sr, [[1180 * p, 0.07, 0.06], [1790 * p, 0.05, 0.04]], 0.004); drive(d, 1.5); });
const smash = (k) => wave(0.95, ([d], n, sr) => { drop(d, sr, 180, 66, 0.03, 0.08, 0.6); plank(d, sr, [0.86, 1, 0.76][k], 1.2, 0, { long: 1.9, knock: 1.1, loose: [6, 4, 8][k] }); lay(d, sr, F.ball({ k, pitch: 0.9 }), 0.5); drive(d, 1.2); }, { sr: LO }); // the ball going straight down into the boards
const snatch = (k) => wave(0.36, ([d], n, sr) => { lay(d, sr, F.smack({ k, pitch: [1.1, 1, 1.22, 0.95][k], bright: 0.8 }), 0.9); high(d, sr, 190); burst(d, sr, 2100, 900, 0.014, 1.3); ring(d, sr, [[470 * near(k, 0.12), 0.4, 0.03], [760 * near(k, 0.12), 0.26, 0.022]]); squeal(d, sr, [520, 760, 610, 900][k], [980, 600, 1150, 700][k], 0.11, 0.3, 0.02); if (k > 1) lay(d, sr, F.hands({ k }), 0.5, 0.07); }); // wet rubber out of someone's grip
const fan = (k) => wave(0.42, (c, n, sr) => { const p = [1, 1.2, 0.84, 1.08][k], T = [[0.09, 1], [0.21 + rnd() * 0.04, 0.4]]; c.forEach((d, s) => { for (const [at, v] of k & 1 ? T : T.slice(0, 1)) breath(d, sr, (u) => (500 + 1500 * exp(-(((u - at) / 0.05) ** 2))) * p, (u) => v * exp(-(((u - at - (s ? 0.012 : 0)) / 0.034) ** 2)) * (0.75 + 0.25 * sin(u * TAU * 62)), { q: 1.5 }); breath(d, sr, () => 260, (u) => 0.5 * exp(-(((u - 0.1) / 0.05) ** 2)), { kind: 'low' }); }); }, { sr: LO, ch: 2 }); // the big hand fanning the air

// ── the cars ──
// A jet ski the size of a shoebox: a wet burble through a rubber hose, spray off the back. Six throttles: a rise, a hop over two waves, a gulp, a long one, a stutter, a skim
const DASH = [[(u) => 66 + 210 * min(1, u / 0.2), () => 1, 0.26, 1], [(u) => 95 + 130 * (u < 0.13 ? u : u - 0.1) / 0.13, (u) => u > 0.11 && u < 0.145 ? 0.12 : 1, 0.28, 1.3], [(u) => 210 - 110 * sin(min(1, u / 0.12) * 1.57) + 260 * max(0, u - 0.1), () => 1, 0.24, 0.74], [(u) => 80 + 120 * (u / 0.36) ** 0.6, (u) => 0.85 + 0.15 * sin(u * 90), 0.36, 0.9], [(u) => 150 + 40 * floor(u / 0.07), (u) => u % 0.07 < 0.052 ? 1 : 0.2, 0.27, 1.15], [(u) => 170 + 170 * u / 0.2, (u) => 1 - u * 1.2, 0.2, 1.5]];
const zip = (k) => wave(DASH[k][2] + 0.24, (c, n, sr) => { const [turn, gate, sec, tone] = DASH[k], b = new Float32Array(n), A = new Filt(2.4, sr), B = new Filt(2.2, sr), C = new Filt(1.6, sr); let p = 0, e = 0, w = 0, g = 0; const soft = exp(-1 / (0.0022 * sr));
  for (let i = 0; i < n; i++) { const u = i / sr, off = exp(-max(0, u - sec) / 0.045); w = w * 0.996 + hiss() * 0.004; p += turn(min(u, sec)) * (0.75 + 0.25 * off) * (1 + w * 0.5) / sr; if (p >= 1) { p -= 1; e = 0.7 + rnd() * 0.6; } e *= soft; g += (gate(u) - g) * 0.004; const x = e * (0.75 + 0.5 * hiss()) - 0.1, f = (300 + turn(min(u, sec)) * 1.7) * tone; b[i] = (A.run(x, f).band + B.run(x, f * 2.35).band * 0.6 + C.run(x, 190).band * 0.7) * min(1, u / 0.01) * off * g; } drive(b, 1.8);
  c.forEach((d, s) => { for (let i = 0; i < n; i++) d[i] += b[i] * 0.8; breath(d, sr, (u) => (1500 + 2600 * min(1, u / sec)) * tone, (u) => [0.34, 0.5, 0.2, 0.42, 0.26, 0.6][k] * min(1, u / 0.05) * exp(-max(0, u - sec * 0.6) / 0.07) * (s ? 1 : 0.7), { q: 0.7 }); drops(d, sr, 7, 0.04, sec + 0.12, 0.14); }); }, { sr: LO, ch: 2 });
// Two toys meeting: hollow like a surfboard, with some of the rubber ring in it
const bump = (k) => wave(0.46, ([d], n, sr) => { const p = [1, 1.2, 0.86, 1.32, 0.94, 1.1][k]; if (k & 1) { drop(d, sr, 300 * p, 128 * p, 0.035, 0.07, 1); squeal(d, sr, 420 * p, 300, 0.08, 0.2, 0.01); } else lay(d, sr, F.shell({ k, pitch: 1.1 * p, rattle: 5 }), 0.7); ring(d, sr, [[318 * p, 0.6, 0.05], [534 * p, 0.42, 0.04], [871 * p, 0.34, 0.028], [1390 * p, 0.16, 0.016]], 0.002); burst(d, sr, 1700 * p, 700, 0.01, 1.3); if (k > 3) plank(d, sr, 1.4, 0.3, 0.05, { loose: 2, knock: 0.4 }); }, { sr: LO });
const nudge = (k) => wave(0.2, ([d], n, sr) => { const p = [1, 1.18, 0.88, 1.3][k]; drop(d, sr, 260 * p, 165 * p, 0.014, 0.024, 0.7); ring(d, sr, [[405 * p, 0.5, 0.03], [668 * p, 0.36, 0.022], [1090 * p, 0.12, 0.012]]); burst(d, sr, 1300 * p, 600, 0.008, 1.1); }, { sr: LO }); // foam on foam
const land = (k) => wave(0.62, ([d], n, sr) => { const p = [1, 0.88, 1.12, 0.95, 1.06][k], gap = [0.055, 0.082, 0.04, 0.1, 0.066][k]; lay(d, sr, F.land({ k, squeak: k % 3 ? 0 : 0.6 }), 0.45); plank(d, sr, p, 0.8, 0.004, { loose: 1 }); plank(d, sr, p * 1.13, 0.55, gap, { loose: k > 2 ? 3 : 1 }); }, { sr: LO }); // front wheels, back wheels, boards
// A diving board let go: the plank hits its rest again and again, quicker and quicker
const spring = (k) => wave(0.7, ([d], n, sr) => { const p = [1, 1.16, 0.9][k]; let t = 0, gap = 0.058 / p, v = 1; for (let i = 0; i < 11 && t < 0.5; i++) { ring(d, sr, [[172 * p * (1 + i * 0.02), 0.55, 0.05], [286 * p * (1 + i * 0.028), 0.7, 0.045], [506 * p * (1 + i * 0.03), 0.6, 0.034], [890 * p, 0.32, 0.018]], t, v); burst(d, sr, 1200, 600, 0.004, v * 0.6, { at: t }); t += gap; gap *= 0.88; v *= 0.78; } }, { sr: LO });
const rise = (k) => wave(0.75, (c, n, sr) => { const p = [1, 1.35, 0.74][k]; c.forEach((d, s) => { breath(d, sr, (u) => (320 + 1500 * min(1, u / 0.5) ** 1.5) * p, (u) => min(1, u / 0.12) * exp(-max(0, u - 0.3 - s * 0.03) / 0.11), { q: 1.3 }); breath(d, sr, () => 420 * p, (u) => 0.5 * min(1, u / 0.05) * exp(-u / 0.2) * (0.5 + 0.5 * sin(u * TAU * 21)), { q: 0.8 }); }); }, { sr: LO, ch: 2 }); // air opening up under the wheels
const lob = (k) => wave(0.42, (c, n, sr) => { const p = [1, 1.35, 0.76, 1.15][k], spin = [15, 19, 13, 22][k]; c.forEach((d, s) => { breath(d, sr, (u) => (650 + 1100 * sin(min(1, u / 0.3) * 1.57)) * p, (u) => min(1, u / 0.03) * exp(-max(0, u - 0.05) / 0.085) * (0.7 + 0.3 * sin(u * TAU * spin + s)), { q: 1.2 }); lay(d, sr, F.hands({ k, pitch: 0.85 * p }), [0.45, 0.2, 0.55, 0.3][k]); }); }, { sr: LO, ch: 2 }); // off the palm, turning over in the air

// ── the party ──
const roar = (k) => { const up = (u, q) => 1.05 * (0.84 + 0.45 * min(1, u / (0.22 + q.r * 0.25))) * (1 - 0.14 * max(0, u - 0.7)), wild = (u, q) => 1.35 + 0.5 * sin(min(1, u / 0.5) * 3.1) * q.r, long = [0.6, 0.35, 0.85][k], a = open(0.25, 0.1, long, 0.45), b = open(0.7, 0.08, 0.2, 0.25); return crowd(2.9, [[9, 'ah', 0.45, up, a, 1, 0.35], [9, k ? 'eh' : 'ah', 0.45, up, a, 0.35, 1], [3, 'oo', 0.2, wild, b, 0.9, 0.3], [3, k === 1 ? 'ee' : 'oo', 0.3, wild, b, 0.2, 0.8]]); }; // a couple of dozen throats and a few who can't stop at one "wooo"
// OOOH: starts low, everyone finds the top at the same moment, then it falls away laughing
const wow = (k) => { const top = [1.42, 1.3, 1.55][k], at = [0.26, 0.16, 0.38][k], P = (u, q) => 0.84 + (top - 0.84) * sin(min(1, u / at) * 1.57) - 0.42 * max(0, u - at - 0.12 - q.r * 0.15), L = open(0.09, 0.07, [0.5, 0.42, 0.7][k], 0.3), late = open(0.5, 0.06, 0.15, 0.2); return crowd(2, [[10, 'oh', 0.35, P, L, 1, 0.3], [10, ['oo', 'ah', 'oo'][k], 0.35, P, L, 0.3, 1], [k === 2 ? 7 : 4, k === 2 ? 'ee' : 'ah', 0.4, (u, q) => 1.3 + 0.35 * q.r - 0.2 * u, (u, q) => u < 0.45 ? 0 : late(u - 0.4, q) * 0.7, 0.5, 0.9]]); };
const ha = (rate, sec, up = 1.2) => [(u, q) => (up + 0.16 * q.r) * (1 - 0.2 * u / sec) * (1 + 0.1 * sin(TAU * rate * (0.88 + q.r * 0.24) * u)), (u, q) => { const t = u - q.late * 0.3; return t < 0 ? 0 : max(0, sin(TAU * rate * (0.88 + q.r * 0.24) * t)) ** 0.7 * min(1, t / 0.05) * exp(-max(0, t - sec * 0.35) / (sec * 0.25)); }];
const laugh = (k) => crowd([1.3, 1, 1.6, 1.1][k], [[[4, 2, 6, 3][k], ['ah', 'eh', 'ah', 'ee'][k], 0.7, ...ha([5.2, 6, 4.7, 5.6][k], 1.2), 1, 0.4], [[3, 2, 5, 1][k], 'eh', 0.7, ...ha([5.7, 5.3, 5.1, 6.3][k], 1, 1.4), 0.3, 1]]);
const aww = (k) => crowd(1.3, [[13, k ? 'ah' : 'oh', 0.4, (u) => 1.2 - 0.38 * min(1, u / [0.8, 0.55][k]), open(0.14, 0.1, 0.25, 0.22), 1, 0.4], [11, 'oh', 0.4, (u) => 1.1 - 0.3 * min(1, u / 0.7), open(0.18, 0.1, 0.2, 0.22), 0.4, 1]]);
const claps = (k) => wave([2.6, 1.7][k], (c, n, sr) => clapping(c, sr, [210, 90][k], () => 0.05 + (rnd() + rnd() * rnd()) * [1.15, 0.7][k], { tone: 800, spread: 1100 }), { sr: LO, ch: 2 });
const feet = (k) => wave(1.7, (c, n, sr) => { for (let j = 0; j < [54, 40][k]; j++) { const t = 0.02 + rnd() ** 1.2 * 1.3, v = (0.3 + rnd() * 0.7) * min(1, 0.5 + t * 2) * (1 - t * 0.55); plank(c[j & 1], sr, 0.8 + rnd() * 0.6, v, t, { long: 0.6, knock: 0.5 }); plank(c[1 - (j & 1)], sr, 0.9, v * 0.3, t, { long: 0.5, knock: 0.2 }); } }, { sr: LO, ch: 2 }); // everybody drumming their feet on the boards
const tooter = (k) => wave(0.85, ([d], n, sr) => { const f = [392, 466, 349][k], len = [0.42, 0.3, 0.55][k], A = new Filt(2, sr), B = new Filt(1.4, sr); let p = 0, w = 0; for (let i = 0; i < n; i++) { const u = i / sr; w = w * 0.99 + hiss() * 0.01; const g = f * (0.78 + 0.22 * min(1, u / 0.07) + 0.02 * sin(u * 70) - 0.3 * max(0, u - len) / 0.2 + w * 0.3 + (k === 1 && u > 0.16 ? 0.12 : 0)); p = (p + g / sr) % 1; const x = (saw(p, g / sr) + hiss() * 0.3) * (0.7 + 0.3 * sin(TAU * 47 * u)); d[i] = (A.run(x, 1150).band + B.run(x, 620).band * 0.6) * min(1, u / 0.02) * (u > len ? exp(-(u - len) / 0.05) : 1); } breath(d, sr, () => 3000, (u) => 0.12 * min(1, u / 0.03) * exp(-u / 0.14)); }); // a paper party blower rolling out and back

// ── the sky ──
const surf = (k) => wave([2.9, 2.3][k], (c, n, sr) => c.forEach((d, s) => { const at = [0.5, 0.22][k] + s * 0.05, t = [0.55, 0.42][k]; breath(d, sr, (u) => 180 + 500 * min(1, u / at) ** 2, (u) => (u < at ? (u / at) ** 2 : exp(-(u - at) / 0.35)) * 0.9, { kind: 'low' }); breath(d, sr, (u) => u < at ? 700 : 900 + 2300 * exp(-(u - at) / 0.5), (u) => u < at ? 0.3 * (u / at) ** 3 : min(1, (u - at) / 0.03) * exp(-(u - at) / t), { q: 0.5 }); drops(d, sr, 26, at + 0.1, at + 1.5, 0.1); }), { sr: LO, ch: 2 }); // it rears up, breaks, and runs hissing up the sand
const drag = () => wave(1.15, (c, n, sr) => c.forEach((d, s) => { breath(d, sr, (u) => 500 + 1900 * (u / 1.1) ** 2, (u) => (u / 1.08) ** 1.6 * (u > 1.08 ? 0 : 1), { q: 0.8 }); for (let j = 0; j < 34; j++) { const t = rnd() ** 0.6 * 1.05; ring(d, sr, [[1500 + rnd() * 2200, 0.16 * t, 0.005]], t); } }), { sr: LO, ch: 2 }); // the wave sucking back over the pebbles, holding its breath
const rocket = (k) => wave([2.7, 2.2][k], (c, n, sr) => { const at = [0.7, 0.05][k]; c.forEach((d, s) => { if (!k) { breath(d, sr, (u) => 1500 + 1700 * u / at, (u) => u < at ? 0.22 * (0.3 + u) : 0, { q: 3 }); osc(d, sr, sine, (u) => 700 + 1100 * (u / at) + 30 * sin(u * 80), (u) => u < at - 0.08 ? 0.05 * min(1, u / 0.1) : 0); } drop(d, sr, 150, 66, 0.04, 0.12, 0.45, at); burst(d, sr, 1500, 330, 0.1, 1.7, { at, q: 0.5 }); for (let j = 0; j < 64; j++) { const t = at + 0.14 + rnd() ** 1.3 * 1.5; burst(d, sr, 2400 + rnd() * 4200, 2600, 0.004 + rnd() * 0.006, 1.7 * exp(-(t - at) * 1.7) * rnd(), { at: t, q: 1.4 }); } if (k) { drop(d, sr, 120, 60, 0.04, 0.1, 0.25, 0.62); burst(d, sr, 1200, 300, 0.09, 1, { at: 0.62, q: 0.5 }); } }); }, { sr: LO, ch: 2 }); // up over the water, a bang, and gold falling
const douse = () => wave(0.95, (c, n, sr) => c.forEach((d) => { breath(d, sr, (u) => 5200 * exp(-u / 0.6) + 900, (u) => min(1, u / 0.02) * exp(-u / 0.24) * (0.8 + 0.2 * hiss()), { q: 0.6 }); drops(d, sr, 14, 0, 0.6, 0.35, 1.3); }), { ch: 2 }); // a bucket of sea over the fire
const skate = (k) => wave(2.2, (c, n, sr) => { let t = 0.05; const end = [2.1, 1.25][k]; while (t < end - 0.1) { const u = t / end, v = sin(u * 3.1) ** 1.3, side = k ? 1 - u : u; for (const [o, a] of [[0, 1], [0.034, 0.7]]) c.forEach((d, s) => plank(d, sr, 1.5 + rnd() * 0.3, v * a * (s ? side : 1 - side), t + o, { long: 0.35, knock: 0.7 })); t += 0.088 + rnd() * 0.022; } c.forEach((d, s) => { breath(d, sr, () => 700, (u) => u < end ? 0.12 * sin(u / end * 3.1) : 0, { q: 0.6 }); if (k) { plank(d, sr, 1.7, 1, 1.2, { knock: 1.6 }); plank(d, sr, 1.1, 0.9, 1.68, { loose: 3 }); } }); }, { sr: LO, ch: 2 }); // wheels ticking over the gaps, and once somebody pops it and lands
// ── loops ──
const night = () => F.gust({ sec: 5, f: 210, q: 0.5, wild: 0.4 }); // wind over open ground
const party = () => wave(7.5, (c, n, sr) => { c.forEach((d, s) => { voices(d, sr, 6, s ? 'eh' : 'ah', 0.4, (u, q) => 0.78 + 0.16 * sin(u * (1.3 + q.r * 2) + q.w), (u, q) => max(0, sin(u * (14 + q.r * 11) + q.w)) * max(0.04, sin(u * (0.9 + q.r * 1.6) + q.w * 2))); voices(d, sr, 2, 'eh', 0.6, ...ha(5.2 + s * 0.5, 1).map((f) => (u, q) => f((u + s * 3.6 + 0.3) % 7.5, q))); }); for (let j = 0; j < 5; j++) ring(c[j & 1], sr, [[2300 + rnd() * 900, 0.05, 0.05], [3900 + rnd() * 900, 0.03, 0.03]], 0.6 + j * 1.4 + rnd() * 0.5); }, { sr: FAR, ch: 2, loop: 0.5 }); // talk, somebody's joke, glasses
const rolling = () => wave(2.6, ([d], n, sr) => { breath(d, sr, () => 420, () => 0.25, { q: 0.7 }); let t = 0.02; while (t < 2.55) { const v = 0.35 + rnd() * 0.65, p = 1.1 + rnd() * 0.7; plank(d, sr, p, v, t, { long: 0.4, knock: 0.35 }); if (rnd() < 0.6) plank(d, sr, p * 1.06, v * 0.6, t + 0.021, { long: 0.35, knock: 0.3 }); t += 0.075 + rnd() * 0.055; } low(d, sr, 2600); }, { sr: LO, loop: 0.05 }); // tyres over the gaps between the boards, no two boards the same
const flutter = () => wave(1.9, ([d], n, sr) => { const A = new Filt(0.8, sr); let a = 0; for (let i = 0; i < n; i++) { const u = i / sr; a = a * 0.999 + hiss() * 0.012; d[i] = A.run(hiss(), 620 * (1 + clamp(a, -0.4, 0.6))).band * (0.65 + 0.35 * sin(TAU * round(12.6 * 1.9) / 1.9 * u) * (1 + a)); } }, { sr: LO, loop: 0.3 }); // air rushing under a car that has left the ramp

export default {
  id: 'beach', songs, play, chime: [58, 63, 65, 67, 70, 75], bells: { inst: 'bells', from: 53, to: 98, len: 0.3 },
  level: { music: loud, fx: 0.8, room: 0.4 }, first: 'drag surf bounce grab zip bump nudge spring rise land rolling motor',
  make: {
    ...kit,
    bounce: many(6, bounce), rim: many(4, (k) => F.rim({ k, pitch: 1.07, long: 0.85 })), board: many(3, (k) => wave(0.6, ([d], n, sr) => { lay(d, sr, F.board({ k, pitch: 0.92 }), 0.9); plank(d, sr, 1.25, 0.35, 0.03, { loose: k + 1 }); })), wall: many(4, wall), ramp: many(4, ramp),
    net: many(4, (k) => F.net({ k, pitch: 1.05 })), swish: many(3, swish), slam: many(2, slam), grab: many(5, grab),
    spike: many(3, spike), smash: many(3, smash), snatch: many(4, snatch), fan: many(4, fan),
    zip: many(6, zip), bump: many(6, bump), nudge: many(4, nudge), land: many(5, land), spring: many(3, spring), rise: many(3, rise), lob: many(4, lob),
    // now: a drop of glass that jumps up to its note. Drawn on a C, played on whatever chord the band is on
    ripe: () => wave(0.34, ([d], n, sr) => { const f = hz(84); let p = 0; for (let i = 0; i < n; i++) { const u = i / sr; p += TAU * f * (1 - 0.32 * exp(-u / 0.006)) / sr; d[i] = (sin(p) * exp(-u / 0.075) + 0.42 * sin(2 * p) * exp(-u / 0.045) + 0.3 * sin(2.76 * p) * exp(-u / 0.022) + 0.12 * sin(5.4 * p) * exp(-u / 0.01)) * min(1, u / 0.001); } burst(d, sr, 4200, 3000, 0.002, 0.3); }),
    roar: many(3, roar), wow: many(3, wow), laugh: many(4, laugh), aww: many(2, aww), claps: many(2, claps), feet: many(2, feet), tooter: many(3, tooter),
    surf: many(2, surf), drag, rocket: many(2, rocket), douse, skate: many(2, skate),
    whistle: () => F.whistle({ sec: 0.4, pitch: 0.97 }), horn: () => F.horn({ notes: [103.8, 155.4, 207.9, 220.4], sec: 1.35, bright: 1900 }), // the last ferry, not the brass section
    tock: () => wave(0.16, ([d], n, sr) => { ring(d, sr, [[690, 0.8, 0.02], [1130, 0.45, 0.014], [410, 0.5, 0.026]]); burst(d, sr, 1900, 1300, 0.003, 0.5); }), // knuckles on the rail
    motor: () => F.motor({ turn: 104, sec: 1.9, cogs: 7, whine: 0.06, grit: 0.5, body: 520 }), rolling, flutter, night, party, hall: () => space(1.2, { tail: 0.17, dark: 900, top: 3400, early: [0.043, 0.081, 0.127, 0.205], punch: 1.2 }), // open sky: it comes back off the shop fronts and then it is gone
  },
  motor: [
    { name: 'motor', rate: (s) => 0.6 + s.speed * 0.9 + (s.air ? 0.35 : 0) + s.pull * 0.3, vol: (s) => 0.015 + s.pull * 0.15 + Math.min(1, s.speed) * 0.008, cut: (s) => 500 + s.pull * 2200 + s.speed * 500 },
    { name: 'rolling', rate: (s) => 0.5 + s.speed * 0.75, vol: (s) => (s.air ? 0 : Math.min(1, s.speed) ** 1.3 * (0.03 + s.pull * 0.22)), cut: (s) => 700 + s.speed * 900 + s.pull * 1500 },
    { name: 'flutter', rate: (s) => 0.8 + s.speed * 0.4, vol: (s) => (s.air ? 0.07 + s.pull * 0.05 : 0), cut: () => 2600 },
  ],
  beds: { night: { base: 0.07 }, party: { base: 0.02, cheer: 0.1 } },
  idle: [
    { name: 'tooter', every: [50, 110], vol: [0.02, 0.04], wet: 1 }, { name: 'rocket', every: [55, 120], vol: [0.05, 0.09], wide: 0.9, wet: 0.9, rate: 0.85 },
    { name: 'skate', every: [45, 100], vol: [0.04, 0.07], wide: 0.4 }, { name: 'laugh', every: [25, 60], vol: [0.04, 0.08], wide: 0.8 },
  ],
  cues: {
    ready(d) { d.hit('drag', 0.36, { vary: 0 }); d.bell([d.key + 60], 0.18, { len: 0.3 }); d.hit('laugh', 0.1, { at: 0.2, pan: 0.5 }); },
    go(d, e) { if (!e.start) { d.hit('tock', 0.13, { rate: any(0.9, 1, 1.12), wet: 0.4 }); if (luck(0.4)) d.hit('whistle', 0.012, { at: 0.08, wet: 1 }); return; } // play on: a knock on the rail, now and then somebody's whistle a long way down the pier
      d.hit('surf', 0.6, { vary: 0, wet: 0.3, at: 0 }); d.hit('whistle', 0.15, { wet: 0.8 }); d.bell([d.key + 67, d.key + 72], 0.3, { gap: 0.02, last: 0.6 }); d.hit('roar', 0.3, { at: 0.12, wet: 0.5 }); d.swell(0.8, 2); },
    bounce(d, e, x) {
      const v = x.power;
      if (e.hit === 'rim') { d.hit('rim', 0.13 + v * 0.32, { rate: 1.05 - v * 0.08, wet: 0.6 }); if (v > 0.6) d.hit('board', 0.2, { at: 0.02 }); }
      else if (e.hit === 'board') d.hit('board', 0.16 + v * 0.38, { wet: 0.45 });
      else if (e.hit === 'wall') d.hit('wall', 0.18 + v * 0.78, { rate: 1.12 - v * 0.2, wet: 0.25 });
      else if (e.hit === 'card') d.hit('ramp', 0.12 + v * 0.45, { rate: 1.12 - v * 0.2, wet: 0.2, gap: 0.09 });
      else if (e.hit === 'car') d.hit('nudge', 0.15 + v * 0.45, { rate: 1.2 });
      else d.hit('bounce', 0.12 + v * 0.62, { rate: 0.93 + v * 0.1, wet: 0.12 + v * 0.1 });
    },
    grab(d, e, x) { d.hit('grab', 0.5 * x.near); if (x.own && luck(0.6)) d.bell(d.tones(any(1, 1, 2), any(70, 74, 79)), 0.07, { len: 0.1, gap: 0.05 }); },
    toss(d, e, x) { d.hit('lob', 0.16 * x.near, { rate: 1.25, at: 0.02 }); },
    pass(d, e, x) { d.hit('lob', 0.36 * x.near, { rate: 1.15 }); },
    shoot(d, e, x) { // a perfect one leaves the hand singing, a bad one leaves it tired
      const g = e.grade ?? 1; d.hit('lob', 0.46 * x.near, { rate: [0.85, 1, 1.1][g], wet: 0.15 }); d.hit('grab', 0.3 * x.near, { rate: 0.8 }); if (g === 2) d.bell(d.tones(2, x.own ? 79 : 72), 0.07 * x.near, { at: 0.05, gap: 0.06, len: 0.2 }); if (x.own) d.swell(0.4, 1);
    },
    zip(d, e, x) { d.hit('zip', 0.5 * x.near, { rate: x.own ? 1 : 0.9, vary: 0.07, wet: 0.08 }); if (x.own && luck(0.35)) d.hit('fan', 0.18, { rate: 1.2, at: 0.03 }); },
    // up the ramp: the plank lets go and there is nothing but air
    jump(d, e, x) { d.hit('spring', 0.4 * x.near, { rate: 1.18, vary: 0.08, wet: 0.15 }); d.hit('rise', 0.3 * x.near, { at: 0.04, rate: 1.1 }); },
    leap(d, e, x) { d.hit('spring', 0.43 * x.near, { rate: 0.92, wet: 0.25 }); d.hit('rise', 0.38 * x.near, { at: 0.05, rate: 0.9, wet: 0.2 }); if (x.own) d.bell(d.tones(3, 62), 0.065, { at: 0.06, gap: 0.09, len: 0.14 }); else d.hit('aww', 0.08, { at: 0.1, rate: 1.3 }); d.swell(0.6, 1.1); },
    swing(d, e, x) { d.hit('fan', 0.36 * x.near, { vary: 0.09, wet: 0.1 }); },
    swat(d, e, x) {
      if (!e.block) { d.hit('spike', 0.5 * x.near, { rate: 1.15, wet: 0.3 }); d.hit('fan', 0.25 * x.near, { at: 0.03 }); return; }
      const v = x.own ? 0.66 : 0.46; d.dip(0.4, 0.9); d.hit('spike', 0.8 * v, { rate: x.own ? 1 : 0.93, wet: 0.55, vary: 0.03 }); d.hit('smash', 0.6 * v, { at: 0.1 + Math.random() * 0.03, wet: 0.35 }); d.hit('wow', 0.62 * v, { at: 0.17, wet: 0.5, rate: x.own ? 1 : 0.95 });
      if (x.own) d.bell(d.tones(2, 74), 0.14, { at: 0.13, gap: 0.09 }); else if (x.lost) d.bell(d.tones(2, 58).reverse(), 0.1, { at: 0.15, gap: 0.1 });
      const [then, vol, at] = x.own ? any(['laugh', 0.28, 0.85], ['feet', 0.38, 0.55], ['claps', 0.34, 0.6], ['tooter', 0.09, 0.95]) : any(['laugh', 0.24, 0.8], ['laugh', 0.2, 1], ['claps', 0.2, 0.7]); d.hit(then, vol, { at, wet: 0.4, pan: any(-0.5, 0, 0.5) }); d.swell(1, 2);
    },
    land(d, e, x) { d.hit('land', 0.39 * x.near, { vary: 0.06, wet: 0.1 }); },
    bump(d, e, x) { const p = Math.min(1, x.raw / 50); if (p < 0.42) d.hit('nudge', 0.2 + p * 0.55, { vary: 0.1 }); else { d.hit('bump', 0.13 + p * 0.38, { rate: 1.12 - p * 0.2, vary: 0.08 }); if (p > 0.75 && luck(0.5)) d.hit('land', 0.12, { at: 0.07, rate: 1.2 }); } },
    steal(d, e, x) { d.hit('snatch', 0.62, { wet: 0.3 }); d.hit('nudge', 0.3, { at: 0.02, rate: 0.85 }); if (x.won) { d.chime(2, 0.3, { from: any(72, 74, 77), at: 0.05 }); if (luck(0.3)) d.hit('claps', 0.12, { at: 0.2 }); } if (x.lost) { d.chime(2, 0.2, { from: any(57, 60), down: true, at: 0.05 }); if (luck(0.3)) d.hit('laugh', 0.1, { at: 0.25 }); } d.swell(0.4, 0.9); },
    miss(d, e, x) { if (x.own) { d.hit('aww', 0.2, { at: 0.05, wet: 0.4 }); if (luck(0.4)) d.hit('laugh', 0.08, { at: 0.6 }); } else d.hit(any('laugh', 'claps'), 0.09, { at: 0.12, wet: 0.4 }); },
    ripe(d) { const n = d.tones(2, 82); d.hit('ripe', 0.25, { rate: hz(n[0]) / hz(84), vary: 0, pan: 0, wet: 0.12, gap: 0.02 }); d.hit('ripe', 0.3, { rate: hz(n[1]) / hz(84), vary: 0, pan: 0, at: 0.055, wet: 0.2, gap: 0.02 }); },
    basket(d, e, x) {
      const two = e.double ? 1.12 : 1, loud = e.dunk || e.lit; d.dip(0.5, x.us ? 1 : 0.7);
      d.hit(e.swish ? 'swish' : 'net', (e.swish ? 1 : 0.8) * (x.us ? 1 : 0.8), { wet: 0.5 }); if (e.dunk) d.hit('slam', x.us ? 1.1 : 0.75, { wet: 0.5, at: 0.01 });
      if (!x.us) { d.chime(2, 0.13, { from: 55, down: true, at: 0.16 }); d.hit(any('aww', 'claps', 'claps'), loud ? 0.26 : 0.18, { at: 0.2, wet: 0.5 }); if (e.dunk || e.pts > 2) d.hit('wow', 0.26, { at: 0.18, wet: 0.5 }); d.swell(0.4, 1.3); return; }
      d.chime(e.pts === 3 ? 4 : 3, 0.22, { from: any(63, 67, 70), at: 0.14, gap: e.swish ? 0.065 : 0.085 });
      if (e.swish) d.hit('wow', 0.34, { at: 0.08, wet: 0.5, rate: 1.06 }); d.hit('roar', (loud ? 0.68 : 0.34) * two, { at: e.swish ? 0.4 : 0.16, wet: 0.5 }); d.hit('claps', (loud ? 0.4 : 0.26) * two, { at: 0.35 }); if (loud) d.hit('feet', 0.4, { at: 0.3, wet: 0.2 });
      for (const [n, v, at] of any([['tooter', 0.09, 0.55]], [['laugh', 0.2, 0.9]], [['tooter', 0.07, 0.7], ['laugh', 0.14, 1.1]], [['rocket', 0.16, 0.3]])) d.hit(n, v, { at, wet: 0.7, pan: any(-0.6, 0.6) }); d.swell(loud ? 1 : 0.7, loud ? 2.6 : 1.8);
    },
    cool(d) { d.hit('douse', 0.26, { wet: 0.3 }); d.bell(d.tones(2, 65).reverse(), 0.1, { at: 0.05, gap: 0.12 }); },
    double(d) { d.dip(0.6, 1); d.hit('rocket', 0.5, { wet: 0.5, vary: 0 }); d.bell([7, 12, 14, 19].map((n) => d.key + 60 + n), 0.22, { gap: 0.075, len: 0.12, last: 0.5 }); d.bell([d.key + 79, d.key + 84], 0.18, { at: 0.42, gap: 0.09, len: 0.12, last: 0.5 }); d.hit('roar', 0.32, { at: 0.75, wet: 0.5 }); d.swell(1, 3); },
    // the clock also counts a nought, but that one is the horn's
    tick(d, e) { if (!(e.n > 0)) return; d.hit('tock', e.n < 4 ? 0.98 : e.n & 1 ? 0.36 : 0.42, { rate: { 1: 1.68, 2: 1.5, 3: 1.26 }[e.n] || (e.n & 1 ? 0.94 : 1), vary: 0, wet: 0.2 }); if (e.n < 4) d.hit('feet', 0.18, { at: 0.02 }); if (e.n < 4) d.bell([d.key + { 1: 72, 2: 67, 3: 60 }[e.n]], 0.17, { len: 0.14 }); },
    buzzer(d) { d.dip(0.3, 1.3); d.hit('horn', 0.36, { vary: 0, wet: 0.7 }); d.swell(0.7, 1.4); },
    overtime(d) { d.hit('wow', 0.5, { wet: 0.5 }); d.hit('feet', 0.45, { at: 0.3 }); d.bell([d.key + 67, d.key + 72, d.key + 74], 0.2, { at: 0.1, gap: 0.1 }); d.swell(1, 2.5); },
    over(d, e, x) {
      const won = e.winner === undefined || e.winner === x.me.team; d.dip(won ? 0.12 : 0.2, 3); if (!e.quiet) d.hit('horn', 0.36, { vary: 0, wet: 0.7 }); d.motif(won, won ? 0.36 : 0.3, { at: 0.7, step: won ? 0.12 : 0.17 });
      if (won) { d.hit('roar', 0.55, { at: 0.35, wet: 0.5 }); d.hit('feet', 0.4, { at: 0.5 }); d.hit('rocket', 0.42, { at: 0.75, wet: 0.5 }); d.hit('claps', 0.45, { at: 0.9 }); d.hit('tooter', 0.1, { at: 1.5, wet: 0.7 }); d.hit('roar', 0.4, { at: 1.9, wet: 0.5, rate: 1.05 }); d.swell(1, 4); }
      else { d.hit('aww', 0.38, { at: 0.35, wet: 0.5 }); d.hit('claps', 0.18, { at: 1.1 }); d.swell(0.4, 2); }
    },
  },
};
