// Computer drivers against each other, to see whether a change made them better. No screen, a few seconds for forty matches.
//   node tools/arena.mjs aim                          today's drivers against the ones from before (OLD, below), Pro, 1v1
//   node tools/arena.mjs flip new:2 new:1 size=2 n=60 All-star against Pro, 2v2, sixty matches. Levels: 0 Rookie, 1 Pro, 2 All-star
//   node tools/arena.mjs aim new:1 none               against parked cars
// On another court: court=towers (the names are in courts/roof.js and courts/box.js)
// Games: aim flip pop jump ramp oop quick sling night blocks yard air. Also: minutes=3 seed=1 jobs=2 old=<commit> json=1
// Sides swap every other match. "wins" counts from the first one's side, and ± is the usual margin of error on it.
import { registerHooks } from 'node:module';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const OLD = '6dfa7ce'; // the drivers before they were redesigned
const ROOT = new URL('../', import.meta.url), root = fileURLToPath(ROOT);
export const GAMES = {
  aim: ['js/', { shot: 'aim' }], flip: ['js/', { shot: 'flip' }], pop: ['js/', { shot: 'pop' }], jump: ['js/', { shot: 'jump' }], ramp: ['js/', { shot: 'ramp' }], oop: ['js/', { shot: 'oop' }],
  quick: ['twinstick/js/', { shot: 'flip' }], sling: ['twinstick/js/', { shot: 'aim' }],
  night: ['shoebox/js/', { rules: 'classic' }], blocks: ['shoebox/js/', { rules: 'blocks' }], yard: ['shoebox/js/', { rules: 'tow' }], air: ['bigair/js/', {}],
};
const idle = { steer: 0, throttle: 0, x: 0, y: 0, aim: null, btn: false };

// Every sim.js asks its own bots.js what to do. Here it asks `arena` instead, which picks the driver for that side.
// A file with ?old on it comes out of git as it was at `rev`, and so does every bots file it uses.
let rev = OLD;
registerHooks({
  resolve(spec, ctx, next) {
    if (spec === './bots.js' && /\/sim\.js$/.test(ctx.parentURL || '')) return { url: 'arena:brain', format: 'module', shortCircuit: true };
    const r = next(spec, ctx); if (/\?old$/.test(ctx.parentURL || '') && /\/(bots|brain)[^/]*\.js$/.test(r.url)) return { ...r, url: r.url + '?old' }; return r;
  },
  load(url, ctx, next) {
    if (url === 'arena:brain') return { format: 'module', shortCircuit: true, source: 'export const think = (m, c, dt) => globalThis.arena(m, c, dt);' };
    if (url.endsWith('?old')) return { format: 'module', shortCircuit: true, source: execFileSync('git', ['show', `${rev}:${url.slice(ROOT.href.length, -4)}`], { cwd: root, encoding: 'utf8' }) };
    return next(url, ctx);
  },
});

// One match. a, b: ['new' | 'old' | 'none', level]. a drives side `side`.
export async function load(game, old = OLD) {
  rev = old; const [dir] = GAMES[game], at = (f) => new URL(dir + f, ROOT).href, { Match, STEP } = await import(at('sim.js'));
  const brains = { new: (await import(at('bots.js'))).think, old: null, none: () => idle }; return { Match, STEP, brains, async need(k) { if (k === 'old' && !brains.old) brains.old = (await import(at('bots.js') + '?old')).think; } };
}
export function play(kit, game, a, b, { side = 0, size = 1, minutes = 3, seed = 1, court = 'home', each = null } = {}) {
  const { Match, STEP, brains } = kit, who = side ? [b, a] : [a, b], m = new Match({ ...GAMES[game][1], size, minutes, seed, court, allBots: true, skill: Math.max(a[1], b[1]) });
  globalThis.arena = (m, c, dt) => { const [k, level] = who[c.team], was = m.skill; m.skill = level; const o = brains[k](m, c, dt); m.skill = was; return o; };
  const n = [0, 1].map(() => ({ pts: 0, shot: 0, made: 0, dunk: 0, three: 0, steal: 0, block: 0, flip: 0, pass: 0, throw: 0, held: 0, still: 0 })), log = { quiet: 0, wall: 0, t: 0 }; let since = 0; const spot = m.cars.map((c) => ({ x: c.p.x, z: c.p.z ?? c.p.y, t: 0 }));
  while (m.phase !== 'over' && log.t < minutes * 60 + 400) {
    m.step(); log.t += STEP; if (each) each(m); const h = m.owner ?? m.ball.holder; if (h) n[h.team].held += STEP; if (m.phase === 'play') { since += STEP; log.quiet = Math.max(log.quiet, since); }
    m.cars.forEach((c, i) => { const s = spot[i], z = c.p.z ?? c.p.y; if (Math.hypot(c.p.x - s.x, z - s.z) > 3 || m.phase !== 'play') Object.assign(s, { x: c.p.x, z, t: 0 }); else if ((s.t += STEP) > 2) n[c.team].still += STEP; if (c.p.y > 3 && c.grounded) log.wall += STEP; });
    for (const e of m.events.splice(0)) {
      const t = e.car?.team; if (e.type === 'shoot' || e.type === 'leap' && game !== 'jump' && GAMES[game][0] === 'shoebox/js/' || e.type === 'slam' || e.type === 'hit') { n[t].shot++; since = 0; }
      if (e.type === 'basket') { const q = n[e.team]; q.pts += e.pts; q.made++; q.dunk += !!(e.dunk || e.slam || e.alley); q.three += e.pts === 3; since = 0; }
      if (e.type === 'steal') n[t].steal++; if (e.type === 'block' || (e.type === 'swat' && e.block)) n[t].block++; if (e.type === 'flip' || e.type === 'zip') n[t].flip++; if (e.type === 'pass' || e.type === 'lob') n[t].pass++; if (e.type === 'throw') n[t].throw++;
    }
  }
  const s = m.score, mine = { ...n[side], pts: s[side] }, theirs = { ...n[1 - side], pts: s[1 - side] }; return { win: m.phase !== 'over' ? 0.5 : +(m.winner === side), ot: +m.overtime, done: m.phase === 'over', mine, theirs, ...log };
}

