// The page around a match: menus, controls, labels and online play. Night Court, Block Party and Junkyard all run on it.
// game: { rules, store: where settings are kept, Stage, audio, teams, words: { zip, ring, slam }, led: draws the scores and the clock (optional) }
import { Match, STEP } from './sim.js';
import { HOT } from './config.js';
import { Sync } from '../../net/sync.js';
import { SHOEBOX } from '../../net/state.js';

export function run({ rules, store, Stage, audio, teams: TEAMS, words, led = (el, t) => { el.textContent = t; } }) {
  const net = new URLSearchParams(location.search).has('net') && parent !== window ? parent.rcnet : null; // inside the online lobby
  const $ = (id) => document.getElementById(id), body = document.body, coarse = matchMedia('(pointer: coarse)').matches;
  const save = { mode: '1', skill: '0', minutes: '2', sound: true, music: true, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, learnt: {} }; try { Object.assign(save, JSON.parse(localStorage.getItem(store) || '{}')); } catch {}
  const keep = () => { try { localStorage.setItem(store, JSON.stringify(save)); } catch {} };
  let stage, m, sync = null, mine = 0, acc = 0, last = 0, view = 'menu', noteT = 0, pace = 1, hold = 0, ripe = false, struck = false, spot = null;
  try { stage = new Stage($('view'), coarse); } catch (e) { $('nogl').hidden = false; throw e; }
  document.querySelectorAll('.cut').forEach(h => { h.setAttribute('aria-label', h.textContent); h.innerHTML = [...h.textContent].map((c, i) => c === ' ' ? ' ' : `<i aria-hidden="true" style="--r:${[-4, 3, -2, 5, -3, 2, 4][i % 7]}deg;--n:${i % 3}">${c}</i>`).join(''); });
  const show = (v) => { view = v; body.dataset.view = v; document.querySelectorAll('[data-screen]').forEach(s => { s.hidden = s.dataset.screen !== v; }); };
  const start = (o) => { m = new Match({ ...o, rules }); stage.setCars(m, mine); acc = 0; };
  function menu(v = 'menu') { if (!m || !m.allBots) start({ size: 2, skill: 1, minutes: 5, allBots: true }); clear(); show(v); }
  function play() { audio.wake(); keep(); clear(); const practice = save.mode === '0'; pace = 1; start({ size: +save.mode || 1, skill: +save.skill, minutes: +save.minutes, practice }); enter(practice); if (coarse) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {}); }
  function enter(practice) { body.dataset.free = practice; $('note').className = ''; count(''); show('play'); hold = 0; ripe = false; spot = null; }
  const pause = () => { if (view === 'play') { clear(); show('pause'); } };
  const acts = { play, again: play, restart: play, how: () => menu('how'), menu: () => menu(), pause, resume: () => { clear(); show('play'); } };
  if (net) Object.assign(acts, { again: () => net.again(), menu: () => net.lobby() });
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b) { audio.wake(); acts[b.dataset.do](); b.blur(); } });
  document.querySelectorAll('[data-pick]').forEach(box => { const k = box.dataset.pick, d = () => { box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(save[k]) === b.value)); $('rules').dataset.free = save.mode === '0'; }; box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { save[k] = b.value; keep(); d(); } }); d(); });
  document.querySelectorAll('[data-set]').forEach(i => { const k = i.dataset.set; i.checked = !!save[k]; i.addEventListener('change', () => { save[k] = i.checked; keep(); document.querySelectorAll(`[data-set=${k}]`).forEach(o => { o.checked = i.checked; }); if (k === 'sound') audio.setSound(i.checked); if (k === 'music') audio.setMusic?.(i.checked); if (k === 'calm') body.dataset.calm = save.calm; }); }); body.dataset.calm = !!save.calm; audio.setSound(save.sound); audio.setMusic?.(save.music);

  for (const t of ['pointerdown', 'touchend', 'keydown']) document.addEventListener(t, () => audio.wake()); // iPhones only count the end of a touch

  // ── controls: a direction and one button ──
  const keys = new Set(), KEYS = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', Space: 'btn', ShiftLeft: 'btn', ShiftRight: 'btn', KeyJ: 'btn', KeyE: 'btn', Enter: 'btn' };
  const stick = { id: null, x: 0, y: 0, dx: 0, dy: 0 }, mouse = { x: 0, y: 0 }, RAD = 54, base = $('stick'), B = $('act'); let press = null, mouseDown = false, edge = false, kind = coarse ? 'touch' : 'keys', gpWas = false; // edge remembers a tap that starts and ends between two frames
  const setKind = (k) => { if (k !== kind) { kind = k; body.dataset.input = k; spot = null; } }; body.dataset.input = kind;
  // One short tip at a time, for whatever is happening right now. Each goes away for good once you have done it a couple of times.
  const TIPS = { ball: 1, take: 2, shoot: 3, slam: 1, block: 3 }, know = (k) => (save.learnt[k] || 0) >= TIPS[k], learn = (k) => { if (!know(k)) { save.learnt[k] = (save.learnt[k] || 0) + 1; keep(); } };
  function tip() {
    const me = m.cars[mine], h = m.ball.holder, b = { keys: 'Space', touch: 'Shoot', mouse: 'the mouse button', pad: 'A' }[kind], z = { keys: 'press Space', touch: 'tap ' + words.zip, mouse: 'click', pad: 'press A' }[kind];
    if (m.phase !== 'play') return m.phase === 'ready' && !know('ball') ? { keys: 'Drive with WASD or the arrows', touch: 'Your left thumb drives', mouse: 'Your car follows the pointer', pad: 'The stick drives' }[kind] : '';
    if (h === me) { if (me.slam) return ''; if (!know('shoot')) return me.loading ? (ripe ? 'Now! Let go' : 'Wait for the cross to reach the hoop') : Math.hypot((me.team ? -35 : 35) - me.p.x, me.p.z) > 30 ? 'Drive to the hoop with the arrow' : `Hold ${b}, let go when the cross is in the hoop`; return !know('slam') && !me.loading ? 'Drive up a flashing ramp to slam' : ''; }
    if (!know('block') && !h && m.threat(me)) { if (m.rules.hook) return me.reel > 0 ? '' : m.inReach(me) ? `Now! ${z[0].toUpperCase() + z.slice(1).replace(words.zip, 'Hook')}` : 'Get under the ball'; if (m.rules.vault) return !me.vault ? 'Drive up a ramp to block it' : m.inReach(me) ? `Now! ${z[0].toUpperCase() + z.slice(1).replace(words.zip, 'Swat')}` : ''; }
    if (h && h.team !== me.team) return know('take') ? '' : h.safe > 0.05 ? `${words.ring}: safe for now. Stay close` : `Get close, then ${z} to take the ball`;
    return !h && !know('ball') ? 'Drive to the ball' : '';
  }
  function clear() { keys.clear(); stick.id = press = null; stick.dx = stick.dy = 0; mouseDown = edge = false; if (m && !net) m.cars[0].loading = false; base.classList.remove('on'); base.style.cssText = ''; $('nub').style.transform = ''; B.classList.remove('on'); }
  addEventListener('keydown', (e) => { if (view === 'play' && (e.code === 'KeyP' || e.code === 'Escape')) return pause(); if (view === 'pause' && (e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) return acts.resume(); const k = KEYS[e.code]; if (!k || view !== 'play' || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); if (e.repeat) return; setKind('keys'); keys.add(e.code); if (k === 'btn') edge = true; });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', clear); document.addEventListener('visibilitychange', () => { if (document.hidden) { clear(); if (!net) pause(); } });
  // touch: left half is a stick that appears under the thumb, right half is all one big button
  const zone = $('zone');
  zone.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') { setKind('mouse'); mouse.x = e.clientX; mouse.y = e.clientY; mouseDown = edge = true; try { zone.setPointerCapture(e.pointerId); } catch {} return; }
    setKind('touch'); if (e.clientX < innerWidth / 2) { if (stick.id !== null) return; Object.assign(stick, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }); base.classList.add('on'); base.style.left = e.clientX + 'px'; base.style.top = e.clientY + 'px'; } else if (press === null) { press = e.pointerId; edge = true; B.classList.add('on'); }
  });
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; return; } if (e.pointerId !== stick.id) return;
    stick.dx = e.clientX - stick.x; stick.dy = e.clientY - stick.y; const l = Math.hypot(stick.dx, stick.dy); if (l > RAD) { const k = RAD / l; stick.x = e.clientX - stick.dx * k; stick.y = e.clientY - stick.dy * k; stick.dx *= k; stick.dy *= k; base.style.left = stick.x + 'px'; base.style.top = stick.y + 'px'; } // the base trails a wandering thumb, so turning back is instant
    $('nub').style.transform = `translate(${stick.dx}px,${stick.dy}px)`;
  });
  const up = (e) => { if (e.pointerType === 'mouse') { if (!e.buttons) mouseDown = false; return; } if (e.pointerId === stick.id) { stick.id = null; stick.dx = stick.dy = 0; base.classList.remove('on'); base.style.cssText = ''; $('nub').style.transform = ''; } if (e.pointerId === press) { press = null; B.classList.remove('on'); } }; for (const t of ['pointerup', 'pointercancel']) addEventListener(t, up);
  for (const t of ['contextmenu', 'gesturestart', 'dblclick', 'selectstart']) document.addEventListener(t, (e) => { if (view === 'play') e.preventDefault(); }); document.addEventListener('touchmove', (e) => { if (view === 'play' && e.cancelable) e.preventDefault(); }, { passive: false });
  const inp = { aim: null, btn: false }, IDLE = { aim: null, btn: false };
  function read() {
    const has = (n) => { for (const c of keys) if (KEYS[c] === n) return true; return false; }; let x = (has('r') ? 1 : 0) - (has('l') ? 1 : 0), y = (has('u') ? 1 : 0) - (has('d') ? 1 : 0), push = 1, btn = has('btn') || press !== null || mouseDown || edge;
    if (stick.id !== null) { const l = Math.hypot(stick.dx, stick.dy); if (l > 7) { x = stick.dx; y = -stick.dy; push = Math.min(1, 0.35 + l / RAD * 0.8); } }
    let g = null; try { g = [...(navigator.getGamepads?.() || [])].find(q => q && q.buttons.length > 9); } catch {}
    if (g) { const l = Math.hypot(g.axes[0], g.axes[1]); if (l > 0.25) { setKind('pad'); x = g.axes[0]; y = -g.axes[1]; push = Math.min(1, l * 1.1); } if ([0, 1, 2, 7].some(i => g.buttons[i]?.pressed)) { setKind('pad'); btn = true; } const p = g.buttons[9].pressed; if (p && !gpWas) pause(); gpWas = p; }
    const l = Math.hypot(x, y); inp.aim = l ? stage.toWorld(x / l * push, y / l * push) : null; inp.btn = btn;
    if (kind === 'mouse' && !l) { const f = stage.floorAt(mouse.x, mouse.y), c = m.cars[mine].p, dx = f.x - c.x, dz = f.z - c.z, d = Math.hypot(dx, dz), k = Math.min(1, d / 7); inp.aim = d > 2.2 ? { x: dx / d * k, z: dz / d * k } : null; }
    return inp;
  }

  // ── labels ──
  const who = (c) => c === m.cars[mine] ? 'You' : c.human ? 'Your friend' : `${TEAMS[c.team].one || TEAMS[c.team].name} ${c.slot + 1}`, old = {}, put = (id, v) => { if (old[id] !== v) { old[id] = v; $(id).textContent = v; } }, bulbs = (id, v) => { v = String(v); if (old[id] !== v) { old[id] = v; led($(id), v); } };
  function note(a, b = '', cls = '', t = 1.7) { const e = $('note'); e.className = ''; void e.offsetWidth; e.firstElementChild.textContent = a; e.lastElementChild.textContent = b; e.className = 'on ' + cls; noteT = t; }
  const count = (t) => { const c = $('count'); c.className = ''; void c.offsetWidth; c.textContent = c.dataset.t = t; c.className = t ? 'on' : ''; };
  function hud() {
    bulbs('s0', m.score[0]); bulbs('s1', m.score[1]); const t = m.practice || m.overtime ? m.clock : Math.ceil(m.clock); bulbs('clock', (m.overtime ? '+' : '') + Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'));
    const me = m.cars[mine], held = m.ball.holder === me; const load = held && me.loading, l = load && m.lob(me), now = !!l && l.grade > 0; if (now && !ripe) { audio.sound({ type: 'ripe' }); buzz(12); } ripe = now;
    const up = !held && (m.rules.hook ? m.threat(me) : me.vault), hit = up && m.inReach(me), dry = up && (m.rules.hook ? me.reel > 0 : me.swung); if (hit && !struck) { audio.sound({ type: 'ripe' }); buzz(12); } struck = hit;
    put('act', load ? (now ? 'Let go' : 'Wait') : held ? 'Shoot' : up ? (m.rules.hook ? (dry ? 'Reeling' : 'Hook') : 'Swat') : words.zip); B.classList.toggle('ball', held); B.classList.toggle('now', now || hit); B.classList.toggle('wait', up ? dry : !held && me.rest > 0.05);
    body.dataset.double = m.double && !m.overtime; body.dataset.hot = m.hot;
    const t2 = noteT > 0 && !now ? '' : tip(); put('hint', t2); $('hint').classList.toggle('now', now || hit); $('hint').hidden = !t2;
    for (const i of [0, 1]) { const n = m.lastTeam === i ? Math.min(HOT.need, m.streak) : 0, e = $('f' + i); if (e.dataset.n !== String(n)) e.dataset.n = n; } // baskets in a row
    if (kind === 'touch') { const r = spot || (spot = B.getBoundingClientRect()), under = (p) => { const q = stage.onScreen(p); return q.x > r.left - 18 && q.y > r.top - 18; }; B.classList.toggle('thin', under(me.p) || under(m.ball.p)); } // see through the button when play is behind it
  }
  const buzz = (n) => { try { if (kind === 'touch') navigator.vibrate?.(n); } catch {} };
  function tell(e) { const me = m.cars[mine], own = e.car === me; switch (e.type) {
    case 'basket': { const w = e.by ? who(e.by) : TEAMS[e.team].name, us = e.team === me.team; note(e.lit ? (us ? 'On fire!' : 'They’re on fire') : e.dunk ? 'Slam!' : e.swish ? 'Swish!' : e.three ? 'From way out' : e.by ? 'In it goes' : 'Lucky bounce', e.lit ? (us ? `+${e.pts}. Faster car, bigger target` : `+${e.pts}. Score to put them out`) : `${w} +${e.pts}`, 't' + e.team + (e.lit ? ' fire' : ''), e.lit ? 1.9 : 1.3); buzz(e.dunk ? 60 : 30); const sc = $('s' + e.team); sc.classList.remove('pop'); void sc.offsetWidth; sc.classList.add('pop'); if (e.by === me) learn(e.dunk ? 'slam' : 'shoot'); break; }
    case 'shoot': if (own && !e.grade) note(e.err < 0 ? 'Too soon' : 'Too late', '', 'small', 0.8); break;
    case 'grab': if (own) learn('ball'); break;
    case 'steal': if (own) { learn('take'); note('Got it!', '', `t${me.team} small`, 0.8); } else if (e.victim === me) note('They took it', '', `t${1 - me.team} small`, 0.8); if (own || e.victim === me) { buzz(25); if (!save.calm && !sync) hold = 0.07; } break; case 'swat': if (own && e.block) { note('Blocked!', '', `t${me.team} small`, 0.9); learn('block'); buzz(40); if (!save.calm && !sync) hold = 0.06; } else if (e.victim === me) note('They blocked it', '', `t${1 - me.team} small`, 0.9); break;
    case 'double': note('Double points', 'Last 20 seconds', '', 1.6); break; case 'ready': count('Ready'); break; case 'go': count('Go'); setTimeout(count, 500, ''); break; case 'overtime': note('Extra time', 'Next basket wins', '', 1.6); break; case 'over': setTimeout(results, 1000, m); } }
  function results(d) { if (d !== m || (view !== 'play' && !(net && view === 'pause'))) return; clear(); net?.over(); $('verdict').textContent = m.winner === m.cars[mine].team ? 'You win' : 'They win'; $('verdict').className = 't' + m.winner; led($('final'), `${m.score[0]} – ${m.score[1]}`); $('box').innerHTML = m.cars.map(c => `<tr class="t${c.team}"><th>${who(c)}</th><td>${+c.stats.pts}</td><td>${+c.stats.makes}/${+c.stats.shots}</td><td>${+c.stats.steals}</td><td>${+c.stats.blocks}</td><td>${+c.stats.dunks}</td></tr>`).join(''); show('over'); }
  function frame(t) {
    requestAnimationFrame(frame); const dt = Math.min(0.05, Math.max(0, (t - last) / 1000 || 0)); last = t; if (view === 'idle' || (view === 'pause' && !sync)) return;
    const play = view === 'play', live = play || (sync && view === 'pause'), i = play ? read() : IDLE, wait = sync && (sync.waiting || net.hold), slam = live && !sync && !save.calm && m.cars.some(c => c.slam && c.slam.t > 0.42); pace += ((slam ? 0.38 : 1) - pace) * Math.min(1, dt * (slam ? 16 : 7)); // a slam slows down for a moment
    sync?.begin(dt); hold -= dt; if (hold <= 0) acc += dt * pace; // hold: a tiny freeze when the ball is taken
    while (acc >= STEP) { if (!sync) m.step(i); else if (!wait) sync.step(i); acc -= STEP; edge = false; }
    if (sync) { sync.flush(); net.waiting(wait); }
    for (const e of m.events.splice(0)) { stage.event(e); if (live) { audio.sound(e, m.cars[mine]); tell(e); } } if (live) hud(); if (noteT > 0 && (noteT -= dt) <= 0) $('note').className = '';
    if (m.phase === 'over' && m.allBots && !live) { start({ size: 2, skill: 1, minutes: 5, allBots: true }); }
    const draw = () => stage.draw(m, Math.min(1, acc / STEP), dt * pace, { me: mine, menu: m.allBots, calm: save.calm }); if (sync) sync.draw(draw); else draw();
  }
  addEventListener('resize', () => { spot = null; stage.resize(); if (view === 'pause') stage.draw(m, 1, 0, { calm: true }); });
  // ── online: the lobby page starts and stops the match, and passes the messages ──
  function online() {
    body.dataset.net = ''; for (const b of document.querySelectorAll('[data-do=menu]')) b.textContent = 'Back to the lobby'; $('pauseName').textContent = 'Still playing'; start({ practice: true }); show('idle');
    net.attach({
      look: () => ({}),
      start(o) {
        audio.wake(); mine = o.me; pace = 1; clear(); stage.side(o.options.humans && mine >= o.options.size); start(o.options); sync = new Sync(m, { host: o.host, me: o.me, other: o.other, game: SHOEBOX, send: net.send });
        const t = m.cars[mine].team; body.dataset.team = t; enter(false); note('You are ' + TEAMS[t].name, m.cars[o.other].team === t ? 'Your friend is with you' : 'Your friend is ' + TEAMS[1 - t].name, 't' + t, 2.2);
      },
      receive: (d) => sync?.receive(d),
      stop() { sync = null; clear(); show('idle'); },
    });
  }
  document.fonts?.ready.finally(() => { if (net) online(); else menu(); $('load').remove(); requestAnimationFrame(frame); });
  window.game = { get match() { return m; }, stage, save, input: inp };
}
