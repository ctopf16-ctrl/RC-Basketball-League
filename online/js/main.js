// The online lobby: get or type a code, pick any of the games together, play.
// This page holds the connection, and the games run in a frame inside it, so you can swap games without losing your friend.
import { Link, newCode, cleanCode, LETTERS } from '../../net/link.js';
import { padKeys, pick as ringOn } from '../../pad/pad.js';

const $ = (id) => document.getElementById(id), body = document.body, coarse = matchMedia('(pointer: coarse)').matches;
const VERSION = 2; // change this when the messages between the two pages change
const GAMES = {
  aim: { name: 'Rooftop', line: 'Aim up and down', page: '../index.html?net', bg: 'linear-gradient(160deg,#6a3f98,#e2617e 60%,#ffa765)' },
  flip: { name: 'Flip Shot', line: 'Your flip throws it', page: '../index.html?net', bg: 'linear-gradient(160deg,#0c1440,#3f56b8 60%,#b45cff)' },
  pop: { name: 'Pop Shot', line: 'Pop it up, hit it', page: '../index.html?net', bg: 'linear-gradient(160deg,#1c6fd0,#4aa5ee 60%,#ff4b5c)' },
  quick: { name: 'Quick Flick', line: 'Two sticks, let go', page: '../twinstick/index.html?net', bg: 'linear-gradient(160deg,#10394f,#1f7a7d 60%,#ff8a1f)' },
  sling: { name: 'Slingshot', line: 'Two sticks, pull back', page: '../twinstick/index.html?net', bg: 'linear-gradient(160deg,#3a1530,#a83440 60%,#ff9a4d)' },
  shoebox: { name: 'Night Court', line: 'Neon strip, one button', page: '../shoebox/index.html?net', bg: 'linear-gradient(160deg,#0b1440,#8a2433 60%,#ffa53a)' },
  blocks: { name: 'Block Party', line: 'Beach, big blocks', page: '../shoebox/index.html?v=blocks&net', bg: 'linear-gradient(160deg,#1a0f38,#a02c74 60%,#3fdcf5)' },
  junkyard: { name: 'Junkyard', line: 'Stretch up, block it', page: '../junkyard/index.html?net', bg: 'linear-gradient(160deg,#16110e,#8f3a12 60%,#ffc21f)' },
};
const MODES = { duel: { size: 1, humans: [0, 1], about: 'Just the two of you, one on each side.' }, bots: { size: 2, humans: [0, 2], about: 'One on each side, with a computer driver each.' }, team: { size: 2, humans: [0, 1], about: 'You two together against two computer drivers.' } };
const MINUTES = ['2', '3', '5'];

let link = null, view = 'start', notice = '', role = '', code = '', friend = null;
let picks = { game: 'aim', mode: 'duel', minutes: '3' }, round = 0, match = null, frame = null, api = null, ready = {}, away = { me: false, them: false }, looking = 0;
const ask = new URLSearchParams(location.search); if (Object.hasOwn(GAMES, ask.get('game'))) picks.game = ask.get('game');

const show = (v) => { view = v; body.dataset.view = v; document.querySelectorAll('[data-screen]').forEach((s) => { s.hidden = s.dataset.screen !== v; }); if (v === 'start') { $('notice').textContent = notice; $('notice').hidden = !notice; notice = ''; } if (v !== 'game') banner(''); };
const banner = (t) => { $('banner').textContent = t; $('banner').hidden = !t; };
const send = (m, sure) => link?.send(m, sure);

// ── the code ──
function open(how, c) {
  close(); role = how; code = c; friend = null; looking = Date.now(); link = new Link({ state, message }); how === 'host' ? link.host(c) : link.join(c); waiting();
}
function close() { if (link) { link.leave({ t: 'bye' }); link = null; } match = null; friend = null; away.them = false; if (api) api.stop(); }
let said = ''; // the last thing the link told us
function waiting() { show('wait'); $('bigcode').textContent = [...code].join(''); $('waitName').textContent = role === 'host' ? 'Your code' : 'Joining'; $('share').hidden = role !== 'host'; wording(); }
function wording() {
  if (view !== 'wait' || !link) return; const secs = (Date.now() - looking) / 1000; let t;
  if (!link.reachable && secs > 6) t = navigator.onLine === false ? 'You’re offline. Connect to the internet and this will carry on by itself.' : 'Can’t reach the matchmaking service. Still trying. Some school and work networks block it.';
  else if (role === 'host') t = said === 'lost' ? 'Your friend dropped out. They can get back in with the same code.' : !link.reachable ? 'Getting your code ready…' : 'Send these letters to your friend. The game starts here when they join, so come back to this page.';
  else if (said === 'full') t = 'That game already has two players. Trying again in case there’s room.';
  else if (said === 'lost') t = 'The connection dropped. Getting you back in…';
  else if (said === 'found') t = 'Found your friend. Connecting…';
  else if (said === 'trying') t = link.fails > 1 ? 'Found your friend, but the two of you can’t connect. Trying again. It helps to be on the same Wi-Fi, or to turn off a VPN.' : 'Connecting…';
  else t = secs > 9 ? 'Nobody has answered yet. Check the letters, and that your friend still has their code on screen.' : 'Looking for your friend…';
  if ($('waitText').textContent !== t) $('waitText').textContent = t;
}
setInterval(wording, 500);
function state(s) {
  if (s === 'taken') { code = newCode(); link = null; return open('host', code); } // two people got the same letters
  if (s !== 'opening' && s !== 'waiting' && s !== 'looking') said = s; else if (said !== 'lost') said = s;
  if (s === 'open') { send({ t: 'hi', v: VERSION }); if (role === 'host') send({ t: 'picks', picks }); return; }
  if (s === 'lost') { friend = null; match = null; away.them = false; looking = Date.now(); if (api) api.stop(); return waiting(); }
  if (s === 'trying' || s === 'full' || s === 'found') looking = Date.now();
  wording();
}

