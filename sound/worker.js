// Draws a game's sounds away from the game itself, so nothing stutters. index.js starts it.
import { draw } from './desk.js';
self.onmessage = async ({ data: [id, names] }) => { const set = (await import(`./sets/${id}.js`)).default; for (const n of names) { const d = draw(set, n); self.postMessage([n, d], d.out.map((c) => c.buffer)); } };
