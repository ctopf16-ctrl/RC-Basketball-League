// The cars. makeCar builds one, poseCar moves it every frame.
import * as T from '../../vendor/three.min.js';
import { SHOT, ZIP } from './config.js';
import { clamp } from './sim.js';
import { World, hot } from './kit.js';
import { mat } from './stage.js';
const { sin, cos, PI, max, min, abs } = Math;
export function makeCar(stage, team, slot, human) {
  const root = new T.Group(), tip = new T.Group(), body = new T.Group(), arm = new T.Group(); root.add(tip); tip.add(body); tip.add(arm); tip.scale.setScalar(1.34); stage.scene.add(root); const t = stage.teams[team];
  stage.add(new T.BoxGeometry(4.4, 0.9, 2.3), mat(slot ? t.light : t.css, null, { roughness: 0.4 }), 0, 0.95, 0, body); stage.add(new T.BoxGeometry(2, 0.7, 1.9), mat(0x10141f), -0.2, 1.7, 0, body); const wheels = []; for (const x of [-1.35, 1.35]) for (const z of [-1.1, 1.1]) { const w = stage.add(new T.CylinderGeometry(0.72, 0.72, 0.5, 14).rotateX(PI / 2), mat(0x101018), x, 0.72, z, tip); wheels.push(w); }
  if (human) root.userData.ring = stage.add(new T.RingGeometry(3.2, 3.6, 40).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: hot(0xfff0cc, 1.4) }), 0, 0.07, 0, root, false);
  return { root, tip, body, wheels, arm, turn: 0 };
}
export function poseCar(stage, o, c, i, { m, L, alpha, dt }) {
  const da = Math.atan2(sin(c.a - c.prev.a), cos(c.a - c.prev.a)), s = c.slam ? c.slam.t : 0; o.root.position.set(L(c.prev.x, c.p.x), L(c.prev.y, c.p.y), L(c.prev.z, c.p.z)); o.root.rotation.set(0, -(c.prev.a + da * alpha) - (c.swing > 0 ? (1 - c.swing / m.rules.vault.time) * PI * 2 : s * s * (3 - 2 * s) * PI * 2), 0); o.tip.rotation.z = c.pitch; o.arm.rotation.y = -(c.arm - c.a);
  const sp = c.v.x * cos(c.a) + c.v.z * sin(c.a); o.turn += sp * dt / 0.95; for (const w of o.wheels) w.rotation.z = -o.turn; const fq = c.flop > 0 ? 1 - c.flop / ZIP.spill : 0, fl = c.flop > 0 ? sin(min(1, 0.15 + fq * 1.05) * PI) * 1.5 : 0; o.tip.rotation.x = fl * (c.flopSide || 1); o.tip.position.y = abs(fl) * 0.8;
}
