/**
 * A detailed, procedurally built pinball machine.
 * Local frame: floor at y=0, cabinet centred on x=0, the player stands at +Z.
 * Real-world proportions (Williams/Stern standard body): 0.72 m wide,
 * 1.38 m long, 0.93 m to the lockdown bar, backbox top ~1.9 m, 6.5° playfield.
 */
import {
  BoxGeometry,
  CapsuleGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DoubleSide,
  EdgesGeometry,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from '@iwsdk/core';
import type { MachineDef, MachineRuntime } from './machine-types.js';
import { add, glow, glowPlane, halo, MAT, paint, v } from './kit.js';
import {
  apronTexture,
  artTexture,
  coinDoorTexture,
  DotMatrix,
  FONTS,
  glowText,
  grilleTexture,
  loadTexture,
  makeCanvas,
  marqueeTexture,
  placeholderBackglass,
  shade,
  toTexture,
  woodTexture,
} from './textures.js';

const W = 0.72;
const L = 1.38;
const Y_BOTTOM = 0.66;
const Y_FRONT = 0.93;
const Y_BACK = 1.07;
const SLOPE = Math.atan((Y_BACK - Y_FRONT) / L);
const PF_W = 0.52;
const PF_L = 1.06;
const PF_FRONT = 0.62;
const PF_BACK = PF_FRONT - PF_L;
const PF_DEPTH = 0.11;
const BB = { w: 0.74, h: 0.8, d: 0.27, z0: -0.69, z1: -0.42 };

/** Height of the cabinet top rail at depth z. */
export function railTop(z: number): number {
  return Y_FRONT + (Y_BACK - Y_FRONT) * ((L / 2 - z) / L);
}

/** Box whose top slopes from front to back (the cabinet body). */
function wedge(width: number, length: number, yBottom: number, topAt: (z: number) => number, openTop = false): BoxGeometry {
  const g = new BoxGeometry(width, 1, length);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const z = p.getZ(i);
    p.setY(i, y > 0 ? topAt(z) : yBottom);
  }
  if (openTop && g.index) {
    // drop the +Y face (group 2) so the playfield shows through the open cabinet top
    const top = g.groups[2];
    const src = g.index.array as ArrayLike<number>;
    const keep: number[] = [];
    for (let i = 0; i < src.length; i++) if (i < top.start || i >= top.start + top.count) keep.push(src[i]);
    g.setIndex(keep);
    g.clearGroups();
  }
  g.computeVertexNormals();
  return g;
}

/** Side panel plane shaped like the cabinet side, for side art. */
function sidePanel(sign: 1 | -1, inset = 0.004): PlaneGeometry {
  const g = new PlaneGeometry(L - 0.02, 1, 8, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i); // -L/2..L/2 along the side
    const y = p.getY(i);
    const z = sign > 0 ? -u : u;
    p.setY(i, y > 0 ? railTop(z) - 0.012 : Y_BOTTOM + 0.012);
  }
  g.computeVertexNormals();
  g.rotateY((sign * Math.PI) / 2);
  g.translate(sign * (W / 2 + inset), 0, 0);
  return g;
}

function flipperGeo(len: number, r0: number, r1: number, depth: number): ExtrudeGeometry {
  const s = new Shape();
  s.absarc(0, 0, r0, Math.PI / 2, (Math.PI * 3) / 2, false);
  s.lineTo(len, -r1);
  s.absarc(len, 0, r1, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(0, r0);
  const g = new ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 10 });
  g.rotateX(-Math.PI / 2);
  return g;
}

