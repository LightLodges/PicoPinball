// Captures a Pillowfort table's live three.js scene (geometry, world transforms, materials, textures) to JSON
// so build tools can carry the table's own 3D design into Visual Pinball X.
//
// Usage: node tools/vpx/capture_scene.mjs <table id> <out dir> [--state <js expr run before capture>]...
// Serves public/ locally, loads public/tables/<id>/index.html in headless Chromium, patches the shared three.js
// module (through the page's import map) to keep a reference to the rendered scene, then serializes every visible
// mesh relative to the table group (the group the table's own code tilts as one piece).
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const [, , tableId, outDir, ...rest] = process.argv;
if (!tableId || !outDir) {
  console.error('usage: capture_scene.mjs <table id> <out dir> [--state "<expr>" --name <label>]...');
  process.exit(1);
}
const states = []; // [{name, expr}]
let topdown = null; // [x0, z0, x1, z1, ymax, px per unit] in table units: unlit top-down picture of everything at floor level
for (let i = 0; i < rest.length; i++) {
  if (rest[i] === '--state') states.push({ name: rest[i + 2] === '--name' ? rest[i + 3] : `state${states.length}`, expr: rest[i + 1] });
  if (rest[i] === '--topdown') topdown = rest[i + 1].split(',').map(Number);
}
const root = path.resolve('public');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.wasm': 'application/wasm' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const file = path.join(root, url);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  let body = fs.readFileSync(file);
  if (url.endsWith(`/tables/${tableId}/index.html`)) {
    // the hook runs before the table bundle (module scripts run in document order) and shares its three.js instance
    const hook = `<script type="module">import * as THREE from 'three';
      // WebGLRenderer defines render() per instance, so hook the scene's own per-frame matrix update instead
      const u = THREE.Object3D.prototype.updateMatrixWorld;
      THREE.Object3D.prototype.updateMatrixWorld = function (f) {
        if (this.isScene) { (window.__scenes = window.__scenes || new Set()).add(this); window.__scene = this; }
        return u.call(this, f);
      };
      window.__THREE = THREE;</script>`;
    body = Buffer.from(body.toString().replace(/<script[^>]*src="dist\/bundle\.js"/, (m) => hook + m));
  }
  res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' });
  res.end(body);
});
await new Promise((r) => server.listen(0, r));
const port = server.address().port;

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.on('pageerror', (e) => console.error('page error:', e.message));
await page.route(/gstatic\.com/, (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
await page.goto(`http://127.0.0.1:${port}/tables/${tableId}/index.html`);
await page.waitForFunction(() => window.__scene, null, { timeout: 60000 });
await page.waitForTimeout(8000); // models load asynchronously
fs.mkdirSync(outDir, { recursive: true });

const serialize = async (label) => {
  // collected in the page, then fetched in slices (one large result can exceed the browser's string limit)
  const counts = await page.evaluate(() => {
    const THREE = window.__THREE;
    // the table's scene: the one with the most objects (others are environment-map and overlay scenes)
    let scene = null, most = -1;
    for (const sc of window.__scenes) { let n = 0; sc.traverse(() => n++); if (n > most) { most = n; scene = sc; } }
    scene.updateMatrixWorld(true);
    // the table group: the largest direct child group of the scene (holds the playfield)
    let table = null, best = -1;
    for (const c of scene.children) {
      let n = 0;
      c.traverse(() => n++);
      if (c.isGroup && n > best) { best = n; table = c; }
    }
    const inv = new THREE.Matrix4().copy(table.matrixWorld).invert();
    const texIds = new Map();
    const textures = [];
    const texId = (t) => {
      if (!t) return -1;
      if (texIds.has(t.uuid)) return texIds.get(t.uuid);
      const img = t.image;
      let url = null;
      try {
        if (img && (img instanceof HTMLCanvasElement)) url = img.toDataURL('image/png');
        else if (img && (img instanceof HTMLImageElement || img instanceof ImageBitmap)) {
          const c = document.createElement('canvas');
          c.width = img.width; c.height = img.height;
          c.getContext('2d').drawImage(img, 0, 0);
          url = c.toDataURL('image/png');
        }
      } catch (e) { url = null; }
      const id = textures.length;
      texIds.set(t.uuid, id);
      textures.push({ name: t.name || '', src: img && img.src ? img.src.split('/').slice(-2).join('/') : '', url,
        repeat: [t.repeat.x, t.repeat.y], offset: [t.offset.x, t.offset.y], rotation: t.rotation, flipY: t.flipY,
        wrapS: t.wrapS, wrapT: t.wrapT });
      return id;
    };
    const matInfo = (m) => ({
      type: m.type, name: m.name || '', color: m.color ? m.color.getHex() : 0xffffff,
      emissive: m.emissive ? m.emissive.getHex() : 0, emissiveIntensity: m.emissiveIntensity ?? 0,
      opacity: m.opacity, transparent: m.transparent, side: m.side, blending: m.blending,
      roughness: m.roughness ?? 1, metalness: m.metalness ?? 0, vertexColors: !!m.vertexColors,
      map: texId(m.map), emissiveMap: texId(m.emissiveMap), alphaMap: texId(m.alphaMap),
      toneMapped: m.toneMapped !== false, depthWrite: m.depthWrite,
    });
    const visible = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    const inTable = (o) => { for (let p = o; p; p = p.parent) if (p === table) return true; return false; };
    const pathOf = (o) => { const n = []; for (let p = o; p && p !== table && p !== scene; p = p.parent) n.unshift(p.name || p.type);
      return (inTable(o) ? '' : 'world:') + n.join('/'); };
    const meshes = [];
    const m4 = new THREE.Matrix4();
    // everything in the scene (the table group and the world built around it), in the table group's space
    scene.traverse((o) => {
      if (!(o.isMesh || o.isSprite) || !visible(o)) return;
      const g = o.geometry;
      if (!g || !g.attributes.position) return;
      const attr = (a) => (a ? Array.from(a.array).slice(0, a.count * a.itemSize) : null);
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const toLocal = (mw) => Array.from(m4.multiplyMatrices(inv, mw).elements);
      const base = {
        path: pathOf(o), sprite: !!o.isSprite, renderOrder: o.renderOrder,
        position: o.isSprite ? null : attr(g.attributes.position), normal: o.isSprite ? null : attr(g.attributes.normal),
        uv: o.isSprite ? null : attr(g.attributes.uv), color: o.isSprite ? null : attr(g.attributes.color),
        colorSize: g.attributes.color ? g.attributes.color.itemSize : 0,
        index: g.index ? Array.from(g.index.array).slice(0, g.index.count) : null,
        groups: g.groups.map((x) => [x.start, x.count, x.materialIndex]),
        materials: mats.map(matInfo),
      };
      if (o.isInstancedMesh) {
        const im = new THREE.Matrix4();
        const list = [];
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, im);
          list.push(toLocal(new THREE.Matrix4().multiplyMatrices(o.matrixWorld, im)));
        }
        base.instances = list;
        if (o.instanceColor) base.instanceColor = Array.from(o.instanceColor.array).slice(0, o.count * 3);
      } else if (o.isSprite) {
        // sprites face the camera: record their centre and scale; the builder makes an upright card
        const p = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).applyMatrix4(inv);
        const s = new THREE.Vector3().setFromMatrixScale(o.matrixWorld);
        base.spriteAt = [p.x, p.y, p.z, s.x, s.y];
      } else {
        base.matrix = toLocal(o.matrixWorld);
      }
      meshes.push(base);
    });
    window.__cap = { tableMatrix: Array.from(table.matrixWorld.elements), meshes, textures };
    return [meshes.length, textures.length];
  });
  const data = { tableMatrix: await page.evaluate(() => window.__cap.tableMatrix), meshes: [], textures: [] };
  for (let i = 0; i < counts[0]; i += 200) data.meshes.push(...JSON.parse(await page.evaluate((a) => JSON.stringify(window.__cap.meshes.slice(a, a + 200)), i)));
  for (let i = 0; i < counts[1]; i += 4) data.textures.push(...(await page.evaluate((a) => window.__cap.textures.slice(a, a + 4), i)));
  await page.evaluate(() => { window.__cap = null; });
  // textures to files, JSON without the data URLs
  const texDir = path.join(outDir, 'textures');
  fs.mkdirSync(texDir, { recursive: true });
  data.textures.forEach((t, i) => {
    if (t.url && t.url.startsWith('data:image/png;base64,')) {
      const f = `t${String(i).padStart(4, '0')}.png`;
      fs.writeFileSync(path.join(texDir, `${label}-${f}`), Buffer.from(t.url.slice(22), 'base64'));
      t.file = `textures/${label}-${f}`;
    }
    delete t.url;
  });
  fs.writeFileSync(path.join(outDir, `${label}.json`), JSON.stringify(data));
  const verts = data.meshes.reduce((n, m) => n + (m.position ? m.position.length / 3 : 0) * (m.instances ? m.instances.length : 1), 0);
  console.log(`${label}: ${data.meshes.length} meshes, ${data.textures.length} textures, ${verts} vertices`);
};

