// Shoebox, and Shoebox Blocks (?v=blocks): the same box with an easier defence.
import { run } from './app.js';
import { Stage } from './render.js';
import { TEAMS } from './config.js';
import * as audio from './audio.js';
const blocks = new URLSearchParams(location.search).get('v') === 'blocks';
{ const here = document.getElementById(blocks ? 'pickBlocks' : 'pickClassic'); here.removeAttribute('href'); here.setAttribute('aria-current', 'page'); }
document.body.dataset.rules = blocks ? 'blocks' : 'classic';
if (blocks) { document.title = 'Shoebox Blocks'; document.querySelector('h1').textContent = 'Shoebox Blocks'; document.getElementById('friend').href = '../online/index.html?game=blocks'; }
run({ rules: blocks ? 'blocks' : 'classic', store: 'shoebox', Stage, audio, teams: TEAMS, words: { zip: 'Zip', ring: 'Paper ring' } });
