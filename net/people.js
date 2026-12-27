// Who is who in an online match: names over the cars, and watching when you have no car yourself.
// Every game uses it the same way: start() with the match, draw() after each picture.
const CSS = `#names{position:fixed;inset:0;overflow:hidden;pointer-events:none}
#names b{position:absolute;left:0;top:0;padding:1px 8px 2px;border-radius:4px;background:var(--c);color:#10131f;font:600 15px/1.2 Barlow,sans-serif;white-space:nowrap;will-change:transform}
#names b.off{opacity:.55}
#watching{position:absolute;left:50%;bottom:calc(14px + var(--B,0px));transform:translateX(-50%);min-height:44px;padding:8px 18px;border-radius:6px;border:0;background:#0d0f1fcc;color:#fff;font:600 18px/1.2 Barlow,sans-serif;pointer-events:auto;cursor:pointer;white-space:nowrap;z-index:2}
[data-watch] :is(#pads,#stick,#act,#twin){display:none!important}
@media(max-height:480px){#names b{font-size:13px}}`;

export const cleanName = (s) => String(s ?? '').replace(/[^\p{L}\p{N} .'’-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 10).trim();

export class People {
  constructor(hud, change) { // change(car): you are watching somebody else now
    const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
    this.box = document.createElement('div'); this.box.id = 'names'; this.box.setAttribute('aria-hidden', 'true'); hud.before(this.box);
    this.button = document.createElement('button'); this.button.id = 'watching'; this.button.type = 'button'; this.button.hidden = true; hud.append(this.button);
    this.button.addEventListener('click', () => { this.next(); this.button.blur(); }); this.change = change; this.names = {}; this.tags = []; this.watch = false;
  }
  // o: { me: your car or null, people: [car numbers], names: { car: name } }. colours: one per team. Returns the car to follow
  start(m, o, colours) {
    this.stop(); this.names = o.names || {}; this.people = o.people; this.watch = o.me === null; this.m = m; this.at = this.watch ? o.people[0] ?? 0 : o.me;
    if (this.watch) { document.body.dataset.watch = ''; this.button.hidden = false; this.label(); }
    this.tags = o.people.filter((c) => c !== o.me && this.names[c]).map((c) => { const e = document.createElement('b'); e.textContent = this.names[c]; e.style.setProperty('--c', colours[m.cars[c].team]); this.box.append(e); return { c, e }; });
    return this.at;
  }
  stop() { this.box.replaceChildren(); this.tags = []; this.names = {}; this.watch = false; this.button.hidden = true; delete document.body.dataset.watch; }
  label() { this.button.textContent = `Watching ${this.names[this.at] || 'the computer'}${this.m.cars.length > 1 ? ' · tap to switch' : ''}`; }
  next() { if (!this.watch) return; this.at = (this.at + 1) % this.m.cars.length; this.label(); this.change(this.at); }
  name(c) { return this.names[c.id]; }
  mates() { // the line under "You are Volts"
    const t = this.m.cars[this.at].team, l = this.people.filter((c) => c !== this.at && this.m.cars[c].team === t).map((c) => this.names[c]); return l.length ? 'with ' + l.join(' and ') : '';
  }
  // stage: anything with a camera and cars[i].root. over: how high above the car the name sits
  draw(m, stage, over, shown = true) {
    this.box.hidden = !shown; if (!shown) return; const w = innerWidth, h = innerHeight;
    for (const { c, e } of this.tags) {
      const r = stage.cars[c]?.root.position; if (!r) continue; const p = r.clone(); p.y += over + (m.ball.holder === m.cars[c] ? 2.6 : 0); p.project(stage.camera);
      const on = p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1; e.hidden = !on; if (on) e.style.transform = `translate(${((p.x + 1) / 2 * w).toFixed(1)}px,${((1 - p.y) / 2 * h).toFixed(1)}px) translate(-50%,-100%)`;
      e.classList.toggle('off', !!m.cars[c].bot); // the computer is driving for them
    }
  }
}
