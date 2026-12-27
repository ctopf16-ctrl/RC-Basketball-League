// Scoreboard bulbs: every sign is seven rows of up to five lamps, a row being one base-32 digit.
const LAMPS = { 0: 'ehhhhhe', 1: '4c4444e', 2: 'eh1248v', 3: 'v2421he', 4: '26aiv22', 5: 'vgu11he', 6: '68guhhe', 7: 'v124888', 8: 'ehhehhe', 9: 'ehhf12c', ':': '0010100', '+': '044v440', '–': '000e000', ' ': '0000000' };
function bank(text, team = '') {
  let on = '', dim = '', x = 0; for (const ch of text) { const w = ch === ':' ? 1 : 5; [...LAMPS[ch]].forEach((r, y) => { for (let i = 0; i < w; i++) { const dot = `M${x + i + 0.5} ${y + 0.5}h0`; if (parseInt(r, 32) >> (w - 1 - i) & 1) on += dot; else dim += dot; } }); x += w + 1; }
  return `<svg class="led ${team}" data-n="${text.length}" viewBox="0 0 ${x - 1} 7" aria-hidden="true"><path class="dim" d="${dim}"/><path class="on" d="${on}"/><path class="hot" d="${on}"/></svg>`;
}
export function led(el, text) { // a score always has two places, and the final score wears both team colours
  const [a, b] = text.split(' – '), two = (t) => t.padStart(2, ' ');
  el.innerHTML = `<span class="say">${text}</span>` + (b ? bank(two(a), 't0') + bank('–') + bank(two(b), 't1') : bank(el.id === 'clock' ? text : two(text)));
}
