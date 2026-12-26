# RC Basketball League

Arcade car basketball with dual-axle stunt cars, for phone and computer. Flip to go faster, and flip into a rival to take the ball. With the ball, aim it up or down and let go, throw it with a flip, or pop it up and hit it: three rooftop versions, picked in the menu. Shots have no aim assist. Or drive up the wall and drop through the hoop, ball and all.

An original game: its own car, court, art, sound and rules. No downloads, accounts or build step.

## Play

Host the folder anywhere static. On GitHub: **Settings → Pages → Deploy from a branch**, pick the branch and `/ (root)`, then Save.

Locally: `npm start`, then open the address it prints.

| | Keyboard | Phone | Gamepad |
|---|---|---|---|
| Drive | WASD / arrows | left thumb | stick + triggers |
| Flip (no ball) | Space or Shift | Flip | A or B |
| Shoot (with the ball: hold, aim, let go) | Space or Shift, or hold the mouse button | Shoot | A or B |
| Aim up, down | arrow keys (W S if you drive with the arrows), or move the mouse | slide up or down on Shoot | stick |
| Bend the shot | Q or E for a hook, or move the mouse sideways | slide sideways on Shoot | LB or RB for a hook |
| Pump fake (keep the ball) | F or X while aiming | slide off the bottom of Shoot | X while aiming |
| Left tyre: roll left, hook left | Q | L | LB |
| Right tyre: roll right, hook right | E | R | RB |
| Drift | F / X | Drift | X |
| Camera | C | Cam | Y |
| Pause | P / Esc | Pause | Start |

## Three rooftop versions

The three big buttons at the top of the menu. Same court, cars and driving, but a different way to shoot and a different time of day. `?v=flip` or `?v=pop` on the address opens one directly.

| | Look | How you shoot |
|---|---|---|
| **Rooftop** | Dusk, turquoise and hot pink | Hold Shoot, aim the ball up or down, let go |
| **Flip Shot** | Midnight, lime and violet neon | Just flip. The flip throws the ball, and your speed sets the distance |
| **Pop Shot** | Sunny morning, blue and red | Tap to pop the ball up, tap again to flip up and hit it. Its height sets the distance |

In Flip Shot and Pop Shot a ring on the floor and a see-through ball show where the shot comes down. They turn gold on the hoop, and so does the button on a phone. A flip toward a team-mate is a pass. In Flip Shot, the left or right tyre curves the ball a little to that side: two faint lines beside the main one show where, and turn gold when that one drops in. Back up and flip to throw it over your shoulder. In Pop Shot, a roll (one tyre) sends the ball round that side and back to the same spot. Leave the ball alone and it drops back onto the car.

## Two other games

Each menu links to the others.

| | Look | Camera | How it moves and scores |
|---|---|---|---|
| **Rooftop** (`/`) | Painted 3D rooftop | Behind the car | Flip for speed and to take the ball; three ways to shoot; ride the walls to dunk |
| **Shoebox** (`/shoebox/`) | Handmade cardboard diorama | Fixed, looking down at the box | Point and go, one button. Zip into a rival to take the ball, hold and let go to shoot, drive up a ramp to slam. Play never stops |
| **Big Air** (`/bigair/`) | Flat sports-poster shapes and stripes | Side on | Jump, jet and flip through the air. The ball is never carried, only hit. A flip is your shot |

In Rooftop:

- **Flips are your speed.** There is no boost. Flip again as you land and each one is faster, up to three. One tyre rolls you round a corner. Flip while pulling back and you land facing the other way.
- **Only a flip takes the ball.** Bumps just shove. The arrow over the carrier turns gold when you are close enough.
- **Steering is from the car's point of view**, with the camera behind it, so holding a direction always keeps turning. `C` locks the camera onto the ball instead.
- **The car goes where it points.** It only slides while you hold Drift.
- **After a basket the other side starts with the ball,** from its own end. The scorers are never moved and get a moment to drive back. Only the start of the game and overtime are a race for the middle.
- **Drive near a loose ball** and it hops on.
- **Aiming up sends the ball higher and further,** aiming down keeps it flat and short. Holding longer changes nothing, so take your time. On a phone the height of your thumb on Shoot is the aim; slide off the bottom and the tyres drop with the ball still on board. On Rookie and in Free shoot a ring shows where the shot will land.

In Shoebox:

- **One button.** Without the ball it zips you forward, and a zip into a rival takes the ball. With the ball, hold it and let go when the cross is in the hoop: everything turns green. The spoon finds the hoop for you while you keep driving, the timing is yours.
- **No sliding.** The car goes where its nose points, and holding one way builds up extra speed.
- **No stoppages.** After a basket the net tosses the ball to the side that was scored on, who can't be robbed until just past the middle.
- **Three in a row sets you on fire:** faster, with a wider shot window, until the other side scores. The last 20 seconds count double.

| | Keyboard | Phone | Mouse | Gamepad |
|---|---|---|---|---|
| Drive | WASD / arrows | left thumb | point | stick |
| Zip, shoot | Space | the big button | click | A |

In Big Air:

- **Score on the right.** Get behind the ball and hit it that way.
- **Flip to shoot.** Jump by the ball, then jump again. A flip pulls the ball towards the hoop.
- **Watch the dots.** They show where your next hit will go. Big white dots mean it goes in.
- **Wrong side of the ball?** Drive through it. It pops up and you come out behind it.

Every game has its own `js/config.js` tuning sheet. The files below are for Rooftop.

## Make it yours

- `js/config.js`: every tuning number (speed, turning, flips, ball pick-up, aiming, Flip Shot, Pop Shot, hoop size, court size), with comments
- `js/versions.js`: the three rooftop versions: words, team names, colours, sky, floor and lights
- `js/carmodel.js`: the car's shape, built from code
- `js/sim.js`: physics and rules
- `js/bots.js`: computer drivers
- `js/render.js`: court, crowd, effects, camera
- `js/main.js`, `js/input.js`, `js/audio.js`: menus and HUD, controls, sound

`npm test` checks the turning, the flips and steals, the pick-up, all three ways to shoot, dunks, the arena limits and full bot matches.

Uses [three.js](https://threejs.org) (MIT) and Barlow Condensed (OFL); licences sit beside the files.
