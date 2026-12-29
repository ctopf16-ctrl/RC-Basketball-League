// Long Shot: a wooden floor laid on a city roof, an hour before dark or well after it. Everything here is soft and dry: leather, varnished boards,
// cloth, a mesh fence, a dozen friends on folding chairs, and the street a long way down. The record player gets to join in: now and then a hand scratches the record.
import * as F from '../family.js';
import { PI, TAU, LO, sin, exp, min, max, floor, round, rnd, hiss, clamp, wave, many, Filt, ring, burst, drop, low, high, peak, breath, squeal, voices, clapping, whirr, engine, saw, tri, osc, swell } from '../draw.js';
import { songs, play, kit, loud } from './aim.songs.js';

const FAR = 14000; // samples a second: plenty for anything heard across a street
const near = (k, by) => 1 + (k ? (rnd() * 2 - 1) * by : 0); // take 0 is the plain one

const over = (base, more) => wave(base.out[0].length / base.sr, (c, n, sr) => { base.out.forEach((b, s) => c[s].set(b)); more(c[0], sr); }, { sr: base.sr, ch: base.out.length }); // one of the league's own sounds with something of this roof on top

// ── the floor and what stands on it ──
// the league's ball on narrow varnished boards: each lands on a different one
const ball = (k) => over(F.ball({ k, pitch: 0.95, slap: 0.8 }), (d, sr) => { const p = [1, 1.19, 0.86, 1.08, 0.94][k]; ring(d, sr, [[386, 0.5, 0.034], [612, 0.42 * near(k, 0.5), 0.026], [873, 0.24 * near(k, 0.6), 0.02], [1310, 0.1, 0.012]].map(([f, a, t]) => [f * p, a, t])); burst(d, sr, 1250 * p, 600, 0.009, 0.9 * near(k, 0.4)); });
// the hollow under the boards answering a hard knock, and the springs giving it back a moment later
const boards = (k) => wave(0.55, ([d], n, sr) => { const p = near(k, 0.12), back = 0.058 * near(k, 0.3); drop(d, sr, 132 * p, 74 * p, 0.03, 0.1, 1); ring(d, sr, [[151, 0.5, 0.09], [226, 0.42, 0.07], [341, 0.34, 0.05], [523, 0.16, 0.035]].map(([f, a, t]) => [f * p * near(k, 0.05), a * near(k, 0.5), t])); burst(d, sr, 520, 240, 0.02, 0.8); ring(d, sr, [[187 * p, 0.3, 0.05], [402 * p, 0.2, 0.03]], back); burst(d, sr, 900, 500, 0.006, 0.3, { at: back }); }, { sr: LO });
// the ball rolling to a stop: all leather and hardly any floor
const pat = (k) => wave(0.24, ([d], n, sr) => { const p = [1, 1.16, 0.9, 1.07, 0.82][k]; drop(d, sr, 168 * p, 104 * p, 0.012, 0.034, 0.8); ring(d, sr, [[292 * p, 0.42 * near(k, 0.5), 0.032], [467 * p, 0.36 * near(k, 0.6), 0.024], [905 * p, 0.08 * near(k, 0.8), 0.03]]); burst(d, sr, 1200 * near(k, 0.3), 480, 0.008, 0.9 * near(k, 0.4)); }, { sr: LO });
// the wire fence round the roof: the hit runs out along the mesh, reaches a post and comes back
const fence = (k) => wave(0.85, (c, n, sr) => { const p = [0.95, 1.12, 0.82, 1.02, 0.72][k], posts = [0, 0.085 * near(k, 0.3), 0.19 * near(k, 0.25), 0.33 * near(k, 0.2)]; c.forEach((d, s) => { posts.forEach((at, j) => { const v = 0.55 ** j; for (let i = 0; i < 26 - j * 4; i++) { const f = (820 + rnd() ** 1.6 * 2700) * p; ring(d, sr, [[f, 0.3, 0.016 + rnd() * 0.035], [f * 1.41, 0.14, 0.014]], at + rnd() ** 2 * 0.06 + (s ? 0.004 : 0), v * (0.4 + rnd())); } burst(d, sr, 1700 * p, 900, 0.018, 1.1 * v, { at }); }); ring(d, sr, [[196 * p, 0.35, 0.05], [331 * p, 0.45, 0.08], [548 * p, 0.32, 0.07]]); drop(d, sr, 170 * p, 98 * p, 0.012, 0.025, 0.4); low(d, sr, 4600); }); }, { sr: LO, ch: 2 });
// the brick ledge under it: dull, with a little grit
const ledge = (k) => wave(0.3, ([d], n, sr) => { const p = near(k, 0.12); drop(d, sr, 210 * p, 120 * p, 0.014, 0.03, 0.7); ring(d, sr, [[318 * p, 0.4, 0.018], [540 * p, 0.3, 0.013]]); burst(d, sr, 1500 * near(k, 0.2), 520, 0.012, 2); for (let i = 0; i < 9; i++) burst(d, sr, 1400 + rnd() * 2200, 1200, 0.002, 0.3 * rnd(), { at: 0.015 + rnd() ** 2 * 0.14, q: 2 }); }, { sr: LO });
// the iron post the hoop is bolted to, still swaying
const post = (k) => wave(1.1, ([d], n, sr) => { const p = near(k, 0.07), v = 9.5 * near(k, 0.2); ring(d, sr, [[88, 0.6, 0.2], [176, 0.5, 0.24], [283, 0.42, 0.28], [431, 0.26, 0.2], [697, 0.14, 0.13]].map(([f, a, t]) => [f * p * near(k, 0.02), a * near(k, 0.3), t])); for (let i = 0; i < n; i++) { const u = i / sr; d[i] *= 1 - 0.45 * (0.5 - 0.5 * Math.cos(TAU * v * u)) * exp(-u / 0.5); } burst(d, sr, 1200, 500, 0.008, 0.8); }, { sr: LO });

