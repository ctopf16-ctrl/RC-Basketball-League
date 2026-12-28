import test from 'node:test';
import assert from 'node:assert/strict';
import { draw, list } from '../sound/desk.js';
import { check, EVENTS } from '../tools/listen/check.mjs';

const GAMES = ['aim', 'flip', 'pop', 'jump', 'ramp', 'oop', 'quick', 'sling', 'strip', 'beach', 'yard', 'air'], sets = {};
for (const id of GAMES) sets[id] = (await import(`../sound/sets/${id}.js`)).default;

for (const id of GAMES) test(`${id}: every sound a match asks for exists, and the songs read well`, async () => {
  const said = [], wrong = await check(id, { drawing: false, log: (s) => said.push(s) }); assert.equal(wrong, 0, said.join('\n')); assert.equal(sets[id].id, id);
  const silent = new Set(EVENTS(id).map(([, e]) => e.type).filter((t) => !sets[id].cues[t])); assert.deepEqual([...silent], [], 'nothing plays for these');
  assert.ok(sets[id].songs.length >= 2); for (const s of sets[id].songs) { assert.ok(s.parts.final, s.name + ' has no final'); assert.ok(s.fills.length >= 3); }
});

test('what is heard all the time has takes enough, and no two are the same drawing', () => {
  for (const id of GAMES) {
    const s = sets[id]; assert.ok(s.make.bounce?.length >= 4, id + ' bounce');
    const a = draw(s, 'bounce.0').out[0], b = draw(s, 'bounce.1').out[0]; assert.ok(a.some((v, i) => Math.abs(v - (b[i] ?? 0)) > 0.01), id); assert.ok(a.every(Number.isFinite));
  }
});

test('twelve games, twelve sounds: no song, tempo and key, or set of players is used twice', () => {
  const songs = GAMES.flatMap((id) => sets[id].songs.map((s) => ({ id, s })));
  assert.equal(new Set(songs.map((x) => x.s.name)).size, songs.length); assert.equal(new Set(songs.map((x) => x.s.bpm + ' ' + x.s.key)).size, songs.length);
  const bands = GAMES.map((id) => [...new Set(sets[id].songs.flatMap((s) => Object.values(s.mix).map((m) => m.inst || m.hit)))].sort().join()); assert.equal(new Set(bands).size, GAMES.length);
  for (const id of GAMES) assert.ok(list(sets[id]).fx.length > 40, id);
});
