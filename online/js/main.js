// The online lobby: get or type a code, pick a game and sides together, play. Up to six people in one room.
// This page holds the connection, and the games run in a frame inside it, so you can swap games without losing anybody.
// The person who made the room is the host: their copy of the room is the one that counts, and their page runs the real match.
import { padKeys, pick as ringOn } from '../../pad/pad.js';
import { Link, newCode, cleanCode, LETTERS } from '../../net/link.js';
import { cleanName } from '../../net/people.js';
import { picker } from '../../courts/pick.js';
import * as ROOFS from '../../courts/roof.js';
import * as SHOEBOXES from '../../courts/box.js';

const $ = (id) => document.getElementById(id), body = document.body, coarse = matchMedia('(pointer: coarse)').matches;
const VERSION = 9; // change this when the messages between the pages change
const FULL = 6;    // people in a room
const PATIENCE = 8; // with three or more playing, seconds before the computer drives for somebody who has gone quiet
const ROOF = '../index.html?net', TWIN = '../twinstick/index.html?net';
const GAMES = { // the three main games, then the others. max: cars on each side. min: the fewest, if one is not enough
  oop: { name: 'Alley-Oop', type: 'dunk', min: 2, max: 3, page: ROOF, teams: ['Kings', 'Aces'] },
  pop: { name: 'Pop Shot', type: 'classic', max: 3, page: ROOF, teams: ['Splash', 'Punch'] },
  junkyard: { name: 'High Rise', type: 'street', max: 2, page: '../junkyard/index.html?net', teams: ['Cranes', 'Towers'] },
  aim: { name: 'Long Shot', type: 'classic', max: 3, page: ROOF, teams: ['Volts', 'Blaze'] },
  jump: { name: 'Jump Slam', type: 'dunk', max: 3, page: ROOF, teams: ['Springs', 'Rockets'] },
  blocks: { name: 'Block Party', type: 'street', max: 2, page: '../shoebox/index.html?v=blocks&net', teams: ['Sharks', 'Flamingos'] },
  flip: { name: 'Flip Shot', type: 'classic', max: 3, page: ROOF, teams: ['Limes', 'Violets'] },
  ramp: { name: 'Ramp Slam', type: 'dunk', max: 3, page: ROOF, teams: ['Grinders', 'Rollers'] },
  shoebox: { name: 'Night Court', type: 'street', max: 2, page: '../shoebox/index.html?net', teams: ['Coyotes', 'Rattlers'] },
  quick: { name: 'Quick Flick', type: 'sticks', max: 3, page: TWIN, teams: ['Tangerines', 'Plums'] },
  sling: { name: 'Slingshot', type: 'sticks', max: 3, page: TWIN, teams: ['Cobalts', 'Jades'] },
};
const least = (g) => GAMES[g].min || 1;
const MINUTES = [2, 3, 5];
const courts = (g) => GAMES[g].type === 'street' ? SHOEBOXES : ROOFS; // each kind of game has its own courts

const has = (g, id) => courts(g).COURTS.some((c) => c.id === id);

let link = null, view = 'start', notice = '', role = '', code = '', me = 0, inside = false; // me: your number in the room, the host is 0. inside: a guest who has been let in
let room = null, round = 0, match = null, frame = null, api = null, looking = 0;
let name = ''; try { name = cleanName(localStorage.getItem('rcbl-name')); } catch {}
const ask = new URLSearchParams(location.search), wanted = Object.hasOwn(GAMES, ask.get('game')) ? ask.get('game') : 'pop';

const show = (v) => { view = v; body.dataset.view = v; document.querySelectorAll('[data-screen]').forEach((s) => { s.hidden = s.dataset.screen !== v; }); if (v === 'start') { $('notice').textContent = notice; $('notice').hidden = !notice; notice = ''; } if (v !== 'game') banner(''); };
let bannerT = 0; const banner = (t, secs = 0) => { clearTimeout(bannerT); if ($('banner').textContent !== t) $('banner').textContent = t; $('banner').hidden = !t; if (secs) bannerT = setTimeout(banner, secs * 1000, ''); };
const send = (m, sure, to) => link?.send(m, sure, to), host = () => role === 'host';
const person = (id) => room?.people.find((p) => p.id === id), called = (id) => person(id)?.name || 'Somebody';
const list = (l) => l.length < 3 ? l.join(' and ') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1);

