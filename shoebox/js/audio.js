// Everything you hear at the court: the ball, the cars, the crowd and a car radio. No files, all worked out here.
// Each sound is drawn once into a buffer the first time it is wanted, so playing it costs two nodes and phones stay cool.
// Desk is the whole mixer and works on any audio context, so a test can record it. The functions at the bottom are what the game uses.
const { PI, sin, exp, tanh, min, max, abs, floor, round } = Math, TAU = PI * 2, SR = 44100, LO = 22050; // LO is plenty for crowds, organ and bass
let seed = 20; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, hiss = () => rnd() * 2 - 1; // the same dice every time, for drawing sounds
const num = (v, d) => Number.isFinite(v) ? v : d, clamp = (v, a, b) => max(a, min(b, v)), hz = (n) => 440 * 2 ** ((n - 69) / 12);

// ── drawing tools ──
class Filt { // a filter that can sweep. After run(): low, band and high
  constructor(q = 0.7, sr = SR) { this.k = 1 / q; this.sr = sr; this.a = this.b = this.f = this.g = this.low = this.band = this.high = 0; }
  run(x, f) { if (f !== this.f) { this.f = f; this.g = Math.tan(PI * min(f / this.sr, 0.45)); } const g = this.g, k = this.k, v1 = (this.a + g * (x - this.b)) / (1 + g * (g + k)), v2 = this.b + g * v1; this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b; this.low = v2; this.band = v1 * k; this.high = x - this.band - v2; return this; }
}
function wave(sec, fill, { sr = SR, ch = 1, loop } = {}) { // fill(channels, length). loop: seconds of overlap that make the end meet the start
  const loops = loop !== undefined, n = round(sec * sr), x = round((loop || 0) * sr), c = Array.from({ length: ch }, () => new Float32Array(n + x)); fill(c, n + x, sr);
  let top = 1e-6; for (const d of c) for (let i = 0; i < d.length; i++) { const v = abs(d[i]); if (v > top) top = v; }
  const out = c.map(d => { const f = loops ? 0 : round(sr * min(0.02, sec * 0.2)); for (let i = 0; i < d.length; i++) d[i] *= 0.98 / top; for (let i = 0; i < f; i++) d[n - 1 - i] *= i / f; for (let i = 0; i < x; i++) { const k = i / x; d[i] = d[i] * Math.sqrt(k) + d[n + i] * Math.sqrt(1 - k); } return x ? d.subarray(0, n) : d; });
  return { out, sr, loop: loops };
}
const ring = (d, sr, modes, at = 0, vol = 1) => { const s = round(at * sr); for (const [f, a, t] of modes) { const w = TAU * f / sr, k = exp(-1 / (t * sr)), n = min(d.length, s + round(t * 7 * sr)); let e = a * vol; for (let i = s; i < n; i++) { d[i] += sin(w * (i - s)) * e; e *= k; } } }; // struck metal and wood: notes that die at their own speed
const burst = (d, sr, f, to, t, vol, { q = 0.8, at = 0, kind = 'band', rise = 0.001 } = {}) => { const s = round(at * sr), F = new Filt(q, sr), n = min(d.length, s + round(t * 7 * sr)); for (let i = s; i < n; i++) { const u = (i - s) / sr; d[i] += F.run(hiss(), to + (f - to) * exp(-u / t))[kind] * vol * min(1, u / rise) * exp(-u / t); } };
const drop = (d, sr, f, to, bend, t, vol, at = 0) => { const s = round(at * sr); let p = 0; for (let i = s; i < d.length; i++) { const u = (i - s) / sr; p += TAU * (to + (f - to) * exp(-u / bend)) / sr; d[i] += (sin(p) + 0.3 * sin(2 * p) * exp(-u / t)) * vol * exp(-u / t) * min(1, u / 0.0008); } }; // a thump

// ── people ──
const VOWEL = { ah: [[820, 1], [1250, 0.7], [2700, 0.3]], eh: [[620, 1], [1850, 0.6], [2700, 0.35]], oh: [[480, 1], [860, 0.6], [2500, 0.12]] };
// n people in a vowel. pitch(u, me) bends each voice, loud(u, me) opens and shuts the mouth. u is seconds
function voices(d, sr, n, vowel, breath, pitch, loud) {
  const raw = new Float32Array(d.length);
  for (let v = 0; v < n; v++) { const me = { f: v % 3 ? 150 + rnd() * 110 : 270 + rnd() * 150, late: rnd(), r: rnd(), w: rnd() * TAU }; let p = rnd(), a = 0, f = 0, wob = 0; for (let i = 0; i < d.length; i++) { if (!(i & 63)) { const u = i / sr; wob = wob * 0.93 + hiss() * 0.006; a = loud(u, me); f = me.f * pitch(u, me) * (1 + wob + 0.012 * sin(TAU * 5.3 * u + me.w)) / sr; } p += f; if (p > 1) p -= 1; raw[i] += (p < 0.62 ? p * 1.6 - 0.5 : 0.49 - (p - 0.62) * 2.58) * a + hiss() * a * breath; } }
  const F = VOWEL[vowel].map(([f, a]) => [new Filt(4.5, sr), f, a]); for (let i = 0; i < d.length; i++) { let s = 0; for (const [q, f, a] of F) s += q.run(raw[i], f).band * a; d[i] += tanh(s / Math.sqrt(n) * 1.1); }
}
const clapping = (c, sr, n, when) => { const L = round(sr * 0.03); for (let k = 0; k < n; k++) { const s = round(when() * sr), f = 900 + rnd() * 1300, v = 0.25 + rnd() ** 2 * 0.75, side = rnd(), F = new Filt(1.6, sr); for (let i = 0; i < L && s + i < c[0].length; i++) { const x = F.run(i < 60 ? hiss() * 2 : hiss(), f).band * v * exp(-i / sr / 0.006); c[0][s + i] += x * (1 - side * 0.7); c[1][s + i] += x * (0.3 + side * 0.7); } } };

// ── engines: eight unequal bangs per two turns of the crank, through a pipe ──
const BANG = [1, 0.62, 0.92, 0.7, 1, 0.55, 0.85, 0.74], GAP = [1, 1.08, 0.94, 1.03, 0.97, 1.07, 0.93, 0.98];
const engine = (d, sr, rate, loud, drive = 2.4) => { let p = 0, k = 0, e = 0; const P = [[105, 3, 1.1], [230, 3, 1], [470, 2.5, 0.8], [980, 2, 0.5], [1900, 1.5, 0.25]].map(([f, q, a]) => [new Filt(q, sr), f, a]), soft = exp(-1 / (0.0014 * sr)); for (let i = 0; i < d.length; i++) { const u = i / sr; p += rate(u) / sr / GAP[k]; if (p >= 1) { p -= 1; k = (k + 1) & 7; e += BANG[k]; } e *= soft; let s = e * 0.25; const x = e * (1 + hiss() * 0.6) - 0.12; for (const [F, f, a] of P) s += F.run(x, f).band * a; d[i] += tanh(s * drive) * loud(u); } };
const squeal = (d, sr, f, to, t, vol, at = 0) => { const s = round(at * sr), n = min(d.length, s + round(t * sr)), F = new Filt(3, sr); let p = 0, w = 0; for (let i = s; i < n; i++) { const u = (i - s) / sr / t; w = w * 0.9 + hiss() * 0.1; p += (f + (to - f) * u) * (1 + w * 0.22) / sr; p %= 1; d[i] += F.run((p * 2 - 1) + hiss() * 0.35, f * 1.6).band * vol * min(1, u * 12) * (1 - u) ** 0.7; } };

const RIM = [[298, 0.5, 0.16], [447, 0.55, 0.26], [731, 0.6, 0.34], [1093, 0.42, 0.3], [1567, 0.3, 0.2], [2240, 0.24, 0.13], [3170, 0.17, 0.08], [4480, 0.1, 0.04]];
const net = (c, sr, perfect) => c.forEach((d) => { // cords sliding over leather, then the net flicking back up
  const A = new Filt(0.9, sr), B = new Filt(1.6, sr); let g = 0, want = 0; for (let i = 0; i < d.length; i++) { const u = i / sr; if (!(i % 260)) want = 0.35 + rnd() * 0.9; g += (want - g) * 0.02;
    const body = min(1, u / 0.014) * exp(-max(0, u - 0.05) / 0.075), back = u > 0.2 ? min(1, (u - 0.2) / 0.008) * exp(-(u - 0.21) / 0.045) : 0, x = hiss(); d[i] += A.run(x, 1700 + 5200 * exp(-u / 0.11)).band * body * g * 1.5 + B.run(x, 3600 + 900 * sin(u * 30)).band * back * (perfect ? 0.95 : 0.5) * g; }
  for (let k = 0; k < (perfect ? 46 : 22); k++) burst(d, sr, 3500 + rnd() * 5000, 3000, 0.0022 + rnd() * 0.002, 0.25 + rnd() * 0.5, { at: 0.012 + rnd() ** 1.4 * 0.3, q: 1.4 }); // single cords
  if (perfect) burst(d, sr, 8200, 6000, 0.007, 1.5, { kind: 'high' }); burst(d, sr, 620, 260, 0.075, perfect ? 1.1 : 0.7, { at: 0.02, rise: 0.02 }); });

