/**
 * World doors: googie parabolic arches on the front wall that lead to Evo's
 * other WebXR worlds (Arrival.space, Viverse, any https URL). Data-driven from
 * public/worlds.json. The arch shows a gently swirling view into the world.
 */
import {
  CircleGeometry,
  Color,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  Path,
  PlaneGeometry,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
} from '@iwsdk/core';
import { add, glow, halo, MAT, neonTube, paint, v } from './kit.js';
import { DAYGLOW, FONTS, fitFont, glowText, makeCanvas, roundRect, toTexture } from './textures.js';
import { ROOM } from './room.js';

export type WorldDef = {
  index: number;
  id: string;
  slot: string;
  title: string;
  subtitle?: string;
  host?: string;
  url: string;
  preview?: string;
  card?: string;
  colors: { glow: string; accent: string };
};

export type PortalRuntime = {
  def: WorldDef;
  root: Group;
  hitTarget: Mesh;
  standPoint: Vector3;
  promptAnchor: Vector3;
  update(t: number, hovered: boolean): void;
};

/** Accepts only https links (and same-site paths) so a bad entry can't run script. */
export function normalizeWorld(raw: any, index: number): WorldDef | null {
  if (!raw || typeof raw.url !== 'string' || typeof raw.title !== 'string') return null;
  let url: URL;
  try {
    url = new URL(raw.url, location.href);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.origin !== location.origin) return null;
  return {
    index,
    id: String(raw.id ?? `world-${index}`),
    slot: String(raw.slot ?? `F${index + 1}`),
    title: raw.title.slice(0, 48),
    subtitle: typeof raw.subtitle === 'string' ? raw.subtitle.slice(0, 64) : undefined,
    host: typeof raw.host === 'string' ? raw.host.slice(0, 32) : url.hostname,
    url: url.href,
    preview: typeof raw.preview === 'string' ? raw.preview : undefined,
    card: typeof raw.card === 'string' ? raw.card : undefined,
    colors: { glow: raw.colors?.glow ?? DAYGLOW.cyan, accent: raw.colors?.accent ?? DAYGLOW.yellow },
  };
}

/** Front-wall slots, facing into the room. F1/F3 left of the entrance, F2/F4 right. */
export function slotTransform(slot: string): { x: number; z: number; rotY: number } | null {
  const xs: Record<string, number> = { F1: -4.4, F2: 4.4, F3: -6.8, F4: 6.8 };
  if (!(slot in xs)) return null;
  return { x: xs[slot], z: ROOM.z1 - 0.02, rotY: Math.PI };
}

const W = 1.9; // opening width at the floor
const H = 2.6; // opening height at the apex
const RIM = 0.14;

