import * as THREE from 'three';

export interface PrismaticTitleRig {
  group: THREE.Group;
  letterMats: THREE.MeshStandardMaterial[];
  archTrimMat: THREE.MeshStandardMaterial;
  backglowLight: THREE.PointLight;
  eventLightLeft: THREE.PointLight;
  eventLightRight: THREE.PointLight;
  eventBeamGroup: THREE.Group;
  eventBeams: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; baseAngle: number }[];
  eventCrownHaloMat: THREE.MeshBasicMaterial;
}

export interface BackglassTitleRig {
  group: THREE.Group;
  letterMats: THREE.MeshStandardMaterial[];
}

export interface CenterpieceSculptureRig {
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
  eyeMats: THREE.MeshStandardMaterial[];
  crystalMats: THREE.MeshStandardMaterial[];
  canopyGroup: THREE.Group;
  auraRing: THREE.Mesh;
  auraMat: THREE.MeshStandardMaterial;
  light: THREE.PointLight;
  jawPivot: THREE.Group;
  mawMat: THREE.MeshStandardMaterial;
  mawLight: THREE.PointLight;
  fangMats: THREE.MeshStandardMaterial[];
  tongueMat: THREE.MeshStandardMaterial;
}

/**
 * Clean geometric stroke-based 3D letter builder for "PRISMATIC".
 * Produces crisp, beveled 3D extruded typography with zero external font dependencies.
 */
function buildLetterMesh(
  ch: string,
  frontMat: THREE.Material,
  sideMat: THREE.Material,
  height: number,
  depth: number
): THREE.Group {
  const g = new THREE.Group();
  const t = height * 0.17; // stroke thickness
  const w = height * 0.68;
  const hw = w * 0.5;
  const hh = height * 0.5;

  const addBar = (x1: number, y1: number, x2: number, y2: number, thick = t) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 0.001) return;
    const shape = new THREE.Shape();
    const hl = len * 0.5 + thick * 0.36;
    const ht = thick * 0.5;
    shape.moveTo(-hl, -ht);
    shape.lineTo(hl, -ht);
    shape.lineTo(hl, ht);
    shape.lineTo(-hl, ht);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: depth * 0.14,
      bevelSize: thick * 0.1,
      bevelSegments: 2,
    });
    const mesh = new THREE.Mesh(geo, [frontMat, sideMat]);
    mesh.position.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, -depth * 0.5);
    mesh.rotation.z = Math.atan2(dy, dx);
    g.add(mesh);
  };

  switch (ch) {
    case 'P':
      addBar(-hw, -hh, -hw, hh);
      addBar(-hw, hh, hw * 0.65, hh);
      addBar(hw * 0.65, hh, hw, hh * 0.55);
      addBar(hw, hh * 0.55, hw, hh * 0.12);
      addBar(hw, hh * 0.12, hw * 0.65, 0);
      addBar(hw * 0.65, 0, -hw, 0);
      break;
    case 'R':
      addBar(-hw, -hh, -hw, hh);
      addBar(-hw, hh, hw * 0.65, hh);
      addBar(hw * 0.65, hh, hw, hh * 0.55);
      addBar(hw, hh * 0.55, hw, hh * 0.12);
      addBar(hw, hh * 0.12, hw * 0.65, 0);
      addBar(hw * 0.65, 0, -hw, 0);
      addBar(0, 0, hw, -hh);
      break;
    case 'I':
      addBar(0, -hh, 0, hh);
      addBar(-hw * 0.58, hh, hw * 0.58, hh);
      addBar(-hw * 0.58, -hh, hw * 0.58, -hh);
      break;
    case 'S':
      addBar(hw, hh, -hw * 0.65, hh);
      addBar(-hw * 0.65, hh, -hw, hh * 0.55);
      addBar(-hw, hh * 0.55, -hw * 0.65, 0);
      addBar(-hw * 0.65, 0, hw * 0.65, 0);
      addBar(hw * 0.65, 0, hw, -hh * 0.55);
      addBar(hw, -hh * 0.55, hw * 0.65, -hh);
      addBar(hw * 0.65, -hh, -hw, -hh);
      break;
    case 'M':
      addBar(-hw, -hh, -hw, hh);
      addBar(-hw, hh, 0, -hh * 0.15);
      addBar(0, -hh * 0.15, hw, hh);
      addBar(hw, hh, hw, -hh);
      break;
    case 'A':
      addBar(-hw, -hh, 0, hh);
      addBar(0, hh, hw, -hh);
      addBar(-hw * 0.56, -hh * 0.2, hw * 0.56, -hh * 0.2);
      break;
    case 'T':
      addBar(-hw, hh, hw, hh);
      addBar(0, hh, 0, -hh);
      break;
    case 'C':
      addBar(hw, hh, -hw * 0.55, hh);
      addBar(-hw * 0.55, hh, -hw, hh * 0.55);
      addBar(-hw, hh * 0.55, -hw, -hh * 0.55);
      addBar(-hw, -hh * 0.55, -hw * 0.55, -hh);
      addBar(-hw * 0.55, -hh, hw, -hh);
      break;
    default:
      break;
  }

  return g;
}