function triPrism(a: [number, number], b: [number, number], c: [number, number], h: number): ExtrudeGeometry {
  const s = new Shape();
  s.moveTo(a[0], -a[1]);
  s.lineTo(b[0], -b[1]);
  s.lineTo(c[0], -c[1]);
  s.closePath();
  const g = new ExtrudeGeometry(s, { depth: h, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  return g;
}

/** Whitewood (prototype) playfield: plain birch with pencil layout marks. */
function whitewoodTexture(glowCol: string): ReturnType<typeof toTexture> {
  const [c, ctx] = makeCanvas(512, 1024);
  const base = woodTexture('#e6cf9f', 11).image as HTMLCanvasElement;
  ctx.drawImage(base, 0, 0, 512, 1024);
  ctx.strokeStyle = 'rgba(40,40,60,0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  for (const [x, y, r] of [[190, 330, 40], [322, 316, 40], [256, 220, 40]]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(60, 980);
  ctx.bezierCurveTo(30, 600, 120, 120, 256, 60);
  ctx.bezierCurveTo(392, 120, 482, 600, 452, 980);
  ctx.stroke();
  ctx.fillStyle = 'rgba(30,30,50,0.7)';
  ctx.font = `700 22px ${FONTS.mono}`;
  ctx.textAlign = 'center';
  ctx.fillText('DESIGN ELEMENTS', 256, 520);
  ctx.font = `700 16px ${FONTS.mono}`;
  ctx.fillText('PROTO 01  - WHITEWOOD', 256, 548);
  // blue painter's tape
  ctx.fillStyle = 'rgba(60,140,230,0.85)';
  ctx.fillRect(170, 600, 172, 28);
  ctx.fillStyle = '#fff';
  ctx.fillText('LAYOUT TBD', 256, 620);
  ctx.strokeStyle = glowCol;
  ctx.lineWidth = 3;
  ctx.strokeRect(120, 700, 272, 120);
  return toTexture(c);
}

export function buildPinball(def: MachineDef): MachineRuntime {
  const root = new Group();
  root.name = `pinball-${def.id}`;
  const col = def.colors;
  const live = def.status === 'live';

  // ------------------------------------------------ open bay: hologram outline
  if (def.status === 'open') {
    return buildOpenPinballBay(def, root);
  }

  const cabinetPaint = paint(col.cabinet, 0.28, 0.2);
  const trimMetal = paint(col.trim, 0.25, 0.85);
  const legMat = def.id === 'lodger' ? MAT.blackGloss : MAT.chrome;

  // ------------------------------------------------ body
  add(root, wedge(W, L, Y_BOTTOM, railTop, true), cabinetPaint);
  // inner walls so the open top doesn't show the outside paint from inside
  add(root, wedge(W - 0.04, L - 0.04, Y_BOTTOM + 0.02, (z) => railTop(z) - 0.004, true), MAT.blackPlastic);
  // side art panels (left / right)
  const sideTex = def.art?.side
    ? artTexture(def.art.side, 1024, 256, def.id === 'signal' ? 'contain' : 'cover', col.cabinet, (ctx, w, h) => {
        ctx.fillStyle = col.trim;
        ctx.fillRect(0, h - 10, w, 10);
        ctx.fillRect(0, 0, w, 6);
      })
    : sideStripeTexture(def);
  const sideMat = new MeshStandardMaterial({ map: sideTex, roughness: 0.3, metalness: 0.1 });
  add(root, sidePanel(1), sideMat, undefined, undefined, false);
  add(root, sidePanel(-1), sideMat, undefined, undefined, false);
  // bottom cover
  add(root, new BoxGeometry(W - 0.02, 0.02, L - 0.02), MAT.blackPlastic, [0, Y_BOTTOM - 0.005, 0]);

  // side armor rails along the top edges
  const railLen = Math.hypot(L, Y_BACK - Y_FRONT);
  for (const sx of [-1, 1]) {
    add(root, new BoxGeometry(0.045, 0.014, railLen), MAT.brushed, [sx * (W / 2 - 0.012), (Y_FRONT + Y_BACK) / 2 + 0.006, 0], [SLOPE, 0, 0]);
  }
  // front: lockdown bar and its receiver
  add(root, new CapsuleGeometry(0.02, W - 0.06, 4, 10), MAT.chrome, [0, Y_FRONT + 0.008, L / 2 - 0.02], [0, 0, Math.PI / 2]);
  add(root, new BoxGeometry(W - 0.02, 0.02, 0.06), MAT.chrome, [0, Y_FRONT - 0.004, L / 2 - 0.035]);

  // coin door
  const coinMat = new MeshStandardMaterial({ map: coinDoorTexture(col.trim), roughness: 0.4, metalness: 0.4, emissive: new Color('#ffffff'), emissiveIntensity: 0.25 });
  coinMat.emissiveMap = coinMat.map;
  add(root, new BoxGeometry(0.3, 0.2, 0.014), coinMat, [0, Y_BOTTOM + 0.12, L / 2 + 0.007], undefined, false);
  // start button (front-left) and launch button / plunger (front-right)
  const startBtn = add(root, new CylinderGeometry(0.016, 0.016, 0.02, 16), glow(live ? '#fff07a' : '#888866', live ? 1.4 : 0.6), [-0.22, Y_FRONT - 0.07, L / 2 + 0.008], [Math.PI / 2, 0, 0], false);
  add(root, new CylinderGeometry(0.022, 0.022, 0.006, 16), MAT.chrome, [-0.22, Y_FRONT - 0.07, L / 2 + 0.002], [Math.PI / 2, 0, 0]);
  // plunger: housing plate, rod, knob
  add(root, new BoxGeometry(0.07, 0.07, 0.006), MAT.chrome, [0.24, Y_FRONT - 0.075, L / 2 + 0.003]);
  add(root, new CylinderGeometry(0.005, 0.005, 0.07, 10), MAT.chrome, [0.24, Y_FRONT - 0.075, L / 2 + 0.04], [Math.PI / 2, 0, 0]);
  add(root, new CylinderGeometry(0.016, 0.014, 0.04, 16), paint(col.accent, 0.3, 0.1), [0.24, Y_FRONT - 0.075, L / 2 + 0.085], [Math.PI / 2, 0, 0]);
  // flipper buttons on both sides
  for (const sx of [-1, 1]) {
    add(root, new CylinderGeometry(0.017, 0.017, 0.016, 16), paint(col.accent, 0.25, 0.1), [sx * (W / 2 + 0.008), Y_FRONT - 0.06, L / 2 - 0.11], [0, 0, Math.PI / 2]);
    add(root, new CylinderGeometry(0.024, 0.024, 0.004, 16), MAT.chrome, [sx * (W / 2 + 0.001), Y_FRONT - 0.06, L / 2 - 0.11], [0, 0, Math.PI / 2]);
  }

  // legs with leg plates and levelers
  const legH = Y_BOTTOM + 0.13;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * (W / 2 + 0.028);
      const z = sz * (L / 2 - 0.05);
      const leg = new BoxGeometry(0.055, legH, 0.055);
      const p = leg.attributes.position;
      for (let i = 0; i < p.count; i++) {
        if (p.getY(i) < 0) {
          p.setX(i, p.getX(i) * 0.75 + sx * 0.012);
          p.setZ(i, p.getZ(i) * 0.75 + sz * 0.012);
        }
      }
      leg.computeVertexNormals();
      add(root, leg, legMat, [x, legH / 2 + 0.02, z]);
      add(root, new BoxGeometry(0.004, 0.13, 0.11), MAT.chrome, [sx * (W / 2 + 0.002), Y_BOTTOM + 0.07, z]);
      add(root, new CylinderGeometry(0.006, 0.006, 0.03, 8), MAT.brushed, [x + sx * 0.012, 0.025, z + sz * 0.012]);
      add(root, new CylinderGeometry(0.024, 0.026, 0.01, 16), MAT.rubberBlack, [x + sx * 0.012, 0.005, z + sz * 0.012]);
    }
  }

  // ------------------------------------------------ playfield (sloped frame)
  const pfCenterZ = (PF_FRONT + PF_BACK) / 2;
  const pf = new Group();
  pf.position.set(0, railTop(pfCenterZ) - PF_DEPTH, pfCenterZ);
  pf.rotation.x = SLOPE;
  root.add(pf);

  let pfTex;
  if (def.art?.playfield) {
    pfTex = artTexture(def.art.playfield, 512, 1024, 'cover', '#111', def.id === 'lodger' ? lodgerPlayfieldOverlay(def.art.inlay) : undefined);
  } else {
    pfTex = whitewoodTexture(col.glow);
  }
  const pfMat = new MeshStandardMaterial({ map: pfTex, roughness: 0.28, metalness: 0.05, emissive: new Color('#ffffff'), emissiveMap: pfTex, emissiveIntensity: live ? 0.42 : 0.28 });
  add(pf, new PlaneGeometry(PF_W, PF_L), pfMat, [0, 0, 0], [-Math.PI / 2, 0, 0], false);
  // inner side walls ("sideboards") between playfield and rails
  const sideboard = paint(shade(col.cabinet, -0.45), 0.35, 0.1);
  for (const sx of [-1, 1]) {
    add(pf, new PlaneGeometry(PF_L, 0.13), sideboard, [sx * (PF_W / 2 + 0.05), 0.055, 0], [0, -sx * Math.PI / 2 + sx * 0.0, 0]);
    add(pf, new BoxGeometry(0.1, 0.004, PF_L), sideboard, [sx * (PF_W / 2 + 0.05), -0.002, 0]);
  }
  // back panel under the backbox
  add(pf, new PlaneGeometry(PF_W + 0.2, 0.14), sideboard, [0, 0.06, -PF_L / 2], undefined);

  // apron
  const apronMat = new MeshStandardMaterial({ map: apronTexture(def.title, col, live), roughness: 0.5 });
  add(pf, new BoxGeometry(PF_W, 0.03, 0.12), apronMat, [0, 0.015, PF_L / 2 - 0.06], undefined, false);
  // shooter lane wall and outer orbit rail
  add(pf, new BoxGeometry(0.006, 0.03, PF_L * 0.78), MAT.brushed, [PF_W / 2 - 0.035, 0.015, PF_L * 0.06]);
  const orbit = new CatmullRomCurve3([v(PF_W / 2 - 0.01, 0.012, 0.35), v(PF_W / 2 - 0.02, 0.012, -0.35), v(0.12, 0.012, -PF_L / 2 + 0.03), v(-0.12, 0.012, -PF_L / 2 + 0.03), v(-PF_W / 2 + 0.02, 0.012, -0.3), v(-PF_W / 2 + 0.01, 0.012, 0.2)]);
  add(pf, new TubeGeometry(orbit, 60, 0.004, 6, false), MAT.chrome);

  // flippers (Lodger has four)
  const flipperRubber = paint(col.accent, 0.6, 0);
  const flipperGeoLower = flipperGeo(0.072, 0.012, 0.006, 0.02);
  const flipperGeoRubber = flipperGeo(0.074, 0.0135, 0.0075, 0.012);
  const flipperSpots: Array<[number, number, number]> = [
    [-0.118, 0.36, -0.42],
    [0.118, 0.36, Math.PI + 0.42],
  ];
  if (def.id === 'lodger') {
    flipperSpots.push([-0.21, -0.02, -0.25], [0.21, -0.02, Math.PI + 0.25]);
  }
  for (const [x, z, rot] of flipperSpots) {
    add(pf, flipperGeoLower, MAT.rubberWhite, [x, 0.004, z], [0, rot, 0]);
    add(pf, flipperGeoRubber, flipperRubber, [x, 0.008, z], [0, rot, 0]);
    add(pf, new CylinderGeometry(0.004, 0.004, 0.03, 8), MAT.chrome, [x, 0.015, z]);
  }
  // slingshots with white rubber
  const slingPlastic = new MeshStandardMaterial({ color: col.glow, roughness: 0.15, transparent: true, opacity: 0.75, emissive: new Color(col.glow), emissiveIntensity: 0.25 });
  for (const sx of [-1, 1]) {
    add(pf, triPrism([sx * 0.2, 0.12], [sx * 0.2, 0.28], [sx * 0.12, 0.3], 0.03), slingPlastic, [0, 0, 0], undefined, true);
    add(pf, new BoxGeometry(0.005, 0.025, 0.17), MAT.rubberWhite, [sx * 0.165, 0.0125, 0.21], [0, sx * 0.47, 0]);
    // inlane / outlane guides
    add(pf, new BoxGeometry(0.004, 0.02, 0.2), MAT.brushed, [sx * 0.2, 0.01, 0.27], [0, -sx * 0.55, 0]);
  }
  // posts with rubber rings
  const postSpots: Array<[number, number]> = [[-0.2, 0.1], [0.2, 0.1], [-0.15, -0.12], [0.15, -0.12], [-0.06, -0.08], [0.06, -0.08], [-0.22, -0.3], [0.2, -0.3]];
  for (const [x, z] of postSpots) {
    add(pf, new CylinderGeometry(0.005, 0.005, 0.035, 8), MAT.rubberWhite, [x, 0.0175, z]);
    add(pf, new TorusGeometry(0.007, 0.0028, 6, 12), MAT.rubberBlack, [x, 0.018, z], [Math.PI / 2, 0, 0]);
  }
  // drop targets
  for (let i = 0; i < 4; i++) {
    add(pf, new BoxGeometry(0.022, 0.03, 0.006), paint(col.trim, 0.4, 0.1), [-0.2 + i * 0.026, 0.015, -0.18 + i * 0.012], [0, 0.45, 0]);
  }

  // pop bumpers (caps are a dynamic per-machine material for attract pulsing)
  const capMat = new MeshBasicMaterial({ color: new Color(col.glow), toneMapped: false });
  const bumpers: Array<[number, number]> = [[-0.08, -0.24], [0.08, -0.26], [0, -0.37]];
  const capGroup = new Group();
  capGroup.userData.dynamic = true;
  pf.add(capGroup);
  for (const [x, z] of bumpers) {
    add(pf, new CylinderGeometry(0.037, 0.037, 0.008, 20), MAT.blackPlastic, [x, 0.004, z]);
    add(pf, new CylinderGeometry(0.034, 0.03, 0.014, 20), MAT.rubberWhite, [x, 0.014, z]);
    add(pf, new CylinderGeometry(0.026, 0.026, 0.03, 20), MAT.glass, [x, 0.035, z]);
    add(capGroup, new CylinderGeometry(0.033, 0.033, 0.009, 20), capMat, [x, 0.054, z], undefined, false);
  }
  // wire ramp: two chrome wires with ribs, rising over the bumpers
  const rampPts = [v(0.17, 0.02, 0.05), v(0.2, 0.06, -0.1), v(0.16, 0.11, -0.3), v(0.0, 0.13, -0.44), v(-0.16, 0.11, -0.3), v(-0.2, 0.07, -0.08), v(-0.19, 0.03, 0.12)];
  for (const off of [-0.012, 0.012]) {
    const pts = rampPts.map((p) => p.clone().add(new Vector3(off * Math.sign(p.x || 1), 0, 0)));
    add(pf, new TubeGeometry(new CatmullRomCurve3(pts), 80, 0.0022, 5, false), MAT.chrome);
  }
  const rampCurve = new CatmullRomCurve3(rampPts);
  for (let i = 1; i < 14; i++) {
    const p = rampCurve.getPoint(i / 14);
    add(pf, new BoxGeometry(0.03, 0.003, 0.003), MAT.chrome, [p.x, p.y - 0.006, p.z], [0, Math.atan2(rampCurve.getTangent(i / 14).x, rampCurve.getTangent(i / 14).z), 0]);
    if (i % 4 === 0) add(pf, new CylinderGeometry(0.002, 0.002, p.y, 5), MAT.brushed, [p.x, p.y / 2, p.z]);
  }

  // insert lights: one instanced draw call, chased in attract mode
  const insertSpots: Array<[number, number, number]> = [];
  for (let i = 0; i < 5; i++) insertSpots.push([0, 0.22 - i * 0.05, 0.011]);
  for (let i = 0; i < 4; i++) insertSpots.push([-0.13 + i * 0.012, 0.02 - i * 0.05, 0.009]);
  for (let i = 0; i < 4; i++) insertSpots.push([0.13 - i * 0.012, 0.02 - i * 0.05, 0.009]);
  for (let i = 0; i < 6; i++) insertSpots.push([-0.1 + i * 0.04, 0.3, 0.008]);
  for (let i = 0; i < 3; i++) insertSpots.push([-0.04 + i * 0.04, 0.12, 0.013]);
  const insertGeo = new CylinderGeometry(1, 1, 0.002, 14);
  const inserts = new InstancedMesh(insertGeo, new MeshBasicMaterial({ toneMapped: false }), insertSpots.length);
  const m4 = new Matrix4();
  const palette = [new Color(col.glow), new Color(col.accent), new Color(col.trim), new Color('#ffffff')];
  insertSpots.forEach(([x, z, r], i) => {
    m4.makeScale(r, 1, r).setPosition(x, 0.0015, z);
    inserts.setMatrixAt(i, m4);
    inserts.setColorAt(i, palette[i % palette.length]);
  });
  inserts.userData.batch = false;
  pf.add(inserts);
  const insertBase = insertSpots.map((_, i) => palette[i % palette.length].clone());

  // the ball
  const ball = new Mesh(new SphereGeometry(0.0135, 20, 14), MAT.chrome);
  ball.userData.batch = false;
  ball.position.set(PF_W / 2 - 0.018, 0.0135, PF_L / 2 - 0.16);
  pf.add(ball);

  // glass
  const glass = new Mesh(new PlaneGeometry(W - 0.07, L - 0.32), MAT.glass);
  glass.rotation.x = -Math.PI / 2 + SLOPE;
  const glassZ = (L / 2 - 0.03 + BB.z1) / 2;
  glass.position.set(0, railTop(glassZ) - 0.012, glassZ);
  glass.scale.set(1, (L / 2 - 0.03 - BB.z1) / (L - 0.32), 1);
  glass.renderOrder = 2;
  root.add(glass);

  // ------------------------------------------------ backbox
  const bbY0 = railTop((BB.z0 + BB.z1) / 2) - 0.01;
  const bbZc = (BB.z0 + BB.z1) / 2;
  add(root, new BoxGeometry(BB.w, BB.h, BB.d), cabinetPaint, [0, bbY0 + BB.h / 2, bbZc]);
  // trim edges
  for (const sx of [-1, 1]) add(root, new BoxGeometry(0.012, BB.h, 0.012), trimMetal, [sx * (BB.w / 2), bbY0 + BB.h / 2, BB.z1]);
  add(root, new BoxGeometry(BB.w + 0.012, 0.012, 0.012), trimMetal, [0, bbY0 + BB.h, BB.z1]);
  add(root, new BoxGeometry(BB.w + 0.02, 0.03, BB.d + 0.02), MAT.blackGloss, [0, bbY0 + BB.h + 0.015, bbZc]);
  // backglass (translite): unlit so it reads backlit
  const bgTex = def.art?.backglass
    ? artTexture(def.art.backglass, 1024, 680, 'cover', '#000')
    : placeholderBackglass(def.title, def.subtitle, col, def.status, def.style);
  const backglass = new Mesh(new PlaneGeometry(BB.w - 0.06, 0.45), new MeshBasicMaterial({ map: bgTex, toneMapped: false, color: new Color(0.92, 0.92, 0.92) }));
  backglass.position.set(0, bbY0 + BB.h - 0.035 - 0.225, BB.z1 + 0.004);
  root.add(backglass);
  add(root, new BoxGeometry(BB.w - 0.04, 0.012, 0.01), MAT.chrome, [0, bbY0 + BB.h - 0.03, BB.z1 + 0.006]);
  add(root, new BoxGeometry(BB.w - 0.04, 0.012, 0.01), MAT.chrome, [0, bbY0 + BB.h - 0.035 - 0.455, BB.z1 + 0.006]);
  // speaker panel with DMD
  const spY = bbY0 + 0.15;
  add(root, new BoxGeometry(BB.w - 0.02, 0.27, 0.012), MAT.blackPlastic, [0, spY, BB.z1 + 0.006]);
  const grille = new MeshStandardMaterial({ map: grilleTexture(), roughness: 0.6, metalness: 0.4 });
  for (const sx of [-1, 1]) {
    add(root, new CylinderGeometry(0.06, 0.06, 0.004, 24), grille, [sx * 0.26, spY, BB.z1 + 0.013], [Math.PI / 2, 0, 0], false);
    add(root, new TorusGeometry(0.061, 0.004, 6, 24), MAT.chrome, [sx * 0.26, spY, BB.z1 + 0.014]);
  }
  const dmdPages = live
    ? [def.title.toUpperCase(), `${def.subtitle.toUpperCase()}`, 'FREE PLAY|PRESS START', "EVO'S ARCADE"]
    : def.status === 'coming-soon'
      ? [def.title.toUpperCase(), 'COMING|SOON', 'IN DEVELOPMENT|STAY TUNED']
      : ['BAY OPEN'];
  const dmd = new DotMatrix('#ff7a1a', dmdPages);
  const dmdMesh = new Mesh(new PlaneGeometry(0.34, 0.085), new MeshBasicMaterial({ map: dmd.texture, toneMapped: false }));
  dmdMesh.position.set(0, spY + 0.01, BB.z1 + 0.0135);
  root.add(dmdMesh);
  add(root, new BoxGeometry(0.36, 0.105, 0.004), MAT.chrome, [0, spY + 0.01, BB.z1 + 0.011]);
  // backbox lock
  add(root, new CylinderGeometry(0.008, 0.008, 0.01, 12), MAT.chrome, [0, bbY0 + BB.h - 0.012, BB.z1 + 0.004], [Math.PI / 2, 0, 0]);

  // toppers
  if (def.art?.topper) {
    const top = new Mesh(new PlaneGeometry(0.7, 0.3), new MeshBasicMaterial({ map: loadTexture(def.art.topper), toneMapped: false }));
    top.position.set(0, bbY0 + BB.h + 0.18, BB.z1 - 0.06);
    root.add(top);
    add(root, new BoxGeometry(0.72, 0.32, 0.08), MAT.blackGloss, [0, bbY0 + BB.h + 0.18, BB.z1 - 0.105]);
  } else if (def.id === 'evoland') {
    // googie atomic star topper
    const star = new Group();
    star.position.set(0, bbY0 + BB.h + 0.2, bbZc);
    root.add(star);
    add(star, new CylinderGeometry(0.008, 0.008, 0.14, 8), MAT.chrome, [0, -0.09, 0]);
    add(star, new SphereGeometry(0.03, 16, 12), glow(col.trim, 1.4));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      add(star, new CylinderGeometry(0.003, 0.003, 0.18, 6), MAT.chrome, [Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0], [0, 0, a + Math.PI / 2]);
      add(star, new SphereGeometry(0.012, 10, 8), glow(i % 2 ? col.glow : col.accent, 1.5), [Math.cos(a) * 0.18, Math.sin(a) * 0.18, 0]);
    }
    star.add(glowPlane(0.6, 0.6, col.glow, 0.25));
  } else if (def.id === 'signal') {
    add(root, new CylinderGeometry(0.004, 0.004, 0.26, 6), MAT.chrome, [0.3, bbY0 + BB.h + 0.13, bbZc]);
    add(root, new SphereGeometry(0.02, 12, 10), glow('#ff3b4e', 1.6), [0.3, bbY0 + BB.h + 0.27, bbZc]);
  } else if (def.status === 'coming-soon') {
    // "coming soon" header card on top
    const [c, ctx] = makeCanvas(512, 128);
    ctx.fillStyle = col.accent;
    ctx.fillRect(0, 0, 512, 128);
    glowText(ctx, 'COMING SOON', 256, 66, { font: FONTS.sign, size: 58, color: '#120a1e' });
    const card = new Mesh(new PlaneGeometry(0.62, 0.155), new MeshBasicMaterial({ map: toTexture(c), toneMapped: false }));
    card.position.set(0, bbY0 + BB.h + 0.1, bbZc + 0.02);
    root.add(card);
  }

  // marquee / title card on the floor bay sign is handled by the room; here a little price card
  void marqueeTexture;

  // under-cabinet glow pool (blacklight floor wash)
  const pool = glowPlane(1.5, 2.1, col.glow, live ? 0.55 : 0.35);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.012, 0);
  root.add(pool);

  // interaction hit target (invisible box over the whole machine)
  const hit = new Mesh(new BoxGeometry(W + 0.1, 1.95, L + 0.1), MAT.hitbox);
  hit.position.set(0, 0.98, 0);
  hit.userData.batch = false;
  root.add(hit);

  // ------------------------------------------------ runtime
  const ballPath = new CatmullRomCurve3([v(0.0, 0.0135, 0.25), v(0.16, 0.0135, 0.05), v(0.12, 0.0135, -0.25), v(-0.02, 0.0135, -0.3), v(-0.15, 0.0135, -0.1), v(-0.1, 0.0135, 0.15)], true);
  const tmpColor = new Color();
  const capBase = new Color(col.glow);
  const startBase = (startBtn.material as MeshBasicMaterial).color.clone();
  const startMat = (startBtn.material as MeshBasicMaterial).clone();
  startBtn.material = startMat;

  // hand tracking: an invisible pad over the START button, pressed with a fingertip
  const pokePad = new Mesh(new CylinderGeometry(0.032, 0.032, 0.03, 16), new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  pokePad.position.copy(startBtn.position);
  pokePad.rotation.copy(startBtn.rotation);
  pokePad.userData.batch = false;
  root.add(pokePad);

  return {
    def,
    root,
    hitTarget: hit,
    pokeTarget: pokePad,
    promptAnchor: new Vector3(0, 2.05, 0.2),
    standPoint: new Vector3(0, 0, L / 2 + 0.55),
    update(t: number, near: boolean, hovered: boolean) {
      if (!near) return;
      dmd.render(t + def.index * 0.7);
      // chase inserts at ~6 Hz, a soft wave, never a full-field flash
      const step = Math.floor(t * 6);
      for (let i = 0; i < insertBase.length; i++) {
        const on = (i + step) % 5 === 0 || (live && (i * 7 + step) % 11 === 0);
        tmpColor.copy(insertBase[i]).multiplyScalar(on ? 1.6 : live ? 0.22 : 0.12);
        inserts.setColorAt(i, tmpColor);
      }
      inserts.instanceColor!.needsUpdate = true;
      const pulse = 0.7 + 0.5 * Math.sin(t * 2.2 + def.index);
      capMat.color.copy(capBase).multiplyScalar(live ? pulse * 1.4 : 0.5);
      if (live) {
        const u = (t * 0.09 + def.index * 0.13) % 1;
        ball.position.copy(ballPath.getPointAt(u));
      }
      startMat.color.copy(startBase).multiplyScalar(hovered ? 2.2 : live ? 0.9 + 0.5 * Math.sin(t * 3) : 0.6);
    },
  };
}

