export type ScreenMode = 'title' | 'playing' | 'gameover';

export type RampId = 'tower' | 'left' | 'right';
export type CaveId = 'cellar' | 'smuggler';
export type LaneId = 'left_outlane' | 'left_inlane' | 'right_inlane' | 'right_outlane';
export type TargetWord = 'DRACULA' | 'ESCAPE' | 'STORY' | 'TOWER' | 'VLAD';
export type DraculaSubWord = 'DRACUL' | 'DUAL' | 'LAUD' | 'CLAD' | 'CARD' | 'ARC';
export type CameraPreset = 'classic' | 'action' | 'overhead' | 'orbit';
export type TrapId = 'well' | 'pillory' | 'snare' | 'kickback' | 'spinner' | 'spinner_right';

export interface BallSummary {
  x: number;
  y: number;
  z: number;
  inShooter: boolean;
  onRamp: RampId | null;
}

export interface BallBonusSummary {
  ballNumber: number;
  ballActTitle: string;
  townsfolkHits: number;
  townsfolkPoints: number;
  storyPointsThisBall: number;
  storyBonusPoints: number;
  wordsSpelled: string[];
  wordsPoints: number;
  silverStakeSecured: boolean;
  silverStakePoints: number;
  bonusMultiplier: number;
  baseTotal: number;
  grandTotal: number;
  isFinalBall: boolean;
}

export interface LeaderboardEntry {
  initials: string;
  score: number;
  storyPoints: number;
  date: string;
  isDefault?: boolean;
}

export interface PinballGameState {
  screen: ScreenMode;
  score: number;
  highScore: number;
  leaderboard: LeaderboardEntry[];
  qualifiesForLeaderboard: boolean;
  initialsSubmitted: boolean;
  storyPoints: number;
  storyPointsThisBall: number;
  lives: number; // balls remaining (1..3)
  ballNumber: number;
  ballActTitle: string;
  maxBalls: number;
  multiplier: number;
  bonusMultiplier: number;
  amuletLevel: number;
  towerHits: number;
  rampsCleared: number;
  draculaLetters: boolean[];
  draculaCollectedCount: number;
  draculaBonusWordsAwarded: DraculaSubWord[];
  wordBonusDoubleTimer: number;
  lastWordBonus: string | null;
  wordsSpelledThisBall: string[];
  towerUnlocked: boolean;
  towerUnlockTimer: number;
  towerMultiballLocks: number;
  houseTargetsHit: number;
  totalHouseTargets: number;
  hazardsKnockedDown: number;
  townsfolkHitsThisBall: number;
  townsfolkHitsTotal: number;
  activeHazards: number;
  silverStakeSecured: boolean;
  silverStakesSecuredTotal: number;
  kickbackArmed: boolean;
  trapsTriggered: number;
  multiballActive: boolean;
  multiballJackpotLit: boolean;
  storyHoardTimer: number;
  ravenReady: boolean;
  ravenUsedThisBall: boolean;
  ravenCooldown: number;
  bribeActive: boolean;
  bribeTimer: number;
  bribeCost: number;
  bribeCount: number;
  bribeUsedThisBall: boolean;
  ballSaveTimer: number;
  ballBonusActive: boolean;
  ballBonusTimer: number;
  ballBonusSummary: BallBonusSummary | null;
  ball3MultiballSeen: boolean;
  epilogueShown: boolean;
  epilogueActive: boolean;
  modernLegacyActive: boolean;
  activeShotPrompt: string;
  lastJackpotText: string | null;
  jackpotsHit: number;
  currentJackpotValue: number;
  rightRampHits: number;
  nightOfTheLivingActive: boolean;
  nightOfTheLivingCount: number;
  leftRampStreak: number;
  romaniMusicActive: boolean;
  romaniMusicTimer: number;
  lastRampCombo: string | null;
  rampCombosHit: number;
  activeBalls: number;
  inShooterLane: boolean;
  plungerCharge: number;
  skillShotActive: boolean;
  skillShotTimer: number;
  skillShotLane: number;
  skillShotsHit: number;
  upperRollovers: boolean[];
  // Historical 3-Ball Story Modes & Wizard Mode
  mode1ForgedLetterSpins: number;
  mode1ForgedLetterComplete: boolean;
  mode2BrasovHits: number;
  mode2SaxonRevengeComplete: boolean;
  mode3NurembergRamps: number;
  mode3PamphletComplete: boolean;
  moldavianAllianceHits: number;
  whitbyAbbeyLit: boolean;
  wizardModeActive: boolean;
  wizardModeTimer: number;
  // Ball 2 (Confinement) & Ball 3 (Escape & Third Reign) Timed Features & Story Combos
  nurembergFrenzyActive: boolean;
  nurembergFrenzyTimer: number;
  nurembergFrenzyHits: number;
  nurembergFrenzyTotal: number;
  ball2PressBumperHits: number;
  ball2EscapeComboTimer: number;
  ball2StoryCombosHit: number;
  wallachianCampaignActive: boolean;
  wallachianCampaignTimer: number;
  wallachianCampaignHits: number;
  wallachianCampaignTotal: number;
  ball3ThirdReignComboTimer: number;
  ball3StoryCombosHit: number;
  activeTimedFeatureName: string | null;
  activeTimedFeatureTimer: number;
  modernTransylvaniaBg: boolean;
  stormIntensity: number;
  lightningActive: boolean;
  ballistaLoaded: boolean;
  ballistaAimAngle: number;
  ballistaShotsFired: number;
  tiltWarnings: number;
  tilted: boolean;
  cameraMode: CameraPreset;
  cameraZoom: number;
  tourActive: boolean;
  tourStep: number;
  lastVoiceKey: string | null;
  lastVoiceVariantId: string | null;
  voiceTriggerCount: number;
  player: BallSummary;
}

