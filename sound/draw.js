// The tools every sound is made with. No files anywhere: a sound is worked out once into a buffer, so playing it is cheap.
// Nothing here knows which game it is for. family.js builds the things all the games share, sets/ is one file per game.
export const { PI, sin, cos, exp, tanh, min, max, abs, floor, round, sqrt } = Math, TAU = PI * 2, SR = 44100, LO = 22050; // LO is plenty for crowds, organ and bass
let seed = 20;
export const reseed = (name) => { let h = 2166136261; for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 16777619); seed = (h >>> 0) % 2147483646 + 1; }; // the same dice for a sound every time, whoever draws it
export const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, hiss = () => rnd() * 2 - 1;
export const num = (v, d) => Number.isFinite(v) ? v : d, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), lerp = (a, b, t) => a + (b - a) * t, hz = (n) => 440 * 2 ** ((n - 69) / 12);

// ── the canvas ──
// fill([channels], length, rate) adds into empty channels. loop: seconds of overlap that make the end meet the start (0 if it already does).
// The loudest sample always ends up at 0.98: how loud a thing is played is decided by whoever plays it
export function wave(sec, fill, { sr = SR, ch = 1, loop } = {}) {
  const loops = loop !== undefined, n = round(sec * sr), x = round((loop || 0) * sr), c = Array.from({ length: ch }, () => new Float32Array(n + x)); fill(c, n + x, sr);
  for (const d of c) { let a = 0, b = 0; for (let i = 0; i < d.length; i++) { const v = d[i]; b = v - a + 0.9985 * b; a = v; d[i] = b; } } // no standing offset, so nothing clicks
  const out = c.map((d) => { const f = loops ? 0 : round(sr * min(0.02, sec * 0.2)); for (let i = 0; i < f; i++) d[n - 1 - i] *= i / f; for (let i = 0; i < x; i++) { const k = i / x; d[i] = d[i] * sqrt(k) + d[n + i] * sqrt(1 - k); } return x ? d.slice(0, n) : d; });
  let top = 1e-6; for (const d of out) for (let i = 0; i < d.length; i++) { const v = abs(d[i]); if (v > top) top = v; }
  for (const d of out) for (let i = 0; i < d.length; i++) d[i] *= 0.98 / top;
  return { out, sr, loop: loops };
}

// ── filters and envelopes ──
export class Filt { // a filter that can sweep: run(x, hz) and then read low, band (peak of 1 at the centre), high
  constructor(q = 0.7, sr = SR) { this.k = 1 / q; this.sr = sr; this.a = this.b = this.f = this.g = this.low = this.band = this.high = 0; }
  run(x, f) { if (f !== this.f) { this.f = f; this.g = Math.tan(PI * min(f / this.sr, 0.45)); } const g = this.g, k = this.k, v1 = (this.a + g * (x - this.b)) / (1 + g * (g + k)), v2 = this.b + g * v1; this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b; this.low = v2; this.band = v1 * k; this.high = x - this.band - v2; return this; }
}
// attack, decay, sustain, release for a note held for `len` seconds
export const adsr = (u, a, d, s, len, r) => { const at = (v) => v < a ? v / a : s + (1 - s) * exp(-(v - a) / d); return u < len ? at(u) : at(len) * exp(-(u - len) / r); };
export const drive = (d, k, bias = 0) => { const o = tanh(bias); for (let i = 0; i < d.length; i++) d[i] = tanh(d[i] * k + bias) - o; }; // turn it up until it bends
export const low = (d, sr, f, q = 0.7) => { const F = new Filt(q, sr); for (let i = 0; i < d.length; i++) d[i] = F.run(d[i], typeof f === 'function' ? f(i / sr) : f).low; };
export const high = (d, sr, f, q = 0.7) => { const F = new Filt(q, sr); for (let i = 0; i < d.length; i++) d[i] = F.run(d[i], typeof f === 'function' ? f(i / sr) : f).high; };
export const peak = (d, sr, f, q, amount) => { const F = new Filt(q, sr); for (let i = 0; i < d.length; i++) d[i] += F.run(d[i], f).band * amount; }; // a bump in the tone, or a dip if amount is negative
export const chorus = (c, sr, { rate = 0.7, depth = 0.0025, mix = 0.6, late = 0.012 } = {}) => c.forEach((d, k) => { const src = d.slice(); for (let i = 0; i < d.length; i++) { const p = i - (late + depth * sin(TAU * rate * i / sr + k * PI / 2)) * sr, j = floor(p); if (j > 0) d[i] = src[i] * (1 - mix * 0.4) + (src[j] + (src[j + 1] - src[j]) * (p - j)) * mix; } });

