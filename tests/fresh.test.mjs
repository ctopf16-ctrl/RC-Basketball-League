import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
test('every page checks all of its own scripts for updates', () => {
  const shared = { '': ['net/state', 'net/sync', 'net/people', 'pad/pad', 'pad/controls', 'night/stage', 'night/roof', 'night/flip', 'night/pop', 'night/jump', 'night/ramp', 'night/oop', ...['glow', 'kit', 'stage', 'config', 'sim', 'bots'].map((f) => 'shoebox/js/' + f)], 'shoebox/': ['net/state', 'net/sync', 'net/people', 'pad/pad', 'pad/controls', 'js/carmodel', 'js/config', 'js/pages'], 'bigair/': ['pad/pad', 'pad/controls'], 'twinstick/': ['js/pages', 'net/state', 'net/sync', 'net/people', 'pad/pad', 'pad/controls', 'night/stage', 'night/quick', 'night/sling', ...['glow', 'kit', 'stage', 'config', 'sim', 'bots'].map((f) => 'shoebox/js/' + f)], 'junkyard/': ['net/state', 'net/sync', 'net/people', 'pad/pad', 'pad/controls', 'js/carmodel', 'js/config', 'js/pages', ...['app', 'audio', 'bots', 'config', 'glow', 'kit', 'render', 'sim', 'stage', 'twin'].map((f) => 'shoebox/js/' + f)], 'controls/': ['pad/pad', 'pad/controls'], 'online/': ['net/link', 'net/mqtt', 'net/people', 'pad/pad', 'pad/controls'] };
  for (const d in shared) {
    const root = new URL('../' + d, import.meta.url), listed = readFileSync(new URL('index.html', root), 'utf8').match(/data-files="([^"]+)"/)[1].split(' ').map(f => f.replace(/^(\.\.\/)+/, '')).sort();
    assert.deepEqual(listed, [...readdirSync(new URL('js/', root)).map(f => f.replace('.js', '')), ...shared[d]].sort(), d || 'rooftop');
  }
});
