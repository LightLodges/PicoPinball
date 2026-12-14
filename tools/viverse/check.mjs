import { chromium } from 'playwright';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = process.argv[2];
const shots = process.argv[3] || `/tmp/viverse/${path.basename(root)}`;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };
const seen = new Set();
const server = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(root, u === '/' ? 'index.html' : u); seen.add(u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { console.log('404', u); res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
await new Promise((r) => server.listen(0, r));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const vp of [{ width: 1280, height: 800, name: 'desktop' }, { width: 390, height: 844, name: 'phone', mobile: true }]) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.mobile, hasTouch: !!vp.mobile });
  const page = await ctx.newPage();
  const errors = [], external = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errors.push('uncaught ' + String(e).slice(0, 200)));
  page.on('request', (r) => { if (!r.url().startsWith('http://127.0.0.1') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) external.push(r.url()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  try { await page.waitForFunction(() => window.game, null, { timeout: 40000 }); } catch (e) {
    // a table without a test handle (Lodger): check that it loads and draws, with no errors and nothing from the web
    await page.waitForTimeout(4000);
    await page.screenshot({ path: `${shots}-${vp.name}-title.png` });
    console.log(vp.name, 'loaded (no test handle)', 'errors', JSON.stringify(errors), 'external', JSON.stringify(external));
    await ctx.close();
    continue;
  }
  await page.waitForTimeout(5000);
  await page.screenshot({ path: `${shots}-${vp.name}-title.png` });
  const res = await page.evaluate(async () => {
    const g = window.game; if (g.startNewGame) g.startNewGame(1); else if (g.startGame) g.startGame(true); else if (g.start) g.start(); if (g.sim) g.sim(2.0);
    const st = typeof g.getState === 'function' ? g.getState() : g.state;
    await new Promise((r) => setTimeout(r, 300));
    window.dispatchEvent(new Event('pagehide'));
    return { screen: st.screen, score: st.score, storage: Object.keys(localStorage) };
  });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${shots}-${vp.name}-play.png` });
  console.log(vp.name, JSON.stringify(res), 'errors', JSON.stringify(errors), 'external', JSON.stringify(external));
  await ctx.close();
}
await browser.close(); server.close();
