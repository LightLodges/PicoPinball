import * as THREE from 'three';
import type { XRKit } from '../../xrkit/xrkit';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  BOOKSHELF_POS,
  BOOKSHELF_SWITCH_POS,
  BORDER_POS,
  CEDAR_LOG_POS,
  CEILING_FAN_POS,
  CENTER_ANGEL_POS,
  COFFEE_TARGET_POS,
  DIARY_POS,
  DINER_DOOR_POS,
  DINER_ROOM_DOOR_POS,
  DONUT_POS,
  FOOTBALL_POS,
  GOLDEN_PEARL_POS,
  GOTTA_LIGHT_POS,
  LOCKER_DOOR_POS,
  LOCKER_EJECT_POS,
  MEALS_EDGE_POS,
  MYSTERY_TARGET_POS,
  OWL_CAVE_POS,
  PERCOLATOR_POS,
  PinballPhysics,
  PORTAL_POS,
  RAILCAR_TARGET_POS,
  RAMP_ENTRY_POS,
  RAMP_SPLINE,
  ROADHOUSE_BOOTH_POS,
  ROADHOUSE_RAMP_ENTRY_POS,
  ROADHOUSE_RAMP_SPLINE,
  SLOT_LANE_ENTRY_POS,
  SLOT_MACHINE_POS,
  STOPLIGHT_POS,
  TABLE_BOUNDS,
  TIMBERLINE_RAMP_ENTRY_POS,
  TIMBERLINE_RAMP_SPLINE,
  TRACKER_POS,
  WELCOME_SIGN_POS,
  WHISPERER_POS,
  WHITE_HORSE_POS,
} from './physics';
import type { CameraPresetId, PinballState, TourStop } from './types';

export const TOUR_STOPS: TourStop[] = [
  {
    id: 'full',
    kicker: 'TABLE OVERVIEW',
    title: 'LODGER PINBALL',
    desc: '4 flippers, elevated ramps, side rooms, Combo Multipliers up to 6×, and the back Owl Cave.',
    targetHint: 'PLUNGE FOR COFFEE CUP, P-I-E, OR OWL CAVE',
    lookAt: { x: 0, y: 0.5, z: -2.2 },
    camOffset: { x: 0, y: 28.0, z: 27.6 },
  },
  {
    id: 'ramps',
    kicker: 'RAMPS & COMBOS',
    title: 'SHERIFF & CEDAR RIDGE RAMPS',
    desc: 'Chain Left Sheriff & Right Cedar Ridge Ramps for escalating Combo Multipliers up to 6×.',
    targetHint: 'EVERY 3RD SHERIFF RAMP SUMMONS THE SPECTRAL OWL',
    lookAt: { x: -0.8, y: 1.0, z: -6.2 },
    camOffset: { x: 0.4, y: 12.2, z: 12.5 },
  },
  {
    id: 'diner',
    kicker: 'RIGHT SIDE DINER',
    title: 'DINER DOOR & JUKEBOX',
    desc: 'Aim for the upper Diner Door to hit Backroom Clues & Jukebox. Open exit doors bounce balls back to center.',
    targetHint: 'DINER TARGETS = PIE 2X • JUKEBOX = DREAMY MODE',
    lookAt: { x: 8.6, y: 0.6, z: -1.4 },
    camOffset: { x: 2.2, y: 11.4, z: 10.6 },
  },
  {
    id: 'study',
    kicker: 'SECRET BACK-LEFT CABIN',
    title: 'ROTATING BOOKSHELF & OWL CAVE',
    desc: 'Hit the Bookshelf Switch or Sawmill Blade to rotate the wall open (20s). Aim up the back lane for the Owl Cave!',
    targetHint: 'OWL CAVE = +35K + OWL LOCK + COMBO BOOST',
    lookAt: { x: -9.0, y: 0.8, z: -9.2 },
    camOffset: { x: -1.8, y: 10.4, z: 9.8 },
  },
  {
    id: 'lodge',
    kicker: 'THE LODGE',
    title: 'THE LODGE & PORTAL',
    desc: 'Hit 4 Velvet Curtains fast for Lodge Escape (3×). Spell M-Y-S-T-E-R-Y to open Mirror-Ball Multiball.',
    targetHint: 'DURING MULTIBALL, SHOOT THE GOLDEN PEARL (+250K)',
    lookAt: { x: -1.3, y: 0.6, z: 2.3 },
    camOffset: { x: 0.2, y: 10.6, z: 10.4 },
  },
  {
    id: 'slot',
    kicker: 'WEST CASINO & FOREST',
    title: '777 SLOT & OWL SWARM',
    desc: 'Hit the left 777 Slot 5× for Ball Save + Lodge Escape. Clear 3 Owl Perches to light Owl Lock.',
    targetHint: 'LOCK 3 BALLS FOR 3-BALL OWL SWARM MULTIBALL',
    lookAt: { x: -6.8, y: 0.8, z: -4.2 },
    camOffset: { x: -1.2, y: 11.4, z: 11.2 },
  },
];

interface AnimatedCharacter {
  group: THREE.Group;
  baseY: number;
  baseRotY: number;
  phase: number;
  swayAmp: number;
}

export class TableScene {
  public renderer: THREE.WebGLRenderer;
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;
  public composer: EffectComposer;
  private bloomPass: UnrealBloomPass;

  private tableGroup = new THREE.Group();
  private lodgeVisualsGroup = new THREE.Group();
  private lodgeCurtainGroup = new THREE.Group();
  private lodgeFrontCurtainLeft = new THREE.Group();
  private lodgeFrontCurtainRight = new THREE.Group();
  private lodgeCurtainMats: THREE.MeshStandardMaterial[] = [];
  private lodgeCurtainFolds: Array<{
    mesh: THREE.Mesh;
    baseX: number;
    baseZ: number;
    nx: number;
    nz: number;
    phase: number;
  }> = [];
  private lodgeDropPulseTimer = 0;
  private lodgeCurtainRippleTimer = 0;
  private lodgeRippleOriginX = -1.3;
  private lodgeRippleOriginZ = 2.8;
  private ballMeshes = new Map<number, THREE.Mesh>();
  private flipperPivots = new Map<string, THREE.Group>();
  private bumperMeshes = new Map<
    string,
    {
      group: THREE.Group;
      ringMat: THREE.MeshStandardMaterial;
      haloMat?: THREE.MeshBasicMaterial;
      phoneProp?: THREE.Group;
    }
  >();
  private dropTargetMeshes = new Map<
    string,
    {
      mesh: THREE.Object3D;
      mat: THREE.MeshStandardMaterial;
      mats?: THREE.MeshStandardMaterial[];
      baseEmissives?: number[];
      baseY?: number;
      is3D?: boolean;
    }
  >();
  private standupMeshes = new Map<
    string,
    {
      mesh: THREE.Object3D;
      mat: THREE.MeshStandardMaterial;
      mats?: THREE.MeshStandardMaterial[];
      baseEmissives?: number[];
      baseY: number;
      is3D?: boolean;
    }
  >();
  private rolloverMeshes = new Map<string, { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }>();
  private pieRolloverVisuals = new Map<
    string,
    {
      mesh: THREE.Mesh;
      mat: THREE.MeshStandardMaterial;
      unlitTex: THREE.CanvasTexture;
      litTex: THREE.CanvasTexture;
      haloMesh: THREE.Mesh;
      haloMat: THREE.MeshBasicMaterial;
      wasLit: boolean;
    }
  >();
  private hideawayMeshes = new Map<string, { ring: THREE.Mesh; mat: THREE.MeshStandardMaterial }>();

  // Shared realistic PBR texture maps
  private pbrWoodMap!: THREE.Texture;
  private pbrWoodNorm!: THREE.Texture;
  private pbrWoodRough!: THREE.Texture;
  private pbrMetalMap!: THREE.Texture;
  private pbrFabricMap!: THREE.Texture;
  private pbrFabricNorm!: THREE.Texture;
  private pbrFabricRough!: THREE.Texture;
  private pbrBarkMap!: THREE.Texture;
  private pbrBarkNorm!: THREE.Texture;
  private pbrBarkRough!: THREE.Texture;

  // Dynamic lights tuned for Pacific Northwest twilight timber/emerald/amber ambiance
  private hemiLight!: THREE.HemisphereLight;
  private dirLight!: THREE.DirectionalLight;
  private moodLight!: THREE.PointLight;
  private lodgeLight!: THREE.PointLight;
  private dinerLight!: THREE.PointLight;
  private timberlineLight!: THREE.PointLight;
  private roadhouseNeonLight!: THREE.PointLight;
  private jukeboxLight!: THREE.PointLight;
  private observerRimLight!: THREE.PointLight;
  private owlLight!: THREE.PointLight;
  private strobeLight!: THREE.PointLight;
  private slotMachineLight!: THREE.PointLight;
  private goldenPearlLight!: THREE.PointLight;
  private dinerBoothLight!: THREE.PointLight;
  private livingRoomLight!: THREE.PointLight;
  private studyLight!: THREE.PointLight;
  private stageSpotlight!: THREE.SpotLight;
  private stageSpotCone!: THREE.Mesh;
  private whiteHorseSpotlight!: THREE.SpotLight;
  private whiteHorseSpotCone!: THREE.Mesh;
  private pieSpotlight!: THREE.SpotLight;
  private pieSpotCone!: THREE.Mesh;
  private pieSpotlightFill!: THREE.PointLight;
  private dinerDancerLight!: THREE.PointLight;
  private whiteHorseLight!: THREE.PointLight;
  private leftDeckLight!: THREE.PointLight;
  private railcarSidingLight!: THREE.PointLight;
  private dinerDancer: { group: THREE.Group; baseX: number; baseY: number; baseZ: number; baseRotY: number } | null = null;
  private pieTimeBlend = 0;
  private lodgePortalRedLight!: THREE.PointLight;
  private stageNeonCyanLight!: THREE.PointLight;
  private stageNeonMagentaLight!: THREE.PointLight;
  private angelLight!: THREE.PointLight;
  private sheriffRampLight!: THREE.PointLight;
  private timberlineRampLight!: THREE.PointLight;
  private roadhouseRampLight!: THREE.PointLight;
  private skillShotLight!: THREE.PointLight;
  private topperRedNeonLight!: THREE.PointLight;
  private dinerEdgeRedNeonLight!: THREE.PointLight;
  private redNeonTubeMat!: THREE.MeshStandardMaterial;
  private redNeonHaloMat!: THREE.MeshBasicMaterial;
  private redNeonHaloMeshes: THREE.Mesh[] = [];
  private redNeonIntensity = 0;
  private rampVisuals = new Map<
    'sheriff' | 'timberline' | 'roadhouse',
    {
      railMat: THREE.MeshStandardMaterial;
      floorMat: THREE.MeshStandardMaterial;
      archMat?: THREE.MeshStandardMaterial;
      signMat?: THREE.MeshStandardMaterial;
    }
  >();

  // Animated centerpiece objects
  private plungerRod!: THREE.Mesh;
  private portalDisc!: THREE.Mesh;
  private portalDiscMat!: THREE.MeshBasicMaterial;
  private portalRing!: THREE.Mesh;
  private portalRingMat!: THREE.MeshStandardMaterial;
  private coffeeBeacon!: THREE.Mesh;
  private mysteryBeacon!: THREE.Mesh;
  private pieGlowRing!: THREE.Mesh;
  private pieGlowRingMat!: THREE.MeshBasicMaterial;
  private ballSaveMesh!: THREE.Mesh;
  private ballSaveMat!: THREE.MeshStandardMaterial;
  private mealsEdgeMat!: THREE.MeshStandardMaterial;
  private pieModelGroup = new THREE.Group();
  private coffeeModelGroup = new THREE.Group();
  private spectralOwlGroup = new THREE.Group();
  private owlLeftWing: THREE.Object3D | null = null;
  private owlRightWing: THREE.Object3D | null = null;
  private bookshelfPivot = new THREE.Group();
  private bookshelfOpenAngle = 0;
  private jukeboxGroup = new THREE.Group();
  private suitObserverGroup = new THREE.Group();
  private railcarGroup = new THREE.Group();
  private slotMachineGroup = new THREE.Group();
  private slotReels: THREE.Mesh[] = [];
  private slotShake = 0;
  private lodgeFurnitureGroups = new Map<string, { group: THREE.Group; ringMat: THREE.MeshBasicMaterial }>();
  private cluePropGroups = new Map<string, { group: THREE.Group; ringMat: THREE.MeshBasicMaterial }>();
  private roomPhones: Array<{
    group: THREE.Group;
    baseX: number;
    baseY: number;
    baseZ: number;
    baseRotY: number;
    ringHalo: THREE.Mesh;
    ringMat: THREE.MeshStandardMaterial;
    isDiner: boolean;
    phase: number;
  }> = [];
  private ceilingFanGroup = new THREE.Group();
  private ceilingFanRingMat!: THREE.MeshBasicMaterial;
  private angelGroup = new THREE.Group();
  private stageSingerGroup = new THREE.Group();
  private stageCurtainLeft = new THREE.Group();
  private stageCurtainRight = new THREE.Group();
  private stageCurtainOpen = 0;
  private stagePerformers: THREE.Group[] = [];
  private tallManHeadPivot: THREE.Object3D | null = null;
  private bgFogPlanes: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    baseX: number;
    baseZ: number;
    speed: number;
    phase: number;
  }> = [];
  private goldenPearlGroup = new THREE.Group();
  private goldenPearlOrb!: THREE.Mesh;
  private railcarShake = 0;
  private sawmillWaterWheel: THREE.Object3D | null = null;
  private sawmillBlade: THREE.Object3D | null = null;
  private sawbladePropGroup = new THREE.Group();
  private sawbladeSpinBurst = 0;
  private stoplightPivot = new THREE.Group();
  private stoplightSwingVel = 0;
  private stoplightSwingAngle = 0;
  private stoplightHitFlash = 0;
  private stoplightLensMats: THREE.MeshStandardMaterial[] = [];
  private gottaLightPropGroup = new THREE.Group();
  private gottaLightHitFlash = 0;
  private lockerBankGroup = new THREE.Group();
  private lockerHomeDoorGroup = new THREE.Group();
  private lockerHitShake = 0;
  private jukeboxNeonLight: THREE.PointLight | null = null;
  private mistPlanes: Array<{ mesh: THREE.Mesh; baseX: number; speed: number; phase: number }> = [];
  private itMistGroup = new THREE.Group();
  private itMistPlanes: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    baseX: number;
    baseZ: number;
    speed: number;
    phase: number;
  }> = [];
  private lavenderSpaceGroup = new THREE.Group();
  private lavenderSeaGeo!: THREE.PlaneGeometry;
  private lavenderSeaBaseZ: Float32Array = new Float32Array(0);
  private lavenderTowerGroup = new THREE.Group();
  private spaceStars!: THREE.Points;
  private shotArrows: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    kind: 'sheriff' | 'timberline' | 'roadhouse' | 'portal' | 'meals' | 'slot' | 'railcar' | 'pearl' | 'diner_door' | 'study';
  }> = [];
  private foregroundCharacters: AnimatedCharacter[] = [];
  private clockCanvas: HTMLCanvasElement | null = null;
  private clockTex: THREE.CanvasTexture | null = null;
  private clockMat: THREE.MeshStandardMaterial | null = null;
  private clockHourHand = new THREE.Group();
  private clockMinuteHand = new THREE.Group();
  private clockDisplayMinutes = 145;
  private lastClockMinutes = -1;

  private electricArcLine!: THREE.Line;
  private electricArcMat!: THREE.LineBasicMaterial;
  private mirrorBolt!: THREE.Line;
  private mirrorBoltMat!: THREE.LineBasicMaterial;
  private sparkParticles!: THREE.Points;
  private sparkVelocities: Float32Array = new Float32Array(0);
  private sparkAges: Float32Array = new Float32Array(0);

  // Sapphire Blossom Clue Meter emblem above lower flippers
  private sapphireGroup = new THREE.Group();
  private sapphirePetalMats: THREE.MeshStandardMaterial[] = [];
  private sapphireInnerPetalMats: THREE.MeshStandardMaterial[] = [];
  private sapphirePetalOutlineMats: THREE.MeshStandardMaterial[] = [];
  private sapphirePetalMeshes: THREE.Mesh[] = [];
  private sapphireCoreMat!: THREE.MeshStandardMaterial;
  private sapphireHaloMat!: THREE.MeshBasicMaterial;

  // Animated Fire Paths for 5-second Ramp Combos & Finale Multiball
  private rampFirePaths = new Map<
    'sheriff' | 'timberline' | 'roadhouse',
    {
      group: THREE.Group;
      chevrons: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number }>;
      embers: THREE.Points;
      emberBase: Float32Array;
      emberPhases: Float32Array;
      emberMat: THREE.PointsMaterial;
      light: THREE.PointLight;
      baseLightColor: number;
    }
  >();

  // Finale Jackpot Multiball rising embers (reuses stageNeonCyanLight & stageNeonMagentaLight)
  private finaleEmbers!: THREE.Points;
  private finaleEmberBase: Float32Array = new Float32Array(0);
  private finaleEmberPhases: Float32Array = new Float32Array(0);
  private finaleEmberMat!: THREE.PointsMaterial;

  private ballGeo = new THREE.SphereGeometry(TABLE_BOUNDS.ballRadius, 28, 28);
  private ballMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f8ff,
    metalness: 0.78,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 2.15,
    emissive: 0x3a6490,
    emissiveIntensity: 0.28,
  });
  private goldBallMat = new THREE.MeshPhysicalMaterial({
    color: 0xffdc64,
    metalness: 0.80,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 2.2,
    emissive: 0x8a5808,
    emissiveIntensity: 0.30,
  });
  private ballShadows = new Map<number, THREE.Mesh>();
  private ballShadowGeo = new THREE.CircleGeometry(TABLE_BOUNDS.ballRadius * 1.68, 20);
  private ballShadowMat!: THREE.MeshBasicMaterial;
  private ballTrails = new Map<number, { meshes: THREE.Mesh[]; history: Array<{ x: number; y: number; z: number }> }>();
  private ballTrailGeo = new THREE.SphereGeometry(TABLE_BOUNDS.ballRadius * 0.56, 10, 10);
  private backglassLockCanvas: HTMLCanvasElement | null = null;
  private backglassLockTex: THREE.CanvasTexture | null = null;
  private lastBackglassLockKey = '';
  private plungerSpringMesh: THREE.Mesh | null = null;
  private plungerPowerFillMesh: THREE.Mesh | null = null;
  private shooterBeaconGroup = new THREE.Group();
  private shooterBeaconRingMat: THREE.MeshBasicMaterial | null = null;
  private shooterChevronMats: THREE.MeshBasicMaterial[] = [];
  private shooterBeaconLight: THREE.PointLight | null = null;
  private outlanePostMeshes: THREE.Mesh[] = [];
  private nextGoalArrowGroup = new THREE.Group();
  private nextGoalArrowMat!: THREE.MeshBasicMaterial;
  private lockedTreeBallMeshes: THREE.Mesh[] = [];
  private lockedMirrorBallMeshes: THREE.Mesh[] = [];

  private cameraShake = 0;
  private nudgeOffset = new THREE.Vector2(0, 0);
  private elapsed = 0;
  private resizeHandler: () => void;
  private resizeObserver: ResizeObserver | null = null;

  // Interactive Table Zoom, Pan & Opening Tour Camera Controller
  private baseCamPos = new THREE.Vector3(0, 28.6, 25.4);
  private baseLookAt = new THREE.Vector3(0, 0.5, -2.2);
  private tiltedCamPos = new THREE.Vector3(0, 20.2, 36.8);
  private tiltedLookAt = new THREE.Vector3(0, 1.2, -2.8);
  private currentCamPos = new THREE.Vector3(0, 28.6, 25.4);
  private currentLookAt = new THREE.Vector3(0, 0.5, -2.2);
  private desiredCamPos = new THREE.Vector3(0, 28.6, 25.4);
  private desiredLookAt = new THREE.Vector3(0, 0.5, -2.2);
  private zoomLevel = 1.0; // 1.0 (full table) .. 2.6 (close inspection)
  private panX = 0;
  private panZ = 0;
  private activePreset: CameraPresetId = 'full';
  private cameraInitialized = false;
  private activeBallIds = new Set<number>();
  private lastCanvasFilter = '';
  private projVec = new THREE.Vector3();
  private canvasRect: { left: number; top: number; width: number; height: number } = { left: 0, top: 0, width: 1280, height: 720 };
  private firePathRampsSet = new Set<'sheriff' | 'timberline' | 'roadhouse'>();
  private static readonly GOAL_SPECS: Record<string, { x: number; z: number; rotY: number; color: number }> = {
    lodge_escape: { x: -3.15, z: 4.55, rotY: 0.45, color: 0xff4662 },
    owl_lock: { x: -0.35, z: -9.8, rotY: 0.0, color: 0x52f29c },
    mystery: { x: PORTAL_POS.x, z: PORTAL_POS.z + 2.15, rotY: 0.0, color: 0x5ce0ff },
    solve_mystery: { x: PORTAL_POS.x, z: PORTAL_POS.z + 2.15, rotY: 0.0, color: 0xffe066 },
    finale: { x: RAMP_ENTRY_POS.x + 0.35, z: RAMP_ENTRY_POS.z + 2.25, rotY: 0.16, color: 0xff9e38 },
  };
  private static readonly SKILL_ZONES = new Set([
    'percolator',
    'white_horse',
    'football',
    'border',
    'welcome_sign',
    'sawmill',
    'timberline',
  ]);

  constructor(private canvas: HTMLCanvasElement, private physics: PinballPhysics) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1218);
    this.scene.fog = new THREE.FogExp2(0x0d161d, 0.011);

    // Studio environment reflection map for authentic chrome pinball, brass rails & clearcoated playfield
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environment = envTex;
      this.scene.environmentIntensity = 0.44;
      pmrem.dispose();
    } catch {
      // Fallback cleanly if PMREM is unavailable
    }

    this.camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.5, 160);
    this.scene.add(this.tableGroup);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    // Restrained bloom: keeps pinball & playfield crisp without glowing washout
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(320, 180), 0.06, 0.24, 0.98);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.loadPbrTextures();
    this.setupLights();
    this.buildCabinetAndZones();
    this.buildForegroundDinerDecks();
    this.buildFlippers();
    this.buildBumpersAndTargets();
    this.buildElevatedRampsAndWaterfall();
    this.buildSapphireRose();
    this.buildRampFirePaths();
    this.buildRailroadAndProps();
    this.buildValleyMist();
    this.buildItSpiritMist();
    this.buildLavenderSpaceSea();
    this.buildElectricArcsAndSparks();
    this.loadHeroModels();

    this.resizeHandler = () => this.handleResize();
    window.addEventListener('resize', this.resizeHandler);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.canvas.parentElement ?? this.canvas);
    }
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });
    this.handleResize();
    // Pre-compile shaders once at boot so gameplay never stalls on first-seen materials
    try {
      this.renderer.compile(this.scene, this.camera);
    } catch {
      // Ignore if context is unavailable
    }
  }

  public dispose(): void {
    window.removeEventListener('resize', this.resizeHandler);
    this.resizeObserver?.disconnect();
    this.renderer.dispose();
  }

  public handleResize(): void {
    const parent = this.canvas.parentElement;
    const width = Math.max(320, parent ? parent.clientWidth : window.innerWidth);
    const height = Math.max(240, parent ? parent.clientHeight : window.innerHeight);
    this.renderer.setSize(width, height, false);
    this.composer.setSize(width, height);
    this.bloomPass.setSize(Math.max(64, Math.floor(width * 0.25)), Math.max(64, Math.floor(height * 0.25)));
    const rect = this.canvas.getBoundingClientRect();
    this.canvasRect = {
      left: rect.left,
      top: rect.top,
      width: rect.width || width,
      height: rect.height || height,
    };

    const aspect = width / height;
    this.camera.aspect = aspect;

    // Frame the full 3D pinball playfield + side playfields + full-width backglass + lit topper + front brass plate
    if (aspect < 0.85) {
      this.camera.fov = 60;
      this.baseCamPos.set(0, 35.5, 29.2);
      this.baseLookAt.set(0, 1.4, -2.4);
      this.tiltedCamPos.set(0, 24.0, 39.5);
      this.tiltedLookAt.set(0, 1.3, -2.5);
    } else if (aspect < 1.25) {
      this.camera.fov = 52;
      this.baseCamPos.set(0, 31.2, 27.4);
      this.baseLookAt.set(0, 1.4, -2.6);
      this.tiltedCamPos.set(0, 21.0, 37.5);
      this.tiltedLookAt.set(0, 1.2, -2.7);
    } else {
      this.camera.fov = 49;
      this.baseCamPos.set(0, 30.2, 27.4);
      this.baseLookAt.set(0, 1.4, -2.6);
      this.tiltedCamPos.set(0, 20.2, 36.8);
      this.tiltedLookAt.set(0, 1.2, -2.8);
    }
    if (!this.cameraInitialized) {
      this.cameraInitialized = true;
      this.currentCamPos.copy(this.baseCamPos);
      this.currentLookAt.copy(this.baseLookAt);
      this.camera.position.copy(this.currentCamPos);
      this.camera.lookAt(this.currentLookAt);
    }
    this.camera.updateProjectionMatrix();
  }

  public getZoom(): number {
    return this.zoomLevel;
  }

  public getCameraPreset(): CameraPresetId {
    return this.activePreset;
  }

  public setZoom(level: number): void {
    this.zoomLevel = Math.max(1.0, Math.min(2.6, level));
    if (this.zoomLevel <= 1.02) {
      this.zoomLevel = 1.0;
      this.panX = 0;
      this.panZ = 0;
      if (this.activePreset !== 'full_tilted') {
        this.activePreset = 'full';
      }
    }
  }

  public adjustZoom(delta: number): void {
    this.setZoom(this.zoomLevel + delta);
  }

  public panBy(dx: number, dz: number): void {
    if (this.zoomLevel <= 1.02 && (this.activePreset === 'full' || this.activePreset === 'full_tilted')) return;
    this.panX = Math.max(-11.5, Math.min(11.5, this.panX + dx));
    this.panZ = Math.max(-14.5, Math.min(11.0, this.panZ + dz));
  }

  public resetCamera(): void {
    this.zoomLevel = 1.0;
    this.panX = 0;
    this.panZ = 0;
    this.activePreset = 'full';
  }

  public setCameraPreset(preset: CameraPresetId): void {
    this.activePreset = preset;
    if (preset === 'full' || preset === 'full_tilted') {
      this.zoomLevel = 1.0;
      this.panX = 0;
      this.panZ = 0;
      return;
    }
    if (preset === 'stoplight') {
      this.zoomLevel = 2.2;
      this.panX = STOPLIGHT_POS.x - this.baseLookAt.x;
      this.panZ = STOPLIGHT_POS.z - this.baseLookAt.z;
      return;
    }
    const stop = TOUR_STOPS.find((s) => s.id === preset);
    if (stop) {
      this.zoomLevel = 1.95;
      this.panX = stop.lookAt.x - this.baseLookAt.x;
      this.panZ = stop.lookAt.z - this.baseLookAt.z;
    }
  }

  private updateCameraTransform(dt: number, state: PinballState): void {
    if (state.screen === 'title') {
      const stop = TOUR_STOPS[Math.max(0, Math.min(TOUR_STOPS.length - 1, state.tourIndex))] ?? TOUR_STOPS[0];
      if (stop.id === 'full') {
        const swayX = Math.sin(this.elapsed * 0.35) * 1.1;
        this.desiredLookAt.copy(this.baseLookAt);
        this.desiredCamPos.set(this.baseCamPos.x + swayX, this.baseCamPos.y, this.baseCamPos.z);
      } else {
        const orbitX = Math.sin(this.elapsed * 0.55) * 0.85;
        const orbitZ = Math.cos(this.elapsed * 0.42) * 0.55;
        this.desiredLookAt.set(stop.lookAt.x, stop.lookAt.y, stop.lookAt.z);
        this.desiredCamPos.set(
          stop.lookAt.x + stop.camOffset.x + orbitX,
          stop.lookAt.y + stop.camOffset.y,
          stop.lookAt.z + stop.camOffset.z + orbitZ
        );
      }
    } else if (this.activePreset === 'stoplight' && Math.abs(this.zoomLevel - 2.2) < 0.08) {
      // Close-up framing on the swaying overhead stoplight in the center ramp area
      const targetX = this.baseLookAt.x + this.panX;
      const targetY = 3.15;
      const targetZ = this.baseLookAt.z + this.panZ;
      this.desiredLookAt.set(targetX, targetY, targetZ);
      this.desiredCamPos.set(targetX + 0.9, targetY + 1.5, targetZ + 5.2);
    } else if (
      this.activePreset !== 'full' &&
      this.activePreset !== 'full_tilted' &&
      Math.abs(this.zoomLevel - 1.95) < 0.08
    ) {
      const stop = TOUR_STOPS.find((s) => s.id === this.activePreset);
      if (stop) {
        this.desiredLookAt.set(this.baseLookAt.x + this.panX, stop.lookAt.y, this.baseLookAt.z + this.panZ);
        this.desiredCamPos.set(
          this.desiredLookAt.x + stop.camOffset.x,
          stop.lookAt.y + stop.camOffset.y,
          this.desiredLookAt.z + stop.camOffset.z
        );
      }
    } else {
      // Smooth zoom & pan around base playfield view (either FULL or FULL TILTED)
      const basePos = this.activePreset === 'full_tilted' ? this.tiltedCamPos : this.baseCamPos;
      const baseTarget = this.activePreset === 'full_tilted' ? this.tiltedLookAt : this.baseLookAt;
      const invZoom = 1 / this.zoomLevel;
      const targetX = baseTarget.x + this.panX;
      const targetZ = baseTarget.z + this.panZ;
      this.desiredLookAt.set(targetX, baseTarget.y, targetZ);
      const offX = (basePos.x - baseTarget.x) * invZoom;
      const offY = Math.max(8.5, (basePos.y - baseTarget.y) * invZoom);
      const offZ = Math.max(7.8, (basePos.z - baseTarget.z) * invZoom);
      this.desiredCamPos.set(targetX + offX, baseTarget.y + offY, targetZ + offZ);
    }

    const lerpRate = state.screen === 'title' ? 2.6 : 6.8;
    const alpha = Math.min(1, dt * lerpRate);
    this.currentCamPos.lerp(this.desiredCamPos, alpha);
    this.currentLookAt.lerp(this.desiredLookAt, alpha);
    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(this.currentLookAt);
  }

  public triggerShake(amount: number, nudgeX = 0, nudgeZ = 0): void {
    this.cameraShake = Math.min(0.55, this.cameraShake + amount);
    this.nudgeOffset.x += nudgeX * 0.32;
    this.nudgeOffset.y += nudgeZ * 0.32;
  }

  public triggerRailcarHit(): void {
    this.railcarShake = 1.0;
  }

  public triggerSlotHit(): void {
    this.slotShake = 1.0;
  }

  public triggerStoplightHit(): void {
    this.stoplightSwingVel = 2.6;
    this.stoplightHitFlash = 1.0;
  }

  public triggerGottaLightHit(): void {
    this.gottaLightHitFlash = 1.0;
  }

  public triggerSawbladeSpin(): void {
    this.sawbladeSpinBurst = 4.5;
  }

  public triggerLockerHit(): void {
    this.lockerHitShake = 1.0;
  }

  public projectToScreen(x: number, y: number, z: number): { x: number; y: number; visible: boolean } {
    this.projVec.set(x, y, z).project(this.camera);
    const visible = this.projVec.z >= -1 && this.projVec.z <= 1;
    const rect = this.canvasRect;
    return {
      x: rect.left + (this.projVec.x * 0.5 + 0.5) * rect.width,
      y: rect.top + (-this.projVec.y * 0.5 + 0.5) * rect.height,
      visible,
    };
  }

  public emitSparks(x: number, y: number, z: number, count = 10): void {
    const posAttr = this.sparkParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const total = this.sparkAges.length;
    let spawned = 0;
    for (let i = 0; i < total && spawned < count; i++) {
      if (this.sparkAges[i] <= 0) {
        this.sparkAges[i] = 0.22 + Math.random() * 0.28;
        arr[i * 3] = x;
        arr[i * 3 + 1] = y + 0.3;
        arr[i * 3 + 2] = z;
        const ang = Math.random() * Math.PI * 2;
        const spd = 2.2 + Math.random() * 5.2;
        this.sparkVelocities[i * 3] = Math.cos(ang) * spd;
        this.sparkVelocities[i * 3 + 1] = 2.2 + Math.random() * 4.2;
        this.sparkVelocities[i * 3 + 2] = Math.sin(ang) * spd;
        spawned++;
      }
    }
    posAttr.needsUpdate = true;
  }

  private setupLights(): void {
    // Pacific Northwest twilight sky + warm cedar ground bounce
    this.hemiLight = new THREE.HemisphereLight(0xa8c2d8, 0x38281c, 1.18);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xffe9cc, 1.9);
    this.dirLight.position.set(9, 29, 13);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.left = -16;
    this.dirLight.shadow.camera.right = 16;
    this.dirLight.shadow.camera.top = 18;
    this.dirLight.shadow.camera.bottom = -18;
    this.dirLight.shadow.camera.near = 4;
    this.dirLight.shadow.camera.far = 56;
    this.dirLight.shadow.bias = -0.0008;
    this.scene.add(this.dirLight);

    // 4 High-coverage incandescent zone PointLights (consolidated from 16 overlapping local lights for 3x faster PBR shaders!)
    this.lodgeLight = new THREE.PointLight(0xc93844, 10.5, 18, 1.5);
    this.lodgeLight.position.set(-1.3, 4.4, 2.8);
    this.tableGroup.add(this.lodgeLight);

    this.dinerLight = new THREE.PointLight(0xffcf88, 14.0, 26, 1.4);
    this.dinerLight.position.set(7.4, 5.2, -1.6);
    this.tableGroup.add(this.dinerLight);

    this.timberlineLight = new THREE.PointLight(0xffc278, 14.5, 26, 1.4);
    this.timberlineLight.position.set(2.2, 5.8, -13.2);
    this.tableGroup.add(this.timberlineLight);

    this.leftDeckLight = new THREE.PointLight(0xe4bc88, 13.5, 24, 1.4);
    this.leftDeckLight.position.set(-8.8, 4.8, -1.2);
    this.tableGroup.add(this.leftDeckLight);

    // Off-graph proxy light handles (kept for property compatibility without inflating WebGL NUM_POINT_LIGHTS)
    this.whiteHorseLight = new THREE.PointLight(0xffffff, 0, 14, 1.4);
    this.roadhouseNeonLight = new THREE.PointLight(0xff2c4d, 0, 10, 1.6);
    this.jukeboxLight = new THREE.PointLight(0xffb86c, 0, 13, 1.5);
    this.observerRimLight = new THREE.PointLight(0xffb566, 0, 8, 1.5);
    this.slotMachineLight = new THREE.PointLight(0xffca72, 0, 9, 1.5);
    this.goldenPearlLight = new THREE.PointLight(0xffd76e, 0, 12, 1.4);
    this.dinerBoothLight = new THREE.PointLight(0xffcf8a, 0, 13, 1.5);
    this.railcarSidingLight = new THREE.PointLight(0xffcf88, 0, 13, 1.5);
    this.livingRoomLight = new THREE.PointLight(0xffb870, 0, 12, 1.5);
    this.studyLight = new THREE.PointLight(0xffc86e, 0, 12, 1.4);

    // Helper to build a brass spotlight fixture on the backglass + accurately aimed volumetric beam cone
    const buildBackglassSpotlight = (
      from: THREE.Vector3,
      to: THREE.Vector3,
      beamColor: number,
      coneRadius: number,
      spotAngle: number,
      beamOpacity: number,
      showFixture = true
    ) => {
      if (showFixture) {
        const lampHousingMat = new THREE.MeshStandardMaterial({
          color: 0x241c18,
          metalness: 0.75,
          roughness: 0.32,
        });
        const lampBrassMat = new THREE.MeshStandardMaterial({
          color: 0xd9aa52,
          metalness: 0.82,
          roughness: 0.25,
          emissive: beamColor,
          emissiveIntensity: 0.25,
        });
        const lamp = new THREE.Group();
        lamp.position.copy(from);
        lamp.lookAt(to);
        const can = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.52, 12), lampHousingMat);
        can.rotation.x = Math.PI / 2;
        lamp.add(can);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.04, 8, 16), lampBrassMat);
        rim.position.z = 0.26;
        lamp.add(rim);
        this.tableGroup.add(lamp);
      }

      const spot = new THREE.SpotLight(beamColor, 0, 30, spotAngle, 0.55, 1.05);
      spot.position.copy(from);
      spot.target.position.copy(to);
      this.tableGroup.add(spot);
      this.tableGroup.add(spot.target);

      const dir = new THREE.Vector3().subVectors(to, from);
      const len = dir.length();
      const coneGeo = new THREE.ConeGeometry(coneRadius, len, 24, 1, true);
      const coneMat = new THREE.MeshBasicMaterial({
        color: beamColor,
        transparent: true,
        opacity: beamOpacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const cone = new THREE.Mesh(coneGeo, coneMat);
      // ConeGeometry has apex at +Y/2 and base at -Y/2; align -Y axis along dir (from -> to)
      cone.position.copy(from).addScaledVector(dir, 0.5);
      const quat = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, -1, 0),
        dir.clone().normalize()
      );
      cone.quaternion.copy(quat);
      cone.visible = false;
      this.tableGroup.add(cone);

      return { spot, cone };
    };

    // Spotlight #1 (Left Backglass -> Velvet Stage performer when on stage!)
    const stageSpot = buildBackglassSpotlight(
      new THREE.Vector3(-5.2, 8.15, -16.55),
      new THREE.Vector3(-10.1, 3.25, -15.15),
      0xff6ec7,
      1.95,
      0.42,
      0.18
    );
    this.stageSpotlight = stageSpot.spot;
    this.stageSpotCone = stageSpot.cone;

    // Spotlight #2 (Right Backglass -> Porcelain White Horse when Lodge curtains close!)
    const horseSpot = buildBackglassSpotlight(
      new THREE.Vector3(5.2, 8.15, -16.55),
      new THREE.Vector3(10.75, 1.85, -14.35),
      0xf4f8ff,
      1.75,
      0.38,
      0.22
    );
    this.whiteHorseSpotlight = horseSpot.spot;
    this.whiteHorseSpotCone = horseSpot.cone;

    // Spotlight #3 (Overhead warm golden spotlight -> Big Floating Cherry Pie during PIE TIME!)
    const pieSpot = buildBackglassSpotlight(
      new THREE.Vector3(8.5, 11.4, -1.6),
      new THREE.Vector3(10.05, 2.35, -3.55),
      0xffd088,
      2.35,
      0.44,
      0.22,
      false
    );
    this.pieSpotlight = pieSpot.spot;
    this.pieSpotCone = pieSpot.cone;

    // 5 Dynamic Event PointLights (always in tableGroup, never toggled via .visible -> ZERO shader recompiles!)
    this.stageNeonCyanLight = new THREE.PointLight(0x22e4ff, 0, 48, 1.2);
    this.stageNeonCyanLight.position.set(5.2, 11.5, -3.5);
    this.tableGroup.add(this.stageNeonCyanLight);

    this.stageNeonMagentaLight = new THREE.PointLight(0xe028ff, 0, 46, 1.2);
    this.stageNeonMagentaLight.position.set(-5.4, 11.2, -4.2);
    this.tableGroup.add(this.stageNeonMagentaLight);

    this.moodLight = new THREE.PointLight(0xb88ce8, 0, 50, 1.2);
    this.moodLight.position.set(0, 14, -3);
    this.tableGroup.add(this.moodLight);

    this.owlLight = new THREE.PointLight(0xbba2e8, 0, 22, 1.4);
    this.owlLight.position.set(-0.5, 7.2, -2.5);
    this.tableGroup.add(this.owlLight);

    this.strobeLight = new THREE.PointLight(0xfff6e8, 0, 42, 1.2);
    this.strobeLight.position.set(-0.5, 13, -4.5);
    this.tableGroup.add(this.strobeLight);

    // Off-graph event light proxies (visuals driven by emissive meshes, halos & the 5 active dynamic lights above)
    this.pieSpotlightFill = new THREE.PointLight(0xffd28a, 0, 9.5, 1.25);
    this.dinerDancerLight = new THREE.PointLight(0xffb86e, 0, 9.0, 1.35);
    this.lodgePortalRedLight = new THREE.PointLight(0xff1430, 0, 22, 1.25);
    this.angelLight = new THREE.PointLight(0xffe8a0, 0, 12, 1.4);
    this.sheriffRampLight = new THREE.PointLight(0x52e0ff, 0, 11, 1.4);
    this.timberlineRampLight = new THREE.PointLight(0xffc248, 0, 11, 1.4);
    this.roadhouseRampLight = new THREE.PointLight(0xff4da6, 0, 10, 1.4);
    this.skillShotLight = new THREE.PointLight(0xffe08a, 0, 18, 1.3);
    this.topperRedNeonLight = new THREE.PointLight(0xff1e38, 0, 24, 1.35);
    this.dinerEdgeRedNeonLight = new THREE.PointLight(0xff1e38, 0, 22, 1.35);

    // Shared materials for the sleek red neon glass tubes (topper outline & right-side diner wall edge)
    this.redNeonTubeMat = new THREE.MeshStandardMaterial({
      color: 0x3a1014,
      emissive: 0xff162c,
      emissiveIntensity: 0.02,
      roughness: 0.20,
      metalness: 0.14,
      envMapIntensity: 0.45,
    });
    this.redNeonHaloMat = new THREE.MeshBasicMaterial({
      color: 0xff1e38,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  }

  private loadTexture(path: string, repeatX = 1, repeatY = 1, isColor = true): THREE.Texture {
    const tex = new THREE.TextureLoader().load(path);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 4;
    return tex;
  }

  private loadPbrTextures(): void {
    this.pbrWoodMap = this.loadTexture('assets/textures/pbr_wood_dark.png', 1.4, 1.4, true);
    this.pbrWoodNorm = this.loadTexture('assets/textures/pbr_wood_dark_normal.png', 1.4, 1.4, false);
    this.pbrWoodRough = this.loadTexture('assets/textures/pbr_wood_dark_roughness.png', 1.4, 1.4, false);
    this.pbrMetalMap = this.loadTexture('assets/textures/pbr_brushed_metal.png', 1.5, 1.5, true);
    this.pbrFabricMap = this.loadTexture('assets/textures/pbr_burgundy_fabric.png', 2.0, 2.0, true);
    this.pbrFabricNorm = this.loadTexture('assets/textures/pbr_burgundy_fabric_normal.png', 2.0, 2.0, false);
    this.pbrFabricRough = this.loadTexture('assets/textures/pbr_burgundy_fabric_roughness.png', 2.0, 2.0, false);
    this.pbrBarkMap = this.loadTexture('assets/textures/pbr_cedar_bark.png', 1.4, 1.4, true);
    this.pbrBarkNorm = this.loadTexture('assets/textures/pbr_cedar_bark_normal.png', 1.4, 1.4, false);
    this.pbrBarkRough = this.loadTexture('assets/textures/pbr_cedar_bark_roughness.png', 1.4, 1.4, false);
  }

  private enhanceRealisticMaterials(root: THREE.Object3D): void {
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        if (!std || !std.isMeshStandardMaterial) continue;
        const name = (std.name || '').toLowerCase();
        if (name.includes('wood')) {
          std.map = this.pbrWoodMap;
          std.normalMap = this.pbrWoodNorm;
          std.normalScale = new THREE.Vector2(0.7, 0.7);
          std.roughnessMap = this.pbrWoodRough;
          std.roughness = 0.74;
          std.metalness = 0.04;
          std.envMapIntensity = 0.28;
          std.needsUpdate = true;
        } else if (name.includes('chrome') || name.includes('brass') || name.includes('iron')) {
          std.map = this.pbrMetalMap;
          std.metalness = name.includes('iron') ? 0.36 : 0.44;
          std.roughness = name.includes('iron') ? 0.64 : 0.54;
          std.envMapIntensity = 0.34;
          std.needsUpdate = true;
        } else if (name.includes('burgundy') || name.includes('velvet') || name.includes('leather')) {
          std.map = this.pbrFabricMap;
          std.normalMap = this.pbrFabricNorm;
          std.normalScale = new THREE.Vector2(0.85, 0.85);
          std.roughnessMap = this.pbrFabricRough;
          std.roughness = name.includes('velvet') ? 0.92 : 0.62;
          std.envMapIntensity = 0.24;
          std.needsUpdate = true;
        } else if (name.includes('bark')) {
          std.map = this.pbrBarkMap;
          std.normalMap = this.pbrBarkNorm;
          std.normalScale = new THREE.Vector2(1.0, 1.0);
          std.roughnessMap = this.pbrBarkRough;
          std.roughness = 0.94;
          std.envMapIntensity = 0.20;
          std.needsUpdate = true;
        } else {
          // Keep surrounding props satin/matte so the silver & gold pinballs are the primary shiny objects
          std.roughness = Math.max(std.roughness ?? 0.6, 0.58);
          std.metalness = Math.min(std.metalness ?? 0.0, 0.38);
          std.envMapIntensity = 0.30;
          std.needsUpdate = true;
        }
      }
    });
  }

  private buildCabinetAndZones(): void {
    const woodTex = this.loadTexture('assets/textures/playfield_wood.png', 1, 2);
    const chevronTex = this.loadTexture('assets/textures/chevron_floor.png', 2.4, 2.4);
    const curtainTex = this.loadTexture('assets/textures/red_curtain.png', 2, 1);
    const backglassTex = this.loadTexture('assets/textures/sawmill_backglass.jpg', 1, 1);

    // Unified Pacific Northwest Table Grounds (cohesive grass/moss diorama apron along both sides + back parking lot!)
    const grassCanvas = document.createElement('canvas');
    grassCanvas.width = 256;
    grassCanvas.height = 256;
    const gctx = grassCanvas.getContext('2d');
    if (gctx) {
      gctx.fillStyle = '#243a24';
      gctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 1600; i++) {
        const gx = Math.random() * 256;
        const gy = Math.random() * 256;
        const r = 1 + Math.random() * 2.5;
        gctx.fillStyle = i % 3 === 0 ? '#2f4c2a' : i % 3 === 1 ? '#1c2f1e' : '#3a5932';
        gctx.fillRect(gx, gy, r, r * 1.4);
      }
    }
    const grassTex = new THREE.CanvasTexture(grassCanvas);
    grassTex.colorSpace = THREE.SRGBColorSpace;
    grassTex.wrapS = THREE.RepeatWrapping;
    grassTex.wrapT = THREE.RepeatWrapping;
    grassTex.repeat.set(8, 8);
    const grassGroundMat = new THREE.MeshStandardMaterial({
      map: grassTex,
      color: 0x9eb898,
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.2,
    });

    // Tightened surrounding pinball table diorama plinth so playfield + side rooms fill almost the entire table
    const unifiedGround = new THREE.Mesh(new THREE.BoxGeometry(25.6, 0.46, 36.2), grassGroundMat);
    unifiedGround.position.set(0, -0.52, -3.2);
    unifiedGround.receiveShadow = true;
    this.tableGroup.add(unifiedGround);

    // Outer dark cedar cabinet skirt framing the entire unified machine cleanly
    const outerSkirtMat = new THREE.MeshStandardMaterial({
      map: this.pbrWoodMap,
      normalMap: this.pbrWoodNorm,
      color: 0x3b281c,
      roughness: 0.74,
      envMapIntensity: 0.25,
    });
    const skirtFront = new THREE.Mesh(new THREE.BoxGeometry(26.0, 0.85, 0.55), outerSkirtMat);
    skirtFront.position.set(0, -0.42, 14.95);
    this.tableGroup.add(skirtFront);
    const skirtLeft = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.85, 36.6), outerSkirtMat);
    skirtLeft.position.set(-12.9, -0.42, -3.2);
    this.tableGroup.add(skirtLeft);
    const skirtRight = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.85, 36.6), outerSkirtMat);
    skirtRight.position.set(12.9, -0.42, -3.2);
    this.tableGroup.add(skirtRight);

    // Back Asphalt Parking Lot behind the playfield & flanking the Sawmill / Cedar Ridge Lodge
    const lotCanvas = document.createElement('canvas');
    lotCanvas.width = 512;
    lotCanvas.height = 192;
    const lctx = lotCanvas.getContext('2d');
    if (lctx) {
      lctx.fillStyle = '#25292e';
      lctx.fillRect(0, 0, 512, 192);
      // Subtle asphalt grain
      for (let i = 0; i < 2400; i++) {
        const px = Math.random() * 512;
        const py = Math.random() * 192;
        const v = 32 + Math.floor(Math.random() * 22);
        lctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
        lctx.fillRect(px, py, 2, 2);
      }
      // Crisp painted parking stall lines & curb border
      lctx.strokeStyle = '#d8d0b8';
      lctx.lineWidth = 4;
      lctx.strokeRect(10, 12, 492, 168);
      for (let sx = 64; sx < 480; sx += 56) {
        lctx.beginPath();
        lctx.moveTo(sx, 14);
        lctx.lineTo(sx, 112);
        lctx.stroke();
      }
      // Subtle yellow drive-lane center dashes
      lctx.strokeStyle = '#d4a644';
      lctx.lineWidth = 3;
      lctx.setLineDash([18, 14]);
      lctx.beginPath();
      lctx.moveTo(22, 148);
      lctx.lineTo(490, 148);
      lctx.stroke();
    }
    const lotTex = new THREE.CanvasTexture(lotCanvas);
    lotTex.colorSpace = THREE.SRGBColorSpace;
    const parkingLotMat = new THREE.MeshStandardMaterial({
      map: lotTex,
      roughness: 0.90,
      metalness: 0.02,
      envMapIntensity: 0.2,
    });
    // Left & Right back parking aprons extending behind the back arch & side rooms
    const backParkingLot = new THREE.Mesh(new THREE.BoxGeometry(25.0, 0.14, 5.2), parkingLotMat);
    backParkingLot.position.set(0, -0.24, -18.4);
    backParkingLot.receiveShadow = true;
    this.tableGroup.add(backParkingLot);

    // Concrete wheel-stop curbs in the back parking lot
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.88, envMapIntensity: 0.2 });
    for (const cx of [-10.4, -8.1, 8.1, 10.4]) {
      const stop = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 0.22), curbMat);
      stop.position.set(cx, -0.10, -19.8);
      this.tableGroup.add(stop);
    }

    // Main rich dark walnut playfield surface (strong contrast against lighter backfield buildings, neon bumpers & shiny silver/gold ball!)
    const playfieldGeo = new THREE.BoxGeometry(15.2, 0.5, 30.2);
    const playfieldMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      color: 0x7c5c44,
      roughness: 0.74,
      metalness: 0.03,
      envMapIntensity: 0.22,
    });
    const playfield = new THREE.Mesh(playfieldGeo, playfieldMat);
    playfield.position.set(0, -0.25, -1.9);
    playfield.receiveShadow = true;
    this.tableGroup.add(playfield);

    // Red Curtain Lodge Visuals (Chevron Floor + Red Velvet Curtains) — ONLY visible when entering Lodge mode after opening a portal!
    this.lodgeVisualsGroup.visible = false;
    this.tableGroup.add(this.lodgeVisualsGroup);

    const chevronGeo = new THREE.PlaneGeometry(7.0, 6.6);
    const chevronMat = new THREE.MeshStandardMaterial({
      map: chevronTex,
      color: 0xe6ddd0,
      roughness: 0.72,
      metalness: 0.02,
      envMapIntensity: 0.22,
    });
    const chevronFloor = new THREE.Mesh(chevronGeo, chevronMat);
    chevronFloor.rotation.x = -Math.PI / 2;
    chevronFloor.position.set(-1.3, 0.015, 2.3);
    chevronFloor.receiveShadow = true;
    this.lodgeVisualsGroup.add(chevronFloor);

    // Subtle velvet burgundy border trim
    const lodgeBorderGeo = new THREE.RingGeometry(3.58, 3.70, 4);
    const lodgeBorderMat = new THREE.MeshStandardMaterial({
      color: 0x8f1d2c,
      roughness: 0.65,
      side: THREE.DoubleSide,
    });
    const lodgeBorder = new THREE.Mesh(lodgeBorderGeo, lodgeBorderMat);
    lodgeBorder.rotation.x = -Math.PI / 2;
    lodgeBorder.rotation.z = Math.PI / 4;
    lodgeBorder.position.set(-1.3, 0.02, 2.3);
    this.lodgeVisualsGroup.add(lodgeBorder);

    // Pleated Red Velvet Curtains confined STRICTLY around the chevron floor area (x = -4.80..2.20, z = -1.00..5.60).
    // Lives in its own lodgeCurtainGroup so it animates drawing closed briefly on a lock/Lodge event and disappears after ~2.8s!
    this.lodgeCurtainGroup.visible = false;
    this.tableGroup.add(this.lodgeCurtainGroup);

    const curtainMat = new THREE.MeshPhysicalMaterial({
      map: curtainTex,
      color: 0xb80e24,
      roughness: 0.88,
      metalness: 0.0,
      sheen: 1.0,
      sheenRoughness: 0.42,
      sheenColor: new THREE.Color(0xff3852),
      emissive: 0x5c0612,
      emissiveIntensity: 0.36,
      transparent: true,
      opacity: 1.0,
    });
    const curtainValanceMat = new THREE.MeshPhysicalMaterial({
      color: 0x8f0a1c,
      roughness: 0.84,
      metalness: 0.02,
      sheen: 0.9,
      sheenRoughness: 0.48,
      sheenColor: new THREE.Color(0xe62c46),
      emissive: 0x42040d,
      emissiveIntensity: 0.28,
      transparent: true,
      opacity: 1.0,
    });
    const curtainBrassMat = new THREE.MeshStandardMaterial({
      color: 0xd4a448,
      metalness: 0.72,
      roughness: 0.30,
      transparent: true,
      opacity: 1.0,
    });
    this.lodgeCurtainMats = [curtainMat, curtainValanceMat, curtainBrassMat];

    const addPleatedCurtainRun = (
      x1: number,
      z1: number,
      x2: number,
      z2: number,
      height: number,
      pleats: number
    ) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const angle = Math.atan2(dx, dz);
      const nx = -dz / len;
      const nz = dx / len;
      const pleatRadius = Math.max(0.13, Math.min(0.20, (len / pleats) * 0.58));
      const foldGeo = new THREE.CylinderGeometry(pleatRadius * 0.92, pleatRadius * 1.06, height, 10);

      for (let i = 0; i < pleats; i++) {
        const t = pleats === 1 ? 0.5 : i / (pleats - 1);
        const ripple = (i % 2 === 0 ? 1 : -1) * 0.05;
        const px = x1 + dx * t + nx * ripple;
        const pz = z1 + dz * t + nz * ripple;
        const fold = new THREE.Mesh(foldGeo, curtainMat);
        fold.position.set(px, height * 0.5, pz);
        fold.castShadow = true;
        fold.receiveShadow = true;
        this.lodgeCurtainGroup.add(fold);
        this.lodgeCurtainFolds.push({
          mesh: fold,
          baseX: px,
          baseZ: pz,
          nx,
          nz,
          phase: i * 0.65,
        });
      }

      // Overhead brass curtain rod & crimson valance strip
      const midX = (x1 + x2) * 0.5;
      const midZ = (z1 + z2) * 0.5;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, len + 0.22, 8), curtainBrassMat);
      rod.position.set(midX, height + 0.05, midZ);
      rod.rotation.order = 'YXZ';
      rod.rotation.y = angle;
      rod.rotation.x = Math.PI / 2;
      this.lodgeCurtainGroup.add(rod);

      const valance = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, len + 0.08), curtainValanceMat);
      valance.position.set(midX, height - 0.08, midZ);
      valance.rotation.y = angle;
      this.lodgeCurtainGroup.add(valance);
    };

    // Chevron floor bounds: center (-1.3, 2.3), width 7.0 (x: -4.80..+2.20), depth 6.6 (z: -1.00..+5.60)
    const chLeft = -4.80;
    const chRight = 2.20;
    const chBack = -1.00;
    const chFront = 5.60;
    const chMidX = -1.30;
    const chHalfW = 3.50;
    const chSideH = 1.65;
    const chFrontH = 1.72;

    // 1. Left & Right chevron-edge velvet drapes
    addPleatedCurtainRun(chLeft, chBack, chLeft, chFront, chSideH, 12);
    addPleatedCurtainRun(chRight, chBack, chRight, chFront, chSideH, 12);
    // 2. Back chevron-edge velvet drape
    addPleatedCurtainRun(chLeft, chBack, chRight, chBack, chFrontH, 14);

    // 3. Front overhead brass rod & crimson valance spanning the chevron floor front edge
    const frontRod = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, chHalfW * 2 + 0.24, 8), curtainBrassMat);
    frontRod.rotation.z = Math.PI / 2;
    frontRod.position.set(chMidX, chFrontH + 0.05, chFront);
    this.lodgeCurtainGroup.add(frontRod);

    const frontValance = new THREE.Mesh(new THREE.BoxGeometry(chHalfW * 2 + 0.14, 0.28, 0.24), curtainValanceMat);
    frontValance.position.set(chMidX, chFrontH - 0.08, chFront);
    this.lodgeCurtainGroup.add(frontValance);

    // 4. Animated Front Left & Right Red Velvet Drawing Curtains (anchored at outer chevron edges, scale.x draws closed to center!)
    const buildFrontDrawHalf = (group: THREE.Group, anchorX: number, dir: 1 | -1) => {
      group.position.set(anchorX, 0, chFront);
      const folds = 8;
      const foldGeo = new THREE.CylinderGeometry(0.20, 0.23, chFrontH - 0.06, 10);
      for (let i = 0; i < folds; i++) {
        const t = (i + 0.5) / folds;
        const localX = dir * (t * chHalfW);
        const rippleZ = (i % 2 === 0 ? 1 : -1) * 0.055;
        const fold = new THREE.Mesh(foldGeo, curtainMat);
        fold.position.set(localX, (chFrontH - 0.06) * 0.5, rippleZ);
        fold.castShadow = true;
        fold.receiveShadow = true;
        group.add(fold);
        this.lodgeCurtainFolds.push({
          mesh: fold,
          baseX: localX,
          baseZ: rippleZ,
          nx: 0,
          nz: 1,
          phase: i * 0.72,
        });
      }
      // Subtle gold hem trim along the leading inner edge
      const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, chFrontH - 0.08, 8), curtainBrassMat);
      hem.position.set(dir * (chHalfW - 0.04), (chFrontH - 0.08) * 0.5, 0.06);
      group.add(hem);
      this.lodgeCurtainGroup.add(group);
    };
    buildFrontDrawHalf(this.lodgeFrontCurtainLeft, chLeft, 1);
    buildFrontDrawHalf(this.lodgeFrontCurtainRight, chRight, -1);

    // 5. Four Corner Brass Finials at the exact corners of the chevron floor
    for (const [cx, cz, ch] of [
      [chLeft, chBack, chFrontH],
      [chRight, chBack, chFrontH],
      [chLeft, chFront, chFrontH],
      [chRight, chFront, chFrontH],
    ] as const) {
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), curtainBrassMat);
      finial.position.set(cx, ch + 0.08, cz);
      this.lodgeCurtainGroup.add(finial);
    }

    // Single Cohesive Right-Side Diner Floor STRICTLY inside the right diner wall (x = 7.38..11.86, never bleeding into shooter lane or center wood playfield!)
    const dinerSideTex = this.loadTexture('assets/textures/diner_checker.png', 2.2, 7.6);
    const dinerSideMat = new THREE.MeshStandardMaterial({
      map: dinerSideTex,
      color: 0xeee2d0,
      roughness: 0.68,
      metalness: 0.02,
      envMapIntensity: 0.24,
    });
    const dinerSidePlayfield = new THREE.Mesh(new THREE.BoxGeometry(4.48, 0.5, 18.2), dinerSideMat);
    dinerSidePlayfield.position.set(9.62, -0.17, 1.55);
    dinerSidePlayfield.receiveShadow = true;
    this.tableGroup.add(dinerSidePlayfield);

    // Crisp walnut bevel threshold strip along the raised diner edge (x = 7.26) connecting the main playfield & raised Diner terrace
    const dinerThreshold = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.52, 18.2),
      new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.72, metalness: 0.06 })
    );
    dinerThreshold.position.set(7.28, -0.18, 1.55);
    dinerThreshold.rotation.z = 0.22;
    this.tableGroup.add(dinerThreshold);

    // Custom Retro 1950s Diner Floor Emblem (turquoise & cherry starburst + pie/coffee graphic on right diner floor)
    const dinerEmblemCanvas = document.createElement('canvas');
    dinerEmblemCanvas.width = 256;
    dinerEmblemCanvas.height = 256;
    const dctx = dinerEmblemCanvas.getContext('2d');
    if (dctx) {
      dctx.clearRect(0, 0, 256, 256);
      // Outer turquoise ring & cream badge
      dctx.fillStyle = '#185450';
      dctx.beginPath();
      dctx.arc(128, 128, 122, 0, Math.PI * 2);
      dctx.fill();
      dctx.strokeStyle = '#ff6b8b';
      dctx.lineWidth = 10;
      dctx.beginPath();
      dctx.arc(128, 128, 114, 0, Math.PI * 2);
      dctx.stroke();
      dctx.fillStyle = '#fdf0d5';
      dctx.beginPath();
      dctx.arc(128, 128, 96, 0, Math.PI * 2);
      dctx.fill();
      // Atomic starburst accents
      dctx.fillStyle = '#24a89e';
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        dctx.beginPath();
        dctx.arc(128 + Math.cos(a) * 82, 128 + Math.sin(a) * 82, 6, 0, Math.PI * 2);
        dctx.fill();
      }
      // Retro cherry pie slice
      dctx.fillStyle = '#d62c3e';
      dctx.beginPath();
      dctx.moveTo(68, 146);
      dctx.lineTo(186, 146);
      dctx.lineTo(156, 86);
      dctx.closePath();
      dctx.fill();
      dctx.fillStyle = '#e0a254';
      dctx.fillRect(64, 144, 126, 18);
      dctx.fillStyle = '#ffffff';
      dctx.beginPath();
      dctx.arc(138, 98, 16, 0, Math.PI * 2);
      dctx.fill();
      dctx.fillStyle = '#d62c3e';
      dctx.beginPath();
      dctx.arc(138, 86, 6, 0, Math.PI * 2);
      dctx.fill();
    }
    const dinerEmblemTex = new THREE.CanvasTexture(dinerEmblemCanvas);
    dinerEmblemTex.colorSpace = THREE.SRGBColorSpace;
    const dinerEmblem = new THREE.Mesh(
      new THREE.CircleGeometry(1.12, 32),
      new THREE.MeshStandardMaterial({
        map: dinerEmblemTex,
        transparent: true,
        roughness: 0.62,
        metalness: 0.04,
      })
    );
    dinerEmblem.rotation.x = -Math.PI / 2;
    dinerEmblem.position.set(9.2, 0.092, -0.35);
    this.tableGroup.add(dinerEmblem);

    // Unique 1950s Googie Chrome & Turquoise Pinecrest Diner Sign along far-right Diner wall
    const dinerWallCanvas = document.createElement('canvas');
    dinerWallCanvas.width = 512;
    dinerWallCanvas.height = 176;
    const wctx = dinerWallCanvas.getContext('2d');
    if (wctx) {
      wctx.clearRect(0, 0, 512, 176);
      // Rounded 1950s chrome-bezel boomerang panel
      const r = 36;
      wctx.beginPath();
      wctx.moveTo(r + 6, 10);
      wctx.lineTo(506 - r, 10);
      wctx.quadraticCurveTo(506, 10, 506, 10 + r);
      wctx.lineTo(506, 166 - r);
      wctx.quadraticCurveTo(506, 166, 506 - r, 166);
      wctx.lineTo(r + 6, 166);
      wctx.quadraticCurveTo(6, 166, 6, 166 - r);
      wctx.lineTo(6, 10 + r);
      wctx.quadraticCurveTo(6, 10, r + 6, 10);
      wctx.closePath();
      const grad = wctx.createLinearGradient(0, 10, 0, 166);
      grad.addColorStop(0, '#167a74');
      grad.addColorStop(0.55, '#0f5450');
      grad.addColorStop(1, '#0b3a38');
      wctx.fillStyle = grad;
      wctx.fill();
      wctx.strokeStyle = '#e8f4f8';
      wctx.lineWidth = 10;
      wctx.stroke();
      wctx.strokeStyle = '#ff5484';
      wctx.lineWidth = 4;
      wctx.stroke();

      // Atomic 1950s starbursts flanking the diner name
      const drawStarburst = (sx: number, sy: number) => {
        wctx.strokeStyle = '#ffd868';
        wctx.lineWidth = 3;
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          const len = i % 2 === 0 ? 22 : 13;
          wctx.beginPath();
          wctx.moveTo(sx, sy);
          wctx.lineTo(sx + Math.cos(a) * len, sy + Math.sin(a) * len);
          wctx.stroke();
        }
      };
      drawStarburst(54, 88);
      drawStarburst(458, 88);

      // Retro italic diner script title
      wctx.textAlign = 'center';
      wctx.textBaseline = 'middle';
      wctx.font = 'italic 900 44px "Brush Script MT", "Segoe Script", Georgia, serif';
      wctx.fillStyle = '#081e1c';
      wctx.fillText('Pinecrest Diner', 259, 71);
      wctx.fillStyle = '#fff6df';
      wctx.fillText('Pinecrest Diner', 256, 68);

      // Cherry-pink ribbon bar for subtitle
      wctx.fillStyle = '#e83862';
      wctx.fillRect(126, 108, 260, 34);
      wctx.fillStyle = '#fff8ec';
      wctx.font = '800 22px "Trebuchet MS", sans-serif';
      wctx.fillText('CHERRY PIE • COFFEE', 256, 126);
    }
    const dinerWallTex = new THREE.CanvasTexture(dinerWallCanvas);
    dinerWallTex.colorSpace = THREE.SRGBColorSpace;
    const dinerWallPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 1.12),
      new THREE.MeshStandardMaterial({
        map: dinerWallTex,
        emissiveMap: dinerWallTex,
        emissive: 0xffe4d0,
        emissiveIntensity: 0.20,
        transparent: true,
        roughness: 0.36,
      })
    );
    dinerWallPanel.position.set(11.72, 1.56, -3.55);
    dinerWallPanel.rotation.y = -Math.PI / 2;
    this.tableGroup.add(dinerWallPanel);

    // 3D Vintage Diner Room-to-Room Doorway Arch connecting Upper Backroom & Lower Area
    const doorFrameMat = new THREE.MeshStandardMaterial({
      color: 0x9c2234,
      roughness: 0.58,
      metalness: 0.15,
      envMapIntensity: 0.28,
    });
    const doorChromeMat = new THREE.MeshStandardMaterial({
      color: 0xc2ccd4,
      metalness: 0.38,
      roughness: 0.56,
      envMapIntensity: 0.34,
    });
    const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.95, 0.26), doorFrameMat);
    leftJamb.position.set(8.22, 0.98, DINER_ROOM_DOOR_POS.z);
    leftJamb.castShadow = true;
    this.tableGroup.add(leftJamb);

    const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.95, 0.26), doorFrameMat);
    rightJamb.position.set(10.22, 0.98, DINER_ROOM_DOOR_POS.z);
    rightJamb.castShadow = true;
    this.tableGroup.add(rightJamb);

    const doorTransom = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.26, 0.28), doorChromeMat);
    doorTransom.position.set(DINER_ROOM_DOOR_POS.x, 1.98, DINER_ROOM_DOOR_POS.z);
    this.tableGroup.add(doorTransom);

    // 3 Extra-Wide Open Bidirectional Main Playfield <-> Diner Gates along x = 5.9 (aligned cleanly to physics openings)
    const exitDoorSpecs = [
      { ez: -1.35, halfSpan: 1.10 },
      { ez: 1.60, halfSpan: 1.35 },
      { ez: 4.55, halfSpan: 1.10 },
    ];
    const exitArrowMat = new THREE.MeshBasicMaterial({
      color: 0x52f5c0,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
    });
    const exitTriShape = new THREE.Shape();
    exitTriShape.moveTo(-0.36, 0);
    exitTriShape.lineTo(0.22, -0.28);
    exitTriShape.lineTo(0.22, 0.28);
    exitTriShape.closePath();
    const exitArrowGeo = new THREE.ShapeGeometry(exitTriShape);
    for (const { ez, halfSpan } of exitDoorSpecs) {
      const postTop = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.10, 0.14), doorChromeMat);
      postTop.position.set(TABLE_BOUNDS.shooterDividerX, 0.55, ez - halfSpan);
      this.tableGroup.add(postTop);
      const postBot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.10, 0.14), doorChromeMat);
      postBot.position.set(TABLE_BOUNDS.shooterDividerX, 0.55, ez + halfSpan);
      this.tableGroup.add(postBot);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, halfSpan * 2 + 0.18), doorFrameMat);
      lintel.position.set(TABLE_BOUNDS.shooterDividerX, 1.14, ez);
      this.tableGroup.add(lintel);
      // Bidirectional chevron arrows showing balls travel freely both into and out of the Diner
      const arrowLeft = new THREE.Mesh(exitArrowGeo, exitArrowMat);
      arrowLeft.rotation.x = -Math.PI / 2;
      arrowLeft.position.set(TABLE_BOUNDS.shooterDividerX + 0.18, 0.035, ez + 0.24);
      this.tableGroup.add(arrowLeft);
      const arrowRight = new THREE.Mesh(exitArrowGeo, exitArrowMat);
      arrowRight.rotation.x = -Math.PI / 2;
      arrowRight.rotation.z = Math.PI;
      arrowRight.position.set(TABLE_BOUNDS.shooterDividerX - 0.18, 0.035, ez - 0.24);
      this.tableGroup.add(arrowRight);
    }

    // Back-Playfield OWL CAVE (rocky stone arch, dark cavern mouth & glowing amber owl eyes at OWL_CAVE_POS)
    const caveGroup = new THREE.Group();
    caveGroup.position.set(OWL_CAVE_POS.x, 0, OWL_CAVE_POS.z);
    caveGroup.rotation.y = 0.34;
    caveGroup.scale.setScalar(0.82);
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x3b3840,
      roughness: 0.92,
      metalness: 0.06,
    });
    const caveLeftRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 1), stoneMat);
    caveLeftRock.scale.set(0.75, 1.35, 1.1);
    caveLeftRock.position.set(-0.78, 0.62, -0.15);
    caveLeftRock.castShadow = true;
    caveGroup.add(caveLeftRock);

    const caveRightRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 1), stoneMat);
    caveRightRock.scale.set(0.75, 1.35, 1.1);
    caveRightRock.position.set(0.78, 0.62, -0.15);
    caveRightRock.castShadow = true;
    caveGroup.add(caveRightRock);

    const caveArch = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.26, 8, 16, Math.PI), stoneMat);
    caveArch.position.set(0, 0.85, -0.18);
    caveArch.castShadow = true;
    caveGroup.add(caveArch);

    const caveDarkMouth = new THREE.Mesh(
      new THREE.CircleGeometry(0.72, 16),
      new THREE.MeshBasicMaterial({ color: 0x060509 })
    );
    caveDarkMouth.position.set(0, 0.72, -0.58);
    caveGroup.add(caveDarkMouth);

    const owlEyeMat = new THREE.MeshBasicMaterial({ color: 0xffc848 });
    const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), owlEyeMat);
    leftEye.position.set(-0.18, 0.92, -0.45);
    caveGroup.add(leftEye);
    const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), owlEyeMat);
    rightEye.position.set(0.18, 0.92, -0.45);
    caveGroup.add(rightEye);
    this.tableGroup.add(caveGroup);

    // Lockers Area Ball Bounceback Kicker Pad + Up-Right Return Arrow (prevents any ball from sticking near lockers!)
    const ejectPad = new THREE.Mesh(
      new THREE.CylinderGeometry(LOCKER_EJECT_POS.radius * 0.84, LOCKER_EJECT_POS.radius * 0.92, 0.08, 20),
      new THREE.MeshStandardMaterial({
        color: 0x264c62,
        emissive: 0x3ec8f0,
        emissiveIntensity: 0.72,
        roughness: 0.3,
        metalness: 0.55,
      })
    );
    ejectPad.position.set(LOCKER_EJECT_POS.x, 0.04, LOCKER_EJECT_POS.z);
    this.tableGroup.add(ejectPad);

    const ejectRing = new THREE.Mesh(
      new THREE.TorusGeometry(LOCKER_EJECT_POS.radius * 0.90, 0.06, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0x7ce8ff })
    );
    ejectRing.rotation.x = Math.PI / 2;
    ejectRing.position.set(LOCKER_EJECT_POS.x, 0.09, LOCKER_EJECT_POS.z);
    this.tableGroup.add(ejectRing);

    const ejectArrow = new THREE.Mesh(
      exitArrowGeo,
      new THREE.MeshBasicMaterial({ color: 0x7ce8ff, transparent: true, opacity: 0.88, side: THREE.DoubleSide })
    );
    ejectArrow.rotation.x = -Math.PI / 2;
    ejectArrow.rotation.z = Math.PI + 0.55;
    ejectArrow.position.set(LOCKER_EJECT_POS.x + 0.52, 0.04, LOCKER_EJECT_POS.z - 0.32);
    this.tableGroup.add(ejectArrow);

    // Back-Left Secret "Timber Study" Cabin Deck (behind the Rotating Bookshelf!)
    const studyFloorMat = new THREE.MeshStandardMaterial({
      map: this.pbrWoodMap,
      normalMap: this.pbrWoodNorm,
      color: 0x5c3e26,
      roughness: 0.74,
      metalness: 0.03,
      envMapIntensity: 0.24,
    });
    const timberStudyDeck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.5, 4.8), studyFloorMat);
    timberStudyDeck.position.set(-9.2, -0.24, -9.35);
    timberStudyDeck.receiveShadow = true;
    this.tableGroup.add(timberStudyDeck);

    // Cabin log-wall backdrop framing the Secret Timber Study
    const studyWallMat = new THREE.MeshStandardMaterial({
      map: this.pbrBarkMap,
      normalMap: this.pbrBarkNorm,
      color: 0x4e3422,
      roughness: 0.88,
      envMapIntensity: 0.2,
    });
    const studyBackWall = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.2, 0.28), studyWallMat);
    studyBackWall.position.set(-9.2, 1.1, -11.65);
    studyBackWall.castShadow = true;
    this.tableGroup.add(studyBackWall);

    const studyOuterWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.2, 4.6), studyWallMat);
    studyOuterWall.position.set(-11.15, 1.1, -9.35);
    studyOuterWall.castShadow = true;
    this.tableGroup.add(studyOuterWall);

    // Expanded Left 777 Casino Room Deck (rich vintage burgundy casino carpet meeting Timber Study cleanly!)
    const slotAlcoveMat = new THREE.MeshStandardMaterial({
      map: this.pbrFabricMap,
      normalMap: this.pbrFabricNorm,
      color: 0x761d2c,
      roughness: 0.84,
      metalness: 0.02,
      envMapIntensity: 0.22,
    });
    const slotAlcoveDeck = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.5, 5.6), slotAlcoveMat);
    slotAlcoveDeck.position.set(-9.15, -0.24, -4.35);
    slotAlcoveDeck.receiveShadow = true;
    this.tableGroup.add(slotAlcoveDeck);

    // Warm diner pie ring (inside the right-side Diner beneath the floating cherry pie plate!)
    this.pieGlowRingMat = new THREE.MeshBasicMaterial({
      color: 0xd9664a,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    });
    this.pieGlowRing = new THREE.Mesh(new THREE.RingGeometry(0.84, 1.02, 28), this.pieGlowRingMat);
    this.pieGlowRing.rotation.x = -Math.PI / 2;
    this.pieGlowRing.position.set(10.1, 0.024, -3.55);
    this.tableGroup.add(this.pieGlowRing);

    // Subtle glowing target ring directly beneath the swaying center-playfield Hanging Stoplight
    const stoplightRing = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.62, 24),
      new THREE.MeshBasicMaterial({ color: 0xffc842, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    stoplightRing.rotation.x = -Math.PI / 2;
    stoplightRing.position.set(STOPLIGHT_POS.x, 0.026, STOPLIGHT_POS.z);
    this.tableGroup.add(stoplightRing);

    // Mirror-Ball Portal Medallion
    this.portalDiscMat = new THREE.MeshBasicMaterial({
      color: 0x4b7488,
      transparent: true,
      opacity: 0.28,
    });
    this.portalDisc = new THREE.Mesh(new THREE.CircleGeometry(PORTAL_POS.radius, 28), this.portalDiscMat);
    this.portalDisc.rotation.x = -Math.PI / 2;
    this.portalDisc.position.set(PORTAL_POS.x, 0.028, PORTAL_POS.z);
    this.tableGroup.add(this.portalDisc);

    this.portalRingMat = new THREE.MeshStandardMaterial({
      color: 0xaab8c2,
      emissive: 0x2c4a5e,
      emissiveIntensity: 0.25,
      roughness: 0.54,
      metalness: 0.42,
      envMapIntensity: 0.34,
    });
    this.portalRing = new THREE.Mesh(new THREE.TorusGeometry(PORTAL_POS.radius * 1.03, 0.08, 10, 28), this.portalRingMat);
    this.portalRing.rotation.x = Math.PI / 2;
    this.portalRing.position.set(PORTAL_POS.x, 0.07, PORTAL_POS.z);
    this.tableGroup.add(this.portalRing);

    // Coffee Skill Shot warm brass ring
    this.coffeeBeacon = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.66, 24),
      new THREE.MeshBasicMaterial({ color: 0xe6b45c, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
    );
    this.coffeeBeacon.rotation.x = -Math.PI / 2;
    this.coffeeBeacon.position.set(COFFEE_TARGET_POS.x, 0.028, COFFEE_TARGET_POS.z);
    this.tableGroup.add(this.coffeeBeacon);

    // Mystery Medallion center ring (muted antique gold/plum)
    this.mysteryBeacon = new THREE.Mesh(
      new THREE.RingGeometry(0.48, 0.72, 6),
      new THREE.MeshBasicMaterial({ color: 0xb68ed4, transparent: true, opacity: 0.6, side: THREE.DoubleSide })
    );
    this.mysteryBeacon.rotation.x = -Math.PI / 2;
    this.mysteryBeacon.position.set(MYSTERY_TARGET_POS.x, 0.028, MYSTERY_TARGET_POS.z);
    this.tableGroup.add(this.mysteryBeacon);

    // Outer Pacific Northwest dark walnut/cedar cabinet rails (trimmed flush to arch & side-room openings, zero protruding corners!)
    const cabMat = new THREE.MeshStandardMaterial({
      map: this.pbrWoodMap,
      normalMap: this.pbrWoodNorm,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: this.pbrWoodRough,
      color: 0x6b4c3a,
      roughness: 0.70,
      metalness: 0.05,
      envMapIntensity: 0.25,
    });
    const brassTrimMat = new THREE.MeshStandardMaterial({
      map: this.pbrMetalMap,
      color: 0xc29c54,
      roughness: 0.56,
      metalness: 0.44,
      envMapIntensity: 0.34,
    });

    // Left lower cabinet rail (starts cleanly at z = -1.65 below Western Wing, capped with brass end-post)
    const leftRailLower = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.5, 14.85), cabMat);
    leftRailLower.position.set(-7.55, 0.5, 5.775);
    leftRailLower.castShadow = true;
    leftRailLower.receiveShadow = true;
    this.tableGroup.add(leftRailLower);

    const leftRailCap = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.58, 0.22), brassTrimMat);
    leftRailCap.position.set(-7.55, 0.52, -1.65);
    this.tableGroup.add(leftRailCap);

    // Right rail trimmed flush to top arch (z = -9.4..-6.9) and below Diner Exit Door 3 (z = 5.65..13.2), zero protruding upper-right corner!
    const rightRailUpper = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.5, 2.5), cabMat);
    rightRailUpper.position.set(7.55, 0.5, -8.15);
    rightRailUpper.castShadow = true;
    rightRailUpper.receiveShadow = true;
    this.tableGroup.add(rightRailUpper);

    const rightRailLower = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.5, 7.55), cabMat);
    rightRailLower.position.set(7.55, 0.5, 9.425);
    rightRailLower.castShadow = true;
    rightRailLower.receiveShadow = true;
    this.tableGroup.add(rightRailLower);

    const rightRailCap = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.58, 0.22), brassTrimMat);
    rightRailCap.position.set(7.55, 0.52, 5.65);
    this.tableGroup.add(rightRailCap);

    // Satin brushed-pewter side-rail trim strips along lower cabinet edges (toned down so pinball stays shiniest)
    const chromeTrimMat = new THREE.MeshStandardMaterial({
      color: 0xbcc6d0,
      metalness: 0.40,
      roughness: 0.58,
      envMapIntensity: 0.34,
    });
    const leftChrome = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 14.85), chromeTrimMat);
    leftChrome.position.set(-7.55, 1.3, 5.775);
    this.tableGroup.add(leftChrome);

    const rightChrome = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 7.55), chromeTrimMat);
    rightChrome.position.set(7.55, 1.3, 9.425);
    this.tableGroup.add(rightChrome);

    const bottomRail = new THREE.Mesh(new THREE.BoxGeometry(15.75, 1.4, 0.8), cabMat);
    bottomRail.position.set(0, 0.45, 13.2);
    this.tableGroup.add(bottomRail);

    const lockbar = new THREE.Mesh(new THREE.BoxGeometry(15.85, 0.24, 0.86), chromeTrimMat);
    lockbar.position.set(0, 1.22, 13.2);
    this.tableGroup.add(lockbar);

    // Engraved Brushed-Brass Plate on the front of the pinball cabinet reading "Welcome to Lodger Pinball"
    const brassPlateCanvas = document.createElement('canvas');
    brassPlateCanvas.width = 768;
    brassPlateCanvas.height = 144;
    const bpCtx = brassPlateCanvas.getContext('2d');
    if (bpCtx) {
      const grad = bpCtx.createLinearGradient(0, 0, 768, 144);
      grad.addColorStop(0, '#c89b3c');
      grad.addColorStop(0.45, '#f2d37c');
      grad.addColorStop(0.55, '#e2ba56');
      grad.addColorStop(1, '#a67b26');
      bpCtx.fillStyle = grad;
      bpCtx.fillRect(0, 0, 768, 144);
      // Subtle brushed grain lines
      bpCtx.fillStyle = 'rgba(255, 248, 210, 0.08)';
      for (let y = 0; y < 144; y += 3) {
        bpCtx.fillRect(0, y, 768, 1);
      }
      // Engraved inner border & corner rivets
      bpCtx.strokeStyle = '#3b240c';
      bpCtx.lineWidth = 6;
      bpCtx.strokeRect(10, 10, 748, 124);
      bpCtx.fillStyle = '#5c3a14';
      for (const [rx, ry] of [
        [28, 28],
        [740, 28],
        [28, 116],
        [740, 116],
      ]) {
        bpCtx.beginPath();
        bpCtx.arc(rx, ry, 7, 0, Math.PI * 2);
        bpCtx.fill();
      }
      bpCtx.fillStyle = '#241406';
      bpCtx.font = '800 46px Georgia, "Times New Roman", serif';
      bpCtx.textAlign = 'center';
      bpCtx.textBaseline = 'middle';
      bpCtx.fillText('Welcome to Lodger Pinball', 384, 74);
    }
    const brassPlateTex = new THREE.CanvasTexture(brassPlateCanvas);
    brassPlateTex.colorSpace = THREE.SRGBColorSpace;
    brassPlateTex.anisotropy = 8;
    const brassPlate = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 0.78, 0.08),
      new THREE.MeshStandardMaterial({
        map: brassPlateTex,
        metalness: 0.84,
        roughness: 0.24,
        emissive: 0x3a2608,
        emissiveIntensity: 0.38,
      })
    );
    brassPlate.position.set(0, 0.36, 13.68);
    brassPlate.rotation.x = -0.18;
    this.tableGroup.add(brassPlate);

    // Illuminated BALL SAVE insert between lower flippers (lit by 777 Slot Machine / launch save)
    const bsCanvas = document.createElement('canvas');
    bsCanvas.width = 128;
    bsCanvas.height = 128;
    const bsCtx = bsCanvas.getContext('2d');
    if (bsCtx) {
      bsCtx.fillStyle = '#0e2c20';
      bsCtx.fillRect(0, 0, 128, 128);
      bsCtx.strokeStyle = '#5ee69c';
      bsCtx.lineWidth = 8;
      bsCtx.beginPath();
      bsCtx.arc(64, 64, 54, 0, Math.PI * 2);
      bsCtx.stroke();
      bsCtx.fillStyle = '#d8ffea';
      bsCtx.font = 'bold 26px monospace';
      bsCtx.textAlign = 'center';
      bsCtx.fillText('BALL', 64, 56);
      bsCtx.fillText('SAVE', 64, 86);
    }
    const bsTex = new THREE.CanvasTexture(bsCanvas);
    bsTex.colorSpace = THREE.SRGBColorSpace;
    this.ballSaveMat = new THREE.MeshStandardMaterial({
      map: bsTex,
      emissiveMap: bsTex,
      emissive: 0x38d982,
      emissiveIntensity: 0.12,
      roughness: 0.28,
    });
    this.ballSaveMesh = new THREE.Mesh(new THREE.CircleGeometry(0.48, 24), this.ballSaveMat);
    this.ballSaveMesh.rotation.x = -Math.PI / 2;
    this.ballSaveMesh.position.set(-0.71, 0.03, 11.35);
    this.tableGroup.add(this.ballSaveMesh);

    // Playfield walls & vintage crimson-wood slingshots
    const wallMat = new THREE.MeshStandardMaterial({
      map: this.pbrWoodMap,
      normalMap: this.pbrWoodNorm,
      color: 0x423026,
      roughness: 0.52,
      metalness: 0.18,
    });
    const slingMat = new THREE.MeshStandardMaterial({
      color: 0xa82e3c,
      emissive: 0x3b0c14,
      emissiveIntensity: 0.18,
      roughness: 0.38,
    });

    for (const w of this.physics.walls) {
      if (w.isOneWayGate || w.hideMesh) continue;
      const dx = w.x2 - w.x1;
      const dz = w.z2 - w.z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.05) continue;
      const h = w.isSlingshot ? 0.6 : 0.7;
      const thick = w.isSlingshot ? 0.16 : 0.14;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(len, h, thick), w.isSlingshot ? slingMat : brassTrimMat);
      mesh.position.set((w.x1 + w.x2) * 0.5, h * 0.5, (w.z1 + w.z2) * 0.5);
      mesh.rotation.y = -Math.atan2(dz, dx);
      mesh.castShadow = Boolean(w.isSlingshot);
      mesh.receiveShadow = true;
      this.tableGroup.add(mesh);
    }

    // Full-Width Backbox spanning the main playfield AND both side playfields!
    const backboxFrame = new THREE.Mesh(new THREE.BoxGeometry(25.6, 9.4, 0.9), wallMat);
    backboxFrame.position.set(0, 4.7, -17.7);
    this.tableGroup.add(backboxFrame);

    const backglass = new THREE.Mesh(
      new THREE.PlaneGeometry(24.4, 8.4),
      new THREE.MeshStandardMaterial({
        map: backglassTex,
        emissiveMap: backglassTex,
        emissive: 0xfff4e6,
        emissiveIntensity: 0.36,
        roughness: 0.25,
      })
    );
    backglass.position.set(0, 4.8, -17.2);
    this.tableGroup.add(backglass);

    // Illuminated Backglass Locked Balls Display (clearly shows OWL LOCKS & MIRROR LOCKS on the backbox!)
    this.backglassLockCanvas = document.createElement('canvas');
    this.backglassLockCanvas.width = 512;
    this.backglassLockCanvas.height = 96;
    this.backglassLockTex = new THREE.CanvasTexture(this.backglassLockCanvas);
    this.backglassLockTex.colorSpace = THREE.SRGBColorSpace;
    this.updateBackglassLocks(0, 0);
    const lockDisplayMat = new THREE.MeshStandardMaterial({
      map: this.backglassLockTex,
      emissiveMap: this.backglassLockTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.78,
      roughness: 0.2,
    });
    const lockDisplayMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 1.42), lockDisplayMat);
    lockDisplayMesh.position.set(0, 6.45, -17.08);
    this.tableGroup.add(lockDisplayMesh);

    // Lit Graphic Topper Sign perched on top of the Backglass (bird on powerline + green "Welcome to LODGER PINBALL" street sign!)
    const topperTex = this.loadTexture('assets/textures/topper_sign.jpg', 1, 1, true);
    topperTex.wrapS = THREE.ClampToEdgeWrapping;
    topperTex.wrapT = THREE.ClampToEdgeWrapping;
    const topperHousing = new THREE.Mesh(new THREE.BoxGeometry(15.2, 3.6, 0.65), wallMat);
    topperHousing.position.set(0, 11.2, -17.65);
    this.tableGroup.add(topperHousing);

    const topperTrim = new THREE.Mesh(new THREE.BoxGeometry(15.4, 0.16, 0.72), brassTrimMat);
    topperTrim.position.set(0, 13.02, -17.65);
    this.tableGroup.add(topperTrim);

    const topperSign = new THREE.Mesh(
      new THREE.PlaneGeometry(14.6, 3.25),
      new THREE.MeshStandardMaterial({
        map: topperTex,
        emissiveMap: topperTex,
        emissive: 0xfff2d6,
        emissiveIntensity: 0.72,
        roughness: 0.22,
      })
    );
    topperSign.position.set(0, 11.2, -17.28);
    this.tableGroup.add(topperSign);

    // Mode-reactive Red Neon Outline framing above and around the Top Backglass Topper ("WELCOME TO LODGER PINBALL")
    {
      const nxL = -7.68;
      const nxR = 7.68;
      const nyB = 9.48;
      const nyT = 13.28;
      const nz = -17.20;
      const r = 0.42;
      const topperNeonPath = new THREE.CurvePath<THREE.Vector3>();
      // Bottom edge -> bottom-right corner -> right edge -> top-right corner -> top edge -> top-left corner -> left edge -> bottom-left corner
      topperNeonPath.add(new THREE.LineCurve3(new THREE.Vector3(nxL + r, nyB, nz), new THREE.Vector3(nxR - r, nyB, nz)));
      topperNeonPath.add(
        new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(nxR - r, nyB, nz),
          new THREE.Vector3(nxR, nyB, nz),
          new THREE.Vector3(nxR, nyB + r, nz)
        )
      );
      topperNeonPath.add(new THREE.LineCurve3(new THREE.Vector3(nxR, nyB + r, nz), new THREE.Vector3(nxR, nyT - r, nz)));
      topperNeonPath.add(
        new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(nxR, nyT - r, nz),
          new THREE.Vector3(nxR, nyT, nz),
          new THREE.Vector3(nxR - r, nyT, nz)
        )
      );
      topperNeonPath.add(new THREE.LineCurve3(new THREE.Vector3(nxR - r, nyT, nz), new THREE.Vector3(nxL + r, nyT, nz)));
      topperNeonPath.add(
        new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(nxL + r, nyT, nz),
          new THREE.Vector3(nxL, nyT, nz),
          new THREE.Vector3(nxL, nyT - r, nz)
        )
      );
      topperNeonPath.add(new THREE.LineCurve3(new THREE.Vector3(nxL, nyT - r, nz), new THREE.Vector3(nxL, nyB + r, nz)));
      topperNeonPath.add(
        new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(nxL, nyB + r, nz),
          new THREE.Vector3(nxL, nyB, nz),
          new THREE.Vector3(nxL + r, nyB, nz)
        )
      );

      const topperNeonTube = new THREE.Mesh(
        new THREE.TubeGeometry(topperNeonPath, 112, 0.085, 10, true),
        this.redNeonTubeMat
      );
      this.tableGroup.add(topperNeonTube);

      const topperNeonHalo = new THREE.Mesh(
        new THREE.TubeGeometry(topperNeonPath, 112, 0.22, 10, true),
        this.redNeonHaloMat
      );
      topperNeonHalo.visible = false;
      this.redNeonHaloMeshes.push(topperNeonHalo);
      this.tableGroup.add(topperNeonHalo);

      // Subtle dark brushed-steel mounting standoffs holding the neon outline to the topper housing
      const clipMat = new THREE.MeshStandardMaterial({ color: 0x1e1a1a, metalness: 0.72, roughness: 0.36 });
      const clipGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.26, 8);
      for (const [cx, cy] of [
        [-5.2, nyT - 0.14],
        [0, nyT - 0.14],
        [5.2, nyT - 0.14],
        [-5.2, nyB + 0.06],
        [5.2, nyB + 0.06],
      ] as const) {
        const clip = new THREE.Mesh(clipGeo, clipMat);
        clip.position.set(cx, cy, nz - 0.12);
        clip.rotation.x = Math.PI / 2;
        this.tableGroup.add(clip);
      }
    }

    // Panoramic Washington State Mountain & Waterfall Landscape surrounding the back & sides (no black void!)
    const landscapeTex = this.loadTexture('assets/textures/pnw_landscape_backdrop.png', 1, 1, true);
    landscapeTex.wrapS = THREE.ClampToEdgeWrapping;
    landscapeTex.wrapT = THREE.ClampToEdgeWrapping;
    const landscapeGeo = new THREE.CylinderGeometry(58, 58, 52, 48, 1, true, Math.PI * 0.45, Math.PI * 1.10);
    const landscapeMat = new THREE.MeshBasicMaterial({
      map: landscapeTex,
      color: 0xd8e6f0,
      side: THREE.BackSide,
      fog: false,
    });
    const landscapeBackdrop = new THREE.Mesh(landscapeGeo, landscapeMat);
    landscapeBackdrop.position.set(0, 6.5, 4.0);
    this.scene.add(landscapeBackdrop);

    // Misty evergreen forest valley floor extending beneath & around the table into the mountain landscape
    const valleyFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 120),
      new THREE.MeshStandardMaterial({
        map: grassTex,
        color: 0x3b4e3c,
        roughness: 0.96,
        metalness: 0.0,
      })
    );
    valleyFloor.rotation.x = -Math.PI / 2;
    valleyFloor.position.set(0, -1.35, -8.0);
    this.scene.add(valleyFloor);

    // Dynamic Rolling Background Mystery Fog banks drifting behind the table
    const bgFogCanvas = document.createElement('canvas');
    bgFogCanvas.width = 256;
    bgFogCanvas.height = 128;
    const fctx = bgFogCanvas.getContext('2d');
    if (fctx) {
      const grad = fctx.createRadialGradient(128, 64, 14, 128, 64, 118);
      grad.addColorStop(0, 'rgba(182, 208, 224, 0.45)');
      grad.addColorStop(0.55, 'rgba(146, 178, 198, 0.20)');
      grad.addColorStop(1, 'rgba(120, 150, 170, 0.0)');
      fctx.fillStyle = grad;
      fctx.fillRect(0, 0, 256, 128);
    }
    const bgFogTex = new THREE.CanvasTexture(bgFogCanvas);
    const bgFogSpecs = [
      { x: -18, y: 5.5, z: -24, w: 28, h: 11, speed: 0.22, phase: 0.0 },
      { x: 0, y: 7.0, z: -27, w: 34, h: 13, speed: 0.17, phase: 2.1 },
      { x: 18, y: 5.8, z: -24, w: 28, h: 11, speed: 0.25, phase: 4.0 },
      { x: -10, y: 10.5, z: -31, w: 32, h: 12, speed: 0.14, phase: 1.2 },
      { x: 11, y: 9.8, z: -31, w: 32, h: 12, speed: 0.19, phase: 3.5 },
    ];
    for (const cfg of bgFogSpecs) {
      const mat = new THREE.MeshBasicMaterial({
        map: bgFogTex,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(cfg.w, cfg.h), mat);
      mesh.position.set(cfg.x, cfg.y, cfg.z);
      this.scene.add(mesh);
      this.bgFogPlanes.push({ mesh, mat, baseX: cfg.x, baseZ: cfg.z, speed: cfg.speed, phase: cfg.phase });
    }

    // Elevated Velvet Stage Riser adjacent to the backglass + Realistic Opening/Closing Red Velvet Curtains!
    const stageRiserGroup = new THREE.Group();
    stageRiserGroup.position.set(-10.1, 0, -15.15);
    stageRiserGroup.rotation.y = 0.24;
    const riserBase = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.52, 2.9), cabMat);
    riserBase.position.set(0, 1.26, 0);
    riserBase.castShadow = true;
    riserBase.receiveShadow = true;
    stageRiserGroup.add(riserBase);
    const riserTrim = new THREE.Mesh(new THREE.BoxGeometry(3.96, 0.14, 3.06), brassTrimMat);
    riserTrim.position.set(0, 2.52, 0);
    stageRiserGroup.add(riserTrim);
    const stageMarqueeTex = this.createCrispSignTexture(
      '#240818',
      '#ff4da6',
      '#ffe4f4',
      'VELVET STAGE',
      'LIVE MUSIC',
      'velvet_deco'
    );
    const stageMarquee = new THREE.Mesh(
      new THREE.PlaneGeometry(3.0, 0.72),
      new THREE.MeshStandardMaterial({
        map: stageMarqueeTex,
        emissiveMap: stageMarqueeTex,
        emissive: 0xff4da6,
        emissiveIntensity: 0.72,
        transparent: true,
        roughness: 0.25,
      })
    );
    stageMarquee.position.set(0, 1.82, 1.48);
    stageRiserGroup.add(stageMarquee);

    // Rich pleated crimson red velvet stage backdrop + proscenium valance + opening/closing front curtains!
    const velvetMat = new THREE.MeshStandardMaterial({
      map: this.pbrFabricMap,
      normalMap: this.pbrFabricNorm,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: this.pbrFabricRough,
      color: 0x8f0d1e,
      emissive: 0x260208,
      emissiveIntensity: 0.24,
      roughness: 0.86,
      metalness: 0.04,
    });
    // Back pleated velvet drape behind performers
    for (let i = 0; i < 11; i++) {
      const px = -1.65 + (i / 10) * 3.3;
      const pleat = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, 3.15, 14), velvetMat);
      pleat.position.set(px, 4.15, -1.18 + Math.sin(i * 0.9) * 0.06);
      pleat.castShadow = true;
      stageRiserGroup.add(pleat);
    }
    // Overhead brass curtain rail & scalloped crimson valance
    const valanceBar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.9, 12), brassTrimMat);
    valanceBar.rotation.z = Math.PI / 2;
    valanceBar.position.set(0, 5.74, 1.18);
    stageRiserGroup.add(valanceBar);
    const valanceDrape = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.44, 0.24), velvetMat);
    valanceDrape.position.set(0, 5.56, 1.14);
    stageRiserGroup.add(valanceDrape);

    // Animated Left & Right Front Red Velvet Curtains (slide open during stage sets, close when idle!)
    const buildVelvetHalf = (target: THREE.Group, side: -1 | 1) => {
      for (let i = 0; i < 6; i++) {
        const px = side * (0.16 + i * 0.28);
        const fold = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 3.12, 14), velvetMat);
        fold.position.set(px, 4.12, 1.14 + (i % 2 === 0 ? 0.05 : -0.04));
        fold.castShadow = true;
        target.add(fold);
      }
      // Gold tassel tie-band
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 8, 16), brassTrimMat);
      tie.rotation.x = Math.PI / 2;
      tie.position.set(side * 1.15, 3.75, 1.14);
      target.add(tie);
    };
    buildVelvetHalf(this.stageCurtainLeft, -1);
    buildVelvetHalf(this.stageCurtainRight, 1);
    stageRiserGroup.add(this.stageCurtainLeft);
    stageRiserGroup.add(this.stageCurtainRight);

    // Stage performer container sits right on the raised deck behind the opening velvet curtains
    this.stageSingerGroup.position.set(0, 2.58, 0.05);
    stageRiserGroup.add(this.stageSingerGroup);
    this.tableGroup.add(stageRiserGroup);

    // Brass Plunger Rod in shooter lane
    const plungerGeo = new THREE.CylinderGeometry(0.22, 0.22, 2.2, 14);
    const plungerMat = new THREE.MeshStandardMaterial({
      map: this.pbrMetalMap,
      color: 0xd9b36c,
      metalness: 0.85,
      roughness: 0.22,
    });
    this.plungerRod = new THREE.Mesh(plungerGeo, plungerMat);
    this.plungerRod.rotation.x = Math.PI / 2;
    this.plungerRod.position.set(6.55, 0.36, 13.0);
    // Brass & crimson plunger knob attached to the back end of the plunger rod
    const knobMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 14, 14),
      new THREE.MeshStandardMaterial({ color: 0xc82c3e, emissive: 0x3c0a12, emissiveIntensity: 0.25, roughness: 0.28, metalness: 0.35 })
    );
    knobMesh.position.set(0, 1.12, 0);
    this.plungerRod.add(knobMesh);
    this.tableGroup.add(this.plungerRod);

    // Coiled brass plunger spring that compresses visually as plunger pulls back
    this.plungerSpringMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 1.5, 12, 6, true),
      new THREE.MeshStandardMaterial({ color: 0xe6be68, metalness: 0.85, roughness: 0.28, wireframe: true })
    );
    this.plungerSpringMesh.rotation.x = Math.PI / 2;
    this.plungerSpringMesh.position.set(6.55, 0.36, 12.2);
    this.tableGroup.add(this.plungerSpringMesh);

    // Glowing shooter-lane power strip inlaid next to the plunger ball
    const powerBg = new THREE.Mesh(
      new THREE.PlaneGeometry(0.36, 2.2),
      new THREE.MeshBasicMaterial({ color: 0x1a1410, transparent: true, opacity: 0.78 })
    );
    powerBg.rotation.x = -Math.PI / 2;
    powerBg.position.set(6.55, 0.028, 10.65);
    this.tableGroup.add(powerBg);

    this.plungerPowerFillMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.26, 2.05),
      new THREE.MeshBasicMaterial({ color: 0x52e09c, transparent: true, opacity: 0.92 })
    );
    this.plungerPowerFillMesh.rotation.x = -Math.PI / 2;
    this.plungerPowerFillMesh.position.set(6.55, 0.034, 10.65);
    this.plungerPowerFillMesh.scale.y = 0.01;
    this.tableGroup.add(this.plungerPowerFillMesh);

    // Launcher Eye-Guidance Beacon: glowing ring around waiting ball + animated upward chevrons along shooter lane
    this.shooterBeaconRingMat = new THREE.MeshBasicMaterial({
      color: 0xffd95c,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beaconRing = new THREE.Mesh(new THREE.RingGeometry(0.44, 0.66, 24), this.shooterBeaconRingMat);
    beaconRing.rotation.x = -Math.PI / 2;
    beaconRing.position.set(6.55, 0.052, 11.45);
    this.shooterBeaconGroup.add(beaconRing);

    const chevShape = new THREE.Shape();
    chevShape.moveTo(0, 0.36);
    chevShape.lineTo(0.34, -0.14);
    chevShape.lineTo(0.20, -0.24);
    chevShape.lineTo(0, 0.06);
    chevShape.lineTo(-0.20, -0.24);
    chevShape.lineTo(-0.34, -0.14);
    chevShape.closePath();
    const chevGeo = new THREE.ShapeGeometry(chevShape);
    this.shooterChevronMats = [];
    for (const cz of [9.65, 8.25, 6.85]) {
      const cMat = new THREE.MeshBasicMaterial({
        color: 0xffd95c,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const chev = new THREE.Mesh(chevGeo, cMat);
      chev.rotation.x = -Math.PI / 2;
      chev.position.set(6.55, 0.052, cz);
      this.shooterBeaconGroup.add(chev);
      this.shooterChevronMats.push(cMat);
    }
    this.shooterBeaconLight = null;
    this.shooterBeaconGroup.visible = false;
    this.tableGroup.add(this.shooterBeaconGroup);

    // Soft radial contact shadow texture under every active pinball
    const shCanvas = document.createElement('canvas');
    shCanvas.width = 64;
    shCanvas.height = 64;
    const shCtx = shCanvas.getContext('2d');
    if (shCtx) {
      const grad = shCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0.92)');
      grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.60)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      shCtx.fillStyle = grad;
      shCtx.fillRect(0, 0, 64, 64);
    }
    const shTex = new THREE.CanvasTexture(shCanvas);
    this.ballShadowMat = new THREE.MeshBasicMaterial({
      map: shTex,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    });

    // Visible Outlane Saver Posts (hidden in Tournament mode, widened in Casual mode!)
    const postGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.56, 16);
    const postMat = new THREE.MeshStandardMaterial({
      color: 0xf0ca68,
      emissive: 0x523c10,
      emissiveIntensity: 0.32,
      metalness: 0.72,
      roughness: 0.26,
    });
    const rubberRingGeo = new THREE.TorusGeometry(0.24, 0.055, 8, 18);
    const rubberRingMat = new THREE.MeshStandardMaterial({ color: 0xe63b4d, roughness: 0.45 });
    for (const px of [-6.72, 5.42]) {
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(px, 0.28, 7.35);
      const ring = new THREE.Mesh(rubberRingGeo, rubberRingMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.02;
      post.add(ring);
      this.tableGroup.add(post);
      this.outlanePostMeshes.push(post);
    }

    // Single prominent flashing Next-Goal Arrow (always points cleanly at the #1 current objective!)
    const ngShape = new THREE.Shape();
    ngShape.moveTo(0, 0.92);
    ngShape.lineTo(0.68, -0.22);
    ngShape.lineTo(0.28, -0.22);
    ngShape.lineTo(0.28, -0.82);
    ngShape.lineTo(-0.28, -0.82);
    ngShape.lineTo(-0.28, -0.22);
    ngShape.lineTo(-0.68, -0.22);
    ngShape.closePath();
    this.nextGoalArrowMat = new THREE.MeshBasicMaterial({
      color: 0xffe066,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ngMesh = new THREE.Mesh(new THREE.ShapeGeometry(ngShape), this.nextGoalArrowMat);
    ngMesh.rotation.x = -Math.PI / 2;
    this.nextGoalArrowGroup.add(ngMesh);
    this.nextGoalArrowGroup.position.set(-1.3, 0.06, 5.2);
    this.tableGroup.add(this.nextGoalArrowGroup);
  }

  private updateBackglassLocks(treeLocks: number, mirrorLocks: number): void {
    const key = `${treeLocks}|${mirrorLocks}`;
    if (key === this.lastBackglassLockKey || !this.backglassLockCanvas || !this.backglassLockTex) return;
    this.lastBackglassLockKey = key;
    const ctx = this.backglassLockCanvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#0e141c';
    ctx.fillRect(0, 0, 512, 96);
    ctx.strokeStyle = '#d9ae58';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 504, 88);

    const drawBank = (label: string, count: number, cx: number, activeColor: string) => {
      ctx.fillStyle = '#f2e6cf';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${label} ${count}/3`, cx, 30);
      for (let i = 0; i < 3; i++) {
        const bx = cx - 44 + i * 44;
        const by = 62;
        ctx.beginPath();
        ctx.arc(bx, by, 14, 0, Math.PI * 2);
        ctx.fillStyle = i < count ? activeColor : '#222b36';
        ctx.fill();
        ctx.strokeStyle = i < count ? '#ffffff' : '#6c7c8c';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    };
    drawBank('OWL LOCKS', treeLocks, 132, '#52e69a');
    drawBank('MIRROR LOCKS', mirrorLocks, 380, '#58ccff');
    this.backglassLockTex.needsUpdate = true;
  }

  private buildForegroundDinerDecks(): void {
    // Realistic Pinecrest Diner & Pacific Northwest walnut side trim framing the cabinet
    const trimMat = new THREE.MeshStandardMaterial({
      map: this.pbrWoodMap,
      normalMap: this.pbrWoodNorm,
      color: 0x5c3c28,
      roughness: 0.52,
    });
    const boothRedMat = new THREE.MeshStandardMaterial({
      map: this.pbrFabricMap,
      normalMap: this.pbrFabricNorm,
      roughnessMap: this.pbrFabricRough,
      color: 0x922634,
      roughness: 0.48,
    });
    const formicaMat = new THREE.MeshStandardMaterial({
      color: 0xe6dcc8,
      roughness: 0.22,
      metalness: 0.08,
    });
    const counterChromeMat = new THREE.MeshStandardMaterial({
      color: 0xbec8d0,
      metalness: 0.38,
      roughness: 0.56,
      envMapIntensity: 0.34,
    });

    // Cohesive 1950s Retro Diner Outer Wall Enclosure (flush along top, right, and bottom edges of the checkered diner floor)
    const dinerWallCreamMat = new THREE.MeshStandardMaterial({
      color: 0xe9dec8,
      roughness: 0.44,
      metalness: 0.06,
    });
    const dinerWallTealMat = new THREE.MeshStandardMaterial({
      color: 0x1d7570,
      roughness: 0.38,
      metalness: 0.12,
    });
    const dinerWallCherryMat = new THREE.MeshStandardMaterial({
      color: 0xa62638,
      roughness: 0.34,
      metalness: 0.14,
    });

    const addDinerOuterWallSegment = (
      x: number,
      z: number,
      lenX: number,
      lenZ: number,
      wallHeight: number
    ) => {
      const baseDepth = 0.45;
      const totalH = wallHeight + baseDepth;
      const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(lenX, totalH, lenZ), dinerWallCreamMat);
      baseMesh.position.set(x, wallHeight - totalH * 0.5, z);
      baseMesh.castShadow = true;
      baseMesh.receiveShadow = true;
      this.tableGroup.add(baseMesh);

      const bandH = Math.min(0.28, wallHeight * 0.32);
      const tealBand = new THREE.Mesh(
        new THREE.BoxGeometry(lenX + 0.02, bandH, lenZ + 0.02),
        dinerWallTealMat
      );
      tealBand.position.set(x, wallHeight * 0.52, z);
      this.tableGroup.add(tealBand);

      const cherryCap = new THREE.Mesh(
        new THREE.BoxGeometry(lenX + 0.05, 0.12, lenZ + 0.05),
        dinerWallCherryMat
      );
      cherryCap.position.set(x, wallHeight + 0.04, z);
      cherryCap.castShadow = true;
      this.tableGroup.add(cherryCap);

      const chromeRail = new THREE.Mesh(
        new THREE.BoxGeometry(lenX + 0.07, 0.05, lenZ + 0.07),
        counterChromeMat
      );
      chromeRail.position.set(x, wallHeight + 0.12, z);
      this.tableGroup.add(chromeRail);
    };

    // Straight right outer diner wall enclosing x = 11.86 across full checkered floor z = -7.55..10.65
    addDinerOuterWallSegment(11.86, 1.55, 0.24, 18.44, 1.12);
    // Raised sign backing wall section on right outer wall so the Pinecrest Diner sign mounts solidly
    const signBacking = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.18, 4.15), dinerWallTealMat);
    signBacking.position.set(11.86, 1.68, -3.55);
    signBacking.castShadow = true;
    this.tableGroup.add(signBacking);
    const signBackingCap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 4.24), dinerWallCherryMat);
    signBackingCap.position.set(11.86, 2.28, -3.55);
    this.tableGroup.add(signBackingCap);

    // Straight bottom outer diner wall enclosing z = 10.65 across full checkered floor x = 7.38..11.86
    addDinerOuterWallSegment(9.62, 10.65, 4.72, 0.24, 0.84);

    // Straight top outer diner wall enclosing z = -7.55 across full checkered floor x = 7.38..11.86
    addDinerOuterWallSegment(9.62, -7.55, 4.72, 0.24, 1.12);

    // Crisp chrome corner posts tying the outer diner walls seamlessly together
    for (const [cx, cz, ch] of [
      [11.86, 10.65, 1.02],
      [11.86, -7.55, 1.28],
    ] as const) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, ch + 0.45, 16), counterChromeMat);
      post.position.set(cx, (ch - 0.45) * 0.5, cz);
      post.castShadow = true;
      this.tableGroup.add(post);
    }

    // Mode-reactive Red Neon Strip running down the right-side outer wall edge of the Diner
    {
      const nx = 11.86;
      const nyLow = 1.34;
      const nyHigh = 2.40;
      const dinerNeonPath = new THREE.CurvePath<THREE.Vector3>();
      // Back corner along top rail -> step cleanly over the raised Pinecrest Diner sign backing -> run straight down to front corner
      dinerNeonPath.add(new THREE.LineCurve3(new THREE.Vector3(nx, nyLow, -7.45), new THREE.Vector3(nx, nyLow, -5.82)));
      dinerNeonPath.add(new THREE.LineCurve3(new THREE.Vector3(nx, nyLow, -5.82), new THREE.Vector3(nx, nyHigh, -5.66)));
      dinerNeonPath.add(new THREE.LineCurve3(new THREE.Vector3(nx, nyHigh, -5.66), new THREE.Vector3(nx, nyHigh, -1.44)));
      dinerNeonPath.add(new THREE.LineCurve3(new THREE.Vector3(nx, nyHigh, -1.44), new THREE.Vector3(nx, nyLow, -1.28)));
      dinerNeonPath.add(new THREE.LineCurve3(new THREE.Vector3(nx, nyLow, -1.28), new THREE.Vector3(nx, nyLow, 10.55)));

      const dinerNeonTube = new THREE.Mesh(
        new THREE.TubeGeometry(dinerNeonPath, 96, 0.075, 10, false),
        this.redNeonTubeMat
      );
      this.tableGroup.add(dinerNeonTube);

      const dinerNeonHalo = new THREE.Mesh(
        new THREE.TubeGeometry(dinerNeonPath, 96, 0.20, 10, false),
        this.redNeonHaloMat
      );
      dinerNeonHalo.visible = false;
      this.redNeonHaloMeshes.push(dinerNeonHalo);
      this.tableGroup.add(dinerNeonHalo);

      // Dark metal electrode boots & low-profile mounting clips along the right diner wall rail
      const bootMat = new THREE.MeshStandardMaterial({ color: 0x1e1a1a, metalness: 0.72, roughness: 0.36 });
      const bootGeo = new THREE.CylinderGeometry(0.088, 0.088, 0.16, 8);
      for (const bz of [-7.45, 10.55]) {
        const boot = new THREE.Mesh(bootGeo, bootMat);
        boot.position.set(nx, nyLow, bz);
        boot.rotation.x = Math.PI / 2;
        this.tableGroup.add(boot);
      }
      const clipGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.14, 8);
      for (const [cz, cy] of [
        [-6.6, nyLow - 0.06],
        [-3.55, nyHigh - 0.06],
        [0.5, nyLow - 0.06],
        [3.8, nyLow - 0.06],
        [7.2, nyLow - 0.06],
        [9.8, nyLow - 0.06],
      ] as const) {
        const clip = new THREE.Mesh(clipGeo, bootMat);
        clip.position.set(nx, cy, cz);
        this.tableGroup.add(clip);
      }
    }

    // Vintage Diner Counter spaced cleanly inward so Waitress A stands behind it without clipping the counter or right wall
    const counter = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.74, 2.60), boothRedMat);
    counter.position.set(10.62, 0.37, 6.65);
    counter.castShadow = true;
    counter.receiveShadow = true;
    this.tableGroup.add(counter);

    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.10, 2.74), formicaMat);
    counterTop.position.set(10.58, 0.78, 6.65);
    counterTop.castShadow = true;
    this.tableGroup.add(counterTop);

    const counterChrome = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 2.74), counterChromeMat);
    counterChrome.position.set(10.24, 0.78, 6.65);
    this.tableGroup.add(counterChrome);

    // Left Foreground Town & Noir Deck (Walnut hardwood planks)
    const leftWoodMat = new THREE.MeshStandardMaterial({
      map: this.pbrWoodMap,
      normalMap: this.pbrWoodNorm,
      roughnessMap: this.pbrWoodRough,
      color: 0x624838,
      roughness: 0.55,
    });
    const leftDeck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 11.25), leftWoodMat);
    leftDeck.position.set(-9.45, -0.22, 4.075);
    leftDeck.receiveShadow = true;
    this.tableGroup.add(leftDeck);

    // Front-Left Gallery Wall directly in front of the man on the left, featuring a framed painting of a White Horse in a Purple Sea
    const noirWallGroup = new THREE.Group();
    noirWallGroup.position.set(-9.15, 0.02, 6.65);
    noirWallGroup.rotation.y = 0.35;

    const noirWallMat = new THREE.MeshStandardMaterial({
      map: this.pbrWoodMap,
      normalMap: this.pbrWoodNorm,
      color: 0x463024,
      emissive: 0x26140c,
      emissiveIntensity: 0.25,
      roughness: 0.72,
    });
    const noirWallTrimMat = new THREE.MeshStandardMaterial({
      color: 0x6b4832,
      roughness: 0.52,
      metalness: 0.12,
    });
    const noirScreen = new THREE.Mesh(new THREE.BoxGeometry(2.35, 2.75, 0.16), noirWallMat);
    noirScreen.position.set(0, 1.375, 0);
    noirScreen.castShadow = true;
    noirScreen.receiveShadow = true;
    noirWallGroup.add(noirScreen);

    const noirCap = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.12, 0.24), noirWallTrimMat);
    noirCap.position.set(0, 2.78, 0);
    noirWallGroup.add(noirCap);

    const noirBase = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.16, 0.24), noirWallTrimMat);
    noirBase.position.set(0, 0.08, 0);
    noirWallGroup.add(noirBase);

    // Ornate 3D Picture Frame holding the White Horse in a Purple Sea painting (mounted high enough to stay clearly visible above the man's shoulders)
    const horseFrameGroup = new THREE.Group();
    horseFrameGroup.position.set(0, 1.74, 0.14);
    horseFrameGroup.rotation.x = -0.22;

    const artW = 1.92;
    const artH = 1.44;
    const fThick = 0.11;
    const fDepth = 0.10;
    const frameWoodMat = new THREE.MeshStandardMaterial({
      map: this.pbrWoodMap,
      normalMap: this.pbrWoodNorm,
      color: 0x5c361e,
      roughness: 0.42,
      metalness: 0.18,
    });
    const frameGoldMat = new THREE.MeshStandardMaterial({
      color: 0xe6c16a,
      roughness: 0.28,
      metalness: 0.80,
      emissive: 0x4a3410,
      emissiveIntensity: 0.25,
    });

    const fTop = new THREE.Mesh(new THREE.BoxGeometry(artW + fThick * 2, fThick, fDepth), frameWoodMat);
    fTop.position.set(0, artH * 0.5 + fThick * 0.5, 0);
    horseFrameGroup.add(fTop);
    const fBot = new THREE.Mesh(new THREE.BoxGeometry(artW + fThick * 2, fThick, fDepth), frameWoodMat);
    fBot.position.set(0, -artH * 0.5 - fThick * 0.5, 0);
    horseFrameGroup.add(fBot);
    const fLeft = new THREE.Mesh(new THREE.BoxGeometry(fThick, artH, fDepth), frameWoodMat);
    fLeft.position.set(-artW * 0.5 - fThick * 0.5, 0, 0);
    horseFrameGroup.add(fLeft);
    const fRight = new THREE.Mesh(new THREE.BoxGeometry(fThick, artH, fDepth), frameWoodMat);
    fRight.position.set(artW * 0.5 + fThick * 0.5, 0, 0);
    horseFrameGroup.add(fRight);

    // Inner antique-gold liner bevel framing the canvas
    const innerTop = new THREE.Mesh(new THREE.BoxGeometry(artW + 0.05, 0.035, 0.05), frameGoldMat);
    innerTop.position.set(0, artH * 0.5 + 0.012, 0.03);
    horseFrameGroup.add(innerTop);
    const innerBot = new THREE.Mesh(new THREE.BoxGeometry(artW + 0.05, 0.035, 0.05), frameGoldMat);
    innerBot.position.set(0, -artH * 0.5 - 0.012, 0.03);
    horseFrameGroup.add(innerBot);
    const innerLeft = new THREE.Mesh(new THREE.BoxGeometry(0.035, artH + 0.05, 0.05), frameGoldMat);
    innerLeft.position.set(-artW * 0.5 - 0.012, 0, 0.03);
    horseFrameGroup.add(innerLeft);
    const innerRight = new THREE.Mesh(new THREE.BoxGeometry(0.035, artH + 0.05, 0.05), frameGoldMat);
    innerRight.position.set(artW * 0.5 + 0.012, 0, 0.03);
    horseFrameGroup.add(innerRight);

    // Brass museum picture-light bar above the frame
    const lampBar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.82, 10), frameGoldMat);
    lampBar.rotation.z = Math.PI / 2;
    lampBar.position.set(0, artH * 0.5 + fThick + 0.08, 0.14);
    horseFrameGroup.add(lampBar);

    const whiteHorseSeaTex = this.loadTexture('assets/textures/white_horse_purple_sea.jpg', 1, 1, true);
    whiteHorseSeaTex.wrapS = THREE.ClampToEdgeWrapping;
    whiteHorseSeaTex.wrapT = THREE.ClampToEdgeWrapping;
    const whiteHorsePainting = new THREE.Mesh(
      new THREE.PlaneGeometry(artW, artH),
      new THREE.MeshStandardMaterial({
        map: whiteHorseSeaTex,
        emissiveMap: whiteHorseSeaTex,
        emissive: 0xeedcff,
        emissiveIntensity: 0.58,
        roughness: 0.48,
        metalness: 0.02,
      })
    );
    whiteHorsePainting.position.set(0, 0, 0.028);
    horseFrameGroup.add(whiteHorsePainting);

    noirWallGroup.add(horseFrameGroup);
    this.tableGroup.add(noirWallGroup);
  }

  private buildFlippers(): void {
    // Classic warm ivory lacquer flippers with vintage burgundy caps (no neon)
    const flipMat = new THREE.MeshStandardMaterial({
      color: 0xf2e4cc,
      emissive: 0x3a2414,
      emissiveIntensity: 0.08,
      roughness: 0.28,
      metalness: 0.18,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0x9c2234,
      emissive: 0x2a080e,
      emissiveIntensity: 0.12,
      roughness: 0.32,
    });

    for (const f of this.physics.flippers) {
      const pivot = new THREE.Group();
      pivot.position.set(f.pivotX, 0.35, f.pivotZ);

      const body = new THREE.Mesh(new THREE.BoxGeometry(f.length, 0.52, f.radiusBase * 1.45), flipMat);
      body.position.set(f.length * 0.5, 0, 0);
      body.castShadow = true;
      pivot.add(body);

      const baseCyl = new THREE.Mesh(new THREE.CylinderGeometry(f.radiusBase, f.radiusBase, 0.56, 16), capMat);
      baseCyl.castShadow = true;
      pivot.add(baseCyl);

      const tipCyl = new THREE.Mesh(new THREE.CylinderGeometry(f.radiusTip, f.radiusTip, 0.54, 14), capMat);
      tipCyl.position.set(f.length, 0, 0);
      tipCyl.castShadow = true;
      pivot.add(tipCyl);

      pivot.rotation.y = -f.angle;
      this.tableGroup.add(pivot);
      this.flipperPivots.set(f.id, pivot);
    }
  }

  private createPlaqueTexture(bg: string, border: string, textColor: string, label: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 96;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 160, 96);
      ctx.strokeStyle = border;
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, 152, 88);
      ctx.fillStyle = textColor;
      ctx.font = 'bold 26px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label.slice(0, 10), 80, 48);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createCrispSignTexture(
    bg: string,
    border: string,
    textColor: string,
    line1: string,
    line2?: string,
    style:
      | 'velvet_deco'
      | 'sheriff_badge'
      | 'cedar_timber'
      | 'vegas_777'
      | 'mill_industrial'
      | 'study_brass'
      | 'default' = 'default'
  ): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 176;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 512, 176);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (style === 'velvet_deco') {
        // Art Deco Scalloped Neon Marquee (deep plum velvet, glowing magenta-rose pill frame, warm bulbs, cursive/italic serif)
        ctx.beginPath();
        ctx.roundRect(10, 10, 492, 156, 74);
        const grad = ctx.createRadialGradient(256, 88, 24, 256, 88, 260);
        grad.addColorStop(0, '#460a2a');
        grad.addColorStop(1, '#180310');
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = '#ff3d9a';
        ctx.lineWidth = 10;
        ctx.stroke();
        ctx.beginPath();
        ctx.roundRect(22, 22, 468, 132, 62);
        ctx.strokeStyle = '#ffd0ea';
        ctx.lineWidth = 3;
        ctx.stroke();
        // Glowing theater marquee bulbs along top & bottom arcs
        ctx.fillStyle = '#ffe8a8';
        for (let bx = 92; bx <= 420; bx += 36) {
          ctx.beginPath();
          ctx.arc(bx, 18, 4.5, 0, Math.PI * 2);
          ctx.arc(bx, 158, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.shadowColor = '#ff2a8a';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#fff0f8';
        ctx.font = line2
          ? 'italic 900 46px "Palatino Linotype", Georgia, serif'
          : 'italic 900 52px "Palatino Linotype", Georgia, serif';
        ctx.fillText(line1, 256, line2 ? 66 : 90);
        if (line2) {
          ctx.shadowBlur = 8;
          ctx.fillStyle = '#ff88c8';
          ctx.font = '700 26px "Trebuchet MS", sans-serif';
          ctx.fillText(`★  ${line2}  ★`, 256, 120);
        }
        ctx.shadowBlur = 0;
      } else if (style === 'sheriff_badge') {
        // Official County Sheriff Octagonal Shield Plaque (navy steel, gold badge star, bold slab/monospace lettering)
        ctx.beginPath();
        ctx.moveTo(46, 10);
        ctx.lineTo(466, 10);
        ctx.lineTo(502, 46);
        ctx.lineTo(502, 130);
        ctx.lineTo(466, 166);
        ctx.lineTo(46, 166);
        ctx.lineTo(10, 130);
        ctx.lineTo(10, 46);
        ctx.closePath();
        ctx.fillStyle = '#0d2238';
        ctx.fill();
        ctx.strokeStyle = '#e6c052';
        ctx.lineWidth = 10;
        ctx.stroke();
        ctx.strokeStyle = '#7cd4f6';
        ctx.lineWidth = 3;
        ctx.stroke();
        // 6-point sheriff stars flanking left & right
        const drawStar = (sx: number, sy: number) => {
          ctx.fillStyle = '#f2cc5c';
          ctx.beginPath();
          for (let i = 0; i < 12; i++) {
            const a = (i * Math.PI) / 6 - Math.PI / 2;
            const r = i % 2 === 0 ? 22 : 10;
            if (i === 0) ctx.moveTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
            else ctx.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
          }
          ctx.closePath();
          ctx.fill();
        };
        drawStar(64, 88);
        drawStar(448, 88);
        ctx.fillStyle = '#eef8ff';
        ctx.font = '900 48px "Courier New", Courier, monospace';
        ctx.fillText(line1, 256, line2 ? 64 : 88);
        if (line2) {
          ctx.fillStyle = '#f2cc5c';
          ctx.font = '700 28px "Courier New", Courier, monospace';
          ctx.fillText(line2, 256, 120);
        }
      } else if (style === 'cedar_timber') {
        // Rustic Carved Cedar Timber Plank (warm woodgrain, notched corners, pine silhouettes, carved serif)
        ctx.fillStyle = '#3c2110';
        ctx.fillRect(8, 12, 496, 152);
        // Horizontal woodgrain streaks
        ctx.fillStyle = 'rgba(255, 198, 120, 0.09)';
        for (let gy = 22; gy < 160; gy += 12) {
          ctx.fillRect(14, gy, 484, 3);
        }
        ctx.strokeStyle = '#d49a42';
        ctx.lineWidth = 8;
        ctx.strokeRect(12, 16, 488, 144);
        // Carved little pine trees on left & right
        const drawPine = (px: number, py: number) => {
          ctx.fillStyle = '#5ca864';
          ctx.beginPath();
          ctx.moveTo(px, py - 34);
          ctx.lineTo(px + 20, py + 4);
          ctx.lineTo(px - 20, py + 4);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(px, py - 16);
          ctx.lineTo(px + 24, py + 24);
          ctx.lineTo(px - 24, py + 24);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#8a5228';
          ctx.fillRect(px - 5, py + 24, 10, 14);
        };
        drawPine(54, 90);
        drawPine(458, 90);
        ctx.fillStyle = '#1a0c04';
        ctx.font = '900 44px Georgia, "Times New Roman", serif';
        ctx.fillText(line1, 259, line2 ? 67 : 91);
        ctx.fillStyle = '#fff2cc';
        ctx.fillText(line1, 256, line2 ? 64 : 88);
        if (line2) {
          ctx.fillStyle = '#f2be54';
          ctx.font = '700 28px Georgia, serif';
          ctx.fillText(`— ${line2} —`, 256, 120);
        }
      } else if (style === 'vegas_777') {
        // Vintage Vegas Diamond-Trimmed Casino Marquee (crimson velvet, gold bulbs, bold Impact display)
        const grad = ctx.createLinearGradient(0, 0, 512, 176);
        grad.addColorStop(0, '#780c1c');
        grad.addColorStop(0.5, '#a61428');
        grad.addColorStop(1, '#5c0814');
        ctx.fillStyle = grad;
        ctx.fillRect(8, 8, 496, 160);
        ctx.strokeStyle = '#ffd24c';
        ctx.lineWidth = 10;
        ctx.strokeRect(10, 10, 492, 156);
        // Warm casino chase bulbs around entire perimeter
        ctx.fillStyle = '#fff2b0';
        for (let bx = 26; bx <= 486; bx += 28) {
          ctx.beginPath();
          ctx.arc(bx, 18, 5, 0, Math.PI * 2);
          ctx.arc(bx, 158, 5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#180206';
        ctx.font = '900 56px Impact, "Arial Black", sans-serif';
        ctx.fillText(line1, 260, line2 ? 68 : 92);
        ctx.fillStyle = '#ffe066';
        ctx.fillText(line1, 256, line2 ? 64 : 88);
        if (line2) {
          ctx.fillStyle = '#ffffff';
          ctx.font = '800 30px Impact, "Arial Black", sans-serif';
          ctx.fillText(`♦  ${line2}  ♦`, 256, 122);
        }
      } else if (style === 'mill_industrial') {
        // Industrial Sawtooth Steel Lumber Mill Sign (charcoal steel, rust-orange chevron stripes, corner bolts, heavy stencil)
        ctx.fillStyle = '#22262b';
        ctx.fillRect(6, 6, 500, 164);
        // Top & bottom hazard/sawtooth orange bars
        ctx.fillStyle = '#d96b20';
        ctx.fillRect(6, 6, 500, 22);
        ctx.fillRect(6, 148, 500, 22);
        ctx.fillStyle = '#181a1e';
        for (let sx = 12; sx < 496; sx += 28) {
          ctx.beginPath();
          ctx.moveTo(sx, 28);
          ctx.lineTo(sx + 14, 10);
          ctx.lineTo(sx + 28, 28);
          ctx.fill();
        }
        // Corner steel bolts
        ctx.fillStyle = '#b0bcc8';
        for (const [rx, ry] of [
          [26, 46],
          [486, 46],
          [26, 130],
          [486, 130],
        ]) {
          ctx.beginPath();
          ctx.arc(rx, ry, 7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#f8e6c8';
        ctx.font = '900 46px "Arial Black", Gadget, sans-serif';
        ctx.fillText(line1, 256, line2 ? 70 : 90);
        if (line2) {
          ctx.fillStyle = '#f09438';
          ctx.font = '800 26px "Courier New", monospace';
          ctx.fillText(`[ ${line2} ]`, 256, 118);
        }
      } else if (style === 'study_brass') {
        // Engraved Antique Brass & Hunter-Green Library Nameplate (ornate double-line filigree, classic italic Times)
        ctx.fillStyle = '#152b1e';
        ctx.fillRect(8, 8, 496, 160);
        ctx.strokeStyle = '#d8b45c';
        ctx.lineWidth = 8;
        ctx.strokeRect(10, 10, 492, 156);
        ctx.strokeStyle = '#9e7e34';
        ctx.lineWidth = 3;
        ctx.strokeRect(22, 22, 468, 132);
        // Ornate brass corner dots
        ctx.fillStyle = '#f0d484';
        for (const [cx, cy] of [
          [32, 32],
          [480, 32],
          [32, 144],
          [480, 144],
        ]) {
          ctx.beginPath();
          ctx.arc(cx, cy, 6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#f6e4b0';
        ctx.font = 'italic 700 48px "Times New Roman", Times, serif';
        ctx.fillText(line1, 256, line2 ? 68 : 90);
        if (line2) {
          ctx.fillStyle = '#c8a858';
          ctx.font = 'italic 600 26px "Times New Roman", serif';
          ctx.fillText(line2, 256, 120);
        }
      } else {
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, 512, 176);
        ctx.strokeStyle = border;
        ctx.lineWidth = 12;
        ctx.strokeRect(8, 8, 496, 160);
        ctx.fillStyle = textColor;
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 5;
        if (line2) {
          ctx.font = '800 52px "Trebuchet MS", "Segoe UI", Arial, sans-serif';
          ctx.strokeText(line1, 256, 62);
          ctx.fillText(line1, 256, 62);
          ctx.font = '700 36px "Trebuchet MS", "Segoe UI", Arial, sans-serif';
          ctx.fillStyle = border;
          ctx.strokeText(line2, 256, 122);
          ctx.fillText(line2, 256, 122);
        } else {
          ctx.font = '800 58px "Trebuchet MS", "Segoe UI", Arial, sans-serif';
          ctx.strokeText(line1, 256, 88);
          ctx.fillText(line1, 256, 88);
        }
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }

  private createThematicTargetTexture(kind: string, label: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 192;
    const ctx = c.getContext('2d');
    if (ctx) {
      if (kind === 'lodge') {
        // Rich pleated crimson velvet curtain with theatrical spotlight & gold tassel + chevron trim
        const grad = ctx.createLinearGradient(0, 0, 256, 0);
        for (let i = 0; i <= 8; i++) {
          const t = i / 8;
          grad.addColorStop(t, i % 2 === 0 ? '#5c0814' : '#b81d32');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 256, 192);
        // Warm overhead theatrical sheen
        const sheen = ctx.createRadialGradient(128, 30, 12, 128, 70, 145);
        sheen.addColorStop(0, 'rgba(255, 196, 140, 0.34)');
        sheen.addColorStop(1, 'rgba(0, 0, 0, 0.25)');
        ctx.fillStyle = sheen;
        ctx.fillRect(0, 0, 256, 192);
        // Gold curtain rod & braided tie-back cord
        ctx.fillStyle = '#d9b054';
        ctx.fillRect(0, 0, 256, 14);
        ctx.strokeStyle = '#f0cc72';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(0, 118);
        ctx.quadraticCurveTo(128, 142, 256, 118);
        ctx.stroke();
        // Gold tassel emblem in center
        ctx.fillStyle = '#f5d47a';
        ctx.beginPath();
        ctx.arc(128, 130, 11, 0, Math.PI * 2);
        ctx.fill();
        // Black-and-white chevron trim at bottom
        ctx.fillStyle = '#181414';
        ctx.fillRect(0, 160, 256, 32);
        ctx.strokeStyle = '#ece3d2';
        ctx.lineWidth = 7;
        ctx.beginPath();
        for (let x = -16; x <= 272; x += 32) {
          ctx.moveTo(x, 186);
          ctx.lineTo(x + 16, 166);
          ctx.lineTo(x + 32, 186);
        }
        ctx.stroke();
      } else if (kind === 'diner') {
        // Vintage 1950s turquoise & cream diner plaque with centered cherry pie / coffee illustration (no words)
        ctx.fillStyle = '#1c4f4c';
        ctx.fillRect(0, 0, 256, 192);
        ctx.strokeStyle = '#f0c874';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, 240, 176);
        ctx.fillStyle = '#f8ecd6';
        ctx.fillRect(18, 18, 220, 156);
        // Illustrated icon: Cherry Pie slice or Steaming Mug
        if (label.includes('PIE') || label.includes('TART')) {
          ctx.fillStyle = '#c8343e';
          ctx.beginPath();
          ctx.moveTo(64, 128);
          ctx.lineTo(192, 128);
          ctx.lineTo(162, 62);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#d99a52';
          ctx.fillRect(60, 126, 136, 18);
          ctx.fillStyle = '#fff8ec';
          ctx.beginPath();
          ctx.arc(140, 78, 18, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#d42030';
          ctx.beginPath();
          ctx.arc(140, 62, 7, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#2d403e';
          ctx.lineWidth = 6;
          ctx.fillRect(84, 66, 72, 66);
          ctx.strokeRect(84, 66, 72, 66);
          ctx.beginPath();
          ctx.arc(160, 98, 20, -Math.PI / 2, Math.PI / 2);
          ctx.stroke();
          ctx.fillStyle = '#4a2812';
          ctx.fillRect(90, 72, 60, 18);
        }
      } else if (kind === 'tree') {
        // Carved Pacific Northwest cedar owl plaque with crescent moon & perched owl silhouette (no words)
        ctx.fillStyle = '#263822';
        ctx.fillRect(0, 0, 256, 192);
        ctx.strokeStyle = '#cfa456';
        ctx.lineWidth = 9;
        ctx.strokeRect(7, 7, 242, 178);
        // Crescent moon
        ctx.fillStyle = '#f5e2a8';
        ctx.beginPath();
        ctx.arc(198, 46, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#263822';
        ctx.beginPath();
        ctx.arc(206, 40, 17, 0, Math.PI * 2);
        ctx.fill();
        // Perched owl silhouette
        ctx.fillStyle = '#5c422c';
        ctx.beginPath();
        ctx.ellipse(122, 114, 38, 50, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(122, 62, 28, 0, Math.PI * 2);
        ctx.fill();
        // Glowing amber owl eyes
        ctx.fillStyle = '#ffbe38';
        ctx.beginPath();
        ctx.arc(112, 60, 8, 0, Math.PI * 2);
        ctx.arc(132, 60, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#140e0a';
        ctx.beginPath();
        ctx.arc(112, 60, 3.5, 0, Math.PI * 2);
        ctx.arc(132, 60, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (kind === 'timber_study') {
        // Secret Timber Study cabin clue plaque (parchment map / brass key / field journal — icon only, no words)
        ctx.fillStyle = '#2c1d12';
        ctx.fillRect(0, 0, 256, 192);
        ctx.strokeStyle = '#e0b252';
        ctx.lineWidth = 9;
        ctx.strokeRect(8, 8, 240, 176);
        ctx.fillStyle = '#ead9b7';
        ctx.fillRect(22, 22, 212, 148);
        if (label.includes('KEY')) {
          ctx.strokeStyle = '#a8721a';
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.arc(88, 96, 26, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(114, 96);
          ctx.lineTo(194, 96);
          ctx.moveTo(170, 96);
          ctx.lineTo(170, 122);
          ctx.moveTo(190, 96);
          ctx.lineTo(190, 118);
          ctx.stroke();
        } else if (label.includes('MAP')) {
          ctx.strokeStyle = '#3b5c42';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(40, 134);
          ctx.lineTo(86, 68);
          ctx.lineTo(128, 108);
          ctx.lineTo(170, 56);
          ctx.lineTo(214, 134);
          ctx.stroke();
          ctx.strokeStyle = '#b82430';
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.moveTo(154, 102);
          ctx.lineTo(182, 130);
          ctx.moveTo(182, 102);
          ctx.lineTo(154, 130);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#6c1e28';
          ctx.fillRect(72, 42, 112, 108);
          ctx.strokeStyle = '#e8c468';
          ctx.lineWidth = 5;
          ctx.strokeRect(80, 50, 96, 92);
          ctx.fillStyle = '#f5d274';
          ctx.beginPath();
          ctx.moveTo(128, 66);
          ctx.lineTo(148, 96);
          ctx.lineTo(128, 126);
          ctx.lineTo(108, 96);
          ctx.closePath();
          ctx.fill();
        }
      } else if (kind === 'slot_secret' || kind === 'slot_machine') {
        // Vintage casino brass & burgundy plaque with 3 crimson-gold diamond/star reel emblems (no words)
        ctx.fillStyle = '#5c101c';
        ctx.fillRect(0, 0, 256, 192);
        ctx.strokeStyle = '#f2c85c';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, 240, 176);
        for (let i = 0; i < 3; i++) {
          const rx = 28 + i * 70;
          ctx.fillStyle = '#fff5dc';
          ctx.fillRect(rx, 38, 60, 116);
          ctx.strokeStyle = '#c89b3c';
          ctx.lineWidth = 4;
          ctx.strokeRect(rx, 38, 60, 116);
          ctx.fillStyle = '#c81c2c';
          ctx.beginPath();
          ctx.moveTo(rx + 30, 56);
          ctx.lineTo(rx + 50, 96);
          ctx.lineTo(rx + 30, 136);
          ctx.lineTo(rx + 10, 96);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffd862';
          ctx.beginPath();
          ctx.arc(rx + 30, 96, 10, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (kind === 'diner_secret') {
        // Secret Diner Backroom sealed envelope icon (no words)
        ctx.fillStyle = '#183d38';
        ctx.fillRect(0, 0, 256, 192);
        ctx.strokeStyle = '#52e0b4';
        ctx.lineWidth = 9;
        ctx.strokeRect(8, 8, 240, 176);
        ctx.fillStyle = '#f5e8cc';
        ctx.fillRect(34, 40, 188, 112);
        ctx.strokeStyle = '#9c323e';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(34, 40);
        ctx.lineTo(128, 104);
        ctx.lineTo(222, 40);
        ctx.stroke();
        ctx.fillStyle = '#b82230';
        ctx.beginPath();
        ctx.arc(128, 104, 16, 0, Math.PI * 2);
        ctx.fill();
      } else if (kind === 'bookshelf_switch') {
        // Three illustrated book spines (no words)
        ctx.fillStyle = '#342014';
        ctx.fillRect(0, 0, 256, 192);
        ctx.strokeStyle = '#e8be62';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, 240, 176);
        const cols = ['#7a1a24', '#1e4a32', '#263868'];
        cols.forEach((col, i) => {
          ctx.fillStyle = col;
          ctx.fillRect(42 + i * 60, 30, 48, 132);
          ctx.fillStyle = '#e8c468';
          ctx.fillRect(46 + i * 60, 50, 40, 10);
          ctx.fillRect(46 + i * 60, 134, 40, 8);
        });
      } else if (kind === 'sawmill') {
        ctx.fillStyle = '#2a1c12';
        ctx.fillRect(0, 0, 256, 192);
        ctx.strokeStyle = '#f5b84c';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, 240, 176);
        // High-contrast circular sawblade
        ctx.fillStyle = '#dce6ee';
        ctx.beginPath();
        for (let i = 0; i < 16; i++) {
          const a = (i * Math.PI) / 8;
          const r = i % 2 === 0 ? 64 : 48;
          const px = 128 + Math.cos(a) * r;
          const py = 96 + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#8c281c';
        ctx.beginPath();
        ctx.arc(128, 96, 18, 0, Math.PI * 2);
        ctx.fill();
      } else if (kind === 'timberline' || kind === 'bonus_bell') {
        ctx.fillStyle = '#261a10';
        ctx.fillRect(0, 0, 256, 192);
        ctx.strokeStyle = '#ffd262';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, 240, 176);
        // Brass hotel desk bell icon
        ctx.fillStyle = '#f5c852';
        ctx.beginPath();
        ctx.arc(128, 120, 56, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#8c5618';
        ctx.fillRect(62, 120, 132, 18);
        ctx.fillStyle = '#fff4c4';
        ctx.fillRect(118, 50, 20, 16);
      } else if (kind === 'jukebox') {
        ctx.fillStyle = '#361224';
        ctx.fillRect(0, 0, 256, 192);
        ctx.strokeStyle = '#ff68a0';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, 240, 176);
        // Neon jukebox arch + music note symbol
        ctx.strokeStyle = '#58f0e8';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(128, 128, 58, Math.PI, 0);
        ctx.lineTo(186, 158);
        ctx.lineTo(70, 158);
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = '#ffd868';
        ctx.font = 'bold 74px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('♪', 128, 108);
      } else if (kind === 'school') {
        ctx.fillStyle = '#142a44';
        ctx.fillRect(0, 0, 256, 192);
        ctx.strokeStyle = '#7ec8ff';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, 240, 176);
        // Locker louvers + lock dial
        ctx.fillStyle = '#a8d8ff';
        for (let y = 34; y <= 66; y += 14) ctx.fillRect(72, y, 112, 7);
        ctx.strokeStyle = '#ffd868';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(128, 128, 28, 0, Math.PI * 2);
        ctx.stroke();
      } else if (kind === 'welcome_sign') {
        ctx.fillStyle = '#143822';
        ctx.fillRect(0, 0, 256, 192);
        ctx.strokeStyle = '#8ef09c';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, 240, 176);
        // Evergreen pine silhouette
        ctx.fillStyle = '#5ce078';
        ctx.beginPath();
        ctx.moveTo(128, 28);
        ctx.lineTo(184, 104);
        ctx.lineTo(154, 104);
        ctx.lineTo(194, 154);
        ctx.lineTo(62, 154);
        ctx.lineTo(102, 104);
        ctx.lineTo(72, 104);
        ctx.closePath();
        ctx.fill();
      } else if (kind === 'percolator' || kind === 'meals_edge') {
        ctx.fillStyle = '#183d38';
        ctx.fillRect(0, 0, 256, 192);
        ctx.strokeStyle = '#52ffd8';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, 240, 176);
        // Steaming diner cup
        ctx.fillStyle = '#fff5e0';
        ctx.fillRect(76, 72, 86, 72);
        ctx.strokeStyle = '#fff5e0';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(166, 108, 20, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
        ctx.fillStyle = '#6c3214';
        ctx.fillRect(82, 78, 74, 18);
      } else if (kind === 'white_horse') {
        ctx.fillStyle = '#1a2238';
        ctx.fillRect(0, 0, 256, 192);
        ctx.strokeStyle = '#e8f2ff';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, 240, 176);
        // Bright silver star / horse crest
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI / 2 + (i * Math.PI) / 5;
          const r = i % 2 === 0 ? 58 : 26;
          const px = 128 + Math.cos(a) * r;
          const py = 96 + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      } else if (kind === 'football') {
        ctx.fillStyle = '#2a180c';
        ctx.fillRect(0, 0, 256, 192);
        ctx.strokeStyle = '#ffa44a';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, 240, 176);
        // Football with crisp white laces
        ctx.fillStyle = '#a84e20';
        ctx.beginPath();
        ctx.ellipse(128, 96, 76, 46, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(92, 102);
        ctx.lineTo(164, 90);
        ctx.stroke();
      } else if (kind === 'border') {
        ctx.fillStyle = '#381014';
        ctx.fillRect(0, 0, 256, 192);
        ctx.strokeStyle = '#ff5c5c';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, 240, 176);
        // Diagonal border barrier stripes
        ctx.fillStyle = '#fff5e0';
        for (let x = 24; x < 232; x += 52) {
          ctx.beginPath();
          ctx.moveTo(x, 156);
          ctx.lineTo(x + 26, 156);
          ctx.lineTo(x + 56, 36);
          ctx.lineTo(x + 30, 36);
          ctx.closePath();
          ctx.fill();
        }
      } else if (kind === 'cedar_log') {
        ctx.fillStyle = '#223018';
        ctx.fillRect(0, 0, 256, 192);
        ctx.strokeStyle = '#a8e868';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, 240, 176);
        // Concentric timber rings
        for (const [r, col] of [
          [60, '#7c4c28'],
          [44, '#c88c4a'],
          [28, '#8a562a'],
          [14, '#e0ac68'],
        ] as const) {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(128, 96, r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (kind === 'diary' || kind === 'letter') {
        ctx.fillStyle = '#3c1620';
        ctx.fillRect(0, 0, 256, 192);
        ctx.strokeStyle = '#ffd268';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, 240, 176);
        // Sealed journal / envelope
        ctx.fillStyle = '#f8ecd0';
        ctx.fillRect(54, 42, 148, 108);
        ctx.fillStyle = '#c82032';
        ctx.beginPath();
        ctx.arc(128, 96, 22, 0, Math.PI * 2);
        ctx.fill();
      } else if (kind === 'donut') {
        ctx.fillStyle = '#361828';
        ctx.fillRect(0, 0, 256, 192);
        ctx.strokeStyle = '#ff88b8';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, 240, 176);
        // Glazed donut ring
        ctx.fillStyle = '#e09a52';
        ctx.beginPath();
        ctx.arc(128, 96, 58, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff7eb4';
        ctx.beginPath();
        ctx.arc(128, 96, 48, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#361828';
        ctx.beginPath();
        ctx.arc(128, 96, 20, 0, Math.PI * 2);
        ctx.fill();
      } else if (kind === 'railcar') {
        ctx.fillStyle = '#381410';
        ctx.fillRect(0, 0, 256, 192);
        ctx.strokeStyle = '#ff7458';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, 240, 176);
        // Boxcar silhouette + wheels
        ctx.fillStyle = '#d94836';
        ctx.fillRect(46, 52, 164, 72);
        ctx.fillStyle = '#ffd880';
        ctx.beginPath();
        ctx.arc(82, 134, 18, 0, Math.PI * 2);
        ctx.arc(174, 134, 18, 0, Math.PI * 2);
        ctx.fill();
      } else if (kind === 'roadhouse_booth') {
        ctx.fillStyle = '#2c0818';
        ctx.fillRect(0, 0, 256, 192);
        ctx.strokeStyle = '#ff4c98';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, 240, 176);
        // Neon diamond spotlight
        ctx.fillStyle = '#ff5ca8';
        ctx.beginPath();
        ctx.moveTo(128, 30);
        ctx.lineTo(192, 96);
        ctx.lineTo(128, 162);
        ctx.lineTo(64, 96);
        ctx.closePath();
        ctx.fill();
      } else if (kind === 'diner_lounge') {
        ctx.fillStyle = '#143c38';
        ctx.fillRect(0, 0, 256, 192);
        ctx.strokeStyle = '#ff6c90';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, 240, 176);
        // Vintage diner service bell
        ctx.fillStyle = '#ffd868';
        ctx.beginPath();
        ctx.arc(128, 118, 52, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#ff6c90';
        ctx.fillRect(64, 118, 128, 18);
      } else if (kind === 'gotta_light') {
        // High-contrast vintage brass flip-top lighter & glowing flame icon (no words)
        ctx.fillStyle = '#18100a';
        ctx.fillRect(0, 0, 256, 192);
        ctx.strokeStyle = '#ff9828';
        ctx.lineWidth = 10;
        ctx.strokeRect(6, 6, 244, 180);
        // Glowing flame halo
        const fGrad = ctx.createRadialGradient(128, 60, 6, 128, 60, 56);
        fGrad.addColorStop(0, 'rgba(255, 244, 160, 0.96)');
        fGrad.addColorStop(0.5, 'rgba(255, 132, 24, 0.58)');
        fGrad.addColorStop(1, 'rgba(255, 80, 10, 0)');
        ctx.fillStyle = fGrad;
        ctx.beginPath();
        ctx.arc(128, 60, 56, 0, Math.PI * 2);
        ctx.fill();
        // Teardrop flame
        ctx.fillStyle = '#ff7b14';
        ctx.beginPath();
        ctx.moveTo(128, 24);
        ctx.quadraticCurveTo(150, 54, 128, 80);
        ctx.quadraticCurveTo(106, 54, 128, 24);
        ctx.fill();
        ctx.fillStyle = '#fff5b0';
        ctx.beginPath();
        ctx.moveTo(128, 38);
        ctx.quadraticCurveTo(138, 56, 128, 72);
        ctx.quadraticCurveTo(118, 56, 128, 38);
        ctx.fill();
        // Flip-top lighter body & open lid
        ctx.fillStyle = '#d4a648';
        ctx.fillRect(96, 90, 64, 68);
        ctx.strokeStyle = '#6e4810';
        ctx.lineWidth = 4;
        ctx.strokeRect(96, 90, 64, 68);
        ctx.fillStyle = '#c0ccd4';
        ctx.fillRect(112, 76, 32, 16);
        ctx.save();
        ctx.translate(96, 90);
        ctx.rotate(-0.85);
        ctx.fillStyle = '#b88a32';
        ctx.fillRect(-38, -18, 38, 28);
        ctx.restore();
      } else if (kind === 'tracker' || kind === 'whisperer') {
        // High-contrast EXTRA BALL star badge (the ONLY target retaining text: "EXTRA BALL"!)
        ctx.fillStyle = '#1e140c';
        ctx.fillRect(0, 0, 256, 192);
        ctx.strokeStyle = '#ffe052';
        ctx.lineWidth = 12;
        ctx.strokeRect(8, 8, 240, 176);
        ctx.fillStyle = '#ffe052';
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI / 2 + (i * Math.PI) / 5;
          const r = i % 2 === 0 ? 44 : 20;
          const px = 128 + Math.cos(a) * r;
          const py = 68 + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fff4c8';
        ctx.font = '900 32px "Trebuchet MS", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('EXTRA BALL', 128, 148);
      } else {
        // Fallback geometric star badge (no text)
        ctx.fillStyle = '#1e140c';
        ctx.fillRect(0, 0, 256, 192);
        ctx.strokeStyle = '#ffe052';
        ctx.lineWidth = 12;
        ctx.strokeRect(8, 8, 240, 176);
        ctx.fillStyle = '#ffe052';
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI / 2 + (i * Math.PI) / 5;
          const r = i % 2 === 0 ? 54 : 24;
          const px = 128 + Math.cos(a) * r;
          const py = 96 + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createTelephoneCapTexture(accentHex: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    if (ctx) {
      // Dark vintage bakelite dial housing
      ctx.fillStyle = '#1c1816';
      ctx.beginPath();
      ctx.arc(128, 128, 126, 0, Math.PI * 2);
      ctx.fill();
      // Glowing neon accent bezel
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(128, 128, 114, 0, Math.PI * 2);
      ctx.stroke();
      // Cream rotary dial plate
      ctx.fillStyle = '#f8ecd4';
      ctx.beginPath();
      ctx.arc(128, 128, 84, 0, Math.PI * 2);
      ctx.fill();
      // 10 rotary finger holes
      ctx.fillStyle = '#241c18';
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI * 0.72 + i * 0.44;
        ctx.beginPath();
        ctx.arc(128 + Math.cos(a) * 60, 128 + Math.sin(a) * 60, 11, 0, Math.PI * 2);
        ctx.fill();
      }
      // Center dial hub
      ctx.fillStyle = accentHex;
      ctx.beginPath();
      ctx.arc(128, 128, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1a1412';
      ctx.beginPath();
      ctx.arc(128, 128, 14, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private buildTelephoneProp(bodyColor: number): THREE.Group {
    const phone = new THREE.Group();
    const bakeliteMat = new THREE.MeshStandardMaterial({
      color: bodyColor,
      roughness: 0.48,
      metalness: 0.14,
      envMapIntensity: 0.3,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xe6be62,
      roughness: 0.48,
      metalness: 0.44,
      envMapIntensity: 0.35,
    });
    // Cradle prongs
    const prongL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.06), brassMat);
    prongL.position.set(-0.14, 0.08, 0);
    phone.add(prongL);
    const prongR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.06), brassMat);
    prongR.position.set(0.14, 0.08, 0);
    phone.add(prongR);
    // Handset bar + ear/mouthpiece bells
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.56, 12), bakeliteMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.21, 0);
    phone.add(bar);
    const earL = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.08, 0.14, 14), bakeliteMat);
    earL.position.set(-0.27, 0.17, 0);
    earL.rotation.z = 0.25;
    phone.add(earL);
    const earR = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.08, 0.14, 14), bakeliteMat);
    earR.position.set(0.27, 0.17, 0);
    earR.rotation.z = -0.25;
    phone.add(earR);
    return phone;
  }

  private buildRingTopper(): THREE.Group {
    const g = new THREE.Group();
    const cushion = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.42, 0.14, 20),
      new THREE.MeshStandardMaterial({ color: 0x7c1428, emissive: 0x26050c, emissiveIntensity: 0.25, roughness: 0.8 })
    );
    cushion.position.y = 0.07;
    g.add(cushion);

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd858,
      emissive: 0x8a5c0a,
      emissiveIntensity: 0.42,
      metalness: 0.85,
      roughness: 0.18,
    });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.072, 14, 28), goldMat);
    band.position.y = 0.40;
    band.rotation.x = 0.18;
    band.castShadow = true;
    g.add(band);

    const setting = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.085, 0.12, 8), goldMat);
    setting.position.set(0, 0.72, 0.05);
    g.add(setting);

    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshStandardMaterial({
        color: 0xe8fcff,
        emissive: 0x7cf0ff,
        emissiveIntensity: 0.85,
        metalness: 0.15,
        roughness: 0.06,
      })
    );
    gem.position.set(0, 0.85, 0.06);
    gem.scale.set(1.05, 0.88, 1.05);
    g.add(gem);
    return g;
  }

  private buildPerfumeBottleTopper(): THREE.Group {
    const g = new THREE.Group();
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xff7eb6,
      emissive: 0xb82468,
      emissiveIntensity: 0.45,
      metalness: 0.22,
      roughness: 0.14,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.50, 8), glassMat);
    body.position.y = 0.25;
    body.castShadow = true;
    g.add(body);

    const label = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.24, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xfff8e6, emissive: 0x5c4a2a, emissiveIntensity: 0.25, roughness: 0.4 })
    );
    label.position.set(0, 0.26, 0.30);
    g.add(label);

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd252,
      emissive: 0x704c0a,
      emissiveIntensity: 0.35,
      metalness: 0.86,
      roughness: 0.20,
    });
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.14, 14), goldMat);
    collar.position.y = 0.56;
    g.add(collar);

    const stopper = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 0),
      new THREE.MeshStandardMaterial({
        color: 0xfff6e0,
        emissive: 0xffd888,
        emissiveIntensity: 0.52,
        roughness: 0.10,
        metalness: 0.28,
      })
    );
    stopper.position.y = 0.72;
    stopper.scale.set(1.15, 0.88, 1.15);
    g.add(stopper);

    // Classic vintage side squeeze-bulb atomizer (makes silhouette unmistakably a perfume bottle!)
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.26, 8), goldMat);
    tube.rotation.z = Math.PI / 2 - 0.25;
    tube.position.set(0.20, 0.58, 0);
    g.add(tube);

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.135, 14, 14),
      new THREE.MeshStandardMaterial({ color: 0xd81e48, emissive: 0x580a1c, emissiveIntensity: 0.35, roughness: 0.45 })
    );
    bulb.position.set(0.36, 0.54, 0);
    bulb.scale.set(1.18, 0.92, 0.92);
    g.add(bulb);
    return g;
  }

  private buildGiftBoxTopper(): THREE.Group {
    const g = new THREE.Group();
    const boxMat = new THREE.MeshStandardMaterial({
      color: 0xdc1e3a,
      emissive: 0x580a18,
      emissiveIntensity: 0.32,
      roughness: 0.42,
    });
    const ribbonMat = new THREE.MeshStandardMaterial({
      color: 0xffdc5c,
      emissive: 0x8a5e0c,
      emissiveIntensity: 0.42,
      metalness: 0.72,
      roughness: 0.22,
    });

    const base = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.44, 0.56), boxMat);
    base.position.y = 0.22;
    base.castShadow = true;
    g.add(base);

    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.62), boxMat);
    lid.position.y = 0.46;
    g.add(lid);

    const ribA = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.55, 0.12), ribbonMat);
    ribA.position.y = 0.28;
    g.add(ribA);

    const ribB = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.65), ribbonMat);
    ribB.position.y = 0.28;
    g.add(ribB);

    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 10, 18), ribbonMat);
      bow.position.set(Math.cos(ang) * 0.12, 0.62, Math.sin(ang) * 0.12);
      bow.rotation.y = -ang;
      bow.rotation.z = 0.45;
      g.add(bow);
    }

    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 12), ribbonMat);
    knot.position.y = 0.58;
    g.add(knot);
    return g;
  }

  private buildFoodPlateTopper(variant: 'pie' | 'pancakes' | 'burger'): THREE.Group {
    const g = new THREE.Group();
    const plateMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x484038,
      emissiveIntensity: 0.28,
      roughness: 0.18,
      metalness: 0.05,
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xc81e36,
      emissive: 0x480812,
      emissiveIntensity: 0.25,
      roughness: 0.25,
    });
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.34, 0.075, 24), plateMat);
    plate.position.y = 0.038;
    plate.castShadow = true;
    g.add(plate);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.425, 0.034, 10, 24), stripeMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.075;
    g.add(rim);

    // Silver diner fork resting beside the food
    const fork = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.022, 0.34),
      new THREE.MeshStandardMaterial({ color: 0xe6eef6, metalness: 0.88, roughness: 0.18 })
    );
    fork.position.set(0.28, 0.09, 0.02);
    fork.rotation.y = 0.22;
    g.add(fork);

    if (variant === 'pie') {
      // Generous Cherry Pie slice wedge + whipped cream + bright cherry
      const crustMat = new THREE.MeshStandardMaterial({ color: 0xe6a852, roughness: 0.58 });
      const fillingMat = new THREE.MeshStandardMaterial({
        color: 0xd01830,
        emissive: 0x520814,
        emissiveIntensity: 0.32,
        roughness: 0.32,
      });
      const slice = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.16, 3), fillingMat);
      slice.position.set(-0.05, 0.155, 0.02);
      slice.rotation.y = 0.35;
      g.add(slice);

      const topCrust = new THREE.Mesh(new THREE.CylinderGeometry(0.295, 0.295, 0.038, 3), crustMat);
      topCrust.position.set(-0.05, 0.245, 0.02);
      topCrust.rotation.y = 0.35;
      g.add(topCrust);

      const cream = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 12, 12),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x444444, emissiveIntensity: 0.2, roughness: 0.35 })
      );
      cream.position.set(-0.04, 0.30, 0.02);
      cream.scale.set(1.12, 0.78, 1.12);
      g.add(cream);

      const cherry = new THREE.Mesh(
        new THREE.SphereGeometry(0.045, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xff1e38, emissive: 0x600810, emissiveIntensity: 0.35, roughness: 0.18 })
      );
      cherry.position.set(-0.04, 0.38, 0.02);
      g.add(cherry);
    } else if (variant === 'pancakes') {
      // Tall stack of 3 golden diner pancakes + maple syrup + bright butter pat
      const cakeMat = new THREE.MeshStandardMaterial({ color: 0xe29840, emissive: 0x3a2008, emissiveIntensity: 0.18, roughness: 0.62 });
      const syrupMat = new THREE.MeshStandardMaterial({ color: 0x82360c, roughness: 0.16, metalness: 0.14 });
      for (let i = 0; i < 3; i++) {
        const cake = new THREE.Mesh(new THREE.CylinderGeometry(0.26 - i * 0.015, 0.27 - i * 0.015, 0.068, 18), cakeMat);
        cake.position.set(-0.04, 0.11 + i * 0.072, 0);
        g.add(cake);
      }
      const syrup = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.026, 18), syrupMat);
      syrup.position.set(-0.04, 0.30, 0);
      g.add(syrup);

      const butter = new THREE.Mesh(
        new THREE.BoxGeometry(0.13, 0.055, 0.13),
        new THREE.MeshStandardMaterial({ color: 0xffee66, emissive: 0x5c4a08, emissiveIntensity: 0.28, roughness: 0.3 })
      );
      butter.position.set(-0.04, 0.34, 0);
      butter.rotation.y = 0.4;
      g.add(butter);
    } else {
      // Classic diner cheeseburger + golden fries on the plate
      const bunMat = new THREE.MeshStandardMaterial({ color: 0xdca04c, roughness: 0.58 });
      const pattyMat = new THREE.MeshStandardMaterial({ color: 0x5c2b16, roughness: 0.72 });
      const cheeseMat = new THREE.MeshStandardMaterial({ color: 0xffcc28, emissive: 0x5c3e06, emissiveIntensity: 0.25, roughness: 0.35 });
      const lettuceMat = new THREE.MeshStandardMaterial({ color: 0x3ec44a, roughness: 0.6 });

      const botBun = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.20, 0.06, 16), bunMat);
      botBun.position.set(-0.07, 0.105, 0);
      g.add(botBun);

      const patty = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.065, 16), pattyMat);
      patty.position.set(-0.07, 0.165, 0);
      g.add(patty);

      const cheese = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.024, 0.34), cheeseMat);
      cheese.position.set(-0.07, 0.205, 0);
      cheese.rotation.y = 0.35;
      g.add(cheese);

      const lettuce = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.22, 0.028, 12), lettuceMat);
      lettuce.position.set(-0.07, 0.23, 0);
      g.add(lettuce);

      const topBun = new THREE.Mesh(
        new THREE.SphereGeometry(0.21, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        bunMat
      );
      topBun.position.set(-0.07, 0.24, 0);
      topBun.scale.set(1, 0.65, 1);
      g.add(topBun);
    }
    return g;
  }

  private buildBumpersAndTargets(): void {
    // Pop Bumpers with room-matched glowing neon rings + themed 3D toppers!
    for (const b of this.physics.bumpers) {
      const group = new THREE.Group();
      group.position.set(b.x, 0, b.z);

      const isLeftPhone = b.id === 'forest_side_b1';
      const isPhoneBumper = isLeftPhone;

      const neonColor =
        b.zone === 'forest'
          ? 0x38ff8c
          : b.zone === 'electric'
            ? 0x3ce6ff
            : isLeftPhone
              ? 0xffcc44
              : b.id === 'diner_side_b2'
                ? 0xff5498
                : b.id === 'diner_pie_post'
                  ? 0xff5868
                  : b.zone === 'diner_side'
                    ? 0x38ffe0
                    : 0xff5868;
      const capColor =
        b.zone === 'forest'
          ? 0x1e5c38
          : b.zone === 'electric'
            ? 0x265468
            : b.zone === 'diner_side'
              ? 0x9c2238
              : 0x8c3a24;

      const ringMat = new THREE.MeshStandardMaterial({
        color: neonColor,
        emissive: neonColor,
        emissiveIntensity: 0.95,
        roughness: 0.32,
        metalness: 0.12,
        envMapIntensity: 0.25,
      });

      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(b.radius * 0.90, b.radius, 0.48, 20),
        b.zone === 'forest' || b.zone === 'forest_side'
          ? new THREE.MeshStandardMaterial({
              map: this.pbrBarkMap,
              normalMap: this.pbrBarkNorm,
              color: 0x5c3e2b,
              roughness: 0.88,
              envMapIntensity: 0.2,
            })
          : new THREE.MeshStandardMaterial({ color: 0x261c18, metalness: 0.28, roughness: 0.62, envMapIntensity: 0.25 })
      );
      base.position.y = 0.24;
      base.castShadow = true;
      group.add(base);

      // Glowing Neon Ring encircling the circular bumper
      const ring = new THREE.Mesh(new THREE.TorusGeometry(b.radius * 0.92, 0.095, 12, 28), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.52;
      group.add(ring);

      // Matching neon floor-halo ring under each circular bumper
      const haloMat = new THREE.MeshBasicMaterial({
        color: neonColor,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
      });
      const floorHalo = new THREE.Mesh(new THREE.RingGeometry(b.radius * 0.98, b.radius * 1.24, 28), haloMat);
      floorHalo.rotation.x = -Math.PI / 2;
      floorHalo.position.y = 0.026;
      group.add(floorHalo);

      let phoneProp: THREE.Group | undefined;
      if (isPhoneBumper) {
        const phoneTex = this.createTelephoneCapTexture('#ffcc44');
        const capMat = new THREE.MeshStandardMaterial({
          map: phoneTex,
          emissiveMap: phoneTex,
          emissive: neonColor,
          emissiveIntensity: 0.38,
          roughness: 0.46,
          metalness: 0.10,
        });
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(b.radius * 0.78, b.radius * 0.88, 0.22, 24), capMat);
        cap.position.y = 0.60;
        group.add(cap);

        phoneProp = this.buildTelephoneProp(0x261c18);
        phoneProp.position.set(0, 0.72, 0);
        phoneProp.rotation.y = 0.35;
        group.add(phoneProp);
      } else {
        const capMat = new THREE.MeshStandardMaterial({
          color: capColor,
          emissive: neonColor,
          emissiveIntensity: 0.24,
          roughness: 0.52,
          metalness: 0.18,
          envMapIntensity: 0.25,
        });
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(b.radius * 0.72, b.radius * 0.86, 0.20, 20), capMat);
        cap.position.y = 0.60;
        group.add(cap);

        // Thematic 3D bumper toppers: ring, perfume bottle, gift box on green bumpers; food plates on red diner bumpers
        let topper: THREE.Group | null = null;
        if (b.id === 'forest_b1') {
          topper = this.buildRingTopper();
        } else if (b.id === 'forest_b2') {
          topper = this.buildPerfumeBottleTopper();
        } else if (b.id === 'forest_b3') {
          topper = this.buildGiftBoxTopper();
        } else if (b.id === 'diner_side_b1') {
          topper = this.buildFoodPlateTopper('pie');
        } else if (b.id === 'diner_side_b2') {
          topper = this.buildFoodPlateTopper('pancakes');
        } else if (b.id === 'diner_pie_post') {
          topper = this.buildFoodPlateTopper('burger');
        }
        if (topper) {
          topper.position.set(0, 0.70, 0);
          group.add(topper);
        }
      }

      this.tableGroup.add(group);
      this.bumperMeshes.set(b.id, { group, ringMat, haloMat, phoneProp });
    }

    // Drop Targets (Thematic Velvet Curtain Pleats, Vintage Diner Pie/Coffee Plaques, Carved Cedar Owl Plaques — disappear when hit!)
    const lodgeCurtainTex = this.createThematicTargetTexture('lodge', 'VELVET');
    const owlDropTex = this.createThematicTargetTexture('tree', 'OWL PERCH');
    for (const dt of this.physics.dropTargets) {
      const tex =
        dt.zone === 'lodge'
          ? lodgeCurtainTex
          : dt.zone === 'diner'
            ? this.createThematicTargetTexture('diner', dt.label)
            : owlDropTex;
      const emissiveCol = dt.zone === 'lodge' ? 0x9c1b2c : dt.zone === 'diner' ? 0x5ea8a2 : 0x3b7a48;
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: emissiveCol,
        emissiveIntensity: 0.34,
        roughness: dt.zone === 'lodge' ? 0.68 : 0.48,
        metalness: 0.10,
      });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(dt.width, 0.68, 0.18), mat);
      mesh.position.set(dt.x, dt.down ? -0.46 : 0.34, dt.z);
      mesh.visible = !dt.down;
      mesh.rotation.y = -dt.angle;
      mesh.castShadow = true;
      this.tableGroup.add(mesh);
      this.dropTargetMeshes.set(dt.id, { mesh, mat });
    }

    // Thematic Standup Targets — EVERY target now gets custom high-contrast illustrated art (and Diner wall targets get 3D retro props)!
    for (const st of this.physics.standupTargets) {
      if (st.zone === 'phone_target') {
        const group = new THREE.Group();
        const padMat = new THREE.MeshStandardMaterial({
          color: 0x26d8cc,
          emissive: 0x38ffe8,
          emissiveIntensity: 0.62,
          roughness: 0.28,
          metalness: 0.25,
        });
        const rail = new THREE.Mesh(new THREE.BoxGeometry(st.width * 0.92, 0.22, 0.12), padMat);
        rail.position.set(0, 0.14, 0.04);
        rail.castShadow = true;
        group.add(rail);

        const cordMat = new THREE.MeshStandardMaterial({
          color: 0x1e2428,
          roughness: 0.45,
          metalness: 0.35,
        });
        const coinBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.10), cordMat);
        coinBox.position.set(0, 0.46, 0.01);
        group.add(coinBox);

        const baseY = 0.04;
        group.position.set(st.x, baseY, st.z);
        group.rotation.y = -Math.PI / 2;
        this.tableGroup.add(group);
        this.standupMeshes.set(st.id, {
          mesh: group,
          mat: padMat,
          mats: [padMat],
          baseEmissives: [0.62],
          baseY,
          is3D: true,
        });
        continue;
      }

      if (st.zone === 'diner_wall') {
        const group = new THREE.Group();
        const mats: THREE.MeshStandardMaterial[] = [];
        const baseEmissives: number[] = [];
        const chromeMat = new THREE.MeshStandardMaterial({
          color: 0xdce4ea,
          metalness: 0.82,
          roughness: 0.22,
          emissive: 0x334455,
          emissiveIntensity: 0.08,
        });

        let accentMat: THREE.MeshStandardMaterial;

        if (st.id === 'standup_diner_wall_stool_1' || st.id === 'standup_diner_wall_stool_2') {
          const isChair = st.id === 'standup_diner_wall_stool_2';
          const vinylHex = isChair ? 0x1ea89e : 0xc8283e;
          const glowHex = isChair ? 0x48ffe8 : 0xff5a7a;

          // Chrome circular pedestal base & stem
          const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.06, 16), chromeMat);
          base.position.y = 0.03;
          base.castShadow = true;
          group.add(base);

          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.44, 12), chromeMat);
          stem.position.y = 0.26;
          stem.castShadow = true;
          group.add(stem);

          // Footrest chrome ring
          const footRing = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.022, 8, 18), chromeMat);
          footRing.rotation.x = Math.PI / 2;
          footRing.position.y = 0.20;
          group.add(footRing);

          // Padded 1950s vinyl seat cushion with white piping
          const cushionMat = new THREE.MeshStandardMaterial({
            color: vinylHex,
            emissive: glowHex,
            emissiveIntensity: 0.22,
            roughness: 0.34,
            metalness: 0.12,
          });
          mats.push(cushionMat);
          baseEmissives.push(0.22);
          const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.26, 0.13, 18), cushionMat);
          cushion.position.y = 0.51;
          cushion.castShadow = true;
          group.add(cushion);

          const pipingMat = new THREE.MeshStandardMaterial({
            color: 0xf7f1e3,
            emissive: 0xffe8c4,
            emissiveIntensity: 0.16,
            roughness: 0.42,
          });
          const piping = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.018, 8, 20), pipingMat);
          piping.rotation.x = Math.PI / 2;
          piping.position.y = 0.55;
          group.add(piping);

          if (isChair) {
            // Retro curved diner chair backrest facing into the diner
            const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.38, 8), chromeMat);
            postL.position.set(-0.14, 0.70, -0.18);
            group.add(postL);
            const postR = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.38, 8), chromeMat);
            postR.position.set(0.14, 0.70, -0.18);
            group.add(postR);
            const backPad = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.08), cushionMat);
            backPad.position.set(0, 0.80, -0.18);
            backPad.castShadow = true;
            group.add(backPad);
          }

          // Glowing neon halo around base that flares on hit
          accentMat = new THREE.MeshStandardMaterial({
            color: glowHex,
            emissive: glowHex,
            emissiveIntensity: 0.55,
            roughness: 0.25,
          });
          mats.push(accentMat);
          baseEmissives.push(0.55);
          const halo = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.032, 8, 20), accentMat);
          halo.rotation.x = Math.PI / 2;
          halo.position.y = 0.04;
          group.add(halo);
        } else if (st.id === 'standup_diner_wall_plate') {
          // Wall-mounted retro diner food shelf with ceramic cherry pie plate & coffee mug
          const shelfMat = new THREE.MeshStandardMaterial({
            color: 0xe9dec8,
            emissive: 0xffe4b2,
            emissiveIntensity: 0.14,
            roughness: 0.36,
            metalness: 0.08,
          });
          const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.07, 0.36), shelfMat);
          shelf.position.set(0, 0.44, 0.02);
          shelf.castShadow = true;
          group.add(shelf);

          const chromeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.045, 0.04), chromeMat);
          chromeTrim.position.set(0, 0.44, 0.20);
          group.add(chromeTrim);

          // White ceramic plate + cherry pie wedge
          const ceramicMat = new THREE.MeshStandardMaterial({
            color: 0xfbf7ee,
            emissive: 0xfff0d4,
            emissiveIntensity: 0.16,
            roughness: 0.22,
          });
          const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.03, 16), ceramicMat);
          plate.position.set(-0.16, 0.49, 0.03);
          group.add(plate);

          const pieFillingMat = new THREE.MeshStandardMaterial({
            color: 0xb8182e,
            emissive: 0xff3654,
            emissiveIntensity: 0.38,
            roughness: 0.3,
          });
          mats.push(pieFillingMat);
          baseEmissives.push(0.38);
          const pieSlice = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.07, 3), pieFillingMat);
          pieSlice.position.set(-0.16, 0.54, 0.03);
          pieSlice.rotation.y = 0.4;
          group.add(pieSlice);

          const creamDollop = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), ceramicMat);
          creamDollop.position.set(-0.16, 0.59, 0.03);
          group.add(creamDollop);

          // Classic diner coffee mug beside the pie plate
          const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.15, 14), ceramicMat);
          mug.position.set(0.20, 0.55, 0.02);
          group.add(mug);
          const coffeeTop = new THREE.Mesh(
            new THREE.CylinderGeometry(0.072, 0.072, 0.02, 12),
            new THREE.MeshStandardMaterial({ color: 0x3b1e0e, roughness: 0.2 })
          );
          coffeeTop.position.set(0.20, 0.62, 0.02);
          group.add(coffeeTop);

          // Under-shelf neon tube + bumper strip
          accentMat = new THREE.MeshStandardMaterial({
            color: 0xffc852,
            emissive: 0xffb834,
            emissiveIntensity: 0.62,
            roughness: 0.22,
          });
          mats.push(accentMat);
          baseEmissives.push(0.62);
          const neonBar = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.05, 0.05), accentMat);
          neonBar.position.set(0, 0.37, 0.16);
          group.add(neonBar);
          const floorPad = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.18, 0.12), accentMat);
          floorPad.position.set(0, 0.14, 0.08);
          group.add(floorPad);
        } else {
          // Vintage Wall Menu Sign ('standup_diner_wall_menu') or Neon 'PIE & JOE' Sign ('standup_diner_wall_sign')
          const isNeonSign = st.id === 'standup_diner_wall_sign';
          const c = document.createElement('canvas');
          c.width = 256;
          c.height = 144;
          const ctx = c.getContext('2d');
          if (ctx) {
            ctx.fillStyle = isNeonSign ? '#1b1024' : '#164d4a';
            ctx.fillRect(0, 0, 256, 144);
            ctx.strokeStyle = isNeonSign ? '#ff5ea8' : '#f4d37a';
            ctx.lineWidth = 8;
            ctx.strokeRect(8, 8, 240, 128);
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            if (isNeonSign) {
              ctx.fillStyle = '#ff7eb8';
              ctx.font = 'bold 34px Georgia, serif';
              ctx.fillText('PIE & JOE', 128, 52);
              ctx.fillStyle = '#5cffdf';
              ctx.font = 'bold 20px monospace';
              ctx.fillText('OPEN 24 HOURS', 128, 98);
            } else {
              ctx.fillStyle = '#ffe596';
              ctx.font = 'bold 24px Georgia, serif';
              ctx.fillText('DINER SPECIALS', 128, 38);
              ctx.fillStyle = '#fff5e0';
              ctx.font = 'bold 17px monospace';
              ctx.fillText('CHERRY PIE  35¢', 128, 76);
              ctx.fillText('HOT COFFEE  15¢', 128, 108);
            }
          }
          const signTex = new THREE.CanvasTexture(c);
          signTex.colorSpace = THREE.SRGBColorSpace;
          const glowHex = isNeonSign ? 0xff5ea8 : 0x52ffd8;

          const frameW = isNeonSign ? 1.18 : 0.98;
          const frameH = isNeonSign ? 0.64 : 0.56;
          const frame = new THREE.Mesh(new THREE.BoxGeometry(frameW + 0.08, frameH + 0.08, 0.10), chromeMat);
          frame.position.set(0, 0.56, -0.02);
          frame.castShadow = true;
          group.add(frame);

          accentMat = new THREE.MeshStandardMaterial({
            map: signTex,
            emissiveMap: signTex,
            emissive: glowHex,
            emissiveIntensity: 0.62,
            roughness: 0.28,
            metalness: 0.1,
          });
          mats.push(accentMat);
          baseEmissives.push(0.62);
          const face = new THREE.Mesh(new THREE.PlaneGeometry(frameW, frameH), accentMat);
          face.position.set(0, 0.56, 0.04);
          group.add(face);

          // Glowing lower bumper rail mounted on the wall at ball height so strikes feel crisp
          const bumperMat = new THREE.MeshStandardMaterial({
            color: glowHex,
            emissive: glowHex,
            emissiveIntensity: 0.55,
            roughness: 0.25,
          });
          mats.push(bumperMat);
          baseEmissives.push(0.55);
          const bumperRail = new THREE.Mesh(new THREE.BoxGeometry(frameW, 0.16, 0.10), bumperMat);
          bumperRail.position.set(0, 0.14, 0.05);
          group.add(bumperRail);
        }

        const baseY = 0.04;
        group.position.set(st.x, baseY, st.z);
        // Face inward (-X) from the right Diner outer wall
        group.rotation.y = -Math.PI / 2;
        this.tableGroup.add(group);
        this.standupMeshes.set(st.id, {
          mesh: group,
          mat: accentMat,
          mats,
          baseEmissives,
          baseY,
          is3D: true,
        });
        continue;
      }

      const isTallPlaque =
        st.zone === 'bookshelf_switch' ||
        st.zone === 'slot_machine' ||
        st.zone === 'diner_secret' ||
        st.zone === 'timber_study' ||
        st.zone === 'slot_secret' ||
        st.zone === 'gotta_light' ||
        st.zone === 'meals_edge';
      const color =
        st.zone === 'sawmill'
          ? 0xe8a446
          : st.zone === 'gotta_light'
            ? 0xffa438
            : st.zone === 'bookshelf_switch'
              ? 0xf0c252
              : st.zone === 'timber_study'
                ? 0xf5cc62
                : st.zone === 'slot_secret'
                  ? 0xffd454
                  : st.zone === 'timberline'
                    ? 0xe8b24c
                    : st.zone === 'jukebox'
                      ? 0xff5c8a
                      : st.zone === 'school'
                        ? 0x6cb8ff
                        : st.zone === 'welcome_sign'
                          ? 0x4ee078
                          : st.zone === 'percolator'
                            ? 0x52ffd8
                            : st.zone === 'white_horse'
                              ? 0xe8f2ff
                              : st.zone === 'football'
                                ? 0xff9a44
                                : st.zone === 'border'
                                  ? 0xff5454
                                  : st.zone === 'diner_secret'
                                    ? 0x48e8c0
                                    : st.zone === 'forest_alcove'
                                      ? 0x54d878
                                      : st.zone === 'cedar_log'
                                        ? 0x98e058
                                        : st.zone === 'diary'
                                          ? 0xffba54
                                          : st.zone === 'donut'
                                            ? 0xff7eb4
                                            : st.zone === 'letter'
                                              ? 0xf2deaa
                                              : st.zone === 'railcar'
                                                ? 0xff644c
                                                : st.zone === 'meals_edge'
                                                  ? 0x48f0c8
                                                  : st.zone === 'slot_machine'
                                                    ? 0xffd248
                                                    : st.zone === 'roadhouse_booth'
                                                      ? 0xff4c98
                                                      : 0xffe04a;
      const plaqueTex = this.createThematicTargetTexture(st.zone, st.label);
      const mat = new THREE.MeshStandardMaterial({
        map: plaqueTex,
        emissiveMap: plaqueTex,
        emissive: color,
        emissiveIntensity: 0.36,
        roughness: 0.48,
        metalness: 0.14,
        envMapIntensity: 0.25,
      });
      if (st.zone === 'meals_edge') {
        this.mealsEdgeMat = mat;
      }
      const height = isTallPlaque ? 0.62 : 0.50;
      const baseY = height * 0.5;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(st.width, height, 0.16), mat);
      mesh.position.set(st.x, baseY, st.z);
      mesh.rotation.y = -st.angle;
      mesh.castShadow = true;
      this.tableGroup.add(mesh);
      this.standupMeshes.set(st.id, { mesh, mat, baseY });
    }

    // 5 Rollover Lanes (P-I-E Town Sign with crisp high-contrast unlit/lit letter inserts + Sawmill Millrace + Upper Clue Loop)
    const pieLetters: Record<string, string> = {
      lane_pie_p: 'P',
      lane_pie_i: 'I',
      lane_pie_e: 'E',
    };
    const makePieTexture = (letter: string, lit: boolean): THREE.CanvasTexture => {
      const lc = document.createElement('canvas');
      lc.width = 256;
      lc.height = 256;
      const lctx = lc.getContext('2d');
      if (lctx) {
        if (lit) {
          const grad = lctx.createRadialGradient(128, 128, 18, 128, 128, 120);
          grad.addColorStop(0, '#ffffff');
          grad.addColorStop(0.55, '#ffe978');
          grad.addColorStop(1, '#ff9818');
          lctx.fillStyle = grad;
          lctx.fillRect(0, 0, 256, 256);
          lctx.strokeStyle = '#fff9d4';
          lctx.lineWidth = 22;
          lctx.beginPath();
          lctx.arc(128, 128, 110, 0, Math.PI * 2);
          lctx.stroke();
          lctx.fillStyle = '#180800';
          lctx.font = '900 156px "Trebuchet MS", Arial, sans-serif';
          lctx.textAlign = 'center';
          lctx.textBaseline = 'middle';
          lctx.fillText(letter, 128, 136);
        } else {
          lctx.fillStyle = '#1d1410';
          lctx.fillRect(0, 0, 256, 256);
          lctx.strokeStyle = '#63482d';
          lctx.lineWidth = 20;
          lctx.beginPath();
          lctx.arc(128, 128, 110, 0, Math.PI * 2);
          lctx.stroke();
          lctx.fillStyle = '#8b735a';
          lctx.font = '900 152px "Trebuchet MS", Arial, sans-serif';
          lctx.textAlign = 'center';
          lctx.textBaseline = 'middle';
          lctx.fillText(letter, 128, 136);
        }
      }
      const tex = new THREE.CanvasTexture(lc);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };
    for (const rl of this.physics.rolloverLanes) {
      const letter = pieLetters[rl.id];
      let mat: THREE.MeshStandardMaterial;
      if (letter) {
        const unlitTex = makePieTexture(letter, false);
        const litTex = makePieTexture(letter, true);
        mat = new THREE.MeshStandardMaterial({
          map: unlitTex,
          emissiveMap: unlitTex,
          color: 0x8a7a6a,
          emissive: 0x4a3418,
          emissiveIntensity: 0.08,
          roughness: 0.22,
        });
        const mesh = new THREE.Mesh(new THREE.CircleGeometry(rl.radius * 1.18, 28), mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(rl.x, 0.058, rl.z);
        this.tableGroup.add(mesh);

        const haloMat = new THREE.MeshBasicMaterial({
          color: 0xffd24c,
          transparent: true,
          opacity: 0.0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const haloMesh = new THREE.Mesh(new THREE.RingGeometry(rl.radius * 1.14, rl.radius * 1.56, 28), haloMat);
        haloMesh.rotation.x = -Math.PI / 2;
        haloMesh.position.set(rl.x, 0.064, rl.z);
        haloMesh.visible = false;
        this.tableGroup.add(haloMesh);

        this.rolloverMeshes.set(rl.id, { mesh, mat });
        this.pieRolloverVisuals.set(rl.id, {
          mesh,
          mat,
          unlitTex,
          litTex,
          haloMesh,
          haloMat,
          wasLit: false,
        });
      } else {
        mat = new THREE.MeshStandardMaterial({
          color: rl.zone === 'upper_clue' ? 0x76d4f0 : 0x5ea384,
          emissive: rl.zone === 'upper_clue' ? 0x2b82a8 : 0x2d6b52,
          emissiveIntensity: 0.28,
          roughness: 0.35,
        });
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rl.radius * 0.62, rl.radius * 0.62, 0.06, 16), mat);
        mesh.position.set(rl.x, 0.03, rl.z);
        this.tableGroup.add(mesh);
        this.rolloverMeshes.set(rl.id, { mesh, mat });
      }
    }

    // 2 Hideaway Kickout Scoops (Lodge Secret Cellar + Diner Back-Booth)
    for (const hw of this.physics.hideaways) {
      const hole = new THREE.Mesh(
        new THREE.CircleGeometry(hw.radius * 0.85, 20),
        new THREE.MeshBasicMaterial({ color: 0x090707 })
      );
      hole.rotation.x = -Math.PI / 2;
      hole.position.set(hw.x, 0.025, hw.z);
      this.tableGroup.add(hole);

      const mat = new THREE.MeshStandardMaterial({
        color: 0xdba04b,
        emissive: 0xa66b22,
        emissiveIntensity: 0.38,
        roughness: 0.3,
        metalness: 0.65,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(hw.radius * 0.96, 0.08, 10, 22), mat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(hw.x, 0.07, hw.z);
      this.tableGroup.add(ring);
      this.hideawayMeshes.set(hw.id, { ring, mat });
    }

    // Physical locked-ball indicators nestled in the back Owl Perch lock cradles (for Owl Swarm 1..2 locks)
    const treeLockCoords = [
      { x: -2.15, z: -12.75 },
      { x: -0.35, z: -13.15 },
      { x: 1.75, z: -12.45 },
    ];
    const lockedTreeMat = new THREE.MeshStandardMaterial({
      color: 0xd8f2e4,
      emissive: 0x2e9e64,
      emissiveIntensity: 0.45,
      metalness: 0.92,
      roughness: 0.14,
    });
    for (const tc of treeLockCoords) {
      const orb = new THREE.Mesh(this.ballGeo, lockedTreeMat);
      orb.position.set(tc.x, TABLE_BOUNDS.ballRadius + 0.12, tc.z);
      orb.visible = false;
      orb.castShadow = true;
      this.tableGroup.add(orb);
      this.lockedTreeBallMeshes.push(orb);
    }

    // Physical locked-ball indicators orbiting the Velvet Mirror Portal (for Mirror-Ball 1..2 locks)
    const lockedMirrorMat = new THREE.MeshStandardMaterial({
      color: 0xdaf0ff,
      emissive: 0x3e9ad6,
      emissiveIntensity: 0.55,
      metalness: 0.94,
      roughness: 0.1,
    });
    for (let i = 0; i < 3; i++) {
      const orb = new THREE.Mesh(this.ballGeo, lockedMirrorMat);
      orb.position.set(PORTAL_POS.x, 0.55, PORTAL_POS.z);
      orb.visible = false;
      orb.castShadow = true;
      this.tableGroup.add(orb);
      this.lockedMirrorBallMeshes.push(orb);
    }
  }

  private buildElevatedRampsAndWaterfall(): void {
    // 1. Left Ramp: County Sheriff's Station & Waterfall Loop (satin brushed wireform + octagonal Sheriff Badge sign)
    const sheriffMat = this.buildRampMesh(RAMP_SPLINE, 0xb8cad6, 0x2a4452, 0x4b6a78, 0.30);

    const leftArchMat = new THREE.MeshStandardMaterial({
      color: 0xb8c8d2,
      emissive: 0x365b6e,
      emissiveIntensity: 0.34,
      metalness: 0.42,
      roughness: 0.56,
      envMapIntensity: 0.34,
    });
    const leftArch = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.085, 10, 22, Math.PI), leftArchMat);
    leftArch.position.set(RAMP_ENTRY_POS.x, 0.14, RAMP_ENTRY_POS.z);
    this.tableGroup.add(leftArch);

    const sheriffSignTex = this.createCrispSignTexture('#12283a', '#e6c052', '#eef8ff', 'SHERIFF', 'COUNTY POST', 'sheriff_badge');
    const sheriffSignMat = new THREE.MeshStandardMaterial({
      map: sheriffSignTex,
      emissiveMap: sheriffSignTex,
      emissive: 0x8ad8f0,
      emissiveIntensity: 0.44,
      transparent: true,
      roughness: 0.42,
    });
    const sheriffSign = new THREE.Mesh(new THREE.PlaneGeometry(1.78, 0.54), sheriffSignMat);
    sheriffSign.position.set(RAMP_ENTRY_POS.x, 1.32, RAMP_ENTRY_POS.z + 0.04);
    this.tableGroup.add(sheriffSign);
    this.rampVisuals.set('sheriff', { ...sheriffMat, archMat: leftArchMat, signMat: sheriffSignMat });

    // Warm honey-cedar timber bridge deck cleanly linking Left Ramp into Sheriff's Station (clear of Owl Cave & Booth!)
    const bridgeMat = new THREE.MeshStandardMaterial({
      map: this.pbrWoodMap,
      normalMap: this.pbrWoodNorm,
      color: 0xe6bf8a,
      roughness: 0.72,
      envMapIntensity: 0.24,
    });
    const sheriffBridge = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.14, 1.35), bridgeMat);
    sheriffBridge.position.set(-3.75, 1.30, -15.05);
    sheriffBridge.rotation.y = 0.22;
    this.tableGroup.add(sheriffBridge);

    // 2. Second Elevated Ramp: Cedar Ridge Lodge Log-Cabin Ramp (satin antique brass wireform + carved timber sign)
    const timberMat = this.buildRampMesh(TIMBERLINE_RAMP_SPLINE, 0xdba95a, 0x5c3614, 0x9c642e, 0.34);

    const rightArchMat = new THREE.MeshStandardMaterial({
      color: 0xd4a658,
      emissive: 0x7c4c18,
      emissiveIntensity: 0.38,
      metalness: 0.42,
      roughness: 0.56,
      envMapIntensity: 0.34,
    });
    const rightArch = new THREE.Mesh(new THREE.TorusGeometry(0.94, 0.085, 10, 22, Math.PI), rightArchMat);
    rightArch.position.set(TIMBERLINE_RAMP_ENTRY_POS.x, 0.14, TIMBERLINE_RAMP_ENTRY_POS.z);
    rightArch.rotation.y = -0.35;
    this.tableGroup.add(rightArch);

    const lodgeSignTex = this.createCrispSignTexture('#24160c', '#f4c65a', '#fff6dc', 'CEDAR RIDGE', 'LODGE', 'cedar_timber');
    const lodgeSignMat = new THREE.MeshStandardMaterial({
      map: lodgeSignTex,
      emissiveMap: lodgeSignTex,
      emissive: 0xffe098,
      emissiveIntensity: 0.48,
      roughness: 0.58,
    });
    const lodgeSign = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.48, 0.12), lodgeSignMat);
    lodgeSign.position.set(TIMBERLINE_RAMP_ENTRY_POS.x, 1.30, TIMBERLINE_RAMP_ENTRY_POS.z);
    lodgeSign.rotation.y = -0.35;
    this.tableGroup.add(lodgeSign);
    this.rampVisuals.set('timberline', { ...timberMat, archMat: rightArchMat, signMat: lodgeSignMat });

    // Rustic log balcony linking Cedar Ridge Lodge Ramp apex directly to the Lodge building
    const lodgeBalcony = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 1.8), bridgeMat);
    lodgeBalcony.position.set(4.55, 2.04, -14.15);
    lodgeBalcony.rotation.y = -0.28;
    this.tableGroup.add(lodgeBalcony);

    // Unique Thematic Location Signs (each with distinct font, style, shape & color palette!)
    const slotSignTex = this.createCrispSignTexture('#5c101c', '#f5cc64', '#fff4d4', 'LUCKY 777', 'CASINO', 'vegas_777');
    const slotSign = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 0.50, 0.12),
      new THREE.MeshStandardMaterial({
        map: slotSignTex,
        emissiveMap: slotSignTex,
        emissive: 0xffd268,
        emissiveIntensity: 0.52,
        roughness: 0.36,
      })
    );
    slotSign.position.set(-10.55, 2.08, SLOT_LANE_ENTRY_POS.z);
    slotSign.rotation.y = Math.PI / 2;
    this.tableGroup.add(slotSign);

    const millSignTex = this.createCrispSignTexture('#22262b', '#d96b20', '#f8e6c8', 'ALDER MILL', 'LUMBER', 'mill_industrial');
    const millSign = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.46, 0.12),
      new THREE.MeshStandardMaterial({
        map: millSignTex,
        emissiveMap: millSignTex,
        emissive: 0xe8943c,
        emissiveIntensity: 0.42,
        roughness: 0.60,
        metalness: 0.35,
      })
    );
    millSign.position.set(-5.85, 2.55, -13.95);
    millSign.rotation.y = 0.28;
    this.tableGroup.add(millSign);

    const studySignTex = this.createCrispSignTexture('#152b1e', '#d8b45c', '#f6e4b0', 'TIMBER STUDY', undefined, 'study_brass');
    const studySign = new THREE.Mesh(
      new THREE.BoxGeometry(1.72, 0.38, 0.08),
      new THREE.MeshStandardMaterial({
        map: studySignTex,
        emissiveMap: studySignTex,
        emissive: 0xe6c878,
        emissiveIntensity: 0.40,
        roughness: 0.35,
        metalness: 0.45,
      })
    );
    studySign.position.set(-9.2, 2.38, -11.45);
    this.tableGroup.add(studySign);

    // 3. Third Elevated Ramp: Clear path straight up to Velvet Stage! (unique pill-shaped Art Deco neon sign)
    const stageRampMat = this.buildRampMesh(ROADHOUSE_RAMP_SPLINE, 0xe84878, 0x6b0e28, 0x8f1a38, 0.34);

    const rhArchMat = new THREE.MeshStandardMaterial({
      color: 0xf0588e,
      emissive: 0x8c123a,
      emissiveIntensity: 0.45,
      metalness: 0.42,
      roughness: 0.54,
      envMapIntensity: 0.34,
    });
    const rhArch = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.068, 10, 22, Math.PI), rhArchMat);
    rhArch.position.set(ROADHOUSE_RAMP_ENTRY_POS.x, 0.14, ROADHOUSE_RAMP_ENTRY_POS.z);
    rhArch.rotation.y = 0.58;
    this.tableGroup.add(rhArch);

    const rhSignTex = this.createCrispSignTexture('#280818', '#ff3d9a', '#ffffff', 'VELVET STAGE', undefined, 'velvet_deco');
    const rhSignMat = new THREE.MeshStandardMaterial({
      map: rhSignTex,
      emissiveMap: rhSignTex,
      emissive: 0xff5a92,
      emissiveIntensity: 0.58,
      transparent: true,
      roughness: 0.35,
    });
    const rhSign = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.44), rhSignMat);
    rhSign.position.set(ROADHOUSE_RAMP_ENTRY_POS.x, 1.08, ROADHOUSE_RAMP_ENTRY_POS.z + 0.04);
    rhSign.rotation.y = 0.58;
    this.tableGroup.add(rhSign);
    this.rampVisuals.set('roadhouse', { ...stageRampMat, archMat: rhArchMat, signMat: rhSignMat });

    // Overhead dark-iron cantilevered street-signal arm mounted cleanly on the right divider post (zero playfield/ramp clipping!)
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x1a1e22, metalness: 0.65, roughness: 0.45 });
    const signalPoleX = TABLE_BOUNDS.shooterDividerX;
    const signalPoleZ = -3.45;
    const signalPole = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.088, 4.25, 10), cableMat);
    signalPole.position.set(signalPoleX, 2.125, signalPoleZ);
    this.tableGroup.add(signalPole);

    const boomStart = new THREE.Vector3(signalPoleX, 4.15, signalPoleZ);
    const boomEnd = new THREE.Vector3(STOPLIGHT_POS.x - 0.35, 4.15, STOPLIGHT_POS.z);
    const boomVec = new THREE.Vector3().subVectors(boomEnd, boomStart);
    const boomLen = boomVec.length();
    const cableBar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, boomLen, 8), cableMat);
    cableBar.position.copy(boomStart).addScaledVector(boomVec, 0.5);
    cableBar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), boomVec.clone().normalize());
    this.tableGroup.add(cableBar);

    this.stoplightPivot.position.set(STOPLIGHT_POS.x, 4.15, STOPLIGHT_POS.z);
    this.tableGroup.add(this.stoplightPivot);
  }

  private buildRampMesh(
    points: Array<{ x: number; y: number; z: number }>,
    railColor: number,
    railEmissive: number,
    floorColor: number,
    floorOpacity: number
  ): { railMat: THREE.MeshStandardMaterial; floorMat: THREE.MeshStandardMaterial } {
    const curvePts = points.map((p) => new THREE.Vector3(p.x, p.y, p.z));
    const curve = new THREE.CatmullRomCurve3(curvePts);

    const railMat = new THREE.MeshStandardMaterial({
      color: railColor,
      emissive: railEmissive,
      emissiveIntensity: 0.22,
      metalness: 0.44,
      roughness: 0.54,
      envMapIntensity: 0.35,
    });

    const railPtsCount = points.length > 9 ? 64 : 36;
    const tubeSegs = points.length > 9 ? 76 : 44;
    for (const offset of [-0.42, 0.42]) {
      const offsetPts = curve.getPoints(railPtsCount).map((pt, idx, all) => {
        const next = all[Math.min(all.length - 1, idx + 1)];
        const tan = new THREE.Vector3().subVectors(next, pt).normalize();
        const side = new THREE.Vector3(-tan.z, 0, tan.x).multiplyScalar(offset);
        return pt.clone().add(side).add(new THREE.Vector3(0, 0.14, 0));
      });
      const railCurve = new THREE.CatmullRomCurve3(offsetPts);
      const railMesh = new THREE.Mesh(new THREE.TubeGeometry(railCurve, tubeSegs, 0.064, 10, false), railMat);
      this.tableGroup.add(railMesh);
    }

    // Physical metal support stanchions anchoring the elevated ramp cleanly to the playfield
    const postMat = new THREE.MeshStandardMaterial({
      color: 0xa4aeb8,
      metalness: 0.42,
      roughness: 0.58,
      envMapIntensity: 0.32,
    });
    const postTs = points.length <= 5 ? [0.24, 0.78] : [0.18, 0.42, 0.66];
    for (const t of postTs) {
      const pt = curve.getPoint(t);
      const inStudy = pt.x < -7.2 && pt.z < -7.1 && pt.z > -11.5;
      const inLowerPlay = pt.z > -0.2;
      if (pt.y > 0.35 && !inStudy && !inLowerPlay) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.066, pt.y + 0.08, 10), postMat);
        post.position.set(pt.x, (pt.y + 0.08) * 0.5, pt.z);
        this.tableGroup.add(post);
      }
    }

    const rampFloorGeo = new THREE.TubeGeometry(curve, tubeSegs, 0.39, 6, false);
    rampFloorGeo.scale(1, 0.12, 1);
    const rampFloorMat = new THREE.MeshStandardMaterial({
      color: floorColor,
      emissive: railEmissive,
      emissiveIntensity: 0.14,
      transparent: true,
      opacity: floorOpacity,
      roughness: 0.58,
      metalness: 0.18,
      envMapIntensity: 0.25,
    });
    const rampFloor = new THREE.Mesh(rampFloorGeo, rampFloorMat);
    rampFloor.position.y = 0.08;
    this.tableGroup.add(rampFloor);
    return { railMat, floorMat: rampFloorMat };
  }

  private buildValleyMist(): void {
    // Soft translucent Pacific Northwest valley mist drifting across the sawmill & ridge
    const mistCanvas = document.createElement('canvas');
    mistCanvas.width = 128;
    mistCanvas.height = 64;
    const ctx = mistCanvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(64, 32, 6, 64, 32, 60);
      grad.addColorStop(0, 'rgba(190, 212, 224, 0.34)');
      grad.addColorStop(0.55, 'rgba(160, 188, 204, 0.14)');
      grad.addColorStop(1, 'rgba(140, 170, 190, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 64);
    }
    const mistTex = new THREE.CanvasTexture(mistCanvas);
    const mistMat = new THREE.MeshBasicMaterial({
      map: mistTex,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const configs = [
      { x: -4.2, y: 1.6, z: -12.2, w: 6.4, h: 2.2, speed: 0.25, phase: 0.0 },
      { x: 0.5, y: 2.0, z: -13.1, w: 7.8, h: 2.6, speed: 0.18, phase: 2.1 },
      { x: 4.4, y: 1.8, z: -12.1, w: 6.2, h: 2.1, speed: 0.22, phase: 4.3 },
    ];
    for (const c of configs) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(c.w, c.h), mistMat);
      mesh.position.set(c.x, c.y, c.z);
      this.tableGroup.add(mesh);
      this.mistPlanes.push({ mesh, baseX: c.x, speed: c.speed, phase: c.phase });
    }
  }

  private buildRailroadAndProps(): void {
    // Feature #6: 3D Railroad Track siding on the top-right grounds behind the diner
    const ballastMat = new THREE.MeshStandardMaterial({ color: 0x48443e, roughness: 0.94, metalness: 0.02 });
    const tieMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.85, metalness: 0.05 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x9aa4ad, roughness: 0.32, metalness: 0.85 });

    const trackZ = -11.6;
    const trackStartX = 8.0;
    const trackEndX = 12.2;
    const trackCenterX = (trackStartX + trackEndX) * 0.5;
    const trackLen = trackEndX - trackStartX;

    const ballast = new THREE.Mesh(new THREE.BoxGeometry(trackLen + 0.5, 0.08, 1.7), ballastMat);
    ballast.position.set(trackCenterX, -0.26, trackZ);
    ballast.receiveShadow = true;
    this.tableGroup.add(ballast);

    for (let x = trackStartX; x <= trackEndX; x += 0.55) {
      const tie = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 1.15), tieMat);
      tie.position.set(x, -0.20, trackZ);
      tie.receiveShadow = true;
      this.tableGroup.add(tie);
    }
    for (const rz of [trackZ - 0.36, trackZ + 0.36]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(trackLen + 0.3, 0.09, 0.07), railMat);
      rail.position.set(trackCenterX, -0.14, rz);
      this.tableGroup.add(rail);
    }

    // Feature #9: Golden Pearl Treasure inside the Red Curtain Lodge (visible during Multiball)
    this.goldenPearlOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 22, 22),
      new THREE.MeshPhysicalMaterial({
        color: 0xffe484,
        emissive: 0xffb830,
        emissiveIntensity: 0.72,
        metalness: 1.0,
        roughness: 0.04,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        envMapIntensity: 2.35,
      })
    );
    this.goldenPearlOrb.position.set(0, 0.52, 0);
    this.goldenPearlGroup.add(this.goldenPearlOrb);

    const pearlRing = new THREE.Mesh(
      new THREE.RingGeometry(0.58, 0.78, 28),
      new THREE.MeshBasicMaterial({ color: 0xffd768, transparent: true, opacity: 0.82, side: THREE.DoubleSide })
    );
    pearlRing.rotation.x = -Math.PI / 2;
    pearlRing.position.set(0, 0.035, 0);
    this.goldenPearlGroup.add(pearlRing);

    this.goldenPearlGroup.position.set(GOLDEN_PEARL_POS.x, 0, GOLDEN_PEARL_POS.z);
    this.goldenPearlGroup.visible = false;
    this.tableGroup.add(this.goldenPearlGroup);

    // Spinning Ceiling Fan ball-save zone ring at the far-left outlane/drain
    this.ceilingFanRingMat = new THREE.MeshBasicMaterial({
      color: 0x52e0b4,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
    const fanRing = new THREE.Mesh(
      new THREE.RingGeometry(CEILING_FAN_POS.radius * 0.72, CEILING_FAN_POS.radius * 0.94, 24),
      this.ceilingFanRingMat
    );
    fanRing.rotation.x = -Math.PI / 2;
    fanRing.position.set(CEILING_FAN_POS.x, 0.028, CEILING_FAN_POS.z);
    this.tableGroup.add(fanRing);

    // Subtle gold-emerald markers beside the Extra Ball targets
    for (const pos of [TRACKER_POS, WHISPERER_POS]) {
      const marker = new THREE.Mesh(
        new THREE.RingGeometry(0.28, 0.42, 16),
        new THREE.MeshBasicMaterial({ color: 0xffd95c, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
      );
      marker.rotation.x = -Math.PI / 2;
      marker.position.set(pos.x, 0.03, pos.z);
      this.tableGroup.add(marker);
    }

    // Visual Playfield Shot Indicator Chevrons (guide players toward lit combo ramps & high-value shots)
    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(0, 0.55);
    arrowShape.lineTo(0.42, -0.35);
    arrowShape.lineTo(0, -0.12);
    arrowShape.lineTo(-0.42, -0.35);
    arrowShape.closePath();
    const arrowGeo = new THREE.ShapeGeometry(arrowShape);

    const arrowSpecs: Array<{
      x: number;
      z: number;
      rotY: number;
      color: number;
      kind: 'sheriff' | 'timberline' | 'roadhouse' | 'portal' | 'meals' | 'slot' | 'railcar' | 'pearl' | 'diner_door' | 'study';
    }> = [
      { x: RAMP_ENTRY_POS.x + 0.1, z: RAMP_ENTRY_POS.z + 1.55, rotY: 0.08, color: 0x7ed4e8, kind: 'sheriff' },
      { x: TIMBERLINE_RAMP_ENTRY_POS.x - 0.15, z: TIMBERLINE_RAMP_ENTRY_POS.z + 1.55, rotY: -0.32, color: 0xf4b856, kind: 'timberline' },
      { x: ROADHOUSE_RAMP_ENTRY_POS.x + 0.55, z: ROADHOUSE_RAMP_ENTRY_POS.z + 1.25, rotY: 0.52, color: 0xff58a4, kind: 'roadhouse' },
      { x: PORTAL_POS.x, z: PORTAL_POS.z + 1.25, rotY: 0, color: 0x6cd6ff, kind: 'portal' },
      { x: MEALS_EDGE_POS.x - 0.95, z: MEALS_EDGE_POS.z + 0.12, rotY: -1.45, color: 0x52e0b4, kind: 'meals' },
      { x: SLOT_LANE_ENTRY_POS.x + 1.15, z: SLOT_LANE_ENTRY_POS.z, rotY: 1.57, color: 0xffcf56, kind: 'slot' },
      { x: DINER_DOOR_POS.x - 1.35, z: DINER_DOOR_POS.z, rotY: -1.57, color: 0x52e0b4, kind: 'diner_door' },
      { x: BOOKSHELF_POS.x + 1.25, z: BOOKSHELF_POS.z + 0.95, rotY: 1.57, color: 0xffbe54, kind: 'study' },
      { x: RAILCAR_TARGET_POS.x, z: RAILCAR_TARGET_POS.z + 0.88, rotY: 0, color: 0xf06452, kind: 'railcar' },
      { x: GOLDEN_PEARL_POS.x, z: GOLDEN_PEARL_POS.z + 1.15, rotY: 0, color: 0xffe066, kind: 'pearl' },
    ];

    for (const sp of arrowSpecs) {
      const mat = new THREE.MeshBasicMaterial({
        color: sp.color,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(arrowGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = sp.rotY;
      mesh.position.set(sp.x, 0.032, sp.z);
      this.tableGroup.add(mesh);
      this.shotArrows.push({ mesh, mat, kind: sp.kind });
    }

    // Pop-Up Lodge Furniture floor-hatch containers (Chair, Floor Lamp, Marble Statue)
    for (const lf of this.physics.lodgeFurniture) {
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xd93850,
        transparent: true,
        opacity: 0.12,
        side: THREE.DoubleSide,
      });
      const hatchRing = new THREE.Mesh(new THREE.RingGeometry(lf.radius * 0.72, lf.radius * 1.05, 20), ringMat);
      hatchRing.rotation.x = -Math.PI / 2;
      hatchRing.position.set(lf.x, 0.024, lf.z);
      this.tableGroup.add(hatchRing);

      const group = new THREE.Group();
      group.position.set(lf.x, -1.2, lf.z);
      group.visible = false;
      this.tableGroup.add(group);
      this.lodgeFurnitureGroups.set(lf.id, { group, ringMat });
    }

    // Special Clue-Chain Props containers (Cedar Log, Secret Diary, Glazed Donut)
    const clueSpecs = [
      { id: 'cedar_log', x: CEDAR_LOG_POS.x, z: CEDAR_LOG_POS.z, color: 0x86c468 },
      { id: 'diary', x: DIARY_POS.x, z: DIARY_POS.z, color: 0xf0b254 },
      { id: 'donut', x: DONUT_POS.x + 0.85, z: DONUT_POS.z, color: 0xe68d5c },
    ];
    for (const cs of clueSpecs) {
      const ringMat = new THREE.MeshBasicMaterial({
        color: cs.color,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.50, 20), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(cs.x, 0.028, cs.z);
      this.tableGroup.add(ring);

      const group = new THREE.Group();
      group.position.set(cs.x, 0.04, cs.z);
      this.tableGroup.add(group);
      this.cluePropGroups.set(cs.id, { group, ringMat });
    }

    // Round Analog Town Clock integrated into the backglass like a foreground clock tower billboard (2:37 & 3:17 open portals!)
    const clockTowerGroup = new THREE.Group();
    clockTowerGroup.position.set(0, 4.35, -16.82);

    const towerWoodMat = new THREE.MeshStandardMaterial({
      color: 0x382418,
      roughness: 0.72,
      metalness: 0.12,
    });
    const towerTrimMat = new THREE.MeshStandardMaterial({
      color: 0x5c3c24,
      roughness: 0.58,
      metalness: 0.18,
    });
    const towerBrassMat = new THREE.MeshStandardMaterial({
      color: 0xdca84c,
      roughness: 0.28,
      metalness: 0.82,
    });

    // Clock tower billboard body + side pilasters + cornice + pitched gable roof
    const towerBody = new THREE.Mesh(new THREE.BoxGeometry(2.68, 2.85, 0.34), towerWoodMat);
    clockTowerGroup.add(towerBody);

    for (const sx of [-1.26, 1.26]) {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.95, 0.42), towerTrimMat);
      pilaster.position.set(sx, 0, 0.02);
      clockTowerGroup.add(pilaster);
    }

    const baseLedge = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.22, 0.48), towerTrimMat);
    baseLedge.position.set(0, -1.46, 0.04);
    clockTowerGroup.add(baseLedge);

    const topCornice = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.20, 0.48), towerTrimMat);
    topCornice.position.set(0, 1.44, 0.04);
    clockTowerGroup.add(topCornice);

    // Pitched clock-tower gable pediment & brass finial
    const roofLeft = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.16, 0.54), towerWoodMat);
    roofLeft.position.set(-0.72, 1.88, 0.04);
    roofLeft.rotation.z = 0.44;
    clockTowerGroup.add(roofLeft);

    const roofRight = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.16, 0.54), towerWoodMat);
    roofRight.position.set(0.72, 1.88, 0.04);
    roofRight.rotation.z = -0.44;
    clockTowerGroup.add(roofRight);

    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.55, 8), towerBrassMat);
    finial.position.set(0, 2.48, 0.04);
    clockTowerGroup.add(finial);

    // Ornate circular brass clock bezel framing the round analog face
    const bezelRim = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.095, 12, 40), towerBrassMat);
    bezelRim.position.set(0, 0.02, 0.20);
    clockTowerGroup.add(bezelRim);

    const clockCanvas = document.createElement('canvas');
    clockCanvas.width = 512;
    clockCanvas.height = 512;
    this.clockCanvas = clockCanvas;
    this.clockTex = new THREE.CanvasTexture(clockCanvas);
    this.clockTex.colorSpace = THREE.SRGBColorSpace;
    this.clockTex.anisotropy = 4;
    this.clockMat = new THREE.MeshStandardMaterial({
      map: this.clockTex,
      emissiveMap: this.clockTex,
      emissive: 0xffe8b6,
      emissiveIntensity: 0.72,
      roughness: 0.30,
    });

    const clockFace = new THREE.Mesh(new THREE.CircleGeometry(1.08, 40), this.clockMat);
    clockFace.position.set(0, 0.02, 0.205);
    clockTowerGroup.add(clockFace);

    // 3D Animated Hour Hand, Minute Hand, and Brass Center Boss
    const handMat = new THREE.MeshStandardMaterial({
      color: 0x16100c,
      roughness: 0.35,
      metalness: 0.65,
    });
    this.clockHourHand = new THREE.Group();
    this.clockHourHand.position.set(0, 0.02, 0.235);
    const hourBlade = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.58, 0.03), handMat);
    hourBlade.position.y = 0.24;
    this.clockHourHand.add(hourBlade);
    clockTowerGroup.add(this.clockHourHand);

    this.clockMinuteHand = new THREE.Group();
    this.clockMinuteHand.position.set(0, 0.02, 0.255);
    const minBlade = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.84, 0.028), handMat);
    minBlade.position.y = 0.36;
    this.clockMinuteHand.add(minBlade);
    clockTowerGroup.add(this.clockMinuteHand);

    const centerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.06, 16), towerBrassMat);
    centerCap.rotation.x = Math.PI / 2;
    centerCap.position.set(0, 0.02, 0.265);
    clockTowerGroup.add(centerCap);

    this.tableGroup.add(clockTowerGroup);
    this.redrawClockFace(145, false);
  }

  private redrawClockFace(minutes: number, portalActive: boolean): void {
    if (!this.clockCanvas || !this.clockTex) return;
    const ctx = this.clockCanvas.getContext('2d');
    if (!ctx) return;
    const cx = 256;
    const cy = 256;
    ctx.clearRect(0, 0, 512, 512);

    // Vintage illuminated town clock parchment dial (glows mystical cyan-gold on portal times 2:37 & 3:17)
    const grad = ctx.createRadialGradient(cx, cy, 30, cx, cy, 248);
    if (portalActive) {
      grad.addColorStop(0, '#eefcff');
      grad.addColorStop(0.68, '#a6ecff');
      grad.addColorStop(1, '#2f7fa0');
    } else {
      grad.addColorStop(0, '#fff9e6');
      grad.addColorStop(0.72, '#f2dfb4');
      grad.addColorStop(1, '#c49f5e');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 250, 0, Math.PI * 2);
    ctx.fill();

    // Outer & inner railway minute track rings
    ctx.strokeStyle = portalActive ? '#0f384a' : '#2c1c10';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, 236, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 212, 0, Math.PI * 2);
    ctx.stroke();

    // 60 minute ticks + 12 bold hour ticks
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
      const isHour = i % 5 === 0;
      const r0 = isHour ? 204 : 216;
      const r1 = 234;
      ctx.strokeStyle = portalActive ? '#0a2e3e' : '#26170c';
      ctx.lineWidth = isHour ? 7 : 3;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.stroke();
    }

    // Classic Roman numerals around the dial
    const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    ctx.fillStyle = portalActive ? '#0b2c3c' : '#24140a';
    ctx.font = 'bold 40px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      const r = 168;
      ctx.fillText(numerals[i], cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }

    // Subtle town clock emblem caption
    ctx.fillStyle = portalActive ? '#0f4c68' : '#5e3b1c';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText(portalActive ? 'PORTAL OPEN' : 'TOWN CLOCK', cx, cy + 78);

    // Sync 3D analog hands immediately
    const hrs = (minutes / 60) % 12;
    const mins = minutes % 60;
    this.clockHourHand.rotation.z = -(hrs / 12) * Math.PI * 2;
    this.clockMinuteHand.rotation.z = -(mins / 60) * Math.PI * 2;
    this.clockTex.needsUpdate = true;
  }

  private buildItSpiritMist(): void {
    // Feature #5: Creeping dark mountain pass steam/mist for "IT"
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
      grad.addColorStop(0, 'rgba(18, 28, 32, 0.82)');
      grad.addColorStop(0.45, 'rgba(130, 158, 166, 0.46)');
      grad.addColorStop(0.75, 'rgba(92, 118, 128, 0.24)');
      grad.addColorStop(1, 'rgba(20, 32, 36, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
    }
    const tex = new THREE.CanvasTexture(c);
    const configs = [
      { x: -3.4, z: -7.2, w: 9.2, h: 7.0, speed: 0.55, phase: 0.0 },
      { x: 2.6, z: -5.8, w: 9.2, h: 7.0, speed: 0.48, phase: 1.7 },
      { x: -0.5, z: -2.6, w: 11.2, h: 7.8, speed: 0.62, phase: 3.1 },
      { x: 2.0, z: 0.8, w: 9.4, h: 6.8, speed: 0.5, phase: 4.5 },
      { x: -2.6, z: 1.6, w: 9.0, h: 6.6, speed: 0.58, phase: 5.2 },
    ];
    for (const cfg of configs) {
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(cfg.w, cfg.h), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(cfg.x, 1.55 + (cfg.phase % 0.7), cfg.z);
      this.itMistGroup.add(mesh);
      this.itMistPlanes.push({
        mesh,
        mat,
        baseX: cfg.x,
        baseZ: cfg.z,
        speed: cfg.speed,
        phase: cfg.phase,
      });
    }
    this.itMistGroup.visible = false;
    this.tableGroup.add(this.itMistGroup);
  }

  private buildLavenderSpaceSea(): void {
    // Feature #9: Outer Space Lavender Purple Neon Sea + Starfield + Rising Tower
    this.lavenderSpaceGroup.visible = false;
    this.scene.add(this.lavenderSpaceGroup);

    // Undulating Lavender Neon Sea plane stretching across the outer-space void beneath & around the table
    this.lavenderSeaGeo = new THREE.PlaneGeometry(110, 88, 32, 24);
    const pos = this.lavenderSeaGeo.attributes.position as THREE.BufferAttribute;
    this.lavenderSeaBaseZ = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      this.lavenderSeaBaseZ[i] = pos.getZ(i);
    }

    const seaMat = new THREE.MeshStandardMaterial({
      color: 0x5c22a8,
      emissive: 0x8642e6,
      emissiveIntensity: 0.62,
      roughness: 0.24,
      metalness: 0.45,
    });
    const seaMesh = new THREE.Mesh(this.lavenderSeaGeo, seaMat);
    seaMesh.rotation.x = -Math.PI / 2;
    seaMesh.position.set(0, -3.2, -16);
    this.lavenderSpaceGroup.add(seaMesh);

    // Neon lavender grid overlay on the sea for surreal outer-space shimmer
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0xe6beff,
      wireframe: true,
      transparent: true,
      opacity: 0.36,
    });
    const seaWire = new THREE.Mesh(this.lavenderSeaGeo, wireMat);
    seaWire.rotation.x = -Math.PI / 2;
    seaWire.position.set(0, -3.12, -16);
    this.lavenderSpaceGroup.add(seaWire);

    // Outer space starfield twinkling across the purple cosmic expanse
    const starCount = 420;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const side = Math.random() > 0.5 ? 1 : -1;
      starPositions[i * 3] = side * (9 + Math.random() * 32);
      starPositions[i * 3 + 1] = -1.5 + Math.random() * 14;
      starPositions[i * 3 + 2] = -24 + Math.random() * 38;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xfff0ff,
      size: 0.24,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.spaceStars = new THREE.Points(starGeo, starMat);
    this.lavenderSpaceGroup.add(this.spaceStars);

    // Surreal Tower rising prominently out of the Lavender Purple Neon Sea (clearly visible on the left flank!)
    this.lavenderTowerGroup.position.set(-13.8, -3.2, -5.8);
    this.lavenderSpaceGroup.add(this.lavenderTowerGroup);
  }

  private buildElectricArcsAndSparks(): void {
    // Subtle intermittent electrical wire spark between the two substation transformers
    const arcGeo = new THREE.BufferGeometry();
    arcGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12 * 3), 3));
    this.electricArcMat = new THREE.LineBasicMaterial({ color: 0xa8d8e8, transparent: true, opacity: 0.55 });
    this.electricArcLine = new THREE.Line(arcGeo, this.electricArcMat);
    this.tableGroup.add(this.electricArcLine);

    // Mirror-Ball Portal blue arc across the playfield (only appears when unlocked & triggered)
    const boltGeo = new THREE.BufferGeometry();
    boltGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3));
    this.mirrorBoltMat = new THREE.LineBasicMaterial({ color: 0x7ec8f0, transparent: true, opacity: 0 });
    this.mirrorBolt = new THREE.Line(boltGeo, this.mirrorBoltMat);
    this.tableGroup.add(this.mirrorBolt);

    // Warm tungsten spark particle pool
    const count = 80;
    const positions = new Float32Array(count * 3);
    this.sparkVelocities = new Float32Array(count * 3);
    this.sparkAges = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3 + 1] = -20;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xffd89c,
      size: 0.22,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sparkParticles = new THREE.Points(pGeo, pMat);
    this.tableGroup.add(this.sparkParticles);
  }

  private async loadHeroModels(): Promise<void> {
    const loader = new GLTFLoader();

    const loadNormalized = async (url: string, targetHeight: number): Promise<THREE.Group | null> => {
      try {
        const gltf = await loader.loadAsync(url);
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        box.getSize(size);
        const scale = size.y > 0.001 ? targetHeight / size.y : 1;
        root.scale.setScalar(scale);
        box.setFromObject(root);
        root.position.y -= box.min.y;
        this.enhanceRealisticMaterials(root);
        root.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });
        const holder = new THREE.Group();
        holder.add(root);
        return holder;
      } catch {
        return null;
      }
    };

    const [
      owl,
      pine,
      coffee,
      pie,
      cabin,
      ebox,
      timberlineLodge,
      sawmill,
      roadhouse,
      jukebox,
      waitressA,
      waitressB,
      girl1,
      girl2,
      girl3,
      guy1,
      suitObserver,
      railcar,
      slotMachine,
      lodgeChair,
      lodgeLamp,
      lodgeStatue,
      cedarLog,
      secretDiary,
      glazedDonut,
      lavenderTower,
      dinerBooth,
      livingRoom,
      ceilingFan,
      curtainStage,
      roadhouseBooth,
      welcomeSign,
      percolator,
      whiteHorse,
      footballProp,
      borderPost,
      dinerDoor,
      lockerProp,
      sawbladeProp,
      deskBell,
      tornLetter,
      rotatingBookshelf,
      timberStudyDesk,
      vintageCar,
      angelGuardian,
      tallManStage,
      stageSingerVelvet,
      totemPole,
      stoplightModel,
      lighterProp,
      targetOwlLowPoly,
      clueMagnifierLowPoly,
      clueKeyLowPoly,
      clueJournalLowPoly,
      clueLanternLowPoly,
      clueFeatherLowPoly,
      vintagePhoneDesk,
      vintagePhoneWall,
    ] = await Promise.all([
      loadNormalized('assets/models/spectral_owl.glb', 2.85),
      loadNormalized('assets/models/pine_tree.glb', 2.85),
      loadNormalized('assets/models/coffee_cup.glb', 1.05),
      loadNormalized('assets/models/pie_slice.glb', 1.08),
      loadNormalized('assets/models/sheriff_cabin.glb', 1.85),
      loadNormalized('assets/models/electrical_box.glb', 1.45),
      loadNormalized('assets/models/timberline_lodge.glb', 3.65),
      loadNormalized('assets/models/sawmill.glb', 3.45),
      loadNormalized('assets/models/roadhouse.glb', 2.65),
      loadNormalized('assets/models/jukebox.glb', 2.52),
      loadNormalized('assets/models/waitress_a.glb', 2.05),
      loadNormalized('assets/models/waitress_b.glb', 2.05),
      loadNormalized('assets/models/student_girl_1.glb', 1.95),
      loadNormalized('assets/models/student_girl_2.glb', 1.95),
      loadNormalized('assets/models/student_girl_3.glb', 1.95),
      loadNormalized('assets/models/student_guy_1.glb', 2.1),
      loadNormalized('assets/models/suit_observer.glb', 2.25),
      loadNormalized('assets/models/railcar.glb', 1.75),
      loadNormalized('assets/models/slot_machine.glb', 1.68),
      loadNormalized('assets/models/lodge_chair.glb', 0.72),
      loadNormalized('assets/models/lodge_lamp.glb', 0.92),
      loadNormalized('assets/models/lodge_statue.glb', 0.84),
      loadNormalized('assets/models/cedar_log.glb', 0.44),
      loadNormalized('assets/models/secret_diary.glb', 0.38),
      loadNormalized('assets/models/glazed_donut.glb', 0.36),
      loadNormalized('assets/models/lavender_tower.glb', 12.5),
      loadNormalized('assets/models/diner_booth.glb', 1.95),
      loadNormalized('assets/models/living_room_scene.glb', 2.10),
      loadNormalized('assets/models/ceiling_fan.glb', 0.42),
      loadNormalized('assets/models/curtain_stage.glb', 3.0),
      loadNormalized('assets/models/roadhouse_booth.glb', 1.55),
      loadNormalized('assets/models/welcome_sign.glb', 0.98),
      loadNormalized('assets/models/percolator.glb', 1.24),
      loadNormalized('assets/models/white_horse.glb', 2.65),
      loadNormalized('assets/models/football_prop.glb', 1.15),
      loadNormalized('assets/models/border_post.glb', 1.82),
      loadNormalized('assets/models/diner_door.glb', 2.45),
      loadNormalized('assets/models/locker_prop.glb', 0.92),
      loadNormalized('assets/models/sawblade_prop.glb', 1.68),
      loadNormalized('assets/models/desk_bell.glb', 0.56),
      loadNormalized('assets/models/torn_letter.glb', 0.62),
      loadNormalized('assets/models/rotating_bookshelf.glb', 2.15),
      loadNormalized('assets/models/timber_study_desk.glb', 1.25),
      loadNormalized('assets/models/vintage_car.glb', 1.28),
      loadNormalized('assets/models/angel_guardian.glb', 2.35),
      loadNormalized('assets/models/tall_man_stage.glb', 2.85),
      loadNormalized('assets/models/stage_singer_velvet.glb', 2.10),
      loadNormalized('assets/models/totem_pole.glb', 5.45),
      loadNormalized('assets/models/stoplight.glb', 1.55),
      loadNormalized('assets/models/lighter_prop.glb', 0.92),
      loadNormalized('assets/models/target_owl_lowpoly.glb', 0.88),
      loadNormalized('assets/models/clue_magnifier_lowpoly.glb', 0.82),
      loadNormalized('assets/models/clue_key_lowpoly.glb', 0.82),
      loadNormalized('assets/models/clue_journal_lowpoly.glb', 0.74),
      loadNormalized('assets/models/clue_lantern_lowpoly.glb', 0.82),
      loadNormalized('assets/models/clue_feather_lowpoly.glb', 0.86),
      loadNormalized('assets/models/vintage_phone_desk.glb', 0.48),
      loadNormalized('assets/models/vintage_phone_wall.glb', 0.56),
    ]);

    // Back-Left Rotating Bookshelf Secret Doorway -> Timber Study Cabin
    if (rotatingBookshelf) {
      this.bookshelfPivot.position.set(BOOKSHELF_POS.x, 0.02, BOOKSHELF_POS.z);
      this.bookshelfPivot.rotation.y = -Math.PI / 2;
      this.bookshelfPivot.add(rotatingBookshelf);
      this.tableGroup.add(this.bookshelfPivot);
    }

    // Secret Timber Study Cabin interior writing desk & banker's lamp
    if (timberStudyDesk) {
      timberStudyDesk.position.set(-9.55, 0.02, -11.05);
      timberStudyDesk.rotation.y = 0.0;
      this.tableGroup.add(timberStudyDesk);
    }

    // Retro Diner Swinging Doorway connecting Main Playfield -> Pinecrest Diner Side Playfield
    if (dinerDoor) {
      dinerDoor.position.set(DINER_DOOR_POS.x, 0.02, DINER_DOOR_POS.z);
      this.tableGroup.add(dinerDoor);
    }

    // Pinecrest Diner Booth tucked cleanly against the right diner wall with generous clearance from all targets & bumpers
    if (dinerBooth) {
      dinerBooth.scale.setScalar(0.60);
      dinerBooth.position.set(10.90, 0.02, -3.45);
      dinerBooth.rotation.y = -Math.PI / 2;
      this.tableGroup.add(dinerBooth);
    }

    // Left-Side Realistic Living Room enclosed inside a furnished White House interior cutaway!
    if (livingRoom) {
      livingRoom.position.set(-9.50, 0.04, 1.05);
      livingRoom.rotation.y = Math.PI;
      this.tableGroup.add(livingRoom);
    }

    // White House Interior Enclosure around the front-left home scene (back, outer-left, right/playfield walls + low front trim)
    const whiteHouseGroup = new THREE.Group();
    whiteHouseGroup.position.set(-9.50, 0.02, 1.05);

    const whiteWallMat = new THREE.MeshStandardMaterial({
      color: 0xf4f1ea,
      roughness: 0.72,
      metalness: 0.02,
    });
    const whiteTrimMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.55,
      metalness: 0.04,
    });
    const houseFloorMat = new THREE.MeshStandardMaterial({
      color: 0x7c5438,
      roughness: 0.68,
      metalness: 0.04,
    });
    const windowGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffefc8,
      emissive: 0xffd288,
      emissiveIntensity: 0.55,
      roughness: 0.25,
    });
    const curtainSheerMat = new THREE.MeshStandardMaterial({
      color: 0xfbf8f2,
      roughness: 0.85,
      transparent: true,
      opacity: 0.86,
    });

    const hw = 3.15; // house width (x: -1.575..+1.575 -> world -11.08..-7.92)
    const hd = 2.85; // house depth (z: -1.425..+1.425 -> world -0.37..+2.47)
    const hh = 2.25; // wall height
    const wt = 0.14; // wall thickness

    // Warm hardwood floor slab + woven cream parlor rug
    const floorBase = new THREE.Mesh(new THREE.BoxGeometry(hw, 0.05, hd), houseFloorMat);
    floorBase.position.set(0, 0.015, 0);
    floorBase.receiveShadow = true;
    whiteHouseGroup.add(floorBase);

    // Back white interior wall
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, wt), whiteWallMat);
    backWall.position.set(0, hh * 0.5, -hd * 0.5);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    whiteHouseGroup.add(backWall);

    // Outer-left white interior wall
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wt, hh, hd), whiteWallMat);
    leftWall.position.set(-hw * 0.5, hh * 0.5, 0);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    whiteHouseGroup.add(leftWall);

    // Inner-right (playfield-side) white interior wall
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(wt, hh, hd), whiteWallMat);
    rightWall.position.set(hw * 0.5, hh * 0.5, 0);
    rightWall.castShadow = true;
    rightWall.receiveShadow = true;
    whiteHouseGroup.add(rightWall);

    // Short front-left & front-right white return framing walls (cutaway opening faces camera so interior stays visible!)
    for (const sx of [-1, 1]) {
      const returnWall = new THREE.Mesh(new THREE.BoxGeometry(0.52, hh, wt), whiteWallMat);
      returnWall.position.set(sx * (hw * 0.5 - 0.26), hh * 0.5, hd * 0.5);
      returnWall.castShadow = true;
      returnWall.receiveShadow = true;
      whiteHouseGroup.add(returnWall);
    }

    // White crown molding & baseboard trim along back, left, and right walls
    for (const ty of [0.10, hh - 0.08]) {
      const backTrim = new THREE.Mesh(new THREE.BoxGeometry(hw + 0.06, 0.14, wt + 0.06), whiteTrimMat);
      backTrim.position.set(0, ty, -hd * 0.5);
      whiteHouseGroup.add(backTrim);
      for (const sx of [-1, 1]) {
        const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(wt + 0.06, 0.14, hd + 0.06), whiteTrimMat);
        sideTrim.position.set(sx * hw * 0.5, ty, 0);
        whiteHouseGroup.add(sideTrim);
      }
    }

    // Subtle white exterior clapboard roof fascia strip across top of the back & side walls
    const backFascia = new THREE.Mesh(new THREE.BoxGeometry(hw + 0.22, 0.18, 0.26), whiteTrimMat);
    backFascia.position.set(0, hh + 0.08, -hd * 0.5);
    whiteHouseGroup.add(backFascia);

    // Warm backlit multi-pane colonial window with sheer white curtains on the back wall
    const winPane = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.96, 0.05), windowGlowMat);
    winPane.position.set(0, 1.28, -hd * 0.5 + 0.08);
    whiteHouseGroup.add(winPane);
    const winMullionV = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.98, 0.08), whiteTrimMat);
    winMullionV.position.set(0, 1.28, -hd * 0.5 + 0.09);
    whiteHouseGroup.add(winMullionV);
    const winMullionH = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.05, 0.08), whiteTrimMat);
    winMullionH.position.set(0, 1.28, -hd * 0.5 + 0.09);
    whiteHouseGroup.add(winMullionH);
    const winSill = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.07, 0.16), whiteTrimMat);
    winSill.position.set(0, 0.78, -hd * 0.5 + 0.11);
    whiteHouseGroup.add(winSill);
    for (const sx of [-0.56, 0.56]) {
      const drape = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.18, 0.08), curtainSheerMat);
      drape.position.set(sx, 1.24, -hd * 0.5 + 0.12);
      whiteHouseGroup.add(drape);
    }

    // Framed portrait of the porcelain white horse on the outer-left white interior wall
    const frameOuter = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.88, 0.68),
      new THREE.MeshStandardMaterial({ color: 0x8a6432, roughness: 0.38, metalness: 0.52 })
    );
    frameOuter.position.set(-hw * 0.5 + 0.09, 1.32, 0.12);
    whiteHouseGroup.add(frameOuter);

    const horsePaintingTex = new THREE.TextureLoader().load('assets/textures/white_horse_painting.jpg');
    horsePaintingTex.colorSpace = THREE.SRGBColorSpace;
    horsePaintingTex.anisotropy = 4;
    const frameArt = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.74),
      new THREE.MeshStandardMaterial({
        map: horsePaintingTex,
        emissiveMap: horsePaintingTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.24,
        roughness: 0.62,
        metalness: 0.04,
      })
    );
    frameArt.rotation.y = Math.PI / 2;
    frameArt.position.set(-hw * 0.5 + 0.126, 1.32, 0.12);
    whiteHouseGroup.add(frameArt);

    this.tableGroup.add(whiteHouseGroup);

    // 777 Slot Machine inside the dedicated Left Secret Slot Alcove
    if (slotMachine) {
      this.slotMachineGroup.add(slotMachine);
      const rc = document.createElement('canvas');
      rc.width = 128;
      rc.height = 512;
      const rctx = rc.getContext('2d');
      if (rctx) {
        rctx.fillStyle = '#f8f2e4';
        rctx.fillRect(0, 0, 128, 512);
        const symbols = [
          { txt: '7', col: '#d41c2c' },
          { txt: 'PIE', col: '#8c3b1c' },
          { txt: 'OWL', col: '#4a306d' },
          { txt: 'KEY', col: '#b8861e' },
        ];
        symbols.forEach((sym, i) => {
          const y0 = i * 128;
          rctx.strokeStyle = '#c8b89a';
          rctx.lineWidth = 4;
          rctx.strokeRect(4, y0 + 4, 120, 120);
          rctx.fillStyle = sym.col;
          rctx.font = sym.txt === '7' ? 'bold 88px Georgia, serif' : 'bold 38px monospace';
          rctx.textAlign = 'center';
          rctx.textBaseline = 'middle';
          rctx.fillText(sym.txt, 64, y0 + 68);
        });
      }
      const reelTex = new THREE.CanvasTexture(rc);
      reelTex.colorSpace = THREE.SRGBColorSpace;
      reelTex.wrapS = THREE.RepeatWrapping;
      reelTex.wrapT = THREE.RepeatWrapping;
      const reelMat = new THREE.MeshStandardMaterial({
        map: reelTex,
        emissiveMap: reelTex,
        emissive: 0xffe4b8,
        emissiveIntensity: 0.35,
        roughness: 0.25,
      });
      const reelGeo = new THREE.CylinderGeometry(0.135, 0.135, 0.165, 20);
      for (let i = 0; i < 3; i++) {
        const drum = new THREE.Mesh(reelGeo, reelMat);
        drum.rotation.z = Math.PI / 2;
        drum.position.set(-0.18 + i * 0.18, 1.16, 0.25);
        this.slotMachineGroup.add(drum);
        this.slotReels.push(drum);
      }
      this.slotMachineGroup.position.set(SLOT_MACHINE_POS.x - 0.55, 0.02, SLOT_MACHINE_POS.z);
      this.slotMachineGroup.rotation.y = Math.PI / 2;
      this.tableGroup.add(this.slotMachineGroup);
    }

    // THEMATIC STORYLINE PROPS FOR EVERY TARGET ON THE BOARD!
    // 1. "Cedar Ridge" Town Welcome Sign (compact height so it sits cleanly below the silver Sheriff ramp!)
    if (welcomeSign) {
      welcomeSign.position.set(WELCOME_SIGN_POS.x - 0.32, 0.02, WELCOME_SIGN_POS.z - 0.15);
      welcomeSign.rotation.y = 0.36;
      const signCanvas = document.createElement('canvas');
      signCanvas.width = 256;
      signCanvas.height = 128;
      const sctx = signCanvas.getContext('2d');
      if (sctx) {
        sctx.fillStyle = '#183825';
        sctx.fillRect(0, 0, 256, 128);
        sctx.strokeStyle = '#d9b36c';
        sctx.lineWidth = 6;
        sctx.strokeRect(5, 5, 246, 118);
        sctx.fillStyle = '#f8ecd4';
        sctx.font = 'bold 22px Georgia, serif';
        sctx.textAlign = 'center';
        sctx.fillText('WELCOME TO', 128, 38);
        sctx.fillStyle = '#ffd97d';
        sctx.font = 'bold 28px "Trebuchet MS", Arial, sans-serif';
        sctx.fillText('CEDAR RIDGE', 128, 78);
        sctx.fillStyle = '#d9e8dc';
        sctx.font = 'bold 16px monospace';
        sctx.fillText('POP. 5,120', 128, 108);
      }
      const signTex = new THREE.CanvasTexture(signCanvas);
      signTex.colorSpace = THREE.SRGBColorSpace;
      const placard = new THREE.Mesh(
        new THREE.PlaneGeometry(0.86, 0.42),
        new THREE.MeshStandardMaterial({ map: signTex, emissiveMap: signTex, emissive: 0xfff0d0, emissiveIntensity: 0.28, roughness: 0.45 })
      );
      placard.position.set(0, 0.52, 0.07);
      welcomeSign.add(placard);
      this.tableGroup.add(welcomeSign);
    }

    // 2. Vintage Chrome Coffee Percolator (cleanly behind the lower-right BREW target, zero overlap with booth or targets)
    if (percolator) {
      percolator.scale.multiplyScalar(0.80);
      percolator.position.set(PERCOLATOR_POS.x + 0.68, 0.02, PERCOLATOR_POS.z);
      percolator.rotation.y = -Math.PI / 2;
      this.tableGroup.add(percolator);
    }

    // 3. Ethereal White Horse standing higher & further back in the mist behind the right-side railroad car
    if (whiteHorse) {
      whiteHorse.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          const std = m as THREE.MeshStandardMaterial;
          if (!std || !std.isMeshStandardMaterial) continue;
          const mName = (std.name || '').toLowerCase();
          if (mName.includes('eye')) {
            std.color.setHex(0x11151d);
            std.roughness = 0.12;
            std.metalness = 0.05;
          } else if (mName.includes('hoof')) {
            std.color.setHex(0xebe6de);
            std.emissive.setHex(0x4a4640);
            std.emissiveIntensity = 0.16;
            std.roughness = 0.34;
          } else if (mName.includes('mane')) {
            std.color.setHex(0xf8faff);
            std.emissive.setHex(0xdde6f5);
            std.emissiveIntensity = 0.26;
            std.roughness = 0.28;
            std.metalness = 0.0;
            std.envMapIntensity = 0.7;
          } else {
            // Pure glazed porcelain white body
            std.color.setHex(0xffffff);
            std.emissive.setHex(0xe8effa);
            std.emissiveIntensity = 0.30;
            std.roughness = 0.22;
            std.metalness = 0.0;
            std.envMapIntensity = 0.8;
          }
        }
      });
      const horseMound = new THREE.Mesh(
        new THREE.CylinderGeometry(1.18, 1.52, 0.34, 16),
        new THREE.MeshStandardMaterial({ color: 0x3b4838, roughness: 0.92 })
      );
      horseMound.position.set(10.75, 0.17, -14.35);
      this.tableGroup.add(horseMound);

      whiteHorse.position.set(10.75, 0.32, -14.35);
      // 3/4 profile facing toward the table center so arched neck, head, ears, four legs & tail read clearly
      whiteHorse.rotation.y = 0.34;
      this.tableGroup.add(whiteHorse);
    }

    // 4. "Run for the Football" challenge prop in the back
    if (footballProp) {
      footballProp.position.set(FOOTBALL_POS.x + 0.12, 0.02, FOOTBALL_POS.z - 0.38);
      footballProp.rotation.y = -0.35;
      this.tableGroup.add(footballProp);
    }

    // 5. "Cross the Border" guard post by Cedar Ridge Lodge in the far back
    if (borderPost) {
      borderPost.position.set(BORDER_POS.x + 0.22, 0.02, BORDER_POS.z - 0.42);
      borderPost.rotation.y = -0.52;
      this.tableGroup.add(borderPost);
    }

    // 6. High School Steel Lockers flush on the inner left wall (4 tall steel doors with 3D louvered vents, handles, dials & number plates!)
    {
      const lockerBank = new THREE.Group();
      const steelBodyMat = new THREE.MeshStandardMaterial({
        color: 0x456e94,
        roughness: 0.42,
        metalness: 0.52,
      });
      const doorMat = new THREE.MeshStandardMaterial({
        color: 0x5c8db8,
        emissive: 0x162b40,
        emissiveIntensity: 0.24,
        roughness: 0.36,
        metalness: 0.50,
      });
      const darkRecessMat = new THREE.MeshStandardMaterial({
        color: 0x162432,
        roughness: 0.65,
        metalness: 0.4,
      });
      const chromeMat = new THREE.MeshStandardMaterial({
        color: 0xe8f0f8,
        emissive: 0x405060,
        emissiveIntensity: 0.22,
        metalness: 0.88,
        roughness: 0.18,
      });

      const bankW = 2.24;
      const bankH = 1.68;
      const bankD = 0.34;

      // Main steel cabinet carcass
      const carcass = new THREE.Mesh(new THREE.BoxGeometry(bankW, bankH, bankD), steelBodyMat);
      carcass.position.y = bankH * 0.5 + 0.06;
      carcass.castShadow = true;
      lockerBank.add(carcass);

      // Dark kick-plate plinth at bottom
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(bankW + 0.02, 0.08, bankD + 0.02), darkRecessMat);
      plinth.position.y = 0.04;
      lockerBank.add(plinth);

      // Sloped metal locker top cap
      const topCap = new THREE.Mesh(new THREE.BoxGeometry(bankW + 0.04, 0.08, bankD + 0.06), steelBodyMat);
      topCap.position.set(0, bankH + 0.09, 0.01);
      topCap.rotation.x = 0.14;
      lockerBank.add(topCap);

      // 4 individual locker doors with 3D vents, number plates, combination dials, and chrome lift handles
      const lockerNums = ['14', '15', '16', '17'];
      const doorW = 0.50;
      const doorH = 1.54;
      for (let i = 0; i < 4; i++) {
        const dx = -0.825 + i * 0.55;
        const door = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.04), doorMat);
        door.position.set(dx, bankH * 0.5 + 0.06, bankD * 0.5 + 0.01);
        lockerBank.add(door);

        // Dark vertical seam divider
        const seam = new THREE.Mesh(new THREE.BoxGeometry(0.03, doorH + 0.04, 0.03), darkRecessMat);
        seam.position.set(dx + doorW * 0.5 + 0.015, bankH * 0.5 + 0.06, bankD * 0.5 + 0.015);
        if (i < 3) lockerBank.add(seam);

        // Bright number plate near top of door
        const nc = document.createElement('canvas');
        nc.width = 64;
        nc.height = 32;
        const nctx = nc.getContext('2d');
        if (nctx) {
          nctx.fillStyle = '#eef4fa';
          nctx.fillRect(0, 0, 64, 32);
          nctx.strokeStyle = '#182838';
          nctx.lineWidth = 4;
          nctx.strokeRect(2, 2, 60, 28);
          nctx.fillStyle = '#101c28';
          nctx.font = 'bold 22px monospace';
          nctx.textAlign = 'center';
          nctx.textBaseline = 'middle';
          nctx.fillText(lockerNums[i], 32, 17);
        }
        const nTex = new THREE.CanvasTexture(nc);
        nTex.colorSpace = THREE.SRGBColorSpace;
        const numPlate = new THREE.Mesh(
          new THREE.PlaneGeometry(0.18, 0.09),
          new THREE.MeshStandardMaterial({ map: nTex, emissiveMap: nTex, emissive: 0xd0e0f0, emissiveIntensity: 0.35 })
        );
        numPlate.position.set(dx, bankH - 0.05, bankD * 0.5 + 0.036);
        lockerBank.add(numPlate);

        // Top & bottom 3D louvered vent slats
        for (const vy of [1.42, 1.34, 1.26, 0.36, 0.28, 0.20]) {
          const vent = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.034, 0.025), darkRecessMat);
          vent.position.set(dx, vy, bankD * 0.5 + 0.032);
          lockerBank.add(vent);
        }

        // Recessed handle pocket + chrome lift latch + combination dial
        const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.24, 0.024), darkRecessMat);
        pocket.position.set(dx + 0.14, 0.90, bankD * 0.5 + 0.03);
        lockerBank.add(pocket);

        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.15, 0.055), chromeMat);
        handle.position.set(dx + 0.14, 0.86, bankD * 0.5 + 0.055);
        lockerBank.add(handle);

        const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 12), chromeMat);
        dial.rotation.x = Math.PI / 2;
        dial.position.set(dx + 0.14, 0.98, bankD * 0.5 + 0.045);
        lockerBank.add(dial);
      }

      // Attach locker bank into disappearing lockerBankGroup flush along inner left wall
      this.lockerBankGroup.add(lockerBank);
      this.lockerBankGroup.position.set(-7.08, 0.02, 2.85);
      this.lockerBankGroup.rotation.y = Math.PI / 2;
      this.tableGroup.add(this.lockerBankGroup);

      // Hidden Colonial "Home" House Door revealed when the Lockers disappear after 3 hits (TRAP!)
      const homeDoorFrameMat = new THREE.MeshStandardMaterial({
        color: 0xf0e8da,
        roughness: 0.62,
        metalness: 0.05,
      });
      const homeDoorWoodMat = new THREE.MeshStandardMaterial({
        map: this.pbrWoodMap,
        normalMap: this.pbrWoodNorm,
        color: 0x5c2418,
        roughness: 0.56,
        metalness: 0.08,
      });
      const homeBrassMat = new THREE.MeshStandardMaterial({
        color: 0xe6be54,
        metalness: 0.85,
        roughness: 0.24,
      });
      const homeGlowMat = new THREE.MeshStandardMaterial({
        color: 0xffd890,
        emissive: 0xffa838,
        emissiveIntensity: 1.15,
        roughness: 0.2,
      });
      const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.88, 0.16), homeDoorFrameMat);
      doorFrame.position.set(0, 0.94, 0);
      this.lockerHomeDoorGroup.add(doorFrame);

      const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.68, 0.18), homeDoorWoodMat);
      doorPanel.position.set(0, 0.86, 0.03);
      this.lockerHomeDoorGroup.add(doorPanel);

      // Warm glowing transom window above the house door
      const transom = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.24, 0.19), homeGlowMat);
      transom.position.set(0, 1.54, 0.035);
      this.lockerHomeDoorGroup.add(transom);

      // Brass doorknob
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 12), homeBrassMat);
      knob.position.set(0.38, 0.78, 0.16);
      this.lockerHomeDoorGroup.add(knob);

      // Small engraved "HOME" house plaque above door
      const homeSignTex = this.createPlaqueTexture('#2c140c', '#e6be54', '#fff2cc', 'HOME');
      const homeSign = new THREE.Mesh(
        new THREE.PlaneGeometry(0.74, 0.24),
        new THREE.MeshStandardMaterial({
          map: homeSignTex,
          emissiveMap: homeSignTex,
          emissive: 0xffc864,
          emissiveIntensity: 0.65,
        })
      );
      homeSign.position.set(0, 2.02, 0.09);
      this.lockerHomeDoorGroup.add(homeSign);

      this.lockerHomeDoorGroup.position.set(LOCKER_DOOR_POS.x - 0.24, 0.02, LOCKER_DOOR_POS.z);
      this.lockerHomeDoorGroup.rotation.y = Math.PI / 2;
      this.lockerHomeDoorGroup.visible = false;
      this.tableGroup.add(this.lockerHomeDoorGroup);
    }

    // 7. Bigger Alder Mill Circular Blade prop moved backward toward the back-left edge (animated periodic spin!)
    if (sawbladeProp) {
      this.sawbladePropGroup.add(sawbladeProp);
      this.sawbladePropGroup.position.set(-5.65, 0.05, -13.15);
      this.sawbladePropGroup.rotation.y = 0.58;
      this.tableGroup.add(this.sawbladePropGroup);
    }

    // 7b. Hanging Stoplight swaying over the center ramp area (hittable target!)
    if (stoplightModel) {
      // Hang downward from overhead cable pivot at y = 4.15
      stoplightModel.position.set(0, -1.68, 0);
      this.stoplightLensMats = [];
      stoplightModel.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          const std = m as THREE.MeshStandardMaterial;
          if (!std || !std.isMeshStandardMaterial) continue;
          const n = (std.name || '').toLowerCase();
          if (n.includes('lensred') || n.includes('lensyellow') || n.includes('lensgreen')) {
            if (!this.stoplightLensMats.includes(std)) {
              this.stoplightLensMats.push(std);
            }
          }
        }
      });
      this.stoplightPivot.add(stoplightModel);
    }

    // 7c. Vintage Flip-Top Lighter model beside the center ramp "Gotta Light?" target
    if (lighterProp) {
      this.gottaLightPropGroup.add(lighterProp);
      this.gottaLightPropGroup.position.set(GOTTA_LIGHT_POS.x + 0.16, 0.04, GOTTA_LIGHT_POS.z - 0.34);
      this.gottaLightPropGroup.rotation.y = -0.35;
      this.tableGroup.add(this.gottaLightPropGroup);
    }

    // 7d. Indigenous Pacific Northwest / Washington State Carved Wooden Totem Pole (back right corner solidly inside cabinet skirt!)
    if (totemPole) {
      totemPole.position.set(12.15, 0.0, -15.55);
      totemPole.rotation.y = -0.42;
      this.tableGroup.add(totemPole);
    }

    // 8. Vintage Hotel Desk Bell at Cedar Ridge Desk target
    if (deskBell) {
      deskBell.position.set(4.82, 0.02, -10.55);
      this.tableGroup.add(deskBell);
    }

    // 9. Torn Letter Evidence Stand at Letter target + Diner Booth Envelope
    if (tornLetter) {
      tornLetter.position.set(2.55, 0.02, -9.15);
      tornLetter.rotation.y = -0.45;
      this.tableGroup.add(tornLetter);

      const dinerEnvelope = tornLetter.clone();
      dinerEnvelope.scale.setScalar(0.75);
      dinerEnvelope.position.set(11.35, 0.02, -0.95);
      dinerEnvelope.rotation.y = -Math.PI / 2;
      this.tableGroup.add(dinerEnvelope);
    }

    // Pop-Up Lodge Furniture Models (Chair, Floor Lamp, Statue — hidden until Lodge / special modes)
    const attachFurniture = (id: string, model: THREE.Group | null, rotY: number) => {
      const slot = this.lodgeFurnitureGroups.get(id);
      if (slot && model) {
        model.rotation.y = rotY;
        slot.group.add(model);
      }
    };
    attachFurniture('lodge_chair', lodgeChair, 0.45);
    attachFurniture('lodge_lamp', lodgeLamp, 0.0);
    attachFurniture('lodge_statue', lodgeStatue, -0.35);

    // Special Clue-Chain Prop Models (Cedar Log, Single Field Notebook toward the back, Glazed Donut — NO duplicate notebook in diner!)
    const attachClueProp = (id: string, model: THREE.Group | null, rotY: number) => {
      const slot = this.cluePropGroups.get(id);
      if (slot && model) {
        model.rotation.y = rotY;
        slot.group.add(model);
      }
    };
    if (glazedDonut) {
      glazedDonut.scale.multiplyScalar(0.86);
    }
    attachClueProp('cedar_log', cedarLog, 0.62);
    attachClueProp('diary', secretDiary, 0.45);
    attachClueProp('donut', glazedDonut, -0.35);

    if (cedarLog) {
      const alcoveLog = cedarLog.clone();
      alcoveLog.scale.multiplyScalar(0.92);
      alcoveLog.position.set(-10.55, 0.04, -6.65);
      alcoveLog.rotation.y = Math.PI / 2;
      this.tableGroup.add(alcoveLog);
    }

    // Spinning Ceiling Fan near left board edge (ball save)
    if (ceilingFan) {
      ceilingFan.scale.multiplyScalar(1.35);
      this.ceilingFanGroup.add(ceilingFan);
      this.ceilingFanGroup.position.set(CEILING_FAN_POS.x, 1.55, CEILING_FAN_POS.z);
      this.tableGroup.add(this.ceilingFanGroup);
    }

    // Elevated Velvet Stage Cycling Performers (behind the animated opening/closing red velvet curtains!)
    void curtainStage;
    this.stagePerformers = [];
    if (stageSingerVelvet) {
      stageSingerVelvet.rotation.y = Math.PI;
      this.stageSingerGroup.add(stageSingerVelvet);
      this.stagePerformers.push(stageSingerVelvet);
    }
    if (tallManStage) {
      tallManStage.rotation.y = Math.PI;
      tallManStage.visible = false;
      this.tallManHeadPivot = tallManStage.getObjectByName('HeadPivot') ?? null;
      this.stageSingerGroup.add(tallManStage);
      this.stagePerformers.push(tallManStage);
    }
    if (suitObserver) {
      const crooner = suitObserver.clone();
      crooner.rotation.y = Math.PI;
      crooner.visible = false;
      this.stageSingerGroup.add(crooner);
      this.stagePerformers.push(crooner);
    }

    // Center Drain Guardian Angel (rises ethereally at the center BALL SAVE lane to save falling balls!)
    if (angelGuardian) {
      angelGuardian.rotation.y = Math.PI;
      this.angelGroup.add(angelGuardian);
      this.angelGroup.position.set(CENTER_ANGEL_POS.x, -2.4, CENTER_ANGEL_POS.z);
      this.angelGroup.visible = false;
      this.tableGroup.add(this.angelGroup);
    }

    // Velvet Lounge Booth tucked cleanly outside the back-left arch below the Roadhouse stage (clear of PIE & Owl Cave!)
    if (roadhouseBooth) {
      roadhouseBooth.position.set(-6.85, 0.02, -13.25);
      roadhouseBooth.rotation.y = 0.35;
      this.tableGroup.add(roadhouseBooth);
    }

    // Vintage Railroad Boxcar perched cleanly on the tightened right-side track siding behind the diner
    if (railcar) {
      this.railcarGroup.add(railcar);
      this.railcarGroup.position.set(10.1, -0.11, -11.6);
      this.tableGroup.add(this.railcarGroup);
    }

    // Surreal Tower rising in the Lavender Purple Neon Sea
    if (lavenderTower) {
      this.lavenderTowerGroup.add(lavenderTower);
    }

    if (owl) {
      const owlPlumageTex = this.loadTexture('assets/textures/owl_plumage.png', 1.4, 1.4, true);
      owl.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          const std = m as THREE.MeshStandardMaterial;
          if (!std || !std.isMeshStandardMaterial) continue;
          const n = (std.name || '').toLowerCase();
          if (n.includes('plumage') || n.includes('wing') || n.includes('facial')) {
            std.map = owlPlumageTex;
            std.roughness = 0.84;
            std.metalness = 0.02;
            if (n.includes('tip')) std.color.setHex(0x4a3828);
            else if (n.includes('dark')) std.color.setHex(0x6e543e);
            else if (n.includes('breast') || n.includes('facial')) std.color.setHex(0xd4c0a0);
            else std.color.setHex(0x9e7e5e);
            std.needsUpdate = true;
          }
        }
      });
      this.owlLeftWing = owl.getObjectByName('LeftWing') ?? null;
      this.owlRightWing = owl.getObjectByName('RightWing') ?? null;
      this.spectralOwlGroup.add(owl);
      this.spectralOwlGroup.position.set(-0.5, 12.0, -1.6);
      this.spectralOwlGroup.visible = false;
      this.tableGroup.add(this.spectralOwlGroup);
    }

    // REALISTIC PINE TREES — CLEANLY OUTSIDE CABINET & SIDE ROOMS (zero clipping into diner booth or walls!)
    if (pine) {
      const sideTreeCoords = [
        // Left outer border cleanly clear of Stage, Study, Casino & Living Room
        { x: -13.4, z: -15.6, s: 1.06, r: 0.4 },
        { x: -13.2, z: -10.2, s: 1.00, r: 1.8 },
        { x: -13.2, z: -4.8, s: 0.96, r: 2.9 },
        { x: -13.2, z: 2.2, s: 0.95, r: 4.1 },
        { x: -13.0, z: 7.8, s: 0.94, r: 0.9 },
        // Right outer border cleanly clear of Railcar & Pinecrest Diner (zero clipping!)
        { x: 14.6, z: -15.4, s: 1.06, r: 1.1 },
        { x: 14.8, z: -9.2, s: 0.96, r: 2.6 },
        { x: 14.8, z: 2.4, s: 0.94, r: 5.0 },
        { x: 14.8, z: 8.2, s: 0.94, r: 0.6 },
      ];
      for (const tc of sideTreeCoords) {
        const clone = pine.clone();
        clone.position.set(tc.x, 0, tc.z);
        clone.scale.setScalar(tc.s);
        clone.rotation.y = tc.r;
        this.tableGroup.add(clone);
      }

      // Tall Pacific Northwest Douglas firs filling out the far background behind the table
      const bgTreeCoords = [
        { x: -24.5, z: -22.5, s: 2.8, r: 0.7 },
        { x: -20.5, z: -25.0, s: 3.2, r: 1.9 },
        { x: -16.8, z: -22.0, s: 2.5, r: 3.1 },
        { x: -14.2, z: -27.5, s: 3.5, r: 4.4 },
        { x: -9.5, z: -29.0, s: 3.3, r: 0.3 },
        { x: -4.2, z: -31.0, s: 3.6, r: 2.2 },
        { x: 3.8, z: -31.0, s: 3.5, r: 5.1 },
        { x: 9.8, z: -28.8, s: 3.3, r: 1.4 },
        { x: 14.8, z: -26.5, s: 3.4, r: 3.8 },
        { x: 17.5, z: -22.2, s: 2.6, r: 0.9 },
        { x: 21.2, z: -24.8, s: 3.2, r: 2.7 },
        { x: 25.0, z: -22.0, s: 2.8, r: 4.6 },
        { x: -18.5, z: -14.5, s: 2.2, r: 1.2 },
        { x: 18.5, z: -14.0, s: 2.2, r: 3.5 },
      ];
      for (const bc of bgTreeCoords) {
        const clone = pine.clone();
        clone.position.set(bc.x, -1.2, bc.z);
        clone.scale.setScalar(bc.s);
        clone.rotation.y = bc.r;
        this.scene.add(clone);
      }
    }

    if (coffee) {
      coffee.scale.multiplyScalar(0.88);
      this.coffeeModelGroup.add(coffee);
      this.coffeeModelGroup.position.set(COFFEE_TARGET_POS.x, 0.05, COFFEE_TARGET_POS.z);
      this.tableGroup.add(this.coffeeModelGroup);
    }

    // Big Floating Cherry Pie Plate hovering cleanly inside the Pinecrest Diner walls over its ring!
    if (pie) {
      pie.scale.setScalar(0.94);
      this.pieModelGroup.add(pie);
      this.pieModelGroup.position.set(10.05, 2.75, -3.55);
      this.tableGroup.add(this.pieModelGroup);
    }

    // Warm honey-cedar timber tint on back-of-table buildings for crisp contrast against the dark walnut playfield
    const warmBackBuildingTimber = (root: THREE.Group) => {
      root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          const std = m as THREE.MeshStandardMaterial;
          if (!std || !std.isMeshStandardMaterial) continue;
          const n = (std.name || '').toLowerCase();
          if (n.includes('wood') || n.includes('bark') || n.includes('log') || n.includes('timber') || n.includes('wall')) {
            std.color.lerp(new THREE.Color(0xf5d6a6), 0.58);
            std.emissive.setHex(0x3a2610);
            std.emissiveIntensity = Math.max(std.emissiveIntensity ?? 0, 0.22);
            std.needsUpdate = true;
          }
        }
      });
    };

    if (cabin) {
      warmBackBuildingTimber(cabin);
      cabin.position.set(-3.35, 0.05, -15.35);
      cabin.rotation.y = 0.22;
      this.tableGroup.add(cabin);
    }

    // Unmistakable Industrial High-Voltage Electrical Boxes (NEMA steel cabinet, yellow/black lightning warning panels, conduit pipes, red breaker lever & ceramic insulators!)
    {
      const makeElectricPanelTex = (): THREE.CanvasTexture => {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 256;
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#4c5660';
          ctx.fillRect(0, 0, 256, 256);
          ctx.strokeStyle = '#1c2228';
          ctx.lineWidth = 12;
          ctx.strokeRect(6, 6, 244, 244);
          ctx.fillStyle = '#5e6b78';
          ctx.fillRect(18, 18, 220, 178);
          ctx.strokeStyle = '#242c34';
          ctx.lineWidth = 6;
          ctx.strokeRect(18, 18, 220, 178);
          // Status indicator lights
          ctx.fillStyle = '#38ff7a';
          ctx.beginPath();
          ctx.arc(46, 44, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ff3848';
          ctx.beginPath();
          ctx.arc(80, 44, 11, 0, Math.PI * 2);
          ctx.fill();
          // Bold High-Voltage yellow warning triangle + black lightning bolt
          ctx.fillStyle = '#ffd628';
          ctx.beginPath();
          ctx.moveTo(128, 42);
          ctx.lineTo(202, 166);
          ctx.lineTo(54, 166);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#141414';
          ctx.lineWidth = 9;
          ctx.stroke();
          ctx.fillStyle = '#141414';
          ctx.beginPath();
          ctx.moveTo(136, 74);
          ctx.lineTo(106, 120);
          ctx.lineTo(128, 120);
          ctx.lineTo(116, 156);
          ctx.lineTo(154, 108);
          ctx.lineTo(132, 108);
          ctx.closePath();
          ctx.fill();
          // High-contrast yellow & black diagonal hazard stripes along bottom band
          ctx.save();
          ctx.beginPath();
          ctx.rect(14, 204, 228, 38);
          ctx.clip();
          ctx.fillStyle = '#ffd628';
          ctx.fillRect(14, 204, 228, 38);
          ctx.fillStyle = '#141414';
          for (let sx = -20; sx < 260; sx += 30) {
            ctx.beginPath();
            ctx.moveTo(sx, 242);
            ctx.lineTo(sx + 15, 242);
            ctx.lineTo(sx + 33, 204);
            ctx.lineTo(sx + 18, 204);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
      };

      const panelTex = makeElectricPanelTex();
      const panelMat = new THREE.MeshStandardMaterial({
        map: panelTex,
        emissiveMap: panelTex,
        emissive: 0xffe8a0,
        emissiveIntensity: 0.36,
        roughness: 0.42,
        metalness: 0.38,
      });
      const cabinetMat = new THREE.MeshStandardMaterial({
        color: 0x4b5560,
        roughness: 0.48,
        metalness: 0.58,
      });
      const hoodMat = new THREE.MeshStandardMaterial({
        color: 0x353d46,
        roughness: 0.42,
        metalness: 0.65,
      });
      const conduitMat = new THREE.MeshStandardMaterial({ color: 0xb07842, metalness: 0.78, roughness: 0.28 });
      const porcelainMat = new THREE.MeshStandardMaterial({ color: 0x8ad8f8, emissive: 0x2688b8, emissiveIntensity: 0.48, roughness: 0.2 });
      const leverMat = new THREE.MeshStandardMaterial({ color: 0xd82434, emissive: 0x48080e, emissiveIntensity: 0.3, roughness: 0.35 });

      const buildIndustrialElectricalBox = (conduitSide: number): THREE.Group => {
        const g = new THREE.Group();
        // Main NEMA steel cabinet enclosure
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.92, 0.56), cabinetMat);
        body.position.y = 0.46;
        body.castShadow = true;
        g.add(body);

        // Overhanging sloped steel rain hood
        const hood = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 0.66), hoodMat);
        hood.position.set(0, 0.95, 0.02);
        hood.rotation.x = 0.12;
        g.add(hood);

        // Front high-voltage warning door panel
        const frontPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.78), panelMat);
        frontPanel.position.set(0, 0.46, 0.292);
        g.add(frontPanel);

        // Angled top-front warning badge so the yellow lightning triangle is unmistakably visible from the tilted pinball camera!
        const topWarning = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.42), panelMat);
        topWarning.position.set(0, 1.01, 0.04);
        topWarning.rotation.x = -Math.PI / 2 + 0.32;
        g.add(topWarning);

        // Twin ceramic porcelain high-voltage insulators on top (where the blue electric arc sparks!)
        for (const ix of [-0.22, 0.22]) {
          const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 0.26, 12), porcelainMat);
          ins.position.set(ix, 1.12, -0.14);
          g.add(ins);
          const cap = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), conduitMat);
          cap.position.set(ix, 1.26, -0.14);
          g.add(cap);
        }

        // Side copper/steel electrical conduit pipe with mounting collars
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.92, 12), conduitMat);
        pipe.position.set(conduitSide * 0.43, 0.46, 0);
        g.add(pipe);
        for (const cy of [0.22, 0.70]) {
          const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.06, 12), hoodMat);
          collar.position.set(conduitSide * 0.43, cy, 0);
          g.add(collar);
        }

        // Red industrial disconnect breaker lever on opposite side
        const leverArm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.06), leverMat);
        leverArm.position.set(-conduitSide * 0.42, 0.62, 0.08);
        leverArm.rotation.x = 0.45;
        g.add(leverArm);

        return g;
      };

      const leftBox = buildIndustrialElectricalBox(-1);
      leftBox.position.set(-5.05, 0.68, -2.35);
      leftBox.rotation.y = 0.25;
      this.tableGroup.add(leftBox);

      const rightBox = buildIndustrialElectricalBox(1);
      rightBox.position.set(-2.55, 0.68, -2.35);
      rightBox.rotation.y = -0.25;
      this.tableGroup.add(rightBox);
    }

    // Giant Log-Cabin Timberline Lodge perched at top of the second ramp (far upper-right)
    if (timberlineLodge) {
      warmBackBuildingTimber(timberlineLodge);
      timberlineLodge.position.set(5.25, 0.15, -14.85);
      timberlineLodge.rotation.y = -0.28;
      this.tableGroup.add(timberlineLodge);
    }

    // Misty Sawmill & Lumber Mill in the far upper-left background beside the waterfall
    if (sawmill) {
      warmBackBuildingTimber(sawmill);
      sawmill.position.set(-5.85, 0.15, -15.05);
      sawmill.rotation.y = 0.28;
      this.sawmillWaterWheel = sawmill.getObjectByName('WaterWheel') ?? null;
      this.sawmillBlade = sawmill.getObjectByName('SawBlade') ?? null;
      this.tableGroup.add(sawmill);
    }

    // Roadhouse in the far back (the sole subtle neon accent during gameplay)
    if (roadhouse) {
      warmBackBuildingTimber(roadhouse);
      roadhouse.position.set(-0.2, 0.75, -16.15);
      this.tableGroup.add(roadhouse);
    }

    // Upgraded Vintage Wurlitzer-Style Jukebox on the cohesive diner floor (sculpted GLB with built-in neon arches, turntable & song cards!)
    if (jukebox) {
      this.jukeboxGroup.add(jukebox);
      // Warm amber-crimson neon glow from existing jukeboxLight
      this.jukeboxLight.color.setHex(0xff6a4a);
      this.jukeboxGroup.position.set(8.85, 0.02, 6.25);
      this.jukeboxGroup.rotation.y = -0.35;
      this.tableGroup.add(this.jukeboxGroup);
    }

    // 6 Diner & Town Characters (2 Waitresses in blue uniforms + 4 High School Students: 3 girls & 1 guy)
    const placeChar = (
      model: THREE.Group | null,
      x: number,
      z: number,
      rotY: number,
      phase: number,
      swayAmp: number
    ) => {
      if (!model) return;
      model.position.set(x, 0.02, z);
      model.rotation.y = rotY;
      this.tableGroup.add(model);
      this.foregroundCharacters.push({ group: model, baseY: 0.02, baseRotY: rotY, phase, swayAmp });
    };

    // Right Cohesive Diner Deck: Waitress cleanly behind the counter + lower-front diners (clear of the ball path to the Jukebox!)
    placeChar(waitressA, 11.28, 6.55, -1.45, 0.0, 0.06);
    placeChar(waitressB, 10.65, 9.25, -0.52, 1.4, 0.06);
    if (waitressB) {
      this.dinerDancer = {
        group: waitressB,
        baseX: 10.65,
        baseY: 0.02,
        baseZ: 9.25,
        baseRotY: -0.52,
      };
    }
    placeChar(girl1, 8.35, 9.35, -0.25, 2.3, 0.11);
    placeChar(guy1, 9.55, 9.55, -0.62, 3.5, 0.09);

    // Left Foreground Town Deck: High School Girls 2 & 3 (cleanly in front of living room & above suit observer)
    placeChar(girl2, -8.65, 2.85, 0.68, 0.9, 0.10);
    placeChar(girl3, -9.65, 4.35, 0.55, 2.7, 0.10);

    // Silhouetted Man in a Suit Drinking Coffee with Pocket Voice Recorder (Left Foreground Noir Corner)
    if (suitObserver) {
      this.suitObserverGroup.add(suitObserver);
      this.suitObserverGroup.position.set(-8.75, 0.02, 7.75);
      this.suitObserverGroup.rotation.y = 0.58;
      this.tableGroup.add(this.suitObserverGroup);
    }

    // Keep only the single front-left gallery wall (noirWallGroup) with the White Horse in a Purple Sea painting.


    // REPLACE FLAT OWL & CLUE TARGETS WITH LOW-POLY 3D SCULPTED GLB MODELS THAT APPEAR & DISAPPEAR!
    const cloneLowPolyWithMats = (
      template: THREE.Group,
      scaleMult = 1.0
    ): { clone: THREE.Group; mats: THREE.MeshStandardMaterial[]; baseEmissives: number[] } => {
      const clone = template.clone(true);
      clone.scale.multiplyScalar(scaleMult);
      const mats: THREE.MeshStandardMaterial[] = [];
      const baseEmissives: number[] = [];
      clone.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const srcMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const clonedMats = srcMats.map((m) => {
          const cm = m.clone() as THREE.MeshStandardMaterial;
          if (cm.isMeshStandardMaterial) {
            mats.push(cm);
            baseEmissives.push(cm.emissiveIntensity ?? 0);
          }
          return cm;
        });
        mesh.material = Array.isArray(mesh.material) ? clonedMats : clonedMats[0];
        mesh.castShadow = true;
      });
      return { clone, mats, baseEmissives };
    };

    const swapDropTo3D = (id: string, template: THREE.Group | null, glowHex: number, scaleMult = 1.0) => {
      if (!template) return;
      const dtgt = this.physics.dropTargets.find((t) => t.id === id);
      const prev = this.dropTargetMeshes.get(id);
      if (!dtgt || !prev) return;
      this.tableGroup.remove(prev.mesh);

      const group = new THREE.Group();
      const { clone, mats, baseEmissives } = cloneLowPolyWithMats(template, scaleMult);
      group.add(clone);

      const baseRingMat = new THREE.MeshStandardMaterial({
        color: glowHex,
        emissive: glowHex,
        emissiveIntensity: 0.72,
        roughness: 0.35,
        metalness: 0.2,
      });
      const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 8, 18), baseRingMat);
      baseRing.rotation.x = Math.PI / 2;
      baseRing.position.y = 0.04;
      group.add(baseRing);
      mats.push(baseRingMat);
      baseEmissives.push(0.72);

      const baseY = 0.02;
      group.position.set(dtgt.x, dtgt.down ? -0.92 : baseY, dtgt.z);
      group.rotation.y = -dtgt.angle;
      group.visible = !dtgt.down;
      this.tableGroup.add(group);
      this.dropTargetMeshes.set(id, {
        mesh: group,
        mat: baseRingMat,
        mats,
        baseEmissives,
        baseY,
        is3D: true,
      });
    };

    const swapStandupTo3D = (id: string, template: THREE.Group | null, glowHex: number, scaleMult = 1.0) => {
      if (!template) return;
      const stgt = this.physics.standupTargets.find((t) => t.id === id);
      const prev = this.standupMeshes.get(id);
      if (!stgt || !prev) return;
      this.tableGroup.remove(prev.mesh);

      const group = new THREE.Group();
      const { clone, mats, baseEmissives } = cloneLowPolyWithMats(template, scaleMult);
      group.add(clone);

      const baseRingMat = new THREE.MeshStandardMaterial({
        color: glowHex,
        emissive: glowHex,
        emissiveIntensity: 0.68,
        roughness: 0.35,
        metalness: 0.2,
      });
      const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.042, 8, 18), baseRingMat);
      baseRing.rotation.x = Math.PI / 2;
      baseRing.position.y = 0.04;
      group.add(baseRing);
      mats.push(baseRingMat);
      baseEmissives.push(0.68);

      const baseY = 0.02;
      group.position.set(stgt.x, stgt.down ? -0.90 : baseY, stgt.z);
      group.rotation.y = -stgt.angle;
      group.visible = !stgt.down;
      this.tableGroup.add(group);
      this.standupMeshes.set(id, {
        mesh: group,
        mat: baseRingMat,
        mats,
        baseEmissives,
        baseY,
        is3D: true,
      });
    };

    // 1. Replace all 3 flat Forest Owl Perch drop targets with sculpted 3D low-poly Owls!
    for (const id of ['tree_1', 'tree_2', 'tree_3']) {
      swapDropTo3D(id, targetOwlLowPoly, 0x52e88a, 1.05);
    }

    // 2. Replace flat Clue targets across the playfield & side rooms with sculpted 3D low-poly Clues!
    swapStandupTo3D('standup_study_map', clueMagnifierLowPoly, 0x58dcff, 1.0);
    swapStandupTo3D('standup_study_key', clueKeyLowPoly, 0xffd252, 1.0);
    swapStandupTo3D('standup_study_journal', clueJournalLowPoly, 0xff7a6c, 1.0);
    swapStandupTo3D('standup_slot_clue_a', clueLanternLowPoly, 0xffbe48, 1.0);
    swapStandupTo3D('standup_slot_clue_b', clueKeyLowPoly, 0xffd454, 1.0);
    swapStandupTo3D('standup_diner_ledger', clueJournalLowPoly, 0x48e8c0, 1.0);
    swapStandupTo3D('standup_diner_piesafe', clueLanternLowPoly, 0x52ffd8, 1.0);
    swapStandupTo3D('standup_diner_booth_clue', clueMagnifierLowPoly, 0x58e8ff, 1.0);
    swapStandupTo3D('standup_letter', clueFeatherLowPoly, 0xd8a8ff, 1.0);
    swapStandupTo3D('standup_diary', clueJournalLowPoly, 0xffba54, 0.96);
    swapStandupTo3D('standup_cedar_log', clueFeatherLowPoly, 0x98e058, 0.96);
    swapStandupTo3D('standup_bookshelf', clueKeyLowPoly, 0xf0c252, 1.0);
    swapStandupTo3D('standup_bonus_bell', clueLanternLowPoly, 0xffd262, 0.98);

    // VINTAGE TELEPHONE IN EVERY SCENE AND ROOM AROUND THE TABLE!
    const placeRoomPhone = (
      template: THREE.Group | null,
      parent: THREE.Object3D,
      x: number,
      y: number,
      z: number,
      rotY: number,
      bodyHex: number,
      scaleMult = 1.0,
      withStand = false
    ) => {
      if (!template) return;
      const phone = template.clone(true);
      phone.scale.multiplyScalar(scaleMult);
      phone.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const srcMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const nextMats = srcMats.map((m) => {
          const cm = m.clone() as THREE.MeshStandardMaterial;
          const mName = (cm.name || '').toLowerCase();
          if (cm.isMeshStandardMaterial && (mName.includes('bakelite') || mName.includes('body'))) {
            cm.color.setHex(bodyHex);
            cm.roughness = 0.34;
          }
          return cm;
        });
        mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
        mesh.castShadow = true;
      });
      if (withStand) {
        const standMat = new THREE.MeshStandardMaterial({
          map: this.pbrWoodMap,
          color: 0x4c2e1c,
          roughness: 0.62,
        });
        const standTop = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.06, 12), standMat);
        standTop.position.set(x, y - 0.03, z);
        parent.add(standTop);
        const standLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, Math.max(0.2, y - 0.05), 10), standMat);
        standLeg.position.set(x, (y - 0.05) * 0.5, z);
        parent.add(standLeg);
      }
      phone.position.set(x, y, z);
      phone.rotation.y = rotY;
      parent.add(phone);

      // Ring indicator halo around each vintage telephone (flashes brightly during single-phone or All-Phones Ringing events!)
      const ringMat = new THREE.MeshStandardMaterial({
        color: 0xff3b58,
        emissive: 0xff2e4c,
        emissiveIntensity: 0,
        roughness: 0.2,
        transparent: true,
        opacity: 0.92,
      });
      const ringHalo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.042, 8, 20), ringMat);
      ringHalo.rotation.x = Math.PI / 2;
      ringHalo.position.set(0, 0.14, 0);
      ringHalo.visible = false;
      phone.add(ringHalo);

      this.roomPhones.push({
        group: phone,
        baseX: x,
        baseY: y,
        baseZ: z,
        baseRotY: rotY,
        ringHalo,
        ringMat,
        isDiner: x > 7.5,
        phase: this.roomPhones.length * 0.75,
      });
    };

    // 1. White House Living Room (cream rotary desk phone on small mahogany side table)
    placeRoomPhone(vintagePhoneDesk, whiteHouseGroup, -0.82, 0.56, 0.52, 0.45, 0xefe4cc, 1.05, true);
    // 2. Front-Left Investigator Corner (classic noir charcoal wall phone beside the framed map wall)
    placeRoomPhone(vintagePhoneWall, this.tableGroup, -7.95, 1.02, 5.95, 0.24, 0x1e1c20, 1.08, false);
    // 3. Timber Study Cabin (deep forest-green rotary desk phone right on the study writing desk)
    placeRoomPhone(vintagePhoneDesk, this.tableGroup, -9.18, 0.72, -10.95, 0.15, 0x1e4a32, 1.05, false);
    // 4. 777 Casino / West Alcove (crimson-and-brass wall phone on casino pillar beside the 777 Slot Machine)
    {
      const casinoPost = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 1.65, 0.34),
        new THREE.MeshStandardMaterial({ color: 0x5c1420, roughness: 0.55 })
      );
      casinoPost.position.set(-10.82, 0.82, -4.35);
      this.tableGroup.add(casinoPost);
      placeRoomPhone(vintagePhoneWall, this.tableGroup, -10.66, 0.92, -4.35, Math.PI / 2, 0x8e1828, 1.05, false);
    }
    // 5. Sheriff's Station (official slate-black rotary desk phone on small porch desk beside sheriff cabin)
    placeRoomPhone(vintagePhoneDesk, this.tableGroup, -2.55, 0.60, -14.55, 0.22, 0x1a222b, 1.08, true);
    // 6. Pinecrest Diner (1950s turquoise wall payphone on far-right Diner wall + cherry-red counter desk phone)
    placeRoomPhone(vintagePhoneWall, this.tableGroup, 11.66, 1.18, 1.85, -Math.PI / 2, 0x1e8a84, 1.12, false);
    placeRoomPhone(vintagePhoneDesk, this.tableGroup, 11.15, 0.78, 5.45, -Math.PI / 2, 0xc42434, 1.05, true);
    // 7. Velvet Stage & Back Lounge Area (burgundy backstage wall phone + amber-black desk phone at back lounge)
    placeRoomPhone(vintagePhoneWall, this.tableGroup, -8.32, 2.95, -14.42, 0.24, 0x8c1830, 1.08, false);
    placeRoomPhone(vintagePhoneDesk, this.tableGroup, 0.95, 0.76, -15.35, -0.15, 0x241c1a, 1.08, true);
    // 8. Cedar Ridge Timber Lodge (mahogany-brass lobby desk phone on pedestal at lodge entrance)
    placeRoomPhone(vintagePhoneDesk, this.tableGroup, 4.25, 0.66, -13.95, -0.32, 0x3a2418, 1.08, true);
    // 9. Red Curtain Lodge (crimson-and-gold rotary desk phone on pedestal inside lodgeVisualsGroup)
    placeRoomPhone(vintagePhoneDesk, this.lodgeVisualsGroup, -3.75, 0.56, 0.35, 0.52, 0x9c1628, 1.05, true);

    // POPULATE SECRET BACK-LEFT TIMBER STUDY CABIN (3 original clue-giving townspeople/investigators!)
    const tintClone = (src: THREE.Group | null, tintHex: number, scaleMult = 0.84): THREE.Group | null => {
      if (!src) return null;
      const clone = src.clone();
      clone.scale.multiplyScalar(scaleMult);
      clone.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const nextMats = mats.map((m) => {
          const cloned = m.clone() as THREE.MeshStandardMaterial;
          if (cloned.color) {
            cloned.color.lerp(new THREE.Color(tintHex), 0.35);
          }
          return cloned;
        });
        mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
      });
      return clone;
    };

    // 1. Archivist Gideon Hale (cleanly beside the Timber Study writing desk, clear of desk & pink ramp)
    const gideonHale = tintClone(suitObserver, 0x5e4630, 0.82);
    placeChar(gideonHale, -8.55, -11.05, 0.25, 0.4, 0.05);

    // 2. Ranger Nora Lind (cleanly in back-left cabin corner, clear of all 3 study targets & pink ramp)
    const noraLind = tintClone(girl2, 0x2c5c3e, 0.84);
    placeChar(noraLind, -10.60, -11.05, 0.65, 2.1, 0.06);

    // 3. Mechanic Earl Boone (cleanly in back-right study corner behind diagonal wall)
    const earlBoone = tintClone(guy1, 0x3b5878, 0.82);
    placeChar(earlBoone, -7.75, -10.70, 0.15, 3.6, 0.06);

    // Warm brass desk lantern seated cleanly on the Timber Study desk
    const lanternPost = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.16, 0.36, 12),
      new THREE.MeshStandardMaterial({
        color: 0xffd27a,
        emissive: 0xffa838,
        emissiveIntensity: 0.9,
        roughness: 0.25,
      })
    );
    lanternPost.position.set(-9.95, 0.88, -11.00);
    this.tableGroup.add(lanternPost);

    // BACK PARKING LOT WITH 4 PARKED VINTAGE CARS (cleanly behind backbox frame & in front of wheel-stop curbs!)
    if (vintageCar) {
      const carSpecs = [
        { x: -10.4, z: -19.15, rotY: 0.06, tint: 0x2a4d3a }, // Forest green sedan
        { x: -8.1, z: -19.10, rotY: -0.04, tint: 0x7a222c }, // Burgundy coupe
        { x: 8.1, z: -19.10, rotY: 0.05, tint: 0xd4c29a }, // Cream classic
        { x: 10.4, z: -19.15, rotY: -0.07, tint: 0x284064 }, // Twilight navy sedan
      ];
      for (const cs of carSpecs) {
        const car = tintClone(vintageCar, cs.tint, 1.0);
        if (!car) continue;
        car.position.set(cs.x, -0.14, cs.z);
        car.rotation.y = cs.rotY;
        this.tableGroup.add(car);
      }
    }
  }

  private buildSapphireRose(): void {
    // Centered on the open dark walnut playfield between the slingshots and directly above the lower flippers
    this.sapphireGroup.position.set(-0.71, 0.048, 7.65);
    this.sapphireGroup.scale.setScalar(1.06);
    this.tableGroup.add(this.sapphireGroup);

    // Outer engraved midnight-sapphire & brass medallion bezel with crisp radial label
    const bezelCanvas = document.createElement('canvas');
    bezelCanvas.width = 512;
    bezelCanvas.height = 512;
    const bctx = bezelCanvas.getContext('2d');
    if (bctx) {
      bctx.clearRect(0, 0, 512, 512);
      const grad = bctx.createRadialGradient(256, 256, 36, 256, 256, 248);
      grad.addColorStop(0, '#102448');
      grad.addColorStop(0.68, '#0c1c38');
      grad.addColorStop(0.86, '#173462');
      grad.addColorStop(1, '#2b528c');
      bctx.fillStyle = grad;
      bctx.beginPath();
      bctx.arc(256, 256, 248, 0, Math.PI * 2);
      bctx.fill();

      // Subtle engraved compass/starburst lines behind petals
      bctx.strokeStyle = 'rgba(116, 198, 255, 0.28)';
      bctx.lineWidth = 2;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        bctx.beginPath();
        bctx.moveTo(256 + Math.cos(a) * 46, 256 + Math.sin(a) * 46);
        bctx.lineTo(256 + Math.cos(a) * 210, 256 + Math.sin(a) * 210);
        bctx.stroke();
      }

      // Engraved gold inner ring & bright sapphire hairline
      bctx.strokeStyle = '#e5be6a';
      bctx.lineWidth = 10;
      bctx.beginPath();
      bctx.arc(256, 256, 236, 0, Math.PI * 2);
      bctx.stroke();

      bctx.strokeStyle = 'rgba(120, 206, 255, 0.78)';
      bctx.lineWidth = 4;
      bctx.beginPath();
      bctx.arc(256, 256, 210, 0, Math.PI * 2);
      bctx.stroke();

      // Subtle ornamental brass studs around the bezel rim (no text)
      bctx.fillStyle = '#e5be6a';
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        bctx.beginPath();
        bctx.arc(256 + Math.cos(a) * 223, 256 + Math.sin(a) * 223, 4.5, 0, Math.PI * 2);
        bctx.fill();
      }
    }
    const bezelTex = new THREE.CanvasTexture(bezelCanvas);
    bezelTex.colorSpace = THREE.SRGBColorSpace;
    bezelTex.anisotropy = 4;
    const bezelMesh = new THREE.Mesh(
      new THREE.CircleGeometry(1.48, 48),
      new THREE.MeshStandardMaterial({
        map: bezelTex,
        emissiveMap: bezelTex,
        emissive: 0x3b78c8,
        emissiveIntensity: 0.24,
        roughness: 0.26,
        metalness: 0.32,
      })
    );
    bezelMesh.rotation.x = -Math.PI / 2;
    this.sapphireGroup.add(bezelMesh);

    // Raised 3D brushed-brass outer bezel ring so the emblem stands out cleanly against dark walnut wood
    const outerBrassRim = new THREE.Mesh(
      new THREE.TorusGeometry(1.48, 0.055, 10, 48),
      new THREE.MeshStandardMaterial({
        color: 0xe6be68,
        emissive: 0x5c4214,
        emissiveIntensity: 0.35,
        metalness: 0.82,
        roughness: 0.24,
      })
    );
    outerBrassRim.rotation.x = -Math.PI / 2;
    outerBrassRim.scale.set(1, 1, 0.55);
    outerBrassRim.position.y = 0.018;
    this.sapphireGroup.add(outerBrassRim);

    // Sculpted layered rose-petal contour (7 outer petals + 7 inner offset petals)
    const petalShape = new THREE.Shape();
    petalShape.moveTo(0, 0.16);
    petalShape.bezierCurveTo(0.34, 0.36, 0.44, 0.82, 0.16, 1.06);
    petalShape.quadraticCurveTo(0, 1.18, -0.16, 1.06);
    petalShape.bezierCurveTo(-0.44, 0.82, -0.34, 0.36, 0, 0.16);

    const outerPetalGeo = new THREE.ExtrudeGeometry(petalShape, {
      depth: 0.024,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.015,
      bevelSegments: 2,
      curveSegments: 14,
    });
    const outlinePetalGeo = new THREE.ShapeGeometry(petalShape, 14);

    const innerPetalShape = new THREE.Shape();
    innerPetalShape.moveTo(0, 0.12);
    innerPetalShape.bezierCurveTo(0.24, 0.26, 0.3, 0.56, 0.1, 0.72);
    innerPetalShape.quadraticCurveTo(0, 0.8, -0.1, 0.72);
    innerPetalShape.bezierCurveTo(-0.3, 0.56, -0.24, 0.26, 0, 0.12);
    const innerPetalGeo = new THREE.ExtrudeGeometry(innerPetalShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
      curveSegments: 12,
    });

    const petalCount = 7;
    this.sapphirePetalMats = [];
    this.sapphireInnerPetalMats = [];
    this.sapphirePetalOutlineMats = [];
    this.sapphirePetalMeshes = [];
    for (let i = 0; i < petalCount; i++) {
      const angle = (i / petalCount) * Math.PI * 2;

      // Crisp sapphire-ice outline rim underneath each petal so unlit petals stay unmistakable
      const outlineMat = new THREE.MeshStandardMaterial({
        color: 0x72c8ff,
        emissive: 0x2b82e8,
        emissiveIntensity: 0.52,
        roughness: 0.22,
        metalness: 0.45,
      });
      const outline = new THREE.Mesh(outlinePetalGeo, outlineMat);
      outline.rotation.order = 'YXZ';
      outline.rotation.y = angle;
      outline.rotation.x = -Math.PI / 2;
      outline.scale.set(1.09, 1.07, 1);
      outline.position.y = 0.008;
      this.sapphireGroup.add(outline);
      this.sapphirePetalOutlineMats.push(outlineMat);

      // Raised 3D sculpted outer petal
      const mat = new THREE.MeshStandardMaterial({
        color: 0x1b3d78,
        emissive: 0x103888,
        emissiveIntensity: 0.28,
        roughness: 0.22,
        metalness: 0.38,
      });
      const petal = new THREE.Mesh(outerPetalGeo, mat);
      petal.rotation.order = 'YXZ';
      petal.rotation.y = angle;
      petal.rotation.x = -Math.PI / 2;
      petal.position.y = 0.012;
      this.sapphireGroup.add(petal);
      this.sapphirePetalMats.push(mat);
      this.sapphirePetalMeshes.push(petal);

      // Layered 3D inner rose petal (offset half a step between outer petals)
      const innerMat = new THREE.MeshStandardMaterial({
        color: 0x224c92,
        emissive: 0x1544a0,
        emissiveIntensity: 0.34,
        roughness: 0.2,
        metalness: 0.42,
      });
      const innerPetal = new THREE.Mesh(innerPetalGeo, innerMat);
      innerPetal.rotation.order = 'YXZ';
      innerPetal.rotation.y = angle + Math.PI / petalCount;
      innerPetal.rotation.x = -Math.PI / 2 + 0.05;
      innerPetal.position.y = 0.026;
      this.sapphireGroup.add(innerPetal);
      this.sapphireInnerPetalMats.push(innerMat);
    }

    // Raised faceted 3D sapphire crystal heart & gold bezel collar
    this.sapphireCoreMat = new THREE.MeshStandardMaterial({
      color: 0x62ccff,
      emissive: 0x2898ff,
      emissiveIntensity: 0.72,
      roughness: 0.14,
      metalness: 0.5,
    });
    const coreGem = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 0.068, 7), this.sapphireCoreMat);
    coreGem.position.y = 0.044;
    this.sapphireGroup.add(coreGem);

    const coreRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.03, 8, 28),
      new THREE.MeshStandardMaterial({
        color: 0xf0ca70,
        emissive: 0x644812,
        emissiveIntensity: 0.32,
        metalness: 0.85,
        roughness: 0.22,
      })
    );
    coreRim.rotation.x = -Math.PI / 2;
    coreRim.scale.set(1, 1, 0.65);
    coreRim.position.y = 0.032;
    this.sapphireGroup.add(coreRim);

    // Additive sapphire glow halo ring (subtle aura when unlit, flares brightly when all petals are lit or during Finale!)
    this.sapphireHaloMat = new THREE.MeshBasicMaterial({
      color: 0x52c8ff,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const haloRing = new THREE.Mesh(new THREE.RingGeometry(1.42, 1.82, 48), this.sapphireHaloMat);
    haloRing.rotation.x = -Math.PI / 2;
    haloRing.position.y = 0.015;
    this.sapphireGroup.add(haloRing);
  }

  private buildRampFirePaths(): void {
    // Soft glowing ember/flame sprite texture for fire path & Finale particles
    const flameCanvas = document.createElement('canvas');
    flameCanvas.width = 64;
    flameCanvas.height = 64;
    const fctx = flameCanvas.getContext('2d');
    if (fctx) {
      const grad = fctx.createRadialGradient(32, 32, 3, 32, 32, 30);
      grad.addColorStop(0, 'rgba(255, 252, 220, 1)');
      grad.addColorStop(0.32, 'rgba(255, 168, 42, 0.92)');
      grad.addColorStop(0.68, 'rgba(255, 72, 14, 0.45)');
      grad.addColorStop(1, 'rgba(255, 40, 0, 0)');
      fctx.fillStyle = grad;
      fctx.fillRect(0, 0, 64, 64);
    }
    const flameTex = new THREE.CanvasTexture(flameCanvas);
    flameTex.colorSpace = THREE.SRGBColorSpace;

    // Sharp glowing fire chevron shape pointing along local -Z
    const chevShape = new THREE.Shape();
    chevShape.moveTo(0, 0.46);
    chevShape.lineTo(0.46, -0.22);
    chevShape.lineTo(0.24, -0.34);
    chevShape.lineTo(0, 0.08);
    chevShape.lineTo(-0.24, -0.34);
    chevShape.lineTo(-0.46, -0.22);
    chevShape.closePath();
    const chevGeo = new THREE.ShapeGeometry(chevShape);

    const specs: Array<{
      id: 'sheriff' | 'timberline' | 'roadhouse';
      spline: Array<{ x: number; y: number; z: number }>;
      entryLead: Array<{ x: number; y: number; z: number }>;
      light: THREE.PointLight;
      baseLightColor: number;
    }> = [
      {
        id: 'sheriff',
        spline: RAMP_SPLINE,
        entryLead: [
          { x: -3.25, y: 0.05, z: -0.35 },
          { x: -3.52, y: 0.06, z: -1.95 },
        ],
        light: this.sheriffRampLight,
        baseLightColor: 0x52e0ff,
      },
      {
        id: 'timberline',
        spline: TIMBERLINE_RAMP_SPLINE,
        entryLead: [
          { x: 1.55, y: 0.05, z: 0.15 },
          { x: 1.92, y: 0.06, z: -1.35 },
        ],
        light: this.timberlineRampLight,
        baseLightColor: 0xffc248,
      },
      {
        id: 'roadhouse',
        spline: ROADHOUSE_RAMP_SPLINE,
        entryLead: [
          { x: -5.45, y: 0.05, z: 0.15 },
          { x: -6.02, y: 0.06, z: -1.2 },
        ],
        light: this.roadhouseRampLight,
        baseLightColor: 0xff4da6,
      },
    ];

    for (const spec of specs) {
      const group = new THREE.Group();
      group.visible = false;
      this.tableGroup.add(group);

      const fullPts = [...spec.entryLead, ...spec.spline].map((p) => new THREE.Vector3(p.x, p.y, p.z));
      const curve = new THREE.CatmullRomCurve3(fullPts);

      // 11 glowing fire chevrons chasing along the approach & ramp path
      const chevrons: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number }> = [];
      const chevCount = 11;
      for (let i = 0; i < chevCount; i++) {
        const t = i / (chevCount - 1);
        const pos = curve.getPoint(t);
        const tangent = curve.getTangent(t).normalize();
        const mat = new THREE.MeshBasicMaterial({
          color: 0xff9228,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const mesh = new THREE.Mesh(chevGeo, mat);
        mesh.position.set(pos.x, pos.y + 0.09, pos.z);
        mesh.rotation.order = 'YXZ';
        mesh.rotation.x = -Math.PI / 2;
        mesh.rotation.y = Math.atan2(-tangent.x, -tangent.z);
        mesh.scale.setScalar(i < 2 ? 1.15 : 0.85);
        group.add(mesh);
        chevrons.push({ mesh, mat, phase: i * 0.55 });
      }

      // 36 flickering ember/flame particles rising along the ramp spline
      const emberCount = 36;
      const positions = new Float32Array(emberCount * 3);
      const emberBase = new Float32Array(emberCount * 3);
      const emberPhases = new Float32Array(emberCount);
      for (let i = 0; i < emberCount; i++) {
        const t = Math.random();
        const p = curve.getPoint(t);
        const bx = p.x + (Math.random() - 0.5) * 0.65;
        const by = p.y + 0.08;
        const bz = p.z + (Math.random() - 0.5) * 0.65;
        emberBase[i * 3] = bx;
        emberBase[i * 3 + 1] = by;
        emberBase[i * 3 + 2] = bz;
        positions[i * 3] = bx;
        positions[i * 3 + 1] = by;
        positions[i * 3 + 2] = bz;
        emberPhases[i] = Math.random() * Math.PI * 2;
      }
      const emberGeo = new THREE.BufferGeometry();
      emberGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const emberMat = new THREE.PointsMaterial({
        map: flameTex,
        color: 0xff9228,
        size: 0.48,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const embers = new THREE.Points(emberGeo, emberMat);
      group.add(embers);

      this.rampFirePaths.set(spec.id, {
        group,
        chevrons,
        embers,
        emberBase,
        emberPhases,
        emberMat,
        light: spec.light,
        baseLightColor: spec.baseLightColor,
      });
    }

    // Finale Jackpot Multiball table-wide rising ember field (reuses stageNeonCyanLight & stageNeonMagentaLight)
    const finaleCount = 64;
    const fPos = new Float32Array(finaleCount * 3);
    this.finaleEmberBase = new Float32Array(finaleCount * 3);
    this.finaleEmberPhases = new Float32Array(finaleCount);
    for (let i = 0; i < finaleCount; i++) {
      const bx = -6.8 + Math.random() * 13.6;
      const by = 0.25 + Math.random() * 0.5;
      const bz = -13.5 + Math.random() * 23.0;
      this.finaleEmberBase[i * 3] = bx;
      this.finaleEmberBase[i * 3 + 1] = by;
      this.finaleEmberBase[i * 3 + 2] = bz;
      fPos[i * 3] = bx;
      fPos[i * 3 + 1] = by;
      fPos[i * 3 + 2] = bz;
      this.finaleEmberPhases[i] = Math.random() * Math.PI * 2;
    }
    const finaleGeo = new THREE.BufferGeometry();
    finaleGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
    this.finaleEmberMat = new THREE.PointsMaterial({
      map: flameTex,
      color: 0xffa638,
      size: 0.56,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.finaleEmbers = new THREE.Points(finaleGeo, this.finaleEmberMat);
    this.finaleEmbers.visible = false;
    this.tableGroup.add(this.finaleEmbers);
  }

  public syncAndRender(dt: number, state: PinballState): void {
    this.elapsed += dt;

    // Sync ball meshes + crisp contact shadows + controlled motion trails
    const isGoldBall = state.mode === 'golden_pearl' || state.goldenPearlSpaceTimer > 0;
    const activeBallMat = isGoldBall ? this.goldBallMat : this.ballMat;
    const trailColor = isGoldBall ? 0xf2b844 : state.nightShiftActive ? 0xeba44c : 0x5ec8f5;
    const activeIds = this.activeBallIds;
    activeIds.clear();
    for (const b of this.physics.balls) {
      activeIds.add(b.id);
      let mesh = this.ballMeshes.get(b.id);
      if (!mesh) {
        mesh = new THREE.Mesh(this.ballGeo, activeBallMat);
        mesh.castShadow = true;
        this.tableGroup.add(mesh);
        this.ballMeshes.set(b.id, mesh);
      } else if (mesh.material !== activeBallMat) {
        mesh.material = activeBallMat;
      }
      mesh.position.set(b.x, b.y, b.z);

      // Contact shadow directly underneath ball on playfield
      let shadow = this.ballShadows.get(b.id);
      if (!shadow) {
        shadow = new THREE.Mesh(this.ballShadowGeo, this.ballShadowMat);
        shadow.rotation.x = -Math.PI / 2;
        this.tableGroup.add(shadow);
        this.ballShadows.set(b.id, shadow);
      }
      const heightAboveFloor = Math.max(0, b.y - TABLE_BOUNDS.ballRadius);
      shadow.position.set(b.x, 0.026, b.z);
      const shScale = 1.0 + heightAboveFloor * 0.25;
      shadow.scale.set(shScale, shScale, 1);

      // Controlled fading trail (6 nodes behind moving ball, zero per-frame allocations)
      let trailObj = this.ballTrails.get(b.id);
      if (!trailObj) {
        const meshes: THREE.Mesh[] = [];
        for (let t = 0; t < 6; t++) {
          const tMat = new THREE.MeshBasicMaterial({
            color: trailColor,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          const tm = new THREE.Mesh(this.ballTrailGeo, tMat);
          tm.visible = false;
          this.tableGroup.add(tm);
          meshes.push(tm);
        }
        const history: Array<{ x: number; y: number; z: number }> = [];
        for (let t = 0; t < 7; t++) {
          history.push({ x: b.x, y: b.y, z: b.z });
        }
        trailObj = { meshes, history };
        this.ballTrails.set(b.id, trailObj);
      }
      const speed = Math.hypot(b.vx, b.vz);
      const hist = trailObj.history;
      for (let t = hist.length - 1; t > 0; t--) {
        hist[t].x = hist[t - 1].x;
        hist[t].y = hist[t - 1].y;
        hist[t].z = hist[t - 1].z;
      }
      hist[0].x = b.x;
      hist[0].y = b.y;
      hist[0].z = b.z;
      for (let t = 0; t < trailObj.meshes.length; t++) {
        const tm = trailObj.meshes[t];
        const pt = hist[t + 1];
        const tMat = tm.material as THREE.MeshBasicMaterial;
        if (pt && speed > 5.0) {
          const frac = 1 - t / trailObj.meshes.length;
          tm.visible = true;
          tm.position.set(pt.x, pt.y, pt.z);
          tm.scale.setScalar(0.28 + frac * 0.48);
          tMat.color.setHex(trailColor);
          tMat.opacity = Math.min(0.28, (speed / 38) * 0.25) * frac;
        } else {
          tm.visible = false;
        }
      }
    }
    for (const [id, mesh] of this.ballMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.tableGroup.remove(mesh);
        this.ballMeshes.delete(id);
        const sh = this.ballShadows.get(id);
        if (sh) {
          this.tableGroup.remove(sh);
          this.ballShadows.delete(id);
        }
        const tr = this.ballTrails.get(id);
        if (tr) {
          for (const tm of tr.meshes) {
            this.tableGroup.remove(tm);
            (tm.material as THREE.Material).dispose();
          }
          this.ballTrails.delete(id);
        }
      }
    }

    // Backglass Locked Balls display & Temporary Outlane Saver Posts sync (each side retracts cleanly when inactive/hit!)
    this.updateBackglassLocks(state.treeLocks, state.mirrorLocks);
    const postScale = this.physics.outlanePostRadius / 0.24;
    for (let i = 0; i < this.outlanePostMeshes.length; i++) {
      const pm = this.outlanePostMeshes[i];
      const active = Boolean(this.physics.outlanePostsActive[i]);
      const targetY = active ? 0.28 : -0.46;
      pm.position.y += (targetY - pm.position.y) * Math.min(1, dt * 18);
      pm.visible = pm.position.y > -0.34;
      pm.scale.set(postScale, 1, postScale);
    }

    // Sync flippers
    for (const f of this.physics.flippers) {
      const pivot = this.flipperPivots.get(f.id);
      if (pivot) pivot.rotation.y = -f.angle;
    }

    // Sync bumpers neon glow, scale pop, floor halo & ringing telephone handset rattle on hit!
    for (const b of this.physics.bumpers) {
      const entry = this.bumperMeshes.get(b.id);
      if (!entry) continue;
      const scale = 1 + b.hitFlash * 0.20;
      entry.group.scale.set(scale, 1 + b.hitFlash * 0.14, scale);
      entry.ringMat.emissiveIntensity = 0.44 + Math.sin(this.elapsed * 3.4 + b.x) * 0.08 + b.hitFlash * 1.1;
      if (entry.haloMat) {
        entry.haloMat.opacity = Math.min(1.0, 0.42 + b.hitFlash * 0.58);
      }
      if (entry.phoneProp) {
        // Vigorous rotary telephone ring rattle & bounce when struck!
        entry.phoneProp.position.y = 0.72 + b.hitFlash * 0.18 * Math.abs(Math.sin(this.elapsed * 48));
        entry.phoneProp.rotation.z = b.hitFlash > 0.01 ? Math.sin(this.elapsed * 56) * 0.32 * b.hitFlash : 0;
      }
    }

    // Sync drop targets (physically drop completely below playfield & disappear when hit!)
    for (const dtgt of this.physics.dropTargets) {
      const entry = this.dropTargetMeshes.get(dtgt.id);
      if (!entry) continue;
      const upY = entry.is3D ? (entry.baseY ?? 0.02) : 0.34;
      const downY = entry.is3D ? -0.92 : -0.46;
      const hideThresh = entry.is3D ? -0.72 : -0.36;
      const targetY = dtgt.down ? downY : upY;
      entry.mesh.position.y += (targetY - entry.mesh.position.y) * Math.min(1, dt * 16);
      entry.mesh.visible = entry.mesh.position.y > hideThresh;
      const treePulse =
        dtgt.zone === 'tree' && state.mode !== 'owl_swarm'
          ? 0.42 + Math.sin(this.elapsed * 4.2) * 0.16
          : dtgt.down
            ? 0.04
            : dtgt.popupOnly
              ? 0.44 + Math.sin(this.elapsed * 5.2 + dtgt.x) * 0.16
              : 0.30;
      if (entry.is3D && entry.mats && entry.baseEmissives) {
        for (let i = 0; i < entry.mats.length; i++) {
          entry.mats[i].emissiveIntensity = entry.baseEmissives[i] + dtgt.hitFlash * 1.1;
        }
        entry.mat.emissiveIntensity = 0.52 + treePulse * 0.6 + dtgt.hitFlash * 1.4;
      } else {
        entry.mat.emissiveIntensity = treePulse + dtgt.hitFlash * 1.25;
      }
    }

    // Sync locked ball orbs nestled in the Forest Pine cradles
    for (let i = 0; i < this.lockedTreeBallMeshes.length; i++) {
      const orb = this.lockedTreeBallMeshes[i];
      const show = i < state.treeLocks;
      orb.visible = show;
      if (show) {
        orb.position.y = TABLE_BOUNDS.ballRadius + 0.14 + Math.sin(this.elapsed * 3.5 + i * 1.3) * 0.06;
      }
    }

    // Sync locked ball orbs orbiting the Velvet Mirror Portal
    for (let i = 0; i < this.lockedMirrorBallMeshes.length; i++) {
      const orb = this.lockedMirrorBallMeshes[i];
      const show = i < state.mirrorLocks;
      orb.visible = show;
      if (show) {
        const ang = this.elapsed * 2.2 + i * ((Math.PI * 2) / Math.max(1, state.mirrorLocks));
        orb.position.set(
          PORTAL_POS.x + Math.cos(ang) * (PORTAL_POS.radius * 0.72),
          0.48 + Math.sin(this.elapsed * 4.0 + i) * 0.08,
          PORTAL_POS.z + Math.sin(ang) * (PORTAL_POS.radius * 0.72)
        );
      }
    }

    // Sync standup targets (3D clue & side-room targets physically drop & disappear when hit!)
    const mealsGlow = state.mealsOnWheelsTimer > 0 ? 0.38 + Math.sin(this.elapsed * 9.0) * 0.18 : 0;
    for (const stgt of this.physics.standupTargets) {
      const entry = this.standupMeshes.get(stgt.id);
      if (!entry) continue;
      if (stgt.disappearsOnHit || stgt.zone === 'school') {
        const downY = entry.is3D ? -0.90 : -0.44;
        const hideThresh = entry.is3D ? -0.70 : -0.34;
        const targetY = stgt.down ? downY : entry.baseY;
        entry.mesh.position.y += (targetY - entry.mesh.position.y) * Math.min(1, dt * 16);
        entry.mesh.visible = entry.mesh.position.y > hideThresh;
      }
      if (entry.is3D && entry.mats && entry.baseEmissives) {
        const litBoost = stgt.zone === 'diner_wall' && stgt.lit ? 0.42 : 0;
        for (let i = 0; i < entry.mats.length; i++) {
          entry.mats[i].emissiveIntensity =
            entry.baseEmissives[i] + litBoost + mealsGlow * 0.5 + stgt.hitFlash * 1.35;
        }
        entry.mat.emissiveIntensity = (stgt.lit ? 0.95 : 0.58) + mealsGlow + stgt.hitFlash * 1.65;
        if (stgt.zone === 'diner_wall') {
          const pop = 1.0 + stgt.hitFlash * 0.16;
          entry.mesh.scale.set(pop, pop, pop);
          entry.mesh.position.y = entry.baseY + stgt.hitFlash * 0.08;
        }
      } else {
        entry.mat.emissiveIntensity = (stgt.lit ? 0.55 : 0.28) + mealsGlow + stgt.hitFlash * 1.25;
      }
    }

    // Back-Left Rotating Bookshelf smooth swing open/close into Secret Timber Study
    const anyBallInStudy = this.physics.balls.some((b) => !b.pendingRemoval && b.x < -7.1 && b.z < -6.8);
    const targetBookshelfAngle = state.bookshelfOpenTimer > 0 || anyBallInStudy ? 1.42 : 0.0;
    this.bookshelfOpenAngle += (targetBookshelfAngle - this.bookshelfOpenAngle) * Math.min(1, dt * 6.5);
    this.bookshelfPivot.rotation.y = -Math.PI / 2 + this.bookshelfOpenAngle;
    this.studyLight.intensity =
      state.bookshelfOpenTimer > 0 || anyBallInStudy
        ? 30 + Math.sin(this.elapsed * 4.0) * 5
        : 12;

    // Sync rollover lanes (high-contrast P-I-E inserts + Sawmill Orbit + Upper Clue Loop)
    const ballInShooterForPie = this.physics.hasBallInShooter();
    const skillPulseActive = ballInShooterForPie || state.skillShotTimer > 0;
    for (const rl of this.physics.rolloverLanes) {
      const pieVis = this.pieRolloverVisuals.get(rl.id);
      if (pieVis) {
        if (pieVis.wasLit !== rl.lit) {
          pieVis.wasLit = rl.lit;
          const tex = rl.lit ? pieVis.litTex : pieVis.unlitTex;
          pieVis.mat.map = tex;
          pieVis.mat.emissiveMap = tex;
        }
        if (rl.lit) {
          const glowPulse = 0.5 + 0.5 * Math.sin(this.elapsed * 6.5 + rl.x);
          pieVis.mat.color.setHex(0xffffff);
          pieVis.mat.emissive.setHex(0xffc93c);
          pieVis.mat.emissiveIntensity = 1.65 + glowPulse * 0.40 + rl.hitFlash * 1.4;
          pieVis.haloMesh.visible = true;
          pieVis.haloMat.opacity = 0.62 + glowPulse * 0.28;
          pieVis.haloMesh.scale.setScalar(1.0 + glowPulse * 0.08);
        } else {
          pieVis.mat.color.setHex(0x88786a);
          pieVis.mat.emissive.setHex(0x4a3418);
          pieVis.mat.emissiveIntensity =
            (skillPulseActive ? 0.16 + Math.sin(this.elapsed * 6.0 + rl.x) * 0.06 : 0.06) + rl.hitFlash * 1.1;
          pieVis.haloMesh.visible = false;
        }
        continue;
      }
      const entry = this.rolloverMeshes.get(rl.id);
      if (!entry) continue;
      if (rl.oncePerBall && rl.lit) {
        entry.mat.emissiveIntensity = 0.05 + rl.hitFlash * 1.2;
      } else {
        const pulse = rl.lit ? 0.68 : 0.2 + Math.sin(this.elapsed * 3.5) * 0.08;
        entry.mat.emissiveIntensity = pulse + mealsGlow + rl.hitFlash * 1.2;
      }
    }

    // Sync 2 hideaway scoops
    for (const hw of this.physics.hideaways) {
      const entry = this.hideawayMeshes.get(hw.id);
      if (!entry) continue;
      entry.mat.emissiveIntensity = 0.35 + Math.sin(this.elapsed * 3.2) * 0.12 + mealsGlow + hw.hitFlash * 1.3;
    }

    // Plunger pullback animation + spring compression + glowing shooter-lane power bar + eye-guidance beacon
    const pull = Math.max(0, Math.min(1, state.plungerCharge));
    this.plungerRod.position.z = 12.85 + pull * 1.45;
    if (this.plungerSpringMesh) {
      this.plungerSpringMesh.scale.y = Math.max(0.28, 1.0 - pull * 0.62);
      this.plungerSpringMesh.position.z = 12.1 + pull * 0.55;
    }
    if (this.plungerPowerFillMesh) {
      const mat = this.plungerPowerFillMesh.material as THREE.MeshBasicMaterial;
      this.plungerPowerFillMesh.visible = pull > 0.01;
      this.plungerPowerFillMesh.scale.y = Math.max(0.02, pull);
      this.plungerPowerFillMesh.position.z = 11.67 - pull * 1.02;
      mat.color.setHex(pull < 0.42 ? 0x52e69c : pull < 0.78 ? 0xffc848 : 0xff4c58);
    }

    const showLauncherBeacon = state.screen === 'playing' && !state.howToPlayOpen && ballInShooterForPie;
    this.shooterBeaconGroup.visible = showLauncherBeacon;
    if (showLauncherBeacon) {
      const urgent = state.shooterAutoLaunchIn > 0 && state.shooterAutoLaunchIn < 1.8;
      const freq = urgent ? 14.0 : 6.5;
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * freq);
      const col = urgent ? 0xff7c38 : 0xffd95c;
      if (this.shooterBeaconRingMat) {
        this.shooterBeaconRingMat.color.setHex(col);
        this.shooterBeaconRingMat.opacity = 0.48 + pulse * 0.50;
      }
      for (let i = 0; i < this.shooterChevronMats.length; i++) {
        const wave = 0.5 + 0.5 * Math.sin(this.elapsed * (urgent ? 12.0 : 7.0) - i * 1.15);
        this.shooterChevronMats[i].color.setHex(col);
        this.shooterChevronMats[i].opacity = 0.22 + wave * 0.72;
      }
      if (this.shooterBeaconLight) {
        this.shooterBeaconLight.color.setHex(col);
        this.shooterBeaconLight.intensity = 10.0 + pulse * 10.0;
      }
    } else if (this.shooterBeaconLight) {
      this.shooterBeaconLight.intensity = 0;
    }

    // Mirror-Ball Portal (shimmers brightly when MYSTERY is spelled or Mirror Lock is lit)
    const mirrorLit =
      state.mysteryPortalOpen || state.mirrorSeals > state.mirrorLocks || state.mode === 'mirror_multiball';
    this.portalDisc.rotation.z = this.elapsed * (mirrorLit ? 2.4 : 0.45);
    this.portalDiscMat.opacity = mirrorLit ? 0.72 : 0.24;
    this.portalDiscMat.color.setHex(mirrorLit ? 0x6ce0ff : 0x3b5362);
    this.portalRingMat.emissiveIntensity = mirrorLit
      ? 0.95 + Math.sin(this.elapsed * 5.5) * 0.25
      : 0.18;

    // Railcar gentle rock on hit & subtle roll along the tightened right-side siding
    this.railcarShake = Math.max(0, this.railcarShake - dt * 2.8);
    this.railcarGroup.rotation.z = Math.sin(this.elapsed * 28) * this.railcarShake * 0.08;
    this.railcarGroup.position.x = 10.1 + Math.sin(this.elapsed * 0.45) * 0.16;

    // Left-Side 777 Slot Machine reel spin & light
    this.slotShake = Math.max(0, this.slotShake - dt * 3.2);
    this.slotMachineGroup.rotation.z = Math.sin(this.elapsed * 32) * this.slotShake * 0.04;
    const spinning = state.slotSpinTimer > 0;
    for (let i = 0; i < this.slotReels.length; i++) {
      const reel = this.slotReels[i];
      if (i < state.slotSevens) {
        // Locked cleanly on '7' facing forward
        const targetRot = 0.0;
        reel.rotation.x += (targetRot - reel.rotation.x) * Math.min(1, dt * 14);
      } else if (spinning) {
        reel.rotation.x += dt * (18.0 + i * 4.5);
      } else {
        // Resting on non-7 symbol
        const restRot = Math.PI * 0.5 + i * 0.55;
        reel.rotation.x += (restRot - reel.rotation.x) * Math.min(1, dt * 6);
      }
    }
    this.slotMachineLight.intensity =
      state.slotSevens >= 3 || state.ballSaveTimer > 0
        ? 30 + Math.sin(this.elapsed * 9) * 8
        : spinning
          ? 24
          : 15;

    // Illuminated BALL SAVE insert between lower flippers
    if (this.ballSaveMat) {
      this.ballSaveMat.emissiveIntensity =
        state.ballSaveTimer > 0 ? 1.15 + Math.sin(this.elapsed * 10) * 0.35 : 0.1;
    }

    // Meals on Wheels edge-shot availability glow (dims once claimed on this ball)
    const mealsActive = state.mealsOnWheelsTimer > 0;
    if (this.mealsEdgeMat) {
      if (mealsActive) {
        this.mealsEdgeMat.emissiveIntensity = 1.1 + Math.sin(this.elapsed * 8) * 0.3;
      } else if (state.mealsOnWheelsUsedThisBall) {
        this.mealsEdgeMat.emissiveIntensity = 0.05;
      } else {
        this.mealsEdgeMat.emissiveIntensity = 0.42 + Math.sin(this.elapsed * 3.5) * 0.12;
      }
    }

    // Pop-Up Lodge Furniture (Chair, Floor Lamp, Marble Statue — ONLY visible/up during Lodge / special modes!)
    for (const lf of this.physics.lodgeFurniture) {
      const entry = this.lodgeFurnitureGroups.get(lf.id);
      if (!entry) continue;
      const targetY = state.lodgeFurnitureActive ? 0.02 : -1.2;
      entry.group.position.y += (targetY - entry.group.position.y) * Math.min(1, dt * 9.5);
      entry.group.visible = entry.group.position.y > -0.95;
      const hitBounce = 1 + lf.hitFlash * 0.22;
      entry.group.scale.setScalar(hitBounce);
      entry.ringMat.opacity = state.lodgeFurnitureActive
        ? lf.hit
          ? 0.85
          : 0.48 + Math.sin(this.elapsed * 6) * 0.18
        : 0.08;
      entry.ringMat.color.setHex(lf.hit ? 0xffd766 : 0xd93850);
    }

    // Special Clue-Chain Props (Cedar Log, Field Notebook, Glazed Donut)
    for (const [id, entry] of this.cluePropGroups.entries()) {
      const standup = this.physics.standupTargets.find((st) => st.zone === id);
      const clearedThisBall = Boolean(standup?.disappearsOnHit && standup?.down);
      const collected = state.clueChainSteps.includes(id);
      entry.group.position.y = 0.04 + (collected && !clearedThisBall ? 0.06 + Math.sin(this.elapsed * 4.5) * 0.03 : 0);
      entry.ringMat.opacity = clearedThisBall
        ? 0.12
        : collected
          ? 0.85
          : 0.4 + Math.sin(this.elapsed * 3.8) * 0.15;
    }

    // Golden Pearl in the Lodge (rises and glows invitingly during Multiball)
    if (state.goldenPearlAvailable) {
      this.goldenPearlGroup.visible = true;
      this.goldenPearlOrb.position.y = 0.56 + Math.sin(this.elapsed * 4.5) * 0.14;
      this.goldenPearlGroup.rotation.y = this.elapsed * 1.6;
      this.goldenPearlLight.intensity = 22 + Math.sin(this.elapsed * 6.0) * 6;
    } else {
      this.goldenPearlGroup.visible = false;
      this.goldenPearlLight.intensity = 0;
    }

    // Update 3D Round Analog Town Clock dial & smoothly animate hour/minute hands (glows cyan/gold at 2:37 & 3:17!)
    const isPortalTime = state.clockMinutes === 157 || state.clockMinutes === 197;
    if (this.lastClockMinutes !== state.clockMinutes) {
      this.lastClockMinutes = state.clockMinutes;
      this.redrawClockFace(state.clockMinutes, isPortalTime);
    }
    const diffMin = state.clockMinutes - this.clockDisplayMinutes;
    if (Math.abs(diffMin) > 25) {
      this.clockDisplayMinutes = state.clockMinutes;
    } else {
      this.clockDisplayMinutes += diffMin * Math.min(1, dt * 6.0);
    }
    const animHrs = (this.clockDisplayMinutes / 60) % 12;
    const animMins = this.clockDisplayMinutes % 60;
    this.clockHourHand.rotation.z = -(animHrs / 12) * Math.PI * 2;
    this.clockMinuteHand.rotation.z = -(animMins / 60) * Math.PI * 2;
    if (this.clockMat) {
      this.clockMat.emissiveIntensity = isPortalTime ? 1.15 + Math.sin(this.elapsed * 8.0) * 0.35 : 0.72;
    }

    // Dynamic Skill-Shot & Combo Ramp Lighting Director (guides players to lit ramps & targets!)
    const stagePerforming = state.stageSingerTimer > 0;
    const ballInShooter = this.physics.hasBallInShooter();
    const skillZoneLit = ballInShooter || state.skillShotTimer > 0;
    const comboHot = state.rampComboTimer > 0 || state.upperSkillShotTimer > 0 || state.shotComboMultiplier >= 2;
    const sheriffLit = comboHot || state.sheriffLoops % 3 === 2;
    const timberLit = comboHot || state.upperSkillShotTimer > 0 || state.mode === 'lodge_escape';
    const stageRampLit = state.shotComboMultiplier >= 2 && state.stageSingerTimer <= 0;

    // Highlight active Skill Shot targets on the back arch when plunging or during skillShotTimer!
    const skillZones = TableScene.SKILL_ZONES;
    const extraBallReady = state.clockPortalsOpened >= state.extraBallClockRequired;
    for (const stgt of this.physics.standupTargets) {
      const entry = this.standupMeshes.get(stgt.id);
      if (!entry) continue;
      if (skillZoneLit && skillZones.has(stgt.zone)) {
        entry.mat.emissiveIntensity = Math.max(entry.mat.emissiveIntensity, 0.48 + Math.sin(this.elapsed * 7.5 + stgt.x) * 0.18);
      } else if (stgt.zone === 'tracker' || stgt.zone === 'whisperer') {
        entry.mat.emissiveIntensity = Math.max(
          entry.mat.emissiveIntensity,
          extraBallReady ? 0.65 + Math.sin(this.elapsed * 9.0) * 0.20 : 0.36 + Math.sin(this.elapsed * 3.5) * 0.10
        );
      }
    }

    // P-I-E rollover lanes manage their own high-contrast unlit/lit state above.

    // Dynamic Ramp Rails, Arches, Signs & Entry Point Lights
    const syncRampGlow = (
      id: 'sheriff' | 'timberline' | 'roadhouse',
      light: THREE.PointLight,
      active: boolean,
      baseIntensity: number,
      hotIntensity: number
    ) => {
      const vis = this.rampVisuals.get(id);
      const pulse = active ? 0.5 + 0.5 * Math.sin(this.elapsed * 7.2) : 0;
      light.intensity = stagePerforming ? 0.5 : active ? hotIntensity + pulse * 3.5 : baseIntensity;
      if (vis) {
        vis.railMat.emissiveIntensity = active ? 0.36 + pulse * 0.20 : 0.10;
        vis.floorMat.emissiveIntensity = active ? 0.22 + pulse * 0.12 : 0.06;
        if (vis.archMat) vis.archMat.emissiveIntensity = active ? 0.42 + pulse * 0.20 : 0.18;
        if (vis.signMat) vis.signMat.emissiveIntensity = active ? 0.48 + pulse * 0.18 : 0.24;
      }
    };
    syncRampGlow('sheriff', this.sheriffRampLight, sheriffLit, 2.2, 8.5);
    syncRampGlow('timberline', this.timberlineRampLight, timberLit, 2.2, 8.5);
    syncRampGlow('roadhouse', this.roadhouseRampLight, stageRampLit, 1.8, 7.5);
    this.skillShotLight.intensity = stagePerforming ? 0 : skillZoneLit ? 9.5 + Math.sin(this.elapsed * 6.5) * 2.5 : 0;

    // Keep secondary shot chevrons subtle so the SINGLE flashing Next-Goal Arrow stands out cleanly
    for (const arrow of this.shotArrows) {
      if (arrow.kind === 'pearl') {
        arrow.mesh.visible = state.goldenPearlAvailable;
        arrow.mat.opacity = state.goldenPearlAvailable ? 0.55 : 0.0;
      } else {
        arrow.mat.opacity = 0.08;
      }
    }

    // Single Flashing Next-Goal Arrow pointing straight at the #1 active objective!
    if (this.nextGoalArrowMat) {
      const spec = TableScene.GOAL_SPECS[state.nextGoal] ?? TableScene.GOAL_SPECS.lodge_escape;
      const flash = 0.5 + 0.5 * Math.sin(this.elapsed * 9.5);
      const bob = Math.sin(this.elapsed * 6.5) * 0.24;
      this.nextGoalArrowGroup.visible = state.screen === 'playing';
      this.nextGoalArrowGroup.position.set(
        spec.x - Math.sin(spec.rotY) * bob,
        0.065,
        spec.z - Math.cos(spec.rotY) * bob
      );
      this.nextGoalArrowGroup.rotation.y = spec.rotY;
      this.nextGoalArrowGroup.scale.setScalar(0.95 + flash * 0.24);
      this.nextGoalArrowMat.color.setHex(spec.color);
      this.nextGoalArrowMat.opacity = 0.48 + flash * 0.52;
    }

    // Creeping Mountain Pass Darkness ("IT") rolling steam/mist across playfield
    if (state.itSpiritActive) {
      this.itMistGroup.visible = true;
      for (const m of this.itMistPlanes) {
        m.mesh.position.x = m.baseX + Math.sin(this.elapsed * m.speed + m.phase) * 2.1;
        m.mesh.position.z = m.baseZ + Math.cos(this.elapsed * (m.speed * 0.7) + m.phase) * 0.85;
        m.mat.opacity = Math.min(0.62, m.mat.opacity + dt * 0.55);
      }
    } else if (this.itMistGroup.visible) {
      let anyVisible = false;
      for (const m of this.itMistPlanes) {
        m.mat.opacity = Math.max(0, m.mat.opacity - dt * 0.8);
        if (m.mat.opacity > 0.01) anyVisible = true;
      }
      if (!anyVisible) this.itMistGroup.visible = false;
    }

    // Feature #9: Outer Space Lavender Purple Neon Sea + Tower transformation
    const spaceActive = state.goldenPearlSpaceTimer > 0;
    this.lavenderSpaceGroup.visible = spaceActive;
    if (spaceActive) {
      const seaPos = this.lavenderSeaGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < seaPos.count; i++) {
        const vx = seaPos.getX(i);
        const vy = seaPos.getY(i);
        const wave =
          Math.sin(vx * 0.14 + this.elapsed * 1.8) * 0.75 +
          Math.cos(vy * 0.16 + this.elapsed * 1.4) * 0.65;
        seaPos.setZ(i, this.lavenderSeaBaseZ[i] + wave);
      }
      seaPos.needsUpdate = true;
      this.lavenderTowerGroup.rotation.y = this.elapsed * 0.22;
      this.lavenderTowerGroup.position.y = -2.2 + Math.sin(this.elapsed * 1.1) * 0.35;
      this.spaceStars.rotation.y = this.elapsed * 0.03;
    }

    // Coffee skill shot beacon & mug gentle spin
    const coffeeLit = skillZoneLit || state.coffeeMultiplier > 1;
    this.coffeeBeacon.scale.setScalar(coffeeLit ? 1.06 + Math.sin(this.elapsed * 6.5) * 0.12 : 0.92);
    this.coffeeModelGroup.rotation.y = this.elapsed * (coffeeLit ? 1.5 : 0.4);

    // Big Floating Diner Pie 2X hover & warm incandescent glow above the Pinecrest Diner sign on the right side!
    const pieTimeActive = state.pieTimeTimer > 0;
    this.pieTimeBlend += ((pieTimeActive ? 1 : 0) - this.pieTimeBlend) * Math.min(1, dt * 5.0);
    const pieLit = pieTimeActive || state.pieDoubleTimer > 0 || state.dinerTargetsLit > 0;
    if (pieTimeActive) {
      this.pieModelGroup.rotation.y += dt * 1.75;
      this.pieModelGroup.position.y = 2.95 + Math.sin(this.elapsed * 2.2) * 0.12;
      this.pieModelGroup.scale.setScalar(1.0 + this.pieTimeBlend * 0.32 + Math.sin(this.elapsed * 2.6) * 0.03);
    } else {
      this.pieModelGroup.rotation.y = this.elapsed * (pieLit ? 2.4 : 0.65);
      this.pieModelGroup.position.y = 2.75 + Math.sin(this.elapsed * 2.2) * 0.14;
      this.pieModelGroup.scale.setScalar(1.0 + this.pieTimeBlend * 0.32);
    }
    this.pieGlowRing.scale.setScalar(
      pieTimeActive
        ? 1.32 + Math.sin(this.elapsed * 4.5) * 0.08
        : pieLit
          ? 1.14 + Math.sin(this.elapsed * 7) * 0.08
          : 0.95
    );
    this.pieGlowRingMat.color.setHex(pieTimeActive ? 0xffc86a : pieLit ? 0xffa852 : 0xc4644c);
    this.dinerLight.intensity = pieTimeActive ? 0.4 : pieLit ? 12.5 + Math.sin(this.elapsed * 8) * 2.5 : 9.0;
    this.pieSpotlight.intensity = pieTimeActive ? 310 + Math.sin(this.elapsed * 3.4) * 20 : 0;
    this.pieSpotCone.visible = pieTimeActive;
    this.pieSpotlightFill.intensity = pieTimeActive ? 28 + Math.sin(this.elapsed * 3.4) * 3.5 : 0;
    this.dinerDancerLight.intensity = pieTimeActive ? 24 + Math.sin(this.elapsed * 2.8) * 3.0 : 0;

    // Mystery beacon slow rotation (pauses during PIE TIME)
    if (!pieTimeActive) {
      this.mysteryBeacon.rotation.z = -this.elapsed * 1.0;
    }

    // Sawmill animated waterwheel & periodic spinning circular sawblades (pauses during PIE TIME)
    if (!pieTimeActive) {
      if (this.sawmillWaterWheel) {
        this.sawmillWaterWheel.rotation.x = this.elapsed * 0.85;
      }
      this.sawbladeSpinBurst = Math.max(0, this.sawbladeSpinBurst - dt);
      const periodicSawOn = (this.elapsed % 7.5) < 3.6;
      const sawSpeed = this.sawbladeSpinBurst > 0 ? 15.0 : periodicSawOn ? 7.8 : 0.0;
      if (this.sawmillBlade) {
        this.sawmillBlade.rotation.x -= dt * sawSpeed;
      }
      if (this.sawbladePropGroup.children.length > 0) {
        this.sawbladePropGroup.children[0].rotation.z -= dt * sawSpeed;
      }
    }

    // Swaying Hanging Stoplight over the center ramp area (pauses during PIE TIME)
    if (!pieTimeActive) {
      this.stoplightHitFlash = Math.max(0, this.stoplightHitFlash - dt * 2.4);
      const springAcc = -14.0 * this.stoplightSwingAngle - 2.6 * this.stoplightSwingVel;
      this.stoplightSwingVel += springAcc * dt;
      this.stoplightSwingAngle += this.stoplightSwingVel * dt;
      this.stoplightPivot.rotation.z = Math.sin(this.elapsed * 1.35) * 0.11 + this.stoplightSwingAngle;
      this.stoplightPivot.rotation.x = Math.cos(this.elapsed * 0.95) * 0.06;
    }
    if (this.stoplightLensMats.length > 0) {
      const curtainsDown = state.lodgeCurtainTimer > 0;
      const playIntroActive = state.playIntroTimer > 0;
      const introProgress = playIntroActive ? Math.max(0, Math.min(1, 1 - state.playIntroTimer / 0.85)) : 1;
      const redPulse = 0.65 + 0.35 * Math.sin(this.elapsed * 9.0);
      for (const mat of this.stoplightLensMats) {
        const n = (mat.name || '').toLowerCase();
        const isRed = n.includes('lensred');
        const isYellow = n.includes('lensyellow');
        const isGreen = !isRed && !isYellow;
        if (playIntroActive) {
          // Play button intro: stoplight shifts crisply from RED -> brief amber -> BRIGHT GREEN as the owl flies across!
          if (introProgress < 0.48) {
            mat.emissiveIntensity = isRed ? 5.2 + redPulse * 1.4 : 0.12;
          } else if (introProgress < 0.60) {
            mat.emissiveIntensity = isYellow ? 3.8 : isRed ? 1.4 : 0.2;
          } else {
            const greenBurst = Math.max(0, 1 - (introProgress - 0.60) / 0.40);
            mat.emissiveIntensity = isGreen ? 3.2 + greenBurst * 3.0 : 0.12;
          }
        } else if (curtainsDown || state.screen === 'title') {
          mat.emissiveIntensity = isRed ? 4.4 + redPulse * 1.4 + this.stoplightHitFlash * 2.0 : 0.14;
        } else {
          mat.emissiveIntensity = isGreen
            ? 2.8 + this.stoplightHitFlash * 2.4
            : isYellow
              ? 0.22 + this.stoplightHitFlash * 1.6
              : 0.18 + this.stoplightHitFlash * 1.2;
        }
      }
    }

    // Center ramp "Gotta Light?" lighter subtle flicker & hit flash (retracts once claimed 1x/ball!)
    this.gottaLightHitFlash = Math.max(0, this.gottaLightHitFlash - dt * 2.8);
    if (this.gottaLightPropGroup.children.length > 0) {
      const targetLighterY = state.gottaLightUsedThisBall ? -0.95 : 0.04;
      this.gottaLightPropGroup.position.y += (targetLighterY - this.gottaLightPropGroup.position.y) * Math.min(1, dt * 14);
      this.gottaLightPropGroup.visible = this.gottaLightPropGroup.position.y > -0.75;
      const flicker = 1.0 + Math.sin(this.elapsed * 18.0) * 0.03 + this.gottaLightHitFlash * 0.24;
      this.gottaLightPropGroup.scale.setScalar(flicker);
    }

    // Disappearing Lockers on the left -> smoothly sink away after 3 hits to reveal the Home House Door trap!
    this.lockerHitShake = Math.max(0, this.lockerHitShake - dt * 3.2);
    const targetLockerY = state.lockerDoorRevealed ? -2.2 : 0.02;
    this.lockerBankGroup.position.y += (targetLockerY - this.lockerBankGroup.position.y) * Math.min(1, dt * 7.5);
    this.lockerBankGroup.position.z = 2.85 + Math.sin(this.elapsed * 42) * this.lockerHitShake * 0.08;
    this.lockerBankGroup.visible = this.lockerBankGroup.position.y > -1.85;
    this.lockerHomeDoorGroup.visible = state.lockerDoorRevealed;

    // Jukebox bright red neon light pulse
    if (this.jukeboxNeonLight) {
      const danceActive = state.jukeboxDanceTimer > 0 || state.dreamyModeTimer > 0;
      this.jukeboxNeonLight.intensity = stagePerforming
        ? 4
        : (danceActive ? 28 : 18) + Math.sin(this.elapsed * (danceActive ? 7.5 : 3.4)) * 5;
    }

    // Drifting Pacific Northwest valley mist
    for (const m of this.mistPlanes) {
      m.mesh.position.x = m.baseX + Math.sin(this.elapsed * m.speed + m.phase) * 0.85;
    }

    // Dynamic Rolling Background Mystery Fog behind the table (rolls in thicker during key mystery moments!)
    const mysteryActive =
      state.itSpiritActive ||
      state.mysteryPortalOpen ||
      state.spectralOwlActive ||
      state.mode !== 'normal' ||
      state.bookshelfOpenTimer > 0;
    const targetBgFogOpacity = state.stageSingerTimer > 0 ? 0.06 : mysteryActive ? 0.54 : 0.24;
    for (const fg of this.bgFogPlanes) {
      fg.mesh.position.x = fg.baseX + Math.sin(this.elapsed * fg.speed + fg.phase) * 3.8;
      fg.mesh.position.z = fg.baseZ + (mysteryActive ? 2.6 : 0) + Math.cos(this.elapsed * fg.speed * 0.6 + fg.phase) * 1.4;
      fg.mat.opacity += (targetBgFogOpacity - fg.mat.opacity) * Math.min(1, dt * 1.6);
    }

    // Subtle Velvet Stage neon pulse
    this.roadhouseNeonLight.intensity = pieTimeActive
      ? 0
      : stagePerforming
        ? 36 + Math.sin(this.elapsed * 4.5) * 6
        : 13 + Math.sin(this.elapsed * 3.4) * 2.2;

    // Far-Left Ceiling Fan occasional ball save spin & emerald-gold ring indicator
    if (!pieTimeActive) {
      this.ceilingFanGroup.rotation.y += dt * (state.ceilingFanSaveActive ? 12.5 : 2.2);
    }
    if (this.ceilingFanRingMat) {
      this.ceilingFanRingMat.opacity = pieTimeActive
        ? 0.04
        : state.ceilingFanSaveActive
          ? 0.58 + Math.sin(this.elapsed * 7.0) * 0.24
          : 0.14;
      this.ceilingFanRingMat.color.setHex(state.ceilingFanSaveActive ? 0x52f0b8 : 0x6b5a4a);
    }

    // Center Drain Guardian Angel occasional ball save rise & golden halo glow
    const targetAngelY = state.angelSaveActive ? 0.12 + Math.sin(this.elapsed * 3.2) * 0.14 : -2.5;
    this.angelGroup.position.y += (targetAngelY - this.angelGroup.position.y) * Math.min(1, dt * 5.5);
    this.angelGroup.visible = this.angelGroup.position.y > -2.1;
    if (this.angelGroup.visible && !pieTimeActive) {
      this.angelGroup.rotation.y = Math.sin(this.elapsed * 1.6) * 0.22;
    }
    this.angelLight.intensity = pieTimeActive ? 0 : state.angelSaveActive ? 26 + Math.sin(this.elapsed * 5.0) * 6 : 0;

    // Realistic Red Velvet Curtains smoothly opening & closing + Cycling Velvet Stage Performers!
    const targetOpen = stagePerforming ? 1.0 : 0.0;
    this.stageCurtainOpen += (targetOpen - this.stageCurtainOpen) * Math.min(1, dt * 3.2);
    this.stageCurtainLeft.position.x = -this.stageCurtainOpen * 1.22;
    this.stageCurtainLeft.scale.x = 1.0 - this.stageCurtainOpen * 0.42;
    this.stageCurtainRight.position.x = this.stageCurtainOpen * 1.22;
    this.stageCurtainRight.scale.x = 1.0 - this.stageCurtainOpen * 0.42;

    const activeIdx = this.stagePerformers.length > 0 ? state.stagePerformerIndex % this.stagePerformers.length : 0;
    for (let i = 0; i < this.stagePerformers.length; i++) {
      this.stagePerformers[i].visible = i === activeIdx;
    }
    if (this.tallManHeadPivot && !pieTimeActive) {
      this.tallManHeadPivot.rotation.y = stagePerforming ? Math.sin(this.elapsed * 2.8) * 0.44 : 0;
    }
    if (!pieTimeActive) {
      this.stageSingerGroup.rotation.z = Math.sin(this.elapsed * 1.4) * (stagePerforming ? 0.028 : 0.006);
    }
    this.stageSpotlight.intensity = !pieTimeActive && stagePerforming ? 175 + Math.sin(this.elapsed * 4.2) * 18 : 0;
    this.stageSpotCone.visible = !pieTimeActive && stagePerforming;

    // Backglass Spotlight #2: shines cleanly onto the Porcelain White Horse whenever the Lodge red curtains close!
    const horseSpotlightOn = !pieTimeActive && state.lodgeCurtainTimer > 0;
    this.whiteHorseSpotlight.intensity = horseSpotlightOn ? 185 + Math.sin(this.elapsed * 5.0) * 16 : 0;
    this.whiteHorseSpotCone.visible = horseSpotlightOn;

    // Dreamy dancing jukebox sway & warm pulse
    const danceBoost = pieTimeActive ? 1.55 : state.jukeboxDanceTimer > 0 || state.dreamyModeTimer > 0 ? 1.9 : 1.0;
    this.jukeboxGroup.rotation.z = Math.sin(this.elapsed * 2.1 * danceBoost) * (0.045 * danceBoost);
    this.jukeboxGroup.position.y = 0.02 + Math.abs(Math.sin(this.elapsed * 2.1 * danceBoost)) * (0.04 * danceBoost);
    this.jukeboxLight.intensity = pieTimeActive
      ? 5.5 + Math.sin(this.elapsed * 2.8) * 1.2
      : stagePerforming
        ? 2
        : (danceBoost > 1 ? 30 : 20) + Math.sin(this.elapsed * 3.2) * 3.5;

    // Foreground 6 characters gently swaying to the dreamy jukebox; during PIE TIME the diner woman dances!
    for (const ch of this.foregroundCharacters) {
      if (this.dinerDancer && ch.group === this.dinerDancer.group) {
        const b = this.pieTimeBlend;
        if (b > 0.01) {
          // Glide onto open Pinecrest Diner floor and perform a dreamy swaying & spinning dance
          const danceX = 9.45 + Math.sin(this.elapsed * 2.1) * 0.42;
          const danceZ = 7.75 + Math.cos(this.elapsed * 1.6) * 0.34;
          ch.group.position.x = this.dinerDancer.baseX + (danceX - this.dinerDancer.baseX) * b;
          ch.group.position.z = this.dinerDancer.baseZ + (danceZ - this.dinerDancer.baseZ) * b;
          ch.group.position.y = this.dinerDancer.baseY + Math.abs(Math.sin(this.elapsed * 4.2)) * 0.14 * b;
          ch.group.rotation.y = this.dinerDancer.baseRotY + (this.elapsed * 2.35 + Math.sin(this.elapsed * 2.1) * 0.45) * b;
          ch.group.rotation.z = Math.sin(this.elapsed * 3.2) * 0.14 * b;
          ch.group.rotation.x = Math.cos(this.elapsed * 2.4) * 0.07 * b;
        } else {
          const t = this.elapsed * 1.9 * danceBoost + ch.phase;
          ch.group.position.x = this.dinerDancer.baseX;
          ch.group.position.z = this.dinerDancer.baseZ;
          ch.group.position.y = ch.baseY + Math.abs(Math.sin(t)) * 0.03 * danceBoost;
          ch.group.rotation.y = ch.baseRotY + Math.sin(t) * ch.swayAmp;
          ch.group.rotation.z = 0;
          ch.group.rotation.x = 0;
        }
        continue;
      }
      if (!pieTimeActive) {
        const t = this.elapsed * 1.9 * danceBoost + ch.phase;
        ch.group.rotation.y = ch.baseRotY + Math.sin(t) * ch.swayAmp;
        ch.group.position.y = ch.baseY + Math.abs(Math.sin(t)) * 0.03 * danceBoost;
      }
    }

    // Silhouetted suit observer subtle breathing & stronger rim when recording an observation
    if (!pieTimeActive) {
      this.suitObserverGroup.rotation.z = Math.sin(this.elapsed * 1.1) * 0.018;
    }
    this.observerRimLight.intensity = pieTimeActive
      ? 0
      : stagePerforming
        ? 3
        : state.recorderTimer > 0
          ? 36 + Math.sin(this.elapsed * 6) * 6
          : 24;

    // Sparking electrical wire arc between the two transformers
    this.updateElectricArc();

    // Mirror-Ball blue arc across playfield
    if (state.lightningBoltTimer > 0) {
      this.updateMirrorBolt(state.lightningFrom, state.lightningTo);
      this.mirrorBoltMat.opacity = Math.min(0.85, state.lightningBoltTimer * 2.0);
    } else {
      this.mirrorBoltMat.opacity = 0;
    }

    // Hovering Realistic Great Horned Owl during Ultimate Mystery Jackpot, OR swift fly-by during Play button intro
    if (state.spectralOwlActive) {
      this.spectralOwlGroup.visible = true;
      this.spectralOwlGroup.scale.setScalar(1.36);
      const targetY = 2.95 + Math.sin(this.elapsed * 2.8) * 0.25;
      this.spectralOwlGroup.position.y += (targetY - this.spectralOwlGroup.position.y) * Math.min(1, dt * 5);
      this.spectralOwlGroup.position.x = -0.45 + Math.sin(this.elapsed * 1.1) * 1.1;
      this.spectralOwlGroup.position.z = -1.6 + Math.cos(this.elapsed * 0.9) * 0.4;
      this.spectralOwlGroup.rotation.y = Math.sin(this.elapsed * 1.2) * 0.22;
      this.spectralOwlGroup.rotation.z = 0;
      const flap = Math.sin(this.elapsed * 4.4) * 0.28;
      if (this.owlLeftWing) this.owlLeftWing.rotation.z = flap;
      if (this.owlRightWing) this.owlRightWing.rotation.z = -flap;
      this.owlLight.color.setHex(0xe4cfb0);
      this.owlLight.intensity = 9 + Math.sin(this.elapsed * 5) * 2;
      this.owlLight.position.set(this.spectralOwlGroup.position.x, targetY + 2.4, this.spectralOwlGroup.position.z + 2.2);
    } else if (state.playIntroTimer > 0) {
      // Quick ~0.85s fly-in & fly-out swoop across the upper table as the center stoplight shifts red -> green
      const t = Math.max(0, Math.min(1, 1 - state.playIntroTimer / 0.85));
      const arc = Math.sin(t * Math.PI); // 0 at edges, 1 at center swoop apex
      this.spectralOwlGroup.visible = true;
      this.spectralOwlGroup.scale.setScalar(0.95 + arc * 0.55);
      const x = -11.5 + t * 23.0;
      const y = 5.6 - arc * 2.35;
      const z = -3.8 + arc * 2.1;
      this.spectralOwlGroup.position.set(x, y, z);
      // Face along flight direction (left -> right) with dynamic banking roll
      this.spectralOwlGroup.rotation.y = Math.PI * 0.42 - (t - 0.5) * 0.45;
      this.spectralOwlGroup.rotation.z = (0.5 - t) * 0.34;
      const flap = Math.sin(t * Math.PI * 7.0) * 0.52;
      if (this.owlLeftWing) this.owlLeftWing.rotation.z = flap;
      if (this.owlRightWing) this.owlRightWing.rotation.z = -flap;
      this.owlLight.color.setHex(t < 0.52 ? 0xff9b78 : 0x9ef5be);
      this.owlLight.intensity = arc * 12.0;
      this.owlLight.position.set(x, y + 2.1, z + 1.8);
    } else {
      this.spectralOwlGroup.rotation.z = 0;
      this.spectralOwlGroup.position.y += (13.0 - this.spectralOwlGroup.position.y) * Math.min(1, dt * 3);
      if (this.spectralOwlGroup.position.y > 12.2) {
        this.spectralOwlGroup.visible = false;
      }
      this.owlLight.intensity = Math.max(0, this.owlLight.intensity - dt * 60);
    }

    // Sapphire Rose Clue Meter (7 petals requiring 21 clues = 3 clues per petal; lights progressively in vivid sapphire blue!)
    const reduceFlash = Boolean(state.reduceFlashing);
    const finaleActive = state.mode === 'finale_multiball';
    const allPetalsLit = state.sapphireReady || finaleActive;
    const petalCount = Math.max(1, this.sapphirePetalMats.length);
    const exactPetalProgress = (state.sapphireClues / Math.max(1, state.sapphireCluesRequired)) * petalCount;
    const fullPetalsLit = Math.floor(exactPetalProgress);
    const partialPetalFrac = exactPetalProgress - fullPetalsLit;
    for (let i = 0; i < this.sapphirePetalMats.length; i++) {
      const mat = this.sapphirePetalMats[i];
      const innerMat = this.sapphireInnerPetalMats[i];
      const outlineMat = this.sapphirePetalOutlineMats[i];
      const lit = allPetalsLit || i < fullPetalsLit;
      const partial = !lit && i === fullPetalsLit && partialPetalFrac > 0.05;
      if (finaleActive) {
        const wave = 0.5 + 0.5 * Math.sin(this.elapsed * (reduceFlash ? 2.2 : 10.0) - i * 0.9);
        const firePhase = reduceFlash ? i % 2 === 0 : Math.sin(this.elapsed * 6.5 + i) > 0;
        mat.color.setHex(firePhase ? 0x6ce0ff : 0xffcc58);
        mat.emissive.setHex(firePhase ? 0x26a4ff : 0xff7b1c);
        mat.emissiveIntensity = 1.85 + wave * (reduceFlash ? 0.45 : 1.05);
        if (innerMat) {
          innerMat.color.setHex(firePhase ? 0xffd268 : 0x7ce6ff);
          innerMat.emissive.setHex(firePhase ? 0xff8420 : 0x30b2ff);
          innerMat.emissiveIntensity = 1.9 + wave * (reduceFlash ? 0.45 : 1.0);
        }
        if (outlineMat) {
          outlineMat.color.setHex(firePhase ? 0xffe498 : 0x9ceeff);
          outlineMat.emissive.setHex(firePhase ? 0xff9428 : 0x38b8ff);
          outlineMat.emissiveIntensity = 1.55;
        }
      } else if (lit) {
        const shimmer = 0.5 + 0.5 * Math.sin(this.elapsed * (reduceFlash ? 2.0 : state.sapphireReady ? 8.5 : 4.2) + i * 0.85);
        mat.color.setHex(0x48c6ff);
        mat.emissive.setHex(0x148eff);
        mat.emissiveIntensity = (state.sapphireReady ? 1.42 : 1.12) + shimmer * 0.32;
        if (innerMat) {
          innerMat.color.setHex(0x74dcff);
          innerMat.emissive.setHex(0x22a2ff);
          innerMat.emissiveIntensity = (state.sapphireReady ? 1.52 : 1.22) + shimmer * 0.35;
        }
        if (outlineMat) {
          outlineMat.color.setHex(0x9ceaff);
          outlineMat.emissive.setHex(0x1f92ff);
          outlineMat.emissiveIntensity = 0.92 + shimmer * 0.24;
        }
      } else if (partial) {
        // Charging petal (1 or 2 of 3 clues toward this petal) shows a subtle rising sapphire shimmer
        mat.color.setHex(0x2a68b8);
        mat.emissive.setHex(0x165ec8);
        mat.emissiveIntensity = 0.38 + partialPetalFrac * 0.52;
        if (innerMat) {
          innerMat.color.setHex(0x3a82d4);
          innerMat.emissive.setHex(0x1c70dc);
          innerMat.emissiveIntensity = 0.44 + partialPetalFrac * 0.56;
        }
        if (outlineMat) {
          outlineMat.color.setHex(0x88d6ff);
          outlineMat.emissive.setHex(0x2d8eff);
          outlineMat.emissiveIntensity = 0.68 + partialPetalFrac * 0.24;
        }
      } else {
        // Deep midnight-sapphire body with crisp ice-blue rim so unlit petals stay legible while lit petals pop dramatically
        mat.color.setHex(0x1b3d78);
        mat.emissive.setHex(0x103888);
        mat.emissiveIntensity = 0.28;
        if (innerMat) {
          innerMat.color.setHex(0x224c92);
          innerMat.emissive.setHex(0x1544a0);
          innerMat.emissiveIntensity = 0.34;
        }
        if (outlineMat) {
          outlineMat.color.setHex(0x72c8ff);
          outlineMat.emissive.setHex(0x2b82e8);
          outlineMat.emissiveIntensity = 0.56;
        }
      }
    }
    if (this.sapphireCoreMat) {
      if (finaleActive) {
        this.sapphireCoreMat.color.setHex(0xffe084);
        this.sapphireCoreMat.emissive.setHex(0xff8420);
        this.sapphireCoreMat.emissiveIntensity = 2.1 + Math.sin(this.elapsed * (reduceFlash ? 2.2 : 11.0)) * 0.45;
      } else if (state.sapphireReady) {
        this.sapphireCoreMat.color.setHex(0x9ceaff);
        this.sapphireCoreMat.emissive.setHex(0x2db2ff);
        this.sapphireCoreMat.emissiveIntensity = 1.85 + Math.sin(this.elapsed * (reduceFlash ? 2.2 : 8.5)) * 0.45;
      } else {
        const frac = state.sapphireClues / Math.max(1, state.sapphireCluesRequired);
        this.sapphireCoreMat.color.setHex(0x62ccff);
        this.sapphireCoreMat.emissive.setHex(0x2898ff);
        this.sapphireCoreMat.emissiveIntensity = 0.72 + frac * 1.1;
      }
    }

    // Animate all vintage telephones across every room during single-phone or All-Phones Ringing events
    const allRinging = state.allPhonesRingTimer > 0;
    const singleRinging = !allRinging && state.singlePhoneRingTimer > 0;
    for (const rp of this.roomPhones) {
      const active = allRinging || (singleRinging && rp.isDiner);
      rp.ringHalo.visible = active;
      if (active) {
        const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * (reduceFlash ? 2.4 : 11.5) + rp.phase);
        const flashColor = allRinging ? (reduceFlash ? 0xff9248 : pulse > 0.5 ? 0xff2e52 : 0xffd24a) : 0x42f5ff;
        rp.ringMat.color.setHex(flashColor);
        rp.ringMat.emissive.setHex(flashColor);
        rp.ringMat.emissiveIntensity = 1.6 + pulse * (reduceFlash ? 0.5 : 1.1);
        const ringScale = 0.95 + pulse * 0.42;
        rp.ringHalo.scale.set(ringScale, ringScale, ringScale);
        const vib = Math.sin(this.elapsed * 58.0 + rp.phase) * 0.045;
        rp.group.position.set(rp.baseX + vib * 0.5, rp.baseY + Math.abs(vib) * 0.7, rp.baseZ);
        rp.group.rotation.y = rp.baseRotY + vib * 2.2;
      } else {
        rp.group.position.set(rp.baseX, rp.baseY, rp.baseZ);
        rp.group.rotation.y = rp.baseRotY;
      }
    }
    const studyPhoneBumper = this.bumperMeshes.get('forest_side_b1');
    if (studyPhoneBumper?.phoneProp) {
      if (allRinging) {
        studyPhoneBumper.phoneProp.position.y = 0.72 + Math.abs(Math.sin(this.elapsed * 55.0)) * 0.06;
        studyPhoneBumper.phoneProp.rotation.y = 0.35 + Math.sin(this.elapsed * 60.0) * 0.16;
      } else {
        studyPhoneBumper.phoneProp.position.y = 0.72;
        studyPhoneBumper.phoneProp.rotation.y = 0.35;
      }
    }
    if (this.sapphireHaloMat) {
      if (finaleActive) {
        this.sapphireHaloMat.color.setHex(reduceFlash ? 0xffa64a : Math.sin(this.elapsed * 8.0) > 0 ? 0xff9a2e : 0x4cc2ff);
        this.sapphireHaloMat.opacity = 0.62 + Math.sin(this.elapsed * (reduceFlash ? 2.0 : 10.0)) * 0.18;
      } else if (state.sapphireReady) {
        this.sapphireHaloMat.color.setHex(0x58ccff);
        this.sapphireHaloMat.opacity = 0.56 + Math.sin(this.elapsed * (reduceFlash ? 2.0 : 7.5)) * 0.22;
      } else {
        this.sapphireHaloMat.color.setHex(0x52c8ff);
        this.sapphireHaloMat.opacity = 0.22 + (state.sapphireClues / Math.max(1, state.sapphireCluesRequired)) * 0.34;
      }
    }

    // Animated Fire Paths along recommended combo ramps (5-second combo window) & all ramps in Finale Multiball!
    const firePathRamps = this.firePathRampsSet;
    firePathRamps.clear();
    if (finaleActive) {
      firePathRamps.add('sheriff');
      firePathRamps.add('timberline');
      firePathRamps.add('roadhouse');
    } else if (state.rampComboTimer > 0) {
      for (let i = 0; i < state.nextComboRamps.length; i++) {
        firePathRamps.add(state.nextComboRamps[i]);
      }
    }
    const urgencyBlink = !reduceFlash && !finaleActive && state.rampComboTimer > 0 && state.rampComboTimer < 1.5;
    for (const [rampId, fp] of this.rampFirePaths.entries()) {
      const active = firePathRamps.has(rampId);
      fp.group.visible = active;
      if (active) {
        const flicker = reduceFlash
          ? 0.88 + Math.sin(this.elapsed * 2.2 + rampId.length) * 0.08
          : 0.84 + Math.sin(this.elapsed * 9.5 + rampId.length) * 0.10 + Math.cos(this.elapsed * 12.0) * 0.05;
        const blinkMul = urgencyBlink ? (Math.sin(this.elapsed * 12.0) > -0.2 ? 1.0 : 0.4) : 1.0;
        fp.light.color.setHex(0xff721c);
        fp.light.intensity = (finaleActive ? 11 : 7.5) * flicker * blinkMul;
        fp.emberMat.opacity = Math.min(0.55, 0.48 * flicker * blinkMul);

        // Chasing flame chevrons surging upward along the recommended ramp
        for (const ch of fp.chevrons) {
          const wave = 0.5 + 0.5 * Math.sin(this.elapsed * (reduceFlash ? 3.5 : 10.0) - ch.phase);
          ch.mat.opacity = (0.18 + wave * 0.36) * blinkMul;
          ch.mat.color.setHex(wave > 0.68 ? 0xffd260 : wave > 0.35 ? 0xff821e : 0xe84010);
          ch.mesh.scale.setScalar(0.76 + wave * 0.26);
        }

        // Rising flickering embers along the ramp
        const posAttr = fp.embers.geometry.getAttribute('position') as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        for (let i = 0; i < fp.emberPhases.length; i++) {
          const cycle = (this.elapsed * 1.85 + fp.emberPhases[i]) % 1.0;
          const sway = Math.sin(this.elapsed * 6.0 + fp.emberPhases[i] * 3.0) * 0.14;
          arr[i * 3] = fp.emberBase[i * 3] + sway;
          arr[i * 3 + 1] = fp.emberBase[i * 3 + 1] + cycle * 1.15;
          arr[i * 3 + 2] = fp.emberBase[i * 3 + 2] + Math.cos(this.elapsed * 5.0 + fp.emberPhases[i]) * 0.12;
        }
        posAttr.needsUpdate = true;
      } else {
        fp.light.color.setHex(fp.baseLightColor);
      }
    }

    // Finale Jackpot Multiball table-wide rising embers
    this.finaleEmbers.visible = finaleActive;
    if (finaleActive) {
      const fPosAttr = this.finaleEmbers.geometry.getAttribute('position') as THREE.BufferAttribute;
      const fArr = fPosAttr.array as Float32Array;
      for (let i = 0; i < this.finaleEmberPhases.length; i++) {
        const cycle = (this.elapsed * 1.2 + this.finaleEmberPhases[i]) % 1.0;
        fArr[i * 3] = this.finaleEmberBase[i * 3] + Math.sin(this.elapsed * 4.0 + i) * 0.35;
        fArr[i * 3 + 1] = this.finaleEmberBase[i * 3 + 1] + cycle * 3.4;
        fArr[i * 3 + 2] = this.finaleEmberBase[i * 3 + 2] + Math.cos(this.elapsed * 3.5 + i) * 0.25;
      }
      fPosAttr.needsUpdate = true;
    }

    // Dynamic stage lighting & atmosphere transitions (strictly <= 3 Hz; slow fades only when Reduce Flashing is on!)
    const bgCol = this.scene.background as THREE.Color;
    const fog = this.scene.fog as THREE.FogExp2;
    const noirActive = state.noirStrobeTimer > 0;
    const nextFilter = noirActive && !pieTimeActive ? 'grayscale(1) contrast(1.48) brightness(1.06)' : '';
    if (nextFilter !== this.lastCanvasFilter) {
      this.lastCanvasFilter = nextFilter;
      this.canvas.style.filter = nextFilter;
    }
    this.stageNeonCyanLight.color.setHex(0x22e4ff);
    this.stageNeonMagentaLight.color.setHex(0xe028ff);
    this.stageNeonCyanLight.intensity = 0;
    this.stageNeonMagentaLight.intensity = 0;
    this.dinerBoothLight.intensity = pieTimeActive ? 1.4 : stagePerforming ? 1.2 : 10.5;
    this.livingRoomLight.intensity = pieTimeActive ? 0 : stagePerforming ? 1.0 : 9.5;
    this.timberlineLight.intensity = pieTimeActive ? 0 : stagePerforming ? 1.4 : 14.5;
    this.whiteHorseLight.intensity = pieTimeActive ? 0 : 13.5;
    this.leftDeckLight.intensity = pieTimeActive ? 0 : stagePerforming ? 1.4 : 13.5;
    this.railcarSidingLight.intensity = pieTimeActive ? 0 : 8.5;
    this.studyLight.intensity = pieTimeActive ? 0 : 8.5;
    this.slotMachineLight.intensity = pieTimeActive ? 0 : 9.0;

    if (pieTimeActive) {
      // PIE TIME: Everything else dims/goes dark while a warm spotlight illuminates the rotating cherry pie & dancing woman in Pinecrest Diner
      bgCol.setHex(0x020205);
      fog.color.setHex(0x030206);
      fog.density = 0.024;
      this.hemiLight.intensity = 0.07;
      this.dirLight.intensity = 0.08;
      this.moodLight.intensity = 0;
      this.lodgeLight.intensity = 0;
      this.strobeLight.intensity = 0;
      this.bloomPass.strength = 0.14;
    } else if (noirActive) {
      // Stark Black-and-White Noir mode: capped <= 2.2 Hz (13.8 rad/s) normally, or smooth slow fade when Reduce Flashing is on
      if (reduceFlash) {
        const slowFade = 0.5 + 0.5 * Math.sin(this.elapsed * 1.8); // 0.29 Hz gentle breathing fade
        bgCol.setHex(0x0b0b0b);
        fog.color.setHex(0x0a0a0a);
        fog.density = 0.012;
        this.hemiLight.intensity = 0.78 + slowFade * 0.45;
        this.dirLight.intensity = 1.15 + slowFade * 0.75;
        this.moodLight.color.setHex(0xffffff);
        this.moodLight.intensity = 12 + slowFade * 10;
        this.strobeLight.intensity = 0;
        this.bloomPass.strength = 0.08;
      } else {
        const strobeOn = Math.sin(this.elapsed * 13.8) > 0.15; // 2.2 Hz (safely <= 3 Hz)
        bgCol.setHex(strobeOn ? 0x161616 : 0x060606);
        fog.color.setHex(0x0a0a0a);
        fog.density = 0.012;
        this.hemiLight.intensity = strobeOn ? 1.55 : 0.42;
        this.dirLight.intensity = strobeOn ? 2.4 : 0.55;
        this.moodLight.color.setHex(0xffffff);
        this.moodLight.intensity = strobeOn ? 28 : 7;
        this.strobeLight.intensity = strobeOn ? 38 : 0;
        this.bloomPass.strength = strobeOn ? 0.11 : 0.05;
      }
    } else if (finaleActive) {
      // Finale Jackpot Multiball: safe <= 2.0 Hz pulse normally, or gentle slow fade when Reduce Flashing is on
      if (reduceFlash) {
        const slowBeat = 0.5 + 0.5 * Math.sin(this.elapsed * 1.6); // 0.25 Hz slow fade
        bgCol.setHex(0x140d16);
        fog.color.setHex(0x1b1220);
        fog.density = 0.009;
        this.hemiLight.intensity = 1.05 + slowBeat * 0.18;
        this.dirLight.intensity = 1.65 + slowBeat * 0.28;
        this.moodLight.color.setHex(0xff9238);
        this.moodLight.intensity = 18 + slowBeat * 8;
        this.lodgeLight.intensity = 15 + slowBeat * 3;
        this.stageNeonCyanLight.color.setHex(0x3eb4ff);
        this.stageNeonCyanLight.intensity = 14 + slowBeat * 4;
        this.stageNeonMagentaLight.color.setHex(0xff9a30);
        this.stageNeonMagentaLight.intensity = 14 + (1 - slowBeat) * 4;
        this.bloomPass.strength = 0.10;
      } else {
        const flashBeat = Math.sin(this.elapsed * 10.5); // 1.67 Hz (safely <= 3 Hz)
        const fireTone = Math.sin(this.elapsed * 6.5) > 0; // 1.03 Hz
        bgCol.setHex(fireTone ? 0x1b0b08 : 0x0a1224);
        fog.color.setHex(fireTone ? 0x26100a : 0x0d1b36);
        fog.density = 0.009;
        this.hemiLight.intensity = 1.05 + (flashBeat > 0.4 ? 0.28 : 0);
        this.dirLight.intensity = 1.6 + (flashBeat > 0.4 ? 0.5 : 0);
        this.moodLight.color.setHex(fireTone ? 0xff7b22 : 0x3eb4ff);
        this.moodLight.intensity = 22 + Math.abs(flashBeat) * 11;
        this.lodgeLight.intensity = 16 + Math.sin(this.elapsed * 9.5) * 4;
        this.stageNeonCyanLight.color.setHex(Math.sin(this.elapsed * 8.0) > 0 ? 0xff6b1a : 0x3eb4ff);
        this.stageNeonCyanLight.intensity = 16 + Math.sin(this.elapsed * 9.0) * 5;
        this.stageNeonMagentaLight.color.setHex(Math.cos(this.elapsed * 7.5) > 0 ? 0xffb830 : 0xff2c48);
        this.stageNeonMagentaLight.intensity = 16 + Math.cos(this.elapsed * 8.5) * 5;
        this.bloomPass.strength = 0.12;
      }
    } else if (spaceActive) {
      bgCol.setHex(0x130628);
      fog.color.setHex(0x280e4d);
      fog.density = 0.0065;
      this.hemiLight.intensity = 1.05;
      this.dirLight.intensity = 1.38;
      this.moodLight.color.setHex(0xc884ff);
      this.moodLight.intensity = 28 + Math.sin(this.elapsed * 3.5) * 5;
      this.bloomPass.strength = 0.13;
    } else if (state.lavenderWashTimer > 0) {
      bgCol.setHex(0x140d22);
      fog.color.setHex(0x1a122a);
      fog.density = 0.011;
      this.hemiLight.intensity = 1.08;
      this.dirLight.intensity = 1.52;
      this.moodLight.color.setHex(0xb992e0);
      this.moodLight.intensity = 14 * Math.min(1, state.lavenderWashTimer);
      this.bloomPass.strength = 0.09;
    } else if (stagePerforming) {
      bgCol.setHex(0x030206);
      fog.color.setHex(0x05020a);
      fog.density = 0.022;
      this.hemiLight.intensity = 0.16;
      this.dirLight.intensity = 0.18;
      this.dinerLight.intensity = 1.2;
      this.lodgeLight.intensity = 1.8;
      this.moodLight.color.setHex(0xff2a88);
      this.moodLight.intensity = 10 + Math.sin(this.elapsed * 3.2) * 2;
      this.stageNeonCyanLight.intensity = 8 + Math.cos(this.elapsed * 2.8) * 2;
      this.stageNeonMagentaLight.intensity = 12 + Math.sin(this.elapsed * 3.6) * 3;
      this.bloomPass.strength = 0.14;
    } else if (state.itSpiritActive) {
      bgCol.setHex(0x060b0d);
      fog.color.setHex(0x0a1418);
      fog.density = 0.017;
      this.hemiLight.intensity = 0.82;
      this.dirLight.intensity = 1.18;
      this.moodLight.color.setHex(0x2c4a4e);
      this.moodLight.intensity = 10 + Math.sin(this.elapsed * 2.4) * 3;
      this.bloomPass.strength = 0.07;
    } else if (state.mode === 'lodge_escape') {
      bgCol.setHex(0x0b1218);
      fog.color.setHex(0x0d161d);
      fog.density = 0.014;
      this.hemiLight.intensity = 0.72;
      this.dirLight.intensity = 1.05;
      this.moodLight.color.setHex(0xc42238);
      this.moodLight.intensity = 18 + Math.sin(this.elapsed * 5.0) * 4;
      this.lodgeLight.intensity = 16;
      this.bloomPass.strength = 0.09;
    } else if (state.mode === 'owl_swarm') {
      bgCol.setHex(0x0b1218);
      fog.color.setHex(0x0d161d);
      fog.density = 0.014;
      this.hemiLight.intensity = 0.88;
      this.dirLight.intensity = 1.32;
      this.moodLight.color.setHex(0x526e8a);
      this.moodLight.intensity = 12;
      this.bloomPass.strength = 0.08;
    } else if (state.mode === 'mirror_multiball') {
      bgCol.setHex(0x0b1218);
      fog.color.setHex(0x0d161d);
      fog.density = 0.014;
      this.hemiLight.intensity = 0.90;
      this.dirLight.intensity = 1.32;
      this.moodLight.color.setHex(0x4b9cd3);
      this.moodLight.intensity = 14 + Math.sin(this.elapsed * 4.5) * 3;
      this.bloomPass.strength = 0.08;
    } else if (state.mode === 'echoes_multiball') {
      bgCol.setHex(0x0a1514);
      fog.color.setHex(0x0d1d1c);
      fog.density = 0.012;
      this.hemiLight.intensity = 1.05;
      this.dirLight.intensity = 1.55;
      this.moodLight.color.setHex(0x2ce6a8);
      this.moodLight.intensity = 18 + Math.sin(this.elapsed * 5.2) * 4.5;
      this.lodgeLight.intensity = 15;
      this.bloomPass.strength = 0.09;
    } else if (state.nightShiftActive) {
      // Night Shift fast-streak warm golden-amber diner lighting!
      bgCol.setHex(0x16100b);
      fog.color.setHex(0x1e150d);
      fog.density = 0.0085;
      this.hemiLight.intensity = 1.25;
      this.dirLight.intensity = 2.0;
      this.moodLight.color.setHex(0xffb44c);
      this.moodLight.intensity = 14 + Math.sin(this.elapsed * 4.2) * 3;
      this.lodgeLight.intensity = 12;
      this.bloomPass.strength = 0.08;
    } else {
      bgCol.setHex(0x0b1218);
      fog.color.setHex(0x0d161d);
      fog.density = mysteryActive ? 0.0135 : 0.0085;
      this.hemiLight.intensity = 1.18;
      this.dirLight.intensity = 1.9;
      this.moodLight.intensity = 0;
      this.lodgeLight.intensity = 10.5;
      this.bloomPass.strength = 0.06;
    }

    // Safe camera-bulb strobe flash (<= 2.0 Hz normally; completely disabled when Reduce Flashing is enabled)
    if (!noirActive) {
      if (reduceFlash) {
        this.strobeLight.intensity = 0;
      } else {
        const finaleStrobe = finaleActive && Math.sin(this.elapsed * 12.5) > 0.65 ? 28 : 0; // 2.0 Hz max
        this.strobeLight.intensity = state.strobeFlashTimer > 0 ? 36 : finaleStrobe;
      }
    }

    // Lodge Mode Visuals: flat chevron floor appears during Lodge/Portal/Finale/Noir modes OR during the brief curtain animation
    const lodgeVisualsActive =
      noirActive ||
      finaleActive ||
      state.mode === 'lodge_escape' ||
      state.mode === 'mirror_multiball' ||
      state.mode === 'echoes_multiball' ||
      state.mode === 'golden_pearl' ||
      state.mysteryPortalOpen ||
      state.mirrorLocks > 0 ||
      state.lodgeCurtainTimer > 0;
    this.lodgeVisualsGroup.visible = lodgeVisualsActive;

    // Decay subtle pulsing red glow & curtain ripple triggered by Red Room / Lodge drop target hits
    const pulseDur = 1.35;
    if (this.lodgeDropPulseTimer > 0) {
      this.lodgeDropPulseTimer = Math.max(0, this.lodgeDropPulseTimer - dt);
    }
    if (this.lodgeCurtainRippleTimer > 0) {
      this.lodgeCurtainRippleTimer = Math.max(0, this.lodgeCurtainRippleTimer - dt);
    }
    const dropPulseT = this.lodgeDropPulseTimer / pulseDur;
    const dropPulseGlow =
      this.lodgeDropPulseTimer > 0
        ? Math.sin(dropPulseT * Math.PI) * (0.68 + 0.32 * Math.sin(this.elapsed * (reduceFlash ? 3.0 : 12.0)))
        : 0;
    if (dropPulseGlow > 0.005) {
      this.lodgeLight.intensity += 7.5 * dropPulseGlow;
      // Subtle crimson pulse on remaining upright Lodge curtain drop targets
      for (const dtgt of this.physics.dropTargets) {
        if (dtgt.zone === 'lodge' && !dtgt.down) {
          const dm = this.dropTargetMeshes.get(dtgt.id);
          if (dm) {
            dm.mat.emissiveIntensity = Math.max(dm.mat.emissiveIntensity, 0.34 + 0.65 * dropPulseGlow);
          }
        }
      }
    }

    // Brief Red Velvet Curtain draw-closed animation strictly around the chevron floor (~2.8s total), then auto-hides!
    if (state.lodgeCurtainTimer > 0) {
      this.lodgeCurtainGroup.visible = true;
      const totalDur = 2.8;
      const elapsed = Math.max(0, Math.min(totalDur, totalDur - state.lodgeCurtainTimer));
      const smooth = (u: number) => {
        const c = Math.max(0, Math.min(1, u));
        return c * c * (3 - 2 * c);
      };

      // Fade in quickly (0..0.22s), stay opaque (0.22..2.35s), fade out cleanly (2.35..2.80s)
      let alpha = 1.0;
      let yOffset = 0.0;
      if (elapsed < 0.22) {
        alpha = smooth(elapsed / 0.22);
        yOffset = -0.25 * (1 - alpha);
      } else if (elapsed > 2.35) {
        const outT = smooth((elapsed - 2.35) / (totalDur - 2.35));
        alpha = 1.0 - outT;
        yOffset = -0.32 * outT;
      }

      // Front curtains start parted (0.16), draw smoothly closed across chevron floor (0.20..1.05s),
      // hold closed for a beat (1.05..1.85s), then part back open (1.85..2.50s) as they vanish
      let closeAmt = 0.16;
      if (elapsed < 0.20) {
        closeAmt = 0.16;
      } else if (elapsed < 1.05) {
        closeAmt = 0.16 + 0.84 * smooth((elapsed - 0.20) / 0.85);
      } else if (elapsed < 1.85) {
        closeAmt = 1.0;
      } else if (elapsed < 2.50) {
        closeAmt = 1.0 - 0.84 * smooth((elapsed - 1.85) / 0.65);
      } else {
        closeAmt = 0.16;
      }

      this.lodgeCurtainGroup.position.y = yOffset;
      this.lodgeFrontCurtainLeft.scale.x = closeAmt;
      this.lodgeFrontCurtainRight.scale.x = closeAmt;
      for (const m of this.lodgeCurtainMats) {
        m.opacity = alpha;
      }
      if (this.lodgeCurtainMats[0]) {
        this.lodgeCurtainMats[0].emissiveIntensity = 0.36 + 0.42 * dropPulseGlow;
      }
      // Rich crimson red light bathing the center Lodge portal & velvet curtains while curtains close
      this.lodgePortalRedLight.intensity = (28 + closeAmt * 18) * alpha + 10 * dropPulseGlow;
    } else if (this.lodgeCurtainRippleTimer > 0) {
      // Brief, subtle perimeter velvet curtain shimmer & ripple when a Lodge drop target is struck
      const ripT = this.lodgeCurtainRippleTimer / pulseDur;
      const alpha = 0.56 * Math.sin(ripT * Math.PI);
      this.lodgeCurtainGroup.visible = alpha > 0.02;
      this.lodgeCurtainGroup.position.y = -0.10 * (1 - Math.sin(ripT * Math.PI));
      // Keep front curtains parted wide so the playfield remains completely clear
      this.lodgeFrontCurtainLeft.scale.x = 0.14;
      this.lodgeFrontCurtainRight.scale.x = 0.14;
      for (const m of this.lodgeCurtainMats) {
        m.opacity = alpha;
      }
      if (this.lodgeCurtainMats[0]) {
        this.lodgeCurtainMats[0].emissiveIntensity = 0.36 + 0.48 * dropPulseGlow;
      }
      const basePortal = state.mode === 'lodge_escape' ? 14 + Math.sin(this.elapsed * 5.0) * 3.5 : 0;
      this.lodgePortalRedLight.intensity = Math.max(basePortal, 17.0 * dropPulseGlow);
    } else {
      this.lodgeCurtainGroup.visible = false;
      if (this.lodgeCurtainMats[0]) {
        this.lodgeCurtainMats[0].emissiveIntensity = 0.36;
      }
      this.lodgePortalRedLight.intensity =
        state.mode === 'lodge_escape' ? 14 + Math.sin(this.elapsed * 5.0) * 3.5 : 0;
    }

    // Apply brief traveling ripple wave across Lodge curtain pleats when struck, or restore rest pose
    if (this.lodgeCurtainRippleTimer > 0 && this.lodgeCurtainGroup.visible) {
      const ripElapsed = pulseDur - this.lodgeCurtainRippleTimer;
      const decay = Math.sin((this.lodgeCurtainRippleTimer / pulseDur) * Math.PI);
      for (const f of this.lodgeCurtainFolds) {
        const dist = Math.hypot(f.baseX - this.lodgeRippleOriginX, f.baseZ - this.lodgeRippleOriginZ);
        const wave = Math.sin(dist * 2.1 - ripElapsed * 15.0 + f.phase * 0.35) * 0.11 * decay;
        f.mesh.position.x = f.baseX + f.nx * wave;
        f.mesh.position.z = f.baseZ + f.nz * wave;
        const swell = 1.0 + wave * 0.55;
        f.mesh.scale.set(swell, 1.0, swell);
      }
    } else if (this.lodgeCurtainFolds.length > 0 && this.lodgeCurtainFolds[0].mesh.scale.x !== 1.0) {
      for (const f of this.lodgeCurtainFolds) {
        f.mesh.position.x = f.baseX;
        f.mesh.position.z = f.baseZ;
        f.mesh.scale.set(1.0, 1.0, 1.0);
      }
    }

    // Mode-reactive Red Neon Outline (Top Backglass Topper + Right-Side Diner Wall Edge):
    // Lights up ONLY when the Roadhouse stage spotlight/singer is active, any multiball is active,
    // or the Red Lodge curtains are lit/active; pulses subtly when a Lodge drop target is hit.
    const isStageSingerActive = state.stageSingerTimer > 0;
    const isMultiballActive =
      state.activeBalls > 1 ||
      state.mode === 'owl_swarm' ||
      state.mode === 'mirror_multiball' ||
      state.mode === 'echoes_multiball' ||
      state.mode === 'finale_multiball';
    const isLodgeCurtainsActive = state.lodgeCurtainTimer > 0 || state.mode === 'lodge_escape';
    const redNeonActive = isStageSingerActive || isMultiballActive || isLodgeCurtainsActive;

    const neonTarget = redNeonActive ? 1.0 : Math.min(0.55, dropPulseGlow * 0.62);
    const neonLerp = Math.min(1, dt * (redNeonActive || dropPulseGlow > 0.01 ? 8.5 : 4.5));
    this.redNeonIntensity += (neonTarget - this.redNeonIntensity) * neonLerp;
    if (this.redNeonIntensity < 0.005 && !redNeonActive && dropPulseGlow <= 0.005) this.redNeonIntensity = 0;

    if (this.redNeonIntensity > 0.005) {
      const pulse = reduceFlash
        ? 0.94 + Math.sin(this.elapsed * 2.0) * 0.05
        : 0.91 + Math.sin(this.elapsed * 5.2) * 0.07 + Math.sin(this.elapsed * 9.5) * 0.02;
      const lvl = this.redNeonIntensity * pulse;
      this.redNeonTubeMat.color.setRGB(
        0.23 + 0.77 * this.redNeonIntensity,
        0.06 + 0.24 * this.redNeonIntensity,
        0.08 + 0.28 * this.redNeonIntensity
      );
      this.redNeonTubeMat.emissiveIntensity = 0.02 + 2.75 * lvl;
      this.redNeonHaloMat.opacity = 0.44 * lvl;
      for (const h of this.redNeonHaloMeshes) {
        h.visible = true;
      }
      this.topperRedNeonLight.intensity = 22 * lvl;
      this.dinerEdgeRedNeonLight.intensity = 18 * lvl;
      if (this.bloomPass.strength < 0.10) {
        this.bloomPass.strength = 0.06 + 0.05 * this.redNeonIntensity;
      }
    } else {
      this.redNeonTubeMat.color.setHex(0x3a1014);
      this.redNeonTubeMat.emissiveIntensity = 0.02;
      this.redNeonHaloMat.opacity = 0;
      for (const h of this.redNeonHaloMeshes) {
        h.visible = false;
      }
      this.topperRedNeonLight.intensity = 0;
      this.dinerEdgeRedNeonLight.intensity = 0;
    }

    // Update spark particles
    this.updateSparks(dt);

    // Subtle table nudge & shake
    this.cameraShake = Math.max(0, this.cameraShake - dt * 2.8);
    this.nudgeOffset.multiplyScalar(Math.max(0, 1 - dt * 11));
    const sx = (Math.random() - 0.5) * this.cameraShake;
    const sz = (Math.random() - 0.5) * this.cameraShake;
    this.tableGroup.position.set(this.nudgeOffset.x + sx, 0, this.nudgeOffset.y + sz);

    // Smoothly update zoom, pan, preset, or opening-screen tour camera
    this.updateCameraTransform(dt, state);

    if (this.xr?.active) {
      this.xr.update();
      this.xr.render();
      return;
    }
    try {
      this.composer.render();
    } catch {
      this.renderer.render(this.scene, this.camera);
    }
  }

  /** the WebXR kit, when the table runs in a headset (see tables-src/xrkit) */
  public xr: XRKit | null = null;
  public get tableRoot(): THREE.Group {
    return this.tableGroup;
  }

  private updateElectricArc(): void {
    const pos = this.electricArcLine.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const x1 = -5.05;
    const z1 = -2.35;
    const x2 = -2.55;
    const z2 = -2.35;
    const n = 12;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const jitter = i === 0 || i === n - 1 ? 0 : 0.18;
      arr[i * 3] = x1 + (x2 - x1) * t + (Math.random() - 0.5) * jitter;
      arr[i * 3 + 1] = 1.85 + (Math.random() - 0.5) * jitter * 1.2;
      arr[i * 3 + 2] = z1 + (z2 - z1) * t + (Math.random() - 0.5) * jitter;
    }
    pos.needsUpdate = true;
    this.electricArcMat.opacity = 0.35 + Math.random() * 0.35;
  }

  private updateMirrorBolt(from: { x: number; z: number }, to: { x: number; z: number }): void {
    const pos = this.mirrorBolt.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const n = 16;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const jitter = i === 0 || i === n - 1 ? 0 : 0.55;
      arr[i * 3] = from.x + (to.x - from.x) * t + (Math.random() - 0.5) * jitter;
      arr[i * 3 + 1] = 1.0 + Math.sin(t * Math.PI) * 1.2 + (Math.random() - 0.5) * 0.4;
      arr[i * 3 + 2] = from.z + (to.z - from.z) * t + (Math.random() - 0.5) * jitter;
    }
    pos.needsUpdate = true;
  }

  public triggerLodgeDropTargetPulse(x: number, z: number): void {
    this.lodgeDropPulseTimer = 1.35;
    this.lodgeCurtainRippleTimer = 1.35;
    this.lodgeRippleOriginX = x;
    this.lodgeRippleOriginZ = z;
  }

  private updateSparks(dt: number): void {
    const posAttr = this.sparkParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    let dirty = false;
    for (let i = 0; i < this.sparkAges.length; i++) {
      if (this.sparkAges[i] > 0) {
        this.sparkAges[i] -= dt;
        if (this.sparkAges[i] <= 0) {
          arr[i * 3 + 1] = -20;
        } else {
          arr[i * 3] += this.sparkVelocities[i * 3] * dt;
          arr[i * 3 + 1] += this.sparkVelocities[i * 3 + 1] * dt;
          arr[i * 3 + 2] += this.sparkVelocities[i * 3 + 2] * dt;
          this.sparkVelocities[i * 3 + 1] -= 14.0 * dt;
        }
        dirty = true;
      }
    }
    if (dirty) posAttr.needsUpdate = true;
  }
}
