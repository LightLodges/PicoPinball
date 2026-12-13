/**
 * The player's own touches on the walls:
 *  - their neon name sign (back wall, above the starlight booths)
 *  - up to 3 visitors' signs beneath it when in a room with others
 *  - up to 4 framed pieces of their own art by the entrance
 * Signs glow steadily (no flicker or strobe).
 */
import { AdditiveBlending, BoxGeometry, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Texture } from '@iwsdk/core';
import type { SignSpec, SignStyle } from '../custom/clean.js';
import { MAT, paint } from './kit.js';
import { ROOM } from './room.js';
import { DAYGLOW, FONTS, fitFont, glowText, makeCanvas, roundRect, toTexture } from './textures.js';

const STYLE_FONT: Record<SignStyle, { font: string; italic: boolean }> = {
  neon: { font: FONTS.sign, italic: false },
  script: { font: FONTS.comic, italic: true },
  retro: { font: FONTS.tech, italic: false },
  serif: { font: FONTS.serif, italic: true },
};

function drawSign(ctx: CanvasRenderingContext2D, w: number, h: number, spec: SignSpec, dim = false) {
  ctx.clearRect(0, 0, w, h);
  const c = spec.color;
  ctx.fillStyle = dim ? 'rgba(10,4,26,0.35)' : 'rgba(10,4,26,0.72)';
  roundRect(ctx, 10, 10, w - 20, h - 20, h * 0.28);
  ctx.fill();
  ctx.save();
  ctx.shadowColor = c;
  ctx.shadowBlur = dim ? 6 : 22;
  ctx.strokeStyle = c;
  ctx.globalAlpha = dim ? 0.45 : 1;
  ctx.lineWidth = Math.max(4, h * 0.028);
  roundRect(ctx, 18, 18, w - 36, h - 36, h * 0.24);
  ctx.stroke();
  ctx.restore();
  const st = STYLE_FONT[spec.style] ?? STYLE_FONT.neon;
  const size = Math.min(h * 0.56, fitFont(ctx, spec.text, st.font, w - h * 0.6, h * 0.56, '700', st.italic));
  ctx.globalAlpha = dim ? 0.4 : 1;
  glowText(ctx, spec.text, w / 2, h / 2 + size * 0.04, { font: st.font, size, color: '#fff', glow: c, glowBlur: dim ? 8 : 26, italic: st.italic });
  ctx.globalAlpha = 1;
}

class NeonSign {
  readonly group = new Group();
  private ctx: CanvasRenderingContext2D;
  private tex: ReturnType<typeof toTexture>;
  private glowMat: MeshBasicMaterial;
  private key = '';
  constructor(
    private w: number,
    private h: number,
    px: number,
  ) {
    const [c, ctx] = makeCanvas(px, Math.round((px * h) / w));
    this.ctx = ctx;
    this.tex = toTexture(c);
    const face = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, toneMapped: false }));
    face.position.z = 0.02;
    this.glowMat = new MeshBasicMaterial({ color: '#ff2fa8', transparent: true, opacity: 0.16, depthWrite: false, toneMapped: false, blending: AdditiveBlending });
    const glow = new Mesh(new PlaneGeometry(w * 1.25, h * 1.9), this.glowMat);
    glow.position.z = 0.008;
    this.group.add(glow, face);
  }
  set(spec: SignSpec | null, placeholder?: SignSpec) {
    const s = spec ?? placeholder ?? null;
    this.group.visible = !!s;
    if (!s) return;
    const key = `${s.text}|${s.color}|${s.style}|${spec ? 1 : 0}`;
    if (key === this.key) return;
    this.key = key;
    drawSign(this.ctx, this.ctx.canvas.width, this.ctx.canvas.height, s, !spec);
    this.tex.needsUpdate = true;
    this.glowMat.color.set(s.color);
    this.glowMat.opacity = spec ? 0.16 : 0.05;
  }
}

