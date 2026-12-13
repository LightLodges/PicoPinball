/**
 * Canvas-generated textures for Evo's Arcade.
 * Everything here is procedural so the arcade loads fast on Pico / Quest and
 * survives hosts (like VIVERSE) that are fussy about asset preloading.
 */
import {
  CanvasTexture,
  ClampToEdgeWrapping,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
  Texture,
  TextureLoader,
} from '@iwsdk/core';

export const DAYGLOW = {
  pink: '#ff2fa8',
  lime: '#c6ff1a',
  cyan: '#22f3ff',
  orange: '#ff8a1f',
  yellow: '#fff23a',
  violet: '#8a3dff',
  navy: '#0b0626',
  plum: '#1a0b3d',
  cream: '#fff4d6',
};
const GLOWS = [DAYGLOW.pink, DAYGLOW.lime, DAYGLOW.cyan, DAYGLOW.orange, DAYGLOW.yellow, DAYGLOW.violet];

export const FONTS = {
  sign: "'Audiowide', 'Trebuchet MS', sans-serif",
  comic: "'Bangers', 'Impact', sans-serif",
  tech: "'ChakraPetch', 'Arial', sans-serif",
  serif: "'Spectral', Georgia, serif",
  mono: "'SpaceMono', monospace",
};

/** Load the open-licensed fonts that ship with the tables (OFL). */
export async function loadArcadeFonts(): Promise<void> {
  const faces: Array<[string, string, string]> = [
    ['Audiowide', 'tables/evoland/assets/fonts/Audiowide-Regular.ttf', '400'],
    ['Bangers', 'tables/signal/assets/fonts/Bangers-Regular.ttf', '400'],
    ['ChakraPetch', 'tables/evoland/assets/fonts/ChakraPetch-Bold.ttf', '700'],
    ['Spectral', 'tables/lodger/assets/fonts/Spectral-Bold.ttf', '700'],
    ['SpaceMono', 'tables/lodger/assets/fonts/SpaceMono-Bold.ttf', '700'],
  ];
  await Promise.all(
    faces.map(async ([family, url, weight]) => {
      try {
        const face = new FontFace(family, `url(${url})`, { weight });
        await face.load();
        document.fonts.add(face);
      } catch (err) {
        console.warn('[arcade] font failed', family, err);
      }
    }),
  );
}

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

export function toTexture(c: HTMLCanvasElement, repeat?: [number, number], srgb = true): CanvasTexture {
  const t = new CanvasTexture(c);
  if (srgb) t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  if (repeat) {
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  } else {
    t.wrapS = t.wrapT = ClampToEdgeWrapping;
  }
  return t;
}

const loader = new TextureLoader();
const cache = new Map<string, Texture>();
export function loadTexture(url: string): Texture {
  let t = cache.get(url);
  if (!t) {
    t = loader.load(url);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 4;
    cache.set(url, t);
  }
  return t;
}

/** Seeded random so the arcade looks the same for everyone in a room. */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- motifs
export function starburst(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, points = 8, inner = 0.18) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * inner;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
}

export function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.closePath();
}

export function boomerang(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(-s, s * 0.35);
  ctx.quadraticCurveTo(-s * 0.2, -s * 0.15, 0, -s * 0.55);
  ctx.quadraticCurveTo(s * 0.2, -s * 0.15, s, s * 0.35);
  ctx.quadraticCurveTo(s * 0.15, s * 0.05, 0, -s * 0.18);
  ctx.quadraticCurveTo(-s * 0.15, s * 0.05, -s, s * 0.35);
  ctx.closePath();
  ctx.restore();
}

function atom(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, lw: number) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.34, (i * Math.PI) / 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.14, 0, Math.PI * 2);
  ctx.fill();
}

/** Draw a motif wrapped across tile edges so repeats are seamless. */
function wrapped(w: number, h: number, x: number, y: number, pad: number, fn: (x: number, y: number) => void) {
  for (const dx of [-w, 0, w]) {
    for (const dy of [-h, 0, h]) {
      const px = x + dx;
      const py = y + dy;
      if (px > -pad && px < w + pad && py > -pad && py < h + pad) fn(px, py);
    }
  }
}

