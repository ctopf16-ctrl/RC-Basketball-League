// The two games: the same rooftop, cars and driving, a different way to shoot, and a different time of day.
import { TEAMS } from './config.js';
import { nightLook } from '../../night/stage.js';
import { quick } from '../../night/quick.js';
import { sling } from '../../night/sling.js';

// sunrise
const DAWN = {
  sky: [[0, '#10394f'], [0.28, '#1f7a7d'], [0.41, '#7fc4a4'], [0.48, '#ffe3a1'], [0.52, '#fff3cf'], [0.56, '#3f7d78'], [1, '#0c2f3d']], stars: 0, cloud: 'rgba(255,240,205,.34)',
  orb: [300, 236, '#fffdf0', '#fff0b8', '255,232,160', 22], fog: 0x8cc7ae, hemi: [0xf3ffe9, 0x3d6a66, 1.5], sun: [0xfff0c4, 2.5, -24, 58, 27], env: 0.7, exposure: 1.02,
  floor: ['#f4cf86', '#f6d791', '#57bfae'], line: '#fffbea', mark: '#ffcf4a', centre: '#0f3b46', ramp: 0x14505a, steel: 0x2c6a70, rail: 0xfff1cf, roof: 0x2b5a5c, seat: 0x2f6f70, towers: 0x2a5f63,
  windows: ['#fff0b0', '#2d6b70', 0.42], city: [0.46, 0.08, 0.3, 0.34], ball: '#ee7a2a', seam: '#2c150b', dot: 0xffffff,
};
// a hot red evening
const CANYON = {
  sky: [[0, '#2a0f24'], [0.26, '#5e1b30'], [0.41, '#96293a'], [0.475, '#d9593f'], [0.52, '#ffc67c'], [0.56, '#7a3340'], [1, '#2a0f20']], stars: 40, cloud: 'rgba(255,205,160,.3)',
  orb: [300, 240, '#fff4d0', '#ffc26a', '255,190,110', 26], fog: 0xb8604e, hemi: [0xffe0c4, 0x6b3a44, 1.5], sun: [0xffd6a0, 2.6, -26, 52, 25], env: 0.7, exposure: 1.06,
  floor: ['#f0d6b0', '#f3deba', '#5d7fa3'], line: '#fff8ea', mark: '#ffd35c', centre: '#3b1626', ramp: 0x5a2436, steel: 0x7a3c48, rail: 0xffe6c4, roof: 0x5f3340, seat: 0x7c4550, towers: 0x56293a,
  windows: ['#ffdf94', '#6b3444', 0.4], city: [0.98, 0.1, 0.3, 0.3], ball: '#f07f24', seam: '#2a1410', dot: 0xffffff,
};
// how to drive, in both
export const DRIVE = [['Drive', 'Left stick, left wheels. Right stick, right wheels. Both up to go, one further than the other to turn, one up and one down to spin on the spot.'],
  ['Flip a side', 'Let go of a stick while you are pushing it and that side flips. Up tumbles you forward and across: the right stick sends you left, the left stick sends you right. Down swings you round sharply toward that stick\'s own side. The wheels roll on for a moment while your thumb comes back.'],
  ['Full flip', 'Let go of both together for speed, and to take the ball off a rival. Again as you land and each one is faster. Pull both back and let go to come out facing the other way.'],
  ['Don\'t flip', 'Slide your thumb back to the middle before you lift it.'],
  ['On a keyboard', 'W and S for the left wheels, up and down arrows (or I and K) for the right, A and D to turn. Letting go of a key flips. Hold Space while you let go and it doesn\'t.'],
  ['On a gamepad', 'Left stick and right stick. Let one spring back to flip, ease it back to stop.']];
const KEYS2 = 'W and S for the left wheels, up and down arrows for the right, A and D to turn. Letting go flips, unless you hold Space. ', PAD2 = 'Each stick drives the wheels on its side. Let one spring back to flip that side. ', TOUCH2 = 'Each thumb drives its own side. Lift it to flip that side. ';
const say = (t) => ({ keys: KEYS2 + t, pad: PAD2 + t, touch: TOUCH2 + t });
// `shot` is how the ball leaves: 'flip' throws it with a flip, 'aim' slings it off the raised tyres
export const VERSIONS = {
  quick: { shot: 'flip', name: 'Quick Flick', line: 'Let go of both to shoot', lead: 'A stick for the wheels on each side. Let go of both and the flip throws the ball.', css: { night: '#0d3340', sun: '#ffcf4a', ink: '#0d3340' }, 
    teams: [['Tangerines', 0xff8a1f], ['Plums', 0x9b4dff]], look: DAWN, night: quick,
    hint: say('With the ball, let go of both when the ring turns gold'),
    how: [['Shoot', 'With the ball, let go of both sticks together. The flip throws it off the roof, and the faster you go the further it lands. Go when the ring turns gold.'], ['Dodge', 'Let go of one stick and you roll away from that side with the ball still on board: right stick to go left, left stick to go right. Pull both back as you drive and let go, and you turn round with it.'], ['Bend it', 'Let go while you are turning and the ball bends that way. The dots show it.'], ['Over the shoulder', 'Back up toward the hoop with both sticks down and let go.'], ['Pass', 'Flick toward a team-mate instead of the hoop.']] },
  sling: { shot: 'aim', name: 'Slingshot', line: 'Pull back, let go to shoot', lead: 'A stick for the wheels on each side. Pull both back like a slingshot and let go to shoot.', css: { night: '#3b1626', sun: '#ffd35c', ink: '#3b1626' }, 
    teams: [['Cobalts', 0x2f8dff], ['Jades', 0x12b283]], look: CANYON, night: sling,
    hint: say('With the ball, pull both back to aim and let go to shoot'),
    how: [['Shoot', 'With the ball, pull both sticks back and the car rears up. Pull further to throw further, then let go. Take your time: nothing charges. On a keyboard, hold S and the down arrow: the aim swings out and back by itself, so let go when the ring is right.'], ['Line up', 'Pull one side back more than the other and the car turns while you aim.'], ['Fake', 'Push back up past the middle and you keep the ball.'], ['Dodge', 'Let go while pushing up and you flip with the ball still on board: one side to roll the other way, both to jump forward.'], ['Pass', 'With team-mates, a quick pull and let go passes.']] },
};

const hex = (n) => '#' + n.toString(16).padStart(6, '0');
export function dress(id, dark = false) { // team names and colours, and the menu colours. dark: the night look
  const v = VERSIONS[id], root = document.documentElement.style, css = dark ? nightLook(v.night).css : v.css;
  v.teams.forEach(([name, color], i) => { Object.assign(TEAMS[i], { name, color, css: hex(color) }); root.setProperty(i ? '--blaze' : '--volt', hex(color)); });
  for (const k in css) root.setProperty('--' + k, css[k]); if (dark) document.body.dataset.night = id; else delete document.body.dataset.night;
  document.body.dataset.version = id; return v;
}
