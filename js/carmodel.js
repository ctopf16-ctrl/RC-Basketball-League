// "Twinflip": a dual-axle stunt car. A low supercar shell hangs between two swing arms,
// one each side, that turn on a big hub. Same top and bottom, so either way up is fine.
import * as T from '../vendor/three.min.js';
import { ARM } from './config.js';

const merge = (list) => { // join geometries (positions + normals only)
  const pos = [], nor = [];
  for (let g of list) { g = g.index ? g.toNonIndexed() : g; if (!g.attributes.normal) g.computeVertexNormals(); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); }
  const o = new T.BufferGeometry();
  o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  return o;
};
const box = (w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
  const g = new T.BoxGeometry(w, h, d); g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z)); return g;
};
// side profile (z, y) mirrored top to bottom, then stretched sideways
const slab = (pts, width, bevel) => {
  const s = new T.Shape(); const all = [...pts, ...pts.slice().reverse().map(([z, y]) => [z, -y])];
  all.forEach(([z, y], i) => i ? s.lineTo(z, y) : s.moveTo(z, y)); s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: width, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, steps: 1 });
  g.translate(0, 0, -width / 2); g.rotateY(-Math.PI / 2); return g;
};
const both = (f) => [f(1), f(-1)];

// pull a slab in toward the nose, tail and roof so it reads as a car, not a brick
const shape = (g, nose, tail, roof) => {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = Math.abs(p.getY(i)), f = Math.max(0, z / 2.1), b = Math.max(0, -z / 2.1); p.setX(i, p.getX(i) * (1 - nose * f * f - tail * b * b) * (1 - roof * Math.min(1, y / 0.75))); }
  g.computeVertexNormals(); return g;
};

