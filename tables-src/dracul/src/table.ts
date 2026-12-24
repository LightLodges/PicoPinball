import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { CaveId, LaneId, RampId, TargetWord } from './types';

export interface BumperDef {
  id: number;
  x: number;
  z: number;
  radius: number;
}

export interface TargetDef {
  id: number;
  x: number;
  z: number;
  rotY: number;
  letter: string;
  word: TargetWord;
  wordIndex: number;
}

export interface CaveDef {
  id: CaveId;
  x: number;
  z: number;
  kickVx: number;
  kickVz: number;
  radius: number;
}

export interface RampDef {
  id: RampId;
  entryX: number;
  entryZ: number;
  entryRadius: number;
  minEntryVz: number; // Ball must be moving toward -Z (vz < minEntryVz) to mount ramp apron
  minClimbSpeed: number; // Entry speed required to clear the ramp crest without rolling back
  apexU: number; // Normalized spline parameter where the ball clears the crest
  curveLength: number;
  climbGravity: number; // Calibrated slope deceleration so weak shots stall and roll back
  curve: THREE.CatmullRomCurve3;
  duration: number;
  exitVx: number;
  exitVz: number;
}

export interface SlingshotDef {
  side: 'left' | 'right';
  ax: number;
  az: number;
  bx: number;
  bz: number;
  cx: number;
  cz: number;
  nx: number;
  nz: number;
}

export interface LaneDividerDef {
  side: 'left' | 'right';
  x: number;
  zTop: number;
  zBottom: number;
  funnelMidX: number;
  funnelMidZ: number;
  funnelLen: number;
  funnelRotY: number;
  apronMidX: number;
  apronMidZ: number;
  apronLen: number;
  apronRotY: number;
}

export interface BottomLaneDef {
  id: LaneId;
  x: number;
  z: number;
  isOutlane: boolean;
}

export interface TownsfolkHazardDef {
  id: number;
  label: string;
  minX: number;
  maxX: number;
  z: number;
  speed: number;
  phase: number;
  radius: number;
  weapon: 'torch' | 'pitchfork';
}

export interface UpperRolloverDef {
  id: number;
  label: string;
  x: number;
  z: number;
  sweetPower: number;
}

export const DRACULA_WORD = ['D', 'R', 'A', 'C', 'U', 'L', 'A'] as const;

export const WORD_COLORS: Record<TargetWord, { base: string; glow: string }> = {
  DRACULA: { base: '#d92b2b', glow: '#ff4b3a' },
  ESCAPE: { base: '#e59a28', glow: '#ffd25a' },
  STORY: { base: '#2ca8d9', glow: '#5ce1ff' },
  TOWER: { base: '#34b868', glow: '#66ff9e' },
  VLAD: { base: '#9e5ce6', glow: '#d19eff' },
};

export const TABLE_LAYOUT = {
  playfieldMinX: -4.8,
  playfieldMaxX: 4.0,
  shooterMinX: 4.16,
  shooterMaxX: 4.92,
  dividerX: 4.06,
  minZ: -9.15,
  maxZ: 9.15,
  // Authentic arcade pinball proportion (~1/22 of playfield width)
  ballRadius: 0.20,
  flipperY: 0.21,
  // Exactly 2 bottom flippers tuned for crisp aiming & cradling with fair ~2.18x ball-diameter center drain gap
  leftFlipperPivot: { x: -2.14, z: 6.65 },
  rightFlipperPivot: { x: 1.34, z: 6.65 },
  flipperLength: 1.32,
  leftFlipperRest: 0.44, // +25.2 deg
  leftFlipperActive: -0.56, // -32.1 deg
  rightFlipperRest: -0.44,
  rightFlipperActive: 0.56,
  // Exactly 1 upper-right flipper positioned clear of right ramp to whip shots to Left/Tower ramps & houses
  upperFlipperPivot: { x: 2.75, z: -0.75 },
  upperFlipperLength: 1.08,
  upperFlipperRest: -0.46,
  upperFlipperActive: 0.58,
  amuletPos: { x: -0.40, z: 1.45, radius: 0.92 },
  shooterBallSpawn: { x: 4.54, y: 0.21, z: 7.55 },
  shooterGateZ: -6.30,
  drainZ: 8.65,
  // 3 Upper Arch Skill Shot & Bonus-X Rollover Lanes (Visegrád Tower lock at center)
  upperRollovers: [
    { id: 0, label: 'Visegrád East', x: 2.55, z: -7.65, sweetPower: 0.28 },
    { id: 1, label: 'Visegrád Tower', x: 1.50, z: -7.95, sweetPower: 0.46 },
    { id: 2, label: 'Visegrád West', x: -3.15, z: -7.85, sweetPower: 0.62 },
  ] as UpperRolloverDef[],
  // 3 Brașov Market Pop Bumpers scaled proportionally and positioned completely clear of all 3 rampways
  bumpers: [
    { id: 0, x: -1.95, z: -5.55, radius: 0.44 },
    { id: 1, x: 1.15, z: -5.55, radius: 0.44 },
    { id: 2, x: 2.00, z: -6.85, radius: 0.44 },
  ] as BumperDef[],
  // 27 House Targets all along every building and house along left, right, and back inner edges
  targets: [
    // Left wall prime medieval houses: D - R - A - C (part 1 of DRACULA)
    { id: 0, x: -4.58, z: -0.15, rotY: Math.PI / 2, letter: 'D', word: 'DRACULA', wordIndex: 0 },
    { id: 1, x: -4.58, z: -0.85, rotY: Math.PI / 2, letter: 'R', word: 'DRACULA', wordIndex: 1 },
    { id: 2, x: -4.58, z: -1.55, rotY: Math.PI / 2, letter: 'A', word: 'DRACULA', wordIndex: 2 },
    { id: 3, x: -4.58, z: -2.25, rotY: Math.PI / 2, letter: 'C', word: 'DRACULA', wordIndex: 3 },
    // Left wall lower & upper houses: E - S - C - A - P - E
    { id: 4, x: -4.58, z: 2.65, rotY: Math.PI / 2, letter: 'E', word: 'ESCAPE', wordIndex: 0 },
    { id: 5, x: -4.58, z: 0.55, rotY: Math.PI / 2, letter: 'S', word: 'ESCAPE', wordIndex: 1 },
    { id: 6, x: -4.58, z: -4.15, rotY: Math.PI / 2, letter: 'C', word: 'ESCAPE', wordIndex: 2 },
    { id: 7, x: -4.58, z: -4.90, rotY: Math.PI / 2, letter: 'A', word: 'ESCAPE', wordIndex: 3 },
    { id: 8, x: -4.58, z: -5.65, rotY: Math.PI / 2, letter: 'P', word: 'ESCAPE', wordIndex: 4 },
    { id: 9, x: -4.58, z: -6.40, rotY: Math.PI / 2, letter: 'E', word: 'ESCAPE', wordIndex: 5 },
    // Right wall prime houses: U - L - A (part 2 of DRACULA)
    { id: 10, x: 3.76, z: -1.35, rotY: -Math.PI / 2, letter: 'U', word: 'DRACULA', wordIndex: 4 },
    { id: 11, x: 3.76, z: -2.05, rotY: -Math.PI / 2, letter: 'L', word: 'DRACULA', wordIndex: 5 },
    { id: 12, x: 3.76, z: -4.15, rotY: -Math.PI / 2, letter: 'A', word: 'DRACULA', wordIndex: 6 },
    // Right wall lower & upper houses: S - T - O - R - Y
    { id: 13, x: 3.76, z: 2.75, rotY: -Math.PI / 2, letter: 'S', word: 'STORY', wordIndex: 0 },
    { id: 14, x: 3.76, z: 0.65, rotY: -Math.PI / 2, letter: 'T', word: 'STORY', wordIndex: 1 },
    { id: 15, x: 3.76, z: -4.90, rotY: -Math.PI / 2, letter: 'O', word: 'STORY', wordIndex: 2 },
    { id: 16, x: 3.76, z: -5.65, rotY: -Math.PI / 2, letter: 'R', word: 'STORY', wordIndex: 3 },
    { id: 17, x: 3.76, z: -6.40, rotY: -Math.PI / 2, letter: 'Y', word: 'STORY', wordIndex: 4 },
    // Lower-right house & back-left corner houses: V - L - A - D
    { id: 18, x: -4.42, z: -7.15, rotY: Math.PI * 0.42, letter: 'V', word: 'VLAD', wordIndex: 0 },
    { id: 19, x: -4.12, z: -7.90, rotY: Math.PI * 0.25, letter: 'L', word: 'VLAD', wordIndex: 1 },
    { id: 20, x: -3.50, z: -8.55, rotY: 0, letter: 'A', word: 'VLAD', wordIndex: 2 },
    { id: 21, x: 3.76, z: 3.50, rotY: -Math.PI / 2, letter: 'D', word: 'VLAD', wordIndex: 3 },
    // Back citadel wall houses flanking the Clock Tower: T - O - W - E - R
    { id: 22, x: -2.75, z: -8.65, rotY: 0, letter: 'T', word: 'TOWER', wordIndex: 0 },
    { id: 23, x: -2.02, z: -8.65, rotY: 0, letter: 'O', word: 'TOWER', wordIndex: 1 },
    { id: 24, x: 1.28, z: -8.65, rotY: 0, letter: 'W', word: 'TOWER', wordIndex: 2 },
    { id: 25, x: 1.98, z: -8.65, rotY: 0, letter: 'E', word: 'TOWER', wordIndex: 3 },
    { id: 26, x: 2.68, z: -8.45, rotY: -0.25, letter: 'R', word: 'TOWER', wordIndex: 4 },
  ] as TargetDef[],
  // 2 Hidden Hideaways & Caves tucked inboard of the ramp returns so NO ramp clips or blocks them
  caves: [
    { id: 'cellar', x: -3.02, z: 2.05, kickVx: 4.8, kickVz: 1.2, radius: 0.50 },
    { id: 'smuggler', x: 2.22, z: 2.15, kickVx: -4.8, kickVz: 1.2, radius: 0.50 },
  ] as CaveDef[],
  // Medieval Town Square Interactive Centerpiece, Traps & Historical Mode Targets
  townWell: { x: -1.72, z: 0.15, radius: 0.38 },
  pilloryTrap: { x: 0.94, z: 0.25, radius: 0.44, kickVx: -5.6, kickVz: -11.2 },
  snareTrap: { x: -1.55, z: 2.35, radius: 0.40 },
  kickbackTrap: { x: -4.45, z: 5.55, radius: 0.36 },
  kickbackTrapRight: { x: 3.60, z: 5.55, radius: 0.36 },
  spinnerGate: { x: -2.42, z: -1.95, width: 0.56 }, // Mode 1: Royal Seal Spinner (Left Orbit)
  rightSpinnerGate: { x: 2.18, z: -2.05, width: 0.54 },
  moldavianTarget: { x: 0.78, z: -4.15, radius: 0.48 }, // Multiball: Moldavian Alliance Target (3 hits)
  silverStake: { x: -1.58, z: -3.95, radius: 0.46 }, // Townsfolk Defense: Silver Stake Relic Pedestal
  whitbyScoop: { x: -0.40, z: 0.05, radius: 0.52 }, // Wizard Mode: Center Whitby Abbey Scoop
  // Aimable Side Tower Guard's Ballista mounted on the right tower wall bay (completely clear of ramps & targets)
  guardBallista: {
    x: 3.48,
    z: -3.10,
    mountX: 3.64,
    captureRadius: 0.56,
    minAngle: -0.64,
    maxAngle: 0.64,
  },
  // Compact triangular medieval stone slingshots leaving generous Inlane & Outlane width
  slingshots: [
    {
      side: 'left',
      ax: -3.22,
      az: 3.70,
      bx: -2.36,
      bz: 5.12,
      cx: -3.22,
      cz: 5.12,
      nx: 0.84,
      nz: -0.54,
    },
    {
      side: 'right',
      ax: 2.42,
      az: 3.70,
      bx: 1.56,
      bz: 5.12,
      cx: 2.42,
      cz: 5.12,
      nx: -0.84,
      nz: -0.54,
    },
  ] as SlingshotDef[],
  // Explicit Inlane/Outlane dividers, inlane funnels feeding cleanly into the new flipper pivots, and apron guides
  laneDividers: [
    {
      side: 'left',
      x: -4.04,
      zTop: 3.55,
      zBottom: 5.45,
      funnelMidX: -3.09,
      funnelMidZ: 6.05,
      funnelLen: 2.247,
      funnelRotY: -0.563,
      apronMidX: -3.20,
      apronMidZ: 7.70,
      apronLen: 3.72,
      apronRotY: -0.536,
    },
    {
      side: 'right',
      x: 3.19,
      zTop: 3.55,
      zBottom: 5.45,
      funnelMidX: 2.265,
      funnelMidZ: 6.05,
      funnelLen: 2.205,
      funnelRotY: 0.575,
      apronMidX: 2.35,
      apronMidZ: 7.70,
      apronLen: 3.72,
      apronRotY: 0.536,
    },
  ] as LaneDividerDef[],
  // 4 Bottom Lane Rollover Sensors (Left Outlane, Left Inlane, Right Inlane, Right Outlane)
  bottomLanes: [
    { id: 'left_outlane', x: -4.45, z: 4.55, isOutlane: true },
    { id: 'left_inlane', x: -3.60, z: 4.55, isOutlane: false },
    { id: 'right_inlane', x: 2.78, z: 4.55, isOutlane: false },
    { id: 'right_outlane', x: 3.60, z: 4.55, isOutlane: true },
  ] as BottomLaneDef[],
  // 3 Realistic Sighisoara Townsfolk Hazards patrolling clear of Well, Pillory & Ramp entrances
  townsfolkHazards: [
    {
      id: 0,
      label: 'Torchbearer',
      minX: -1.95,
      maxX: -0.95,
      z: -1.55,
      speed: 1.05,
      phase: 0.0,
      radius: 0.34,
      weapon: 'torch',
    },
    {
      id: 1,
      label: 'Pitchfork Villager',
      minX: 0.25,
      maxX: 1.25,
      z: -1.95,
      speed: 1.12,
      phase: 2.1,
      radius: 0.34,
      weapon: 'pitchfork',
    },
    {
      id: 2,
      label: 'Town Square Mob',
      minX: -0.95,
      maxX: 0.20,
      z: -0.35,
      speed: 0.95,
      phase: 4.2,
      radius: 0.34,
      weapon: 'torch',
    },
  ] as TownsfolkHazardDef[],
};

export function createRampDefs(): RampDef[] {
  // 1. Center Clock Tower Gate Ramp: unobstructed straight shot from bottom flippers through archway,
  // loops high around back-left well clear of Bumper 0 and Left Cave, feeding cleanly into Left Inlane!
  const towerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.4, 0.22, -4.95),
    new THREE.Vector3(-0.4, 1.35, -6.85),
    new THREE.Vector3(-0.4, 2.15, -8.15),
    new THREE.Vector3(-2.35, 2.25, -8.20),
    new THREE.Vector3(-3.82, 1.80, -6.20),
    new THREE.Vector3(-3.82, 1.35, -1.60),
    new THREE.Vector3(-3.68, 0.72, 2.10),
    new THREE.Vector3(-3.60, 0.22, 4.20),
  ]);

  // 2. Left Bastion Ramp: clean shot from right bottom/upper flipper, climbs left wall and merges
  // smoothly into the outer-left habitrail return without clipping the Left Cave (at x = -3.02)!
  const leftCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.85, 0.22, -3.15),
    new THREE.Vector3(-3.55, 1.05, -4.85),
    new THREE.Vector3(-3.72, 1.55, -6.25),
    new THREE.Vector3(-3.55, 1.50, -6.70),
    new THREE.Vector3(-3.74, 1.15, -1.80),
    new THREE.Vector3(-3.66, 0.65, 2.10),
    new THREE.Vector3(-3.60, 0.22, 4.20),
  ]);

  // 3. Right Chronicle Ramp: clean shot from left bottom flipper, loops outside Bumper 2 (2.00,-6.85),
  // rides high over Upper Flipper (2.75,-0.75) and outside Right Cave (2.22,2.15) into Right Inlane!
  const rightCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.85, 0.22, -3.15),
    new THREE.Vector3(2.88, 1.05, -4.90),
    new THREE.Vector3(3.22, 1.68, -6.55),
    new THREE.Vector3(2.95, 1.65, -7.15),
    new THREE.Vector3(3.16, 1.28, -1.60),
    new THREE.Vector3(3.05, 0.72, 2.10),
    new THREE.Vector3(2.78, 0.22, 4.20),
  ]);

  const buildRamp = (
    id: RampId,
    entryX: number,
    entryZ: number,
    entryRadius: number,
    minEntryVz: number,
    minClimbSpeed: number,
    apexU: number,
    curve: THREE.CatmullRomCurve3,
    duration: number,
    exitVx: number,
    exitVz: number
  ): RampDef => {
    const curveLength = curve.getLength();
    const y0 = curve.getPointAt(0).y;
    const yApex = curve.getPointAt(apexU).y;
    const sApex = curveLength * apexU;
    const climbWork = Math.max(0.5, (yApex - y0) + 0.10 * sApex);
    const crestClearSpeed = 2.6;
    const climbGravity =
      (minClimbSpeed * minClimbSpeed - crestClearSpeed * crestClearSpeed) / (2 * climbWork);
    return {
      id,
      entryX,
      entryZ,
      entryRadius,
      minEntryVz,
      minClimbSpeed,
      apexU,
      curveLength,
      climbGravity,
      curve,
      duration,
      exitVx,
      exitVz,
    };
  };

  return [
    buildRamp('tower', -0.4, -4.95, 0.82, -3.6, 10.6, 0.34, towerCurve, 1.45, 0.04, 3.1),
    buildRamp('left', -2.85, -3.15, 0.76, -3.5, 10.2, 0.33, leftCurve, 1.22, 0.04, 3.1),
    buildRamp('right', 1.85, -3.15, 0.76, -3.5, 10.4, 0.33, rightCurve, 1.22, -0.04, 3.1),
  ];
}

export class TableScene {
  public readonly scene: THREE.Scene;
  public readonly ramps: RampDef[];

  public leftFlipperGroup = new THREE.Group();
  public rightFlipperGroup = new THREE.Group();
  public upperFlipperGroup = new THREE.Group();
  public plungerMesh!: THREE.Mesh;

  private bumperRoots: THREE.Object3D[] = [];
  private bumperFlash = [0, 0, 0];
  private targetMaterials: THREE.MeshStandardMaterial[] = [];
  private targetGlowMaterials: THREE.MeshStandardMaterial[] = [];
  private targetLit: boolean[] = [];
  private draculaFloorMats: THREE.MeshStandardMaterial[] = [];
  private towerGateBeaconMat!: THREE.MeshStandardMaterial;
  private amuletRingMat!: THREE.MeshStandardMaterial;
  private amuletDiscMat!: THREE.MeshStandardMaterial;
  private rampChevrons = new Map<RampId, THREE.MeshStandardMaterial>();
  private laneRolloverMats = new Map<LaneId, THREE.MeshStandardMaterial>();
  private laneRolloverFlash = new Map<LaneId, number>();
  private townsfolkVisuals: Array<{
    root: THREE.Group;
    figurePivot: THREE.Group;
    ringMat: THREE.MeshStandardMaterial;
    flameMesh: THREE.Mesh | null;
  }> = [];

