// Computer drivers: who does the thinking. What they all know is in brain.js, and each game has its own ideas about what to do with the ball.
import { job, out, reset, settle, dodging } from './brain.js';
import { quick } from './brain-quick.js';
import { sling } from './brain-sling.js';

const GAMES = { flip: quick, aim: sling };
export function think(m, c, dt) { // the answer is only good until the next question
  const k = c.bot; reset(); k.cool = Math.max(0, (k.cool ?? 0.6) - dt); k.calm = Math.max(0, (k.calm || 0) - dt);
  if (dodging(m, c, dt)) return out; // both thumbs are busy
  if (m.phase === 'play') GAMES[m.shot](m, c, dt); else { job(k, ''); if (m.phase === 'goal' || m.phase === 'inbound') settle(m, c); }
  out.left = out.right = out.action; return out; // both tyres together. One side alone is a dodge, and that is done with the two sticks
}