function sideStripeTexture(def: MachineDef) {
  const [c, ctx] = makeCanvas(1024, 256);
  const col = def.colors;
  ctx.fillStyle = col.cabinet;
  ctx.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = [col.glow, col.accent, col.trim][i];
    ctx.beginPath();
    ctx.moveTo(0, 150 + i * 26);
    ctx.lineTo(1024, 60 + i * 26);
    ctx.lineTo(1024, 76 + i * 26);
    ctx.lineTo(0, 166 + i * 26);
    ctx.fill();
  }
  glowText(ctx, def.title.toUpperCase(), 330, 96, { font: def.style === 'design' ? FONTS.mono : FONTS.sign, size: 56, color: '#fff', glow: col.glow, glowBlur: 14 });
  return toTexture(c);
}

/** Lodger's playfield texture is plain wood: lay the hand-drawn map in as a centre inlay. */
function lodgerPlayfieldOverlay(inlay?: string) {
  let img: HTMLImageElement | null = null;
  if (inlay) {
    img = new Image();
    img.src = inlay;
  }
  return (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    if (img && img.complete && img.naturalWidth) {
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.drawImage(img, w * 0.12, h * 0.18, w * 0.76, w * 0.76 * 0.75);
      ctx.restore();
      ctx.strokeStyle = '#c9a45c';
      ctx.lineWidth = 6;
      ctx.strokeRect(w * 0.12, h * 0.18, w * 0.76, w * 0.76 * 0.75);
    }
    // chevron lanes near the flippers
    ctx.fillStyle = '#d63a3a';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(w / 2 - 40, h * 0.66 + i * 26);
      ctx.lineTo(w / 2, h * 0.66 + i * 26 - 18);
      ctx.lineTo(w / 2 + 40, h * 0.66 + i * 26);
      ctx.lineTo(w / 2 + 40, h * 0.66 + i * 26 + 8);
      ctx.lineTo(w / 2, h * 0.66 + i * 26 - 10);
      ctx.lineTo(w / 2 - 40, h * 0.66 + i * 26 + 8);
      ctx.fill();
    }
  };
}

