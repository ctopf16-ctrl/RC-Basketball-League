// Night Court, and Block Party (?v=blocks): the same game with an easier defence, down at the beach.
// index.html has already put the right colours on the page.
import { run } from './app.js';
import { Night } from './render.js';
import { strip } from './strip.js';
import { beach } from './beach.js';
import * as audio from './audio.js';
const blocks = document.body.dataset.rules === 'blocks', setting = blocks ? beach : strip, $ = (id) => document.getElementById(id);
class Here extends Night { get setting() { return setting; } }
if (blocks) { $('padlink').href = '../controls/index.html?g=blocks'; document.querySelector('h1').textContent = 'Block Party'; $('lead').textContent = 'Night Court on the beach. Drive up a ramp to fly and block their shots.'; }
audio.station?.(blocks ? 'beach' : 'strip');
run({ rules: blocks ? 'blocks' : 'classic', store: 'shoebox', Stage: Here, audio, teams: setting.teams, words: { zip: 'Zip' } });
