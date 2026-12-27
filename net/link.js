// Finds friends by a three-letter code, then connects their browsers straight to the one who made the room (WebRTC).
// The pages have no server of their own, so the first hello goes through a public message service: PeerJS,
// or an open MQTT service if that one is down. Only the hello goes that way; the match never does.
import { MqttDoor } from './mqtt.js';

const APP = 'rcbl3'; // change this when the messages change, so old and new pages never meet
export const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels, so a code never spells a word
export const newCode = () => [...crypto.getRandomValues(new Uint32Array(3))].map((n) => LETTERS[n % LETTERS.length]).join('');
export const cleanCode = (s) => String(s).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
const rid = () => [...crypto.getRandomValues(new Uint8Array(12))].map((n) => (n % 36).toString(36)).join('');
const turn = (at) => ({ urls: `turn:${at}.turn.peerjs.com:3478`, username: 'peerjs', credential: 'peerjsp' });
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }, turn('eu-0'), turn('us-0')] }; // the last two carry the match when a direct line is impossible

// Anyone can listen on the open MQTT services, so there the hello is locked with a key only the two browsers share.
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))), un64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
class Lock {
  static async make() { const l = new Lock(); l.pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveKey']); l.pub = b64(await crypto.subtle.exportKey('raw', l.pair.publicKey)); return l; }
  async meet(pub) { const k = await crypto.subtle.importKey('raw', un64(pub), { name: 'ECDH', namedCurve: 'P-256' }, false, []); this.key = await crypto.subtle.deriveKey({ name: 'ECDH', public: k }, this.pair.privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
  async shut(o) { const iv = crypto.getRandomValues(new Uint8Array(12)); return b64(iv) + '.' + b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, new TextEncoder().encode(JSON.stringify(o)))); }
  async open(s) { const [iv, x] = s.split('.').map(un64); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, this.key, x))); }
}

// The PeerJS message service: you pick a name, others can write to that name. It only passes on PeerJS's own
// messages (OFFER, ANSWER, CANDIDATE, in PeerJS's shape) and hangs up on anyone who sends something else.
class PeerDoor {
  constructor(id, on) { this.id = `${APP}-${id}`; this.on = on; this.token = rid(); this.ready = false; this.wait = 1000; this.open(); }
  open() {
    if (this.shut) return; let ws; try { ws = this.ws = new WebSocket(`wss://0.peerjs.com/peerjs?key=peerjs&id=${this.id}&token=${this.token}&version=1.5.4`); } catch { return; }
    ws.onmessage = (e) => {
      if (ws !== this.ws || this.shut) return; let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.type === 'OPEN') { this.ready = true; this.wait = 1000; clearInterval(this.beat); this.beat = setInterval(() => ws.readyState === 1 && ws.send('{"type":"HEARTBEAT"}'), 5000); this.on.ready(this); }
      else if (m.type === 'ID-TAKEN') this.on.taken();
      else if (m.payload?.connectionId && m.src?.startsWith(APP + '-')) this.on.mail(m.type, m.payload, m.src.slice(APP.length + 1), this);
    };
    ws.onclose = () => { if (ws !== this.ws || this.shut) return; this.ready = false; clearInterval(this.beat); this.again = setTimeout(() => this.open(), this.wait); this.wait = Math.min(8000, this.wait * 2); };
  }
  wake(fresh) { if (fresh || !this.ws || this.ws.readyState > 1) { clearTimeout(this.again); this.wait = 1000; const old = this.ws; this.ready = false; this.open(); if (old !== this.ws) old?.close(); } } // fresh: a phone can leave a dead line looking open
  post(to, id, d) {
    const about = { type: 'data', connectionId: id }, offer = d.sdp?.type === 'offer';
    const m = d.sdp ? { type: offer ? 'OFFER' : 'ANSWER', payload: { sdp: { type: d.sdp.type, sdp: d.sdp.sdp }, ...about, ...(offer && { label: id, reliable: true, serialization: 'json' }) } } : { type: 'CANDIDATE', payload: { candidate: d.ice, ...about } };
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ ...m, dst: `${APP}-${to}` }));
  }
  close() { this.shut = true; clearInterval(this.beat); clearTimeout(this.again); this.ws?.close(); }
}

