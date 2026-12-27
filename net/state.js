// A match as plain data, and back. Works for every game here: cars are found by number, everything else is copied as it is.
const SKIP = new Set(['prev', 'events', 'path', 'rand', 'size', 'skill', 'practice', 'allBots', 'rules', 'team', 'slot', 'human', 'id', 'out']); // worked out again, or never changes
const num = (v) => Math.round(v * 1e4) / 1e4;

export function pack(m) {
  const walk = (v, top) => {
    if (typeof v === 'number') return num(v); if (v === null || typeof v !== 'object') return v;
    if (!top && m.cars.includes(v)) return '@' + v.id;
    if (Array.isArray(v)) return v.map((x) => walk(x, v === m.cars));
    const o = {}; for (const k in v) if (!SKIP.has(k) && v[k] !== undefined) o[k] = walk(v[k]); return o;
  };
  return walk(m, true);
}
const isRef = (v) => typeof v === 'string' && v[0] === '@';
export function unpack(m, s) {
  const fill = (t, s) => {
    for (const k in t) if (!SKIP.has(k) && !(k in s)) t[k] = undefined;
    if (Array.isArray(s)) t.length = s.length;
    for (const k in s) {
      if (k === '__proto__' || SKIP.has(k)) continue; const v = s[k], w = t[k];
      if (isRef(v)) t[k] = m.cars[v.slice(1)];
      else if (v === null || typeof v !== 'object') t[k] = v;
      else t[k] = fill(w && typeof w === 'object' && (t === m.cars || !m.cars.includes(w)) ? w : Array.isArray(v) ? [] : {}, v);
    }
    return t;
  };
  fill(m, s); m.pathT = 0; // the bots' forecast is made again
}
// the same for one event
export const refs = (m, e) => { const o = {}; for (const k in e) o[k] = m.cars.includes(e[k]) ? '@' + e[k].id : typeof e[k] === 'number' ? num(e[k]) : e[k]; return o; };
export const deref = (m, e) => { for (const k in e) if (isRef(e[k])) e[k] = m.cars[e[k].slice(1)]; return e; };

// Controls as short lists, one per game, and the things on screen that glide when the two copies differ.
// `mine`: events a guest sees the moment they do them, rather than when the host says so.
const bit = (...b) => b.reduce((n, x, i) => n | (x ? 1 << i : 0), 0), r3 = (v) => Math.round(v * 1000) / 1000, V3 = ['x', 'y', 'z'];
export const ROOFTOP = {
  controls: {
    pack: (c) => c ? [r3(c.steer), r3(c.throttle), bit(c.drift, c.left, c.right, c.fake), c.aim == null ? null : r3(c.aim), c.bend == null ? null : r3(c.bend)] : [0, 0, 0, 0.45, null],
    open: ([steer, throttle, b, aim, bend]) => ({ steer, throttle, drift: !!(b & 1), left: !!(b & 2), right: !!(b & 4), fake: !!(b & 8), aim, bend, direct: false }),
    same: (a, b) => a[2] === b[2],
  },
  parts: (m) => [...m.cars.flatMap((c) => [{ o: c.p, p: c.prev.p, k: V3, far: 9 }, { o: c.f, p: c.prev.f, k: V3, far: 1.2 }, { o: c.u, p: c.prev.u, k: V3, far: 1.2 }]), { o: m.ball.p, p: m.ball.prev, k: V3, far: 12 }],
  mine: ['flip', 'pop', 'smack', 'shoot', 'throw', 'pass', 'fake'],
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