/**
 * Builds the illuminated 3D "PRISMATIC" Topper mounted above the backbox,
 * featuring chrome-framed beveled 3D letters that pulse cleanly with modes.
 */
export function buildPrismaticTopper(
  headZ: number,
  headTopY: number,
  chromeMat: THREE.Material
): PrismaticTitleRig {
  const group = new THREE.Group();
  group.position.set(0, headTopY + 0.12, headZ - 0.15);

  const darkObsidian = new THREE.MeshStandardMaterial({
    color: 0x0b1020,
    metalness: 0.78,
    roughness: 0.24,
  });

  // Sculpted stepped chrome topper pedestal base
  const basePlate = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.24, 1.05), chromeMat);
  basePlate.position.set(0, 0.12, 0);
  group.add(basePlate);

  // Dark backing crest behind the 3D letters so "PRISMATIC" has sharp contrast
  const crestShape = new THREE.Shape();
  crestShape.moveTo(-5.15, 0);
  crestShape.lineTo(-4.65, 1.55);
  crestShape.lineTo(0, 1.98);
  crestShape.lineTo(4.65, 1.55);
  crestShape.lineTo(5.15, 0);
  crestShape.closePath();

  const crestGeo = new THREE.ExtrudeGeometry(crestShape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  const crestMesh = new THREE.Mesh(crestGeo, darkObsidian);
  crestMesh.position.set(0, 0.22, -0.32);
  group.add(crestMesh);

  // Chrome architectural crown arch framing the topper
  const archPts = [
    new THREE.Vector3(-5.1, 0.25, -0.04),
    new THREE.Vector3(-4.62, 1.78, -0.04),
    new THREE.Vector3(0, 2.2, -0.04),
    new THREE.Vector3(4.62, 1.78, -0.04),
    new THREE.Vector3(5.1, 0.25, -0.04),
  ];
  const archCurve = new THREE.CatmullRomCurve3(archPts);
  const archMesh = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 40, 0.09, 10, false), chromeMat);
  group.add(archMesh);

  // Subtle color-shifting crystal accent strip just inside the chrome arch
  const archTrimMat = new THREE.MeshStandardMaterial({
    color: 0x00e5ff,
    emissive: 0x00e5ff,
    emissiveIntensity: 0.85,
    roughness: 0.2,
    metalness: 0.4,
  });
  const innerArchPts = archPts.map((p) => new THREE.Vector3(p.x * 0.96, p.y - 0.14, 0.04));
  const innerCurve = new THREE.CatmullRomCurve3(innerArchPts);
  const innerArch = new THREE.Mesh(new THREE.TubeGeometry(innerCurve, 36, 0.045, 8, false), archTrimMat);
  group.add(innerArch);

  // Retro-futuristic 1980s sci-fi chrome visor crest & laser grid fins flanking the topper
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), chromeMat);
    fin.scale.set(0.55, 2.05, 0.45);
    fin.position.set(side * 5.28, 0.96, -0.06);
    fin.rotation.z = side * -0.22;
    group.add(fin);

    // Swept retro-sci-fi neon wing bars
    for (let r = 0; r < 3; r++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.1 - r * 0.22, 0.055, 0.08), archTrimMat);
      bar.position.set(side * (5.65 + r * 0.14), 0.55 + r * 0.32, -0.02);
      bar.rotation.z = side * 0.18;
      group.add(bar);
    }
  }

  // Sculpted chrome cyber-visor crown apex above the center of the topper arch
  const visorCrown = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), chromeMat);
  visorCrown.scale.set(1.65, 0.65, 0.55);
  visorCrown.position.set(0, 2.28, 0.02);
  group.add(visorCrown);

  const visorBand = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.11, 0.28), archTrimMat);
  visorBand.position.set(0, 2.26, 0.18);
  group.add(visorBand);

  // Build 3D extruded "PRISMATIC" letters across the topper
  const word = 'PRISMATIC';
  const letterH = 1.02;
  const letterDepth = 0.24;
  const spacing = 0.96;
  const startX = -((word.length - 1) * spacing) * 0.5;
  const letterMats: THREE.MeshStandardMaterial[] = [];

  for (let i = 0; i < word.length; i++) {
    const hue = (i / word.length) * 0.82;
    const col = new THREE.Color().setHSL(hue, 0.95, 0.56);
    const frontMat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 0.65,
      roughness: 0.18,
      metalness: 0.25,
    });
    const letterGroup = buildLetterMesh(word[i], frontMat, chromeMat, letterH, letterDepth);
    letterGroup.position.set(startX + i * spacing, 0.98, 0.16);
    group.add(letterGroup);
    letterMats.push(frontMat);
  }

  // Subtle dedicated topper light
  const backglowLight = new THREE.PointLight(0x00e5ff, 3.8, 12, 1.6);
  backglowLight.position.set(0, 1.2, 1.2);
  group.add(backglowLight);

  // Dynamic event lights & additive spotlight rays for jackpots & easter eggs (off/hidden during normal play)
  const eventLightLeft = new THREE.PointLight(0xffd400, 0, 16, 1.5);
  eventLightLeft.position.set(-4.2, 1.8, 1.35);
  group.add(eventLightLeft);

  const eventLightRight = new THREE.PointLight(0xff2e93, 0, 16, 1.5);
  eventLightRight.position.set(4.2, 1.8, 1.35);
  group.add(eventLightRight);

  // Soft vertical volumetric light-beam texture for topper event rays
  const beamCanvas = document.createElement('canvas');
  beamCanvas.width = 128;
  beamCanvas.height = 256;
  const bctx = beamCanvas.getContext('2d')!;
  const vGrad = bctx.createLinearGradient(0, 256, 0, 0);
  vGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  vGrad.addColorStop(0.28, 'rgba(255, 255, 255, 0.55)');
  vGrad.addColorStop(0.75, 'rgba(255, 255, 255, 0.14)');
  vGrad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  bctx.fillStyle = vGrad;
  bctx.fillRect(0, 0, 128, 256);
  // Soft horizontal feathering mask
  bctx.globalCompositeOperation = 'destination-in';
  const hGrad = bctx.createLinearGradient(0, 0, 128, 0);
  hGrad.addColorStop(0, 'rgba(255, 255, 255, 0.0)');
  hGrad.addColorStop(0.32, 'rgba(255, 255, 255, 0.78)');
  hGrad.addColorStop(0.5, 'rgba(255, 255, 255, 1.0)');
  hGrad.addColorStop(0.68, 'rgba(255, 255, 255, 0.78)');
  hGrad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  bctx.fillStyle = hGrad;
  bctx.fillRect(0, 0, 128, 256);
  const beamTex = new THREE.CanvasTexture(beamCanvas);
  beamTex.colorSpace = THREE.SRGBColorSpace;

  const eventBeamGroup = new THREE.Group();
  eventBeamGroup.position.set(0, 1.85, -0.35);
  eventBeamGroup.visible = false;

  const eventBeams: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; baseAngle: number }[] = [];
  const beamAngles = [-1.05, -0.7, -0.35, 0, 0.35, 0.7, 1.05];
  const beamGeo = new THREE.PlaneGeometry(1.85, 7.6);
  beamGeo.translate(0, 3.8, 0); // pivot from bottom of ray at topper crown

  for (let i = 0; i < beamAngles.length; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: beamTex,
      color: 0xffd400,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(beamGeo, mat);
    mesh.position.set(beamAngles[i] * 2.1, -0.35 + (1 - Math.abs(beamAngles[i])) * 0.45, -0.08);
    mesh.rotation.z = -beamAngles[i] * 0.72;
    eventBeamGroup.add(mesh);
    eventBeams.push({ mesh, mat, baseAngle: -beamAngles[i] * 0.72 });
  }

  // Soft crown halo behind the topper visor apex
  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = 256;
  haloCanvas.height = 256;
  const hctx = haloCanvas.getContext('2d')!;
  const rGrad = hctx.createRadialGradient(128, 128, 8, 128, 128, 124);
  rGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  rGrad.addColorStop(0.35, 'rgba(255, 255, 255, 0.48)');
  rGrad.addColorStop(0.75, 'rgba(255, 255, 255, 0.12)');
  rGrad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  hctx.fillStyle = rGrad;
  hctx.fillRect(0, 0, 256, 256);
  const haloTex = new THREE.CanvasTexture(haloCanvas);
  haloTex.colorSpace = THREE.SRGBColorSpace;

  const eventCrownHaloMat = new THREE.MeshBasicMaterial({
    map: haloTex,
    color: 0xffd400,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const haloMesh = new THREE.Mesh(new THREE.PlaneGeometry(11.4, 4.4), eventCrownHaloMat);
  haloMesh.position.set(0, 0.1, -0.18);
  eventBeamGroup.add(haloMesh);

  group.add(eventBeamGroup);

  return {
    group,
    letterMats,
    archTrimMat,
    backglowLight,
    eventLightLeft,
    eventLightRight,
    eventBeamGroup,
    eventBeams,
    eventCrownHaloMat,
  };
}

/**
 * Builds clean floating 3D extruded "PRISMATIC" letters mounted directly on the
 * upper backglass with NO square/box background so they blend seamlessly into the backglass art.
 */
export function buildBackglassTitleLetters(
  headZ: number,
  chromeMat: THREE.Material
): BackglassTitleRig {
  const group = new THREE.Group();
  group.position.set(0, 6.92, headZ + 0.34);

  const word = 'PRISMATIC';
  const letterH = 0.78;
  const letterDepth = 0.16;
  const spacing = 0.72;
  const startX = -((word.length - 1) * spacing) * 0.5;
  const letterMats: THREE.MeshStandardMaterial[] = [];

  for (let i = 0; i < word.length; i++) {
    const hue = (0.92 + (i / word.length) * 0.76) % 1;
    const col = new THREE.Color().setHSL(hue, 0.96, 0.58);
    const frontMat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 0.72,
      roughness: 0.16,
      metalness: 0.25,
    });
    const letterGroup = buildLetterMesh(word[i], frontMat, chromeMat, letterH, letterDepth);
    letterGroup.position.set(startX + i * spacing, 0, 0);
    group.add(letterGroup);
    letterMats.push(frontMat);
  }

  return { group, letterMats };
}

