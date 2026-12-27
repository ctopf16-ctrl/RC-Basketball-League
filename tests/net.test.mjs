import test from 'node:test';
import assert from 'node:assert/strict';
import { Match as Roof, STEP } from '../js/sim.js';
import { Match as Twin } from '../twinstick/js/sim.js';
import { Match as Box } from '../shoebox/js/sim.js';
import { pack, unpack, ROOFTOP, TWINSTICK, SHOEBOX } from '../net/state.js';
import { think as roofBrain } from '../js/bots.js';
import { person } from '../tools/person.mjs';
import { think as boxBrain } from '../shoebox/js/bots.js';
import { Sync } from '../net/sync.js';

const GAMES = [
  ['aim', Roof, { shot: 'aim' }, ROOFTOP], ['flip', Roof, { shot: 'flip' }, ROOFTOP], ['pop', Roof, { shot: 'pop' }, ROOFTOP],
  ['quick', Twin, { shot: 'flip' }, TWINSTICK], ['sling', Twin, { shot: 'aim' }, TWINSTICK], ['shoebox', Box, {}, SHOEBOX],
  ['blocks', Box, { rules: 'blocks' }, SHOEBOX], ['tow', Box, { rules: 'tow' }, SHOEBOX],
];
const wire = (o) => JSON.parse(JSON.stringify(o));
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

for (const [name, Match, o] of GAMES) test(`${name}: a match copied mid-play carries on the same way`, () => {
  let worst = 0, size = 0;
  for (let seed = 1; seed < 7; seed++) {
    const a = new Match({ size: 2, seed, allBots: true, ...o }), b = new Match({ size: 2, seed: 99, allBots: true, ...o });
    for (let i = 0; i < 120 * (5 + seed * 3); i++) a.step(); a.events = [];
    const text = JSON.stringify(pack(a)); size = Math.max(size, text.length); unpack(b, JSON.parse(text)); a.pathT = 0;
    assert.deepEqual(wire(pack(b)), wire(pack(a))); assert.ok(b.cars.every((c) => c !== a.cars[c.id])); assert.ok(!b.ball.holder || b.cars.includes(b.ball.holder));
    for (let i = 0; i < 36; i++) { a.step(); b.step(); } a.cars.forEach((c, i) => { worst = Math.max(worst, gap(c.p, b.cars[i].p)); });
  }
  console.log(`${name}: ${size} bytes for four cars, worst drift ${worst.toFixed(3)} after 0.3 s`); assert.ok(worst < 0.5, String(worst)); assert.ok(size < 12000);
});

// Two copies with a pretend connection between them, on a pretend clock.
function pair(Match, o, game, { lag = 0.06, jitter = 0.02, loss = 0.05, seed = 5, humans = [0, 1], size = 1 } = {}) {
  let t = 100, r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, real = performance.now; performance.now = () => t * 1000;
  const post = [], w = { cut: false, get t() { return t; } }; const sides = [0, 1].map((k) => {
    const m = new Match({ size, seed: k ? 0 : seed, humans, minutes: 2, ...o });
    return new Sync(m, { host: !k, me: humans[k], other: humans[1 - k], game, send: (d, sure) => { if (w.cut) return; if (!sure && rnd() < loss) return; post.push({ to: 1 - k, at: t + lag + rnd() * jitter, d: JSON.stringify(d), sure }); } });
  });
  const acc = [0, 0]; w.events = [[], []];
  const frame = (dt, inputs) => {
    t += dt; post.sort((a, b) => a.at - b.at); while (post.length && post[0].at <= t) { const p = post.shift(); sides[p.to].receive(JSON.parse(p.d)); }
    sides.forEach((s, k) => { s.begin(dt); acc[k] += dt; while (acc[k] >= STEP) { if (!s.waiting) s.step(inputs[k](s.m)); acc[k] -= STEP; } s.flush(); w.events[k].push(...s.m.events.splice(0)); });
  };
  return Object.assign(w, { host: sides[0], guest: sides[1], frame, end: () => { performance.now = real; } });
}
const roofGo = (k) => () => ({ steer: Math.sin(k + performance.now() / 700) * 0.8, throttle: 1, drift: false, left: Math.floor(performance.now() / 900) % 3 === 0, right: Math.floor(performance.now() / 900) % 3 === 0, aim: 0.5, bend: null });
const boxGo = (k) => () => ({ aim: { x: Math.cos(k * 3 + performance.now() / 800), z: Math.sin(k * 2 + performance.now() / 600) }, btn: Math.floor(performance.now() / 400) % 3 === 0 });

