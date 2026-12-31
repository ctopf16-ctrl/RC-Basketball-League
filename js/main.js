import { Match, STEP, court as lay } from './sim.js';
import * as COURTS from '../courts/roof.js';
import { picker } from '../courts/pick.js';
import { Stage } from './render.js';
import { PAINTS, TEAMS, CAR, FLIP } from './config.js';
import { listen, read, pad } from './input.js';
import { VERSIONS, dress } from './versions.js';
import { pages, stored, everywhere } from './pages.js';
import { tiles, pager } from './menu.js';
import { Sync } from '../net/sync.js';
import { People } from '../net/people.js';
import { ROOFTOP } from '../net/state.js';
import * as audio from '../sound/index.js';
import { buzz, game } from '../pad/pad.js';
import { button, sides, watches } from './dunk.js';

const $ = (id) => document.getElementById(id), body = document.body, TOUR = 5; // seconds
const coarse = matchMedia('(pointer: coarse)').matches, calmOS = matchMedia('(prefers-reduced-motion: reduce)').matches;
const save = { version: 'aim', mode: '1', skill: '0', minutes: '3', paint: 0, wheels: 0, sound: true, music: stored('shoebox').music !== false, followBall: false, autoCam: true, line: false, calm: calmOS };
Object.assign(save, stored('rcbl'));
const query = new URLSearchParams(location.search), asked = query.get('v'), net = query.has('net') && parent !== window ? parent.rcnet : null; // net: this page is inside the online lobby
if (asked && Object.hasOwn(VERSIONS, asked)) save.version = asked; // ?v=flip opens that game's page
if (!Object.hasOwn(VERSIONS, save.version)) save.version = 'aim';
if (!PAINTS[save.paint]) save.paint = 0; if (!PAINTS[save.wheels]) save.wheels = 0;
const keep = () => { try { localStorage.setItem('rcbl', JSON.stringify(save)); } catch {} };

// day or night: one choice for all the games that have both, kept on its own
const dark = { look: 'day' }; try { dark.look = localStorage.getItem('rcbl-look') || 'day'; } catch {} if (query.has('look')) dark.look = query.get('look'); if (dark.look !== 'night') dark.look = 'day';
// which court: also one choice for all the rooftop games. Online the lobby says which
let where = 'home'; try { if (!net) where = COURTS.known(query.get('court') || localStorage.getItem('rcbl-court')); } catch {} lay(where);
const look = () => dark.look === 'night' ? ver.night : ver.look;
let ver = VERSIONS[save.version], built = ''; // built: the game and look the court on screen was made for
let stage, m, crew = null, sync = null, mine = 0, looks = null, acc = 0, last = 0, paused = false, view = 'menu', toastT = 0, slowly = 0; // slowly: seconds of slow motion left, after a slam of yours

