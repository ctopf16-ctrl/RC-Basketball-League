// Several people in one match. The player who made the room runs the real match (the host). Everyone else
// (the guests) runs a copy that is ahead by the length of the connection, so their own car answers at once.
// Up to thirty times a second the host sends the state, with how many of each guest's steps it has used;
// a guest takes that state and drives the rest of its steps again on top. Small differences glide away.
// Somebody with no car (me: null) only watches. When somebody drops out, the computer drives their car until they are back.
import { pack, unpack, refs, deref, sane, saneEvent, ticking, diff, patch } from './state.js';

const TICK = 1 / 120;    // one step, as in every game's sim.js
const EVERY = [4, 6];    // host steps between states: 30 a second, or 20 with more than three people
const KEY = 180;         // host steps between whole states. The ones in between only say what changed
const SETTLE = 36;       // steps before a new whole state is counted on: by then everyone has it
const QUIET = 0.7;       // seconds without a word before the match waits
const AHEAD = 100;       // the most steps a guest may be ahead
const SLACK = 2;         // steps the host likes to keep in hand
const now = () => performance.now() / 1000;
const whole = (v) => Number.isSafeInteger(v) && v >= 0;

export class Sync {
  // me: your car's number, or null to watch. people: the cars with a person in them. patience: seconds of silence before the computer takes over.
  // game: { controls: { pack, open }, parts(m), mine: [event types you see at once] }. send(data, sure) goes to everyone
  constructor(m, { host, me = null, people, game, send, patience = Infinity }) {
    this.none = game.controls.pack(null);
    Object.assign(this, { m, host, me, people: [...people], game, send, patience, n: 0, heard: now(), sent: 0, last: this.none, far: people.map(() => this.none) }); // far: everyone's latest controls, in the order of `people`
    // host: one entry for each other person, with their steps waiting to be used. gone: cars the computer has taken over
    this.others = new Map(people.filter((c) => c !== me).map((c) => [c, this.seat()])); this.gone = new Set(); this.told = []; this.stated = -1; this.keys = []; this.need = true; this.every = EVERY[people.length > 3 ? 1 : 0];
    // guest: steps the host has not used yet, the newest state, events to show, and how far each thing is from where it was drawn
    this.mine = []; this.state = null; this.stateN = -1; this.held = false; this.show = []; this.once = {}; this.gap = game.parts(m).map((p) => p.k.map(() => 0));
  }
  seat() { return { queue: new Map(), used: 0, low: 99, far: this.none, heard: now(), deaf: 0 }; }
  get absent() { return this.host ? this.gone : new Set(this.people.filter((c) => this.m.cars[c].bot)); }
  get waiting() {
    const t = now(); if (!this.host) return t - this.heard > QUIET || this.held || this.mine.length >= AHEAD;
    for (const [c, p] of this.others) if (!this.gone.has(c) && t - p.heard > QUIET) return true; return false;
  }

  // start of a frame, before any steps
  begin(dt) {
    if (this.host) { if (this.patience < Infinity) for (const [c, p] of this.others) if (now() - p.heard > this.patience) this.lose(c); return; }
    const k = Math.exp(-11 * dt); for (const g of this.gap) for (let i = 0; i < g.length; i++) g[i] *= k;
    if (this.state) this.rewind();
    for (const e of this.show.splice(0)) this.m.events.push(deref(this.m, e));
  }

  step(input) {
    const { m, game, me } = this, all = [], from = m.events.length;
    if (this.host) {
      this.n++; if (me !== null) all[me] = game.controls.open(this.last = game.controls.pack(input)); // both sides use the numbers that travel, so they agree
      for (const [c, p] of this.others) if (!this.gone.has(c)) all[c] = game.controls.open(this.next(p)); m.step(all);
      for (let i = from; i < m.events.length; i++) this.told.push(refs(m, m.events[i]));
      if (this.n % this.every === 0) this.tell(); return;
    }
    if (me === null) { if (this.n - this.stateN > 30) return; this.n++; m.step(this.rest(all)); m.events.length = from; return; } // watching: carry on until the next news
    this.last = game.controls.pack(input); all[me] = game.controls.open(this.last); this.mine.push([++this.n, this.last]); m.step(this.rest(all));
    // what you do shows at once, everything else when the host says so
    for (const e of m.events.splice(from)) if (this.own(e) && !(this.n - this.once[e.type] < 30)) { this.once[e.type] = this.n; m.events.push(e); } // once, even if a correction makes it happen twice
  }
  rest(all) { this.people.forEach((c, i) => { if (c !== this.me) all[c] = this.game.controls.open(this.far[i]); }); return all; } // a guest's best guess at the others: they carry on as they were
  own(e) { return this.me !== null && e.car === this.m.cars[this.me] && this.game.mine.includes(e.type); }

