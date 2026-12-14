import * as THREE from 'three';
import type { XRKit } from '../../xrkit/xrkit';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ATTRACTIONS, TABLE } from './tableConfig';
import { PinballPhysics } from './physics';
import { BurstStyle, CameraViewMode, IntroOverlayState, LightingMode } from './types';
import { buildThemeParkAndLabels, ParkEnvironmentHandle } from './parkEnvironment';
import { buildPlayfieldRides, PlayfieldRidesHandle } from './playfieldRides';

interface PooledParticle {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  kind: 'spark' | 'confetti' | 'drop';
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  gravity: number;
  drag: number;
  baseScale: number;
  life: number;
  maxLife: number;
}

interface PooledRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  maxOpacity: number;
}

interface FlipperVisual {
  pivot: THREE.Group;
  visual: THREE.Group;
  bladeMat: THREE.MeshStandardMaterial;
  rubberMat: THREE.MeshStandardMaterial;
  capMat: THREE.MeshStandardMaterial;
  baseRubberEmissive: THREE.Color;
  baseBladeEmissive: THREE.Color;
}

interface BumperVisual {
  group: THREE.Group;
  cap: THREE.Mesh;
  ring: THREE.Mesh;
  baseColor: THREE.Color;
}

interface BallVisual {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  shadowMesh: THREE.Mesh;
  shadowMat: THREE.MeshBasicMaterial;
  haloMesh: THREE.Mesh;
  haloMat: THREE.MeshBasicMaterial;
  trailMesh: THREE.Mesh;
  trailGeo: THREE.BufferGeometry;
  trailMat: THREE.MeshBasicMaterial;
  trailPositions: Float32Array;
}

export class PinballScene {
  public renderer: THREE.WebGLRenderer;
  public composer: EffectComposer;
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;
  public tableGroup: THREE.Group;

  private hemiLight: THREE.HemisphereLight;
  private dirLight: THREE.DirectionalLight;
  private modeLightLeft: THREE.PointLight;
  private modeLightRight: THREE.PointLight;
  private backglassLight: THREE.PointLight;

  private ballMeshes = new Map<number, BallVisual>();
  private flipperMeshes = new Map<string, FlipperVisual>();
  private bumperMeshes = new Map<string, BumperVisual>();
  private shopMeshes = new Map<string, { group: THREE.Group; ring: THREE.Mesh }>();
  private dropTargetMeshes = new Map<string, { itemGroup: THREE.Group; socketRing: THREE.Mesh }>();
  private evoLaneMeshes = new Map<
    string,
    { discMat: THREE.MeshStandardMaterial; ringMat: THREE.MeshStandardMaterial; beacon: THREE.Group }
  >();
  private evoBackglassMeshes: Array<{
    letter: 'E' | 'V' | 'O';
    tileMat: THREE.MeshStandardMaterial;
    frameMat: THREE.MeshStandardMaterial;
    color: number;
  }> = [];
  private dropTowerGondola!: THREE.Group;
  private dropTowerPadMat!: THREE.MeshStandardMaterial;
  private dropTowerRings: THREE.MeshStandardMaterial[] = [];
  private dropTowerFinial!: THREE.Group;

  private rampMaterials = new Map<string, THREE.MeshStandardMaterial>();
  private rampVisuals = new Map<
    string,
    {
      stuntGroup: THREE.Group;
      stuntMat: THREE.MeshStandardMaterial;
      stuntKind: 'loop' | 'corkscrew';
      tier1Group: THREE.Group;
      tier2Group: THREE.Group;
      tier3Group: THREE.Group;
      tier4Group: THREE.Group;
      tier4Cars: Array<{ mesh: THREE.Object3D; baseT: number }>;
    }
  >();
  private spinnerMeshes = new Map<string, THREE.Object3D>();
  private parkEnv!: ParkEnvironmentHandle;
  private playfieldRidesHandle!: PlayfieldRidesHandle;

  private batGroup!: THREE.Group;
  private trapDoorLeaf!: THREE.Mesh;
  private trapDoorGlow!: THREE.Mesh;
  private funhouseLockOrbs: THREE.MeshStandardMaterial[] = [];
  private funhouseArrows: THREE.MeshStandardMaterial[] = [];
  private funhouseBeacon!: THREE.Group;
  private manorSealOrbs: THREE.MeshStandardMaterial[] = [];
  private manorArrows: THREE.MeshStandardMaterial[] = [];
  private manorBeacon!: THREE.Group;
  private plungerRod!: THREE.Mesh;
  private slingshotLeftMat!: THREE.MeshStandardMaterial;
  private slingshotRightMat!: THREE.MeshStandardMaterial;
  private slingshotLeftMeshes: THREE.Mesh[] = [];
  private slingshotRightMeshes: THREE.Mesh[] = [];
  private readonly slingshotLeftBaseEmissive = new THREE.Color(0xff6b5b);
  private readonly slingshotRightBaseEmissive = new THREE.Color(0x2dd4bf);

  private carMesh: THREE.Object3D | null = null;
  private carHighwayCurve!: THREE.CatmullRomCurve3;
  private safariBoatMesh: THREE.Object3D | null = null;
  private safariRiverCurve!: THREE.CatmullRomCurve3;

  private bgArtMat!: THREE.MeshStandardMaterial;
  private riverMat!: THREE.MeshStandardMaterial;
  private marqueeStarbursts: THREE.Group[] = [];
  private ambientMotes!: THREE.Points;
  private stormRain!: THREE.Points;
  private starField!: THREE.Points;
  private cabinetNeonMintMat: THREE.MeshStandardMaterial | null = null;
  private cabinetNeonCoralMat: THREE.MeshStandardMaterial | null = null;
  private nightSweepLight!: THREE.PointLight;
  private nightLasers: Array<{
    pivot: THREE.Group;
    outerMat: THREE.MeshBasicMaterial;
    coreMat: THREE.MeshBasicMaterial;
    baseRotX: number;
    baseRotZ: number;
    sweepAmpX: number;
    sweepAmpZ: number;
    speedX: number;
    speedZ: number;
    phase: number;
    hueOffset: number;
  }> = [];
  private nightShowIntensity = 0;
  private particlePool: PooledParticle[] = [];
  private particlePoolCursor = 0;
  private ringPool: PooledRing[] = [];
  private ringPoolCursor = 0;
  private bloomPass!: UnrealBloomPass;
  private _cTmp = new THREE.Color();
  private _cMain = new THREE.Color();
  private _cEmissive = new THREE.Color();
  private _cTrail = new THREE.Color();
  private _cWhite = new THREE.Color(0xffffff);
  private _cGold = new THREE.Color(0xfde68a);
  private _targetCamPos = new THREE.Vector3();
  private _targetLook = new THREE.Vector3();
  private _shakeFwd = new THREE.Vector3();
  private _shakeRight = new THREE.Vector3();
  private _shakeUp = new THREE.Vector3();
  private _shakenLook = new THREE.Vector3();
  private _curvePt = new THREE.Vector3();
  private _curveLook = new THREE.Vector3();
  private _activeBallIds = new Set<number>();
  private sparkGeo = new THREE.OctahedronGeometry(0.11, 0);
  private confettiGeo = new THREE.BoxGeometry(0.2, 0.04, 0.2);
  private dropGeo = new THREE.SphereGeometry(0.13, 6, 5);
  private ringGeo = new THREE.RingGeometry(0.62, 1.0, 24);
  private ballGeo = new THREE.SphereGeometry(TABLE.ballRadius, 24, 18);
  private ballShadowGeo = new THREE.PlaneGeometry(TABLE.ballRadius * 3.1, TABLE.ballRadius * 3.1);
  private ballHaloGeo = new THREE.PlaneGeometry(TABLE.ballRadius * 2.85, TABLE.ballRadius * 2.85);
  private ballEnvMap: THREE.Texture;
  private ballShadowTex: THREE.CanvasTexture;
  private ballHaloTex: THREE.CanvasTexture;
  private ballTrailTex: THREE.CanvasTexture;
  private ballMat: THREE.MeshStandardMaterial;
  private readonly trailMaxPoints = 12;

  private shakeTrauma = 0;
  private shakeTime = 0;
  private shakeKickX = 0;
  private shakeKickY = 0;
  private cameraMode: CameraViewMode = 'full';
  private baseCamPos = new THREE.Vector3(0, 30.8, 19.0);
  private smoothCamPos = new THREE.Vector3(0, 30.8, 19.0);
  private baseCamLook = new THREE.Vector3(0, 0.35, -0.9);
  private currentCamLook = new THREE.Vector3(0, 0.35, -0.9);

  private introActive = false;
  private introElapsed = 0;
  private introWelcomeFired = false;
  private readonly introFlightDuration = 8.8;
  private readonly introWelcomeDuration = 1.45;
  private readonly introDuration = 10.25;
  private onIntroWelcomeBeat?: () => void;