// ── the code ──
function open(how, c) {
  close(); role = how; code = c; looking = Date.now(); link = new Link({ state, message }, { max: FULL - 1 });
  if (how === 'host') { me = 0; room = { game: wanted, size: least(wanted), minutes: 3, court: 'home', on: false, people: [], seats: Array(least(wanted) * 2).fill(null) }; ids.clear(); lines.clear(); count = 0; enter(0, name); link.host(c); } else link.join(c);
  waiting();
}
function close() { if (link) { link.leave({ t: 'bye' }); link = null; } match = null; room = null; inside = false; if (api) api.stop(); }
let said = ''; // the last thing the link told us
function waiting() { show('wait'); $('bigcode').textContent = code; $('waitName').textContent = host() ? 'Your code' : 'Joining'; $('share').hidden = !host(); wording(); }
function wording() {
  if (view !== 'wait' || !link) return; const secs = (Date.now() - looking) / 1000; let t;
  if (!link.reachable && secs > 6) t = navigator.onLine === false ? 'You’re offline. Connect to the internet and this will carry on by itself.' : 'Can’t reach the matchmaking service. Still trying. Some school and work networks block it.';
  else if (host()) t = said === 'lost' ? 'Your friend dropped out. They can get back in with the same code.' : !link.reachable ? 'Getting your code ready…' : 'Send these letters to your friends, up to five of them. The game starts here when the first one joins, so come back to this page.';
  else if (said === 'full') t = 'That game already has six people. Trying again in case there’s room.';
  else if (said === 'lost') t = 'The connection dropped. Getting you back in…';
  else if (said === 'found') t = 'Found your friend. Connecting…';
  else if (said === 'trying') t = link.fails > 1 ? 'Found your friend, but the two of you can’t connect. Trying again. It helps to be on the same Wi-Fi, or to turn off a VPN.' : 'Connecting…';
  else t = secs > 9 ? 'Nobody has answered yet. Check the letters, and that your friend still has their game open.' : 'Looking for your friend…';
  if ($('waitText').textContent !== t) $('waitText').textContent = t;
}
setInterval(wording, 500);

// host: each connection (the link's own long id) and the short number that person has in the room
const ids = new Map(), lines = new Map(); let count = 0;
function state(s, id) {
  if (s === 'taken') { code = newCode(); link = null; return open('host', code); } // two rooms got the same letters
  if (host() && s === 'open') return; // they say hello next
  if (host() && s === 'lost') { if (ids.has(id)) gone(ids.get(id), false); return; }
  if (s !== 'opening' && s !== 'waiting' && s !== 'looking') said = s; else if (said !== 'lost') said = s;
  if (s === 'open') return send({ t: 'hi', v: VERSION, name });
  if (s === 'lost') { match = null; inside = false; looking = Date.now(); api?.stop(); return waiting(); }
  if (s === 'trying' || s === 'full' || s === 'found') looking = Date.now();
  wording();
}

