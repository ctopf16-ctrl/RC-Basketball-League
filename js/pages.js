// What the menus of every game share: settings you choose once, and the browser's Back button.
const STORES = ['rcbl', 'rcbl-twin', 'shoebox', 'junkyard', 'bigair']; // each game keeps its own
export const stored = (k) => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch { return {}; } };
export function everywhere(o) { for (const k of STORES) try { localStorage.setItem(k, JSON.stringify({ ...stored(k), ...o })); } catch { /* private browsing */ } }

// Each screen you open is one step back for the browser. A screen is { v: its name, ...anything it needs }.
// draw(screen) shows one. playing() is true during a match: Back then calls hold() instead of throwing the match away.
export function pages({ first, draw, playing, hold }) {
  const at = () => history.state || {}, put = (s, url) => history.pushState({ ...s, n: (at().n || 0) + 1 }, '', url);
  if (!at().v) history.replaceState(first, '');
  addEventListener('popstate', (e) => { if (playing()) { put({ v: 'play' }); hold(); } else draw(e.state || first); });
  return {
    open(s, url) { put(s, url); draw(s); },
    play() { if (at().v !== 'play') put({ v: 'play' }); }, // a match is a step too
    back(to, url = location.pathname) { if (at().n) history.back(); else { history.replaceState(to, '', url); draw(to); } }, // `to`: where Back leads when you came here by a link
  };
}