// ---------------------------------------------------------------- carpet
/** Classic blacklight arcade carpet: map + emissive pair. */
export function carpetTextures(): { map: CanvasTexture; glow: CanvasTexture } {
  const S = 1024;
  const [c, ctx] = makeCanvas(S, S);
  const [g, gtx] = makeCanvas(S, S);
  ctx.fillStyle = '#0a0520';
  ctx.fillRect(0, 0, S, S);
  gtx.fillStyle = '#000';
  gtx.fillRect(0, 0, S, S);
  // fine fiber noise
  const r0 = rng(7);
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = `rgba(${60 + r0() * 50},${30 + r0() * 30},${110 + r0() * 60},${0.18 + r0() * 0.2})`;
    ctx.fillRect(r0() * S, r0() * S, 2, 2);
  }
  const r = rng(42);
  const draw = (fn: (t: CanvasRenderingContext2D, glowOnly: boolean) => void) => {
    fn(ctx, false);
    fn(gtx, true);
  };
  for (let i = 0; i < 46; i++) {
    const x = r() * S;
    const y = r() * S;
    const col = GLOWS[Math.floor(r() * GLOWS.length)];
    const kind = r();
    const size = 18 + r() * 42;
    const rot = r() * Math.PI * 2;
    draw((t, glowOnly) => {
      t.save();
      wrapped(S, S, x, y, 100, (px, py) => {
        t.fillStyle = col;
        t.strokeStyle = col;
        t.globalAlpha = glowOnly ? 0.95 : 0.85;
        if (kind < 0.25) {
          starburst(t, px, py, size, 8, 0.16);
          t.fill();
        } else if (kind < 0.45) {
          sparkle(t, px, py, size * 0.7);
          t.fill();
        } else if (kind < 0.62) {
          boomerang(t, px, py, size, rot);
          t.fill();
        } else if (kind < 0.78) {
          t.lineWidth = 5;
          t.beginPath();
          t.arc(px, py, size * 0.45, 0, Math.PI * 2);
          t.stroke();
          t.beginPath();
          t.ellipse(px, py, size * 0.95, size * 0.28, rot, 0, Math.PI * 2);
          t.stroke();
        } else if (kind < 0.9) {
          t.lineWidth = 6;
          t.lineCap = 'round';
          t.beginPath();
          for (let k = 0; k <= 24; k++) {
            const u = k / 24;
            const sx = px + (u - 0.5) * size * 2.6;
            const sy = py + Math.sin(u * Math.PI * 3 + rot) * size * 0.3;
            if (k === 0) t.moveTo(sx, sy);
            else t.lineTo(sx, sy);
          }
          t.stroke();
        } else {
          atom(t, px, py, size * 0.9, col, 4);
        }
      });
      t.restore();
    });
  }
  // confetti dots
  for (let i = 0; i < 260; i++) {
    const x = r() * S;
    const y = r() * S;
    const col = GLOWS[Math.floor(r() * GLOWS.length)];
    const rad = 2 + r() * 4;
    draw((t) => {
      t.fillStyle = col;
      t.beginPath();
      t.arc(x, y, rad, 0, Math.PI * 2);
      t.fill();
    });
  }
  return { map: toTexture(c, [7, 7]), glow: toTexture(g, [7, 7]) };
}

