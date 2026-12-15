// Plays a Pillowfort table in an emulated Meta Quest 3 (IWER) in headless Chromium:
// enters VR from the page's ENTER VR button, starts with the right grip, launches, flips with the triggers,
// cycles every view with B, and saves a picture of each view.
// Usage: CHROME_PATH=... node tools/xr/check-xr.mjs <table folder> <out prefix> [views]
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2]);
const out = process.argv[3] || '/tmp/xr';
const nViews = Number(process.argv[4] || 3);
const repo = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const iwer = path.join(repo, 'node_modules/iwer/build/iwer.module.js');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.webp': 'image/webp' };
const setup = `import { XRDevice, metaQuest3 } from '/__iwer.js';
const d = new XRDevice(metaQuest3, { stereoEnabled: false });
d.installRuntime({ forceInstall: true });
d.position.set(0, 1.6, 0);
{ const a = -0.5; d.quaternion.set(Math.sin(a / 2), 0, 0, Math.cos(a / 2)); } // looking down at the table
window.__xr = d;`;
// serve the table so that "../../vendor" (repo layout) and "./vendor" (VIVERSE package) both resolve
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]);
  if (u === '/__iwer.js') return res.writeHead(200, { 'content-type': 'text/javascript' }), res.end(fs.readFileSync(iwer));
  if (u === '/__iwer_setup.js') return res.writeHead(200, { 'content-type': 'text/javascript' }), res.end(setup);
  if (u === '/') u = '/t/index.html';
  let f = u.startsWith('/t/') ? path.join(root, u.slice(3)) : path.join(repo, 'public', u);
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return res.writeHead(404), res.end();
  let body = fs.readFileSync(f);
  if (f.endsWith('index.html') && u === '/t/index.html') {
    body = Buffer.from(body.toString().replace('</head>', '<script type="module" src="/__iwer_setup.js"></script></head>'));
  }
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  res.end(body);
});
await new Promise((r) => server.listen(0, r));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('response', (r) => { if (r.status() === 404) errors.push('404 ' + r.url()); });
page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
await page.goto(`http://127.0.0.1:${server.address().port}/t/index.html?xrtest`);
await page.waitForTimeout(6000);
const btn = page.getByRole('button', { name: 'Play this table in VR' });
try {
  await btn.waitFor({ timeout: 30000 });
} catch (e) {
  console.log(JSON.stringify({ noVrButton: true, hasXR: await page.evaluate(() => !!navigator.xr), errors }));
  await page.screenshot({ path: `${out}-novr.png` });
  await browser.close(); server.close(); process.exit(1);
}
await btn.click({ timeout: 180000 });
await page.waitForTimeout(4000);
const ctl = async (hand, id, v) => page.evaluate(([h, i, val]) => window.__xr.controllers[h].updateButtonValue(i, val), [hand, id, v]);
const shot = async (name) => {
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}-${name}.png` });
};
await shot('view0-title');
// start: right grip
await ctl('right', 'squeeze', 1); await page.waitForTimeout(300); await ctl('right', 'squeeze', 0);
await page.waitForTimeout(4000);
// launch: hold the right grip, release in about a second
await ctl('right', 'squeeze', 1); await page.waitForTimeout(1100); await ctl('right', 'squeeze', 0);
await page.waitForTimeout(1500);
await ctl('left', 'trigger', 1); await ctl('right', 'trigger', 1);
await shot('view0-play');
await ctl('left', 'trigger', 0); await ctl('right', 'trigger', 0);
for (let v = 1; v < nViews; v++) {
  await ctl('right', 'b-button', 1); await page.waitForTimeout(700); await ctl('right', 'b-button', 0);
  await page.waitForTimeout(3500);
  await shot(`view${v}`);
}
// look left at the score panel
await page.evaluate(() => { const q = window.__xr.quaternion; const a = 0.55; q.set(0, Math.sin(a / 2), 0, Math.cos(a / 2)); });
await shot('panel');
const state = await page.evaluate(() => ({ game: window.game && window.game.state ? { screen: window.game.state.screen, score: window.game.state.score } : null, rumble: window.__xrkit && window.__xrkit.hapticLog, hasMotors: window.__xrkit && [...window.__xrkit.session.inputSources].map((s) => !!(s.gamepad && s.gamepad.hapticActuators && s.gamepad.hapticActuators.length)) }));
console.log(JSON.stringify({ state, errors }));
await browser.close();
server.close();