// ── oscillators: at(phase 0..1, step) without the harshness of a plain edge ──
const edge = (p, s) => p < s ? (p /= s, p + p - p * p - 1) : p > 1 - s ? (p = (p - 1) / s, p * p + p + p + 1) : 0;
export const saw = (p, s) => 2 * p - 1 - edge(p, s);
export const pulse = (p, s, w = 0.5) => (p < w ? 1 : -1) + edge(p, s) - edge((p + 1 - w) % 1, s) - (2 * w - 1);
export const tri = (p) => 1 - 4 * abs(p - 0.5);
// adds an oscillator to d. shape: (phase, step, seconds) => sample. f and vol can be numbers or functions of seconds
export const osc = (d, sr, shape, f, vol = 1, { at = 0, phase = 0, len = Infinity } = {}) => { const s = round(at * sr), n = min(d.length, s + len * sr), F = typeof f === 'function' ? f : null, V = typeof vol === 'function' ? vol : null; let p = phase, st = F ? 0 : f / sr; for (let i = s; i < n; i++) { const u = (i - s) / sr; if (F) st = F(u) / sr; d[i] += shape(p, st, u) * (V ? V(u) : vol); p += st; p -= floor(p); } };
export const sine = (p) => sin(TAU * p);
// two-operator FM: a tone at f bent by one at f * ratio. amount(u) is how bright
export const fm = (d, sr, f, ratio, amount, vol, { at = 0 } = {}) => { const s = round(at * sr), w = TAU * f / sr; for (let i = s; i < d.length; i++) { const u = (i - s) / sr, v = vol(u); if (v < 1e-5 && u > 0.05) break; d[i] += sin(w * (i - s) + amount(u) * sin(w * ratio * (i - s))) * v; } };

// ── struck things ──
export const ring = (d, sr, modes, at = 0, vol = 1) => { const s = round(at * sr); for (const [f, a, t] of modes) { if (f > sr * 0.46) continue; const w = TAU * f / sr, k = exp(-1 / (t * sr)), n = min(d.length, s + round(t * 7 * sr)); let e = a * vol; for (let i = s; i < n; i++) { d[i] += sin(w * (i - s)) * e; e *= k; } } }; // metal and wood: [hz, loudness, seconds] notes that die at their own speed
export const burst = (d, sr, f, to, t, vol, { q = 0.8, at = 0, kind = 'band', rise = 0.001 } = {}) => { const s = round(at * sr), F = new Filt(q, sr), n = min(d.length, s + round(t * 7 * sr)); for (let i = s; i < n; i++) { const u = (i - s) / sr; d[i] += F.run(hiss(), to + (f - to) * exp(-u / t))[kind] * vol * min(1, u / rise) * exp(-u / t); } }; // a puff of noise that slides from f to `to`
export const drop = (d, sr, f, to, bend, t, vol, at = 0) => { const s = round(at * sr); let p = 0; for (let i = s; i < d.length; i++) { const u = (i - s) / sr; p += TAU * (to + (f - to) * exp(-u / bend)) / sr; d[i] += (sin(p) + 0.3 * sin(2 * p) * exp(-u / t)) * vol * exp(-u / t) * min(1, u / 0.0008); } }; // a thump
export const breath = (d, sr, f, vol, { q = 0.9, kind = 'band' } = {}) => { const F = new Filt(q, sr); for (let i = 0; i < d.length; i++) { const u = i / sr; d[i] += F.run(hiss(), f(u))[kind] * vol(u); } }; // moving air: f(u) and vol(u) over the whole sound

