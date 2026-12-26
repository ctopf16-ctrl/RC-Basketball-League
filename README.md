# RC Basketball League

Arcade car basketball with dual-axle stunt cars, for phone and computer. Scoop the ball into the cradle, wind up, and let the body flip between its arms to fling it at the hoop. Cars stay on their wheels: no jumping, no flying.

An original game: its own car, court, art, sound and rules. No downloads, accounts or build step.

## Play

Host the folder anywhere static. On GitHub: **Settings → Pages → Deploy from a branch**, pick the branch and `/ (root)`, then Save.

Locally: `npm start`, then open the address it prints.

| | Keyboard | Phone | Gamepad |
|---|---|---|---|
| Drive | WASD / arrows | left thumb | stick + triggers |
| Shoot (hold), pass (tap), flip (no ball) | Space | Shoot | A |
| Boost | Shift | Boost | B / RB |
| Drift | E / Q | Drift | X / LB |
| Camera | C | Cam | Y |
| Pause | P / Esc | Pause | Start |

## Make it yours

- `js/config.js`: every tuning number (speed, grip, boost, shot timing, hoop size, court size, colours), with comments
- `js/carmodel.js`: the car's shape, built from code
- `js/sim.js`: physics and rules
- `js/bots.js`: computer drivers
- `js/render.js`: court, crowd, effects, camera
- `js/main.js`, `js/input.js`, `js/audio.js`: menus and HUD, controls, sound

`npm test` checks the shooting, the no-flying limit and full bot matches.

Uses [three.js](https://threejs.org) (MIT) and Barlow Condensed (OFL); licences sit beside the files.
