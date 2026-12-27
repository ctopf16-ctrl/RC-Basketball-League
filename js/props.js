// What the dunk games put on the court: the ramps, the rim that lights up when you can slam it, and the ring that goes out from a slam.
import * as T from '../vendor/three.min.js';
import { HOOP, RAMPS, TEAMS } from './config.js';
import { ramps, rise } from './dunk.js';

const { sin, cos, max, min, exp, PI } = Math, GOLD = 0xffc21a;
const boards = (k) => { // plywood by day, painted steel at night
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d'); g.fillStyle = k.ply || '#c98f52'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { g.fillStyle = i % 2 ? 'rgba(60,30,10,.07)' : 'rgba(255,235,200,.07)'; g.fillRect(0, Math.random() * 256, 256, 1 + Math.random() * 2); }
  g.fillStyle = 'rgba(30,15,5,.4)'; g.fillRect(0, 0, 256, 3); g.fillRect(0, 0, 3, 256); for (const x of [14, 242]) for (const y of [14, 128, 242]) { g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t;
};
// a sheet that lies on a ramp. at: list of [u, w] rows, all as long
const sheet = (r, rows, lift = 0) => {
  const pos = [], uv = [], idx = [], n = rows[0].length;
  rows.forEach((row, i) => row.forEach(([u, w], j) => { pos.push(r.x + u * r.dx - w * r.dz, max(rise(r, u, w), 0) + lift, r.z + u * r.dz + w * r.dx); uv.push(w / 6, u / 6); if (i && j) { const a = i * n + j; idx.push(a, a - n, a - 1, a - 1, a - n, a - n - 1); } }));
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
};
const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);

export class Props {
  constructor(stage, k, night) {
    Object.assign(this, { stage, hot: night ? 2.2 : 1, on: 0, shock: 9 }); const s = stage.scene; this.arrows = [[], []];
    const ring = this.ring = new T.Mesh(new T.RingGeometry(0.92, 1, 56).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, toneMapped: false, blending: T.AdditiveBlending })); ring.visible = false; s.add(ring);
    this.rims = stage.rims.map((r) => ({ m: r.material, was: r.material.emissive.clone() })); this.gold = new T.Color(GOLD).multiplyScalar(this.hot * 1.4);
    if (!k.ramps) return;
    const m = new T.MeshStandardMaterial({ map: boards(k), roughness: 0.7, side: T.DoubleSide, envMapIntensity: 0.4 });
    for (const r of ramps) {
      const W = r.wide / 2, us = [...span(-r.long, 0, 14), ...span(0, r.down, 5).slice(1)], ws = [...span(-W - RAMPS.skirt, -W, 3), ...span(-W, W, 4).slice(1), ...span(W, W + RAMPS.skirt, 3).slice(1)];
      const top = new T.Mesh(sheet(r, us.map((u) => ws.map((w) => [u, w])), 0.02), m); top.castShadow = top.receiveShadow = true; s.add(top);
      const c = new T.Color(TEAMS[r.end].color).multiplyScalar(this.hot), line = new T.MeshBasicMaterial({ color: c, side: T.DoubleSide, toneMapped: false }), lay = (rows, mat) => s.add(new T.Mesh(sheet(r, rows, 0.09), mat));
      lay([-0.55, 0].map((u) => ws.map((w) => [u, w])), line); for (const q of [-1, 1]) lay(span(-r.long, 0, 12).map((u) => [[u, q * (W - 0.35)], [u, q * W]]), line); // the edge you fly off, and both sides
      for (let i = 0; i < 4; i++) { // arrows that run up it
        const u0 = -r.long + 1.6 + i * (r.long - 3.4) / 3.4, q = this.arrows[r.end][i] ||= new T.MeshBasicMaterial({ color: c.clone(), side: T.DoubleSide, transparent: true, toneMapped: false }); q.userData.c = c;
        const w = min(3.4, W - 1.4); lay(span(-w, w, 12).map((x) => { const u = u0 - Math.abs(x) * 0.55 + 1; return [[u, x], [u + 0.95, x]]; }), q);
      }
    }
  }
  // ready: a press now would slam it. go: the ramp you are about to go up, when that gets you to the rim
  step(t, m, me, ready, go) {
    this.t = t; this.arrows.forEach((l, end) => l.forEach((q, i) => { const p = (t * 1.6 - i / 4) % 1, on = go && go.end === end; q.opacity = 0.35 + 0.65 * exp(-((p + 1) % 1) * 3); q.color.copy(on ? this.gold : q.userData.c); }));
    this.on += ((ready ? 1 : 0) - this.on) * 0.3; const r = this.rims[me.team]; if (r) r.m.emissive.copy(r.was).lerp(this.gold, this.on * (0.75 + 0.25 * sin(t * 26)));
    const dt = min(0.05, max(0, t - (this.last ?? t))); this.last = t; this.shock += dt; const k = this.shock / 0.55, o = this.ring; o.visible = k < 1; if (o.visible) { o.scale.setScalar(5 + 9 * (1 - (1 - k) ** 3)); o.material.opacity = (1 - k) ** 1.5 * 0.7; }
  }
  event(e, S) {
    const c = e.car, col = c && TEAMS[c.team].color, puff = (n, k) => { for (let i = 0; i < n; i++) { const a = i / n * 2 * PI; S.add(c.p.x + cos(a) * 1.6, max(0.2, c.p.y - 0.8), c.p.z + sin(a) * 1.6, cos(a) * k, 1.4, sin(a) * k, i % 3 ? 0xffe3c0 : col, 0.8, 0.5, 0, 3); } };
    switch (e.type) {
      case 'jump': puff(18, 6 + e.power * 0.2); break;
      case 'leap': puff(18, 9); S.burst(c.p, 16, [0xffffff, col], 9, 0.36, 0.45, 6, 1); break;
      case 'trick': S.burst(c.p, 14 + 12 * e.n, [e.n > 1 ? GOLD : 0xffffff, col], 9 + 3 * e.n, 0.4, 0.5, 4); break;
      case 'lob': S.burst({ x: c.p.x, y: c.p.y + 2, z: c.p.z }, 16, [0xffffff, col], 8, 0.34, 0.45, 6, 1); break;
      case 'meet': S.burst(this.stage.ballBox.position, 30, [0xffffff, GOLD, col], 13, 0.42, 0.45, 6); break;
      case 'slam': S.burst(c.p, 26, [0xffffff, GOLD, col], 11, 0.4, 0.5, 4); break;
      case 'basket': if (e.slam) { this.shock = 0; this.ring.position.set(e.hoop.x, HOOP.y, 0); this.ring.material.color.set(e.pts > 3 ? GOLD : TEAMS[e.team].color).multiplyScalar(this.hot ** 0.4);
        if (e.pts > 3) for (let i = 0; i < 70; i++) S.add(e.hoop.x * 1.06, HOOP.y + 1 + Math.random() * 8, (Math.random() - 0.5) * 15, -Math.sign(e.hoop.x) * (4 + Math.random() * 14), Math.random() * 8, (Math.random() - 0.5) * 12, i % 3 ? 0xe8f6ff : GOLD, 0.5, 1.5, 26); } break; // the glass sheds sparks for a big one
    }
  }
}