// ── messages from the friend ──
function message(m) {
  if (m.t === 'hi') {
    if (m.v !== VERSION) { close(); notice = 'One of you has an older copy of the game. Both reload this page and try again.'; return show('start'); }
    friend = true; if (view === 'wait') lobby(); if (document.hidden) send({ t: 'away', v: true }); return;
  }
  if (!friend) return;
  switch (m.t) {
    case 'bye': notice = 'Your friend left.'; if (role === 'host') { link.drop(true); friend = null; match = null; away.them = false; api?.stop(); said = 'lost'; waiting(); } else { close(); show('start'); } break;
    case 'ask': if (role === 'host') pick(m.k, m.v); break;
    case 'picks': if (role === 'guest' && fair(m.picks)) { picks = m.picks; draw(); } break;
    case 'go': if (role === 'host' && (view === 'lobby' || match?.over)) begin(); break; // both may press it at once
    case 'load': if (role === 'guest' && Object.hasOwn(GAMES, m.match?.game) && Object.values(MODES).some((k) => k.size === m.match.size && String(k.humans) === String(m.match.humans))) load(m.match); break;
    case 'ready': ready[m.round] = { ...ready[m.round], them: m.look || {} }; maybe(); break;
    case 'start': if (match && match.round === m.round) kick(m.looks); break;
    case 'lobby': if (view === 'game' && match?.round === m.round) lobby('Your friend went back to the lobby.'); break;
    case 'away': away.them = m.v; link.away = m.v; break;
    case 'g': if (match && m.round === match.round && match.on) api?.receive(m.d); break;
  }
}

const fair = (p) => p && Object.hasOwn(GAMES, p.game) && Object.hasOwn(MODES, p.mode) && MINUTES.includes(p.minutes);

// ── the lobby: both can choose, the host's copy is the one that counts ──
$('games').innerHTML = Object.entries(GAMES).map(([k, g]) => `<button value="${k}" style="--bg:${g.bg}"><b>${g.name}</b><span>${g.line}</span></button>`).join('');
function draw() {
  $('games').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.value === picks.game));
  document.querySelectorAll('[data-pick]').forEach((p) => p.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.value === picks[p.dataset.pick])));
  $('about').textContent = MODES[picks.mode].about; $('play').textContent = 'Play ' + GAMES[picks.game].name;
}
function pick(k, v) {
  if (!({ game: GAMES, mode: MODES }[k] ? Object.hasOwn({ game: GAMES, mode: MODES }[k], v) : k === 'minutes' && MINUTES.includes(v))) return;
  if (role === 'guest') send({ t: 'ask', k, v }); picks = { ...picks, [k]: v }; if (role === 'host') send({ t: 'picks', picks }); draw();
}
$('games').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) pick('game', b.value); });
document.querySelectorAll('[data-pick]').forEach((p) => p.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) pick(p.dataset.pick, b.value); }));
function lobby(text = 'You’re connected. You can both choose.') { match = null; api?.stop(); said = ''; $('lobbyText').textContent = text; draw(); show('lobby'); }

