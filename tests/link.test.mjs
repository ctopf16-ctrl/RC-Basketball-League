// The real PeerJS service hangs up on any message that is not in PeerJS's own shape. This stand-in does the same.
import test from 'node:test';
import assert from 'node:assert/strict';

async function fake(t) { // pretend sockets and connections, and a way to make people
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
  const all = [], make = (o) => { const p = { states: [], got: [], open: [], lost: [] }; p.link = new Link({ state: (s, id) => { p.states.push(s); if (p[s]) p[s].push(id); }, message: (m, id) => p.got.push({ ...m, from: id }) }, o); all.push(p); return p; };
  t.after(() => { for (const p of all) p.link.close(); Object.assign(globalThis, had); });
  return { make, refused, tries: () => n, until: async (f, ms = 3000) => { for (let i = 0; i < ms / 10 && !f(); i++) await new Promise((r) => setTimeout(r, 10)); return f(); } };
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('two browsers meet by code using only proper PeerJS messages, and with one seat a third hears the room is full', async (t) => {
  const { make, refused, tries, until } = await fake(t), a = make({ max: 1 }), b = make(), c = make();
  a.link.host('BCD'); assert.ok(await until(() => a.states.includes('waiting')));
  b.link.join('BCD'); assert.ok(await until(() => a.link.up && b.link.up), a.states + ' | ' + b.states); assert.deepEqual(a.link.ids, [b.link.id]);
  a.link.send({ t: 'hi', n: 1 }); b.link.send({ t: 'hi', n: 2 }, false); assert.ok(await until(() => a.got.length && b.got.length)); assert.equal(b.got[0].n, 1); assert.deepEqual(a.got[0], { t: 'hi', n: 2, from: b.link.id });
  c.link.join('BCD'); assert.ok(await until(() => c.states.includes('full')), String(c.states)); assert.ok(!c.states.includes('open')); assert.ok(a.link.up && b.link.up);
  const calls = tries(); b.link.leave({ t: 'bye' }); assert.ok(await until(() => a.got.some((m) => m.t === 'bye'))); a.link.drop(false, b.link.id); assert.ok(a.states.includes('lost')); await wait(250); assert.equal(tries(), calls, 'someone who left does not call again'); c.link.hold = 0; c.link.knock(); assert.ok(await until(() => c.link.up && a.link.up), String(c.states)); assert.deepEqual(refused, []);
});

test('five friends join at once, a sixth has to wait for a seat', async (t) => {
  const { make, refused, until } = await fake(t), h = make(), g = Array.from({ length: 5 }, () => make()), six = make();
  h.link.host('XYZ'); assert.ok(await until(() => h.states.includes('waiting'))); for (const p of g) p.link.join('XYZ');
  assert.ok(await until(() => h.link.ids.length === 5 && g.every((p) => p.link.up)), g.map((p) => p.states.join()).join(' | ')); assert.deepEqual([...h.open].sort(), g.map((p) => p.link.id).sort());
  h.link.send({ n: 1 }); h.link.send({ n: 2 }, true, g[3].link.id); h.link.send({ n: 3 }, false); g.forEach((p, i) => p.link.send({ i })); assert.ok(await until(() => h.got.length === 5 && g.every((p) => p.got.some((m) => m.n === 3))));
  g.forEach((p, i) => assert.deepEqual(p.got.map((m) => m.n), i === 3 ? [1, 2, 3] : [1, 3])); for (const m of h.got) assert.equal(m.from, g[m.i].link.id);
  six.link.join('XYZ'); assert.ok(await until(() => six.states.includes('full'))); assert.equal(h.link.ids.length, 5); assert.ok(g.every((p) => p.link.up && !p.lost.length));
  // one leaves, and the sixth takes the seat. The others notice nothing
  g[1].link.leave({ t: 'bye' }); assert.ok(await until(() => h.lost.length === 1)); assert.deepEqual(h.lost, [g[1].link.id]); six.link.hold = 0; six.link.knock(); assert.ok(await until(() => six.link.up && h.link.ids.includes(six.link.id)), String(six.states));
  assert.equal(h.link.ids.length, 5); assert.ok([0, 2, 3, 4].every((i) => g[i].link.up && !g[i].lost.length)); assert.deepEqual(refused, []);
});

test('a friend whose line drops comes back as the same person, without a word to the others', async (t) => {
  const { make, until } = await fake(t), h = make(), a = make(), b = make(); h.link.host('QRS'); await until(() => h.states.includes('waiting')); a.link.join('QRS'); b.link.join('QRS'); assert.ok(await until(() => h.link.ids.length === 2 && a.link.up && b.link.up));
  a.link.s.pc.close(); assert.ok(await until(() => h.lost.length && a.lost.length)); assert.deepEqual(h.lost, [a.link.id]); assert.ok(h.link.up && b.link.up);
  assert.ok(await until(() => h.open.length === 3 && a.link.up), String(a.states)); assert.equal(h.open[2], a.link.id); assert.equal(h.link.ids.length, 2); assert.equal(b.lost.length, 0);
  // the host drops one for good measure, then everybody
  h.link.drop(true, b.link.id); assert.deepEqual(h.link.ids, [a.link.id]); assert.equal(h.lost.length, 1); h.link.away(a.link.id, true); h.link.away('nobody', true); assert.ok(h.link.guests.get(a.link.id).away); h.link.drop(); assert.equal(h.link.up, false);
});

test('a call that never connects gives its seat back', async (t) => {
  const { make, until } = await fake(t), h = make({ max: 1 }), a = make(), b = make(); h.link.host('TVW'); await until(() => h.states.includes('waiting'));
  await h.link.mail('OFFER', { connectionId: 'dc_x', sdp: { type: 'offer', sdp: '1' } }, 'g-ghost', { post() {} }); assert.equal(h.link.guests.size, 1); assert.equal(h.link.up, false); a.link.join('TVW'); assert.ok(await until(() => a.states.includes('full')));
  h.link.guests.get('g-ghost').t -= 20000; h.link.check(); assert.equal(h.link.guests.size, 0); assert.ok(!h.states.includes('lost')); b.link.join('TVW'); assert.ok(await until(() => b.link.up && h.link.up));
});

test('over the spare service: friends knock at the same moment and each gets their own locked line', async (t) => {
  const { make, until } = await fake(t), h = make(), g = [make(), make(), make()], ends = new Map(); h.link.host('JKL'); await until(() => h.states.includes('waiting'));
  const door = (p) => ({ shared: true, ready: true, wake() {}, close() {}, send: (to, d) => { const q = ends.get(to); if (q) setTimeout(() => { q.link.busy = (q.link.busy || Promise.resolve()).then(() => q.link.hear(JSON.parse(JSON.stringify(d)), p.link.id, q.door)); }, 1); } });
  ends.set('room-JKL', h); h.door = door(h); for (const p of g) { p.link.join('JKL'); for (const d of p.link.doors) d.close(); p.link.p?.pc.close(); p.link.p = null; p.door = door(p); p.link.doors = [p.door]; ends.set(p.link.id, p); } for (const p of g) p.link.knock();
  assert.ok(await until(() => h.link.ids.length === 3 && g.every((p) => p.link.up)), g.map((p) => p.states.join()).join(' | ')); assert.ok(h.link.lines.every((s) => s.lock.key && !s.plain)); g.forEach((p, i) => p.link.send({ i })); assert.ok(await until(() => h.got.length === 3)); for (const m of h.got) assert.equal(m.from, g[m.i].link.id);
});
