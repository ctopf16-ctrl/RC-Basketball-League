// The car all three games share: the dual-axle stunt car from Long Shot, the same shapes in a neon paint. A low shell hangs between two swing arms, one each side,
// with a studded tyre at every end, and the ball sits in the ring on its roof. The arms do the work:
//   zip and shoot   they whip right round, back tyres over the front
//   swat            Block Party: they windmill in mid air
//   stretch         High Rise: they stand up on end and telescope, and the front tyres go up to meet the ball (c.hook in sim.js is where they are)
// Units are Long Shot's, with the hub at 0, turned so that x is forward, y up and z to the side. The whole car is drawn BIG times bigger.
import * as T from '../../vendor/three.min.js';
import { parts } from '../../js/carmodel.js';
import { ARM } from '../../js/config.js';
import { BALL, SHOT, ZIP } from './config.js';
import { clamp, ground, HILLS } from './sim.js';
import { hot } from './kit.js';
import { cv, tex } from './stage.js';
const { sin, cos, PI, max, min, abs, exp, atan2, sqrt } = Math, BIG = 1.22, HUB = ARM.tyre, SEAT = 0.86 + sqrt((BALL.radius / BIG) ** 2 - 0.25); // SEAT: from the hub to the middle of a ball in the ring
// how a surface looks: [roughness, how much of the street it mirrors, glow, 1 = a light that changes]
const PAINT = [0.38, 0.24, 0, 0], CHROME = [0.25, 1, 0, 0], RUBBER = [0.75, 0.05, 0, 0], GLASS = [0.2, 0.75, 0, 0], FLAT = [0.7, 0.08, 0, 0], shine = (k) => [0.5, 0, k, 0], SIGNAL = [0.5, 0, 1, 1];
const store = {}, once = (k, f) => store[k] || (store[k] = f()), C = new T.Color(), both = (f) => { f(1); f(-1); };
function weld(list) { // [shape, colour, finish] joined into one
  const p = [], n = [], c = [], f = []; for (let [g, color, fin] of list) { g = g.index ? g.toNonIndexed() : g; C.set(color); p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) { c.push(C.r, C.g, C.b); f.push(...fin); } }
  const o = new T.BufferGeometry(); for (const [k, a, s] of [['position', p, 3], ['normal', n, 3], ['color', c, 3], ['fin', f, 4]]) o.setAttribute(k, new T.Float32BufferAttribute(a, s)); return o;
}
const ahead = (g) => g.clone().rotateY(PI / 2), box = (w, h, d, x = 0, y = 0, z = 0) => new T.BoxGeometry(w, h, d).translate(x, y, z);

// ── what each game paints it like: k = 1 for a team-mate, me: your own car, with a white stripe, white rims and white lights ──
const RIGS = {
  street: { tyre: (t, k) => (k ? t.color : 0x2b2e3c), rim: (t) => t.light, arm: 0x1b1e2a, strip: (t) => t.color },
  beach: { tyre: (t, k) => (k ? t.color : 0xfff3dc), rim: (t) => t.dark, arm: 0x1b1e2a, strip: (t) => t.color },
  stretch: { tyre: (t, k) => (k ? t.color : 0x2b2e3c), rim: (t) => t.color, lit: 1.1, arm: 0xffb52e, strip: () => 0xffd23e },
};
const shell = (t, me) => { const g = parts(); return weld([[ahead(g.body), t.css, PAINT], ...(me ? [[ahead(g.stripe), 0xffffff, FLAT]] : []), [ahead(g.glass), 0x0b0e18, GLASS], [ahead(g.trim), 0x14161f, FLAT], [ahead(g.cradle), 0xff7a1c, shine(1.7)], [ahead(g.lamp), 0xfff0cc, shine(3)], [ahead(g.tail), 0xff2010, SIGNAL]]); };
const tyre = (rig, t, k, me) => { const g = parts(), rubber = rig.tyre(t, k), soft = rubber === 0x2b2e3c ? RUBBER : [0.6, 0.21, 0, 0]; return weld([[ahead(g.smooth), rubber, soft], [ahead(g.tyre), C.set(rubber).multiplyScalar(0.72).getHex(), soft], [ahead(g.hub), 0xc9cfdd, CHROME], [ahead(g.rim), me ? 0xffffff : rig.rim(t), rig.lit ? shine(rig.lit) : PAINT], [ahead(g.dish), 0x11131b, FLAT]]); };
const swing = (rig, t, me) => { const g = parts(); return weld([[ahead(g.arm), rig.arm, PAINT], [ahead(g.armLight), me ? 0xffffff : rig.strip(t), SIGNAL]]); };
const tube = () => weld([[box(1, 0.3, 0.2, 0.5), 0xdfe5f0, CHROME], [box(0.09, 0.4, 0.3, 0.955), 0xffc21f, PAINT]]); // one length of telescope, 1 long

