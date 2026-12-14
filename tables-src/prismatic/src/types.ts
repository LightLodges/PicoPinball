export type ScreenState = 'title' | 'playing' | 'gameover';

export type PlayerCount = 1 | 2;

export type GameModeId =
  | 'prism_rush'
  | 'vault_heist'
  | 'crystal_cavern'
  | 'neon_overdrive'
  | 'cyber_grid'
  | 'prismatic_source';

export type ArtStyleFilterId =
  | 'original'
  | 'prism_chrome'
  | 'neon_visor'
  | 'cyber_holo'
  | 'solar_synth'
  | 'ultraviolet';

export interface ArtStyleFilter {
  id: ArtStyleFilterId;
  title: string;
  subtitle: string;
  cssFilter: string;
  tintHex: string;
  emissiveBoost: number;
  accentColor: string;
}

export interface GameModeDef {
  id: GameModeId;
  name: string;
  shortName: string;
  icon: string;
  ruleTag: string;
  artId: string;
  artStyleId: ArtStyleFilterId;
  primaryColor: string;
  secondaryColor: string;
  primaryHue: number;
  secondaryHue: number;
  voClip: string;
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface ArtAsset {
  id: string;
  title: string;
  subtitle: string;
  src: string;
  accentColor: string;
  beamHue: number;
  cityBonusLabel: string;
}

export interface UpgradeIdMap {
  ballSaver: number;      // 0..3: extends ball saver within 5-5.9s window
  portalMult: number;     // 0..3: boosts portal warp score & speed bonus
  bumperOverdrive: number;// 0..3: increases bumper score & force
  magnetSave: number;     // 0..3: center drain magnet saves per ball
  rampOverdrive: number;  // 0..3: boosts ramp score & reduces vault requirement
  cabinetArt: number;     // 0..3: unlocks modular backglass decals & front cabinet art + style bonus
  prismLighting: number;  // 0..3: upgrades cabinet/playfield prism lighting & target glow bonus
  wizardShortcut: number; // 0..2: high-cost shortcut to qualify Retro Wizard Mode faster
}

export type UpgradeKey = keyof UpgradeIdMap;

export type BackglassDecalId =
  | 'classic_chrome'
  | 'prism_starburst'
  | 'laser_horizon'
  | 'cosmic_eclipse';

export interface BackglassDecalDef {
  id: BackglassDecalId;
  title: string;
  subtitle: string;
  unlockTier: number; // 0 = default, 1..3 = unlocked via Tycoon upgrades
  accentColor: string;
  secondaryColor: string;
}

export type FrontCabinetArtId =
  | 'brushed_obsidian'
  | 'spectrum_chevron'
  | 'solar_prism'
  | 'nebula_chrome';

export interface FrontCabinetArtDef {
  id: FrontCabinetArtId;
  title: string;
  subtitle: string;
  unlockTier: number; // 0 = default, 1..3 = unlocked via Tycoon upgrades
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
}

export interface UpgradeDef {
  key: UpgradeKey;
  name: string;
  shortDesc: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  accent: string;
}

export interface VideoModePreset {
  id: string;
  title: string;
  tagline: string;
  promptTemplate: string;
  style: 'gears' | 'wireframe' | 'prism';
  accent: string;
}

export type WireframeArtId =
  | 'prism_lattice'
  | 'synth_horizon'
  | 'cyber_matrix'
  | 'celestial_aurora'
  | 'minimal_stealth';

export interface WireframeArtStyle {
  id: WireframeArtId;
  title: string;
  subtitle: string;
  gridColor: string;
  archColor: string;
  accentColor: string;
  gridOpacity: number;
  archOpacity: number;
  accentOpacity: number;
  prismScale: number;
  prismSpinMult: number;
  showFloatingPrisms: boolean;
  showArches: boolean;
  showFloorRays: boolean;
}

export interface ArtPackageManifest {
  packageVersion: string;
  title: string;
  license: string;
  attribution: {
    creator: string;
    plaqueLines: string[];
    finish: string;
  };
  backglass: ArtAsset;
  playfield: ArtAsset;
  cabinet: {
    finish: string;
    plaque: string;
    lightingTheme: string;
  };
  wireframe3D: {
    style: WireframeArtStyle;
    playfieldGridEnabled: boolean;
    elements: string[];
  };
}

export interface RemixConfig {
  backglassId: string;
  cityId: string;
  artStyleId: ArtStyleFilterId;
  wireframeArtId: WireframeArtId;
  backglassDecalId: BackglassDecalId;
  frontCabinetArtId: FrontCabinetArtId;
  videoPresetId: string;
  customPrompt: string;
  wireframeGrid: boolean;
  voiceoversEnabled: boolean;
  bgmEnabled: boolean;
  sfxEnabled: boolean;
  ambientVolume?: number;
  clearTableMode?: boolean;
}

export type FlipperPowerMode = 'STANDARD' | 'COMBO' | 'OVERDRIVE' | 'PRISMATIC';

export type MultiballMode = 'none' | 'portal_2' | 'trinity_3' | 'quad_4' | 'prismatic_source' | 'retro_wizard';

export type PhysicsModifierId = 'none' | 'turbo_flippers' | 'low_grav_prism' | 'hyper_gravity' | 'super_elastic';

export interface SideLanePostEntity {
  id: 'left_save_post' | 'right_save_post';
  side: 'left' | 'right';
  x: number;
  y: number;
  radius: number;
  active: boolean;
  hitFlash: number;
  retractAnim: number; // 1 = popped up, 0 = retracted
}

export type MissionId =
  | 'crystal_hurryup'
  | 'spectrum_frenzy'
  | 'ramp_rush'
  | 'guardian_awakening'
  | 'portal_expedition';

export interface ActiveMissionState {
  id: MissionId;
  title: string;
  objective: string;
  progress: number;
  target: number;
  timeLeft: number;
  maxTime: number;
  reward: number;
  color: string;
}

export interface BoardCollectionState {
  leftRamp: boolean;
  centerRamp: boolean;
  rightRamp: boolean;
  ballsBank: boolean;
  steelBank: boolean;
  evoLanes: boolean;
  sculptureBashed: boolean;
  crystalCavern: boolean;
  obsidianGrotto: boolean;
  portalWarped: boolean;
}

export interface CenterpieceEntity {
  x: number;
  y: number;
  radius: number;
  hits: number;
  hitFlash: number;
  awakened: boolean;
  mouthOpen: boolean;
  mouthOpenTimer: number;
  mouthOpenAnim: number; // 0 = closed, 1 = wide open
  mouthChompTimer: number;
  mouthShots: number;
  mouthChargeHits: number;
}

export interface SpinnerEntity {
  x: number;
  y: number;
  width: number;
  angle: number;
  angularVel: number;
  flash: number;
  totalSpins: number;
  tickAccum: number;
  hitCooldown: number;
}

export interface MeteorDebrisEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hue: number;
  spin: number;
  life: number;
  maxLife: number;
}

