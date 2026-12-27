// The smallest useful MQTT client: join, listen to two topics, send. Only used to say hello.
const enc = new TextEncoder(), dec = new TextDecoder();
const str = (s) => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
const packet = (type, body) => { const l = []; let n = body.length; do { l.push((n & 127) | (n > 127 ? 128 : 0)); n >>= 7; } while (n); return new Uint8Array([type, ...l, ...body]); };

export class MqttDoor {
  constructor(url, app, id, on) { Object.assign(this, { url, app, id, on, shared: true, ready: false, wait: 1500, buf: new Uint8Array() }); this.open(); }
  open() {
    if (this.shut) return; let ws; try { ws = this.ws = new WebSocket(this.url, 'mqtt'); } catch { return; } ws.binaryType = 'arraybuffer'; this.buf = new Uint8Array();
    ws.onopen = () => ws.send(packet(0x10, [...str('MQTT'), 4, 2, 0, 40, ...str('rc' + Math.random().toString(36).slice(2, 14))]));
    ws.onmessage = (e) => { if (ws === this.ws && !this.shut) this.read(new Uint8Array(e.data)); };
    ws.onclose = () => { if (ws !== this.ws || this.shut) return; this.ready = false; clearInterval(this.beat); this.again = setTimeout(() => this.open(), this.wait); this.wait = Math.min(15000, this.wait * 2); };
  }
  read(add) {
    let b = new Uint8Array(this.buf.length + add.length); b.set(this.buf); b.set(add, this.buf.length);
    for (;;) {
      let n = 0, i = 1, k = 0, more = true; for (; i < b.length && i < 5; i++) { n |= (b[i] & 127) << (7 * k++); if (!(b[i] & 128)) { i++; more = false; break; } }
      if (more || b.length < i + n) break;
      const type = b[0] >> 4, body = b.slice(i, i + n); b = b.slice(i + n);
      if (type === 2 && body[1] === 0) this.ws.send(packet(0x82, [0, 1, ...str(`${this.app}/${this.id}`), 0]));
      else if (type === 9) { this.ready = true; this.wait = 1500; clearInterval(this.beat); this.beat = setInterval(() => this.ws.readyState === 1 && this.ws.send(new Uint8Array([0xc0, 0])), 25000); this.on.ready(this); }
      else if (type === 3) { const t = (body[0] << 8) | body[1]; try { const m = JSON.parse(dec.decode(body.slice(2 + t))); if (m.d && typeof m.from === 'string') this.on.say(m.d, m.from, this); } catch { /* not ours */ } }
    }
    this.buf = b;
  }
  wake(fresh) { if (fresh || !this.ws || this.ws.readyState > 1) { clearTimeout(this.again); this.wait = 1500; const old = this.ws; this.ready = false; this.open(); if (old !== this.ws) old?.close(); } }
  send(to, d) { if (this.ready && this.ws.readyState === 1) this.ws.send(packet(0x30, [...str(`${this.app}/${to}`), ...enc.encode(JSON.stringify({ from: this.id, d }))])); }
  close() { this.shut = true; clearInterval(this.beat); clearTimeout(this.again); this.ws?.close(); }
}
