// Starts a game with the newest files. The host lets browsers reuse saved copies for ten minutes,
// so an update could stay hidden, or arrive half old and half new. This checks every file first
// (unchanged ones cost almost nothing), then runs js/main.js.
(() => {
  const files = document.currentScript.dataset.files.split(' '), here = location.pathname, base = document.baseURI;
  const check = (f) => fetch(f, { cache: 'no-cache' });
  const page = check(location.href.split('#')[0]).then((r) => {
    const now = Date.parse(r.headers.get('last-modified')), mine = Date.parse(document.lastModified), key = 'fresh ' + here;
    // an old page: load it again, once per update
    if (r.ok && now - mine > 1500 && sessionStorage.getItem(key) !== String(now)) { sessionStorage.setItem(key, now); return true; }
  });
  const styles = [...document.querySelectorAll('link[rel=stylesheet]')].map((css) => check(css.href).then((r) => { const t = r.headers.get('etag') || r.headers.get('last-modified'); if (r.ok && t) css.href = css.href.split('?')[0] + '?' + encodeURIComponent(t); }));
  const all = Promise.allSettled([page, ...styles, ...files.map((f) => check('js/' + f + '.js'))]);
  // offline or very slow: play with what we have
  Promise.race([all, new Promise((r) => setTimeout(r, 4000))]).then((r) => { if (r && r[0].value) location.reload(); else import(new URL('js/main.js', base)); });
})();
