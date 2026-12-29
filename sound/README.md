# How the league sounds

No audio files: every sound and every song is drawn in code when a game opens. One engine for all twelve games, one pair of files for each.

| File | What is in it |
|---|---|
| `index.js` | what the games call: `station`, `wake`, `sound`, `drive`, `scene`, `setSound`, `setMusic` |
| `desk.js` | the mixing desk: plays a sound, keeps things from piling up, the car's motor, the crowd, the fades |
| `band.js` | reads the songs and plays them |
| `draw.js` | tools for making a sound: filters, oscillators, struck metal, strings, voices, engines |
| `family.js` | the things every game shares: ball, rim, net, cars, crowd, whistle, horn, drums. All take settings |
| `inst.js` | instruments. All take settings |
| `sets/<game>.js` | one game's sounds: `make` (drawings), `cues` (what plays when), `motor`, `beds`, `idle` |
| `sets/<game>.songs.js` | the same game's music: `songs`, `play` (instruments), `kit` (drums), `loud` |
| `../tools/listen/` | records and measures all of it: `node tools/listen/listen.mjs check|sounds|cues|song|match <game>` |

Games: `aim` Long Shot, `flip` Flip Shot, `pop` Pop Shot, `jump` Jump Slam, `ramp` Ramp Slam, `oop` Alley-Oop, `quick` Quick Flick, `sling` Slingshot, `strip` Night Court, `beach` Block Party, `yard` High Rise, `air` Big Air.

## One league, twelve places

**The same in every game**, so they belong together:

- The ball, the rim and the net are the ones in `family.js`. A game may move them to its own floor, pitch or material, but a bounce is always leather and a basket is always a net.
- The cars are light toy cars with rubber tyres and small electric motors.
- **Baskets answer in tune.** Yours: rising notes from the chord the band is on (`d.chime(3, …)`, four for a three). Theirs: two falling notes, lower and quieter. The notes are played on the game's own `bells`.
- **The ball changing hands**: a smack, then two notes, up if you took it, down if you lost it.
- **The league's four notes**: 5 1 2 5 of the scale (in C: G C D G), short short short long. Up when you win, down when you lose (`d.motif(won, …)`), and hidden once in every song.
- Count, whistle, tick and horn mean the same thing everywhere: count on the next song's key note, a bigger one on Go, ticks that rise for the last three seconds, a horn at the end.

**Different in every game**: the kind of music, the instruments, the drums, the room, the floor, the crowd, what you hear in the distance, how the cars move air, and the material that hits and blocks are made of. With your eyes shut you should know which game it is within two seconds, from the music alone or from the sounds alone.

## Songs

```js
song({
  name: 'Golden Hour', key: 'F', bpm: 88, swing: 0.3,        // swing: 0 straight, 0.33 shuffled. steps: 16 and beat: 4 unless you say so (12 and 3 for a 12/8)
  echo: { steps: 3, back: 0.3, top: 2600, wide: 0.6 },       // delay for players with `echo`
  pump: 0,                                                     // 0 to 0.8: how far each kick ducks the players marked pump: true
  chords: { Fm9: [41, 56, 60, 63, 67] },                       // [bass, ...voices], MIDI numbers. Keep the voices close together and moving little from chord to chord
  mix: {                                                       // the players
    lead: { inst: 'vibes', vol: 0.34, pan: 0.2, wet: 0.3, echo: 0.3 },
    bass: { inst: 'bass', vol: 0.7, range: [31, 47], mono: true },
    snare: { hit: 'Snare', vol: 0.4 }, shake: { hit: 'Shake', vol: 0.1, from: 0.6 },
  },
  parts: { A: { chords: 'Fm9 % Fm9,Bb13 Bb13', play: { lead: '…', bass: ['…', '…'], pad: true, snare: '…' } }, final: { … } },
  order: ['A', 'B', ['C', 'D'], 'A'],                          // a list inside the list: one of them, never the same one twice running
  fills: [{ snare: '....8.......8.56' }],                      // replaces those players in the last bar of a part (and every 8th bar of a long one)
})
```