// ── the room, on the host's side. The order of the people is also the order in which they get to play next ──
const seated = (id) => room.seats.indexOf(id), waitingToPlay = () => room.people.filter((p) => !p.sit && !p.gone && seated(p.id) < 0);
function seat(id) { // the first free seat, on the side with fewer people
  const n = (t) => room.seats.slice(t * room.size, (t + 1) * room.size).filter((x) => x !== null).length;
  for (const t of n(1) < n(0) ? [1, 0] : [0, 1]) for (let i = t * room.size; i < (t + 1) * room.size; i++) if (room.seats[i] === null) { room.seats[i] = id; return true; }
  return false;
}
const fill = () => { for (const p of waitingToPlay()) if (!seat(p.id)) break; };
function resize(size) { // everybody stays on their side if there is room
  const old = room.seats, was = room.size, extra = []; room.size = size; room.seats = Array(size * 2).fill(null);
  for (const t of [0, 1]) { const l = old.slice(t * was, (t + 1) * was).filter((x) => x !== null); l.forEach((id, i) => { if (i < size) room.seats[t * size + i] = id; else extra.push(id); }); }
  extra.forEach(seat); fill();
}
function enter(id, n) { room.people.push({ id, name: cleanName(n) || `Player ${[1, 2, 3, 4, 5, 6].find((k) => !room.people.some((p) => p.name === `Player ${k}`))}`, sit: false }); if (!room.on) fill(); }
function gone(id, meant) { // meant: they left. Otherwise the connection dropped and they may be back
  const p = person(id); if (!p) return; const car = match?.on ? match.cars[id] : undefined, others = () => room.people.some((q) => q.id && !q.gone);
  if (room.on && !match?.over && !meant && car !== undefined) { p.gone = true; api?.leave(car); banner(`${p.name} dropped out. The computer drives until they’re back.`, 4); return tell(); }
  room.people = room.people.filter((q) => q !== p); room.seats = room.seats.map((x) => x === id ? null : x); for (const [k, v] of ids) if (v === id) ids.delete(k); lines.delete(id);
  if (!others()) return alone();
  if (room.on && !match?.over) { if (car !== undefined) { api?.leave(car); banner(`${p.name} left. The computer took over.`, 4); } maybe(); } else fill();
  tell();
}
function tidy() { room.on = false; room.people = room.people.filter((p) => !p.gone); room.seats = room.seats.map((x) => person(x) ? x : null); } // no match is on, so nobody's place is kept
function alone() { match = null; tidy(); fill(); api?.stop(); said = 'lost'; looking = Date.now(); waiting(); } // the room stays open for whoever comes back
function tell() { if (host()) send({ t: 'room', room }); draw(); }
function change(id, k, v) { // somebody picked something
  const p = person(id); if (!p) return;
  if (k === 'name') { const n = cleanName(v); if (n) p.name = n; return tell(); }
  if (room.on) return;
  if (k === 'game' && Object.hasOwn(GAMES, v)) { if (courts(v) !== courts(room.game)) room.court = 'home'; room.game = v; if (room.size > GAMES[v].max) resize(GAMES[v].max); if (room.size < least(v)) resize(least(v)); }
  else if (k === 'size' && Number.isInteger(v) && v >= least(room.game) && v <= GAMES[room.game].max) resize(v);
  else if (k === 'court' && has(room.game, v)) room.court = v;
  else if (k === 'minutes' && MINUTES.includes(v)) room.minutes = v;
  else if (k === 'seat' && Number.isInteger(v)) {
    const was = seated(id); if (v === -1) { p.sit = true; if (was >= 0) room.seats[was] = null; fill(); }
    else if (v >= 0 && v < room.seats.length && room.seats[v] === null) { if (was >= 0) room.seats[was] = null; room.seats[v] = id; p.sit = false; }
  }
  tell();
}
function finished(winner) { // people who were watching come on, and the side that lost goes to the back of the queue
  tidy(); fill();
  const next = waitingToPlay(), lost = room.seats.slice((1 - winner) * room.size, (2 - winner) * room.size).filter((x) => x !== null && match.cars[x] !== undefined); // not somebody who only just sat down
  for (const id of lost) { const p = next.shift(); if (!p) break; room.seats[seated(id)] = p.id; const off = person(id); room.people = [...room.people.filter((q) => q !== off), off]; }
  tell();
}