// ---------------------------------------------------------------- walls
/** Upper wall mural: violet with googie atomic stars and orbit swooshes. */
export function wallMuralTextures(seed: number, tint: string): { map: CanvasTexture; glow: CanvasTexture } {
  const W = 2048;
  const H = 512;
  const [c, ctx] = makeCanvas(W, H);
  const [g, gtx] = makeCanvas(W, H);
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#120734');
  grad.addColorStop(1, '#2a0f55');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  gtx.fillStyle = '#000';
  gtx.fillRect(0, 0, W, H);
  const r = rng(seed);
  const both = (fn: (t: CanvasRenderingContext2D) => void) => {
    fn(ctx);
    fn(gtx);
  };
  // swooping orbit lines
  for (let i = 0; i < 5; i++) {
    const col = i % 2 ? tint : GLOWS[Math.floor(r() * GLOWS.length)];
    const y0 = 80 + r() * 340;
    const amp = 40 + r() * 90;
    const ph = r() * 6;
    both((t) => {
      t.strokeStyle = col;
      t.lineWidth = 6;
      t.globalAlpha = 0.85;
      t.beginPath();
      for (let x = -20; x <= W + 20; x += 16) {
        const y = y0 + Math.sin((x / W) * Math.PI * 4 + ph) * amp;
        if (x === -20) t.moveTo(x, y);
        else t.lineTo(x, y);
      }
      t.stroke();
      t.globalAlpha = 1;
    });
  }
  for (let i = 0; i < 26; i++) {
    const x = r() * W;
    const y = 40 + r() * (H - 80);
    const col = GLOWS[Math.floor(r() * GLOWS.length)];
    const s = 16 + r() * 46;
    const k = r();
    both((t) => {
      wrapped(W, H, x, y, 80, (px, py) => {
        t.fillStyle = col;
        if (k < 0.5) {
          starburst(t, px, py, s, k < 0.25 ? 4 : 8, 0.14);
          t.fill();
        } else if (k < 0.8) {
          sparkle(t, px, py, s * 0.6);
          t.fill();
        } else {
          atom(t, px, py, s, col, 4);
        }
      });
    });
  }
  return { map: toTexture(c, [1, 1]), glow: toTexture(g, [1, 1]) };
}

/** Glossy tile for the wainscot and the snack bar front. */
export function tileTexture(a: string, b: string, grout = '#05030f'): CanvasTexture {
  const S = 256;
  const [c, ctx] = makeCanvas(S, S);
  ctx.fillStyle = grout;
  ctx.fillRect(0, 0, S, S);
  const n = 4;
  const cell = S / n;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      ctx.fillStyle = (i + j) % 2 ? a : b;
      ctx.fillRect(i * cell + 2, j * cell + 2, cell - 4, cell - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(i * cell + 2, j * cell + 2, cell - 4, (cell - 4) * 0.35);
    }
  }
  return toTexture(c, [1, 1]);
}

/** Ceiling with faint glow-in-the-dark stars. */
export function ceilingTextures(): { map: CanvasTexture; glow: CanvasTexture } {
  const S = 1024;
  const [c, ctx] = makeCanvas(S, S);
  const [g, gtx] = makeCanvas(S, S);
  ctx.fillStyle = '#0c0624';
  ctx.fillRect(0, 0, S, S);
  gtx.fillStyle = '#000';
  gtx.fillRect(0, 0, S, S);
  const r = rng(99);
  for (let i = 0; i < 220; i++) {
    const x = r() * S;
    const y = r() * S;
    const s = r() < 0.1 ? 10 + r() * 12 : 1.5 + r() * 2.5;
    const col = r() < 0.7 ? '#e8f6ff' : GLOWS[Math.floor(r() * GLOWS.length)];
    for (const t of [ctx, gtx]) {
      t.fillStyle = col;
      if (s > 8) {
        sparkle(t, x, y, s);
        t.fill();
      } else {
        t.beginPath();
        t.arc(x, y, s, 0, Math.PI * 2);
        t.fill();
      }
    }
  }
  return { map: toTexture(c, [3, 3]), glow: toTexture(g, [3, 3]) };
}

// ---------------------------------------------------------------- text & signs
export type TextOpts = {
  font?: string;
  size?: number;
  color?: string;
  glow?: string;
  glowBlur?: number;
  stroke?: string;
  strokeWidth?: number;
  bg?: string;
  align?: CanvasTextAlign;
  italic?: boolean;
};

export function fitFont(ctx: CanvasRenderingContext2D, text: string, family: string, maxW: number, start: number, weight = '700', italic = false): number {
  let size = start;
  while (size > 8) {
    ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxW) break;
    size -= 2;
  }
  return size;
}