export interface MeteorStormState {
  active: boolean;
  timer: number;
  duration: number;
  cooldown: number;
  spawnTimer: number;
  stormCombo: number;
  debrisHits: number;
  debris: MeteorDebrisEntity[];
}

export interface PlayerProgress {
  score: number;
  credits: number;
  ball: number;
  multiplier: number;
  evoLit: [boolean, boolean, boolean];
  evoCompletions: number;
  ballsLit: [boolean, boolean, boolean, boolean, boolean];
  steelLit: [boolean, boolean, boolean, boolean, boolean];
  rampCombos: number;
  totalRampHits: number;
  vaultRampHits: number;
  vaultOpen: boolean;
  portalCharge: number; // 0..100
  portalsUsed: number;
  trapDoorsTriggered: number;
  magnetCharges: number;
  locksLit: number; // 0..3 locks toward 3-ball multiball (from Vault)
  multiballCount: number;
  prismaticCharge: number; // 0..100 toward Prismatic Source Mode
  cavesDiscovered: [boolean, boolean];
  cluesFound: boolean[];
  missionsCompleted: number;
  nextMissionIndex: number;
  boardCollected: BoardCollectionState;
  boardBonusAwarded: boolean;
  modesCompleted: GameModeId[];
  modeObjectiveCounts: Partial<Record<GameModeId, number>>;
  wizardQualifiedNotified: boolean;
  wizardModeCount: number;
  sideLaneSaves: number;
  maxBalls: number;
  extraBallsEarned: number;
  ebEvoDone: boolean;
  ebBallsDone: boolean;
  ebSteelDone: boolean;
  ebRampStreak: number;
  ebLit: boolean;
  ebWindowTimer: number;
  skillShotStreak: number;
  precisionSkillShots: number;
  totalSkillShots: number;
  prismVictoryLit: boolean;
  slingshotHits: number;
  slingshotTier: number;
  slingshotBonusBank: number;
}

export interface BallEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  inPlunger: boolean;
  hasBeenLaunched: boolean;
  laneReentryTimer: number;
  stuckTimer: number;
  pocketTimer: number;
  anchorX: number;
  anchorY: number;
  elevation: number; // 0 = playfield, 1 = elevated ramp
  activeRampId: string | null;
  rampT: number; // 0..1 progress along ramp spline
  rampSpeed: number;
  rampAwarded: boolean;
  rampCooldown: number;
  trappedDoorId: string | null;
  trapTimer: number;
  portalCooldown: number;
  magneticHoldCooldown: number;
  trail: { x: number; y: number; hue: number; elev: number }[];
}

