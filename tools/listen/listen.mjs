// Ears for whoever works on the sound without being able to hear it: records a game's sounds, songs or a whole match to WAV files,
// and measures them. Needs Playwright's Chromium, and Python with numpy, scipy and matplotlib for the pictures.
//   node tools/listen/listen.mjs check  flip                  reads the songs for mistakes and clashes. Quick, no browser
//   node tools/listen/listen.mjs sounds flip [name name]      every drawing by itself: length, brightness, tuning, how much the takes differ, picture
//   node tools/listen/listen.mjs cues   flip                  every event of the match as the player hears it: how loud, how long
//   node tools/listen/listen.mjs song   flip 0 [heat] [part]  one song all the way through (or one part), each player's level, picture. `song flip 0 - '' mix` leaves out the players: much quicker
//   node tools/listen/listen.mjs match  flip [secs] [seed]    a real match between computer drivers, music and all
// Files go to $OUT, or a new folder under the system's temporary one.
import http from 'node:http';
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { writeFileSync, readFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { log } from './log.mjs';
import { check, EVENTS } from './check.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url)), here = join(root, 'tools/listen'), [cmd, id, ...rest] = process.argv.slice(2), OUT = join(process.env.OUT || join(tmpdir(), 'listen'), id || ''); await mkdir(OUT, { recursive: true });
if (cmd === 'check') process.exit((await check(id)) ? 1 : 0);
// only three recordings at a time on one computer: the rest wait their turn
const slots = join(tmpdir(), 'listen-slots'); await mkdir(slots, { recursive: true }); let slot = null; const alive = (p) => { try { process.kill(p, 0); return true; } catch { return false; } };
while (!slot) { for (let i = 0; i < 3 && !slot; i++) { const f = join(slots, String(i)); try { writeFileSync(f, String(process.pid), { flag: 'wx' }); slot = f; } catch { try { const p = +readFileSync(f, 'utf8'); if (p && !alive(p)) rmSync(f, { force: true }); } catch {} } } if (!slot) await new Promise((r) => setTimeout(r, 400)); }
process.on('exit', () => rmSync(slot, { force: true })); for (const k of ['SIGINT', 'SIGTERM']) process.on(k, () => process.exit(1));
const { chromium } = createRequire(import.meta.url)('playwright');
const server = http.createServer(async (q, r) => { const f = decodeURIComponent(q.url.split('?')[0]); if (f === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><title>listen</title>'); try { r.writeHead(200, { 'content-type': { '.js': 'text/javascript', '.mjs': 'text/javascript' }[extname(f)] || 'application/octet-stream' }).end(await readFile(join(root, f))); } catch { r.writeHead(404).end(); } }).listen(0);
const browser = await chromium.launch(), page = await browser.newPage(); page.on('pageerror', (e) => console.error('page:', e.message)); page.on('console', (m) => m.type() !== 'log' && console.error('page:', m.text()));
await page.goto(`http://localhost:${server.address().port}/`); await page.exposeFunction('save', async (name, sr, ch, b64) => { const pcm = Buffer.from(b64, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(3, 20); h.writeUInt16LE(ch, 22); h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * ch * 4, 28); h.writeUInt16LE(ch * 4, 32); h.writeUInt16LE(32, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40); await writeFile(join(OUT, name + '.wav'), Buffer.concat([h, pcm])); });
const arg = { id, rest, log: cmd === 'match' ? await log(id, +rest[0] || 75, +rest[1] || 5, +rest[2] || 2) : null, events: EVENTS(id), cmd };
let info; try { info = await page.evaluate(async (a) => (await import('/tools/listen/page.mjs')).default(a), arg); } catch (e) { console.error(e.message); process.exitCode = 1; } await browser.close(); server.close();
if (info) { await writeFile(join(OUT, cmd + '.json'), JSON.stringify(info)); const p = spawnSync('python3', [join(here, 'measure.py'), cmd, OUT], { stdio: 'inherit' }); process.exitCode = p.status; }