/** Parabolic arch outline from floor-left over the apex to floor-right. */
function archPoints(w: number, h: number, n = 40): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= n; i++) {
    const x = -w / 2 + (w * i) / n;
    pts.push([x, h * (1 - (2 * x / w) ** 2)]);
  }
  return pts;
}

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// The world's preview seen through the arch, with a slow swirl near the rim.
// Motion is gentle (well under 1 Hz, no flashing).
const FRAG = /* glsl */ `
uniform sampler2D map;
uniform float time;
uniform float ready;
uniform float hover;
uniform vec3 tint;
uniform vec3 rim;
varying vec2 vUv;
void main() {
  vec2 c = vUv - vec2(0.5, 0.42);
  float r = length(c * vec2(1.0, 0.7));
  float a = atan(c.y, c.x);
  float edge = smoothstep(0.12, 0.5, r);
  vec2 suv = vUv + vec2(cos(a + 1.57), sin(a + 1.57)) * edge * 0.035 * sin(time * 0.5 + r * 9.0);
  suv.y += sin(time * 0.35 + vUv.x * 5.0) * 0.004;
  vec3 img = texture2D(map, clamp(suv, 0.002, 0.998)).rgb * ready;
  float band = 0.5 + 0.5 * sin(a * 4.0 - r * 16.0 + time * 0.8);
  vec3 swirl = mix(tint, rim, band) * 0.9;
  float veil = mix(edge * 0.75, edge * 0.45, hover);
  vec3 col = mix(img * (0.8 + 0.25 * hover), swirl, max(veil, 1.0 - ready));
  // glow just inside the arch outline
  float px = vUv.x * 2.0 - 1.0;
  float inside = 1.0 - px * px - vUv.y;
  col += rim * (1.0 - smoothstep(0.0, 0.1, inside)) * 0.85;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

function signTexture(def: WorldDef) {
  const [c, ctx] = makeCanvas(1024, 300);
  ctx.fillStyle = 'rgba(16,6,40,0.92)';
  roundRect(ctx, 14, 14, 996, 272, 70);
  ctx.fill();
  ctx.strokeStyle = def.colors.glow;
  ctx.lineWidth = 8;
  ctx.stroke();
  const t = def.title.toUpperCase();
  const size = Math.min(92, fitFont(ctx, t, FONTS.sign, 900, 92, '700'));
  glowText(ctx, t, 512, 108, { font: FONTS.sign, size, color: '#fff', glow: def.colors.glow, glowBlur: 22 });
  if (def.subtitle) {
    const s = def.subtitle.toUpperCase();
    glowText(ctx, s, 512, 186, { font: FONTS.tech, size: Math.min(40, fitFont(ctx, s, FONTS.tech, 860, 40, '700')), color: def.colors.accent, glow: def.colors.accent, glowBlur: 6 });
  }
  glowText(ctx, `WORLD DOOR  ·  ${(def.host ?? '').toUpperCase()}`, 512, 246, { font: FONTS.tech, size: 28, color: '#c9bfff' });
  return toTexture(c);
}

export function buildPortal(def: WorldDef): PortalRuntime {
  const root = new Group();
  root.name = `world-door-${def.id}`;

  // ---- frame: extruded parabolic arch with a rim
  const outer = new Shape();
  const op = archPoints(W + RIM * 2, H + RIM);
  op.forEach(([x, y], i) => (i === 0 ? outer.moveTo(x, y) : outer.lineTo(x, y)));
  outer.lineTo(op[0][0], op[0][1]);
  const hole = new Path();
  const ip = archPoints(W, H);
  ip.forEach(([x, y], i) => (i === 0 ? hole.moveTo(x, y) : hole.lineTo(x, y)));
  hole.lineTo(ip[0][0], ip[0][1]);
  outer.holes.push(hole);
  const frame = new ExtrudeGeometry(outer, { depth: 0.16, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 40 });
  add(root, frame, paint('#241046', 0.28, 0.25));
  // chrome + neon outlines
  root.add(neonTube(ip.map(([x, y]) => v(x, y, 0.19)), def.colors.glow, 0.016, false, 3.2, 0.28));
  root.add(neonTube(op.map(([x, y]) => v(x, y, 0.19)), def.colors.accent, 0.01, false, 3, 0.18));

  // googie star finial on the apex
  const star = new Group();
  star.position.set(0, H + RIM + 0.16, 0.1);
  root.add(star);
  add(star, new SphereGeometry(0.06, 14, 10), glow(def.colors.accent, 1.4));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const len = i % 2 ? 0.16 : 0.26;
    add(star, new PlaneGeometry(0.018, len), glow(def.colors.accent, 1.2), [Math.cos(a) * len * 0.5, Math.sin(a) * len * 0.5, 0], [0, 0, a - Math.PI / 2]);
  }

  // ---- the view into the world
  const surf = new ShapeGeometry((() => {
    const s = new Shape();
    ip.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
    s.lineTo(ip[0][0], ip[0][1]);
    return s;
  })(), 40);
  const pos = surf.attributes.position;
  const uv: number[] = [];
  for (let i = 0; i < pos.count; i++) uv.push((pos.getX(i) + W / 2) / W, pos.getY(i) / H);
  surf.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  const uniforms = {
    map: { value: null as any },
    time: { value: 0 },
    ready: { value: 0 },
    hover: { value: 0 },
    tint: { value: new Color(def.colors.glow).multiplyScalar(0.55) },
    rim: { value: new Color(def.colors.accent) },
  };
  if (def.preview) {
    new TextureLoader().load(def.preview, (tex) => {
      tex.colorSpace = SRGBColorSpace;
      uniforms.map.value = tex;
      uniforms.ready.value = 1;
    });
  }
  const viewMat = new ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, toneMapped: false });
  const dyn = new Group();
  dyn.userData.dynamic = true;
  root.add(dyn);
  const view = new Mesh(surf, viewMat);
  view.position.z = 0.04;
  dyn.add(view);

  // ---- title sign over the arch
  const sign = new Mesh(new PlaneGeometry(2.1, 0.62), new MeshBasicMaterial({ map: signTexture(def), transparent: true, toneMapped: false }));
  sign.position.set(0, H + RIM + 0.62, 0.06);
  root.add(sign);

  // ---- light spill on the wall and a glow pad on the floor in front
  add(root, new PlaneGeometry(W + 1.4, H + 1.0), halo(def.colors.glow, 0.14, true), [0, H / 2 + 0.2, 0.005]);
  const pad = new Mesh(new CircleGeometry(0.85, 40, 0, Math.PI), halo(def.colors.glow, 0.22, true));
  pad.rotation.x = -Math.PI / 2;
  pad.rotation.z = Math.PI;
  pad.position.set(0, 0.012, 0.02);
  pad.scale.set(1, 0.75, 1);
  root.add(pad);
  add(root, new PlaneGeometry(W + 0.5, 0.05), glow(def.colors.glow, 1.3), [0, 0.014, 0.55], [-Math.PI / 2, 0, 0]);

  // ---- click target over the opening
  const hit = new Mesh(new PlaneGeometry(W, H), MAT.hitbox);
  hit.position.set(0, H / 2, 0.12);
  root.add(hit);

  let hoverNow = 0;
  return {
    def,
    root,
    hitTarget: hit,
    standPoint: new Vector3(0, 0, 1.3),
    promptAnchor: new Vector3(0, 0.42, 0.85),
    update(t: number, hovered: boolean) {
      uniforms.time.value = t;
      hoverNow += ((hovered ? 1 : 0) - hoverNow) * 0.12;
      uniforms.hover.value = hoverNow;
      star.rotation.z = t * 0.25;
    },
  };
}