export function glowText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, o: TextOpts) {
  ctx.save();
  ctx.textAlign = o.align ?? 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${o.italic ? 'italic ' : ''}700 ${o.size ?? 64}px ${o.font ?? FONTS.sign}`;
  if (o.glow) {
    ctx.shadowColor = o.glow;
    ctx.shadowBlur = o.glowBlur ?? 24;
    ctx.fillStyle = o.glow;
    ctx.fillText(text, x, y);
    ctx.fillText(text, x, y);
  }
  ctx.shadowBlur = 0;
  if (o.stroke) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = o.strokeWidth ?? 6;
    ctx.strokeStyle = o.stroke;
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = o.color ?? '#fff';
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** Typographic marquee for a cabinet. Placeholder art until a game's own marquee is dropped in. */
export function marqueeTexture(title: string, sub: string, colors: { cabinet: string; trim: string; glow: string; accent: string }, style: 'pinball' | 'upright' | 'califa' | 'legacy' | 'town' | 'spectral' | 'design' | 'open'): CanvasTexture {
  const W = 1024;
  const H = 320;
  const [c, ctx] = makeCanvas(W, H);
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, shade(colors.cabinet, 0.25));
  bg.addColorStop(1, shade(colors.cabinet, -0.35));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // googie rays
  ctx.save();
  ctx.globalAlpha = 0.16;
  for (let i = 0; i < 18; i++) {
    ctx.fillStyle = i % 2 ? colors.glow : colors.accent;
    ctx.beginPath();
    ctx.moveTo(W / 2, H * 1.1);
    const a0 = Math.PI + (i / 18) * Math.PI;
    const a1 = Math.PI + ((i + 0.5) / 18) * Math.PI;
    ctx.lineTo(W / 2 + Math.cos(a0) * W, H * 1.1 + Math.sin(a0) * W);
    ctx.lineTo(W / 2 + Math.cos(a1) * W, H * 1.1 + Math.sin(a1) * W);
    ctx.fill();
  }
  ctx.restore();
  let family = FONTS.sign;
  let fill: string | CanvasGradient = '#ffffff';
  let italic = false;
  if (style === 'califa') {
    family = FONTS.comic;
    italic = true;
    const sunset = ctx.createLinearGradient(0, 60, 0, 230);
    sunset.addColorStop(0, '#ff5fa2');
    sunset.addColorStop(0.5, '#ff8a3d');
    sunset.addColorStop(1, '#ffd23f');
    fill = sunset;
  } else if (style === 'legacy') {
    family = FONTS.serif;
    fill = '#f3e3b0';
  } else if (style === 'spectral') {
    family = FONTS.serif;
    fill = '#e9e4ff';
  } else if (style === 'design') {
    family = FONTS.mono;
    fill = '#f4f4f4';
  } else if (style === 'town') {
    family = FONTS.comic;
    fill = '#fff6c2';
  }
  const size = fitFont(ctx, title, family, W - 120, 170, '700', italic);
  ctx.font = `${italic ? 'italic ' : ''}700 ${size}px ${family}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = colors.glow;
  ctx.shadowBlur = 30;
  ctx.lineJoin = 'round';
  ctx.lineWidth = 10;
  ctx.strokeStyle = style === 'califa' ? '#e8eef5' : shade(colors.cabinet, -0.6);
  ctx.strokeText(title, W / 2, H * 0.44);
  ctx.shadowBlur = 0;
  ctx.fillStyle = fill;
  ctx.fillText(title, W / 2, H * 0.44);
  if (sub) {
    const s2 = fitFont(ctx, sub.toUpperCase(), FONTS.tech, W - 260, 46);
    glowText(ctx, sub.toUpperCase(), W / 2, H * 0.82, { font: FONTS.tech, size: s2, color: colors.trim, glow: colors.accent, glowBlur: 10 });
  }
  // chrome frame
  ctx.strokeStyle = colors.trim;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, W - 16, H - 16);
  return toTexture(c);
}

