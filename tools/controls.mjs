// Puts the controller set-up from an issue (in ISSUE) into pad/controls.json. Run by .github/workflows/controls.yml
import { readFileSync, writeFileSync } from 'node:fs';
import { all, tidy } from '../pad/controls.js';
const text = process.env.ISSUE || '', found = text.match(/```json\s*([\s\S]*?)```/), file = new URL('../pad/controls.json', import.meta.url);
if (!found) { console.error('No controls in there.'); process.exit(1); }
const c = all(JSON.parse(found[1])), only = Object.entries(c).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(tidy(k, {}))); // only what was changed, and nothing that isn't a button
const out = only.length ? `{\n${only.map(([k, v]) => `  "${k}": ${JSON.stringify(v)}`).join(',\n')}\n}\n` : '{}\n';
console.log(readFileSync(file, 'utf8') === out ? 'Nothing new.' : out); writeFileSync(file, out);
