// Rooftop: the hour before dark on a city roof. A dusty record player, an electric piano, a wooden floor, the street a long way down.
import * as F from '../family.js';
import { many, space } from '../draw.js';
import { songs, play, kit, loud } from './aim.songs.js';

export default {
  id: 'aim', songs, play, chime: [60, 63, 67, 70, 72, 75], bells: { inst: 'bells', from: 55, to: 98, len: 0.3 },
  level: { music: loud, fx: 0.8, room: 0.42 }, first: 'bounce grab shoot flip land bump motor',
  make: {
    ...kit,
    bounce: many(5, (k) => F.ball({ k, ground: 'wood' })), rim: many(4, (k) => F.rim({ k })), board: many(3, (k) => F.board({ k })), wall: many(3, (k) => F.board({ k, pitch: 0.8 })),
    net: many(3, (k) => F.net({ k })), swish: many(2, (k) => F.net({ k, perfect: true })), slam: () => F.slam(),
    grab: many(3, (k) => F.hands({ k })), smack: many(3, (k) => F.smack({ k })), bump: many(5, (k) => F.shell({ k })), land: many(3, (k) => F.land({ k })),
    flip: many(4, (k) => F.whoosh({ k, soft: 0.3 })), push: many(3, (k) => F.surge({ k })), shoot: many(3, (k) => F.whoosh({ k, sec: 0.26, from: 700, to: 3000, top: 0.2 })),
    roar: many(2, (k) => F.roar({ k, n: 14 })), claps: () => F.claps(), groan: () => F.groan(), ooh: () => F.ooh(), whistler: many(2, (k) => F.whistler({ k })),
    whistle: () => F.whistle(), horn: () => F.horn(), tock: () => F.tock(),
    motor: () => F.motor({ turn: 130, whine: 0.12, body: 600 }), skid: () => F.skid(), city: () => F.gust({ f: 260, q: 0.5, wild: 0.3 }), murmur: () => F.murmur({ n: 8 }), hall: () => space(0.9, { tail: 0.18 }),
  },
  motor: [{ name: 'motor', rate: (s) => 0.55 + s.speed * 1.1 + (s.flip ? 0.5 : 0) + (s.air ? 0.25 : 0), vol: (s) => 0.02 + s.pull * 0.07 + Math.min(1, s.speed) * 0.012, cut: (s) => 700 + s.speed * 3200 }, { name: 'skid', rate: (s) => 0.8 + s.speed * 0.4, vol: (s) => (s.drift && s.speed > 0.25 ? 0.16 : 0), cut: () => 5000 }],
  beds: { city: { base: 0.1 }, murmur: { base: 0.035, cheer: 0.14 } },
  idle: [],
  cues: {
    bounce(d, e, x) { const v = x.power; if (e.hit === 'rim') d.hit('rim', 0.15 + v * 0.5, { wet: 0.7 }); else if (e.hit === 'board') d.hit('board', 0.15 + v * 0.6, { wet: 0.6 }); else if (e.hit === 'wall') d.hit('wall', v * 0.6, { wet: 0.4 }); else if (e.hit === 'car') d.hit('bump', v * 0.5, { rate: 1.3 }); else d.hit('bounce', v * 0.95, { rate: 0.95 + v * 0.1, wet: 0.15 }); },
    grab(d, e, x) { d.hit('grab', 0.5 * x.near); if (x.own) d.bell(d.tones(1, 79), 0.09, { len: 0.12 }); },
    flip(d, e, x) { if (e.shot) return; const c = Math.min(3, e.chain || 0); d.hit('flip', 0.5 * x.near, { rate: 1 + c * 0.1 }); d.hit('push', 0.3 * x.near, { rate: 1 + c * 0.12 }); },
    land(d, e, x) { d.hit('land', 0.4 * x.near); },
    shoot(d, e, x) { d.hit('shoot', 0.5 * x.near); d.hit('grab', 0.4 * x.near, { rate: 0.8 }); if (x.near > 0.5) d.swell(0.35, 0.9); }, fake(d, e, x) { d.hit('grab', 0.4 * x.near, { rate: 1.2 }); }, throw(d, e, x) { d.hit('shoot', 0.4 * x.near); }, pass(d, e, x) { d.hit('shoot', 0.35 * x.near, { rate: 1.2 }); },
    bat(d, e, x) { d.hit('smack', 0.6 * x.near); }, block(d, e, x) { d.hit('smack', 0.85, { wet: 0.6 }); d.hit('ooh', 0.4, { at: 0.08 }); d.swell(0.8, 1.2); }, thru(d, e, x) { d.hit('net', 0.5 * x.near); },
    steal(d, e, x) { d.hit('smack', 0.6 * Math.max(0.6, x.near), { rate: 0.9 }); d.hit('bump', 0.3, { at: 0.02 }); if (x.won) d.chime(2, 0.24, { from: 74, at: 0.05 }); if (x.lost) d.chime(2, 0.2, { from: 60, down: true, at: 0.05 }); d.swell(0.4, 0.8); },
    bump(d, e, x) { d.hit('bump', 0.1 + x.power * 0.5); }, wreck(d, e, x) { d.hit('bump', 0.6 * x.near, { rate: 0.7 }); d.hit('land', 0.4 * x.near, { at: 0.1 }); },
    miss(d, e, x) { d.hit('groan', x.own ? 0.2 : 0.1, { at: 0.05 }); },
    basket(d, e, x) { d.dip(0.5, 0.8); d.hit(e.swish ? 'swish' : 'net', e.swish ? 1 : 0.8, { wet: 0.6 }); if (e.dunk) d.hit('slam', 0.9, { wet: 0.6 }); const v = (x.us ? 1 : 0.55) * (x.big ? 1 : 0.7); d.hit('roar', 0.45 * v, { at: 0.16, wet: 0.7 }); d.hit('claps', 0.4 * v, { at: 0.3 }); if (x.us && x.big) d.hit('whistler', 0.1, { at: 0.5, wet: 1 }); d.swell(0.7, 1.8); if (x.us) d.chime(e.pts === 3 ? 4 : 3, 0.2, { from: 67, at: 0.16 }); else d.chime(2, 0.16, { from: 55, down: true, at: 0.16 }); },
    count(d, e) { d.bell([d.key + 60], 0.3, { len: 0.2 }); d.hit('tock', 0.4); }, go(d) { d.bell([d.key + 67, d.key + 72], 0.3, { gap: 0.02, last: 0.6 }); d.hit('whistle', 0.16, { wet: 0.8 }); d.swell(0.6, 1); },
    tick(d, e) { d.hit('tock', e.n < 4 ? 0.6 : 0.4, { rate: e.n < 4 ? 1.26 : 1, vary: 0 }); }, buzzer(d) { d.dip(0.3, 1.2); d.hit('horn', 0.4, { vary: 0, wet: 0.7 }); }, overtime(d) { d.hit('ooh', 0.4); d.swell(1, 1.5); },
    over(d, e, x) { const won = e.winner === undefined || e.winner === x.me.team; d.dip(0.15, 2.6); if (!e.quiet) d.hit('horn', 0.4, { vary: 0, wet: 0.7 }); d.hit('roar', won ? 0.5 : 0.25, { at: 0.35, wet: 0.7 }); d.hit('claps', won ? 0.5 : 0.3, { at: 0.5 }); d.motif(won, 0.34, { at: 0.7 }); d.swell(1, 3); },
  },
};
