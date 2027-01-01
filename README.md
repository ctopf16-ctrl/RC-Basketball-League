# RC Basketball League

Arcade car basketball with dual-axle stunt cars, for phone and computer. Flip to go faster, and flip into a rival to take the ball. With the ball, set how far it goes and let go, throw it with a flip, or pop it up and hit it in three rooftop versions, or zip round a street court after dark. Play the computer, or up to five friends online with a three-letter code. Shots have no aim assist. Or drive up the wall and drop through the hoop, ball and all.

An original game: its own car, court, art, sound and rules. No downloads, accounts or build step.

## Play

Host the folder anywhere static. On GitHub: **Settings → Pages → Deploy from a branch**, pick the branch and `/ (root)`, then Save.

Locally: `npm start`, then open the address it prints.

| | Keyboard | Phone | Gamepad |
|---|---|---|---|
| Drive | WASD / arrows | left thumb | left stick: push to go, pull back to reverse |
| Flip (no ball) | Space or Shift | Flip | LB and RB together, A or B |
| Shoot (with the ball: hold, aim, let go) | Space or Shift, or hold the mouse button | Shoot | push the right stick and let go (or LB and RB together, A or B) |
| Further, shorter | arrow keys (W S if you drive with the arrows), or move the mouse | slide up or down on Shoot | how far you push the right stick |
| Bend the shot | Q or E for a hook, or move the mouse sideways | slide sideways on Shoot | push the right stick to a side, or LB or RB for a hook |
| Pump fake (keep the ball) | F or X while aiming | slide off the bottom of Shoot | swing the right stick through the middle to the other side, or X while aiming |
| Left tyre: roll left, hook left | Q | L | LB |
| Right tyre: roll right, hook right | E | R | RB |
| Long Shot, with the ball: roll left, roll right | tap Q, tap E (hold for a hook) | Roll | tap LB, tap RB (hold for a hook) |
| Pop Shot, with the ball: roll left, roll right | Q, E | Roll | LB, RB |
| Pop Shot, with the ball: pass | R (or / beside the arrows) | Pass | LT or RT |
| Pop Shot and Alley-Oop, on defence: jump, then hop in the air | Space with nothing held to drive, then Q, E or Space | Jump, then L, R or Flip | LB and RB together with the stick at rest, then LB, RB or both |
| Long Shot, with the ball: jump forward | R (or / beside the arrows) | Jump | LT or RT |
| Drift | F / X | Drift | X |
| Camera | C | Cam | Y |
| Pause | P / Esc | Pause | Menu (Start) |

### Xbox controller

