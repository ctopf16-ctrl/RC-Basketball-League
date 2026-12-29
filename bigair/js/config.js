// Big Air tuning sheet. Units: a car is about 5 long. Speeds are units per second.
export const COURT = { halfL: 46, height: 48, corner: 13 };

export const CAR = {
  half: 1.55, radius: 1.12,    // the car is a capsule: half its spine, and its thickness
  ride: 1.12,
  drive: 35, accel: 80, brake: 112, coast: 24,
  air: 34,                     // how hard you can lean left and right in the air
  jetPush: 68, jetTop: 50, jetDrain: 40, refill: 62,
  gravity: 38,
  jump: 20, flip: 19, flipLift: 5, flipTime: 0.42,
  turn: 8.5, turnSnap: 9, turnEase: 13, // how fast the nose comes round to where you point, and how softly it starts
  seek: 10, pull: 0.9,         // a flip this close to the ball leans towards it, by this much
  cling: 8,                    // slower than this and a car drops off the wall
};

export const BALL = {
  radius: 2.1, gravity: 34, floor: 0.6, wall: 0.6, rim: 0.5, top: 54,
};

// What a hit does. The ball leaves along the line from car to ball, tipped upwards.
export const HIT = {
  lift: 1.3, spring: 0.45, kick: 8, flip: 1.22, full: 14, recoil: 0.22, hard: 16,
  // A hit that is nearly right is bent to go in, by at most this much speed. A flip is a proper shot, so it gets far more.
  bend: 9, bendFlip: 22, clear: 3.2,
  back: 0.3,                   // driving into it towards your own ring keeps this much of the sideways speed
};

export const HOOP = {
  x: 32.6, y: 15.5, half: 4.2, tube: 0.32,
  board: 4.8, low: -0.6, high: 7.2, net: 4.6,
};

export const RULES = {
  hang: 0.4, hangWindow: 0.55,
  first: 2.1, again: 1.1,      // seconds before the first ball, and after a basket
  cheer: 1.8, wreck: 42,       // seconds to enjoy a basket, and how hard a crash must be to stun
};

// Computer drivers, one number for each level. How clever they are is at the top of bots.js (WIT).
// Only `bend` is still used here. The other rows belong to the drivers from before, which tools/arena.mjs plays the new ones against.
export const BOT = {
  miss: [0.3, 0.1, 0.045], lag: [0.32, 0.16, 0.06], air: [0.15, 0.6, 1], brake: [0.8, 0.95, 1],
  bend: [0, 0.25, 0.5],         // how much of the shot help they get. You get all of it
  pace: [0.62, 0.85, 1],       // how much of their speed they use
  flip: [0.05, 0.12, 0.22],    // how often they flip into a high ball
  breath: [3, 1.6, 0.7],     // seconds they hang back after a hit, so you get a turn
};

export const TEAMS = [
  { name: 'Cobalt', css: '#1747d1' },
  { name: 'Vermilion', css: '#e8341c' },
];
export const INK = '#16130f', FIELD = '#ffbf1f', AMBER = '#f79d0c', WHITE = '#fffdf5';
