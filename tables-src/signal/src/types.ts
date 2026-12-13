export type GameScreen = 'title' | 'playing' | 'gameover';

export type CameraViewMode = 'closeup' | 'low' | 'wide' | 'overhead';

export type CityBackdropKey =
  | 'city_oakland'
  | 'city_los_angeles'
  | 'city_atlanta'
  | 'city_minneapolis'
  | 'city_baltimore'
  | 'city_miami'
  | 'city_barcelona'
  | 'city_medellin';

export type CityChallengeType =
  | 'food_run'
  | 'heatwave'
  | 'rent_party'
  | 'flood'
  | 'disappearing_wall';

export type CrewRoleId =
  | 'writer'
  | 'dj'
  | 'mc'
  | 'dancer'
  | 'producer'
  | 'photographer';

export interface CrewRoleDef {
  id: CrewRoleId;
  name: string;
  shortName: string;
  perkDesc: string;
  stemName: string;
}

export type GrooveStyle = 'boombap' | 'gfunk' | 'trap' | 'club' | 'latin';

export interface CityBeatConfig {
  bpm: number;
  rootMidi: number;
  groove: GrooveStyle;
}

export type CityVariationKind =
  | 'solar_overdrive'
  | 'heat_surge'
  | 'bumper_ramp'
  | 'wall_trapdoor'
  | 'transit_express';

export interface WallTrapdoorSpec {
  id: string;
  label: string;
  side: 'left' | 'right';
  x: number;
  y: number;
  exitX: number;
  exitY: number;
  color: number;
}

export interface CityVariationConfig {
  kind: CityVariationKind;
  name: string;
  shortLabel: string;
  accentColor: number;
  trapdoor?: WallTrapdoorSpec;
}

export interface CityConfig {
  id: string;
  name: string;
  shortCode: string;
  tagline: string;
  openSourceBlueprint: string;
  backdropKey: CityBackdropKey;
  primaryColor: number;
  secondaryColor: number;
  accentColor: number;
  skyTint: number;
  fogColor: number;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  challengeType: CityChallengeType;
  challengeName: string;
  challengeDesc: string;
  challengeGoal: number;
  challengeTimeLimit: number; // 0 = untimed
  variation: CityVariationConfig;
  beat: CityBeatConfig;
  communityNames: {
    courts: string;
    parks: string;
    markets: string;
    restaurants: string;
  };
  radioMessages: string[];
  radioChatter: {
    arrival: string;
    challengeStart: string;
    crewRecruit: string;
    deliverStreak: string;
    wardenBounty: string;
    victoryHandoff: string;
    crewLead?: string;
    portalOpenDispatch?: string;
    swarmWelcomeDispatch?: string;
  };
}

export type BallHoldZone = 'vault' | 'fridge' | 'portal';

export interface Ball {
  id: number;
  x: number;
  y: number;
  z: number; // Height elevation above playfield (0 on deck, >0 on elevated ramps)
  vx: number;
  vy: number;
  radius: number;
  inShooterLane: boolean;
  onRamp: 'left' | 'right' | null;
  rampT: number;
  rampWarped: boolean;
  inSubway: 'left' | 'right' | null;
  subwayT: number;
  holdZone: BallHoldZone | null;
  holdTimer: number;
  holdDuration: number;
  holdX: number;
  holdY: number;
  trail: Array<{ x: number; y: number; z: number }>;
  stuckTimer: number;
  lastCheckX: number;
  lastCheckY: number;
}

export interface Flipper {
  side: 'left' | 'right';
  pivotX: number;
  pivotY: number;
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

export interface WallSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  restitution?: number;
  oneWayNormal?: { x: number; y: number };
  kind?: 'wall' | 'rail' | 'guide' | 'slingshot';
  slingSide?: 'left' | 'right';
}

export interface PopBumper {
  id: string;
  x: number;
  y: number;
  radius: number;
  impulse: number;
  flashTimer: number;
  label: string;
}

export interface StandupTarget {
  id: string;
  x: number;
  y: number;
  nx: number;
  ny: number;
  halfW: number;
  category: 'comm' | 'shield' | 'community' | 'fridge' | 'tag' | 'mural' | 'rally';
  subType?: 'courts' | 'parks' | 'markets' | 'restaurants';
  portraitPath?: string;
  organizerName?: string;
  label: string;
  lit: boolean;
  flashTimer: number;
  cooldown: number;
}

export interface RolloverLane {
  id: string;
  x: number;
  y: number;
  radius: number;
  label: string;
  lit: boolean;
  cooldown: number;
}

export interface HighScoreEntry {
  initials: string;
  score: number;
  city: string;
  sketchId: number;
}

export interface PinballSaveData {
  schemaVersion: number;
  highScores: HighScoreEntry[];
  bestScore: number;
  citiesVisited: string[];
  muted: boolean;
  voEnabled?: boolean;
}

export interface ActiveHoldState {
  zone: BallHoldZone;
  remaining: number;
  duration: number;
  x: number;
  y: number;
  label: string;
}

export type RedAlertTargetId =
  | 'tower_vault'
  | 'community_fridge'
  | 'portal'
  | 'left_orbit'
  | 'right_orbit'
  | 'upper_secret'
  | 'spray_can'
  | 'left_ramp'
  | 'right_ramp';