// two sticks: weave, and let go of one or both now and then. The controls count how often each was let go
const twinGo = (k) => () => { const t = performance.now() / 1000 + k * 0.4, n = Math.floor(t / 1.1), up = t % 1.1 < 0.8, dir = n % 4 === 3 ? -0.8 : 1, one = n % 3 === 0, l = up ? dir * (0.7 + 0.3 * Math.sin(t)) : 0, r = up || one ? dir : 0, c = n + (up ? 0 : 1), cr = c - Math.floor((c + 2) / 3); return { steer: 0, throttle: 0, twin: [l, r, dir, dir, c % 4, cr % 4] }; };

for (const [name, Match, o, game] of GAMES) {
  const go = game === SHOEBOX ? boxGo : game === TWINSTICK ? twinGo : roofGo;
  test(`${name}: both sides end up in the same match over a poor connection`, () => {
    const w = pair(Match, o, game, { lag: 0.08, jitter: 0.04, loss: 0.1 }); let off = 0, n = 0, ahead = 0;
    try {
      for (let i = 0; i < 60 * 40; i++) { w.frame(1 / 60, [go(0), go(1)]); if (i > 200) { n++; ahead += w.guest.mine.length * STEP; off += Math.hypot(...w.guest.gap[0]); } }
      const quiet = () => (game === SHOEBOX ? { aim: null, btn: false } : { steer: 0, throttle: 0, aim: 0.5, bend: null });
      for (let i = 0; i < 60 * 5; i++) w.frame(1 / 60, [quiet, quiet]);
      const [h, g] = [w.host.m, w.guest.m]; console.log(`${name}: score ${h.score}, guest ahead ${(ahead / n * 1000).toFixed(0)} ms, mean glide ${(off / n).toFixed(2)}`);
      assert.deepEqual(g.score, h.score); assert.equal(g.overtime, h.overtime); assert.ok(Math.abs(g.clock - h.clock) < 0.5); h.cars.forEach((c, i) => assert.ok(gap(c.p, g.cars[i].p) < 0.6, `car ${i}: ${gap(c.p, g.cars[i].p)}`));
      assert.ok(ahead / n < 0.32, 'the guest should not lag further and further behind'); // 80-120 ms each way, plus a little in hand
      const told = (k, type) => w.events[k].filter((e) => e.type === type).length; for (const type of ['go', 'basket', 'steal', 'overtime']) assert.equal(told(1, type), told(0, type), type);
      assert.ok(w.events[1].every((e) => !e.car || g.cars.includes(e.car)), 'events point at this side\'s cars');
    } finally { w.end(); }
  });
}
test('your own car answers on the very next step for both people', () => {
  const w = pair(Roof, { shot: 'aim' }, ROOFTOP, { lag: 0.15 }), still = () => ({ steer: 0, throttle: 0, aim: 0.5, bend: null }), gas = () => ({ ...still(), throttle: 1 });
  try { for (let i = 0; i < 60 * 4; i++) w.frame(1 / 60, [still, still]); const x = w.guest.m.cars[1].p.x; for (let i = 0; i < 8; i++) w.frame(1 / 60, [still, gas]); assert.ok(Math.abs(w.guest.m.cars[1].p.x - x) > 0.2); assert.ok(Math.abs(w.host.m.cars[1].p.x - x) < 0.05); } finally { w.end(); }
});
test('a dropped connection stops the match for both, and it picks up again', () => {
  const w = pair(Box, {}, SHOEBOX); const go = [boxGo(0), boxGo(1)];
  try {
    for (let i = 0; i < 300; i++) w.frame(1 / 60, go); w.cut = true; for (let i = 0; i < 70; i++) w.frame(1 / 60, go); assert.ok(w.host.waiting && w.guest.waiting);
    const c = w.host.m.clock; for (let i = 0; i < 120; i++) w.frame(1 / 60, go); assert.equal(w.host.m.clock, c);
    w.cut = false; for (let i = 0; i < 90; i++) w.frame(1 / 60, go); assert.ok(!w.host.waiting && !w.guest.waiting); assert.ok(w.host.m.clock < c);
  } finally { w.end(); }
});
for (const [name, Match, o, game] of GAMES) test(`${name}: two friends on one team against the computer`, () => {
  const w = pair(Match, o, game, { humans: [0, 1], size: 2 }), go = game === SHOEBOX ? boxGo : game === TWINSTICK ? twinGo : roofGo;
  try { for (let i = 0; i < 60 * 30; i++) w.frame(1 / 60, [go(0), go(1)]); assert.equal(w.host.m.cars.filter((c) => c.bot).length, 2); assert.ok(w.host.m.cars[0].team === 0 && w.host.m.cars[1].team === 0); assert.deepEqual(w.guest.m.score, w.host.m.score); } finally { w.end(); }
});

