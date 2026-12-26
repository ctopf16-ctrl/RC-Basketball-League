# RC Basketball League

Arcade car basketball with dual-axle stunt cars, for phone and computer. The second axle rides on two swing arms, one each side, and you work each tyre yourself: hold to raise it, let go to whip it over the top. The tyres throw, hook, bat and block the ball. There is no aim assist. Or drive up the wall and drop through the hoop, ball and all.

An original game: its own car, court, art, sound and rules. No downloads, accounts or build step.

## Play

Host the folder anywhere static. On GitHub: **Settings → Pages → Deploy from a branch**, pick the branch and `/ (root)`, then Save.

Locally: `npm start`, then open the address it prints.

| | Keyboard | Phone | Gamepad |
|---|---|---|---|
| Drive | WASD / arrows | left thumb | stick + triggers |
| Left tyre (hold, let go) | Q | L | LB |
| Right tyre | E | R | RB |
| Both tyres (tap to pass) | Space | Both | A |
| Boost | Shift | Boost | B |
| Drift | F / X | Drift | X |
| Camera | C | Cam | Y |
| Pause | P / Esc | Pause | Start |

## Make it yours

- `js/config.js`: every tuning number (speed, grip, boost, arm swing, throw power, hoop size, court size, colours), with comments
- `js/carmodel.js`: the car's shape, built from code
- `js/sim.js`: physics and rules
- `js/bots.js`: computer drivers
- `js/render.js`: court, crowd, effects, camera
- `js/main.js`, `js/input.js`, `js/audio.js`: menus and HUD, controls, sound

`npm test` checks the shooting, the swing arms, dunks, the arena limits and full bot matches.

Uses [three.js](https://threejs.org) (MIT) and Barlow Condensed (OFL); licences sit beside the files.