// ── messages ──
const real = (r) => r && Object.hasOwn(GAMES, r.game) && [1, 2, 3].includes(r.size) && r.size >= least(r.game) && r.size <= GAMES[r.game].max && MINUTES.includes(r.minutes) && has(r.game, r.court) && Array.isArray(r.people) && r.people.length <= FULL + 5 && Array.isArray(r.seats) && r.seats.length === r.size * 2;
const fair = (o) => o && Object.hasOwn(GAMES, o.game) && [1, 2, 3].includes(o.size) && o.size >= least(o.game) && o.size <= GAMES[o.game].max && MINUTES.includes(o.minutes) && has(o.game, o.court) && Object.values(o.cars || {}).every((c) => Number.isInteger(c) && c >= 0 && c < o.size * 2);
const OLD = 'One of you has an older copy of the game. Both reload this page and try again.';
function message(m, from) {
  if (!m || typeof m !== 'object') return; if (host()) return heard(m, from);
  switch (m.t) {
    case 'old': close(); notice = OLD; return show('start');
    case 'you': me = m.id; inside = true; break;
    case 'room': if (!inside || !real(m.room)) return; room = { ...m.room, people: m.room.people.map((p) => ({ ...p, name: cleanName(p.name) })) }; if (view === 'wait') lobby(); draw(); break;
    case 'load': if (inside && fair(m.match)) load(m.match); break;
    case 'start': if (match && match.round === m.round && !match.on) kick(m.looks); break;
    case 'lobby': if (view === 'game' && match?.round === m.round) lobby(m.text); break;
    case 'bye': close(); notice = 'The person who started the game left.'; show('start'); break;
    case 'away': link.away(undefined, !!m.v); break;
    case 'g': if (match?.on && m.round === match.round) api?.receive(m.d); break;
  }
}
function heard(m, line) { // host: from one of the guests
  if (m.t === 'hi') {
    if (m.v !== VERSION) { send({ t: 'old' }, true, line); setTimeout(() => link?.drop(true, line), 500); return; }
    let id = ids.get(line); if (id !== undefined && person(id)) delete person(id).gone; else { id = ++count; ids.set(line, id); enter(id, m.name); } lines.set(id, line);
    send({ t: 'you', id }, true, line); if (view === 'wait') lobby(); tell(); if (document.hidden) send({ t: 'away', v: true }, true, line);
    if (room.on && match && !match.over) send({ t: 'load', match: plain() }, true, line); return;
  }
  const id = ids.get(line), p = person(id); if (!p) return;
  switch (m.t) {
    case 'bye': link.drop(true, line); gone(id, true); break;
    case 'ask': change(id, m.k, m.v); break;
    case 'go': if (view === 'lobby' && !room.on || match?.over) begin(); break; // several may press it at once
    case 'ready': if (match && m.round === match.round) { match.ready[id] = m.look && typeof m.look === 'object' ? m.look : {}; if (match.on) late(id); else maybe(); } break;
    case 'out': // back to the lobby. With only two of you the match ends, otherwise it goes on without them
      if (!match || m.round !== match.round || !room.on) break; if (room.people.filter((q) => !q.gone).length < 3) stop(`${p.name} went back to the lobby.`); else { delete match.ready[id]; if (match.on && match.cars[id] !== undefined) { api?.leave(match.cars[id]); banner(`${p.name} went back to the lobby. The computer took over.`, 4); } else maybe(); } break;
    case 'back': if (room.on && match && !match.over) send({ t: 'load', match: plain() }, true, line); break;
    case 'away': p.away = !!m.v; link.away(line, !!m.v); break;
    case 'g': { const car = match?.on && m.round === match.round && match.ready[id] ? match.cars[id] : undefined; if (car !== undefined) api?.receive(m.d, car); } break;
  }
}

