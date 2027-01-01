// Which button does what on an Xbox controller, for each game. No page or browser needed here, so the tests and the publishing job use it too.
// The choice everybody gets is in controls.json, next to this file. It is changed on the page /controls/.
export const OWN = false; // true: every player sets their own. false, for now: one set for everybody, and only the developer's page (/controls/?dev) can change it

export const NAMES = { A: 'A', B: 'B', X: 'X', Y: 'Y', LB: 'LB', RB: 'RB', LT: 'LT', RT: 'RT', VIEW: 'View', L3: 'Left stick click', R3: 'Right stick click', DU: 'D-pad up', DD: 'D-pad down', DL: 'D-pad left', DR: 'D-pad right', LU: 'Left stick up', LD: 'Left stick down', LL: 'Left stick left', LR: 'Left stick right', RU: 'Right stick up', RD: 'Right stick down', RL: 'Right stick left', RR: 'Right stick right' };
export const BUTTONS = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'VIEW', null, 'L3', 'R3', 'DU', 'DD', 'DL', 'DR']; // in the browser's order. The Menu button (9) always pauses
const STICK = /^[LR][UDLR]$/, onStick = (i, s) => STICK.test(i) && i[0] === s;

const court = { left: 'Roll left', right: 'Roll right', drift: 'Drift', go: 'Go', back: 'Back up', cam: 'Change camera' }, wheels = { both: 'Flip both sides', left: 'Flip the left side', right: 'Flip the right side', cam: 'Change camera' };
// acts: what there is to press. set: what it is until somebody changes it. move: the stick that drives. shoot: the other stick shoots
export const GAMES = {
  aim: { name: 'Long Shot', type: 'classic', page: 'index.html?v=aim', acts: { both: 'Flip. With the ball: shoot, or tap to pass', ...court, left: 'Roll left. With the ball: tap to roll, hold for a hook shot', right: 'Roll right. With the ball: tap to roll, hold for a hook shot', jump: 'Jump forward, with or without the ball' }, set: { move: 'L', shoot: true, both: ['A', 'B', 'LB+RB'], left: ['LB'], right: ['RB'], drift: ['X'], go: [], back: [], cam: ['Y'], jump: ['LT', 'RT'] } },
  jump: { name: 'Jump Slam', type: 'dunk', page: 'index.html?v=jump', acts: { both: 'Flip. With the ball: hold, let go to jump, tap to slam', ...court }, set: { move: 'L', both: ['A', 'B', 'LB+RB'], left: ['LB'], right: ['RB'], drift: ['X'], go: [], back: [], cam: ['Y'] } },
  blocks: { name: 'Block Party', type: 'street', page: 'shoebox/index.html?v=blocks', acts: { act: 'Zip, shoot, swat' }, set: { move: 'L', act: ['A', 'B', 'X', 'RB', 'RT'] } },
  pop: { name: 'Pop Shot', type: 'classic', page: 'index.html?v=pop', acts: { both: 'Flip. On defence with the stick at rest: a high jump. With the ball: pop it up, then hit it', ...court, left: 'Roll left, with or without the ball', right: 'Roll right, with or without the ball', pass: 'With the ball: pass to the team-mate who lights up' }, set: { move: 'L', both: ['A', 'B', 'LB+RB'], left: ['LB'], right: ['RB'], drift: ['X'], go: [], back: [], cam: ['Y'], pass: ['LT', 'RT'] } },
  oop: { name: 'Alley-Oop', type: 'dunk', page: 'index.html?v=oop', acts: { both: 'Flip. On defence with the stick at rest: a high jump. With the ball: hold, let go to jump, tap to slam', ...court, left: 'Roll left. With the ball: pass', right: 'Roll right. With the ball: alley-oop' }, set: { move: 'L', both: ['A', 'B', 'LB+RB'], left: ['LB'], right: ['RB'], drift: ['X'], go: [], back: [], cam: ['Y'] } },
  junkyard: { name: 'High Rise', type: 'street', page: 'junkyard/index.html', acts: { act: 'Ram, shoot, block' }, set: { move: 'L', act: ['A', 'B', 'X', 'RB', 'RT'] } },
  flip: { name: 'Flip Shot', type: 'classic', page: 'index.html?v=flip', acts: { both: 'Flip. With the ball: shoot', ...court }, set: { move: 'L', both: ['A', 'B', 'LB+RB'], left: ['LB'], right: ['RB'], drift: ['X'], go: [], back: [], cam: ['Y'] } },
  ramp: { name: 'Ramp Slam', type: 'dunk', page: 'index.html?v=ramp', acts: { both: 'Flip. In the air with the ball: slam', ...court }, set: { move: 'L', both: ['A', 'B', 'LB+RB'], left: ['LB'], right: ['RB'], drift: ['X'], go: [], back: [], cam: ['Y'] } },
  shoebox: { name: 'Night Court', type: 'street', page: 'shoebox/index.html', acts: { act: 'Zip, shoot' }, set: { move: 'L', act: ['A', 'B', 'X', 'RB', 'RT'] } },
  quick: { name: 'Quick Flick', type: 'sticks', page: 'twinstick/index.html?v=quick', acts: wheels, set: { both: [], left: ['LB', 'LT'], right: ['RB', 'RT'], cam: ['Y'] } },
  sling: { name: 'Slingshot', type: 'sticks', page: 'twinstick/index.html?v=sling', acts: wheels, set: { both: [], left: ['LB', 'LT'], right: ['RB', 'RT'], cam: ['Y'] } },
  bigair: { name: 'Big Air', type: 'other', page: 'bigair/index.html', acts: { jump: 'Jump, again to flip', jets: 'Jets' }, set: { move: 'L', jump: ['A'], jets: ['B', 'X', 'RB', 'RT'] } },
};
export const MOST = 5; // buttons for one thing

