// ─────────────────────────────────────────────────────────────
//  TUNING SHEET: change numbers here, refresh the page, play.
//  Units: 1 ≈ a third of a car length. Speeds are units/second.
// ─────────────────────────────────────────────────────────────

export const CAR = {
  maxSpeed: 36,        // top speed on the throttle. Flipping takes you past it, see FLIP
  accel: 60,           // how hard it launches
  brake: 85,
  coast: 14,           // slow-down when you let go
  reverseSpeed: 20,
  turnSlow: 3.9,       // turning (radians/s) when slow: skid-steer, spins on the spot
  turnFast: 2.5,       // turning at full flip speed
  turnEase: 6,         // how quickly a turn builds up: a tap is a nudge, a hold is a full turn
  turnStop: 20,        // how quickly it stops when you let go, so you don't swing past
  aimTurn: 0.6,        // turning while the tyres are raised with the ball: finer, for lining up
  cornerSlow: 0.25,    // how much speed a full-lock corner scrubs off, so it never runs wide
  airTurn: 0.75,       // turning while falling, compared with on the ground
  grip: 34,            // sideways grip; lower = more slidey. High, so only the drift button slides
  hitGrip: 5,          // grip just after a knock, so a hit still shoves you
  wallGrip: 13,        // grip on the walls
  follow: 1,           // share of the car's momentum that turns with the nose (1 = on rails, no slide)
  driftFollow: 0.2,    // the same while drifting
  driftOut: 7,         // grip as you let go of drift, easing back to full so the car doesn't snap straight
  driftGrip: 2.2,      // grip while the drift button is held
  driftTurn: 1.6,      // extra turning while drifting
  aimSpeed: 0.72,      // speed multiplier while lining up a shot
  carrySpeed: 0.9,     // speed multiplier while holding the ball, so a chaser can catch you
  rideHeight: 0.98,
  maxHeight: 20,       // the highest a car can ride a wall
  dunkFrom: 12, dunkPull: 60, // falling with the ball this near a hoop draws you over it
  airPush: 14,         // gentle nudge from the throttle while falling
};

// Picking the ball up: drive near it. No need to line anything up.
export const SCOOP = {
  reach: 5,            // how close the ball has to be, in any direction
  flipReach: 5.6,      // the same, mid-flip
  high: 3.9,           // how far above the car it still drops into the cradle
  pull: 64, pullFrom: 12, // a loose ball this close is drawn toward you, harder the nearer it is
  catchSpeed: 62,      // faster than this and it bounces off
  protect: 1.7,        // seconds the ball can't be taken after you get it...
  human: [1.8, 1.3, 1], // ...times this for you, against rookie, pro, all-star
};

// Flipping: tap any tyre without the ball. It is your speed, your dodge and the only way to take the ball.
export const FLIP = {
  time: 0.42,          // seconds a flip lasts
  rest: 0.06,          // gap before the next one
  buffer: 0.2,         // press this early and the next flip still happens
  kick: 15,            // speed added by a flip...
  min: 44,             // ...at least up to this...
  top: 51,             // ...and at most to this
  chain: 0.4,          // flip again within this many seconds of landing to keep the chain
  chainTop: 3,         // extra top speed for each flip in a chain (up to 3)
  fade: 17,            // how fast the extra speed drains away afterwards
  turn: 0.85,          // left or right tyre alone: rolls you this far round (radians)
  steal: 5.8,          // flip this close to the carrier and the ball is yours
  swat: 6.4,           // flip this close to a ball in the air and you hit it
  stun: 0.55,          // seconds a flipped rival takes to recover
  knock: 13,           // closing speed that rolls a rival who doesn't have the ball
};

// The second axle: two tyres on swing arms, one each side, worked separately.
// With the ball: hold = that tyre lifts and the car rears up, let go = it whips over and throws.
// Without the ball they flip the car instead, see FLIP.
export const ARM = {
  length: 1.32,        // hub to tyre
  tyre: 0.98,          // tyre radius
  track: 1.62,         // half the width between left and right tyres
  raiseTime: 1.15,     // seconds for a computer driver to sweep its aim from low to high
  ready: 0.14,         // seconds for your tyres to come up when you hold Shoot
  top: 1.75,           // fully raised angle, radians
  whip: 15,            // whip speed (radians/s) from a tap...
  whipPower: 11,       // ...plus this much from the highest aim
  lower: 14,           // pump fake: how fast raised tyres come back down (radians/s)
  recover: 0.12,       // rest before that arm can lift again
  grace: 0.06,         // let go of both within this and they count as together
};

