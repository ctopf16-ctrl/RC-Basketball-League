// Shoebox tuning sheet. Change a number, refresh, play. Units: a car is about 4 long.
export const CAR = {
  speed: 35, carry: 32,   // top speed without and with the ball
  straight: 1.2, wind: 0.6, // keep it pointing one way with the stick right over and it winds up to this much faster, in this many seconds
  aimSpeed: 15,           // top speed while you hold a shot
  accel: 150,             // how hard it leaves (0 to top in about a quarter of a second)
  brake: 150,             // how hard it slows for a sharp turn
  stop: 95,               // how hard it pulls up when you let go
  turn: 13, turnFast: 7,  // how fast the nose comes round, standing still and at top speed (radians/s)
  slow: 0.3,              // share of top speed it keeps while turning right back on itself
  grip: 18,               // how quickly a sideways shove dies out. The car goes where its nose points, it never slides through a turn
  air: 0.3,               // share of that control while off the ground
  radius: 2,
  scoop: 4.3,             // how close a loose ball has to be to hop aboard
  pull: 9, pullForce: 95, // low loose balls inside this distance drift toward you
  protect: 1.5,           // seconds a fresh carrier can't be robbed
  freeTime: 3.6, freeLine: 6, // after a basket the other side can't be robbed until they are this far past the middle, or for this long
};
export const ZIP = {
  speed: 60,              // the spring lets go
  time: 0.27,             // seconds it stays at that speed; this is when it steals and blocks
  rest: 0.7,              // seconds from one zip to the next
  steer: 5,               // how much you can bend it (radians/s)
  cone: 0.65, near: 21,   // yours leans toward the ball or the carrier inside this angle and distance
  lead: 0.6,              // how well that lean guesses where they'll be. 1 = can't be dodged
  tell: 0.22,             // computer drivers crouch this long before they zip at you, so you can turn away (their zips don't lean)
  reach: 5, reachBot: 4.3, // how close a zip has to pass to take the ball
  blockHigh: 9.5,         // highest ball a zip can knock down
  spill: 0.55,            // seconds the robbed car spends on its side
};
export const SHOT = {
  beat: 0.6,              // seconds from pressing to the cross reaching the hoop, from anywhere
  from: 0.25, to: 1.55,   // where the cross starts and turns back, as a share of the way to the hoop
  good: [0.15, 0.09],     // you can be this many seconds out and still score: close in, far out
  perfect: 0.42,          // the inner share of that window that drops clean
  grace: 0.05,            // let go this late and you still get what the screen was showing
  swing: 15,              // how fast the spoon swings round to the hoop (radians/s). The car keeps driving where you point it
  tap: 0.16,              // quicker than this = pass in 2v2, or no shot at all
  time: 1.08, timeFar: 0.011, // flight time, plus this much per unit of distance
};
export const HOT = { need: 3, speed: 1.08, window: 1.3 }; // baskets in a row to catch fire, and what it gives
export const PACE = { ready: 1.1, cheer: 0.75, toss: 0.7, keep: 2.2, double: 20 }; // seconds. keep = how long only the team that was scored on may take the ball
export const SLAM = { time: 0.75, min: 9, lane: 3, short: 5, y: 6.6, arc: 5 }; // off a kicker with the ball: flight time, slowest run-up, lane width
export const BUFFER = 0.18; // a press this early still counts
export const BALL = { radius: 1.65, bounce: 0.62, wall: 0.6, rim: 0.42, board: 0.78 };
export const GRAVITY = 34;
export const BOX = { halfL: 41, halfW: 25 };
export const HOOP = { y: 9.2, R: 3.1, tube: 0.18, x: 35.6, board: 39.4, boardW: 5.6, boardLo: 8, boardHi: 15, three: 25 };
export const RAMP = { len: 7.5, wid: 7, h: 3.7, gap: 12.5, angle: 0.72 }; // folded card kickers pointing at each rim
export const TEAMS = [
  { name: 'Leaf', color: 0x4f9a3a, css: '#4f9a3a', dark: '#2f6b22', light: '#93c86a' },
  { name: 'Tomato', color: 0xd9432a, css: '#d9432a', dark: '#96260f', light: '#f58a63' },
];
