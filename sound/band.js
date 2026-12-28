// The band: reads a game's songs and plays them a little ahead of time. How a song is written is in README.md.
// A song is parts, and a part is a few bars of chords with a line for each player. Three things keep it from going round and round:
// a line can have several versions and never plays the same one twice running, players join and leave with the heat of the match, and the songs take turns.
import { hz, clamp, floor, round, min, max } from './draw.js';

const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const midi = (s) => { const m = /^([A-G])([#b]?)(-?\d)$/.exec(s); return SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] ? -1 : 0) + 12 * (+m[3] + 1); };
const TOKEN = /(\d+)((?:[A-G][#b]?\d|[rfsoa*]|v\d)(?:\+(?:[A-G][#b]?\d|[rfsoa*]|v\d))*)\.(\d+)([!,~?^_]*)/g;
const fail = (at, why) => { throw new Error(`${at}: ${why}`); };
function bars(text, drum, steps, at) { // one line for one player: 'bar|bar|bar'. % is the bar before again
  let last = null; const list = text.split('|').map((raw, i) => {
    const b = raw.replace(drum ? /\s+/g : /^\s+|\s+$/g, ''); if (b === '%') return last ?? fail(at, 'nothing before %');
    if (drum) { if (b && (b.length !== steps || /[^.0-9?rf]/.test(b))) fail(`${at} bar ${i + 1}`, `"${b}" has ${b.length} steps, not ${steps}, or a letter that means nothing`); return last = b; }
    const out = [...b.matchAll(TOKEN)].map((m) => ({ s: +m[1], n: m[2].split('+').map((x) => /^[A-G]/.test(x) ? midi(x) : x), l: +m[3], loud: m[4].includes('!') ? 1.25 : m[4].includes(',') ? 0.55 : 1, slide: m[4].includes('~'), maybe: m[4].includes('?'), oct: m[4].includes('^') ? 12 : m[4].includes('_') ? -12 : 0 }));
    if (b.replace(TOKEN, '').trim()) fail(`${at} bar ${i + 1}`, `can't read "${b.replace(TOKEN, '').trim()}"`); for (const n of out) if (n.s >= steps) fail(`${at} bar ${i + 1}`, `step ${n.s} is past the end`); return last = out;
  }); return list;
}
// turns the written song into one that can be played, and complains about anything wrong with it
export function song(o) {
  const S = { swing: 0, beat: 4, steps: 16, pump: 0, fills: [], ...o, parts: {} }; if (!S.echo) S.echo = { steps: 3, back: 0.25 }; S.key = SEMI[o.key?.[0]] ?? fail(o.name, 'say what key it is in: key: "F#"'); S.key = (S.key + (o.key[1] === '#' ? 1 : o.key[1] === 'b' ? 11 : 0)) % 12;
  const line = (k, v, at) => { const M = S.mix[k] || fail(at, `nobody called ${k} in the mix`), p = typeof v === 'string' || Array.isArray(v) || v === true ? { notes: v } : { ...v }; p.takes = p.notes === true ? null : [].concat(p.notes).map((t) => bars(t, !!M.hit, S.steps, `${at}.${k}`)); return p; };
  for (const [id, P] of Object.entries(o.parts)) {
    const at = `${o.name}.${id}`, chords = P.chords.trim().split(/\s+/); let last; const C = chords.map((c) => { if (c === '%') return last; return last = c.split(',').map((n) => S.chords[n] || fail(at, `no chord called ${n}`)); });
    S.parts[id] = { id, chords: C, names: chords, fill: P.fill !== false, play: Object.fromEntries(Object.entries(P.play).map(([k, v]) => [k, line(k, v, at)])) };
  }
  S.fills = (o.fills || []).map((f, i) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, line(k, v, `${o.name}.fill${i}`)]))); for (const x of S.order.flat()) S.parts[x] || fail(o.name, `no part called ${x}`); return S;
}

// what a written note means over a chord. C: [bass, ...voices], D: the chord after it
function pitches(n, C, D, M) {
  const has = (x) => C.slice(1).some((v) => (v - C[0] - x) % 12 === 0), fold = (p) => { const [lo, hi] = M.range || [0, 127]; while (p < lo) p += 12; while (p > hi) p -= 12; return p; }; if (typeof n === 'number') return [n];
  if (n === '*') return C.slice(1); if (n[0] === 'v') { const q = C.slice(1), i = +n[1] - 1; return [q[i % q.length] + 12 * floor(i / q.length)]; }
  const f = has(7) ? 7 : has(6) ? 6 : has(8) ? 8 : 7, s = has(10) ? 10 : has(11) ? 11 : has(9) ? 9 : 10;
  if (n === 'o') { const r = fold(C[0]); return [M.range && r + 12 > M.range[1] + 5 ? r : r + 12]; } return [fold(n === 'r' ? C[0] : n === 'f' ? C[0] + f : n === 's' ? C[0] + s : fold(D[0]) + (fold(D[0]) > fold(C[0]) ? -1 : 1))];
}
const chordAt = (P, bar, s, steps) => { const c = P.chords[bar % P.chords.length]; return c[min(c.length - 1, floor(s / steps * c.length))]; };

export class Band {
  constructor(desk, songs) { Object.assign(this, { desk, songs, k: -1, now: 0, heat: 0.4, lift: false, live: new Set(), strips: {}, last: {}, line: [], place: 0, part: null, next: 0 }); }
  get song() { return this.songs[max(0, this.k)]; }
  begin(at, k = (this.k + 1) % this.songs.length, final = false) { this.release(at); this.k = k; this.place = 0; this.next = at; this.build(); this.enter(final && this.song.parts.final ? 'final' : null); this.on = true; }
  // the players' own channels: tone, place in the room, and how much of them goes to the echo and the hall
  build() { const S = this.song, d = this.desk; this.strips = {}; this.echo = d.echo(S, 60 / S.bpm / S.beat * S.echo.steps); this.pumped = d.gain(1, d.band); for (const [k, M] of Object.entries(S.mix)) this.strips[k] = d.strip(M, M.pump ? this.pumped : d.band, this.echo.in, 60 / S.bpm / S.beat); }
  release(t) { this.on = false; for (const v of this.live) try { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, 0.03); v.stop(t + 0.25); } catch {} this.live = new Set(); const old = [...Object.values(this.strips), this.echo, this.pumped].filter(Boolean); this.strips = {}; this.echo = this.pumped = null; this.held = {}; if (old.length) this.desk.later(t + 2.5, () => old.forEach((s) => s.disconnect())); }
  enter(id) { // the next part: which version of each line, and who sits this one out
    const S = this.song, pick = (x) => Array.isArray(x) ? x[this.other(S.name + this.place, x.length)] : x; this.part = S.parts[id || pick(S.order[this.place])]; this.bar = 0; this.s = 0; const P = this.part, f = S.fills.length ? S.fills[this.other(S.name + 'fill', S.fills.length)] : null;
    this.fill = P.fill ? f : null; this.takes = {}; for (const [k, p] of Object.entries(P.play)) { if (p.chance !== undefined && Math.random() > p.chance) continue; this.takes[k] = p.takes ? p.takes[this.other(S.name + P.id + k, p.takes.length)] : true; }
  }
  other(key, n) { let i = floor(Math.random() * n); if (n > 1 && i === this.last[key]) i = (i + 1 + floor(Math.random() * (n - 1))) % n; this.last[key] = i; return i; } // any but the one before
  // everything due before `until`. Steps whose time has gone are counted, never played, so a stall can't come out as a burst
  run(until, now) { if (!this.on) return; if (now - this.next > 4) this.next = now + 0.05; while (this.next < until) { const S = this.song, d = 60 / S.bpm / S.beat, t = this.next + (this.s & 1 ? S.swing * d : 0); this.step(t, d, t >= now); this.next += d; if (++this.s === S.steps) { this.s = 0; if (this.lift && S.parts.final && this.part.id !== 'final') this.enter('final'); else if (++this.bar >= this.part.chords.length) this.move(this.next); } } }
  move(t) { const S = this.song; if (this.lift && S.parts.final) return this.enter('final'); if (this.part.id === 'final') return this.enter(null); if (++this.place < S.order.length) return this.enter(null); if (this.songs.length > 1 && this.desk.can(this.songs[(this.k + 1) % this.songs.length])) return this.begin(t); this.place = 0; this.enter(null); }
  step(t, d, sound = true) {
    const S = this.song, P = this.part, { s, bar } = this, all = P.chords.length, last = bar === all - 1 || (all > 8 && bar % 8 === 7), C = chordAt(P, bar, s, S.steps), D = chordAt(P, (bar + 1) % all, 0, S.steps), edge = !s || chordAt(P, bar, s - 1, S.steps) !== C;
    if (!s) this.hot = this.lift ? 1 : this.heat; if (edge && sound) { this.line.push([t, C]); if (this.line.length > 24) this.line.shift(); }
    for (const k in S.mix) {
      const M = S.mix[k], f = last && this.fill?.[k], p = P.play[k]; let take = f ? f.takes[0] : this.takes[k]; if (!take) continue;
      const from = p?.from ?? M.from ?? 0, upto = p?.upto ?? M.upto ?? 2; if (!f && (this.hot < from || this.hot > upto)) continue; if (!sound) continue; const vol = M.vol * (p?.vol ?? 1) * (S.level ?? 1);
      if (M.hit) { const c = take[bar % take.length]?.[s]; if (!c || c === '.' || c === '0') continue; const v = c === '?' ? (Math.random() < 0.45 ? 0.3 : 0) : c === 'r' || c === 'f' ? 0.7 : +c / 9; if (!v) continue; const go = (at, w) => this.sound(k, M, M.hit, vol * w * (0.9 + Math.random() * 0.2), at, { rate: (M.rate || 1) * (1 + (Math.random() - 0.5) * 0.03) }); if (c === 'r') go(t + d / 2, v * 0.8); if (c === 'f') go(t - 0.022, v * 0.45); go(t + (s % S.beat ? Math.random() * (M.human ?? 0.004) : 0), v); if (S.pump && k === (S.pumpBy || 'kick')) this.duck(t, S.pump); continue; }
      const soft = 0.92 + Math.random() * 0.16, late = (M.human ?? 0.006) * Math.random();
      if (take === true) { if (edge) { const part = P.chords[bar % all].length, len = S.steps / part * d; C.slice(1).forEach((n) => this.note(k, M, n + (p.oct || 0) * 12, vol, t, len * 0.985, {})); } continue; } // holds the chord
      for (const m of take[bar % take.length] || []) if (m.s === s && !(m.maybe && Math.random() < 0.5)) { let i = 0; for (const x of m.n) for (const n of pitches(x, C, D, M)) this.note(k, M, n + m.oct + (p?.oct || 0) * 12, vol * m.loud * soft * (s % S.beat ? 0.94 : 1), t + late + i++ * (M.strum || 0), m.l * d * (M.gate ?? 0.96), { slide: m.slide }); }
    }
  }
  note(k, M, n, vol, t, len, { slide }) { const I = this.desk.inst(M.inst), every = I.every, root = round(n / every) * every, was = this.last['note' + k], bend = slide && was !== undefined ? clamp(was - n, -12, 12) : M.scoop || 0; this.last['note' + k] = n; this.sound(k, M, M.inst + ':' + root, vol, t, { rate: hz(n), root: hz(root), pitched: true, len, ease: M.ease ?? (I.hold ? 0.02 : 0.003), tail: M.tail ?? (I.hold ? 0.09 : 0.07), slide: bend, glide: M.glide ?? 0.03, vib: M.vib }); }
  sound(k, M, name, vol, t, how) { const st = this.strips[k]; if (!st || (this.solo && k !== this.solo)) return; const v = this.desk.voice(name, vol, { t, to: st.in, set: this.live, lfo: st.lfo, ...how }), g = M.choke || (M.mono ? k : null); if (v && g) { const o = this.held[g]; if (o && o !== v) try { o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(0, t, 0.008); o.stop(t + 0.06); } catch {} this.held[g] = v; } }
  duck(t, by) { const g = this.pumped?.gain; if (!g) return; g.setTargetAtTime(1 - by, t, 0.006); g.setTargetAtTime(1, t + 0.05, 0.075); }
  harmony(t) { let c = null; for (const [at, C] of this.line) if (at <= t + 0.02) c = C; return c; } // the chord you are hearing now
}

// every drawing a song could ever ask for, so none is missing when it starts
export function needs(S, every) {
  const list = new Set(), add = (M, n) => { const e = every(M.inst); list.add(`${M.inst}:${round(n / e) * e}`); };
  const look = (P, k, p) => { const M = S.mix[k], up = (p.oct || 0) * 12; if (M.hit) return list.add(M.hit); P.chords.forEach((bar, b) => { const D = P.chords[(b + 1) % P.chords.length][0]; for (const C of bar) { if (!p.takes) { C.slice(1).forEach((n) => add(M, n + up)); continue; } for (const t of p.takes) for (const m of t[b % t.length] || []) for (const x of m.n) for (const n of pitches(x, C, D, M)) add(M, n + m.oct + up); } }); };
  for (const P of Object.values(S.parts)) { for (const [k, p] of Object.entries(P.play)) look(P, k, p); for (const f of S.fills) for (const [k, p] of Object.entries(f)) look(P, k, p); } return [...list];
}
