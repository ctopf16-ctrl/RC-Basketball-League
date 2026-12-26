// The poster. Flat shapes only: circles, bars and parallel stripes.
import { COURT, CAR, BALL, HOOP, TEAMS, INK, FIELD, AMBER, WHITE } from './config.js';
import { clamp, hoopX } from './sim.js';
const { PI, sin, cos, abs, min, max, hypot, atan2, exp, sqrt } = Math, TAU = PI * 2;
const mix = (a, b, t) => a + (b - a) * t, ease = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3;
const PALE = '#ffe08a';

export class Poster {
  constructor(el, coarse) { this.el = el; this.g = el.getContext('2d', { alpha: false }); this.cap = coarse ? 1.75 : 2; this.t = 0; this.cam = { x: 0, y: 22, w: 100 }; this.reset(); this.resize(); }
  reset(m) { this.trails = m ? m.cars.map(() => []) : []; this.band = []; this.marks = []; this.flood = null; this.shake = 0; this.cheer = 0; this.net = [0, 0]; this.roll = [0, 1].map(() => ({ now: 0, old: 0, t: 1 })); this.looks = m ? m.cars.map(c => ({ m: c.m, spin: 0 })) : []; this.fresh = true; this.dots = null; this.lit = [0, 0]; this.said = 0; }
  resize() { const d = min(devicePixelRatio || 1, this.cap); this.W = innerWidth; this.H = innerHeight; this.el.width = this.W * d; this.el.height = this.H * d; this.d = d; }
  event(e) {
    if (e.type === 'hit') { this.marks.push({ x: e.x, y: e.y, t: 0, p: e.power, c: e.flip ? WHITE : INK }); if (e.hard) this.shake = max(this.shake, min(0.8, e.power / 60)); }
    if (e.type === 'basket') { this.flood = { x: e.x, y: e.y, team: e.team, t: 0 }; this.net[e.team] = 1; this.cheer = 1; }
    if (e.type === 'bounce' && (e.hit === 'net' || e.hit === 'rim')) this.net[e.x > 0 ? 0 : 1] = max(this.net[e.x > 0 ? 0 : 1], 0.4);
    if (e.type === 'pop') this.marks.push({ x: e.x, y: e.y, t: 0, p: 30, c: WHITE });
    if (e.type === 'block' || e.type === 'overtime' || e.type === 'over') this.cheer = 1;
  }
  circle(x, y, r, c) { const g = this.g; g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  ring(x, y, r, w, c, a = 0, b = TAU) { const g = this.g; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); }
  poly(c, ...p) { const g = this.g; g.fillStyle = c; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.fill(); }

  // One stripe of a ribbon: follows the path at a sideways offset and narrows with age.
  stripe(tr, off, width, life, colour, tight = 1) {
    if (tr.length < 3) return; const g = this.g, L = [], R = [];
    for (let i = 0; i < tr.length; i++) { const p = tr[i], q = tr[min(tr.length - 1, i + 1)], o = tr[max(0, i - 1)], dx = q.x - o.x, dy = q.y - o.y, l = hypot(dx, dy); if (l < 1e-3) continue; const k = max(0, 1 - p.age / life), nx = -dy / l, ny = dx / l, c = off * p.b * tight * (0.35 + 0.65 * k), h = width / 2 * sqrt(k) * (0.45 + 0.55 * p.b); L.push(p.x + nx * (c + h), p.y + ny * (c + h)); R.push([p.x + nx * (c - h), p.y + ny * (c - h)]); }
    g.fillStyle = colour; g.beginPath(); for (let i = 0; i < L.length; i += 2) g.lineTo(L[i], L[i + 1]); for (let i = R.length - 1; i >= 0; i--) g.lineTo(R[i][0], R[i][1]); g.fill();
  }

