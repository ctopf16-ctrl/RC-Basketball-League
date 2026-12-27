// Night Court, and Block Party (?v=blocks): the same game with an easier defence, down at the beach.
import { run } from './app.js';
import { Night } from './render.js';
import { strip } from './strip.js';
import { beach } from './beach.js';
import * as audio from './audio.js';
const blocks = new URLSearchParams(location.search).get('v') === 'blocks', setting = blocks ? beach : strip;
class Here extends Night { get setting() { return setting; } }
{ const here = document.getElementById(blocks ? 'pickBlocks' : 'pickClassic'); here.removeAttribute('href'); here.setAttribute('aria-current', 'page'); }
document.body.dataset.rules = blocks ? 'blocks' : 'classic';
if (blocks) { document.title = 'Block Party'; document.querySelector('h1').textContent = 'Block Party'; document.getElementById('friend').href = '../online/index.html?game=blocks'; }
audio.station?.(blocks ? 'beach' : 'strip');
run({ rules: blocks ? 'blocks' : 'classic', store: 'shoebox', Stage: Here, audio, teams: setting.teams, words: { zip: 'Zip', ring: 'Ring of lights' } });
