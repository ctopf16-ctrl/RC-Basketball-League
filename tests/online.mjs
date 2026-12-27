// Shared by the online tests: every game, a room of people with a pretend connection between them on a pretend clock, and pretend players.
import { Match as Roof, STEP } from '../js/sim.js';
import { Match as Twin } from '../twinstick/js/sim.js';
import { Match as Box } from '../shoebox/js/sim.js';
import { ROOFTOP, TWINSTICK, SHOEBOX } from '../net/state.js';
import { Sync } from '../net/sync.js';
export { Roof, Twin, Box, STEP };

export const GAMES = [
  ['aim', Roof, { shot: 'aim' }, ROOFTOP], ['flip', Roof, { shot: 'flip' }, ROOFTOP], ['pop', Roof, { shot: 'pop' }, ROOFTOP],
  ['jump', Roof, { shot: 'jump' }, ROOFTOP], ['ramp', Roof, { shot: 'ramp' }, ROOFTOP], ['oop', Roof, { shot: 'oop' }, ROOFTOP],
  ['quick', Twin, { shot: 'flip' }, TWINSTICK], ['sling', Twin, { shot: 'aim' }, TWINSTICK], ['shoebox', Box, {}, SHOEBOX],
  ['blocks', Box, { rules: 'blocks' }, SHOEBOX], ['tow', Box, { rules: 'tow' }, SHOEBOX],
];
export const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

// seats: the car of each person, the host first; null for somebody who only watches. Guests only have a line to the host.
export function room(Match, o, game, { lag = 0.06, jitter = 0.02, loss = 0.05, seed = 5, seats = [0, 1], size = 1, patience } = {}) {
  let t = 100, r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, real = performance.now; performance.now = () => t * 1000;
  const people = seats.filter((c) => c !== null), post = [], w = { cut: seats.map(() => false), sent: { fast: 0, sure: 0, n: 0, most: 0 }, get t() { return t; } };
  const make = (k) => new Sync(new Match({ size, seed: k ? 0 : seed, humans: people, minutes: 2, ...o }), { host: !k, me: seats[k], people, game, patience, send: (d, sure) => {
    const text = JSON.stringify(d); if (!k) { w.sent[sure ? 'sure' : 'fast'] += text.length; if (!sure) { w.sent.n++; w.sent.most = Math.max(w.sent.most, text.length); } }
    for (const to of k ? [0] : seats.keys()) { if (to === k || w.cut[k] || w.cut[to] || (!sure && rnd() < loss)) continue; post.push({ from: k, to, at: t + lag + rnd() * jitter, d: text }); }
  } });
  const sides = seats.map((_, k) => make(k)), acc = seats.map(() => 0); w.events = seats.map(() => []); w.asleep = seats.map(() => false);
  const frame = (dt, inputs) => {
    t += dt; post.sort((a, b) => a.at - b.at); while (post.length && post[0].at <= t) { const p = post.shift(); if (p.to || seats[p.from] !== null) sides[p.to].receive(JSON.parse(p.d), seats[p.from]); }
    sides.forEach((s, k) => { if (w.asleep[k]) return; s.begin(dt); acc[k] += dt; while (acc[k] >= STEP) { if (!s.waiting) s.step(inputs[k]?.(s.m)); acc[k] -= STEP; } s.flush(); w.events[k].push(...s.m.events.splice(0)); });
  };
  return Object.assign(w, { sides, host: sides[0], guest: sides[1], frame, reload(k) { for (let i = post.length; i--;) if (post[i].from === k || post[i].to === k) post.splice(i, 1); sides[k] = make(k); w.events[k] = []; }, end: () => { performance.now = real; } });
}
export const pair = (Match, o, game, { humans = [0, 1], ...more } = {}) => room(Match, o, game, { seats: humans, ...more });
export const roofGo = (k) => () => ({ steer: Math.sin(k + performance.now() / 700) * 0.8, throttle: 1, drift: false, left: Math.floor(performance.now() / 900) % 3 === 0, right: Math.floor(performance.now() / 900) % 3 === 0, aim: 0.5, bend: null });
export const boxGo = (k) => () => ({ aim: { x: Math.cos(k * 3 + performance.now() / 800), z: Math.sin(k * 2 + performance.now() / 600) }, btn: Math.floor(performance.now() / 400) % 3 === 0 });

// two sticks: weave, and let go of one or both now and then. The controls count how often each was let go
export const twinGo = (k) => () => { const t = performance.now() / 1000 + k * 0.4, n = Math.floor(t / 1.1), up = t % 1.1 < 0.8, dir = n % 4 === 3 ? -0.8 : 1, one = n % 3 === 0, l = up ? dir * (0.7 + 0.3 * Math.sin(t)) : 0, r = up || one ? dir : 0, c = n + (up ? 0 : 1), cr = c - Math.floor((c + 2) / 3); return { steer: 0, throttle: 0, twin: [l, r, dir, dir, c % 4, cr % 4] }; };
export const goFor = (game) => game === SHOEBOX ? boxGo : game === TWINSTICK ? twinGo : roofGo;
export const quietFor = (game) => () => (game === SHOEBOX ? { aim: null, btn: false } : game === TWINSTICK ? { twin: [0, 0, 0, 0, 0, 0] } : { steer: 0, throttle: 0, aim: 0.5, bend: null });
