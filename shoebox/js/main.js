// Night Court, and Block Party (?v=blocks): the same game on the same court, with an easier defence.
// index.html has already put the right colours on the page.
import { run } from './app.js';
import { Night } from './render.js';
import { strip, party } from './strip.js';
const blocks = document.body.dataset.rules === 'blocks', setting = blocks ? party : strip, $ = (id) => document.getElementById(id);
class Here extends Night { get setting() { return setting; } }
if (blocks) { $('back').href = '../index.html'; $('padlink').href = '../controls/index.html?g=blocks'; $('friends').href = '../online/index.html?game=blocks'; document.querySelector('h1').textContent = 'Block Party'; $('lead').textContent = 'Take the ball and time your shot. Drive up a ramp to fly and block theirs.'; }
run({ rules: blocks ? 'blocks' : 'classic', store: 'shoebox', Stage: Here, sounds: blocks ? 'beach' : 'strip', teams: setting.teams, words: { zip: 'Zip' } });
