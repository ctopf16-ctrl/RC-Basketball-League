// The three rooftop versions: same court and cars, a different way to shoot, a different time of day. Then the three dunk games, on the same court.
// type: which block of the start screen it is in. least: the fewest cars a side, if one is not enough. ramps: put the ramps up, with boards in the colour `ply`.
import { TEAMS } from './config.js';
import { nightLook } from '../night/stage.js';
import { roof } from '../night/roof.js';
import { flip } from '../night/flip.js';
import { pop } from '../night/pop.js';
import { jump } from '../night/jump.js';
import { ramp } from '../night/ramp.js';
import { oop } from '../night/oop.js';

const TRICKS = ['Tricks', 'Every flip or roll in the air before the slam is a point more, up to two. Each one costs you some height, so go up fast.'],
  POINTS = ['Points', 'Two for a slam. Three if you took off outside the arc.'],
  STOP_IT = ['Stop a slam', 'On the ground, flip into them and take the ball as always. Once they are up in the air, a flip near them takes you up too, and knocks the ball loose.'],
  PASS = ['Pass', 'With team-mates, pull back and tap.'];

export const VERSIONS = {
  aim: {
    night: roof, name: 'Long Shot', lead: 'Hold Shoot, slide up to throw further, let go. Flip to go faster and to take the ball.',
    pads: ['L', 'Shoot', 'R'],
    how: [['Shoot', 'With the ball, hold Shoot and the tyres come up. The ball always goes up in the same high arc. Up sends it further, down keeps it short, then let go. Nothing charges, so take your time.'],
      ['Steer it and fake', 'On a phone, slide sideways along Shoot and the ball bends that way. Slide off the bottom to keep the ball.'],
      ['Roll with the ball', 'Roll left, roll right or jump forward to get away from somebody, and the ball stays on board. On keys or a gamepad, tap one tyre to roll to that side. Wait a moment before the next one.'],
      ['Hook', 'On keys or a gamepad, hold one tyre up and the ball bends round to that side.'],
      ['Pass', 'With team-mates, a quick tap on Shoot passes. Hold it to shoot.']],
    keys: [['Further, shorter', 'Arrows, or W S if you drive with arrows. Mouse: hold and move', 'Slide on Shoot', '<span data-pad="aim"></span>'], ['Keep the ball', 'F or X while aiming', 'Slide off the bottom', '<span data-pad="keep"></span>'], ['Roll with the ball', 'Tap Q or E', 'Roll', 'Tap <span data-pad="left"></span> or <span data-pad="right"></span>'], ['Jump forward with the ball', 'R', 'Jump', '<span data-pad="jump"></span>']],
    teams: [['Volts', 0x16d9c5], ['Blaze', 0xff3f7d]], css: { night: '#1d1b4b', sun: '#ffd166', ink: '#1d1b4b' },
    look: {
      sky: [[0, '#2b2a6b'], [0.25, '#6a3f98'], [0.39, '#e2617e'], [0.47, '#ffa765'], [0.52, '#ffd98a'], [0.56, '#7a4a86'], [1, '#231f4d']], stars: 130, cloud: 'rgba(255,225,205,.28)',
      orb: [300, 246, '#fff6d2', '#ffe9a8', '255,214,130', 20], fog: 0xd98a86, hemi: [0xffe3d0, 0x6b4a70, 1.5], sun: [0xffe2b8, 2.6, -24, 62, 27], env: 0.75, exposure: 1.12,
      floor: 'wood', line: '#fff8ea', mark: '#ffd166', centre: '#26315f', ramp: 0x232a55, steel: 0x39406e, rail: 0xf4e3cf, roof: 0x54406b, seat: 0x4a4278, towers: 0x3a3560,
      windows: ['#ffe08a', '#57508c', 0.42], city: [0.74, 0.12, 0.35, 0.3], ball: '#e8762c', seam: '#2a1712', dot: 0xffffff, hit: 0x1dffe4,
    },
  },
  flip: {
    night: flip, name: 'Flip Shot', lead: 'Your flip is your shot. Drive until the ring is under the hoop, then flip and the ball flies off the roof.',
    pads: ['L', 'Flip shot', 'R'],
    how: [['Shoot', 'With the ball, just flip. It is the same flip as always, and the ball flies off the roof. No holding, no aiming. It always goes straight, whichever tyres you flip with.'],
      ['Set the distance', 'The ring and the see-through ball show where it will come down. Drive faster and it moves away, slow down and it comes closer. They turn gold on the hoop.'],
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
    night: pop, name: 'Pop Shot', lead: 'Tap to pop the ball up, tap again to flip up and hit it. Hit it high to go long, low to go short.', rolls: true, // rolls: with the ball the two side buttons roll the car, next to the one that shoots
    pads: ['Roll', 'Pop', 'Roll'],
    how: [['Shoot', 'With the ball, tap once and it pops up over your car. Tap again and you flip up and hit it. It flies straight ahead, so point the car at the hoop.'],
      ['Set the distance', 'The higher the ball is when you hit it, the further it goes. The ring runs out and comes back with it, so you get two chances. It turns gold on the hoop.'],
      ['Change your mind', 'Leave the ball alone and it drops back onto your car.'],
      ['Roll with the ball', 'The two Roll buttons only roll the car, to get away from somebody. The ball stays yours, on the car or up in the air. Wait a moment before the next one.'],
      ['Pass', 'Point your car at a team-mate and they light up green. Pass fires the ball straight at them, from your car or out of the air.'],
      ['Jump and block', 'While they have it, let go of the stick and tap the middle button to jump and knock the ball away. Up there, a roll or another tap is a short hop to that side, forward or back. With the stick pushed on the ground it is a flip.'],
      ['Watch out', 'While the ball is low over your car a rival can flip and swat it, and a jump reaches it higher up.']],
    keys: [['Roll with the ball', 'Q or E', 'Roll', '<span data-pad="left"></span> or <span data-pad="right"></span>'], ['Pass', 'R', 'Pass', '<span data-pad="pass"></span>']], teams: [['Splash', 0x1a86ff], ['Punch', 0xff4b5c]], css: { night: '#123a6b', sun: '#ffe14d', ink: '#123a6b' },
    look: {
      sky: [[0, '#1c6fd0'], [0.3, '#4aa5ee'], [0.46, '#a9dcfa'], [0.52, '#e9f7ff'], [0.56, '#9ccbe6'], [1, '#5f93bd']], stars: 0, cloud: 'rgba(255,255,255,.75)',
      orb: [300, 130, '#ffffff', '#fffbe0', '255,250,215', 16], fog: 0xbfe2f5, hemi: [0xe6f4ff, 0x9a9a8c, 1.6], sun: [0xfff3d6, 2.7, -20, 62, 30], env: 0.7, exposure: 0.86,
      floor: 'paint', panes: [0x2f9be6, 0.62], line: '#ffffff', mark: '#ffe14d', centre: '#ffffff', ramp: 0x3b7fb5, steel: 0x4d7ea6, rail: 0x1d6fb4, roof: 0xb9b4a6, seat: 0x7fa9c6, towers: 0x7896ad,
      windows: ['#dff3ff', '#8fb2cc', 0.45], city: [0.55, 0.1, 0.25, 0.66], ball: '#f07a22', seam: '#33180d', dot: 0x0e3a75,
    },
  },
  jump: {
    type: 'dunk', night: jump, name: 'Jump Slam', lead: 'Your car jumps. Hold to squat, let go to take off, and tap above the rim to slam it.',
    pads: ['Roll', 'Jump', 'Roll'],
    how: [['Jump', 'With the ball, hold the button and the car squats, all the way down in about a quarter of a second. Let go and it jumps. A longer hold jumps higher, and the faster you drive the further forward you fly.'],
      ['Slam', 'The dots show where you will fly, gold when that reaches the rim. Up there, tap when the rim lights up and the car turns over and drives the ball down.'], POINTS, TRICKS, STOP_IT, PASS],
    keys: [], teams: [['Springs', 0x24cf7a], ['Rockets', 0x8a5cff]], css: { night: '#2c1a52', sun: '#ffd257', ink: '#2c1a52' },
    look: {
      sky: [[0, '#5a4bb0'], [0.28, '#9a78d6'], [0.42, '#f0a6c0'], [0.5, '#ffd9b8'], [0.55, '#c9a4c8'], [1, '#6f5a9c']], stars: 30, cloud: 'rgba(255,240,245,.5)',
      orb: [300, 200, '#ffffff', '#fff0d8', '255,225,190', 18], fog: 0xe2b4c8, hemi: [0xfff0f4, 0x7a6a90, 1.55], sun: [0xffe9cf, 2.5, -22, 62, 28], env: 0.7, exposure: 0.95,
      floor: 'paint', burst: ['#efdcc4', '#f3e3cf', '#e79a86'], line: '#ffffff', mark: '#ffd23e', centre: '#3b2468', ramp: 0x5b3f92, steel: 0x7a5fb0, rail: 0xfff0dc, roof: 0x8f78b4, seat: 0x7560a6, towers: 0x5f4a92,
      windows: ['#fff0c8', '#7d68ae', 0.4], city: [0.74, 0.1, 0.28, 0.5], ball: '#ec6f24', seam: '#2e150c', dot: 0x3b2468,
    },
  },
  ramp: {
    type: 'dunk', night: ramp, name: 'Ramp Slam', lead: 'Hit a ramp with some speed, throw in a flip on the way, and slam it when the rim lights up.',
    pads: ['Roll', 'Flip', 'Roll'],
    how: [['Take off', 'Drive up a ramp along the arrows. There are three at each hoop: one on each side, and a big one outside the arc.'],
      ['Speed', 'Flip just before a ramp to fly further. You keep the ball when you flip here. The arrows turn gold when you are going to reach the rim.'],
      ['Slam', 'Up there, tap when the rim lights up and the car turns over and drives the ball down.'], POINTS, TRICKS, STOP_IT, PASS],
    keys: [], teams: [['Grinders', 0xff6a1f], ['Rollers', 0x1f8fff]], css: { night: '#14304a', sun: '#ffd24a', ink: '#14304a' },
    look: {
      ramps: true, ply: '#d09a5e',
      sky: [[0, '#2f78bf'], [0.3, '#6db3e0'], [0.45, '#cfe6e4'], [0.52, '#ffeec4'], [0.56, '#c2c9c2'], [1, '#7f99a6']], stars: 0, cloud: 'rgba(255,255,255,.7)',
      orb: [300, 190, '#ffffff', '#fff6d0', '255,240,190', 17], fog: 0xd6dfd6, hemi: [0xf0f6ff, 0x8c8a80, 1.5], sun: [0xffefc9, 2.7, -26, 58, 26], env: 0.65, exposure: 0.88,
      floor: 'paint', burst: ['#aeb4b8', '#b7bdc0', '#a4abb0'], line: '#ffffff', mark: '#ffd24a', centre: '#22384c', ramp: 0x8b959c, steel: 0x5b6c78, rail: 0xffd24a, roof: 0x9aa09c, seat: 0x7f8f98, towers: 0x5a6a74,
      windows: ['#eaf6ff', '#8a9ba6', 0.45], city: [0.55, 0.08, 0.12, 0.6], ball: '#f07a22', seam: '#33180d', dot: 0x14304a,
    },
  },
  oop: {
    type: 'dunk', night: oop, name: 'Alley-Oop', least: 2, lead: 'Jump and slam it yourself, or lob it up to the rim for a team-mate to finish.',
    pads: ['Pass', 'Jump', 'Alley-oop'],
    how: [['Jump and slam', 'With the ball, hold the middle button, then let go to jump. A longer hold jumps higher. Tap again when the rim lights up.'],
      ['Alley-oop', 'The button on the right lobs it up to the rim, and a team-mate jumps up and slams it. The arrow turns gold when they are ready.'],
      ['Pass', 'The button on the left fires a quick, straight pass to the team-mate you point at, who lights up green. A rival in the way can cut it off.'],
      ['Finish one yourself', 'Drive at the hoop without the ball and your team-mates lob it to you. Tap to jump when the dots turn gold, and the slam comes by itself.'],
      ['Points', 'Two for a slam. Three for an alley-oop, or if you took off outside the arc.'],
      ['Tricks', 'A flip in the air before you catch it or slam it is a point more, up to two. Each one costs you some height.'], ['Defend', 'Let go of the stick and tap the middle button to jump and block. When it says Block, the jump goes right up to the ball. In the air, a roll or another tap is a short hop to that side, forward or back. With the stick pushed on the ground it is a flip. Flip or roll into them to take the ball.']],
    keys: [['Pass', 'Q', 'Pass', '<span data-pad="left"></span>'], ['Alley-oop', 'E', 'Alley-oop', '<span data-pad="right"></span>']], teams: [['Kings', 0xff4438], ['Aces', 0x35c8ff]], css: { night: '#0d3340', sun: '#ffcf6b', ink: '#0d3340' },
    look: {
      sky: [[0, '#0a2338'], [0.26, '#125164'], [0.4, '#3f9a92'], [0.48, '#f2c57e'], [0.52, '#ffe0a0'], [0.56, '#2f6a6e'], [1, '#0c2a36']], stars: 160, cloud: 'rgba(255,228,190,.25)',
      orb: [300, 236, '#fffbe6', '#ffe9b0', '255,214,140', 19], fog: 0x8fb5a4, hemi: [0xdff4ee, 0x3d5a5c, 1.45], sun: [0xffe6bc, 2.5, -24, 62, 27], env: 0.7, exposure: 1.05,
      floor: 'wood', line: '#fff8ea', mark: '#ffcf6b', centre: '#0f3d4a', ramp: 0x124653, steel: 0x2b6470, rail: 0xffe9c4, roof: 0x2c5a60, seat: 0x2a5f6a, towers: 0x1f4a56,
      windows: ['#ffe08a', '#2f6470', 0.42], city: [0.5, 0.08, 0.35, 0.26], ball: '#ee7426', seam: '#2a1509', dot: 0x0f3d4a,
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
