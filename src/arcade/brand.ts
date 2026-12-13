/**
 * Brand marks on the walls: the XRGuide logo as a softly glowing, see-through
 * acrylic sign, and the Realitycraft gem as a backlit badge.
 */
import { AdditiveBlending, Color, Group, Mesh, MeshBasicMaterial, PlaneGeometry } from '@iwsdk/core';
import { ROOM } from './room.js';
import { makeCanvas, toTexture } from './textures.js';

type Mark = {
  url: string;
  /** Width in metres; height follows the image. */
  width: number;
  pos: [number, number, number];
  rotY: number;
  opacity: number;
  glow: string[];
  glowStrength: number;
};

const MARKS: Mark[] = [
  // left wall, past the pinball row: visible from the lounge and the dance floor
  { url: 'art/brand/xrguide-logo.png', width: 1.9, pos: [ROOM.x0 + 0.035, 2.35, -12.7], rotY: Math.PI / 2, opacity: 0.86, glow: ['#ffc65a', '#ff2f5a'], glowStrength: 0.95 },
  // right wall, between the clock and the snack bar
  { url: 'art/brand/realitycraft-gem.png', width: 1.0, pos: [ROOM.x1 - 0.035, 2.3, -14.7], rotY: -Math.PI / 2, opacity: 0.95, glow: ['#22f3ff', '#ff2fa8'], glowStrength: 0.6 },
];

function buildMark(mk: Mark, root: Group, pulses: Array<(t: number) => void>) {
  const g = new Group();
  g.position.set(...mk.pos);
  g.rotation.y = mk.rotY;
  g.userData.dynamic = true; // its glow breathes, keep it out of the static batch
  root.add(g);
  const logoMat = new MeshBasicMaterial({ transparent: true, opacity: mk.opacity, depthWrite: false, toneMapped: false, color: new Color(1.08, 1.08, 1.08) });
  const logo = new Mesh(new PlaneGeometry(1, 1), logoMat);
  logo.position.z = 0.02;
  const glowMat = new MeshBasicMaterial({ transparent: true, opacity: mk.glowStrength, depthWrite: false, toneMapped: false, blending: AdditiveBlending });
  const halo = new Mesh(new PlaneGeometry(1, 1), glowMat);
  halo.position.z = 0.008;
  g.add(halo, logo);
  g.visible = false;

  const img = new Image();
  img.onload = () => {
    const ar = img.height / img.width;
    const h = mk.width * ar;
    logo.scale.set(mk.width, h, 1);
    halo.scale.set(mk.width * 1.35, h * 1.35, 1);
    // sharp logo at the image's own aspect
    const [lc, lctx] = makeCanvas(512, Math.round(512 * ar));
    lctx.drawImage(img, 0, 0, lc.width, lc.height);
    logoMat.map = toTexture(lc);
    logoMat.needsUpdate = true;
    // glow: the logo's silhouette, tinted and blurred, a little larger than the logo
    const [gc, gctx] = makeCanvas(512, Math.round(512 * ar));
    const pad = 0.13;
    const grad = gctx.createLinearGradient(0, 0, gc.width, gc.height);
    mk.glow.forEach((c, i) => grad.addColorStop(i / Math.max(1, mk.glow.length - 1), c));
    gctx.filter = 'blur(22px)';
    gctx.drawImage(img, gc.width * pad, gc.height * pad, gc.width * (1 - 2 * pad), gc.height * (1 - 2 * pad));
    gctx.filter = 'none';
    gctx.globalCompositeOperation = 'source-in';
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, gc.width, gc.height);
    gctx.globalCompositeOperation = 'source-over';
    glowMat.map = toTexture(gc);
    glowMat.needsUpdate = true;
    g.visible = true;
  };
  img.onerror = () => console.warn('[arcade] brand art missing', mk.url);
  img.src = mk.url;

  // a slow breath (about 8 s per cycle): soft, never flashing
  const phase = mk.pos[2];
  pulses.push((t) => {
    glowMat.opacity = mk.glowStrength * (0.82 + 0.18 * Math.sin(t * 0.78 + phase));
  });
}

export function buildBrandMarks(root: Group): (t: number) => void {
  const pulses: Array<(t: number) => void> = [];
  for (const mk of MARKS) buildMark(mk, root, pulses);
  return (t) => {
    for (const p of pulses) p(t);
  };
}
