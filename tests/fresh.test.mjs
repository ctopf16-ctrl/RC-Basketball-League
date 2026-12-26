import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
test('every page checks all of its own scripts for updates', () => {
  for (const d of ['', 'shoebox/', 'bigair/']) {
    const root = new URL('../' + d, import.meta.url), listed = readFileSync(new URL('index.html', root), 'utf8').match(/data-files="([^"]+)"/)[1].split(' ').sort();
    assert.deepEqual(listed, readdirSync(new URL('js/', root)).map(f => f.replace('.js', '')).sort(), d || 'rooftop');
  }
});
