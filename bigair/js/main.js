import { Match, STEP, preview } from './sim.js';
import { Poster } from './draw.js';
import { TEAMS, CAR } from './config.js';
import * as audio from '../../sound/index.js';
import { everywhere } from '../../js/pages.js';
import { controller, game, buzz } from '../../pad/pad.js';
const $ = (id) => document.getElementById(id), body = document.body, coarse = matchMedia('(pointer: coarse)').matches;
body.dataset.input = coarse ? 'touch' : 'keys';
const save = { mode: '1', skill: '0', minutes: '2', sound: true, music: true, calm: matchMedia('(prefers-reduced-motion: reduce)').matches };
try { Object.assign(save, JSON.parse(localStorage.getItem('bigair') || '{}')); } catch {}
game('bigair');
const keep = () => { try { localStorage.setItem('bigair', JSON.stringify(save)); } catch {} };
const art = new Poster($('view'), coarse); let m = null, view = 'menu', acc = 0, last = 0, stop = 0, plateT = 0;
const show = (v) => { view = v; body.dataset.view = v; document.querySelectorAll('[data-screen]').forEach(s => { s.hidden = !s.dataset.screen.split(' ').includes(v); }); if (v === 'menu') { m = null; art.menuT = 0; } };

// ── controls ──
const keys = new Set(), stick = { x: 0, y: 0 }, touch = {};
const MAP = { KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', Space: 'jump', ShiftLeft: 'jets', ShiftRight: 'jets', KeyJ: 'jets' };
const kind = (k) => { if (body.dataset.input !== k) { body.dataset.input = k; } };
addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) return pause(view === 'play'); const k = MAP[e.code]; if (!k || view !== 'play') return; e.preventDefault(); kind('keys'); if (!keys.has(k)) lift(k); keys.add(k); });
addEventListener('keyup', (e) => { const k = MAP[e.code]; if (k) keys.delete(k); });
// W jumps, and W again flips. After a Space jump, or with the jets on, W only points the nose up, so it cannot waste your flip.
let byW = false, upJump = false;
function lift(k) { const land = !!m?.cars[0].grounded; if (k === 'jump' && land) byW = false; if (k !== 'u') return; upJump = land || byW && !keys.has('jets'); if (land) byW = true; }
const clear = () => { keys.clear(); for (const k in touch) touch[k] = false; stick.x = stick.y = 0; }; addEventListener('blur', () => { clear(); pause(true); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { clear(); pause(true); } });
{ const z = $('zone'), s = $('stick'), nub = $('nub'); let id = null, ox = 0, oy = 0; const R = 54;
  const move = (e) => { if (e.pointerId !== id) return; let x = e.clientX - ox, y = e.clientY - oy; const l = Math.hypot(x, y); if (l > R) { x *= R / l; y *= R / l; } nub.style.transform = `translate(${x}px,${y}px)`; const dead = l < 9; stick.x = dead ? 0 : x / R; stick.y = dead ? 0 : -y / R; };
  z.addEventListener('pointerdown', (e) => { if (id !== null || e.pointerType === 'mouse') return; kind('touch'); id = e.pointerId; z.setPointerCapture(id); ox = Math.max(74, Math.min(e.clientX, $('jets').offsetLeft - 72)); oy = Math.min(innerHeight - 74, e.clientY); s.style.left = ox + 'px'; s.style.top = oy + 'px'; move(e); });
  const end = (e) => { if (e.pointerId !== id) return; id = null; stick.x = stick.y = 0; nub.style.transform = s.style.left = s.style.top = ''; }; z.addEventListener('pointermove', move); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) z.addEventListener(k, end);
  document.querySelectorAll('[data-hold]').forEach((b) => { const k = b.dataset.hold, off = () => { touch[k] = false; b.classList.remove('on'); }; b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (e.pointerType !== 'mouse') kind('touch'); try { b.setPointerCapture(e.pointerId); } catch {} touch[k] = true; b.classList.add('on'); }); for (const q of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(q, off); });
  for (const t of ['gesturestart', 'dblclick', 'contextmenu', 'selectstart']) document.addEventListener(t, (e) => { if (view === 'play') e.preventDefault(); }); document.addEventListener('touchmove', (e) => { if (view === 'play' && e.cancelable) e.preventDefault(); }, { passive: false }); }
function read() {
  const h = (k) => keys.has(k), gp = controller(), b = (k) => !!gp && gp.do[k] > 0.4, mv = gp ? gp.move : { x: 0, y: 0 }; if (gp?.active) kind('pad'); // Start is handled with the menus, in pad.js
  return { x: (h('r') ? 1 : 0) - (h('l') ? 1 : 0) + stick.x + mv.x, y: (h('u') ? 1 : 0) - (h('d') ? 1 : 0) + stick.y + mv.y, jump: h('jump') || h('u') && upJump || !!touch.jump || b('jump'), jets: h('jets') || !!touch.jets || b('jets') };
}

for (const t of ['pointerdown', 'touchend']) document.addEventListener(t, () => audio.wake()); // started with a controller: the first touch lets the sound in

