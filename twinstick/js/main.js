import { Match, STEP } from './sim.js';
import { Stage } from './render.js';
import { PAINTS, TEAMS } from './config.js';
import { listen, read, pad } from './input.js';
import { VERSIONS, DRIVE, dress } from './versions.js';
import { twin } from './twin.js';
import { Sync } from '../../net/sync.js';
import { TWINSTICK } from '../../net/state.js';
import * as audio from './audio.js';

const $ = (id) => document.getElementById(id), body = document.body;
const coarse = matchMedia('(pointer: coarse)').matches, calmOS = matchMedia('(prefers-reduced-motion: reduce)').matches;
const save = { version: 'quick', mode: '1', skill: '0', minutes: '3', paint: 0, wheels: 0, sound: true, followBall: false, line: false, calm: calmOS };
try { // the car starts as the one in your Rooftop garage; everything after that is kept for this game alone
  const { paint = 0, wheels = 0, sound = true } = JSON.parse(localStorage.getItem('rcbl') || '{}'); Object.assign(save, { paint, wheels, sound }, JSON.parse(localStorage.getItem('rcbl-twin') || '{}'));
} catch {}
const query = new URLSearchParams(location.search), asked = query.get('v'), net = query.has('net') && parent !== window ? parent.rcnet : null; // net: this page is inside the online lobby
if (asked && Object.hasOwn(VERSIONS, asked)) save.version = asked; // ?v=sling opens that one
if (!Object.hasOwn(VERSIONS, save.version)) save.version = 'quick';
if (!PAINTS[save.paint]) save.paint = 0; if (!PAINTS[save.wheels]) save.wheels = 0;
const keep = () => { try { localStorage.setItem('rcbl-twin', JSON.stringify(save)); } catch {} };

audio.setSound(save.sound);
// day or night: one choice for all five games, kept on its own
const dark = { look: 'day' }; try { dark.look = localStorage.getItem('rcbl-look') || 'day'; } catch {} if (query.has('look')) dark.look = query.get('look'); if (dark.look !== 'night') dark.look = 'day';
const look = () => dark.look === 'night' ? ver.night : ver.look;
let ver = dress(save.version, dark.look === 'night');
let stage, m, sync = null, mine = 0, looks = null, acc = 0, last = 0, paused = false, view = 'menu', toastT = 0;
try { stage = new Stage($('view'), coarse, look()); } catch (e) { console.error(e); $('nogl').hidden = false; throw e; }

// ── screens ──
const show = (v) => { view = v; body.dataset.view = v; document.querySelectorAll('[data-screen]').forEach(s => { s.hidden = s.dataset.screen !== v; }); };
const newMatch = (o) => { m = new Match(o); stage.setCars(m, save, mine, looks); stage.fresh = true; acc = 0; };
function menu(v = 'menu') {
  if (!m || !m.showroom) { newMatch({ practice: true }); m.showroom = true; const c = m.cars[0]; Object.assign(c.p, { x: 14, z: 0 }); Object.assign(c.prev.p, c.p); m.phase = 'play'; m.grab(c); for (let i = 0; i < 40; i++) m.step({ steer: 0, throttle: 0 }); }
  paused = false; show(v);
}
// swap to another way of shooting: new rules, new time of day
function version(id) {
  save.version = id; if (!net) keep(); if (location.search && !net) history.replaceState(null, '', location.pathname); ver = dress(id, dark.look === 'night'); stage.build(look()); stage.resize(); stage.setCars(m, save, mine, looks); stage.fresh = true; words();
}
function words() { // everything on screen that depends on the version
  document.title = ver.name + ' · Twin Stick'; twin.sling = false;
  $('howDrive').innerHTML = DRIVE.map(([a, b]) => `<li><b>${a}.</b> ${b}</li>`).join('');
  $('lead').textContent = ver.lead; hintText();
  document.querySelectorAll('[data-version]').forEach(b => { if (b !== body) b.setAttribute('aria-pressed', b.dataset.version === save.version); });
  $('howShoot').innerHTML = ver.how.map(([a, b]) => `<li><b>${a}.</b> ${b}</li>`).join('');
  $('friend').href = '../online/index.html?game=' + save.version;
  $('howName').textContent = 'How to play: ' + ver.name;
}
function play() {
  audio.wake(); keep(); const practice = save.mode === '0';
  newMatch({ shot: ver.shot, size: +save.mode || 1, skill: +save.skill, minutes: +save.minutes, practice }); enter(practice);
  if (coarse && body.requestFullscreen) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
}
function enter(practice) {
  body.dataset.practice = practice; paused = false; $('toast').className = ''; $('count').textContent = ''; show('play'); hud(true); $('hint').hidden = false; clearTimeout(play.h); play.h = setTimeout(() => { $('hint').hidden = true; }, 12000);
}
const pause = (v) => { if (view !== 'play' && view !== 'pause') return; paused = v && !net; pad.clear(); show(v ? 'pause' : 'play'); };