/** An open bay: a glowing wireframe of a pinball machine waiting for its table. */
function buildOpenPinballBay(def: MachineDef, root: Group): MachineRuntime {
  const col = def.colors;
  const lineMat = new LineBasicMaterial({ color: new Color(col.glow).multiplyScalar(1.4), toneMapped: false, transparent: true, opacity: 0.85 });
  const ghost = new Group();
  ghost.userData.dynamic = true;
  root.add(ghost);
  const shapes: Array<[BoxGeometry, [number, number, number]]> = [
    [wedge(W, L, Y_BOTTOM, railTop), [0, 0, 0]],
    [new BoxGeometry(BB.w, BB.h, BB.d), [0, railTop(-0.55) + BB.h / 2, (BB.z0 + BB.z1) / 2]],
  ];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) shapes.push([new BoxGeometry(0.05, Y_BOTTOM, 0.05), [sx * (W / 2 + 0.02), Y_BOTTOM / 2, sz * (L / 2 - 0.05)]]);
  for (const [g, p] of shapes) {
    const ls = new LineSegments(new EdgesGeometry(g), lineMat);
    ls.position.set(p[0], p[1], p[2]);
    ghost.add(ls);
  }
  const faceMat = new MeshBasicMaterial({ color: col.glow, transparent: true, opacity: 0.05, depthWrite: false, side: DoubleSide });
  const face = new Mesh(wedge(W, L, Y_BOTTOM, railTop), faceMat);
  ghost.add(face);
  // floor outline
  const outline = new LineSegments(new EdgesGeometry(new BoxGeometry(W + 0.3, 0.001, L + 0.3)), new LineBasicMaterial({ color: new Color(col.accent).multiplyScalar(1.3), toneMapped: false }));
  outline.position.y = 0.01;
  root.add(outline);
  const pool = glowPlane(1.4, 2.0, col.glow, 0.25);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.012;
  root.add(pool);
  const [c, ctx] = makeCanvas(512, 192);
  glowText(ctx, def.title.toUpperCase(), 256, 70, { font: FONTS.sign, size: 46, color: '#fff', glow: col.glow, glowBlur: 18 });
  glowText(ctx, 'BAY OPEN  -  NEXT GAME LANDS HERE', 256, 138, { font: FONTS.tech, size: 24, color: col.accent });
  const sign = new Mesh(new PlaneGeometry(0.8, 0.3), new MeshBasicMaterial({ map: toTexture(c), transparent: true, toneMapped: false, depthWrite: false }));
  sign.position.set(0, 1.55, 0.2);
  ghost.add(sign);
  const hit = new Mesh(new BoxGeometry(W + 0.1, 1.9, L + 0.1), MAT.hitbox);
  hit.position.y = 0.95;
  root.add(hit);
  void halo;
  return {
    def,
    root,
    hitTarget: hit,
    promptAnchor: new Vector3(0, 1.95, 0.2),
    standPoint: new Vector3(0, 0, L / 2 + 0.55),
    update(t: number, near: boolean) {
      if (!near) return;
      lineMat.opacity = 0.55 + 0.3 * Math.sin(t * 1.6);
      sign.position.y = 1.55 + Math.sin(t * 0.9) * 0.03;
    },
  };
}

export const PINBALL_DIMS = { W, L, BB, railTop };
export type { Object3D };
