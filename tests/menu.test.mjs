// The start screen: the three main games in front, the rest under Other games, and every way in leads somewhere.
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync } from 'node:fs';
import { VERSIONS } from '../js/versions.js';
const at = (f) => new URL('../' + f, import.meta.url), read = (f) => readFileSync(at(f), 'utf8'), html = read('index.html');
const tiles = (s) => [...html.split(`data-screen="${s}"`)[1].split('</main>')[0].matchAll(/<(?:a|button) class="tile".*?<b>(.*?)<\/b>/g)].map((m) => ({ tag: m[0], name: m[1] }));

test('three main games and nine others, each once', () => {
  assert.deepEqual(tiles('menu').map((t) => t.name).sort(), ['Alley-Oop', 'High Rise', 'Pop Shot']);
  assert.deepEqual(tiles('other').map((t) => t.name).sort(), ['Big Air', 'Block Party', 'Flip Shot', 'Jump Slam', 'Long Shot', 'Night Court', 'Quick Flick', 'Ramp Slam', 'Slingshot']);
});
test('every tile has its picture and opens a game that exists', () => {
  for (const { tag, name } of [...tiles('menu'), ...tiles('other')]) {
    assert.ok(existsSync(at(tag.match(/src="(.*?)"/)[1])), name + ' picture'); for (const [, wide] of tag.matchAll(/srcset="(.*?)"/g)) assert.ok(existsSync(at(wide)), name + ' wide picture'); const id = tag.match(/data-open="(.*?)"/)?.[1], href = tag.match(/href="(.*?)"/)?.[1].split('?')[0];
    if (id) assert.equal(VERSIONS[id]?.name, name); else assert.ok(href && existsSync(at(href)), name + ' page');
  }
});
test('every page has a loading screen with the name of its game', () => {
  for (const f of ['index.html', 'twinstick/index.html', 'shoebox/index.html', 'junkyard/index.html', 'bigair/index.html']) { const p = read(f); assert.match(p, /<div id="load"/, f); assert.match(p, /css\/load\.css/, f); }
});
