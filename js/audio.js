// All sound is synthesised here: no audio files.
let ctx, out, noise, motor, crowd, rush, on = true;
const now = () => ctx.currentTime;
export function wake() {
  if (!ctx) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ctx = new A(); out = ctx.createDynamicsCompressor(); const g = ctx.createGain(); g.gain.value = 0.7; out.connect(g).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, f, q) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(); return { b, g }; };
    crowd = loop('bandpass', 700, 0.5); rush = loop('bandpass', 1500, 0.8);
    const a = ctx.createOscillator(), b = ctx.createOscillator(), f = ctx.createBiquadFilter(), v = ctx.createGain(); a.type = 'sawtooth'; b.type = 'square'; f.type = 'lowpass'; f.frequency.value = 900; v.gain.value = 0; a.connect(f); b.connect(f); f.connect(v).connect(out); a.start(); b.start(); motor = { a, b, f, v };
  }
  if (ctx.state !== 'running' && on) ctx.resume().catch(() => {});
}
export function setSound(v) { on = v; if (ctx) v ? ctx.resume() : ctx.suspend(); }
const tone = (f, t, { type = 'sine', to = f, vol = 0.3, at = 0 } = {}) => { const o = ctx.createOscillator(), g = ctx.createGain(), s = now() + at; o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), s + t); g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(vol, s + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, s + t); o.connect(g).connect(out); o.start(s); o.stop(s + t + 0.02); };
const hiss = (f, t, { vol = 0.3, to = f, q = 1, type = 'bandpass', at = 0 } = {}) => { const n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), s = now() + at; n.buffer = noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, s); b.frequency.exponentialRampToValueAtTime(to, s + t); g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(0.0001, s + t); n.connect(b).connect(g).connect(out); n.start(s, Math.random()); n.stop(s + t); };