// A star: the host has a line to each guest (up to `max`), and guests only talk to the host.
// on: { state(name, extra), message(data, id) }. States: opening, waiting (host), taken (host), looking, found, trying (guest), full, open, lost.
// For the host, open, lost and message come with the guest's id. It stays the same when they drop out and come back.
export class Link {
  constructor(on, { max = 5 } = {}) { this.on = on; this.max = max; this.doors = []; this.fails = 0; this.hold = 0; this.guests = new Map(); this.extras = new Set(); } // guests: id -> their line. extras: lines only there to say "full"
  host(code) { this.role = 'host'; this.code = code; this.id = 'room-' + code; this.start(); }
  join(code) { this.role = 'guest'; this.code = code; this.id = 'g-' + rid(); this.start(); this.knock(); this.timer = setInterval(() => this.knock(), 2500); }
  start() {
    this.on.state('opening'); this.began = Date.now(); this.me = rid(); // `me` tells two rooms with one code apart
    const next = (f) => { this.busy = (this.busy || Promise.resolve()).then(() => this.dead || f()).catch((e) => console.warn('hello', e)); }; // one at a time
    const on = { ready: (d) => { if (this.role === 'guest') this.knock(); else { if (d.shared) d.send(this.id, { k: 'who', me: this.me }); if (!this.up) this.on.state('waiting'); } }, taken: () => { if (this.role === 'host') { this.close(); this.on.state('taken'); } }, say: (...a) => next(() => this.hear(...a)), mail: (...a) => next(() => this.mail(...a)) };
    this.doors = [new PeerDoor(this.id, on), ...['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'].map((u) => new MqttDoor(u, APP, this.id, on))];
    this.pulse = setInterval(() => this.check(), 1000);
  }
  get reachable() { return this.doors.some((d) => d.ready); }
  get lines() { return this.role === 'host' ? [...this.guests.values()] : this.s ? [this.s] : []; }
  get up() { return this.lines.some((s) => s.up); }
  get ids() { return [...this.guests.values()].filter((s) => s.up).map((s) => s.from); }
  has(s) { return this.role === 'host' ? this.guests.get(s.from) === s : s === this.s; }
  away(id, v) { const s = this.role === 'host' ? this.guests.get(id) : this.s; if (s) s.away = !!v; } // they are in another app: be patient with the silence
  wake(long) { for (const d of this.doors) d.wake(long && (this.role === 'host' || !this.up)); if (this.role === 'guest') this.knock(); } // back from another app

  // host: may this newcomer have a seat? The same friend can call through two services at once: the first call counts
  seat(from) {
    const young = (s) => Date.now() - s.t < 12000, s = this.guests.get(from); if (s) return young(s) ? 'wait' : 'free';
    if (this.guests.size < this.max) return 'free';
    const stale = this.lines.find((g) => !g.up && !young(g)); if (!stale) return 'full'; this.drop(true, stale.from); return 'free'; // somebody who said hello and went quiet
  }
  sit(s) { if (this.guests.has(s.from)) this.drop(false, s.from); this.guests.set(s.from, s); return s; } // an old line of theirs: they noticed it was gone before we did

  // PeerJS: the guest's offer is the hello
  async mail(type, m, from, door) {
    const id = m.connectionId, host = this.role === 'host';
    if (type === 'CANDIDATE') { const s = (host ? [this.guests.get(from), ...this.extras] : [this.s, this.p]).find((x) => x?.id === id && x.from === from); if (s?.set) await s.pc.addIceCandidate(m.candidate).catch(() => {}); else if (s?.ice.length < 99) s.ice.push(m.candidate); return; }
    if (type === 'OFFER' && host) {
      const old = this.guests.get(from); if (old?.id === id) { if (!old.up && old.pc?.localDescription) door.post(from, id, { sdp: old.pc.localDescription }); return; }
      const seat = this.seat(from); if (seat === 'wait' || [...this.extras].some((x) => x.id === id)) return;
      const s = { id, from, door, plain: true, t: Date.now(), ice: [] };
      if (seat === 'full') {
        if (this.extras.size > 3) this.unextra([...this.extras][0]); this.extras.add(s); setTimeout(() => this.unextra(s), 20000);
        this.line(s).ondatachannel = ({ channel: c }) => { if (c.label !== 'sure') return; const say = () => { c.send('{"t":"full"}'); setTimeout(() => this.unextra(s), 3000); }; if (c.readyState === 'open') say(); else c.onopen = say; };
      } else this.line(this.sit(s)).ondatachannel = (e) => this.channel(e.channel, s);
      return this.answer(s, m.sdp);
    }
    if (type === 'ANSWER' && !host && this.p?.id === id && !this.s?.pc) { const s = this.s = this.p; this.p = null; s.t = Date.now(); if (!this.hold) this.on.state('found'); return this.take(s, m.sdp); }
  }
  unextra(s) { this.extras.delete(s); s.pc?.close(); }
  async take(s, sdp) { await s.pc.setRemoteDescription(sdp); s.set = true; for (const c of s.ice.splice(0)) await s.pc.addIceCandidate(c).catch(() => {}); }
  async answer(s, sdp) { try { await this.take(s, sdp); await s.pc.setLocalDescription(await s.pc.createAnswer()); await this.tell(s, { sdp: s.pc.localDescription }); } catch (e) { if (this.has(s) && !s.up) this.drop(true, s.from); throw e; } }
  async offer(door) { // the same offer again and again, now with every address found so far, until the host is there
    if (Date.now() < this.hold) return; let s = this.p;
    if (!s || Date.now() - s.t > 45000) { s?.pc.close(); s = this.p = { id: 'dc_' + rid(), from: 'room-' + this.code, door, plain: true, t: Date.now(), ice: [] }; await this.dial(s).catch(() => {}); }
    if (s === this.p && s.pc.localDescription) door.post(s.from, s.id, { sdp: s.pc.localDescription });
  }

