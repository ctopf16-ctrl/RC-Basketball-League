// Computer drivers: who does the thinking. What they all know is in brain.js, and each game has its own ideas about what to do with the ball.
import { job, out, reset, settle } from './brain.js';
import { aim } from './brain-aim.js';
import { trick } from './brain-trick.js';
import { dunk } from './brain-dunk.js';
import { oop } from './brain-oop.js';

const GAMES = { aim, flip: trick, pop: trick, jump: dunk, ramp: dunk, oop };
export function think(m, c, dt) { // the answer is only good until the next question
  const k = c.bot; reset(); k.cool = Math.max(0, (k.cool ?? 0.6) - dt); k.wait = Math.max(0, (k.wait || 0) - dt);
  if (m.phase === 'play') GAMES[m.shot](m, c, dt); else { job(k, ''); if (m.phase === 'goal' || m.phase === 'inbound') settle(m, c); }
  out.left = out.action || out.side < 0; out.right = out.action || out.side > 0; return out; // both tyres, or only the one on that side
}
