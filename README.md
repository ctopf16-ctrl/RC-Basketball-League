# RC Basketball League

Arcade car basketball with dual-axle stunt cars, for phone and computer. Flip to go faster, and flip into a rival to take the ball. With the ball, the second axle throws it: raise the left tyre, the right or both, let go and they whip it over the top. Shots have no aim assist. Or drive up the wall and drop through the hoop, ball and all.

An original game: its own car, court, art, sound and rules. No downloads, accounts or build step.

## Play

Host the folder anywhere static. On GitHub: **Settings → Pages → Deploy from a branch**, pick the branch and `/ (root)`, then Save.

Locally: `npm start`, then open the address it prints.

| | Keyboard | Phone | Gamepad |
|---|---|---|---|
| Drive | WASD / arrows | left thumb | stick + triggers |
| Flip (no ball) | Space or Shift | Flip | A or B |
| Shoot (with the ball: hold, let go) | Space or Shift | Shoot | A or B |
| Left tyre: roll left, hook left | Q | L | LB |
| Right tyre: roll right, hook right | E | R | RB |
| Drift | F / X | Drift | X |
| Camera | C | Cam | Y |
| Pause | P / Esc | Pause | Start |

## Three versions

One idea, three different games. Each main menu links to the other two.

| | Look | Camera | How it moves and scores |
|---|---|---|---|
| **Rooftop** (`/`) | Turquoise and hot pink rooftop at dusk | Behind the car | Flip for speed and to take the ball; twin swing arms throw and hook it; ride the walls to dunk |
| **Shoebox** (`/shoebox/`) | Handmade cardboard diorama | Fixed, looking down at the box | Pull-back toy cars: wind up, let go, roll. A spoon catapult lobs the ball |
| **Big Air** (`/bigair/`) | Flat sports-poster shapes and stripes | Side on | Jump, jet and flip through the air. The ball is never carried, only hit |

In Rooftop:

- **Flips are your speed.** There is no boost. Flip again as you land and each one is faster, up to three. One tyre rolls you round a corner. Flip while pulling back and you land facing the other way.
- **Only a flip takes the ball.** Bumps just shove. The arrow over the carrier turns gold when you are close enough.
- **Steering is from the car's point of view**, with the camera behind it, so holding a direction always keeps turning. `C` locks the camera onto the ball instead.
- **Drive near a loose ball** and it hops on.

Every version has its own `js/config.js` tuning sheet. The files below are for Rooftop.

## Make it yours

- `js/config.js`: every tuning number (speed, turning, flips, ball pick-up, arm swing, throw power, hoop size, court size, colours), with comments
- `js/carmodel.js`: the car's shape, built from code
- `js/sim.js`: physics and rules
- `js/bots.js`: computer drivers
- `js/render.js`: court, crowd, effects, camera
- `js/main.js`, `js/input.js`, `js/audio.js`: menus and HUD, controls, sound

`npm test` checks the turning, the flips and steals, the pick-up, the shooting, dunks, the arena limits and full bot matches.

Uses [three.js](https://threejs.org) (MIT) and Barlow Condensed (OFL); licences sit beside the files.
