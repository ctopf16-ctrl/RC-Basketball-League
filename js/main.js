import { Match, STEP } from './sim.js';
import { Stage } from './render.js';
import { PAINTS, TEAMS } from './config.js';
import { listen, read, pad } from './input.js';
import * as audio from './audio.js';

const $ = (id) => document.getElementById(id), body = document.body;
const coarse = matchMedia('(pointer: coarse)').matches, calmOS = matchMedia('(prefers-reduced-motion: reduce)').matches;
const save = { mode: '1', skill: '0', minutes: '3', paint: 0, wheels: 0, sound: true, followBall: false, line: false, calm: calmOS };
try { Object.assign(save, JSON.parse(localStorage.getItem('rcbl') || '{}')); } catch {}
if (!PAINTS[save.paint]) save.paint = 0; if (!PAINTS[save.wheels]) save.wheels = 0;
const keep = () => { try { localStorage.setItem('rcbl', JSON.stringify(save)); } catch {} };

let stage, m, acc = 0, last = 0, paused = false, view = 'menu', toastT = 0;
try { stage = new Stage($('view'), coarse); } catch (e) { console.error(e); $('nogl').hidden = false; throw e; }

// ── screens ──
const show = (v) => { view = v; body.dataset.view = v; document.querySelectorAll('[data-screen]').forEach(s => { s.hidden = s.dataset.screen !== v; }); };
const newMatch = (o) => { m = new Match(o); stage.setCars(m, save); stage.fresh = true; acc = 0; };
function menu(v = 'menu') {
  if (!m || !m.showroom) { newMatch({ practice: true }); m.showroom = true; const c = m.cars[0]; Object.assign(c.p, { x: 14, z: 0 }); Object.assign(c.prev.p, c.p); m.phase = 'play'; m.grab(c); for (let i = 0; i < 40; i++) m.step({ steer: 0, throttle: 0 }); }
  paused = false; show(v);
}
function play() {
  audio.wake(); keep(); const practice = save.mode === '0';
  newMatch({ size: +save.mode || 1, skill: +save.skill, minutes: +save.minutes, practice });
  body.dataset.practice = practice; paused = false; $('toast').className = ''; $('count').textContent = ''; show('play'); hud(true); $('hint').hidden = false; clearTimeout(play.h); play.h = setTimeout(() => { $('hint').hidden = true; }, 12000);
  if (coarse && body.requestFullscreen) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
}
const pause = (v) => { if (view !== 'play' && view !== 'pause') return; paused = v; show(v ? 'pause' : 'play'); };

// ── option pickers ──
const picks = (box) => { const k = box.dataset.pick; const draw = () => box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(save[k]) === b.value)); box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; save[k] = b.value; keep(); draw(); $('rules').dataset.free = save.mode === '0'; }); draw(); };
document.querySelectorAll('[data-pick]').forEach(picks); $('rules').dataset.free = save.mode === '0';
for (const k of ['paint', 'wheels']) {
  $(k).innerHTML = PAINTS.map(([n, c], i) => `<button value="${i}" style="--c:#${c.toString(16).padStart(6, '0')}" aria-label="${n}" title="${n}"></button>`).join('');
  const draw = () => { $(k).querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', i === save[k])); $(k + 'Name').textContent = PAINTS[save[k]][0]; };
  $(k).addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; save[k] = +b.value; keep(); draw(); stage.setCars(m, save); }); draw();
}
document.querySelectorAll('[data-set]').forEach((i) => { const k = i.dataset.set; i.checked = !!save[k]; i.addEventListener('change', () => { save[k] = i.checked; keep(); document.querySelectorAll(`[data-set=${k}]`).forEach(o => { o.checked = i.checked; }); if (k === 'sound') audio.setSound(i.checked); }); });
const acts = { play, again: play, garage: () => menu('garage'), how: () => menu('how'), menu: () => menu(), pause: () => pause(true), resume: () => pause(false), restart: play, cam: () => tap('cam') };
document.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b) { audio.wake(); acts[b.dataset.do](); b.blur(); } });
document.addEventListener('pointerdown', () => audio.wake());
function tap(k) {
  if (k === 'cam' && view === 'play') { save.followBall = !save.followBall; keep(); document.querySelectorAll('[data-set=followBall]').forEach(o => { o.checked = save.followBall; }); toast(save.followBall ? 'Ball camera' : 'Chase camera', '', 'small', 1); }
  if (k === 'pause') pause(view === 'play'); if (k === 'hide' && view === 'play') pause(true);
}
const poll = listen({ onKind: (k) => { body.dataset.input = k; hintText(); }, onTap: tap });
const hintText = () => { $('hint').textContent = { keys: 'WASD to drive. Space flips: faster, and the way to take the ball. With the ball, hold Space and let go to shoot', touch: 'Flip for speed and to take the ball. Hold Shoot, slide to steer, let go. Slide off the bottom to fake', pad: 'Triggers drive. A flips: faster, and the way to take the ball. With the ball, hold A and let go to shoot' }[pad.kind]; };
pad.kind = coarse ? 'touch' : 'keys'; body.dataset.input = pad.kind; hintText();