// ── the lobby: everybody can choose ──
const MAIN = 3; // the games after these stay folded away until somebody asks for them
$('games').innerHTML = Object.entries(GAMES).map(([k, g], i) => `<button value="${k}" data-type="${g.type}"${i < MAIN ? '' : ' class="other"'}><b>${g.name}</b></button>`).join('') + '<button id="rest">Other games</button>';
const unfold = (v) => { $('games').classList.toggle('all', v); $('rest').textContent = v ? 'Fewer games' : 'Other games'; $('rest').setAttribute('aria-expanded', v); }; unfold(false);
const press = (box, v) => $(box).querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.value === String(v)));
function draw() {
  if (!room) return; const g = GAMES[room.game]; if (Object.keys(GAMES).indexOf(room.game) >= MAIN) unfold(true); const n = room.people.filter((p) => !p.gone).length; press('games', room.game); press('size', room.size); press('minutes', room.minutes); drawCourt(courts(room.game));
  $('size').querySelector('[value="3"]').hidden = g.max < 3; $('size').querySelector('[value="1"]').hidden = least(room.game) > 1; { const c = $('roomCode'); if (c) c.textContent = code; } $('invite').hidden = n >= FULL;
  $('sides').replaceChildren(...[0, 1].map((t) => {
    const box = document.createElement('section'), h = document.createElement('h3'); h.textContent = g.teams[t]; box.append(h);
    for (let i = t * room.size; i < (t + 1) * room.size; i++) box.append(chip(room.seats[i], i)); return box;
  }));
  const bench = room.people.filter((p) => seated(p.id) < 0 && !p.gone), here = seated(me) >= 0; $('bench').hidden = !bench.length && !here;
  $('bench').replaceChildren(...bench.map((p) => chip(p.id, -1)), ...(here && !room.on ? [button('Just watch', -1)] : []));
  const up = waitingToPlay().length; $('about').textContent = room.on ? 'A match is on. You’re in the next one.' : up ? `${up === 1 ? 'One of you watches' : up + ' of you watch'} first, then ${up === 1 ? 'takes' : 'take'} over from the side that loses.${room.size < g.max ? ' Pick more cars a side to get everybody in.' : ''}` : room.seats.includes(null) ? 'The computer drives the empty cars. Tap one to take it.' : 'Everybody’s in.';
  $('lobby').dataset.on = room.on; $('play').textContent = room.on ? 'Back to the match' : 'Play ' + g.name; $('play').disabled = !room.on && room.seats.every((x) => x === null);
  api?.again?.(next());
}
const next = () => up() ? 'Next match' : 'Play again', up = () => room && !room.on && match?.over && room.seats.some((id) => id !== null && match.cars[id] === undefined);
function chip(id, i) { if (id === null) return button('Computer', i); const e = document.createElement('span'); e.className = 'chip' + (id === me ? ' me' : ''); e.textContent = called(id) + (id === me ? ' (you)' : ''); return e; }
function button(text, v) { const b = document.createElement('button'); b.className = 'chip free'; b.textContent = text; b.disabled = room.on; b.addEventListener('click', () => pick('seat', v)); return b; }
function pick(k, v) { if (host()) change(0, k, v); else send({ t: 'ask', k, v }); }
for (const k of ['games', 'size', 'minutes']) $(k).addEventListener('click', (e) => { const b = e.target.closest('button'); if (b?.id === 'rest') return unfold(!$('games').classList.contains('all')); if (b && !room.on) { pick(k === 'games' ? 'game' : k, k === 'games' ? b.value : +b.value); if (k === 'games') unfold(false); } });
const drawCourt = picker($('court'), ROOFS, () => room?.court, (id) => { if (!room.on) pick('court', id); });
function lobby(text = '') { match = null; api?.stop(); said = ''; $('lobbyText').textContent = text; draw(); show('lobby'); }