// real play: each side driven by a computer driver's brain, but through the same controls a person has
for (const [name, Match, o, game] of GAMES) test(`${name}: a real match online scores the same on both sides`, () => {
  const w = pair(Match, o, game, { lag: 0.05, jitter: 0.02, loss: 0.03, seed: 8 }), brain = [{ seed: 0.4 }, { seed: 0.6 }], think = game === SHOEBOX ? boxBrain : roofBrain;
  const hands = {}, thumbs = (k) => (m) => { const p = hands[k] ??= person(m, k, { seed: k + 3 }); return p.step(); }; // two sticks: the pretend person, as only a person has those
  const go = [0, 1].map((k) => game === TWINSTICK ? thumbs(k) : (m) => { const c = m.cars[k]; c.bot = brain[k]; const out = { ...think(m, c, STEP) }; c.bot = null; return { ...out, aim: game === SHOEBOX ? out.aim && { ...out.aim } : null }; });
  try {
    let snaps = 0; for (let i = 0; i < 60 * 150; i++) { const at = w.guest.m.cars[1].p, x = at.x, z = at.z, ph = w.guest.m.phase; w.frame(1 / 60, go); if (ph === 'play' && w.guest.m.phase === 'play' && Math.hypot(w.guest.m.cars[1].p.x - x, w.guest.m.cars[1].p.z - z) > 4) snaps++; }
    const quiet = () => (game === SHOEBOX ? { aim: null, btn: false } : { steer: 0, throttle: 0, aim: 0.5, bend: null }); for (let i = 0; i < 30; i++) w.frame(1 / 60, [quiet, quiet]); // the last messages are still on their way
    console.log(`${name}: ${w.host.m.score.join('-')}, ${w.host.m.phase}, guest pulled back ${snaps} times`); assert.ok(w.host.m.score[0] + w.host.m.score[1] > 0); assert.deepEqual(w.guest.m.score, w.host.m.score);
    for (const type of ['basket', 'steal', 'swat', 'over']) assert.equal(w.events[1].filter((e) => e.type === type).length, w.events[0].filter((e) => e.type === type).length, type);
    const shots = (k) => w.events[k].filter((e) => e.type === 'shoot').length; console.log(`shots seen: ${shots(0)} and ${shots(1)}`);
  } finally { w.end(); }
});

test('you see and hear each thing you do once', () => {
  const w = pair(Roof, { shot: 'aim' }, ROOFTOP, { lag: 0.05, jitter: 0.02, loss: 0.03 });
  try { for (let i = 0; i < 60 * 60; i++) w.frame(1 / 60, [roofGo(0), roofGo(1)]); const n = (k) => w.events[k].filter((e) => e.type === 'flip' && e.car.id === 1).length; console.log(`flips by the guest: ${n(0)} real, ${n(1)} seen`); assert.ok(n(0) > 10 && Math.abs(n(1) - n(0)) <= 2); } finally { w.end(); }
});
test('messages made to break a page are ignored', () => {
  const m = new Roof({ humans: [0, 1] }), g = new Roof({ humans: [0, 1] }), s = new Sync(m, { host: true, me: 0, other: 1, game: ROOFTOP, send() {} }), t = Date.now(); s.receive({ i: [[1e12, [0, 0, 0, 0, null]]], n: 1 }); assert.ok(Date.now() - t < 200 && s.queue.size <= 200);
  const bad = pack(m); bad.cars[0].team = 5; unpack(g, JSON.parse(JSON.stringify(bad).replace('{', '{"__proto__":{"bad":1},'))); assert.equal(g.bad, undefined); assert.ok(g instanceof Roof); assert.equal(g.cars[0].team, 0);
});

