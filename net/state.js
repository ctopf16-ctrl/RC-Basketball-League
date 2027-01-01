// A match as plain data, and back. Works for every game here: cars are found by number, everything else is copied as it is.
const SKIP = new Set(['prev', 'events', 'path', 'rand', 'size', 'skill', 'practice', 'allBots', 'rules', 'team', 'slot', 'human', 'id', 'out', 'pathT', 'court']); // worked out again, or never changes
const num = (v) => { const k = v > -10 && v < 10 ? 1e4 : 1e3; return Math.round(v * k) / k; };

export function pack(m) {
  const walk = (v, top) => {
    if (typeof v === 'number') return num(v); if (v === null || typeof v !== 'object') return v;
    if (!top && m.cars.includes(v)) return '@' + v.id;
    if (Array.isArray(v)) return v.map((x) => walk(x, v === m.cars));
    const o = {}; for (const k in v) if (!SKIP.has(k) && v[k] !== undefined) o[k] = walk(v[k]); return o;
  };
  return walk(m, true);
}
const isRef = (v) => typeof v === 'string' && v[0] === '@', car = (m, v) => m.cars[/^@\d$/.test(v) ? +v[1] : -1] ?? null;
const KEY = /^(\d{1,2}|(?!constructor$|toString$|valueOf$|hasOwnProperty$)[a-zA-Z]\w{0,15})$/; // names a match really uses, nothing that could reach into the page
export function unpack(m, s) {
  const fill = (t, s) => {
    for (const k in t) if (!SKIP.has(k) && !(k in s)) t[k] = undefined;
    if (Array.isArray(s)) t.length = s.length;
    for (const k in s) {
      if (!KEY.test(k) || SKIP.has(k)) continue; const v = s[k], w = t[k];
      if (isRef(v)) t[k] = car(m, v);
      else if (v === null || typeof v !== 'object') t[k] = v;
      else t[k] = fill(w && typeof w === 'object' && (t === m.cars || !m.cars.includes(w)) ? w : Array.isArray(v) ? [] : {}, v);
    }
    return t;
  };
  fill(m, s); m.pathT = 0; // the bots' forecast is made again
}
// the same for one event
export const refs = (m, e) => { const o = {}; for (const k in e) o[k] = m.cars.includes(e[k]) ? '@' + e[k].id : typeof e[k] === 'number' ? num(e[k]) : e[k]; return o; };
export const deref = (m, e) => { for (const k in e) if (isRef(e[k])) e[k] = car(m, e[k]); return e; };

// Is this something a match can be set to? It came from somebody else's browser, so look before using it.
const v3 = (p) => p && ['x', 'y', 'z'].every((k) => Number.isFinite(p[k]) && Math.abs(p[k]) < 1e3);
export function sane(m, s) {
  return !!s && Array.isArray(s.cars) && s.cars.length === m.cars.length && s.cars.every((c) => c && v3(c.p) && v3(c.v) && c.stats && typeof c.stats === 'object' && (c.bot === null || typeof c.bot === 'object'))
    && !!s.ball && v3(s.ball.p) && v3(s.ball.v) && Array.isArray(s.score) && s.score.length === 2 && s.score.every(Number.isFinite) && Number.isFinite(s.clock) && typeof s.phase === 'string';
}
const CARS = ['car', 'victim', 'by', 'to', 'assist'];
export const saneEvent = (m, e) => !!e && typeof e === 'object' && typeof e.type === 'string' && CARS.every((k) => e[k] === undefined || e[k] === null || (isRef(e[k]) && !!car(m, e[k]))) && [undefined, 0, 1].includes(e.team) && (e.type !== 'bump' || (v3(e.p) && [e.a, e.b].every((c) => c === undefined || (isRef(c) && !!car(m, c)))));