// ── strings, brass ──
export function string(d, sr, f, { damp, keep, pick, soft, grit = 0.3 }) { // a plucked string: a kick that runs round and round a loop, losing its edge. damp (0.02 bright to 0.15 dull) takes off treble, keep is what is left after a second
  const T = sr / f, whole = floor(T - 0.5), fr = T - whole, c = (1 - fr) / (1 + fr), F = new Filt(0.6, sr), pp = round(T * pick), k = keep ** (1 / f); let xp = 0, yp = 0;
  const kick = new Float32Array(round(T) + pp + 1); for (let i = 0; i < T; i++) { const x = F.run((i < T * 0.12 ? 1 : 0) + hiss() * grit, soft).low; kick[i] += x; kick[i + pp] -= x; }
  for (let i = 0; i < d.length; i++) { const a = i - whole, v = a > 1 ? (d[a] * (1 - 2 * damp) + (d[a - 1] + d[min(i - 1, a + 1)]) * damp) * k : 0, y = c * v + xp - c * yp; xp = v; yp = y; d[i] = y + (i < kick.length ? kick[i] : 0); }
}
// one horn: a buzz whose top opens as it gets louder. bright: how far it opens (hz), blow(u): 0..1
export const brass = (d, sr, f, blow, bright, vol = 1, { vib = 0.004, scoop = 0.03 } = {}) => { const A = new Filt(0.8, sr), B = new Filt(0.6, sr); let p = rnd(), w = 0; for (let i = 0; i < d.length; i++) { const u = i / sr, e = blow(u); w = w * 0.999 + hiss() * 0.0006; const st = f * (1 - scoop * exp(-u / 0.025)) * (1 + vib * sin(TAU * 5.2 * u) * min(1, u / 0.4) + w * 0.2) / sr; p += st; p -= floor(p); const x = saw(p, st) + hiss() * 0.05 * e; d[i] += B.run(A.run(x, f * 1.2 + bright * e * e).low, 7000).low * e * vol; } };
export const swell = (sec, f) => round(f * sec) / sec; // the nearest pitch that fits a loop of `sec` seconds exactly

// ── people ──
const VOWEL = { ah: [[820, 1], [1250, 0.7], [2700, 0.3]], eh: [[620, 1], [1850, 0.6], [2700, 0.35]], oh: [[480, 1], [860, 0.6], [2500, 0.12]], ee: [[330, 1], [2250, 0.5], [2950, 0.35]], oo: [[330, 1], [760, 0.4], [2300, 0.06]] };
// n people in a vowel. pitch(u, me) bends each voice, loud(u, me) opens and shuts the mouth. u is seconds; me has r, late (0..1) and w to tell them apart
export function voices(d, sr, n, vowel, breath, pitch, loud) {
  const raw = new Float32Array(d.length);
  for (let v = 0; v < n; v++) { const me = { f: v % 3 ? 150 + rnd() * 110 : 270 + rnd() * 150, late: rnd(), r: rnd(), w: rnd() * TAU }; let p = rnd(), a = 0, f = 0, wob = 0; for (let i = 0; i < d.length; i++) { if (!(i & 63)) { const u = i / sr; wob = wob * 0.93 + hiss() * 0.006; a = loud(u, me); f = me.f * pitch(u, me) * (1 + wob + 0.012 * sin(TAU * 5.3 * u + me.w)) / sr; } if (a <= 0) continue; p += f; if (p > 1) p -= 1; raw[i] += (p < 0.62 ? p * 1.6 - 0.5 : 0.49 - (p - 0.62) * 2.58) * a + hiss() * a * breath; } }
  const F = VOWEL[vowel].map(([f, a]) => [new Filt(4.5, sr), f, a]); for (let i = 0; i < d.length; i++) { let s = 0; for (const [q, f, a] of F) s += q.run(raw[i], f).band * a; d[i] += tanh(s / sqrt(n) * 1.1); }
}
export const clapping = (c, sr, n, when, { tone = 900, spread = 1300 } = {}) => { const L = round(sr * 0.03); for (let k = 0; k < n; k++) { const s = round(when() * sr), f = tone + rnd() * spread, v = 0.25 + rnd() ** 2 * 0.75, side = rnd(), F = new Filt(1.6, sr); for (let i = 0; i < L && s + i < c[0].length; i++) { const x = F.run(i < 60 ? hiss() * 2 : hiss(), f).band * v * exp(-i / sr / 0.006); c[0][s + i] += x * (1 - side * 0.7); if (c[1]) c[1][s + i] += x * (0.3 + side * 0.7); } } };

