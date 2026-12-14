import { AnnouncerTone, BonusFanfareTier, PrismAudioEngine, VoiceClipKey } from './audio';
import {
  BALL_RADIUS,
  DEFAULT_UPGRADES,
  GAME_MODES,
  MAX_BALLS_PER_GAME,
  PLUNGER_LEFT_WALL,
  PLUNGER_X,
  TABLE_H,
  TABLE_W,
  getArtById,
  getGameModeById,
} from './config';
import {
  ActiveMissionState,
  BallEntity,
  BoardCollectionState,
  BouncerPostEntity,
  BumperEntity,
  CalloutBanner,
  CenterpieceEntity,
  FlipperEntity,
  FloatingPopup,
  GameModeId,
  MagneticHoldEntity,
  MeteorStormState,
  MissionId,
  MultiballMode,
  Particle,
  PhysicsModifierId,
  PlayerCount,
  PlayerProgress,
  PortalEntity,
  PrismaticPopTargetEntity,
  RampDef,
  RemixConfig,
  RolloverLane,
  ScienceOverlayEntry,
  ScoreFeedEntry,
  ScreenState,
  Shockwave,
  SideLanePostEntity,
  SlingshotDef,
  SpinnerEntity,
  TargetEntity,
  TelemetryData,
  TrapDoorEntity,
  UpgradeIdMap,
  Vec2,
  VideoModeState,
} from './types';
import { createInitialVideoMode, startVideoMode, updateVideoMode } from './videoMode';
import { EasterEggDefinition, EasterEggRegistry, EasterEggTriggerKind } from './secrets';

export const VAULT_RAMPS_REQUIRED = 8;
export const MULTIBALL_BUILDUP_SEC = 2.0;
export const BALL_SAVE_DURATION_SEC = 5.0;
export const SKILL_SHOT_SWEET_MIN = 0.62;
export const SKILL_SHOT_SWEET_MAX = 0.78;
export const SKILL_SHOT_WINDOW_SEC = 3.6;
export const MODE_OBJECTIVES_REQUIRED = 3;
export const WIZARD_REQ_MODES = 6;
export const WIZARD_REQ_RAMPS = 18;
export const WIZARD_REQ_PORTALS = 3;
export const WIZARD_REQ_MULTIBALLS = 2;
export const WIZARD_REQ_MISSIONS = 2;

const SECRET_CLUE_LINES = [
  'CLUE 1/4: THE CRYSTAL TREE REMEMBERS THE FIRST BEAM',
  'CLUE 2/4: EIGHT RAMPS SHATTER THE OBSIDIAN VAULT SEAL',
  'CLUE 3/4: BENEATH THE MIRROR LIES THE HIDDEN GROTTO',
  'CLUE 4/4: ALL SPECTRUMS CONVERGE AT THE PRISMATIC SOURCE',
];

const SECRET_CLUE_VO = [
  'First clue uncovered. The crystal tree remembers the first beam of light.',
  'Second clue revealed. Eight ramp shots shatter the obsidian vault seal.',
  'Third clue discovered. Beneath the mirror lies the hidden grotto.',
  'Final clue unlocked! All spectrums converge at the Prismatic Source!',
];

const MISSION_CATALOG: {
  id: MissionId;
  title: string;
  objective: string;
  target: number;
  maxTime: number;
  reward: number;
  color: string;
  introVo: string;
  voClip: VoiceClipKey;
}[] = [
  {
    id: 'crystal_hurryup',
    title: 'CRYSTAL CANYON HURRY-UP',
    objective: 'STRIKE CENTER SCULPTURE OR CENTER RAMP!',
    target: 1,
    maxTime: 16,
    reward: 24000,
    color: '#00e5ff',
    introVo: 'Crystal Canyon hurry-up! Hit the crystal centerpiece or center ramp before time runs out!',
    voClip: 'mission_crystal_hurryup',
  },
  {
    id: 'spectrum_frenzy',
    title: 'SPECTRUM FRENZY',
    objective: 'HIT 12 SWITCHES, BUMPERS OR TARGETS!',
    target: 12,
    maxTime: 18,
    reward: 22000,
    color: '#ff2e93',
    introVo: 'Spectrum Frenzy engaged! Every bumper, target, and lane lights up for bonus points!',
    voClip: 'mission_spectrum_frenzy',
  },
  {
    id: 'ramp_rush',
    title: 'QUAD RAMP RUSH',
    objective: 'CONQUER 4 RAMP SHOTS BEFORE TIMER EXPIRES!',
    target: 4,
    maxTime: 20,
    reward: 28000,
    color: '#ffd400',
    introVo: 'Ramp Rush is on! Nail four ramps before the timer runs out to claim the summit jackpot!',
    voClip: 'mission_ramp_rush',
  },
  {
    id: 'guardian_awakening',
    title: 'GUARDIAN AWAKENING',
    objective: 'BASH THE CRYSTAL TREE SCULPTURE 4 TIMES!',
    target: 4,
    maxTime: 22,
    reward: 30000,
    color: '#39ff14',
    introVo: 'Awaken the crystal guardian! Strike the centerpiece four times!',
    voClip: 'mission_guardian',
  },
  {
    id: 'portal_expedition',
    title: 'PORTAL EXPEDITION',
    objective: 'WARP THROUGH ALPHA OR OMEGA PORTAL!',
    target: 1,
    maxTime: 20,
    reward: 26000,
    color: '#a855f7',
    introVo: 'Portal Expedition underway! Charge the rift and warp through Alpha or Omega!',
    voClip: 'mission_portal',
  },
];

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export interface RailImpactPulse {
  x: number;
  y: number;
  side: 'left' | 'right' | 'top';
  intensity: number;
  life: number;
  maxLife: number;
}

interface WallSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  restitution: number;
  oneWay?: boolean; // blocks ball only when moving left->right into plunger
  railSide?: 'left' | 'right' | 'top';
  isMitreCorner?: boolean;
}

interface PendingBallLaunch {
  delay: number;
  fromPortal?: boolean;
}

function createEmptyBoardCollection(): BoardCollectionState {
  return {
    leftRamp: false,
    centerRamp: false,
    rightRamp: false,
    ballsBank: false,
    steelBank: false,
    evoLanes: false,
    sculptureBashed: false,
    crystalCavern: false,
    obsidianGrotto: false,
    portalWarped: false,
  };
}

export function countBoardCollected(bc: BoardCollectionState): number {
  return Object.values(bc).filter(Boolean).length;
}

function createEmptyPlayer(upgrades: UpgradeIdMap): PlayerProgress {
  return {
    score: 0,
    credits: 0,
    ball: 1,
    multiplier: 1,
    evoLit: [false, false, false],
    evoCompletions: 0,
    ballsLit: [false, false, false, false, false],
    steelLit: [false, false, false, false, false],
    rampCombos: 0,
    totalRampHits: 0,
    vaultRampHits: 0,
    vaultOpen: false,
    portalCharge: 55,
    portalsUsed: 0,
    trapDoorsTriggered: 0,
    magnetCharges: upgrades.magnetSave,
    locksLit: 0,
    multiballCount: 0,
    prismaticCharge: 0,
    cavesDiscovered: [false, false],
    cluesFound: [false, false, false, false],
    missionsCompleted: 0,
    nextMissionIndex: 0,
    boardCollected: createEmptyBoardCollection(),
    boardBonusAwarded: false,
    modesCompleted: [],
    modeObjectiveCounts: {},
    wizardQualifiedNotified: false,
    wizardModeCount: 0,
    sideLaneSaves: 0,
    maxBalls: MAX_BALLS_PER_GAME,
    extraBallsEarned: 0,
    ebEvoDone: false,
    ebBallsDone: false,
    ebSteelDone: false,
    ebRampStreak: 0,
    ebLit: false,
    ebWindowTimer: 0,
    skillShotStreak: 0,
    precisionSkillShots: 0,
    totalSkillShots: 0,
    prismVictoryLit: false,
    slingshotHits: 0,
    slingshotTier: 0,
    slingshotBonusBank: 0,
  };
}

export class PinballTableEngine {
  public screen: ScreenState = 'title';
  public playerCount: PlayerCount = 1;
  public activePlayerIndex = 0;
  public players: [PlayerProgress, PlayerProgress];
  public highScore = 0;
  public lifetimeCredits = 0;
  private creditScoreCarry = 0;
  public upgrades: UpgradeIdMap;
  public remix: RemixConfig;

  public balls: BallEntity[] = [];
  public flippers: [FlipperEntity, FlipperEntity];
  public bumpers: BumperEntity[] = [];
  public centerpiece: CenterpieceEntity = {
    x: 246,
    y: 268,
    radius: 23,
    hits: 0,
    hitFlash: 0,
    awakened: false,
    mouthOpen: false,
    mouthOpenTimer: 0,
    mouthOpenAnim: 0,
    mouthChompTimer: 0,
    mouthShots: 0,
    mouthChargeHits: 0,
  };
  public spinner: SpinnerEntity = {
    x: 92,
    y: 345,
    width: 34,
    angle: 0,
    angularVel: 0,
    flash: 0,
    totalSpins: 0,
    tickAccum: 0,
    hitCooldown: 0,
  };
  public rightSpinner: SpinnerEntity = {
    x: 416,
    y: 342,
    width: 34,
    angle: 0,
    angularVel: 0,
    flash: 0,
    totalSpins: 0,
    tickAccum: 0,
    hitCooldown: 0,
  };
  public shotMultiplier = 1;
  public shotMultTimer = 0;
  public lastRampId: string | null = null;
  public rampComboTimer = 0;
  public rampsHitInCombo = new Set<string>();
  public lastSpinnerSide: 'left' | 'right' | null = null;
  public twinSpinnerTimer = 0;
  public targets: TargetEntity[] = [];
  public rollovers: RolloverLane[] = [];
  public ramps: RampDef[] = [];
  public trapDoors: TrapDoorEntity[] = [];
  public portals: [PortalEntity, PortalEntity];
  public slingshots: SlingshotDef[] = [];
  public sideLanePosts: [SideLanePostEntity, SideLanePostEntity] = [
    {
      id: 'left_save_post',
      side: 'left',
      x: 38,
      y: 722,
      radius: 12,
      active: true,
      hitFlash: 0,
      retractAnim: 1,
    },
    {
      id: 'right_save_post',
      side: 'right',
      x: 463,
      y: 722,
      radius: 12,
      active: true,
      hitFlash: 0,
      retractAnim: 1,
    },
  ];
  public walls: WallSegment[] = [];
  public bouncerPosts: BouncerPostEntity[] = [];
  public popTargets: PrismaticPopTargetEntity[] = [];
  public popTargetMomentum = 0;
  private popTargetRespawnTimer = 0;

  public activeModeId: GameModeId = 'prism_rush';
  public skillShotTimer = 0;
  public lastLaunchPrecision = false;
  public plungerOscDir = 1;
  private plungerFlipperCode = '';
  public easterEggs = new EasterEggRegistry();
  public multiballBonusMult = 0;
  public activePhysicsModifier: PhysicsModifierId = 'none';
  public physicsModifierTimer = 0;
  public meteorStorm: MeteorStormState = {
    active: false,
    timer: 0,
    duration: 18,
    cooldown: 55,
    spawnTimer: 0,
    stormCombo: 0,
    debrisHits: 0,
    debris: [],
  };
  public activeMission: ActiveMissionState | null = null;
  public plungerPull = 0; // 0..1
  public plungerCharging = false;

  public particles: Particle[] = [];
  public popups: FloatingPopup[] = [];
  public scoreFeed: ScoreFeedEntry[] = [];
  public activeScienceOverlay: ScienceOverlayEntry | null = null;
  private nextScoreFeedId = 1;
  private nextScienceId = 1;
  public shockwaves: Shockwave[] = [];
  public videoMode: VideoModeState = createInitialVideoMode();
  public callout: CalloutBanner | null = null;
  public telemetry: TelemetryData = {
    ballSpeedMph: 0,
    peakSpeedMph: 0,
    comboChain: 0,
    comboTimer: 0,
    tiltWarnings: 0,
    tilted: false,
    ballSaverTimer: 0,
    multiballBuildupTimer: 0,
    lastEvent: 'READY',
    flipperPowerMode: 'STANDARD',
    flipperPowerMult: 1.0,
    multiballMode: 'none',
    prismaticSourceActive: false,
    prismaticSourceTimer: 0,
    wizardModeActive: false,
    wizardModeTimer: 0,
    wizardModeReady: false,
    wizardProgress: 0,
    wizardJackpots: 0,
    activeModeId: 'prism_rush',
    skillShotActive: false,
    skillShotLane: 1,
    autoLaunchFlash: 0,
    lockObjectiveText: 'RAMPS 0/3 → VAULT',
    activeMissionText: 'CAVES → MISSIONS',
    lastClueText: '0/4 CLUES',
    multiballMultiplier: 1,
    physicsModifier: 'none',
    physicsModifierLabel: 'STANDARD',
    mouthOpen: false,
    extraBallStatusText: 'EB: 0/3 BANKS',
    prismLightIntensity: 0,
    prismVictoryLit: false,
    topperEventKind: 'none',
    topperEventIntensity: 0,
  };

  public magneticHold: MagneticHoldEntity = {
    id: 'lorentz_flux_trap',
    name: 'LORENTZ FLUX TRAP',
    shortLabel: 'FLUX TRAP',
    x: 392,
    y: 188,
    radius: 22,
    fieldRadius: 42,
    capturedBallId: null,
    holdTimer: 0,
    holdDuration: 0.95,
    cooldown: 0,
    chargePoints: 0,
    chargeRatio: 0,
    captures: 0,
    pulse: 0,
    spin: 0,
    hue: 188,
  };

  public shakeX = 0;
  public shakeY = 0;
  public shakeRoll = 0;
  public shakeTimer = 0;
  private shakeDuration = 0.2;
  private shakeIntensity = 0;
  private shakeDirX = 0;
  private shakeDirY = 0;
  public rumbleIntensity = 0;
  private rumbleTimer = 0;
  public cabinetRecoilZ = 0;
  private lastHapticAt = 0;
  public time = 0;
  public prismPulse = 0;
  public prismStartBurstElapsed = -1;
  public topperEventKind: 'none' | 'jackpot' | 'easter_egg' = 'none';
  public topperEventTimer = 0;
  public topperEventDuration = 0;
  public magnetFlash = 0;
  public lockFlash = 0;
  public railImpacts: RailImpactPulse[] = [];
  public railFlashLeft = 0;
  public railFlashRight = 0;
  public bonusFlash = 0;
  public bonusFlashHue = 192;

  private audio: PrismAudioEngine;
  private onProgressPersist: () => void;
  public onModeChanged: (() => void) | null = null;
  public unlockedArtTier = 0;
  private ballSaveStartedForBall = false;
  private nextBallId = 1;
  private nextMeteorId = 1;
  private pendingBallLaunches: PendingBallLaunch[] = [];
  public ballEndPauseTimer = 0;
  public gameOverDelayTimer = 0;
  private pendingBallEndSlingPayout = 0;
  public clearTableProgress = 0; // 0 = full artwork/HUD, 1 = pure structural wireframe + mechanics only

  constructor(
    audio: PrismAudioEngine,
    upgrades: UpgradeIdMap,
    remix: RemixConfig,
    highScore: number,
    lifetimeCredits: number,
    onProgressPersist: () => void
  ) {
    this.audio = audio;
    this.upgrades = { ...upgrades };
    this.remix = { ...remix };
    this.highScore = highScore;
    this.lifetimeCredits = lifetimeCredits;
    this.onProgressPersist = onProgressPersist;

    this.players = [createEmptyPlayer(this.upgrades), createEmptyPlayer(this.upgrades)];

    this.flippers = [
      {
        side: 'left',
        pivot: { x: 146, y: 792 },
        length: 76,
        baseRadius: 11,
        tipRadius: 6.5,
        restAngle: 0.44,
        activeAngle: -0.52,
        angle: 0.44,
        prevAngle: 0.44,
        angularVelocity: 0,
        pressed: false,
      },
      {
        side: 'right',
        pivot: { x: 354, y: 792 },
        length: 76,
        baseRadius: 11,
        tipRadius: 6.5,
        restAngle: Math.PI - 0.44,
        activeAngle: Math.PI + 0.52,
        angle: Math.PI - 0.44,
        prevAngle: Math.PI - 0.44,
        angularVelocity: 0,
        pressed: false,
      },
    ];

    this.portals = [
      {
        id: 'alpha',
        label: 'ALPHA',
        x: 112,
        y: 190,
        radius: 21,
        hue: 192,
        spin: 0,
        flash: 0,
        exitAngle: 0.45,
      },
      {
        id: 'omega',
        label: 'OMEGA',
        x: 392,
        y: 358,
        radius: 21,
        hue: 325,
        spin: 0,
        flash: 0,
        exitAngle: Math.PI - 0.55,
      },
    ];

    this.balls = [this.createPlungerBall()];
    this.buildTableGeometry();
    this.setupAttractBall();
  }

  public getEffectiveArtTier(): number {
    const totalUpgrades =
      (this.upgrades.ballSaver || 0) +
      (this.upgrades.portalMult || 0) +
      (this.upgrades.bumperOverdrive || 0) +
      (this.upgrades.magnetSave || 0) +
      (this.upgrades.rampOverdrive || 0) +
      (this.upgrades.cabinetArt || 0) +
      (this.upgrades.prismLighting || 0) +
      (this.upgrades.wizardShortcut || 0);
    return Math.min(3, Math.max(this.unlockedArtTier, this.upgrades.cabinetArt || 0, Math.floor(totalUpgrades / 2)));
  }

  public getVaultRampsRequired(): number {
    const base = this.activeModeId === 'vault_heist' ? 6 : VAULT_RAMPS_REQUIRED;
    // Escalate ramp requirement for each successive lock (Lock 1: 8, Lock 2: 9, Lock 3: 10), reduced by Ramp Overdrive
    const lockStep = this.players && this.activePlayer ? Math.min(2, this.activePlayer.locksLit) : 0;
    const rampReduction = this.upgrades ? (this.upgrades.rampOverdrive || 0) : 0;
    return Math.max(3, base + lockStep - rampReduction);
  }

  public get ball(): BallEntity {
    if (this.balls.length === 0) {
      if (this.ballEndPauseTimer > 0 || this.gameOverDelayTimer > 0 || this.screen === 'gameover') {
        const dummy = this.createPlungerBall();
        dummy.inPlunger = false;
        dummy.y = TABLE_H + 80;
        return dummy;
      }
      this.balls.push(this.createPlungerBall());
    }
    return this.balls[0];
  }

  public get activePlayer(): PlayerProgress {
    return this.players[this.activePlayerIndex];
  }

  private createPlungerBall(): BallEntity {
    return {
      id: this.nextBallId++,
      x: PLUNGER_X,
      y: 826,
      vx: 0,
      vy: 0,
      radius: BALL_RADIUS,
      inPlunger: true,
      hasBeenLaunched: false,
      laneReentryTimer: 0,
      stuckTimer: 0,
      pocketTimer: 0,
      anchorX: PLUNGER_X,
      anchorY: 826,
      elevation: 0,
      activeRampId: null,
      rampT: 0,
      rampSpeed: 0,
      rampAwarded: false,
      rampCooldown: 0,
      trappedDoorId: null,
      trapTimer: 0,
      portalCooldown: 0,
      magneticHoldCooldown: 0,
      trail: [],
    };
  }

  public resetMagneticHold(): void {
    this.magneticHold.capturedBallId = null;
    this.magneticHold.holdTimer = 0;
    this.magneticHold.cooldown = 0;
    this.magneticHold.chargePoints = 0;
    this.magneticHold.chargeRatio = 0;
    this.magneticHold.pulse = 0;
  }

