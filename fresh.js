// Starts a game with the newest files. The host lets browsers reuse saved copies for ten minutes,
// so an update could stay hidden, or arrive half old and half new. This checks every file first
// (unchanged ones cost almost nothing), then runs js/main.js. It also runs the loading screen, which looks like css/load.css says.

// loader.show({ name, line, type })  puts the loading screen up      loader.step(0.5)  how far along it is
// loader.done()                      the ball goes in and it leaves   loader.fail(why)  says what went wrong instead
// loader.over(what, f)               show it, do f (something that keeps the browser busy), and take it away
window.loader = (() => {
  const box = document.getElementById('load'), LEAST = 650; let since = 0, going = 0, k = 0; // LEAST: up for at least this long, so it never just flashes by (ms)
  if (!box) return { up: false, show() {}, step() {}, done() {}, hide() {}, fail() {}, over(o, f) { f(); } };
  const name = document.createElement('b'), line = document.createElement('p'), lane = document.createElement('div'), again = document.createElement('div'); name.textContent = box.dataset.name; line.textContent = box.dataset.line || ''; lane.className = 'lane'; again.className = 'again';
  lane.innerHTML = '<i class="bar"></i><i class="run"><i class="drop"><i class="ball" style="display:block"></i></i></i>'; again.innerHTML = '<button type="button">Try again</button>'; again.firstChild.addEventListener('click', () => location.reload());
  box.setAttribute('role', 'status'); box.replaceChildren(name, line, lane, again);
  const step = (v) => { k = Math.max(k, v); box.style.setProperty('--k', k); }, twice = (f) => requestAnimationFrame(() => requestAnimationFrame(f)); // twice: once this has been drawn
  const api = {
    get up() { return !box.hidden && !going; }, step,
    show(o = {}) { clearTimeout(going); going = 0; if (box.hidden || box.classList.contains('in')) { box.classList.remove('in', 'stuck'); k = 0; since = performance.now(); step(0.08); } if (o.name) { name.textContent = o.name; line.textContent = o.line || ''; box.dataset.type = o.type || ''; } box.hidden = false; },
    done() { if (box.hidden || going) return; step(1); going = setTimeout(() => { box.classList.add('in'); going = setTimeout(api.hide, 540); }, Math.max(260, LEAST - (performance.now() - since))); },
    hide() { clearTimeout(going); going = 0; box.hidden = true; box.classList.remove('in'); },
    fail(why) { if (box.classList.contains('stuck')) return; api.show(); line.textContent = why; box.classList.add('stuck'); },
    over(o, f) { api.show(o); step(0.7); twice(() => { f(); step(0.9); twice(api.done); }); },
  };
  if (!box.hidden) step(0.08); return api;
})();

(() => {
  const files = document.currentScript.dataset.files.split(' '), here = location.pathname, base = document.baseURI;
  const tile = (e) => ({ name: e.querySelector('b').textContent, line: e.querySelector('small')?.textContent, type: e.dataset.type });
  // buttons pressed before the game is ready wait for it, instead of doing nothing
  const early = new Set(), hold = (e) => { const b = e.target.closest?.('button'); if (b && !b.closest('#load')) { early.add(b); e.preventDefault(); if (b.dataset.open) loader.show(tile(b)); } };
  addEventListener('click', hold, true);
  // a game with a page of its own: its loading screen starts here and carries on over there
  addEventListener('click', (e) => { const a = e.target.closest?.('a.tile'); if (a && !e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.button) loader.show(tile(a)); });
  const run = () => { loader.step(0.75); return import(new URL('js/main.js', base)).then(() => { removeEventListener('click', hold, true); early.forEach((b) => b.click()); }, (e) => { console.error(e); removeEventListener('click', hold, true); loader.fail('That didn’t load. Check your connection and try again.'); }); };
  let n = 0; const check = (f) => fetch(f, { cache: 'no-cache' }).finally(() => loader.step(0.08 + 0.6 * ++n / (files.length + 1)));
  const page = check(location.href.split('#')[0]).then((r) => {
    const now = Date.parse(r.headers.get('last-modified')), mine = Date.parse(document.lastModified), key = 'fresh ' + here;
    // an old page: load it again, once per update
    if (r.ok && now - mine > 1500 && sessionStorage.getItem(key) !== String(now)) { sessionStorage.setItem(key, now); return true; }
  });
  const styles = [...document.querySelectorAll('link[rel=stylesheet]')].map((css) => fetch(css.href, { cache: 'no-cache' }).then((r) => { const t = r.headers.get('etag') || r.headers.get('last-modified'); if (r.ok && t) css.href = css.href.split('?')[0] + '?' + encodeURIComponent(t); }));
  const all = Promise.allSettled([page, ...styles, ...files.map((f) => check('js/' + f + '.js'))]);
  // offline or very slow: play with what we have
  Promise.race([all, new Promise((r) => setTimeout(r, 4000))]).then((r) => { if (r && r[0].value) location.reload(); else run(); });
})();
