// Two people in one match. The player who made the room runs the real match (the host). The other
// one (the guest) runs a copy that is ahead by the length of the connection, so their own car answers at once.
// Thirty times a second the host sends the whole state, with how many of the guest's steps it has used;
// the guest takes that state and drives the rest of its steps again on top. Small differences glide away.
import { pack, unpack, refs, deref } from './state.js';

const EVERY = 4;         // host steps between states (120 a second, so 30 states a second)
const QUIET = 0.7;       // seconds without a word before the match waits
const AHEAD = 100;       // the most steps a guest may be ahead
const SLACK = 2;         // steps the host likes to keep in hand
const now = () => performance.now() / 1000;

export class Sync {
  // me, other: car numbers. game: { controls: { pack, open }, parts(m), mine: [event types you see at once] }. send(data, sure)
  constructor(m, { host, me, other, game, send }) {
    Object.assign(this, { m, host, me, other, game, send, n: 0, heard: now(), sent: 0, far: game.controls.pack(null), last: game.controls.pack(null) });
    // host: the guest's steps waiting to be used
    this.queue = new Map(); this.used = 0; this.low = 99; this.told = []; this.stated = -1;
    // guest: steps the host has not used yet, the newest state, events to show, and how far each thing is from where it was drawn
    this.mine = []; this.state = null; this.stateN = -1; this.show = []; this.once = {}; this.gap = game.parts(m).map((p) => p.k.map(() => 0));
  }
  get waiting() { return now() - this.heard > QUIET || (!this.host && this.mine.length >= AHEAD); }

  // start of a frame, before any steps
  begin(dt) {
    if (this.host) return;
    const k = Math.exp(-11 * dt); for (const g of this.gap) for (let i = 0; i < g.length; i++) g[i] *= k;
    if (this.state) this.rewind();
    for (const e of this.show.splice(0)) this.m.events.push(deref(this.m, e));
  }

  step(input) {
    const { m, game } = this, all = [], from = m.events.length; this.last = game.controls.pack(input);
    all[this.me] = game.controls.open(this.last); this.n++; // both sides use the numbers that travel, so they agree
    if (this.host) {
      all[this.other] = game.controls.open(this.next()); m.step(all);
      for (let i = from; i < m.events.length; i++) this.told.push(refs(m, m.events[i]));
      if (this.n % EVERY === 0) this.tell();
    } else {
      this.mine.push([this.n, this.last]); all[this.other] = game.controls.open(this.far); m.step(all);
      // what you do shows at once, everything else when the host says so
      for (const e of m.events.splice(from)) if (this.own(e) && !(this.n - this.once[e.type] < 30)) { this.once[e.type] = this.n; m.events.push(e); } // once, even if a correction makes it happen twice
    }
  }
  own(e) { return e.car === this.m.cars[this.me] && this.game.mine.includes(e.type); }

  // end of a frame, whether or not there were steps
  flush() {
    const t = now();
    if (this.host) { if (this.told.length) this.send({ e: this.told.splice(0) }, true); if (t - this.sent > 0.1) this.tell(); return; }
    if (!this.mine.length && t - this.sent < 0.1) return; this.sent = t;
    const l = []; let p = ''; for (const [, a] of this.mine) { const s = String(a); if (s === p) l[l.length - 1][0]++; else l.push([1, a]); p = s; } // runs of the same controls
    this.send({ i: l, n: this.mine.length ? this.mine[0][0] : this.n + 1 });
  }

  // ── host ──
  tell() { this.sent = now(); this.send({ s: pack(this.m), n: this.n, a: this.used, f: this.last }); }
  next() { // the guest's controls for this step
    const take = () => { const a = this.queue.get(this.used + 1); if (!a) return false; this.queue.delete(++this.used); this.far = a; return true; };
    if (take()) this.low = Math.min(this.low, this.queue.size); else this.low = 0; // late: carry on with the last ones
    // a second of never needing the ones in hand: use one up, so nothing lags for no reason
    if (this.n % 60 === 0) { if (this.low > SLACK && this.low < 99) for (let i = Math.max(1, (this.low - SLACK) >> 2); i > 0; i--) { const a = this.queue.get(this.used + 1); if (a && this.game.controls.same(a, this.far)) take(); else break; } this.low = 99; }
    return this.far;
  }

  receive(d) {
    this.heard = now();
    if (Array.isArray(d.e) && !this.host) this.show.push(...d.e.filter((e) => !(e.car === '@' + this.me && this.game.mine.includes(e.type)))); // you saw your own already
    if (this.host && d.i) { let n = d.n; for (const [c, a] of d.i) for (let i = 0; i < Math.min(c, 2 * AHEAD); i++, n++) if (n > this.used && n <= this.used + 2 * AHEAD && !this.queue.has(n)) this.queue.set(n, a); }
    if (!this.host && d.s && d.n >= this.stateN) { this.stateN = d.n; this.state = d; }
  }

  // ── guest ──
  rewind() {
    const { m, game } = this, d = this.state, at = game.parts(m).map((p, j) => p.k.map((k, i) => p.o[k] + this.gap[j][i])), kept = m.events; this.state = null;
    m.events = []; unpack(m, d.s); this.far = d.f; while (this.mine.length && this.mine[0][0] <= d.a) this.mine.shift();
    for (const p of game.parts(m)) for (const k of p.k) p.p[k] = p.o[k];
    const all = []; all[this.other] = game.controls.open(this.far); for (const [, a] of this.mine) { all[this.me] = game.controls.open(a); m.step(all); }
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