let geo;
function build() {
  const r = ARM.tyre, L = ARM.length;
  // fat balloon tyre with arrow-shaped patches of rubber studs
  const prof = [[0.56, -0.34], [0.72, -0.4], [0.86, -0.37], [0.94, -0.25], [0.96, 0], [0.94, 0.25], [0.86, 0.37], [0.72, 0.4], [0.56, 0.34]].map(([a, b]) => new T.Vector2(a * r, b));
  const smooth = new T.LatheGeometry(prof, 36).rotateZ(Math.PI / 2), studs = [];
  for (let i = 0; i < 12; i++) for (const s of [-1, 1]) for (const [u, v] of [[0.05, 0], [0.14, -0.055], [0.14, 0.055], [0.23, -0.11], [0.23, 0], [0.23, 0.11], [0.32, -0.12], [0.32, 0.05]]) {
    const a = (i + (s > 0 ? 0.5 : 0)) / 12 * Math.PI * 2 + v / r * (s > 0 ? 1 : -1) * 1.1, g = new T.ConeGeometry(0.042, 0.1, 4); g.translate(0, (u > 0.28 ? 0.9 : u > 0.2 ? 0.945 : 0.965) * r + 0.02, 0); g.translate(s * u, 0, 0); g.rotateX(a); studs.push(g);
  }
  // black five-spoke rims
  const hub = [], rim = [];
  for (const s of [-1, 1]) {
    rim.push(new T.TorusGeometry(0.57 * r, 0.055, 8, 32).rotateY(Math.PI / 2).translate(s * 0.35, 0, 0));
    hub.push(new T.CylinderGeometry(0.15, 0.15, 0.1, 6).rotateZ(Math.PI / 2).translate(s * 0.35, 0, 0));
    for (let i = 0; i < 5; i++) for (const k of [-0.11, 0.11]) { const g = box(0.08, 0.5 * r, 0.075, s * 0.31, 0.3 * r, 0, k * 1.6, 0, 0); g.rotateX(i / 5 * Math.PI * 2); hub.push(g); }
  }
  const dish = new T.CylinderGeometry(0.56 * r, 0.56 * r, 0.44, 24).rotateZ(Math.PI / 2);

  // shell: long low nose, raked cabin, ducted tail
  const body = [shape(slab([[2.2, 0.06], [1.95, 0.2], [1.2, 0.36], [0.55, 0.5], [-0.9, 0.56], [-1.6, 0.46], [-1.95, 0.24]], 1.46, 0.09), 0.3, 0.12, 0.12)];
  body.push(shape(slab([[0.6, 0.5], [0.05, 0.78], [-0.65, 0.8], [-1.35, 0.55]], 0.92, 0.06), 0.1, 0.2, 0.34)); // roof
  // your own car: a white stripe from nose to tail over the roof, a hair above the paint
  const stripe = [shape(slab([[2.2, 0.085], [1.95, 0.225], [1.2, 0.385], [0.55, 0.525], [-0.9, 0.585], [-1.6, 0.485], [-1.95, 0.265]], 0.3, 0.09), 0.3, 0.12, 0), shape(slab([[0.6, 0.525], [0.05, 0.805], [-0.65, 0.825], [-1.35, 0.575]], 0.3, 0.06), 0.1, 0.2, 0)];
  const trim = [], glass = [shape(slab([[1.02, 0.42], [0.62, 0.56], [0.08, 0.8], [-0.1, 0.8]], 0.8, 0.05), 0.12, 0, 0.3)];
  for (const s of [-1, 1]) for (const k of [-1, 1]) {
    glass.push(box(0.05, 0.17, 0.72, s * 0.415, k * 0.66, -0.42, k * 0.1, 0, s * k * 0.42)); // side windows
    body.push(box(0.17, 0.1, 1.1, s * 0.56, k * 0.45, 1.05, k * 0.27, s * -0.17, 0)); // wing creases
    body.push(box(0.07, 0.3, 0.5, s * 0.56, k * 0.68, -1.6, k * -0.3)); // tail fins
    for (let i = 0; i < 3; i++) trim.push(box(0.22, 0.03, 0.09, s * 0.2, k * (0.79 - i * 0.075), -0.86 - i * 0.2, k * -0.35)); // engine vents
    trim.push(box(0.3, 0.05, 0.42, s * 0.38, k * 0.3, 1.62, k * 0.3)); // nose ducts
  }
  trim.push(box(1.0, 0.1, 0.12, 0, 0, 2.2), box(0.26, 0.98, 0.26, 0, 0, 1.5), new T.TorusGeometry(0.15, 0.055, 6, 14).rotateY(Math.PI / 2).translate(0, 0, 2.32), new T.CylinderGeometry(0.2, 0.2, 2.3, 14).rotateZ(Math.PI / 2));
  // the cradle: a ring with three prongs that the ball sits in
  const cradle = [];
  for (const k of [-1, 1]) cradle.push(new T.TorusGeometry(0.5, 0.05, 6, 22).rotateX(Math.PI / 2).translate(0, k * 0.86, -0.35));

  // one swing arm: long ribbed gearbox, big round hub in the middle, a wheel at each end
  const arm = [slab([[L + 0.2, 0.17], [L - 0.2, 0.26], [0.5, 0.32], [0, 0.36], [-0.5, 0.32], [-L + 0.2, 0.26], [-L - 0.2, 0.17]], 0.2, 0.04)], armLight = [];
  arm.push(new T.CylinderGeometry(0.5, 0.5, 0.34, 24).rotateZ(Math.PI / 2), new T.TorusGeometry(0.4, 0.05, 6, 24).rotateY(Math.PI / 2).translate(0.17, 0, 0), new T.TorusGeometry(0.4, 0.05, 6, 24).rotateY(Math.PI / 2).translate(-0.17, 0, 0));
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) arm.push(box(0.32, 0.5 - i * 0.05, 0.05, 0, 0, s * (0.62 + i * 0.15)));
  for (const s of [-1, 1]) { arm.push(new T.CylinderGeometry(0.13, 0.13, 0.8, 10).rotateZ(Math.PI / 2).translate(0, 0, s * L)); armLight.push(box(0.34, 0.05, 0.5, 0, 0, s * 0.8)); }
  const lamp = [], tail = [];
  for (const s of [-1, 1]) for (const k of [-1, 1]) { lamp.push(box(0.34, 0.07, 0.34, s * 0.52, k * 0.2, 1.86, k * 0.42, s * -0.35, 0)); tail.push(box(0.4, 0.07, 0.08, s * 0.42, k * 0.16, -2.05)); }
  geo = { tyre: merge([...studs]), smooth, hub: merge(hub), rim: merge(rim), dish, body: merge(body), stripe: merge(stripe), glass: merge(glass), trim: merge(trim), cradle: merge(cradle), arm: merge(arm), armLight: merge(armLight), lamp: merge(lamp), tail: merge(tail) };
}

