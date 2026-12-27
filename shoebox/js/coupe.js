// Night Court's car: a long-nosed street machine from the big-engine days, slammed to the ground.
import { PAINT, CHROME, RUBBER, GLASS, FLAT, BRAKE, STEEL, DARK, CREAM, WHITE, shine, both, number, lamp, popper } from './carkit.js';
const FRONT = 1.45, BACK = -1.45, INK = 0x0b0d15;
export const coupe = {
  name: 'coupe', wheels: [[FRONT, 0.86, 0.46, 0.34], [BACK, 0.88, 0.5, 0.42]], glow: [3.3, 1.6], lamps: [2.35, 0.7], tail: [[-2.45, 0.36, 0.5, 0.8, 0], [-1.9, 0.6, 0.9, 1.0, 1]],
  build(w, col, t, num) {
    const row = (x, z, top, belt = 0.74, lo = 0.24) => [x, [[lo, z - 0.08], [lo + 0.14, z], [belt, z + 0.03], [belt + 0.16, z - 0.05], [top, z - 0.2], [top + 0.035, z * 0.45], [top + 0.045, 0]]];
    w.body([row(2.4, 0.84, 0.8, 0.62, 0.34), row(2.15, 0.95, 0.92, 0.72, 0.26), row(FRONT, 1.03, 1.0, 0.84), row(0.6, 0.97, 1.0, 0.8), row(-0.6, 0.97, 0.98, 0.8), row(BACK, 1.1, 1.06, 0.9), row(-2.1, 1.02, 1.06, 0.88, 0.3), row(-2.4, 0.94, 1.03, 0.84, 0.4)], { crease: [2, 4], side: 2, arches: [[FRONT, 0.46, 0.53], [BACK, 0.5, 0.57]], lip: [DARK, FLAT, 0.022], skin: (k, x, y, z) => k === 5 && z < 0.26 && z > 0.05 ? [CREAM, PAINT] : [col, PAINT] });
    w.box(INK, FLAT, [4.2, 0.5, 1.5], [0, 0.55, 0]);
    const g = (x, z, y) => [x, [[0.95, z + 0.1], [0.95 + (y - 0.95) * 0.92, z], [y, z - 0.12], [y + 0.02, 0]]];
    w.body([g(0.75, 0.72, 0.98), g(0.05, 0.68, 1.4), g(-0.6, 0.68, 1.43), g(-1.1, 0.66, 1.33), g(-1.95, 0.62, 1.03)], { crease: [1, 2], lines: [0.45, 0.06, -0.31, -0.39, -1.02, -1.8], skin: (k, x) => k === 0 ? (x > 0.45 || x < -1.02 || (x < -0.31 && x > -0.39) ? [col, PAINT] : [INK, GLASS]) : x > 0.06 || (x < -1.02 && x > -1.8) ? [INK, GLASS] : [col, PAINT] });
    both((s) => { lamp(w, [2.36, 0.6, s * 0.68], 0.1, 0xfff2cf, shine(4.5)); w.box(0xff2010, BRAKE, [0.05, 0.1, 0.55], [-2.4, 0.74, s * 0.55]); w.bar(t.color, shine(2.5), [-0.85, 0.24, s * 0.96], [0.85, 0.24, s * 0.96], 0.04, 5); });
    number(w, num, t.dark, [1.4, 1.06, 0], 0.7);
  },
  wheel(w, t, front) { w.can(0x14151c, RUBBER, 1, 1, [0, 0, 0], [Math.PI / 2, 0, 0], 28); w.can(STEEL, CHROME, 0.66, 0.06, [0, 0, 0.5], [Math.PI / 2, 0, 0], 24); w.can(INK, FLAT, 0.5, 0.08, [0, 0, 0.5], [Math.PI / 2, 0, 0], 20); for (let i = 0; i < 5; i++) w.box(STEEL, CHROME, [0.5, 0.17, 0.1], [Math.cos(i * 1.2566) * 0.36, Math.sin(i * 1.2566) * 0.36, 0.52], [0, 0, i * 1.2566]); },
  gear: popper({ foot: [-1.6, 0.9], rest: [-1.6, 1.02] }),
};