export function sound(e, me) {
  if (!ctx || !on || ctx.state !== 'running') return;
  const mine = e.car === me, d = e.car ? Math.hypot(e.car.p.x - me.p.x, e.car.p.z - me.p.z) : 0, near = mine ? 1 : Math.max(0.15, 1 - d / 45);
  switch (e.type) {
    case 'bounce': { const v = Math.min(0.5, e.power * 0.022); if (e.hit === 'rim') { tone(410, 0.5, { type: 'triangle', to: 380, vol: v }); tone(1130, 0.25, { vol: v * 0.4 }); } else if (e.hit === 'board') { tone(170, 0.2, { to: 110, vol: v }); hiss(900, 0.08, { vol: v }); } else { tone(118, 0.24, { to: 40, vol: Math.min(0.6, v * 1.6) }); tone(210, 0.07, { type: 'triangle', to: 90, vol: v * 0.6 }); hiss(320, 0.07, { vol: v * 0.6 }); } break; }
    case 'jump': tone(120, 0.3, { type: 'triangle', to: 480, vol: 0.32 * near }); hiss(500, 0.3, { to: 2400, vol: 0.3 * near }); break;
    case 'leap': tone(170, 0.26, { type: 'triangle', to: 620, vol: 0.28 * near }); hiss(700, 0.25, { to: 2800, vol: 0.28 * near }); break;
    case 'trick': hiss(700 + e.n * 300, 0.32, { to: 3000 + e.n * 600, vol: 0.35 * near, q: 0.8 }); tone(330 * (1 + e.n * 0.25), 0.2, { type: 'triangle', to: 700 + e.n * 200, vol: 0.2 * near }); break;
    case 'lob': tone(280, 0.35, { type: 'triangle', to: 760, vol: 0.24 * near }); hiss(900, 0.14, { to: 2200, vol: 0.18 * near }); break;
    case 'meet': tone(520, 0.1, { type: 'square', to: 900, vol: 0.12 * near }); hiss(1800, 0.09, { vol: 0.35 * near }); break;
    case 'slam': hiss(400, 0.36, { to: 3400, vol: 0.4 * near, q: 0.7 }); break;
    case 'basket': if (e.slam) { tone(74, 0.5, { to: 30, vol: 0.7 }); tone(300, 0.5, { type: 'square', to: 262, vol: 0.12 }); tone(905, 0.4, { type: 'triangle', to: 880, vol: 0.14 }); hiss(1200, 0.2, { to: 300, vol: 0.5 }); } hiss(5200, 0.34, { to: 1600, vol: 0.5, q: 0.7 }); [523, 659, 784, 1047].slice(0, e.pts > 2 ? 4 : 3).forEach((f, i) => tone(f * (e.team === me.team ? 1 : 0.75), 0.3, { type: 'triangle', vol: 0.2, at: 0.12 + i * 0.08 })); break;
    case 'shoot': hiss(600, 0.3, { to: 2600, vol: 0.3 * near }); tone(180, 0.16, { type: 'square', to: 420, vol: 0.1 * near }); break;
    case 'fake': tone(260, 0.12, { type: 'triangle', to: 130, vol: 0.18 * near }); hiss(900, 0.1, { to: 400, vol: 0.12 * near }); break;
    case 'pass': case 'throw': hiss(500, 0.2, { to: 1500, vol: 0.22 * near }); break;
    case 'flip': if (e.shot) break; hiss(500 + e.chain * 180, 0.36, { to: 2300 + e.chain * 500, vol: 0.4 * near, q: 0.8 }); tone(150 + e.chain * 45, 0.26, { type: 'triangle', to: 420 + e.chain * 110, vol: 0.2 * near }); break;
    case 'bat': tone(210, 0.18, { to: 80, vol: 0.45 * near }); hiss(1400, 0.1, { vol: 0.35 * near }); break;
    case 'pop': tone(260, 0.22, { type: 'triangle', to: 620, vol: 0.25 * near }); hiss(900, 0.1, { to: 2200, vol: 0.18 * near }); break;
    case 'smack': tone(170, 0.16, { to: 60, vol: 0.5 * near }); hiss(1800, 0.09, { vol: 0.4 * near }); break;
    case 'thru': hiss(4200, 0.4, { to: 900, vol: 0.4 * near, q: 0.7 }); break;
    case 'grab': tone(300, 0.09, { type: 'square', to: 520, vol: 0.09 * near }); break;
    case 'steal': tone(130, 0.22, { to: 55, vol: 0.5 * near }); hiss(1500, 0.14, { vol: 0.4 * near }); [440, 660, 990].forEach((f, i) => tone(e.car === me ? f : f * 0.5, 0.12, { type: 'square', vol: 0.1 * near, at: 0.05 + i * 0.05 })); break;
    case 'block': tone(120, 0.3, { to: 50, vol: 0.5 }); hiss(1300, 0.16, { vol: 0.4 }); break;
    case 'bump': tone(130, 0.12, { to: 70, vol: Math.min(0.4, e.power * 0.025) }); hiss(2200, 0.07, { vol: Math.min(0.3, e.power * 0.018) }); break;
    case 'wreck': tone(95, 0.45, { type: 'sawtooth', to: 32, vol: 0.4 * near }); hiss(700, 0.5, { to: 150, vol: 0.5 * near }); break;
    case 'count': tone(440, 0.16, { type: 'square', vol: 0.12 }); break;
    case 'go': tone(880, 0.4, { type: 'square', vol: 0.13 }); break;
    case 'tick': tone(1200, 0.06, { type: 'square', vol: 0.09 }); break;
    case 'buzzer': case 'over': tone(196, 0.9, { type: 'sawtooth', to: 190, vol: 0.25 }); tone(233, 0.9, { type: 'sawtooth', to: 228, vol: 0.2 }); break;
  }
}
export function hum(me, cheer, active) {
  if (!ctx) return; const t = now(), s = Math.abs(me.speed), f = 70 + s * 8 + (me.flip.t < 0.5 && !me.flip.shot ? 70 : 0);
  motor.a.frequency.setTargetAtTime(f, t, 0.05); motor.b.frequency.setTargetAtTime(f * 1.51, t, 0.05); motor.f.frequency.setTargetAtTime(400 + s * 40, t, 0.08);
  motor.v.gain.setTargetAtTime(active ? 0.018 + s * 0.0008 : 0, t, 0.08); rush.g.gain.setTargetAtTime(active ? Math.max(0, Math.min(1, (s - 30) / 14)) * 0.15 : 0, t, 0.05); crowd.g.gain.setTargetAtTime(active ? 0.035 + cheer * 0.3 : 0.012, t, 0.15);
}