class ArtFrame {
  readonly group = new Group();
  private pic: Mesh;
  private picMat: MeshBasicMaterial;
  private empty: Texture;
  private url: string | null = null;
  constructor(
    private maxW: number,
    private maxH: number,
  ) {
    const [c, ctx] = makeCanvas(512, 384);
    ctx.fillStyle = 'rgba(18,6,43,0.85)';
    ctx.fillRect(0, 0, 512, 384);
    ctx.setLineDash([14, 10]);
    ctx.strokeStyle = '#8a3dff';
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, 484, 356);
    glowText(ctx, 'YOUR ART HERE', 256, 176, { font: FONTS.sign, size: 44, color: '#d9d2f5', glow: DAYGLOW.violet, glowBlur: 10 });
    glowText(ctx, 'My Arcade › Art', 256, 236, { font: FONTS.tech, size: 26, color: '#9d93c9' });
    this.empty = toTexture(c);
    this.picMat = new MeshBasicMaterial({ map: this.empty, toneMapped: false, side: DoubleSide, color: new Color(0.95, 0.95, 0.95) });
    this.pic = new Mesh(new PlaneGeometry(1, 1), this.picMat);
    this.pic.position.z = 0.035;
    this.group.add(this.pic);
    this.layout(maxW, maxW * 0.75, true);
  }
  private frameParts: Mesh[] = [];
  private layout(w: number, h: number, empty: boolean) {
    for (const m of this.frameParts) this.group.remove(m);
    this.frameParts = [];
    this.pic.scale.set(w, h, 1);
    const t = 0.05;
    const mat = empty ? paint('#3a2a6a', 0.4, 0.2) : MAT.chrome;
    for (const [x, y, sw, sh] of [
      [0, h / 2 + t / 2, w + 2 * t, t],
      [0, -h / 2 - t / 2, w + 2 * t, t],
      [-w / 2 - t / 2, 0, t, h],
      [w / 2 + t / 2, 0, t, h],
    ]) {
      const m = new Mesh(new BoxGeometry(sw, sh, 0.05), mat);
      m.position.set(x, y, 0.025);
      this.group.add(m);
      this.frameParts.push(m);
    }
    // picture light spill above
    const spill = new Mesh(new PlaneGeometry(w * 1.1, 0.5), new MeshBasicMaterial({ color: '#fff1c8', transparent: true, opacity: empty ? 0.03 : 0.09, depthWrite: false, blending: AdditiveBlending }));
    spill.position.set(0, h / 2 + 0.15, 0.01);
    this.group.add(spill);
    this.frameParts.push(spill);
  }
  set(blob: Blob | null) {
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = null;
    if (!blob) {
      this.picMat.map = this.empty;
      this.picMat.needsUpdate = true;
      this.layout(this.maxW, this.maxW * 0.75, true);
      return;
    }
    const url = (this.url = URL.createObjectURL(blob));
    const img = new Image();
    img.onload = () => {
      if (this.url !== url) return;
      const k = Math.min(this.maxW / img.width, this.maxH / img.height);
      const tex = new Texture(img);
      tex.colorSpace = SRGBColorSpace;
      tex.needsUpdate = true;
      this.picMat.map = tex;
      this.picMat.needsUpdate = true;
      this.layout(img.width * k, img.height * k, false);
    };
    img.src = url;
  }
}

export class CustomDecor {
  readonly root = new Group();
  private mine: NeonSign;
  private guests: NeonSign[] = [];
  private frames: ArtFrame[] = [];

  constructor() {
    this.root.name = 'my-arcade';
    this.root.userData.dynamic = true;
    const { x0, x1, z0 } = ROOM;
    // the player's own sign: back wall above the starlight booths
    this.mine = new NeonSign(3.3, 0.82, 1024);
    this.mine.group.position.set(-6.05, 2.85, z0 + 0.05);
    this.root.add(this.mine.group);
    // visitors' signs in a row beneath it
    for (const x of [-7.75, -6.05, -4.35]) {
      const s = new NeonSign(1.55, 0.4, 512);
      s.group.position.set(x, 2.03, z0 + 0.05);
      s.set(null);
      this.guests.push(s);
      this.root.add(s.group);
    }
    // art by the entrance: two frames on each side wall, before the first bays
    const spots: Array<[number, number, number]> = [
      [x0 + 0.04, -0.3, Math.PI / 2],
      [x0 + 0.04, -1.85, Math.PI / 2],
      [x1 - 0.04, -0.3, -Math.PI / 2],
      [x1 - 0.04, -1.85, -Math.PI / 2],
    ];
    for (const [x, z, ry] of spots) {
      const f = new ArtFrame(1.15, 0.95);
      f.group.position.set(x, 2.15, z);
      f.group.rotation.y = ry;
      this.frames.push(f);
      this.root.add(f.group);
    }
    this.setMySign(null);
  }

  setMySign(spec: SignSpec | null) {
    this.mine.set(spec, { text: 'YOUR NAME HERE', color: DAYGLOW.violet, style: 'neon' });
  }

  setGuestSigns(list: SignSpec[]) {
    this.guests.forEach((g, i) => g.set(list[i] ?? null));
  }

  setArt(blobs: Blob[]) {
    this.frames.forEach((f, i) => f.set(blobs[i] ?? null));
  }
}
