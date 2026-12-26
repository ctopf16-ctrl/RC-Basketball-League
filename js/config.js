// ─────────────────────────────────────────────────────────────
//  TUNING SHEET: change numbers here, refresh the page, play.
//  Units: 1 ≈ a third of a car length. Speeds are units/second.
// ─────────────────────────────────────────────────────────────

export const CAR = {
  maxSpeed: 27,        // top speed without boost
  boostSpeed: 42,      // top speed with boost
  accel: 44,           // how hard it launches
  boostAccel: 40,
  brake: 70,
  coast: 9,            // slow-down when you let go
  reverseSpeed: 19,
  turnSlow: 3.9,       // turning (radians/s) when slow: skid-steer, spins on the spot
  turnFast: 1.95,      // turning at full boost
  turnEase: 9,         // how quickly steering responds; lower = smoother, heavier
  grip: 8.5,           // sideways grip; lower = more slidey
  driftGrip: 1.8,      // grip while the drift button is held
  driftTurn: 1.45,     // extra turning while drifting
  carrySpeed: 0.92,    // speed multiplier while holding the ball
  boostDrain: 27,      // boost used per second (tank is 100)
  rideHeight: 0.98,
  maxHeight: 20,       // the highest a car can ride a wall
  airPush: 14,         // gentle nudge from the throttle while falling
  protect: 1.3,        // seconds the ball can't be stolen after you pick it up
  stripHit: 11,        // how hard a bump has to be to knock the ball loose
  catchSpeed: 36,      // the cradle can't hold a ball that arrives faster than this
};

// The second axle: two tyres on swing arms, one each side, worked separately.
// Hold = that tyre lifts and the car rears up. Let go = it whips over the top.
export const ARM = {
  length: 1.32,        // hub to tyre
  tyre: 0.98,          // tyre radius
  track: 1.62,         // half the width between left and right tyres
  raiseTime: 1.15,     // seconds from flat to fully raised (this is your shot power)
  top: 1.75,           // fully raised angle, radians
  whip: 15,            // whip speed (radians/s) from a tap...
  whipPower: 11,       // ...plus this much from fully raised
  recover: 0.2,        // rest before that arm can lift again
  hop: 4, hopPower: 9, // whipping both without the ball kicks the car off the ground (or the wall)
  spin: 6,             // whipping one without the ball kicks the car round
  grace: 0.06,         // let go of both within this and they count as together
  stealReach: 1.5,
};

// Where the ball goes when the tyres fling it. There is no aim assist: it leaves along
// your nose, plus whatever speed the car already has.
export const THROW = {
  up: 21, upPower: 20,   // lift from a tap, plus this much from fully raised. More = taller rainbow
  out: 1.5, outPower: 24, // forward speed, same idea
  hookYaw: 0.5,         // one tyre: ball leaves at this angle...
  hookCurl: 0.62,        // ...and bends back this fast (radians/s)
  hookPower: 0.96,
  tapTime: 0.16,         // both tyres tapped quicker than this = pass (or a pop with no team-mate)
  threeLine: 33,         // distance from the hoop that counts as a three
};

export const BALL = {
  radius: 1.62,
  gravity: 35,           // heavier than the cars, so it drops with some weight
  mass: 0.34,            // how much it shoves back on a car that hits it (0 = weightless)
  bounce: 0.62,          // floor bounce
  wallBounce: 0.68,
  rimBounce: 0.45,
};

export const WORLD = { gravity: 30 };

export const COURT = {
  halfL: 66, halfW: 42, corner: 19, fillet: 7.5, ceiling: 60, wall: 23,
};

// D-shaped hoop: the flat side is bolted to the end wall. Big enough to drop a car through.
export const HOOP = {
  y: 10.5,             // rim height
  R: 5.5,              // half its width along the wall
  S: 2.6,              // straight part before the curve starts
  tube: 0.24,
  aim: 4.2,            // centre of the opening, measured from the wall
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
  [0, 34, 1], [0, -34, 1], [46, 30, 1], [46, -30, 1], [-46, 30, 1], [-46, -30, 1],
  [18, 15, 0], [18, -15, 0], [-18, 15, 0], [-18, -15, 0], [34, 0, 0], [-34, 0, 0],
  [24, 33, 0], [24, -33, 0], [-24, 33, 0], [-24, -33, 0], [53, 15, 0], [53, -15, 0], [-53, 15, 0], [-53, -15, 0],
];