// ── the sounds, by name ──
const horn = (d, sr, list, len) => { const F = new Filt(0.8, sr), ph = list.map(() => rnd()); for (let i = 0; i < d.length; i++) { const u = i / sr; let s = 0; for (let k = 0; k < list.length; k++) { ph[k] = (ph[k] + list[k] * (1 - 0.05 * exp(-u / 0.02)) / sr) % 1; s += ph[k] < 0.4 ? 1 : ph[k] < 0.5 ? 0 : -0.7; } d[i] = F.run(tanh(s * 0.7), 3400).low * min(1, u / 0.012) * (u > len ? exp(-(u - len) / 0.04) : 1); } };
const MAKE = {
  bounce0: () => wave(0.34, ([d], n, sr) => { drop(d, sr, 172, 82, 0.016, 0.06, 1); ring(d, sr, [[248, 0.5, 0.05], [318, 0.45, 0.04], [505, 0.32, 0.032], [968, 0.14, 0.045]]); burst(d, sr, 2300, 900, 0.005, 1.5); burst(d, sr, 700, 350, 0.018, 0.7); }),
  bounce1: () => wave(0.34, ([d], n, sr) => { drop(d, sr, 160, 76, 0.018, 0.066, 1); ring(d, sr, [[232, 0.5, 0.05], [296, 0.45, 0.042], [470, 0.3, 0.034], [905, 0.15, 0.05]]); burst(d, sr, 1900, 800, 0.006, 1.4); burst(d, sr, 640, 300, 0.02, 0.8); }),
  rim0: () => wave(1.3, ([d], n, sr) => { ring(d, sr, RIM); drop(d, sr, 190, 120, 0.02, 0.05, 0.6); burst(d, sr, 3800, 2600, 0.004, 1); for (const [t, v] of [[0.047, 0.3], [0.083, 0.2], [0.112, 0.12]]) { ring(d, sr, RIM.slice(3), t, v); burst(d, sr, 4200, 3000, 0.003, v, { at: t }); } }),
  rim1: () => wave(1.3, ([d], n, sr) => { ring(d, sr, RIM.map(([f, a, t], i) => [f * 0.962, a * (i % 2 ? 1.2 : 0.75), t])); drop(d, sr, 180, 115, 0.02, 0.05, 0.6); burst(d, sr, 3300, 2400, 0.005, 0.9); for (const [t, v] of [[0.061, 0.32], [0.099, 0.16]]) { ring(d, sr, RIM.slice(2), t, v); burst(d, sr, 4200, 3000, 0.003, v, { at: t }); } }),
  board: () => wave(0.5, ([d], n, sr) => { ring(d, sr, [[131, 0.9, 0.07], [214, 0.8, 0.08], [337, 0.6, 0.06], [489, 0.4, 0.05], [760, 0.2, 0.035], [1210, 0.12, 0.02]]); burst(d, sr, 1800, 700, 0.006, 1.4); for (const t of [0.05, 0.09, 0.12]) burst(d, sr, 2600, 2200, 0.006, 0.16, { at: t, q: 3 }); }),
  ramp: () => wave(0.4, ([d], n, sr) => { ring(d, sr, [[96, 1, 0.09], [167, 0.7, 0.07], [291, 0.5, 0.06], [620, 0.2, 0.05]]); burst(d, sr, 900, 300, 0.012, 1); }),
  fence: () => wave(0.75, (c, n, sr) => c.forEach((d) => { drop(d, sr, 150, 90, 0.02, 0.05, 0.7); for (let k = 0; k < 60; k++) { const t = rnd() ** 1.7 * 0.55, f = 2300 + rnd() * 4200; ring(d, sr, [[f, 0.35, 0.012 + rnd() * 0.02], [f * 1.47, 0.2, 0.01]], t, exp(-t * 4.5) * (0.3 + rnd())); } burst(d, sr, 2800, 1700, 0.07, 0.5, { q: 1.2 }); }), { ch: 2 }), // chain link shivering
  net: () => wave(0.5, (c, n, sr) => net(c, sr, false), { ch: 2 }),
  swish: () => wave(0.62, (c, n, sr) => { net(c, sr, true); }, { ch: 2 }),
  slam: () => wave(1.1, ([d], n, sr) => { drop(d, sr, 150, 46, 0.045, 0.2, 1.5); ring(d, sr, RIM.map(([f, a, t]) => [f * 0.84, a * 0.62, t * 1.15])); burst(d, sr, 2600, 500, 0.03, 1.6); for (const t of [0.09, 0.15, 0.2, 0.27]) ring(d, sr, RIM.slice(2), t, 0.26 - t * 0.6); for (let i = 0; i < n; i++) d[i] = tanh(d[i] * 1.1); }),
  fire: () => wave(1.2, (c, n, sr) => c.forEach((d) => { const A = new Filt(0.7, sr), B = new Filt(0.8, sr); let g = 0; for (let i = 0; i < n; i++) { const u = i / sr, e = min(1, u / 0.3) ** 2 * exp(-max(0, u - 0.4) / 0.24); if (!(i % 700)) g = 0.6 + rnd() * 0.7; const x = hiss(); d[i] = (A.run(x, 240 + 500 * e).low * 2.2 + B.run(x, 500 + 2400 * e).band * 0.8) * e * g; } for (let k = 0; k < 26; k++) burst(d, sr, 2500 + rnd() * 3500, 2000, 0.003, 0.5 * rnd(), { at: 0.15 + rnd() * 0.8 }); }), { ch: 2 }),
  fizzle: () => wave(0.8, ([d], n, sr) => { burst(d, sr, 6500, 900, 0.16, 1, { rise: 0.02 }); }),
  roar: () => wave(2.7, (c, n, sr) => { const up = (u, m) => (0.86 + 0.42 * min(1, u / (0.25 + m.r * 0.2))) * (1 - 0.16 * max(0, u - 0.6)), a = (u, m) => { const t = u - m.late * 0.22; return t < 0 ? 0 : min(1, t / 0.12) * exp(-max(0, t - 0.5 - m.r * 0.7) / 0.42); }; const t = [0, 1, 2].map(() => new Float32Array(n)); voices(t[0], sr, 13, 'ah', 0.5, up, a); voices(t[1], sr, 13, 'eh', 0.5, up, a); voices(t[2], sr, 9, 'oh', 0.9, up, a); for (let i = 0; i < n; i++) { c[0][i] = t[0][i] + t[1][i] * 0.35 + t[2][i] * 0.7; c[1][i] = t[1][i] + t[0][i] * 0.35 + t[2][i] * 0.7; } }, { sr: LO, ch: 2 }),
  claps: () => wave(2.6, (c, n, sr) => clapping(c, sr, 170, () => 0.08 + (rnd() + rnd() * rnd()) * 1.15), { sr: LO, ch: 2 }),
  whoop: () => wave(0.9, ([d], n, sr) => { let p = 0; for (let i = 0; i < n; i++) { const u = i / sr, f = u < 0.26 ? 1750 + 900 * sin(u / 0.26 * PI * 0.5) : 1700 + 1250 * sin(clamp((u - 0.3) / 0.42, 0, 1) * PI), e = u < 0.26 ? min(1, u / 0.03) * min(1, (0.26 - u) / 0.03) : u < 0.3 ? 0 : min(1, (u - 0.3) / 0.03) * max(0, 1 - (u - 0.3) / 0.52); p += TAU * f / sr; d[i] = (sin(p) + 0.1 * hiss()) * e; } }), // two fingers in the mouth
  groan: () => wave(1.2, ([d], n, sr) => voices(d, sr, 16, 'oh', 0.5, (u) => 1.12 - 0.3 * min(1, u / 0.8), (u, m) => { const t = u - m.late * 0.12; return t < 0 ? 0 : min(1, t / 0.09) * exp(-max(0, t - 0.25) / 0.22); }), { sr: LO }),
  ooh: () => wave(1.3, ([d], n, sr) => voices(d, sr, 18, 'oh', 0.5, (u) => 0.95 + 0.45 * min(1, u / 0.3) - 0.2 * max(0, u - 0.4), (u, m) => { const t = u - m.late * 0.1; return t < 0 ? 0 : min(1, t / 0.07) * exp(-max(0, t - 0.4) / 0.22); }), { sr: LO }),
  murmur: () => wave(5, (c, n, sr) => c.forEach((d, k) => voices(d, sr, 9, k ? 'eh' : 'ah', 0.45, (u, m) => 0.66 + 0.1 * sin(u * (1.3 + m.r * 2) + m.w), (u, m) => max(0, sin(u * (13 + m.r * 11) + m.w)) * max(0.05, sin(u * (0.9 + m.r * 1.6) + m.w * 2)))), { sr: LO, ch: 2, loop: 0.4 }), // talk you can't make out
  zip: () => wave(0.55, ([d], n, sr) => { engine(d, sr, (u) => 135 + 285 * min(1, u / 0.2) - 230 * clamp((u - 0.27) / 0.2, 0, 1), (u) => min(1, u / 0.012) * exp(-max(0, u - 0.24) / 0.085)); squeal(d, sr, 1020, 860, 0.15, 0.55); }),
  rev: () => wave(0.7, ([d], n, sr) => engine(d, sr, (u) => 62 + 190 * sin(min(1, u / 0.4) * PI) ** 1.4, (u) => min(1, u / 0.03) * (0.35 + 0.65 * sin(min(1, u / 0.42) * PI)) * exp(-max(0, u - 0.42) / 0.09), 2)),
  leap: () => wave(1, ([d], n, sr) => { engine(d, sr, (u) => 170 + 330 * min(1, u / 0.6), (u) => 0.5 * min(1, u / 0.02) * exp(-max(0, u - 0.45) / 0.14)); const F = new Filt(1, sr); for (let i = 0; i < n; i++) { const u = i / sr; d[i] += F.run(hiss(), 400 + 2600 * min(1, u / 0.7) ** 1.5).band * 1.3 * min(1, u / 0.45) ** 1.3 * exp(-max(0, u - 0.6) / 0.1); } }),
  air: () => wave(0.5, ([d], n, sr) => { const F = new Filt(1.1, sr); for (let i = 0; i < n; i++) { const u = i / sr; d[i] = F.run(hiss(), 450 + 1500 * min(1, u / 0.25)).band * min(1, u / 0.06) * exp(-max(0, u - 0.08) / 0.09); } ring(d, sr, [[88, 0.5, 0.05], [410, 0.15, 0.05]]); }),
  land: () => wave(0.45, ([d], n, sr) => { drop(d, sr, 130, 58, 0.03, 0.07, 1); burst(d, sr, 900, 250, 0.02, 0.9); squeal(d, sr, 880, 760, 0.1, 0.4, 0.015); ring(d, sr, [[1330, 0.06, 0.05], [1910, 0.05, 0.04]], 0.05); }),
  shoot: () => wave(0.42, ([d], n, sr) => { burst(d, sr, 6400, 3000, 0.075, 1.1, { rise: 0.004, q: 0.6 }); burst(d, sr, 1500, 900, 0.05, 0.45, { rise: 0.004 }); drop(d, sr, 240, 110, 0.02, 0.035, 0.9); ring(d, sr, [[870, 0.14, 0.02], [1480, 0.1, 0.015]]); burst(d, sr, 5200, 4600, 0.02, 0.35, { at: 0.17 }); }), // a ram fires, then lets its air out
  pass: () => wave(0.25, ([d], n, sr) => { burst(d, sr, 4600, 2200, 0.04, 1, { rise: 0.003, q: 0.6 }); drop(d, sr, 260, 150, 0.015, 0.025, 0.7); }),
  swing: () => wave(0.3, ([d], n, sr) => { const F = new Filt(1.6, sr); for (let i = 0; i < n; i++) { const u = i / sr; d[i] = F.run(hiss(), 500 + 1900 * sin(min(1, u / 0.24) * PI)).band * sin(min(1, u / 0.26) * PI) ** 1.5; } }),
  grab: () => wave(0.16, ([d], n, sr) => { drop(d, sr, 270, 170, 0.012, 0.022, 0.8); burst(d, sr, 1700, 900, 0.008, 1.3); }), // leather in the hands
  smack: () => wave(0.42, ([d], n, sr) => { burst(d, sr, 2700, 1100, 0.012, 2.2); drop(d, sr, 230, 84, 0.025, 0.07, 1.2); ring(d, sr, [[355, 0.35, 0.04], [560, 0.22, 0.035]]); burst(d, sr, 1500, 500, 0.05, 0.4); for (let i = 0; i < n; i++) d[i] = tanh(d[i] * 1.3); }),
  crunch: () => wave(0.5, ([d], n, sr) => { drop(d, sr, 120, 62, 0.03, 0.06, 1); ring(d, sr, [[213, 0.5, 0.06], [347, 0.4, 0.07], [611, 0.25, 0.05], [1270, 0.12, 0.04]]); burst(d, sr, 1500, 600, 0.02, 1.1); for (let k = 0; k < 14; k++) burst(d, sr, 1800 + rnd() * 3000, 1500, 0.004, 0.4 * rnd(), { at: rnd() * 0.16, q: 2 }); }),
  ripe: () => wave(0.24, ([d], n, sr) => { ring(d, sr, [[1568, 0.75, 0.045], [2352, 0.75, 0.05], [3136, 0.45, 0.03], [4704, 0.25, 0.012]]); burst(d, sr, 5200, 4500, 0.0025, 0.5); }), // let go now
  whistle: () => wave(0.62, ([d], n, sr) => { let a = 0, b = 0; const F = new Filt(3, sr); for (let i = 0; i < n; i++) { const u = i / sr, tr = 0.5 + 0.5 * sin(TAU * 37 * u), f = 2650 + 170 * tr - 240 * exp(-u / 0.018), e = min(1, u / 0.012) * (u > 0.46 ? exp(-(u - 0.46) / 0.03) : 1) * (0.5 + 0.5 * tr); a += TAU * f / sr; b += TAU * f * 1.092 / sr; d[i] = (sin(a) * 0.7 + sin(b) * 0.45 + F.run(hiss(), 3000).band * 0.35) * e; } }), // the pea rattles round
  horn: () => wave(1.35, ([d], n, sr) => horn(d, sr, [116.5, 233.1, 234.6, 293.7], 1.12)),
  toot: () => wave(0.5, ([d], n, sr) => horn(d, sr, [155.6, 311, 312.6, 392], 0.32)),
  alarm: () => wave(1.05, ([d], n, sr) => { let p = 0; const F = new Filt(1.3, sr); for (let i = 0; i < n; i++) { const u = i / sr, k = floor(u / 0.3), v = u % 0.3, f = k < 3 ? 390 + 460 * (v / 0.3) ** 1.3 : 850; p = (p + f / sr) % 1; d[i] = F.run(tanh((p < 0.5 ? 1 : -1) + sin(TAU * p) * 0.6), 2600).low * min(1, v / 0.008) * min(1, max(0, 0.27 - v) / 0.02) * (k < 3 ? 1 : 0); } }), // three rising whoops
  tock: () => wave(0.14, ([d], n, sr) => { ring(d, sr, [[742, 0.8, 0.018], [1180, 0.4, 0.012], [390, 0.5, 0.02]]); burst(d, sr, 2400, 1600, 0.003, 0.6); }),
  static: () => wave(0.7, ([d], n, sr) => { const F = new Filt(2.5, sr); let g = 0, p = 0; for (let i = 0; i < n; i++) { const u = i / sr; if (!(i % 900)) g = 0.3 + rnd(); p += TAU * (2400 - 2100 * u / 0.6) / sr; d[i] = (F.run(hiss(), 1400 + 1200 * sin(u * 17)).band * g + sin(p) * 0.12) * min(1, u / 0.02) * max(0, 1 - u / 0.65); } }), // the dial finding the station
  // the scrapyard: diesel, chain and plate
  ram: () => wave(0.8, ([d], n, sr) => { engine(d, sr, (u) => 58 + 112 * min(1, u / 0.26) - 80 * clamp((u - 0.32) / 0.25, 0, 1), (u) => min(1, u / 0.015) * exp(-max(0, u - 0.3) / 0.1), 3); let p = 0; for (let i = 0; i < n; i++) { const u = i / sr; p += TAU * (900 + 2300 * min(1, u / 0.28)) / sr; d[i] += sin(p) * 0.07 * min(1, u / 0.1) * (u < 0.3 ? 1 : 0); } burst(d, sr, 5200, 2600, 0.07, 0.6, { at: 0.31, rise: 0.008 }); }), // foot down, then the turbo sneezes
  links: () => wave(0.34, (c, n, sr) => c.forEach((d) => { for (let k = 0; k < 9; k++) { const f = 1900 + rnd() * 2600; ring(d, sr, [[f, 0.5, 0.018], [f * 1.63, 0.35, 0.013], [f * 2.41, 0.15, 0.008]], k * 0.026 + rnd() * 0.012, 1 - k * 0.09); } }), { ch: 2 }),
  chains: () => wave(0.75, (c, n, sr) => c.forEach((d) => { const F = new Filt(1.1, sr); for (let i = 0; i < n; i++) { const u = i / sr; d[i] += F.run(hiss(), 2400 + 4200 * exp(-u / 0.1)).band * 1.1 * min(1, u / 0.012) * exp(-max(0, u - 0.05) / 0.07); } for (let k = 0; k < 85; k++) { const t = 0.006 + rnd() ** 1.8 * 0.5, f = 2100 + rnd() * 3900; ring(d, sr, [[f, 0.3, 0.02 + rnd() * 0.03], [f * 1.52, 0.2, 0.016], [f * 2.3, 0.08, 0.01]], t, exp(-t * 4.2) * (0.35 + rnd() * 0.8)); } burst(d, sr, 600, 260, 0.07, 0.7, { at: 0.02, rise: 0.02 }); }), { ch: 2 }), // a chain net
  clang: () => wave(1.4, ([d], n, sr) => { ring(d, sr, [[186, 0.5, 0.12], [331, 0.6, 0.3], [512, 0.45, 0.38], [893, 0.5, 0.3], [1377, 0.35, 0.22], [2061, 0.25, 0.14], [3240, 0.18, 0.08]]); burst(d, sr, 3000, 1200, 0.008, 1.7); drop(d, sr, 210, 78, 0.025, 0.07, 1); for (let i = 0; i < n; i++) d[i] = tanh(d[i] * 0.9); }),
  plate: () => wave(0.8, ([d], n, sr) => { ring(d, sr, [[118, 0.8, 0.1], [203, 0.7, 0.14], [377, 0.55, 0.16], [596, 0.4, 0.12], [1013, 0.25, 0.09], [1720, 0.14, 0.05]]); burst(d, sr, 1700, 600, 0.008, 1.2); for (const t of [0.06, 0.1]) burst(d, sr, 2700, 2100, 0.006, 0.2, { at: t, q: 3 }); }),
  tin: () => wave(0.8, (c, n, sr) => c.forEach((d) => { drop(d, sr, 140, 80, 0.02, 0.06, 0.9); for (let k = 0; k < 26; k++) { const t = rnd() ** 1.6 * 0.45, f = 420 + rnd() * 1900; ring(d, sr, [[f, 0.4, 0.03], [f * 1.71, 0.3, 0.02], [f * 2.9, 0.15, 0.012]], t, exp(-t * 5) * (0.3 + rnd() * 0.7)); } burst(d, sr, 1900, 800, 0.03, 0.7); }), { ch: 2 }), // corrugated sheet
  boom: () => wave(0.5, ([d], n, sr) => { burst(d, sr, 5200, 2600, 0.07, 1, { rise: 0.004, q: 0.6 }); drop(d, sr, 200, 92, 0.025, 0.05, 1.1); ring(d, sr, [[331, 0.3, 0.07], [893, 0.2, 0.05], [1377, 0.12, 0.04]]); for (let k = 0; k < 4; k++) { const f = 2100 + rnd() * 1800; ring(d, sr, [[f, 0.16, 0.015], [f * 1.6, 0.1, 0.01]], 0.05 + k * 0.03); } }),
  winch: () => wave(0.95, (c, n, sr) => c.forEach((d) => { drop(d, sr, 260, 110, 0.02, 0.04, 1); burst(d, sr, 4600, 2400, 0.04, 0.8, { q: 0.6 }); const F = new Filt(2.4, sr); for (let i = 0; i < n; i++) { const u = i / sr; if (u > 0.24) break; d[i] += F.run(hiss(), 1100 + 3600 * u / 0.24).band * 1.2 * sin(u / 0.24 * PI) ** 0.7; } for (let k = 0; k < 9; k++) { const f = 2000 + rnd() * 2300; ring(d, sr, [[f, 0.3, 0.014], [f * 1.6, 0.2, 0.01]], 0.01 + k * 0.021); } for (let k = 0; k < 13; k++) ring(d, sr, [[1240, 0.32, 0.009], [2130, 0.26, 0.007], [560, 0.22, 0.012]], 0.27 + k * 0.031 + k * k * 0.0011, 1 - k * 0.055); }), { ch: 2 }), // the hook flies out on its rope, then the ratchet brings it home
  hall: () => wave(1.1, (c, n, sr) => c.forEach((d) => { const F = new Filt(0.6, sr); for (let i = 0; i < n; i++) { const u = i / sr; d[i] = F.run(hiss(), 1200 + 4200 * exp(-u / 0.2)).low * exp(-u / 0.24) * min(1, u / 0.01); } for (const t of [0.031, 0.057, 0.094, 0.141]) d[floor((t + rnd() * 0.006) * sr)] += 1.5; }), { ch: 2 }), // walls across the road
  // drums
  kickS: () => wave(0.36, ([d], n, sr) => { drop(d, sr, 128, 54, 0.028, 0.1, 1.2); burst(d, sr, 1300, 500, 0.005, 0.6); for (let i = 0; i < n; i++) d[i] = tanh(d[i] * 1.4); }),
  snareS: () => wave(0.3, ([d], n, sr) => { ring(d, sr, [[186, 0.6, 0.045], [292, 0.35, 0.03]]); burst(d, sr, 2600, 1700, 0.05, 1.3, { q: 0.5 }); burst(d, sr, 5200, 4200, 0.03, 0.5); }),
  brush: () => wave(0.34, ([d], n, sr) => { burst(d, sr, 3600, 2900, 0.075, 1, { q: 0.6, rise: 0.045 }); }),
  stick: () => wave(0.12, ([d], n, sr) => { ring(d, sr, [[1640, 0.7, 0.012], [820, 0.6, 0.016], [470, 0.4, 0.02]]); burst(d, sr, 3000, 2200, 0.003, 0.5); }),
  hat: () => wave(0.09, ([d], n, sr) => { burst(d, sr, 8200, 7600, 0.014, 1, { kind: 'high' }); ring(d, sr, [[5310, 0.12, 0.012], [7480, 0.12, 0.01]]); }),
  open: () => wave(0.42, ([d], n, sr) => { burst(d, sr, 7400, 7000, 0.09, 1, { kind: 'high' }); ring(d, sr, [[5310, 0.1, 0.07], [7480, 0.1, 0.06]]); }),
  shake: () => wave(0.12, ([d], n, sr) => { burst(d, sr, 6200, 5800, 0.022, 1, { rise: 0.014, q: 1 }); }),
  jingle: () => wave(0.2, ([d], n, sr) => { for (let k = 0; k < 5; k++) ring(d, sr, [[5200 + rnd() * 1100, 0.3, 0.03], [7600 + rnd() * 1500, 0.3, 0.025]], rnd() * 0.012); burst(d, sr, 7000, 6500, 0.02, 0.5, { kind: 'high' }); }),
  crash: () => wave(1.7, ([d], n, sr) => { burst(d, sr, 5200, 3800, 0.42, 1, { kind: 'high' }); burst(d, sr, 3000, 2500, 0.2, 0.4); }),
  kickB: () => wave(0.32, ([d], n, sr) => { drop(d, sr, 190, 58, 0.018, 0.085, 1.2); burst(d, sr, 3200, 1800, 0.004, 1); for (let i = 0; i < n; i++) d[i] = tanh(d[i] * 1.8); }),
  snareB: () => wave(0.36, ([d], n, sr) => { ring(d, sr, [[196, 0.8, 0.05], [331, 0.4, 0.04]]); burst(d, sr, 2700, 2000, 0.03, 1.4, { q: 0.5 }); const F = new Filt(0.5, sr); for (let i = 0; i < n; i++) { const u = i / sr; d[i] += F.run(hiss(), 2300).band * 0.5 * min(1, u / 0.01) * (u < 0.2 ? 1 - u * 1.4 : 0.72 * exp(-(u - 0.2) / 0.012)); } }), // the big room gets cut off short
  tom: () => wave(0.45, ([d], n, sr) => { drop(d, sr, 210, 118, 0.05, 0.13, 1); burst(d, sr, 1500, 700, 0.01, 0.7); const F = new Filt(0.6, sr); for (let i = 0; i < n; i++) { const u = i / sr; d[i] += F.run(hiss(), 1100).band * 0.18 * (u < 0.24 ? 1 : exp(-(u - 0.24) / 0.012)); } }),
  conga: () => wave(0.3, ([d], n, sr) => { drop(d, sr, 250, 220, 0.012, 0.06, 1); ring(d, sr, [[512, 0.2, 0.03]]); burst(d, sr, 1500, 900, 0.006, 0.7); }),
  stomp: () => wave(0.4, ([d], n, sr) => { drop(d, sr, 118, 52, 0.03, 0.1, 1.2); burst(d, sr, 700, 260, 0.02, 1); ring(d, sr, [[172, 0.35, 0.05], [263, 0.2, 0.04]]); for (let i = 0; i < n; i++) d[i] = tanh(d[i] * 1.8); }), // a boot on boards
  drum: () => wave(0.45, ([d], n, sr) => { ring(d, sr, [[220, 0.6, 0.07], [437, 0.4, 0.07], [661, 0.35, 0.06], [1130, 0.22, 0.04]]); burst(d, sr, 2500, 1500, 0.045, 1.5, { q: 0.5 }); for (let i = 0; i < n; i++) d[i] = tanh(d[i] * 1.2); }), // an oil drum for a snare
  pipe: () => wave(0.5, ([d], n, sr) => { ring(d, sr, [[784, 0.6, 0.09], [1318, 0.4, 0.07], [2217, 0.3, 0.05], [3520, 0.15, 0.03]]); burst(d, sr, 3600, 2600, 0.003, 0.6); }),
  bell2: () => wave(0.25, ([d], n, sr) => { ring(d, sr, [[562, 0.6, 0.05], [845, 0.6, 0.05], [1690, 0.2, 0.02]]); }),
};

