// Junkyard: Night Court's match with wreckers. The hook on the back shoots the ball, and knocks it down.
import { run } from '../../shoebox/js/app.js';
import { Night } from '../../shoebox/js/render.js';
import { led } from '../../shoebox/js/board.js';
import { yard } from './yard.js';
import * as audio from './audio.js';
class Yard extends Night { get setting() { return yard; } }
for (const i of [0, 1]) document.getElementById('s' + i).dataset.name = yard.teams[i].name;
audio.station?.('yard');
run({ rules: 'tow', store: 'junkyard', Stage: Yard, audio, teams: yard.teams, words: { zip: 'Ram', ring: 'Ring of lights' }, led });
