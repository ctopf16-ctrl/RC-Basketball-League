// ─────────────────────────────────────────────────────────────
//  TUNING SHEET: change numbers here, refresh the page, play.
//  Units: 1 ≈ a third of a car length. Speeds are units/second.
// ─────────────────────────────────────────────────────────────

export const CAR = {
  maxSpeed: 20,        // top speed without boost
  boostSpeed: 31,      // top speed with boost
  accel: 36,           // how hard it launches
  boostAccel: 34,
  brake: 62,
  coast: 9,            // slow-down when you let go
  reverseSpeed: 14,
  turnSlow: 4.0,       // turning (radians/s) when slow: skid-steer, spins on the spot
  turnFast: 2.3,       // turning at full boost
  grip: 11,            // sideways grip; lower = more slidey
  driftGrip: 2.0,      // grip while the drift button is held
  driftTurn: 1.45,     // extra turning while drifting
  carrySpeed: 0.93,    // speed multiplier while holding the ball
  boostDrain: 32,      // boost used per second (tank is 100)
  rideHeight: 0.85,
  maxHeight: 9.5,      // the highest a car can ride a wall. No flying in this league.
  protect: 0.8,        // seconds the ball can't be stolen after you pick it up
  stripHit: 9,         // how hard a bump has to be to knock the ball loose
};

export const BALL = {
  radius: 0.95,
  bounce: 0.74,        // floor bounce
  wallBounce: 0.62,
  rimBounce: 0.56,
};

export const SHOT = {
  chargeTime: 0.95,    // seconds for the meter to fill
  tapTime: 0.15,       // shorter press than this = pass / pop
  windowNear: 0.13,    // half-size of the green zone up close
  windowFar: 0.06,     // half-size of the green zone from deep
  contested: 0.65,     // green zone shrinks to this with a defender close
  aimCone: 1.35,       // radians either side of the nose that still aim at the hoop
  threeLine: 20,       // distance from the rim that counts as a three
};

export const FLIP = {  // the no-ball flip: block shots, knock the ball loose
  reach: 4.3,
  height: 6.2,
  cooldown: 1.0,
};

export const WORLD = { gravity: 30 };

export const COURT = {
  halfL: 38, halfW: 25, corner: 12, fillet: 5, ceiling: 26, wall: 13,
};

export const HOOP = {
  x: 30.5, y: 6.6, r: 2.0, tube: 0.13,
  boardX: 33.05, boardT: 0.16, boardW: 3.3, boardLo: 5.9, boardHi: 10.8,
};

export const TEAMS = [
  { name: 'Volts', color: 0x16d9c5, css: '#16d9c5' },
  { name: 'Blaze', color: 0xff3f7d, css: '#ff3f7d' },
];

export const PAINTS = [
  ['Pool blue', 0x1583f0], ['Lagoon', 0x10bfae], ['Lime', 0x9bd61b], ['Mango', 0xffb01f],
  ['Punch', 0xf4385f], ['Grape', 0x7d49e8], ['Chalk', 0xf2f0ea], ['Coal', 0x2b2d36],
];

export const PADS = [
  // x, z, big?
  [0, 20, 1], [0, -20, 1], [26, 18, 1], [26, -18, 1], [-26, 18, 1], [-26, -18, 1],
  [10, 9, 0], [10, -9, 0], [-10, 9, 0], [-10, -9, 0], [19, 0, 0], [-19, 0, 0],
  [13, 19, 0], [13, -19, 0], [-13, 19, 0], [-13, -19, 0], [34, 0, 0], [-34, 0, 0],
];