  async hear(m, from, door) {
    const host = this.role === 'host';
    if (host) {
      if (m.k === 'who') { if (m.me !== this.me) door.send(this.id, { k: 'here', me: this.me, to: m.me }); return; }
      if (m.k === 'here') { if (m.to === this.me && !this.up && Date.now() - this.began < 6000) { this.close(); this.on.state('taken'); } return; }
      if (m.k === 'knock') {
        const old = this.guests.get(from); if (old && old.id === m.s) { if (!old.pc) door.send(from, { k: 'come', s: old.id, pub: old.lock.pub }); return; }
        const seat = this.seat(from); if (seat !== 'free') return seat === 'full' && door.send(from, { k: 'full', s: m.s });
        const lock = await Lock.make(); await lock.meet(m.pub); this.sit({ id: m.s, from, lock, t: Date.now(), ice: [] }); return door.send(from, { k: 'come', s: m.s, pub: lock.pub });
      }
    }
    const s = host ? this.guests.get(from) : this.s; if (!s || m.s !== s.id) return;
    if (!host) {
      if (m.k === 'full') return s.up || s.pc || this.on.state('full');
      if (m.k === 'come' && !s.pc) { this.p?.pc.close(); this.p = null; await s.lock.meet(m.pub); s.door = door; s.from = from; s.t = Date.now(); this.on.state('found'); return this.call(); }
    }
    if (!m.x || !s.lock?.key) return; const d = await s.lock.open(m.x);
    if (d.sdp) {
      if (host) { if (s.pc) return; s.door = door; s.t = Date.now(); this.line(s).ondatachannel = (e) => this.channel(e.channel, s); return this.answer(s, d.sdp); }
      if (!s.pc.remoteDescription) await this.take(s, d.sdp);
    } else if (d.ice) { if (s.set) await s.pc.addIceCandidate(d.ice).catch(() => {}); else if (s.ice.length < 99) s.ice.push(d.ice); }
  }
  async tell(s, d) { if (s.plain) s.door.post(s.from, s.id, d); else s.door.send(s.from, { k: 'x', s: s.id, x: await s.lock.shut(d) }); }