// ── a match: the host says which, everybody loads it, and it starts when the people playing are ready ──
const plain = () => { const { round, game, court, minutes, size, seed, cars, names } = match; return { round, game, court, minutes, size, seed, cars, names }; };
function begin() {
  if (!host() || room.on) return; if (room.people.length < 2) return alone(); if (room.seats.every((x) => x === null)) return; const cars = {}, names = {};
  room.seats.forEach((id, i) => { if (id !== null) { cars[id] = i; names[i] = called(id); } }); room.on = true; tell();
  const o = { round: ++round, game: room.game, court: room.court, minutes: room.minutes, size: room.size, seed: 1 + Math.floor(Math.random() * 1e9), cars, names }; send({ t: 'load', match: o }); load(o);
}
function stop(text) { if (!host() || !match) return; send({ t: 'lobby', round: match.round, text }); tidy(); if (room.people.length < 2) return alone(); fill(); lobby(text); tell(); }
function load(o) {
  api?.stop(); match = { ...o, names: Object.fromEntries(Object.entries(o.names || {}).map(([k, n]) => [k, cleanName(n)])), on: false, over: false, ready: {}, t: Date.now() }; round = o.round; const page = GAMES[o.game].page, mine = match; show('game'); banner('');
  if (host()) { setTimeout(() => { if (match === mine && !mine.on) maybe(true); }, 15000); }
  setTimeout(() => { if (match !== mine || mine.on) return; if (!api) { frame?.remove(); frame = null; } const t = 'That game didn’t load on enough devices. Try again, or pick another.'; if (host()) stop(t); else rcnet.lobby(); }, 30000);
  if (frame && frame.dataset.page === page) { if (api) loaded(); return; }
  frame?.remove(); api = null; frame = document.createElement('iframe'); frame.dataset.page = page; frame.allow = 'autoplay; fullscreen; gamepad'; frame.title = 'Game'; frame.src = page; $('stage').append(frame);
}
function loaded() { const look = api.look(); if (host()) { match.ready[0] = look; maybe(); } else send({ t: 'ready', round: match.round, look }); if (!match.on) banner('Waiting for the others to load…'); }
function maybe(now) { // host: is everybody ready who has a car? now: they have had long enough, start with who is here
  if (!host() || !match || match.on || !match.ready[0]) return; const here = room.people.filter((p) => !p.gone && match.cars[p.id] !== undefined), slow = here.filter((p) => !match.ready[p.id]);
  if (slow.length && !(now || Date.now() - match.t > 15000) || (slow.length && room.people.length < 3)) return;
  const looks = {}; for (const [id, car] of Object.entries(match.cars)) if (match.ready[id]) looks[car] = match.ready[id]; match.looks = looks;
  for (const p of room.people) if (p.id && match.ready[p.id]) send({ t: 'start', round: match.round, looks }, true, lines.get(p.id)); kick(looks);
  for (const [id, car] of Object.entries(match.cars)) if (!match.ready[id]) api.leave(car);
}
function late(id) { // host: somebody came in while the match is running, to watch or to get their car back
  if (match.over) return send({ t: 'lobby', round: match.round, text: 'That match just finished.' }, true, lines.get(id)); send({ t: 'start', round: match.round, looks: match.looks }, true, lines.get(id)); const car = match.cars[id]; if (car !== undefined) { api.join(car); banner(`${called(id)} is back.`, 2); } else api.fresh();
}
function kick(looks) {
  const m = match, car = m.cars[me] ?? null, people = Object.values(m.cars).sort(); m.on = true; banner('');
  api.start({ me: car, people, names: m.names, looks: looks || {}, sync: { host: host(), me: car, people, patience: people.length > 2 ? PATIENCE : Infinity }, options: { size: m.size, humans: people, minutes: m.minutes, seed: m.seed, skill: 1, shot: m.game, court: m.court } }); api.again(next());
  frame.focus(); frame.contentWindow.focus();
}
// what the games can see of this page
window.rcnet = {
  attach(a) { api = a; insets(); if (match && view === 'game') loaded(); },
  send(d, sure = false) { if (match?.on) send({ t: 'g', round: match.round, d }, sure); },
  lobby() { // the button in the game
    if (host()) return match && !match.over ? stop(`${called(0)} went back to the lobby.`) : room.people.length < 2 ? alone() : lobby(); if (match && !match.over) send({ t: 'out', round: match.round }); lobby();
  },
  again() { if (host()) begin(); else send({ t: 'go' }); },
  over(winner) { if (!match || match.over) return; match.over = true; if (host()) finished(winner); draw(); },
  waiting(v) { // called every frame
    if (view !== 'game' || !match?.on) return; const away = v && host() ? room.people.filter((p) => p.away && match.cars[p.id] !== undefined).map((p) => p.name) : [];
    if (v) { if ($('banner').hidden || !bannerWait) banner(away.length ? `${list(away)} stepped away. The match waits for them.` : 'Waiting for the connection…'); bannerWait = true; } else if (bannerWait) { bannerWait = false; banner(''); }
  },
};
let bannerWait = false;
// notches: a frame can't see them, so tell it
const probe = document.createElement('i'); probe.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top,0) env(safe-area-inset-right,0) env(safe-area-inset-bottom,0) env(safe-area-inset-left,0)'; body.append(probe);
function insets() { const c = getComputedStyle(probe), r = frame?.contentDocument?.documentElement; if (r) for (const [k, v] of [['--T', 'Top'], ['--R', 'Right'], ['--B', 'Bottom'], ['--L', 'Left']]) r.style.setProperty(k, c['padding' + v]); }
addEventListener('resize', insets);