/** Backglass for a machine with no art yet (coming soon / open bay). */
export function placeholderBackglass(title: string, sub: string, colors: { cabinet: string; trim: string; glow: string; accent: string }, status: string, style: string): CanvasTexture {
  const W = 1024;
  const H = 640;
  const [c, ctx] = makeCanvas(W, H);
  if (style === 'design') {
    // whitewood blueprint: a drafted layout like a prototype playfield sketch
    ctx.fillStyle = '#10243f';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(160,210,255,0.25)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    ctx.strokeStyle = colors.glow;
    ctx.lineWidth = 4;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(200 + i * 160, 470, 46 + (i % 2) * 20, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(90, 560);
    ctx.bezierCurveTo(300, 380, 700, 380, 940, 560);
    ctx.stroke();
  } else {
    const bg = ctx.createRadialGradient(W / 2, H * 0.55, 40, W / 2, H * 0.55, W * 0.75);
    bg.addColorStop(0, shade(colors.cabinet, 0.35));
    bg.addColorStop(1, shade(colors.cabinet, -0.55));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    const r = rng(title.length * 97);
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = i % 3 ? colors.glow : colors.accent;
      ctx.globalAlpha = 0.5 + r() * 0.5;
      starburst(ctx, r() * W, r() * H, 6 + r() * 22, r() < 0.5 ? 4 : 8, 0.15);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  const fam = style === 'legacy' || style === 'spectral' ? FONTS.serif : style === 'design' ? FONTS.mono : style === 'califa' || style === 'town' ? FONTS.comic : FONTS.sign;
  const sz = fitFont(ctx, title, fam, W - 140, 150, '700', style === 'califa');
  glowText(ctx, title, W / 2, H * 0.36, { font: fam, size: sz, color: '#fff', glow: colors.glow, glowBlur: 34, stroke: shade(colors.cabinet, -0.6), strokeWidth: 10, italic: style === 'califa' });
  if (sub) glowText(ctx, sub.toUpperCase(), W / 2, H * 0.55, { font: FONTS.tech, size: 44, color: colors.trim, glow: colors.accent, glowBlur: 12 });
  const banner = status === 'open' ? 'BAY OPEN' : 'COMING SOON';
  ctx.save();
  ctx.translate(W / 2, H * 0.78);
  ctx.rotate(-0.05);
  ctx.fillStyle = colors.accent;
  ctx.fillRect(-300, -46, 600, 92);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 5;
  ctx.strokeRect(-300, -46, 600, 92);
  glowText(ctx, banner, 0, 2, { font: FONTS.sign, size: 64, color: '#140a20' });
  ctx.restore();
  return toTexture(c);
}

/** Pinball apron: the cream plastic at the bottom of the playfield. */
export function apronTexture(title: string, colors: { trim: string; accent: string }, live: boolean): CanvasTexture {
  const W = 512;
  const H = 160;
  const [c, ctx] = makeCanvas(W, H);
  ctx.fillStyle = '#f2e6c9';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = colors.accent;
  ctx.fillRect(0, 0, W, 14);
  // instruction cards
  for (const x of [14, W - 134]) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(x, 30, 120, 110);
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, 30, 120, 110);
    ctx.fillStyle = '#222';
    ctx.font = `700 13px ${FONTS.tech}`;
    ctx.textAlign = 'center';
    const lines = x < 100 ? ['1 PLAY', 'FREE PLAY', 'ARCADE', 'EDITION'] : ['3 BALLS', 'PER GAME', 'MATCH', 'AWARDS'];
    lines.forEach((l, i) => ctx.fillText(l, x + 60, 54 + i * 22));
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#2a1b10';
  ctx.font = `700 26px ${FONTS.sign}`;
  ctx.fillText(title.toUpperCase().slice(0, 18), W / 2, 74);
  ctx.font = `700 17px ${FONTS.tech}`;
  ctx.fillStyle = '#6b4a2a';
  ctx.fillText(live ? 'PRESS START TO PLAY' : 'IN DEVELOPMENT', W / 2, 108);
  return toTexture(c);
}

/** Black coin door with lit slots. */
export function coinDoorTexture(trim: string): CanvasTexture {
  const W = 256;
  const H = 256;
  const [c, ctx] = makeCanvas(W, H);
  ctx.fillStyle = '#0d0d10';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = trim;
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, W - 12, H - 12);
  for (const x of [70, 186]) {
    ctx.fillStyle = '#ff2d2d';
    ctx.shadowColor = '#ff2d2d';
    ctx.shadowBlur = 16;
    ctx.fillRect(x - 26, 50, 52, 70);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#300';
    ctx.fillRect(x - 3, 62, 6, 40);
    ctx.fillStyle = '#fff';
    ctx.font = `700 22px ${FONTS.tech}`;
    ctx.textAlign = 'center';
    ctx.fillText('25¢', x, 146);
  }
  ctx.fillStyle = '#1d1d22';
  ctx.fillRect(84, 176, 88, 48);
  ctx.fillStyle = '#555';
  ctx.fillRect(118, 192, 20, 16);
  return toTexture(c);
}