// ── machines ──
const BANG = [1, 0.62, 0.92, 0.7, 1, 0.55, 0.85, 0.74], GAP = [1, 1.08, 0.94, 1.03, 0.97, 1.07, 0.93, 0.98];
export const engine = (d, sr, rate, loud, push = 2.4) => { let p = 0, k = 0, e = 0; const P = [[105, 3, 1.1], [230, 3, 1], [470, 2.5, 0.8], [980, 2, 0.5], [1900, 1.5, 0.25]].map(([f, q, a]) => [new Filt(q, sr), f, a]), soft = exp(-1 / (0.0014 * sr)); for (let i = 0; i < d.length; i++) { const u = i / sr; p += rate(u) / sr / GAP[k]; if (p >= 1) { p -= 1; k = (k + 1) & 7; e += BANG[k]; } e *= soft; let s = e * 0.25; const x = e * (1 + hiss() * 0.6) - 0.12; for (const [F, f, a] of P) s += F.run(x, f).band * a; d[i] += tanh(s * push) * loud(u); } }; // petrol: eight unequal bangs per two turns of the crank, through a pipe
// a toy car's electric motor: brushes, cogs and a whine. turn(u): how fast the shaft spins (hz, 60 to 700), cogs: teeth on the gear
export const whirr = (d, sr, turn, loud, { cogs = 9, whine = 0.5, grit = 0.35, body = 900 } = {}) => { let p = 0, q = 0, w = 0; const A = new Filt(1.2, sr), B = new Filt(2, sr), C = new Filt(0.7, sr); for (let i = 0; i < d.length; i++) { const u = i / sr, f = turn(u), v = loud(u); w = w * 0.995 + hiss() * 0.005; const s = f * (1 + w * 0.25) / sr; p += s; p -= floor(p); q += s * cogs; q -= floor(q); const hum = saw(p, s) * 0.5 + sin(TAU * p * 2) * 0.3, gear = (sin(TAU * q) + 0.35 * sin(TAU * q * 2)) * (0.7 + 0.3 * sin(TAU * p)) * whine, x = hum + hiss() * grit * (0.6 + 0.4 * sin(TAU * p * 3)); d[i] += (A.run(x, body).band + C.run(x, 260).low * 0.7 + B.run(gear, min(9000, f * cogs)).band * 0.8) * v; } };
export const squeal = (d, sr, f, to, t, vol, at = 0) => { const s = round(at * sr), n = min(d.length, s + round(t * sr)), F = new Filt(3, sr); let p = 0, w = 0; for (let i = s; i < n; i++) { const u = (i - s) / sr / t; w = w * 0.9 + hiss() * 0.1; p += (f + (to - f) * u) * (1 + w * 0.22) / sr; p %= 1; d[i] += F.run((p * 2 - 1) + hiss() * 0.35, f * 1.6).band * vol * min(1, u * 12) * (1 - u) ** 0.7; } }; // rubber on a hard floor
// a room: noise that dies away, the top first. early: seconds of the first few echoes
export const space = (sec, { tail = 0.25, dark = 1200, top = 4200, early = [0.031, 0.057, 0.094, 0.141], punch = 1.5 } = {}) => wave(sec, (c, n, sr) => c.forEach((d) => { const F = new Filt(0.6, sr); for (let i = 0; i < n; i++) { const u = i / sr; d[i] = F.run(hiss(), dark + top * exp(-u / (tail * 0.8))).low * exp(-u / tail) * min(1, u / 0.01); } for (const t of early) d[floor((t + rnd() * 0.006) * sr)] += punch; }), { ch: 2 });
// several takes of one sound, so it is never the same twice: many(4, (k) => ...)
export const many = (n, make) => Array.from({ length: n }, (_, k) => () => make(k));
