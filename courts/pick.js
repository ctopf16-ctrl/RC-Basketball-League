// The court picker, the same on every game's page and in the online lobby: a little map with the court's name, and a button on each side to go through them.
// from: a list of courts and how to draw one (roof.js or box.js). get: the id of the court picked now. set(id): somebody picked another one. Gives back a function that draws it again.
export function picker(box, from, get, set) {
  let { COURTS, sketch } = from;
  const step = (n, word, sign) => `<button type="button" value="${n}" aria-label="${word} court">${sign}</button>`;
  box.classList.add('court'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Court');
  box.innerHTML = step(-1, 'Previous', '‹') + '<span class="map" aria-hidden="true"></span><span class="what" aria-live="polite"><b></b><small></small></span>' + step(1, 'Next', '›');
  const map = box.querySelector('.map'), name = box.querySelector('b'), line = box.querySelector('small'), at = () => Math.max(0, COURTS.findIndex((c) => c.id === get())); let was = null;
  const draw = (other) => { if (other) ({ COURTS, sketch } = other); const c = COURTS[at()]; if (c === was) return; was = c; map.innerHTML = sketch(c); name.textContent = c.name; line.textContent = c.line; };
  box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || b.disabled) return; const n = COURTS.length; set(COURTS[(at() + +b.value + n) % n].id); draw(); });
  draw(); return draw;
}
