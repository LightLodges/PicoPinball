// Plays a Pillowfort table with bare hands in an emulated Meta Quest 3 (IWER), headless:
// grab the plunger knob to start, press both cabinet flipper buttons with a fingertip, strike down with each hand
// (and hold, then lift), lower a hand slowly (must not flip), grab-pull-release the knob to launch, shove the
// cabinet front with an open palm. Prints the kit's hand counters; saves a picture per step.
// Usage: CHROME_PATH=... node tools/xr/check-hands.mjs <table folder> <out prefix> [stance index]
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2]);
const out = process.argv[3] || '/tmp/xr/hands';
const stance = Number(process.argv[4] || 0);
const repo = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const iwer = path.join(repo, 'node_modules/iwer/build/iwer.module.js');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.wav': 'audio/wav' };
const setup = `import { XRDevice, metaQuest3 } from '/__iwer.js';
const d = new XRDevice(metaQuest3, { stereoEnabled: false });
d.installRuntime({ forceInstall: true });
d.primaryInputMode = 'hand';
d.position.set(0, 1.6, 0);
{ const a = -0.75; d.quaternion.set(Math.sin(a / 2), 0, 0, Math.cos(a / 2)); }
window.__xr = d;`;
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]);
  if (u === '/__iwer.js') return res.writeHead(200, { 'content-type': 'text/javascript' }), res.end(fs.readFileSync(iwer));
  if (u === '/__iwer_setup.js') return res.writeHead(200, { 'content-type': 'text/javascript' }), res.end(setup);
  if (u === '/') u = '/t/index.html';
  const f = u.startsWith('/t/') ? path.join(root, u.slice(3)) : path.join(repo, 'public', u);
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return res.writeHead(404), res.end();
  let body = fs.readFileSync(f);
  if (u === '/t/index.html') body = Buffer.from(body.toString().replace('</head>', '<script type="module" src="/__iwer_setup.js"></script></head>'));
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  res.end(body);
});
await new Promise((r) => server.listen(0, r));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errors.push(m.text().slice(0, 300)); });
await page.goto(`http://127.0.0.1:${server.address().port}/t/index.html?xrtest`);
await page.getByRole('button', { name: 'Play this table in VR' }).click({ timeout: 60000 });
await page.waitForTimeout(4000);
const ev = (fn, arg) => page.evaluate(fn, arg);
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => { await wait(600); await page.screenshot({ path: `${out}-${name}.png` }); };
for (let i = 0; i < stance; i++) {
  await ev(() => window.__xrkit.cycleStance());
  await wait(2500);
}
// the kit's control positions, rig-local metres (the rig is where the emulator's floor space lives)
const pos = await ev(() => {
  const k = window.__xrkit;
  const d = k.deck.position, r = k.knobRest;
  return { deck: [d.x, d.y, d.z], knob: [d.x + r.x, d.y + r.y, d.z + r.z + 0.025], half: k.deckW / 2, stance: k.stanceName };
});
const pin = (hand, anchor, target, pinch) =>
  ev(([h, a, t, p]) => {
    const H = window.__xr.hands[h];
    if (p !== undefined) H.updatePinchValue(p);
    H.setPin(t ? { anchor: a, target: t } : null);
  }, [hand, anchor, target, pinch]);
