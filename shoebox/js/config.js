// Shoebox tuning sheet. Change a number, refresh, play. Units: a car is about 4 long.
export const CAR = {
  windTime: 0.75,       // seconds of pulling back to a full spring
  minLaunch: 13, maxLaunch: 49, // speed off the line: from a nudge to a full wind
  creep: 3.2,           // how fast the car backs up while you wind it
  brake: 60,            // winding (or loading the spoon) stops the car this hard
  roll: 8, drag: 0.34,  // friction as it rolls out
  turnStill: 6, turnRoll: 1.7, turnAim: 1.5, // turning (radians/s): parked, rolling, lining up a shot
  grip: 5.5,
  radius: 2,
  ram: 27,              // closing speed that knocks the ball loose
  topple: 36,           // closing speed that tips a car over
  protect: 2.6,         // seconds a fresh carrier can't be robbed
};
export const SPOON = {
  fill: 1.45,           // seconds from slack to full bend
  low: 0.35,            // held past full, power sags to this and climbs again
  near: 5, far: 60,     // shortest and longest lob
  up: 30, upPower: 7,   // always a tall rainbow
  reach: 5.4, rest: 0.55, swatUp: 27,
  tap: 0.14,            // quicker than this with a team-mate = pass
};
export const BALL = { radius: 1.65, bounce: 0.62, wall: 0.6, rim: 0.42, board: 0.78 };
export const GRAVITY = 34;
export const BOX = { halfL: 41, halfW: 25 };
export const HOOP = { y: 9.2, R: 3.1, tube: 0.18, x: 35.6, board: 39.4, boardW: 5.6, boardLo: 8, boardHi: 15, three: 25 };
export const RAMP = { len: 7.5, wid: 6.4, h: 3.7, gap: 12.5, angle: 0.72 }; // folded card kickers pointing at each rim
export const TEAMS = [
  { name: 'Leaf', color: 0x4f9a3a, css: '#4f9a3a', dark: '#2f6b22' },
  { name: 'Tomato', color: 0xd9432a, css: '#d9432a', dark: '#96260f' },
];
