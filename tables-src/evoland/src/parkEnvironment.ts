import * as THREE from 'three';
import { ATTRACTIONS, TABLE } from './tableConfig';
import { PinballPhysics } from './physics';
import { LightingMode } from './types';

export interface DynamicSignHandle {
  update(title: string, subtitle: string, accentHex: string): void;
}

export interface ParkEnvironmentHandle {
  ferrisWheelRotor: THREE.Group;
  starbursts: THREE.Group[];
  lampMats: THREE.MeshStandardMaterial[];
  skyMat: THREE.ShaderMaterial;
  funhouseSign: DynamicSignHandle;
  manorSign: DynamicSignHandle;
  dropTowerSign: DynamicSignHandle;
  update(dt: number, time: number, mode: LightingMode, physics: PinballPhysics): void;
}

function drawGoogieSign(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  title: string,
  subtitle: string,
  accentHex: string
): void {
  ctx.clearRect(0, 0, w, h);

  // Rounded Googie asymmetrical badge
  const pad = 8;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pad + 22, pad);
  ctx.lineTo(w - pad - 8, pad);
  ctx.quadraticCurveTo(w - pad, pad, w - pad, pad + 8);
  ctx.lineTo(w - pad, h - pad - 22);
  ctx.quadraticCurveTo(w - pad, h - pad, w - pad - 22, h - pad);
  ctx.lineTo(pad + 8, h - pad);
  ctx.quadraticCurveTo(pad, h - pad, pad, h - pad - 8);
  ctx.lineTo(pad, pad + 22);
  ctx.quadraticCurveTo(pad, pad, pad + 22, pad);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, 'rgba(7, 29, 68, 0.94)');
  grad.addColorStop(1, 'rgba(11, 58, 102, 0.92)');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.lineWidth = 6;
  ctx.strokeStyle = accentHex;
  ctx.stroke();

  // Inner subtle highlight line
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255, 251, 235, 0.35)';
  ctx.stroke();
  ctx.restore();

  // Title text
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (subtitle) {
    ctx.font = '700 42px "ChakraPetch", "Arial Black", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
    ctx.shadowBlur = 8;
    ctx.fillText(title, w * 0.5, h * 0.38);

    ctx.font = '700 28px "ChakraPetch", sans-serif';
    ctx.fillStyle = accentHex;
    ctx.shadowBlur = 6;
    ctx.fillText(subtitle, w * 0.5, h * 0.75);
  } else {
    ctx.font = '700 46px "ChakraPetch", "Arial Black", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
    ctx.shadowBlur = 8;
    ctx.fillText(title, w * 0.5, h * 0.52);
  }
}

function createGoogieSign(
  title: string,
  subtitle: string,
  accentHex: string,
  worldWidth: number,
  worldHeight: number,
  withPostHeight = 0
): { group: THREE.Group; handle: DynamicSignHandle } {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = subtitle ? 160 : 120;
  const ctx = canvas.getContext('2d')!;
  drawGoogieSign(ctx, canvas.width, canvas.height, title, subtitle, accentHex);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const group = new THREE.Group();
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(worldWidth, worldHeight), mat);
  plane.rotation.x = -0.68;
  plane.renderOrder = 5;
  group.add(plane);

  if (withPostHeight > 0) {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.045, withPostHeight, 8),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 })
    );
    post.position.set(0, -withPostHeight * 0.5 - worldHeight * 0.22, -0.05);
    group.add(post);
  }

  let lastKey = `${title}|${subtitle}|${accentHex}`;
  const handle: DynamicSignHandle = {
    update(newTitle: string, newSubtitle: string, newAccent: string): void {
      const key = `${newTitle}|${newSubtitle}|${newAccent}`;
      if (key === lastKey) return;
      lastKey = key;
      drawGoogieSign(ctx, canvas.width, canvas.height, newTitle, newSubtitle, newAccent);
      tex.needsUpdate = true;
    },
  };

  return { group, handle };
}

function createTerrazzoMedallionTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Warm sunlit cream limestone & cerulean-slate terrazzo courtyard pad
  ctx.fillStyle = '#e7dcc8';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle terrazzo mineral speckles
  for (let i = 0; i < 650; i++) {
    const sx = (i * 97) % 512;
    const sy = (i * 151) % 512;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(92, 118, 140, 0.22)' : i % 2 === 0 ? 'rgba(255, 250, 240, 0.4)' : 'rgba(180, 152, 118, 0.28)';
    ctx.fillRect(sx, sy, 3, 3);
  }

  // Outer cerulean stone border frame
  ctx.strokeStyle = '#3b6c94';
  ctx.lineWidth = 22;
  ctx.strokeRect(20, 20, 472, 472);

  // Inner brass/gold trim line
  ctx.strokeStyle = '#d4a348';
  ctx.lineWidth = 5;
  ctx.strokeRect(38, 38, 436, 436);

  // Center compass rose medallion
  ctx.save();
  ctx.translate(256, 256);
  ctx.strokeStyle = 'rgba(59, 108, 148, 0.42)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 140, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(212, 163, 72, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 116, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(59, 108, 148, 0.35)' : 'rgba(212, 163, 72, 0.35)';
    ctx.beginPath();
    ctx.moveTo(0, -110);
    ctx.lineTo(14, -22);
    ctx.lineTo(0, 0);
    ctx.lineTo(-14, -22);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function buildThemeParkAndLabels(
  scene: THREE.Scene,
  tableGroup: THREE.Group,
  physics: PinballPhysics
): ParkEnvironmentHandle {
  const parkGroup = new THREE.Group();
  scene.add(parkGroup);

  const starbursts: THREE.Group[] = [];
  const lampMats: THREE.MeshStandardMaterial[] = [];
  const ferrisGondolas: THREE.Group[] = [];

  const texLoader = new THREE.TextureLoader();

  // 1. Atmospheric Gradient Sky Dome (shifts dynamically with Afternoon / Sunset / Storm / Open Late / Multiball)
  const skyUniforms = {
    topColor: { value: new THREE.Color(0x1360b8) },
    horizonColor: { value: new THREE.Color(0x7dd3fc) },
    bottomColor: { value: new THREE.Color(0x0c4a6e) },
    sunDir: { value: new THREE.Vector3(-0.35, 0.16, -0.92).normalize() },
    sunColor: { value: new THREE.Color(0xfff1c4) },
    sunStrength: { value: 0.25 },
    time: { value: 0 },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      uniform vec3 bottomColor;
      uniform vec3 sunDir;
      uniform vec3 sunColor;
      uniform float sunStrength;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = dir.y;
        vec3 col = h >= 0.0
          ? mix(horizonColor, topColor, pow(clamp(h, 0.0, 1.0), 0.55))
          : mix(horizonColor, bottomColor, pow(clamp(-h, 0.0, 1.0), 0.7));
        // Soft atmospheric sun glow near horizon (rich golden-pink bloom at sunset)
        float sunDot = max(dot(dir, normalize(sunDir)), 0.0);
        float halo = pow(sunDot, 5.0) * 0.45 + pow(sunDot, 28.0) * 0.65;
        col += sunColor * halo * sunStrength;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(125, 28, 18), skyMat);
  parkGroup.add(skyDome);

  // 1b. A few soft, stylized 3D cumulus clouds drifting gently across the sky horizon
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xbae6fd,
    emissiveIntensity: 0.22,
    roughness: 0.96,
    metalness: 0.0,
    transparent: true,
    opacity: 0.9,
    fog: false,
  });
  const cloudPuffGeo = new THREE.SphereGeometry(1, 14, 10);
  const skyClouds: Array<{ group: THREE.Group; baseY: number; speed: number; phase: number; wrapSpan: number }> = [];
  const cloudSpecs: Array<{ x: number; y: number; z: number; scale: number; speed: number; puffs: Array<[number, number, number, number, number, number]> }> = [
    {
      x: -34, y: 10.2, z: -58, scale: 1.15, speed: 0.32,
      puffs: [[-2.6, 0.0, 0.1, 2.2, 1.15, 1.5], [-0.4, 0.75, 0.0, 2.8, 1.65, 1.8], [2.2, 0.2, -0.2, 2.3, 1.25, 1.5], [0.9, -0.35, 0.4, 2.1, 0.9, 1.3]],
    },
    {
      x: -10, y: 19.5, z: -64, scale: 1.3, speed: 0.24,
      puffs: [[-3.0, -0.1, 0.0, 2.5, 1.2, 1.6], [-0.5, 0.85, 0.2, 3.1, 1.75, 1.9], [2.4, 0.35, -0.1, 2.6, 1.35, 1.6], [4.2, -0.15, 0.1, 1.8, 0.95, 1.3]],
    },
    {
      x: 26, y: 9.8, z: -56, scale: 1.05, speed: 0.29,
      puffs: [[-2.3, 0.05, 0.0, 2.1, 1.1, 1.4], [0.2, 0.7, 0.15, 2.7, 1.55, 1.7], [2.5, 0.1, -0.1, 2.0, 1.1, 1.4]],
    },
    {
      x: 46, y: 15.5, z: -62, scale: 1.2, speed: 0.26,
      puffs: [[-2.5, 0.0, 0.1, 2.2, 1.15, 1.5], [0.0, 0.8, 0.0, 2.9, 1.6, 1.8], [2.7, 0.25, -0.2, 2.2, 1.2, 1.5]],
    },
    {
      x: -52, y: 16.5, z: -66, scale: 1.25, speed: 0.21,
      puffs: [[-2.7, -0.1, 0.0, 2.3, 1.15, 1.5], [0.1, 0.75, 0.1, 3.0, 1.65, 1.8], [2.9, 0.1, -0.1, 2.2, 1.15, 1.4]],
    },
    {
      x: 10, y: 12.2, z: -62, scale: 0.95, speed: 0.35,
      puffs: [[-2.0, 0.0, 0.0, 1.9, 0.95, 1.3], [0.3, 0.55, 0.1, 2.4, 1.3, 1.5], [2.3, -0.05, 0.0, 1.8, 0.95, 1.3]],
    },
  ];
  for (let i = 0; i < cloudSpecs.length; i++) {
    const cs = cloudSpecs[i];
    const grp = new THREE.Group();
    grp.position.set(cs.x, cs.y, cs.z);
    grp.scale.setScalar(cs.scale);
    for (const [px, py, pz, sx, sy, sz] of cs.puffs) {
      const puff = new THREE.Mesh(cloudPuffGeo, cloudMat);
      puff.position.set(px, py, pz);
      puff.scale.set(sx, sy, sz);
      grp.add(puff);
    }
    parkGroup.add(grp);
    skyClouds.push({ group: grp, baseY: cs.y, speed: cs.speed, phase: i * 1.15, wrapSpan: 68 });
  }

  // Shared realistic theme park architectural materials
  const floorY = -4.2;
  const limestoneMat = new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.78, metalness: 0.04 });
  const warmStoneMat = new THREE.MeshStandardMaterial({ color: 0xcabca4, roughness: 0.82, metalness: 0.04 });
  const darkIronMat = new THREE.MeshStandardMaterial({ color: 0x263547, metalness: 0.72, roughness: 0.36 });
  const redwoodMat = new THREE.MeshStandardMaterial({ color: 0x8b4a2b, roughness: 0.76, metalness: 0.05 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.68, roughness: 0.26 });
  const ceruleanSteelMat = new THREE.MeshStandardMaterial({ color: 0x3b82b6, metalness: 0.55, roughness: 0.32 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xb8b5ad, roughness: 0.9, metalness: 0.02 });
  const mulchMat = new THREE.MeshStandardMaterial({ color: 0x4a3425, roughness: 0.95 });

  const neonGoldMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xfbbf24,
    emissiveIntensity: 1.25,
    roughness: 0.22,
  });
  const neonCoralMat = new THREE.MeshStandardMaterial({
    color: 0xff8a75,
    emissive: 0xff6b5b,
    emissiveIntensity: 1.25,
    roughness: 0.22,
  });
  const neonMintMat = new THREE.MeshStandardMaterial({
    color: 0x5eead4,
    emissive: 0x2dd4bf,
    emissiveIntensity: 1.25,
    roughness: 0.22,
  });

  // 2. Realistic Stone/Brick Theme Park Promenade Plaza Floor (ends cleanly at the scenic waterfront seawall z = -24.5!)
  const paverMap = texLoader.load('assets/textures/park_promenade_pavers.png');
  paverMap.colorSpace = THREE.SRGBColorSpace;
  paverMap.wrapS = THREE.RepeatWrapping;
  paverMap.wrapT = THREE.RepeatWrapping;
  paverMap.repeat.set(20, 10);
  paverMap.anisotropy = 8;

  const paverNormal = texLoader.load('assets/textures/park_promenade_pavers_normal.png');
  paverNormal.wrapS = THREE.RepeatWrapping;
  paverNormal.wrapT = THREE.RepeatWrapping;
  paverNormal.repeat.set(20, 10);

  const paverRough = texLoader.load('assets/textures/park_promenade_pavers_roughness.png');
  paverRough.wrapS = THREE.RepeatWrapping;
  paverRough.wrapT = THREE.RepeatWrapping;
  paverRough.repeat.set(20, 10);

  const plazaMat = new THREE.MeshStandardMaterial({
    map: paverMap,
    normalMap: paverNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: paverRough,
    roughness: 0.86,
    metalness: 0.04,
  });

  const waterfrontZ = -24.5;
  const plazaDepth = 78;
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(156, plazaDepth), plazaMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(0, floorY, waterfrontZ + plazaDepth * 0.5);
  plaza.receiveShadow = true;
  parkGroup.add(plaza);

  // 2a. Scenic Waterfront Seawall, Promenade Balustrade Railing, Globe Lamps & Boardwalk Piers
  const seawallCoping = new THREE.Mesh(new THREE.BoxGeometry(156, 0.36, 1.15), limestoneMat);
  seawallCoping.position.set(0, floorY + 0.14, waterfrontZ - 0.15);
  seawallCoping.receiveShadow = true;
  parkGroup.add(seawallCoping);

  const seawallBulkhead = new THREE.Mesh(new THREE.BoxGeometry(156, 2.8, 0.9), warmStoneMat);
  seawallBulkhead.position.set(0, floorY - 1.35, waterfrontZ - 0.35);
  parkGroup.add(seawallBulkhead);

  // Waterfront promenade railing & glowing Googie bollards
  const waterfrontLampMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfde68a,
    emissiveIntensity: 1.1,
    roughness: 0.16,
  });
  lampMats.push(waterfrontLampMat);

  const railStartX = -56;
  const railEndX = 56;
  const railStep = 7.0;
  const railSpan = railEndX - railStartX;
  const wfTopRail = new THREE.Mesh(new THREE.BoxGeometry(railSpan, 0.09, 0.09), darkIronMat);
  wfTopRail.position.set(0, floorY + 1.12, waterfrontZ + 0.12);
  const wfMidRail = new THREE.Mesh(new THREE.BoxGeometry(railSpan, 0.06, 0.06), steelMat);
  wfMidRail.position.set(0, floorY + 0.68, waterfrontZ + 0.12);
  parkGroup.add(wfTopRail, wfMidRail);

  for (let x = railStartX, idx = 0; x <= railEndX; x += railStep, idx++) {
    const bollard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.12, 0.42), limestoneMat);
    bollard.position.set(x, floorY + 0.68, waterfrontZ + 0.12);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.12, 0.52), warmStoneMat);
    cap.position.set(x, floorY + 1.28, waterfrontZ + 0.12);
    parkGroup.add(bollard, cap);

    if (idx % 2 === 0) {
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), waterfrontLampMat);
      globe.position.set(x, floorY + 1.62, waterfrontZ + 0.12);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.04, 6, 14), neonMintMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(x, floorY + 1.6, waterfrontZ + 0.12);
      parkGroup.add(globe, ring);
    }
  }

  // Two scenic wooden lakeside viewing piers jutting out into the sparkling water
  for (const pierX of [-15.5, 16.0]) {
    const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.24, 5.4), redwoodMat);
    pierDeck.position.set(pierX, floorY - 0.08, waterfrontZ - 2.95);
    pierDeck.receiveShadow = true;
    parkGroup.add(pierDeck);
    for (const dx of [-1.9, 1.9]) {
      for (const dz of [-1.2, -3.4, -5.2]) {
        const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 2.2, 8), redwoodMat);
        piling.position.set(pierX + dx, floorY - 0.65, waterfrontZ + dz);
        parkGroup.add(piling);
      }
    }
  }

  // 2b-water. Expansive Animated Sparkling Lake / Sea stretching behind the waterfront promenade!
  const waterUniforms = {
    uTime: { value: 0 },
    uShallowColor: { value: new THREE.Color(0x1cc8d8) },
    uDeepColor: { value: new THREE.Color(0x0c4f96) },
    uHorizonColor: { value: new THREE.Color(0x7dd3fc) },
    uSparkleColor: { value: new THREE.Color(0xfffbeb) },
    uFoamColor: { value: new THREE.Color(0xe0f9ff) },
    uSparkleStrength: { value: 1.25 },
    uWaveSpeed: { value: 1.0 },
    uShoreZ: { value: waterfrontZ },
  };
  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    fog: false,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSparkleColor;
      uniform vec3 uFoamColor;
      uniform float uSparkleStrength;
      uniform float uWaveSpeed;
      uniform float uShoreZ;
      varying vec3 vWorldPos;

      float wHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float wNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = wHash(i);
        float b = wHash(i + vec2(1.0, 0.0));
        float c = wHash(i + vec2(0.0, 1.0));
        float d = wHash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float distFromShore = max(0.0, uShoreZ - p.y);
        float t = uTime * uWaveSpeed;

        // Multi-directional animated water ripples
        float w1 = sin(p.x * 0.34 + p.y * 0.22 + t * 1.45) * 0.5 + 0.5;
        float w2 = sin(p.x * -0.26 + p.y * 0.42 - t * 1.15) * 0.5 + 0.5;
        float n1 = wNoise(p * 0.28 + vec2(t * 0.35, -t * 0.22));
        float n2 = wNoise(p * 0.68 + vec2(-t * 0.48, t * 0.31));
        float ripple = (w1 * 0.32 + w2 * 0.28 + n1 * 0.25 + n2 * 0.15);

        // Shallow turquoise near seawall -> rich cerulean/sapphire open lake/sea
        float depthT = smoothstep(0.0, 32.0, distFromShore);
        vec3 col = mix(uShallowColor, uDeepColor, depthT);
        col *= 0.88 + ripple * 0.26;

        // Animated sparkling sunlight / neon glints dancing across the water!
        float glintCellA = wNoise(p * 1.85 + vec2(t * 0.9, -t * 0.65));
        float glintCellB = wNoise(p * 2.75 + vec2(-t * 1.15, t * 0.85));
        float sparklePeak = pow(clamp(glintCellA * glintCellB * 1.48, 0.0, 1.0), 6.5);
        float sunCorridor = exp(-pow((p.x + 4.0) * 0.032, 2.0)) * 0.65 + 0.45;
        float sparkle = sparklePeak * sunCorridor * uSparkleStrength * (1.0 - smoothstep(75.0, 102.0, distFromShore));
        col += uSparkleColor * sparkle * 2.2;

        // Broad shimmering sun/moon reflection ribbon
        float shimmerWave = pow(clamp(w1 * w2 + 0.15, 0.0, 1.0), 3.0);
        col += uSparkleColor * shimmerWave * sunCorridor * 0.14 * uSparkleStrength;

        // Gentle animated shoreline foam lapping against the waterfront seawall
        float foamWave = sin(p.x * 0.65 + t * 2.2) * 0.35 + n1 * 0.55;
        float shoreFoam = (1.0 - smoothstep(0.0, 2.1 + foamWave, distFromShore)) * 0.72;
        col = mix(col, uFoamColor, clamp(shoreFoam, 0.0, 0.85));

        // Seamless atmospheric blend into the distant sky horizon
        float horizonFade = smoothstep(42.0, 102.0, distFromShore);
        col = mix(col, uHorizonColor, horizonFade * 0.92);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const lakePlane = new THREE.Mesh(new THREE.PlaneGeometry(240, 108, 1, 1), waterMat);
  lakePlane.rotation.x = -Math.PI / 2;
  lakePlane.position.set(0, floorY - 0.62, waterfrontZ - 53.6);
  parkGroup.add(lakePlane);

  // Decorative Terrazzo & Limestone Courtyard Pad beneath the Pinball Cabinet
  const medallionTex = createTerrazzoMedallionTexture();
  const courtyardPad = new THREE.Mesh(
    new THREE.BoxGeometry(21.4, 0.14, 28.4),
    new THREE.MeshStandardMaterial({ map: medallionTex, roughness: 0.65, metalness: 0.08 })
  );
  courtyardPad.position.set(0.4, floorY + 0.05, -0.5);
  courtyardPad.receiveShadow = true;
  parkGroup.add(courtyardPad);

  // Raised beveled limestone curbing framing the central pinball promenade
  const curbEdges: Array<[number, number, number, number]> = [
    [-10.45, -0.5, 0.38, 28.8],
    [11.25, -0.5, 0.38, 28.8],
    [0.4, 13.85, 22.1, 0.38],
    [0.4, -14.85, 22.1, 0.38],
  ];
  for (const [cx, cz, cw, cd] of curbEdges) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.24, cd), limestoneMat);
    curb.position.set(cx, floorY + 0.12, cz);
    curb.receiveShadow = true;
    curb.castShadow = true;
    parkGroup.add(curb);
  }

  // 2b. Natural Organic Park Grass Lawns with World-Space Macro Variation (no repetitive grid!)
  const grassMap = texLoader.load('assets/textures/park_lawn_grass.png');
  grassMap.colorSpace = THREE.SRGBColorSpace;
  grassMap.wrapS = THREE.RepeatWrapping;
  grassMap.wrapT = THREE.RepeatWrapping;
  grassMap.repeat.set(3.2, 3.2);
  grassMap.rotation = 0.37;
  grassMap.center.set(0.5, 0.5);
  grassMap.anisotropy = 8;

  const lawnMat = new THREE.MeshStandardMaterial({
    map: grassMap,
    roughness: 0.93,
    metalness: 0.0,
  });
  // Break up any repeating texture footprint with smooth world-space multi-octave organic meadow tinting
  lawnMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vGrassWorldPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vGrassWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vGrassWorldPos;
        float grassHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float grassNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = grassHash(i);
          float b = grassHash(i + vec2(1.0, 0.0));
          float c = grassHash(i + vec2(0.0, 1.0));
          float d = grassHash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec2 wp = vGrassWorldPos.xz;
        float nMacro = grassNoise(wp * 0.14 + vec2(3.1, 7.4));
        float nMid = grassNoise(wp * 0.38 - vec2(5.2, 1.9));
        float nFine = grassNoise(wp * 1.15 + vec2(9.7, 2.3));
        float organic = nMacro * 0.52 + nMid * 0.33 + nFine * 0.15;
        vec3 warmMeadow = vec3(1.08, 1.07, 0.86);
        vec3 deepEmerald = vec3(0.76, 0.90, 0.74);
        vec3 tint = mix(deepEmerald, warmMeadow, smoothstep(0.22, 0.78, organic));
        diffuseColor.rgb *= tint;`
      );
  };

  const lawnConfigs = [
    { x: -27.5, z: -4.5, rx: 15.2, rz: 19.5 },
    { x: 28.5, z: -4.5, rx: 15.2, rz: 19.5 },
  ];

  for (const lc of lawnConfigs) {
    // Raised stone curb ring around the manicured lawn
    const curbOuter = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.05, 0.26, 40), limestoneMat);
    curbOuter.scale.set(lc.rx, 1, lc.rz);
    curbOuter.position.set(lc.x, floorY + 0.13, lc.z);
    curbOuter.receiveShadow = true;
    parkGroup.add(curbOuter);

    // Lush textured grass turf
    const lawn = new THREE.Mesh(new THREE.CylinderGeometry(0.985, 1.0, 0.3, 40), lawnMat);
    lawn.scale.set(lc.rx, 1, lc.rz);
    lawn.position.set(lc.x, floorY + 0.16, lc.z);
    lawn.receiveShadow = true;
    parkGroup.add(lawn);

    // Ornate low wrought-iron & stone balustrade fence along the promenade-facing edge of each lawn
    const sideSign = lc.x < 0 ? 1 : -1;
    const fenceSegs = 12;
    const startAng = sideSign > 0 ? -Math.PI * 0.42 : Math.PI * 0.58;
    const endAng = sideSign > 0 ? Math.PI * 0.42 : Math.PI * 1.42;
    let prevPt: THREE.Vector3 | null = null;
    for (let i = 0; i <= fenceSegs; i++) {
      const a = THREE.MathUtils.lerp(startAng, endAng, i / fenceSegs);
      const px = lc.x + Math.cos(a) * (lc.rx * 0.97);
      const pz = lc.z + Math.sin(a) * (lc.rz * 0.97);

      // Stone bollard post
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.95, 0.32), limestoneMat);
      pillar.position.set(px, floorY + 0.62, pz);
      pillar.castShadow = true;
      parkGroup.add(pillar);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.4), warmStoneMat);
      cap.position.set(px, floorY + 1.12, pz);
      parkGroup.add(cap);

      const curPt = new THREE.Vector3(px, floorY + 0.82, pz);
      if (prevPt) {
        const dist = prevPt.distanceTo(curPt);
        const mid = prevPt.clone().add(curPt).multiplyScalar(0.5);
        const rotY = -Math.atan2(curPt.z - prevPt.z, curPt.x - prevPt.x);

        // Top & bottom wrought-iron rails
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(dist, 0.08, 0.08), darkIronMat);
        topRail.position.set(mid.x, floorY + 0.92, mid.z);
        topRail.rotation.y = rotY;
        parkGroup.add(topRail);

        const botRail = new THREE.Mesh(new THREE.BoxGeometry(dist, 0.06, 0.06), darkIronMat);
        botRail.position.set(mid.x, floorY + 0.42, mid.z);
        botRail.rotation.y = rotY;
        parkGroup.add(botRail);

        // Vertical pickets
        const pickets = 4;
        for (let p = 1; p < pickets; p++) {
          const pp = prevPt.clone().lerp(curPt, p / pickets);
          const picket = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.52, 6), darkIronMat);
          picket.position.set(pp.x, floorY + 0.67, pp.z);
          parkGroup.add(picket);
        }
      }
      prevPt = curPt;
    }
  }

  // Sleek 1950s chrome cabinet legs with heavy base footplates anchoring the pinball machine to the courtyard
  const legMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.16 });
  const legCoords: Array<[number, number]> = [
    [-TABLE.halfW - 0.1, -TABLE.halfL + 1.0],
    [TABLE.halfW + 0.1, -TABLE.halfL + 1.0],
    [-TABLE.halfW - 0.1, TABLE.halfL - 1.0],
    [TABLE.halfW + 0.1, TABLE.halfL - 1.0],
  ];
  for (const [lx, lz] of legCoords) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 5.2, 12), legMat);
    leg.position.set(lx, floorY + 2.45, lz);
    leg.castShadow = true;
    parkGroup.add(leg);

    const footPad = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 0.16, 12), darkIronMat);
    footPad.position.set(lx, floorY + 0.16, lz);
    parkGroup.add(footPad);
  }

  // 3. Upgraded Realistic Googie Ferris Wheel (Left Background Landmark)
  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(-22.8, floorY + 0.25, -17.2);
  wheelGroup.rotation.y = 0.34;
  parkGroup.add(wheelGroup);

  const wheelCenterY = 12.6;
  const wheelR = 9.8;

  // Concrete foundation piers & circular loading platform
  const wheelBasePad = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.0, 0.45, 24), concreteMat);
  wheelBasePad.position.y = 0.22;
  wheelBasePad.receiveShadow = true;
  wheelGroup.add(wheelBasePad);

  // Trussed A-frame support legs with cross-bracing
  for (const zOff of [-1.45, 1.45]) {
    for (const s of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 14.2, 10), ceruleanSteelMat);
      strut.position.set(s * 3.2, wheelCenterY * 0.5, zOff);
      strut.rotation.z = s * 0.24;
      strut.castShadow = true;
      wheelGroup.add(strut);

      const footing = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 1.1), concreteMat);
      footing.position.set(s * 4.85, 0.35, zOff);
      wheelGroup.add(footing);
    }
    // Horizontal A-frame crossbars
    for (const hFrac of [0.28, 0.56]) {
      const span = 7.4 * (1 - hFrac * 0.65);
      const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, span, 8), steelMat);
      brace.rotation.z = Math.PI / 2;
      brace.position.set(0, wheelCenterY * hFrac, zOff);
      wheelGroup.add(brace);
    }
  }
  // Axle housing
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 3.6, 14), steelMat);
  axle.rotation.x = Math.PI / 2;
  axle.position.set(0, wheelCenterY, 0);
  wheelGroup.add(axle);

  const ferrisWheelRotor = new THREE.Group();
  ferrisWheelRotor.position.set(0, wheelCenterY, 0);
  wheelGroup.add(ferrisWheelRotor);

  // Dual steel structural rims + Googie neon trim rings
  for (const zOff of [-0.78, 0.78]) {
    const outerSteelRim = new THREE.Mesh(new THREE.TorusGeometry(wheelR, 0.22, 10, 48), steelMat);
    outerSteelRim.position.z = zOff;
    ferrisWheelRotor.add(outerSteelRim);

    const outerNeon = new THREE.Mesh(new THREE.TorusGeometry(wheelR + 0.14, 0.08, 8, 48), neonMintMat);
    outerNeon.position.z = zOff;
    ferrisWheelRotor.add(outerNeon);

    const midRim = new THREE.Mesh(new THREE.TorusGeometry(wheelR * 0.66, 0.12, 8, 36), neonGoldMat);
    midRim.position.z = zOff;
    ferrisWheelRotor.add(midRim);

    const innerRim = new THREE.Mesh(new THREE.TorusGeometry(wheelR * 0.32, 0.09, 8, 24), neonCoralMat);
    innerRim.position.z = zOff;
    ferrisWheelRotor.add(innerRim);
  }

  // Sunburst hub centerpiece
  const hubMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 2.1, 18), neonCoralMat);
  hubMesh.rotation.x = Math.PI / 2;
  ferrisWheelRotor.add(hubMesh);

  const gondolaBodyMats = [
    new THREE.MeshStandardMaterial({ color: 0xff6b5b, roughness: 0.32, metalness: 0.25 }),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.32, metalness: 0.25 }),
    new THREE.MeshStandardMaterial({ color: 0x2dd4bf, roughness: 0.32, metalness: 0.25 }),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.32, metalness: 0.25 }),
  ];
  const gondolaWindowMat = new THREE.MeshStandardMaterial({
    color: 0xfff7d6,
    emissive: 0xfde68a,
    emissiveIntensity: 0.85,
    roughness: 0.15,
  });
  lampMats.push(gondolaWindowMat);

  const gondolaCount = 12;
  for (let i = 0; i < gondolaCount; i++) {
    const ang = (i / gondolaCount) * Math.PI * 2;
    // Dual spokes
    for (const zOff of [-0.72, 0.72]) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, wheelR * 2, 6), steelMat);
      spoke.rotation.z = ang;
      spoke.position.z = zOff;
      ferrisWheelRotor.add(spoke);
    }

    // Crossbar connecting both rims at gondola attachment
    const px = Math.cos(ang) * wheelR;
    const py = Math.sin(ang) * wheelR;
    const crossBar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.6, 6), steelMat);
    crossBar.rotation.x = Math.PI / 2;
    crossBar.position.set(px, py, 0);
    ferrisWheelRotor.add(crossBar);

    // Upright-stabilized passenger gondola cabin
    const gondolaPivot = new THREE.Group();
    gondolaPivot.position.set(px, py, 0);

    const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.65, 6), darkIronMat);
    hanger.position.y = -0.32;
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.72, 1.15),
      gondolaBodyMats[i % gondolaBodyMats.length]
    );
    cabin.position.y = -1.05;
    const windowBand = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.28, 1.19), gondolaWindowMat);
    windowBand.position.y = -0.82;
    const canopyRoof = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.34, 4), limestoneMat);
    canopyRoof.rotation.y = Math.PI / 4;
    canopyRoof.position.y = -0.52;

    gondolaPivot.add(hanger, cabin, windowBand, canopyRoof);
    ferrisWheelRotor.add(gondolaPivot);
    ferrisGondolas.push(gondolaPivot);
  }

  // 4. Upgraded Distant Roller Coasters (Dual-Rail Track + Cross-Ties + Animated Coaster Train!)
  const buildDistantCoaster = (
    pts: THREE.Vector3[],
    railMat: THREE.MeshStandardMaterial,
    supportCount: number
  ): THREE.CatmullRomCurve3 => {
    const curve = new THREE.CatmullRomCurve3(pts);

    // Dual tubular steel rails + spine
    const leftPts: THREE.Vector3[] = [];
    const rightPts: THREE.Vector3[] = [];
    const steps = 60;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const p = curve.getPoint(t);
      const tan = curve.getTangent(t).normalize();
      const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize().multiplyScalar(0.35);
      leftPts.push(p.clone().add(side));
      rightPts.push(p.clone().sub(side));

      if (i % 3 === 0) {
        const tie = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.09, 0.14), steelMat);
        tie.position.copy(p).add(new THREE.Vector3(0, -0.06, 0));
        tie.rotation.y = -Math.atan2(tan.z, tan.x) + Math.PI / 2;
        parkGroup.add(tie);
      }
    }

    const leftTrack = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(leftPts), 56, 0.11, 6, false), railMat);
    const rightTrack = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rightPts), 56, 0.11, 6, false), railMat);
    const spineTrack = new THREE.Mesh(new THREE.TubeGeometry(curve, 56, 0.16, 6, false), ceruleanSteelMat);
    spineTrack.position.y = -0.22;
    parkGroup.add(leftTrack, rightTrack, spineTrack);

    for (let i = 1; i < supportCount; i++) {
      const p = curve.getPoint(i / supportCount);
      const h = p.y - floorY;
      if (h > 1.2) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, h, 8), steelMat);
        col.position.set(p.x, floorY + h * 0.5, p.z);
        parkGroup.add(col);

        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.48, 0.45, 8), concreteMat);
        foot.position.set(p.x, floorY + 0.22, p.z);
        parkGroup.add(foot);
      }
    }
    return curve;
  };

  // Right sweeping coaster silhouette
  const rightCoasterCurve = buildDistantCoaster(
    [
      new THREE.Vector3(16.0, floorY + 2.8, 10.5),
      new THREE.Vector3(19.0, floorY + 9.8, 2.2),
      new THREE.Vector3(22.5, floorY + 15.8, -8.0),
      new THREE.Vector3(27.0, floorY + 8.8, -17.0),
      new THREE.Vector3(18.5, floorY + 13.8, -24.5),
      new THREE.Vector3(9.0, floorY + 6.2, -28.5),
    ],
    neonCoralMat,
    10
  );

  // Animated 3-car miniature coaster train gliding along the right skyline coaster
  const coasterTrainCars: THREE.Group[] = [];
  for (let c = 0; c < 3; c++) {
    const car = new THREE.Group();
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.42, 1.15),
      c === 0 ? neonGoldMat : neonMintMat
    );
    hull.position.y = 0.28;
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.3), limestoneMat);
    windshield.position.set(0, 0.52, 0.25);
    car.add(hull, windshield);
    parkGroup.add(car);
    coasterTrainCars.push(car);
  }

  // Far-back skyline coaster silhouette
  buildDistantCoaster(
    [
      new THREE.Vector3(-35, floorY + 4.0, -25),
      new THREE.Vector3(-24, floorY + 11.2, -30),
      new THREE.Vector3(-12, floorY + 16.8, -32),
      new THREE.Vector3(2, floorY + 9.2, -34),
      new THREE.Vector3(16, floorY + 14.2, -32),
      new THREE.Vector3(31, floorY + 5.8, -26),
    ],
    neonGoldMat,
    10
  );

  // 5. Upgraded Mid-Century Googie Drop Tower & Observation Spire (Right Background Balance)
  const spireGroup = new THREE.Group();
  spireGroup.position.set(23.2, floorY + 0.25, -14.2);
  parkGroup.add(spireGroup);

  // Raised octagonal loading plaza
  const towerPlaza = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.2, 0.65, 8), limestoneMat);
  towerPlaza.position.y = 0.32;
  towerPlaza.receiveShadow = true;
  spireGroup.add(towerPlaza);

  // 4-column trussed lattice tower shaft
  const towerH = 16.5;
  const colOff = 0.58;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, towerH, 8), steelMat);
      col.position.set(sx * colOff, towerH * 0.5 + 0.5, sz * colOff);
      spireGroup.add(col);
    }
  }
  const coreColumn = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.52, towerH, 12), ceruleanSteelMat);
  coreColumn.position.y = towerH * 0.5 + 0.5;
  spireGroup.add(coreColumn);

  for (let r = 1; r <= 7; r++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.06, 6, 16), steelMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = r * 2.05;
    spireGroup.add(ring);
  }

  // Animated Drop Tower Gondola Ring!
  const dropTowerCar = new THREE.Group();
  dropTowerCar.position.y = 3.2;
  const carRing = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.26, 10, 24), neonCoralMat);
  carRing.rotation.x = Math.PI / 2;
  dropTowerCar.add(carRing);

  const seatMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.35 });
  for (let s = 0; s < 8; s++) {
    const a = (s / 8) * Math.PI * 2;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.38), seatMat);
    seat.position.set(Math.cos(a) * 1.82, 0.1, Math.sin(a) * 1.82);
    seat.rotation.y = -a + Math.PI / 2;
    dropTowerCar.add(seat);
  }
  spireGroup.add(dropTowerCar);

  // Flying-saucer Googie observation crown
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 2.3, 1.35, 28), neonMintMat);
  saucer.position.y = 15.0;
  spireGroup.add(saucer);

  const obsWindowRing = new THREE.Mesh(new THREE.CylinderGeometry(3.45, 3.65, 0.65, 28), gondolaWindowMat);
  obsWindowRing.position.y = 15.85;
  spireGroup.add(obsWindowRing);

  const domeCap = new THREE.Mesh(
    new THREE.SphereGeometry(2.85, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: 0xf0f9ff, roughness: 0.22, metalness: 0.35 })
  );
  domeCap.position.y = 16.05;
  spireGroup.add(domeCap);

  const needle = new THREE.Mesh(new THREE.ConeGeometry(0.18, 4.4, 8), neonGoldMat);
  needle.position.y = 20.3;
  spireGroup.add(needle);

  // 6. Upgraded Architectural Googie Parabolic Park Arches & Spinning Starbursts
  const archPlacements: Array<{ x: number; z: number; rotY: number; mat: THREE.MeshStandardMaterial }> = [
    { x: -13.8, z: 1.8, rotY: 0.42, mat: neonCoralMat },
    { x: 14.4, z: 1.8, rotY: -0.42, mat: neonMintMat },
    { x: -15.2, z: -8.2, rotY: 0.28, mat: neonGoldMat },
    { x: 15.6, z: -8.2, rotY: -0.28, mat: neonCoralMat },
  ];
  for (const ap of archPlacements) {
    const archGrp = new THREE.Group();
    archGrp.position.set(ap.x, floorY + 0.15, ap.z);
    archGrp.rotation.y = ap.rotY;

    // Tapered limestone pedestals at both arch feet
    for (const sx of [-2.75, 2.75]) {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.62, 1.1, 8), limestoneMat);
      ped.position.set(sx, 0.55, 0);
      ped.castShadow = true;
      archGrp.add(ped);
    }

    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.75, 0.8, 0),
      new THREE.Vector3(-1.9, 5.4, 0),
      new THREE.Vector3(0, 7.8, 0),
      new THREE.Vector3(1.9, 5.4, 0),
      new THREE.Vector3(2.75, 0.8, 0),
    ]);
    const mainArch = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 28, 0.26, 8, false), limestoneMat);
    mainArch.castShadow = true;
    archGrp.add(mainArch);

    // Inner glowing Googie neon rib
    const innerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.45, 0.8, 0),
      new THREE.Vector3(-1.62, 5.1, 0),
      new THREE.Vector3(0, 7.35, 0),
      new THREE.Vector3(1.62, 5.1, 0),
      new THREE.Vector3(2.45, 0.8, 0),
    ]);
    const neonRib = new THREE.Mesh(new THREE.TubeGeometry(innerCurve, 28, 0.11, 8, false), ap.mat);
    archGrp.add(neonRib);

    // Atomic starburst atop each Googie park arch
    const star = new THREE.Group();
    star.position.set(0, 8.45, 0);
    for (let i = 0; i < 4; i++) {
      const ray = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.12, 0.12), neonGoldMat);
      ray.rotation.z = (i * Math.PI) / 4;
      star.add(ray);
    }
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), ap.mat);
    star.add(core);
    archGrp.add(star);
    starbursts.push(star);
    parkGroup.add(archGrp);
  }

  // 7. Side Googie Banners & Bustling Instanced Theme Park Guests across Stone Pavers & Grass Lawns!
  const sideBannerTex = texLoader.load('assets/textures/googie_side_decal.jpg');
  sideBannerTex.colorSpace = THREE.SRGBColorSpace;
  sideBannerTex.anisotropy = 8;

  const bannerDecalMat = new THREE.MeshStandardMaterial({
    map: sideBannerTex,
    roughness: 0.28,
    metalness: 0.18,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const decalChromeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fbff,
    emissive: 0xcbdff6,
    emissiveIntensity: 0.3,
    metalness: 0.74,
    roughness: 0.14,
  });

  // Bustling miniature theme park guests (~520 instanced guests across stone pavers & grass lawns — 3 draw calls total!)
  interface ParkGuestData {
    baseX: number;
    baseZ: number;
    baseY: number;
    walkDx: number;
    walkDz: number;
    walkAmp: number;
    speed: number;
    phase: number;
    scale: number;
    strolling: boolean;
  }
  const parkGuests: ParkGuestData[] = [];
  let guestSeed = 1337;
  const nextRand = (): number => {
    guestSeed = (guestSeed * 1664525 + 1013904223) >>> 0;
    return guestSeed / 4294967296;
  };
  const isBlockedForGuest = (x: number, z: number): boolean => {
    // Keep clear of central pinball cabinet courtyard pad
    if (x > -10.85 && x < 11.65 && z > -15.25 && z < 14.25) return true;
    // Keep clear of Ferris wheel base pad (-22.8, -17.2, r~6.3)
    if (Math.hypot(x - -22.8, z - -17.2) < 6.4) return true;
    // Keep clear of Drop Tower plaza (24.5, -18.5, r~4.5)
    if (Math.hypot(x - 24.5, z - -18.5) < 4.8) return true;
    // Keep clear of flanking side banners ([-21.4, 1.4] and [22.2, 1.4])
    if (Math.abs(x - -21.4) < 2.5 && Math.abs(z - 1.4) < 4.2) return true;
    if (Math.abs(x - 22.2) < 2.5 && Math.abs(z - 1.4) < 4.2) return true;
    return false;
  };
  const isOnGrassLawn = (x: number, z: number): boolean => {
    for (const lc of lawnConfigs) {
      const nx = (x - lc.x) / (lc.rx * 0.96);
      const nz = (z - lc.z) / (lc.rz * 0.96);
      if (nx * nx + nz * nz <= 1.0) return true;
    }
    return false;
  };
  const addGuestCluster = (
    cx: number,
    cz: number,
    count: number,
    spread: number,
    strolling: boolean,
    walkDx: number,
    walkDz: number
  ): void => {
    for (let i = 0; i < count; i++) {
      const ang = nextRand() * Math.PI * 2;
      const r = Math.sqrt(nextRand()) * spread;
      const gx = cx + Math.cos(ang) * r;
      const gz = cz + Math.sin(ang) * r;
      if (isBlockedForGuest(gx, gz)) continue;
      if (gz < waterfrontZ + 0.8) continue;
      const onGrass = isOnGrassLawn(gx, gz);
      const baseY = onGrass ? floorY + 0.31 : floorY + 0.02;
      parkGuests.push({
        baseX: gx,
        baseZ: gz,
        baseY,
        walkDx,
        walkDz,
        walkAmp: strolling ? 0.9 + nextRand() * 1.9 : 0,
        speed: strolling ? 0.55 + nextRand() * 0.75 : 2.0 + nextRand() * 2.2,
        phase: nextRand() * Math.PI * 2,
        scale: 0.78 + nextRand() * 0.42,
        strolling,
      });
    }
  };

  // 1) Stone promenade walkways flanking both sides of the pinball cabinet (lively strolling crowds)
  for (let i = 0; i < 42; i++) {
    const leftSide = i % 2 === 0;
    const cx = leftSide ? -11.3 - nextRand() * 3.2 : 12.1 + nextRand() * 3.2;
    const cz = -22.2 + nextRand() * 35.5;
    addGuestCluster(cx, cz, 3 + Math.floor(nextRand() * 3), 1.15, true, 0, 1);
  }
  // 2) Scenic waterfront promenade behind the table
  for (let i = 0; i < 28; i++) {
    const cx = -34 + nextRand() * 68;
    const cz = -23.4 + nextRand() * 7.2;
    addGuestCluster(cx, cz, 2 + Math.floor(nextRand() * 4), 1.35, true, 1, 0);
  }
  // 3) Front courtyard & entrance plaza in front of the cabinet
  for (let i = 0; i < 24; i++) {
    const cx = -22 + nextRand() * 44;
    const cz = 14.8 + nextRand() * 6.5;
    addGuestCluster(cx, cz, 3 + Math.floor(nextRand() * 3), 1.45, true, 1, 0);
  }
  // 4) Crowded families, picnic groups & visitors across both grassy park lawns (where mandalas used to be!)
  for (const lc of lawnConfigs) {
    for (let i = 0; i < 38; i++) {
      const ang = nextRand() * Math.PI * 2;
      const radFrac = Math.sqrt(nextRand()) * 0.88;
      const cx = lc.x + Math.cos(ang) * lc.rx * radFrac;
      const cz = lc.z + Math.sin(ang) * lc.rz * radFrac;
      addGuestCluster(cx, cz, 3 + Math.floor(nextRand() * 4), 1.65, false, 0, 0);
    }
  }

  const guestCount = parkGuests.length;
  const guestBodyGeo = new THREE.CylinderGeometry(0.11, 0.145, 0.34, 6);
  const guestBodyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.62,
    metalness: 0.05,
  });
  const guestHeadGeo = new THREE.SphereGeometry(0.105, 6, 5);
  const guestHeadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.55,
    metalness: 0.04,
  });
  const guestShadowGeo = new THREE.CircleGeometry(0.2, 8);
  guestShadowGeo.rotateX(-Math.PI / 2);
  const guestShadowMat = new THREE.MeshBasicMaterial({
    color: 0x091324,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });

  const guestBodyMesh = new THREE.InstancedMesh(guestBodyGeo, guestBodyMat, Math.max(1, guestCount));
  const guestHeadMesh = new THREE.InstancedMesh(guestHeadGeo, guestHeadMat, Math.max(1, guestCount));
  const guestShadowMesh = new THREE.InstancedMesh(guestShadowGeo, guestShadowMat, Math.max(1, guestCount));
  guestBodyMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  guestHeadMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  guestShadowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const outfitPalette = [
    0xff4d6d, 0xfacc15, 0x22d3ee, 0xa855f7, 0xfb923c, 0x34d399,
    0xf472b6, 0x60a5fa, 0xf8fafc, 0xef4444, 0x38bdf8, 0xfde047,
  ];
  const headPalette = [
    0xfde2c4, 0xf5c6a5, 0xd99b66, 0xa5694f, 0x6b4423,
    0xff6b81, 0x38bdf8, 0xfde047, 0x5eead4,
  ];
  const guestDummy = new THREE.Object3D();
  const guestCol = new THREE.Color();

  for (let i = 0; i < guestCount; i++) {
    const g = parkGuests[i];
    guestCol.setHex(outfitPalette[Math.floor(nextRand() * outfitPalette.length)]);
    guestBodyMesh.setColorAt(i, guestCol);
    guestCol.setHex(headPalette[Math.floor(nextRand() * headPalette.length)]);
    guestHeadMesh.setColorAt(i, guestCol);

    guestDummy.position.set(g.baseX, g.baseY + 0.17 * g.scale, g.baseZ);
    guestDummy.scale.setScalar(g.scale);
    guestDummy.updateMatrix();
    guestBodyMesh.setMatrixAt(i, guestDummy.matrix);

    guestDummy.position.set(g.baseX, g.baseY + 0.42 * g.scale, g.baseZ);
    guestDummy.updateMatrix();
    guestHeadMesh.setMatrixAt(i, guestDummy.matrix);

    guestDummy.position.set(g.baseX, g.baseY + 0.015, g.baseZ);
    guestDummy.scale.setScalar(g.scale);
    guestDummy.updateMatrix();
    guestShadowMesh.setMatrixAt(i, guestDummy.matrix);
  }
  if (guestBodyMesh.instanceColor) guestBodyMesh.instanceColor.needsUpdate = true;
  if (guestHeadMesh.instanceColor) guestHeadMesh.instanceColor.needsUpdate = true;
  guestBodyMesh.instanceMatrix.needsUpdate = true;
  guestHeadMesh.instanceMatrix.needsUpdate = true;
  guestShadowMesh.instanceMatrix.needsUpdate = true;
  parkGroup.add(guestShadowMesh, guestBodyMesh, guestHeadMesh);

  // Crisp 2D Googie boomerang & starburst deck banners flanking the outer sides of the table
  const sideBannerCoords: Array<[number, number, number, number, number]> = [
    [-21.4, 1.4, 7.6, 4.2, Math.PI / 2],
    [22.2, 1.4, 7.6, 4.2, -Math.PI / 2],
  ];
  for (const [bx, bz, bw, bh, rotY] of sideBannerCoords) {
    const grp = new THREE.Group();
    // Raised cleanly above lawn top (floorY + 0.31) so frame and decal never clip or z-fight
    grp.position.set(bx, floorY + 0.365, bz);
    grp.rotation.y = rotY;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.28, 0.11, bh + 0.28), decalChromeMat);
    frame.receiveShadow = true;
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), bannerDecalMat);
    decal.rotation.x = -Math.PI / 2;
    decal.position.y = 0.06;
    decal.receiveShadow = true;

    grp.add(frame, decal);
    parkGroup.add(grp);
  }

  // 7b. Theme Park Promenade Benches & Upgraded Googie Twin-Globe Lamp Posts
  const benchSpecs: Array<{ x: number; z: number; rotY: number }> = [
    { x: -11.35, z: 3.0, rotY: Math.PI / 2 },
    { x: -11.35, z: -4.4, rotY: Math.PI / 2 },
    { x: 12.15, z: 3.0, rotY: -Math.PI / 2 },
    { x: 12.15, z: -4.4, rotY: -Math.PI / 2 },
  ];
  for (const bs of benchSpecs) {
    const bench = new THREE.Group();
    bench.position.set(bs.x, floorY + 0.12, bs.z);
    bench.rotation.y = bs.rotY;

    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.62), redwoodMat);
    seat.position.set(0, 0.56, 0);
    seat.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.48, 0.1), redwoodMat);
    back.position.set(0, 0.94, -0.26);
    back.rotation.x = -0.18;
    back.castShadow = true;
    bench.add(seat, back);

    for (const sx of [-0.92, 0.92]) {
      const legF = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.56, 0.1), darkIronMat);
      legF.position.set(sx, 0.28, 0.22);
      const legB = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.98, 0.1), darkIronMat);
      legB.position.set(sx, 0.49, -0.24);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.56), darkIronMat);
      arm.position.set(sx, 0.78, 0);
      bench.add(legF, legB, arm);
    }
    parkGroup.add(bench);
  }

  // Upgraded Googie Promenade Lamp Posts with stone bases, twin-globe arms & festive park banners
  const lampPostCoords: Array<[number, number]> = [
    [-11.2, 7.0],
    [-11.2, -0.6],
    [-11.2, -8.4],
    [12.0, 7.0],
    [12.0, -0.6],
    [12.0, -8.4],
  ];
  const bannerMats = [neonCoralMat, neonMintMat, neonGoldMat];
  lampPostCoords.forEach(([lx, lz], idx) => {
    const lampGrp = new THREE.Group();
    lampGrp.position.set(lx, floorY + 0.12, lz);

    const basePlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 0.75, 8), limestoneMat);
    basePlinth.position.y = 0.38;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.15, 5.8, 10), darkIronMat);
    pole.position.y = 3.55;
    pole.castShadow = true;

    const crossArm = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.08), steelMat);
    crossArm.position.y = 6.15;

    const globeMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfde68a,
      emissiveIntensity: 1.05,
      roughness: 0.15,
    });
    lampMats.push(globeMat);

    for (const gx of [-0.52, 0.52]) {
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), globeMat);
      globe.position.set(gx, 6.45, 0);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 8, 16), neonMintMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.set(gx, 6.42, 0);
      lampGrp.add(globe, halo);
    }

    // Festive hanging theme-park pennant banner
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.95, 0.04),
      bannerMats[idx % bannerMats.length]
    );
    banner.position.set(lx < 0 ? -0.35 : 0.35, 4.95, 0);
    lampGrp.add(basePlinth, pole, crossArm, banner);
    parkGroup.add(lampGrp);
  });

  // 8. Crisp Diegetic 3D Feature Labels on ALL Major Pinball Attractions
  const addTableLabel = (
    x: number,
    y: number,
    z: number,
    title: string,
    subtitle: string,
    accentHex: string,
    w: number,
    h: number,
    postH = 0
  ): DynamicSignHandle => {
    const { group, handle } = createGoogieSign(title, subtitle, accentHex, w, h, postH);
    group.position.set(x, y, z);
    tableGroup.add(group);
    return handle;
  };

  // 4 Roller Coaster Ramp Entry Signs
  const rampSignSpecs: Record<string, { title: string; sub: string; hex: string; dx: number; dy: number; dz: number }> = {
    wing: { title: 'SKY-WING', sub: 'WING COASTER', hex: '#38e8ff', dx: -0.15, dy: 1.42, dz: 0.45 },
    water: { title: 'LEVIATHAN', sub: 'WATER COASTER', hex: '#2dd4bf', dx: 0.2, dy: 1.42, dz: 0.5 },
    suspended: { title: 'CLOUDBURST', sub: 'SUSPENDED', hex: '#ff6b5b', dx: -0.55, dy: 1.45, dz: 0.35 },
    hyper: { title: 'HYPER-HORIZON', sub: 'HYPER COASTER', hex: '#fbbf24', dx: 0.55, dy: 1.45, dz: 0.25 },
  };
  for (const ramp of physics.ramps) {
    const spec = rampSignSpecs[ramp.id];
    if (!spec) continue;
    addTableLabel(ramp.entryX + spec.dx, spec.dy, ramp.entryZ + spec.dz, spec.title, spec.sub, spec.hex, 2.2, 0.7, 0);
  }

  // Grand Carousel & Whirlwind Star Spinners
  const carouselSp = physics.spinners.find((s) => s.id === 'carousel')!;
  addTableLabel(carouselSp.x - 0.15, 2.45, carouselSp.z - 0.15, 'GRAND CAROUSEL', 'SPINNER', '#5eead4', 2.45, 0.76, 0);

  const whirlwindSp = physics.spinners.find((s) => s.id === 'whirlwind')!;
  addTableLabel(whirlwindSp.x + 0.55, 2.1, whirlwindSp.z - 0.1, 'WHIRLWIND STAR', 'SPINNER', '#fde047', 2.35, 0.74, 0);

  // 5 Park Shop Kiosk Signs
  const shopShortNames: Record<string, { title: string; hex: string; dx: number; dy: number; dz: number }> = {
    shop_souvenir: { title: 'SOUVENIRS', hex: '#2dd4bf', dx: -0.15, dy: 1.45, dz: -0.05 },
    shop_cotton_candy: { title: 'COTTON CANDY', hex: '#ff6b81', dx: -0.1, dy: 1.45, dz: -0.05 },
    shop_arcade: { title: 'ARCADE', hex: '#fbbf24', dx: 0.1, dy: 1.45, dz: -0.05 },
    shop_ice_cream: { title: 'GLACIER CREAM', hex: '#38e8ff', dx: 0.45, dy: 1.45, dz: 0.35 },
    shop_photo: { title: 'PHOTO PAVILION', hex: '#fb923c', dx: 0, dy: 1.55, dz: -0.1 },
  };
  for (const shop of physics.shops) {
    const spec = shopShortNames[shop.id];
    if (!spec) continue;
    addTableLabel(shop.x + spec.dx, spec.dy, shop.z + spec.dz, spec.title, 'PARK SHOP', spec.hex, 1.95, 0.6, 0);
  }

  // Phantom Crest Manor (Dynamic Seal Status)
  const manorSign = addTableLabel(
    ATTRACTIONS.manor.x,
    3.1,
    ATTRACTIONS.manor.z - 0.15,
    'PHANTOM CREST',
    'MANOR SEALS 0/3',
    '#a78bfa',
    2.75,
    0.85,
    0
  );

  // Mirage Funhouse Trap Door (Dynamic Skill-Lock Status)
  const funhouseSign = addTableLabel(
    ATTRACTIONS.funhouse.x,
    1.52,
    ATTRACTIONS.funhouse.z + 1.05,
    'MIRAGE FUNHOUSE',
    'SEALED • 0/2',
    '#38e8ff',
    2.85,
    0.84,
    0
  );

  // Grand Boulevard Car Ride
  addTableLabel(
    ATTRACTIONS.carRide.triggerX - 0.15,
    2.45,
    ATTRACTIONS.carRide.triggerZ - 0.15,
    'GRAND BOULEVARD',
    'CAR RIDE',
    '#fb923c',
    2.55,
    0.78,
    0
  );

  // Sky-Plunge Drop Tower (Dynamic Magnet Lift Status)
  const dropTowerSign = addTableLabel(
    ATTRACTIONS.dropTower.x,
    3.55,
    ATTRACTIONS.dropTower.towerZ - 0.1,
    'SKY-PLUNGE',
    'DROP TOWER',
    '#ff8a75',
    2.15,
    0.68,
    0
  );

  // Reusable colors for smooth sky & cloud transitions
  const cTopAfternoon = new THREE.Color(0x1360b8);
  const cHorAfternoon = new THREE.Color(0x7dd3fc);
  const cBotAfternoon = new THREE.Color(0x0c4a6e);

  const cTopSunset = new THREE.Color(0x2e236c);
  const cHorSunset = new THREE.Color(0xff7e5f);
  const cBotSunset = new THREE.Color(0x3b1d4a);

  const cTopFright = new THREE.Color(0x060922);
  const cHorFright = new THREE.Color(0x281e5d);
  const cBotFright = new THREE.Color(0x090b24);

  const cTopGrad = new THREE.Color(0x071236);
  const cHorGrad = new THREE.Color(0x1e3a8a);
  const cBotGrad = new THREE.Color(0x0a132c);

  const cTopStorm = new THREE.Color(0x0c1428);
  const cHorStorm = new THREE.Color(0x2d3f66);
  const cBotStorm = new THREE.Color(0x0a1020);

  const cTopLate = new THREE.Color(0x081036);
  const cHorLate = new THREE.Color(0x2a1858);
  const cBotLate = new THREE.Color(0x090f28);

  const cTopTycoon = new THREE.Color(0x061b48);
  const cHorTycoon = new THREE.Color(0x134e6f);
  const cBotTycoon = new THREE.Color(0x07152e);

  const cSunAfternoon = new THREE.Color(0xfff1c4);
  const cSunSunset = new THREE.Color(0xffa858);
  const cSunNight = new THREE.Color(0x6366f1);

  const cCloudDay = new THREE.Color(0xffffff);
  const cCloudEmissiveDay = new THREE.Color(0xbae6fd);
  const cCloudSunset = new THREE.Color(0xffcba4);
  const cCloudEmissiveSunset = new THREE.Color(0xff7a59);
  const cCloudStorm = new THREE.Color(0x526582);
  const cCloudEmissiveStorm = new THREE.Color(0x1e293b);
  const cCloudNight = new THREE.Color(0x3b4a7a);
  const cCloudEmissiveNight = new THREE.Color(0x312e81);

  // Sparkling water color palettes per time-of-day / weather / multiball mode
  const cWaterShallowDay = new THREE.Color(0x1cc8d8);
  const cWaterDeepDay = new THREE.Color(0x0c4f96);
  const cWaterSparkleDay = new THREE.Color(0xfffbeb);
  const cWaterFoamDay = new THREE.Color(0xe0f9ff);

  const cWaterShallowSunset = new THREE.Color(0x2a7d8c);
  const cWaterDeepSunset = new THREE.Color(0x262968);
  const cWaterSparkleSunset = new THREE.Color(0xffb86b);
  const cWaterFoamSunset = new THREE.Color(0xffdfc2);

  const cWaterShallowStorm = new THREE.Color(0x1e4058);
  const cWaterDeepStorm = new THREE.Color(0x0f1f3a);
  const cWaterSparkleStorm = new THREE.Color(0x93c5fd);
  const cWaterFoamStorm = new THREE.Color(0x94a3b8);

  const cWaterShallowNight = new THREE.Color(0x0e4d6c);
  const cWaterDeepNight = new THREE.Color(0x071738);
  const cWaterSparkleNight = new THREE.Color(0x5eead4);
  const cWaterFoamNight = new THREE.Color(0x38bdf8);

  const cWaterSparkleGrad = new THREE.Color(0xfde047);
  const cWaterSparkleFright = new THREE.Color(0xc4b5fd);

  const _coasterPos = new THREE.Vector3();
  const _coasterLook = new THREE.Vector3();
  let guestUpdateAccum = 0.05;

  return {
    ferrisWheelRotor,
    starbursts,
    lampMats,
    skyMat,
    funhouseSign,
    manorSign,
    dropTowerSign,
    update(dt: number, time: number, mode: LightingMode, phys: PinballPhysics): void {
      // Rotate Ferris wheel & keep passenger gondolas smoothly upright!
      ferrisWheelRotor.rotation.z +=
        dt *
        (mode === 'graduate_day' || mode === 'tycoon_rush' || phys.parkStatus === 'open_late'
          ? 0.34
          : phys.parkStatus === 'storm'
          ? 0.05
          : 0.16);
      for (const gondola of ferrisGondolas) {
        gondola.rotation.z = -ferrisWheelRotor.rotation.z;
      }

      // Spin Googie park arch starbursts
      for (let i = 0; i < starbursts.length; i++) {
        starbursts[i].rotation.z = time * (i % 2 === 0 ? 0.5 : -0.5) + i;
      }

      // Gently drift sky clouds horizontally across the horizon
      const cloudWindMult = phys.parkStatus === 'storm' ? 2.4 : 1.0;
      for (const cl of skyClouds) {
        cl.group.position.x += dt * cl.speed * cloudWindMult;
        if (cl.group.position.x > cl.wrapSpan) {
          cl.group.position.x = -cl.wrapSpan;
        }
        cl.group.position.y = cl.baseY + Math.sin(time * 0.28 + cl.phase) * 0.35;
      }

      // Animate Drop Tower car (steady climb -> suspenseful top pause -> thrilling drop -> cushion brake)
      const cycle = (time * 0.11) % 1.0;
      let towerFrac: number;
      if (cycle < 0.58) {
        towerFrac = cycle / 0.58; // smooth climb
      } else if (cycle < 0.72) {
        towerFrac = 1.0; // suspense pause at summit
      } else if (cycle < 0.84) {
        const dropT = (cycle - 0.72) / 0.12;
        towerFrac = 1.0 - dropT * dropT; // accelerating free-fall
      } else {
        towerFrac = 0.0; // loading at base
      }
      dropTowerCar.position.y = THREE.MathUtils.lerp(2.0, 13.2, towerFrac);
      dropTowerCar.rotation.y = time * 0.35;

      // Animate miniature 3-car coaster train gliding along the right skyline coaster (zero allocations)
      const baseT = (time * 0.09) % 1.0;
      for (let cIdx = 0; cIdx < coasterTrainCars.length; cIdx++) {
        const car = coasterTrainCars[cIdx];
        const t = (baseT - cIdx * 0.026 + 1.0) % 1.0;
        rightCoasterCurve.getPoint(t, _coasterPos);
        rightCoasterCurve.getPoint((t + 0.015) % 1.0, _coasterLook);
        car.position.copy(_coasterPos);
        car.lookAt(_coasterLook);
      }

      // Animate bustling miniature theme park guests at 20Hz (visually identical for background crowd, 67% fewer GPU uploads)
      guestUpdateAccum += dt;
      if (guestUpdateAccum >= 0.05) {
        guestUpdateAccum = 0;
        const cheerBoost = mode !== 'afternoon' ? 2.1 : 1.0;
        let anyStrolling = false;
        for (let i = 0; i < guestCount; i++) {
          const g = parkGuests[i];
          const walkOff = g.strolling ? Math.sin(time * g.speed + g.phase) * g.walkAmp : 0;
          const gx = g.baseX + g.walkDx * walkOff;
          const gz = g.baseZ + g.walkDz * walkOff;
          const hop = g.strolling
            ? Math.abs(Math.sin(time * g.speed * 5.2 + g.phase)) * 0.055 * g.scale
            : Math.max(0, Math.sin(time * g.speed * cheerBoost + g.phase)) * (mode !== 'afternoon' ? 0.1 : 0.035) * g.scale;

          guestDummy.scale.setScalar(g.scale);
          guestDummy.position.set(gx, g.baseY + 0.17 * g.scale + hop, gz);
          guestDummy.updateMatrix();
          guestBodyMesh.setMatrixAt(i, guestDummy.matrix);

          guestDummy.position.set(gx, g.baseY + 0.42 * g.scale + hop, gz);
          guestDummy.updateMatrix();
          guestHeadMesh.setMatrixAt(i, guestDummy.matrix);

          if (g.strolling) {
            anyStrolling = true;
            guestDummy.position.set(gx, g.baseY + 0.015, gz);
            guestDummy.updateMatrix();
            guestShadowMesh.setMatrixAt(i, guestDummy.matrix);
          }
        }
        guestBodyMesh.instanceMatrix.needsUpdate = true;
        guestHeadMesh.instanceMatrix.needsUpdate = true;
        if (anyStrolling) {
          guestShadowMesh.instanceMatrix.needsUpdate = true;
        }
      }

      // Smoothly shift sky dome, sparkling lake, clouds & promenade lamps with lighting mode & weather/time-of-day status
      let targetTop = cTopAfternoon;
      let targetHor = cHorAfternoon;
      let targetBot = cBotAfternoon;
      let targetSunCol = cSunAfternoon;
      let targetSunStr = 0.28;
      let targetCloudCol = cCloudDay;
      let targetCloudEmissive = cCloudEmissiveDay;
      let targetCloudEmissiveInt = 0.22;
      let targetCloudOpacity = 0.9;

      let targetWShallow = cWaterShallowDay;
      let targetWDeep = cWaterDeepDay;
      let targetWSparkle = cWaterSparkleDay;
      let targetWFoam = cWaterFoamDay;
      let targetWSparkleStr = 1.35;
      let targetWWaveSpeed = 1.0;

      if (mode === 'fright_night') {
        targetTop = cTopFright;
        targetHor = cHorFright;
        targetBot = cBotFright;
        targetSunCol = cSunNight;
        targetSunStr = 0.05;
        targetCloudCol = cCloudNight;
        targetCloudEmissive = cCloudEmissiveNight;
        targetCloudEmissiveInt = 0.25;
        targetCloudOpacity = 0.58;
        targetWShallow = cWaterShallowNight;
        targetWDeep = cWaterDeepNight;
        targetWSparkle = cWaterSparkleFright;
        targetWFoam = cWaterFoamNight;
        targetWSparkleStr = 1.1;
      } else if (mode === 'graduate_day') {
        targetTop = cTopGrad;
        targetHor = cHorGrad;
        targetBot = cBotGrad;
        targetSunCol = cSunNight;
        targetSunStr = 0.08;
        targetCloudCol = cCloudNight;
        targetCloudEmissive = cCloudEmissiveNight;
        targetCloudEmissiveInt = 0.28;
        targetCloudOpacity = 0.6;
        targetWShallow = cWaterShallowNight;
        targetWDeep = cWaterDeepNight;
        targetWSparkle = cWaterSparkleGrad;
        targetWFoam = cWaterFoamNight;
        targetWSparkleStr = 1.45;
      } else if (mode === 'tycoon_rush') {
        targetTop = cTopTycoon;
        targetHor = cHorTycoon;
        targetBot = cBotTycoon;
        targetSunCol = cSunNight;
        targetSunStr = 0.1;
        targetCloudCol = cCloudNight;
        targetCloudEmissive = cCloudEmissiveNight;
        targetCloudEmissiveInt = 0.32;
        targetCloudOpacity = 0.62;
        targetWShallow = cWaterShallowNight;
        targetWDeep = cWaterDeepNight;
        targetWSparkle = cWaterSparkleNight;
        targetWFoam = cWaterFoamNight;
        targetWSparkleStr = 1.6;
        targetWWaveSpeed = 1.2;
      } else if (phys.parkStatus === 'sunset') {
        targetTop = cTopSunset;
        targetHor = cHorSunset;
        targetBot = cBotSunset;
        targetSunCol = cSunSunset;
        targetSunStr = 0.95;
        targetCloudCol = cCloudSunset;
        targetCloudEmissive = cCloudEmissiveSunset;
        targetCloudEmissiveInt = 0.45;
        targetCloudOpacity = 0.92;
        targetWShallow = cWaterShallowSunset;
        targetWDeep = cWaterDeepSunset;
        targetWSparkle = cWaterSparkleSunset;
        targetWFoam = cWaterFoamSunset;
        targetWSparkleStr = 1.65;
      } else if (phys.parkStatus === 'storm') {
        targetTop = cTopStorm;
        targetHor = cHorStorm;
        targetBot = cBotStorm;
        targetSunCol = cSunNight;
        targetSunStr = 0.0;
        targetCloudCol = cCloudStorm;
        targetCloudEmissive = cCloudEmissiveStorm;
        targetCloudEmissiveInt = 0.16 + phys.lightningFlash * 0.65;
        targetCloudOpacity = 0.95;
        targetWShallow = cWaterShallowStorm;
        targetWDeep = cWaterDeepStorm;
        targetWSparkle = cWaterSparkleStorm;
        targetWFoam = cWaterFoamStorm;
        targetWSparkleStr = 0.55 + phys.lightningFlash * 1.4;
        targetWWaveSpeed = 1.85;
      } else if (phys.parkStatus === 'open_late') {
        targetTop = cTopLate;
        targetHor = cHorLate;
        targetBot = cBotLate;
        targetSunCol = cSunNight;
        targetSunStr = 0.06;
        targetCloudCol = cCloudNight;
        targetCloudEmissive = cCloudEmissiveNight;
        targetCloudEmissiveInt = 0.26;
        targetCloudOpacity = 0.55;
        targetWShallow = cWaterShallowNight;
        targetWDeep = cWaterDeepNight;
        targetWSparkle = cWaterSparkleNight;
        targetWFoam = cWaterFoamNight;
        targetWSparkleStr = 1.35;
      }

      const k = Math.min(1, dt * 2.5);
      skyUniforms.topColor.value.lerp(targetTop, k);
      skyUniforms.horizonColor.value.lerp(targetHor, k);
      skyUniforms.bottomColor.value.lerp(targetBot, k);
      skyUniforms.sunColor.value.lerp(targetSunCol, k);
      skyUniforms.sunStrength.value = THREE.MathUtils.lerp(skyUniforms.sunStrength.value, targetSunStr, k);
      skyUniforms.time.value = time;

      // Sync animated sparkling lake/sea shader uniforms
      waterUniforms.uTime.value = time;
      waterUniforms.uShallowColor.value.lerp(targetWShallow, k);
      waterUniforms.uDeepColor.value.lerp(targetWDeep, k);
      waterUniforms.uHorizonColor.value.copy(skyUniforms.horizonColor.value);
      waterUniforms.uSparkleColor.value.lerp(targetWSparkle, k);
      waterUniforms.uFoamColor.value.lerp(targetWFoam, k);
      waterUniforms.uSparkleStrength.value = THREE.MathUtils.lerp(
        waterUniforms.uSparkleStrength.value,
        targetWSparkleStr,
        k
      );
      waterUniforms.uWaveSpeed.value = THREE.MathUtils.lerp(
        waterUniforms.uWaveSpeed.value,
        targetWWaveSpeed,
        k
      );

      cloudMat.color.lerp(targetCloudCol, k);
      cloudMat.emissive.lerp(targetCloudEmissive, k);
      cloudMat.emissiveIntensity = THREE.MathUtils.lerp(cloudMat.emissiveIntensity, targetCloudEmissiveInt, k);
      cloudMat.opacity = THREE.MathUtils.lerp(cloudMat.opacity, targetCloudOpacity, k);

      const lampTarget =
        mode === 'afternoon' && phys.parkStatus === 'normal'
          ? 0.85
          : mode === 'afternoon' && phys.parkStatus === 'sunset'
          ? 1.55
          : phys.parkStatus === 'open_late'
          ? 2.35
          : mode === 'fright_night'
          ? 2.0
          : 2.25;
      for (const lm of lampMats) {
        lm.emissiveIntensity = THREE.MathUtils.lerp(lm.emissiveIntensity, lampTarget, dt * 3);
      }

      // Multicolored Googie neon glow boost on Ferris wheel, arches & coasters during nighttime light show!
      const isNightLightShow =
        phys.parkStatus === 'open_late' ||
        mode === 'fright_night' ||
        mode === 'graduate_day' ||
        mode === 'tycoon_rush';
      const neonBase = isNightLightShow ? 2.15 : phys.parkStatus === 'sunset' ? 1.55 : 1.25;
      const neonPulseA = isNightLightShow ? Math.sin(time * 3.1) * 0.45 : 0;
      const neonPulseB = isNightLightShow ? Math.sin(time * 3.1 + 2.1) * 0.45 : 0;
      const neonPulseC = isNightLightShow ? Math.sin(time * 3.1 + 4.2) * 0.45 : 0;
      neonGoldMat.emissiveIntensity = THREE.MathUtils.lerp(neonGoldMat.emissiveIntensity, neonBase + neonPulseA, dt * 3);
      neonCoralMat.emissiveIntensity = THREE.MathUtils.lerp(neonCoralMat.emissiveIntensity, neonBase + neonPulseB, dt * 3);
      neonMintMat.emissiveIntensity = THREE.MathUtils.lerp(neonMintMat.emissiveIntensity, neonBase + neonPulseC, dt * 3);

      // Live diegetic updates on Mirage Funhouse, Phantom Crest Manor & Sky-Plunge Drop Tower signs
      if (phys.multiballCountdownActive) {
        const cdLabel = `LAUNCH IN ${phys.multiballCountdownNumber}...`;
        funhouseSign.update('MIRAGE FUNHOUSE', cdLabel, '#fde047');
        manorSign.update('PHANTOM CREST', cdLabel, '#c4b5fd');
      } else {
        if (phys.mode !== 'afternoon') {
          funhouseSign.update('MIRAGE FUNHOUSE', 'MULTIBALL ACTIVE!', '#fde047');
        } else if (phys.trapDoorOpen) {
          funhouseSign.update(
            'MIRAGE FUNHOUSE',
            `SHOOT LOCK ${phys.lockedBalls + 1}/${phys.locksRequired} (${Math.ceil(phys.lockWindowTimer)}s)!`,
            '#fde047'
          );
        } else if (phys.parkStatus === 'storm') {
          funhouseSign.update('MIRAGE FUNHOUSE', 'INDOOR 2X STORM!', '#38e8ff');
        } else if (phys.parkStatus === 'open_late') {
          funhouseSign.update('MIRAGE FUNHOUSE', 'OPEN LATE 2X!', '#ff5ec4');
        } else {
          funhouseSign.update(
            'MIRAGE FUNHOUSE',
            `LOCK ${phys.lockedBalls}/${phys.locksRequired} • QUALIFY ${phys.lockProgress}/${phys.lockGoal}`,
            '#38e8ff'
          );
        }

        const boarding = phys.getBoardingRideName();
        if (boarding === 'PHANTOM CREST MANOR') {
          manorSign.update('PHANTOM CREST', 'BOARDING QUEUE...', '#fde047');
        } else if (phys.mode === 'fright_night') {
          manorSign.update('PHANTOM CREST', 'FRIGHT NIGHT!', '#c4b5fd');
        } else if (phys.manorSeals === 2 && phys.mode === 'afternoon') {
          manorSign.update('PHANTOM CREST', '2/3 • 1 HIT TO MULTIBALL!', '#fde047');
        } else if (phys.parkStatus === 'storm') {
          manorSign.update('PHANTOM CREST', 'INDOOR 2X STORM!', '#38e8ff');
        } else if (phys.parkStatus === 'open_late') {
          manorSign.update('PHANTOM CREST', 'OPEN LATE 2X!', '#ff5ec4');
        } else {
          manorSign.update('PHANTOM CREST', `MANOR SEALS ${phys.manorSeals}/3`, '#a78bfa');
        }
      }

      if (phys.isRideClosed('dropTower')) {
        dropTowerSign.update('SKY-PLUNGE', 'STORM CLOSED', '#fbbf24');
      } else if (phys.dropTowerActive) {
        dropTowerSign.update('SKY-PLUNGE', phys.dropTowerProgress < 0.05 ? 'BOARDING LINE...' : 'DROPPING!', '#fde047');
      } else if (phys.parkStatus === 'open_late') {
        dropTowerSign.update('SKY-PLUNGE', 'OPEN LATE 2X!', '#ff5ec4');
      } else {
        dropTowerSign.update('SKY-PLUNGE', 'DROP TOWER', '#ff8a75');
      }
    },
  };
}