// rest both hands out of the way
await pin('left', 'wrist', [-0.35, 1.1, 0.1], 0);
await pin('right', 'wrist', [0.35, 1.1, 0.1], 0);
await wait(800);
await shot('rest');
// 1. start: close the hand on the knob (the emulator's closed hand is a pinch pose)
await pin('right', 'grasp', pos.knob, 0);
await wait(600);
await pin('right', 'grasp', pos.knob, 1);
await wait(700);
await pin('right', 'grasp', pos.knob, 0);
await wait(5000);
// 2. flipper buttons: fingertips pressed into each side button
const [dx, dy, dz] = pos.deck;
await pin('left', 'index-tip', [dx - pos.half - 0.05, dy, dz]);
await pin('right', 'index-tip', [dx + pos.half + 0.05, dy, dz]);
await wait(700);
await pin('left', 'index-tip', [dx - pos.half + 0.004, dy, dz]);
await pin('right', 'index-tip', [dx + pos.half - 0.004, dy, dz]);
await shot('flip');
await pin('left', 'index-tip', [dx - pos.half - 0.06, dy, dz]);
await pin('right', 'index-tip', [dx + pos.half + 0.06, dy, dz]);
await wait(700);
// 2b. strike down with each hand: 30 cm in a quarter second, hold low, then lift
const held = (side) => ev((sd) => window.__xrkit.flipHolds[sd].size > 0, side);
const strike = {};
for (const [hand, x] of [['left', -0.3], ['right', 0.3]]) {
  await pin(hand, 'wrist', [x, 1.35, 0.05]);
  await wait(900);
  // a quick downward strike at 1.3 m/s, driven by the clock inside the page so the speed is right however slowly
  // the emulator draws (a real headset samples it at 60-90 Hz; here it spans a few slow frames)
  await ev(([h, x0]) => new Promise((done) => {
    const t0 = performance.now();
    const H = window.__xr.hands[h];
    const step = () => {
      const t = Math.min(0.45, (performance.now() - t0) / 1000);
      H.setPin({ anchor: 'wrist', target: [x0, 1.35 - 1.3 * t, 0.05] });
      if (t < 0.45) setTimeout(step, 8); else done();
    };
    step();
  }), [hand, x]);
  await wait(700);
  const heldLow = await held(hand);
  if (hand === 'left') await shot('strike');
  await pin(hand, 'wrist', [x, 0.95, 0.05]);
  await wait(700);
  strike[hand] = { heldLow, releasedOnLift: !(await held(hand)) };
}
// 2c. lowering a hand slowly must not flip
const before2 = await ev(() => window.__xrkit.stats.strikes.left);
await pin('left', 'wrist', [-0.3, 1.25, 0.05]);
await wait(900);
for (let k = 1; k <= 15; k++) { await pin('left', 'wrist', [-0.3, 1.25 - k * 0.02, 0.05]); await wait(200); }
strike.slowLowerFlipped = (await ev(() => window.__xrkit.stats.strikes.left)) !== before2;
await pin('left', 'wrist', [-0.35, 1.1, 0.1]);
await pin('right', 'wrist', [0.35, 1.1, 0.1]);
await wait(700);
// 3. launch: pinch the knob, draw back 7 cm, let go
const ballState = () => ev(() => { const g = window.game; const st = g && (typeof g.getState === 'function' ? g.getState() : g.state); return st && st.player ? { inPlunger: st.player.inPlunger, y: st.player.ballY ?? st.player.z } : null; });
const before = await ballState();
await pin('right', 'grasp', pos.knob, 0);
await wait(600);
await pin('right', 'grasp', pos.knob, 1);
await wait(600);
for (let k = 1; k <= 7; k++) {
  await pin('right', 'grasp', [pos.knob[0], pos.knob[1], pos.knob[2] + k * 0.01], 1);
  await wait(150);
}
await shot('pull');
await pin('right', 'grasp', [pos.knob[0], pos.knob[1], pos.knob[2] + 0.07], 0);
await wait(2500);
const after = await ballState();
// 4. palm shove into the cabinet front
const st = await ev(() => { const s = window.__xrkit.h.stances[window.__xrkit.stanceIndex]; return { stand: s.standM, front: s.frontHeightM }; });
await pin('right', 'grasp', [0.3, 1.1, 0.2], 0);
await pin('left', 'wrist', [-0.05, st.front - 0.05, 0.15]);
await wait(600);
await pin('left', 'wrist', [-0.05, st.front - 0.05, -(st.stand - 0.02)]);
await wait(250);
await pin('left', 'wrist', [-0.05, st.front - 0.05, -(st.stand + 0.02)]);
await shot('shove');
await wait(800);
const res = await ev(() => ({ stats: window.__xrkit.stats, playing: window.__xrkit.h.hud().playing, score: window.__xrkit.h.hud().score }));
console.log(JSON.stringify({ pos, ...res, strike, ball: { before, after }, errors }));
await browser.close();
server.close();
