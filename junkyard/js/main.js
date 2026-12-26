// Junkyard: Shoebox's match with tow trucks. The hook on the back shoots the ball, and knocks it down.
import { run } from '../../shoebox/js/app.js';
import { Yard, TEAMS } from './render.js';
import * as audio from './audio.js';
run({ rules: 'tow', store: 'junkyard', Stage: Yard, audio, teams: TEAMS, words: { zip: 'Ram', ring: 'Ring of bolts' } });