// ── the cars ──
// soft bumpers leaning on each other. Some of them catch a tyre, some click a clip on the shell
const nudge = (k) => wave(0.26, ([d], n, sr) => { const p = near(k, 0.2); drop(d, sr, 225 * p, 130 * p, 0.016, 0.028, 0.8); ring(d, sr, [[338 * p, 0.35, 0.02], [527 * p, 0.25 * near(k, 0.6), 0.016]]); burst(d, sr, 980 * near(k, 0.35), 380, 0.014, 1.5 * near(k, 0.4)); if (k % 3 === 1) squeal(d, sr, 610 * near(k, 0.15), 540, 0.055, 0.35, 0.02); if (k % 3 === 2) { ring(d, sr, [[930 * p, 0.12, 0.012], [1480 * p, 0.08, 0.009]], 0.012 + rnd() * 0.02); burst(d, sr, 2100, 1500, 0.003, 0.3, { at: 0.03 + rnd() * 0.03 }); } low(d, sr, 4200); }, { sr: LO });
// a tyre turning on varnish
const chirp = (k) => wave(0.24, ([d], n, sr) => { const f = [760, 640, 850, 700, 590][k % 5], up = k & 1; squeal(d, sr, f, f * (up ? 1.16 : 0.84), 0.09 + 0.02 * (k % 3), 1, 0.004); if (k > 2) squeal(d, sr, f * 0.94, f * 0.8, 0.05, 0.55, 0.12); burst(d, sr, 1400, 800, 0.03, 0.22, { rise: 0.01 }); low(d, sr, 3400); }, { sr: LO });
const touch = (k) => wave(0.5, ([d], n, sr) => { const p = near(k, 0.12); drop(d, sr, 140 * p, 66 * p, 0.03, 0.07, 1); ring(d, sr, [[162 * p, 0.4, 0.07], [247 * p, 0.35, 0.05], [390 * p, 0.2, 0.035]]); burst(d, sr, 820, 260, 0.02, 0.8); squeal(d, sr, 690 * near(k, 0.12), 560, 0.1, 0.3, 0.02); burst(d, sr, 700, 400, 0.012, 0.35, { at: 0.11 * near(k, 0.2) }); }, { sr: LO }); // four tyres, then the springs
// over it goes: shell and wheels knocking on the boards, closer and closer together, then the wheels run down
const tumble = (k) => wave(1.05, ([d], n, sr) => { let t = 0, gap = 0.17 * near(k, 0.2), v = 1; for (let i = 0; i < 6; i++) { const p = near(1, 0.25); drop(d, sr, 170 * p, 84 * p, 0.02, 0.05, v, t); ring(d, sr, [[233 * p, 0.45, 0.05], [371 * p, 0.35, 0.045], [640 * p, 0.2, 0.03]], t, v); burst(d, sr, 1500 * p, 600, 0.012, v, { at: t }); t += gap; gap *= 0.74; v *= 0.7; } whirr(d, sr, (u) => 150 - 95 * min(1, u), (u) => 0.12 * clamp((u - 0.1) / 0.1) * exp(-max(0, u - 0.4) / 0.25), { cogs: 5, whine: 0.1, body: 600 }); }, { sr: LO });
// a flip is a coat being swung round: the cloth beats the air, slower or faster
const cloth = (k) => wave(0.5, (c, n, sr) => { const p = [1, 0.74, 1.3, 0.88, 1.12, 0.64][k], sec = [0.4, 0.44, 0.3, 0.36, 0.42, 0.34][k], top = [0.4, 0.28, 0.55, 0.35, 0.5, 0.2][k], beat = [17, 12, 24, 20, 14, 27][k], thick = [0.8, 1.2, 0.5, 1, 0.7, 1.4][k], ph = rnd(); c.forEach((d, s) => { const A = new Filt(1.1, sr), B = new Filt(0.9, sr), C = new Filt(0.7, sr); let g = 0; for (let i = 0; i < n; i++) { const u = i / sr, v = clamp(u / sec), e = (v < top ? (v / top) ** 1.6 : exp(-(v - top) / 0.24)), w = (beat * u * (1 + 0.5 * v) + ph + s * 0.08) % 1, flap = 0.3 + 0.7 * exp(-w * 3.4) * min(1, w * 14), x = hiss(); g += (flap - g) * 0.02; const side = s ? 0.55 + 0.45 * v : 1 - 0.45 * v; d[i] = (A.run(x, p * (330 + 820 * sin(min(1, v) * PI * 0.8) ** 1.3)).band * g * 1.6 + B.run(x, 2100 * p).band * g * g * 0.16 + C.run(x, 260).low * thick) * e * side; } low(d, sr, 3600); let sum = 0; for (const x of d) sum += x * x; const lift = 0.42 / Math.sqrt(sum / n); for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i] * lift); }); }, { ch: 2, sr: LO });
// the springs under the car letting go. Low, loose and short, more a creaky chair than a cartoon
const spring = (k) => wave(0.42, ([d], n, sr) => { const p = near(k, 0.16), up = [1, -0.6, 1.4, 0.5, -1][k % 5], shake = 27 * near(k, 0.25); let a = 0; const N = new Filt(3, sr); for (let i = 0; i < n; i++) { const u = i / sr, f = p * (212 + 60 * up * min(1, u / 0.16)) * (1 + 0.085 * sin(TAU * (shake * u - 24 * u * u)) * exp(-u / 0.14)); a += TAU * f / sr; const e = min(1, u / 0.004) * exp(-u / 0.085); d[i] = (sin(a) + 0.55 * sin(a * 2.32) * exp(-u / 0.06) + 0.3 * sin(a * 3.87) * exp(-u / 0.035)) * e + N.run(hiss(), f * 4).band * 0.25 * e; } burst(d, sr, 1300, 700, 0.006, 0.4); }, { sr: LO });
// up on the back wheels to shoot
const rear = (k) => wave(0.34, ([d], n, sr) => { const [a, b, sec] = [[560, 740, 0.1], [480, 590, 0.14], [690, 830, 0.075]][k]; squeal(d, sr, a, b, sec, 0.7, 0.004); whirr(d, sr, (u) => (110 + 420 * min(1, u / (sec * 1.8))) * [1, 0.8, 1.2][k], (u) => 0.4 * min(1, u / 0.02) * exp(-max(0, u - sec) / 0.05), { cogs: 5, whine: 0.12, body: 700 }); drop(d, sr, 190, 130, 0.02, 0.03, 0.4); low(d, sr, 3800); }, { sr: LO });
// leather leaving leather: it drags, it lets go, and the ball is only air
const release = (k) => wave(0.5, (c, n, sr) => { const p = [1, 0.8, 1.2, 0.9][k], off = [0.085, 0.11, 0.06, 0.095][k], grain = [105, 82, 128, 95][k], open = [0.6, 0.8, 0.5, 1][k]; c.forEach((d, s) => { const A = new Filt(1.3, sr), B = new Filt(0.9, sr); for (let i = 0; i < n; i++) { const u = i / sr, x = hiss(), rub = u < off ? (u / off) ** 1.5 * (0.6 + 0.4 * sin(TAU * grain * u * (1 + u * 4))) : exp(-(u - off) / 0.012), air = u > off ? min(1, (u - off) / 0.03) * exp(-(u - off) / (s ? 0.12 : 0.09)) : 0; d[i] = A.run(x, (800 + 1500 * min(1, u / off)) * p).band * rub * 1.3 + B.run(x, (1900 - 1300 * clamp((u - off) / 0.3)) * p).band * air * open; } drop(d, sr, 330 * p, 205 * p, 0.012, 0.028, 0.75, off); ring(d, sr, [[1180 * p, 0.05, 0.03]], off); }); }, { ch: 2 });

