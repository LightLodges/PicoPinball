import * as THREE from 'three';
import type { XRKit } from '../../xrkit/xrkit';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  BALL_RADIUS,
  COMMUNITY_FRIDGE_POS,
  CREW_ASSIST_SPOTS,
  LEFT_KICKBACK_POS,
  LEFT_ORBIT_SPINNER,
  LEFT_RAMP_ENTRY_PATH,
  LEFT_RAMP_EXIT_PATH,
  LEFT_RAMP_GATE,
  PORTAL_POS,
  RAMP_WALL_PORTALS,
  RIGHT_ORBIT_GATE,
  RIGHT_RAMP_ENTRY_PATH,
  RIGHT_RAMP_EXIT_PATH,
  RIGHT_RAMP_GATE,
  SAFE_SHIELD_BAR,
  SHOOTER_BALL_X,
  SHOOTER_REST_Y,
  SPRAY_CAN_POS,
  SUBWAY_LEFT_ENTRY,
  SUBWAY_LEFT_PATH,
  SUBWAY_RIGHT_ENTRY,
  SUBWAY_RIGHT_PATH,
  TABLE_H,
  TABLE_W,
  TOWER_VAULT_POS,
  UPPER_SECRET_POS,
  WRITER_TAG_POS,
} from './tableLayout';
import {
  PinballPhysics,
  SKILLSHOT_POWER_MAX,
  SKILLSHOT_POWER_MIN,
  SKILLSHOT_TARGET_LANE_ID,
} from './physics';
import {
  ActiveHoldState,
  ActiveRedAlert,
  ActiveSignalRally,
  CameraViewMode,
  CityBackdropKey,
  CityConfig,
  CrewAssistShotId,
  WallTrapdoorSpec,
} from './types';
import { CityDioramaManager } from './cityDiorama';
import { PlayfieldCityArtManager } from './playfieldCityArt';

const SCALE = 1 / 54; // 540px -> 10.0 units wide, 920px -> 17.04 units long
const TABLE_W_3D = TABLE_W * SCALE;
const TABLE_H_3D = TABLE_H * SCALE;
const BALL_R_3D = BALL_RADIUS * SCALE;

function to3DX(x: number): number {
  return (x - TABLE_W * 0.5) * SCALE;
}

function to3DZ(y: number): number {
  return (y - TABLE_H * 0.5) * SCALE;
}

interface Spark {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  active: boolean;
}

interface BumperVisual {
  group: THREE.Group;
  capMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshStandardMaterial;
  baseColor: number;
}

interface TargetVisual {
  group: THREE.Group;
  category: 'comm' | 'shield' | 'community' | 'fridge' | 'tag' | 'mural' | 'rally';
  statusMat: THREE.MeshStandardMaterial;
  baseX: number;
  baseZ: number;
  nx: number;
  nz: number;
  cameraHead?: THREE.Group;
  camLedMat?: THREE.MeshStandardMaterial;
  scanCone?: THREE.Mesh;
  miniPortalMat?: THREE.MeshStandardMaterial;
  lanternMat?: THREE.MeshStandardMaterial;
  dishGroup?: THREE.Group;
  beaconMat?: THREE.MeshStandardMaterial;
  leverGroup?: THREE.Group;
  rallyCardGroup?: THREE.Group;
  rallyFrameMat?: THREE.MeshStandardMaterial;
  rallyGemMat?: THREE.MeshStandardMaterial;
  rallyDeckArrow?: THREE.Mesh;
  rallyDeckArrowMat?: THREE.MeshStandardMaterial;
  rallyDeckArrowBaseX?: number;
  rallyDeckArrowBaseZ?: number;
  rallyOverheadArrow?: THREE.Mesh;
  rallyOverheadArrowMat?: THREE.MeshStandardMaterial;
}

interface CrewAssistBeaconVisual {
  shotId: CrewAssistShotId;
  group: THREE.Group;
  ringOuter: THREE.Mesh;
  ringInner: THREE.Mesh;
  arrow: THREE.Mesh;
  beamMat: THREE.MeshBasicMaterial;
  trailMeshes: THREE.Mesh[];
  trailMats: THREE.MeshStandardMaterial[];
}

interface ShockRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  maxScale: number;
  active: boolean;
}

export type CelebrationTier = 'city_clear' | 'portal_handoff' | 'wizard_win' | 'high_score';

interface FireworkParticle {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  baseScale: number;
  twinklePhase: number;
  active: boolean;
}

interface PendingFirework {
  delay: number;
  wx: number;
  wy: number;
  wz: number;
  colors: number[];
  count: number;
  spread: number;
}

interface LaneVisual {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  litTex: THREE.CanvasTexture;
  dimTex: THREE.CanvasTexture;
  wasLit: boolean;
}

interface PassageInsertVisual {
  targetId: string;
  mat: THREE.MeshStandardMaterial;
  litTex: THREE.CanvasTexture;
  dimTex: THREE.CanvasTexture;
  wasLit: boolean;
}

interface WallPortalVisual {
  side: 'left' | 'right';
  disc: THREE.Mesh;
  outerRing: THREE.Mesh;
  innerRing: THREE.Mesh;
  outerMat: THREE.MeshStandardMaterial;
  innerMat: THREE.MeshStandardMaterial;
  walkerMesh: THREE.Mesh;
  walkerMat: THREE.MeshBasicMaterial;
  signalRipple: THREE.Mesh;
  signalRippleMat: THREE.MeshBasicMaterial;
  phase: number;
}

export interface RenderSyncContext {
  multiballActive: boolean;
  crimsonSwarmActive: boolean;
  redAlertActive: boolean;
  activeRedAlert: ActiveRedAlert | null;
  activeSignalRally: ActiveSignalRally | null;
  isTitle: boolean;
  portalOpen: boolean;
  nextCity?: CityConfig;
  vaultLocks: number;
  suppliesCarried: number;
  tagShotLit: boolean;
  collabMuralStage: number;
  collabMuralGoal: number;
  cityGateCharge: number;
  cityGateGoal: number;
  cityGateOpen: boolean;
  inFlowState: boolean;
  wizardModeActive: boolean;
  movingShotPos: { x: number; y: number } | null;
  activeHold: ActiveHoldState | null;
  cityTemp: number;
  bumperPowerLevel: number;
  storyLightingMode: string;
  wallTrapdoor: WallTrapdoorSpec | null;
  challengeType: CityConfig['challengeType'];
  challengeComplete: boolean;
}

export class PinballTable3D {
  public renderer: THREE.WebGLRenderer;
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;
  public composer: EffectComposer;
  public bloomPass: UnrealBloomPass;

  public cameraMode: CameraViewMode = 'closeup';

  // Smooth interactive camera state (zoom, yaw orbit, pitch tilt)
  private userZoomOffset = 0;
  private userYawOffset = 0;
  private userPitchOffset = 0;
  private targetZoomOffset = 0;
  private targetYawOffset = 0;
  private targetPitchOffset = 0;
  private camPosCurrent = new THREE.Vector3(0, 15.2, 14.5);
  private camLookCurrent = new THREE.Vector3(0, 0.2, 0.35);
  private camInitialized = false;

  private tableGroup: THREE.Group;
  private texLoader: THREE.TextureLoader;
  private cityBackdrops: Partial<Record<CityBackdropKey, THREE.Texture>> = {};
  private cityBackdropImages: Partial<Record<CityBackdropKey, HTMLImageElement>> = {};
  private brickTex!: THREE.Texture;
  private portalArtTex!: THREE.Texture;
  private backboxArtImg: HTMLImageElement | null = null;
  private playfieldMuralImg: HTMLImageElement | null = null;
  private lastMultiballDraw = false;
  private lastCrimsonSwarmDraw = false;

  // Dynamic 2D graffiti city backdrop (scene.background)
  private sceneBgCanvas!: HTMLCanvasElement;
  private sceneBgCtx!: CanvasRenderingContext2D;
  private sceneBgTex!: THREE.CanvasTexture;

  // Dynamic environment
  private backboxMat!: THREE.MeshStandardMaterial;
  private backboxCanvas!: HTMLCanvasElement;
  private backboxCtx!: CanvasRenderingContext2D;
  private backboxTex!: THREE.CanvasTexture;
  private skylineTowers: Array<{ mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; baseY: number; phase: number }> = [];
  private cabinetTrimMats: THREE.MeshStandardMaterial[] = [];
  // Red neon outer cabinet edge tubes (light up on Red Alert & Multiball!)
  private redNeonTubeMats: THREE.MeshStandardMaterial[] = [];
  private cityDiorama!: CityDioramaManager;
  private playfieldCityArt!: PlayfieldCityArtManager;
  // Back-of-playfield civic row below backglass (TV Station, Courthouse, Police Station) — consistent layout, city-swapped materials!
  private civicWallPrimaryMat!: THREE.MeshStandardMaterial;
  private civicWallSecondaryMat!: THREE.MeshStandardMaterial;
  private civicTrimMat!: THREE.MeshStandardMaterial;
  private civicAccentMat!: THREE.MeshStandardMaterial;
  private civicWindowMat!: THREE.MeshStandardMaterial;
  private civicPoliceGlobeMat!: THREE.MeshStandardMaterial;
  private civicBeaconMat!: THREE.MeshStandardMaterial;
  private civicCourtSignMat!: THREE.MeshStandardMaterial;

  // Lighting (strictly 5 core lights in PinballTable3D for crisp 60fps PBR shader speed)
  private hemiLight!: THREE.HemisphereLight;
  private dirLight!: THREE.DirectionalLight;
  private primaryPointLight!: THREE.PointLight;
  private secondaryPointLight!: THREE.PointLight;
  private ballLight!: THREE.PointLight;

  // Dynamic playfield objects
  private flipperGroups: Map<'left' | 'right', THREE.Group> = new Map();
  private bumperVisuals: Map<string, BumperVisual> = new Map();
  private targetVisuals: Map<string, TargetVisual> = new Map();
  private laneVisuals: Map<string, LaneVisual> = new Map();
  private passageInserts: PassageInsertVisual[] = [];
  private portalChevronMats: THREE.MeshStandardMaterial[] = [];
  private portalBadgeMat!: THREE.MeshStandardMaterial;
  private portalBadgeTexCharge!: THREE.CanvasTexture;
  private portalBadgeTexReady!: THREE.CanvasTexture;
  private portalBadgeTexJackpot!: THREE.CanvasTexture;
  private portalBadgeState: 'charge' | 'ready' | 'jackpot' = 'charge';
  private slingMats: { left?: THREE.MeshStandardMaterial; right?: THREE.MeshStandardMaterial } = {};
  private slingNeonMats: { left?: THREE.MeshStandardMaterial; right?: THREE.MeshStandardMaterial } = {};
  private rampGateMats: THREE.MeshStandardMaterial[] = [];
  private rampRibbonMats: THREE.MeshStandardMaterial[] = [];
  private wallPortalVisuals: WallPortalVisual[] = [];
  private portalWalkerTex!: THREE.CanvasTexture;
  private brickPortalWalker!: THREE.Mesh;
  private brickPortalWalkerMat!: THREE.MeshBasicMaterial;
  private brickPortalRipple!: THREE.Mesh;
  private brickPortalRippleMat!: THREE.MeshBasicMaterial;
  private portalLinkArcMat!: THREE.MeshBasicMaterial;
  private portalStoryPulse = 0;

  // Hidden Subway Ramp Entrances & Underground Getaway Beacon
  private subwayLeftRingMat!: THREE.MeshStandardMaterial;
  private subwayRightRingMat!: THREE.MeshStandardMaterial;
  private subwayLeftGlowMat!: THREE.MeshBasicMaterial;
  private subwayRightGlowMat!: THREE.MeshBasicMaterial;
  private subwayBeaconMesh!: THREE.Mesh;
  private subwayBeaconMat!: THREE.MeshBasicMaterial;

  // 2-Second Ball Hold 3D Visual Ring & Beacon
  private holdRingGroup!: THREE.Group;
  private holdRingOuter!: THREE.Mesh;
  private holdRingInner!: THREE.Mesh;
  private holdRingMat!: THREE.MeshStandardMaterial;
  private holdBeamMat!: THREE.MeshBasicMaterial;

  // Stern-Style Expanded Flow Features (Orbits, Spinner, Upper Arch, Tower Vault, Kickback, Moving Shot)
  private spinnerBlade!: THREE.Mesh;
  private orbitChevronMats: THREE.MeshStandardMaterial[] = [];
  private upperArchLedMats: THREE.MeshStandardMaterial[] = [];
  private upperSecretRingMat!: THREE.MeshStandardMaterial;
  private upperSecretDiamond!: THREE.Mesh;
  private vaultLedMats: THREE.MeshStandardMaterial[] = [];
  private vaultArchMat!: THREE.MeshStandardMaterial;
  private kickbackMat!: THREE.MeshStandardMaterial;
  private movingShotGroup!: THREE.Group;
  private movingShotRing!: THREE.Mesh;
  private movingShotBeam!: THREE.Mesh;

  // Timed Red Alert Emergency Target Spotlight Beacon (chevron + pulsing rings + beam)
  private redAlertBeaconGroup!: THREE.Group;
  private redAlertRingOuter!: THREE.Mesh;
  private redAlertRingInner!: THREE.Mesh;
  private redAlertBeam!: THREE.Mesh;
  private redAlertBeamMat!: THREE.MeshBasicMaterial;
  private redAlertArrow!: THREE.Mesh;

  // Simultaneous "Crew Assist" Lit Shot Beacons for Timed Signal App Rally Mode
  private crewAssistBeacons: Map<CrewAssistShotId, CrewAssistBeaconVisual> = new Map();

  // Story-related playfield lighting & City-Specific Wall Trapdoor / Side-Wall Portal
  private storyFeatureLight!: THREE.PointLight;
  private wallTrapdoorGroup!: THREE.Group;
  private wallTrapdoorRing!: THREE.Mesh;
  private wallTrapdoorDisc!: THREE.Mesh;
  private wallTrapdoorMat!: THREE.MeshStandardMaterial;

  // Hero toys
  private sprayCanGroup!: THREE.Group;
  private portalGroup!: THREE.Group;
  private portalDisc!: THREE.Mesh;
  private portalRingOuter!: THREE.Mesh;
  private portalRingInner!: THREE.Mesh;
  private portalLight!: THREE.PointLight;
  private portalRiftGroup!: THREE.Group;
  private portalRiftWindowMat!: THREE.MeshBasicMaterial;
  private portalRiftHaloMat!: THREE.MeshStandardMaterial;
  private portalRiftBeamMat!: THREE.MeshBasicMaterial;
  private portalRiftRingA!: THREE.Mesh;
  private portalRiftRingB!: THREE.Mesh;
  private portalOpenAmount = 0;

  // Portal transition shockwave
  private portalShockGroup!: THREE.Group;
  private portalShockRings: THREE.Mesh[] = [];
  private portalTransitionTimer = 0;

  // Safe zone shield
  private shieldGroup!: THREE.Group;
  private shieldBarMesh!: THREE.Mesh;
  private shieldMat!: THREE.MeshStandardMaterial;

  // Spray-Can Plunger & 3D Measurable Skillshot visuals
  private plungerRodGroup!: THREE.Group;
  private plungerSpring!: THREE.Mesh;
  private plungerKnobMat!: THREE.MeshStandardMaterial;
  private skillshotLedMats: THREE.MeshStandardMaterial[] = [];
  private skillshotBeaconGroup!: THREE.Group;
  private skillshotArrowMesh!: THREE.Mesh;
  private skillshotRingMesh!: THREE.Mesh;

  // Ball pool, trail pool, and pre-allocated spark / shock-ring pools (zero runtime GC!)
  private ballMat!: THREE.MeshStandardMaterial;
  private ballMeshes: THREE.Mesh[] = [];
  private ballShadowMeshes: THREE.Mesh[] = [];
  private trailMeshes: THREE.Mesh[] = [];
  private sparks: Spark[] = [];
  private sparkCursor = 0;
  private fireworkParticles: FireworkParticle[] = [];
  private fireworkCursor = 0;
  private pendingFireworks: PendingFirework[] = [];
  private celebrationTimer = 0;
  private celebrationDuration = 2.8;
  private celebrationTier: CelebrationTier = 'city_clear';
  private celebrationLightWasActive = false;
  private wizardFireworkCooldown = 0;

  // Lightpost Wire Street-Bird Topper above backglass
  private birdTopperPivot: THREE.Object3D | null = null;
  private birdTopperBaseY = 0;
  private birdExciteTimer = 0;

  // Multi-Stage Collaborative Mural Wall mounted on playfield left flank
  private collabMuralCanvas!: HTMLCanvasElement;
  private collabMuralCtx!: CanvasRenderingContext2D;
  private collabMuralTex!: THREE.CanvasTexture;
  private collabMuralMat!: THREE.MeshStandardMaterial;
  private collabMuralLedMats: THREE.MeshStandardMaterial[] = [];
  private collabMuralFrameMat!: THREE.MeshStandardMaterial;
  private lastCollabMuralStage = -1;
  private lastCollabMuralCityId = '';

  // Animated 3D City Gate at Upper-Right Orbit (swings open to unlock city handoffs & opportunities!)
  private cityGateDoorL!: THREE.Group;
  private cityGateDoorR!: THREE.Group;
  private cityGateArchMat!: THREE.MeshStandardMaterial;
  private cityGateDoorMat!: THREE.MeshStandardMaterial;
  private cityGateBeamMat!: THREE.MeshBasicMaterial;
  private cityGateSignCanvas!: HTMLCanvasElement;
  private cityGateSignCtx!: CanvasRenderingContext2D;
  private cityGateSignTex!: THREE.CanvasTexture;
  private lastCityGateSignKey = '';
  private cityGateOpenAnim = 0;

