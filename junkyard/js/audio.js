// The scrapyard's own noises: diesel, chain and plate steel, and a chain net. They are drawn with the rest in Night Court's file; this says when to play them.
import * as box from '../../shoebox/js/audio.js';
Object.assign(box.swap, { zip: 'ram', net: 'chains', swish: 'chains', board: 'plate', ramp: 'plate', fence: 'tin', shoot: 'boom', whistle: 'toot' });
box.also(['clang', 'links', 'winch']);
export const { wake, ready, setSound, setMusic, station, tone, puff } = box;
export function sound(e, me) {
  if (!e || !box.ready()) return; const own = !e.car || e.car === me, n = own ? 1 : 0.4, power = Number.isFinite(e.power) ? e.power : 12;
  switch (e.type) {
    case 'hook': box.hit('winch', 0.6 * n); return; // out it goes, then the ratchet winds it in
    case 'swat': box.hit('clang', 0.6 * Math.max(n, 0.7), { wet: true }); box.hit('links', 0.3, { at: 0.07 }); break; // the hook finds the ball
    case 'steal': box.hit('clang', 0.42 * Math.max(n, 0.7), { rate: 0.8, wet: true }); break;
    case 'bump': box.hit('plate', Math.min(0.5, power * 0.016), { rate: 0.85 }); break;
    case 'grab': box.hit('links', 0.22 * n, { rate: 1.15 }); break;
    case 'land': box.hit('plate', 0.3 * n, { rate: 0.7 }); break;
    case 'basket': if (e.dunk) box.hit('clang', 0.5, { rate: 0.62, wet: true }); break;
  }
  box.sound(e, me);
}