Pair it with the phone over Bluetooth (hold the pair button on top of the controller until the Xbox button flashes, then pick it in the phone's Bluetooth settings), open the game and press any button. Every game and every menu works with it, and the on-screen buttons go away. Any controller the browser knows as a standard one works the same.

- **Menus:** D-pad or left stick to move, A to pick, B to go back, right stick to scroll. Your name and the code for an online game can be typed with the D-pad too.
- **Menu button (Start):** pause and carry on.
- **Rumble** where the phone and browser support it. If the controller switches off mid-game, the game pauses.
- **Sound:** browsers can keep a page silent until the screen itself is touched. If so, the menu says to tap the screen once.
- **Quick Flick and Slingshot:** the sticks only turn the wheels, left stick for the left side and right stick for the right. LB or LT flips the left side and RB or RT the right, the way that stick points (forward from the middle). One of each together is a full flip. In Slingshot, pull both sticks back to aim and press both to shoot; let the sticks go to keep the ball.

**Changing the buttons.** `/controls/` (Settings, or Controller on a game's page) shows what everything does, game by game. A button can also be two pressed together.

- For now one set is the same for everybody, and only the developer changes it: open `/controls/?dev` once on a device and that page lets you edit from then on (`?dev=off` stops it). Changes work on that device at once.
- **Save for everyone** opens a GitHub issue that is already filled in. Press Create, and `.github/workflows/controls.yml` checks it, puts it in `pad/controls.json` and closes the issue. It only listens to the owner of the repository.
- To let every player set their own instead, change `OWN` to `true` at the top of `pad/controls.js`. What is in `controls.json` is then what they start from.

The defaults and the pairs are in `pad/controls.js`, the rest in `pad/pad.js`.

## The games

The start screen shows the three main games, one picture each: **Alley-Oop**, **Pop Shot** and **Block Party**. **Other games** holds the rest: Long Shot, Jump Slam, High Rise, Flip Shot, Ramp Slam, Night Court, Quick Flick, Slingshot and Big Air. The colours say what kind of game it is: orange for shooting, green for dunks, pink for one button, blue for two sticks.

1. Tap a game. Its page has one tile for each choice, four at most: players (or Practice), rivals (Easy, Medium, Hard), length, and day or night where there is one. Tap a tile to change it. They stay as you left them.
2. Press **Play**, or **Play with friends** for that game online.
3. After the match: **Play again**, **Change options** or **All games**.

Block Party, High Rise and Night Court go up to 2v2, and Alley-Oop starts there.

**Settings** (sound, music, camera, aiming line, day or night) count for every game. The browser's Back button takes you back a screen, and pauses a match. The Controller link on a game's page only shows when a controller is in use.

**Loading.** While a game loads, its name is on screen and a ball rolls to a hoop as the files come in. If something doesn't arrive, it says so and offers Try again.

The Classic and Dunk games share a court, cars and driving, with a different way to score and a different time of day. `?v=flip`, `pop`, `jump`, `ramp` or `oop` on the address opens one directly.

| | Look | How you play |
|---|---|---|
| **Long Shot** | Dusk, turquoise and hot pink | Hold Shoot, slide up to throw further, let go |
| **Flip Shot** | Midnight, lime and violet neon | Just flip. The flip throws the ball, and your speed sets the distance |
| **Pop Shot** | Sunny morning, blue and red | Tap to pop the ball up, tap again to flip up and hit it. Its height sets the distance, and it always flies straight ahead, also when you are turning |
| **Jump Slam** | Pink and purple evening; a launch pad at night | Hold to squat, let go to jump, tap above the rim to slam |
| **Ramp Slam** | Skate park with plywood ramps; containers and floodlights at night | Drive up a ramp, flip first for more speed, tap when the rim lights up |
| **Alley-Oop** | Wooden floor at sunset; big neon signs at night | Jump Slam with a team-mate. One button jumps, one passes, one lobs it up to the rim for them to slam |
| **Quick Flick** (`/twinstick/`) | City roof at sunrise, teal and orange | A stick for the wheels on each side. Let go of a stick and that side flips, let go of both and the flip throws the ball |
| **Slingshot** (`/twinstick/?v=sling`) | City roof on a hot red evening | The same two sticks. Pull both back to aim, let go to shoot |
| **Night Court** (`/shoebox/`) | Street court in the desert at night under one neon sign, seen from above. Coyotes against Rattlers | Point and go, one button. Zip into a rival to take the ball, hold and let go to shoot, drive up a ramp to slam. Play never stops |
| **Block Party** (`/shoebox/?v=blocks`) | Night Court's desert court made plain: flat paint, hardly any glow, one row of crowd and a paved yard all round. Coyotes against Rattlers | Night Court with an easier defence: zips take the ball from further away, and a ramp throws you up to block shots and slams |
| **High Rise** (`/junkyard/`) | The top deck of an unfinished tower at night, in Flip Shot's arcade style: flat colours, block letters, a crane and the lit city below. Cranes against Towers | Night Court rules with a taller block. When a rival's shot goes over you, the button stands the car's arms upright and stretches them, and the front wheels knock the ball down |

**Day or Night.** Every Classic, Dunk and Two sticks game has a night version: pick **Night** on the game's page or under Settings (or put `look=night` on the address). It is one switch for all five, the rules don't change, and online each of you sees your own choice.

| | At night |
|---|---|
| **Long Shot** | City block: brick, a few lit windows, one neon sign |
| **Flip Shot** | Arcade: chunky lines and block letters on a smooth blue blacktop |
| **Pop Shot** | The beach: a far-off Ferris wheel, and a soft blue-green glow on the tyres |
| **Quick Flick** | Blackout: dark turf, painted ends, headlights, almost nothing behind |
| **Slingshot** | Desert neon, the closest to Night Court, with ember tyres |

**Courts.** Every game can be played on several courts: step through them with the arrows on the game's page, or in the online lobby, where anybody in the room can pick. The game remembers your choice, one for the rooftop games and one for the shoebox games. `?court=bowl` on the address opens a rooftop one directly. The rules, the looks and day or night stay the same everywhere.

| Rooftop games (Long Shot, Flip Shot, Pop Shot, Jump Slam, Ramp Slam, Alley-Oop, Quick Flick, Slingshot) | |
|---|---|
| **Home court** | The first one |
| **The big one** | Nearly twice the floor, for long runs |
| **Pocket court** | Small and quick, with low hoops and a closer three-point line |
| **Sidewinder** | One hoop is left of the middle, the other right |
| **Corner to corner** | The hoops hang across two cut-off corners |
| **Launch pad** | Four ramps for everyone, and higher hoops |
| **The hump** | A hill from wall to wall across the middle |
| **The bowl** | Big round ends and huge curved walls |
| **Tower block** | Four pillars in the way. They bounce the ball, and turn to glass when they hide your car |
| **Hourglass** | Wide at the ends, tight in the middle |
| **The slant** | Crooked ends, so the hoops look off to the side |

| Shoebox games (Night Court, Block Party, High Rise) | |
|---|---|
| **Home court** | The first one |
| **Big Box** | Much larger, with eight ramps |
| **Corner Hoops** | The hoops hang in opposite corners |
| **The Hill** | A round hill in the middle: climb it slowly, fly over it fast |
| **Pinball** | Eight bumpers that kick cars and balls away |
| **Long Jump** | One giant ramp a side for a long flight, and higher hoops off the centre line |

In Pop Shot the wall above the ramp is glass you can see, day and night, up to a rail along its top.

In Flip Shot and Pop Shot a ring on the floor and a see-through ball show where the shot comes down. They turn gold on the hoop, and so does the button on a phone. A flip toward a team-mate is a pass. In Flip Shot the ball always flies straight along the one line, whichever tyres you flip with. Back up and flip to throw it over your shoulder. In Pop Shot, a roll (one tyre) sends the ball round that side and back to the same spot. Leave the ball alone and it drops back onto the car. The flip that hits it is the shot and nothing else: it gives you no speed. With team-mates there is also a Pass button: a quick, flat ball to the one you point at, who lights up green while you have the ball. It works with the ball popped up too. On defence Pop Shot has the same jump as Alley-Oop (below), high enough to block a shot.

## Play with friends online

**Play with friends** on the start screen, or on a game's page to start with that game. One person taps **Get a code** and sends the three letters, the others type them in. A room holds six people: whoever made it and up to five friends. There is no public matchmaking, the code is the only way in.

Anybody in the room can pick the game, the sides and the length:

- **1v1, 2v2 or 3v3.** Night Court, Block Party and High Rise go up to 2v2, and Alley-Oop starts there.
- **Sides.** You are put on the side with fewer people. Tap an empty car to move there. The computer drives the cars nobody takes.
- **More people than cars?** The others watch, and can tap to follow another car. After each match they come on for the side that lost, which goes to the back of the queue.
- Everybody's name is over their car, in the colour of their side.
- Online games can't be paused. If someone switches to another app or loses the connection, the match waits for them. With three or more people playing, the computer takes their car after eight seconds, and they get it back when they return.
- If the connection drops, the same code gets you back in. If the person who made the room leaves, the room closes.
- Each browser connects straight to the one that made the room, so that person should have the best connection. Finding each other goes through free public services (the [PeerJS](https://peerjs.com) cloud, with two open MQTT services as a spare), so there is no server to run, but some school and work networks block them.

## Other games

The **Other games** button on the start screen. To add a game, copy one of the tiles in the `data-screen="other"` part of `index.html`. To make it a main game, move its tile up to the first `.tiles` (three fill the screen), and put it among the first three in `GAMES` in `online/js/main.js`.

| | Look | How it plays |
|---|---|---|
| **Big Air** (`/bigair/`) | Flat sports-poster shapes and stripes, side on | Jump, jet and flip through the air. The ball is never carried, only hit. A flip is your shot |

In Long Shot:

- **Flips are your speed.** There is no boost. Flip again as you land and each one is faster, up to three. One tyre rolls you round a corner. Flip while pulling back and you land facing the other way.
- **Only a flip takes the ball.** Bumps just shove. The arrow over the carrier turns gold when you are close enough.
- **Steering is from the car's point of view**, with the camera behind it, so holding a direction always keeps turning. `C` locks the camera onto the ball instead: it looks straight through the wall when you are up one, and the arrow at the car's nose shows which way is forward.
- **Cars are in the colour of their team,** in every game. Yours is the one with the white on it: a stripe over the roof, the wheels and the lights, or in Big Air a white edge all round.
- **The car goes where it points.** It only slides while you hold Drift.
- **After a basket the other side starts with the ball,** from its own end. The scorers line up in front of their own hoop, and nobody moves for a second. Only the start of the game and overtime are a race for the middle.
- **Drive near a loose ball** and it hops on.
- **The shot always goes up in the same high arc.** Aim up to send it further, down to keep it short. That is the only thing you set: driving faster doesn't change it (the ball comes down where it pointed when you let go), and holding longer doesn't either, so take your time. The longest shot reaches the hoop from just inside the halfway line. On a phone the height of your thumb on Shoot is the distance; slide off the bottom and the tyres drop with the ball still on board. The dotted line starts a little before the top of the arc, so it is never in the way of the hoop. It runs all the way down to the floor, or to the basket. If the ball is going to hit the wall, it ends there in a bright circle. On Rookie and in Free shoot a see-through ball shows where the shot comes down.

In the Dunk games:

- **There is no shooting.** You take the ball to the rim yourself: the car turns over above it and drives the ball down through the net. Flipping into a rival still takes the ball.
- **Two points, or three** if you took off (or lobbed it) outside the arc. Every flip or roll in the air first is a point more, up to two, and costs some height.
- **Gold means yes.** The dots of your flight, the arrows on the ramps and the rim turn gold when you are going to get there. A tap a little too soon still counts.
- **Blocking.** A flip close to a rival in the air takes you up to them and knocks the ball loose. (Alley-Oop has a jump for it.)
- **Ramp Slam** has three ramps at each hoop: one on each side, worth two, and a big one outside the arc, worth three.
- **Alley-Oop** is Jump Slam with a team-mate, so it starts at 2v2, and in Free play a computer driver practises with you. With the ball, the left button (Q, LB) passes and the right one (E, RB) lobs it up to the rim, on the ground or in mid-air. The arrow shows who the lob is for, gold when they are ready. A finished alley-oop is three points. Without the ball, run at the hoop and your team-mates lob it to you: tap when the dots turn gold, and the jump leans toward the ball. The pass is flat and quick, so a rival in the way can cut it off. While the other side has the ball, the middle button depends on the stick. At rest it is one high jump, with nothing to hold and no second one in the air; when the button says Block, it goes up to the ball. With the stick pushed it is a flip, forward or back. Flips and rolls take the ball off somebody on the ground. Up in the air without the ball, a roll or a flip is a short hop left, right, forward or back, to get in front of the ball, and there are two of them in a jump. The team-mate who lights up green is the one who gets the pass.
- **Passing** in Jump Slam and Ramp Slam: pull back and tap.

In Night Court (it used to be called Shoebox, and the address still is):

- **One button.** Without the ball it zips you forward, and a zip into a rival takes the ball. With the ball, hold it and let go when the cross is in the hoop: everything turns green. The shot finds the hoop for you while you keep driving, the timing is yours.
- **No sliding.** The car goes where its nose points, and holding one way builds up extra speed.
- **No stoppages.** After a basket the net tosses the ball to the side that was scored on, who can't be robbed for about a second and a half.
- **Three in a row sets you on fire:** faster, with a wider shot window, until the other side scores. The last 20 seconds count double.

| | Keyboard | Phone | Mouse | Gamepad |
|---|---|---|---|---|
| Drive | WASD / arrows | left thumb | point | stick |
| Zip, shoot | Space | the big button | click | A or RT |

In Twin Stick (Quick Flick and Slingshot), which has its own page, numbers and settings:

- **Left stick, left wheels. Right stick, right wheels.** Both up goes straight, uneven turns, one up and one down spins on the spot.
- **Let go while pushing and that side flips.** One side flicked forward tumbles you away from it: the right stick sends you left, the left stick sends you right. Flicked back, it swings you round toward its own side. Both together is a full flip: faster, and it takes the ball off a rival. Both let go while pulling back flips you round to face the other way (in Slingshot, with the ball, it shoots).
- **Slide back to the middle before you lift** and nothing flips.

| | How the flicks shoot |
|---|---|
| **Quick Flick** | Flick both sticks to throw the ball. Your speed sets the distance. One side is a dodge that keeps the ball |
| **Slingshot** | Pull both sticks back to aim, further back goes further, and let go to shoot. Push back up to keep the ball |

| | Keyboard | Phone | Gamepad |
|---|---|---|---|
| Left wheels | W S | left thumb | left stick |
| Right wheels | up and down arrows, or I K | right thumb | right stick |
| Turn both at once | A D, or left and right arrows | | |
| Flick | let go of the key | lift your thumb | LB or LT for the left, RB or RT for the right |
| Let go without a flip | hold Space or Shift | slide to the middle first | just let go: only the buttons flip |

In Block Party:

- **Steal from further off.** A zip reaches further, bends harder toward the carrier, and a fresh carrier is only safe for half a second.
- **Block off a ramp.** When a rival goes for your hoop, the ramps beside it flash green. Drive up one and you fly to the rim. Touching the ball blocks it; the button is one longer swat each jump. Slams can be blocked the same way.

In High Rise:

- **Get under the ball.** The ring round your car is what counts as overhead. When the ball is inside it the ring goes green: press, and the arms stand up and stretch.
- **One try.** The arms need 2.4 seconds to fold back, longer than a shot is in the air.
- **The ball drops loose.** A block knocks it down, it doesn't keep it. (`grab: true` in the tuning sheet tries it the other way: every block then hands over the ball.)
- **Shooting over a car?** The dots of your shot turn red where a rival's stretch can reach.

The numbers for both are under `RULES` in `shoebox/js/config.js`.

In Big Air:

- **Score on the right.** Get behind the ball and hit it that way.
- **Flip to shoot.** Jump by the ball, then jump again. A flip pulls the ball towards the hoop.
- **Watch the dots.** They show where your next hit will go. Big white dots mean it goes in.
- **Wrong side of the ball?** Drive through it. It pops up and you come out behind it.

Every game has its own `js/config.js` tuning sheet (High Rise shares Night Court's). The files below are for Long Shot and the others on the big court.

## Make it yours

- `js/config.js`: every tuning number (speed, turning, flips, ball pick-up, aiming, Flip Shot, Pop Shot, the dunks under `DUNK`, `JUMP`, `RAMPS` and `OOP`, hoop size, size of the home court), with comments
- `js/versions.js`: the three rooftop versions and the three dunk games: words, team names, colours, sky, floor and lights
- `courts/`: the courts. `roof.js` is the sheet for the rooftop games (one line each: size, outline, hoops, hills, ramps, pillars) and `box.js` the one for the shoebox games. `draw.js` draws what differs from court to court, `pick.js` and `pick.css` are the picker. To add a court, add a line
- `night/`: the night versions. `stage.js` is what they share, with every option listed at the top, and `roof.js`, `flip.js`, `pop.js`, `jump.js`, `ramp.js`, `oop.js`, `quick.js` and `sling.js` are one game each
- `js/carmodel.js`: the car's shape, built from code
- `js/sim.js`: physics and rules
- `js/dunk.js`: the rules of the dunk games: jumping, the ramps, the slam, the lob and the block. `js/props.js` draws the ramps and the glow on the rim
- `js/brain.js`: what every computer driver knows: driving, cutting off, when to go for the ball, passing, getting open. The rows at the top are the three levels (Easy, Medium, Hard). What they do with the ball is a file for each way to play: `brain-aim.js` (Long Shot), `brain-trick.js` (Flip Shot and Pop Shot), `brain-dunk.js` (Jump Slam and Ramp Slam) and `brain-oop.js` (Alley-Oop). `js/bots.js` only picks one
- `shoebox/js/bots.js` and `bigair/js/bots.js`: the computer drivers of Night Court, Block Party and High Rise, and of Big Air. In Block Party and High Rise they defend like a person: `SEES` is how late they notice you turn, `ROOM` how far off you they stand, `HOME` and `BURST` how fast they get back
- `tools/arena.mjs`: plays the computer drivers against each other, or against the ones from before they were redesigned, to see whether a change made them better: `node tools/arena.mjs aim new:2 new:1 size=2`
- `js/render.js`: court, crowd, effects, camera
- `index.html`, `css/style.css`: the start screen and Other games, a tile for each game. The four colours are `--type-classic`, `--type-dunk`, `--type-sticks` and `--type-street`, and the pictures are in `pics/`. The three main games have a rendered poster (`oop`, `pop` and `blocks`, with a `-wide` one for upright phones), the others a picture from the game. `js/pages.js` handles Back and the settings every game shares
- `css/menu.css`, `js/menu.js`: every game's own page, made so that nothing scrolls on a phone. `tiles()` turns each row of choices into one tile you tap, and `pager()` splits long text such as How to play into pages with arrows. `css/setup.css` is the look of the page behind each rooftop game
- `js/main.js`, `js/input.js`: menus and HUD, controls
- `sound/`: all the sound and music. One engine for every game, and in `sound/sets/` two files for each: its sounds and its songs. `sound/README.md` explains how to write them, and `tools/listen/` records and measures them
- `fresh.js`, `css/load.css`: the loading screen, and the check that no file is an old copy
- `twinstick/`: Twin Stick, with its own copy of all of the above, so changing one never changes the other. `twinstick/js/twin.js` is the two sticks, and the numbers are under `TWIN` in `twinstick/js/config.js`. Its computer drivers are in `brain.js`, `brain-quick.js` and `brain-sling.js` there
- `tools/person.mjs`: a pretend player with slow eyes and clumsy thumbs, for trying out Twin Stick numbers: `node tools/person.mjs aim 6`
- `pad/touch.js`: the thumb stick, for every game with one, and what notices a finger that was lifted without the phone saying so
- `pad/pad.js`: the controller, for every game: sticks, menus, rumble. `pad/controls.js` is what each button does, `pad/controls.json` what has been changed for everybody, and `controls/` the page that changes it
- `net/`: online play. `link.js` finds the friends and connects, `sync.js` keeps everybody's copy of a match together, `state.js` turns a match into data, `people.js` puts names over the cars and lets people watch
- `shoebox/`: Night Court and Block Party, and the engine High Rise runs on. `strip.js` (the desert court both of them play on) and `junkyard/js/rise.js` (with `junkyard/css/style.css`) are the places, `twin.js` is the car they share, the dual-axle stunt car from Long Shot
- `online/`: the lobby. It holds the connection and runs the games in a frame inside it

`npm test` checks the turning, the flips and steals, the pick-up, all three ways to shoot, all three ways to dunk, the Twin Stick flicks, dunks, the arena limits, full bot matches, online matches over a poor connection, and every game's sounds and songs.

Uses [three.js](https://threejs.org) (MIT) and the fonts Barlow Condensed and Silkscreen (OFL); licences sit beside the files. Everything else, from the cars to the music, is made in code for this game.
