/**
 * The arcade room: a dayglow, blacklit googie lounge.
 * Room: 18 m wide (x -9..9), 20 m deep (z -17..3), 4 m ceiling.
 * Spawn at the origin facing -Z, just inside the front doors.
 *
 *            back wall (z=-17):  booths | jukebox + EVO'S ARCADE sign + dance floor | snack bar
 *   left wall (x=-9): pinball row L1-L5       right wall (x=9): upright row R1-R5
 *            centre: Orbit Lounge (ring sofa, atomic sculpture, boomerang canopy)
 *            front wall (z=3): glass doors, welcome pylon
 */
import {
  AmbientLight,
  BoxGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  PointLight,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from '@iwsdk/core';
import { add, glow, glowPlane, halo, lambert, MAT, neonTube, paint, v } from './kit.js';
import {
  artTexture,
  carpetTextures,
  ceilingTextures,
  DAYGLOW,
  FONTS,
  fitFont,
  glowText,
  makeCanvas,
  marqueeTexture,
  roundRect,
  shade,
  sparkle,
  starburst,
  tileTexture,
  toTexture,
  vinylTexture,
  wallMuralTextures,
  woodTexture,
} from './textures.js';
import type { MachineDef } from './machine-types.js';

export const ROOM = { x0: -9, x1: 9, z0: -17, z1: 3, h: 4 };
export const BAY_Z = [-3.0, -4.55, -6.1, -7.65, -9.2];
export const LOUNGE = new Vector3(0, 0, -7.4);
export const JUKEBOX_POS = new Vector3(-2.3, 0, -16.6);
export const DANCE = new Vector3(0, 0, -13.6);

/** Where a bay's machine sits and which way it faces. */
export function bayTransform(bay: string): { pos: Vector3; rotY: number } | null {
  const m = /^([LR])(\d+)$/.exec(bay);
  if (!m) return null;
  const i = Number(m[2]) - 1;
  const z = BAY_Z[i] ?? BAY_Z[BAY_Z.length - 1] - (i - BAY_Z.length + 1) * 1.55;
  return m[1] === 'L' ? { pos: new Vector3(-8.15, 0, z), rotY: Math.PI / 2 } : { pos: new Vector3(8.42, 0, z), rotY: -Math.PI / 2 };
}

export type RoomDynamics = {
  update(t: number): void;
  jukebox: Object3D;
  jukeboxHit: Mesh;
  colliders: Group;
};

/** Annulus sector extruded upward (curved sofas, booths, counters). */
function arcBlock(r0: number, r1: number, a0: number, a1: number, h: number, y = 0): ExtrudeGeometry {
  const s = new Shape();
  s.absarc(0, 0, r1, a0, a1, false);
  s.lineTo(Math.cos(a1) * r0, Math.sin(a1) * r0);
  s.absarc(0, 0, r0, a1, a0, true);
  s.closePath();
  const g = new ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2, curveSegments: 32 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y, 0);
  return g;
}

function boomerangShape(w: number, d: number): Shape {
  const s = new Shape();
  s.moveTo(-w / 2, d * 0.35);
  s.bezierCurveTo(-w * 0.3, -d * 0.6, -w * 0.05, -d * 0.55, 0, -d * 0.2);
  s.bezierCurveTo(w * 0.05, -d * 0.55, w * 0.3, -d * 0.6, w / 2, d * 0.35);
  s.bezierCurveTo(w * 0.3, d * 0.05, w * 0.08, d * 0.15, 0, d * 0.5);
  s.bezierCurveTo(-w * 0.08, d * 0.15, -w * 0.3, d * 0.05, -w / 2, d * 0.35);
  return s;
}

function placed<T extends Object3D>(o: T, x: number, y: number, z: number): T {
  o.position.set(x, y, z);
  return o;
}

function collider(g: Group, w: number, h: number, d: number, x: number, y: number, z: number, rotY = 0) {
  const m = new Mesh(new BoxGeometry(w, h, d), MAT.collider);
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  g.add(m);
}

