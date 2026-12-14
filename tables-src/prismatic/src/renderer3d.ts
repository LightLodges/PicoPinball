import * as THREE from 'three';
import type { XRKit } from '../../xrkit/xrkit';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { EVO_ART_CATALOG, GAME_MODES, MAX_BALLS_PER_GAME, PLUNGER_LEFT_WALL, PLUNGER_X, TABLE_H, TABLE_W, getArtById, getArtStyleById, getGameModeById, getWireframeArtById } from './config';
import { PinballTableEngine, SKILL_SHOT_SWEET_MAX, SKILL_SHOT_SWEET_MIN } from './physics';
import {
  BackglassTitleRig,
  CenterpieceSculptureRig,
  PrismaticTitleRig,
  buildBackglassTitleLetters,
  buildCenterpieceSculpture,
  buildPrismaticTopper,
} from './sculpture3d';
import { RampDef, VideoModeState } from './types';

export type CameraMode = 'arcade' | 'low' | 'high';

const S = 0.02; // 540px -> 10.8u wide, 900px -> 18.0u long
const BOARD_W = TABLE_W * S;
const BOARD_H = TABLE_H * S;
const RAMP_PEAK_HEIGHTS = [1.55, 2.05, 2.45];

function wx(px: number): number {
  return (px - TABLE_W * 0.5) * S;
}

function wz(py: number): number {
  return (py - TABLE_H * 0.5) * S;
}

function rampElevation(t: number, peakHeight: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 0.09 + Math.sin(Math.pow(clamped, 0.72) * Math.PI) * peakHeight;
}

function makeTextTexture(
  text: string,
  opts: {
    size?: number;
    bg?: string;
    fg?: string;
    border?: string;
    fontSize?: number;
    subtext?: string;
    circular?: boolean;
  } = {}
): THREE.CanvasTexture {
  const size = opts.size ?? 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  if (opts.circular) {
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.46, 0, Math.PI * 2);
    ctx.fillStyle = opts.bg ?? '#101426';
    ctx.fill();
    if (opts.border) {
      ctx.lineWidth = size * 0.05;
      ctx.strokeStyle = opts.border;
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = opts.bg ?? '#101426';
    ctx.fillRect(0, 0, size, size);
    if (opts.border) {
      ctx.lineWidth = size * 0.06;
      ctx.strokeStyle = opts.border;
      ctx.strokeRect(size * 0.04, size * 0.04, size * 0.92, size * 0.92);
    }
  }

  ctx.fillStyle = opts.fg ?? '#ffffff';
  ctx.font = `bold ${opts.fontSize ?? Math.round(size * 0.42)}px Audiowide, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, size / 2, opts.subtext ? size * 0.44 : size * 0.52);

  if (opts.subtext) {
    ctx.font = `bold ${Math.round(size * 0.14)}px ChakraPetch, sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.fillText(opts.subtext, size / 2, size * 0.72);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makePrismaticBumperArtTexture(
  label: string,
  accentHex: string,
  diagramKind: 'prism' | 'wave' | 'diamond'
): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  // Deep obsidian-crystal radial backdrop
  const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, size * 0.48);
  bg.addColorStop(0, '#1e2c52');
  bg.addColorStop(0.55, '#0b1228');
  bg.addColorStop(1, '#050814');
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.47, 0, Math.PI * 2);
  ctx.fillStyle = bg;
  ctx.fill();

  // Concentric optical-instrument degree ring & ticks
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.41, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r0 = i % 6 === 0 ? size * 0.35 : size * 0.38;
    const r1 = size * 0.425;
    ctx.strokeStyle = i % 6 === 0 ? accentHex : 'rgba(255,255,255,0.34)';
    ctx.lineWidth = i % 6 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  // Unique scientific optical-art diagram per bumper
  const spec = ['#ff1744', '#ffd400', '#39ff14', '#00e5ff', '#d500f9'];
  if (diagramKind === 'prism') {
    // Incoming white ray + triangular prism + rainbow dispersion fan
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(30, cy + 28);
    ctx.lineTo(cx - 26, cy + 2);
    ctx.stroke();

    spec.forEach((col, i) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx + 22, cy - 8 + i * 5);
      ctx.lineTo(size - 24, cy - 42 + i * 22);
      ctx.stroke();
    });

    ctx.beginPath();
    ctx.moveTo(cx, cy - 58);
    ctx.lineTo(cx + 50, cy + 36);
    ctx.lineTo(cx - 50, cy + 36);
    ctx.closePath();
    ctx.fillStyle = 'rgba(0, 229, 255, 0.22)';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.stroke();
  } else if (diagramKind === 'wave') {
    // Concentric optical interference ripples + spectral sine wave
    spec.forEach((col, i) => {
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 24 + i * 16, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = 36; x <= size - 36; x += 4) {
      const y = cy + Math.sin(((x - 36) / (size - 72)) * Math.PI * 4) * 26;
      if (x === 36) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  } else {
    // Faceted crystal diamond + radial refraction vectors
    spec.forEach((col, i) => {
      const a = (i / spec.length) * Math.PI * 2 - Math.PI / 2;
      ctx.strokeStyle = col;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * 86, cy + Math.sin(a) * 86);
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.moveTo(cx, cy - 56);
    ctx.lineTo(cx + 52, cy);
    ctx.lineTo(cx, cy + 56);
    ctx.lineTo(cx - 52, cy);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 46, 147, 0.24)';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  // Outer prismatic border ring
  const ringGrad = ctx.createLinearGradient(0, 0, size, size);
  ringGrad.addColorStop(0, '#ff1744');
  ringGrad.addColorStop(0.25, '#ffd400');
  ringGrad.addColorStop(0.5, '#39ff14');
  ringGrad.addColorStop(0.75, '#00e5ff');
  ringGrad.addColorStop(1, '#d500f9');
  ctx.strokeStyle = ringGrad;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.455, 0, Math.PI * 2);
  ctx.stroke();

  // High-contrast drop-shadowed typography integrated directly over the optical art (no dark box/outline)
  ctx.font = 'bold 36px Audiowide, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(4, 6, 16, 0.85)';
  ctx.strokeText(label, cx, cy + 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, cx, cy + 1);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makePrismaticSlingshotArtTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#140b2e');
  bg.addColorStop(0.5, '#1d1042');
  bg.addColorStop(1, '#091832');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Diagonal prismatic spectrum bands
  const cols = ['#ff1744', '#ff7b00', '#ffd400', '#39ff14', '#00e5ff', '#7c4dff', '#ff2e93'];
  cols.forEach((col, i) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = 12;
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.moveTo(-40 + i * 44, size + 20);
    ctx.lineTo(140 + i * 44, -20);
    ctx.stroke();
  });
  ctx.globalAlpha = 1;

  // Fine scientific optical reticle grid overlay
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  for (let g = 32; g < size; g += 32) {
    ctx.beginPath();
    ctx.moveTo(g, 0);
    ctx.lineTo(g, size);
    ctx.moveTo(0, g);
    ctx.lineTo(size, g);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.65, 0.65);
  tex.needsUpdate = true;
  return tex;
}

interface BumperVisual {
  group: THREE.Group;
  capMat: THREE.MeshStandardMaterial;
  skirtMat: THREE.MeshStandardMaterial;
  light: THREE.PointLight;
}

interface TargetVisual {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  baseY: number;
  floorLedMat: THREE.MeshStandardMaterial;
}

interface RolloverVisual {
  lensMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshStandardMaterial;
}

interface TrapDoorVisual {
  lidPivot: THREE.Group;
  ringMat: THREE.MeshStandardMaterial;
  pitMat: THREE.MeshBasicMaterial;
  currentAngle: number;
  wheelGroup?: THREE.Group;
  crystalMats?: THREE.MeshStandardMaterial[];
}

interface PortalVisual {
  outerRing: THREE.Mesh;
  innerRing: THREE.Mesh;
  vortexMesh: THREE.Mesh;
  outerMat: THREE.MeshStandardMaterial;
  vortexMat: THREE.MeshBasicMaterial;
}

interface RampVisual {
  bedMat: THREE.MeshStandardMaterial;
  railMats: THREE.MeshStandardMaterial[];
  archMat: THREE.MeshStandardMaterial;
  chaseLeds: THREE.MeshStandardMaterial[];
  peakHeight: number;
}

interface SlingshotVisual {
  capMat: THREE.MeshStandardMaterial;
  bandMat: THREE.MeshStandardMaterial;
}

interface SideLanePostVisual {
  postGroup: THREE.Group;
  capMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshStandardMaterial;
  baseLedMat: THREE.MeshStandardMaterial;
}

interface HighContrastBallRig {
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshPhysicalMaterial;
  shadowDisc: THREE.Mesh;
}

export class PrismaticTableRenderer3D {
  private renderer: THREE.WebGLRenderer;
  /** the WebXR kit, when the table runs in a headset (see tables-src/xrkit) */
  public xr: XRKit | null = null;
  /** the cabinet legs (VR stances stretch them to the room floor) */
  public readonly cabinetLegs: THREE.Mesh[] = [];
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;

  private hudCanvas: HTMLCanvasElement;
  private hudCtx: CanvasRenderingContext2D;
  private viewW = 800;
  private viewH = 700;

  public cameraMode: CameraMode = 'arcade';
  public onArtImageLoaded?: (artId: string, img: HTMLImageElement) => void;

  // Loaded Artwork Textures
  private artTextures = new Map<string, THREE.Texture>();
  private playfieldTextures = new Map<string, THREE.Texture>();
  private artBladeTextures = new Map<string, THREE.Texture>();
  private loadedArtImages = new Map<string, HTMLImageElement>();
  private currentBackglassId = '';
  private currentCityId = '';
  private currentArtStyleId = '';

  // Dynamic materials & scene refs
  private tableGroup = new THREE.Group();
  private cabinetChromeMat!: THREE.MeshStandardMaterial;
  private ridgedChromeMat!: THREE.MeshStandardMaterial;
  private backglassMat!: THREE.MeshStandardMaterial;
  private playfieldFloorMat!: THREE.MeshStandardMaterial;
  private artBladeLeftMat!: THREE.MeshStandardMaterial;
  private artBladeRightMat!: THREE.MeshStandardMaterial;
  private backdropMat!: THREE.MeshBasicMaterial;
  private accentOverheadLight!: THREE.PointLight;
  private frontRimLight!: THREE.PointLight;
  private leftCabinetLight!: THREE.PointLight;
  private rightCabinetLight!: THREE.PointLight;
  private underglowLeft!: THREE.PointLight;
  private underglowRight!: THREE.PointLight;
  private ballLight!: THREE.PointLight;
  private labradoriteMat!: THREE.MeshPhysicalMaterial;

  // 3D PRISMATIC Topper & Backglass Title + Centerpiece Sculpture
  private topperRig!: PrismaticTitleRig;
  private backglassTitleRig!: BackglassTitleRig;
  private sculptureRig!: CenterpieceSculptureRig;

  // Neon color-changing trim materials (tuned crisp, not over-glowy)
  private topNeonMat!: THREE.MeshStandardMaterial;
  private midNeonMat!: THREE.MeshStandardMaterial;
  private leftRailNeonMat!: THREE.MeshStandardMaterial;
  private rightRailNeonMat!: THREE.MeshStandardMaterial;
  private apronStripMats: THREE.MeshStandardMaterial[] = [];
  private frontPlaqueBorderMat!: THREE.MeshPhysicalMaterial;
  private frontPlaqueFaceMat!: THREE.MeshPhysicalMaterial;

  // Perimeter Wireframe Meta-Elements (blending labradorite/aurora background with prismatic table art)
  private wireframeMetaGridMat!: THREE.LineBasicMaterial;
  private wireframeMetaArchMat!: THREE.LineBasicMaterial;
  private wireframeMetaAccentMat!: THREE.LineBasicMaterial;
  private wireframeGridLines!: THREE.LineSegments;
  private wireframeArchLines!: THREE.LineSegments;
  private wireframeAccentLines!: THREE.LineSegments;
  private floatingMetaPrisms: {
    group: THREE.Group;
    edgeMat: THREE.LineBasicMaterial;
    innerMat: THREE.MeshBasicMaterial;
    baseY: number;
    phase: number;
    spinSpeed: number;
  }[] = [];

  // Clear Table Wireframe Mode: structural cabinet cage & progressive art/shell fade refs
  private cabinetDarkMetalMat!: THREE.MeshStandardMaterial;
  private playfieldOverlayMat!: THREE.MeshBasicMaterial;
  private backdropMesh!: THREE.Mesh;
  private clearTableArtMeshes: THREE.Object3D[] = [];
  private clearTableShellMeshes: THREE.Object3D[] = [];
  private cabinetWireframeGroup!: THREE.Group;
  private cabinetWireframeMat!: THREE.LineBasicMaterial;
  private playfieldWireGridMat!: THREE.LineBasicMaterial;

  // Dynamic playfield overlay canvas
  private overlayCanvas: HTMLCanvasElement;
  private overlayCtx: CanvasRenderingContext2D;
  private overlayTex: THREE.CanvasTexture;
  private lastOverlayGrid = true;
  private lastOverlayCity = '';
  private lastOverlayMult = -1;
  private lastOverlayMag = -1;
  private lastOverlaySaver = false;
  private lastOverlayLocks = -1;
  private lastOverlayVaultRamps = -1;
  private lastOverlayVaultOpen = false;
  private lastOverlayMulti = '';
  private lastOverlayPrismatic = false;
  private lastOverlayWizard = false;
  private lastOverlayPrismWin = false;
  private lastOverlaySkillShot = false;
  private lastOverlaySkillLane = -1;
  private lastOverlayMode = '';
  private lastOverlayMouthOpen = false;
  private lastOverlayEbLit = false;
  private lastOverlayMbMult = -1;
  private lastOverlayPhysMod = '';
  private lastOverlayExtraKey = '';