// ── the record ──
// somebody's hand on the record. `dust` is what is in the groove; a scratch only runs back and forth over it, so its pitch follows the hand
const groove = (sec, sr) => { const g = new Float32Array(round(sec * sr)); voices(g, sr, 3, 'ah', 0.5, () => 1.05, (u) => min(1, u / 0.012)); for (const f of [174.6, 261.6, 349.2]) osc(g, sr, saw, f, (u) => 0.16 * min(1, u / 0.01)); burst(g, sr, 2600, 1400, 0.05, 1.2); low(g, sr, 4600); return g; };
const MOVES = [[[0.09, 0, 0.13], [0.1, 0.13, 0.01], [0.17, 0.01, 0.2]], [[0.07, 0, 0.1], [0.06, 0.1, 0.02], [0.07, 0.02, 0.11], [0.15, 0.11, 0]], [[0.13, 0.17, 0], [0.09, 0, 0.12], [0.02, 0.12, 0.12], [0.2, 0.12, 0.34]], [[0.06, 0, 0.08], [0.06, 0.08, 0], [0.06, 0, 0.08], [0.06, 0.08, 0], [0.2, 0, 0.26]]];
const scratch = (k) => wave(MOVES[k].reduce((a, m) => a + m[0], 0.06), ([d], n, sr) => { const g = groove(0.42, sr); let t = 0; for (const [sec, a, b] of MOVES[k]) { const L = round(sec * sr), s = round(t * sr); for (let i = 0; i < L && s + i < n; i++) { const v = i / L, p = (a + (b - a) * (0.5 - 0.5 * Math.cos(PI * v))) * sr, j = floor(p); d[s + i] = (g[j] + ((g[j + 1] || 0) - g[j]) * (p - j)) * min(1, sin(PI * v) * 2.2); } t += sec; } high(d, sr, 260); });
// the plug pulled out: a chord that sinks and stops
const spindown = () => wave(1.15, ([d], n, sr) => { const g = groove(1, sr); let p = 0; for (let i = 0; i < n; i++) { const u = i / sr, v = max(0, 1 - u / 1.05); p += v ** 1.4; const j = floor(p); d[i] = (g[j] + ((g[j + 1] || 0) - g[j]) * (p - j)) * min(1, v * 4); } low(d, sr, (u) => 300 + 3600 * max(0, 1 - u)); });

// ── a dozen friends ──
const one = (k) => wave(0.75, ([d], n, sr) => { const len = [0.32, 0.2, 0.42, 0.26, 0.36][k], bend = [(u) => 1.15 + 0.5 * min(1, u / 0.1) - 0.5 * u, (u) => 1.5 - 0.7 * u, (u) => 1.1 + 0.9 * min(1, u / 0.3), (u) => 1.35 - 1.2 * max(0, u - 0.1), (u) => 1.6 - 0.35 * min(1, u / 0.12)][k]; voices(d, sr, 1 + (k & 1), ['eh', 'ah', 'oo', 'eh', 'ah'][k], 0.4, bend, (u) => min(1, u / 0.025) * exp(-max(0, u - len) / 0.07)); }, { sr: LO }); // one of them shouting out
// each pair of hands claps at its own speed and stops when it has had enough
const claps = (k, m = 12, sec = 2.6) => wave(sec, (c, n, sr) => { for (let i = 0; i < m; i++) { let t = 0.05 + rnd() * 0.35; const gap = 0.17 + rnd() * 0.1, stop = sec * (0.35 + rnd() * 0.5), tone = 800 + rnd() * 900; while (t < stop) { const at = t; clapping(c, sr, 1, () => at, { tone, spread: 200 }); t += gap * (0.92 + rnd() * 0.16); } } for (const d of c) for (let i = 0; i < n; i++) d[i] *= min(1, (n - i) / sr / 0.9); }, { sr: LO, ch: 2 });

const few = (k, vowel, sec, bend) => wave(1.25, ([d], n, sr) => voices(d, sr, 5 + k, vowel, 0.5, bend, (u, q) => { const t = u - q.late * 0.16; return t < 0 ? 0 : min(1, t / 0.08) * exp(-max(0, t - sec) / 0.2); }), { sr: LO });
const groan = (k) => few(k, ['oh', 'ah', 'oo'][k], [0.28, 0.2, 0.36][k], (u) => [1.1, 0.98, 1.2][k] - [0.3, 0.26, 0.42][k] * min(1, u / 0.8)); // so close
const ooh = (k) => few(k, ['oo', 'oh', 'oo'][k], [0.4, 0.3, 0.22][k], (u) => [0.95, 0.9, 1.1][k] + [0.45, 0.4, 0.5][k] * min(1, u / [0.3, 0.2, 0.16][k]) - 0.2 * max(0, u - 0.4));