export function buildRoom(root: Group, machines: MachineDef[]): RoomDynamics {
  const { x0, x1, z0, z1, h } = ROOM;
  const W = x1 - x0;
  const D = z1 - z0;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const animated: Array<(t: number) => void> = [];
  const colliders = new Group();
  colliders.name = 'colliders';

  // ------------------------------------------------ floor + ceiling
  const carpet = carpetTextures();
  carpet.map.repeat.set(W / 2.6, D / 2.6);
  carpet.glow.repeat.copy(carpet.map.repeat);
  const floorMat = new MeshLambertMaterial({ map: carpet.map, emissive: new Color('#ffffff'), emissiveMap: carpet.glow, emissiveIntensity: 0.42 });
  add(root, new PlaneGeometry(W, D), floorMat, [cx, 0, cz], [-Math.PI / 2, 0, 0]);
  collider(colliders, W + 2, 0.2, D + 2, cx, -0.1, cz);

  const ceil = ceilingTextures();
  ceil.map.repeat.set(W / 6, D / 6);
  ceil.glow.repeat.copy(ceil.map.repeat);
  add(root, new PlaneGeometry(W, D), new MeshLambertMaterial({ map: ceil.map, emissive: new Color('#ffffff'), emissiveMap: ceil.glow, emissiveIntensity: 0.5 }), [cx, h, cz], [Math.PI / 2, 0, 0]);

  // ------------------------------------------------ walls
  const wainH = 1.1;
  const wain = tileTexture('#0d6f78', '#0a4d63');
  const doorW = 2.4;
  const doorH = 2.45;
  const wallSpec: Array<{ len: number; pos: [number, number]; rotY: number; tint: string; seed: number; neon: string; door?: boolean }> = [
    { len: D, pos: [x0, cz], rotY: Math.PI / 2, tint: DAYGLOW.pink, seed: 11, neon: DAYGLOW.pink },
    { len: D, pos: [x1, cz], rotY: -Math.PI / 2, tint: DAYGLOW.cyan, seed: 22, neon: DAYGLOW.cyan },
    { len: W, pos: [cx, z0], rotY: 0, tint: DAYGLOW.lime, seed: 33, neon: DAYGLOW.lime },
    { len: W, pos: [cx, z1], rotY: Math.PI, tint: DAYGLOW.orange, seed: 44, neon: DAYGLOW.orange, door: true },
  ];
  for (const ws of wallSpec) {
    const wall = new Group();
    wall.position.set(ws.pos[0], 0, ws.pos[1]);
    wall.rotation.y = ws.rotY;
    root.add(wall);
    const mural = wallMuralTextures(ws.seed, ws.tint);
    mural.map.repeat.set(ws.len / 8, 1);
    mural.glow.repeat.set(ws.len / 8, 1);
    const upper = new MeshLambertMaterial({ map: mural.map, emissive: new Color('#ffffff'), emissiveMap: mural.glow, emissiveIntensity: 0.65 });
    const wt = wain.clone();
    wt.needsUpdate = true;
    wt.repeat.set(ws.len / 1.1, 1);
    const lower = new MeshStandardMaterial({ map: wt, roughness: 0.22, metalness: 0.05 });
    if (!ws.door) {
      add(wall, new PlaneGeometry(ws.len, h - wainH), upper, [0, wainH + (h - wainH) / 2, 0], undefined);
      add(wall, new PlaneGeometry(ws.len, wainH), lower, [0, wainH / 2, 0]);
      add(wall, new BoxGeometry(ws.len, 0.04, 0.03), MAT.chrome, [0, wainH, 0.015]);
      add(wall, new BoxGeometry(ws.len, 0.1, 0.02), MAT.blackGloss, [0, 0.05, 0.01]);
    } else {
      const side = (ws.len - doorW) / 2;
      for (const sx of [-1, 1]) {
        const xc = sx * (doorW / 2 + side / 2);
        add(wall, new PlaneGeometry(side, h - wainH), upper, [xc, wainH + (h - wainH) / 2, 0]);
        add(wall, new PlaneGeometry(side, wainH), lower, [xc, wainH / 2, 0]);
        add(wall, new BoxGeometry(side, 0.04, 0.03), MAT.chrome, [xc, wainH, 0.015]);
        add(wall, new BoxGeometry(side, 0.1, 0.02), MAT.blackGloss, [xc, 0.05, 0.01]);
      }
      add(wall, new PlaneGeometry(doorW, h - doorH), upper, [0, doorH + (h - doorH) / 2, 0]);
    }
    // neon cove line along the top of the wall
    wall.add(neonTube([v(-ws.len / 2 + 0.1, h - 0.18, 0.05), v(ws.len / 2 - 0.1, h - 0.18, 0.05)], ws.neon, 0.014, false, 3.4, 0.25));
    add(wall, new PlaneGeometry(ws.len, 0.8), halo(ws.neon, 0.12, false), [0, h - 0.35, 0.02]);
  }
  collider(colliders, 0.3, 3, D, x0 - 0.15, 1.5, cz);
  collider(colliders, 0.3, 3, D, x1 + 0.15, 1.5, cz);
  collider(colliders, W, 3, 0.3, cx, 1.5, z0 - 0.15);
  collider(colliders, W, 3, 0.3, cx, 1.5, z1 + 0.15);

  // ------------------------------------------------ entrance: glass doors + night outside
  const outside = makeCanvas(1024, 512);
  {
    const [, ctx] = outside;
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#05021a');
    g.addColorStop(0.7, '#1c0d4a');
    g.addColorStop(1, '#3a1450');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 200; i++) {
      ctx.fillStyle = '#fff';
      ctx.globalAlpha = Math.random() * 0.8 + 0.2;
      ctx.fillRect(Math.random() * 1024, Math.random() * 360, 1.5, 1.5);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#0a0418';
    ctx.fillRect(0, 420, 1024, 92);
    ctx.fillStyle = DAYGLOW.cyan;
    starburst(ctx, 820, 120, 40, 8, 0.15);
    ctx.fill();
  }
  add(root, new PlaneGeometry(doorW + 1, 2.8), new MeshBasicMaterial({ map: toTexture(outside[0]) }), [0, 1.4, z1 + 0.6], [0, Math.PI, 0]);
  for (const sx of [-1, 1]) {
    add(root, new BoxGeometry(0.06, 2.4, 0.08), MAT.chrome, [sx * doorW / 2, 1.2, z1 - 0.03]);
    add(root, new BoxGeometry(0.04, 2.36, 0.06), MAT.brushed, [sx * 0.02, 1.2, z1 - 0.03]);
    add(root, new BoxGeometry(0.03, 0.3, 0.05), MAT.chrome, [sx * 0.15, 1.05, z1 - 0.09]);
  }
  add(root, new BoxGeometry(doorW + 0.06, 0.08, 0.08), MAT.chrome, [0, 2.42, z1 - 0.03]);
  // the doorway shows the night sky: put the sky behind a hole in the wall
  const doorGlass = new Mesh(new PlaneGeometry(doorW - 0.08, 2.32), MAT.glass);
  doorGlass.position.set(0, 1.18, z1 - 0.04);
  doorGlass.rotation.y = Math.PI;
  root.add(doorGlass);
  // Exit + "thanks for playing" neon above the door
  const thanks = makeCanvas(1024, 192);
  glowText(thanks[1], 'THANKS FOR PLAYING', 512, 96, { font: FONTS.sign, size: 84, color: '#fff', glow: DAYGLOW.orange, glowBlur: 30 });
  add(root, new PlaneGeometry(3.4, 0.64), new MeshBasicMaterial({ map: toTexture(thanks[0]), transparent: true, toneMapped: false, depthWrite: false }), [0, 2.95, z1 - 0.05], [0, Math.PI, 0]);

  // ------------------------------------------------ hero sign: EVO'S ARCADE
  const sign = new Group();
  sign.position.set(0.6, 2.85, z0 + 0.12);
  root.add(sign);
  const board = new ExtrudeGeometry(boomerangShape(6.6, 2.0), { depth: 0.14, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 40 });
  board.rotateZ(Math.PI);
  add(sign, board, paint('#2a0f55', 0.3, 0.2), [0, 0, -0.08]);
  {
    const pts: Vector3[] = [];
    const s = boomerangShape(6.6, 2.0);
    for (const p of s.getSpacedPoints(90)) pts.push(v(-p.x, -p.y, 0.1));
    sign.add(neonTube(pts, DAYGLOW.lime, 0.02, true, 3.2, 0.25));
  }
  const [sc, sctx] = makeCanvas(2048, 512);
  const titleSize = fitFont(sctx, "Evo's Arcade", FONTS.sign, 1900, 300, '400');
  glowText(sctx, "Evo's Arcade", 1024, 220, { font: FONTS.sign, size: titleSize, color: '#fff7fd', glow: DAYGLOW.pink, glowBlur: 50, stroke: DAYGLOW.pink, strokeWidth: 10 });
  glowText(sctx, 'PINBALL  ★  VIDEO GAMES  ★  LOUNGE', 1024, 430, { font: FONTS.tech, size: 72, color: DAYGLOW.cyan, glow: DAYGLOW.cyan, glowBlur: 18 });
  const signText = new Mesh(new PlaneGeometry(5.4, 1.35), new MeshBasicMaterial({ map: toTexture(sc), transparent: true, toneMapped: false, depthWrite: false }));
  signText.position.set(0.15, -0.05, 0.12);
  sign.add(signText);
  const signHalo = glowPlane(8.5, 3.6, DAYGLOW.pink, 0.22);
  signHalo.position.set(0, 0, -0.1);
  sign.add(signHalo);
  // atomic starburst that slowly turns
  const star = new Group();
  star.position.set(-3.3, 0.55, 0.25);
  star.userData.dynamic = true;
  sign.add(star);
  add(star, new SphereGeometry(0.12, 18, 14), glow(DAYGLOW.yellow, 1.4), undefined, undefined, false);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const len = i % 2 ? 0.55 : 0.85;
    add(star, new CylinderGeometry(0.012, 0.012, len, 6), MAT.chrome, [Math.cos(a) * len / 2, Math.sin(a) * len / 2, 0], [0, 0, a - Math.PI / 2], false);
    add(star, new SphereGeometry(0.04, 10, 8), glow(i % 3 === 0 ? DAYGLOW.cyan : i % 3 === 1 ? DAYGLOW.pink : DAYGLOW.yellow, 1.6), [Math.cos(a) * len, Math.sin(a) * len, 0], undefined, false);
  }
  star.add(glowPlane(2.2, 2.2, DAYGLOW.yellow, 0.2));
  animated.push((t) => (star.rotation.z = t * 0.15));
  // chase bulbs along the bottom of the sign
  const bulbs = new InstancedMesh(new SphereGeometry(0.035, 10, 8), new MeshBasicMaterial({ toneMapped: false }), 26);
  const m4 = new Matrix4();
  for (let i = 0; i < 26; i++) {
    m4.makeTranslation(-2.5 + i * 0.2, -0.82 + Math.sin((i / 25) * Math.PI) * -0.08, 0.14);
    bulbs.setMatrixAt(i, m4);
    bulbs.setColorAt(i, new Color('#fff1b8'));
  }
  sign.add(bulbs);
  const bulbOn = new Color('#fff1b8').multiplyScalar(1.8);
  const bulbOff = new Color('#5a3a20');
  animated.push((t) => {
    const step = Math.floor(t * 5);
    for (let i = 0; i < 26; i++) bulbs.setColorAt(i, (i + step) % 3 === 0 ? bulbOff : bulbOn);
    bulbs.instanceColor!.needsUpdate = true;
  });

  // ------------------------------------------------ bay headers (title plaques above each machine)
  for (const def of machines) {
    const bt = bayTransform(def.bay);
    if (!bt) continue;
    const headerTex = def.art?.logo
      ? artTexture(def.art.logo, 1024, 316, 'contain', shade(def.colors.cabinet, -0.35))
      : marqueeTexture(def.title, def.status === 'live' ? 'PLAY NOW' : def.status === 'coming-soon' ? 'COMING SOON' : 'OPEN BAY', def.colors, def.style);
    const header = new Mesh(new PlaneGeometry(1.3, 0.4), new MeshBasicMaterial({ map: headerTex, toneMapped: false }));
    const wallX = def.bay.startsWith('L') ? x0 + 0.05 : x1 - 0.05;
    header.position.set(wallX, 2.62, bt.pos.z);
    header.rotation.y = def.bay.startsWith('L') ? Math.PI / 2 : -Math.PI / 2;
    root.add(header);
    const frame = new Mesh(new BoxGeometry(1.38, 0.48, 0.05), paint(def.colors.trim, 0.25, 0.8));
    frame.position.set(def.bay.startsWith('L') ? x0 + 0.012 : x1 - 0.012, 2.62, bt.pos.z);
    frame.rotation.y = header.rotation.y;
    frame.userData.batch = true;
    root.add(frame);
    const hl = glowPlane(1.9, 1.0, def.colors.glow, 0.18);
    hl.position.set(wallX + (def.bay.startsWith('L') ? 0.01 : -0.01), 2.62, bt.pos.z);
    hl.rotation.y = header.rotation.y;
    root.add(hl);
  }

  // ------------------------------------------------ Orbit Lounge (centre)
  const lounge = new Group();
  lounge.position.copy(LOUNGE);
  root.add(lounge);
  const vinylPink = new MeshStandardMaterial({ map: vinylTexture('#ff3fa6', 10), roughness: 0.35, metalness: 0.05 });
  const vinylTeal = new MeshStandardMaterial({ map: vinylTexture('#19c6c2', 10), roughness: 0.35, metalness: 0.05 });
  const arcs: Array<[number, number, MeshStandardMaterial]> = [
    [Math.PI * 0.12, Math.PI * 0.88, vinylPink],
    [Math.PI * 1.12, Math.PI * 1.88, vinylTeal],
  ];
  for (const [a0, a1, mat] of arcs) {
    add(lounge, arcBlock(1.55, 2.15, a0, a1, 0.38), paint('#1a0b2e', 0.4, 0.2), [0, 0, 0]);
    add(lounge, arcBlock(1.6, 2.1, a0 + 0.02, a1 - 0.02, 0.1, 0.38), mat);
    add(lounge, arcBlock(2.0, 2.15, a0 + 0.02, a1 - 0.02, 0.45, 0.45), mat);
    add(lounge, arcBlock(2.13, 2.17, a0, a1, 0.02, 0.06), glow(mat === vinylPink ? DAYGLOW.pink : DAYGLOW.cyan, 1.3));
    for (let k = 0; k < 7; k++) {
      const a = a0 + ((a1 - a0) * (k + 0.5)) / 7;
      collider(colliders, 0.75, 0.9, 0.62, LOUNGE.x + Math.cos(a) * 1.85, 0.45, LOUNGE.z - Math.sin(a) * 1.85, a + Math.PI / 2);
    }
  }
  // atomic sculpture in the middle
  add(lounge, new CylinderGeometry(0.75, 0.85, 0.32, 40), paint('#2a0f55', 0.25, 0.3), [0, 0.16, 0]);
  add(lounge, new TorusGeometry(0.8, 0.025, 8, 48), glow(DAYGLOW.lime, 1.4), [0, 0.33, 0], [Math.PI / 2, 0, 0]);
  add(lounge, new CylinderGeometry(0.03, 0.05, 2.95, 12), MAT.chrome, [0, 1.78, 0]);
  const atom = new Group();
  atom.position.set(0, 2.98, 0);
  atom.scale.setScalar(0.68);
  atom.userData.dynamic = true;
  lounge.add(atom);
  add(atom, new SphereGeometry(0.16, 20, 16), glow(DAYGLOW.yellow, 1.5), undefined, undefined, false);
  const ringCols = [DAYGLOW.pink, DAYGLOW.cyan, DAYGLOW.lime];
  const rings: Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const r = add(atom, new TorusGeometry(0.62, 0.016, 8, 64), glow(ringCols[i], 1.5), undefined, [Math.PI / 2 + 0.2, (i * Math.PI) / 3, 0], false);
    r.scale.set(1, 0.42, 1);
    rings.push(r);
    const e = add(r, new SphereGeometry(0.05, 10, 8), glow('#ffffff', 1.8), [0.62, 0, 0], undefined, false);
    void e;
  }
  atom.add(glowPlane(2.0, 2.0, DAYGLOW.yellow, 0.16));
  animated.push((t) => {
    atom.rotation.y = t * 0.25;
    rings.forEach((r, i) => (r.rotation.z = t * (0.35 + i * 0.12)));
  });
  collider(colliders, 1.6, 1.2, 1.6, LOUNGE.x, 0.6, LOUNGE.z);
  // little kidney side tables between the sofa arcs
  for (const sx of [-1, 1]) {
    const tg = new ExtrudeGeometry(boomerangShape(0.9, 0.6), { depth: 0.04, bevelEnabled: false, curveSegments: 24 });
    tg.rotateX(-Math.PI / 2);
    add(lounge, tg, paint('#fff4d6', 0.2, 0.1), [sx * 2.75, 0.5, 0], [0, sx * Math.PI / 2, 0]);
    for (const k of [-0.18, 0.18]) add(lounge, new CylinderGeometry(0.01, 0.014, 0.5, 6), MAT.chrome, [sx * 2.75, 0.25, k]);
  }
  // boomerang canopy hanging over the lounge
  const canopy = new ExtrudeGeometry(boomerangShape(7.2, 4.4), { depth: 0.12, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2, curveSegments: 48 });
  canopy.rotateX(-Math.PI / 2);
  add(root, canopy, lambert('#1d0b45'), [LOUNGE.x, 3.42, LOUNGE.z]);
  {
    const s = boomerangShape(7.2, 4.4);
    const pts = s.getSpacedPoints(120).map((p) => v(LOUNGE.x + p.x, 3.38, LOUNGE.z - p.y));
    root.add(neonTube(pts, DAYGLOW.pink, 0.022, true, 3.0, 0.22));
    const pts2 = s.getSpacedPoints(120).map((p) => v(LOUNGE.x + p.x * 0.9, 3.36, LOUNGE.z - p.y * 0.9));
    root.add(neonTube(pts2, DAYGLOW.cyan, 0.014, true, 2.6, 0.16));
  }
  for (const [sx, sz] of [[-2.6, 0.2], [2.6, 0.2]]) {
    add(root, new CylinderGeometry(0.008, 0.008, 0.55, 6), MAT.chrome, [LOUNGE.x + sx, 3.72, LOUNGE.z + sz]);
  }
  // sputnik chandeliers
  for (const [sx, sz] of [[-2.2, -0.4], [2.2, -0.4], [0, 1.2]]) {
    const sp = new Group();
    sp.position.set(LOUNGE.x + sx, 3.0, LOUNGE.z + sz);
    root.add(sp);
    add(sp, new CylinderGeometry(0.006, 0.006, 0.42, 6), MAT.chrome, [0, 0.21, 0]);
    add(sp, new SphereGeometry(0.07, 14, 10), MAT.chrome);
    const dirs = 14;
    for (let i = 0; i < dirs; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / dirs);
      const th = Math.PI * (1 + Math.sqrt(5)) * i;
      const d = new Vector3(Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th));
      const rod = add(sp, new CylinderGeometry(0.004, 0.004, 0.3, 5), MAT.chrome, [d.x * 0.15, d.y * 0.15, d.z * 0.15]);
      rod.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), d);
      add(sp, new SphereGeometry(0.022, 8, 6), glow('#fff3d6', 1.6), [d.x * 0.31, d.y * 0.31, d.z * 0.31]);
    }
    sp.add(glowPlane(0.9, 0.9, '#ffd9a0', 0.25));
  }
  // two googie boomerang pylons flanking the lounge
  for (const sx of [-1, 1]) {
    const py = new Group();
    py.position.set(LOUNGE.x + sx * 3.25, 0, LOUNGE.z);
    root.add(py);
    const fin = new ExtrudeGeometry(boomerangShape(0.9, 3.6), { depth: 0.08, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, curveSegments: 24 });
    fin.rotateZ(Math.PI / 2);
    add(py, fin, paint(sx < 0 ? '#ff3fa6' : '#19c6c2', 0.25, 0.2), [0, 1.8, -0.04], [0, Math.PI / 2, 0]);
    add(py, new CylinderGeometry(0.06, 0.09, 3.42, 12), MAT.chrome, [0, 1.71, 0]);
    add(py, new CylinderGeometry(0.3, 0.34, 0.08, 24), MAT.blackGloss, [0, 0.04, 0]);
    collider(colliders, 0.5, 2, 0.5, py.position.x, 1, py.position.z);
  }

  // ------------------------------------------------ dance floor (in front of the jukebox)
  const tiles = 6;
  const tileS = 0.55;
  const df = new InstancedMesh(new BoxGeometry(tileS - 0.03, 0.02, tileS - 0.03), new MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.9 }), tiles * tiles);
  const dfCols = [DAYGLOW.pink, DAYGLOW.cyan, DAYGLOW.lime, DAYGLOW.orange, DAYGLOW.violet, DAYGLOW.yellow].map((c) => new Color(c));
  for (let i = 0; i < tiles; i++) {
    for (let j = 0; j < tiles; j++) {
      m4.makeTranslation(DANCE.x + (i - (tiles - 1) / 2) * tileS, 0.01, DANCE.z + (j - (tiles - 1) / 2) * tileS);
      df.setMatrixAt(i * tiles + j, m4);
      df.setColorAt(i * tiles + j, dfCols[(i + j) % dfCols.length]);
    }
  }
  root.add(df);
  add(root, new BoxGeometry(tiles * tileS + 0.08, 0.015, tiles * tileS + 0.08), MAT.chrome, [DANCE.x, 0.004, DANCE.z]);
  const tmp = new Color();
  // soft colour drift: each tile eases between colours over ~1.5 s (no flashing)
  animated.push((t) => {
    for (let i = 0; i < tiles; i++) {
      for (let j = 0; j < tiles; j++) {
        const phase = t * 0.6 + (i + j) * 0.5;
        const a = Math.floor(phase) % dfCols.length;
        const b = (a + 1) % dfCols.length;
        const f = phase % 1;
        tmp.copy(dfCols[a]).lerp(dfCols[b], f * f * (3 - 2 * f)).multiplyScalar(0.55 + 0.3 * Math.sin(phase * 1.3));
        df.setColorAt(i * tiles + j, tmp);
      }
    }
    df.instanceColor!.needsUpdate = true;
  });

  // ------------------------------------------------ jukebox
  const jukebox = new Group();
  jukebox.position.copy(JUKEBOX_POS);
  root.add(jukebox);
  const jw = 0.86;
  const jh = 1.2;
  const jd = 0.6;
  add(jukebox, new BoxGeometry(jw, jh, jd), paint('#5a1e14', 0.35, 0.15), [0, jh / 2, 0]);
  const arch = new CylinderGeometry(jw / 2, jw / 2, jd, 32, 1, false, -Math.PI / 2, Math.PI);
  arch.rotateX(Math.PI / 2);
  arch.rotateZ(Math.PI / 2);
  add(jukebox, arch, paint('#5a1e14', 0.35, 0.15), [0, jh, 0]);
  // bubble tubes along the arch (neon rainbow)
  const archPts = (r: number, z: number) => {
    const pts: Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const a = Math.PI - (i / 24) * Math.PI;
      pts.push(v(Math.cos(a) * r, jh + Math.sin(a) * r, z));
    }
    pts.unshift(v(-r, 0.25, z));
    pts.push(v(r, 0.25, z));
    return pts;
  };
  jukebox.add(neonTube(archPts(jw / 2 - 0.03, jd / 2 + 0.02), DAYGLOW.orange, 0.022, false, 2.6, 0.3));
  jukebox.add(neonTube(archPts(jw / 2 - 0.08, jd / 2 + 0.02), DAYGLOW.yellow, 0.016, false, 2.6, 0.24));
  jukebox.add(neonTube(archPts(jw / 2 - 0.13, jd / 2 + 0.02), DAYGLOW.pink, 0.014, false, 2.4, 0.22));
  // record window + selection panel
  const [jc, jctx] = makeCanvas(512, 512);
  jctx.fillStyle = '#120818';
  jctx.fillRect(0, 0, 512, 512);
  jctx.fillStyle = '#0a0a0a';
  jctx.beginPath();
  jctx.arc(256, 220, 150, 0, Math.PI * 2);
  jctx.fill();
  for (let r = 60; r < 150; r += 6) {
    jctx.strokeStyle = 'rgba(255,255,255,0.07)';
    jctx.beginPath();
    jctx.arc(256, 220, r, 0, Math.PI * 2);
    jctx.stroke();
  }
  jctx.fillStyle = DAYGLOW.pink;
  jctx.beginPath();
  jctx.arc(256, 220, 46, 0, Math.PI * 2);
  jctx.fill();
  glowText(jctx, 'EVO', 256, 222, { font: FONTS.sign, size: 34, color: '#fff' });
  for (let i = 0; i < 8; i++) {
    jctx.fillStyle = '#fff4d6';
    roundRect(jctx, 40 + (i % 4) * 112, 400 + Math.floor(i / 4) * 50, 96, 38, 6);
    jctx.fill();
  }
  glowText(jctx, 'SELECT  ★  CLICK TO CHANGE TRACK', 256, 488 - 120, { font: FONTS.tech, size: 22, color: DAYGLOW.cyan });
  const jface = new Mesh(new PlaneGeometry(jw - 0.18, jw - 0.18), new MeshBasicMaterial({ map: toTexture(jc), toneMapped: false }));
  jface.position.set(0, 0.95, jd / 2 + 0.006);
  jukebox.add(jface);
  const record = new Mesh(new CircleGeometry(0.2, 32), new MeshStandardMaterial({ color: '#111', roughness: 0.2, metalness: 0.3 }));
  record.position.set(0, 0.99, jd / 2 + 0.01);
  record.userData.batch = false;
  record.userData.keep = true;
  jukebox.add(record);
  const jglass = new Mesh(new PlaneGeometry(jw - 0.16, jw - 0.12), MAT.glass);
  jglass.position.set(0, 0.97, jd / 2 + 0.03);
  jukebox.add(jglass);
  add(jukebox, new BoxGeometry(jw - 0.1, 0.36, 0.02), new MeshStandardMaterial({ map: (() => {
    const t = woodTexture('#2b120c', 9);
    return t;
  })(), roughness: 0.5 }), [0, 0.3, jd / 2 + 0.01]);
  for (let i = 0; i < 9; i++) add(jukebox, new BoxGeometry(jw - 0.14, 0.012, 0.012), MAT.chrome, [0, 0.16 + i * 0.035, jd / 2 + 0.025]);
  add(jukebox, new BoxGeometry(jw + 0.02, 0.06, jd + 0.02), MAT.chrome, [0, 0.03, 0]);
  const jPool = glowPlane(2.2, 1.6, DAYGLOW.orange, 0.4);
  jPool.rotation.x = -Math.PI / 2;
  jPool.position.set(0, 0.013, 0.5);
  jukebox.add(jPool);
  const jukeboxHit = new Mesh(new BoxGeometry(jw + 0.1, 1.7, jd + 0.1), MAT.hitbox);
  jukeboxHit.position.set(0, 0.85, 0);
  jukeboxHit.userData.batch = false;
  jukebox.add(jukeboxHit);
  animated.push((t) => (record.rotation.z = -t * 3.5));
  collider(colliders, jw, 1.6, jd, JUKEBOX_POS.x, 0.8, JUKEBOX_POS.z);

  // ------------------------------------------------ snack bar (back right)
  const bar = new Group();
  bar.position.set(4.6, 0, z0 + 1.55);
  root.add(bar);
  const barLen = 6.2;
  const barTile = tileTexture('#ff3fa6', '#ffd6ec', '#3a0a26');
  barTile.repeat.set(barLen / 0.55, 2);
  add(bar, new BoxGeometry(barLen, 1.0, 0.6), new MeshStandardMaterial({ map: barTile, roughness: 0.25 }), [0, 0.5, 0]);
  add(bar, new BoxGeometry(barLen + 0.12, 0.06, 0.8), paint('#fff4d6', 0.2, 0.05), [0, 1.03, 0.04]);
  add(bar, new BoxGeometry(barLen + 0.14, 0.03, 0.03), MAT.chrome, [0, 1.03, 0.45]);
  bar.add(neonTube([v(-barLen / 2, 0.08, 0.31), v(barLen / 2, 0.08, 0.31)], DAYGLOW.cyan, 0.012, false, 3, 0.22));
  collider(colliders, barLen + 0.2, 1.2, 0.9, bar.position.x, 0.6, bar.position.z + 0.05);
  // stools
  for (let i = 0; i < 6; i++) {
    const sx = -barLen / 2 + 0.55 + i * ((barLen - 1.1) / 5);
    add(bar, new CylinderGeometry(0.2, 0.2, 0.09, 24), i % 2 ? vinylPink : vinylTeal, [sx, 0.76, 0.75]);
    add(bar, new TorusGeometry(0.2, 0.012, 6, 24), MAT.chrome, [sx, 0.72, 0.75], [Math.PI / 2, 0, 0]);
    add(bar, new CylinderGeometry(0.03, 0.03, 0.7, 10), MAT.chrome, [sx, 0.36, 0.75]);
    add(bar, new CylinderGeometry(0.22, 0.24, 0.03, 24), MAT.chrome, [sx, 0.015, 0.75]);
    add(bar, new TorusGeometry(0.17, 0.01, 6, 20), MAT.chrome, [sx, 0.3, 0.75], [Math.PI / 2, 0, 0]);
  }
  // back bar: soda fountain, popcorn machine, menu board
  add(bar, new BoxGeometry(barLen, 0.9, 0.5), paint('#2a0f55', 0.35, 0.1), [0, 0.45, -1.15]);
  add(bar, new BoxGeometry(barLen, 0.04, 0.55), paint('#fff4d6', 0.2), [0, 0.92, -1.15]);
  for (let i = 0; i < 4; i++) {
    add(bar, new BoxGeometry(0.22, 0.4, 0.3), MAT.brushed, [-2.2 + i * 0.3, 1.14, -1.15]);
    add(bar, new CylinderGeometry(0.012, 0.012, 0.08, 8), MAT.chrome, [-2.2 + i * 0.3, 1.0, -0.98]);
    add(bar, new PlaneGeometry(0.16, 0.12), glow([DAYGLOW.orange, DAYGLOW.lime, DAYGLOW.pink, DAYGLOW.cyan][i], 1.1), [-2.2 + i * 0.3, 1.24, -0.996]);
  }
  add(bar, new BoxGeometry(0.6, 0.7, 0.45), paint('#c8102e', 0.3, 0.2), [1.5, 1.29, -1.15]);
  const pop = new Mesh(new BoxGeometry(0.52, 0.42, 0.4), new MeshStandardMaterial({ color: '#ffe27a', emissive: new Color('#ffcc33'), emissiveIntensity: 0.9, transparent: true, opacity: 0.75, roughness: 0.1 }));
  pop.position.set(1.5, 1.33, -1.13);
  bar.add(pop);
  const [mc, mctx] = makeCanvas(1024, 384);
  mctx.fillStyle = '#100626';
  mctx.fillRect(0, 0, 1024, 384);
  glowText(mctx, 'SNACK BAR', 512, 70, { font: FONTS.sign, size: 80, color: '#fff', glow: DAYGLOW.lime, glowBlur: 24 });
  const items = ['SODA FOUNTAIN', 'POPCORN', 'SOFT PRETZELS', 'COFFEE', 'ICE CREAM FLOATS', 'NACHOS'];
  items.forEach((it, i) => glowText(mctx, it, 260 + (i % 2) * 500, 170 + Math.floor(i / 2) * 70, { font: FONTS.tech, size: 40, color: i % 2 ? DAYGLOW.cyan : DAYGLOW.pink }));
  add(bar, new PlaneGeometry(3.2, 1.2), new MeshBasicMaterial({ map: toTexture(mc), toneMapped: false }), [0, 2.35, -1.39], undefined, false);
  add(bar, new BoxGeometry(3.3, 1.3, 0.04), MAT.chrome, [0, 2.35, -1.42]);
  collider(colliders, barLen, 2, 0.6, bar.position.x, 1, bar.position.z - 1.15);

  // ------------------------------------------------ starlight booths (back left)
  for (const [bx, col] of [[-7.15, vinylPink], [-4.65, vinylTeal]] as Array<[number, MeshStandardMaterial]>) {
    const booth = new Group();
    booth.position.set(bx, 0, z0 + 1.15);
    root.add(booth);
    add(booth, arcBlock(0.75, 1.15, 0, Math.PI, 0.4), paint('#1a0b2e', 0.4, 0.2));
    add(booth, arcBlock(0.78, 1.12, 0.02, Math.PI - 0.02, 0.1, 0.4), col);
    add(booth, arcBlock(1.0, 1.15, 0.02, Math.PI - 0.02, 0.75, 0.45), col);
    add(booth, arcBlock(1.13, 1.17, 0, Math.PI, 0.02, 1.22), glow(col === vinylPink ? DAYGLOW.pink : DAYGLOW.cyan, 1.3));
    add(booth, new CylinderGeometry(0.42, 0.42, 0.04, 32), paint('#fff4d6', 0.15, 0.05), [0, 0.74, 0.1]);
    add(booth, new TorusGeometry(0.42, 0.015, 6, 32), MAT.chrome, [0, 0.74, 0.1], [Math.PI / 2, 0, 0]);
    add(booth, new CylinderGeometry(0.04, 0.04, 0.72, 10), MAT.chrome, [0, 0.36, 0.1]);
    add(booth, new CylinderGeometry(0.28, 0.3, 0.03, 24), MAT.chrome, [0, 0.015, 0.1]);
    // little table lamp
    add(booth, new CylinderGeometry(0.01, 0.01, 0.22, 6), MAT.chrome, [0.2, 0.87, 0.05]);
    add(booth, new SphereGeometry(0.05, 12, 8), glow('#ffe7b0', 1.5), [0.2, 0.99, 0.05]);
    booth.add(placed(glowPlane(0.7, 0.7, '#ffcf80', 0.25), 0.2, 0.99, 0.06));
    collider(colliders, 2.3, 1.2, 1.2, bx, 0.6, z0 + 0.6);
  }

  // ------------------------------------------------ welcome pylon by the door
  const pylon = new Group();
  pylon.position.set(-2.2, 0, -0.9);
  pylon.rotation.y = 0.5;
  root.add(pylon);
  add(pylon, new CylinderGeometry(0.04, 0.06, 2.4, 10), MAT.chrome, [0, 1.2, 0]);
  add(pylon, new CylinderGeometry(0.32, 0.36, 0.06, 24), MAT.blackGloss, [0, 0.03, 0]);
  const [pc, pctx] = makeCanvas(512, 640);
  pctx.fillStyle = '#140a2e';
  roundRect(pctx, 0, 0, 512, 640, 40);
  pctx.fill();
  pctx.strokeStyle = DAYGLOW.lime;
  pctx.lineWidth = 10;
  pctx.stroke();
  glowText(pctx, 'WELCOME', 256, 80, { font: FONTS.sign, size: 64, color: '#fff', glow: DAYGLOW.pink, glowBlur: 20 });
  const lines = [
    ['PINBALL', 'left wall'],
    ['VIDEO GAMES', 'right wall'],
    ['LOUNGE', 'centre + booths'],
    ['JUKEBOX', 'back wall, click it'],
  ];
  lines.forEach(([a, b], i) => {
    glowText(pctx, a, 256, 190 + i * 96, { font: FONTS.sign, size: 40, color: [DAYGLOW.cyan, DAYGLOW.orange, DAYGLOW.lime, DAYGLOW.yellow][i] });
    glowText(pctx, b, 256, 226 + i * 96, { font: FONTS.tech, size: 24, color: '#d8cfff' });
  });
  glowText(pctx, 'Point + click or walk up to PLAY', 256, 590, { font: FONTS.tech, size: 26, color: '#fff' });
  add(pylon, new PlaneGeometry(0.62, 0.78), new MeshBasicMaterial({ map: toTexture(pc), toneMapped: false, transparent: true }), [0, 1.7, 0.04], undefined, false);
  pylon.add(placed(glowPlane(1.2, 1.4, DAYGLOW.pink, 0.15), 0, 1.7, -0.03));
  add(pylon, new BoxGeometry(0.66, 0.82, 0.03), paint('#2a0f55', 0.3, 0.2), [0, 1.7, 0.02]);
  add(pylon, new SphereGeometry(0.06, 12, 10), glow(DAYGLOW.yellow, 1.6), [0, 2.48, 0]);
  {
    const sg = new Group();
    sg.position.set(0, 2.48, 0);
    pylon.add(sg);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      add(sg, new CylinderGeometry(0.005, 0.005, 0.24, 5), MAT.chrome, [Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0], [0, 0, a + Math.PI / 2]);
    }
  }
  collider(colliders, 0.4, 2, 0.4, pylon.position.x, 1, pylon.position.z);

  // ------------------------------------------------ atomic wall clock + planters
  const clock = new Group();
  clock.position.set(x1 - 0.05, 2.7, -12.4);
  clock.rotation.y = -Math.PI / 2;
  root.add(clock);
  add(clock, new CylinderGeometry(0.22, 0.22, 0.04, 32), paint('#fff4d6', 0.2), [0, 0, 0.02], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    add(clock, new CylinderGeometry(0.006, 0.006, 0.26, 5), MAT.chrome, [Math.cos(a) * 0.35, Math.sin(a) * 0.35, 0.02], [0, 0, a + Math.PI / 2]);
    add(clock, new SphereGeometry(0.025, 8, 6), glow(i % 2 ? DAYGLOW.pink : DAYGLOW.cyan, 1.3), [Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.02]);
  }
  const hands = new Group();
  hands.userData.dynamic = true;
  clock.add(hands);
  const hand = add(hands, new BoxGeometry(0.012, 0.16, 0.006), MAT.blackGloss, [0, 0.07, 0.05], undefined, false);
  const hand2 = add(hands, new BoxGeometry(0.016, 0.11, 0.006), MAT.blackGloss, [0, 0.05, 0.055], undefined, false);
  animated.push(() => {
    const d = new Date();
    hand.rotation.z = -(d.getMinutes() / 60) * Math.PI * 2;
    hand.position.set(Math.sin(-hand.rotation.z) * 0.07, Math.cos(hand.rotation.z) * 0.07, 0.05);
    const hr = -((d.getHours() % 12) / 12 + d.getMinutes() / 720) * Math.PI * 2;
    hand2.rotation.z = hr;
    hand2.position.set(Math.sin(-hr) * 0.05, Math.cos(hr) * 0.05, 0.055);
  });
  for (const [px, pz] of [[-8.3, -1.0], [8.3, -1.0], [-8.3, -11.4], [8.3, -11.4], [1.6, -16.4]]) {
    const pl = new Group();
    pl.position.set(px, 0, pz);
    root.add(pl);
    add(pl, new CylinderGeometry(0.28, 0.2, 0.5, 20), paint('#ff8a1f', 0.3, 0.1), [0, 0.25, 0]);
    add(pl, new TorusGeometry(0.28, 0.02, 6, 20), MAT.chrome, [0, 0.5, 0], [Math.PI / 2, 0, 0]);
    for (const leg of [0, 1, 2]) {
      const a = (leg / 3) * Math.PI * 2;
      add(pl, new CylinderGeometry(0.01, 0.01, 0.2, 5), MAT.chrome, [Math.cos(a) * 0.17, 0.0, Math.sin(a) * 0.17]);
    }
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2;
      const leaf = new CylinderGeometry(0.0, 0.05, 0.9 + (k % 3) * 0.25, 4);
      add(pl, leaf, lambert('#1f8a4c'), [Math.cos(a) * 0.1, 0.95 + (k % 3) * 0.12, Math.sin(a) * 0.1], [Math.sin(a) * 0.18, 0, Math.cos(a) * 0.18]);
    }
    collider(colliders, 0.6, 1.2, 0.6, px, 0.6, pz);
  }

  // ------------------------------------------------ machine footprints (colliders)
  for (const def of machines) {
    const bt = bayTransform(def.bay);
    if (!bt || def.status === 'open') continue;
    const isPin = def.kind === 'pinball';
    const len = isPin ? 1.45 : 0.9;
    const wid = isPin ? 0.8 : 0.7;
    // machines face along x, so their length runs along x
    collider(colliders, len, 1.6, wid, bt.pos.x + (isPin ? 0 : bt.rotY > 0 ? 0 : 0), 0.8, bt.pos.z);
  }

  // ------------------------------------------------ lights
  root.add(new HemisphereLight('#7a5cff', '#1a0a2a', 1.1));
  root.add(new AmbientLight('#4b2c7a', 0.35));
  const lights: Array<[string, number, [number, number, number]]> = [
    ['#ffd2f0', 7, [-6.2, 3.3, -6.1]],
    ['#c8f6ff', 7, [6.2, 3.3, -6.1]],
    ['#ff6fc4', 6, [0, 3.0, -7.4]],
    ['#ffc070', 6, [4.6, 3.0, -14.2]],
    ['#b48cff', 6, [-3, 3.0, -13.8]],
  ];
  for (const [c, i, p] of lights) {
    const l = new PointLight(c, i, 11, 1.2);
    l.position.set(p[0], p[1], p[2]);
    root.add(l);
  }

  void [DoubleSide, sparkle, Object3D];
  return {
    update(t: number) {
      for (const fn of animated) fn(t);
    },
    jukebox,
    jukeboxHit,
    colliders,
  };
}
