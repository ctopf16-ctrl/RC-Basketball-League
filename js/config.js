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
  protect: 0.8,        // seconds the ball can't be taken after you get it...
  human: [1.5, 1.2, 1], // ...times this for you, against rookie, pro, all-star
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

// Long Shot: rolling left or right and jumping forward with the ball. Pop Shot has the two rolls as well. The same flips as without it, but not as fast.
export const DODGE = {
  rest: 0.9,           // seconds between two of them, so a chaser can catch you
  side: 36, top: 43,   // the fastest a roll to a side makes you, and a jump forward
  tap: 0.2,            // one tyre let go quicker than this is a roll. Held for longer it is a hook shot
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
  whipPower: 11,       // ...plus this much from the longest shot
  lower: 14,           // pump fake: how fast raised tyres come back down (radians/s)
  recover: 0.12,       // rest before that arm can lift again
  grace: 0.06,         // let go of both within this and they count as together
};

// Where the ball goes when the tyres fling it. There is no aim assist: it leaves along your nose,
// always at the same high angle. Your aim only sets how far it goes, and the car's speed changes nothing: it comes down where it pointed when you let go.
export const THROW = {
  angle: 64,             // degrees above the floor, for every shot. Higher drops steeper into the hoop
  near: 9, far: 56,      // distance to where it comes down at rim height, with the aim all the way down and all the way up
  aimEase: 26,           // how quickly the shot follows your aim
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
  wait: 0.25,             // seconds after getting the ball before a flip throws it
};

// Pop Shot version: tap to pop the ball up, tap again to flip up and hit it. Its height sets the distance.
export const POPSHOT = {
  up: 22, gravity: 24, // how fast it goes up, and how slowly it floats back
  out: 13.5, carry: 0.35, // push forward when you hit it, plus this share of your speed
  low: 26, high: 42,     // lift when hit at the bottom, and at the very top
  top: 13,               // ball height above the car that counts as the very top
  wait: 0.25,
  block: 5,              // a jump that gets this close to their ball knocks it away
  after: 0.3, afterFor: 1.2, // the flip that hits it is the shot, not a boost: the car keeps its speed, and for this many seconds it only builds up again this fast (1 = as usual)
};

// Pop Shot and Alley-Oop: the middle button on defence, with the stick at rest. One high jump, straight up. With the stick pushed further than `push` it is a flip.
export const HOP = {
  jump: 38, gravity: 50, carry: 0.6, // speed upwards, how hard it is pulled back down, and how much of your speed goes along: about 15 high
  push: 0.3,
  swat: 1.5,             // it knocks the ball away for this many seconds, or until it lands
  shift: 13, most: 2,    // up in the air a roll or a flip is a short hop to that side: this fast, for as long as a flip lasts, and this many before you land
};
// ...and their passes: flat and quick. One takes this long plus the distance at this speed, but no less than `least`
export const PASS = { wait: 0.12, speed: 68, least: 0.36 };

