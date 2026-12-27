// strip: still to come, this is Rooftop's
import { song } from '../band.js';
import * as F from '../family.js';
import * as I from '../inst.js';
import { many } from '../draw.js';

export const loud = 0.34;
export const play = { keys: I.rhodes({ bark: 0.8, len: 0.7 }), bells: I.rhodes({ bell: 0.7 }), bass: I.upright(), gtr: I.guitar({ damp: 0.09, soft: 3000, keep: 0.08 }), pad: I.pad({ dark: 900 }), vibes: I.mallet({ ratios: [1, 4, 10], lens: [0.7, 0.2, 0.04], vols: [1, 0.2, 0.05], sec: 1.8, knock: 0.15 }) };
export const kit = { Kick: many(2, (k) => F.kick({ k, from: 120, to: 50 })), Snare: many(3, (k) => F.snare({ k, pitch: 178, len: 0.06, tone: 2200 })), Rim: () => F.block({ pitch: 700 }), Hat: many(4, (k) => F.hat({ k })), Open: () => F.hat({ len: 0.08 }), Shake: many(2, (k) => F.shaker({ k })) };

const hats = ['6.4.6.4.6.4.6.45|6.4.6.436.4.6.4.', '6.4.6.4.6.436.4.|6.456.4.6.4.6.4.'];
const golden = song({
  name: 'Golden Hour', key: 'F', bpm: 88, swing: 0.3, echo: { steps: 3, back: 0.3, top: 2600 },
  chords: { Fm9: [41, 56, 60, 63, 67], Bb13: [46, 56, 62, 67], EbM9: [39, 55, 58, 62, 65], AbM7: [44, 55, 60, 63], G7: [43, 53, 59, 63], Cm9: [36, 58, 62, 63, 67], DbM7: [37, 56, 60, 65], C7: [36, 52, 58, 61] },
  mix: {
    lead: { inst: 'vibes', vol: 0.34, pan: 0.2, wet: 0.3, echo: 0.3 }, gtr: { inst: 'gtr', vol: 0.3, pan: -0.35, wet: 0.2, human: 0.012, from: 0.35 }, keys: { inst: 'keys', vol: 0.17, pan: -0.1, wet: 0.15, trem: [2, 0.3], strum: 0.008 }, pad: { inst: 'pad', vol: 0.07, wet: 0.4, from: 0.5 }, bass: { inst: 'bass', vol: 0.75, range: [31, 47], mono: true },
    kick: { hit: 'Kick', vol: 0.6 }, snare: { hit: 'Snare', vol: 0.42, wet: 0.12, human: 0.012 }, rim: { hit: 'Rim', vol: 0.3, wet: 0.2 }, hat: { hit: 'Hat', vol: 0.2, pan: 0.25, choke: 'hat' }, open: { hit: 'Open', vol: 0.16, pan: 0.25, choke: 'hat', from: 0.4 }, shake: { hit: 'Shake', vol: 0.14, pan: -0.4, from: 0.6 },
  },
  parts: {
    A: { chords: 'Fm9 Bb13 EbM9 AbM7 Fm9 G7 Cm9 Cm9', play: {
      lead: ['0C5.3 3Eb5.1 4G5.6 12F5.2 14Eb5.2|0D5.6 8Bb4.4 12G4.4|2F4.2 4G4.2 6Bb4.2 8D5.6|0C5.10 12Bb4.2 14Ab4.2|0G4.3 3Ab4.1 4C5.6 12Eb5.4|0D5.4 4B4.4 8F5.6|0Eb5.3 3D5.1 4C5.4 8G4.8|', '2G5.2 4Eb5.2 6C5.6|0D5.3 3F5.1 4D5.4 10Bb4.4|0G4.2 2Bb4.2 4D5.8|4C5.2 6Eb5.2 8G5.6|0F5.4 4Eb5.4 8C5.6|0D5.4 6B4.2 8G4.8|0Eb5.12|4G4.2 6Bb4.2 8C5.6'],
      keys: ['0*.5 10*.3|0*.3 6*.6', '3*.4 10*.4|0*.6 11*.3'], gtr: '4v3.2 7v4.2 12v2.2|4v3.2 10v4.3', pad: true, bass: ['0r.6 7r.1 8r.3 11f.1 12o.2 14a.2|0r.5 6f.2 8r.4 14a.2', '0r.4 6r.2 8f.4 12s.2 14a.2|0r.7 8r.2 10o.2 12f.2 14a.2'],
      kick: ['9......5..8.....|9.....5...8..4..', '9..4......8.....|9......5.38.....'], snare: '....8.......8...|....8..2....8..2', hat: hats, open: '..............5.|................', shake: '..5...5...5...5.' } },
    B: { chords: 'DbM7 EbM9 Cm9 Fm9 DbM7 C7 Fm9 Fm9', play: {
      gtr: { notes: '0F5.4 4Eb5.4 8C5.8|0D5.6 6Eb5.2 8F5.8|0G5.6 6Eb5.2 8D5.8|0C5.8 8Ab4.8|0F5.4 4G5.4 8Ab5.8|0G5.6 6E5.2 8Bb4.8|0C5.6 6Ab4.2 8G4.8|', from: 0, vol: 1.3 }, keys: '0*.3 3*.3 8*.6|0*.6 10*.4', pad: { notes: true, from: 0 }, bass: '0r.4 6r.2 8f.4 14a.2|0r.6 8o.2 10f.2 14a.2',
      kick: '9.....5...8.....|9..5......8..5..', snare: '....9.......9..2', hat: '6.5.6.5.6.5.6.5.', open: '................|......5.........', shake: { notes: '5.5.5.5.5.5.5.5.', from: 0 } } },
    C: { chords: 'Fm9 Fm9 DbM7 DbM7', play: { lead: '0C5.12|4Eb5.2 6F5.2 8G5.8|0F5.12|', keys: '0*.14', bass: '0r.12 14a.2', rim: '....7.......7...', hat: '6...4...6...4...', kick: '9.........6.....' } },
    final: { chords: 'Fm9 Bb13 EbM9 C7', play: { lead: ['0C5.2 2Eb5.2 4G5.2 6F5.2 8Eb5.4 12G5.4|0F5.4 4D5.4 8Bb4.4 12D5.4|0G5.2 2F5.2 4Eb5.2 6D5.2 8Bb4.8|0E5.4 4G5.4 8Bb5.8'], keys: '0*.2 3*.2 6*.2 10*.2 12*.3', gtr: '2v3.1 4v4.2 7v3.1 10v4.2 14v3.2', pad: true, bass: '0r.2 3r.1 4r.2 6o.2 8r.2 11f.1 12o.2 14a.2', kick: '9.....5.9.5.....|9..5..5.9....5..', snare: '....9..3....9.33', hat: '7575757575757575', open: '......6.......6.', shake: '6.6.6.6.6.6.6.6.' } },
  },
  order: ['A', 'B', 'A', 'C', 'B', 'A'],
  fills: [{ snare: '....8.......8.56' }, { snare: '....8...3.4.7.65', kick: '9..5..9.........' }, { snare: '....8......4..8.' }],
});
export const songs = [golden];