  // end of a frame, whether or not there were steps
  flush() {
    const t = now();
    if (this.host) { if (this.told.length) this.send({ e: this.told.splice(0) }, true); if (t - this.sent > 0.1) this.tell(); return; }
    if (this.me === null || (!this.mine.length && t - this.sent < 0.1)) return; this.sent = t;
    const l = []; let p = ''; for (const [, a] of this.mine) { const s = String(a); if (s === p) l[l.length - 1][0]++; else l.push([1, a]); p = s; } // runs of the same controls
    this.send({ i: l, n: this.mine.length ? this.mine[0][0] : this.n + 1 });
  }

  // ── host ──
  tell() {
    const { n, m } = this, a = this.people.map((c) => this.others.get(c)?.used || 0), tree = { s: pack(m), f: this.people.map((c) => c === this.me ? this.last : this.others.get(c).far) }, still = n === this.stated && { h: 1 }; // h: the match is waiting
    this.sent = now(); this.stated = n; const ks = this.keys, first = this.need || !ks.length; if (ks.length > 1 && n - ks[1].n >= SETTLE) ks.shift();
    if (!first) { const k = ks[0]; this.send({ k: k.id, n, a, ...still, ...diff(k, tree, (n - k.n) * TICK) }, false); }
    if (first || n - ks[ks.length - 1].n >= KEY) {
      const id = this.kid = (this.kid || 0) + 1, t = this.was && n > this.was.n ? ticking(this.was.tree, tree, (n - this.was.n) * TICK) : { up: [], down: [] }, text = JSON.stringify(tree);
      this.send({ k: id, n, a, ...still, t: tree, ...t }, true); const key = { id, n, tree: JSON.parse(text), rate: rates(t) }; if (first) this.keys = [key]; else ks.push(key); this.need = false;
    }
    this.was = { n, tree };
  }
  fresh() { this.need = true; } // the next state is a whole one
  leave(c) { if (this.host && this.others.has(c)) { this.lose(c); this.others.get(c).deaf = now() + 0.5; } } // they are gone. Whatever was still on its way doesn't bring them back
  lose(c) { const p = this.others.get(c); if (this.gone.has(c)) return; this.gone.add(c); p.queue.clear(); p.far = this.none; this.m.hand(this.m.cars[c], true); }
  join(c) { if (!this.host || !this.others.has(c)) return; this.others.set(c, this.seat()); this.fresh(); } // they start again from step 1, and get their car with their first controls
  back(c, p) { // start from their newest step: the ones from before are too old to matter
    const from = Math.max(...p.queue.keys()) - SLACK; for (const k of [...p.queue.keys()]) if (k <= from) { p.far = p.queue.get(k); p.queue.delete(k); } if (from > p.used) p.used = from;
    p.low = 99; this.gone.delete(c); this.m.hand(this.m.cars[c], false);
  }
  next(p) { // a guest's controls for this step
    const take = () => { const a = p.queue.get(p.used + 1); if (!a) return false; p.queue.delete(++p.used); p.far = a; return true; };
    if (take()) p.low = Math.min(p.low, p.queue.size); else p.low = 0; // late: carry on with the last ones
    // a second of never needing the ones in hand: use one up, so nothing lags for no reason
    if (this.n % 60 === 0) { if (p.low > SLACK && p.low < 99) for (let i = Math.max(1, (p.low - SLACK) >> 2); i > 0; i--) { const a = p.queue.get(p.used + 1); if (a && this.game.controls.same(a, p.far)) take(); else break; } p.low = 99; }
    return p.far;
  }

