// Which controls you are using, the buttons, and the keys. The two sticks themselves are in twin.js.
import { listenTwin, clearTwin, readTwin } from './twin.js';
const $ = (id) => document.getElementById(id);
export const pad = { keys: new Set(), gp: null, kind: 'keys' };
const KEYS = new Set(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyI', 'KeyK', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight']), TAPS = { KeyC: 'cam', KeyP: 'pause', Escape: 'pause' };

export function listen({ onKind, onTap }) {
  const kind = (k) => { if (pad.kind !== k) { pad.kind = k; onKind(k); } }, playing = () => document.body.dataset.view === 'play';
  addEventListener('keydown', (e) => {
    const tap = TAPS[e.code]; if ((!tap && !KEYS.has(e.code)) || e.metaKey || e.altKey || e.ctrlKey) return;
    if (playing()) { e.preventDefault(); kind('keys'); }
    if (e.repeat) return; if (tap) onTap(tap); else pad.keys.add(e.code);
  });
  addEventListener('keyup', (e) => { pad.keys.delete(e.code); });
  listenTwin($('twin'), () => kind('touch'));
  const clear = pad.clear = () => { clearTwin(); pad.keys.clear(); };
  addEventListener('blur', clear); document.addEventListener('visibilitychange', () => { if (document.hidden) { clear(); onTap('hide'); } });
  // stop iOS from zooming, scrolling or selecting mid-game
  for (const t of ['gesturestart', 'dblclick', 'contextmenu', 'selectstart']) document.addEventListener(t, (e) => { if (playing()) e.preventDefault(); });
  document.addEventListener('touchmove', (e) => { if (e.cancelable && playing()) e.preventDefault(); }, { passive: false });
  let was = {};
  return function poll() {
    let g = null; try { g = [...(navigator.getGamepads?.() || [])].find(q => q && q.connected && q.buttons.length > 9) || null; } catch {}
    pad.gp = g; if (!g) return;
    if (g.buttons.some(b => b.pressed) || Math.max(Math.abs(g.axes[1]), Math.abs(g.axes[3] || 0)) > 0.4) kind('pad');
    const now = { cam: g.buttons[3].pressed, pause: g.buttons[9].pressed };
    for (const k in now) if (now[k] && !was[k]) onTap(k); was = now;
  };
}
export const read = (dt = 0) => readTwin(dt, pad.keys, pad.gp);