// ── screens ──
function play() { audio.wake(); keep(); clear(); m = new Match({ size: +save.mode || 1, skill: +save.skill, minutes: +save.minutes, practice: save.mode === '0' }); art.reset(m); acc = stop = 0; $('plate').className = ''; $('count').textContent = ''; body.dataset.free = m.practice; show('play'); if (coarse && !document.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch(() => {}); }
const pause = (v) => { if (v ? view === 'play' : view === 'pause') { clear(); last = performance.now(); show(v ? 'pause' : 'play'); } };
const acts = { play, menu: () => show('menu'), how: () => { show('how'); }, pause: () => pause(true), resume: () => pause(false) };
document.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b) { audio.wake(); acts[b.dataset.do](); b.blur(); } });
document.querySelectorAll('[data-pick]').forEach((box) => { const k = box.dataset.pick, draw = () => { box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.value === String(save[k])))); $('opts').dataset.free = save.mode === '0'; }; box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { save[k] = b.value; keep(); draw(); } }); draw(); });
document.querySelectorAll('[data-set]').forEach((i) => { const k = i.dataset.set; i.checked = !!save[k]; i.addEventListener('change', () => { save[k] = i.checked; keep(); everywhere({ [k]: save[k] }); document.querySelectorAll(`[data-set=${k}]`).forEach(o => { o.checked = i.checked; }); if (k === 'sound') audio.setSound(i.checked); if (k === 'music') audio.setMusic(i.checked); }); }); audio.setSound(save.sound); audio.setMusic(save.music); audio.station('air'); audio.scene({ look: 'night', ear: (p) => (p.x - (m?.cars[0].p.x ?? 0)) / 45 });
const who = (c) => c.human ? 'You' : `${TEAMS[c.team].name}${m.size > 1 ? ' ' + (c.slot + 1) : ''}`;
const plate = (a, b, cls = '', t = 1.6) => { const p = $('plate'); p.firstElementChild.textContent = a; p.lastElementChild.textContent = b; p.className = ''; void p.offsetWidth; p.className = 'on ' + cls; plateT = t; };
const count = (t) => { const c = $('count'); c.textContent = t; c.className = ''; void c.offsetWidth; c.className = 'on'; };
function announce(e) {
  if (e.type === 'basket') plate(e.alley ? 'Alley!' : e.three ? 'From way out' : e.swish ? 'Clean' : e.by ? 'Bucket' : 'Own goal', `${e.by ? who(e.by) : TEAMS[e.team].name}, +${e.pts}`, 't' + e.team, m.practice ? 1.1 : 1.7);
  if (e.type === 'block') plate('Blocked', who(e.car), 't' + e.car.team + ' small', 0.8);
  if (e.type === 'overtime') plate('Overtime', 'Next basket wins', '', 1.9);
  if (e.type === 'count') count(e.n); if (e.type === 'go') { count('Go'); setTimeout(() => { $('count').className = ''; }, 550); }
  if (e.type === 'over') { const mm = m; setTimeout(() => { if (mm !== m || view !== 'play') return; const won = m.winner === 0; $('verdict').textContent = won ? 'You win' : 'You lose'; $('final').textContent = m.score.join(' – '); $('end').className = 'sheet mid t' + m.winner; $('box').innerHTML = m.cars.map(c => `<tr><th>${who(c)}</th><td>${c.stats.pts}</td><td>${c.stats.hits}</td><td>${c.stats.threes}</td><td>${c.stats.alleys}</td><td>${c.stats.blocks}</td></tr>`).join(''); show('over'); }, 1500); }
}
const old = {}, put = (id, v) => { if (old[id] !== v) { old[id] = v; $(id).textContent = v; } };
function frame(t) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, Math.max(0, (t - last) / 1000 || 0)); last = t; const inp = read();
  if (view === 'menu' || view === 'how') return art.menu(dt, save.calm);
  if (view === 'pause' || !m) return;
  let frozen = false;
  if (stop > 0) { stop -= dt; frozen = true; } else { acc += dt * (save.calm ? 1 : 1 - 0.6 * m.hang); while (acc >= STEP) { m.step(view === 'play' ? inp : { x: 0, y: 0 }); acc -= STEP; } }
  for (const e of m.events.splice(0)) { art.event(e); audio.sound(e, m.cars[0]); if (view === 'play') { announce(e); } if (e.type === 'hit' && e.hard && !save.calm) stop = Math.min(0.075, 0.02 + e.power * 0.0011); if (e.type === 'hit' && e.car.human) buzz(Math.min(40, e.power)); }
  const me = m.cars[0], s = m.practice || m.overtime ? m.clock : Math.ceil(m.clock); put('clock', (m.overtime ? '+' : '') + Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')); put('s0', m.score[0]); put('s1', m.score[1]); $('clock').classList.toggle('low', !m.practice && !m.overtime && m.clock < 10); $('fuel').style.setProperty('--b', me.jets / 100); body.classList.toggle('hang', m.hang > 0.5 && !save.calm);
  if (plateT > 0 && (plateT -= dt) <= 0) $('plate').className = ''; if (view === 'play') audio.drive({ speed: Math.hypot(me.v.x, me.v.y) / CAR.drive, air: !me.grounded, jets: me.jetting, flip: me.flip < CAR.flipTime }); audio.scene({ rush: !m.practice && m.phase !== 'over' && (m.overtime || m.clock <= 20) });
  const next = m.phase === 'play' ? preview(m, me, inp) : null;
  // the jump button says what it will do, and lights up when a flip would score
  const air = !me.grounded; put('jump', air ? 'Flip' : 'Jump'); $('jump').classList.toggle('spent', air && me.used); $('jump').classList.toggle('now', !!next?.flip && next.good);
  art.draw(m, frozen ? 1 : acc / STEP, dt, { calm: save.calm, hold: frozen, next });
}
addEventListener('resize', () => { art.resize(); if (view === 'pause') art.draw(m, 1, 0, { calm: true }); });
show('menu'); document.fonts.load('italic 800 80px Barlow', '0123456789').finally(() => requestAnimationFrame(frame));
window.game = { get match() { return m; }, art, save, play };