// ── option pickers ──
const lookBox = $('look'), drawLook = () => lookBox.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.value === dark.look));
lookBox.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || b.value === dark.look) return; dark.look = b.value; try { localStorage.setItem('rcbl-look', b.value); } catch {} drawLook(); version(save.version); }); drawLook();
const picks = (box) => { const k = box.dataset.pick; const draw = () => box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(save[k]) === b.value)); box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; save[k] = b.value; keep(); draw(); $('rules').dataset.free = save.mode === '0'; }); draw(); };
document.querySelectorAll('[data-pick]').forEach(picks); $('rules').dataset.free = save.mode === '0';
for (const k of ['paint', 'wheels']) {
  $(k).innerHTML = PAINTS.map(([n, c], i) => `<button value="${i}" style="--c:#${c.toString(16).padStart(6, '0')}" aria-label="${n}" title="${n}"></button>`).join('');
  const draw = () => { $(k).querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', i === save[k])); $(k + 'Name').textContent = PAINTS[save[k]][0]; };
  $(k).addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; save[k] = +b.value; keep(); draw(); stage.setCars(m, save); }); draw();
}
document.querySelectorAll('[data-set]').forEach((i) => { const k = i.dataset.set; i.checked = !!save[k]; i.addEventListener('change', () => { save[k] = i.checked; keep(); document.querySelectorAll(`[data-set=${k}]`).forEach(o => { o.checked = i.checked; }); if (k === 'sound') audio.setSound(i.checked); }); });
const acts = { play, again: play, garage: () => menu('garage'), how: () => menu('how'), menu: () => menu(), pause: () => pause(true), resume: () => pause(false), restart: play, cam: () => tap('cam') };
if (net) Object.assign(acts, { again: () => net.again(), menu: () => net.lobby() });
// a phone sends no click while another finger is down, and here your thumbs always are: Cam and Pause go by the touch itself
let touched = 0;
document.querySelector('.corner').addEventListener('pointerup', (e) => { const b = e.target.closest('[data-do]'); if (!b || e.pointerType !== 'touch') return; touched = performance.now(); audio.wake(); acts[b.dataset.do](); });
document.addEventListener('click', (e) => { if (performance.now() - touched < 500 && (!e.target.closest('main') || e.target.closest('main').dataset.screen === 'pause')) return; const v = e.target.closest('button[data-version]'); if (v && v.dataset.version !== save.version) version(v.dataset.version); const b = e.target.closest('[data-do]'); if (b) { audio.wake(); acts[b.dataset.do](); b.blur(); } });
for (const t of ['pointerdown', 'touchend', 'keydown']) document.addEventListener(t, () => audio.wake()); // iPhones only count the end of a touch
function tap(k) {
  if (k === 'cam' && view === 'play') { save.followBall = !save.followBall; keep(); document.querySelectorAll('[data-set=followBall]').forEach(o => { o.checked = save.followBall; }); toast(save.followBall ? 'Ball camera' : 'Chase camera', '', 'small', 1); }
  if (k === 'pause') pause(view === 'play'); if (k === 'hide' && view === 'play' && !net) pause(true);
}
const poll = listen({ onKind: (k) => { body.dataset.input = k; hintText(); }, onTap: tap });
function hintText() { $('hint').textContent = ver.hint[pad.kind]; }
pad.kind = coarse ? 'touch' : 'keys'; body.dataset.input = pad.kind; words();