  // Town Square & Trap visual handles
  private wellRoot: THREE.Object3D | null = null;
  private wellRingMat!: THREE.MeshStandardMaterial;
  private wellFlash = 0;
  private pilloryRoot: THREE.Object3D | null = null;
  private pilloryRingMat!: THREE.MeshStandardMaterial;
  private pilloryActive = false;
  private snareLeftJaw!: THREE.Mesh;
  private snareRightJaw!: THREE.Mesh;
  private snareRingMat!: THREE.MeshStandardMaterial;
  private snareArmed = true;
  private snareSnapFlash = 0;
  private kickbackPlate!: THREE.Mesh;
  private kickbackFrame!: THREE.Mesh;
  private kickbackPlateRight!: THREE.Mesh;
  private kickbackFrameRight!: THREE.Mesh;
  private kickbackMat!: THREE.MeshStandardMaterial;
  private kickbackArmed = true;
  private kickbackKickFlash = 0;
  private spinnerPivot!: THREE.Group;
  private spinnerGlowMat!: THREE.MeshStandardMaterial;
  private rightSpinnerPivot!: THREE.Group;
  private rightSpinnerGlowMat!: THREE.MeshStandardMaterial;
  private slingshotBandMats = new Map<'left' | 'right', THREE.MeshStandardMaterial>();
  private slingshotFlash = new Map<'left' | 'right', number>([
    ['left', 0],
    ['right', 0],
  ]);
  private upperRolloverMats: THREE.MeshStandardMaterial[] = [];
  private skillShotRingMats: THREE.MeshStandardMaterial[] = [];
  private skillShotPulseMeshes: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];
  private skillShotBeamMeshes: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];
  private skillShotMarkerMeshes: Array<{ mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; baseY: number }> = [];
  private upperRolloverFlash: number[] = [0, 0, 0];
  private upperRolloverLit: boolean[] = [false, false, false];
  private activeSkillShotIdx = 1;
  private skillShotVisualActive = true;

  // One-way launch lane gate & cave glow rings
  private shooterGatePivot: THREE.Group | null = null;
  private shooterGateAngle = 0;
  private shooterGateTarget = 0;
  private shooterGateOpenTimer = 0;
  private caveRingMats: THREE.MeshStandardMaterial[] = [];
  private tourHighlightStep: 0 | 1 | 2 | 3 = 0;

  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private lightningLight!: THREE.DirectionalLight;
  private towerPointLight!: THREE.PointLight;
  private centerPointLight!: THREE.PointLight;
  private accentPointLight!: THREE.PointLight;
  private lightningFlash = 0;
  private lightningPeakIntensity = 1.0;
  private stormEnergy = 0.12;
  private storyAct = 1;
  private storyBeatTimer = 0;
  private storyBeatDuration = 3.2;
  private storyBeatTheme: 'act' | 'mode' | 'multiball' | 'wizard' | 'epilogue' | 'hoard' = 'act';
  private storyFogSwell = 0;
  private targetHemiSky = new THREE.Color('#e4f2ff');
  private targetHemiGround = new THREE.Color('#a87c52');
  private targetKeyColor = new THREE.Color('#fff4dc');
  private storyTintColor = new THREE.Color('#ffd080');
  private act2FogColor = new THREE.Color('#7f94b5');
  private act3FogColor = new THREE.Color('#a87c72');
  private lightningBolts: Array<{
    group: THREE.Group;
    coreMat: THREE.MeshBasicMaterial;
    haloMat: THREE.MeshBasicMaterial;
    baseX: number;
    active: boolean;
  }> = [];
  private skyFlashMat: THREE.MeshBasicMaterial | null = null;
  private fogWisps: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    baseX: number;
    baseY: number;
    baseZ: number;
    speedX: number;
    speedZ: number;
    phase: number;
    baseOpacity: number;
    isBackdrop: boolean;
  }> = [];
  private spectralFogMats: THREE.ShaderMaterial[] = [];
  private spectralFogFlash = 0;
  private stormFogColor = new THREE.Color('#6f85a6');
  private multiballFogColor = new THREE.Color('#5a4660');
  private lightningTintColor = new THREE.Color('#d2e8ff');
  private workingFogColor = new THREE.Color();

  // Aimable Side Tower Guard's Ballista visual handles
  private ballistaTurretPivot: THREE.Group | null = null;
  private ballistaRecoilGroup: THREE.Group | null = null;
  private ballistaCaptureRingMat: THREE.MeshStandardMaterial | null = null;
  private ballistaAimBeamMat: THREE.MeshBasicMaterial | null = null;
  private ballistaReticleRingMat: THREE.MeshBasicMaterial | null = null;
  private ballistaReticleCrossMat: THREE.MeshBasicMaterial | null = null;
  private ballistaReticleGroup: THREE.Group | null = null;
  private ballistaMuzzleFlashMat: THREE.MeshBasicMaterial | null = null;
  private ballistaLoadedVisual = false;
  private ballistaAimAngleVisual = 0;
  private ballistaTimerFracVisual = 1;
  private ballistaRecoil = 0;
  private ballistaFireFlash = 0;

  private ravenRoot: THREE.Object3D | null = null;
  private ravenPerch = new THREE.Vector3(-3.85, 3.35, -5.65);
  private ravenAnim: {
    active: boolean;
    t: number;
    duration: number;
    grabPos: THREE.Vector3;
    dropPos: THREE.Vector3;
  } = {
    active: false,
    t: 0,
    duration: 1.35,
    grabPos: new THREE.Vector3(),
    dropPos: new THREE.Vector3(-0.4, 1.5, -0.5),
  };

  private chaseGuards: Array<{ obj: THREE.Object3D; ramp: RampDef; offset: number }> = [];
  private multiballVisual = false;
  private towerUnlockedVisual = false;
  private loadedTextures: THREE.Texture[] = [];

  // Modern-day Transylvania 360° panorama sky crossfade (Wizard Mode: Bram Stoker's Library 1890s)
  private modernSkyMat: THREE.MeshBasicMaterial | null = null;
  private modernBgBlend = 0;
  private modernBgTarget = 0;
  private medievalFogColor = new THREE.Color('#b5c7d8');
  private modernFogColor = new THREE.Color('#d8c4a6');

  // Moldavian Alliance 3-hit target & Whitby Abbey center Wizard scoop visuals
  private moldavianGemMats: THREE.MeshStandardMaterial[] = [];
  private moldavianPlateMat: THREE.MeshStandardMaterial | null = null;
  private moldavianHitsVisual = 0;
  private moldavianFlash = 0;
  private whitbyRingMat: THREE.MeshStandardMaterial | null = null;
  private whitbyCoreMat: THREE.MeshStandardMaterial | null = null;
  private whitbyLitVisual = false;
  private wizardModeVisual = false;

  // Silver Stake relic pedestal visuals & dynamic shot guide priority
  private silverStakePivot: THREE.Group | null = null;
  private silverStakeRingMat: THREE.MeshStandardMaterial | null = null;
  private silverStakeBladeMat: THREE.MeshStandardMaterial | null = null;
  private silverStakeSecuredVisual = false;
  private silverStakeFlash = 0;
  private shotPriorityVisual: 'tower' | 'left' | 'right' | 'whitby' | 'stake' | 'spinner' | 'none' = 'none';
  private romaniMusicVisual = false;
  private nurembergFrenzyVisual = false;
  private wallachianCampaignVisual = false;
  private nightOfTheLivingPulse = 0;
  private textileBannerMats: THREE.MeshStandardMaterial[] = [];
  private eerieFogColor = new THREE.Color('#284c52');

  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#8cb0cf');
    this.scene.fog = new THREE.FogExp2('#b5c7d8', 0.0064);
    this.ramps = createRampDefs();
    this.setupLights();
  }

  public getTextures(): THREE.Texture[] {
    return this.loadedTextures;
  }

  private setupLights(): void {
    // Warm sunlit Transylvanian daylight fill so Sighisoara cobblestones, pastel houses & targets pop
    this.hemiLight = new THREE.HemisphereLight('#e4f2ff', '#a87c52', 1.92);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#fff4dc', 2.65);
    this.keyLight.position.set(6.5, 17.5, 9.5);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 40;
    this.keyLight.shadow.camera.left = -11;
    this.keyLight.shadow.camera.right = 11;
    this.keyLight.shadow.camera.top = 14;
    this.keyLight.shadow.camera.bottom = -14;
    this.keyLight.shadow.bias = -0.0005;
    this.scene.add(this.keyLight);

    // Sudden storm flash lightning directional light (always visible, modulated via intensity)
    this.lightningLight = new THREE.DirectionalLight('#cce6ff', 0.0);
    this.lightningLight.position.set(-7.0, 18.0, -5.0);
    this.scene.add(this.lightningLight);

    // 3 pooled point lights (always visible, modulated via intensity) for tower, center amulet & Skill Shot/Tour spotlight
    this.towerPointLight = new THREE.PointLight('#ff9a38', 5.8, 13.5, 2.0);
    this.towerPointLight.position.set(-0.4, 4.2, -5.4);
    this.scene.add(this.towerPointLight);

    this.centerPointLight = new THREE.PointLight('#9ab8e0', 1.8, 9.0, 2.0);
    this.centerPointLight.position.set(-0.4, 2.6, 1.35);
    this.scene.add(this.centerPointLight);

    this.accentPointLight = new THREE.PointLight('#4ef29c', 0.0, 9.5, 1.8);
    this.accentPointLight.position.set(1.5, 1.7, -7.95);
    this.scene.add(this.accentPointLight);
  }

  public async loadAssets(): Promise<void> {
    const texLoader = new THREE.TextureLoader();
    const loadTex = (url: string, repeatX = 1, repeatY = 1): Promise<THREE.Texture> =>
      new Promise((resolve) => {
        texLoader.load(
          url,
          (t) => {
            t.colorSpace = THREE.SRGBColorSpace;
            if (repeatX > 1 || repeatY > 1) {
              t.wrapS = THREE.RepeatWrapping;
              t.wrapT = THREE.RepeatWrapping;
              t.repeat.set(repeatX, repeatY);
            }
            this.loadedTextures.push(t);
            resolve(t);
          },
          undefined,
          () => resolve(new THREE.Texture())
        );
      });

    const [
      cobbleTex,
      stoneTex,
      woodTex,
      carvedWoodTex,
      backglassTex,
      sky360Tex,
      modernPanoramaTex,
      plasterTex,
      terraTex,
    ] = await Promise.all([
      loadTex('assets/textures/playfield_cobble.jpg', 1, 1),
      loadTex('assets/textures/medieval_stone.jpg', 3, 1),
      loadTex('assets/textures/rustic_wood.jpg', 2, 2),
      loadTex('assets/textures/carved_wood_romanian.jpg', 1, 1),
      loadTex('assets/textures/backglass_sighisoara.jpg', 1, 1),
      loadTex('assets/textures/sighisoara_sky_360.png', 1, 1),
      loadTex('assets/textures/sighisoara_panorama.jpg', 1, 1),
      loadTex('assets/textures/weathered_plaster.jpg', 2, 2),
      loadTex('assets/textures/terracotta_roof.jpg', 2, 2),
    ]);

    carvedWoodTex.wrapS = THREE.RepeatWrapping;
    carvedWoodTex.wrapT = THREE.RepeatWrapping;

    this.buildSighisoaraEnvironment(sky360Tex, modernPanoramaTex, stoneTex, woodTex);
    this.buildCabinetAndPlayfield(cobbleTex, stoneTex, woodTex, carvedWoodTex, backglassTex);
    this.buildRamps(woodTex);
    this.buildFlippersAndPlunger();
    this.buildTargetsAndSlingshots(stoneTex);
    this.buildDraculaFloorDisplay();
    this.buildSilverAmulet();
    this.buildSilverStake();

    // Load all Blender .glb hero models in parallel
    const gltfLoader = new GLTFLoader();
    const loadGlb = (url: string): Promise<THREE.Group | null> =>
      new Promise((resolve) => {
        gltfLoader.load(
          url,
          (gltf) => {
            gltf.scene.traverse((obj) => {
              if (obj instanceof THREE.Mesh) {
                obj.castShadow = true;
                obj.receiveShadow = true;
              }
            });
            resolve(gltf.scene);
          },
          undefined,
          () => resolve(null)
        );
      });

    const [
      towerGlb,
      housesLeftGlb,
      housesRightGlb,
      housesBackGlb,
      bumperGlb,
      caveGlb,
      ravenGlb,
      guardGlb,
      townsfolkTorchGlb,
      townsfolkPitchforkGlb,
      wellGlb,
      pilloryGlb,
      lanternGlb,
      barrelsGlb,
      ballistaBaseGlb,
      ballistaTurretGlb,
    ] = await Promise.all([
      loadGlb('assets/models/tower_gate.glb'),
      loadGlb('assets/models/houses_left.glb'),
      loadGlb('assets/models/houses_right.glb'),
      loadGlb('assets/models/houses_back.glb'),
      loadGlb('assets/models/bumper_lantern.glb'),
      loadGlb('assets/models/cave_hideaway.glb'),
      loadGlb('assets/models/raven.glb'),
      loadGlb('assets/models/guard_figure.glb'),
      loadGlb('assets/models/townsfolk_torch.glb'),
      loadGlb('assets/models/townsfolk_pitchfork.glb'),
      loadGlb('assets/models/town_well.glb'),
      loadGlb('assets/models/pillory_trap.glb'),
      loadGlb('assets/models/street_lantern.glb'),
      loadGlb('assets/models/market_barrels.glb'),
      loadGlb('assets/models/guard_ballista_base.glb'),
      loadGlb('assets/models/guard_ballista_turret.glb'),
    ]);

    // 1. Iconic Sighisoara Clock Tower at back center
    if (towerGlb) {
      towerGlb.scale.setScalar(0.76);
      towerGlb.rotation.y = Math.PI;
      towerGlb.position.set(-0.4, 0, -7.45);
      this.scene.add(towerGlb);
    }

    // 1b. Old-world pastel Sighisoara houses perched atop the stone city wall along inner cabinet edges
    if (housesLeftGlb) {
      housesLeftGlb.position.set(-5.18, 0, 0.0);
      this.scene.add(housesLeftGlb);
    }
    if (housesRightGlb) {
      housesRightGlb.position.set(5.28, 0, 0.0);
      this.scene.add(housesRightGlb);
    }
    if (housesBackGlb) {
      housesBackGlb.rotation.y = Math.PI;
      housesBackGlb.position.set(0.05, 0, -8.82);
      this.scene.add(housesBackGlb);
    }

    // 2. Three Pop Bumpers (scaled proportionally to the smaller steel ball)
    for (const b of TABLE_LAYOUT.bumpers) {
      const root = bumperGlb ? bumperGlb.clone(true) : new THREE.Group();
      root.scale.setScalar(0.68);
      root.position.set(b.x, 0, b.z);
      this.scene.add(root);
      this.bumperRoots.push(root);
    }

    // 3. Two Hidden Hideaways & Caves (tucked cleanly clear of all rampways!)
    this.caveRingMats = [];
    for (const c of TABLE_LAYOUT.caves) {
      if (caveGlb) {
        const cave = caveGlb.clone(true);
        cave.scale.setScalar(0.60);
        cave.position.set(c.x, 0, c.z);
        cave.rotation.y = c.id === 'cellar' ? Math.PI * 0.35 : -Math.PI * 0.35;
        this.scene.add(cave);
      }
      const caveRingMat = new THREE.MeshStandardMaterial({
        color: '#f5a631',
        emissive: '#e07b18',
        emissiveIntensity: 1.4,
        roughness: 0.3,
      });
      this.caveRingMats.push(caveRingMat);
      const glow = new THREE.Mesh(
        new THREE.RingGeometry(0.22, 0.42, 20),
        caveRingMat
      );
      glow.rotation.x = -Math.PI / 2;
      glow.position.set(c.x + (c.id === 'cellar' ? 0.28 : -0.28), 0.025, c.z + 0.10);
      this.scene.add(glow);
    }

    // 3b. Medieval Sighisoara Town Square Centerpiece, Traps & Street Props
    this.buildTownSquareAndTraps(stoneTex, woodTex, wellGlb, pilloryGlb, lanternGlb, barrelsGlb);
    // 3b-2. Traditional Romanian Folk Textiles, Guild Banners & Market Stall Awnings
    this.buildRomanianTextilesAndBanners();

    // 3c. Aimable Side Tower Guard's Ballista & Dynamic Gothic Storm (Lightning Bolts + Drifting Fog)
    this.buildGuardBallista(ballistaBaseGlb, ballistaTurretGlb);
    this.buildStormEffects();

    // 4. Faithful Raven Companion
    if (ravenGlb) {
      ravenGlb.scale.setScalar(0.42);
      ravenGlb.position.copy(this.ravenPerch);
      ravenGlb.rotation.y = Math.PI * 0.25;
      this.scene.add(ravenGlb);
      this.ravenRoot = ravenGlb;
    }

    // 5. Realistic Medieval Town Guards (sentinel beside Tower pier + two multiball ramp chasers)
    if (guardGlb) {
      const sentinel = guardGlb.clone(true);
      sentinel.scale.setScalar(0.58);
      sentinel.position.set(1.38, 0, -7.85);
      sentinel.rotation.y = Math.PI - 0.32;
      this.scene.add(sentinel);

      for (let i = 0; i < 2; i++) {
        const chaser = guardGlb.clone(true);
        chaser.scale.setScalar(0.52);
        chaser.position.set(i === 0 ? -3.2 : 2.5, 0, -7.85);
        chaser.rotation.y = Math.PI;
        this.scene.add(chaser);
        this.chaseGuards.push({
          obj: chaser,
          ramp: this.ramps[i === 0 ? 0 : 2],
          offset: i * 0.5,
        });
      }
    }

    // 6. Realistic Patrolling Sighisoara Townsfolk Hazards (authentic human proportions & muted attire)
    for (const h of TABLE_LAYOUT.townsfolkHazards) {
      const root = new THREE.Group();
      const startX = (h.minX + h.maxX) * 0.5;
      root.position.set(startX, 0, h.z);

      const ringMat = new THREE.MeshStandardMaterial({
        color: '#d94d34',
        emissive: '#c8341c',
        emissiveIntensity: 0.95,
        roughness: 0.35,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.36, 20), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.024;
      root.add(ring);

      const figurePivot = new THREE.Group();
      const srcGlb =
        h.weapon === 'torch'
          ? townsfolkTorchGlb ?? guardGlb
          : townsfolkPitchforkGlb ?? guardGlb;
      if (srcGlb) {
        const fig = srcGlb.clone(true);
        fig.scale.setScalar(0.56);
        // Blender +Y maps to -Z in glTF, so rotate PI to face toward the player (+Z)
        fig.rotation.y = Math.PI;
        figurePivot.add(fig);
      }

      let flameMesh: THREE.Mesh | null = null;
      if (h.weapon === 'torch') {
        const flameMat = new THREE.MeshStandardMaterial({
          color: '#ffd25a',
          emissive: '#ff6a18',
          emissiveIntensity: 2.5,
          roughness: 0.2,
        });
        flameMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 1), flameMat);
        // Positioned right above the iron torch basket after scale 0.56 & rotY PI
        flameMesh.position.set(-0.215, 1.07, 0.22);
        figurePivot.add(flameMesh);
      }

      root.add(figurePivot);
      this.scene.add(root);
      this.townsfolkVisuals.push({ root, figurePivot, ringMat, flameMesh });
    }
  }

  private buildSighisoaraEnvironment(
    sky360Tex: THREE.Texture,
    modernPanoramaTex: THREE.Texture,
    stoneTex: THREE.Texture,
    woodTex: THREE.Texture
  ): void {
    // 1. Full 360-degree Seamless Sighisoara / Carpathian Sky Dome (VR & full-orbit ready!)
    sky360Tex.wrapS = THREE.RepeatWrapping;
    sky360Tex.wrapT = THREE.ClampToEdgeWrapping;
    sky360Tex.repeat.set(2, 1);
    const skyMat = new THREE.MeshBasicMaterial({
      map: sky360Tex,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(155, 48, 32), skyMat);
    skyDome.position.set(0, 6, 0);
    this.scene.add(skyDome);

    // 1b. Modern-day Transylvania / Sighisoara 360° Panorama Dome (fades in during Bram Stoker's Library Wizard Mode)
    modernPanoramaTex.wrapS = THREE.RepeatWrapping;
    modernPanoramaTex.wrapT = THREE.ClampToEdgeWrapping;
    modernPanoramaTex.repeat.set(2, 1);
    this.modernSkyMat = new THREE.MeshBasicMaterial({
      map: modernPanoramaTex,
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.0,
      fog: false,
      depthWrite: false,
    });
    const modernDome = new THREE.Mesh(new THREE.SphereGeometry(151, 48, 32), this.modernSkyMat);
    modernDome.position.set(0, 8, 0);
    modernDome.rotation.y = Math.PI * 0.15;
    this.scene.add(modernDome);

    // 2. Full 360-degree 3D Sculpted Carpathian Valley & Surrounding Rolling Hills
    const radialSegs = 16;
    const angularSegs = 64;
    const innerR = 14.5;
    const outerR = 148;
    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];

    const colValley = new THREE.Color('#2d3b2b');
    const colForest = new THREE.Color('#3d4e34');
    const colMeadow = new THREE.Color('#6a6d45');
    const colRidge = new THREE.Color('#4a545e');
    const tmpCol = new THREE.Color();

    for (let r = 0; r <= radialSegs; r++) {
      const fr = r / radialSegs;
      const rad = innerR + (outerR - innerR) * Math.pow(fr, 1.35);
      for (let a = 0; a <= angularSegs; a++) {
        const theta = (a / angularSegs) * Math.PI * 2;
        const x = Math.cos(theta) * rad;
        const z = Math.sin(theta) * rad;

        // Gentle valley basin below the stone bastion terrace, blending into the 360° Carpathian panorama
        const hillWave =
          Math.sin(theta * 3.0 + 0.4) * 3.6 +
          Math.cos(theta * 5.0 - 1.1) * 2.2 +
          Math.sin(theta * 9.0 + fr * 4.5) * 1.1;
        const baseY = -16.5 - Math.sin(fr * Math.PI) * 4.5 + Math.pow(fr, 1.85) * 18.0;
        const y = baseY + hillWave * Math.min(1.0, fr * 1.6);

        positions.push(x, y, z);

        if (fr < 0.25) {
          tmpCol.copy(colValley).lerp(colMeadow, fr / 0.25);
        } else if (fr < 0.68) {
          tmpCol.copy(colMeadow).lerp(colForest, (fr - 0.25) / 0.43);
        } else {
          tmpCol.copy(colForest).lerp(colRidge, (fr - 0.68) / 0.32);
        }
        colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
      }
    }

    const ringStride = angularSegs + 1;
    for (let r = 0; r < radialSegs; r++) {
      for (let a = 0; a < angularSegs; a++) {
        const i0 = r * ringStride + a;
        const i1 = i0 + 1;
        const i2 = (r + 1) * ringStride + a;
        const i3 = i2 + 1;
        indices.push(i0, i2, i1, i1, i2, i3);
      }
    }

    const terrainGeo = new THREE.BufferGeometry();
    terrainGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    terrainGeo.setIndex(indices);
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.02,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    this.scene.add(terrainMesh);

    // 3. Medieval Stone Citadel Bastion Terrace & Cabinet Legs grounding the pinball table in 360°
    const terraceStoneMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: '#bfb09b',
      roughness: 0.88,
      metalness: 0.04,
    });
    const legWoodMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      color: '#5a3c26',
      roughness: 0.68,
      metalness: 0.12,
    });

    const terrace = new THREE.Mesh(new THREE.CylinderGeometry(16.5, 18.2, 4.2, 24), terraceStoneMat);
    terrace.position.set(0.05, -12.6, 0);
    terrace.receiveShadow = true;
    this.scene.add(terrace);

    // Low crenelated stone parapet ring around the bastion terrace
    const parapet = new THREE.Mesh(new THREE.TorusGeometry(16.0, 0.55, 8, 28), terraceStoneMat);
    parapet.rotation.x = Math.PI / 2;
    parapet.position.set(0.05, -10.3, 0);
    this.scene.add(parapet);

    // 4 sturdy medieval timber-and-iron pinball cabinet legs down to the stone terrace
    for (const [lx, lz] of [
      [-5.3, -8.8],
      [5.4, -8.8],
      [-5.3, 8.8],
      [5.4, 8.8],
    ]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.56, 9.6, 0.56), legWoodMat);
      leg.position.set(lx, -5.75, lz);
      leg.castShadow = true;
      leg.receiveShadow = true;
      this.scene.add(leg);
    }
  }

  private buildTownSquareAndTraps(
    stoneTex: THREE.Texture,
    _woodTex: THREE.Texture,
    wellGlb: THREE.Group | null,
    pilloryGlb: THREE.Group | null,
    lanternGlb: THREE.Group | null,
    barrelsGlb: THREE.Group | null
  ): void {
    const ironMat = new THREE.MeshStandardMaterial({
      color: '#2c3036',
      roughness: 0.42,
      metalness: 0.84,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#d9aa4b',
      roughness: 0.28,
      metalness: 0.86,
    });
    const plazaStoneMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: '#d8c4a4',
      roughness: 0.84,
      metalness: 0.04,
    });

    // 1. Inlaid Medieval Town Square Cobblestone Plaza Mosaic Ring (framed around aligned compass rose)
    const plazaOuter = new THREE.Mesh(new THREE.RingGeometry(1.84, 2.04, 40), plazaStoneMat);
    plazaOuter.rotation.x = -Math.PI / 2;
    plazaOuter.position.set(-0.40, 0.012, 0.72);
    plazaOuter.receiveShadow = true;
    this.scene.add(plazaOuter);

    const plazaBrass = new THREE.Mesh(new THREE.RingGeometry(1.78, 1.85, 40), brassMat);
    plazaBrass.rotation.x = -Math.PI / 2;
    plazaBrass.position.set(-0.40, 0.016, 0.72);
    this.scene.add(plazaBrass);

    // Sleek brass cardinal compass ticks around the outer plaza rim (leaving the painted heraldry unobstructed)
    for (let k = 0; k < 8; k++) {
      const ang = (k / 8) * Math.PI * 2;
      const tick = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.24), brassMat);
      tick.rotation.x = -Math.PI / 2;
      tick.rotation.z = -ang;
      tick.position.set(-0.40 + Math.sin(ang) * 1.94, 0.017, 0.72 + Math.cos(ang) * 1.94);
      this.scene.add(tick);
    }

    // 2. Medieval Stone Wishing Well Bumper (left-center of Town Square)
    const wellPos = TABLE_LAYOUT.townWell;
    if (wellGlb) {
      const well = wellGlb.clone(true);
      well.scale.setScalar(0.56);
      well.position.set(wellPos.x, 0, wellPos.z);
      well.rotation.y = 0.35;
      this.scene.add(well);
      this.wellRoot = well;
    }
    this.wellRingMat = new THREE.MeshStandardMaterial({
      color: '#5ec8f2',
      emissive: '#3498db',
      emissiveIntensity: 1.0,
      roughness: 0.3,
    });
    const wellRing = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.44, 24), this.wellRingMat);
    wellRing.rotation.x = -Math.PI / 2;
    wellRing.position.set(wellPos.x, 0.022, wellPos.z);
    this.scene.add(wellRing);

    // 3. Medieval Pillory / Stocks Trap (right-center of Town Square)
    const pilPos = TABLE_LAYOUT.pilloryTrap;
    if (pilloryGlb) {
      const pillory = pilloryGlb.clone(true);
      pillory.scale.setScalar(0.60);
      pillory.position.set(pilPos.x, 0, pilPos.z);
      pillory.rotation.y = -0.35;
      this.scene.add(pillory);
      this.pilloryRoot = pillory;
    }
    this.pilloryRingMat = new THREE.MeshStandardMaterial({
      color: '#f2a438',
      emissive: '#e07218',
      emissiveIntensity: 1.05,
      roughness: 0.3,
    });
    const pilRing = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.48, 24), this.pilloryRingMat);
    pilRing.rotation.x = -Math.PI / 2;
    pilRing.position.set(pilPos.x, 0.022, pilPos.z);
    this.scene.add(pilRing);

    // 4. Iron Jaw Snare Trap (lower-left cobblestone square)
    const snPos = TABLE_LAYOUT.snareTrap;
    const snareGroup = new THREE.Group();
    snareGroup.position.set(snPos.x, 0, snPos.z);

    const grate = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.03, 16), ironMat);
    grate.position.y = 0.015;
    snareGroup.add(grate);

    this.snareRingMat = new THREE.MeshStandardMaterial({
      color: '#ff6038',
      emissive: '#ff3b1f',
      emissiveIntensity: 1.25,
      roughness: 0.3,
    });
    const snRing = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.46, 20), this.snareRingMat);
    snRing.rotation.x = -Math.PI / 2;
    snRing.position.y = 0.022;
    snareGroup.add(snRing);

    // Twin hinged iron snare jaws
    const jawGeo = new THREE.TorusGeometry(0.28, 0.035, 6, 12, Math.PI);
    this.snareLeftJaw = new THREE.Mesh(jawGeo, ironMat);
    this.snareLeftJaw.position.set(0, 0.05, 0);
    this.snareLeftJaw.rotation.x = Math.PI / 2;
    this.snareLeftJaw.rotation.z = 0.15;
    snareGroup.add(this.snareLeftJaw);

    this.snareRightJaw = new THREE.Mesh(jawGeo, ironMat);
    this.snareRightJaw.position.set(0, 0.05, 0);
    this.snareRightJaw.rotation.x = -Math.PI / 2;
    this.snareRightJaw.rotation.z = -0.15;
    snareGroup.add(this.snareRightJaw);
    this.scene.add(snareGroup);

    // 5. Left & Right Far Outlane Ball Save Kickbacks (disappear after use until re-engaged by spelling words)
    const kbPos = TABLE_LAYOUT.kickbackTrap;
    const kbPosR = TABLE_LAYOUT.kickbackTrapRight;
    this.kickbackMat = new THREE.MeshStandardMaterial({
      color: '#42d97b',
      emissive: '#28c45e',
      emissiveIntensity: 1.35,
      roughness: 0.28,
      metalness: 0.3,
    });
    this.kickbackPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.62), this.kickbackMat);
    this.kickbackPlate.position.set(kbPos.x, 0.025, kbPos.z);
    this.scene.add(this.kickbackPlate);

    this.kickbackFrame = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.02, 0.70), ironMat);
    this.kickbackFrame.position.set(kbPos.x, 0.012, kbPos.z);
    this.scene.add(this.kickbackFrame);

    this.kickbackPlateRight = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.62), this.kickbackMat);
    this.kickbackPlateRight.position.set(kbPosR.x, 0.025, kbPosR.z);
    this.kickbackPlateRight.visible = false;
    this.scene.add(this.kickbackPlateRight);

    this.kickbackFrameRight = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.02, 0.70), ironMat);
    this.kickbackFrameRight.position.set(kbPosR.x, 0.012, kbPosR.z);
    this.kickbackFrameRight.visible = false;
    this.scene.add(this.kickbackFrameRight);

    // Helper for crisp heraldic spinner sign plates (glyph-only, no text clutter)
    const makeSpinnerPlateTex = (bgHex: string, borderHex: string, glyph: string) => {
      const c = document.createElement('canvas');
      c.width = 192;
      c.height = 144;
      const g = c.getContext('2d')!;
      g.fillStyle = bgHex;
      g.fillRect(0, 0, 192, 144);
      g.strokeStyle = borderHex;
      g.lineWidth = 10;
      g.strokeRect(8, 8, 176, 128);
      g.fillStyle = '#fff3d2';
      g.font = 'bold 74px MedievalSharp, Georgia, serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(glyph, 96, 74);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      this.loadedTextures.push(t);
      return t;
    };

    // 6. Wrought-Iron Royal Seal Spinner Gate on left-mid approach
    const spPos = TABLE_LAYOUT.spinnerGate;
    const spGroup = new THREE.Group();
    spGroup.position.set(spPos.x, 0, spPos.z);
    for (const sx of [-0.30, 0.30]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.74, 8), ironMat);
      post.position.set(sx, 0.37, 0);
      spGroup.add(post);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), brassMat);
      finial.position.set(sx, 0.74, 0);
      spGroup.add(finial);
    }
    const crossBar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.66, 8), brassMat);
    crossBar.rotation.z = Math.PI / 2;
    crossBar.position.set(0, 0.68, 0);
    spGroup.add(crossBar);

    this.spinnerPivot = new THREE.Group();
    this.spinnerPivot.position.set(0, 0.68, 0);
    const leftSpinTex = makeSpinnerPlateTex('#2b1812', '#f5c556', '✦');
    this.spinnerGlowMat = new THREE.MeshStandardMaterial({
      map: leftSpinTex,
      emissiveMap: leftSpinTex,
      color: '#ffe29c',
      emissive: '#e09824',
      emissiveIntensity: 0.95,
      roughness: 0.28,
      metalness: 0.45,
    });
    const signPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.04), this.spinnerGlowMat);
    signPlate.position.set(0, -0.24, 0);
    signPlate.castShadow = true;
    this.spinnerPivot.add(signPlate);
    spGroup.add(this.spinnerPivot);

    // Bright floor target arrow directly beneath the Royal Seal Spinner
    const leftSpinArrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.20, 0.38, 3),
      new THREE.MeshStandardMaterial({
        color: '#ffd25a',
        emissive: '#f0a224',
        emissiveIntensity: 1.5,
        roughness: 0.25,
      })
    );
    leftSpinArrow.rotation.x = -Math.PI / 2;
    leftSpinArrow.position.set(0, 0.025, 0.14);
    spGroup.add(leftSpinArrow);
    this.scene.add(spGroup);

    // 6b. Right-Side Wrought-Iron Gargoyle Spinner Gate (above upper flipper / right ramp approach)
    const rspPos = TABLE_LAYOUT.rightSpinnerGate;
    const rspGroup = new THREE.Group();
    rspGroup.position.set(rspPos.x, 0, rspPos.z);
    for (const sx of [-0.28, 0.28]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.74, 8), ironMat);
      post.position.set(sx, 0.37, 0);
      rspGroup.add(post);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), brassMat);
      finial.position.set(sx, 0.74, 0);
      rspGroup.add(finial);
    }
    const rCrossBar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.62, 8), brassMat);
    rCrossBar.rotation.z = Math.PI / 2;
    rCrossBar.position.set(0, 0.68, 0);
    rspGroup.add(rCrossBar);

    this.rightSpinnerPivot = new THREE.Group();
    this.rightSpinnerPivot.position.set(0, 0.68, 0);
    const rightSpinTex = makeSpinnerPlateTex('#2c1214', '#ff7854', '❖');
    this.rightSpinnerGlowMat = new THREE.MeshStandardMaterial({
      map: rightSpinTex,
      emissiveMap: rightSpinTex,
      color: '#ffb08e',
      emissive: '#e04824',
      emissiveIntensity: 0.95,
      roughness: 0.28,
      metalness: 0.45,
    });
    const rSignPlate = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.36, 0.04), this.rightSpinnerGlowMat);
    rSignPlate.position.set(0, -0.24, 0);
    rSignPlate.castShadow = true;
    this.rightSpinnerPivot.add(rSignPlate);
    rspGroup.add(this.rightSpinnerPivot);

    const rightSpinArrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.20, 0.38, 3),
      new THREE.MeshStandardMaterial({
        color: '#ff8a5c',
        emissive: '#ff4e28',
        emissiveIntensity: 1.5,
        roughness: 0.25,
      })
    );
    rightSpinArrow.rotation.x = -Math.PI / 2;
    rightSpinArrow.position.set(0, 0.025, 0.14);
    rspGroup.add(rightSpinArrow);
    this.scene.add(rspGroup);

    // 6c. 3 Upper Arch Skill Shot & Bonus-X Rollover Lanes with unmistakable pulsing accent lighting
    this.upperRolloverMats = [];
    this.skillShotRingMats = [];
    this.skillShotPulseMeshes = [];
    this.skillShotBeamMeshes = [];
    this.skillShotMarkerMeshes = [];
    this.upperRolloverFlash = TABLE_LAYOUT.upperRollovers.map(() => 0);
    this.upperRolloverLit = TABLE_LAYOUT.upperRollovers.map(() => false);

    // Soft vertical gradient texture for translucent Skill Shot spotlight cones
    const beamCanvas = document.createElement('canvas');
    beamCanvas.width = 64;
    beamCanvas.height = 128;
    const bctx = beamCanvas.getContext('2d')!;
    const bGrad = bctx.createLinearGradient(0, 0, 0, 128);
    bGrad.addColorStop(0.0, 'rgba(110, 255, 180, 0.0)');
    bGrad.addColorStop(0.35, 'rgba(90, 255, 165, 0.22)');
    bGrad.addColorStop(0.82, 'rgba(155, 255, 195, 0.58)');
    bGrad.addColorStop(1.0, 'rgba(255, 245, 180, 0.85)');
    bctx.fillStyle = bGrad;
    bctx.fillRect(0, 0, 64, 128);
    const beamTex = new THREE.CanvasTexture(beamCanvas);
    beamTex.colorSpace = THREE.SRGBColorSpace;
    this.loadedTextures.push(beamTex);

    // Crisp target star insert texture for upper rollover medallions
    const starCanvas = document.createElement('canvas');
    starCanvas.width = 128;
    starCanvas.height = 128;
    const sctx = starCanvas.getContext('2d')!;
    sctx.fillStyle = '#1b261e';
    sctx.fillRect(0, 0, 128, 128);
    sctx.strokeStyle = '#ffffff';
    sctx.lineWidth = 10;
    sctx.strokeRect(10, 10, 108, 108);
    sctx.fillStyle = '#ffffff';
    sctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const ang = (k / 8) * Math.PI * 2 - Math.PI / 2;
      const r = k % 2 === 0 ? 40 : 17;
      const sx = 64 + Math.cos(ang) * r;
      const sy = 64 + Math.sin(ang) * r;
      if (k === 0) sctx.moveTo(sx, sy);
      else sctx.lineTo(sx, sy);
    }
    sctx.closePath();
    sctx.fill();
    const starTex = new THREE.CanvasTexture(starCanvas);
    starTex.colorSpace = THREE.SRGBColorSpace;
    this.loadedTextures.push(starTex);

    for (const ur of TABLE_LAYOUT.upperRollovers) {
      const coreMat = new THREE.MeshStandardMaterial({
        map: starTex,
        emissiveMap: starTex,
        color: '#f6c453',
        emissive: '#e09b24',
        emissiveIntensity: 0.65,
        roughness: 0.24,
        metalness: 0.2,
      });
      this.upperRolloverMats.push(coreMat);

      const ringMat = new THREE.MeshStandardMaterial({
        color: '#4ef29c',
        emissive: '#2de07f',
        emissiveIntensity: 0.35,
        roughness: 0.22,
        metalness: 0.25,
      });
      this.skillShotRingMats.push(ringMat);

      // Flush enlarged star-diamond rollover insert on the cobblestone arch
      const diamond = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.028, 0.50), coreMat);
      diamond.rotation.y = Math.PI / 4;
      diamond.position.set(ur.x, 0.02, ur.z);
      this.scene.add(diamond);

      // Bold pulsing Skill Shot target beacon ring around the rollover
      const beaconRing = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.62, 28), ringMat);
      beaconRing.rotation.x = -Math.PI / 2;
      beaconRing.position.set(ur.x, 0.026, ur.z);
      this.scene.add(beaconRing);

      // Expanding additive shockwave pulse ring (opacity modulated, always visible to avoid shader recompile)
      const pulseMat = new THREE.MeshBasicMaterial({
        color: '#66ffb2',
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const pulseMesh = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.74, 28), pulseMat);
      pulseMesh.rotation.x = -Math.PI / 2;
      pulseMesh.position.set(ur.x, 0.032, ur.z);
      this.scene.add(pulseMesh);
      this.skillShotPulseMeshes.push({ mesh: pulseMesh, mat: pulseMat });

      // Translucent vertical glowing spotlight cone rising above active Skill Shot target
      const beamMat = new THREE.MeshBasicMaterial({
        map: beamTex,
        color: '#7dffbe',
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const beamMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.72, 0.44, 1.85, 24, 1, true),
        beamMat
      );
      beamMesh.position.set(ur.x, 0.94, ur.z);
      this.scene.add(beamMesh);
      this.skillShotBeamMeshes.push({ mesh: beamMesh, mat: beamMat });

      // Bobbing luminous downward-pointing emerald-gold target chevron hovering above active lane
      const markerMat = new THREE.MeshStandardMaterial({
        color: '#96ffc8',
        emissive: '#36ff95',
        emissiveIntensity: 0.0,
        transparent: true,
        opacity: 0.0,
        roughness: 0.2,
        metalness: 0.2,
      });
      const markerMesh = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.48, 4), markerMat);
      markerMesh.rotation.x = Math.PI; // point downward at the target
      const baseY = 1.48;
      markerMesh.position.set(ur.x, baseY, ur.z);
      this.scene.add(markerMesh);
      this.skillShotMarkerMeshes.push({ mesh: markerMesh, mat: markerMat, baseY });

      // Brass rollover trigger wire
      const wire = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.032, 0.044), brassMat);
      wire.position.set(ur.x, 0.036, ur.z);
      this.scene.add(wire);
    }

    // 7. Four Wrought-Iron Sighisoara Street Lantern Posts (tucked cleanly at non-blocking edges)
    if (lanternGlb) {
      const lanternSpots: Array<[number, number]> = [
        [-3.30, 3.35],
        [2.50, 3.35],
        [-3.95, -3.55],
        [3.12, -3.55],
      ];
      for (const [lx, lz] of lanternSpots) {
        const lan = lanternGlb.clone(true);
        lan.scale.setScalar(0.52);
        lan.position.set(lx, 0, lz);
        this.scene.add(lan);
      }
    }

    // 8. Rustic Market Barrels & Crates tucked against the stone retaining walls (zero lane blocking)
    if (barrelsGlb) {
      const barrelSpots: Array<[number, number, number]> = [
        [-4.22, 3.22, 0.3],
        [3.38, 3.22, -0.5],
        [-4.22, -3.25, 1.1],
      ];
      for (const [bx, bz, rot] of barrelSpots) {
        const br = barrelsGlb.clone(true);
        br.scale.setScalar(0.62);
        br.position.set(bx, 0, bz);
        br.rotation.y = rot;
        this.scene.add(br);
      }
    }

    // 9. Moldavian Alliance 3-Hit Target (Multiball: Return 1476) — high-contrast heraldic crest & gem bezel
    const maPos = TABLE_LAYOUT.moldavianTarget;
    const maGroup = new THREE.Group();
    maGroup.position.set(maPos.x, 0, maPos.z);

    const maCanvas = document.createElement('canvas');
    maCanvas.width = 256;
    maCanvas.height = 192;
    const mactx = maCanvas.getContext('2d')!;
    mactx.fillStyle = '#361012';
    mactx.fillRect(0, 0, 256, 192);
    mactx.strokeStyle = '#ffd25a';
    mactx.lineWidth = 14;
    mactx.strokeRect(8, 8, 240, 176);
    mactx.fillStyle = '#ff5c38';
    mactx.beginPath();
    mactx.moveTo(128, 28);
    mactx.lineTo(192, 64);
    mactx.lineTo(176, 146);
    mactx.lineTo(128, 168);
    mactx.lineTo(80, 146);
    mactx.lineTo(64, 64);
    mactx.closePath();
    mactx.fill();
    mactx.strokeStyle = '#fff0b8';
    mactx.lineWidth = 5;
    mactx.stroke();
    mactx.fillStyle = '#fff6d6';
    mactx.font = 'bold 58px MedievalSharp, Georgia, serif';
    mactx.textAlign = 'center';
    mactx.textBaseline = 'middle';
    mactx.fillText('3×', 128, 102);
    const maTex = new THREE.CanvasTexture(maCanvas);
    maTex.colorSpace = THREE.SRGBColorSpace;
    this.loadedTextures.push(maTex);

    this.moldavianPlateMat = new THREE.MeshStandardMaterial({
      map: maTex,
      emissiveMap: maTex,
      color: '#ffdda0',
      emissive: '#e86820',
      emissiveIntensity: 0.95,
      roughness: 0.26,
      metalness: 0.35,
    });
    const maBase = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.62, 0.16), ironMat);
    maBase.position.set(0, 0.31, 0);
    maBase.castShadow = true;
    maGroup.add(maBase);

    // Bright gold crown bar along top of target so it pops unmistakably from the overhead camera
    const maCrown = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, 0.08, 0.19),
      new THREE.MeshStandardMaterial({
        color: '#ffd25a',
        emissive: '#ff8a24',
        emissiveIntensity: 1.25,
        roughness: 0.24,
        metalness: 0.65,
      })
    );
    maCrown.position.set(0, 0.64, 0.01);
    maGroup.add(maCrown);

    const maShield = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.48, 0.06), this.moldavianPlateMat);
    maShield.position.set(0, 0.31, 0.08);
    maGroup.add(maShield);

    // Recessed dark obsidian floor bezel framing the 3 indicator gems
    const maGemBezel = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.018, 0.28), ironMat);
    maGemBezel.position.set(0, 0.012, 0.32);
    maGroup.add(maGemBezel);

    // 3 indicator gems across the floor in front of the Moldavian Alliance target
    this.moldavianGemMats = [];
    for (let g = 0; g < 3; g++) {
      const gemMat = new THREE.MeshStandardMaterial({
        color: '#6e4526',
        emissive: '#3b1d0a',
        emissiveIntensity: 0.45,
        roughness: 0.24,
        metalness: 0.4,
      });
      this.moldavianGemMats.push(gemMat);
      const gem = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.10, 0.036, 14), gemMat);
      gem.position.set((g - 1) * 0.23, 0.024, 0.32);
      maGroup.add(gem);
    }
    this.scene.add(maGroup);

    // 10. Center Whitby Abbey Scoop (Wizard Mode: Bram Stoker's Library 1890s)
    const waPos = TABLE_LAYOUT.whitbyScoop;
    const waGroup = new THREE.Group();
    waGroup.position.set(waPos.x, 0, waPos.z);

    // Dark obsidian outer collar for crisp separation against cobblestones
    const waCollar = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.54, 28), ironMat);
    waCollar.rotation.x = -Math.PI / 2;
    waCollar.position.y = 0.020;
    waGroup.add(waCollar);

    this.whitbyCoreMat = new THREE.MeshStandardMaterial({
      color: '#1e162a',
      emissive: '#4c2b7a',
      emissiveIntensity: 0.65,
      roughness: 0.28,
      metalness: 0.45,
    });
    const waDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.025, 24), this.whitbyCoreMat);
    waDisc.position.y = 0.016;
    waGroup.add(waDisc);

    this.whitbyRingMat = new THREE.MeshStandardMaterial({
      color: '#a982e0',
      emissive: '#7f4ae8',
      emissiveIntensity: 0.85,
      roughness: 0.25,
      metalness: 0.55,
    });
    const waRing = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.47, 28), this.whitbyRingMat);
    waRing.rotation.x = -Math.PI / 2;
    waRing.position.y = 0.024;
    waGroup.add(waRing);
    this.scene.add(waGroup);
  }

  private buildGuardBallista(
    baseGlb: THREE.Group | null,
    turretGlb: THREE.Group | null
  ): void {
    const gb = TABLE_LAYOUT.guardBallista;

    // 1. Stone side-tower bastion base mounted flush along the right wall bay
    if (baseGlb) {
      const base = baseGlb.clone(true);
      base.scale.setScalar(0.72);
      base.position.set(gb.mountX, 0, gb.z);
      this.scene.add(base);
    }

    // 2. Pulsing capture pocket ring inlaid on the cobblestones in front of the bastion
    this.ballistaCaptureRingMat = new THREE.MeshStandardMaterial({
      color: '#ffbe4a',
      emissive: '#ff7b1c',
      emissiveIntensity: 1.05,
      roughness: 0.25,
      metalness: 0.35,
    });
    const capRing = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.50, 24),
      this.ballistaCaptureRingMat
    );
    capRing.rotation.x = -Math.PI / 2;
    capRing.position.set(gb.x, 0.025, gb.z);
    this.scene.add(capRing);

    // 3. Articulated swivel turret pivot centered on the bastion's brass bearing axle
    this.ballistaTurretPivot = new THREE.Group();
    this.ballistaTurretPivot.position.set(gb.mountX, 0.34, gb.z);
    this.scene.add(this.ballistaTurretPivot);

    // Recoil child group kicks backward (+X) on fire
    this.ballistaRecoilGroup = new THREE.Group();
    this.ballistaTurretPivot.add(this.ballistaRecoilGroup);

    if (turretGlb) {
      const turret = turretGlb.clone(true);
      turret.scale.setScalar(0.76);
      this.ballistaRecoilGroup.add(turret);
    }

    // Muzzle flash glow sphere (always visible, opacity driven to avoid shader recompile)
    this.ballistaMuzzleFlashMat = new THREE.MeshBasicMaterial({
      color: '#ffe49e',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const muzzleFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 12, 10),
      this.ballistaMuzzleFlashMat
    );
    muzzleFlash.position.set(-0.62, 0.14, 0);
    this.ballistaRecoilGroup.add(muzzleFlash);

    // 4. Diegetic 3D Aiming Sight Line & Pulsing Ground Reticle (rotates with turret!)
    const sightCanvas = document.createElement('canvas');
    sightCanvas.width = 256;
    sightCanvas.height = 64;
    const sctx = sightCanvas.getContext('2d')!;
    sctx.clearRect(0, 0, 256, 64);
    const beamGrad = sctx.createLinearGradient(0, 0, 256, 0);
    beamGrad.addColorStop(0.0, 'rgba(255, 224, 120, 0.92)');
    beamGrad.addColorStop(0.55, 'rgba(255, 130, 48, 0.72)');
    beamGrad.addColorStop(1.0, 'rgba(255, 80, 40, 0.0)');
    sctx.fillStyle = beamGrad;
    // Dashed medieval arrow-track segments
    for (let d = 0; d < 8; d++) {
      const x0 = d * 32 + 4;
      sctx.fillRect(x0, 22, 19, 20);
    }
    const sightTex = new THREE.CanvasTexture(sightCanvas);
    sightTex.colorSpace = THREE.SRGBColorSpace;
    this.loadedTextures.push(sightTex);

    this.ballistaAimBeamMat = new THREE.MeshBasicMaterial({
      map: sightTex,
      color: '#ffd66b',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beamLen = 5.4;
    const aimBeam = new THREE.Mesh(
      new THREE.PlaneGeometry(beamLen, 0.24),
      this.ballistaAimBeamMat
    );
    aimBeam.rotation.x = -Math.PI / 2;
    // Plane lies along local -X from muzzle out across the playfield (just above cobbles)
    aimBeam.position.set(-0.55 - beamLen * 0.5, -0.29, 0);
    this.ballistaTurretPivot.add(aimBeam);

    // Pulsing target reticle at the focal point of the aim line
    this.ballistaReticleGroup = new THREE.Group();
    this.ballistaReticleGroup.position.set(-4.35, -0.285, 0);
    this.ballistaTurretPivot.add(this.ballistaReticleGroup);

    this.ballistaReticleRingMat = new THREE.MeshBasicMaterial({
      color: '#ffdf78',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const retRing = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.46, 24),
      this.ballistaReticleRingMat
    );
    retRing.rotation.x = -Math.PI / 2;
    this.ballistaReticleGroup.add(retRing);

    this.ballistaReticleCrossMat = new THREE.MeshBasicMaterial({
      color: '#ff6e3a',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (const rotZ of [0, Math.PI / 2]) {
      const bar = new THREE.Mesh(
        new THREE.PlaneGeometry(0.92, 0.075),
        this.ballistaReticleCrossMat
      );
      bar.rotation.x = -Math.PI / 2;
      bar.rotation.z = rotZ;
      bar.position.y = 0.005;
      this.ballistaReticleGroup.add(bar);
    }
  }

  private buildStormEffects(): void {
    // 1. Visible Jagged 3D Lightning Bolts in the Gothic Sky / Backglass Area
    const buildBoltBranch = (
      points: THREE.Vector3[],
      coreRadius: number,
      haloRadius: number,
      coreMat: THREE.MeshBasicMaterial,
      haloMat: THREE.MeshBasicMaterial,
      parent: THREE.Group
    ) => {
      for (let i = 0; i < points.length - 1; i++) {
        const a = points[i];
        const b = points[i + 1];
        const dir = new THREE.Vector3().subVectors(b, a);
        const len = dir.length();
        const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
        const q = new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          dir.clone().normalize()
        );
        const taper = 1.0 - (i / points.length) * 0.45;

        const core = new THREE.Mesh(
          new THREE.CylinderGeometry(coreRadius * taper, coreRadius * taper * 0.85, len + 0.04, 6),
          coreMat
        );
        core.position.copy(mid);
        core.quaternion.copy(q);
        parent.add(core);

        const halo = new THREE.Mesh(
          new THREE.CylinderGeometry(haloRadius * taper, haloRadius * taper * 0.85, len + 0.08, 6),
          haloMat
        );
        halo.position.copy(mid);
        halo.quaternion.copy(q);
        parent.add(halo);
      }
    };

    const boltConfigs = [
      {
        baseX: -6.7,
        z: -9.6,
        trunk: [
          new THREE.Vector3(0.0, 11.8, 0),
          new THREE.Vector3(0.65, 9.6, 0.2),
          new THREE.Vector3(-0.45, 7.6, -0.1),
          new THREE.Vector3(0.75, 5.5, 0.15),
          new THREE.Vector3(-0.25, 3.6, 0),
          new THREE.Vector3(0.45, 1.8, 0.1),
        ],
        branches: [
          [
            new THREE.Vector3(-0.45, 7.6, -0.1),
            new THREE.Vector3(-1.65, 6.1, 0.2),
            new THREE.Vector3(-2.35, 4.6, 0.1),
          ],
          [
            new THREE.Vector3(0.75, 5.5, 0.15),
            new THREE.Vector3(1.75, 4.1, -0.1),
            new THREE.Vector3(2.15, 2.8, 0.0),
          ],
        ],
      },
      {
        baseX: 0.05,
        z: -9.55,
        trunk: [
          new THREE.Vector3(0.0, 11.4, 0),
          new THREE.Vector3(-0.75, 9.5, 0.1),
          new THREE.Vector3(0.55, 7.8, -0.1),
          new THREE.Vector3(-0.45, 6.2, 0.1),
          new THREE.Vector3(0.35, 4.7, 0.0),
          new THREE.Vector3(-0.25, 3.4, 0.1),
        ],
        branches: [
          [
            new THREE.Vector3(0.55, 7.8, -0.1),
            new THREE.Vector3(1.85, 6.4, 0.1),
            new THREE.Vector3(2.55, 5.0, 0.15),
          ],
          [
            new THREE.Vector3(-0.45, 6.2, 0.1),
            new THREE.Vector3(-1.75, 4.9, -0.1),
          ],
        ],
      },
      {
        baseX: 6.8,
        z: -9.6,
        trunk: [
          new THREE.Vector3(0.0, 11.8, 0),
          new THREE.Vector3(-0.65, 9.6, 0.1),
          new THREE.Vector3(0.50, 7.6, -0.15),
          new THREE.Vector3(-0.70, 5.5, 0.1),
          new THREE.Vector3(0.30, 3.6, 0),
          new THREE.Vector3(-0.40, 1.8, 0.1),
        ],
        branches: [
          [
            new THREE.Vector3(-0.70, 5.5, 0.1),
            new THREE.Vector3(-1.85, 4.1, 0.2),
            new THREE.Vector3(-2.35, 2.8, 0.1),
          ],
          [
            new THREE.Vector3(0.50, 7.6, -0.15),
            new THREE.Vector3(1.65, 6.1, 0.1),
          ],
        ],
      },
    ];

    this.lightningBolts = [];
    for (const cfg of boltConfigs) {
      const group = new THREE.Group();
      group.position.set(cfg.baseX, 0, cfg.z);

      const coreMat = new THREE.MeshBasicMaterial({
        color: '#f2fbff',
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const haloMat = new THREE.MeshBasicMaterial({
        color: '#6ec4ff',
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      buildBoltBranch(cfg.trunk, 0.095, 0.28, coreMat, haloMat, group);
      for (const br of cfg.branches) {
        buildBoltBranch(br, 0.055, 0.17, coreMat, haloMat, group);
      }
      this.scene.add(group);
      this.lightningBolts.push({
        group,
        coreMat,
        haloMat,
        baseX: cfg.baseX,
        active: false,
      });
    }

    // Sheet-lightning sky glow backdrop behind the Clock Tower & Backglass
    const flashCanvas = document.createElement('canvas');
    flashCanvas.width = 256;
    flashCanvas.height = 128;
    const fctx = flashCanvas.getContext('2d')!;
    const fGrad = fctx.createRadialGradient(128, 54, 12, 128, 64, 126);
    fGrad.addColorStop(0.0, 'rgba(220, 242, 255, 0.92)');
    fGrad.addColorStop(0.45, 'rgba(130, 186, 255, 0.45)');
    fGrad.addColorStop(1.0, 'rgba(70, 110, 190, 0.0)');
    fctx.fillStyle = fGrad;
    fctx.fillRect(0, 0, 256, 128);
    const flashTex = new THREE.CanvasTexture(flashCanvas);
    flashTex.colorSpace = THREE.SRGBColorSpace;
    this.loadedTextures.push(flashTex);

    this.skyFlashMat = new THREE.MeshBasicMaterial({
      map: flashTex,
      color: '#cce8ff',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const skyFlashPlane = new THREE.Mesh(new THREE.PlaneGeometry(26, 12), this.skyFlashMat);
    skyFlashPlane.position.set(0.05, 7.6, -11.6);
    this.scene.add(skyFlashPlane);

    // 2. Atmospheric Drifting Gothic Fog Wisps over Playfield Edges & Backdrop
    const fogCanvas = document.createElement('canvas');
    fogCanvas.width = 256;
    fogCanvas.height = 256;
    const mctx = fogCanvas.getContext('2d')!;
    mctx.clearRect(0, 0, 256, 256);
    // Layered soft puffs for organic billowing mist with zero hard edges
    const puffs: Array<[number, number, number, number]> = [
      [128, 128, 116, 0.34],
      [92, 114, 78, 0.28],
      [164, 134, 82, 0.26],
      [124, 158, 70, 0.22],
      [140, 96, 66, 0.20],
    ];
    for (const [px, py, rad, alpha] of puffs) {
      const g = mctx.createRadialGradient(px, py, rad * 0.08, px, py, rad);
      g.addColorStop(0.0, `rgba(218, 228, 244, ${alpha})`);
      g.addColorStop(0.55, `rgba(176, 194, 222, ${alpha * 0.45})`);
      g.addColorStop(1.0, 'rgba(150, 170, 200, 0.0)');
      mctx.fillStyle = g;
      mctx.fillRect(0, 0, 256, 256);
    }
    const fogTex = new THREE.CanvasTexture(fogCanvas);
    fogTex.colorSpace = THREE.SRGBColorSpace;
    this.loadedTextures.push(fogTex);

    this.fogWisps = [];
    const wispSpecs: Array<{
      x: number;
      y: number;
      z: number;
      w: number;
      h: number;
      sx: number;
      sz: number;
      op: number;
      backdrop: boolean;
    }> = [
      // Subtle low-lying playfield mist drifting across upper tower, caves & lower cobbles
      { x: -2.6, y: 0.24, z: -6.4, w: 5.2, h: 3.4, sx: 0.32, sz: 0.08, op: 0.11, backdrop: false },
      { x: 1.8, y: 0.28, z: -5.2, w: 4.8, h: 3.2, sx: -0.26, sz: 0.10, op: 0.10, backdrop: false },
      { x: -3.2, y: 0.22, z: -1.4, w: 4.4, h: 3.4, sx: 0.22, sz: 0.06, op: 0.09, backdrop: false },
      { x: 2.2, y: 0.22, z: 0.4, w: 4.6, h: 3.2, sx: -0.24, sz: 0.08, op: 0.09, backdrop: false },
      { x: -1.8, y: 0.20, z: 3.6, w: 5.0, h: 3.0, sx: 0.28, sz: 0.05, op: 0.08, backdrop: false },
      { x: 1.4, y: 0.20, z: 5.2, w: 4.8, h: 2.8, sx: -0.22, sz: 0.05, op: 0.08, backdrop: false },
      // Richer atmospheric backdrop fog banks drifting behind the Clock Tower & castle parapet
      { x: -6.5, y: 2.4, z: -9.4, w: 9.5, h: 5.2, sx: 0.42, sz: 0.0, op: 0.22, backdrop: true },
      { x: 0.2, y: 3.1, z: -9.8, w: 11.0, h: 5.6, sx: -0.35, sz: 0.0, op: 0.24, backdrop: true },
      { x: 6.8, y: 2.6, z: -9.5, w: 9.5, h: 5.2, sx: 0.38, sz: 0.0, op: 0.22, backdrop: true },
      { x: -4.2, y: 4.8, z: -12.2, w: 13.0, h: 6.4, sx: 0.55, sz: 0.0, op: 0.20, backdrop: true },
      { x: 4.5, y: 5.0, z: -12.4, w: 13.0, h: 6.4, sx: -0.48, sz: 0.0, op: 0.20, backdrop: true },
      { x: -7.8, y: 1.1, z: -2.5, w: 6.8, h: 4.4, sx: 0.28, sz: 0.14, op: 0.18, backdrop: true },
      { x: 7.8, y: 1.1, z: -2.0, w: 6.8, h: 4.4, sx: -0.28, sz: 0.14, op: 0.18, backdrop: true },
    ];

    for (let i = 0; i < wispSpecs.length; i++) {
      const sp = wispSpecs[i];
      const mat = new THREE.MeshBasicMaterial({
        map: fogTex,
        color: sp.backdrop ? '#bccae0' : '#c8d6ea',
        transparent: true,
        opacity: sp.op,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sp.w, sp.h), mat);
      if (!sp.backdrop) {
        mesh.rotation.x = -Math.PI / 2;
      }
      mesh.position.set(sp.x, sp.y, sp.z);
      this.scene.add(mesh);
      this.fogWisps.push({
        mesh,
        mat,
        baseX: sp.x,
        baseY: sp.y,
        baseZ: sp.z,
        speedX: sp.sx,
        speedZ: sp.sz,
        phase: i * 1.17,
        baseOpacity: sp.op,
        isBackdrop: sp.backdrop,
      });
    }

    this.buildLowerPlayfieldSpectralFog();
  }

  private buildLowerPlayfieldSpectralFog(): void {
    this.spectralFogMats = [];

    const vertShader = /* glsl */ `
      uniform float uTime;
      uniform float uBillow;
      uniform float uLayerSign;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        vec3 pos = position;
        // Subtle vertical rolling wave that swells smoothly when lightning flashes
        float waveA = sin(pos.x * 0.95 + uTime * (0.95 * uLayerSign) + pos.y * 0.55);
        float waveB = cos(pos.y * 1.15 - uTime * (0.72 * uLayerSign) - pos.x * 0.45);
        float edgeMask = smoothstep(0.0, 0.18, uv.x) * smoothstep(1.0, 0.82, uv.x)
                       * smoothstep(0.0, 0.22, uv.y) * smoothstep(1.0, 0.84, uv.y);
        // Plane is rotated -PI/2 on X, so local +Z is world +Y
        pos.z += (waveA * 0.5 + waveB * 0.5 + 0.35) * uBillow * edgeMask;
        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `;

    const fragShader = /* glsl */ `
      uniform float uTime;
      uniform float uLightning;
      uniform float uStorm;
      uniform float uBaseOpacity;
      uniform float uLayerSign;
      uniform vec3 uBaseColor;
      uniform vec3 uFlashColor;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.53);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.52;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += amp * noise(p);
          p = rot * p * 2.04 + vec2(1.7, 9.2);
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        float speed = 0.24 + uStorm * 0.16 + uLightning * 0.18;
        vec2 p = vUv * vec2(3.6, 3.1);
        vec2 drift1 = vec2(uTime * speed * uLayerSign, -uTime * speed * 0.35);
        vec2 drift2 = vec2(-uTime * speed * 0.65 * uLayerSign, uTime * speed * 0.42);

        // Domain-warped fBM for curling, rolling spectral mist tendrils
        float warp = fbm(p + drift2);
        float mist = fbm(p + drift1 + vec2(warp * 1.15, -warp * 0.85));
        float tendrils = smoothstep(0.28, 0.82, mist);
        float ridges = smoothstep(0.52, 0.90, mist);

        // Soft feathered playfield border mask
        float borderX = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
        float borderZ = smoothstep(0.0, 0.24, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
        float borderMask = borderX * borderZ;

        // Keep center flipper swing zone gently clearer so ball & flippers stay 100% crisp
        vec2 flipperCenter = vec2(-0.40, 6.75);
        float dFlip = length((vWorldPos.xz - flipperCenter) * vec2(0.45, 0.72));
        float flipperClarity = mix(0.56, 1.0, smoothstep(0.35, 1.35, dFlip));

        // Emphasize outlanes, slingshots & lower town square edges
        float laneAccent = 0.82 + 0.32 * abs(vUv.x - 0.5) * 2.0;

        float flash = clamp(uLightning, 0.0, 1.45);
        vec3 col = mix(uBaseColor, uFlashColor, clamp(flash * 0.82, 0.0, 1.0));
        // Electric ridge glow when lightning illuminates the rolling fog
        col += uFlashColor * ridges * (0.18 + flash * 1.15);

        float density = tendrils * borderMask * flipperClarity * laneAccent;
        float alpha = density * (uBaseOpacity + uStorm * 0.08 + flash * 0.26);
        alpha = clamp(alpha, 0.0, 0.52);

        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `;

    const layerConfigs = [
      {
        y: 0.048,
        segX: 24,
        segY: 20,
        baseOpacity: 0.20,
        layerSign: 1.0,
        baseColor: new THREE.Color('#7ca8c4'),
        flashColor: new THREE.Color('#d2f0ff'),
      },
      {
        y: 0.088,
        segX: 16,
        segY: 14,
        baseOpacity: 0.13,
        layerSign: -0.78,
        baseColor: new THREE.Color('#92c2d8'),
        flashColor: new THREE.Color('#e4f6ff'),
      },
    ];

    for (const cfg of layerConfigs) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: vertShader,
        fragmentShader: fragShader,
        uniforms: {
          uTime: { value: 0 },
          uLightning: { value: 0 },
          uStorm: { value: 0.14 },
          uBillow: { value: 0.025 },
          uBaseOpacity: { value: cfg.baseOpacity },
          uLayerSign: { value: cfg.layerSign },
          uBaseColor: { value: cfg.baseColor },
          uFlashColor: { value: cfg.flashColor },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const geo = new THREE.PlaneGeometry(8.8, 7.6, cfg.segX, cfg.segY);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      // Covers lower town square (z=1.2) through flippers, inlanes/outlanes, and apron (z=8.8)
      mesh.position.set(-0.40, cfg.y, 5.0);
      mesh.renderOrder = 2;
      this.scene.add(mesh);
      this.spectralFogMats.push(mat);
    }
  }

  private createMitredRail(
    i0: [number, number],
    i1: [number, number],
    o0: [number, number],
    o1: [number, number],
    yBottom: number,
    yTop: number,
    mat: THREE.Material,
    uvRepeatLen: number
  ): THREE.Mesh {
    const geom = new THREE.BufferGeometry();
    const b0 = [i0[0], yBottom, i0[1]];
    const b1 = [i1[0], yBottom, i1[1]];
    const b2 = [o1[0], yBottom, o1[1]];
    const b3 = [o0[0], yBottom, o0[1]];
    const t0 = [i0[0], yTop, i0[1]];
    const t1 = [i1[0], yTop, i1[1]];
    const t2 = [o1[0], yTop, o1[1]];
    const t3 = [o0[0], yTop, o0[1]];

    const positions: number[] = [];
    const uvs: number[] = [];
    const pushQuad = (a: number[], b: number[], c: number[], d: number[], uLen: number, vLen: number) => {
      positions.push(...a, ...b, ...c, ...a, ...c, ...d);
      uvs.push(0, 0, uLen, 0, uLen, vLen, 0, 0, uLen, vLen, 0, vLen);
    };

    const h = yTop - yBottom;
    const thickness = Math.hypot(o0[0] - i0[0], o0[1] - i0[1]);
    pushQuad(t0, t1, t2, t3, uvRepeatLen, 0.36);
    pushQuad(b3, b2, b1, b0, uvRepeatLen, 0.36);
    pushQuad(b0, b1, t1, t0, uvRepeatLen, h * 0.35);
    pushQuad(b2, b3, t3, t2, uvRepeatLen, h * 0.35);
    pushQuad(b3, b0, t0, t3, thickness * 0.4, h * 0.35);
    pushQuad(b1, b2, t2, t1, thickness * 0.4, h * 0.35);

    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.computeVertexNormals();

    const mesh = new THREE.Mesh(geom, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  private createEtchedGlassTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 512, 1024);

    ctx.strokeStyle = 'rgba(255, 240, 200, 0.45)';
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, 484, 996);
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, 464, 976);

    const corners = [
      [42, 42],
      [470, 42],
      [42, 982],
      [470, 982],
    ];
    ctx.fillStyle = 'rgba(255, 232, 180, 0.55)';
    for (const [cx, cy] of corners) {
      ctx.save();
      ctx.translate(cx, cy);
      for (let i = 0; i < 8; i++) {
        ctx.rotate(Math.PI / 4);
        ctx.beginPath();
        ctx.moveTo(0, -4);
        ctx.lineTo(18, 0);
        ctx.lineTo(0, 4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.loadedTextures.push(tex);
    return tex;
  }

  private createLetterTileTexture(
    letter: string,
    bgHex: string,
    borderHex: string,
    textHex: string
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 192;
    const ctx = canvas.getContext('2d')!;

    // Deep enamel backing with subtle radial highlight so letters pop cleanly on cobblestones
    const bgGrad = ctx.createRadialGradient(96, 96, 16, 96, 96, 110);
    bgGrad.addColorStop(0, bgHex);
    bgGrad.addColorStop(1, '#0c080a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 192, 192);

    // Bold high-contrast outer frame + inner gold hairline
    ctx.strokeStyle = borderHex;
    ctx.lineWidth = 16;
    ctx.strokeRect(10, 10, 172, 172);
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, 144, 144);

    // Crisp letter with dark outline for maximum legibility
    ctx.font = 'bold 116px MedievalSharp, Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(8, 4, 6, 0.85)';
    ctx.strokeText(letter, 96, 102);
    ctx.fillStyle = textHex;
    ctx.fillText(letter, 96, 102);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    this.loadedTextures.push(tex);
    return tex;
  }

  private createAlignedPlayfieldTexture(cobbleTex: THREE.Texture): THREE.CanvasTexture {
    // Composite the Sighisoara cobblestone art aligned precisely to the playable field
    // (x in [-4.85, +4.06], center x = -0.395; z in [-9.15, +9.15]), shifting the painted
    // compass-rose medallion to align dead-center with the 3D Town Square ring at z = +0.72.
    const W = 1024;
    const H = 2048;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#241a14';
    ctx.fillRect(0, 0, W, H);

    const img = cobbleTex.image as HTMLImageElement | HTMLCanvasElement | undefined;
    if (img && 'width' in img && img.width > 0) {
      // Shift vertically so the image's center medallion (0.5 * H) lands at z = +0.72
      // Canvas Y=0 is z=-9.15, Y=H is z=+9.15 -> target center Y = (0.5 + 0.72 / 18.3) * H
      const shiftY = Math.round((0.72 / 18.3) * H);
      // Tile-fill top strip cleanly so no seam appears at the upper back wall
      ctx.drawImage(img, 0, shiftY - H, W, H);
      ctx.drawImage(img, 0, shiftY, W, H);
    }

    // Deep medieval slate-basalt contrast wash so the silver ball stands out cleanly across all cobbles
    ctx.fillStyle = 'rgba(14, 10, 9, 0.48)';
    ctx.fillRect(0, 0, W, H);

    // Helper: world (x, z) on playable field -> canvas (px, py)
    const pfMinX = -4.85;
    const pfW = 8.91;
    const pfMinZ = -9.15;
    const pfH = 18.3;
    const wx = (x: number) => ((x - pfMinX) / pfW) * W;
    const wz = (z: number) => ((z - pfMinZ) / pfH) * H;

    // Tasteful medieval Romanian heraldic & stained-glass color washes along target corridors
    const leftCorridor = ctx.createLinearGradient(0, 0, W * 0.20, 0);
    leftCorridor.addColorStop(0.0, 'rgba(92, 16, 24, 0.56)'); // Heraldic Wallachian crimson
    leftCorridor.addColorStop(0.55, 'rgba(34, 18, 28, 0.30)');
    leftCorridor.addColorStop(1.0, 'rgba(18, 12, 12, 0.0)');
    ctx.fillStyle = leftCorridor;
    ctx.fillRect(0, wz(-8.9), W * 0.20, wz(4.0) - wz(-8.9));

    const rightCorridor = ctx.createLinearGradient(W, 0, W * 0.80, 0);
    rightCorridor.addColorStop(0.0, 'rgba(18, 42, 86, 0.56)'); // Transylvanian cobalt blue
    rightCorridor.addColorStop(0.55, 'rgba(20, 26, 42, 0.30)');
    rightCorridor.addColorStop(1.0, 'rgba(18, 12, 12, 0.0)');
    ctx.fillStyle = rightCorridor;
    ctx.fillRect(W * 0.80, wz(-8.9), W * 0.20, wz(4.2) - wz(-8.9));

    // Stained-glass medieval Romanian rosette & heraldic tricolor inlays around Town Square & upper court
    ctx.save();
    const sqX = wx(-0.40);
    const sqY = wz(0.72);
    const sqR = (2.15 / pfW) * W;

    // 8-petal stained-glass halo ring inlaid into the cobblestones around the Town Square
    const petalColors = [
      'rgba(178, 34, 42, 0.36)',  // Crimson
      'rgba(32, 86, 168, 0.36)',  // Royal cobalt
      'rgba(224, 168, 46, 0.36)', // Ochre gold
      'rgba(32, 134, 96, 0.34)',  // Stained emerald
    ];
    for (let p = 0; p < 12; p++) {
      const a0 = (p / 12) * Math.PI * 2;
      const a1 = ((p + 0.78) / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(sqX, sqY, sqR * 1.06, a0, a1);
      ctx.arc(sqX, sqY, sqR * 0.88, a1, a0, true);
      ctx.closePath();
      ctx.fillStyle = petalColors[p % petalColors.length];
      ctx.fill();
      ctx.strokeStyle = 'rgba(232, 188, 92, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Heraldic pennant banners inlaid along the lower slingshot/apron stone floor (Romanian tricolor + gilded border)
    const drawHeraldicDiamond = (cx: number, cz: number, rx: number, rz: number, fill: string, border: string) => {
      const px = wx(cx);
      const py = wz(cz);
      const prx = (rx / pfW) * W;
      const pry = (rz / pfH) * H;
      ctx.beginPath();
      ctx.moveTo(px, py - pry);
      ctx.lineTo(px + prx, py);
      ctx.lineTo(px, py + pry);
      ctx.lineTo(px - prx, py);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = border;
      ctx.lineWidth = 3;
      ctx.stroke();
    };
    // Center lower flipper diamond crest (Wallachian crimson & gold)
    drawHeraldicDiamond(-0.40, 5.45, 0.62, 0.78, 'rgba(148, 26, 32, 0.42)', 'rgba(238, 192, 84, 0.68)');
    drawHeraldicDiamond(-0.40, 5.45, 0.36, 0.46, 'rgba(26, 74, 152, 0.44)', 'rgba(246, 206, 104, 0.72)');
    // Upper Brașov bumper court stained-glass backing medallions
    drawHeraldicDiamond(-1.95, -5.55, 0.75, 0.75, 'rgba(168, 34, 38, 0.30)', 'rgba(230, 178, 72, 0.48)');
    drawHeraldicDiamond(1.15, -5.55, 0.75, 0.75, 'rgba(28, 78, 156, 0.30)', 'rgba(230, 178, 72, 0.48)');
    drawHeraldicDiamond(2.00, -6.85, 0.72, 0.72, 'rgba(30, 126, 92, 0.30)', 'rgba(230, 178, 72, 0.48)');
    // Silver Stake sanctuary diamond halo
    drawHeraldicDiamond(-1.58, -3.95, 0.64, 0.64, 'rgba(42, 92, 148, 0.36)', 'rgba(196, 228, 255, 0.66)');
    ctx.restore();

    // Distinct metallic-matched shot-line guides from center flippers toward the 3 main ramps
    // Center = Gold Tower Ramp, Left = Burnished Brass Ramp, Right = Hammered Copper Ramp
    ctx.save();
    ctx.lineCap = 'round';
    const drawGuideTrack = (x0: number, z0: number, cx: number, cz: number, x1: number, z1: number, stroke: string) => {
      ctx.beginPath();
      ctx.moveTo(wx(x0), wz(z0));
      ctx.quadraticCurveTo(wx(cx), wz(cz), wx(x1), wz(z1));
      ctx.strokeStyle = 'rgba(14, 10, 8, 0.46)';
      ctx.lineWidth = 20;
      ctx.stroke();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 4.5;
      ctx.setLineDash([18, 13]);
      ctx.stroke();
      ctx.setLineDash([]);
    };
    drawGuideTrack(-0.40, 4.6, -0.40, -0.5, -0.40, -4.3, 'rgba(255, 214, 78, 0.56)'); // Gold Tower
    drawGuideTrack(0.55, 4.8, -1.65, 1.2, -2.75, -2.5, 'rgba(126, 214, 255, 0.46)'); // Brass Left
    drawGuideTrack(-1.35, 4.8, 0.85, 1.2, 1.78, -2.5, 'rgba(238, 124, 72, 0.52)');  // Copper Right
    ctx.restore();

    // Subtle darkened halo framing the Town Square mosaic ring so central targets pop
    const sqGrad = ctx.createRadialGradient(sqX, sqY, sqR * 0.72, sqX, sqY, sqR * 1.18);
    sqGrad.addColorStop(0.0, 'rgba(14, 10, 12, 0.0)');
    sqGrad.addColorStop(0.65, 'rgba(14, 10, 12, 0.28)');
    sqGrad.addColorStop(1.0, 'rgba(14, 10, 12, 0.0)');
    ctx.fillStyle = sqGrad;
    ctx.beginPath();
    ctx.arc(sqX, sqY, sqR * 1.18, 0, Math.PI * 2);
    ctx.fill();

    // Crisp gilded + Romanian crimson inner border framing the playable field
    ctx.strokeStyle = 'rgba(164, 34, 40, 0.52)';
    ctx.lineWidth = 12;
    ctx.strokeRect(14, 14, W - 28, H - 28);
    ctx.strokeStyle = 'rgba(228, 184, 88, 0.68)';
    ctx.lineWidth = 5;
    ctx.strokeRect(8, 8, W - 16, H - 16);

    // Traditional Romanian embroidered folk-pattern woven runners along market edges & apron
    const drawFolkRunner = (
      rx: number,
      ry: number,
      rw: number,
      rh: number,
      bgHex: string,
      stitchA: string,
      stitchB: string,
      vertical: boolean
    ) => {
      ctx.save();
      ctx.fillStyle = bgHex;
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = 'rgba(244, 198, 76, 0.85)';
      ctx.lineWidth = 3;
      ctx.strokeRect(rx + 2, ry + 2, rw - 4, rh - 4);
      ctx.strokeStyle = 'rgba(248, 236, 212, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(rx + 7, ry + 7, rw - 14, rh - 14);

      if (vertical) {
        const step = Math.max(24, rw * 0.72);
        const cx = rx + rw * 0.5;
        const dRad = rw * 0.28;
        let idx = 0;
        for (let y = ry + step * 0.6; y < ry + rh - step * 0.4; y += step) {
          ctx.fillStyle = idx % 2 === 0 ? stitchA : stitchB;
          ctx.beginPath();
          ctx.moveTo(cx, y - dRad);
          ctx.lineTo(cx + dRad, y);
          ctx.lineTo(cx, y + dRad);
          ctx.lineTo(cx - dRad, y);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#f8ecd4';
          ctx.fillRect(cx - 3, y - 3, 6, 6);
          idx += 1;
        }
      } else {
        const step = Math.max(24, rh * 0.72);
        const cy = ry + rh * 0.5;
        const dRad = rh * 0.28;
        let idx = 0;
        for (let x = rx + step * 0.6; x < rx + rw - step * 0.4; x += step) {
          ctx.fillStyle = idx % 2 === 0 ? stitchA : stitchB;
          ctx.beginPath();
          ctx.moveTo(x, cy - dRad);
          ctx.lineTo(x + dRad, cy);
          ctx.lineTo(x, cy + dRad);
          ctx.lineTo(x - dRad, cy);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#f8ecd4';
          ctx.fillRect(x - 3, cy - 3, 6, 6);
          idx += 1;
        }
      }
      ctx.restore();
    };

    // Left market crimson & gold Romanian runner (between lower-left wall and left inlane/cave edge)
    drawFolkRunner(
      wx(-4.72),
      wz(2.95),
      ((0.54) / pfW) * W,
      wz(5.45) - wz(2.95),
      'rgba(154, 24, 30, 0.74)',
      '#f2bc42',
      '#1e468a',
      true
    );
    // Right market indigo & gold Romanian runner (along right outlane/lower wall)
    drawFolkRunner(
      wx(3.38),
      wz(2.95),
      ((0.54) / pfW) * W,
      wz(5.45) - wz(2.95),
      'rgba(24, 52, 110, 0.74)',
      '#e8ae34',
      '#c82830',
      true
    );
    // Upper market square emerald & gold woven tapestry runner flanking the Clock Tower approach
    drawFolkRunner(
      wx(-3.25),
      wz(-7.05),
      ((1.15) / pfW) * W,
      wz(-6.50) - wz(-7.05),
      'rgba(22, 108, 74, 0.72)',
      '#f2bc42',
      '#c82830',
      false
    );
    // Lower apron festive embroidered carpet strip below the flipper arch (keeps center drain gap clear)
    drawFolkRunner(
      wx(-4.62),
      wz(8.35),
      ((2.45) / pfW) * W,
      wz(8.92) - wz(8.35),
      'rgba(148, 22, 28, 0.80)',
      '#f4c248',
      '#1e7d58',
      false
    );
    drawFolkRunner(
      wx(1.38),
      wz(8.35),
      ((2.45) / pfW) * W,
      wz(8.92) - wz(8.35),
      'rgba(24, 52, 110, 0.80)',
      '#f4c248',
      '#c82830',
      false
    );

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    this.loadedTextures.push(tex);
    return tex;
  }

  private buildCabinetAndPlayfield(
    cobbleTex: THREE.Texture,
    stoneTex: THREE.Texture,
    woodTex: THREE.Texture,
    carvedWoodTex: THREE.Texture,
    backglassTex: THREE.Texture
  ): void {
    // Base structural deck slab (dark rustic timber under-slab)
    const deckBaseMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: '#6b5744',
      roughness: 0.78,
      metalness: 0.04,
    });
    const playfieldBase = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.4, 18.6), deckBaseMat);
    playfieldBase.position.set(0.05, -0.2, 0);
    playfieldBase.receiveShadow = true;
    this.scene.add(playfieldBase);

    // Aligned, calmer-contrast Sighisoara cobblestone playfield art centered on playable field (x = -0.395)
    const alignedPfTex = this.createAlignedPlayfieldTexture(cobbleTex);
    const pfMat = new THREE.MeshStandardMaterial({
      map: alignedPfTex,
      color: '#9c8a78',
      roughness: 0.88,
      metalness: 0.02,
    });
    const playfieldSurface = new THREE.Mesh(new THREE.PlaneGeometry(8.91, 18.3), pfMat);
    playfieldSurface.rotation.x = -Math.PI / 2;
    playfieldSurface.position.set(-0.395, 0.002, 0);
    playfieldSurface.receiveShadow = true;
    this.scene.add(playfieldSurface);

    // Dedicated Shooter Lane stone strip (cleanly separated from playfield border art)
    const shooterCanvas = document.createElement('canvas');
    shooterCanvas.width = 128;
    shooterCanvas.height = 1024;
    const slCtx = shooterCanvas.getContext('2d')!;
    slCtx.fillStyle = '#2d231b';
    slCtx.fillRect(0, 0, 128, 1024);
    slCtx.strokeStyle = 'rgba(218, 174, 86, 0.55)';
    slCtx.lineWidth = 4;
    slCtx.strokeRect(6, 6, 116, 1012);
    // Subtle brass plunger launch track guides
    slCtx.fillStyle = 'rgba(218, 174, 86, 0.28)';
    for (let y = 120; y < 920; y += 44) {
      slCtx.fillRect(26, y, 76, 4);
    }
    const shooterTex = new THREE.CanvasTexture(shooterCanvas);
    shooterTex.colorSpace = THREE.SRGBColorSpace;
    this.loadedTextures.push(shooterTex);
    const shooterLaneMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 18.3),
      new THREE.MeshStandardMaterial({ map: shooterTex, roughness: 0.62, metalness: 0.12 })
    );
    shooterLaneMesh.rotation.x = -Math.PI / 2;
    shooterLaneMesh.position.set(4.52, 0.003, 0);
    shooterLaneMesh.receiveShadow = true;
    this.scene.add(shooterLaneMesh);

    // Warm sandstone sub-deck & walls harmonizing with Sighisoara stonework
    const stoneMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: '#e8d4b8',
      roughness: 0.82,
      metalness: 0.04,
    });
    const subDeck = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.85, 19.2), stoneMat);
    subDeck.position.set(0.05, -0.62, 0);
    subDeck.receiveShadow = true;
    this.scene.add(subDeck);

    const carvedMat = new THREE.MeshStandardMaterial({
      map: carvedWoodTex,
      roughness: 0.46,
      metalness: 0.08,
    });
    const woodMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.58,
      metalness: 0.08,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#d4a64a',
      roughness: 0.28,
      metalness: 0.88,
    });

    const inL = -5.55;
    const inR = 5.65;
    const inB = -9.35;
    const inF = 9.35;
    const w = 0.78;
    const outL = inL - w;
    const outR = inR + w;
    const outB = inB - w;
    const outF = inF + w;

    this.scene.add(
      this.createMitredRail([inL, inB], [inL, inF], [outL, outB], [outL, outF], -1.05, 1.56, carvedMat, 6.0),
      this.createMitredRail([inR, inF], [inR, inB], [outR, outF], [outR, outB], -1.05, 1.56, carvedMat, 6.0),
      this.createMitredRail([inR, inB], [inL, inB], [outR, outB], [outL, outB], -1.05, 1.56, carvedMat, 3.6),
      this.createMitredRail([inL, inF], [inR, inF], [outL, outF], [outR, outF], -1.05, 1.56, carvedMat, 3.6)
    );

    const bw = 0.14;
    this.scene.add(
      this.createMitredRail([inL, inB], [inL, inF], [inL - bw, inB - bw], [inL - bw, inF + bw], 1.56, 1.65, brassMat, 6.0),
      this.createMitredRail([inR, inF], [inR, inB], [inR + bw, inF + bw], [inR + bw, inB - bw], 1.56, 1.65, brassMat, 6.0),
      this.createMitredRail([inR, inB], [inL, inB], [inR + bw, inB - bw], [inL - bw, inB - bw], 1.56, 1.65, brassMat, 3.6),
      this.createMitredRail([inL, inF], [inR, inF], [inL - bw, inF + bw], [inR + bw, inF + bw], 1.56, 1.65, brassMat, 3.6)
    );

    const glassTex = this.createEtchedGlassTexture();
    const glassMat = new THREE.MeshBasicMaterial({
      map: glassTex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const glassTrim = new THREE.Mesh(new THREE.PlaneGeometry(inR - inL, inF - inB), glassMat);
    glassTrim.rotation.x = -Math.PI / 2;
    glassTrim.position.set((inL + inR) * 0.5, 1.62, 0);
    this.scene.add(glassTrim);

    // Back medieval stone city wall flanking the Clock Tower
    const backCityWall = new THREE.Mesh(new THREE.BoxGeometry(11.1, 1.45, 0.48), stoneMat);
    backCityWall.position.set(0.05, 0.72, -9.15);
    backCityWall.receiveShadow = true;
    this.scene.add(backCityWall);

    // Shooter lane divider wall (x = 4.06, from z = -6.30 to z = 8.40 cleanly behind right-wall targets)
    const divider = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 14.7), carvedMat);
    divider.position.set(TABLE_LAYOUT.dividerX, 0.36, 1.05);
    divider.castShadow = true;
    divider.receiveShadow = true;
    this.scene.add(divider);

    // 3D Wrought-Iron & Brass One-Way Gate at top exit of launch lane (z = shooterGateZ = -6.30)
    const gateZ = TABLE_LAYOUT.shooterGateZ;
    const gateLeftX = TABLE_LAYOUT.dividerX + 0.04;
    const gateRightX = TABLE_LAYOUT.shooterMaxX - 0.02;
    const gateWidth = gateRightX - gateLeftX;
    const gateMidX = (gateLeftX + gateRightX) * 0.5;
    const gateIronMat = new THREE.MeshStandardMaterial({
      color: '#2e333a',
      roughness: 0.38,
      metalness: 0.86,
    });
    const gateGroup = new THREE.Group();
    gateGroup.position.set(gateMidX, 0, gateZ);

    // Two brass mounting posts flanking the shooter lane exit
    for (const px of [-gateWidth * 0.5, gateWidth * 0.5]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.86, 10), brassMat);
      post.position.set(px, 0.43, 0);
      post.castShadow = true;
      gateGroup.add(post);
    }
    // Overhead brass hinge axle bar
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, gateWidth + 0.08, 10), brassMat);
    axle.rotation.z = Math.PI / 2;
    axle.position.set(0, 0.76, 0);
    gateGroup.add(axle);

    // Hinged one-way flapper gate (swings upward toward -Z when ball launches out, blocks +Z return)
    this.shooterGatePivot = new THREE.Group();
    this.shooterGatePivot.position.set(0, 0.76, 0);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(gateWidth - 0.06, 0.14, 0.04), brassMat);
    topBar.position.set(0, -0.14, 0);
    this.shooterGatePivot.add(topBar);
    // 4 vertical wrought-iron gate tines hanging down to just above the playfield
    for (let t = 0; t < 4; t++) {
      const tx = -gateWidth * 0.34 + (t / 3) * (gateWidth * 0.68);
      const tine = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.62, 8), gateIronMat);
      tine.position.set(tx, -0.36, 0);
      tine.castShadow = true;
      this.shooterGatePivot.add(tine);
    }
    // Bottom crossbar connecting tines
    const lowBar = new THREE.Mesh(new THREE.BoxGeometry(gateWidth - 0.10, 0.045, 0.035), gateIronMat);
    lowBar.position.set(0, -0.60, 0);
    this.shooterGatePivot.add(lowBar);
    gateGroup.add(this.shooterGatePivot);
    this.scene.add(gateGroup);

    // Smooth 14-segment curved top-right shooter arch deflection wall (warm stone parapet)
    const archSegments = 14;
    for (let i = 0; i < archSegments; i++) {
      const t0 = i / archSegments;
      const t1 = (i + 1) / archSegments;
      const a0 = -Math.PI * 0.5 + t0 * Math.PI * 0.5;
      const a1 = -Math.PI * 0.5 + t1 * Math.PI * 0.5;
      const cx = 2.05;
      const cz = -6.25;
      const rad = 2.9;
      const x0 = cx + Math.cos(a0) * rad;
      const z0 = cz + Math.sin(a0) * rad;
      const x1 = cx + Math.cos(a1) * rad;
      const z1 = cz + Math.sin(a1) * rad;
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;
      const len = Math.hypot(x1 - x0, z1 - z0) + 0.06;
      const ang = Math.atan2(x1 - x0, z1 - z0);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.95, len), stoneMat);
      seg.position.set(mx, 0.47, mz);
      seg.rotation.y = ang;
      seg.castShadow = true;
      seg.receiveShadow = true;
      this.scene.add(seg);
    }

    // Bottom apron angled drain guides (aligned with Outlanes -> center drain)
    const apronMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.52,
      metalness: 0.14,
    });
    for (const d of TABLE_LAYOUT.laneDividers) {
      const apron = new THREE.Mesh(new THREE.BoxGeometry(d.apronLen, 0.45, 0.24), apronMat);
      apron.position.set(d.apronMidX, 0.22, d.apronMidZ);
      apron.rotation.y = d.apronRotY;
      apron.castShadow = true;
      apron.receiveShadow = true;
      this.scene.add(apron);
    }

    // Illuminated Backbox behind the Clock Tower with Carved Wood Frame & Brass Trim
    const backboxBacking = new THREE.Mesh(new THREE.BoxGeometry(11.6, 6.4, 0.65), carvedMat);
    backboxBacking.position.set(0.05, 5.25, -10.55);
    this.scene.add(backboxBacking);

    const bbBorderTop = new THREE.Mesh(new THREE.BoxGeometry(11.75, 0.22, 0.78), brassMat);
    bbBorderTop.position.set(0.05, 8.48, -10.52);
    this.scene.add(bbBorderTop);
    for (const bx of [-5.78, 5.88]) {
      const bbSide = new THREE.Mesh(new THREE.BoxGeometry(0.22, 6.55, 0.78), brassMat);
      bbSide.position.set(bx, 5.25, -10.52);
      this.scene.add(bbSide);
    }

    const backglassMat = new THREE.MeshStandardMaterial({
      map: backglassTex,
      emissiveMap: backglassTex,
      emissive: new THREE.Color('#ffebd0'),
      emissiveIntensity: 0.65,
      roughness: 0.2,
      metalness: 0.04,
    });
    const backglass = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 5.7), backglassMat);
    backglass.position.set(0.05, 5.3, -10.18);
    this.scene.add(backglass);

    // Illuminated Gothic "DRACUL" Marquee Header mounted across the top of the Backbox
    const marqueeCanvas = document.createElement('canvas');
    marqueeCanvas.width = 1024;
    marqueeCanvas.height = 192;
    const mctx = marqueeCanvas.getContext('2d')!;
    const grad = mctx.createLinearGradient(0, 0, 0, 192);
    grad.addColorStop(0, '#3a0e12');
    grad.addColorStop(0.5, '#1e090d');
    grad.addColorStop(1, '#320c10');
    mctx.fillStyle = grad;
    mctx.fillRect(0, 0, 1024, 192);
    mctx.strokeStyle = '#e6b852';
    mctx.lineWidth = 10;
    mctx.strokeRect(10, 10, 1004, 172);
    mctx.strokeStyle = '#9d6b28';
    mctx.lineWidth = 3;
    mctx.strokeRect(22, 22, 980, 148);
    mctx.fillStyle = '#fff0c4';
    mctx.shadowColor = '#ff7b28';
    mctx.shadowBlur = 18;
    mctx.font = 'bold 118px MedievalSharp, Georgia, serif';
    mctx.textAlign = 'center';
    mctx.textBaseline = 'middle';
    mctx.fillText('DRACUL', 512, 104);
    const marqueeTex = new THREE.CanvasTexture(marqueeCanvas);
    marqueeTex.colorSpace = THREE.SRGBColorSpace;
    this.loadedTextures.push(marqueeTex);

    const marqueeMat = new THREE.MeshStandardMaterial({
      map: marqueeTex,
      emissiveMap: marqueeTex,
      emissive: new THREE.Color('#ffdfa0'),
      emissiveIntensity: 0.95,
      roughness: 0.25,
      metalness: 0.15,
    });
    const marqueePlaque = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.25, 0.24), marqueeMat);
    marqueePlaque.position.set(0.05, 8.22, -10.14);
    this.scene.add(marqueePlaque);
  }

  private buildRomanianTextilesAndBanners(): void {
    this.textileBannerMats = [];

    const brassRodMat = new THREE.MeshStandardMaterial({
      color: '#d9aa4b',
      roughness: 0.28,
      metalness: 0.85,
    });

    // 1. Procedural striped & embroidered Romanian market awning texture
    const makeAwningTex = (stripeA: string, stripeB: string, trimHex: string): THREE.CanvasTexture => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 128;
      const g = c.getContext('2d')!;
      const stripes = 8;
      const sw = 256 / stripes;
      for (let i = 0; i < stripes; i++) {
        g.fillStyle = i % 2 === 0 ? stripeA : stripeB;
        g.fillRect(i * sw, 0, sw + 1, 128);
      }
      // Subtle woven fabric cross-grain
      g.fillStyle = 'rgba(20, 10, 8, 0.08)';
      for (let y = 0; y < 128; y += 6) {
        g.fillRect(0, y, 256, 2);
      }
      // Embroidered geometric Romanian folk trim along the lower awning hem
      g.fillStyle = trimHex;
      g.fillRect(0, 102, 256, 26);
      g.fillStyle = '#f8ecd2';
      for (let x = 8; x < 256; x += 16) {
        g.beginPath();
        g.moveTo(x, 106);
        g.lineTo(x + 6, 115);
        g.lineTo(x, 124);
        g.lineTo(x - 6, 115);
        g.closePath();
        g.fill();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      this.loadedTextures.push(tex);
      return tex;
    };

    // 2. Procedural medieval Sighisoara Guild Banner texture (embroidered Romanian folk motifs)
    const makeGuildBannerTex = (
      bgHex: string,
      borderHex: string,
      diamondHex: string,
      emblemChar: string
    ): THREE.CanvasTexture => {
      const c = document.createElement('canvas');
      c.width = 160;
      c.height = 256;
      const g = c.getContext('2d')!;
      g.fillStyle = bgHex;
      g.fillRect(0, 0, 160, 256);

      // Woven gold & cream folk border
      g.strokeStyle = borderHex;
      g.lineWidth = 10;
      g.strokeRect(8, 8, 144, 240);
      g.strokeStyle = '#f7ead0';
      g.lineWidth = 2.5;
      g.strokeRect(18, 18, 124, 220);

      // Top & bottom traditional sawtooth folk bands
      g.fillStyle = diamondHex;
      for (let x = 24; x < 136; x += 16) {
        g.beginPath();
        g.moveTo(x + 8, 24);
        g.lineTo(x + 15, 36);
        g.lineTo(x + 8, 48);
        g.lineTo(x + 1, 36);
        g.closePath();
        g.fill();

        g.beginPath();
        g.moveTo(x + 8, 206);
        g.lineTo(x + 15, 218);
        g.lineTo(x + 8, 230);
        g.lineTo(x + 1, 218);
        g.closePath();
        g.fill();
      }

      // Center heraldic diamond medallion
      g.fillStyle = diamondHex;
      g.beginPath();
      g.moveTo(80, 68);
      g.lineTo(126, 128);
      g.lineTo(80, 188);
      g.lineTo(34, 128);
      g.closePath();
      g.fill();
      g.strokeStyle = borderHex;
      g.lineWidth = 4;
      g.stroke();

      g.fillStyle = '#fff5dc';
      g.font = 'bold 54px MedievalSharp, Georgia, serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(emblemChar, 80, 130);

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      this.loadedTextures.push(tex);
      return tex;
    };

    // 3. Procedural long embroidered Romanian textile trim ribbon for cabinet ledges
    const makeCabinetTrimTex = (): THREE.CanvasTexture => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 64;
      const g = c.getContext('2d')!;
      g.fillStyle = '#8f1920'; // Deep Wallachian crimson weave
      g.fillRect(0, 0, 512, 64);
      g.fillStyle = '#e8b030'; // Saffron gold edge bands
      g.fillRect(0, 0, 512, 8);
      g.fillRect(0, 56, 512, 8);
      g.fillStyle = '#1b3f82'; // Royal indigo center stripe
      g.fillRect(0, 16, 512, 32);

      const palette = ['#f4c248', '#f8ecd4', '#1d8a5c', '#d82b34'];
      for (let x = 16; x < 512; x += 32) {
        g.fillStyle = palette[(x / 32) % palette.length];
        g.beginPath();
        g.moveTo(x, 12);
        g.lineTo(x + 12, 32);
        g.lineTo(x, 52);
        g.lineTo(x - 12, 32);
        g.closePath();
        g.fill();
        g.fillStyle = '#fff3d4';
        g.fillRect(x - 3, 29, 6, 6);
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.repeat.set(5, 1);
      tex.anisotropy = 4;
      this.loadedTextures.push(tex);
      return tex;
    };

    // A. Colorful Woven Market Stall Awnings mounted high on left & right Sighisoara house facades
    // Placed at y = 1.72..1.85 so they sit cleanly above all balls, targets, and ramp paths!
    const awningPalettes: Array<[string, string, string]> = [
      ['#b81f28', '#f5e6c8', '#e6ad30'], // Crimson & cream with gold folk trim
      ['#1f4388', '#f2e4c4', '#c82830'], // Royal indigo & cream with crimson trim
      ['#1a7c54', '#f6e7c8', '#e8b030'], // Carpathian emerald & cream with gold trim
      ['#d6841c', '#8a1a22', '#f5e6c8'], // Saffron gold & Wallachian crimson
    ];
    const awningMats = awningPalettes.map(([a, b, tr]) => {
      const tex = makeAwningTex(a, b, tr);
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        emissive: new THREE.Color('#2a1408'),
        emissiveIntensity: 0.14,
        roughness: 0.82,
        metalness: 0.04,
        side: THREE.DoubleSide,
      });
      this.textileBannerMats.push(mat);
      return mat;
    });

    const addMarketAwning = (
      x: number,
      y: number,
      z: number,
      lengthZ: number,
      depthX: number,
      facingSign: 1 | -1,
      matIdx: number
    ) => {
      const mat = awningMats[matIdx % awningMats.length];
      const group = new THREE.Group();
      group.position.set(x, y, z);

      // Sloped woven canopy
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(depthX, 0.04, lengthZ), mat);
      canopy.position.set(facingSign * (depthX * 0.45), 0, 0);
      canopy.rotation.z = -facingSign * 0.34;
      canopy.castShadow = true;
      group.add(canopy);

      // Vertical hanging scalloped valance along the inner lip
      const valance = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.22, lengthZ), mat);
      valance.position.set(facingSign * (depthX * 0.88), -0.18, 0);
      group.add(valance);

      // Brass support bar
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, lengthZ + 0.08, 8), brassRodMat);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(facingSign * 0.04, 0.08, 0);
      group.add(bar);

      this.scene.add(group);
    };

    // Left Sighisoara house market awnings (overhanging inward from x = -5.05 to -4.55 at y = 1.82)
    addMarketAwning(-5.05, 1.82, -5.25, 1.85, 0.56, 1, 0);
    addMarketAwning(-5.05, 1.82, -1.25, 2.05, 0.56, 1, 1);
    addMarketAwning(-5.05, 1.82, 1.85, 1.80, 0.56, 1, 2);
    addMarketAwning(-5.05, 1.82, 5.15, 1.75, 0.56, 1, 3);

    // Right Sighisoara house market awnings (overhanging inward from x = 5.15 to 4.65 at y = 1.82)
    addMarketAwning(5.15, 1.82, -5.20, 1.85, 0.56, -1, 2);
    addMarketAwning(5.15, 1.82, -1.35, 2.00, 0.56, -1, 0);
    addMarketAwning(5.15, 1.82, 1.95, 1.80, 0.56, -1, 3);
    addMarketAwning(5.15, 1.82, 5.20, 1.75, 0.56, -1, 1);

    // B. Hanging Medieval Sighisoara Guild Banners flanking the Clock Tower & Back City Wall
    const bannerSpecs: Array<{
      x: number;
      y: number;
      z: number;
      rotY: number;
      bg: string;
      border: string;
      diamond: string;
      emblem: string;
    }> = [
      { x: -3.45, y: 1.85, z: -8.84, rotY: 0, bg: '#9e1922', border: '#f0bc42', diamond: '#1c3e82', emblem: '✦' },
      { x: -2.18, y: 1.92, z: -8.84, rotY: 0, bg: '#1b3e80', border: '#f0bc42', diamond: '#b8222a', emblem: '❖' },
      { x: 1.48, y: 1.92, z: -8.84, rotY: 0, bg: '#18754e', border: '#f0bc42', diamond: '#a61c24', emblem: '✠' },
      { x: 2.82, y: 1.85, z: -8.84, rotY: 0, bg: '#b86814', border: '#fff0c0', diamond: '#1b3e80', emblem: '⚜' },
      // Side citadel wall guild banners (high on inner wall above houses)
      { x: -5.36, y: 1.92, z: -3.25, rotY: Math.PI / 2, bg: '#9e1922', border: '#f0bc42', diamond: '#1a7a52', emblem: '✦' },
      { x: -5.36, y: 1.92, z: 3.45, rotY: Math.PI / 2, bg: '#1b3e80', border: '#f0bc42', diamond: '#c4242c', emblem: '❖' },
      { x: 5.46, y: 1.92, z: -3.25, rotY: -Math.PI / 2, bg: '#18754e', border: '#f0bc42', diamond: '#b8222a', emblem: '✠' },
      { x: 5.46, y: 1.92, z: 3.45, rotY: -Math.PI / 2, bg: '#9e1922', border: '#f0bc42', diamond: '#1b3e80', emblem: '⚜' },
    ];

    for (const bs of bannerSpecs) {
      const tex = makeGuildBannerTex(bs.bg, bs.border, bs.diamond, bs.emblem);
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        emissive: new THREE.Color(bs.bg),
        emissiveIntensity: 0.22,
        roughness: 0.72,
        metalness: 0.08,
        side: THREE.DoubleSide,
      });
      this.textileBannerMats.push(mat);

      const bGroup = new THREE.Group();
      bGroup.position.set(bs.x, bs.y, bs.z);
      bGroup.rotation.y = bs.rotY;

      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.88, 8), brassRodMat);
      rod.rotation.z = Math.PI / 2;
      rod.position.y = 0.56;
      bGroup.add(rod);

      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.12), mat);
      cloth.position.set(0, 0, 0.02);
      bGroup.add(cloth);

      this.scene.add(bGroup);
    }

    // C. Embroidered Romanian Folk Textile Accent Strips inlaid along the Inner Cabinet Rails
    const trimTex = makeCabinetTrimTex();
    const trimMat = new THREE.MeshStandardMaterial({
      map: trimTex,
      emissive: new THREE.Color('#3b1210'),
      emissiveIntensity: 0.16,
      roughness: 0.68,
      metalness: 0.08,
    });
    this.textileBannerMats.push(trimMat);

    // Left & right inner cabinet rail textile runners (sitting flush atop inner cabinet rim at y = 1.57)
    const leftTrim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 18.4), trimMat);
    leftTrim.position.set(-5.88, 1.575, 0);
    this.scene.add(leftTrim);

    const rightTrim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 18.4), trimMat);
    rightTrim.position.set(5.98, 1.575, 0);
    this.scene.add(rightTrim);

    // Front apron cabinet woven textile runner
    const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.03, 0.24), trimMat);
    frontTrim.position.set(0.05, 1.575, 9.68);
    this.scene.add(frontTrim);

    // D. Vibrant Woven Market Cloths draped over the rustic market barrels (adds bright color pops at ground edge)
    const clothSpots: Array<[number, number, number]> = [
      [-4.22, 3.22, 0],
      [3.38, 3.22, 1],
      [-4.22, -3.25, 2],
    ];
    for (const [cx, cz, mIdx] of clothSpots) {
      const drape = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.30, 0.14, 10),
        awningMats[mIdx % awningMats.length]
      );
      drape.position.set(cx, 0.58, cz);
      drape.rotation.y = mIdx * 0.9;
      this.scene.add(drape);
    }
  }

  private buildRamps(_woodTex: THREE.Texture): void {
    const postMat = new THREE.MeshStandardMaterial({
      color: '#3c342e',
      roughness: 0.48,
      metalness: 0.78,
    });

    // Distinct metallic finishes for the 3 main ramps:
    // - tower: Polished Gold (bright mirror-gold specular, warm amber emissive)
    // - left:  Burnished Brass (antique olive-gold sheen, satin roughness, cobalt-cyan accent)
    // - right: Hammered Copper (rich reddish-bronze rose-copper, warm vermilion accent)
    const rampThemes: Record<
      RampId,
      {
        railColor: string;
        railEmissive: string;
        railEmissiveIntensity: number;
        railRoughness: number;
        railMetalness: number;
        rungColor: string;
        deckColor: string;
        deckEmissive: string;
        accentHex: string;
      }
    > = {
      tower: {
        railColor: '#ffd859',
        railEmissive: '#784e06',
        railEmissiveIntensity: 0.44,
        railRoughness: 0.15,
        railMetalness: 0.95,
        rungColor: '#ffe47a',
        deckColor: '#463310',
        deckEmissive: '#382204',
        accentHex: '#ffbe32',
      },
      left: {
        railColor: '#c9ad4a',
        railEmissive: '#3a320c',
        railEmissiveIntensity: 0.30,
        railRoughness: 0.30,
        railMetalness: 0.84,
        rungColor: '#b5993c',
        deckColor: '#2a2a16',
        deckEmissive: '#102836',
        accentHex: '#46c8ff',
      },
      right: {
        railColor: '#e07a48',
        railEmissive: '#64240a',
        railEmissiveIntensity: 0.40,
        railRoughness: 0.22,
        railMetalness: 0.91,
        rungColor: '#ec8c5a',
        deckColor: '#401e12',
        deckEmissive: '#321208',
        accentHex: '#ff643e',
      },
    };

    for (const ramp of this.ramps) {
      const theme = rampThemes[ramp.id];
      const railMat = new THREE.MeshStandardMaterial({
        color: theme.railColor,
        emissive: theme.railEmissive,
        emissiveIntensity: theme.railEmissiveIntensity,
        roughness: theme.railRoughness,
        metalness: theme.railMetalness,
      });
      const rungMat = new THREE.MeshStandardMaterial({
        color: theme.rungColor,
        emissive: theme.railEmissive,
        emissiveIntensity: theme.railEmissiveIntensity * 0.85,
        roughness: Math.min(0.45, theme.railRoughness + 0.08),
        metalness: theme.railMetalness,
      });
      const deckBaseMat = new THREE.MeshStandardMaterial({
        color: theme.deckColor,
        emissive: theme.deckEmissive,
        emissiveIntensity: 0.25,
        roughness: 0.34,
        metalness: 0.55,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      const glowStripMat = new THREE.MeshStandardMaterial({
        color: theme.accentHex,
        emissive: theme.accentHex,
        emissiveIntensity: 1.25,
        roughness: 0.22,
        metalness: 0.25,
      });

      const pts = ramp.curve.getPoints(44);
      const leftPts: THREE.Vector3[] = [];
      const rightPts: THREE.Vector3[] = [];
      const leftRimPts: THREE.Vector3[] = [];
      const rightRimPts: THREE.Vector3[] = [];
      const up = new THREE.Vector3(0, 1, 0);

      for (let i = 0; i < pts.length; i++) {
        const prev = pts[Math.max(0, i - 1)];
        const next = pts[Math.min(pts.length - 1, i + 1)];
        const tangent = new THREE.Vector3().subVectors(next, prev).normalize();
        const side = new THREE.Vector3().crossVectors(tangent, up).normalize();
        // Sleek proportional wireform channel (~0.50 clear width for 0.40 diameter ball)
        leftPts.push(pts[i].clone().addScaledVector(side, -0.25).add(new THREE.Vector3(0, 0.11, 0)));
        rightPts.push(pts[i].clone().addScaledVector(side, 0.25).add(new THREE.Vector3(0, 0.11, 0)));
        // Subtle upper specular highlight rail running along the outer top edge of each ramp
        leftRimPts.push(pts[i].clone().addScaledVector(side, -0.29).add(new THREE.Vector3(0, 0.17, 0)));
        rightRimPts.push(pts[i].clone().addScaledVector(side, 0.29).add(new THREE.Vector3(0, 0.17, 0)));

        if (i > 2 && i < pts.length - 2 && i % 6 === 0) {
          const lp = leftPts[i];
          const rp = rightPts[i];
          const mid = new THREE.Vector3().addVectors(lp, rp).multiplyScalar(0.5);
          mid.y -= 0.11;
          const rung = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.038, 0.06), rungMat);
          rung.position.copy(mid);
          rung.rotation.y = Math.atan2(tangent.x, tangent.z);
          this.scene.add(rung);

          // Support stanchions strictly along outer cabinet perimeter so playfield & lanes stay 100% clear
          const isOuter = Math.abs(pts[i].x) > 3.55 || pts[i].z < -7.5;
          if (pts[i].y > 0.95 && isOuter) {
            const h = pts[i].y - 0.10;
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.038, h, 8), postMat);
            post.position.set(pts[i].x, h * 0.5, pts[i].z);
            this.scene.add(post);
          }
        }
      }

      const leftTube = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(leftPts), 44, 0.048, 8, false),
        railMat
      );
      const rightTube = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rightPts), 44, 0.048, 8, false),
        railMat
      );
      const leftRim = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(leftRimPts), 36, 0.020, 6, false),
        rungMat
      );
      const rightRim = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rightRimPts), 36, 0.020, 6, false),
        rungMat
      );
      leftTube.castShadow = true;
      rightTube.castShadow = true;
      this.scene.add(leftTube, rightTube, leftRim, rightRim);

      const deckTube = new THREE.Mesh(
        new THREE.TubeGeometry(ramp.curve, 44, 0.16, 6, false),
        deckBaseMat
      );
      deckTube.scale.y = 0.20;
      deckTube.position.y = -0.12;
      this.scene.add(deckTube);

      const glowStrip = new THREE.Mesh(
        new THREE.TubeGeometry(ramp.curve, 44, 0.038, 6, false),
        glowStripMat
      );
      glowStrip.scale.y = 0.35;
      glowStrip.position.y = -0.08;
      this.scene.add(glowStrip);

      // Flush glowing entry chevron arrow on the playfield
      const chevMat = new THREE.MeshStandardMaterial({
        color: theme.accentHex,
        emissive: theme.accentHex,
        emissiveIntensity: 1.8,
        roughness: 0.25,
      });
      this.rampChevrons.set(ramp.id, chevMat);

      const chev = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.52, 3), chevMat);
      chev.rotation.x = -Math.PI / 2;
      const chevOffsetZ = ramp.id === 'left' ? 0.30 : 0.48;
      chev.position.set(ramp.entryX, 0.026, ramp.entryZ + chevOffsetZ);
      this.scene.add(chev);
    }
  }

  private createTaperedFlipperBat(
    len: number,
    dir: 1 | -1,
    bodyMat: THREE.Material,
    rubberMat: THREE.Material,
    brassMat: THREE.Material
  ): THREE.Group {
    const g = new THREE.Group();
    // Sleek authentic pinball flipper proportions matching ballRadius = 0.20
    const rBase = 0.155;
    const rTip = 0.082;

    // Build an authentic tapered pinball flipper bat shape in XZ plane (extruded along Y)
    const makeBatShape = (pad: number): THREE.Shape => {
      const rb = rBase + pad;
      const rt = rTip + pad;
      const s = new THREE.Shape();
      s.absarc(0, 0, rb, Math.PI * 0.5, Math.PI * 1.5, false);
      s.absarc(len, 0, rt, -Math.PI * 0.5, Math.PI * 0.5, false);
      s.closePath();
      return s;
    };

    const bodyGeo = new THREE.ExtrudeGeometry(makeBatShape(0), {
      depth: 0.26,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.018,
      bevelSegments: 2,
    });
    bodyGeo.rotateX(Math.PI / 2);
    bodyGeo.translate(0, 0.13, 0);
    if (dir === -1) bodyGeo.rotateY(Math.PI);

    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    g.add(bodyMesh);

    const rubberGeo = new THREE.ExtrudeGeometry(makeBatShape(0.032), {
      depth: 0.16,
      bevelEnabled: false,
    });
    rubberGeo.rotateX(Math.PI / 2);
    rubberGeo.translate(0, 0.08, 0);
    if (dir === -1) rubberGeo.rotateY(Math.PI);

    const rubberMesh = new THREE.Mesh(rubberGeo, rubberMat);
    g.add(rubberMesh);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.34, 16), brassMat);
    g.add(cap);

    return g;
  }

  private buildFlippersAndPlunger(): void {
    const flipperBodyMat = new THREE.MeshStandardMaterial({
      color: '#f2e0b6',
      roughness: 0.28,
      metalness: 0.25,
    });
    const rubberMat = new THREE.MeshStandardMaterial({
      color: '#a82222',
      roughness: 0.65,
      metalness: 0.05,
    });
    const brassCapMat = new THREE.MeshStandardMaterial({
      color: '#e5b852',
      roughness: 0.24,
      metalness: 0.88,
    });

    // 1. Bottom-left flipper
    this.leftFlipperGroup = this.createTaperedFlipperBat(
      TABLE_LAYOUT.flipperLength,
      1,
      flipperBodyMat,
      rubberMat,
      brassCapMat
    );
    this.leftFlipperGroup.position.set(
      TABLE_LAYOUT.leftFlipperPivot.x,
      TABLE_LAYOUT.flipperY,
      TABLE_LAYOUT.leftFlipperPivot.z
    );
    this.scene.add(this.leftFlipperGroup);

    // 2. Bottom-right flipper
    this.rightFlipperGroup = this.createTaperedFlipperBat(
      TABLE_LAYOUT.flipperLength,
      -1,
      flipperBodyMat,
      rubberMat,
      brassCapMat
    );
    this.rightFlipperGroup.position.set(
      TABLE_LAYOUT.rightFlipperPivot.x,
      TABLE_LAYOUT.flipperY,
      TABLE_LAYOUT.rightFlipperPivot.z
    );
    this.scene.add(this.rightFlipperGroup);

    // 3. Upper-right flipper (positioned clear of right ramp to nail Left/Tower ramps & houses!)
    this.upperFlipperGroup = this.createTaperedFlipperBat(
      TABLE_LAYOUT.upperFlipperLength,
      -1,
      flipperBodyMat,
      rubberMat,
      brassCapMat
    );
    this.upperFlipperGroup.position.set(
      TABLE_LAYOUT.upperFlipperPivot.x,
      TABLE_LAYOUT.flipperY,
      TABLE_LAYOUT.upperFlipperPivot.z
    );
    this.scene.add(this.upperFlipperGroup);

    // Brass spring plunger in shooter lane
    const plungerMat = new THREE.MeshStandardMaterial({
      color: '#d4a64a',
      roughness: 0.28,
      metalness: 0.88,
    });
    this.plungerMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.4, 12), plungerMat);
    this.plungerMesh.rotation.x = Math.PI / 2;
    this.plungerMesh.position.set(TABLE_LAYOUT.shooterBallSpawn.x, 0.21, 8.6);
    this.scene.add(this.plungerMesh);
  }

  private buildTargetsAndSlingshots(stoneTex: THREE.Texture): void {
    const slingStoneMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: '#dfc7a5',
      roughness: 0.72,
      metalness: 0.12,
    });
    const brassTrimMat = new THREE.MeshStandardMaterial({
      color: '#d9aa4b',
      roughness: 0.3,
      metalness: 0.85,
    });
    const slingBandMat = new THREE.MeshStandardMaterial({
      color: '#f2c14e',
      emissive: '#7a4a08',
      emissiveIntensity: 0.55,
      roughness: 0.4,
    });

    // Compact triangular medieval stone slingshot islands + clean inlane dividers
    for (const s of TABLE_LAYOUT.slingshots) {
      // Triangular stone body
      const triShape = new THREE.Shape();
      triShape.moveTo(s.ax, -s.az);
      triShape.lineTo(s.bx, -s.bz);
      triShape.lineTo(s.cx, -s.cz);
      triShape.closePath();

      const triGeo = new THREE.ExtrudeGeometry(triShape, {
        depth: 0.42,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.03,
        bevelSegments: 2,
      });
      triGeo.rotateX(-Math.PI / 2);
      const triMesh = new THREE.Mesh(triGeo, slingStoneMat);
      triMesh.castShadow = true;
      triMesh.receiveShadow = true;
      this.scene.add(triMesh);

      // Tasteful medieval Romanian heraldic stained-glass inlay cap on each slingshot (left: crimson, right: cobalt)
      const capMat = new THREE.MeshStandardMaterial({
        color: s.side === 'left' ? '#9e222a' : '#1f4d94',
        emissive: s.side === 'left' ? '#4a0d12' : '#0c2246',
        emissiveIntensity: 0.55,
        roughness: 0.34,
        metalness: 0.25,
      });
      const capGeo = new THREE.ExtrudeGeometry(triShape, {
        depth: 0.03,
        bevelEnabled: false,
      });
      capGeo.rotateX(-Math.PI / 2);
      const capMesh = new THREE.Mesh(capGeo, capMat);
      capMesh.scale.set(0.84, 1, 0.84);
      const triCx = (s.ax + s.bx + s.cx) / 3;
      const triCz = (s.az + s.bz + s.cz) / 3;
      capMesh.position.set(triCx * 0.16, 0.455, triCz * 0.16);
      this.scene.add(capMesh);

      // Brass corner posts at the 3 vertices of each slingshot
      for (const [px, pz] of [
        [s.ax, s.az],
        [s.bx, s.bz],
        [s.cx, s.cz],
      ]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.52, 12), brassTrimMat);
        post.position.set(px, 0.26, pz);
        post.castShadow = true;
        this.scene.add(post);
      }

      // Luminous amber kicker face along the active diagonal edge (per-side for crisp hit flashes)
      const sideBandMat = slingBandMat.clone();
      this.slingshotBandMats.set(s.side, sideBandMat);
      const len = Math.hypot(s.bx - s.ax, s.bz - s.az);
      const mx = (s.ax + s.bx) * 0.5;
      const mz = (s.az + s.bz) * 0.5;
      const ang = Math.atan2(s.bx - s.ax, s.bz - s.az);
      const kickerBand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.26, len * 0.92), sideBandMat);
      kickerBand.position.set(mx + s.nx * 0.05, 0.24, mz + s.nz * 0.05);
      kickerBand.rotation.y = ang;
      this.scene.add(kickerBand);
    }

    // Distinct Inlane / Outlane Divider Rails, Brass Posts, and Angled Inlane Funnels to Flippers
    for (const d of TABLE_LAYOUT.laneDividers) {
      const dividerLen = d.zBottom - d.zTop;
      const dividerMidZ = (d.zTop + d.zBottom) * 0.5;
      const dividerRail = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.44, dividerLen),
        slingStoneMat
      );
      dividerRail.position.set(d.x, 0.22, dividerMidZ);
      dividerRail.castShadow = true;
      dividerRail.receiveShadow = true;
      this.scene.add(dividerRail);

      // Brass caps/posts at top and bottom of each Inlane/Outlane divider
      for (const pz of [d.zTop, d.zBottom]) {
        const capPost = new THREE.Mesh(
          new THREE.CylinderGeometry(0.12, 0.13, 0.54, 12),
          brassTrimMat
        );
        capPost.position.set(d.x, 0.27, pz);
        capPost.castShadow = true;
        this.scene.add(capPost);
      }

      // Lower inlane funnel feeding cleanly from the divider rail straight onto the flipper pivot
      const funnel = new THREE.Mesh(
        new THREE.BoxGeometry(d.funnelLen, 0.42, 0.12),
        slingStoneMat
      );
      funnel.position.set(d.funnelMidX, 0.21, d.funnelMidZ);
      funnel.rotation.y = d.funnelRotY;
      funnel.castShadow = true;
      funnel.receiveShadow = true;
      this.scene.add(funnel);
    }

    // 4 Lit Bottom Lane Rollover Indicators (Left Outlane, Left Inlane, Right Inlane, Right Outlane)
    for (const lane of TABLE_LAYOUT.bottomLanes) {
      const baseColor = lane.isOutlane ? '#d93829' : '#f2c14e';
      const glowColor = lane.isOutlane ? '#ff543d' : '#ffe17a';
      const rolloverMat = new THREE.MeshStandardMaterial({
        color: baseColor,
        emissive: glowColor,
        emissiveIntensity: lane.isOutlane ? 0.65 : 0.9,
        roughness: 0.28,
        metalness: 0.2,
      });
      this.laneRolloverMats.set(lane.id, rolloverMat);
      this.laneRolloverFlash.set(lane.id, 0);

      // Elongated glowing chevron/pill insert flush on the cobblestone lane floor
      const insert = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, 0.72), rolloverMat);
      insert.position.set(lane.x, 0.018, lane.z);
      this.scene.add(insert);

      // Brass rollover wire trigger bar
      const wire = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.04), brassTrimMat);
      wire.position.set(lane.x, 0.032, lane.z);
      this.scene.add(wire);
    }

    // 27 House Standup Targets lined up at every building/house along the inner playfield edges
    this.targetMaterials = [];
    this.targetGlowMaterials = [];
    this.targetLit = new Array(TABLE_LAYOUT.targets.length).fill(false);

    const frameMat = new THREE.MeshStandardMaterial({
      color: '#2c1f1a',
      roughness: 0.5,
      metalness: 0.42,
    });

    for (const t of TABLE_LAYOUT.targets) {
      const palette = WORD_COLORS[t.word];
      const isDracula = t.word === 'DRACULA';
      const tileTex = this.createLetterTileTexture(
        t.letter,
        isDracula ? '#481014' : '#1e161c',
        palette.glow,
        '#fff9e6'
      );

      const faceMat = new THREE.MeshStandardMaterial({
        map: tileTex,
        emissiveMap: tileTex,
        emissive: new THREE.Color(palette.glow),
        emissiveIntensity: isDracula ? 0.95 : 0.62,
        roughness: 0.30,
        metalness: 0.18,
      });

      const targetGroup = new THREE.Group();
      targetGroup.position.set(t.x, 0, t.z);
      targetGroup.rotation.y = t.rotY;

      // Wooden/iron backing shield
      const w = isDracula ? 0.58 : 0.50;
      const h = isDracula ? 0.66 : 0.54;
      const backing = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.15), frameMat);
      backing.position.set(0, h * 0.5, 0);
      backing.castShadow = true;
      targetGroup.add(backing);

      // Flush playfield glow insert rim & crown cap material (shared per target so top + floor light up together)
      const padMat = new THREE.MeshStandardMaterial({
        color: palette.base,
        emissive: palette.glow,
        emissiveIntensity: isDracula ? 0.90 : 0.55,
        roughness: 0.25,
        metalness: 0.25,
      });

      // Luminous colored top crown bar so side-wall targets are immediately visible from the overhead camera
      const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, 0.08, 0.20), padMat);
      crown.position.set(0, h + 0.03, 0.02);
      targetGroup.add(crown);

      // Front painted letter plate facing inward toward the playfield (+Z in local group)
      const face = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.88, h * 0.86), faceMat);
      face.position.set(0, h * 0.5, 0.08);
      targetGroup.add(face);

      // Overhead-readable letter tile mounted on a high-contrast glowing bezel directly in front of each target
      const floorOffsetZ = 0.38;
      const pad = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 0.02, 0.54), padMat);
      pad.position.set(0, 0.014, floorOffsetZ);
      targetGroup.add(pad);

      const floorLetter = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), faceMat);
      floorLetter.rotation.x = -Math.PI / 2;
      floorLetter.rotation.z = -t.rotY;
      floorLetter.position.set(0, 0.028, floorOffsetZ);
      targetGroup.add(floorLetter);

      this.scene.add(targetGroup);
      this.targetMaterials.push(faceMat);
      this.targetGlowMaterials.push(padMat);
    }
  }

  private buildDraculaFloorDisplay(): void {
    // Inlaid flush playfield D-R-A-C-U-L-A light strip positioned cleanly in the open upper-mid
    // corridor (z = -2.92, centered on x = -0.40) completely clear of Moldavian Alliance & ramps
    this.draculaFloorMats = [];
    const spacing = 0.45;
    const centerX = -0.40;
    const startX = centerX - ((DRACULA_WORD.length - 1) * spacing) / 2;
    const z = -2.92;

    // Unified dark-enamel & brass horizontal marquee bezel framing all 7 letters
    const barFrameMat = new THREE.MeshStandardMaterial({
      color: '#181114',
      roughness: 0.42,
      metalness: 0.55,
    });
    const barBrassMat = new THREE.MeshStandardMaterial({
      color: '#d9aa4b',
      emissive: '#5a3a08',
      emissiveIntensity: 0.35,
      roughness: 0.28,
      metalness: 0.85,
    });
    const barBezel = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.016, 0.58), barBrassMat);
    barBezel.position.set(centerX, 0.012, z);
    this.scene.add(barBezel);

    const barInset = new THREE.Mesh(new THREE.BoxGeometry(3.22, 0.018, 0.50), barFrameMat);
    barInset.position.set(centerX, 0.015, z);
    this.scene.add(barInset);

    for (let i = 0; i < DRACULA_WORD.length; i++) {
      const ch = DRACULA_WORD[i];
      const tex = this.createLetterTileTexture(ch, '#3a1014', '#e8b852', '#fff7dc');
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE.Color('#ff4838'),
        emissiveIntensity: 0.42,
        roughness: 0.30,
        metalness: 0.2,
      });
      const tile = new THREE.Mesh(new THREE.PlaneGeometry(0.41, 0.41), mat);
      tile.rotation.x = -Math.PI / 2;
      tile.position.set(startX + i * spacing, 0.027, z);
      this.scene.add(tile);
      this.draculaFloorMats.push(mat);
    }

    // Tower Gate unlock beacon ring right at the Tower Ramp archway entrance
    this.towerGateBeaconMat = new THREE.MeshStandardMaterial({
      color: '#ffaa2b',
      emissive: '#ff4b3a',
      emissiveIntensity: 0.35,
      roughness: 0.25,
    });
    const beacon = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.80, 24), this.towerGateBeaconMat);
    beacon.rotation.x = -Math.PI / 2;
    beacon.position.set(-0.4, 0.024, -4.85);
    this.scene.add(beacon);
  }

  private buildSilverAmulet(): void {
    const { x, z, radius } = TABLE_LAYOUT.amuletPos;
    // Dark obsidian outer collar for sharp separation from Town Square cobblestones
    const collar = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.56, radius * 0.66, 28),
      new THREE.MeshStandardMaterial({ color: '#1b1d24', roughness: 0.45, metalness: 0.65 })
    );
    collar.rotation.x = -Math.PI / 2;
    collar.position.set(x, 0.019, z);
    this.scene.add(collar);

    this.amuletRingMat = new THREE.MeshStandardMaterial({
      color: '#9db4cc',
      emissive: '#4c7fb8',
      emissiveIntensity: 0.42,
      roughness: 0.35,
      metalness: 0.78,
    });
    // Slightly tighter visual ring (0.58*radius) so it never clips the WHITBY ABBEY plaque above it
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.58, 0.058, 10, 28), this.amuletRingMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, 0.04, z);
    this.scene.add(ring);

    this.amuletDiscMat = new THREE.MeshStandardMaterial({
      color: '#4c627a',
      emissive: '#234a78',
      emissiveIntensity: 0.22,
      roughness: 0.55,
      metalness: 0.52,
    });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.48, radius * 0.48, 0.03, 24), this.amuletDiscMat);
    disc.position.set(x, 0.02, z);
    this.scene.add(disc);
  }

  private buildSilverStake(): void {
    const ss = TABLE_LAYOUT.silverStake;
    const root = new THREE.Group();
    root.position.set(ss.x, 0, ss.z);

    // Carved dark stone & silver-trimmed relic plinth
    const plinthMat = new THREE.MeshStandardMaterial({
      color: '#232834',
      roughness: 0.48,
      metalness: 0.42,
    });
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.40, 0.14, 8), plinthMat);
    plinth.position.y = 0.07;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    root.add(plinth);

    // Glowing silver-blue sanctuary ring flush around the pedestal
    this.silverStakeRingMat = new THREE.MeshStandardMaterial({
      color: '#d4ecff',
      emissive: '#6cc8ff',
      emissiveIntensity: 1.2,
      roughness: 0.22,
      metalness: 0.72,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.40, 0.56, 24), this.silverStakeRingMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.024;
    root.add(ring);

    // Sculpted Silver Stake (faceted silver spike + ornate medieval crossguard + pommel)
    this.silverStakePivot = new THREE.Group();
    this.silverStakePivot.position.set(0, 0.16, 0);

    this.silverStakeBladeMat = new THREE.MeshStandardMaterial({
      color: '#eef6ff',
      emissive: '#66b8ff',
      emissiveIntensity: 0.55,
      roughness: 0.14,
      metalness: 0.96,
    });
    const hiltMat = new THREE.MeshStandardMaterial({
      color: '#c9a248',
      emissive: '#4d3608',
      emissiveIntensity: 0.3,
      roughness: 0.25,
      metalness: 0.9,
    });

    // Tapered hexagonal silver stake blade pointing upward
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.72, 6), this.silverStakeBladeMat);
    blade.position.y = 0.46;
    blade.castShadow = true;
    this.silverStakePivot.add(blade);

    // Ornate crossguard & handle
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.08), hiltMat);
    guard.position.y = 0.12;
    this.silverStakePivot.add(guard);

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.052, 0.16, 8), plinthMat);
    grip.position.y = 0.04;
    this.silverStakePivot.add(grip);

    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), this.silverStakeBladeMat);
    pommel.position.y = -0.04;
    this.silverStakePivot.add(pommel);

    // Start angled slightly in cradle until secured upright for the townsfolk
    this.silverStakePivot.rotation.z = 0.28;
    root.add(this.silverStakePivot);

    this.scene.add(root);
  }

  public createBallMesh(): THREE.Mesh {
    const mat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#384b66',
      emissiveIntensity: 0.34,
      roughness: 0.13,
      metalness: 0.86,
    });
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(TABLE_LAYOUT.ballRadius, 20, 16),
      mat
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.renderOrder = 3;
    this.scene.add(mesh);
    return mesh;
  }

  public removeBallMesh(mesh: THREE.Mesh): void {
    this.scene.remove(mesh);
    mesh.geometry.dispose();
    (mesh.material as THREE.Material).dispose();
  }

  public flashBumper(id: number): void {
    if (id >= 0 && id < this.bumperFlash.length) {
      this.bumperFlash[id] = 1.0;
    }
  }

  public setTargetLit(id: number, lit: boolean): void {
    if (id >= 0 && id < this.targetLit.length) {
      this.targetLit[id] = lit;
      const isDracula = TABLE_LAYOUT.targets[id]?.word === 'DRACULA';
      const faceMat = this.targetMaterials[id];
      const padMat = this.targetGlowMaterials[id];
      if (faceMat) faceMat.emissiveIntensity = lit ? 2.6 : isDracula ? 0.95 : 0.62;
      if (padMat) padMat.emissiveIntensity = lit ? 2.8 : isDracula ? 0.90 : 0.55;
    }
  }

  public setDraculaLetterLit(idx: number, lit: boolean): void {
    const mat = this.draculaFloorMats[idx];
    if (mat) {
      mat.emissiveIntensity = lit ? 2.6 : 0.42;
    }
  }

  public setTowerUnlockedVisual(unlocked: boolean): void {
    this.towerUnlockedVisual = unlocked;
  }

  public setAmuletLevel(level: number): void {
    const boost = Math.max(0, level - 1);
    this.amuletRingMat.emissiveIntensity = 0.42 + boost * 0.25;
    this.amuletDiscMat.emissiveIntensity = 0.20 + boost * 0.16;
    this.centerPointLight.intensity = 1.6 + boost * 0.85;
  }

  public triggerLightning(
    intensity = 1.0,
    style: 'ambient' | 'ramp' | 'tower' | 'multiball' | 'story' = 'ambient'
  ): void {
    const clamped = Math.max(0.45, Math.min(1.6, intensity));
    this.lightningFlash = 1.0;
    this.lightningPeakIntensity = Math.max(this.lightningPeakIntensity * 0.5, clamped);
    const surge =
      style === 'multiball'
        ? 0.58
        : style === 'story'
          ? 0.46
          : style === 'tower'
            ? 0.42
            : style === 'ramp'
              ? 0.30
              : 0.22;
    this.stormEnergy = Math.min(1.0, this.stormEnergy + surge);

    // Choose 1 bolt for ambient/ramp, 2 bolts for tower/story, 3 bolts for multiball
    const count = this.lightningBolts.length;
    if (count > 0) {
      const boltCount = style === 'multiball' ? 3 : style === 'tower' || style === 'story' ? 2 : 1;
      const startIdx = Math.floor(Math.random() * count);
      for (let i = 0; i < count; i++) {
        const b = this.lightningBolts[i];
        const dist = (i - startIdx + count) % count;
        b.active = dist < boltCount;
        if (b.active) {
          b.group.position.x = b.baseX + (Math.random() - 0.5) * 2.2;
          b.group.scale.x = Math.random() > 0.5 ? 1 : -1;
        }
      }
    }
  }

  public setStoryAct(ballNumber: number): void {
    this.storyAct = Math.max(1, Math.min(3, ballNumber));
  }

  public triggerStoryBeat(
    theme: 'act' | 'mode' | 'multiball' | 'wizard' | 'epilogue' | 'hoard',
    intensity = 1.0
  ): void {
    this.storyBeatTheme = theme;
    this.storyBeatDuration = theme === 'multiball' || theme === 'wizard' ? 4.2 : theme === 'epilogue' ? 4.5 : 3.2;
    this.storyBeatTimer = this.storyBeatDuration;
    this.storyFogSwell = Math.min(1.0, Math.max(this.storyFogSwell, 0.72 * intensity));
    this.stormEnergy = Math.min(1.0, this.stormEnergy + (theme === 'multiball' ? 0.5 : 0.32) * intensity);
  }

  public surgeStorm(amount: number): void {
    this.stormEnergy = Math.max(0.12, Math.min(1.0, this.stormEnergy + amount));
  }

  public getStormIntensity(): number {
    return Number(this.stormEnergy.toFixed(2));
  }

  public isLightningActive(): boolean {
    return this.lightningFlash > 0.05;
  }

  public setBallistaState(loaded: boolean, aimAngle: number, timerFrac = 1): void {
    this.ballistaLoadedVisual = loaded;
    this.ballistaAimAngleVisual = aimAngle;
    this.ballistaTimerFracVisual = Math.max(0, Math.min(1, timerFrac));
  }

  public triggerBallistaFire(): void {
    this.ballistaRecoil = 1.0;
    this.ballistaFireFlash = 1.0;
  }

  public setMultiballVisual(active: boolean): void {
    this.multiballVisual = active;
    if (active) {
      this.stormEnergy = Math.max(this.stormEnergy, 0.92);
    }
  }

  public setRomaniMusicVisual(active: boolean): void {
    this.romaniMusicVisual = active;
  }

  public setNurembergFrenzyVisual(active: boolean): void {
    this.nurembergFrenzyVisual = active;
    if (active) {
      this.stormEnergy = Math.max(this.stormEnergy, 0.56);
    }
  }

  public setWallachianCampaignVisual(active: boolean): void {
    this.wallachianCampaignVisual = active;
    if (active) {
      this.stormEnergy = Math.max(this.stormEnergy, 0.72);
    }
  }

  public triggerNightOfTheLivingPulse(): void {
    this.nightOfTheLivingPulse = 1.0;
    this.stormEnergy = 1.0;
  }

  public triggerRavenSwoop(grabPos: THREE.Vector3, dropPos: THREE.Vector3): void {
    this.ravenAnim.active = true;
    this.ravenAnim.t = 0;
    this.ravenAnim.grabPos.copy(grabPos);
    this.ravenAnim.dropPos.copy(dropPos);
  }

  public flashLaneRollover(id: LaneId): void {
    this.laneRolloverFlash.set(id, 1.0);
  }

  public flashWell(): void {
    this.wellFlash = 1.0;
  }

  public setPilloryActive(active: boolean): void {
    this.pilloryActive = active;
  }

  public setSnareArmed(armed: boolean): void {
    this.snareArmed = armed;
  }

  public triggerSnareSnap(): void {
    this.snareSnapFlash = 1.0;
  }

  public setKickbackArmed(armed: boolean): void {
    this.kickbackArmed = armed;
  }

  public triggerKickbackVisual(): void {
    this.kickbackKickFlash = 1.0;
  }

  public setSpinnerAngle(angle: number): void {
    if (this.spinnerPivot) {
      this.spinnerPivot.rotation.x = angle;
    }
  }

  public setRightSpinnerAngle(angle: number): void {
    if (this.rightSpinnerPivot) {
      this.rightSpinnerPivot.rotation.x = angle;
    }
  }

  public flashSlingshot(side: 'left' | 'right'): void {
    this.slingshotFlash.set(side, 1.0);
  }

  public setUpperRolloverState(
    litMask: boolean[],
    activeSkillShotIdx: number,
    skillShotActive: boolean
  ): void {
    for (let i = 0; i < this.upperRolloverLit.length; i++) {
      this.upperRolloverLit[i] = Boolean(litMask[i]);
    }
    this.activeSkillShotIdx = activeSkillShotIdx;
    this.skillShotVisualActive = skillShotActive;
  }

  public flashSkillShotLane(idx: number): void {
    if (idx >= 0 && idx < this.upperRolloverFlash.length) {
      this.upperRolloverFlash[idx] = 1.6;
    }
  }

  public triggerShooterGateOpen(): void {
    this.shooterGateOpenTimer = 0.24;
    this.shooterGateTarget = 1.18; // swing open upward toward -Z
  }

  public setModernTransylvaniaBg(active: boolean): void {
    this.modernBgTarget = active ? 1 : 0;
  }

  public setMoldavianHits(hits: number): void {
    const clamped = Math.max(0, Math.min(5, hits));
    const litGems = clamped === 0 ? 0 : Math.min(3, Math.ceil((clamped / 5) * 3));
    this.moldavianHitsVisual = litGems;
    for (let i = 0; i < this.moldavianGemMats.length; i++) {
      const lit = i < litGems;
      const mat = this.moldavianGemMats[i];
      if (lit) {
        mat.color.setHex(0xffd25a);
        mat.emissive.setHex(0xff5228);
        mat.emissiveIntensity = 2.2;
      } else {
        mat.color.setHex(0x5a3a22);
        mat.emissive.setHex(0x281408);
        mat.emissiveIntensity = 0.3;
      }
    }
  }

  public flashMoldavianTarget(): void {
    this.moldavianFlash = 1.0;
  }

  public setWhitbyAbbeyState(lit: boolean, wizardActive: boolean): void {
    this.whitbyLitVisual = lit;
    this.wizardModeVisual = wizardActive;
  }

  public setSilverStakeSecured(secured: boolean): void {
    this.silverStakeSecuredVisual = secured;
  }

  public flashSilverStake(): void {
    this.silverStakeFlash = 1.0;
  }

  public setShotPriority(
    target: 'tower' | 'left' | 'right' | 'whitby' | 'stake' | 'spinner' | 'none'
  ): void {
    this.shotPriorityVisual = target;
  }

  public setTourHighlight(step: 0 | 1 | 2 | 3): void {
    const prev = this.tourHighlightStep;
    this.tourHighlightStep = step;
    if (prev !== 0 && step === 0) {
      // Restore normal DRACULA target & floor letter intensities
      for (let i = 0; i < TABLE_LAYOUT.targets.length; i++) {
        if (TABLE_LAYOUT.targets[i].word === 'DRACULA') {
          this.setTargetLit(i, this.targetLit[i]);
        }
      }
      for (let i = 0; i < this.draculaFloorMats.length; i++) {
        const tg = TABLE_LAYOUT.targets.find((t) => t.word === 'DRACULA' && t.wordIndex === i);
        const lit = tg ? this.targetLit[tg.id] : false;
        this.setDraculaLetterLit(i, lit);
      }
    }
  }

  public updateTownsfolkVisual(
    index: number,
    x: number,
    z: number,
    facingYaw: number,
    knockedDown: boolean,
    hitFlash: number,
    elapsed: number
  ): void {
    const v = this.townsfolkVisuals[index];
    if (!v) return;
    v.root.position.set(x, 0, z);
    v.figurePivot.rotation.y = facingYaw;
    const targetTilt = knockedDown ? -Math.PI * 0.48 : 0;
    v.figurePivot.rotation.x += (targetTilt - v.figurePivot.rotation.x) * 0.22;
    // Realistic grounded human stride (subtle weight shift instead of cartoonish hop)
    v.figurePivot.position.y = knockedDown ? 0.06 : Math.abs(Math.sin(elapsed * 4.5 + index)) * 0.014;
    v.figurePivot.rotation.z = knockedDown ? 0 : Math.sin(elapsed * 4.5 + index) * 0.035;

    if (v.flameMesh) {
      const fScale = knockedDown ? 0.25 : 0.85 + Math.sin(elapsed * 18.0 + index * 2.0) * 0.18;
      v.flameMesh.scale.setScalar(fScale);
    }

    if (knockedDown) {
      v.ringMat.color.setHex(0x4a3d38);
      v.ringMat.emissive.setHex(0x2a1a14);
      v.ringMat.emissiveIntensity = 0.2 + hitFlash * 2.2;
    } else {
      v.ringMat.color.setHex(0xd94d34);
      v.ringMat.emissive.setHex(0xc8341c);
      v.ringMat.emissiveIntensity = 0.9 + Math.sin(elapsed * 5.0 + index) * 0.3 + hitFlash * 2.4;
    }
  }

  public updateVisuals(
    dt: number,
    elapsed: number,
    leftAngle: number,
    rightAngle: number,
    upperAngle: number,
    plungerCharge: number
  ): void {
    this.leftFlipperGroup.rotation.y = -leftAngle;
    this.rightFlipperGroup.rotation.y = -rightAngle;
    this.upperFlipperGroup.rotation.y = -upperAngle;
    this.plungerMesh.position.z = 8.45 + plungerCharge * 0.65;

    // One-way launch lane gate spring animation
    if (this.shooterGateOpenTimer > 0) {
      this.shooterGateOpenTimer = Math.max(0, this.shooterGateOpenTimer - dt);
      if (this.shooterGateOpenTimer <= 0) {
        this.shooterGateTarget = 0;
      }
    }
    const gateLerp = Math.min(1, dt * (this.shooterGateTarget > 0.1 ? 24 : 11));
    this.shooterGateAngle += (this.shooterGateTarget - this.shooterGateAngle) * gateLerp;
    if (this.shooterGatePivot) {
      this.shooterGatePivot.rotation.x = this.shooterGateAngle;
    }

    // Slingshot kicker band flash decay
    for (const side of ['left', 'right'] as const) {
      const cur = this.slingshotFlash.get(side) ?? 0;
      const next = Math.max(0, cur - dt * 5.0);
      this.slingshotFlash.set(side, next);
      const mat = this.slingshotBandMats.get(side);
      if (mat) {
        mat.emissiveIntensity = 0.55 + next * 2.8;
      }
    }

    // Upper Arch Skill Shot & Bonus-X Rollover Lane visuals with bold spotlight/pulse/marker
    for (let i = 0; i < this.upperRolloverMats.length; i++) {
      this.upperRolloverFlash[i] = Math.max(0, this.upperRolloverFlash[i] - dt * 2.4);
      const flash = this.upperRolloverFlash[i];
      const isSkillTarget =
        this.tourHighlightStep === 0 && this.skillShotVisualActive && i === this.activeSkillShotIdx;
      const isSkillWindowOther =
        this.tourHighlightStep === 0 && this.skillShotVisualActive && i !== this.activeSkillShotIdx;
      const isLit = this.upperRolloverLit[i];
      const coreMat = this.upperRolloverMats[i];
      const ringMat = this.skillShotRingMats[i];
      const pulseEntry = this.skillShotPulseMeshes[i];
      const beamEntry = this.skillShotBeamMeshes[i];
      const markerEntry = this.skillShotMarkerMeshes[i];

      if (coreMat) {
        if (isSkillTarget) {
          coreMat.color.setHex(0x88ffc0);
          coreMat.emissive.setHex(0x2eff8c);
          coreMat.emissiveIntensity = 2.4 + Math.sin(elapsed * 10.5) * 1.15 + flash * 2.0;
        } else if (isSkillWindowOther) {
          coreMat.color.setHex(0xffd275);
          coreMat.emissive.setHex(0xd99426);
          coreMat.emissiveIntensity = 0.78 + Math.sin(elapsed * 4.0 + i) * 0.22 + flash * 1.6;
        } else if (isLit) {
          coreMat.color.setHex(0xffe17a);
          coreMat.emissive.setHex(0xffb830);
          coreMat.emissiveIntensity = 1.9 + flash * 1.6;
        } else {
          coreMat.color.setHex(0x7c6138);
          coreMat.emissive.setHex(0x543c18);
          coreMat.emissiveIntensity = 0.35 + flash * 1.8;
        }
      }

      if (ringMat) {
        if (isSkillTarget) {
          ringMat.color.setHex(0x9affcc);
          ringMat.emissive.setHex(0x24ff86);
          ringMat.emissiveIntensity = 2.6 + Math.sin(elapsed * 11.5) * 1.3 + flash * 2.2;
        } else if (isSkillWindowOther) {
          ringMat.color.setHex(0xd4a448);
          ringMat.emissive.setHex(0xb87e1c);
          ringMat.emissiveIntensity = 0.65 + flash * 1.8;
        } else if (flash > 0.05) {
          ringMat.color.setHex(0xffe17a);
          ringMat.emissive.setHex(0xffc940);
          ringMat.emissiveIntensity = flash * 2.2;
        } else {
          ringMat.color.setHex(0x524432);
          ringMat.emissive.setHex(0x2e2316);
          ringMat.emissiveIntensity = isLit ? 0.65 : 0.16;
        }
      }

      if (pulseEntry) {
        if (isSkillTarget) {
          const wave = (elapsed * 1.35) % 1.0;
          const sc = 0.85 + wave * 1.35;
          pulseEntry.mesh.scale.set(sc, sc, 1);
          pulseEntry.mat.opacity = (1.0 - wave) * 0.78;
        } else {
          pulseEntry.mat.opacity = 0.0;
        }
      }

      if (beamEntry) {
        if (isSkillTarget) {
          const beamPulse = 0.24 + Math.sin(elapsed * 8.0) * 0.10;
          beamEntry.mat.opacity = beamPulse;
          const bScale = 0.96 + Math.sin(elapsed * 6.0) * 0.08;
          beamEntry.mesh.scale.set(bScale, 1.0, bScale);
        } else {
          beamEntry.mat.opacity = 0.0;
        }
      }

      if (markerEntry) {
        if (isSkillTarget) {
          markerEntry.mat.opacity = 0.95;
          markerEntry.mat.emissiveIntensity = 1.9 + Math.sin(elapsed * 11.0) * 0.7;
          markerEntry.mesh.position.y = markerEntry.baseY + Math.sin(elapsed * 7.5) * 0.22;
          markerEntry.mesh.rotation.y = elapsed * 2.8;
        } else {
          markerEntry.mat.opacity = 0.0;
          markerEntry.mat.emissiveIntensity = 0.0;
        }
      }
    }

    // Pooled accent PointLight: drives either Table Tour spotlight or active Skill Shot spotlight
    if (this.tourHighlightStep === 1) {
      // Tour Stop 1: Spell DRACULA (sweep warm crimson-gold spotlight across DRACULA targets & floor strip)
      const sweepX = Math.sin(elapsed * 2.6) * 3.6;
      this.accentPointLight.color.setHex(0xff5238);
      this.accentPointLight.position.set(sweepX, 2.2, -1.7);
      this.accentPointLight.intensity = 12.0 + Math.sin(elapsed * 10.0) * 3.0;
      const dracPulse = 2.0 + Math.sin(elapsed * 11.0) * 1.2;
      for (let i = 0; i < TABLE_LAYOUT.targets.length; i++) {
        if (TABLE_LAYOUT.targets[i].word === 'DRACULA') {
          if (this.targetMaterials[i]) this.targetMaterials[i].emissiveIntensity = dracPulse;
          if (this.targetGlowMaterials[i]) this.targetGlowMaterials[i].emissiveIntensity = dracPulse + 0.5;
        }
      }
      for (const fm of this.draculaFloorMats) {
        fm.emissiveIntensity = dracPulse;
      }
    } else if (this.tourHighlightStep === 2) {
      // Tour Stop 2: Lock Balls (Caves & Pillory Stocks)
      const sweepX = Math.sin(elapsed * 2.4) * 2.5 - 0.4;
      this.accentPointLight.color.setHex(0xffb840);
      this.accentPointLight.position.set(sweepX, 2.1, 1.45);
      this.accentPointLight.intensity = 12.5 + Math.sin(elapsed * 10.0) * 3.5;
    } else if (this.tourHighlightStep === 3) {
      // Tour Stop 3: Clock Tower & Multiball
      this.accentPointLight.color.setHex(0xff6b2e);
      this.accentPointLight.position.set(-0.4, 2.8, -5.6);
      this.accentPointLight.intensity = 13.0 + Math.sin(elapsed * 12.0) * 3.5;
    } else if (this.skillShotVisualActive) {
      const targetDef = TABLE_LAYOUT.upperRollovers[this.activeSkillShotIdx];
      if (targetDef) {
        this.accentPointLight.color.setHex(0x4eff9e);
        this.accentPointLight.position.set(targetDef.x, 1.55, targetDef.z);
        this.accentPointLight.intensity = 8.5 + Math.sin(elapsed * 10.5) * 3.0;
      }
    } else if (this.wallachianCampaignVisual) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 11.0);
      this.accentPointLight.color.setHex(pulse > 0.5 ? 0xffb838 : 0xff3c24);
      this.accentPointLight.position.set(Math.sin(elapsed * 2.8) * 2.2 - 0.4, 2.6, -4.6);
      this.accentPointLight.intensity = 12.0 + pulse * 5.0;
    } else if (this.nurembergFrenzyVisual) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 12.5);
      this.accentPointLight.color.setHex(pulse > 0.5 ? 0xff5a22 : 0xffa62b);
      this.accentPointLight.position.set(Math.sin(elapsed * 3.4) * 2.4 - 0.3, 2.3, -5.2);
      this.accentPointLight.intensity = 11.5 + pulse * 4.5;
    } else {
      this.accentPointLight.intensity = 0.0;
    }

    // Cave glow rings pulse (extra bright during Tour Stop 2)
    for (let i = 0; i < this.caveRingMats.length; i++) {
      this.caveRingMats[i].emissiveIntensity =
        this.tourHighlightStep === 2
          ? 2.8 + Math.sin(elapsed * 12.0 + i) * 1.1
          : 1.25 + Math.sin(elapsed * 3.4 + i) * 0.3;
    }

    // Lane rollover flash decay
    for (const lane of TABLE_LAYOUT.bottomLanes) {
      const cur = this.laneRolloverFlash.get(lane.id) ?? 0;
      const next = Math.max(0, cur - dt * 2.2);
      this.laneRolloverFlash.set(lane.id, next);
      const mat = this.laneRolloverMats.get(lane.id);
      if (mat) {
        const base = lane.isOutlane ? 0.65 : 0.9;
        mat.emissiveIntensity = base + next * 2.4;
      }
    }

    // Bumper scale pop & decay (base scale 0.68, punchy pop to match lively Brașov bumper kick)
    for (let i = 0; i < this.bumperRoots.length; i++) {
      if (this.bumperFlash[i] > 0) {
        this.bumperFlash[i] = Math.max(0, this.bumperFlash[i] - dt * 6.0);
        const s = 0.68 + this.bumperFlash[i] * 0.18;
        this.bumperRoots[i].scale.set(s, 0.68 + this.bumperFlash[i] * 0.09, s);
      }
    }

    // Town Well flash
    if (this.wellFlash > 0) {
      this.wellFlash = Math.max(0, this.wellFlash - dt * 4.5);
      if (this.wellRoot) {
        const ws = 0.56 + this.wellFlash * 0.06;
        this.wellRoot.scale.set(ws, 0.56 + this.wellFlash * 0.04, ws);
      }
    }
    if (this.wellRingMat) {
      this.wellRingMat.emissiveIntensity = 0.75 + Math.sin(elapsed * 3.2) * 0.2 + this.wellFlash * 2.4;
    }

    // Pillory trap feedback (extra bright during Tour Stop 2)
    if (this.pilloryRingMat) {
      this.pilloryRingMat.emissiveIntensity =
        this.pilloryActive || this.tourHighlightStep === 2
          ? 2.6 + Math.sin(elapsed * 14.0) * 1.0
          : 0.8 + Math.sin(elapsed * 3.8) * 0.25;
    }
    if (this.pilloryRoot) {
      this.pilloryRoot.rotation.z = this.pilloryActive ? Math.sin(elapsed * 36.0) * 0.07 : 0;
    }

    // Iron Jaw Snare trap animation
    if (this.snareSnapFlash > 0) {
      this.snareSnapFlash = Math.max(0, this.snareSnapFlash - dt * 3.2);
    }
    if (this.snareLeftJaw && this.snareRightJaw) {
      const snapAngle = this.snareSnapFlash > 0 ? 1.15 * this.snareSnapFlash : this.snareArmed ? 0.12 : 0.75;
      this.snareLeftJaw.rotation.x = Math.PI / 2 - snapAngle;
      this.snareRightJaw.rotation.x = -Math.PI / 2 + snapAngle;
    }
    if (this.snareRingMat) {
      if (this.snareArmed) {
        this.snareRingMat.color.setHex(0xff6038);
        this.snareRingMat.emissive.setHex(0xff3b1f);
        this.snareRingMat.emissiveIntensity = 1.0 + Math.sin(elapsed * 5.0) * 0.35 + this.snareSnapFlash * 2.2;
      } else {
        this.snareRingMat.color.setHex(0x4d3f3a);
        this.snareRingMat.emissive.setHex(0x281e1a);
        this.snareRingMat.emissiveIntensity = 0.25 + this.snareSnapFlash * 2.0;
      }
    }

    // Left Outlane Kickback (single-use until re-armed by spelling full DRACULA)
    if (this.kickbackKickFlash > 0) {
      this.kickbackKickFlash = Math.max(0, this.kickbackKickFlash - dt * 4.0);
    }
    const showOutlaneSave = this.kickbackArmed || this.kickbackKickFlash > 0.02;
    if (this.kickbackPlate && this.kickbackMat) {
      this.kickbackPlate.visible = showOutlaneSave;
      if (this.kickbackFrame) this.kickbackFrame.visible = showOutlaneSave;
      if (this.kickbackPlateRight) this.kickbackPlateRight.visible = false;
      if (this.kickbackFrameRight) this.kickbackFrameRight.visible = false;

      const liftY = 0.025 + this.kickbackKickFlash * 0.22;
      const tiltX = -this.kickbackKickFlash * 0.45;
      this.kickbackPlate.position.y = liftY;
      this.kickbackPlate.rotation.x = tiltX;
      if (this.kickbackArmed) {
        this.kickbackMat.color.setHex(0x42d97b);
        this.kickbackMat.emissive.setHex(0x28c45e);
        this.kickbackMat.emissiveIntensity = 1.15 + Math.sin(elapsed * 5.0) * 0.35;
      } else {
        this.kickbackMat.color.setHex(0xffd25a);
        this.kickbackMat.emissive.setHex(0xff9828);
        this.kickbackMat.emissiveIntensity = this.kickbackKickFlash * 2.6;
      }
    }

    // Aimable Side Tower Guard's Ballista visuals (swivel, recoil, aim beam & reticle)
    if (this.ballistaRecoil > 0) {
      this.ballistaRecoil = Math.max(0, this.ballistaRecoil - dt * 5.5);
    }
    if (this.ballistaFireFlash > 0) {
      this.ballistaFireFlash = Math.max(0, this.ballistaFireFlash - dt * 7.0);
    }
    if (this.ballistaTurretPivot) {
      // Smooth idle sway when unloaded; crisp direct aim tracking when loaded
      const targetAngle = this.ballistaLoadedVisual
        ? this.ballistaAimAngleVisual
        : Math.sin(elapsed * 0.65) * 0.14;
      const lerpRate = this.ballistaLoadedVisual ? 22 : 4;
      this.ballistaTurretPivot.rotation.y +=
        (targetAngle - this.ballistaTurretPivot.rotation.y) * Math.min(1, dt * lerpRate);
    }
    if (this.ballistaRecoilGroup) {
      this.ballistaRecoilGroup.position.x = this.ballistaRecoil * 0.24;
    }
    if (this.ballistaMuzzleFlashMat) {
      this.ballistaMuzzleFlashMat.opacity = this.ballistaFireFlash * 0.92;
    }
    if (this.ballistaCaptureRingMat) {
      if (this.ballistaLoadedVisual) {
        const urgency = this.ballistaTimerFracVisual < 0.28 ? 16.0 : 9.0;
        this.ballistaCaptureRingMat.color.setHex(0xffe078);
        this.ballistaCaptureRingMat.emissive.setHex(0xff5224);
        this.ballistaCaptureRingMat.emissiveIntensity = 2.0 + Math.sin(elapsed * urgency) * 1.0;
      } else {
        this.ballistaCaptureRingMat.color.setHex(0xffbe4a);
        this.ballistaCaptureRingMat.emissive.setHex(0xe87b1c);
        this.ballistaCaptureRingMat.emissiveIntensity =
          0.95 + Math.sin(elapsed * 3.6) * 0.3 + this.ballistaFireFlash * 2.2;
      }
    }
    if (
      this.ballistaAimBeamMat &&
      this.ballistaReticleRingMat &&
      this.ballistaReticleCrossMat &&
      this.ballistaReticleGroup
    ) {
      if (this.ballistaLoadedVisual) {
        const pulse = 0.72 + 0.28 * Math.sin(elapsed * (this.ballistaTimerFracVisual < 0.28 ? 18.0 : 10.0));
        this.ballistaAimBeamMat.opacity = 0.76 * pulse;
        this.ballistaReticleRingMat.opacity = 0.88 * pulse;
        this.ballistaReticleCrossMat.opacity = 0.82 * pulse;
        const retScale = 0.92 + 0.14 * Math.sin(elapsed * 9.0);
        this.ballistaReticleGroup.scale.set(retScale, 1, retScale);
        this.ballistaReticleGroup.rotation.y = elapsed * 2.2;
      } else {
        this.ballistaAimBeamMat.opacity = 0.0;
        this.ballistaReticleRingMat.opacity = 0.0;
        this.ballistaReticleCrossMat.opacity = 0.0;
      }
    }

    // Dynamic Lightning Storm Flash (Directional burst + Jagged Sky Bolts + Sheet Flash)
    const actStormFloor = this.storyAct === 3 ? 0.36 : this.storyAct === 2 ? 0.24 : 0.14;
    const targetStormFloor = this.multiballVisual
      ? 0.88
      : this.wallachianCampaignVisual
        ? Math.max(0.62, actStormFloor)
        : this.nurembergFrenzyVisual
          ? Math.max(0.48, actStormFloor)
          : this.towerUnlockedVisual
            ? Math.max(0.40, actStormFloor)
            : actStormFloor;
    if (this.stormEnergy > targetStormFloor) {
      this.stormEnergy = Math.max(targetStormFloor, this.stormEnergy - dt * 0.14);
    } else {
      this.stormEnergy = Math.min(targetStormFloor, this.stormEnergy + dt * 0.55);
    }

    // Story beat atmospheric pulse & fog swell
    let storyEnvelope = 0;
    if (this.storyBeatTimer > 0) {
      this.storyBeatTimer = Math.max(0, this.storyBeatTimer - dt);
      const frac = 1.0 - this.storyBeatTimer / Math.max(0.1, this.storyBeatDuration);
      // Fast dramatic rise, held mood, smooth theatrical fade
      storyEnvelope = frac < 0.14 ? frac / 0.14 : Math.max(0, 1.0 - (frac - 0.14) / 0.86);
    }
    if (this.storyFogSwell > 0) {
      this.storyFogSwell = Math.max(0, this.storyFogSwell - dt * 0.24);
    }

    // Smooth Act & Story Beat lighting shifts (clamped high enough so playfield & ball always pop)
    if (this.hemiLight && this.keyLight) {
      if (this.storyAct === 3) {
        this.targetHemiSky.set('#f2d6c8');
        this.targetHemiGround.set('#9c6648');
        this.targetKeyColor.set('#ffe4c4');
      } else if (this.storyAct === 2) {
        this.targetHemiSky.set('#c8dcf4');
        this.targetHemiGround.set('#8c7058');
        this.targetKeyColor.set('#e8efff');
      } else {
        this.targetHemiSky.set('#e4f2ff');
        this.targetHemiGround.set('#a87c52');
        this.targetKeyColor.set('#fff4dc');
      }

      if (this.wallachianCampaignVisual) {
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * 7.5);
        this.storyTintColor.set(pulse > 0.5 ? '#ffca78' : '#ff8c66');
        this.targetKeyColor.lerp(this.storyTintColor, 0.36);
        this.targetHemiSky.lerp(this.storyTintColor, 0.28);
      } else if (this.nurembergFrenzyVisual) {
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * 8.5);
        this.storyTintColor.set(pulse > 0.5 ? '#ff9d4a' : '#ff6642');
        this.targetKeyColor.lerp(this.storyTintColor, 0.40);
        this.targetHemiSky.lerp(this.storyTintColor, 0.32);
      }

      if (storyEnvelope > 0.01) {
        if (this.storyBeatTheme === 'multiball') {
          this.storyTintColor.set('#ffb89e');
        } else if (this.storyBeatTheme === 'wizard' || this.storyBeatTheme === 'epilogue') {
          this.storyTintColor.set('#ffe0a8');
        } else if (this.storyBeatTheme === 'hoard') {
          this.storyTintColor.set('#ffd27a');
        } else if (this.storyBeatTheme === 'mode') {
          this.storyTintColor.set('#c4e0ff');
        } else {
          this.storyTintColor.set('#d2d8ff');
        }
        this.targetKeyColor.lerp(this.storyTintColor, storyEnvelope * 0.42);
        this.targetHemiSky.lerp(this.storyTintColor, storyEnvelope * 0.30);
      }

      const lightLerp = Math.min(1, dt * 2.4);
      this.hemiLight.color.lerp(this.targetHemiSky, lightLerp);
      this.hemiLight.groundColor.lerp(this.targetHemiGround, lightLerp);
      this.keyLight.color.lerp(this.targetKeyColor, lightLerp);

      // Subtle dramatic dip during fog swell, balanced by readable minimum floor
      const actHemi = this.storyAct === 2 ? 1.76 : this.storyAct === 3 ? 1.84 : 1.92;
      const actKey = this.storyAct === 2 ? 2.42 : this.storyAct === 3 ? 2.55 : 2.65;
      const dramaDip = storyEnvelope * 0.24;
      this.hemiLight.intensity += (Math.max(1.48, actHemi - dramaDip * 0.7) - this.hemiLight.intensity) * lightLerp;
      this.keyLight.intensity += (Math.max(2.08, actKey - dramaDip) - this.keyLight.intensity) * lightLerp;
    }

    let boltFlicker = 0;
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.35);
      // Realistic double-strike flicker envelope
      if (this.lightningFlash > 0.78) {
        boltFlicker = 1.0;
      } else if (this.lightningFlash > 0.62) {
        boltFlicker = 0.22;
      } else if (this.lightningFlash > 0.44) {
        boltFlicker = 0.88;
      } else {
        boltFlicker = Math.max(0, (this.lightningFlash / 0.44) * 0.65);
      }
      this.lightningLight.intensity = boltFlicker * 3.2 * this.lightningPeakIntensity;
    } else {
      this.lightningLight.intensity = 0;
      this.lightningPeakIntensity = 1.0;
    }

    for (const bolt of this.lightningBolts) {
      if (bolt.active && boltFlicker > 0.01) {
        bolt.coreMat.opacity = Math.min(1.0, boltFlicker * 1.15);
        bolt.haloMat.opacity = Math.min(0.75, boltFlicker * 0.65 * this.lightningPeakIntensity);
      } else {
        bolt.coreMat.opacity = 0.0;
        bolt.haloMat.opacity = 0.0;
      }
    }
    if (this.skyFlashMat) {
      this.skyFlashMat.opacity = Math.min(0.85, boltFlicker * 0.68 * this.lightningPeakIntensity);
    }

    // Atmospheric Drifting Fog Wisps & Dynamic Scene Fog Density/Color
    const fogWindScale = 1.0 + this.stormEnergy * 1.65 + this.storyFogSwell * 0.9;
    for (const w of this.fogWisps) {
      const driftX = Math.sin(elapsed * 0.22 * fogWindScale + w.phase) * 2.2 +
        Math.cos(elapsed * 0.11 * fogWindScale + w.phase * 1.7) * 0.85;
      const driftZ = Math.cos(elapsed * 0.18 * fogWindScale + w.phase) * 0.75;
      w.mesh.position.x = w.baseX + driftX * Math.sign(w.speedX || 1);
      w.mesh.position.z = w.baseZ + driftZ * (w.isBackdrop ? 0.35 : 1.0);
      if (w.isBackdrop) {
        w.mesh.position.y = w.baseY + Math.sin(elapsed * 0.45 + w.phase) * 0.32;
      } else {
        w.mesh.rotation.z = Math.sin(elapsed * 0.15 + w.phase) * 0.25;
      }
      // Subtle on playfield so ball & targets stay crisp; surges dramatically in backdrop & story beats
      const energyBoost = w.isBackdrop
        ? 1.0 + this.stormEnergy * 1.35 + this.storyFogSwell * 0.85
        : 1.0 + this.stormEnergy * 0.65 + this.storyFogSwell * 0.25;
      const lightningBoost = boltFlicker * (w.isBackdrop ? 0.36 : 0.10);
      const maxOp = w.isBackdrop ? 0.58 : 0.20;
      w.mat.opacity = Math.min(maxOp, w.baseOpacity * energyBoost + lightningBoost);
    }

    // Rolling spectral fog across the lower playfield (billows & illuminates on lightning strikes)
    const instantFlash = boltFlicker * this.lightningPeakIntensity;
    if (instantFlash > this.spectralFogFlash) {
      this.spectralFogFlash = Math.min(1.45, instantFlash);
    } else if (this.spectralFogFlash > 0) {
      this.spectralFogFlash = Math.max(0, this.spectralFogFlash - dt * 1.35);
    }
    const spectralFlash = Math.max(instantFlash, this.spectralFogFlash);
    const spectralBillow =
      0.022 + this.stormEnergy * 0.024 + spectralFlash * 0.055 + (this.multiballVisual ? 0.018 : 0);
    for (const mat of this.spectralFogMats) {
      mat.uniforms.uTime.value = elapsed;
      mat.uniforms.uLightning.value = spectralFlash;
      mat.uniforms.uStorm.value = this.stormEnergy;
      mat.uniforms.uBillow.value = spectralBillow;
    }

    if (this.nightOfTheLivingPulse > 0) {
      this.nightOfTheLivingPulse = Math.max(0, this.nightOfTheLivingPulse - dt * 0.28);
    }

    if (this.scene.fog instanceof THREE.FogExp2) {
      const baseDensity = 0.0062 + this.stormEnergy * 0.0056 + this.storyFogSwell * 0.0042;
      this.scene.fog.density = Math.min(0.0155, baseDensity);
      this.workingFogColor.copy(this.medievalFogColor);
      if (this.storyAct === 2) {
        this.workingFogColor.lerp(this.act2FogColor, 0.45);
      } else if (this.storyAct === 3) {
        this.workingFogColor.lerp(this.act3FogColor, 0.42);
      }
      if (this.modernBgBlend > 0.001) {
        this.workingFogColor.lerp(this.modernFogColor, this.modernBgBlend);
      }
      const stormTargetCol =
        this.nightOfTheLivingPulse > 0.05
          ? this.eerieFogColor
          : this.multiballVisual
            ? this.multiballFogColor
            : this.stormFogColor;
      this.workingFogColor.lerp(stormTargetCol, this.stormEnergy * 0.56);
      if (boltFlicker > 0.02) {
        this.workingFogColor.lerp(this.lightningTintColor, Math.min(0.65, boltFlicker * 0.55));
      }
      this.scene.fog.color.copy(this.workingFogColor);
    }

    // Tower lantern & unlocked beacon glow (also blazes during Tour Stop 3, Night of the Living & lightning)
    if (this.nightOfTheLivingPulse > 0.05) {
      const eeriePulse = 0.5 + 0.5 * Math.sin(elapsed * 14.0);
      this.towerPointLight.color.setHex(
        boltFlicker > 0.5 ? 0xb8ffec : eeriePulse > 0.5 ? 0x3cffb4 : 0x9c4dff
      );
      this.towerPointLight.intensity = 18.0 + eeriePulse * 12.0 + boltFlicker * 12.0;
      this.towerGateBeaconMat.emissiveIntensity = 2.0 + eeriePulse * 2.0;
    } else if (this.multiballVisual || this.tourHighlightStep === 3) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 12.0);
      this.towerPointLight.color.setHex(
        boltFlicker > 0.55 ? 0xcce8ff : pulse > 0.5 ? 0xff4228 : 0xffb240
      );
      this.towerPointLight.intensity = 16.0 + pulse * 10.0 + boltFlicker * 12.0;
      this.towerGateBeaconMat.emissiveIntensity = 1.8 + pulse * 1.8;
    } else if (this.towerUnlockedVisual) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 8.0);
      this.towerPointLight.color.setHex(boltFlicker > 0.55 ? 0xcce8ff : 0xff5a36);
      this.towerPointLight.intensity = 14.0 + pulse * 6.0 + boltFlicker * 10.0;
      this.towerGateBeaconMat.emissiveIntensity = 1.4 + pulse * 1.6;
    } else if (this.wallachianCampaignVisual) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 10.5);
      this.towerPointLight.color.setHex(
        boltFlicker > 0.55 ? 0xcce8ff : pulse > 0.5 ? 0xffc84a : 0xff4628
      );
      this.towerPointLight.intensity = 15.0 + pulse * 8.0 + boltFlicker * 10.0;
      this.towerGateBeaconMat.emissiveIntensity = 1.6 + pulse * 1.6;
    } else if (this.nurembergFrenzyVisual) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 11.5);
      this.towerPointLight.color.setHex(
        boltFlicker > 0.55 ? 0xcce8ff : pulse > 0.5 ? 0xff6b24 : 0xffaa32
      );
      this.towerPointLight.intensity = 14.0 + pulse * 7.0 + boltFlicker * 10.0;
      this.towerGateBeaconMat.emissiveIntensity = 1.3 + pulse * 1.4;
    } else {
      this.towerPointLight.color.setHex(boltFlicker > 0.55 ? 0xcce8ff : 0xff9a38);
      this.towerPointLight.intensity = 6.5 + Math.sin(elapsed * 5.2) * 1.0 + boltFlicker * 7.0;
      this.towerGateBeaconMat.emissiveIntensity = 0.30 + boltFlicker * 0.70;
    }

    // Festive Romanian textile shimmer during Carpathian Revelry (Romani Music Bonus)
    if (this.textileBannerMats.length > 0) {
      const targetEmissive = this.romaniMusicVisual
        ? 0.42 + Math.sin(elapsed * 9.5) * 0.24
        : 0.18;
      for (const mat of this.textileBannerMats) {
        mat.emissiveIntensity = targetEmissive;
      }
    }

    // Ramp chevron pulsing (during Multiball, ONLY the Clock Tower Ramp strobes as the Jackpot shot!)
    this.rampChevrons.forEach((mat, id) => {
      const isPriority =
        this.shotPriorityVisual === id ||
        this.wallachianCampaignVisual ||
        this.nurembergFrenzyVisual ||
        (id === 'tower' && (this.towerUnlockedVisual || this.multiballVisual));
      if (isPriority) {
        mat.emissiveIntensity = 2.4 + Math.sin(elapsed * 11.0) * 1.2;
      } else {
        const phase = id === 'tower' ? 0 : id === 'left' ? 2.1 : 4.2;
        mat.emissiveIntensity = 1.25 + Math.sin(elapsed * 4.5 + phase) * 0.50;
      }
    });

    // Raven companion animation
    if (this.ravenRoot) {
      if (this.ravenAnim.active) {
        this.ravenAnim.t += dt;
        const u = Math.min(1, this.ravenAnim.t / this.ravenAnim.duration);
        if (u < 0.45) {
          const k = u / 0.45;
          this.ravenRoot.position.lerpVectors(this.ravenPerch, this.ravenAnim.grabPos, k);
          this.ravenRoot.position.y += Math.sin(k * Math.PI) * 1.2;
        } else if (u < 0.82) {
          const k = (u - 0.45) / 0.37;
          this.ravenRoot.position.lerpVectors(this.ravenAnim.grabPos, this.ravenAnim.dropPos, k);
          this.ravenRoot.position.y += Math.sin(k * Math.PI) * 1.6;
        } else {
          const k = (u - 0.82) / 0.18;
          this.ravenRoot.position.lerpVectors(this.ravenAnim.dropPos, this.ravenPerch, k);
        }
        this.ravenRoot.rotation.z = Math.sin(elapsed * 22) * 0.25;
        if (u >= 1) {
          this.ravenAnim.active = false;
          this.ravenRoot.position.copy(this.ravenPerch);
          this.ravenRoot.rotation.z = 0;
        }
      } else {
        this.ravenRoot.position.x = this.ravenPerch.x;
        this.ravenRoot.position.z = this.ravenPerch.z;
        this.ravenRoot.position.y = this.ravenPerch.y + Math.sin(elapsed * 2.4) * 0.14;
        this.ravenRoot.rotation.y = Math.PI * 0.25 + Math.sin(elapsed * 1.1) * 0.18;
      }
    }

    // Town Guards patrol the upper citadel battlement cleanly off the ramps (faster alert pacing during Multiball)
    for (const g of this.chaseGuards) {
      const side = g.offset === 0 ? -1 : 1;
      const paceSpeed = this.multiballVisual ? 2.6 : 0.85;
      const paceSpan = this.multiballVisual ? 0.55 : 0.25;
      g.obj.position.set(
        -0.4 + side * (2.65 + Math.sin(elapsed * paceSpeed + g.offset) * paceSpan),
        this.multiballVisual ? Math.abs(Math.sin(elapsed * 5.2 + g.offset)) * 0.08 : 0,
        -7.85
      );
      g.obj.rotation.y = Math.PI + side * -0.35;
    }

    // Modern-day Transylvania 360° panorama sky crossfade (Wizard Mode: Bram Stoker's Library 1890s)
    if (this.modernSkyMat && Math.abs(this.modernBgBlend - this.modernBgTarget) > 0.001) {
      const step = Math.min(1, dt * 1.4);
      this.modernBgBlend += (this.modernBgTarget - this.modernBgBlend) * step;
      if (Math.abs(this.modernBgBlend - this.modernBgTarget) < 0.005) {
        this.modernBgBlend = this.modernBgTarget;
      }
      this.modernSkyMat.opacity = this.modernBgBlend;
    }

    // Moldavian Alliance target glow & hit flash
    if (this.moldavianFlash > 0) {
      this.moldavianFlash = Math.max(0, this.moldavianFlash - dt * 3.8);
    }
    if (this.moldavianPlateMat) {
      this.moldavianPlateMat.emissiveIntensity =
        0.7 + this.moldavianHitsVisual * 0.35 + Math.sin(elapsed * 4.5) * 0.2 + this.moldavianFlash * 2.4;
    }

    // Center Whitby Abbey scoop glow (pulsing softly so the silver ball remains crisp)
    if (this.whitbyRingMat && this.whitbyCoreMat) {
      if (this.wizardModeVisual) {
        const p = 0.5 + 0.5 * Math.sin(elapsed * 10.0);
        this.whitbyRingMat.color.setHex(0xe8c468);
        this.whitbyRingMat.emissive.setHex(0xd48a20);
        this.whitbyRingMat.emissiveIntensity = 0.95 + p * 0.55;
        this.whitbyCoreMat.emissive.setHex(0x6e38cc);
        this.whitbyCoreMat.emissiveIntensity = 0.72 + p * 0.45;
      } else if (this.whitbyLitVisual) {
        const p = 0.5 + 0.5 * Math.sin(elapsed * 9.0);
        this.whitbyRingMat.color.setHex(0x6ee0a8);
        this.whitbyRingMat.emissive.setHex(0x28c87a);
        this.whitbyRingMat.emissiveIntensity = 1.05 + p * 0.55;
        this.whitbyCoreMat.emissive.setHex(0x5832b0);
        this.whitbyCoreMat.emissiveIntensity = 0.65 + p * 0.40;
      } else {
        this.whitbyRingMat.color.setHex(0x745898);
        this.whitbyRingMat.emissive.setHex(0x5632a8);
        this.whitbyRingMat.emissiveIntensity = 0.30 + Math.sin(elapsed * 3.0) * 0.10;
        this.whitbyCoreMat.emissive.setHex(0x2c1a44);
        this.whitbyCoreMat.emissiveIntensity = 0.22;
      }
    }

    // Silver Stake relic pedestal animation (pulses cool moonlight silver when unsecured; rises upright & shines blessed gold-silver when secured)
    if (this.silverStakeFlash > 0) {
      this.silverStakeFlash = Math.max(0, this.silverStakeFlash - dt * 3.2);
    }
    if (this.silverStakePivot) {
      const targetTilt = this.silverStakeSecuredVisual ? 0.0 : 0.28;
      const targetY = this.silverStakeSecuredVisual
        ? 0.26 + Math.sin(elapsed * 3.2) * 0.04
        : 0.16;
      this.silverStakePivot.rotation.z +=
        (targetTilt - this.silverStakePivot.rotation.z) * Math.min(1, dt * 8);
      this.silverStakePivot.position.y +=
        (targetY - this.silverStakePivot.position.y) * Math.min(1, dt * 8);
      this.silverStakePivot.rotation.y = this.silverStakeSecuredVisual
        ? elapsed * 1.4
        : Math.sin(elapsed * 1.2) * 0.22;
    }
    if (this.silverStakeRingMat && this.silverStakeBladeMat) {
      const isStakePriority = this.shotPriorityVisual === 'stake' && !this.silverStakeSecuredVisual;
      if (this.silverStakeSecuredVisual) {
        this.silverStakeRingMat.color.setHex(0xfff2b8);
        this.silverStakeRingMat.emissive.setHex(0xffd25a);
        this.silverStakeRingMat.emissiveIntensity =
          1.7 + Math.sin(elapsed * 5.0) * 0.4 + this.silverStakeFlash * 2.5;
        this.silverStakeBladeMat.emissive.setHex(0xa8e0ff);
        this.silverStakeBladeMat.emissiveIntensity = 1.15 + this.silverStakeFlash * 2.2;
      } else {
        const pulseRate = isStakePriority ? 10.5 : 4.2;
        const pulseAmp = isStakePriority ? 1.1 : 0.4;
        this.silverStakeRingMat.color.setHex(0xd4ecff);
        this.silverStakeRingMat.emissive.setHex(0x5ec4ff);
        this.silverStakeRingMat.emissiveIntensity =
          (isStakePriority ? 1.9 : 1.1) + Math.sin(elapsed * pulseRate) * pulseAmp + this.silverStakeFlash * 2.4;
        this.silverStakeBladeMat.emissive.setHex(0x66b8ff);
        this.silverStakeBladeMat.emissiveIntensity =
          0.55 + Math.sin(elapsed * pulseRate) * 0.25 + this.silverStakeFlash * 2.0;
      }
    }
  }
}
