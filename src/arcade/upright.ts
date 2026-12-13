/**
 * Classic upright arcade cabinet (for the video games coming to the arcade).
 * Local frame: floor y=0, centred on x=0, player stands at +Z.
 * About 0.66 m wide, 0.82 m deep, 1.86 m tall, 25" 4:3 screen.
 */
import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  EdgesGeometry,
  ExtrudeGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  Vector3,
} from '@iwsdk/core';
import type { MachineDef, MachineRuntime } from './machine-types.js';
import { add, glow, glowPlane, MAT, neonTube, paint, v } from './kit.js';
import {
  artTexture,
  coinDoorTexture,
  DAYGLOW,
  FONTS,
  fitFont,
  glowText,
  makeCanvas,
  marqueeTexture,
  rng,
  roundRect,
  shade,
  starburst,
  toTexture,
} from './textures.js';

const WD = 0.66;
// side profile (z forward, y up), counter-clockwise
const PROFILE: Array<[number, number]> = [
  [-0.4, 0],
  [0.3, 0],
  [0.3, 0.64],
  [0.43, 0.8],
  [0.43, 0.84],
  [0.2, 0.94],
  [0.08, 1.48],
  [0.25, 1.52],
  [0.25, 1.8],
  [0.18, 1.86],
  [-0.4, 1.86],
];

function profileShape(): Shape {
  const s = new Shape();
  PROFILE.forEach(([z, y], i) => (i === 0 ? s.moveTo(z, y) : s.lineTo(z, y)));
  s.closePath();
  return s;
}

/**
 * Side art drawn in the cabinet's own coordinates (z = depth, y = height, metres), so the
 * title is horizontal and readable on BOTH sides: backIsLeft flips the layout for the right side.
 */
