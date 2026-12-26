// Big Air tuning sheet. Units: a car is about 5 long. Speeds are units per second.
export const COURT = { halfL: 46, height: 48, corner: 13 };

export const CAR = {
  half: 1.55, radius: 1.12,    // the car is a capsule: half its spine, and its thickness
  ride: 1.12,
  drive: 31, accel: 74, brake: 130, coast: 26,
  jetPush: 68, jetTop: 47, jetDrain: 40, refill: 62,
  gravity: 38,
  jump: 20, flip: 19, flipLift: 5, flipTime: 0.42,
  turn: 11, turnSnap: 13,      // how fast the nose comes round to where you point
  cling: 8,                    // slower than this and a car drops off the wall
};

export const BALL = {
  radius: 2.1, gravity: 34, floor: 0.62, wall: 0.7, rim: 0.5, top: 64,
};

// What a hit does. The ball leaves along the line from car to ball, tipped upwards.
export const HIT = {
  lift: 1.3, spring: 0.5, kick: 9, flip: 1.22, full: 14, recoil: 0.22, hard: 16,
};

export const HOOP = {
  x: 32.6, y: 15.5, half: 3.75, tube: 0.32,
  board: 4.35, low: -0.6, high: 7.2, net: 4.6,
};

export const RULES = { hang: 0.4, hangWindow: 0.55 };

export const TEAMS = [
  { name: 'Cobalt', css: '#1747d1' },
  { name: 'Vermilion', css: '#e8341c' },
];
export const INK = '#16130f', FIELD = '#ffbf1f', AMBER = '#f79d0c', WHITE = '#fffdf5';
