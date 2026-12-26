// Finds one friend by a three-letter code, then connects the two browsers straight to each other (WebRTC).
// The pages have no server of their own, so the first hello goes through a public message service: PeerJS,
// or an open MQTT service if that one is down. Only the hello goes that way; the match never does.
import { MqttDoor } from './mqtt.js';

const APP = 'rcbl1'; // change this when the messages change, so old and new pages never meet
export const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels, so a code never spells a word
export const newCode = () => [...crypto.getRandomValues(new Uint32Array(3))].map((n) => LETTERS[n % LETTERS.length]).join('');
export const cleanCode = (s) => String(s).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
const rid = () => [...crypto.getRandomValues(new Uint8Array(12))].map((n) => (n % 36).toString(36)).join('');
const turn = (at) => ({ urls: `turn:${at}.turn.peerjs.com:3478`, username: 'peerjs', credential: 'peerjsp' });
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }, turn('eu-0'), turn('us-0')] }; // the last two carry the match when a direct line is impossible

// The hello holds network addresses, so it is locked with a key only the two browsers share.
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))), un64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
class Lock {
  static async make() { const l = new Lock(); l.pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveKey']); l.pub = b64(await crypto.subtle.exportKey('raw', l.pair.publicKey)); return l; }
  async meet(pub) { const k = await crypto.subtle.importKey('raw', un64(pub), { name: 'ECDH', namedCurve: 'P-256' }, false, []); this.key = await crypto.subtle.deriveKey({ name: 'ECDH', public: k }, this.pair.privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
  async shut(o) { const iv = crypto.getRandomValues(new Uint8Array(12)); return b64(iv) + '.' + b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, new TextEncoder().encode(JSON.stringify(o)))); }
  async open(s) { const [iv, x] = s.split('.').map(un64); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, this.key, x))); }
}

// The PeerJS message service: you pick a name, others can write to that name.
class PeerDoor {
  constructor(id, on) { this.id = `${APP}-${id}`; this.on = on; this.token = rid(); this.ready = false; this.wait = 1000; this.open(); }
  open() {
    if (this.shut) return; let ws; try { ws = this.ws = new WebSocket(`wss://0.peerjs.com/peerjs?key=peerjs&id=${this.id}&token=${this.token}&version=1.5.4`); } catch { return; }
    ws.onmessage = (e) => {
      if (ws !== this.ws) return; let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.type === 'OPEN') { this.ready = true; this.wait = 1000; clearInterval(this.beat); this.beat = setInterval(() => ws.readyState === 1 && ws.send('{"type":"HEARTBEAT"}'), 5000); this.on.ready(this); }
      else if (m.type === 'ID-TAKEN') this.on.taken();
      else if (m.payload && m.src?.startsWith(APP + '-')) this.on.say(m.payload, m.src.slice(APP.length + 1), this);
    };
    ws.onclose = () => { if (ws !== this.ws || this.shut) return; this.ready = false; clearInterval(this.beat); this.again = setTimeout(() => this.open(), this.wait); this.wait = Math.min(8000, this.wait * 2); };
  }
  wake(fresh) { if (fresh || !this.ws || this.ws.readyState > 1) { clearTimeout(this.again); this.wait = 1000; const old = this.ws; this.ready = false; this.open(); if (old !== this.ws) old?.close(); } } // fresh: a phone can leave a dead line looking open
  send(to, d) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ type: 'CANDIDATE', dst: `${APP}-${to}`, payload: d })); }
  close() { this.shut = true; clearInterval(this.beat); clearTimeout(this.again); this.ws?.close(); }
}

// on: { state(name, extra), message(data) }. States: opening, waiting (host), taken (host), looking, found, trying (guest), full, open, lost.
export class Link {
  constructor(on) { this.on = on; this.doors = []; this.fails = 0; }
  host(code) { this.role = 'host'; this.code = code; this.id = 'room-' + code; this.start(); }
  join(code) { this.role = 'guest'; this.code = code; this.id = 'g-' + rid(); this.start(); this.knock(); this.timer = setInterval(() => this.knock(), 2500); }
  start() {
    this.on.state('opening'); this.began = Date.now(); this.me = rid(); // `me` tells two rooms with one code apart
    const on = { ready: (d) => { if (this.role === 'guest') this.knock(); else { if (d.shared) d.send(this.id, { k: 'who', me: this.me }); if (!this.up) this.on.state('waiting'); } }, taken: () => { if (this.role === 'host') { this.close(); this.on.state('taken'); } }, say: (m, from, d) => { this.busy = (this.busy || Promise.resolve()).then(() => this.dead || this.hear(m, from, d)).catch((e) => console.warn('hello', e)); } };
    this.doors = [new PeerDoor(this.id, on), ...['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'].map((u) => new MqttDoor(u, APP, this.id, on))];
    this.pulse = setInterval(() => this.check(), 1000);
  }
  get reachable() { return this.doors.some((d) => d.ready); }
  wake(long) { for (const d of this.doors) d.wake(long && !this.up); if (this.role === 'guest') this.knock(); } // back from another app

