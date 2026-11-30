// Full-page review screenshots with headless Chrome (no window, a throwaway profile) over
// the DevTools protocol, against a running preview server (`npm run preview`).
//   node scripts/review-shots.mjs <path> <width> <dark|light> <out.png> [slices]
// Pages taller than one capture are taken in strips and stitched; with [slices] it also
// writes slices <out>-1.png, <out>-2.png, ... so details stay legible.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

const [p, width, scheme, out, slices] = process.argv.slice(2);
const W = +width, VH = 900, base = process.env.REVIEW_BASE ?? 'http://localhost:4322/sightglass-site/';
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'sg-shot-'));
const port = 9300 + Math.floor(Math.random() * 500);
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-extensions', `--user-data-dir=${profile}`, `--remote-debugging-port=${port}`, '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 50 && !target; i++) { await sleep(200); try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch {} }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pending = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); } });
const send = (method, params = {}) => new Promise((r) => { pending.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
await send('Emulation.setDeviceMetricsOverride', { width: W, height: VH, deviceScaleFactor: 1, mobile: false });
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] });
await send('Page.enable');
await send('Page.navigate', { url: base + p });
await sleep(2500);
// Show what waits for scrolling (lazy images, scroll-linked reveals), then measure.
await send('Runtime.evaluate', { expression: `document.querySelectorAll('img[loading=lazy]').forEach(i => i.loading = 'eager'); document.querySelectorAll('.reveal').forEach(e => e.style.animation = 'none'); 1` });
await sleep(2500);
const H = (await send('Runtime.evaluate', { expression: 'document.documentElement.scrollHeight', returnByValue: true })).result.value;
// Capture one viewport at a time after scrolling to it, as a visitor would see it; sticky
// bars are taken out of the flow so they appear once, at the top.
await send('Runtime.evaluate', { expression: `document.head.insertAdjacentHTML('beforeend', '<style>.top, header.header, .sidebar-pane, .right-sidebar { position: absolute !important; }</style>'); 1` });
const IH = (await send('Runtime.evaluate', { expression: 'window.innerHeight', returnByValue: true })).result.value;
const strips = [];
for (let y = 0; y < H; y += IH) {
  await send('Runtime.evaluate', { expression: `window.scrollTo(0, ${y}); 1` });
  await sleep(350);
  const sy = (await send('Runtime.evaluate', { expression: 'window.scrollY', returnByValue: true })).result.value;
  const r = await send('Page.captureScreenshot', { format: 'png' });
  const img = Buffer.from(r.data, 'base64');
  const meta = await sharp(img).metadata();
  const offset = Math.max(0, y - sy), h = Math.min(meta.height - offset, H - y, IH);
  if (h <= 0) continue;
  strips.push({ input: await sharp(img).extract({ left: 0, top: offset, width: W, height: h }).toBuffer(), top: y, left: 0 });
}
await sharp({ create: { width: W, height: H, channels: 3, background: '#000' } }).composite(strips).png().toFile(out);
if (slices) {
  const n = +slices, sh = Math.ceil(H / n);
  for (let i = 0; i < n; i++) await sharp(out).extract({ left: 0, top: i * sh, width: W, height: Math.min(sh, H - i * sh) }).png().toFile(out.replace(/\.png$/, `-${i + 1}.png`));
}
ws.close();
await new Promise((r) => { chrome.on('exit', r); chrome.kill(); });
try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {}
console.log(`${out}: ${W}×${H}`);