// ── paint ──
// Ordinary lit paint, plus a made-up street of neon for it to mirror. brake: how bright the lights that change are
const wrapFin = (s) => {
  s.uniforms.brake = s.brake; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 fin; varying vec4 vFin;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFin = fin;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    varying vec4 vFin; uniform float brake;
    vec3 street(vec3 r) { float a = atan(r.z, r.x), h = r.y; vec3 c = mix(vec3(.16, .13, .2), vec3(.34, .42, .72), smoothstep(-.3, .9, h));
      c += mix(vec3(1.5, .42, .3), vec3(.2, .95, 1.1), .5 + .5 * sin(a * 2. + .6)) * (.55 + .45 * sin(a * 11.)) * exp(-pow((h - .16) / .15, 2.)) * .9;
      c += vec3(1.5, 1.3, 1.05) * smoothstep(.09, .03, abs(h - .66 - .07 * sin(a * 2.))) + vec3(.7, .75, 1.) * smoothstep(.05, .02, abs(h - .9)) * .6; return c; }`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFin.x;')
    .replace('#include <opaque_fragment>', `{ vec3 e = normalize(vViewPosition); float f = pow(1. - clamp(dot(e, normal), 0., 1.), 3.), k = vFin.y; vec3 m = street(inverseTransformDirection(reflect(-e, normal), viewMatrix));
      outgoingLight = mix(outgoingLight * 1.12 + vColor.rgb * .22 * step(.2, k), outgoingLight * .5, smoothstep(.8, 1., k)) + m * mix(vec3(1.), vColor.rgb, smoothstep(.6, 1., k)) * k * mix(.45 + .55 * f, 1., smoothstep(.6, 1., k)); outgoingLight = mix(outgoingLight, vColor.rgb * vFin.z * mix(1., brake, vFin.w), step(.001, vFin.z)); }
    #include <opaque_fragment>`);
};
const paint = (key) => once('paint' + key, () => { const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), brake = { value: 1.2 }; m.userData.brake = brake; m.onBeforeCompile = (s) => { s.brake = brake; wrapFin(s); }; m.customProgramCacheKey = () => 'shoebox car'; return m; });

// ── race numbers, 6 wide and 10 high ──