/** Speaker grille with a punched hole pattern. */
export function grilleTexture(): CanvasTexture {
  const S = 256;
  const [c, ctx] = makeCanvas(S, S);
  ctx.fillStyle = '#121216';
  ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = '#000';
  for (let y = 8; y < S; y += 14) {
    for (let x = 8 + ((y / 14) % 2) * 7; x < S; x += 14) {
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return toTexture(c, [1, 1]);
}

/** Soft radial falloff used for floor glows and light halos (white; tint by material). */
let radialCache: CanvasTexture | null = null;
export function radialTexture(): CanvasTexture {
  if (radialCache) return radialCache;
  const S = 256;
  const [c, ctx] = makeCanvas(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  radialCache = toTexture(c);
  return radialCache;
}

/** Wood grain for cabinets without art and for furniture. */
export function woodTexture(base: string, seed = 3): CanvasTexture {
  const W = 256;
  const H = 512;
  const [c, ctx] = makeCanvas(W, H);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);
  const r = rng(seed);
  for (let i = 0; i < 70; i++) {
    ctx.strokeStyle = `rgba(0,0,0,${0.05 + r() * 0.12})`;
    ctx.lineWidth = 1 + r() * 3;
    const x0 = r() * W;
    ctx.beginPath();
    for (let y = 0; y <= H; y += 16) {
      const x = x0 + Math.sin(y / 60 + i) * 6 + Math.sin(y / 13 + i * 3) * 1.5;
      if (y === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  return toTexture(c, [1, 1]);
}

/** Vinyl upholstery with tufting / channel lines (googie booth). */
export function vinylTexture(color: string, channels = 6): CanvasTexture {
  const W = 256;
  const H = 256;
  const [c, ctx] = makeCanvas(W, H);
  const g = ctx.createLinearGradient(0, 0, W, 0);
  for (let i = 0; i <= channels; i++) {
    g.addColorStop(i / channels, shade(color, -0.25));
    if (i < channels) g.addColorStop((i + 0.5) / channels, shade(color, 0.18));
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  return toTexture(c, [1, 1]);
}

/** Nameplate for a remote person. */
export function nameplateCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  return makeCanvas(512, 160);
}

export function drawNameplate(ctx: CanvasRenderingContext2D, name: string, color: string, status: string, emote: string) {
  const W = 512;
  const H = 160;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(12,6,34,0.82)';
  roundRect(ctx, 16, 40, W - 32, 76, 38);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.stroke();
  const sz = fitFont(ctx, name, FONTS.sign, W - 150, 40);
  glowText(ctx, name, W / 2 + (emote ? 30 : 0), 78, { font: FONTS.sign, size: sz, color: '#fff', glow: color, glowBlur: 10 });
  if (status) glowText(ctx, status, W / 2, 138, { font: FONTS.tech, size: 26, color: DAYGLOW.lime });
  if (emote) {
    // emote bubble on the left of the plate
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(52, 78, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "58px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emote, 52, 82);
  }
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Lighten (amt > 0) or darken (amt < 0) a hex color. */
export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.replace('#', ''), 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  if (amt >= 0) {
    r = Math.round(r + (255 - r) * amt);
    g = Math.round(g + (255 - g) * amt);
    b = Math.round(b + (255 - b) * amt);
  } else {
    r = Math.round(r * (1 + amt));
    g = Math.round(g * (1 + amt));
    b = Math.round(b * (1 + amt));
  }
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/**
 * Canvas texture that draws an image file into a fixed-size canvas once loaded.
 * mode 'cover' crops to fill, 'contain' letterboxes on bg. Keeps cabinet UVs simple.
 */
export function artTexture(url: string, w: number, h: number, mode: 'cover' | 'contain', bg = '#000', post?: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): CanvasTexture {
  const [c, ctx] = makeCanvas(w, h);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  const tex = toTexture(c);
  const img = new Image();
  img.onload = () => {
    const ir = img.width / img.height;
    const cr = w / h;
    let dw = w;
    let dh = h;
    if ((mode === 'cover') === ir > cr) {
      dh = h;
      dw = h * ir;
    } else {
      dw = w;
      dh = w / ir;
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
    post?.(ctx, w, h);
    tex.needsUpdate = true;
  };
  img.onerror = () => console.warn('[arcade] art missing', url);
  img.src = url;
  post?.(ctx, w, h);
  return tex;
}

/** Dot-matrix display: 128x32 logic pixels rendered as round dots. */
export class DotMatrix {
  readonly texture: CanvasTexture;
  private logic: CanvasRenderingContext2D;
  private out: CanvasRenderingContext2D;
  private mask: HTMLCanvasElement;
  private lastFrame = -1;
  constructor(public color = '#ff7a1a', public pages: string[] = []) {
    const [lc, l] = makeCanvas(128, 32);
    const [oc, o] = makeCanvas(512, 128);
    this.logic = l;
    this.out = o;
    this.texture = toTexture(oc);
    this.texture.generateMipmaps = false;
    this.texture.minFilter = LinearFilter;
    void lc;
    const [mc, m] = makeCanvas(512, 128);
    m.fillStyle = '#000';
    m.fillRect(0, 0, 512, 128);
    m.globalCompositeOperation = 'destination-out';
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 128; x++) {
        m.beginPath();
        m.arc(x * 4 + 2, y * 4 + 2, 1.55, 0, Math.PI * 2);
        m.fill();
      }
    }
    this.mask = mc;
    this.render(0);
  }
  /** Redraw at ~8 fps; page changes every 2.6 s, with a slow marquee scroll. */
  render(t: number) {
    const frame = Math.floor(t * 8);
    if (frame === this.lastFrame) return;
    this.lastFrame = frame;
    const l = this.logic;
    l.fillStyle = '#000';
    l.fillRect(0, 0, 128, 32);
    if (this.pages.length) {
      const pageT = t / 2.6;
      const page = this.pages[Math.floor(pageT) % this.pages.length];
      const local = pageT % 1;
      l.fillStyle = this.color;
      l.textAlign = 'center';
      l.textBaseline = 'middle';
      const [a, b] = page.split('|');
      if (b) {
        l.font = `700 13px ${FONTS.tech}`;
        l.fillText(a, 64, 9);
        l.font = `700 12px ${FONTS.tech}`;
        l.fillText(b, 64, 24);
      } else {
        const size = fitFont(l, a, FONTS.sign, 122, 20, '400');
        l.font = `400 ${size}px ${FONTS.sign}`;
        const slide = local < 0.12 ? (0.12 - local) * 900 : 0;
        l.fillText(a, 64 + slide, 17);
      }
    }
    const o = this.out;
    o.imageSmoothingEnabled = false;
    o.fillStyle = '#120600';
    o.fillRect(0, 0, 512, 128);
    o.drawImage(this.logic.canvas, 0, 0, 512, 128);
    o.drawImage(this.mask, 0, 0);
    this.texture.needsUpdate = true;
  }
}
