// Which controls you are using, the buttons, and the keys. The two sticks themselves are in twin.js.
import { controller } from '../../pad/pad.js';
import { listenTwin, clearTwin, readTwin } from './twin.js';
const { max } = Math, $ = (id) => document.getElementById(id);
export const pad = { keys: new Set(), gp: null, kind: 'keys' };
const KEYS = new Set(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyI', 'KeyK', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight']), TAPS = { KeyC: 'cam', KeyP: 'pause', Escape: 'pause' };

export function listen({ onKind, onTap }) {
  const kind = (k) => { if (pad.kind !== k) { pad.kind = k; onKind(k); } }, playing = () => document.body.dataset.view === 'play';
  addEventListener('keydown', (e) => {
    const tap = TAPS[e.code]; if ((!tap && !KEYS.has(e.code)) || e.metaKey || e.altKey || e.ctrlKey) return;
    if (playing()) { e.preventDefault(); kind('keys'); }
    if (e.repeat) return; if (tap) onTap(tap); else pad.keys.add(e.code);
  });
  addEventListener('keyup', (e) => { if (/^Meta/.test(e.code)) clearTwin(), pad.keys.clear(); else pad.keys.delete(e.code); }); // a Mac never says which keys came up while Cmd was down
  listenTwin($('twin'), () => kind('touch'));
  const clear = pad.clear = () => { clearTwin(); pad.keys.clear(); };
  addEventListener('blur', clear); document.addEventListener('visibilitychange', () => { if (document.hidden) { clear(); onTap('hide'); } });
  // stop iOS from zooming, scrolling or selecting mid-game
  for (const t of ['gesturestart', 'dblclick', 'contextmenu', 'selectstart']) document.addEventListener(t, (e) => { if (playing()) e.preventDefault(); });
  document.addEventListener('touchmove', (e) => { if (e.cancelable && playing()) e.preventDefault(); }, { passive: false });
  let was = false;
  return function poll() {
    const g = pad.gp = controller(); if (!g) return; if (g.active) kind('pad'); // Start is handled with the menus, in pad.js
    g.flip = [g.do.left, g.do.right].map((v) => max(v, g.do.both) > 0.4); const cam = g.do.cam > 0.4; if (cam && !was) onTap('cam'); was = cam;
  };
}
export const read = (dt = 0) => readTwin(dt, pad.keys, pad.gp);
