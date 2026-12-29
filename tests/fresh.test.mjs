import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
test('every page checks all of its own scripts for updates', () => {
  const sound = (...sets) => ['index', 'desk', 'band', 'draw', 'family', 'inst', 'worker', ...sets.flatMap((s) => [`sets/${s}`, `sets/${s}.songs`])].map((f) => 'sound/' + f);
  const shared = { '': ['net/state', 'net/sync', 'net/people', 'pad/pad', 'pad/touch', 'pad/controls', 'courts/roof', 'courts/draw', 'courts/pick', 'courts/box', 'night/stage', 'night/roof', 'night/flip', 'night/pop', 'night/jump', 'night/ramp', 'night/oop', ...sound('aim', 'flip', 'pop', 'jump', 'ramp', 'oop'), ...['glow', 'kit', 'stage', 'config', 'sim', 'bots'].map((f) => 'shoebox/js/' + f)], 'shoebox/': ['courts/box', 'courts/pick', 'net/state', 'net/sync', 'net/people', 'pad/pad', 'pad/touch', 'pad/controls', 'js/carmodel', 'js/config', 'js/pages', ...sound('strip', 'beach')], 'bigair/': ['pad/pad', 'pad/touch', 'pad/controls', 'js/pages', ...sound('air')], 'twinstick/': ['courts/roof', 'courts/draw', 'courts/pick', 'courts/box', 'js/pages', 'net/state', 'net/sync', 'net/people', 'pad/pad', 'pad/touch', 'pad/controls', 'night/stage', 'night/quick', 'night/sling', ...sound('quick', 'sling'), ...['glow', 'kit', 'stage', 'config', 'sim', 'bots'].map((f) => 'shoebox/js/' + f)], 'junkyard/': ['courts/box', 'courts/pick', 'net/state', 'net/sync', 'net/people', 'pad/pad', 'pad/touch', 'pad/controls', 'js/carmodel', 'js/config', 'js/pages', ...sound('yard'), ...['app', 'bots', 'config', 'glow', 'kit', 'render', 'sim', 'stage', 'twin'].map((f) => 'shoebox/js/' + f)], 'controls/': ['pad/pad', 'pad/controls'], 'online/': ['courts/roof', 'courts/box', 'courts/pick', 'net/link', 'net/mqtt', 'net/people', 'pad/pad', 'pad/controls'] };
  for (const d in shared) {
    const root = new URL('../' + d, import.meta.url), listed = readFileSync(new URL('index.html', root), 'utf8').match(/data-files="([^"]+)"/)[1].split(' ').map(f => f.replace(/^(\.\.\/)+/, '')).sort();
    assert.deepEqual(listed, [...readdirSync(new URL('js/', root)).map(f => f.replace('.js', '')), ...shared[d]].sort(), d || 'rooftop');
  }
});