// The three dunk games: Jump Slam, Ramp Slam and Alley-Oop. Nobody shoots. You get up above the rim with the ball and slam it.
export const DUNK = {
  games: ['jump', 'ramp', 'oop'],
  reach: 9.8, low: 8.4,  // in the air, this close to the middle of the hoop and at least this high, the button slams it
  time: 0.14, speed: 40, // how long the car takes to get over the rim: this, plus the distance at this speed
  early: 0.36,           // a press this many seconds too soon still counts: the slam comes when it can
  over: 3.4, arc: 1.7,   // how far above the rim it comes to, and how much it rises on the way
  drive: 40,             // how fast it goes down through the net
  most: 2,               // every flip in the air is a point more, up to this many...
  cost: 3.2,              // ...but each one takes this much off your climb
  push: 0.3,             // how much of the usual push you have in the air, so the speed you leave with is what counts
  dodge: 0.9,            // seconds between two rolls or flips on the ground with the ball, so a chaser can catch you
  top: 43,               // the fastest a flip with the ball makes you (Ramp Slam has its own)
  leap: 19, leapTime: 0.36, leapPush: 34, // a flip this close to a rival in the air, or to their lob, takes you up to it, in this many seconds and no faster than this along the floor
  swat: 4.1, late: 3,    // ...and this close to the ball it is a block, or this close once they are slamming it
};
// Jump Slam: hold to squat, let go to jump. Longer is higher. (Alley-Oop has its own numbers for this: OOP.hop.)
export const JUMP = {
  squat: 0.28,           // seconds to be all the way down
  low: 20, high: 33.7,   // speed upwards from a tap, and from a full squat
  gravity: 42,           // how hard a jump is pulled back down. More of this and more speed upwards is just as high, but quicker
  carry: 0.74,           // how much of your speed goes along with you: more is further forward
  slow: 0.92,            // speed while squatting
};
// Ramp Slam: `from` is how far the edge is from the middle of the hoop, `side` how far round from straight ahead (radians).
export const RAMPS = {
  list: [
    { from: 33.5, side: 0, high: 4.4, tilt: 0.66, wide: 11, down: 7.5 },   // the big one, outside the arc
    { from: 17.5, side: 0.86, high: 3.5, tilt: 0.75, wide: 9, down: 5.6 },  // one on each side of the hoop
    { from: 17.5, side: -0.86, high: 3.5, tilt: 0.75, wide: 9, down: 5.6 },
  ],
  skirt: 3,              // how wide the sloping sides are
  top: 46, fade: 0.35,   // a flip with the ball makes you this fast, and it wears off this much slower than usual: it has to last until you are up the ramp
};
// Alley-Oop: Jump Slam with a team-mate. One button jumps, one passes, and one lobs the ball up to the rim for somebody to jump for.
export const OOP = {
  hop: { squat: 0.5, low: 17, high: 28.5, gravity: 30, carry: 0.5, slow: 0.92 }, // jumping with the ball: what these mean is under JUMP. The other jumps here use the ordinary gravity
  // the jump on defence and the pass are under HOP and PASS. Close to a rival in the air, or to their lob, that jump goes up to the ball (DUNK.leap)
  gravity: 24,           // the lob: how hard it is pulled down. More of this is a higher arc
  front: 7.4, high: 14, // where it goes: this far in front of the middle of the hoop, this high. There it stops and hangs
  far: 74,               // a team-mate further from the hoop than this gets an ordinary pass instead
  ready: 0.35, pace: 28, quick: 1.05, least: 0.85, slow: 2.5, // it gets there when they can: this long to set off, then this speed, but in no less seconds than `quick` (`least` for somebody already at full speed) and no more than `slow`
  worth: 3,              // points for an alley-oop
  jump: 27, carry: 0.85, // how high you jump for it, and how much of your speed goes along
  lean: 11,              // ...and how much the jump may change that speed to get you to the ball
  catch: 3.9,            // how close is close enough
  early: 0.22,           // a jump this many seconds too soon waits for the right moment
  reach: 13, low: 6.5,   // once you have it, the slam comes from further out than usual, and from lower down: meeting it is the hard part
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

// After a basket the side that was scored on starts from its own end with the ball. The other side
// lines up in front of its own hoop. Nobody moves until the wait is over.
export const RESTART = {
  cheer: 1.3,            // seconds after the basket before they line up
  wait: 1,               // seconds everybody stands still before play goes on. SCOOP.protect starts when this ends
  back: 30,              // how far from the end wall the ball starts: far enough out that the camera isn't behind the net
  guard: 22,             // how far from the middle, on its own side, the defence starts: the same as at the start of the game
};

export const COURT = {
  halfL: 66, halfW: 42, corner: 19, fillet: 7.5, ceiling: 60, wall: 23, // the home court. The others, and what they change here and in HOOP, are in courts/roof.js
  slams: [], // the ramps of Ramp Slam, once a court is down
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
