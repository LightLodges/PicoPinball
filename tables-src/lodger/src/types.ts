export type ScreenState = 'title' | 'playing' | 'gameover';

export type CameraPresetId = 'full' | 'full_tilted' | 'ramps' | 'stoplight' | 'diner' | 'study' | 'lodge' | 'slot';

export interface TourStop {
  id: CameraPresetId;
  kicker: string;
  title: string;
  desc: string;
  targetHint: string;
  lookAt: { x: number; y: number; z: number };
  camOffset: { x: number; y: number; z: number };
}

export type ActiveMode =
  | 'normal'
  | 'lodge_escape'
  | 'owl_swarm'
  | 'mirror_multiball'
  | 'mystery_jackpot'
  | 'golden_pearl'
  | 'echoes_multiball'
  | 'finale_multiball';

export type RampId = 'sheriff' | 'timberline' | 'roadhouse';

export type CalloutAccent = 'gold' | 'cyan' | 'crimson' | 'lavender' | 'emerald';

export type DifficultyMode = 'casual' | 'standard' | 'tournament';

export type NextGoalId = 'lodge_escape' | 'owl_lock' | 'mystery' | 'solve_mystery' | 'finale';

export interface BallEntity {
  id: number;
  x: number;
  z: number;
  y: number;
  vx: number;
  vz: number;
  radius: number;
  inShooterLane: boolean;
  touchedFlipper: boolean;
  onRamp: boolean;
  rampId: RampId | null;
  rampT: number;
  lastCompletedRamp: RampId | null;
  rampRollback?: boolean;
  rampPeakT?: number;
  rampVelT?: number;
  rampCooldown?: number;
  scoopId: string | null;
  scoopTimer: number;
  portalCooldown: number;
  launchGraceTimer: number;
  dinerDwellTimer?: number;
  sideDwellTimer?: number;
  stuckTimer?: number;
  anchorX?: number;
  anchorZ?: number;
  pendingRemoval?: boolean;
  trail: Array<{ x: number; y: number; z: number }>;
}

export interface FlipperState {
  id: 'lower_left' | 'lower_right' | 'upper_left' | 'upper_right';
  side: 'left' | 'right';
  pivotX: number;
  pivotZ: number;
  length: number;
  radiusBase: number;
  radiusTip: number;
  restAngle: number;
  activeAngle: number;
  angle: number;
  prevAngle: number;
  angularVelocity: number;
  pressed: boolean;
  kickWindow?: number;
}

export interface DropTarget {
  id: string;
  zone: 'lodge' | 'diner' | 'tree';
  x: number;
  z: number;
  width: number;
  angle: number;
  down: boolean;
  popupOnly?: boolean;
  hitFlash: number;
  label: string;
}

export interface StandupTarget {
  id: string;
  zone:
    | 'sawmill'
    | 'timberline'
    | 'jukebox'
    | 'school'
    | 'welcome_sign'
    | 'percolator'
    | 'white_horse'
    | 'football'
    | 'border'
    | 'diner_secret'
    | 'diner_lounge'
    | 'diner_wall'
    | 'phone_target'
    | 'forest_alcove'
    | 'timber_study'
    | 'bookshelf_switch'
    | 'slot_secret'
    | 'diary'
    | 'cedar_log'
    | 'donut'
    | 'letter'
    | 'railcar'
    | 'meals_edge'
    | 'slot_machine'
    | 'roadhouse_booth'
    | 'tracker'
    | 'whisperer'
    | 'bonus_bell'
    | 'gotta_light';
  x: number;
  z: number;
  width: number;
  angle: number;
  lit: boolean;
  down?: boolean;
  disappearsOnHit?: boolean;
  hitFlash: number;
  points: number;
  label: string;
}

export interface LodgeFurnitureTarget {
  id: 'lodge_chair' | 'lodge_lamp' | 'lodge_statue';
  x: number;
  z: number;
  radius: number;
  hit: boolean;
  hitFlash: number;
  label: string;
}

export interface RolloverLane {
  id: string;
  zone: 'town_sign' | 'sawmill_orbit' | 'upper_clue';
  x: number;
  z: number;
  radius: number;
  lit: boolean;
  oncePerBall?: boolean;
  hitFlash: number;
  cooldown: number;
  label: string;
}

export interface HideawayScoop {
  id: 'hideaway_cellar' | 'hideaway_booth' | 'hideaway_owl_cave';
  x: number;
  z: number;
  radius: number;
  kickVx: number;
  kickVz: number;
  cooldown: number;
  hitFlash: number;
  label: string;
}

export interface Bumper {
  id: string;
  zone: 'forest' | 'electric' | 'diner' | 'diner_side' | 'forest_side';
  x: number;
  z: number;
  radius: number;
  kickSpeed: number;
  hitFlash: number;
  points: number;
  label: string;
}