export type RedAlertReason =
  | 'warden_sweep'
  | 'buff_crew'
  | 'city_emergency'
  | 'heatwave_surge'
  | 'feature_finale'
  | 'multiball_ready';

export interface ActiveRedAlert {
  reason: RedAlertReason;
  title: string;
  targetId: RedAlertTargetId;
  targetLabel: string;
  x: number;
  y: number;
  remaining: number;
  duration: number;
  rewardBonus: number;
}

export type CrewAssistShotId = 'left_ramp' | 'right_ramp' | 'left_orbit' | 'right_orbit' | 'mural';

export interface ActiveSignalRally {
  missionName: string;
  cityName: string;
  remaining: number;
  duration: number;
  progress: number;
  goal: number;
  litShots: CrewAssistShotId[];
  completedShots: CrewAssistShotId[];
}

export interface GameHandle {
  state: {
    screen: GameScreen;
    score: number;
    lives: number;
    ballNumber: number;
    ballsInPlay: number;
    cityIndex: number;
    cityName: string;
    challengeType: CityChallengeType;
    challengeName: string;
    challengeProgress: number;
    challengeGoal: number;
    challengeTimer: number;
    completedCitiesCount: number;
    multiplier: number;
    flowCombo: number;
    inFlowState: boolean;
    suppliesCarried: number;
    wardensBounty: number;
    vaultLocks: number;
    crewRecruited: CrewRoleId[];
    activeStems: number;
    kickbackLit: boolean;
    ballSaveTimer: number;
    tagShotLit: boolean;
    wizardModeActive: boolean;
    crimsonSwarmActive: boolean;
    swarmJackpotMultiplier: number;
    activeHold: ActiveHoldState | null;
    cityTransitionPause: number;
    muralsVisible: boolean;
    muralsUnlocked: number;
    collabMuralStage: number;
    collabMuralGoal: number;
    collabMuralsCompleted: number;
    cityGateCharge: number;
    cityGateGoal: number;
    cityGateOpen: boolean;
    cityGatesOpenedCount: number;
    shieldCharge: number;
    shieldActiveTimer: number;
    commLitCount: number;
    commTotal: number;
    cloakLitCount: number;
    cloakTotal: number;
    portalCharge: number;
    portalOpen: boolean;
    linkedCityName: string;
    multiballActive: boolean;
    jackpotsScored: number;
    tiltWarnings: number;
    tilted: boolean;
    skillshotArmed: boolean;
    skillshotCount: number;
    plungerPower: number;
    skillshotSweetSpot: boolean;
    openSourceBlueprintsShared: number;
    handoffToastActive: boolean;
    handoffToastText: string;
    cameraMode: CameraViewMode;
    redAlertActive: boolean;
    redAlertTimer: number;
    redAlertTarget: string | null;
    redAlertTitle: string | null;
    redAlertClears: number;
    ambulanceLightsOn: boolean;
    cityVariationKind: CityVariationKind;
    cityVariationLabel: string;
    cityTemp: number;
    bumperPowerLevel: number;
    wallTrapdoorOpen: boolean;
    wallTrapdoorLabel: string | null;
    storyLightingMode: string;
    voEnabled: boolean;
    voLastSpeaker: string;
    voPlayedThisBall: string[];
    ralliedOrganizers: string[];
    crowdsourceMeter: number;
    crowdsourceGoal: number;
    signalRallyActive: boolean;
    signalRallyTimer: number;
    signalRallyProgress: number;
    signalRallyGoal: number;
    signalRallyMission: string | null;
    signalRallyVictories: number;
    subwayGetaways: number;
    ballInSubway: boolean;
    goldSpraycanActive: boolean;
    goldSpraycanTimer: number;
    goldFlipperSparkCount: number;
    player: { x: number; y: number };
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  triggerSubwayGetaway?: (side?: 'left' | 'right') => boolean;
  triggerGoldSpraycan?: (duration?: number) => void;
  triggerGoldFlipperSpark?: (side?: 'left' | 'right') => void;
  triggerMultiball?: () => void;
  triggerCrimsonSwarm?: () => void;
  triggerWizardMode?: () => void;
  triggerRedAlert?: (duration?: number, targetId?: RedAlertTargetId) => void;
  hitRedAlertTarget?: () => boolean;
  hitRallyTarget?: (id?: string) => boolean;
  triggerSignalRally?: (duration?: number) => void;
  hitCrewAssistShot?: (shotId?: CrewAssistShotId) => boolean;
  switchCity?: (idx?: number) => void;
  setCameraView?: (mode: CameraViewMode) => void;
  resetCameraView?: () => void;
  toggleVoiceover?: () => void;
  activateShield?: () => void;
  completeCloakLanes?: () => void;
  enterPortal?: () => void;
  advanceCollabMural?: () => void;
  openCityGate?: () => void;
  passCityGate?: () => void;
  plungeSkillshot?: () => void;
  recruitNextCrew?: () => void;
  completeCurrentChallenge?: () => void;
  toggleMurals?: () => void;
  forceGameOver?: () => void;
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
          callback: (reason: string) => Record<string, unknown> | unknown | void,
          options?: { intervalMs?: number; key?: string },
        ): () => void;
      };
      gamepad?: {
        setControls(controls: unknown): void;
      };
    };
  }
}