// ── heads-up display ──
function toast(a, b = '', cls = '', t = 1.7) { const e = $('toast'); e.className = ''; void e.offsetWidth; e.firstElementChild.textContent = a; e.lastElementChild.textContent = b; e.className = 'on ' + cls; toastT = t; }
const who = (c) => c === m.cars[mine] ? 'You' : c.human ? 'Your friend' : `${TEAMS[c.team].name} ${c.slot + 1}`;
const old = {}; const put = (id, v) => { if (old[id] !== v) { old[id] = v; $(id).textContent = v; } };
function hud(force) {
  const me = m.cars[mine]; if (force) for (const k in old) delete old[k];
  put('s0', m.score[0]); put('s1', m.score[1]);
  const t = m.practice || m.overtime ? m.clock : Math.ceil(m.clock); put('clock', (m.overtime ? '+' : '') + Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'));
  $('clock').classList.toggle('low', !m.practice && !m.overtime && m.clock < 10);
  const held = m.owner === me, up = me.arms.map(a => a.state === 'up' ? a.q : null), on = m.shot === 'aim' && (up[0] !== null || up[1] !== null);
  twin.sling = m.shot === 'aim' && held; $('twin').classList.toggle('ball', held); $('twin').classList.toggle('good', held && !!stage.good);
  $('dial').hidden = !on;
  if (on) { // a dial that tilts with the ball, stretched so every change shows
    const q = up[0] ?? up[1]; $('needle').style.transform = `rotate(${-6 - 78 * q}deg)`; put('range', up[0] !== null && up[1] !== null ? (m.aim(me).three ? '3 points' : '2 points') : up[0] !== null ? 'Bends left' : 'Bends right');
  }
}
function announce(e) {
  const me = m.cars[mine];
  switch (e.type) {
    case 'basket': toast(e.dunk ? 'Drop-in dunk' : e.volley ? 'Volley' : e.back ? 'Over the shoulder' : e.hook && e.flip ? 'Curve shot' : e.flip ? 'Flip shot' : e.hook ? 'Hook shot' : e.swish ? 'Swish' : e.by ? 'Bucket' : 'Lucky bounce', `${e.by ? who(e.by) : TEAMS[e.team].name}, +${e.pts}${e.assist ? `, assist ${who(e.assist).toLowerCase()}` : ''}`, 't' + e.team, 2.2); buzz(e.team === me.team ? 60 : 20); break;
    case 'shoot': case 'throw': if (e.car === me) buzz(20); break;
    case 'steal': if (e.car === me) { toast('Took it', '', `t${me.team} small`, 1); buzz(25); } else if (e.victim === me) { toast('They took it', '', `t${1 - me.team} small`, 1); buzz(40); } break;
    case 'fake': if (e.car === me && e.q > 0.08) { toast('Pump fake', '', 'small', 0.7); buzz(12); } break;
    case 'block': toast('Blocked', who(e.car), 't' + e.car.team, 1.2); break;
    case 'thru': if (e.car === me && m.phase === 'play') toast('Through the hoop', '', 'small', 0.8); break;
    case 'wreck': if (e.by === me) toast('Rolled them', '', `t${me.team} small`, 1); break;
    case 'count': $('count').textContent = e.n; $('count').className = ''; void $('count').offsetWidth; $('count').className = 'on'; break;
    case 'go': $('count').textContent = 'Go'; $('count').className = ''; void $('count').offsetWidth; $('count').className = 'on'; setTimeout(() => { $('count').className = ''; $('count').textContent = ''; }, 700); break;
    case 'inbound': if (e.car === me) toast('Your ball', 'Get ready', 't' + me.team + ' small', 1.3); else if (e.car.team === me.team) toast('Your side\'s ball', '', 't' + me.team + ' small', 1.3); else toast('Their ball', 'Get back', 't' + e.car.team + ' small', 1.3); break;
    case 'overtime': toast('Overtime', 'Next basket wins', '', 2.2); break;
    case 'over': setTimeout(results, 1300, m); break;
  }
}
const buzz = (n) => { try { navigator.vibrate?.(n); } catch {} };
function results(done) {
  if (done !== m || (view !== 'play' && !(net && view === 'pause'))) return; const won = m.winner === m.cars[mine].team; net?.over(); $('verdict').textContent = won ? 'You win' : 'You lose'; $('final').textContent = `${m.score[0]} – ${m.score[1]}`;
  $('verdict').style.color = TEAMS[m.winner].css;
  $('box').innerHTML = m.cars.map(c => `<tr class="t${c.team}${c === m.cars[mine] ? ' me' : ''}"><th>${who(c)}</th><td>${+c.stats.pts}</td><td>${+c.stats.makes}/${+c.stats.shots}</td><td>${+c.stats.steals}</td><td>${+c.stats.blocks}</td></tr>`).join('');
  show('over');
}

// ── main loop ──
const still = { steer: 0, throttle: 0, drift: false, left: false, right: false };
function frame(t) {
  requestAnimationFrame(frame);
  const raw = (t - last) / 1000; last = t; const dt = Math.min(0.05, Math.max(0, raw || 0)); poll();
  if (view === 'idle') return; const live = view === 'play' || view === 'over' || (sync && view === 'pause');
  if (live && !paused) {
    const me = m.cars[mine], inp = view === 'play' ? read(dt) : still, wait = sync && (sync.waiting || net.hold);
    sync?.begin(dt); acc += dt; while (acc >= STEP) { if (!sync) m.step(inp); else if (!wait) sync.step(inp); acc -= STEP; }
    if (sync) { sync.flush(); net.waiting(wait); }
    for (const e of m.events.splice(0)) { stage.event(e); audio.sound(e, me); announce(e); }
    hud(); audio.hum(me, stage.cheer, view === 'play');
    if (toastT > 0 && (toastT -= dt) <= 0) $('toast').className = '';
    if (raw < 0.2) stage.pace(raw * 1000);
  } else audio.hum(m.cars[0], 0, false);
  const draw = () => stage.draw(m, live ? acc / STEP : 1, dt, { me: mine, menu: !live, garage: view === 'garage', followBall: save.followBall, aim: true, line: save.line, ring: m.practice || m.skill === 0, calm: save.calm });
  if (sync) sync.draw(draw); else if (!paused) draw();
}
addEventListener('resize', () => { stage.resize(); if (paused) stage.draw(m, 1, 0, { followBall: save.followBall, calm: true }); });

// ── online: the lobby page starts and stops the match, and passes the messages ──
if (net) {
  body.dataset.net = ''; for (const b of document.querySelectorAll('[data-do=menu]')) b.textContent = 'Back to the lobby'; $('pauseName').textContent = 'The match is still going';
  newMatch({ practice: true }); show('idle');
  net.attach({ // last, as the match may start right here when your friend is ready first
    look: () => ({ paint: save.paint, wheels: save.wheels }),
    start(o) {
      audio.wake(); mine = o.me; looks = o.looks; if (save.version !== o.options.shot) version(o.options.shot); newMatch({ ...o.options, shot: ver.shot }); sync = new Sync(m, { host: o.host, me: o.me, other: o.other, game: TWINSTICK, send: net.send });
      const t = m.cars[mine].team; body.dataset.team = t; enter(false); toast((m.cars[o.other].team === t ? 'You and your friend are ' : 'You are ') + TEAMS[t].name, '', `t${t} small`, 2.2);
    },
    receive: (d) => sync?.receive(d),
    stop() { sync = null; show('idle'); audio.hum(m.cars[0], 0, false); },
  });
}
$('modes').innerHTML = Object.entries(VERSIONS).map(([k, v]) => `<button data-version="${k}"><b>${v.name}</b><span>${v.line}</span></button>`).join(''); words();
if (!net) menu();
$('load').remove(); requestAnimationFrame(frame);
window.rcbl = { get match() { return m; }, stage, save }; // handy in the browser console