// ── the city ──
// tyres on a road twenty floors down, one lot of traffic lights after another
const city = () => wave(8, (c, n, sr) => { const cars = Array.from({ length: 7 }, (_, i) => [0.8 + i * 0.95 + rnd() * 0.5, 0.4 + rnd() * 0.5, 420 + rnd() * 420, rnd(), 0.4 + rnd() * 0.6]); c.forEach((d, s) => { const A = new Filt(0.6, sr), B = new Filt(0.8, sr), C = cars.map(() => new Filt(1, sr)); let w = 0; for (let i = 0; i < n; i++) { const u = i / sr, x = hiss(); w = w * 0.9997 + hiss() * 0.002; d[i] = A.run(x, 190).low * (1 + clamp(w * 4, -0.5, 0.8)) + B.run(x, 520).band * 0.22; for (let j = 0; j < cars.length; j++) { const [at, wide, f, side, v] = cars[j], q = (u - at) / wide; if (q > -3 && q < 3) d[i] += C[j].run(x, f).band * v * 0.5 * exp(-q * q) * (s ? side : 1 - side); } } }); }, { sr: FAR, ch: 2, loop: 0.7 });
// later on: a deeper city, and the fans on the roof next door
const night = () => wave(8, (c, n, sr) => c.forEach((d, s) => { const A = new Filt(0.7, sr), B = new Filt(0.8, sr); let w = 0; const f = swell(8, s ? 97.6 : 97.3); for (let i = 0; i < n; i++) { const u = i / sr, x = hiss(); w = w * 0.9998 + hiss() * 0.0016; const fan = 1 + 0.25 * sin(TAU * 7.375 * u); d[i] = A.run(x, 135).low * (1 + clamp(w * 4, -0.5, 0.8)) + B.run(x, 330).band * 0.2 * fan + (sin(TAU * f * u) * 0.05 + sin(TAU * f * 2 * u) * 0.028 + sin(TAU * f * 3 * u + s) * 0.014) * fan; } }), { sr: FAR, ch: 2, loop: 0.7 });
// the sign: gas and a tired transformer. It catches now and then
const neon = () => wave(6, ([d], n, sr) => { let v = 1, want = 1; const B = new Filt(1.1, sr); for (let i = 0; i < n; i++) { const u = i / sr; if (!(i % 900)) want = rnd() < 0.12 && u > 1 && u < 5 ? 0.15 + rnd() * 0.4 : 1; v += (want - v) * 0.004; const p = 120 * u % 1; d[i] = (B.run(exp(-p * 7) - 0.14 + hiss() * 0.05, 780).band + 0.25 * sin(TAU * 120 * u)) * v; } low(d, sr, 2600); }, { sr: FAR, loop: 0 });

// ── now and then, far away ──
const siren = (k) => wave(6.4, (c, n, sr) => { const A = [new Filt(0.8, sr), new Filt(0.8, sr)]; let p = 0; const slow = [2.7, 1.9][k]; for (let i = 0; i < n; i++) { const u = i / sr, f = (560 + 260 * (0.5 - 0.5 * Math.cos(TAU * u / slow)) ** 0.8) * (1.03 - 0.06 * u / 6.4); p = (p + f / sr) % 1; const e = sin(PI * clamp(u / 6.4)) ** 1.5, x = tri(p) + 0.15 * sin(TAU * p * 2); for (let s = 0; s < 2; s++) c[s][i] = A[s].run(x, 900).low * e * (s ? 0.45 + 0.1 * u : 1.1 - 0.1 * u); } }, { sr: FAR, ch: 2 });
const pigeon = (k) => k === 2 ? wave(1.9, ([d], n, sr) => { for (const [at, sec, f] of [[0, 0.3, 300], [0.42, 0.62, 338], [1.2, 0.36, 292]]) osc(d, sr, (p) => sin(TAU * p) + 0.3 * sin(TAU * p * 2), (u) => f * (1 + 0.08 * sin(PI * clamp(u / sec))), (u) => sin(PI * clamp(u / sec)) * (0.65 + 0.35 * sin(TAU * 27 * u)), { at, len: sec }); }, { sr: FAR }) // grumbling on the ledge
  : wave(1.7, (c, n, sr) => { let t = 0.02, gap = 0.075 * near(k, 0.1); for (let i = 0; i < 15; i++) { const v = (1 - i / 16) * (i < 2 ? 0.6 : 1), f = 1050 * near(1, 0.2); c.forEach((d, s) => { const side = s ? 0.4 + i / 20 : 1 - i / 24; burst(d, sr, f * 1.6, f, 0.007, 1.3 * v * side, { at: t }); burst(d, sr, 420, 300, 0.022, 0.9 * v * side, { at: t + gap * 0.45, rise: 0.01 }); }); t += gap; gap *= 1.035; } }, { sr: FAR, ch: 2 }); // clattering off