  // guest: ask until somebody answers
  async knock() {
    if (this.role !== 'guest' || this.dead || this.left || this.up || this.s?.pc || this.knocking) return;
    if (!this.s) { this.knocking = true; const lock = await Lock.make(); this.knocking = false; if (this.dead || this.s) return; this.s = { id: rid(), lock, t: Date.now(), ice: [] }; }
    for (const d of this.doors) if (d.ready && !d.shared) await this.offer(d); else if (d.ready && this.s && !this.s.pc) d.send('room-' + this.code, { k: 'knock', s: this.s.id, pub: this.s.lock.pub });
    if (this.reachable && !this.asked) { this.asked = true; this.on.state('looking'); }
  }
  line(s) {
    const pc = s.pc = new RTCPeerConnection(ICE);
    pc.onicecandidate = (e) => { if (e.candidate) this.tell(s, { ice: e.candidate }).catch(() => {}); };
    pc.onconnectionstatechange = () => { if (this.has(s) && pc.connectionState === 'failed') this.drop(false, s.from); };
    return pc;
  }
  async dial(s) { const pc = this.line(s); this.channel(pc.createDataChannel('sure'), s); this.channel(pc.createDataChannel('fast', { ordered: false, maxRetransmits: 0 }), s); await pc.setLocalDescription(await pc.createOffer()); }
  async call() { const s = this.s; await this.dial(s); await this.tell(s, { sdp: s.pc.localDescription }); }
  // a line counts as open once both channels are, and the host has said "in" and not "full"
  channel(c, s) {
    const host = this.role === 'host', id = host ? s.from : undefined; s[c.label] = c;
    c.onopen = () => { if (this.has(s) && !s.up && (host || s.in) && s.sure?.readyState === 'open' && s.fast?.readyState === 'open') { s.up = true; this.fails = 0; s.heard = Date.now(); if (host) this.put(s, '{"t":"in"}'); this.on.state('open', id); for (const m of s.early?.splice(0) || []) this.on.message(m, id); } };
    c.onmessage = (e) => {
      if (!this.has(s)) return; s.heard = Date.now(); let m; try { m = JSON.parse(e.data); } catch { return; } if (!m || typeof m !== 'object') return;
      if (!host && m.t === 'full' && !s.in) { this.end(); this.hold = Date.now() + 6000; return this.on.state('full'); }
      s.in = true; if (!s.up) c.onopen(); if (m.t === 'in') return; if (!s.up) { if ((s.early ||= []).length < 99) s.early.push(m); return; }
      if (m.t === 'ping') this.put(s, JSON.stringify({ t: 'pong', at: m.at })); else if (m.t === 'pong') s.delay = this.delay = performance.now() - m.at; else this.on.message(m, id);
    };
    c.onclose = () => { if (this.has(s) && s.up) this.drop(false, s.from); };
    if (c.readyState === 'open') c.onopen();
  }
  check() {
    const t = Date.now(), slept = t - this.checked > 3000; this.checked = t;
    for (const s of this.lines) {
      if (slept) s.heard = t; // this page was asleep, so the silence says nothing
      if (s.up) { this.put(s, JSON.stringify({ t: 'ping', at: performance.now() })); if (t - s.heard > (s.away ? 90000 : 12000)) this.drop(false, s.from); }
      else if ((s.pc || this.role === 'host') && t - s.t > 15000) this.drop(false, s.from); // the two browsers met but could not connect: the seat is free again
    }
  }
  put(s, text, sure = true) { const c = sure ? s.sure : s.fast; if (s.up && c?.readyState === 'open' && (sure || c.bufferedAmount < 48000)) try { c.send(text); } catch { /* it closed just now */ } }
  // sure: must arrive, in order. Otherwise a late one is worthless and may be lost. The host writes to everyone, or only to the guest `to`
  send(m, sure = true, to) { const text = JSON.stringify(m); for (const s of this.lines) if (to === undefined || s.from === to) this.put(s, text, sure); }
  shut(s) { if (s) { s.up = false; for (const c of [s.sure, s.fast, s.pc]) try { c?.close(); } catch {} } }
  end() { const all = [...this.guests.values(), this.s, this.p]; this.guests.clear(); this.s = this.p = null; all.forEach((s) => this.shut(s)); }
  // a line is gone. The room stays open, and a guest starts asking again. The host drops one guest, or without an id all of them
  drop(quiet, id) {
    if (this.role === 'host') { for (const s of id === undefined ? this.lines : [this.guests.get(id)]) if (s) { const was = s.up; this.guests.delete(s.from); this.shut(s); if (this.dead) continue; if (!was) this.fails++; else if (!quiet) this.on.state('lost', s.from); } return; }
    const was = this.up; this.end(); if (this.dead) return; if (!was) this.fails++;
    if (was && !quiet) this.on.state('lost'); else this.on.state('trying', this.fails); this.knock();
  }
  // a goodbye needs a moment to get out. Leaving is silent here, and a guest who left does not ask to come back
  leave(m) { this.send(m); this.left = true; this.on = { state() {}, message() {} }; setTimeout(() => this.close(), 150); }
  close() { this.dead = true; clearInterval(this.timer); clearInterval(this.pulse); this.end(); for (const s of this.extras) this.unextra(s); for (const d of this.doors) d.close(); }
}