  // Dynamic 3D entities (4-ball multiball pool!)
  private ballRigs: HighContrastBallRig[] = [];
  private ballTrailMeshes: THREE.Mesh[][] = [];
  private sideLanePostVisuals: SideLanePostVisual[] = [];
  private flipperGroups: THREE.Group[] = [];
  private flipperBodyMats: THREE.MeshStandardMaterial[] = [];
  private flipperStripeMats: THREE.MeshStandardMaterial[] = [];
  private lockGemMats: THREE.MeshStandardMaterial[] = [];
  private lockRingMats: THREE.MeshStandardMaterial[] = [];
  private bumperVisuals: BumperVisual[] = [];
  private popTargetVisuals: {
    group: THREE.Group;
    crystalGroup: THREE.Group;
    crystalMat: THREE.MeshStandardMaterial;
    ringMat: THREE.MeshStandardMaterial;
    haloMat: THREE.MeshBasicMaterial;
    haloMesh: THREE.Mesh;
  }[] = [];
  private targetVisuals: TargetVisual[] = [];
  private rolloverVisuals: RolloverVisual[] = [];
  private skillShotBeacons: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; baseY: number }[] = [];
  private evoBackglassBulbs: THREE.MeshStandardMaterial[] = [];
  private backglassBallCanvas!: HTMLCanvasElement;
  private backglassBallCtx!: CanvasRenderingContext2D;
  private backglassBallTex!: THREE.CanvasTexture;
  private backglassBallMat!: THREE.MeshStandardMaterial;
  private backglassLockCanvas!: HTMLCanvasElement;
  private backglassLockCtx!: CanvasRenderingContext2D;
  private backglassLockTex!: THREE.CanvasTexture;
  private backglassLockMat!: THREE.MeshStandardMaterial;
  private backglassLockPipMats: THREE.MeshStandardMaterial[] = [];
  private backglassDisplayTrimMat!: THREE.MeshStandardMaterial;
  private lastBgIndicatorKey = '';
  private backglassLedMesh!: THREE.InstancedMesh;
  private backglassLedCount = 0;
  private topperLedMesh!: THREE.InstancedMesh;
  private topperLedCount = 0;
  private railLedMesh!: THREE.InstancedMesh;
  private railLedCount = 0;
  private dynamicLightingLevel = 0;
  private bouncerPostVisuals: { ringMat: THREE.MeshStandardMaterial; capMat: THREE.MeshStandardMaterial }[] = [];
  private trapDoorVisuals: TrapDoorVisual[] = [];
  private portalVisuals: PortalVisual[] = [];
  private magneticHoldVisual: {
    outerRing: THREE.Mesh;
    midRing: THREE.Mesh;
    innerRing: THREE.Mesh;
    coreDisc: THREE.Mesh;
    outerMat: THREE.MeshStandardMaterial;
    midMat: THREE.MeshStandardMaterial;
    innerMat: THREE.MeshStandardMaterial;
    coreMat: THREE.MeshBasicMaterial;
    light: THREE.PointLight;
  } | null = null;
  private rampVisuals: RampVisual[] = [];
  private slingshotVisuals: SlingshotVisual[] = [];
  private plungerSpringMesh!: THREE.Mesh;
  private plungerRodGroup!: THREE.Group;
  private plungerTipMat!: THREE.MeshStandardMaterial;
  private plungerGaugeMats: THREE.MeshStandardMaterial[] = [];
  private plungerSweetBracketMat!: THREE.MeshStandardMaterial;
  private plungerNeedleGroup!: THREE.Group;
  private plungerNeedleMat!: THREE.MeshStandardMaterial;
  private spinnerBladeMesh!: THREE.Mesh;
  private spinnerBladeMat!: THREE.MeshStandardMaterial;
  private rightSpinnerBladeMesh!: THREE.Mesh;
  private rightSpinnerBladeMat!: THREE.MeshStandardMaterial;
  private cornerCrystalMats: THREE.MeshPhysicalMaterial[] = [];
  private prismGroup!: THREE.Group;
  private prismGlassMat!: THREE.MeshStandardMaterial;
  private prismEdgeMats: THREE.MeshStandardMaterial[] = [];
  private prismCoreMesh!: THREE.Mesh;
  private prismCoreMat!: THREE.MeshBasicMaterial;
  private prismLightGroup!: THREE.Group;
  private prismHaloMat!: THREE.MeshBasicMaterial;
  private prismInBeamMat!: THREE.MeshBasicMaterial;
  private prismSpectrumRays: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; baseHue: number; idx: number }[] = [];
  private prismCausticRays: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; baseAngle: number; idx: number }[] = [];
  private prismPointLight!: THREE.PointLight;
  private prismMultCanvas!: HTMLCanvasElement;
  private prismMultCtx!: CanvasRenderingContext2D;
  private prismMultTex!: THREE.CanvasTexture;

  // Pools for 3D shockwaves, sparks & cosmic meteor debris
  private shockwavePool: THREE.Mesh[] = [];
  private sparkPool: THREE.Mesh[] = [];
  private auroraTexture: THREE.Texture | null = null;
  private lastAuroraActive = false;
  private meteorPool: {
    group: THREE.Group;
    core: THREE.Mesh;
    coreMat: THREE.MeshStandardMaterial;
    haloMat: THREE.MeshBasicMaterial;
    tailMat: THREE.MeshBasicMaterial;
  }[] = [];

  private contextLost = false;
  private projVec = new THREE.Vector3();
  private tmpColor = new THREE.Color();

  constructor(canvas: HTMLCanvasElement, hudCanvas: HTMLCanvasElement, engine: PinballTableEngine) {
    this.hudCanvas = hudCanvas;
    const hctx = hudCanvas.getContext('2d');
    if (!hctx) throw new Error('2D HUD overlay context unavailable');
    this.hudCtx = hctx;

    // 1. WebGL Renderer
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.contextLost = true;
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
    });

    // 2. Scene & Studio Environment Reflections (makes chrome cabinet, balls & labradorite gleam!)
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x05070e);
    this.scene.fog = new THREE.FogExp2(0x060916, 0.0085);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.scene.environmentIntensity = 0.78;
    pmrem.dispose();

    // 3. Perspective Camera
    this.camera = new THREE.PerspectiveCamera(46, 1, 0.1, 140);

    // 4. Post-processing Composer (Crisp, low-glare UnrealBloomPass so neon & chrome stay sharp!)
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(800, 700), 0.08, 0.2, 1.45);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // 5. Playfield overlay canvas texture (wireframe grid + prism beams + vault seal + drain saver)
    this.overlayCanvas = document.createElement('canvas');
    this.overlayCanvas.width = 540;
    this.overlayCanvas.height = 900;
    this.overlayCtx = this.overlayCanvas.getContext('2d')!;
    this.overlayTex = new THREE.CanvasTexture(this.overlayCanvas);
    this.overlayTex.colorSpace = THREE.SRGBColorSpace;
    this.overlayTex.anisotropy = 4;

    // 6. Build 3D World, Lighting, Labradorite Floor, Chrome Cabinet, 3D PRISMATIC Topper & Table Elements
    this.scene.add(this.tableGroup);
    this.buildLights();
    this.buildArcadeEnvironment();
    this.buildCabinetAndBackglass();
    this.buildWallsAndGuides(engine);
    this.buildBouncerPosts(engine);
    this.buildPlunger();
    this.buildCentralPrism();
    this.buildLockIndicators();
    this.buildRollovers(engine);
    this.buildSpinner(engine);
    this.buildBumpers(engine);
    this.buildPopTargets(engine);
    this.sculptureRig = buildCenterpieceSculpture(
      wx(engine.centerpiece.x),
      wz(engine.centerpiece.y),
      this.cabinetChromeMat
    );
    this.tableGroup.add(this.sculptureRig.group);
    this.buildSlingshots(engine);
    this.buildSideLanePosts(engine);
    this.buildTargets(engine);
    this.buildTrapDoors(engine);
    this.buildPortals(engine);
    this.buildMagneticHold(engine);
    this.buildRamps(engine);
    this.buildFlippers(engine);
    this.buildBallAndEffects();

    // 7. Preload all 8 Artwork Textures & bind reliably to backglass, playfield, art blades, and backdrop
    this.loadEvoTextures();
    this.syncArtworkTextures(engine);
  }

  private loadEvoTextures(): void {
    for (const art of EVO_ART_CATALOG) {
      this.registerArtTexture(art);
    }
  }

  public forEachLoadedArtImage(cb: (artId: string, img: HTMLImageElement) => void): void {
    for (const [id, img] of this.loadedArtImages.entries()) {
      cb(id, img);
    }
  }

  public registerArtTexture(art: import('./types').ArtAsset): void {
    const loader = new THREE.TextureLoader();
    const pfTex = new THREE.Texture();
    pfTex.colorSpace = THREE.SRGBColorSpace;
    pfTex.anisotropy = 8;
    pfTex.wrapS = THREE.ClampToEdgeWrapping;
    pfTex.wrapT = THREE.ClampToEdgeWrapping;
    const defaultRepX = 0.6 / (16 / 9);
    pfTex.repeat.set(defaultRepX, 1);
    pfTex.offset.set((1 - defaultRepX) * 0.5, 0);
    this.playfieldTextures.set(art.id, pfTex);

    // Properly proportioned inner cabinet sidebar texture (18.0u x 1.47u walls -> mirrored repeat avoids 12:1 squash)
    const bladeTex = new THREE.Texture();
    bladeTex.colorSpace = THREE.SRGBColorSpace;
    bladeTex.anisotropy = 8;
    bladeTex.wrapS = THREE.MirroredRepeatWrapping;
    bladeTex.wrapT = THREE.ClampToEdgeWrapping;
    bladeTex.repeat.set(3, 0.52);
    bladeTex.offset.set(0, 0.24);
    this.artBladeTextures.set(art.id, bladeTex);

    const tex = loader.load(art.src, (loaded) => {
      loaded.colorSpace = THREE.SRGBColorSpace;
      loaded.anisotropy = 8;
      loaded.needsUpdate = true;

      const img = loaded.image as HTMLImageElement | undefined;
      if (img && img.width > 0 && img.height > 0) {
        this.loadedArtImages.set(art.id, img);
        this.onArtImageLoaded?.(art.id, img);

        pfTex.image = img;
        const imgAspect = img.width / img.height;
        const boardAspect = BOARD_W / BOARD_H; // 0.6
        if (imgAspect > boardAspect) {
          const repX = boardAspect / imgAspect;
          pfTex.repeat.set(repX, 1);
          pfTex.offset.set((1 - repX) * 0.5, 0);
        } else {
          const repY = imgAspect / boardAspect;
          pfTex.repeat.set(1, repY);
          pfTex.offset.set(0, (1 - repY) * 0.5);
        }
        pfTex.needsUpdate = true;

        bladeTex.image = img;
        const wallAspect = BOARD_H / (1.65 - 0.18); // ~12.24
        const tilesX = imgAspect < 1.25 ? 6 : 4;
        const tileAspect = wallAspect / tilesX;
        const bladeRepY = Math.min(1, imgAspect / tileAspect);
        bladeTex.repeat.set(tilesX, bladeRepY);
        bladeTex.offset.set(0, (1 - bladeRepY) * 0.5);
        bladeTex.needsUpdate = true;
      }

      // Immediately refresh any active 3D materials using this artwork once loaded!
      this.applyArtIdToMaterialsIfActive(art.id);
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    this.artTextures.set(art.id, tex);
  }

  private applyArtIdToMaterialsIfActive(artId: string): void {
    if (artId === this.currentBackglassId) {
      const bgTex = this.artTextures.get(artId);
      if (bgTex) {
        this.backglassMat.map = bgTex;
        this.backglassMat.emissiveMap = bgTex;
        this.backglassMat.needsUpdate = true;
      }
    }
    if (artId === this.currentCityId) {
      const pfTex = this.playfieldTextures.get(artId);
      const bladeTex = this.artBladeTextures.get(artId);
      const rawCityTex = this.artTextures.get(artId);
      if (pfTex && pfTex.image) {
        this.playfieldFloorMat.map = pfTex;
        this.playfieldFloorMat.emissiveMap = pfTex;
        this.playfieldFloorMat.needsUpdate = true;
      } else if (rawCityTex) {
        this.playfieldFloorMat.map = rawCityTex;
        this.playfieldFloorMat.emissiveMap = rawCityTex;
        this.playfieldFloorMat.needsUpdate = true;
      }
      const activeBladeTex = bladeTex && bladeTex.image ? bladeTex : rawCityTex;
      if (activeBladeTex) {
        this.artBladeLeftMat.map = activeBladeTex;
        this.artBladeLeftMat.emissiveMap = activeBladeTex;
        this.artBladeLeftMat.needsUpdate = true;

        this.artBladeRightMat.map = activeBladeTex;
        this.artBladeRightMat.emissiveMap = activeBladeTex;
        this.artBladeRightMat.needsUpdate = true;
      }
      if (rawCityTex) {
        this.backdropMat.map = rawCityTex;
        this.backdropMat.needsUpdate = true;
      }
    }
  }

  private buildLights(): void {
    // Balanced hemisphere fill so artwork, chrome cabinet & labradorite floor stay vivid without washing out
    const hemi = new THREE.HemisphereLight(0xe2eeff, 0x162238, 0.92);
    this.scene.add(hemi);

    // Main overhead shadow-casting directional light
    const dir = new THREE.DirectionalLight(0xffffff, 1.42);
    dir.position.set(4.5, 24, 11);
    dir.castShadow = true;
    dir.shadow.mapSize.set(2048, 2048);
    dir.shadow.camera.near = 6;
    dir.shadow.camera.far = 48;
    dir.shadow.camera.left = -12;
    dir.shadow.camera.right = 12;
    dir.shadow.camera.top = 14;
    dir.shadow.camera.bottom = -14;
    dir.shadow.bias = -0.0006;
    this.scene.add(dir);

    // Subtle color-changing overhead accent light (tuned so neon isn't overly glowy)
    this.accentOverheadLight = new THREE.PointLight(0x00e5ff, 8.5, 32, 1.6);
    this.accentOverheadLight.position.set(0, 9.5, -2.5);
    this.scene.add(this.accentOverheadLight);

    // Front rim fill light for chrome lockbar & flippers
    this.frontRimLight = new THREE.PointLight(0xff2e93, 5.5, 26, 1.6);
    this.frontRimLight.position.set(-4.5, 5.5, 11.5);
    this.scene.add(this.frontRimLight);

    // Left & Right Neon Cabinet Side Wash Lights (restrained, crisp tint on chrome & floor)
    this.leftCabinetLight = new THREE.PointLight(0x00e5ff, 6.2, 20, 1.6);
    this.leftCabinetLight.position.set(-8.2, 3.2, 1.5);
    this.scene.add(this.leftCabinetLight);

    this.rightCabinetLight = new THREE.PointLight(0xff2e93, 6.2, 20, 1.6);
    this.rightCabinetLight.position.set(8.2, 3.2, 1.5);
    this.scene.add(this.rightCabinetLight);

    // Cabinet Underglow Lights casting subtle color across the Labradorite floor
    this.underglowLeft = new THREE.PointLight(0x00e5ff, 10.5, 22, 1.6);
    this.underglowLeft.position.set(-4.8, -1.8, 3.5);
    this.scene.add(this.underglowLeft);

    this.underglowRight = new THREE.PointLight(0xffd400, 10.5, 22, 1.6);
    this.underglowRight.position.set(4.8, -1.8, -1.5);
    this.scene.add(this.underglowRight);

    // Dynamic light tracking the primary metallic pinball
    this.ballLight = new THREE.PointLight(0x9beeff, 3.2, 5.6, 1.8);
    this.ballLight.position.set(0, 1, 0);
    this.tableGroup.add(this.ballLight);
  }

  private buildArcadeEnvironment(): void {
    // Curved panoramic backdrop behind the cabinet showcasing the active City Artwork
    const cylGeo = new THREE.CylinderGeometry(28, 28, 24, 36, 1, true, Math.PI * 0.68, Math.PI * 0.64);
    this.backdropMat = new THREE.MeshBasicMaterial({
      color: 0x8696b8,
      side: THREE.BackSide,
      fog: false,
      transparent: true,
      opacity: 1,
    });
    const backdrop = new THREE.Mesh(cylGeo, this.backdropMat);
    backdrop.position.set(0, 5.5, -4);
    this.backdropMesh = backdrop;
    this.scene.add(backdrop);

    // Labradorite Crystalline Stone Floor beneath & around the 3D cabinet
    const loader = new THREE.TextureLoader();
    const auroraTex = loader.load('assets/art/aurora_sky.jpg');
    auroraTex.colorSpace = THREE.SRGBColorSpace;
    auroraTex.anisotropy = 8;
    this.auroraTexture = auroraTex;

    const labColor = loader.load('assets/art/labradorite_floor.png');
    labColor.colorSpace = THREE.SRGBColorSpace;
    labColor.wrapS = THREE.RepeatWrapping;
    labColor.wrapT = THREE.RepeatWrapping;
    labColor.repeat.set(4.5, 4.5);
    labColor.anisotropy = 8;

    const labNormal = loader.load('assets/art/labradorite_floor_normal.png');
    labNormal.wrapS = THREE.RepeatWrapping;
    labNormal.wrapT = THREE.RepeatWrapping;
    labNormal.repeat.set(4.5, 4.5);

    const labRough = loader.load('assets/art/labradorite_floor_roughness.png');
    labRough.wrapS = THREE.RepeatWrapping;
    labRough.wrapT = THREE.RepeatWrapping;
    labRough.repeat.set(4.5, 4.5);

    this.labradoriteMat = new THREE.MeshPhysicalMaterial({
      map: labColor,
      normalMap: labNormal,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: labRough,
      color: 0x90a8c2,
      emissive: new THREE.Color(0x061420),
      emissiveIntensity: 0.14,
      roughness: 0.28,
      metalness: 0.26,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
      iridescence: 0.88,
      iridescenceIOR: 1.54,
      iridescenceThicknessRange: [180, 520],
    });

    const labFloor = new THREE.Mesh(new THREE.PlaneGeometry(88, 88), this.labradoriteMat);
    labFloor.rotation.x = -Math.PI / 2;
    labFloor.position.set(0, -3.65, 2);
    labFloor.receiveShadow = true;
    this.scene.add(labFloor);

    this.buildWireframeMetaElements();
  }

  private buildWireframeMetaElements(): void {
    const floorY = -3.61;

    // 1. Subtle Prismatic Perimeter Vector Grid on Labradorite Floor (blending stone floor into table wireframe art)
    this.wireframeMetaGridMat = new THREE.LineBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const gridPts: number[] = [];
    const pushSeg = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => {
      gridPts.push(ax, ay, az, bx, by, bz);
    };

    // Orthogonal perimeter grid lines outside the cabinet footprint (|x| >= 6.4 or z outside [-9.8, 9.8])
    for (let x = -22; x <= 22; x += 2.2) {
      if (Math.abs(x) < 6.2) {
        pushSeg(x, floorY, -18, x, floorY, -10.2);
        pushSeg(x, floorY, 10.2, x, floorY, 16);
      } else {
        pushSeg(x, floorY, -18, x, floorY, 16);
      }
    }
    for (let z = -18; z <= 16; z += 2.2) {
      if (z > -10.0 && z < 10.0) {
        pushSeg(-22, floorY, z, -6.3, floorY, z);
        pushSeg(6.3, floorY, z, 22, floorY, z);
      } else {
        pushSeg(-22, floorY, z, 22, floorY, z);
      }
    }
    // Radial refraction rays emanating outward from cabinet corners into the labradorite floor
    const rayAngles = [-2.6, -2.2, -1.8, -1.35, -0.95, -0.55, 0.55, 0.95, 1.35, 1.8, 2.2, 2.6];
    for (const a of rayAngles) {
      const ix = Math.sin(a) * 7.8;
      const iz = Math.cos(a) * 10.8;
      const ox = Math.sin(a) * 23;
      const oz = Math.cos(a) * 22;
      pushSeg(ix, floorY + 0.02, iz, ox, floorY + 0.02, oz);
    }

    const gridGeo = new THREE.BufferGeometry();
    gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridPts, 3));
    this.wireframeGridLines = new THREE.LineSegments(gridGeo, this.wireframeMetaGridMat);
    this.scene.add(this.wireframeGridLines);

    // 2. Concentric Prismatic Light-Play Perimeter Frames & Flanking Wireframe Arches
    this.wireframeMetaArchMat = new THREE.LineBasicMaterial({
      color: 0xff2e93,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.wireframeMetaAccentMat = new THREE.LineBasicMaterial({
      color: 0xffd400,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const archPts: number[] = [];
    const accentPts: number[] = [];
    const addSeg = (arr: number[], ax: number, ay: number, az: number, bx: number, by: number, bz: number) => {
      arr.push(ax, ay, az, bx, by, bz);
    };

    // Nested floor border frames around the cabinet footprint
    const frameRects = [
      { hw: 6.45, hz: 9.85, y: floorY + 0.03, arr: accentPts },
      { hw: 8.1, hz: 11.4, y: floorY + 0.03, arr: archPts },
      { hw: 10.4, hz: 13.4, y: floorY + 0.03, arr: accentPts },
    ];
    for (const fr of frameRects) {
      addSeg(fr.arr, -fr.hw, fr.y, -fr.hz, fr.hw, fr.y, -fr.hz);
      addSeg(fr.arr, fr.hw, fr.y, -fr.hz, fr.hw, fr.y, fr.hz);
      addSeg(fr.arr, fr.hw, fr.y, fr.hz, -fr.hw, fr.y, fr.hz);
      addSeg(fr.arr, -fr.hw, fr.y, fr.hz, -fr.hw, fr.y, -fr.hz);
    }

    // Twin flanking geometric prism-rib arches rising gracefully on left & right perimeter (never occluding playfield!)
    const archZs = [-7.8, -3.0, 1.8, 6.2];
    for (const z of archZs) {
      const hPeak = z < 0 ? 7.6 : 5.4;
      for (const side of [-1, 1]) {
        const xInner = side * 7.5;
        const xOuter = side * 12.6;
        const xMid = side * 9.8;
        // Outer angled rib + inner angled rib forming a prismatic light-beam wing
        addSeg(archPts, xInner, floorY, z, xMid, hPeak * 0.65, z - 0.8);
        addSeg(archPts, xMid, hPeak * 0.65, z - 0.8, xOuter, floorY, z + 0.6);
        addSeg(accentPts, xInner + side * 0.8, floorY, z, xMid + side * 0.6, hPeak * 0.42, z - 0.4);
        addSeg(accentPts, xMid + side * 0.6, hPeak * 0.42, z - 0.4, xOuter - side * 0.6, floorY, z + 0.3);
      }
    }
    // Longitudinal light-play horizon rails connecting the flanking prism ribs
    for (const side of [-1, 1]) {
      addSeg(accentPts, side * 9.8, 7.6 * 0.65, -8.6, side * 9.8, 5.4 * 0.65, 5.4);
      addSeg(archPts, side * 12.6, floorY + 0.05, -7.2, side * 12.6, floorY + 0.05, 6.8);
    }

    // Rear monumental prismatic wireframe arch behind the backbox bridging topper into the aurora/sky backdrop
    const rearZ = -11.6;
    const rearPts: [number, number][] = [
      [-13.5, floorY],
      [-10.2, 5.8],
      [-5.6, 10.8],
      [0, 12.4],
      [5.6, 10.8],
      [10.2, 5.8],
      [13.5, floorY],
    ];
    for (let i = 0; i < rearPts.length - 1; i++) {
      addSeg(archPts, rearPts[i][0], rearPts[i][1], rearZ, rearPts[i + 1][0], rearPts[i + 1][1], rearZ);
      // Inner parallel refraction echo
      addSeg(
        accentPts,
        rearPts[i][0] * 0.86,
        rearPts[i][1] * 0.88 + 0.35,
        rearZ + 0.6,
        rearPts[i + 1][0] * 0.86,
        rearPts[i + 1][1] * 0.88 + 0.35,
        rearZ + 0.6
      );
    }

    const archGeo = new THREE.BufferGeometry();
    archGeo.setAttribute('position', new THREE.Float32BufferAttribute(archPts, 3));
    this.wireframeArchLines = new THREE.LineSegments(archGeo, this.wireframeMetaArchMat);
    this.scene.add(this.wireframeArchLines);

    const accentGeo = new THREE.BufferGeometry();
    accentGeo.setAttribute('position', new THREE.Float32BufferAttribute(accentPts, 3));
    this.wireframeAccentLines = new THREE.LineSegments(accentGeo, this.wireframeMetaAccentMat);
    this.scene.add(this.wireframeAccentLines);

    // 3. Floating Wireframe Prisms (Octahedrons & Triangular Prisms) flanking the cabinet
    this.floatingMetaPrisms = [];
    const prismSpecs = [
      { x: -9.8, y: 4.8, z: -6.2, kind: 'octa', size: 1.05, phase: 0.2, spin: 0.35 },
      { x: 9.8, y: 4.8, z: -6.2, kind: 'octa', size: 1.05, phase: 1.8, spin: -0.35 },
      { x: -11.2, y: 2.3, z: -0.8, kind: 'tri', size: 0.95, phase: 3.1, spin: 0.28 },
      { x: 11.2, y: 2.3, z: -0.8, kind: 'tri', size: 0.95, phase: 4.4, spin: -0.28 },
      { x: -10.2, y: 1.2, z: 4.6, kind: 'octa', size: 0.78, phase: 2.2, spin: 0.42 },
      { x: 10.2, y: 1.2, z: 4.6, kind: 'octa', size: 0.78, phase: 5.1, spin: -0.42 },
    ];

    for (const sp of prismSpecs) {
      const group = new THREE.Group();
      group.position.set(sp.x, sp.y, sp.z);

      const baseGeo =
        sp.kind === 'octa'
          ? new THREE.OctahedronGeometry(sp.size, 0)
          : new THREE.CylinderGeometry(sp.size * 0.75, sp.size * 0.75, sp.size * 1.5, 3, 1);

      const edgeMat = new THREE.LineBasicMaterial({
        color: 0x00e5ff,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(baseGeo), edgeMat);
      group.add(edges);

      const innerMat = new THREE.MeshBasicMaterial({
        color: 0xff2e93,
        transparent: true,
        opacity: 0.08,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const inner = new THREE.Mesh(baseGeo, innerMat);
      inner.scale.setScalar(0.92);
      group.add(inner);

      this.scene.add(group);
      this.floatingMetaPrisms.push({
        group,
        edgeMat,
        innerMat,
        baseY: sp.y,
        phase: sp.phase,
        spinSpeed: sp.spin,
      });
    }
  }

  private createRidgedChromeMaps(): { normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
    const size = 256;
    const normCanvas = document.createElement('canvas');
    normCanvas.width = size;
    normCanvas.height = size;
    const nctx = normCanvas.getContext('2d')!;
    const nImg = nctx.createImageData(size, size);

    const roughCanvas = document.createElement('canvas');
    roughCanvas.width = size;
    roughCanvas.height = size;
    const rctx = roughCanvas.getContext('2d')!;
    const rImg = rctx.createImageData(size, size);

    // Parallel machined flute grooves + fine brushed steel grain
    for (let y = 0; y < size; y++) {
      const groovePhase = (y / size) * Math.PI * 2 * 16;
      const dySlope = Math.cos(groovePhase) * 0.72;
      const ridgeCrest = 0.5 + 0.5 * Math.sin(groovePhase);
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const brushNoise = Math.sin(x * 0.65 + y * 3.1) * 0.08;
        const nx = Math.max(-1, Math.min(1, brushNoise));
        const ny = Math.max(-1, Math.min(1, dySlope));
        const nz = Math.sqrt(Math.max(0.1, 1 - nx * nx - ny * ny));

        nImg.data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
        nImg.data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        nImg.data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
        nImg.data[idx + 3] = 255;

        // Crests are mirror-bright (low roughness), groove valleys slightly satin
        const roughVal = Math.round((0.12 + (1 - ridgeCrest) * 0.24 + Math.abs(brushNoise) * 0.15) * 255);
        rImg.data[idx] = roughVal;
        rImg.data[idx + 1] = roughVal;
        rImg.data[idx + 2] = roughVal;
        rImg.data[idx + 3] = 255;
      }
    }
    nctx.putImageData(nImg, 0, 0);
    rctx.putImageData(rImg, 0, 0);

    const normalMap = new THREE.CanvasTexture(normCanvas);
    normalMap.wrapS = THREE.RepeatWrapping;
    normalMap.wrapT = THREE.RepeatWrapping;
    normalMap.repeat.set(1, 6);
    normalMap.needsUpdate = true;

    const roughnessMap = new THREE.CanvasTexture(roughCanvas);
    roughnessMap.wrapS = THREE.RepeatWrapping;
    roughnessMap.wrapT = THREE.RepeatWrapping;
    roughnessMap.repeat.set(1, 6);
    roughnessMap.needsUpdate = true;

    return { normalMap, roughnessMap };
  }

  private buildCabinetAndBackglass(): void {
    const darkMetal = new THREE.MeshStandardMaterial({
      color: 0x101626,
      roughness: 0.34,
      metalness: 0.82,
      envMapIntensity: 1.15,
      transparent: true,
      opacity: 1,
    });
    this.cabinetDarkMetalMat = darkMetal;
    // High-polish Reflective Chrome finish for smooth chrome accents
    this.cabinetChromeMat = new THREE.MeshStandardMaterial({
      color: 0xd6e2f0,
      roughness: 0.12,
      metalness: 0.95,
      envMapIntensity: 1.25,
    });
    // Brushed-Grooved Ridged Chrome finish for cabinet side rails, lockdown bar, trim & headbox edges!
    const chromeMaps = this.createRidgedChromeMaps();
    this.ridgedChromeMat = new THREE.MeshStandardMaterial({
      color: 0xdbe7f5,
      roughness: 0.16,
      metalness: 0.96,
      normalMap: chromeMaps.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: chromeMaps.roughnessMap,
      envMapIntensity: 1.38,
    });
    const chromeMat = this.cabinetChromeMat;
    const ridgedChrome = this.ridgedChromeMat;

    // 1. Glossy 3D Playfield Surface (showcases City Artwork richly & clearly!)
    const pfGeo = new THREE.PlaneGeometry(BOARD_W, BOARD_H);
    this.playfieldFloorMat = new THREE.MeshStandardMaterial({
      color: 0xdce4f0,
      emissive: 0xffffff,
      emissiveIntensity: 0.26,
      roughness: 0.36,
      metalness: 0.06,
      transparent: true,
      opacity: 1,
    });
    const pfMesh = new THREE.Mesh(pfGeo, this.playfieldFloorMat);
    pfMesh.rotation.x = -Math.PI / 2;
    pfMesh.receiveShadow = true;
    this.tableGroup.add(pfMesh);
    this.clearTableArtMeshes.push(pfMesh);

    // 2. Crisp Playfield Vector Markings, Vault Seal & Rainbow Beams Overlay (y = 0.015)
    const ovGeo = new THREE.PlaneGeometry(BOARD_W, BOARD_H);
    const ovMat = new THREE.MeshBasicMaterial({
      map: this.overlayTex,
      transparent: true,
      opacity: 1,
      depthWrite: false,
    });
    this.playfieldOverlayMat = ovMat;
    const ovMesh = new THREE.Mesh(ovGeo, ovMat);
    ovMesh.rotation.x = -Math.PI / 2;
    ovMesh.position.y = 0.015;
    this.tableGroup.add(ovMesh);

    // 3. Sealed 3D Cabinet Base Box + 4 Reflective Chrome Legs resting on the Labradorite Floor
    // Flush from Y = -2.22 up to Y = -0.005 (directly supporting playfield at Y = 0) and Z = -9.65 to +9.82
    const cabBase = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W + 1.2, 2.215, BOARD_H + 1.47), darkMetal);
    cabBase.position.set(0, -1.1125, 0.085);
    cabBase.castShadow = true;
    cabBase.receiveShadow = true;
    this.tableGroup.add(cabBase);
    this.clearTableShellMeshes.push(cabBase);

    const legGeo = new THREE.BoxGeometry(0.44, 1.9, 0.44);
    const legCoords: [number, number][] = [
      [-BOARD_W / 2 - 0.42, BOARD_H / 2 + 0.55],
      [BOARD_W / 2 + 0.42, BOARD_H / 2 + 0.55],
      [-BOARD_W / 2 - 0.42, -BOARD_H / 2 - 0.35],
      [BOARD_W / 2 + 0.42, -BOARD_H / 2 - 0.35],
    ];
    for (const [lx, lz] of legCoords) {
      const leg = new THREE.Mesh(legGeo, ridgedChrome);
      leg.position.set(lx, -2.75, lz);
      leg.castShadow = true;
      this.tableGroup.add(leg);
      this.cabinetLegs.push(leg);
    }

    // 4. Left & Right 3D Cabinet Side Walls (flush with cabBase outer X = ±6.0 and spanning Z = -9.65..+9.82)
    const wallH = 1.65;
    const wallThick = 0.60;
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, wallH + 0.06, BOARD_H + 1.47), darkMetal);
    leftWall.position.set(-BOARD_W / 2 - wallThick / 2, wallH / 2 - 0.09, 0.085);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    this.tableGroup.add(leftWall);
    this.clearTableShellMeshes.push(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, wallH + 0.06, BOARD_H + 1.47), darkMetal);
    rightWall.position.set(BOARD_W / 2 + wallThick / 2, wallH / 2 - 0.09, 0.085);
    rightWall.castShadow = true;
    rightWall.receiveShadow = true;
    this.tableGroup.add(rightWall);
    this.clearTableShellMeshes.push(rightWall);

    // Sculpted 45-Degree Mitred Ridged Chrome Siderails & Lockdown Bar (authentic pinball cabinet mitred corners!)
    const railW = wallThick + 0.14; // 0.74
    const xIn = BOARD_W / 2 - 0.02; // 5.38
    const xOut = xIn + railW;       // 6.12
    const zFrontIn = BOARD_H / 2 + 0.02;  // 9.02
    const zFrontOut = zFrontIn + railW;   // 9.76 (exact 45-deg mitre with xIn..xOut!)
    const zBackIn = -BOARD_H / 2 - 0.14;  // -9.14
    const zBackOut = zBackIn - railW;     // -9.88 (exact 45-deg rear mitre!)
    const railH = 0.24;
    const railBaseY = wallH - 0.11;

    const makeMitredPrismGeo = (ptsXZ: [number, number][], height: number, bevel = 0.025): THREE.ExtrudeGeometry => {
      const sh = new THREE.Shape();
      // Shape Y maps to -worldZ after rotateX(-PI/2)
      sh.moveTo(ptsXZ[0][0], -ptsXZ[0][1]);
      for (let i = 1; i < ptsXZ.length; i++) {
        sh.lineTo(ptsXZ[i][0], -ptsXZ[i][1]);
      }
      sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, {
        depth: height,
        bevelEnabled: bevel > 0,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 2,
      });
      geo.rotateX(-Math.PI / 2);
      return geo;
    };

    const crossRibGeo = new THREE.BoxGeometry(0.09, 0.12, 0.18);
    const boltGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.06, 6);
    const seamMat = new THREE.MeshStandardMaterial({
      color: 0x111726,
      metalness: 0.75,
      roughness: 0.35,
    });

    const fluteFracs = [0.22, 0.5, 0.78];
    const fluteHalfW = 0.032;

    for (const side of [-1, 1]) {
      const sxIn = side * xIn;
      const sxOut = side * xOut;

      // 45-degree mitred chrome siderail body
      const sidePts: [number, number][] =
        side === 1
          ? [
              [sxIn, zFrontIn],
              [sxOut, zFrontOut],
              [sxOut, zBackOut],
              [sxIn, zBackIn],
            ]
          : [
              [sxOut, zFrontOut],
              [sxIn, zFrontIn],
              [sxIn, zBackIn],
              [sxOut, zBackOut],
            ];
      const railMesh = new THREE.Mesh(makeMitredPrismGeo(sidePts, railH, 0.024), ridgedChrome);
      railMesh.position.y = railBaseY;
      railMesh.castShadow = true;
      railMesh.receiveShadow = true;
      this.tableGroup.add(railMesh);

      // 3 parallel machined chrome flute ridges mitred cleanly at 45° into the front lockdown bar!
      for (const f of fluteFracs) {
        const fx = side * (xIn + f * railW);
        const fzFront = zFrontIn + f * railW;
        const fzBack = zBackIn - f * railW;
        const fLen = fzFront - fzBack;
        const flute = new THREE.Mesh(new THREE.BoxGeometry(fluteHalfW * 2, 0.055, fLen), chromeMat);
        flute.position.set(fx, railBaseY + railH + 0.032, (fzFront + fzBack) * 0.5);
        this.tableGroup.add(flute);
      }

      // Crisp 45-degree diagonal mitre seam inlay at front & rear rail corners
      const diagLen = Math.hypot(railW, railW) + 0.02;
      const frontSeam = new THREE.Mesh(new THREE.BoxGeometry(diagLen, 0.065, 0.026), seamMat);
      frontSeam.position.set(side * (xIn + railW * 0.5), railBaseY + railH + 0.034, zFrontIn + railW * 0.5);
      frontSeam.rotation.y = side === 1 ? -Math.PI / 4 : Math.PI / 4;
      this.tableGroup.add(frontSeam);

      const rearSeam = new THREE.Mesh(new THREE.BoxGeometry(diagLen, 0.065, 0.026), seamMat);
      rearSeam.position.set(side * (xIn + railW * 0.5), railBaseY + railH + 0.034, zBackIn - railW * 0.5);
      rearSeam.rotation.y = side === 1 ? Math.PI / 4 : -Math.PI / 4;
      this.tableGroup.add(rearSeam);

      // Machined cross-knurled outer edge ridges (stopped cleanly before the 45° mitred corners!)
      const outerEdgeX = side * (xOut + 0.02);
      const numRibs = 26;
      for (let r = 0; r < numRibs; r++) {
        const rz = zBackIn + 0.35 + (r / (numRibs - 1)) * (zFrontIn - zBackIn - 0.7);
        const rib = new THREE.Mesh(crossRibGeo, chromeMat);
        rib.position.set(outerEdgeX, wallH - 0.02, rz);
        this.tableGroup.add(rib);
      }

      // Hex carriage bolts inset neatly inside the siderail flats
      const railMidX = side * (xIn + railW * 0.5);
      for (const bz of [zBackIn + 0.35, zFrontIn - 0.42]) {
        const bolt = new THREE.Mesh(boltGeo, chromeMat);
        bolt.position.set(railMidX, railBaseY + railH + 0.045, bz);
        this.tableGroup.add(bolt);
      }
    }

    // Lower ridged chrome cabinet body trim molding + stepped outer edge bead
    const trimGeo = new THREE.BoxGeometry(0.11, 0.24, BOARD_H + 1.5);
    const trimBeadGeo = new THREE.BoxGeometry(0.05, 0.05, BOARD_H + 1.54);
    for (const side of [-1, 1]) {
      const tx = side * (BOARD_W / 2 + wallThick + 0.02);
      const trim = new THREE.Mesh(trimGeo, ridgedChrome);
      trim.position.set(tx, -0.08, 0.1);
      this.tableGroup.add(trim);
      for (const by of [-0.17, 0.01]) {
        const bead = new THREE.Mesh(trimBeadGeo, chromeMat);
        bead.position.set(tx + side * 0.05, by, 0.1);
        this.tableGroup.add(bead);
      }
    }

    // Restrained Neon Color-Changing Side Rail LED Tubes
    this.leftRailNeonMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00e5ff,
      emissiveIntensity: 0.72,
      roughness: 0.22,
    });
    const leftNeonBar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, BOARD_H + 1.36), this.leftRailNeonMat);
    leftNeonBar.position.set(-BOARD_W / 2 - wallThick - 0.02, wallH - 0.24, 0.1);
    this.tableGroup.add(leftNeonBar);

    this.rightRailNeonMat = new THREE.MeshStandardMaterial({
      color: 0xff2e93,
      emissive: 0xff2e93,
      emissiveIntensity: 0.72,
      roughness: 0.22,
    });
    const rightNeonBar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, BOARD_H + 1.36), this.rightRailNeonMat);
    rightNeonBar.position.set(BOARD_W / 2 + wallThick + 0.02, wallH - 0.24, 0.1);
    this.tableGroup.add(rightNeonBar);

    // Illuminated Inner Cabinet Art Blades (Active Playfield Art wraps the inside of the cabinet!)
    const bladeGeo = new THREE.PlaneGeometry(BOARD_H, wallH - 0.18);
    this.artBladeLeftMat = new THREE.MeshStandardMaterial({
      color: 0xe6eefc,
      emissive: 0xffffff,
      emissiveIntensity: 0.42,
      roughness: 0.36,
      transparent: true,
      opacity: 1,
    });
    const leftBlade = new THREE.Mesh(bladeGeo, this.artBladeLeftMat);
    leftBlade.rotation.y = Math.PI / 2;
    leftBlade.position.set(-BOARD_W / 2 + 0.015, (wallH - 0.18) / 2, 0);
    this.tableGroup.add(leftBlade);
    this.clearTableArtMeshes.push(leftBlade);

    this.artBladeRightMat = new THREE.MeshStandardMaterial({
      color: 0xe6eefc,
      emissive: 0xffffff,
      emissiveIntensity: 0.42,
      roughness: 0.36,
      transparent: true,
      opacity: 1,
    });
    const rightBlade = new THREE.Mesh(bladeGeo, this.artBladeRightMat);
    rightBlade.rotation.y = -Math.PI / 2;
    rightBlade.position.set(BOARD_W / 2 - 0.015, (wallH - 0.18) / 2, 0);
    this.tableGroup.add(rightBlade);
    this.clearTableArtMeshes.push(rightBlade);

    // 5. Watertight Front Cabinet Panel + Precision 45-Degree Mitred Chrome Lockdown Bar (Zero Gaps!)
    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W + 1.24, 3.58, 0.84), darkMetal);
    frontWall.position.set(0, -0.43, BOARD_H / 2 + 0.42);
    frontWall.castShadow = true;
    frontWall.receiveShadow = true;
    this.tableGroup.add(frontWall);
    this.clearTableShellMeshes.push(frontWall);

    // 45-degree mitred chrome lockdown bar meeting both siderails flush along exact 45° diagonal mitre joints
    const frontPts: [number, number][] = [
      [-xOut, zFrontOut],
      [xOut, zFrontOut],
      [xIn, zFrontIn],
      [-xIn, zFrontIn],
    ];
    const lockbar = new THREE.Mesh(makeMitredPrismGeo(frontPts, railH, 0.024), ridgedChrome);
    lockbar.position.y = railBaseY;
    lockbar.castShadow = true;
    lockbar.receiveShadow = true;
    this.tableGroup.add(lockbar);

    // 3 horizontal chrome flute ridges mitred cleanly at 45° to meet the 3 siderail flutes!
    for (const f of fluteFracs) {
      const fz = zFrontIn + f * railW;
      const fHalfLen = xIn + f * railW + fluteHalfW;
      const flute = new THREE.Mesh(new THREE.BoxGeometry(fHalfLen * 2, 0.055, fluteHalfW * 2), chromeMat);
      flute.position.set(0, railBaseY + railH + 0.032, fz);
      this.tableGroup.add(flute);
    }

    // Polished front lip ridge along the outer front face of the lockdown bar
    const frontLipRidge = new THREE.Mesh(new THREE.BoxGeometry(xOut * 2 + 0.02, 0.08, 0.07), chromeMat);
    frontLipRidge.position.set(0, railBaseY + railH * 0.5, zFrontOut + 0.02);
    this.tableGroup.add(frontLipRidge);

    // Front lower chrome bumper trim molding across bottom edge of front cabinet face
    const frontLowerTrim = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W + 1.32, 0.16, 0.10), ridgedChrome);
    frontLowerTrim.position.set(0, -2.14, BOARD_H / 2 + 0.85);
    this.tableGroup.add(frontLowerTrim);

    // Crisp rainbow prism LED bar seated cleanly along the inner top bevel of the lockdown bar
    this.apronStripMats = [];
    const spectrumColors = [0xff1744, 0xff7b00, 0xffd400, 0x39ff14, 0x00e5ff, 0x7c4dff, 0xff2e93];
    const segW = BOARD_W / spectrumColors.length;
    spectrumColors.forEach((hex, idx) => {
      const mat = new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 0.65,
        roughness: 0.25,
      });
      const strip = new THREE.Mesh(new THREE.BoxGeometry(segW - 0.04, 0.06, 0.08), mat);
      strip.position.set(-BOARD_W / 2 + segW * (idx + 0.5), 1.67, BOARD_H / 2 + 0.06);
      this.tableGroup.add(strip);
      this.apronStripMats.push(mat);
    });

    // 5b. Iridescent Prism-Edged Front Attribution Plaque centered under the lockdown bar
    this.buildFrontAttributionPlaque(chromeMat);

    // 6. UPRIGHT 3D BACKGLASS / HEADBOX + SEALED BACKBOX-TO-CABINET NECK & REAR BULKHEAD
    const headZ = -BOARD_H / 2 - 0.85;
    const headW = BOARD_W + 1.5; // 12.3
    const headH = 7.7;

    // Solid rear bulkhead closing the gap between playfield back edge (Z = -9.00) and backbox (Z = -9.65)
    const rearBulkhead = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W + 1.24, 3.92, 0.72), darkMetal);
    rearBulkhead.position.set(0, -0.26, -BOARD_H / 2 - 0.34);
    rearBulkhead.castShadow = true;
    rearBulkhead.receiveShadow = true;
    this.tableGroup.add(rearBulkhead);
    this.clearTableShellMeshes.push(rearBulkhead);

    // Solid backbox lower mounting plinth extending from cabinet base (-2.22) up into headBox (+0.45) — zero air gap!
    const headPlinth = new THREE.Mesh(new THREE.BoxGeometry(headW - 0.14, 2.70, 1.76), darkMetal);
    headPlinth.position.set(0, -0.87, headZ - 0.65);
    headPlinth.castShadow = true;
    headPlinth.receiveShadow = true;
    this.tableGroup.add(headPlinth);
    this.clearTableShellMeshes.push(headPlinth);

    const headBox = new THREE.Mesh(new THREE.BoxGeometry(headW, headH, 1.7), darkMetal);
    headBox.position.set(0, headH / 2 + 0.25, headZ - 0.65);
    headBox.castShadow = true;
    this.tableGroup.add(headBox);
    this.clearTableShellMeshes.push(headBox);

    // Ridged chrome trim frame around headbox with raised edge beads & sealed bottom sill
    const frameThick = 0.26;
    const topTrim = new THREE.Mesh(new THREE.BoxGeometry(headW + 0.22, frameThick, 1.88), ridgedChrome);
    topTrim.position.set(0, headH + 0.28, headZ - 0.62);
    this.tableGroup.add(topTrim);

    const bottomHeadSill = new THREE.Mesh(new THREE.BoxGeometry(headW + 0.22, 0.24, 1.92), ridgedChrome);
    bottomHeadSill.position.set(0, 0.26, headZ - 0.60);
    this.tableGroup.add(bottomHeadSill);

    const leftHeadTrim = new THREE.Mesh(new THREE.BoxGeometry(frameThick, headH + 0.24, 1.88), ridgedChrome);
    leftHeadTrim.position.set(-headW / 2 - 0.05, headH / 2 + 0.25, headZ - 0.62);
    this.tableGroup.add(leftHeadTrim);

    const rightHeadTrim = new THREE.Mesh(new THREE.BoxGeometry(frameThick, headH + 0.24, 1.88), ridgedChrome);
    rightHeadTrim.position.set(headW / 2 + 0.05, headH / 2 + 0.25, headZ - 0.62);
    this.tableGroup.add(rightHeadTrim);

    for (const side of [-1, 1]) {
      const headBead = new THREE.Mesh(new THREE.BoxGeometry(0.06, headH + 0.26, 0.07), chromeMat);
      headBead.position.set(side * (headW / 2 + 0.16), headH / 2 + 0.25, headZ + 0.28);
      this.tableGroup.add(headBead);

      // Rear chrome collar gusset joining cabinet siderail cleanly into headbox side trim
      const rearGusset = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.28, 0.72), ridgedChrome);
      rearGusset.position.set(side * (BOARD_W / 2 + 0.34), wallH - 0.02, -BOARD_H / 2 - 0.52);
      this.tableGroup.add(rearGusset);
    }

    // Full Backlit Artwork Translite (11.3 x 6.25 -> ~16:9 exact fit, rich & un-washed!)
    const transliteW = 11.3;
    const transliteH = 6.25;
    this.backglassMat = new THREE.MeshStandardMaterial({
      color: 0x222634,
      emissive: 0xffffff,
      emissiveIntensity: 0.9,
      roughness: 0.72,
      metalness: 0.0,
      transparent: true,
      opacity: 1,
    });
    const backglassMesh = new THREE.Mesh(new THREE.PlaneGeometry(transliteW, transliteH), this.backglassMat);
    backglassMesh.position.set(0, 4.68, headZ + 0.22);
    this.tableGroup.add(backglassMesh);
    this.clearTableArtMeshes.push(backglassMesh);

    // Clean floating 3D "PRISMATIC" letters mounted directly on the upper backglass (no square/box background)
    this.backglassTitleRig = buildBackglassTitleLetters(headZ, chromeMat);
    this.tableGroup.add(this.backglassTitleRig.group);
    this.clearTableArtMeshes.push(this.backglassTitleRig.group);

    // 7. SCULPTED 3D "PRISMATIC" TOPPER ABOVE THE BACKBOX!
    this.topperRig = buildPrismaticTopper(headZ, headH + 0.35, chromeMat);
    this.tableGroup.add(this.topperRig.group);
    this.clearTableArtMeshes.push(this.topperRig.group);

    // Crisp Color-Changing Neon Border Strips framing the backglass translite
    this.topNeonMat = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 0.72 });
    this.midNeonMat = new THREE.MeshStandardMaterial({ color: 0xff2e93, emissive: 0xff2e93, emissiveIntensity: 0.72 });
    const topNeon = new THREE.Mesh(new THREE.BoxGeometry(transliteW + 0.3, 0.08, 0.08), this.topNeonMat);
    topNeon.position.set(0, 7.84, headZ + 0.25);
    this.tableGroup.add(topNeon);
    const midNeon = new THREE.Mesh(new THREE.BoxGeometry(transliteW + 0.3, 0.08, 0.08), this.midNeonMat);
    midNeon.position.set(0, 1.52, headZ + 0.25);
    this.tableGroup.add(midNeon);

    // Speaker Panel & Live 3D Backlit E-V-O Marquee Bulbs below translite
    const speakerPanel = new THREE.Mesh(new THREE.BoxGeometry(transliteW, 1.15, 0.18), darkMetal);
    speakerPanel.position.set(0, 0.9, headZ + 0.18);
    this.tableGroup.add(speakerPanel);
    this.clearTableShellMeshes.push(speakerPanel);

    // 8. Clear Table Mode — Luminous 3D Structural Wireframe Cage & Playfield Blueprint Grid
    this.cabinetWireframeGroup = new THREE.Group();
    this.cabinetWireframeMat = new THREE.LineBasicMaterial({
      color: 0x38e8ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.playfieldWireGridMat = new THREE.LineBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });

    const addWireBox = (w: number, h: number, d: number, x: number, y: number, z: number) => {
      const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d));
      const lines = new THREE.LineSegments(edges, this.cabinetWireframeMat);
      lines.position.set(x, y, z);
      this.cabinetWireframeGroup.add(lines);
    };
    // Structural cabinet base, side walls, front frame, backbox & legs
    addWireBox(BOARD_W + 1.2, 2.215, BOARD_H + 1.47, 0, -1.1125, 0.085);
    addWireBox(wallThick, wallH + 0.06, BOARD_H + 1.47, -BOARD_W / 2 - wallThick / 2, wallH / 2 - 0.09, 0.085);
    addWireBox(wallThick, wallH + 0.06, BOARD_H + 1.47, BOARD_W / 2 + wallThick / 2, wallH / 2 - 0.09, 0.085);
    addWireBox(BOARD_W + 1.24, 3.58, 0.84, 0, -0.43, BOARD_H / 2 + 0.42);
    addWireBox(headW, headH, 1.7, 0, headH / 2 + 0.25, headZ - 0.65);
    addWireBox(transliteW, transliteH, 0.08, 0, 4.68, headZ + 0.22);
    for (const [lx, lz] of legCoords) {
      addWireBox(0.44, 1.9, 0.44, lx, -2.75, lz);
    }

    // Crisp structural blueprint grid directly across the playfield plane (y = 0.008)
    const pfGridVerts: number[] = [];
    const cols = 10;
    const rows = 16;
    for (let i = 0; i <= cols; i++) {
      const gx = -BOARD_W / 2 + (i / cols) * BOARD_W;
      pfGridVerts.push(gx, 0.008, -BOARD_H / 2, gx, 0.008, BOARD_H / 2);
    }
    for (let j = 0; j <= rows; j++) {
      const gz = -BOARD_H / 2 + (j / rows) * BOARD_H;
      pfGridVerts.push(-BOARD_W / 2, 0.008, gz, BOARD_W / 2, 0.008, gz);
    }
    const pfGridGeo = new THREE.BufferGeometry();
    pfGridGeo.setAttribute('position', new THREE.Float32BufferAttribute(pfGridVerts, 3));
    const pfGridLines = new THREE.LineSegments(pfGridGeo, this.playfieldWireGridMat);
    this.cabinetWireframeGroup.add(pfGridLines);
    this.cabinetWireframeGroup.visible = false;
    this.tableGroup.add(this.cabinetWireframeGroup);

    const spkRingGeo = new THREE.TorusGeometry(0.42, 0.06, 12, 24);
    for (const sx of [-4.4, 4.4]) {
      const ring = new THREE.Mesh(spkRingGeo, chromeMat);
      ring.position.set(sx, 0.9, headZ + 0.28);
      this.tableGroup.add(ring);
      const cone = new THREE.Mesh(
        new THREE.CircleGeometry(0.39, 24),
        new THREE.MeshStandardMaterial({ color: 0x080a12, roughness: 0.85, metalness: 0.3 })
      );
      cone.position.set(sx, 0.9, headZ + 0.27);
      this.tableGroup.add(cone);
    }

    // 3D Backglass E-V-O Bulbs
    const evoLetters = ['E', 'V', 'O'];
    this.evoBackglassBulbs = [];
    for (let i = 0; i < 3; i++) {
      const tex = makeTextTexture(evoLetters[i], {
        size: 128,
        bg: '#0d1526',
        fg: '#ffffff',
        border: '#39ff14',
        fontSize: 76,
      });
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE.Color(0x39ff14),
        emissiveIntensity: 0.18,
        roughness: 0.25,
      });
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.72, 0.16), mat);
      bulb.position.set((i - 1) * 1.05, 0.9, headZ + 0.29);
      this.tableGroup.add(bulb);
      this.evoBackglassBulbs.push(mat);
    }

    // 8. Backglass Lit Indicators (BALL # & BALLS LOCKED) + Prismatic Marquee LEDs around Backglass & Topper!
    this.buildBackglassIndicatorsAndLeds(headZ, headH, transliteW, chromeMat, darkMetal);

    // 9. Two Low-Poly Iridescent Crystals in the Back Corners along the Black Background Area near the Backglass!
    this.buildBackCornerIridescentCrystals(headZ);
  }

  private buildBackCornerIridescentCrystals(headZ: number): void {
    this.cornerCrystalMats = [];

    // Helper: procedural low-poly faceted crystal spire (hexagonal prism + pointed pyramid tip, 100% CC0 geometry)
    const buildCrystalSpire = (
      radius: number,
      shaftH: number,
      tipH: number,
      mat: THREE.Material
    ): THREE.Group => {
      const spire = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.86, radius, shaftH, 6), mat);
      shaft.position.y = shaftH * 0.5;
      shaft.castShadow = true;
      spire.add(shaft);

      const tip = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.86, tipH, 6), mat);
      tip.position.y = shaftH + tipH * 0.5;
      tip.castShadow = true;
      spire.add(tip);
      return spire;
    };

    const rockBaseMat = new THREE.MeshStandardMaterial({
      color: 0x111522,
      roughness: 0.72,
      metalness: 0.35,
      flatShading: true,
    });

    const corners: { side: -1 | 1; x: number; z: number; baseHue: number }[] = [
      { side: -1, x: -4.62, z: headZ + 0.65, baseHue: 0.54 },
      { side: 1, x: 4.62, z: headZ + 0.65, baseHue: 0.84 },
    ];

    for (const c of corners) {
      const cluster = new THREE.Group();
      cluster.position.set(c.x, 0.08, c.z);
      cluster.scale.setScalar(1.28);

      // Low-poly dark mineral pedestal tucked into the back corner
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), rockBaseMat);
      rock.scale.set(1.15, 0.45, 0.95);
      rock.position.y = 0.14;
      cluster.add(rock);

      const crystalMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color().setHSL(c.baseHue, 0.68, 0.76),
        emissive: new THREE.Color().setHSL(c.baseHue, 0.95, 0.52),
        emissiveIntensity: 0.58,
        roughness: 0.07,
        metalness: 0.24,
        iridescence: 1.0,
        iridescenceIOR: 1.88,
        iridescenceThicknessRange: [180, 620],
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        flatShading: true,
      });
      this.cornerCrystalMats.push(crystalMat);

      const accentMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color().setHSL((c.baseHue + 0.16) % 1, 0.68, 0.74),
        emissive: new THREE.Color().setHSL((c.baseHue + 0.18) % 1, 0.95, 0.5),
        emissiveIntensity: 0.48,
        roughness: 0.07,
        metalness: 0.28,
        iridescence: 1.0,
        iridescenceIOR: 1.95,
        iridescenceThicknessRange: [220, 640],
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        flatShading: true,
      });
      this.cornerCrystalMats.push(accentMat);

      // Hero central low-poly iridescent spire
      const hero = buildCrystalSpire(0.28, 1.08, 0.56, crystalMat);
      hero.position.set(0, 0.12, 0);
      hero.rotation.set(0.14, c.side * 0.3, -c.side * 0.18);
      cluster.add(hero);

      // Secondary flanking low-poly crystal shards
      const shardA = buildCrystalSpire(0.19, 0.74, 0.42, accentMat);
      shardA.position.set(-c.side * 0.28, 0.1, 0.16);
      shardA.rotation.set(0.24, 0.5, -c.side * 0.36);
      cluster.add(shardA);

      const shardB = buildCrystalSpire(0.17, 0.64, 0.36, crystalMat);
      shardB.position.set(c.side * 0.24, 0.1, 0.2);
      shardB.rotation.set(0.28, -0.4, c.side * 0.28);
      cluster.add(shardB);

      const shardC = buildCrystalSpire(0.13, 0.46, 0.28, accentMat);
      shardC.position.set(-c.side * 0.08, 0.08, 0.34);
      shardC.rotation.set(0.42, 0.2, -c.side * 0.14);
      cluster.add(shardC);

      this.tableGroup.add(cluster);
    }
  }

  private buildBackglassIndicatorsAndLeds(
    headZ: number,
    headH: number,
    transliteW: number,
    chromeMat: THREE.MeshStandardMaterial,
    darkMetal: THREE.MeshStandardMaterial
  ): void {
    // 1. Sleek Backglass Lit Indicator Modules (Left = BALL #, Right = BALLS LOCKED + 3D Lock Pips)
    const panelW = 3.32;
    const panelH = 1.06;
    const panelY = 2.16;
    const panelZ = headZ + 0.34;

    this.backglassDisplayTrimMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00e5ff,
      emissiveIntensity: 0.95,
      roughness: 0.2,
    });

    const createDisplayHousing = (cx: number): THREE.Group => {
      const grp = new THREE.Group();
      grp.position.set(cx, panelY, panelZ);
      this.tableGroup.add(grp);
      return grp;
    };

    // Left Backglass Indicator: BALL NUMBER (clean transparent overlay blended directly into backglass art)
    const ballGroup = createDisplayHousing(-3.68);
    this.backglassBallCanvas = document.createElement('canvas');
    this.backglassBallCanvas.width = 512;
    this.backglassBallCanvas.height = 176;
    this.backglassBallCtx = this.backglassBallCanvas.getContext('2d')!;
    this.backglassBallTex = new THREE.CanvasTexture(this.backglassBallCanvas);
    this.backglassBallTex.colorSpace = THREE.SRGBColorSpace;
    this.backglassBallTex.anisotropy = 4;
    this.backglassBallMat = new THREE.MeshStandardMaterial({
      map: this.backglassBallTex,
      emissiveMap: this.backglassBallTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.95,
      transparent: true,
      depthWrite: false,
      roughness: 0.22,
      metalness: 0.1,
    });
    const ballFace = new THREE.Mesh(new THREE.PlaneGeometry(panelW, panelH), this.backglassBallMat);
    ballFace.position.set(0, 0, 0.02);
    ballGroup.add(ballFace);

    // Right Backglass Indicator: BALLS LOCKED + 3 Physical Lit 3D Lock Pip Jewels (no box/outline)
    const lockGroup = createDisplayHousing(3.68);
    this.backglassLockCanvas = document.createElement('canvas');
    this.backglassLockCanvas.width = 512;
    this.backglassLockCanvas.height = 176;
    this.backglassLockCtx = this.backglassLockCanvas.getContext('2d')!;
    this.backglassLockTex = new THREE.CanvasTexture(this.backglassLockCanvas);
    this.backglassLockTex.colorSpace = THREE.SRGBColorSpace;
    this.backglassLockTex.anisotropy = 4;
    this.backglassLockMat = new THREE.MeshStandardMaterial({
      map: this.backglassLockTex,
      emissiveMap: this.backglassLockTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.95,
      transparent: true,
      depthWrite: false,
      roughness: 0.22,
      metalness: 0.1,
    });
    const lockFace = new THREE.Mesh(new THREE.PlaneGeometry(panelW, panelH), this.backglassLockMat);
    lockFace.position.set(0, 0, 0.02);
    lockGroup.add(lockFace);

    // 3 Physical 3D Glowing Lock Pips mounted along the bottom rim of the LOCKS display
    this.backglassLockPipMats = [];
    const pipColors = [0x00e5ff, 0xffd400, 0xff2e93];
    const pipGeo = new THREE.OctahedronGeometry(0.11, 0);
    const pipSocketGeo = new THREE.CylinderGeometry(0.13, 0.14, 0.06, 12);
    for (let i = 0; i < 3; i++) {
      const px = (i - 1) * 0.72;
      const py = -panelH * 0.5 - 0.12;
      const socket = new THREE.Mesh(pipSocketGeo, chromeMat);
      socket.rotation.x = Math.PI / 2;
      socket.position.set(px, py, 0.06);
      lockGroup.add(socket);

      const pipMat = new THREE.MeshStandardMaterial({
        color: pipColors[i],
        emissive: pipColors[i],
        emissiveIntensity: 0.16,
        roughness: 0.15,
        metalness: 0.2,
      });
      const pip = new THREE.Mesh(pipGeo, pipMat);
      pip.position.set(px, py, 0.12);
      lockGroup.add(pip);
      this.backglassLockPipMats.push(pipMat);
    }

    // 2. Animated Prismatic Backglass Perimeter LED Marquee Bulbs (1 draw call via InstancedMesh!)
    const bulbPositions: THREE.Vector3[] = [];
    const ledZ = headZ + 0.30;
    const halfW = transliteW * 0.5 + 0.20;
    const yTop = 7.86;
    const yBot = 1.52;

    // Top row (left -> right)
    const topCols = 14;
    for (let i = 0; i < topCols; i++) {
      const u = i / (topCols - 1);
      bulbPositions.push(new THREE.Vector3(-halfW + u * (halfW * 2), yTop, ledZ));
    }
    // Right column (top -> bottom)
    const sideRows = 9;
    for (let i = 1; i < sideRows - 1; i++) {
      const v = i / (sideRows - 1);
      bulbPositions.push(new THREE.Vector3(halfW, yTop - v * (yTop - yBot), ledZ));
    }
    // Bottom divider row (right -> left)
    for (let i = topCols - 1; i >= 0; i--) {
      const u = i / (topCols - 1);
      bulbPositions.push(new THREE.Vector3(-halfW + u * (halfW * 2), yBot, ledZ));
    }
    // Left column (bottom -> top)
    for (let i = sideRows - 2; i >= 1; i--) {
      const v = i / (sideRows - 1);
      bulbPositions.push(new THREE.Vector3(-halfW, yTop - v * (yTop - yBot), ledZ));
    }

    this.backglassLedCount = bulbPositions.length;
    const ledBulbGeo = new THREE.SphereGeometry(0.088, 8, 8);
    const ledBulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.backglassLedMesh = new THREE.InstancedMesh(ledBulbGeo, ledBulbMat, this.backglassLedCount);
    const dummy = new THREE.Object3D();
    const initColor = new THREE.Color();
    for (let i = 0; i < this.backglassLedCount; i++) {
      dummy.position.copy(bulbPositions[i]);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      this.backglassLedMesh.setMatrixAt(i, dummy.matrix);
      initColor.setHSL(i / this.backglassLedCount, 0.95, 0.6);
      this.backglassLedMesh.setColorAt(i, initColor);
    }
    this.backglassLedMesh.instanceMatrix.needsUpdate = true;
    if (this.backglassLedMesh.instanceColor) this.backglassLedMesh.instanceColor.needsUpdate = true;
    this.tableGroup.add(this.backglassLedMesh);

    // 3. Animated Prismatic Topper Arch LED Bulbs tracing the sculpted topper crown!
    const topperArchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-5.02, headH + 0.70, headZ - 0.04),
      new THREE.Vector3(-4.52, headH + 2.18, headZ - 0.04),
      new THREE.Vector3(0, headH + 2.58, headZ - 0.04),
      new THREE.Vector3(4.52, headH + 2.18, headZ - 0.04),
      new THREE.Vector3(5.02, headH + 0.70, headZ - 0.04),
    ]);
    this.topperLedCount = 15;
    const topperLedGeo = new THREE.SphereGeometry(0.095, 8, 8);
    const topperLedMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.topperLedMesh = new THREE.InstancedMesh(topperLedGeo, topperLedMat, this.topperLedCount);
    for (let i = 0; i < this.topperLedCount; i++) {
      const pt = topperArchCurve.getPoint(i / (this.topperLedCount - 1));
      dummy.position.copy(pt);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      this.topperLedMesh.setMatrixAt(i, dummy.matrix);
      initColor.setHSL(i / this.topperLedCount, 0.96, 0.62);
      this.topperLedMesh.setColorAt(i, initColor);
    }
    this.topperLedMesh.instanceMatrix.needsUpdate = true;
    if (this.topperLedMesh.instanceColor) this.topperLedMesh.instanceColor.needsUpdate = true;
    this.tableGroup.add(this.topperLedMesh);

    // 4. Dynamic Multiball Cabinet Side-Rail LED Strips (24 LEDs per side along the chrome rails!)
    const railPts: THREE.Vector3[] = [];
    const ledsPerRail = 24;
    const railX = BOARD_W / 2 + 0.34;
    const railY = 0.72;
    for (let side = 0; side < 2; side++) {
      const sx = side === 0 ? -railX : railX;
      for (let i = 0; i < ledsPerRail; i++) {
        const u = i / (ledsPerRail - 1);
        const rz = -BOARD_H / 2 + 0.65 + u * (BOARD_H - 1.3);
        railPts.push(new THREE.Vector3(sx, railY, rz));
      }
    }
    this.railLedCount = railPts.length;
    const railLedGeo = new THREE.BoxGeometry(0.08, 0.08, 0.42);
    const railLedMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.railLedMesh = new THREE.InstancedMesh(railLedGeo, railLedMat, this.railLedCount);
    for (let i = 0; i < this.railLedCount; i++) {
      dummy.position.copy(railPts[i]);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      this.railLedMesh.setMatrixAt(i, dummy.matrix);
      initColor.setHSL(0.55, 0.7, 0.16);
      this.railLedMesh.setColorAt(i, initColor);
    }
    this.railLedMesh.instanceMatrix.needsUpdate = true;
    if (this.railLedMesh.instanceColor) this.railLedMesh.instanceColor.needsUpdate = true;
    this.tableGroup.add(this.railLedMesh);
  }

  private buildFrontAttributionPlaque(chromeMat: THREE.MeshStandardMaterial): void {
    // Centered on the front cabinet panel directly below the lockdown bar
    const plaqueGroup = new THREE.Group();
    plaqueGroup.position.set(0, 0.06, BOARD_H / 2 + 0.86);

    const plaqueW = 5.6;
    const plaqueH = 1.92;

    // 1. Iridescent Prism-Edged Outer Bezel Frame
    this.frontPlaqueBorderMat = new THREE.MeshPhysicalMaterial({
      color: 0xd8e8ff,
      emissive: new THREE.Color(0x285080),
      emissiveIntensity: 0.42,
      metalness: 0.94,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      iridescence: 1.0,
      iridescenceIOR: 1.52,
      iridescenceThicknessRange: [180, 620],
    });
    const outerBezel = new THREE.Mesh(
      new THREE.BoxGeometry(plaqueW + 0.26, plaqueH + 0.24, 0.14),
      this.frontPlaqueBorderMat
    );
    outerBezel.position.set(0, 0, 0);
    outerBezel.castShadow = true;
    plaqueGroup.add(outerBezel);

    // 2. Crisp High-Res Metallic Canvas Faceplate
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 384;
    const ctx = canvas.getContext('2d')!;

    // Deep brushed iridescent metal base gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 1024, 384);
    bgGrad.addColorStop(0, '#0e162a');
    bgGrad.addColorStop(0.28, '#17223d');
    bgGrad.addColorStop(0.52, '#1d1c3c');
    bgGrad.addColorStop(0.76, '#13283d');
    bgGrad.addColorStop(1, '#0c1526');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1024, 384);

    // Subtle diagonal rainbow prism sheen bands across the brushed metal
    const sheenGrad = ctx.createLinearGradient(120, 0, 900, 384);
    sheenGrad.addColorStop(0, 'rgba(255, 46, 147, 0.14)');
    sheenGrad.addColorStop(0.25, 'rgba(255, 212, 0, 0.14)');
    sheenGrad.addColorStop(0.5, 'rgba(57, 255, 20, 0.12)');
    sheenGrad.addColorStop(0.75, 'rgba(0, 229, 255, 0.18)');
    sheenGrad.addColorStop(1, 'rgba(168, 85, 247, 0.16)');
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(0, 0, 1024, 384);

    // Fine horizontal brushed metal grain lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
    ctx.lineWidth = 1;
    for (let y = 6; y < 384; y += 6) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1024, y);
      ctx.stroke();
    }

    // Prism-edged double hairline frame
    const borderGrad = ctx.createLinearGradient(0, 0, 1024, 0);
    borderGrad.addColorStop(0, '#ff2e93');
    borderGrad.addColorStop(0.25, '#ffd400');
    borderGrad.addColorStop(0.5, '#39ff14');
    borderGrad.addColorStop(0.75, '#00e5ff');
    borderGrad.addColorStop(1, '#a855f7');
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = 8;
    ctx.strokeRect(18, 18, 988, 348);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(30, 30, 964, 324);

    // Crisp 3-line engraved nameplate typography
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Line 1: PRISMATIC
    ctx.font = 'bold 92px Audiowide, sans-serif';
    ctx.fillStyle = 'rgba(4, 6, 14, 0.85)';
    ctx.fillText('PRISMATIC', 515, 118);
    ctx.fillStyle = borderGrad;
    ctx.fillText('PRISMATIC', 512, 114);

    // Line 2: Art & Design by Evo
    ctx.font = '700 42px ChakraPetch, sans-serif';
    ctx.fillStyle = '#e2f1ff';
    ctx.fillText('Art & Design by Evo', 512, 206);

    // Line 3: Creative Commons: CC:BY
    ctx.font = '700 32px SpaceMono, monospace';
    ctx.fillStyle = '#ffd400';
    ctx.fillText('Creative Commons: CC:BY', 512, 286);

    const plaqueTex = new THREE.CanvasTexture(canvas);
    plaqueTex.colorSpace = THREE.SRGBColorSpace;
    plaqueTex.anisotropy = 8;
    plaqueTex.needsUpdate = true;

    this.frontPlaqueFaceMat = new THREE.MeshPhysicalMaterial({
      map: plaqueTex,
      emissiveMap: plaqueTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.48,
      metalness: 0.72,
      roughness: 0.2,
      clearcoat: 0.92,
      clearcoatRoughness: 0.1,
      iridescence: 0.95,
      iridescenceIOR: 1.44,
      iridescenceThicknessRange: [200, 560],
    });

    const faceMesh = new THREE.Mesh(new THREE.PlaneGeometry(plaqueW, plaqueH), this.frontPlaqueFaceMat);
    faceMesh.position.set(0, 0, 0.075);
    plaqueGroup.add(faceMesh);

    // 3. Four corner machined chrome mounting rivets
    const rivetGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.08, 6);
    const rivetOffsets: [number, number][] = [
      [-plaqueW / 2 + 0.18, plaqueH / 2 - 0.18],
      [plaqueW / 2 - 0.18, plaqueH / 2 - 0.18],
      [-plaqueW / 2 + 0.18, -plaqueH / 2 + 0.18],
      [plaqueW / 2 - 0.18, -plaqueH / 2 + 0.18],
    ];
    for (const [rx, ry] of rivetOffsets) {
      const rivet = new THREE.Mesh(rivetGeo, chromeMat);
      rivet.rotation.x = Math.PI / 2;
      rivet.position.set(rx, ry, 0.085);
      plaqueGroup.add(rivet);
    }

    this.tableGroup.add(plaqueGroup);
  }

  private buildWallsAndGuides(engine: PinballTableEngine): void {
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      roughness: 0.16,
      metalness: 0.88,
      emissive: 0x0a1c36,
      emissiveIntensity: 0.4,
    });
    const oneWayMat = new THREE.MeshStandardMaterial({
      color: 0xffd400,
      emissive: 0xffd400,
      emissiveIntensity: 1.2,
      transparent: true,
      opacity: 0.65,
      roughness: 0.2,
    });

    for (const w of engine.walls) {
      const x1 = wx(w.x1);
      const z1 = wz(w.y1);
      const x2 = wx(w.x2);
      const z2 = wz(w.y2);
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.01) continue;

      const h = w.oneWay ? 0.48 : 0.42;
      const thick = w.oneWay ? 0.06 : 0.12;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(len + thick * 0.5, h, thick), w.oneWay ? oneWayMat : railMat);
      mesh.position.set((x1 + x2) * 0.5, h * 0.5, (z1 + z2) * 0.5);
      mesh.rotation.y = -Math.atan2(dz, dx);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.tableGroup.add(mesh);
    }
  }

  private buildBouncerPosts(engine: PinballTableEngine): void {
    this.bouncerPostVisuals = [];
    const postGeo = new THREE.CylinderGeometry(0.08, 0.1, 0.36, 12);
    const capGeo = new THREE.SphereGeometry(0.095, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);

    for (const bp of engine.bouncerPosts) {
      const px = wx(bp.x);
      const pz = wz(bp.y);
      const r = Math.max(0.11, bp.radius * S);
      const col = new THREE.Color().setHSL(bp.hue / 360, 0.95, 0.56);

      const post = new THREE.Mesh(postGeo, this.cabinetChromeMat);
      post.position.set(px, 0.18, pz);
      post.castShadow = true;
      this.tableGroup.add(post);

      const ringMat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.65,
        roughness: 0.2,
        metalness: 0.2,
      });
      const rubberRing = new THREE.Mesh(new THREE.TorusGeometry(r * 0.85, 0.048, 8, 16), ringMat);
      rubberRing.rotation.x = Math.PI / 2;
      rubberRing.position.set(px, 0.21, pz);
      this.tableGroup.add(rubberRing);

      const capMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: col,
        emissiveIntensity: 0.72,
        roughness: 0.18,
        metalness: 0.35,
      });
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.set(px, 0.36, pz);
      this.tableGroup.add(cap);

      this.bouncerPostVisuals.push({ ringMat, capMat });
    }
  }

  private buildPlunger(): void {
    const px = wx(PLUNGER_X);

    // Illuminated shooter lane guide strip underneath the plunger
    const laneTrackMat = new THREE.MeshStandardMaterial({
      color: 0x0f1b33,
      emissive: 0x00e5ff,
      emissiveIntensity: 0.25,
      roughness: 0.25,
      metalness: 0.6,
    });
    const laneTrack = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.03, 3.6), laneTrackMat);
    laneTrack.position.set(px, 0.02, wz(810));
    this.tableGroup.add(laneTrack);

    // Sealed machined chrome shooter housing escutcheon plate + bushing flush on front cabinet face
    const escutcheon = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 1.02, 0.14),
      this.ridgedChromeMat
    );
    escutcheon.position.set(px, 0.42, BOARD_H / 2 + 0.84);
    this.tableGroup.add(escutcheon);

    const housing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.34, 0.34, 18),
      this.cabinetChromeMat
    );
    housing.rotation.x = Math.PI / 2;
    housing.position.set(px, 0.42, BOARD_H / 2 + 0.94);
    this.tableGroup.add(housing);

    // High-visibility helical 3D spring along Z (raised y=0.42 so it's crystal-clear from arcade cam)
    const springPts: THREE.Vector3[] = [];
    const turns = 8;
    const steps = 80;
    const baseLen = 1.25;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = t * turns * Math.PI * 2;
      springPts.push(new THREE.Vector3(Math.cos(a) * 0.21, 0.42 + Math.sin(a) * 0.21, -t * baseLen));
    }
    const curve = new THREE.CatmullRomCurve3(springPts);
    const springGeo = new THREE.TubeGeometry(curve, 76, 0.046, 8, false);
    const springMat = new THREE.MeshStandardMaterial({
      color: 0xffb700,
      emissive: 0xff6b00,
      emissiveIntensity: 0.95,
      metalness: 0.8,
      roughness: 0.2,
    });
    this.plungerSpringMesh = new THREE.Mesh(springGeo, springMat);
    this.plungerSpringMesh.position.set(px, 0, wz(896));
    this.tableGroup.add(this.plungerSpringMesh);

    // Plunger rod + glowing neon tip collar + protruding external shooter knob
    this.plungerRodGroup = new THREE.Group();
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 2.35, 14),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.95, roughness: 0.1 })
    );
    rod.rotation.x = Math.PI / 2;
    rod.position.set(0, 0.42, 1.15);
    this.plungerRodGroup.add(rod);

    this.plungerTipMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x00e5ff,
      emissiveIntensity: 1.15,
      roughness: 0.2,
    });
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 18), this.plungerTipMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(0, 0.42, 0);
    this.plungerRodGroup.add(tip);

    // Bright external shooter knob extending cleanly outside the cabinet front
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 18, 18),
      new THREE.MeshStandardMaterial({
        color: 0xff7b00,
        emissive: 0xff2e93,
        emissiveIntensity: 0.9,
        metalness: 0.35,
        roughness: 0.18,
      })
    );
    knob.position.set(0, 0.42, 2.38);
    this.plungerRodGroup.add(knob);

    // Chrome ring around external knob
    const knobRing = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.045, 10, 20), this.cabinetChromeMat);
    knobRing.position.set(0, 0.42, 2.38);
    this.plungerRodGroup.add(knobRing);

    this.plungerRodGroup.position.set(px, 0, wz(838));
    this.tableGroup.add(this.plungerRodGroup);

    // 16-Segment Full-Spectrum Rainbow 3D Skill Shot Bar mounted right beside the shooter lane
    const gaugeX = wx(PLUNGER_LEFT_WALL - 10);
    const gaugeStartY = 866;
    const gaugeSpanY = 152; // spans y=866 (0%) up to y=714 (100%)
    const numSegs = 16;

    // Dark obsidian/chrome contrast rail housing behind the spectrum LEDs
    const housingLen = gaugeSpanY * S + 0.34;
    const gaugeBacking = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.16, housingLen),
      new THREE.MeshStandardMaterial({ color: 0x070b18, metalness: 0.72, roughness: 0.28 })
    );
    gaugeBacking.position.set(gaugeX, 0.44, wz(gaugeStartY - gaugeSpanY * 0.5));
    this.tableGroup.add(gaugeBacking);

    this.plungerGaugeMats = [];
    for (let i = 0; i < numSegs; i++) {
      const frac = (i + 0.5) / numSegs;
      // Full spectrum sweep: Violet (275°) -> Blue -> Cyan -> Emerald -> Gold -> Orange -> Magenta/Red (0°)
      const hue = ((1 - frac) * 275) / 360;
      const col = new THREE.Color().setHSL(hue, 1.0, 0.56);
      const isSweetSpot = frac >= SKILL_SHOT_SWEET_MIN && frac <= SKILL_SHOT_SWEET_MAX;
      const mat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col.clone(),
        emissiveIntensity: isSweetSpot ? 1.15 : 0.38,
        roughness: 0.18,
      });
      const segLen = (gaugeSpanY / numSegs) * S * 0.84;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(isSweetSpot ? 0.28 : 0.22, 0.18, segLen), mat);
      bar.position.set(gaugeX, 0.55, wz(gaugeStartY - frac * gaugeSpanY));
      this.tableGroup.add(bar);
      this.plungerGaugeMats.push(mat);
    }

    // Luminous Sweet-Spot Target Zone Bracket framing [SKILL_SHOT_SWEET_MIN .. SKILL_SHOT_SWEET_MAX]
    const sweetMid = (SKILL_SHOT_SWEET_MIN + SKILL_SHOT_SWEET_MAX) * 0.5;
    const sweetZMin = wz(gaugeStartY - SKILL_SHOT_SWEET_MAX * gaugeSpanY);
    const sweetZMax = wz(gaugeStartY - SKILL_SHOT_SWEET_MIN * gaugeSpanY);
    const sweetZMid = wz(gaugeStartY - sweetMid * gaugeSpanY);
    this.plungerSweetBracketMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffd400,
      emissiveIntensity: 1.5,
      roughness: 0.12,
      metalness: 0.3,
    });
    const bracketTop = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.06), this.plungerSweetBracketMat);
    bracketTop.position.set(gaugeX, 0.62, sweetZMin);
    this.tableGroup.add(bracketTop);
    const bracketBot = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.06), this.plungerSweetBracketMat);
    bracketBot.position.set(gaugeX, 0.62, sweetZMax);
    this.tableGroup.add(bracketBot);
    const bracketLeft = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.12, Math.abs(sweetZMax - sweetZMin) + 0.06),
      this.plungerSweetBracketMat
    );
    bracketLeft.position.set(gaugeX - 0.21, 0.62, sweetZMid);
    this.tableGroup.add(bracketLeft);
    const bracketRight = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.12, Math.abs(sweetZMax - sweetZMin) + 0.06),
      this.plungerSweetBracketMat
    );
    bracketRight.position.set(gaugeX + 0.21, 0.62, sweetZMid);
    this.tableGroup.add(bracketRight);

    // Live Sliding Power Needle tracking engine.plungerPull along the spectrum bar
    this.plungerNeedleGroup = new THREE.Group();
    this.plungerNeedleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 1.8,
      roughness: 0.1,
    });
    const needleBar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.08), this.plungerNeedleMat);
    this.plungerNeedleGroup.add(needleBar);
    this.plungerNeedleGroup.position.set(gaugeX, 0.68, wz(gaugeStartY));
    this.tableGroup.add(this.plungerNeedleGroup);
  }

  private buildCentralPrism(): void {
    // Low-profile glowing 3D crystal prism emblem in the heart of the playfield
    this.prismGroup = new THREE.Group();
    this.prismGroup.position.set(wx(250), 0.02, wz(530));

    const triShape = new THREE.Shape();
    triShape.moveTo(0, 1.56);
    triShape.lineTo(1.48, -1.04);
    triShape.lineTo(-1.48, -1.04);
    triShape.closePath();

    const extrudeGeo = new THREE.ExtrudeGeometry(triShape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.04,
      bevelSegments: 2,
    });
    extrudeGeo.rotateX(-Math.PI / 2);

    this.prismGlassMat = new THREE.MeshStandardMaterial({
      color: 0x162140,
      emissive: new THREE.Color(0x0a1c38),
      emissiveIntensity: 0.14,
      transparent: true,
      opacity: 0.7,
      roughness: 0.12,
      metalness: 0.35,
    });
    const baseTri = new THREE.Mesh(extrudeGeo, this.prismGlassMat);
    this.prismGroup.add(baseTri);

    // Internal crystalline spectrum facet plane (visible when prism lights up!)
    const coreCanvas = document.createElement('canvas');
    coreCanvas.width = 256;
    coreCanvas.height = 256;
    const cctx = coreCanvas.getContext('2d')!;
    const coreGrad = cctx.createLinearGradient(20, 20, 236, 236);
    coreGrad.addColorStop(0.0, 'rgba(255, 23, 68, 0.92)');
    coreGrad.addColorStop(0.18, 'rgba(255, 123, 0, 0.92)');
    coreGrad.addColorStop(0.36, 'rgba(255, 212, 0, 0.92)');
    coreGrad.addColorStop(0.54, 'rgba(57, 255, 20, 0.90)');
    coreGrad.addColorStop(0.72, 'rgba(0, 229, 255, 0.92)');
    coreGrad.addColorStop(0.88, 'rgba(61, 90, 254, 0.92)');
    coreGrad.addColorStop(1.0, 'rgba(213, 0, 249, 0.94)');
    cctx.fillStyle = coreGrad;
    cctx.fillRect(0, 0, 256, 256);
    // Crisp internal prism refraction lines
    cctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    cctx.lineWidth = 3;
    cctx.beginPath();
    cctx.moveTo(128, 12);
    cctx.lineTo(128, 244);
    cctx.moveTo(28, 210);
    cctx.lineTo(228, 95);
    cctx.moveTo(228, 210);
    cctx.lineTo(28, 95);
    cctx.stroke();
    const coreTex = new THREE.CanvasTexture(coreCanvas);
    coreTex.colorSpace = THREE.SRGBColorSpace;

    const innerTriShape = new THREE.Shape();
    innerTriShape.moveTo(0, 1.34);
    innerTriShape.lineTo(1.26, -0.88);
    innerTriShape.lineTo(-1.26, -0.88);
    innerTriShape.closePath();
    const innerTriGeo = new THREE.ShapeGeometry(innerTriShape);
    innerTriGeo.rotateX(-Math.PI / 2);
    this.prismCoreMat = new THREE.MeshBasicMaterial({
      map: coreTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.prismCoreMesh = new THREE.Mesh(innerTriGeo, this.prismCoreMat);
    this.prismCoreMesh.position.y = 0.088;
    this.prismCoreMesh.visible = false;
    this.prismGroup.add(this.prismCoreMesh);

    // Glowing triangle outline bars (3 individual materials so a rainbow spectrum wave can travel around the prism!)
    const pts = [
      new THREE.Vector3(0, 0.09, -1.56),
      new THREE.Vector3(1.48, 0.09, 1.04),
      new THREE.Vector3(-1.48, 0.09, 1.04),
      new THREE.Vector3(0, 0.09, -1.56),
    ];
    this.prismEdgeMats = [];
    for (let i = 0; i < 3; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const len = a.distanceTo(b);
      const edgeMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0x00e5ff,
        emissiveIntensity: 1.4,
        roughness: 0.14,
      });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 0.065), edgeMat);
      bar.position.copy(a).add(b).multiplyScalar(0.5);
      bar.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
      this.prismGroup.add(bar);
      this.prismEdgeMats.push(edgeMat);
    }

    // 3D Full-Spectrum Prismatic Light-Up Rig (hugging the playfield below ball height so ball stays 100% unobstructed!)
    this.prismLightGroup = new THREE.Group();
    this.prismLightGroup.visible = false;

    // Soft feathered ray texture (bright at prism edge, smoothly fading outward and across beam width)
    const rayCanvas = document.createElement('canvas');
    rayCanvas.width = 256;
    rayCanvas.height = 64;
    const rctx = rayCanvas.getContext('2d')!;
    const rxGrad = rctx.createLinearGradient(0, 0, 256, 0);
    rxGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    rxGrad.addColorStop(0.05, 'rgba(255, 255, 255, 1.0)');
    rxGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.82)');
    rxGrad.addColorStop(0.9, 'rgba(255, 255, 255, 0.25)');
    rxGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    rctx.fillStyle = rxGrad;
    rctx.fillRect(0, 0, 256, 64);
    rctx.globalCompositeOperation = 'destination-in';
    const ryGrad = rctx.createLinearGradient(0, 0, 0, 64);
    ryGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    ryGrad.addColorStop(0.24, 'rgba(255, 255, 255, 0.88)');
    ryGrad.addColorStop(0.5, 'rgba(255, 255, 255, 1.0)');
    ryGrad.addColorStop(0.76, 'rgba(255, 255, 255, 0.88)');
    ryGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    rctx.fillStyle = ryGrad;
    rctx.fillRect(0, 0, 256, 64);
    const rayTex = new THREE.CanvasTexture(rayCanvas);
    rayTex.colorSpace = THREE.SRGBColorSpace;

    // Subtle radial prismatic halo beneath & around the prism
    const haloCanvas = document.createElement('canvas');
    haloCanvas.width = 256;
    haloCanvas.height = 256;
    const hctx = haloCanvas.getContext('2d')!;
    const hGrad = hctx.createRadialGradient(128, 128, 14, 128, 128, 124);
    hGrad.addColorStop(0.0, 'rgba(0, 229, 255, 0.72)');
    hGrad.addColorStop(0.45, 'rgba(255, 46, 147, 0.44)');
    hGrad.addColorStop(0.78, 'rgba(124, 77, 255, 0.18)');
    hGrad.addColorStop(1.0, 'rgba(124, 77, 255, 0.0)');
    hctx.fillStyle = hGrad;
    hctx.fillRect(0, 0, 256, 256);
    const haloTex = new THREE.CanvasTexture(haloCanvas);
    haloTex.colorSpace = THREE.SRGBColorSpace;

    this.prismHaloMat = new THREE.MeshBasicMaterial({
      map: haloTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const haloMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), this.prismHaloMat);
    haloMesh.rotation.x = -Math.PI / 2;
    haloMesh.position.set(0, 0.042, 0.06);
    this.prismLightGroup.add(haloMesh);

    // Incoming pure white optical light beam entering the left face of the prism
    this.prismInBeamMat = new THREE.MeshBasicMaterial({
      map: rayTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const inLen = 4.45;
    const inGeo = new THREE.PlaneGeometry(inLen, 0.34);
    inGeo.rotateX(-Math.PI / 2);
    inGeo.translate(inLen * 0.5, 0, 0);
    const inBeam = new THREE.Mesh(inGeo, this.prismInBeamMat);
    inBeam.position.set(-0.56, 0.064, -0.02);
    inBeam.rotation.y = Math.PI + 0.19; // aims out toward left cabinet wall
    this.prismLightGroup.add(inBeam);

    // 7-Band Full-Spectrum Outgoing Rainbow Dispersion Fan (Red -> Violet) using NormalBlending so colors stay 100% rich & saturated!
    this.prismSpectrumRays = [];
    const spectrumDefs = [
      { hex: 0xff1744, hue: 0.98, angle: 0.52 },
      { hex: 0xff7b00, hue: 0.08, angle: 0.35 },
      { hex: 0xffd400, hue: 0.14, angle: 0.18 },
      { hex: 0x39ff14, hue: 0.33, angle: 0.01 },
      { hex: 0x00e5ff, hue: 0.52, angle: -0.16 },
      { hex: 0x2979ff, hue: 0.61, angle: -0.33 },
      { hex: 0xd500f9, hue: 0.82, angle: -0.50 },
    ];
    for (let i = 0; i < spectrumDefs.length; i++) {
      const def = spectrumDefs[i];
      const rayLen = 4.75;
      const rayGeo = new THREE.PlaneGeometry(rayLen, 0.36);
      rayGeo.rotateX(-Math.PI / 2);
      rayGeo.translate(rayLen * 0.5, 0, 0);
      const mat = new THREE.MeshBasicMaterial({
        map: rayTex,
        color: def.hex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(rayGeo, mat);
      mesh.position.set(0.46, 0.058 + i * 0.001, -0.22 + i * 0.075);
      mesh.rotation.y = def.angle;
      this.prismLightGroup.add(mesh);
      this.prismSpectrumRays.push({ mesh, mat, baseHue: def.hue, idx: i });
    }

    // 6 Delicate Rotating Prismatic Caustic Starburst Shafts radiating around the prism
    this.prismCausticRays = [];
    for (let i = 0; i < 6; i++) {
      const baseAngle = (i / 6) * Math.PI * 2;
      const cLen = 3.0;
      const cGeo = new THREE.PlaneGeometry(cLen, 0.24);
      cGeo.rotateX(-Math.PI / 2);
      cGeo.translate(cLen * 0.5, 0, 0);
      const mat = new THREE.MeshBasicMaterial({
        map: rayTex,
        color: new THREE.Color().setHSL(i / 6, 0.98, 0.56),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(cGeo, mat);
      mesh.position.set(0, 0.052, 0.02);
      mesh.rotation.y = baseAngle;
      this.prismLightGroup.add(mesh);
      this.prismCausticRays.push({ mesh, mat, baseAngle, idx: i });
    }

    this.prismGroup.add(this.prismLightGroup);

    // Local prismatic PointLight casting dynamic rainbow reflections onto the surrounding playfield (0 when idle)
    this.prismPointLight = new THREE.PointLight(0xffffff, 0, 11.5, 1.55);
    this.prismPointLight.position.set(0, 0.85, 0);
    this.prismGroup.add(this.prismPointLight);

    // Dynamic multiplier readout badge on top of the prism
    this.prismMultCanvas = document.createElement('canvas');
    this.prismMultCanvas.width = 256;
    this.prismMultCanvas.height = 160;
    this.prismMultCtx = this.prismMultCanvas.getContext('2d')!;
    this.prismMultTex = new THREE.CanvasTexture(this.prismMultCanvas);
    this.prismMultTex.colorSpace = THREE.SRGBColorSpace;
    const badge = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 1.05),
      new THREE.MeshBasicMaterial({ map: this.prismMultTex, transparent: true, depthWrite: false })
    );
    badge.rotation.x = -Math.PI / 2;
    badge.position.set(0, 0.12, 0.18);
    this.prismGroup.add(badge);

    this.tableGroup.add(this.prismGroup);
  }

  private buildLockIndicators(): void {
    this.lockGemMats = [];
    this.lockRingMats = [];
    const xs = [196, 250, 304];
    const py = 434;
    const colors = [0x00e5ff, 0xffd400, 0x39ff14];

    for (let i = 0; i < 3; i++) {
      const gx = wx(xs[i]);
      const gz = wz(py);
      const tex = makeTextTexture(`L${i + 1}`, {
        size: 128,
        bg: '#0c1224',
        fg: '#ffffff',
        border: `#${colors[i].toString(16).padStart(6, '0')}`,
        fontSize: 58,
        circular: true,
      });
      const gemMat = new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE.Color(colors[i]),
        emissiveIntensity: 0.28,
        roughness: 0.2,
      });
      const gem = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.06, 8), gemMat);
      gem.position.set(gx, 0.035, gz);
      this.tableGroup.add(gem);

      const ringMat = new THREE.MeshStandardMaterial({
        color: colors[i],
        emissive: colors[i],
        emissiveIntensity: 0.35,
        metalness: 0.55,
        roughness: 0.2,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.038, 10, 8), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(gx, 0.06, gz);
      this.tableGroup.add(ring);

      this.lockGemMats.push(gemMat);
      this.lockRingMats.push(ringMat);
    }
  }

  private buildRollovers(engine: PinballTableEngine): void {
    this.rolloverVisuals = [];
    this.skillShotBeacons = [];
    for (const ro of engine.rollovers) {
      const rx = wx(ro.x);
      const rz = wz(ro.y);
      const rad = ro.radius * S;

      const tex = makeTextTexture(ro.letter, {
        size: 128,
        bg: '#0c1a14',
        fg: '#ffffff',
        border: '#39ff14',
        fontSize: 72,
        circular: true,
      });
      const lensMat = new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE.Color(0x39ff14),
        emissiveIntensity: 0.25,
        roughness: 0.2,
      });
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, 0.05, 24), lensMat);
      lens.position.set(rx, 0.03, rz);
      this.tableGroup.add(lens);

      const ringMat = new THREE.MeshStandardMaterial({
        color: 0x39ff14,
        emissive: 0x39ff14,
        emissiveIntensity: 0.3,
        metalness: 0.6,
        roughness: 0.2,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rad + 0.02, 0.035, 10, 24), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(rx, 0.05, rz);
      this.tableGroup.add(ring);

      // Pulsing 3D Skill Shot Target Beacon floating above the lane during launch!
      const beaconMat = new THREE.MeshStandardMaterial({
        color: 0xffd400,
        emissive: 0xffd400,
        emissiveIntensity: 1.2,
        transparent: true,
        opacity: 0.9,
        roughness: 0.15,
      });
      const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), beaconMat);
      beacon.scale.set(0.85, 1.35, 0.85);
      beacon.position.set(rx, 0.95, rz);
      beacon.visible = false;
      this.tableGroup.add(beacon);

      this.rolloverVisuals.push({ lensMat, ringMat });
      this.skillShotBeacons.push({ mesh: beacon, mat: beaconMat, baseY: 0.95 });
    }
  }

  private buildSpinner(engine: PinballTableEngine): void {
    const buildSingleSpinner = (
      sp: import('./types').SpinnerEntity,
      label: string,
      borderHex: string,
      emissiveHex: number
    ): { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial } => {
      const sx = wx(sp.x);
      const sz = wz(sp.y);
      const halfW = sp.width * S * 0.5;

      // Twin chrome gate posts + crossbar
      const postGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.72, 12);
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, this.cabinetChromeMat);
        post.position.set(sx + side * halfW, 0.36, sz);
        post.castShadow = true;
        this.tableGroup.add(post);
      }
      const bar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.035, sp.width * S + 0.08, 10),
        this.cabinetChromeMat
      );
      bar.rotation.z = Math.PI / 2;
      bar.position.set(sx, 0.66, sz);
      this.tableGroup.add(bar);

      // Spinning neon/chrome blade plate suspended from crossbar
      const tex = makeTextTexture(label, {
        size: 128,
        bg: '#141a32',
        fg: '#ffd400',
        border: borderHex,
        fontSize: 36,
      });
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: emissiveHex,
        emissiveIntensity: 0.75,
        metalness: 0.55,
        roughness: 0.2,
      });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(sp.width * S * 0.84, 0.42, 0.05), mat);
      mesh.position.set(sx, 0.48, sz);
      mesh.castShadow = true;
      this.tableGroup.add(mesh);
      return { mesh, mat };
    };

    const left = buildSingleSpinner(engine.spinner, 'SPIN', '#00e5ff', 0x00e5ff);
    this.spinnerBladeMesh = left.mesh;
    this.spinnerBladeMat = left.mat;

    const right = buildSingleSpinner(engine.rightSpinner, '2X', '#ff2e93', 0xff2e93);
    this.rightSpinnerBladeMesh = right.mesh;
    this.rightSpinnerBladeMat = right.mat;
  }

  private buildBumpers(engine: PinballTableEngine): void {
    this.bumperVisuals = [];
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.92, roughness: 0.14 });
    const diagramKinds: ('prism' | 'wave' | 'diamond')[] = ['prism', 'wave', 'diamond'];

    for (let i = 0; i < engine.bumpers.length; i++) {
      const bm = engine.bumpers[i];
      const group = new THREE.Group();
      group.position.set(wx(bm.x), 0, wz(bm.y));
      const r = bm.radius * S; // 0.42
      const col = new THREE.Color().setHSL(bm.hue / 360, 1.0, 0.56);

      // Glowing skirt ring at playfield level
      const skirtMat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.85,
        roughness: 0.25,
        metalness: 0.2,
      });
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.08, r * 1.15, 0.14, 24), skirtMat);
      skirt.position.y = 0.07;
      skirt.castShadow = true;
      group.add(skirt);

      // Chrome core stem
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.66, r * 0.72, 0.44, 20), chromeMat);
      stem.position.y = 0.32;
      stem.castShadow = true;
      group.add(stem);

      // Prismatic optical-art mushroom dome cap (unique scientific prism/wave/diamond diagram!)
      const capTex = makePrismaticBumperArtTexture(bm.label, `#${col.getHexString()}`, diagramKinds[i % diagramKinds.length]);
      const capMat = new THREE.MeshStandardMaterial({
        map: capTex,
        emissiveMap: capTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.82,
        roughness: 0.18,
        metalness: 0.18,
      });
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.98, r * 1.12, 0.24, 24), capMat);
      cap.position.y = 0.62;
      cap.castShadow = true;
      group.add(cap);

      // Chrome top bevel ring
      const crown = new THREE.Mesh(new THREE.TorusGeometry(r * 0.96, 0.04, 10, 24), chromeMat);
      crown.rotation.x = Math.PI / 2;
      crown.position.y = 0.73;
      group.add(crown);

      const light = new THREE.PointLight(col.getHex(), 2.5, 4.2, 1.8);
      light.position.y = 1.05;
      group.add(light);

      this.tableGroup.add(group);
      this.bumperVisuals.push({ group, capMat, skirtMat, light });
    }
  }

  private buildPopTargets(engine: PinballTableEngine): void {
    this.popTargetVisuals = [];
    for (const pt of engine.popTargets) {
      const group = new THREE.Group();
      group.position.set(wx(pt.x), 0, wz(pt.y));
      const r = pt.radius * S; // 0.28
      const col = new THREE.Color().setHSL(pt.hue / 360, 0.98, 0.56);

      // Flush machined chrome socket ring embedded in playfield floor
      const socket = new THREE.Mesh(new THREE.TorusGeometry(r * 1.06, 0.036, 10, 18), this.cabinetChromeMat);
      socket.rotation.x = Math.PI / 2;
      socket.position.y = 0.025;
      group.add(socket);

      // Glowing spectrum base LED ring
      const ringMat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.85,
        roughness: 0.2,
      });
      const baseRing = new THREE.Mesh(new THREE.TorusGeometry(r * 0.86, 0.024, 8, 18), ringMat);
      baseRing.rotation.x = Math.PI / 2;
      baseRing.position.y = 0.035;
      group.add(baseRing);

      // Animated rising/retracting faceted crystal prism obelisk
      const crystalGroup = new THREE.Group();
      const crystalMat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.75,
        roughness: 0.12,
        metalness: 0.32,
        transparent: true,
        opacity: 0.92,
      });

      // Hexagonal faceted crystal prism column + pointed crystal crown
      const body = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r * 0.84, 0.44, 6), crystalMat);
      body.position.y = 0.24;
      body.castShadow = true;
      crystalGroup.add(body);

      const tip = new THREE.Mesh(new THREE.ConeGeometry(r * 0.62, 0.24, 6), crystalMat);
      tip.position.y = 0.58;
      tip.castShadow = true;
      crystalGroup.add(tip);

      // Crisp wireframe crystal facet edges
      const edgeMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 });
      const bodyEdges = new THREE.LineSegments(new THREE.EdgesGeometry(body.geometry), edgeMat);
      bodyEdges.position.copy(body.position);
      crystalGroup.add(bodyEdges);

      // Supercharge energy halo ring (brightens on hit 1 to signal built momentum & 1 hit left!)
      const haloMat = new THREE.MeshBasicMaterial({
        color: 0xffd400,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const halo = new THREE.Mesh(new THREE.TorusGeometry(r * 1.18, 0.032, 8, 20), haloMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 0.34;
      crystalGroup.add(halo);

      group.add(crystalGroup);
      this.tableGroup.add(group);
      this.popTargetVisuals.push({ group, crystalGroup, crystalMat, ringMat, haloMat, haloMesh: halo });
    }
  }

  private buildSlingshots(engine: PinballTableEngine): void {
    this.slingshotVisuals = [];
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.94, roughness: 0.14 });
    const slingArtTex = makePrismaticSlingshotArtTexture();

    for (const sl of engine.slingshots) {
      const pts = [
        new THREE.Vector2(wx(sl.ax), -wz(sl.ay)),
        new THREE.Vector2(wx(sl.bx), -wz(sl.by)),
        new THREE.Vector2(wx(sl.cx), -wz(sl.cy)),
      ];
      const shape = new THREE.Shape(pts);

      // Raised translucent prismatic-art slingshot housing
      const capGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.36,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.04,
        bevelSegments: 2,
      });
      capGeo.rotateX(-Math.PI / 2);

      const capMat = new THREE.MeshStandardMaterial({
        map: slingArtTex,
        emissiveMap: slingArtTex,
        color: 0xffffff,
        emissive: 0xff2e93,
        emissiveIntensity: 0.65,
        transparent: true,
        opacity: 0.88,
        roughness: 0.18,
      });
      const capMesh = new THREE.Mesh(capGeo, capMat);
      capMesh.position.y = 0.06;
      capMesh.castShadow = true;
      capMesh.receiveShadow = true;
      this.tableGroup.add(capMesh);

      // Stretched glowing rubber band along the active kicker face (A -> B)
      const ax = wx(sl.ax);
      const az = wz(sl.ay);
      const bx = wx(sl.bx);
      const bz = wz(sl.by);
      const len = Math.hypot(bx - ax, bz - az);
      const bandMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xff2e93,
        emissiveIntensity: 1.35,
        roughness: 0.25,
      });
      const band = new THREE.Mesh(new THREE.BoxGeometry(len, 0.18, 0.1), bandMat);
      band.position.set((ax + bx) * 0.5, 0.24, (az + bz) * 0.5);
      band.rotation.y = -Math.atan2(bz - az, bx - ax);
      this.tableGroup.add(band);

      // 3 chrome corner posts
      for (const [px, py] of [
        [sl.ax, sl.ay],
        [sl.bx, sl.by],
        [sl.cx, sl.cy],
      ]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.54, 14), chromeMat);
        post.position.set(wx(px), 0.27, wz(py));
        post.castShadow = true;
        this.tableGroup.add(post);
      }

      this.slingshotVisuals.push({ capMat, bandMat });
    }
  }

  private buildTargets(engine: PinballTableEngine): void {
    this.targetVisuals = [];
    for (const t of engine.targets) {
      const mx = wx((t.x1 + t.x2) * 0.5);
      const mz = wz((t.y1 + t.y2) * 0.5);
      const dx = wx(t.x2) - wx(t.x1);
      const dz = wz(t.y2) - wz(t.y1);
      const len = Math.max(0.42, Math.hypot(dx, dz));
      const col = new THREE.Color().setHSL(t.hue / 360, 1.0, 0.58);

      const tex = makeTextTexture(t.letter, {
        size: 128,
        bg: '#14192e',
        fg: '#ffffff',
        border: `#${col.getHexString()}`,
        fontSize: 74,
      });

      const hitFaceMat = new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: col,
        emissiveIntensity: 0.55,
        roughness: 0.22,
        metalness: 0.15,
      });

      // Clean solid target body material for top, bottom, back, and sides (NO letter on top or back!)
      const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x1e263d,
        emissive: col,
        emissiveIntensity: 0.12,
        roughness: 0.34,
        metalness: 0.55,
      });
      const topCapMat = new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        emissive: col,
        emissiveIntensity: 0.08,
        roughness: 0.24,
        metalness: 0.72,
      });

      const rotY = -Math.atan2(dz, dx);
      // Local +Z in world space is (sin(rotY), 0, cos(rotY)); compare with target hit normal (t.nx, 0, t.ny)
      const plusZDotNormal = Math.sin(rotY) * t.nx + Math.cos(rotY) * t.ny;
      // BoxGeometry face order: [+X, -X, +Y (top), -Y (bottom), +Z, -Z]
      const faceMaterials: THREE.Material[] = [
        bodyMat,
        bodyMat,
        topCapMat,
        bodyMat,
        plusZDotNormal >= 0 ? hitFaceMat : bodyMat,
        plusZDotNormal >= 0 ? bodyMat : hitFaceMat,
      ];

      const h = t.isDrop ? 0.52 : 0.48;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(len, h, 0.14), faceMaterials);
      mesh.position.set(mx, h * 0.5, mz);
      mesh.rotation.y = rotY;
      mesh.castShadow = true;
      this.tableGroup.add(mesh);

      // Glowing floor letter insert right in front of each target
      const ledX = mx + t.nx * 0.42;
      const floorTex = makeTextTexture(t.letter, {
        size: 128,
        bg: '#090d1a',
        fg: '#ffffff',
        border: `#${col.getHexString()}`,
        fontSize: 72,
        circular: true,
      });
      const floorLedMat = new THREE.MeshStandardMaterial({
        map: floorTex,
        emissiveMap: floorTex,
        emissive: col,
        emissiveIntensity: 0.3,
        roughness: 0.2,
      });
      const floorLed = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 18), floorLedMat);
      floorLed.position.set(ledX, 0.02, mz);
      this.tableGroup.add(floorLed);

      this.targetVisuals.push({ mesh, mat: hitFaceMat, baseY: h * 0.5, floorLedMat });
    }
  }

  private buildTrapDoors(engine: PinballTableEngine): void {
    this.trapDoorVisuals = [];
    const steelFrameMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.86,
      roughness: 0.28,
    });
    const darkSteelMat = new THREE.MeshStandardMaterial({
      color: 0x161c2c,
      metalness: 0.82,
      roughness: 0.38,
    });
    const basaltMat = new THREE.MeshStandardMaterial({
      color: 0x1b1d2b,
      metalness: 0.25,
      roughness: 0.82,
      flatShading: true,
    });

    for (const td of engine.trapDoors) {
      const tx = wx(td.x);
      const tz = wz(td.y);
      const r = td.radius * S;
      const col = new THREE.Color().setHSL(td.hue / 360, 1.0, 0.58);

      // Recessed chamber pit
      const pitMat = new THREE.MeshBasicMaterial({ color: 0x04050a });
      const pit = new THREE.Mesh(new THREE.CircleGeometry(r * 0.96, 18), pitMat);
      pit.rotation.x = -Math.PI / 2;
      pit.position.set(tx, 0.022, tz);
      this.tableGroup.add(pit);

      // Status indicator emissive material (used on Vault status lights / Grotto inner crystal glow — NO flat outline torus!)
      const ringMat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.85,
        metalness: 0.55,
        roughness: 0.22,
      });

      const lidPivot = new THREE.Group();
      lidPivot.position.set(tx, 0.06, tz - r);

      if (td.id === 'underground_vault') {
        // === 3D ARMORED VAULT ===
        // Heavy recessed brushed-steel collar (no neon outline ring)
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.12, r * 1.18, 0.07, 16, 1, true), steelFrameMat);
        collar.position.set(tx, 0.035, tz);
        this.tableGroup.add(collar);

        // Armored arched bulkhead housing behind the vault opening
        const bulkhead = new THREE.Mesh(
          new THREE.CylinderGeometry(r * 1.16, r * 1.24, 0.36, 12, 1, false, Math.PI * 0.72, Math.PI * 1.56),
          darkSteelMat
        );
        bulkhead.position.set(tx, 0.18, tz);
        bulkhead.castShadow = true;
        this.tableGroup.add(bulkhead);

        // Twin armored vault status indicator beacons on bulkhead shoulders
        for (const sx of [-1, 1]) {
          const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.1, 10), ringMat);
          beacon.position.set(tx + sx * r * 0.96, 0.39, tz - r * 0.42);
          this.tableGroup.add(beacon);
        }

        // Circular Armored Vault Door (hinged on lidPivot)
        const doorDisc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.95, r * 0.98, 0.09, 20), steelFrameMat);
        doorDisc.position.set(0, 0.02, r);
        doorDisc.castShadow = true;
        lidPivot.add(doorDisc);

        // Bolted perimeter rivets around the circular vault door
        const rivetGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.03, 6);
        for (let k = 0; k < 8; k++) {
          const ang = (k / 8) * Math.PI * 2;
          const rivet = new THREE.Mesh(rivetGeo, this.cabinetChromeMat);
          rivet.position.set(Math.cos(ang) * r * 0.78, 0.072, r + Math.sin(ang) * r * 0.78);
          lidPivot.add(rivet);
        }

        // Rotating 3D Spoked Vault Locking Wheel mounted on the door
        const wheelGroup = new THREE.Group();
        wheelGroup.position.set(0, 0.11, r);
        const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.44, 0.034, 8, 18), this.cabinetChromeMat);
        wheelRim.rotation.x = Math.PI / 2;
        wheelGroup.add(wheelRim);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.08, 12), ringMat);
        wheelGroup.add(hub);
        for (let s = 0; s < 4; s++) {
          const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, r * 0.84, 6), this.cabinetChromeMat);
          spoke.rotation.z = Math.PI / 2;
          spoke.rotation.y = (s * Math.PI) / 4;
          wheelGroup.add(spoke);
        }
        lidPivot.add(wheelGroup);
        this.tableGroup.add(lidPivot);

        this.trapDoorVisuals.push({ lidPivot, ringMat, pitMat, currentAngle: 0, wheelGroup });
      } else {
        // === 3D CRYSTALLINE GROTTO ===
        const crystalMats: THREE.MeshStandardMaterial[] = [];

        // Sculpted low-poly basalt rock arch framing the back & sides of the grotto mouth
        const rockOffsets: [number, number, number, number, number][] = [
          [-r * 0.96, 0.22, -r * 0.15, 0.24, 1.1],
          [-r * 0.74, 0.4, -r * 0.68, 0.28, 1.35],
          [-r * 0.28, 0.56, -r * 0.94, 0.28, 1.15],
          [r * 0.28, 0.56, -r * 0.94, 0.28, 1.15],
          [r * 0.74, 0.4, -r * 0.68, 0.28, 1.35],
          [r * 0.96, 0.22, -r * 0.15, 0.24, 1.1],
        ];
        for (const [ox, oy, oz, rad, sy] of rockOffsets) {
          const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 0), basaltMat);
          rock.position.set(tx + ox, oy, tz + oz);
          rock.scale.set(1.0, sy, 0.92);
          rock.rotation.set(ox * 2.1, oz * 1.7, oy * 1.3);
          rock.castShadow = true;
          this.tableGroup.add(rock);
        }

        // Bioluminescent low-poly crystal shards growing out of the grotto arch
        const shardConfigs: [number, number, number, number, number, number, number][] = [
          [-r * 0.88, 0.36, -r * 0.38, 0.09, 0.36, -0.35, 286],
          [-r * 0.44, 0.64, -r * 0.88, 0.08, 0.34, -0.18, 192],
          [r * 0.44, 0.64, -r * 0.88, 0.08, 0.34, 0.18, 322],
          [r * 0.88, 0.36, -r * 0.38, 0.09, 0.36, 0.35, 272],
        ];
        for (const [ox, oy, oz, rad, sh, rz, hue] of shardConfigs) {
          const cCol = new THREE.Color().setHSL(hue / 360, 0.95, 0.62);
          const cMat = new THREE.MeshStandardMaterial({
            color: cCol,
            emissive: cCol,
            emissiveIntensity: 0.75,
            roughness: 0.14,
            metalness: 0.22,
            flatShading: true,
          });
          crystalMats.push(cMat);
          const shard = new THREE.Mesh(new THREE.ConeGeometry(rad, sh, 5), cMat);
          shard.position.set(tx + ox, oy + sh * 0.35, tz + oz);
          shard.rotation.z = rz;
          shard.rotation.x = 0.22;
          shard.castShadow = true;
          this.tableGroup.add(shard);
        }

        // Natural dark-obsidian faceted stone slab lid (hinges open into the crystal grotto!)
        const slab = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r * 0.95, 0.07, 7), basaltMat);
        slab.position.set(0, 0.015, r);
        slab.castShadow = true;
        lidPivot.add(slab);

        // Glowing central crystal vein inset in the grotto slab
        const vein = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), ringMat);
        vein.scale.set(1.4, 0.45, 0.9);
        vein.position.set(0, 0.06, r);
        lidPivot.add(vein);

        this.tableGroup.add(lidPivot);
        this.trapDoorVisuals.push({ lidPivot, ringMat, pitMat, currentAngle: 0, crystalMats });
      }
    }
  }

  private buildPortals(engine: PinballTableEngine): void {
    this.portalVisuals = [];
    for (const pt of engine.portals) {
      const px = wx(pt.x);
      const pz = wz(pt.y);
      const r = pt.radius * S;
      const col = new THREE.Color().setHSL(pt.hue / 360, 1.0, 0.58);

      // Raised glowing portal outer ring
      const outerMat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 1.1,
        roughness: 0.2,
        metalness: 0.6,
      });
      const outerRing = new THREE.Mesh(new THREE.TorusGeometry(r, 0.055, 12, 28), outerMat);
      outerRing.rotation.x = Math.PI / 2;
      outerRing.position.set(px, 0.14, pz);
      this.tableGroup.add(outerRing);

      // Tilted spinning crystal energy ring above the portal
      const innerRing = new THREE.Mesh(
        new THREE.TorusGeometry(r * 0.72, 0.032, 10, 6),
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: col,
          emissiveIntensity: 1.6,
          roughness: 0.15,
        })
      );
      innerRing.position.set(px, 0.34, pz);
      this.tableGroup.add(innerRing);

      // Glowing vortex core disc
      const vortexMat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
      });
      const vortexMesh = new THREE.Mesh(new THREE.CircleGeometry(r * 0.9, 24), vortexMat);
      vortexMesh.rotation.x = -Math.PI / 2;
      vortexMesh.position.set(px, 0.04, pz);
      this.tableGroup.add(vortexMesh);

      this.portalVisuals.push({ outerRing, innerRing, vortexMesh, outerMat, vortexMat });
    }
  }

  private buildMagneticHold(engine: PinballTableEngine): void {
    const mh = engine.magneticHold;
    const px = wx(mh.x);
    const pz = wz(mh.y);
    const r = mh.radius * S;

    const group = new THREE.Group();
    group.position.set(px, 0, pz);

    // Flush chrome solenoid collar + 6 radial magnetic coil pins
    const chromeBezel = new THREE.Mesh(
      new THREE.TorusGeometry(r * 1.12, 0.052, 10, 28),
      this.cabinetChromeMat
    );
    chromeBezel.rotation.x = Math.PI / 2;
    chromeBezel.position.y = 0.06;
    group.add(chromeBezel);

    const coilPinMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x00e5ff,
      emissiveIntensity: 0.7,
      metalness: 0.85,
      roughness: 0.2,
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.045, 0.14, 8), coilPinMat);
      pin.position.set(Math.cos(a) * r * 1.14, 0.09, Math.sin(a) * r * 1.14);
      group.add(pin);
    }

    // Glowing plasma emitter core disc flush with playfield
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
    });
    const coreDisc = new THREE.Mesh(new THREE.CircleGeometry(r * 1.02, 24), coreMat);
    coreDisc.rotation.x = -Math.PI / 2;
    coreDisc.position.y = 0.035;
    group.add(coreDisc);

    // 3 concentric swirling Lorentz flux rings (outer, mid, inner)
    const outerMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00e5ff,
      emissiveIntensity: 1.0,
      roughness: 0.18,
      metalness: 0.4,
    });
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(r * 1.25, 0.026, 10, 32), outerMat);
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = 0.12;
    group.add(outerRing);

    const midMat = new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0xa855f7,
      emissiveIntensity: 1.15,
      roughness: 0.18,
      metalness: 0.35,
    });
    const midRing = new THREE.Mesh(new THREE.TorusGeometry(r * 0.86, 0.024, 10, 24), midMat);
    midRing.position.y = 0.22;
    group.add(midRing);

    const innerMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x00f5d4,
      emissiveIntensity: 1.4,
      roughness: 0.15,
    });
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(r * 0.56, 0.02, 8, 6), innerMat);
    innerRing.position.y = 0.3;
    group.add(innerRing);

    // Local magnetic field PointLight that flares up while holding/charging a ball
    const light = new THREE.PointLight(0x00e5ff, 1.4, 5.5, 1.7);
    light.position.set(0, 0.8, 0);
    group.add(light);

    this.tableGroup.add(group);
    this.magneticHoldVisual = {
      outerRing,
      midRing,
      innerRing,
      coreDisc,
      outerMat,
      midMat,
      innerMat,
      coreMat,
      light,
    };
  }

  private buildRamps(engine: PinballTableEngine): void {
    this.rampVisuals = [];
    const postMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.2 });

    engine.ramps.forEach((ramp: RampDef, idx: number) => {
      const peakHeight = RAMP_PEAK_HEIGHTS[idx] ?? 1.65;
      const col = new THREE.Color().setHSL(ramp.hue / 360, 1.0, 0.58);

      // Build smooth 3D CatmullRomCurve3 from ramp.points with arched 3D elevation
      const ctrlPts: THREE.Vector3[] = [];
      const n = ramp.points.length;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const p = ramp.points[i];
        ctrlPts.push(new THREE.Vector3(wx(p.x), rampElevation(t, peakHeight), wz(p.y)));
      }
      const curve = new THREE.CatmullRomCurve3(ctrlPts, false, 'centripetal', 0.5);

      const segs = 64;
      const halfW = 0.28;
      const leftRailPts: THREE.Vector3[] = [];
      const rightRailPts: THREE.Vector3[] = [];
      const bedPositions: number[] = [];
      const bedIndices: number[] = [];

      const up = new THREE.Vector3(0, 1, 0);
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const pos = curve.getPoint(t);
        const tan = curve.getTangent(t).normalize();
        const side = new THREE.Vector3().crossVectors(up, tan);
        if (side.lengthSq() < 0.001) side.set(1, 0, 0);
        side.normalize();

        const lp = pos.clone().addScaledVector(side, halfW);
        const rp = pos.clone().addScaledVector(side, -halfW);

        bedPositions.push(lp.x, lp.y, lp.z, rp.x, rp.y, rp.z);
        leftRailPts.push(lp.clone().add(new THREE.Vector3(0, 0.14, 0)));
        rightRailPts.push(rp.clone().add(new THREE.Vector3(0, 0.14, 0)));

        if (i < segs) {
          const base = i * 2;
          bedIndices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
        }

        // Add sleek metallic support posts every ~14 segments where elevated
        if (i > 4 && i < segs - 4 && i % 14 === 0 && pos.y > 0.35) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, pos.y, 10), postMat);
          post.position.set(pos.x, pos.y * 0.5, pos.z);
          post.castShadow = true;
          this.tableGroup.add(post);
        }
      }

      // 1. Translucent Glowing Geometric Crystal Ramp Bed
      const bedGeo = new THREE.BufferGeometry();
      bedGeo.setAttribute('position', new THREE.Float32BufferAttribute(bedPositions, 3));
      bedGeo.setIndex(bedIndices);
      bedGeo.computeVertexNormals();

      const bedMat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.28,
        roughness: 0.18,
        metalness: 0.2,
        side: THREE.DoubleSide,
      });
      const bedMesh = new THREE.Mesh(bedGeo, bedMat);
      this.tableGroup.add(bedMesh);

      // 2. Twin 3D Neon-Chrome Wireform Side Rails
      const railMat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.65,
        metalness: 0.72,
        roughness: 0.22,
      });
      const leftRailCurve = new THREE.CatmullRomCurve3(leftRailPts);
      const rightRailCurve = new THREE.CatmullRomCurve3(rightRailPts);
      const leftRailMesh = new THREE.Mesh(new THREE.TubeGeometry(leftRailCurve, 56, 0.042, 8, false), railMat);
      const rightRailMesh = new THREE.Mesh(new THREE.TubeGeometry(rightRailCurve, 56, 0.042, 8, false), railMat);
      leftRailMesh.castShadow = true;
      rightRailMesh.castShadow = true;
      this.tableGroup.add(leftRailMesh);
      this.tableGroup.add(rightRailMesh);

      // 3. Glowing 3D Entry Archway Gate + Wireform Cross-Tie Ribs + Chasing LED Nodes
      const chaseLeds: THREE.MeshStandardMaterial[] = [];
      const tieGeo = new THREE.CylinderGeometry(0.018, 0.018, halfW * 2.08, 6);
      const ledNodeGeo = new THREE.SphereGeometry(0.052, 8, 8);
      for (let i = 4; i < segs - 2; i += 6) {
        const t = i / segs;
        const pos = curve.getPoint(t);
        const tan = curve.getTangent(t).normalize();
        const side = new THREE.Vector3().crossVectors(up, tan);
        if (side.lengthSq() < 0.001) side.set(1, 0, 0);
        side.normalize();

        // Stainless habitrail cross-tie rib under the track
        const tie = new THREE.Mesh(tieGeo, postMat);
        tie.position.copy(pos).add(new THREE.Vector3(0, -0.02, 0));
        tie.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), side);
        this.tableGroup.add(tie);

        // Chasing LED node mounted on outer rail every 12 segments
        if (i % 12 === 4) {
          const ledMat = new THREE.MeshStandardMaterial({
            color: col,
            emissive: col,
            emissiveIntensity: 0.9,
            roughness: 0.2,
          });
          const led = new THREE.Mesh(ledNodeGeo, ledMat);
          led.position.copy(pos).addScaledVector(side, halfW + 0.06).add(new THREE.Vector3(0, 0.17, 0));
          this.tableGroup.add(led);
          chaseLeds.push(ledMat);
        }
      }

      const archMat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.95,
        roughness: 0.22,
      });
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 10, 20, Math.PI), archMat);
      arch.position.set(wx(ramp.entry.x), 0.12, wz(ramp.entry.y));
      this.tableGroup.add(arch);

      this.rampVisuals.push({ bedMat, railMats: [railMat], archMat, chaseLeds, peakHeight });
    });
  }

  private buildFlippers(engine: PinballTableEngine): void {
    this.flipperGroups = [];
    this.flipperBodyMats = [];
    this.flipperStripeMats = [];
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xb0bdd4, metalness: 0.9, roughness: 0.2 });

    for (const fl of engine.flippers) {
      const group = new THREE.Group();
      group.position.set(wx(fl.pivot.x), 0.04, wz(fl.pivot.y));

      const len = fl.length * S;
      const r0 = fl.baseRadius * S;
      const r1 = fl.tipRadius * S;

      // Extruded tapered 3D flipper bat along +X
      const shape = new THREE.Shape();
      shape.absarc(0, 0, r0, Math.PI * 0.5, Math.PI * 1.5, false);
      shape.lineTo(len, -r1);
      shape.absarc(len, 0, r1, -Math.PI * 0.5, Math.PI * 0.5, false);
      shape.closePath();

      const bodyGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.34,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.03,
        bevelSegments: 2,
      });
      bodyGeo.rotateX(-Math.PI / 2);

      const accentHex = fl.side === 'left' ? 0x00e5ff : 0xff2e93;
      const bodyMat = new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        emissive: accentHex,
        emissiveIntensity: 0.34,
        roughness: 0.25,
        metalness: 0.42,
      });
      const bat = new THREE.Mesh(bodyGeo, bodyMat);
      bat.castShadow = true;
      bat.receiveShadow = true;
      group.add(bat);

      // Glowing neon rubber top inlay stripe (changes color with dynamic flipper power!)
      const stripeMat = new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: accentHex,
        emissiveIntensity: 1.15,
        roughness: 0.22,
      });
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(len * 0.78, 0.06, r0 * 0.65), stripeMat);
      stripe.position.set(len * 0.44, 0.37, 0);
      group.add(stripe);

      // Chrome pivot cap
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(r0 * 0.52, r0 * 0.52, 0.44, 16), chromeMat);
      cap.position.y = 0.2;
      group.add(cap);

      this.tableGroup.add(group);
      this.flipperGroups.push(group);
      this.flipperBodyMats.push(bodyMat);
      this.flipperStripeMats.push(stripeMat);
    }
  }

  private buildSideLanePosts(engine: PinballTableEngine): void {
    this.sideLanePostVisuals = [];
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.92,
      roughness: 0.16,
    });

    for (const post of engine.sideLanePosts) {
      const px = wx(post.x);
      const pz = wz(post.y);
      const r = post.radius * S;

      // Illuminated playfield socket LED ring (stays visible even after post retracts!)
      const baseLedMat = new THREE.MeshStandardMaterial({
        color: 0x39ff14,
        emissive: 0x39ff14,
        emissiveIntensity: 1.0,
        roughness: 0.25,
        metalness: 0.4,
      });
      const baseRing = new THREE.Mesh(new THREE.TorusGeometry(r * 1.05, 0.04, 10, 22), baseLedMat);
      baseRing.rotation.x = Math.PI / 2;
      baseRing.position.set(px, 0.04, pz);
      this.tableGroup.add(baseRing);

      // Dark recessed socket hole
      const hole = new THREE.Mesh(
        new THREE.CircleGeometry(r * 0.95, 18),
        new THREE.MeshBasicMaterial({ color: 0x05070e })
      );
      hole.rotation.x = -Math.PI / 2;
      hole.position.set(px, 0.025, pz);
      this.tableGroup.add(hole);

      // Pop-up post group (retracts vertically below the playfield after 1 save!)
      const postGroup = new THREE.Group();
      postGroup.position.set(px, 0, pz);

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.65, r * 0.72, 0.42, 16), chromeMat);
      shaft.position.y = 0.21;
      shaft.castShadow = true;
      postGroup.add(shaft);

      // High-visibility glowing emerald-gold bumper rubber sleeve
      const ringMat = new THREE.MeshStandardMaterial({
        color: 0x39ff14,
        emissive: 0x39ff14,
        emissiveIntensity: 1.15,
        roughness: 0.22,
        metalness: 0.2,
      });
      const rubberRing = new THREE.Mesh(new THREE.TorusGeometry(r * 0.85, 0.075, 10, 20), ringMat);
      rubberRing.rotation.x = Math.PI / 2;
      rubberRing.position.y = 0.24;
      postGroup.add(rubberRing);

      // Glowing dome cap
      const capMat = new THREE.MeshStandardMaterial({
        color: 0xffea70,
        emissive: 0x39ff14,
        emissiveIntensity: 1.1,
        roughness: 0.18,
        metalness: 0.35,
      });
      const cap = new THREE.Mesh(new THREE.SphereGeometry(r * 0.74, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), capMat);
      cap.position.y = 0.4;
      postGroup.add(cap);

      this.tableGroup.add(postGroup);
      this.sideLanePostVisuals.push({ postGroup, capMat, ringMat, baseLedMat });
    }
  }

  private buildBallAndEffects(): void {
    // 1. Pool of 4 Realistic Metallic Silver 3D Pinballs (exact 0.24u radius matching ramps — no oversized glow/halo!)
    const ballGeo = new THREE.SphereGeometry(0.24, 32, 32);
    const shadowGeo = new THREE.CircleGeometry(0.26, 20);
    const trailGeo = new THREE.SphereGeometry(0.085, 8, 8);

    this.ballRigs = [];
    this.ballTrailMeshes = [];

    for (let bIdx = 0; bIdx < 4; bIdx++) {
      const group = new THREE.Group();

      // Mirror-polished chrome/silver steel pinball that reflects studio environment & dynamic cabinet lighting
      const coreMat = new THREE.MeshPhysicalMaterial({
        color: 0xeaf0f8,
        emissive: 0x000000,
        emissiveIntensity: 0.0,
        metalness: 0.96,
        roughness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.65,
      });
      const coreMesh = new THREE.Mesh(ballGeo, coreMat);
      coreMesh.castShadow = true;
      coreMesh.receiveShadow = false;
      group.add(coreMesh);

      group.visible = bIdx === 0;
      this.tableGroup.add(group);

      // Tight, grounded contact shadow directly beneath each steel pinball
      const shadowDisc = new THREE.Mesh(
        shadowGeo,
        new THREE.MeshBasicMaterial({
          color: 0x010206,
          transparent: true,
          opacity: 0.54,
          depthWrite: false,
        })
      );
      shadowDisc.rotation.x = -Math.PI / 2;
      shadowDisc.position.y = 0.032;
      shadowDisc.visible = bIdx === 0;
      this.tableGroup.add(shadowDisc);

      this.ballRigs.push({
        group,
        coreMesh,
        coreMat,
        shadowDisc,
      });

      const trails: THREE.Mesh[] = [];
      for (let i = 0; i < 12; i++) {
        const tm = new THREE.Mesh(
          trailGeo,
          new THREE.MeshBasicMaterial({ color: 0xd8e6f8, transparent: true, opacity: 0.24, depthWrite: false })
        );
        tm.visible = false;
        this.tableGroup.add(tm);
        trails.push(tm);
      }
      this.ballTrailMeshes.push(trails);
    }

    // 2. Pool of 12 3D Shockwave Rings
    const swGeo = new THREE.TorusGeometry(1, 0.045, 8, 28);
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(
        swGeo,
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 })
      );
      m.rotation.x = Math.PI / 2;
      m.visible = false;
      this.tableGroup.add(m);
      this.shockwavePool.push(m);
    }

    // 3. Pool of 96 Sleek Prismatic Diamond Shards (low-profile & depthWrite:false so they never obscure pinballs!)
    const sparkGeo = new THREE.OctahedronGeometry(0.058, 0);
    for (let i = 0; i < 96; i++) {
      const m = new THREE.Mesh(
        sparkGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        })
      );
      m.visible = false;
      this.tableGroup.add(m);
      this.sparkPool.push(m);
    }

    // 4. Pool of 8 Glowing 3D Prismatic Meteor Shards (for Cosmic Meteor Storm!)
    const meteorCoreGeo = new THREE.OctahedronGeometry(0.32, 0);
    const meteorHaloGeo = new THREE.TorusGeometry(0.42, 0.04, 8, 18);
    const meteorTailGeo = new THREE.ConeGeometry(0.18, 1.05, 8);
    this.meteorPool = [];
    for (let i = 0; i < 8; i++) {
      const group = new THREE.Group();
      const coreMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0x00f5d4,
        emissiveIntensity: 1.4,
        roughness: 0.14,
        metalness: 0.35,
      });
      const core = new THREE.Mesh(meteorCoreGeo, coreMat);
      core.castShadow = true;
      group.add(core);

      const haloMat = new THREE.MeshBasicMaterial({
        color: 0x00f5d4,
        transparent: true,
        opacity: 0.72,
      });
      const halo = new THREE.Mesh(meteorHaloGeo, haloMat);
      halo.rotation.x = Math.PI / 2;
      group.add(halo);

      const tailMat = new THREE.MeshBasicMaterial({
        color: 0xff2e93,
        transparent: true,
        opacity: 0.45,
      });
      const tail = new THREE.Mesh(meteorTailGeo, tailMat);
      tail.rotation.x = -Math.PI / 2;
      tail.position.set(0, 0.08, -0.62);
      group.add(tail);

      group.visible = false;
      this.tableGroup.add(group);
      this.meteorPool.push({ group, core, coreMat, haloMat, tailMat });
    }
  }

  public resize(width: number, height: number): void {
    const w = Math.max(100, Math.floor(width));
    const h = Math.max(100, Math.floor(height));
    this.viewW = w;
    this.viewH = h;

    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.hudCanvas.width = Math.round(w * dpr);
    this.hudCanvas.height = Math.round(h * dpr);
    this.hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public cycleCameraMode(): CameraMode {
    const order: CameraMode[] = ['arcade', 'low', 'high'];
    const idx = order.indexOf(this.cameraMode);
    this.cameraMode = order[(idx + 1) % order.length];
    return this.cameraMode;
  }

  private arrivalIntroStartTime = -1;

  public startArrivalIntro(engineTime: number): void {
    this.arrivalIntroStartTime = engineTime;
  }

  private updateCamera(engine: PinballTableEngine): void {
    const aspect = this.viewW / Math.max(1, this.viewH);
    // Pull camera back gently on narrow portrait phones so the full cabinet width & topper stay unclipped
    const portraitScale = aspect < 0.86 ? Math.min(1.62, 0.86 / Math.max(0.45, aspect)) : 1.0;

    let baseY = 18.8;
    let baseZ = 23.4;
    let lookY = 2.65;
    let lookZ = -1.65;
    let fov = 48;

    if (this.cameraMode === 'low') {
      baseY = 14.2;
      baseZ = 24.0;
      lookY = 2.85;
      lookZ = -2.1;
      fov = 47;
    } else if (this.cameraMode === 'high') {
      baseY = 23.5;
      baseZ = 16.5;
      lookY = 1.1;
      lookZ = -0.9;
      fov = 46;
    }

    if (Math.abs(this.camera.fov - fov) > 0.1) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }

    const shakeX = engine.shakeX * 0.042;
    const shakeY = engine.shakeY * 0.042;
    const targetPosY = baseY * portraitScale + shakeY;
    const targetPosZ = baseZ * portraitScale + engine.cabinetRecoilZ * 0.45;

    // Subtle physical 3D cabinet recoil & rumble vibration
    this.tableGroup.position.set(
      engine.shakeX * 0.014,
      engine.shakeY * 0.008,
      engine.cabinetRecoilZ
    );

    // Smooth Arrival Intro: zoom into the front iridescent nameplate first, then glide to default view
    const INTRO_DURATION = 2.6;
    if (engine.screen === 'playing' && this.arrivalIntroStartTime >= 0) {
      const elapsed = engine.time - this.arrivalIntroStartTime;
      if (elapsed >= 0 && elapsed < INTRO_DURATION) {
        const smoothstep = (u: number) => {
          const c = Math.max(0, Math.min(1, u));
          return c * c * (3 - 2 * c);
        };
        const plaqueZ = BOARD_H / 2 + 0.86;
        const closeY = 0.85;
        const closeZ = 15.8 * Math.max(1, portraitScale * 0.92);
        const startY = 5.4 * portraitScale;
        const startZ = 20.8 * portraitScale;

        let camY: number;
        let camZ: number;
        let curLookY: number;
        let curLookZ: number;
        let camX = shakeX;

        if (elapsed < 0.65) {
          // Phase 1: Smooth zoom-in toward the front iridescent nameplate
          const k = smoothstep(elapsed / 0.65);
          camY = startY + (closeY - startY) * k;
          camZ = startZ + (closeZ - startZ) * k;
          curLookY = 0.45 + (0.12 - 0.45) * k;
          curLookZ = plaqueZ;
        } else if (elapsed < 1.35) {
          // Phase 2: Brief subtle parallax glide across the iridescent nameplate
          const holdU = (elapsed - 0.65) / 0.7;
          camX += Math.sin(holdU * Math.PI) * 0.55;
          camY = closeY + Math.sin(holdU * Math.PI) * 0.12;
          camZ = closeZ - Math.sin(holdU * Math.PI) * 0.45;
          curLookY = 0.12;
          curLookZ = plaqueZ;
        } else {
          // Phase 3: Smooth rise & transition into the default arcade camera view
          const k = smoothstep((elapsed - 1.35) / (INTRO_DURATION - 1.35));
          camY = closeY + (targetPosY - closeY) * k;
          camZ = closeZ + (targetPosZ - closeZ) * k;
          curLookY = 0.12 + (lookY - 0.12) * k;
          curLookZ = plaqueZ + (lookZ - plaqueZ) * k;
        }

        this.camera.position.set(camX, camY, camZ);
        this.camera.lookAt(shakeX * 0.4, curLookY, curLookZ);
        return;
      } else if (elapsed >= INTRO_DURATION) {
        this.arrivalIntroStartTime = -1;
      }
    }

    this.camera.position.set(shakeX, targetPosY, targetPosZ);
    this.camera.lookAt(shakeX * 0.4, lookY, lookZ);
    if (Math.abs(engine.shakeRoll) > 0.0001) {
      this.camera.rotation.z += engine.shakeRoll;
    }
  }

  private syncArtworkTextures(engine: PinballTableEngine): void {
    if (this.currentBackglassId !== engine.remix.backglassId) {
      this.currentBackglassId = engine.remix.backglassId;
      this.applyArtIdToMaterialsIfActive(this.currentBackglassId);
    }

    if (this.currentCityId !== engine.remix.cityId) {
      this.currentCityId = engine.remix.cityId;
      this.applyArtIdToMaterialsIfActive(this.currentCityId);
      const cityArt = getArtById(this.currentCityId);
      this.accentOverheadLight.color.set(cityArt.accentColor);
    }

    if (this.currentArtStyleId !== engine.remix.artStyleId) {
      this.currentArtStyleId = engine.remix.artStyleId;
      const style = getArtStyleById(this.currentArtStyleId);
      this.backglassMat.color.set(style.tintHex);
      this.backglassMat.emissiveIntensity = Math.max(0.45, style.emissiveBoost + 0.35);
      this.backglassMat.needsUpdate = true;

      this.playfieldFloorMat.color.set(style.tintHex);
      this.playfieldFloorMat.emissiveIntensity = style.emissiveBoost;
      this.playfieldFloorMat.needsUpdate = true;

      this.artBladeLeftMat.color.set(style.tintHex);
      this.artBladeRightMat.color.set(style.tintHex);
      this.backdropMat.color.set(style.tintHex);
    }
  }

  private refreshPlayfieldOverlay(engine: PinballTableEngine): void {
    const p = engine.activePlayer;
    const saverOn =
      engine.telemetry.ballSaverTimer > 0 &&
      engine.screen === 'playing' &&
      engine.balls.length <= 1 &&
      engine.telemetry.multiballMode === 'none';
    const wizardOn = engine.telemetry.wizardModeActive;
    const prismWin = engine.telemetry.prismVictoryLit;
    const mouthOpen = engine.centerpiece.mouthOpen;
    const ebLit = p.ebLit;
    const mbMult = engine.telemetry.multiballMultiplier;
    const physMod = engine.activePhysicsModifier;
    const extraKey = `${engine.shotMultiplier}|${engine.rampsHitInCombo.size}|${engine.rampComboTimer > 0 ? 1 : 0}|${engine.twinSpinnerTimer > 0 ? 1 : 0}|${p.modesCompleted.length}`;
    const needsRedraw =
      this.lastOverlayGrid !== engine.remix.wireframeGrid ||
      this.lastOverlayCity !== engine.remix.cityId ||
      this.lastOverlayMult !== p.multiplier ||
      this.lastOverlayMag !== p.magnetCharges ||
      this.lastOverlaySaver !== saverOn ||
      this.lastOverlayLocks !== p.locksLit ||
      this.lastOverlayVaultRamps !== p.vaultRampHits ||
      this.lastOverlayVaultOpen !== p.vaultOpen ||
      this.lastOverlayMulti !== engine.telemetry.multiballMode ||
      this.lastOverlayPrismatic !== engine.telemetry.prismaticSourceActive ||
      this.lastOverlayWizard !== wizardOn ||
      this.lastOverlayPrismWin !== prismWin ||
      this.lastOverlaySkillShot !== engine.telemetry.skillShotActive ||
      this.lastOverlaySkillLane !== engine.telemetry.skillShotLane ||
      this.lastOverlayMode !== engine.activeModeId ||
      this.lastOverlayMouthOpen !== mouthOpen ||
      this.lastOverlayEbLit !== ebLit ||
      this.lastOverlayMbMult !== mbMult ||
      this.lastOverlayPhysMod !== physMod ||
      this.lastOverlayExtraKey !== extraKey;

    if (!needsRedraw) return;
    this.lastOverlayGrid = engine.remix.wireframeGrid;
    this.lastOverlayCity = engine.remix.cityId;
    this.lastOverlayMult = p.multiplier;
    this.lastOverlayMag = p.magnetCharges;
    this.lastOverlaySaver = saverOn;
    this.lastOverlayLocks = p.locksLit;
    this.lastOverlayVaultRamps = p.vaultRampHits;
    this.lastOverlayVaultOpen = p.vaultOpen;
    this.lastOverlayMulti = engine.telemetry.multiballMode;
    this.lastOverlayPrismatic = engine.telemetry.prismaticSourceActive;
    this.lastOverlayWizard = wizardOn;
    this.lastOverlayPrismWin = prismWin;
    this.lastOverlaySkillShot = engine.telemetry.skillShotActive;
    this.lastOverlaySkillLane = engine.telemetry.skillShotLane;
    this.lastOverlayMode = engine.activeModeId;
    this.lastOverlayMouthOpen = mouthOpen;
    this.lastOverlayEbLit = ebLit;
    this.lastOverlayMbMult = mbMult;
    this.lastOverlayPhysMod = physMod;
    this.lastOverlayExtraKey = extraKey;

    const mode = getGameModeById(engine.activeModeId);
    const vaultReq = engine.getVaultRampsRequired();
    const ctx = this.overlayCtx;
    ctx.clearRect(0, 0, TABLE_W, TABLE_H);

    // Subtle dark edge vignette (or bold retro synthwave dark-grid wash during Retro Wizard Mode!)
    if (wizardOn) {
      ctx.fillStyle = 'rgba(10, 4, 26, 0.56)';
      ctx.fillRect(0, 0, TABLE_W, TABLE_H);
      // Retro CRT scanlines
      ctx.fillStyle = 'rgba(0, 229, 255, 0.06)';
      for (let sy = 0; sy < TABLE_H; sy += 6) {
        ctx.fillRect(0, sy, TABLE_W, 2);
      }
      // Bold Retro Synthwave Perspective Wireframe Grid
      ctx.strokeStyle = 'rgba(255, 46, 147, 0.48)';
      ctx.lineWidth = 1.8;
      for (let x = 20; x < PLUNGER_LEFT_WALL; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 36);
        ctx.lineTo(x, TABLE_H - 18);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.42)';
      ctx.lineWidth = 1.6;
      for (let y = 56; y < TABLE_H; y += 32) {
        ctx.beginPath();
        ctx.moveTo(18, y);
        ctx.lineTo(PLUNGER_LEFT_WALL, y);
        ctx.stroke();
      }
    } else {
      const vig = ctx.createRadialGradient(255, 450, 140, 255, 450, 520);
      vig.addColorStop(0, 'rgba(6, 8, 18, 0.05)');
      vig.addColorStop(1, 'rgba(4, 6, 14, 0.36)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, TABLE_W, TABLE_H);

      // Optional remixable vector wireframe grid (tinted by active mode!)
      if (engine.remix.wireframeGrid) {
        ctx.strokeStyle = engine.telemetry.prismaticSourceActive
          ? 'rgba(255, 46, 147, 0.22)'
          : engine.activeModeId === 'cyber_grid'
            ? 'rgba(0, 245, 212, 0.24)'
            : 'rgba(0, 229, 255, 0.12)';
        ctx.lineWidth = engine.activeModeId === 'cyber_grid' ? 1.4 : 1;
        for (let x = 20; x < PLUNGER_LEFT_WALL; x += 36) {
          ctx.beginPath();
          ctx.moveTo(x, 40);
          ctx.lineTo(x, TABLE_H - 20);
          ctx.stroke();
        }
        for (let y = 60; y < TABLE_H; y += 36) {
          ctx.beginPath();
          ctx.moveTo(18, y);
          ctx.lineTo(PLUNGER_LEFT_WALL, y);
          ctx.stroke();
        }
      }
    }

    // Skill Shot Lane Indicator on Playfield when active (soft lane glow + shadow-backed text, no box outline!)
    if (engine.telemetry.skillShotActive && engine.screen === 'playing') {
      const targetRo = engine.rollovers[engine.telemetry.skillShotLane] || engine.rollovers[1];
      ctx.save();
      const sGrad = ctx.createRadialGradient(targetRo.x, 126, 4, targetRo.x, 126, 34);
      sGrad.addColorStop(0, 'rgba(255, 212, 0, 0.36)');
      sGrad.addColorStop(1, 'rgba(255, 212, 0, 0.0)');
      ctx.fillStyle = sGrad;
      ctx.fillRect(targetRo.x - 28, 92, 56, 68);
      ctx.font = 'bold 12px Audiowide, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(4, 6, 16, 0.85)';
      ctx.strokeText('SKILL SHOT', targetRo.x, 82);
      ctx.fillStyle = '#ffd400';
      ctx.fillText('SKILL SHOT', targetRo.x, 82);
      ctx.restore();
    }

    // Centerpiece Creature Open Mouth Shooting Lane Chevron (clean integrated text, no box/outline)
    if (mouthOpen) {
      const mx = engine.centerpiece.x;
      const my = engine.centerpiece.y + 66;
      const arrowCol = ebLit ? '#ffd400' : '#00e5ff';
      ctx.save();
      ctx.translate(mx, my);
      for (const dy of [0, 20]) {
        ctx.beginPath();
        ctx.moveTo(0, -18 + dy);
        ctx.lineTo(15, 0 + dy);
        ctx.lineTo(7, 0 + dy);
        ctx.lineTo(0, -9 + dy);
        ctx.lineTo(-7, 0 + dy);
        ctx.lineTo(-15, 0 + dy);
        ctx.closePath();
        ctx.fillStyle = arrowCol;
        ctx.fill();
      }
      ctx.font = 'bold 11px Audiowide, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(4, 6, 16, 0.88)';
      const mouthTxt = ebLit ? '★ EXTRA BALL ★' : 'SHOOT MOUTH!';
      ctx.strokeText(mouthTxt, 0, 35);
      ctx.fillStyle = arrowCol;
      ctx.fillText(mouthTxt, 0, 35);
      ctx.restore();
    }

    // Incoming white prism beam & full-spectrum rainbow dispersion fan
    const cx = 250;
    const cy = 530;
    ctx.beginPath();
    ctx.moveTo(18, cy + 48);
    ctx.lineTo(cx - 56, cy + 4);
    ctx.strokeStyle = wizardOn || engine.telemetry.prismaticSourceActive
      ? 'rgba(255, 255, 255, 0.92)'
      : 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = wizardOn || engine.telemetry.prismaticSourceActive ? 6 : 4.5;
    ctx.stroke();

    const spectrum = ['#ff1744', '#ff7b00', '#ffd400', '#39ff14', '#00e5ff', '#7c4dff'];
    spectrum.forEach((col, i) => {
      const spread = (i - 2.5) * 16;
      ctx.beginPath();
      ctx.moveTo(cx + 28, cy - 6 + i * 3);
      ctx.lineTo(PLUNGER_LEFT_WALL, cy + spread * 2.4 + 20);
      ctx.lineTo(PLUNGER_LEFT_WALL, cy + spread * 2.4 + 34);
      ctx.lineTo(cx + 26, cy - 2 + i * 3);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.globalAlpha = wizardOn || engine.telemetry.prismaticSourceActive ? 0.42 : 0.24;
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Playfield VAULT / MODE Header & Vault/Grotto Arrows (no dark box or outline — integrated directly into art!)
    ctx.save();
    ctx.font = 'bold 12px Audiowide, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lockBanner = ebLit
      ? '★ EXTRA BALL: MOUTH! ★'
      : wizardOn
        ? `⚡ WIZARD ${mbMult}X ⚡`
        : engine.telemetry.prismaticSourceActive
          ? `PRISMATIC SOURCE ${mbMult}X`
          : engine.balls.length >= 2
            ? `${engine.balls.length}-BALL • ${mbMult}X MULT`
            : p.vaultOpen
              ? `VAULT OPEN • ${p.locksLit}/3`
              : `${mode.shortName} • RAMPS ${p.vaultRampHits}/${vaultReq}`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(4, 6, 16, 0.85)';
    ctx.strokeText(lockBanner, 250, 408);
    ctx.fillStyle = ebLit ? '#ffd400' : wizardOn ? '#ffd400' : p.vaultOpen ? '#39ff14' : '#ffffff';
    ctx.fillText(lockBanner, 250, 408);

    // Shot Multiplier & Active Ramp Combo Callout Insert (2010s/2020s arcade telemetry)
    if (engine.shotMultiplier > 1 || engine.rampComboTimer > 0) {
      ctx.save();
      ctx.font = 'bold 11px Audiowide, sans-serif';
      ctx.textAlign = 'center';
      const multTxt =
        engine.shotMultiplier > 1
          ? `★ ${engine.shotMultiplier}X SHOT MULT • COMBO ${engine.rampsHitInCombo.size}/3 ★`
          : `RAMP CHAIN ${engine.rampsHitInCombo.size}/3 • KEEP SHOOTING!`;
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(4, 6, 16, 0.9)';
      ctx.strokeText(multTxt, 250, 428);
      ctx.fillStyle = engine.shotMultiplier >= 3 ? '#ff2e93' : '#ffd400';
      ctx.fillText(multTxt, 250, 428);
      ctx.restore();
    }

    const drawArrow = (ax: number, ay: number, color: string, label: string, rot = 0, lit = true) => {
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(rot);
      if (lit) {
        ctx.shadowColor = color;
        ctx.shadowBlur = 12;
      }
      ctx.fillStyle = lit ? color : 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(10, 4);
      ctx.lineTo(4, 4);
      ctx.lineTo(4, 10);
      ctx.lineTo(-4, 10);
      ctx.lineTo(-4, 4);
      ctx.lineTo(-10, 4);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.rotate(-rot);
      if (label) {
        ctx.font = 'bold 9px ChakraPetch, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(4, 6, 16, 0.88)';
        ctx.strokeText(label, 0, 20);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(label, 0, 20);
      }
      ctx.restore();
    };

    // Vault & Grotto clean directional arrows (no box/outline around Vault or Grotto!)
    drawArrow(
      136,
      516,
      p.vaultOpen ? '#39ff14' : '#ff7b00',
      p.vaultOpen ? 'LOCK!' : `VAULT ${p.vaultRampHits}/${vaultReq}`
    );
    drawArrow(364, 516, '#a855f7', 'GROTTO');

    // Modern 2010s/2020s Major Shot Directional Chevron Inserts (Ramps + Dual Spinners)
    const rampLit = engine.activeModeId === 'prism_rush' || engine.activeModeId === 'vault_heist' || wizardOn;
    const spinLit = engine.activeModeId === 'neon_overdrive' || engine.twinSpinnerTimer > 0 || wizardOn;
    drawArrow(102, 312, '#00e5ff', 'X-RAMP', -0.22, rampLit || engine.ramps[0].flash > 0);
    drawArrow(326, 422, '#ffd400', 'SPIRAL', 0.14, rampLit || engine.ramps[1].flash > 0);
    drawArrow(404, 300, '#ff2e93', 'ORBIT', 0.24, rampLit || engine.ramps[2].flash > 0);
    drawArrow(92, 376, '#00f5d4', 'SPIN', -0.15, spinLit || engine.spinner.flash > 0);
    drawArrow(416, 374, '#ff7b00', '2X SPIN', 0.15, spinLit || engine.rightSpinner.flash > 0);

    // Upper/Back Lorentz Flux Trap Magnetic Field Ring & Label
    const mh = engine.magneticHold;
    const mhActive = mh.capturedBallId !== null;
    ctx.save();
    ctx.translate(mh.x, mh.y);
    ctx.beginPath();
    ctx.arc(0, 0, mh.fieldRadius, 0, Math.PI * 2);
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = mhActive ? 'rgba(255, 212, 0, 0.78)' : 'rgba(0, 229, 255, 0.42)';
    ctx.lineWidth = mhActive ? 2.4 : 1.5;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = 'bold 8.5px Audiowide, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(4, 6, 16, 0.9)';
    const mhText = mhActive ? 'FLUX HOLD!' : 'LORENTZ TRAP';
    ctx.strokeText(mhText, 0, mh.radius + 14);
    ctx.fillStyle = mhActive ? '#ffd400' : '#00e5ff';
    ctx.fillText(mhText, 0, mh.radius + 14);
    ctx.restore();

    // 6-Mode Illuminated Diamond Insert Arc (Lower-Mid Playfield — Flagship 2010s/2020s Mode Matrix!)
    const modeArcY = [656, 672, 682, 682, 672, 656];
    const modeArcX = [118, 170, 223, 277, 330, 382];
    for (let mi = 0; mi < GAME_MODES.length; mi++) {
      const m = GAME_MODES[mi];
      const mx = modeArcX[mi];
      const my = modeArcY[mi];
      const isAct = m.id === engine.activeModeId;
      const isDone = p.modesCompleted.includes(m.id);
      ctx.save();
      ctx.translate(mx, my);
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(15, 0);
      ctx.lineTo(0, 13);
      ctx.lineTo(-15, 0);
      ctx.closePath();
      if (isAct || isDone) {
        ctx.shadowColor = isDone ? '#ffd400' : m.primaryColor;
        ctx.shadowBlur = isAct ? 14 : 8;
      }
      ctx.fillStyle = isAct
        ? m.primaryColor
        : isDone
          ? 'rgba(255, 212, 0, 0.72)'
          : 'rgba(10, 14, 28, 0.65)';
      ctx.fill();
      ctx.lineWidth = isAct ? 2.2 : 1.3;
      ctx.strokeStyle = isAct ? '#ffffff' : isDone ? '#ffd400' : m.primaryColor;
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.font = 'bold 7.5px Audiowide, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isAct ? '#05070e' : '#f8fafc';
      ctx.fillText(m.shortName.slice(0, 5), 0, 0.5);
      ctx.restore();
    }

    // Inlane Return Multiplier & Feature Inserts (Left & Right Inlanes)
    const drawInlaneInsert = (ix: number, iy: number, txt: string, col: string, lit: boolean) => {
      ctx.save();
      ctx.translate(ix, iy);
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fillStyle = lit ? col : 'rgba(8, 12, 24, 0.55)';
      if (lit) {
        ctx.shadowColor = col;
        ctx.shadowBlur = 10;
      }
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = col;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.font = 'bold 8px Audiowide, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = lit ? '#05070e' : col;
      ctx.fillText(txt, 0, 0.5);
      ctx.restore();
    };
    drawInlaneInsert(78, 726, `${engine.shotMultiplier}X`, '#00e5ff', engine.shotMultiplier > 1);
    drawInlaneInsert(422, 726, 'SPEC', '#ff2e93', engine.rampComboTimer > 0 || wizardOn);
    ctx.restore();

    // Center Drain Magnet / Ball Saver indicator between flippers (no dark circle fill/heavy box!)
    ctx.save();
    ctx.translate(250, 846);
    const hasMagnet = p.magnetCharges > 0;
    const activeColor = hasMagnet ? '#39ff14' : saverOn ? '#00e5ff' : 'rgba(255,255,255,0.45)';
    if (hasMagnet || saverOn) {
      const dGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
      dGrad.addColorStop(0, hasMagnet ? 'rgba(57, 255, 20, 0.28)' : 'rgba(0, 229, 255, 0.28)');
      dGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = dGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.font = 'bold 11px ChakraPetch, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const drainTxt = hasMagnet ? `MAG x${p.magnetCharges}` : saverOn ? 'SAVE' : 'DRAIN';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(4, 6, 16, 0.85)';
    ctx.strokeText(drainTxt, 0, 0);
    ctx.fillStyle = activeColor;
    ctx.fillText(drainTxt, 0, 0);
    ctx.restore();

    this.overlayTex.needsUpdate = true;

    // Update central 3D prism multiplier / physics modifier canvas
    const modParams = engine.getPhysicsModParams();
    const mctx = this.prismMultCtx;
    mctx.clearRect(0, 0, 256, 160);
    mctx.fillStyle = ebLit ? '#ffd400' : wizardOn ? '#ffd400' : engine.telemetry.prismaticSourceActive ? '#ff2e93' : '#ffffff';
    mctx.font = 'bold 60px Audiowide, sans-serif';
    mctx.textAlign = 'center';
    mctx.textBaseline = 'middle';
    const centerBig = ebLit
      ? 'EXTRA!'
      : wizardOn
        ? `WIZ ${mbMult}X`
        : engine.balls.length >= 2
          ? `${mbMult}X MB`
          : `${p.multiplier}X`;
    mctx.fillText(centerBig, 128, 64);
    mctx.fillStyle = physMod !== 'none' ? modParams.color : wizardOn ? '#ff2e93' : mode.primaryColor;
    mctx.font = 'bold 22px ChakraPetch, sans-serif';
    mctx.fillText(physMod !== 'none' ? modParams.label : wizardOn ? '5X FRENZY' : mode.shortName, 128, 126);
    this.prismMultTex.needsUpdate = true;
  }

  private refreshBackglassIndicators(engine: PinballTableEngine): void {
    const p = engine.activePlayer;
    const isPlaying = engine.screen === 'playing';
    const isExtraBall = p.ball > MAX_BALLS_PER_GAME;
    const ebLit = p.ebLit;
    const ballsInPlay = engine.balls.length;
    const isMulti = ballsInPlay >= 2;
    const key = `${engine.screen}|${engine.activePlayerIndex}|${engine.playerCount}|${p.ball}|${p.maxBalls}|${p.extraBallsEarned}|${ebLit}|${p.locksLit}|${p.vaultOpen}|${ballsInPlay}|${engine.telemetry.multiballMode}`;
    if (key === this.lastBgIndicatorKey) return;
    this.lastBgIndicatorKey = key;

    // 1. Render Left Backglass Indicator: BALL NUMBER (clean text + lit pips only, no header words or box)
    const bctx = this.backglassBallCtx;
    bctx.clearRect(0, 0, 512, 176);

    const ballAccent = ebLit || isExtraBall ? '#ffd400' : '#00e5ff';

    bctx.textAlign = 'center';
    bctx.textBaseline = 'middle';
    bctx.font = 'bold 68px Audiowide, sans-serif';
    const ballMainText = !isPlaying
      ? 'BALL 1'
      : isExtraBall
        ? `EX BALL ${p.ball}`
        : `BALL ${Math.min(p.ball, p.maxBalls)}`;
    bctx.lineWidth = 9;
    bctx.strokeStyle = 'rgba(4, 6, 16, 0.9)';
    bctx.strokeText(ballMainText, 256, 78);
    bctx.fillStyle = ebLit || isExtraBall ? '#ffe866' : '#ffffff';
    bctx.fillText(ballMainText, 256, 78);

    // Ball progress LED pips along the bottom of the BALL display
    const totalPips = Math.min(5, Math.max(3, p.maxBalls));
    const pipSpacing = 44;
    const pipStartX = 256 - ((totalPips - 1) * pipSpacing) * 0.5;
    for (let i = 0; i < totalPips; i++) {
      const px = pipStartX + i * pipSpacing;
      const py = 138;
      const isCurrent = isPlaying && i + 1 === p.ball;
      const isPlayed = isPlaying && i + 1 < p.ball;
      bctx.beginPath();
      bctx.arc(px, py, isCurrent ? 11 : 8, 0, Math.PI * 2);
      bctx.fillStyle = isCurrent
        ? ballAccent
        : isPlayed
          ? 'rgba(0, 229, 255, 0.45)'
          : 'rgba(148, 163, 184, 0.35)';
      bctx.fill();
      bctx.strokeStyle = isCurrent ? '#ffffff' : 'rgba(255,255,255,0.45)';
      bctx.lineWidth = isCurrent ? 2.5 : 1.5;
      bctx.stroke();
    }
    this.backglassBallTex.needsUpdate = true;

    // 2. Render Right Backglass Indicator: LOCKS (clean text + lit segments only, no header words or box)
    const lctx = this.backglassLockCtx;
    lctx.clearRect(0, 0, 512, 176);

    lctx.textAlign = 'center';
    lctx.textBaseline = 'middle';
    lctx.font = 'bold 60px Audiowide, sans-serif';
    const lockMainText = isMulti ? `${ballsInPlay}-BALL MB` : `LOCKS: ${p.locksLit}/3`;
    lctx.lineWidth = 9;
    lctx.strokeStyle = 'rgba(4, 6, 16, 0.9)';
    lctx.strokeText(lockMainText, 256, 78);
    lctx.fillStyle = isMulti ? '#ffea70' : p.locksLit > 0 ? '#ffd400' : '#ffffff';
    lctx.fillText(lockMainText, 256, 78);

    // 3 illuminated lock segments along the bottom of the LOCKS display
    const segW = 92;
    const segGap = 18;
    const segStartX = 256 - (segW * 3 + segGap * 2) * 0.5;
    const segColors = ['#00e5ff', '#ffd400', '#ff2e93'];
    for (let i = 0; i < 3; i++) {
      const sx = segStartX + i * (segW + segGap);
      const lit = isMulti || i < p.locksLit;
      lctx.fillStyle = lit ? segColors[i] : 'rgba(148, 163, 184, 0.2)';
      lctx.fillRect(sx, 134, segW, 18);
      lctx.strokeStyle = lit ? '#ffffff' : 'rgba(255,255,255,0.32)';
      lctx.lineWidth = 2;
      lctx.strokeRect(sx, 134, segW, 18);
    }
    this.backglassLockTex.needsUpdate = true;
  }

  private updateNeonLighting(engine: PinballTableEngine): void {
    const t = engine.time;
    const isWizard = engine.telemetry.wizardModeActive;
    const isPrismatic = engine.telemetry.prismaticSourceActive || isWizard;
    const isMulti = engine.balls.length >= 2;
    const isDynamicShow = isMulti || isPrismatic || isWizard || engine.meteorStorm.active;
    const targetDyn = isDynamicShow ? 1 : 0;
    this.dynamicLightingLevel += (targetDyn - this.dynamicLightingLevel) * 0.08;
    const dyn = this.dynamicLightingLevel;

    const hasMission = Boolean(engine.activeMission);
    const comboFactor = Math.min(1, engine.telemetry.comboChain / 6);
    const mode = getGameModeById(engine.activeModeId);

    // Flashing retro synthwave/arcade palette in Retro Wizard Mode, sweeping prismatic show in Multiball!
    const cycleSpeed = isWizard ? 0.58 : isPrismatic ? 0.42 : isMulti ? 0.28 : hasMission ? 0.06 : 0.02 + comboFactor * 0.03;
    const wizardStrobe = isWizard ? (Math.floor(t * 7) % 2 === 0 ? 0.88 : 0.52) : 0;
    const primaryHue = isWizard ? wizardStrobe : (mode.primaryHue / 360 + t * cycleSpeed) % 1;
    const secondaryHue = isWizard ? (wizardStrobe + 0.36) % 1 : (mode.secondaryHue / 360 + t * cycleSpeed + (isMulti ? 0.18 : 0)) % 1;
    const multiBeat = isMulti ? 0.08 * Math.sin(t * 9.5) + 0.04 * Math.cos(t * 4.7) : 0;
    const pulse = 1 + Math.min(0.22, engine.prismPulse * 0.14) + (isWizard ? Math.sin(t * 12) * 0.09 : isPrismatic ? Math.sin(t * 8) * 0.07 : multiBeat + Math.sin(t * 2.4) * 0.03);

    // Sweeping cabinet side wash lights travel along the rails during multiball (crisp contrast, zero blowout!)
    const sweepZ = isMulti || isPrismatic || isWizard ? Math.sin(t * (isWizard ? 4.2 : 2.6)) * 6.8 : 1.5;
    this.leftCabinetLight.position.set(-8.0, 3.2 + dyn * 0.6, sweepZ);
    this.rightCabinetLight.position.set(8.0, 3.2 + dyn * 0.6, -sweepZ);

    this.accentOverheadLight.color.setHSL(primaryHue, isDynamicShow ? 0.84 : 0.62, isDynamicShow ? 0.52 : 0.66);
    this.accentOverheadLight.intensity = (isWizard ? 7.8 : isPrismatic ? 7.4 : isMulti ? 7.0 : 6.8) * pulse;

    this.frontRimLight.color.setHSL(secondaryHue, isDynamicShow ? 0.85 : 0.6, 0.54);
    this.frontRimLight.intensity = (isWizard ? 5.6 : isPrismatic ? 5.2 : isMulti ? 5.0 : 4.6) * pulse;

    this.leftCabinetLight.color.setHSL(primaryHue, 0.92, 0.48);
    this.leftCabinetLight.intensity = (isWizard ? 6.8 : isPrismatic ? 6.4 : isMulti ? 6.0 : 4.8) * pulse;

    this.rightCabinetLight.color.setHSL(secondaryHue, 0.92, 0.48);
    this.rightCabinetLight.intensity = (isWizard ? 6.8 : isPrismatic ? 6.4 : isMulti ? 6.0 : 4.8) * pulse;

    this.underglowLeft.color.setHSL((primaryHue + 0.06) % 1, 0.94, 0.46);
    this.underglowLeft.intensity = (isWizard ? 9.5 : isPrismatic ? 9.0 : isMulti ? 8.5 : 7.2) * pulse;

    this.underglowRight.color.setHSL((secondaryHue + 0.08) % 1, 0.94, 0.46);
    this.underglowRight.intensity = (isWizard ? 9.5 : isPrismatic ? 9.0 : isMulti ? 8.5 : 7.2) * pulse;

    // Live ball position & event energy drive reactive chrome rail & iridescent front plaque lighting!
    const primaryBall = engine.balls[0];
    const ballU = primaryBall ? Math.max(0, Math.min(1, primaryBall.x / TABLE_W)) : 0.5;
    const ballV = primaryBall ? Math.max(0, Math.min(1, primaryBall.y / TABLE_H)) : 0.5;
    const eventEnergy = Math.min(1.2, engine.prismPulse * 0.85 + engine.lockFlash * 0.9 + comboFactor * 0.45);
    const leftProx = 1 - ballU;
    const rightProx = ballU;

    const leftRailHue = (primaryHue + leftProx * 0.14 + eventEnergy * 0.08) % 1;
    const rightRailHue = (secondaryHue + rightProx * 0.14 + eventEnergy * 0.08) % 1;
    const bonusFlash = engine.bonusFlash;
    const bonusHueNorm = (engine.bonusFlashHue / 360) % 1;

    this.leftRailNeonMat.color.setHSL(bonusFlash > 0.25 ? bonusHueNorm : leftRailHue, 0.94, 0.52 + engine.railFlashLeft * 0.2);
    this.leftRailNeonMat.emissive.setHSL(bonusFlash > 0.25 ? bonusHueNorm : leftRailHue, 0.94, 0.48 + engine.railFlashLeft * 0.22);
    this.leftRailNeonMat.emissiveIntensity =
      (isWizard ? 0.98 : isPrismatic ? 0.9 : isMulti ? 0.84 : 0.6 + leftProx * 0.28 + eventEnergy * 0.3) * pulse +
      engine.railFlashLeft * 0.78 +
      bonusFlash * 0.42;

    this.rightRailNeonMat.color.setHSL(bonusFlash > 0.25 ? bonusHueNorm : rightRailHue, 0.94, 0.52 + engine.railFlashRight * 0.2);
    this.rightRailNeonMat.emissive.setHSL(bonusFlash > 0.25 ? bonusHueNorm : rightRailHue, 0.94, 0.48 + engine.railFlashRight * 0.22);
    this.rightRailNeonMat.emissiveIntensity =
      (isWizard ? 0.98 : isPrismatic ? 0.9 : isMulti ? 0.84 : 0.6 + rightProx * 0.28 + eventEnergy * 0.3) * pulse +
      engine.railFlashRight * 0.78 +
      bonusFlash * 0.42;

    this.topNeonMat.color.setHSL(primaryHue, 0.92, 0.54);
    this.topNeonMat.emissive.setHSL(primaryHue, 0.92, 0.5);
    this.topNeonMat.emissiveIntensity = (isWizard ? 0.9 : isPrismatic ? 0.84 : isMulti ? 0.8 : 0.6) * pulse + bonusFlash * 0.35;

    this.midNeonMat.color.setHSL(secondaryHue, 0.92, 0.54);
    this.midNeonMat.emissive.setHSL(secondaryHue, 0.92, 0.5);
    this.midNeonMat.emissiveIntensity = (isWizard ? 0.9 : isPrismatic ? 0.84 : isMulti ? 0.8 : 0.6) * pulse + bonusFlash * 0.35;

    // Dynamic Chrome Side-Rail LED Strips: crisp contrast + localized rail strike flashes + bonus shimmer!
    if (this.railLedMesh && this.railLedCount > 0) {
      const half = this.railLedCount / 2;
      for (let i = 0; i < this.railLedCount; i++) {
        const side = i < half ? 0 : 1;
        const idx = i % half;
        const u = idx / Math.max(1, half - 1);
        const sideWeight = side === 0 ? 0.35 + leftProx * 0.65 : 0.35 + rightProx * 0.65;
        const distToBall = Math.abs(u - ballV);
        const ballGlow = Math.exp(-distToBall * distToBall * 22) * sideWeight;

        // Check localized mitred chrome rail strike pulses along this side
        let impactBoost = 0;
        for (let r = 0; r < engine.railImpacts.length; r++) {
          const ri = engine.railImpacts[r];
          if ((side === 0 && ri.side === 'right') || (side === 1 && ri.side === 'left')) continue;
          const riV = Math.max(0, Math.min(1, ri.y / TABLE_H));
          const du = u - riV;
          const frac = ri.life / Math.max(0.01, ri.maxLife);
          const local = Math.exp(-du * du * 48) * frac * (0.65 + ri.intensity * 0.55);
          if (local > impactBoost) impactBoost = local;
        }

        if (impactBoost > 0.14) {
          // Crisp silver-cyan metallic flash right where the ball struck the chrome rail
          this.tmpColor.setHSL(0.54, Math.max(0.2, 0.85 - impactBoost * 0.55), Math.min(0.88, 0.52 + impactBoost * 0.36));
        } else if (bonusFlash > 0.12) {
          // Radiant crystalline bonus chase along the perimeter chrome rails
          const bWave = 0.5 + 0.5 * Math.sin(u * Math.PI * 5 - t * 20 + side * Math.PI);
          this.tmpColor.setHSL((bonusHueNorm + u * 0.16) % 1, 0.96, Math.min(0.72, 0.36 + bWave * 0.24 + bonusFlash * 0.16));
        } else if (isDynamicShow) {
          // Crisp, high-contrast saturated chase (capped luminance so playfield & silver pinballs pop cleanly)
          const hue = (u * 1.4 - t * (isWizard ? 1.6 : 1.05) + side * 0.5 + ballGlow * 0.2 + 10) % 1;
          const wave = 0.5 + 0.5 * Math.sin(u * Math.PI * 6 - t * (isWizard ? 18 : 12) + side * Math.PI);
          const lum = Math.min(0.68, 0.32 + wave * 0.24 + ballGlow * 0.16);
          this.tmpColor.setHSL(hue, 0.98, lum);
        } else {
          const baseHue = (side === 0 ? leftRailHue : rightRailHue + ballGlow * 0.18) % 1;
          const idleWave = 0.5 + 0.5 * Math.sin(u * Math.PI * 2 - t * 2.4);
          const lum = 0.14 + idleWave * 0.08 + ballGlow * 0.42 + eventEnergy * 0.16;
          this.tmpColor.setHSL(baseHue, 0.92, Math.min(0.72, lum));
        }
        this.railLedMesh.setColorAt(i, this.tmpColor);
      }
      if (this.railLedMesh.instanceColor) {
        this.railLedMesh.instanceColor.needsUpdate = true;
      }
    }

    // Dynamic Iridescent Front Nameplate: shifts & pulses with live ball position, Front Cabinet Art, and Prism Lighting upgrade!
    if (this.frontPlaqueBorderMat && this.frontPlaqueFaceMat) {
      const frontArtHueOffset =
        engine.remix.frontCabinetArtId === 'spectrum_chevron'
          ? 0.34
          : engine.remix.frontCabinetArtId === 'solar_prism'
            ? 0.08
            : engine.remix.frontCabinetArtId === 'nebula_chrome'
              ? 0.76
              : 0;
      const lightingMult = 1 + (engine.upgrades.prismLighting || 0) * 0.2;
      const plaqueHue = (primaryHue + frontArtHueOffset + ballU * 0.28 + ballV * 0.18 + t * (isDynamicShow ? 0.45 : 0.08)) % 1;
      const flipperProximity = Math.max(0, (ballV - 0.55) / 0.45);
      const plaquePulse = (0.42 + flipperProximity * 0.45 + eventEnergy * 0.55 + bonusFlash * 0.35 + (isDynamicShow ? 0.38 + 0.22 * Math.sin(t * 10) : 0)) * lightingMult;
      this.frontPlaqueBorderMat.emissive.setHSL(plaqueHue, 0.95, 0.54);
      this.frontPlaqueBorderMat.emissiveIntensity = Math.min(1.85, plaquePulse);
      this.frontPlaqueBorderMat.iridescenceIOR = 1.42 + 0.26 * Math.sin(t * 2.2 + ballU * Math.PI);

      this.frontPlaqueFaceMat.emissive.setHSL((plaqueHue + 0.12) % 1, 0.72, 0.35);
      this.frontPlaqueFaceMat.emissiveIntensity = (0.16 + flipperProximity * 0.18 + eventEnergy * 0.24 + (isDynamicShow ? 0.2 : 0)) * lightingMult;
    }

    // Animated Prismatic Backglass Display Trim + 3D Lock Pips
    if (this.backglassDisplayTrimMat) {
      const trimHue = bonusFlash > 0.2 ? bonusHueNorm : (t * (isWizard ? 0.85 : isMulti ? 0.42 : 0.14) + primaryHue * 0.5) % 1;
      this.backglassDisplayTrimMat.color.setHSL(trimHue, 0.96, 0.6);
      this.backglassDisplayTrimMat.emissive.setHSL(trimHue, 0.96, 0.56);
      this.backglassDisplayTrimMat.emissiveIntensity = 0.85 + engine.prismPulse * 0.45 + engine.lockFlash * 0.5 + bonusFlash * 0.65;
    }
    const locks = engine.activePlayer.locksLit;
    const pipHex = [0x00e5ff, 0xffd400, 0xff2e93];
    for (let i = 0; i < this.backglassLockPipMats.length; i++) {
      const pm = this.backglassLockPipMats[i];
      const lit = isMulti || i < locks;
      const nextTarget = !isMulti && i === locks && engine.activePlayer.vaultOpen;
      if (isMulti) {
        pm.color.setHSL((t * 0.65 + i * 0.3) % 1, 0.98, 0.6);
        pm.emissive.setHSL((t * 0.65 + i * 0.3) % 1, 0.98, 0.56);
        pm.emissiveIntensity = 1.35 + Math.sin(t * 10 + i * 2) * 0.25;
      } else {
        pm.color.setHex(pipHex[i]);
        pm.emissive.setHex(pipHex[i]);
        pm.emissiveIntensity = lit
          ? 1.3 + engine.lockFlash * 0.6
          : nextTarget
            ? 0.55 + Math.sin(t * 7) * 0.35
            : 0.12;
      }
    }

    // Animated Prismatic LED Marquee Chase around the Backglass Frame & Topper Crown!
    const skillOn = engine.telemetry.skillShotActive && engine.screen === 'playing';
    const chaseSpeed = isWizard
      ? 1.55
      : isPrismatic
        ? 1.1
        : isMulti
          ? 0.8
          : 0.28 + comboFactor * 0.48 + engine.lockFlash * 0.6;
    if (this.backglassLedMesh && this.backglassLedCount > 0) {
      for (let i = 0; i < this.backglassLedCount; i++) {
        const u = i / this.backglassLedCount;
        const hue = skillOn
          ? (0.12 + 0.42 * (0.5 + 0.5 * Math.sin(u * Math.PI * 6 - t * 5))) % 1
          : (u * 2.0 - t * chaseSpeed + 10) % 1;
        const wave = 0.5 + 0.5 * Math.sin(u * Math.PI * (isMulti ? 12 : 8) - t * (isWizard ? 16 : isMulti ? 11 : 6.5));
        const flashBoost = engine.lockFlash * 0.22 + engine.prismPulse * 0.14;
        const lum = Math.min(0.86, 0.34 + wave * 0.34 + flashBoost);
        this.tmpColor.setHSL(hue, 0.98, lum);
        this.backglassLedMesh.setColorAt(i, this.tmpColor);
      }
      if (this.backglassLedMesh.instanceColor) {
        this.backglassLedMesh.instanceColor.needsUpdate = true;
      }
    }
    const topperEventKind = engine.telemetry.topperEventKind;
    const topperEventInt = engine.telemetry.topperEventIntensity;
    const isTopperJackpot = topperEventKind === 'jackpot' && topperEventInt > 0.01;
    const isTopperEaster = topperEventKind === 'easter_egg' && topperEventInt > 0.01;

    if (this.topperLedMesh && this.topperLedCount > 0) {
      for (let i = 0; i < this.topperLedCount; i++) {
        const u = i / Math.max(1, this.topperLedCount - 1);
        const symDist = Math.abs(u - 0.5) * 2;
        if (isTopperJackpot) {
          // High-speed golden-prismatic center-out strobe burst on jackpots!
          const burstWave = 0.5 + 0.5 * Math.sin(symDist * Math.PI * 5 - t * 22);
          const goldOrPrism = (i + Math.floor(t * 14)) % 3 === 0 ? 0.13 : (symDist * 0.9 - t * 2.2 + 10) % 1;
          const lum = Math.min(0.96, 0.52 + burstWave * 0.44 * topperEventInt);
          this.tmpColor.setHSL(goldOrPrism, 1.0, lum);
        } else if (isTopperEaster) {
          // Ethereal ultraviolet / aurora diamond sparkle wave on easter egg discovery!
          const sparkle = 0.5 + 0.5 * Math.sin(u * Math.PI * 10 + t * 16 + (i % 2) * Math.PI);
          const auroraHue = (0.52 + 0.34 * (0.5 + 0.5 * Math.sin(u * Math.PI * 3 - t * 4.5))) % 1;
          const lum = Math.min(0.95, 0.48 + sparkle * 0.45 * topperEventInt);
          this.tmpColor.setHSL(auroraHue, 0.98, lum);
        } else {
          const hue = (symDist * 0.85 - t * (chaseSpeed * 1.15) + 10) % 1;
          const wave = 0.5 + 0.5 * Math.sin(symDist * Math.PI * 3 - t * (isWizard ? 14 : 7.5));
          const lum = Math.min(0.88, 0.38 + wave * 0.34 + engine.prismPulse * 0.16 + engine.lockFlash * 0.2);
          this.tmpColor.setHSL(hue, 0.98, lum);
        }
        this.topperLedMesh.setColorAt(i, this.tmpColor);
      }
      if (this.topperLedMesh.instanceColor) {
        this.topperLedMesh.instanceColor.needsUpdate = true;
      }
    }

    const lightingBoost = 1 + (engine.upgrades.prismLighting || 0) * 0.22;
    const lightingSpeedBoost = 1 + (engine.upgrades.prismLighting || 0) * 0.28;
    for (let i = 0; i < this.apronStripMats.length; i++) {
      const segHue = (i / this.apronStripMats.length + t * (isWizard ? 0.9 : isPrismatic ? 0.55 : isMulti ? 0.28 : 0.08) * lightingSpeedBoost) % 1;
      this.apronStripMats[i].color.setHSL(segHue, 0.95, 0.54);
      this.apronStripMats[i].emissive.setHSL(segHue, 0.95, 0.5);
      this.apronStripMats[i].emissiveIntensity = (isWizard ? 1.2 : isPrismatic ? 0.98 : isMulti ? 0.8 : 0.62) * lightingBoost;
    }

    if (this.topperRig) {
      const letters = this.topperRig.letterMats;
      for (let i = 0; i < letters.length; i++) {
        if (isTopperJackpot) {
          const centerDist = Math.abs(i - (letters.length - 1) * 0.5);
          const strobe = 0.5 + 0.5 * Math.sin(t * 20 - centerDist * 1.15);
          const jHue = strobe > 0.62 ? 0.13 : (i / letters.length + t * 1.35) % 1;
          letters[i].color.setHSL(jHue, 1.0, 0.6 + strobe * 0.25 * topperEventInt);
          letters[i].emissive.setHSL(jHue, 1.0, 0.56);
          letters[i].emissiveIntensity = 0.95 + (0.65 + strobe * 0.75) * topperEventInt;
        } else if (isTopperEaster) {
          const wave = 0.5 + 0.5 * Math.sin(t * 14 - i * 0.85);
          const eHue = (0.48 + (i / letters.length) * 0.42 + t * 0.65) % 1;
          letters[i].color.setHSL(eHue, 1.0, 0.62);
          letters[i].emissive.setHSL(eHue, 1.0, 0.55);
          letters[i].emissiveIntensity = 0.9 + (0.55 + wave * 0.65) * topperEventInt;
        } else {
          const lh = (i / letters.length + t * (isWizard ? 0.75 : isPrismatic ? 0.45 : isMulti ? 0.22 : 0.07)) % 1;
          const wave = 0.5 + 0.5 * Math.sin(t * (isWizard ? 12 : isPrismatic ? 7 : 3.0) - i * 0.55);
          letters[i].color.setHSL(lh, 0.96, 0.56);
          letters[i].emissive.setHSL(lh, 0.96, 0.5);
          letters[i].emissiveIntensity = (isWizard ? 0.88 : isPrismatic ? 0.72 : 0.45) + wave * (isWizard ? 0.45 : isPrismatic ? 0.35 : 0.26);
        }
      }

      const archHue = isTopperJackpot
        ? (Math.floor(t * 10) % 2 === 0 ? 0.13 : (t * 1.2) % 1)
        : isTopperEaster
          ? (0.52 + 0.32 * (0.5 + 0.5 * Math.sin(t * 5.5))) % 1
          : primaryHue;
      this.topperRig.archTrimMat.color.setHSL(archHue, 0.98, 0.58);
      this.topperRig.archTrimMat.emissive.setHSL(archHue, 0.98, 0.54);
      this.topperRig.archTrimMat.emissiveIntensity =
        (isWizard ? 1.15 : isPrismatic ? 0.9 : 0.6) + topperEventInt * (isTopperJackpot ? 1.35 : 1.15);

      this.topperRig.backglowLight.color.setHSL(archHue, 0.96, 0.58);
      this.topperRig.backglowLight.intensity =
        (isWizard ? 6.8 : isPrismatic ? 5.5 : 3.6) + topperEventInt * (isTopperJackpot ? 9.5 : 8.2);

      // Sweeping topper spotlight beams & twin event point lights (hidden when idle)
      const showEventBeams = isTopperJackpot || isTopperEaster;
      this.topperRig.eventBeamGroup.visible = showEventBeams;
      if (showEventBeams) {
        const leftHue = isTopperJackpot ? (0.12 + 0.08 * Math.sin(t * 12)) % 1 : (0.5 + t * 0.55) % 1;
        const rightHue = isTopperJackpot ? (0.88 + 0.14 * Math.cos(t * 12) + 1) % 1 : (0.82 + t * 0.55) % 1;
        const strobePulse = isTopperJackpot ? 0.72 + 0.28 * Math.sin(t * 22) : 0.76 + 0.24 * Math.sin(t * 10);

        this.topperRig.eventLightLeft.color.setHSL(leftHue, 1.0, 0.58);
        this.topperRig.eventLightLeft.intensity = 10.5 * topperEventInt * strobePulse;
        this.topperRig.eventLightRight.color.setHSL(rightHue, 1.0, 0.58);
        this.topperRig.eventLightRight.intensity = 10.5 * topperEventInt * (1.5 - strobePulse);

        this.topperRig.eventCrownHaloMat.color.setHSL(archHue, 0.98, 0.62);
        this.topperRig.eventCrownHaloMat.opacity = 0.55 * topperEventInt * strobePulse;

        for (let i = 0; i < this.topperRig.eventBeams.length; i++) {
          const b = this.topperRig.eventBeams[i];
          const sweep = Math.sin(t * (isTopperJackpot ? 6.8 : 3.6) + i * 0.85) * (isTopperJackpot ? 0.24 : 0.18);
          b.mesh.rotation.z = b.baseAngle + sweep;
          const beamHue = isTopperJackpot
            ? (i % 2 === 0 ? 0.13 : (i / this.topperRig.eventBeams.length + t * 1.1) % 1)
            : (0.48 + (i / this.topperRig.eventBeams.length) * 0.44 + t * 0.45) % 1;
          const beamPulse = 0.65 + 0.35 * Math.sin(t * (isTopperJackpot ? 18 : 9) + i * 1.1);
          b.mat.color.setHSL(beamHue, 1.0, 0.62);
          b.mat.opacity = 0.52 * topperEventInt * beamPulse;
        }
      } else {
        this.topperRig.eventLightLeft.intensity = 0;
        this.topperRig.eventLightRight.intensity = 0;
      }
    }

    if (this.backglassTitleRig) {
      const bgLetters = this.backglassTitleRig.letterMats;
      for (let i = 0; i < bgLetters.length; i++) {
        const bh = (0.92 + (i / bgLetters.length) * 0.76 + t * (isWizard ? 0.5 : isPrismatic ? 0.28 : 0.04)) % 1;
        bgLetters[i].color.setHSL(bh, 0.95, 0.6);
        bgLetters[i].emissive.setHSL(bh, 0.95, 0.52);
        bgLetters[i].emissiveIntensity =
          (isWizard ? 1.05 : isPrismatic ? 0.88 : 0.66) + Math.sin(t * 2.8 - i * 0.45) * 0.1;
      }
    }

    if (this.labradoriteMat) {
      const labHue = isPrismatic ? primaryHue : mode.primaryHue / 360;
      this.labradoriteMat.emissive.setHSL(labHue, 0.8, isWizard ? 0.07 : isPrismatic ? 0.05 : 0.035);
      this.labradoriteMat.emissiveIntensity = isWizard ? 0.28 : isPrismatic ? 0.22 : 0.14;
    }

    // Subtle iridescent rainbow shimmer on the front cabinet attribution plaque
    if (this.frontPlaqueBorderMat && this.frontPlaqueFaceMat) {
      const plaqueHue = (t * 0.08 + primaryHue * 0.35) % 1;
      this.frontPlaqueBorderMat.emissive.setHSL(plaqueHue, 0.85, 0.42);
      this.frontPlaqueBorderMat.emissiveIntensity = 0.34 + engine.prismPulse * 0.25 + Math.sin(t * 2.2) * 0.08;
      this.frontPlaqueFaceMat.emissiveIntensity = 0.46 + engine.prismPulse * 0.14;
    }

    // Animate & color-sync 3D wireframe art package elements (bridging labradorite/aurora backdrop & playfield art)
    const wfStyle = getWireframeArtById(engine.remix.wireframeArtId);
    if (this.wireframeMetaGridMat && this.wireframeMetaArchMat && this.wireframeMetaAccentMat) {
      const gridVisible = engine.remix.wireframeGrid || isWizard;
      if (isWizard || isPrismatic) {
        this.wireframeMetaGridMat.color.setHSL(primaryHue, 0.92, 0.58);
        this.wireframeMetaArchMat.color.setHSL(secondaryHue, 0.95, 0.6);
        this.wireframeMetaAccentMat.color.setHSL((primaryHue + 0.18) % 1, 0.95, 0.62);
      } else {
        this.wireframeMetaGridMat.color.set(wfStyle.gridColor);
        this.wireframeMetaArchMat.color.set(wfStyle.archColor);
        this.wireframeMetaAccentMat.color.set(wfStyle.accentColor);
      }

      this.wireframeGridLines.visible = wfStyle.showFloorRays || gridVisible;
      this.wireframeMetaGridMat.opacity = gridVisible
        ? (isWizard ? 0.44 : isPrismatic ? 0.36 : wfStyle.gridOpacity) + engine.prismPulse * 0.12
        : wfStyle.gridOpacity * 0.45;

      this.wireframeArchLines.visible = wfStyle.showArches || isWizard;
      this.wireframeMetaArchMat.opacity = (isWizard ? 0.62 : isPrismatic ? 0.5 : wfStyle.archOpacity) + engine.prismPulse * 0.16;

      this.wireframeAccentLines.visible = wfStyle.showArches || isWizard;
      this.wireframeMetaAccentMat.opacity = (isWizard ? 0.52 : isPrismatic ? 0.44 : wfStyle.accentOpacity) + engine.prismPulse * 0.14;
    }
    for (let i = 0; i < this.floatingMetaPrisms.length; i++) {
      const fp = this.floatingMetaPrisms[i];
      fp.group.visible = wfStyle.showFloatingPrisms || isWizard;
      if (!fp.group.visible) continue;
      const bob = Math.sin(t * 1.3 + fp.phase) * 0.32;
      fp.group.position.y = fp.baseY + bob;
      fp.group.rotation.y = t * fp.spinSpeed * wfStyle.prismSpinMult + fp.phase;
      fp.group.rotation.x = Math.sin(t * 0.7 + fp.phase) * 0.35;
      const sc = Math.max(0.1, wfStyle.prismScale) * (1 + engine.prismPulse * 0.1 + (isWizard ? Math.sin(t * 9 + i) * 0.08 : 0));
      fp.group.scale.setScalar(sc);
      if (isWizard || isPrismatic || wfStyle.id === 'prism_lattice') {
        const fh = (primaryHue + i * 0.14) % 1;
        fp.edgeMat.color.setHSL(fh, 0.96, 0.62);
        fp.innerMat.color.setHSL((fh + 0.22) % 1, 0.92, 0.55);
      } else {
        fp.edgeMat.color.set(i % 2 === 0 ? wfStyle.gridColor : wfStyle.archColor);
        fp.innerMat.color.set(wfStyle.accentColor);
      }
      fp.edgeMat.opacity = isWizard ? 0.82 : isPrismatic ? 0.72 : 0.58;
      fp.innerMat.opacity = isWizard ? 0.14 : 0.07 + engine.prismPulse * 0.05;
    }

    this.bloomPass.strength = isWizard ? 0.065 : isPrismatic ? 0.06 : isMulti ? 0.05 : 0.055;
  }

  private applyClearTableVisuals(engine: PinballTableEngine): void {
    const c = Math.max(0, Math.min(1, engine.clearTableProgress));
    const artAlpha = Math.max(0, 1 - c * 1.18);
    const shellAlpha = Math.max(0, 1 - Math.max(0, c - 0.14) * 1.25);

    // 1. Fade playfield, backglass, art blades, backdrop & overlay artwork smoothly away
    if (this.playfieldFloorMat) {
      this.playfieldFloorMat.opacity = artAlpha;
      this.playfieldFloorMat.depthWrite = artAlpha > 0.25;
    }
    if (this.backglassMat) {
      this.backglassMat.opacity = artAlpha;
      this.backglassMat.depthWrite = artAlpha > 0.25;
    }
    if (this.artBladeLeftMat) {
      this.artBladeLeftMat.opacity = artAlpha;
      this.artBladeLeftMat.depthWrite = artAlpha > 0.25;
    }
    if (this.artBladeRightMat) {
      this.artBladeRightMat.opacity = artAlpha;
      this.artBladeRightMat.depthWrite = artAlpha > 0.25;
    }
    if (this.backdropMat) {
      this.backdropMat.opacity = artAlpha;
    }
    if (this.backdropMesh) {
      this.backdropMesh.visible = artAlpha > 0.02;
    }
    if (this.playfieldOverlayMat) {
      this.playfieldOverlayMat.opacity = Math.max(0.06, 1 - c * 0.94);
    }
    for (const obj of this.clearTableArtMeshes) {
      obj.visible = artAlpha > 0.02;
    }

    // 2. Peel away solid cabinet shells so only the structural wireframe frame & mechanical parts remain
    if (this.cabinetDarkMetalMat) {
      this.cabinetDarkMetalMat.opacity = shellAlpha;
      this.cabinetDarkMetalMat.depthWrite = shellAlpha > 0.35;
    }
    for (const shell of this.clearTableShellMeshes) {
      shell.visible = shellAlpha > 0.03;
    }

    // 3. Reveal luminous structural 3D wireframe frame & playfield blueprint grid
    if (this.cabinetWireframeGroup && this.cabinetWireframeMat && this.playfieldWireGridMat) {
      const wireAlpha = Math.max(0, Math.min(1, (c - 0.04) / 0.96));
      this.cabinetWireframeGroup.visible = wireAlpha > 0.01;
      this.cabinetWireframeMat.opacity = wireAlpha * 0.88;
      this.playfieldWireGridMat.opacity = wireAlpha * 0.48;
      if (wireAlpha > 0.01) {
        const pulse = 0.56 + 0.08 * Math.sin(engine.time * 1.8);
        this.cabinetWireframeMat.color.setHSL(0.53, 0.92, pulse);
      }
    }
  }

  /**
   * Synchronously renders a fresh 3D frame and copies it to an offscreen 2D canvas
   * so the Game Over "Save PNG" souvenir card always gets a crisp, non-blank 3D table shot.
   */
  public captureTableSouvenirSnapshot(engine: PinballTableEngine): HTMLCanvasElement | null {
    if (this.contextLost) return null;
    const prevClear = engine.clearTableProgress;
    const restoreClear = !engine.remix.clearTableMode && prevClear > 0.05;
    try {
      if (restoreClear) {
        engine.clearTableProgress = 0;
      }
      this.render(engine);
      const glCanvas = this.renderer.domElement;
      if (!glCanvas || glCanvas.width === 0 || glCanvas.height === 0) return null;
      const snap = document.createElement('canvas');
      snap.width = glCanvas.width;
      snap.height = glCanvas.height;
      const sctx = snap.getContext('2d');
      if (!sctx) return null;
      sctx.drawImage(glCanvas, 0, 0);
      return snap;
    } catch {
      return null;
    } finally {
      if (restoreClear) {
        engine.clearTableProgress = prevClear;
        this.render(engine);
      }
    }
  }

  public get glRenderer(): THREE.WebGLRenderer {
    return this.renderer;
  }
  public get threeScene(): THREE.Scene {
    return this.scene;
  }
  public get tableRoot(): THREE.Group {
    return this.tableGroup;
  }

  public render(engine: PinballTableEngine): void {
    if (this.contextLost) return;

    this.syncArtworkTextures(engine);
    this.refreshPlayfieldOverlay(engine);
    this.refreshBackglassIndicators(engine);
    this.updateCamera(engine);
    this.updateNeonLighting(engine);
    this.applyClearTableVisuals(engine);

    // 1. Flippers + Dynamic Flipper Power Visual Glow
    const flipMode = engine.telemetry.flipperPowerMode;
    for (let i = 0; i < engine.flippers.length; i++) {
      const fl = engine.flippers[i];
      this.flipperGroups[i].rotation.y = -fl.angle;

      const stripeMat = this.flipperStripeMats[i];
      const bodyMat = this.flipperBodyMats[i];
      if (flipMode === 'PRISMATIC') {
        const fh = (engine.time * 0.65 + i * 0.35) % 1;
        stripeMat.color.setHSL(fh, 0.95, 0.58);
        stripeMat.emissive.setHSL(fh, 0.95, 0.54);
        stripeMat.emissiveIntensity = 1.25;
        bodyMat.emissive.setHSL(fh, 0.9, 0.48);
        bodyMat.emissiveIntensity = 0.45;
      } else if (flipMode === 'OVERDRIVE') {
        stripeMat.color.setHex(0xff2e93);
        stripeMat.emissive.setHex(0xff5500);
        stripeMat.emissiveIntensity = 1.05;
        bodyMat.emissive.setHex(0xff2e93);
        bodyMat.emissiveIntensity = 0.35;
      } else if (flipMode === 'COMBO') {
        stripeMat.color.setHex(0xffd400);
        stripeMat.emissive.setHex(0xffd400);
        stripeMat.emissiveIntensity = 0.92;
        bodyMat.emissive.setHex(0xffb700);
        bodyMat.emissiveIntensity = 0.28;
      } else {
        const baseHex = fl.side === 'left' ? 0x00e5ff : 0xff2e93;
        stripeMat.color.setHex(baseHex);
        stripeMat.emissive.setHex(baseHex);
        stripeMat.emissiveIntensity = 0.72;
        bodyMat.emissive.setHex(baseHex);
        bodyMat.emissiveIntensity = 0.22;
      }
    }

    // 2. High-Visibility Plunger compression, LED Power Gauge & Auto-Launch Flash!
    const autoFlash = engine.telemetry.autoLaunchFlash;
    const pullZ = engine.plungerPull * 28 * S - autoFlash * 0.32;
    this.plungerRodGroup.position.z = wz(838) + pullZ;
    this.plungerSpringMesh.scale.z = Math.max(0.28, 1 - engine.plungerPull * 0.56 + autoFlash * 0.18);

    const hasPlungerBall = engine.balls.some((b) => b.inPlunger);
    if (this.plungerTipMat) {
      if (autoFlash > 0.05) {
        this.plungerTipMat.emissive.setHex(0x39ff14);
        this.plungerTipMat.emissiveIntensity = 1.4 + autoFlash * 1.2;
      } else if (engine.plungerCharging) {
        const inSweetSpot = engine.plungerPull >= SKILL_SHOT_SWEET_MIN && engine.plungerPull <= SKILL_SHOT_SWEET_MAX;
        this.plungerTipMat.emissive.setHex(inSweetSpot ? 0xffd400 : 0xff2e93);
        this.plungerTipMat.emissiveIntensity = inSweetSpot ? 1.85 : 1.35;
      } else {
        this.plungerTipMat.emissive.setHex(0x00e5ff);
        this.plungerTipMat.emissiveIntensity = hasPlungerBall ? 0.9 + Math.sin(engine.time * 6) * 0.35 : 0.65;
      }
    }

    const inSweetSpotNow =
      engine.plungerPull >= SKILL_SHOT_SWEET_MIN && engine.plungerPull <= SKILL_SHOT_SWEET_MAX;
    const gaugeStartY = 866;
    const gaugeSpanY = 152;

    for (let i = 0; i < this.plungerGaugeMats.length; i++) {
      const gm = this.plungerGaugeMats[i];
      const frac = (i + 0.5) / this.plungerGaugeMats.length;
      const isSweetSpot = frac >= SKILL_SHOT_SWEET_MIN && frac <= SKILL_SHOT_SWEET_MAX;
      const hue = ((1 - frac) * 275) / 360;
      if (autoFlash > 0.05) {
        gm.emissive.setHex(0x39ff14);
        gm.emissiveIntensity = 1.6 * autoFlash;
      } else if (engine.plungerPull >= frac - 0.03) {
        gm.emissive.setHSL(hue, 1.0, isSweetSpot ? 0.64 : 0.56);
        gm.emissiveIntensity = isSweetSpot && inSweetSpotNow ? 2.4 : isSweetSpot ? 1.85 : 1.35;
      } else {
        gm.emissive.setHSL(hue, 1.0, 0.54);
        gm.emissiveIntensity = hasPlungerBall
          ? isSweetSpot
            ? 1.15 + Math.sin(engine.time * 8) * 0.45
            : 0.42
          : 0.14;
      }
    }

    if (this.plungerSweetBracketMat) {
      if (inSweetSpotNow && engine.plungerCharging) {
        this.plungerSweetBracketMat.emissive.setHSL((engine.time * 1.4) % 1, 1.0, 0.65);
        this.plungerSweetBracketMat.emissiveIntensity = 2.6;
      } else {
        this.plungerSweetBracketMat.emissive.setHex(0xffd400);
        this.plungerSweetBracketMat.emissiveIntensity = hasPlungerBall
          ? 1.35 + Math.sin(engine.time * 7) * 0.45
          : 0.25;
      }
    }

    if (this.plungerNeedleGroup && this.plungerNeedleMat) {
      this.plungerNeedleGroup.visible = hasPlungerBall || engine.plungerCharging;
      this.plungerNeedleGroup.position.z = wz(gaugeStartY - engine.plungerPull * gaugeSpanY);
      const scaleBoost = inSweetSpotNow && engine.plungerCharging ? 1.24 : 1.0;
      this.plungerNeedleGroup.scale.set(scaleBoost, 1, scaleBoost);
      this.plungerNeedleMat.emissive.setHex(inSweetSpotNow ? 0xffd400 : 0xffffff);
      this.plungerNeedleMat.emissiveIntensity = inSweetSpotNow ? 2.6 : 1.6;
    }

    // 2b. Dual 3D Orbit Spinner Blades Rotation & Neon Overdrive Glow
    const isNeonMode = engine.activeModeId === 'neon_overdrive';
    if (this.spinnerBladeMesh && this.spinnerBladeMat) {
      this.spinnerBladeMesh.rotation.x = engine.spinner.angle;
      this.spinnerBladeMat.emissive.setHex(isNeonMode ? 0xff7b00 : 0x00e5ff);
      this.spinnerBladeMat.emissiveIntensity = (isNeonMode ? 1.05 : 0.58) + engine.spinner.flash * 1.1;
    }
    if (this.rightSpinnerBladeMesh && this.rightSpinnerBladeMat) {
      this.rightSpinnerBladeMesh.rotation.x = engine.rightSpinner.angle;
      this.rightSpinnerBladeMat.emissive.setHex(isNeonMode ? 0xffd400 : 0xff2e93);
      this.rightSpinnerBladeMat.emissiveIntensity = (isNeonMode ? 1.05 : 0.62) + engine.rightSpinner.flash * 1.1;
    }

    // 2c. Iridescent Back-Corner Crystal Clusters subtle prismatic shimmer
    for (let ci = 0; ci < this.cornerCrystalMats.length; ci++) {
      const cMat = this.cornerCrystalMats[ci];
      const hue = (0.52 + ci * 0.14 + engine.time * 0.045) % 1;
      cMat.emissive.setHSL(hue, 0.92, 0.48);
      cMat.emissiveIntensity = 0.36 + 0.16 * Math.sin(engine.time * 2.6 + ci * 1.3) + engine.telemetry.prismLightIntensity * 0.4;
    }

    // 3. Central Prism Pulse, Start-of-Game ~1s Prismatic Burst & Continuous Victory Prismatic Light-Up
    const prismGlow = engine.telemetry.prismLightIntensity;
    const isPrismLit = prismGlow > 0.005;
    const pScale =
      1 +
      engine.prismPulse * 0.05 +
      prismGlow * 0.045 +
      Math.sin(engine.time * (isPrismLit || engine.telemetry.prismaticSourceActive ? 6 : 2.2)) * 0.02;
    this.prismGroup.scale.set(pScale, 1, pScale);

    if (isPrismLit) {
      const shimmer = 0.88 + 0.12 * Math.sin(engine.time * 7.5);
      const spectrumHue = (engine.time * 0.35) % 1;

      // Illuminate the crystal prism body from within (rich saturated crystal hue, zero white-out)
      this.prismGlassMat.color.setHSL(spectrumHue, 0.78, 0.36);
      this.prismGlassMat.emissive.setHSL((spectrumHue + 0.18) % 1, 0.96, 0.48);
      this.prismGlassMat.emissiveIntensity = 0.2 + prismGlow * 0.72 * shimmer;
      this.prismGlassMat.opacity = 0.74 + prismGlow * 0.16;

      // Internal refracted crystal facet core (rich full-spectrum ROYGBIV interior)
      this.prismCoreMesh.visible = true;
      this.prismCoreMat.opacity = 0.62 * prismGlow * shimmer;
      this.prismCoreMat.color.setHex(0xffffff);

      // Travelling full-spectrum rainbow around all 3 prism edges
      for (let i = 0; i < this.prismEdgeMats.length; i++) {
        const eh = (engine.time * 0.55 + i / 3) % 1;
        this.prismEdgeMats[i].emissive.setHSL(eh, 1.0, 0.55);
        this.prismEdgeMats[i].emissiveIntensity = 1.05 + prismGlow * 1.15 * shimmer;
      }

      // 3D Optical Refraction Light Beams (incoming white beam + 7-band rainbow dispersion fan + rotating caustics)
      this.prismLightGroup.visible = true;
      this.prismHaloMat.opacity = 0.36 * prismGlow * shimmer;
      this.prismHaloMat.color.setHSL((engine.time * 0.28) % 1, 0.85, 0.62);
      this.prismInBeamMat.opacity = 0.92 * prismGlow * (0.9 + 0.1 * Math.sin(engine.time * 11));

      for (const ray of this.prismSpectrumRays) {
        const wave = 0.82 + 0.18 * Math.sin(engine.time * 8.5 - ray.idx * 0.65);
        ray.mat.opacity = 0.86 * prismGlow * wave;
        ray.mesh.scale.set(0.92 + 0.12 * prismGlow, 1, 0.92 + 0.24 * wave);
      }

      for (const cRay of this.prismCausticRays) {
        cRay.mesh.rotation.y = cRay.baseAngle + engine.time * 0.45;
        const cHue = (cRay.idx / this.prismCausticRays.length + engine.time * 0.32) % 1;
        const cPulse = 0.68 + 0.32 * Math.sin(engine.time * 6.5 + cRay.idx * 1.2);
        cRay.mat.color.setHSL(cHue, 1.0, 0.56);
        cRay.mat.opacity = 0.38 * prismGlow * cPulse;
      }

      // Local prismatic PointLight casting rich colored specular reflections across the interior table
      this.prismPointLight.color.setHSL(spectrumHue, 0.98, 0.52);
      this.prismPointLight.intensity = 5.4 * prismGlow * shimmer;
    } else {
      // Clean normal idle state (zero visual clutter or ball obstruction)
      this.prismGlassMat.color.setHex(0x162140);
      this.prismGlassMat.emissive.setHex(0x0a1c38);
      this.prismGlassMat.emissiveIntensity = 0.14;
      this.prismGlassMat.opacity = 0.7;

      this.prismCoreMesh.visible = false;
      this.prismLightGroup.visible = false;
      this.prismPointLight.intensity = 0;

      if (engine.telemetry.prismaticSourceActive) {
        for (let i = 0; i < this.prismEdgeMats.length; i++) {
          this.prismEdgeMats[i].emissive.setHSL((engine.time * 0.5 + i * 0.12) % 1, 0.95, 0.56);
          this.prismEdgeMats[i].emissiveIntensity = 1.25;
        }
      } else {
        const modeCol = getGameModeById(engine.activeModeId).primaryColor;
        for (let i = 0; i < this.prismEdgeMats.length; i++) {
          this.prismEdgeMats[i].emissive.set(modeCol);
          this.prismEdgeMats[i].emissiveIntensity = 0.78 + engine.prismPulse * 0.65;
        }
      }
    }

    // 3a. Centerpiece Crystalline Creature Sculpture Animation, Articulated Opening Jaw & Hit Reaction!
    if (this.sculptureRig) {
      const cp = engine.centerpiece;
      const hit = cp.hitFlash;
      const openAnim = cp.mouthOpenAnim;
      const ebLit = engine.activePlayer.ebLit;
      const baseSc = 1.32;
      const sc = baseSc * (1 + hit * 0.12);
      this.sculptureRig.group.scale.set(sc, baseSc * (1 + hit * 0.08), sc);

      // Articulated Lower Jaw opens smoothly forward & down onto the playfield forming a glowing crystal tongue ramp!
      const jawFlutter = openAnim > 0.5 ? Math.sin(engine.time * 7) * 0.05 : 0;
      this.sculptureRig.jawPivot.rotation.x = openAnim * 1.34 + jawFlutter;

      const spinSpeed = engine.telemetry.prismaticSourceActive || ebLit ? 3.4 : 1.0 + hit * 4.0 + openAnim * 1.2;
      this.sculptureRig.coreMesh.rotation.y += 0.025 * spinSpeed;
      this.sculptureRig.coreMesh.rotation.x = Math.sin(engine.time * 1.8) * 0.25;
      this.sculptureRig.coreMesh.position.y = 2.24 + Math.sin(engine.time * 2.6) * 0.08 + hit * 0.14;
      this.sculptureRig.canopyGroup.rotation.y = Math.sin(engine.time * 0.7) * 0.18 + hit * 0.25;

      const sHue = ebLit
        ? 0.13 // Brilliant golden Extra Ball beacon!
        : engine.telemetry.prismaticSourceActive
          ? (engine.time * 0.45) % 1
          : getGameModeById(engine.activeModeId).primaryHue / 360;
      this.tmpColor.setHSL(sHue, 0.95, ebLit ? 0.6 : 0.56);
      this.sculptureRig.coreMat.emissive.copy(this.tmpColor);
      this.sculptureRig.coreMat.emissiveIntensity = 0.78 + hit * 0.85 + openAnim * 0.4;
      this.sculptureRig.auraMat.color.copy(this.tmpColor);
      this.sculptureRig.auraMat.emissive.copy(this.tmpColor);
      this.sculptureRig.auraMat.emissiveIntensity = 0.52 + hit * 0.75 + openAnim * 0.6;
      this.sculptureRig.light.color.copy(this.tmpColor);
      this.sculptureRig.light.intensity = 3.8 + hit * 6.5 + openAnim * 2.4;

      // Glowing cavernous inner maw & crystal tongue ramp light up vividly when mouth opens!
      const mawPulse = 0.8 + 0.25 * Math.sin(engine.time * (ebLit ? 12 : 6));
      this.sculptureRig.mawMat.emissive.copy(this.tmpColor);
      this.sculptureRig.mawMat.emissiveIntensity = 0.2 + openAnim * 1.35 * mawPulse + hit * 0.8;
      this.sculptureRig.mawLight.color.copy(this.tmpColor);
      this.sculptureRig.mawLight.intensity = openAnim * 6.2 * mawPulse + hit * 3.0;
      this.sculptureRig.tongueMat.color.copy(this.tmpColor);
      this.sculptureRig.tongueMat.emissive.copy(this.tmpColor);
      this.sculptureRig.tongueMat.emissiveIntensity = 0.35 + openAnim * 1.15 * mawPulse;

      for (const fm of this.sculptureRig.fangMats) {
        fm.emissive.copy(this.tmpColor);
        fm.emissiveIntensity = 0.38 + openAnim * 0.65 + hit * 0.5;
      }
      for (const em of this.sculptureRig.eyeMats) {
        em.emissive.setHSL(ebLit ? 0.13 : hit > 0.2 || openAnim > 0.5 ? 0.12 : sHue, 1.0, 0.58);
        em.emissiveIntensity = 0.85 + hit * 0.9 + openAnim * 0.55;
      }
      for (let i = 0; i < this.sculptureRig.crystalMats.length; i++) {
        const cm = this.sculptureRig.crystalMats[i];
        cm.emissiveIntensity = 0.48 + hit * 0.72 + (engine.telemetry.prismaticSourceActive || ebLit ? 0.28 : 0);
      }
    }

    // 3b. 3D Playfield Lock Indicator Gems (L1 / L2 / L3)
    const locks = engine.activePlayer.locksLit;
    const isMulti = engine.balls.length >= 2;
    for (let i = 0; i < this.lockGemMats.length; i++) {
      const lit = isMulti || i < locks;
      const nextTarget = !isMulti && i === locks && engine.activePlayer.vaultOpen;
      const pulseGem = nextTarget ? 0.55 + Math.sin(engine.time * 6.0) * 0.32 : lit ? 1.15 : 0.18;
      this.lockGemMats[i].emissiveIntensity = pulseGem + engine.lockFlash * 0.45;
      this.lockRingMats[i].emissiveIntensity = lit ? 1.15 : nextTarget ? 0.75 : 0.22;
      if (isMulti) {
        this.lockRingMats[i].emissive.setHSL((engine.time * 0.45 + i * 0.28) % 1, 0.95, 0.55);
      }
    }

    // 4. Bumpers
    for (let i = 0; i < engine.bumpers.length; i++) {
      const bm = engine.bumpers[i];
      const vis = this.bumperVisuals[i];
      const sc = 1 + bm.hitFlash * 0.15;
      vis.group.scale.set(sc, 1 + bm.hitFlash * 0.1, sc);
      const bHue = engine.telemetry.prismaticSourceActive
        ? (bm.hue / 360 + engine.time * 0.45) % 1
        : engine.activeModeId === 'neon_overdrive'
          ? (0.08 + i * 0.06) % 1
          : bm.hue / 360;
      this.tmpColor.setHSL(bHue, 0.95, 0.54);
      vis.skirtMat.emissive.copy(this.tmpColor);
      vis.capMat.emissive.setHex(0xffffff);
      vis.light.color.copy(this.tmpColor);
      vis.capMat.emissiveIntensity = 0.72 + bm.hitFlash * 0.85 + (engine.activeModeId === 'neon_overdrive' ? 0.25 : 0);
      vis.skirtMat.emissiveIntensity = 0.52 + bm.hitFlash * 1.05 + (engine.activeModeId === 'neon_overdrive' ? 0.3 : 0);
      vis.light.intensity = 1.8 + bm.hitFlash * 7.5;
    }

    // 4b. Bottom-Half Prismatic Pop-Up Targets (rise/retract on 2nd hit, supercharge glow on 1st hit!)
    for (let i = 0; i < engine.popTargets.length; i++) {
      const pt = engine.popTargets[i];
      const vis = this.popTargetVisuals[i];
      if (!vis) continue;
      const pop = pt.popAnim;
      vis.crystalGroup.visible = pop > 0.03;
      vis.crystalGroup.position.y = (pop - 1) * 0.72;
      const sc = 1 + pt.hitFlash * 0.18 + (pt.hits === 1 ? Math.sin(engine.time * 12) * 0.05 : 0);
      vis.crystalGroup.scale.set(sc, Math.max(0.05, pop) * (1 + pt.hitFlash * 0.14), sc);
      vis.crystalGroup.rotation.y = engine.time * (pt.hits === 1 ? 2.6 : 0.75) + i * 1.1;

      const isCharged = pt.hits === 1 && pt.active;
      const pHue = isCharged ? (0.12 + 0.08 * Math.sin(engine.time * 10)) % 1 : (pt.hue / 360 + (engine.telemetry.prismLightIntensity > 0 ? engine.time * 0.35 : 0)) % 1;
      this.tmpColor.setHSL(pHue, 0.98, isCharged ? 0.6 : 0.56);
      vis.crystalMat.color.copy(this.tmpColor);
      vis.crystalMat.emissive.copy(this.tmpColor);
      vis.crystalMat.emissiveIntensity = (isCharged ? 1.25 : 0.72) + pt.hitFlash * 1.25;
      vis.ringMat.color.copy(this.tmpColor);
      vis.ringMat.emissive.copy(this.tmpColor);
      vis.ringMat.emissiveIntensity = pt.active ? (isCharged ? 1.4 : 0.75) + pt.hitFlash * 1.15 : 0.12 + pt.hitFlash * 0.9;
      const haloScale = 1 + pt.hitFlash * 0.65 + (isCharged ? Math.sin(engine.time * 12) * 0.08 : 0);
      vis.haloMesh.scale.set(haloScale, haloScale, 1);
      vis.haloMat.color.setHex(pt.hitFlash > 0.35 ? 0xffffff : 0xffd400);
      vis.haloMat.opacity = Math.min(0.95, (isCharged ? 0.62 + 0.22 * Math.sin(engine.time * 14) : 0) + pt.hitFlash * 0.85);
    }

    // 5. Slingshots
    for (let i = 0; i < engine.slingshots.length; i++) {
      const sl = engine.slingshots[i];
      const vis = this.slingshotVisuals[i];
      vis.capMat.emissiveIntensity = 0.35 + sl.flash * 1.05;
      vis.bandMat.emissiveIntensity = 0.72 + sl.flash * 1.25;
    }

    // 5b. Physical Anti-Stuck Micro-Bouncer Posts
    for (let i = 0; i < engine.bouncerPosts.length; i++) {
      const bp = engine.bouncerPosts[i];
      const vis = this.bouncerPostVisuals[i];
      if (!vis) continue;
      vis.ringMat.emissiveIntensity = 0.52 + bp.hitFlash * 1.4;
      vis.capMat.emissiveIntensity = 0.65 + bp.hitFlash * 1.5;
    }

    // 6. Drop Targets (B-A-L-L-S) & Standup Targets (S-T-E-E-L)
    for (let i = 0; i < engine.targets.length; i++) {
      const t = engine.targets[i];
      const vis = this.targetVisuals[i];
      const targetY = t.isDrop && t.dropped ? -0.22 : vis.baseY;
      vis.mesh.position.y += (targetY - vis.mesh.position.y) * 0.35;
      vis.mat.emissiveIntensity = t.hitFlash > 0 ? 1.3 : t.lit ? 0.85 : 0.32;
      vis.floorLedMat.emissiveIntensity = t.lit ? 0.95 : 0.18;
    }

    // 7. Top E-V-O Rollovers, Backglass E-V-O Bulbs & Pulsing 3D Skill Shot Beacons!
    const skillOn = engine.telemetry.skillShotActive && engine.screen === 'playing';
    for (let i = 0; i < engine.rollovers.length; i++) {
      const ro = engine.rollovers[i];
      const vis = this.rolloverVisuals[i];
      const isSkillTarget = skillOn && i === engine.telemetry.skillShotLane;
      const lit = ro.lit || ro.flash > 0.1 || isSkillTarget;
      vis.lensMat.emissive.setHex(isSkillTarget ? 0xffd400 : 0x39ff14);
      vis.ringMat.emissive.setHex(isSkillTarget ? 0xffd400 : 0x39ff14);
      vis.lensMat.emissiveIntensity = isSkillTarget ? 1.15 + Math.sin(engine.time * 9) * 0.35 : lit ? 1.05 : 0.16;
      vis.ringMat.emissiveIntensity = isSkillTarget ? 1.25 + Math.sin(engine.time * 9) * 0.35 : lit ? 1.1 : 0.18;
      this.evoBackglassBulbs[i].emissiveIntensity = engine.activePlayer.evoLit[i] ? 1.15 : 0.14;

      const beacon = this.skillShotBeacons[i];
      if (beacon) {
        beacon.mesh.visible = isSkillTarget;
        if (isSkillTarget) {
          beacon.mesh.position.y = beacon.baseY + Math.sin(engine.time * 7) * 0.16;
          beacon.mesh.rotation.y = engine.time * 3.8;
          beacon.mat.emissiveIntensity = 1.05 + Math.sin(engine.time * 9) * 0.4;
        }
      }
    }

    // 8. 3D Armored Vault & 3D Crystalline Grotto Animations
    for (let i = 0; i < engine.trapDoors.length; i++) {
      const td = engine.trapDoors[i];
      const vis = this.trapDoorVisuals[i];
      const desiredAngle = td.open ? -1.35 : 0;
      vis.currentAngle += (desiredAngle - vis.currentAngle) * 0.22;
      vis.lidPivot.rotation.x = vis.currentAngle;
      if (td.id === 'underground_vault') {
        const vaultColor = td.open ? 0x39ff14 : 0xff7b00;
        vis.ringMat.color.setHex(vaultColor);
        vis.ringMat.emissive.setHex(vaultColor);
        vis.ringMat.emissiveIntensity = td.open ? 1.15 + Math.sin(engine.time * 6) * 0.28 : 0.42;
        vis.pitMat.color.setHex(td.open ? 0x16a34a : 0x05070e);
        if (vis.wheelGroup) {
          vis.wheelGroup.rotation.y = td.open ? engine.time * 3.2 : Math.sin(engine.time * 0.9) * 0.2;
        }
      } else {
        vis.ringMat.emissiveIntensity = td.open ? 1.15 + Math.sin(engine.time * 6) * 0.28 : 0.45;
        vis.pitMat.color.setHSL(td.hue / 360, 0.85, td.open ? 0.28 : 0.04);
        if (vis.crystalMats) {
          for (let ci = 0; ci < vis.crystalMats.length; ci++) {
            vis.crystalMats[ci].emissiveIntensity =
              (td.open ? 1.25 : 0.65) + Math.sin(engine.time * 4.2 + ci * 1.4) * 0.25;
          }
        }
      }
    }

    // 9. Spinning 3D Portals
    const charged = engine.activePlayer.portalCharge >= 100 || engine.telemetry.prismaticSourceActive;
    for (let i = 0; i < engine.portals.length; i++) {
      const pt = engine.portals[i];
      const vis = this.portalVisuals[i];
      vis.innerRing.rotation.y = pt.spin;
      vis.innerRing.rotation.x = 0.65 + Math.sin(engine.time * 2.5 + i) * 0.25;
      vis.outerMat.emissiveIntensity = charged ? 1.12 + pt.flash * 0.75 : 0.32;
      vis.vortexMat.opacity = charged ? 0.46 + Math.sin(engine.time * 6) * 0.12 : 0.12;
    }

    // 9b. Lorentz Flux Trap (Upper/Back Magnetic Field Zone)
    if (this.magneticHoldVisual) {
      const mh = engine.magneticHold;
      const mv = this.magneticHoldVisual;
      const holding = mh.capturedBallId !== null;
      const charge = mh.chargeRatio;
      const ready = mh.cooldown <= 0;
      const pulseFreq = holding ? 18 + charge * 26 : 3.2;

      mv.outerRing.rotation.z = mh.spin * 0.85;
      mv.outerRing.position.y = 0.12 + (holding ? 0.12 + charge * 0.16 : Math.sin(engine.time * 3) * 0.02);
      const outerScale = holding
        ? 1.04 + charge * 0.14 + Math.sin(engine.time * pulseFreq) * (0.06 + charge * 0.06)
        : 1.0 + mh.pulse * 0.14;
      mv.outerRing.scale.set(outerScale, outerScale, 1);

      mv.midRing.rotation.y = -mh.spin * 1.65;
      mv.midRing.rotation.x = 0.78 + Math.sin(engine.time * (holding ? 16 + charge * 18 : 3.2)) * 0.38;
      mv.midRing.position.y = 0.24 + (holding ? 0.16 + charge * 0.2 : 0);

      mv.innerRing.rotation.y = mh.spin * 2.6;
      mv.innerRing.rotation.z = Math.cos(engine.time * (holding ? 20 + charge * 20 : 4.0)) * 0.68;
      mv.innerRing.position.y = 0.32 + (holding ? 0.2 + charge * 0.24 : 0);
      const innerScale = holding ? Math.max(0.74, 1.0 - charge * 0.22) : 1.0;
      mv.innerRing.scale.set(innerScale, innerScale, 1);

      const fieldHue = holding ? (0.52 + charge * 0.38) % 1 : 0.52;
      this.tmpColor.setHSL(fieldHue, 1.0, holding && charge > 0.75 ? 0.68 : 0.58);
      mv.outerMat.emissive.copy(this.tmpColor);
      mv.outerMat.emissiveIntensity = holding ? 1.55 + charge * 1.45 : ready ? 0.85 + mh.pulse * 0.95 : 0.22;
      mv.midMat.emissiveIntensity = holding ? 1.75 + charge * 1.5 : ready ? 0.9 + mh.pulse * 0.85 : 0.2;
      mv.innerMat.emissive.setHex(holding && charge > 0.58 ? 0xffd400 : 0x00f5d4);
      mv.innerMat.emissiveIntensity = holding ? 2.0 + charge * 1.5 : ready ? 1.05 + mh.pulse * 0.7 : 0.25;
      mv.coreMat.color.copy(this.tmpColor);
      mv.coreMat.opacity = holding
        ? Math.min(0.92, 0.62 + charge * 0.18 + Math.sin(engine.time * pulseFreq) * 0.14)
        : ready
          ? 0.26 + mh.pulse * 0.42
          : 0.1;
      mv.light.color.copy(this.tmpColor);
      mv.light.intensity = holding ? 5.6 + charge * 6.4 : ready ? 1.6 + mh.pulse * 3.8 : 0.4;
    }

    // 10. 3 Elevated Wrap-Around Crossover Ramps + Chasing LED Strips
    for (let i = 0; i < engine.ramps.length; i++) {
      const rm = engine.ramps[i];
      const vis = this.rampVisuals[i];
      const active = engine.balls.some((b) => b.activeRampId === rm.id) || rm.flash > 0 || engine.telemetry.prismaticSourceActive;
      vis.bedMat.emissiveIntensity = active ? 0.88 : 0.28;
      vis.bedMat.opacity = active ? 0.42 : 0.26;
      vis.archMat.emissiveIntensity = active ? 1.25 : 0.65;
      const chaseSpeed = active ? 11 : engine.activeModeId === 'prism_rush' ? 7 : 4;
      for (let li = 0; li < vis.chaseLeds.length; li++) {
        const wave = 0.5 + 0.5 * Math.sin(engine.time * chaseSpeed - li * 1.15);
        vis.chaseLeds[li].emissiveIntensity = active ? 0.6 + wave * 1.25 : 0.2 + wave * 0.75;
      }
    }

    // 10b. One-Time Physical Side Lane Save Posts (pop up at start of ball, retract after 1 save!)
    for (let i = 0; i < engine.sideLanePosts.length; i++) {
      const post = engine.sideLanePosts[i];
      const vis = this.sideLanePostVisuals[i];
      if (!vis) continue;
      const anim = post.retractAnim;
      vis.postGroup.visible = anim > 0.03;
      vis.postGroup.position.y = (anim - 1) * 0.52;
      const pulse = 0.85 + Math.sin(engine.time * 6.5 + i * 1.4) * 0.25;
      vis.ringMat.emissiveIntensity = (post.active ? 1.15 * pulse : 0.1) + post.hitFlash * 1.4;
      vis.capMat.emissiveIntensity = (post.active ? 1.05 * pulse : 0.1) + post.hitFlash * 1.4;
      if (post.active) {
        vis.baseLedMat.color.setHex(0x39ff14);
        vis.baseLedMat.emissive.setHex(0x39ff14);
        vis.baseLedMat.emissiveIntensity = 0.95 * pulse;
      } else {
        vis.baseLedMat.color.setHex(0x334155);
        vis.baseLedMat.emissive.setHex(0x1e293b);
        vis.baseLedMat.emissiveIntensity = 0.12 + post.hitFlash * 1.2;
      }
    }

    // 11. Up to 4 Metallic Silver 3D Pinballs + Tight Contact Shadows + Subtle/Dynamic Trails
    let primaryLightSet = false;
    const isWizard = engine.telemetry.wizardModeActive;
    const isDynamicBallLight =
      engine.balls.length >= 2 ||
      engine.telemetry.prismaticSourceActive ||
      isWizard ||
      engine.meteorStorm.active;
    const dynReflect = this.dynamicLightingLevel;

    for (let bIdx = 0; bIdx < this.ballRigs.length; bIdx++) {
      const rig = this.ballRigs[bIdx];
      const trailArr = this.ballTrailMeshes[bIdx];
      const b = engine.balls[bIdx];

      if (!b || b.trappedDoorId) {
        rig.group.visible = false;
        rig.shadowDisc.visible = false;
        for (const tm of trailArr) tm.visible = false;
        continue;
      }

      rig.group.visible = true;
      rig.shadowDisc.visible = true;

      let ballY = 0.24;
      let elevFrac = 0;
      if (b.activeRampId) {
        const rIdx = engine.ramps.findIndex((r) => r.id === b.activeRampId);
        const peakH = this.rampVisuals[rIdx]?.peakHeight ?? 1.65;
        ballY = rampElevation(b.rampT, peakH) + 0.24;
        elevFrac = Math.min(1, (ballY - 0.24) / 1.8);
      }
      const bx = wx(b.x);
      const bz = wz(b.y);
      rig.group.position.set(bx, ballY, bz);

      // Subtle rolling spin for realistic steel reflections
      rig.coreMesh.rotation.x += b.vy * 0.00025;
      rig.coreMesh.rotation.z -= b.vx * 0.00025;

      // Position tight contact shadow directly beneath the steel pinball
      rig.shadowDisc.position.set(bx, 0.032, bz);
      const shadowScale = 1 - elevFrac * 0.3;
      rig.shadowDisc.scale.setScalar(shadowScale);

      if (dynReflect > 0.05) {
        // Dynamic lighting active: mirror-polished silver steel reflects the sweeping cabinet/table lights!
        const reflectHue = (engine.time * (isWizard ? 0.72 : 0.34) + bIdx * 0.22 + (bx + 6) * 0.03) % 1;
        rig.coreMat.color.setHex(0xf0f6ff);
        rig.coreMat.emissive.setHSL(reflectHue, 0.92, 0.52);
        rig.coreMat.emissiveIntensity = (isWizard ? 0.36 : 0.24) * dynReflect;
        rig.coreMat.metalness = 0.94;
        rig.coreMat.roughness = 0.07;
        rig.coreMat.envMapIntensity = 1.65 + dynReflect * 0.5;
      } else {
        // Standard modes: pure, crisp metallic silver pinball with zero oversized glow
        rig.coreMat.color.setHex(0xeaf0f8);
        rig.coreMat.emissive.setHex(0x000000);
        rig.coreMat.emissiveIntensity = 0.0;
        rig.coreMat.metalness = 0.96;
        rig.coreMat.roughness = 0.08;
        rig.coreMat.envMapIntensity = 1.65;
      }

      if (!primaryLightSet) {
        this.ballLight.position.set(bx, ballY + 0.45, bz);
        if (isDynamicBallLight) {
          this.ballLight.intensity = isWizard || engine.telemetry.prismaticSourceActive ? 6.2 : 4.8;
          this.ballLight.color.setHSL((engine.time * 0.55) % 1, 0.92, 0.62);
        } else {
          // Subtle cool specular glint from the silver steel ball — never washes out or enlarges the ball
          this.ballLight.intensity = 1.6;
          this.ballLight.color.setHex(0xdbeafe);
        }
        primaryLightSet = true;
      }

      // Sleek, understated trail: whisper-thin silver motion trail in normal mode, chromatic reflection trail in multiball
      for (let i = 0; i < trailArr.length; i++) {
        const m = trailArr[i];
        if (i < b.trail.length) {
          const tr = b.trail[i];
          const ratio = (i + 1) / b.trail.length;
          m.visible = true;
          const ty = tr.elev === 1 ? 1.22 : 0.22;
          m.position.set(wx(tr.x), ty, wz(tr.y));
          const sc = (0.28 + ratio * 0.62) * (isDynamicBallLight ? 1.05 : 0.8);
          m.scale.setScalar(sc);
          const mat = m.material as THREE.MeshBasicMaterial;
          if (isDynamicBallLight) {
            mat.color.setHSL((tr.hue / 360 + engine.time * 0.25) % 1, 0.92, 0.58);
            mat.opacity = ratio * 0.24;
          } else {
            mat.color.setHex(0xcbd5e1);
            mat.opacity = ratio * 0.16;
          }
        } else {
          m.visible = false;
        }
      }
    }
    if (!primaryLightSet) {
      this.ballLight.intensity = 0;
    }

    // 12. 3D Shockwaves
    for (let i = 0; i < this.shockwavePool.length; i++) {
      const m = this.shockwavePool[i];
      if (i < engine.shockwaves.length) {
        const sw = engine.shockwaves[i];
        m.visible = true;
        m.position.set(wx(sw.x), 0.14, wz(sw.y));
        const rad = Math.max(0.05, sw.radius * S);
        m.scale.set(rad, rad, 1);
        const mat = m.material as THREE.MeshBasicMaterial;
        mat.color.set(sw.color);
        mat.opacity = Math.max(0, sw.life / sw.maxLife);
      } else {
        m.visible = false;
      }
    }

    // 13. 3D Prismatic Particle Bursts (low-profile, fast-fading & dimmed near active balls so they never obscure pinballs!)
    for (let i = 0; i < this.sparkPool.length; i++) {
      const m = this.sparkPool[i];
      if (i < engine.particles.length) {
        const pt = engine.particles[i];
        const frac = Math.max(0, pt.life / Math.max(0.01, pt.maxLife));
        const sx = wx(pt.x);
        const sz = wz(pt.y);
        m.visible = true;
        // Stay low near the playfield so sparks never rise across the camera sightline over the ball
        m.position.set(sx, 0.14 + Math.sin(frac * Math.PI) * 0.30, sz);
        m.rotation.set(engine.time * 7 + i, engine.time * 6, i * 0.5);
        const sc = (0.35 + frac * 0.75) * Math.min(1.15, pt.size / 2.6);
        m.scale.setScalar(sc);

        // Automatically dim sparks that are very close to an active pinball to keep the ball 100% readable
        let ballClearanceMult = 1.0;
        for (let bIdx = 0; bIdx < engine.balls.length; bIdx++) {
          const b = engine.balls[bIdx];
          if (b.trappedDoorId) continue;
          const dx = pt.x - b.x;
          const dy = pt.y - b.y;
          if (dx * dx + dy * dy < 24 * 24) {
            ballClearanceMult = 0.28;
            break;
          }
        }
        const mat = m.material as THREE.MeshBasicMaterial;
        mat.color.set(pt.color);
        mat.opacity = frac * 0.84 * ballClearanceMult;
      } else {
        m.visible = false;
      }
    }

    // 14. Cosmic Meteor Storm: Prismatic Aurora Skies & Glowing 3D Meteor Debris!
    const auroraOn = engine.meteorStorm.active;
    if (auroraOn !== this.lastAuroraActive) {
      this.lastAuroraActive = auroraOn;
      if (auroraOn && this.auroraTexture) {
        this.backdropMat.map = this.auroraTexture;
        this.backdropMat.color.setHex(0xeaf6ff);
        this.backdropMat.needsUpdate = true;
      } else {
        const rawCityTex = this.artTextures.get(this.currentCityId);
        if (rawCityTex) {
          this.backdropMat.map = rawCityTex;
          this.backdropMat.color.setHex(0x8696b8);
          this.backdropMat.needsUpdate = true;
        }
      }
    }
    if (auroraOn) {
      // Shimmering prismatic aurora sky pulse on overhead & underglow lights
      const aHue = (0.46 + Math.sin(engine.time * 1.4) * 0.16 + 1) % 1;
      const bHue = (0.82 + Math.cos(engine.time * 1.1) * 0.12 + 1) % 1;
      this.accentOverheadLight.color.setHSL(aHue, 0.95, 0.56);
      this.accentOverheadLight.intensity = 11.5;
      this.leftCabinetLight.color.setHSL(aHue, 0.95, 0.55);
      this.rightCabinetLight.color.setHSL(bHue, 0.95, 0.55);
      this.underglowLeft.color.setHSL(aHue, 0.95, 0.52);
      this.underglowRight.color.setHSL(bHue, 0.95, 0.52);
    }

    const debrisList = engine.meteorStorm.debris;
    for (let i = 0; i < this.meteorPool.length; i++) {
      const mp = this.meteorPool[i];
      if (auroraOn && i < debrisList.length) {
        const d = debrisList[i];
        mp.group.visible = true;
        mp.group.position.set(wx(d.x), 0.36 + Math.sin(engine.time * 5 + i) * 0.08, wz(d.y));
        mp.core.rotation.set(d.spin, d.spin * 1.3, d.spin * 0.7);
        const h = ((d.hue + engine.time * 90) % 360) / 360;
        mp.coreMat.emissive.setHSL(h, 0.98, 0.58);
        mp.coreMat.emissiveIntensity = 1.35 + Math.sin(engine.time * 8 + i) * 0.35;
        mp.haloMat.color.setHSL(h, 0.98, 0.62);
        mp.tailMat.color.setHSL((h + 0.25) % 1, 0.95, 0.58);
      } else {
        mp.group.visible = false;
      }
    }

    // In a headset: the XR kit renders both eyes (no post-processing in XR; the 2D HUD lives on its floating panel)
    if (this.xr?.active) {
      this.xr.update();
      this.xr.render();
      return;
    }

    // Render 3D scene via post-processing composer
    this.composer.render();

    // Render crisp 2D projected HUD overlay (popups, DMD objective/callout banner, 4th-wall Video Mode)
    this.renderHudOverlay(engine);
  }

  private renderHudOverlay(engine: PinballTableEngine): void {
    const ctx = this.hudCtx;
    const w = this.viewW;
    const h = this.viewH;
    ctx.clearRect(0, 0, w, h);

    // Score additions and scientific light-art overlays are displayed exclusively in the adjacent sidebars
    // so the 3D playfield stays crisp and uncluttered.

    // 1. Fourth-Wall Promptable Video Mode Overlay
    if (engine.videoMode.active) {
      this.drawVideoModeOverlay(ctx, engine.videoMode, engine.time, w, h);
    }

    // 3. Top-Center DMD Strip: Shows Multiball 2s Buildup, active Callout Banner, OR persistent Lock/Multiball Objective!
    if (engine.telemetry.multiballBuildupTimer > 0 && engine.screen === 'playing') {
      const bw = Math.min(w - 24, 480);
      const bh = 54;
      const bx = (w - bw) * 0.5;
      const by = 10;
      const pulse = 0.5 + 0.5 * Math.sin(engine.time * 18);
      const hue = (engine.time * 280) % 360;
      const borderCol = `hsl(${hue}, 100%, ${55 + pulse * 15}%)`;
      const secs = Math.max(0.1, engine.telemetry.multiballBuildupTimer).toFixed(1);

      ctx.save();
      ctx.fillStyle = 'rgba(8, 6, 22, 0.94)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = 3.2;
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = '#ffd400';
      ctx.font = 'bold 17px Audiowide, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚡ MULTIBALL! GET READY! ⚡', w * 0.5, by + 22);

      ctx.fillStyle = '#00e5ff';
      ctx.font = 'bold 12px SpaceMono, monospace';
      ctx.fillText(`EXTRA BALLS LAUNCHING IN ${secs}s`, w * 0.5, by + 42);
      ctx.restore();
    } else if (engine.callout) {
      const c = engine.callout;
      const alpha = Math.min(1, c.timer * 2.5);
      const bw = Math.min(w - 24, 460);
      const bh = 48;
      const bx = (w - bw) * 0.5;
      const by = 10;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(6, 8, 18, 0.9)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = c.color;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = c.color;
      ctx.font = 'bold 14px Audiowide, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(c.title, w * 0.5, by + 19);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 11px SpaceMono, monospace';
      ctx.fillText(c.subtitle, w * 0.5, by + 37);
      ctx.restore();
    } else if (engine.screen === 'playing' && !engine.videoMode.active) {
      const bw = Math.min(w - 24, 460);
      const bh = 32;
      const bx = (w - bw) * 0.5;
      const by = 10;
      const borderCol = engine.telemetry.prismaticSourceActive
        ? `hsl(${(engine.time * 240) % 360}, 100%, 60%)`
        : engine.balls.length >= 2
          ? '#39ff14'
          : '#00e5ff';

      ctx.save();
      ctx.fillStyle = 'rgba(6, 9, 20, 0.84)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = borderCol;
      ctx.font = 'bold 11px SpaceMono, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(engine.telemetry.lockObjectiveText, w * 0.5, by + bh * 0.5);
      ctx.restore();
    }
  }

  private drawVideoModeOverlay(
    ctx: CanvasRenderingContext2D,
    vm: VideoModeState,
    time: number,
    viewW: number,
    viewH: number
  ): void {
    ctx.save();
    const w = Math.min(viewW - 32, 480);
    const h = Math.min(viewH - 80, 480);
    const x = (viewW - w) * 0.5;
    const y = (viewH - h) * 0.5;

    ctx.fillStyle = 'rgba(5, 7, 15, 0.94)';
    ctx.fillRect(x, y, w, h);

    const borderGrad = ctx.createLinearGradient(x, y, x + w, y + h);
    borderGrad.addColorStop(0, '#ff2e93');
    borderGrad.addColorStop(0.35, '#ffd400');
    borderGrad.addColorStop(0.7, '#00e5ff');
    borderGrad.addColorStop(1, '#39ff14');
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = 4;
    ctx.strokeRect(x, y, w, h);

    ctx.beginPath();
    ctx.rect(x + 2, y + 2, w - 4, h - 4);
    ctx.clip();

    // Analog Brass Gears
    this.drawGear(ctx, x + 80, y + 150, 56, 12, vm.gearAngle, 'rgba(255, 212, 0, 0.25)');
    this.drawGear(ctx, x + 180, y + 215, 44, 10, -vm.gearAngle * 1.25, 'rgba(255, 123, 0, 0.22)');
    this.drawGear(ctx, x + w - 75, y + 170, 62, 14, -vm.gearAngle * 0.9, 'rgba(0, 229, 255, 0.22)');

    // 1970s Vector Horizon Grid
    ctx.strokeStyle = vm.style === 'wireframe' ? 'rgba(0, 229, 255, 0.35)' : 'rgba(255, 46, 147, 0.25)';
    ctx.lineWidth = 1.2;
    const horizonY = y + h * 0.38;
    for (let i = -6; i <= 6; i++) {
      ctx.beginPath();
      ctx.moveTo(x + w * 0.5 + i * 22, horizonY);
      ctx.lineTo(x + w * 0.5 + i * 105, y + h);
      ctx.stroke();
    }
    for (let row = 0; row < 8; row++) {
      const ry = horizonY + Math.pow((row + ((time * 2) % 1)) / 8, 1.7) * (h - h * 0.38);
      ctx.beginPath();
      ctx.moveTo(x, ry);
      ctx.lineTo(x + w, ry);
      ctx.stroke();
    }

    ctx.fillStyle = '#ffd400';
    ctx.font = 'bold 17px Audiowide, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('4TH-WALL VIDEO MODE', x + w * 0.5, y + 32);

    ctx.fillStyle = '#00e5ff';
    ctx.font = 'bold 11px SpaceMono, monospace';
    const promptLine = vm.promptText.length > 48 ? `${vm.promptText.slice(0, 48)}...` : vm.promptText;
    ctx.fillText(promptLine, x + w * 0.5, y + 54);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px SpaceMono, monospace';
    ctx.fillText(`TIME: ${vm.timeLeft.toFixed(1)}s   BONUS: +${vm.scoreEarned.toLocaleString()}`, x + w * 0.5, y + 78);

    const playX = x + 32;
    const playW = w - 64;
    const playTop = y + 98;
    const playH = h - 140;

    for (const node of vm.nodes) {
      if (node.caught || node.y < 0 || node.y > 1.05) continue;
      const nx = playX + (node.x * 0.5 + 0.5) * playW;
      const ny = playTop + node.y * playH;
      ctx.save();
      ctx.translate(nx, ny);
      if (node.kind === 'prism') {
        ctx.beginPath();
        ctx.moveTo(0, -13);
        ctx.lineTo(12, 9);
        ctx.lineTo(-12, 9);
        ctx.closePath();
        ctx.fillStyle = `hsl(${node.hue}, 100%, 60%)`;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#ff1744';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-9, -9);
        ctx.lineTo(9, 9);
        ctx.moveTo(9, -9);
        ctx.lineTo(-9, 9);
        ctx.stroke();
      }
      ctx.restore();
    }

    const cx = playX + (vm.cursorX * 0.5 + 0.5) * playW;
    const cy = playTop + 0.82 * playH;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.moveTo(-34, 9);
    ctx.lineTo(0, -15);
    ctx.lineTo(34, 9);
    ctx.closePath();
    ctx.fillStyle = 'rgba(0, 229, 255, 0.35)';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.font = 'bold 11px ChakraPetch, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PRESS LEFT / RIGHT FLIPPERS TO STEER PRISM COLLECTOR', x + w * 0.5, y + h - 16);
    ctx.restore();
  }

  private drawGear(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    teeth: number,
    angle: number,
    color: string
  ): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const a = (i / (teeth * 2)) * Math.PI * 2;
      const r = i % 2 === 0 ? radius : radius * 0.82;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