  async hear(m, from, door) {
    if (this.role === 'host') {
      if (m.k === 'who') { if (m.me !== this.me) door.send(this.id, { k: 'here', me: this.me, to: m.me }); return; }
      if (m.k === 'here') { if (m.to === this.me && !this.up && Date.now() - this.began < 6000) { this.close(); this.on.state('taken'); } return; }
      if (m.k === 'knock') {
        const s = this.s; if (s && s.id !== m.s && s.from !== from && (this.up || (s.pc && Date.now() - s.t < 12000))) return door.send(from, { k: 'full', s: m.s });
        if (s && s.id === m.s) { if (!s.pc) door.send(from, { k: 'come', s: s.id, pub: s.lock.pub }); return; }
        if (this.up) this.drop(); // they noticed the line was gone before we did
        const lock = await Lock.make(); await lock.meet(m.pub); this.end(); this.s = { id: m.s, from, lock, t: Date.now(), ice: [] }; return door.send(from, { k: 'come', s: m.s, pub: lock.pub });
      }
    }
    const s = this.s; if (!s || m.s !== s.id) return;
    if (this.role === 'guest') {
      if (m.k === 'full') return this.up || s.pc || this.on.state('full');
      if (m.k === 'come' && !s.pc) { await s.lock.meet(m.pub); s.door = door; s.from = from; s.t = Date.now(); this.on.state('found'); return this.call(); }
    }
    if (!m.x || !s.lock.key) return; const d = await s.lock.open(m.x);
    if (d.sdp) {
      if (this.role === 'host') { if (s.pc) return; s.door = door; this.line(); s.pc.ondatachannel = (e) => this.channel(e.channel); }
      else if (s.pc.remoteDescription) return;
      await s.pc.setRemoteDescription(d.sdp); s.set = true; for (const c of s.ice.splice(0)) await s.pc.addIceCandidate(c).catch(() => {});
      if (this.role === 'host') { await s.pc.setLocalDescription(await s.pc.createAnswer()); await this.whisper(s, { sdp: s.pc.localDescription }); }
    } else if (d.ice) { if (s.set) await s.pc.addIceCandidate(d.ice).catch(() => {}); else s.ice.push(d.ice); }
  }
  async whisper(s, d) { s.door.send(s.from, { k: 'x', s: s.id, x: await s.lock.shut(d) }); }

  // guest: ask until somebody answers
  async knock() {
    if (this.role !== 'guest' || this.dead || this.up || this.s?.pc || this.knocking) return;
    if (!this.s) { this.knocking = true; const lock = await Lock.make(); this.knocking = false; if (this.dead) return; this.s = { id: rid(), lock, t: Date.now(), ice: [] }; }
    for (const d of this.doors) if (d.ready) d.send('room-' + this.code, { k: 'knock', s: this.s.id, pub: this.s.lock.pub });
    if (this.reachable && !this.asked) { this.asked = true; this.on.state('looking'); }
  }
  line() {
    const s = this.s, pc = s.pc = new RTCPeerConnection(ICE);
    pc.onicecandidate = (e) => { if (e.candidate) this.whisper(s, { ice: e.candidate }).catch(() => {}); };
    pc.onconnectionstatechange = () => { if (s === this.s && pc.connectionState === 'failed') this.drop(); };
    return pc;
  }
  async call() {
    const s = this.s, pc = this.line(); this.channel(pc.createDataChannel('sure')); this.channel(pc.createDataChannel('fast', { ordered: false, maxRetransmits: 0 }));
    await pc.setLocalDescription(await pc.createOffer()); await this.whisper(s, { sdp: pc.localDescription });
  }
  channel(c) {
    const s = this.s; s[c.label] = c;
    c.onopen = () => { if (s === this.s && !this.up && s.sure?.readyState === 'open' && s.fast?.readyState === 'open') { this.up = true; this.fails = 0; this.heard = Date.now(); this.on.state('open'); } };
    c.onmessage = (e) => { if (s !== this.s) return; this.heard = Date.now(); let m; try { m = JSON.parse(e.data); } catch { return; } if (!this.up) c.onopen(); if (m.t === 'ping') this.send({ t: 'pong', at: m.at }); else if (m.t === 'pong') this.delay = performance.now() - m.at; else this.on.message(m); };
    c.onclose = () => { if (s === this.s && this.up) this.drop(); };
    if (c.readyState === 'open') c.onopen();
  }
  check() {
    const t = Date.now(); if (t - this.checked > 3000) this.heard = t; this.checked = t; // this page was asleep, so the silence says nothing
    if (this.up) { this.send({ t: 'ping', at: performance.now() }); if (Date.now() - this.heard > (this.away ? 90000 : 12000)) this.drop(); return; }
    if (this.s?.pc && Date.now() - this.s.t > 15000) this.drop(); // the two browsers met but could not connect
  }
  // sure: must arrive, in order. Otherwise a late one is worthless and may be lost.
  send(m, sure = true) { const c = sure ? this.s?.sure : this.s?.fast; if (this.up && c?.readyState === 'open' && (sure || c.bufferedAmount < 48000)) c.send(JSON.stringify(m)); }
  end() { const s = this.s; this.s = null; this.up = false; this.away = false; for (const c of [s?.sure, s?.fast, s?.pc]) try { c?.close(); } catch {} }
  drop(quiet) { // this line is gone. The room stays open, and a guest starts asking again
    const was = this.up; this.end(); if (this.dead) return; if (!was) this.fails++;
    if (was && !quiet) this.on.state('lost'); else if (this.role === 'guest') this.on.state('trying', this.fails); if (this.role === 'guest') this.knock();
  }
  close() { this.dead = true; clearInterval(this.timer); clearInterval(this.pulse); this.end(); for (const d of this.doors) d.close(); }
}
