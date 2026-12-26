import { Match, STEP } from './sim.js';
import { Stage } from './render.js';
import { TEAMS } from './config.js';
import * as audio from './audio.js';
const $ = (id) => document.getElementById(id), body = document.body, coarse = matchMedia('(pointer: coarse)').matches;
const save = { mode: '1', skill: '0', minutes: '2', sound: true, calm: matchMedia('(prefers-reduced-motion: reduce)').matches }; try { Object.assign(save, JSON.parse(localStorage.getItem('shoebox') || '{}')); } catch {}
const keep = () => { try { localStorage.setItem('shoebox', JSON.stringify(save)); } catch {} };
let stage, m, acc = 0, last = 0, view = 'menu', noteT = 0, pace = 1;
try { stage = new Stage($('view'), coarse); } catch (e) { $('nogl').hidden = false; throw e; }
document.querySelectorAll('.cut').forEach(h => { h.setAttribute('aria-label', h.textContent); h.innerHTML = [...h.textContent].map((c, i) => c === ' ' ? ' ' : `<i aria-hidden="true" style="--r:${[-4, 3, -2, 5, -3, 2, 4][i % 7]}deg;--n:${i % 3}">${c}</i>`).join(''); });
const show = (v) => { view = v; body.dataset.view = v; document.querySelectorAll('[data-screen]').forEach(s => { s.hidden = s.dataset.screen !== v; }); };
const start = (o) => { m = new Match(o); stage.setCars(m); acc = 0; };
function menu(v = 'menu') { if (!m || !m.allBots) start({ size: 2, skill: 1, minutes: 5, allBots: true }); clear(); show(v); }
function play() { audio.wake(); keep(); clear(); const practice = save.mode === '0'; pace = 1; start({ size: +save.mode || 1, skill: +save.skill, minutes: +save.minutes, practice }); body.dataset.free = practice; $('note').className = ''; count(''); show('play'); hintText(); $('hint').hidden = false; clearTimeout(play.t); play.t = setTimeout(() => { $('hint').hidden = true; }, 8000); if (coarse) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {}); }
const pause = () => { if (view === 'play') { clear(); show('pause'); } };
const acts = { play, again: play, restart: play, how: () => menu('how'), menu: () => menu(), pause, resume: () => { clear(); show('play'); } };
document.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b) { audio.wake(); acts[b.dataset.do](); b.blur(); } });
document.querySelectorAll('[data-pick]').forEach(box => { const k = box.dataset.pick, d = () => { box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(save[k]) === b.value)); $('rules').dataset.free = save.mode === '0'; }; box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { save[k] = b.value; keep(); d(); } }); d(); });
document.querySelectorAll('[data-set]').forEach(i => { const k = i.dataset.set; i.checked = !!save[k]; i.addEventListener('change', () => { save[k] = i.checked; keep(); document.querySelectorAll(`[data-set=${k}]`).forEach(o => { o.checked = i.checked; }); if (k === 'sound') audio.setSound(i.checked); }); }); audio.setSound(save.sound);