const beep = (k) => wave([1, 0.9, 1.5][k], ([d], n, sr) => { const [a, b] = [[349, 440], [311, 392], [415, 494]][k]; for (const [at, len] of [[[0, 0.42]], [[0, 0.11], [0.22, 0.2]], [[0, 0.14], [0.3, 0.75]]][k]) for (const f of [a, b, b * 1.004]) osc(d, sr, saw, (u) => f * (1 - 0.03 * exp(-u / 0.03)), (u) => min(1, u / 0.015) * (u > len ? exp(-(u - len) / 0.03) : 1), { at }); peak(d, sr, 900, 1.4, 0.8); low(d, sr, 1500); low(d, sr, 2200); }, { sr: FAR }); // impatient, a few streets off
const bus = () => wave(4, ([d], n, sr) => { engine(d, sr, (u) => 26 + 10 * clamp((u - 1.7) / 1.6), (u) => 0.4 * (u < 1.7 ? exp(-u / 1.4) * 0.7 : clamp((u - 1.7) / 0.7)) * min(1, u / 0.3) * clamp((4 - u) / 0.9), 1.8); low(d, sr, 420); breath(d, sr, (u) => 1500 + 1800 * exp(-u / 0.4), (u) => 0.75 * min(1, u / 0.02) * exp(-u / 0.24)); breath(d, sr, () => 1700, (u) => u < 0.95 ? 0 : 0.42 * min(1, (u - 0.95) / 0.015) * exp(-(u - 0.95) / 0.12)); low(d, sr, 3200); }, { sr: FAR }); // kneels at the stop, sighs, pulls away
const hammer = (k) => wave(2.6, ([d], n, sr) => { let t = 0; const m = [5, 4, 6][k], p = near(k, 0.12); for (let i = 0; i < m; i++) { const v = 0.6 + rnd() * 0.4, up = 1 + i * 0.045; ring(d, sr, [[1420 * p * up, 0.3, 0.03], [2210 * p * up, 0.14, 0.02], [318 * p, 0.6, 0.035], [540 * p, 0.4, 0.025]], t, v); burst(d, sr, 1300, 600, 0.008, 0.8 * v, { at: t }); ring(d, sr, [[318 * p, 0.3, 0.03], [900, 0.12, 0.02]], t + 0.16, v * 0.5); t += (i === m - 2 ? 0.62 : 0.4) * near(1, 0.12); } low(d, sr, 2400); }, { sr: FAR }); // each knock a little higher, as the nail goes in
const train = () => wave(7.5, (c, n, sr) => { const e = (u) => sin(PI * clamp(u / 7.5)) ** 1.6; c.forEach((d, s) => { const A = new Filt(0.8, sr), B = new Filt(1, sr); let w = 0; for (let i = 0; i < n; i++) { const u = i / sr, x = hiss(); w = w * 0.999 + hiss() * 0.01; d[i] = (A.run(x, 170).low * 1.6 + B.run(x, 440).band * 0.45 * (1 + w * 2)) * e(u) * (s ? 0.5 + u / 9 : 1.2 - u / 9); } for (let t = 0.7; t < 6.9; t += 0.66) for (const [at, v] of [[0, 1], [0.13, 0.8]]) { const g = e(t) * v * (s ? 0.5 + t / 9 : 1.2 - t / 9); ring(d, sr, [[142, 0.8, 0.07], [263, 0.6, 0.06], [474, 0.35, 0.05], [811, 0.14, 0.04]], t + at, g); burst(d, sr, 1100, 500, 0.012, 0.8 * g, { at: t + at }); } }); }, { sr: FAR, ch: 2 }); // over the joints: da-dum, da-dum
const dog = (k) => wave([1.5, 0.9, 1.9][k], ([d], n, sr) => { const p = near(k, 0.18), A = new Filt(3, sr), B = new Filt(3, sr); for (const at of [[0, 0.34, 0.95], [0, 0.3], [0, 0.8, 1.1, 1.38]][k]) { const v = 0.7 + rnd() * 0.3; osc(d, sr, saw, (u) => p * (250 + 210 * sin(PI * clamp(u / 0.13))), (u) => v * min(1, u / 0.012) * exp(-max(0, u - 0.05) / 0.035), { at, len: 0.4 }); burst(d, sr, 1300, 700, 0.04, 0.9 * v, { at, rise: 0.012 }); } for (let i = 0; i < n; i++) d[i] = A.run(d[i], 720 * p).band + B.run(d[i], 1350 * p).band * 0.5; low(d, sr, 2200); }, { sr: FAR });
const telly = (k) => wave(4, ([d], n, sr) => { const talk = new Float32Array(n), fun = new Float32Array(n), r = 3.1 + k; voices(talk, sr, 1, k ? 'eh' : 'oh', 0.5, (u) => (k ? 0.95 : 0.75) + 0.12 * sin(u * 3.3) + 0.06 * sin(u * 7.7), (u) => u > 2.1 ? 0 : max(0, sin(u * 24 + 2 * sin(u * r))) * (sin(u * r) > -0.5 ? 1 : 0)); voices(fun, sr, 9, 'ah', 0.8, (u, q) => 1.15 - 0.1 * u + 0.1 * q.r, (u, q) => { const t = u - 2 - q.late * 0.3; return t < 0 ? 0 : max(0, sin(t * (30 + q.r * 9))) * min(1, t / 0.1) * exp(-max(0, t - 0.4) / 0.35); }); for (let i = 0; i < n; i++) d[i] = talk[i] + fun[i] * 0.8; low(d, sr, 780); high(d, sr, 240); peak(d, sr, 520, 2, 0.8); low(d, sr, 1100); }, { sr: FAR }); // a joke through somebody's window

// ── the room: open sky, so almost nothing, and then the house across the street says it back ──
const roof = () => wave(0.85, (c, n, sr) => c.forEach((d, s) => { const A = new Filt(0.6, sr), B = new Filt(0.7, sr), C = new Filt(0.7, sr), slap = s ? 0.213 : 0.196; for (let i = 0; i < n; i++) { const u = i / sr, x = hiss(), t = u - slap, q = t - 0.171; d[i] = A.run(x, 1100 + 3600 * exp(-u / 0.05)).low * exp(-u / 0.085) * min(1, u / 0.004) + (t > 0 ? B.run(x, 1500).low * 0.85 * min(1, t / 0.006) * exp(-t / 0.035) : 0) + (q > 0 ? C.run(x, 900).low * 0.45 * min(1, q / 0.01) * exp(-q / 0.05) : 0); } for (const t of [0.017, 0.029, 0.046]) d[floor((t + rnd() * 0.004) * sr)] += 0.9; }), { ch: 2 });

// ── how the cues choose ──
const pick = (...of) => of[floor(Math.random() * of.length)], odds = (p) => Math.random() < p;
const times = new WeakMap(), fresh = (d, what, sec) => { let m = times.get(d); if (!m) times.set(d, m = {}); const ago = d.now - (m[what] ?? -99); m[what] = d.now; return clamp(ago / sec, 0.35, 1); }; // 1 the first time, less for the same thing again straight after
const off = (x) => x.own ? {} : { cut: 1300 + x.near * 4200, wet: 0.55 - x.near * 0.3 }; // the other car is duller and has more air round it
const joy = (d, v, at) => pick(
  () => { d.hit('roar', 0.5 * v, { at, wet: 0.5 }); d.hit('claps', 0.42 * v, { at: at + 0.25 }); },
  () => { d.hit('one', 0.3 * v, { at: at - 0.06, pan: -0.5, wet: 0.5 }); d.hit('one', 0.26 * v, { at: at + 0.22, pan: 0.45, wet: 0.5 }); d.hit('claps', 0.6 * v, { at: at + 0.05 }); },
  () => { d.hit('roar', 0.42 * v, { at: at + 0.06, rate: 1.08, wet: 0.5 }); d.hit('one', 0.3 * v, { at: at + 0.5, pan: 0.3, wet: 0.6 }); d.hit('claps', 0.35 * v, { at: at + 0.4 }); })();