/**
 * Builds the 3D Crystalline Prismatic Creature focal-point sculpture
 * in the back half of the playfield. Features a ball-level articulated
 * opening jaw/mouth facing +Z (toward the flippers) with crystal fangs,
 * glowing inner maw, and drop-down entry tongue ramp.
 */
export function buildCenterpieceSculpture(
  worldX: number,
  worldZ: number,
  chromeMat: THREE.Material
): CenterpieceSculptureRig {
  const group = new THREE.Group();
  group.position.set(worldX, 0, worldZ);
  group.scale.setScalar(1.32);

  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x111728,
    metalness: 0.82,
    roughness: 0.22,
  });

  // 1. Low-profile horseshoe/octagonal pedestal base (open at +Z front so ball rolls right into the open mouth!)
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.62, 0.12, 8), obsidianMat);
  base.position.set(0, 0.06, -0.06);
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Glowing aura ring at playfield level
  const auraMat = new THREE.MeshStandardMaterial({
    color: 0x00e5ff,
    emissive: 0x00e5ff,
    emissiveIntensity: 0.72,
    roughness: 0.2,
  });
  const auraRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.032, 8, 24), auraMat);
  auraRing.rotation.x = Math.PI / 2;
  auraRing.position.y = 0.035;
  group.add(auraRing);

  // 2. Sculpted Rear Spine & Side Cheek Armor framing the cavernous mouth cavity
  const rearBody = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.5, 0.96, 7), obsidianMat);
  rearBody.position.set(0, 0.56, -0.18);
  rearBody.castShadow = true;
  group.add(rearBody);

  // Left & Right Armored Cheek Pillars framing the open mouth entrance
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.74, 0.56), obsidianMat);
    cheek.position.set(side * 0.42, 0.44, 0.08);
    cheek.rotation.y = side * -0.18;
    cheek.castShadow = true;
    group.add(cheek);

    const cheekFin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.82, 0.22), chromeMat);
    cheekFin.position.set(side * 0.5, 0.48, 0.14);
    cheekFin.rotation.y = side * -0.28;
    cheekFin.rotation.z = side * -0.14;
    cheekFin.castShadow = true;
    group.add(cheekFin);
  }

  // 3. Glowing Cavernous Inner Maw (visible when the lower jaw drops open!)
  const mawMat = new THREE.MeshStandardMaterial({
    color: 0x081426,
    emissive: 0x00e5ff,
    emissiveIntensity: 0.25,
    roughness: 0.25,
    metalness: 0.3,
  });
  const mawBack = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.54, 12, 1, false, -Math.PI * 0.6, Math.PI * 1.2), mawMat);
  mawBack.position.set(0, 0.34, 0.02);
  group.add(mawBack);

  const mawCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), mawMat);
  mawCore.scale.set(1.25, 0.9, 0.7);
  mawCore.position.set(0, 0.34, 0.08);
  group.add(mawCore);

  const mawLight = new THREE.PointLight(0x00e5ff, 0.0, 4.8, 1.8);
  mawLight.position.set(0, 0.38, 0.42);
  group.add(mawLight);

  // 4. Upper Monster Cranium, Brow Ridge, Glowing Eyes & Upper Crystal Fangs (positioned cleanly above ball height!)
  const upperHead = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), obsidianMat);
  upperHead.scale.set(1.18, 0.82, 1.08);
  upperHead.position.set(0, 0.92, 0.1);
  upperHead.castShadow = true;
  group.add(upperHead);

  // Armored chrome brow visor crest
  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.12, 0.36), chromeMat);
  brow.position.set(0, 1.06, 0.36);
  brow.rotation.x = 0.22;
  brow.castShadow = true;
  group.add(brow);

  // Upper jaw chrome lip bar
  const upperLip = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.09, 0.32), chromeMat);
  upperLip.position.set(0, 0.62, 0.36);
  group.add(upperLip);

  // Crystal Fangs (4 upper + 4 lower on jawPivot)
  const fangMats: THREE.MeshStandardMaterial[] = [];
  const makeFangMat = () => {
    const fm = new THREE.MeshStandardMaterial({
      color: 0xeaf6ff,
      emissive: 0x00e5ff,
      emissiveIntensity: 0.45,
      roughness: 0.14,
      metalness: 0.45,
    });
    fangMats.push(fm);
    return fm;
  };

  const upperFangXs = [-0.26, -0.1, 0.1, 0.26];
  for (let i = 0; i < upperFangXs.length; i++) {
    const isOuter = i === 0 || i === 3;
    const fang = new THREE.Mesh(
      new THREE.ConeGeometry(isOuter ? 0.055 : 0.042, isOuter ? 0.2 : 0.14, 4),
      makeFangMat()
    );
    fang.rotation.x = Math.PI; // pointing downward
    fang.position.set(upperFangXs[i], 0.54 - (isOuter ? 0.03 : 0), 0.44);
    group.add(fang);
  }

  // Two luminous fierce prism eyes facing down the playfield (+Z)
  const eyeMats: THREE.MeshStandardMaterial[] = [];
  for (const side of [-1, 1]) {
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x00e5ff,
      emissiveIntensity: 1.15,
      roughness: 0.12,
    });
    const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.105, 0), eyeMat);
    eye.scale.set(1.35, 0.68, 0.65);
    eye.position.set(side * 0.22, 0.92, 0.48);
    eye.rotation.z = side * -0.22;
    group.add(eye);
    eyeMats.push(eyeMat);
  }

  // 5. Articulated Hinged Lower Jaw (`jawPivot`)!
  // Closed: rotation.x = 0 (jaw sits upright sealing the mouth cleanly at z ≈ +0.46)
  // Open:   rotation.x = +1.36 rad (jaw swings forward & down flat onto the playfield forming a glowing crystal tongue ramp!)
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, 0.12, 0.32);

  const jawChin = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.36, 0.16), obsidianMat);
  jawChin.position.set(0, 0.2, 0.06);
  jawChin.castShadow = true;
  jawPivot.add(jawChin);

  // Chrome chin guard bar & hinge rivets
  const chinTrim = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.09, 0.2), chromeMat);
  chinTrim.position.set(0, 0.36, 0.08);
  jawPivot.add(chinTrim);

  for (const side of [-1, 1]) {
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.12, 10), chromeMat);
    hinge.rotation.z = Math.PI / 2;
    hinge.position.set(side * 0.4, 0.02, 0);
    jawPivot.add(hinge);
  }

  // Glowing inner crystal tongue plate (becomes the glowing entry chute when jaw drops open!)
  const tongueMat = new THREE.MeshStandardMaterial({
    color: 0x00e5ff,
    emissive: 0x00e5ff,
    emissiveIntensity: 0.6,
    roughness: 0.18,
    metalness: 0.35,
  });
  const tonguePlate = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.3, 0.05), tongueMat);
  tonguePlate.position.set(0, 0.18, -0.02);
  jawPivot.add(tonguePlate);

  // Lower crystal fangs lining the jaw rim
  const lowerFangXs = [-0.22, -0.08, 0.08, 0.22];
  for (let i = 0; i < lowerFangXs.length; i++) {
    const isOuter = i === 0 || i === 3;
    const fang = new THREE.Mesh(
      new THREE.ConeGeometry(isOuter ? 0.048 : 0.036, isOuter ? 0.15 : 0.11, 4),
      makeFangMat()
    );
    fang.position.set(lowerFangXs[i], 0.44, 0.08);
    jawPivot.add(fang);
  }

  group.add(jawPivot);

  // 6. Twin Sweeping Chrome Horns / Antlers
  for (const side of [-1, 1]) {
    const hornPts = [
      new THREE.Vector3(side * 0.24, 1.14, 0.04),
      new THREE.Vector3(side * 0.56, 1.56, -0.08),
      new THREE.Vector3(side * 0.72, 1.98, 0.02),
    ];
    const hornCurve = new THREE.CatmullRomCurve3(hornPts);
    const horn = new THREE.Mesh(new THREE.TubeGeometry(hornCurve, 14, 0.055, 7, false), chromeMat);
    horn.castShadow = true;
    group.add(horn);
  }

  // 7. Sweeping Crystalline Canopy Branches & Faceted Prism Shards (high above playfield & ramps!)
  const canopyGroup = new THREE.Group();
  canopyGroup.position.set(0, 1.52, -0.08);
  const crystalMats: THREE.MeshStandardMaterial[] = [];
  const shardHues = [0.53, 0.88, 0.12, 0.34, 0.76, 0.05];

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const hue = shardHues[i % shardHues.length];
    const col = new THREE.Color().setHSL(hue, 0.92, 0.56);

    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.78, 6), chromeMat);
    branch.position.set(Math.cos(angle) * 0.38, 0.18, Math.sin(angle) * 0.38);
    branch.rotation.z = -Math.cos(angle) * 0.85;
    branch.rotation.x = Math.sin(angle) * 0.85;
    canopyGroup.add(branch);

    const cMat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 0.62,
      roughness: 0.14,
      metalness: 0.35,
      transparent: true,
      opacity: 0.9,
    });
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), cMat);
    shard.scale.set(0.65, 1.48, 0.65);
    shard.position.set(Math.cos(angle) * 0.72, 0.42 + (i % 2) * 0.14, Math.sin(angle) * 0.72);
    shard.rotation.y = angle;
    shard.rotation.z = -Math.cos(angle) * 0.45;
    shard.castShadow = true;
    canopyGroup.add(shard);
    crystalMats.push(cMat);
  }
  group.add(canopyGroup);

  // 8. Levitating Prismatic Heart / Crown Core at the apex
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffd400,
    emissiveIntensity: 0.95,
    roughness: 0.1,
    metalness: 0.25,
  });
  const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), coreMat);
  coreMesh.position.set(0, 2.24, -0.05);
  group.add(coreMesh);

  // Dedicated local light for the centerpiece sculpture
  const light = new THREE.PointLight(0x00e5ff, 4.5, 9, 1.7);
  light.position.set(0, 1.9, 0.7);
  group.add(light);

  return {
    group,
    coreMesh,
    coreMat,
    eyeMats,
    crystalMats,
    canopyGroup,
    auraRing,
    auraMat,
    light,
    jawPivot,
    mawMat,
    mawLight,
    fangMats,
    tongueMat,
  };
}
