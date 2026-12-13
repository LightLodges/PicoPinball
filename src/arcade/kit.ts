/**
 * Shared materials, geometry helpers and the static batcher.
 * Batching merges every static mesh that shares a material into one draw call,
 * which keeps a 10-machine arcade inside the Pico / Quest frame budget.
 */
import {
  AdditiveBlending,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Group,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  TubeGeometry,
  Vector3,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { radialTexture } from './textures.js';

export const MAT = {
  chrome: new MeshStandardMaterial({ color: 0xe8ecf2, metalness: 1, roughness: 0.16, name: 'chrome' }),
  brushed: new MeshStandardMaterial({ color: 0xb8bcc4, metalness: 1, roughness: 0.38, name: 'brushed' }),
  blackPlastic: new MeshStandardMaterial({ color: 0x0c0c10, metalness: 0, roughness: 0.55, name: 'blackPlastic' }),
  blackGloss: new MeshStandardMaterial({ color: 0x07070a, metalness: 0.1, roughness: 0.18, name: 'blackGloss' }),
  rubberWhite: new MeshStandardMaterial({ color: 0xf4f0e6, roughness: 0.7, name: 'rubberWhite' }),
  rubberBlack: new MeshStandardMaterial({ color: 0x141414, roughness: 0.8, name: 'rubberBlack' }),
  glass: new MeshStandardMaterial({
    color: 0xb9d6ff,
    metalness: 0,
    roughness: 0.03,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    envMapIntensity: 2.2,
    name: 'glass',
  }),
  // invisible but still raycastable / usable as locomotion geometry (material.visible skips the draw)
  crtGlass: new MeshStandardMaterial({ color: 0xb9d6ff, metalness: 0, roughness: 0.25, transparent: true, opacity: 0.06, depthWrite: false, envMapIntensity: 0.4, name: 'crtGlass' }),
  hitbox: new MeshBasicMaterial({ visible: false, name: 'hitbox' }),
  collider: new MeshBasicMaterial({ visible: false, name: 'collider' }),
};

const lambertCache = new Map<string, MeshLambertMaterial>();
export function lambert(color: string | number, key = ''): MeshLambertMaterial {
  const k = `${color}|${key}`;
  let m = lambertCache.get(k);
  if (!m) {
    m = new MeshLambertMaterial({ color, name: `lambert-${k}` });
    lambertCache.set(k, m);
  }
  return m;
}

const paintCache = new Map<string, MeshStandardMaterial>();
/** Glossy cabinet paint / vinyl: standard with low roughness so it picks up neon reflections. */
export function paint(color: string | number, roughness = 0.32, metalness = 0.15): MeshStandardMaterial {
  const k = `${color}|${roughness}|${metalness}`;
  let m = paintCache.get(k);
  if (!m) {
    m = new MeshStandardMaterial({ color, roughness, metalness, name: `paint-${k}` });
    paintCache.set(k, m);
  }
  return m;
}

const glowCache = new Map<string, MeshBasicMaterial>();
/** Unlit "light" material: neon, bulbs, LEDs. toneMapped off so it reads hot. */
export function glow(color: string | number, intensity = 1): MeshBasicMaterial {
  const k = `${color}|${intensity}`;
  let m = glowCache.get(k);
  if (!m) {
    const c = new Color(color).multiplyScalar(intensity);
    m = new MeshBasicMaterial({ color: c, toneMapped: false, name: `glow-${k}` });
    glowCache.set(k, m);
  }
  return m;
}

const haloCache = new Map<string, MeshBasicMaterial>();
/** Additive soft halo: the bloom you'd get from neon, without post-processing. */
export function halo(color: string | number, opacity = 0.35, textured = false): MeshBasicMaterial {
  const k = `${color}|${opacity}|${textured}`;
  let m = haloCache.get(k);
  if (!m) {
    m = new MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      side: DoubleSide,
      map: textured ? radialTexture() : null,
      name: `halo-${k}`,
    });
    haloCache.set(k, m);
  }
  return m;
}

/** Mark a mesh as static so batchStatic() merges it. */
export function add(parent: Object3D, geo: BufferGeometry, mat: Material, pos?: [number, number, number], rot?: [number, number, number], batch = true): Mesh {
  const m = new Mesh(geo, mat);
  if (pos) m.position.set(pos[0], pos[1], pos[2]);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  // 'batch' kept for call-site readability; meshes in groups flagged userData.dynamic are never batched
  void batch;
  parent.add(m);
  return m;
}

/** A neon tube along points, with an additive halo tube around it. */
export function neonTube(points: Vector3[], color: string, radius = 0.012, closed = false, haloScale = 3.2, haloOpacity = 0.22): Group {
  const g = new Group();
  const curve = new CatmullRomCurve3(points, closed, 'catmullrom', 0.2);
  const seg = Math.max(10, Math.floor(curve.getLength() * 18));
  add(g, new TubeGeometry(curve, seg, radius, 6, closed), glow(color, 1.6));
  add(g, new TubeGeometry(curve, Math.max(8, Math.floor(seg / 2)), radius * haloScale, 6, closed), halo(color, haloOpacity));
  return g;
}

/** A flat soft glow plane (floor pools under machines, halos behind signs). */
export function glowPlane(w: number, h: number, color: string, opacity = 0.5): Mesh {
  const m = new Mesh(new PlaneGeometry(w, h), halo(color, opacity, true));
  m.userData.batch = true;
  return m;
}

/**
 * Merge every mesh flagged userData.batch === true under root, grouped by material.
 * Geometry is baked to world space; originals are removed.
 */
export function batchStatic(root: Object3D): { before: number; after: number } {
  root.updateMatrixWorld(true);
  const groups = new Map<Material, BufferGeometry[]>();
  const victims: Mesh[] = [];
  let before = 0;
  root.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    before++;
    // batch by default; opt out with userData.batch = false (animated / interactive meshes)
    if (m.userData.batch === false || Array.isArray(m.material) || (m as any).isInstancedMesh || (m as any).isSkinnedMesh) return;
    if ((m.material as Material).name === 'hitbox' || (m.material as Material).name === 'collider') return;
    // only batch if no ancestor is animated
    let p: Object3D | null = m.parent;
    while (p && p !== root) {
      if (p.userData.dynamic) return;
      p = p.parent;
    }
    let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      g = g.clone();
      const n = g.attributes.position.count;
      g.setAttribute('uv', new (g.attributes.position.constructor as any)(new Float32Array(n * 2), 2));
    }
    g.applyMatrix4(m.matrixWorld);
    const mat = m.material as Material;
    if (!groups.has(mat)) groups.set(mat, []);
    groups.get(mat)!.push(g);
    victims.push(m);
  });
  for (const v of victims) v.removeFromParent();
  const batched = new Group();
  batched.name = 'static-batch';
  for (const [mat, geos] of groups) {
    const merged = mergeGeometries(geos, false);
    if (!merged) continue;
    merged.computeBoundingSphere();
    const mesh = new Mesh(merged, mat);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    batched.add(mesh);
    geos.forEach((g) => g.dispose());
  }
  // root's own transform is baked in, so the batch group sits at identity under root's parent
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  batched.applyMatrix4(inv);
  root.add(batched);
  let after = 0;
  root.traverse((o) => {
    if ((o as Mesh).isMesh) after++;
  });
  return { before, after };
}

export function v(x: number, y: number, z: number): Vector3 {
  return new Vector3(x, y, z);
}