// ── screens ──
const show = (v) => { view = v; body.dataset.view = v; document.querySelectorAll('[data-screen]').forEach(s => { s.hidden = s.dataset.screen !== v; }); };
// the court is only built when a game is opened, so the start screen is there at once
const made = () => save.version + dark.look + where;
function build() {
  if (built === made()) return; built = made(); lay(where);
  if (stage) { stage.build(look()); stage.resize(); } else { try { stage = new Stage($('view'), coarse, look()); } catch (e) { built = ''; loader.fail('This game needs WebGL. Try an up-to-date browser, or turn on hardware acceleration.'); throw e; } audio.scene({ ear: audio.ear(stage.camera) }); }
  if (m) stage.setCars(m, save, mine, looks); stage.fresh = true;
}
const newMatch = (o) => { m = new Match(o); stage.setCars(m, save, mine, looks); stage.fresh = true; stage.tour = acc = slowly = 0; };
const FLAT = ['menu', 'settings', 'other']; // plain pages with no court behind them
let turn = 0; // goes up with every screen, so a court that was still loading doesn't push you back to a page you have left
function menu(v = 'setup', id = save.version) {
  const t = ++turn; paused = false; audio.scene({ rest: FLAT.includes(v) });
  if (FLAT.includes(v)) { delete body.dataset.night; document.title = 'RC Basketball League'; return show(v); }
  if (!net && Object.hasOwn(VERSIONS, id)) save.version = id;
  const open = () => { if (t !== turn) return; version(id); showroom(); show(v); };
  if (stage && built === made()) open(); else loader.over(about(id), open);
}
const about = (id) => { const e = document.querySelector(`[data-open=${id}]`); return { name: VERSIONS[id].name, line: e.querySelector('small').textContent, type: e.dataset.type }; }; // for the loading screen
function showroom() { // one car with the ball, standing still behind the menus
  if (m?.showroom && m.court === where) return; newMatch({ practice: true, court: where }); m.showroom = true; const c = m.cars[0]; Object.assign(c.p, { x: 14, z: 0 }); Object.assign(c.prev.p, c.p); m.phase = 'play'; m.grab(c); for (let i = 0; i < 40; i++) m.step({ steer: 0, throttle: 0 }); m.events.length = 0;
}
// swap to another way of shooting: new rules, new time of day
function version(id) { save.version = id; if (!net) keep(); ver = dress(id, dark.look === 'night'); words(); audio.station(id); audio.scene({ look: dark.look }); build(); }
function words() { // everything on screen that depends on the version
  document.title = ver.name + ' · RC Basketball League';
  document.querySelector('[data-screen=setup]').dataset.type = ver.type || 'classic'; document.querySelectorAll('[data-shots]').forEach((q) => { q.hidden = !!ver.type; });
  $('title').textContent = ver.name; $('lead').textContent = ver.lead;
  $('howShoot').innerHTML = ver.how.map(([a, b]) => `<li><b>${a}.</b> ${b}</li>`).join('');
  $('howKeys').innerHTML = ver.keys.map((r) => `<tr>${r.map((c, i) => i ? `<td>${c}</td>` : `<th>${c}</th>`).join('')}</tr>`).join('');
  $('howPad').textContent = 'Flip, ' + (save.version === 'pop' ? 'Pop, Hit it' : ver.pads[1]);
  drawModes(); $('howName').textContent = ver.name; $('padlink').href = 'controls/index.html?g=' + save.version; $('friends').href = 'online/index.html?game=' + save.version; game(save.version);
}
// Alley-Oop needs a team-mate: 1v1 is 2v2 there, without changing what the other games remember
const mode = () => save.mode !== '0' && +save.mode < (ver.least || 1) ? String(ver.least) : save.mode;
function drawModes() { for (const b of document.querySelectorAll('[data-pick=mode] button')) { b.hidden = b.value !== '0' && +b.value < (ver.least || 1); b.setAttribute('aria-pressed', b.value === mode()); } }
function play() {
  audio.wake(); keep(); const practice = save.mode === '0';
  newMatch({ shot: save.version, court: where, size: +mode() || 1, skill: +save.skill, minutes: +save.minutes, practice }); enter(practice); nav.play();
  if (coarse && body.requestFullscreen) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
}
function enter(practice) {
  pad.clear(); // nothing held over from the match before
  body.dataset.practice = practice; paused = false; $('toast').className = ''; $('count').textContent = ''; show('play'); hud(true);
}
const pause = (v) => { if (view !== 'play' && view !== 'pause') return; paused = v && !net; pad.clear(); show(v ? 'pause' : 'play'); };

