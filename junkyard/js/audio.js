// Steel, chain and engines. Anything not here sounds as it does in Night Court.
import * as box from '../../shoebox/js/audio.js';
const { tone, puff } = box; let on = true;
export const { wake, setMusic, station } = box;
export function setSound(v) { on = v; box.setSound(v); }
const clang = (f, vol, t = 0.5, at = 0) => { for (const [k, v] of [[1, 1], [2.76, 0.55], [5.4, 0.3], [8.9, 0.14]]) tone(f * k, f * k * 0.985, t / Math.sqrt(k), vol * v, 'sine', at); puff(2600, 900, 0.05, vol * 1.4, 1, at); };
const chain = (n, vol, at = 0, gap = 0.035) => { for (let i = 0; i < n; i++) { const f = 2300 + Math.random() * 2400; tone(f, f * 0.97, 0.05, vol * (1 - i / n * 0.7), 'sine', at + i * gap); puff(f, f * 0.8, 0.025, vol * 1.3, 5, at + i * gap); } };
export function sound(e, me) {
  if (!box.ready() || !on) return; const own = e.car === me, n = !e.car || own ? 1 : 0.4;
  switch (e.type) {
    case 'zip': tone(62, 190, 0.26, 0.4 * n, 'sawtooth'); tone(94, 280, 0.24, 0.16 * n, 'square'); puff(260, 1300, 0.28, 0.5 * n); break; // foot down
    case 'hook': tone(240, 1150, 0.2, 0.17 * n, 'sawtooth'); puff(900, 4200, 0.2, 0.42 * n); chain(6, 0.16 * n, 0.02, 0.026); for (let i = 0; i < 9; i++) puff(1500, 1300, 0.022, 0.16 * n, 8, 0.34 + i * 0.05); break; // out it goes, then the ratchet winds it in
    case 'swat': clang(330, 0.36); tone(150, 60, 0.2, 0.4); chain(5, 0.12, 0.08); break;
    case 'steal': clang(own ? 392 : 233, 0.3, 0.4); puff(500, 110, 0.3, 0.6); tone(own ? 420 : 300, own ? 840 : 150, 0.16, 0.2, 'square', 0.06); break;
    case 'shoot': tone(170, 520, 0.16, 0.26 * n, 'sawtooth'); puff(800, 2800, 0.16, 0.34 * n); chain(3, 0.1 * n, 0.03); break;
    case 'grab': tone(720, 700, 0.06, 0.14 * n); chain(2, 0.12 * n); break;
    case 'bump': clang(150 + Math.random() * 40, Math.min(0.3, e.power * 0.009), 0.22); break;
    case 'land': clang(110, 0.2 * n, 0.2); puff(300, 120, 0.12, 0.5 * n); break;
    case 'bounce': if (e.hit === 'wall' || e.hit === 'card' || e.hit === 'board') { clang(e.hit === 'board' ? 260 : 180, Math.min(0.22, e.power * 0.008), 0.3); break; } box.sound(e, me); break;
    case 'basket': chain(12, 0.2, 0, 0.03); if (e.dunk) clang(98, 0.5, 0.8); box.sound(e, me); break;
    default: box.sound(e, me);
  }
}
