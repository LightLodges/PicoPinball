import * as THREE from 'three';
import { PinballPhysics } from './physics';
import { SKILL_SHOT, TABLE } from './tableConfig';
import { NewRideId } from './types';

interface RideSignCanvas {
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
  lastKey: string;
  w: number;
  h: number;
}

interface RideVisualEntry {
  id: NewRideId;
  ringMat: THREE.MeshStandardMaterial;
  accentMats: THREE.MeshStandardMaterial[];
  animatedPart: THREE.Object3D;
  sign: RideSignCanvas;
  baseColor: number;
  baseAccentHex: string;
  baseSubtitle: string;
}

export interface PlayfieldRidesHandle {
  update(dt: number, time: number, physics: PinballPhysics): void;
}

function drawRideBadge(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  title: string,
  subtitle: string,
  accentHex: string,
  closed: boolean
): void {
  ctx.clearRect(0, 0, w, h);
  const pad = 6;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pad + 18, pad);
  ctx.lineTo(w - pad - 6, pad);
  ctx.quadraticCurveTo(w - pad, pad, w - pad, pad + 6);
  ctx.lineTo(w - pad, h - pad - 18);
  ctx.quadraticCurveTo(w - pad, h - pad, w - pad - 18, h - pad);
  ctx.lineTo(pad + 6, h - pad);
  ctx.quadraticCurveTo(pad, h - pad, pad, h - pad - 6);
  ctx.lineTo(pad, pad + 18);
  ctx.quadraticCurveTo(pad, pad, pad + 18, pad);
  ctx.closePath();

  ctx.fillStyle = closed ? 'rgba(42, 24, 12, 0.92)' : 'rgba(7, 30, 68, 0.92)';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = closed ? '#f59e0b' : accentHex;
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 38px "ChakraPetch", sans-serif';
  ctx.fillStyle = closed ? '#fde68a' : '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.9)';
  ctx.shadowBlur = 6;
  ctx.fillText(title, w * 0.5, h * 0.37);

  ctx.font = '700 26px "ChakraPetch", sans-serif';
  ctx.fillStyle = closed ? '#fbbf24' : accentHex;
  ctx.fillText(subtitle, w * 0.5, h * 0.74);
}

function createCompactSign(
  title: string,
  subtitle: string,
  accentHex: string,
  worldW: number,
  worldH: number
): { mesh: THREE.Mesh; handle: RideSignCanvas } {
  const canvas = document.createElement('canvas');
  canvas.width = 448;
  canvas.height = 144;
  const ctx = canvas.getContext('2d')!;
  drawRideBadge(ctx, canvas.width, canvas.height, title, subtitle, accentHex, false);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(worldW, worldH), mat);
  mesh.rotation.x = -0.68;
  mesh.renderOrder = 6;

  return {
    mesh,
    handle: {
      ctx,
      tex,
      lastKey: `${title}|${subtitle}|${accentHex}|false`,
      w: canvas.width,
      h: canvas.height,
    },
  };
}

