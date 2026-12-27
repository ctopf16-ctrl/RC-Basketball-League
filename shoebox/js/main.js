// Night Court, and Block Party (?v=blocks): the same game with an easier defence, down at the beach.
// index.html has already put the right colours on the page.
import { run } from './app.js';
import { Night } from './render.js';
import { strip } from './strip.js';
import { beach } from './beach.js';
import * as audio from './audio.js';
const blocks = document.body.dataset.rules === 'blocks', setting = blocks ? beach : strip, $ = (id) => document.getElementById(id);
class Here extends Night { get setting() { return setting; } }
{ const here = $(blocks ? 'pickBlocks' : 'pickClassic'); here.removeAttribute('href'); here.setAttribute('aria-current', 'page'); }
if (blocks) { document.querySelector('h1').textContent = 'Block Party'; $('friend').href = '../online/index.html?game=blocks'; }
audio.station?.(blocks ? 'beach' : 'strip');
run({ rules: blocks ? 'blocks' : 'classic', store: 'shoebox', Stage: Here, audio, teams: setting.teams, words: { zip: 'Zip', ring: 'Ring of lights' } });
