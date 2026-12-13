export type GameScreen = 'title' | 'playing' | 'gameover';

export type LightingMode = 'afternoon' | 'fright_night' | 'graduate_day' | 'tycoon_rush';

export type ParkStatus = 'normal' | 'sunset' | 'storm' | 'open_late';

export type SkillShotZone = 'under' | 'good' | 'perfect' | 'over';

export type CameraViewMode = 'full' | 'action' | 'arcade' | 'topdown';

export type BurstStyle = 'spark' | 'confetti' | 'splash' | 'jackpot';

export type TycoonUpgradeId =
  | 'fastPass'
  | 'goldenBumpers'
  | 'kickbackShield'
  | 'magnetLift'
  | 'coasterOverdrive'
  | 'weatherDome'
  | 'permMultiplier'
  | 'fireworksFrenzy'
  | 'extraBall'
  | 'parkExpansion'
  | 'vipMultiball';

export interface TycoonUpgradeInfo {
  id: TycoonUpgradeId;
  name: string;
  tagline: string;
  cost: number;
  purchased: boolean;
  repeatable?: boolean;
  category: 'permanent' | 'repeatable' | 'secret';
  level?: number;
  maxLevel?: number;
  buttonLabel?: string;
  accentHex: string;
}

export type EasterEggId =
  | 'golden_ticket'
  | 'mystery_duck'
  | 'midnight_finale'
  | 'secret_express';

export interface HighScoreEntry {
  initials: string;
  score: number;
  rides?: number;
  date?: string;
}

export type HapticPattern =
  | 'flipper_press'
  | 'flipper_hit'
  | 'bumper'
  | 'slingshot'
  | 'drop_target'
  | 'nudge'
  | 'ramp'
  | 'skill_shot'
  | 'jackpot'
  | 'multiball';

export interface IntroOverlayState {
  active: boolean;
  isWelcomeBeat: boolean;
  stepIndex: number;
  totalSteps: number;
  title: string;
  subtitle: string;
  accentColor: string;
  progress: number;
}

export interface BallState {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  active: boolean;
  inPlunger: boolean;
  onRampId: string | null;
  rampT: number;
  rampSpeed: number;
  onTunnelId: string | null;
  tunnelT: number;
  tunnelCooldown: number;
  heldAt: 'none' | 'manor' | 'trapdoor' | 'droptower' | 'logFlume' | 'safariCruise' | 'carRide';
  holdTimer: number;
  holdDuration: number;
  holdPulseTimer?: number;
  colorOverride: number | null;
  colorOverrideTimer: number;
  trail: Array<{ x: number; y: number; z: number }>;
}

export interface TrainTunnelDef {
  id: 'canyonExpress' | 'summitExpress';
  name: string;
  short: string;
  entryX: number;
  entryZ: number;
  entryRadius: number;
  exitX: number;
  exitZ: number;
  exitVx: number;
  exitVz: number;
  points: number;
  color: number;
  accentHex: string;
  controlPoints: Array<[number, number, number]>;
  hitFlash: number;
  uses: number;
}

export interface FlipperDef {
  id: 'lowerLeft' | 'lowerRight' | 'upperLeft' | 'upperRight';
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
  hitFlash: number;
  recoil: number;
}

export interface WallSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  restitution?: number;
  isSlingshot?: 'left' | 'right';
  oneWayNormal?: { x: number; z: number }; // allows ball through in direction of normal
}

export interface BumperDef {
  id: string;
  x: number;
  z: number;
  radius: number;
  impulse: number;
  points: number;
  color: number;
  hitFlash: number;
}

export interface ShopTargetDef {
  id: string;
  shopName: string;
  itemName: string;
  x: number;
  z: number;
  radius: number;
  angle: number;
  points: number;
  color: number;
  collected: boolean;
  hitFlash: number;
}

export interface SpinnerDef {
  id: 'carousel' | 'whirlwind';
  name: string;
  x: number;
  z: number;
  width: number;
  spinAngle: number;
  spinVel: number;
  pointsPerRev: number;
  lastTriggerTime: number;
}

export interface CoasterRampDef {
  id: 'wing' | 'water' | 'suspended' | 'hyper';
  name: string;
  subtitle: string;
  entryX: number;
  entryZ: number;
  entryRadius: number;
  minSpeed: number;
  dirX: number;
  dirZ: number;
  points: number;
  color: number;
  exitVx: number;
  exitVz: number;
  controlPoints: Array<[number, number, number]>;
  hitFlash: number;
  completions: number;
  stuntName: string;
  stuntKind: 'loop' | 'corkscrew';
  stuntT: number;
  stuntMultiplier: number;
  stuntCapital: number;
  stuntFlash: number;
}

export type NewRideId =
  | 'ferrisWheel'
  | 'logFlume'
  | 'bumperCars'
  | 'monorail'
  | 'swingShip'
  | 'cometScrambler'
  | 'safariCruise'
  | 'auroraTower';

export interface PlayfieldRideDef {
  id: NewRideId;
  name: string;
  short: string;
  subtitle: string;
  x: number;
  z: number;
  radius: number;
  points: number;
  color: number;
  accentHex: string;
  outdoor: boolean;
  kind: 'orbit' | 'saucer' | 'bumper' | 'pendulum' | 'spinner' | 'tower';
  kickVx: number;
  kickVz: number;
  hitFlash: number;
  cooldown: number;
  animPhase: number;
  animSpeed: number;
  hits: number;
}

