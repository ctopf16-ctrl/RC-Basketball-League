import { Match, STEP } from './sim.js';
import { Stage } from './render.js';
import { TEAMS, SPOON } from './config.js';
import * as audio from './audio.js';
const $ = (id) => document.getElementById(id), body = document.body, coarse = matchMedia('(pointer: coarse)').matches;
const save = { mode: '1', skill: '0', minutes: '2', sound: true, calm: matchMedia('(prefers-reduced-motion: reduce)').matches }; try { Object.assign(save, JSON.parse(localStorage.getItem('shoebox') || '{}')); } catch {}
const keep = () => { try { localStorage.setItem('shoebox', JSON.stringify(save)); } catch {} };
let stage, m, acc = 0, last = 0, view = 'menu', noteT = 0;
try { stage = new Stage($('view'), coarse); } catch (e) { $('nogl').hidden = false; throw e; }
document.querySelectorAll('.cut').forEach(h => { h.setAttribute('aria-label', h.textContent); h.innerHTML = [...h.textContent].map((c, i) => c === ' ' ? ' ' : `<i aria-hidden="true" style="--r:${[-4, 3, -2, 5, -3, 2, 4][i % 7]}deg;--n:${i % 3}">${c}</i>`).join(''); });
const show = (v) => { view = v; body.dataset.view = v; document.querySelectorAll('[data-screen]').forEach(s => { s.hidden = s.dataset.screen !== v; }); };
const start = (o) => { m = new Match(o); stage.setCars(m); acc = 0; };
function menu(v = 'menu') { if (!m || !m.allBots) start({ size: 2, skill: 1, minutes: 5, allBots: true }); clear(); show(v); }
function play() { audio.wake(); keep(); clear(); const practice = save.mode === '0'; start({ size: +save.mode || 1, skill: +save.skill, minutes: +save.minutes, practice }); body.dataset.free = practice; $('note').className = ''; $('count').textContent = ''; show('play'); hintText(); $('hint').hidden = false; clearTimeout(play.t); play.t = setTimeout(() => { $('hint').hidden = true; }, 10000); if (coarse) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {}); }
const pause = () => { if (view === 'play') { clear(); show('pause'); } };
const acts = { play, again: play, restart: play, how: () => menu('how'), menu: () => menu(), pause, resume: () => { clear(); show('play'); } };
document.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b) { audio.wake(); acts[b.dataset.do](); b.blur(); } });
document.querySelectorAll('[data-pick]').forEach(box => { const k = box.dataset.pick, d = () => { box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(save[k]) === b.value)); $('rules').dataset.free = save.mode === '0'; }; box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { save[k] = b.value; keep(); d(); } }); d(); });
document.querySelectorAll('[data-set]').forEach(i => { const k = i.dataset.set; i.checked = !!save[k]; i.addEventListener('change', () => { save[k] = i.checked; keep(); document.querySelectorAll(`[data-set=${k}]`).forEach(o => { o.checked = i.checked; }); if (k === 'sound') audio.setSound(i.checked); }); }); audio.setSound(save.sound);

// ── controls: point, wind, shoot ──
const keys = new Set(), KEYS = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', Space: 'wind', ShiftLeft: 'wind', ShiftRight: 'wind', KeyJ: 'shoot', KeyE: 'shoot', Enter: 'shoot' };
const drag = { id: null, x: 0, y: 0, dx: 0, dy: 0, used: false }; let btn = false, mouse2 = false, kind = coarse ? 'touch' : 'keys', gpWas = false; const FULL = 125, DEAD = 26;
const setKind = (k) => { if (k !== kind) { kind = k; body.dataset.input = k; hintText(); } }; body.dataset.input = kind;
const hintText = () => { $('hint').textContent = { keys: 'Point with WASD or arrows. Hold Space to wind up, let go to zip. Hold J with the ball, let go when the yellow cross is on the spot under the hoop.', touch: 'Drag back and let go to zip off. With the ball, hold Shoot and let go when the yellow cross is under the hoop.', pad: 'Stick points. Hold A to wind, let go to zip. Hold B to shoot.' }[kind]; };
function clear() { keys.clear(); drag.id = null; drag.dx = drag.dy = 0; btn = mouse2 = false; $('pull').style.display = 'none'; $('shoot').classList.remove('on'); }
addEventListener('keydown', (e) => { if (view === 'play' && (e.code === 'KeyP' || e.code === 'Escape')) return pause(); if (view === 'pause' && (e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) return acts.resume(); const k = KEYS[e.code]; if (!k || view !== 'play' || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); setKind('keys'); keys.add(k); });
addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (k) keys.delete(k); });
addEventListener('blur', clear); document.addEventListener('visibilitychange', () => { if (document.hidden) { clear(); pause(); } });
const zone = $('zone');
zone.addEventListener('pointerdown', (e) => { if (e.button === 2) { mouse2 = true; return; } if (drag.id !== null || e.button) return; if (e.pointerType !== 'mouse') setKind('touch'); drag.id = e.pointerId; try { zone.setPointerCapture(e.pointerId); } catch {} Object.assign(drag, { x: e.clientX, y: e.clientY, dx: 0, dy: 0, used: false }); $('pull').style.cssText = `display:block;left:${e.clientX}px;top:${e.clientY}px;--l:0px`; });
zone.addEventListener('pointermove', (e) => { if (e.pointerId !== drag.id) return; drag.dx = e.clientX - drag.x; drag.dy = e.clientY - drag.y; const l = Math.min(FULL + DEAD, Math.hypot(drag.dx, drag.dy)); $('pull').style.setProperty('--l', l + 'px'); $('pull').style.setProperty('--a', Math.atan2(drag.dy, drag.dx) + 'rad'); });
const up = (e) => { if (e.button === 2) mouse2 = false; if (e.pointerId !== drag.id || e.button === 2) return; drag.id = null; drag.dx = drag.dy = 0; $('pull').style.display = 'none'; }; zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);
const S = $('shoot'); S.addEventListener('pointerdown', (e) => { e.preventDefault(); try { S.setPointerCapture(e.pointerId); } catch {} btn = true; S.classList.add('on'); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) S.addEventListener(t, () => { btn = false; S.classList.remove('on'); });
for (const t of ['contextmenu', 'gesturestart', 'dblclick', 'selectstart']) document.addEventListener(t, (e) => { if (view === 'play') e.preventDefault(); }); document.addEventListener('touchmove', (e) => { if (view === 'play') e.preventDefault(); }, { passive: false });
const inp = { aim: null, wind: 0, shoot: false };
function read() {
  let x = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0), y = (keys.has('u') ? 1 : 0) - (keys.has('d') ? 1 : 0), wind = keys.has('wind') ? 1 : 0, shoot = keys.has('shoot') || btn || mouse2;
  if (drag.id !== null) { const l = Math.hypot(drag.dx, drag.dy); if (l > 9) { x = -drag.dx; y = drag.dy; } if (shoot || m.cars[0].loading) drag.used = true; wind = drag.used ? 0 : Math.max(wind, Math.min(1, (l - DEAD) / FULL)); }
  let g = null; try { g = [...(navigator.getGamepads?.() || [])].find(q => q && q.buttons.length > 9); } catch {}
  if (g) { if (Math.hypot(g.axes[0], g.axes[1]) > 0.35) { setKind('pad'); x = g.axes[0]; y = -g.axes[1]; } if (g.buttons[0].pressed) { setKind('pad'); wind = 1; } if (g.buttons[1].pressed) shoot = true; const p = g.buttons[9].pressed; if (p && !gpWas) pause(); gpWas = p; }
  const l = Math.hypot(x, y); inp.aim = l ? stage.toWorld(x / l, y / l) : null; inp.wind = Math.max(0, wind); inp.shoot = shoot; return inp;
}