export interface PinballState {
  screen: ScreenState;
  score: number;
  highScore: number;
  lives: number; // balls remaining
  ballNumber: number; // 1..(3 + extraBallsAwarded)
  activeBalls: number;
  coffeeMultiplier: number; // 1..5
  pieDoubleTimer: number; // >0 means 2x pie scoring active
  skillShotTimer: number; // >0 means plunge skill shots active
  upperSkillShotTimer: number; // >0 means upper-flipper combo / hideaway skill shot active
  dinerTargetsLit: number; // 0..3
  sheriffLoops: number;
  timberlineLoops: number;
  stageLoops: number;
  totalRampHits: number;
  rampEscalationBonus: number;
  rampCascadeTimer: number;
  rampMilestonesReached: number[];
  rampComboCount: number; // consecutive ramp shots within combo window
  rampComboTimer: number;
  rampComboName: string;
  lastComboRamp: RampId | null;
  nextComboRamps: RampId[];
  lastHitId: string;
  consecutiveHitCount: number;
  sameRampStreakId: RampId | null;
  sameRampStreakCount: number;
  sameRampProgressiveBonus: number;
  echoesMultiballCount: number;
  sapphireClues: number; // 0..21 clues lighting the 7 Sapphire Rose petals above lower flippers
  sapphireCluesRequired: number;
  sapphireReady: boolean; // true when all 7 Sapphire Rose petals are lit to solve the mystery
  finaleJackpotsHit: number;
  shotComboCount: number; // consecutive distinct scoring shots within combo window
  shotComboTimer: number;
  shotComboMultiplier: number; // 1..6 escalating bonus multiplier
  owlCaveVisits: number;
  treeLocks: number; // 0..3
  owlLockLit: boolean; // true once all 3 forest targets are cleared, enabling next Owl Lock
  lodgeComboHits: number; // 0..4
  lodgeComboTimer: number;
  lodgeFurnitureActive: boolean; // pop-up chair/lamp/statue visible & collidable
  lodgeFurnitureHits: number; // 0..3 struck during current pop-up window
  slotSevens: number; // 0..3 toward 777 jackpot on main-playfield left slot machine
  slotHitsProgress: number; // 0..5 hits required to complete 777
  slotSpinTimer: number; // >0 while reels are actively spinning
  ballSaveTimer: number; // >0 means draining balls auto-relaunch safely
  ceilingFanSaveActive: boolean; // true when far-left ceiling fan occasionally guards the left drain
  angelSaveActive: boolean; // true when guardian angel occasionally appears at center drain to save ball
  clueChainSteps: string[]; // subset of ['cedar_log', 'diary', 'donut']
  clueChainCompletions: number;
  footballHits: number; // 0..3 ("Run for the Football" challenge)
  footballTouchdowns: number;
  borderHits: number; // 0..3 ("Cross the Border" challenge)
  borderCrossings: number;
  sideCluesFound: number; // Secret Diner Side Area, Slot Alcove & Timber Study clues
  bookshelfOpenTimer: number; // >0 while back-left rotating bookshelf is swung open
  studyCluesFound: number; // 0..3 secret clues collected inside Timber Study
  mirrorSeals: number; // 0..3 seals broken (each lights a Mirror Lock)
  mirrorLocks: number; // 0..3 physical balls locked in Mirror Portal
  mirrorPortalUnlocked: boolean;
  mysteryLetters: number; // 0..7 letters toward spelling M-Y-S-T-E-R-Y
  bumperClueHits: number; // 0..6 hits toward next MYSTERY letter
  mysteryPortalOpen: boolean; // true when MYSTERY is spelled, opening Mirror-Ball locks
  itSpiritActive: boolean; // recurring mountain pass darkness ("IT")
  itSpiritTimer: number;
  itSpiritHitsRemaining: number;
  railcarCluesFound: number;
  mealsOnWheelsTimer: number; // >0 means all targets award bonus points
  mealsOnWheelsUsedThisBall: boolean; // true once triggered during the current ball
  gottaLightUsedThisBall: boolean; // true once "Gotta Light?" is hit during the current ball
  mirrorTwinUsedThisBall: boolean; // true once 2-ball Mirror Twin event has triggered on the current ball
  outlanePostsActive: [boolean, boolean]; // [left, right] temporary outlane saver posts currently raised
  outlanePostsUsedThisBall: [boolean, boolean]; // [left, right] true once hit on the current ball (1x/ball)
  shooterIdleTimer: number; // seconds a ball has sat idle in the launcher lane
  shooterAutoLaunchIn: number; // countdown seconds until auto-shoot (0 when not waiting)
  dreamyModeTimer: number; // >0 means Jukebox Diner Jazz & floating ball physics
  stageSingerTimer: number; // >0 means Roadhouse stage spotlight performance is active
  stagePerformerIndex: number; // 0 = Velvet Singer, 1 = Very Tall Man shaking his head, 2 = Noir Crooner
  extraBallHits: number; // 0..8+ hits on Extra Ball targets (Tracker / Whisper)
  extraBallHitsRequired: number;
  extraBallClockRequired: number;
  extraBallsAwarded: number;
  clockMinutes: number; // In-game mystery clock in minutes (e.g. 2:25 = 145; 2:37 = 157 & 3:17 = 197 open portals!)
  clockPortalsOpened: number; // Portal times triggered via the in-game clock
  noirStrobeTimer: number; // >0 means Black-and-White Noir Strobe freeze & float mode active
  sweepingBonusCount: number;
  goldenPearlAvailable: boolean; // true during multiball; shoot Lodge to retrieve pearl
  goldenPearlSpaceTimer: number; // >0 means outer space lavender sea & tower transformation active
  goldenPearlsCollected: number;
  pieLanesLit: number; // 0..3 P-I-E top rollover lanes
  pieTimeTimer: number; // >0 during PIE TIME freeze/spotlight interlude when P-I-E are all lit
  lockersCleared: number; // 0..2 high school lockers
  lockerHits: number; // 0..3 hits before lockers disappear
  lockerDoorRevealed: boolean; // true once lockers disappear to reveal home trap door
  townTargetsHit: number; // unique town targets discovered
  townTargetsTotal: number;
  hideawaysFound: number;
  jukeboxDanceTimer: number;
  mode: ActiveMode;
  modeTimer: number;
  tvStaticTimer: number;
  tvSecretValue: number;
  tvSecretLabel: string;
  lavenderWashTimer: number;
  lodgeCurtainTimer: number; // >0 during brief red velvet curtain draw-closed animation around the Lodge
  lodgeCurtainsClosedThisBall: boolean; // true once the Lodge red curtains have closed on the current ball (max 1x/ball)
  strobeFlashTimer: number;
  lightningBoltTimer: number;
  lightningFrom: { x: number; z: number };
  lightningTo: { x: number; z: number };
  spectralOwlActive: boolean;
  spectralOwlTimer: number;
  playIntroTimer: number; // >0 during ~0.85s Play button owl fly-by & stoplight red->green animation
  nextMilestone: number;
  plungerCharge: number; // 0..1
  tiltWarnings: number;
  tilted: boolean;
  dmdTitle: string;
  dmdSubtitle: string;
  dmdHoldTimer: number;
  calloutTitle: string;
  calloutSubtitle: string;
  calloutAccent: CalloutAccent;
  calloutTimer: number;
  howToPlayOpen: boolean;
  creditsOpen: boolean;
  recorderText: string;
  recorderSpeaker: string;
  recorderCategory: string;
  recorderTimer: number;
  recorderTapeIndex: number;
  storiesHeardCount: number;
  storiesTotal: number;
  cameraZoom: number;
  cameraPreset: CameraPresetId;
  tourIndex: number;
  tourPaused: boolean;
  totalMultiplier: number; // additive multiplier capped at 6x
  difficulty: DifficultyMode;
  nightShiftActive: boolean;
  nightShiftTimer: number;
  nightShiftShots: number;
  nextGoal: NextGoalId;
  lodgeEscapeDone: boolean;
  owlLockDone: boolean;
  mysteryDone: boolean;
  solveMysteryReady: boolean;
  modesCompletedCount: number;
  lodgeHitsRequired: number;
  owlHitsRequired: number;
  sanctumNeedsRelight: boolean;
  sanctumRelightHits: number;
  allPhonesRingTimer: number; // >0 while every telephone across all rooms lights up and rings together
  singlePhoneRingTimer: number; // >0 while a struck room telephone flashes and rings
  ballSaveArmedThisBall: boolean; // true once initial plunge ball save has been armed for the current ball
  reduceFlashing: boolean; // when true: no strobes at all, only slow fades
  photoNoticeVisible: boolean; // first-run photosensitivity notice on title screen
  player: { x: number; y: number; z: number };
}

declare global {
  interface Window {
    pillowfort?: {
      storage?: {
        get<T = unknown>(key: string, defaultValue?: T): Promise<T>;
        set(key: string, value: unknown): Promise<void>;
        delete(key: string): Promise<void>;
        onAutoSave?(
          callback: () => Record<string, unknown>,
          options?: { intervalMs?: number }
        ): () => void;
      };
      gamepad?: unknown;
      multiplayer?: unknown;
    };
  }
}