// ── option pickers ──
const drawLook = () => document.querySelectorAll('[data-look] button').forEach((b) => b.setAttribute('aria-pressed', b.value === dark.look));
document.querySelectorAll('[data-look]').forEach((box) => box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || b.value === dark.look) return; dark.look = b.value; try { localStorage.setItem('rcbl-look', b.value); } catch {} drawLook(); if (view === 'setup') loader.over({ ...about(save.version), line: b.value === 'night' ? 'Waiting for the sun to go down' : 'Waiting for the sun to come up' }, () => version(save.version)); })); drawLook();
const picks = (box) => { const k = box.dataset.pick; const draw = () => box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(save[k]) === b.value)); box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; save[k] = b.value; keep(); draw(); $('rules').dataset.free = save.mode === '0'; }); draw(); if (k === 'mode') drawModes(); };
document.querySelectorAll('[data-pick]').forEach(picks); tiles($('rules')); pager(document.querySelector('[data-screen=how]'));
picker($('court'), COURTS, () => where, (id) => { where = id; try { localStorage.setItem('rcbl-court', id); } catch {} version(save.version); showroom(); stage.tour = TOUR; }); // you see the whole court for a moment
$('rules').dataset.free = save.mode === '0';
for (const k of ['paint', 'wheels']) {
  $(k).innerHTML = PAINTS.map(([n, c], i) => `<button value="${i}" style="--c:#${c.toString(16).padStart(6, '0')}" aria-label="${n}" title="${n}"></button>`).join('');
  const draw = () => { $(k).querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', i === save[k])); $(k + 'Name').textContent = PAINTS[save[k]][0]; };
  $(k).addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; save[k] = +b.value; keep(); everywhere({ [k]: save[k] }); draw(); stage.setCars(m, save); }); draw();
}
document.querySelectorAll('[data-set]').forEach((i) => { const k = i.dataset.set; i.checked = !!save[k]; i.addEventListener('change', () => { save[k] = i.checked; keep(); everywhere({ [k]: save[k] }); document.querySelectorAll(`[data-set=${k}]`).forEach(o => { o.checked = i.checked; }); if (k === 'sound') audio.setSound(i.checked); if (k === 'music') audio.setMusic(i.checked); }); }); audio.setSound(save.sound); audio.setMusic(save.music);
// moving about: home, then a game's own page, then its match
const isOther = (id) => !!$('others').querySelector(`[data-open=${id}]`), PARENT = { get setup() { return isOther(save.version) ? 'other' : 'menu'; }, how: 'setup', garage: 'settings' }, first = { v: asked === save.version ? 'setup' : ['other', 'settings'].includes(query.get('s')) ? query.get('s') : 'menu', id: save.version };
const nav = net ? { play() {} } : pages({ first, draw: (s) => menu(s.v === 'play' ? 'setup' : s.v, s.id), playing: () => view === 'play', hold: () => pause(true) });
const go = (v, id = save.version, url) => nav.open({ v, id }, url), back = () => nav.back({ v: PARENT[view] || (view === 'pause' || view === 'over' ? 'setup' : 'menu'), id: save.version });
const acts = { play, again: play, restart: play, back, menu: back, home: () => go('menu', save.version, location.pathname), settings: () => go('settings'), other: () => go('other'), how: () => go('how'), garage: () => go('garage'), pause: () => pause(true), resume: () => pause(false), cam: () => tap('cam') };
if (net) Object.assign(acts, { again: () => net.again(), menu: () => net.lobby() });
document.addEventListener('click', (e) => { const t = e.target.closest('[data-open]'); if (t) { audio.wake(); go('setup', t.dataset.open, '?v=' + t.dataset.open); } const b = e.target.closest('[data-do]'); if (b) { audio.wake(); acts[b.dataset.do](); b.blur(); } });
for (const t of ['pointerdown', 'touchend', 'keydown']) document.addEventListener(t, () => audio.wake()); // iPhones only count the end of a touch
// Alley-Oop's own camera: behind the car while our side has the ball, on the ball while they have it or nobody does. After a basket it stays as it was until play goes on
const auto = () => save.version === 'oop' && save.autoCam; let onBall = false;
function camera() { if (!auto()) return save.followBall; if (view !== 'play' && view !== 'pause') return onBall = false; if (!['goal', 'over'].includes(m.phase)) onBall = watches(m, m.cars[mine]); return onBall; }
function tap(k) {
  if (k === 'cam' && view === 'play') { // Alley-Oop has three: by itself, chase, ball
    if (save.version !== 'oop') save.followBall = !save.followBall; else if (save.autoCam) save.autoCam = save.followBall = false; else if (save.followBall) save.autoCam = true; else save.followBall = true;
    keep(); for (const n of ['followBall', 'autoCam']) document.querySelectorAll(`[data-set=${n}]`).forEach(o => { o.checked = save[n]; }); toast(auto() ? 'Automatic camera' : save.followBall ? 'Ball camera' : 'Chase camera', '', 'small', 1);
  }
  if (k === 'pause') pause(view === 'play'); if (k === 'hide' && view === 'play' && !net) pause(true);
}
const poll = listen({ onKind: (k) => { body.dataset.input = k; }, onTap: tap });
pad.kind = coarse ? 'touch' : 'keys'; body.dataset.input = pad.kind;