  private targetSkyColor = new THREE.Color(0x2884d8);
  private currentSkyColor = new THREE.Color(0x2884d8);
  private time = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    private physics: PinballPhysics,
    onIntroWelcomeBeat?: () => void
  ) {
    this.onIntroWelcomeBeat = onIntroWelcomeBeat;
    const cappedDpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(cappedDpr);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.94;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = this.currentSkyColor.clone();
    this.scene.fog = new THREE.FogExp2(0x2884d8, 0.0052);

    this.camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.5, 180);
    this.smoothCamPos.copy(this.baseCamPos);
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.baseCamLook);

    // Post-processing pipeline (restrained half-resolution bloom so neon accents glow without washing out the playfield)
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(cappedDpr);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(window.innerWidth * 0.5)), Math.max(1, Math.floor(window.innerHeight * 0.5))),
      0.11, // strength
      0.30, // radius
      1.02  // threshold
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // Physical lights (radiant sunlit cerulean afternoon default, shifts dramatically to starlit night during multiball)
    this.hemiLight = new THREE.HemisphereLight(0xa5ebff, 0x1a688c, 1.55);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xfff5dc, 2.25);
    this.dirLight.position.set(12, 26, 14);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(512, 512);
    this.dirLight.shadow.camera.near = 4;
    this.dirLight.shadow.camera.far = 65;
    this.dirLight.shadow.camera.left = -16;
    this.dirLight.shadow.camera.right = 16;
    this.dirLight.shadow.camera.top = 18;
    this.dirLight.shadow.camera.bottom = -18;
    this.dirLight.shadow.bias = -0.0005;
    this.scene.add(this.dirLight);

    this.modeLightLeft = new THREE.PointLight(0xff7a66, 36, 30, 2);
    this.modeLightLeft.position.set(-7.0, 5.5, -5.0);
    this.scene.add(this.modeLightLeft);

    this.modeLightRight = new THREE.PointLight(0x2dd4bf, 38, 30, 2);
    this.modeLightRight.position.set(6.5, 5.5, -4.0);
    this.scene.add(this.modeLightRight);

    this.backglassLight = new THREE.PointLight(0xffe4a8, 42, 34, 2);
    this.backglassLight.position.set(0, 9.5, -11.0);
    this.scene.add(this.backglassLight);

    // Crisp reflective silver/chrome pinball finish with studio reflection map and clean specular contrast
    this.ballEnvMap = this.createChromeEnvMap();
    this.ballShadowTex = this.createBallShadowTexture();
    this.ballHaloTex = this.createBallHaloTexture();
    this.ballTrailTex = this.createCometTrailTexture();
    this.ballMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      metalness: 0.88,
      roughness: 0.12,
      envMap: this.ballEnvMap,
      envMapIntensity: 1.22,
      emissive: 0x94a3b8,
      emissiveIntensity: 0.06,
    });

    this.tableGroup = new THREE.Group();
    this.tableGroup.rotation.x = TABLE.slopeAngle;
    this.scene.add(this.tableGroup);

    this.buildPlayfieldAndCabinet();
    this.buildBackglassAndSkyway();
    this.buildSafariRiverAndGardens();
    this.buildWallsAndSlingshots();
    this.buildFlippers();
    this.buildBumpers();
    this.buildDropTargets();
    this.buildEvoRolloversAndDropTower();
    this.buildCoasterRamps();
    this.buildAttractionsAndSpinners();
    this.playfieldRidesHandle = buildPlayfieldRides(this.tableGroup, this.physics);
    this.parkEnv = buildThemeParkAndLabels(this.scene, this.tableGroup, this.physics);
    this.buildStarfield();
    this.buildAmbientMotes();
    this.buildStormRain();
    this.buildNightLightShow();
    this.loadGlbModels();

    this.resize(window.innerWidth, window.innerHeight);
  }

  private createChromeEnvMap(): THREE.Texture {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x94a3b8);

    const disposables: Array<{ dispose(): void }> = [];
    const addPanel = (
      w: number,
      h: number,
      color: number,
      pos: [number, number, number],
      look: [number, number, number] = [0, 0, 0]
    ) => {
      const geo = new THREE.PlaneGeometry(w, h);
      const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(pos[0], pos[1], pos[2]);
      mesh.lookAt(look[0], look[1], look[2]);
      envScene.add(mesh);
      disposables.push(geo, mat);
    };

    // High-contrast studio softboxes for crisp metallic silver-chrome reflections without washout
    addPanel(14, 14, 0xf8fafc, [0, 10, 0]);        // Crisp overhead skylight
    addPanel(12, 6, 0xfff7ed, [8, 6, 8]);          // Subtle sunlit key reflector
    addPanel(10, 5, 0xe2e8f0, [-9, 5, 6]);         // Cool fill reflector
    addPanel(12, 4, 0xcbd5e1, [0, 4, -10]);        // Backglass rim reflector
    addPanel(24, 24, 0x334155, [0, -10, 0]);       // Dark steel horizon floor for crisp metallic contrast

    const rt = pmrem.fromScene(envScene, 0.02);
    for (const d of disposables) d.dispose();
    pmrem.dispose();
    return rt.texture;
  }

  private createBallShadowTexture(): THREE.CanvasTexture {
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    g.addColorStop(0.0, 'rgba(6, 12, 26, 0.72)');
    g.addColorStop(0.42, 'rgba(6, 14, 30, 0.42)');
    g.addColorStop(0.75, 'rgba(8, 18, 36, 0.14)');
    g.addColorStop(1.0, 'rgba(8, 18, 36, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createBallHaloTexture(): THREE.CanvasTexture {
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    g.addColorStop(0.56, 'rgba(255, 255, 255, 0.0)');
    g.addColorStop(0.68, 'rgba(255, 255, 255, 0.62)');
    g.addColorStop(0.78, 'rgba(255, 255, 255, 0.22)');
    g.addColorStop(0.92, 'rgba(255, 255, 255, 0.0)');
    g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createCometTrailTexture(): THREE.CanvasTexture {
    const w = 64;
    const h = 32;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      const v = (y + 0.5) / h;
      const cross = 1 - Math.abs(v - 0.5) * 2; // 1 at center, 0 at edges
      const crossSoft = Math.pow(Math.max(0, cross), 1.65);
      const core = Math.pow(Math.max(0, cross), 4.0);
      for (let x = 0; x < w; x++) {
        const u = x / (w - 1); // 0 at ball head, 1 at tail tip
        const along = Math.pow(1 - u, 1.85);
        const alpha = Math.min(1, along * crossSoft * 0.72);
        const idx = (y * w + x) * 4;
        const mixWhite = Math.min(1, 0.35 + core * 0.45);
        img.data[idx] = Math.round(255 * mixWhite + 220 * (1 - mixWhite));
        img.data[idx + 1] = Math.round(255 * mixWhite + 225 * (1 - mixWhite));
        img.data[idx + 2] = Math.round(255 * mixWhite + 235 * (1 - mixWhite));
        img.data[idx + 3] = Math.round(alpha * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }

  public getCameraMode(): CameraViewMode {
    return this.cameraMode;
  }

  public setCameraMode(mode: CameraViewMode): CameraViewMode {
    this.cameraMode = mode;
    return this.cameraMode;
  }

  public cycleCameraMode(): CameraViewMode {
    const order: CameraViewMode[] = ['full', 'action', 'arcade', 'topdown'];
    const idx = order.indexOf(this.cameraMode);
    this.cameraMode = order[(idx + 1) % order.length];
    return this.cameraMode;
  }

  public startIntro(): void {
    this.introActive = true;
    this.introElapsed = 0;
    this.introWelcomeFired = false;
    this.camera.position.set(-14.5, 22.0, 24.5);
    this.currentCamLook.set(-1.0, 1.8, -5.0);
    this.camera.lookAt(this.currentCamLook);
  }

  public skipIntro(): void {
    this.introActive = false;
    this.introElapsed = this.introDuration;
    this.introWelcomeFired = true;
  }

  public isIntroActive(): boolean {
    return this.introActive;
  }

  public getIntroOverlayState(): IntroOverlayState {
    const isWelcomeBeat = this.introActive && this.introElapsed >= this.introFlightDuration;
    const steps = [
      {
        title: 'EVOLAND PARK',
        subtitle: 'A sunlit 3D theme park pinball adventure — 4 flippers, 18 rides, and 2 epic Multiball modes!',
        accentColor: '#5eead4',
      },
      {
        title: 'MULTIBALL 1: GRADUATE DAY',
        subtitle: 'Hit Ramps, Rides, or Shops to open Mirage Funhouse — follow the gold beacon & lock 3 balls for 3X Multiball!',
        accentColor: '#fcd34d',
      },
      {
        title: 'MULTIBALL 2: FRIGHT NIGHT',
        subtitle: 'Shoot past the Bat into Phantom Crest Manor 3 times to break all 3 violet seals for Fright Night Multiball!',
        accentColor: '#c4b5fd',
      },
      {
        title: 'SKILL SHOT & E-V-O BACKGLASS',
        subtitle: 'Release in Gold/Green for +10K Skill Shot & light E-V-O in the back to ignite the backglass!',
        accentColor: '#ff8a75',
      },
    ];
    const progress = THREE.MathUtils.clamp(this.introElapsed / this.introDuration, 0, 1);
    const flightProgress = THREE.MathUtils.clamp(this.introElapsed / this.introFlightDuration, 0, 1);
    const stepIndex = Math.min(steps.length - 1, Math.floor(flightProgress * steps.length));
    const cur = isWelcomeBeat
      ? {
          title: 'WELCOME TO EVOLAND!',
          subtitle: 'PULL PLUNGER FOR SKILL SHOT • LOCK 3 AT FUNHOUSE OR HIT MANOR 3X FOR MULTIBALL!',
          accentColor: '#fde047',
        }
      : steps[stepIndex];
    return {
      active: this.introActive,
      isWelcomeBeat,
      stepIndex,
      totalSteps: steps.length,
      title: cur.title,
      subtitle: cur.subtitle,
      accentColor: cur.accentColor,
      progress,
    };
  }

  public addShake(amount: number): void {
    const boost = Math.max(0, amount);
    this.shakeTrauma = Math.min(1.0, this.shakeTrauma + boost);
    const angle = Math.random() * Math.PI * 2;
    const kick = Math.min(0.65, boost * 0.85);
    this.shakeKickX = THREE.MathUtils.clamp(this.shakeKickX + Math.cos(angle) * kick, -0.8, 0.8);
    this.shakeKickY = THREE.MathUtils.clamp(this.shakeKickY + Math.sin(angle) * kick * 0.75, -0.65, 0.65);
  }

  private ensureParticlePool(): void {
    if (this.particlePool.length === 0) {
      const POOL_SIZE = 156;
      for (let i = 0; i < POOL_SIZE; i++) {
        const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const mesh = new THREE.Mesh(this.sparkGeo, mat);
        mesh.visible = false;
        this.tableGroup.add(mesh);
        this.particlePool.push({
          mesh,
          mat,
          active: false,
          kind: 'spark',
          vx: 0,
          vy: 0,
          vz: 0,
          rx: 0,
          ry: 0,
          rz: 0,
          gravity: 9.8,
          drag: 0,
          baseScale: 1,
          life: 0,
          maxLife: 1,
        });
      }
    }

    if (this.ringPool.length === 0) {
      const RING_POOL_SIZE = 24;
      for (let i = 0; i < RING_POOL_SIZE; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: 0x38e8ff,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(this.ringGeo, mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.visible = false;
        this.tableGroup.add(mesh);
        this.ringPool.push({
          mesh,
          mat,
          active: false,
          life: 0,
          maxLife: 0.35,
          startScale: 0.3,
          endScale: 2.0,
          maxOpacity: 0.8,
        });
      }
    }
  }

  private allocParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    color: number,
    life: number,
    scale = 1.0,
    kind: 'spark' | 'confetti' | 'drop' = 'spark'
  ): void {
    this.ensureParticlePool();
    const p = this.particlePool[this.particlePoolCursor];
    this.particlePoolCursor = (this.particlePoolCursor + 1) % this.particlePool.length;
    p.active = true;
    p.kind = kind;
    p.mesh.geometry = kind === 'confetti' ? this.confettiGeo : kind === 'drop' ? this.dropGeo : this.sparkGeo;
    p.mat.color.setHex(color);
    p.mesh.position.set(x, y, z);
    p.mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    p.baseScale = scale;
    if (kind === 'spark') {
      p.mesh.scale.set(scale * 0.65, scale * 1.9, scale * 0.65);
      p.gravity = 11.5;
      p.drag = 1.8;
      p.rx = (Math.random() - 0.5) * 14;
      p.ry = (Math.random() - 0.5) * 14;
      p.rz = (Math.random() - 0.5) * 14;
    } else if (kind === 'confetti') {
      p.mesh.scale.set(scale * 1.15, scale, scale * 0.85);
      p.gravity = 5.4;
      p.drag = 2.6;
      p.rx = (Math.random() - 0.5) * 16;
      p.ry = (Math.random() - 0.5) * 12;
      p.rz = (Math.random() - 0.5) * 16;
    } else {
      p.mesh.scale.setScalar(scale);
      p.gravity = 12.2;
      p.drag = 0.8;
      p.rx = 0;
      p.ry = 0;
      p.rz = 0;
    }
    p.mesh.visible = true;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = life;
    p.maxLife = life;
  }

  private spawnShockwaveRing(
    x: number,
    y: number,
    z: number,
    color: number,
    startScale: number,
    endScale: number,
    duration = 0.32,
    maxOpacity = 0.82
  ): void {
    this.ensureParticlePool();
    const r = this.ringPool[this.ringPoolCursor];
    this.ringPoolCursor = (this.ringPoolCursor + 1) % this.ringPool.length;
    r.active = true;
    r.life = duration;
    r.maxLife = duration;
    r.startScale = startScale;
    r.endScale = endScale;
    r.maxOpacity = maxOpacity;
    r.mat.color.setHex(color);
    r.mat.opacity = maxOpacity;
    r.mesh.position.set(x, Math.max(0.08, y), z);
    r.mesh.scale.setScalar(startScale);
    r.mesh.visible = true;
  }

  public spawnFlipperImpact(x: number, z: number, intensity: number, activeSwing: boolean): void {
    const count = activeSwing ? Math.round(5 + intensity * 6) : Math.round(3 + intensity * 3);
    const baseColor = activeSwing ? 0x5eead4 : 0x38e8ff;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (activeSwing ? 3.2 : 1.8) + Math.random() * (4.8 * intensity);
      this.allocParticle(
        x,
        0.42,
        z,
        Math.cos(ang) * spd,
        2.4 + Math.random() * 3.8 * intensity,
        Math.sin(ang) * spd,
        i % 3 === 0 ? 0xfde68a : baseColor,
        0.24 + Math.random() * 0.18,
        0.78 + intensity * 0.35,
        'spark'
      );
    }
    this.spawnShockwaveRing(
      x,
      0.16,
      z,
      activeSwing ? 0x5eead4 : 0x7dd3fc,
      0.22,
      0.75 + intensity * 0.65,
      0.22,
      0.45 + intensity * 0.32
    );
  }

  public spawnBurst(
    x: number,
    y: number,
    z: number,
    color: number,
    count = 12,
    style: BurstStyle = 'spark'
  ): void {
    const googiePalette = [color, 0x38e8ff, 0x2dd4bf, 0xff6b5b, 0xfde047, 0xfffbeb];

    if (style === 'jackpot') {
      const capped = Math.min(count, 22);
      for (let i = 0; i < capped; i++) {
        const ang = (i / capped) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const spd = 2.6 + Math.random() * 6.8;
        const isConfetti = i % 2 === 0;
        const pCol = googiePalette[i % googiePalette.length];
        this.allocParticle(
          x,
          y,
          z,
          Math.cos(ang) * spd,
          4.4 + Math.random() * 6.0,
          Math.sin(ang) * spd,
          pCol,
          isConfetti ? 0.72 + Math.random() * 0.42 : 0.45 + Math.random() * 0.28,
          isConfetti ? 1.25 : 1.1,
          isConfetti ? 'confetti' : 'spark'
        );
      }
      this.spawnShockwaveRing(x, Math.min(y, 0.35), z, color, 0.35, 2.85, 0.44, 0.88);
      this.spawnShockwaveRing(x, Math.min(y + 0.06, 0.42), z, 0xfde68a, 0.2, 2.05, 0.32, 0.78);
      return;
    }

    if (style === 'confetti') {
      const capped = Math.min(count, 18);
      for (let i = 0; i < capped; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 2.0 + Math.random() * 5.6;
        const isConfetti = i % 3 !== 0;
        const pCol = i % 3 === 0 ? 0xfde68a : i % 4 === 0 ? 0x38e8ff : color;
        this.allocParticle(
          x,
          y,
          z,
          Math.cos(ang) * spd,
          3.8 + Math.random() * 5.2,
          Math.sin(ang) * spd,
          pCol,
          isConfetti ? 0.62 + Math.random() * 0.38 : 0.42 + Math.random() * 0.25,
          isConfetti ? 1.1 : 0.95,
          isConfetti ? 'confetti' : 'spark'
        );
      }
      this.spawnShockwaveRing(x, Math.min(y, 0.32), z, color, 0.28, 1.85, 0.34, 0.74);
      return;
    }

    if (style === 'splash') {
      const capped = Math.min(count, 16);
      for (let i = 0; i < capped; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.6 + Math.random() * 4.8;
        this.allocParticle(
          x,
          y,
          z,
          Math.cos(ang) * spd,
          3.4 + Math.random() * 4.4,
          Math.sin(ang) * spd,
          i % 3 === 0 ? 0xe0f2fe : i % 2 === 0 ? 0x38e8ff : color,
          0.42 + Math.random() * 0.3,
          0.95,
          'drop'
        );
      }
      if (count >= 6) {
        this.spawnShockwaveRing(x, Math.min(y, 0.25), z, 0x38e8ff, 0.3, 1.9, 0.38, 0.72);
      }
      return;
    }

    // Default crisp 'spark' burst (bumpers, slingshots, general impacts)
    const capped = Math.min(count, 16);
    for (let i = 0; i < capped; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.6 + Math.random() * 6.8;
      this.allocParticle(
        x,
        y,
        z,
        Math.cos(ang) * spd,
        3.4 + Math.random() * 5.0,
        Math.sin(ang) * spd,
        i % 4 === 0 ? 0xfffbeb : i % 3 === 0 ? 0xfde68a : color,
        0.38 + Math.random() * 0.28,
        0.95 + Math.random() * 0.25,
        'spark'
      );
    }
    if (count >= 10) {
      this.spawnShockwaveRing(x, Math.min(y, 0.35), z, color, 0.32, 1.75, 0.28, 0.75);
    }
  }

  public spawnFirework(): void {
    // Alternate between flanking park sky bursts (clearly visible in full table view) and high backglass bursts
    const lanePick = Math.random();
    let fx: number;
    let fy: number;
    let fz: number;
    if (lanePick < 0.36) {
      // Left park flank burst above Googie arches & Ferris wheel
      fx = -10.5 - Math.random() * 6.5;
      fy = 4.6 + Math.random() * 4.2;
      fz = -10.5 + Math.random() * 8.0;
    } else if (lanePick < 0.72) {
      // Right park flank burst above Googie arches & Coaster
      fx = 10.5 + Math.random() * 6.5;
      fy = 4.6 + Math.random() * 4.2;
      fz = -10.5 + Math.random() * 8.0;
    } else {
      // High celebratory burst right over the backglass & upper arch
      fx = (Math.random() - 0.5) * 14.0;
      fy = 6.2 + Math.random() * 4.2;
      fz = -11.5 - Math.random() * 2.5;
    }
    const palette = [0x00f5ff, 0xff2fd4, 0xfde047, 0x2dd4bf, 0xff6b5b, 0xa855f7, 0xf472b6, 0x38e8ff];
    const idx1 = Math.floor(Math.random() * palette.length);
    const col = palette[idx1];
    const col2 = palette[(idx1 + 2 + Math.floor(Math.random() * 3)) % palette.length];
    const col3 = palette[(idx1 + 4) % palette.length];

    // Outer chrysanthemum starburst ring
    for (let i = 0; i < 24; i++) {
      const theta = (i / 24) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
      const phi = Math.acos(2 * Math.random() - 1);
      const spd = 5.4 + Math.random() * 6.8;
      this.allocParticle(
        fx,
        fy,
        fz,
        Math.sin(phi) * Math.cos(theta) * spd,
        Math.cos(phi) * spd + 2.0,
        Math.sin(phi) * Math.sin(theta) * spd,
        i % 3 === 0 ? col2 : col,
        0.95 + Math.random() * 0.55,
        1.75,
        i % 2 === 0 ? 'confetti' : 'spark'
      );
    }

    // Inner contrasting glittering core burst
    for (let i = 0; i < 10; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const spd = 2.2 + Math.random() * 3.0;
      this.allocParticle(
        fx,
        fy,
        fz,
        Math.sin(phi) * Math.cos(theta) * spd,
        Math.cos(phi) * spd + 1.2,
        Math.sin(phi) * Math.sin(theta) * spd,
        i % 2 === 0 ? 0xffffff : col3,
        0.65 + Math.random() * 0.35,
        1.35,
        'spark'
      );
    }

    // Luminous sky flash ring at burst center
    this.spawnShockwaveRing(fx, fy, fz, col, 0.5, 4.4, 0.55, 0.92);
  }

  private buildPlayfieldAndCabinet(): void {
    const texLoader = new THREE.TextureLoader();
    const playfieldTex = texLoader.load('assets/textures/playfield_art.png');
    playfieldTex.colorSpace = THREE.SRGBColorSpace;
    playfieldTex.anisotropy = 8;

    // Main wide-body playfield floor
    const floorGeo = new THREE.BoxGeometry(TABLE.width, 0.5, TABLE.length);
    const floorMat = new THREE.MeshStandardMaterial({
      map: playfieldTex,
      roughness: 0.28,
      metalness: 0.12,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.set(0, -0.25, 0);
    floor.receiveShadow = true;
    this.tableGroup.add(floor);

    // Sleek Roller-Coaster-Car Cabinet: Sunlit Cerulean metallic body + Polished Chrome trim, rails, nose & rivets
    const cabMat = new THREE.MeshStandardMaterial({
      color: 0x145ea8,
      metalness: 0.54,
      roughness: 0.22,
    });
    const cabDeepMat = new THREE.MeshStandardMaterial({
      color: 0x0e4482,
      metalness: 0.58,
      roughness: 0.24,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xf8fbff,
      emissive: 0xcbdff6,
      emissiveIntensity: 0.34,
      metalness: 0.74,
      roughness: 0.14,
    });
    const mintNeonMat = new THREE.MeshStandardMaterial({
      color: 0x5eead4,
      emissive: 0x2dd4bf,
      emissiveIntensity: 1.75,
      roughness: 0.2,
    });
    const coralNeonMat = new THREE.MeshStandardMaterial({
      color: 0xff8a75,
      emissive: 0xff6b5b,
      emissiveIntensity: 1.75,
      roughness: 0.2,
    });
    this.cabinetNeonMintMat = mintNeonMat;
    this.cabinetNeonCoralMat = coralNeonMat;
    const headlightMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfde68a,
      emissiveIntensity: 2.2,
      roughness: 0.12,
    });

    const sideDecalTex = texLoader.load('assets/textures/googie_side_decal.jpg');
    sideDecalTex.colorSpace = THREE.SRGBColorSpace;
    sideDecalTex.anisotropy = 8;
    const sideDecalMat = new THREE.MeshStandardMaterial({
      map: sideDecalTex,
      roughness: 0.24,
      metalness: 0.18,
    });

    const rivetGeo = new THREE.SphereGeometry(0.065, 8, 6);

    // Left & Right Roller-Coaster-Car outer cabinet side rails with chrome grab-rails, rivets & 2D Googie decals
    for (const side of [-1, 1]) {
      const railX = side * (TABLE.halfW + 0.42);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.85, TABLE.length + 1.3), cabMat);
      rail.position.set(railX, 0.42, 0);
      rail.castShadow = true;
      rail.receiveShadow = true;
      this.tableGroup.add(rail);

      // Polished chrome upper sill molding & tubular coaster-car side grab rail
      const chromeSill = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, TABLE.length + 1.45), chromeMat);
      chromeSill.position.set(railX, 1.38, 0);
      this.tableGroup.add(chromeSill);

      const grabRail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.075, TABLE.length + 0.9, 12),
        chromeMat
      );
      grabRail.rotation.x = Math.PI / 2;
      grabRail.position.set(side * (TABLE.halfW + 0.78), 1.56, 0);
      this.tableGroup.add(grabRail);

      // Lower chrome side rub-strip (classic 1950s coaster car bumper rail)
      const lowerChromeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, TABLE.length + 1.5), chromeMat);
      lowerChromeStrip.position.set(side * (TABLE.halfW + 0.86), -0.18, 0);
      this.tableGroup.add(lowerChromeStrip);

      // Chrome grab-rail stanchions + gleaming rivets along top chrome rail
      const rivetCount = 11;
      for (let i = 0; i < rivetCount; i++) {
        const rz = -TABLE.halfL + 0.5 + (i / (rivetCount - 1)) * (TABLE.length - 1.0);
        const rivet = new THREE.Mesh(rivetGeo, chromeMat);
        rivet.position.set(side * (TABLE.halfW + 0.56), 1.46, rz);
        this.tableGroup.add(rivet);

        if (i % 2 === 0) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.18, 8), chromeMat);
          post.position.set(side * (TABLE.halfW + 0.78), 1.46, rz);
          this.tableGroup.add(post);
        }
      }

      // Crisp 2D Googie starbursts & boomerangs decal mounted on the outer vertical cabinet flank
      const outerDecal = new THREE.Mesh(new THREE.PlaneGeometry(TABLE.length - 1.4, 1.28), sideDecalMat);
      outerDecal.position.set(side * (TABLE.halfW + 0.855), 0.55, 0);
      outerDecal.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      this.tableGroup.add(outerDecal);

      // Crisp 2D Googie decal inlay strip along the top-outer chrome-framed deck flank
      const topDecal = new THREE.Mesh(new THREE.PlaneGeometry(0.42, TABLE.length - 2.2), sideDecalMat);
      topDecal.rotation.x = -Math.PI / 2;
      topDecal.position.set(side * (TABLE.halfW + 0.36), 1.455, 0);
      this.tableGroup.add(topDecal);

      // Warm 1950s Googie neon accent tubes tucked cleanly along the inner playfield lip
      const neonTop = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.11, TABLE.length + 0.35),
        side < 0 ? coralNeonMat : mintNeonMat
      );
      neonTop.position.set(side * (TABLE.halfW + 0.03), 1.33, 0);
      this.tableGroup.add(neonTop);

      const neonInner = new THREE.Mesh(
        new THREE.BoxGeometry(0.075, 0.075, TABLE.length - 0.6),
        side < 0 ? mintNeonMat : coralNeonMat
      );
      neonInner.position.set(side * (TABLE.halfW + 0.14), 1.12, 0);
      this.tableGroup.add(neonInner);
    }

    // Streamlined Roller-Coaster-Car Front Nose Apron with polished chrome bumper, headlights & rivets
    const frontApron = new THREE.Mesh(new THREE.BoxGeometry(TABLE.width + 1.68, 1.72, 1.05), cabMat);
    frontApron.position.set(0, 0.36, TABLE.halfL + 0.52);
    frontApron.castShadow = true;
    this.tableGroup.add(frontApron);

    // Chrome lockdown bar across front top edge
    const lockBar = new THREE.Mesh(new THREE.BoxGeometry(TABLE.width + 1.82, 0.18, 0.55), chromeMat);
    lockBar.position.set(0, 1.32, TABLE.halfL + 0.56);
    this.tableGroup.add(lockBar);

    // Sculpted chrome roller-coaster-car front bumper bar & corner bumper guards
    const frontBumper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, TABLE.width + 1.5, 14),
      chromeMat
    );
    frontBumper.rotation.z = Math.PI / 2;
    frontBumper.position.set(0, 0.42, TABLE.halfL + 1.14);
    this.tableGroup.add(frontBumper);

    const noseHood = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.38, 0.46), cabDeepMat);
    noseHood.position.set(0, 0.92, TABLE.halfL + 1.08);
    this.tableGroup.add(noseHood);

    // Chrome V-crest hood ornament & front grille trim
    const crestCenter = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), chromeMat);
    crestCenter.scale.set(2.2, 0.6, 0.9);
    crestCenter.position.set(0, 1.16, TABLE.halfL + 1.14);
    this.tableGroup.add(crestCenter);

    for (const side of [-1, 1]) {
      // Corner chrome bumper bullets
      const cornerCap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), chromeMat);
      cornerCap.position.set(side * (TABLE.halfW + 0.84), 0.42, TABLE.halfL + 1.12);
      this.tableGroup.add(cornerCap);

      // Dual retro coaster-car chrome headlights
      const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.22, 16), chromeMat);
      bezel.rotation.x = Math.PI / 2;
      bezel.position.set(side * 4.4, 0.88, TABLE.halfL + 1.08);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 16), headlightMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(side * 4.4, 0.88, TABLE.halfL + 1.18);
      this.tableGroup.add(bezel, lens);

      // Chrome nose chevrons flanking the crest
      const fin = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.1, 0.12), chromeMat);
      fin.position.set(side * 1.45, 0.92, TABLE.halfL + 1.3);
      fin.rotation.z = side * -0.1;
      this.tableGroup.add(fin);
    }

    // Front lockdown bar chrome rivets
    for (let i = -3; i <= 3; i++) {
      const rv = new THREE.Mesh(rivetGeo, chromeMat);
      rv.position.set(i * 2.25, 1.43, TABLE.halfL + 0.56);
      this.tableGroup.add(rv);
    }

    // Rear chrome-trimmed headboard wall
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(TABLE.width + 1.68, 2.25, 0.85), cabMat);
    backWall.position.set(0, 0.62, -TABLE.halfL - 0.42);
    this.tableGroup.add(backWall);

    const backChromeCap = new THREE.Mesh(new THREE.BoxGeometry(TABLE.width + 1.76, 0.16, 0.92), chromeMat);
    backChromeCap.position.set(0, 1.78, -TABLE.halfL - 0.42);
    this.tableGroup.add(backChromeCap);

    // Chrome plunger rod on bottom-right
    const plungerMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      metalness: 0.92,
      roughness: 0.12,
    });
    this.plungerRod = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 2.8, 12), plungerMat);
    this.plungerRod.rotation.x = Math.PI / 2;
    this.plungerRod.position.set(TABLE.plungerX, 0.34, TABLE.plungerRestZ + 1.8);
    this.tableGroup.add(this.plungerRod);
  }

  private buildBackglassAndSkyway(): void {
    const texLoader = new THREE.TextureLoader();
    const bgTex = texLoader.load('assets/textures/backglass_art.png');
    bgTex.colorSpace = THREE.SRGBColorSpace;

    // Towering wide-body Googie Backbox & illuminated Backglass artwork
    const bgFrame = new THREE.Mesh(
      new THREE.BoxGeometry(TABLE.width + 2.4, 11.4, 1.0),
      new THREE.MeshStandardMaterial({ color: 0x104788, metalness: 0.45, roughness: 0.32 })
    );
    bgFrame.position.set(0, 6.2, -TABLE.halfL - 1.2);
    this.tableGroup.add(bgFrame);

    this.bgArtMat = new THREE.MeshStandardMaterial({
      map: bgTex,
      emissiveMap: bgTex,
      color: new THREE.Color(0xffffff),
      emissive: new THREE.Color(0xc8f0ff),
      emissiveIntensity: 0.42,
      roughness: 0.25,
      fog: false,
    });
    const bgArt = new THREE.Mesh(new THREE.PlaneGeometry(TABLE.width + 1.4, 9.8), this.bgArtMat);
    bgArt.position.set(0, 6.3, -TABLE.halfL - 0.66);
    this.tableGroup.add(bgArt);

    // Layered 1950s Googie neon marquee bars (warm gold + coral + mint-cyan) along top of backbox
    const goldMarqueeMat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0xfbbf24,
      emissiveIntensity: 2.1,
    });
    const coralMarqueeMat = new THREE.MeshStandardMaterial({
      color: 0xff8a75,
      emissive: 0xff6b5b,
      emissiveIntensity: 2.0,
    });
    const mintMarqueeMat = new THREE.MeshStandardMaterial({
      color: 0x5eead4,
      emissive: 0x2dd4bf,
      emissiveIntensity: 2.0,
    });

    const topNeon = new THREE.Mesh(new THREE.BoxGeometry(TABLE.width + 2.2, 0.2, 0.2), goldMarqueeMat);
    topNeon.position.set(0, 11.82, -TABLE.halfL - 0.68);
    this.tableGroup.add(topNeon);

    const subNeon = new THREE.Mesh(new THREE.BoxGeometry(TABLE.width + 1.4, 0.12, 0.14), coralMarqueeMat);
    subNeon.position.set(0, 11.45, -TABLE.halfL - 0.65);
    this.tableGroup.add(subNeon);

    // Whimsical 3D Googie atomic starburst finials crowning the marquee corners
    const starPositions: Array<{ x: number; y: number; mat: THREE.MeshStandardMaterial }> = [
      { x: -(TABLE.halfW + 0.9), y: 12.15, mat: coralMarqueeMat },
      { x: 0, y: 12.35, mat: goldMarqueeMat },
      { x: TABLE.halfW + 0.9, y: 12.15, mat: mintMarqueeMat },
    ];
    for (const sp of starPositions) {
      const star = new THREE.Group();
      star.position.set(sp.x, sp.y, -TABLE.halfL - 0.65);
      for (let i = 0; i < 4; i++) {
        const ray = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 0.1), sp.mat);
        ray.rotation.z = (i * Math.PI) / 4;
        star.add(ray);
      }
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), goldMarqueeMat);
      star.add(core);
      this.tableGroup.add(star);
      this.marqueeStarbursts.push(star);
    }

    // Prominent Googie-style glowing E-V-O Neon Sign mounted on the lower-center backglass
    // (clearly visible in full-table, action, and arcade cameras right behind the E-V-O rollover lanes!)
    const evoSignGroup = new THREE.Group();
    evoSignGroup.position.set(-1.1, 3.15, -TABLE.halfL - 0.54);

    const evoBacking = new THREE.Mesh(
      new THREE.BoxGeometry(6.4, 1.88, 0.16),
      new THREE.MeshStandardMaterial({
        color: 0x07234d,
        metalness: 0.5,
        roughness: 0.3,
        emissive: 0x09356e,
        emissiveIntensity: 0.38,
      })
    );
    evoSignGroup.add(evoBacking);

    const evoTrimTop = new THREE.Mesh(new THREE.BoxGeometry(6.65, 0.1, 0.22), mintMarqueeMat);
    evoTrimTop.position.set(0, 0.96, 0.04);
    const evoTrimBot = new THREE.Mesh(new THREE.BoxGeometry(6.65, 0.1, 0.22), coralMarqueeMat);
    evoTrimBot.position.set(0, -0.96, 0.04);
    evoSignGroup.add(evoTrimTop, evoTrimBot);

    const evoSpecs: Array<{ letter: 'E' | 'V' | 'O'; x: number; hex: string; color: number }> = [
      { letter: 'E', x: -1.9, hex: '#5eead4', color: 0x5eead4 },
      { letter: 'V', x: 0.0, hex: '#fde047', color: 0xfde047 },
      { letter: 'O', x: 1.9, hex: '#ff8a75', color: 0xff8a75 },
    ];
    for (const es of evoSpecs) {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#061a3c';
      ctx.fillRect(0, 0, 256, 256);

      // Googie inner neon outline border
      ctx.strokeStyle = es.hex;
      ctx.lineWidth = 10;
      ctx.strokeRect(14, 14, 228, 228);

      // Bold illuminated Googie letter
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 176px "Audiowide", "ChakraPetch", sans-serif';
      ctx.shadowColor = es.hex;
      ctx.shadowBlur = 24;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(es.letter, 128, 134);
      ctx.lineWidth = 5;
      ctx.strokeStyle = es.hex;
      ctx.strokeText(es.letter, 128, 134);

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;

      const tileMat = new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        color: new THREE.Color(0x526b8f),
        emissive: new THREE.Color(es.color),
        emissiveIntensity: 0.22,
        roughness: 0.18,
        metalness: 0.15,
        fog: false,
      });
      const tile = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 1.56), tileMat);
      tile.position.set(es.x, 0, 0.12);
      evoSignGroup.add(tile);

      const frameMat = new THREE.MeshStandardMaterial({
        color: es.color,
        emissive: es.color,
        emissiveIntensity: 0.25,
        roughness: 0.2,
      });
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.68, 1.68, 0.08), frameMat);
      frame.position.set(es.x, 0, 0.06);
      evoSignGroup.add(frame);

      this.evoBackglassMeshes.push({
        letter: es.letter,
        tileMat,
        frameMat,
        color: es.color,
      });
    }
    this.tableGroup.add(evoSignGroup);

    // Car Ride Scenic Skyway Highway curving UP from right-upper lane into the right side of the backglass
    this.carHighwayCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(3.7, 0.25, -8.0),
      new THREE.Vector3(3.6, 1.2, -10.8),
      new THREE.Vector3(3.2, 3.6, -12.0),
      new THREE.Vector3(2.5, 6.2, -12.15),
      new THREE.Vector3(4.2, 8.6, -12.1),
      new THREE.Vector3(6.2, 10.4, -12.0),
    ]);
    const roadGeo = new THREE.TubeGeometry(this.carHighwayCurve, 44, 0.34, 8, false);
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.95,
      roughness: 0.25,
    });
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    this.tableGroup.add(roadMesh);

    // Glowing Googie coral & mint highway arch at Car Ride entrance
    const archGeo = new THREE.TorusGeometry(1.0, 0.1, 10, 24, Math.PI);
    const arch = new THREE.Mesh(archGeo, coralMarqueeMat);
    arch.position.set(ATTRACTIONS.carRide.triggerX, 0.15, ATTRACTIONS.carRide.triggerZ);
    this.tableGroup.add(arch);

    const innerArch = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.055, 8, 20, Math.PI), mintMarqueeMat);
    innerArch.position.set(ATTRACTIONS.carRide.triggerX, 0.15, ATTRACTIONS.carRide.triggerZ);
    this.tableGroup.add(innerArch);
  }

  private buildSafariRiverAndGardens(): void {
    // Cantilevered Scenic Safari Terrace along the right cabinet exterior (100% clear of all playfield ball paths!)
    const stoneWallMat = new THREE.MeshStandardMaterial({
      color: 0xd6cab4,
      roughness: 0.82,
      metalness: 0.05,
    });
    const bankGrassMat = new THREE.MeshStandardMaterial({
      color: 0x2f7d47,
      roughness: 0.88,
      metalness: 0.0,
    });
    const woodDockMat = new THREE.MeshStandardMaterial({
      color: 0x7c4a2a,
      roughness: 0.82,
      metalness: 0.04,
    });
    const terraceDeck = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.42, 17.8), bankGrassMat);
    terraceDeck.position.set(TABLE.halfW + 2.15, -0.2, -1.2);
    terraceDeck.receiveShadow = true;
    this.tableGroup.add(terraceDeck);

    // Limestone stone embankment coping edging the outer Safari River terrace
    const outerCurb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.56, 18.0), stoneWallMat);
    outerCurb.position.set(TABLE.halfW + 3.62, -0.1, -1.2);
    outerCurb.castShadow = true;
    outerCurb.receiveShadow = true;
    this.tableGroup.add(outerCurb);

    // Decorative wooden safari dock & mooring pilings at the front of the river loop
    const dockPlanks = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.12, 2.2), woodDockMat);
    dockPlanks.position.set(TABLE.halfW + 2.85, 0.14, 5.2);
    dockPlanks.castShadow = true;
    this.tableGroup.add(dockPlanks);
    for (const [px, pz] of [
      [TABLE.halfW + 2.35, 4.25],
      [TABLE.halfW + 2.35, 6.15],
      [TABLE.halfW + 3.35, 4.25],
      [TABLE.halfW + 3.35, 6.15],
    ]) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.65, 8), woodDockMat);
      piling.position.set(px, 0.22, pz);
      this.tableGroup.add(piling);
    }

    // Small decorative arched stone footbridge spanning the Safari River (well outside the playfield)
    const bridgeArch = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.12, 8, 18, Math.PI), stoneWallMat);
    bridgeArch.position.set(9.85, 0.08, 1.45);
    bridgeArch.rotation.y = Math.PI * 0.04;
    this.tableGroup.add(bridgeArch);

    // Slim matching exterior planter ledge along the left cabinet rail to ground the left garden foliage
    const leftPlanterLedge = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.32, 16.6), stoneWallMat);
    leftPlanterLedge.position.set(-TABLE.halfW - 0.96, 0.54, 0.35);
    leftPlanterLedge.receiveShadow = true;
    this.tableGroup.add(leftPlanterLedge);

    // Winding luminous turquoise-teal water channel along the right scenic terrace
    this.safariRiverCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(9.4, 0.06, -9.0),
        new THREE.Vector3(10.4, 0.06, -5.0),
        new THREE.Vector3(9.3, 0.06, -0.8),
        new THREE.Vector3(10.5, 0.06, 3.2),
        new THREE.Vector3(9.8, 0.06, 6.4),
        new THREE.Vector3(9.1, 0.06, 2.2),
        new THREE.Vector3(9.8, 0.06, -4.5),
      ],
      true
    );

    const riverGeo = new THREE.TubeGeometry(this.safariRiverCurve, 64, 0.54, 8, true);
    riverGeo.scale(1, 0.14, 1);
    this.riverMat = new THREE.MeshStandardMaterial({
      color: 0x14d8c8,
      emissive: 0x0ea5a4,
      emissiveIntensity: 0.62,
      roughness: 0.08,
      metalness: 0.25,
    });
    const riverMesh = new THREE.Mesh(riverGeo, this.riverMat);
    riverMesh.position.y = 0.06;
    this.tableGroup.add(riverMesh);

    // Lush sunlit emerald-teal botanical garden foliage clusters placed strictly outside playable ball paths
    const foliageMat1 = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65 });
    const foliageMat2 = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.62 });
    const coralBlossomMat = new THREE.MeshStandardMaterial({
      color: 0xff8a75,
      emissive: 0xff6b5b,
      emissiveIntensity: 0.65,
    });
    const goldBlossomMat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.7,
    });

    const gardenSpots: Array<[number, number, number]> = [
      [-7.35, 0.25, -11.25], // top-left dead corner behind top arch
      [7.35, 0.25, -11.25],  // top-right dead corner behind top arch
      [-8.75, 0.95, -6.5],   // outer left cabinet planter
      [-8.75, 0.95, 1.5],    // outer left cabinet planter
      [-8.75, 0.95, 7.2],    // outer left cabinet planter
      [10.95, 0.24, -7.8],   // outer right safari terrace garden
      [11.05, 0.24, -0.2],   // outer right safari terrace garden
      [10.85, 0.24, 6.2],    // outer right safari terrace garden
    ];
    gardenSpots.forEach(([gx, gy, gz], idx) => {
      const bush = new THREE.Group();
      bush.position.set(gx, gy, gz);
      const b1 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.46, 1), foliageMat1);
      const b2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), foliageMat2);
      b2.position.set(0.28, 0.18, 0.12);
      const flower1 = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), idx % 2 === 0 ? coralBlossomMat : goldBlossomMat);
      flower1.position.set(-0.14, 0.43, 0.08);
      const flower2 = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), idx % 2 === 0 ? goldBlossomMat : coralBlossomMat);
      flower2.position.set(0.22, 0.38, -0.06);
      bush.add(b1, b2, flower1, flower2);
      this.tableGroup.add(bush);
    });
  }

  private buildWallsAndSlingshots(): void {
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      metalness: 0.72,
      roughness: 0.2,
    });
    this.slingshotLeftMat = new THREE.MeshStandardMaterial({
      color: 0xff8a75,
      emissive: 0xff6b5b,
      emissiveIntensity: 1.15,
      roughness: 0.22,
    });
    this.slingshotRightMat = new THREE.MeshStandardMaterial({
      color: 0x5eead4,
      emissive: 0x2dd4bf,
      emissiveIntensity: 1.15,
      roughness: 0.22,
    });

    for (const w of this.physics.walls) {
      if (w.oneWayNormal) continue;
      const dx = w.x2 - w.x1;
      const dz = w.z2 - w.z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.05) continue;

      const isSling = !!w.isSlingshot;
      const h = isSling ? 0.56 : 0.48;
      const mat = w.isSlingshot === 'left'
        ? this.slingshotLeftMat
        : w.isSlingshot === 'right'
        ? this.slingshotRightMat
        : railMat;

      const mesh = new THREE.Mesh(new THREE.BoxGeometry(len, h, isSling ? 0.22 : 0.16), mat);
      mesh.position.set((w.x1 + w.x2) * 0.5, h * 0.5, (w.z1 + w.z2) * 0.5);
      mesh.rotation.y = -Math.atan2(dz, dx);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.tableGroup.add(mesh);
      if (w.isSlingshot === 'left') this.slingshotLeftMeshes.push(mesh);
      else if (w.isSlingshot === 'right') this.slingshotRightMeshes.push(mesh);
    }
  }

  private buildFlippers(): void {
    for (const f of this.physics.flippers) {
      const pivot = new THREE.Group();
      pivot.position.set(f.pivotX, 0.35, f.pivotZ);

      const visual = new THREE.Group();
      pivot.add(visual);

      const baseBladeEmissive = new THREE.Color(0x000000);
      const baseRubberEmissive = new THREE.Color(0x2dd4bf);
      const bladeMat = new THREE.MeshStandardMaterial({
        color: 0xfffbeb,
        emissive: baseBladeEmissive.clone(),
        emissiveIntensity: 0.0,
        metalness: 0.22,
        roughness: 0.2,
      });
      const rubberMat = new THREE.MeshStandardMaterial({
        color: 0x14b8a6,
        emissive: baseRubberEmissive.clone(),
        emissiveIntensity: 0.95,
        roughness: 0.3,
      });
      const capMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xfbbf24,
        emissiveIntensity: 0.15,
        metalness: 0.65,
        roughness: 0.22,
      });

      // Compact tapered flipper blade matching the shrunk pivot & tip radii
      const bladeW = f.radiusBase * 1.45;
      const rubberW = f.radiusBase * 1.72;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(f.length, 0.34, bladeW), bladeMat);
      blade.position.set(f.length * 0.5, 0, 0);
      blade.castShadow = true;

      const rubber = new THREE.Mesh(new THREE.BoxGeometry(f.length + 0.04, 0.22, rubberW), rubberMat);
      rubber.position.set(f.length * 0.5, 0, 0);

      const pivotCap = new THREE.Mesh(new THREE.CylinderGeometry(f.radiusBase, f.radiusBase, 0.38, 16), capMat);
      const tipCap = new THREE.Mesh(new THREE.CylinderGeometry(f.radiusTip, f.radiusTip, 0.36, 14), rubberMat);
      tipCap.position.set(f.length, 0, 0);

      visual.add(blade, rubber, pivotCap, tipCap);
      pivot.rotation.y = -f.angle;
      this.tableGroup.add(pivot);
      this.flipperMeshes.set(f.id, {
        pivot,
        visual,
        bladeMat,
        rubberMat,
        capMat,
        baseRubberEmissive,
        baseBladeEmissive,
      });
    }
  }

  private buildBumpers(): void {
    for (const b of this.physics.bumpers) {
      const grp = new THREE.Group();
      grp.position.set(b.x, 0, b.z);

      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(b.radius * 0.85, b.radius, 0.55, 20),
        new THREE.MeshStandardMaterial({ color: 0x0f5f9c, metalness: 0.48, roughness: 0.28 })
      );
      base.position.y = 0.28;
      base.castShadow = true;

      const baseColor = new THREE.Color(b.color);
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(b.radius * 0.98, b.radius * 0.72, 0.32, 20),
        new THREE.MeshStandardMaterial({
          color: b.color,
          emissive: baseColor.clone(),
          emissiveIntensity: 0.95,
          roughness: 0.18,
          metalness: 0.2,
        })
      );
      cap.position.y = 0.72;
      cap.castShadow = true;

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(b.radius * 1.05, 0.06, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0xfffbeb })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.55;

      grp.add(base, cap, ring);
      this.tableGroup.add(grp);
      this.bumperMeshes.set(b.id, { group: grp, cap, ring, baseColor });
    }
  }

  private buildDropTargets(): void {
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.25, metalness: 0.1 });
    const coralMat = new THREE.MeshStandardMaterial({ color: 0xff6b81, emissive: 0xff4d6d, emissiveIntensity: 0.45, roughness: 0.22 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.45, roughness: 0.22, metalness: 0.35 });
    const mintMat = new THREE.MeshStandardMaterial({ color: 0x2dd4bf, emissive: 0x14b8a6, emissiveIntensity: 0.4, roughness: 0.25 });
    const skyMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.45, roughness: 0.2 });
    const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xec4899, emissiveIntensity: 0.45, roughness: 0.25 });
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55 });
    const cherryMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.6, roughness: 0.15 });

    for (const target of this.physics.dropTargets) {
      const baseGroup = new THREE.Group();
      baseGroup.position.set(target.x, 0, target.z);

      // Flush glowing playfield socket ring (remains visible when target disappears!)
      const socketRing = new THREE.Mesh(
        new THREE.TorusGeometry(target.radius + 0.05, 0.045, 8, 20),
        new THREE.MeshStandardMaterial({
          color: target.color,
          emissive: target.color,
          emissiveIntensity: 1.1,
          roughness: 0.25,
        })
      );
      socketRing.rotation.x = Math.PI / 2;
      socketRing.position.y = 0.04;
      baseGroup.add(socketRing);

      const socketFloor = new THREE.Mesh(
        new THREE.CylinderGeometry(target.radius * 0.92, target.radius * 0.92, 0.04, 16),
        new THREE.MeshStandardMaterial({ color: 0x0a2540, roughness: 0.4, metalness: 0.3 })
      );
      socketFloor.position.y = 0.02;
      baseGroup.add(socketFloor);

      // Item mesh group that pops & drops away on hit
      const itemGroup = new THREE.Group();

      if (target.itemType === 'lollipop') {
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.55, 8), creamMat);
        stick.position.y = 0.28;
        const candy = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.14, 18), coralMat);
        candy.rotation.x = Math.PI / 2;
        candy.position.y = 0.68;
        const swirl = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.045, 8, 18), creamMat);
        swirl.position.set(0, 0.68, 0.06);
        const swirlBack = swirl.clone();
        swirlBack.position.z = -0.06;
        itemGroup.add(stick, candy, swirl, swirlBack);
      } else if (target.itemType === 'popcorn') {
        const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.52, 12), coralMat);
        bucket.position.y = 0.28;
        const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.23, 0.16, 12), creamMat);
        stripe.position.y = 0.3;
        itemGroup.add(bucket, stripe);
        const puffOffsets: Array<[number, number, number]> = [
          [0, 0.62, 0],
          [-0.14, 0.56, 0.08],
          [0.14, 0.56, 0.08],
          [0.08, 0.58, -0.12],
          [-0.1, 0.58, -0.1],
        ];
        for (const [px, py, pz] of puffOffsets) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), goldMat);
          puff.position.set(px, py, pz);
          itemGroup.add(puff);
        }
      } else if (target.itemType === 'balloon') {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.52, 6), creamMat);
        post.position.y = 0.26;
        itemGroup.add(post);
        const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), skyMat);
        b1.scale.set(0.92, 1.15, 0.92);
        b1.position.set(0, 0.78, 0);
        const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), coralMat);
        b2.scale.set(0.92, 1.15, 0.92);
        b2.position.set(-0.18, 0.62, 0.08);
        const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), goldMat);
        b3.scale.set(0.92, 1.15, 0.92);
        b3.position.set(0.18, 0.64, -0.06);
        itemGroup.add(b1, b2, b3);
      } else if (target.itemType === 'ticket') {
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 0.1), goldMat);
        body.position.y = 0.44;
        body.rotation.z = 0.14;
        const inner = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.12), coralMat);
        inner.position.y = 0.44;
        inner.rotation.z = 0.14;
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), creamMat);
        star.position.set(0, 0.44, 0.07);
        itemGroup.add(body, inner, star);
      } else if (target.itemType === 'plushie') {
        const torso = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), mintMat);
        torso.scale.set(1.0, 1.1, 0.9);
        torso.position.y = 0.28;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), mintMat);
        head.position.y = 0.62;
        const earL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), mintMat);
        earL.position.set(-0.16, 0.78, 0);
        const earR = earL.clone();
        earR.position.x = 0.16;
        const snout = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), creamMat);
        snout.position.set(0, 0.58, 0.16);
        const bow = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.08), coralMat);
        bow.position.set(0, 0.44, 0.18);
        itemGroup.add(torso, head, earL, earR, snout, bow);
      } else {
        // Swirl Ice Cream Cone
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.46, 12), coneMat);
        cone.rotation.x = Math.PI;
        cone.position.y = 0.25;
        const scoop1 = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), pinkMat);
        scoop1.position.y = 0.54;
        const scoop2 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), creamMat);
        scoop2.position.y = 0.72;
        const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), cherryMat);
        cherry.position.y = 0.88;
        itemGroup.add(cone, scoop1, scoop2, cherry);
      }

      itemGroup.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.castShadow = true;
        }
      });

      baseGroup.add(itemGroup);
      this.tableGroup.add(baseGroup);
      this.dropTargetMeshes.set(target.id, { itemGroup, socketRing });
    }
  }

  private buildEvoRolloversAndDropTower(): void {
    // 1. Upper-Back E-V-O Rollover Lanes (flush glowing Googie floor inserts + Skill Shot beacon halo)
    const evoHexMap: Record<string, string> = {
      E: '#5eead4',
      V: '#fde047',
      O: '#ff8a75',
    };
    const skillGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xfbbf24,
      emissiveIntensity: 2.2,
      roughness: 0.15,
    });

    for (const evo of this.physics.evoLetters) {
      const grp = new THREE.Group();
      grp.position.set(evo.x, 0, evo.z);

      const hex = evoHexMap[evo.letter] ?? '#5eead4';
      const c = document.createElement('canvas');
      c.width = 160;
      c.height = 160;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#07244d';
      ctx.beginPath();
      ctx.arc(80, 80, 74, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = hex;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 96px "Audiowide", "ChakraPetch", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = hex;
      ctx.shadowBlur = 12;
      ctx.fillText(evo.letter, 80, 84);

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;

      const discMat = new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        color: new THREE.Color(0x93c5fd),
        emissive: new THREE.Color(evo.color),
        emissiveIntensity: 0.45,
        roughness: 0.22,
      });
      const disc = new THREE.Mesh(new THREE.CircleGeometry(evo.radius * 0.96, 24), discMat);
      disc.rotation.x = -Math.PI / 2;
      disc.position.y = 0.032;
      grp.add(disc);

      const ringMat = new THREE.MeshStandardMaterial({
        color: evo.color,
        emissive: evo.color,
        emissiveIntensity: 0.65,
        roughness: 0.2,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(evo.radius + 0.04, 0.055, 8, 24), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.055;
      grp.add(ring);

      // Floating pulsing gold Skill Shot beacon (only visible on the active Skill Shot lane during 4s window)
      const beacon = new THREE.Group();
      const bRing1 = new THREE.Mesh(new THREE.TorusGeometry(evo.radius + 0.14, 0.06, 8, 24), skillGoldMat);
      bRing1.rotation.x = Math.PI / 2;
      bRing1.position.y = 0.25;
      const bRing2 = new THREE.Mesh(new THREE.TorusGeometry(evo.radius * 0.72, 0.045, 8, 20), skillGoldMat);
      bRing2.rotation.x = Math.PI / 2;
      bRing2.position.y = 0.72;
      const arrowCone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.44, 6), skillGoldMat);
      arrowCone.rotation.x = Math.PI;
      arrowCone.position.y = 1.22;
      beacon.add(bRing1, bRing2, arrowCone);
      beacon.visible = false;
      grp.add(beacon);

      this.tableGroup.add(grp);
      this.evoLaneMeshes.set(evo.id, { discMat, ringMat, beacon });
    }

    // Dedicated 3D Googie chrome-and-neon lane divider fins framing E, V, and O into 3 crisp physical channels
    const evoDivXs = [-2.075, -0.825, 0.425, 1.675];
    const evoDivZStart = -9.55;
    const evoDivZEnd = -8.1;
    const evoDivLen = evoDivZEnd - evoDivZStart;
    const evoDivMidZ = (evoDivZStart + evoDivZEnd) * 0.5;
    const evoChromeMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      metalness: 0.82,
      roughness: 0.16,
      emissive: 0x94a3b8,
      emissiveIntensity: 0.22,
    });
    const evoFinBodyMat = new THREE.MeshStandardMaterial({
      color: 0x0f3b72,
      metalness: 0.45,
      roughness: 0.25,
    });
    const evoNeonColors = [0x5eead4, 0xfde047, 0xff8a75, 0x38e8ff];
    evoDivXs.forEach((dx, idx) => {
      const finGrp = new THREE.Group();
      finGrp.position.set(dx, 0, evoDivMidZ);

      const body = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, evoDivLen), evoFinBodyMat);
      body.position.y = 0.21;
      body.castShadow = true;
      finGrp.add(body);

      // Rounded chrome bumper posts at top and bottom of each divider fin
      for (const zOff of [-evoDivLen * 0.5, evoDivLen * 0.5]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.48, 12), evoChromeMat);
        post.position.set(0, 0.24, zOff);
        post.castShadow = true;
        finGrp.add(post);

        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), evoChromeMat);
        cap.position.set(0, 0.49, zOff);
        finGrp.add(cap);
      }

      // Glowing neon top rail on each divider fin
      const neonCol = evoNeonColors[idx % evoNeonColors.length];
      const topStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, 0.08, evoDivLen),
        new THREE.MeshStandardMaterial({
          color: neonCol,
          emissive: neonCol,
          emissiveIntensity: 1.6,
          roughness: 0.18,
        })
      );
      topStrip.position.y = 0.45;
      finGrp.add(topStrip);

      this.tableGroup.add(finGrp);
    });

    // 2. Sky-Plunge Drop Tower (modern pinball magnet-catch & vertical drop-release ride!)
    const dtPos = ATTRACTIONS.dropTower;
    const towerGrp = new THREE.Group();
    towerGrp.position.set(dtPos.x, 0, dtPos.z);

    // Flush glowing magnetic catch pad on the playfield
    const padFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(dtPos.catchRadius * 0.92, dtPos.catchRadius * 0.96, 0.05, 24),
      new THREE.MeshStandardMaterial({
        color: 0x0b2548,
        metalness: 0.65,
        roughness: 0.25,
      })
    );
    padFloor.position.y = 0.025;
    towerGrp.add(padFloor);

    this.dropTowerPadMat = new THREE.MeshStandardMaterial({
      color: 0xff8a75,
      emissive: 0xff6b5b,
      emissiveIntensity: 1.35,
      roughness: 0.2,
    });
    const outerPadRing = new THREE.Mesh(
      new THREE.TorusGeometry(dtPos.catchRadius + 0.04, 0.065, 8, 24),
      this.dropTowerPadMat
    );
    outerPadRing.rotation.x = Math.PI / 2;
    outerPadRing.position.y = 0.06;
    towerGrp.add(outerPadRing);

    const innerPadRing = new THREE.Mesh(
      new THREE.TorusGeometry(dtPos.catchRadius * 0.52, 0.045, 8, 20),
      skillGoldMat
    );
    innerPadRing.rotation.x = Math.PI / 2;
    innerPadRing.position.y = 0.065;
    towerGrp.add(innerPadRing);

    // Slender Googie vertical Drop Tower spire positioned just behind the catch pad (clear of ball roll)
    const mastZ = dtPos.towerZ - dtPos.z;
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.85,
      roughness: 0.18,
    });
    const spireMast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 3.05, 12), chromeMat);
    spireMast.position.set(0, 1.52, mastZ);
    spireMast.castShadow = true;
    towerGrp.add(spireMast);

    // 4 vertical countdown light rings along the spire
    this.dropTowerRings = [];
    for (let i = 0; i < 4; i++) {
      const rMat = new THREE.MeshStandardMaterial({
        color: i === 3 ? 0xfde047 : 0x5eead4,
        emissive: i === 3 ? 0xfbbf24 : 0x2dd4bf,
        emissiveIntensity: 0.55,
        roughness: 0.2,
      });
      const rMesh = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 8, 16), rMat);
      rMesh.rotation.x = Math.PI / 2;
      rMesh.position.set(0, 0.65 + i * 0.68, mastZ);
      towerGrp.add(rMesh);
      this.dropTowerRings.push(rMat);
    }

    // Mini Googie starburst finial crowning the Drop Tower spire
    this.dropTowerFinial = new THREE.Group();
    this.dropTowerFinial.position.set(0, 3.16, mastZ);
    for (let i = 0; i < 4; i++) {
      const ray = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.055, 0.055), skillGoldMat);
      ray.rotation.z = (i * Math.PI) / 4;
      this.dropTowerFinial.add(ray);
    }
    towerGrp.add(this.dropTowerFinial);

    // Animated Magnetic Lift Collar / Gondola that rises with the captured ball
    this.dropTowerGondola = new THREE.Group();
    this.dropTowerGondola.position.set(0, 0.22, 0);
    const gondolaRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.48, 0.06, 8, 20),
      new THREE.MeshStandardMaterial({
        color: 0x5eead4,
        emissive: 0x2dd4bf,
        emissiveIntensity: 1.6,
        roughness: 0.2,
      })
    );
    gondolaRing.rotation.x = Math.PI / 2;
    const armToMast = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, Math.abs(mastZ) + 0.1), chromeMat);
    armToMast.position.set(0, 0, mastZ * 0.5);
    this.dropTowerGondola.add(gondolaRing, armToMast);
    towerGrp.add(this.dropTowerGondola);

    this.tableGroup.add(towerGrp);
  }

  private buildCoasterRamps(): void {
    const pylonMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      metalness: 0.62,
      roughness: 0.3,
    });
    const chromeSpineMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.88,
      roughness: 0.18,
      emissive: 0x475569,
      emissiveIntensity: 0.06,
    });
    const upgradeGoldMetalMat = new THREE.MeshStandardMaterial({
      color: 0xe5b84b,
      emissive: 0x925e0e,
      emissiveIntensity: 0.16,
      metalness: 0.78,
      roughness: 0.24,
    });
    const upgradeTrimMat = new THREE.MeshStandardMaterial({
      color: 0xd4a94e,
      emissive: 0xb47812,
      emissiveIntensity: 0.2,
      metalness: 0.72,
      roughness: 0.26,
    });
    const carHeadlightMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfde68a,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    });
    const boostGateGeo = new THREE.TorusGeometry(0.6, 0.036, 8, 18, Math.PI * 1.35);
    const carBodyGeo = new THREE.BoxGeometry(0.32, 0.16, 0.56);
    const carNoseGeo = new THREE.BoxGeometry(0.28, 0.11, 0.14);
    const carSeatGeo = new THREE.BoxGeometry(0.24, 0.07, 0.34);
    const carLightGeo = new THREE.SphereGeometry(0.038, 6, 6);

    for (const ramp of this.physics.ramps) {
      const curve = this.physics.rampCurves.get(ramp.id);
      if (!curve) continue;

      const railMat = new THREE.MeshStandardMaterial({
        color: ramp.color,
        emissive: ramp.color,
        emissiveIntensity: 0.26,
        metalness: 0.55,
        roughness: 0.24,
      });
      this.rampMaterials.set(ramp.id, railMat);

      // Twin elevated tubular rails (offset left/right for realistic 3D coaster track!)
      const leftPts: THREE.Vector3[] = [];
      const rightPts: THREE.Vector3[] = [];
      const centerSpinePts: THREE.Vector3[] = [];
      const outerTurboLeftPts: THREE.Vector3[] = [];
      const outerTurboRightPts: THREE.Vector3[] = [];
      const steps = 36;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const p = curve.getPoint(t);
        const tan = curve.getTangent(t).normalize();
        const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
        const sideRail = side.clone().multiplyScalar(0.32);
        const sideTurbo = side.clone().multiplyScalar(0.49);
        leftPts.push(p.clone().add(sideRail).add(new THREE.Vector3(0, -0.14, 0)));
        rightPts.push(p.clone().sub(sideRail).add(new THREE.Vector3(0, -0.14, 0)));
        centerSpinePts.push(p.clone().add(new THREE.Vector3(0, -0.24, 0)));
        outerTurboLeftPts.push(p.clone().add(sideTurbo).add(new THREE.Vector3(0, 0.08, 0)));
        outerTurboRightPts.push(p.clone().sub(sideTurbo).add(new THREE.Vector3(0, 0.08, 0)));

        // Anchor support pylons only along the outer cabinet perimeter/back arch — never inside playable ball paths
        const onOuterPerimeter = p.x < -7.35 || p.x > 6.2 || p.z < -10.65;
        if (i > 2 && i < steps - 2 && i % 6 === 0 && p.y > 0.95 && onOuterPerimeter) {
          const anchorX = p.x < -7.35 ? -8.0 : p.x > 6.2 ? 6.82 : p.x;
          const anchorZ = p.z < -10.65 ? -11.6 : p.z;
          const pylon = new THREE.Mesh(
            new THREE.CylinderGeometry(0.055, 0.085, p.y, 8),
            pylonMat
          );
          pylon.position.set(anchorX, p.y * 0.5, anchorZ);
          this.tableGroup.add(pylon);
        }
      }

      const leftCurve = new THREE.CatmullRomCurve3(leftPts);
      const rightCurve = new THREE.CatmullRomCurve3(rightPts);
      const leftRail = new THREE.Mesh(new THREE.TubeGeometry(leftCurve, 44, 0.075, 8, false), railMat);
      const rightRail = new THREE.Mesh(new THREE.TubeGeometry(rightCurve, 44, 0.075, 8, false), railMat);
      leftRail.castShadow = true;
      rightRail.castShadow = true;
      this.tableGroup.add(leftRail, rightRail);

      // Painted metallic entry gate arch at each coaster entrance
      const gate = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.075, 8, 20, Math.PI), railMat);
      gate.position.set(ramp.entryX, 0.1, ramp.entryZ);
      this.tableGroup.add(gate);

      // Base Stunt Element at ramp.stuntT (Loop-the-Loop or Twisted Corkscrew)
      const stuntPt = curve.getPoint(ramp.stuntT);
      const stuntTan = curve.getTangent(ramp.stuntT).normalize();
      const stuntMat = new THREE.MeshStandardMaterial({
        color: ramp.stuntKind === 'loop' ? 0xf5c856 : ramp.color,
        emissive: ramp.stuntKind === 'loop' ? 0xd97706 : ramp.color,
        emissiveIntensity: 0.34,
        metalness: 0.58,
        roughness: 0.22,
      });
      const stuntGroup = new THREE.Group();
      stuntGroup.position.copy(stuntPt);
      stuntGroup.lookAt(stuntPt.clone().add(stuntTan));

      if (ramp.stuntKind === 'loop') {
        // Dramatic vertical 360-degree Loop-the-Loop ring framing the coaster crest!
        const mainLoop = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.075, 10, 28), stuntMat);
        mainLoop.position.y = 0.38;
        const chromeCollar = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.042, 8, 24), chromeSpineMat);
        chromeCollar.position.y = 0.38;
        stuntGroup.add(mainLoop, chromeCollar);
      } else {
        // 3-ring Twisted Corkscrew helix along the track tangent!
        for (let c = -1; c <= 1; c++) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.055, 8, 22), stuntMat);
          ring.position.z = c * 0.56;
          ring.rotation.x = c * 0.28;
          ring.rotation.y = c * 0.24;
          stuntGroup.add(ring);
        }
        const helixCollar = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.036, 8, 20), chromeSpineMat);
        stuntGroup.add(helixCollar);
      }
      this.tableGroup.add(stuntGroup);

      // --- EVOLVING COASTER TYCOON UPGRADE TIERS (sleek metallic accents & moving coaster cars!) ---
      // Tier 1: Brushed Chrome Center Spine + Sleek Gold-Trim Boost Arches
      const tier1Group = new THREE.Group();
      const spineCurve = new THREE.CatmullRomCurve3(centerSpinePts);
      const spineMesh = new THREE.Mesh(new THREE.TubeGeometry(spineCurve, 36, 0.052, 6, false), chromeSpineMat);
      tier1Group.add(spineMesh);
      for (const gt of [0.22, 0.42, 0.74]) {
        const gp = curve.getPoint(gt);
        const gtan = curve.getTangent(gt).normalize();
        const boostGate = new THREE.Mesh(boostGateGeo, upgradeTrimMat);
        boostGate.position.copy(gp);
        boostGate.lookAt(gp.clone().add(gtan));
        boostGate.rotateZ(-Math.PI * 0.175);
        tier1Group.add(boostGate);
      }
      tier1Group.visible = false;
      this.tableGroup.add(tier1Group);

      // Tier 2: Anodized Gold Double Stunt Hoops + Metallic Entry Crown Arch
      const tier2Group = new THREE.Group();
      for (const offsetT of [-0.075, 0.075]) {
        const t2 = THREE.MathUtils.clamp(ramp.stuntT + offsetT, 0.12, 0.88);
        const p2 = curve.getPoint(t2);
        const tan2 = curve.getTangent(t2).normalize();
        const extraLoop = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.038, 8, 22), upgradeGoldMetalMat);
        extraLoop.position.copy(p2);
        extraLoop.lookAt(p2.clone().add(tan2));
        tier2Group.add(extraLoop);
      }
      const entryHalo = new THREE.Mesh(new THREE.TorusGeometry(0.83, 0.038, 8, 20, Math.PI), upgradeGoldMetalMat);
      entryHalo.position.set(ramp.entryX, 0.1, ramp.entryZ);
      tier2Group.add(entryHalo);
      tier2Group.visible = false;
      this.tableGroup.add(tier2Group);

      // Tier 3: Sleek Metallic Gold Side Trim Rails + Compact Googie Starburst Crest
      const tier3Group = new THREE.Group();
      const turboL = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(outerTurboLeftPts), 36, 0.025, 6, false),
        upgradeGoldMetalMat
      );
      const turboR = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(outerTurboRightPts), 36, 0.025, 6, false),
        upgradeGoldMetalMat
      );
      tier3Group.add(turboL, turboR);
      const crestPt = curve.getPoint(0.36);
      const crestCrown = new THREE.Group();
      crestCrown.position.set(crestPt.x, crestPt.y + 0.78, crestPt.z);
      for (let r = 0; r < 4; r++) {
        const ray = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.045, 0.045), upgradeGoldMetalMat);
        ray.rotation.z = (r * Math.PI) / 4;
        crestCrown.add(ray);
      }
      tier3Group.add(crestCrown);
      tier3Group.visible = false;
      this.tableGroup.add(tier3Group);

      // Tier 4: Grand Tycoon Evolution — Sleek Miniature 2-Car Coaster Train gliding smoothly along each track!
      const tier4Group = new THREE.Group();
      const tier4Cars: Array<{ mesh: THREE.Object3D; baseT: number }> = [];
      const carPaintMat = new THREE.MeshStandardMaterial({
        color: ramp.color,
        emissive: ramp.color,
        emissiveIntensity: 0.14,
        metalness: 0.65,
        roughness: 0.22,
      });
      const carSeatMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.25,
        roughness: 0.65,
      });
      for (let k = 0; k < 2; k++) {
        const carGroup = new THREE.Group();
        const body = new THREE.Mesh(carBodyGeo, carPaintMat);
        body.position.y = 0.04;
        const seat = new THREE.Mesh(carSeatGeo, carSeatMat);
        seat.position.set(0, 0.12, -0.02);
        carGroup.add(body, seat);
        if (k === 0) {
          // Lead car nose cone & subtle warm headlights
          const nose = new THREE.Mesh(carNoseGeo, chromeSpineMat);
          nose.position.set(0, 0.03, 0.32);
          const hlL = new THREE.Mesh(carLightGeo, carHeadlightMat);
          hlL.position.set(-0.09, 0.05, 0.38);
          const hlR = new THREE.Mesh(carLightGeo, carHeadlightMat);
          hlR.position.set(0.09, 0.05, 0.38);
          carGroup.add(nose, hlL, hlR);
        }
        tier4Group.add(carGroup);
        tier4Cars.push({ mesh: carGroup, baseT: (0.12 - k * 0.055 + 1.0) % 1.0 });
      }
      tier4Group.visible = false;
      this.tableGroup.add(tier4Group);

      this.rampVisuals.set(ramp.id, {
        stuntGroup,
        stuntMat,
        stuntKind: ramp.stuntKind,
        tier1Group,
        tier2Group,
        tier3Group,
        tier4Group,
        tier4Cars,
      });
    }
  }

  private buildAttractionsAndSpinners(): void {
    // Swinging Bat Pendulum in front of Haunted Manor
    this.batGroup = new THREE.Group();
    this.batGroup.position.set(ATTRACTIONS.manor.pendulumPivotX, 0.85, ATTRACTIONS.manor.pendulumPivotZ);
    const batBodyMat = new THREE.MeshStandardMaterial({
      color: 0x312e81,
      emissive: 0x6366f1,
      emissiveIntensity: 0.72,
      roughness: 0.32,
    });
    const batEyeMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
    const batBody = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), batBodyMat);
    const wingGeo = new THREE.ConeGeometry(0.26, 0.65, 4);
    const wingL = new THREE.Mesh(wingGeo, batBodyMat);
    wingL.rotation.z = Math.PI / 2;
    wingL.position.set(-0.36, 0.04, 0);
    const wingR = new THREE.Mesh(wingGeo, batBodyMat);
    wingR.rotation.z = -Math.PI / 2;
    wingR.position.set(0.36, 0.04, 0);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), batEyeMat);
    eyeL.position.set(-0.08, 0.06, 0.21);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), batEyeMat);
    eyeR.position.set(0.08, 0.06, 0.21);
    this.batGroup.add(batBody, wingL, wingR, eyeL, eyeR);
    this.tableGroup.add(this.batGroup);

    // Funhouse Trap Door (hinged glowing portal in mid-playfield)
    const pit = new THREE.Mesh(
      new THREE.CylinderGeometry(ATTRACTIONS.funhouse.radius, ATTRACTIONS.funhouse.radius, 0.14, 24),
      new THREE.MeshBasicMaterial({ color: 0x05142d })
    );
    pit.position.set(ATTRACTIONS.funhouse.x, 0.02, ATTRACTIONS.funhouse.z);
    this.tableGroup.add(pit);

    this.trapDoorGlow = new THREE.Mesh(
      new THREE.TorusGeometry(ATTRACTIONS.funhouse.radius + 0.08, 0.075, 8, 24),
      new THREE.MeshStandardMaterial({
        color: 0xfde68a,
        emissive: 0xfbbf24,
        emissiveIntensity: 1.9,
      })
    );
    this.trapDoorGlow.rotation.x = Math.PI / 2;
    this.trapDoorGlow.position.set(ATTRACTIONS.funhouse.x, 0.1, ATTRACTIONS.funhouse.z);
    this.tableGroup.add(this.trapDoorGlow);

    this.trapDoorLeaf = new THREE.Mesh(
      new THREE.CylinderGeometry(ATTRACTIONS.funhouse.radius * 0.94, ATTRACTIONS.funhouse.radius * 0.94, 0.08, 20),
      new THREE.MeshStandardMaterial({
        color: 0x14b8a6,
        metalness: 0.35,
        roughness: 0.26,
        emissive: 0x0284c7,
        emissiveIntensity: 0.45,
      })
    );
    this.trapDoorLeaf.position.set(ATTRACTIONS.funhouse.x, 0.1, ATTRACTIONS.funhouse.z);
    this.tableGroup.add(this.trapDoorLeaf);

    // Helper for flush glowing floor chevron arrow pointing toward -Z (into target)
    const createFloorChevron = (color: number): { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial } => {
      const shape = new THREE.Shape();
      shape.moveTo(0, 0.34);
      shape.lineTo(0.38, -0.14);
      shape.lineTo(0.22, -0.24);
      shape.lineTo(0, 0.05);
      shape.lineTo(-0.22, -0.24);
      shape.lineTo(-0.38, -0.14);
      shape.closePath();
      const geo = new THREE.ShapeGeometry(shape);
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.35,
        roughness: 0.2,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      return { mesh, mat };
    };

    // Mirage Funhouse On-Table Visual Clues: 3 Lock Progress Orbs + 2 Floor Chevron Arrows + Floating Gold Beacon
    this.funhouseLockOrbs = [];
    for (let i = 0; i < 3; i++) {
      const ang = -0.58 + i * 0.58;
      const orbMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.25,
        roughness: 0.2,
        metalness: 0.2,
      });
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), orbMat);
      orb.position.set(
        ATTRACTIONS.funhouse.x + Math.sin(ang) * 0.96,
        0.13,
        ATTRACTIONS.funhouse.z + Math.cos(ang) * 0.96
      );
      this.tableGroup.add(orb);
      this.funhouseLockOrbs.push(orbMat);
    }

    this.funhouseArrows = [];
    for (let i = 0; i < 2; i++) {
      const { mesh, mat } = createFloorChevron(0xfde047);
      mesh.position.set(ATTRACTIONS.funhouse.x, 0.045, ATTRACTIONS.funhouse.z + 1.48 + i * 0.62);
      this.tableGroup.add(mesh);
      this.funhouseArrows.push(mat);
    }

    const goldBeaconMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xfbbf24,
      emissiveIntensity: 2.2,
      roughness: 0.15,
    });
    this.funhouseBeacon = new THREE.Group();
    this.funhouseBeacon.position.set(ATTRACTIONS.funhouse.x, 0, ATTRACTIONS.funhouse.z);
    const fhRing = new THREE.Mesh(new THREE.TorusGeometry(ATTRACTIONS.funhouse.radius + 0.22, 0.065, 8, 24), goldBeaconMat);
    fhRing.rotation.x = Math.PI / 2;
    fhRing.position.y = 0.45;
    const fhArrow = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.56, 6), goldBeaconMat);
    fhArrow.rotation.x = Math.PI;
    fhArrow.position.y = 1.65;
    this.funhouseBeacon.add(fhRing, fhArrow);
    this.funhouseBeacon.visible = false;
    this.tableGroup.add(this.funhouseBeacon);

    // Phantom Crest Manor On-Table Visual Clues: 3 Violet Seal Orbs + 2 Floor Chevron Arrows + Floating Violet Beacon
    this.manorSealOrbs = [];
    for (let i = 0; i < 3; i++) {
      const ox = ATTRACTIONS.manor.scoopX - 0.52 + i * 0.52;
      const oz = ATTRACTIONS.manor.scoopZ + 1.05 + (i === 1 ? 0.14 : 0);
      const orbMat = new THREE.MeshStandardMaterial({
        color: 0x6366f1,
        emissive: 0x4f46e5,
        emissiveIntensity: 0.3,
        roughness: 0.2,
        metalness: 0.2,
      });
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), orbMat);
      orb.position.set(ox, 0.13, oz);
      this.tableGroup.add(orb);
      this.manorSealOrbs.push(orbMat);
    }

    this.manorArrows = [];
    for (let i = 0; i < 2; i++) {
      const { mesh, mat } = createFloorChevron(0xc084fc);
      mesh.position.set(ATTRACTIONS.manor.scoopX, 0.045, ATTRACTIONS.manor.scoopZ + 1.72 + i * 0.62);
      this.tableGroup.add(mesh);
      this.manorArrows.push(mat);
    }

    const violetBeaconMat = new THREE.MeshStandardMaterial({
      color: 0xd8b4fe,
      emissive: 0xa855f7,
      emissiveIntensity: 2.2,
      roughness: 0.15,
    });
    this.manorBeacon = new THREE.Group();
    this.manorBeacon.position.set(ATTRACTIONS.manor.scoopX, 0, ATTRACTIONS.manor.scoopZ);
    const mnRing = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.065, 8, 24), violetBeaconMat);
    mnRing.rotation.x = Math.PI / 2;
    mnRing.position.y = 0.45;
    const mnArrow = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.56, 6), violetBeaconMat);
    mnArrow.rotation.x = Math.PI;
    mnArrow.position.y = 1.85;
    this.manorBeacon.add(mnRing, mnArrow);
    this.manorBeacon.visible = false;
    this.tableGroup.add(this.manorBeacon);

    // Whirlwind Star Spinner (right lane — warm Googie gold & mint-cyan starburst)
    const whirlwind = new THREE.Group();
    const whSp = this.physics.spinners.find((s) => s.id === 'whirlwind')!;
    whirlwind.position.set(whSp.x, 0.95, whSp.z);
    const starGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0xfbbf24,
      emissiveIntensity: 1.6,
      metalness: 0.4,
      roughness: 0.2,
    });
    const starMintMat = new THREE.MeshStandardMaterial({
      color: 0x5eead4,
      emissive: 0x2dd4bf,
      emissiveIntensity: 1.5,
      metalness: 0.4,
      roughness: 0.2,
    });
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.12, 0.14), i % 2 === 0 ? starGoldMat : starMintMat);
      arm.rotation.y = (i * Math.PI) / 4;
      whirlwind.add(arm);
    }
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 0.4, 12),
      new THREE.MeshStandardMaterial({ color: 0xff6b5b, emissive: 0xff6b5b, emissiveIntensity: 0.8, metalness: 0.5, roughness: 0.25 })
    );
    whirlwind.add(hub);
    this.tableGroup.add(whirlwind);
    this.spinnerMeshes.set('whirlwind', whirlwind);

    // Shop Kiosk base indicator rings & 1950s Googie neon sign bars (actual GLB kiosks attach right on top!)
    for (const shop of this.physics.shops) {
      const grp = new THREE.Group();
      grp.position.set(shop.x, 0, shop.z);
      grp.rotation.y = shop.angle;

      const ringMat = new THREE.MeshStandardMaterial({
        color: shop.color,
        emissive: shop.color,
        emissiveIntensity: 0.95,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(shop.radius + 0.1, 0.065, 8, 20), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.08;
      grp.add(ring);

      // Floating Googie neon marquee bar above each park shop kiosk
      const neonSign = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.08), ringMat);
      neonSign.position.set(0, 0.88, -0.05);
      grp.add(neonSign);

      this.tableGroup.add(grp);
      this.shopMeshes.set(shop.id, { group: grp, ring });
    }
  }

  private buildStarfield(): void {
    const count = 280;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 75;
      positions[i * 3 + 1] = 8 + Math.random() * 28;
      positions[i * 3 + 2] = -16 - Math.random() * 28;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xfffbeb,
      size: 0.3,
      transparent: true,
      opacity: 0.12,
    });
    this.starField = new THREE.Points(geo, mat);
    this.scene.add(this.starField);
  }

  private buildAmbientMotes(): void {
    // Whimsical sunlit golden-mint magical park motes drifting gently above the gardens & coasters
    const count = 90;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 16.5;
      positions[i * 3 + 1] = 1.2 + Math.random() * 5.8;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 22.0;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xfde68a,
      size: 0.22,
      transparent: true,
      opacity: 0.55,
    });
    this.ambientMotes = new THREE.Points(geo, mat);
    this.tableGroup.add(this.ambientMotes);
  }

  private buildStormRain(): void {
    const count = 240;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 26.0;
      positions[i * 3 + 1] = 0.5 + Math.random() * 14.0;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 28.0;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xbae6fd,
      size: 0.16,
      transparent: true,
      opacity: 0.0,
    });
    this.stormRain = new THREE.Points(geo, mat);
    this.tableGroup.add(this.stormRain);
  }

  private loadGlbModels(): void {
    const loader = new GLTFLoader();

    const loadNormalized = async (url: string, targetHeight: number): Promise<THREE.Group | null> => {
      try {
        const gltf = await loader.loadAsync(url);
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        box.getSize(size);
        const scale = targetHeight / Math.max(size.y, 0.01);
        root.scale.setScalar(scale);

        // Ground to y = 0
        const box2 = new THREE.Box3().setFromObject(root);
        root.position.y -= box2.min.y;
        root.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });
        return root;
      } catch {
        return null;
      }
    };

    // 1. Haunted Manor (sized to fit cleanly inside the manor pocket walls without clipping the top arch)
    void loadNormalized('assets/models/haunted_manor.glb', 2.25).then((m) => {
      if (!m) return;
      m.position.set(ATTRACTIONS.manor.x, 0, ATTRACTIONS.manor.z - 0.85);
      this.tableGroup.add(m);
    });

    // 2. Grand Carousel (elevated overhead canopy above the left spinner lane so balls pass freely underneath!)
    void loadNormalized('assets/models/carousel.glb', 1.05).then((m) => {
      if (!m) return;
      const sp = this.physics.spinners.find((s) => s.id === 'carousel')!;
      const pivot = new THREE.Group();
      pivot.position.set(sp.x - 0.35, 0.96, sp.z);
      pivot.add(m);
      this.tableGroup.add(pivot);
      this.spinnerMeshes.set('carousel', pivot);

      // Cantilevered bracket from the outer left cabinet rail supporting the overhead carousel
      const bracketMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, metalness: 0.72, roughness: 0.25 });
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.05, 8), bracketMat);
      post.position.set(-8.0, 0.52, sp.z);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.08, 0.1), bracketMat);
      arm.position.set(-7.28, 0.96, sp.z);
      this.tableGroup.add(post, arm);
    });

    // 3. Retro 1950s Googie Convertible Car (scaled proportionally to the golden skyway highway!)
    void loadNormalized('assets/models/retro_car.glb', 0.55).then((m) => {
      if (!m) return;
      this.carMesh = m;
      const startPt = this.carHighwayCurve.getPoint(0);
      m.position.copy(startPt);
      this.tableGroup.add(m);
    });

    // 4. Safari Excursion Boat (glides along the right outer Scenic Safari Terrace, 100% clear of ball lanes)
    void loadNormalized('assets/models/safari_boat.glb', 0.92).then((m) => {
      if (!m) return;
      this.safariBoatMesh = m;
      this.tableGroup.add(m);
    });

    // 5. Stylized Wild Animals along the right outer Safari Boat Ride terrace
    void loadNormalized('assets/models/safari_animals.glb', 1.25).then((m) => {
      if (!m) return;
      m.position.set(10.15, 0.05, -2.5);
      m.rotation.y = -Math.PI * 0.55;
      this.tableGroup.add(m);
    });

    // 6. Funhouse Arch framing the Trap Door cleanly without encroaching on coaster ramp entries
    void loadNormalized('assets/models/funhouse_arch.glb', 1.8).then((m) => {
      if (!m) return;
      m.position.set(ATTRACTIONS.funhouse.x, 0, ATTRACTIONS.funhouse.z - 0.62);
      this.tableGroup.add(m);
    });

    // 7. Park Shop Kiosks (right-sized to match the 0.48 physics target radius so zero kiosks clip into lanes!)
    void loadNormalized('assets/models/park_kiosk.glb', 0.58).then((template) => {
      if (!template) return;
      for (const shop of this.physics.shops) {
        const entry = this.shopMeshes.get(shop.id);
        if (!entry) continue;
        const clone = template.clone(true);
        clone.position.set(0, 0.02, -0.05);
        entry.group.add(clone);
      }
    });
  }

  public sync(dt: number): void {
    this.time += dt;

    // 1. Sync active balls with bright chrome/silver finish, grounded shadow + locator ring, and crisp comet trail
    const activeIds = this._activeBallIds;
    activeIds.clear();
    const parkBallColor = this.physics.getActiveBallColor();
    const isNightOrMode = this.physics.parkStatus === 'open_late' || this.physics.mode !== 'afternoon';
    for (const b of this.physics.balls) {
      if (!b.active) continue;
      activeIds.add(b.id);
      let entry = this.ballMeshes.get(b.id);
      if (!entry) {
        const mat = this.ballMat.clone();
        mat.color.setHex(parkBallColor.main).lerp(this._cWhite, 0.45);
        mat.emissive.setHex(parkBallColor.emissive);
        const mesh = new THREE.Mesh(this.ballGeo, mat);
        mesh.castShadow = true;
        this.tableGroup.add(mesh);

        // Subtle grounded contact shadow directly beneath the ball on the playfield surface
        const shadowMat = new THREE.MeshBasicMaterial({
          map: this.ballShadowTex,
          transparent: true,
          opacity: 0.54,
          depthWrite: false,
        });
        const shadowMesh = new THREE.Mesh(this.ballShadowGeo, shadowMat);
        shadowMesh.rotation.x = -Math.PI / 2;
        shadowMesh.renderOrder = 2;
        this.tableGroup.add(shadowMesh);

        // Clean, restrained locator ring directly under the ball (no additive blowout)
        const haloMat = new THREE.MeshBasicMaterial({
          map: this.ballHaloTex,
          color: 0xe2e8f0,
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
        });
        const haloMesh = new THREE.Mesh(this.ballHaloGeo, haloMat);
        haloMesh.rotation.x = -Math.PI / 2;
        haloMesh.renderOrder = 3;
        this.tableGroup.add(haloMesh);

        // Continuous tapered comet-tail ribbon (single draw call per ball)
        const nPts = this.trailMaxPoints;
        const trailPositions = new Float32Array(nPts * 2 * 3);
        const trailUvs = new Float32Array(nPts * 2 * 2);
        const trailIndices: number[] = [];
        for (let i = 0; i < nPts; i++) {
          const u = i / (nPts - 1);
          trailUvs[i * 4 + 0] = u;
          trailUvs[i * 4 + 1] = 0;
          trailUvs[i * 4 + 2] = u;
          trailUvs[i * 4 + 3] = 1;
          if (i < nPts - 1) {
            const v0 = i * 2;
            trailIndices.push(v0, v0 + 1, v0 + 2, v0 + 1, v0 + 3, v0 + 2);
          }
        }
        const trailGeo = new THREE.BufferGeometry();
        trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
        trailGeo.setAttribute('uv', new THREE.BufferAttribute(trailUvs, 2));
        trailGeo.setIndex(trailIndices);
        const trailMat = new THREE.MeshBasicMaterial({
          map: this.ballTrailTex,
          color: parkBallColor.trail,
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const trailMesh = new THREE.Mesh(trailGeo, trailMat);
        trailMesh.frustumCulled = false;
        trailMesh.visible = false;
        trailMesh.renderOrder = 4;
        this.tableGroup.add(trailMesh);

        entry = { mesh, mat, shadowMesh, shadowMat, haloMesh, haloMat, trailMesh, trailGeo, trailMat, trailPositions };
        this.ballMeshes.set(b.id, entry);
      }

      const ballVisible = !b.onTunnelId || b.y > -0.15;
      entry.mesh.position.set(b.x, b.y, b.z);
      entry.mesh.visible = ballVisible;

      // Crisp reflective silver/chrome finish with restrained mode accents
      this._cMain.setHex(parkBallColor.main).lerp(this._cWhite, 0.28);
      this._cEmissive.setHex(parkBallColor.emissive);
      this._cTrail.setHex(parkBallColor.trail);
      const colorLerp = Math.min(1, dt * 1.4);
      entry.mat.color.lerp(this._cMain, colorLerp);
      entry.mat.emissive.lerp(this._cEmissive, colorLerp);
      entry.trailMat.color.lerp(this._cTrail, colorLerp);
      entry.haloMat.color.copy(this._cTrail).lerp(this._cWhite, 0.35);

      if (this.physics.multiballCountdownActive) {
        const pulse = 1.0 + Math.sin(this.time * 6 + b.id) * 0.06;
        entry.mesh.scale.setScalar(pulse);
        entry.mat.emissiveIntensity = 0.24 + Math.sin(this.time * 6) * 0.08;
      } else {
        entry.mesh.scale.setScalar(1.0);
        entry.mat.emissiveIntensity = isNightOrMode ? 0.14 : 0.06;
      }

      // Sync subtle grounded drop shadow & restrained locator ring beneath each active ball
      const lift = Math.max(0, b.y - TABLE.ballRadius);
      entry.shadowMesh.visible = ballVisible;
      entry.shadowMesh.position.set(b.x, 0.035, b.z);
      entry.shadowMesh.scale.setScalar(1.0 + lift * 0.18);
      entry.shadowMat.opacity = Math.max(0.16, 0.56 - lift * 0.14);

      entry.haloMesh.visible = ballVisible;
      entry.haloMesh.position.set(b.x, Math.max(0.048, b.y - TABLE.ballRadius + 0.045), b.z);
      const haloPulse = 1.0 + Math.sin(this.time * 4.5 + b.id) * 0.03;
      entry.haloMesh.scale.setScalar(haloPulse);
      entry.haloMat.opacity = isNightOrMode ? 0.34 : 0.24;

      // Sync light, non-blinding tapered motion trail behind moving ball
      const speed = Math.hypot(b.vx, b.vz);
      const showTrail =
        ballVisible && !b.inPlunger && !b.onTunnelId && b.heldAt === 'none' && b.trail.length >= 2 && speed > 1.6;
      if (showTrail) {
        const tLen = b.trail.length;
        const nPts = this.trailMaxPoints;
        const pos = entry.trailPositions;
        const speedFactor = THREE.MathUtils.clamp((speed - 1.5) / 14.0, 0.3, 1.0);
        const headHalfW = TABLE.ballRadius * 0.58 * speedFactor;

        let lastValidX = b.x;
        let lastValidY = Math.max(0.08, b.y - 0.02);
        let lastValidZ = b.z;
        let dirX = 0;
        let dirZ = 1;
        let broken = false;

        for (let i = 0; i < nPts; i++) {
          const frac = i / (nPts - 1);
          const idx = Math.max(0, tLen - 1 - Math.round(frac * (tLen - 1)));
          const pt = b.trail[idx];
          let px = pt.x;
          let py = Math.max(0.08, pt.y - 0.02);
          let pz = pt.z;

          if (i === 0) {
            px = b.x;
            py = Math.max(0.08, b.y - 0.02);
            pz = b.z;
          } else if (!broken) {
            const dx = px - lastValidX;
            const dz = pz - lastValidZ;
            const segDist = Math.hypot(dx, dz);
            if (segDist > 3.5) {
              broken = true;
            } else if (segDist > 0.002) {
              dirX = dx / segDist;
              dirZ = dz / segDist;
            }
          }

          if (broken) {
            px = lastValidX;
            py = lastValidY;
            pz = lastValidZ;
          } else {
            lastValidX = px;
            lastValidY = py;
            lastValidZ = pz;
          }

          // For the head vertex (i=0), look ahead to the next sample for clean tangent direction
          if (i === 0 && tLen >= 2) {
            const prevPt = b.trail[tLen - 2];
            const dx0 = prevPt.x - px;
            const dz0 = prevPt.z - pz;
            const d0 = Math.hypot(dx0, dz0);
            if (d0 > 0.002 && d0 < 3.5) {
              dirX = dx0 / d0;
              dirZ = dz0 / d0;
            } else if (speed > 0.01) {
              dirX = -b.vx / speed;
              dirZ = -b.vz / speed;
            }
          }

          // Perpendicular in XZ plane
          const perpX = -dirZ;
          const perpZ = dirX;
          const halfW = headHalfW * Math.pow(1 - frac, 0.9);

          const vBase = i * 6;
          pos[vBase + 0] = px - perpX * halfW;
          pos[vBase + 1] = py;
          pos[vBase + 2] = pz - perpZ * halfW;
          pos[vBase + 3] = px + perpX * halfW;
          pos[vBase + 4] = py;
          pos[vBase + 5] = pz + perpZ * halfW;
        }

        const posAttr = entry.trailGeo.getAttribute('position') as THREE.BufferAttribute;
        posAttr.needsUpdate = true;
        entry.trailMat.opacity = Math.min(0.36, 0.12 + speed * 0.016);
        entry.trailMesh.visible = true;
      } else {
        entry.trailMesh.visible = false;
      }
    }
    for (const [id, entry] of this.ballMeshes) {
      if (!activeIds.has(id)) {
        this.tableGroup.remove(entry.mesh);
        this.tableGroup.remove(entry.shadowMesh);
        this.tableGroup.remove(entry.haloMesh);
        this.tableGroup.remove(entry.trailMesh);
        entry.mat.dispose();
        entry.shadowMat.dispose();
        entry.haloMat.dispose();
        entry.trailMat.dispose();
        entry.trailGeo.dispose();
        this.ballMeshes.delete(id);
      }
    }

    // 2. Sync all 4 flippers (exact physics pivot + subtle visual recoil bounce & impact glow pulse)
    for (const f of this.physics.flippers) {
      const fv = this.flipperMeshes.get(f.id);
      if (!fv) continue;
      fv.pivot.rotation.y = -f.angle;
      const dir = f.side === 'left' ? -1 : 1;
      const recoilKick = f.recoil > 0.005 ? Math.sin(f.recoil * Math.PI * 2.5) * f.recoil * 0.085 * dir : 0;
      fv.visual.rotation.y = recoilKick;
      const popXZ = 1.0 + f.recoil * 0.065;
      const popY = 1.0 + f.recoil * 0.12;
      fv.visual.scale.set(1.0 + f.recoil * 0.03, popY, popXZ);

      fv.rubberMat.emissive.lerpColors(fv.baseRubberEmissive, this._cGold, f.hitFlash * 0.72);
      fv.rubberMat.emissiveIntensity = 0.95 + f.hitFlash * 2.85;
      fv.bladeMat.emissive.lerpColors(fv.baseBladeEmissive, this._cWhite, f.hitFlash * 0.55);
      fv.bladeMat.emissiveIntensity = f.hitFlash * 1.4;
      fv.capMat.emissiveIntensity = 0.15 + f.hitFlash * 2.2;
    }

    // 3. Sync plunger rod compression
    this.plungerRod.position.z = TABLE.plungerRestZ + 1.8 + this.physics.plungerCharge * 1.1;

    // 4. Sync pop bumpers & slingshot glow + scale-pop recoil
    for (const b of this.physics.bumpers) {
      const m = this.bumperMeshes.get(b.id);
      if (!m) continue;
      const flash = b.hitFlash;
      const popXZ = 1.0 + flash * 0.3;
      const popY = 1.0 - Math.sin(flash * Math.PI) * 0.14 + flash * 0.08;
      m.cap.scale.set(popXZ, popY, popXZ);
      m.cap.position.y = 0.72 + Math.sin(flash * Math.PI) * 0.14;
      m.ring.scale.setScalar(1.0 + flash * 0.48);
      m.ring.position.y = 0.55 + flash * 0.08;
      const capMat = m.cap.material as THREE.MeshStandardMaterial;
      const baseCol = this.physics.tycoonUpgrades.goldenBumpers ? this._cGold : m.baseColor;
      capMat.emissive.lerpColors(baseCol, this._cWhite, flash * 0.5);
      capMat.emissiveIntensity = (this.physics.tycoonUpgrades.goldenBumpers ? 0.52 : 0.42) + flash * 1.45;
    }

    const sL = this.physics.slingshotFlashL;
    const sR = this.physics.slingshotFlashR;
    const slingLBase = this.physics.tycoonUpgrades.goldenBumpers ? this._cGold : this.slingshotLeftBaseEmissive;
    const slingRBase = this.physics.tycoonUpgrades.goldenBumpers ? this._cGold : this.slingshotRightBaseEmissive;
    this.slingshotLeftMat.emissive.lerpColors(slingLBase, this._cWhite, sL * 0.5);
    this.slingshotLeftMat.emissiveIntensity = (this.physics.tycoonUpgrades.goldenBumpers ? 0.48 : 0.38) + sL * 1.5;
    this.slingshotRightMat.emissive.lerpColors(slingRBase, this._cWhite, sR * 0.5);
    this.slingshotRightMat.emissiveIntensity = (this.physics.tycoonUpgrades.goldenBumpers ? 0.48 : 0.38) + sR * 1.5;
    for (let i = 0; i < this.slingshotLeftMeshes.length; i++) {
      const m = this.slingshotLeftMeshes[i];
      const kick = Math.sin(sL * Math.PI);
      m.scale.set(1.0 + sL * 0.06, 1.0 + kick * 0.24, 1.0 + kick * 0.65);
    }
    for (let i = 0; i < this.slingshotRightMeshes.length; i++) {
      const m = this.slingshotRightMeshes[i];
      const kick = Math.sin(sR * Math.PI);
      m.scale.set(1.0 + sR * 0.06, 1.0 + kick * 0.24, 1.0 + kick * 0.65);
    }

    // 5. Sync shop kiosks
    for (const shop of this.physics.shops) {
      const entry = this.shopMeshes.get(shop.id);
      if (!entry) continue;
      const ringMat = entry.ring.material as THREE.MeshStandardMaterial;
      ringMat.emissiveIntensity = shop.collected ? 1.15 : 0.42 + shop.hitFlash * 1.4;
      entry.group.position.y = shop.hitFlash * 0.14;
    }

    // 5b. Sync disappearing Amusement Park Item drop targets
    this.physics.dropTargets.forEach((target, idx) => {
      const entry = this.dropTargetMeshes.get(target.id);
      if (!entry) return;
      const a = target.dropAnim; // 0 = standing, 1 = disappeared
      const ringMat = entry.socketRing.material as THREE.MeshStandardMaterial;
      ringMat.emissiveIntensity = target.dropped
        ? 0.32 + Math.sin(this.time * 4 + idx) * 0.1
        : 0.72 + target.hitFlash * 1.5 + Math.sin(this.time * 3.5 + idx) * 0.15;

      if (a >= 0.98) {
        entry.itemGroup.visible = false;
      } else {
        entry.itemGroup.visible = true;
        // Brief joyful pop-up scale at start of drop, then shrink cleanly into the playfield socket
        const popScale = a < 0.2 ? 1.0 + (a / 0.2) * 0.24 : Math.max(0.001, (1.0 - (a - 0.2) / 0.8) * 1.24);
        entry.itemGroup.scale.setScalar(popScale);
        const idleBob = (1.0 - a) * Math.sin(this.time * 3.0 + idx * 1.1) * 0.05;
        entry.itemGroup.position.y = idleBob - a * 0.55;
        entry.itemGroup.rotation.y = Math.sin(this.time * 1.8 + idx * 0.9) * 0.28 + a * Math.PI * 1.4;
      }
    });

    // 5c. Sync 3D E-V-O Rollover Lanes, Skill Shot Beacon & Glowing Backglass E-V-O Sign!
    const evoFlashActive = this.physics.evoFlashTimer > 0;
    const evoPulse = Math.sin(this.time * 18) > 0;
    this.physics.evoLetters.forEach((evo, idx) => {
      const lane = this.evoLaneMeshes.get(evo.id);
      if (lane) {
        const isSkillTarget = this.physics.skillShotTimer > 0 && idx === this.physics.skillShotLaneIndex;
        const litBoost = evo.lit ? 1.85 : 0.35;
        const flashBoost = evoFlashActive ? (evoPulse ? 2.6 : 0.9) : evo.hitFlash * 2.2;
        lane.discMat.emissiveIntensity = litBoost + flashBoost + (isSkillTarget ? 0.9 + Math.sin(this.time * 12) * 0.5 : 0);
        lane.discMat.color.setHex(evo.lit || isSkillTarget ? 0xffffff : 0x7da2c8);
        lane.ringMat.emissiveIntensity = evo.lit ? 2.2 : isSkillTarget ? 2.4 : 0.65 + evo.hitFlash * 2.0;

        lane.beacon.visible = isSkillTarget;
        if (isSkillTarget) {
          lane.beacon.rotation.y = this.time * 3.5;
          lane.beacon.position.y = Math.sin(this.time * 9) * 0.14;
          const bScale = 1.0 + Math.sin(this.time * 12) * 0.1;
          lane.beacon.scale.setScalar(bScale);
        }
      }

      const bgLetter = this.evoBackglassMeshes[idx];
      if (bgLetter) {
        if (evoFlashActive) {
          const strobe = Math.sin(this.time * 16 + idx * 1.6) > -0.15;
          bgLetter.tileMat.color.setHex(strobe ? 0xffffff : 0x93c5fd);
          bgLetter.tileMat.emissiveIntensity = strobe ? 2.15 : 0.55;
          bgLetter.frameMat.emissiveIntensity = strobe ? 2.4 : 0.6;
        } else if (evo.lit) {
          bgLetter.tileMat.color.setHex(0xffffff);
          bgLetter.tileMat.emissiveIntensity = 1.45 + Math.sin(this.time * 5 + idx) * 0.2 + evo.hitFlash * 1.2;
          bgLetter.frameMat.emissiveIntensity = 1.9 + evo.hitFlash * 1.4;
        } else {
          bgLetter.tileMat.color.setHex(0x4b6587);
          bgLetter.tileMat.emissiveIntensity = 0.16;
          bgLetter.frameMat.emissiveIntensity = 0.22;
        }
      }
    });

    // 5d. Sync Sky-Plunge Drop Tower magnet pad, lift collar, and countdown spire rings
    if (this.dropTowerGondola && this.dropTowerPadMat) {
      const targetY = 0.22 + this.physics.dropTowerProgress * (ATTRACTIONS.dropTower.maxHeight - 0.34);
      this.dropTowerGondola.position.y = THREE.MathUtils.lerp(this.dropTowerGondola.position.y, targetY, Math.min(1, dt * 18));
      this.dropTowerPadMat.emissiveIntensity = this.physics.dropTowerActive
        ? 1.45 + Math.sin(this.time * 18) * 0.35
        : 0.65 + this.physics.dropTowerFlash * 1.35 + Math.sin(this.time * 4) * 0.15;
      this.dropTowerRings.forEach((rMat, i) => {
        const threshold = (i + 1) / this.dropTowerRings.length;
        const lit = this.physics.dropTowerActive && this.physics.dropTowerProgress >= threshold - 0.22;
        rMat.emissiveIntensity = lit ? 1.45 : 0.32 + Math.sin(this.time * 3.5 + i * 0.8) * 0.12;
      });
      if (this.dropTowerFinial) {
        this.dropTowerFinial.rotation.z = this.time * (this.physics.dropTowerActive ? 3.2 : 0.8);
      }
    }

    // 6. Sync roller coaster ramp subtle trim, stunt elements & evolving Tycoon upgrade tiers!
    const coasterTier = this.physics.getCoasterUpgradeTier();
    for (const ramp of this.physics.ramps) {
      const mat = this.rampMaterials.get(ramp.id);
      const closed = this.physics.isRideClosed(ramp.id);
      if (mat) {
        if (closed) {
          mat.emissive.setHex(0xb45309);
          mat.emissiveIntensity = 0.16 + ramp.hitFlash * 0.85;
        } else {
          mat.emissive.setHex(ramp.color);
          const lateBoost = this.physics.parkStatus === 'open_late' ? 0.18 : 0;
          const tierBoost = Math.min(0.16, coasterTier * 0.03);
          mat.emissiveIntensity =
            0.24 + lateBoost + tierBoost + ramp.hitFlash * 0.95 + ramp.stuntFlash * 0.65 + Math.sin(this.time * 3.0) * 0.04;
        }
      }

      const rv = this.rampVisuals.get(ramp.id);
      if (rv) {
        // Stunt element flash & subtle metallic pulse
        const sf = ramp.stuntFlash;
        rv.stuntGroup.scale.setScalar(1.0 + sf * 0.22);
        rv.stuntMat.emissiveIntensity = closed
          ? 0.16
          : 0.32 + Math.min(0.18, coasterTier * 0.03) + sf * 1.15 + Math.sin(this.time * 4.2) * 0.06;

        // Progressive Coaster Tycoon visual evolution on the board!
        rv.tier1Group.visible = coasterTier >= 1;
        rv.tier2Group.visible = coasterTier >= 2;
        rv.tier3Group.visible = coasterTier >= 3;
        rv.tier4Group.visible = coasterTier >= 4;

        if (coasterTier >= 4) {
          const curve = this.physics.rampCurves.get(ramp.id);
          if (curve) {
            for (const car of rv.tier4Cars) {
              const t = (car.baseT + this.time * 0.22) % 1.0;
              const p = curve.getPoint(t, this._curvePt);
              const tan = curve.getTangent(t, this._curveLook).normalize();
              car.mesh.position.set(p.x, p.y + 0.06, p.z);
              car.mesh.lookAt(p.x + tan.x, p.y + 0.06 + tan.y, p.z + tan.z);
            }
          }
        }
      }
    }

    // 7. Sync Spinners (Carousel & Whirlwind Star)
    for (const sp of this.physics.spinners) {
      const mesh = this.spinnerMeshes.get(sp.id);
      if (mesh) {
        mesh.rotation.y = sp.spinAngle;
      }
    }

    // 8. Sync Swinging Bat Pendulum
    this.batGroup.position.set(this.physics.batX, 0.92 + Math.sin(this.time * 6) * 0.08, this.physics.batZ);
    this.batGroup.rotation.z = Math.sin(this.physics.batPhase) * 0.35;

    // 9. Sync Funhouse Trap Door & Multiball Visual Clues (Lock Orbs, Chevron Arrows & Pulsing Beacon)
    const doorOpen = this.physics.trapDoorOpen && this.physics.mode === 'afternoon';
    this.trapDoorLeaf.position.y = THREE.MathUtils.lerp(this.trapDoorLeaf.position.y, doorOpen ? -0.22 : 0.1, dt * 8);
    (this.trapDoorGlow.material as THREE.MeshStandardMaterial).emissiveIntensity = doorOpen
      ? 2.0 + Math.sin(this.time * 10) * 0.75
      : 0.25 + (this.physics.lockProgress / Math.max(1, this.physics.lockGoal)) * 0.7;

    this.funhouseLockOrbs.forEach((orbMat, idx) => {
      const isLocked = idx < this.physics.lockedBalls || this.physics.mode === 'graduate_day';
      const isNextReady = doorOpen && idx === this.physics.lockedBalls;
      if (isLocked) {
        orbMat.color.setHex(0xfde047);
        orbMat.emissive.setHex(0xfbbf24);
        orbMat.emissiveIntensity = 2.0 + Math.sin(this.time * 6 + idx) * 0.35;
      } else if (isNextReady) {
        orbMat.color.setHex(0xfef08a);
        orbMat.emissive.setHex(0xfbbf24);
        orbMat.emissiveIntensity = 1.4 + Math.sin(this.time * 14) * 0.9;
      } else {
        orbMat.color.setHex(0x38bdf8);
        orbMat.emissive.setHex(0x0284c7);
        orbMat.emissiveIntensity = 0.22;
      }
    });

    this.funhouseArrows.forEach((arrowMat, idx) => {
      if (doorOpen) {
        // Sequential chase toward the open trap door (outer arrow idx=1 lights just before inner idx=0)
        const wave = 0.5 + 0.5 * Math.sin(this.time * 11 + idx * 1.4);
        arrowMat.color.setHex(0xfde047);
        arrowMat.emissive.setHex(0xfbbf24);
        arrowMat.emissiveIntensity = 0.65 + wave * 2.2;
      } else {
        arrowMat.color.setHex(0x38bdf8);
        arrowMat.emissive.setHex(0x0284c7);
        arrowMat.emissiveIntensity = 0.18 + (this.physics.lockProgress / Math.max(1, this.physics.lockGoal)) * 0.35;
      }
    });

    if (this.funhouseBeacon) {
      this.funhouseBeacon.visible = doorOpen;
      if (doorOpen) {
        this.funhouseBeacon.rotation.y = this.time * 3.2;
        this.funhouseBeacon.position.y = Math.sin(this.time * 9) * 0.18;
        this.funhouseBeacon.scale.setScalar(1.0 + Math.sin(this.time * 12) * 0.1);
      }
    }

    // 9b. Sync Phantom Crest Manor Multiball Visual Clues (3 Seal Orbs, Chevron Arrows & Final-Seal Beacon)
    const manorReady = this.physics.manorSeals >= 2 && this.physics.mode === 'afternoon';
    this.manorSealOrbs.forEach((orbMat, idx) => {
      const isBroken = idx < this.physics.manorSeals || this.physics.mode === 'fright_night';
      const isNext = !isBroken && idx === this.physics.manorSeals && this.physics.mode === 'afternoon';
      if (isBroken) {
        orbMat.color.setHex(0x34d399);
        orbMat.emissive.setHex(0x10b981);
        orbMat.emissiveIntensity = 2.0 + Math.sin(this.time * 6 + idx) * 0.35;
      } else if (isNext) {
        orbMat.color.setHex(manorReady ? 0xfde047 : 0xd8b4fe);
        orbMat.emissive.setHex(manorReady ? 0xfbbf24 : 0xa855f7);
        orbMat.emissiveIntensity = 1.1 + Math.sin(this.time * (manorReady ? 14 : 6)) * 0.7;
      } else {
        orbMat.color.setHex(0x6366f1);
        orbMat.emissive.setHex(0x4f46e5);
        orbMat.emissiveIntensity = 0.25;
      }
    });

    this.manorArrows.forEach((arrowMat, idx) => {
      const speed = manorReady ? 12 : 5;
      const wave = 0.5 + 0.5 * Math.sin(this.time * speed + idx * 1.4);
      if (manorReady) {
        arrowMat.color.setHex(0xfde047);
        arrowMat.emissive.setHex(0xc084fc);
        arrowMat.emissiveIntensity = 0.75 + wave * 2.1;
      } else if (this.physics.mode === 'afternoon') {
        arrowMat.color.setHex(0xc084fc);
        arrowMat.emissive.setHex(0xa855f7);
        arrowMat.emissiveIntensity = 0.35 + wave * (0.55 + this.physics.manorSeals * 0.35);
      } else {
        arrowMat.emissiveIntensity = 0.25;
      }
    });

    if (this.manorBeacon) {
      this.manorBeacon.visible = manorReady;
      if (manorReady) {
        this.manorBeacon.rotation.y = -this.time * 3.4;
        this.manorBeacon.position.y = Math.sin(this.time * 9) * 0.18;
        this.manorBeacon.scale.setScalar(1.0 + Math.sin(this.time * 12) * 0.1);
      }
    }

    // 10. Sync Car Ride driving up into the backglass!
    if (this.carMesh) {
      const t = this.physics.carRideActive ? this.physics.carRideT : 0.02 + Math.sin(this.time * 1.2) * 0.01;
      const pos = this.carHighwayCurve.getPoint(THREE.MathUtils.clamp(t, 0, 1), this._curvePt);
      const look = this.carHighwayCurve.getPoint(THREE.MathUtils.clamp(t + 0.03, 0, 1), this._curveLook);
      this.carMesh.position.copy(pos);
      this.carMesh.lookAt(look);
    }

    // 11. Sync Safari Boat gliding along the shimmering teal river
    if (this.safariBoatMesh) {
      const t = this.physics.safariBoatT;
      const pos = this.safariRiverCurve.getPoint(t, this._curvePt);
      const next = this.safariRiverCurve.getPoint((t + 0.02) % 1.0, this._curveLook);
      this.safariBoatMesh.position.set(pos.x, 0.14 + Math.sin(this.time * 3.2) * 0.03, pos.z);
      this.safariBoatMesh.lookAt(next.x, 0.14, next.z);
    }
    if (this.riverMat) {
      this.riverMat.emissiveIntensity = 0.62 + Math.sin(this.time * 2.6) * 0.14;
    }

    // 11b. Rotate whimsical Googie marquee starbursts & drift magical park motes
    this.marqueeStarbursts.forEach((star, i) => {
      star.rotation.z = this.time * (i === 1 ? 0.55 : -0.45) + i;
      const s = 1.0 + Math.sin(this.time * 3.2 + i * 1.4) * 0.08;
      star.scale.setScalar(s);
    });
    if (this.ambientMotes) {
      this.ambientMotes.rotation.y = Math.sin(this.time * 0.18) * 0.08;
      this.ambientMotes.position.y = Math.sin(this.time * 1.1) * 0.25;
    }

    // 11b2. Animate 3D Storm Rain streaks during Thunderstorm
    if (this.stormRain) {
      const rainMat = this.stormRain.material as THREE.PointsMaterial;
      const isStorm = this.physics.parkStatus === 'storm' && this.physics.mode === 'afternoon';
      rainMat.opacity = THREE.MathUtils.lerp(rainMat.opacity, isStorm ? 0.68 : 0.0, dt * 4);
      if (rainMat.opacity > 0.02) {
        const posAttr = this.stormRain.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < posAttr.count; i++) {
          let y = posAttr.getY(i) - dt * 22.0;
          let x = posAttr.getX(i) - dt * 3.2;
          if (y < 0.2) {
            y = 14.0 + Math.random() * 2.0;
            x = (Math.random() - 0.5) * 26.0;
          }
          posAttr.setXYZ(i, x, y, posAttr.getZ(i));
        }
        posAttr.needsUpdate = true;
      }
    }

    // 11c. Update 8 New Playfield Theme Park Rides & Dynamic Attraction Signs
    this.playfieldRidesHandle.update(dt, this.time, this.physics);

    // 11d. Update 3D Theme Park Surroundings & Dynamic Diegetic Attraction Signs
    this.parkEnv.update(dt, this.time, this.physics.mode, this.physics);

    // 12. Dynamic Lighting Transition (Sunlit Afternoon / Thunderstorm / Open Late Neon / Multiball)
    this.updateDynamicLighting(dt, this.physics.mode);

    // 13. Update Pooled Particles, Confetti, & Shockwave Rings (zero allocations!)
    for (let i = 0; i < this.particlePool.length; i++) {
      const p = this.particlePool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      if (p.drag > 0) {
        const damp = Math.exp(-p.drag * dt);
        p.vx *= damp;
        p.vz *= damp;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.rx !== 0 || p.ry !== 0 || p.rz !== 0) {
        p.mesh.rotation.x += p.rx * dt;
        p.mesh.rotation.y += p.ry * dt;
        p.mesh.rotation.z += p.rz * dt;
      }
      const lifeRatio = Math.max(0.01, p.life / p.maxLife);
      const s = lifeRatio * p.baseScale;
      if (p.kind === 'spark') {
        p.mesh.scale.set(s * 0.65, s * 1.9, s * 0.65);
      } else if (p.kind === 'confetti') {
        p.mesh.scale.set(s * 1.15, s, s * 0.85);
      } else {
        p.mesh.scale.setScalar(s);
      }
    }

    for (let i = 0; i < this.ringPool.length; i++) {
      const r = this.ringPool[i];
      if (!r.active) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const t = 1.0 - r.life / r.maxLife;
      const easeOut = 1.0 - (1.0 - t) * (1.0 - t);
      const sc = THREE.MathUtils.lerp(r.startScale, r.endScale, easeOut);
      r.mesh.scale.setScalar(sc);
      r.mat.opacity = r.maxOpacity * (1.0 - t) * (1.0 - t);
    }

    // 14. Camera framing (Slower Intro Flyover + "Welcome to Evoland!" Landing Beat OR 4-View Camera Switcher)
    const targetCamPos = this._targetCamPos.copy(this.baseCamPos);
    const targetLook = this._targetLook.copy(this.baseCamLook);

    if (this.introActive) {
      this.introElapsed += dt;

      if (this.introElapsed < this.introFlightDuration) {
        const p = THREE.MathUtils.clamp(this.introElapsed / this.introFlightDuration, 0, 1);

        // Unhurried 4-stage flyover spotlighting: Park Overview -> Mirage Funhouse -> Manor & Sky-Plunge -> E-V-O & Grand Blvd -> Land
        const waypoints: Array<{ pos: [number, number, number]; look: [number, number, number] }> = [
          { pos: [-14.5, 22.0, 24.5], look: [-1.0, 1.8, -5.0] },
          { pos: [2.2, 13.8, 10.2], look: [-0.55, 0.9, -1.5] },
          { pos: [-10.8, 12.8, 2.2], look: [-4.5, 1.4, -7.2] },
          { pos: [11.6, 15.0, 3.4], look: [0.5, 4.4, -9.8] },
          {
            pos: [this.baseCamPos.x, this.baseCamPos.y, this.baseCamPos.z],
            look: [this.baseCamLook.x, this.baseCamLook.y, this.baseCamLook.z],
          },
        ];

        const segCount = waypoints.length - 1;
        const scaled = p * segCount;
        const segIdx = Math.min(segCount - 1, Math.floor(scaled));
        const localT = scaled - segIdx;
        // Smoothstep easing for unhurried cinematic camera glide
        const ease = localT * localT * (3 - 2 * localT);
        const a = waypoints[segIdx];
        const b = waypoints[segIdx + 1];

        targetCamPos.set(
          THREE.MathUtils.lerp(a.pos[0], b.pos[0], ease),
          THREE.MathUtils.lerp(a.pos[1], b.pos[1], ease),
          THREE.MathUtils.lerp(a.pos[2], b.pos[2], ease)
        );
        targetLook.set(
          THREE.MathUtils.lerp(a.look[0], b.look[0], ease),
          THREE.MathUtils.lerp(a.look[1], b.look[1], ease),
          THREE.MathUtils.lerp(a.look[2], b.look[2], ease)
        );
      } else {
        // Celebratory "Welcome to Evoland!" landing beat — camera rests cleanly on full playfield!
        if (!this.introWelcomeFired) {
          this.introWelcomeFired = true;
          this.onIntroWelcomeBeat?.();
        }
        const beatT = THREE.MathUtils.clamp(
          (this.introElapsed - this.introFlightDuration) / this.introWelcomeDuration,
          0,
          1
        );
        // Gentle celebratory hover settle on landing
        targetCamPos.set(this.baseCamPos.x, this.baseCamPos.y + Math.sin(beatT * Math.PI) * 0.35, this.baseCamPos.z);
        targetLook.copy(this.baseCamLook);
      }

      if (this.introElapsed >= this.introDuration) {
        this.introActive = false;
      }
    } else if (this.cameraMode === 'action') {
      const primary = this.physics.balls[0];
      if (primary) {
        targetCamPos.set(
          THREE.MathUtils.clamp(primary.x * 0.28, -2.8, 2.8),
          18.2,
          20.6 + primary.z * 0.2
        );
        targetLook.set(primary.x * 0.22, 0.4, primary.z * 0.28 - 1.5);
      } else {
        targetCamPos.set(0, 18.8, 21.0);
        targetLook.set(0, 0.4, -1.5);
      }
    } else if (this.cameraMode === 'arcade') {
      // Dramatic player-standing-at-cabinet low-angle view showcasing the backglass, flippers & theme park horizon
      targetCamPos.set(0, 16.8, 25.2);
      targetLook.set(0, 0.9, -2.4);
    } else if (this.cameraMode === 'topdown') {
      // Strategic high overhead view of the full playfield, lanes & surrounding park plaza
      targetCamPos.set(0, 38.0, 4.4);
      targetLook.set(0, 0.1, -1.1);
    }

    const lerpRate = this.introActive ? Math.min(1, dt * 8) : Math.min(1, dt * 6);
    this.smoothCamPos.lerp(targetCamPos, lerpRate);
    this.currentCamLook.lerp(targetLook, lerpRate);

    // Smooth, punchy, damped trauma camera shake projected onto camera-local right/up axes
    this.camera.position.copy(this.smoothCamPos);
    this._shakenLook.copy(this.currentCamLook);

    if (this.shakeTrauma > 0.001 || Math.abs(this.shakeKickX) > 0.001 || Math.abs(this.shakeKickY) > 0.001) {
      this.shakeTime += dt;
      const modeScale = this.introActive
        ? 0
        : this.cameraMode === 'arcade'
        ? 0.78
        : this.cameraMode === 'action'
        ? 0.85
        : this.cameraMode === 'topdown'
        ? 1.15
        : 1.0;

      if (modeScale > 0) {
        const power = this.shakeTrauma * this.shakeTrauma;
        const oscX = Math.sin(this.shakeTime * 54.0) * 0.62 + Math.sin(this.shakeTime * 91.0 + 1.1) * 0.38;
        const oscY = Math.cos(this.shakeTime * 49.0 + 0.6) * 0.6 + Math.sin(this.shakeTime * 83.0 + 2.3) * 0.4;
        const offRight = (oscX * power * 0.82 + this.shakeKickX * 0.42) * modeScale;
        const offUp = (oscY * power * 0.58 + this.shakeKickY * 0.34) * modeScale;

        // Build orthonormal camera-local right & up axes so shake works identically in every camera mode (incl. topdown)
        this._shakeFwd.subVectors(this.currentCamLook, this.smoothCamPos).normalize();
        this._shakeRight.set(0, 1, 0).cross(this._shakeFwd);
        if (this._shakeRight.lengthSq() < 1e-4) {
          this._shakeRight.set(1, 0, 0);
        } else {
          this._shakeRight.normalize();
        }
        this._shakeUp.crossVectors(this._shakeFwd, this._shakeRight).normalize();

        this.camera.position.addScaledVector(this._shakeRight, offRight);
        this.camera.position.addScaledVector(this._shakeUp, offUp);
        this._shakenLook.addScaledVector(this._shakeRight, offRight * 0.35);
        this._shakenLook.addScaledVector(this._shakeUp, offUp * 0.35);
      }

      // Smooth damped decay to exact zero (no jitter tail)
      const kickDecay = Math.exp(-16.0 * dt);
      this.shakeKickX *= kickDecay;
      this.shakeKickY *= kickDecay;
      this.shakeTrauma = Math.max(0, this.shakeTrauma * Math.exp(-3.4 * dt) - dt * 1.15);
      if (this.shakeTrauma < 0.002) {
        this.shakeTrauma = 0;
        this.shakeKickX = 0;
        this.shakeKickY = 0;
      }
    }

    this.camera.lookAt(this._shakenLook);
  }

  private lerpColorHex(target: THREE.Color, hex: number, alpha: number): void {
    this._cTmp.setHex(hex);
    target.lerp(this._cTmp, alpha);
  }

  private updateDynamicLighting(dt: number, mode: LightingMode): void {
    const starMat = this.starField.material as THREE.PointsMaterial;
    const motesMat = this.ambientMotes.material as THREE.PointsMaterial;
    const parkStatus = this.physics.parkStatus;
    const a25 = Math.min(1, dt * 2.5);
    const a30 = Math.min(1, dt * 3.0);

    const targetDirPos = this._targetCamPos.set(12, 26, 14);
    let targetGroundHex = 0x1a688c;

    if (mode === 'afternoon' && parkStatus === 'sunset') {
      // Warm Golden Sunset: amber-coral-pink sky, low dramatic sun angle & harmonious Googie neon glow
      this.targetSkyColor.setHex(0xd96b52);
      targetDirPos.set(-22, 13, -10);
      targetGroundHex = 0x452c5e;
      this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, 1.48, a25);
      this.lerpColorHex(this.hemiLight.color, 0xffb88c, a25);
      this.dirLight.intensity = THREE.MathUtils.lerp(this.dirLight.intensity, 2.35, a25);
      this.lerpColorHex(this.dirLight.color, 0xffa05c, a25);
      this.lerpColorHex(this.modeLightLeft.color, 0xff5e7e, a30);
      this.lerpColorHex(this.modeLightRight.color, 0x2dd4bf, a30);
      this.lerpColorHex(this.backglassLight.color, 0xffb85c, a30);
      this.lerpColorHex(this.bgArtMat.color, 0xffe2c6, a25);
      this.lerpColorHex(this.bgArtMat.emissive, 0xff8a5b, a25);
      this.bgArtMat.emissiveIntensity = THREE.MathUtils.lerp(this.bgArtMat.emissiveIntensity, 0.42, a25);
      starMat.opacity = THREE.MathUtils.lerp(starMat.opacity, 0.36, dt * 2);
      motesMat.opacity = THREE.MathUtils.lerp(motesMat.opacity, 0.78, dt * 2);
      this.lerpColorHex(motesMat.color, 0xffb36b, a25);
    } else if (mode === 'afternoon' && parkStatus === 'storm') {
      // Dramatic Passing Thunderstorm with occasional lightning & vivid indoor neon
      const flash = this.physics.lightningFlash;
      this.targetSkyColor.setHex(flash > 0.35 ? 0x4b6396 : 0x1b2a4a);
      targetGroundHex = 0x152542;
      this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, 1.15 + flash * 1.4, Math.min(1, dt * 4.5));
      this.lerpColorHex(this.hemiLight.color, 0x93c5fd, a30);
      this.dirLight.intensity = THREE.MathUtils.lerp(this.dirLight.intensity, 1.3 + flash * 2.2, Math.min(1, dt * 5));
      this.lerpColorHex(this.dirLight.color, 0xdbeafe, a30);
      this.lerpColorHex(this.modeLightLeft.color, 0x818cf8, a30);
      this.lerpColorHex(this.modeLightRight.color, 0x22d3ee, a30);
      this.lerpColorHex(this.backglassLight.color, 0x93c5fd, a30);
      this.lerpColorHex(this.bgArtMat.color, 0xa5b4fc, a25);
      this.lerpColorHex(this.bgArtMat.emissive, 0x6366f1, a25);
      this.bgArtMat.emissiveIntensity = THREE.MathUtils.lerp(this.bgArtMat.emissiveIntensity, 0.45, a25);
      starMat.opacity = THREE.MathUtils.lerp(starMat.opacity, 0.25, dt * 2);
      motesMat.opacity = THREE.MathUtils.lerp(motesMat.opacity, 0.35, dt * 2);
      this.lerpColorHex(motesMat.color, 0x38e8ff, a25);
    } else if (mode === 'afternoon' && parkStatus === 'open_late') {
      // Late-Night Extended Hours: Starlit Googie Neon Night!
      this.targetSkyColor.setHex(0x0c1646);
      targetGroundHex = 0x1c1846;
      this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, 1.45, a25);
      this.lerpColorHex(this.hemiLight.color, 0xc4b5fd, a25);
      this.dirLight.intensity = THREE.MathUtils.lerp(this.dirLight.intensity, 1.75, a25);
      this.lerpColorHex(this.dirLight.color, 0xfef08a, a25);
      this.lerpColorHex(this.modeLightLeft.color, 0xff5ec4, a30);
      this.lerpColorHex(this.modeLightRight.color, 0xfbbf24, a30);
      this.lerpColorHex(this.backglassLight.color, 0xff85d0, a30);
      this.lerpColorHex(this.bgArtMat.color, 0xd8b4fe, a25);
      this.lerpColorHex(this.bgArtMat.emissive, 0xff5ec4, a25);
      this.bgArtMat.emissiveIntensity = THREE.MathUtils.lerp(this.bgArtMat.emissiveIntensity, 0.58, a25);
      starMat.opacity = THREE.MathUtils.lerp(starMat.opacity, 0.94, dt * 2);
      motesMat.opacity = THREE.MathUtils.lerp(motesMat.opacity, 0.92, dt * 2);
      this.lerpColorHex(motesMat.color, 0xff5ec4, a25);
    } else if (mode === 'afternoon') {
      // Sunlit Cerulean & Googie Neon afternoon
      this.targetSkyColor.setHex(0x2884d8);
      targetGroundHex = 0x1a688c;
      this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, 1.55, a25);
      this.lerpColorHex(this.hemiLight.color, 0xa5ebff, a25);
      this.dirLight.intensity = THREE.MathUtils.lerp(this.dirLight.intensity, 2.25, a25);
      this.lerpColorHex(this.dirLight.color, 0xfff5dc, a25);
      this.lerpColorHex(this.modeLightLeft.color, 0xff7a66, a30);
      this.lerpColorHex(this.modeLightRight.color, 0x2dd4bf, a30);
      this.lerpColorHex(this.backglassLight.color, 0xffe4a8, a30);
      this.lerpColorHex(this.bgArtMat.color, 0xffffff, a25);
      this.lerpColorHex(this.bgArtMat.emissive, 0xc8f0ff, a25);
      this.bgArtMat.emissiveIntensity = THREE.MathUtils.lerp(this.bgArtMat.emissiveIntensity, 0.28, a25);
      starMat.opacity = THREE.MathUtils.lerp(starMat.opacity, 0.12, dt * 2);
      motesMat.opacity = THREE.MathUtils.lerp(motesMat.opacity, 0.55, dt * 2);
      this.lerpColorHex(motesMat.color, 0xfde68a, a25);
    } else if (mode === 'fright_night') {
      // Dramatic starlit twilight indigo with vivid Googie neon glow
      this.targetSkyColor.setHex(0x0a1338);
      targetGroundHex = 0x181440;
      this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, 1.2, a25);
      this.lerpColorHex(this.hemiLight.color, 0x6366f1, a25);
      this.dirLight.intensity = THREE.MathUtils.lerp(this.dirLight.intensity, 1.45, a25);
      this.lerpColorHex(this.dirLight.color, 0xc7d2fe, a25);
      this.lerpColorHex(this.modeLightLeft.color, 0xa78bfa, a30);
      this.lerpColorHex(this.modeLightRight.color, 0x2dd4bf, a30);
      this.lerpColorHex(this.backglassLight.color, 0x818cf8, a30);
      this.lerpColorHex(this.bgArtMat.color, 0x6e85c8, a25);
      this.lerpColorHex(this.bgArtMat.emissive, 0x6366f1, a25);
      this.bgArtMat.emissiveIntensity = THREE.MathUtils.lerp(this.bgArtMat.emissiveIntensity, 0.55, a25);
      starMat.opacity = THREE.MathUtils.lerp(starMat.opacity, 0.92, dt * 2);
      motesMat.opacity = THREE.MathUtils.lerp(motesMat.opacity, 0.85, dt * 2);
      this.lerpColorHex(motesMat.color, 0x5eead4, a25);
    } else if (mode === 'tycoon_rush') {
      // VIP Coaster Rush 4-Ball Gala: radiant royal sapphire night with shimmering gold & mint spotlights!
      this.targetSkyColor.setHex(0x0a1e4e);
      targetGroundHex = 0x18305a;
      this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, 1.55, a25);
      this.lerpColorHex(this.hemiLight.color, 0x99f6e4, a25);
      this.dirLight.intensity = THREE.MathUtils.lerp(this.dirLight.intensity, 2.0, a25);
      this.lerpColorHex(this.dirLight.color, 0xfef08a, a25);
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 2.2);
      this.lerpColorHex(this.modeLightLeft.color, pulse > 0.5 ? 0x5eead4 : 0xfde047, dt * 2.4);
      this.lerpColorHex(this.modeLightRight.color, pulse > 0.5 ? 0xfde047 : 0xff6b5b, dt * 2.4);
      this.lerpColorHex(this.backglassLight.color, pulse > 0.5 ? 0x5eead4 : 0xfde68a, dt * 2.4);
      this.lerpColorHex(this.bgArtMat.color, 0x93c5fd, a25);
      this.lerpColorHex(this.bgArtMat.emissive, 0x5eead4, a25);
      this.bgArtMat.emissiveIntensity = THREE.MathUtils.lerp(this.bgArtMat.emissiveIntensity, 0.66, a25);
      starMat.opacity = THREE.MathUtils.lerp(starMat.opacity, 0.98, dt * 2);
      motesMat.opacity = THREE.MathUtils.lerp(motesMat.opacity, 0.98, dt * 2);
      this.lerpColorHex(motesMat.color, 0x5eead4, a25);
    } else {
      // Graduate Day starlit night celebration with warm gold & coral fireworks!
      this.targetSkyColor.setHex(0x091a44);
      targetGroundHex = 0x1d2450;
      this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, 1.5, a25);
      this.lerpColorHex(this.hemiLight.color, 0x93c5fd, a25);
      this.dirLight.intensity = THREE.MathUtils.lerp(this.dirLight.intensity, 1.9, a25);
      this.lerpColorHex(this.dirLight.color, 0xfef3c7, a25);
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 1.4);
      this.lerpColorHex(this.modeLightLeft.color, pulse > 0.5 ? 0xfbbf24 : 0xff6b5b, dt * 1.8);
      this.lerpColorHex(this.modeLightRight.color, pulse > 0.5 ? 0x2dd4bf : 0xfbbf24, dt * 1.8);
      this.lerpColorHex(this.backglassLight.color, pulse > 0.5 ? 0xfde68a : 0xff8a75, dt * 1.8);
      this.lerpColorHex(this.bgArtMat.color, 0x7c96d4, a25);
      this.lerpColorHex(this.bgArtMat.emissive, 0xfde68a, a25);
      this.bgArtMat.emissiveIntensity = THREE.MathUtils.lerp(this.bgArtMat.emissiveIntensity, 0.62, a25);
      starMat.opacity = THREE.MathUtils.lerp(starMat.opacity, 0.98, dt * 2);
      motesMat.opacity = THREE.MathUtils.lerp(motesMat.opacity, 0.95, dt * 2);
      this.lerpColorHex(motesMat.color, 0xfbbf24, a25);
    }

    this.lerpColorHex(this.hemiLight.groundColor, targetGroundHex, a25);
    this.dirLight.position.lerp(targetDirPos, a25);

    // Celebratory lighting pulse during the 3-2-1 Multiball launch countdown (smooth, readable glow)
    if (this.physics.multiballCountdownActive) {
      const wave = 0.5 + 0.5 * Math.sin(this.time * 5.5);
      const isFright = this.physics.multiballCountdownMode === 'fright_night';
      const isTycoon = this.physics.multiballCountdownMode === 'tycoon_rush';
      this.modeLightLeft.intensity = 40 + wave * 24;
      this.modeLightRight.intensity = 40 + (1 - wave) * 24;
      this.backglassLight.intensity = 44 + wave * 20;
      this.lerpColorHex(this.modeLightLeft.color, isTycoon ? 0x5eead4 : isFright ? 0xc084fc : 0xfde047, dt * 3.0);
      this.lerpColorHex(this.modeLightRight.color, isTycoon ? 0xfde047 : isFright ? 0x34d399 : 0x2dd4bf, dt * 3.0);
    } else {
      this.modeLightLeft.intensity = THREE.MathUtils.lerp(this.modeLightLeft.intensity, 36, a30);
      this.modeLightRight.intensity = THREE.MathUtils.lerp(this.modeLightRight.intensity, 38, a30);
      this.backglassLight.intensity = THREE.MathUtils.lerp(this.backglassLight.intensity, 42, a30);
    }

    this.updateNightLightShow(dt, mode);

    this.currentSkyColor.lerp(this.targetSkyColor, a25);
    this.scene.background = this.currentSkyColor;
    (this.scene.fog as THREE.FogExp2).color.copy(this.currentSkyColor);
  }

  private buildNightLightShow(): void {
    // Sweeping multicolored light-show accent light gliding over the playfield at night
    this.nightSweepLight = new THREE.PointLight(0x00f5ff, 0, 28, 2);
    this.nightSweepLight.position.set(0, 6.2, -2.0);
    this.scene.add(this.nightSweepLight);

    // 8 volumetric additive-blended sweeping laser beams from backglass towers, Googie arches & park landmarks
    const outerGeo = new THREE.CylinderGeometry(0.68, 0.05, 36, 10, 1, true);
    outerGeo.translate(0, 18, 0);
    const coreGeo = new THREE.CylinderGeometry(0.14, 0.02, 36, 8, 1, true);
    coreGeo.translate(0, 18, 0);

    const laserSpecs = [
      // Backglass left & right towers sweeping forward over the table & sky
      { pos: [-8.4, 8.2, -12.6], baseRotX: 0.62, baseRotZ: -0.36, ampX: 0.34, ampZ: 0.42, spX: 0.95, spZ: 0.72, ph: 0.0, hue: 0.52 },
      { pos: [8.4, 8.2, -12.6], baseRotX: 0.62, baseRotZ: 0.36, ampX: 0.34, ampZ: 0.42, spX: 0.88, spZ: 0.78, ph: 1.5, hue: 0.86 },
      // Mid-backglass dual skyward fan lasers
      { pos: [-4.2, 10.6, -13.0], baseRotX: 0.22, baseRotZ: -0.25, ampX: 0.28, ampZ: 0.52, spX: 1.15, spZ: 0.65, ph: 0.7, hue: 0.14 },
      { pos: [4.2, 10.6, -13.0], baseRotX: 0.22, baseRotZ: 0.25, ampX: 0.28, ampZ: 0.52, spX: 1.08, spZ: 0.69, ph: 2.3, hue: 0.46 },
      // Outer left & right Googie park arches sweeping diagonally over the pinball playfield
      { pos: [-14.2, 3.8, -5.5], baseRotX: 0.18, baseRotZ: -0.78, ampX: 0.44, ampZ: 0.26, spX: 0.82, spZ: 1.05, ph: 3.1, hue: 0.78 },
      { pos: [14.8, 3.8, -5.5], baseRotX: 0.18, baseRotZ: 0.78, ampX: 0.44, ampZ: 0.26, spX: 0.86, spZ: 1.02, ph: 4.4, hue: 0.96 },
      // Far left Ferris wheel & right Observation Spire sky searchlights
      { pos: [-21.5, 10.5, -17.5], baseRotX: 0.15, baseRotZ: -0.45, ampX: 0.22, ampZ: 0.38, spX: 0.58, spZ: 0.62, ph: 1.1, hue: 0.56 },
      { pos: [22.8, 12.2, -14.5], baseRotX: 0.15, baseRotZ: 0.45, ampX: 0.22, ampZ: 0.38, spX: 0.64, spZ: 0.55, ph: 3.7, hue: 0.12 },
    ];

    for (const spec of laserSpecs) {
      const pivot = new THREE.Group();
      pivot.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);

      const outerMat = new THREE.MeshBasicMaterial({
        color: 0x00f5ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      });
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      });

      const outerMesh = new THREE.Mesh(outerGeo, outerMat);
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      pivot.add(outerMesh, coreMesh);
      pivot.visible = false;
      this.scene.add(pivot);

      this.nightLasers.push({
        pivot,
        outerMat,
        coreMat,
        baseRotX: spec.baseRotX,
        baseRotZ: spec.baseRotZ,
        sweepAmpX: spec.ampX,
        sweepAmpZ: spec.ampZ,
        speedX: spec.spX,
        speedZ: spec.spZ,
        phase: spec.ph,
        hueOffset: spec.hue,
      });
    }
  }

  private updateNightLightShow(dt: number, mode: LightingMode): void {
    const parkStatus = this.physics.parkStatus;
    const isNight =
      mode === 'graduate_day' ||
      mode === 'tycoon_rush' ||
      mode === 'fright_night' ||
      (mode === 'afternoon' && parkStatus === 'open_late');
    const isSunset = mode === 'afternoon' && parkStatus === 'sunset';

    const targetShow = isNight ? 1.0 : isSunset ? 0.18 : 0.0;
    this.nightShowIntensity = THREE.MathUtils.lerp(this.nightShowIntensity, targetShow, Math.min(1, dt * 2.4));

    const show = this.nightShowIntensity;
    const active = show > 0.015;

    // Animate sweeping volumetric multicolored lasers
    for (let i = 0; i < this.nightLasers.length; i++) {
      const l = this.nightLasers[i];
      l.pivot.visible = active;
      if (!active) continue;

      l.pivot.rotation.x = l.baseRotX + Math.sin(this.time * l.speedX + l.phase) * l.sweepAmpX;
      l.pivot.rotation.z = l.baseRotZ + Math.cos(this.time * l.speedZ + l.phase * 1.3) * l.sweepAmpZ;

      const hue = (l.hueOffset + this.time * 0.11 + i * 0.07) % 1.0;
      l.outerMat.color.setHSL(hue, 0.96, 0.56);
      l.coreMat.color.setHSL(hue, 0.72, 0.86);

      const shimmer = 0.82 + 0.18 * Math.sin(this.time * 5.2 + i * 1.4);
      l.outerMat.opacity = show * 0.32 * shimmer;
      l.coreMat.opacity = show * 0.54 * shimmer;
    }

    // Sweeping multicolored neon light over the playfield at night
    if (this.nightSweepLight) {
      this.nightSweepLight.intensity = show * (mode === 'fright_night' ? 34 : 46);
      if (active) {
        this.nightSweepLight.position.set(
          Math.sin(this.time * 1.35) * 6.2,
          5.8 + Math.cos(this.time * 1.1) * 1.1,
          -2.5 + Math.cos(this.time * 0.92) * 5.8
        );
        this.nightSweepLight.color.setHSL((this.time * 0.14) % 1.0, 0.95, 0.58);
      }
    }

    // Multicolored neon rail light-show cycling on the cabinet edges at night
    if (this.cabinetNeonMintMat && this.cabinetNeonCoralMat) {
      if (isNight) {
        const h1 = (this.time * 0.16) % 1.0;
        const h2 = (h1 + 0.5) % 1.0;
        this.cabinetNeonMintMat.emissive.setHSL(h1, 0.95, 0.55);
        this.cabinetNeonCoralMat.emissive.setHSL(h2, 0.95, 0.55);
        this.cabinetNeonMintMat.emissiveIntensity = 2.4 + Math.sin(this.time * 4.5) * 0.45;
        this.cabinetNeonCoralMat.emissiveIntensity = 2.4 + Math.cos(this.time * 4.5) * 0.45;
      } else {
        this.lerpColorHex(this.cabinetNeonMintMat.emissive, 0x2dd4bf, Math.min(1, dt * 3));
        this.lerpColorHex(this.cabinetNeonCoralMat.emissive, 0xff6b5b, Math.min(1, dt * 3));
        const baseInt = isSunset ? 2.05 : 1.75;
        this.cabinetNeonMintMat.emissiveIntensity = THREE.MathUtils.lerp(
          this.cabinetNeonMintMat.emissiveIntensity,
          baseInt,
          Math.min(1, dt * 3)
        );
        this.cabinetNeonCoralMat.emissiveIntensity = THREE.MathUtils.lerp(
          this.cabinetNeonCoralMat.emissiveIntensity,
          baseInt,
          Math.min(1, dt * 3)
        );
      }
    }

    // Slightly boost bloom glow during nighttime laser & fireworks shows so neon pops cleanly
    if (this.bloomPass) {
      const targetBloom = isNight ? 0.28 : isSunset ? 0.21 : 0.16;
      this.bloomPass.strength = THREE.MathUtils.lerp(this.bloomPass.strength, targetBloom, Math.min(1, dt * 2.5));
    }
  }

  /** the WebXR kit, when the table runs in a headset (see tables-src/xrkit) */
  public xr: XRKit | null = null;

  public render(): void {
    if (this.xr?.active) {
      this.xr.update();
      this.xr.render();
      return;
    }
    this.composer.render();
  }

  public resize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    const aspect = w / h;
    this.camera.aspect = aspect;

    // Responsive face-on full-table framing: higher & more centered so the entire playfield,
    // backglass, and Evoland park surroundings are cleanly visible in a single view.
    if (aspect < 1.1) {
      this.baseCamPos.set(0, 36.5, 23.2);
      this.baseCamLook.set(0, 0.2, -0.9);
    } else if (aspect < 1.45) {
      this.baseCamPos.set(0, 32.0, 20.2);
      this.baseCamLook.set(0, 0.35, -1.0);
    } else {
      this.baseCamPos.set(0, 30.8, 19.0);
      this.baseCamLook.set(0, 0.35, -0.9);
    }

    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    if (this.bloomPass) {
      this.bloomPass.setSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
    }
  }
}