export interface GameHandle {
  state: PinballGameState;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startGame(): void;
  startTour(): void;
  skipTour(): void;
  launchBall(power?: number): void;
  triggerSkillShot(): void;
  triggerTowerRamp(): void;
  triggerRamp(id?: RampId): void;
  testWeakRampShot(id?: RampId, entrySpeed?: number): void;
  triggerCave(id?: CaveId): void;
  triggerTrap(id?: TrapId): void;
  triggerBribePrompt(): void;
  acceptBribe(): void;
  triggerNearDrain(): void;
  triggerRavenSave(): void;
  triggerLightning(intensity?: number): void;
  triggerStoryBeat(theme?: 'act' | 'mode' | 'multiball' | 'wizard' | 'epilogue' | 'hoard'): void;
  triggerBallista(): void;
  fireBallista(angle?: number): void;
  hitHouseTarget(index?: number): void;
  collectAllDracula(): void;
  hitTownsfolkHazard(index?: number): void;
  hitSilverStake(): void;
  dismissBallBonus(): void;
  triggerEpilogue(): void;
  dismissEpilogue(): void;
  triggerDrain(): void;
  triggerMode1Spinner(): void;
  triggerMode2Bumper(): void;
  triggerMode3Ramp(): void;
  hitMoldavianAlliance(): void;
  triggerWhitbyAbbey(): void;
  setBallNumber(ballNumber: 1 | 2 | 3): void;
  triggerNurembergFrenzy(): void;
  triggerWallachianCampaign(): void;
  triggerGameOver(): void;
  triggerWitnessVoice(): void;
  submitLeaderboardInitials(initials: string): boolean;
  getLeaderboard(): LeaderboardEntry[];
  setCameraMode(mode: CameraPreset): void;
  setCameraZoom(zoom: number): void;
  getPlayedNonRepeatingVoices(): string[];
  getPlayedAllVoiceVariants(): string[];
}

declare global {
  interface Window {
    game?: GameHandle;
    pillowfort?: {
      storage?: {
        getItem?(key: string): Promise<string | null> | string | null;
        setItem?(key: string, value: string): Promise<void> | void;
      };
      gamepad?: {
        setControls?(config: unknown): void;
      };
    };
  }
}