export interface MagneticHoldEntity {
  id: string;
  name: string;
  shortLabel: string;
  x: number;
  y: number;
  radius: number;
  fieldRadius: number;
  capturedBallId: number | null;
  holdTimer: number;
  holdDuration: number;
  cooldown: number;
  chargePoints: number;
  chargeRatio: number; // 0..1
  captures: number;
  pulse: number;
  spin: number;
  hue: number;
}

export interface BouncerPostEntity {
  id: string;
  x: number;
  y: number;
  radius: number;
  kickSpeed: number;
  biasX: number;
  biasY: number;
  hue: number;
  hitFlash: number;
}

export interface FlipperEntity {
  side: 'left' | 'right';
  pivot: Vec2;
  length: number;
  baseRadius: number;
  tipRadius: number;
  restAngle: number;
  activeAngle: number;
  angle: number;
  prevAngle: number;
  angularVelocity: number;
  pressed: boolean;
}

export interface BumperEntity {
  id: string;
  x: number;
  y: number;
  radius: number;
  label: string;
  hue: number;
  hitFlash: number;
}

export interface TargetEntity {
  id: string;
  bank: 'BALLS' | 'STEEL';
  index: number;
  letter: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  nx: number;
  ny: number;
  isDrop: boolean;
  dropped: boolean;
  lit: boolean;
  hitFlash: number;
  hue: number;
}

export interface RolloverLane {
  id: string;
  index: number;
  letter: 'E' | 'V' | 'O';
  x: number;
  y: number;
  radius: number;
  lit: boolean;
  flash: number;
  cooldown: number;
}

export interface RampDef {
  id: string;
  name: string;
  hue: number;
  entry: Vec2;
  entryRadius: number;
  minEntryVy: number;
  points: Vec2[];
  exitVelocity: Vec2;
  flash: number;
  hits: number;
}

export interface TrapDoorEntity {
  id: string;
  name: string;
  x: number;
  y: number;
  radius: number;
  open: boolean;
  openTimer: number;
  flash: number;
  hue: number;
  ejectVel: Vec2;
}

export interface PortalEntity {
  id: 'alpha' | 'omega';
  label: string;
  x: number;
  y: number;
  radius: number;
  hue: number;
  spin: number;
  flash: number;
  exitAngle: number;
}

export interface SlingshotDef {
  id: string;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  cx: number;
  cy: number;
  kickNx: number;
  kickNy: number;
  flash: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface PrismaticPopTargetEntity {
  id: string;
  x: number;
  y: number;
  radius: number;
  hits: number;
  maxHits: number;
  active: boolean;
  popAnim: number; // 1 = popped up, 0 = retracted flush
  hitFlash: number;
  hue: number;
  respawnTimer: number;
}

export interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
  sciKind?: 'prism' | 'wave' | 'refract' | 'spectrum';
  sciFormula?: string;
}

export interface ScoreFeedEntry {
  id: number;
  label: string;
  points: number;
  color: string;
  age: number;
}