// ── instruments: one drawing every few notes, bent to the ones between ──
function string(d, sr, f, { damp, keep, pick, soft, grit = 0.3 }) { // a plucked string: a kick that runs round and round a loop, losing its edge
  const T = sr / f, whole = floor(T - 0.5), fr = T - whole, c = (1 - fr) / (1 + fr), F = new Filt(0.6, sr), pp = round(T * pick), k = keep ** (1 / f); let xp = 0, yp = 0;
  const kick = new Float32Array(round(T) + pp + 1); for (let i = 0; i < T; i++) { const x = F.run((i < T * 0.12 ? 1 : 0) + hiss() * grit, soft).low; kick[i] += x; kick[i + pp] -= x; }
  for (let i = 0; i < d.length; i++) { const a = i - whole, v = a > 1 ? (d[a] * (1 - 2 * damp) + (d[a - 1] + d[min(i - 1, a + 1)]) * damp) * k : 0, y = c * v + xp - c * yp; xp = v; yp = y; d[i] = y + (i < kick.length ? kick[i] : 0); } // damp takes off treble, keep is what is left after a second
}
const swell = (sec, f, sr) => round(f * sec) / sec; // the nearest pitch that fits a loop exactly
const PLAY = {
  guitar: { every: 3, make: (f) => wave(2.4, ([d], n, sr) => { string(d, sr, f, { damp: 0.055, keep: 0.16, pick: 0.14, soft: 5200 }); const F = new Filt(1.1, sr), H = new Filt(0.7, sr); for (let i = 0; i < n; i++) { const x = H.run(d[i], 140).high; d[i] = tanh((x + F.run(x, 2300).band * 0.9) * 1.2); } }) },
  dirt: { every: 3, make: (f) => wave(1.8, ([d], n, sr) => { string(d, sr, f, { damp: 0.07, keep: 0.12, pick: 0.17, soft: 3600, grit: 0.4 }); const F = new Filt(0.8, sr), G = new Filt(0.9, sr), H = new Filt(0.7, sr); for (let i = 0; i < n; i++) { const x = H.run(tanh(d[i] * 5 + 0.12) - 0.12, 95).high; d[i] = F.run(x + G.run(x, 1500).band * 0.6, 3300).low; } }) }, // a small amp turned up too far
  harp: { every: 4, hold: true, make: (f) => { const g = swell(2, f, LO); return { at: g, ...wave(2, ([d], n, sr) => { for (let h = 1; h < 12 && g * h < 9000; h++) { const w = TAU * g * h / sr, v = TAU * (g * h + 0.5 * (h % 3)) / sr, a = (h === 1 ? 0.55 : h < 5 ? 1 : 0.8) / h ** 0.95; for (let i = 0; i < n; i++) d[i] += (sin(w * i + h) + 0.5 * sin(v * i)) * a * (1 + 0.2 * sin(TAU * 5.5 * i / sr)); } for (let i = 0; i < n; i++) d[i] = tanh(d[i] * 0.7); }, { sr: LO, loop: 0 }) }; } }, // mouth organ through the same amp
  upright: { every: 4, make: (f) => wave(1.3, ([d], n, sr) => { string(d, sr, f, { damp: 0.13, keep: 0.05, pick: 0.27, soft: 900, grit: 0.12 }); const F = new Filt(1.4, sr); let p = 0; for (let i = 0; i < n; i++) { const u = i / sr; p += TAU * f / sr; d[i] = d[i] + F.run(d[i], 190).band * 0.5 + sin(p) * 0.22 * exp(-u / 0.35) * min(1, u / 0.01) + hiss() * 0.15 * exp(-u / 0.006); } }, { sr: LO }) },
  slap: { every: 4, make: (f) => wave(1.1, ([d], n, sr) => { string(d, sr, f, { damp: 0.05, keep: 0.05, pick: 0.09, soft: 4200, grit: 0.2 }); let p = 0; const F = new Filt(0.8, sr); for (let i = 0; i < n; i++) { const u = i / sr; p += TAU * f / sr; d[i] = tanh(F.run(d[i], 1200 + 5200 * exp(-u / 0.05)).low * 1.3 + sin(p) * 0.55 * exp(-u / 0.4) * min(1, u / 0.004)); } burst(d, sr, 1900, 900, 0.006, 0.4); }) },
  pop: { every: 4, make: (f) => wave(0.6, ([d], n, sr) => { string(d, sr, f, { damp: 0.03, keep: 0.02, pick: 0.06, soft: 8000, grit: 0.4 }); burst(d, sr, 3400, 2000, 0.005, 0.7); for (let i = 0; i < n; i++) d[i] = tanh(d[i] * 1.6); }) },
  organ: { every: 5, hold: true, make: (f) => { const g = swell(2, f, LO); return { at: g, ...wave(2, ([d], n, sr) => { for (const [h, a] of [[0.5, 0.35], [1, 1], [1.5, 0.35], [2, 0.5], [3, 0.16], [4, 0.1]]) { const w = TAU * round(g * h * 2) / 2 / sr; for (let i = 0; i < n; i++) { const u = i / sr; d[i] += sin(w * i + 0.12 * h * sin(TAU * 6 * u)) * a * (1 + 0.14 * sin(TAU * 6 * u + h)); } } }, { sr: LO, loop: 0 }) }; } }, // with its speaker spinning
  pad: { every: 5, hold: true, make: (f) => { const g = swell(4, f, LO); return { at: g, ...wave(4, (c, n, sr) => c.forEach((d, s) => { const A = new Filt(0.6, sr), B = new Filt(0.6, sr), fs = [-0.75, 0.25, s ? 1 : -0.25].map(x => (g + x) / sr), ph = [0, 0.3, 0.6]; for (let j = -4000; j < n; j++) { let x = 0; for (let k = 0; k < 3; k++) { ph[k] = (ph[k] + fs[k] + 1) % 1; x += ph[k] * 2 - 1; } x = B.run(A.run(x, 1300).low, 1700).low; if (j >= 0) d[j] = x; } }), { sr: LO, ch: 2 }), loop: true }; } },
  keys: { every: 4, make: (f) => wave(1.8, ([d], n, sr) => { const w = TAU * f / sr; for (let i = 0; i < n; i++) { const u = i / sr, e = exp(-u / 0.55), t = exp(-u / 0.09), m = w * i; d[i] = (sin(m + 0.9 * e * sin(m)) + 0.45 * sin(m + 0.5 * t * sin(m * 14)) + 0.22 * t * sin(m * 4)) * e * min(1, u / 0.002); } }) }, // bells on an electric piano
  lead: { every: 5, hold: true, make: (f) => { const g = swell(2, f, LO); return { at: g, ...wave(2, ([d], n, sr) => { for (let h = 1; h < 9; h++) { const w = TAU * g * h / sr, a = (h % 2 ? 1 : 0.45) / h ** 1.35; for (let i = 0; i < n; i++) d[i] += sin(w * i + 0.05 * h * sin(TAU * 5.5 * i / sr)) * a; } }, { sr: LO, loop: 0 }) }; } },
};