  car(x, y, a, look, team, o = {}) {
    const g = this.g, col = TEAMS[team].css, sq = o.squash || 0; g.save(); g.translate(x, y); g.rotate(a); g.scale(1 + sq * 0.4, look.m * (1 - sq * 0.8)); const y0 = -0.14;
    if (o.jets) { const f = 2.2 + (this.t * 31 % 1) * 1.6; this.poly(WHITE, -2.3, 0.75, -2.5 - f, 0.2, -2.3, -0.3); this.poly(INK, -2.3, 0.5, -2.4 - f * 0.5, 0.2, -2.3, -0.05); }
    this.poly(INK, -2.95, 1.75, -1.7, 1.45, -1.75, 1.1, -2.95, 1.35); this.poly(INK, -2.3, 0.6, -1.9, 0.6, -2.1, 1.5, -2.45, 1.55); // wing
    this.poly(col, -2.6, -0.35, -2.55, 0.85, -1.35, 1.05, -0.75, 1.85, 0.55, 1.85, 1.3, 1, 2.75, 0.62, 2.95, -0.1, 2.6, -0.45);
    this.poly(WHITE, -0.95, 1.05, -0.55, 1.55, 0.4, 1.55, 0.9, 1.02); this.poly(col, -0.18, 1, 0.02, 1, 0.02, 1.6, -0.18, 1.6);
    this.poly(WHITE, -2.55, 0.42, -2.5, 0.7, 2.6, 0.42, 2.72, 0.16);
    for (const s of [-1.65, 1.65]) { const wy = y0 - sq * 0.3; this.circle(s, wy, 1, INK); const w = look.spin * look.m; g.fillStyle = WHITE; g.beginPath(); g.moveTo(s, wy); g.arc(s, wy, 0.72, w, w + 0.95); g.fill(); g.beginPath(); g.moveTo(s, wy); g.arc(s, wy, 0.72, w + PI, w + PI + 0.95); g.fill(); this.circle(s, wy, 0.24, col); }
    g.restore();
  }
  ball(x, y, a, sq = 0, sx = 0, sy = 1, r = BALL.radius) {
    const g = this.g; g.save(); g.translate(x, y); const k = atan2(sy, sx); g.rotate(k); g.scale(1 - sq, 1 + sq * 0.7); g.rotate(a - k); this.circle(0, 0, r, INK);
    g.save(); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.clip(); g.fillStyle = WHITE; const w = r * 0.13; g.fillRect(-r, -w / 2, r * 2, w); g.fillRect(-w / 2, -r, w, r * 2); this.ring(-r * 1.32, 0, r * 0.92, w, WHITE); this.ring(r * 1.32, 0, r * 0.92, w, WHITE); g.restore(); g.restore();
  }

