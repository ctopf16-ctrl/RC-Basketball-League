// The page where the Xbox controller is set up, game by game. Changes work on this device at once.
// "Save for everyone" sends them to GitHub as an issue, and .github/workflows/controls.yml puts them in pad/controls.json, if the issue is the owner's.
import { GAMES, BUTTONS, MOST, OWN, all, tidy, taken, give, spell, say } from '../../pad/controls.js';
import { gamepad, value, padKeys, quiet, controls, change, newest, developer, same } from '../../pad/pad.js';

const $ = (id) => document.getElementById(id), REPO = 'https://github.com/ctopf16-ctrl/RC-Basketball-League', ask = new URLSearchParams(location.search);
if (ask.has('dev')) { try { if (ask.get('dev') === 'off') { localStorage.removeItem('rcbl-dev'); change(null); } else localStorage.setItem('rcbl-dev', '1'); } catch { /* private window */ } } // the developer's own page
const mayEdit = developer(); let id = Object.hasOwn(GAMES, ask.get('g')) ? ask.get('g') : 'aim', sent = 0, busy = null;
const here = () => controls().now, put = (c) => { change({ ...here(), [id]: c }); draw(); };
if (Object.hasOwn(GAMES, ask.get('g'))) $('back').href = '../' + GAMES[id].page;
$('back').addEventListener('click', (e) => { try { if (history.length > 1 && document.referrer && new URL(document.referrer).origin === location.origin) { e.preventDefault(); history.back(); } } catch { /* use the link */ } });
$('intro').textContent = OWN ? 'Pick a game, then pick a button to change it.' : mayEdit ? 'Pick a game, then pick a button to change it. It works on this phone straight away. Save it for everyone when you like it.' : 'These are the same for everyone for now.';

$('games').innerHTML = Object.entries(GAMES).map(([k, g]) => `<button value="${k}" data-type="${g.type}">${g.name}</button>`).join('');
$('games').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { id = b.value; draw(); } });

function draw() {
  const g = GAMES[id], c = here()[id], tag = mayEdit ? 'button' : 'span', rows = [], row = (what, l) => rows.push(`<div><span class="what">${what}</span><span class="keys">${l.join('')}</span></div>`), stick = (s) => (s === 'L' ? 'Left' : 'Right') + ' stick';
  if (g.set.move) {
    const two = (act, on, off, is) => mayEdit ? [[1, on], [0, off]].map(([v, t]) => `<button data-stick="${act}" value="${v}" class="${!!v === is ? 'on' : ''}" aria-pressed="${!!v === is}">${t}</button>`) : [`<span class="key">${is ? on : off}</span>`];
    row('Drive', two('move', stick('L'), stick('R'), c.move === 'L')); if ('shoot' in g.set) row('Shoot: push it, let go', two('shoot', stick(c.move === 'L' ? 'R' : 'L'), 'Buttons only', c.shoot));
  } else row('Drive', ['<span>Left stick for the left wheels, right stick for the right</span>']);
  for (const a in g.acts) row(g.acts[a], [...c[a].map((b, i) => `<${tag} class="key" data-act="${a}" data-at="${i}">${say(b)}</${tag}>`), ...(mayEdit ? (c[a].length < MOST ? [`<button data-act="${a}" data-at="${c[a].length}" aria-label="Add a button: ${g.acts[a]}">+</button>`] : []) : c[a].length ? [] : ['<span>Not used</span>'])]);
  $('map').innerHTML = rows.join(''); $('games').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.value === id)); state();
}
function state() { // whose are these?
  $('send').hidden = !mayEdit; if (!mayEdit) return; const mine = !same(controls().now, controls().live); $('undo').hidden = $('publish').hidden = !mine || OWN;
  $('state').textContent = OWN ? '' : !mine ? (sent ? 'Saved. Everyone has these now.' : 'Everyone has these.') : sent ? 'If you pressed Create on GitHub, everyone gets these in a minute or two. This page will say when.' : 'Your changes are only on this phone so far. Save for everyone opens GitHub: press Create there.';
  $('reset').hidden = same(here()[id], tidy(id, {})); const only = Object.fromEntries(Object.entries(here()).filter(([k, c]) => !same(c, tidy(k, {}))));
  $('publish').href = `${REPO}/issues/new?title=${encodeURIComponent('Xbox controls')}&body=${encodeURIComponent('Press Create below and everyone gets these controls.\n\n```json\n' + JSON.stringify(only) + '\n```\n')}`;
}
$('map').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const c = here()[id];
  if (b.dataset.stick === 'move') put(tidy(id, { ...c, move: b.value === '1' ? 'L' : 'R' })); else if (b.dataset.stick) put(tidy(id, { ...c, shoot: b.value === '1' })); else if (b.dataset.act) listen(b.dataset.act, +b.dataset.at);
});
$('undo').addEventListener('click', () => { change(null); draw(); }); $('reset').addEventListener('click', () => put(tidy(id, {})));
$('publish').addEventListener('click', () => { sent = Date.now(); setTimeout(state, 500); });
setInterval(async () => { if (sent && !document.hidden && Date.now() - sent < 900000 && !same(controls().now, controls().live)) { await newest(); draw(); } }, 10000);

// ── waiting for a button ──
function listen(act, at) { quiet(); busy = { act, at, got: new Set(), end: performance.now() + 8000, menu: true }; $('listenName').textContent = GAMES[id].acts[act]; $('heard').textContent = ''; $('drop').hidden = at >= here()[id][act].length; $('listen').hidden = false; hear(); }
function done(bind) { const { act, at } = busy; busy = null; quiet(); $('listen').hidden = true; const c = here()[id]; if (bind) put(give(id, c, act, bind, at)); else if (bind === null) put(tidy(id, { ...c, [act]: c[act].filter((_, i) => i !== at) })); }
function hear() {
  if (!busy) return; const g = gamepad(), left = Math.ceil((busy.end - performance.now()) / 1000);
  if (g) {
    const no = taken(id, here()[id]), on = [...BUTTONS.filter((n) => n && value(g, n) > 0.4), ...['L', 'R'].filter((s) => !no.includes(s)).flatMap((s) => ['U', 'D', 'L', 'R'].map((d) => s + d)).filter((n) => value(g, n) > 0.6)];
    const menu = g.buttons[9].pressed; if (menu && !busy.menu && busy.at < here()[id][busy.act].length) return done(null); busy.menu = menu;
    for (const n of on) if (busy.got.size < 2) busy.got.add(n); if (busy.got.size) { $('heard').textContent = say(spell([...busy.got])); busy.end = performance.now() + 8000; if (!on.length) return done(spell([...busy.got])); }
  }
  $('timer').textContent = g ? `${$('drop').hidden ? '' : 'Menu removes it. '}Wait ${left} to cancel.` : 'Press any button so the browser finds your controller.'; if (left <= 0) return done(); requestAnimationFrame(hear);
}
$('drop').addEventListener('click', () => done(null)); $('cancel').addEventListener('click', () => done());
padKeys((k) => !!busy && k !== 'tip'); // the menus wait while a button is being chosen
draw(); newest().then(() => { if (!busy) draw(); });