  // Camera shake, rally flash surge, shockwave rings & dynamic next-shot guide
  private shakeTime = 0;
  private shakeDuration = 0.16;
  private shakeIntensity = 0;
  private rallyFlashTimer = 0;
  private rallyFlashDuration = 0.55;
  private shockRings: ShockRing[] = [];
  private shockRingCursor = 0;
  private nextShotGuideGroup!: THREE.Group;
  private nextShotGuideMats: THREE.MeshStandardMaterial[] = [];
  private nextShotGuideMeshes: THREE.Mesh[] = [];
  private nextShotGuideAngle = 0;
  private elapsed = 0;
  private currentCity: CityConfig;
  private crimsonSwarmVisualActive = false;
  private backdropRequested: Set<CityBackdropKey> = new Set();
  private readonly tmpDesiredPos = new THREE.Vector3();
  private readonly tmpDesiredLook = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement, physics: PinballPhysics, initialCity: CityConfig) {
    this.currentCity = initialCity;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(initialCity.fogColor);
    // Light atmospheric fog so Wide City View keeps buildings & 2D art crisp without grey washout
    this.scene.fog = new THREE.FogExp2(initialCity.fogColor, 0.0036);

    // Rich neon environment reflection map for gleaming metallic pinballs & chrome rails
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.scene.environmentIntensity = 0.55;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(39, window.innerWidth / window.innerHeight, 0.5, 180);

    // Post-processing pipeline (half-resolution UnrealBloomPass for 4x lower fillrate + crisp neon glow)
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(window.innerWidth * 0.5)), Math.max(1, Math.floor(window.innerHeight * 0.5))),
      0.055,
      0.18,
      1.55,
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.texLoader = new THREE.TextureLoader();
    this.brickTex = this.texLoader.load('assets/backgrounds/brick_wall.png');
    this.brickTex.colorSpace = THREE.SRGBColorSpace;
    this.brickTex.wrapS = THREE.RepeatWrapping;
    this.brickTex.wrapT = THREE.RepeatWrapping;
    this.brickTex.repeat.set(3, 1);

    this.portalArtTex = this.texLoader.load('assets/sprites/graffiti_portal.png');
    this.portalArtTex.colorSpace = THREE.SRGBColorSpace;

    // Load creator's cinematic film still for the 3D backbox marquee fallback & collaborative mural wall
    const bbImg = new Image();
    bbImg.onload = () => {
      this.backboxArtImg = bbImg;
      this.drawBackboxMarquee(this.currentCity, this.lastMultiballDraw, this.lastCrimsonSwarmDraw);
      this.lastCollabMuralStage = -1;
    };
    bbImg.src = 'assets/backgrounds/backbox_art.jpg';

    const pmImg = new Image();
    pmImg.onload = () => {
      this.playfieldMuralImg = pmImg;
      this.lastCollabMuralStage = -1;
    };
    pmImg.src = 'assets/backgrounds/playfield_mural.jpg';

    // Lazy-load only the opening city backdrop at startup (other cities load on demand!)
    this.ensureCityBackdropLoaded(initialCity.backdropKey);

    // Tilted pinball table root
    this.tableGroup = new THREE.Group();
    this.tableGroup.rotation.x = 0.085; // Authentic physical table slope (~4.9 deg)
    this.scene.add(this.tableGroup);

    this.setupLights(initialCity);
    this.buildSkylineEnvironment(initialCity);
    this.buildArcadeCabinet(initialCity);
    this.cityDiorama = new CityDioramaManager(this.tableGroup, initialCity, this.brickTex);
    this.buildPlayfieldDeck();
    this.playfieldCityArt = new PlayfieldCityArtManager(this.tableGroup, initialCity);
    this.buildWallsAndRails(physics);
    this.buildRamps();
    this.buildSubwayRamps();
    this.buildFlippers(physics);
    this.buildPopBumpers(physics);
    this.buildStandupTargets(physics);
    this.buildCrewAssistBeacons();
    this.buildNextShotGuide();
    this.buildSignalLanes(physics);
    this.buildPlayfieldSignposting(physics);
    this.buildExpandedFlowFeatures();
    this.buildSlingshots();
    this.buildSprayCan();
    this.buildGraffitiPortal();
    this.buildPortalShockwave();
    this.buildBallHoldVisual();
    this.buildSafeZoneShield();
    this.buildPlunger();
    this.buildSkillshotVisuals(physics);
    this.buildBallPool();
    this.initFxPools();

    this.applyCityTheme(initialCity, false);
    this.resize(window.innerWidth, window.innerHeight);

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });
  }

  public refreshTypography(): void {
    this.drawBackboxMarquee(this.currentCity, this.lastMultiballDraw, this.lastCrimsonSwarmDraw);
    this.lastCityGateSignKey = '';
  }

  private ensureCityBackdropLoaded(key: CityBackdropKey): void {
    if (this.backdropRequested.has(key)) return;
    this.backdropRequested.add(key);

    const img = new Image();
    img.onload = () => {
      this.cityBackdropImages[key] = img;
      const tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      this.cityBackdrops[key] = tex;
      if (this.currentCity && this.currentCity.backdropKey === key) {
        this.drawCityGraffitiBackdrop(this.currentCity, this.crimsonSwarmVisualActive);
        this.drawBackboxMarquee(this.currentCity, this.lastMultiballDraw, this.lastCrimsonSwarmDraw);
        this.lastCollabMuralStage = -1;
      }
    };
    img.src = `assets/backgrounds/${key}.jpg`;
  }

  private setupLights(city: CityConfig): void {
    // Clean, balanced dusk lighting so the silver pinball and playfield arrows pop with high clarity
    this.hemiLight = new THREE.HemisphereLight(0xfff0dc, 0x2a1f1c, 1.18);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xfff4e6, 1.65);
    this.dirLight.position.set(5, 22, 12);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(512, 512);
    this.dirLight.shadow.camera.near = 8;
    this.dirLight.shadow.camera.far = 36;
    this.dirLight.shadow.camera.left = -7.2;
    this.dirLight.shadow.camera.right = 7.2;
    this.dirLight.shadow.camera.top = 10.0;
    this.dirLight.shadow.camera.bottom = -10.0;
    this.dirLight.shadow.bias = -0.001;
    this.scene.add(this.dirLight);

    this.primaryPointLight = new THREE.PointLight(city.primaryColor, 1.45, 20, 1.8);
    this.primaryPointLight.position.set(-4.2, 4.4, -3.5);
    this.tableGroup.add(this.primaryPointLight);

    this.secondaryPointLight = new THREE.PointLight(city.secondaryColor, 1.65, 20, 1.8);
    this.secondaryPointLight.position.set(4.2, 4.4, 3.2);
    this.tableGroup.add(this.secondaryPointLight);

    this.ballLight = new THREE.PointLight(0xffffff, 1.35, 3.4, 2.0);
    this.ballLight.position.set(0, 1.0, 0);
    this.tableGroup.add(this.ballLight);
  }

  private buildSkylineEnvironment(city: CityConfig): void {
    // Full-viewport 2D City Art + Graffiti Mural Backdrop assigned directly to scene.background
    // so switching cities visibly transforms the entire surrounding environment from every camera angle!
    this.sceneBgCanvas = document.createElement('canvas');
    this.sceneBgCanvas.width = 1280;
    this.sceneBgCanvas.height = 720;
    this.sceneBgCtx = this.sceneBgCanvas.getContext('2d')!;
    this.sceneBgTex = new THREE.CanvasTexture(this.sceneBgCanvas);
    this.sceneBgTex.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = this.sceneBgTex;
    this.drawCityGraffitiBackdrop(city, false);
  }

  private drawCityGraffitiBackdrop(city: CityConfig, crimsonSwarm: boolean): void {
    if (!this.sceneBgCtx || !this.sceneBgCanvas) return;
    const ctx = this.sceneBgCtx;
    const w = this.sceneBgCanvas.width;
    const h = this.sceneBgCanvas.height;

    const primary = crimsonSwarm ? '#ff1e2d' : city.primaryHex;
    const secondary = crimsonSwarm ? '#b80a18' : city.secondaryHex;
    const accent = crimsonSwarm ? '#ff7b7b' : city.accentHex;

    // 1. Base gradient fallback tinted to city's distinct dusk palette
    const baseGrad = ctx.createLinearGradient(0, 0, w, h);
    baseGrad.addColorStop(0, '#180d12');
    baseGrad.addColorStop(0.5, primary);
    baseGrad.addColorStop(1, '#120a0e');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Uploaded 2D City Film/Street-Art Asset full-bleed across the backdrop (crisp & prominent!)
    const img = this.cityBackdropImages[city.backdropKey];
    if (img && img.complete && img.naturalWidth > 0) {
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      const scale = Math.max(w / iw, h / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      ctx.save();
      ctx.globalAlpha = 0.96;
      ctx.drawImage(img, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
      ctx.restore();
    }

    // 3. Subtle city-specific atmospheric spray-paint halos on outer flanks
    const sprayCloud = (cx: number, cy: number, r: number, color: string, alpha: number) => {
      const g = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    sprayCloud(w * 0.12, h * 0.28, 280, primary, 0.28);
    sprayCloud(w * 0.88, h * 0.32, 280, secondary, 0.28);
    sprayCloud(w * 0.14, h * 0.78, 240, accent, 0.2);
    sprayCloud(w * 0.86, h * 0.78, 240, primary, 0.22);

    if (crimsonSwarm) {
      ctx.fillStyle = 'rgba(180, 10, 22, 0.32)';
      ctx.fillRect(0, 0, w, h);
    }

    // 4. Stained-glass street-art diagonal leading & paint drips along the outer graffiti frame
    ctx.save();
    ctx.strokeStyle = 'rgba(14, 8, 10, 0.34)';
    ctx.lineWidth = 4;
    for (let i = -1; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 75, 0);
      ctx.lineTo(i * 75 - 85, h);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(w - i * 75, 0);
      ctx.lineTo(w - i * 75 + 85, h);
      ctx.stroke();
    }

    // Vibrant spray-paint drips from the upper edge
    ctx.fillStyle = primary;
    ctx.globalAlpha = 0.58;
    for (let i = 0; i < 18; i++) {
      const dx = 36 + i * 72;
      const dripLen = 18 + ((i * 37 + city.name.length * 13) % 52);
      ctx.fillRect(dx, 0, 6, dripLen);
      ctx.beginPath();
      ctx.arc(dx + 3, dripLen, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Gentle edge vignette only — keep the creator's city artwork unobstructed without text overlays!
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.52, w * 0.24, w * 0.5, h * 0.52, w * 0.72);
    vig.addColorStop(0, 'rgba(12, 8, 10, 0.03)');
    vig.addColorStop(1, 'rgba(10, 6, 8, 0.22)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    this.sceneBgTex.needsUpdate = true;
  }

  private makeCityBlockFacadeTexture(
    style: 'brick' | 'stone' | 'brownstone' | 'mural',
    primaryHex: string,
    accentHex: string,
  ): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 192;
    const ctx = c.getContext('2d')!;

    // Base masonry fill
    if (style === 'brick' || style === 'mural') {
      const grad = ctx.createLinearGradient(0, 0, 0, 192);
      grad.addColorStop(0, '#7c3f34');
      grad.addColorStop(0.65, '#643028');
      grad.addColorStop(1, '#411e1a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 192);
      // Brick courses & mortar lines
      ctx.strokeStyle = 'rgba(28, 15, 13, 0.42)';
      ctx.lineWidth = 2;
      for (let y = 0; y < 192; y += 16) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(512, y);
        ctx.stroke();
        const offset = (y / 16) % 2 === 0 ? 0 : 18;
        for (let x = offset; x < 512; x += 36) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + 16);
          ctx.stroke();
        }
      }
    } else if (style === 'stone') {
      const grad = ctx.createLinearGradient(0, 0, 0, 192);
      grad.addColorStop(0, '#968b7d');
      grad.addColorStop(0.6, '#7a7064');
      grad.addColorStop(1, '#524b43');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 192);
      // Dressed limestone ashlar blocks
      ctx.strokeStyle = 'rgba(42, 36, 31, 0.48)';
      ctx.lineWidth = 2.5;
      for (let y = 0; y < 192; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(512, y);
        ctx.stroke();
        const offset = (y / 32) % 2 === 0 ? 0 : 32;
        for (let x = offset; x < 512; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + 32);
          ctx.stroke();
        }
      }
    } else {
      // Brownstone
      const grad = ctx.createLinearGradient(0, 0, 0, 192);
      grad.addColorStop(0, '#5a3f38');
      grad.addColorStop(0.65, '#46302b');
      grad.addColorStop(1, '#2b1c19');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 192);
      ctx.strokeStyle = 'rgba(20, 12, 11, 0.45)';
      ctx.lineWidth = 2;
      for (let y = 0; y < 192; y += 24) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(512, y);
        ctx.stroke();
      }
    }

    // Top stone cornice band & lower sidewalk plinth band
    ctx.fillStyle = 'rgba(230, 214, 190, 0.22)';
    ctx.fillRect(0, 0, 512, 14);
    ctx.fillStyle = 'rgba(22, 16, 15, 0.5)';
    ctx.fillRect(0, 174, 512, 18);

    // Painted street-art / graffiti mural splash on mural walls!
    if (style === 'mural') {
      ctx.save();
      const mg = ctx.createLinearGradient(70, 24, 340, 162);
      mg.addColorStop(0, primaryHex);
      mg.addColorStop(0.5, accentHex);
      mg.addColorStop(1, '#c82834');
      ctx.fillStyle = mg;
      ctx.globalAlpha = 0.86;
      // Bold painted mural ribbon + circular burst + paint drips
      ctx.beginPath();
      ctx.moveTo(64, 144);
      ctx.quadraticCurveTo(132, 34, 210, 88);
      ctx.quadraticCurveTo(278, 134, 356, 46);
      ctx.lineTo(368, 118);
      ctx.quadraticCurveTo(286, 162, 200, 126);
      ctx.quadraticCurveTo(136, 102, 74, 162);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#180d0c';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Glowing stencil ring
      ctx.strokeStyle = '#fff3d1';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(214, 96, 36, 0, Math.PI * 2);
      ctx.stroke();

      // Paint drips
      ctx.fillStyle = accentHex;
      for (let i = 0; i < 7; i++) {
        ctx.fillRect(88 + i * 42, 126, 4, 16 + ((i * 11) % 24));
      }
      ctx.restore();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  private buildCityBlockSideWall(
    side: -1 | 1,
    wallThick: number,
    wallHeight: number,
    outerH: number,
    city: CityConfig,
  ): void {
    const wallX = side * (TABLE_W_3D * 0.5 + wallThick * 0.5);
    const inwardSign = -side; // points toward playfield interior
    const innerFaceX = wallX + inwardSign * (wallThick * 0.5 + 0.012);

    // Continuous dark stone/concrete sidewalk foundation plinth beneath the city blocks
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x2a2423,
      roughness: 0.86,
      metalness: 0.1,
    });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(wallThick, 0.44, outerH), plinthMat);
    plinth.position.set(wallX, -0.24, 0);
    plinth.receiveShadow = true;
    this.tableGroup.add(plinth);

    // Shared architectural detail materials
    const stoneTrimMat = new THREE.MeshStandardMaterial({
      color: 0x7a7066,
      roughness: 0.82,
      metalness: 0.08,
    });
    const darkFrameMat = new THREE.MeshStandardMaterial({
      color: 0x1b1615,
      roughness: 0.65,
      metalness: 0.25,
    });
    const doorWoodMat = new THREE.MeshStandardMaterial({
      color: 0x4b2a1e,
      roughness: 0.78,
      metalness: 0.1,
    });
    const windowWarmMat = new THREE.MeshStandardMaterial({
      color: 0xffdf9e,
      emissive: 0xffbe5c,
      emissiveIntensity: 0.92,
      roughness: 0.25,
    });
    const windowCoolMat = new THREE.MeshStandardMaterial({
      color: 0x9ce8eb,
      emissive: 0x3ec8d0,
      emissiveIntensity: 0.68,
      roughness: 0.25,
    });
    const awningMat = new THREE.MeshStandardMaterial({
      color: city.primaryColor,
      emissive: city.primaryColor,
      emissiveIntensity: 0.25,
      roughness: 0.62,
    });
    const alleyGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffc86b,
      emissive: 0xffb347,
      emissiveIntensity: 0.85,
      roughness: 0.4,
    });

    const texBrick = this.makeCityBlockFacadeTexture('brick', city.primaryHex, city.accentHex);
    const texStone = this.makeCityBlockFacadeTexture('stone', city.primaryHex, city.accentHex);
    const texBrown = this.makeCityBlockFacadeTexture('brownstone', city.primaryHex, city.accentHex);
    const texMural = this.makeCityBlockFacadeTexture('mural', city.primaryHex, city.accentHex);

    const facadeMats = {
      brick: new THREE.MeshStandardMaterial({ map: texBrick, roughness: 0.82, metalness: 0.06 }),
      stone: new THREE.MeshStandardMaterial({ map: texStone, roughness: 0.84, metalness: 0.06 }),
      brownstone: new THREE.MeshStandardMaterial({ map: texBrown, roughness: 0.8, metalness: 0.08 }),
      mural: new THREE.MeshStandardMaterial({
        map: texMural,
        emissiveMap: texMural,
        emissive: new THREE.Color(0xfff0d6),
        emissiveIntensity: 0.16,
        roughness: 0.72,
        metalness: 0.06,
      }),
    };

    // Asymmetric real city-block rhythm with open street/alley gaps between buildings!
    const halfH = outerH * 0.5 - 0.12;
    const blocks: Array<{
      z0: number;
      z1: number;
      h: number;
      style: 'brick' | 'stone' | 'brownstone' | 'mural';
      hasDoor: boolean;
      hasAwning: boolean;
      windows: number;
    }> =
      side < 0
        ? [
            { z0: -halfH, z1: -4.75, h: 1.38, style: 'brick', hasDoor: true, hasAwning: false, windows: 3 },
            // Open street gap: -4.75 to -3.85
            { z0: -3.85, z1: 0.15, h: 1.44, style: 'stone', hasDoor: true, hasAwning: true, windows: 3 },
            // Open street gap: 0.15 to 1.10 (cross-street beside the brick portal!)
            { z0: 1.1, z1: 5.05, h: 1.34, style: 'mural', hasDoor: true, hasAwning: false, windows: 2 },
            // Open street gap: 5.05 to 5.95
            { z0: 5.95, z1: halfH, h: 1.28, style: 'brownstone', hasDoor: true, hasAwning: true, windows: 2 },
          ]
        : [
            { z0: -halfH, z1: -5.1, h: 1.42, style: 'stone', hasDoor: true, hasAwning: false, windows: 3 },
            // Open street gap: -5.1 to -4.2
            { z0: -4.2, z1: -0.15, h: 1.34, style: 'mural', hasDoor: true, hasAwning: false, windows: 2 },
            // Open street gap: -0.15 to 0.80
            { z0: 0.8, z1: 4.85, h: 1.4, style: 'brownstone', hasDoor: true, hasAwning: true, windows: 3 },
            // Open street gap: 4.85 to 5.75
            { z0: 5.75, z1: halfH, h: 1.3, style: 'brick', hasDoor: true, hasAwning: false, windows: 2 },
          ];

    const baseY = -0.02;

    blocks.forEach((blk, idx) => {
      const len = blk.z1 - blk.z0;
      const cz = (blk.z0 + blk.z1) * 0.5;
      const body = new THREE.Mesh(new THREE.BoxGeometry(wallThick, blk.h, len), facadeMats[blk.style]);
      body.position.set(wallX, baseY + blk.h * 0.5, cz);
      body.castShadow = true;
      body.receiveShadow = true;
      this.tableGroup.add(body);

      // Sculpted stone rooftop cornice coping
      const coping = new THREE.Mesh(new THREE.BoxGeometry(wallThick + 0.08, 0.09, len + 0.06), stoneTrimMat);
      coping.position.set(wallX, baseY + blk.h + 0.04, cz);
      coping.castShadow = true;
      this.tableGroup.add(coping);

      // Street-level recessed doorway + stone stoop lintel + warm transom light
      if (blk.hasDoor) {
        const doorZ = blk.style === 'mural' ? blk.z1 - 0.52 : blk.z0 + 0.62;
        const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.64, 0.44), darkFrameMat);
        doorFrame.position.set(innerFaceX, baseY + 0.34, doorZ);
        this.tableGroup.add(doorFrame);

        const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.56, 0.34), doorWoodMat);
        doorPanel.position.set(innerFaceX + inwardSign * 0.015, baseY + 0.31, doorZ);
        this.tableGroup.add(doorPanel);

        const transom = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.34), windowWarmMat);
        transom.position.set(innerFaceX + inwardSign * 0.018, baseY + 0.66, doorZ);
        this.tableGroup.add(transom);

        const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.54), stoneTrimMat);
        lintel.position.set(innerFaceX + inwardSign * 0.015, baseY + 0.74, doorZ);
        this.tableGroup.add(lintel);
      }

      // Glowing upper-floor windows with dark frames & stone sills
      const winStartZ = blk.style === 'mural' ? blk.z0 + 0.55 : blk.z0 + 1.25;
      const winEndZ = blk.style === 'mural' ? blk.z1 - 1.15 : blk.z1 - 0.5;
      for (let w = 0; w < blk.windows; w++) {
        const frac = blk.windows === 1 ? 0.5 : w / (blk.windows - 1);
        const wz = winStartZ + (winEndZ - winStartZ) * frac;
        const wy = baseY + blk.h * 0.68;

        const wFrame = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.38, 0.34), darkFrameMat);
        wFrame.position.set(innerFaceX, wy, wz);
        this.tableGroup.add(wFrame);

        const wGlass = new THREE.Mesh(
          new THREE.BoxGeometry(0.03, 0.3, 0.26),
          (idx + w) % 3 === 1 ? windowCoolMat : windowWarmMat,
        );
        wGlass.position.set(innerFaceX + inwardSign * 0.016, wy, wz);
        this.tableGroup.add(wGlass);

        const wSill = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.4), stoneTrimMat);
        wSill.position.set(innerFaceX + inwardSign * 0.02, wy - 0.21, wz);
        this.tableGroup.add(wSill);
      }

      // Optional compact storefront awning over shopfront blocks
      if (blk.hasAwning) {
        const awning = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, len * 0.42), awningMat);
        awning.position.set(innerFaceX + inwardSign * 0.05, baseY + 0.72, cz + 0.25);
        awning.rotation.z = inwardSign * 0.25;
        this.tableGroup.add(awning);
      }

      // Open street / alley gap detail between this block and the next!
      if (idx < blocks.length - 1) {
        const gapZ0 = blk.z1;
        const gapZ1 = blocks[idx + 1].z0;
        const gapLen = gapZ1 - gapZ0;
        const gapMidZ = (gapZ0 + gapZ1) * 0.5;

        // Low alley curb step + warm cross-street light strip so the open street gap reads clearly
        const alleyCurb = new THREE.Mesh(new THREE.BoxGeometry(wallThick * 0.85, 0.14, gapLen), plinthMat);
        alleyCurb.position.set(wallX, baseY + 0.07, gapMidZ);
        this.tableGroup.add(alleyCurb);

        const alleyStrip = new THREE.Mesh(new THREE.BoxGeometry(wallThick * 0.7, 0.03, 0.16), alleyGlowMat);
        alleyStrip.position.set(wallX, baseY + 0.15, gapMidZ);
        this.tableGroup.add(alleyStrip);

        // Two small iron street bollards flanking the alley mouth
        for (const bz of [gapZ0 + 0.14, gapZ1 - 0.14]) {
          const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.34, 8), darkFrameMat);
          bollard.position.set(innerFaceX - inwardSign * 0.06, baseY + 0.22, bz);
          this.tableGroup.add(bollard);
        }
      }
    });

    // Subtle glass-rail support posts bridging the open street gaps up to the top bronze glass rail
    const railSupportY = wallHeight * 0.35 + wallHeight * 0.5 - 0.04;
    for (let i = 0; i < blocks.length - 1; i++) {
      const gapMidZ = (blocks[i].z1 + blocks[i + 1].z0) * 0.5;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.24, 8), darkFrameMat);
      post.position.set(wallX, railSupportY - 0.08, gapMidZ);
      this.tableGroup.add(post);
    }
  }

  /** Bespoke TV Station broadcast marquee texture: neon studio framing, ON AIR indicator, scanlines & signal arcs */
  private makeTvStationSignTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d')!;

    // Deep obsidian studio glass backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, 128);
    bg.addColorStop(0, '#0c0e18');
    bg.addColorStop(0.5, '#181424');
    bg.addColorStop(1, '#0b0c14');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 128);

    // Subtle broadcast scanlines
    ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
    for (let y = 0; y < 128; y += 4) {
      ctx.fillRect(0, y, 512, 1.5);
    }

    // Outer neon amber marquee frame + inner crimson-neon accent tube
    ctx.save();
    ctx.shadowColor = '#f4c95d';
    ctx.shadowBlur = 10;
    ctx.strokeStyle = '#f4c95d';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(7, 7, 498, 114, 16);
    ctx.stroke();

    ctx.shadowColor = '#ff3858';
    ctx.shadowBlur = 8;
    ctx.strokeStyle = '#ff4664';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(16, 16, 480, 96, 10);
    ctx.stroke();
    ctx.restore();

    // Left "ON AIR" glowing red broadcast indicator pill
    ctx.save();
    ctx.fillStyle = '#3a0a12';
    ctx.strokeStyle = '#ff3b52';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(28, 34, 112, 60, 8);
    ctx.fill();
    ctx.stroke();

    // Glowing red tally dot
    ctx.shadowColor = '#ff223a';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ff3048';
    ctx.beginPath();
    ctx.arc(48, 64, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 6;
    ctx.fillStyle = '#ffdce0';
    ctx.font = '700 20px "ChakraPetch", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('ON', 64, 53);
    ctx.fillText('AIR', 64, 75);
    ctx.restore();

    // Broadcast signal waves on right edge
    ctx.save();
    ctx.strokeStyle = '#4ae6d8';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#4ae6d8';
    ctx.shadowBlur = 6;
    const wx = 468;
    const wy = 64;
    for (const r of [12, 22, 32]) {
      ctx.beginPath();
      ctx.arc(wx, wy, r, Math.PI * 0.72, Math.PI * 1.28);
      ctx.stroke();
    }
    ctx.fillStyle = '#fff4d4';
    ctx.beginPath();
    ctx.arc(wx + 2, wy, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Sleek neon broadcast marquee title: TV STATION
    ctx.save();
    ctx.font = '700 44px "Audiowide", "ChakraPetch", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#f4c95d';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#fff6dc';
    ctx.fillText('TV STATION', 292, 62);
    ctx.restore();

    // Sleek bottom studio accent bar under title
    ctx.fillStyle = '#f4c95d';
    ctx.fillRect(158, 92, 268, 3);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  /** Bespoke Courthouse carved stone/marble frieze texture: veined limestone, chiseled molding & classical serif engraving */
  private makeCourthouseSignTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 112;
    const ctx = c.getContext('2d')!;

    // Dressed warm travertine limestone / marble block gradient (toned so directional lighting never washes it out)
    const stone = ctx.createLinearGradient(0, 0, 0, 112);
    stone.addColorStop(0, '#dfd0b4');
    stone.addColorStop(0.5, '#cbb694');
    stone.addColorStop(1, '#ae9775');
    ctx.fillStyle = stone;
    ctx.fillRect(0, 0, 512, 112);

    // Subtle organic marble veining
    ctx.save();
    ctx.strokeStyle = 'rgba(104, 86, 66, 0.2)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 18 + i * 17);
      ctx.bezierCurveTo(140, 8 + i * 19, 320, 26 + i * 15, 512, 14 + i * 18);
      ctx.stroke();
    }
    ctx.restore();

    // Classical top dentil row
    ctx.fillStyle = 'rgba(66, 52, 38, 0.45)';
    for (let x = 14; x < 498; x += 18) {
      ctx.fillRect(x, 5, 10, 9);
    }

    // Chiseled recessed stone panel bevel (dark top-left shadow, bright bottom-right catchlight)
    ctx.strokeStyle = '#4e3e2e';
    ctx.lineWidth = 5;
    ctx.strokeRect(11, 18, 490, 78);
    ctx.strokeStyle = '#f5ead6';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(15, 22, 482, 70);

    // Classical flanking carved laurel/rosette medallions
    for (const rx of [44, 468]) {
      ctx.save();
      ctx.translate(rx, 57);
      ctx.strokeStyle = '#4a3b2c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.stroke();
      for (let a = 0; a < 8; a++) {
        const ang = (a / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * 9, Math.sin(ang) * 9);
        ctx.lineTo(Math.cos(ang) * 14, Math.sin(ang) * 14);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Deeply carved Roman-serif engraved lettering with chisel highlight + crisp dark incise
    const text = 'C O U R T H O U S E';
    ctx.font = '700 34px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Lower-right carved stone catchlight
    ctx.fillStyle = 'rgba(255, 248, 232, 0.9)';
    ctx.fillText(text, 258, 60);
    // Deep chiseled shadow inside the letters for crisp playfield readability
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#1a120c';
    ctx.strokeText(text, 256, 58);
    ctx.fillStyle = '#20160f';
    ctx.fillText(text, 256, 58);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  /** Bespoke Police Station illuminated precinct sign: navy lightbox, brushed steel trim, twin badge/shield crests */
  private makePoliceStationSignTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d')!;

    // Brushed steel outer housing frame
    const steel = ctx.createLinearGradient(0, 0, 0, 128);
    steel.addColorStop(0, '#9aa8b8');
    steel.addColorStop(0.5, '#5a6878');
    steel.addColorStop(1, '#394350');
    ctx.fillStyle = steel;
    ctx.fillRect(0, 0, 512, 128);

    // Illuminated deep navy precinct lightbox interior
    const navy = ctx.createRadialGradient(256, 64, 20, 256, 64, 260);
    navy.addColorStop(0, '#163560');
    navy.addColorStop(0.7, '#0d2040');
    navy.addColorStop(1, '#081326');
    ctx.fillStyle = navy;
    ctx.fillRect(10, 10, 492, 108);

    // Glowing official precinct blue inner perimeter line
    ctx.save();
    ctx.shadowColor = '#3aa8ff';
    ctx.shadowBlur = 10;
    ctx.strokeStyle = '#4cb8ff';
    ctx.lineWidth = 4;
    ctx.strokeRect(16, 16, 480, 96);
    ctx.restore();

    // Helper: draw official 5-sided heraldic precinct badge/shield emblem
    const drawShieldBadge = (cx: number, cy: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(20, -16);
      ctx.lineTo(17, 6);
      ctx.quadraticCurveTo(10, 20, 0, 26);
      ctx.quadraticCurveTo(-10, 20, -17, 6);
      ctx.lineTo(-20, -16);
      ctx.closePath();

      const badgeGrad = ctx.createLinearGradient(0, -24, 0, 26);
      badgeGrad.addColorStop(0, '#f3d782');
      badgeGrad.addColorStop(0.55, '#c89e44');
      badgeGrad.addColorStop(1, '#8c6922');
      ctx.fillStyle = badgeGrad;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#e8f4ff';
      ctx.stroke();

      // Inner navy shield core & crisp center star
      ctx.beginPath();
      ctx.moveTo(0, -15);
      ctx.lineTo(12, -10);
      ctx.lineTo(10, 4);
      ctx.quadraticCurveTo(6, 12, 0, 16);
      ctx.quadraticCurveTo(-6, 12, -10, 4);
      ctx.lineTo(-12, -10);
      ctx.closePath();
      ctx.fillStyle = '#0e2446';
      ctx.fill();

      ctx.fillStyle = '#d6f0ff';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 7.5 : 3.2;
        const ang = (i / 10) * Math.PI * 2 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
        else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    drawShieldBadge(54, 64);
    drawShieldBadge(458, 64);

    // Subtle steel horizontal rule accents above & below text
    ctx.fillStyle = 'rgba(140, 200, 255, 0.45)';
    ctx.fillRect(92, 26, 328, 2.5);
    ctx.fillRect(92, 99, 328, 2.5);

    // Authoritative illuminated POLICE STATION lettering
    ctx.save();
    ctx.shadowColor = '#3aa8ff';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#e6f6ff';
    ctx.font = '700 36px "ChakraPetch", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('POLICE STATION', 256, 63);
    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  private buildBackCivicRow(city: CityConfig): void {
    // Consistent civic layout across all 8 cities right below the backglass:
    // Left: TV Station | Center: Courthouse | Right: Police Station
    // Materials & colors dynamically swap in updateBackCivicTheme(city) to match each city's architectural vibe!
    const civicGroup = new THREE.Group();
    civicGroup.name = 'back_civic_row';
    const backZ = -TABLE_H_3D * 0.5 + 0.14;
    civicGroup.position.set(0, 0.02, backZ);

    this.civicWallPrimaryMat = new THREE.MeshStandardMaterial({
      color: 0x8a5b4a,
      roughness: 0.78,
      metalness: 0.1,
    });
    this.civicWallSecondaryMat = new THREE.MeshStandardMaterial({
      color: 0xc2b098,
      roughness: 0.76,
      metalness: 0.08,
    });
    this.civicTrimMat = new THREE.MeshStandardMaterial({
      color: 0x3b3230,
      roughness: 0.6,
      metalness: 0.3,
    });
    this.civicAccentMat = new THREE.MeshStandardMaterial({
      color: city.primaryColor,
      emissive: city.primaryColor,
      emissiveIntensity: 0.55,
      roughness: 0.35,
    });
    this.civicWindowMat = new THREE.MeshStandardMaterial({
      color: 0xffe4a8,
      emissive: 0xffc466,
      emissiveIntensity: 0.95,
      roughness: 0.22,
    });
    this.civicPoliceGlobeMat = new THREE.MeshStandardMaterial({
      color: 0x3aa8ff,
      emissive: 0x2690ff,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    this.civicBeaconMat = new THREE.MeshStandardMaterial({
      color: 0xff3b3b,
      emissive: 0xff2233,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });

    const metalMat = new THREE.MeshStandardMaterial({ color: 0x626872, roughness: 0.4, metalness: 0.78 });
    const chromeSteelMat = new THREE.MeshStandardMaterial({ color: 0xaab6c4, roughness: 0.26, metalness: 0.86 });
    const brassBadgeMat = new THREE.MeshStandardMaterial({ color: 0xd9b25a, roughness: 0.28, metalness: 0.82 });

    // Shared raised sidewalk terrace along the back edge
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.14, 0.72), this.civicTrimMat);
    terrace.position.set(0, 0.07, 0);
    terrace.receiveShadow = true;
    civicGroup.add(terrace);

    // =========================================================================
    // 1. LEFT: TV STATION (x = -3.15)
    // =========================================================================
    const tv = new THREE.Group();
    tv.name = 'civic_tv_station';
    tv.position.set(-3.15, 0.14, 0);

    // Main broadcast studio building
    const tvBody = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.32, 0.58), this.civicWallPrimaryMat);
    tvBody.position.set(0, 0.66, 0);
    tvBody.castShadow = true;
    tvBody.receiveShadow = true;
    tv.add(tvBody);

    // Architectural studio facade horizontal trim fins & glass control room windows
    for (const wy of [0.42, 0.88]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.22, 0.04), this.civicWindowMat);
      strip.position.set(0, wy, 0.295);
      tv.add(strip);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.05, 0.09), this.civicTrimMat);
      sill.position.set(0, wy - 0.13, 0.3);
      tv.add(sill);
    }

    // Glowing city-accent studio marquee band
    const tvAccentBand = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.09, 0.64), this.civicAccentMat);
    tvAccentBand.position.set(0, 1.34, 0);
    tv.add(tvAccentBand);

    // Sleek broadcast marquee / neon-accented studio sign with antenna & ON AIR framing
    const tvMarqueeGroup = new THREE.Group();
    tvMarqueeGroup.position.set(-0.08, 1.59, 0.25);

    const tvHousing = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.4, 0.12), metalMat);
    tvMarqueeGroup.add(tvHousing);

    // Top & bottom neon accent tube rails on the broadcast marquee
    const tvTopNeon = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.036, 0.15), this.civicAccentMat);
    tvTopNeon.position.set(0, 0.21, 0.01);
    const tvBotNeon = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.032, 0.15), this.civicAccentMat);
    tvBotNeon.position.set(0, -0.21, 0.01);
    tvMarqueeGroup.add(tvTopNeon, tvBotNeon);

    // Brushed steel studio stanchions anchoring marquee to roofline
    for (const sx of [-0.66, 0.66]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.08), chromeSteelMat);
      leg.position.set(sx, -0.22, -0.02);
      tvMarqueeGroup.add(leg);
    }

    // Side-mounted glowing red ON AIR studio beacon pod
    const onAirPod = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 10), this.civicBeaconMat);
    onAirPod.position.set(-0.91, 0, 0.02);
    tvMarqueeGroup.add(onAirPod);

    // Twin V-shaped mini studio broadcast antennas crowning the marquee frame
    for (const dir of [-1, 1]) {
      const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, 0.34, 6), chromeSteelMat);
      whip.position.set(0.58 + dir * 0.08, 0.36, -0.01);
      whip.rotation.z = -dir * 0.38;
      tvMarqueeGroup.add(whip);
    }

    // Front illuminated studio marquee face
    const tvTex = this.makeTvStationSignTexture();
    const tvSignMat = new THREE.MeshStandardMaterial({
      map: tvTex,
      emissiveMap: tvTex,
      emissive: new THREE.Color(0xfff4de),
      emissiveIntensity: 0.85,
      roughness: 0.28,
    });
    const tvSignFace = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 0.36), tvSignMat);
    tvSignFace.position.set(0, 0, 0.065);
    tvMarqueeGroup.add(tvSignFace);
    tv.add(tvMarqueeGroup);

    // Rooftop Satellite Dish + Broadcast Antenna Spire with pulsing beacon
    const dishBase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.24, 8), metalMat);
    dishBase.position.set(-0.94, 1.48, -0.08);
    tv.add(dishBase);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), this.civicWallSecondaryMat);
    dish.position.set(-0.94, 1.66, -0.05);
    dish.rotation.x = Math.PI * 0.72;
    dish.rotation.z = -0.25;
    tv.add(dish);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.85, 6), metalMat);
    spire.position.set(0.92, 1.78, -0.06);
    tv.add(spire);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), this.civicBeaconMat);
    beacon.position.set(0.92, 2.22, -0.06);
    tv.add(beacon);

    civicGroup.add(tv);

    // =========================================================================
    // 2. CENTER: COURTHOUSE (x = 0.0)
    // =========================================================================
    const court = new THREE.Group();
    court.name = 'civic_courthouse';
    court.position.set(0, 0.14, -0.02);

    // Wide classical stone steps
    const step1 = new THREE.Mesh(new THREE.BoxGeometry(3.12, 0.12, 0.78), this.civicWallSecondaryMat);
    step1.position.set(0, 0.06, 0.08);
    court.add(step1);
    const step2 = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.1, 0.68), this.civicWallSecondaryMat);
    step2.position.set(0, 0.16, 0.04);
    court.add(step2);

    // Main Courthouse facade behind colonnade
    const courtBody = new THREE.Mesh(new THREE.BoxGeometry(2.74, 1.24, 0.52), this.civicWallSecondaryMat);
    courtBody.position.set(0, 0.82, -0.04);
    courtBody.castShadow = true;
    courtBody.receiveShadow = true;
    court.add(courtBody);

    // Glowing classical windows & recessed central doorway
    for (const wx of [-0.95, -0.48, 0.48, 0.95]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.56, 0.04), this.civicWindowMat);
      win.position.set(wx, 0.84, 0.225);
      court.add(win);
    }
    const courtDoor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.62, 0.05), this.civicTrimMat);
    courtDoor.position.set(0, 0.52, 0.225);
    court.add(courtDoor);

    // 6 Sculpted Classical Columns with capitals across front portico
    const colGeo = new THREE.CylinderGeometry(0.055, 0.064, 1.08, 10);
    const capGeo = new THREE.BoxGeometry(0.16, 0.06, 0.16);
    for (const cx of [-1.18, -0.71, -0.24, 0.24, 0.71, 1.18]) {
      const col = new THREE.Mesh(colGeo, this.civicWallSecondaryMat);
      col.position.set(cx, 0.75, 0.3);
      col.castShadow = true;
      court.add(col);
      const cap = new THREE.Mesh(capGeo, this.civicWallSecondaryMat);
      cap.position.set(cx, 1.31, 0.3);
      court.add(cap);
    }

    // Classical stone entablature: lower architrave ledge + carved marble frieze + projecting cornice
    const architrave = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.06, 0.74), this.civicWallSecondaryMat);
    architrave.position.set(0, 1.34, 0.05);
    court.add(architrave);

    const frieze = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.24, 0.68), this.civicWallSecondaryMat);
    frieze.position.set(0, 1.46, 0.04);
    court.add(frieze);

    // Carved stone/marble COURTHOUSE inscription tablet integrated directly into the classical frieze
    const courtTex = this.makeCourthouseSignTexture();
    this.civicCourtSignMat = new THREE.MeshStandardMaterial({
      map: courtTex,
      emissiveMap: courtTex,
      emissive: new THREE.Color(0xffe0b0),
      emissiveIntensity: 0.22,
      roughness: 0.78,
      metalness: 0.04,
    });
    const courtSignFace = new THREE.Mesh(new THREE.PlaneGeometry(2.14, 0.23), this.civicCourtSignMat);
    courtSignFace.position.set(0, 1.46, 0.386);
    court.add(courtSignFace);

    // Flanking carved stone pilaster blocks tying the inscription into the outer columns
    for (const px of [-1.18, 1.18]) {
      const triglyph = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.06), this.civicTrimMat);
      triglyph.position.set(px, 1.46, 0.37);
      court.add(triglyph);
    }

    // Projecting classical cornice shelf crowning the inscription right below the pediment
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(3.08, 0.06, 0.78), this.civicWallSecondaryMat);
    cornice.position.set(0, 1.59, 0.06);
    court.add(cornice);

    // Classical triangular pediment roof sitting flush atop the carved cornice
    const pedShape = new THREE.Shape();
    pedShape.moveTo(-1.5, 0);
    pedShape.lineTo(1.5, 0);
    pedShape.lineTo(0, 0.38);
    pedShape.closePath();
    const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: 0.64, bevelEnabled: false });
    pedGeo.translate(0, 0, -0.32);
    const pediment = new THREE.Mesh(pedGeo, this.civicWallPrimaryMat);
    pediment.position.set(0, 1.62, 0.04);
    court.add(pediment);

    const domeDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.2, 14), this.civicWallSecondaryMat);
    domeDrum.position.set(0, 2.0, -0.06);
    court.add(domeDrum);
    const domeCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.33, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      this.civicAccentMat,
    );
    domeCap.position.set(0, 2.1, -0.06);
    court.add(domeCap);

    civicGroup.add(court);

    // =========================================================================
    // 3. RIGHT: POLICE STATION (x = +3.15)
    // =========================================================================
    const police = new THREE.Group();
    police.name = 'civic_police_station';
    police.position.set(3.15, 0.14, 0);

    // Heavy rusticated stone precinct base + upper headquarters block
    const polBase = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.42, 0.64), this.civicTrimMat);
    polBase.position.set(0, 0.21, 0);
    police.add(polBase);

    const polBody = new THREE.Mesh(new THREE.BoxGeometry(2.52, 1.02, 0.58), this.civicWallPrimaryMat);
    polBody.position.set(0, 0.92, 0);
    polBody.castShadow = true;
    polBody.receiveShadow = true;
    police.add(polBody);

    // Recessed precinct entrance + twin glowing blue precinct globes!
    const polDoor = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.56, 0.06), this.civicTrimMat);
    polDoor.position.set(0, 0.34, 0.31);
    police.add(polDoor);

    for (const gx of [-0.42, 0.42]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.36, 8), metalMat);
      post.position.set(gx, 0.42, 0.34);
      police.add(post);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), this.civicPoliceGlobeMat);
      globe.position.set(gx, 0.62, 0.34);
      police.add(globe);
    }

    // Upper precinct office windows
    for (const wx of [-0.88, -0.34, 0.34, 0.88]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.04), this.civicWindowMat);
      win.position.set(wx, 1.02, 0.295);
      police.add(win);
    }

    // Precinct cornice cap
    const polCap = new THREE.Mesh(new THREE.BoxGeometry(2.66, 0.11, 0.66), this.civicWallSecondaryMat);
    polCap.position.set(0, 1.46, 0);
    police.add(polCap);

    // Official illuminated precinct sign with brushed steel frame, blue light bars & 3D heraldic badge crest
    const polSignGroup = new THREE.Group();
    polSignGroup.position.set(-0.04, 1.71, 0.25);

    const polSteelBox = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.38, 0.12), chromeSteelMat);
    polSignGroup.add(polSteelBox);

    // Stepped steel hood cap & mounting base rail
    const polSignCap = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.045, 0.16), metalMat);
    polSignCap.position.set(0, 0.21, 0.01);
    const polSignFoot = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.045, 0.14), metalMat);
    polSignFoot.position.set(0, -0.21, 0);
    polSignGroup.add(polSignCap, polSignFoot);

    // Twin vertical illuminated precinct-blue light bars flanking the steel housing
    for (const bx of [-0.88, 0.88]) {
      const blueBar = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.36, 0.13), this.civicPoliceGlobeMat);
      blueBar.position.set(bx, 0, 0.01);
      polSignGroup.add(blueBar);
    }

    // Sculpted 3D heraldic shield/badge crest crowning the top center of the precinct sign
    const crestShape = new THREE.Shape();
    crestShape.moveTo(0, 0.14);
    crestShape.lineTo(0.13, 0.09);
    crestShape.lineTo(0.11, -0.04);
    crestShape.quadraticCurveTo(0.06, -0.11, 0, -0.14);
    crestShape.quadraticCurveTo(-0.06, -0.11, -0.11, -0.04);
    crestShape.lineTo(-0.13, 0.09);
    crestShape.closePath();
    const crestGeo = new THREE.ExtrudeGeometry(crestShape, { depth: 0.045, bevelEnabled: false });
    crestGeo.translate(0, 0, -0.022);
    const crestMesh = new THREE.Mesh(crestGeo, brassBadgeMat);
    crestMesh.position.set(0, 0.3, 0.02);
    polSignGroup.add(crestMesh);

    const crestCore = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), this.civicPoliceGlobeMat);
    crestCore.position.set(0, 0.3, 0.05);
    polSignGroup.add(crestCore);

    // Front illuminated precinct sign face
    const polTex = this.makePoliceStationSignTexture();
    const polSignMat = new THREE.MeshStandardMaterial({
      map: polTex,
      emissiveMap: polTex,
      emissive: new THREE.Color(0x9ce0ff),
      emissiveIntensity: 0.82,
      roughness: 0.26,
    });
    const polSignFace = new THREE.Mesh(new THREE.PlaneGeometry(1.64, 0.35), polSignMat);
    polSignFace.position.set(0, 0, 0.065);
    polSignGroup.add(polSignFace);
    police.add(polSignGroup);

    // Rooftop comms dish / patrol antenna
    const polMast = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, 0.56, 8), metalMat);
    polMast.position.set(0.96, 1.76, -0.06);
    police.add(polMast);

    civicGroup.add(police);

    this.tableGroup.add(civicGroup);
    this.updateBackCivicTheme(city);
  }

  private updateBackCivicTheme(city: CityConfig): void {
    if (!this.civicWallPrimaryMat) return;
    // Distinct architectural materials/colors per city while keeping TV Station / Courthouse / Police Station layout identical!
    const palettes: Record<
      string,
      { primary: number; secondary: number; trim: number; accent: number; window: number; rough: number }
    > = {
      oakland: { primary: 0x8b4a36, secondary: 0xd1b894, trim: 0x3b2c26, accent: 0xd98a2b, window: 0xffd27a, rough: 0.8 },
      'los-angeles': { primary: 0xc99672, secondary: 0xead7bc, trim: 0x4d3a34, accent: 0xe8a838, window: 0xffe099, rough: 0.72 },
      atlanta: { primary: 0x943d2c, secondary: 0xd9be98, trim: 0x3a2824, accent: 0x4ca6a8, window: 0xffcf78, rough: 0.82 },
      minneapolis: { primary: 0x4f6473, secondary: 0xbac7d1, trim: 0x26313b, accent: 0x3f9aa8, window: 0xffe29e, rough: 0.65 },
      baltimore: { primary: 0x8a3238, secondary: 0xdcd4ca, trim: 0x2c282a, accent: 0x4aa1ad, window: 0xffd888, rough: 0.82 },
      miami: { primary: 0xd67c8a, secondary: 0xf0e3d5, trim: 0x385866, accent: 0x4ba8b5, window: 0xfff0b3, rough: 0.62 },
      barcelona: { primary: 0xb56d4a, secondary: 0xe0c7a4, trim: 0x422d26, accent: 0x3b8ea5, window: 0xffd78c, rough: 0.76 },
      medellin: { primary: 0xa64e3e, secondary: 0xd8c3a8, trim: 0x342a28, accent: 0x4ca39f, window: 0xffd47d, rough: 0.8 },
    };
    const pal = palettes[city.id] ?? palettes.oakland;

    this.civicWallPrimaryMat.color.setHex(pal.primary);
    this.civicWallPrimaryMat.roughness = pal.rough;
    this.civicWallSecondaryMat.color.setHex(pal.secondary);
    this.civicWallSecondaryMat.roughness = Math.max(0.55, pal.rough - 0.06);
    this.civicTrimMat.color.setHex(pal.trim);
    this.civicAccentMat.color.setHex(pal.accent);
    this.civicAccentMat.emissive.setHex(pal.accent);
    this.civicWindowMat.color.setHex(pal.window);
    this.civicWindowMat.emissive.setHex(pal.window);
    if (this.civicCourtSignMat) {
      // Gently harmonize the carved limestone tablet with the city's stone tone while preserving high legibility
      this.civicCourtSignMat.color.setHex(pal.secondary).lerp(new THREE.Color(0xffffff), 0.65);
    }
  }

  private buildArcadeCabinet(city: CityConfig): void {
    // Weathered dark iron & architectural city-block urban cabinet
    const cabMat = new THREE.MeshStandardMaterial({
      color: 0x201918,
      roughness: 0.52,
      metalness: 0.45,
    });
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: 0xc6a06c,
      roughness: 0.28,
      metalness: 0.82,
    });

    const wallThick = 0.55;
    const wallHeight = 1.65;
    const outerW = TABLE_W_3D + wallThick * 2;
    const outerH = TABLE_H_3D + wallThick * 2;

    // Cabinet base box under playfield
    const baseBox = new THREE.Mesh(new THREE.BoxGeometry(outerW, 1.8, outerH), cabMat);
    baseBox.position.set(0, -0.96, 0);
    baseBox.receiveShadow = true;
    this.tableGroup.add(baseBox);

    // Left & Right architectural city-block sidewalls (brick, carved stone, windows, doors, murals & open street gaps)
    this.buildCityBlockSideWall(-1, wallThick, wallHeight, outerH, city);
    this.buildCityBlockSideWall(1, wallThick, wallHeight, outerH, city);

    // Top cabinet header wall
    const topWall = new THREE.Mesh(new THREE.BoxGeometry(outerW, wallHeight + 0.3, wallThick), cabMat);
    topWall.position.set(0, wallHeight * 0.42, -TABLE_H_3D * 0.5 - wallThick * 0.5);
    topWall.castShadow = true;
    this.tableGroup.add(topWall);

    // Back-of-playfield Civic Skyline Row right below the backglass: TV Station (L), Courthouse (C), Police Station (R)
    this.buildBackCivicRow(city);

    // Front brushed bronze lockdown bar
    const lockBar = new THREE.Mesh(new THREE.BoxGeometry(outerW + 0.18, 0.52, 0.72), bronzeMat);
    lockBar.position.set(0, 0.22, TABLE_H_3D * 0.5 + 0.36);
    lockBar.castShadow = true;
    this.tableGroup.add(lockBar);

    // Warm bronze side glass rails along top edges of left/right walls
    const sideRailGeo = new THREE.BoxGeometry(0.18, 0.14, outerH);
    const leftRail = new THREE.Mesh(sideRailGeo, bronzeMat);
    leftRail.position.set(-TABLE_W_3D * 0.5 - wallThick * 0.5, wallHeight * 0.35 + wallHeight * 0.5 + 0.05, 0);
    this.tableGroup.add(leftRail);

    const rightRail = new THREE.Mesh(sideRailGeo, bronzeMat);
    rightRail.position.set(TABLE_W_3D * 0.5 + wallThick * 0.5, wallHeight * 0.35 + wallHeight * 0.5 + 0.05, 0);
    this.tableGroup.add(rightRail);

    // Warm subtle accent trim strips inside the cabinet walls (no harsh cyberpunk glow)
    const trimMatPrimary = new THREE.MeshStandardMaterial({
      color: city.primaryColor,
      emissive: city.primaryColor,
      emissiveIntensity: 0.38,
      roughness: 0.38,
    });
    const trimMatSecondary = new THREE.MeshStandardMaterial({
      color: city.secondaryColor,
      emissive: city.secondaryColor,
      emissiveIntensity: 0.38,
      roughness: 0.38,
    });
    this.cabinetTrimMats.push(trimMatPrimary, trimMatSecondary);

    const stripGeo = new THREE.BoxGeometry(0.07, 0.1, TABLE_H_3D);
    const leftTrim = new THREE.Mesh(stripGeo, trimMatPrimary);
    leftTrim.position.set(-TABLE_W_3D * 0.5 - 0.02, 0.92, 0);
    this.tableGroup.add(leftTrim);

    const rightTrim = new THREE.Mesh(stripGeo, trimMatSecondary);
    rightTrim.position.set(TABLE_W_3D * 0.5 + 0.02, 0.92, 0);
    this.tableGroup.add(rightTrim);

    // Glowing RED NEON edge tubes framing the outer rails, front lockdown bar & backbox!
    // Subtle dark-ruby glass in normal play; ignites & pulses dramatically on Red Alert or Multiball!
    const makeRedNeonMat = () => {
      const m = new THREE.MeshStandardMaterial({
        color: 0x6b1018,
        emissive: 0xff1628,
        emissiveIntensity: 0.14,
        roughness: 0.22,
        metalness: 0.15,
      });
      this.redNeonTubeMats.push(m);
      return m;
    };

    const neonMatLeft = makeRedNeonMat();
    const neonMatRight = makeRedNeonMat();
    const neonMatFront = makeRedNeonMat();
    const neonMatTop = makeRedNeonMat();

    const railTopY = wallHeight * 0.35 + wallHeight * 0.5 + 0.14;
    const outerSideX = TABLE_W_3D * 0.5 + wallThick + 0.04;
    const sideTubeGeo = new THREE.CylinderGeometry(0.068, 0.068, outerH + 0.24, 12);
    sideTubeGeo.rotateX(Math.PI * 0.5);

    const leftNeonTop = new THREE.Mesh(sideTubeGeo, neonMatLeft);
    leftNeonTop.position.set(-outerSideX, railTopY, 0.06);
    this.tableGroup.add(leftNeonTop);

    const leftNeonLower = new THREE.Mesh(sideTubeGeo, neonMatLeft);
    leftNeonLower.position.set(-outerSideX - 0.02, 0.64, 0.06);
    this.tableGroup.add(leftNeonLower);

    const rightNeonTop = new THREE.Mesh(sideTubeGeo, neonMatRight);
    rightNeonTop.position.set(outerSideX, railTopY, 0.06);
    this.tableGroup.add(rightNeonTop);

    const rightNeonLower = new THREE.Mesh(sideTubeGeo, neonMatRight);
    rightNeonLower.position.set(outerSideX + 0.02, 0.64, 0.06);
    this.tableGroup.add(rightNeonLower);

    // Front lockdown bar red neon edge tube
    const frontTubeGeo = new THREE.CylinderGeometry(0.072, 0.072, outerW + 0.28, 12);
    frontTubeGeo.rotateZ(Math.PI * 0.5);
    const frontNeon = new THREE.Mesh(frontTubeGeo, neonMatFront);
    frontNeon.position.set(0, 0.5, TABLE_H_3D * 0.5 + 0.72);
    this.tableGroup.add(frontNeon);

    // Top rail & backbox flanking red neon tubes
    const topNeon = new THREE.Mesh(frontTubeGeo, neonMatTop);
    topNeon.position.set(0, railTopY + 0.22, -TABLE_H_3D * 0.5 - wallThick + 0.04);
    this.tableGroup.add(topNeon);

    const bbSideGeo = new THREE.CylinderGeometry(0.065, 0.065, 4.35, 10);
    const bbNeonLeft = new THREE.Mesh(bbSideGeo, neonMatLeft);
    bbNeonLeft.position.set(-outerW * 0.5 - 0.22, 2.75, -TABLE_H_3D * 0.5 - 0.28);
    this.tableGroup.add(bbNeonLeft);

    const bbNeonRight = new THREE.Mesh(bbSideGeo, neonMatRight);
    bbNeonRight.position.set(outerW * 0.5 + 0.22, 2.75, -TABLE_H_3D * 0.5 - 0.28);
    this.tableGroup.add(bbNeonRight);

    // 3D Backbox rising at the top of the pinball table
    const backboxBody = new THREE.Mesh(new THREE.BoxGeometry(outerW + 0.4, 4.4, 1.3), cabMat);
    backboxBody.position.set(0, 2.75, -TABLE_H_3D * 0.5 - 0.95);
    this.tableGroup.add(backboxBody);

    // Dynamic backbox marquee displaying the ensemble collective art + vibrant graffiti "SIGNAL" title & live city nameplate
    this.backboxCanvas = document.createElement('canvas');
    this.backboxCanvas.width = 1280;
    this.backboxCanvas.height = 512;
    this.backboxCtx = this.backboxCanvas.getContext('2d')!;
    this.backboxTex = new THREE.CanvasTexture(this.backboxCanvas);
    this.backboxTex.colorSpace = THREE.SRGBColorSpace;
    this.backboxTex.anisotropy = 4;
    this.backboxMat = new THREE.MeshStandardMaterial({
      map: this.backboxTex,
      emissiveMap: this.backboxTex,
      emissive: new THREE.Color(0xfff6ea),
      emissiveIntensity: 0.78,
      roughness: 0.28,
    });
    const marquee = new THREE.Mesh(new THREE.PlaneGeometry(outerW - 0.14, 3.95), this.backboxMat);
    marquee.position.set(0, 2.78, -TABLE_H_3D * 0.5 - 0.28);
    this.tableGroup.add(marquee);

    // Stylized 3D Street-Bird perched on a Lightpost Wire above the backglass as a cabinet topper!
    this.buildStreetBirdTopper();
  }

  private buildStreetBirdTopper(): void {
    const topperGroup = new THREE.Group();
    topperGroup.name = 'street_bird_topper_group';
    // Seated cleanly along the front-top edge of the 3D backbox so the wire & bird pop above SIGNAL!
    topperGroup.position.set(0, 4.96, -TABLE_H_3D * 0.5 - 0.42);
    this.tableGroup.add(topperGroup);

    const loader = new GLTFLoader();
    loader.load(
      'assets/models/street_bird_topper.glb',
      (gltf) => {
        const model = gltf.scene;
        model.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });
        topperGroup.add(model);
        const pivot = model.getObjectByName('StreetBirdPivot');
        if (pivot) {
          pivot.scale.setScalar(1.55);
          this.birdTopperPivot = pivot;
          this.birdTopperBaseY = pivot.position.y;
        }
      },
      undefined,
      () => {
        // Silent fallback if model fails to load
      },
    );
  }

  public exciteStreetBird(duration = 2.0): void {
    this.birdExciteTimer = Math.max(this.birdExciteTimer, duration);
  }

  private drawGraffitiBackglassTitle(
    ctx: CanvasRenderingContext2D,
    text: string,
    cx: number,
    cy: number,
    crimsonSwarm: boolean,
    multiball: boolean,
    city: CityConfig,
  ): void {
    ctx.save();
    ctx.translate(cx, cy);

    // Bold, sharp geometric urban stencil-arcade typography (distinct from slanted comic/bubble fonts)
    const fontSpec = '700 112px ChakraPetch, Audiowide, sans-serif';
    ctx.font = fontSpec;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'miter';
    ctx.miterLimit = 3;
    ctx.lineCap = 'butt';

    // Wide architectural tracking for unmistakable arcade marquee legibility
    const chars = Array.from(text);
    const tracking = 14;
    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const totalW = widths.reduce((sum, w) => sum + w, 0) + tracking * Math.max(0, chars.length - 1);
    const halfW = totalW * 0.5;
    const charX: number[] = [];
    let cursorX = -halfW;
    for (let i = 0; i < chars.length; i++) {
      charX.push(cursorX + widths[i] * 0.5);
      cursorX += widths[i] + tracking;
    }

    const strokeTracked = (ox: number, oy: number) => {
      for (let i = 0; i < chars.length; i++) {
        ctx.strokeText(chars[i], charX[i] + ox, oy);
      }
    };
    const fillTracked = (ox: number, oy: number) => {
      for (let i = 0; i < chars.length; i++) {
        ctx.fillText(chars[i], charX[i] + ox, oy);
      }
    };

    // 1. Crisp geometric dark marquee backing bar with chamfered corners for high contrast
    const barW = totalW + 64;
    const barH = 104;
    const cut = 18;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-barW * 0.5 + cut, -barH * 0.5);
    ctx.lineTo(barW * 0.5 - cut, -barH * 0.5);
    ctx.lineTo(barW * 0.5, -barH * 0.5 + cut);
    ctx.lineTo(barW * 0.5, barH * 0.5 - cut);
    ctx.lineTo(barW * 0.5 - cut, barH * 0.5);
    ctx.lineTo(-barW * 0.5 + cut, barH * 0.5);
    ctx.lineTo(-barW * 0.5, barH * 0.5 - cut);
    ctx.lineTo(-barW * 0.5, -barH * 0.5 + cut);
    ctx.closePath();
    const plateGrad = ctx.createLinearGradient(0, -barH * 0.5, 0, barH * 0.5);
    plateGrad.addColorStop(0, crimsonSwarm ? 'rgba(54, 4, 12, 0.78)' : 'rgba(12, 8, 14, 0.76)');
    plateGrad.addColorStop(1, crimsonSwarm ? 'rgba(26, 2, 8, 0.86)' : 'rgba(18, 10, 18, 0.84)');
    ctx.fillStyle = plateGrad;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = crimsonSwarm
      ? 'rgba(255, 52, 74, 0.85)'
      : multiball
        ? 'rgba(255, 218, 88, 0.85)'
        : 'rgba(244, 201, 93, 0.7)';
    ctx.stroke();
    ctx.restore();

    // 2. Angular street-stencil corner brackets flanking the title
    const accentColor = crimsonSwarm ? '#ff2a3c' : multiball ? '#ffe066' : city.accentHex || '#3ef2c8';
    ctx.save();
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 4;
    const bx = halfW + 18;
    const by = 40;
    // Left bracket
    ctx.beginPath();
    ctx.moveTo(-bx + 12, -by);
    ctx.lineTo(-bx, -by);
    ctx.lineTo(-bx, by);
    ctx.lineTo(-bx + 12, by);
    ctx.stroke();
    // Right bracket
    ctx.beginPath();
    ctx.moveTo(bx - 12, -by);
    ctx.lineTo(bx, -by);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx - 12, by);
    ctx.stroke();
    ctx.restore();

    // 3. Sharp stepped 3D architectural bevel extrusion (clean down-right block drop)
    for (let step = 8; step >= 1; step--) {
      ctx.lineWidth = 14;
      ctx.strokeStyle = step > 5 ? '#060307' : '#2c0814';
      strokeTracked(step * 0.9, step * 1.15);
      ctx.fillStyle = step > 4 ? '#08040a' : '#3a0b1a';
      fillTracked(step * 0.9, step * 1.15);
    }

    // 4. Crisp outer neon arcade halo stroke
    ctx.save();
    ctx.shadowColor = crimsonSwarm
      ? 'rgba(255, 32, 56, 0.95)'
      : multiball
        ? 'rgba(255, 214, 72, 0.95)'
        : 'rgba(255, 196, 64, 0.85)';
    ctx.shadowBlur = 16;
    ctx.lineWidth = 16;
    ctx.strokeStyle = accentColor;
    strokeTracked(0, 0);
    ctx.restore();

    // 5. Razor-sharp jet-black stencil ink outline
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#080408';
    strokeTracked(0, 0);

    // 6. High-contrast warm ivory inner keyline
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#fff6e0';
    strokeTracked(0, 0);

    // 7. Bold metallic gold-to-crimson geometric arcade gradient fill
    const fillGrad = ctx.createLinearGradient(0, -46, 0, 44);
    if (crimsonSwarm) {
      fillGrad.addColorStop(0.0, '#fff7c8');
      fillGrad.addColorStop(0.32, '#ffbe38');
      fillGrad.addColorStop(0.58, '#ff1f38');
      fillGrad.addColorStop(1.0, '#8f0618');
    } else {
      fillGrad.addColorStop(0.0, '#fff8d6');
      fillGrad.addColorStop(0.34, '#ffd24c');
      fillGrad.addColorStop(0.54, '#ff8f1f');
      fillGrad.addColorStop(0.76, '#e61e42');
      fillGrad.addColorStop(1.0, '#8a0d2f');
    }
    ctx.fillStyle = fillGrad;
    fillTracked(0, 0);

    // 8. Razor-crisp upper specular bevel band + urban stencil horizontal hairline cut
    ctx.save();
    ctx.beginPath();
    ctx.rect(-halfW - 24, -56, totalW + 48, 44);
    ctx.clip();
    const bevelGrad = ctx.createLinearGradient(0, -48, 0, -4);
    bevelGrad.addColorStop(0, 'rgba(255, 255, 250, 0.52)');
    bevelGrad.addColorStop(0.7, 'rgba(255, 255, 245, 0.08)');
    bevelGrad.addColorStop(1, 'rgba(255, 255, 245, 0)');
    ctx.fillStyle = bevelGrad;
    fillTracked(0, -1);
    ctx.restore();

    // Subtle horizontal stencil-cut accent line across the geometric midline
    ctx.save();
    ctx.fillStyle = 'rgba(10, 5, 10, 0.55)';
    ctx.fillRect(-halfW - 6, -1.5, totalW + 12, 3);
    ctx.restore();

    ctx.restore();
  }

  private drawBackboxMarquee(city: CityConfig, multiball: boolean, crimsonSwarm = false): void {
    this.lastMultiballDraw = multiball;
    this.lastCrimsonSwarmDraw = crimsonSwarm;
    const ctx = this.backboxCtx;
    const w = this.backboxCanvas.width;
    const h = this.backboxCanvas.height;

    // Always showcase the high-impact ensemble collective backglass artwork (fallback to city backdrop)
    const cityImg = this.cityBackdropImages[city.backdropKey];
    const artImg =
      this.backboxArtImg && this.backboxArtImg.complete && this.backboxArtImg.naturalWidth > 0
        ? this.backboxArtImg
        : cityImg && cityImg.complete && cityImg.naturalWidth > 0
          ? cityImg
          : null;

    if (artImg) {
      const iw = artImg.naturalWidth;
      const ih = artImg.naturalHeight;
      const scale = Math.max(w / iw, h / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      ctx.drawImage(artImg, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);

      // Subtle city-reactive warm dusk rim tint (preserves full clarity & brightness on all women's faces!)
      ctx.save();
      ctx.globalCompositeOperation = 'soft-light';
      const tint = ctx.createLinearGradient(0, 0, w, 0);
      tint.addColorStop(0, crimsonSwarm ? '#ff1e34' : city.primaryHex);
      tint.addColorStop(0.5, crimsonSwarm ? '#ffb838' : city.accentHex);
      tint.addColorStop(1, crimsonSwarm ? '#ff1e34' : city.secondaryHex);
      ctx.globalAlpha = crimsonSwarm ? 0.34 : 0.22;
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();

      // Light top & bottom legibility scrims ONLY behind title & city ribbon — middle portrait band stays 100% luminous
      const topScrim = ctx.createLinearGradient(0, 0, 0, 170);
      topScrim.addColorStop(0, crimsonSwarm ? 'rgba(68, 4, 12, 0.58)' : 'rgba(16, 7, 11, 0.52)');
      topScrim.addColorStop(1, 'rgba(16, 7, 11, 0)');
      ctx.fillStyle = topScrim;
      ctx.fillRect(0, 0, w, 170);

      const botScrim = ctx.createLinearGradient(0, h - 125, 0, h);
      botScrim.addColorStop(0, 'rgba(14, 6, 10, 0)');
      botScrim.addColorStop(1, crimsonSwarm ? 'rgba(62, 4, 10, 0.82)' : 'rgba(14, 6, 10, 0.78)');
      ctx.fillStyle = botScrim;
      ctx.fillRect(0, h - 125, w, 125);
    } else {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, crimsonSwarm ? '#3a060b' : '#1e1210');
      grad.addColorStop(0.5, crimsonSwarm ? '#6b0a14' : '#301a16');
      grad.addColorStop(1, '#1a1514');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    // Warm gold / crimson street-art double frame
    ctx.strokeStyle = crimsonSwarm ? '#ff2a3c' : multiball ? '#f4c762' : '#f4c95d';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    ctx.strokeStyle = crimsonSwarm ? '#ff7b7b' : city.primaryHex;
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, w - 48, h - 48);

    // Bold, vibrant graffiti-style "SIGNAL" backglass title cleanly positioned in the upper sky above all faces
    this.drawGraffitiBackglassTitle(ctx, 'SIGNAL', w * 0.5, 78, crimsonSwarm, multiball, city);

    // Crisp street-art city nameplate ribbon directly below the title (100% visible above cabinet rail & above all faces!)
    const cityLabel = crimsonSwarm ? 'CRIMSON SWARM' : city.name;
    ctx.save();
    ctx.font = '700 34px Audiowide, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labelW = ctx.measureText(cityLabel).width;
    const pillW = Math.min(w - 240, Math.max(260, labelW + 76));
    const pillH = 46;
    const pillX = (w - pillW) * 0.5;
    const pillY = 138;

    // Backing plate with crimson-gold street-art trim
    ctx.fillStyle = crimsonSwarm ? 'rgba(64, 6, 14, 0.9)' : 'rgba(18, 9, 13, 0.88)';
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 12);
    ctx.fill();

    ctx.lineWidth = 3.5;
    ctx.strokeStyle = crimsonSwarm ? '#ff384c' : multiball ? '#ffe066' : '#f4c95d';
    ctx.stroke();

    // Subtle decorative WiFi signal dots flanking the city name
    ctx.fillStyle = crimsonSwarm ? '#ff5c6c' : city.accentHex || '#f4c95d';
    ctx.beginPath();
    ctx.arc(pillX + 20, pillY + pillH * 0.5, 5, 0, Math.PI * 2);
    ctx.arc(pillX + pillW - 20, pillY + pillH * 0.5, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowColor = crimsonSwarm ? 'rgba(255, 20, 40, 0.92)' : 'rgba(12, 4, 8, 0.95)';
    ctx.shadowBlur = 10;
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(10, 4, 7, 0.92)';
    ctx.strokeText(cityLabel, w * 0.5, pillY + pillH * 0.5 + 1);
    ctx.fillStyle = '#fff7eb';
    ctx.fillText(cityLabel, w * 0.5, pillY + pillH * 0.5 + 1);
    ctx.restore();

    this.backboxTex.needsUpdate = true;
  }

  private buildPlayfieldDeck(): void {
    const muralTex = this.texLoader.load('assets/backgrounds/playfield_mural.jpg');
    muralTex.colorSpace = THREE.SRGBColorSpace;
    muralTex.anisotropy = 4;

    const deckGeo = new THREE.PlaneGeometry(TABLE_W_3D, TABLE_H_3D);
    const deckMat = new THREE.MeshStandardMaterial({
      map: muralTex,
      roughness: 0.44,
      metalness: 0.06,
      color: 0xf4e8dc,
    });
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.rotation.x = -Math.PI / 2;
    deck.position.y = 0;
    deck.receiveShadow = true;
    this.tableGroup.add(deck);
  }

  private buildWallsAndRails(physics: PinballPhysics): void {
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x2e2320,
      roughness: 0.48,
      metalness: 0.55,
    });
    const railChromeMat = new THREE.MeshStandardMaterial({
      color: 0xd6c3a5,
      roughness: 0.26,
      metalness: 0.85,
    });
    const guideSteelMat = new THREE.MeshStandardMaterial({
      color: 0x8f7e70,
      roughness: 0.34,
      metalness: 0.78,
    });

    const postGeo = new THREE.CylinderGeometry(0.09, 0.1, 0.48, 12);

    for (const seg of physics.walls) {
      if (seg.kind === 'slingshot') continue;
      if (seg.oneWayNormal) continue;

      const x1 = to3DX(seg.x1);
      const z1 = to3DZ(seg.y1);
      const x2 = to3DX(seg.x2);
      const z2 = to3DZ(seg.y2);
      const len = Math.hypot(x2 - x1, z2 - z1);
      if (len < 0.01) continue;

      const midX = (x1 + x2) * 0.5;
      const midZ = (z1 + z2) * 0.5;
      const angle = Math.atan2(z2 - z1, x2 - x1);

      const isOuter = seg.kind === 'wall';
      const isGuide = seg.kind === 'guide';
      const height = isOuter ? 0.52 : isGuide ? 0.24 : 0.42;
      const thick = isOuter ? 0.16 : isGuide ? 0.055 : 0.11;
      const mat = isOuter ? wallMat : isGuide ? guideSteelMat : railChromeMat;

      const mesh = new THREE.Mesh(new THREE.BoxGeometry(len + thick * 0.5, height, thick), mat);
      mesh.position.set(midX, height * 0.5, midZ);
      mesh.rotation.y = -angle;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.tableGroup.add(mesh);

      if (seg.kind === 'rail') {
        const p1 = new THREE.Mesh(postGeo, railChromeMat);
        p1.position.set(x1, 0.24, z1);
        this.tableGroup.add(p1);
        const p2 = new THREE.Mesh(postGeo, railChromeMat);
        p2.position.set(x2, 0.24, z2);
        this.tableGroup.add(p2);
      }
    }
  }

  private buildRamps(): void {
    const bronzeRailMat = new THREE.MeshStandardMaterial({
      color: 0xd4ba92,
      roughness: 0.24,
      metalness: 0.88,
    });
    const brickFrameMat = new THREE.MeshStandardMaterial({
      map: this.brickTex,
      color: 0x9e6a58,
      roughness: 0.82,
      metalness: 0.08,
    });

    const buildTrackSegment = (
      path: Array<{ x: number; y: number; z: number }>,
      ribbonColor: number,
      postIndices: number[],
    ) => {
      const pts = path.map((p) => new THREE.Vector3(to3DX(p.x), p.z, to3DZ(p.y)));
      const curve = new THREE.CatmullRomCurve3(pts);

      const ribbonMat = new THREE.MeshStandardMaterial({
        color: ribbonColor,
        emissive: ribbonColor,
        emissiveIntensity: 0.34,
        transparent: true,
        opacity: 0.48,
        roughness: 0.26,
        metalness: 0.25,
      });
      this.rampRibbonMats.push(ribbonMat);

      const centerTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.24, 8, false), ribbonMat);
      centerTube.scale.y = 0.22;
      this.tableGroup.add(centerTube);

      const leftPts = pts.map((p) => new THREE.Vector3(p.x - 0.2, p.y + 0.13, p.z));
      const rightPts = pts.map((p) => new THREE.Vector3(p.x + 0.2, p.y + 0.13, p.z));
      const leftRail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(leftPts), 24, 0.045, 6, false), bronzeRailMat);
      const rightRail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rightPts), 24, 0.045, 6, false), bronzeRailMat);
      leftRail.castShadow = true;
      rightRail.castShadow = true;
      this.tableGroup.add(leftRail, rightRail);

      for (const idx of postIndices) {
        const p = pts[idx];
        if (!p || p.y < 0.12) continue;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, p.y, 8), bronzeRailMat);
        post.position.set(p.x, p.y * 0.5, p.z);
        this.tableGroup.add(post);
      }
    };

    const buildWallPortal = (
      side: 'left' | 'right',
      x2d: number,
      y2d: number,
      zHeight: number,
      rotY: number,
      primaryColor: number,
      accentColor: number,
    ) => {
      const grp = new THREE.Group();
      grp.position.set(to3DX(x2d), zHeight, to3DZ(y2d));
      grp.rotation.y = rotY;

      // Brick masonry wall surround framing the portal opening so it looks carved into brick walls
      const brickBacking = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.32, 0.24), brickFrameMat);
      brickBacking.position.set(0, 0.02, -0.14);
      brickBacking.castShadow = true;
      grp.add(brickBacking);

      // Brick archway crown
      const brickArch = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.12, 8, 18, Math.PI), brickFrameMat);
      brickArch.position.set(0, 0.16, 0.02);
      grp.add(brickArch);

      // Swirling stained-glass portal disc
      const discMat = new THREE.MeshBasicMaterial({
        map: this.portalArtTex,
        color: primaryColor,
        transparent: true,
        opacity: 0.94,
        side: THREE.DoubleSide,
      });
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.46, 24), discMat);
      disc.position.z = 0.02;
      grp.add(disc);

      // Counter-rotating glowing neon portal rings
      const outerMat = new THREE.MeshStandardMaterial({
        color: primaryColor,
        emissive: primaryColor,
        emissiveIntensity: 1.5,
        roughness: 0.2,
      });
      const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.055, 10, 28), outerMat);
      outerRing.position.z = 0.05;
      grp.add(outerRing);

      const innerMat = new THREE.MeshStandardMaterial({
        color: accentColor,
        emissive: accentColor,
        emissiveIntensity: 1.3,
        roughness: 0.22,
      });
      const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.036, 8, 24), innerMat);
      innerRing.position.z = 0.08;
      grp.add(innerRing);

      // Living Portal Storyline: luminous crimson-cloaked silhouette stepping through the wall portal + WiFi ripple
      if (!this.portalWalkerTex) {
        this.portalWalkerTex = this.createPortalWalkerTexture();
      }
      const walkerMat = new THREE.MeshBasicMaterial({
        map: this.portalWalkerTex,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const walkerMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.84), walkerMat);
      walkerMesh.position.set(0, 0.04, 0.12);
      grp.add(walkerMesh);

      const signalRippleMat = new THREE.MeshBasicMaterial({
        color: 0x3ef2a8,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const signalRipple = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.49, 28), signalRippleMat);
      signalRipple.position.set(0, 0, 0.11);
      grp.add(signalRipple);

      this.tableGroup.add(grp);
      this.wallPortalVisuals.push({
        side,
        disc,
        outerRing,
        innerRing,
        outerMat,
        innerMat,
        walkerMesh,
        walkerMat,
        signalRipple,
        signalRippleMat,
        phase: this.wallPortalVisuals.length * 1.57,
      });
    };

    const buildGateArch = (gate: { x: number; y: number }, sideSign: number, color: number) => {
      const gateMat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.65,
        roughness: 0.26,
      });
      this.rampGateMats.push(gateMat);

      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.065, 10, 20, Math.PI), gateMat);
      arch.position.set(to3DX(gate.x), 0.12, to3DZ(gate.y));
      arch.rotation.y = sideSign < 0 ? 0.35 : -0.35;
      this.tableGroup.add(arch);
    };

    // LEFT BACK RAMP (Crimson-Gold) -> Back-Left Wall Entry Portal -> warps to Right Side-Wall Exit Portal!
    buildTrackSegment(LEFT_RAMP_ENTRY_PATH, RAMP_WALL_PORTALS.leftEntry.color, [1, 2]);
    buildTrackSegment(LEFT_RAMP_EXIT_PATH, RAMP_WALL_PORTALS.leftExitOnRightWall.color, [0, 1, 2]);
    buildGateArch(LEFT_RAMP_GATE, -1, 0xe8a838);
    buildWallPortal(
      'left',
      RAMP_WALL_PORTALS.leftEntry.x,
      RAMP_WALL_PORTALS.leftEntry.y,
      RAMP_WALL_PORTALS.leftEntry.z,
      0.32,
      RAMP_WALL_PORTALS.leftEntry.color,
      RAMP_WALL_PORTALS.leftEntry.accent,
    );
    buildWallPortal(
      'left',
      RAMP_WALL_PORTALS.leftExitOnRightWall.x,
      RAMP_WALL_PORTALS.leftExitOnRightWall.y,
      RAMP_WALL_PORTALS.leftExitOnRightWall.z,
      -Math.PI * 0.44,
      RAMP_WALL_PORTALS.leftExitOnRightWall.color,
      RAMP_WALL_PORTALS.leftExitOnRightWall.accent,
    );

    // RIGHT BACK RAMP (Emerald-Gold) -> Back-Right Wall Entry Portal -> warps to Left Side-Wall Exit Portal!
    buildTrackSegment(RIGHT_RAMP_ENTRY_PATH, RAMP_WALL_PORTALS.rightEntry.color, [1, 2]);
    buildTrackSegment(RIGHT_RAMP_EXIT_PATH, RAMP_WALL_PORTALS.rightExitOnLeftWall.color, [0, 1, 2]);
    buildGateArch(RIGHT_RAMP_GATE, 1, 0x3ef2a8);
    buildWallPortal(
      'right',
      RAMP_WALL_PORTALS.rightEntry.x,
      RAMP_WALL_PORTALS.rightEntry.y,
      RAMP_WALL_PORTALS.rightEntry.z,
      -0.32,
      RAMP_WALL_PORTALS.rightEntry.color,
      RAMP_WALL_PORTALS.rightEntry.accent,
    );
    buildWallPortal(
      'right',
      RAMP_WALL_PORTALS.rightExitOnLeftWall.x,
      RAMP_WALL_PORTALS.rightExitOnLeftWall.y,
      RAMP_WALL_PORTALS.rightExitOnLeftWall.z,
      Math.PI * 0.44,
      RAMP_WALL_PORTALS.rightExitOnLeftWall.color,
      RAMP_WALL_PORTALS.rightExitOnLeftWall.accent,
    );

    // Overhead Signal Link Arc connecting the left & right wall portals during mural stages & city handoffs
    const linkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(
        to3DX(RAMP_WALL_PORTALS.leftEntry.x),
        RAMP_WALL_PORTALS.leftEntry.z + 0.15,
        to3DZ(RAMP_WALL_PORTALS.leftEntry.y),
      ),
      new THREE.Vector3(to3DX(245), 2.15, to3DZ(92)),
      new THREE.Vector3(
        to3DX(RAMP_WALL_PORTALS.rightEntry.x),
        RAMP_WALL_PORTALS.rightEntry.z + 0.15,
        to3DZ(RAMP_WALL_PORTALS.rightEntry.y),
      ),
    ]);
    this.portalLinkArcMat = new THREE.MeshBasicMaterial({
      color: 0x3ef2a8,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });
    const linkArcMesh = new THREE.Mesh(new THREE.TubeGeometry(linkCurve, 28, 0.036, 8, false), this.portalLinkArcMat);
    this.tableGroup.add(linkArcMesh);
  }

  /** Recessed Hidden Subway Ramp Grates & Subtle Underground Getaway Tracks */
  private buildSubwayRamps(): void {
    const pitMat = new THREE.MeshBasicMaterial({ color: 0x05090a });
    const barMat = new THREE.MeshStandardMaterial({
      color: 0x627378,
      roughness: 0.32,
      metalness: 0.82,
    });
    const badgeTex = this.makeDeckBadgeTexture('SUBWAY', '#3ef2a8', 'rgba(8, 22, 20, 0.94)', '#c8ffeb');
    const badgeMat = new THREE.MeshBasicMaterial({
      map: badgeTex,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });

    const buildGrate = (entry: { x: number; y: number }, side: 'left' | 'right', accentHex: number) => {
      const grp = new THREE.Group();
      grp.position.set(to3DX(entry.x), 0.016, to3DZ(entry.y));

      // Dark recessed stairwell pit flush with playfield
      const pit = new THREE.Mesh(new THREE.CircleGeometry(0.34, 18), pitMat);
      pit.rotation.x = -Math.PI / 2;
      grp.add(pit);

      // Subtle under-grate emerald/amber transit glow
      const glowMat = new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      });
      const glowDisc = new THREE.Mesh(new THREE.CircleGeometry(0.29, 18), glowMat);
      glowDisc.rotation.x = -Math.PI / 2;
      glowDisc.position.y = 0.004;
      grp.add(glowDisc);

      // 4 sleek recessed metallic subway grate bars
      for (let i = -1.5; i <= 1.5; i += 1) {
        const barLen = Math.sqrt(Math.max(0.08, 0.31 * 0.31 - (i * 0.14) * (i * 0.14))) * 1.9;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(barLen, 0.016, 0.028), barMat);
        bar.position.set(0, 0.012, i * 0.14);
        grp.add(bar);
      }

      // Flush glowing transit ring frame
      const ringMat = new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: accentHex,
        emissiveIntensity: 0.55,
        roughness: 0.25,
        metalness: 0.55,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.028, 8, 22), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.018;
      grp.add(ring);

      // Compact flush "SUBWAY" deck label right below the grate
      const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.22), badgeMat);
      badge.rotation.x = -Math.PI / 2;
      badge.position.set(0, 0.016, 0.48);
      grp.add(badge);

      this.tableGroup.add(grp);

      if (side === 'left') {
        this.subwayLeftRingMat = ringMat;
        this.subwayLeftGlowMat = glowMat;
      } else {
        this.subwayRightRingMat = ringMat;
        this.subwayRightGlowMat = glowMat;
      }
    };

    buildGrate(SUBWAY_LEFT_ENTRY, 'left', 0x3ef2a8);
    buildGrate(SUBWAY_RIGHT_ENTRY, 'right', 0xf4c95d);

    // Subtle translucent underground route lines showing the getaway tracks beneath the deck
    const buildSubwayLine = (pts: Array<{ x: number; y: number; z: number }>, colorHex: number) => {
      const vecs = pts.map((p) => new THREE.Vector3(to3DX(p.x), 0.014, to3DZ(p.y)));
      const curve = new THREE.CatmullRomCurve3(vecs);
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
      });
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.032, 6, false), mat);
      this.tableGroup.add(tube);
    };
    buildSubwayLine(SUBWAY_LEFT_PATH, 0x3ef2a8);
    buildSubwayLine(SUBWAY_RIGHT_PATH, 0xf4c95d);

    // Traveling glowing transit marker on deck surface while ball zips underground
    this.subwayBeaconMat = new THREE.MeshBasicMaterial({
      color: 0x3ef2a8,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.subwayBeaconMesh = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.28, 18), this.subwayBeaconMat);
    this.subwayBeaconMesh.rotation.x = -Math.PI / 2;
    this.subwayBeaconMesh.position.y = 0.032;
    this.subwayBeaconMesh.visible = false;
    this.tableGroup.add(this.subwayBeaconMesh);
  }

  private createPortalWalkerTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 192;
    c.height = 240;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, c.width, c.height);

    // Soft crimson-gold portal aura behind the stepping silhouette
    const aura = ctx.createRadialGradient(96, 132, 12, 96, 132, 86);
    aura.addColorStop(0, 'rgba(244, 201, 93, 0.72)');
    aura.addColorStop(0.5, 'rgba(210, 36, 54, 0.45)');
    aura.addColorStop(1, 'rgba(210, 36, 54, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, c.width, c.height);

    // 3 glowing WiFi signal arcs radiating above the raised golden spray can
    ctx.lineCap = 'round';
    const arcRadii = [22, 36, 50];
    arcRadii.forEach((r, idx) => {
      ctx.beginPath();
      ctx.arc(118, 72, r, Math.PI * 1.18, Math.PI * 1.82);
      ctx.lineWidth = 6 - idx;
      ctx.strokeStyle = idx % 2 === 0 ? '#3ef2a8' : '#f4c95d';
      ctx.shadowColor = idx % 2 === 0 ? '#3ef2a8' : '#f4c95d';
      ctx.shadowBlur = 10;
      ctx.stroke();
    });
    ctx.shadowBlur = 0;

    // Stylized crimson-cloaked woman silhouette stepping forward
    ctx.save();
    ctx.fillStyle = '#c81e32';
    ctx.strokeStyle = '#ffd97a';
    ctx.lineWidth = 3.5;

    // Hooded head & flowing crimson cloak
    ctx.beginPath();
    ctx.moveTo(96, 62);
    ctx.bezierCurveTo(118, 62, 126, 86, 120, 108);
    ctx.lineTo(138, 188);
    ctx.quadraticCurveTo(96, 206, 54, 186);
    ctx.lineTo(72, 108);
    ctx.bezierCurveTo(66, 86, 74, 62, 96, 62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner dark hood shadow & warm face rim
    ctx.fillStyle = '#240b10';
    ctx.beginPath();
    ctx.ellipse(96, 92, 15, 19, 0, 0, Math.PI * 2);
    ctx.fill();

    // Raised arm holding gleaming golden spray can
    ctx.strokeStyle = '#c81e32';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(106, 122);
    ctx.lineTo(120, 92);
    ctx.stroke();

    // Golden spray can
    ctx.fillStyle = '#f4c95d';
    ctx.strokeStyle = '#fff8dc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(112, 72, 14, 24, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3ef2a8';
    ctx.fillRect(116, 66, 6, 6);
    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private buildFlippers(physics: PinballPhysics): void {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xf4e0b8,
      emissive: 0xc98a2c,
      emissiveIntensity: 0.16,
      roughness: 0.32,
      metalness: 0.28,
    });
    const rubberMat = new THREE.MeshStandardMaterial({
      color: 0xb8222e,
      emissive: 0x8f1822,
      emissiveIntensity: 0.28,
      roughness: 0.45,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xdcc08c,
      roughness: 0.22,
      metalness: 0.88,
    });

    for (const f of physics.flippers) {
      const group = new THREE.Group();
      group.position.set(to3DX(f.pivotX), 0.02, to3DZ(f.pivotY));

      const len = f.length * SCALE;
      const r0 = f.baseRadius * SCALE;
      const r1 = f.tipRadius * SCALE;

      const shape = new THREE.Shape();
      shape.absarc(0, 0, r0, Math.PI * 0.5, Math.PI * 1.5, false);
      shape.lineTo(len, -r1);
      shape.absarc(len, 0, r1, -Math.PI * 0.5, Math.PI * 0.5, false);
      shape.closePath();

      const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.34,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.03,
        bevelSegments: 2,
      });
      extrudeGeo.rotateX(Math.PI / 2);

      const coreMesh = new THREE.Mesh(extrudeGeo, bodyMat);
      coreMesh.position.y = 0.38;
      coreMesh.castShadow = true;
      coreMesh.receiveShadow = true;
      group.add(coreMesh);

      const bandMesh = new THREE.Mesh(extrudeGeo, rubberMat);
      bandMesh.scale.set(1.02, 0.72, 1.08);
      bandMesh.position.y = 0.34;
      group.add(bandMesh);

      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(r0 * 0.65, r0 * 0.65, 0.46, 16), brassMat);
      bolt.position.y = 0.23;
      group.add(bolt);

      this.tableGroup.add(group);
      this.flipperGroups.set(f.side, group);
    }
  }

  private buildPopBumpers(physics: PinballPhysics): void {
    const ironMat = new THREE.MeshStandardMaterial({
      color: 0x3b302c,
      roughness: 0.36,
      metalness: 0.75,
    });

    physics.bumpers.forEach((b, idx) => {
      const group = new THREE.Group();
      const r = b.radius * SCALE;
      group.position.set(to3DX(b.x), 0, to3DZ(b.y));

      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r * 1.08, 0.2, 20), ironMat);
      skirt.position.y = 0.1;
      skirt.castShadow = true;
      group.add(skirt);

      // Warm stained-glass urban hues: Crimson, Stained-Glass Teal, Warm Streetlamp Gold
      const ringColor = idx === 2 ? 0xe8a838 : idx === 0 ? 0xc82834 : 0x3f9aa8;
      const ringMat = new THREE.MeshStandardMaterial({
        color: ringColor,
        emissive: ringColor,
        emissiveIntensity: 0.55,
        roughness: 0.28,
      });
      const core = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.85, 0.38, 20), ringMat);
      core.position.y = 0.34;
      group.add(core);

      const capMat = new THREE.MeshStandardMaterial({
        color: 0xfaebd7,
        emissive: ringColor,
        emissiveIntensity: 0.32,
        roughness: 0.28,
        metalness: 0.2,
      });
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.02, r * 0.88, 0.18, 20), capMat);
      cap.position.y = 0.58;
      cap.castShadow = true;
      group.add(cap);

      const dome = new THREE.Mesh(new THREE.SphereGeometry(r * 0.56, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), capMat);
      dome.position.y = 0.65;
      group.add(dome);

      this.tableGroup.add(group);
      this.bumperVisuals.set(b.id, { group, capMat, ringMat, baseColor: ringColor });
    });
  }

  private buildStandupTargets(physics: PinballPhysics): void {
    const darkIronMat = new THREE.MeshStandardMaterial({
      color: 0x2a2423,
      roughness: 0.45,
      metalness: 0.72,
    });
    const steelBoxMat = new THREE.MeshStandardMaterial({
      color: 0x463d39,
      roughness: 0.48,
      metalness: 0.62,
    });
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0x111518,
      roughness: 0.1,
      metalness: 0.9,
    });
    const miniBrickMat = new THREE.MeshStandardMaterial({
      map: this.brickTex,
      color: 0x9c6e5e,
      roughness: 0.82,
      metalness: 0.05,
    });

    for (const t of physics.targets) {
      const group = new THREE.Group();
      const bx = to3DX(t.x);
      const bz = to3DZ(t.y);
      group.position.set(bx, 0, bz);
      // Local +Z faces outward along normal (nx, ny) toward the playfield center
      group.rotation.y = Math.atan2(t.nx, t.ny);

      if (t.category === 'community') {
        // 1. URBAN SURVEILLANCE CAMERA ON LIGHTPOST beside a MINI BRICK GRAFFITI-PORTAL WALL
        // Must be KNOCKED OFF so local DIY communities can gather safely!
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 1.05, 10), darkIronMat);
        post.position.set(-0.22, 0.525, -0.02);
        post.castShadow = true;
        group.add(post);

        // Streetlamp top lantern hood (glows warm amber once camera is knocked off!)
        const lanternHood = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.1, 12), darkIronMat);
        lanternHood.position.set(-0.14, 1.08, 0.08);
        group.add(lanternHood);

        const lanternMat = new THREE.MeshStandardMaterial({
          color: 0xffe0a3,
          emissive: 0xe8a838,
          emissiveIntensity: 0.2,
          roughness: 0.25,
        });
        const lanternBulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), lanternMat);
        lanternBulb.position.set(-0.14, 1.0, 0.08);
        group.add(lanternBulb);

        // Mini brick alley wall right beside the lightpost with glowing stained-glass graffiti portal
        const miniWall = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.64, 0.12), miniBrickMat);
        miniWall.position.set(0.14, 0.32, -0.1);
        miniWall.castShadow = true;
        group.add(miniWall);

        const miniPortalMat = new THREE.MeshStandardMaterial({
          map: this.portalArtTex,
          emissiveMap: this.portalArtTex,
          emissive: new THREE.Color(0xf4c762),
          emissiveIntensity: 0.18,
          transparent: true,
          opacity: 0.96,
          roughness: 0.3,
        });
        const miniPortal = new THREE.Mesh(new THREE.CircleGeometry(0.22, 20), miniPortalMat);
        miniPortal.position.set(0.14, 0.34, -0.032);
        group.add(miniPortal);

        // Articulated Surveillance Camera head mounted on the lightpost
        const cameraHead = new THREE.Group();
        cameraHead.position.set(-0.18, 0.76, 0.05);

        const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.28), steelBoxMat);
        camBody.position.set(0, 0, 0.08);
        camBody.castShadow = true;
        cameraHead.add(camBody);

        const camLens = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 0.08, 12), lensMat);
        camLens.rotation.x = Math.PI / 2;
        camLens.position.set(0, -0.01, 0.24);
        cameraHead.add(camLens);

        // Blinking RED surveillance recording LED (turns OFF when knocked offline!)
        const camLedMat = new THREE.MeshStandardMaterial({
          color: 0xff2b2b,
          emissive: 0xff1e1e,
          emissiveIntensity: 1.6,
          roughness: 0.2,
        });
        const camLed = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), camLedMat);
        camLed.position.set(0.05, 0.035, 0.22);
        cameraHead.add(camLed);

        // Subtle red surveillance scan cone aimed down toward the playfield (hides when knocked offline!)
        const scanConeMat = new THREE.MeshBasicMaterial({
          color: 0xd92626,
          transparent: true,
          opacity: 0.2,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const scanCone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.72, 14, 1, true), scanConeMat);
        scanCone.rotation.x = -Math.PI * 0.42;
        scanCone.position.set(0, -0.14, 0.52);
        cameraHead.add(scanCone);

        group.add(cameraHead);

        // Impact bumper pad at base of lightpost so ball hits read clearly
        const statusMat = new THREE.MeshStandardMaterial({
          color: 0xd9383a,
          emissive: 0xd9383a,
          emissiveIntensity: 0.65,
          roughness: 0.3,
        });
        const basePad = new THREE.Mesh(new THREE.BoxGeometry(t.halfW * 2 * SCALE, 0.16, 0.12), statusMat);
        basePad.position.set(0, 0.1, 0.06);
        group.add(basePad);

        this.tableGroup.add(group);
        this.targetVisuals.set(t.id, {
          group,
          category: 'community',
          statusMat,
          baseX: bx,
          baseZ: bz,
          nx: t.nx,
          nz: t.ny,
          cameraHead,
          camLedMat,
          scanCone,
          miniPortalMat,
          lanternMat,
        });
      } else if (t.category === 'comm') {
        // 2. DIY MESH SIGNAL RELAY / ROUTER (must be TURNED ON to broadcast community mesh!)
        const width3D = t.halfW * 2 * SCALE;
        const routerBox = new THREE.Mesh(new THREE.BoxGeometry(width3D, 0.34, 0.2), steelBoxMat);
        routerBox.position.set(0, 0.18, 0);
        routerBox.castShadow = true;
        group.add(routerBox);

        // Dual DIY whip antennas
        const antGeo = new THREE.CylinderGeometry(0.018, 0.022, 0.5, 8);
        const antL = new THREE.Mesh(antGeo, darkIronMat);
        antL.position.set(-width3D * 0.34, 0.56, -0.02);
        antL.rotation.z = 0.16;
        const antR = new THREE.Mesh(antGeo, darkIronMat);
        antR.position.set(width3D * 0.34, 0.56, -0.02);
        antR.rotation.z = -0.16;
        group.add(antL, antR);

        // Rotating top mesh beacon / dish assembly
        const dishGroup = new THREE.Group();
        dishGroup.position.set(0, 0.48, 0);
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.035, 0.22, 8), darkIronMat);
        dishGroup.add(mast);

        const beaconMat = new THREE.MeshStandardMaterial({
          color: 0xe8a838,
          emissive: 0xc82834,
          emissiveIntensity: 0.25,
          roughness: 0.25,
        });
        const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.05, 0.07, 14), beaconMat);
        dish.rotation.x = Math.PI * 0.36;
        dish.position.set(0, 0.14, 0.04);
        dishGroup.add(dish);
        group.add(dishGroup);

        // Front router LED status bar
        const statusMat = new THREE.MeshStandardMaterial({
          color: 0xc82834,
          emissive: 0xc82834,
          emissiveIntensity: 0.35,
          roughness: 0.25,
        });
        const ledBar = new THREE.Mesh(new THREE.BoxGeometry(width3D * 0.78, 0.09, 0.04), statusMat);
        ledBar.position.set(0, 0.22, 0.105);
        group.add(ledBar);

        this.tableGroup.add(group);
        this.targetVisuals.set(t.id, {
          group,
          category: 'comm',
          statusMat,
          baseX: bx,
          baseZ: bz,
          nx: t.nx,
          nz: t.ny,
          dishGroup,
          beaconMat,
        });
      } else if (t.category === 'fridge') {
        // 3. COMMUNITY FRIDGE BANK (glowing glass-front neighborhood fridge to deliver reclaimed Supplies!)
        const width3D = t.halfW * 2 * SCALE;
        const fridgeBodyMat = new THREE.MeshStandardMaterial({
          color: 0xf4eee4,
          roughness: 0.32,
          metalness: 0.25,
        });
        const fridgeShell = new THREE.Mesh(new THREE.BoxGeometry(width3D, 0.72, 0.3), fridgeBodyMat);
        fridgeShell.position.set(0, 0.36, -0.04);
        fridgeShell.castShadow = true;
        group.add(fridgeShell);

        // Glowing glass-front window showing stocked supply shelves
        const statusMat = new THREE.MeshStandardMaterial({
          color: 0x3ef2a8,
          emissive: 0x26d48a,
          emissiveIntensity: 0.55,
          roughness: 0.18,
          metalness: 0.2,
        });
        const glassFront = new THREE.Mesh(new THREE.BoxGeometry(width3D * 0.76, 0.48, 0.05), statusMat);
        glassFront.position.set(0, 0.4, 0.11);
        group.add(glassFront);

        // Roof marquee strip
        const headerBar = new THREE.Mesh(
          new THREE.BoxGeometry(width3D * 0.88, 0.1, 0.08),
          new THREE.MeshStandardMaterial({ color: 0xe8a838, emissive: 0xe8a838, emissiveIntensity: 0.65 }),
        );
        headerBar.position.set(0, 0.74, 0.06);
        group.add(headerBar);

        this.tableGroup.add(group);
        this.targetVisuals.set(t.id, {
          group,
          category: 'fridge',
          statusMat,
          baseX: bx,
          baseZ: bz,
          nx: t.nx,
          nz: t.ny,
        });
      } else if (t.category === 'tag') {
        // 4. WRITER TAG SHOT (lights up neon gold/magenta when The Writer perk is active!)
        const width3D = t.halfW * 2 * SCALE;
        const panel = new THREE.Mesh(new THREE.BoxGeometry(width3D, 0.52, 0.14), darkIronMat);
        panel.position.set(0, 0.28, 0);
        panel.castShadow = true;
        group.add(panel);

        const statusMat = new THREE.MeshStandardMaterial({
          color: 0xe84894,
          emissive: 0xe84894,
          emissiveIntensity: 0.25,
          roughness: 0.25,
        });
        const tagPlate = new THREE.Mesh(new THREE.BoxGeometry(width3D * 0.82, 0.36, 0.05), statusMat);
        tagPlate.position.set(0, 0.29, 0.085);
        group.add(tagPlate);

        this.tableGroup.add(group);
        this.targetVisuals.set(t.id, {
          group,
          category: 'tag',
          statusMat,
          baseX: bx,
          baseZ: bz,
          nx: t.nx,
          nz: t.ny,
        });
      } else if (t.category === 'mural') {
        // 4b. COLLABORATIVE MURAL TARGET (colorful spray-paint easel paddle!)
        const width3D = t.halfW * 2 * SCALE;
        const easel = new THREE.Mesh(new THREE.BoxGeometry(width3D, 0.56, 0.14), darkIronMat);
        easel.position.set(0, 0.3, 0);
        easel.castShadow = true;
        group.add(easel);

        const statusMat = new THREE.MeshStandardMaterial({
          color: 0xff5a9c,
          emissive: 0xff3a8c,
          emissiveIntensity: 0.78,
          roughness: 0.22,
        });
        const canvasPlate = new THREE.Mesh(new THREE.BoxGeometry(width3D * 0.86, 0.38, 0.055), statusMat);
        canvasPlate.position.set(0, 0.31, 0.088);
        group.add(canvasPlate);

        // Mini paint-can cap accents atop the mural target
        const capColors = [0x3ef2c8, 0xffe047, 0xff2b55];
        for (let ci = 0; ci < 3; ci++) {
          const cap = new THREE.Mesh(
            new THREE.CylinderGeometry(0.045, 0.045, 0.11, 10),
            new THREE.MeshStandardMaterial({
              color: capColors[ci],
              emissive: capColors[ci],
              emissiveIntensity: 0.65,
              roughness: 0.25,
            }),
          );
          cap.position.set((ci - 1) * 0.16, 0.62, 0.02);
          group.add(cap);
        }

        this.tableGroup.add(group);
        this.targetVisuals.set(t.id, {
          group,
          category: 'mural',
          statusMat,
          baseX: bx,
          baseZ: bz,
          nx: t.nx,
          nz: t.ny,
        });
      } else if (t.category === 'rally') {
        // 4c. CRIMSON-HOODED POP-UP RALLY TARGET (stylized organizer portrait that pops down when rallied!)
        const width3D = Math.max(0.54, t.halfW * 2 * SCALE);

        // Flush playfield housing slot with glowing rim
        const baseSlot = new THREE.Mesh(new THREE.BoxGeometry(width3D + 0.08, 0.08, 0.16), darkIronMat);
        baseSlot.position.set(0, 0.04, 0);
        group.add(baseSlot);

        const statusMat = new THREE.MeshStandardMaterial({
          color: 0xe6293d,
          emissive: 0xe6293d,
          emissiveIntensity: 0.95,
          roughness: 0.25,
        });
        const baseLedStrip = new THREE.Mesh(new THREE.BoxGeometry(width3D + 0.04, 0.05, 0.04), statusMat);
        baseLedStrip.position.set(0, 0.05, 0.085);
        group.add(baseLedStrip);

        // Rising/retracting pop-up portrait card assembly
        const rallyCardGroup = new THREE.Group();
        rallyCardGroup.position.set(0, 0, 0);

        const rallyFrameMat = new THREE.MeshStandardMaterial({
          color: 0xc82236,
          emissive: 0xd92638,
          emissiveIntensity: 0.75,
          roughness: 0.28,
          metalness: 0.45,
        });
        const frameBack = new THREE.Mesh(new THREE.BoxGeometry(width3D, 0.64, 0.09), rallyFrameMat);
        frameBack.position.set(0, 0.36, 0);
        frameBack.castShadow = true;
        rallyCardGroup.add(frameBack);

        // Stylized portrait of the crimson-hooded woman organizer (front & back!)
        const portraitTex = t.portraitPath ? this.texLoader.load(t.portraitPath) : this.portalArtTex;
        portraitTex.colorSpace = THREE.SRGBColorSpace;
        const portraitMat = new THREE.MeshStandardMaterial({
          map: portraitTex,
          emissiveMap: portraitTex,
          emissive: new THREE.Color(0xffe6e0),
          emissiveIntensity: 0.45,
          roughness: 0.26,
          metalness: 0.1,
        });
        const portraitGeo = new THREE.PlaneGeometry(width3D * 0.86, 0.54);
        const portraitFront = new THREE.Mesh(portraitGeo, portraitMat);
        portraitFront.position.set(0, 0.36, 0.052);
        rallyCardGroup.add(portraitFront);

        const portraitBack = new THREE.Mesh(portraitGeo, portraitMat);
        portraitBack.rotation.y = Math.PI;
        portraitBack.position.set(0, 0.36, -0.052);
        rallyCardGroup.add(portraitBack);

        // Top glowing Signal gem indicator
        const rallyGemMat = new THREE.MeshStandardMaterial({
          color: 0xf4c95d,
          emissive: 0xffd24c,
          emissiveIntensity: 1.4,
          roughness: 0.18,
        });
        const topGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), rallyGemMat);
        topGem.position.set(0, 0.75, 0);
        rallyCardGroup.add(topGem);

        group.add(rallyCardGroup);

        // Flush playfield directional chevron pointing straight into this Rally Target
        const rallyArrowTex = this.makeDoubleChevronTexture('#ff2e44', '#ffd24c');
        const rallyDeckArrowMat = new THREE.MeshStandardMaterial({
          map: rallyArrowTex,
          emissiveMap: rallyArrowTex,
          emissive: new THREE.Color(0xff4254),
          emissiveIntensity: 1.15,
          transparent: true,
          opacity: 0.94,
          roughness: 0.22,
          depthWrite: false,
        });
        const rallyDeckArrow = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.62), rallyDeckArrowMat);
        rallyDeckArrow.rotation.x = -Math.PI / 2;
        rallyDeckArrow.rotation.z = -Math.atan2(-t.nx, t.ny);
        const rallyDeckArrowBaseX = bx + t.nx * 0.72;
        const rallyDeckArrowBaseZ = bz + t.ny * 0.72;
        rallyDeckArrow.position.set(rallyDeckArrowBaseX, 0.033, rallyDeckArrowBaseZ);
        this.tableGroup.add(rallyDeckArrow);

        // Sleek 3D floating overhead pointer arrow above unhit Rally Target
        const rallyOverheadArrowMat = new THREE.MeshStandardMaterial({
          color: 0xffd24c,
          emissive: 0xff2e44,
          emissiveIntensity: 1.55,
          roughness: 0.2,
        });
        const rallyOverheadArrowGeo = new THREE.ConeGeometry(0.13, 0.28, 4);
        rallyOverheadArrowGeo.rotateX(Math.PI);
        const rallyOverheadArrow = new THREE.Mesh(rallyOverheadArrowGeo, rallyOverheadArrowMat);
        rallyOverheadArrow.position.set(bx, 1.06, bz);
        this.tableGroup.add(rallyOverheadArrow);

        this.tableGroup.add(group);
        this.targetVisuals.set(t.id, {
          group,
          category: 'rally',
          statusMat,
          baseX: bx,
          baseZ: bz,
          nx: t.nx,
          nz: t.ny,
          rallyCardGroup,
          rallyFrameMat,
          rallyGemMat,
          rallyDeckArrow,
          rallyDeckArrowMat,
          rallyDeckArrowBaseX,
          rallyDeckArrowBaseZ,
          rallyOverheadArrow,
          rallyOverheadArrowMat,
        });
      } else {
        // 5. STREET POWER / SENSOR BREAKER BOX (flips ON to charge the Safe Zone Shield!)
        const width3D = t.halfW * 2 * SCALE;
        const boxMesh = new THREE.Mesh(new THREE.BoxGeometry(width3D, 0.44, 0.18), steelBoxMat);
        boxMesh.position.set(0, 0.24, 0);
        boxMesh.castShadow = true;
        group.add(boxMesh);

        // Conduit pipe running up into wall
        const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 8), darkIronMat);
        conduit.position.set(width3D * 0.26, 0.56, -0.02);
        group.add(conduit);

        // Indicator status strip
        const statusMat = new THREE.MeshStandardMaterial({
          color: 0x3f9aa8,
          emissive: 0x3f9aa8,
          emissiveIntensity: 0.28,
          roughness: 0.3,
        });
        const statusStrip = new THREE.Mesh(new THREE.BoxGeometry(width3D * 0.72, 0.1, 0.04), statusMat);
        statusStrip.position.set(0, 0.34, 0.095);
        group.add(statusStrip);

        // Articulated breaker lever handle (flips UP when hit!)
        const leverGroup = new THREE.Group();
        leverGroup.position.set(0, 0.18, 0.1);
        const leverMat = new THREE.MeshStandardMaterial({
          color: 0xe8a838,
          emissive: 0xe8a838,
          emissiveIntensity: 0.25,
          roughness: 0.35,
        });
        const leverArm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.05), darkIronMat);
        leverArm.position.set(0, 0.05, 0.03);
        const leverGrip = new THREE.Mesh(new THREE.BoxGeometry(width3D * 0.48, 0.055, 0.06), leverMat);
        leverGrip.position.set(0, 0.11, 0.05);
        leverGroup.add(leverArm, leverGrip);
        leverGroup.rotation.x = 0.65; // Down/Off initially
        group.add(leverGroup);

        this.tableGroup.add(group);
        this.targetVisuals.set(t.id, {
          group,
          category: 'shield',
          statusMat,
          baseX: bx,
          baseZ: bz,
          nx: t.nx,
          nz: t.ny,
          leverGroup,
        });
      }
    }
  }

  private makeDoubleChevronTexture(primaryHex: string, accentHex: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 128, 128);

    const drawChevron = (yOffset: number, fillHex: string, strokeHex: string) => {
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(64, 10 + yOffset);
      ctx.lineTo(114, 62 + yOffset);
      ctx.lineTo(90, 62 + yOffset);
      ctx.lineTo(64, 34 + yOffset);
      ctx.lineTo(38, 62 + yOffset);
      ctx.lineTo(14, 62 + yOffset);
      ctx.closePath();

      // Thick dark backing outline so the arrow reads cleanly over bright or busy playfield art
      ctx.lineWidth = 13;
      ctx.strokeStyle = 'rgba(10, 6, 8, 0.94)';
      ctx.stroke();

      ctx.fillStyle = fillHex;
      ctx.fill();

      ctx.lineWidth = 3.5;
      ctx.strokeStyle = strokeHex;
      ctx.stroke();
      ctx.restore();
    };

    // Lead chevron (bright accent tip) + trailing chevron (vivid primary)
    drawChevron(0, accentHex, '#fffaf0');
    drawChevron(46, primaryHex, '#fff5e0');

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private buildCrewAssistBeacons(): void {
    const outerGeo = new THREE.RingGeometry(0.42, 0.56, 24);
    outerGeo.rotateX(-Math.PI / 2);
    const innerGeo = new THREE.RingGeometry(0.24, 0.34, 18);
    innerGeo.rotateX(-Math.PI / 2);
    const beamGeo = new THREE.CylinderGeometry(0.32, 0.44, 1.55, 16, 1, true);
    const arrowGeo = new THREE.ConeGeometry(0.22, 0.46, 4);
    arrowGeo.rotateX(Math.PI);

    const assistTrailTex = this.makeDoubleChevronTexture('#3ef2a8', '#ffd24c');
    const assistTrailGeo = new THREE.PlaneGeometry(0.6, 0.66);

    const trailConfigs: Record<CrewAssistShotId, Array<[number, number]>> = {
      left_ramp: [
        [140, 398],
        [125, 352],
        [110, 308],
      ],
      right_ramp: [
        [350, 398],
        [365, 352],
        [380, 308],
      ],
      left_orbit: [
        [50, 412],
        [48, 358],
        [46, 306],
      ],
      right_orbit: [
        [438, 412],
        [439, 358],
        [440, 306],
      ],
      mural: [
        [192, 588],
        [164, 566],
      ],
    };

    for (const spot of CREW_ASSIST_SPOTS) {
      const group = new THREE.Group();
      group.position.set(to3DX(spot.x), 0.05, to3DZ(spot.y));
      group.visible = false;

      const outerMat = new THREE.MeshBasicMaterial({
        color: 0x3ef2a8,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ringOuter = new THREE.Mesh(outerGeo, outerMat);
      ringOuter.position.y = 0.04;
      group.add(ringOuter);

      const innerMat = new THREE.MeshBasicMaterial({
        color: 0xffd24c,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ringInner = new THREE.Mesh(innerGeo, innerMat);
      ringInner.position.y = 0.06;
      group.add(ringInner);

      const beamMat = new THREE.MeshBasicMaterial({
        color: 0x3ef2a8,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.y = 0.82;
      group.add(beam);

      const arrowMat = new THREE.MeshStandardMaterial({
        color: 0xffd24c,
        emissive: 0x3ef2a8,
        emissiveIntensity: 2.0,
        roughness: 0.18,
      });
      const arrow = new THREE.Mesh(arrowGeo, arrowMat);
      arrow.position.y = 1.48;
      group.add(arrow);

      this.tableGroup.add(group);

      // Flush playfield chevron trail pointing straight into this Crew Assist shot
      const trailMeshes: THREE.Mesh[] = [];
      const trailMats: THREE.MeshStandardMaterial[] = [];
      const coords = trailConfigs[spot.id] ?? [];
      for (const [cx, cy] of coords) {
        const tMat = new THREE.MeshStandardMaterial({
          map: assistTrailTex,
          emissiveMap: assistTrailTex,
          emissive: new THREE.Color(0x3ef2a8),
          emissiveIntensity: 1.45,
          transparent: true,
          opacity: 0.95,
          roughness: 0.2,
          depthWrite: false,
        });
        const tMesh = new THREE.Mesh(assistTrailGeo, tMat);
        tMesh.rotation.x = -Math.PI / 2;
        const dx = to3DX(spot.x) - to3DX(cx);
        const dz = to3DZ(spot.y) - to3DZ(cy);
        tMesh.rotation.z = -Math.atan2(dx, -dz);
        tMesh.position.set(to3DX(cx), 0.034, to3DZ(cy));
        tMesh.visible = false;
        this.tableGroup.add(tMesh);
        trailMeshes.push(tMesh);
        trailMats.push(tMat);
      }

      this.crewAssistBeacons.set(spot.id, {
        shotId: spot.id,
        group,
        ringOuter,
        ringInner,
        arrow,
        beamMat,
        trailMeshes,
        trailMats,
      });
    }
  }

  private buildNextShotGuide(): void {
    // Clean, flush playfield compass arrow in the open lower-center deck above the flippers
    // Smoothly rotates to point toward the #1 priority next shot (Rally Target / Crew Assist / Red Alert / Gate)
    this.nextShotGuideGroup = new THREE.Group();
    this.nextShotGuideGroup.position.set(to3DX(245), 0.033, to3DZ(658));

    const guideTex = this.makeDoubleChevronTexture('#ff3348', '#ffd24c');
    const offsetsZ = [0.24, -0.34];
    for (let i = 0; i < offsetsZ.length; i++) {
      const mat = new THREE.MeshStandardMaterial({
        map: guideTex,
        emissiveMap: guideTex,
        emissive: new THREE.Color(0xff4254),
        emissiveIntensity: 1.2,
        transparent: true,
        opacity: 0.88,
        roughness: 0.22,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.66), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(0, 0, offsetsZ[i]);
      this.nextShotGuideGroup.add(mesh);
      this.nextShotGuideMeshes.push(mesh);
      this.nextShotGuideMats.push(mat);
    }

    this.tableGroup.add(this.nextShotGuideGroup);
  }

  private makeLetterTexture(letter: string, lit: boolean): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = lit ? '#3d1e14' : '#1b1413';
    ctx.beginPath();
    ctx.arc(64, 64, 60, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = lit ? '#f4c762' : '#6c584c';
    ctx.lineWidth = lit ? 10 : 6;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 72px Audiowide, sans-serif';
    if (lit) {
      ctx.shadowColor = '#e8a838';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#fff5d8';
    } else {
      ctx.fillStyle = '#a89482';
    }
    ctx.fillText(letter, 64, 68);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private buildSignalLanes(physics: PinballPhysics): void {
    for (const lane of physics.rollovers) {
      const litTex = this.makeLetterTexture(lane.label, true);
      const dimTex = this.makeLetterTexture(lane.label, false);

      const mat = new THREE.MeshStandardMaterial({
        map: dimTex,
        emissiveMap: dimTex,
        emissive: new THREE.Color(0xfff4e0),
        emissiveIntensity: 0.4,
        roughness: 0.25,
      });
      const r = lane.radius * 1.15 * SCALE;
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.05, 24), mat);
      mesh.position.set(to3DX(lane.x), 0.03, to3DZ(lane.y));
      this.tableGroup.add(mesh);

      this.laneVisuals.set(lane.id, { mesh, mat, litTex, dimTex, wasLit: false });
    }
  }

  private makeChevronTexture(colorHex: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 128, 128);

    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(64, 14);
    ctx.lineTo(112, 92);
    ctx.lineTo(86, 92);
    ctx.lineTo(64, 54);
    ctx.lineTo(42, 92);
    ctx.lineTo(16, 92);
    ctx.closePath();

    // High-contrast dark outline so lane chevrons stand out crisply without bloom blur
    ctx.lineWidth = 14;
    ctx.strokeStyle = 'rgba(10, 6, 8, 0.94)';
    ctx.stroke();

    ctx.fillStyle = colorHex;
    ctx.fill();

    ctx.lineWidth = 4;
    ctx.strokeStyle = '#fff6e4';
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private makeDeckBadgeTexture(text: string, borderHex: string, fillHex: string, textHex: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 76;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 76);

    ctx.fillStyle = fillHex;
    ctx.beginPath();
    ctx.roundRect(6, 6, 244, 64, 12);
    ctx.fill();

    ctx.lineWidth = 6;
    ctx.strokeStyle = borderHex;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 26px ChakraPetch, sans-serif';
    ctx.shadowColor = borderHex;
    ctx.shadowBlur = 8;
    ctx.fillStyle = textHex;
    ctx.fillText(text, 128, 40);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private buildPlayfieldSignposting(physics: PinballPhysics): void {
    // 1. Three animated Portal Guide Chevrons pointing up-right directly into the Stained-Glass Portal
    const chevronTex = this.makeChevronTexture('#e8a838');
    const portalArrowCoords: Array<[number, number]> = [
      [274, 546],
      [298, 498],
      [322, 450],
    ];
    const arrowAngle = Math.atan2(PORTAL_POS.x - 274, 546 - PORTAL_POS.y);
    for (const [ax, ay] of portalArrowCoords) {
      const mat = new THREE.MeshStandardMaterial({
        map: chevronTex,
        emissiveMap: chevronTex,
        emissive: new THREE.Color(0xe8a838),
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.9,
        roughness: 0.28,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = -arrowAngle;
      mesh.position.set(to3DX(ax), 0.028, to3DZ(ay));
      this.tableGroup.add(mesh);
      this.portalChevronMats.push(mat);
    }

    // 2. Portal Deck Status Badge directly below the Portal ring
    this.portalBadgeTexCharge = this.makeDeckBadgeTexture('BRICK PORTAL', '#e8a838', 'rgba(26, 17, 15, 0.92)', '#f7e1b5');
    this.portalBadgeTexReady = this.makeDeckBadgeTexture('SHOOT PORTAL!', '#f4c762', 'rgba(46, 20, 14, 0.95)', '#fff6d1');
    this.portalBadgeTexJackpot = this.makeDeckBadgeTexture('PORTAL JACKPOT', '#c82834', 'rgba(42, 14, 14, 0.95)', '#f4c762');
    this.portalBadgeMat = new THREE.MeshStandardMaterial({
      map: this.portalBadgeTexCharge,
      emissiveMap: this.portalBadgeTexCharge,
      emissive: new THREE.Color(0xfff4e0),
      emissiveIntensity: 0.72,
      transparent: true,
      roughness: 0.28,
      depthWrite: false,
    });
    const portalBadge = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.44), this.portalBadgeMat);
    portalBadge.rotation.x = -Math.PI / 2;
    portalBadge.position.set(to3DX(PORTAL_POS.x - 10), 0.032, to3DZ(PORTAL_POS.y + 44));
    this.tableGroup.add(portalBadge);

    // 3. Four Street-Cam / Safe-Gathering Target Inserts flush on the playfield
    const passageInsetPositions: Record<string, [number, number]> = {
      target_courts: [106, 314],
      target_parks: [104, 456],
      target_markets: [384, 456],
      target_restaurants: [382, 314],
    };
    for (const t of physics.targets) {
      if (t.category !== 'community') continue;
      const isLeft = t.x < 244;
      const dimTex = this.makeDeckBadgeTexture(
        isLeft ? `◀ CAM: ${t.label}` : `CAM: ${t.label} ▶`,
        '#d9383a',
        'rgba(28, 14, 14, 0.92)',
        '#ffd4cc',
      );
      const litTex = this.makeDeckBadgeTexture(
        `✓ SAFE · ${t.label}`,
        '#e8a838',
        'rgba(32, 24, 14, 0.94)',
        '#fff2c2',
      );
      const mat = new THREE.MeshStandardMaterial({
        map: dimTex,
        emissiveMap: dimTex,
        emissive: new THREE.Color(0xfff4e0),
        emissiveIntensity: 0.65,
        transparent: true,
        roughness: 0.28,
        depthWrite: false,
      });
      const badge = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 0.4), mat);
      badge.rotation.x = -Math.PI / 2;
      const [ix, iy] = passageInsetPositions[t.id] ?? [isLeft ? t.x + 54 : t.x - 54, t.y + 4];
      badge.position.set(to3DX(ix), 0.026, to3DZ(iy));
      this.tableGroup.add(badge);
      this.passageInserts.push({ targetId: t.id, mat, litTex, dimTex, wasLit: false });
    }

    // 4. Five subtle top C-L-O-A-K lane chevrons below each rollover circle
    const laneArrowTex = this.makeChevronTexture('#f4c762');
    const laneArrowMat = new THREE.MeshStandardMaterial({
      map: laneArrowTex,
      emissiveMap: laneArrowTex,
      emissive: new THREE.Color(0xf4c762),
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.78,
      roughness: 0.3,
      depthWrite: false,
    });
    for (const lane of physics.rollovers) {
      const arrow = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.38), laneArrowMat);
      arrow.rotation.x = -Math.PI / 2;
      arrow.position.set(to3DX(lane.x), 0.025, to3DZ(lane.y + 24));
      this.tableGroup.add(arrow);
    }
  }

  private buildExpandedFlowFeatures(): void {
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xdcc8a4,
      roughness: 0.22,
      metalness: 0.9,
    });

    // 1. LEFT ORBIT SPINNER (triggers DJ vinyl scratches + Flow Combos!)
    const spinGroup = new THREE.Group();
    spinGroup.position.set(to3DX(LEFT_ORBIT_SPINNER.x), 0.04, to3DZ(LEFT_ORBIT_SPINNER.y));
    const spinPostGeo = new THREE.CylinderGeometry(0.04, 0.05, 0.72, 10);
    const spL = new THREE.Mesh(spinPostGeo, chromeMat);
    spL.position.set(-0.32, 0.36, 0);
    const spR = new THREE.Mesh(spinPostGeo, chromeMat);
    spR.position.set(0.32, 0.36, 0);
    const spBar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.7, 10), chromeMat);
    spBar.rotation.z = Math.PI / 2;
    spBar.position.set(0, 0.68, 0);
    spinGroup.add(spL, spR, spBar);

    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0xf4c762,
      emissive: 0xe8a838,
      emissiveIntensity: 0.75,
      roughness: 0.2,
      metalness: 0.75,
    });
    this.spinnerBlade = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.42, 0.04), bladeMat);
    this.spinnerBlade.position.set(0, 0.44, 0);
    spinGroup.add(this.spinnerBlade);
    this.tableGroup.add(spinGroup);

    // 2. LEFT & RIGHT OUTER ORBIT CHASE CHEVRONS (guiding the eye along both circled orbit channels!)
    const orbitArrowTex = this.makeChevronTexture('#4ae6d8');
    const leftOrbitCoords: Array<[number, number]> = [
      [44, 495],
      [44, 415],
      [44, 335],
    ];
    const rightOrbitCoords: Array<[number, number]> = [
      [442, 465],
      [442, 385],
      [442, 315],
    ];
    for (const [ox, oy] of [...leftOrbitCoords, ...rightOrbitCoords]) {
      const mat = new THREE.MeshStandardMaterial({
        map: orbitArrowTex,
        emissiveMap: orbitArrowTex,
        emissive: new THREE.Color(0x4ae6d8),
        emissiveIntensity: 0.55,
        transparent: true,
        opacity: 0.85,
        roughness: 0.25,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.52), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(to3DX(ox), 0.028, to3DZ(oy));
      this.tableGroup.add(mesh);
      this.orbitChevronMats.push(mat);
    }

    // 2b. ANIMATED 3D CITY GATE (Upper-Right Orbit — visibly swings open to unlock new cities & opportunities!)
    this.buildCityGateFeature();

    // 2c. 3D COLLABORATIVE MURAL WALL (Multi-stage collaborative street-art centerpiece on upper-left flank!)
    this.buildCollaborativeMuralWall();

    // 3. UPPER ARCH FEATURE ZONE (curved neon chase LEDs + Upper Arch Secret Shot apex!)
    const archCx = 270;
    const archCy = 266;
    const archR = 232;
    for (let i = 0; i < 12; i++) {
      const ang = Math.PI + ((i + 1) / 13) * Math.PI;
      const lx = archCx + Math.cos(ang) * archR;
      const ly = archCy + Math.sin(ang) * archR;
      const ledMat = new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? 0xf4c762 : 0xc82834,
        emissive: i % 2 === 0 ? 0xf4c762 : 0xc82834,
        emissiveIntensity: 0.7,
        roughness: 0.2,
      });
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.14), ledMat);
      led.position.set(to3DX(lx), 0.34, to3DZ(ly));
      led.rotation.y = -(ang + Math.PI / 2);
      this.tableGroup.add(led);
      this.upperArchLedMats.push(ledMat);
    }

    // Upper Arch Secret Shot Apex Ring & Floating Diamond
    this.upperSecretRingMat = new THREE.MeshStandardMaterial({
      color: 0x3ef2a8,
      emissive: 0x3ef2a8,
      emissiveIntensity: 1.0,
      roughness: 0.2,
    });
    const secretRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.048, 10, 24), this.upperSecretRingMat);
    secretRing.rotation.x = Math.PI / 2;
    secretRing.position.set(to3DX(UPPER_SECRET_POS.x), 0.06, to3DZ(UPPER_SECRET_POS.y));
    this.tableGroup.add(secretRing);

    this.upperSecretDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), this.upperSecretRingMat);
    this.upperSecretDiamond.position.set(to3DX(UPPER_SECRET_POS.x), 0.62, to3DZ(UPPER_SECRET_POS.y));
    this.tableGroup.add(this.upperSecretDiamond);

    const secretBadge = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 0.38),
      new THREE.MeshStandardMaterial({
        map: this.makeDeckBadgeTexture('SECRET ORBIT', '#3ef2a8', 'rgba(14, 24, 22, 0.94)', '#c8ffeb'),
        emissiveMap: this.makeDeckBadgeTexture('SECRET ORBIT', '#3ef2a8', 'rgba(14, 24, 22, 0.94)', '#c8ffeb'),
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.7,
        transparent: true,
        depthWrite: false,
      }),
    );
    secretBadge.rotation.x = -Math.PI / 2;
    secretBadge.position.set(to3DX(UPPER_SECRET_POS.x), 0.032, to3DZ(UPPER_SECRET_POS.y + 26));
    this.tableGroup.add(secretBadge);

    // 4. TOWER VAULT LOCK (3-ball lock for TAKE BACK THE BLOCK Multiball!)
    const vaultGroup = new THREE.Group();
    vaultGroup.position.set(to3DX(TOWER_VAULT_POS.x), 0.04, to3DZ(TOWER_VAULT_POS.y));
    this.vaultArchMat = new THREE.MeshStandardMaterial({
      color: 0xe8a838,
      emissive: 0xc82834,
      emissiveIntensity: 0.8,
      roughness: 0.25,
      metalness: 0.7,
    });
    const vaultArch = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.085, 10, 22, Math.PI), this.vaultArchMat);
    vaultArch.position.y = 0.22;
    vaultArch.rotation.y = -0.35;
    vaultGroup.add(vaultArch);

    // 3 Vault Lock Indicator LEDs mounted on the vault rim
    for (let i = 0; i < 3; i++) {
      const ledMat = new THREE.MeshStandardMaterial({
        color: 0x3ef2a8,
        emissive: 0x3ef2a8,
        emissiveIntensity: 0.15,
        roughness: 0.2,
      });
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), ledMat);
      led.position.set((i - 1) * 0.28, 0.72, -0.08);
      vaultGroup.add(led);
      this.vaultLedMats.push(ledMat);
    }
    this.tableGroup.add(vaultGroup);

    const vaultBadgeTex = this.makeDeckBadgeTexture('TOWER VAULT', '#f4c762', 'rgba(34, 16, 14, 0.94)', '#ffeec4');
    const vaultBadge = new THREE.Mesh(
      new THREE.PlaneGeometry(1.42, 0.36),
      new THREE.MeshStandardMaterial({
        map: vaultBadgeTex,
        emissiveMap: vaultBadgeTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.72,
        transparent: true,
        depthWrite: false,
      }),
    );
    vaultBadge.rotation.x = -Math.PI / 2;
    vaultBadge.position.set(to3DX(TOWER_VAULT_POS.x - 10), 0.032, to3DZ(TOWER_VAULT_POS.y + 30));
    this.tableGroup.add(vaultBadge);

    // 5. COMMUNITY FRIDGE FLOOR BADGE
    const fridgeTex = this.makeDeckBadgeTexture('FRIDGE BANK', '#3ef2a8', 'rgba(14, 28, 22, 0.94)', '#d8ffec');
    const fridgeBadge = new THREE.Mesh(
      new THREE.PlaneGeometry(1.42, 0.36),
      new THREE.MeshStandardMaterial({
        map: fridgeTex,
        emissiveMap: fridgeTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.7,
        transparent: true,
        depthWrite: false,
      }),
    );
    fridgeBadge.rotation.x = -Math.PI / 2;
    fridgeBadge.position.set(to3DX(COMMUNITY_FRIDGE_POS.x + 28), 0.03, to3DZ(COMMUNITY_FRIDGE_POS.y + 24));
    this.tableGroup.add(fridgeBadge);

    // 6. LEFT OUTLANE KICKBACK (lit by The Dancer perk!)
    this.kickbackMat = new THREE.MeshStandardMaterial({
      color: 0x3ef2a8,
      emissive: 0x3ef2a8,
      emissiveIntensity: 0.15,
      roughness: 0.25,
    });
    const kbMesh = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.22), this.kickbackMat);
    kbMesh.position.set(to3DX(LEFT_KICKBACK_POS.x), 0.08, to3DZ(LEFT_KICKBACK_POS.y));
    this.tableGroup.add(kbMesh);

    // 7. DISAPPEARING WALL MOVING TARGET BEACON
    this.movingShotGroup = new THREE.Group();
    this.movingShotGroup.visible = false;
    const msMat = new THREE.MeshStandardMaterial({
      color: 0x3ef2a8,
      emissive: 0x3ef2a8,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });
    this.movingShotRing = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.06, 10, 28), msMat);
    this.movingShotRing.rotation.x = Math.PI / 2;
    this.movingShotRing.position.y = 0.14;
    this.movingShotGroup.add(this.movingShotRing);

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x3ef2a8,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.movingShotBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.5, 1.5, 16, 1, true), beamMat);
    this.movingShotBeam.position.y = 0.85;
    this.movingShotGroup.add(this.movingShotBeam);
    this.tableGroup.add(this.movingShotGroup);

    // 8. TIMED RED ALERT EMERGENCY TARGET SPOTLIGHT BEACON
    this.redAlertBeaconGroup = new THREE.Group();
    this.redAlertBeaconGroup.visible = false;

    const redOuterMat = new THREE.MeshStandardMaterial({
      color: 0xff2233,
      emissive: 0xff1122,
      emissiveIntensity: 2.6,
      roughness: 0.2,
    });
    this.redAlertRingOuter = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.075, 10, 32), redOuterMat);
    this.redAlertRingOuter.rotation.x = Math.PI / 2;
    this.redAlertRingOuter.position.y = 0.14;
    this.redAlertBeaconGroup.add(this.redAlertRingOuter);

    const redInnerMat = new THREE.MeshStandardMaterial({
      color: 0xffd24c,
      emissive: 0xffb820,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    this.redAlertRingInner = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 8, 24), redInnerMat);
    this.redAlertRingInner.rotation.x = Math.PI / 2;
    this.redAlertRingInner.position.y = 0.24;
    this.redAlertBeaconGroup.add(this.redAlertRingInner);

    this.redAlertBeamMat = new THREE.MeshBasicMaterial({
      color: 0xff1e2d,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.redAlertBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.62, 2.35, 18, 1, true), this.redAlertBeamMat);
    this.redAlertBeam.position.y = 1.25;
    this.redAlertBeaconGroup.add(this.redAlertBeam);

    // Bobbing inverted crimson-gold chevron pointing straight down at the emergency target!
    const arrowMat = new THREE.MeshStandardMaterial({
      color: 0xff3b3b,
      emissive: 0xff1e2d,
      emissiveIntensity: 2.8,
      roughness: 0.18,
    });
    this.redAlertArrow = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.64, 4), arrowMat);
    this.redAlertArrow.rotation.x = Math.PI; // Point downward
    this.redAlertArrow.position.y = 1.78;
    this.redAlertBeaconGroup.add(this.redAlertArrow);

    this.tableGroup.add(this.redAlertBeaconGroup);

    // 9. STORY-RELATED PLAYFIELD LIGHTING WASH (distinct colors for Heat Surge, Max Bass, Trapdoor, Express, Shield)
    this.storyFeatureLight = new THREE.PointLight(0xffa834, 0, 20, 1.5);
    this.storyFeatureLight.position.set(0, 5.2, 0.4);
    this.tableGroup.add(this.storyFeatureLight);

    // 10. CITY-SPECIFIC WALL TRAPDOOR / SIDE-WALL PORTAL (only opens in Minneapolis, Baltimore, Medellin!)
    this.wallTrapdoorGroup = new THREE.Group();
    this.wallTrapdoorGroup.visible = false;

    this.wallTrapdoorMat = new THREE.MeshStandardMaterial({
      color: 0x26e8d8,
      emissive: 0x26e8d8,
      emissiveIntensity: 2.2,
      roughness: 0.22,
    });
    this.wallTrapdoorRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.065, 10, 24), this.wallTrapdoorMat);
    this.wallTrapdoorRing.position.set(0, 0.56, 0);
    this.wallTrapdoorGroup.add(this.wallTrapdoorRing);

    const discMat = new THREE.MeshBasicMaterial({
      map: this.portalArtTex,
      color: 0x9ef8ff,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    this.wallTrapdoorDisc = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), discMat);
    this.wallTrapdoorDisc.position.set(0, 0.56, 0);
    this.wallTrapdoorGroup.add(this.wallTrapdoorDisc);

    // Glowing floor entry pad right in front of the wall trapdoor
    const padMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.44, 20),
      new THREE.MeshBasicMaterial({
        color: 0x26e8d8,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
      }),
    );
    padMesh.rotation.x = -Math.PI / 2;
    padMesh.position.set(0, 0.03, 0.28);
    this.wallTrapdoorGroup.add(padMesh);

    this.tableGroup.add(this.wallTrapdoorGroup);
  }

  public exciteTaggers(duration = 2.4): void {
    this.cityDiorama?.exciteTaggers(duration);
  }

  private buildCityGateFeature(): void {
    const gx = to3DX(RIGHT_ORBIT_GATE.x);
    const gz = to3DZ(RIGHT_ORBIT_GATE.y);
    const gateGroup = new THREE.Group();
    gateGroup.name = 'city_gate_group';
    gateGroup.position.set(gx, 0.04, gz);
    this.tableGroup.add(gateGroup);

    const ironMat = new THREE.MeshStandardMaterial({
      color: 0x262128,
      roughness: 0.38,
      metalness: 0.78,
    });

    // Twin gate pillars framing the upper-right orbit lane
    const pillarGeo = new THREE.BoxGeometry(0.14, 1.35, 0.16);
    const pillarL = new THREE.Mesh(pillarGeo, ironMat);
    pillarL.position.set(-0.48, 0.675, 0);
    pillarL.castShadow = true;
    const pillarR = new THREE.Mesh(pillarGeo, ironMat);
    pillarR.position.set(0.48, 0.675, 0);
    pillarR.castShadow = true;
    gateGroup.add(pillarL, pillarR);

    // Illuminated neon arch overhead
    this.cityGateArchMat = new THREE.MeshStandardMaterial({
      color: 0xf4c762,
      emissive: 0xe8a838,
      emissiveIntensity: 0.85,
      roughness: 0.22,
      metalness: 0.4,
    });
    const archMesh = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.068, 12, 24, Math.PI), this.cityGateArchMat);
    archMesh.position.set(0, 1.28, 0);
    gateGroup.add(archMesh);

    // Hinged twin 3D gate doors (swing wide open when City Gate opens!)
    this.cityGateDoorMat = new THREE.MeshStandardMaterial({
      color: 0x3ef2a8,
      emissive: 0xe8a838,
      emissiveIntensity: 0.55,
      roughness: 0.26,
      metalness: 0.65,
    });

    this.cityGateDoorL = new THREE.Group();
    this.cityGateDoorL.position.set(-0.42, 0.62, 0);
    const doorPanelL = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.92, 0.06), ironMat);
    doorPanelL.position.set(0.195, 0, 0);
    const doorBarL = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.16, 0.085), this.cityGateDoorMat);
    doorBarL.position.set(0.195, 0.1, 0);
    this.cityGateDoorL.add(doorPanelL, doorBarL);
    gateGroup.add(this.cityGateDoorL);

    this.cityGateDoorR = new THREE.Group();
    this.cityGateDoorR.position.set(0.42, 0.62, 0);
    const doorPanelR = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.92, 0.06), ironMat);
    doorPanelR.position.set(-0.195, 0, 0);
    const doorBarR = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.16, 0.085), this.cityGateDoorMat);
    doorBarR.position.set(-0.195, 0.1, 0);
    this.cityGateDoorR.add(doorPanelR, doorBarR);
    gateGroup.add(this.cityGateDoorR);

    // Overhead dynamic City Gate destination marquee ("GATE -> LA" / "OPEN -> LA!")
    this.cityGateSignCanvas = document.createElement('canvas');
    this.cityGateSignCanvas.width = 256;
    this.cityGateSignCanvas.height = 80;
    this.cityGateSignCtx = this.cityGateSignCanvas.getContext('2d')!;
    this.cityGateSignTex = new THREE.CanvasTexture(this.cityGateSignCanvas);
    this.cityGateSignTex.colorSpace = THREE.SRGBColorSpace;
    const signBacking = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.46, 0.12), ironMat);
    signBacking.position.set(0, 1.98, 0);
    const signFace = new THREE.Mesh(
      new THREE.PlaneGeometry(1.38, 0.4),
      new THREE.MeshStandardMaterial({
        map: this.cityGateSignTex,
        emissiveMap: this.cityGateSignTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.92,
        roughness: 0.25,
      }),
    );
    signFace.position.set(0, 1.98, 0.065);
    gateGroup.add(signBacking, signFace);

    // Glowing threshold energy beam when open
    this.cityGateBeamMat = new THREE.MeshBasicMaterial({
      color: 0x3ef2a8,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 1.15), this.cityGateBeamMat);
    beam.position.set(0, 0.62, 0);
    gateGroup.add(beam);

    // Floor badge below the City Gate
    const gateBadgeTex = this.makeDeckBadgeTexture('CITY GATE', '#3ef2a8', 'rgba(12, 26, 22, 0.94)', '#d8ffec');
    const gateBadge = new THREE.Mesh(
      new THREE.PlaneGeometry(1.28, 0.34),
      new THREE.MeshStandardMaterial({
        map: gateBadgeTex,
        emissiveMap: gateBadgeTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.72,
        transparent: true,
        depthWrite: false,
      }),
    );
    gateBadge.rotation.x = -Math.PI / 2;
    gateBadge.position.set(gx - 0.18, 0.032, gz + 0.56);
    this.tableGroup.add(gateBadge);

    this.drawCityGateSign('LA', false, 0, 3);
  }

  private drawCityGateSign(nextCode: string, isOpen: boolean, charge: number, goal: number): void {
    const key = `${nextCode}:${isOpen}:${charge}:${goal}`;
    if (this.lastCityGateSignKey === key) return;
    this.lastCityGateSignKey = key;

    const ctx = this.cityGateSignCtx;
    const w = this.cityGateSignCanvas.width;
    const h = this.cityGateSignCanvas.height;

    ctx.fillStyle = isOpen ? '#0c2920' : '#241416';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = isOpen ? '#3ef2a8' : '#f4c762';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, w - 8, h - 8);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 22px Audiowide, sans-serif';
    ctx.fillStyle = isOpen ? '#3ef2a8' : '#ffe8b0';
    ctx.fillText(isOpen ? `OPEN → ${nextCode}` : `GATE → ${nextCode}`, w * 0.5, 30);

    ctx.font = '700 16px ChakraPetch, sans-serif';
    ctx.fillStyle = isOpen ? '#fff6dc' : '#f4c762';
    ctx.fillText(isOpen ? 'SHOOT ORBIT!' : `CHARGE ${charge}/${goal}`, w * 0.5, 58);

    this.cityGateSignTex.needsUpdate = true;
  }

  private buildCollaborativeMuralWall(): void {
    // Prominent 3D brick mural wall mounted flush along the outer left edge of the cabinet
    const muralGroup = new THREE.Group();
    muralGroup.name = 'collaborative_mural_wall';
    // Flush outside the left cabinet neon rail (x = -5.66) and raised cleanly above rail top (y = 1.61)
    muralGroup.position.set(-TABLE_W_3D * 0.5 - 0.84, 2.66, -3.65);
    muralGroup.rotation.y = Math.PI * 0.5;
    this.tableGroup.add(muralGroup);

    const brickFrameMat = new THREE.MeshStandardMaterial({
      map: this.brickTex,
      color: 0x3b2a26,
      roughness: 0.72,
      metalness: 0.12,
    });
    const wallSlab = new THREE.Mesh(new THREE.BoxGeometry(3.45, 1.98, 0.24), brickFrameMat);
    wallSlab.castShadow = true;
    wallSlab.receiveShadow = true;
    muralGroup.add(wallSlab);

    // Dark iron mounting stanchions anchoring the billboard flush to the left sidewalk shelf (y = 0.25)
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x241d1c,
      roughness: 0.52,
      metalness: 0.65,
    });
    for (const px of [-1.25, 1.25]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.38, 0.16), postMat);
      post.position.set(px, -1.72, -0.02);
      post.castShadow = true;
      post.receiveShadow = true;
      muralGroup.add(post);
    }

    this.collabMuralFrameMat = new THREE.MeshStandardMaterial({
      color: 0xff4c92,
      emissive: 0xff3080,
      emissiveIntensity: 0.75,
      roughness: 0.25,
    });
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(3.52, 0.08, 0.28), this.collabMuralFrameMat);
    topRail.position.set(0, 1.0, 0.02);
    const botRail = new THREE.Mesh(new THREE.BoxGeometry(3.52, 0.08, 0.28), this.collabMuralFrameMat);
    botRail.position.set(0, -1.0, 0.02);
    muralGroup.add(topRail, botRail);

    // 4 Glowing Stage Progress LEDs along the top frame (Sketch -> Fill -> Shine -> Masterpiece!)
    this.collabMuralLedMats = [];
    for (let i = 0; i < 4; i++) {
      const ledMat = new THREE.MeshStandardMaterial({
        color: 0x3ef2a8,
        emissive: 0x3ef2a8,
        emissiveIntensity: 0.15,
        roughness: 0.2,
      });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), ledMat);
      bulb.position.set((i - 1.5) * 0.62, 1.12, 0.08);
      muralGroup.add(bulb);
      this.collabMuralLedMats.push(ledMat);
    }

    // Dynamic 512x256 Collaborative Mural CanvasTexture
    this.collabMuralCanvas = document.createElement('canvas');
    this.collabMuralCanvas.width = 512;
    this.collabMuralCanvas.height = 256;
    this.collabMuralCtx = this.collabMuralCanvas.getContext('2d')!;
    this.collabMuralTex = new THREE.CanvasTexture(this.collabMuralCanvas);
    this.collabMuralTex.colorSpace = THREE.SRGBColorSpace;
    this.collabMuralMat = new THREE.MeshStandardMaterial({
      map: this.collabMuralTex,
      emissiveMap: this.collabMuralTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.58,
      roughness: 0.35,
    });
    const canvasPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.16, 1.72), this.collabMuralMat);
    canvasPlane.position.set(0, 0, 0.13);
    muralGroup.add(canvasPlane);

    this.drawCollaborativeMuralCanvas(0, 4, this.currentCity);
  }

  private drawCollaborativeMuralCanvas(stage: number, goal: number, city: CityConfig): void {
    if (this.lastCollabMuralStage === stage && this.lastCollabMuralCityId === city.id) return;
    this.lastCollabMuralStage = stage;
    this.lastCollabMuralCityId = city.id;

    const ctx = this.collabMuralCtx;
    const w = this.collabMuralCanvas.width;
    const h = this.collabMuralCanvas.height;

    const drawCover = (img: HTMLImageElement, dx: number, dy: number, dw: number, dh: number) => {
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      if (iw <= 0 || ih <= 0) return;
      const scale = Math.max(dw / iw, dh / ih);
      const sw = dw / scale;
      const sh = dh / scale;
      ctx.drawImage(img, (iw - sw) * 0.5, (ih - sh) * 0.5, sw, sh, dx, dy, dw, dh);
    };

    // Base: Warm primed brick wall
    ctx.fillStyle = '#241818';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255, 224, 190, 0.09)';
    ctx.lineWidth = 2;
    for (let y = 0; y < h; y += 26) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      const offset = (y / 26) % 2 === 0 ? 0 : 28;
      for (let x = offset; x < w; x += 56) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 26);
        ctx.stroke();
      }
    }

    // Choose the creator's vibrant 2D artwork for this mural (preferring playfield_mural / backbox_art / city art)
    const cityImg = this.cityBackdropImages[city.backdropKey];
    const heroArt =
      this.playfieldMuralImg && this.playfieldMuralImg.complete && this.playfieldMuralImg.naturalWidth > 0
        ? this.playfieldMuralImg
        : this.backboxArtImg && this.backboxArtImg.complete && this.backboxArtImg.naturalWidth > 0
          ? this.backboxArtImg
          : cityImg && cityImg.complete && cityImg.naturalWidth > 0
            ? cityImg
            : null;

    if (heroArt) {
      // Stage 0: Faint artist underpainting chalk sketch on brick wall
      ctx.save();
      ctx.globalAlpha = stage === 0 ? 0.34 : stage === 1 ? 0.58 : stage === 2 ? 0.8 : stage === 3 ? 0.94 : 1.0;
      if (stage === 0) {
        ctx.filter = 'grayscale(85%) contrast(1.15)';
      } else if (stage === 1) {
        ctx.filter = 'saturate(0.55) contrast(1.12)';
      } else {
        ctx.filter = 'none';
      }
      drawCover(heroArt, 12, 12, w - 24, h - 24);
      ctx.restore();
    } else {
      const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, 24, w * 0.5, h * 0.5, 240);
      bgGrad.addColorStop(0, city.primaryHex);
      bgGrad.addColorStop(0.6, city.secondaryHex);
      bgGrad.addColorStop(1, '#1d1216');
      ctx.save();
      ctx.globalAlpha = 0.35 + stage * 0.16;
      ctx.fillStyle = bgGrad;
      ctx.fillRect(12, 12, w - 24, h - 24);
      ctx.restore();
    }

    // Stage 0-2: Subtle chalk composition grid & progressive spray-paint color accents
    if (stage < 2) {
      ctx.strokeStyle = 'rgba(244, 201, 93, 0.28)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.strokeRect(20, 20, w - 40, h - 40);
      ctx.setLineDash([]);
    }

    if (stage >= 2) {
      // Subtle city-palette stained-glass wash along edges
      ctx.save();
      ctx.globalCompositeOperation = 'soft-light';
      ctx.globalAlpha = stage >= goal ? 0.28 : 0.2;
      const wash = ctx.createLinearGradient(0, 0, w, h);
      wash.addColorStop(0, city.primaryHex);
      wash.addColorStop(0.5, city.accentHex);
      wash.addColorStop(1, city.secondaryHex);
      ctx.fillStyle = wash;
      ctx.fillRect(12, 12, w - 24, h - 24);
      ctx.restore();
    }

    // Stage 3+: Crisp spray-paint drip accents along upper border
    if (stage >= 3) {
      ctx.save();
      ctx.globalAlpha = 0.78;
      const drips = [72, 152, 236, 338, 434];
      for (let i = 0; i < drips.length; i++) {
        ctx.fillStyle = i % 2 === 0 ? city.accentHex : '#3ef2a8';
        ctx.beginPath();
        ctx.roundRect(drips[i] - 3, 12, 6, 16 + (i % 3) * 9, 3);
        ctx.fill();
      }
      ctx.restore();
    }

    // Clean painted gallery frame (glowing emerald-gold double border on Masterpiece, zero text words!)
    ctx.strokeStyle = '#120a0c';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, w - 14, h - 14);
    ctx.strokeStyle = stage >= goal ? '#3ef2a8' : city.accentHex;
    ctx.lineWidth = stage >= goal ? 6 : 3;
    ctx.strokeRect(14, 14, w - 28, h - 28);

    this.collabMuralTex.needsUpdate = true;
  }

  private buildSlingshots(): void {
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: 0xd8be94,
      roughness: 0.24,
      metalness: 0.88,
    });
    const rubberMat = new THREE.MeshStandardMaterial({
      color: 0x262124,
      roughness: 0.72,
      metalness: 0.08,
    });
    const corniceMat = new THREE.MeshStandardMaterial({
      color: 0x2c2628,
      roughness: 0.52,
      metalness: 0.35,
    });
    const woodTankMat = new THREE.MeshStandardMaterial({
      color: 0x7c4f32,
      roughness: 0.76,
      metalness: 0.08,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x3b3d42,
      roughness: 0.42,
      metalness: 0.68,
    });
    const skylightMat = new THREE.MeshStandardMaterial({
      color: 0xffe2a0,
      emissive: 0xffb347,
      emissiveIntensity: 0.95,
      roughness: 0.2,
      metalness: 0.15,
    });

    const texLoader = new THREE.TextureLoader();
    const facadeTex = texLoader.load('assets/sprites/sling_building_facade.jpg');
    facadeTex.colorSpace = THREE.SRGBColorSpace;
    facadeTex.wrapS = THREE.RepeatWrapping;
    facadeTex.wrapT = THREE.ClampToEdgeWrapping;
    facadeTex.anisotropy = 4;

    const buildSling = (side: 'left' | 'right', pts: Array<[number, number]>) => {
      const worldPts = pts.map(([px, py]) => [to3DX(px), to3DZ(py)] as [number, number]);
      const cx = (worldPts[0][0] + worldPts[1][0] + worldPts[2][0]) / 3;
      const cz = (worldPts[0][1] + worldPts[1][1] + worldPts[2][1]) / 3;

      // 1. Textured urban building vertical facade walls (outward-facing, upright UVs)
      const wallBottom = 0.04;
      const wallTop = 0.49;
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];

      for (let i = 0; i < 3; i++) {
        let [x0, z0] = worldPts[i];
        let [x1, z1] = worldPts[(i + 1) % 3];
        const mx = (x0 + x1) * 0.5;
        const mz = (z0 + z1) * 0.5;
        const dx = x1 - x0;
        const dz = z1 - z0;
        // Outward normal for edge (x0,z0)->(x1,z1) with +Y up is (dz, 0, -dx)
        const nx = dz;
        const nz = -dx;
        // Flip segment direction if normal points toward centroid
        if (nx * (mx - cx) + nz * (mz - cz) < 0) {
          [x0, z0, x1, z1] = [x1, z1, x0, z0];
        }
        const edgeLen = Math.hypot(x1 - x0, z1 - z0);
        const uRepeat = Math.max(0.65, edgeLen * 0.72);
        const baseIdx = positions.length / 3;

        positions.push(
          x0, wallBottom, z0,
          x1, wallBottom, z1,
          x1, wallTop, z1,
          x0, wallTop, z0,
        );
        uvs.push(
          0, 0,
          uRepeat, 0,
          uRepeat, 1,
          0, 1,
        );
        indices.push(
          baseIdx, baseIdx + 1, baseIdx + 2,
          baseIdx, baseIdx + 2, baseIdx + 3,
        );
      }

      const wallGeo = new THREE.BufferGeometry();
      wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      wallGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      wallGeo.setIndex(indices);
      wallGeo.computeVertexNormals();

      const facadeMat = new THREE.MeshStandardMaterial({
        map: facadeTex,
        emissiveMap: facadeTex,
        emissive: new THREE.Color(0xffe4b8),
        emissiveIntensity: 0.72,
        roughness: 0.5,
        metalness: 0.12,
      });
      this.slingMats[side] = facadeMat;

      const facadeMesh = new THREE.Mesh(wallGeo, facadeMat);
      facadeMesh.castShadow = true;
      facadeMesh.receiveShadow = true;
      this.tableGroup.add(facadeMesh);

      // 2. Sculpted dark stone architectural cornice cap resting cleanly over the walls (top surface at y = 0.52)
      const shape = new THREE.Shape();
      shape.moveTo(worldPts[0][0], -worldPts[0][1]);
      shape.lineTo(worldPts[1][0], -worldPts[1][1]);
      shape.lineTo(worldPts[2][0], -worldPts[2][1]);
      shape.closePath();

      const corniceGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.03,
        bevelEnabled: true,
        bevelSize: 0.028,
        bevelThickness: 0.012,
      });
      corniceGeo.rotateX(-Math.PI / 2);
      const corniceMesh = new THREE.Mesh(corniceGeo, corniceMat);
      corniceMesh.position.y = 0.478;
      corniceMesh.castShadow = true;
      corniceMesh.receiveShadow = true;
      this.tableGroup.add(corniceMesh);

      // 3. Glowing neon rooftop trim along the active diagonal bounce face (pts[0] -> pts[2])
      const neonColor = side === 'left' ? 0xd98a2b : 0xc8323c;
      const neonMat = new THREE.MeshStandardMaterial({
        color: neonColor,
        emissive: neonColor,
        emissiveIntensity: 0.78,
        roughness: 0.22,
        metalness: 0.2,
      });
      this.slingNeonMats[side] = neonMat;

      const [ax, az] = worldPts[0];
      const [bx, bz] = worldPts[2];
      const hypLen = Math.hypot(bx - ax, bz - az);
      const neonBar = new THREE.Mesh(new THREE.BoxGeometry(hypLen - 0.14, 0.04, 0.055), neonMat);
      neonBar.position.set((ax + bx) * 0.5, 0.542, (az + bz) * 0.5);
      neonBar.rotation.y = -Math.atan2(bz - az, bx - ax);
      this.tableGroup.add(neonBar);

      // 4. Compact miniature rooftop details tucked cleanly in the outer back corner (never blocks ball/flippers)
      const roofAnchorX = to3DX(side === 'left' ? 114 : 374);
      const roofAnchorZ = to3DZ(705);
      const roofGroup = new THREE.Group();
      roofGroup.position.set(roofAnchorX, 0.532, roofAnchorZ);

      if (side === 'left') {
        // Miniature wooden urban rooftop water tower on stilts
        for (const [sx, sz] of [[-0.07, -0.07], [0.07, -0.07], [-0.07, 0.07], [0.07, 0.07]]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.11, 6), steelMat);
          leg.position.set(sx, 0.055, sz);
          roofGroup.add(leg);
        }
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.12, 0.17, 12), woodTankMat);
        tank.position.y = 0.185;
        tank.castShadow = true;
        roofGroup.add(tank);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.135, 0.09, 12), steelMat);
        cap.position.y = 0.31;
        cap.castShadow = true;
        roofGroup.add(cap);
      } else {
        // Miniature urban rooftop penthouse skylight & AC louver unit
        const bulkhead = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.13, 0.22), corniceMat);
        bulkhead.position.set(0, 0.065, 0);
        bulkhead.castShadow = true;
        roofGroup.add(bulkhead);

        const skylight = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.14), skylightMat);
        skylight.position.set(0, 0.145, 0);
        roofGroup.add(skylight);

        const acUnit = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.12), steelMat);
        acUnit.position.set(0.06, 0.045, -0.2);
        roofGroup.add(acUnit);

        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.012, 0.24, 6), bronzeMat);
        mast.position.set(-0.07, 0.22, -0.05);
        roofGroup.add(mast);
      }
      this.tableGroup.add(roofGroup);

      // 5. 3 brushed bronze bumper posts with dark rubber bumper sleeves at the exact collision vertices
      for (const [px, py] of pts) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.58, 12), bronzeMat);
        post.position.set(to3DX(px), 0.29, to3DZ(py));
        post.castShadow = true;
        this.tableGroup.add(post);

        const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.16, 12), rubberMat);
        sleeve.position.set(to3DX(px), 0.21, to3DZ(py));
        this.tableGroup.add(sleeve);
      }
    };

    buildSling('left', [[100, 632], [100, 720], [156, 746]]);
    buildSling('right', [[388, 632], [388, 720], [332, 746]]);
  }

  private buildSprayCan(): void {
    this.sprayCanGroup = new THREE.Group();
    this.sprayCanGroup.position.set(to3DX(SPRAY_CAN_POS.x), 0.02, to3DZ(SPRAY_CAN_POS.y));

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xe8b948,
      emissive: 0xc98a22,
      emissiveIntensity: 0.32,
      roughness: 0.22,
      metalness: 0.88,
    });
    const crimsonMat = new THREE.MeshStandardMaterial({
      color: 0xb8222e,
      emissive: 0xc82834,
      emissiveIntensity: 0.45,
      roughness: 0.3,
      metalness: 0.35,
    });

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.68, 18), goldMat);
    body.position.y = 0.36;
    body.castShadow = true;
    this.sprayCanGroup.add(body);

    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.295, 0.295, 0.22, 18), crimsonMat);
    band.position.y = 0.36;
    this.sprayCanGroup.add(band);

    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), goldMat);
    dome.position.y = 0.7;
    this.sprayCanGroup.add(dome);

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 12), crimsonMat);
    nozzle.position.y = 1.0;
    this.sprayCanGroup.add(nozzle);

    // Base warm amber ring
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.04, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xe8a838 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.04;
    this.sprayCanGroup.add(ring);

    // Glowing golden WiFi / Signal arcs radiating from the spray can nozzle!
    const wifiMat = new THREE.MeshStandardMaterial({
      color: 0xffe488,
      emissive: 0xf4b636,
      emissiveIntensity: 1.45,
      roughness: 0.2,
      metalness: 0.4,
    });
    for (const [arcR, tubeR, arcY] of [
      [0.24, 0.022, 1.12],
      [0.38, 0.024, 1.24],
      [0.52, 0.024, 1.36],
    ]) {
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(arcR, tubeR, 8, 20, Math.PI * 0.62),
        wifiMat,
      );
      arc.rotation.z = Math.PI * 0.19;
      arc.position.set(0, arcY, 0.04);
      this.sprayCanGroup.add(arc);
    }

    this.tableGroup.add(this.sprayCanGroup);
  }

  private buildGraffitiPortal(): void {
    this.portalGroup = new THREE.Group();
    this.portalGroup.position.set(to3DX(PORTAL_POS.x), 0.05, to3DZ(PORTAL_POS.y));

    const discMat = new THREE.MeshBasicMaterial({
      map: this.portalArtTex,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
    });
    this.portalDisc = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 1.24), discMat);
    this.portalDisc.rotation.x = -Math.PI / 2;
    this.portalGroup.add(this.portalDisc);

    // Weathered urban brick archway framing the back edge of the stained-glass portal
    const brickArchMat = new THREE.MeshStandardMaterial({
      map: this.brickTex,
      color: 0xa0705e,
      roughness: 0.82,
      metalness: 0.06,
    });
    const brickArch = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.11, 8, 18, Math.PI), brickArchMat);
    brickArch.position.set(0, 0.08, -0.34);
    brickArch.rotation.y = -0.25;
    brickArch.castShadow = true;
    this.portalGroup.add(brickArch);

    // Warm alley wall sconce beside the brick portal arch (echoing film still #10)
    const sconceMat = new THREE.MeshStandardMaterial({
      color: 0xffe4a8,
      emissive: 0xe8a838,
      emissiveIntensity: 1.2,
      roughness: 0.25,
    });
    const sconce = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.08), sconceMat);
    sconce.position.set(-0.68, 0.44, -0.36);
    this.portalGroup.add(sconce);

    const outerMat = new THREE.MeshStandardMaterial({
      color: 0xe8a838,
      emissive: 0xe8a838,
      emissiveIntensity: 0.95,
      roughness: 0.26,
    });
    this.portalRingOuter = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.048, 10, 28), outerMat);
    this.portalRingOuter.rotation.x = Math.PI / 2;
    this.portalRingOuter.position.y = 0.06;
    this.portalGroup.add(this.portalRingOuter);

    const innerMat = new THREE.MeshStandardMaterial({
      color: 0xc82834,
      emissive: 0xc82834,
      emissiveIntensity: 0.85,
      roughness: 0.28,
    });
    this.portalRingInner = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.038, 10, 24), innerMat);
    this.portalRingInner.rotation.x = Math.PI / 2;
    this.portalRingInner.position.y = 0.15;
    this.portalGroup.add(this.portalRingInner);

    this.portalLight = new THREE.PointLight(0xe8a838, 4.2, 5.5, 1.8);
    this.portalLight.position.set(0, 0.8, 0);
    this.portalGroup.add(this.portalLight);

    // Upright glowing 3D Stained-Glass City Portal Rift previewing the next city's film still
    this.portalRiftGroup = new THREE.Group();
    this.portalRiftGroup.position.set(0, 1.15, 0);
    this.portalRiftGroup.rotation.y = -0.32;
    this.portalRiftGroup.scale.setScalar(0.01);
    this.portalRiftGroup.visible = false;

    this.portalRiftWindowMat = new THREE.MeshBasicMaterial({
      map: this.cityBackdrops.city_atlanta ?? null,
      color: 0xfff0d8,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
    });
    const riftWindow = new THREE.Mesh(new THREE.CircleGeometry(0.68, 32), this.portalRiftWindowMat);
    this.portalRiftGroup.add(riftWindow);

    this.portalRiftHaloMat = new THREE.MeshStandardMaterial({
      color: 0xf4c762,
      emissive: 0xe8a838,
      emissiveIntensity: 1.45,
      roughness: 0.2,
    });
    this.portalRiftRingA = new THREE.Mesh(new THREE.TorusGeometry(0.73, 0.065, 12, 32), this.portalRiftHaloMat);
    this.portalRiftGroup.add(this.portalRiftRingA);

    const ringBMat = new THREE.MeshStandardMaterial({
      color: 0xc82834,
      emissive: 0xc82834,
      emissiveIntensity: 1.25,
      roughness: 0.25,
    });
    this.portalRiftRingB = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.038, 10, 32), ringBMat);
    this.portalRiftGroup.add(this.portalRiftRingB);

    this.portalRiftBeamMat = new THREE.MeshBasicMaterial({
      color: 0xe8a838,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.45, 1.25, 20, 1, true), this.portalRiftBeamMat);
    beam.position.y = -0.55;
    this.portalRiftGroup.add(beam);

    this.portalGroup.add(this.portalRiftGroup);

    // Upright silhouette stepping out of the main Brick Portal arch during mural progress & city handoffs
    if (!this.portalWalkerTex) {
      this.portalWalkerTex = this.createPortalWalkerTexture();
    }
    this.brickPortalWalkerMat = new THREE.MeshBasicMaterial({
      map: this.portalWalkerTex,
      transparent: true,
      opacity: 0.6,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.brickPortalWalker = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.12), this.brickPortalWalkerMat);
    this.brickPortalWalker.position.set(0, 0.62, -0.18);
    this.brickPortalWalker.rotation.y = -0.25;
    this.portalGroup.add(this.brickPortalWalker);

    this.brickPortalRippleMat = new THREE.MeshBasicMaterial({
      color: 0x3ef2a8,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.brickPortalRipple = new THREE.Mesh(new THREE.RingGeometry(0.54, 0.64, 32), this.brickPortalRippleMat);
    this.brickPortalRipple.rotation.x = -Math.PI / 2;
    this.brickPortalRipple.position.y = 0.08;
    this.portalGroup.add(this.brickPortalRipple);

    this.tableGroup.add(this.portalGroup);
  }

  private buildPortalShockwave(): void {
    this.portalShockGroup = new THREE.Group();
    this.portalShockGroup.position.set(to3DX(PORTAL_POS.x), 0.35, to3DZ(PORTAL_POS.y));
    this.portalShockGroup.visible = false;

    const colors = [0xc82834, 0xe8a838, 0x3f9aa8];
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i],
        transparent: true,
        opacity: 0.88,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.6 + i * 0.22, 0.07, 10, 36), mat);
      ring.rotation.x = Math.PI / 2;
      this.portalShockGroup.add(ring);
      this.portalShockRings.push(ring);
    }

    this.tableGroup.add(this.portalShockGroup);
  }

  private buildBallHoldVisual(): void {
    this.holdRingGroup = new THREE.Group();
    this.holdRingGroup.visible = false;

    this.holdRingMat = new THREE.MeshStandardMaterial({
      color: 0x3ef2a8,
      emissive: 0x3ef2a8,
      emissiveIntensity: 1.85,
      roughness: 0.2,
    });
    this.holdRingOuter = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.055, 10, 32), this.holdRingMat);
    this.holdRingOuter.rotation.x = Math.PI / 2;
    this.holdRingOuter.position.y = 0.16;
    this.holdRingGroup.add(this.holdRingOuter);

    const innerMat = new THREE.MeshStandardMaterial({
      color: 0xf4c95d,
      emissive: 0xf4c95d,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    });
    this.holdRingInner = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.04, 8, 28), innerMat);
    this.holdRingInner.rotation.x = Math.PI / 2;
    this.holdRingInner.position.y = 0.26;
    this.holdRingGroup.add(this.holdRingInner);

    this.holdBeamMat = new THREE.MeshBasicMaterial({
      color: 0x3ef2a8,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 1.35, 18, 1, true), this.holdBeamMat);
    beam.position.y = 0.72;
    this.holdRingGroup.add(beam);

    this.tableGroup.add(this.holdRingGroup);
  }

  private buildSafeZoneShield(): void {
    this.shieldGroup = new THREE.Group();
    const x1 = to3DX(SAFE_SHIELD_BAR.x1);
    const x2 = to3DX(SAFE_SHIELD_BAR.x2);
    const z = to3DZ(SAFE_SHIELD_BAR.y1);
    const width = Math.abs(x2 - x1);

    this.shieldMat = new THREE.MeshStandardMaterial({
      color: 0xf4c762,
      emissive: 0xe8a838,
      emissiveIntensity: 1.5,
      transparent: true,
      opacity: 0.86,
      roughness: 0.18,
    });

    this.shieldBarMesh = new THREE.Mesh(new THREE.BoxGeometry(width, 0.36, 0.16), this.shieldMat);
    this.shieldBarMesh.position.set((x1 + x2) * 0.5, 0.2, z);
    this.shieldGroup.add(this.shieldBarMesh);

    const postMat = new THREE.MeshStandardMaterial({ color: 0xd8be94, metalness: 0.88, roughness: 0.2 });
    const leftPost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.44, 12), postMat);
    leftPost.position.set(x1, 0.22, z);
    const rightPost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.44, 12), postMat);
    rightPost.position.set(x2, 0.22, z);
    this.shieldGroup.add(leftPost, rightPost);

    this.shieldGroup.visible = false;
    this.tableGroup.add(this.shieldGroup);
  }

  private buildPlunger(): void {
    const px = to3DX(SHOOTER_BALL_X);
    const pz = to3DZ(SHOOTER_REST_Y + BALL_RADIUS + 26);

    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xd8c096, metalness: 0.9, roughness: 0.2 });
    const goldCanMat = new THREE.MeshStandardMaterial({
      color: 0xe8b948,
      emissive: 0xc98a22,
      emissiveIntensity: 0.28,
      metalness: 0.85,
      roughness: 0.22,
    });
    this.plungerKnobMat = new THREE.MeshStandardMaterial({
      color: 0xc82834,
      emissive: 0xb8222e,
      emissiveIntensity: 0.8,
      roughness: 0.28,
    });

    this.plungerRodGroup = new THREE.Group();
    this.plungerRodGroup.position.set(px, 0.24, pz);

    // Spray-Can Nozzle tip contacting the pinball
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.18, 12), this.plungerKnobMat);
    nozzle.rotation.x = Math.PI / 2;
    this.plungerRodGroup.add(nozzle);

    // Aerosol Can Dome & Crimson/Gold Body oriented along shooter lane
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), goldCanMat);
    dome.rotation.x = -Math.PI / 2;
    dome.position.z = 0.22;
    this.plungerRodGroup.add(dome);

    const canBody = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.92, 16), goldCanMat);
    canBody.rotation.x = Math.PI / 2;
    canBody.position.z = 0.68;
    canBody.castShadow = true;
    this.plungerRodGroup.add(canBody);

    const crimsonBand = new THREE.Mesh(new THREE.CylinderGeometry(0.252, 0.252, 0.36, 16), this.plungerKnobMat);
    crimsonBand.rotation.x = Math.PI / 2;
    crimsonBand.position.z = 0.68;
    this.plungerRodGroup.add(crimsonBand);

    // Pull handle cap at rear of spray-can plunger
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.22, 14), this.plungerKnobMat);
    handle.rotation.x = Math.PI / 2;
    handle.position.z = 1.24;
    this.plungerRodGroup.add(handle);

    this.tableGroup.add(this.plungerRodGroup);

    // Coiled spring sleeve
    this.plungerSpring = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.85, 12), bronzeMat);
    this.plungerSpring.rotation.x = Math.PI / 2;
    this.plungerSpring.position.set(px, 0.22, pz + 0.52);
    this.tableGroup.add(this.plungerSpring);
  }

  private buildSkillshotVisuals(physics: PinballPhysics): void {
    // 1. 3D Shooter-Lane Measurable Power LED Bar along the right cabinet inner rail
    const railX = to3DX(522);
    const startZ = to3DZ(825);
    const endZ = to3DZ(630);
    const segCount = 12;

    const housingMat = new THREE.MeshStandardMaterial({ color: 0x1b1616, roughness: 0.5, metalness: 0.65 });
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, Math.abs(startZ - endZ) + 0.24), housingMat);
    housing.position.set(railX, 0.2, (startZ + endZ) * 0.5);
    this.tableGroup.add(housing);

    for (let i = 0; i < segCount; i++) {
      const frac = (i + 0.5) / segCount;
      const isSweet = frac >= SKILLSHOT_POWER_MIN && frac <= SKILLSHOT_POWER_MAX;
      const baseColor = isSweet ? 0x3ef2a8 : frac > SKILLSHOT_POWER_MAX ? 0xc82834 : 0xe8a838;
      const mat = new THREE.MeshStandardMaterial({
        color: baseColor,
        emissive: baseColor,
        emissiveIntensity: isSweet ? 0.55 : 0.15,
        roughness: 0.25,
      });
      const z = startZ + (endZ - startZ) * frac;
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.22), mat);
      seg.position.set(railX - 0.03, 0.28, z);
      this.tableGroup.add(seg);
      this.skillshotLedMats.push(mat);
    }

    // Sweet-spot highlight brackets framing 56%..74% on the 3D shooter lane bar
    const bracketMat = new THREE.MeshStandardMaterial({
      color: 0x3ef2a8,
      emissive: 0x3ef2a8,
      emissiveIntensity: 1.25,
      roughness: 0.2,
    });
    for (const edgeFrac of [SKILLSHOT_POWER_MIN, SKILLSHOT_POWER_MAX]) {
      const bz = startZ + (endZ - startZ) * edgeFrac;
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.045), bracketMat);
      bracket.position.set(railX - 0.04, 0.28, bz);
      this.tableGroup.add(bracket);
    }

    // 2. Easy-to-See Pulsing Top Skillshot Target Beacon over the center 'O' lane
    const targetLane = physics.rollovers.find((r) => r.id === SKILLSHOT_TARGET_LANE_ID) ?? physics.rollovers[2];
    const tx = to3DX(targetLane ? targetLane.x : 245);
    const tz = to3DZ(targetLane ? targetLane.y : 118);

    this.skillshotBeaconGroup = new THREE.Group();
    this.skillshotBeaconGroup.position.set(tx, 0.04, tz);

    const gateMat = new THREE.MeshStandardMaterial({
      color: 0x3ef2a8,
      emissive: 0x3ef2a8,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    const gateArch = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.048, 10, 22, Math.PI), gateMat);
    gateArch.position.y = 0.24;
    this.skillshotBeaconGroup.add(gateArch);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf4c762,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    this.skillshotRingMesh = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.38, 24), ringMat);
    this.skillshotRingMesh.rotation.x = -Math.PI / 2;
    this.skillshotRingMesh.position.y = 0.05;
    this.skillshotBeaconGroup.add(this.skillshotRingMesh);

    // Floating downward emerald-gold target chevron hovering cleanly above the 'O' lane
    const arrowMat = new THREE.MeshStandardMaterial({
      color: 0x3ef2a8,
      emissive: 0x3ef2a8,
      emissiveIntensity: 1.7,
      roughness: 0.2,
    });
    this.skillshotArrowMesh = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 4), arrowMat);
    this.skillshotArrowMesh.rotation.x = Math.PI;
    this.skillshotArrowMesh.position.y = 1.05;
    this.skillshotBeaconGroup.add(this.skillshotArrowMesh);

    this.tableGroup.add(this.skillshotBeaconGroup);
  }

  private buildBallPool(): void {
    const ballGeo = new THREE.SphereGeometry(BALL_R_3D, 24, 24);
    this.ballMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.06,
      metalness: 0.92,
      emissive: 0x3b4a5e,
      emissiveIntensity: 0.3,
    });

    // Crisp dark contact shadow texture so the silver pinball pops cleanly over any playfield artwork
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 64;
    shadowCanvas.height = 64;
    const sctx = shadowCanvas.getContext('2d')!;
    const sg = sctx.createRadialGradient(32, 32, 6, 32, 32, 30);
    sg.addColorStop(0, 'rgba(6, 4, 6, 0.78)');
    sg.addColorStop(0.6, 'rgba(6, 4, 6, 0.36)');
    sg.addColorStop(1, 'rgba(6, 4, 6, 0)');
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 64, 64);
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadowGeo = new THREE.PlaneGeometry(BALL_R_3D * 3.1, BALL_R_3D * 3.1);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });

    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(ballGeo, this.ballMat);
      m.castShadow = true;
      m.visible = false;
      this.tableGroup.add(m);
      this.ballMeshes.push(m);

      const sm = new THREE.Mesh(shadowGeo, shadowMat);
      sm.visible = false;
      this.tableGroup.add(sm);
      this.ballShadowMeshes.push(sm);
    }

    // Subtle crisp trail bead pool (up to 6 balls x 6 beads)
    const trailGeo = new THREE.SphereGeometry(BALL_R_3D * 0.42, 8, 8);
    for (let i = 0; i < 36; i++) {
      const tMat = new THREE.MeshBasicMaterial({
        color: 0xdfe9f5,
        transparent: true,
        opacity: 0.32,
      });
      const tm = new THREE.Mesh(trailGeo, tMat);
      tm.visible = false;
      this.tableGroup.add(tm);
      this.trailMeshes.push(tm);
    }
  }

  /** Pre-allocate reusable spark and shock-ring pools to eliminate runtime GPU/GC allocations */
  private initFxPools(): void {
    const sparkGeo = new THREE.OctahedronGeometry(0.072, 0);
    for (let i = 0; i < 96; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
      const mesh = new THREE.Mesh(sparkGeo, mat);
      mesh.visible = false;
      this.tableGroup.add(mesh);
      this.sparks.push({
        mesh,
        mat,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
        active: false,
      });
    }

    const ringGeo = new THREE.RingGeometry(0.24, 0.38, 22);
    ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      this.tableGroup.add(mesh);
      this.shockRings.push({
        mesh,
        mat,
        life: 0,
        maxLife: 0.4,
        maxScale: 4,
        active: false,
      });
    }

    // Pre-allocate 160 luminous 3D firework burst stars (additive glow, zero runtime GC)
    const fwGeo = new THREE.OctahedronGeometry(0.15, 0);
    for (let i = 0; i < 160; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffd24c,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(fwGeo, mat);
      mesh.visible = false;
      this.tableGroup.add(mesh);
      this.fireworkParticles.push({
        mesh,
        mat,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1.0,
        baseScale: 1.0,
        twinklePhase: Math.random() * Math.PI * 2,
        active: false,
      });
    }
  }

  private emitSpark(wx: number, wy: number, wz: number, colorHex: number, vx: number, vy: number, vz: number, life: number): void {
    if (this.sparks.length === 0) return;
    const sp = this.sparks[this.sparkCursor];
    this.sparkCursor = (this.sparkCursor + 1) % this.sparks.length;
    sp.mesh.position.set(wx, wy, wz);
    sp.mesh.scale.setScalar(1);
    sp.mesh.visible = true;
    sp.mat.color.setHex(colorHex);
    sp.mat.opacity = 1;
    sp.vx = vx;
    sp.vy = vy;
    sp.vz = vz;
    sp.life = life;
    sp.maxLife = life;
    sp.active = true;
  }

  public spawnSparks(x2d: number, y2d: number, colorHex: number, count = 10): void {
    const wx = to3DX(x2d);
    const wz = to3DZ(y2d);
    const n = Math.min(count, 16);
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.2 + Math.random() * 4.2;
      this.emitSpark(wx, 0.28, wz, colorHex, Math.cos(ang) * spd, 2.0 + Math.random() * 3.5, Math.sin(ang) * spd, 0.35 + Math.random() * 0.22);
    }
  }

  /** Explosive gold-and-amber spark burst right off a flipper contact point during Gold Spraycan mode */
  public spawnGoldFlipperExplosion(
    x2d: number,
    y2d: number,
    side: 'left' | 'right',
    strength = 1.0,
  ): void {
    const wx = to3DX(x2d);
    const wz = to3DZ(y2d);
    const palette = [0xffe047, 0xffb300, 0xfff6c4, 0xff7b00, 0xffd24c];
    const power = Math.max(0.75, Math.min(1.5, strength));
    const sparkCount = Math.round(18 + 6 * power);

    // 1. High-velocity gold/amber spark fan spraying upward & forward off the flipper
    for (let i = 0; i < sparkCount; i++) {
      const baseAngle = side === 'left' ? -Math.PI * 0.35 : -Math.PI * 0.65;
      const spread = (Math.random() - 0.5) * Math.PI * 1.45;
      const ang = baseAngle + spread;
      const spd = (3.4 + Math.random() * 5.6) * power;
      const col = palette[i % palette.length];
      this.emitSpark(
        wx,
        0.26,
        wz,
        col,
        Math.cos(ang) * spd,
        2.8 + Math.random() * 4.8 * power,
        Math.sin(ang) * spd,
        0.42 + Math.random() * 0.28,
      );
    }

    // 2. Luminous additive gold-amber star flares using pre-allocated firework pool (zero GC)
    if (this.fireworkParticles.length > 0) {
      const starCount = 10;
      for (let i = 0; i < starCount; i++) {
        const fp = this.fireworkParticles[this.fireworkCursor];
        this.fireworkCursor = (this.fireworkCursor + 1) % this.fireworkParticles.length;
        const ang = (Math.PI * 2 * i) / starCount + Math.random() * 0.3;
        const spd = (2.4 + Math.random() * 3.6) * power;
        const life = 0.42 + Math.random() * 0.28;
        fp.mesh.position.set(wx, 0.3, wz);
        fp.baseScale = 0.72 + Math.random() * 0.55;
        fp.mesh.scale.setScalar(fp.baseScale);
        fp.mesh.visible = true;
        fp.mat.color.setHex(palette[i % palette.length]);
        fp.mat.opacity = 1.0;
        fp.vx = Math.cos(ang) * spd;
        fp.vy = 2.6 + Math.random() * 3.4 * power;
        fp.vz = Math.sin(ang) * spd - 1.2;
        fp.life = life;
        fp.maxLife = life;
        fp.twinklePhase = Math.random() * Math.PI * 2;
        fp.active = true;
      }
    }

    // 3. Crisp dual gold & amber shock rings at the flipper impact point
    this.spawnShockRing(x2d, y2d, 0xffe047, 3.2, 0.34, 0.085);
    this.spawnShockRing(x2d, y2d, 0xff8c1a, 2.0, 0.24, 0.095);
  }

  public spawnShockRing(x2d: number, y2d: number, colorHex: number, maxScale = 4.2, duration = 0.42, wy = 0.048): void {
    this.spawnShockRing3D(to3DX(x2d), wy, to3DZ(y2d), colorHex, maxScale, duration);
  }

  private spawnShockRing3D(wx: number, wy: number, wz: number, colorHex: number, maxScale = 4.2, duration = 0.42): void {
    if (this.shockRings.length === 0) return;
    const sr = this.shockRings[this.shockRingCursor];
    this.shockRingCursor = (this.shockRingCursor + 1) % this.shockRings.length;
    sr.mesh.position.set(wx, wy, wz);
    sr.mesh.scale.set(0.65, 0.65, 1);
    sr.mesh.visible = true;
    sr.mat.color.setHex(colorHex);
    sr.mat.opacity = 0.92;
    sr.life = duration;
    sr.maxLife = duration;
    sr.maxScale = maxScale;
    sr.active = true;
  }

  /** Burst a 3D spherical chrysanthemum firework in world coordinates above the table / backglass */
  public spawnFireworkBurst(
    wx: number,
    wy: number,
    wz: number,
    colors: number[] = [0xffd24c, 0xff2438, 0x3ef2a8, 0xfff6cc],
    count = 32,
    spread = 4.8,
  ): void {
    if (this.fireworkParticles.length === 0) return;
    const n = Math.min(count, 44);
    for (let i = 0; i < n; i++) {
      const fp = this.fireworkParticles[this.fireworkCursor];
      this.fireworkCursor = (this.fireworkCursor + 1) % this.fireworkParticles.length;
      // Spherical shell distribution with golden-angle Fibonacci spiral for lush, even bursts
      const phi = Math.acos(1 - (2 * (i + 0.5)) / n);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i + Math.random() * 0.35;
      const spd = spread * (0.62 + Math.random() * 0.52);
      const vx = Math.sin(phi) * Math.cos(theta) * spd;
      const vy = Math.cos(phi) * spd * 0.85 + 1.6;
      const vz = Math.sin(phi) * Math.sin(theta) * spd;
      const col = colors[i % colors.length];
      const life = 0.85 + Math.random() * 0.55;

      fp.mesh.position.set(wx, wy, wz);
      fp.baseScale = 0.85 + Math.random() * 0.65;
      fp.mesh.scale.setScalar(fp.baseScale);
      fp.mesh.visible = true;
      fp.mat.color.setHex(col);
      fp.mat.opacity = 1.0;
      fp.vx = vx;
      fp.vy = vy;
      fp.vz = vz;
      fp.life = life;
      fp.maxLife = life;
      fp.twinklePhase = Math.random() * Math.PI * 2;
      fp.active = true;
    }

    // Luminous mid-air blast halo rings
    this.spawnShockRing3D(wx, wy, wz, colors[0] ?? 0xffd24c, 5.2, 0.52);
    this.spawnShockRing3D(wx, wy + 0.08, wz, colors[1] ?? 0x3ef2a8, 3.6, 0.4);
  }

  /**
   * Launches a choreographed 3D fireworks volley + pulsing gold/crimson/cyan table & backglass light show!
   */
  public triggerCelebration(tier: CelebrationTier): void {
    this.celebrationTier = tier;
    const dur =
      tier === 'wizard_win' ? 4.8 : tier === 'high_score' ? 3.8 : tier === 'portal_handoff' ? 3.0 : 2.8;
    this.celebrationDuration = Math.max(this.celebrationDuration, dur);
    this.celebrationTimer = Math.max(this.celebrationTimer, dur);
    this.exciteStreetBird(Math.max(3.5, dur));
    this.exciteTaggers(Math.max(3.5, dur));
    this.triggerPortalStoryPulse(2.2);

    const goldCrimson = [0xffd24c, 0xff2438, 0xfff5c2, 0xff8c2b];
    const cyanGold = [0x3ef2a8, 0xffd24c, 0x7efeff, 0xffffff];
    const triColor = [0xffd24c, 0xff2438, 0x3ef2a8, 0xfff6cc];

    if (tier === 'wizard_win') {
      this.spawnFireworkBurst(0, 3.6, -5.6, triColor, 42, 5.8);
      this.pendingFireworks.push(
        { delay: 0.22, wx: -3.2, wy: 3.1, wz: -4.2, colors: goldCrimson, count: 34, spread: 5.0 },
        { delay: 0.46, wx: 3.2, wy: 3.3, wz: -4.4, colors: cyanGold, count: 34, spread: 5.0 },
        { delay: 0.78, wx: 0.0, wy: 4.1, wz: -7.4, colors: triColor, count: 40, spread: 5.6 },
        { delay: 1.12, wx: -2.4, wy: 2.6, wz: -1.2, colors: cyanGold, count: 30, spread: 4.6 },
        { delay: 1.44, wx: 2.6, wy: 2.8, wz: -1.4, colors: goldCrimson, count: 30, spread: 4.6 },
        { delay: 1.85, wx: -3.6, wy: 3.8, wz: -6.8, colors: triColor, count: 36, spread: 5.2 },
        { delay: 2.22, wx: 3.6, wy: 3.9, wz: -6.8, colors: goldCrimson, count: 36, spread: 5.2 },
        { delay: 2.65, wx: 0.0, wy: 4.2, wz: -5.0, colors: triColor, count: 44, spread: 6.0 },
      );
    } else if (tier === 'high_score') {
      this.spawnFireworkBurst(-2.4, 3.4, -5.2, goldCrimson, 34, 5.0);
      this.pendingFireworks.push(
        { delay: 0.28, wx: 2.6, wy: 3.5, wz: -5.4, colors: cyanGold, count: 34, spread: 5.0 },
        { delay: 0.62, wx: 0.0, wy: 4.0, wz: -6.8, colors: triColor, count: 38, spread: 5.5 },
        { delay: 1.05, wx: -3.0, wy: 3.0, wz: -2.4, colors: cyanGold, count: 30, spread: 4.6 },
        { delay: 1.42, wx: 3.0, wy: 3.1, wz: -2.6, colors: goldCrimson, count: 30, spread: 4.6 },
      );
    } else if (tier === 'portal_handoff') {
      this.spawnFireworkBurst(2.2, 3.0, -4.8, cyanGold, 34, 5.0);
      this.pendingFireworks.push(
        { delay: 0.24, wx: -2.4, wy: 3.2, wz: -5.2, colors: goldCrimson, count: 32, spread: 4.8 },
        { delay: 0.56, wx: 0.0, wy: 3.8, wz: -6.5, colors: triColor, count: 36, spread: 5.2 },
        { delay: 0.92, wx: 0.2, wy: 2.5, wz: -1.6, colors: cyanGold, count: 28, spread: 4.4 },
      );
    } else {
      // city_clear
      this.spawnFireworkBurst(0.0, 3.2, -4.8, triColor, 34, 5.0);
      this.pendingFireworks.push(
        { delay: 0.26, wx: -2.8, wy: 3.1, wz: -5.6, colors: goldCrimson, count: 30, spread: 4.7 },
        { delay: 0.54, wx: 2.8, wy: 3.3, wz: -5.4, colors: cyanGold, count: 30, spread: 4.7 },
      );
    }
  }

  public spawnRallyHitBurst(x2d: number, y2d: number): void {
    const wx = to3DX(x2d);
    const wz = to3DZ(y2d);
    const palette = [0xff2238, 0xffd24c, 0x3ef2a8, 0xff5a6e];

    for (let i = 0; i < 16; i++) {
      const col = palette[i % palette.length];
      const ang = (i / 16) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const spd = 2.8 + Math.random() * 4.6;
      const life = 0.38 + Math.random() * 0.24;
      this.emitSpark(wx, 0.34, wz, col, Math.cos(ang) * spd, 2.6 + Math.random() * 3.8, Math.sin(ang) * spd, life);
    }

    this.spawnShockRing(x2d, y2d, 0xff2e44, 3.6, 0.36);
    this.spawnShockRing(x2d, y2d, 0xffd24c, 2.4, 0.26);
    this.rallyFlashTimer = Math.max(this.rallyFlashTimer, 0.18);
    this.rallyFlashDuration = Math.max(this.rallyFlashDuration, 0.18);
  }

  public spawnRallyEpicBurst(originX2d: number, originY2d: number): void {
    const wx = to3DX(originX2d);
    const wz = to3DZ(originY2d);
    const palette = [0xff2238, 0xffd24c, 0xfff0a8, 0x3ef2a8];

    for (let i = 0; i < 28; i++) {
      const col = palette[i % palette.length];
      const ang = (i / 28) * Math.PI * 2 + (Math.random() - 0.5) * 0.18;
      const spd = 3.6 + Math.random() * 6.2;
      const life = 0.48 + Math.random() * 0.3;
      this.emitSpark(wx, 0.38, wz, col, Math.cos(ang) * spd, 3.2 + Math.random() * 4.8, Math.sin(ang) * spd, life);
    }

    this.spawnShockRing(originX2d, originY2d, 0xffd24c, 7.2, 0.58);
    this.spawnShockRing(originX2d, originY2d, 0xff2238, 9.2, 0.68);

    for (const spot of CREW_ASSIST_SPOTS) {
      this.spawnSparks(spot.x, spot.y, 0x3ef2a8, 6);
      this.spawnShockRing(spot.x, spot.y, 0x3ef2a8, 3.2, 0.46);
    }

    this.rallyFlashTimer = 0.55;
    this.rallyFlashDuration = 0.55;
  }

  public triggerShake(intensity = 0.22, duration = 0.16): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeDuration = Math.max(this.shakeTime, duration);
  }

  public triggerPortalStoryPulse(strength = 1.0): void {
    this.portalStoryPulse = Math.max(this.portalStoryPulse, Math.min(2.2, strength));
  }

  public triggerPortalTransition(city: CityConfig, multiball = true, crimsonSwarm = false): void {
    this.portalTransitionTimer = 1.45;
    this.portalShockGroup.visible = true;
    this.triggerPortalStoryPulse(2.0);
    this.triggerShake(0.32, 0.3);
    this.applyCityTheme(city, multiball, crimsonSwarm);
  }

  public applyCityTheme(city: CityConfig, multiball: boolean, crimsonSwarm = this.crimsonSwarmVisualActive): void {
    this.currentCity = city;
    this.crimsonSwarmVisualActive = crimsonSwarm;
    this.ensureCityBackdropLoaded(city.backdropKey);

    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(crimsonSwarm ? 0x2a060a : city.fogColor);
    }

    // Redraw the full-viewport 2D city art & graffiti mural background!
    this.scene.background = this.sceneBgTex;
    this.drawCityGraffitiBackdrop(city, crimsonSwarm);

    const pCol = crimsonSwarm ? 0xff1e2d : city.primaryColor;
    const sCol = crimsonSwarm ? 0xd90b1c : city.secondaryColor;
    this.primaryPointLight.color.setHex(pCol);
    this.secondaryPointLight.color.setHex(sCol);
    this.primaryPointLight.intensity = crimsonSwarm ? 7.2 : 3.8;
    this.secondaryPointLight.intensity = crimsonSwarm ? 7.4 : 4.2;

    if (this.cabinetTrimMats[0]) {
      this.cabinetTrimMats[0].color.setHex(pCol);
      this.cabinetTrimMats[0].emissive.setHex(pCol);
      this.cabinetTrimMats[0].emissiveIntensity = crimsonSwarm ? 1.5 : 0.38;
    }
    if (this.cabinetTrimMats[1]) {
      this.cabinetTrimMats[1].color.setHex(sCol);
      this.cabinetTrimMats[1].emissive.setHex(sCol);
      this.cabinetTrimMats[1].emissiveIntensity = crimsonSwarm ? 1.5 : 0.38;
    }

    this.skylineTowers.forEach((tw, idx) => {
      tw.mat.emissive.setHex(crimsonSwarm ? 0xff1e2d : idx % 2 === 0 ? city.primaryColor : city.secondaryColor);
    });

    if (this.slingNeonMats.left) {
      this.slingNeonMats.left.color.setHex(pCol);
      this.slingNeonMats.left.emissive.setHex(pCol);
    }
    if (this.slingNeonMats.right) {
      this.slingNeonMats.right.color.setHex(sCol);
      this.slingNeonMats.right.emissive.setHex(sCol);
    }

    this.cityDiorama?.setCity(city, true);
    if (crimsonSwarm) {
      this.cityDiorama?.setCrimsonSwarm(true, city);
    }
    this.playfieldCityArt?.setCity(city);
    this.updateBackCivicTheme(city);
    this.drawBackboxMarquee(city, multiball, crimsonSwarm);
  }

  public setCrimsonSwarm(active: boolean): void {
    this.crimsonSwarmVisualActive = active;
    if (this.ballMat) {
      if (active) {
        this.ballMat.color.setHex(0xff2233);
        this.ballMat.emissive.setHex(0xd90b1c);
        this.ballMat.emissiveIntensity = 1.45;
        this.ballMat.roughness = 0.16;
        this.ballMat.metalness = 0.65;
      } else {
        this.ballMat.color.setHex(0xfff6eb);
        this.ballMat.emissive.setHex(0x6b5238);
        this.ballMat.emissiveIntensity = 0.24;
        this.ballMat.roughness = 0.08;
        this.ballMat.metalness = 0.94;
      }
    }
    this.ballLight.color.setHex(active ? 0xff2838 : 0xfff1dc);
    this.ballLight.intensity = active ? 4.2 : 1.9;
    this.bloomPass.strength = active ? 0.24 : 0.13;

    // Shift pop bumper rings & ramp ribbons crimson during Crimson Swarm and restore afterwards
    for (const vis of this.bumperVisuals.values()) {
      const col = active ? 0xff1e2d : vis.baseColor;
      vis.ringMat.color.setHex(col);
      vis.ringMat.emissive.setHex(col);
      vis.capMat.emissive.setHex(col);
    }
    this.rampRibbonMats.forEach((mat, idx) => {
      const origCol = idx < 2 ? RAMP_WALL_PORTALS.leftEntry.color : RAMP_WALL_PORTALS.rightEntry.color;
      const col = active ? 0xff1e2d : origCol;
      mat.color.setHex(col);
      mat.emissive.setHex(col);
    });

    this.cityDiorama?.setCrimsonSwarm(active, this.currentCity);
    this.applyCityTheme(this.currentCity, this.lastMultiballDraw || active, active);
  }

  public addChallengeMural(city: CityConfig, title: string): number {
    return this.cityDiorama?.addChallengeMural(city, title) ?? 0;
  }

  public setMuralsVisible(visible: boolean): void {
    this.cityDiorama?.setMuralsVisible(visible);
  }

  public clearMurals(): void {
    this.cityDiorama?.clearMurals();
  }

  public setWizardMode(active: boolean): void {
    this.cityDiorama?.setWizardMode(active);
  }

  public setCameraMode(mode: CameraViewMode): CameraViewMode {
    this.cameraMode = mode;
    return this.cameraMode;
  }

  public cycleCameraMode(): CameraViewMode {
    const order: CameraViewMode[] = ['closeup', 'low', 'wide', 'overhead'];
    const idx = order.indexOf(this.cameraMode);
    this.cameraMode = order[(idx + 1) % order.length];
    return this.cameraMode;
  }

  public adjustCamera(dYaw: number, dPitch: number, dZoom: number): void {
    this.targetYawOffset = Math.max(-0.55, Math.min(0.55, this.targetYawOffset + dYaw));
    this.targetPitchOffset = Math.max(-0.32, Math.min(0.36, this.targetPitchOffset + dPitch));
    this.targetZoomOffset = Math.max(-4.5, Math.min(7.5, this.targetZoomOffset + dZoom));
  }

  public resetCameraOffsets(): void {
    this.targetYawOffset = 0;
    this.targetPitchOffset = 0;
    this.targetZoomOffset = 0;
  }

  public hasCameraOffsets(): boolean {
    return (
      Math.abs(this.targetYawOffset) > 0.01 ||
      Math.abs(this.targetPitchOffset) > 0.01 ||
      Math.abs(this.targetZoomOffset) > 0.05
    );
  }

  public resize(width: number, height: number): void {
    const safeW = Math.max(1, width);
    const safeH = Math.max(1, height);
    this.camera.aspect = safeW / safeH;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(safeW, safeH);
    this.composer.setSize(safeW, safeH);
    this.bloomPass.setSize(Math.max(1, Math.floor(safeW * 0.5)), Math.max(1, Math.floor(safeH * 0.5)));
    this.updateCameraPose(0, 0, 1);
  }

  private updateCameraPose(shakeX: number, shakeY: number, dt: number): void {
    const aspect = this.camera.aspect;
    const zoomScale = aspect < 1.0 ? 1.36 / Math.max(0.56, aspect) : aspect < 1.35 ? 1.14 : 1.0;

    // Smoothly damp user camera adjustments
    const damp = Math.min(1, dt * 10);
    this.userZoomOffset += (this.targetZoomOffset - this.userZoomOffset) * damp;
    this.userYawOffset += (this.targetYawOffset - this.userYawOffset) * damp;
    this.userPitchOffset += (this.targetPitchOffset - this.userPitchOffset) * damp;

    // 4 curated camera presets:
    // - closeup: tight, tilted arcade playfield view for responsive play
    // - low: low-angle full-table view from behind/above the apron framing flippers, plunger, backglass & side blocks
    // - wide: pulled-back city vista showing full table, varied buildings & 2D graffiti backdrop
    // - overhead: high-angle tactical view of all lanes & targets
    let baseY = 14.8 * zoomScale;
    let baseZ = 14.4 * zoomScale;
    let lookY = 0.15;
    let lookZ = 0.4;
    let targetFov = 38;

    if (this.cameraMode === 'low') {
      baseY = 10.4 * zoomScale;
      baseZ = 18.8 * zoomScale;
      lookY = 1.45;
      lookZ = -1.65;
      targetFov = 48;
    } else if (this.cameraMode === 'wide') {
      baseY = 16.4 * zoomScale;
      baseZ = 24.2 * zoomScale;
      lookY = 1.15;
      lookZ = -1.6;
      targetFov = 44;
    } else if (this.cameraMode === 'overhead') {
      baseY = 23.6 * zoomScale;
      baseZ = 7.4 * zoomScale;
      lookY = -0.1;
      lookZ = 0.2;
      targetFov = 40;
    }

    // Apply user zoom, pitch tilt, and yaw orbit around the look target
    const relY = Math.max(5.5, baseY - lookY + this.userZoomOffset * 0.65);
    const relZ = Math.max(3.0, baseZ - lookZ + this.userZoomOffset * 0.85);
    const radius = Math.hypot(relY, relZ);
    const baseElev = Math.atan2(relY, relZ);
    const elev = Math.max(0.26, Math.min(1.44, baseElev + this.userPitchOffset));
    const horiz = Math.cos(elev) * radius;
    this.tmpDesiredPos.set(
      Math.sin(this.userYawOffset) * horiz,
      lookY + Math.sin(elev) * radius,
      lookZ + Math.cos(this.userYawOffset) * horiz,
    );
    this.tmpDesiredLook.set(0, lookY, lookZ);

    const camLerp = this.camInitialized ? Math.min(1, dt * 6.5) : 1;
    this.camPosCurrent.lerp(this.tmpDesiredPos, camLerp);
    this.camLookCurrent.lerp(this.tmpDesiredLook, camLerp);
    this.camInitialized = true;

    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * camLerp;
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.set(
      this.camPosCurrent.x + shakeX,
      this.camPosCurrent.y + shakeY,
      this.camPosCurrent.z,
    );
    this.camera.lookAt(this.camLookCurrent);
  }

  public syncAndRender(dt: number, physics: PinballPhysics, ctx: RenderSyncContext): void {
    const {
      multiballActive,
      crimsonSwarmActive,
      redAlertActive,
      activeRedAlert,
      activeSignalRally,
      isTitle,
      portalOpen,
      nextCity,
      vaultLocks,
      suppliesCarried,
      tagShotLit,
      collabMuralStage,
      collabMuralGoal,
      cityGateCharge,
      cityGateGoal,
      cityGateOpen,
      inFlowState,
      wizardModeActive,
      movingShotPos,
      activeHold,
      cityTemp,
      bumperPowerLevel,
      storyLightingMode,
      wallTrapdoor,
      challengeType,
      challengeComplete,
    } = ctx;
    this.elapsed += dt;

    // 0a. Animate Lightpost Wire Street-Bird Topper above backglass!
    if (this.birdExciteTimer > 0) {
      this.birdExciteTimer = Math.max(0, this.birdExciteTimer - dt);
    }
    if (this.birdTopperPivot) {
      const excited = this.birdExciteTimer > 0 || multiballActive || crimsonSwarmActive || cityGateOpen;
      const bobSpeed = excited ? 11.5 : 2.8;
      const hopAmp = excited ? 0.14 : 0.025;
      const hop = Math.abs(Math.sin(this.elapsed * bobSpeed)) * hopAmp;
      this.birdTopperPivot.position.y = this.birdTopperBaseY + hop;
      this.birdTopperPivot.rotation.y = -0.22 + Math.sin(this.elapsed * (excited ? 6.5 : 1.35)) * (excited ? 0.28 : 0.14);
      this.birdTopperPivot.rotation.z = Math.sin(this.elapsed * (excited ? 12.0 : 2.2)) * (excited ? 0.1 : 0.03);
    }

    // 0b. Sync Collaborative Mural Wall & 4 Stage LEDs (kept clean so artwork colors never wash out)
    if (this.collabMuralCanvas) {
      this.drawCollaborativeMuralCanvas(collabMuralStage, collabMuralGoal, this.currentCity);
      const isComplete = collabMuralStage >= collabMuralGoal;
      if (this.collabMuralMat) {
        this.collabMuralMat.emissiveIntensity = isComplete
          ? 0.44 + Math.sin(this.elapsed * 6.0) * 0.1
          : 0.28 + collabMuralStage * 0.05;
      }
      if (this.collabMuralFrameMat) {
        this.collabMuralFrameMat.color.setHex(isComplete ? 0x3ef2a8 : 0xff4c92);
        this.collabMuralFrameMat.emissive.setHex(isComplete ? 0x3ef2a8 : 0xff3080);
        this.collabMuralFrameMat.emissiveIntensity = isComplete
          ? 0.72 + Math.sin(this.elapsed * 7.0) * 0.2
          : 0.32 + collabMuralStage * 0.1;
      }
      for (let i = 0; i < this.collabMuralLedMats.length; i++) {
        const lit = i < collabMuralStage;
        const m = this.collabMuralLedMats[i];
        m.color.setHex(lit ? (isComplete ? 0xffe047 : 0x3ef2a8) : 0x453538);
        m.emissive.setHex(lit ? (isComplete ? 0xffe047 : 0x3ef2a8) : 0x221618);
        m.emissiveIntensity = lit ? 0.95 + Math.sin(this.elapsed * 6 + i) * 0.2 : 0.1;
      }
    }

    // 0c. Sync Animated 3D City Gate (swings wide open when cityGateOpen is true!)
    if (this.cityGateDoorL && this.cityGateDoorR) {
      const targetOpen = cityGateOpen ? 1 : 0;
      this.cityGateOpenAnim += (targetOpen - this.cityGateOpenAnim) * Math.min(1, dt * 6.5);
      // Closed = slight inward angle; Open = swings wide open (+-1.35 rad)!
      const closedAngle = 0.08;
      const openAngle = 1.38;
      const curAngle = closedAngle + (openAngle - closedAngle) * this.cityGateOpenAnim;
      this.cityGateDoorL.rotation.y = -curAngle;
      this.cityGateDoorR.rotation.y = curAngle;

      const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * (cityGateOpen ? 8.5 : 3.2));
      if (this.cityGateArchMat) {
        this.cityGateArchMat.color.setHex(cityGateOpen ? 0x3ef2a8 : 0xf4c762);
        this.cityGateArchMat.emissive.setHex(cityGateOpen ? 0x3ef2a8 : 0xe8a838);
        this.cityGateArchMat.emissiveIntensity = cityGateOpen ? 0.85 + pulse * 0.35 : 0.3 + (cityGateCharge / Math.max(1, cityGateGoal)) * 0.35;
      }
      if (this.cityGateDoorMat) {
        this.cityGateDoorMat.color.setHex(cityGateOpen ? 0x3ef2a8 : 0xe8a838);
        this.cityGateDoorMat.emissive.setHex(cityGateOpen ? 0x3ef2a8 : 0xc8323c);
        this.cityGateDoorMat.emissiveIntensity = cityGateOpen ? 0.95 : 0.25 + (cityGateCharge / Math.max(1, cityGateGoal)) * 0.3;
      }
      if (this.cityGateBeamMat) {
        this.cityGateBeamMat.opacity = this.cityGateOpenAnim * (0.12 + pulse * 0.1);
      }
      this.drawCityGateSign(nextCity?.shortCode ?? 'NEXT', cityGateOpen, cityGateCharge, cityGateGoal);
    }

    // 0. Sync Red Neon Table Edge Lighting (kept crisp so playfield ball & arrows remain clearly legible)
    if (this.redNeonTubeMats.length > 0) {
      const alertMode = redAlertActive;
      const multiMode = multiballActive || crimsonSwarmActive || wizardModeActive;

      if (alertMode || multiMode) {
        const urgent = activeRedAlert !== null && activeRedAlert.remaining <= 5;
        const speed = alertMode ? (urgent ? 18.0 : 12.5) : crimsonSwarmActive ? 10.5 : 6.8;
        const baseIntensity = crimsonSwarmActive ? 1.35 : alertMode ? 1.25 : 0.9;
        const amp = alertMode ? 0.95 : 0.55;

        this.redNeonTubeMats.forEach((mat, idx) => {
          const phase = alertMode ? idx * Math.PI * 0.5 : idx * 0.85;
          const wave = 0.5 + 0.5 * Math.sin(this.elapsed * speed - phase);
          mat.color.setHex(0xff3846);
          mat.emissive.setHex(0xff1424);
          mat.emissiveIntensity = baseIntensity + wave * amp;
        });
        this.bloomPass.strength = crimsonSwarmActive ? 0.11 : alertMode ? 0.1 : 0.08;
      } else {
        // Subtle dark-ruby unlit/accent glass tube during normal play
        for (const mat of this.redNeonTubeMats) {
          mat.color.setHex(0x5c1118);
          mat.emissive.setHex(0xc81828);
          mat.emissiveIntensity = 0.1;
        }
        this.bloomPass.strength = 0.05;
      }
    }

    // 0d. Story-Related Playfield Feature Lighting (shared single wash light for Red Alert, Heatwave, Rally, etc.)
    if (this.storyFeatureLight) {
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 4.8);
      if (redAlertActive) {
        const urgent = activeRedAlert !== null && activeRedAlert.remaining <= 5;
        const alertPulse = 0.5 + 0.5 * Math.sin(this.elapsed * (urgent ? 16 : 11));
        this.storyFeatureLight.color.setHex(0xff1828);
        this.storyFeatureLight.intensity = 1.4 + alertPulse * (urgent ? 2.2 : 1.5);
      } else if (storyLightingMode === 'heat_surge') {
        const heatFrac = Math.max(0, Math.min(1, (cityTemp - 78) / 34));
        this.storyFeatureLight.color.setHex(heatFrac > 0.6 ? 0xff4418 : 0xff8c28);
        this.storyFeatureLight.intensity = 0.7 + heatFrac * 1.6 + pulse * 0.5;
      } else if (storyLightingMode === 'solar_overdrive') {
        this.storyFeatureLight.color.setHex(0xffc238);
        this.storyFeatureLight.intensity = 1.0 + pulse * 0.8;
      } else if (storyLightingMode === 'bumper_ramp') {
        const lvlFrac = Math.max(0, (bumperPowerLevel - 1) / 4);
        this.storyFeatureLight.color.setHex(bumperPowerLevel >= 5 ? 0xe048ff : 0x9e4aff);
        this.storyFeatureLight.intensity = 0.65 + lvlFrac * 1.5 + pulse * 0.6;
      } else if (storyLightingMode === 'wall_trapdoor') {
        this.storyFeatureLight.color.setHex(wallTrapdoor?.color ?? 0x26e8d8);
        this.storyFeatureLight.intensity = 0.8 + pulse * 0.6;
      } else if (storyLightingMode === 'transit_express') {
        this.storyFeatureLight.color.setHex(0x38d8ff);
        this.storyFeatureLight.intensity = 0.8 + pulse * 0.6;
      } else if (storyLightingMode === 'shield_safe') {
        this.storyFeatureLight.color.setHex(0x3ef2a8);
        this.storyFeatureLight.intensity = 1.0 + pulse * 0.65;
      } else if (storyLightingMode === 'signal_rally') {
        this.storyFeatureLight.color.setHex(0x3ef2a8);
        this.storyFeatureLight.intensity = 1.2 + pulse * 0.75;
      } else {
        this.storyFeatureLight.intensity = 0;
      }
    }

    // 0e. City-Specific Wall Trapdoor / Side-Wall Portal (ONLY visible in Minneapolis, Baltimore, Medellin!)
    if (this.wallTrapdoorGroup) {
      if (wallTrapdoor) {
        this.wallTrapdoorGroup.visible = true;
        const wx = to3DX(wallTrapdoor.x);
        const wz = to3DZ(wallTrapdoor.y);
        this.wallTrapdoorGroup.position.set(wx, 0.02, wz);
        this.wallTrapdoorGroup.rotation.y = wallTrapdoor.side === 'left' ? Math.PI * 0.5 : -Math.PI * 0.5;
        this.wallTrapdoorMat.color.setHex(wallTrapdoor.color);
        this.wallTrapdoorMat.emissive.setHex(wallTrapdoor.color);
        const flash = physics.wallTrapdoorFlashTimer > 0;
        const spin = flash ? 7.5 : 2.6;
        this.wallTrapdoorDisc.rotation.z -= spin * dt;
        this.wallTrapdoorRing.rotation.z += spin * 0.8 * dt;
        const s = 1 + (flash ? 0.25 : Math.sin(this.elapsed * 5.2) * 0.06);
        this.wallTrapdoorRing.scale.setScalar(s);
        this.wallTrapdoorMat.emissiveIntensity = flash ? 1.8 : 0.8 + Math.sin(this.elapsed * 5.2) * 0.22;
      } else {
        this.wallTrapdoorGroup.visible = false;
      }
    }

    // 1. Sync Flippers
    for (const f of physics.flippers) {
      const group = this.flipperGroups.get(f.side);
      if (group) {
        group.rotation.y = -f.angle;
      }
    }

    // 2. Sync Pop Bumpers (crisp physical caps without blown-out white glare)
    const bumperBoostFrac = Math.max(0, (bumperPowerLevel - 1) / 4);
    for (const b of physics.bumpers) {
      const vis = this.bumperVisuals.get(b.id);
      if (!vis) continue;
      const idleScale = 1 + bumperBoostFrac * 0.07 * (0.5 + 0.5 * Math.sin(this.elapsed * (6 + bumperPowerLevel * 2)));
      const pulse = b.flashTimer > 0 ? 1 + (b.flashTimer / 0.2) * (0.2 + bumperBoostFrac * 0.12) : idleScale;
      vis.group.scale.set(pulse, b.flashTimer > 0 ? 0.86 : 1, pulse);
      vis.capMat.emissiveIntensity = b.flashTimer > 0 ? 0.62 + bumperBoostFrac * 0.35 : 0.12 + bumperBoostFrac * 0.26;
      vis.ringMat.emissiveIntensity = b.flashTimer > 0 ? 0.85 + bumperBoostFrac * 0.45 : 0.24 + bumperBoostFrac * 0.35;
    }

    // 3. Sync Articulated DIY Urban Tech-System Targets (including moving per-city Graffiti Targets!)
    for (const t of physics.targets) {
      const vis = this.targetVisuals.get(t.id);
      if (!vis) continue;
      if (t.category === 'mural' || t.category === 'tag') {
        vis.baseX = to3DX(t.x);
        vis.baseZ = to3DZ(t.y);
        vis.nx = t.nx;
        vis.nz = t.ny;
        vis.group.rotation.y = Math.atan2(t.nx, t.ny);
      }
      const recoil = t.flashTimer > 0 ? (t.flashTimer / 0.35) * 0.14 : 0;
      vis.group.position.set(vis.baseX - vis.nx * recoil, 0, vis.baseZ - vis.nz * recoil);

      if (vis.category === 'community') {
        if (vis.cameraHead) {
          const targetPitch = t.lit ? 0.96 : 0.14;
          vis.cameraHead.rotation.x += (targetPitch - vis.cameraHead.rotation.x) * Math.min(1, dt * 10);
          vis.cameraHead.rotation.y = t.lit ? 0.22 : Math.sin(this.elapsed * 1.9 + vis.baseZ) * 0.36;
        }
        if (vis.camLedMat) {
          if (t.lit) {
            vis.camLedMat.color.setHex(0x222020);
            vis.camLedMat.emissiveIntensity = 0;
          } else {
            vis.camLedMat.color.setHex(0xff2b2b);
            vis.camLedMat.emissiveIntensity = 0.8 + Math.max(0, Math.sin(this.elapsed * 6.5)) * 1.1;
          }
        }
        if (vis.scanCone) vis.scanCone.visible = !t.lit;
        if (vis.miniPortalMat) vis.miniPortalMat.emissiveIntensity = t.lit ? 1.15 : 0.15;
        if (vis.lanternMat) vis.lanternMat.emissiveIntensity = t.lit ? 1.35 : 0.16;
        vis.statusMat.color.setHex(t.lit ? 0xe8a838 : 0xd9383a);
        vis.statusMat.emissive.setHex(t.lit ? 0xe8a838 : 0xd9383a);
        vis.statusMat.emissiveIntensity = t.flashTimer > 0 ? 1.5 : t.lit ? 0.9 : 0.55;
      } else if (vis.category === 'comm') {
        if (vis.dishGroup && t.lit) vis.dishGroup.rotation.y += dt * 3.4;
        if (vis.beaconMat) {
          vis.beaconMat.color.setHex(t.lit ? 0xf4c762 : 0x7a6558);
          vis.beaconMat.emissive.setHex(t.lit ? 0xe8a838 : 0xc82834);
          vis.beaconMat.emissiveIntensity = t.flashTimer > 0 ? 1.6 : t.lit ? 1.25 : 0.2;
        }
        vis.statusMat.color.setHex(t.lit ? 0xf4c762 : 0xc82834);
        vis.statusMat.emissive.setHex(t.lit ? 0xe8a838 : 0xc82834);
        vis.statusMat.emissiveIntensity = t.flashTimer > 0 ? 1.6 : t.lit ? 1.15 : 0.35;
      } else if (vis.category === 'fridge') {
        // Community Fridge pulses emerald-gold when carrying Supplies!
        const carrying = suppliesCarried > 0;
        const pulse = carrying ? 1.15 + Math.sin(this.elapsed * 9) * 0.55 : 0.42;
        vis.statusMat.emissiveIntensity = t.flashTimer > 0 ? 2.2 : pulse;
      } else if (vis.category === 'tag') {
        // Writer Tag Shot glows bright magenta-gold when lit by The Writer perk!
        const pulse = tagShotLit ? 1.35 + Math.sin(this.elapsed * 8.5) * 0.5 : 0.22;
        vis.statusMat.emissiveIntensity = t.flashTimer > 0 ? 2.2 : pulse;
      } else if (vis.category === 'mural') {
        // Collaborative Mural Targets pulse vibrant magenta-cyan as players build the piece!
        const stageReady = collabMuralStage >= collabMuralGoal - 1;
        vis.statusMat.color.setHex(stageReady ? 0x3ef2a8 : 0xff5a9c);
        vis.statusMat.emissive.setHex(stageReady ? 0x3ef2a8 : 0xff3a8c);
        vis.statusMat.emissiveIntensity =
          t.flashTimer > 0 ? 2.4 : (stageReady ? 1.35 : 0.78) + Math.sin(this.elapsed * 6.5) * 0.3;
      } else if (vis.category === 'rally') {
        // Crimson-Hooded Pop-Up Rally Target: pops UP proudly when active, retracts smoothly down when rallied!
        const rallyLive = activeSignalRally !== null && activeSignalRally.remaining > 0;
        if (vis.rallyCardGroup) {
          const targetY = t.lit ? -0.68 : 0;
          vis.rallyCardGroup.position.y += (targetY - vis.rallyCardGroup.position.y) * Math.min(1, dt * 11);
          vis.rallyCardGroup.visible = vis.rallyCardGroup.position.y > -0.63;
        }
        const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 5.8 + vis.baseX * 1.4);
        if (vis.rallyFrameMat) {
          vis.rallyFrameMat.color.setHex(t.lit ? 0x3ef2a8 : 0xd92638);
          vis.rallyFrameMat.emissive.setHex(t.lit ? 0x3ef2a8 : 0xe6293d);
          vis.rallyFrameMat.emissiveIntensity = t.flashTimer > 0 ? 2.6 : t.lit ? 1.2 : 0.65 + pulse * 0.55;
        }
        if (vis.rallyGemMat) {
          vis.rallyGemMat.emissiveIntensity = t.flashTimer > 0 ? 2.8 : 1.1 + pulse * 0.9;
        }
        vis.statusMat.color.setHex(t.lit ? 0x3ef2a8 : 0xe6293d);
        vis.statusMat.emissive.setHex(t.lit ? 0x3ef2a8 : 0xe6293d);
        vis.statusMat.emissiveIntensity = t.flashTimer > 0 ? 2.4 : t.lit ? 1.4 : 0.8 + pulse * 0.45;

        // Guide arrows pointing to remaining unhit crimson-hooded Rally Targets when building up the Crowdsource Meter
        const showRallyGuide = !t.lit && !rallyLive && !redAlertActive;
        if (vis.rallyDeckArrow && vis.rallyDeckArrowMat && vis.rallyDeckArrowBaseX !== undefined && vis.rallyDeckArrowBaseZ !== undefined) {
          vis.rallyDeckArrow.visible = showRallyGuide;
          if (showRallyGuide) {
            const nudge = Math.sin(this.elapsed * 7.2 + vis.baseX * 1.3) * 0.085;
            vis.rallyDeckArrow.position.set(
              vis.rallyDeckArrowBaseX - vis.nx * nudge,
              0.033,
              vis.rallyDeckArrowBaseZ - vis.nz * nudge,
            );
            vis.rallyDeckArrowMat.emissiveIntensity = 0.95 + pulse * 1.05;
            vis.rallyDeckArrowMat.opacity = 0.68 + pulse * 0.3;
          }
        }
        if (vis.rallyOverheadArrow && vis.rallyOverheadArrowMat) {
          vis.rallyOverheadArrow.visible = showRallyGuide;
          if (showRallyGuide) {
            vis.rallyOverheadArrow.position.y = 1.04 + Math.sin(this.elapsed * 7.0 + vis.baseX) * 0.13;
            vis.rallyOverheadArrow.rotation.y = this.elapsed * 3.0;
            vis.rallyOverheadArrowMat.emissiveIntensity = 1.2 + pulse * 1.15;
          }
        }
      } else {
        if (vis.leverGroup) {
          const targetAngle = t.lit ? -0.58 : 0.65;
          vis.leverGroup.rotation.x += (targetAngle - vis.leverGroup.rotation.x) * Math.min(1, dt * 12);
        }
        vis.statusMat.color.setHex(t.lit ? 0xf4c762 : 0x3f9aa8);
        vis.statusMat.emissive.setHex(t.lit ? 0xe8a838 : 0x3f9aa8);
        vis.statusMat.emissiveIntensity = t.flashTimer > 0 ? 1.5 : t.lit ? 1.05 : 0.28;
      }
    }

    // 3a. Sync Simultaneous "Crew Assist" Lit Shot Beacons & Playfield Chevron Trails during Signal App Rally Mode
    if (this.crewAssistBeacons.size > 0) {
      const rallyLive = activeSignalRally !== null && activeSignalRally.remaining > 0;
      const muralTarget = physics.targets.find((t) => t.id === 'mural_1');
      for (const [shotId, beacon] of this.crewAssistBeacons) {
        const isLit =
          rallyLive &&
          activeSignalRally!.litShots.includes(shotId) &&
          !activeSignalRally!.completedShots.includes(shotId);
        beacon.group.visible = isLit;
        if (isLit && activeSignalRally) {
          if (shotId === 'mural' && muralTarget) {
            beacon.group.position.set(to3DX(muralTarget.x), 0.05, to3DZ(muralTarget.y));
            // Dynamically align mural chevron trail in front of moving mural_1 target
            const mx = to3DX(muralTarget.x);
            const mz = to3DZ(muralTarget.y);
            const ang = -Math.atan2(-muralTarget.nx, muralTarget.ny);
            beacon.trailMeshes.forEach((tm, idx) => {
              const dist = 1.32 - idx * 0.54;
              tm.position.set(mx + muralTarget.nx * dist, 0.034, mz + muralTarget.ny * dist);
              tm.rotation.z = ang;
            });
          }
          const urgent = activeSignalRally.remaining <= 8;
          const speed = urgent ? 13.5 : 7.5;
          const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * speed + beacon.group.position.x);
          beacon.ringOuter.rotation.z = this.elapsed * (urgent ? 5.2 : 3.2);
          beacon.ringOuter.scale.setScalar(0.92 + pulse * 0.24);
          beacon.ringInner.rotation.z = -this.elapsed * (urgent ? 6.8 : 4.2);
          beacon.ringInner.scale.setScalar(1.04 - pulse * 0.14);
          beacon.arrow.position.y = 1.48 + Math.sin(this.elapsed * (urgent ? 11 : 6.8)) * 0.22;
          beacon.arrow.rotation.y = this.elapsed * 3.6;
          beacon.beamMat.opacity = 0.2 + pulse * 0.24;

          // Animated chase wave along flush playfield chevron trail pointing into this lit Crew Assist shot
          beacon.trailMeshes.forEach((tm, idx) => {
            tm.visible = true;
            const wave = 0.5 + 0.5 * Math.sin(this.elapsed * (urgent ? 14 : 9.2) - idx * 1.25);
            const mat = beacon.trailMats[idx];
            if (mat) {
              mat.emissive.setHex(urgent ? 0xffd24c : 0x3ef2a8);
              mat.emissiveIntensity = 0.85 + wave * 1.45;
              mat.opacity = 0.42 + wave * 0.56;
            }
            tm.scale.setScalar(0.92 + wave * 0.16);
          });
        } else {
          for (const tm of beacon.trailMeshes) {
            tm.visible = false;
          }
        }
      }
    }

    // 3a2. Sync Central Lower-Deck Dynamic "Next Shot" Navigation Compass Arrow
    if (this.nextShotGuideGroup) {
      let target2d: { x: number; y: number } | null = null;
      let guideColor = 0xffd24c;
      let chaseSpeed = 7.4;

      if (redAlertActive && activeRedAlert) {
        target2d = { x: activeRedAlert.x, y: activeRedAlert.y };
        guideColor = 0xff2238;
        chaseSpeed = 12.0;
      } else if (activeSignalRally && activeSignalRally.remaining > 0) {
        const nextShotId = activeSignalRally.litShots.find(
          (id) => !activeSignalRally.completedShots.includes(id),
        );
        if (nextShotId) {
          if (nextShotId === 'mural') {
            const mt = physics.targets.find((t) => t.id === 'mural_1');
            target2d = mt ? { x: mt.x, y: mt.y } : { x: 136, y: 544 };
          } else {
            const spot = CREW_ASSIST_SPOTS.find((s) => s.id === nextShotId);
            if (spot) target2d = { x: spot.x, y: spot.y };
          }
          guideColor = 0x3ef2a8;
          chaseSpeed = activeSignalRally.remaining <= 8 ? 12.5 : 9.2;
        }
      } else if (cityGateOpen) {
        // Portal to Next City is OPEN -> point unmistakably to Right Orbit City Gate!
        target2d = { x: RIGHT_ORBIT_GATE.x, y: RIGHT_ORBIT_GATE.y };
        guideColor = 0x3ef2a8;
        chaseSpeed = 9.5;
      } else if (portalOpen) {
        // Brick Portal is OPEN -> point straight to Brick Portal!
        target2d = { x: PORTAL_POS.x, y: PORTAL_POS.y };
        guideColor = 0xffd24c;
        chaseSpeed = 8.8;
      } else if (!challengeComplete) {
        // Point directly to the active City Mission shot required to open the portal!
        if (challengeType === 'food_run') {
          const useRight = Math.floor(this.elapsed * 0.6) % 2 === 1;
          target2d = useRight
            ? { x: RIGHT_ORBIT_GATE.x, y: RIGHT_ORBIT_GATE.y }
            : { x: LEFT_ORBIT_SPINNER.x, y: LEFT_ORBIT_SPINNER.y };
          guideColor = 0xffd24c;
          chaseSpeed = 7.6;
        } else if (challengeType === 'heatwave') {
          const useRight = Math.floor(this.elapsed * 0.6) % 2 === 1;
          target2d = useRight
            ? { x: RIGHT_RAMP_GATE.x, y: RIGHT_RAMP_GATE.y }
            : { x: LEFT_RAMP_GATE.x, y: LEFT_RAMP_GATE.y };
          guideColor = 0x3ef2a8;
          chaseSpeed = 8.2;
        } else if (challengeType === 'rent_party') {
          target2d = { x: 245, y: 242 };
          guideColor = 0xffb830;
          chaseSpeed = 8.0;
        } else if (challengeType === 'flood') {
          const nextGate = physics.targets.find((t) => t.category === 'community' && !t.lit);
          if (nextGate) {
            target2d = { x: nextGate.x, y: nextGate.y };
            guideColor = 0x38d8ff;
            chaseSpeed = 7.8;
          }
        } else if (challengeType === 'disappearing_wall' && movingShotPos) {
          target2d = { x: movingShotPos.x, y: movingShotPos.y };
          guideColor = 0x3ef2a8;
          chaseSpeed = 8.8;
        }
      }

      if (!target2d) {
        const nextRally = physics.targets.find((t) => t.category === 'rally' && !t.lit);
        if (nextRally) {
          target2d = { x: nextRally.x, y: nextRally.y };
          guideColor = 0xff3348;
          chaseSpeed = 7.4;
        } else {
          const nextComm = physics.targets.find((t) => t.category === 'comm' && !t.lit);
          if (nextComm) {
            target2d = { x: nextComm.x, y: nextComm.y };
            guideColor = 0xffd24c;
            chaseSpeed = 6.8;
          }
        }
      }

      const showGuide = !isTitle && target2d !== null;
      this.nextShotGuideGroup.visible = showGuide;
      if (showGuide && target2d) {
        const dx = to3DX(target2d.x) - this.nextShotGuideGroup.position.x;
        const dz = to3DZ(target2d.y) - this.nextShotGuideGroup.position.z;
        const desiredAngle = -Math.atan2(dx, -dz);
        const diff = Math.atan2(
          Math.sin(desiredAngle - this.nextShotGuideAngle),
          Math.cos(desiredAngle - this.nextShotGuideAngle),
        );
        this.nextShotGuideAngle += diff * Math.min(1, dt * 10);
        this.nextShotGuideGroup.rotation.y = this.nextShotGuideAngle;

        this.nextShotGuideMats.forEach((mat, idx) => {
          const wave = 0.5 + 0.5 * Math.sin(this.elapsed * chaseSpeed - idx * 1.45);
          mat.color.setHex(guideColor);
          mat.emissive.setHex(guideColor);
          mat.emissiveIntensity = 0.42 + wave * 0.52;
          mat.opacity = 0.62 + wave * 0.36;
          const mesh = this.nextShotGuideMeshes[idx];
          if (mesh) {
            mesh.scale.setScalar(0.94 + wave * 0.12);
          }
        });
      }
    }

    // 3b. Sync Stern-Style Expanded Flow Features (crisp, high-contrast orbit lane chevrons!)
    if (this.spinnerBlade) {
      this.spinnerBlade.rotation.x = physics.spinnerAngle;
    }

    const flowSpeed = wizardModeActive ? 12 : cityGateOpen ? 9.5 : inFlowState || multiballActive ? 8.5 : 4.5;
    for (let i = 0; i < this.orbitChevronMats.length; i++) {
      const mat = this.orbitChevronMats[i];
      const isRightOrbit = i >= 3;
      const isMissionOrbit = !challengeComplete && challengeType === 'food_run';
      const isOpenGateLane = cityGateOpen && isRightOrbit;
      const wave = 0.5 + 0.5 * Math.sin(this.elapsed * flowSpeed - (i % 3) * 1.1);

      if (isOpenGateLane) {
        mat.color.setHex(0x3ef2a8);
        mat.emissive.setHex(0x3ef2a8);
        mat.emissiveIntensity = 0.55 + wave * 0.5;
        mat.opacity = 0.72 + wave * 0.28;
      } else if (isMissionOrbit) {
        mat.color.setHex(0xffd24c);
        mat.emissive.setHex(0xffd24c);
        mat.emissiveIntensity = 0.45 + wave * 0.42;
        mat.opacity = 0.65 + wave * 0.32;
      } else {
        mat.color.setHex(0x4ae6d8);
        mat.emissive.setHex(0x4ae6d8);
        mat.emissiveIntensity = (inFlowState || multiballActive ? 0.42 : 0.2) + wave * 0.32;
        mat.opacity = 0.42 + wave * 0.4;
      }
    }

    for (let i = 0; i < this.upperArchLedMats.length; i++) {
      const mat = this.upperArchLedMats[i];
      const wave = 0.5 + 0.5 * Math.sin(this.elapsed * (flowSpeed * 0.9) - i * 0.65);
      mat.emissiveIntensity = (wizardModeActive ? 0.85 : inFlowState ? 0.55 : 0.22) + wave * 0.48;
    }

    if (this.upperSecretDiamond && this.upperSecretRingMat) {
      this.upperSecretDiamond.rotation.y += dt * (inFlowState ? 5.5 : 2.2);
      this.upperSecretDiamond.position.y = 0.62 + Math.sin(this.elapsed * 4.5) * 0.08;
      this.upperSecretRingMat.emissiveIntensity =
        physics.upperSecretFlashTimer > 0 ? 1.4 : 0.45 + Math.sin(this.elapsed * 5.2) * 0.2;
    }

    for (let i = 0; i < this.vaultLedMats.length; i++) {
      const lit = i < vaultLocks || multiballActive;
      this.vaultLedMats[i].emissiveIntensity = lit ? 1.0 + Math.sin(this.elapsed * 7 + i) * 0.22 : 0.12;
    }
    if (this.vaultArchMat) {
      this.vaultArchMat.emissiveIntensity =
        physics.vaultFlashTimer > 0 ? 1.35 : multiballActive ? 0.85 : 0.35 + vaultLocks * 0.16;
    }

    if (this.kickbackMat) {
      const kbOn = physics.kickbackLit || physics.kickbackFlashTimer > 0;
      this.kickbackMat.emissiveIntensity =
        physics.kickbackFlashTimer > 0 ? 1.5 : kbOn ? 0.75 + Math.sin(this.elapsed * 8) * 0.22 : 0.1;
    }

    if (this.movingShotGroup) {
      this.movingShotGroup.visible = Boolean(movingShotPos);
      if (movingShotPos) {
        this.movingShotGroup.position.set(to3DX(movingShotPos.x), 0.04, to3DZ(movingShotPos.y));
        this.movingShotRing.rotation.z = this.elapsed * 3.4;
        const s = 0.92 + Math.sin(this.elapsed * 8) * 0.14;
        this.movingShotRing.scale.setScalar(s);
        this.movingShotBeam.rotation.y = -this.elapsed * 2.0;
      }
    }

    // 3c. Sync Timed Red Alert Target Spotlight Beacon & Descending Chevron
    if (this.redAlertBeaconGroup) {
      const showRedBeacon = redAlertActive && activeRedAlert !== null;
      this.redAlertBeaconGroup.visible = showRedBeacon;
      if (showRedBeacon && activeRedAlert) {
        const urgent = activeRedAlert.remaining <= 5;
        const pulseRate = urgent ? 15.5 : 9.5;
        const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * pulseRate);
        this.redAlertBeaconGroup.position.set(to3DX(activeRedAlert.x), 0.05, to3DZ(activeRedAlert.y));
        this.redAlertRingOuter.rotation.z = this.elapsed * (urgent ? 5.6 : 3.6);
        this.redAlertRingOuter.scale.setScalar(0.92 + pulse * 0.24);
        this.redAlertRingInner.rotation.z = -this.elapsed * (urgent ? 7.2 : 4.8);
        this.redAlertRingInner.scale.setScalar(1.06 - pulse * 0.16);
        this.redAlertBeam.rotation.y = this.elapsed * 2.8;
        this.redAlertBeamMat.opacity = 0.16 + pulse * 0.18;
        this.redAlertArrow.position.y = 1.62 + Math.sin(this.elapsed * (urgent ? 12.0 : 7.5)) * 0.24;
        this.redAlertArrow.rotation.y = this.elapsed * 3.8;
      }
    }

    // 4. Sync 5-Letter C-L-O-A-K Signal Lanes
    for (const lane of physics.rollovers) {
      const vis = this.laneVisuals.get(lane.id);
      if (!vis) continue;
      if (vis.wasLit !== lane.lit) {
        vis.wasLit = lane.lit;
        const tex = lane.lit ? vis.litTex : vis.dimTex;
        vis.mat.map = tex;
        vis.mat.emissiveMap = tex;
        vis.mat.emissiveIntensity = lane.lit ? 0.65 : 0.22;
        vis.mat.needsUpdate = true;
      }
    }

    // 5. Sync Slingshots (toned down so they never glare over the flippers or ball)
    const slingHitL = physics.slingFlashLeft > 0;
    const slingHitR = physics.slingFlashRight > 0;
    if (this.slingMats.left) {
      this.slingMats.left.emissiveIntensity = slingHitL ? 0.85 : 0.26;
    }
    if (this.slingMats.right) {
      this.slingMats.right.emissiveIntensity = slingHitR ? 0.85 : 0.26;
    }
    if (this.slingNeonMats.left) {
      this.slingNeonMats.left.emissiveIntensity = slingHitL ? 1.15 : 0.34;
    }
    if (this.slingNeonMats.right) {
      this.slingNeonMats.right.emissiveIntensity = slingHitR ? 1.15 : 0.34;
    }
    this.playfieldCityArt?.setSlingshotFlash(slingHitL, slingHitR);

    // 6. Sync Ramps & Glowing Brick-Wall Entry/Exit Portals (subtle, non-blinding accents)
    const rampMissionLit = !challengeComplete && challengeType === 'heatwave';
    const jackpotPulse = crimsonSwarmActive
      ? 0.55 + Math.sin(this.elapsed * 14) * 0.22
      : multiballActive
        ? 0.42 + Math.sin(this.elapsed * 12) * 0.18
        : rampMissionLit
          ? 0.36 + Math.sin(this.elapsed * 7) * 0.16
          : 0.15;
    for (const mat of this.rampGateMats) {
      mat.emissiveIntensity = crimsonSwarmActive
        ? 0.95 + Math.sin(this.elapsed * 16) * 0.25
        : multiballActive || rampMissionLit
          ? 0.72 + Math.sin(this.elapsed * 10) * 0.22
          : 0.28;
    }
    for (const mat of this.rampRibbonMats) {
      if (crimsonSwarmActive) {
        mat.color.setHex(0xff1e2d);
        mat.emissive.setHex(0xff1e2d);
      }
      mat.opacity = rampMissionLit || multiballActive ? 0.42 : 0.3;
      mat.emissiveIntensity = jackpotPulse;
    }

    // Decay living portal storyline pulse & compute mission/mural energy intensity
    if (this.portalStoryPulse > 0) {
      this.portalStoryPulse = Math.max(0, this.portalStoryPulse - dt * 0.72);
    }
    const muralProgress = ctx.collabMuralGoal > 0 ? ctx.collabMuralStage / ctx.collabMuralGoal : 0;
    const gateProgress = ctx.cityGateGoal > 0 ? ctx.cityGateCharge / ctx.cityGateGoal : 0;
    const storyEnergy = Math.min(
      1.6,
      0.28 +
        muralProgress * 0.45 +
        gateProgress * 0.35 +
        (portalOpen || ctx.cityGateOpen ? 0.45 : 0) +
        this.portalStoryPulse * 0.65,
    );

    // Animate the 4 Brick-Wall Entry & Cross-Table Exit Portals + Crimson-Cloaked Silhouettes Stepping Through
    for (const wp of this.wallPortalVisuals) {
      const flash = wp.side === 'left' ? physics.rampPortalFlashLeft : physics.rampPortalFlashRight;
      const spinSpeed = flash > 0 ? 5.2 : 1.5 + storyEnergy * 1.1;
      wp.disc.rotation.z -= spinSpeed * dt;
      wp.outerRing.rotation.z += spinSpeed * 1.15 * dt;
      wp.innerRing.rotation.z -= spinSpeed * 1.65 * dt;
      const s = 1 + (flash > 0 ? (flash / 0.85) * 0.22 : Math.sin(this.elapsed * 4.2 + wp.phase) * 0.05);
      wp.outerRing.scale.setScalar(s);
      wp.outerMat.emissiveIntensity = flash > 0 ? 1.45 : 0.62 + storyEnergy * 0.35 + Math.sin(this.elapsed * 4.5) * 0.14;
      wp.innerMat.emissiveIntensity = flash > 0 ? 1.3 : 0.52 + storyEnergy * 0.3 + Math.sin(this.elapsed * 5.2) * 0.12;

      // Living silhouette stepping forward out of the wall portal with raised golden spray can
      const stepWave = 0.5 + 0.5 * Math.sin(this.elapsed * (1.25 + storyEnergy * 0.65) + wp.phase);
      const stepFactor = this.portalStoryPulse > 0.25 ? Math.min(1, stepWave + 0.35) : stepWave;
      wp.walkerMesh.position.z = 0.04 + stepFactor * 0.44;
      wp.walkerMesh.position.y = 0.02 + Math.sin(this.elapsed * 3.4 + wp.phase) * 0.04;
      wp.walkerMesh.scale.setScalar(0.76 + stepFactor * 0.34);
      wp.walkerMat.opacity = Math.min(0.95, (0.24 + stepFactor * 0.62) * Math.min(1.25, 0.65 + storyEnergy * 0.55));

      // Expanding WiFi signal ripple pulsing outward from the wall portal
      const rippleT = (this.elapsed * (0.75 + storyEnergy * 0.5) + wp.phase * 0.32) % 1;
      wp.signalRipple.scale.setScalar(0.85 + rippleT * 1.35);
      wp.signalRipple.position.z = 0.08 + rippleT * 0.38;
      wp.signalRippleMat.opacity = (1 - rippleT) * Math.min(0.82, 0.26 + storyEnergy * 0.38);
      wp.signalRippleMat.color.setHex(
        this.portalStoryPulse > 0.3 || portalOpen || ctx.cityGateOpen ? 0xf4c95d : 0x3ef2a8,
      );
    }

    // Overhead Signal Link Arc pulsing between left & right wall portals as cities connect
    if (this.portalLinkArcMat) {
      const arcWave = 0.5 + 0.5 * Math.sin(this.elapsed * (3.2 + storyEnergy * 2.2));
      this.portalLinkArcMat.opacity = Math.min(
        0.78,
        (0.08 + muralProgress * 0.24 + (portalOpen || ctx.cityGateOpen ? 0.24 : 0) + this.portalStoryPulse * 0.38) *
          (0.65 + arcWave * 0.35),
      );
      this.portalLinkArcMat.color.setHex(
        this.portalStoryPulse > 0.4 || portalOpen ? 0xf4c95d : 0x3ef2a8,
      );
    }

    // 7. Sync Golden Spray Can & Glowing 3D Stained-Glass Portal + Brick Portal Silhouette
    this.sprayCanGroup.rotation.y += (0.8 + physics.sprayCanSpin * 2.4) * dt;
    const portalSpinMult = portalOpen || multiballActive ? 2.2 : 0.9 + storyEnergy * 0.45;
    this.portalDisc.rotation.z -= 0.75 * portalSpinMult * dt;
    this.portalRingOuter.rotation.z += 1.1 * portalSpinMult * dt;
    this.portalRingInner.rotation.z -= 1.6 * portalSpinMult * dt;
    this.portalRingInner.position.y = 0.15 + Math.sin(this.elapsed * 4) * 0.04;
    this.portalLight.intensity = (portalOpen || multiballActive ? 2.8 : 1.4) + storyEnergy * 0.6 + Math.sin(this.elapsed * 5) * 0.45;

    if (this.brickPortalWalker && this.brickPortalWalkerMat) {
      const bWave = 0.5 + 0.5 * Math.sin(this.elapsed * (1.4 + storyEnergy * 0.55));
      this.brickPortalWalker.position.y = 0.54 + bWave * 0.26 + this.portalStoryPulse * 0.12;
      this.brickPortalWalker.position.z = -0.22 + bWave * 0.34;
      this.brickPortalWalker.scale.setScalar(0.84 + bWave * 0.24 + this.portalStoryPulse * 0.14);
      this.brickPortalWalkerMat.opacity = Math.min(
        0.96,
        0.28 + bWave * 0.48 + muralProgress * 0.22 + this.portalStoryPulse * 0.35,
      );
    }
    if (this.brickPortalRipple && this.brickPortalRippleMat) {
      const brT = (this.elapsed * (0.8 + storyEnergy * 0.55)) % 1;
      this.brickPortalRipple.scale.setScalar(0.75 + brT * 1.45);
      this.brickPortalRippleMat.opacity = (1 - brT) * Math.min(0.85, 0.25 + storyEnergy * 0.4);
      this.brickPortalRippleMat.color.setHex(portalOpen || this.portalStoryPulse > 0.35 ? 0xf4c95d : 0x3ef2a8);
    }

    // Smoothly open/close the upright 3D City Portal Rift previewing the next city's film still
    const targetOpen = portalOpen || multiballActive ? 1 : 0;
    this.portalOpenAmount += (targetOpen - this.portalOpenAmount) * Math.min(1, dt * 6.5);
    const riftVisible = this.portalOpenAmount > 0.03;
    this.portalRiftGroup.visible = riftVisible;
    if (riftVisible) {
      const pulseScale = 1 + Math.sin(this.elapsed * 5.5) * 0.05;
      this.portalRiftGroup.scale.setScalar(this.portalOpenAmount * pulseScale);
      this.portalRiftGroup.position.y = 0.72 + this.portalOpenAmount * 0.52 + Math.sin(this.elapsed * 3.5) * 0.06;
      this.portalRiftRingA.rotation.z = this.elapsed * 1.8;
      this.portalRiftRingB.rotation.z = -this.elapsed * 1.4;
      this.portalRiftRingB.rotation.x = Math.sin(this.elapsed * 2.2) * 0.22;
      if (nextCity) {
        this.ensureCityBackdropLoaded(nextCity.backdropKey);
        const nextTex = this.cityBackdrops[nextCity.backdropKey];
        if (nextTex && this.portalRiftWindowMat.map !== nextTex) {
          this.portalRiftWindowMat.map = nextTex;
          this.portalRiftWindowMat.needsUpdate = true;
        }
        this.portalRiftHaloMat.color.setHex(nextCity.secondaryColor);
        this.portalRiftHaloMat.emissive.setHex(nextCity.secondaryColor);
        this.portalRiftBeamMat.color.setHex(nextCity.primaryColor);
      }
      this.portalRiftBeamMat.opacity = (0.09 + Math.sin(this.elapsed * 8) * 0.03) * this.portalOpenAmount;
    }

    // 7b. Sync Portal Guide Chevrons, Portal Deck Badge, and Safe-Passage Inserts
    const nextBadgeState: 'charge' | 'ready' | 'jackpot' = multiballActive
      ? 'jackpot'
      : portalOpen
        ? 'ready'
        : 'charge';
    if (this.portalBadgeState !== nextBadgeState) {
      this.portalBadgeState = nextBadgeState;
      const tex =
        nextBadgeState === 'jackpot'
          ? this.portalBadgeTexJackpot
          : nextBadgeState === 'ready'
            ? this.portalBadgeTexReady
            : this.portalBadgeTexCharge;
      this.portalBadgeMat.map = tex;
      this.portalBadgeMat.emissiveMap = tex;
      this.portalBadgeMat.needsUpdate = true;
    }
    this.portalBadgeMat.emissiveIntensity =
      nextBadgeState === 'charge' ? 0.35 : 0.65 + Math.sin(this.elapsed * 8) * 0.18;

    const chevronReady = portalOpen || multiballActive;
    for (let i = 0; i < this.portalChevronMats.length; i++) {
      const mat = this.portalChevronMats[i];
      if (chevronReady) {
        const wave = 0.5 + 0.5 * Math.sin(this.elapsed * 9 - i * 1.15);
        mat.emissive.setHex(crimsonSwarmActive ? 0xff1e2d : multiballActive ? 0xc82834 : 0xf4c762);
        mat.emissiveIntensity = 0.45 + wave * 0.55;
        mat.opacity = 0.75 + wave * 0.25;
      } else {
        const wave = 0.5 + 0.5 * Math.sin(this.elapsed * 3.5 - i * 0.9);
        mat.emissive.setHex(0xe8a838);
        mat.emissiveIntensity = 0.2 + wave * 0.22;
        mat.opacity = 0.48 + wave * 0.25;
      }
    }

    for (const ins of this.passageInserts) {
      const target = physics.targets.find((t) => t.id === ins.targetId);
      if (!target) continue;
      if (ins.wasLit !== target.lit) {
        ins.wasLit = target.lit;
        const tex = target.lit ? ins.litTex : ins.dimTex;
        ins.mat.map = tex;
        ins.mat.emissiveMap = tex;
        ins.mat.needsUpdate = true;
      }
      ins.mat.emissiveIntensity = target.lit ? 0.55 : 0.32 + Math.sin(this.elapsed * 4.2) * 0.12;
    }

    // 8. Dramatic 3D Graffiti Portal City Transition Shockwave
    if (this.portalTransitionTimer > 0) {
      this.portalTransitionTimer = Math.max(0, this.portalTransitionTimer - dt);
      const prog = 1 - this.portalTransitionTimer / 1.45;
      this.portalShockRings.forEach((ring, idx) => {
        const s = 1 + prog * (11 + idx * 3.5);
        ring.scale.set(s, s, 1);
        ring.rotation.z = this.elapsed * (idx % 2 === 0 ? 3 : -3);
        const mat = ring.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.max(0, (1 - prog) * 0.85);
      });
      if (this.portalTransitionTimer <= 0) {
        this.portalShockGroup.visible = false;
      }
    }

    // 8b. 3D 2-Second Ball Hold Countdown Ring & Energy Beacon
    if (this.holdRingGroup) {
      if (activeHold) {
        this.holdRingGroup.visible = true;
        this.holdRingGroup.position.set(to3DX(activeHold.x), 0.04, to3DZ(activeHold.y));
        const frac = Math.max(0, Math.min(1, activeHold.remaining / Math.max(0.01, activeHold.duration)));
        const holdColor =
          activeHold.zone === 'vault' ? 0xf4c95d : activeHold.zone === 'fridge' ? 0x3ef2a8 : 0xff4c5b;
        this.holdRingMat.color.setHex(holdColor);
        this.holdRingMat.emissive.setHex(holdColor);
        this.holdBeamMat.color.setHex(holdColor);

        // Shrinks smoothly toward the ball as the 2.0s hold counts down to release!
        const pulseRate = 6 + (1 - frac) * 14;
        const pulse = 1 + Math.sin(this.elapsed * pulseRate) * 0.1;
        this.holdRingOuter.scale.setScalar((0.55 + frac * 0.65) * pulse);
        this.holdRingOuter.rotation.z = this.elapsed * 3.2;
        this.holdRingInner.rotation.z = -this.elapsed * 4.8;
        this.holdRingInner.scale.setScalar(0.85 + Math.sin(this.elapsed * pulseRate) * 0.18);
        this.holdBeamMat.opacity = 0.14 + (1 - frac) * 0.18;
      } else {
        this.holdRingGroup.visible = false;
      }
    }

    // 9. Sync Safe Zone Shield
    const shieldOn = physics.shieldActiveTimer > 0;
    this.shieldGroup.visible = shieldOn;
    if (shieldOn) {
      const flicker = physics.shieldActiveTimer < 2.2 ? (Math.sin(this.elapsed * 26) > 0 ? 1 : 0.25) : 1;
      this.shieldMat.opacity = 0.78 * flicker;
      this.shieldMat.emissiveIntensity = 1.1 + Math.sin(this.elapsed * 10) * 0.28;
    }

    // 9b. Sync Hidden Subway Ramp Grates & Traveling Underground Getaway Beacon
    if (this.subwayLeftRingMat && this.subwayRightRingMat) {
      const leftReady = physics.subwayCooldownLeft <= 0;
      const rightReady = physics.subwayCooldownRight <= 0;
      const pulseL = 0.5 + 0.5 * Math.sin(this.elapsed * 4.5);
      const pulseR = 0.5 + 0.5 * Math.sin(this.elapsed * 4.5 + Math.PI);
      this.subwayLeftRingMat.emissiveIntensity =
        physics.subwayFlashLeft > 0 ? 1.85 : leftReady ? 0.55 + pulseL * 0.35 : 0.14;
      this.subwayRightRingMat.emissiveIntensity =
        physics.subwayFlashRight > 0 ? 1.85 : rightReady ? 0.55 + pulseR * 0.35 : 0.14;
      this.subwayLeftGlowMat.opacity =
        physics.subwayFlashLeft > 0 ? 0.72 : leftReady ? 0.2 + pulseL * 0.16 : 0.06;
      this.subwayRightGlowMat.opacity =
        physics.subwayFlashRight > 0 ? 0.72 : rightReady ? 0.2 + pulseR * 0.16 : 0.06;
    }
    const subwayBall = physics.balls.find((b) => b.inSubway !== null);
    if (this.subwayBeaconMesh) {
      if (subwayBall) {
        this.subwayBeaconMesh.visible = true;
        this.subwayBeaconMesh.position.set(to3DX(subwayBall.x), 0.032, to3DZ(subwayBall.y));
        const s = 0.9 + Math.sin(this.elapsed * 18) * 0.25;
        this.subwayBeaconMesh.scale.setScalar(s);
        this.subwayBeaconMat.color.setHex(subwayBall.inSubway === 'left' ? 0x3ef2a8 : 0xf4c95d);
      } else {
        this.subwayBeaconMesh.visible = false;
      }
    }

    // 10. Sync Plunger compression & 3D Measurable Skillshot visuals
    const charge = physics.plungerCharge;
    const baseZ = to3DZ(SHOOTER_REST_Y + BALL_RADIUS + 26);
    this.plungerRodGroup.position.z = baseZ + charge * 0.68;
    this.plungerSpring.scale.y = Math.max(0.35, 1 - charge * 0.6);
    this.plungerSpring.position.z = baseZ + 0.52 + charge * 0.34;
    const inSweet = physics.isPlungerInSweetSpot();
    this.plungerKnobMat.emissive.setHex(inSweet ? 0x3ef2a8 : 0xb8222e);
    this.plungerKnobMat.emissiveIntensity = inSweet ? 1.4 : 0.65 + charge * 1.0;

    // 10b. 3D Shooter-Lane Skillshot LED Gauge segments
    const segCount = this.skillshotLedMats.length;
    for (let i = 0; i < segCount; i++) {
      const frac = (i + 0.5) / Math.max(1, segCount);
      const isSweetSeg = frac >= SKILLSHOT_POWER_MIN && frac <= SKILLSHOT_POWER_MAX;
      const lit = charge >= frac - 0.04;
      const mat = this.skillshotLedMats[i];
      if (lit) {
        mat.emissiveIntensity = inSweet && isSweetSeg ? 1.5 : 0.95;
      } else {
        mat.emissiveIntensity = isSweetSeg ? 0.38 + Math.sin(this.elapsed * 6) * 0.14 : 0.12;
      }
    }

    // 10c. 3D Pulsing Top Skillshot Target Beacon over 'O' lane
    const showBeacon = physics.hasBallInShooter() || physics.skillshotArmedTimer > 0;
    if (this.skillshotBeaconGroup) {
      this.skillshotBeaconGroup.visible = showBeacon;
      if (showBeacon) {
        const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 8.5);
        this.skillshotArrowMesh.position.y = 0.96 + Math.sin(this.elapsed * 7.5) * 0.16;
        this.skillshotArrowMesh.rotation.y = this.elapsed * 2.8;
        this.skillshotRingMesh.scale.setScalar(0.92 + pulse * 0.22);
      }
    }

    // 11. Sync High-Contrast Metallic Silver Pinballs, Grounded Contact Shadows & Crisp Trails
    let trailIdx = 0;
    for (let i = 0; i < this.ballMeshes.length; i++) {
      const bm = this.ballMeshes[i];
      const sm = this.ballShadowMeshes[i];
      const ball = physics.balls[i];
      if (ball) {
        const inWallWarp = ball.onRamp !== null && ball.rampT >= 0.44 && ball.rampT <= 0.56;
        const underground = ball.inSubway !== null;
        bm.visible = !inWallWarp && !underground;
        const wx = to3DX(ball.x);
        const wy = BALL_R_3D + ball.z;
        const wz = to3DZ(ball.y);
        bm.position.set(wx, wy, wz);
        // Subtle glow pulse while held in a 2-second goal pocket
        const holdScale = ball.holdZone ? 1 + Math.sin(this.elapsed * 12) * 0.08 : 1;
        bm.scale.setScalar(holdScale);
        // Roll rotation for metallic specular glint
        bm.rotation.x += ball.vy * SCALE * dt * 2;
        bm.rotation.z -= ball.vx * SCALE * dt * 2;

        if (sm) {
          sm.visible = !inWallWarp && !underground;
          sm.position.set(wx, 0.024, wz);
          const heightShrink = Math.max(0.55, 1 - ball.z * 0.18);
          sm.scale.setScalar(heightShrink);
        }

        if (i === 0) {
          this.ballLight.position.set(wx, Math.max(0.65, wy + 0.65), wz);
        }

        // Update trail beads
        const stride = Math.max(1, Math.floor(ball.trail.length / 5));
        for (let k = 0; k < ball.trail.length && trailIdx < this.trailMeshes.length; k += stride) {
          const tp = ball.trail[k];
          const tm = this.trailMeshes[trailIdx++];
          tm.visible = !inWallWarp && !underground;
          tm.position.set(to3DX(tp.x), BALL_R_3D * 0.7 + tp.z, to3DZ(tp.y));
          const frac = (k + 1) / ball.trail.length;
          tm.scale.setScalar(0.32 + frac * 0.58);
          (tm.material as THREE.MeshBasicMaterial).opacity = frac * (crimsonSwarmActive ? 0.56 : 0.34);
          (tm.material as THREE.MeshBasicMaterial).color.setHex(
            crimsonSwarmActive ? 0xff1e2d : multiballActive ? 0xffe047 : 0xe4eef8,
          );
        }
      } else {
        bm.visible = false;
        if (sm) sm.visible = false;
      }
    }
    for (let i = trailIdx; i < this.trailMeshes.length; i++) {
      this.trailMeshes[i].visible = false;
    }

    // 12. Update Pooled 3D Sparks (zero allocation / zero disposal)
    for (let i = 0; i < this.sparks.length; i++) {
      const sp = this.sparks[i];
      if (!sp.active) continue;
      sp.life -= dt;
      if (sp.life <= 0) {
        sp.active = false;
        sp.mesh.visible = false;
      } else {
        sp.vy -= 9.5 * dt;
        sp.mesh.position.x += sp.vx * dt;
        sp.mesh.position.y = Math.max(0.05, sp.mesh.position.y + sp.vy * dt);
        sp.mesh.position.z += sp.vz * dt;
        const alpha = sp.life / sp.maxLife;
        sp.mat.opacity = alpha;
        sp.mesh.scale.setScalar(Math.max(0.2, alpha));
      }
    }

    // 12b. Update Pooled Playfield Shockwave Rings (zero allocation / zero disposal)
    for (let i = 0; i < this.shockRings.length; i++) {
      const sr = this.shockRings[i];
      if (!sr.active) continue;
      sr.life -= dt;
      if (sr.life <= 0) {
        sr.active = false;
        sr.mesh.visible = false;
      } else {
        const prog = 1 - sr.life / Math.max(0.01, sr.maxLife);
        const eased = 1 - Math.pow(1 - prog, 2.2);
        const s = 0.65 + eased * sr.maxScale;
        sr.mesh.scale.set(s, s, 1);
        sr.mat.opacity = Math.max(0, (1 - prog) * 0.85);
      }
    }

    // 12c. Brief Crimson-Gold 3D Playfield Light & Bloom Pulse on Rally Hit / Rally Trigger (subtle)
    if (this.rallyFlashTimer > 0) {
      this.rallyFlashTimer = Math.max(0, this.rallyFlashTimer - dt);
      const frac = this.rallyFlashTimer / Math.max(0.05, this.rallyFlashDuration);
      this.bloomPass.strength = Math.max(this.bloomPass.strength, 0.05 + frac * 0.09);
      if (this.storyFeatureLight) {
        this.storyFeatureLight.color.setHex(frac > 0.55 ? 0xffd24c : 0xff2238);
        this.storyFeatureLight.intensity = Math.max(this.storyFeatureLight.intensity, 1.1 + frac * 2.2);
      }
    }

    // 12d. 3D Fireworks Volleys + Celebratory Gold/Crimson/Cyan Lighting Sweeps & Backglass Light Show
    if (wizardModeActive) {
      this.wizardFireworkCooldown -= dt;
      if (this.wizardFireworkCooldown <= 0) {
        this.wizardFireworkCooldown = 1.65 + Math.random() * 0.9;
        const wx = (Math.random() - 0.5) * 6.8;
        const wy = 3.0 + Math.random() * 1.4;
        const wz = -7.2 + Math.random() * 5.2;
        this.spawnFireworkBurst(wx, wy, wz, [0xffd24c, 0xff2438, 0x3ef2a8, 0xfff6cc], 30, 4.9);
      }
    } else {
      this.wizardFireworkCooldown = 0;
    }

    if (this.pendingFireworks.length > 0) {
      for (let i = this.pendingFireworks.length - 1; i >= 0; i--) {
        const pf = this.pendingFireworks[i];
        pf.delay -= dt;
        if (pf.delay <= 0) {
          this.spawnFireworkBurst(pf.wx, pf.wy, pf.wz, pf.colors, pf.count, pf.spread);
          this.pendingFireworks.splice(i, 1);
        }
      }
    }

    for (let i = 0; i < this.fireworkParticles.length; i++) {
      const fp = this.fireworkParticles[i];
      if (!fp.active) continue;
      fp.life -= dt;
      if (fp.life <= 0) {
        fp.active = false;
        fp.mesh.visible = false;
      } else {
        const drag = Math.pow(0.96, dt * 60);
        fp.vx *= drag;
        fp.vz *= drag;
        fp.vy = fp.vy * drag - 4.8 * dt;
        fp.mesh.position.x += fp.vx * dt;
        fp.mesh.position.y = Math.max(0.08, fp.mesh.position.y + fp.vy * dt);
        fp.mesh.position.z += fp.vz * dt;
        fp.mesh.rotation.x += 5.5 * dt;
        fp.mesh.rotation.y += 6.2 * dt;
        const frac = fp.life / Math.max(0.01, fp.maxLife);
        const twinkle = 0.65 + 0.35 * Math.sin(this.elapsed * 26 + fp.twinklePhase);
        fp.mat.opacity = Math.min(1, frac * 1.35) * twinkle;
        fp.mesh.scale.setScalar(fp.baseScale * Math.max(0.22, frac * (0.85 + twinkle * 0.35)));
      }
    }

    const celebrationActive = this.celebrationTimer > 0 || wizardModeActive;
    if (this.celebrationTimer > 0) {
      this.celebrationTimer = Math.max(0, this.celebrationTimer - dt);
    }

    if (celebrationActive) {
      this.celebrationLightWasActive = true;
      const cPalette = [0xffd24c, 0xff2438, 0x3ef2a8]; // Gold, Crimson, Cyan
      const env =
        this.celebrationTimer > 0
          ? Math.min(1, this.celebrationTimer / Math.min(0.85, Math.max(0.25, this.celebrationDuration)))
          : 0.72;
      const sweepSpeed = this.celebrationTier === 'wizard_win' || wizardModeActive ? 6.4 : 5.2;
      const t = this.elapsed * sweepSpeed;
      const idxA = Math.floor(this.elapsed * 4.5) % cPalette.length;
      const idxB = (idxA + 1) % cPalette.length;
      const idxC = (idxA + 2) % cPalette.length;

      // Sweeping criss-cross playfield lights in Gold / Crimson / Cyan
      this.primaryPointLight.position.set(Math.sin(t) * 4.6, 4.8 + Math.sin(t * 1.4) * 0.6, Math.cos(t * 0.85) * 5.2 - 1.2);
      this.primaryPointLight.color.setHex(cPalette[idxA]);
      this.primaryPointLight.intensity = 2.8 + env * 2.1;

      this.secondaryPointLight.position.set(-Math.sin(t * 1.1) * 4.6, 4.8 + Math.cos(t * 1.3) * 0.6, -Math.cos(t * 0.85) * 5.2 + 0.8);
      this.secondaryPointLight.color.setHex(cPalette[idxB]);
      this.secondaryPointLight.intensity = 2.9 + env * 2.1;

      if (this.storyFeatureLight) {
        const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 11.5);
        this.storyFeatureLight.color.setHex(cPalette[idxC]);
        this.storyFeatureLight.intensity = Math.max(this.storyFeatureLight.intensity, 1.1 + env * (1.2 + pulse * 1.0));
      }

      // Celebratory gold/crimson/cyan chase wave across cabinet neon tubes & trim
      this.redNeonTubeMats.forEach((mat, idx) => {
        const col = cPalette[(idx + Math.floor(this.elapsed * 7.5)) % cPalette.length];
        const wave = 0.5 + 0.5 * Math.sin(this.elapsed * 13.0 - idx * 0.9);
        mat.color.setHex(col);
        mat.emissive.setHex(col);
        mat.emissiveIntensity = 0.9 + env * (0.5 + wave * 0.65);
      });

      this.cabinetTrimMats.forEach((mat, idx) => {
        const col = cPalette[(idx + Math.floor(this.elapsed * 5.5)) % cPalette.length];
        mat.color.setHex(col);
        mat.emissive.setHex(col);
        mat.emissiveIntensity = 0.7 + env * 0.75;
      });

      this.upperArchLedMats.forEach((mat, idx) => {
        const col = cPalette[(idx + Math.floor(this.elapsed * 9.0)) % cPalette.length];
        const wave = 0.5 + 0.5 * Math.sin(this.elapsed * 14.0 - idx * 0.7);
        mat.color.setHex(col);
        mat.emissive.setHex(col);
        mat.emissiveIntensity = 0.85 + env * (0.5 + wave * 0.65);
      });

      // Pulsing Backglass Marquee light show!
      if (this.backboxMat) {
        const bbPulse = 0.5 + 0.5 * Math.sin(this.elapsed * 10.5);
        const tintHex = idxA === 0 ? 0xfff0c2 : idxA === 1 ? 0xffd4da : 0xc8ffec;
        this.backboxMat.emissive.setHex(tintHex);
        this.backboxMat.emissiveIntensity = 0.82 + env * (0.24 + bbPulse * 0.28);
      }

      this.bloomPass.strength = Math.max(this.bloomPass.strength, 0.08 + env * 0.08);
    } else if (this.celebrationLightWasActive) {
      // Smoothly restore lights, backglass, and cabinet trim to the active city's theme
      this.celebrationLightWasActive = false;
      const pCol = crimsonSwarmActive ? 0xff1e2d : this.currentCity.primaryColor;
      const sCol = crimsonSwarmActive ? 0xd90b1c : this.currentCity.secondaryColor;
      this.primaryPointLight.position.set(-4.2, 4.4, -3.5);
      this.primaryPointLight.color.setHex(pCol);
      this.primaryPointLight.intensity = crimsonSwarmActive ? 7.2 : 3.8;
      this.secondaryPointLight.position.set(4.2, 4.4, 3.2);
      this.secondaryPointLight.color.setHex(sCol);
      this.secondaryPointLight.intensity = crimsonSwarmActive ? 7.4 : 4.2;
      if (this.cabinetTrimMats[0]) {
        this.cabinetTrimMats[0].color.setHex(pCol);
        this.cabinetTrimMats[0].emissive.setHex(pCol);
        this.cabinetTrimMats[0].emissiveIntensity = crimsonSwarmActive ? 1.5 : 0.38;
      }
      if (this.cabinetTrimMats[1]) {
        this.cabinetTrimMats[1].color.setHex(sCol);
        this.cabinetTrimMats[1].emissive.setHex(sCol);
        this.cabinetTrimMats[1].emissiveIntensity = crimsonSwarmActive ? 1.5 : 0.38;
      }
      if (this.backboxMat) {
        this.backboxMat.emissive.setHex(0xfff6ea);
        this.backboxMat.emissiveIntensity = 0.78;
      }
      this.upperArchLedMats.forEach((mat) => {
        mat.color.setHex(0xf4c762);
        mat.emissive.setHex(0xe8a838);
      });
      this.skylineTowers.forEach((tw, idx) => {
        tw.mat.emissive.setHex(crimsonSwarmActive ? 0xff1e2d : idx % 2 === 0 ? this.currentCity.primaryColor : this.currentCity.secondaryColor);
      });
    }

    // 13. Subtle ambient animation for skyline towers, 3D city diorama & title camera drift
    for (const tw of this.skylineTowers) {
      if (celebrationActive) {
        const cPalette = [0xffd24c, 0xff2438, 0x3ef2a8];
        const col = cPalette[Math.floor(this.elapsed * 5 + tw.phase) % cPalette.length];
        tw.mat.emissive.setHex(col);
        tw.mat.emissiveIntensity = 0.55 + Math.sin(this.elapsed * 10 + tw.phase) * 0.35;
      } else {
        tw.mat.emissiveIntensity = 0.22 + Math.sin(this.elapsed * 1.4 + tw.phase) * 0.08;
      }
    }
    this.cityDiorama?.update(dt, redAlertActive);
    this.playfieldCityArt?.update(dt);

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const decay = this.shakeTime / Math.max(0.04, this.shakeDuration);
      const amp = this.shakeIntensity * (0.35 + 0.65 * decay);
      shakeX = (Math.random() - 0.5) * amp;
      shakeY = (Math.random() - 0.5) * amp;
      if (this.shakeTime <= 0) {
        this.shakeIntensity = 0;
      }
    } else if (isTitle) {
      shakeX = Math.sin(this.elapsed * 0.55) * 0.45;
      shakeY = Math.cos(this.elapsed * 0.4) * 0.18;
    }
    this.updateCameraPose(shakeX, shakeY, dt);

    if (this.xr?.active) {
      this.xr.update();
      this.xr.render();
      return;
    }
    this.composer.render();
  }

  // ------------------------------------------------------------------ VR (tables-src/xrkit)
  /** the WebXR kit, when the table runs in a headset */
  public xr: XRKit | null = null;
  public get tableRoot(): THREE.Group {
    return this.tableGroup;
  }
  /** playfield size and front edge, world units */
  public static readonly PLAYFIELD = { width: TABLE_W_3D, length: TABLE_H_3D, slope: 0.085 };

}