  digits(m, colour) { // the score is the backdrop
    const g = this.g, { W, H } = this, tall = H > W; g.save(); g.setTransform(this.d, 0, 0, this.d, 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle';
    const top = max(0, this.sy(COURT.height)), bot = this.sy(0), h = bot - top; g.beginPath(); g.rect(0, max(0, top), W, bot - max(0, top)); g.clip();
    for (const i of m.practice ? [0] : [0, 1]) { const r = this.roll[i], big = max(...this.roll.map(q => String(max(q.now, q.old)).length)), s = min(h * 1.12, W * (m.practice ? 0.95 : 0.5) / (0.47 * big)), x = m.practice ? W / 2 : W * (i ? 0.735 : 0.255), y = top + h * 0.53, k = ease(r.t); g.font = `italic 800 ${s}px Barlow`; g.fillStyle = colour; if (k < 1) g.fillText(r.old, x, y - k * h * 1.1); g.fillText(r.now, x, y + (1 - k) * h * 1.1); }
    g.restore();
  }
  sx(x) { return (x - this.cam.x) * this.k + this.W / 2; }
  sy(y) { return this.H / 2 - (y - this.cam.y) * this.k; }

  frame(m, me, dt, calm) { // camera: keep car, ball and a nearby ring in view
    const { W, H, cam } = this, asp = W / H, b = m.ball.p, tall = asp < 1; let x, y, w;
    if (tall) { w = clamp(abs(me.p.x - b.x) * 0.9 + 26, 46, 60); const room = w / 2 - 6; x = clamp(mix(me.p.x, b.x, 0.42), me.p.x - room, me.p.x + room); x = clamp(x, -COURT.halfL - 2 + w / 2, COURT.halfL + 2 - w / 2); const k = W / w, gap = max(0, H - 330 - COURT.height * k); y = (H / 2 - 262 - gap * 0.35) / k; } // the thumbs get the bottom of the screen
    else { const xs = [me.p.x, b.x], ys = [me.p.y, b.y, 0]; for (const s of [-1, 1]) if (abs(b.x - s * HOOP.x) < 26 || abs(me.p.x - s * HOOP.x) < 10) { xs.push(s * (HOOP.x + 5)); ys.push(HOOP.y + 7); }
      const lo = min(...xs) - 10, hi = max(...xs) + 10, top = max(...ys) + 6, need = max(hi - lo, (top + 7) * asp); w = clamp(need, 66, max(98, 0)); const h = w / asp; x = clamp((lo + hi) / 2, -48.5 + w / 2, 48.5 - w / 2); y = -6.5 + h / 2; if (h < top + 7) y = max(y, top - h / 2); y = min(y, COURT.height + 2.5 - h / 2 > -6.5 + h / 2 ? COURT.height + 2.5 - h / 2 : 1e9); }
    const f = this.fresh ? 1 : 1 - exp(-dt * 3.4), fw = this.fresh ? 1 : 1 - exp(-dt * (w > cam.w ? 4 : 1.3)); cam.x += (x - cam.x) * f; cam.y += (y - cam.y) * f; cam.w += (w - cam.w) * fw; this.fresh = false; this.k = W / cam.w;
  }

  draw(m, alpha, dt, { calm = false, hold = false, next = null } = {}) {
    const g = this.g, { W, H, d } = this, me = m.cars[0]; this.t += dt; this.frame(m, me, dt, calm); const k = this.k, sdt = hold ? 0 : dt, tight = calm ? 1 : 1 - 0.45 * m.hang;
    this.cheer = max(0, this.cheer - dt * 0.4); this.shake = max(0, this.shake - dt * 2.4); this.net = this.net.map(n => n * exp(-2.6 * dt));
    m.score.forEach((s, i) => { const r = this.roll[i]; if (s !== r.now) Object.assign(r, { old: r.now, now: s, t: 0 }); r.t += dt / (calm ? 0.01 : 0.7); });
    const jx = calm ? 0 : (Math.random() - 0.5) * this.shake * 14, jy = calm ? 0 : (Math.random() - 0.5) * this.shake * 14;
    g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = INK; g.fillRect(0, 0, W, H);
    const world = () => g.setTransform(d * k, 0, 0, -d * k, d * (this.sx(0) + jx), d * (this.sy(0) + jy)); world();
    this.shell();
    // the field, cut to the shape of the court
    const { halfL: L, height: T, corner: C } = COURT; g.save(); g.beginPath(); g.roundRect(-L, 0, 2 * L, T, C); g.clip(); g.fillStyle = FIELD; g.fillRect(-L, 0, 2 * L, T);
    const rings = (hot) => { for (const s of [-1, 1]) { const c = hot ? 'rgba(255,253,245,.28)' : '#ffd255', own = TEAMS[s > 0 ? 1 : 0].css, x = s * HOOP.x; for (let i = 0; i < 4; i++) this.ring(x, HOOP.y, 15.5 + i * 3.4, 1.7, hot ? c : i === 0 ? own : i === 1 ? WHITE : c); } };
    let floodCol = null; const F = this.flood;
    if (F) { F.t += dt; const far = 100, a = calm ? 1 : 0; if (F.t > 2.3) this.flood = null; const col = TEAMS[F.team].css; floodCol = F.t > (calm ? 0 : 0.22) && F.t < 1.75 ? 1 : 0;
      rings(false); if (!floodCol) this.digits(m, AMBER); world();
      const waves = [[0, col], [0.07, WHITE], [0.13, col], [0.2, PALE], [0.25, col], [0.34, WHITE], [0.38, col]]; for (const [at, c] of waves) if (F.t > at) this.circle(F.x, F.y, calm ? far : far * ease((F.t - at) / 0.75) ** 1.5, c);
      if (floodCol) { this.digits(m, 'rgba(255,253,245,.3)'); world(); }
      for (const [at, c] of [[1.45, WHITE], [1.53, FIELD]]) if (F.t > at) this.circle(F.x, F.y, calm ? far : far * ease((F.t - at) / 0.7) ** 1.5, c);
      if (F.t > 1.75) { this.digits(m, AMBER); world(); if (F.t > 2) rings(false); }
    } else { rings(false); this.digits(m, AMBER); world(); }
    g.fillStyle = WHITE; g.fillRect(-0.18, 0, 0.36, 5); for (let y = 7; y < T; y += 4) g.fillRect(-0.18, y, 0.36, 2);

    // ribbons
    m.cars.forEach((c, i) => { const tr = this.trails[i], l = this.looks[i]; for (const p of tr) p.age += sdt; while (tr.length && tr[0].age > 1.15) tr.shift(); const x = mix(c.prev.x, c.p.x, alpha), y = mix(c.prev.y, c.p.y, alpha), sp = hypot(c.v.x, c.v.y), last = tr[tr.length - 1]; if (last && hypot(last.x - x, last.y - y) > 9) tr.length = 0; if (!last || hypot(last.x - x, last.y - y) > 0.35) tr.push({ x, y, age: 0, b: 0.3 + 0.7 * abs(cos(c.a - atan2(c.v.y, c.v.x))) * min(1, sp / 16) });
      const col = TEAMS[c.team].css; this.stripe(tr, 0.84, 0.86, 1.1, col, tight); this.stripe(tr, 0, 0.86, 1.1, WHITE, tight); this.stripe(tr, -0.84, 0.86, 1.1, INK, tight); l.m += (c.m - l.m) * min(1, dt * 18); l.spin -= (c.grounded ? c.s * c.m : c.s * 0.5 + (c.jetting ? 20 : 0)) * sdt * 0.9; });
    const b = m.ball, bx = mix(b.prev.x, b.p.x, alpha), by = mix(b.prev.y, b.p.y, alpha), B = this.band; for (const p of B) p.age += sdt; while (B.length && B[0].age > 1.7) B.shift(); const bl = B[B.length - 1]; if (bl && hypot(bl.x - bx, bl.y - by) > 9) B.length = 0; if (!bl || hypot(bl.x - bx, bl.y - by) > 0.3) B.push({ x: bx, y: by, age: 0, b: 1 });
    this.stripe(B, 0, 2.6 * tight, 1.6, INK); this.stripe(B, 0, 1.5 * tight, 1.6, WHITE);

    // hoops: board and net behind the ball, ring in front
    [0, 1].forEach((t) => { const x = hoopX(t), s = t ? -1 : 1, n = this.net[t], sway = sin(this.t * 13) * n * 1.3; g.fillStyle = INK; g.fillRect(x + s * (HOOP.board + 4), HOOP.y + 1.6, s * 14, 1.1); g.fillRect(x + s * HOOP.board - 0.34, HOOP.y + HOOP.low - 0.3, 0.68, HOOP.high - HOOP.low + 0.6); g.fillRect(x + s * HOOP.board, HOOP.y + 1.6, s * 5, 1.1); this.poly(INK, x + s * HOOP.board, HOOP.y - 0.3, x + s * (HOOP.board + 5), HOOP.y + 1.8, x + s * HOOP.board, HOOP.y + 1.8);
      for (let i = 0; i < 6; i++) { const u = (i / 5 - 0.5) * 2, w = 0.21, x0 = x + u * (HOOP.half - 0.35), x1 = x + u * (HOOP.half * (0.56 + n * 0.25)) + sway, y1 = HOOP.y - HOOP.net - n * 1.6; this.poly(WHITE, x0 - w, HOOP.y, x0 + w, HOOP.y, x1 + w, y1, x1 - w, y1); } });
    this.target(m, dt, calm); this.aim(next, dt);
    this.ball(bx, by, b.a, b.squash, b.sx, b.sy);
    [0, 1].forEach((t) => { const x = hoopX(t), col = TEAMS[1 - t].css; g.fillStyle = col; g.fillRect(x - HOOP.half, HOOP.y - 0.36, HOOP.half * 2 + 0, 0.72); this.circle(x - HOOP.half, HOOP.y, 0.62, INK); this.circle(x + HOOP.half, HOOP.y, 0.62, INK); });
    g.restore(); world();
    m.cars.map((c, i) => [c, i]).reverse().forEach(([c, i]) => this.car(mix(c.prev.x, c.p.x, alpha), mix(c.prev.y, c.p.y, alpha), mix(c.prev.a, c.a, abs(c.a - c.prev.a) > 2 ? 1 : alpha), this.looks[i], c.team, { jets: c.jetting, squash: c.squash }));
    if (!m.menu) { const y = me.p.y + 3.3 + sin(this.t * 5) * 0.15; this.poly(INK, me.p.x - 0.95, y + 1.3, me.p.x + 0.95, y + 1.3, me.p.x, y); }
    // where bodies met: a flat burst of bars
    this.marks = this.marks.filter(q => (q.t += dt / 0.34) < 1); for (const q of this.marks) { const r = ease(q.t) * (2.5 + q.p * 0.13), n = 10; for (let i = 0; i < n; i++) { g.save(); g.translate(q.x, q.y); g.rotate(i / n * TAU + 0.3); g.fillStyle = i % 2 ? WHITE : q.c; const l = r * (1 - q.t) + 0.1; g.fillRect(r, -0.24 * (1 - q.t), l, 0.48 * (1 - q.t)); g.restore(); } }
    this.crowd(m); this.sign(m, me, dt, calm);
    // an arrow for a ball off the edge of the screen
    const X = this.sx(bx), Y = this.sy(by); if (X < -10 || X > W + 10 || Y < -10) { g.setTransform(d, 0, 0, d, 0, 0); const px = clamp(X, 34, W - 34), py = clamp(Y, 90, H - 60), a = atan2(Y - py, X - px); this.circle(px, py, 24, WHITE); g.save(); g.translate(px, py); g.rotate(a); this.poly(INK, 17, 0, -8, -13, -8, 13); g.restore(); }
  }
  shell() { // three stripes round the outside of the court
    const g = this.g, { halfL: L, height: T, corner: C } = COURT; g.save(); g.beginPath(); g.rect(-L - 9, 0, 2 * L + 18, T + 9); g.clip(); g.lineWidth = 1.15;
    [TEAMS[0].css, WHITE, TEAMS[1].css].forEach((c, i) => { const o = 1.5 + i * 1.75; g.strokeStyle = c; g.beginPath(); g.roundRect(-L - o, -20, 2 * L + 2 * o, T + 20 + o, C + o); g.stroke(); }); g.restore();
  }
  aim(next, dt) { // where the next hit will send the ball: small dark dots, or big white ones if it goes in
    if (next) this.dots = { ...next, age: 0 }; else if (this.dots && (this.dots.age += dt) > 0.14) this.dots = null;
    const q = this.dots; if (!q) return; q.pts.forEach((p, i) => { if (!i) return; const r = max(0.24, (q.good ? 0.82 : 0.46) * (1 - i * 0.012)); if (q.good) this.circle(p.x, p.y, r + 0.26, INK); this.circle(p.x, p.y, r, q.good ? WHITE : INK); });
  }
  target(m, dt, calm) { // rings close in on a hoop while a shot is on its way to it
    [0, 1].forEach((t) => { const on = m.phase === 'play' && m.ball.going === (t ? -1 : 1); this.lit[t] = clamp(this.lit[t] + (on ? dt * 9 : -dt * 5), 0, 1); const k = this.lit[t]; if (!k) return;
      const x = hoopX(t), u = calm ? 0.5 : 1 - this.t * 1.5 % 1; for (const [d, c] of [[0, INK], [0, WHITE]]) this.ring(x, HOOP.y, 6 + u * 5 + d, (c === INK ? 1.5 : 0.8) * k * (1.1 - u * 0.6), c); this.ring(x, HOOP.y, 6, 0.7 * k, TEAMS[t].css); });
  }
  sign(m, me, dt, calm) { // before the first ball: which hoop is yours, and which car
    const first = !m.practice && m.score[0] + m.score[1] === 0 && !m.overtime, show = first && m.phase === 'ready' || m.time < (m.practice ? 5 : 4); this.said = clamp(this.said + (show ? dt * 6 : -dt * 4), 0, 1); if (!this.said) return;
    const g = this.g, d = this.d, k = ease(this.said), big = clamp(this.W * 0.03, 20, 34), hop = calm ? 0 : abs(sin(this.t * 5)) * 7; g.save(); g.setTransform(d, 0, 0, d, 0, 0); g.font = `italic 800 ${big}px Barlow`; g.textBaseline = 'middle'; g.textAlign = 'center';
    const tag = (text, x, y, c, dir) => { const w = (g.measureText(text).width + big) * k, h = big * 1.5; g.fillStyle = c; g.fillRect(x - w / 2, y - h / 2, w, h); if (dir) this.poly(c, x + w / 2 - 1, y - h / 2, x + w / 2 + h * 0.55, y, x + w / 2 - 1, y + h / 2); else this.poly(c, x - h * 0.4, y + h / 2 - 1, x + h * 0.4, y + h / 2 - 1, x, y + h * 0.95); if (k > 0.9) { g.fillStyle = WHITE; g.fillText(text, x, y + 1); } };
    const X = this.sx(hoopX(0)), Y = this.sy(HOOP.y + 3.4) - big - hop, half = g.measureText('Score here').width / 2 + big; if (X < this.W - 20) tag('Score here', min(X, this.W - half), max(Y, 84), TEAMS[0].css); else tag('Score this way', this.W - half * 1.35 - 8 + hop, this.sy(HOOP.y), TEAMS[0].css, 1);
    if (m.phase === 'ready') tag('You', this.sx(me.p.x), this.sy(me.p.y + 3.4) - big, INK); g.restore();
  }
  crowd(m) { const { H, cam, k } = this, rows = min(H > this.W ? 4 : 6, Math.ceil((H / 2 / k - cam.y) / 2.6) + 1), x0 = cam.x - cam.w / 2, x1 = cam.x + cam.w / 2;
    for (let r = 0; r < rows; r++) for (let i = Math.floor(x0 / 3.4) - 1; i < x1 / 3.4 + 1; i++) { const x = (i + (r % 2) / 2) * 3.4, h = abs((i * 7 + r * 13) % 5), wave = max(0, sin(this.t * (2 + this.cheer * 5) - x * 0.14)) * (0.25 + this.cheer * 0.95), y = -3.6 - r * 2.6 + wave; if (y < cam.y - H / 2 / k - 2) continue; const g = this.g; g.fillStyle = h === 0 ? WHITE : h === 3 ? FIELD : TEAMS[x > 0 ? 1 : 0].css; g.beginPath(); g.arc(x, y, 1.3, 0, PI); g.fill(); } }

  menu(dt, calm) { // the poster on the wall
    const g = this.g, { W, H, d } = this, tall = H > W; this.t += dt; const t = calm ? 1 : ease(this.menuT = (this.menuT || 0) + dt * 0.9), q = calm ? 0 : this.t; g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = FIELD; g.fillRect(0, 0, W, H);
    const lead = document.querySelector('.lead').getBoundingClientRect().bottom || H * 0.4, foot = document.querySelector('.foot').getBoundingClientRect().top || H * 0.7, u = tall ? min(W * 0.9, (foot - lead) / 0.74) : min(W * 0.58, H * 1.02), cx = tall ? W * 0.56 : W - u * 0.6, cy = foot - (tall ? u * 0.06 : u * 0.1), w = u * 0.062, cols = [INK, WHITE, TEAMS[0].css, WHITE, TEAMS[1].css, AMBER], a0 = PI, a1 = PI + PI * (0.66 + 0.012 * sin(q * 1.3)) * t; // stripes that sweep up and over
    if (!tall) { g.fillStyle = AMBER; for (let i = 0; i < 5; i++) this.ring(cx, cy, u * 0.68 + i * w * 1.25, w * 0.6, AMBER, PI, TAU); }
    cols.forEach((c, i) => { const r = u * 0.47 - i * w, e = a1 - i * 0.03; this.ring(cx, cy, r, w + 0.6, c, a0, e); g.fillStyle = c; g.fillRect(cx - r - w / 2 - 0.3, cy - 1, w + 0.6, H); });
    const br = u * 0.13, ba = a1 + 0.16, R = u * 0.39; this.circle(cx, cy, u * 0.085, TEAMS[1].css); g.save(); this.ball(cx + cos(ba) * R, cy + sin(ba) * R, q * 1.1, 0, 0, 1, br); g.restore();
    const S = u * 0.044, ca = PI + 0.98 * t + 0.02 * sin(q * 1.7), CR = u * 0.5 + S * 1.05; g.save(); g.translate(cx + cos(ca) * CR, cy + sin(ca) * CR); g.scale(S, -S); this.looks[9] = this.looks[9] || { m: 1, spin: 0 }; this.looks[9].spin = -q * 5; this.car(0, 0, -(ca + PI / 2), this.looks[9], 0, { jets: true }); g.restore();
  }
}
