// What the games call. Every game shares this; what it sounds like is in sets/, one file for each.
//   station('flip')      get that game's sounds and songs ready      setSound(on), setMusic(on)   the two switches
//   wake()               call on every tap: browsers stay silent until then
//   sound(event, me)     something happened in the match             drive({ speed, ... })        every frame, for the motor
//   scene({ look, rush, rest, ear })   day or night, the last seconds, a page with no game on it, and which side of the screen a place is on
import { Desk, draw, list } from './desk.js';

const LOOK = 0.35, BEAT = 90; // seconds planned ahead, milliseconds between looks
let ctx, desk, on = true, tunes = true, place = null, timer = 0, todo = [], stock = null, since = 0, slow = false, heard = false, workers = [];
const now = { look: 'day', rush: false, rest: false, ear: null };
export const ready = () => on && !!ctx && ctx.state === 'running' && !!desk;

export async function station(name) {
  if (place?.id === name || place === name) return; place = name; stopWorkers(); if (desk) { desk.close(); desk = null; } const set = (await import(`./sets/${name}.js`)).default; if (place !== name) return; place = set; stock = { drawn: new Map(), kept: new Map() }; open(); if (typeof document !== 'undefined') setTimeout(() => on && place === set && prepare(), 500);
}
// Drawing every sound takes a second or two on a phone, so two workers do it while the menu is up. Music starts when all its notes are in: the game never waits for it
const stopWorkers = () => { for (const w of workers) w.terminate(); workers = []; todo = []; heard = slow = false; };
function prepare() {
  if (todo.length || stock.asked || !place?.id) return; stock.asked = true; const L = list(place), all = [...new Set([...L.fx, ...L.songs.flat()])].filter((n) => !stock.kept.has(n)); todo = all; const mine = stock;
  try { const n = Math.min(2, Math.max(1, (navigator.hardwareConcurrency || 2) - 2)); for (let i = 0; i < n; i++) { const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }), stop = () => { slow = true; w.terminate(); }; w.onerror = (e) => { e.preventDefault?.(); stop(); }; w.onmessage = ({ data: [name, d] }) => { if (mine !== stock) return; heard = true; if (!stock.kept.has(name)) stock.drawn.set(name, d); todo = todo.filter((x) => x !== name); if (!todo.length) stopWorkers(); }; w.postMessage([place.id, all.filter((_, j) => j % n === i)]); workers.push(w); } } catch { slow = true; }
}
function open() { if (!ctx || !place?.id || desk) return; desk = new Desk(ctx, place, stock); desk.quick = true; since = ctx.currentTime; }
function tick() {
  if (!ready()) return; const v = document.body?.dataset.view || 'play', idle = now.rest || v === 'idle'; // idle: back in the online lobby
  if (todo.length && !heard && ctx.currentTime - since > 5) slow = true; if (slow && todo.length) { const t0 = performance.now(); while (todo.length && performance.now() - t0 < 8) desk.get(todo.shift()); } // no worker here: draw a few between looks instead
  desk.mood({ view: idle ? 'idle' : v, look: now.look, rush: now.rush && v !== 'over' }); if (tunes && !idle ? !desk.playing && desk.can(place.songs[0]) : desk.playing) desk.music(tunes && !idle); desk.tick(LOOK);
}
export function wake() {
  if (!on || document.hidden) return;
  if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); timer = setInterval(tick, BEAT); document.addEventListener('visibilitychange', () => { if (document.hidden) ctx.suspend().catch(() => {}); else if (on) ctx.resume().catch(() => {}); }); } // the clock stops with it, so the tune waits where it was
  open(); if (place?.id) prepare(); if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
export function setSound(v) { on = !!v; if (ctx) (on && !document.hidden ? ctx.resume() : ctx.suspend()).catch(() => {}); }
export function setMusic(v) { tunes = !!v; if (ready()) tick(); }
export const scene = (o) => Object.assign(now, o);
export function sound(e, me) { if (!ready()) return; try { const p = e?.p || e?.car?.p; desk.play(e, me, p && now.ear ? now.ear(p) || 0 : 0); } catch (err) { console.warn(err); } } // it can never stop the game
export function drive(s) { if (ready() && desk.motors.length) desk.drive(s); }
export const ear = (camera) => (p) => { const m = camera.matrixWorldInverse.elements, x = m[0] * p.x + m[4] * p.y + m[8] * p.z + m[12], z = m[2] * p.x + m[6] * p.y + m[10] * p.z + m[14]; return x / Math.hypot(x, z, 6); }; // left or right of a 3D camera
