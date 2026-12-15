// Angles of the score panel, the glance strip and the playfield ends from where the eyes rest (looking at the
// playfield's centre from a 1.6 m eye), per view, against the Meta VR Glasses' recommended design area
// (58° x 54°: 29° each side horizontally, 27° up and down). Usage: node tools/xr/fov-report.mjs <table folder>
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(process.argv[2]);
const repo = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const iwer = path.join(repo, 'node_modules/iwer/build/iwer.module.js');
const setup = `import { XRDevice, metaVRGlasses } from '/__iwer.js';
const d = new XRDevice(metaVRGlasses, { stereoEnabled: false }); d.installRuntime({ forceInstall: true }); d.position.set(0, 1.6, 0); window.__xr = d;`;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.webp': 'image/webp' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]);
  if (u === '/__iwer.js') return res.writeHead(200, { 'content-type': 'text/javascript' }), res.end(fs.readFileSync(iwer));
  if (u === '/__iwer_setup.js') return res.writeHead(200, { 'content-type': 'text/javascript' }), res.end(setup);
  const f = u.startsWith('/t/') ? path.join(root, u.slice(3)) : path.join(repo, 'public', u);
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return res.writeHead(404), res.end();
  let body = fs.readFileSync(f);
  if (u === '/t/index.html') body = Buffer.from(body.toString().replace('</head>', '<script type="module" src="/__iwer_setup.js"></script></head>'));
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); res.end(body);
});
await new Promise((r) => server.listen(0, r));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 960, height: 720 } });
await page.goto(`http://127.0.0.1:${server.address().port}/t/index.html?xrtest`);
await page.getByRole('button', { name: 'Play this table in VR' }).click({ timeout: 180000 });
await page.waitForTimeout(4000);
const rows = [];
const n = await page.evaluate(() => window.__xrkit.h.stances.length);
for (let i = 0; i < n; i++) {
  rows.push(await page.evaluate(() => {
    const k = window.__xrkit;
    const V = k.camera.position.constructor;
    const eye = new V(0, 1.6, 0);
    const p = k.h.playfield;
    const len = p.length ?? p.width * 1.7;
    const toward = (p.towardPlayer ?? new V(0, 0, 1)).clone().setY(0).normalize();
    const local = (w) => k.rig.worldToLocal(w.clone());
    const front = local(p.frontCenter);
    const back = local(p.frontCenter.clone().addScaledVector(toward, -len));
    const centre = front.clone().add(back).multiplyScalar(0.5);
    const dir = (q) => q.clone().sub(eye).normalize();
    const rest = dir(centre);
    // angles in the view of eyes resting on that point (head level, no roll): across and up / down
    const right = new V(1, 0, 0).cross(new V(0, 0, 0)).length() ? null : new V(-rest.z, 0, rest.x).normalize().negate();
    const up = right.clone().cross(rest).normalize();
    const ang = (q) => {
      const d = dir(q);
      const f = d.dot(rest);
      return [Math.round((Math.atan2(d.dot(right), f) * 180) / Math.PI), Math.round((Math.atan2(d.dot(up), f) * 180) / Math.PI)];
    };
    const halfW = (p.cabinetWidth ?? p.width) / 2;
    const corner = (base, sx) => base.clone().add(local(p.frontCenter.clone().add(new V(sx * halfW, 0, 0))).sub(front));
    const wpos = (o) => { o.updateMatrixWorld(true); return local(o.getWorldPosition(new V())); };
    const r = {
      view: k.stanceName,
      restPitch: Math.round((Math.asin(rest.y) * 180) / Math.PI),
      playfieldFront: ang(front),
      frontLeftCorner: ang(corner(front, -1)),
      frontRightCorner: ang(corner(front, 1)),
      playfieldBack: ang(back),
      strip: ang(wpos(k.strip)),
      panel: ang(wpos(k.panel)),
      flipButtonL: ang(wpos(k.flipBtns.left)),
      knob: ang(wpos(k.knob)),
    };
    return r;
  }));
  // switch view and wait for the fade to finish (slow pages take longer)
  await page.evaluate(() => window.__xrkit.cycleStance());
  await page.waitForFunction((want) => window.__xrkit.stanceIndex === want, (i + 1) % n, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(1500);
}
const inside = ([h, v]) => Math.abs(h) <= 29 && Math.abs(v) <= 27;
for (const r of rows) {
  const flag = Object.fromEntries(Object.entries(r).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, `${v[0]}°,${v[1]}° ${inside(v) ? 'in' : 'OUT'}`]));
  console.log(r.view, `(eyes rest ${r.restPitch}° below level)`, JSON.stringify(flag));
}
await browser.close();
server.close();