// ── buttons ──
const full = () => { if (coarse) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); };
const acts = {
  host() { said = ''; open('host', newCode()); },
  quit() { close(); show('start'); },
  play() { full(); if (host()) begin(); else send({ t: room.on ? 'back' : 'go' }); },
  async share(b) {
    const url = new URL('?code=' + code, location.href.split(/[?#]/)[0]).href, text = `Play RC Basketball League with me. The code is ${code}.`, was = b.innerHTML;
    try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); if (b.textContent !== 'Copied') { b.textContent = 'Copied'; setTimeout(() => { b.innerHTML = was; }, 1600); } } } catch { /* they changed their mind */ }
  },
};
document.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b) { acts[b.dataset.do](b); b.blur(); } });
$('name').value = name; $('name').addEventListener('change', () => { name = $('name').value = cleanName($('name').value); try { localStorage.setItem('rcbl-name', name); } catch {} });
$('code').addEventListener('input', () => { $('code').value = cleanCode($('code').value); });
$('join').addEventListener('submit', (e) => { e.preventDefault(); const c = cleanCode($('code').value); if (c.length < 3) { notice = 'The code is three letters long.'; show('start'); $('code').focus(); return; } $('code').blur(); said = ''; open('guest', c); });
// typing with a controller: A on a box, then up and down change the letter, right goes on to the next and B takes one away. A goes on too in the code, and is the end of a name
const BOXES = { code: { letters: LETTERS, end: () => ringOn($('join').querySelector('.go')) }, name: { letters: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', end: () => $('name').dispatchEvent(new Event('change')) } };
let spelling = null; padKeys((k, el) => {
  const b = BOXES[el?.id]; if (spelling && spelling !== el) { const was = spelling; spelling = null; if (was.id === 'name') BOXES.name.end(); } if (!b) return false;
  const v = el.value, L = b.letters, code = el.id === 'code', more = v.length < el.maxLength; if (k === 'tip') return spelling ? `<b>▲</b><b>▼</b> Letter ${code ? '' : '<b>▶</b> Next '}<b>A</b> ${code ? 'Next' : 'Done'} <b>B</b> Undo` : '';
  if (!spelling) { if (k !== 'a') return false; spelling = el; if (!v) el.value = L[0]; return true; }
  if (k === 'up' || k === 'down') { const i = L.indexOf(v.slice(-1).toUpperCase()); el.value = v.slice(0, -1) + L[i < 0 ? 0 : (i + (k === 'down' ? 1 : L.length - 1)) % L.length]; }
  else if (k === 'b' || k === 'left') { el.value = v.slice(0, -1); if (!el.value) { spelling = null; if (!code) b.end(); } }
  else if (more && (code || k === 'right')) el.value += L[0]; else if (code || k === 'a') { spelling = null; b.end(); }
  return true;
});
let hidden = 0; document.addEventListener('visibilitychange', () => { send({ t: 'away', v: document.hidden }); if (document.hidden) hidden = Date.now(); else link?.wake(Date.now() - hidden > 5000); });
addEventListener('online', () => link?.wake()); addEventListener('pagehide', (e) => { if (!e.persisted) send({ t: 'bye' }); });
let lock; const awake = async () => { try { if (view !== 'start' && !document.hidden && (!lock || lock.released)) lock = await navigator.wakeLock?.request('screen'); } catch { /* not allowed here */ } }; setInterval(awake, 5000); // the screen stays on while you wait

if (cleanCode(ask.get('code') || '').length === 3) $('code').value = cleanCode(ask.get('code'));
if (location.search) history.replaceState(null, '', location.pathname);
if (!globalThis.crypto?.subtle || !globalThis.RTCPeerConnection) notice = 'Online play needs an up-to-date browser and a secure (https) address.';
show('start');
window.lobby = { get room() { return room; }, get match() { return match; }, get link() { return link; }, get api() { return api; } }; // handy in the browser console