// ── small states ──
// Most of a match stays the same from one moment to the next, so now and then the whole state goes out (a key),
// and in between only what differs from it. Every value has a number: its place when you walk through the key from the top.
const branch = (v) => v !== null && typeof v === 'object', alike = (a, b) => branch(a) && branch(b) && Array.isArray(a) === Array.isArray(b) && (!Array.isArray(a) || a.length === b.length);
const count = (v) => { let n = 1; if (branch(v)) for (const k in v) n += count(v[k]); return n; };
// clocks tick by themselves. up, down: the numbers of the values that count up or down in seconds; `old` is the state `secs` before
export function ticking(old, tree, secs) {
  const up = [], down = []; let n = 0;
  const walk = (a, b) => { for (const k in b) { const i = ++n, v = b[k], w = a?.[k]; if (branch(v)) walk(branch(w) ? w : null, v); else if (typeof v === 'number' && typeof w === 'number' && v !== w) { const r = (v - w) / secs; if (Math.abs(r - 1) < 0.02) up.push(i); else if (Math.abs(r + 1) < 0.02) down.push(i); } } };
  walk(old, tree); return { up, down };
}
const later = (v, rate, secs) => rate > 0 ? num(v + secs) : rate < 0 ? num(Math.max(v > 0 ? 0 : -1e9, v - secs)) : v;
// key: { tree, rate: Map(number -> 1 or -1) }. The answer: r: which values differ, six to a letter, l: those values in order, d: gone, x: new [branch number, name, value]
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', short = (v) => { if (typeof v !== 'number') return v; const k = v > -10 && v < 10 ? 1e3 : 1e2; return Math.round(v * k) / k; };
export function diff(key, tree, secs) {
  const bits = [], l = [], d = [], x = []; let n = 0;
  const put = (i, v) => { bits[i / 6 | 0] |= 1 << i % 6; l.push(v); };
  const walk = (a, b, at) => {
    for (const k in a) {
      const i = ++n, v = a[k], w = b[k];
      if (w === undefined) { d.push(i); n += count(v) - 1; } else if (alike(v, w)) walk(v, w, i);
      else if (branch(v) || branch(w)) { put(i, w); n += count(v) - 1; }
      else { const t = key.rate.get(i), p = t ? later(v, t, secs) : v; if (t && typeof w === 'number' ? Math.abs(p - w) > 0.002 : p !== w) put(i, short(w)); }
    }
    for (const k in b) if (!(k in a) && b[k] !== undefined) x.push([at, k, b[k]]);
  };
  walk(key.tree, tree, 0); const o = { r: Array.from(bits, (v) => ABC[v | 0]).join(''), l }; if (d.length) o.d = d; if (x.length) o.x = x; return o;
}
export function patch(key, p, secs) { // null when it makes no sense
  const at = [], spots = []; let n = 0; const list = (v) => v === undefined ? [] : Array.isArray(v) && v.length < 4000 ? v : null;
  const copy = (a) => { const o = Array.isArray(a) ? [] : {}, me = n; at[me] = o; for (const k in a) { const i = ++n, v = a[k]; spots[i] = [o, k]; o[k] = branch(v) ? copy(v) : key.rate.has(i) ? later(v, key.rate.get(i), secs) : v; } return o; };
  const tree = copy(key.tree), l = list(p.l), d = list(p.d), x = list(p.x); if (!l || !d || !x || typeof p.r !== 'string') return null;
  let j = 0; for (let c = 0; c < p.r.length; c++) { const b = ABC.indexOf(p.r[c]); for (let i = 0; i < 6; i++) if (b >> i & 1) { const s = spots[c * 6 + i]; if (!s || j >= l.length) return null; s[0][s[1]] = l[j++]; } } if (j < l.length) return null;
  for (const i of d) { const s = Number.isInteger(i) && spots[i]; if (!s) return null; delete s[0][s[1]]; }
  for (const e of x) { const o = Array.isArray(e) && Number.isInteger(e[0]) && at[e[0]]; if (!o || Array.isArray(o) || !KEY.test(e[1])) return null; o[e[1]] = e[2]; }
  return tree;
}

// Controls as short lists, one per game, and the things on screen that glide when the two copies differ.
// `mine`: events a guest sees the moment they do them, rather than when the host says so.
const bit = (...b) => b.reduce((n, x, i) => n | (x ? 1 << i : 0), 0), r3 = (v) => Math.round(v * 1000) / 1000, V3 = ['x', 'y', 'z'];
export const ROOFTOP = {
  controls: {
    pack: (c) => c ? [r3(c.steer), r3(c.throttle), bit(c.drift, c.left, c.right, c.fake, c.roll === -1, c.roll === 0, c.roll === 1, c.pass), c.aim == null ? null : r3(c.aim), c.bend == null ? null : r3(c.bend)] : [0, 0, 0, 0.45, null],
    open: ([steer, throttle, b, aim, bend]) => ({ steer, throttle, drift: !!(b & 1), left: !!(b & 2), right: !!(b & 4), fake: !!(b & 8), roll: b & 16 ? -1 : b & 32 ? 0 : b & 64 ? 1 : null, pass: !!(b & 128), aim, bend, direct: false }),
    same: (a, b) => a[2] === b[2],
  },
  parts: (m) => [...m.cars.flatMap((c) => [{ o: c.p, p: c.prev.p, k: V3, far: 9 }, { o: c.f, p: c.prev.f, k: V3, far: 1.2 }, { o: c.u, p: c.prev.u, k: V3, far: 1.2 }]), { o: m.ball.p, p: m.ball.prev, k: V3, far: 12 }],
  mine: ['flip', 'pop', 'smack', 'shoot', 'throw', 'pass', 'fake', 'jump', 'leap', 'trick', 'lob', 'slam'],
};
// Twin Stick: the same cars, but the controls are two sticks and a count of how often each was let go
export const TWINSTICK = {
  ...ROOFTOP,
  controls: {
    pack: (c) => c?.twin ? c.twin.map(r3) : [0, 0, 0, 0, -1, -1], // -1: no count yet, so the first real one isn't taken for a flick
    open: (l) => ({ steer: 0, throttle: 0, drift: false, left: false, right: false, direct: false, twin: [...l] }),
    same: (a, b) => String(a.slice(2)) === String(b.slice(2)), // never skip over a flick
  },
};
export const SHOEBOX = {
  controls: {
    pack: (c) => c ? [c.btn ? 1 : 0, c.aim ? r3(c.aim.x) : null, c.aim ? r3(c.aim.z) : null] : [0, null, null],
    open: ([b, x, z]) => ({ btn: !!b, aim: x === null ? null : { x, z } }),
    same: (a, b) => a[0] === b[0],
  },
  parts: (m) => [...m.cars.flatMap((c) => [{ o: c.p, p: c.prev, k: V3, far: 9 }, { o: c, p: c.prev, k: ['a'], turn: true }]), { o: m.ball.p, p: m.ball.prev, k: V3, far: 12 }],
  mine: ['zip', 'shoot', 'pass', 'leap', 'jump', 'hook', 'swing'],
};