  // host: `car` is the car of whoever sent it
  receive(d, car) {
    if (!d || typeof d !== 'object') return;
    if (this.host) {
      const p = this.others.get(car); if (!p || now() < p.deaf) return; p.heard = now(); if (!Array.isArray(d.i) || !whole(d.n)) return;
      let n = d.n; if (n > p.used + 1) { p.used = n - 1; p.queue.clear(); } // they won't send the ones before that again
      for (const r of d.i.slice(0, 2 * AHEAD)) { if (!Array.isArray(r) || !whole(r[0]) || !this.fair(r[1])) return; for (let i = 0; i < Math.min(r[0], 2 * AHEAD); i++, n++) if (n > p.used && n <= p.used + 2 * AHEAD && !p.queue.has(n)) p.queue.set(n, r[1]); }
      if (this.gone.has(car) && p.queue.size) this.back(car, p); return;
    }
    this.heard = now();
    if (Array.isArray(d.e)) for (const e of d.e.slice(0, 200)) if (saneEvent(this.m, e) && !(this.me !== null && e.car === '@' + this.me && this.game.mine.includes(e.type))) this.show.push(e); // you saw your own already
    if (!whole(d.n) || !Array.isArray(d.a) || !d.a.every(whole)) return;
    if (d.t) { if (!this.good(d.t)) return; this.keys.push({ id: d.k, n: d.n, tree: d.t, rate: rates(d) }); if (this.keys.length > 3) this.keys.shift(); }
    const key = this.keys.find((k) => k.id === d.k); if (!key || d.n < this.stateN || d.n < key.n) return; // the changes to a state that hasn't come yet, or old news
    this.stateN = d.n; this.state = { d, key }; this.held = !!d.h;
  }
  fair(a) { return Array.isArray(a) && a.length === this.none.length && a.every((v) => v === null || (Number.isFinite(v) && Math.abs(v) < 1e3)); }
  good(t) { return !!t && sane(this.m, t.s) && Array.isArray(t.f) && t.f.length === this.people.length && t.f.every((a) => this.fair(a)); }

  // ── guest ──
  rewind() {
    const { m, game, me } = this, { d, key } = this.state, t = d.t || patch(key, d, (d.n - key.n) * TICK); this.state = null; if (!d.t && !this.good(t)) return;
    const at = game.parts(m).map((p, j) => p.k.map((k, i) => p.o[k] + this.gap[j][i])), kept = m.events;
    m.events = []; unpack(m, t.s); this.far = t.f; const used = d.a[this.people.indexOf(me)] || 0; while (this.mine.length && this.mine[0][0] <= used) this.mine.shift();
    for (const p of game.parts(m)) for (const k of p.k) p.p[k] = p.o[k];
    if (me === null) { let on = Math.max(0, Math.min(12, this.n - d.n)); if (on > 6) on--; this.n = d.n + on; for (; on > 0; on--) m.step(this.rest([])); } // watching: news comes unevenly, so stay a little ahead of it
    else for (const [, a] of this.mine) { const all = this.rest([]); all[me] = game.controls.open(a); m.step(all); }
    m.events = kept;
    game.parts(m).forEach((p, j) => {
      const g = this.gap[j]; p.k.forEach((k, i) => { let x = at[j][i] - p.o[k]; if (p.turn) x = Math.atan2(Math.sin(x), Math.cos(x)); g[i] = x; });
      if (p.far && Math.hypot(...g) > p.far) g.fill(0); // that wasn't a drift, it went somewhere else
    });
  }
  // draw with the leftover differences added on
  draw(fn) {
    if (this.host) return fn();
    const ps = this.game.parts(this.m), was = ps.map((p) => p.k.map((k) => [p.o[k], p.p[k]]));
    ps.forEach((p, j) => p.k.forEach((k, i) => { p.o[k] += this.gap[j][i]; p.p[k] += this.gap[j][i]; }));
    try { fn(); } finally { ps.forEach((p, j) => p.k.forEach((k, i) => { [p.o[k], p.p[k]] = was[j][i]; })); }
  }
}
const rates = (t) => { const r = new Map(), add = (l, v) => { if (Array.isArray(l)) for (const i of l) if (whole(i)) r.set(i, v); }; add(t.up, 1); add(t.down, -1); return r; };