// ── heads-up display ──
function toast(a, b = '', cls = '', t = 1.7) { const e = $('toast'); e.className = ''; void e.offsetWidth; e.firstElementChild.textContent = a; e.lastElementChild.textContent = b; e.className = 'on ' + cls; toastT = t; }
const who = (c) => c.human ? 'You' : `${TEAMS[c.team].name} ${c.slot + 1}`;
const old = {}; const put = (id, v) => { if (old[id] !== v) { old[id] = v; $(id).textContent = v; } };
function hud(force) {
  const me = m.cars[0]; if (force) for (const k in old) delete old[k];
  put('s0', m.score[0]); put('s1', m.score[1]);
  const t = m.practice || m.overtime ? m.clock : Math.ceil(m.clock); put('clock', (m.overtime ? '+' : '') + Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'));
  $('clock').classList.toggle('low', !m.practice && !m.overtime && m.clock < 10);
  const held = m.ball.holder === me, up = me.arms.map(a => a.state === 'up' ? a.q : 0), on = up[0] + up[1] > 0.02; $('meter').hidden = !on; $('tyres').classList.toggle('ball', held); put('mid', held ? 'Shoot' : 'Flip'); $('fake').hidden = !held;
  if (on) { $('mL').style.setProperty('--v', up[0]); $('mR').style.setProperty('--v', up[1]); put('range', !held ? '' : up[0] && up[1] ? (m.aim(me).three ? '3 points' : '2 points') : up[0] ? 'Hook, bends left' : 'Hook, bends right'); }
}
function announce(e) {
  const me = m.cars[0];
  switch (e.type) {
    case 'basket': toast(e.dunk ? 'Drop-in dunk' : e.volley ? 'Volley' : e.hook ? 'Hook shot' : e.swish ? 'Swish' : e.by ? 'Bucket' : 'Lucky bounce', `${e.by ? who(e.by) : TEAMS[e.team].name}, +${e.pts}${e.assist ? `, assist ${who(e.assist).toLowerCase()}` : ''}`, 't' + e.team, 2.2); buzz(e.team === 0 ? 60 : 20); break;
    case 'steal': if (e.car === me) { toast('Took it', '', 't0 small', 1); buzz(25); } else if (e.victim === me) { toast('They took it', '', 't1 small', 1); buzz(40); } break;
    case 'fake': if (e.car === me && e.q > 0.08) { toast('Pump fake', '', 'small', 0.7); buzz(12); } break;
    case 'block': toast('Blocked', who(e.car), 't' + e.car.team, 1.2); break;
    case 'thru': if (e.car === me && m.phase === 'play') toast('Through the hoop', '', 'small', 0.8); break;
    case 'wreck': if (e.by === me) toast('Rolled them', '', 't0 small', 1); break;
    case 'count': $('count').textContent = e.n; $('count').className = ''; void $('count').offsetWidth; $('count').className = 'on'; break;
    case 'go': $('count').textContent = 'Go'; $('count').className = ''; void $('count').offsetWidth; $('count').className = 'on'; setTimeout(() => { $('count').className = ''; $('count').textContent = ''; }, 700); break;
    case 'overtime': toast('Overtime', 'Next basket wins', '', 2.2); break;
    case 'over': setTimeout(results, 1300, m); break;
  }
}
const buzz = (n) => { try { navigator.vibrate?.(n); } catch {} };
function results(done) {
  if (done !== m || view !== 'play') return; const won = m.winner === 0; $('verdict').textContent = won ? 'You win' : 'You lose'; $('final').textContent = `${m.score[0]} – ${m.score[1]}`;
  $('verdict').style.color = won ? TEAMS[0].css : TEAMS[1].css;
  $('box').innerHTML = m.cars.map(c => `<tr class="t${c.team}${c.human ? ' me' : ''}"><th>${who(c)}</th><td>${c.stats.pts}</td><td>${c.stats.makes}/${c.stats.shots}</td><td>${c.stats.steals}</td><td>${c.stats.blocks}</td></tr>`).join('');
  show('over');
}

// ── main loop ──
const still = { steer: 0, throttle: 0, drift: false, left: false, right: false };
function frame(t) {
  requestAnimationFrame(frame);
  const raw = (t - last) / 1000; last = t; const dt = Math.min(0.05, Math.max(0, raw || 0)); poll();
  const live = view === 'play' || view === 'over';
  if (live && !paused) {
    const me = m.cars[0], inp = view === 'play' ? read() : still;
    acc += dt; while (acc >= STEP) { m.step(inp); acc -= STEP; }
    for (const e of m.events.splice(0)) { stage.event(e); audio.sound(e, me); announce(e); }
    hud(); audio.hum(me, stage.cheer, view === 'play');
    if (toastT > 0 && (toastT -= dt) <= 0) $('toast').className = '';
    if (raw < 0.2) stage.pace(raw * 1000);
  } else audio.hum(m.cars[0], 0, false);
  if (!paused) stage.draw(m, live ? acc / STEP : 1, dt, { menu: !live, garage: view === 'garage', followBall: save.followBall, aim: true, line: save.line, calm: save.calm });
}
addEventListener('resize', () => { stage.resize(); if (paused) stage.draw(m, 1, 0, { followBall: save.followBall, calm: true }); });
menu(); $('load').remove(); requestAnimationFrame(frame);
window.rcbl = { get match() { return m; }, stage, save }; // handy in the browser console