// ── heads-up display ──
function toast(a, b = '', cls = '', t = 1.7) { const e = $('toast'); e.className = ''; void e.offsetWidth; e.firstElementChild.textContent = a; e.lastElementChild.textContent = b; e.className = 'on ' + cls; toastT = t; }
const who = (c) => c === m.cars[mine] && !crew?.watch ? 'You' : crew?.name(c) || `${TEAMS[c.team].name} ${c.slot + 1}`;
const old = {}; const put = (id, v) => { if (old[id] !== v) { old[id] = v; $(id).textContent = v; } };
function hud(force) {
  const me = m.cars[mine]; if (force) for (const k in old) delete old[k];
  put('s0', m.score[0]); put('s1', m.score[1]);
  const t = m.practice || m.overtime ? m.clock : Math.ceil(m.clock); put('clock', (m.overtime ? '+' : '') + Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'));
  $('clock').classList.toggle('low', !m.practice && !m.overtime && m.clock < 10);
  const word = m.dunks ? button(m, me) : null, ends = m.dunks ? sides(m, me) : null, held = m.owner === me || (!!word && (word[1] || m.ball.oop?.by.team === me.team)), aims = m.shot === 'aim', up = me.arms.map(a => a.state === 'up' ? a.q : null), on = aims && (up[0] !== null || up[1] !== null), popped = m.ball.pop === me, squat = me.dunk?.squat || 0;
  $('dial').hidden = !on && !squat; if (squat) { $('needle').style.height = `${4 + 96 * squat}%`; put('range', m.aim(me).three ? '3 points' : '2 points'); } if (held && !pad.slide && pad.kind !== 'touch') pad.aim = 0.45; pad.slide = held && aims; $('tyres').classList.toggle('ball', held); $('tyres').classList.toggle('slide', held && aims); $('tyres').classList.toggle('rolls', held && !!ver.rolls); $('tyres').classList.toggle('rest', me.dodge?.rest > 0); $('tyres').classList.toggle('hot', popped); $('tyres').classList.toggle('good', held && !!stage.good);
  put('padL', ends ? ends[0] : ver.least ? 'L' : held ? ver.pads[0] : 'L'); put('mid', word ? word[0] : !held ? 'Flip' : popped ? 'Hit it' : ver.pads[1]); put('padR', ends ? ends[1] : ver.least ? 'R' : held ? ver.pads[2] : 'R');
  $('dodge').classList.toggle('rest', me.dodge?.rest > 0);
  if (on) { // a bar that fills with the distance: the angle is always the same
    const q = up[0] ?? up[1]; $('needle').style.height = `${4 + 96 * q}%`; put('range', up[0] !== null && up[1] !== null ? (m.aim(me).three ? '3 points' : '2 points') : up[0] !== null ? 'Bends left' : 'Bends right');
  }
}
const ANYONE = ['basket', 'block', 'count', 'go', 'overtime', 'over']; // what people who only watch are told
function announce(e) {
  const me = m.cars[mine]; if (crew?.watch && !ANYONE.includes(e.type)) return;
  switch (e.type) {
    case 'basket': if (e.slam && e.by === me && !sync && !save.calm) slowly = 0.6;
      toast(e.slam ? (e.tricks > 1 ? 'Double flip ' : e.tricks ? 'Flip ' : '') + (e.oop ? (e.tricks ? 'alley-oop' : 'Alley-oop') : e.pts - e.tricks > 2 ? (e.tricks ? 'long-range slam' : 'Long-range slam') : e.tricks ? 'slam' : 'Slam') : e.dunk ? 'Drop-in dunk' : e.volley ? 'Volley' : e.back ? 'Over the shoulder' : e.hook && e.pop ? 'Fade shot' : e.flip ? 'Flip shot' : e.pop ? 'Pop shot' : e.hook ? 'Hook shot' : e.swish ? 'Swish' : e.by ? 'Bucket' : 'Lucky bounce', `${e.by ? who(e.by) : TEAMS[e.team].name}, +${e.pts}${e.assist ? `, assist ${who(e.assist).toLowerCase()}` : ''}`, 't' + e.team, 2.2); buzz(e.team === me.team ? 60 : 20); break;
    case 'pop': case 'smack': if (e.car === me) buzz(e.type === 'pop' ? 12 : 30); break;
    case 'lob': if (e.to === me) toast('Alley-oop!', 'Get to the rim and jump', `t${me.team} small`, 1.5); // and on to the next line
    case 'jump': case 'leap': case 'trick': case 'meet': if (e.car === me) buzz(e.type === 'meet' ? 30 : 14); break;
    case 'pass': if (e.to === me && m.shot === 'oop') toast('Pass to you', '', `t${me.team} small`, 0.9); break;
    case 'steal': if (e.car === me) { toast('Took it', '', `t${me.team} small`, 1); buzz(25); } else if (e.victim === me) { toast('They took it', '', `t${1 - me.team} small`, 1); buzz(40); } break;
    case 'fake': if (e.car === me && e.q > 0.08) { toast('Pump fake', '', 'small', 0.7); buzz(12); } break;
    case 'block': toast('Blocked', who(e.car), 't' + e.car.team, 1.2); break;
    case 'thru': if (e.car === me && m.phase === 'play') toast('Through the hoop', '', 'small', 0.8); break;
    case 'wreck': if (e.by === me) toast('Rolled them', '', `t${me.team} small`, 1); break;
    case 'count': $('count').textContent = e.n; $('count').className = ''; void $('count').offsetWidth; $('count').className = 'on'; break;
    case 'go': $('count').textContent = 'Go'; $('count').className = ''; void $('count').offsetWidth; $('count').className = 'on'; setTimeout(() => { $('count').className = ''; $('count').textContent = ''; }, 700); break;
    case 'inbound': stage.fresh = true; if (e.car === me) toast('Your ball', 'Get ready', 't' + me.team + ' small', 1.3); else if (e.car.team === me.team) toast('Your side\'s ball', '', 't' + me.team + ' small', 1.3); else toast('Their ball', 'Get ready', 't' + e.car.team + ' small', 1.3); break;
    case 'overtime': toast('Overtime', 'Next basket wins', '', 2.2); break;
    case 'over': setTimeout(results, 1300, m); break;
  }
}
function results(done) {
  if (done !== m || (view !== 'play' && !(net && view === 'pause'))) return; const won = m.winner === m.cars[mine].team; net?.over(m.winner); $('verdict').textContent = crew?.watch ? TEAMS[m.winner].name + ' win' : won ? 'You win' : 'You lose'; $('final').textContent = `${m.score[0]} – ${m.score[1]}`;
  $('verdict').style.color = TEAMS[m.winner].css;
  $('box').innerHTML = m.cars.map(c => `<tr class="t${c.team}${c === m.cars[mine] && !crew?.watch ? ' me' : ''}"><th>${who(c)}</th><td>${+c.stats.pts}</td><td>${+c.stats.makes}/${+c.stats.shots}</td><td>${+c.stats.steals}</td><td>${+c.stats.blocks}</td></tr>`).join('');
  pad.clear(); show('over');
}

// ── main loop ──
const still = { steer: 0, throttle: 0, drift: false, left: false, right: false };
function frame(t) {
  requestAnimationFrame(frame);
  const raw = (t - last) / 1000; last = t; const dt = Math.min(0.05, Math.max(0, raw || 0)); poll();
  if (view === 'idle' || FLAT.includes(view)) return; const live = view === 'play' || view === 'over' || (sync && view === 'pause');
  if (live && !paused) {
    const me = m.cars[mine], inp = view === 'play' ? read(dt) : still, wait = sync?.waiting;
    sync?.begin(dt); slowly = Math.max(0, slowly - dt); acc += dt * (slowly ? 0.35 : 1); while (acc >= STEP) { if (!sync) m.step(inp); else if (!wait) sync.step(inp); acc -= STEP; }
    if (sync) { sync.flush(); net.waiting(wait); }
    for (const e of m.events.splice(0)) { stage.event(e); audio.sound(e, me); announce(e); }
    hud(); if (view === 'play') audio.drive({ speed: Math.abs(me.speed) / CAR.maxSpeed, air: !me.grounded, drift: me.drifting, flip: me.flip.t < FLIP.time, holding: m.owner === me, squat: me.dunk?.squat || 0 }); audio.scene({ rush: !m.practice && m.phase !== 'over' && (m.overtime || m.clock <= 20) });
    if (toastT > 0 && (toastT -= dt) <= 0) $('toast').className = '';
    if (raw < 0.2) stage.pace(raw * 1000);
  }
  const draw = () => stage.draw(m, live ? acc / STEP : 1, dt, { me: mine, menu: !live, garage: view === 'garage', followBall: camera(), aim: !crew?.watch, line: save.line, ring: m.practice || m.skill === 0, calm: save.calm });
  if (sync) sync.draw(() => { draw(); crew.draw(m, stage, 3, view !== 'pause'); }); else if (!paused) draw();
}
addEventListener('resize', () => { if (!stage) return; stage.resize(); if (paused) stage.draw(m, 1, 0, { followBall: camera(), calm: true }); });

// ── online: the lobby page starts and stops the match, and passes the messages ──
if (net) {
  body.dataset.net = ''; for (const b of document.querySelectorAll('[data-do=menu]')) b.textContent = 'Back to the lobby'; $('pauseName').textContent = 'The match is still going';
  version(save.version); newMatch({ practice: true }); show('idle');
  crew = new People($('hud'), (c) => { mine = c; stage.fresh = true; });
  net.attach({ // last, as the match may start right here when the others are ready first
    look: () => ({ paint: save.paint, wheels: save.wheels }),
    start(o) {
      audio.wake(); mine = o.me ?? -1; looks = o.looks; where = COURTS.known(o.options.court); version(o.options.shot); newMatch(o.options); sync = new Sync(m, { ...o.sync, game: ROOFTOP, send: net.send }); mine = crew.start(m, o, TEAMS.map((t) => t.css));
      const t = m.cars[mine].team; if (crew.watch) delete body.dataset.team; else body.dataset.team = t; enter(false); if (!crew.watch) toast('You are ' + TEAMS[t].name, crew.mates(), `t${t} small`, 2.2);
    },
    receive: (d, car) => sync?.receive(d, car), leave: (car) => sync?.leave(car), join: (car) => sync?.join(car), fresh: () => sync?.fresh(),
    again: (t) => { document.querySelector('[data-do=again]').textContent = t; },
    stop() { sync = null; crew.stop(); show('idle'); },
  });
}
if (!net) { const s = history.state, v = s.v === 'play' ? 'setup' : s.v; menu(document.querySelector(`[data-screen="${v}"]`) ? v : 'menu', s.id); }
// back on a page the browser kept: settings may have changed in another game meanwhile
addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
if (net) loader.done(); requestAnimationFrame(frame);
window.rcbl = { get match() { return m; }, get stage() { return stage; }, save }; // handy in the browser console