- **A tune line** is bars split by `|`, each a list of `step note . length`: `0B4.3 3D5.1 4E5.7`. Steps count from 0. Notes together: `0C4+E4+G4.4`. After the length: `!` loud, `,` soft, `~` slides from the note before, `?` played half the time, `^` or `_` an octave up or down. `%` is the bar before again, an empty bar is a rest.
- **Notes that follow the chord**, for basses, stabs and arpeggios: `r` root, `f` fifth, `s` seventh, `o` octave, `a` a step from the next root, `*` all the voices, `v1` to `v9` one voice (past the top they carry on an octave up).
- **`true`** instead of a line holds each chord.
- **A drum line** is one character a step: `1` to `9` how hard, `.` nothing, `?` a ghost note now and then, `r` two quick ones, `f` a flam.
- A line shorter than the part repeats. **A list of lines is versions**: one is picked each time the part comes round, never the last one again.
- **Heat** runs from about 0.3 (a quiet spell) to 1 (baskets, steals, the last 20 seconds). `from: 0.5` keeps a player out until it is that hot, `upto: 0.6` sends one home. On a player or on one line. `chance: 0.7` on a line leaves it out now and then.
- `level` on a song evens it out against the others: every song should measure about the same.
- Settings for a player: `vol pan wet echo`, `cut` and `low` (filters, hz), `eq: [hz, db, width]`, `trem: [steps, depth]`, `vib: [hz, depth, after]`, `mono`, `choke: 'hat'` (players in a group cut each other off), `gate` (how much of a note's length sounds), `ease`, `tail`, `strum`, `human`, `oct`, `rate`, `glide`, `scoop`, `range`, `pump: true`.
- `final` is played over and over for the last 20 seconds and overtime. The match starts on `order[0]`, on the word Go, so it has to hit from its first beat.
- `play` must have an instrument called `bells`: baskets and the four notes are played on it. Names in `kit` start with a capital.

## Sounds

- `make: { bounce: many(5, (k) => F.ball({ k })) }`: a list is takes of one sound. The same take never plays twice running, and every hit also gets its own pitch and level. Anything heard more than a few times a minute needs 4 to 6 takes that really differ.
- `cues: { steal(d, e, x) { d.hit('smack', 0.6 * x.near) } }`: one for each event of the match. `x`: `own` (you did it), `near` (1 for you, down to 0.15 far away), `us`, `won`, `lost`, `power` (0 to 1), `big`.
- `d.hit(name, vol, { at, rate, vary, wet, cut, gap })`, `d.chime(n, vol, { from, down, at, gap })`, `d.bell(notes, …)`, `d.tones(n, from)`, `d.motif(won, vol, { at })`, `d.swell(v, seconds)` (the crowd), `d.dip(level, seconds)` (the music makes room).
- `motor`: loops driven by `s`: `speed` (1 is flat out), `pull` (how fast that is changing), `air drift jets flip holding`.
- `beds`: loops that never stop, `{ base, cheer, look }`. `idle`: something in the distance now and then, `{ name, every: [20, 60], vol: [0.04, 0.09], look }`. `look: 'day'` or `'night'` for one of them only.
- Give a cue more than one shape: pick between two or three combinations, let `e.power` change what plays and not only how loud, and let the chain, the swish or the distance be heard.

## Levels (the tool measures these)

| | LUFS |
|---|---|
| Music, medium heat | −20, `final` up to 2 more, the quietest part up to 4 less |
| Things that happen all the time: grab, bounce, bump, land | −26 to −18 |
| What you do: flip, shoot, zip | −18 to −14 |
| Big moments: basket, steal, block | −13 to −9 |
| Motor at a steady speed | −34 or less. It may rise to −26 while the speed is changing |
| The place itself | −38 to −33 |

Peaks stay under −2 dB. Bass and sub together carry at most 60% of the music: most people play on a phone, which has almost nothing under 200 Hz, so the bass line needs overtones up to 600 Hz and the tune sits between 400 and 2500 Hz. Leave 2 to 5 kHz fairly clear, that is where a net and a flip live.
