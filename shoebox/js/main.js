// Night Court, and Block Party (?v=blocks): the same game with an easier defence, down at the beach.
// index.html has already put the right colours on the page.
import { run } from './app.js';
import { Night } from './render.js';
import { strip } from './strip.js';
import { beach } from './beach.js';
const blocks = document.body.dataset.rules === 'blocks', setting = blocks ? beach : strip, $ = (id) => document.getElementById(id);
class Here extends Night { get setting() { return setting; } }
if (blocks) { $('padlink').href = '../controls/index.html?g=blocks'; $('friends').href = '../online/index.html?game=blocks'; $('back').href = '../index.html'; document.querySelector('h1').textContent = 'Block Party'; $('lead').textContent = 'Take the ball and time your shot. Drive up a ramp to fly and block theirs.'; }
run({ rules: blocks ? 'blocks' : 'classic', store: 'shoebox', Stage: Here, sounds: blocks ? 'beach' : 'strip', teams: setting.teams, words: { zip: 'Zip' } });