await serialize('base');
if (topdown) {
  const url = await page.evaluate((args) => {
    const THREE = window.__THREE;
    let scene = null, most = -1;
    for (const sc of window.__scenes) { let n = 0; sc.traverse(() => n++); if (n > most) { most = n; scene = sc; } }
    let table = null, best = -1;
    for (const c of scene.children) { let n = 0; c.traverse(() => n++); if (c.isGroup && n > best) { best = n; table = c; } }
    scene.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(table.matrixWorld).invert();
    const [x0, z0, x1, z1, ymax, ppu] = args;
    const flat = new THREE.Scene();
    flat.background = new THREE.Color(0x000000);
    const visible = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    table.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || !visible(o) || !o.geometry) return;
      const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      o.geometry.computeBoundingBox();
      const bb = o.geometry.boundingBox.clone().applyMatrix4(m);
      if (bb.max.y > ymax) return;
      const mats = (Array.isArray(o.material) ? o.material : [o.material]).map((src) => new THREE.MeshBasicMaterial({
        map: src.map || null, color: src.color ? src.color.clone() : new THREE.Color(1, 1, 1), transparent: !!src.transparent,
        opacity: src.opacity ?? 1, side: THREE.DoubleSide, vertexColors: !!src.vertexColors, alphaTest: src.alphaTest || 0 }));
      const c = new THREE.Mesh(o.geometry, mats.length === 1 ? mats[0] : mats);
      c.matrixAutoUpdate = false; c.matrix.copy(m); c.renderOrder = o.renderOrder;
      flat.add(c);
    });
    const w = Math.round((x1 - x0) * ppu), h = Math.round((z1 - z0) * ppu);
    const cam = new THREE.OrthographicCamera(x0, x1, -z0, -z1, 0.1, 200);
    cam.position.set(0, 100, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true);
    const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    r.setPixelRatio(1); r.setSize(w, h); r.outputColorSpace = THREE.SRGBColorSpace;
    r.render(flat, cam);
    return r.domElement.toDataURL('image/png');
  }, topdown);
  fs.writeFileSync(path.join(outDir, 'topdown.png'), Buffer.from(url.slice(22), 'base64'));
  console.log('topdown.png written');
}
for (const s of states) {
  await page.evaluate(s.expr);
  await page.waitForTimeout(3500);
  await serialize(s.name);
}
try { await page.screenshot({ path: path.join(outDir, 'page.png'), timeout: 20000 }); } catch (e) { console.log('no page screenshot'); }
await browser.close();
server.close();