const driver = (s, level) => { const [k, l] = s.split(':'); return [k, +(l ?? level)]; };
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), o = Object.fromEntries(args.filter((a) => a.includes('=')).map((a) => a.split('='))), [game, A = 'new:1', B = 'old:' + driver(A, 1)[1]] = args.filter((a) => !a.includes('='));
  if (!GAMES[game]) { console.log('which game? ' + Object.keys(GAMES).join(' ')); process.exit(1); }
  const a = driver(A, 1), b = driver(B, a[1]), size = +(o.size || (game === 'oop' ? 2 : 1)), n = +(o.n || 40), minutes = +(o.minutes || 3), seed = +(o.seed || 1), jobs = Math.min(+(o.jobs || 2), n), old = o.old || OLD;
  if (o.part) { const [i, k] = o.part.split('/').map(Number), kit = await load(game, old), rows = []; await kit.need(a[0]); await kit.need(b[0]); for (let j = i; j < n; j += k) rows.push(play(kit, game, a, b, { side: j % 2, size, minutes, court: o.court, seed: seed * 1000 + (j >> 1) })); console.log(JSON.stringify(rows)); }
  else {
    const t0 = Date.now(), rows = (await Promise.all(Array.from({ length: jobs }, (_, i) => new Promise((done, fail) => { let s = ''; const p = spawn(process.execPath, [fileURLToPath(import.meta.url), ...args.filter((q) => !q.startsWith('part=')), `part=${i}/${jobs}`], { stdio: ['ignore', 'pipe', 'inherit'] }); p.stdout.on('data', (d) => { s += d; }); p.on('close', (c) => c ? fail(new Error('a match broke')) : done(JSON.parse(s))); })))).flat();
    const avg = (f) => rows.reduce((q, r) => q + f(r), 0) / rows.length, w = avg((r) => r.win), out = { wins: +(w * 100).toFixed(0), err: +(196 * Math.sqrt(w * (1 - w) / rows.length)).toFixed(0), margin: +avg((r) => r.mine.pts - r.theirs.pts).toFixed(1), n: rows.length, ot: +avg((r) => r.ot).toFixed(2), quiet: +Math.max(...rows.map((r) => r.quiet)).toFixed(1), stuck: rows.filter((r) => !r.done).length };
    if (o.json) console.log(JSON.stringify({ ...out, mine: Object.fromEntries(Object.keys(rows[0].mine).map((k) => [k, avg((r) => r.mine[k])])), theirs: Object.fromEntries(Object.keys(rows[0].mine).map((k) => [k, avg((r) => r.theirs[k])])) }));
    else {
      console.log(`${game} ${size}v${size}${o.court ? ' on ' + o.court : ''}, ${out.n} matches of ${minutes} min: ${A} wins ${out.wins}% ±${out.err} against ${B}, by ${out.margin} points. Overtime ${out.ot}, longest without a try ${out.quiet} s${out.stuck ? `, NEVER ENDED: ${out.stuck}` : ''} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
      for (const [q, k] of [[A, 'mine'], [B, 'theirs']]) console.log('  ' + q.padEnd(7) + Object.keys(rows[0][k]).map((f) => `${f} ${avg((r) => r[k][f]).toFixed(1)}`).join('  '));
    }
  }
}
