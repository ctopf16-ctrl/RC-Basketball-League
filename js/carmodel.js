// "Twinflip": an original dual-axle stunt car. The body hangs between two long
// side arms and is identical top and bottom, so it always lands right side up.
import * as T from '../vendor/three.min.js';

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

let geo;
function build() {
  const tyre = [new T.CylinderGeometry(0.8, 0.8, 0.52, 26).rotateZ(Math.PI / 2)];
  for (const s of [-1, 1]) tyre.push(new T.CylinderGeometry(0.8, 0.66, 0.12, 26, 1, true).rotateZ(-s * Math.PI / 2).translate(s * 0.32, 0, 0));
  for (let i = 0; i < 14; i++) for (const s of [-1, 1]) { // chunky angled tread blocks
    const a = (i + (s > 0 ? 0.5 : 0)) / 14 * Math.PI * 2;
    const g = box(0.3, 0.1, 0.17, s * 0.15, 0.83, 0, 0, s * 0.45, 0); g.rotateX(a); tyre.push(g);
  }
  const hub = [new T.CylinderGeometry(0.2, 0.2, 0.74, 12).rotateZ(Math.PI / 2), new T.TorusGeometry(0.58, 0.06, 6, 26).rotateY(Math.PI / 2).translate(0.35, 0, 0), new T.TorusGeometry(0.58, 0.06, 6, 26).rotateY(Math.PI / 2).translate(-0.35, 0, 0)];
  for (let i = 0; i < 6; i++) { const g = box(0.72, 0.5, 0.11, 0, 0.35, 0); g.rotateX(i / 6 * Math.PI * 2); hub.push(g); }
  const dish = new T.CylinderGeometry(0.62, 0.62, 0.6, 20).rotateZ(Math.PI / 2);

  const body = [slab([[1.72, 0.1], [1.2, 0.34], [0.2, 0.46], [-0.95, 0.5], [-1.5, 0.36], [-1.66, 0.2]], 1.05, 0.13)];
  for (const s of [-1, 1]) { // hexagonal side pods and a double tail blade, above and below
    body.push(slab([[0.75, 0.12], [0.4, 0.28], [-0.7, 0.28], [-1.0, 0.12]], 0.16, 0.05).translate(s * 0.68, 0, 0));
    body.push(...both((k) => box(0.08, 0.42, 0.6, s * 0.46, k * 0.62, -1.3, k * 0.35)));
  }
  body.push(...both((k) => box(1.3, 0.06, 0.3, 0, k * 0.84, -1.42, k * -0.15)));
  const glass = [slab([[0.98, 0.42], [0.42, 0.62], [-0.25, 0.66], [-0.75, 0.55]], 0.56, 0.08)];
  const trim = [...both((k) => box(0.26, 0.05, 1.0, 0, k * 0.44, 1.12, k * 0.36)), box(1.18, 0.14, 0.14, 0, 0, 1.8)];
  // the cradle: a ring with three prongs that grips the ball
  const cradle = [];
  for (const k of [-1, 1]) {
    cradle.push(new T.TorusGeometry(0.56, 0.07, 6, 20).rotateX(Math.PI / 2).translate(0, k * 1.02, -0.05));
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + Math.PI; cradle.push(box(0.1, 0.5, 0.1, Math.sin(a) * 0.5, k * 0.82, Math.cos(a) * 0.5 - 0.05)); }
  }
  const arms = [], armLight = [];
  for (const s of [-1, 1]) {
    arms.push(slab([[1.28, 0.16], [0.7, 0.26], [0, 0.34], [-0.7, 0.26], [-1.28, 0.16]], 0.2, 0.05).translate(s * 0.98, 0, 0));
    arms.push(new T.CylinderGeometry(0.4, 0.4, 0.34, 16).rotateZ(Math.PI / 2).translate(s * 0.96, 0, 0));
    armLight.push(box(0.03, 0.07, 0.62, s * 1.14, 0, 0.72), box(0.03, 0.07, 0.62, s * 1.14, 0, -0.72));
  }
  const lamp = []; for (const s of [-1, 1]) lamp.push(box(0.3, 0.13, 0.12, s * 0.42, 0, 1.8));
  const tail = [box(0.95, 0.12, 0.1, 0, 0, -1.8)];
  geo = { tyre: merge(tyre), hub: merge(hub), dish, body: merge(body), glass: merge(glass), trim: merge(trim), cradle: merge(cradle), arms: merge(arms), armLight: merge(armLight), lamp: merge(lamp), tail: merge(tail) };
}

let glowTex;
export function glow() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return glowTex = new T.CanvasTexture(c);
}

export function makeCar(paint, wheels, team) {
  if (!geo) build();
  const std = (color, rough, metal = 0) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  const mat = { paint: std(paint, 0.28, 0.1), wheel: std(wheels, 0.75), dark: std(0x17191f, 0.55, 0.2), hub: std(0xdfe3ea, 0.3, 0.7), glass: std(0x0c1420, 0.08, 0.4), trim: std(0xf6f3ea, 0.5), light: new T.MeshBasicMaterial({ color: team }), lamp: new T.MeshBasicMaterial({ color: 0xfff6d8 }), tail: new T.MeshBasicMaterial({ color: 0xff3324 }) };
  const root = new T.Group(), arms = new T.Group(), body = new T.Group();
  const put = (g, m, p, shadow = true) => { const o = new T.Mesh(g, m); o.castShadow = shadow; p.add(o); return o; };
  put(geo.body, mat.paint, body); put(geo.glass, mat.glass, body); put(geo.trim, mat.trim, body, false); put(geo.cradle, mat.light, body, false);
  put(geo.lamp, mat.lamp, body, false); put(geo.tail, mat.tail, body, false);
  put(geo.arms, mat.dark, arms); put(geo.armLight, mat.light, arms, false);
  const spin = [];
  for (const x of [-1.46, 1.46]) for (const z of [-1.12, 1.12]) {
    const w = new T.Group(); w.position.set(x, 0, z); put(geo.tyre, mat.wheel, w); put(geo.hub, mat.hub, w, false); put(geo.dish, mat.dark, w, false); arms.add(w); spin.push(w);
  }
  const flames = [];
  for (const s of [-0.3, 0.3]) {
    const f = new T.Mesh(new T.ConeGeometry(0.2, 1.7, 10, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.85), new T.MeshBasicMaterial({ color: team, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false }));
    f.position.set(s, 0, -1.8); f.visible = false; body.add(f); flames.push(f);
  }
  for (const s of [-1, 1]) { const g = new T.Sprite(new T.SpriteMaterial({ map: glow(), color: 0xfff0c4, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.55 })); g.position.set(s * 0.42, 0, 1.95); g.scale.setScalar(0.9); body.add(g); }
  const under = new T.Mesh(new T.PlaneGeometry(6.4, 6.4).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: glow(), color: team, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false }));
  under.position.y = -0.78; root.add(arms, body, under);
  return { root, arms, body, spin, flames, mat, under };
}