// ── a match: the host says which, both load it, and it starts when both are ready ──
function begin() { if (role !== 'host' || !friend) return; const m = MODES[picks.mode]; const o = { round: ++round, game: picks.game, minutes: +picks.minutes, size: m.size, humans: m.humans, seed: 1 + Math.floor(Math.random() * 1e9) }; send({ t: 'load', match: o }); load(o); }
function load(o) {
  match = { ...o, on: false }; round = o.round; const page = GAMES[o.game].page; api?.stop(); show('game'); banner('Loading ' + GAMES[o.game].name + '…'); const mine = match;
  setTimeout(() => { if (match === mine && !mine.on) { if (!api) { frame.remove(); frame = null; } rcnet.lobby('That game didn’t load on both of your devices. Try again, or pick another.'); } }, 30000);
  if (frame && frame.dataset.page === page) { if (api) loaded(); return; }
  frame?.remove(); api = null; frame = document.createElement('iframe'); frame.dataset.page = page; frame.allow = 'autoplay; fullscreen; gamepad'; frame.title = 'Game'; frame.src = page; $('stage').append(frame);
}
function loaded() { const look = api.look(); ready[match.round] = { ...ready[match.round], me: look }; send({ t: 'ready', round: match.round, look }); banner('Waiting for your friend to load…'); maybe(); }
function maybe() { // host: both are ready
  const r = match && ready[match.round]; if (role !== 'host' || !r?.me || !r.them || match.on) return; const looks = [r.me, r.them]; send({ t: 'start', round: match.round, looks }); kick(looks); ready = {};
}
function kick(looks) {
  const seat = role === 'host' ? 0 : 1, m = match; m.on = true; m.over = false; banner(''); const by = []; m.humans.forEach((c, i) => { by[c] = looks[i]; });
  api.start({ host: role === 'host', me: m.humans[seat], other: m.humans[1 - seat], looks: by, options: { size: m.size, humans: m.humans, minutes: m.minutes, seed: m.seed, skill: 1, shot: m.game } });
  frame.focus(); frame.contentWindow.focus();
}
// what the games can see of this page
window.rcnet = {
  attach(a) { api = a; insets(); if (match && view === 'game') loaded(); },
  send(d, sure = false) { if (match?.on) send({ t: 'g', round: match.round, d }, sure); },
  lobby(text) { send({ t: 'lobby', round: match?.round }); lobby(text); },
  again() { if (role === 'host') begin(); else send({ t: 'go' }); },
  over() { if (match) match.over = true; },
  waiting(v) { if (view === 'game' && match?.on) banner(away.them ? 'Your friend stepped away. The match waits for them.' : v ? 'Waiting for the connection…' : ''); },
  get hold() { return away.them || away.me; },
};
// notches: a frame can't see them, so tell it
const probe = document.createElement('i'); probe.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top,0) env(safe-area-inset-right,0) env(safe-area-inset-bottom,0) env(safe-area-inset-left,0)'; body.append(probe);
function insets() { const c = getComputedStyle(probe), r = frame?.contentDocument?.documentElement; if (r) for (const [k, v] of [['--T', 'Top'], ['--R', 'Right'], ['--B', 'Bottom'], ['--L', 'Left']]) r.style.setProperty(k, c['padding' + v]); }
addEventListener('resize', insets);

// ── buttons ──
const full = () => { if (coarse) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); };
const acts = {
  host() { said = ''; open('host', newCode()); },
  quit() { close(); show('start'); },
  play() { full(); if (role === 'host') begin(); else send({ t: 'go' }); },
  async share() {
    const url = new URL('?code=' + code, location.href.split(/[?#]/)[0]).href, text = `Play RC Basketball League with me. The code is ${code}.`;
    try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); $('share').textContent = 'Copied'; setTimeout(() => { $('share').textContent = 'Send the code'; }, 1600); } } catch { /* they changed their mind */ }
  },
};
document.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b) { acts[b.dataset.do](); b.blur(); } });
$('code').addEventListener('input', () => { $('code').value = cleanCode($('code').value); });
$('join').addEventListener('submit', (e) => { e.preventDefault(); const c = cleanCode($('code').value); if (c.length < 3) { notice = 'The code is three letters long.'; show('start'); $('code').focus(); return; } $('code').blur(); said = ''; open('guest', c); });
// typing the code with a controller: A on the box, then up and down change the letter, A goes on to the next, B takes one away
let spelling = false; padKeys((k, el) => {
  const box = $('code'), v = box.value; if (el !== box) { spelling = false; return false; } if (k === 'tip') return spelling ? '<b>▲</b><b>▼</b> Letter <b>A</b> Next <b>B</b> Undo' : '';
  if (!spelling) { if (k !== 'a') return false; spelling = true; if (!v) box.value = LETTERS[0]; return true; }
  if (k === 'up' || k === 'down') { const n = LETTERS.length, i = LETTERS.indexOf(v.slice(-1)); box.value = v.slice(0, -1) + LETTERS[i < 0 ? 0 : (i + (k === 'down' ? 1 : n - 1)) % n]; }
  else if (k === 'b' || k === 'left') { box.value = v.slice(0, -1); if (!box.value) spelling = false; }
  else if (v.length < 3) box.value += LETTERS[0]; else { spelling = false; ringOn($('join').querySelector('.go')); }
  return true;
});
let hidden = 0; document.addEventListener('visibilitychange', () => { away.me = document.hidden; send({ t: 'away', v: document.hidden }); if (document.hidden) hidden = Date.now(); else link?.wake(Date.now() - hidden > 5000); });
addEventListener('online', () => link?.wake()); addEventListener('pagehide', (e) => { if (!e.persisted) send({ t: 'bye' }); });
let lock; const awake = async () => { try { if (view !== 'start' && !document.hidden && (!lock || lock.released)) lock = await navigator.wakeLock?.request('screen'); } catch { /* not allowed here */ } }; setInterval(awake, 5000); // the screen stays on while you wait

if (cleanCode(ask.get('code') || '').length === 3) $('code').value = cleanCode(ask.get('code'));
if (location.search) history.replaceState(null, '', location.pathname);
if (!globalThis.crypto?.subtle || !globalThis.RTCPeerConnection) notice = 'Online play needs an up-to-date browser and a secure (https) address.';
draw(); show('start');
