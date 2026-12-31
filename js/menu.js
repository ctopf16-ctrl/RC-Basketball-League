// Menus that fit on a phone without scrolling. How they look is in css/menu.css.

// The choices on a game's page: each is one tile that shows what is picked, and a tap goes on to the next. The buttons it goes through stay in the page, out of sight, and do the work.
export function tiles(root) {
  for (const opt of root.querySelectorAll('.opt')) {
    const pick = opt.querySelector('.pick'); if (!pick) continue; const word = opt.querySelector('span').textContent, tap = document.createElement('button'), on = (b) => b.getAttribute('aria-pressed') === 'true';
    tap.type = 'button'; tap.className = 'tap'; tap.innerHTML = '<small></small><b></b><i aria-hidden="true"></i>'; tap.firstChild.textContent = word; opt.prepend(tap);
    const all = () => [...pick.querySelectorAll('button')].filter((b) => !b.hidden);
    const draw = () => { const l = all(), now = l.find(on); if (!now) return; tap.children[1].textContent = now.textContent; tap.lastChild.innerHTML = l.map((b) => `<u${b === now ? ' class="on"' : ''}></u>`).join(''); tap.setAttribute('aria-label', `${word}: ${now.textContent}. Press to change`); };
    tap.addEventListener('click', () => { const l = all(); l[(l.findIndex(on) + 1) % l.length].click(); draw(); });
    new MutationObserver(draw).observe(pick, { subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'hidden'] }); draw();
  }
}

// Long text in pages: .pages holds one block that runs on in columns, and shows as many as fit. The arrows, a swipe or the arrow keys turn the page.
export function pager(main) {
  const box = main.querySelector('.pages'), run = box.firstElementChild, turn = document.createElement('span'); let at = 0, n = 1, from = null;
  turn.className = 'turn'; turn.innerHTML = '<button type="button" aria-label="Page before">‹</button><output></output><button type="button" aria-label="Next page">›</button>'; main.querySelector('.edge').append(turn); const [before, count, next] = turn.children;
  const draw = () => {
    const w = box.clientWidth; if (!w) { at = 0; return; } const step = w + (parseFloat(getComputedStyle(run).columnGap) || 0);
    n = Math.max(1, Math.ceil(run.scrollWidth / step - 0.02)); at = Math.min(at, n - 1); run.style.transform = `translateX(${-at * step}px)`; turn.hidden = n < 2; count.textContent = `${at + 1} of ${n}`; before.disabled = !at; next.disabled = at === n - 1;
    for (const b of run.querySelectorAll('button,a')) { const x = b.getBoundingClientRect().left - run.getBoundingClientRect().left - at * step; b.style.visibility = x < -1 || x >= w ? 'hidden' : ''; } // a controller only finds what you can see
  };
  const go = (d) => { const to = Math.min(n - 1, Math.max(0, at + d)); if (to !== at) { at = to; draw(); } };
  before.addEventListener('click', () => go(-1)); next.addEventListener('click', () => go(1));
  box.addEventListener('pointerdown', (e) => { from = { x: e.clientX, y: e.clientY }; }); box.addEventListener('pointerup', (e) => { const x = from ? e.clientX - from.x : 0; if (Math.abs(x) > 40 && Math.abs(x) > Math.abs(e.clientY - from.y)) go(x < 0 ? 1 : -1); from = null; });
  addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.code]; if (d && box.clientWidth) go(d); });
  new ResizeObserver(draw).observe(box); new MutationObserver(draw).observe(run, { subtree: true, childList: true }); document.fonts?.ready.then(draw); return draw;
}
