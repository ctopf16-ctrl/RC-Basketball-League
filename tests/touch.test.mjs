// The thumb stick, with a phone that forgets to say when a finger comes up.
import test from 'node:test';
import assert from 'node:assert/strict';

const glass = new EventTarget(); // stands in for the window
globalThis.addEventListener = glass.addEventListener.bind(glass); globalThis.innerHeight = 390;
const { thumb, watch } = await import('../pad/touch.js');
const part = () => Object.assign(new EventTarget(), { style: {}, classList: { add() {}, remove() {} }, setPointerCapture() {}, contains(t) { return t === this; } });
const wait = (ms = 90) => new Promise((r) => setTimeout(r, ms));
// fingers on a screen. quiet: the browser says nothing about this one
function hand() {
  const on = new Map(), tell = (type) => glass.dispatchEvent(Object.assign(new Event(type), { touches: [...on.values()] }));
  const point = (type, id) => { const t = on.get(id); t.target.dispatchEvent(Object.assign(new Event(type), { pointerId: id, pointerType: 'touch', clientX: t.clientX, clientY: t.clientY, buttons: 1 })); };
  return {
    down(id, target, x, y) { on.set(id, { target, clientX: x, clientY: y }); point('pointerdown', id); tell('touchstart'); },
    move(id, x, y) { Object.assign(on.get(id), { clientX: x, clientY: y }); point('pointermove', id); tell('touchmove'); },
    up(id, quiet) { if (!quiet) point('pointerup', id); on.delete(id); if (!quiet) tell('touchend'); },
  };
}
function stick() { const zone = part(), s = { x: 0, y: 0, zone }, h = hand(); s.clear = thumb(zone, part(), part(), { R: 50, set: (x, y) => { s.x = x; s.y = y; } }); return [s, h]; }
const at = (s, x, y, why) => assert.ok(Math.abs(s.x - x) < 0.02 && Math.abs(s.y - y) < 0.02, `${why}: ${s.x.toFixed(2)}, ${s.y.toFixed(2)}`);

test('it points where the thumb goes, and lets go with it', () => {
  const [s, h] = stick(); h.down(1, s.zone, 150, 200); at(s, 0, 0, 'just down'); h.move(1, 150, 150); at(s, 0, 1, 'up'); h.move(1, 175, 200); at(s, 0.5, 0, 'half right'); h.up(1); at(s, 0, 0, 'let go');
});
test('a lift nobody heard about: the next touch anywhere puts it right', async () => {
  const [s, h] = stick(), button = part(); h.down(1, s.zone, 150, 200); h.move(1, 200, 200); h.up(1, true); at(s, 1, 0, 'no way to know yet'); h.down(2, button, 700, 300); await wait(); at(s, 0, 0, 'the other thumb tapped');
});
test('a lift nobody heard about: a new thumb on the stick takes over', async () => {
  const [s, h] = stick(); h.down(1, s.zone, 150, 200); h.move(1, 200, 200); h.up(1, true); h.down(2, s.zone, 100, 220); await wait(); at(s, 0, 0, 'starts from its own middle'); h.move(2, 75, 220); at(s, -0.5, 0, 'and steers'); h.up(2); at(s, 0, 0, 'let go');
});
test('a second finger on the same side changes nothing until the first is gone', async () => {
  const [s, h] = stick(); h.down(1, s.zone, 150, 200); h.move(1, 200, 200); h.down(2, s.zone, 60, 300); await wait(); at(s, 1, 0, 'still the first'); h.up(1); at(s, 0, 0, 'the second has not moved'); h.move(2, 60, 275); at(s, 0, 0.5, 'now it steers'); h.up(2); at(s, 0, 0, 'let go');
});
test('turning back answers at once, however far the thumb went', () => {
  const [s, h] = stick(); h.down(1, s.zone, 150, 200); h.move(1, 290, 200); at(s, 1, 0, 'far right'); h.move(1, 215, 200); at(s, -0.5, 0, 'back a little');
});
test('a thumb by the edge of the screen pushes nothing by itself, and can still go all the way', () => {
  const [s, h] = stick(); h.down(1, s.zone, 26, 366); at(s, 0, 0, 'in the corner'); h.move(1, 4, 366); at(s, -1, 0, 'full left'); h.move(1, 26, 366); h.move(1, 26, 386); at(s, 0, -1, 'full back'); h.up(1);
});
test('let go of by a pause, it picks up a thumb that is still there', () => {
  const [s, h] = stick(); h.down(1, s.zone, 150, 200); h.move(1, 200, 200); s.clear(); at(s, 0, 0, 'paused'); h.move(1, 201, 200); at(s, 0, 0, 'from here'); h.move(1, 226, 200); at(s, 0.5, 0, 'it steers again'); h.up(1); at(s, 0, 0, 'let go');
});
test('a button: gone() names the finger that was lost, and never one that is there', async () => {
  const b = part(), h = hand(), lost = []; watch(b, (id) => lost.push(id)); h.down(1, b, 700, 300); h.down(2, b, 760, 300); await wait(); assert.deepEqual(lost, []); h.up(1, true); h.down(3, part(), 100, 200); await wait(); assert.deepEqual(lost, [1]); h.up(2); await wait(); assert.deepEqual(lost, [1]);
});
test('a tap that starts and ends between two frames still counts, once', async () => {
  const { pad, read } = await import('../js/input.js'); pad.touch = { left: false, right: false, both: false, tap: 'right' };
  let c = read(1 / 60); assert.deepEqual([c.left, c.right], [false, true]); c = read(1 / 60); assert.deepEqual([c.left, c.right], [false, false]);
  pad.touch.tap = 'both'; c = read(1 / 60); assert.deepEqual([c.left, c.right], [true, true]); c = read(1 / 60); assert.deepEqual([c.left, c.right], [false, false]);
});
