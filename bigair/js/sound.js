// Low, dry and percussive. All made here, no audio files.
let ctx, out, noise, jet, hush, on = true;
export function wake() {
  if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); out = ctx.createDynamicsCompressor(); out.connect(ctx.destination); noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (f, q) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(); return g; }; jet = loop(420, 0.7); hush = loop(900, 0.4); }
  if (on && ctx.state !== 'running') ctx.resume().catch(() => {});
}
export const setSound = (v) => { on = v; if (ctx) v ? ctx.resume() : ctx.suspend(); };
const tone = (f, to, t, vol, type = 'sine', at = 0) => { const o = ctx.createOscillator(), g = ctx.createGain(), s = ctx.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(to, s + t); g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(0.0001, s + t); o.connect(g).connect(out); o.start(s); o.stop(s + t); };
const clap = (f, t, vol, at = 0) => { const n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), s = ctx.currentTime + at; n.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(0.0001, s + t); n.connect(b).connect(g).connect(out); n.start(s, Math.random() * 0.5); n.stop(s + t); };
export function sound(e) {
  if (!ctx || !on || ctx.state !== 'running') return;
  switch (e.type) {
    case 'hit': { const v = Math.min(0.9, 0.15 + e.power * 0.018); tone(118, 38, 0.24, v); clap(700, 0.05, v * 0.6); if (e.on) { tone(392, 392, 0.12, 0.13, 'triangle', 0.05); tone(587, 587, 0.2, 0.13, 'triangle', 0.13); } break; }
    case 'bounce': { const v = Math.min(0.5, e.power * 0.014); if (e.hit === 'rim') { tone(330, 318, 0.4, v, 'triangle'); tone(871, 850, 0.2, v * 0.4); } else if (e.hit === 'net') clap(2600, 0.15, 0.2); else tone(86, 40, 0.2, v * 1.4); break; }
    case 'jump': tone(150, 330, 0.12, 0.14, 'triangle'); break; case 'flip': clap(1200, 0.16, 0.3); tone(220, 90, 0.18, 0.18, 'triangle'); break;
    case 'pop': tone(110, 420, 0.16, 0.3, 'triangle'); break;
    case 'land': tone(70, 40, 0.1, Math.min(0.4, e.power * 0.012)); break; case 'bump': case 'wreck': clap(420, 0.1, 0.4); tone(95, 50, 0.12, 0.3); break;
    case 'basket': clap(3400, 0.3, 0.5); [196, 247, 294, 392].forEach((f, i) => { tone(f, f, 0.34, 0.2, 'sawtooth', 0.1 + i * 0.09); }); for (let i = 0; i < 9; i++) clap(1500, 0.05, 0.25, 0.5 + i * 0.14); break;
    case 'count': tone(196, 196, 0.12, 0.25, 'square'); break; case 'go': tone(392, 392, 0.35, 0.22, 'square'); break; case 'tick': clap(2000, 0.04, 0.3); break; case 'buzzer': case 'over': tone(147, 145, 0.8, 0.3, 'sawtooth'); break;
  }
}
export function hum(jets, cheer, live) { if (!ctx) return; const t = ctx.currentTime; jet.gain.setTargetAtTime(live && jets ? 0.3 : 0, t, 0.04); hush.gain.setTargetAtTime(live ? 0.02 + cheer * 0.16 : 0, t, 0.2); }