export default {
  id: 'aim', songs, play, chime: [60, 63, 67, 70, 72, 75], bells: { inst: 'bells', from: 55, to: 98, len: 0.3 },
  level: { music: loud, fx: 0.8, room: 0.42 }, first: 'bounce pat grab shoot rear flip spring bump nudge roll hum skid',
  make: {
    ...kit, hall: roof,
    bounce: many(5, ball), pat: many(5, pat), boards: many(4, boards), rim: many(5, (k) => F.rim({ k, pitch: 0.93, long: 0.75, rattle: 0.5 + (k % 3) * 0.4 })), post: many(2, post), board: many(4, (k) => F.board({ k, pitch: 0.94 })), fence: many(5, fence), ledge: many(3, ledge),
    net: many(4, (k) => F.net({ k, pitch: [0.88, 0.98, 0.78, 0.9][k] })), swish: many(3, (k) => F.net({ k, perfect: true, pitch: 0.92 })), slam: () => F.slam({ pitch: 0.78 }),
    grab: many(5, (k) => F.hands({ k, pitch: 0.92 })), smack: many(4, (k) => over(F.smack({ k, pitch: 0.94, bright: 0.85 }), (d, sr) => { const p = [1, 1.2, 0.85, 1.1][k]; burst(d, sr, 1700 * p, 800, 0.016, 3); ring(d, sr, [[420 * p, 0.6, 0.035], [640 * p, 0.7, 0.03], [930 * p, 0.4, 0.02]]); })), bump: many(6, (k) => over(F.shell({ k, pitch: 1.05, rattle: 5 + k * 3 }), (d, sr) => { const p = [1, 1.25, 0.82, 1.12, 0.9, 1.4][k]; ring(d, sr, [[520 * p, 0.55, 0.026], [790 * p, 0.35, 0.02], [1220 * p, 0.16, 0.012]]); burst(d, sr, 1500 * p, 700, 0.01, 1.1); })), nudge: many(6, nudge), chirp: many(5, chirp), land: many(3, touch), tumble: many(3, tumble),
    flip: many(6, cloth), spring: many(5, spring), rear: many(3, rear), shoot: many(4, release), scratch: many(4, scratch), spindown,
    roar: many(3, (k) => F.roar({ k, n: 6, hold: 0.35 + k * 0.12, sec: 2.4 })), claps: many(3, (k) => claps(k)), one: many(5, one), groan: many(3, groan), ooh: many(3, ooh), whistler: many(2, (k) => F.whistler({ k })),
    whistle: () => F.whistle({ pitch: 0.94 }), horn: () => F.horn({ notes: [87.3, 130.8, 174.6, 175.7, 261.6], sec: 1.25, bright: 2300 }), stick: many(3, (k) => F.block({ k, pitch: 640 + k * 25, len: 0.011, hollow: 0.8 })),
    roll: () => wave(2, ([d], n, sr) => { const A = new Filt(0.7, sr); for (let i = 0; i < n; i++) d[i] = A.run(hiss(), 260).low * 0.8; for (let i = 0; i < 14; i++) { const t = (i + rnd() * 0.3) * 2 / 14, p = 0.85 + rnd() * 0.3, v = 0.25 + rnd() * 0.4; ring(d, sr, [[178 * p, 0.4, 0.03], [296 * p, 0.3, 0.022], [455 * p, 0.12, 0.015]], t, v); ring(d, sr, [[190 * p, 0.3, 0.028], [310 * p, 0.22, 0.02]], t + 0.045, v); } }, { sr: LO, loop: 0.25 }), // wheels over the joints between the boards
    hum: () => F.motor({ turn: 92, whine: 0.05, grit: 0.45, body: 420, cogs: 5, sec: 2.2 }), skid: () => F.skid({ pitch: 0.7, sec: 2 }),
    city, night, neon, murmur: () => F.murmur({ n: 6, sec: 7 }), siren: many(2, siren), pigeon: many(3, pigeon), beep: many(3, beep), bus, hammer: many(3, hammer), train, dog: many(3, dog), telly: many(2, telly),
  },
  motor: [
    { name: 'roll', rate: (s) => 0.45 + s.speed * 0.8, vol: (s) => (s.air ? 0 : min(1, s.speed) * (0.04 + s.pull * 0.17)), cut: (s) => 380 + s.speed * 900 },
    { name: 'hum', rate: (s) => 0.6 + s.speed * 1.1 + s.pull * 0.5 + (s.flip ? 0.5 : 0) + (s.air ? 0.4 : 0), vol: (s) => 0.016 + s.pull * 0.15 + (s.flip ? 0.03 : 0) + (s.air ? 0.02 : 0), cut: (s) => 450 + s.speed * 900 + s.pull * 1500 },
    { name: 'skid', rate: (s) => 0.8 + s.speed * 0.3 + s.pull * 0.25, vol: (s) => (s.drift && !s.air && s.speed > 0.25 ? 0.035 + min(1, s.speed) * 0.055 + s.pull * 0.04 : 0), cut: (s) => 1400 + s.speed * 1500 }],
  beds: { city: { base: 0.062, look: 'day' }, night: { base: 0.085, look: 'night' }, neon: { base: 0.012, look: 'night' }, murmur: { base: 0.017, cheer: 0.11 } },
  idle: [
    { name: 'siren', every: [45, 100], vol: [0.03, 0.06], wet: 0.8 }, { name: 'beep', every: [25, 70], vol: [0.03, 0.07], wet: 0.8 }, { name: 'bus', every: [40, 90], vol: [0.05, 0.09], look: 'day' }, { name: 'pigeon', every: [22, 60], vol: [0.06, 0.12], wide: 0.9, wet: 0.3, look: 'day' }, { name: 'hammer', every: [40, 90], vol: [0.05, 0.09], wet: 0.8, look: 'day' },
    { name: 'train', every: [45, 90], vol: [0.12, 0.2], look: 'night' }, { name: 'dog', every: [28, 75], vol: [0.05, 0.1], wet: 0.8, look: 'night' }, { name: 'telly', every: [35, 80], vol: [0.05, 0.09], wide: 0.9, look: 'night' }],
  cues: {
    bounce(d, e, x) {
      const v = x.power, w = fresh(d, e.hit, 0.3);
      if (e.hit === 'rim') { d.hit('rim', (0.13 + v * 0.42) * w, { rate: v < 0.25 ? 1.08 : 1, wet: 0.45, cut: 2600 + v * 9000 }); if (v > 0.45) d.hit('post', 0.4 * v, { wet: 0.3 }); }
      else if (e.hit === 'board') { d.hit('board', 0.16 + v * 0.5, { wet: 0.4 }); if (v > 0.4) d.hit('post', 0.35 * v, { at: 0.01 }); }
      else if (e.hit === 'wall') { if (v < 0.25 || odds(0.35)) d.hit('ledge', 0.12 + v * 0.5, { wet: 0.4 }); if (v >= 0.25 || odds(0.4)) d.hit('fence', (0.08 + v * 0.42) * w, { wet: 0.4, cut: 2200 + v * 6000 }); }
      else if (e.hit === 'car') { d.hit('nudge', 0.14 + v * 0.5, { rate: 1.25 }); if (v > 0.4) d.hit('pat', 0.4 * v); }
      else if (v < 0.22) d.hit('pat', (0.2 + v * 1.4) * w, { rate: 0.95 + v * 0.4, vary: 0.07 });
      else { d.hit('bounce', 0.14 + v * 0.6, { rate: 0.94 + v * 0.1, wet: 0.1 + v * 0.25 }); if (v > 0.5) d.hit('boards', v * 0.4, { wet: 0.2 }); }
    },
    grab(d, e, x) { d.hit('grab', 0.4 * x.near, { vary: 0.08, ...off(x) }); if (odds(0.4)) d.hit('pat', 0.2 * x.near, { at: 0.055, rate: 1.25 }); if (x.own && odds(0.6)) d.bell(d.tones(1, pick(72, 76, 79)), 0.06, { len: 0.1 }); }, inbound(d) { d.hit('pat', 0.08, { at: 0.12, rate: 1.1 }); },
    // one flip is cloth. A second and a third straight after are higher, springier, and climb the band's chord
    flip(d, e, x) {
      const c = min(3, e.chain || 0), n = x.near * (fresh(d, 'shot', 0.12) < 1 ? 0.6 : 1), rate = (1 + c * 0.13) * (e.back ? 0.88 : 1), how = { rate, vary: 0.07, ...off(x), pan: clamp((e.side || 0) * 0.3 + d.at, -0.8, 0.8) }; times.get(d).shot = -99;
      d.hit('flip', (0.2 + c * 0.022) * n, how); if (c || odds(0.65)) d.hit('spring', (0.14 + c * 0.037) * n, { ...how, at: 0.015 }); if (!c && odds(0.3)) d.hit('chirp', 0.1 * n, how); if (c && x.own) { const q = d.tones(c + 2, 67); d.bell(q.slice(-2), 0.055 + c * 0.012, { gap: 0.06, len: 0.12, at: 0.05 }); }
    },
    land(d, e, x) { d.hit('land', 0.42 * x.near, off(x)); d.hit('spring', 0.12 * x.near, { at: 0.05, rate: 0.8, ...off(x) }); },
    shoot(d, e, x) { fresh(d, 'shot', 1); d.hit('rear', 0.26 * x.near, off(x)); d.hit('shoot', 0.55 * x.near, { at: 0.035, ...off(x) }); if (e.three && x.own) d.hit('ooh', 0.1, { at: 0.25, wet: 0.6 }); d.swell(x.own ? 0.35 : 0.2, 0.9); },
    fake(d, e, x) { d.hit('chirp', 0.2 * x.near, off(x)); d.hit('grab', 0.3 * x.near, { at: 0.06, rate: 1.15, ...off(x) }); }, throw(d, e, x) { d.hit('shoot', 0.42 * x.near, off(x)); }, pass(d, e, x) { d.hit('shoot', 0.4 * x.near, { rate: 1.2, ...off(x) }); d.hit('grab', 0.2 * x.near, { rate: 1.2 }); },
    bat(d, e, x) { d.hit('smack', 0.42 * x.near, off(x)); if (odds(0.5)) d.hit('chirp', 0.1 * x.near); },
    block(d, e, x) { d.hit('smack', 1.05, { wet: 0.5 }); d.hit('boards', 0.4, { at: 0.02 }); d.hit('ooh', 0.6, { at: 0.08, wet: 0.5 }); if (x.own) d.hit('scratch', 0.45, { at: 0.16 }); else d.hit('one', 0.3, { at: 0.3, wet: 0.6 }); d.swell(0.8, 1.2); },
    thru(d, e, x) { d.hit('net', 0.5 * x.near); d.hit('flip', 0.3 * x.near, { rate: 0.8 }); d.hit('ooh', 0.2, { at: 0.15, wet: 0.6 }); },
    steal(d, e, x) {
      d.hit('smack', (x.won ? 0.82 : 0.7) * max(0.6, x.near), { rate: 0.92, wet: 0.2 }); d.hit(pick('nudge', 'bump', 'chirp'), 0.25, { at: 0.025 });
      if (x.won) { d.chime(2, 0.33, { from: 74, at: 0.06 }); if (odds(0.6)) d.hit('scratch', 0.18, { at: 0.24, wet: 0.2 }); else d.hit('one', 0.22, { at: 0.2, pan: 0.4, wet: 0.5 }); } if (x.lost) { d.chime(2, 0.24, { from: 60, down: true, at: 0.06 }); if (odds(0.5)) d.hit('groan', 0.12, { at: 0.2, wet: 0.5 }); } d.swell(0.4, 0.8);
    },
    // cars lean on each other all match long: a brush of rubber mostly, a proper knock now and then
    bump(d, e, x) {
      const q = x.me?.p, far = q && e.p ? clamp(1.1 - Math.hypot(e.p.x - q.x, (e.p.z || 0) - (q.z || 0)) / 60, 0.3, 1) : 1, v = x.power, w = far * fresh(d, 'bump', 0.5), cut = 2000 + far * 5000;
      if (v < 0.3) { d.hit('nudge', (0.17 + v * 0.45) * w, { vary: 0.1, cut }); if (odds(0.15)) d.hit('chirp', 0.06 * w, { cut }); }
      else if (v < 0.7) { d.hit('bump', (0.11 + v * 0.34) * w, { vary: 0.09, cut }); if (odds(0.5)) d.hit('nudge', 0.18 * w, { at: 0.03 }); if (odds(0.3)) d.hit('chirp', 0.1 * w, { at: 0.03, cut }); }
      else { d.hit('bump', (0.1 + v * 0.34) * w, { rate: 0.88, wet: 0.2 }); d.hit('boards', 0.3 * w, { at: 0.01 }); if (odds(0.6)) d.hit('chirp', 0.15 * w, { at: 0.04 }); }
    },
    wreck(d, e, x) { d.hit('bump', 0.4 * x.near, { rate: 0.75, ...off(x) }); d.hit('tumble', 0.45 * x.near, { at: 0.07, wet: 0.2 }); if (odds(0.5)) d.hit('ooh', 0.14, { at: 0.2, wet: 0.6 }); },
    miss(d, e, x) { d.hit(pick('groan', 'ooh'), x.own ? 0.18 : 0.09, { at: 0.05, wet: 0.5 }); },
    basket(d, e, x) {
      const three = e.pts === 3, big = x.big || three || e.hook || e.volley || e.back, v = (x.us ? 1 : 0.5) * (big ? 1.05 : 0.8) * (e.swish ? 1.08 : 1); d.dip(0.5, big ? 1.1 : 0.8);
      if (e.swish) d.hit('swish', x.us ? 0.95 : 0.65, { wet: 0.5 }); else { d.hit('net', x.us ? 0.75 : 0.52, { wet: 0.4 }); if (!e.dunk && odds(0.5)) d.hit('rim', 0.12, { cut: 3000 }); }
      if (e.dunk) { d.hit('slam', 0.72, { wet: 0.4 }); d.hit('boards', 0.5, { at: 0.02 }); d.hit('post', 0.3, { at: 0.03 }); }
      if (x.us) { if (e.swish && !e.dunk) d.hit('ooh', 0.24, { at: 0.06, wet: 0.5 }); joy(d, v, e.swish ? 0.36 : 0.16); if (big) { d.hit(pick('scratch', 'whistler'), 0.13, { at: 0.62, wet: 0.6 }); } d.chime(three ? 4 : 3, 0.2, { from: pick(65, 67, 70), at: 0.14 }); }
      else { pick(() => d.hit('groan', 0.24 * v, { at: 0.12, wet: 0.5 }), () => d.hit('claps', 0.4 * v, { at: 0.3 }), () => { d.hit('one', 0.24 * v, { at: 0.2, pan: 0.5, wet: 0.7 }); d.hit('claps', 0.25 * v, { at: 0.35 }); })(); if (big) d.hit('ooh', 0.18, { at: 0.1, wet: 0.5 }); d.chime(2, 0.115, { from: 55, down: true, at: 0.16 }); }
      d.swell(x.us ? 0.8 : 0.4, big ? 2.4 : 1.6);
    },
    // two sticks and the piano count you in. On Go somebody drops the record
    count(d, e) { d.hit('stick', 0.5, { vary: 0.01, wet: 0.3 }); if (e.n < 3) d.hit('stick', 0.2, { at: 0.4, vary: 0.02, wet: 0.3 }); d.bell([d.key + 60], 0.26, { len: 0.2 }); },
    go(d, e) { if (!e.start) return d.hit('stick', 0.1, { rate: 0.9, wet: 0.3 }); d.hit('scratch', 0.3, { wet: 0.2 }); d.bell([d.key + 60, d.key + 67, d.key + 72], 0.26, { gap: 0.02, last: 0.6 }); d.hit('whistle', 0.12, { wet: 0.7 }); d.hit('one', 0.3, { at: 0.12, pan: -0.4, wet: 0.5 }); d.hit('claps', 0.35, { at: 0.2 }); d.swell(0.7, 1.4); },
    tick(d, e) { const last = e.n < 4; d.hit('stick', last ? 0.68 : 0.31 + (e.n & 1) * 0.05, { rate: (last ? 1.1 + (3 - e.n) * 0.12 : e.n & 1 ? 0.84 : 0.94), vary: 0, wet: 0.2 }); if (last) d.bell([d.tones(4, 67)[3 - max(0, e.n)]], 0.24, { len: 0.12 }); },
    buzzer(d) { d.dip(0.3, 1.2); d.hit('horn', 0.36, { vary: 0, wet: 0.6 }); },
    overtime(d) { d.hit('scratch', 0.3, { at: 0.05 }); d.hit('ooh', 0.34, { at: 0.25, wet: 0.5 }); for (const at of [0.62, 0.92, 1.22]) { d.hit('boards', 0.34, { at }); d.hit('stick', 0.16, { at }); } d.swell(1, 1.8); }, // feet on the floor
    over(d, e, x) {
      const won = e.winner === undefined || e.winner === x.me.team, at = e.quiet ? 0.15 : 0.45; d.dip(0.12, 3); if (!e.quiet) d.hit('horn', 0.36, { vary: 0, wet: 0.6 });
      if (won) { d.hit('roar', 0.55, { at, wet: 0.5 }); d.hit('one', 0.28, { at: at + 0.3, pan: -0.5, wet: 0.5 }); d.hit('claps', 0.5, { at: at + 0.2 }); d.hit('claps', 0.4, { at: at + 1.5, rate: 1.05 }); d.motif(true, 0.34, { at: at + 0.35 }); d.hit('scratch', 0.2, { at: at + 1.5, wet: 0.3 }); d.hit('whistler', 0.1, { at: at + 1.1, wet: 0.8 }); d.swell(1, 4); }
      else { d.hit('spindown', 0.3, { at: at - 0.1, vary: 0, wet: 0.2 }); d.hit('groan', 0.32, { at: at + 0.25, wet: 0.5 }); d.motif(false, 0.28, { at: at + 0.75, from: 55, step: 0.19 }); d.hit('claps', 0.2, { at: at + 1.7, rate: 0.92 }); d.swell(0.3, 2); }
    },
  },
};
