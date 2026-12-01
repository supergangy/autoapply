// 데모 녹화: headless Chrome을 DevTools 프로토콜로 움직여 demo.html을 초당 ~10장 찍고, PNG 프레임으로 저장.
// 실행 (저장소 루트, 서버 켠 뒤):  node docs/demo/record.mjs fill   → docs/demo/frames/fill/0000.png …
//                                   python docs/demo/make_gif.py fill → docs/images/demo-fill.gif
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const scene = process.argv[2] || 'fill';
const BASE = process.env.BASE || 'http://127.0.0.1:8765';
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9333 + Math.floor(Math.random() * 500);
const W = 1100, H = 700;
const out = join('docs', 'demo', 'frames', scene);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const profileDir = join(tmpdir(), `aa-demo-${Date.now()}`);
const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profileDir}`, '--no-first-run',
  '--no-default-browser-check', '--hide-scrollbars', '--force-device-scale-factor=1', `--window-size=${W},${H}`, 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ver = null;
for (let i = 0; i < 50 && !ver; i++) { try { ver = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); } catch (e) { await sleep(200); } }
if (!ver) { chrome.kill(); throw new Error('Chrome 디버깅 포트에 연결 못 함'); }
const target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let seq = 0;
const pending = new Map();
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
});
const send = (method, params) => new Promise((r) => { const id = ++seq; pending.set(id, r); ws.send(JSON.stringify({ id, method, params: params || {} })); });

await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: `${BASE}/docs/demo/demo.html?scene=${scene}` });

const t0 = Date.now();
const times = [];
let n = 0;
for (;;) {
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  if (shot.result && shot.result.data) {
    writeFileSync(join(out, `${String(n).padStart(4, '0')}.png`), Buffer.from(shot.result.data, 'base64'));
    times.push(Date.now() - t0);
    n++;
  }
  const t = await send('Runtime.evaluate', { expression: 'document.title' });
  if (t.result && t.result.result && t.result.result.value === 'done') break;
  if (Date.now() - t0 > 90000) break;
  await sleep(60);
}
writeFileSync(join(out, 'times.json'), JSON.stringify(times));
console.log(`${scene}: ${n} frames, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
ws.close();
chrome.kill();
await sleep(500);
try { rmSync(profileDir, { recursive: true, force: true }); } catch (e) { /* Chrome이 아직 잡고 있음 */ }