// ── paper labels ──
const who = (c) => c.human ? 'You' : `${TEAMS[c.team].name} ${c.slot + 1}`, old = {}, put = (id, v) => { if (old[id] !== v) { old[id] = v; $(id).textContent = v; } };
function note(a, b = '', cls = '', t = 1.7) { const e = $('note'); e.className = ''; void e.offsetWidth; e.firstElementChild.textContent = a; e.lastElementChild.textContent = b; e.className = 'on ' + cls; noteT = t; }
const count = (t) => { const c = $('count'); c.className = ''; void c.offsetWidth; c.textContent = t; c.className = t ? 'on' : ''; };
function hud() { put('s0', m.score[0]); put('s1', m.score[1]); const t = m.practice || m.overtime ? m.clock : Math.ceil(m.clock); put('clock', (m.overtime ? '+' : '') + Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0')); const c = m.cars[0], held = m.ball.holder === c; put('shoot', held ? 'Shoot' : 'Flick'); S.classList.toggle('ball', held); }
function tell(e) { const me = m.cars[0]; switch (e.type) {
  case 'basket': note(e.dunk ? 'Slam!' : e.swish ? 'Nothing but string' : e.by ? 'In it goes' : 'Lucky bounce', `${e.by ? who(e.by) : TEAMS[e.team].name} +${e.pts}`, 't' + e.team, 2); try { navigator.vibrate?.(30); } catch {} break;
  case 'steal': if (e.car === me) note('Knocked it loose', '', 't0 small', 1); else if (e.victim === me) note('You lost it', '', 't1 small', 1); break; case 'swat': if (e.car === me && e.block) note('Blocked', '', 't0 small', 1); break; case 'topple': if (e.by === me) note('Tipped them over', '', 't0 small', 1); break;
  case 'count': count(e.n); break; case 'go': count('Go'); setTimeout(count, 600, ''); break; case 'overtime': note('Extra time', 'Next basket wins', '', 2); break; case 'over': setTimeout(results, 1300, m); } }
function results(d) { if (d !== m || view !== 'play') return; clear(); $('verdict').textContent = m.winner ? 'They win' : 'You win'; $('verdict').className = 't' + m.winner; $('final').textContent = `${m.score[0]} – ${m.score[1]}`; $('box').innerHTML = m.cars.map(c => `<tr class="t${c.team}"><th>${who(c)}</th><td>${c.stats.pts}</td><td>${c.stats.makes}/${c.stats.shots}</td><td>${c.stats.steals}</td><td>${c.stats.dunks}</td></tr>`).join(''); show('over'); }
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, Math.max(0, (t - last) / 1000 || 0)); last = t; if (view === 'pause') return;
  const live = view === 'play', i = live ? read() : { aim: null, wind: 0, shoot: false }; acc += dt; while (acc >= STEP) { m.step(i); acc -= STEP; }
  for (const e of m.events.splice(0)) { stage.event(e); if (live) { audio.sound(e, m.cars[0]); tell(e); } } if (live) hud(); if (noteT > 0 && (noteT -= dt) <= 0) $('note').className = '';
  if (m.phase === 'over' && m.allBots && !live) { start({ size: 2, skill: 1, minutes: 5, allBots: true }); }
  stage.draw(m, acc / STEP, dt, { menu: m.allBots, calm: save.calm });
}
addEventListener('resize', () => { stage.resize(); if (view === 'pause') stage.draw(m, 1, 0, { calm: true }); });
document.fonts?.ready.finally(() => { menu(); $('load').remove(); requestAnimationFrame(frame); });
window.game = { get match() { return m; }, stage, save, input: inp };
