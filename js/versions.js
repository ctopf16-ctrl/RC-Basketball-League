// The three rooftop versions: same court and cars, a different way to shoot, a different time of day.
import { TEAMS } from './config.js';
import { nightLook } from '../night/stage.js';
import { roof } from '../night/roof.js';
import { flip } from '../night/flip.js';
import { pop } from '../night/pop.js';

export const VERSIONS = {
  aim: {
    night: roof, name: 'Rooftop', title: 'RC Basketball League', lead: 'Hold Shoot, aim the ball up or down, let go. Flip to go faster and to take the ball.',
    pads: ['L', 'Shoot', 'R'], tip: 'Slide off the bottom to fake',
    hint: {
      keys: 'WASD to drive, Space to flip. With the ball: hold Space, aim with the arrow keys, let go to shoot. Or hold the mouse button and move',
      touch: 'Flip for speed and to take the ball. With it, hold Shoot, slide up or down to aim, let go',
      pad: 'Triggers drive, A flips. With the ball: hold A, aim with the stick, let go to shoot',
    },
    how: [['Shoot', 'With the ball, hold Shoot and the tyres come up. Aim up to send the ball higher and further, aim down to keep it flat and short, then let go. Nothing charges, so take your time.'],
      ['Steer it and fake', 'On a phone, slide sideways along Shoot and the ball bends that way. Slide off the bottom to keep the ball.'],
      ['Hook', 'On keys or a gamepad, raise one tyre and the ball bends round to that side.'],
      ['Pass', 'With team-mates, a quick tap on Shoot passes. Hold it to shoot.']],
    keys: [['Aim up, down', 'Arrows, or W S if you drive with arrows. Mouse: hold and move', 'Slide on Shoot', 'Stick'], ['Keep the ball', 'F or X while aiming', 'Slide off the bottom', 'X while aiming']],
    teams: [['Volts', 0x16d9c5], ['Blaze', 0xff3f7d]], css: { night: '#1d1b4b', sun: '#ffd166', ink: '#1d1b4b' },
    look: {
      sky: [[0, '#2b2a6b'], [0.25, '#6a3f98'], [0.39, '#e2617e'], [0.47, '#ffa765'], [0.52, '#ffd98a'], [0.56, '#7a4a86'], [1, '#231f4d']], stars: 130, cloud: 'rgba(255,225,205,.28)',
      orb: [300, 246, '#fff6d2', '#ffe9a8', '255,214,130', 20], fog: 0xd98a86, hemi: [0xffe3d0, 0x6b4a70, 1.5], sun: [0xffe2b8, 2.6, -24, 62, 27], env: 0.75, exposure: 1.12,
      floor: 'wood', line: '#fff8ea', mark: '#ffd166', centre: '#26315f', ramp: 0x232a55, steel: 0x39406e, rail: 0xf4e3cf, roof: 0x54406b, seat: 0x4a4278, towers: 0x3a3560,
      windows: ['#ffe08a', '#57508c', 0.42], city: [0.74, 0.12, 0.35, 0.3], ball: '#e8762c', seam: '#2a1712', dot: 0xffffff,
    },
  },
  flip: {
    night: flip, name: 'Flip Shot', title: 'Flip Shot', lead: 'Your flip is your shot. Drive until the ring is under the hoop, then flip and the ball flies off the roof.',
    pads: ['Curve', 'Flip shot', 'Curve'], tip: 'Faster goes further',
    hint: {
      keys: 'WASD to drive, Space to flip. With the ball a flip throws it: the faster you go, the further it lands. Flip when the ring is under the hoop, or Q or E to curve it along a faint line',
      touch: 'With the ball, a flip throws it. The faster you go, the further it lands. Flip when the ring is under the hoop, or tap a Curve side to bend it along a faint line',
      pad: 'Triggers drive, A flips. With the ball a flip throws it. Flip when the ring is under the hoop, or LB or RB to curve it along a faint line',
    },
    how: [['Shoot', 'With the ball, just flip. It is the same flip as always, and the ball flies off the roof. No holding, no aiming.'],
      ['Set the distance', 'The ring and the see-through ball show where it will come down. Drive faster and it moves away, slow down and it comes closer. They turn gold on the hoop.'],
      ['Curve it', 'Use the left or right tyre and the ball bends that way. The two faint lines show where each one goes, and a line turns gold when it would drop in.'],
      ['Over the shoulder', 'Back up toward the hoop and flip: the ball goes out behind you.'],
      ['Pass', 'Flip toward a team-mate instead of the hoop.']],
    keys: [], teams: [['Limes', 0xa8f02c], ['Violets', 0xb45cff]], css: { night: '#0c1230', sun: '#5ff2ff', ink: '#0c1230' },
    look: {
      sky: [[0, '#050818'], [0.3, '#0c1440'], [0.44, '#1d2a78'], [0.52, '#3f56b8'], [0.56, '#141d4e'], [1, '#070a1c']], stars: 420, cloud: 'rgba(120,150,255,.13)',
      orb: [330, 120, '#ffffff', '#e9f0ff', '190,210,255', 13], fog: 0x1a2560, hemi: [0xa9bcff, 0x1b2148, 1.35], sun: [0xc6d6ff, 1.9, 24, 62, 20], env: 0.55, exposure: 1.15,
      floor: 'neon', line: '#e9f4ff', mark: '#5ff2ff', centre: '#0c1230', ramp: 0x11183c, steel: 0x222c5c, rail: 0x5ff2ff, roof: 0x141a3a, seat: 0x1d2550, towers: 0x1b2247,
      windows: ['#ffd98a', '#18205a', 0.5], city: [0.62, 0.08, 0.4, 0.55], ball: '#ff7a1f', seam: '#2a1008', dot: 0x5ff2ff,
    },
  },
  pop: {
    night: pop, name: 'Pop Shot', title: 'Pop Shot', lead: 'Tap to pop the ball up, tap again to flip up and hit it. Hit it high to go long, low to go short.',
    pads: ['Roll', 'Pop', 'Roll'], tip: 'Hit it high to go far',
    hint: {
      keys: 'WASD to drive, Space to flip. With the ball: Space pops it up, Space again hits it. Hit it when the ring is under the hoop',
      touch: 'With the ball: tap Pop, then tap again to hit it. Hit it when the ring is under the hoop',
      pad: 'Triggers drive, A flips. With the ball: A pops it up, A again hits it. Hit it when the ring is under the hoop',
    },
    how: [['Shoot', 'With the ball, tap once and it pops up over your car. Tap again and you flip up and hit it at the hoop.'],
      ['Set the distance', 'The higher the ball is when you hit it, the further it goes. The ring runs out and comes back with it, so you get two chances. It turns gold on the hoop.'],
      ['Change your mind', 'Leave the ball alone and it drops back onto your car.'],
      ['Roll shot', 'Hit it with a roll and it goes round that way, then curls back to the ring.'],
      ['Watch out', 'While the ball is low over your car a rival can flip and swat it. Hit it toward a team-mate to pass.']],
    keys: [], teams: [['Splash', 0x1a86ff], ['Punch', 0xff4b5c]], css: { night: '#123a6b', sun: '#ffe14d', ink: '#123a6b' },
    look: {
      sky: [[0, '#1c6fd0'], [0.3, '#4aa5ee'], [0.46, '#a9dcfa'], [0.52, '#e9f7ff'], [0.56, '#9ccbe6'], [1, '#5f93bd']], stars: 0, cloud: 'rgba(255,255,255,.75)',
      orb: [300, 130, '#ffffff', '#fffbe0', '255,250,215', 16], fog: 0xbfe2f5, hemi: [0xe6f4ff, 0x9a9a8c, 1.6], sun: [0xfff3d6, 2.7, -20, 62, 30], env: 0.7, exposure: 0.86,
      floor: 'paint', line: '#ffffff', mark: '#ffe14d', centre: '#ffffff', ramp: 0x3b7fb5, steel: 0x4d7ea6, rail: 0xffffff, roof: 0xb9b4a6, seat: 0x7fa9c6, towers: 0x7896ad,
      windows: ['#dff3ff', '#8fb2cc', 0.45], city: [0.55, 0.1, 0.25, 0.66], ball: '#f07a22', seam: '#33180d', dot: 0x0e3a75,
    },
  },
};

const hex = (n) => '#' + n.toString(16).padStart(6, '0');
export function dress(id, dark = false) { // team names and colours, and the menu colours. dark: the night look
  const v = VERSIONS[id], root = document.documentElement.style, css = dark ? nightLook(v.night).css : v.css;
  v.teams.forEach(([name, color], i) => { Object.assign(TEAMS[i], { name, color, css: hex(color) }); root.setProperty(i ? '--blaze' : '--volt', hex(color)); });
  for (const k in css) root.setProperty('--' + k, css[k]); if (dark) document.body.dataset.night = id; else delete document.body.dataset.night;
  document.body.dataset.version = id; return v;
}