export function buildPlayfieldRides(
  tableGroup: THREE.Group,
  physics: PinballPhysics
): PlayfieldRidesHandle {
  const entries: RideVisualEntry[] = [];
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.85,
    roughness: 0.18,
  });
  const darkBaseMat = new THREE.MeshStandardMaterial({
    color: 0x0a2548,
    metalness: 0.45,
    roughness: 0.32,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    roughness: 0.25,
    metalness: 0.12,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xfbbf24,
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });

  // Shared 3D Color-Coded Plunger Power Strip right beside the shooter lane
  const stripGroup = new THREE.Group();
  stripGroup.position.set(TABLE.plungerX + 0.52, 0.12, TABLE.plungerRestZ + 0.45);
  const stripLen = 1.15;
  const zones: Array<{ min: number; max: number; color: number }> = [
    { min: 0.0, max: SKILL_SHOT.goodMin, color: 0xf97316 },
    { min: SKILL_SHOT.goodMin, max: SKILL_SHOT.sweetSpotMin, color: 0x38e8ff },
    { min: SKILL_SHOT.sweetSpotMin, max: SKILL_SHOT.sweetSpotMax, color: 0x4ade80 },
    { min: SKILL_SHOT.sweetSpotMax, max: SKILL_SHOT.goodMax, color: 0x38e8ff },
    { min: SKILL_SHOT.goodMax, max: 1.0, color: 0xef4444 },
  ];
  for (const z of zones) {
    const segLen = (z.max - z.min) * stripLen;
    const mid = (z.min + z.max) * 0.5 - 0.5;
    const seg = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.08, segLen - 0.015),
      new THREE.MeshStandardMaterial({
        color: z.color,
        emissive: z.color,
        emissiveIntensity: z.color === 0x4ade80 ? 1.8 : 0.9,
        roughness: 0.2,
      })
    );
    seg.position.set(0, 0, mid * stripLen);
    stripGroup.add(seg);
  }
  tableGroup.add(stripGroup);

  for (const ride of physics.playfieldRides) {
    const grp = new THREE.Group();
    grp.position.set(ride.x, 0, ride.z);
    tableGroup.add(grp);

    const ringMat = new THREE.MeshStandardMaterial({
      color: ride.color,
      emissive: ride.color,
      emissiveIntensity: 1.25,
      roughness: 0.2,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: ride.color,
      emissive: ride.color,
      emissiveIntensity: 0.9,
      roughness: 0.25,
      metalness: 0.25,
    });
    const accentMats: THREE.MeshStandardMaterial[] = [accentMat];

    // Flush glowing playfield target ring + dark disc
    const baseDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(ride.radius * 0.92, ride.radius * 0.96, 0.04, 22),
      darkBaseMat
    );
    baseDisc.position.y = 0.02;
    grp.add(baseDisc);

    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(ride.radius + 0.04, 0.055, 8, 24),
      ringMat
    );
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = 0.055;
    grp.add(outerRing);

    let animatedPart: THREE.Object3D = new THREE.Group();
    let signOffset = new THREE.Vector3(0, 1.55, 0.15);

    if (ride.id === 'ferrisWheel') {
      // 1. Starlight Ferris Wheel — mounted cleanly along outer-left rail above ball height
      const wheelMount = new THREE.Group();
      wheelMount.position.set(-0.78, 1.48, 0);
      wheelMount.rotation.y = Math.PI * 0.38;

      const support = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 1.5, 8), chromeMat);
      support.position.set(0, -0.75, -0.14);
      wheelMount.add(support);

      const rotor = new THREE.Group();
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.055, 8, 28), accentMat);
      const innerRim = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.035, 6, 20), goldMat);
      rotor.add(rim, innerRim);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.6, 5), chromeMat);
        spoke.rotation.z = a;
        rotor.add(spoke);
        const pod = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.16, 0.18),
          i % 2 === 0 ? goldMat : creamMat
        );
        pod.position.set(Math.cos(a) * 0.82, Math.sin(a) * 0.82, 0);
        rotor.add(pod);
      }
      wheelMount.add(rotor);
      grp.add(wheelMount);
      animatedPart = rotor;
      signOffset.set(-0.15, 2.65, -0.1);
    } else if (ride.id === 'logFlume') {
      // 2. Neptune's Log Flume — water splash pool + flume arch + bobbing mini log boat
      const waterPool = new THREE.Mesh(
        new THREE.CircleGeometry(ride.radius * 0.9, 20),
        accentMat
      );
      waterPool.rotation.x = -Math.PI / 2;
      waterPool.position.y = 0.048;
      grp.add(waterPool);

      const chuteArch = new THREE.Mesh(
        new THREE.TorusGeometry(0.58, 0.075, 8, 20, Math.PI),
        accentMat
      );
      chuteArch.position.set(0.1, 0.12, -0.35);
      chuteArch.rotation.y = -0.45;
      grp.add(chuteArch);

      const logBoat = new THREE.Group();
      logBoat.position.set(0.18, 0.78, -0.32);
      const hull = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 0.62, 8),
        new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.75 })
      );
      hull.rotation.z = Math.PI / 2;
      const spray = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), creamMat);
      spray.position.set(0.28, -0.06, 0);
      logBoat.add(hull, spray);
      grp.add(logBoat);
      animatedPart = logBoat;
      signOffset.set(-0.1, 1.65, -0.25);
    } else if (ride.id === 'bumperCars') {
      // 3. Astro-Spinner Bumper Cars — Indoor Googie Dome + central bumper hub + 3 orbiting mini bumper cars!
      const arenaFloor = new THREE.Mesh(
        new THREE.TorusGeometry(0.82, 0.04, 6, 28),
        goldMat
      );
      arenaFloor.rotation.x = Math.PI / 2;
      arenaFloor.position.y = 0.035;
      grp.add(arenaFloor);

      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(ride.radius * 0.85, ride.radius, 0.52, 18),
        accentMat
      );
      hub.position.y = 0.28;
      hub.castShadow = true;
      grp.add(hub);

      const domeCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.74, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.45),
        new THREE.MeshStandardMaterial({
          color: 0xf472b6,
          emissive: 0xec4899,
          emissiveIntensity: 0.45,
          transparent: true,
          opacity: 0.62,
          roughness: 0.15,
        })
      );
      domeCap.position.y = 1.05;
      grp.add(domeCap);

      const carOrbit = new THREE.Group();
      carOrbit.position.y = 0.82;
      const carColors = [0x38e8ff, 0xfde047, 0xff6b5b];
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const car = new THREE.Mesh(
          new THREE.BoxGeometry(0.26, 0.14, 0.38),
          new THREE.MeshStandardMaterial({
            color: carColors[i],
            emissive: carColors[i],
            emissiveIntensity: 0.75,
            roughness: 0.25,
          })
        );
        car.position.set(Math.cos(a) * 0.52, 0, Math.sin(a) * 0.52);
        car.rotation.y = -a;
        carOrbit.add(car);
      }
      grp.add(carOrbit);
      animatedPart = carOrbit;
      signOffset.set(0, 1.92, 0.25);
    } else if (ride.id === 'monorail') {
      // 4. Treetop Monorail — elevated sleek beam along right inner rail + animated gliding 3-car train!
      const beamLen = 7.4;
      const beamX = 0.62;
      const beamY = 1.55;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, beamLen), chromeMat);
      beam.position.set(beamX, beamY, -0.8);
      grp.add(beam);

      const neonStrip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, beamLen - 0.2), accentMat);
      neonStrip.position.set(beamX, beamY - 0.08, -0.8);
      grp.add(neonStrip);

      // Pylons anchored right on the plunger divider edge (x=6.82 -> local x=+0.87)
      for (const pz of [-4.0, -0.8, 2.4]) {
        const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, beamY, 8), chromeMat);
        pylon.position.set(0.82, beamY * 0.5, pz);
        grp.add(pylon);
      }

      const train = new THREE.Group();
      train.position.set(beamX, beamY + 0.18, 0);
      for (let c = -1; c <= 1; c++) {
        const car = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.62), c === 0 ? accentMat : creamMat);
        car.position.z = c * 0.68;
        train.add(car);
      }
      grp.add(train);
      animatedPart = train;
      signOffset.set(-0.25, 2.25, 0.15);
    } else if (ride.id === 'swingShip') {
      // 5. Lagoon Swing Ship — tall overhead A-frame gantry + oscillating clipper ship hull!
      const gantryH = 1.65;
      for (const sx of [-0.55, 0.55]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, gantryH, 8), chromeMat);
        leg.position.set(sx, gantryH * 0.5, -0.45);
        leg.rotation.z = sx * 0.18;
        grp.add(leg);
      }
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 8), goldMat);
      axle.rotation.z = Math.PI / 2;
      axle.position.set(0, gantryH, -0.45);
      grp.add(axle);

      const pendulum = new THREE.Group();
      pendulum.position.set(0, gantryH, -0.45);
      const rodL = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.72, 6), chromeMat);
      rodL.position.set(-0.25, -0.36, 0);
      const rodR = rodL.clone();
      rodR.position.x = 0.25;
      const hull = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.22, 0.28), accentMat);
      hull.position.set(0, -0.74, 0);
      const prow = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 6), goldMat);
      prow.rotation.z = -Math.PI / 2;
      prow.position.set(0.5, -0.7, 0);
      pendulum.add(rodL, rodR, hull, prow);
      grp.add(pendulum);
      animatedPart = pendulum;
      signOffset.set(-0.1, 2.2, -0.35);
    } else if (ride.id === 'cometScrambler') {
      // 6. Comet Scrambler — central bumper post + 3 spinning neon comet pods overhead!
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(ride.radius * 0.78, ride.radius * 0.92, 0.55, 16),
        accentMat
      );
      post.position.y = 0.28;
      post.castShadow = true;
      grp.add(post);

      const spinner = new THREE.Group();
      spinner.position.y = 0.88;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.08), chromeMat);
        arm.position.set(Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34);
        arm.rotation.y = -a;
        const pod = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.18, 0),
          i === 0 ? goldMat : accentMat
        );
        pod.position.set(Math.cos(a) * 0.68, 0.04, Math.sin(a) * 0.68);
        spinner.add(arm, pod);
      }
      grp.add(spinner);
      animatedPart = spinner;
      signOffset.set(0.15, 1.78, 0.1);
    } else if (ride.id === 'safariCruise') {
      // 7. Safari Boat Cruise — Covered tropical grotto arch + turquoise pool + bobbing mini boat!
      const lagoon = new THREE.Mesh(
        new THREE.CircleGeometry(ride.radius * 0.92, 20),
        accentMat
      );
      lagoon.rotation.x = -Math.PI / 2;
      lagoon.position.y = 0.048;
      grp.add(lagoon);

      const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 });
      const grottoArch = new THREE.Mesh(
        new THREE.TorusGeometry(0.6, 0.12, 8, 18, Math.PI),
        leafMat
      );
      grottoArch.position.set(0, 0.2, -0.3);
      grp.add(grottoArch);

      const boat = new THREE.Group();
      boat.position.set(0, 0.82, -0.15);
      const hull = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.28), creamMat);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.26), accentMat);
      canopy.position.y = 0.22;
      boat.add(hull, canopy);
      grp.add(boat);

      // Hidden Mystery Mascot: tiny Golden Duck tucked beside the Safari lagoon!
      const duckGroup = new THREE.Group();
      duckGroup.name = 'hiddenGoldenDuck';
      duckGroup.position.set(0.52, 0.14, 0.42);
      const duckGoldMat = new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.65,
        metalness: 0.72,
        roughness: 0.22,
      });
      const duckBillMat = new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xea580c,
        emissiveIntensity: 0.35,
        roughness: 0.4,
      });
      const duckBody = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), duckGoldMat);
      duckBody.scale.set(1.25, 0.85, 0.95);
      const duckHead = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), duckGoldMat);
      duckHead.position.set(0.09, 0.09, 0);
      const duckBill = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.075, 6), duckBillMat);
      duckBill.rotation.z = -Math.PI / 2;
      duckBill.position.set(0.16, 0.08, 0);
      const duckTail = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.08, 6), duckGoldMat);
      duckTail.rotation.z = Math.PI * 0.35;
      duckTail.position.set(-0.12, 0.04, 0);
      duckGroup.add(duckBody, duckHead, duckBill, duckTail);
      grp.add(duckGroup);

      animatedPart = boat;
      signOffset.set(0, 1.72, -0.2);
    } else {
      // 8. Aurora Fireworks Tower — slender Googie fireworks spire offset behind launch pad!
      const spireZ = -0.5;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 2.35, 10), chromeMat);
      mast.position.set(0, 1.18, spireZ);
      grp.add(mast);

      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24 - i * 0.03, 0.035, 6, 16), accentMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(0, 0.65 + i * 0.55, spireZ);
        grp.add(ring);
      }

      const crown = new THREE.Group();
      crown.position.set(0, 2.42, spireZ);
      for (let i = 0; i < 4; i++) {
        const ray = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.055, 0.055), goldMat);
        ray.rotation.z = (i * Math.PI) / 4;
        crown.add(ray);
      }
      grp.add(crown);
      animatedPart = crown;
      signOffset.set(0.15, 2.95, spireZ);
    }

    const { mesh: signMesh, handle: signHandle } = createCompactSign(
      ride.short,
      ride.subtitle,
      ride.accentHex,
      1.85,
      0.58
    );
    signMesh.position.copy(signOffset);
    grp.add(signMesh);

    entries.push({
      id: ride.id,
      ringMat,
      accentMats,
      animatedPart,
      sign: signHandle,
      baseColor: ride.color,
      baseAccentHex: ride.accentHex,
      baseSubtitle: ride.subtitle,
    });
  }

  // Hidden Underground Train Tunnel Ramps: Googie railroad portals + sub-surface animated chase lights!
  const tunnelVisuals: Array<{
    id: string;
    portalRingMat: THREE.MeshStandardMaterial;
    chaseLights: Array<{ mat: THREE.MeshStandardMaterial; t: number }>;
  }> = [];

  const tunnelStoneMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.72,
    metalness: 0.25,
  });
  const tunnelPitMat = new THREE.MeshBasicMaterial({ color: 0x030b1a });
  const builtPortals = new Set<string>();

  const buildTunnelPortal = (
    x: number,
    z: number,
    color: number,
    title: string,
    sub: string,
    hex: string
  ): THREE.MeshStandardMaterial => {
    const pGrp = new THREE.Group();
    pGrp.position.set(x, 0, z);
    tableGroup.add(pGrp);

    const pit = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.06, 18), tunnelPitMat);
    pit.position.y = 0.02;
    pGrp.add(pit);

    const pRingMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 1.35,
      roughness: 0.2,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.055, 8, 22), pRingMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.055;
    pGrp.add(ring);

    // Googie railroad tunnel arch framing the portal mouth
    const stoneArch = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.11, 8, 18, Math.PI), tunnelStoneMat);
    stoneArch.position.set(0, 0.08, -0.22);
    const neonArch = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.04, 6, 18, Math.PI), pRingMat);
    neonArch.position.set(0, 0.08, -0.18);
    pGrp.add(stoneArch, neonArch);

    const { mesh: signMesh } = createCompactSign(title, sub, hex, 1.65, 0.5);
    signMesh.position.set(0, 1.15, -0.2);
    pGrp.add(signMesh);

    return pRingMat;
  };

  for (const tun of physics.trainTunnels) {
    const entryKey = `${tun.entryX},${tun.entryZ}`;
    let portalRingMat: THREE.MeshStandardMaterial;
    if (!builtPortals.has(entryKey)) {
      builtPortals.add(entryKey);
      portalRingMat = buildTunnelPortal(
        tun.entryX,
        tun.entryZ,
        tun.color,
        tun.short,
        'UNDERGROUND RAIL',
        tun.accentHex
      );
    } else {
      portalRingMat = new THREE.MeshStandardMaterial({
        color: tun.color,
        emissive: tun.color,
        emissiveIntensity: 1.2,
      });
    }

    const exitKey = `${tun.exitX},${tun.exitZ}`;
    if (!builtPortals.has(exitKey)) {
      builtPortals.add(exitKey);
      const exitSub = tun.id === 'canyonExpress' ? 'TO LEFT FLIPPER' : 'TO E-V-O LANES';
      buildTunnelPortal(
        tun.exitX,
        tun.exitZ,
        tun.color,
        'EXPRESS EXIT',
        exitSub,
        tun.accentHex
      );
    }

    // Flush glowing underground track chase markers showing the hidden rail line!
    const curve = physics.tunnelCurves.get(tun.id);
    const chaseLights: Array<{ mat: THREE.MeshStandardMaterial; t: number }> = [];
    if (curve) {
      const markerCount = 7;
      for (let i = 1; i < markerCount; i++) {
        const t = i / markerCount;
        const pt = curve.getPoint(t);
        const mMat = new THREE.MeshStandardMaterial({
          color: tun.color,
          emissive: tun.color,
          emissiveIntensity: 0.45,
          roughness: 0.2,
        });
        const dot = new THREE.Mesh(new THREE.CircleGeometry(0.14, 10), mMat);
        dot.rotation.x = -Math.PI / 2;
        dot.position.set(pt.x, 0.025, pt.z);
        tableGroup.add(dot);
        chaseLights.push({ mat: mMat, t });
      }
    }

    tunnelVisuals.push({ id: tun.id, portalRingMat, chaseLights });
  }

  // Far Outlane Kickback Saves (left & right drain-lane safety kickers!)
  const buildKickbackVisual = (x: number, z: number): {
    padMat: THREE.MeshStandardMaterial;
    plunger: THREE.Mesh;
  } => {
    const kGrp = new THREE.Group();
    kGrp.position.set(x, 0, z);
    tableGroup.add(kGrp);

    const padMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 1.4,
      roughness: 0.22,
    });
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.06, 0.36), padMat);
    pad.position.set(0, 0.03, 0);
    kGrp.add(pad);

    const chevron = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.42, 3), padMat);
    chevron.rotation.x = -Math.PI / 2;
    chevron.position.set(0, 0.06, -0.45);
    kGrp.add(chevron);

    const plunger = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.48, 10), chromeMat);
    plunger.rotation.x = Math.PI / 2;
    plunger.position.set(0, 0.16, 0.18);
    kGrp.add(plunger);

    return { padMat, plunger };
  };

  const kickbackLVis = buildKickbackVisual(-7.26, 7.45);
  const kickbackRVis = buildKickbackVisual(6.08, 7.45);

  return {
    update(_dt: number, time: number, phys: PinballPhysics): void {
      // Animate Outlane Kickback Saves
      const syncKickback = (
        vis: { padMat: THREE.MeshStandardMaterial; plunger: THREE.Mesh },
        armed: boolean,
        flash: number
      ): void => {
        if (flash > 0.05) {
          vis.padMat.color.setHex(0xfde047);
          vis.padMat.emissive.setHex(0xfbbf24);
          vis.padMat.emissiveIntensity = 2.8;
          vis.plunger.position.z = 0.18 - flash * 0.42;
        } else if (armed) {
          vis.padMat.color.setHex(0x34d399);
          vis.padMat.emissive.setHex(0x10b981);
          vis.padMat.emissiveIntensity = 1.25 + Math.sin(time * 5.0) * 0.35;
          vis.plunger.position.z = 0.18;
        } else {
          vis.padMat.color.setHex(0x92400e);
          vis.padMat.emissive.setHex(0x78350f);
          vis.padMat.emissiveIntensity = 0.35;
          vis.plunger.position.z = 0.24;
        }
      };
      syncKickback(kickbackLVis, phys.kickbackLeftArmed, phys.kickbackLeftFlash);
      syncKickback(kickbackRVis, phys.kickbackRightArmed, phys.kickbackRightFlash);

      // Animate Hidden Train Tunnel portals & underground locomotive chase lights
      for (const tv of tunnelVisuals) {
        const tun = phys.trainTunnels.find((t) => t.id === tv.id);
        if (!tun) continue;
        const activeBall = phys.balls.find((b) => b.active && b.onTunnelId === tv.id);
        tv.portalRingMat.emissiveIntensity =
          (activeBall ? 2.6 : 1.15) + tun.hitFlash * 2.0 + Math.sin(time * 5.0) * 0.25;
        for (const cl of tv.chaseLights) {
          if (activeBall) {
            const dist = Math.abs(activeBall.tunnelT - cl.t);
            cl.mat.emissiveIntensity = dist < 0.2 ? 3.2 : 0.7;
          } else {
            const wave = Math.sin(time * 4.5 - cl.t * 8.0) * 0.5 + 0.5;
            cl.mat.emissiveIntensity = 0.25 + wave * 0.55;
          }
        }
      }

      for (const entry of entries) {
        const ride = phys.playfieldRides.find((r) => r.id === entry.id);
        if (!ride) continue;
        const closed = phys.isRideClosed(ride.id);
        const isOpenLate = phys.parkStatus === 'open_late';
        const isStormIndoor = phys.parkStatus === 'storm' && !ride.outdoor;

        // Animate each ride's signature 3D moving part
        if (ride.id === 'ferrisWheel') {
          entry.animatedPart.rotation.z = ride.animPhase;
        } else if (ride.id === 'monorail') {
          entry.animatedPart.position.z = -0.8 + Math.sin(ride.animPhase) * 2.55;
        } else if (ride.id === 'swingShip') {
          const amp = closed ? 0.12 : 0.48 + ride.hitFlash * 0.52;
          entry.animatedPart.rotation.z = Math.sin(ride.animPhase) * amp;
        } else if (ride.id === 'cometScrambler' || ride.id === 'bumperCars') {
          entry.animatedPart.rotation.y = ride.animPhase;
        } else if (ride.id === 'auroraTower') {
          entry.animatedPart.rotation.z = ride.animPhase;
          entry.animatedPart.rotation.y = ride.animPhase * 0.5;
        } else {
          // Log Flume & Safari Cruise bobbing boats
          entry.animatedPart.position.y = 0.8 + Math.sin(time * 3.2 + ride.x) * 0.07 + ride.hitFlash * 0.15;
          entry.animatedPart.rotation.z = Math.sin(time * 2.4 + ride.z) * 0.14;
          if (ride.id === 'safariCruise' && entry.animatedPart.parent) {
            const duck = entry.animatedPart.parent.getObjectByName('hiddenGoldenDuck');
            if (duck) {
              const found = phys.discoveredEasterEggs.has('mystery_duck');
              const celeb = phys.mysteryDuckCelebration;
              duck.position.y = 0.14 + Math.sin(time * (celeb > 0 ? 11.0 : 3.4)) * (celeb > 0 ? 0.18 : 0.03) + (found ? 0.05 : 0);
              duck.rotation.y = celeb > 0 ? time * 9.5 : Math.sin(time * 1.4) * 0.45 - 0.6;
              const s = celeb > 0 ? 1.35 + Math.sin(time * 14) * 0.15 : found ? 1.18 : 1.0;
              duck.scale.setScalar(s);
            }
          }
        }

        // Dynamic lighting/color feedback for Storm Closed vs. Storm Indoor 2X vs. Open Late 2X
        if (closed) {
          const amberPulse = 0.32 + Math.sin(time * 5.0) * 0.15;
          entry.ringMat.color.setHex(0xf59e0b);
          entry.ringMat.emissive.setHex(0xb45309);
          entry.ringMat.emissiveIntensity = amberPulse + ride.hitFlash * 1.2;
          for (const am of entry.accentMats) {
            am.emissiveIntensity = 0.25;
          }
        } else {
          entry.ringMat.color.setHex(entry.baseColor);
          entry.ringMat.emissive.setHex(entry.baseColor);
          const boost = isOpenLate ? 1.85 : isStormIndoor ? 1.95 : 1.15;
          entry.ringMat.emissiveIntensity = boost + ride.hitFlash * 2.4 + Math.sin(time * 4.0) * 0.2;
          for (const am of entry.accentMats) {
            am.emissiveIntensity = (isOpenLate || isStormIndoor ? 1.35 : 0.85) + ride.hitFlash * 1.8;
          }
        }

        // Update 3D attraction badge text for live park status
        const sub = closed
          ? 'STORM CLOSED'
          : isOpenLate
          ? 'OPEN LATE 2X!'
          : isStormIndoor
          ? '2X STORM OPEN!'
          : entry.baseSubtitle;
        const accent = closed ? '#fbbf24' : isOpenLate ? '#ff5ec4' : isStormIndoor ? '#38e8ff' : entry.baseAccentHex;
        const key = `${ride.short}|${sub}|${accent}|${closed}`;
        if (key !== entry.sign.lastKey) {
          entry.sign.lastKey = key;
          drawRideBadge(entry.sign.ctx, entry.sign.w, entry.sign.h, ride.short, sub, accent, closed);
          entry.sign.tex.needsUpdate = true;
        }
      }
    },
  };
}