// ── controls: a direction and one button ──
const keys = new Set(), KEYS = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', Space: 'btn', ShiftLeft: 'btn', ShiftRight: 'btn', KeyJ: 'btn', KeyE: 'btn', Enter: 'btn' };
const stick = { id: null, x: 0, y: 0, dx: 0, dy: 0 }, mouse = { x: 0, y: 0 }, RAD = 54, base = $('stick'), B = $('act'); let press = null, mouseDown = false, edge = false, kind = coarse ? 'touch' : 'keys', gpWas = false; // edge remembers a tap that starts and ends between two frames
const setKind = (k) => { if (k !== kind) { kind = k; body.dataset.input = k; hintText(); } }; body.dataset.input = kind;
const hintText = () => { $('hint').textContent = { keys: 'Drive with WASD or arrows. Space zips: hit a rival to take the ball. With the ball, hold Space and let go when the cross is on the target.', touch: 'Left thumb drives. Zip into a rival to take the ball. Hold Shoot, let go when the cross is on the target.', mouse: 'Your car follows the pointer. Click to zip. With the ball, hold the button and let go when the cross is on the target.', pad: 'Stick drives, A zips. With the ball, hold A and let go when the cross is on the target.' }[kind]; };
function clear() { keys.clear(); stick.id = press = null; stick.dx = stick.dy = 0; mouseDown = edge = false; if (m) m.cars[0].loading = false; base.classList.remove('on'); base.style.cssText = ''; $('nub').style.transform = ''; B.classList.remove('on'); }
addEventListener('keydown', (e) => { if (view === 'play' && (e.code === 'KeyP' || e.code === 'Escape')) return pause(); if (view === 'pause' && (e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) return acts.resume(); const k = KEYS[e.code]; if (!k || view !== 'play' || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); if (e.repeat) return; setKind('keys'); keys.add(e.code); if (k === 'btn') edge = true; });
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', clear); document.addEventListener('visibilitychange', () => { if (document.hidden) { clear(); pause(); } });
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
for (const t of ['contextmenu', 'gesturestart', 'dblclick', 'selectstart']) document.addEventListener(t, (e) => { if (view === 'play') e.preventDefault(); }); document.addEventListener('touchmove', (e) => { if (view === 'play') e.preventDefault(); }, { passive: false });
const inp = { aim: null, btn: false }, IDLE = { aim: null, btn: false };
function read() {
  const has = (n) => { for (const c of keys) if (KEYS[c] === n) return true; return false; }; let x = (has('r') ? 1 : 0) - (has('l') ? 1 : 0), y = (has('u') ? 1 : 0) - (has('d') ? 1 : 0), push = 1, btn = has('btn') || press !== null || mouseDown || edge;
  if (stick.id !== null) { const l = Math.hypot(stick.dx, stick.dy); if (l > 7) { x = stick.dx; y = -stick.dy; push = Math.min(1, 0.35 + l / RAD * 0.8); } }
  let g = null; try { g = [...(navigator.getGamepads?.() || [])].find(q => q && q.buttons.length > 9); } catch {}
  if (g) { const l = Math.hypot(g.axes[0], g.axes[1]); if (l > 0.25) { setKind('pad'); x = g.axes[0]; y = -g.axes[1]; push = Math.min(1, l * 1.1); } if ([0, 1, 2, 7].some(i => g.buttons[i]?.pressed)) { setKind('pad'); btn = true; } const p = g.buttons[9].pressed; if (p && !gpWas) pause(); gpWas = p; }
  const l = Math.hypot(x, y); inp.aim = l ? stage.toWorld(x / l * push, y / l * push) : null; inp.btn = btn;
  if (kind === 'mouse' && !l) { const f = stage.floorAt(mouse.x, mouse.y), c = m.cars[0].p, dx = f.x - c.x, dz = f.z - c.z, d = Math.hypot(dx, dz), k = Math.min(1, d / 7); inp.aim = d > 2.2 ? { x: dx / d * k, z: dz / d * k } : null; }
  return inp;
}

// ── paper labels ──
const who = (c) => c.human ? 'You' : `${TEAMS[c.team].name} ${c.slot + 1}`, old = {}, put = (id, v) => { if (old[id] !== v) { old[id] = v; $(id).textContent = v; } };
function note(a, b = '', cls = '', t = 1.7) { const e = $('note'); e.className = ''; void e.offsetWidth; e.firstElementChild.textContent = a; e.lastElementChild.textContent = b; e.className = 'on ' + cls; noteT = t; }
const count = (t) => { const c = $('count'); c.className = ''; void c.offsetWidth; c.textContent = t; c.className = t ? 'on' : ''; };
function hud() {
  put('s0', m.score[0]); put('s1', m.score[1]); const t = m.practice || m.overtime ? m.clock : Math.ceil(m.clock); put('clock', (m.overtime ? '+' : '') + Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'));
  const held = m.ball.holder === m.cars[0]; put('act', held ? 'Shoot' : 'Zip'); B.classList.toggle('ball', held); B.classList.toggle('wait', !held && m.cars[0].rest > 0.05);
  body.dataset.double = m.double && !m.overtime; body.dataset.hot = m.hot;
}
function tell(e) { const me = m.cars[0], mine = e.car === me; switch (e.type) {
  case 'basket': { const w = e.by ? who(e.by) : TEAMS[e.team].name, us = e.team === 0; note(e.lit ? (us ? 'On fire!' : 'They’re on fire') : e.dunk ? 'Slam!' : e.swish ? 'Swish!' : e.three ? 'From way out' : e.by ? 'In it goes' : 'Lucky bounce', e.lit ? (us ? `+${e.pts}. Faster car, bigger target` : `+${e.pts}. Score to put them out`) : `${w} +${e.pts}`, 't' + e.team + (e.lit ? ' fire' : ''), e.lit ? 1.9 : 1.3); try { navigator.vibrate?.(e.dunk ? 60 : 30); } catch {} break; }
  case 'shoot': if (mine && !e.grade) note(e.err < 0 ? 'Too soon' : 'Too late', '', 'small', 0.8); break;
  case 'steal': if (mine) note('Got it!', '', 't0 small', 0.8); else if (e.victim === me) note('They took it', '', 't1 small', 0.8); break; case 'swat': if (mine && e.block) note('Blocked!', '', 't0 small', 0.9); break;
  case 'double': note('Double points', 'Last 20 seconds', '', 1.6); break; case 'ready': count('Ready'); break; case 'go': count('Go'); setTimeout(count, 500, ''); break; case 'overtime': note('Extra time', 'Next basket wins', '', 1.6); break; case 'over': setTimeout(results, 1000, m); } }
function results(d) { if (d !== m || view !== 'play') return; clear(); $('verdict').textContent = m.winner ? 'They win' : 'You win'; $('verdict').className = 't' + m.winner; $('final').textContent = `${m.score[0]} – ${m.score[1]}`; $('box').innerHTML = m.cars.map(c => `<tr class="t${c.team}"><th>${who(c)}</th><td>${c.stats.pts}</td><td>${c.stats.makes}/${c.stats.shots}</td><td>${c.stats.steals}</td><td>${c.stats.dunks}</td></tr>`).join(''); show('over'); }
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, Math.max(0, (t - last) / 1000 || 0)); last = t; if (view === 'pause') return;
  const live = view === 'play', i = live ? read() : IDLE, slam = live && !save.calm && m.cars.some(c => c.slam && c.slam.t > 0.42); pace += ((slam ? 0.38 : 1) - pace) * Math.min(1, dt * (slam ? 16 : 7)); // a slam slows down for a moment
  acc += dt * pace; while (acc >= STEP) { m.step(i); acc -= STEP; edge = false; }
  for (const e of m.events.splice(0)) { stage.event(e); if (live) { audio.sound(e, m.cars[0]); tell(e); } } if (live) hud(); if (noteT > 0 && (noteT -= dt) <= 0) $('note').className = '';
  if (m.phase === 'over' && m.allBots && !live) { start({ size: 2, skill: 1, minutes: 5, allBots: true }); }
  stage.draw(m, acc / STEP, dt * pace, { menu: m.allBots, calm: save.calm });
}
addEventListener('resize', () => { stage.resize(); if (view === 'pause') stage.draw(m, 1, 0, { calm: true }); });
document.fonts?.ready.finally(() => { menu(); $('load').remove(); requestAnimationFrame(frame); });
window.game = { get match() { return m; }, stage, save, input: inp };
