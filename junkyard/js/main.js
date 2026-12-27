// Junkyard: Night Court's match with a different block: the car stands up and stretches its arms to knock a shot down.
import { run } from '../../shoebox/js/app.js';
import { Night } from '../../shoebox/js/render.js';
import { yard } from './yard.js';
import * as audio from './audio.js';
class Yard extends Night { get setting() { return yard; } }
audio.station?.('yard');
run({ rules: 'tow', store: 'junkyard', Stage: Yard, audio, teams: yard.teams, words: { zip: 'Ram', ring: 'Ring of lights' } });