  public triggerHaptics(pattern: number | number[], strongMag = 0.45, weakMag = 0.25): void {
    if (this.screen !== 'playing') return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastHapticAt < 28) return;
    this.lastHapticAt = now;

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // Ignore unsupported or blocked vibration calls
    }

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
        const pads = navigator.getGamepads();
        const dur = Array.isArray(pattern) ? Math.min(260, pattern.reduce((a, b) => a + b, 0)) : Math.min(220, pattern);
        for (const pad of pads) {
          const act = (pad as unknown as {
            vibrationActuator?: {
              playEffect?: (type: string, params: Record<string, number>) => Promise<unknown>;
            };
          } | null)?.vibrationActuator;
          if (act?.playEffect) {
            act.playEffect('dual-rumble', {
              startDelay: 0,
              duration: Math.max(20, dur),
              weakMagnitude: Math.max(0, Math.min(1, weakMag)),
              strongMagnitude: Math.max(0, Math.min(1, strongMag)),
            }).catch(() => {});
          }
        }
      }
    } catch {
      // Ignore gamepad haptics errors
    }
  }

  public triggerImpactFeel(opts: {
    shake?: number;
    duration?: number;
    rumble?: number;
    rumbleDur?: number;
    dirX?: number;
    dirY?: number;
    recoilZ?: number;
    vibrate?: number | number[];
    strongMag?: number;
    weakMag?: number;
  }): void {
    if (this.screen !== 'playing') return;
    const shake = opts.shake ?? 0;
    if (shake > 0) {
      const dur = opts.duration ?? 0.16;
      this.shakeIntensity = Math.min(11, Math.max(this.shakeIntensity, shake));
      this.shakeDuration = Math.max(this.shakeDuration, dur);
      this.shakeTimer = Math.max(this.shakeTimer, dur);
      this.shakeDirX = opts.dirX ?? (Math.random() - 0.5) * 2;
      this.shakeDirY = opts.dirY ?? -0.8;
    }
    if ((opts.rumble ?? 0) > 0) {
      this.rumbleIntensity = Math.min(1, Math.max(this.rumbleIntensity, opts.rumble ?? 0));
      this.rumbleTimer = Math.max(this.rumbleTimer, opts.rumbleDur ?? 0.28);
    }
    if ((opts.recoilZ ?? 0) !== 0) {
      this.cabinetRecoilZ = Math.max(-0.22, Math.min(0.22, this.cabinetRecoilZ + (opts.recoilZ ?? 0)));
    }
    if (opts.vibrate !== undefined) {
      this.triggerHaptics(opts.vibrate, opts.strongMag ?? 0.45, opts.weakMag ?? 0.28);
    }
  }

  public triggerMagneticHoldTest(): void {
    if (this.screen !== 'playing') {
      this.startNewGame();
    }
    const b = this.ball;
    b.inPlunger = false;
    b.hasBeenLaunched = true;
    b.activeRampId = null;
    b.trappedDoorId = null;
    b.elevation = 0;
    b.magneticHoldCooldown = 0;
    this.magneticHold.cooldown = 0;
    this.magneticHold.capturedBallId = null;
    b.x = this.magneticHold.x;
    b.y = this.magneticHold.y;
    b.vx = 0;
    b.vy = -80;
    this.step(1 / 60);
  }

  private setupAttractBall(): void {
    this.balls = [
      {
        id: this.nextBallId++,
        x: 245,
        y: 260,
        vx: 260,
        vy: -320,
        radius: BALL_RADIUS,
        inPlunger: false,
        hasBeenLaunched: true,
        laneReentryTimer: 0,
        stuckTimer: 0,
        pocketTimer: 0,
        anchorX: 245,
        anchorY: 260,
        elevation: 0,
        activeRampId: null,
        rampT: 0,
        rampSpeed: 0,
        rampAwarded: false,
        rampCooldown: 0,
        trappedDoorId: null,
        trapTimer: 0,
        portalCooldown: 0,
        magneticHoldCooldown: 0,
        trail: [],
      },
    ];
  }

  private buildTableGeometry(): void {
    this.walls = [];

    // Outer top arch from left (18, 165) over top (274, 17) to right plunger outer wall (530, 165)
    // High segment density + low normal restitution lets plunged balls glide smoothly along the arch rail into E-V-O lanes
    const archSteps = 44;
    const cx = 274;
    const cy = 165;
    const rx = 256;
    const ry = 148;
    let prevX = cx - rx;
    let prevY = cy;
    for (let i = 1; i <= archSteps; i++) {
      const a = Math.PI + (i / archSteps) * Math.PI;
      const nx = cx + Math.cos(a) * rx;
      const ny = cy + Math.sin(a) * ry;
      const isCorner = i <= 6 || i >= archSteps - 5;
      const side: 'left' | 'right' | 'top' = i <= 11 ? 'left' : i >= archSteps - 10 ? 'right' : 'top';
      this.walls.push({
        x1: prevX,
        y1: prevY,
        x2: nx,
        y2: ny,
        restitution: 0.28,
        railSide: side,
        isMitreCorner: isCorner,
      });
      prevX = nx;
      prevY = ny;
    }

    // Left outer mitred chrome rail
    this.walls.push({ x1: 18, y1: 165, x2: 18, y2: 755, restitution: 0.74, railSide: 'left' });
    // Right outer plunger chrome rail
    this.walls.push({ x1: 530, y1: 165, x2: 530, y2: 865, restitution: 0.65, railSide: 'right' });
    // Plunger floor
    this.walls.push({ x1: PLUNGER_LEFT_WALL, y1: 865, x2: 530, y2: 865, restitution: 0.4 });
    // Plunger inner chrome divider (from y=195 down to y=865)
    this.walls.push({ x1: PLUNGER_LEFT_WALL, y1: 195, x2: PLUNGER_LEFT_WALL, y2: 755, restitution: 0.76, railSide: 'right' });
    this.walls.push({ x1: PLUNGER_LEFT_WALL, y1: 755, x2: PLUNGER_LEFT_WALL, y2: 865, restitution: 0.56, railSide: 'right' });
    // One-way gate at top of plunger lane
    this.walls.push({ x1: PLUNGER_LEFT_WALL, y1: 120, x2: PLUNGER_LEFT_WALL, y2: 195, restitution: 0.68, oneWay: true, railSide: 'right' });

    // Left outlane & inlane guide rails (mitred angled chrome guides)
    this.walls.push({ x1: 18, y1: 755, x2: 142, y2: 855, restitution: 0.48, railSide: 'left', isMitreCorner: true });
    this.walls.push({ x1: 58, y1: 625, x2: 58, y2: 732, restitution: 0.7, railSide: 'left' });
    this.walls.push({ x1: 58, y1: 732, x2: 146, y2: 781, restitution: 0.58, railSide: 'left', isMitreCorner: true });

    // Right outlane & inlane guide rails (mitred angled chrome guides)
    this.walls.push({ x1: PLUNGER_LEFT_WALL, y1: 755, x2: 358, y2: 855, restitution: 0.48, railSide: 'right', isMitreCorner: true });
    this.walls.push({ x1: 442, y1: 625, x2: 442, y2: 732, restitution: 0.7, railSide: 'right' });
    this.walls.push({ x1: 442, y1: 732, x2: 354, y2: 781, restitution: 0.58, railSide: 'right', isMitreCorner: true });

    // Top E-V-O lane dividers
    const laneXs = [150, 212, 274, 336];
    for (const lx of laneXs) {
      this.walls.push({ x1: lx, y1: 92, x2: lx, y2: 156, restitution: 0.74 });
    }

    // Physical anti-stuck micro-bouncer posts at lane divider tips, slingshot apexes & target-bank pockets
    this.bouncerPosts = [
      // Top E-V-O lane divider rubber caps (prevents balls balancing on divider tops)
      { id: 'evo_post_0', x: 150, y: 90, radius: 6.5, kickSpeed: 335, biasX: 0.25, biasY: -0.35, hue: 192, hitFlash: 0 },
      { id: 'evo_post_1', x: 212, y: 90, radius: 6.5, kickSpeed: 335, biasX: -0.2, biasY: -0.35, hue: 118, hitFlash: 0 },
      { id: 'evo_post_2', x: 274, y: 90, radius: 6.5, kickSpeed: 335, biasX: 0.2, biasY: -0.35, hue: 48, hitFlash: 0 },
      { id: 'evo_post_3', x: 336, y: 90, radius: 6.5, kickSpeed: 335, biasX: -0.25, biasY: -0.35, hue: 325, hitFlash: 0 },
      // Left & Right inlane divider top rubber caps (minimal inward bias so outlanes drain naturally)
      { id: 'inlane_cap_l', x: 58, y: 623, radius: 7.0, kickSpeed: 240, biasX: 0.05, biasY: -0.35, hue: 192, hitFlash: 0 },
      { id: 'inlane_cap_r', x: 442, y: 623, radius: 7.0, kickSpeed: 240, biasX: -0.05, biasY: -0.35, hue: 325, hitFlash: 0 },
      // Left & Right slingshot top apex bouncers (prevents balancing on slingshot tips)
      { id: 'sling_tip_l', x: 98, y: 634, radius: 7.5, kickSpeed: 420, biasX: 0.55, biasY: -0.65, hue: 328, hitFlash: 0 },
      { id: 'sling_tip_r', x: 402, y: 634, radius: 7.5, kickSpeed: 420, biasX: -0.55, biasY: -0.65, hue: 328, hitFlash: 0 },
      // Left & Right upper target-bank pocket deflectors (keeps balls from wedging behind target banks)
      { id: 'bank_guard_l', x: 28, y: 372, radius: 7.5, kickSpeed: 410, biasX: 0.85, biasY: -0.35, hue: 48, hitFlash: 0 },
      { id: 'bank_guard_r', x: 472, y: 372, radius: 7.5, kickSpeed: 410, biasX: -0.85, biasY: -0.35, hue: 192, hitFlash: 0 },
    ];

    // Slingshots
    this.slingshots = [
      {
        id: 'left_sling',
        ax: 98,
        ay: 636,
        bx: 150,
        by: 734,
        cx: 98,
        cy: 712,
        kickNx: 0.88,
        kickNy: -0.47,
        flash: 0,
      },
      {
        id: 'right_sling',
        ax: 402,
        ay: 636,
        bx: 350,
        by: 734,
        cx: 402,
        cy: 712,
        kickNx: -0.88,
        kickNy: -0.47,
        flash: 0,
      },
    ];

    // Add passive back edges of slingshots
    for (const s of this.slingshots) {
      this.walls.push({ x1: s.ax, y1: s.ay, x2: s.cx, y2: s.cy, restitution: 0.74 });
      this.walls.push({ x1: s.cx, y1: s.cy, x2: s.bx, y2: s.by, restitution: 0.74 });
    }

    // Top rollover lanes spelling E-V-O
    this.rollovers = [
      { id: 'evo_e', index: 0, letter: 'E', x: 181, y: 124, radius: 16, lit: false, flash: 0, cooldown: 0 },
      { id: 'evo_v', index: 1, letter: 'V', x: 243, y: 124, radius: 16, lit: false, flash: 0, cooldown: 0 },
      { id: 'evo_o', index: 2, letter: 'O', x: 305, y: 124, radius: 16, lit: false, flash: 0, cooldown: 0 },
    ];

    // 3 Pop Bumpers framing the Centerpiece Crystal Creature Sculpture at (246, 268)
    // Spaced generously to leave a clean, unobstructed center shooting lane into the creature's open mouth!
    this.bumpers = [
      { id: 'bump_top', x: 246, y: 184, radius: 21, label: 'PRISM', hue: 35, hitFlash: 0 },
      { id: 'bump_left', x: 160, y: 292, radius: 21, label: 'PULSE', hue: 192, hitFlash: 0 },
      { id: 'bump_right', x: 332, y: 292, radius: 21, label: 'VOLT', hue: 328, hitFlash: 0 },
    ];

    // Disappearing Drop Targets: B-A-L-L-S (left bank) & Standup Targets: S-T-E-E-L (right bank)
    this.targets = [];
    const ballsLetters = ['B', 'A', 'L', 'L', 'S'];
    for (let i = 0; i < 5; i++) {
      const y1 = 382 + i * 38;
      const y2 = y1 + 28;
      const x1 = 34 + i * 2.5;
      const x2 = x1 + 2;
      this.targets.push({
        id: `balls_${i}`,
        bank: 'BALLS',
        index: i,
        letter: ballsLetters[i],
        x1,
        y1,
        x2,
        y2,
        nx: 1,
        ny: 0,
        isDrop: true,
        dropped: false,
        lit: false,
        hitFlash: 0,
        hue: (i * 55 + 10) % 360,
      });
    }

    const steelLetters = ['S', 'T', 'E', 'E', 'L'];
    for (let i = 0; i < 5; i++) {
      const y1 = 382 + i * 38;
      const y2 = y1 + 28;
      const x1 = 466 - i * 2.5;
      const x2 = x1 - 2;
      this.targets.push({
        id: `steel_${i}`,
        bank: 'STEEL',
        index: i,
        letter: steelLetters[i],
        x1,
        y1,
        x2,
        y2,
        nx: -1,
        ny: 0,
        isDrop: false,
        dropped: false,
        lit: false,
        hitFlash: 0,
        hue: (i * 55 + 185) % 360,
      });
    }

    // 3 Elevated Wrap-Around & Crossover Habitrail Ramps — sweeping around the full perimeter without blocking the centerpiece!
    this.ramps = [
      {
        id: 'left_prism_ramp',
        name: 'LEFT CROSSOVER RAMP',
        hue: 190,
        entry: { x: 102, y: 274 },
        entryRadius: 14.5,
        minEntryVy: -360,
        points: [
          { x: 102, y: 274 },
          { x: 58, y: 175 },
          { x: 84, y: 84 },
          { x: 248, y: 62 },
          { x: 418, y: 92 },
          { x: 448, y: 255 },
          { x: 440, y: 520 },
          { x: 422, y: 695 },
        ],
        exitVelocity: { x: -28, y: 285 },
        flash: 0,
        hits: 0,
      },
      {
        id: 'center_spectrum_ramp',
        name: 'CENTER SPIRAL RAMP',
        hue: 45,
        entry: { x: 326, y: 386 },
        entryRadius: 15,
        minEntryVy: -380,
        points: [
          { x: 326, y: 386 },
          { x: 352, y: 248 },
          { x: 386, y: 132 },
          { x: 306, y: 92 },
          { x: 176, y: 100 },
          { x: 102, y: 168 },
          { x: 78, y: 440 },
          { x: 78, y: 695 },
        ],
        exitVelocity: { x: 28, y: 285 },
        flash: 0,
        hits: 0,
      },
      {
        id: 'right_overdrive_ramp',
        name: 'RIGHT PERIMETER RAMP',
        hue: 325,
        entry: { x: 404, y: 262 },
        entryRadius: 14.5,
        minEntryVy: -360,
        points: [
          { x: 404, y: 262 },
          { x: 446, y: 152 },
          { x: 404, y: 74 },
          { x: 252, y: 50 },
          { x: 90, y: 76 },
          { x: 56, y: 215 },
          { x: 64, y: 520 },
          { x: 78, y: 695 },
        ],
        exitVelocity: { x: 32, y: 275 },
        flash: 0,
        hits: 0,
      },
    ];

    // Flared chrome ramp-entry side walls flanking each ramp mouth for crisp, predictable bank shots
    for (const ramp of this.ramps) {
      const p0 = ramp.points[0];
      const p1 = ramp.points[1];
      const rdx = p1.x - p0.x;
      const rdy = p1.y - p0.y;
      const rLen = Math.max(1, Math.hypot(rdx, rdy));
      const dirX = rdx / rLen;
      const dirY = rdy / rLen;
      const perpX = -dirY;
      const perpY = dirX;
      const mouthHalf = 21.5;
      const throatHalf = 18.5;
      const wallLen = 26;
      const railSide: 'left' | 'right' | 'top' =
        ramp.id === 'left_prism_ramp' ? 'left' : ramp.id === 'right_overdrive_ramp' ? 'right' : 'top';
      for (const sideSign of [-1, 1] as const) {
        const x1 = p0.x + perpX * mouthHalf * sideSign;
        const y1 = p0.y + perpY * mouthHalf * sideSign;
        const x2 = p0.x + dirX * wallLen + perpX * throatHalf * sideSign;
        const y2 = p0.y + dirY * wallLen + perpY * throatHalf * sideSign;
        this.walls.push({
          x1,
          y1,
          x2,
          y2,
          restitution: 0.84,
          railSide,
        });
      }
    }

    // 2 Trap Doors: Left = UNDERGROUND VAULT (Ramp-Unlocked Ball Lock), Right = OBSIDIAN GROTTO (Hidden Cave!)
    this.trapDoors = [
      {
        id: 'underground_vault',
        name: 'UNDERGROUND VAULT',
        x: 136,
        y: 472,
        radius: 20,
        open: false, // Must be unlocked by 3 ramp hits before opening for ball lock!
        openTimer: 0,
        flash: 0,
        hue: 48,
        ejectVel: { x: 220, y: -380 },
      },
      {
        id: 'mirror_hideaway',
        name: 'OBSIDIAN GROTTO',
        x: 364,
        y: 472,
        radius: 20,
        open: false,
        openTimer: 0,
        flash: 0,
        hue: 280,
        ejectVel: { x: -220, y: -380 },
      },
    ];

    // 4 Prismatic Pop-Up Targets in the bottom half of the playfield (build momentum & bounce energy, vanish after 2 hits!)
    this.popTargets = [
      { id: 'pop_l1', x: 118, y: 566, radius: 14, hits: 0, maxHits: 2, active: true, popAnim: 1, hitFlash: 0, hue: 192, respawnTimer: 0 },
      { id: 'pop_r1', x: 382, y: 566, radius: 14, hits: 0, maxHits: 2, active: true, popAnim: 1, hitFlash: 0, hue: 328, respawnTimer: 0 },
      { id: 'pop_l2', x: 176, y: 622, radius: 14, hits: 0, maxHits: 2, active: true, popAnim: 1, hitFlash: 0, hue: 48, respawnTimer: 0 },
      { id: 'pop_r2', x: 324, y: 622, radius: 14, hits: 0, maxHits: 2, active: true, popAnim: 1, hitFlash: 0, hue: 122, respawnTimer: 0 },
    ];
  }

  public resetPopTargets(): void {
    this.popTargetMomentum = 0;
    this.popTargetRespawnTimer = 0;
    for (const pt of this.popTargets) {
      pt.hits = 0;
      pt.active = true;
      pt.popAnim = 1;
      pt.hitFlash = 0;
      pt.respawnTimer = 0;
    }
  }

  public resetRunEconomy(): void {
    this.lifetimeCredits = 0;
    this.creditScoreCarry = 0;
    this.upgrades = { ...DEFAULT_UPGRADES };
    for (const pl of this.players) {
      pl.credits = 0;
      pl.magnetCharges = 0;
    }
  }

  public startNewGame(playerCount?: PlayerCount): void {
    if (playerCount) this.playerCount = playerCount;
    this.audio.stopGameOverMusic(true);
    this.resetRunEconomy();
    this.screen = 'playing';
    this.activePlayerIndex = 0;
    this.players = [createEmptyPlayer(this.upgrades), createEmptyPlayer(this.upgrades)];
    this.popups = [];
    this.scoreFeed = [];
    this.activeScienceOverlay = null;
    this.videoMode.active = false;
    this.activeMission = null;
    this.centerpiece.hits = 0;
    this.centerpiece.hitFlash = 0;
    this.centerpiece.awakened = false;
    this.centerpiece.mouthOpen = false;
    this.centerpiece.mouthOpenTimer = 0;
    this.centerpiece.mouthOpenAnim = 0;
    this.centerpiece.mouthChompTimer = 0;
    this.centerpiece.mouthShots = 0;
    this.centerpiece.mouthChargeHits = 0;
    this.multiballBonusMult = 0;
    this.activePhysicsModifier = 'none';
    this.physicsModifierTimer = 0;
    this.spinner.angularVel = 0;
    this.spinner.totalSpins = 0;
    this.spinner.flash = 0;
    this.rightSpinner.angularVel = 0;
    this.rightSpinner.totalSpins = 0;
    this.rightSpinner.flash = 0;
    this.shotMultiplier = 1;
    this.shotMultTimer = 0;
    this.lastRampId = null;
    this.rampComboTimer = 0;
    this.rampsHitInCombo.clear();
    this.lastSpinnerSide = null;
    this.twinSpinnerTimer = 0;
    this.pendingBallLaunches = [];
    this.ballEndPauseTimer = 0;
    this.gameOverDelayTimer = 0;
    this.pendingBallEndSlingPayout = 0;
    this.resetMagneticHold();
    this.magneticHold.captures = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.shakeRoll = 0;
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.rumbleIntensity = 0;
    this.rumbleTimer = 0;
    this.cabinetRecoilZ = 0;
    this.clearTableProgress = this.remix.clearTableMode ? 1 : 0;
    this.ballSaveStartedForBall = false;
    this.activeModeId = 'prism_rush';
    this.skillShotTimer = SKILL_SHOT_WINDOW_SEC;
    this.lastLaunchPrecision = false;
    this.plungerOscDir = 1;
    this.plungerFlipperCode = '';
    this.easterEggs.resetRunUnlocks();
    this.prismStartBurstElapsed = 0;
    this.topperEventKind = 'none';
    this.topperEventTimer = 0;
    this.topperEventDuration = 0;
    this.meteorStorm = {
      active: false,
      timer: 0,
      duration: 18,
      cooldown: 48,
      spawnTimer: 0,
      stormCombo: 0,
      debrisHits: 0,
      debris: [],
    };
    this.telemetry = {
      ballSpeedMph: 0,
      peakSpeedMph: 0,
      comboChain: 0,
      comboTimer: 0,
      tiltWarnings: 0,
      tilted: false,
      ballSaverTimer: 0,
      multiballBuildupTimer: 0,
      lastEvent: 'SKILL SHOT',
      flipperPowerMode: 'STANDARD',
      flipperPowerMult: 1.0,
      multiballMode: 'none',
      prismaticSourceActive: false,
      prismaticSourceTimer: 0,
      wizardModeActive: false,
      wizardModeTimer: 0,
      wizardModeReady: false,
      wizardProgress: 0,
      wizardJackpots: 0,
      activeModeId: 'prism_rush',
      skillShotActive: true,
      skillShotLane: 1,
      autoLaunchFlash: 0,
      lockObjectiveText: 'AIM LIT LANE • SKILL SHOT!',
      activeMissionText: 'CAVES → MISSIONS',
      lastClueText: '0/4 CLUES',
      multiballMultiplier: 1,
      physicsModifier: 'none',
      physicsModifierLabel: 'STANDARD',
      mouthOpen: false,
      extraBallStatusText: 'EB: 0/3 BANKS',
      prismLightIntensity: 0,
      prismVictoryLit: false,
      topperEventKind: 'none',
      topperEventIntensity: 0,
    };
    this.resetSideLanePosts();
    this.resetPopTargets();
    this.syncTableStateToActivePlayer();
    this.trapDoors[0].open = false;
    this.trapDoors[0].openTimer = 0;
    this.trapDoors[1].open = false;
    this.trapDoors[1].openTimer = 0;
    this.balls = [this.createPlungerBall()];
    this.plungerPull = 0;
    this.plungerCharging = false;
    this.refreshLockObjectiveText();
    this.onModeChanged?.();
    this.triggerCallout(
      this.playerCount === 2 ? 'PRISMATIC • 2P READY' : 'PRISMATIC READY!',
      'AIM FOR LIT TOP LANE — SKILL SHOT!',
      '#00e5ff',
      'Welcome to Prismatic! Pull the plunger and aim for the lit lane!',
      'hype',
      'welcome'
    );
  }

  public getPhysicsModParams(): {
    gravityMult: number;
    flipperMult: number;
    bumperMult: number;
    scoreMult: number;
    label: string;
    color: string;
  } {
    switch (this.activePhysicsModifier) {
      case 'turbo_flippers':
        return { gravityMult: 1.0, flipperMult: 1.28, bumperMult: 1.08, scoreMult: 1.15, label: 'TURBO FLIPPERS', color: '#00e5ff' };
      case 'low_grav_prism':
        return { gravityMult: 0.78, flipperMult: 1.08, bumperMult: 1.12, scoreMult: 1.2, label: 'PRISM LOW-G', color: '#a855f7' };
      case 'hyper_gravity':
        return { gravityMult: 1.24, flipperMult: 1.18, bumperMult: 1.25, scoreMult: 1.35, label: 'HYPER GRAVITY', color: '#ff7b00' };
      case 'super_elastic':
        return { gravityMult: 1.0, flipperMult: 1.14, bumperMult: 1.38, scoreMult: 1.25, label: 'SUPER ELASTIC', color: '#ff2e93' };
      default:
        return { gravityMult: 1.0, flipperMult: 1.0, bumperMult: 1.0, scoreMult: 1.0, label: 'STANDARD', color: '#94a3b8' };
    }
  }

  public setPhysicsModifier(mod: PhysicsModifierId, duration = 24, announce = true): void {
    this.activePhysicsModifier = mod;
    this.physicsModifierTimer = mod === 'none' ? 0 : Math.max(this.physicsModifierTimer, duration);
    const params = this.getPhysicsModParams();
    this.telemetry.physicsModifier = mod;
    this.telemetry.physicsModifierLabel = params.label;
    if (announce && mod !== 'none' && this.screen === 'playing') {
      this.popups.push({
        x: 250,
        y: 500,
        text: `⚡ ${params.label}`,
        color: params.color,
        life: 1.3,
        maxLife: 1.3,
        scale: 1.15,
      });
    }
    this.refreshLockObjectiveText();
  }

  public openCreatureMouth(duration = 16, announce = true): void {
    const cp = this.centerpiece;
    const wasOpen = cp.mouthOpen;
    cp.mouthOpen = true;
    cp.mouthOpenTimer = Math.max(cp.mouthOpenTimer, duration);
    cp.mouthChargeHits = 0;
    this.telemetry.mouthOpen = true;
    this.prismPulse = 1.2;
    this.spawnSparks(cp.x, cp.y + 18, '#00e5ff', 18);
    this.shockwaves.push({
      x: cp.x,
      y: cp.y + 10,
      radius: 14,
      maxRadius: 92,
      color: this.activePlayer.ebLit ? '#ffd400' : '#00e5ff',
      life: 0.42,
      maxLife: 0.42,
    });
    if (announce && !wasOpen && this.screen === 'playing') {
      this.audio.playCrystalChime();
      this.triggerCallout(
        this.activePlayer.ebLit ? '★ SHOOT OPEN MOUTH: EXTRA BALL! ★' : 'GUARDIAN MOUTH OPEN!',
        this.activePlayer.ebLit
          ? `${Math.ceil(this.activePlayer.ebWindowTimer)}s WINDOW • SHOOT CENTER!`
          : this.balls.length >= 2
            ? 'SHOOT CENTER JAWS FOR MULTIBALL JACKPOT!'
            : 'SHOOT CENTER JAWS FOR WAVE-PARTICLE BONUS!',
        this.activePlayer.ebLit ? '#ffd400' : '#00e5ff',
        'The guardian jaws are open! Shoot straight into the mouth!',
        'hype',
        'mouth_open'
      );
    }
    this.refreshLockObjectiveText();
  }

  public lightExtraBallChallenge(): void {
    if (this.screen === 'title') {
      this.startNewGame();
    }
    const p = this.activePlayer;
    if (p.extraBallsEarned >= 2) return;
    p.ebEvoDone = true;
    p.ebBallsDone = true;
    p.ebSteelDone = true;
    p.ebRampStreak = 3 + p.extraBallsEarned;
    p.ebLit = true;
    p.ebWindowTimer = 12.0;
    this.openCreatureMouth(13.0, false);
    this.audio.playLockChime(3);
    this.triggerCallout(
      '★ EXTRA BALL LIT — 12s! ★',
      'SHOOT THE OPEN CREATURE MOUTH NOW!',
      '#ffd400',
      'Extra ball is lit! Shoot the open guardian mouth before time runs out!',
      'hype',
      'mouth_open'
    );
    this.refreshLockObjectiveText();
  }

  public shootCreatureMouthTest(): void {
    if (this.screen === 'title') {
      this.startNewGame();
    }
    this.openCreatureMouth(16, false);
    const b = this.ball;
    b.inPlunger = false;
    b.hasBeenLaunched = true;
    b.activeRampId = null;
    b.trappedDoorId = null;
    b.elevation = 0;
    b.x = this.centerpiece.x;
    b.y = this.centerpiece.y + 42;
    b.vx = 0;
    b.vy = -520;
  }

  private checkExtraBallBankMilestone(x: number, y: number): void {
    const p = this.activePlayer;
    if (p.extraBallsEarned >= 2 || p.ebLit) return;
    const doneCount = (p.ebEvoDone ? 1 : 0) + (p.ebBallsDone ? 1 : 0) + (p.ebSteelDone ? 1 : 0);
    if (doneCount === 3) {
      const req = 3 + p.extraBallsEarned;
      this.popups.push({
        x,
        y: y - 34,
        text: `EB: CHAIN ${req} RAMPS!`,
        color: '#ffd400',
        life: 1.5,
        maxLife: 1.5,
        scale: 1.2,
      });
    }
    this.refreshLockObjectiveText();
  }

  private handleCreatureMouthCapture(b: BallEntity): void {
    const cp = this.centerpiece;
    const p = this.activePlayer;
    b.trappedDoorId = 'creature_mouth';
    b.trapTimer = 0.85;
    b.x = cp.x;
    b.y = cp.y + 6;
    b.vx = 0;
    b.vy = 0;
    cp.mouthChompTimer = 0.85;
    cp.hitFlash = 1.0;
    cp.mouthShots += 1;
    this.prismPulse = 1.5;
    this.shakeTimer = 0.22;
    this.shakeX = 0;
    this.shakeY = -6;
    this.audio.playMouthChomp();
    if (this.telemetry.wizardModeReady && !this.telemetry.wizardModeActive) {
      this.activateRetroWizardMode(false);
    }
    this.recordBoardCollect('sculptureBashed', cp.x, cp.y);
    this.advanceMissionProgress('sculpture', cp.x, cp.y);
    this.addPortalCharge(35);
    this.addPrismaticCharge(28);
    this.spawnPrismaticBurst(cp.x, cp.y + 12, 24, 48);
    this.shockwaves.push({
      x: cp.x,
      y: cp.y + 8,
      radius: 16,
      maxRadius: 155,
      color: '#ffd400',
      life: 0.55,
      maxLife: 0.55,
    });

    // 1. ULTRA-RARE EXTRA BALL CHECK!
    if (this.screen === 'playing' && p.ebLit && p.ebWindowTimer > 0 && p.extraBallsEarned < 2) {
      p.extraBallsEarned += 1;
      p.maxBalls += 1;
      p.ebLit = false;
      p.ebWindowTimer = 0;
      p.ebEvoDone = false;
      p.ebBallsDone = false;
      p.ebSteelDone = false;
      p.ebRampStreak = 0;
      this.audio.playExtraBallFanfare();
      this.awardPoints(75000, cp.x, cp.y - 24, '#ffd400', '★ EXTRA BALL! ★', true);
      this.triggerCallout(
        '★ EXTRA BALL EARNED! ★',
        `+1 BALL (${p.maxBalls} TOTAL) • +75,000 MASTER BONUS!`,
        '#ffd400',
        'Extra ball! Unbelievable mastery! You just unlocked an extra ball!',
        'hype',
        'extra_ball'
      );
      this.refreshLockObjectiveText();
      return;
    }

    // 2. MULTIBALL STACKING MULTIPLIER & PHYSICS MODIFIER ESCALATION!
    if (this.balls.length >= 2) {
      this.multiballBonusMult = Math.min(4, this.multiballBonusMult + 1);
      const totalMbMult = Math.min(8, this.balls.length + Math.floor(this.multiballBonusMult));
      this.telemetry.multiballMultiplier = totalMbMult;
      const nextMods: PhysicsModifierId[] = ['super_elastic', 'turbo_flippers', 'low_grav_prism', 'hyper_gravity'];
      const nextMod = nextMods[cp.mouthShots % nextMods.length];
      this.setPhysicsModifier(nextMod, 22, false);
      const modParams = this.getPhysicsModParams();
      this.awardPoints(20000, cp.x, cp.y - 22, '#ff2e93', `PRISMATIC JACKPOT ${totalMbMult}X!`, true);
      this.triggerTopperShow('jackpot', 3.6);
      if (this.multiballBonusMult >= 4) {
        p.prismVictoryLit = true;
        this.prismPulse = 1.8;
      }
      this.triggerCallout(
        `PRISMATIC JACKPOT • ${totalMbMult}X MULT!`,
        `PHYSICS: ${modParams.label}`,
        modParams.color,
        'Direct hit into the crystal jaws! Massive prismatic jackpot!',
        'hype',
        'mouth_jackpot'
      );
    } else {
      // Single-ball direct mouth shot: Wave-Particle Split Bonus + opens Vault or advances Lock + activates Turbo Flippers!
      this.awardPoints(15000, cp.x, cp.y - 22, '#00e5ff', 'WAVE-PARTICLE SPLIT!', true);
      this.pushScienceOverlay('wave', 'WAVE-PARTICLE SPLIT', 'λ = h/p • DUALITY', '#00e5ff', 4.5);
      this.setPhysicsModifier('turbo_flippers', 16, false);
      if (!p.vaultOpen) {
        this.openVaultDoor(cp.x, cp.y, false);
      } else {
        this.advanceVaultLock('GUARDIAN MOUTH', cp.x, cp.y);
      }
      this.triggerCallout(
        'WAVE-PARTICLE SPLIT BONUS!',
        '+15,000 • VAULT OPEN • TURBO FLIPPERS!',
        '#00e5ff'
      );
    }
    this.refreshLockObjectiveText();
  }

  public triggerMeteorStorm(): void {
    if (this.screen === 'title') {
      this.startNewGame();
    }
    const ms = this.meteorStorm;
    ms.active = true;
    ms.timer = ms.duration;
    ms.cooldown = 55;
    ms.spawnTimer = 0.2;
    ms.stormCombo = 0;
    // Immediately rain 3 glowing prismatic meteor shards across the playfield!
    for (let i = 0; i < 3; i++) {
      this.spawnMeteorDebris(150 + i * 110);
    }
    this.prismPulse = 1.4;
    this.audio.playCrystalChime();
    this.triggerCallout(
      '☄️ COSMIC METEOR STORM!',
      'PRISMATIC AURORA • SMASH DEBRIS!',
      '#00f5d4',
      'Cosmic meteor storm incoming! Smash the glowing prism debris!',
      'hype',
      'meteor_storm'
    );
    this.refreshLockObjectiveText();
    this.onModeChanged?.();
  }

  private spawnMeteorDebris(startY?: number): void {
    const ms = this.meteorStorm;
    if (ms.debris.length >= 6) return;
    const x = 86 + Math.random() * 330;
    const y = startY ?? 120 + Math.random() * 90;
    ms.debris.push({
      id: this.nextMeteorId++,
      x,
      y,
      vx: (Math.random() - 0.5) * 58,
      vy: 48 + Math.random() * 44,
      radius: 17,
      hue: (Math.random() * 360) | 0,
      spin: Math.random() * Math.PI * 2,
      life: 7.5,
      maxLife: 7.5,
    });
    this.spawnSparks(x, y, '#00f5d4', 10);
  }

  private updateMeteorStorm(dt: number): void {
    const ms = this.meteorStorm;
    if (this.screen !== 'playing') return;

    if (!ms.active) {
      if (this.balls.some((b) => !b.inPlunger)) {
        ms.cooldown -= dt;
        if (ms.cooldown <= 0) {
          this.triggerMeteorStorm();
        }
      }
      return;
    }

    ms.timer -= dt;
    ms.spawnTimer -= dt;
    if (ms.spawnTimer <= 0 && ms.timer > 1.5) {
      ms.spawnTimer = 1.05;
      this.spawnMeteorDebris();
    }

    for (let i = ms.debris.length - 1; i >= 0; i--) {
      const m = ms.debris[i];
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.spin += dt * 4.2;
      m.life -= dt;
      if (m.x < 52 || m.x > PLUNGER_LEFT_WALL - 36) {
        m.vx = -m.vx;
      }
      if (m.life <= 0 || m.y > 760) {
        ms.debris.splice(i, 1);
      }
    }

    if (ms.timer <= 0) {
      ms.active = false;
      ms.timer = 0;
      ms.debris = [];
      const hits = ms.stormCombo;
      this.triggerCallout(
        'AURORA STORM CLEAR',
        hits > 0 ? `${hits} METEORS SMASHED!` : 'SKIES CLEARING',
        '#00e5ff'
      );
      this.onModeChanged?.();
    }
  }

  public setGameMode(modeId: GameModeId, announce = true): void {
    const mode = getGameModeById(modeId);
    this.activeModeId = mode.id;
    this.telemetry.activeModeId = mode.id;
    this.remix.backglassId = mode.artId;
    this.remix.cityId = mode.artId;
    this.remix.artStyleId = mode.artStyleId;
    this.prismPulse = 1.25;

    const p = this.activePlayer;
    if (mode.id === 'vault_heist') {
      if (p.vaultRampHits >= this.getVaultRampsRequired() && !p.vaultOpen) {
        this.openVaultDoor(136, 472, false);
      }
    } else if (mode.id === 'crystal_cavern') {
      this.openTrapDoor('mirror_hideaway', 65);
    } else if (mode.id === 'cyber_grid') {
      this.remix.wireframeGrid = true;
      p.portalCharge = Math.max(p.portalCharge, 85);
    } else if (mode.id === 'prismatic_source') {
      if (this.screen === 'playing' && !this.telemetry.prismaticSourceActive) {
        this.activatePrismaticSource(true);
      }
    }

    this.refreshLockObjectiveText();
    this.onModeChanged?.();

    if (announce && mode.id !== 'prismatic_source') {
      this.audio.playRockRiff();
      this.triggerCallout(
        `${mode.icon} ${mode.name}`,
        mode.ruleTag,
        mode.primaryColor,
        `${mode.name}! ${mode.ruleTag}`,
        'hype',
        mode.voClip as VoiceClipKey
      );
    }
  }

  public cycleGameMode(): void {
    const idx = GAME_MODES.findIndex((m) => m.id === this.activeModeId);
    const next = GAME_MODES[(idx + 1) % GAME_MODES.length];
    this.setGameMode(next.id, true);
  }

  private syncTableStateToActivePlayer(): void {
    const p = this.activePlayer;
    for (let i = 0; i < 3; i++) {
      this.rollovers[i].lit = p.evoLit[i];
    }
    for (const t of this.targets) {
      if (t.bank === 'BALLS') {
        t.lit = p.ballsLit[t.index];
        t.dropped = p.ballsLit[t.index];
      } else {
        t.lit = p.steelLit[t.index];
        t.dropped = false;
      }
    }
    this.trapDoors[0].open = p.vaultOpen;
    this.trapDoors[0].openTimer = p.vaultOpen ? 999 : 0;
  }

  public setFlipper(side: 'left' | 'right', pressed: boolean): void {
    const fl = side === 'left' ? this.flippers[0] : this.flippers[1];
    if (fl.pressed === pressed) return;
    fl.pressed = pressed;

    if (this.screen === 'playing' && !this.telemetry.tilted && !this.videoMode.active) {
      this.audio.playFlipper(pressed, this.telemetry.flipperPowerMult);
      if (pressed) {
        this.triggerHaptics(9, 0.14, 0.2);
        const dir = side === 'right' ? 1 : -1;
        this.cycleEvoLanes(dir);
        const stagedInPlunger = this.balls.some((b) => b.inPlunger);
        if (this.telemetry.skillShotActive && stagedInPlunger) {
          this.telemetry.skillShotLane = (this.telemetry.skillShotLane + dir + 3) % 3;
        }
        if (stagedInPlunger) {
          this.plungerFlipperCode = (this.plungerFlipperCode + (side === 'left' ? 'L' : 'R')).slice(-8);
          this.evaluateEasterEggs('flipper_code', 250, 420);
        }
      }
    }
  }

  private cycleEvoLanes(dir: 1 | -1): void {
    const p = this.activePlayer;
    const [e, v, o] = p.evoLit;
    if (dir === 1) {
      p.evoLit = [o, e, v];
    } else {
      p.evoLit = [v, o, e];
    }
    this.syncTableStateToActivePlayer();
  }

  public setPlungerCharge(charging: boolean): void {
    if (this.screen !== 'playing') return;
    const hasPlungerBall = this.balls.some((b) => b.inPlunger);
    if (charging && hasPlungerBall) {
      this.plungerCharging = true;
    } else if (!charging && this.plungerCharging) {
      this.plungerCharging = false;
      this.releasePlunger();
    }
  }

  public releasePlunger(): void {
    const b = this.balls.find((ball) => ball.inPlunger);
    if (!b) return;
    const rawPull = this.plungerPull;
    const isPrecision = rawPull >= SKILL_SHOT_SWEET_MIN && rawPull <= SKILL_SHOT_SWEET_MAX;
    const power = Math.max(0.42, rawPull);
    b.inPlunger = false;
    b.hasBeenLaunched = true;
    b.laneReentryTimer = 0;
    // Release cleanly from the plunger tip plane so launch velocity is deterministic and accurate
    b.x = PLUNGER_X;
    b.y = 826;
    if (isPrecision) {
      // Calibrated arch-glide velocities for E (0), V (1), and O (2) lanes from (PLUNGER_X, 826)
      const laneVyTable = [-1595, -1540, -1566];
      const targetLane = Math.max(0, Math.min(2, this.telemetry.skillShotLane));
      const sweetMid = (SKILL_SHOT_SWEET_MIN + SKILL_SHOT_SWEET_MAX) * 0.5;
      const microOffset = (rawPull - sweetMid) * 10; // within ±0.8 px/s of the exact lane plateau center
      b.vy = laneVyTable[targetLane] - microOffset;
      b.vx = -12;
    } else {
      // Continuous physical power curve: low pull short-plunges, near-miss can still hit E-V-O, full power orbits
      b.vy = -(1360 + power * 300);
      b.vx = -12 + (Math.random() - 0.5) * 10;
    }
    this.lastLaunchPrecision = isPrecision;
    this.plungerPull = 0;
    this.plungerOscDir = 1;
    this.plungerFlipperCode = '';
    this.telemetry.skillShotActive = true;
    this.skillShotTimer = SKILL_SHOT_WINDOW_SEC;
    this.telemetry.lastEvent = isPrecision ? 'PRECISION LAUNCH' : 'LAUNCHED';
    this.audio.playPlungerLaunch(power, isPrecision);
    this.triggerImpactFeel({
      shake: isPrecision ? 3.2 : 2.2,
      duration: 0.14,
      recoilZ: -0.07,
      dirX: 0.15,
      dirY: -1,
      vibrate: isPrecision ? [16, 18, 28] : 18,
      strongMag: 0.35,
      weakMag: 0.25,
    });
    this.spawnSparks(b.x, b.y + 10, isPrecision ? '#ffd400' : '#00e5ff', isPrecision ? 22 : 16);
  }

  public nudgeTable(dirX = 0): void {
    if (this.screen !== 'playing' || this.telemetry.tilted || this.videoMode.active) return;
    if (this.balls.every((b) => b.inPlunger)) return;
    this.telemetry.tiltWarnings += 1;
    const shoveX = dirX || (Math.random() > 0.5 ? 1 : -1);
    const isTilt = this.telemetry.tiltWarnings >= 3;
    this.triggerImpactFeel({
      shake: isTilt ? 10.5 : 7.8,
      duration: isTilt ? 0.38 : 0.24,
      rumble: isTilt ? 0.95 : 0.55,
      rumbleDur: isTilt ? 0.48 : 0.24,
      dirX: shoveX,
      dirY: -0.9,
      recoilZ: -0.14,
      vibrate: isTilt ? [60, 30, 90, 30, 120] : [32, 18, 42],
      strongMag: isTilt ? 0.95 : 0.72,
      weakMag: isTilt ? 0.85 : 0.45,
    });

    if (isTilt) {
      this.telemetry.tilted = true;
      this.flippers[0].pressed = false;
      this.flippers[1].pressed = false;
      this.audio.playNudge(true);
      this.triggerCallout('TILT!', 'FLIPPERS LOCKED', '#ff2e63', 'Easy there! Tilt! Flippers locked for this ball.', 'briefer', 'tilt');
      return;
    }

    for (const b of this.balls) {
      if (b.inPlunger || b.trappedDoorId || b.activeRampId) continue;
      b.vx += (dirX || (Math.random() - 0.5) * 2) * 140;
      b.vy -= 130;
    }
    this.audio.playNudge(false);
    this.triggerCallout(
      `DANGER ${this.telemetry.tiltWarnings}/3`,
      'NUDGE WARNING',
      '#ffd400'
    );
  }

  public triggerVideoModeManual(): void {
    if (this.screen !== 'playing' || this.videoMode.active) return;
    startVideoMode(this.videoMode, this.remix);
    this.audio.playRockRiff();
    this.triggerCallout('VIDEO MODE', 'STEER WITH FLIPPERS', '#ffd400', 'Video mode engaged!', 'hype', 'video_mode');
  }

  public applyUpgrades(upgrades: UpgradeIdMap): void {
    this.upgrades = { ...upgrades };
    this.activePlayer.magnetCharges = Math.max(this.activePlayer.magnetCharges, upgrades.magnetSave);
    this.unlockedArtTier = Math.max(this.unlockedArtTier, this.getEffectiveArtTier());
    if (this.screen === 'playing') {
      this.checkWizardQualificationNotice(250, 360);
      this.refreshLockObjectiveText();
    }
  }

  public triggerCallout(
    title: string,
    subtitle: string,
    color: string,
    speechPhrase?: string,
    tone: AnnouncerTone = 'hype',
    voiceClip?: VoiceClipKey
  ): void {
    this.callout = {
      title,
      subtitle,
      color,
      timer: 2.7,
      maxTimer: 2.7,
    };
    this.telemetry.lastEvent = title;
    if ((speechPhrase || voiceClip) && this.screen === 'playing') {
      this.audio.announce(speechPhrase || '', tone, voiceClip);
    }
  }

  public resetSideLanePosts(): void {
    for (const post of this.sideLanePosts) {
      post.active = true;
      post.hitFlash = 0;
      post.retractAnim = 1;
    }
  }

  public getWizardQualification(p: PlayerProgress = this.activePlayer): {
    qualified: boolean;
    pct: number;
    modes: number;
    ramps: number;
    reqRamps: number;
    portals: number;
    reqPortals: number;
    multiballs: number;
    reqMultiballs: number;
    missions: number;
    reqMissions: number;
    missingText: string;
  } {
    const shortcutLv = this.upgrades.wizardShortcut || 0;
    const loopScale = 1 + p.wizardModeCount * 0.5;
    const shortcutScale = shortcutLv >= 1 ? 0.5 : 1.0;
    const reqModes = shortcutLv >= 1 ? 3 : WIZARD_REQ_MODES;
    const reqRamps = Math.max(4, Math.round(WIZARD_REQ_RAMPS * loopScale * shortcutScale));
    const reqPortals = Math.max(1, Math.round(WIZARD_REQ_PORTALS * loopScale * shortcutScale));
    const reqMultiballs = Math.max(1, Math.round(WIZARD_REQ_MULTIBALLS * loopScale * shortcutScale));
    const reqMissions = Math.max(1, Math.round(WIZARD_REQ_MISSIONS * loopScale * shortcutScale));

    const modes = p.modesCompleted.length;
    const ramps = p.totalRampHits;
    const portals = p.portalsUsed;
    const multiballs = p.multiballCount;
    const missions = p.missionsCompleted;

    const qualified =
      shortcutLv >= 2 ||
      (modes >= reqModes &&
        ramps >= reqRamps &&
        portals >= reqPortals &&
        multiballs >= reqMultiballs &&
        missions >= reqMissions);

    // Weighted endgame progress: 50% from mastering modes + 50% across ramps/portals/multiballs/missions
    const modeFrac = Math.min(1, modes / reqModes);
    const rampFrac = Math.min(1, ramps / reqRamps);
    const portalFrac = Math.min(1, portals / reqPortals);
    const mbFrac = Math.min(1, multiballs / reqMultiballs);
    const missionFrac = Math.min(1, missions / reqMissions);
    const rawPct = Math.round((modeFrac * 0.5 + (rampFrac + portalFrac + mbFrac + missionFrac) * 0.125) * 100);
    const pct = qualified ? 100 : Math.min(99, rawPct);

    const parts: string[] = [];
    if (!qualified) {
      if (modes < reqModes) parts.push(`MODES ${modes}/${reqModes}`);
      if (ramps < reqRamps) parts.push(`RAMPS ${ramps}/${reqRamps}`);
      if (portals < reqPortals) parts.push(`PORTALS ${portals}/${reqPortals}`);
      if (multiballs < reqMultiballs) parts.push(`MB ${multiballs}/${reqMultiballs}`);
      if (missions < reqMissions) parts.push(`MISSIONS ${missions}/${reqMissions}`);
    }

    return {
      qualified,
      pct,
      modes,
      ramps,
      reqRamps,
      portals,
      reqPortals,
      multiballs,
      reqMultiballs,
      missions,
      reqMissions,
      missingText: parts.length > 0 ? parts.slice(0, 3).join(' • ') : 'SHOOT VAULT, MOUTH, OR PRESS [W]!',
    };
  }

  private checkWizardQualificationNotice(x = 250, y = 360): void {
    if (this.screen !== 'playing' || this.telemetry.wizardModeActive) return;
    const p = this.activePlayer;
    const q = this.getWizardQualification(p);
    this.telemetry.wizardProgress = q.modes;
    this.telemetry.wizardModeReady = q.qualified;
    if (q.qualified && !p.wizardQualifiedNotified) {
      p.wizardQualifiedNotified = true;
      this.audio.playBonusFanfare('major', 1.2);
      this.prismPulse = 1.6;
      this.spawnSparks(x, y, '#39ff14', 32);
      this.triggerCallout(
        '⚡ WIZARD MODE QUALIFIED!',
        'SHOOT OPEN VAULT, CREATURE MOUTH, OR PRESS [W]!',
        '#39ff14'
      );
    }
  }

  public markModeObjectiveComplete(_reason: string, x: number, y: number): void {
    if (this.screen !== 'playing' || this.telemetry.wizardModeActive) return;
    const p = this.activePlayer;
    if (p.modesCompleted.includes(this.activeModeId)) {
      this.checkWizardQualificationNotice(x, y);
      return;
    }

    const nextCount = (p.modeObjectiveCounts[this.activeModeId] ?? 0) + 1;
    p.modeObjectiveCounts[this.activeModeId] = nextCount;

    if (nextCount < MODE_OBJECTIVES_REQUIRED) {
      const modeDef = getGameModeById(this.activeModeId);
      this.popups.push({
        x,
        y: y - 28,
        text: `${modeDef.shortName} ${nextCount}/${MODE_OBJECTIVES_REQUIRED}`,
        color: modeDef.primaryColor,
        life: 1.25,
        maxLife: 1.25,
        scale: 1.05,
      });
      this.refreshLockObjectiveText();
      return;
    }

    p.modesCompleted.push(this.activeModeId);
    const q = this.getWizardQualification(p);
    this.telemetry.wizardProgress = q.modes;
    this.telemetry.wizardModeReady = q.qualified;
    this.popups.push({
      x,
      y: y - 28,
      text: `MODE MASTERED (${q.modes}/${WIZARD_REQ_MODES})`,
      color: '#ff2e93',
      life: 1.5,
      maxLife: 1.5,
      scale: 1.2,
    });
    this.checkWizardQualificationNotice(x, y);
    this.refreshLockObjectiveText();
  }

  private pickJackpotClip(): VoiceClipKey {
    return Math.random() < 0.5 ? 'jackpot' : 'jackpot_2';
  }

  public pushScienceOverlay(
    kind: 'prism' | 'wave' | 'refract' | 'spectrum',
    title: string,
    formula: string,
    color: string,
    duration = 4.0
  ): void {
    this.activeScienceOverlay = {
      id: this.nextScienceId++,
      kind,
      title,
      formula,
      color,
      timer: duration,
      maxTimer: duration,
    };
  }

  private awardPoints(basePoints: number, x: number, y: number, color: string, label?: string, isComboHit = false): void {
    if (this.screen !== 'playing') return;
    const p = this.activePlayer;
    if (isComboHit) {
      this.telemetry.comboChain += 1;
      this.telemetry.comboTimer = this.telemetry.wizardModeActive ? 5.5 : this.activeModeId === 'prism_rush' ? 4.6 : 3.2;
    }
    const cityArt = getArtById(this.remix.cityId);
    const cityMult = cityArt.id === 'horizon_vision' ? 1.15 : 1.0;
    const comboBonus = 1 + Math.min(this.telemetry.comboChain, 12) * 0.12;
    const stackMultiball = this.balls.length >= 2 ? Math.min(8, this.balls.length + Math.floor(this.multiballBonusMult)) : 1.0;
    this.telemetry.multiballMultiplier = stackMultiball;
    const prismaticBonus = this.telemetry.prismaticSourceActive ? 3.0 : 1.0;
    const wizardBonus = this.telemetry.wizardModeActive ? 5.0 : 1.0;
    const frenzyBonus = this.activeMission?.id === 'spectrum_frenzy' ? 1.5 : 1.0;
    const physScoreMult = this.getPhysicsModParams().scoreMult;
    const upgradeScoreMult = 1 + this.upgrades.cabinetArt * 0.15 + this.upgrades.prismLighting * 0.10;
    const total = Math.round(
      basePoints * p.multiplier * comboBonus * cityMult * Math.max(stackMultiball, prismaticBonus, wizardBonus) * frenzyBonus * physScoreMult * upgradeScoreMult
    );

    p.score += total;
    this.creditScoreCarry += total;
    const CREDIT_SCORE_DIVISOR = 12000;
    const earnedCredits = Math.floor(this.creditScoreCarry / CREDIT_SCORE_DIVISOR);
    if (earnedCredits > 0) {
      this.creditScoreCarry -= earnedCredits * CREDIT_SCORE_DIVISOR;
      p.credits += earnedCredits;
      this.lifetimeCredits += earnedCredits;
    }

    if (p.score > this.highScore) {
      this.highScore = p.score;
    }

    // Record score addition in the adjacent score feed (never floating over the 3D playfield)
    this.scoreFeed.unshift({
      id: this.nextScoreFeedId++,
      label: label ? label.replace(/!+$/, '').trim() : 'SCORE',
      points: total,
      color,
      age: 0,
    });
    if (this.scoreFeed.length > 5) {
      this.scoreFeed.length = 5;
    }
  }

  private recordBoardCollect(key: keyof BoardCollectionState, x: number, y: number): void {
    if (this.screen !== 'playing') return;
    const p = this.activePlayer;
    if (p.boardCollected[key]) return;
    p.boardCollected[key] = true;
    const count = countBoardCollected(p.boardCollected);

    if (count === 10 && !p.boardBonusAwarded) {
      p.boardBonusAwarded = true;
      p.prismaticCharge = 100;
      this.audio.playPrismaticSource();
      this.triggerBonusVfx('major', x, y, 48, false);
      this.awardPoints(50000, x, y, '#ffd400', 'SPECTRUM BONUS!', true);
      this.triggerCallout(
        'ALL 10 COLLECTED!',
        '+50,000 SPECTRUM BONUS • SOURCE READY',
        '#ffd400',
        'Prismatic Source is ready!',
        'oracle',
        'mode_prismatic_source'
      );
    } else if (count === 5) {
      this.triggerBonusVfx('combo', x, y, 192);
      this.awardPoints(12000, x, y, '#00e5ff', 'HALF BOARD!', true);
      this.uncoverNextClue(x, y);
    }
  }

  private uncoverNextClue(x: number, y: number): void {
    if (this.screen !== 'playing') return;
    const p = this.activePlayer;
    const nextIdx = p.cluesFound.findIndex((found) => !found);
    if (nextIdx === -1) return;

    p.cluesFound[nextIdx] = true;
    const clueText = SECRET_CLUE_LINES[nextIdx];
    const clueVo = SECRET_CLUE_VO[nextIdx];
    this.telemetry.lastClueText = `CLUE ${nextIdx + 1}/4`;
    this.audio.playCrystalChime();
    this.addPrismaticCharge(18);
    this.awardPoints(7500, x, y - 16, '#a855f7', `CLUE ${nextIdx + 1}/4!`);

    if (p.cluesFound.every(Boolean)) {
      this.triggerBonusVfx('major', 250, 420, 48);
      this.awardPoints(35000, 250, 420, '#ffd400', 'DISPERSION BONUS!', true);
      this.openVaultDoor(250, 420, false);
      this.triggerCallout(
        'ALL 4 CLUES SOLVED!',
        'VAULT OPEN • +35,000 DISPERSION BONUS',
        '#ffd400',
        'All four clues solved! The Vault stands wide open!',
        'oracle',
        'vault_open'
      );
    } else if (nextIdx === 0) {
      this.triggerCallout(`SECRET CLUE ${nextIdx + 1}/4`, clueText, '#a855f7', clueVo, 'oracle', 'secret_clue');
    } else {
      this.triggerCallout(`SECRET CLUE ${nextIdx + 1}/4`, clueText, '#a855f7');
    }
  }

  public startNextMission(): void {
    if (this.screen !== 'playing' || this.activeMission) return;
    const p = this.activePlayer;
    const def = MISSION_CATALOG[p.nextMissionIndex % MISSION_CATALOG.length];
    p.nextMissionIndex += 1;

    this.activeMission = {
      id: def.id,
      title: def.title,
      objective: def.objective,
      progress: 0,
      target: def.target,
      timeLeft: def.maxTime,
      maxTime: def.maxTime,
      reward: def.reward,
      color: def.color,
    };
    this.telemetry.activeMissionText = `${def.title} ${0}/${def.target}`;
    this.audio.playRockRiff();
    this.triggerCallout(`MISSION: ${def.title}`, def.objective, def.color, def.introVo, 'briefer', def.voClip);
  }

  private advanceMissionProgress(
    kind: 'switch' | 'ramp' | 'center_ramp' | 'sculpture' | 'portal',
    x: number,
    y: number
  ): void {
    const m = this.activeMission;
    if (!m || this.screen !== 'playing') return;

    let match = false;
    if (m.id === 'crystal_hurryup' && (kind === 'sculpture' || kind === 'center_ramp')) match = true;
    else if (m.id === 'spectrum_frenzy' && kind === 'switch') match = true;
    else if (m.id === 'ramp_rush' && (kind === 'ramp' || kind === 'center_ramp')) match = true;
    else if (m.id === 'guardian_awakening' && kind === 'sculpture') match = true;
    else if (m.id === 'portal_expedition' && kind === 'portal') match = true;

    if (!match) return;

    m.progress = Math.min(m.target, m.progress + 1);
    if (m.id === 'spectrum_frenzy') {
      this.awardPoints(1200, x, y, m.color, 'FRENZY!');
    }

    if (m.progress >= m.target) {
      const p = this.activePlayer;
      p.missionsCompleted += 1;
      const hurryScale = m.id === 'crystal_hurryup' ? 0.5 + 0.5 * (m.timeLeft / m.maxTime) : 1;
      const bonus = Math.round(m.reward * hurryScale);
      const completedTitle = m.title;
      this.activeMission = null;
      this.telemetry.activeMissionText = `MISSIONS: ${p.missionsCompleted}`;
      this.triggerBonusVfx('major', x, y, 118);
      this.addPrismaticCharge(24);
      this.awardPoints(bonus, x, y, '#39ff14', 'REFRACTION BONUS!', true);
      this.markModeObjectiveComplete(completedTitle, x, y);
      this.triggerCallout(
        `MISSION CLEAR • REFRACTION BONUS!`,
        `${completedTitle} +${bonus.toLocaleString()}`,
        '#39ff14'
      );
      if (p.missionsCompleted % 2 === 1) {
        this.uncoverNextClue(x, y);
      }
    }
  }

  private discoverHiddenCave(caveIndex: 0 | 1, x: number, y: number): void {
    if (this.screen !== 'playing') return;
    const p = this.activePlayer;
    const caveName = caveIndex === 0 ? 'CRYSTAL CAVERN' : 'OBSIDIAN GROTTO';
    const firstTime = !p.cavesDiscovered[caveIndex];
    p.cavesDiscovered[caveIndex] = true;
    this.recordBoardCollect(caveIndex === 0 ? 'crystalCavern' : 'obsidianGrotto', x, y);
    this.audio.playCrystalChime();
    const caveMult = this.activeModeId === 'crystal_cavern' ? 2.0 : 1.0;
    this.awardPoints(Math.round((firstTime ? 9500 : 4500) * caveMult), x, y, '#a855f7', `${caveName}!`, true);

    if (firstTime) {
      // Naturally activate Crystal Cavern mode when discovering a hidden cave (if not in Prismatic Source)
      if (!this.telemetry.prismaticSourceActive && this.activeModeId !== 'crystal_cavern') {
        this.setGameMode('crystal_cavern', false);
      }
      this.triggerCallout(
        `CAVE: ${caveName}`,
        'MISSION & CLUE UNLOCKED!',
        '#a855f7',
        'Crystal Cavern unlocked!',
        'oracle',
        'mode_crystal_cavern'
      );
      this.uncoverNextClue(x, y);
    }

    if (!this.activeMission) {
      this.startNextMission();
    }
  }

  private openVaultDoor(x: number, y: number, announce = true): void {
    const p = this.activePlayer;
    p.vaultRampHits = this.getVaultRampsRequired();
    p.vaultOpen = true;
    this.openTrapDoor('underground_vault', 999);
    this.lockFlash = 1.0;
    this.audio.playTrapDoorChime();
    this.spawnSparks(136, 472, '#39ff14', 24);
    this.shockwaves.push({
      x: 136,
      y: 472,
      radius: 12,
      maxRadius: 110,
      color: '#39ff14',
      life: 0.45,
      maxLife: 0.45,
    });
    if (announce) {
      this.triggerCallout(
        'VAULT OPEN!',
        `SHOOT VAULT → LOCK ${Math.min(3, p.locksLit + 1)}/3`,
        '#39ff14',
        'The Vault is open! Shoot the left trap door to lock the ball!',
        'briefer',
        'vault_open'
      );
    }
    this.refreshLockObjectiveText();
  }

  private registerVaultRampProgress(x: number, y: number, rampName: string, skipVoice = false): void {
    if (this.screen !== 'playing') return;
    const p = this.activePlayer;
    const req = this.getVaultRampsRequired();
    if (p.vaultOpen) {
      this.triggerCallout(
        rampName,
        'VAULT OPEN → LOCK BALL!',
        '#39ff14'
      );
      return;
    }

    p.vaultRampHits = Math.min(req, p.vaultRampHits + 1);
    const remaining = req - p.vaultRampHits;
    if (remaining <= 0) {
      this.openVaultDoor(x, y, !skipVoice);
    } else {
      // Pick warm human voiceover announcing either ramps hit or ramps left until multiball
      let rampClip: VoiceClipKey | undefined;
      if (!skipVoice && this.balls.length < 2) {
        if (p.locksLit >= 2) {
          // Final lock stage: call out ramps remaining until multiball!
          if (remaining === 3) rampClip = 'ramp_mb_3_left';
          else if (remaining === 2) rampClip = 'ramp_mb_2_left';
          else if (remaining === 1) rampClip = 'ramp_mb_1_left';
          else if (p.vaultRampHits === 1) rampClip = 'ramp_1';
          else if (p.vaultRampHits === 2) rampClip = 'ramp_2';
        } else {
          if (p.vaultRampHits === 1) rampClip = 'ramp_1';
          else if (p.vaultRampHits === 2) rampClip = 'ramp_2';
          else if (p.vaultRampHits === 3) rampClip = 'ramp_3';
          else if (remaining === 1) rampClip = 'ramp_4';
        }
      }
      const subtitle =
        p.locksLit >= 2
          ? `${remaining} RAMP${remaining > 1 ? 'S' : ''} LEFT → MULTIBALL!`
          : `${remaining} MORE RAMP${remaining > 1 ? 'S' : ''} → VAULT`;
      this.triggerCallout(
        `RAMP ${p.vaultRampHits}/${req}`,
        subtitle,
        '#ffd400',
        rampClip ? subtitle : undefined,
        'hype',
        rampClip
      );
    }
    this.refreshLockObjectiveText();
  }

  private addPortalCharge(amount: number): void {
    if (this.screen !== 'playing') return;
    const p = this.activePlayer;
    const wasCharged = p.portalCharge >= 100;
    const modeBoost = this.activeModeId === 'cyber_grid' ? 1.65 : 1.0;
    const mult = (1 + this.upgrades.portalMult * 0.25) * modeBoost;
    p.portalCharge = Math.min(100, p.portalCharge + amount * mult);
    if (!wasCharged && p.portalCharge >= 100) {
      this.audio.playTrapDoorChime();
      this.triggerCallout(
        'PORTALS CHARGED!',
        'ALPHA ↔ OMEGA READY',
        '#00e5ff'
      );
    }
  }

  private addPrismaticCharge(amount: number): void {
    if (
      this.screen !== 'playing' ||
      this.telemetry.prismaticSourceActive ||
      this.telemetry.wizardModeActive ||
      this.balls.length >= 2 ||
      this.telemetry.multiballMode !== 'none'
    ) {
      return;
    }
    const p = this.activePlayer;
    const wasReady = p.prismaticCharge >= 100;
    const scaled = Math.max(0.5, amount * 0.42);
    p.prismaticCharge = Math.min(100, p.prismaticCharge + scaled);
    if (!wasReady && p.prismaticCharge >= 100) {
      this.audio.playPrismaticSource();
      this.triggerCallout(
        'PRISMATIC SOURCE READY!',
        'CENTER RAMP OR [P] → 4-BALL!',
        '#ff2e93',
        'Prismatic Source is ready!',
        'oracle',
        'mode_prismatic_source'
      );
    }
    this.refreshLockObjectiveText();
  }

  /**
   * Ball Locks come strictly from the Underground Vault.
   */
  public advanceVaultLock(sourceLabel: string, x: number, y: number): boolean {
    if (this.screen !== 'playing') return false;
    const p = this.activePlayer;
    const vaultMult = this.activeModeId === 'vault_heist' ? 2.0 : 1.0;
    this.lockFlash = 1.0;
    this.addPrismaticCharge(18);
    this.spawnPrismaticBurst(x, y, 20, 120);

    if (this.balls.length >= 2 || this.telemetry.multiballMode !== 'none') {
      this.audio.playLockChime(Math.min(4, this.balls.length));
      this.awardPoints(Math.round(25000 * vaultMult), x, y, '#ffd400', 'REFRACTION BONUS!', true);
      this.triggerCallout(
        'VAULT REFRACTION BONUS!',
        `${sourceLabel} • SHOOT CRYSTAL JAWS FOR JACKPOT!`,
        '#ffd400'
      );
      return false;
    }

    p.locksLit = Math.min(3, p.locksLit + 1);
    this.audio.playLockChime(p.locksLit);

    if (p.locksLit === 1) {
      p.vaultOpen = false;
      p.vaultRampHits = 0;
      this.awardPoints(Math.round(5000 * vaultMult), x, y, '#00e5ff', 'LOCK 1!', true);
      this.triggerCallout(
        'BALL 1 LOCKED!',
        `HIT ${this.getVaultRampsRequired()} RAMPS → LOCK 2`,
        '#00e5ff',
        'Ball locked! Keep those ramps rolling!',
        'hype',
        'ball_locked'
      );
      this.refreshLockObjectiveText();
      return false;
    }

    if (p.locksLit === 2) {
      p.vaultOpen = false;
      p.vaultRampHits = 0;
      this.awardPoints(Math.round(8000 * vaultMult), x, y, '#ffd400', 'LOCK 2!', true);
      this.triggerCallout(
        'BALL 2 LOCKED!',
        `HIT ${this.getVaultRampsRequired()} RAMPS → MULTIBALL!`,
        '#ffd400',
        'Ball locked! One more for multiball!',
        'hype',
        'ball_locked'
      );
      this.refreshLockObjectiveText();
      return false;
    }

    p.locksLit = 0;
    p.vaultRampHits = 0;
    this.launchMultiball(3, 'trinity_3');
    return true;
  }

  public launchMultiball(targetBallCount: 2 | 3 | 4, mode?: MultiballMode): void {
    if (this.screen === 'title') {
      this.startNewGame();
    }
    const p = this.activePlayer;
    p.multiballCount += 1;

    for (const b of this.balls) {
      if (b.inPlunger) {
        b.inPlunger = false;
        b.hasBeenLaunched = true;
        b.vy = -1320;
        b.vx = -20;
      }
    }

    const chosenMode: MultiballMode =
      mode ?? (targetBallCount >= 4 ? 'quad_4' : targetBallCount === 3 ? 'trinity_3' : 'portal_2');
    this.telemetry.multiballMode = chosenMode;
    // No ball-saver during multiball — drained balls must stay drained
    this.telemetry.ballSaverTimer = 0;
    this.prismPulse = 1.1;
    this.lockFlash = 0.85;

    const needed = Math.max(0, targetBallCount - (this.balls.length + this.pendingBallLaunches.length));
    if (needed > 0) {
      this.telemetry.multiballBuildupTimer = MULTIBALL_BUILDUP_SEC;
    }
    for (let i = 0; i < needed; i++) {
      this.pendingBallLaunches.push({
        delay: MULTIBALL_BUILDUP_SEC + i * 0.42,
        fromPortal: i % 2 === 1,
      });
    }

    this.openTrapDoor('underground_vault', 20);
    this.openTrapDoor('mirror_hideaway', 20);
    this.openCreatureMouth(16, false);

    // Activate mode-matched Physics Modifier during multiball (brisk & challenging!)
    const modForMode: PhysicsModifierId =
      chosenMode === 'retro_wizard'
        ? 'hyper_gravity'
        : chosenMode === 'prismatic_source'
          ? 'super_elastic'
          : targetBallCount >= 3
            ? 'hyper_gravity'
            : 'turbo_flippers';
    this.setPhysicsModifier(modForMode, 18, false);
    const modParams = this.getPhysicsModParams();
    this.telemetry.multiballMultiplier = Math.min(8, Math.max(targetBallCount, this.balls.length) + Math.floor(this.multiballBonusMult));

    this.audio.playMultiballFanfare(targetBallCount);
    this.triggerImpactFeel({
      shake: 7.5,
      duration: 0.42,
      rumble: 0.85,
      rumbleDur: 0.68,
      recoilZ: -0.1,
      vibrate: [45, 30, 55, 30, 85],
      strongMag: 0.85,
      weakMag: 0.6,
    });
    this.spawnSparks(250, 530, '#ffd400', 26);
    this.shockwaves.push({
      x: 250,
      y: 530,
      radius: 20,
      maxRadius: 210,
      color: targetBallCount >= 4 ? '#ff2e93' : '#00e5ff',
      life: 0.65,
      maxLife: 0.65,
    });

    if (chosenMode === 'retro_wizard') {
      this.triggerCallout(
        '⚡ WIZARD MULTIBALL!',
        `GET READY (2s) • 4-BALL 5X • ${modParams.label}!`,
        '#ff2e93',
        'Multiball! Retro Wizard Mode engaged!',
        'hype',
        'multiball'
      );
      if (this.screen === 'playing') {
        this.audio.playVoiceClip('wizard_mode');
      }
    } else if (chosenMode === 'prismatic_source') {
      this.triggerCallout(
        '🌈 PRISMATIC MULTIBALL!',
        `GET READY (2s) • 4-BALL SOURCE • ${modParams.label}!`,
        '#ff2e93',
        'Multiball! Prismatic Source unleashed!',
        'oracle',
        'multiball'
      );
      if (this.screen === 'playing') {
        this.audio.playVoiceClip('mode_prismatic_source');
      }
    } else if (targetBallCount >= 4) {
      this.triggerCallout(
        '4-BALL QUAD MULTIBALL!',
        `GET READY (2s) • ${modParams.label} • SHOOT MOUTH FOR 8X!`,
        '#ff2e93',
        'Multiball! Keep your eyes on the flippers!',
        'hype',
        'multiball'
      );
    } else if (targetBallCount === 3) {
      this.triggerCallout(
        '3-BALL TRINITY MULTIBALL!',
        `GET READY (2s) • ${modParams.label} • RAMPS STACK MULT!`,
        '#39ff14',
        'Multiball! Keep your eyes on the flippers!',
        'hype',
        'multiball'
      );
    } else {
      this.triggerCallout(
        '2-BALL PORTAL MULTIBALL!',
        `GET READY (2s) • ${modParams.label} • CRYSTAL JAWS OPEN!`,
        '#00e5ff',
        'Multiball! Keep your eyes on the flippers!',
        'hype',
        'multiball'
      );
    }
    this.refreshLockObjectiveText();
  }

  public activateRetroWizardMode(force = false): void {
    if (this.screen === 'title') {
      this.startNewGame();
    }
    const p = this.activePlayer;
    const q = this.getWizardQualification(p);
    if (!force && !q.qualified && !this.telemetry.wizardModeActive) {
      this.triggerCallout(
        `WIZARD LOCKED • ${q.pct}%`,
        q.missingText,
        '#ff2e93'
      );
      return;
    }

    this.telemetry.wizardModeActive = true;
    this.telemetry.wizardModeTimer = 22;
    this.telemetry.wizardModeReady = false;
    this.telemetry.wizardJackpots = 0;
    this.telemetry.prismaticSourceActive = false;
    this.telemetry.prismaticSourceTimer = 0;
    this.remix.wireframeGrid = true;
    this.prismPulse = 1.6;
    this.resetSideLanePosts();
    this.audio.playWizardModeFanfare();
    this.launchMultiball(4, 'retro_wizard');
    this.triggerTopperShow('jackpot', 3.8);
    this.refreshLockObjectiveText();
    this.onModeChanged?.();
  }

  public triggerTopperShow(kind: 'jackpot' | 'easter_egg', duration = 3.4): void {
    // Easter egg show takes priority if currently running unless a fresh jackpot overrides with >= remaining time
    if (this.topperEventTimer > 0 && this.topperEventKind === 'easter_egg' && kind === 'jackpot') {
      this.topperEventTimer = Math.max(this.topperEventTimer, duration);
      this.topperEventDuration = Math.max(this.topperEventDuration, duration);
      return;
    }
    this.topperEventKind = kind;
    this.topperEventTimer = Math.max(this.topperEventTimer, duration);
    this.topperEventDuration = Math.max(this.topperEventDuration, duration);
    this.telemetry.topperEventKind = kind;
    this.telemetry.topperEventIntensity = 1.0;
  }

  public completeWizardVictory(): void {
    if (this.screen === 'title') {
      this.startNewGame();
      this.prismStartBurstElapsed = -1;
    }
    const p = this.activePlayer;
    const jpCount = Math.max(4, this.telemetry.wizardJackpots);
    this.telemetry.wizardJackpots = jpCount;
    this.telemetry.wizardModeActive = false;
    this.telemetry.wizardModeTimer = 0;
    p.wizardModeCount += 1;
    p.prismVictoryLit = true;
    p.modesCompleted = [];
    p.modeObjectiveCounts = {};
    p.wizardQualifiedNotified = false;
    this.telemetry.wizardProgress = 0;
    this.telemetry.wizardModeReady = false;
    this.telemetry.prismVictoryLit = true;
    this.telemetry.prismLightIntensity = 1.0;
    this.prismPulse = 1.8;
    const finishBonus = 40000 + jpCount * 5000;
    this.awardPoints(finishBonus, 250, 420, '#ffd400', 'WIZARD VICTORY!', true);
    this.triggerTopperShow('jackpot', 4.5);
    this.triggerCallout(
      '⚡ RETRO WIZARD COMPLETE!',
      `${jpCount} SURGES • +${finishBonus.toLocaleString()} DISPERSION BONUS`,
      '#ffd400',
      'Retro Wizard Mode complete! What a legendary run on Prismatic!',
      'hype',
      'wizard_complete'
    );
    this.onModeChanged?.();
  }

  private triggerBonusVfx(
    tier: BonusFanfareTier,
    x: number,
    y: number,
    hue: number,
    playAudio = true
  ): void {
    const intensity = tier === 'major' || tier === 'matrix' ? 1.15 : tier === 'multiplier' ? 1.05 : 0.92;
    if (playAudio) {
      this.audio.playBonusFanfare(tier, intensity);
    }
    this.bonusFlash = Math.min(1.4, Math.max(this.bonusFlash, tier === 'combo' ? 0.8 : 1.15));
    this.bonusFlashHue = hue;
    this.prismPulse = Math.max(this.prismPulse, tier === 'combo' ? 0.95 : 1.35);
    this.shockwaves.push({
      x,
      y,
      radius: 14,
      maxRadius: tier === 'combo' ? 74 : 108,
      color: `hsl(${hue}, 100%, 66%)`,
      life: tier === 'combo' ? 0.32 : 0.44,
      maxLife: tier === 'combo' ? 0.32 : 0.44,
    });
  }

  private resolvePopTargetHit(
    pt: PrismaticPopTargetEntity,
    idx: number,
    b: BallEntity,
    nx: number,
    ny: number,
    bumperMult: number
  ): void {
    pt.hits += 1;
    pt.hitFlash = 1.0;
    this.prismPulse = Math.max(this.prismPulse, pt.hits >= pt.maxHits ? 1.45 : 1.05);
    this.popTargetMomentum = Math.min(4, this.popTargetMomentum + 1);

    // Build momentum & bounce energy on each hit (2nd hit launches even harder before disappearing!)
    const incomingSpeed = Math.hypot(b.vx, b.vy);
    const momentumBonus = this.popTargetMomentum * 55;
    const isFinalHit = pt.hits >= pt.maxHits;
    const kickSpeed = Math.min(
      1180,
      Math.max(
        isFinalHit ? 720 : 590,
        incomingSpeed * (isFinalHit ? 1.32 : 1.22) + (isFinalHit ? 185 : 135) + momentumBonus
      ) * bumperMult
    );
    const tx = -ny;
    const ty = nx;
    const vt = b.vx * tx + b.vy * ty;
    b.vx = nx * kickSpeed + tx * vt * 0.28;
    b.vy = ny * kickSpeed + ty * vt * 0.28;

    const panX = (pt.x / TABLE_W) * 2 - 1;
    this.audio.playPopTargetHit(idx, isFinalHit, this.popTargetMomentum, panX);
    this.spawnPrismaticBurst(pt.x + nx * pt.radius, pt.y + ny * pt.radius, isFinalHit ? 20 : 12, pt.hue);
    this.shockwaves.push({
      x: pt.x,
      y: pt.y,
      radius: pt.radius,
      maxRadius: pt.radius + (isFinalHit ? 82 : 56),
      color: isFinalHit ? '#ffd400' : `hsl(${pt.hue}, 100%, 64%)`,
      life: isFinalHit ? 0.4 : 0.28,
      maxLife: isFinalHit ? 0.4 : 0.28,
    });
    if (isFinalHit) {
      // Crisp inner white-gold shatter ring pulse
      this.shockwaves.push({
        x: pt.x,
        y: pt.y,
        radius: pt.radius * 0.7,
        maxRadius: pt.radius + 42,
        color: '#ffffff',
        life: 0.22,
        maxLife: 0.22,
      });
    }

    const sciCatalog: { kind: 'prism' | 'wave' | 'refract' | 'spectrum'; label1: string; f1: string; label2: string; f2: string }[] = [
      { kind: 'prism', label1: 'REFRACT BOOST!', f1: 'n₁sinθ₁ = n₂sinθ₂', label2: 'PHOTON SHATTER!', f2: 'θc = 41.8° • MAX E' },
      { kind: 'spectrum', label1: 'DISPERSION +1', f1: 'λ = 488nm • +24% v', label2: 'SPECTRUM CLEAR!', f2: 'Δλ = 310nm • BURST' },
      { kind: 'refract', label1: 'MOMENTUM +1', f1: 'p = h/λ • SURGE', label2: 'PRISM COLLAPSE!', f2: 'E = hc/λ • +32% v' },
      { kind: 'wave', label1: 'WAVE RESONANCE', f1: 'λ = 532nm • LOCK', label2: 'CRITICAL REFLECT!', f2: 'I ∝ E₀² • VANISH!' },
    ];
    const sci = sciCatalog[idx % sciCatalog.length];
    const pts = isFinalHit ? 6000 + Math.round(this.popTargetMomentum * 1000) : 2500 + Math.round(this.popTargetMomentum * 500);
    this.awardPoints(
      pts,
      pt.x,
      pt.y - 14,
      isFinalHit ? '#ffd400' : `hsl(${pt.hue}, 100%, 66%)`,
      isFinalHit ? 'POP SHATTER' : 'POP TARGET',
      isFinalHit
    );
    this.pushScienceOverlay(
      sci.kind,
      isFinalHit ? sci.label2 : sci.label1,
      isFinalHit ? sci.f2 : sci.f1,
      isFinalHit ? '#ffd400' : `hsl(${pt.hue}, 100%, 70%)`,
      4.2
    );

    this.addPortalCharge(isFinalHit ? 14 : 8);
    this.addPrismaticCharge(isFinalHit ? 7 : 4);
    this.advanceMissionProgress('switch', pt.x, pt.y);

    if (isFinalHit) {
      pt.active = false;
      const anyLeft = this.popTargets.some((t) => t.active);
      if (!anyLeft) {
        this.popTargetRespawnTimer = 5.5;
        this.triggerBonusVfx('matrix', 250, 560, 48);
        this.awardPoints(20000, 250, 560, '#ffd400', 'PRISM MATRIX CLEAR!', true);
        this.triggerCallout(
          'PRISM MATRIX CLEARED!',
          'MAX MOMENTUM • +20,000 OPTICAL BONUS',
          '#00e5ff'
        );
      }
    }
  }

  public hitPopTargetTest(idx = 0): void {
    if (this.screen === 'title') {
      this.startNewGame();
      this.prismStartBurstElapsed = -1;
    }
    const pt = this.popTargets[idx % this.popTargets.length];
    if (!pt || !pt.active) return;
    const b = this.ball;
    b.inPlunger = false;
    b.hasBeenLaunched = true;
    b.x = pt.x;
    b.y = pt.y - pt.radius - b.radius;
    b.vx = 180;
    b.vy = 420;
    this.resolvePopTargetHit(pt, idx % this.popTargets.length, b, 0, -1, 1.0);
  }

  public activatePrismaticSource(force = false): void {
    if (this.screen === 'title') {
      this.startNewGame();
    }
    const p = this.activePlayer;
    if (!force && p.prismaticCharge < 100 && !this.telemetry.prismaticSourceActive) {
      this.triggerCallout(
        `SOURCE ${Math.round(p.prismaticCharge)}%`,
        'CHARGE TO 100%',
        '#a855f7'
      );
      return;
    }

    p.prismaticCharge = 0;
    this.activeModeId = 'prismatic_source';
    this.telemetry.activeModeId = 'prismatic_source';
    this.remix.backglassId = 'summit_spectrum';
    this.remix.cityId = 'summit_spectrum';
    this.remix.artStyleId = 'prism_chrome';
    this.telemetry.prismaticSourceActive = true;
    this.telemetry.prismaticSourceTimer = 25;
    this.audio.playPrismaticSource();
    this.launchMultiball(4, 'prismatic_source');
    this.markModeObjectiveComplete('PRISMATIC SOURCE', 250, 420);
    this.refreshLockObjectiveText();
    this.onModeChanged?.();
  }

  private spawnMultiballExtra(fromPortal: boolean): void {
    if (this.balls.length >= 4) return;
    if (fromPortal) {
      const pt = this.portals[this.balls.length % 2];
      const angle = pt.exitAngle + (Math.random() - 0.5) * 0.35;
      const spd = 760;
      const spawnX = Math.max(42, Math.min(PLUNGER_LEFT_WALL - 36, pt.x + Math.cos(angle) * (pt.radius + BALL_RADIUS * 0.35)));
      const spawnY = Math.max(64, Math.min(760, pt.y + Math.sin(angle) * (pt.radius + BALL_RADIUS * 0.35)));
      this.balls.push({
        id: this.nextBallId++,
        x: spawnX,
        y: spawnY,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        radius: BALL_RADIUS,
        inPlunger: false,
        hasBeenLaunched: true,
        laneReentryTimer: 0,
        stuckTimer: 0,
        pocketTimer: 0,
        anchorX: spawnX,
        anchorY: spawnY,
        elevation: 0,
        activeRampId: null,
        rampT: 0,
        rampSpeed: 0,
        rampAwarded: false,
        rampCooldown: 0,
        trappedDoorId: null,
        trapTimer: 0,
        portalCooldown: 1.5,
        magneticHoldCooldown: 0,
        trail: [],
      });
      pt.flash = 1;
      this.audio.playPortalWarp();
      this.spawnSparks(pt.x, pt.y, `hsl(${pt.hue}, 100%, 62%)`, 20);
    } else {
      const nb = this.createPlungerBall();
      nb.inPlunger = false;
      nb.hasBeenLaunched = true;
      nb.vy = -(1240 + Math.random() * 220);
      nb.vx = -22 + (Math.random() - 0.5) * 28;
      this.balls.push(nb);
      this.audio.playAutoPlungerSolenoid();
      this.telemetry.autoLaunchFlash = 0.85;
      this.spawnSparks(nb.x, nb.y, '#39ff14', 18);
    }
  }

  private updateFlipperPower(): void {
    const modFlipMult = this.getPhysicsModParams().flipperMult;
    if (this.telemetry.wizardModeActive) {
      this.telemetry.flipperPowerMode = 'PRISMATIC';
      this.telemetry.flipperPowerMult = Number(Math.min(1.55, 1.38 * modFlipMult).toFixed(2));
    } else if (this.telemetry.prismaticSourceActive) {
      this.telemetry.flipperPowerMode = 'PRISMATIC';
      this.telemetry.flipperPowerMult = Number(Math.min(1.5, 1.32 * modFlipMult).toFixed(2));
    } else if (this.balls.length >= 2 || this.activePhysicsModifier === 'turbo_flippers') {
      this.telemetry.flipperPowerMode = 'OVERDRIVE';
      this.telemetry.flipperPowerMult = Number(Math.min(1.42, (this.balls.length >= 4 ? 1.24 : 1.18) * modFlipMult).toFixed(2));
    } else if (this.telemetry.comboChain >= 2 || this.activeModeId === 'prism_rush') {
      this.telemetry.flipperPowerMode = 'COMBO';
      this.telemetry.flipperPowerMult = Number(Math.min(1.26, (1.08 + this.telemetry.comboChain * 0.025) * modFlipMult).toFixed(2));
    } else {
      this.telemetry.flipperPowerMode = 'STANDARD';
      this.telemetry.flipperPowerMult = Number(modFlipMult.toFixed(2));
    }
  }

  private refreshLockObjectiveText(): void {
    const p = this.activePlayer;
    const req = this.getVaultRampsRequired();
    const mode = getGameModeById(this.activeModeId);
    const modParams = this.getPhysicsModParams();

    const wq = this.getWizardQualification(p);
    this.telemetry.wizardProgress = wq.modes;
    this.telemetry.wizardModeReady = wq.qualified && !this.telemetry.wizardModeActive;
    if (wq.qualified && !p.wizardQualifiedNotified && !this.telemetry.wizardModeActive && this.screen === 'playing') {
      this.checkWizardQualificationNotice();
    }
    this.telemetry.mouthOpen = this.centerpiece.mouthOpen;
    this.telemetry.physicsModifier = this.activePhysicsModifier;
    this.telemetry.physicsModifierLabel = modParams.label;
    this.telemetry.multiballMultiplier = this.balls.length >= 2 ? Math.min(8, this.balls.length + Math.floor(this.multiballBonusMult)) : 1;

    // Extra Ball Status Text
    if (p.extraBallsEarned >= 2) {
      this.telemetry.extraBallStatusText = `★ EB MAX (${p.extraBallsEarned}/2)`;
    } else if (p.ebLit && p.ebWindowTimer > 0) {
      this.telemetry.extraBallStatusText = `★ MOUTH ${Math.ceil(p.ebWindowTimer)}s!`;
    } else {
      const banksDone = (p.ebEvoDone ? 1 : 0) + (p.ebBallsDone ? 1 : 0) + (p.ebSteelDone ? 1 : 0);
      if (banksDone < 3) {
        this.telemetry.extraBallStatusText = `EB: ${banksDone}/3 BANKS`;
      } else {
        const reqStreak = 3 + p.extraBallsEarned;
        this.telemetry.extraBallStatusText = `EB: RAMP ${p.ebRampStreak}/${reqStreak}`;
      }
    }

    if (this.telemetry.wizardModeActive) {
      this.telemetry.activeMissionText = `⚡ RETRO WIZARD • ${this.telemetry.wizardJackpots} JACKPOTS`;
    } else if (this.activeMission) {
      const m = this.activeMission;
      this.telemetry.activeMissionText = `${m.title} ${m.progress}/${m.target} • ${Math.ceil(m.timeLeft)}s`;
    } else {
      this.telemetry.activeMissionText = `${mode.icon} ${mode.name} • ${mode.ruleTag}`;
    }

    if (p.ebLit && p.ebWindowTimer > 0) {
      this.telemetry.lockObjectiveText = `★ EXTRA BALL LIT (${Math.ceil(p.ebWindowTimer)}s) • SHOOT OPEN MOUTH! ★`;
    } else if (this.telemetry.wizardModeActive) {
      this.telemetry.lockObjectiveText = `⚡ WIZARD ${Math.ceil(this.telemetry.wizardModeTimer)}s • ${this.telemetry.multiballMultiplier}X • ${modParams.label}`;
    } else if (this.telemetry.wizardModeReady) {
      this.telemetry.lockObjectiveText = '⚡ WIZARD QUALIFIED! SHOOT VAULT / MOUTH OR [W]!';
    } else if (this.meteorStorm.active) {
      this.telemetry.lockObjectiveText = `☄️ METEOR STORM ${Math.ceil(this.meteorStorm.timer)}s • x${this.meteorStorm.stormCombo}`;
    } else if (this.telemetry.skillShotActive && this.balls.some((b) => b.inPlunger)) {
      const laneLetter = ['E', 'V', 'O'][this.telemetry.skillShotLane] || 'V';
      this.telemetry.lockObjectiveText = `SKILL SHOT: AIM LANE [${laneLetter}]`;
    } else if (this.telemetry.prismaticSourceActive) {
      this.telemetry.lockObjectiveText = `PRISMATIC SOURCE ${Math.ceil(this.telemetry.prismaticSourceTimer)}s • ${this.telemetry.multiballMultiplier}X • ${modParams.label}`;
    } else if (this.balls.length >= 2) {
      this.telemetry.lockObjectiveText = `${this.balls.length}-BALL • ${this.telemetry.multiballMultiplier}X MULT • ${modParams.label}`;
    } else if (this.centerpiece.mouthOpen) {
      this.telemetry.lockObjectiveText = `MOUTH OPEN (${Math.ceil(this.centerpiece.mouthOpenTimer)}s) • SHOOT CENTER!`;
    } else if (p.prismaticCharge >= 100) {
      this.telemetry.lockObjectiveText = 'SOURCE READY • [P] OR RAMP!';
    } else if (p.vaultOpen) {
      this.telemetry.lockObjectiveText = `VAULT OPEN • LOCK ${Math.min(3, p.locksLit + 1)}/3`;
    } else {
      this.telemetry.lockObjectiveText = `${mode.icon} ${mode.shortName} • RAMPS ${p.vaultRampHits}/${req} • ${this.telemetry.extraBallStatusText}`;
    }
  }

  public step(dt: number): void {
    const clampedDt = Math.min(dt, 0.05);
    this.time += clampedDt;
    this.prismPulse = Math.max(0, this.prismPulse - clampedDt * 2.2);
    this.magnetFlash = Math.max(0, this.magnetFlash - clampedDt * 2.5);
    this.lockFlash = Math.max(0, this.lockFlash - clampedDt * 2.0);
    this.centerpiece.hitFlash = Math.max(0, this.centerpiece.hitFlash - clampedDt * 3.2);
    this.telemetry.autoLaunchFlash = Math.max(0, this.telemetry.autoLaunchFlash - clampedDt * 2.8);

    // Update start-of-game ~1s prismatic light burst & continuous victory prism glow
    let startBurstIntensity = 0;
    if (this.screen === 'playing' && this.prismStartBurstElapsed >= 0) {
      this.prismStartBurstElapsed += clampedDt;
      const e = this.prismStartBurstElapsed;
      // Arrival camera sweeps up onto the playfield around 1.65s -> 1.15s vivid burst (~1s peak), then settles cleanly to 0
      const burstStart = 1.65;
      const burstPeakIn = 1.85;
      const burstPeakOut = 2.55;
      const burstEnd = 2.85;
      if (e >= burstStart && e < burstEnd) {
        if (e < burstPeakIn) {
          const u = (e - burstStart) / (burstPeakIn - burstStart);
          startBurstIntensity = u * u * (3 - 2 * u);
        } else if (e <= burstPeakOut) {
          startBurstIntensity = 1.0;
        } else {
          const u = 1 - (e - burstPeakOut) / (burstEnd - burstPeakOut);
          startBurstIntensity = u * u * (3 - 2 * u);
        }
      } else if (e >= burstEnd) {
        this.prismStartBurstElapsed = -1;
      }
    }
    const victoryLit =
      this.screen === 'gameover'
        ? this.players.some((pl) => pl.prismVictoryLit)
        : this.activePlayer.prismVictoryLit;
    this.telemetry.prismVictoryLit = victoryLit;
    this.telemetry.prismLightIntensity = victoryLit ? 1.0 : startBurstIntensity;

    // Update dynamic topper light-show timer (jackpots & easter eggs)
    if (this.topperEventTimer > 0) {
      this.topperEventTimer = Math.max(0, this.topperEventTimer - clampedDt);
      const fadeOut = Math.min(1, this.topperEventTimer / 0.55);
      this.telemetry.topperEventKind = this.topperEventKind;
      this.telemetry.topperEventIntensity = fadeOut;
      if (this.topperEventTimer <= 0) {
        this.topperEventKind = 'none';
        this.topperEventDuration = 0;
        this.telemetry.topperEventKind = 'none';
        this.telemetry.topperEventIntensity = 0;
      }
    } else {
      this.telemetry.topperEventKind = 'none';
      this.telemetry.topperEventIntensity = 0;
    }

    // Spacious ball-end & game-over breathing room timers
    if (this.ballEndPauseTimer > 0) {
      this.ballEndPauseTimer = Math.max(0, this.ballEndPauseTimer - clampedDt);
      if (this.ballEndPauseTimer === 0 && this.screen === 'playing') {
        this.completeBallTransition();
      }
    }
    if (this.gameOverDelayTimer > 0) {
      this.gameOverDelayTimer = Math.max(0, this.gameOverDelayTimer - clampedDt);
      if (this.gameOverDelayTimer === 0 && this.screen === 'playing') {
        this.finishGame(true);
      }
    }

    // Progressive Clear Table Wireframe Mode: gradually strips away artwork & interface toward endgame / end-of-game
    let targetClear = 0;
    if (this.remix.clearTableMode) {
      targetClear = 1.0;
    } else if (this.screen === 'gameover' || this.gameOverDelayTimer > 0) {
      targetClear = 1.0;
    } else if (this.screen === 'playing') {
      const p = this.activePlayer;
      const ballFrac = Math.max(0, Math.min(1, (p.ball - 1) / Math.max(1, p.maxBalls)));
      const wizFrac = Math.max(0, Math.min(1, this.telemetry.wizardProgress / 100));
      const climaxBoost = this.telemetry.wizardModeActive ? 0.35 : this.telemetry.prismaticSourceActive ? 0.22 : 0;
      targetClear = Math.min(0.86, ballFrac * 0.56 + wizFrac * 0.28 + climaxBoost);
    }
    const clearRate = this.remix.clearTableMode || this.gameOverDelayTimer > 0 ? 1.8 : 1.1;
    this.clearTableProgress += (targetClear - this.clearTableProgress) * Math.min(1, clampedDt * clearRate);
    if (Math.abs(targetClear - this.clearTableProgress) < 0.002) {
      this.clearTableProgress = targetClear;
    }

    // Decay mitred chrome rail impact pulses & bonus flash VFX
    this.railFlashLeft = Math.max(0, this.railFlashLeft - clampedDt * 5.2);
    this.railFlashRight = Math.max(0, this.railFlashRight - clampedDt * 5.2);
    this.bonusFlash = Math.max(0, this.bonusFlash - clampedDt * 2.1);
    for (let i = this.railImpacts.length - 1; i >= 0; i--) {
      const ri = this.railImpacts[i];
      ri.life -= clampedDt;
      if (ri.life <= 0) this.railImpacts.splice(i, 1);
    }

    // Update bottom-half prismatic pop-up targets (smooth pop-up/retract, flash decay & full-clear respawn)
    this.popTargetMomentum = Math.max(0, this.popTargetMomentum - clampedDt * 0.22);
    for (const pt of this.popTargets) {
      pt.hitFlash = Math.max(0, pt.hitFlash - clampedDt * 3.4);
      const targetPop = pt.active ? 1 : 0;
      pt.popAnim += (targetPop - pt.popAnim) * Math.min(1, clampedDt * 12);
    }
    if (this.popTargetRespawnTimer > 0) {
      this.popTargetRespawnTimer -= clampedDt;
      if (this.popTargetRespawnTimer <= 0) {
        this.popTargetRespawnTimer = 0;
        for (const pt of this.popTargets) {
          pt.hits = 0;
          pt.active = true;
          pt.hitFlash = 0.85;
        }
        this.audio.playPopTargetRespawn();
      }
    }

    // Update both Left & Right 3D Orbit Spinners + Shot Multiplier / Combo Timers
    if (this.shotMultTimer > 0) {
      this.shotMultTimer = Math.max(0, this.shotMultTimer - clampedDt);
      if (this.shotMultTimer === 0) this.shotMultiplier = 1;
    }
    if (this.rampComboTimer > 0) {
      this.rampComboTimer = Math.max(0, this.rampComboTimer - clampedDt);
      if (this.rampComboTimer === 0) {
        this.lastRampId = null;
        this.rampsHitInCombo.clear();
      }
    }
    if (this.twinSpinnerTimer > 0) {
      this.twinSpinnerTimer = Math.max(0, this.twinSpinnerTimer - clampedDt);
      if (this.twinSpinnerTimer === 0) this.lastSpinnerSide = null;
    }

    const spinners: { sp: SpinnerEntity; color: string }[] = [
      { sp: this.spinner, color: '#00e5ff' },
      { sp: this.rightSpinner, color: '#ff2e93' },
    ];
    for (const { sp, color } of spinners) {
      sp.flash = Math.max(0, sp.flash - clampedDt * 3.5);
      sp.hitCooldown = Math.max(0, sp.hitCooldown - clampedDt);
      if (Math.abs(sp.angularVel) > 0.2) {
        const deltaAngle = sp.angularVel * clampedDt;
        sp.angle += deltaAngle;
        sp.tickAccum += Math.abs(deltaAngle);
        sp.angularVel *= Math.pow(0.955, clampedDt * 60);
        while (sp.tickAccum >= Math.PI) {
          sp.tickAccum -= Math.PI;
          sp.totalSpins += 1;
          sp.flash = 0.85;
          if (this.screen === 'playing') {
            const isNeon = this.activeModeId === 'neon_overdrive';
            const spinPts = (isNeon ? 750 : 250) * this.shotMultiplier;
            this.audio.playSpinnerTick(Math.abs(sp.angularVel) / 28);
            this.awardPoints(spinPts, sp.x, sp.y - 14, isNeon ? '#ff7b00' : color, 'SPINNER');
            this.addPortalCharge(2);
            this.addPrismaticCharge(1);
          }
        }
      } else {
        sp.angularVel = 0;
      }
    }

    // Dynamic damped camera/cabinet shake + low-frequency rumble + recoil recovery
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - clampedDt);
      const frac = this.shakeDuration > 0 ? this.shakeTimer / this.shakeDuration : 0;
      const amp = this.shakeIntensity * frac * frac;
      const oscA = Math.sin(this.time * 58);
      const oscB = Math.cos(this.time * 47 + 1.1);
      this.shakeX = (this.shakeDirX * 0.55 + oscA * 0.85) * amp;
      this.shakeY = (this.shakeDirY * 0.45 + oscB * 0.75) * amp;
      this.shakeRoll = oscA * amp * 0.0028;
      if (this.shakeTimer === 0) {
        this.shakeIntensity = 0;
        this.shakeX = 0;
        this.shakeY = 0;
        this.shakeRoll = 0;
      }
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
      this.shakeRoll = 0;
    }

    if (this.rumbleTimer > 0) {
      this.rumbleTimer = Math.max(0, this.rumbleTimer - clampedDt);
      const rAmp = this.rumbleIntensity * Math.min(1, this.rumbleTimer * 3.5);
      this.shakeX += Math.sin(this.time * 74) * rAmp * 2.2;
      this.shakeY += Math.cos(this.time * 66) * rAmp * 1.8;
      this.shakeRoll += Math.sin(this.time * 52) * rAmp * 0.0022;
      if (this.rumbleTimer === 0) {
        this.rumbleIntensity = 0;
      }
    }
    this.cabinetRecoilZ *= Math.max(0, 1 - clampedDt * 16);

    if (this.callout) {
      this.callout.timer -= clampedDt;
      if (this.callout.timer <= 0) this.callout = null;
    }

    if (this.activeScienceOverlay && this.activeScienceOverlay.timer > 0) {
      this.activeScienceOverlay.timer = Math.max(0, this.activeScienceOverlay.timer - clampedDt);
    }
    for (const entry of this.scoreFeed) {
      entry.age += clampedDt;
    }

    // Decay visual flashes
    for (const b of this.bumpers) b.hitFlash = Math.max(0, b.hitFlash - clampedDt * 4);
    for (const t of this.targets) t.hitFlash = Math.max(0, t.hitFlash - clampedDt * 4);
    for (const r of this.rollovers) {
      r.flash = Math.max(0, r.flash - clampedDt * 3);
      r.cooldown = Math.max(0, r.cooldown - clampedDt);
    }
    for (const rm of this.ramps) rm.flash = Math.max(0, rm.flash - clampedDt * 2.5);
    for (const sl of this.slingshots) sl.flash = Math.max(0, sl.flash - clampedDt * 4.5);
    for (const bp of this.bouncerPosts) bp.hitFlash = Math.max(0, bp.hitFlash - clampedDt * 5.0);
    for (const post of this.sideLanePosts) {
      post.hitFlash = Math.max(0, post.hitFlash - clampedDt * 3.5);
      const targetAnim = post.active ? 1 : 0;
      post.retractAnim += (targetAnim - post.retractAnim) * Math.min(1, clampedDt * 14);
    }
    for (const td of this.trapDoors) {
      td.flash = Math.max(0, td.flash - clampedDt * 3);
      if (td.open && td.openTimer < 500) {
        td.openTimer -= clampedDt;
        if (td.openTimer <= 0) {
          td.open = false;
          if (td.id === 'underground_vault') {
            this.activePlayer.vaultOpen = false;
          }
        }
      }
    }
    for (const pt of this.portals) {
      pt.spin += clampedDt * (this.activePlayer.portalCharge >= 100 || this.telemetry.prismaticSourceActive || this.telemetry.wizardModeActive ? 5.2 : 1.4);
      pt.flash = Math.max(0, pt.flash - clampedDt * 3);
    }
    // Lorentz Flux Trap magnetic hold spin, cooldown & orphan-ball failsafe
    const mh = this.magneticHold;
    if (mh.capturedBallId !== null && !this.balls.some((ball) => ball.id === mh.capturedBallId)) {
      this.resetMagneticHold();
    }
    mh.spin += clampedDt * (mh.capturedBallId !== null ? 9.5 + mh.chargeRatio * 11.5 : 1.9);
    mh.pulse = Math.max(0, mh.pulse - clampedDt * 2.6);
    if (mh.cooldown > 0) mh.cooldown = Math.max(0, mh.cooldown - clampedDt);

    // Particles, popups, shockwaves
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * clampedDt;
      pt.y += pt.vy * clampedDt;
      pt.vy += 260 * clampedDt;
      pt.life -= clampedDt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.y -= 34 * clampedDt;
      pop.life -= clampedDt;
      if (pop.life <= 0) this.popups.splice(i, 1);
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= clampedDt;
      const prog = 1 - Math.max(0, sw.life / sw.maxLife);
      sw.radius = sw.maxRadius * prog;
      if (sw.life <= 0) this.shockwaves.splice(i, 1);
    }

    // Video Mode pauses table ball physics while running fourth-wall mini-game
    if (this.videoMode.active) {
      updateVideoMode(
        this.videoMode,
        clampedDt,
        this.flippers[0].pressed,
        this.flippers[1].pressed,
        (pts) => {
          this.audio.playRollover(Math.floor(Math.random() * 3));
          this.awardPoints(pts, TABLE_W * 0.5, TABLE_H * 0.45, '#39ff14', 'PRISM CORE');
        },
        () => {
          this.audio.playNudge(false);
          this.shakeTimer = 0.14;
          this.shakeX = 5;
        },
        (total) => {
          this.triggerCallout(
            'VIDEO MODE COMPLETE',
            `+${total.toLocaleString()} REFLECTION BONUS`,
            '#39ff14'
          );
          this.onProgressPersist();
        }
      );
      return;
    }

    // Timers & pending multiball launches during playing
    if (this.screen === 'playing') {
      if (this.activeMission) {
        this.activeMission.timeLeft -= clampedDt;
        if (this.activeMission.timeLeft <= 0) {
          const expiredTitle = this.activeMission.title;
          this.activeMission = null;
          this.triggerCallout('MISSION TIMED OUT', expiredTitle, '#ff7b00');
        }
      }
      if (this.telemetry.comboTimer > 0) {
        this.telemetry.comboTimer -= clampedDt;
        if (this.telemetry.comboTimer <= 0) {
          this.telemetry.comboChain = 0;
          if (!this.activePlayer.ebLit) {
            this.activePlayer.ebRampStreak = 0;
          }
        }
      }
      // Centerpiece Creature Mouth timer & chomp decay
      const cp = this.centerpiece;
      if (cp.mouthChompTimer > 0) {
        cp.mouthChompTimer = Math.max(0, cp.mouthChompTimer - clampedDt);
      }
      if (cp.mouthOpen) {
        const keepOpen = this.balls.length >= 2 || this.activePlayer.ebLit;
        if (!keepOpen) {
          cp.mouthOpenTimer -= clampedDt;
          if (cp.mouthOpenTimer <= 0) {
            cp.mouthOpen = false;
            cp.mouthOpenTimer = 0;
          }
        }
      }
      // Ultra-Rare Extra Ball tight window timer
      if (this.activePlayer.ebLit && this.activePlayer.ebWindowTimer > 0) {
        this.activePlayer.ebWindowTimer -= clampedDt;
        if (this.activePlayer.ebWindowTimer <= 0) {
          this.activePlayer.ebLit = false;
          this.activePlayer.ebWindowTimer = 0;
          this.activePlayer.ebRampStreak = 0;
          this.triggerCallout('EXTRA BALL WINDOW EXPIRED', 'CHAIN RAMPS TO RE-LIGHT!', '#ff7b00');
        }
      }
      // Active Physics Modifier timer
      if (this.activePhysicsModifier !== 'none' && this.physicsModifierTimer > 0) {
        if (this.balls.length <= 1 && !this.telemetry.prismaticSourceActive && !this.telemetry.wizardModeActive) {
          this.physicsModifierTimer -= clampedDt;
          if (this.physicsModifierTimer <= 0) {
            this.activePhysicsModifier = 'none';
            this.physicsModifierTimer = 0;
          }
        }
      }
      if (this.telemetry.wizardModeActive) {
        this.telemetry.wizardModeTimer -= clampedDt;
        if (this.telemetry.wizardModeTimer <= 0) {
          const jpCount = this.telemetry.wizardJackpots;
          this.telemetry.wizardModeActive = false;
          this.telemetry.wizardModeTimer = 0;
          const p = this.activePlayer;
          p.wizardModeCount += 1;
          p.prismVictoryLit = true;
          p.modesCompleted = [];
          p.modeObjectiveCounts = {};
          p.wizardQualifiedNotified = false;
          this.telemetry.wizardProgress = 0;
          this.telemetry.wizardModeReady = false;
          this.telemetry.prismVictoryLit = true;
          this.telemetry.prismLightIntensity = 1.0;
          this.prismPulse = 1.8;
          if (this.balls.length <= 1) {
            this.telemetry.multiballMode = 'none';
          }
          const finishBonus = 40000 + jpCount * 5000;
          this.awardPoints(finishBonus, 250, 420, '#ffd400', 'WIZARD VICTORY!', true);
          this.triggerTopperShow('jackpot', 4.5);
          this.triggerCallout(
            '⚡ RETRO WIZARD COMPLETE!',
            `${jpCount} SURGES • +${finishBonus.toLocaleString()} DISPERSION BONUS`,
            '#ffd400',
            'Retro Wizard Mode complete! What a legendary run on Prismatic!',
            'hype',
            'wizard_complete'
          );
          this.onModeChanged?.();
        }
      }
      if (this.telemetry.prismaticSourceActive) {
        this.telemetry.prismaticSourceTimer -= clampedDt;
        if (this.telemetry.prismaticSourceTimer <= 0) {
          this.telemetry.prismaticSourceActive = false;
          this.telemetry.prismaticSourceTimer = 0;
          if (this.balls.length <= 1) {
            this.telemetry.multiballMode = 'none';
          }
          this.triggerCallout('SOURCE COMPLETE', 'HIT RAMPS → VAULT', '#00e5ff');
        }
      }
      if (this.telemetry.multiballBuildupTimer > 0) {
        this.telemetry.multiballBuildupTimer = Math.max(0, this.telemetry.multiballBuildupTimer - clampedDt);
      }
      if (this.pendingBallLaunches.length > 0) {
        for (let i = this.pendingBallLaunches.length - 1; i >= 0; i--) {
          this.pendingBallLaunches[i].delay -= clampedDt;
          if (this.pendingBallLaunches[i].delay <= 0) {
            const job = this.pendingBallLaunches.splice(i, 1)[0];
            this.spawnMultiballExtra(Boolean(job.fromPortal));
          }
        }
      }
      const isMbNow =
        this.balls.length > 1 ||
        this.pendingBallLaunches.length > 0 ||
        this.telemetry.multiballMode !== 'none';
      const ballExitedShooterLane = this.balls.some(
        (b) => !b.inPlunger && b.hasBeenLaunched && b.x < PLUNGER_LEFT_WALL - 8
      );
      if (isMbNow) {
        this.telemetry.ballSaverTimer = 0;
      } else if (!this.ballSaveStartedForBall && ballExitedShooterLane) {
        // Start Ball Save for the first 5 seconds (up to 5.9s with upgrades) once the ball enters active play
        this.ballSaveStartedForBall = true;
        this.telemetry.ballSaverTimer = Math.min(6.0, BALL_SAVE_DURATION_SEC + this.upgrades.ballSaver * 0.3);
      } else if (this.ballSaveStartedForBall && this.telemetry.ballSaverTimer > 0) {
        this.telemetry.ballSaverTimer = Math.max(0, this.telemetry.ballSaverTimer - clampedDt);
      }
      // Skill shot timer counts down once the ball is launched into play
      if (this.telemetry.skillShotActive && !this.balls.some((b) => b.inPlunger)) {
        this.skillShotTimer -= clampedDt;
        if (this.skillShotTimer <= 0) {
          this.telemetry.skillShotActive = false;
          this.skillShotTimer = 0;
          this.activePlayer.skillShotStreak = 0;
        }
      }
      if (this.plungerCharging && this.balls.some((b) => b.inPlunger)) {
        const wasInSweet =
          this.plungerPull >= SKILL_SHOT_SWEET_MIN && this.plungerPull <= SKILL_SHOT_SWEET_MAX;
        // Responsive readable charge rate with a gentle precision ease inside the gold sweet spot (~330ms window)
        const chargeRate = wasInSweet ? 0.48 : 0.64;
        this.plungerPull += clampedDt * chargeRate * this.plungerOscDir;
        if (this.plungerPull >= 1) {
          this.plungerPull = 1;
          this.plungerOscDir = -1;
        } else if (this.plungerPull <= 0.16) {
          this.plungerPull = 0.16;
          this.plungerOscDir = 1;
        }
        const nowInSweet =
          this.plungerPull >= SKILL_SHOT_SWEET_MIN && this.plungerPull <= SKILL_SHOT_SWEET_MAX;
        if (nowInSweet && !wasInSweet) {
          this.audio.playSkillShotSweetTick();
        }
      }
      this.updateMeteorStorm(clampedDt);
    } else if (this.screen === 'title') {
      this.flippers[0].pressed = this.balls.some((b) => b.y > 720 && b.x < 250 && b.vy > 0);
      this.flippers[1].pressed = this.balls.some((b) => b.y > 720 && b.x >= 250 && b.vy > 0);
      // Demo mouth opening periodically on title screen so players see the animated creature jaw!
      this.centerpiece.mouthOpen = Math.sin(this.time * 0.8) > 0.25;
    }

    // Smoothly animate creature jaw open/chomp state
    const jawTarget = this.centerpiece.mouthChompTimer > 0.35
      ? 0.15 // chomp down on swallowed ball!
      : this.centerpiece.mouthOpen
        ? 1.0
        : 0.0;
    this.centerpiece.mouthOpenAnim += (jawTarget - this.centerpiece.mouthOpenAnim) * Math.min(1, clampedDt * 10);

    this.updateFlipperPower();
    this.refreshLockObjectiveText();

    // High-precision 12x sub-stepped physics for realistic virtual pinball feel & zero tunneling
    const substeps = 12;
    const subDt = clampedDt / substeps;
    for (let s = 0; s < substeps; s++) {
      this.stepPhysics(subDt);
    }

    // Global Ball Integrity & Portal-Warp Recovery Failsafe: guarantee no ball is ever lost, NaN, or stuck invisible
    for (const b of this.balls) {
      if (b.trappedDoorId && (!Number.isFinite(b.trapTimer) || b.trapTimer > 4.0)) {
        b.trapTimer = 0.45;
      }
      if (b.activeRampId && (!this.ramps.some((r) => r.id === b.activeRampId) || !Number.isFinite(b.rampT))) {
        b.activeRampId = null;
        b.elevation = 0;
        b.rampT = 0;
        b.rampSpeed = 0;
      }
      const badCoords =
        !Number.isFinite(b.x) ||
        !Number.isFinite(b.y) ||
        !Number.isFinite(b.vx) ||
        !Number.isFinite(b.vy) ||
        (!b.inPlunger && (b.x < 6 || b.x > TABLE_W - 2 || b.y < 6));
      if (badCoords) {
        b.inPlunger = false;
        b.trappedDoorId = null;
        b.activeRampId = null;
        b.elevation = 0;
        b.x = 250;
        b.y = 340;
        b.vx = (Math.random() - 0.5) * 160;
        b.vy = 260;
        b.portalCooldown = 1.5;
        b.magneticHoldCooldown = 1.5;
        b.stuckTimer = 0;
        b.pocketTimer = 0;
        b.anchorX = b.x;
        b.anchorY = b.y;
        b.trail = [];
        this.spawnSparks(b.x, b.y, '#00e5ff', 16);
      }
    }
    if (
      this.screen === 'playing' &&
      this.balls.length === 0 &&
      this.pendingBallLaunches.length === 0 &&
      this.ballEndPauseTimer <= 0 &&
      this.gameOverDelayTimer <= 0
    ) {
      this.balls.push(this.createPlungerBall());
      this.resetMagneticHold();
    }

    // Telemetry speed calculation (silent display only — zero speed VO!)
    let fastestPx = 0;
    let fastestInPlayfield = false;
    for (const b of this.balls) {
      if (b.inPlunger) continue;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > fastestPx) {
        fastestPx = sp;
        fastestInPlayfield = b.x < PLUNGER_LEFT_WALL - 14;
      }
      if (!b.trappedDoorId) {
        b.trail.push({
          x: b.x,
          y: b.y,
          hue: (this.time * (this.telemetry.prismaticSourceActive ? 340 : 180) + b.id * 90) % 360,
          elev: b.elevation,
        });
        if (b.trail.length > 14) b.trail.shift();
      }
    }
    const mph = Math.min(138, Math.round(fastestPx * 0.064));
    this.telemetry.ballSpeedMph = mph;
    if (mph > this.telemetry.peakSpeedMph && fastestInPlayfield) {
      this.telemetry.peakSpeedMph = mph;
    }
  }

  private stepPhysics(dt: number): void {
    // 1. Update flipper angles with crisp solenoid snap speed & realistic return spring
    const flipMode = this.telemetry.flipperPowerMode;
    const modFlipMult = this.getPhysicsModParams().flipperMult;
    const baseUpSpeed =
      flipMode === 'PRISMATIC' ? 35.0 : flipMode === 'OVERDRIVE' ? 32.0 : flipMode === 'COMBO' ? 29.8 : 28.2;
    const upSpeed = Math.min(38.5, baseUpSpeed * (0.85 + modFlipMult * 0.15));
    for (const fl of this.flippers) {
      fl.prevAngle = fl.angle;
      const target = fl.pressed && !this.telemetry.tilted ? fl.activeAngle : fl.restAngle;
      const speed = fl.pressed ? upSpeed : 20.0;
      const diff = target - fl.angle;
      const maxStep = speed * dt;
      if (Math.abs(diff) <= maxStep) {
        fl.angle = target;
      } else {
        fl.angle += Math.sign(diff) * maxStep;
      }
      fl.angularVelocity = (fl.angle - fl.prevAngle) / dt;
    }

    // 2. Step each active ball
    const drainedIds: number[] = [];
    for (let bi = 0; bi < this.balls.length; bi++) {
      const b = this.balls[bi];
      const drained = this.stepSingleBall(b, dt);
      if (drained) {
        drainedIds.push(b.id);
      }
    }

    // 3. Ball-to-ball realistic steel-on-steel elastic collisions during multiball
    if (this.balls.length > 1) {
      for (let i = 0; i < this.balls.length; i++) {
        const a = this.balls[i];
        if (a.inPlunger || a.trappedDoorId || a.elevation > 0) continue;
        for (let j = i + 1; j < this.balls.length; j++) {
          const b = this.balls[j];
          if (b.inPlunger || b.trappedDoorId || b.elevation > 0) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          const minDist = a.radius + b.radius;
          if (dist < minDist && dist > 0.001) {
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = (minDist - dist) * 0.505;
            a.x -= nx * overlap;
            a.y -= ny * overlap;
            b.x += nx * overlap;
            b.y += ny * overlap;

            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              const imp = -0.94 * vn;
              a.vx -= imp * nx;
              a.vy -= imp * ny;
              b.vx += imp * nx;
              b.vy += imp * ny;
            }
          }
        }
      }
    }

    // 4. Process any drained balls
    for (const id of drainedIds) {
      this.handleBallDrain(id);
    }
  }

  private stepSingleBall(b: BallEntity, dt: number): boolean {
    if (b.portalCooldown > 0) b.portalCooldown = Math.max(0, b.portalCooldown - dt);
    if (b.rampCooldown > 0) b.rampCooldown = Math.max(0, b.rampCooldown - dt);
    if (b.magneticHoldCooldown > 0) b.magneticHoldCooldown = Math.max(0, b.magneticHoldCooldown - dt);

    // Plunger rest state
    if (b.inPlunger) {
      b.x = PLUNGER_X;
      b.y = 826 + this.plungerPull * 24;
      b.vx = 0;
      b.vy = 0;
      return false;
    }

    // Lorentz Flux Trap (Upper/Back Magnetic Hold): suspends ball in swirling cyclotron field, charges bonus & launches!
    const mh = this.magneticHold;
    if (mh.capturedBallId === b.id) {
      mh.holdTimer += dt;
      mh.chargeRatio = Math.min(1, mh.holdTimer / mh.holdDuration);
      mh.chargePoints += dt * 4800;
      mh.pulse = Math.max(mh.pulse, 0.55 + mh.chargeRatio * 0.45);

      const orbitR = (1 - mh.chargeRatio * 0.78) * 7.0;
      const orbitAng = mh.spin * 2.55;
      const tremor = mh.chargeRatio > 0.62 ? (mh.chargeRatio - 0.62) * 3.8 : 0;
      b.x = mh.x + Math.cos(orbitAng) * orbitR + (Math.random() - 0.5) * tremor;
      b.y = mh.y + Math.sin(orbitAng) * orbitR + (Math.random() - 0.5) * tremor;
      b.vx = 0;
      b.vy = 0;
      b.elevation = 0;
      b.stuckTimer = 0;
      b.pocketTimer = 0;
      b.anchorX = b.x;
      b.anchorY = b.y;

      // Escalating magnetic coil tension rumble & swirling plasma sparks while charging
      if (this.screen === 'playing') {
        this.rumbleIntensity = Math.max(this.rumbleIntensity, 0.22 + mh.chargeRatio * 0.36);
        this.rumbleTimer = Math.max(this.rumbleTimer, 0.08);
      }
      if (Math.random() < dt * (28 + mh.chargeRatio * 34)) {
        const sparkCol = mh.chargeRatio > 0.6 ? '#ffd400' : '#00e5ff';
        this.spawnSparks(b.x, b.y, sparkCol, 1);
      }

      if (mh.holdTimer >= mh.holdDuration) {
        const releaseBonus = Math.round(Math.max(2500, mh.chargePoints) * this.shotMultiplier);
        // Aim crisply across upper-mid playfield into bumper cluster / left bank / left flipper (away from center drain)
        const launchAngle = Math.PI * 0.76 + (Math.random() - 0.5) * 0.2;
        const launchSpeed = 940 + Math.min(240, mh.captures * 34);
        b.x = mh.x + Math.cos(launchAngle) * (mh.radius + b.radius * 0.35);
        b.y = mh.y + Math.sin(launchAngle) * (mh.radius + b.radius * 0.35);
        b.vx = Math.cos(launchAngle) * launchSpeed;
        b.vy = Math.sin(launchAngle) * launchSpeed;
        b.magneticHoldCooldown = 2.6;
        b.portalCooldown = Math.max(b.portalCooldown, 0.45);
        b.anchorX = b.x;
        b.anchorY = b.y;
        b.stuckTimer = 0;
        b.pocketTimer = 0;

        mh.capturedBallId = null;
        mh.holdTimer = 0;
        mh.chargeRatio = 0;
        mh.chargePoints = 0;
        mh.cooldown = 2.2;
        mh.pulse = 1;

        this.audio.playMagneticHoldRelease();
        this.triggerImpactFeel({
          shake: 8.2,
          duration: 0.28,
          rumble: 0.78,
          rumbleDur: 0.26,
          dirX: Math.cos(launchAngle),
          dirY: Math.sin(launchAngle),
          recoilZ: -0.14,
          vibrate: [30, 14, 64],
          strongMag: 0.86,
          weakMag: 0.58,
        });
        this.awardPoints(releaseBonus, mh.x, mh.y - 20, '#00e5ff', 'FLUX RELEASE!', true);
        this.addPortalCharge(12);
        this.addPrismaticCharge(8);
        this.spawnPrismaticBurst(mh.x, mh.y, 26, mh.hue);
        this.shockwaves.push({
          x: mh.x,
          y: mh.y,
          radius: mh.radius * 0.65,
          maxRadius: mh.fieldRadius + 92,
          color: '#00e5ff',
          life: 0.46,
          maxLife: 0.46,
        });
        this.shockwaves.push({
          x: mh.x,
          y: mh.y,
          radius: mh.radius * 0.4,
          maxRadius: mh.fieldRadius + 48,
          color: '#ffd400',
          life: 0.28,
          maxLife: 0.28,
        });
        this.pushScienceOverlay('refract', 'LORENTZ FLUX TRAP', 'F = q(v × B) • RELEASE', '#00e5ff', 3.4);
      }
      return false;
    }

    // Trapped inside Creature Mouth OR Trap Door / Vault / Hidden Grotto
    if (b.trappedDoorId) {
      b.trapTimer -= dt;
      if (b.trapTimer <= 0) {
        const trappedId = b.trappedDoorId;
        b.trappedDoorId = null;

        if (trappedId === 'creature_mouth') {
          const cp = this.centerpiece;
          const ejectSide = Math.random() < 0.5 ? -1 : 1;
          b.x = cp.x + ejectSide * 8;
          b.y = cp.y + cp.radius + b.radius + 10;
          b.vx = ejectSide * (145 + Math.random() * 55);
          b.vy = 540 + Math.random() * 70;
          // Close mouth after eject unless multiball or Extra Ball Challenge keeps it open
          if (this.balls.length <= 1 && !this.activePlayer.ebLit) {
            cp.mouthOpen = false;
            cp.mouthOpenTimer = 0;
          }
          this.audio.playPlungerLaunch(0.85);
          this.spawnSparks(cp.x, cp.y + 24, '#00e5ff', 24);
          this.shockwaves.push({
            x: cp.x,
            y: cp.y + 18,
            radius: 12,
            maxRadius: 110,
            color: '#00e5ff',
            life: 0.42,
            maxLife: 0.42,
          });
          return false;
        }

        const td = this.trapDoors.find((d) => d.id === trappedId);
        if (td) {
          b.x = td.x + Math.sign(td.ejectVel.x) * 26;
          b.y = td.y - 18;
          b.vx = td.ejectVel.x + (Math.random() - 0.5) * 40;
          b.vy = td.ejectVel.y;
          td.flash = 1;
          if (td.id === 'underground_vault') {
            // Vault stays open during multiball for 4-ball upgrades, otherwise follows player.vaultOpen
            td.open = this.balls.length >= 2 || this.activePlayer.vaultOpen;
            td.openTimer = td.open ? 999 : 0;
          } else {
            td.open = false;
            td.openTimer = 0;
          }
          this.audio.playPlungerLaunch(0.8);
          this.spawnSparks(td.x, td.y, `hsl(${td.hue}, 100%, 60%)`, 20);
          this.shockwaves.push({
            x: td.x,
            y: td.y,
            radius: 10,
            maxRadius: 95,
            color: `hsl(${td.hue}, 100%, 60%)`,
            life: 0.45,
            maxLife: 0.45,
          });
        }
      }
      return false;
    }

    // Elevated Ramp Guided Motion with true uphill momentum, stall & roll-back physics
    const physMod = this.getPhysicsModParams();
    if (b.activeRampId) {
      const ramp = this.ramps.find((r) => r.id === b.activeRampId);
      if (ramp) {
        const rampLen = this.getPolylineLength(ramp.points);
        const SUMMIT_T = 0.34;
        if (b.rampT < SUMMIT_T && !b.rampAwarded) {
          // Steep uphill climb: weak shots lose momentum, stall, and roll back down onto the playfield!
          const uphillDecel = 920 * physMod.gravityMult;
          b.rampSpeed -= uphillDecel * dt;
        } else {
          // Crested the summit! Award the completed ramp shot once and accelerate down the habitrail
          if (!b.rampAwarded) {
            b.rampAwarded = true;
            b.rampSpeed = Math.max(b.rampSpeed, 460);
            this.completeRampShot(ramp, b);
          }
          b.rampSpeed = Math.min(980, b.rampSpeed + 680 * dt);
        }

        b.rampT += (b.rampSpeed * dt) / rampLen;

        if (b.rampT <= 0 && !b.rampAwarded) {
          // Stalled and rolled back down the ramp onto the playfield!
          const p0 = ramp.points[0];
          const p1 = ramp.points[1];
          const dx = p1.x - p0.x;
          const dy = p1.y - p0.y;
          const len = Math.max(1, Math.hypot(dx, dy));
          const backSpeed = Math.max(280, Math.abs(b.rampSpeed) * 0.92);
          b.x = p0.x - (dx / len) * 6;
          b.y = p0.y - (dy / len) * 6;
          b.vx = -(dx / len) * backSpeed + (Math.random() - 0.5) * 40;
          b.vy = -(dy / len) * backSpeed;
          b.elevation = 0;
          b.activeRampId = null;
          b.rampT = 0;
          b.rampSpeed = 0;
          b.rampAwarded = false;
          b.rampCooldown = 0.42;
          this.audio.playRailStrike(backSpeed, (p0.x - 270) / 270, false);
          this.spawnSparks(p0.x, p0.y, '#ff7b00', 8);
          this.popups.push({
            x: p0.x,
            y: p0.y - 18,
            text: 'RAMP STALL!',
            color: '#ff7b00',
            life: 0.95,
            maxLife: 0.95,
            scale: 0.95,
          });
        } else if (b.rampT >= 1) {
          const end = ramp.points[ramp.points.length - 1];
          b.x = end.x;
          b.y = end.y;
          b.vx = ramp.exitVelocity.x;
          b.vy = ramp.exitVelocity.y;
          b.elevation = 0;
          b.activeRampId = null;
          b.rampT = 0;
          b.rampAwarded = false;
          this.spawnSparks(end.x, end.y, `hsl(${ramp.hue}, 100%, 60%)`, 12);
        } else {
          const pos = this.samplePolyline(ramp.points, b.rampT);
          b.vx = (pos.x - b.x) / dt;
          b.vy = (pos.y - b.y) / dt;
          b.x = pos.x;
          b.y = pos.y;
        }
        return false;
      }
    }

    // Steeper Tournament Pinball Table Slope Gravity (~8.0 deg pitch) & Brisk Multiball Action
    const multiballPace = this.balls.length >= 2 ? 1.12 : 1.0;
    const GRAVITY = 1165 * physMod.gravityMult * multiballPace;
    b.vy += GRAVITY * dt;
    const rollDrag = Math.pow(0.9980, dt * 60);
    b.vx *= rollDrag;
    b.vy *= rollDrag;

    // Clamp max velocity (higher ceiling in Multiball / Overdrive / Hyper Gravity)
    const maxV =
      this.balls.length >= 2 || this.telemetry.flipperPowerMult > 1.2 || this.activePhysicsModifier === 'hyper_gravity'
        ? 1960
        : 1780;
    const vMag = Math.hypot(b.vx, b.vy);
    if (vMag > maxV) {
      b.vx = (b.vx / vMag) * maxV;
      b.vy = (b.vy / vMag) * maxV;
    }

    b.x += b.vx * dt;
    b.y += b.vy * dt;

    // Auto-Launch Detection in Shooter / Launcher Lane (only when ball is stopped or falling back into lane)
    if (this.screen === 'playing' && !b.inPlunger && b.hasBeenLaunched && b.x > PLUNGER_LEFT_WALL - 4 && b.y > 205) {
      if (b.vy > -140 && b.y > 240) {
        b.laneReentryTimer += dt;
        if (b.y > 795) {
          b.y = Math.min(b.y, 826);
          b.vy *= 0.85;
          b.vx *= 0.85;
        }
        if (b.laneReentryTimer >= 0.5) {
          b.laneReentryTimer = 0;
          b.x = PLUNGER_X;
          b.y = Math.min(b.y, 822);
          b.vy = -(1460 + Math.random() * 120);
          b.vx = -22 + (Math.random() - 0.5) * 14;
          this.telemetry.autoLaunchFlash = 1.0;
          this.audio.playAutoPlungerSolenoid();
          this.audio.playVoiceClip('auto_launch');
          this.spawnSparks(PLUNGER_X, 824, '#39ff14', 22);
          this.shockwaves.push({
            x: PLUNGER_X,
            y: 824,
            radius: 10,
            maxRadius: 72,
            color: '#39ff14',
            life: 0.35,
            maxLife: 0.35,
          });
          this.popups.push({
            x: PLUNGER_X - 30,
            y: 790,
            text: 'AUTO-LAUNCH!',
            color: '#39ff14',
            life: 1.0,
            maxLife: 1.0,
            scale: 1.05,
          });
        }
      } else {
        b.laneReentryTimer = 0;
      }
    } else {
      b.laneReentryTimer = 0;
    }

    // Cosmic Meteor Storm: Smash Glowing Prismatic Debris with Pinball!
    if (this.screen === 'playing' && this.meteorStorm.active && this.meteorStorm.debris.length > 0) {
      const ms = this.meteorStorm;
      for (let i = ms.debris.length - 1; i >= 0; i--) {
        const m = ms.debris[i];
        const dx = b.x - m.x;
        const dy = b.y - m.y;
        const dist = Math.hypot(dx, dy);
        if (dist < b.radius + m.radius) {
          // Gentle energetic deflection + shatter debris!
          if (dist > 0.001) {
            const nx = dx / dist;
            const ny = dy / dist;
            b.vx += nx * 160;
            b.vy += ny * 160;
          }
          ms.stormCombo += 1;
          ms.debrisHits += 1;
          this.prismPulse = 1.25;
          this.shakeTimer = 0.14;
          this.shakeX = (Math.random() - 0.5) * 6;
          this.shakeY = -4;
          this.audio.playMeteorSmash(ms.stormCombo);
          const col = `hsl(${m.hue}, 100%, 62%)`;
          const pts = 2500 + ms.stormCombo * 1200;
          this.awardPoints(pts, m.x, m.y - 14, col, `☄️ METEOR x${ms.stormCombo}`, true);
          this.addPortalCharge(15);
          this.addPrismaticCharge(12);
          this.spawnSparks(m.x, m.y, col, 22);
          this.shockwaves.push({
            x: m.x,
            y: m.y,
            radius: 10,
            maxRadius: 96,
            color: col,
            life: 0.4,
            maxLife: 0.4,
          });
          ms.debris.splice(i, 1);
        }
      }
    }

    // Collisions: Walls & Mitred Chrome Cabinet Rails
    for (const w of this.walls) {
      if (w.oneWay && b.x > PLUNGER_LEFT_WALL - 2 && b.vx < 0) {
        continue; // Allow ball exiting plunger lane leftward
      }
      this.resolveBallSegment(
        b,
        w.x1,
        w.y1,
        w.x2,
        w.y2,
        w.restitution,
        dt,
        w.railSide
          ? (impactSpeed, cx, cy) => {
              if (impactSpeed < 135) return;
              const panX = (cx / TABLE_W) * 2 - 1;
              this.audio.playRailStrike(impactSpeed, panX, Boolean(w.isMitreCorner));
              const intensity = Math.min(1, (impactSpeed - 120) / 560);
              if (w.railSide === 'left') {
                this.railFlashLeft = Math.max(this.railFlashLeft, 0.45 + intensity * 0.55);
              } else if (w.railSide === 'right') {
                this.railFlashRight = Math.max(this.railFlashRight, 0.45 + intensity * 0.55);
              } else {
                this.railFlashLeft = Math.max(this.railFlashLeft, 0.35 + intensity * 0.4);
                this.railFlashRight = Math.max(this.railFlashRight, 0.35 + intensity * 0.4);
              }
              if (this.railImpacts.length >= 6) this.railImpacts.shift();
              this.railImpacts.push({
                x: cx,
                y: cy,
                side: w.railSide!,
                intensity,
                life: 0.22,
                maxLife: 0.22,
              });
              // Brief metallic spark glints right at the rail contact point (never obscuring the pinball)
              const sparkCount = w.isMitreCorner ? 6 : 4;
              this.spawnSparks(cx, cy, w.isMitreCorner ? '#e0f2fe' : '#cbd5e1', sparkCount);
            }
          : undefined
      );
    }

    // Collisions: Physical Anti-Stuck Micro-Bouncer Posts (keeps balls off divider tips, slingshot apexes & target pockets)
    for (const bp of this.bouncerPosts) {
      const dx = b.x - bp.x;
      const dy = b.y - bp.y;
      const dist = Math.hypot(dx, dy);
      const minDist = b.radius + bp.radius;
      if (dist < minDist) {
        let nx = dist > 0.001 ? dx / dist : bp.biasX;
        let ny = dist > 0.001 ? dy / dist : bp.biasY;
        const nLen = Math.hypot(nx, ny) || 1;
        nx /= nLen;
        ny /= nLen;
        b.x = bp.x + nx * (minDist + 0.4);
        b.y = bp.y + ny * (minDist + 0.4);

        // Blend outward normal with subtle playfield bias so ball never balances dead-center on a post
        let kx = nx + bp.biasX * 0.48;
        let ky = ny + bp.biasY * 0.48;
        const kLen = Math.hypot(kx, ky) || 1;
        kx /= kLen;
        ky /= kLen;

        const currentSpeed = Math.hypot(b.vx, b.vy);
        const kick = Math.max(bp.kickSpeed, Math.min(720, currentSpeed * 0.92 + 135));
        b.vx = kx * kick;
        b.vy = ky * kick;
        bp.hitFlash = 1.0;
        b.stuckTimer = 0;
        this.audio.playBouncerKick();
        this.spawnPrismaticBurst(bp.x + nx * bp.radius, bp.y + ny * bp.radius, 8, bp.hue);
      }
    }

    // Pass-Through: Dual 3D Orbit Spinner Gates (Left + Right Spinners + Twin Spinner Rip Bonus!)
    for (const [side, sp, spColor] of [
      ['left', this.spinner, '#00e5ff'],
      ['right', this.rightSpinner, '#ff2e93'],
    ] as const) {
      if (sp.hitCooldown <= 0 && Math.abs(b.x - sp.x) < 22 && Math.abs(b.y - sp.y) < 16) {
        const ballSpd = Math.hypot(b.vx, b.vy);
        if (ballSpd > 140) {
          sp.hitCooldown = 0.24;
          const dir = b.vy < 0 ? 1 : -1;
          const boost = this.activeModeId === 'neon_overdrive' ? 1.5 : 1.0;
          sp.angularVel += dir * Math.min(58, ballSpd * 0.055 * boost);
          sp.flash = 1.0;
          this.spawnSparks(sp.x, sp.y, this.activeModeId === 'neon_overdrive' ? '#ff7b00' : spColor, 10);

          if (this.lastSpinnerSide && this.lastSpinnerSide !== side && this.twinSpinnerTimer > 0) {
            this.shotMultiplier = Math.min(5, this.shotMultiplier + 1);
            this.shotMultTimer = 14.0;
            this.twinSpinnerTimer = 0;
            this.lastSpinnerSide = null;
            this.triggerBonusVfx('combo', sp.x, sp.y, 48);
            this.awardPoints(5000 * this.shotMultiplier, sp.x, sp.y - 22, '#ffd400', `TWIN SPINNER ${this.shotMultiplier}X!`, true);
            this.triggerCallout('TWIN SPINNER RIP!', `SHOT MULTIPLIER ${this.shotMultiplier}X`, '#ffd400');
            this.spawnPrismaticBurst(sp.x, sp.y, 16, 48);
          } else {
            this.lastSpinnerSide = side;
            this.twinSpinnerTimer = 4.5;
          }
        }
      }
    }

    // Collisions: Slingshots (active kicker face with realistic tangential retention + escalating bonus tiers)
    for (const sl of this.slingshots) {
      if (this.resolveBallSegment(b, sl.ax, sl.ay, sl.bx, sl.by, 0.96, dt)) {
        const kickPower = 665 * physMod.bumperMult;
        const tx = -sl.kickNy;
        const ty = sl.kickNx;
        const vt = b.vx * tx + b.vy * ty;
        b.vx = sl.kickNx * kickPower + tx * vt * 0.25 + (Math.random() - 0.5) * 28;
        b.vy = sl.kickNy * kickPower + ty * vt * 0.25;
        sl.flash = 1;
        this.audio.playSlingshot();
        this.triggerImpactFeel({
          shake: 3.4,
          duration: 0.13,
          dirX: sl.kickNx,
          dirY: sl.kickNy,
          recoilZ: -0.04,
          vibrate: 20,
          strongMag: 0.36,
          weakMag: 0.42,
        });

        const mx = (sl.ax + sl.bx) * 0.5;
        const my = (sl.ay + sl.by) * 0.5;
        const p = this.activePlayer;
        p.slingshotHits += 1;
        const newTier = Math.min(4, Math.floor(p.slingshotHits / 5));
        const slingMult = 1 + newTier;
        const crossedTier = newTier > p.slingshotTier && p.slingshotHits % 5 === 0;
        p.slingshotTier = newTier;

        const hitPts = 450 * slingMult;
        const bankAdd = 350 * slingMult;
        p.slingshotBonusBank += bankAdd;

        const tierColors = ['#ff2e93', '#ff7b00', '#ffd400', '#00e5ff', '#39ff14'];
        const hitColor = tierColors[newTier] ?? '#ff2e93';
        const hitLabel = slingMult > 1 ? `SLING ${slingMult}X` : 'SLINGSHOT';

        this.awardPoints(hitPts, mx, my, hitColor, hitLabel, true);
        this.advanceMissionProgress('switch', b.x, b.y);
        this.addPrismaticCharge(2);
        this.spawnPrismaticBurst(b.x, b.y, 10 + newTier * 2, 325);

        if (crossedTier) {
          const tierBonus = newTier * 2500;
          const multUp = newTier === 2 || newTier === 4;
          if (multUp) {
            p.multiplier = Math.min(8, p.multiplier + 1);
          }
          this.triggerBonusVfx(multUp ? 'multiplier' : 'combo', mx, my, 325);
          this.awardPoints(tierBonus, mx, my - 26, '#ffd400', `SLING TIER ${slingMult}X!`, true);
          this.shockwaves.push({
            x: mx,
            y: my,
            radius: 12,
            maxRadius: 88,
            color: hitColor,
            life: 0.36,
            maxLife: 0.36,
          });
          this.triggerCallout(
            `SLINGSHOT ${slingMult}X TIER!`,
            multUp
              ? `BONUS ${p.multiplier}X • BANK +${p.slingshotBonusBank.toLocaleString()}`
              : `END-OF-BALL BANK +${p.slingshotBonusBank.toLocaleString()}`,
            hitColor
          );
        }
      }
    }

    // Collisions: Centerpiece Crystal Creature Sculpture (Articulated Opening Mouth + Bash-Toy!)
    {
      const cp = this.centerpiece;
      const dx = b.x - cp.x;
      const dy = b.y - cp.y;
      const dist = Math.hypot(dx, dy);
      const minDist = b.radius + cp.radius;

      // Check clean front-mouth shot capture when the creature's jaws are OPEN!
      if (
        cp.mouthOpen &&
        cp.mouthChompTimer <= 0 &&
        Math.abs(dx) < 25 &&
        dy > -6 &&
        dy < minDist + 14 &&
        (b.vy < -40 || dist < minDist + 4)
      ) {
        this.handleCreatureMouthCapture(b);
        return false;
      }

      if (dist < minDist && dist > 0.001) {
        const nx = dx / dist;
        const ny = dy / dist;
        b.x = cp.x + nx * minDist;
        b.y = cp.y + ny * minDist;
        const tx = -ny;
        const ty = nx;
        const vt = b.vx * tx + b.vy * ty;
        const force = (580 + (this.telemetry.prismaticSourceActive ? 110 : 0)) * physMod.bumperMult;
        b.vx = nx * force + tx * vt * 0.22;
        b.vy = ny * force + ty * vt * 0.22;
        cp.hitFlash = 1.0;
        cp.hits += 1;
        this.prismPulse = 1.1;
        this.audio.playCrystalChime();
        this.recordBoardCollect('sculptureBashed', cp.x, cp.y);
        const cavernBonus = this.activeModeId === 'crystal_cavern' ? 2.5 : 1.0;
        this.awardPoints(Math.round(1500 * cavernBonus), cp.x, cp.y - 24, '#00e5ff', 'GUARDIAN', true);
        this.addPortalCharge(12);
        this.addPrismaticCharge(8);
        this.advanceMissionProgress('sculpture', cp.x, cp.y);
        this.advanceMissionProgress('switch', cp.x, cp.y);
        this.spawnPrismaticBurst(cp.x + nx * cp.radius, cp.y + ny * cp.radius, 14, 192);
        this.shockwaves.push({
          x: cp.x,
          y: cp.y,
          radius: cp.radius,
          maxRadius: cp.radius + 64,
          color: '#00e5ff',
          life: 0.34,
          maxLife: 0.34,
        });

        // Hitting the closed creature face 2 times opens its articulated jaws for a direct mouth shot!
        if (!cp.mouthOpen && this.screen === 'playing') {
          cp.mouthChargeHits += 1;
          const hitsNeeded = this.balls.length >= 2 || this.telemetry.wizardModeActive ? 1 : 2;
          if (cp.mouthChargeHits >= hitsNeeded) {
            this.openCreatureMouth(16, true);
          } else {
            this.popups.push({
              x: cp.x,
              y: cp.y - 40,
              text: '1 MORE HIT → OPEN MOUTH!',
              color: '#00e5ff',
              life: 1.1,
              maxLife: 1.1,
              scale: 1.0,
            });
          }
        }

        // Every 3 hits on Centerpiece during active play awakens it, opens Obsidian Grotto & cycles mode!
        if (this.screen === 'playing' && cp.hits % 3 === 0) {
          cp.awakened = true;
          this.openTrapDoor('mirror_hideaway', this.activeModeId === 'crystal_cavern' ? 65 : 45);
          if (!this.telemetry.prismaticSourceActive) {
            this.cycleGameMode();
          } else {
            this.triggerCallout(
              'GUARDIAN AWAKENED!',
              'GROTTO OPEN!',
              '#a855f7'
            );
          }
          if (cp.hits === 3) {
            this.uncoverNextClue(cp.x, cp.y);
          }
        }
      }
    }

    // Collisions: Pop Bumpers (3X & extra kick in Neon Overdrive + Physics Modifiers + tangential deflection!)
    for (let i = 0; i < this.bumpers.length; i++) {
      const bm = this.bumpers[i];
      const dx = b.x - bm.x;
      const dy = b.y - bm.y;
      const dist = Math.hypot(dx, dy);
      const minDist = b.radius + bm.radius;
      if (dist < minDist && dist > 0.001) {
        const nx = dx / dist;
        const ny = dy / dist;
        b.x = bm.x + nx * minDist;
        b.y = bm.y + ny * minDist;
        const tx = -ny;
        const ty = nx;
        const vt = b.vx * tx + b.vy * ty;
        const neonBoost = this.activeModeId === 'neon_overdrive' ? 115 : 0;
        const force = (625 + this.upgrades.bumperOverdrive * 90 + neonBoost + (this.telemetry.prismaticSourceActive ? 105 : 0)) * physMod.bumperMult;
        b.vx = nx * force + tx * vt * 0.24;
        b.vy = ny * force + ty * vt * 0.24;
        bm.hitFlash = 1;
        this.prismPulse = 1;
        this.audio.playBumper(i);
        this.triggerImpactFeel({
          shake: 3.1,
          duration: 0.12,
          dirX: nx,
          dirY: ny,
          recoilZ: -0.035,
          vibrate: 16,
          strongMag: 0.34,
          weakMag: 0.38,
        });
        const cityBonus = this.remix.cityId === 'spectrum_sphere' ? 1.25 : 1;
        const modeBonus = this.activeModeId === 'neon_overdrive' ? 3.0 : 1.0;
        const pts = Math.round((650 + this.upgrades.bumperOverdrive * 250) * cityBonus * modeBonus);
        this.awardPoints(pts, bm.x, bm.y - 18, `hsl(${bm.hue}, 100%, 62%)`, modeBonus > 1 ? 'OVERDRIVE!' : bm.label);
        this.advanceMissionProgress('switch', bm.x, bm.y);
        this.addPortalCharge(9);
        this.addPrismaticCharge(3);
        this.spawnPrismaticBurst(bm.x + nx * bm.radius, bm.y + ny * bm.radius, 12, bm.hue);
        this.shockwaves.push({
          x: bm.x,
          y: bm.y,
          radius: bm.radius,
          maxRadius: bm.radius + 46,
          color: `hsl(${bm.hue}, 100%, 62%)`,
          life: 0.28,
          maxLife: 0.28,
        });
        // Scientific light art overlay routed exclusively to the sidebar Optics Lab
        const bumperSci: { kind: 'prism' | 'wave' | 'refract'; formula: string }[] = [
          { kind: 'prism', formula: 'n=1.52 • λ=589nm' },
          { kind: 'wave', formula: 'f=564THz • PULSE' },
          { kind: 'refract', formula: 'E=hν • +2.8eV' },
        ];
        const sci = bumperSci[i % bumperSci.length];
        this.pushScienceOverlay(sci.kind, bm.label, sci.formula, `hsl(${bm.hue}, 100%, 68%)`, 3.6);
      }
    }

    // Collisions: Bottom-Half Prismatic Pop-Up Targets (build momentum & bounce energy, disappear after 2 hits!)
    for (let i = 0; i < this.popTargets.length; i++) {
      const pt = this.popTargets[i];
      if (!pt.active) continue;
      const dx = b.x - pt.x;
      const dy = b.y - pt.y;
      const dist = Math.hypot(dx, dy);
      const minDist = b.radius + pt.radius;
      if (dist < minDist && dist > 0.001) {
        const nx = dx / dist;
        const ny = dy / dist;
        b.x = pt.x + nx * minDist;
        b.y = pt.y + ny * minDist;
        this.resolvePopTargetHit(pt, i, b, nx, ny, physMod.bumperMult);
      }
    }

    // Collisions: Drop Targets (B-A-L-L-S) & Standup Targets (S-T-E-E-L)
    for (const t of this.targets) {
      if (t.isDrop && t.dropped) continue;
      if (this.resolveBallSegment(b, t.x1, t.y1, t.x2, t.y2, 0.91, dt)) {
        t.hitFlash = 1;
        this.audio.playTarget(t.index, t.isDrop);
        const p = this.activePlayer;
        const cityBonus = this.remix.cityId === 'prism_citadel' ? 1.25 : 1;
        const modeBonus = this.activeModeId === 'crystal_cavern' ? 2.5 : this.activeModeId === 'cyber_grid' ? 2.0 : 1.0;
        this.awardPoints(Math.round(800 * cityBonus * modeBonus), (t.x1 + t.x2) * 0.5, (t.y1 + t.y2) * 0.5, `hsl(${t.hue}, 100%, 65%)`, t.letter, true);
        this.advanceMissionProgress('switch', b.x, b.y);
        this.addPortalCharge(12);
        this.addPrismaticCharge(6);
        this.spawnPrismaticBurst(b.x, b.y, 12, t.hue);

        if (t.bank === 'BALLS') {
          t.dropped = true;
          t.lit = true;
          p.ballsLit[t.index] = true;
          const count = p.ballsLit.filter(Boolean).length;
          if (this.telemetry.wizardModeActive) {
            this.telemetry.wizardJackpots += 1;
            this.triggerTopperShow('jackpot', 3.0);
            this.awardPoints(10000, b.x, b.y, '#ff2e93', 'WIZARD TARGET!', true);
          }
          if (count === 5) {
            this.triggerBonusVfx('major', 140, 460, 48);
            this.recordBoardCollect('ballsBank', 140, 460);
            this.awardPoints(Math.round(12000 * modeBonus), 140, 460, '#ffd400', 'DISPERSION BONUS!', true);
            this.openTrapDoor('mirror_hideaway', 55);
            p.ebBallsDone = true;
            this.checkExtraBallBankMilestone(140, 460);
            p.ballsLit = [false, false, false, false, false];
            for (const bt of this.targets) {
              if (bt.bank === 'BALLS') {
                bt.dropped = false;
                bt.lit = false;
              }
            }
            this.markModeObjectiveComplete('BALLS BANK', 140, 460);
            this.discoverHiddenCave(0, 120, 460);
          }
        } else {
          t.lit = true;
          p.steelLit[t.index] = true;
          const count = p.steelLit.filter(Boolean).length;
          if (this.telemetry.wizardModeActive) {
            this.telemetry.wizardJackpots += 1;
            this.triggerTopperShow('jackpot', 3.0);
            this.awardPoints(10000, b.x, b.y, '#00e5ff', 'WIZARD TARGET!', true);
          }
          if (count === 2) {
            this.openTrapDoor('mirror_hideaway', 45);
          }
          if (count === 5) {
            this.triggerBonusVfx('major', 380, 460, 192);
            this.recordBoardCollect('steelBank', 380, 460);
            this.awardPoints(Math.round(15000 * modeBonus), 380, 460, '#00e5ff', 'REFLECTION BONUS!', true);
            this.addPortalCharge(100);
            this.openTrapDoor('mirror_hideaway', 55);
            p.ebSteelDone = true;
            this.checkExtraBallBankMilestone(380, 460);
            p.steelLit = [false, false, false, false, false];
            for (const st of this.targets) {
              if (st.bank === 'STEEL') st.lit = false;
            }
            this.markModeObjectiveComplete('STEEL BANK', 380, 460);
            this.triggerCallout(
              'S-T-E-E-L REFLECTION BONUS!',
              'PORTALS CHARGED • GROTTO OPEN',
              '#00e5ff'
            );
          }
        }
      }
    }

    // Top E-V-O Rollover Sensors + Forgiving Skill Shot & Super Skill Shot!
    for (const ro of this.rollovers) {
      if (ro.cooldown > 0) continue;
      if (Math.hypot(b.x - ro.x, b.y - ro.y) < ro.radius + b.radius * 0.65) {
        ro.cooldown = 0.6;
        ro.flash = 1;
        this.audio.playRollover(ro.index);
        const p = this.activePlayer;
        p.evoLit[ro.index] = true;
        ro.lit = true;

        // Check Skill-Based Launch Window (Precision Super / Super / Standard Skill Shot)!
        if (this.screen === 'playing' && this.telemetry.skillShotActive && this.skillShotTimer > 0) {
          const isSuper = ro.index === this.telemetry.skillShotLane;
          const isPrecisionSuper = isSuper && this.lastLaunchPrecision;
          this.telemetry.skillShotActive = false;
          this.skillShotTimer = 0;
          p.skillShotStreak += 1;
          p.totalSkillShots += 1;
          if (isPrecisionSuper) {
            p.precisionSkillShots += 1;
          }
          this.audio.playSkillShotFanfare(isSuper);
          this.prismPulse = isPrecisionSuper ? 1.6 : 1.3;
          this.addPortalCharge(isPrecisionSuper ? 45 : isSuper ? 30 : 20);
          this.addPrismaticCharge(isPrecisionSuper ? 35 : isSuper ? 25 : 15);
          if (isSuper) {
            p.multiplier = Math.min(8, p.multiplier + 1);
          }
          const skillPts = isPrecisionSuper ? 30000 : isSuper ? 20000 : 10000;
          const label = isPrecisionSuper
            ? 'PRECISION SKILL SHOT!'
            : isSuper
              ? 'SUPER SKILL SHOT!'
              : 'SKILL SHOT!';
          this.awardPoints(skillPts, ro.x, ro.y + 18, isPrecisionSuper ? '#39ff14' : '#ffd400', label, true);
          this.spawnSparks(ro.x, ro.y, isPrecisionSuper ? '#39ff14' : '#ffd400', isPrecisionSuper ? 34 : 26);
          this.shockwaves.push({
            x: ro.x,
            y: ro.y,
            radius: 14,
            maxRadius: isPrecisionSuper ? 148 : 120,
            color: isPrecisionSuper ? '#39ff14' : '#ffd400',
            life: 0.48,
            maxLife: 0.48,
          });
          const skillClip: VoiceClipKey = isSuper
            ? 'super_skill'
            : Math.random() < 0.5
              ? 'skill_shot'
              : 'skill_shot_2';
          const streakSuffix = p.skillShotStreak >= 2 ? ` • ${p.skillShotStreak}x STREAK!` : '';
          this.triggerCallout(
            label,
            isPrecisionSuper
              ? `+30,000 • MULT ${p.multiplier}X${streakSuffix}`
              : isSuper
                ? `+20,000 • MULT ${p.multiplier}X${streakSuffix}`
                : `+10,000 LAUNCH BONUS${streakSuffix}`,
            isPrecisionSuper ? '#39ff14' : '#ffd400',
            isPrecisionSuper
              ? 'Precision super skill shot! Dead center in the gold zone!'
              : isSuper
                ? 'Super skill shot! What a launch!'
                : 'Sweet launch! Nailed the skill shot right down the chute!',
            'hype',
            skillClip
          );
          if (isPrecisionSuper) {
            this.evaluateEasterEggs('precision_skill_shot', ro.x, ro.y);
          }
          this.evaluateEasterEggs('skill_shot', ro.x, ro.y);
        } else {
          this.awardPoints(750, ro.x, ro.y, '#39ff14', ro.letter);
        }

        this.advanceMissionProgress('switch', ro.x, ro.y);
        this.addPortalCharge(10);
        this.addPrismaticCharge(6);

        if (p.evoLit.every(Boolean)) {
          p.evoCompletions += 1;
          p.multiplier = Math.min(8, p.multiplier + 1);
          p.evoLit = [false, false, false];
          p.ebEvoDone = true;
          this.checkExtraBallBankMilestone(243, 145);
          this.syncTableStateToActivePlayer();
          this.recordBoardCollect('evoLanes', 243, 145);
          this.triggerBonusVfx('multiplier', 243, 145, 118);
          const bonus = this.remix.cityId === 'nebula_vortex' ? 13000 : 10000;
          this.awardPoints(bonus, 243, 145, '#39ff14', `MULT ${p.multiplier}X!`, true);
          this.openTrapDoor('mirror_hideaway', 40);
          this.addPrismaticCharge(30);
          this.triggerCallout(
            `E-V-O REFRACTION BONUS • ${p.multiplier}X`,
            'GROTTO OPEN • +30% SOURCE',
            '#39ff14'
          );
        }
      }
    }

    // 3 Elevated Ramp Entries — tightened width & angle check; rewards only trigger once ball crests the summit!
    for (const ramp of this.ramps) {
      if (b.rampCooldown > 0) continue;
      const d = Math.hypot(b.x - ramp.entry.x, b.y - ramp.entry.y);
      if (d < ramp.entryRadius && b.vy < ramp.minEntryVy) {
        const p0 = ramp.points[0];
        const p1 = ramp.points[1];
        const rdx = p1.x - p0.x;
        const rdy = p1.y - p0.y;
        const rLen = Math.max(1, Math.hypot(rdx, rdy));
        const dirX = rdx / rLen;
        const dirY = rdy / rLen;
        const vMag = Math.max(1, Math.hypot(b.vx, b.vy));
        const alongSpeed = b.vx * dirX + b.vy * dirY;
        const alignment = alongSpeed / vMag;

        if (alignment >= 0.72 && alongSpeed >= 460) {
          b.activeRampId = ramp.id;
          b.elevation = 1;
          b.rampT = 0.02;
          b.rampSpeed = Math.min(1180, alongSpeed * 0.96);
          b.rampAwarded = false;
          ramp.flash = Math.max(ramp.flash, 0.45);
          this.audio.playRailStrike(alongSpeed * 0.7, (ramp.entry.x - 270) / 270, false);
          return false;
        }
      }
    }

    // 2 Trap Doors: Left = UNDERGROUND VAULT (Lock!), Right = OBSIDIAN GROTTO (Hidden Cave & Missions!)
    for (const td of this.trapDoors) {
      if (!td.open) continue;
      if (Math.hypot(b.x - td.x, b.y - td.y) < td.radius + b.radius * 0.45) {
        b.trappedDoorId = td.id;
        b.trapTimer = 0.72;
        b.x = td.x;
        b.y = td.y;
        b.vx = 0;
        b.vy = 0;
        td.flash = 1;
        const p = this.activePlayer;
        p.trapDoorsTriggered += 1;
        this.audio.playTrapDoorChime();
        const cityBonus = this.remix.cityId === 'twilight_bay' ? 1.3 : 1;
        this.awardPoints(
          Math.round(5000 * cityBonus),
          td.x,
          td.y - 16,
          `hsl(${td.hue}, 100%, 62%)`,
          td.name,
          true
        );
        this.addPortalCharge(25);

        if (td.id === 'underground_vault') {
          if (this.telemetry.wizardModeReady && !this.telemetry.wizardModeActive) {
            this.activateRetroWizardMode(false);
          } else {
            this.advanceVaultLock(td.name, td.x, td.y);
          }
        } else {
          this.discoverHiddenCave(1, td.x, td.y);
          if (this.screen === 'playing' && this.balls.length === 1 && p.trapDoorsTriggered % 4 === 0) {
            startVideoMode(this.videoMode, this.remix);
            this.triggerCallout(
              'VIDEO MODE!',
              'STEER WITH FLIPPERS',
              `hsl(${td.hue}, 100%, 65%)`,
              'Video mode engaged!',
              'hype',
              'video_mode'
            );
          }
        }
        return false;
      }
    }

    // Lorentz Flux Trap (Upper/Back Magnetic Field Zone): gently pulls nearby balls and briefly captures to charge bonus
    if (
      b.magneticHoldCooldown <= 0 &&
      b.elevation === 0 &&
      !b.inPlunger &&
      !b.trappedDoorId &&
      !b.activeRampId &&
      this.magneticHold.capturedBallId === null &&
      this.magneticHold.cooldown <= 0
    ) {
      const mhd = this.magneticHold;
      const dx = mhd.x - b.x;
      const dy = mhd.y - b.y;
      const dist = Math.hypot(dx, dy);
      if (dist < mhd.radius + b.radius * 0.25) {
        mhd.capturedBallId = b.id;
        mhd.holdTimer = 0;
        mhd.chargeRatio = 0;
        mhd.chargePoints = 1000;
        mhd.captures += 1;
        mhd.pulse = 1;
        b.vx = 0;
        b.vy = 0;
        b.x = mhd.x;
        b.y = mhd.y;
        b.stuckTimer = 0;
        b.pocketTimer = 0;
        b.anchorX = mhd.x;
        b.anchorY = mhd.y;
        this.audio.playMagneticHoldCapture();
        this.triggerImpactFeel({
          shake: 3.4,
          duration: 0.16,
          rumble: 0.42,
          rumbleDur: 0.24,
          vibrate: [24, 14, 30],
          strongMag: 0.45,
          weakMag: 0.55,
        });
        this.spawnSparks(mhd.x, mhd.y, '#00e5ff', 18);
        this.shockwaves.push({
          x: mhd.x,
          y: mhd.y,
          radius: mhd.fieldRadius,
          maxRadius: mhd.radius * 0.55,
          color: '#00e5ff',
          life: 0.24,
          maxLife: 0.24,
        });
        this.pushScienceOverlay('refract', 'LORENTZ FLUX TRAP', 'F = q(v × B) • CHARGING', '#00e5ff', 2.4);
        this.triggerCallout('LORENTZ FLUX TRAP', 'MAGNETIC HOLD CHARGING...', '#00e5ff');
        return false;
      } else if (dist < mhd.fieldRadius && dist > 0.01) {
        const pull = (1 - dist / mhd.fieldRadius) * 760;
        b.vx += (dx / dist) * pull * dt;
        b.vy += (dy / dist) * pull * dt;
      }
    }

    // Teleporting Portals (2.5X & drop-target reset in Cyber Grid!) with anti-loss exit failsafe
    if (b.portalCooldown <= 0 && (this.activePlayer.portalCharge >= 100 || this.telemetry.prismaticSourceActive)) {
      for (let i = 0; i < 2; i++) {
        const src = this.portals[i];
        const dst = this.portals[1 - i];
        if (Math.hypot(b.x - src.x, b.y - src.y) < src.radius + b.radius * 0.5) {
          const outSpeed = 720 + this.upgrades.portalMult * 110;
          const exitOffset = dst.radius + b.radius * 0.35;
          let exitX = dst.x + Math.cos(dst.exitAngle) * exitOffset;
          let exitY = dst.y + Math.sin(dst.exitAngle) * exitOffset;
          // Clamp exit cleanly inside playable table bounds & nudge clear of overlapping balls/bumpers
          exitX = Math.max(42, Math.min(PLUNGER_LEFT_WALL - 36, exitX));
          exitY = Math.max(64, Math.min(760, exitY));
          for (const other of this.balls) {
            if (other.id === b.id) continue;
            const odx = exitX - other.x;
            const ody = exitY - other.y;
            const od = Math.hypot(odx, ody);
            if (od < b.radius * 2.2) {
              const pushAng = od > 0.01 ? Math.atan2(ody, odx) : dst.exitAngle;
              exitX = Math.max(42, Math.min(PLUNGER_LEFT_WALL - 36, exitX + Math.cos(pushAng) * 18));
              exitY = Math.max(64, Math.min(760, exitY + Math.sin(pushAng) * 18));
            }
          }
          b.x = exitX;
          b.y = exitY;
          b.vx = Math.cos(dst.exitAngle) * outSpeed;
          b.vy = Math.sin(dst.exitAngle) * outSpeed;
          b.elevation = 0;
          b.inPlunger = false;
          b.activeRampId = null;
          b.trappedDoorId = null;
          b.rampT = 0;
          b.rampSpeed = 0;
          b.stuckTimer = 0;
          b.pocketTimer = 0;
          b.anchorX = b.x;
          b.anchorY = b.y;
          b.trail = [];
          b.portalCooldown = 1.45;
          src.flash = 1;
          dst.flash = 1;
          const p = this.activePlayer;
          if (!this.telemetry.prismaticSourceActive) {
            p.portalCharge = this.activeModeId === 'cyber_grid' ? 40 : 15;
          }
          p.portalsUsed += 1;
          this.recordBoardCollect('portalWarped', dst.x, dst.y);
          this.advanceMissionProgress('portal', dst.x, dst.y);
          this.audio.playPortalWarp();
          this.triggerImpactFeel({
            shake: 4.8,
            duration: 0.22,
            rumble: 0.45,
            rumbleDur: 0.24,
            dirX: Math.cos(dst.exitAngle),
            dirY: Math.sin(dst.exitAngle),
            vibrate: [20, 16, 36],
            strongMag: 0.55,
            weakMag: 0.45,
          });
          const cityBonus = this.remix.cityId === 'prism_portal' ? 1.25 : 1;
          const gridBonus = this.activeModeId === 'cyber_grid' ? 2.5 : 1.0;
          const pts = Math.round(4500 * (1 + this.upgrades.portalMult * 0.5) * cityBonus * gridBonus);
          this.awardPoints(pts, dst.x, dst.y - 18, `hsl(${dst.hue}, 100%, 62%)`, 'PORTAL WARP!', true);
          this.addPrismaticCharge(14);
          this.spawnSparks(src.x, src.y, `hsl(${src.hue}, 100%, 62%)`, 18);
          this.spawnSparks(dst.x, dst.y, `hsl(${dst.hue}, 100%, 62%)`, 22);
          this.shockwaves.push({
            x: dst.x,
            y: dst.y,
            radius: 12,
            maxRadius: 110,
            color: `hsl(${dst.hue}, 100%, 62%)`,
            life: 0.45,
            maxLife: 0.45,
          });

          if (this.activeModeId === 'cyber_grid') {
            for (const bt of this.targets) {
              if (bt.bank === 'BALLS') bt.dropped = false;
            }
          }

          const inSingleBall =
            this.balls.length === 1 &&
            this.pendingBallLaunches.length === 0 &&
            this.telemetry.multiballMode === 'none';

          if (inSingleBall && p.prismaticCharge >= 100 && !this.telemetry.prismaticSourceActive) {
            this.activatePrismaticSource(false);
          } else if (inSingleBall && p.locksLit >= 2 && p.totalRampHits >= 18) {
            this.launchMultiball(4, 'quad_4');
          } else if (inSingleBall && p.locksLit >= 2 && p.totalRampHits >= 12) {
            this.launchMultiball(2, 'portal_2');
          } else {
            this.triggerCallout(
              'PORTAL WARP!',
              `${src.label} → ${dst.label}`,
              `hsl(${dst.hue}, 100%, 65%)`
            );
          }
          break;
        }
      }
    }

    const isMultiballNow =
      this.balls.length > 1 ||
      this.pendingBallLaunches.length > 0 ||
      this.telemetry.multiballMode !== 'none';

    // Collisions: One-Time Side Lane Save Posts (single-ball only — never save balls during multiball!)
    if (!isMultiballNow) {
      for (const post of this.sideLanePosts) {
        if (!post.active) continue;
        const dx = b.x - post.x;
        const dy = b.y - post.y;
        const dist = Math.hypot(dx, dy);
        const minDist = b.radius + post.radius;
        if (dist < minDist) {
          // Kick ball safely upward and inward back into play, then retract this post for the rest of the ball!
          b.x = post.x + (post.side === 'left' ? 10 : -10);
          b.y = post.y - minDist - 2;
          b.vx = post.side === 'left' ? 235 : -235;
          b.vy = -790;

          post.active = false;
          post.hitFlash = 1.0;

          if (this.screen === 'playing') {
            this.activePlayer.sideLaneSaves += 1;
            this.audio.playSideLaneSave();
            this.awardPoints(3500, post.x, post.y - 22, '#39ff14', 'SIDE SAVE!', true);
            this.spawnSparks(post.x, post.y, '#39ff14', 22);
            this.shockwaves.push({
              x: post.x,
              y: post.y,
              radius: 10,
              maxRadius: 72,
              color: '#39ff14',
              life: 0.4,
              maxLife: 0.4,
            });
            this.triggerCallout(
              'SIDE LANE SAVE!',
              `${post.side === 'left' ? 'LEFT' : 'RIGHT'} POST KICKBACK`,
              '#39ff14'
            );
          }
        }
      }
    }

    // Collisions: Flippers
    for (const fl of this.flippers) {
      this.resolveBallFlipper(b, fl, dt);
    }

    // Universal Anti-Stuck Velocity & Pocket Watchdog (outside shooter lane & not intentionally cradled on a held flipper)
    if (!b.inPlunger && !b.trappedDoorId && !b.activeRampId && b.x < PLUNGER_LEFT_WALL - 8 && b.y < 845) {
      const leftCradled =
        this.flippers[0].pressed &&
        !this.telemetry.tilted &&
        b.x > 60 &&
        b.x < 245 &&
        b.y > 700 &&
        b.y < 830;
      const rightCradled =
        this.flippers[1].pressed &&
        !this.telemetry.tilted &&
        b.x > 255 &&
        b.x < 440 &&
        b.y > 700 &&
        b.y < 830;
      const isIntentionallyCradled = leftCradled || rightCradled;

      if (isIntentionallyCradled) {
        b.stuckTimer = 0;
        b.pocketTimer = 0;
        b.anchorX = b.x;
        b.anchorY = b.y;
      } else {
        const speed = Math.hypot(b.vx, b.vy);
        if (speed < 45) {
          b.stuckTimer += dt;
        } else {
          b.stuckTimer = Math.max(0, b.stuckTimer - dt * 2.5);
        }

        const dispFromAnchor = Math.hypot(b.x - b.anchorX, b.y - b.anchorY);
        if (dispFromAnchor < 15) {
          b.pocketTimer += dt;
        } else {
          b.anchorX = b.x;
          b.anchorY = b.y;
          b.pocketTimer = 0;
        }

        if (b.stuckTimer >= 0.6 || b.pocketTimer >= 1.15) {
          // Kick smoothly back into open playfield (biased toward center & slightly upward if low)
          const targetX = 250 + (Math.random() - 0.5) * 60;
          const targetY = b.y > 680 ? 520 : b.y < 220 ? 340 : 440;
          let kx = targetX - b.x;
          let ky = targetY - b.y;
          const kLen = Math.hypot(kx, ky) || 1;
          kx /= kLen;
          ky /= kLen;
          const kickSpd = b.y > 700 ? 480 : 430;
          b.vx = kx * kickSpd;
          b.vy = ky * kickSpd;
          b.x += kx * 3;
          b.y += ky * 3;
          b.stuckTimer = 0;
          b.pocketTimer = 0;
          b.anchorX = b.x;
          b.anchorY = b.y;
          this.audio.playBouncerKick();
          this.spawnPrismaticBurst(b.x, b.y, 10, (this.time * 240) % 360);
        }
      }
    }

    // Center Drain Magnet Save (Tycoon upgrade — single-ball play only; never saves during multiball!)
    if (
      this.screen === 'playing' &&
      !isMultiballNow &&
      b.y > 830 &&
      b.y < 878 &&
      b.x > 195 &&
      b.x < 305 &&
      b.vy > 0 &&
      this.activePlayer.magnetCharges > 0
    ) {
      this.activePlayer.magnetCharges -= 1;
      b.vy = -880;
      b.vx = (250 - b.x) * 3.5;
      this.magnetFlash = 1;
      this.audio.playPortalWarp();
      this.spawnSparks(250, 848, '#39ff14', 20);
      this.triggerCallout('MAGNET SAVE!', 'COIL KICKBACK', '#39ff14', 'Ball saved! Shoot again!', 'hype', 'ball_saved');
      return false;
    }

    // Ball Drain check
    return b.y > TABLE_H + 28;
  }

  private completeRampShot(ramp: RampDef, _b: BallEntity): void {
    ramp.flash = 1;
    ramp.hits += 1;
    this.spawnPrismaticBurst(ramp.entry.x, ramp.entry.y, 14, ramp.hue);
    const p = this.activePlayer;
    p.rampCombos += 1;
    p.totalRampHits += 1;
    this.audio.playRampSweep(p.rampCombos);
    this.triggerImpactFeel({
      shake: this.telemetry.wizardModeActive ? 6.8 : 4.2,
      duration: this.telemetry.wizardModeActive ? 0.34 : 0.2,
      rumble: this.telemetry.wizardModeActive ? 0.78 : 0.4,
      rumbleDur: this.telemetry.wizardModeActive ? 0.45 : 0.24,
      recoilZ: -0.06,
      vibrate: this.telemetry.wizardModeActive ? [35, 25, 55, 25, 75] : [18, 22, 32],
      strongMag: this.telemetry.wizardModeActive ? 0.8 : 0.45,
      weakMag: 0.5,
    });
    const cityBonus = this.remix.cityId === 'summit_spectrum' ? 1.25 : 1;
    const rampUpgradeBonus = 1 + this.upgrades.rampOverdrive * 0.35;
    const rushBonus = (this.activeModeId === 'prism_rush' ? 2.5 : 1.0) * rampUpgradeBonus;

    // Stackable Multiball Multiplier (+0.5X per ramp combo during multiball!)
    if (this.balls.length >= 2) {
      this.multiballBonusMult = Math.min(4, this.multiballBonusMult + 0.5);
    }

    // Ultra-Rare Extra Ball Stage 2: After all 3 banks (EVO + BALLS + STEEL), chain consecutive ramps to light Extra Ball!
    if (this.screen === 'playing' && p.ebEvoDone && p.ebBallsDone && p.ebSteelDone && !p.ebLit && p.extraBallsEarned < 2) {
      p.ebRampStreak += 1;
      const reqStreak = 3 + p.extraBallsEarned;
      if (p.ebRampStreak >= reqStreak) {
        this.lightExtraBallChallenge();
      } else {
        this.popups.push({
          x: ramp.entry.x,
          y: ramp.entry.y - 36,
          text: `★ EB RAMP ${p.ebRampStreak}/${reqStreak}`,
          color: '#ffd400',
          life: 1.25,
          maxLife: 1.25,
          scale: 1.15,
        });
      }
    }

    if (this.telemetry.wizardModeActive) {
      this.telemetry.wizardJackpots += 1;
      this.triggerTopperShow('jackpot', 3.4);
      this.awardPoints(
        Math.round(16000 * cityBonus * this.shotMultiplier),
        ramp.entry.x,
        ramp.entry.y,
        '#ffd400',
        `⚡ DISPERSION SURGE #${this.telemetry.wizardJackpots}`,
        true
      );
      this.triggerCallout(
        `⚡ DISPERSION SURGE #${this.telemetry.wizardJackpots}!`,
        `${ramp.name} • 5X SPECTRUM BONUS`,
        '#ffd400'
      );
    } else {
      // Deep 2010s/2020s Ramp Combo Chain System (Crossover, Spiral Chain & Full Perimeter Trifecta!)
      const prevRamp = this.rampComboTimer > 0 ? this.lastRampId : null;
      this.rampsHitInCombo.add(ramp.id);
      this.rampComboTimer = 4.8;
      this.lastRampId = ramp.id;

      let comboBonusPts = 0;
      let comboLabel = `RAMP x${p.rampCombos}`;
      if (this.rampsHitInCombo.size >= 3) {
        this.shotMultiplier = Math.min(5, this.shotMultiplier + 2);
        this.shotMultTimer = 11.0;
        comboBonusPts = 15000;
        comboLabel = `PERIMETER TRIFECTA ${this.shotMultiplier}X!`;
        this.triggerBonusVfx('major', ramp.entry.x, ramp.entry.y, 48);
        this.triggerCallout('FULL PERIMETER TRIFECTA!', `ALL 3 RAMPS • ${this.shotMultiplier}X SHOT MULT`, '#ffd400');
        this.rampsHitInCombo.clear();
        this.addPrismaticCharge(16);
      } else if (prevRamp && prevRamp !== ramp.id) {
        this.shotMultiplier = Math.min(5, this.shotMultiplier + 1);
        this.shotMultTimer = 9.5;
        const isCrossover =
          (prevRamp === 'left_prism_ramp' && ramp.id === 'right_overdrive_ramp') ||
          (prevRamp === 'right_overdrive_ramp' && ramp.id === 'left_prism_ramp');
        comboBonusPts = isCrossover ? 4500 : 6000;
        comboLabel = isCrossover
          ? `CROSSOVER COMBO ${this.shotMultiplier}X!`
          : `SPIRAL CHAIN ${this.shotMultiplier}X!`;
        this.triggerBonusVfx('combo', ramp.entry.x, ramp.entry.y, ramp.hue);
        this.triggerCallout(
          isCrossover ? 'CROSSOVER RAMP COMBO!' : 'SPECTRUM SPIRAL CHAIN!',
          `${ramp.name} • SHOT MULT ${this.shotMultiplier}X`,
          `hsl(${ramp.hue}, 100%, 62%)`
        );
      }

      this.awardPoints(
        Math.round(((3000 + p.rampCombos * 600) + comboBonusPts) * cityBonus * rushBonus * this.shotMultiplier),
        ramp.entry.x,
        ramp.entry.y,
        `hsl(${ramp.hue}, 100%, 62%)`,
        comboLabel,
        true
      );
    }
    this.addPortalCharge(20);
    this.addPrismaticCharge(8);

    if (ramp.id === 'left_prism_ramp') this.recordBoardCollect('leftRamp', ramp.entry.x, ramp.entry.y);
    else if (ramp.id === 'center_spectrum_ramp') this.recordBoardCollect('centerRamp', ramp.entry.x, ramp.entry.y);
    else if (ramp.id === 'right_overdrive_ramp') this.recordBoardCollect('rightRamp', ramp.entry.x, ramp.entry.y);

    this.advanceMissionProgress(
      ramp.id === 'center_spectrum_ramp' ? 'center_ramp' : 'ramp',
      ramp.entry.x,
      ramp.entry.y
    );

    if (p.rampCombos > 0 && p.rampCombos % 6 === 0) {
      this.markModeObjectiveComplete('RAMP COMBO', ramp.entry.x, ramp.entry.y);
    }

    if (
      ramp.id === 'center_spectrum_ramp' &&
      p.prismaticCharge >= 100 &&
      this.balls.length === 1 &&
      this.telemetry.multiballMode === 'none' &&
      !this.telemetry.prismaticSourceActive &&
      !this.telemetry.wizardModeActive
    ) {
      this.activatePrismaticSource(false);
      return;
    }

    if (p.rampCombos > 0 && p.rampCombos % 5 === 0 && !this.meteorStorm.active && !this.telemetry.wizardModeActive) {
      this.triggerMeteorStorm();
    }

    // Check Ramp-Count Hidden Easter Eggs (5, 10, 15 ramps!)
    const unlockedBefore = this.easterEggs.getUnlockedIds().length;
    this.evaluateEasterEggs('ramp_milestone', ramp.entry.x, ramp.entry.y);
    const triggeredRampSecret = this.easterEggs.getUnlockedIds().length > unlockedBefore;

    if (!this.telemetry.wizardModeActive) {
      this.registerVaultRampProgress(ramp.entry.x, ramp.entry.y, ramp.name, triggeredRampSecret);
    }
  }

  private openTrapDoor(id: string, duration = 32): void {
    const td = this.trapDoors.find((d) => d.id === id);
    if (!td) return;
    td.open = true;
    td.openTimer = Math.max(td.openTimer, duration);
    td.flash = 1;
  }

  private handleBallDrain(ballId: number): void {
    if (this.screen === 'title') {
      this.setupAttractBall();
      return;
    }

    const idx = this.balls.findIndex((b) => b.id === ballId);
    if (idx === -1) return;

    const isMultiballActive =
      this.balls.length > 1 ||
      this.pendingBallLaunches.length > 0 ||
      this.telemetry.multiballMode !== 'none';

    // During any multiball mode, drained balls stay drained — NEVER save, NEVER auto-launch replacements,
    // and cancel any remaining queued multiball launches if a ball drains.
    if (isMultiballActive) {
      this.balls.splice(idx, 1);
      this.telemetry.ballSaverTimer = 0;
      this.telemetry.multiballBuildupTimer = 0;
      this.pendingBallLaunches = [];

      if (this.balls.length >= 1) {
        this.audio.playDrain('multiball');
        if (this.balls.length === 1) {
          this.telemetry.multiballMode = 'none';
          this.multiballBonusMult = 0;
          this.telemetry.multiballMultiplier = 1;
          if (!this.telemetry.prismaticSourceActive && !this.telemetry.wizardModeActive) {
            this.activePhysicsModifier = 'none';
            this.physicsModifierTimer = 0;
            this.activePlayer.vaultOpen = false;
            this.activePlayer.vaultRampHits = 0;
            this.trapDoors[0].open = false;
            this.trapDoors[0].openTimer = 0;
          }
          this.triggerCallout('MULTIBALL OVER', 'HIT RAMPS → VAULT', '#ffd400');
        }
        this.refreshLockObjectiveText();
        return;
      }
      // If 0 balls remain after draining during multiball, fall through to ball-loss (no ball save!)
    }

    // Single-ball play: brief post-plunge ball-saver ONLY when NOT in any multiball mode
    if (!isMultiballActive && this.telemetry.ballSaverTimer > 0 && !this.telemetry.tilted) {
      const saved = this.createPlungerBall();
      saved.inPlunger = false;
      saved.hasBeenLaunched = true;
      saved.vy = -1280;
      saved.vx = -16;
      this.balls[idx] = saved;
      this.telemetry.ballSaverTimer = 0; // Single save per ball; off for rest of this ball
      this.ballSaveStartedForBall = true;
      this.telemetry.autoLaunchFlash = 1.0;
      this.audio.playAutoPlungerSolenoid();
      this.triggerCallout('BALL SAVED!', 'AUTO-LAUNCH', '#00e5ff', 'Ball saved! Shoot again!', 'briefer', 'ball_saved');
      return;
    }

    // Cash in cumulative slingshot end-of-ball bonus (forfeited on TILT, classic pinball rules)
    const drainingPlayer = this.activePlayer;
    let slingBonusPayout = 0;
    if (!this.telemetry.tilted && drainingPlayer.slingshotBonusBank > 0) {
      slingBonusPayout = drainingPlayer.slingshotBonusBank * Math.max(1, drainingPlayer.multiplier);
      drainingPlayer.score += slingBonusPayout;
      if (drainingPlayer.score > this.highScore) {
        this.highScore = drainingPlayer.score;
      }
      this.scoreFeed.unshift({
        id: this.nextScoreFeedId++,
        label: `SLINGSHOT BONUS (${drainingPlayer.multiplier}X)`,
        points: slingBonusPayout,
        color: '#ff2e93',
        age: 0,
      });
      if (this.scoreFeed.length > 6) this.scoreFeed.pop();
    }
    drainingPlayer.slingshotHits = 0;
    drainingPlayer.slingshotTier = 0;
    drainingPlayer.slingshotBonusBank = 0;

    const completedBallNum = this.activePlayer.ball;
    const willFinishGame =
      this.playerCount === 2
        ? this.activePlayerIndex === 1 && this.players[0].ball + 1 > this.players[0].maxBalls
        : this.activePlayer.ball + 1 > this.activePlayer.maxBalls;

    this.telemetry.tilted = false;
    this.telemetry.tiltWarnings = 0;
    this.telemetry.comboChain = 0;
    this.telemetry.comboTimer = 0;
    this.telemetry.multiballMode = 'none';
    this.telemetry.multiballBuildupTimer = 0;
    this.multiballBonusMult = 0;
    this.telemetry.multiballMultiplier = 1;
    this.activePhysicsModifier = 'none';
    this.physicsModifierTimer = 0;
    this.telemetry.prismaticSourceActive = false;
    this.telemetry.prismaticSourceTimer = 0;
    this.telemetry.wizardModeActive = false;
    this.telemetry.wizardModeTimer = 0;
    this.activeMission = null;
    this.pendingBallLaunches = [];
    this.balls = [];
    this.plungerPull = 0;
    this.plungerCharging = false;
    this.flippers[0].pressed = false;
    this.flippers[1].pressed = false;

    if (willFinishGame) {
      // Final ball drained: immediately stop gameplay BGM & ring out the melancholic ending music
      // for 2.6s while the table strips down to its pure wireframe frame before Game Over appears.
      this.audio.playGameOver();
      this.gameOverDelayTimer = 2.6;
      this.triggerCallout(
        'FINAL BALL DRAINED',
        slingBonusPayout > 0
          ? `SLING BONUS +${slingBonusPayout.toLocaleString()} • GAME OVER`
          : 'GAME OVER',
        '#ff2e93'
      );
      return;
    }

    // Non-final ball drained: play the distinct end-of-ball chime and give 2.1s of breathing room
    // before loading the next ball into the shooter lane.
    this.audio.playDrain('ball_end');
    this.pendingBallEndSlingPayout = slingBonusPayout;
    this.ballEndPauseTimer = 2.1;
    this.triggerCallout(
      `BALL ${completedBallNum} COMPLETE`,
      slingBonusPayout > 0
        ? `SLING BONUS +${slingBonusPayout.toLocaleString()} • NEXT BALL LOADING…`
        : 'NEXT BALL LOADING…',
      '#00e5ff'
    );
  }

  private completeBallTransition(): void {
    const slingBonusPayout = this.pendingBallEndSlingPayout;
    this.pendingBallEndSlingPayout = 0;

    if (this.playerCount === 2) {
      const p0 = this.players[0];
      const p1 = this.players[1];
      if (this.activePlayerIndex === 0) {
        this.activePlayerIndex = 1;
      } else {
        p0.ball += 1;
        p1.ball += 1;
        this.activePlayerIndex = 0;
      }
      if (this.activePlayer.ball > this.activePlayer.maxBalls) {
        this.finishGame(false);
        return;
      }
    } else {
      this.activePlayer.ball += 1;
      if (this.activePlayer.ball > this.activePlayer.maxBalls) {
        this.finishGame(false);
        return;
      }
    }

    this.activePlayer.magnetCharges = this.upgrades.magnetSave;
    this.resetSideLanePosts();
    this.syncTableStateToActivePlayer();
    this.balls = [this.createPlungerBall()];
    this.plungerPull = 0;
    this.plungerOscDir = 1;
    this.plungerCharging = false;
    this.lastLaunchPrecision = false;
    this.plungerFlipperCode = '';
    this.telemetry.skillShotActive = true;
    this.skillShotTimer = SKILL_SHOT_WINDOW_SEC;
    this.ballSaveStartedForBall = false;
    this.telemetry.ballSaverTimer = 0;
    this.onProgressPersist();
    this.refreshLockObjectiveText();
    this.triggerCallout(
      `P${this.activePlayerIndex + 1} • BALL ${this.activePlayer.ball}/${this.activePlayer.maxBalls}`,
      slingBonusPayout > 0
        ? `SLING BONUS +${slingBonusPayout.toLocaleString()} • AIM LIT LANE!`
        : 'AIM LIT LANE • SPECTRUM SWEET SPOT!',
      '#ffd400'
    );
  }

  public evaluateEasterEggs(trigger: EasterEggTriggerKind, x = 250, y = 320): void {
    if (this.screen !== 'playing') return;
    const p = this.activePlayer;
    const triggered = this.easterEggs.evaluate(
      trigger,
      {
        skillShotStreak: p.skillShotStreak,
        precisionSkillShots: p.precisionSkillShots,
        totalSkillShots: p.totalSkillShots,
        totalRampHits: p.totalRampHits,
        comboChain: this.telemetry.comboChain,
        flipperSequence: this.plungerFlipperCode,
        wireframeArtId: this.remix.wireframeArtId,
        activeModeId: this.activeModeId,
        ballsInPlay: this.balls.length,
        score: p.score,
      },
      this.time
    );
    for (const def of triggered) {
      this.applyEasterEggReward(def, x, y);
    }
  }

  private applyEasterEggReward(def: EasterEggDefinition, x: number, y: number): void {
    const p = this.activePlayer;
    this.prismPulse = 1.65;
    this.triggerTopperShow('easter_egg', 4.2);
    this.spawnSparks(x, y, def.accentColor, 32);
    this.shockwaves.push({
      x,
      y,
      radius: 16,
      maxRadius: 165,
      color: def.accentColor,
      life: 0.55,
      maxLife: 0.55,
    });

    if (def.id === 'precision_launch') {
      if (!p.vaultOpen) {
        this.registerVaultRampProgress(x, y, 'PRECISION VAULT BOOST');
      } else {
        this.openTrapDoor('mirror_hideaway', 45);
      }
      return;
    }

    if (def.id === 'vault_surge') {
      this.audio.playLockChime(3);
      this.openVaultDoor(136, 472, false);
      this.setPhysicsModifier('turbo_flippers', 20, false);
      this.awardPoints(25000, x, y, def.accentColor, 'SECRET: VAULT SURGE!', true);
      this.triggerCallout(
        `★ ${def.name} ★`,
        def.rewardSummary,
        def.accentColor,
        'Secret feature unlocked! Vault Surge engaged!',
        'hype',
        'vault_open'
      );
      return;
    }

    if (def.id === 'prism_overclock') {
      this.audio.playPrismaticSource();
      p.portalCharge = 100;
      this.addPrismaticCharge(40);
      this.resetSideLanePosts();
      this.awardPoints(35000, x, y, def.accentColor, 'SECRET: PRISM OVERCLOCK!', true);
      if (this.balls.length < 2 && this.pendingBallLaunches.length === 0) {
        this.pendingBallLaunches.push({ delay: MULTIBALL_BUILDUP_SEC, fromPortal: true });
        this.telemetry.ballSaverTimer = 0;
        this.telemetry.multiballBuildupTimer = MULTIBALL_BUILDUP_SEC;
        if (this.telemetry.multiballMode === 'none') {
          this.telemetry.multiballMode = 'portal_2';
        }
      }
      this.triggerCallout(
        '★ OVERCLOCK MULTIBALL! ★',
        'GET READY • EXTRA BALL IN 2s!',
        def.accentColor,
        'Multiball! Prism Overclock unlocked!',
        'hype',
        'multiball'
      );
      return;
    }

    if (def.id === 'chrome_resonance') {
      this.audio.playCrystalChime();
      this.awardPoints(15000, x, y, def.accentColor, 'EASTER EGG!', true);
      this.uncoverNextClue(x, y);
      this.triggerCallout(
        `✦ ${def.name} ✦`,
        def.rewardSummary,
        def.accentColor
      );
      return;
    }

    if (def.id === 'ramp_secret_5') {
      this.audio.playCrystalChime();
      this.openTrapDoor('mirror_hideaway', 45);
      this.awardPoints(20000, x, y, def.accentColor, '5-RAMP SECRET!', true);
      this.uncoverNextClue(x, y);
      this.triggerCallout(
        `✦ ${def.name} ✦`,
        def.rewardSummary,
        def.accentColor,
        'Five ramps looped! You just unlocked a hidden prism secret!',
        'oracle',
        'ramp_easter_5'
      );
      return;
    }

    if (def.id === 'ramp_secret_10') {
      this.audio.playPrismaticSource();
      this.openCreatureMouth(16, false);
      p.portalCharge = 100;
      this.resetSideLanePosts();
      this.setPhysicsModifier('super_elastic', 15, false);
      this.awardPoints(40000, x, y, def.accentColor, '10-RAMP SECRET!', true);
      this.triggerCallout(
        `✦ ${def.name} ✦`,
        def.rewardSummary,
        def.accentColor,
        'Ten ramp loops! Secret prism overdrive chamber unlocked!',
        'hype',
        'ramp_easter_10'
      );
      return;
    }

    if (def.id === 'ramp_secret_15') {
      this.audio.playWizardModeFanfare();
      p.multiplier = Math.min(10, p.multiplier + 1);
      this.openVaultDoor(136, 472, false);
      this.awardPoints(75000, x, y, def.accentColor, '15-RAMP MASTER SECRET!', true);
      this.triggerCallout(
        `★ ${def.name} ★`,
        def.rewardSummary,
        def.accentColor,
        'Fifteen ramps! You uncovered the secret master ramp vault!',
        'hype',
        'ramp_easter_15'
      );
      return;
    }

    // Generic reward hook for any future registered Easter Egg
    this.audio.playCrystalChime();
    this.awardPoints(15000, x, y, def.accentColor, def.name, true);
    this.triggerCallout(`✦ ${def.name} ✦`, def.rewardSummary, def.accentColor);
  }

  private finishGame(audioAlreadyPlayed = false): void {
    this.screen = 'gameover';
    this.gameOverDelayTimer = 0;
    this.ballEndPauseTimer = 0;
    this.resetRunEconomy();
    if (!audioAlreadyPlayed) {
      this.audio.playGameOver();
    }
    this.onProgressPersist();
    const winner =
      this.playerCount === 2
        ? this.players[0].score >= this.players[1].score
          ? 'P1 WINS!'
          : 'P2 WINS!'
        : `SCORE ${this.players[0].score.toLocaleString()}`;
    this.triggerCallout('GAME OVER', winner, '#ff2e93', 'Great run on Prismatic! Step right up for another game.', 'hype', 'game_over');
  }

  private resolveBallSegment(
    b: BallEntity,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    restitution: number,
    dt: number,
    onImpact?: (impactSpeed: number, cx: number, cy: number, nx: number, ny: number) => void
  ): boolean {
    const abx = x2 - x1;
    const aby = y2 - y1;
    const lenSq = abx * abx + aby * aby;
    if (lenSq < 0.0001) return false;
    const t = Math.max(0, Math.min(1, ((b.x - x1) * abx + (b.y - y1) * aby) / lenSq));
    const cx = x1 + t * abx;
    const cy = y1 + t * aby;
    const dx = b.x - cx;
    const dy = b.y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < b.radius && dist > 0.0001) {
      const nx = dx / dist;
      const ny = dy / dist;
      b.x = cx + nx * b.radius;
      b.y = cy + ny * b.radius;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        const impactSpeed = -vn;
        // Realistic speed-dependent restitution: damp tiny micro-bounces cleanly in corners
        const effectiveRest = Math.abs(vn) < 48 ? restitution * 0.45 : restitution;
        b.vx -= (1 + effectiveRest) * vn * nx;
        b.vy -= (1 + effectiveRest) * vn * ny;
        // Substep-dt-scaled tangential rail/rubber friction so balls glide cleanly along walls & inlanes
        const tx = -ny;
        const ty = nx;
        const vt = b.vx * tx + b.vy * ty;
        const wallDrag = Math.min(0.06, 2.2 * dt);
        b.vx -= vt * wallDrag * tx;
        b.vy -= vt * wallDrag * ty;
        if (onImpact) {
          onImpact(impactSpeed, cx, cy, nx, ny);
        }
      }
      return true;
    }
    return false;
  }

  private resolveBallFlipper(b: BallEntity, fl: FlipperEntity, dt: number): void {
    const tipX = fl.pivot.x + Math.cos(fl.angle) * fl.length;
    const tipY = fl.pivot.y + Math.sin(fl.angle) * fl.length;
    const abx = tipX - fl.pivot.x;
    const aby = tipY - fl.pivot.y;
    const lenSq = abx * abx + aby * aby;
    const t = Math.max(0, Math.min(1, ((b.x - fl.pivot.x) * abx + (b.y - fl.pivot.y) * aby) / lenSq));
    const cx = fl.pivot.x + t * abx;
    const cy = fl.pivot.y + t * aby;
    const flRadius = fl.baseRadius + (fl.tipRadius - fl.baseRadius) * t;
    const dx = b.x - cx;
    const dy = b.y - cy;
    const dist = Math.hypot(dx, dy);
    const minDist = b.radius + flRadius;

    if (dist < minDist) {
      // Handle rare exact-center overlap by pushing cleanly upward off the flipper
      const nx = dist > 0.0001 ? dx / dist : fl.side === 'left' ? 0.35 : -0.35;
      const ny = dist > 0.0001 ? dy / dist : -0.94;
      b.x = cx + nx * (minDist + 0.05);
      b.y = cy + ny * (minDist + 0.05);

      // Velocity of the flipper surface at contact point
      const rx = cx - fl.pivot.x;
      const ry = cy - fl.pivot.y;
      const surfVx = -fl.angularVelocity * ry;
      const surfVy = fl.angularVelocity * rx;

      const relVx = b.vx - surfVx;
      const relVy = b.vy - surfVy;
      const vn = relVx * nx + relVy * ny;

      const activeFlip = Math.abs(fl.angularVelocity) > 2.2;
      if (vn < 0) {
        const powerMult = this.telemetry.flipperPowerMult;
        // Authentic virtual pinball flipper rubber:
        // Resting flipper has low bounce (0.18) so missed shots drain cleanly
        const restitution = activeFlip ? Math.min(0.94, 0.76 * (0.92 + powerMult * 0.1)) : 0.18;
        b.vx -= (1 + restitution) * vn * nx;
        b.vy -= (1 + restitution) * vn * ny;

        // Substep-dt-scaled tangential flipper rubber friction (never glues balls at 720Hz!)
        const tx = -ny;
        const ty = nx;
        const relVt = relVx * tx + relVy * ty;
        const gripRate = activeFlip ? 4.5 : fl.pressed ? 8.5 : 1.6;
        const grip = Math.min(0.14, gripRate * dt);
        b.vx -= relVt * grip * tx;
        b.vy -= relVt * grip * ty;

        // Crisp lever-arm shot impulse scaled by contact point t (base = controlled backhand, tip = fast laser shot)
        if (Math.abs(fl.angularVelocity) > 4.0) {
          const lever = 0.58 + t * 0.78;
          b.vx += surfVx * 0.37 * lever * powerMult;
          b.vy += surfVy * 0.42 * lever * powerMult;
          const sparkColor =
            this.telemetry.flipperPowerMode === 'PRISMATIC'
              ? `hsl(${(this.time * 320) % 360}, 100%, 65%)`
              : this.telemetry.flipperPowerMode === 'OVERDRIVE'
                ? '#ff2e93'
                : this.telemetry.flipperPowerMode === 'COMBO'
                  ? '#ffd400'
                  : '#00e5ff';
          this.spawnSparks(cx, cy, sparkColor, this.telemetry.flipperPowerMode === 'PRISMATIC' ? 10 : 6);
        }
      }

      // Smooth downhill roll-off assist whenever a ball rests on top of a stationary/resting flipper (including pivot!)
      if (!fl.pressed && Math.abs(fl.angularVelocity) < 1.2 && ny < -0.2) {
        const dirX = Math.cos(fl.angle);
        const dirY = Math.sin(fl.angle);
        const vDown = b.vx * dirX + b.vy * dirY;
        if (vDown < 110) {
          const assist = (t < 0.22 ? 680 : 420) * dt;
          b.vx += dirX * assist;
          b.vy += dirY * assist;
        }
      }
    }
  }

  private getPolylineLength(pts: Vec2[]): number {
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    }
    return Math.max(1, total);
  }

  private samplePolyline(pts: Vec2[], t: number): Vec2 {
    const total = this.getPolylineLength(pts);
    const targetDist = Math.max(0, Math.min(1, t)) * total;
    let accum = 0;
    for (let i = 1; i < pts.length; i++) {
      const segLen = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      if (accum + segLen >= targetDist && segLen > 0.001) {
        const localT = (targetDist - accum) / segLen;
        return {
          x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * localT,
          y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * localT,
        };
      }
      accum += segLen;
    }
    return pts[pts.length - 1];
  }

  private spawnSparks(x: number, y: number, color: string, count: number): void {
    // Cap total active particles so bursts stay crisp and never clutter playfield visibility
    const maxParticles = 96;
    if (this.particles.length > maxParticles - count) {
      this.particles.splice(0, Math.min(this.particles.length, this.particles.length - (maxParticles - count)));
    }
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 95 + Math.random() * 240;
      const life = 0.18 + Math.random() * 0.22;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life,
        maxLife: life,
        size: 1.8 + Math.random() * 1.8,
        color,
      });
    }
  }

  /** Crisp, fast-fading full-spectrum prismatic particle burst that clears the ball quickly */
  private spawnPrismaticBurst(x: number, y: number, count: number, baseHue = 0): void {
    const maxParticles = 96;
    if (this.particles.length > maxParticles - count) {
      this.particles.splice(0, Math.min(this.particles.length, this.particles.length - (maxParticles - count)));
    }
    for (let i = 0; i < count; i++) {
      const a = (i / Math.max(1, count)) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const spd = 140 + Math.random() * 220;
      const life = 0.16 + Math.random() * 0.18;
      const hue = (baseHue + (i / Math.max(1, count)) * 360) % 360;
      this.particles.push({
        x: x + Math.cos(a) * 6,
        y: y + Math.sin(a) * 6,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life,
        maxLife: life,
        size: 1.6 + Math.random() * 1.6,
        color: `hsl(${Math.round(hue)}, 100%, 64%)`,
      });
    }
  }
}
