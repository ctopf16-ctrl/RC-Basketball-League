// What the dunk games put on the court: the ramps, the rim that lights up when you can slam it, and the ring that goes out from a slam.
import * as T from '../vendor/three.min.js';
import { COURT, HOOP, TEAMS } from './config.js';
import { ramps } from './dunk.js';
import { ramped } from '../courts/draw.js';

const { sin, cos, max, min, exp, PI } = Math, GOLD = 0xffc21a;

export class Props {
  constructor(stage, k, night) {
    Object.assign(this, { stage, hot: night ? 2.2 : 1, on: 0, shock: 9 }); const s = stage.scene; this.arrows = [[], []];
    const ring = this.ring = new T.Mesh(new T.RingGeometry(0.92, 1, 56).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, toneMapped: false, blending: T.AdditiveBlending })); ring.visible = false; s.add(ring);
    this.rims = stage.rims.map((r) => ({ m: r.material, was: r.material.emissive.clone() })); this.gold = new T.Color(GOLD).multiplyScalar(this.hot * 1.4);
    const all = [...(k.ramps ? ramps : []), ...(COURT.bumps || []).filter((q) => q.kick)]; if (!all.length) return; // Ramp Slam's own, and the ones that belong to the court
    this.arrows = ramped(s, all, k, TEAMS, this.hot);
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
      case 'basket': if (e.slam) { this.shock = 0; this.ring.position.set(e.hoop.x, HOOP.y, e.hoop.z); this.ring.material.color.set(e.pts > 3 ? GOLD : TEAMS[e.team].color).multiplyScalar(this.hot ** 0.4);
        if (e.pts > 3) for (let i = 0; i < 70; i++) { const h = e.hoop, w = (Math.random() - 0.5) * 15, v = 4 + Math.random() * 14, q = (Math.random() - 0.5) * 12; S.add(h.wx - h.nz * w, HOOP.y + 1 + Math.random() * 8, h.wz + h.nx * w, h.nx * v - h.nz * q, Math.random() * 8, h.nz * v + h.nx * q, i % 3 ? 0xe8f6ff : GOLD, 0.5, 1.5, 26); } } break; // the glass sheds sparks for a big one
    }
  }
}