// ── light on the ground, fire and speed ──
function floorLight(t) { // seen from above: the glow under the car, two short beams and the red behind it. 20 by 12, the car's middle 6 along
  const hl = 2.7, hw = 2.2, k = 16, [c, g] = cv(20 * k, 12 * k), X = 6 * k, Y = 6 * k, col = new T.Color(t.color).getStyle(), a = (s, o) => s.replace('rgb(', 'rgba(').replace(')', `,${o})`); g.fillStyle = '#000'; g.fillRect(0, 0, 20 * k, 12 * k); g.globalCompositeOperation = 'lighter';
  for (const s of [-1, 1]) { g.save(); g.translate(X + 2.5 * k, Y + s * 0.7 * k); g.rotate(s * 0.06); const f = g.createRadialGradient(0, 0, 0, 0, 0, 8 * k); f.addColorStop(0, 'rgba(255,226,170,.55)'); f.addColorStop(0.35, 'rgba(255,214,150,.22)'); f.addColorStop(1, 'rgba(255,200,130,0)'); g.filter = 'blur(5px)'; g.fillStyle = f; g.beginPath(); g.moveTo(0, -3); g.lineTo(8 * k, -2.1 * k); g.lineTo(8 * k, 2.1 * k); g.lineTo(0, 3); g.fill(); g.restore(); }
  g.save(); g.translate(X, Y); g.filter = `blur(${0.55 * k}px)`; g.fillStyle = a(col, 0.8); g.beginPath(); g.roundRect(-(hl + 0.35) * k, -(hw + 0.35) * k, (hl + 0.35) * 2 * k, (hw + 0.35) * 2 * k, 1.1 * k); g.fill(); g.restore();
  g.save(); g.translate(X - (hl + 0.4) * k, Y); g.scale(0.7, 1); const r = g.createRadialGradient(0, 0, 0, 0, 0, 2 * k); r.addColorStop(0, 'rgba(255,30,10,.45)'); r.addColorStop(1, 'rgba(255,30,10,0)'); g.fillStyle = r; g.fillRect(-3 * k, -3 * k, 6 * k, 6 * k); g.restore(); return tex(c);
}
const seen = { transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, side: T.DoubleSide };
function jets(tail) { // each flame is three thin cards crossed along its length. at: where it starts, way: which way the card faces, along: how far down it, across: -1 to 1
  const p = [], way = [], uv = [], n = 7; for (const [x, y, z, size, wheel] of tail) both((s) => { for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) { const a = k / 3 * PI, q = [[i, -1], [i + 1, -1], [i + 1, 1], [i, -1], [i + 1, 1], [i, 1]]; for (const [u, v] of q) { p.push(x, y, z * s); way.push(cos(a), sin(a), size, wheel); uv.push(u / n, v); } } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('way', new T.Float32BufferAttribute(way, 4)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); return g;
}
const fire = (key, t) => once('fire' + key, () => new T.ShaderMaterial({ ...seen, uniforms: { t: { value: 0 }, wind: { value: 0 }, lit: { value: 0 }, jet: { value: 0 }, tint: { value: new T.Color(t.color) } },
  vertexShader: `attribute vec4 way; uniform float t, wind, lit, jet; varying vec2 q; varying float seed, blast; void main() { q = uv; seed = position.z * 7. + position.x * 3.; blast = (1. - way.w) * jet;
    float s = uv.x, on = max(lit, blast), len = way.z * on * mix(2.2, 3.1, wind) * (1. + .18 * sin(t * 19. + seed)) * (1. + blast * .7); float back = mix(.35, 1.5, max(wind, blast)), rise = mix(1.05, .32, max(wind, blast)) * (1. + s * .5); vec3 dir = normalize(vec3(-back, rise, 0.)), a = vec3(0., 0., 1.), b = vec3(dir.y, -dir.x, 0.);
    vec3 p = position + dir * s * len + (a * way.x + b * way.y) * uv.y * way.z * on * mix(.62, .4, blast); p.z += sin(t * 11. + s * 5. + seed) * s * .16; p.y += sin(t * 14. + s * 6. + seed) * s * .12; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
  fragmentShader: `precision highp float; varying vec2 q; varying float seed, blast; uniform float t; uniform vec3 tint; float h(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.55); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
    void main() { float s = q.x, w = n(vec2(s * 4. - t * 7. + seed, q.y * 1.6 + seed)) * .65 + n(vec2(s * 9. - t * 12., q.y * 3.5 + seed)) * .35; float edge = mix(.42, 1., smoothstep(0., .22, s)) * pow(1. - s, .75) * (.45 + w * .9); float d = 1. - abs(q.y) / max(edge, .001); float a = smoothstep(0., .55, d) * smoothstep(1., .75, s); float heat = clamp(d * 1.15 - s * .75 + w * .35, 0., 1.);
      vec3 c = mix(mix(vec3(1.5, .1, .03), tint * 1.3, .25 + .35 * s), vec3(2.1, .5, .04), smoothstep(.05, .45, heat)); c = mix(c, vec3(2.6, 1.35, .3), smoothstep(.55, 1., heat)); c = mix(c, tint * 1.6 + vec3(.9) * heat, blast * .45); gl_FragColor = vec4(c * a * .5, 1.); }` }));
function speedLines(t) { // thin wedges that fade out behind, white at the car and its own colour after
  const p = [], c = [], a = hot(t.color, 1.9).add(hot(0xfff4dc, 0.5)), b = hot(t.color, 1.2); for (const [y, z, w, l] of [[0.5, -1.75, 0.2, 7.5], [0.5, 1.75, 0.2, 7.5], [1.5, -1.5, 0.16, 9], [1.5, 1.5, 0.16, 9], [2.1, -0.55, 0.12, 6], [2.1, 0.55, 0.12, 6]]) for (const up of [0, 1]) { const u = up ? [w, 0] : [0, w], x = -2.4, m = x - l * 0.35, e = x - l, v = (X, k, C, f) => { p.push(X, y + u[0] * k, z + u[1] * k); c.push(C.r * f, C.g * f, C.b * f); }; for (const s of [-1, 1]) { v(x, 0, a, 0.2); v(m, s, b, 0); v(m, 0, a, 1); v(m, 0, a, 1); v(m, s, b, 0); v(e, 0, b, 0); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g;
}
function ringShape() { const o = []; for (let i = 0; i < 4; i++) o.push([new T.RingGeometry(3.5, 3.8, 12, 1, i * PI / 2, PI / 2 - 0.3).rotateX(-PI / 2), 0xffffff, FLAT]); return weld(o); }

const TAIL = [[-2.05, HUB, 0.34, 0.75, 0], [-1.7, 1.5, 1.62, 1, 1]], FLING = 0.34;
export function makeCar(stage, team, slot, human) {
  const t = stage.teams[team], name = stage.setting.rig, rig = RIGS[name], k = slot ? 1 : 0, key = `${name}.${team}.${slot}${human ? '.me' : ''}`, skin = paint(key), gear = paint(key + 'arms');
  const root = new T.Group(), tip = new T.Group(), low = new T.Group(); root.add(tip, low); tip.scale.setScalar(BIG); stage.scene.add(root);
  const add = (g, m, p, cast = true) => { const o = new T.Mesh(g, m); o.castShadow = cast; p.add(o); return o; }, many = (g, m, n) => { const o = new T.InstancedMesh(g, m, n); o.castShadow = true; o.frustumCulled = false; tip.add(o); return o; };
  const body = add(once('shell' + key, () => shell(t, human)), skin, tip), wheels = many(once('tyre' + key, () => tyre(rig, t, k, human)), skin, 4), arms = many(once('swing' + key, () => swing(rig, t, human)), gear, 2), tubes = name === 'stretch' ? many(once('tube', tube), gear, 7) : null;
  const light = add(once('ground', () => new T.PlaneGeometry(20, 12).rotateX(-PI / 2).translate(4, 0.09, 0)), once('light' + key, () => new T.MeshBasicMaterial({ map: once('lightmap' + name + team, () => floorLight(t)), ...seen })), low, false); light.renderOrder = 1;
  const ring = human ? add(once('ring', ringShape), once('ringpaint', () => new T.MeshBasicMaterial({ color: hot(0xfff0cc, 1.25), toneMapped: false })), low, false) : null; if (ring) ring.position.y = 0.11;
  const flame = add(once('jets', () => jets(TAIL)), fire(key, t), tip, false); flame.frustumCulled = false; flame.visible = false; flame.renderOrder = 2;
  const lines = add(once(`lines${name}${team}`, () => speedLines(t)), once('lines', () => new T.MeshBasicMaterial({ vertexColors: true, ...seen })), root, false); lines.visible = false; lines.renderOrder = 2;
  return { root, tip, body, wheels, arms, tubes, low, light, ring, flame, lines, skin, gear, seat: new T.Vector3(0, SEAT, 0), turn: 0, sp: 0, acc: 0, brk: 0, air: 0, lit: 0, roll: 0, wind: 0, up: 0, lean: PI / 2, side: 0 };
}

const A = new T.Vector3(), D = new T.Vector3(), P = new T.Vector3(), S = new T.Vector3(1, 1, 1), X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1), Q = new T.Quaternion(), Q1 = new T.Quaternion(), E = new T.Euler(), M = new T.Matrix4(), ONE = new T.Vector3(1, 1, 1), smooth = (q) => q * q * (3 - 2 * q);
const SLOPE = { x: 0, z: 0 };
export function poseCar(stage, o, c, i, { m, L, alpha, dt }) {
  const t = stage.t, ease = (k) => 1 - exp(-k * dt), da = atan2(sin(c.a - c.prev.a), cos(c.a - c.prev.a)), s = c.slam ? c.slam.t : 0, swat = c.swing > 0 ? 1 - c.swing / m.rules.vault.time : 0, y = L(c.prev.y, c.p.y), way = c.prev.a + da * alpha + (c.swing > 0 ? swat * PI * 2 : smooth(s) * PI * 2);
  o.root.position.set(L(c.prev.x, c.p.x), y, L(c.prev.z, c.p.z)); o.root.rotation.set(0, -way, 0);
  const sp = c.v.x * cos(c.a) + c.v.z * sin(c.a), zip = c.zip > 0 ? 1 : 0, tell = c.tell > 0 ? 1 : 0, held = m.ball.holder === c, load = c.loading ? min(1, c.loadT / SHOT.beat) : 0, burn = m.hot === c.team ? 1 : 0, h = c.throwT;
  if (dt > 0) { const a = clamp((sp - o.sp) / dt, -160, 160); o.sp = sp; o.acc += (a - o.acc) * ease(14); o.brk += ((a < -25 ? 1 : 0) - o.brk) * ease(a < -25 ? 30 : 7); }
  o.air += ((c.grounded ? 0 : 1) - o.air) * ease(16); o.lit += (burn - o.lit) * ease(5); o.roll += (clamp(c.lean * -0.018, -0.12, 0.12) - o.roll) * ease(12); o.wind += (min(1, abs(sp) / 30) - o.wind) * ease(8);

  // the tumble when somebody takes the ball, and the slope it stands on
  const fq = c.flop > 0 ? 1 - c.flop / ZIP.spill : 0, fl = c.flop > 0 ? sin(min(1, 0.15 + fq * 1.05) * PI) * 1.5 : 0; if (HILLS.length) { let s = 0; if (c.grounded && ground(o.root.position.x, o.root.position.z, SLOPE) > 0) s = -Math.atan(SLOPE.z * cos(way) - SLOPE.x * sin(way)); o.side += (s - o.side) * ease(14); } // across a hill it leans over
  o.tip.rotation.set(fl * (c.flopSide || 1) + o.side, 0, c.pitch); o.tip.position.y = abs(fl) * 0.8;

  // How far round the arms are. Half a turn looks the same as none, so a whip ends where it began. up: 0 to 1, standing on end for a block, leaning at the ball
  let turn = 0; if (zip) turn = -PI * smooth(1 - c.zip / ZIP.time); else if (c.swing > 0) turn = -PI * 3 * swat; else if (h < FLING) turn = -PI * smooth(h / FLING);
  if (c.hook) { A.set(c.hook.x, c.hook.y, c.hook.z).sub(o.root.position).applyAxisAngle(Y, way); A.y -= o.tip.position.y; A.applyQuaternion(Q.copy(o.tip.quaternion).invert()).divideScalar(BIG); }
  o.up += ((c.hook ? 1 : 0) - o.up) * ease(c.hook ? 45 : 11); if (o.up < 0.002) o.up = 0; const stood = HUB + ARM.length; if (c.hook) o.lean = clamp(atan2(A.y - stood, A.x), PI / 2 - 0.6, PI / 2 + 0.6);
  turn += o.up * o.lean; const lift = abs(sin(turn)) * ARM.length * (1 - o.air * (c.hook ? 0 : 1)), hub = HUB + lift; // it stands on whichever tyres are lowest

  // The shell: the ring on its roof stays under the ball, so it rears up to load, and it snaps forward as the shot goes
  if (held && !(c.slam && s > 0.74)) { const back = -0.2 - load * 1.1, d = c.arm - way; D.set(cos(d) * back, 3.7 - load * 0.7 - c.pitch * 0.3 - o.tip.position.y, sin(d) * back).applyQuaternion(Q.copy(o.tip.quaternion).invert()).divideScalar(BIG); D.y -= HUB; }
  else { const kick = h < FLING ? sin(h / FLING * PI) : 0, d = c.arm - way; D.set(cos(d) * kick * 1.1, SEAT - kick * 0.3, sin(d) * kick * 1.1); }
  o.seat.lerp(D, ease(held ? 40 : h < FLING ? 34 : 12)); D.copy(o.seat).normalize(); const buzz = tell * sin(t * 47) * 0.06, jig = abs(sp) > 3 && c.grounded ? sin(t * 31 + i * 2) * 0.012 : 0;
  o.body.quaternion.setFromUnitVectors(Y, D).multiply(Q1.setFromEuler(E.set(o.roll + buzz, 0, clamp(o.acc * 0.001, -0.09, 0.09) * (held ? 0.3 : 1) - tell * 0.05))); o.body.position.copy(o.seat).addScaledVector(D, -SEAT); o.body.position.x += held ? 0.19 : 0; o.body.position.y += hub + jig; o.body.scale.set(1 + zip * 0.08 - tell * 0.07, 1 - tell * 0.05, 1);

  // arms, telescopes and tyres
  o.turn += sp * dt / BIG / HUB; const far = o.up > 0 && c.hook ? max(0, o.up * 1.02 - 0.02) : 0; for (let k = 0; k < 2; k++) {
    const side = k ? 1 : -1; o.arms.setMatrixAt(k, M.compose(P.set(0, hub, side * 1.02), Q.setFromAxisAngle(Z, turn), ONE));
    for (let e = 0; e < 2; e++) { const q = e ? -1 : 1; P.set(cos(turn) * ARM.length * q, hub + sin(turn) * ARM.length * q, side * ARM.track); if (!e && far) { P.x += (A.x - P.x) * far; P.y += (max(A.y, stood + ARM.length) - P.y) * far; P.z += (A.z + side * ARM.track - P.z) * far; } o.wheels.setMatrixAt(k * 2 + e, M.compose(P, Q.setFromAxisAngle(Z, -o.turn - (far ? t * 22 : 0)), ONE));
      if (!e && o.tubes) { // three lengths, each thinner than the last, from the end of the arm out to the axle
        D.set(cos(turn) * 1.1, hub + sin(turn) * 1.1, side * 1.02); P.z -= side * 0.6; P.sub(D); const l = P.length(); Q.setFromUnitVectors(X, P.divideScalar(l || 1)); for (let j = 0; j < 3; j++) { const w = far ? 1 - j * 0.2 : 0; S.set(l / 3, w, w); o.tubes.setMatrixAt(k * 3 + j, M.compose(P.copy(P), Q, S).setPosition(D.x + P.x * l * j / 3, D.y + P.y * l * j / 3, D.z + P.z * l * j / 3)); } } }
  }
  if (o.tubes) { // and a bar across the top
    S.set(ARM.track * 2, far ? 0.8 : 0, far ? 0.8 : 0); const x = cos(turn) * ARM.length, w = hub + sin(turn) * ARM.length; o.tubes.setMatrixAt(6, M.compose(P.set(x + (A.x - x) * far, w + (max(A.y, stood + ARM.length) - w) * far, A.z * far + ARM.track), Q.setFromAxisAngle(Y, PI / 2), S)); o.tubes.visible = !!far; o.tubes.instanceMatrix.needsUpdate = true;
  }
  o.arms.instanceMatrix.needsUpdate = o.wheels.instanceMatrix.needsUpdate = true;

  // lights. The glow under it stays on the ground and fades as the car goes up. High Rise's arms are lit only when they are ready to go again
  const g = c.grounded ? 1 : max(0, 1 - y / 7); o.low.position.y = c.grounded ? 0 : (HILLS.length ? ground(o.root.position.x, o.root.position.z) : 0) - y; o.low.rotation.set(c.grounded ? o.side : 0, 0, c.grounded ? c.pitch : 0); if (o.side) o.low.position.y += 0.2; o.light.material.color.setScalar(1.25 * g * (c.flop > 0 ? 0.55 : 1)); o.light.visible = g > 0.01; o.skin.userData.brake.value = 1.3 + o.brk * 5; o.gear.userData.brake.value = o.tubes && c.reel > 0 ? 0.12 : 2.2; if (o.ring) o.ring.rotation.y = t * 0.8 + way;
  o.lines.visible = zip > 0; if (zip) o.lines.scale.x = min(1, (ZIP.time - c.zip) / 0.08 + 0.25);
  const f = o.flame; f.visible = o.lit > 0.02 || zip > 0; if (f.visible) { const u = f.material.uniforms; u.t.value = t + i * 3.7; u.wind.value = o.wind; u.lit.value = o.lit; u.jet.value = zip; }
}