// The real PeerJS service hangs up on any message that is not in PeerJS's own shape. This stand-in does the same.
test('two browsers meet by code using only proper PeerJS messages, and a third hears the room is full', async (t) => {
  const { Link } = await import('../net/link.js'), socks = new Map(), pcs = new Map(), refused = [], later = (f) => setTimeout(f, 1); let n = 0;
  const proper = (m) => m.type === 'HEARTBEAT' || (m.dst && m.payload?.connectionId && (m.type === 'CANDIDATE' ? typeof m.payload.candidate?.candidate === 'string' : /^(OFFER|ANSWER)$/.test(m.type) && m.payload.sdp?.type === m.type.toLowerCase() && !!m.payload.sdp.sdp));
  class Sock { constructor(u) { this.readyState = 0; if (!u.includes('peerjs')) return; this.id = new URL(u).searchParams.get('id'); socks.set(this.id, this); later(() => { this.readyState = 1; this.onmessage({ data: '{"type":"OPEN"}' }); }); }
    send(d) { const m = JSON.parse(d); if (!proper(m)) { refused.push(d); return this.close(); } later(() => socks.get(m.dst)?.onmessage({ data: JSON.stringify({ ...m, src: this.id }) })); }
    close() { this.readyState = 3; later(() => this.onclose?.()); } }
  class Chan { constructor(label) { this.label = label; this.readyState = 'connecting'; this.bufferedAmount = 0; } send(d) { later(() => this.other.readyState === 'open' && this.other.onmessage?.({ data: d })); } close() { if (this.readyState === 'closed') return; this.readyState = 'closed'; later(() => { this.onclose?.(); this.other?.close(); }); } }
  class PC { constructor() { this.id = String(++n); pcs.set(this.id, this); this.chans = []; } createDataChannel(l) { const c = new Chan(l); this.chans.push(c); return c; }
    async createOffer() { return { type: 'offer', sdp: this.id }; } async createAnswer() { return { type: 'answer', sdp: this.id }; }
    async setLocalDescription(d) { this.localDescription = d; later(() => this.onicecandidate?.({ candidate: { candidate: 'candidate:' + this.id, sdpMid: '0' } })); }
    async setRemoteDescription(d) { this.remoteDescription = d; if (d.type !== 'answer') return; const host = pcs.get(d.sdp); for (const c of this.chans) { const o = new Chan(c.label); o.other = c; c.other = o; host.chans.push(o); c.readyState = o.readyState = 'open'; later(() => { host.ondatachannel({ channel: o }); o.onopen?.(); c.onopen?.(); }); } }
    async addIceCandidate(c) { assert.ok(this.remoteDescription && c.candidate); } close() { this.chans.forEach((c) => c.close()); } }
  const had = { WebSocket: globalThis.WebSocket, RTCPeerConnection: globalThis.RTCPeerConnection }; Object.assign(globalThis, { WebSocket: Sock, RTCPeerConnection: PC });
  const make = () => { const p = { states: [], got: [] }; p.link = new Link({ state: (s) => p.states.push(s), message: (m) => p.got.push(m) }); return p; }, until = async (f) => { for (let i = 0; i < 300 && !f(); i++) await new Promise((r) => setTimeout(r, 10)); return f(); };
  const a = make(), b = make(), c = make(); t.after(() => { for (const p of [a, b, c]) p.link.close(); Object.assign(globalThis, had); });
  a.link.host('BCD'); assert.ok(await until(() => a.states.includes('waiting')));
  b.link.join('BCD'); assert.ok(await until(() => a.link.up && b.link.up), a.states + ' | ' + b.states);
  a.link.send({ t: 'hi', n: 1 }); b.link.send({ t: 'hi', n: 2 }, false); assert.ok(await until(() => a.got.length && b.got.length)); assert.equal(b.got[0].n, 1); assert.equal(a.got[0].n, 2);
  c.link.join('BCD'); assert.ok(await until(() => c.states.includes('full')), String(c.states)); assert.ok(!c.states.includes('open')); assert.ok(a.link.up && b.link.up);
  const calls = n; b.link.leave({ t: 'bye' }); assert.ok(await until(() => a.got.some((m) => m.t === 'bye'))); a.link.drop(); assert.ok(a.states.includes('lost')); await new Promise((r) => setTimeout(r, 250)); assert.equal(n, calls, 'someone who left does not call again'); c.link.hold = 0; c.link.knock(); assert.ok(await until(() => c.link.up && a.link.up), String(c.states)); assert.deepEqual(refused, []);
});