function sideArtTexture(def: MachineDef, backIsLeft: boolean) {
  const col = def.colors;
  const W = 512;
  const H = 1024;
  const [c, ctx] = makeCanvas(W, H);
  const X = (z: number) => (backIsLeft ? (z + 0.4) / 0.83 : 1 - (z + 0.4) / 0.83) * W;
  const Y = (y: number) => (1 - y / 1.86) * H;
  const S = (m: number) => (m / 0.83) * W; // metres -> pixels
  const r = rng(def.title.length * 31 + def.index * 7);
  // base: deep cabinet colour fading to a glow at the top
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, shade(col.cabinet, 0.28));
  g.addColorStop(0.55, shade(col.cabinet, -0.1));
  g.addColorStop(1, shade(col.cabinet, -0.55));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // theme motif in the upper back area (the part of the side above the control panel)
  const mx = X(-0.17);
  const my = Y(1.28);
  if (def.style === 'califa') {
    // sunset rays and palm silhouettes
    for (let i = 0; i < 9; i++) {
      ctx.fillStyle = ['#ff5fa2', '#ff8a3d', '#ffd23f'][i % 3];
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(mx, my + S(0.12));
      const a0 = Math.PI + (i / 9) * Math.PI;
      const a1 = a0 + Math.PI / 18;
      ctx.lineTo(mx + Math.cos(a0) * S(0.6), my + S(0.12) + Math.sin(a0) * S(0.6));
      ctx.lineTo(mx + Math.cos(a1) * S(0.6), my + S(0.12) + Math.sin(a1) * S(0.6));
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.arc(mx, my + S(0.12), S(0.11), Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#1a0820';
    for (const [dz, h] of [[-0.12, 0.34], [0.1, 0.26]]) {
      const px = X(-0.17 + dz);
      const base = my + S(0.18);
      ctx.fillRect(px - 3, base - S(h), 6, S(h));
      for (let k = 0; k < 7; k++) {
        const a = -Math.PI / 2 + (k - 3) * 0.42;
        ctx.beginPath();
        ctx.ellipse(px + Math.cos(a) * S(0.05), base - S(h) + Math.sin(a) * S(0.03), S(0.06), S(0.012), a, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (def.style === 'legacy') {
    // green marble with brass orrery rings
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = '#e8e2c8';
    for (let i = 0; i < 14; i++) {
      ctx.lineWidth = 1 + r() * 2;
      ctx.beginPath();
      let x = r() * W;
      let y = r() * H * 0.6;
      ctx.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        x += (r() - 0.4) * 90;
        y += r() * 70;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = col.trim;
    ctx.lineWidth = 6;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(mx, my, S(0.2 - i * 0.05), S(0.07 - i * 0.012), -0.35 + i * 0.4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = col.trim;
    ctx.beginPath();
    ctx.arc(mx, my, S(0.035), 0, Math.PI * 2);
    ctx.fill();
    for (const [a, rr] of [[0.4, 0.2], [2.3, 0.15], [4.1, 0.1]]) {
      ctx.fillStyle = col.glow;
      ctx.beginPath();
      ctx.arc(mx + Math.cos(a) * S(rr), my + Math.sin(a) * S(rr * 0.33), S(0.016), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (def.style === 'town') {
    // skyline with lit windows over a dance-floor grid
    const base = my + S(0.16);
    for (let i = 0; i < 7; i++) {
      const bw = S(0.05 + r() * 0.03);
      const bh = S(0.12 + r() * 0.22);
      const bx = X(-0.38) + (backIsLeft ? 1 : -1) * i * S(0.065) - (backIsLeft ? 0 : bw);
      ctx.fillStyle = shade(col.cabinet, -0.5);
      ctx.fillRect(bx, base - bh, bw, bh);
      ctx.fillStyle = i % 2 ? col.glow : col.trim;
      for (let wy = base - bh + 8; wy < base - 6; wy += 14) for (let wx = bx + 5; wx < bx + bw - 6; wx += 11) if (r() > 0.35) ctx.fillRect(wx, wy, 5, 7);
    }
    const tiles = ['#ff2fa8', '#22f3ff', '#c6ff1a', '#fff23a'];
    for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) {
      ctx.fillStyle = tiles[(i + j) % 4];
      ctx.globalAlpha = 0.8;
      const z0 = -0.38 + i * 0.055;
      ctx.fillRect(Math.min(X(z0), X(z0 + 0.05)), base + 6 + j * S(0.05), Math.abs(X(z0 + 0.05) - X(z0)) - 3, S(0.045));
    }
    ctx.globalAlpha = 1;
  } else if (def.style === 'spectral') {
    // prismatic light rays from a crystal
    const hues = ['#ff5e5e', '#ff8a1f', '#fff23a', '#c6ff1a', '#22f3ff', '#8a3dff', '#ff4fd8'];
    for (let i = 0; i < hues.length; i++) {
      ctx.fillStyle = hues[i];
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.moveTo(mx, my);
      const a = -Math.PI * 0.95 + i * 0.16;
      ctx.lineTo(mx + Math.cos(a) * S(0.7), my + Math.sin(a) * S(0.7));
      ctx.lineTo(mx + Math.cos(a + 0.09) * S(0.7), my + Math.sin(a + 0.09) * S(0.7));
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#e9e4ff';
    ctx.beginPath();
    ctx.moveTo(mx, my - S(0.12));
    ctx.lineTo(mx + S(0.06), my);
    ctx.lineTo(mx, my + S(0.12));
    ctx.lineTo(mx - S(0.06), my);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = col.glow;
    ctx.lineWidth = 3;
    ctx.stroke();
  } else {
    // default: big googie starburst
    ctx.fillStyle = col.glow;
    starburst(ctx, mx, my, S(0.22), 8, 0.14);
    ctx.fill();
    ctx.fillStyle = col.accent;
    starburst(ctx, mx, my, S(0.12), 4, 0.2);
    ctx.fill();
  }

  // atomic sparkles
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 ? col.glow : col.accent;
    ctx.globalAlpha = 0.5 + r() * 0.5;
    starburst(ctx, r() * W, r() * H, 5 + r() * 14, r() < 0.5 ? 4 : 8, 0.15);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // boomerang swooshes sweeping from the back up toward the control panel
  [col.glow, col.accent, col.trim].forEach((cc, i) => {
    ctx.strokeStyle = cc;
    ctx.lineWidth = 16 - i * 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(X(-0.38), Y(0.12 + i * 0.07));
    ctx.bezierCurveTo(X(-0.1), Y(0.05 + i * 0.07), X(0.1), Y(0.55 + i * 0.05), X(0.28), Y(0.78 + i * 0.03));
    ctx.stroke();
  });
  // ringed planet near the front
  const px = X(0.12);
  const py = Y(0.3);
  ctx.fillStyle = col.accent;
  ctx.beginPath();
  ctx.arc(px, py, S(0.06), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(px, py, S(0.1), S(0.025), -0.3, 0, Math.PI * 2);
  ctx.stroke();

  // horizontal title banner across the lower body (reads normally from either side)
  const fam = def.style === 'legacy' || def.style === 'spectral' ? FONTS.serif : def.style === 'califa' || def.style === 'town' ? FONTS.comic : FONTS.sign;
  const title = def.style === 'legacy' || def.style === 'spectral' ? def.title : def.title.toUpperCase();
  const bandTop = Y(0.62);
  const bandH = S(0.2);
  const left = Math.min(X(-0.38), X(0.27));
  const width = Math.abs(X(0.27) - X(-0.38));
  ctx.fillStyle = 'rgba(10,4,26,0.78)';
  roundRect(ctx, left, bandTop, width, bandH, 26);
  ctx.fill();
  ctx.strokeStyle = col.trim;
  ctx.lineWidth = 5;
  ctx.stroke();
  const words = title.split(' ');
  const lines = words.length > 1 && fitFont(ctx, title, fam, width - 30, 64, '700', def.style === 'califa') < 44 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [title];
  lines.forEach((ln, i) => {
    const size = Math.min(64, fitFont(ctx, ln, fam, width - 34, 64, '700', def.style === 'califa'));
    const cy = bandTop + bandH * (lines.length === 1 ? 0.5 : 0.3 + i * 0.42);
    glowText(ctx, ln, left + width / 2, cy, { font: fam, size, color: '#fff', glow: col.glow, glowBlur: 14, stroke: shade(col.cabinet, -0.6), strokeWidth: 6, italic: def.style === 'califa' });
  });
  if (def.subtitle) {
    const s2 = fitFont(ctx, def.subtitle.toUpperCase(), FONTS.tech, width - 40, 26);
    glowText(ctx, def.subtitle.toUpperCase(), left + width / 2, bandTop + bandH + 26, { font: FONTS.tech, size: s2, color: col.trim, glow: col.accent, glowBlur: 6 });
  }
  const tex = toTexture(c);
  // the game's own logo replaces the lettered banner once it loads (never mirrored: drawn upright in canvas space)
  if (def.art?.logo) {
    const logo = new Image();
    logo.onload = () => {
      const boxW = width + 40;
      const boxH = S(0.42);
      const k = Math.min(boxW / logo.width, boxH / logo.height);
      const dw = logo.width * k;
      const dh = logo.height * k;
      const cy = bandTop + bandH / 2;
      // repaint the band area from the base gradient, then the logo with a soft glow
      ctx.save();
      ctx.fillStyle = g;
      ctx.fillRect(left - 30, cy - boxH / 2 - 10, width + 60, boxH + 60);
      ctx.shadowColor = col.glow;
      ctx.shadowBlur = 24;
      ctx.drawImage(logo, left + width / 2 - dw / 2, cy - dh / 2, dw, dh);
      ctx.restore();
      tex.needsUpdate = true;
    };
    logo.src = def.art.logo;
  }
  return tex;
}

/** Attract screen canvas for a coming-soon / open cabinet. */
function makeScreen(def: MachineDef) {
  const [c, ctx] = makeCanvas(320, 256);
  const tex = toTexture(c);
  const col = def.colors;
  const [sl, sctx] = makeCanvas(320, 256);
  for (let y = 0; y < 256; y += 3) {
    sctx.fillStyle = 'rgba(0,0,0,0.28)';
    sctx.fillRect(0, y, 320, 1);
  }
  const vg = sctx.createRadialGradient(160, 128, 80, 160, 128, 200);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.7)');
  sctx.fillStyle = vg;
  sctx.fillRect(0, 0, 320, 256);
  // real attract art (key art / posters): cycle through it with a slow cross-fade
  const urls = def.art?.screens?.length ? def.art.screens : def.art?.screen ? [def.art.screen] : [];
  const arts = urls.map((u) => {
    const im = new Image();
    im.src = u;
    return im;
  });
  const ready = (im: HTMLImageElement) => im.complete && im.naturalWidth > 0;
  const r = rng(def.index * 13 + 5);
  const stars = Array.from({ length: 40 }, () => [r() * 320, r() * 256, r() * 2 + 0.5]);
  let last = -1;
  const draw = (t: number) => {
    const f = Math.floor(t * 6);
    if (f === last) return;
    last = f;
    ctx.fillStyle = shade(col.cabinet, -0.7);
    ctx.fillRect(0, 0, 320, 256);
    const shown = arts.filter(ready);
    if (shown.length) {
      // 6 s per image, 1.2 s fade: gentle, no flashing
      const per = 6;
      const k = Math.floor(t / per) % shown.length;
      const phase = t % per;
      ctx.globalAlpha = 1;
      ctx.drawImage(shown[k], 0, 0, 320, 256);
      if (shown.length > 1 && phase > per - 1.2) {
        ctx.globalAlpha = (phase - (per - 1.2)) / 1.2;
        ctx.drawImage(shown[(k + 1) % shown.length], 0, 0, 320, 256);
        ctx.globalAlpha = 1;
      }
      // footer band for the call to action
      ctx.fillStyle = 'rgba(8,2,20,0.82)';
      ctx.fillRect(0, 206, 320, 50);
      const blink = Math.floor(t * 1.2) % 2 === 0;
      if (def.status === 'live') glowText(ctx, 'FREE PLAY', 62, 232, { font: FONTS.tech, size: 15, color: DAYGLOW.lime });
      if (blink) glowText(ctx, def.status === 'live' ? 'PRESS START' : 'COMING SOON', 212, 232, { font: FONTS.sign, size: 22, color: DAYGLOW.yellow, glow: col.accent, glowBlur: 10 });
      ctx.drawImage(sl, 0, 0);
      tex.needsUpdate = true;
      return;
    }
    for (const s of stars) {
      const y = (s[1] + t * 12 * s[2]) % 256;
      ctx.fillStyle = s[2] > 2 ? col.glow : '#ffffff';
      ctx.fillRect(s[0], y, s[2], s[2]);
    }
    const fam = def.style === 'legacy' || def.style === 'spectral' ? FONTS.serif : def.style === 'califa' || def.style === 'town' ? FONTS.comic : FONTS.sign;
    const size = fitFont(ctx, def.title, fam, 290, 54, '700', def.style === 'califa');
    glowText(ctx, def.title, 160, 92 + Math.sin(t * 1.2) * 4, { font: fam, size, color: '#fff', glow: col.glow, glowBlur: 14, italic: def.style === 'califa' });
    if (def.subtitle) glowText(ctx, def.subtitle.toUpperCase(), 160, 140, { font: FONTS.tech, size: 18, color: col.trim });
    const blinkOn = Math.floor(t * 1.2) % 2 === 0; // 0.6 Hz: gentle, far under strobe range
    const msg = def.status === 'open' ? 'BAY OPEN' : def.status === 'live' ? 'PRESS START' : 'COMING SOON';
    if (def.status === 'live') glowText(ctx, 'FREE PLAY', 160, 170, { font: FONTS.tech, size: 16, color: DAYGLOW.lime });
    if (blinkOn) glowText(ctx, msg, 160, 200, { font: FONTS.sign, size: 26, color: DAYGLOW.yellow, glow: col.accent, glowBlur: 10 });
    glowText(ctx, "EVO'S ARCADE", 160, 238, { font: FONTS.tech, size: 12, color: '#bbb' });
    ctx.drawImage(sl, 0, 0);
    tex.needsUpdate = true;
  };
  draw(0);
  return { tex, draw };
}

export function buildUpright(def: MachineDef): MachineRuntime {
  const root = new Group();
  root.name = `upright-${def.id}`;
  const col = def.colors;
  if (def.status === 'open') return buildOpenUprightBay(def, root);

  // body: extruded side profile
  const body = new ExtrudeGeometry(profileShape(), { depth: WD, bevelEnabled: false });
  body.rotateY(-Math.PI / 2);
  body.translate(WD / 2, 0, 0);
  add(root, body, paint(shade(col.cabinet, -0.2), 0.35, 0.1));

  // side art panels
  const sideGeo = new ShapeGeometry(profileShape());
  const uv = sideGeo.attributes.uv;
  const pos = sideGeo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + 0.4) / 0.83, pos.getY(i) / 1.86);
  sideGeo.rotateY(-Math.PI / 2);
  // left side (x < 0) is seen from -X where the cabinet front is on the viewer's right;
  // the right side gets its own mirrored-layout texture so neither side reads backwards
  const leftMat = new MeshStandardMaterial({ map: sideArtTexture(def, true), roughness: 0.32, metalness: 0.1, side: DoubleSide });
  const rightMat = new MeshStandardMaterial({ map: sideArtTexture(def, false), roughness: 0.32, metalness: 0.1, side: DoubleSide });
  add(root, sideGeo.clone().translate(-WD / 2 - 0.003, 0, 0), leftMat, undefined, undefined, false);
  const rightGeo = sideGeo.clone();
  const ruv = rightGeo.attributes.uv;
  for (let i = 0; i < ruv.count; i++) ruv.setX(i, 1 - ruv.getX(i));
  add(root, rightGeo.translate(WD / 2 + 0.003, 0, 0), rightMat, undefined, undefined, false);

  // LED T-molding along both profile edges
  for (const sx of [-1, 1]) {
    const pts = PROFILE.map(([z, y]) => v(sx * (WD / 2 + 0.006), y, z));
    root.add(neonTube(pts, col.glow, 0.006, true, 2.6, 0.18));
  }

  // marquee (lit)
  const mTex = def.art?.marquee ? artTexture(def.art.marquee, 1024, 320, 'cover') : marqueeTexture(def.title, '', col, def.style);
  const marquee = new Mesh(new PlaneGeometry(WD - 0.04, 0.24), new MeshBasicMaterial({ map: mTex, toneMapped: false }));
  marquee.position.set(0, 1.66, 0.252);
  root.add(marquee);
  add(root, new BoxGeometry(WD, 0.012, 0.02), MAT.chrome, [0, 1.535, 0.25]);
  add(root, new BoxGeometry(WD, 0.012, 0.02), MAT.chrome, [0, 1.785, 0.25]);

  // screen bezel + CRT
  const tilt = -Math.atan2(0.12, 0.54);
  add(root, new PlaneGeometry(WD - 0.02, 0.58), MAT.blackGloss, [0, 1.21, 0.143], [tilt, 0, 0]);
  const screen = makeScreen(def);
  const crt = new Mesh(new PlaneGeometry(0.5, 0.4), new MeshBasicMaterial({ map: screen.tex, toneMapped: false }));
  crt.position.set(0, 1.215, 0.146);
  crt.rotation.x = tilt;
  root.add(crt);
  const crtGlass = new Mesh(new PlaneGeometry(0.52, 0.42), MAT.crtGlass);
  crtGlass.position.set(0, 1.215, 0.152);
  crtGlass.rotation.x = tilt;
  root.add(crtGlass);
  // screen light spill on the control panel
  const spill = glowPlane(0.7, 0.5, col.glow, 0.18);
  spill.position.set(0, 0.9, 0.34);
  spill.rotation.x = -Math.PI / 2 + 0.45;
  root.add(spill);

  // control panel
  const cp = new Group();
  cp.position.set(0, 0.892, 0.315);
  cp.rotation.x = Math.atan2(0.1, 0.23);
  root.add(cp);
  add(cp, new PlaneGeometry(WD - 0.01, 0.25), paint(shade(col.cabinet, 0.1), 0.3, 0.1), [0, 0.001, 0], [-Math.PI / 2, 0, 0]);
  add(cp, new CylinderGeometry(0.03, 0.03, 0.006, 16), MAT.blackPlastic, [-0.18, 0.004, 0]);
  add(cp, new CylinderGeometry(0.005, 0.005, 0.07, 8), MAT.brushed, [-0.18, 0.035, 0]);
  add(cp, new SphereGeometry(0.019, 16, 12), paint(col.accent, 0.25, 0), [-0.18, 0.072, 0]);
  const btnCols = [col.glow, col.accent, col.trim, DAYGLOW.pink, DAYGLOW.lime, DAYGLOW.cyan];
  for (let i = 0; i < 6; i++) {
    const bx = -0.04 + (i % 3) * 0.06;
    const bz = (i < 3 ? -0.035 : 0.035) + (i % 3) * -0.008;
    add(cp, new CylinderGeometry(0.014, 0.014, 0.012, 16), paint(btnCols[i], 0.2, 0.05), [bx, 0.008, bz]);
    add(cp, new CylinderGeometry(0.018, 0.018, 0.003, 16), MAT.blackPlastic, [bx, 0.002, bz]);
  }
  const startMat = def.status === 'live' ? glow('#fff07a', 1.4) : paint('#ffffff', 0.2);
  add(cp, new CylinderGeometry(0.009, 0.009, 0.01, 12), startMat, [0.2, 0.006, -0.06]);
  add(cp, new CylinderGeometry(0.009, 0.009, 0.01, 12), startMat, [0.24, 0.006, -0.06]);
  add(root, new BoxGeometry(WD - 0.01, 0.04, 0.012), MAT.blackGloss, [0, 0.82, 0.432]);

  // coin door + kick plate
  const coinMat = new MeshStandardMaterial({ map: coinDoorTexture(col.trim), roughness: 0.4, metalness: 0.4, emissive: new Color('#ffffff'), emissiveIntensity: 0.25 });
  coinMat.emissiveMap = coinMat.map;
  add(root, new BoxGeometry(0.26, 0.26, 0.012), coinMat, [0, 0.4, 0.306], undefined, false);
  add(root, new PlaneGeometry(WD - 0.02, 0.1), MAT.blackPlastic, [0, 0.06, 0.302]);
  add(root, new BoxGeometry(WD + 0.01, 0.025, 0.71), MAT.blackPlastic, [0, 0.012, -0.05]);

  const pool = glowPlane(1.4, 1.5, col.glow, 0.42);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.012, 0.15);
  root.add(pool);

  const hit = new Mesh(new BoxGeometry(WD + 0.1, 1.9, 0.92), MAT.hitbox);
  hit.position.set(0, 0.95, 0);
  hit.userData.batch = false;
  root.add(hit);

  return {
    def,
    root,
    hitTarget: hit,
    promptAnchor: new Vector3(0, 2.05, 0.25),
    standPoint: new Vector3(0, 0, 0.95),
    update(t, near) {
      if (near) screen.draw(t + def.index);
    },
  };
}

function buildOpenUprightBay(def: MachineDef, root: Group): MachineRuntime {
  const col = def.colors;
  const lineMat = new LineBasicMaterial({ color: new Color(col.glow).multiplyScalar(1.4), toneMapped: false, transparent: true, opacity: 0.85 });
  const ghost = new Group();
  ghost.userData.dynamic = true;
  root.add(ghost);
  const body = new ExtrudeGeometry(profileShape(), { depth: WD, bevelEnabled: false });
  body.rotateY(-Math.PI / 2);
  body.translate(WD / 2, 0, 0);
  ghost.add(new LineSegments(new EdgesGeometry(body, 20), lineMat));
  ghost.add(new Mesh(body, new MeshBasicMaterial({ color: col.glow, transparent: true, opacity: 0.05, depthWrite: false, side: DoubleSide })));
  const screen = makeScreen(def);
  const crt = new Mesh(new PlaneGeometry(0.5, 0.4), new MeshBasicMaterial({ map: screen.tex, toneMapped: false, transparent: true, opacity: 0.8 }));
  crt.position.set(0, 1.215, 0.146);
  crt.rotation.x = -Math.atan2(0.12, 0.54);
  ghost.add(crt);
  const outline = new LineSegments(new EdgesGeometry(new BoxGeometry(WD + 0.3, 0.001, 1.1)), new LineBasicMaterial({ color: new Color(col.accent).multiplyScalar(1.3), toneMapped: false }));
  outline.position.y = 0.01;
  root.add(outline);
  const pool = glowPlane(1.2, 1.3, col.glow, 0.22);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.012;
  root.add(pool);
  const hit = new Mesh(new BoxGeometry(WD + 0.1, 1.9, 0.92), MAT.hitbox);
  hit.position.y = 0.95;
  root.add(hit);
  return {
    def,
    root,
    hitTarget: hit,
    promptAnchor: new Vector3(0, 2.05, 0.25),
    standPoint: new Vector3(0, 0, 0.95),
    update(t, near) {
      if (!near) return;
      lineMat.opacity = 0.55 + 0.3 * Math.sin(t * 1.6 + 1);
      screen.draw(t);
    },
  };
}
