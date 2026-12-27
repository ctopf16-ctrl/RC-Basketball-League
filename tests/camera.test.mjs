// The rooftop camera on the walls: it follows the car as it does on the floor, but never gets pressed against the wall on top of it, or up over the top of the court.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COURT } from '../js/config.js';
import * as T from '../vendor/three.min.js';

const idle = { steer: 0, throttle: 0, drift: false, left: false, right: false }, U = Math.PI / 2;
const drive = (throttle, steer = 0) => ({ ...idle, throttle, steer });
const RUNS = { // where from, which way, and how it is driven
  'straight up the side wall': [0, 5, U, () => drive(1)],
  'straight up the end wall': [20, 20, 0, () => drive(1)],
  'up at an angle': [0, 10, U / 2, () => drive(1)],
  'along it': [-40, 25, 0.3, () => drive(1)],
  'up a corner': [20, 0, 0.6, () => drive(1)],
  'up and round to the right': [0, 5, U, (t) => drive(1, t > 1.3 ? 1 : 0)],
  'up and round to the left': [0, 5, U, (t) => drive(1, t > 1.3 ? -1 : 0)],
  'up and back down': [0, 5, U, (t) => drive(t < 1.3 ? 1 : -1)],
  'up in reverse': [0, 20, -U, () => drive(-1)],
};
for (const [game, dir] of [['Rooftop', '../js/'], ['Twin Stick', '../twinstick/js/']]) for (const [screen, w, h] of [['wide', 1280, 720], ['upright', 390, 844]]) for (const followBall of [false, true])
  test(`${game}, ${screen} screen, camera follows the ${followBall ? 'ball' : 'car'}: never close or steep on a wall`, async () => {
    const { Stage } = await import(dir + 'render.js'), { Match, STEP } = await import(dir + 'sim.js'); globalThis.innerWidth = w; globalThis.innerHeight = h;
    for (const [name, [x, z, a, input]] of Object.entries(RUNS)) {
      const m = new Match({ practice: true, seed: 5, shot: 'aim' }), c = m.cars[0], v = () => new T.Vector3(), p = v(); m.phase = 'play'; c.sticks = null;
      Object.assign(c.p, { x, y: 1, z }); Object.assign(c.f, { x: Math.cos(a), y: 0, z: Math.sin(a) }); Object.assign(m.ball.p, { x: -20, y: 1, z: -15 });
      const s = Object.assign(Object.create(Stage.prototype), { camera: new T.PerspectiveCamera(66, w / h, 0.1, 900), cars: [{ root: { position: p } }], dir: v(), cam: v(), look: v(), yaw: 0, climb: 0, air: 0, shake: 0, t: 0, fresh: true }); let top = 0, high = 0;
      for (let i = 0; i < 4 * 60; i++) {
        for (let k = 0; k < 1 / 60 / STEP - 0.5; k++) m.step(input(i / 60)); m.events.length = 0; p.copy(c.p); s.view(m, c, 1 / 60, { calm: true, followBall }, m.ball.p.x, m.ball.p.y, m.ball.p.z); if (c.p.y < 2.5) continue;
        s.camera.updateMatrixWorld(); const far = s.camera.position.distanceTo(p), down = -Math.asin(s.camera.getWorldDirection(v()).y) * 180 / Math.PI, at = p.clone().project(s.camera); top = Math.max(top, c.p.y); high = Math.max(high, s.camera.position.y);
        const wide = Math.abs(at.x) < (followBall && w < h ? 1 : 0.8);
        assert.ok(far > 12.5 && far < 30, `${name}: ${far.toFixed(1)} away`); assert.ok(down < 32 && down > -5, `${name}: looking ${down.toFixed(0)} degrees down`); assert.ok(at.z < 1 && wide && Math.abs(at.y) < 0.8, `${name}: car at the edge of the screen`);
      }
      assert.ok(high < COURT.wall + 5, `${name}: camera ${high.toFixed(0)} high`); assert.ok(top > 3.5, `${name}: got up the wall`);
    }
  });

test('driving along a wall or back down it, the view keeps pointing where the car goes', async () => {
  for (const dir of ['../js/', '../twinstick/js/']) {
    const { Stage } = await import(dir + 'render.js'), { Match, STEP } = await import(dir + 'sim.js'); globalThis.innerWidth = 1280; globalThis.innerHeight = 720;
    const m = new Match({ practice: true, seed: 5, shot: 'aim' }), c = m.cars[0], v = () => new T.Vector3(), p = v(); let seen = 0; m.phase = 'play'; c.sticks = null;
    Object.assign(c.p, { x: -40, y: 1, z: 25 }); Object.assign(c.f, { x: Math.cos(0.3), y: 0, z: Math.sin(0.3) }); Object.assign(m.ball.p, { x: -20, y: 1, z: -15 });
    const s = Object.assign(Object.create(Stage.prototype), { camera: new T.PerspectiveCamera(66, 16 / 9, 0.1, 900), cars: [{ root: { position: p } }], dir: v(), cam: v(), look: v(), yaw: 0, climb: 0, air: 0, shake: 0, t: 0, fresh: true });
    for (let i = 0; i < 3 * 60; i++) {
      for (let k = 0; k < 1 / 60 / STEP - 0.5; k++) m.step(drive(1)); m.events.length = 0; p.copy(c.p); s.view(m, c, 1 / 60, { calm: true }, m.ball.p.x, m.ball.p.y, m.ball.p.z); const l = Math.hypot(c.f.x, c.f.z); if (c.p.y < 6 || l < 0.6) continue;
      const g = s.camera.getWorldDirection(v()); seen++; assert.ok((g.x * c.f.x + g.z * c.f.z) / l / Math.hypot(g.x, g.z) > 0.85, `${dir} looks ${(Math.acos((g.x * c.f.x + g.z * c.f.z) / l / Math.hypot(g.x, g.z)) * 57.3).toFixed(0)} degrees off`);
    }
    assert.ok(seen > 5, dir + seen);
  }
});
