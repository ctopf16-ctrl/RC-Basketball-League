// Card, clicks and string, all synthesised.
let ctx, out, noise, on = true;
export function wake() { if (!on) return; if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); out = ctx.createGain(); out.gain.value = 0.6; const k = ctx.createDynamicsCompressor(); out.connect(k).connect(ctx.destination); noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } if (ctx.state !== 'running') ctx.resume().catch(() => {}); }
export function setSound(v) { on = v; if (ctx) v ? ctx.resume() : ctx.suspend(); else if (v) wake(); }
const tone = (f, to, t, vol, type = 'triangle', at = 0) => { const o = ctx.createOscillator(), g = ctx.createGain(), s = ctx.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(to, s + t); g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(0.0001, s + t); o.connect(g).connect(out); o.start(s); o.stop(s + t); };
const puff = (f, to, t, vol, q = 1, at = 0) => { const n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), s = ctx.currentTime + at; n.buffer = noise; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, s); b.frequency.exponentialRampToValueAtTime(to, s + t); g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(0.0001, s + t); n.connect(b).connect(g).connect(out); n.start(s, Math.random() * 0.5); n.stop(s + t); };
export function sound(e, me) {
  if (!ctx || !on || ctx.state !== 'running') return; const n = !e.car || e.car === me ? 1 : 0.35;
  switch (e.type) {
    case 'click': puff(2600 + e.w * 1800, 2400, 0.025, 0.5 * n, 6); tone(300 + e.w * 500, 260, 0.03, 0.1 * n, 'square'); break;
    case 'launch': for (let i = 0; i < 9; i++) puff(3400 - i * 220, 2600 - i * 150, 0.03, 0.28 * n * (1 - i / 11), 5, i * (0.018 + i * 0.004)); puff(500, 1400, 0.25, 0.25 * n); break;
    case 'shoot': tone(150, 420, 0.16, 0.35 * n); puff(900, 2600, 0.14, 0.3 * n); break; case 'snap': tone(520, 190, 0.09, 0.22 * n, 'square'); break; case 'pass': tone(240, 420, 0.1, 0.2); break;
    case 'swat': case 'steal': puff(700, 240, 0.16, 0.7); tone(190, 80, 0.16, 0.4); break;
    case 'bounce': { const v = Math.min(0.6, e.power * 0.02); if (e.hit === 'rim') { tone(880, 860, 0.3, v * 0.5); tone(1330, 1300, 0.2, v * 0.3); } else { tone(e.hit === 'floor' ? 125 : 190, 60, 0.13, v, 'sine'); puff(380, 200, 0.07, v); } break; }
    case 'bump': puff(320, 130, 0.12, Math.min(0.7, e.power * 0.025)); break; case 'topple': puff(500, 110, 0.4, 0.7); tone(170, 55, 0.25, 0.3); break; case 'jump': puff(500, 1500, 0.3, 0.25 * n); break; case 'land': puff(300, 120, 0.12, 0.5 * n); break; case 'grab': tone(330, 500, 0.07, 0.18 * n); break;
    case 'basket': puff(3000, 800, 0.4, 0.5, 0.7); [392, 494, 587, 784].slice(0, e.pts + 1).forEach((f, i) => { tone(f * (e.team ? 0.75 : 1), f * (e.team ? 0.74 : 1), 0.35, 0.28, 'sine', 0.1 + i * 0.09); tone(f * 4, f * 4, 0.08, 0.05, 'sine', 0.1 + i * 0.09); }); break;
    case 'count': tone(620, 600, 0.07, 0.25, 'square'); break; case 'go': tone(930, 930, 0.25, 0.25, 'square'); break; case 'tick': puff(3000, 2900, 0.03, 0.5, 8); break; case 'buzzer': case 'over': for (let i = 0; i < 14; i++) tone(1500, 1450, 0.05, 0.16, 'sine', i * 0.055); break;
  }
}