export type DropTargetItemType =
  | 'lollipop'
  | 'popcorn'
  | 'balloon'
  | 'ticket'
  | 'plushie'
  | 'icecream';

export interface DropTargetDef {
  id: string;
  bankId: 'treats' | 'prizes';
  bankName: string;
  itemType: DropTargetItemType;
  label: string;
  x: number;
  z: number;
  radius: number;
  points: number;
  color: number;
  dropped: boolean;
  dropAnim: number; // 0 = standing, 1 = disappeared
  hitFlash: number;
}

export interface EvoLetterDef {
  id: 'E' | 'V' | 'O';
  letter: 'E' | 'V' | 'O';
  x: number;
  z: number;
  radius: number;
  color: number;
  lit: boolean;
  hitFlash: number;
  cooldown: number;
}

export type ParkRideId =
  | 'wing'
  | 'water'
  | 'suspended'
  | 'hyper'
  | 'carousel'
  | 'whirlwind'
  | 'manor'
  | 'funhouse'
  | 'carRide'
  | 'dropTower'
  | NewRideId;

export interface GameStateSnapshot {
  screen: GameScreen;
  score: number;
  highScore: number;
  lives: number;
  ballsInPlay: number;
  multiplier: number;
  comboCount: number;
  mode: LightingMode;
  modeTimer: number;
  multiballCountdownActive: boolean;
  multiballCountdownNumber: number;
  multiballCountdownMode: 'fright_night' | 'graduate_day' | 'tycoon_rush';
  multiballCountdownReason: string;
  parkStatus: ParkStatus;
  parkStatusTimer: number;
  closedRides: ParkRideId[];
  ballColorHex: string;
  lockedBalls: number;
  locksRequired: number;
  trapDoorOpen: boolean;
  lockWindowTimer: number;
  lockProgress: number;
  lockGoal: number;
  lockObjectiveText: string;
  manorSeals: number;
  plungerCharge: number;
  plungerZone: SkillShotZone;
  ballSaveTimer: number;
  carRideActive: boolean;
  carRideCount: number;
  manorVisits: number;
  shopsCollected: string[];
  dropTargetsCleared: number;
  dropTargetsRemaining: number;
  rampsCompleted: Record<string, number>;
  skillShotActive: boolean;
  skillShotTimer: number;
  skillShotLaneIndex: number;
  skillShotsHit: number;
  evoLetters: { E: boolean; V: boolean; O: boolean };
  evoCompletions: number;
  dropTowerCount: number;
  dropTowerActive: boolean;
  tunnelsUsed: number;
  ridesCompleted: ParkRideId[];
  totalRides: number;
  parkChampionCount: number;
  tycoonCapital: number;
  tycoonTotalEarned: number;
  tycoonUpgrades: TycoonUpgradeInfo[];
  tycoonAffordableCount: number;
  vipMultiballCount: number;
  extraBallsPurchased: number;
  permMultiplierLevel: number;
  parkExpansionLevel: number;
  boardingRideName: string | null;
  easterEggsFound: EasterEggId[];
  totalEasterEggs: number;
  lastCallout: string;
  player: {
    x: number;
    y: number;
    z: number;
    inPlunger: boolean;
  };
}

export interface AudioMuteState {
  musicMuted: boolean;
  sfxMuted: boolean;
  voMuted: boolean;
}

export interface GameHandle {
  state: GameStateSnapshot & {
    cameraMode?: CameraViewMode;
    introActive?: boolean;
    guideOpen?: boolean;
    tycoonOpen?: boolean;
    highScoresOpen?: boolean;
    awaitingInitials?: boolean;
    highScores?: HighScoreEntry[];
    lastVoKey?: string | null;
    voPlayedCount?: number;
    musicMuted?: boolean;
    sfxMuted?: boolean;
    voMuted?: boolean;
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startGame(skipIntro?: boolean): void;
  setCameraView(mode: CameraViewMode): CameraViewMode;
  cycleCameraView(): CameraViewMode;
  setGuideOpen(open: boolean): void;
  setTycoonOpen(open: boolean): void;
  setHighScoresOpen(open: boolean): void;
  submitHighScore(initials: string): number;
  buyTycoonUpgrade(id: TycoonUpgradeId): boolean;
  addTycoonCapital(amount: number): void;
  startIntro(): void;
  skipIntro(): void;
  triggerMultiball(mode: 'fright_night' | 'graduate_day' | 'tycoon_rush'): void;
  setParkStatus(status: ParkStatus): void;
  triggerParkRide(rideId: NewRideId): void;
  triggerTrainTunnel(tunnelId?: 'canyonExpress' | 'summitExpress'): void;
  launchBall(power?: number): void;
  triggerCarRide(): void;
  triggerDropTower(): void;
  hitEvoLetter(letter: 'E' | 'V' | 'O'): void;
  triggerEasterEgg(id: EasterEggId): boolean;
  triggerVo?(cueId: string): void;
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
        onAutoSave?(cb: (reason: string) => unknown, options?: { intervalMs?: number; key?: string }): () => void;
      };
      gamepad?: {
        setControls(controls: Record<string, unknown> | null): void;
      };
      multiplayer?: unknown;
    };
  }
}