// ── the two tunes ──
// A bar is 16 steps. Tune: step, note, length ("0B4.3" is B4 on the first step for three). Bass: r root, f fifth, o octave, s seventh, a leads into the next bar.
// Drums: one character a step, 1 to 9 is how hard.
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, tune = (s) => [...s.matchAll(/(\d+)([A-G])([#b]?)(\d)\.(\d+)/g)].map(m => ({ s: +m[1], n: NOTE[m[2]] + (m[3] === '#' ? 1 : m[3] ? -1 : 0) + 12 * (+m[4] + 1), l: +m[5] }));
const line = (s) => [...s.matchAll(/(\d+)([rfosa])\.(\d+)/g)].map(m => ({ s: +m[1], w: m[2], l: +m[3] })), bars = (s) => s.trim().split('|');
const song = (o) => { for (const p of Object.values(o.parts)) { p.chords = p.chords.trim().split(/\s+/); p.tune = bars(p.tune).map(tune); if (p.reply) p.reply = bars(p.reply).map(tune); p.bass = bars(p.bass).map(line); } return o; };
const SONG = {
  // Desert, long after dark: E minor with a sunny sixth, then a middle that opens out into G
  strip: song({ bpm: 84, swing: 0.2, echo: 0.179, back: 0.24, dark: 6800, bright: 13000, chime: [64, 67, 71, 74, 76, 79], vol: 0.3, kit: { kick: 'kickS', snare: 'snareS', bass: 'upright', pop: 'upright', pad: 'organ', cow: 'bell2' },
    chords: { Em9: [40, 55, 59, 62, 66], A13: [45, 55, 59, 61, 66], CM7: [36, 55, 59, 64], G_B: [35, 55, 59, 62], Am7: [45, 55, 60, 64], B7: [35, 57, 63, 66], Bx: [35, 57, 63, 67], G: [43, 55, 59, 62], D_F: [42, 57, 62, 66], Em7: [40, 55, 59, 62], C: [36, 55, 60, 64], D: [38, 57, 62, 66], Cm6: [36, 55, 57, 60, 63], Em_B: [35, 55, 59, 64], B7_F: [42, 57, 63, 66], Bs: [35, 57, 59, 64] },
    order: ['A1', 'A2', 'B', 'A3', 'C'],
    parts: {
      A1: { voice: 'guitar', kick: ['9......4..8.....', '9.....5...8..3..'], snare: '................', stick: '....8.......8..2', brush: '....5.......5...', hat: ['6.4.6.4.6.4.6.4.', '6.4.6.42..4.6.43'], chords: 'Em9 A13 Em9 A13 CM7 G_B Am7 Bx',
        tune: '0B4.3 3D5.1 4E5.7 12D5.2 14B4.2|0C#5.4 4B4.2 6A4.7 14G4.2|0F#4.3 3G4.1 4B4.10|2A4.2 4G4.2 6E4.9|0G4.3 3A4.1 4B4.5 10E5.4 14D5.2|0D5.3 3B4.6 10G4.2 12A4.4|0C5.4 4B4.2 6A4.4 10G4.2 12E4.4|0G4.4 4F#4.7 12B3.2 14D#4.2',
        bass: '0r.4 6o.2 8f.3 14s.2|0r.4 7r.1 8f.3 14a.2' },
      A2: { voice: 'guitar', kick: ['9......4..8.....', '9..4..5...8.....'], snare: '....8..1.2..8..1', hat: ['6.4.6.4.6.4.6.4.', '6.426.4.6.4.6.43'], chords: 'Em9 A13 Em9 A13 CM7 G_B Am7 B7',
        tune: '0E3.3 3G3.1 4B3.4 8D4.2 10E4.6|0C#4.3 3E4.1 4G4.7 12F#4.2 14E4.2|0D4.3 3B3.1 4E4.7 12B3.2 14D4.2|0C#4.5 6A3.2 8G3.8|0E4.3 3G4.1 4B4.4 8C5.2 10B4.6|0D5.4 4B4.2 6G4.7 14F#4.2|0E4.3 3A4.1 4C5.4 8E5.4 12D5.2 14C5.2|0B4.6 6A4.2 8F#4.4 12D#4.4',
        bass: '0r.3 3r.2 6o.2 8f.3 11s.1 14r.2|0r.4 6f.2 8o.2 10s.2 12f.2 14a.2' },
      B: { voice: 'guitar', strum: true, kick: ['9.....5...8.....', '9..4......8..5..'], snare: '....9..2.1..9...', hat: ['6.5.6.5.6.5.6.5.', '6.536.5.6.5.6.5.'], chords: 'G D_F Am7 Em7 C G_B Am7 D G B7_F Em7 A13 C Cm6 Em_B B7',
        tune: '0D5.6 6E5.2 8G5.8|0F#5.4 4E5.2 6D5.6 12A4.4|0C5.6 6D5.2 8E5.6 14D5.2|0B4.10 12G4.2 14A4.2|0G4.4 4C5.4 8E5.6 14D5.2|0D5.6 6B4.2 8G4.8|0A4.4 4C5.4 8E5.4 12G5.4|0F#5.6 6E5.2 8D5.8|0D5.6 6E5.2 8G5.6 14A5.2|0F#5.6 6D#5.2 8B4.8|0E5.6 6G5.2 8E5.4 12D5.4|0C#5.8 8E5.4 12F#5.4|0G5.6 6E5.2 8C5.8|0G5.6 6Eb5.2 8C5.4 12A4.4|0B4.6 6E5.2 8G5.8|0F#5.6 6D#5.4 10B4.6',
        bass: '0r.4 4r.2 6f.2 8o.4 12f.2 14a.2|0r.6 6r.2 8f.4 12o.2 14a.2' },
      A3: { voice: 'organ', chop: 'guitar', kick: ['9......4..8.....', '9.....5...8..4..'], snare: '....8..1.2..8..2', hat: ['6.436.4.6.436.4.', '6.4.6.436.4.6.43'], chords: 'Em9 A13 Em9 A13 CM7 G_B Am7 B7',
        tune: '0B4.3 3D5.1 4E5.4 8G5.2 10E5.4 14D5.2|0C#5.4 4E5.2 6A4.6 14B4.2|0G4.3 3F#4.1 4E4.4 8B4.6 14A4.2|0G4.4 4A4.2 6C#5.8|0E5.3 3D5.1 4B4.6 10G4.2 12B4.4|0D5.3 3E5.1 4D5.4 8B4.4 12G4.4|0A4.3 3C5.1 4E5.6 10D5.2 12C5.4|0B4.8 8D#5.4 12F#5.4',
        bass: '0r.3 3r.2 6o.2 8f.3 11s.1 14r.2|0r.4 6f.2 8o.2 10s.2 12f.2 14a.2' },
      C: { voice: 'guitar', kick: ['9...............', '9.........6.....'], snare: '................', stick: '....7.......7...', brush: '....6...2...6...', hat: ['5...4...5...4...', '5...4...5...4.3.'], chords: 'Em7 Em7 CM7 CM7 Am7 Am7 Bs B7',
        tune: '0E3.8 8G3.3 11A3.1 12B3.4|4D4.4 8B3.8|0E4.6 6G4.10|8F#4.2 10E4.2 12D4.4|0C4.8 8E4.4 12G4.4|0A4.12|0E4.6 6F#4.2 8B4.8|0D#5.4 4B4.4 8A4.4 12F#4.4',
        bass: '0r.10 14f.2|0r.6 8f.4 14a.2' },
    } }),
  // Boardwalk at midnight: D major, bright chords that keep rising, borrowed ones for the middle
  beach: song({ bpm: 106, swing: 0.1, echo: 0.4245, back: 0.26, dark: 8000, bright: 15000, chime: [62, 66, 69, 71, 74, 78], vol: 0.28, kit: { kick: 'kickB', snare: 'snareB', bass: 'slap', pop: 'pop', pad: 'pad', cow: 'bell2' },
    chords: { GM9: [43, 59, 62, 66, 69], A13: [45, 55, 61, 66], Fm7: [42, 57, 61, 64], Bm9: [35, 57, 61, 62, 66], Em9: [40, 55, 59, 62, 66], As: [45, 55, 59, 62, 66], DM9: [38, 54, 57, 61, 64], D9: [38, 54, 57, 60, 64], BbM: [46, 57, 62, 65], C6: [36, 55, 57, 60, 64], Gm9: [43, 58, 62, 65, 69], C13: [36, 58, 62, 64, 69], B7: [35, 57, 60, 63, 66] },
    order: ['A1', 'A2', 'B', 'A3', 'C'],
    parts: {
      A1: { voice: 'keys', stab: '..4..5....4..3..', kick: ['9.....6...8.....', '9.....6...8..4..'], snare: '....9.......9...', hat: ['6353635363536353', '6353635363536.o.'], chords: 'GM9 A13 Fm7 Bm9 Em9 As DM9 D9',
        tune: '0F#5.3 3E5.3 6D5.4 12A4.2 14B4.2|0C#5.6 6B4.2 8A4.4 14C#5.2|0E5.3 3C#5.3 6A4.6 14B4.2|0C#5.3 3D5.3 6F#5.8|0G5.3 3F#5.3 6D5.4 12B4.2 14D5.2|0E5.6 6D5.2 8B4.4 14A4.2|0C#5.3 3D5.3 6E5.2 8A5.8|4F#5.2 6E5.2 8C5.2 10D5.6',
        bass: '0r.2 3r.1 4o.1 6r.2 8r.1 10o.1 11f.1 14s.2|0r.2 3r.1 4o.1 7r.1 8f.2 10o.1 13r.1 14a.2' },
      A2: { voice: 'keys', stab: '..4..5....4..3..', kick: ['9.....6...8.....', '9..5..6...8.....'], snare: '....9..1....9..2', hat: ['6353635363536353', '635.o35363536353'], chords: 'GM9 A13 Fm7 Bm9 Em9 As DM9 D9',
        tune: '2B4.1 3D5.1 4F#5.4 8A5.3 11F#5.5|0G5.3 3F#5.3 6E5.2 8C#5.8|2A4.1 3C#5.1 4E5.4 8F#5.3 11E5.5|0D5.3 3C#5.3 6B4.10|2G4.1 3B4.1 4D5.4 8F#5.3 11E5.5|0D5.3 3E5.3 6F#5.2 8E5.8|0A4.2 2D5.2 4E5.2 6F#5.10|0E5.3 3D5.3 6C5.2 8A4.4 12B4.2 14C5.2',
        bass: '0r.2 2r.1 4o.1 6s.1 7r.1 8r.2 10o.1 12f.2 14s.2|0r.2 3o.1 4r.1 6o.1 8f.2 10r.1 11o.1 14a.2' },
      B: { voice: 'lead', stab: '4.....4.....3...', kick: ['9.......8.......', '9.......8.5...6.'], snare: '....9.......9...', hat: ['6.536.536.536.53', '6.536.536.536.o.'], chords: 'BbM C6 DM9 DM9 Gm9 C13 Fm7 B7 Em9 A13 Fm7 Bm9 Em9 GM9 As A13',
        tune: '0D5.6 6F5.2 8A5.8|0G5.6 6E5.2 8C5.8|0F#5.4 4E5.4 8C#5.8|8A4.2 10D5.2 12E5.4|0F5.6 6D5.2 8Bb4.8|0E5.6 6D5.2 8A4.8|0C#5.4 4E5.4 8A5.8|0F#5.6 6D#5.2 8C5.4 12B4.4|0B4.3 3D5.3 6F#5.6 14G5.2|0F#5.3 3E5.3 6C#5.10|0A4.3 3C#5.3 6E5.6 14F#5.2|0F#5.3 3D5.3 6C#5.2 8B4.8|0G5.6 6F#5.2 8D5.8|0A5.6 6F#5.2 8D5.8|0E5.3 3F#5.3 6G5.2 8B5.8|0A5.3 3G5.3 6E5.2 8C#5.8',
        bass: '0r.3 3r.1 6r.2 8f.2 10o.1 12r.2 14o.1|0r.3 4o.1 6r.2 8r.2 11o.1 12f.2 14a.2' },
      A3: { voice: 'keys', twin: true, stab: '..4..5....4..3..', conga: '..5..3.4..5.34.6', kick: ['9.....6...8.....', '9.....6...8..4..'], snare: '....9.......9..1', hat: ['6353635363536353', '6353635.o3536353'], chords: 'GM9 A13 Fm7 Bm9 Em9 As DM9 D9',
        tune: '0A5.3 3F#5.3 6D5.4 12F#5.2 14G5.2|0F#5.3 3E5.3 6C#5.6 14E5.2|0E5.3 3F#5.3 6A5.4 12E5.4|0D5.6 6C#5.2 8B4.6 14D5.2|0G5.3 3F#5.3 6E5.4 12B4.2 14D5.2|0F#5.6 6E5.2 8D5.8|0C#5.3 3E5.3 6A5.10|0F#5.3 3E5.3 6D5.2 8C5.8',
        bass: '0r.2 2r.1 4o.1 6s.1 7r.1 8r.2 10o.1 12f.2 14s.2|0r.2 3r.1 4o.1 7r.1 8f.2 10o.1 13r.1 14a.2' },
      C: { voice: 'keys', conga: '6.34..5.4.34..56', cow: '....4.......4...', kick: ['9...............', '9.........7.....'], snare: '................', hat: ['..5...5...5...5.', '..5...5...5...53'], chords: 'Bm9 Bm9 GM9 GM9 Em9 Em9 As A13',
        tune: '0F#5.12|8D5.2 10E5.2 12F#5.4|0A5.12|8F#5.2 10E5.2 12D5.4|0B4.8 8D5.4 12F#5.4|0G5.12|0E5.6 6F#5.2 8B5.8|0A5.6 6E5.2 8C#5.8',
        bass: '0r.2 2r.1 3o.1 5r.1 6s.1 7o.1 8r.2 10f.1 11s.1 12o.2 14r.1 15s.1|0r.2 2r.1 3o.1 6o.1 7r.1 8f.1 9s.1 10o.2 13o.1 14a.2' },
    } }),
  // Scrapyard: a swamp blues in A with a boot for a kick and an oil drum for a snare
  yard: song({ bpm: 92, swing: 0.3, echo: 0.13, back: 0.12, dark: 6200, bright: 12000, chime: [57, 60, 64, 67, 69, 72], vol: 0.3, kit: { kick: 'stomp', snare: 'drum', bass: 'upright', pop: 'upright', pad: 'organ', cow: 'pipe' },
    chords: { Am7: [45, 55, 60, 64], D9: [38, 54, 60, 64], C7: [36, 55, 58, 64], E7: [40, 56, 62, 67], F9: [41, 57, 63, 67], Dm7: [38, 53, 57, 60] },
    order: ['A1', 'A2', 'B', 'A3', 'C'],
    parts: {
      A1: { voice: 'dirt', cow: '............5...', kick: ['9.....4.8.......', '9.....4.8..5....'], snare: '....8.......8...', hat: ['5..45..45..45..4', '5..45..45..45.43'], chords: 'Am7 Am7 D9 Am7 Am7 C7 D9 E7',
        tune: '0A2.3 3C3.1 4D3.2 6D#3.1 7D3.1 8C3.2 10A2.4 14G2.2|0A2.3 3C3.1 4D3.3 8E3.2 10G3.4 14E3.2|0D3.3 3F3.1 4G3.2 6G#3.1 7G3.1 8F3.2 10D3.4 14C3.2|0A2.3 3C3.1 4E3.4 8D3.2 10C3.2 12A2.4|0A2.3 3C3.1 4D3.2 6D#3.1 7D3.1 8C3.2 10A2.4 14G2.2|0C3.3 3E3.1 4G3.5 10Bb3.2 12G3.4|0D3.3 3F#3.1 4A3.4 8C4.3 11A3.1 12F#3.4|0G3.4 4E3.4 8G#3.3 11B3.1 12D4.4',
        bass: '0r.3 3r.1 4r.4 8r.2 10r.4 14a.2|0r.3 3r.1 4r.4 8f.2 10s.4 14a.2' },
      A2: { voice: 'harp', chop: 'dirt', kick: ['9.....4.8.......', '9..4..4.8.......'], snare: '....8..1....8..1', hat: ['5..45..45..45..4', '5..45..45..45.43'], chords: 'Am7 Am7 D9 Am7 Am7 C7 D9 E7',
        tune: '4E4.2 6G4.2 8A4.8|0C5.3 3A4.1 4G4.4 10E4.2 12G4.4|0A4.6 6F#4.2 8D4.6 14E4.2|0G4.4 4E4.2 6D4.2 8C4.2 10A3.6|4E4.2 6G4.2 8A4.4 12C5.4|0E5.6 6D5.2 8C5.4 12Bb4.4|0A4.3 3C5.1 4A4.4 8F#4.4 12E4.4|0G4.4 4G#4.4 8E4.8',
        bass: '0r.3 3r.1 4f.3 7s.1 8o.3 11s.1 12f.2 14a.2|0r.3 3r.1 4r.3 7f.1 8s.3 11f.1 12r.2 14a.2' },
      B: { voice: 'guitar', strum: true, kick: ['9.....5.8.......', '9.....5.8..5..4.'], snare: '....9.......9..2', hat: ['6..56..56..56..5', '6..56..56..56.54'], chords: 'D9 D9 Am7 Am7 F9 F9 E7 E7 D9 Dm7 Am7 C7 F9 E7 Am7 E7',
        tune: '0A4.6 6C5.2 8D5.8|0F#4.4 4A4.4 8E5.6 14D5.2|0C5.6 6A4.2 8E4.8|4G4.2 6A4.2 8C5.4 12E5.4|0Eb5.6 6C5.2 8A4.8|0G4.4 4A4.4 8C5.8|0B4.6 6G#4.2 8E4.8|0D5.4 4B4.4 8G4.4 12G#4.4|0A4.6 6C5.2 8D5.4 12F#5.4|0F5.6 6D5.2 8A4.8|0C5.4 4E5.4 8A4.8|0G4.4 4Bb4.4 8C5.4 12E5.4|0Eb5.8 8C5.4 12A4.4|0D5.6 6B4.2 8G#4.8|0A4.10 12C5.2 14B4.2|0B4.6 6D5.2 8E5.8',
        bass: '0r.3 3r.1 4f.4 8o.3 11f.1 12s.2 14a.2|0r.4 4r.3 7r.1 8f.4 12o.2 14a.2' },
      A3: { voice: 'dirt', second: 'harp', cow: '....4.......5.3.', kick: ['9.....4.8..4....', '9..4..4.8..5....'], snare: '....8.......8..2', hat: ['5.345.345.345.34', '5.345.345.345.43'], chords: 'Am7 Am7 D9 Am7 Am7 C7 D9 E7',
        tune: '0A2.3 3C3.1 4D3.2 6D#3.1 7D3.1 8C3.2 10A2.4 14G2.2|0A2.3 3C3.1 4D3.3 8E3.2 10G3.4 14E3.2|0D3.3 3F3.1 4G3.2 6G#3.1 7G3.1 8F3.2 10D3.4 14C3.2|0A2.3 3C3.1 4E3.4 8D3.2 10C3.2 12A2.4|0A2.3 3C3.1 4D3.2 6D#3.1 7D3.1 8C3.2 10A2.4 14G2.2|0C3.3 3E3.1 4G3.5 10Bb3.2 12G3.4|0D3.3 3F#3.1 4A3.4 8C4.3 11A3.1 12F#3.4|0G3.4 4E3.4 8G#3.3 11B3.1 12D4.4',
        reply: '|8A4.3 11C5.1 12A4.4||8E5.3 11D5.1 12C5.4||0G4.6 6C5.2 8E5.8|0D5.6 6C5.2 8A4.8|0B4.4 4D5.4 8E5.8',
        bass: '0r.3 3r.1 4r.4 8r.2 10r.4 14a.2|0r.3 3r.1 4r.4 8f.2 10s.4 14a.2' },
      C: { voice: 'harp', cow: '....6..3....6...', kick: ['9.......7.......', '9.......7..5....'], snare: '................', hat: ['4...4...4...4...', '4...4...4...4.3.'], chords: 'Am7 Am7 Am7 Am7 F9 F9 E7 E7',
        tune: '8E4.8|0G4.6 6E4.2 8D4.8|8A4.4 12G4.4|0E4.12|0C5.8 8A4.8|0G4.6 6A4.2 8Eb4.8|0D4.6 6E4.2 8G#4.8|0B4.8 8G4.4 12E4.4',
        bass: '0r.3 3r.1 4f.3 7s.1 8o.3 11s.1 12f.2 14a.2|0r.6 8r.3 11f.1 12s.2 14a.2' },
    } }),
};
const FILLS = { yard: [{ snare: '....8......5.8.6' }, { snare: '....8...6..46..8' }, { snare: '....8...8.58.8.8' }], strip: [{ snare: '....8.......8.45' }, { snare: '....8...3.4.7565' }, { snare: '....8......36.8.' }], beach: [{ tom: '........8.8.7.7.' }, { tom: '..........889966', snare: '....9...6.......' }, { snare: '....9.......9999' }] };
const LEVEL = { // how loud each part sits
  strip: { guitar: 0.5, organ: 0.095, bass: 0.62, pop: 0.62, pad: 0.095, kick: 0.62, snare: 0.62, stick: 0.5, brush: 0.4, hat: 0.4, soft: 0.16 },
  beach: { keys: 0.3, lead: 0.17, pad: 0.08, stab: 0.13, bass: 0.42, pop: 0.26, kick: 0.6, snare: 0.62, hat: 0.34, tom: 0.4, conga: 0.2, cow: 0.07 },
  yard: { dirt: 0.34, harp: 0.155, guitar: 0.42, pad: 0.06, bass: 0.55, pop: 0.55, kick: 0.6, snare: 0.42, hat: 0.34, cow: 0.13, soft: 0.13 },
};

class Band { // plays a tune a little ahead of time. Knows its place, so it can stop and pick up again
  constructor(desk, name) { this.desk = desk; this.name = name; this.song = SONG[name]; this.part = 0; this.bar = 0; this.s = 0; this.pass = 0; this.next = 0; this.live = new Set(); this.fill = null; this.lift = false; }
  start(at) { this.next = at; this.s = 0; this.bar = 0; }
  stop(at) { for (const v of this.live) { try { v.stop(at); } catch {} } }
  // everything due before `until`. Steps whose time has gone are counted, never played, so a stall can't come out as a burst
  run(until, now) { const d = 15 / this.song.bpm; if (now - this.next > 4) this.next = now + 0.05; while (this.next < until) { const t = this.next + (this.s & 1 ? this.song.swing * d : 0); if (t >= now) this.step(t, d); this.next += d; if (++this.s === 16) { this.s = 0; const p = this.song.parts[this.song.order[this.part]]; if (++this.bar === p.chords.length) { this.bar = 0; if (++this.part === this.song.order.length) { this.part = 0; this.pass++; } } } } }
  hit(name, vol, t, rate = 1, bus) { this.desk.voice(name, vol * (0.92 + Math.random() * 0.16), { t, rate, to: bus || this.desk.band, set: this.live }); }
  // one note of an instrument for `len` seconds. slide: come up to it from this many semitones off
  note(inst, n, vol, t, len, { bus, slide = 0, ease = 0.01 } = {}) { const I = PLAY[inst], root = round(n / I.every) * I.every; this.desk.voice(inst + ':' + root, vol, { t, rate: hz(n), pitched: true, root: hz(root), len, ease, slide, tail: I.hold ? 0.09 : 0.07, to: bus || this.desk.band, set: this.live }); }
  step(t, d) {
    const S = this.song, { s, bar, pass, lift } = this, key = S.order[this.part], p = S.parts[key], L = LEVEL[this.name], count = p.chords.length, last = bar === count - 1, K = S.kit, soft = K.pad === 'organ', C = S.chords[p.chords[bar]], D = S.chords[p.chords[(bar + 1) % count]], odd = bar & 1, late = () => t + Math.random() * 0.007, on = (q) => q && q[s] > '0' ? q[s] / 9 : 0;
    if (!s && !bar) this.fill = FILLS[this.name][floor(Math.random() * 3)]; const fill = last || (count > 8 && bar === 7) ? this.fill : null;
    // drums
    const kick = on(p.kick[(odd ^ (pass & 1))]) || (lift && s === 14 ? 0.5 : 0); if (kick) this.hit(K.kick, kick * L.kick, t);
    const sn = on(fill?.snare || p.snare); if (sn) this.hit(K.snare, sn * L.snare, t, sn < 0.35 ? 1.12 : 1); if (on(p.stick) && !fill?.snare) this.hit('stick', on(p.stick) * L.stick, t); if (on(p.brush)) this.hit('brush', on(p.brush) * L.brush, t - 0.03);
    if (on(fill?.tom)) this.hit('tom', on(fill.tom) * L.tom, t, 1.5 - (s - 8) * 0.1);
    const h = p.hat[bar % 4 === 3 ? 1 : 0][s]; if (h === 'o') this.hit('open', 0.6 * L.hat, t); else if (h > '0' || lift) this.hit('hat', max(h > '0' ? h / 9 : 0, lift ? (s & 1 ? 0.35 : 0.6) : 0) * L.hat * (s % 4 === 2 && !soft ? 1.2 : 1), t, 1 + (s & 1) * 0.04);
    if (lift && !(s & 1)) this.hit(s % 4 === 2 ? 'jingle' : 'shake', L.hat * (s % 4 === 2 ? 0.75 : 0.5), t); if (on(p.conga)) this.hit('conga', on(p.conga) * L.conga, t, s % 3 ? 1.33 : 1); if (on(p.cow)) this.hit(K.cow, on(p.cow) * L.cow, t); if (!s && !bar && (key === 'B' || key === 'A1' || lift)) this.hit('crash', L.hat * (soft ? 0.5 : 0.7), t);
    // bass
    for (const b of p.bass[odd]) if (b.s === s) { const up = D[0] > C[0] || (D[0] === C[0] && odd), n = b.w === 'r' ? C[0] : b.w === 'f' ? C[0] + (C[0] > 40 ? -5 : 7) : b.w === 'o' ? C[0] + 12 : b.w === 's' ? C[0] + (C[0] > 40 ? -2 : 10) : D[0] + (up ? -1 : 1), pop = b.w === 'o'; this.note(pop ? K.pop : K.bass, this.safe(n, b.w, C), (pop ? L.pop : L.bass) * (s ? 0.86 : 1), t, b.l * d * (pop && !soft ? 0.7 : 0.92)); }
    if (lift && soft && s % 4 === 2 && !p.bass[odd].some(b => abs(b.s - s) < 2)) this.note(K.bass, this.safe(C[0] + 12, 'o'), L.bass * 0.55, t, d * 1.2);
    // chords
    if (!s) for (const n of C.slice(1)) this.note(K.pad, n, L.pad * (p.voice === K.pad ? 0.7 : 1) * (lift ? 1.15 : 1), t, 15.4 * d, { ease: soft ? 0.09 : 0.16 });
    if (on(p.stab)) for (const n of C.slice(-3)) this.note('keys', n, on(p.stab) * L.stab * 1.7, late(), d * 1.4);
    if (p.strum && !(s & 1)) { const q = C.slice(1), i = [0, 1, 2, 1, 2, 1, 2, 1][s >> 1] % q.length; this.note('guitar', q[i], L.soft * (s % 8 ? 0.8 : 1), late(), d * 3.5); } // picked chords under the middle
    if (p.chop && (s === 4 || s === 12)) C.slice(-3).forEach((n, i) => this.note(p.chop, n + (p.chop === 'dirt' ? 0 : 12), L.soft * 0.8, t + i * 0.012, d * 1.1));
    // the tune. Every other time round the low half of it is left out, or a bell joins in
    const rest = pass & 1 && key === 'A2' && bar < 4; if (!rest) for (const m of p.tune[bar]) if (m.s === s) { const g = p.voice === 'guitar', long = m.l > 5, wind = p.voice === 'lead' || p.voice === 'harp'; this.note(p.voice, m.n, L[p.voice] * (p.voice === 'organ' ? 1.7 : 1) * (s % 4 ? 0.9 : 1) * (g && m.n < 60 ? 1.15 : 1), g || p.voice === 'keys' ? late() : t, m.l * d * (g ? 1.12 : 0.98), { bus: g ? this.desk.trem : this.desk.solo, slide: g && long && s % 8 === 0 ? -1 : wind && s % 8 === 0 ? -0.6 : 0, ease: wind ? 0.03 : 0.004 }); if (p.twin && s % 8 === 0) this.note('keys', m.n - 12, L.keys * 0.5, t, m.l * d); }
    if (p.reply?.[bar]) for (const m of p.reply[bar]) if (m.s === s) this.note(p.second, m.n, L[p.second] * 0.8, t, m.l * d, { bus: this.desk.solo, ease: 0.03, slide: s % 8 ? 0 : -0.6 }); // a second player answers
  }
  safe(n, w, C) { while (n < 33) n += 12; while (n > (w === 'o' ? 58 : 50)) n -= 12; return n; } // keeps the bass where a small speaker can still find it
}

const needs = (name) => { const list = new Set(FILLS[name].some(f => f.tom) ? ['tom'] : []), b = new Band({ voice: (n) => list.add(n) }, name), S = b.song; b.lift = true; S.order.forEach((k, i) => { b.part = i; for (b.bar = 0; b.bar < S.parts[k].chords.length; b.bar++) for (b.s = 0; b.s < 16; b.s++) b.step(0, 0.1); }); return [...list]; }; // everything a tune is going to play
const draw = (name) => { const [inst, root] = name.split(':'); return root ? PLAY[inst].make(hz(+root)) : MAKE[name](); };

// ── the mixing desk ──
export const swap = {}; // another game's sound in place of one of these: { board: 'plate' }
const SOUNDS = 'ripe bounce0 bounce1 grab zip shoot rim0 rim1 board smack net swish crunch land air pass rev whistle roar claps ramp fence hall murmur leap slam fire fizzle whoop groan ooh swing tock alarm horn toot static'.split(' '); // soonest wanted first
const drawn = new Map(), kept = new Map(); // drawings just in from the worker, and the buffers made of them. Shared by every desk
export class Desk {
  constructor(ctx, name = 'strip') {
    this.ctx = ctx; this.live = new Set(); this.seen = {}; this.horned = -9; this.loud = 0; this.shut = this.hush = this.extra = false; const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, bi = (type, f, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = 0.6; b.connect(to); return b; };
    const lim = ctx.createDynamicsCompressor(); Object.entries({ threshold: -9, knee: 6, ratio: 14, attack: 0.002, release: 0.12 }).forEach(([k, v]) => { lim[k].value = v; }); lim.connect(gain(0.78, ctx.destination)); // keeps a slam, a roar and the horn from cracking when they land together
    this.out = gain(1, lim); this.fx = gain(0.8, this.out); const hall = this.hall = ctx.createConvolver(); hall.connect(gain(0.55, this.out)); this.room = gain(0.5, hall);
    this.people = gain(0, this.out); this.level = gain(0, this.out); this.level.connect(gain(0.16, hall)); this.duck = gain(1, this.level); this.radio = bi('lowpass', SONG[name].dark, this.duck); this.band = bi('highpass', 70, this.radio);
    const S = SONG[name]; this.solo = gain(1, this.band); this.trem = gain(0.72, this.solo); const o = ctx.createOscillator(); o.frequency.value = S.bpm / 60 * 4; o.connect(gain(0.26, this.trem.gain)); o.start(); const e = ctx.createDelay(1), b = gain(S.back, e); e.delayTime.value = S.echo; this.solo.connect(gain(0.24, e)); e.connect(b); e.connect(this.band); // tremolo and echo for whoever has the tune
    this.tune = new Band(this, name);
  }
  buffer({ out, sr, loop, at }) { const b = this.ctx.createBuffer(out.length, out[0].length, sr); out.forEach((d, i) => b.getChannelData(i).set(d)); b.loops = loop; b.at = at; return b; }
  has(name) { return !this.quick || kept.has(name) || drawn.has(name); }
  // An echo only loads at the rate the device plays at, and that is 48000 on most phones. A mismatch throws, and took every sound with it
  fit(b) { const to = this.ctx.sampleRate, from = b.sampleRate; if (to === from) return b; const n = Math.ceil(b.length * to / from), o = this.ctx.createBuffer(b.numberOfChannels, n, to); for (let k = 0; k < b.numberOfChannels; k++) { const a = b.getChannelData(k), d = o.getChannelData(k); for (let i = 0; i < n; i++) { const x = i * from / to, j = floor(x), u = x - j; d[i] = (a[j] ?? 0) * (1 - u) + (a[j + 1] ?? 0) * u; } } return o; }
  get(name) { let b = kept.get(name); if (!b) { kept.set(name, b = this.buffer(drawn.get(name) || draw(name))); drawn.delete(name); }; return b; }
  voice(name, vol, { t, rate = 1, to, pitched, root, len = 0, ease = 0, tail = 0.05, slide = 0, set = this.live, wet = false }) {
    if (!this.has(name)) return; if (!this.hall.buffer && this.has('hall')) this.hall.buffer = this.fit(this.get('hall')); const c = this.ctx, b = this.get(name), s = c.createBufferSource(), g = c.createGain(), r = pitched ? rate / (b.at || root) : rate; s.buffer = b; s.playbackRate.value = r; if (slide) { s.playbackRate.setValueAtTime(r * 2 ** (slide / 12), t); s.playbackRate.setTargetAtTime(r, t + 0.02, 0.028); }
    if (ease) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + ease); } else g.gain.setValueAtTime(vol, t); s.connect(g); g.connect(to); if (wet) g.connect(this.room); s.start(t);
    if (b.loops) s.loop = true; if (len) { const e = t + max(len, ease + 0.01); g.gain.setValueAtTime(vol, e); g.gain.setTargetAtTime(0, e, tail / 3); s.stop(e + tail * 2); }
    set.add(s); s.onended = () => { set.delete(s); g.disconnect(); }; return s;
  }
  // an effect. A little different each time, never the same one twice in a blink, and never a pile of them
  hit(name, vol, { at = 0, rate = 1, vary = 0.03, wet = false, t = this.now } = {}) { name = swap[name] || name; if (!(vol > 0.004)) return; t += at; if (abs(t - (this.seen[name] ?? -9)) < 0.03) return; if (this.live.size > 22) { if (vol < 0.3) return; const [old] = this.live; this.live.delete(old); try { old.stop(t); } catch {} } this.seen[name] = t; this.voice(name, min(vol, 1.2), { t, rate: rate * (1 + (Math.random() * 2 - 1) * vary), to: this.fx, wet }); }
  chime(list, vol, at, gap) { list.forEach((n, i) => { const r = round(n / 4) * 4; this.voice('keys:' + r, vol, { t: this.now + at + i * gap, rate: hz(n), pitched: true, root: hz(r), len: i === list.length - 1 ? 0.5 : 0.22, to: this.fx, wet: true }); }); }
  swell(v, t = 1.2) { const g = this.people.gain, n = this.now; if (!this.bed) return; g.cancelScheduledValues(n); g.setTargetAtTime(this.hush ? 0 : 0.03 + v * 0.13, n, 0.12); g.setTargetAtTime(this.hush ? 0 : 0.03, n + t, 0.9); } // the talk rises and settles
  dip(v, t) { const g = this.duck.gain, n = this.now; g.cancelScheduledValues(n); g.setTargetAtTime(v, n, 0.02); g.setTargetAtTime(1, n + t, 0.35); } // the radio makes room
  crowd(t = this.now) { if (this.bed) return; if (!this.has('murmur')) return; this.bed = this.voice('murmur', 1, { t, to: this.people, set: new Set() }); this.swell(0); }
  lift(on) { this.tune.lift = on; const S = this.tune.song; this.radio.frequency.setTargetAtTime(this.shut ? 700 : on ? S.bright : S.dark, this.now, on ? 1.2 : 0.4); if (!this.shut) this.level.gain.setTargetAtTime(this.loud * (on ? 1.12 : 1), this.now, 0.3); }
  get now() { return this.t ?? this.ctx.currentTime; } // t is only set by tests, to plan a recording
  play(e, me) {
    if (!e || !e.type) return; const own = !e.car || e.car === me, n = own ? 1 : 0.35, team = num(me?.team, 0), P = num(e.power, 12), C = this.tune.song.chime;
    switch (e.type) {
      case 'zip': this.hit('zip', 0.62 * n, { rate: own ? 1 : 0.9, vary: 0.05 }); break;
      case 'leap': this.hit('leap', 0.62 * max(n, 0.6)); this.swell(0.7, 0.8); break;
      case 'jump': this.hit('air', 0.4 * n); break; case 'land': this.hit('land', 0.5 * n); break;
      case 'shoot': this.hit('shoot', 0.5 * n); if (e.grade !== 0) this.swell(0.35, 0.9); break;
      case 'pass': case 'throw': this.hit('pass', 0.36 * max(n, 0.6)); break; case 'toss': this.hit('pass', 0.2, { rate: 0.85 }); break;
      case 'swing': this.hit('swing', 0.45 * n); break; case 'hook': this.hit('swing', 0.45 * n, { rate: 0.8 }); this.hit('fence', 0.2 * n, { rate: 1.2 }); break;
      case 'grab': this.hit('grab', 0.5 * n); break;
      case 'ripe': this.hit('ripe', 0.85, { vary: 0 }); this.dip(0.6, 0.12); break;
      case 'swat': this.hit('smack', 0.85 * max(n, 0.7), { wet: true }); if (e.block) { this.hit('ooh', 0.5, { at: 0.06 }); this.swell(0.8, 1.2); } break;
      case 'steal': { this.hit('smack', 0.7 * max(n, 0.7), { rate: 0.9 }); this.hit('crunch', 0.42 * max(n, 0.7), { at: 0.02 }); const won = e.car === me, lost = e.victim === me; if (won || lost) this.chime(won ? [C[2], C[4]] : [C[2] - 12, C[0] - 12], 0.26, 0.05, 0.08); this.swell(0.5, 0.8); break; }
      case 'bounce': { const v = clamp(P * 0.03, 0, 1), two = Math.random() < 0.5 ? 0 : 1; switch (e.hit) {
        case 'rim': this.hit('rim' + two, 0.14 + v * 0.5, { wet: true }); break; case 'board': this.hit('board', 0.15 + v * 0.75, { wet: true }); break;
        case 'wall': if (e.car) this.hit('fence', clamp(P * 0.022, 0, 0.6) * n, { rate: 0.9 }); else this.hit('fence', v * 0.6, { rate: 1.1 }); break; case 'card': this.hit('ramp', v * 0.8); break;
        default: this.hit('bounce' + two, v * 1.2, { rate: 0.94 + v * 0.1 }); } break; }
      case 'bump': this.hit('crunch', clamp(P * 0.024, 0.05, 0.75)); break;
      case 'miss': this.hit('groan', 0.16 * (own ? 1.3 : 1), { at: 0.05 }); break;
      case 'basket': {
        const us = e.team === team, clean = !!e.swish, big = !!(e.dunk || e.lit), pts = clamp(num(e.pts, 2), 1, 6); this.dip(big ? 0.35 : 0.5, big ? 1.1 : 0.7);
        this.hit(clean ? 'swish' : 'net', clean ? 1.15 : 0.85, { vary: 0.02, wet: true }); if (e.dunk) this.hit('slam', 0.95, { wet: true }); if (e.lit) this.hit('fire', 0.55, { at: 0.12 });
        const v = (us ? 1 : 0.62) * (big ? 1 : clean || e.three ? 0.72 : 0.55); this.hit('roar', 0.5 * v, { at: clean ? 0.26 : 0.14, wet: true, rate: us ? 1.02 : 0.93 }); this.hit('claps', 0.5 * v, { at: 0.3, rate: big ? 1.05 : 1 }); if (big && us) this.hit('whoop', 0.13, { at: 0.55, vary: 0.08, wet: true }); this.swell(big ? 1 : 0.65, big ? 2.4 : 1.6);
        this.chime(C.slice(0, clamp(pts, 2, 4)).map(q => q + (us ? 12 : 0)), 0.13, clean ? 0.24 : 0.14, 0.085); break; }
      case 'cool': this.hit('fizzle', 0.3); break;
      case 'ready': if (!this.extra) this.lift(false); this.extra = false; this.hit('rev', 0.34); this.hit('rev', 0.24, { at: 0.38, rate: 1.16 }); [0, 0.3, 0.55].forEach((a, i) => this.hit('bounce' + (i & 1), 0.42 - i * 0.05, { at: a + 0.1 })); this.swell(0.7, 1); break;
      case 'go': this.hit('whistle', 0.24, { vary: 0.01, wet: true }); this.swell(0.8, 0.9); break;
      case 'double': this.hit('alarm', 0.27, { vary: 0, wet: true }); this.dip(0.5, 0.9); this.swell(0.8, 1.5); this.lift(true); break;
      case 'overtime': this.extra = true; this.lift(true); this.hit('toot', 0.4, { wet: true }); this.hit('ooh', 0.4, { at: 0.2 }); this.swell(1, 1.5); break;
      case 'tick': { const k = num(e.n, 9) < 4; this.hit('tock', k ? 0.62 : 0.42, { rate: k ? 1.26 : 1, vary: 0 }); break; }
      case 'buzzer': this.horned = this.now; this.dip(0.3, 1.2); this.hit('horn', 0.36, { vary: 0, wet: true }); this.swell(0.9, 1.5); break;
      case 'over': { this.lift(false); if (this.now - this.horned > 1.5) this.hit('horn', 0.36, { vary: 0, wet: true }); const won = e.winner === undefined || e.winner === team; this.dip(0.3, 2.2); this.hit('roar', won ? 0.55 : 0.3, { at: 0.35, wet: true }); this.hit('claps', won ? 0.55 : 0.35, { at: 0.5 }); if (won) this.hit('whoop', 0.13, { at: 0.9, wet: true }); this.chime(won ? [C[0], C[2], C[4], C[4] + 7] : [C[4], C[2], C[1], C[0]], 0.24, 0.6, 0.13); this.swell(1, 3); break; }
    }
  }
  // the radio: on or off, and pause muffles it as if the car door shut
  music(on, t = this.now) { const g = this.level.gain; this.loud = on ? this.tune.song.vol : 0; g.cancelScheduledValues(t); if (on) { this.tune.start(t + 0.35); g.setTargetAtTime(this.loud, t + 0.1, 0.12); this.voice('static', 0.05, { t, to: this.out }); } else { g.setTargetAtTime(0, t, 0.06); this.tune.stop(t + 0.35); } }
  mood(shut, hush) { if (shut !== this.shut) { this.shut = shut; this.lift(this.tune.lift); } if (hush !== this.hush) { this.hush = hush; this.swell(0, 0.1); } }
}

// ── what the game calls ──
let ctx, desk, on = true, radio = true, playing = false, place = 'strip', timer = 0, lifted = 0, todo = null, since = 0;
const LOOK = 0.35, BEAT = 90; // seconds planned ahead, milliseconds between looks
export const station = (name) => { if (SONG[name]) place = name; if (typeof document !== 'undefined') setTimeout(() => on && prepare(), 800); };
export const ready = () => on && !!ctx && ctx.state === 'running';
// Drawing every sound takes a second or two on a phone, so a worker (this same file) does it while the menu is up. Anything wanted sooner is drawn on the spot.
function prepare() {
  if (todo) return; todo = new Set([...SOUNDS.map(n => swap[n] || n), ...extra, ...needs(place)]);
  try { const w = new Worker(import.meta.url, { type: 'module' }), stop = () => { slow = true; w.terminate(); }; w.onerror = (e) => { e.preventDefault?.(); stop(); }; w.onmessage = ({ data: [name, d] }) => { heard = true; if (!kept.has(name)) drawn.set(name, d); todo.delete(name); if (!todo.size) w.terminate(); }; w.postMessage([...todo]); } catch { slow = true; }
}
let heard = false, extra = []; export const also = (names) => { extra = names; }; // sounds only another game plays
let slow = false; // no worker here: draw a few between looks instead
if (typeof document === 'undefined' && typeof self !== 'undefined' && self.postMessage) self.onmessage = ({ data }) => { for (const n of data) { const d = draw(n); d.out = d.out.map(c => c.slice()); self.postMessage([n, d], d.out.map(c => c.buffer)); } };
function tick() {
  if (!ready()) return; const v = document.body?.dataset.view, idle = v === 'idle', now = ctx.currentTime, want = radio && !idle; // idle: back in the online lobby
  if (todo.size && !heard && now - since > 4) slow = true; if (slow) { const t0 = performance.now(); for (const n of todo) { desk.get(n); todo.delete(n); if (performance.now() - t0 > 8) break; } }
  desk.crowd(); desk.mood(v === 'pause', idle || v === 'pause'); if (want !== playing && (!want || !todo.size)) desk.music(playing = want); if (playing) desk.tune.run(now + LOOK, now + 0.01); // no music until all its notes are in: the game never waits for it
  if (lifted && now - lifted > 40 && !desk.extra) { desk.lift(false); lifted = 0; } // left a match in its last seconds
}
export function wake() {
  if (!on || document.hidden) return;
  if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); desk = new Desk(ctx, place); desk.get('ripe'); desk.quick = true; since = ctx.currentTime; prepare(); timer = setInterval(tick, BEAT); document.addEventListener('visibilitychange', () => { if (document.hidden) ctx.suspend().catch(() => {}); else if (on) ctx.resume().catch(() => {}); }); } // the clock stops with it, so the tune waits where it was
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
export function setSound(v) { on = !!v; if (ctx) (on && !document.hidden ? ctx.resume() : ctx.suspend()).catch(() => {}); }
export function setMusic(v) { radio = !!v; if (ready()) tick(); }
export const hit = (name, vol, how) => { if (ready()) desk.hit(name, vol, how); };
export function sound(e, me) { if (!e || !ready()) return; if (e.type === 'double') lifted = ctx.currentTime; desk.play(e, me); }
// two plain noises for anyone who wants them: a note that slides, and a puff of air
export const tone = (f, to, t, vol, type = 'triangle', at = 0) => { if (!ready()) return; const o = ctx.createOscillator(), g = ctx.createGain(), s = ctx.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(to, s + t); g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(0.0001, s + t); o.connect(g).connect(desk.fx); o.start(s); o.stop(s + t); o.onended = () => g.disconnect(); };
export const puff = (f, to, t, vol, q = 1, at = 0) => { if (!ready()) return; MAKE.air0 ||= () => wave(1, ([d]) => { for (let i = 0; i < d.length; i++) d[i] = hiss(); }); const n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), s = ctx.currentTime + at; n.buffer = desk.get('air0'); n.loop = true; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, s); b.frequency.exponentialRampToValueAtTime(to, s + t); g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(0.0001, s + t); n.connect(b).connect(g).connect(desk.fx); n.start(s, Math.random() * 0.5); n.stop(s + t); n.onended = () => g.disconnect(); };
