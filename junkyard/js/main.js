// Junkyard: Night Court's match with a different block: the car stands up and stretches its arms to knock a shot down.
import { run } from '../../shoebox/js/app.js';
import { Night } from '../../shoebox/js/render.js';
import { yard } from './yard.js';
class Yard extends Night { get setting() { return yard; } }
run({ rules: 'tow', store: 'junkyard', Stage: Yard, sounds: 'yard', teams: yard.teams, words: { zip: 'Ram' } });
