// Night Court, and Block Party (?v=blocks): the same game with an easier defence, down at the beach.
// index.html has already put the right colours and title on the page.
import { run } from './app.js';
import { Night } from './render.js';
import { strip } from './strip.js';
import { beach } from './beach.js';
import * as audio from './audio.js';
import { led } from './board.js';
const blocks = document.body.dataset.rules === 'blocks', setting = blocks ? beach : strip, $ = (id) => document.getElementById(id);
class Here extends Night { get setting() { return setting; } }
{ const here = $(blocks ? 'pickBlocks' : 'pickClassic'); here.removeAttribute('href'); here.setAttribute('aria-current', 'page'); }
if (blocks) { $('name').setAttribute('aria-label', 'Block Party'); $('friend').href = '../online/index.html?game=blocks'; }
for (const i of [0, 1]) $('s' + i).dataset.name = setting.teams[i].name;

audio.station?.(blocks ? 'beach' : 'strip');
run({ rules: blocks ? 'blocks' : 'classic', store: 'shoebox', Stage: Here, audio, teams: setting.teams, words: { zip: 'Zip', ring: 'Ring of lights' }, led });