// Where the ball goes when the tyres fling it. There is no aim assist: it leaves along
// your nose, plus part of the speed the car already has. The push forward never changes, so
// aiming up tilts the ball up and sends it further, aiming down keeps it flat and short.
export const THROW = {
  out: 19.5,             // push forward
  low: 18.5, high: 46,     // lift with the aim all the way down, and all the way up
  carry: 0.6,            // share of the car's own speed the ball takes with it
  aimEase: 26,           // how quickly the ball follows your aim
  hookYaw: 0.5,         // one tyre: ball leaves at this angle...
  hookCurl: 0.62,        // ...and bends back this fast (radians/s)
  hookPower: 0.96,
  steerYaw: 0.26,        // thumb steering on a phone: at the end of the pad the ball leaves this far to that side (radians)...
  steerCurl: 0.36,       // ...and keeps bending that way this fast (radians/s)
  steerEase: 22,         // how quickly the shot follows your thumb; lower = smoother
  tapTime: 0.16,         // both tyres tapped quicker than this = pass (or a pop with no team-mate)
  threeLine: 33,         // distance from the hoop that counts as a three
};

// Flip Shot version: the flip itself throws the ball, straight off the roof. Your speed sets the distance.
export const FLIPSHOT = {
  out: 9, outSpeed: 0.62, // push forward standing still, plus this much of your speed
  up: 31, upSpeed: 0.1,   // lift, same idea
  curve: 0.28,            // one tyre: the ball bends to that side this fast (radians/s) and comes down that way
  wait: 0.25,             // seconds after getting the ball before a flip throws it
};

// Pop Shot version: tap to pop the ball up, tap again to flip up and hit it. Its height sets the distance.
export const POPSHOT = {
  up: 22, gravity: 24, // how fast it goes up, and how slowly it floats back
  out: 13.5, carry: 0.35, // push forward when you hit it, plus this share of your speed
  low: 26, high: 42,     // lift when hit at the bottom, and at the very top
  top: 13,               // ball height above the car that counts as the very top
  yaw: 0.42,
  wait: 0.25,
};

// Twin stick versions: one stick for the wheels on each side. Letting go of a stick you were pushing flips that side.
export const TWIN = {
  flick: 0.35,         // let go with the stick further from the middle than this (0 to 1) and it flips. Slide back to the middle first and it doesn't
  pair: 0.12,          // seconds between your two thumbs that still count as letting go together
  buffer: 0.36,        // a flick this early, before the last flip is done, still happens
  hang: 0.4,           // seconds a flicked side keeps rolling, so the car runs straight while your thumb comes back
  turn: 0.5,           // how hard one stick up and one in the middle turns the car (one up, one down is 1)
  turnCurve: 1,        // above 1: small differences between your thumbs turn it less
  same: 0.08,          // thumbs this close to level drive dead straight
  spinBrake: 20,       // slow-down while the sticks point opposite ways, so it turns on the spot
  pivot: 1.5, spin: 1.6, // one side flicked backward turns you this far (radians); one each way spins you this far
  carryFlip: 0.8,      // flip speed while you keep the ball, compared with without it
  pop: { up: 20, gravity: 18, out: 15, low: 26, high: 28 }, // One-Two: like POPSHOT, but it hangs longer and the ring moves slower, as a thumb has to come back down first
  again: 0.2,          // One-Two: seconds after the pop before a flick can hit the ball, so letting go unevenly doesn't
  bend: 0.28,          // Quick Flick: let go while turning and the ball bends that way, up to this fast (radians/s)
  bendFrom: 0.3,       // ...once your thumbs are this far apart
  pullFrom: 0.15,      // Slingshot: pulled back this far the car rears up, and letting go from here shoots
  coast: 15,           // slow-down with both thumbs in the middle, on top of the usual
  pullBrake: 85,       // Slingshot: slow-down while you pull back
  pullTurn: 0.8,       // Slingshot: turning while you pull back, for lining up
};

export const BALL = {
  radius: 1.62,
  gravity: 35,           // heavier than the cars, so it drops with some weight
  mass: 0.34,            // how much it shoves back on a car that hits it (0 = weightless)
  bounce: 0.55,          // floor bounce
  roll: 0.6,             // how quickly a rolling ball slows down
  wallBounce: 0.68,
  rimBounce: 0.45,
};

export const WORLD = { gravity: 30 };

// After a basket the side that was scored on starts from its own end with the ball. The other side is
// never moved: it can drive the whole time, so it can get back.
export const RESTART = {
  cheer: 1.3,            // seconds after the basket before they line up
  wait: 1.5,             // seconds they stand still with the ball, so the scorer can get set
  back: 30,              // how far from the end wall the ball starts: far enough out that the camera isn't behind the net
  clear: 9,              // start at another spot if a rival is this close to it
};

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