const other = (s) => s === 'L' ? 'R' : 'L';
export const taken = (id, c) => GAMES[id].set.move ? [c.move, ...(c.shoot ? [other(c.move)] : [])] : ['L', 'R']; // sticks that are busy, so their directions can't be buttons
export const spell = (l) => [...new Set(l)].sort((a, b) => Object.keys(NAMES).indexOf(a) - Object.keys(NAMES).indexOf(b)).join('+');
export const say = (b) => b.split('+').map((i) => NAMES[i]).join(' + ');

// one game's buttons with anything odd or missing put right
export function tidy(id, raw) {
  const { acts, set } = GAMES[id], r = raw && typeof raw === 'object' ? raw : {}, c = {}, used = new Set();
  if (set.move) c.move = r.move === 'L' || r.move === 'R' ? r.move : set.move; if ('shoot' in set) c.shoot = typeof r.shoot === 'boolean' ? r.shoot : set.shoot;
  const busy = taken(id, c), good = (b) => { if (typeof b !== 'string') return null; const l = b.split('+'); return l.length < 3 && l.every((i) => Object.hasOwn(NAMES, i) && !busy.some((s) => onStick(i, s))) ? spell(l) : null; };
  for (const a in acts) c[a] = (Array.isArray(r[a]) ? r[a] : set[a]).map(good).filter((b) => b && !used.has(b) && used.add(b)).slice(0, MOST);
  return c;
}
export const all = (raw) => Object.fromEntries(Object.keys(GAMES).map((id) => [id, tidy(id, raw?.[id])]));
// give a button to something. It stops doing what it did before in that game. at: the place in the list it takes, or the end
export function give(id, c, act, bind, at = c[act].length) {
  const n = structuredClone(c); if (at < n[act].length) n[act][at] = null; for (const a in GAMES[id].acts) n[a] = n[a].filter((b) => b !== bind || b === null);
  const i = n[act].indexOf(null); if (i >= 0) n[act][i] = bind; else n[act].push(bind); return tidy(id, n);
}

// What is being pressed, by name. val(input) gives 0 to 1. s remembers between frames, t is the time in milliseconds.
// Two buttons "together" never land on the same frame, so a button that is also half of a pair waits a moment for the other one.
const PAIR = 60, SHORT = 70; // PAIR: how far apart two presses still count as together. SHORT: how long a tap quicker than that lasts
export function presses(id, c, val, s, t) {
  const binds = Object.keys(GAMES[id].acts).flatMap((a) => c[a].map((b) => ({ a, b, l: b.split('+') }))), half = new Set(binds.flatMap((q) => q.l.length > 1 ? q.l : [])), out = Object.fromEntries(Object.keys(GAMES[id].acts).map((a) => [a, 0])); s.keys ??= {}; s.pairs ??= {};
  for (const i of new Set(binds.flatMap((q) => q.l))) {
    const k = s.keys[i] ??= { on: false, at: -1e9, spent: false, till: -1e9 }, v = val(i), on = v > 0.4; k.v = v;
    if (on && !k.on) { k.at = t; k.spent = false; } else if (!on && k.on && half.has(i) && !k.spent && t - k.at < PAIR) k.till = t + SHORT; k.on = on;
  }
  for (const q of binds) if (q.l.length > 1) { const [x, y] = q.l.map((i) => s.keys[i]); s.pairs[q.b] = x.on && y.on && (s.pairs[q.b] || (!x.spent && !y.spent && Math.abs(x.at - y.at) <= PAIR)); if (s.pairs[q.b]) { x.spent = y.spent = true; out[q.a] = 1; } }
  for (const q of binds) if (q.l.length < 2) { const k = s.keys[q.b], v = !half.has(q.b) ? k.v : k.spent ? 0 : k.on ? (t - k.at >= PAIR ? k.v : 0) : t < k.till ? 1 : 0; out[q.a] = Math.max(out[q.a], v); }
  return out;
}

// The words for a game's how-to page
export function words(id, c) {
  const list = (a) => c[a]?.length ? c[a].map(say).join(', ') : 'nothing', w = Object.fromEntries(Object.keys(GAMES[id].acts).map((a) => [a, list(a)])), side = (s) => s === 'L' ? 'left' : 'right';
  if (c.move) w.move = side(c.move)[0].toUpperCase() + side(c.move).slice(1) + ' stick' + (c.go?.length ? `. ${list('go')} to go` : '') + (c.back?.length ? `, ${list('back')} to back up` : '');
  if (id === 'aim') { const s = side(other(c.move)); w.aim = c.shoot ? `Push the ${s} stick with the ball. Further goes further, to a side bends it, let go to shoot` : 'Stick up, down while you hold shoot'; w.keep = (c.shoot ? `Swing the ${s} stick through the middle to the other side` : '') + (c.drift.length ? `${c.shoot ? ', or ' : ''}${list('drift')} while aiming` : ''); }
  return w;
}