export interface ScienceOverlayEntry {
  id: number;
  kind: 'prism' | 'wave' | 'refract' | 'spectrum';
  title: string;
  formula: string;
  color: string;
  timer: number;
  maxTimer: number;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface VideoModeState {
  active: boolean;
  presetId: string;
  promptText: string;
  style: 'gears' | 'wireframe' | 'prism';
  timeLeft: number;
  duration: number;
  cursorX: number; // -1..1
  scoreEarned: number;
  nodes: { x: number; y: number; kind: 'prism' | 'glitch'; hue: number; caught: boolean }[];
  gearAngle: number;
  phase: number;
}

export interface CalloutBanner {
  title: string;
  subtitle: string;
  color: string;
  timer: number;
  maxTimer: number;
}

export interface TelemetryData {
  ballSpeedMph: number;
  peakSpeedMph: number;
  comboChain: number;
  comboTimer: number;
  tiltWarnings: number;
  tilted: boolean;
  ballSaverTimer: number;
  multiballBuildupTimer: number;
  lastEvent: string;
  flipperPowerMode: FlipperPowerMode;
  flipperPowerMult: number;
  multiballMode: MultiballMode;
  prismaticSourceActive: boolean;
  prismaticSourceTimer: number;
  wizardModeActive: boolean;
  wizardModeTimer: number;
  wizardModeReady: boolean;
  wizardProgress: number; // 0..6
  wizardJackpots: number;
  activeModeId: GameModeId;
  skillShotActive: boolean;
  skillShotLane: number;
  autoLaunchFlash: number;
  lockObjectiveText: string;
  activeMissionText: string;
  lastClueText: string;
  multiballMultiplier: number;
  physicsModifier: PhysicsModifierId;
  physicsModifierLabel: string;
  mouthOpen: boolean;
  extraBallStatusText: string;
  prismLightIntensity: number;
  prismVictoryLit: boolean;
  topperEventKind: 'none' | 'jackpot' | 'easter_egg';
  topperEventIntensity: number;
}

export interface LeaderboardEntry {
  id: string;
  initials: string;
  score: number;
  timestamp: number;
}

export interface SavedData {
  schemaVersion: number;
  highScore: number;
  lifetimeCredits: number;
  unlockedArtTier: number;
  upgrades: UpgradeIdMap;
  remix: RemixConfig;
  leaderboard: LeaderboardEntry[];
}

export interface GameStateSnapshot {
  screen: ScreenState;
  score: number;
  lives: number;
  player: {
    activePlayer: number;
    playerCount: PlayerCount;
    ballX: number;
    ballY: number;
    ballsInPlay: number;
    inPlunger: boolean;
    ballSaverTimer: number;
    multiballBuildupTimer: number;
    speedMph: number;
    multiplier: number;
    multiballMultiplier: number;
    physicsModifier: PhysicsModifierId;
    physicsModifierLabel: string;
    mouthOpen: boolean;
    mouthShots: number;
    extraBallsEarned: number;
    maxBalls: number;
    extraBallLit: boolean;
    extraBallStatusText: string;
    credits: number;
    comboChain: number;
    portalCharge: number;
    totalRampHits: number;
    vaultRampHits: number;
    vaultOpen: boolean;
    locksLit: number;
    multiballMode: MultiballMode;
    flipperPowerMode: FlipperPowerMode;
    flipperPowerMult: number;
    prismaticCharge: number;
    prismaticSourceActive: boolean;
    wizardModeActive: boolean;
    wizardModeReady: boolean;
    wizardProgress: number;
    wizardJackpots: number;
    prismLightIntensity: number;
    prismVictoryLit: boolean;
    topperEventKind: 'none' | 'jackpot' | 'easter_egg';
    popTargetsRemaining: number;
    sidePostsActive: [boolean, boolean];
    activeMode: GameModeId;
    skillShotActive: boolean;
    skillShotStreak: number;
    precisionSkillShots: number;
    secretsUnlocked: string[];
    spinnerSpins: number;
    meteorStormActive: boolean;
    stormCombo: number;
    evoLit: boolean[];
    ballsLit: boolean[];
    steelLit: boolean[];
    activeMission: string | null;
    cavesFound: number;
    cluesFound: number;
    boardCollectedCount: number;
    videoModeActive: boolean;
    cityId: string;
    backglassId: string;
    wireframeArtId: WireframeArtId;
    clearTableMode?: boolean;
    clearTableProgress?: number;
    cameraMode?: string;
    magneticHoldActive?: boolean;
    magneticHoldCaptures?: number;
  };
  highScore: number;
  upgrades: UpgradeIdMap;
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startNewGame(players?: PlayerCount): void;
  setGameMode(modeId: GameModeId): void;
  triggerMeteorStorm(): void;
  triggerVideoMode(): void;
  triggerMultiball(count?: 2 | 3 | 4): void;
  triggerPrismaticSource(): void;
  triggerWizardMode(): void;
  completeWizardVictory(): void;
  triggerTopperShow(kind: 'jackpot' | 'easter_egg'): void;
  hitPopTargetTest(idx?: number): void;
  openCreatureMouth(): void;
  lightExtraBallChallenge(): void;
  shootCreatureMouthTest(): void;
  triggerMagneticHoldTest?(): void;
  triggerGameOverTest?(): void;
  cycleCity(): void;
  cycleBackglass(): void;
  cycleWireframeArt(): void;
  toggleClearTableMode(): void;
  cycleCameraView(): void;
  getArtPackage(): ArtPackageManifest;
  getUnlockedSecrets(): string[];
}

declare global {
  interface Window {
    game?: GameHandle;
    pillowfort?: {
      storage?: {
        get<T = unknown>(key: string, defaultValue?: T): Promise<T | null>;
        set<T>(key: string, value: T): Promise<T>;
        delete(key: string): Promise<void>;
        clear(): Promise<void>;
        keys(): Promise<string[]>;
        onAutoSave(
          callback: (reason: string) => Record<string, unknown> | unknown | void | Promise<Record<string, unknown> | unknown | void>,
          options?: { intervalMs?: number; key?: string }
        ): () => void;
      };
      gamepad?: {
        setControls?: (config: unknown) => void;
      };
    };
  }
}