let glowTex;
export function glow() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return glowTex = new T.CanvasTexture(c);
}

export const parts = () => { if (!geo) build(); return geo; }; // the bare shapes, z forward and the hub at 0. Shoebox paints them its own way
// team: its colour, and the car is painted in that. mine: your own car, with a white stripe, white rims and white lights
export function makeCar(team, mine = false) {
  if (!geo) build();
  const std = (color, rough, metal = 0) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  const mat = { paint: std(team, 0.22, 0.15), stripe: std(0xffffff, 0.3), wheel: std(0x2b2d36, 0.5), stud: std(0x17181d, 0.8), dark: std(0x15161b, 0.45, 0.3), hub: mine ? std(0xffffff, 0.35) : std(0x2a2d35, 0.3, 0.7), rim: mine ? std(0xffffff, 0.3) : std(0x4b505c, 0.25, 0.8), glass: std(0x0a0d14, 0.06, 0.5), trim: std(0x17191f, 0.5, 0.2), light: new T.MeshBasicMaterial({ color: mine ? 0xffffff : team }), lamp: new T.MeshBasicMaterial({ color: 0xffb3f4 }), tail: new T.MeshBasicMaterial({ color: 0xff3324 }) };
  const root = new T.Group(), tilt = new T.Group(), body = new T.Group();
  const put = (g, m, p, shadow = true) => { const o = new T.Mesh(g, m); o.castShadow = shadow; p.add(o); return o; };
  put(geo.body, mat.paint, body); if (mine) put(geo.stripe, mat.stripe, body, false); put(geo.glass, mat.glass, body, false); put(geo.trim, mat.trim, body, false); put(geo.cradle, mat.light, body, false);
  put(geo.lamp, mat.lamp, body, false); put(geo.tail, mat.tail, body, false);
  const spin = [], arm = [1, -1].map((s) => { // left, right. Each one turns on its own hub.
    const a = new T.Group(); a.position.x = s * 1.02; put(geo.arm, mat.dark, a); put(geo.armLight, mat.light, a, false);
    for (const z of [-ARM.length, ARM.length]) { const w = new T.Group(); w.position.set(s * (ARM.track - 1.02), 0, z); put(geo.smooth, mat.wheel, w); put(geo.tyre, mat.stud, w, false); put(geo.hub, mat.hub, w, false); put(geo.rim, mat.rim, w, false); put(geo.dish, mat.dark, w, false); a.add(w); spin.push(w); }
    tilt.add(a); return a;
  });
  const flames = [];
  for (const s of [-0.34, 0.34]) {
    const f = new T.Mesh(new T.ConeGeometry(0.22, 2, 10, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -1), new T.MeshBasicMaterial({ color: team, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false }));
    f.position.set(s, 0, -2.05); f.visible = false; body.add(f); flames.push(f);
  }
  for (const s of [-1, 1]) { const g = new T.Sprite(new T.SpriteMaterial({ map: glow(), color: 0xff4fd8, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.75 })); g.position.set(s * 0.52, 0.15, 2.1); g.scale.setScalar(1.25); body.add(g); }
  const under = new T.Mesh(new T.PlaneGeometry(7.6, 7.6).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: glow(), color: team, transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false }));
  under.position.y = 0.06 - ARM.tyre; tilt.add(body); root.add(tilt, under);
  const own = [under.geometry, ...flames.map(f => f.geometry)]; // made for this car alone, freed with it
  return { own, root, tilt, arm, body, spin, flames, mat, under };
}
